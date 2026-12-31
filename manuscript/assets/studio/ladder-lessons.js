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
      document:diagram([[no('xSignal')]],'xPulse',{kind:'R_TRIG',instance:'edge'})},
    {id:'tof',title:'07 TOF 关断延时 · 断电后保持',concept:'TOF 在 IN=1 时立即输出；IN 变 0 后，Q 继续为 1 直到 ET 达到 PT（示例 30 ms）。',
      steps:['把 xEnable 置 1，扫描后 xTimed 立即为 1。','把 xEnable 置 0，继续逐次扫描：前 30 ms 内 xTimed 保持 1。','满 30 ms 后 xTimed 回到 0；重新给 xEnable=1 可再次开始。'],
      document:diagram([[no('xEnable')]],'xTimed',{kind:'TOF',instance:'offDelay',pt:30})},
    {id:'tp',title:'08 TP 脉冲定时 · 上升沿定宽输出',concept:'TP 在 IN 的上升沿启动一次 PT 宽度的脉冲（示例 40 ms）；脉冲期间不重触发。',
      steps:['把 xSignal 置 1，扫描后 xPulse 立即为 1。','把 xSignal 置 0，继续扫描：40 ms 内 xPulse 保持 1，期间再次给上升沿也不会延长。','满 40 ms 后 xPulse 回到 0；之后再给新的上升沿才能重新触发。'],
      document:diagram([[no('xSignal')]],'xPulse',{kind:'TP',instance:'pulse',pt:40})},
    {id:'ctu',title:'09 CTU 计数器 · 上升沿与复位',concept:'CTU 对 CU 的上升沿加 1；RESET 清零优先；PV=3 时 Q 置 1。可同时输出计数值 iCount。',
      steps:['把 xPulse 从 0 改到 1，扫描后 iCount=1、xDone=0。','保持 xPulse=1 再扫描，计数不变；先回 0 再置 1 才会继续加 1。','计到 3 后 xDone=1；把 xReset 置 1 清零并回到 0。'],
      document:{version:1,networks:[{id:'N1',kind:'CTU',output:'xDone',instance:'counter',pv:3,reset:'xReset',count:'iCount',branches:[[{name:'xPulse',nc:false}]]}]}},
    {id:'setreset',title:'10 SET / RESET · 置位复位与优先级',concept:'SET 线圈在支路导通时置 1 并保持；RESET 线圈在支路导通时清 0。两个网络顺序执行，后写的 RESET 优先。',
      steps:['把 xSet 置 1，扫描后 xLamp=1；释放 xSet 再扫描，xLamp 保持 1。','把 xReset 置 1，扫描后 xLamp=0；释放 xReset 不改变结果。','同时给 xSet 和 xReset，按网络顺序 RESET 优先，xLamp=0。'],
      document:{version:1,networks:[{id:'N1',kind:'SET',output:'xLamp',branches:[[{name:'xSet',nc:false}]]},{id:'N2',kind:'RESET',output:'xLamp',branches:[[{name:'xReset',nc:false}]]}]}}
  ];
  list.push({id:'weight',title:'11 ADD / GE · 重量补偿与达标判断',
    concept:'N1 给秤读数加 2 g，N2 读取本拍补偿值，达到 100 g 时点亮合格灯。',
    steps:['闭合 xWeigh，输入 iRaw = 97，按网络单步观察 99 g 未达标。','改为 98，确认 N1 写入 100 后 N2 在同一扫描置位 xPass。','断开 xWeigh 并改变读数，观察重量保持、合格灯熄灭。'],
    document:{version:1,networks:[
      {id:'N1',kind:'ADD',left:'iRaw',right:'2',output:'iWeight',branches:[[no('xWeigh')]]},
      {id:'N2',kind:'GE',left:'iWeight',right:'100',output:'xPass',branches:[[no('xWeigh')]]}
    ]}});
  const repairs={
    'basic-logic':{
      prompt:'故障图中 xC 和 xD 都用常开触点。只有 xC=1，其余输入为 0，第一拍 xLamp 是多少？',
      prediction:0,
      reason:'上支路的 xA、xB 都断开。下支路的 xD 读到 0，常开触点阻断能流。检查第 2 支路的触点极性。',
      document:diagram([[no('xA'),no('xB')],[no('xC'),no('xD')]])
    },
    'timer-edge':{
      prompt:'故障图的 TON 预设为 10 ms。每 10 ms 扫描一次，从首拍起 xEnable=1，第 2 拍 xTimed 是多少？',
      prediction:1,
      reason:'第 1 拍 ET=0，第 2 拍 ET=10 ms，已经达到图中的 PT。对照 30 ms 的要求，检查 N1 的预设时间。',
      document:{version:1,networks:[
        {id:'N1',kind:'TON',instance:'delay',pt:10,output:'xTimed',branches:[[no('xEnable')]]},
        {id:'N2',kind:'R_TRIG',instance:'edge',output:'xPulse',branches:[[no('xSignal')]]}
      ]}
    },
    interlock:{
      prompt:'初始静止，允许运行。反转启动请求在正转启动支路中误用了常开触点。两个启动请求同时为 1，第一拍 xForward 是多少？',
      prediction:1,
      reason:'N1 读到旧的 xReverse=0，两个启动请求又同时接通，正转误启动。检查 N1 的启动支路，再验证单独正转和反转。',
      document:{version:1,networks:[
        {id:'N1',kind:'coil',output:'xForward',branches:[
          [no('xPermit'),nc('xReverse'),no('xForwardStart'),no('xReverseStart')],
          [no('xPermit'),nc('xReverse'),no('xForward')]]},
        {id:'N2',kind:'coil',output:'xReverse',branches:[
          [no('xPermit'),nc('xForward'),no('xReverseStart'),nc('xForwardStart')],
          [no('xPermit'),nc('xForward'),no('xReverse')]]}
      ]}
    }
  };
  return{list,repairs};
});
