/* Ordered learning path shared by the Studio sidebar and Node tests.
   Observation lessons and graded exercises share one progression model. */
(function(root,factory){
  const exercises=typeof module==='object'&&module.exports?require('./exercises.js'):root.PlcExercises;
  const api=factory(exercises);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PlcCurriculum=api;
})(globalThis,exercises=>{
  'use strict';
  const levels=[
    {id:'beginner',title:'入门',subtitle:'读图、组合逻辑与自保持'},
    {id:'intermediate',title:'进阶',subtitle:'定时、计数、互锁与设备反馈'},
    {id:'mastery',title:'精通',subtitle:'状态机、故障复位与闭环定位'}
  ];
  const units=[
    {id:'lesson-start',level:'beginner',kind:'lesson',lesson:'start',title:'启保停与输出刷新',brief:'先观察：采样 → 执行 → 刷新与自保持',chapter:'ch08'},
    {id:'ex-basic-logic',level:'beginner',kind:'exercise',lesson:'ex-basic-logic',title:'基础逻辑：串并联与常闭',brief:'用 AND / OR / NOT 完成第一条逻辑',chapter:'ch08'},
    {id:'ex-start-hold',level:'beginner',kind:'exercise',lesson:'ex-start-hold',title:'启保停与停止优先',brief:'自保持、运行允许与停止优先',chapter:'ch08'},
    {id:'ex-set-reset',level:'beginner',kind:'exercise',lesson:'ex-set-reset',title:'SET / RESET 置位复位',brief:'置位保持、复位清零与复位优先',chapter:'ch08'},

    {id:'ex-timer-edge',level:'intermediate',kind:'exercise',lesson:'ex-timer-edge',title:'TON 与 R_TRIG',brief:'30 ms 延时与单扫描上升沿',chapter:'ch08'},
    {id:'ex-tof-tp',level:'intermediate',kind:'exercise',lesson:'ex-tof-tp',title:'TOF 与 TP 定时器',brief:'关断延时与定宽脉冲',chapter:'ch08'},
    {id:'ex-ctu',level:'intermediate',kind:'exercise',lesson:'ex-ctu',title:'CTU 计数与复位',brief:'上升沿计数、保持不重复与完成比较',chapter:'ch08'},
    {id:'lesson-count',level:'intermediate',kind:'lesson',lesson:'count',title:'光电消抖与合格计件',brief:'教材原版 FB：确认、事件与批次封顶',chapter:'ch11'},
    {id:'ex-qualified-count',level:'intermediate',kind:'exercise',lesson:'ex-qualified-count',title:'稳定计件与批次封顶',brief:'20 ms 确认、重新武装与满批 2 件',chapter:'ch11'},
    {id:'lesson-interlock',level:'intermediate',kind:'lesson',lesson:'interlock',title:'正反转互锁',brief:'互锁、换向与接触器时序',chapter:'ch08'},
    {id:'ex-interlock',level:'intermediate',kind:'exercise',lesson:'ex-interlock',title:'互锁与输送带换向',brief:'互斥、停止后换向与设备方向',chapter:'ch08'},

    {id:'ex-sequence-scan',level:'mastery',kind:'exercise',lesson:'ex-sequence-scan',title:'顺序控制与同一扫描跳步',brief:'拍初状态、逐拍迁移与停止优先',chapter:'ch21'},
    {id:'lesson-cylinder',level:'mastery',kind:'lesson',lesson:'cylinder',title:'气缸往返与超时',brief:'状态机、3 s 看门狗与故障复位',chapter:'ch21'},
    {id:'ex-cylinder',level:'mastery',kind:'exercise',lesson:'ex-cylinder',title:'气缸顺序与故障复位',brief:'状态机、看门狗与复位不重启',chapter:'ch21'},
    {id:'lesson-sensors',level:'mastery',kind:'lesson',lesson:'sensors',title:'光电与接近开关',brief:'几何遮挡、响应时间与输入滤波',chapter:'ch03'},
    {id:'lesson-servo',level:'mastery',kind:'lesson',lesson:'servo',title:'伺服定位与到位',brief:'速度斜坡、位置环与跟随报警',chapter:'ch13'},
    {id:'ex-servo',level:'mastery',kind:'exercise',lesson:'ex-servo',title:'伺服定位与报警复位',brief:'目标直通、报警锁存与复位恢复',chapter:'ch13'},
    {id:'lesson-stepper',level:'mastery',kind:'lesson',lesson:'stepper',title:'步进脉冲与丢步',brief:'STEP / DIR 沿、细分与卡住丢步',chapter:'ch13'},
    {id:'lesson-pto',level:'mastery',kind:'lesson',lesson:'pto',title:'高速脉冲定位与计数',brief:'频率曲线、相对定位与模拟编码器计数',chapter:'ch13'},
    {id:'lesson-arm',level:'mastery',kind:'lesson',lesson:'arm',title:'六轴机械臂 · 从定位到碰撞诊断',brief:'入门定位 → 进阶抓取搬运 → 精通碰撞回放与安全复位',chapter:'ch13'},
    {id:'ex-arm',level:'mastery',kind:'exercise',lesson:'ex-arm',title:'机械臂限位保护',brief:'六关节目标钳位、越界标记与夹爪',chapter:'ch13'},
    {id:'ex-sorting',level:'mastery',kind:'exercise',lesson:'ex-sorting',title:'两件一批自动分拣线',brief:'送料、停稳、推料、计数与故障恢复',chapter:'ch15'},
    {id:'lab-motion',level:'mastery',kind:'lab',lesson:'lab-motion',title:'运动控制综合实训',brief:'回零、插补与故障恢复 · 10 项评分',chapter:'ch13'}
  ];
  const has=(done,id)=>done instanceof Set?done.has(id):Array.isArray(done)?done.includes(id):Boolean(done&&done[id]);
  function unitForLesson(lessonId){return units.find(unit=>unit.lesson===lessonId)||null;}
  function summarize(done){
    const total=units.length;
    return{
      total,
      done:units.filter(unit=>has(done,unit.id)).length,
      levels:levels.map(level=>{
        const members=units.filter(unit=>unit.level===level.id);
        return{id:level.id,title:level.title,subtitle:level.subtitle,total:members.length,done:members.filter(unit=>has(done,unit.id)).length};
      })
    };
  }
  function nextUnit(done,currentId){
    const index=units.findIndex(unit=>unit.id===currentId);
    const ordered=index>=0?[...units.slice(index+1),...units.slice(0,index+1)]:units;
    return ordered.find(unit=>!has(done,unit.id))||null;
  }
  return{levels,units,unitForLesson,summarize,nextUnit,exerciseCount:exercises.list.length};
});
