'use strict';
// Each case gets its own compiled PLC, feedback loop and input sequence.
function gradeMotion(wasm, source, selected) {
  const node = typeof module !== 'undefined';
  const planner = node ? require('./interpolation.js') : {planPath,parsePath};
  const create = node ? require('./path-motion.js').createPathMotion : createPathMotion;
  const checks = [];
  const line = 'L 60 80';
  const blend = 'L 40 0\nCCW 60 20 40 20\nL 60 60';
  function scenario(name, path, test) {
    if (selected && !selected.includes(name)) return;
    const plan = planner.planPath(planner.parsePath(path),50,100,10);
    const scan = create(wasm,source,plan,10,true);
    let s, count = 0;
    function step(inputs) {
      count++;
      s = scan(inputs);
      return s;
    }
    function expect(fields, message) {
      for (const [key,value] of Object.entries(fields)) {
        if (s[key]!==value) throw Error(message+' · '+key+' 应为 '+value+'，实际 '+s[key]);
      }
    }
    function home() {
      step({home:true});
      for (let i=0;i<500 && s.homing;i++) step();
      expect({homed:true,busy:false,error:false,tick:0},'回零结束后应等待启动');
    }
    function start() {
      home();
      step({start:true});
      expect({busy:true,tick:0,done:false,error:false},'启动沿应从第 0 拍开始');
    }
    function move(n,inputs) {
      for (let i=1;i<=n;i++) {
        step(inputs);
        expect({tick:i,busy:i<plan.ticks,done:i===plan.ticks,error:false,verified:false},'检查轨迹拍号和完成标志');
      }
      return s;
    }
    try {
      step({reset:true});
      expect({busy:false,done:false,error:false,aborted:false,verified:false,tick:0},'检查复位输出');
      const detail = test({step,expect,home,start,move,plan});
      checks.push({name,path,pass:true,count,detail});
    } catch (error) {
      checks.push({name,path,pass:false,count,detail:error.message});
    }
  }
  scenario('未回零禁止启动',line,({step,expect})=>{
    step({start:true});
    expect({busy:false,tick:0,done:false},'检查 Homed 启动许可');
    return '未回零时拍号保持为 0';
  });
  scenario('回零完成防误启动',line,({step,expect})=>{
    for (let i=1;i<=31;i++) step({home:i===1,start:i>=30});
    expect({homed:true,busy:false,tick:0},'回零同拍的启动信号不可保留');
    step(); step({start:true});
    expect({busy:true,tick:0},'松开后重新启动');
    return '保持启动无效，新上升沿有效';
  });
  scenario('连续插补',blend,({start,step,expect,plan})=>{
    start();
    for (let i=1;i<=plan.ticks;i++) {
      step({start:i===105});
      expect({tick:i,busy:i<plan.ticks,done:i===plan.ticks,error:false},'重复启动不得打断插补');
    }
    return '273 拍完成直线、圆弧和直线';
  });
  scenario('反馈稳定确认',line,({start,move,step,expect})=>{
    start(); move(250);
    for (let i=1;i<=5;i++) {
      step();
      expect({tick:250,done:true,verified:i===5},'核对 xInPosition 与 xVerified');
    }
    return '指令结束后再扫 5 次确认到位';
  });
  scenario('中止锁存',line,({start,move,step,expect})=>{
    start(); move(8); step({abort:true});
    expect({aborted:true,busy:false,tick:8},'中止应立即冻结拍号');
    step({start:true});
    expect({aborted:true,busy:false,tick:8},'中止后须先复位');
    return '中止后保持第 8 拍';
  });
  scenario('圆弧软限位','CCW 0 0 50 0',({home,step,expect})=>{
    home(); step({start:true});
    expect({error:true,busy:false,tick:0},'越界报警优先于启动');
    return '圆弧经过 X=100 mm，拒绝启动';
  });
  scenario('硬限位与复位互锁',line,({start,move,step,expect})=>{
    start(); move(12); step({limit:'Y+',reset:true});
    expect({error:true,busy:false,tick:12},'限位仍在时拒绝复位');
    step(); expect({error:true,busy:false,tick:12},'开关解除后仍须锁存');
    return 'Y+ 触发后保留报警和拍号';
  });
  scenario('卡轴跟随误差',line,({start,move,step,expect})=>{
    start(); move(28,{jam:'X'}); step({jam:'X'});
    expect({error:true,busy:false,tick:28},'读取上一拍的 X 轴报警');
    return 'X 轴卡住，第 28 拍后停机';
  });
  scenario('到位超时','L 1 0',({start,step,move,plan,expect})=>{
    start(); move(plan.ticks,{jam:'X'});
    for (let i=1;i<100;i++) {
      step({jam:'X'});
      expect({done:true,verified:false,error:false},'等待反馈时不可提前确认');
    }
    step({jam:'X'});
    expect({error:true,done:false,verified:false},'超时后撤销完成信号');
    return '等待 100 拍后报告故障';
  });
  scenario('急停与重新回零',line,({start,move,step,expect,home})=>{
    start(); move(40); step({estop:true});
    expect({error:true,busy:false,tick:40},'急停应冻结运动');
    step(); expect({error:true,busy:false},'解除急停不可重启');
    step({reset:true,start:true});
    expect({error:false,busy:false,tick:0,homed:false},'复位清除报警，等待回零');
    home(); step({start:true}); move(1);
    return '解除、复位、回零后重新启动成功';
  });
  return checks;
}
if (typeof module !== 'undefined') module.exports = {gradeMotion};
else {
  importScripts('interpolation.js','path-motion.js');
  self.onmessage = ({data}) => {
    try { self.postMessage({checks:gradeMotion(data.wasm,data.source,data.selected)}); }
    catch (error) { self.postMessage({error:error.message}); }
  };
}
