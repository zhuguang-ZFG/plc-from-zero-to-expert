// Render in the host document so printing is not clipped to the lab iframe.
function previewMotionReport(report) {
  if (!report) return;
  const host=window.frameElement?.closest('#interpolation-dialog') ? parent : window;
  const doc=host.document;
  function element(tag,text) {
    const el=doc.createElement(tag);
    if (text!==undefined) el.textContent=text;
    return el;
  }
  const dialog=element('dialog');
  dialog.id='motion-preview';
  dialog.setAttribute('aria-label','运动控制实训报告预览');
  const actions=element('div'), include=element('input'), label=element('label');
  actions.className='library-row';
  include.type='checkbox';
  label.append(include,' 附上 ST 源码');
  const print=element('button','打印 / 保存 PDF'), close=element('button','关闭预览');
  print.className='primary';
  print.onclick=()=>host.print();
  close.onclick=()=>dialog.close();
  actions.append(label,print,close);
  const sheet=element('article');
  const mode=report.mode==='retry'?'错题复练（不计分）':'全量评分 · '+report.score+' / 100 分';
  sheet.append(element('h1','运动控制综合实训报告'),
    element('h2',report.draft+' · '+mode+' · 通过 '+report.passed+' / '+report.checks.length+' 项'),
    element('p','评分时间　'+new Date(report.at).toLocaleString()),
    element('p','扫描周期 '+report.periodMs+' ms　进给速度 '+report.feedMmPerSec+' mm/s　加速度 '+report.accelerationMmPerSec2+' mm/s²'));
  const list=element('ol');
  for (const check of report.checks) {
    const item=element('li');
    item.append(element('b',(check.pass?'通过':'未通过')+' · '+check.name),
      element('div','第 '+check.count+' 次扫描 · '+check.detail));
    list.append(item);
  }
  sheet.append(list,element('p','PLC Studio · 离线仿真结果，仅覆盖所列场景。'));
  const code=element('pre');
  include.onchange=()=>{
    if (include.checked) {
      code.textContent=report.source;
      sheet.append(code);
    } else code.remove();
  };
  dialog.append(actions,sheet);
  doc.body.append(dialog);
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
}
