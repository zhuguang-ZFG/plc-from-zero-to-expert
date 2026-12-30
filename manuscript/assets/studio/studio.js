'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const source = $('source');
  const equipment = PlcEquipment.mount();
  const timingIds=['periodMs','jitterMs','inputMs','instructionUs','outputMs','watchdogMs'];
  function timingSettings(data=Object.fromEntries(timingIds.map(id=>[id,Number($(id).defaultValue)]))){
    for(const id of timingIds){
      const field=$(id),value=data?.[id];
      if(!Number.isInteger(value)||value<Number(field.min)||value>Number(field.max))
        throw new Error(field.parentElement.textContent+' 需要 '+field.min+'～'+field.max+' 的整数');
    }
    if(data.jitterMs>=data.periodMs)throw new Error('扫描抖动必须小于周期');
    return data;
  }
  function readTiming(){return timingSettings(Object.fromEntries(timingIds.map(id=>[id,$(id).valueAsNumber])));}
  function applyTiming(data){for(const id of timingIds)$(id).value=data[id];}
  const ladder = PlcLadder.mount(document.querySelector('.ld'),(text,compile)=>{source.value=text;dirty();if(compile)void compileSource();},()=>{pause();controls();},{examples:PlcLadderLessons.list,onLoad:example=>{$('plant').value=['hold','nc'].includes(example.id)?'conveyor':'none';}});
  let ladderFocus=false;
  function editorView(focus){
    ladderFocus=focus;document.querySelector('.editor-panel').classList.toggle('ladder-focus',focus);
    $('ladder-focus').setAttribute('aria-pressed',String(focus));$('ladder-focus').textContent=focus?'查看 ST 源码':'打开梯形图编辑器';
    $('compile').textContent=focus?'编译梯形图':'编译 ST';
    if(focus)document.querySelector('.ld').open=true;
  }
  $('ladder-focus').onclick=()=>editorView(!ladderFocus);
  $('new-ladder').onclick=()=>{if(ladder.newDraft()){$('plant').value='none';editorView(true);}};
  const taskPanel=document.createElement('section');taskPanel.className='task-panel';$('guide').after(taskPanel);
  let pathReady=false;
  const tasks=PlcLessonGuide.mount(taskPanel,'start',()=>{if(pathReady)renderPath();});
  const pathPanel=node('section',undefined,'path-panel');pathPanel.setAttribute('aria-labelledby','path-title');
  const pathHead=node('div',undefined,'path-head'),pathTitles=node('div'),pathTitle=node('h2','学习路径');pathTitle.id='path-title';
  pathTitles.append(node('div','ZERO TO EXPERT','eyebrow'),pathTitle);
  const pathCount=node('span','0 / 0','badge path-badge');pathHead.append(pathTitles,pathCount);
  const pathHint=node('p','按 入门 → 进阶 → 精通 完成观察实验与自动验收练习；进度保存在本机。','hint');
  const pathBar=node('div',undefined,'path-bar');pathBar.setAttribute('role','progressbar');pathBar.setAttribute('aria-valuemin','0');pathBar.setAttribute('aria-label','学习路径完成进度');
  const pathFill=node('i');pathBar.append(pathFill);
  const pathLevels=node('div',undefined,'path-levels'),pathReset=node('button','重置学习进度','path-reset');
  pathPanel.append(pathHead,pathHint,pathBar,pathLevels,pathReset);
  document.querySelector('.lessons').prepend(pathPanel);
  const exercisePanel=node('section',undefined,'exercise-panel');exercisePanel.hidden=true;exercisePanel.setAttribute('aria-labelledby','exercise-title');
  const exTitle=node('h2');exTitle.id='exercise-title';
  const exSummary=node('p',undefined,'hint');exSummary.id='exercise-summary';
  const exGoals=node('ul');exGoals.className='exercise-goals';
  const exCases=node('ol');exCases.className='exercise-cases';exCases.setAttribute('aria-label','验收场景');
  const scopeNote=node('p','自动验收只检查下方“验收场景”的输入、时序与设备字段，不是任意程序的等价性证明。','hint exercise-scope-note');
  const hintButton=node('button','查看提示');hintButton.id='grade-hint';hintButton.type='button';
  const hintList=node('ol');hintList.className='exercise-hints';hintList.id='exercise-hints';hintList.hidden=true;hintList.setAttribute('aria-live','polite');hintList.setAttribute('aria-label','逐步提示');
  const gradeButton=node('button','自动验收','primary');gradeButton.id='grade-run';
  const answerButton=node('button','查看参考答案');answerButton.id='grade-answer';
  const restartButton=node('button','恢复起始代码');restartButton.id='grade-restart';
  const exActions=node('div',undefined,'exercise-actions');exActions.append(gradeButton,hintButton,answerButton,restartButton);
  const gradeResult=node('div',undefined,'grade-result');gradeResult.id='grade-result';gradeResult.setAttribute('role','status');gradeResult.setAttribute('aria-live','polite');
  const nextButton=node('button','继续下一关 →');nextButton.id='next-unit';nextButton.hidden=true;
  exercisePanel.append(node('div','GRADED PRACTICE · 自动验收','eyebrow'),exTitle,exSummary,node('h3','学习目标'),exGoals,node('h3','验收场景'),exCases,scopeNote,exActions,hintList,gradeResult,nextButton);
  taskPanel.before(exercisePanel);
  const eventDetails=document.createElement('details'),eventTitle=document.createElement('summary'),eventList=document.createElement('ol');
  eventDetails.className='event-log';eventTitle.textContent='最近事件 · 输入 / 输出 / 故障';eventList.setAttribute('aria-label','最近仿真事件');eventDetails.append(eventTitle,eventList);document.querySelector('.monitor').append(eventDetails);
  const layoutBar=document.createElement('div');layoutBar.className='layout-tools';
  const splitLabel=document.createElement('label'),splitRange=document.createElement('input');splitLabel.textContent='编辑区宽度 ';splitRange.type='range';splitRange.min='30';splitRange.max='70';splitRange.value='48';splitRange.setAttribute('aria-label','编辑区宽度百分比');splitLabel.append(splitRange);
  splitRange.oninput=()=>document.querySelector('.split').style.setProperty('--editor-ratio',splitRange.value+'%');
  const fullScreen=document.createElement('button');fullScreen.textContent='⛶ 全屏工作台';fullScreen.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{setDiagnostic('当前浏览器不支持全屏，请使用浏览器的全屏快捷键。');}};
  layoutBar.append(splitLabel,fullScreen);document.querySelector('.toolbar').after(layoutBar);
  const lessons = {
    start: {title:'启保停与输出刷新', chapter:'ch08', plant:'conveyor', guide:'先把启动置 1，扫描一次，再释放启动。电机应保持；断开允许条件，输出应停止。用指令单步区分程序值与输出端子。', source:
`PROGRAM StartStop
VAR_INPUT
  xStart : BOOL;
  xPermit : BOOL := TRUE;
  xFeedback : BOOL;
END_VAR
VAR_OUTPUT
  xMotor : BOOL;
END_VAR

(* 允许条件为 FALSE 时，停止优先 *)
xMotor := xPermit AND (xStart OR xMotor);
END_PROGRAM`},
    count: {title:'光电消抖与合格计件', chapter:'ch11', plant:'none', guide:'教材原版 FB。先保持透光至少 20 ms，再遮挡至少 20 ms。短暂透光不足以重新武装；同件反复抖动不能重复计件。xEnable 控制是否接收事件，满批后计数封顶为 2。'},
    interlock: {title:'正反转互锁', chapter:'ch08', plant:'conveyor', guide:'启动正转后请求反转，应保持正转。断开允许后两路输出停止，输送带减速；停止后单独请求反转，观察释放、吸合和反向运动。双向同时得电会由设备电气互锁阻止。', source:
`PROGRAM Interlock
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
oldForward := xForward;
oldReverse := xReverse;
xForward := xPermit AND NOT oldReverse
  AND ((xForwardStart AND NOT xReverseStart) OR oldForward);
xReverse := xPermit AND NOT oldForward
  AND ((xReverseStart AND NOT xForwardStart) OR oldReverse);
END_PROGRAM`},
    cylinder: {title:'气缸往返与超时', chapter:'ch21', plant:'cylinder', guide:'给启动一个上升沿：原位 → 伸出 → 到位 → 缩回。运行中注入“机械卡住”，3 s 后超时故障锁存。清除卡住并置 xReset，重新给启动上升沿。模型为 100 mm 单电控气缸。', source:
`PROGRAM Cylinder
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
edge(CLK := xStart);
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
xExtend := iStep = 10 AND NOT xFault;
END_PROGRAM`}
  };
  Object.assign(lessons,PlcEquipment.lessons,PlcExercises.lessons);
  {const group=document.createElement('optgroup');group.label='分级练习 · 自动验收';for(const exercise of PlcExercises.list){const option=document.createElement('option');option.value=exercise.lessonId;option.textContent='练习 · '+exercise.title;group.append(option);}$('lesson').append(group);}
  let version = 0, compiledVersion = -1, sequence = 0, busy = false, timer = null;
  let reply = null, workerFailed = false, fileBusy = false, projectBusy = false;
  let grading = false, pathProgress = loadPathProgress(), currentUnitId = null, exerciseDrafts = {}, caseItems = [], hintIndex = 0;
  let inputSignature = '', liveInputs = new Map(), liveFaults = {};
  let commandDone = Promise.resolve(), liveCommand = Promise.resolve(), runBaseWall = 0, runBaseVirtual = 0;
  const pending = new Map();
  const worker = PlcPlatform.createTransport();
  const setDiagnostic = (message, error = false) => { $('diagnostic').textContent = message; $('diagnostic').classList.toggle('error', error); };
  function pause() { clearInterval(timer); timer = null; runBaseWall = 0; $('run').textContent = '▶ 运行'; }
  function controls() {
    const unavailable=busy||fileBusy||projectBusy||grading;
    ladder.setBusy(unavailable||workerFailed);source.readOnly=fileBusy||projectBusy||grading;
    const example=ladder.example(),lesson=lessons[$('lesson').value],isExercise=Boolean(lesson.exercise);
    taskPanel.hidden=Boolean(example)||isExercise;
    exercisePanel.hidden=Boolean(example)||!isExercise;
    $('guide').textContent=example?'梯形图练习 · '+example.title+'。'+example.concept:lesson.guide;
    $('chapter').href='../../'+(example?'ch08':lesson.chapter)+'/';
    const runnable = !unavailable && !workerFailed && compiledVersion === version && reply?.state && !reply.state.fault;
    document.querySelectorAll('[data-exec]').forEach(button => { button.disabled = !runnable; });
    if(timer!==null)$('run').disabled=false;
    $('network-step').disabled = !runnable || !ladder.bound();
    $('reset').disabled = unavailable || compiledVersion !== version || !reply?.state;
    $('compile').disabled = unavailable || workerFailed;
    $('new-ladder').disabled = unavailable || workerFailed;
    $('history').disabled = unavailable || timer !== null || compiledVersion !== version || !reply?.history?.length;
    $('configure').disabled = unavailable || compiledVersion !== version || !reply?.state;
    $('lesson').disabled = unavailable;
    $('import').disabled = unavailable;
    if($('desktop-open'))$('desktop-open').disabled=unavailable;
    $('save').disabled=$('export').disabled=unavailable;
    for(const id of ['plant','on-delay','off-delay','travel',...equipment.parameterIds,...timingIds])$(id).disabled=unavailable;
    if(isExercise)$('plant').disabled=true;
    for(const button of pathPanel.querySelectorAll('.path-unit'))button.disabled=unavailable||workerFailed;
    pathReset.disabled=unavailable||workerFailed;
    gradeButton.disabled=unavailable||workerFailed||!exercisePanel.dataset.lesson;
    answerButton.disabled=restartButton.disabled=gradeButton.disabled;
    hintButton.disabled=gradeButton.disabled||hintIndex>=((lessons[$('lesson').value]?.exercise?.hints)||[]).length;
    if(!nextButton.hidden)nextButton.disabled=unavailable||workerFailed||nextButton.dataset.next==='';
    const fieldUnavailable=fileBusy||projectBusy||grading||workerFailed||(!timer&&busy);
    document.querySelectorAll('#inputs input, #jam, #feedback, #sensor, #drive-failure').forEach(input=>{
      const bound=input.dataset.bound==='true';
      input.disabled=fieldUnavailable||compiledVersion!==version||!reply?.state||bound;
    });
    $('csv').disabled = $('report').disabled = unavailable || compiledVersion !== version || !reply?.state;
    $('build-state').textContent = compiledVersion === version ? (PlcPlatform.desktop?'Windows · Rust 原生内核':'Rust 内核 · 已编译') : '源码已变更 · 待编译';
  }
  function dirty(clearLadder=true) { pause(); version++; compiledVersion = -1; if(clearLadder)ladder.clear(); controls(); setDiagnostic('源码已修改，请重新编译后运行。旧轨迹暂留供参考。'); }
  worker.onmessage = ({data}) => { const task = pending.get(data.id); if (task) { pending.delete(data.id); task.resolve(data); } };
  worker.onerror = event => {
    workerFailed = true; pause(); busy = false;
    for (const task of pending.values()) task.reject(new Error(event.message || 'Worker 加载失败'));
    pending.clear(); controls(); setDiagnostic('运行内核加载失败，请'+(PlcPlatform.desktop?'重启应用。':'刷新页面。'), true);
  };
  async function command(operation, payload = '') {
    if (busy || fileBusy || workerFailed) return null;
    const focusInput=document.activeElement?.closest('#inputs') ? document.activeElement.getAttribute('aria-label') : null;
    busy = true; controls();
    let finishCommand;
    commandDone=new Promise(resolve=>{finishCommand=resolve;});
    const sentVersion = version;
    try {
      const data = await new Promise((resolve, reject) => {
        const id = ++sequence; pending.set(id, {resolve, reject});
        worker.postMessage({id, version: sentVersion, operation, payload});
      });
      if (data.version !== version) return null;
      const result = data.result;
      if (operation === 0) { compiledVersion = result.ok ? version : -1; ladder.bind(payload,result.ok); }
      reply = result;
      if (!result.ok) {
        pause(); const e = result.error;
        setDiagnostic((e.line ? '第 ' + e.line + ' 行，第 ' + e.column + ' 列 · ' : '') + e.code + ' · ' + e.message, true);
        if (operation === 0 && e.line) selectLine(e.line);
      } else if (operation === 0) setDiagnostic('编译成功。运行结果来自 '+(PlcPlatform.desktop?'Rust 原生内核':'Rust/WASM')+'；可用指令单步观察扫描阶段。');
      else if ([2,3,9,10,11].includes(operation)) {
        const s=result.state;
        const explanation={sample:'现场输入已复制到输入映像；本扫描按这些采样值执行。',execute:'正在执行第 '+s.line+' 行；输出端子保留上次刷新值。',executed:'语句已执行完毕；再单步一次提交输出端子。',refresh:'输出已刷新；机械反馈随后按设备延迟响应。'};
        setDiagnostic('t = '+s.time+' ms · '+(explanation[s.phase]||s.phase));
      }
      if(operation===6&&result.ok)applyTiming({...result.state.task,periodMs:result.state.period});
      if (result.state) render();
      if(result.ok&&[2,3,9,10,11].includes(operation))for(const state of result.history||[])tasks.observe(state);
      return result;
    } catch (error) { pause(); setDiagnostic(error.message, true); return null; }
    finally {
      busy = false; controls();
      finishCommand();
      if(focusInput&&document.activeElement===document.body)document.querySelector('#inputs [aria-label="'+focusInput+'"]')?.focus();
    }
  }
  function queueLive(operation,payload){
    const run=liveCommand.then(async()=>{
      while(busy&&!workerFailed){await commandDone;}
      if(workerFailed||fileBusy||projectBusy)return null;
      return command(operation,payload);
    });
    liveCommand=run.catch(()=>null);
    return run;
  }
  function selectLine(line) {
    editorView(false);
    const lines = source.value.split('\n'), start = lines.slice(0,line-1).reduce((n,s) => n+s.length+1,0);
    source.focus(); source.setSelectionRange(start,start+(lines[line-1]?.length || 0));
    source.scrollTop = Math.max(0,(line-4)*23.4);
  }
  async function compileSource() {
    pause(); const result = await command(0,source.value);
    if (result?.ok) await configure();
  }
  async function configure() {
    const kind = $('plant').value;
    try {
      const p=equipment.read();
      const settings=[kind,kind==='none'?0:1,$('on-delay').value,$('off-delay').value,$('travel').value,p.targetSpeed,p.acceleration,p.deceleration,p.sensorResponse,p.inputFilter,p.stroke,p.parcelLength,Number(p.metalTarget),p.stepsPerRev,p.microsteps];
      if(kind==='cylinder')settings.push(p.pressureKpa,p.boreMm,p.rodMm,p.resistanceN,p.extendFlow,p.retractFlow);
      if(kind==='conveyor'&&p.motorEnabled)settings.push(p.massKg,p.radiusMm,p.frictionN,p.staticN,p.ratedMnm,p.peakMnm,p.tripMs);
      const sensors=kind==='conveyor'?'|sensors,'+[p.photoMm,p.proximityMm,p.hysteresisTenths,p.bounceMs,p.falsePerMille,p.missPerMille,p.windowMs,p.noiseSeed].join(','):'';
      const timing=readTiming();
      return await command(8,settings.join(',')+sensors+'|timing,'+timingIds.map(id=>timing[id]).join(','));
    } catch(error) {setDiagnostic(error.message,true);}
  }
  const labels = {xStart:'启动请求',xPermit:'运行允许',xEnable:'接收计件',xResetEvent:'计件复位',xReset:'故障复位',xPhotoPulse:'光电脉冲捕获',iPhotoCount:'光电累计上升沿',xPhotoBlocked:'光电遮挡',xFeedback:'电机反馈',xExtended:'伸出到位',xRetracted:'缩回原位',xForwardStart:'正转请求',xReverseStart:'反转请求',xA:'条件 A',xB:'条件 B',xC:'条件 C',xD:'条件 D',xStop:'停止请求',xSignal:'边沿输入',xPulse:'脉冲输入',xCloseGrip:'夹爪闭合',iTarget:'目标位置 0.1 mm',iJ1:'J1 目标 0.1°',iJ2:'J2 目标 0.1°',iJ3:'J3 目标 0.1°',iJ4:'J4 目标 0.1°',iJ5:'J5 目标 0.1°',iJ6:'J6 目标 0.1°'};
  function inputBound(name, plant) {
    if(plant.enabled&&plant.motorEnabled&&name.toLowerCase()==='xoverload')return true;
    return plant.enabled && (['xFeedback','xProximity'].includes(name) || (plant.kind==='conveyor'&&['xphotoblocked','xphotopulse','iphotocount'].includes(name.toLowerCase())) || (['cylinder','servo'].includes(plant.kind)&&['xExtended','xRetracted'].includes(name)) || (['servo','stepper','arm'].includes(plant.kind)&&['xAxisReady','xInPosition','xAxisFault','iActualPosition','xGripperClosed',...Array.from({length:6},(_,i)=>'iActualJoint'+(i+1))].includes(name)));
  }
  function node(tag, text, cls) { const element=document.createElement(tag); if (text !== undefined) element.textContent=text; if(cls)element.className=cls; return element; }
  function render() {
    const state = reply.state, plant = state.plant;
    $('time').replaceChildren(document.createTextNode(state.time+' '),node('em','ms'));
    $('scans').textContent = state.scan;
    const t=state.task;
    $('scan-status').textContent='周期 '+state.period+' ± '+t.jitterMs+' ms'+(state.scan?
      ' · 本次计划 '+t.planned+' ms · 上次间隔 '+(state.scan>1?t.interval+' ms':'—')+' · 已耗时 '+t.elapsedUs+' µs'+(t.elapsedUs>t.planned*1000?' · 扫描超期':''):'')+
      (state.fault?.code==='R_WATCHDOG'?' · 看门狗超时':'');
    $('source-location').textContent = state.line ? '当前指令 · 第 '+state.line+' 行 / 第 '+state.column+' 列' : ({ready:'准备就绪',sample:'输入已采样',refresh:'输出已刷新',fault:'执行故障'}[state.phase] || '扫描中');
    const phase = state.phase === 'executed' ? 'execute' : state.phase;
    document.querySelectorAll('[data-phase]').forEach(item => item.classList.toggle('active',item.dataset.phase===phase));
    const inputVariables=state.variables.filter(v=>v.scope==='input');
    const signature=JSON.stringify(inputVariables.map(v=>[v.name,v.type]));
    if(signature!==inputSignature){$('inputs').replaceChildren();inputSignature=signature;}
    for (const [inputIndex,variable] of inputVariables.entries()) {
      const existing=$('studio-input-'+inputIndex);
      if(existing){
        const pending=liveInputs.get(variable.name);
        if(existing.type==='checkbox')existing.checked=pending!==undefined?Boolean(pending):variable.external;
        else if(document.activeElement!==existing&&pending===undefined)existing.value=variable.external;
        existing.dataset.bound=String(inputBound(variable.name,plant));
        continue;
      }
      const exampleLabels=ladder.example()?{xA:'条件 A',xB:'条件 B',xStop:'停止请求',xEnable:'计时使能',xSignal:'触发输入'}:{};
      const label = node('label',undefined,'check'), text = node('span',exampleLabels[variable.name] || labels[variable.name] || variable.name);
      text.append(node('br'),node('strong',variable.name)); label.append(text);
      const input = document.createElement('input');
      input.id='studio-input-'+inputIndex;
      input.type = variable.type === 'BOOL' ? 'checkbox' : 'number';
      input.setAttribute('aria-label',variable.name);
      if(input.type === 'checkbox') input.checked = variable.external; else input.value=variable.external;
      input.disabled = inputBound(variable.name,plant);
      input.dataset.bound=String(input.disabled);
      input.addEventListener('change', async () => {
        const value = input.type==='checkbox' ? Number(input.checked) : input.value;
        if(input.type==='checkbox')liveInputs.set(variable.name,Number(input.checked));
        const result=await queueLive(4,variable.name+'='+value);
        liveInputs.delete(variable.name);
        if(result?.ok) setDiagnostic(variable.name+' 的现场输入已更改，'+(timer!==null?'将在下一扫描生效；仿真继续运行。':'等待下一次采样。'));
        else if(reply?.state)render();
      }); label.append(input); $('inputs').append(label);
    }
    $('variables').replaceChildren(...state.variables.map(v => {
      const tr = document.createElement('tr'), name = node('td',v.name); name.append(node('small',v.type)); tr.append(name);
      for(const value of [v.external,v.value,v.output]) tr.append(node('td',value === null ? '—' : typeof value==='boolean' ? Number(value).toString() : value.toString(),value === true ? 'true' : ''));
      return tr;
    }));
    $('history').max=Math.max(0,reply.history.length-1); $('history').value=reply.cursor;
    $('history-label').textContent=(reply.cursor+1)+' / '+reply.history.length;
    ['jam','feedback','sensor'].forEach((id,index) => { $(id).checked=liveFaults[id]!==undefined?liveFaults[id]:[plant.jam,plant.feedbackFailure,plant.sensorStuck][index]; });
    $('drive-failure').checked=liveFaults['drive-failure']!==undefined?liveFaults['drive-failure']:plant.driveFailure;
    equipment.render(state);
    drawWaves();
    ladder.paint(state);
    const events=[];
    const history=reply.history.slice(0,reply.cursor+1);
    for(let i=1;i<history.length;i++){
      const before=history[i-1],after=history[i],changes=[];
      after.variables.forEach((v,index)=>{
        const old=before.variables[index];
        if(v.scope==='input'&&old.external!==v.external)changes.push(v.name+' 现场 '+Number(old.external)+' → '+Number(v.external));
        if(v.scope==='output'&&old.output!==v.output)changes.push(v.name+' 端子 '+Number(old.output)+' → '+Number(v.output));
      });
      for(const [key,label]of[['jam','机械卡住'],['feedbackFailure','反馈失效'],['sensorStuck','传感器故障'],['driveFailure','驱动失效'],['axisAlarm','轴报警'],['interlock','方向互锁']])if(before.plant[key]!==after.plant[key])changes.push(label+(after.plant[key]?' 触发':' 恢复'));
      if(after.fault&&!before.fault)changes.push(after.fault.code+' '+after.fault.message);
      if(changes.length)events.push(after.time+' ms · '+changes.join('；'));
    }
    eventList.replaceChildren(...events.slice(-20).reverse().map(text=>node('li',text)));
    if(!events.length)eventList.append(node('li','尚无输入、输出或故障变化。记录范围为当前保留的快照窗口。'));
  }
  function drawWaves() {
    const svg=$('waves'), ns='http://www.w3.org/2000/svg', frames=reply.history.slice(0,reply.cursor+1).slice(-60);
    const signals=reply.state.variables.filter(v => v.type==='BOOL' && v.scope!=='pin').slice(0,6);
    svg.replaceChildren();
    const add=(tag,attrs,text) => { const e=document.createElementNS(ns,tag); for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value); if(text!==undefined)e.textContent=text; svg.append(e); };
    signals.forEach((signal,index) => {
      const y=25+index*31; add('text',{x:0,y:y+4},signal.name); add('line',{x1:170,x2:630,y1:y+10,y2:y+10});
      let d=''; frames.forEach((frame,i) => { const x=175+(frame.time-frames[0].time)/Math.max(1,frames.at(-1).time-frames[0].time)*450, value=frame.variables.find(v=>v.name===signal.name)?.value, level=y+(value ? -5 : 10); d+=(i ? 'H'+x+'V'+level : 'M'+x+' '+level); }); add('path',{d});
    });
    add('text',{x:175,y:232},(frames[0]?.time||0)+' ms'); add('text',{x:630,y:232,'text-anchor':'end'},(frames.at(-1)?.time||0)+' ms');
  }
  function loadPathProgress(){try{const data=JSON.parse(localStorage.getItem('plc-studio-path-v1')||'{}');if(data&&typeof data==='object'&&!Array.isArray(data)&&data.completed&&typeof data.completed==='object'&&!Array.isArray(data.completed))return{completed:data.completed};}catch{}return{completed:{}};}
  function savePathProgress(){try{localStorage.setItem('plc-studio-path-v1',JSON.stringify(pathProgress));}catch{}}
  function isUnitDone(unit){return Boolean(pathProgress.completed[unit.id])||(unit.kind==='lesson'&&tasks.isComplete(unit.lesson));}
  function doneSet(){const set=new Set();for(const unit of PlcCurriculum.units)if(isUnitDone(unit))set.add(unit.id);return set;}
  function pathUnavailable(){return busy||fileBusy||projectBusy||grading||workerFailed;}
  function renderPath(){
    pathReady=true;
    const done=doneSet(),summary=PlcCurriculum.summarize(done),disabled=pathUnavailable();
    pathCount.textContent=summary.done+' / '+summary.total;
    pathFill.style.width=(summary.total?summary.done/summary.total*100:0)+'%';
    pathBar.setAttribute('aria-valuemax',String(summary.total));pathBar.setAttribute('aria-valuenow',String(summary.done));pathBar.setAttribute('aria-valuetext',summary.done+' / '+summary.total+' 已完成');
    pathLevels.replaceChildren(...PlcCurriculum.levels.map(level=>{
      const info=summary.levels.find(item=>item.id===level.id);
      const group=node('section',undefined,'path-level');group.dataset.level=level.id;
      const head=node('h3');head.append(document.createTextNode(level.title+' '),node('small',info.done+' / '+info.total));
      const list=node('ol');list.className='path-units';
      for(const unit of PlcCurriculum.units.filter(item=>item.level===level.id)){
        const complete=done.has(unit.id),current=unit.id===currentUnitId;
        const button=node('button',undefined,'path-unit'+(complete?' done':'')+(current?' current':''));button.type='button';button.dataset.unit=unit.id;
        if(current)button.setAttribute('aria-current','true');
        button.disabled=disabled||!Object.hasOwn(lessons,unit.lesson);
        const mark=node('span',complete?'✓':'○','path-mark');mark.setAttribute('aria-hidden','true');
        const text=node('span',undefined,'path-unit-text');text.append(node('b',unit.title),node('small',(unit.kind==='exercise'?'自动验收':'观察实验')+' · '+unit.brief));
        button.append(mark,text);button.onclick=()=>selectUnit(unit.id).catch(error=>setDiagnostic(error.message,true));
        const li=node('li');li.append(button);list.append(li);
      }
      group.append(head,node('p',level.subtitle,'hint'),list);return group;
    }));
    const exercise=lessons[$('lesson').value]?.exercise;
    if(exercise){
      const unit=PlcCurriculum.unitForLesson($('lesson').value),complete=unit?isUnitDone(unit):false,next=PlcCurriculum.nextUnit(done,currentUnitId);
      nextButton.hidden=!complete;nextButton.dataset.next=next?next.id:'';
      nextButton.textContent=next?'继续下一关：'+next.title+' →':'已全部完成';nextButton.disabled=disabled||!next;
    }else{nextButton.hidden=true;nextButton.dataset.next='';}
    pathReset.disabled=disabled;
    gradeButton.disabled=disabled||!exercisePanel.dataset.lesson;
    answerButton.disabled=restartButton.disabled=gradeButton.disabled;
    hintButton.disabled=gradeButton.disabled||hintIndex>=((lessons[$('lesson').value]?.exercise?.hints)||[]).length;
  }
  function updateExercise(key){
    const exercise=lessons[key]?.exercise;
    if(!exercise){exercisePanel.hidden=true;exercisePanel.dataset.lesson='';caseItems=[];nextButton.hidden=true;nextButton.dataset.next='';return;}
    exercisePanel.hidden=ladder.example()?true:false;exercisePanel.dataset.lesson=key;
    exTitle.textContent=exercise.title;exSummary.textContent=exercise.summary;
    exGoals.replaceChildren(...exercise.objectives.map(text=>node('li',text)));
    caseItems=exercise.tests.map(test=>{const li=node('li');li.append(node('b','○ '+test.name));return li;});
    exCases.replaceChildren(...caseItems);
    const hints=exercise.hints||[];hintIndex=0;hintList.hidden=true;hintList.replaceChildren();hintButton.textContent='查看提示（共 '+hints.length+' 条）';hintButton.hidden=!hints.length;
    gradeResult.className='grade-result';gradeResult.replaceChildren(node('p','尚未验收：修改程序后点击“自动验收”。','hint'));
  }
  function showHint(){
    if(pathUnavailable())return;
    const exercise=lessons[$('lesson').value]?.exercise,hints=exercise?.hints||[];
    if(hintIndex>=hints.length)return;
    hintList.append(node('li',hints[hintIndex]));hintList.hidden=false;hintIndex++;
    hintButton.textContent=hintIndex>=hints.length?'提示已全部显示':'再显示一条提示（'+hintIndex+'/'+hints.length+'）';
    hintButton.disabled=hintIndex>=hints.length||pathUnavailable();
  }
  function renderGrade(result){
    gradeResult.replaceChildren();gradeResult.className='grade-result';
    const cases=result.cases||[],passed=cases.filter(entry=>entry.ok).length;
    if(result.compileError){gradeResult.classList.add('fail');gradeResult.append(node('p','✗ 编译失败：第 '+(result.compileError.line||1)+' 行'+(result.compileError.column?'，第 '+result.compileError.column+' 列':'')+' · '+result.compileError.code+' · '+result.compileError.message,'grade-summary'));return;}
    if(result.error){gradeResult.classList.add('fail');gradeResult.append(node('p','✗ '+result.error,'grade-summary'));return;}
    gradeResult.classList.add(result.ok?'pass':'fail');
    gradeResult.append(node('p',(result.ok?'✓ 验收通过：':'✗ 未通过：')+passed+' / '+cases.length+' 个场景'+(result.ok?'全部符合预期':'通过'),'grade-summary'));
    cases.forEach((entry,index)=>{
      const li=caseItems[index];if(!li)return;
      li.className=entry.ok?'case-pass':'case-fail';
      li.replaceChildren(node('b',(entry.ok?'✓ ':'✗ ')+entry.name));
      if(entry.error)li.append(node('p',entry.error,'grade-detail'));
      for(const check of (entry.checks||[]).filter(item=>!item.ok))li.append(node('p',check.text,'grade-detail'));
    });
  }
  async function rawCommand(operation,payload=''){
    const data=await new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});worker.postMessage({id,version,operation,payload});});
    return data.result;
  }
  async function runGrade(){
    if(pathUnavailable())return;
    const key=$('lesson').value,lesson=lessons[key],exercise=lesson?.exercise;
    if(!exercise)return;
    pause();grading=true;controls();
    gradeResult.className='grade-result';gradeResult.replaceChildren(node('p','正在用 Rust 内核运行 '+exercise.tests.length+' 个验收场景…','grade-summary'));
    caseItems.forEach((li,index)=>{li.className='';li.replaceChildren(node('b','… '+exercise.tests[index].name));});
    let result;
    try{result=await PlcGrader.grade(exercise,source.value,rawCommand);}
    catch(error){result={ok:false,error:'验收执行失败：'+error.message,compileError:null,cases:[]};}
    renderGrade(result);
    const unit=PlcCurriculum.unitForLesson(key);
    if(result.ok&&unit){pathProgress.completed[unit.id]={at:new Date().toISOString(),cases:result.cases.length};savePathProgress();}
    grading=false;controls();
    await compileSource();
    if(result.ok)setDiagnostic('自动验收通过：'+result.cases.length+' 个场景全部符合预期。当前程序已重新编译，可继续单步观察。');
    renderPath();
  }
  async function selectUnit(unitId){
    if(pathUnavailable())return;
    const unit=PlcCurriculum.units.find(item=>item.id===unitId);
    if(!unit||!Object.hasOwn(lessons,unit.lesson))return;
    if(unit.id===currentUnitId&&unit.lesson===$('lesson').value)return;
    await loadLesson(unit.lesson);
  }
  async function loadLesson(key, saved) {
    pause(); if(busy||grading)return;
    editorView(false);
    const previousKey=$('lesson').value,previousLesson=lessons[previousKey];
    if(previousLesson?.exercise&&previousKey!==key)exerciseDrafts[previousKey]=source.value;
    const lesson=lessons[key]; $('lesson').value=key; $('guide').textContent=lesson.guide; $('chapter').href='../../'+lesson.chapter+'/';liveInputs.clear();liveFaults={};
    tasks.lesson(key);
    const unit=PlcCurriculum.unitForLesson(key);currentUnitId=unit?unit.id:null;
    updateExercise(key);
    applyTiming(saved?.timing??timingSettings());
    equipment.apply(saved?.equipment??lesson.settings);
    $('travel').value=saved?.travel??lesson.settings?.travel??1000;
    if(saved){
      $('on-delay').value=saved.onDelay;
      $('off-delay').value=saved.offDelay;
    }
    if (!lesson.source) { const result=await fetch('../examples/ladder/FB_QualifiedBatch.st'); if(!result.ok)throw new Error('教材源码加载失败'); lesson.source=await result.text(); }
    source.value=saved?.source ?? (lesson.exercise&&exerciseDrafts[key]!==undefined?exerciseDrafts[key]:lesson.source);
    $('plant').value=saved?.plant??lesson.plant; dirty(); await compileSource(); renderPath();
  }
  $('compile').onclick=()=>ladderFocus?ladder.compile():compileSource();
  $('source-location').tabIndex=0;
  $('source-location').setAttribute('role','button');
  $('source-location').title='跳转到当前指令';
  $('source-location').onclick=()=>{if(reply?.state?.line)selectLine(reply.state.line);};
  $('source-location').onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();$('source-location').click();}};
  source.addEventListener('input',dirty);
  source.addEventListener('keydown',event => {
    if(fileBusy||projectBusy)return;
    if((event.ctrlKey||event.metaKey)&&event.key==='Enter') {event.preventDefault();if(!busy&&!fileBusy&&!projectBusy)compileSource();}
    if(event.key==='Tab') {event.preventDefault();source.setRangeText('  ',source.selectionStart,source.selectionEnd,'end');dirty();}
  });
  function rebaseRunClock(){runBaseWall=performance.now();runBaseVirtual=reply?.state?.time??0;}
  $('run').onclick=() => {
    if(timer!==null){pause();controls();return;}
    if(!reply?.state)return;
    rebaseRunClock();
    timer=setInterval(async () => {
      if(timer===null||busy||!reply?.state)return;
      const speed=Number($('speed').value);
      if(!Number.isFinite(speed)||speed<=0)return;
      if(!runBaseWall)rebaseRunClock();
      const targetVirtual=runBaseVirtual+(performance.now()-runBaseWall)*speed;
      const {phase,time,task}=reply.state;
      if(targetVirtual<(phase==='refresh'?Math.max(time,task.start+task.planned):time))return;
      await command(11,String(Math.floor(targetVirtual)));
    },40);
    $('run').textContent='Ⅱ 暂停';controls();
  };
  $('speed').addEventListener('change',()=>{if(timer!==null)rebaseRunClock();});
  $('step').onclick=async()=>{pause();await command(2);};
  $('network-step').onclick=async()=>{pause();await command(10,ladder.endLines().join(','));};
  $('scan').onclick=async()=>{pause();await command(3);};
  $('reset').onclick=async()=>{pause();const result=await command(5);if(result?.ok)setDiagnostic('已复位：变量、定时器、边沿记忆、设备和虚拟时间恢复初值。');};
  $('history').onchange=async()=>{pause();await command(6,$('history').value);};
  $('configure').onclick=async()=>{pause();if((await configure())?.ok)setDiagnostic('参数已应用，扫描周期 '+reply.state.period+' ms。');};
  for(const id of ['jam','feedback','sensor','drive-failure'])$(id).onchange=async()=>{liveFaults[id]=$(id).checked;const result=await queueLive(7,['jam','feedback','sensor','drive-failure'].map(key=>Number($(key).checked)).join(','));delete liveFaults[id];if(result?.ok)setDiagnostic('故障状态已更新，将按虚拟时间参与设备模型运算'+(timer!==null?'；仿真继续运行。':''));};
  $('lesson').onchange=()=>loadLesson($('lesson').value).catch(e=>setDiagnostic(e.message,true));
  gradeButton.onclick=()=>runGrade();
  hintButton.onclick=()=>showHint();
  answerButton.onclick=async()=>{
    if(pathUnavailable())return;
    const key=$('lesson').value,lesson=lessons[key];if(!lesson?.exercise)return;
    pause();source.value=lesson.exercise.solution;exerciseDrafts[key]=source.value;dirty();updateExercise(key);
    gradeResult.className='grade-result';gradeResult.replaceChildren(node('p','已载入参考答案：对照每段逻辑后，建议点击“恢复起始代码”独立重写并重新验收。','hint'));
    await compileSource();renderPath();
  };
  restartButton.onclick=async()=>{
    if(pathUnavailable())return;
    const key=$('lesson').value,lesson=lessons[key];if(!lesson?.exercise)return;
    pause();delete exerciseDrafts[key];source.value=lesson.exercise.starter;dirty();updateExercise(key);
    await compileSource();renderPath();
  };
  nextButton.onclick=()=>{if(pathUnavailable())return;const next=PlcCurriculum.nextUnit(doneSet(),currentUnitId);if(next)selectUnit(next.id).catch(error=>setDiagnostic(error.message,true));};
  pathReset.onclick=()=>{if(pathUnavailable())return;pathProgress={completed:{}};savePathProgress();tasks.clear();renderPath();setDiagnostic('已重置学习路径与观察任务进度。');};
  function applyTheme(theme){
    const value=theme==='dark'?'dark':'light';
    document.documentElement.dataset.theme=value;
    try{localStorage.setItem('plc-studio-theme',value);}catch{}
    $('theme').setAttribute('aria-pressed',String(value==='dark'));
    $('theme').title=value==='dark'?'切换到浅色主题':'切换到深色主题';
  }
  applyTheme(document.documentElement.dataset.theme==='dark'?'dark':'light');
  $('theme').onclick=()=>applyTheme(document.documentElement.dataset.theme==='light'?'dark':'light');
  function project() {return {format:'plc-studio',version:1,lesson:$('lesson').value,source:source.value,ladder:ladder.document(),plant:$('plant').value,onDelay:Number($('on-delay').value),offDelay:Number($('off-delay').value),travel:Number($('travel').value),timing:readTiming(),equipment:equipment.read()};}
  async function download(name,text,type='application/json') {
    if(PlcPlatform.desktop){
      if(busy||fileBusy||projectBusy)return false;
      pause();fileBusy=true;controls();
      try{const path=await PlcPlatform.save(name,text);if(path)$('storage').textContent='已保存：'+path;return Boolean(path);}
      catch(error){setDiagnostic('保存失败：'+error,true);return false;}
      finally{fileBusy=false;controls();}
    }
    const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;
  }
  $('save').onclick=async()=>{
    try{
      const data=project();
      if(PlcPlatform.desktop&&!await download('plc-studio.json',JSON.stringify(data,null,2)))return;
      try{localStorage.setItem('plc-studio-v1',JSON.stringify(data));if(!PlcPlatform.desktop)$('storage').textContent='工程已保存在此浏览器；下次打开自动恢复。';}
      catch{if(!PlcPlatform.desktop)$('storage').textContent='浏览器保存不可用，请导出工程。';}
    }catch(error){setDiagnostic(error.message,true);}
  };
  $('export').onclick=()=>{try{return download('plc-studio.json',JSON.stringify(project(),null,2));}catch(error){setDiagnostic(error.message,true);}};
  if(!PlcPlatform.desktop)document.addEventListener('keydown',async event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
      event.preventDefault();if(!fileBusy&&!projectBusy){document.activeElement?.blur();await commandDone;if(!busy&&!fileBusy&&!projectBusy)$('save').click();}
    }
  });
  async function importProject(data) {
    if(projectBusy)throw new Error('工程正在载入，请稍候');
    pause();projectBusy=true;controls();
    try{
      data=await data;
      if(data?.format!=='plc-studio'||data.version!==1||!Object.hasOwn(lessons,data.lesson)||typeof data.source!=='string'||data.source.length>262144||!Object.hasOwn(PlcEquipment.names,data.plant)||![data.onDelay,data.offDelay,data.travel].every(Number.isInteger)||data.onDelay<0||data.onDelay>10000||data.offDelay<0||data.offDelay>10000||data.travel<1||data.travel>60000)throw new Error('工程格式或参数不受支持');
      const timing=timingSettings(data.timing);
      const equipmentData=PlcEquipment.normalized(data.equipment);
      if(data.ladder)PlcLadder.generate(data.ladder,{draft:true});
      await loadLesson(data.lesson,{...data,timing,equipment:equipmentData});
      if(data.ladder){ladder.restore(data.ladder);ladder.bind(source.value,compiledVersion===version);}
    }finally{projectBusy=false;controls();}
  }
  $('import').onchange=async()=>{if(busy||fileBusy||projectBusy)return;pause();try{const file=$('import').files[0];if(!file)return;if(file.size>1048576)throw new Error('工程文件不能超过 1 MB');await importProject(file.text().then(JSON.parse));$('storage').textContent='工程已导入；仿真从初始状态开始。';}catch(e){setDiagnostic('导入失败：'+e.message,true);}finally{$('import').value='';}};
  if(PlcPlatform.desktop){
    document.title='PLC Studio · Windows';
    document.querySelector('.brand small').textContent='Windows 桌面版 / 离线教材 + Rust 仿真';
    const open=document.createElement('button');open.id='desktop-open';open.textContent='打开工程';
    const importLabel=$('import').closest('label');importLabel.hidden=true;importLabel.before(open);
    open.onclick=async()=>{
      if(busy||fileBusy||projectBusy)return;
      pause();fileBusy=true;controls();
      try{const text=await PlcPlatform.open();if(text===null)return;fileBusy=false;await importProject(JSON.parse(text));$('storage').textContent='工程已打开；仿真从初始状态开始。';}
      catch(error){setDiagnostic('打开失败：'+error,true);}
      finally{fileBusy=false;controls();}
    };
    document.addEventListener('keydown',async event=>{
      if(!(event.ctrlKey||event.metaKey)||!['s','o'].includes(event.key.toLowerCase()))return;
      event.preventDefault();if(!fileBusy&&!projectBusy){if(event.key.toLowerCase()==='s')document.activeElement?.blur();await commandDone;if(!busy&&!fileBusy&&!projectBusy)(event.key.toLowerCase()==='s'?$('save'):open).click();}
    });
    let recoveryTimer;
    const scheduleRecovery=()=>{
      clearTimeout(recoveryTimer);
      recoveryTimer=setTimeout(()=>{if(projectBusy)return;try{localStorage.setItem('plc-studio-v1',JSON.stringify(project()));}catch{}},250);
    };
    for(const event of ['input','change','click'])document.addEventListener(event,scheduleRecovery);
  }
  function csv() {
    const fields=reply.state.variables.flatMap((v,index)=>{
      const name=v.name+(v.type==='TIME'?'_ms':'');
      const result=[{index,key:'value',name}];
      if(v.scope==='input')result.push({index,key:'external',name:name+'@external'});
      if(v.scope==='output')result.push({index,key:'output',name:name+'@terminal'});
      return result;
    });
    const deviceFields=[['speed','device_velocity_'+(reply.state.plant.kind==='arm'?'deg_s':'mm_s')],['position','device_position_'+(reply.state.plant.kind==='arm'?'0_1deg':'0_1mm')],['driveDirection','device_drive_direction'],['rawSensor','photo_geometry'],['sensorOutput','photo_output'],['sensor','photo_filtered'],['photoEdges','photo_edges'],['proximity','proximity_input'],['axisAlarm','axis_alarm'],['inPosition','axis_in_position'],['pulseCount','step_command_count'],['actualSteps','step_actual_count'],['missedSteps','step_lost_count']];
    const units=reply.state.plant.kind==='servo'?'0_1mm':'0_1deg';
    const axisFields=reply.state.plant.kind==='arm'?6:['servo','stepper'].includes(reply.state.plant.kind)?1:0;
    return ['time_ms,scan,phase,scan_start_ms,interval_ms,planned_ms,elapsed_us,'+[...fields.map(f=>f.name),...deviceFields.map(f=>f[1]),...Array.from({length:axisFields},(_,i)=>'axis'+(i+1)+'_position_'+units)].join(','),...reply.history.slice(0,reply.cursor+1).map(s=>[s.time,s.scan,s.phase,s.task.start,s.task.interval,s.task.planned,s.task.elapsedUs,...fields.map(f=>Number(s.variables[f.index][f.key])),...deviceFields.map(([key])=>s.plant[key]==null?'':Number(s.plant[key])),...s.plant.axes.slice(0,axisFields).map(a=>a.position)].join(','))].join('\n');
  }
  $('csv').onclick=()=>download('plc-trace.csv',csv(),'text/csv;charset=utf-8');
  $('report').onclick=()=>{try{return download('plc-experiment.json',JSON.stringify({format:'plc-studio-report',version:1,project:project(),scope:'最近最多 256 个状态；不是完整运行日志',final:reply.state,trace:reply.history.slice(0,reply.cursor+1)},null,2));}catch(error){setDiagnostic(error.message,true);}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();controls();}});
  window.addEventListener('beforeunload',()=>{
    if(PlcPlatform.desktop&&!projectBusy)try{localStorage.setItem('plc-studio-v1',JSON.stringify(project()));}catch{}
    worker.terminate();
  });
  (async()=>{
    const requested=new URLSearchParams(location.search).get('lesson');
    if(requested&&Object.hasOwn(lessons,requested))return loadLesson(requested);
    let saved;try{saved=localStorage.getItem('plc-studio-v1');}catch{}
    if(saved){try{await importProject(JSON.parse(saved));$('storage').textContent=PlcPlatform.desktop?'已恢复本机最近编辑的工程；仿真从初始状态开始。':'已恢复此浏览器保存的工程。';return;}catch{$('storage').textContent='保存的工程不可用，已打开默认实验。';}}
    await loadLesson('start');
    renderPath();
  })().catch(e=>setDiagnostic(e.message,true));
})();
