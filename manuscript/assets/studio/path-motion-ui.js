const motionPanel = (() => {
  const el = name => document.getElementById(name+'-motion');
  const source = document.getElementById('motion-source');
  const status = document.getElementById('motion-state');
  const jam = document.getElementById('jam');
  const training = document.getElementById('training');
  const limit = document.getElementById('hard-limit');
  const homeState = document.getElementById('home-state');
  let estop = false;
  const feedbackText = document.getElementById('feedback');
  const marker = document.getElementById('feedback-marker');
  const manual = document.querySelectorAll('#result input,#result button');
  let wasm, active, scan, timer, state, scans;
  const gradeStatus = document.getElementById('grade-status');
  const results = document.getElementById('grade-results');
  const drafts = {};
  let draft = '示例稿', grader, deadline;
  let history = PlcMotionProgress.read(), report, unsaved = false;
  const missed = () => history?.last.checks.filter(c=>!c.pass).map(c=>c.name) || [];
  function renderHistory() {
    const names = missed();
    document.getElementById('motion-history').textContent = history ?
      '练习稿 · 全量评分 '+history.attempts+' 次 · 最近 '+history.score+' 分 · 最高 '+history.best+' 分'+
      (names.length?' · 待复练：'+names.join('、'):' · 已全部通过')+(unsaved?' · 本机保存失败，仅本页有效':'') : '练习稿暂无全量成绩';
  }
  function controls() {
    const ready = !!scan && !timer;
    training.disabled = !!scan;
    el('draft').disabled = !!scan || !drafts.ready;
    el('grade').disabled = !wasm || !!grader;
    el('retry').disabled = !wasm || !!grader || draft!=='练习稿' || !missed().length;
    el('print').disabled = el('export').disabled = !!grader || !report;
    const blocked = training.checked && (estop || !!limit.value);
    el('compile').disabled = !wasm || !active || !!timer || (training.checked && !!scan);
    el('estop').disabled = limit.disabled = !scan;
    const idle = ready && !state.busy && !state.done && !state.aborted && !state.error && !state.homing && !state.feedback.fault;
    el('home').disabled = !idle || state.homed || blocked;
    el('trigger').disabled = !idle || !state.homed || blocked;
    el('step').disabled = !ready;
    el('play').disabled = !ready || !running();
    el('pause').disabled = !timer;
    el('abort').disabled = !scan || !(state.busy || state.homing);
    el('reset').disabled = !scan || jam.value!=='none' || blocked;
    el('exit').disabled = !scan;
  }
  jam.onchange = controls;
  el('home').onclick = () => cycle({home:true});
  el('estop').onclick = () => {
    estop = !estop;
    el('estop').setAttribute('aria-pressed',String(estop));
    el('estop').textContent = estop ? '解除模拟急停' : '模拟急停';
    if (estop) cycle();
    else controls();
  };
  limit.onchange = () => { if (limit.value) cycle(); else controls(); };
  function running() {
    return !state.error && !state.aborted && !state.verified && (state.homing || state.busy || state.done);
  }
  function drawFeedback(f) {
    const [x,y] = active.xy(f);
    const [cx,cy] = active.xy(state.point);
    const box = document.getElementById('encoder');
    box.setAttribute('x',x-8);
    box.setAttribute('y',y-8);
    const link = document.getElementById('deviation');
    for (const [key,value] of Object.entries({x1:x,y1:y,x2:cx,y2:cy})) link.setAttribute(key,value);
    marker.setAttribute('visibility','visible');
    const pair = (a,b) => '('+a.toFixed(3)+', '+b.toFixed(3)+') mm';
    const diagnosis = f.fault || (state.homing ? '回零中' : !state.homed ? '待回零' : state.verified ? '双轴已确认到位' : state.aborted ? '已中止' :
      state.done ? '等待反馈稳定' : state.busy ? '跟随中' : '待启动');
    feedbackText.textContent = diagnosis+' · 模拟位置 '+pair(f.x,f.y)+'\n跟随误差 (X, Y) '+pair(f.dx,f.dy)+
      ' · 连续超限 '+f.overX+' / '+f.overY+' 拍 · 稳定 '+f.stable+' 拍 · 等待 '+f.waiting+' 拍';
    if (training.checked) {
      homeState.textContent = 'xHomed='+Number(state.homed)+' · X 原点='+Number(f.x===0)+' · Y 原点='+Number(f.y===0);
      if (!state.homed && !f.fault) feedbackText.textContent = diagnosis+' · 模拟位置 '+pair(f.x,f.y);
    }
  }
  function pause() {
    clearInterval(timer);
    timer = null;
    controls();
  }
  function release(message) {
    pause();
    scan = null;
    marker.setAttribute('visibility','hidden');
    feedbackText.textContent = '';
    homeState.textContent = '';
    manual.forEach(node => node.disabled=false);
    if (active) active.show(0);
    status.textContent = message;
    controls();
  }
  function cycle(inputs) {
    try {
      state = scan({...inputs,jam:jam.value,estop,limit:limit.value});
      scans++;
      active.show(state.tick);
      drawFeedback(state.feedback);
      status.textContent = '扫描 ' + scans + ' · iTick=' + state.tick +
        ' · xBusy=' + Number(state.busy) + ' · xDone=' + Number(state.done) +
        ' · xAborted=' + Number(state.aborted) + ' · xError=' + Number(state.error) +
        ' · xVerified=' + Number(state.verified);
      if (!running()) pause();
      controls();
    } catch (err) { release(err.message); }
  }
  el('compile').onclick = () => {
    try {
      scan = createPathMotion(wasm,source.value,active.plan,active.period,training.checked);
      manual.forEach(node => node.disabled=true);
      scans = 0;
      cycle({reset:true});
    } catch (err) { release(err.message); }
  };
  el('trigger').onclick = () => cycle({start:true});
  el('step').onclick = () => cycle();
  el('play').onclick = () => {
    timer = setInterval(()=>cycle(),10);
    controls();
  };
  el('pause').onclick = pause;
  el('abort').onclick = () => { pause(); cycle({abort:true}); };
  el('reset').onclick = () => { pause(); cycle({reset:true}); };
  el('exit').onclick = () => release('已返回手动回看。');
  function finishGrade(message) {
    clearTimeout(deadline);
    grader?.terminate();
    grader = null;
    gradeStatus.textContent = draft+' · '+message;
    controls();
  }
  function invalidateGrade() {
    report = null;
    results.replaceChildren();
    finishGrade('当前源码尚未评分');
  }
  source.oninput = () => {
    invalidateGrade();
    release('源码已修改，请重新编译。');
  };
  el('draft').onclick = () => {
    drafts[draft] = source.value;
    el('draft').textContent = '切换到'+draft;
    draft = draft==='示例稿' ? '练习稿' : '示例稿';
    source.value = drafts[draft];
    document.getElementById('motion-editor').open = true;
    invalidateGrade();
    if (draft==='练习稿' && history?.last.source===source.value) {
      report = history.last;
      showReport(report);
    }
    status.textContent = '已切换源码，请重新编译后试跑。';
  };
  function showReport(data) {
    results.replaceChildren();
    for (const check of data.checks) {
      const item = document.createElement('li');
      const verdict = data.mode==='retry' ? (check.pass?'通过':'未通过') : (check.pass?'通过 +10':'未通过 +0');
      item.textContent = verdict+' · '+check.name+' · 第 '+check.count+' 次扫描 · '+check.detail;
      results.append(item);
    }
    const summary = data.passed+' / '+data.checks.length+' 项通过';
    finishGrade(data.mode==='retry' ? '错题复练 · '+summary+' · 请全量评分确认成绩' :
      data.score+' / 100 分 · '+summary+(data.score===100 && data.draft==='练习稿'?' · 实训完成':''));
  }
  el('grade').onclick = () => grade(null);
  el('retry').onclick = () => grade(missed());
  function grade(selected) {
    report = null;
    results.replaceChildren();
    gradeStatus.textContent = draft+' · 正在运行 '+(selected?.length || 10)+' 个场景…';
    try {
      const worker = new Worker('motion-grade.js');
      grader = worker;
      controls();
      deadline = setTimeout(()=>finishGrade('评分超时，请检查程序后重试。'),20000);
      worker.onerror = () => { if (grader===worker) finishGrade('评分线程加载失败，请重试。'); };
      worker.onmessage = ({data}) => {
        if (grader!==worker) return;
        if (data.error) return finishGrade('无法评分 · '+data.error);
        const passed = data.checks.filter(c=>c.pass).length;
        report = {format:'plc-motion-report',version:1,at:new Date().toISOString(),draft,
          mode:selected?'retry':'full',source:source.value,periodMs:10,feedMmPerSec:50,
          accelerationMmPerSec2:100,passed,score:selected?null:passed*10,checks:data.checks};
        if (draft==='练习稿' && !selected) {
          history = PlcMotionProgress.record(history,report);
          unsaved = !PlcMotionProgress.save(history);
          renderHistory();
          if (parent!==window) parent.dispatchEvent(new CustomEvent('motion-assessed',{detail:history}));
        }
        showReport(report);
      };
      worker.postMessage({wasm,source:source.value,selected});
    } catch (err) { finishGrade(err.message); }
  }
  el('print').onclick = () => previewMotionReport(report);
  el('export').onclick = async () => {
    const text = JSON.stringify(report,null,2);
    try {
      if (window.PlcPlatform?.desktop) {
        await PlcPlatform.save('plc-experiment.json',text);
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text],{type:'application/json'}));
        a.download = 'plc-motion-report.json';
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),1000);
      }
    } catch (err) { gradeStatus.textContent = '导出失败 · '+err; }
  };
  window.resetMotionProgress = () => {
    history = null;
    renderHistory();
    invalidateGrade();
  };
  window.openMotionPractice = () => {
    if (!drafts.ready) return;
    if (window.frameElement) delete window.frameElement.dataset.practice;
    if (!scan && draft!=='练习稿') el('draft').click();
    if (scan && draft!=='练习稿') gradeStatus.textContent='示例稿正在接管，请先返回手动再切换练习稿。';
    document.getElementById('motion-editor').open = true;
    document.getElementById('assessment').scrollIntoView();
  };
  window.addEventListener('storage',event=>{
    if (event.key!==PlcMotionProgress.key && event.key!==null) return;
    history = PlcMotionProgress.read();
    if (!history) return window.resetMotionProgress();
    unsaved = false;
    renderHistory();
    controls();
  });
  async function load() {
    const [example,binary] = await Promise.all([fetch('../examples/PathMotion.st'),fetch('plc_lesson.wasm')]);
    if (!example.ok || !binary.ok) throw Error('无法读取 ST 示例或 WASM');
    source.value = await example.text();
    wasm = await WebAssembly.compile(await binary.arrayBuffer());
    source.disabled = false;
    status.textContent = '手动回看 · ST 模式要求周期 10 ms，最多 32767 拍。';
    controls();
    const practice = await fetch('../examples/PathMotionPractice.st');
    if (!practice.ok) throw Error('无法读取练习稿');
    drafts['练习稿'] = history?.source ?? await practice.text();
    drafts.ready = true;
    renderHistory();
    controls();
    if (window.frameElement?.dataset.practice) window.openMotionPractice();
  }
  load().catch(err => {
    if (wasm) gradeStatus.textContent = '练习稿加载失败 · '+err.message;
    else status.textContent = 'ST 加载失败 · '+err.message;
  });
  return {
    clear() {
      active = null;
      if (wasm) release('轨迹已变更，请重新规划并编译。');
    },
    bind(plan,period,show,xy) {
      active = {plan,period,show,xy};
      if (wasm) status.textContent = '手动回看 · ST 模式要求周期 10 ms，最多 32767 拍。';
      controls();
    }
  };
})();
