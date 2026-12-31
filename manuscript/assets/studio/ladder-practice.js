/* One checkpoint per completed scan. Only sampled inputs and refreshed terminals count. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PlcPractice=api;
})(globalThis,()=>{
  'use strict';
  const groups=[
    ['触点与线圈','series','parallel','nc','hold','jog','mixed','xor'],
    ['定时、边沿与计数','ton','tof','tp','edge','fall','ctu'],
    ['网络顺序与控制','setreset','overwrite','direction','mode','alarm','timeout','sequence'],
    ['运算与比较','weight','scale','range','batch']
  ];
  const tasks={
    series:[['打开“条件 A”，点“扫描单步”，看看灯为什么没亮。',{xA:1,xB:0},{xLamp:0}],['再打开“条件 B”，点“扫描单步”。',{xA:1,xB:1},{xLamp:1}]],
    parallel:[['只打开“条件 A”，点“扫描单步”。',{xA:1,xB:0},{xLamp:1}],['关掉“条件 A”，只打开“条件 B”，点“扫描单步”。',{xA:0,xB:1},{xLamp:1}],['两个都关掉，点“扫描单步”。',{xA:0,xB:0},{xLamp:0}]],
    nc:[['只打开“启动请求”，点“扫描单步”。',{xStart:1,xStop:0},{xMotor:1}],['保持启动，再打开“停止请求”，点“扫描单步”。',{xStart:1,xStop:1},{xMotor:0}]],
    hold:[['打开“运行允许”和“启动请求”，点“扫描单步”。',{xPermit:1,xStart:1},{xMotor:1}],['关掉“启动请求”，保留“运行允许”，点“扫描单步”。',{xStart:0,xPermit:1},{xMotor:1}],['关掉“运行允许”，点“扫描单步”。',{xPermit:0},{xMotor:0}]],
    ton:[['打开“计时使能”，点“扫描单步”。此时定时还没到。',{xEnable:1},{xTimed:0}],['保持使能打开，连续点“扫描单步”到 20 ms。',{xEnable:1},{xTimed:1}],['关掉“计时使能”，点“扫描单步”。',{xEnable:0},{xTimed:0}]],
    edge:[['打开“触发信号”，点“扫描单步”。',{xSignal:1},{xPulse:1}],['保持打开，再点一次“扫描单步”。',{xSignal:1},{xPulse:0}]],
    tof:[['打开“计时使能”，点“扫描单步”。',{xEnable:1},{xTimed:1}],['关掉“计时使能”，点“扫描单步”。',{xEnable:0},{xTimed:1}],['保持关闭，连续点“扫描单步”到 30 ms。',{xEnable:0},{xTimed:0}]],
    tp:[['打开“触发信号”，点“扫描单步”。',{xSignal:1},{xPulse:1}],['保持打开，连续点“扫描单步”到 40 ms。',{xSignal:1},{xPulse:0}]],
    ctu:[['只打开“计件脉冲”，点“扫描单步”。',{xPulse:1,xReset:0},{iCount:1}],['保持打开，再点一次“扫描单步”，计数值不应增加。',{xPulse:1},{iCount:1}],['关掉再打开“计件脉冲”，每次都点“扫描单步”，重复到 3 件。',{xPulse:1},{iCount:3,xDone:1}],['打开“复位”，点“扫描单步”。',{xReset:1},{iCount:0,xDone:0}]],
    setreset:[['只打开“置位请求”，点“扫描单步”。',{xSet:1,xReset:0},{xLamp:1}],['关掉“置位请求”，点“扫描单步”。',{xSet:0,xReset:0},{xLamp:1}],['同时打开“置位请求”和“复位请求”，点“扫描单步”。',{xSet:1,xReset:1},{xLamp:0}]],
    weight:[['打开“称重使能”，把“原始读数”填成 97，点“扫描单步”。',{xWeigh:1,iRaw:97},{iWeight:99,xPass:0}],['把“原始读数”改成 98，点“扫描单步”。',{iRaw:98,xWeigh:1},{iWeight:100,xPass:1}]],
    jog:[['打开“点动按钮”，点“扫描单步”。',{xJog:1},{xMotor:1}],['关掉“点动按钮”，点“扫描单步”。',{xJog:0},{xMotor:0}]],
    mixed:[['只打开“支路 B”，点“扫描单步”。',{xB:1,xPermit:0,xA:0},{xMotor:0}],['再打开“运行允许”，点“扫描单步”。',{xPermit:1,xB:1,xA:0},{xMotor:1}],['保留运行允许，改成只打开“支路 A”，点“扫描单步”。',{xPermit:1,xA:1,xB:0},{xMotor:1}]],
    xor:[['只打开“开关 A”，点“扫描单步”。',{xA:1,xB:0},{xLamp:1}],['再打开“开关 B”，点“扫描单步”。',{xA:1,xB:1},{xLamp:0}]],
    fall:[['打开“输入信号”，点“扫描单步”，先记住这一拍。',{xSignal:1},{xPrevious:1,xFall:0}],['关掉“输入信号”，点“扫描单步”。',{xSignal:0},{xFall:1,xPrevious:0}],['保持关闭，再点一次“扫描单步”，脉冲应消失。',{xSignal:0},{xFall:0}]],
    overwrite:[['只打开“条件 A”，用“网络单步”走到刷新。最后一次写入是关。',{xA:1,xB:0},{xLamp:0}],['再打开“条件 B”，点“扫描单步”。',{xA:1,xB:1},{xLamp:1}]],
    direction:[['只打开“正转请求”，点“扫描单步”。',{xForwardStart:1,xReverseStart:0},{xForward:1,xReverse:0}],['同时打开“反转请求”，点“扫描单步”。',{xForwardStart:1,xReverseStart:1},{xForward:0,xReverse:0}],['关掉“正转请求”，只留“反转请求”，点“扫描单步”。',{xForwardStart:0,xReverseStart:1},{xForward:0,xReverse:1}]],
    mode:[['只打开“点动请求”，点“扫描单步”。',{xJog:1,xAuto:0,xDemand:0},{xMotor:1}],['保留点动请求，再打开“自动模式”，点“扫描单步”。',{xJog:1,xAuto:1,xDemand:0},{xMotor:0}],['保持自动模式，打开“自动请求”，点“扫描单步”。',{xAuto:1,xDemand:1},{xMotor:1}]],
    alarm:[['同时打开“故障信号”和“复位”，点“扫描单步”。',{xFault:1,xReset:1},{xAlarm:1}],['同时关掉两者，点“扫描单步”。',{xFault:0,xReset:0},{xAlarm:1}],['只打开“复位”，点“扫描单步”。',{xFault:0,xReset:1},{xAlarm:0}]],
    timeout:[['打开“启动请求”，保持“到位信号”关闭，连续点“扫描单步”到“超时报警”打开。',{xStart:1,xArrived:0},{xTimeout:1}],['再打开“到位信号”，点“扫描单步”。',{xStart:1,xArrived:1},{xTimeout:0}]],
    sequence:[['只打开“启动按钮”，点“扫描单步”。',{xStart:1,xStop:0,xArrived:0},{xFeed:1,xProcess:0}],['关掉“启动按钮”，打开“到位信号”，点“扫描单步”。',{xStart:0,xArrived:1},{xFeed:0,xProcess:1}],['再打开“停止按钮”，点“扫描单步”。',{xStop:1},{xRun:0,xFeed:0,xProcess:0}]],
    scale:[['打开“计算使能”，把“原始读数”填成 15，点“扫描单步”。',{xEnable:1,iRaw:15},{iDelta:5,iProduct:15,iResult:7}],['把“原始读数”改成 20，点“扫描单步”。',{xEnable:1,iRaw:20},{iResult:15}],['关掉“计算使能”，把“原始读数”改成 30，点“扫描单步”；结果应保持不变。',{xEnable:0,iRaw:30},{iResult:15}]],
    range:[9,10,20,21].map(iRaw=>['打开“判断使能”，把“读数”填成 '+iRaw+'，点“扫描单步”。',{xEnable:1,iRaw},{xLow:+(iRaw<10),xHigh:+(iRaw>20),xOutside:+(iRaw<10||iRaw>20)}]),
    batch:[2,3,4].map(iRaw=>['打开“判断使能”，把“数量”填成 '+iRaw+'，点“扫描单步”。',{xEnable:1,iRaw},{xExact:+(iRaw===3),xDifferent:+(iRaw!==3),xWithin:+(iRaw<=3)}])
  };
  function matches(step,state){
    if(!step||state.phase!=='refresh'||state.fault)return false;
    const check=(expected,scope,key)=>Object.entries(expected).every(([name,value])=>
      state.variables.some(v=>v.name===name&&v.scope===scope&&v[key]!=null&&Number(v[key])===value));
    return check(step[1],'input','value')&&check(step[2],'output','output');
  }
  return {groups,tasks,matches};
});
