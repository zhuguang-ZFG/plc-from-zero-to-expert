/* Tasks observe actual Rust snapshots; they never drive or replace execution. */
(function(root){
  'use strict';
  const definitions={
    start:[
      ['先给启动请求，再扫描到输出刷新。',s=>s.v.xMotor&&s.o.xMotor],
      ['释放启动后再扫描，验证电机仍保持。',s=>s.s.scan>1&&!s.v.xStart&&s.o.xMotor],
      ['断开运行允许，验证刷新后的输出关闭。',s=>s.s.scan>1&&!s.v.xPermit&&!s.o.xMotor],
      ['用指令单步找到程序值为 1、输出端子仍为 0 的时刻。',s=>s.v.xMotor&&!s.o.xMotor]
    ],
    count:[
      ['先保持透光至少 20 ms，观察 xArmed 置 1。',s=>s.v.xArmed],
      ['稳定遮挡后观察一次 xCountEvent 和 iCount=1。',s=>s.v.xCountEvent&&s.v.iCount===1],
      ['重新透光、重新遮挡，完成满批 iCount=2。',s=>s.v.xBatchFull&&s.v.iCount===2],
      ['复位事件清零，保持遮挡时不重新武装。',s=>s.v.xResetEvent&&s.v.xPhotoBlocked&&s.v.iCount===0&&!s.v.xArmed]
    ],
    interlock:[
      ['从停止状态同时请求两个方向，验证两路输出均关闭。',s=>s.s.scan>0&&s.v.xForwardStart&&s.v.xReverseStart&&!s.o.xForward&&!s.o.xReverse],
      ['单独请求正转并观察正转端子。',s=>s.o.xForward&&!s.o.xReverse],
      ['断开运行允许，确认两路均关闭。',s=>s.s.scan>0&&!s.v.xPermit&&!s.o.xForward&&!s.o.xReverse],
      ['停止后再单独请求反转。',s=>s.o.xReverse&&!s.o.xForward]
    ],
    servo:[
      ['使能后观察实际位置逐步变化。',s=>s.s.plant.kind==='servo'&&s.s.plant.position>0],
      ['等待实际位置到达目标，且速度回零。',s=>s.s.plant.kind==='servo'&&s.s.plant.position>0&&s.s.plant.inPosition],
      ['注入机械卡住，观察跟随超时报警。',s=>s.s.plant.kind==='servo'&&s.s.plant.axisAlarm]
    ],
    pto:[
      ['观察加速段，频率升到 1000 Hz 或以上。',s=>s.s.plant.ptoBusy&&s.s.plant.ptoHz>=1000],
      ['完成一次定位，核对脉冲发完和实际到位。',s=>s.s.plant.ptoDone&&s.s.plant.inPosition],
      ['卡住时再定位，观察发完但未到位。',s=>s.s.plant.ptoDone&&!s.s.plant.inPosition&&s.s.plant.missedSteps>0]
    ],
    stepper:[
      ['输出一个脉冲上升沿，观察实际步数增加。',s=>s.s.plant.kind==='stepper'&&s.s.plant.actualSteps>0],
      ['注入卡住后再发脉冲，观察丢失微步。',s=>s.s.plant.kind==='stepper'&&s.s.plant.missedSteps>0]
    ],
    arm:[
      ['打开使能，让六个关节开始接近目标。',s=>s.s.plant.kind==='arm'&&s.v.xAxisReady&&s.s.plant.axes.some(a=>a.position!==0)],
      ['逐个比对六轴实际 / 目标角度，确认关节全部到位。',s=>s.s.plant.kind==='arm'&&s.s.plant.inPosition&&s.s.plant.axes.every(a=>a.position===a.target)&&s.s.plant.axes.some(a=>a.position!==0)],
      ['到达取料位后闭合夹爪，确认模拟工件已被真实抓取。',s=>s.s.plant.armCell?.holding&&s.v.xWorkpieceHeld],
      ['将 J1 改为 −30°；到位后松开夹爪，并确认工件落在放料台。',s=>s.s.plant.armCell?.position[1]<-2000&&s.s.plant.armCell.position[2]===700&&!s.s.plant.armCell.holding],
      ['将 J1 目标改为 +90°，运行并记录接触部件、设施与轴报警。',s=>s.s.plant.kind==='arm'&&s.s.plant.armCell?.contact==='obstacle'&&/^J[1-6]$/.test(s.s.plant.armCell.contactPart||s.s.plant.armCell.contact_part||'')&&(s.s.plant.armCell.contactWith||s.s.plant.armCell.contact_with)==='obstacle'&&s.v.xArmCollision&&s.v.xAxisFault],
      ['拖动 50 ms 快照时间轴，在安全姿态与碰撞停止姿态之间往返对照。',(_s,history,cursor)=>{
        if(!Array.isArray(history)||!Number.isInteger(cursor)||cursor<0||cursor>=history.length-1)return false;
        const selected=history[cursor].plant;
        return selected?.kind==='arm'&&selected.enabled&&!selected.axisAlarm&&!selected.armCell?.contact&&
          history.slice(cursor+1).some(frame=>frame.plant?.kind==='arm'&&frame.plant.axisAlarm&&frame.plant.armCell?.contact);
      }],
      ['回到最新帧，将 J1 目标匹配碰撞停止时的实际角度，再给 xReset 一拍并确认轴安全就绪。',(s,history,cursor)=>{
        if(s.s.plant.kind!=='arm'||s.v.xArmCollision||!s.v.xAxisReady||!s.s.plant.inPosition||s.s.plant.axes[0].target!==s.s.plant.axes[0].position||s.s.plant.axes[0].target===900||!Array.isArray(history))return false;
        let lastCollision=-1;
        for(let i=0;i<=cursor;i++)if(history[i].plant?.kind==='arm'&&history[i].plant.armCell?.contact)lastCollision=i;
        return lastCollision>=0&&history.slice(lastCollision+1,cursor+1).some(frame=>frame.variables.some(variable=>variable.name==='xReset'&&variable.value));
      }]
    ],
    sensors:[
      ['运行输送带，使物料遮挡光电。',s=>s.v.xPhotoBlocked],
      ['带金属靶标的物料经过接近开关。',s=>s.v.xProximity]
    ],
    cylinder:[
      ['启动后进入伸出步骤 iStep=10。',s=>s.v.iStep===10&&s.o.xExtend],
      ['伸出到位后进入缩回步骤 iStep=20。',s=>s.v.iStep===20&&s.v.xExtended&&!s.o.xExtend],
      ['回到原位，完成 iStep=0 且无故障。',s=>s.s.scan>100&&s.v.iStep===0&&s.v.xRetracted&&!s.v.xFault],
      ['注入机械卡住，验证超时故障锁存。',s=>s.s.plant.jam&&s.v.xFault&&!s.o.xExtend]
    ]
  };
  function mount(container,lesson,onChange=()=>{}){
    let current=lesson,completed={},teaching=true;
    try{const value=JSON.parse(localStorage.getItem('plc-studio-progress-v1')||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))completed=value;}catch{}
    const title=document.createElement('h2');title.textContent='观察任务 · 按快照记录';
    const mode=document.createElement('button');mode.textContent='切换自由练习';
    const clear=document.createElement('button');clear.textContent='清空学习进度';
    const list=document.createElement('ol');list.className='task-list';list.setAttribute('aria-label','实验任务完成情况');
    const variation=document.createElement('p');variation.className='hint';
    container.append(title,list,mode,clear,variation);
    mode.onclick=()=>{teaching=!teaching;mode.textContent=teaching?'切换自由练习':'切换教学任务';list.hidden=!teaching;variation.hidden=!teaching;};
    function clearProgress(){completed={};try{localStorage.removeItem('plc-studio-progress-v1');}catch{}draw();onChange(current);}
    clear.onclick=clearProgress;
    function draw(){
      const done=Array.isArray(completed[current])?completed[current]:[];
      const stages=current==='arm'?['入门 1/2','入门 2/2','进阶 1/2','进阶 2/2','精通 1/3','精通 2/3','精通 3/3']:[];
      list.replaceChildren(...(definitions[current]||[]).map(([text],index)=>{const li=document.createElement('li');li.textContent=(done.includes(index)?'✓ ':'○ ')+(stages[index]?stages[index]+' · ':'')+text;li.classList.toggle('complete',done.includes(index));return li;}));
      variation.textContent={start:'变化题：把 AND 改成 OR，预测停止优先是否还能成立。',count:'变化题：将遮挡和透光确认时间分别改成 30 ms / 10 ms，记录差异。',interlock:'变化题：去掉一个方向的互锁条件，构造双输出同时得电的反例。',cylinder:'变化题：把行程时间改为 2000 ms，观察整个往返的 3 s 看门狗是否足够。',servo:'变化题：修改加减速度，比较定位时间、停止距离和跟随误差。',stepper:'变化题：改变细分数，预测每脉冲转角；比较命令步数与实际步数。',pto:'变化题：将距离改为 200 脉冲，观察频率能否升至 4000 Hz。',arm:'精通挑战：目标改为 +90° 触发碰撞后，拖动快照游标回到障碍接触前，核对实际角度和碰撞报警；再切回最新帧，改为安全目标并复位。',sensors:'变化题：取消金属靶标，比较光电与接近；再增大滤波时间观察短遮挡是否消失。'}[current]||'';
    }
    draw();
    return{lesson(key){current=key;title.textContent=key==='arm'?'机械臂观察课程 · 入门 → 进阶 → 精通':'观察任务 · 按快照记录';draw();},clear:clearProgress,isComplete(key){
      const tasks=definitions[key]||[],done=Array.isArray(completed[key])?completed[key]:[];
      return tasks.length>0&&tasks.every((_,index)=>done.includes(index));
    },observe(state,history,cursor,replay=false){
      if(!definitions[current]||!state||(!replay&&!['ready','refresh','executed','execute'].includes(state.phase)))return;
      const v=Object.fromEntries(state.variables.map(x=>[x.name,x.value])),o=Object.fromEntries(state.variables.filter(x=>x.scope==='output').map(x=>[x.name,x.output]));
      const required={start:['xStart','xPermit','xMotor'],count:['xPhotoBlocked','xArmed','xCountEvent','iCount','xResetEvent','xBatchFull'],interlock:['xForwardStart','xReverseStart','xPermit','xForward','xReverse'],cylinder:['iStep','xExtend','xExtended','xRetracted','xFault'],arm:['xEnable','xReset','xAxisReady','xInPosition','xCloseGrip','xWorkpieceHeld','iJ1','xArmCollision','xAxisFault']}[current];
      if(required&&required.some(name=>!Object.hasOwn(v,name)))return;
      let changed=false;const done=Array.isArray(completed[current])?completed[current]:[];
      definitions[current].forEach(([,check],index)=>{if(done.includes(index)||(current==='arm'&&index>0&&!done.includes(index-1)))return;if(check({s:state,v,o},history,cursor)){done.push(index);changed=true;}});
      if(changed){completed[current]=done;try{localStorage.setItem('plc-studio-progress-v1',JSON.stringify(completed));}catch{}draw();onChange(current);}
    }};
  }
  root.PlcLessonGuide={mount};
})(globalThis);
