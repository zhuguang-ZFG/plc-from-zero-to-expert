/* Graded exercises ordered by curriculum.js. Every scenario executes against the Rust kernel;
   solutions are verified by tests/curriculum.test.cjs against the same grader. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PlcExercises=api;
})(globalThis,()=>{
  'use strict';
  const sequenceSource=feedContact=>`PROGRAM FeedSequence
VAR_INPUT
  xStart : BOOL;
  xArrived : BOOL;
  xStop : BOOL;
END_VAR
VAR_OUTPUT
  xFeed : BOOL;
  xProcess : BOOL;
END_VAR
VAR
  xWasFeed : BOOL;
END_VAR
xWasFeed := xFeed;
xFeed := NOT xStop AND ((NOT xProcess AND xStart) OR xWasFeed);
xProcess := NOT xStop AND (xProcess OR (${feedContact} AND xArrived));
IF xProcess THEN xFeed := FALSE; END_IF;
END_PROGRAM`;
  const sequenceOutputs=(feed,process)=>[
    {var:'xFeed',scope:'output',eq:feed,label:'送料端子 xFeed'},
    {var:'xProcess',scope:'output',eq:process,label:'加工端子 xProcess'}
  ];
  const lineHeader=`PROGRAM SortingLine
VAR_INPUT
  xStart : BOOL;
  xReset : BOOL;
  xPhotoBlocked : BOOL;
  xStopped : BOOL;
  xExtended : BOOL;
  xRetracted : BOOL;
  iSorted : INT;
END_VAR
VAR_OUTPUT
  xMotor : BOOL;
  xExtend : BOOL;
  xFault : BOOL;
  iCount : INT;
  iStep : INT;
END_VAR
VAR
  startEdge : R_TRIG;
  feedTimer : TON;
  pushTimer : TON;
  previous : INT;
END_VAR
startEdge(CLK := xStart);
`;
  const list=[
    {
      id:'basic-logic', level:'beginner', chapter:'ch08',
      title:'基础逻辑：串并联与常闭',
      brief:'把需求写成 AND / OR / NOT 组合',
      summary:'现场要求：输出 xLamp 在“xA 且 xB”或“xC 且非 xD”时接通，其余情况断开。',
      mission:'补全 xLamp 的赋值表达式；自动验收会用 6 组输入组合检查真值。',
      objectives:['用 AND / OR / NOT 组合触点条件','理解常闭触点在 ST 中对应 NOT','先预测再扫描，核对输出端子'],
      hints:['先把需求拆成两条 OR 支路：串联条件用 AND，支路之间用 OR。','第二条支路里的“非 xD”要写成 NOT xD，并用括号保持优先级。'],
      plant:'none', settings:{},
      starter:`PROGRAM BasicLogic
VAR_INPUT
  xA : BOOL;
  xB : BOOL;
  xC : BOOL;
  xD : BOOL;
END_VAR
VAR_OUTPUT
  xLamp : BOOL;
END_VAR

(* TODO: 串并联 + 常闭。当前只写了简化表达式。 *)
xLamp := xA OR xB;
END_PROGRAM`,
      solution:`PROGRAM BasicLogic
VAR_INPUT
  xA : BOOL;
  xB : BOOL;
  xC : BOOL;
  xD : BOOL;
END_VAR
VAR_OUTPUT
  xLamp : BOOL;
END_VAR
// 两条支路分别求值。第一条要求 A、B 同时接通，第二条要求 C 接通、D 断开。

xLamp := (xA AND xB) OR (xC AND NOT xD);
END_PROGRAM`,
      tests:[
        {name:'串联支路：xA 与 xB 同时为 1',steps:[{set:{xA:1,xB:1,xC:0,xD:0},scans:1,expect:[{var:'xLamp',scope:'output',eq:true}]}]},
        {name:'并联常闭支路：xC=1 且 xD=0',steps:[{set:{xA:0,xB:0,xC:1,xD:0},scans:1,expect:[{var:'xLamp',scope:'output',eq:true}]}]},
        {name:'常闭断开：xD=1 阻断 xC',steps:[{set:{xA:0,xB:0,xC:1,xD:1},scans:1,expect:[{var:'xLamp',scope:'output',eq:false}]}]},
        {name:'串联缺一：仅 xA=1 不接通',steps:[{set:{xA:1,xB:0,xC:0,xD:0},scans:1,expect:[{var:'xLamp',scope:'output',eq:false}]}]},
        {name:'无输入：全部断开',steps:[{set:{xA:0,xB:0,xC:0,xD:0},scans:1,expect:[{var:'xLamp',scope:'output',eq:false}]}]},
        {name:'两条支路同时有效仍接通',steps:[{set:{xA:1,xB:1,xC:1,xD:0},scans:1,expect:[{var:'xLamp',scope:'output',eq:true}]}]}
      ]
    },
    {
      id:'start-hold', level:'beginner', chapter:'ch08',
      title:'分级练习：启保停与停止优先',
      brief:'自保持、运行允许与停止优先',
      summary:'启动请求 xStart 使电机 xMotor 得电并自保持；xStop 或 xPermit=0 时必须停止，同时请求启动与停止也以停止优先。',
      mission:'写出 xMotor 的条件，用 5 个场景检查自保持、停止优先与重新启动。',
      objectives:['用线圈自保持实现启保停','保证停止条件优先于启动','断开允许后不会自动重新启动'],
      hints:['先让 xStop 和 xPermit 都作为停止条件参与 AND，再考虑 xStart 与 xMotor 的 OR 自保持。','停止优先意味着 xStop=1 或 xPermit=0 时，xMotor 必须为 0，哪怕 xStart=1。'],
      plant:'none', settings:{},
      starter:`PROGRAM StartStopExercise
VAR_INPUT
  xStart : BOOL;
  xStop : BOOL;
  xPermit : BOOL := TRUE;
END_VAR
VAR_OUTPUT
  xMotor : BOOL;
END_VAR

(* TODO: 缺少停止条件。 *)
xMotor := xPermit AND (xStart OR xMotor);
END_PROGRAM`,
      solution:`PROGRAM StartStopExercise
VAR_INPUT
  xStart : BOOL;
  xStop : BOOL;
  xPermit : BOOL := TRUE;
END_VAR
VAR_OUTPUT
  xMotor : BOOL;
END_VAR
// 停止条件放在自保持支路外，按住启动也不能绕过停止。

xMotor := xPermit AND NOT xStop AND (xStart OR xMotor);
END_PROGRAM`,
      tests:[
        {name:'按下启动：输出得电',steps:[{set:{xStart:1,xStop:0,xPermit:1},scans:1,expect:[{var:'xMotor',scope:'output',eq:true}]}]},
        {name:'释放启动后自保持',steps:[{set:{xStart:1,xStop:0,xPermit:1},scans:1},{set:{xStart:0},scans:2,everyScan:true,expect:[{var:'xMotor',scope:'output',eq:true,label:'释放启动后 xMotor 仍保持 1'}]}]},
        {name:'停止优先：启动与停止同时为 1',steps:[{set:{xStart:1,xStop:1,xPermit:1},scans:1,expect:[{var:'xMotor',scope:'output',eq:false}]}]},
        {name:'运行中按下停止',steps:[{set:{xStart:1,xStop:0,xPermit:1},scans:1},{set:{xStart:0,xStop:1},scans:1,expect:[{var:'xMotor',scope:'output',eq:false}]}]},
        {name:'断开运行允许后不会自动重启',steps:[{set:{xStart:1,xStop:0,xPermit:1},scans:1},{set:{xStart:0,xPermit:0},scans:1,expect:[{var:'xMotor',scope:'output',eq:false}]},{set:{xPermit:1},scans:2,everyScan:true,expect:[{var:'xMotor',scope:'output',eq:false,label:'恢复允许但无启动请求时 xMotor 保持 0'}]}]}
      ]
    },
    {
      id:'set-reset', level:'beginner', chapter:'ch08',
      title:'分级练习：SET / RESET 置位复位',
      brief:'置位保持、复位清零与复位优先',
      summary:'xSet 置位 xLamp 后保持为 1；xReset 复位后保持为 0。两个条件同时有效时复位优先，输出为 0。',
      mission:'用 IF / ELSIF 实现带复位优先的置位复位逻辑；自动验收会检查保持、复位与同时有效。',
      objectives:['区分普通线圈的每周期覆盖与置位复位的保持','实现复位优先','验证释放输入后的状态保持'],
      hints:['普通赋值每个扫描都会覆盖旧值；置位/复位需要让输出保留上一扫描值。','将 xReset 放在 IF 的第一分支，xSet 放在 ELSIF，确保同时为 1 时复位优先。'],
      plant:'none', settings:{},
      starter:`PROGRAM SetResetExercise
VAR_INPUT
  xSet : BOOL;
  xReset : BOOL;
END_VAR
VAR_OUTPUT
  xLamp : BOOL;
END_VAR

(* TODO: 每个扫描直接跟随 xSet，没有保持和复位优先。 *)
xLamp := xSet;
END_PROGRAM`,
      solution:`PROGRAM SetResetExercise
VAR_INPUT
  xSet : BOOL;
  xReset : BOOL;
END_VAR
VAR_OUTPUT
  xLamp : BOOL;
END_VAR
// 先检查复位。两者都不动作时没有赋值，灯保持上次状态。

IF xReset THEN
  xLamp := FALSE;
ELSIF xSet THEN
  xLamp := TRUE;
END_IF;
END_PROGRAM`,
      tests:[
        {name:'置位后释放仍保持',steps:[{set:{xSet:1,xReset:0},scans:1,expect:[{var:'xLamp',scope:'output',eq:true}]},{set:{xSet:0},scans:3,everyScan:true,expect:[{var:'xLamp',scope:'output',eq:true,label:'释放 xSet 后 xLamp 保持 1'}]}]},
        {name:'复位后释放仍保持关闭',steps:[{set:{xSet:1,xReset:0},scans:1},{set:{xSet:0,xReset:1},scans:1,expect:[{var:'xLamp',scope:'output',eq:false}]},{set:{xReset:0},scans:3,everyScan:true,expect:[{var:'xLamp',scope:'output',eq:false,label:'释放 xReset 后 xLamp 保持 0'}]}]},
        {name:'同时置位复位：复位优先',steps:[{set:{xSet:1,xReset:1},scans:1,expect:[{var:'xLamp',scope:'output',eq:false}]}]},
        {name:'复位释放后可再次置位',steps:[{set:{xSet:1,xReset:0},scans:1},{set:{xSet:0,xReset:1},scans:1},{set:{xSet:1,xReset:0},scans:1,expect:[{var:'xLamp',scope:'output',eq:true}]}]},
        {name:'输出已为 1 时同时置位复位仍清除',steps:[{set:{xSet:1,xReset:0},scans:1},{set:{xSet:1,xReset:1},scans:1,expect:[{var:'xLamp',scope:'output',eq:false,label:'已有 1 在复位优先时被清 0'}]}]}
      ]
    },
    {
      id:'timer-edge', level:'intermediate', chapter:'ch08',
      title:'分级练习：TON 与 R_TRIG',
      brief:'30 ms 延时与单扫描上升沿脉冲',
      summary:'xEnable 持续为 1 满 30 ms 后 xTimed 才为 1，失能立即复位；xSignal 每次从 0 到 1 时 xPulse 只输出一个扫描周期。',
      mission:'调用 delay : TON（PT=30 ms）和 edge : R_TRIG，自动验收会读取 ET/Q 边界与连续高电平。',
      objectives:['用 TON 实现精确的 30 ms 延时','理解导通不等于立即输出','用 R_TRIG 生成单扫描脉冲'],
      hints:['TON 的 Q 不会在 IN 变 1 的瞬间立刻为 1；要等 ET 达到 PT。','R_TRIG 需要给 CLK 连续输入，Q 只在 0→1 的那一次调用为 1；持续高电平不会重复触发。'],
      plant:'none', settings:{},
      starter:`PROGRAM TimerEdgeExercise
VAR_INPUT
  xEnable : BOOL;
  xSignal : BOOL;
END_VAR
VAR_OUTPUT
  xTimed : BOOL;
  xPulse : BOOL;
END_VAR
VAR
  delay : TON;
  edge : R_TRIG;
END_VAR

(* TODO: 延时时间与边沿检测都不正确。 *)
delay(IN := xEnable, PT := T#20ms);
xTimed := delay.Q;
xPulse := xSignal;
END_PROGRAM`,
      solution:`PROGRAM TimerEdgeExercise
VAR_INPUT
  xEnable : BOOL;
  xSignal : BOOL;
END_VAR
VAR_OUTPUT
  xTimed : BOOL;
  xPulse : BOOL;
END_VAR
VAR
  delay : TON;
  edge : R_TRIG;
END_VAR
// 持续使能 30 ms 才到时，提前断开会清零。

delay(IN := xEnable, PT := T#30ms);
xTimed := delay.Q;
// 边沿实例记住上次电平，持续为真时只在第一轮发出脉冲。
edge(CLK := xSignal);
xPulse := edge.Q;
END_PROGRAM`,
      tests:[
        {name:'30 ms 之前输出保持 0',steps:[{set:{xEnable:1,xSignal:0},scans:3,everyScan:true,expect:[{var:'xTimed',scope:'output',eq:false,label:'到时前 xTimed 应保持 0'}]}]},
        {name:'持续使能满 30 ms 后输出',steps:[{set:{xEnable:1,xSignal:0},scans:3},{scans:1,expect:[{var:'xTimed',scope:'output',eq:true,label:'t=30 ms 时 xTimed 为 1'}]}]},
        {name:'断开使能立即复位',steps:[{set:{xEnable:1,xSignal:0},scans:4},{set:{xEnable:0},scans:1,expect:[{var:'xTimed',scope:'output',eq:false}]}]},
        {name:'上升沿只输出一个扫描周期',steps:[{set:{xEnable:0,xSignal:0},scans:1},{set:{xSignal:1},scans:1,expect:[{var:'xPulse',scope:'output',eq:true}]},{scans:2,everyScan:true,expect:[{var:'xPulse',scope:'output',eq:false,label:'保持 xSignal=1 后 xPulse 回到 0'}]}]},
        {name:'下降沿之后再次产生脉冲',steps:[{set:{xEnable:0,xSignal:1},scans:1},{scans:1},{set:{xSignal:0},scans:1},{set:{xSignal:1},scans:1,expect:[{var:'xPulse',scope:'output',eq:true}]}]}
      ]
    },
    {
      id:'tof-tp', level:'intermediate', chapter:'ch08',
      title:'分级练习：TOF 与 TP 定时器',
      brief:'关断延时与定宽脉冲',
      summary:'xOff 用 TOF（PT=30 ms）：IN 为 1 时立即输出，IN 变 0 后 Q 继续保持 30 ms；xPulse 用 TP（PT=40 ms）：xTrigger 上升沿启动 40 ms 定宽脉冲，期间再次上升沿不会延长。',
      mission:'把两个实例分别声明为 TOF 与 TP，不要用 TON 代替；自动验收会检查边界、ET 与非重触发。',
      objectives:['区分 TON、TOF 与 TP 的启动条件','理解 PT 边界与 ET 的含义','验证脉冲期间不重触发'],
      hints:['TOF 的 Q 在 IN=1 时立即为 1，IN 变 0 后还要等 PT 结束才变 0。','TP 只在 IN 上升沿启动一次；脉冲期间的新上升沿不会延长 PT。把实例声明成 TOF / TP，而不是 TON。'],
      plant:'none', settings:{},
      starter:`PROGRAM TofTpExercise
VAR_INPUT
  xEnable : BOOL;
  xTrigger : BOOL;
END_VAR
VAR_OUTPUT
  xOff : BOOL;
  xPulse : BOOL;
END_VAR
VAR
  off : TON;
  pulse : TON;
END_VAR

(* TODO: 两个实例都误用 TON；请改成 TOF 与 TP 并核对行为。 *)
off(IN := xEnable, PT := T#30ms);
xOff := off.Q;
pulse(IN := xTrigger, PT := T#40ms);
xPulse := pulse.Q;
END_PROGRAM`,
      solution:`PROGRAM TofTpExercise
VAR_INPUT
  xEnable : BOOL;
  xTrigger : BOOL;
END_VAR
VAR_OUTPUT
  xOff : BOOL;
  xPulse : BOOL;
END_VAR
VAR
  off : TOF;
  pulse : TP;
END_VAR
// 关断延时从输入变为假时开始，期间重新接通会取消关断。

off(IN := xEnable, PT := T#30ms);
xOff := off.Q;
// 上升沿启动 40 ms 脉冲，触发信号提前消失也不缩短脉冲。
pulse(IN := xTrigger, PT := T#40ms);
xPulse := pulse.Q;
END_PROGRAM`,
      tests:[
        {name:'TOF：IN=1 时立即输出',steps:[{set:{xEnable:1,xTrigger:0},scans:1,expect:[{var:'xOff',scope:'output',eq:true,label:'首个扫描 xOff 立即为 1'}]}]},
        {name:'TOF：IN 变 0 后保持 30 ms 再关断',steps:[
          {set:{xEnable:1,xTrigger:0},scans:1},
          {set:{xEnable:0},scans:1,expect:[{var:'xOff',scope:'output',eq:true,label:'IN 刚断开时 xOff 仍为 1'}]},
          {scans:2,everyScan:true,expect:[{var:'xOff',scope:'output',eq:true,label:'断开 20 ms 内 xOff 保持 1'}]},
          {scans:1,expect:[{var:'xOff',scope:'output',eq:false,label:'断开满 30 ms 后 xOff 回到 0'}]}
        ]},
        {name:'TOF：重新使能立即恢复输出',steps:[
          {set:{xEnable:1,xTrigger:0},scans:1},
          {set:{xEnable:0},scans:2},
          {set:{xEnable:1},scans:1,expect:[{var:'xOff',scope:'output',eq:true,label:'重新使能后 xOff 立即为 1'}]}
        ]},
        {name:'TP：上升沿启动 40 ms 脉冲',steps:[
          {set:{xEnable:0,xTrigger:0},scans:1},
          {set:{xTrigger:1},scans:1,expect:[{var:'xPulse',scope:'output',eq:true,label:'上升沿当次扫描 xPulse 为 1'}]},
          {set:{xTrigger:0},scans:3,everyScan:true,expect:[{var:'xPulse',scope:'output',eq:true,label:'触发后 30 ms 内 xPulse 保持 1'}]},
          {scans:1,expect:[{var:'xPulse',scope:'output',eq:false,label:'触发满 40 ms 后 xPulse 回到 0'}]}
        ]},
        {name:'TP：脉冲期间再次上升沿不会延长',steps:[
          {set:{xEnable:0,xTrigger:0},scans:1},
          {set:{xTrigger:1},scans:1},
          {set:{xTrigger:0},scans:1},
          {set:{xTrigger:1},scans:1},
          {set:{xTrigger:0},scans:1,expect:[{var:'xPulse',scope:'output',eq:true,label:'原脉冲 30 ms 时仍为 1'}]},
          {scans:1,expect:[{var:'xPulse',scope:'output',eq:false,label:'原脉冲 40 ms 结束时为 0，未被再次上升沿延长'}]}
        ]}
      ]
    },
    {
      id:'ctu', level:'intermediate', chapter:'ch08',
      title:'分级练习：CTU 计数与复位',
      brief:'上升沿计数、保持不重复与完成比较',
      summary:'用 CTU 统计 xPulse 的上升沿：iCount 显示计数值（PV=3），xDone 在达到 3 时置 1 并保持；xReset 清零，保持高电平不重复计数。',
      mission:'把计数器实例接到 xPulse / xReset，并输出 CV 与 Q。注意 CTU 只对上升沿计数，CV 会继续增长而 Q 保持为 1。',
      objectives:['调用 CTU 并读取 CV / Q 引脚','区分电平与上升沿','理解复位优先与 Q 的比较行为'],
      hints:['CTU 的 CU 只对上升沿计数；持续高电平不会每个扫描都加 1。','RESET 优先于计数：复位为 1 时 CV=0。用 counter.CV / counter.Q 输出，不要自己用 IF 累加。'],
      plant:'none', settings:{},
      starter:`PROGRAM CounterExercise
VAR_INPUT
  xPulse : BOOL;
  xReset : BOOL;
END_VAR
VAR_OUTPUT
  iCount : INT;
  xDone : BOOL;
END_VAR

(* TODO: 每个高电平和复位都直接修改计数，没有使用 CTU。 *)
IF xReset THEN
  iCount := 0;
ELSIF xPulse THEN
  iCount := iCount + 1;
END_IF;
xDone := iCount >= 3;
END_PROGRAM`,
      solution:`PROGRAM CounterExercise
VAR_INPUT
  xPulse : BOOL;
  xReset : BOOL;
END_VAR
VAR_OUTPUT
  iCount : INT;
  xDone : BOOL;
END_VAR
VAR
  counter : CTU;
END_VAR
// CTU 在上升沿计数。保持高电平不会连加，复位与上升沿同时出现时复位优先。

counter(CU := xPulse, RESET := xReset, PV := 3);
// CV 是当前次数，Q 表示次数已达到预设值。
iCount := counter.CV;
xDone := counter.Q;
END_PROGRAM`,
      tests:[
        {name:'三次上升沿计到 3 并置完成',steps:[
          {set:{xPulse:0,xReset:0},scans:1},
          {set:{xPulse:1},scans:1,expect:[{var:'iCount',eq:1},{var:'xDone',eq:false}]},
          {set:{xPulse:0},scans:1},
          {set:{xPulse:1},scans:1,expect:[{var:'iCount',eq:2}]},
          {set:{xPulse:0},scans:1},
          {set:{xPulse:1},scans:1,expect:[{var:'iCount',eq:3},{var:'xDone',scope:'output',eq:true}]}
        ]},
        {name:'持续高电平只计一次',steps:[{set:{xPulse:1,xReset:0},scans:3,everyScan:true,expect:[{var:'iCount',eq:1,label:'xPulse 保持 3 个扫描，iCount 只增加 1'}]}]},
        {name:'复位清零',steps:[{set:{xPulse:1,xReset:0},scans:1},{set:{xPulse:0,xReset:1},scans:1,expect:[{var:'iCount',eq:0},{var:'xDone',scope:'output',eq:false}]}]},
        {name:'复位时保持高电平不立即重计',steps:[{set:{xPulse:1,xReset:0},scans:1},{set:{xReset:1},scans:1,expect:[{var:'iCount',eq:0}]},{scans:2,expect:[{var:'iCount',eq:0,label:'高电平保持且复位期间不产生新上升沿'}]}]},
        {name:'复位和脉冲同拍，松开复位不能凭空计数',steps:[
          {set:{xPulse:1,xReset:1},scans:1,expect:[{var:'iCount',scope:'output',eq:0,label:'复位优先，计数端子为 0'}]},
          {set:{xReset:0},scans:2,everyScan:true,expect:[{var:'iCount',scope:'output',eq:0,label:'xPulse 一直为 1，松开复位后计数端子仍为 0'}]},
          {set:{xPulse:0},scans:1},
          {set:{xPulse:1},scans:1,expect:[{var:'iCount',scope:'output',eq:1,label:'新的上升沿计一次'}]}
        ]},
        {name:'达到设定值后继续计数且完成保持',steps:[
          {set:{xPulse:0,xReset:0},scans:1},
          {set:{xPulse:1},scans:1},{set:{xPulse:0},scans:1},
          {set:{xPulse:1},scans:1},{set:{xPulse:0},scans:1},
          {set:{xPulse:1},scans:1},{set:{xPulse:0},scans:1},
          {set:{xPulse:1},scans:1,expect:[{var:'iCount',eq:4,label:'第 4 个上升沿后 iCount 为 4'},{var:'xDone',scope:'output',eq:true,label:'超过 PV 后 xDone 保持 1'}]}
        ]}
      ]
    },
    {
      id:'qualified-count', level:'intermediate', chapter:'ch11',
      title:'稳定计件与批次封顶',
      brief:'20 ms 确认、重新武装与满批 2 件',
      summary:'教材计件逻辑：xPhotoBlocked 持续 20 ms 才确认遮挡并产生一次 xCountEvent；透光持续 20 ms 才允许下一次计数（xArmed）；xEnable 允许接收事件；每批最多 2 件，xResetEvent 清零并要求重新透光确认。',
      mission:'用两个 TON、一个 R_TRIG 与显式的武装/消费顺序实现计件。自动验收覆盖抖动、短透光、满批、复位与禁用。',
      objectives:['用两个 TON 区分“连续遮挡”和“连续透光”','上升沿到达时先检查 xArmed 再消费','复位优先并封顶每批 2 件'],
      hints:['先做两个 TON：一个确认连续遮挡 20 ms，一个确认连续透光 20 ms；再用 R_TRIG 把确认结果变成一次事件。','事件到达时先判断 xArmed，再消费 xArmed；只有在透光确认后才重新武装。','复位优先并封顶为 2 件；xEnable=0 时不计数，也不能留下可复用的旧事件。'],
      plant:'none', settings:{},
      starter:`PROGRAM QualifiedBatchExercise
VAR_INPUT
  xPhotoBlocked : BOOL;
  xEnable : BOOL;
  xResetEvent : BOOL;
END_VAR
VAR_OUTPUT
  xArmed : BOOL;
  xCountEvent : BOOL;
  iCount : INT;
  xBatchFull : BOOL;
END_VAR
VAR
  oldBlocked : BOOL;
END_VAR

(* TODO: 没有消抖、武装或批次封顶，直接对遮挡边沿计数。 *)
xCountEvent := xPhotoBlocked AND NOT oldBlocked AND xEnable;
oldBlocked := xPhotoBlocked;
IF xResetEvent THEN
  iCount := 0;
ELSIF xCountEvent THEN
  iCount := iCount + 1;
END_IF;
xBatchFull := iCount >= 2;
END_PROGRAM`,
      solution:`PROGRAM QualifiedBatchExercise
VAR_INPUT
  xPhotoBlocked : BOOL;
  xEnable : BOOL;
  xResetEvent : BOOL;
END_VAR
VAR_OUTPUT
  xArmed : BOOL;
  xCountEvent : BOOL;
  iCount : INT;
  xBatchFull : BOOL;
END_VAR
VAR
  tonBlocked : TON;
  tonClear : TON;
  rtBlocked : R_TRIG;
END_VAR
// 分别确认稳定遮挡和稳定透光，防止短暂抖动被当作新物料。

tonBlocked(IN := xPhotoBlocked, PT := T#20ms);
tonClear(IN := NOT xPhotoBlocked, PT := T#20ms);
rtBlocked(CLK := tonBlocked.Q);

// 稳定透光后重新允许计件，复位优先。
IF xResetEvent THEN
  xArmed := FALSE;
ELSIF tonClear.Q THEN
  xArmed := TRUE;
END_IF;

// 边沿产生后才检查使能，避免中途开启使能造成重复计件。
xCountEvent := rtBlocked.Q AND xArmed AND xEnable AND NOT xResetEvent;

// 即使本次未计数，也要等下一次稳定透光。
IF rtBlocked.Q THEN
  xArmed := FALSE;
END_IF;

IF xResetEvent THEN
  iCount := 0;
ELSIF xCountEvent AND (iCount < 2) THEN
  iCount := iCount + 1;
END_IF;
xBatchFull := iCount >= 2;
END_PROGRAM`,
      tests:[
        {name:'透光 20 ms 后允许计件',steps:[{set:{xEnable:1,xPhotoBlocked:0,xResetEvent:0},scans:3,expect:[{var:'xArmed',eq:true,label:'t=20 ms 时 xArmed 置 1'}]}]},
        {name:'稳定遮挡 20 ms 产生一次计件事件',steps:[
          {set:{xEnable:1,xPhotoBlocked:0,xResetEvent:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3,expect:[{var:'iCount',eq:1},{var:'xCountEvent',eq:true,label:'遮挡确认时 xCountEvent 为 1'},{var:'xArmed',eq:false,label:'到达事件被消费后 xArmed 清零'}]},
          {scans:1,expect:[{var:'xCountEvent',eq:false,label:'下一扫描 xCountEvent 回到 0'}]}
        ]},
        {name:'短暂透光不足以重新武装',steps:[
          {set:{xEnable:1,xPhotoBlocked:0,xResetEvent:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3},
          {set:{xPhotoBlocked:0},scans:1},
          {set:{xPhotoBlocked:1},scans:4,expect:[{var:'iCount',eq:1,label:'1 个扫描的透光不计数'},{var:'xArmed',eq:false}]}
        ]},
        {name:'重新透光并遮挡完成满批',steps:[
          {set:{xEnable:1,xPhotoBlocked:0,xResetEvent:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3},
          {set:{xPhotoBlocked:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3,expect:[{var:'iCount',eq:2},{var:'xCountEvent',eq:true},{var:'xBatchFull',eq:true},{var:'xArmed',eq:false}]},
          {scans:1,expect:[{var:'xCountEvent',eq:false}]}
        ]},
        {name:'满批后封顶为 2',steps:[
          {set:{xEnable:1,xPhotoBlocked:0,xResetEvent:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3},
          {set:{xPhotoBlocked:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3},
          {set:{xPhotoBlocked:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3,expect:[{var:'iCount',eq:2,label:'满批后再计件仍封顶为 2'},{var:'xBatchFull',eq:true},{var:'xCountEvent',eq:true,label:'满批时到达事件仍输出并消费'},{var:'xArmed',eq:false}]}
        ]},
        {name:'复位清零且遮挡中不重新武装',steps:[
          {set:{xEnable:1,xPhotoBlocked:0,xResetEvent:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3},
          {set:{xResetEvent:1},scans:1,expect:[{var:'iCount',eq:0},{var:'xArmed',eq:false},{var:'xCountEvent',eq:false}]},
          {set:{xResetEvent:0},scans:4,expect:[{var:'iCount',eq:0},{var:'xArmed',eq:false,label:'持续遮挡时复位后不重新武装'}]},
          {set:{xPhotoBlocked:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3,expect:[{var:'iCount',eq:1,label:'重新透光确认后可以再次计件'}]}
        ]},
        {name:'禁用接收不计数但消费到达事件',steps:[
          {set:{xEnable:1,xPhotoBlocked:0,xResetEvent:0},scans:3},
          {set:{xEnable:0,xPhotoBlocked:1},scans:3,expect:[{var:'iCount',eq:0},{var:'xCountEvent',eq:false},{var:'xArmed',eq:false,label:'禁用时到达事件仍被消费，xArmed 清零'}]},
          {set:{xEnable:1,xPhotoBlocked:0},scans:3},
          {set:{xPhotoBlocked:1},scans:3,expect:[{var:'iCount',eq:1}]}
        ]}
      ]
    },
    {
      id:'interlock', level:'intermediate', chapter:'ch08',
      title:'分级练习：互锁与输送带换向',
      brief:'正反转互斥、停止后换向与设备方向',
      summary:'正反转互锁：同时请求两个方向时两路输出都关闭；运行时保持原方向，直到 xPermit=0 才停止；停止后单独请求另一方向才能换向。输送带模型由 xForward / xReverse 实际驱动。',
      mission:'实现带旧值记忆的互锁逻辑并接上输送带；自动验收既检查输出端子，也检查设备实际速度与方向。',
      objectives:['互锁防止两路同时得电','保持当前方向直到允许断开','理解命令、端子与机械换向的时序差别'],
      hints:['互锁需要让正转和反转互相排斥，同时把当前输出作为旧值保持。','同时按下两个方向启动时，两个方向都必须为 0；换向必须等 xPermit=0 让两路都停止后再单独启动。'],
      plant:'conveyor', settings:{},
      starter:`PROGRAM InterlockExercise
VAR_INPUT
  xForwardStart : BOOL;
  xReverseStart : BOOL;
  xPermit : BOOL := TRUE;
END_VAR
VAR_OUTPUT
  xForward : BOOL;
  xReverse : BOOL;
END_VAR

(* TODO: 直接跟随请求，没有互斥和保持。 *)
xForward := xForwardStart;
xReverse := xReverseStart;
END_PROGRAM`,
      solution:`PROGRAM InterlockExercise
VAR_INPUT
  xForwardStart : BOOL;
  xReverseStart : BOOL;
  xPermit : BOOL := TRUE;
END_VAR
VAR_OUTPUT
  xForward : BOOL;
  xReverse : BOOL;
END_VAR
VAR
  oldForward : BOOL;
  oldReverse : BOOL;
END_VAR
// 先保存两个方向的旧状态，让两条互锁逻辑读到相同的起点。

oldForward := xForward;
oldReverse := xReverse;
// 互锁检查对向旧状态，自保持使用本方向旧状态。
xForward := xPermit AND NOT oldReverse
  AND ((xForwardStart AND NOT xReverseStart) OR oldForward);
xReverse := xPermit AND NOT oldForward
  AND ((xReverseStart AND NOT xForwardStart) OR oldReverse);
END_PROGRAM`,
      tests:[
        {name:'同时请求两个方向：两路输出均关闭',steps:[{set:{xForwardStart:1,xReverseStart:1,xPermit:1},scans:3,everyScan:true,expect:[{var:'xForward',scope:'output',eq:false},{var:'xReverse',scope:'output',eq:false}]}]},
        {name:'单独请求正转并保持',steps:[{set:{xForwardStart:1,xReverseStart:0,xPermit:1},scans:1,expect:[{var:'xForward',scope:'output',eq:true},{var:'xReverse',scope:'output',eq:false}]},{set:{xForwardStart:0},scans:2,everyScan:true,expect:[{var:'xForward',scope:'output',eq:true,label:'释放请求后 xForward 保持 1'},{var:'xReverse',scope:'output',eq:false}]}]},
        {name:'正转运行中请求反转仍保持正转',steps:[{set:{xForwardStart:1,xReverseStart:0,xPermit:1},scans:2},{set:{xForwardStart:0,xReverseStart:1},scans:3,everyScan:true,expect:[{var:'xForward',scope:'output',eq:true},{var:'xReverse',scope:'output',eq:false,label:'未断开允许前 xReverse 保持 0'}]}]},
        {name:'断开运行允许后两路关闭且不自动重启',steps:[{set:{xForwardStart:1,xReverseStart:0,xPermit:1},scans:2},{set:{xForwardStart:0,xPermit:0},scans:1,expect:[{var:'xForward',scope:'output',eq:false},{var:'xReverse',scope:'output',eq:false}]},{set:{xPermit:1},scans:2,everyScan:true,expect:[{var:'xForward',scope:'output',eq:false,label:'恢复允许但无新请求时 xForward 保持 0'},{var:'xReverse',scope:'output',eq:false}]}]},
        {name:'停止后单独请求反转',steps:[{set:{xForwardStart:1,xReverseStart:0,xPermit:1},scans:2},{set:{xForwardStart:0,xPermit:0},scans:2},{set:{xPermit:1,xReverseStart:1},scans:1,expect:[{var:'xForward',scope:'output',eq:false},{var:'xReverse',scope:'output',eq:true}]}]},
        {name:'输送带实际正转、停止与反转',steps:[
          {set:{xForwardStart:1,xReverseStart:0,xPermit:1},scans:80,expect:[{plant:'driveDirection',eq:1},{plant:'speed',gte:100,label:'正转后输送带速度应不小于 100 mm/s'},{plant:'feedback',eq:true}]},
          {set:{xForwardStart:0,xPermit:0},scans:1,expect:[{var:'xForward',scope:'output',eq:false}]},
          {set:{xForwardStart:0,xReverseStart:1,xPermit:1},scans:120,expect:[{var:'xReverse',scope:'output',eq:true},{plant:'driveDirection',eq:-1},{plant:'speed',lte:-100,label:'换向后输送带速度应不大于 -100 mm/s'}]}
        ]}
      ]
    },
    {
      id:'cylinder', level:'mastery', chapter:'ch21',
      title:'分级练习：气缸顺序与故障复位',
      brief:'状态机、3 s 看门狗与故障锁存',
      summary:'单电控气缸顺序：xStart 上升沿进入伸出 iStep=10；xExtended 后转缩回 iStep=20；xRetracted 后回 0。运行超过 3 s 置 xFault 并回到 0；xReset 清故障，但必须等 xStart 新的上升沿才能重启。',
      mission:'完成带 R_TRIG 与 TON 的状态机，接上气缸模型；自动验收覆盖正常往返、卡住超时、复位不重启与重新启动。',
      objectives:['用 iStep 编号管理顺序步骤','用 R_TRIG 只接受新的启动事件','故障锁存并优先于普通步骤'],
      hints:['用 iStep=0/10/20 表示原位/伸出/缩回；用 R_TRIG 只接受新的启动上升沿。','超时看门狗在 iStep=10 或 20 时计时；超过 3 s 先置 xFault 并回 iStep=0。','xReset 清故障但不能自己启动；清除后仍需要新的 xStart 上升沿。'],
      plant:'cylinder', settings:{travel:400},
      starter:`PROGRAM CylinderSequenceExercise
VAR_INPUT
  xStart : BOOL;
  xReset : BOOL;
  xExtended : BOOL;
  xRetracted : BOOL := TRUE;
END_VAR
VAR_OUTPUT
  xExtend : BOOL;
  xFault : BOOL;
  iStep : INT;
END_VAR

(* TODO: 没有顺序步骤、超时看门狗与故障复位。 *)
xExtend := xStart AND NOT xExtended;
xFault := FALSE;
iStep := 0;
END_PROGRAM`,
      solution:`PROGRAM CylinderSequenceExercise
VAR_INPUT
  xStart : BOOL;
  xReset : BOOL;
  xExtended : BOOL;
  xRetracted : BOOL := TRUE;
END_VAR
VAR_OUTPUT
  xExtend : BOOL;
  xFault : BOOL;
  iStep : INT;
END_VAR
VAR
  edge : R_TRIG;
  timeout : TON;
END_VAR
// 启动只认上升沿，长按不会在返回原位后再次启动。

edge(CLK := xStart);
// 伸出和缩回共用一次计时。3 秒内未完成往返就锁存故障。
timeout(IN := iStep = 10 OR iStep = 20, PT := T#3s);
IF xReset THEN
  iStep := 0;
  xFault := FALSE;
ELSIF timeout.Q THEN
  xFault := TRUE;
  iStep := 0;
ELSIF NOT xFault THEN
  IF iStep = 0 AND edge.Q AND xRetracted THEN
    iStep := 10;
  ELSIF iStep = 10 AND xExtended THEN
    iStep := 20;
  ELSIF iStep = 20 AND xRetracted THEN
    iStep := 0;
  END_IF;
END_IF;
// 步骤 10 以外均断开阀线圈，包括回程和故障状态。
xExtend := iStep = 10 AND NOT xFault;
END_PROGRAM`,
      tests:[
        {name:'正常往返：伸出 → 缩回 → 原位',steps:[
          {set:{xStart:1,xReset:0},scans:1,expect:[{var:'iStep',eq:10},{var:'xExtend',scope:'output',eq:true}]},
          {set:{xStart:0},scans:50,expect:[{var:'iStep',eq:20,label:'伸出到位后进入缩回步骤 iStep=20'},{var:'xExtend',scope:'output',eq:false}]},
          {scans:50,expect:[{var:'iStep',eq:0},{var:'xExtend',scope:'output',eq:false},{var:'xFault',scope:'output',eq:false,label:'回原位后 xFault=0'},{plant:'retracted',eq:true}]}
        ]},
        {name:'卡住 3 s 超时并锁存故障',steps:[
          {set:{xStart:1,xReset:0},scans:1},
          {set:{xStart:0},faults:{jam:true},scans:310,expect:[{var:'xFault',scope:'output',eq:true,label:'卡住超过 3 s 后 xFault=1'},{var:'xExtend',scope:'output',eq:false},{var:'iStep',eq:0}]},
          {faults:{jam:false},set:{xReset:1},scans:1,expect:[{var:'xFault',scope:'output',eq:false,label:'xReset 清除故障'}]},
          {set:{xReset:0},scans:3,expect:[{var:'iStep',eq:0},{var:'xExtend',scope:'output',eq:false,label:'复位后不因旧启动电平自动重启'}]}
        ]},
        {name:'复位后需要新的启动上升沿',steps:[
          {set:{xStart:1,xReset:0},scans:1},
          {set:{xStart:0},faults:{jam:true},scans:310},
          {faults:{jam:false},set:{xStart:1,xReset:1},scans:1},
          {set:{xReset:0},scans:3,expect:[{var:'iStep',eq:0},{var:'xExtend',scope:'output',eq:false,label:'xStart 仍为 1 时没有新上升沿'}]},
          {set:{xStart:0},scans:1},
          {set:{xStart:1},scans:1,expect:[{var:'iStep',eq:10},{var:'xExtend',scope:'output',eq:true,label:'新的上升沿重新启动伸出'}]}
        ]}
      ]
    },
    {
      id:'servo', level:'mastery', chapter:'ch13',
      title:'分级练习：伺服定位与报警复位',
      brief:'目标直通、报警锁存与复位恢复',
      summary:'伺服轴由 xAxisEnable 使能，目标 iTarget（0.1 mm）送到 iTargetPosition；报警时 xAxisFault=1，必须关闭使能并锁存 xAlarm；卡住清除且目标合法后，xReset 才解除锁存并恢复定位。',
      mission:'实现报警锁存（xAlarm），让 xAxisEnable 在报警时关断；自动验收通过真实伺服模型检查位置、到位与卡住报警。',
      objectives:['用状态锁存处理设备报警','区分报警输入、报警锁存与复位使能','在真实运动模型上观察位置与到位反馈'],
      hints:['报警需要锁存：xAxisFault=1 后即使设备故障消失，xAlarm 仍保持。','报警时 xAxisEnable 必须为 0；复位只有在 xReset=1 且 xAxisFault=0 时才允许清除锁存。'],
      plant:'servo', settings:{targetSpeed:100,acceleration:500,deceleration:500},
      starter:`PROGRAM ServoClosedLoop
VAR_INPUT
  xEnable : BOOL;
  xReset : BOOL;
  iTarget : INT := 800;
  xAxisFault : BOOL;
END_VAR
VAR_OUTPUT
  xAxisEnable : BOOL;
  xAxisReset : BOOL;
  iTargetPosition : INT;
  xAlarm : BOOL;
END_VAR

(* TODO: 没有锁存报警，也没有在报警时关闭使能。 *)
xAlarm := xAxisFault;
xAxisEnable := xEnable;
xAxisReset := xReset;
iTargetPosition := iTarget;
END_PROGRAM`,
      solution:`PROGRAM ServoClosedLoop
VAR_INPUT
  xEnable : BOOL;
  xReset : BOOL;
  iTarget : INT := 800;
  xAxisFault : BOOL;
END_VAR
VAR_OUTPUT
  xAxisEnable : BOOL;
  xAxisReset : BOOL;
  iTargetPosition : INT;
  xAlarm : BOOL;
END_VAR
VAR
  latched : BOOL;
END_VAR
// 用内部变量记住报警，即使现场信号消失也不会自动重启。

IF xAxisFault THEN
  latched := TRUE;
END_IF;
// 只有现场故障已消除，复位请求才能解除锁存。
IF xReset AND NOT xAxisFault THEN
  latched := FALSE;
END_IF;
xAlarm := latched;
xAxisEnable := xEnable AND NOT latched;
xAxisReset := xReset;
iTargetPosition := iTarget;
END_PROGRAM`,
      tests:[
        {name:'使能后定位到目标并到位',steps:[
          {set:{xEnable:1,xReset:0,iTarget:800},scans:20,expect:[{plant:'position',gt:0,label:'20 个扫描后轴已开始运动'},{var:'xAxisEnable',scope:'output',eq:true}]},
          {scans:130,expect:[{plant:'position',eq:800,label:'实际位置到达 800（80.0 mm）'},{plant:'inPosition',eq:true},{plant:'axisAlarm',eq:false},{var:'xAlarm',scope:'output',eq:false}]}
        ]},
        {name:'卡住报警：关闭使能并锁存',steps:[
          {set:{xEnable:1,xReset:0,iTarget:500},scans:5},
          {faults:{jam:true},scans:120,expect:[{plant:'axisAlarm',eq:true,label:'卡住超过 1 s 后设备报警'},{var:'xAlarm',scope:'output',eq:true},{var:'xAxisEnable',scope:'output',eq:false,label:'报警后 xAxisEnable 必须关断'}]},
          {faults:{jam:false},scans:10,everyScan:true,expect:[{var:'xAlarm',scope:'output',eq:true,label:'解除卡住但未复位时 xAlarm 保持锁存'},{var:'xAxisEnable',scope:'output',eq:false}]}
        ]},
        {name:'清除卡住并复位后重新定位',steps:[
          {set:{xEnable:1,xReset:0,iTarget:500},scans:5},
          {faults:{jam:true},scans:120},
          {faults:{jam:false},set:{xReset:1},scans:2,expect:[{var:'xAlarm',scope:'output',eq:false,label:'合法目标下复位解除锁存'},{var:'xAxisEnable',scope:'output',eq:true}]},
          {set:{xReset:0},scans:140,expect:[{plant:'position',eq:500,label:'恢复后定位到 50.0 mm'},{plant:'inPosition',eq:true},{plant:'axisAlarm',eq:false}]}
        ]},
        {name:'越界目标触发报警且复位无效',steps:[
          {set:{xEnable:1,xReset:0,iTarget:1200},scans:3,expect:[{plant:'axisAlarm',eq:true,label:'目标超过行程 1000 时设备报警'},{var:'xAlarm',scope:'output',eq:true},{var:'xAxisEnable',scope:'output',eq:false}]},
          {set:{xReset:1},scans:3,expect:[{plant:'axisAlarm',eq:true,label:'目标仍越界时复位不能清除报警'},{var:'xAlarm',scope:'output',eq:true},{var:'xAxisEnable',scope:'output',eq:false}]},
          {set:{iTarget:800},scans:2,expect:[{plant:'axisAlarm',eq:false,label:'目标改为合法值后复位生效'},{var:'xAlarm',scope:'output',eq:false},{var:'xAxisEnable',scope:'output',eq:true}]},
          {set:{xReset:0},scans:140,expect:[{plant:'position',eq:800},{plant:'inPosition',eq:true}]}
        ]}
      ]
    },
    {
      id:'arm', level:'mastery', chapter:'ch13',
      title:'分级练习：六轴机械臂限位保护',
      brief:'六关节目标钳位、越界标记与夹爪',
      summary:'将 iJ1…iJ6 按关节限位 ±1800 / ±900 / ±1350 / ±1800 / ±1200 / ±1800（0.1°）钳位后送入 iJoint1…iJoint6。任一输入越界时置位 xLimitFault。设备另行检测运动路径上的碰撞。xGrip 跟随 xCloseGrip 且受 xEnable 约束。',
      mission:'实现 6 个 INT 目标的独立钳位与越界判断；自动验收通过真实六轴模型检查关节位置、到位、限位标记与夹爪反馈。',
      objectives:['用 IF 对 INT 目标逐关节限幅','区分“输入越界”“安全输出”和“设备报警”','在真实关节模型上验证钳位后仍能安全到位'],
      hints:['先逐个关节把目标复制到输出，再用两个 IF 分别处理上限和下限。','xLimitFault 要根据原始 iJ1..iJ6 判断越界，输出 iJoint1..iJoint6 使用钳位后的值。','关节目标合法时 xLimitFault 保持为 0，运动路径仍可能发生碰撞。'],
      plant:'arm', settings:{targetSpeed:120,acceleration:400,deceleration:400},
      starter:`PROGRAM ArmLimitExercise
VAR_INPUT
  xEnable : BOOL;
  xReset : BOOL;
  xCloseGrip : BOOL;
  iJ1 : INT := 300;
  iJ2 : INT := -350;
  iJ3 : INT := 650;
  iJ4 : INT := 0;
  iJ5 : INT := -300;
  iJ6 : INT := 0;
END_VAR
VAR_OUTPUT
  xAxisEnable : BOOL;
  xAxisReset : BOOL;
  xGrip : BOOL;
  xLimitFault : BOOL;
  iJoint1 : INT;
  iJoint2 : INT;
  iJoint3 : INT;
  iJoint4 : INT;
  iJoint5 : INT;
  iJoint6 : INT;
END_VAR

(* TODO: 目标直接透传，越界时会让机械臂直接触发限位报警。 *)
iJoint1 := iJ1;
iJoint2 := iJ2;
iJoint3 := iJ3;
iJoint4 := iJ4;
iJoint5 := iJ5;
iJoint6 := iJ6;
xLimitFault := FALSE;
xAxisEnable := xEnable;
xAxisReset := xReset;
xGrip := xCloseGrip;
END_PROGRAM`,
      solution:`PROGRAM ArmLimitExercise
VAR_INPUT
  xEnable : BOOL;
  xReset : BOOL;
  xCloseGrip : BOOL;
  iJ1 : INT := 300;
  iJ2 : INT := -350;
  iJ3 : INT := 650;
  iJ4 : INT := 0;
  iJ5 : INT := -300;
  iJ6 : INT := 0;
END_VAR
VAR_OUTPUT
  xAxisEnable : BOOL;
  xAxisReset : BOOL;
  xGrip : BOOL;
  xLimitFault : BOOL;
  iJoint1 : INT;
  iJoint2 : INT;
  iJoint3 : INT;
  iJoint4 : INT;
  iJoint5 : INT;
  iJoint6 : INT;
END_VAR
// 先复制目标再逐轴限幅。单位是 0.1°，第一轴的 1800 代表 180°。

iJoint1 := iJ1;
IF iJoint1 > 1800 THEN iJoint1 := 1800; END_IF;
IF iJoint1 < -1800 THEN iJoint1 := -1800; END_IF;
iJoint2 := iJ2;
IF iJoint2 > 900 THEN iJoint2 := 900; END_IF;
IF iJoint2 < -900 THEN iJoint2 := -900; END_IF;
iJoint3 := iJ3;
IF iJoint3 > 1350 THEN iJoint3 := 1350; END_IF;
IF iJoint3 < -1350 THEN iJoint3 := -1350; END_IF;
iJoint4 := iJ4;
IF iJoint4 > 1800 THEN iJoint4 := 1800; END_IF;
IF iJoint4 < -1800 THEN iJoint4 := -1800; END_IF;
iJoint5 := iJ5;
IF iJoint5 > 1200 THEN iJoint5 := 1200; END_IF;
IF iJoint5 < -1200 THEN iJoint5 := -1200; END_IF;
iJoint6 := iJ6;
IF iJoint6 > 1800 THEN iJoint6 := 1800; END_IF;
IF iJoint6 < -1800 THEN iJoint6 := -1800; END_IF;

// 用原始目标判断越界。若用限幅后的值，越界信息就丢失了。
xLimitFault := (iJ1 > 1800) OR (iJ1 < -1800)
  OR (iJ2 > 900) OR (iJ2 < -900)
  OR (iJ3 > 1350) OR (iJ3 < -1350)
  OR (iJ4 > 1800) OR (iJ4 < -1800)
  OR (iJ5 > 1200) OR (iJ5 < -1200)
  OR (iJ6 > 1800) OR (iJ6 < -1800);
xAxisEnable := xEnable;
xAxisReset := xReset;
// 夹爪闭合还需要使能，失去使能时撤销闭合命令。
xGrip := xCloseGrip AND xEnable;
END_PROGRAM`,
      tests:[
        {name:'有效目标定位到位并闭合夹爪',steps:[
          {set:{xEnable:1,xReset:0,xCloseGrip:0,iJ1:300,iJ2:-350,iJ3:650,iJ4:0,iJ5:-300,iJ6:0},scans:170,expect:[
            {plant:'inPosition',eq:true},
            {plant:'axes[0].position',eq:300},
            {plant:'axes[1].position',eq:-350},
            {plant:'axes[2].position',eq:650},
            {plant:'gripperClosed',eq:false},
            {plant:'axisAlarm',eq:false},
            {var:'xLimitFault',scope:'output',eq:false},
            {var:'xAxisEnable',scope:'output',eq:true}
          ]},
          {set:{xCloseGrip:1},scans:20,expect:[{plant:'gripperClosed',eq:true},{plant:'armCell.holding',eq:true}]}
        ]},
        {name:'正向超限目标被钳位且不触发设备报警',steps:[
          {set:{xEnable:1,xReset:0,xCloseGrip:0,iJ1:2000,iJ2:-1200,iJ3:1500,iJ4:0,iJ5:0,iJ6:0},scans:200,expect:[
            {var:'iJoint1',scope:'output',eq:1800,label:'iJoint1 输出钳位为 1800（180.0°）'},
            {var:'iJoint2',scope:'output',eq:-900,label:'iJoint2 输出钳位为 -900（-90.0°）'},
            {var:'iJoint3',scope:'output',eq:1350,label:'iJoint3 输出钳位为 1350（135.0°）'},
            {var:'xLimitFault',scope:'output',eq:true},
            {plant:'axes[0].position',eq:1800},
            {plant:'axes[1].position',eq:-900},
            {plant:'axes[2].position',eq:1350},
            {plant:'axisAlarm',eq:false,label:'钳位后的目标不应触发设备限位报警'},
            {plant:'inPosition',eq:true},
            {var:'xAxisEnable',scope:'output',eq:true}
          ]}
        ]},
        {name:'多个关节独立钳位',steps:[
          {set:{xEnable:1,xReset:0,xCloseGrip:0,iJ1:0,iJ2:0,iJ3:0,iJ4:-2500,iJ5:1500,iJ6:-1900},scans:200,expect:[
            {var:'iJoint4',scope:'output',eq:-1800},
            {var:'iJoint5',scope:'output',eq:1200},
            {var:'iJoint6',scope:'output',eq:-1800},
            {var:'xLimitFault',scope:'output',eq:true},
            {plant:'axes[3].position',eq:-1800},
            {plant:'axes[4].position',eq:1200},
            {plant:'axes[5].position',eq:-1800},
            {plant:'axisAlarm',eq:false},
            {plant:'inPosition',eq:true}
          ]}
        ]},
        {name:'关节边界值合法，碰撞仍会停机',steps:[
          {set:{xEnable:1,xReset:0,xCloseGrip:0,iJ1:1800,iJ2:-900,iJ3:1350,iJ4:-1800,iJ5:1200,iJ6:-1800},scans:220,expect:[
            {var:'xLimitFault',scope:'output',eq:false,label:'恰好等于限位时 xLimitFault 保持 0'},
            {var:'iJoint1',scope:'output',eq:1800},
            {var:'iJoint5',scope:'output',eq:1200},
            {plant:'inPosition',eq:false},
            {plant:'axisAlarm',eq:true}
          ]}
        ]},
        {name:'夹爪随使能控制',steps:[
          {set:{xEnable:1,xReset:0,xCloseGrip:1,iJ1:100,iJ2:0,iJ3:0,iJ4:0,iJ5:0,iJ6:0},scans:25,expect:[{var:'xGrip',scope:'output',eq:true},{plant:'gripperClosed',eq:true}]},
          {set:{xCloseGrip:0},scans:25,expect:[{var:'xGrip',scope:'output',eq:false},{plant:'gripperClosed',eq:false}]},
          {set:{xEnable:0,xCloseGrip:1},scans:25,everyScan:true,expect:[{var:'xGrip',scope:'output',eq:false,label:'未使能时 xGrip 保持 0'}]}
        ]}
      ]
    },
    {
      id:'sorting',level:'mastery',chapter:'ch15',plant:'line',
      title:'综合实训：两件一批自动分拣线',brief:'送料、停稳、推料、回原位与批次计数',
      summary:'启动上升沿开始一批。光电遮挡后停带，确认停稳再推料。每次实际移出一件才计数，回原位再送料。满两件停机，保持启动不能再开一批。',
      mission:'送料限时 4 s，等待停稳至回原位共限时 2 s。超时或空推锁存故障。复位停止动作并清零，重新启动需要新上升沿。',
      objectives:['停稳才伸出，原位才送料','区分光电遮挡、气缸到位和设备累计移出数 iSorted','超时或空推关断两个命令，复位不自启'],
      hints:['iStep 用 0、10、20、30、40 表示待机、送料、等停稳、推料、回程。','开始推料时保存 iSorted，到位后比较它是否变化。','每拍调用启动边沿和两个 TON。故障时保持两路输出为 0。'],
      settings:{travel:400,targetSpeed:150,deceleration:1000},
      starter:lineHeader+`// TODO 补全批次状态机、停稳条件、实际计数与故障锁存。
xMotor := xStart AND NOT xPhotoBlocked;
xExtend := FALSE;
END_PROGRAM`,
      solution:lineHeader+`feedTimer(IN := iStep = 10, PT := T#4s);
pushTimer(IN := iStep >= 20, PT := T#2s);
IF xReset THEN
  iStep := 0;
  iCount := 0;
  xFault := FALSE;
ELSIF feedTimer.Q OR pushTimer.Q THEN
  xFault := TRUE;
ELSIF NOT xFault THEN
  IF iStep = 0 AND startEdge.Q AND xRetracted AND xStopped THEN
    iCount := 0;
    iStep := 10;
  ELSIF iStep = 10 AND xPhotoBlocked THEN
    iStep := 20;
  ELSIF iStep = 20 AND xStopped THEN
    previous := iSorted;
    iStep := 30;
  ELSIF iStep = 30 AND xExtended THEN
    // 到位并不保证推到了工件。
    IF iSorted <> previous THEN
      iCount := iCount + 1;
      iStep := 40;
    ELSE
      xFault := TRUE;
    END_IF;
  ELSIF iStep = 40 AND xRetracted THEN
    IF iCount >= 2 THEN
      iStep := 0;
    ELSE
      iStep := 10;
    END_IF;
  END_IF;
END_IF;
IF xFault THEN
  iStep := 0;
END_IF;
xMotor := iStep = 10 AND xRetracted AND NOT xPhotoBlocked;
xExtend := iStep = 30 AND xStopped;
END_PROGRAM`,
      tests:[
        {name:'启动后送料，第一件推料时带已停稳',steps:[
          {set:{xStart:1},scans:10,expect:[{var:'xMotor',scope:'output',eq:true},{var:'xExtend',scope:'output',eq:false}]},
          {set:{xStart:0},scans:70,expect:[{plant:'stopped',eq:true},{plant:'pushCommand',eq:true},{var:'iCount',eq:0}]},
          {scans:40,expect:[{plant:'sorted',eq:1},{var:'iCount',eq:1},{var:'xMotor',scope:'output',eq:false}]}
        ]},
        {name:'长按启动只完成一批，回原位后停机',steps:[
          {set:{xStart:1},scans:650,expect:[{plant:'sorted',eq:2},{plant:'retracted',eq:true},{var:'iCount',eq:2},{var:'xFault',eq:false}]},
          {scans:5,everyScan:true,expect:[{var:'xMotor',scope:'output',eq:false},{var:'xExtend',scope:'output',eq:false}]}
        ]},
        {name:'送料卡住超时，解除卡住仍锁存，复位后需重新启动',steps:[
          {set:{xStart:1},faults:{jam:true},scans:420,expect:[{var:'xFault',eq:true},{var:'iCount',eq:0}]},
          {faults:{jam:false},scans:30,expect:[{var:'xFault',eq:true},{var:'xMotor',scope:'output',eq:false},{var:'xExtend',scope:'output',eq:false}]},
          {set:{xReset:1},scans:1,expect:[{var:'xFault',eq:false}]},
          {set:{xReset:0},scans:3,everyScan:true,expect:[{var:'xMotor',scope:'output',eq:false}]},
          {set:{xStart:0},scans:1},{set:{xStart:1},scans:5,expect:[{var:'xMotor',scope:'output',eq:true}]}
        ]},
        {name:'推料中卡住，2 s 超时后关阀且不计件',steps:[
          {set:{xStart:1},scans:80},{faults:{jam:true},scans:215,expect:[{var:'xFault',eq:true},{plant:'pushCommand',eq:false},{plant:'sorted',eq:0},{var:'iCount',eq:0}]}
        ]},
        {name:'光电常通造成空推，到位也不能计件',steps:[
          {faults:{sensor:true},scans:5},{set:{xStart:1},scans:100,expect:[{var:'xFault',eq:true},{plant:'sorted',eq:0},{var:'iCount',eq:0}]}
        ]}
      ]}
  ];
  list.push({
    id:'sequence-scan',level:'mastery',chapter:'ch21',plant:'none',settings:{},
    title:'顺序控制与同一扫描跳步',
    summary:'待机 → 送料 → 加工。用两个步骤位和一份拍初快照观察扫描顺序。',
    mission:'启动后首拍必须送料。只有在本拍开始时已在送料，且本拍到位，才可进入加工。加工保持到停止。',
    objectives:['区分拍初的送料位与本拍刚写入的值。','保证送料和加工端子互斥，停止覆盖到位与启动。'],
    hints:['用网络单步查看 N1 保存的 xWasFeed，再比较 N2 写入的 xFeed。','检查触发加工的支路究竟读取哪一个送料位。','优先检查同拍竞争，其次复查单独启动和到位后的保持。'],
    starter:sequenceSource('xFeed'),solution:sequenceSource('xWasFeed'),
    tests:[
      {name:'启动和到位同拍，首拍只送料',steps:[
        {set:{xStart:1,xArrived:1},scans:1,everyScan:true,expect:sequenceOutputs(true,false)},
        {set:{xStart:0},scans:1,expect:sequenceOutputs(false,true)}]},
      {name:'等待到位时保持送料，到位后保持加工',steps:[
        {set:{xStart:1},scans:1,expect:sequenceOutputs(true,false)},
        {set:{xStart:0},scans:3,everyScan:true,expect:sequenceOutputs(true,false)},
        {set:{xArrived:1},scans:1,expect:sequenceOutputs(false,true)},
        {set:{xArrived:0},scans:3,everyScan:true,expect:sequenceOutputs(false,true)}]},
      {name:'正在送料时，停止优先于到位和启动',steps:[
        {set:{xStart:1},scans:1,expect:sequenceOutputs(true,false)},
        {set:{xArrived:1,xStop:1},scans:1,everyScan:true,expect:sequenceOutputs(false,false)},
        {set:{xStart:0,xStop:0},scans:3,everyScan:true,expect:sequenceOutputs(false,false)}]},
      {name:'加工中停止，待机后可以重新启动',steps:[
        {set:{xStart:1},scans:1},
        {set:{xStart:0,xArrived:1},scans:1,expect:sequenceOutputs(false,true)},
        {set:{xStop:1},scans:1,expect:sequenceOutputs(false,false)},
        {set:{xStop:0,xArrived:0},scans:1,expect:sequenceOutputs(false,false)},
        {set:{xStart:1},scans:1,expect:sequenceOutputs(true,false)}]},
      {name:'待机时启动、到位、停止同时接通',steps:[
        {set:{xStart:1,xArrived:1,xStop:1},scans:3,everyScan:true,expect:sequenceOutputs(false,false)}]}
    ]
  });
  const byId=Object.fromEntries(list.map(exercise=>[exercise.id,exercise]));
  const lessons={};
  for(const exercise of list){
    exercise.lessonId='ex-'+exercise.id;
    lessons[exercise.lessonId]={
      title:exercise.title,
      optionLabel:'练习 · '+exercise.title,
      chapter:exercise.chapter,
      plant:exercise.plant,
      settings:exercise.settings,
      source:exercise.starter,
      guide:exercise.summary+' '+exercise.mission,
      exercise
    };
  }
  return{list,byId,lessons};
});
