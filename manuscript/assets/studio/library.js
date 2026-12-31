// Named copies are separate from the automatic recovery project.
const PlcLibrary = (() => {
  const key = 'plc-studio-library-v1';
  function read() {
    const raw = localStorage.getItem(key);
    if (raw===null) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list) || !list.every(item=>typeof item?.name==='string' &&
        typeof item.at==='string' && item.data?.format==='plc-studio' &&
        (item.history===undefined || (Array.isArray(item.history) && item.history.every(v=>
          typeof v?.at==='string' && v.data?.format==='plc-studio'))))) {
      throw new Error('工程库格式异常，未覆盖原有数据。');
    }
    return list;
  }
  function revise(list,name,data) {
    const old=list.find(entry=>entry.name===name);
    const history=old ? [{at:old.at,data:old.data},...(old.history||[])].slice(0,10) : [];
    return [{name,at:new Date().toISOString(),data,history},...list.filter(entry=>entry.name!==name)];
  }
  function mount({node,project,importProject,download,doneSet,motion,pause,unavailable}) {
    const $ = id=>document.getElementById(id);
    const dialog = $('library'), name = $('snapshot-name');
    const message = text=>{$('library-status').textContent=text;};
    function button(text,action) {
      const el=node('button',text);
      el.onclick=async()=>{
        try { await action(); } catch(error) { message(error.message); }
      };
      return el;
    }
    function write(list) {
      try { localStorage.setItem(key,JSON.stringify(list)); }
      catch { throw new Error('本机存储不可用或空间不足，操作未保存。请导出工程备份。'); }
      renderProjects();
    }
    function historyPanel(item) {
      const panel=node('details',undefined,'version-list');
      panel.append(node('summary','历史版本（'+item.history.length+'）'));
      for (const [index,version] of item.history.entries()) {
        const line=node('div'), date=new Date(version.at).toLocaleString();
        line.append(node('span','前 '+(index+1)+' 版 · '+date),button('回滚',async()=>{
          if (unavailable() || !confirm('回滚「'+item.name+'」到 '+date+'？当前已保存版本将进入历史，工作台未保存的修改会丢失。')) return;
          const list=read();
          if (!list.some(entry=>entry.name===item.name && entry.at===item.at)) {
            renderProjects();
            return message('工程已变更，请重新选择历史版本。');
          }
          await importProject(version.data,()=>write(revise(list,item.name,version.data)));
          dialog.close();
          $('storage').textContent='已回滚「'+item.name+'」到 '+date+'。';
        }));
        panel.append(line);
      }
      return panel;
    }
    function renderProjects() {
      const box=$('snapshots');
      box.replaceChildren();
      try {
        const list=read();
        if (!list.length) box.textContent='还没有保存的工程。';
        for (const item of list) {
          const row=node('div',undefined,'library-row'), label=node('span',item.name);
          label.append(node('small',new Date(item.at).toLocaleString()));
          row.append(label,button('载入',async()=>{
            if (unavailable() || !confirm('载入「'+item.name+'」会替换当前工作台内容，未保存的修改将丢失。继续吗？')) return;
            await importProject(item.data);
            dialog.close();
            $('storage').textContent='已载入「'+item.name+'」，仿真从初始状态开始。';
          }),button('删除',()=>{
            if (!confirm('确定删除本机工程「'+item.name+'」及全部历史版本吗？')) return;
            write(read().filter(entry=>entry.name!==item.name || entry.at!==item.at));
            message('已删除「'+item.name+'」。');
          }));
          box.append(row);
          if (item.history?.length) box.append(historyPanel(item));
        }
      } catch(error) { message('无法读取本机工程库。'+error.message); }
    }
    $('snapshot-form').onsubmit=event=>{
      event.preventDefault();
      if (unavailable()) return;
      const title=name.value.trim();
      if (!title) return message('请输入工程名称。');
      try {
        const list=read();
        if (list.some(item=>item.name===title) && !confirm('保存「'+title+'」的新版本？保留最近 10 个旧版本。')) return;
        write(revise(list,title,project()));
        name.value='';
        message('已保存「'+title+'」。');
      } catch(error) { message(error.message); }
    };
    function stats() {
      const done=doneSet(), result=motion();
      return {format:'plc-learning-progress',version:1,at:new Date().toISOString(),
        ...PlcCurriculum.summarize(done),
        units:PlcCurriculum.units.map(({id,title,level,kind})=>({id,title,level,kind,done:done.has(id)})),
        motion:result ? {score:result.score,best:result.best,attempts:result.attempts,at:result.last.at,
          trend:PlcMotionProgress.trend(result),missed:result.last.checks.filter(c=>!c.pass).map(c=>c.name)} : null};
    }
    function renderStats() {
      const {levels,motion:result}=stats();
      $('level-summary').replaceChildren(...levels.map(level=>{
        const block=node('div',level.title+' · '+level.done+' / '+level.total), bar=node('progress');
        bar.setAttribute('aria-label',level.title);
        bar.max=level.total; bar.value=level.done;
        block.append(bar);
        return block;
      }));
      const best=PlcMotionProgress.bestReport(motion());
      $('print-best').disabled=$('export-best').disabled=!best;
      renderTrend(result);
      $('motion-summary').textContent=result ? '运动实训 · 最近 '+result.score+' 分，最高 '+result.best+
        ' 分，共 '+result.attempts+' 次全量评分。'+(result.missed.length?'上次未通过：'+result.missed.join('、')+'。':'')+
        (best?'':'旧记录缺少最高分源码。') : '运动实训 · 尚无练习稿全量成绩。';
    }
    function renderTrend(result) {
      const box=$('score-trend'), points=result?.trend||[];
      box.replaceChildren();
      if (!points.length) return;
      const chart=node('div',undefined,'score-bars');
      const table=node('details');
      table.append(node('summary','最近 '+points.length+' 次全量评分 · 查看明细'));
      points.forEach(({score,at},i)=>{
        const label='第 '+(result.attempts-points.length+i+1)+' 次 · '+new Date(at).toLocaleString()+' · '+score+' 分';
        const bar=node('div');
        bar.title=label;
        const fill=node('i');
        fill.style.height=score+'%';
        bar.append(fill,node('small',String(score)));
        chart.append(bar);
        table.append(node('div',label));
      });
      chart.setAttribute('aria-hidden','true');
      box.append(chart,table);
    }
    async function saveReport(filename,report) {
      if (!report || unavailable()) return;
      message('');
      if (await download(filename,JSON.stringify(report,null,2))) message('已导出 '+filename);
      else message('未保存报告。');
    }
    $('export-progress').onclick=()=>saveReport('plc-progress.json',stats());
    $('export-best').onclick=()=>saveReport('plc-motion-best.json',PlcMotionProgress.bestReport(motion()));
    $('print-best').onclick=()=>previewMotionReport(PlcMotionProgress.bestReport(motion()));
    $('open-library').onclick=()=>{
      if (unavailable()) return;
      pause(); message(''); renderStats(); renderProjects(); dialog.showModal();
    };
    $('close-library').onclick=()=>dialog.close();
    window.addEventListener('storage',event=>{
      if (!dialog.open) return;
      if (event.key===key || event.key===null) renderProjects();
      renderStats();
    });
    window.addEventListener('motion-assessed',()=>{if (dialog.open) renderStats();});
  }
  return {mount,revise};
})();
if (typeof module!=='undefined') module.exports=PlcLibrary;
