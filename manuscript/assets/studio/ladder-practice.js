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
    series:[['只勾选 A，点“扫描单步”。看看哪里断开。',{xA:1,xB:0},{xLamp:0}],['再勾选 B，扫描一次。',{xA:1,xB:1},{xLamp:1}]],
    parallel:[['只勾选 A。',{xA:1,xB:0},{xLamp:1}],['取消 A，只勾选 B。',{xA:0,xB:1},{xLamp:1}],['两个都取消。',{xA:0,xB:0},{xLamp:0}]],
    nc:[['只勾选启动。',{xStart:1,xStop:0},{xMotor:1}],['保持启动，再勾选停止。',{xStart:1,xStop:1},{xMotor:0}]],
    hold:[['勾选运行允许和启动。',{xPermit:1,xStart:1},{xMotor:1}],['松开启动，保留运行允许。',{xStart:0,xPermit:1},{xMotor:1}],['取消运行允许。',{xPermit:0},{xMotor:0}]],
    ton:[['勾选 xEnable，扫描一次。',{xEnable:1},{xTimed:0}],['保持使能，继续扫描到 20 ms。',{xEnable:1},{xTimed:1}],['取消使能。',{xEnable:0},{xTimed:0}]],
    edge:[['勾选 xSignal。',{xSignal:1},{xPulse:1}],['保持输入，再扫描一次。',{xSignal:1},{xPulse:0}]],
    tof:[['勾选 xEnable。',{xEnable:1},{xTimed:1}],['取消使能，扫描一次。',{xEnable:0},{xTimed:1}],['保持关闭，继续扫描到 30 ms。',{xEnable:0},{xTimed:0}]],
    tp:[['勾选 xSignal。',{xSignal:1},{xPulse:1}],['保持输入，继续扫描到 40 ms。',{xSignal:1},{xPulse:0}]],
    ctu:[['只勾选 xPulse。',{xPulse:1,xReset:0},{iCount:1}],['保持输入，再扫描一次。',{xPulse:1},{iCount:1}],['取消再勾选脉冲，每次变化都扫描，重复到 3 件。',{xPulse:1},{iCount:3,xDone:1}],['勾选复位。',{xReset:1},{iCount:0,xDone:0}]],
    setreset:[['只勾选 xSet。',{xSet:1,xReset:0},{xLamp:1}],['松开 xSet。',{xSet:0,xReset:0},{xLamp:1}],['同时勾选置位和复位。',{xSet:1,xReset:1},{xLamp:0}]],
    weight:[['勾选 xWeigh，输入 97。',{xWeigh:1,iRaw:97},{iWeight:99,xPass:0}],['改为 98。',{iRaw:98,xWeigh:1},{iWeight:100,xPass:1}]],
    jog:[['勾选点动。',{xJog:1},{xMotor:1}],['松开点动。',{xJog:0},{xMotor:0}]],
    mixed:[['只勾选 B。',{xB:1,xPermit:0,xA:0},{xMotor:0}],['加上运行允许。',{xPermit:1,xB:1,xA:0},{xMotor:1}],['保留运行允许，只选 A 支路。',{xPermit:1,xA:1,xB:0},{xMotor:1}]],
    xor:[['只勾选 A。',{xA:1,xB:0},{xLamp:1}],['再勾选 B。',{xA:1,xB:1},{xLamp:0}]],
    fall:[['勾选 xSignal，记住这一拍。',{xSignal:1},{xPrevious:1,xFall:0}],['取消 xSignal，扫描一次。',{xSignal:0},{xFall:1,xPrevious:0}],['保持关闭，再扫描一次。',{xSignal:0},{xFall:0}]],
    overwrite:[['只勾选 A，用网络单步一直走到刷新。',{xA:1,xB:0},{xLamp:0}],['再勾选 B。',{xA:1,xB:1},{xLamp:1}]],
    direction:[['只请求正转。',{xForwardStart:1,xReverseStart:0},{xForward:1,xReverse:0}],['同时请求正反转。',{xForwardStart:1,xReverseStart:1},{xForward:0,xReverse:0}],['只保留反转请求。',{xForwardStart:0,xReverseStart:1},{xForward:0,xReverse:1}]],
    mode:[['只勾选点动。',{xJog:1,xAuto:0,xDemand:0},{xMotor:1}],['保持点动，切到自动。',{xJog:1,xAuto:1,xDemand:0},{xMotor:0}],['给自动请求。',{xAuto:1,xDemand:1},{xMotor:1}]],
    alarm:[['同时勾选故障和复位。',{xFault:1,xReset:1},{xAlarm:1}],['同时取消两者。',{xFault:0,xReset:0},{xAlarm:1}],['单独给复位。',{xFault:0,xReset:1},{xAlarm:0}]],
    timeout:[['勾选启动，保持未到位，连续扫描到报警。',{xStart:1,xArrived:0},{xTimeout:1}],['再勾选到位。',{xStart:1,xArrived:1},{xTimeout:0}]],
    sequence:[['只勾选启动。',{xStart:1,xStop:0,xArrived:0},{xFeed:1,xProcess:0}],['松开启动，勾选到位。',{xStart:0,xArrived:1},{xFeed:0,xProcess:1}],['再勾选停止。',{xStop:1},{xRun:0,xFeed:0,xProcess:0}]],
    scale:[['勾选使能，输入 15。',{xEnable:1,iRaw:15},{iDelta:5,iProduct:15,iResult:7}],['改为 20。',{xEnable:1,iRaw:20},{iResult:15}],['取消使能，输入 30，观察结果保持。',{xEnable:0,iRaw:30},{iResult:15}]],
    range:[9,10,20,21].map(iRaw=>['勾选使能，输入 '+iRaw+'。',{xEnable:1,iRaw},{xLow:+(iRaw<10),xHigh:+(iRaw>20),xOutside:+(iRaw<10||iRaw>20)}]),
    batch:[2,3,4].map(iRaw=>['勾选使能，输入 '+iRaw+'。',{xEnable:1,iRaw},{xExact:+(iRaw===3),xDifferent:+(iRaw!==3),xWithin:+(iRaw<=3)}])
  };
  function matches(step,state){
    if(!step||state.phase!=='refresh'||state.fault)return false;
    const check=(expected,scope,key)=>Object.entries(expected).every(([name,value])=>
      state.variables.some(v=>v.name===name&&v.scope===scope&&v[key]!=null&&Number(v[key])===value));
    return check(step[1],'input','value')&&check(step[2],'output','output');
  }
  return {groups,tasks,matches};
});
