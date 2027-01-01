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
  const ladder = PlcLadder.mount(document.querySelector('.ld'),(text,compile)=>{source.value=text;dirty();if(compile)void compileSource();},()=>{pause();controls();},{examples:PlcLadderLessons.list,onLoad:example=>{$('plant').value=!practicing()&&['hold','nc'].includes(example.id)?'conveyor':'none';}});
  const practicing=()=>document.body.classList.contains('practice');
  const practiceSelect=$('practice-example'),practiceNext=$('practice-next');
  const videoDialog=$('video-dialog'),videoEpisode=$('video-episode'),videoFrame=$('video-player'),videoTip=$('video-tip'),videoSource=$('video-source');
  const videoMappingList=$('video-mapping-list'),videoLessonTitles=new Map(PlcLadderLessons.list.map(lesson=>[lesson.id,lesson.title]));
  function episodeRank(example,option){
    if(!example)return 0;
    if(option.dataset.lessons?.split(/\s+/).includes(example.id))return 2;
    return option.dataset.relatedLessons?.split(/\s+/).includes(example.id)?1:0;
  }
  function episodeMatch(example,option){
    const rank=episodeRank(example,option);
    if(rank===2)return{label:'主题对应',text:option.dataset.directRelation};
    if(rank===1)return{label:'相关示例',text:option.dataset.relatedRelation};
    return{label:example?'无直接对应':'手动选择',text:option.dataset.tip};
  }
  function recommendedVideo(example){
    const options=videoEpisode.options;
    if(!example)return options[0];
    let related;
    for(const option of options){
      const rank=episodeRank(example,option);
      if(rank===2)return option;
      if(rank===1&&!related)related=option;
    }
    return related||options[0];
  }
  function appendCourseLine(item,label,ids,currentId){
    const mapped=(ids||[]).map(id=>[id,videoLessonTitles.get(id)]).filter(([,title])=>title);
    if(!mapped.length)return false;
    const line=node('p',undefined,'video-course-line'),tags=node('span',undefined,'video-course-tags');
    line.append(node('strong',label+'：'));
    for(const[id,title]of mapped)tags.append(node('span',title,'video-course-tag'+(id===currentId?' current':'')));
    line.append(tags);item.append(line);return true;
  }
  function renderVideoMappings(example,selected,selectedMatch){
    videoMappingList.replaceChildren(...Array.from(videoEpisode.options,option=>{
      const current=option===selected,match=current?selectedMatch:episodeMatch(example,option);
      const item=node('li',undefined,'video-mapping-item');
      if(current)item.setAttribute('aria-current','true');
      const heading=node('div',undefined,'video-mapping-heading');
      heading.append(node('strong',option.textContent.trim()),node('span',(current?'当前选中 · ':'')+match.label,'video-mapping-badge'));
      const watch=node('button',current?'当前分集':'观看此分集','video-watch');
      watch.type='button';watch.dataset.episode=option.value;
      watch.setAttribute('aria-label','观看：'+option.textContent.trim());
      watch.setAttribute('aria-pressed',String(current));
      watch.onclick=()=>{
        if(videoEpisode.value!==option.value){videoEpisode.value=option.value;setVideoEpisode();}
        Array.from(videoMappingList.querySelectorAll('.video-watch')).find(button=>button.dataset.episode===option.value)?.focus({preventScroll:true});
      };
      heading.append(watch);
      item.append(heading,node('p',match.text));
      const direct=appendCourseLine(item,'直接对应',option.dataset.lessons?.split(/\s+/),example?.id);
      const related=appendCourseLine(item,'相关课程',option.dataset.relatedLessons?.split(/\s+/),example?.id);
      if(!direct&&!related)item.append(node('p','课程关系：通用工程步骤，未绑定到具体课堂。','video-course-line'));
      return item;
    }));
  }
  function setVideoEpisode(example=practiceLesson()){
    const option=videoEpisode.selectedOptions[0],{bvid,page}=option.dataset,match=episodeMatch(example,option);
    videoTip.textContent=(example?'当前课：'+example.title+'。':'自定义图纸。')+match.label+'：'+match.text;
    renderVideoMappings(example,option,match);
    videoFrame.title=option.textContent.trim();
    videoSource.href='https://www.bilibili.com/video/'+encodeURIComponent(bvid)+'/?p='+encodeURIComponent(page);
    videoFrame.src='https://player.bilibili.com/player.html?isOutside=true&bvid='+encodeURIComponent(bvid)+'&p='+encodeURIComponent(page)+'&autoplay=0';
  }
  $('open-video').onclick=()=>{const example=practiceLesson();videoEpisode.value=recommendedVideo(example).value;videoDialog.showModal();setVideoEpisode(example);};
  videoEpisode.onchange=()=>setVideoEpisode(practiceLesson());
  videoDialog.addEventListener('close',()=>{videoFrame.src='about:blank';});
  const ladderCourse=$('ladder-course'),ladderCourseButtons=new Map();let ladderCourseCount;
  const practiceKey='plc-studio-ladder-completed-v1',practiceOrder=PlcPractice.groups.flatMap(([, ...ids])=>ids);
  const practiceExamples=new Map(PlcLadderLessons.list.map(example=>[example.id,example]));
  let practiceStep=0,practiceScans=[];
  const practiceDone=new Set();
  try{
    const saved=JSON.parse(localStorage.getItem(practiceKey));
    if(Array.isArray(saved))for(const id of saved)if(practiceExamples.has(id))practiceDone.add(id);
  }catch{}
  for(const [label,...ids] of PlcPractice.groups){
    const group=document.createElement('optgroup');group.label=label;
    for(const id of ids)group.append(new Option(practiceExamples.get(id).title,id));
    practiceSelect.append(group);
  }
  function practiceLesson(){
    if(practicing()&&$('lesson').value==='ladder'&&$('plant').value==='none')return ladder.example();
  }
  function observePractice(result,previousCompleted){
    const example=practiceLesson(),steps=PlcPractice.tasks[example?.id];
    if(!steps||practiceStep>=steps.length)return;
    let practiceScan=previousCompleted;
    for(const state of result.history.slice(0,result.cursor+1)){
      const completed=state.task.completed;
      if(state.phase!=='refresh'||completed<=practiceScan)continue;
      practiceScan=completed;
      if(!PlcPractice.matches(steps[practiceStep],state))continue;
      practiceScans.push(completed);
      if(++practiceStep===steps.length){
        practiceDone.add(example.id);
        try{localStorage.setItem(practiceKey,JSON.stringify([...practiceDone]));}catch{}
        break;
      }
    }
  }
  function editRung(enabled){
    document.body.classList.toggle('edit-rung',enabled);
    $('edit-rung').setAttribute('aria-pressed',String(enabled));
    $('compile').hidden=practicing()&&!enabled&&ladder.bound();
    $('edit-rung').textContent=enabled?'收起编辑':'修改梯形图';
  }
  function practiceView(enabled){
    document.body.classList.toggle('practice',enabled);
    $('workbench').textContent=enabled?'高级仿真':'返回梯形图课堂';
    ladderCourse.hidden=!enabled;
    editRung(false);
    if(enabled){editorView(true);if(reply?.state)showPractice(reply.state);}
    controls();
  }
  $('edit-rung').onclick=()=>editRung(!document.body.classList.contains('edit-rung'));
  $('workbench').onclick=()=>{
    if(repairReturn){repairExit.returnValue='';repairExit.showModal();return;}
    if(practicing()){practiceView(false);return;}
    if($('lesson').value==='ladder'&&ladder.bound()&&$('plant').value==='none')practiceView(true);
    else if(confirm('打开第一课会替换当前程序和梯形图。已保存好当前工程吗？'))loadLesson('ladder').catch(e=>setDiagnostic(e.message,true));
  };
  function selectPractice(id){
    const example=practiceExamples.get(id);
    if(!example)return;
    if((!ladder.example()||ladder.document().networks.some(n=>n.comment))&&!confirm('切换练习会替换当前图纸，可在修改梯形图中撤销。继续吗？')){practiceSelect.value=ladder.example()?.id||'';return;}
    pause();ladder.loadExample(example);editRung(false);ladder.compile();renderLadderCourse();
  }
  practiceSelect.onchange=()=>selectPractice(practiceSelect.value);
  practiceNext.onclick=()=>selectPractice(practiceNext.dataset.next);
  function buildLadderCourse(){
    const head=node('div',undefined,'ladder-course-head');
    ladderCourseCount=node('span','0 / '+practiceOrder.length,'badge ladder-course-count');
    head.append(node('h2','梯形图课程'),ladderCourseCount);
    const meter=node('progress');meter.id='lab-course-meter';meter.max=practiceOrder.length;meter.value=0;meter.setAttribute('aria-label','课程完成进度');
    ladderCourse.append(node('div','LEARNING TRAIL','eyebrow'),head,node('p','从第一个触点，到点亮整条逻辑。','hint'),meter);
    const groups=node('div',undefined,'ladder-course-groups');
    for(const [label,...ids] of PlcPractice.groups){
      const group=node('section',undefined,'ladder-course-group');
      const list=node('ul');list.className='ladder-course-list';
      group.append(node('h3',label));
      for(const id of ids){
        const example=practiceExamples.get(id);if(!example)continue;
        const button=node('button',undefined,'ladder-course-item');button.type='button';button.dataset.lesson=id;
        const mark=node('span',String(practiceOrder.indexOf(id)+1).padStart(2,'0'),'ladder-course-mark');mark.setAttribute('aria-hidden','true');
        const text=node('span');text.append(node('b',example.title.replace(/^\d+\s*/,'')),node('small',example.concept));
        button.append(mark,text);button.onclick=()=>selectPractice(id);
        ladderCourseButtons.set(id,{button,mark});
        const li=node('li');li.append(button);list.append(li);
      }
      group.append(list);groups.append(group);
    }
    ladderCourse.append(groups);
  }
  function renderLadderCourse(disabled=pathUnavailable()){
    if(!ladderCourseButtons.size)return;
    const active=ladder.example()?.id,unavailable=disabled||busy||fileBusy||projectBusy||grading||workerFailed;
    for(const [id,{button,mark}] of ladderCourseButtons){
      const done=practiceDone.has(id),current=id===active;
      button.classList.toggle('done',done);button.classList.toggle('current',current);
      if(current)button.setAttribute('aria-current','true');else button.removeAttribute('aria-current');
      button.disabled=unavailable;mark.textContent=done?'✓':String(practiceOrder.indexOf(id)+1).padStart(2,'0');
    }
    if(ladderCourseCount)ladderCourseCount.textContent=practiceDone.size+' / '+practiceOrder.length;
    $('lab-course-meter').value=practiceDone.size;
  }
  buildLadderCourse();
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
  const repair=node('details',undefined,'repair-panel');
  exercisePanel.insertBefore(repair,exActions);
  const repairPicker=$('repair-picker'),repairExit=$('repair-exit'),openRepairs=$('open-repairs');
  let repairReturn=null;
  openRepairs.onclick=()=>repairPicker.showModal();
  repairExit.onclose=()=>{if(repairExit.returnValue==='return')void leaveRepair().catch(e=>setDiagnostic(e.message,true));};
  for(const [id,task] of Object.entries(PlcLadderLessons.repairs)){
    const choice=node('button',task.title);choice.type='button';
    choice.onclick=()=>void enterRepair(id).catch(e=>setDiagnostic(e.message,true));
    $('repair-choices').append(choice);
  }
  async function enterRepair(id){
    if(pathUnavailable()||!practicing())return;
    const previous={project:project(),editor:ladder.editorState(),steps:practiceStep,scans:[...practiceScans],compiled:compiledVersion===version,editing:document.body.classList.contains('edit-rung')};
    repairPicker.close();
    pause();
    projectBusy=true;controls();
    let suspended=false;
    try{
      const result=await command(22);
      if(!result?.ok)throw new Error(result?.error?.message||'无法暂存课堂会话');
      suspended=true;
      await loadLesson(PlcExercises.byId[id].lessonId);
      repairReturn=previous;
      document.body.classList.add('repair-mode');
      document.querySelector('.workspace').prepend(exercisePanel);
      $('workbench').textContent='返回梯形图练习';
      ladder.restore(PlcLadderLessons.repairs[id].document);
      editorView(true);repair.open=true;
    }catch(error){
      if(suspended&&!workerFailed)await restoreClassroom(previous);
      throw error;
    }finally{projectBusy=false;controls();}
    repair.querySelector('summary').focus();
  }
  async function clearRepairView(discard=true){
    if(!repairReturn)return;
    if(discard){
      const result=await command(24);
      if(!result?.ok)throw new Error('无法结束维修练习');
    }
    repairReturn=null;
    document.body.classList.remove('repair-mode');
    taskPanel.before(exercisePanel);
    $('workbench').textContent='返回梯形图课堂';
  }
  async function leaveRepair(){
    if(pathUnavailable()||!repairReturn)return;
    const previous=repairReturn;
    projectBusy=true;controls();
    try{
      await restoreClassroom(previous);
    }finally{projectBusy=false;controls();}
    openRepairs.focus();
  }
  async function restoreClassroom(previous){
    // Restore the runtime directly; draft source may be invalid or differ from the running program.
    await loadLesson(previous.project.lesson,previous.project,true);
    const result=await command(23);
    if(!result?.ok)throw new Error(result?.error?.message||'无法恢复课堂会话');
    compiledVersion=previous.compiled?version:-1;
    ladder.restoreEditor(previous.editor);
    if(previous.editor.bound)ladder.bind(source.value,previous.compiled);
    practiceStep=previous.steps;practiceScans=[...previous.scans];
    practiceView(true);editRung(previous.editing);
    render();
    setDiagnostic(previous.compiled?'已返回课堂，仿真暂停在离开时的状态；可继续单步。':'已返回课堂并恢复草稿；请编译后继续。');
  }
  function showRepair(exercise){
    const task=PlcLadderLessons.repairs[exercise.id];
    repair.open=false;repair.hidden=!task;repair.replaceChildren();
    if(!task)return;
    const actions=node('fieldset',undefined,'exercise-actions');
    const feedback=node('p','先预测原故障图的实际输出，再对照验收要求修图。','hint');
    feedback.setAttribute('role','status');
    const load=node('button','载入故障图（可撤销）');
    const check=node('button','验收当前梯形图','primary');
    load.type=check.type='button';
    load.onclick=()=>{pause();ladder.loadDraft(task.document);editorView(true);};
    check.onclick=()=>runGrade(true);
    for(const bit of [0,1]){
      const predict=node('button','预测 '+bit);predict.type='button';
      predict.onclick=()=>{
        feedback.textContent=(bit===task.prediction?'预测正确。':'再看一次，实际为 '+task.prediction+'。')+task.reason;
      };
      actions.append(predict);
    }
    actions.append(load,check);
    repair.append(node('summary','梯形图排错 · 预测与修复'),node('p',task.prompt),actions,feedback,
      node('p','图纸验收临时编译当前接线，保留编辑区 ST。要单步观察图纸，请先生成并编译。','hint'));
  }
  const eventDetails=document.createElement('details'),eventTitle=document.createElement('summary'),eventList=document.createElement('ol');
  eventDetails.className='event-log';eventTitle.textContent='最近事件 · 输入 / 输出 / 故障';eventList.setAttribute('aria-label','最近仿真事件');eventDetails.append(eventTitle,eventList);document.querySelector('.monitor').append(eventDetails);
  const layoutBar=document.createElement('div');layoutBar.className='layout-tools';
  const splitLabel=document.createElement('label'),splitRange=document.createElement('input');splitLabel.textContent='编辑区宽度 ';splitRange.type='range';splitRange.min='30';splitRange.max='70';splitRange.value='48';splitRange.setAttribute('aria-label','编辑区宽度百分比');splitLabel.append(splitRange);
  splitRange.oninput=()=>document.querySelector('.split').style.setProperty('--editor-ratio',splitRange.value+'%');
  const fullScreen=document.createElement('button');fullScreen.textContent='⛶ 全屏工作台';fullScreen.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{setDiagnostic('当前浏览器不支持全屏，请使用浏览器的全屏快捷键。');}};
  layoutBar.append(splitLabel,fullScreen);document.querySelector('.toolbar').after(layoutBar);
  const lessons = {
    ladder:{title:'梯形图入门',chapter:'ch08',plant:'none',guide:'从左到右读触点，再看右侧线圈。',source:PlcLadder.generate(PlcLadderLessons.list[0].document).source},
    start: {title:'启保停与输出刷新', chapter:'ch08', plant:'conveyor', guide:'先把启动置 1，扫描一次，再释放启动。电机应保持；断开允许条件，输出应停止。用指令单步区分程序值与输出端子。', source:
`PROGRAM StartStop
VAR_INPUT
  xStart : BOOL;        // 点按启动，下一次扫描就可以松开
  xPermit : BOOL := TRUE; // 断开允许时，启动也不能使电机运行
  xFeedback : BOOL;     // 接触器反馈可能滞后，本例只观察它
END_VAR
VAR_OUTPUT
  xMotor : BOOL;
END_VAR

// 右侧先读上次的 xMotor，松开启动后靠它保持运行。
// xPermit 断开就停止。单步时先看程序值，再看刷新后的端子。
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
// 先保存两个方向的旧值，避免后写的方向读到本轮刚改的结果。
oldForward := xForward;
oldReverse := xReverse;
// 上轮反转时禁止正转。静止时两个启动同时按下也不会起动。
xForward := xPermit AND NOT oldReverse
  AND ((xForwardStart AND NOT xReverseStart) OR oldForward);
// 反转同理。先断开允许，再尝试换向。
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
// 按住启动只产生一次上升沿，回到原位后不会自动再走一轮。
edge(CLK := xStart);
// 伸出和缩回共用 3 秒。步骤 10 切到 20 时计时不中断。
timeout(IN := iStep = 10 OR iStep = 20, PT := T#3s);
// 先处理复位，其次处理超时，最后才允许推进动作。
IF xReset THEN
  iStep := 0;
  xFault := FALSE;
ELSIF timeout.Q THEN
  xFault := TRUE;
  iStep := 0;
ELSIF NOT xFault THEN
  // 0 等待原位启动，10 伸出，20 缩回。每次扫描最多走一步。
  IF iStep = 0 AND edge.Q AND xRetracted THEN
    iStep := 10;
  ELSIF iStep = 10 AND xExtended THEN
    iStep := 20;
  ELSIF iStep = 20 AND xRetracted THEN
    iStep := 0;
  END_IF;
END_IF;
// 只有伸出时线圈得电，切到 20 后单电控阀失电回程。
xExtend := iStep = 10 AND NOT xFault;
END_PROGRAM`}
  };
  Object.assign(lessons,PlcEquipment.lessons,PlcExercises.lessons);
  {const group=document.createElement('optgroup');group.label='分级练习 · 自动验收';for(const exercise of PlcExercises.list){const option=document.createElement('option');option.value=exercise.lessonId;option.textContent='练习 · '+exercise.title;group.append(option);}$('lesson').append(group);}
  let version = 0, compiledVersion = -1, sequence = 0, busy = false, activeOperation = null, pendingAction = false, timer = null;
  let reply = null, workerFailed = false, fileBusy = false, projectBusy = false;
  let grading = false, pathProgress = loadPathProgress(), currentUnitId = null, exerciseDrafts = {}, caseItems = [], hintIndex = 0;
  let inputSignature = '', liveInputs = new Map(), liveFaults = {};
  let commandDone = Promise.resolve(), liveCommand = Promise.resolve(), runBaseWall = 0, runBaseVirtual = 0;
  const pending = new Map();
  const worker = PlcPlatform.createTransport();
  const setDiagnostic = (message, error = false) => { $('diagnostic').textContent = message; $('diagnostic').classList.toggle('error', error); };
  function pause() { clearInterval(timer); timer = null; runBaseWall = 0; $('run').textContent = '▶ 运行'; }
  $('hmi').ontoggle=()=>controls();
  function controls() {
    const unavailable=busy||fileBusy||projectBusy||grading;
    const actionBusy=(busy&&activeOperation!==4)||pendingAction;
    ladder.setBusy(unavailable||workerFailed);source.readOnly=fileBusy||projectBusy||grading;
    const example=ladder.example(),lesson=lessons[$('lesson').value],isExercise=Boolean(lesson.exercise);
    taskPanel.hidden=Boolean(example)||isExercise;
    exercisePanel.hidden=!isExercise||(!repairReturn&&Boolean(example));
    $('guide').textContent=example?'梯形图练习 · '+example.title+'。'+example.concept:lesson.guide;
    $('chapter').href='../../'+(example?'ch08':lesson.chapter)+'/';
    $('workbench').disabled=practiceSelect.disabled=openRepairs.disabled=unavailable||workerFailed;
    ladderCourse.hidden=!practicing();renderLadderCourse(unavailable||workerFailed);
    if(practicing()){
      practiceSelect.value=example?.id||'';
      const lesson=practiceLesson(),steps=PlcPractice.tasks[lesson?.id],step=steps?.[practiceStep];
      const number=practiceOrder.indexOf(example?.id);
      $('lab-number').textContent=number<0?'自由实验':'实验 '+String(number+1).padStart(2,'0')+' / '+practiceOrder.length;
      $('lab-title').textContent=example?.title.replace(/^\d+\s*/,'')||'让逻辑亮起来';
      const stepMeter=$('lab-steps');stepMeter.hidden=!steps||!ladder.bound();
      if(steps){
        stepMeter.setAttribute('aria-valuemax',String(steps.length));stepMeter.setAttribute('aria-valuenow',String(practiceStep));
        stepMeter.setAttribute('aria-valuetext',practiceStep+'/'+steps.length+' 步');
        const signature=lesson.id+':'+practiceStep;
        if(stepMeter.dataset.signature!==signature){
          stepMeter.dataset.signature=signature;stepMeter.replaceChildren(...steps.map((_,i)=>{const segment=node('span',undefined,i<practiceStep?'done':i===practiceStep?'current':'');segment.setAttribute('aria-hidden','true');return segment;}));
        }
      }
      $('practice').classList.toggle('lab-complete',Boolean(steps&&!step&&ladder.bound()));
      $('practice-task').textContent=!ladder.bound()?'图已修改，点击“编译梯形图”后再试。':
        step?step[0]:steps?'本课已通过。可以继续试验，或点“复位”重新练习。':
        '当前图纸可独立运行。选回原版练习即可使用自动验收。';
      const progress=steps?practiceStep+'/'+steps.length+' 步 · ':'';
      const saved=lesson&&practiceDone.has(lesson.id)&&step?'（本课已完成过）':'';
      const status=progress+'已完成 '+practiceDone.size+'/'+practiceOrder.length+' 课'+saved;
      if($('practice-progress').textContent!==status)$('practice-progress').textContent=status;
      const next=steps&&!step?practiceOrder[practiceOrder.indexOf(lesson.id)+1]:null;
      practiceNext.dataset.next=next||'';practiceNext.hidden=!next;practiceNext.disabled=unavailable||workerFailed;
      $('compile').hidden=ladder.bound()&&!document.body.classList.contains('edit-rung');
      $('practice-result').hidden=!ladder.bound();
      $('inputs').hidden=!ladder.bound();
      $('practice-input').hidden=!ladder.bound();
    }else{
      $('compile').hidden=false;$('inputs').hidden=Boolean(repairReturn)&&!ladder.bound();
      $('practice-result').hidden=$('practice-input').hidden=Boolean(repairReturn)&&!ladder.bound();
    }
    const runnable = (!(practicing()||repairReturn)||ladder.bound()) && !actionBusy && !fileBusy && !projectBusy && !grading && !workerFailed && compiledVersion === version && reply?.state && !reply.state.fault;
    document.querySelectorAll('[data-exec]').forEach(button => { button.disabled = !runnable; });
    if(timer!==null)$('run').disabled=false;
    $('network-step').disabled = !runnable || !ladder.bound();
    $('reset').disabled = ((practicing()||repairReturn)&&!ladder.bound()) || actionBusy || fileBusy || projectBusy || grading || compiledVersion !== version || !reply?.state;
    $('toggle-comment').disabled=source.readOnly;
    $('compile').disabled = unavailable || workerFailed;
    $('new-ladder').disabled = unavailable || workerFailed;
    $('history').disabled = unavailable || timer !== null || compiledVersion !== version || !reply?.history?.length;
    $('configure').disabled = actionBusy || fileBusy || projectBusy || grading || compiledVersion !== version || !reply?.state;
    $('lesson').disabled = unavailable;
    $('import').disabled = unavailable;
    if($('desktop-open'))$('desktop-open').disabled=unavailable;
    $('save').disabled=$('export').disabled=unavailable;
    $('open-library').disabled=unavailable;
    for(const id of ['plant','on-delay','off-delay','travel',...equipment.parameterIds,...timingIds])$(id).disabled=unavailable;
    if(isExercise)$('plant').disabled=true;
    for(const button of pathPanel.querySelectorAll('.path-unit'))button.disabled=unavailable||workerFailed;
    pathReset.disabled=unavailable||workerFailed;
    gradeButton.disabled=unavailable||workerFailed||!exercisePanel.dataset.lesson;
    const repairActions=repair.querySelector('fieldset');
    if(repairActions)repairActions.disabled=gradeButton.disabled;
    answerButton.disabled=restartButton.disabled=gradeButton.disabled;
    hintButton.disabled=gradeButton.disabled||hintIndex>=((lessons[$('lesson').value]?.exercise?.hints)||[]).length;
    if(!nextButton.hidden)nextButton.disabled=unavailable||workerFailed||nextButton.dataset.next==='';
    const fieldUnavailable=fileBusy||projectBusy||grading||workerFailed||(!timer&&busy);
    document.querySelectorAll('.plant-controls input, #jam, #feedback, #sensor, #drive-failure').forEach(input=>{
      const bound=input.dataset.bound==='true';
      input.disabled=fieldUnavailable||compiledVersion!==version||!reply?.state||bound;
    });
    $('csv').disabled = $('report').disabled = unavailable || compiledVersion !== version || !reply?.state;
    PlcHmi.update(compiledVersion===version?reply?.state:null,!!timer);
    $('build-state').textContent = compiledVersion === version ? (PlcPlatform.desktop?'Windows · Rust 原生内核':'Rust 内核 · 已编译') : '源码已变更 · 待编译';
  }
  function dirty(clearLadder=true) { $('step-note').hidden=true; pause(); version++; compiledVersion = -1; if(clearLadder)ladder.clear(); controls(); setDiagnostic('源码已修改，请重新编译后运行。旧轨迹暂留供参考。'); }
  worker.onmessage = ({data}) => { const task = pending.get(data.id); if (task) { pending.delete(data.id); task.resolve(data); } };
  worker.onerror = event => {
    workerFailed = true; pause(); busy = false; activeOperation = null; pendingAction = false;
    for (const task of pending.values()) task.reject(new Error(event.message || 'Worker 加载失败'));
    pending.clear(); controls(); setDiagnostic('运行内核加载失败，请'+(PlcPlatform.desktop?'重启应用。':'刷新页面。'), true);
  };
  async function command(operation, payload = '') {
    if (fileBusy || workerFailed) return null;
    while (busy) {
      if (activeOperation !== 4) return null;
      pendingAction = true; controls();
      await commandDone;
      pendingAction = false;
    }
    if (workerFailed || fileBusy) { pendingAction = false; controls(); return null; }
    const focusInput=document.activeElement?.closest('.plant-controls') ? document.activeElement.getAttribute('aria-label') : null;
    busy = true; activeOperation = operation; controls();
    let finishCommand;
    commandDone=new Promise(resolve=>{finishCommand=resolve;});
    const sentVersion = version,previousCompleted=reply?.state?.task.completed??0;
    try {
      const data = await new Promise((resolve, reject) => {
        const id = ++sequence; pending.set(id, {resolve, reject});
        worker.postMessage({id, version: sentVersion, operation, payload});
      });
      if (data.version !== version) return null;
      const result = data.result;
      if (operation === 0 || (operation === 5 && result.ok)) {practiceStep=0;practiceScans=[];}
      else if(result.ok&&operation===6){
        // Keep future checkpoints while viewing history; only mutations discard them.
        practiceStep=practiceScans.filter(scan=>scan<=result.state.task.completed).length;
      }else if(operation!==1&&operation!==6&&reply?.cursor<reply?.history?.length-1&&result.cursor===result.history?.length-1){
        // A faulting execution can also record a state and replace the old future.
        practiceScans=practiceScans.slice(0,practiceStep);
      }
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
      if(result.ok&&[2,3,9,10,11].includes(operation))observePractice(result,previousCompleted);
      if(result.state) render();
      if(result.ok&&[2,3,9,10,11].includes(operation))for(const state of result.history||[])tasks.observe(state,result.history,result.cursor);
      return result;
    } catch (error) { pause(); setDiagnostic(error.message, true); return null; }
    finally {
      busy = false; activeOperation = null; controls();
      finishCommand();
      if(focusInput&&document.activeElement===document.body)document.querySelector('.plant-controls [aria-label="'+focusInput+'"]')?.focus();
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
    if(practicing())practiceView(false);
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
      const sensors=['conveyor','line'].includes(kind)?'|sensors,'+[p.photoMm,p.proximityMm,p.hysteresisTenths,p.bounceMs,p.falsePerMille,p.missPerMille,p.windowMs,p.noiseSeed].join(','):'';
      const timing=readTiming();
      return await command(8,settings.join(',')+sensors+'|timing,'+timingIds.map(id=>timing[id]).join(','));
    } catch(error) {setDiagnostic(error.message,true);}
  }
  const labels = {xStart:'启动请求',xPermit:'运行允许',xEnable:'接收计件',xResetEvent:'计件复位',xReset:'故障复位',xPhotoPulse:'光电脉冲捕获',iPhotoCount:'光电累计上升沿',xPhotoBlocked:'光电遮挡',xFeedback:'电机反馈',xExtended:'伸出到位',xRetracted:'缩回原位',xForwardStart:'正转请求',xReverseStart:'反转请求',xA:'条件 A',xB:'条件 B',xC:'条件 C',xD:'条件 D',xStop:'停止请求',xSignal:'边沿输入',xPulse:'脉冲输入',xCloseGrip:'夹爪闭合',iTarget:'目标位置 0.1 mm',iJ1:'J1 目标 0.1°',iJ2:'J2 目标 0.1°',iJ3:'J3 目标 0.1°',iJ4:'J4 目标 0.1°',iJ5:'J5 目标 0.1°',iJ6:'J6 目标 0.1°'};
  function inputBound(name, plant) {
    if(plant.enabled&&plant.motorEnabled&&name.toLowerCase()==='xoverload')return true;
    return plant.enabled && ((plant.kind==='stepper'&&['xptobusy','xptodone','xptoerror','xhscoverflow','iactualhz','iptosent','ihsccount'].includes(name.toLowerCase())) || ['xFeedback','xProximity'].includes(name) || (plant.kind==='line'&&['xstopped','isorted','xextended','xretracted'].includes(name.toLowerCase())) || (['line','conveyor'].includes(plant.kind)&&['xphotoblocked','xphotopulse','iphotocount'].includes(name.toLowerCase())) || (['cylinder','servo'].includes(plant.kind)&&['xExtended','xRetracted'].includes(name)) || (plant.kind==='arm'&&['xworkpieceheld','xarmcollision'].includes(name.toLowerCase())) || (['servo','stepper','arm'].includes(plant.kind)&&['xAxisReady','xInPosition','xAxisFault','iActualPosition','xGripperClosed',...Array.from({length:6},(_,i)=>'iActualJoint'+(i+1))].includes(name)));
  }
  function node(tag, text, cls) { const element=document.createElement(tag); if (text !== undefined) element.textContent=text; if(cls)element.className=cls; return element; }
  function showOverrun(event){
    const panel=$('overrun-detail');
    panel.hidden=!event;
    if(!event){panel.open=false;return;}
    if(!panel.open)return;
    const {scan,start,planned,elapsedUs,inputUs,executionUs,outputUs,io}=event;
    $('overrun-time').textContent='第 '+scan+' 次扫描 · 起点 '+start+' ms · 超出 '+(elapsedUs-planned*1000)+' µs';
    const rows=items=>items.flatMap(([label,value])=>[node('dt',label),node('dd',String(value))]);
    $('overrun-cost').replaceChildren(...rows([
      ['计划 / 耗时',planned*1000+' / '+elapsedUs+' µs'],
      ['输入传输',inputUs+' µs'],['指令执行',executionUs+' µs'],['输出传输',outputUs+' µs']
    ]));
    const budget=planned*1000-inputUs-outputUs;
    $('overrun-guide').textContent=budget<0?
      '仅输入和输出传输就比计划多用 '+(-budget)+' µs。试着缩短模块延迟，或延长扫描周期。':
      '扣除输入和输出传输后，留给指令 '+budget+' µs，实际用了 '+executionUs+' µs。试着降低每条指令耗时，再比较结果。';
    $('overrun-io').replaceChildren(...rows(io.length?io.map(v=>[
      (v.scope==='input'?'输入 ':'输出 ')+v.name, Number(v.value)
    ]):[['无输入输出变量','—']]));
  }
  $('overrun-detail').ontoggle=()=>showOverrun(reply?.overrun);
  let previousDeviceConfigOpen=false;
  // Use the compiled source line, so notes also follow edits and restored projects.
  function showStepNote(line){
    const note=$('step-note');
    note.hidden=true;
    if(!line||compiledVersion!==version)return;
    const lines=source.value.split('\n');
    const notes=[];
    for(let i=line-2;i>=0&&lines[i].trimStart().startsWith('//');i--){
      notes.unshift(lines[i].trimStart().slice(2).trim());
    }
    if(!notes.length)return;
    note.textContent='第 '+line+' 行 · '+notes.join(' ');
    note.hidden=false;
  }
  function render() {
    const state = reply.state, plant = state.plant;
    $('time').replaceChildren(document.createTextNode(state.time+' '),node('em','ms'));
    $('scans').textContent = state.scan;
    const t=state.task;
    $('scan-status').textContent='周期 '+state.period+' ± '+t.jitterMs+' ms'+(state.scan?
      ' · 本次计划 '+t.planned+' ms · 上次间隔 '+(state.scan>1?t.interval+' ms':'—')+' · 已耗时 '+t.elapsedUs+' µs'+(t.elapsedUs>t.planned*1000?' · 扫描超期':''):'')+
      (state.fault?.code==='R_WATCHDOG'?' · 看门狗超时':'');
    $('source-location').textContent = state.line ? '当前指令 · 第 '+state.line+' 行 / 第 '+state.column+' 列' : ({ready:'准备就绪',sample:'输入已采样',refresh:'输出已刷新',fault:'执行故障'}[state.phase] || '扫描中');
    showStepNote(state.line);
    showOverrun(reply.overrun);
    const stats=$('scan-stats');
    stats.hidden=!t.completed;
    stats.textContent='已完成 '+t.completed+' 次 · 最长 '+t.peakUs+' µs · 超期 '+t.overruns+' 次'+
      (t.overruns?' · 最多超出 '+t.worstLateUs+' µs · 最近在第 '+t.lastOverrun+' 次扫描':'');
    const phase = state.phase === 'executed' ? 'execute' : state.phase;
    document.querySelectorAll('[data-phase]').forEach(item => item.classList.toggle('active',item.dataset.phase===phase));
    const inputVariables=state.variables.filter(v=>v.scope==='input');
    const simpleArm=state.plant.kind==='arm'&&state.plant.enabled;
    const exampleLabels=ladder.example()?.labels||{};
    const mainArm={xenable:'启用',xclosegrip:'夹爪闭合',xreset:'故障复位',ij1:'J1 目标（0.1°）'};
    const signature=JSON.stringify([simpleArm,inputVariables.map(v=>[v.name,v.type])]);
    if(signature!==inputSignature){
      $('inputs').replaceChildren();$('arm-extra-inputs').replaceChildren();
      $('arm-more-inputs').open=false;inputSignature=signature;
    }
    $('arm-more-inputs').hidden=!simpleArm;
    $('arm-quick-guide').hidden=!simpleArm||$('lesson').value!=='arm';
    const plantPanel=document.querySelector('.plant-panel');
    if(simpleArm!==plantPanel.classList.contains('arm-simple')){
      const config=$('device-config');
      if(simpleArm){previousDeviceConfigOpen=config.open;config.open=false;}
      else config.open=previousDeviceConfigOpen;
    }
    plantPanel.classList.toggle('arm-simple',simpleArm);
    for (const [inputIndex,variable] of inputVariables.entries()) {
      const existing=$('studio-input-'+inputIndex);
      if(existing){
        const pending=liveInputs.get(variable.name);
        if(existing.type==='checkbox'){
          existing.checked=pending!==undefined?Boolean(pending):variable.external;
          const state=existing.closest('label')?.querySelector('.switch-state');
          if(state)state.textContent=existing.checked?'开':'关';
        }else if(document.activeElement!==existing&&pending===undefined)existing.value=variable.external;
        existing.dataset.bound=String(inputBound(variable.name,plant));
        const text=existing.closest('label')?.querySelector('.input-label');
        if(text){
          const mainLabel=simpleArm&&mainArm[variable.name.toLowerCase()];
          text.textContent=mainLabel||exampleLabels[variable.name]||labels[variable.name]||variable.name;
          if(!mainLabel)text.append(node('br'),node('strong',variable.name));
        }
        continue;
      }
      const mainLabel=simpleArm&&mainArm[variable.name.toLowerCase()];
      const label = node('label',undefined,'check'), text = node('span',mainLabel || exampleLabels[variable.name] || labels[variable.name] || variable.name,'input-label');
      if(!mainLabel)text.append(node('br'),node('strong',variable.name));
      label.append(text);
      const input = document.createElement('input');
      input.id='studio-input-'+inputIndex;
      input.type = variable.type === 'BOOL' ? 'checkbox' : 'number';
      input.setAttribute('aria-label',variable.name);
      if(input.type === 'checkbox') input.checked = variable.external; else input.value=variable.external;
      input.disabled = inputBound(variable.name,plant);
      input.dataset.bound=String(input.disabled);
      if(input.type==='checkbox'){
        const control=node('i',undefined,'switch-control'),state=node('em',input.checked?'开':'关','switch-state');
        control.append(input,state);label.append(control);
      }else label.append(input);
      input.addEventListener('change', async () => {
        const value = input.type==='checkbox' ? Number(input.checked) : input.value;
        if(input.type==='checkbox'){
          liveInputs.set(variable.name,Number(input.checked));
          const state=input.closest('label')?.querySelector('.switch-state');
          if(state)state.textContent=input.checked?'开':'关';
        }
        const result=await queueLive(4,variable.name+'='+value);
        liveInputs.delete(variable.name);
        if(result?.ok) setDiagnostic(variable.name+' 的现场输入已更改，'+(timer!==null?'将在下一扫描生效；仿真继续运行。':'等待下一次采样。'));
        else if(reply?.state)render();
      }); $(simpleArm&&!mainLabel?'arm-extra-inputs':'inputs').append(label);
    }
    if(practicing()||repairReturn)showPractice(state);
    $('variables').replaceChildren(...state.variables.map(v => {
      const tr = document.createElement('tr'), name = node('td',v.name); name.append(node('small',v.type)); tr.append(name);
      for(const value of [v.external,v.value,v.output]) tr.append(node('td',value === null ? '—' : typeof value==='boolean' ? Number(value).toString() : value.toString(),value === true ? 'true' : ''));
      return tr;
    }));
    $('history').max=Math.max(0,reply.history.length-1); $('history').value=reply.cursor;
    $('history-label').textContent=(reply.cursor+1)+' / '+reply.history.length;
    ['jam','feedback','sensor'].forEach((id,index) => { $(id).checked=liveFaults[id]!==undefined?liveFaults[id]:[plant.jam,plant.feedbackFailure,plant.sensorStuck][index]; });
    $('drive-failure').checked=liveFaults['drive-failure']!==undefined?liveFaults['drive-failure']:plant.driveFailure;
    equipment.render(state,reply.history,reply.cursor);
    if(reply.cursor<reply.history.length-1)tasks.observe(state,reply.history,reply.cursor,true);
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
  const outputIcons={xLamp:'lamp',xPass:'lamp',xAlarm:'lamp',xMotor:'motor',xForward:'motor',xReverse:'motor-reverse',xTimed:'clock',xTimeout:'clock',xPulse:'pulse',xFall:'pulse',xDone:'check',xRun:'check',xFeed:'check',xProcess:'check',xLow:'check',xHigh:'check',xOutside:'check',xExact:'check',xDifferent:'check',xWithin:'check',xPrevious:'check',iCount:'value',iWeight:'value',iDelta:'value',iProduct:'value',iResult:'value'};
  const outputStates={xLamp:['灭','亮'],xPass:['未达标','达标'],xAlarm:['正常','报警'],xMotor:['停','转'],xForward:['停','正转'],xReverse:['停','反转'],xTimed:['未到','到时'],xTimeout:['未超时','超时'],xPulse:['无','有'],xFall:['无','有'],xDone:['未满','已满'],xRun:['停','运行'],xFeed:['停','送料'],xProcess:['停','加工'],xLow:['否','是'],xHigh:['否','是'],xOutside:['否','是'],xExact:['否','是'],xDifferent:['否','是'],xWithin:['否','是'],xPrevious:['关','开']};
  function outputIcon(kind){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('practice-icon');
    svg.innerHTML={lamp:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3Z"/>',motor:'<circle cx="12" cy="12" r="2.5"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3M6.3 6.3l2.1 2.1M15.6 15.6l2.1 2.1M17.7 6.3l-2.1 2.1M8.4 15.6l-2.1 2.1"/>',clock:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',pulse:'<path d="M3 14h4l2-7 4 11 2-4h6"/>',check:'<circle cx="12" cy="12" r="8"/><path d="m8 12 3 3 5-6"/>',value:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 15v-3M12 15V9M16 15v-5"/>'}[kind]||'';
    return svg;
  }
  function showPractice(state){
    const example=ladder.example(),labelMap=example?.labels||{};
    const outputs=state.variables.filter(v=>v.scope==='output');
    $('practice-outputs').replaceChildren(...outputs.map(v=>{
      const kind=outputIcons[v.name],lamp=node('div',undefined,'practice-lamp'+(kind?' has-icon kind-'+kind:''));
      if(kind)lamp.append(outputIcon(kind==='motor-reverse'?'motor':kind));
      lamp.append(node('span',v.name+'  '+Number(v.output)));
      if(labelMap[v.name]){
        const words=typeof v.output==='boolean'?(outputStates[v.name]||['关','开']):null;
        lamp.append(node('small',labelMap[v.name]+(words?' · '+(v.output?words[1]:words[0]):'')));
      }
      lamp.classList.toggle('on',v.output===true);return lamp;
    }));
    const inputs=state.variables.filter(v=>v.scope==='input');
    const steps=PlcPractice.tasks[example?.id];
    const describe=(list,key)=>list.map(v=>{
      const name=labelMap[v.name]||v.name,value=v[key];
      if(typeof value!=='boolean')return name+' '+value;
      if(key==='output'){const words=outputStates[v.name]||['关','开'];return name+' '+(value?words[1]:words[0]);}
      return name+' '+(value?'开':'关');
    });
    let feedback='切换输入后，点“扫描单步”查看结果。';
    if(inputs.some(v=>v.external!==v.value))feedback='输入已改变，等待下一次采样。';
    else if(state.phase==='sample')feedback='已采样。再点“网络单步”执行梯形图。';
    else if(['execute','executed'].includes(state.phase))feedback='正在执行，端子要等刷新后才改变。';
    else if(state.phase==='refresh'){
      if(example?.id==='series'){
        const open=inputs.find(v=>!v.value);
        feedback=open?(labelMap[open.name]||open.name)+'（'+open.name+'）没打开，这条支路不通。打开它，再点“扫描单步”。':'两个常开触点都闭合，灯亮了。关掉任意一个再扫描，灯还会亮吗？';
      }else{
        feedback='当前结果：'+(describe(inputs,'value').join('、')||'无输入')+' → '+(describe(outputs,'output').join('、')||'无输出')+'。';
      }
      if(steps&&practiceStep>=steps.length)feedback='本课完成！'+feedback+' 可以点“下一课”，或点“复位”重练。';
    }
    if($('practice-feedback').textContent!==feedback)$('practice-feedback').textContent=feedback;
  }
  function drawWaves() {
    const pto=reply.state.plant.kind==='stepper'&&reply.state.variables.some(v=>v.scope==='output'&&v.name.toLowerCase()==='xptostart');
    const svg=$('waves'), ns='http://www.w3.org/2000/svg', frames=reply.history.slice(0,reply.cursor+1).slice(pto?-160:-60);
    const signals=reply.state.variables.filter(v => v.type==='BOOL' && v.scope!=='pin').slice(0,6);
    svg.replaceChildren();
    const add=(tag,attrs,text) => { const e=document.createElementNS(ns,tag); for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value); if(text!==undefined)e.textContent=text; svg.append(e); };
    svg.setAttribute('aria-label',pto?'脉冲频率和模拟编码器计数随时间变化':'最近快照的布尔信号波形');
    if(pto){
      for(const [key,label,top] of [['ptoHz','脉冲频率 Hz',16],['hsc','高速计数 HSC',126]]){
        const values=frames.map(f=>f.plant[key]??0),lo=Math.min(0,...values),hi=Math.max(0,...values);
        const y=v=>top+80-80*(v-lo)/Math.max(1,hi-lo);
        add('text',{x:0,y:top+12},label);add('text',{x:0,y:top+41},String(values.at(-1)??0));
        add('text',{x:163,y:top+6,'text-anchor':'end'},String(hi));add('text',{x:163,y:top+83,'text-anchor':'end'},String(lo));
        add('line',{x1:175,x2:625,y1:y(0),y2:y(0)});
        const d=frames.map((f,i)=>(i?'L':'M')+(175+450*(f.time-frames[0].time)/Math.max(1,frames.at(-1).time-frames[0].time))+' '+y(values[i])).join(' ');
        if(d)add('path',{d,'data-series':key});
      }
    }else signals.forEach((signal,index) => {
      const y=25+index*31; add('text',{x:0,y:y+4},signal.name); add('line',{x1:170,x2:630,y1:y+10,y2:y+10});
      let d=''; frames.forEach((frame,i) => { const x=175+(frame.time-frames[0].time)/Math.max(1,frames.at(-1).time-frames[0].time)*450, value=frame.variables.find(v=>v.name===signal.name)?.value, level=y+(value ? -5 : 10); d+=(i ? 'H'+x+'V'+level : 'M'+x+' '+level); }); add('path',{d});
    });
    add('text',{x:175,y:232},(frames[0]?.time||0)+' ms'); add('text',{x:630,y:232,'text-anchor':'end'},(frames.at(-1)?.time||0)+' ms');
  }
  function loadPathProgress(){try{const data=JSON.parse(localStorage.getItem('plc-studio-path-v1')||'{}');if(data&&typeof data==='object'&&!Array.isArray(data)&&data.completed&&typeof data.completed==='object'&&!Array.isArray(data.completed))return{completed:data.completed};}catch{}return{completed:{}};}
  function savePathProgress(){try{localStorage.setItem('plc-studio-path-v1',JSON.stringify(pathProgress));}catch{}}
  let motionResult=PlcMotionProgress.read();
  const motionFrame=$('interpolation-dialog').querySelector('iframe');
  window.addEventListener('motion-assessed',event=>{
    motionResult=event.detail;
    renderPath();
  });
  window.addEventListener('storage',event=>{
    if(event.key===PlcMotionProgress.key||event.key===null){motionResult=PlcMotionProgress.read();renderPath();}
  });
  function isUnitDone(unit){
    if(unit.kind==='lab')return motionResult?.best===100;
    return Boolean(pathProgress.completed[unit.id])||(unit.kind==='lesson'&&tasks.isComplete(unit.lesson));
  }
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
        button.disabled=disabled||(unit.kind!=='lab'&&!Object.hasOwn(lessons,unit.lesson));
        const mark=node('span',complete?'✓':'○','path-mark');mark.setAttribute('aria-hidden','true');
        const label=unit.kind==='lab'?(motionResult?'最高 '+motionResult.best+' 分':'综合实训'):unit.kind==='exercise'?'自动验收':'观察实验';
        const text=node('span',undefined,'path-unit-text');text.append(node('b',unit.title),node('small',label+' · '+unit.brief));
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
    showRepair(exercise);
    exTitle.textContent=exercise.title;exSummary.textContent=exercise.summary;
    exGoals.replaceChildren(...exercise.objectives.map(text=>node('li',text)));
    caseItems=exercise.tests.map(test=>{
      const li=node('li');
      const spans=test.steps.filter(step=>step.everyScan).map(step=>step.scans+' 拍');
      li.dataset.title=test.name+(spans.length?'（逐拍检查 '+spans.join('、')+'）':'');
      li.append(node('b','○ '+li.dataset.title));
      return li;
    });
    exCases.replaceChildren(...caseItems);
    const hints=exercise.hints||[];hintIndex=0;hintList.hidden=true;hintList.replaceChildren();hintButton.textContent='查看提示（共 '+hints.length+' 条）';hintButton.hidden=!hints.length;
    gradeResult.className='grade-result';gradeResult.replaceChildren(node('p','尚未验收。','hint'));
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
      li.replaceChildren(node('b',(entry.ok?'✓ ':'✗ ')+li.dataset.title));
      if(entry.error)li.append(node('p',entry.error,'grade-detail'));
      for(const check of (entry.checks||[]).filter(item=>!item.ok))li.append(node('p',check.text,'grade-detail'));
    });
  }
  async function rawCommand(operation,payload=''){
    const data=await new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});worker.postMessage({id,version,operation,payload});});
    return data.result;
  }
  async function runGrade(fromDiagram=false){
    if(pathUnavailable())return;
    const key=$('lesson').value,lesson=lessons[key],exercise=lesson?.exercise;
    if(!exercise)return;
    let submission=source.value;
    if(fromDiagram){
      try{submission=PlcLadder.generate(ladder.document()).source;}
      catch(error){
        for(const li of caseItems){li.className='';li.replaceChildren(node('b','○ '+li.dataset.title));}
        renderGrade({error:'梯形图无法生成 ST：'+error.message});
        return;
      }
    }
    pause();grading=true;controls();
    gradeResult.className='grade-result';gradeResult.replaceChildren(node('p','正在用 Rust 内核运行 '+exercise.tests.length+' 个验收场景…','grade-summary'));
    caseItems.forEach((li,index)=>{li.className='';li.replaceChildren(node('b','… '+exercise.tests[index].name));});
    let result;
    try{result=await PlcGrader.grade(exercise,submission,rawCommand);}
    catch(error){result={ok:false,error:'验收执行失败：'+error.message,compileError:null,cases:[]};}
    renderGrade(result);
    if(fromDiagram)gradeResult.prepend(node('b','本次验收对象 · 梯形图'));
    const unit=PlcCurriculum.unitForLesson(key);
    if(result.ok&&unit){pathProgress.completed[unit.id]={at:new Date().toISOString(),cases:result.cases.length};savePathProgress();}
    grading=false;controls();
    await compileSource();
    if(result.ok&&fromDiagram&&compiledVersion===version)setDiagnostic('梯形图验收通过。已恢复编辑区，可继续单步观察。');
    else if(result.ok&&!fromDiagram)setDiagnostic('自动验收通过：'+result.cases.length+' 个场景全部符合预期。当前程序已重新编译，可继续单步观察。');
    renderPath();
  }
  async function selectUnit(unitId){
    if(pathUnavailable())return;
    const unit=PlcCurriculum.units.find(item=>item.id===unitId);
    if(unit?.kind==='lab'){
      motionFrame.dataset.practice='1';
      $('open-interpolation').click();
      motionFrame.contentWindow?.openMotionPractice?.();
      return;
    }
    if(!unit||!Object.hasOwn(lessons,unit.lesson))return;
    if(unit.id===currentUnitId&&unit.lesson===$('lesson').value)return;
    await loadLesson(unit.lesson);
  }
  async function loadLesson(key, saved, restoring=false) {
    pause(); if(busy||grading)return;
    await clearRepairView(!restoring);
    if(practicing())practiceView(false);
    editorView(false);
    const previousKey=$('lesson').value,previousLesson=lessons[previousKey];
    if(previousLesson?.exercise&&previousKey!==key)exerciseDrafts[previousKey]=source.value;
    const lesson=lessons[key]; $('lesson').value=key; $('guide').textContent=lesson.guide; $('chapter').href='../../'+lesson.chapter+'/';liveInputs.clear();liveFaults={};
    tasks.lesson(key);
    const unit=PlcCurriculum.unitForLesson(key);currentUnitId=unit?unit.id:null;
    updateExercise(key);
    applyTiming(saved?.timing??lesson.timing??timingSettings());
    equipment.apply(saved?.equipment??lesson.settings);
    $('travel').value=saved?.travel??lesson.settings?.travel??1000;
    if(!saved&&lesson.plant==='line'){ $('on-delay').value=20; $('off-delay').value=30; }
    if(saved){
      $('on-delay').value=saved.onDelay;
      $('off-delay').value=saved.offDelay;
    }
    if (!lesson.source) { const result=await fetch('../examples/ladder/FB_QualifiedBatch.st'); if(!result.ok)throw new Error('教材源码加载失败'); lesson.source=await result.text(); }
    source.value=saved?.source ?? (lesson.exercise&&exerciseDrafts[key]!==undefined?exerciseDrafts[key]:lesson.source);
    $('plant').value=saved?.plant??lesson.plant;
    if(key==='ladder'&&!saved){ladder.restore(PlcLadderLessons.list[0].document);practiceView(true);}
    dirty();if(!restoring)await compileSource();renderPath();
    if(practicing()&&ladder.bound())await command(3);
  }
  $('compile').onclick=()=>ladderFocus?ladder.compile():compileSource();
  $('source-location').tabIndex=0;
  $('source-location').setAttribute('role','button');
  $('source-location').title='跳转到当前指令';
  $('source-location').onclick=()=>{if(reply?.state?.line)selectLine(reply.state.line);};
  $('source-location').onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();$('source-location').click();}};
  function toggleComment(){
    if(source.readOnly)return;
    const text=source.value, a=source.selectionStart, b=source.selectionEnd;
    const start=text.slice(0,a).lastIndexOf('\n')+1;
    const next=text.indexOf('\n',b>a?b-1:b);
    const end=next<0?text.length:next;
    const lines=text.slice(start,end).split('\n');
    const nonempty=lines.filter(line=>line.trim());
    const uncomment=nonempty.length>0&&nonempty.every(line=>line.trimStart().startsWith('//'));
    const updated=lines.map(line=>{
      if(lines.length>1&&!line.trim())return line;
      return uncomment?line.replace(/^(\s*)\/\/ ?/,'$1'):line.replace(/^(\s*)/,'$1// ');
    }).join('\n');
    source.setRangeText(updated,start,end,'select');
    if(a===b){
      const pos=Math.max(start,Math.min(start+updated.length,a+updated.length-(end-start)));
      source.setSelectionRange(pos,pos);
    }
    source.focus();source.dispatchEvent(new Event('input',{bubbles:true}));
  }
  $('toggle-comment').onclick=toggleComment;
  source.addEventListener('input',dirty);
  source.addEventListener('keydown',event => {
    if(fileBusy||projectBusy)return;
    if((event.ctrlKey||event.metaKey)&&event.key==='/'){event.preventDefault();toggleComment();return;}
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
  pathReset.onclick=()=>{
    if(pathUnavailable())return;
    pathProgress={completed:{}};savePathProgress();tasks.clear();
    motionResult=null;
    const saved=PlcMotionProgress.save(null);
    motionFrame.contentWindow?.resetMotionProgress?.();
    renderPath();
    setDiagnostic(saved?'已重置学习路径、观察任务和运动实训成绩。':'运动实训本地记录清除失败。',!saved);
  };
  function applyTheme(theme){
    const value=theme==='dark'?'dark':'light';
    document.documentElement.dataset.theme=value;
    try{localStorage.setItem('plc-studio-theme',value);}catch{}
    $('theme').setAttribute('aria-pressed',String(value==='dark'));
    $('theme').title=value==='dark'?'切换到浅色主题':'切换到深色主题';
  }
  applyTheme(document.documentElement.dataset.theme==='dark'?'dark':'light');
  $('theme').onclick=()=>applyTheme(document.documentElement.dataset.theme==='light'?'dark':'light');
  function project() {return {format:'plc-studio',version:1,practice:practicing(),lesson:$('lesson').value,source:source.value,ladder:ladder.document(),plant:$('plant').value,onDelay:Number($('on-delay').value),offDelay:Number($('off-delay').value),travel:Number($('travel').value),timing:readTiming(),equipment:equipment.read()};}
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
  PlcLibrary.mount({node,project,importProject,download,doneSet,motion:()=>motionResult,
    pause:()=>{pause();controls();},unavailable:pathUnavailable});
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
  async function importProject(data,afterValidation) {
    if(projectBusy)throw new Error('工程正在载入，请稍候');
    pause();projectBusy=true;controls();
    try{
      data=await data;
      if(data?.format!=='plc-studio'||data.version!==1||!Object.hasOwn(lessons,data.lesson)||typeof data.source!=='string'||data.source.length>262144||!Object.hasOwn(PlcEquipment.names,data.plant)||![data.onDelay,data.offDelay,data.travel].every(Number.isInteger)||data.onDelay<0||data.onDelay>10000||data.offDelay<0||data.offDelay>10000||data.travel<1||data.travel>60000)throw new Error('工程格式或参数不受支持');
      const timing=timingSettings(data.timing);
      const equipmentData=PlcEquipment.normalized(data.equipment);
      if(data.ladder)PlcLadder.generate(data.ladder,{draft:true});
      afterValidation?.();
      await loadLesson(data.lesson,{...data,timing,equipment:equipmentData});
      if(data.ladder){ladder.restore(data.ladder);ladder.bind(source.value,compiledVersion===version);}
      if(data.lesson==='ladder'&&data.practice===true&&data.plant==='none'&&ladder.bound()){
        practiceView(true);
      }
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
    if(reply.state.plant.kind==='stepper')deviceFields.push(['ptoHz','pto_frequency_hz'],['ptoForward','pto_forward'],['ptoSent','pto_sent'],['ptoTarget','pto_target'],['ptoBusy','pto_busy'],['ptoDone','pto_done'],['ptoError','pto_error'],['hsc','hsc_count'],['hscOverflow','hsc_overflow']);
    if(reply.state.plant.kind==='line')deviceFields.push(['sorted','sorted_total'],['stopped','belt_stopped'],['pushCommand','push_command']);
    const units=reply.state.plant.kind==='servo'?'0_1mm':'0_1deg';
    const axisFields=reply.state.plant.kind==='arm'?6:['servo','stepper'].includes(reply.state.plant.kind)?1:0;
    return ['time_ms,scan,phase,scan_start_ms,interval_ms,planned_ms,elapsed_us,completed_scans,overruns,peak_us,worst_late_us,last_overrun_scan,'+[...fields.map(f=>f.name),...deviceFields.map(f=>f[1]),...Array.from({length:axisFields},(_,i)=>'axis'+(i+1)+'_position_'+units)].join(','),...reply.history.slice(0,reply.cursor+1).map(s=>[s.time,s.scan,s.phase,s.task.start,s.task.interval,s.task.planned,s.task.elapsedUs,s.task.completed,s.task.overruns,s.task.peakUs,s.task.worstLateUs,s.task.lastOverrun,...fields.map(f=>Number(s.variables[f.index][f.key])),...deviceFields.map(([key])=>s.plant[key]==null?'':Number(s.plant[key])),...s.plant.axes.slice(0,axisFields).map(a=>a.position)].join(','))].join('\n');
  }
  $('csv').onclick=()=>download('plc-trace.csv',csv(),'text/csv;charset=utf-8');
  $('report').onclick=()=>{try{return download('plc-experiment.json',JSON.stringify({format:'plc-studio-report',version:1,project:project(),scope:'最近最多 256 个状态；不是完整运行日志',final:reply.state,overrun:reply.overrun,trace:reply.history.slice(0,reply.cursor+1)},null,2));}catch(error){setDiagnostic(error.message,true);}};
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
    await loadLesson('ladder');
    renderPath();
  })().catch(e=>setDiagnostic(e.message,true));
})();
