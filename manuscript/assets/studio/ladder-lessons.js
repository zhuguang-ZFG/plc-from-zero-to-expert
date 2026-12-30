/* Original learning examples. Every diagram is compiled by the shared Rust core. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PlcLadderLessons=api;})(globalThis,()=>{
  'use strict';
  const no=name=>({name,nc:false}),nc=name=>({name,nc:true});
  const diagram=(branches,output='xLamp',extra={})=>({version:1,networks:[{id:'N1',kind:'coil',output,branches,...extra}]});
  const list=[
    {id:'series',title:'01 串联 · 两个条件都满足',concept:'AND：同一条支路的触点都闭合，输出才为 1。',
      steps:['载入并编译，模型选“无设备”，先观察 xLamp=0。','只把 xA 置 1，扫描一次，xB 的断点仍阻断输出。','再把 xB 置 1，扫描一次，整条支路导通；任意一个输入变 0 都会关灯。'],
      document:diagram([[no('xA'),no('xB')]])},
    {id:'parallel',title:'02 并联 · 满足任意一条路',concept:'OR：支路中有一条导通，就能驱动同一个输出。',
      steps:['保持 xA、xB 都为 0，扫描后输出为 0。','仅把 xA 置 1，扫描后 xLamp=1；改为仅 xB=1，输出仍为 1。','两个输入都变 0，再扫描；两条路都断开，输出回到 0。'],
      document:diagram([[no('xA')],[no('xB')]])},
    {id:'nc',title:'03 常闭 · 对输入位取反',concept:'常闭逻辑触点：读 0 时闭合，读 1 时断开。这里的 xStop 表示停止请求，不代表按钮的物理接线。',
      steps:['把 xStart 置 1、xStop 保持 0，扫描后 xMotor=1。','把 xStop 置 1，再扫描；常闭触点断开，即使启动仍为 1，也应停止。','同时给启动和停止请求，输出仍为 0，核对停止优先。'],
      document:diagram([[nc('xStop'),no('xStart')]],'xMotor')},
    {id:'hold',title:'04 自保持 · 读旧值再写新值',concept:'启动支路和自保持支路并联；两条路都受 xPermit 约束。自保持触点显示本网络执行时读到的旧值。',
      steps:['将 xPermit、xStart 置 1，用网络单步依次观察采样、执行、刷新。','首次执行时 xMotor 触点仍读 0，但线圈写成 1；刷新前输出端子仍为 0。','释放 xStart 再扫描，xMotor 触点读 1 并保持；断开 xPermit 后再扫描则停止。'],
      document:diagram([[no('xPermit'),no('xStart')],[no('xPermit'),no('xMotor')]],'xMotor')},
    {id:'ton',title:'05 定时器 · 导通不等于立即输出',concept:'TON 只有在 IN 持续为 1、ET 达到 PT 后才将 Q 置 1。示例 PT=20 ms，任务周期为 10 ms。',
      steps:['把 xEnable 置 1，扫描第一次，定时器开始计时，ET=0、xTimed=0。','第二次扫描 ET=10 ms；第三次扫描 ET=20 ms，Q 和 xTimed 才变 1。','把 xEnable 置 0，再扫描；ET 清零，Q 和输出同时回到 0。'],
      document:diagram([[no('xEnable')]],'xTimed',{kind:'TON',instance:'delay',pt:20})},
    {id:'edge',title:'06 上升沿 · 持续输入只触发一次',concept:'R_TRIG 比较当前 CLK 与上次调用记忆 M；只有从 0 到 1 的那一次调用输出脉冲。',
      steps:['把 xSignal 置 1，扫描一次，xPulse=1；观察 CLK、Q 和 M 的变化。','保持 xSignal=1 再扫描，xPulse 回到 0，不能持续触发。','先给 0 并扫描，再给 1 并扫描，才能产生下一次脉冲。'],
      document:diagram([[no('xSignal')]],'xPulse',{kind:'R_TRIG',instance:'edge'})}
  ];
  return{list};
});
