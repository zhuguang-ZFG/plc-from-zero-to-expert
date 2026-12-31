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
  const rung=(output,branches,extra={})=>({kind:'coil',output,branches,...extra});
  const calc=(output,kind,left,right,enable='xEnable')=>rung(output,[[no(enable)]],{kind,left,right});
  function lesson(id,title,concept,steps,...networks){
    list.push({id,title,concept,steps,document:{version:1,networks:networks.map((n,i)=>({...n,id:'N'+(i+1)}))}});
  }
  lesson('jog','12 点动 · 松手即停','普通线圈每次执行都会写入当前逻辑结果。',
    ['勾选 xJog 并扫描。','取消 xJog 再扫描，比较它和自保持的区别。'],
    rung('xMotor',[[no('xJog')]]));
  lesson('mixed','13 串并混合 · 公共许可','两条启动路径都要经过许可触点。',
    ['只勾选 xB 并扫描。','加上 xPermit，再扫描。','改为只给 xPermit 和 xA。'],
    rung('xMotor',[[no('xPermit'),no('xA')],[no('xPermit'),no('xB')]]));
  lesson('xor','14 异或 · 两地开关','两个开关位置不同才点亮灯。',
    ['只勾选 A 并扫描。','再勾选 B，扫描后看两条路各断在哪里。'],
    rung('xLamp',[[no('xA'),nc('xB')],[nc('xA'),no('xB')]]));
  lesson('fall','15 下降沿 · 记住上一拍','先判断上次为 1 且当前为 0，再更新记忆。调换网络顺序会怎样？',
    ['勾选 xSignal 扫描一次。','取消后扫描两次，观察脉冲只持续一拍。'],
    rung('xFall',[[no('xPrevious'),nc('xSignal')]]),rung('xPrevious',[[no('xSignal')]]));
  lesson('overwrite','16 双线圈 · 最后一次写入','故意重复写同一输出。普通线圈条件为假也会写 0。',
    ['只给 xA，用网络单步观察两次写入。','再给 xB，扫描后看端子。'],
    rung('xLamp',[[no('xA')]]),rung('xLamp',[[no('xB')]]));
  lesson('direction','17 正反转 · 冲突请求','两个方向都要求对方没有请求。同时请求时两边均断开。这里只演示逻辑互斥。',
    ['只请求正转。','再同时请求反转。','取消正转，保留反转。'],
    rung('xForward',[[no('xForwardStart'),nc('xReverseStart')]]),rung('xReverse',[[no('xReverseStart'),nc('xForwardStart')]]));
  lesson('mode','18 手动与自动 · 模式选择','xAuto 为 0 选点动，为 1 选自动请求。',
    ['给 xJog 并扫描。','保持点动并切到自动。','再给 xDemand。'],
    rung('xMotor',[[nc('xAuto'),no('xJog')],[no('xAuto'),no('xDemand')]]));
  lesson('alarm','19 故障记忆 · 故障优先','故障存在时复位无效，故障消失后仍需复位。',
    ['同时给 xFault 和 xReset。','同时释放两者。','单独给复位。'],
    rung('xAlarm',[[no('xFault')],[no('xAlarm'),nc('xReset')]]));
  lesson('timeout','20 到位超时 · 反馈监视','请求持续但未到位时计时，到位后计时器复位。',
    ['勾选 xStart，连续扫描三次。','给 xArrived，再扫描。'],
    rung('xTimeout',[[no('xStart'),nc('xArrived')]],{kind:'TON',instance:'watch',pt:20}));
  lesson('sequence','21 顺序控制 · 先送料再加工','启动后保持运行，到位信号切换工序。停止时两步都关闭。',
    ['给启动并扫描。','松开启动，给到位。','再给停止。'],
    rung('xRun',[[no('xStart'),nc('xStop')],[no('xRun'),nc('xStop')]]),
    rung('xFeed',[[no('xRun'),nc('xArrived')]]),rung('xProcess',[[no('xRun'),no('xArrived')]]));
  lesson('scale','22 整数换算 · 去偏置与比例','先减 10，乘 3，再整除 2。整数除法舍去小数，输入请在 0 到 100 之间。',
    ['勾选 xEnable，输入 15 并扫描。','改成 20 再扫描。','断开使能，改变输入，观察运算结果保持。'],
    calc('iDelta','SUB','iRaw','10'),calc('iProduct','MUL','iDelta','3'),calc('iResult','DIV','iProduct','2'));
  lesson('range','23 上下限 · 区间与越界','低于 10 或高于 20 算越界，两个边界值都合格。',
    ['勾选 xEnable，分别输入 9、10、20、21。','每次都扫描，观察哪条路径报警。'],
    calc('xLow','LT','iRaw','10'),calc('xHigh','GT','iRaw','20'),rung('xOutside',[[no('xLow')],[no('xHigh')]]));
  lesson('batch','24 批次判定 · 等于与不等于','比较同一个数量和目标值，区分未满、刚好和超量。',
    ['勾选 xEnable，依次输入 2、3、4。','观察等于、不等于和小于等于三个输出。'],
    calc('xExact','EQ','iRaw','3'),calc('xDifferent','NE','iRaw','3'),calc('xWithin','LE','iRaw','3'));
  const sequenceFault={version:1,networks:[
    {id:'N1',...rung('xWasFeed',[[no('xFeed')]])},
    {id:'N2',...rung('xFeed',[[nc('xStop'),nc('xProcess'),no('xStart')],[nc('xStop'),no('xWasFeed')]])},
    {id:'N3',...rung('xProcess',[[nc('xStop'),no('xProcess')],[nc('xStop'),no('xFeed'),no('xArrived')]])},
    {id:'N4',...rung('xFeed',[[no('xProcess')]],{kind:'RESET'})}
  ]};
  const repairs={
    'sequence-scan':{
      title:'顺序控制 · 同一扫描跳步',
      prompt:'从待机开始，xStop=0，同时接通启动 xStart 和到位 xArrived。故障图第 1 拍的加工输出 xProcess 是 0 还是 1？',
      prediction:1,
      reason:'N2 刚写入 xFeed=1，N3 就用这个新值判断到位，首拍直接进入加工。用网络单步比较 N1 保存的 xWasFeed 与 N2 写入的 xFeed，再检查 N3 第 2 支路。',
      document:sequenceFault
    },
    'basic-logic':{
      title:'串并联与触点极性',
      prompt:'故障图中 xC 和 xD 都用常开触点。只有 xC=1，其余输入为 0，第一拍 xLamp 是多少？',
      prediction:0,
      reason:'上支路的 xA、xB 都断开。下支路的 xD 读到 0，常开触点阻断能流。检查第 2 支路的触点极性。',
      document:diagram([[no('xA'),no('xB')],[no('xC'),no('xD')]])
    },
    'timer-edge':{
      title:'TON 延时与扫描节拍',
      prompt:'故障图的 TON 预设为 10 ms。每 10 ms 扫描一次，从首拍起 xEnable=1，第 2 拍 xTimed 是多少？',
      prediction:1,
      reason:'第 1 拍 ET=0，第 2 拍 ET=10 ms，已经达到图中的 PT。对照 30 ms 的要求，检查 N1 的预设时间。',
      document:{version:1,networks:[
        {id:'N1',kind:'TON',instance:'delay',pt:10,output:'xTimed',branches:[[no('xEnable')]]},
        {id:'N2',kind:'R_TRIG',instance:'edge',output:'xPulse',branches:[[no('xSignal')]]}
      ]}
    },
    ctu:{
      title:'CTU 复位与虚假上升沿',
      prompt:'第 1 拍同时接通 xPulse 和 xReset。第 2 拍只松开 xReset，xPulse 一直保持为 1。故障图第 2 拍的 iCount 是 0 还是 1？',
      prediction:1,
      reason:'复位本身已经由 RESET 处理。N1 在 CU 前又串了 xReset 常闭触点，复位时把 CU 压成 0，松开复位时 CU 才变成 1。虽然 xPulse 没有新的上升沿，CTU 却计了一次。',
      document:{version:1,networks:[
        {id:'N1',kind:'CTU',output:'xDone',instance:'counter',pv:3,reset:'xReset',count:'iCount',branches:[[no('xPulse'),nc('xReset')]]}
      ]}
    },
    interlock:{
      title:'正反转同时请求',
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
