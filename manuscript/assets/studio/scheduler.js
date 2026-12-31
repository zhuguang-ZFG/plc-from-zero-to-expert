'use strict';
const $=id=>document.getElementById(id);
const colors=['#1f5fd6','#08795c','#aa510b','#8150af'];
const examples=[
  'PROGRAM Fast\nVAR_OUTPUT Count : INT; END_VAR\nCount := Count + 1;\nEND_PROGRAM',
  'PROGRAM Slow\nVAR_INPUT Count : INT; END_VAR\nVAR_OUTPUT Seen, Total : INT; END_VAR\nVAR Cached : INT; END_VAR\nCached := Count;\nTotal := Total + Cached;\nSeen := Count;\nEND_PROGRAM',
  'PROGRAM Monitor\nVAR_INPUT Seen : INT; END_VAR\nVAR_OUTPUT Alarm : BOOL; END_VAR\nAlarm := Seen > 3;\nEND_PROGRAM',
  'PROGRAM Log\nVAR_INPUT Total : INT; END_VAR\nVAR_OUTPUT Last : INT; END_VAR\nLast := Total;\nEND_PROGRAM'
];
const presets={normal:[20,2,3000,0],late:[10,2,3000,0],watchdog:[20,2,3000,8],equal:[20,1,3000,0]};
const labels={release:'周期到达',start:'采样并执行',preempt:'被抢占',resume:'恢复执行',finish:'完成并提交',late:'未按期完成',skip:'跳过本次释放'};
const worker=PlcPlatform.createTransport();
const editors=()=>Array.from($('editors').children);
const ms=us=>String(us/1000);
let version=0, pending=false, queued=null;
function status(text,kind=''){$('status').textContent=text;$('status').className=kind;}
function settings(card,values){card.querySelectorAll('input').forEach((input,i)=>input.value=values[i]);}
function updateCards(){
  const all=editors();
  all.forEach((card,i)=>{
    card.style.setProperty('--task',colors[i]);
    card.querySelector('h2').textContent='任务 '+(i+1);
    card.querySelector('textarea').setAttribute('aria-label','任务 '+(i+1)+' ST 源码');
    card.querySelector('button').disabled=all.length<=2;
  });
  $('add').disabled=all.length>=4;
}
function add(){
  const card=$('task-template').content.firstElementChild.cloneNode(true);
  const index=examples.findIndex((_,i)=>!editors().some(c=>Number(c.dataset.example)===i));
  card.dataset.example=index;
  card.querySelector('textarea').value=examples[index];
  card.querySelector('button').onclick=()=>{card.remove();updateCards();clear();};
  $('editors').append(card);settings(card,[[5,1,1000,0],presets.normal,[25,3,500,0],[40,4,500,0]][index]);updateCards();
}
function clear(){
  version++;queued=null;$('cursor').value=0;$('stamp').textContent='0 ms';
  for(const id of ['chart','stats','events','usage','active'])$(id).replaceChildren();
  status('已回到起点，运行后查看结果。');
}
function submit(request){pending=true;worker.postMessage(request);}
function replay(end){
  for(const input of document.querySelectorAll('input[type=number]'))if(!input.reportValidity())return;
  if(!end){clear();return;}
  const parts=editors().map(card=>Array.from(card.querySelectorAll('input'),e=>e.valueAsNumber).join(',')+'\n'+card.querySelector('textarea').value);
  const req={id:++version,operation:21,payload:[end,...parts].join('\x1e')};
  $('cursor').max=$('duration').valueAsNumber;
  $('cursor').value=end;status('正在重放…');
  if(pending)queued=req;else submit(req);
}
function svg(tag,attrs,text){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  if(text!==undefined)node.textContent=text;
  $('chart').append(node);return node;
}
function draw(data){
  const end=$('duration').valueAsNumber*1000, x=t=>104+860*t/end;
  const height=60+data.tasks.length*48;
  $('chart').replaceChildren();$('chart').setAttribute('viewBox','0 0 990 '+height);
  const tick=[1,2,5,10,20,25,50,100].find(t=>t*10000>=end)*1000;
  for(let t=0;t<=end;t+=tick){
    svg('line',{x1:x(t),x2:x(t),y1:18,y2:height-25,stroke:'var(--line)'});
    svg('text',{x:x(t),y:height-6,'text-anchor':'middle'},ms(t));
  }
  $('stats').replaceChildren();
  const active=[];
  data.tasks.forEach((task,i)=>{
    const y=24+48*i;
    svg('text',{x:4,y:y+20},'任务 '+(i+1));
    const period=editors()[i].querySelector('input').valueAsNumber*1000;
    for(let t=0;t<end;t+=period)svg('line',{x1:x(t),x2:x(t),y1:y-4,y2:y+35,stroke:colors[i],opacity:0.45});
    const starts=data.events.filter(([,id,e])=>id===i&&e==='start').map(([t])=>t);
    const intervals=starts.slice(1).map((t,index)=>t-starts[index]);
    const range=intervals.length?ms(Math.min(...intervals))+' – '+ms(Math.max(...intervals)):'—';
    if(task.active){
      const [release]=data.events.findLast(([,id,e])=>id===i&&e==='release');
      const used=data.slices.filter(([id,,,r])=>id===i&&r===release).reduce((n,[,a,b])=>n+b-a,0);
      active.push('任务 '+(i+1)+' 本轮已执行 '+ms(used)+' ms，等待 '+ms(data.now-release-used)+' ms');
    }
    const row=$('stats').insertRow();
    const outputs=Object.entries(task.outputs).map(([k,v])=>k+'='+v).join(' · ');
    for(const v of [(i+1)+' '+task.name+(task.active?'（未完成）':''),task.completed,ms(task.cpu),range,task.completed?ms(task.maxWait):'—',task.completed?ms(task.maxResponse):'—',task.preemptions,task.late,task.skipped,outputs||'—']) row.insertCell().textContent=v;
    row.cells[0].style.color=colors[i];
  });
  $('active').textContent=active.join('。');
  for(const [i,start,stop,release,resumed] of data.slices){
    const width=x(stop)-x(start),y=24+48*i;
    const rect=svg('rect',{x:x(start),y,width:Math.max(.6,width),height:30,rx:3,fill:colors[i]});
    const title=document.createElementNS(rect.namespaceURI,'title');title.textContent='任务 '+(i+1)+' · '+ms(release)+' ms 周期 · '+ms(start)+' 至 '+ms(stop)+' ms';rect.append(title);
    if(width>17)svg('text',{x:x(start)+width/2,y:y+20,'text-anchor':'middle',class:'inside'},(resumed?'↪ ':'')+(width>46?ms(stop-start):''));
  }
  svg('line',{x1:x(data.now),x2:x(data.now),y1:8,y2:height-24,stroke:'var(--error)','stroke-width':2});
  $('stamp').textContent=ms(data.now)+' ms';$('cursor').value=Math.ceil(data.now/1000);
  const cpu=data.tasks.reduce((n,t)=>n+t.cpu,0);
  $('usage').textContent='CPU 占用 '+(100*cpu/Math.max(1,data.now)).toFixed(1)+'%';
  $('events').textContent=data.events.map(([t,i,e])=>ms(t)+' ms · 任务 '+(i+1)+' · '+labels[e]).join('\n');
  const late=data.tasks.reduce((n,t)=>n+t.late,0),preempt=data.tasks.reduce((n,t)=>n+t.preemptions,0);
  if(data.fault)diagnose(data.fault,ms(data.now)+' ms 中止 · ');
  else status('发生 '+preempt+' 次抢占，'+late+' 次超期。'+(late?'检查优先级、周期和执行耗时。':'可从时间线查看响应时间。'),late?'warn':'');
}
function diagnose(e,prefix=''){status(prefix+e.code+' · '+e.message+(e.line?'（第 '+e.line+' 行，第 '+e.column+' 列）':''),'error');}
worker.onmessage=({data:{id,result}})=>{
  pending=false;
  if(id===version){if(result.ok)draw(result);else{clear();diagnose(result.error);}}
  if(queued){const next=queued;queued=null;submit(next);}
};
worker.onerror=e=>{pending=false;status(e.message,'error');};
$('run').onclick=()=>replay($('duration').valueAsNumber);
$('cursor').oninput=()=>replay($('cursor').valueAsNumber);
$('step').onclick=()=>replay(Math.min($('duration').valueAsNumber,$('cursor').valueAsNumber+1));
$('reset').onclick=clear;
$('add').onclick=()=>{add();clear();};
$('editors').oninput=clear;
$('duration').oninput=()=>{clear();if($('duration').validity.valid)$('cursor').max=$('duration').value;};
$('preset').onchange=()=>{settings(editors()[0],[5,1,1000,0]);settings(editors()[1],presets[$('preset').value]);$('run').click();};
add();add();$('run').click();
