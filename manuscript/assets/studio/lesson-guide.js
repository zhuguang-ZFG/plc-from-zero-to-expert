/* Tasks observe actual Rust snapshots; they never drive or replace execution. */
(function(root){
  'use strict';
  const definitions={
    start:[
      ['先给启动请求，再扫描到输出刷新。',s=>s.v.xMotor&&s.o.xMotor],
      ['释放启动后再扫描，验证电机仍保持。',s=>s.s.scan>1&&!s.v.xStart&&s.o.xMotor],
      ['断开运行允许，验证刷新后的输出关闭。',s=>s.s.scan>1&&!s.v.xPermit&&!s.o.xMotor],
      ['用指令单步找到程序值为 1、输出端子仍为 0 的时刻。',s=>s.v.xMotor&&!s.o.xMotor]
    ],
    count:[
      ['先保持透光至少 20 ms，观察 xArmed 置 1。',s=>s.v.xArmed],
      ['稳定遮挡后观察一次 xCountEvent 和 iCount=1。',s=>s.v.xCountEvent&&s.v.iCount===1],
      ['重新透光、重新遮挡，完成满批 iCount=2。',s=>s.v.xBatchFull&&s.v.iCount===2],
      ['复位事件清零，保持遮挡时不重新武装。',s=>s.v.xResetEvent&&s.v.xPhotoBlocked&&s.v.iCount===0&&!s.v.xArmed]
    ],
    interlock:[
      ['从停止状态同时请求两个方向，验证两路输出均关闭。',s=>s.s.scan>0&&s.v.xForwardStart&&s.v.xReverseStart&&!s.o.xForward&&!s.o.xReverse],
      ['单独请求正转并观察正转端子。',s=>s.o.xForward&&!s.o.xReverse],
      ['断开运行允许，确认两路均关闭。',s=>s.s.scan>0&&!s.v.xPermit&&!s.o.xForward&&!s.o.xReverse],
      ['停止后再单独请求反转。',s=>s.o.xReverse&&!s.o.xForward]
    ],
    cylinder:[
      ['启动后进入伸出步骤 iStep=10。',s=>s.v.iStep===10&&s.o.xExtend],
      ['伸出到位后进入缩回步骤 iStep=20。',s=>s.v.iStep===20&&s.v.xExtended&&!s.o.xExtend],
      ['回到原位，完成 iStep=0 且无故障。',s=>s.s.scan>100&&s.v.iStep===0&&s.v.xRetracted&&!s.v.xFault],
      ['注入机械卡住，验证超时故障锁存。',s=>s.s.plant.jam&&s.v.xFault&&!s.o.xExtend]
    ]
  };
  function mount(container,lesson){
    let current=lesson,completed={},teaching=true;
    try{const value=JSON.parse(localStorage.getItem('plc-studio-progress-v1')||'{}');if(value&&typeof value==='object'&&!Array.isArray(value))completed=value;}catch{}
    const title=document.createElement('h2');title.textContent='观察任务 · 按快照记录';
    const mode=document.createElement('button');mode.textContent='切换自由练习';
    const clear=document.createElement('button');clear.textContent='清空学习进度';
    const list=document.createElement('ol');list.className='task-list';list.setAttribute('aria-label','实验任务完成情况');
    const variation=document.createElement('p');variation.className='hint';
    container.append(title,list,mode,clear,variation);
    mode.onclick=()=>{teaching=!teaching;mode.textContent=teaching?'切换自由练习':'切换教学任务';list.hidden=!teaching;variation.hidden=!teaching;};
    clear.onclick=()=>{completed={};try{localStorage.removeItem('plc-studio-progress-v1');}catch{}draw();};
    function draw(){
      const done=Array.isArray(completed[current])?completed[current]:[];
      list.replaceChildren(...definitions[current].map(([text],index)=>{const li=document.createElement('li');li.textContent=(done.includes(index)?'✓ ':'○ ')+text;li.classList.toggle('complete',done.includes(index));return li;}));
      variation.textContent={start:'变化题：把 AND 改成 OR，预测停止优先是否还能成立。',count:'变化题：将遮挡和透光确认时间分别改成 30 ms / 10 ms，记录差异。',interlock:'变化题：去掉一个方向的互锁条件，构造双输出同时得电的反例。',cylinder:'变化题：把行程时间改为 2000 ms，观察整个往返的 3 s 看门狗是否足够。'}[current];
    }
    draw();
    return{lesson(key){current=key;draw();},observe(state){
      if(!state||!['refresh','executed','execute'].includes(state.phase))return;
      const v=Object.fromEntries(state.variables.map(x=>[x.name,x.value])),o=Object.fromEntries(state.variables.filter(x=>x.scope==='output').map(x=>[x.name,x.output]));
      const required={start:['xStart','xPermit','xMotor'],count:['xPhotoBlocked','xArmed','xCountEvent','iCount','xResetEvent','xBatchFull'],interlock:['xForwardStart','xReverseStart','xPermit','xForward','xReverse'],cylinder:['iStep','xExtend','xExtended','xRetracted','xFault']}[current];
      if(required.some(name=>!Object.hasOwn(v,name)))return;
      let changed=false;const done=Array.isArray(completed[current])?completed[current]:[];
      definitions[current].forEach(([,check],index)=>{if(!done.includes(index)&&check({s:state,v,o})){done.push(index);changed=true;}});
      if(changed){completed[current]=done;try{localStorage.setItem('plc-studio-progress-v1',JSON.stringify(completed));}catch{}draw();}
    }};
  }
  root.PlcLessonGuide={mount};
})(globalThis);
