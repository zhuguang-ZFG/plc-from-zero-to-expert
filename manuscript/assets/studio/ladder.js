/* Semantic ladder document -> bounded ST -> shared Rust compiler. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PlcLadder=api;})(globalThis,()=>{
  'use strict';
  const canvas=typeof module==='object'&&module.exports?require('./ladder-canvas.js'):globalThis.PlcLadderCanvas;
  const clone=value=>JSON.parse(JSON.stringify(value));
  // Notes are project metadata, kept out of executable ST and line mappings.
  const sameLogic=(a,b)=>{
    const logic=doc=>JSON.stringify(doc,(key,value)=>key==='comment'?undefined:value);
    return logic(a)===logic(b);
  };
  const initial=()=>({version:1,networks:[{id:'N1',kind:'coil',output:'xMotor',branches:[[{name:'xPermit',nc:false},{name:'xStart',nc:false}],[{name:'xPermit',nc:false},{name:'xMotor',nc:false}]]}]});
  const reserved=new Set('PROGRAM END_PROGRAM FUNCTION_BLOCK END_FUNCTION_BLOCK VAR VAR_INPUT VAR_OUTPUT END_VAR IF THEN ELSE ELSIF END_IF TRUE FALSE BOOL INT TIME AND OR NOT XOR TON TOF TP R_TRIG CTU'.split(' '));
  const operators={ADD:'+',SUB:'-',MUL:'*',DIV:'/',EQ:'=',NE:'<>',GT:'>',GE:'>=',LT:'<',LE:'<='};
  const arithmetic=kind=>['ADD','SUB','MUL','DIV'].includes(kind);
  const numeric=kind=>Object.hasOwn(operators,kind);
  const kinds=['coil','SET','RESET','TON','TOF','TP','R_TRIG','CTU',...Object.keys(operators)];
  function generate(document,{draft=false}={}){
    if(document?.version!==1||!Array.isArray(document.networks)||document.networks.length<1||document.networks.length>24)throw new Error('需要 1..24 个梯形图网络');
    document=clone(document);
    for(const network of document.networks)if(network.canvas){const paths=canvas.branches(network.canvas,draft);if(paths)network.branches=paths;}
    const outputs=new Map(),inputs=new Map(),blocks=new Map(),ids=new Set(),warnings=[];
    function name(value){if(typeof value!=='string'||!/^[_a-zA-Z][_a-zA-Z0-9]{0,63}$/.test(value)||reserved.has(value.toUpperCase()))throw new Error('变量或实例名称无效：'+String(value));return value.toUpperCase();}
    const integers=new Map();
    function operand(raw,id){
      if(typeof raw==='string' && /^-?(0|[1-9]\d*)$/.test(raw)){
        if(Number(raw)<-32768||Number(raw)>32767)throw new Error(id+' INT 常量范围为 -32768..32767');
      }else integers.set(name(raw),raw);
    }
    function addOutput(network,raw,type){
      const key=name(raw);
      if(outputs.has(key)){
        if(outputs.get(key).type!==type)throw new Error(network.id+' 输出类型冲突：'+raw);
        warnings.push(network.id+' 重复写入 '+raw+'：按网络顺序执行，后写覆盖先写');
      }
      outputs.set(key,{key,name:raw,type});
    }
    for(const n of document.networks){
      if(typeof n.id!=='string'||!/^N[0-9]+$/.test(n.id)||ids.has(n.id))throw new Error('网络 ID 缺失或重复');ids.add(n.id);
      if(n.comment!==undefined&&(typeof n.comment!=='string'||n.comment.length>400))throw new Error(n.id+' 网络注释须为 400 字以内的文本');
      if(!kinds.includes(n.kind))throw new Error(n.id+' 元件类型不支持');
      addOutput(n,n.output,arithmetic(n.kind)?'INT':'BOOL');
      if(numeric(n.kind)){operand(n.left,n.id);operand(n.right,n.id);}
      if(!Array.isArray(n.branches)||n.branches.length<1||n.branches.length>6)throw new Error(n.id+' 需要 1..6 个并联支路');
      for(const branch of n.branches){
        if(!Array.isArray(branch)||branch.length<1||branch.length>6)throw new Error(n.id+' 每个支路需要 1..6 个串联触点');
        for(const contact of branch){const key=name(contact.name);if(typeof contact.nc!=='boolean')throw new Error(n.id+' 触点极性无效');inputs.set(key,contact.name);}
      }
      if(['TON','TOF','TP','R_TRIG','CTU'].includes(n.kind)){
        const key=name(n.instance);if(blocks.has(key))throw new Error(n.id+' 函数块实例重复');blocks.set(key,n);
        if(['TON','TOF','TP'].includes(n.kind)&&(!Number.isInteger(n.pt)||n.pt<0||n.pt>60000))throw new Error(n.id+' PT 需要 0..60000 ms');
      }
      if(n.kind==='CTU'){
        if(!Number.isInteger(n.pv)||n.pv<1||n.pv>32767)throw new Error(n.id+' PV 需要 1..32767');
        const resetKey=n.reset&&n.reset!==''&&n.reset!==null?name(n.reset):null;
        const countKey=n.count&&n.count!==''&&n.count!==null?name(n.count):null;
        if(resetKey&&outputs.has(resetKey))throw new Error(n.id+' 复位变量不能与输出同名');
        if(countKey&&(outputs.has(countKey)||countKey===resetKey))throw new Error(n.id+' 计数值变量不能与其他输出或复位变量同名');
        if(resetKey)inputs.set(resetKey,n.reset);
        if(countKey)addOutput(n,n.count,'INT');
      }
    }
    for(const [key,raw] of integers)if(inputs.has(key))throw new Error('BOOL 与 INT 类型冲突：'+raw);
    for(const [key,out] of outputs){
      if(out.type==='INT'?inputs.has(key):integers.has(key))throw new Error('BOOL 与 INT 类型冲突：'+out.name);
      inputs.delete(key);integers.delete(key);
    }
    for(const key of blocks.keys())if(inputs.has(key)||integers.has(key)||outputs.has(key))throw new Error('函数块实例与标量变量同名');
    const lines=['PROGRAM LadderLesson','VAR_INPUT',...Array.from(inputs.values(),name=>'  '+name+' : BOOL;'),...Array.from(integers.values(),name=>'  '+name+' : INT;'),'END_VAR','VAR_OUTPUT',...Array.from(outputs.values(),output=>'  '+output.name+' : '+output.type+';'),'END_VAR'];
    if(blocks.size)lines.push('VAR',...Array.from(blocks.values(),n=>'  '+n.instance+' : '+n.kind+';'),'END_VAR');
    const map={},networks={};
    for(const n of document.networks){
      lines.push('(* '+n.id+' *)');
      const expression=n.branches.map(branch=>'('+branch.map(c=>(c.nc?'NOT ':'')+c.name).join(' AND ')+')').join(' OR ');
      function add(line){lines.push(line);map[lines.length]=n.id;}
      const first=lines.length+1;
      if(numeric(n.kind)){
        const calc='('+n.left+') '+operators[n.kind]+' ('+n.right+')';
        // Keep the branch, assignment and jump on one network line.
        if(arithmetic(n.kind))add('IF '+expression+' THEN '+n.output+' := '+calc+'; END_IF;');
        else add(n.output+' := ('+expression+') AND ('+calc+');');
      }
      else if(n.kind==='coil')add(n.output+' := '+expression+';');
      else if(n.kind==='SET')add(n.output+' := ('+expression+') OR '+n.output+';');
      else if(n.kind==='RESET')add(n.output+' := NOT ('+expression+') AND '+n.output+';');
      else if(n.kind==='CTU'){
        add(n.instance+'(CU := '+expression+', RESET := '+(n.reset&&n.reset!==''&&n.reset!==null?n.reset:'FALSE')+', PV := '+n.pv+');');
        if(n.count&&n.count!=='')add(n.count+' := '+n.instance+'.CV;');
        add(n.output+' := '+n.instance+'.Q;');
      }else{
        add(n.instance+'('+(n.kind==='R_TRIG'?'CLK':'IN')+' := '+expression+(n.kind==='R_TRIG'?'':', PT := T#'+n.pt+'ms')+');');
        add(n.output+' := '+n.instance+'.Q;');
      }
      networks[n.id]={first,last:lines.length};
    }
    lines.push('END_PROGRAM');return{source:lines.join('\n'),map,networks,warnings};
  }
  // Values come from the instruction's pre-write reads, including repeated loads.
  function evidenceFor(network,range,state){
    const events=state?.evidence||[],logic=events.find(e=>e.line===range.first);
    if(!logic)return{status:state?.fault?.line===range.first?'fault':state?.evidenceTruncated?'unavailable':'pending'};
    let cursor=0;
    const branches=network.branches.map(branch=>{
      let powered=true;
      const contacts=branch.map(contact=>{
        const read=logic.reads[cursor++];
        if(!read||read.name.toUpperCase()!==contact.name.toUpperCase()||typeof read.value!=='boolean'){powered=null;return{raw:null,closed:null,powered:null};}
        const closed=contact.nc?!read.value:read.value;
        powered=powered===null?null:powered&&closed;
        return{raw:read.value,closed,powered};
      });
      return{contacts,powered};
    });
    const outputEvent=events.find(e=>e.line===range.last && e.writes.some(w=>w.name.toUpperCase()===network.output.toUpperCase()));
    const output=outputEvent?.writes.find(w=>w.name.toUpperCase()===network.output.toUpperCase())||null;
    const result=branches.some(b=>b.powered===true)?true:branches.some(b=>b.powered===null)?null:false;
    if(numeric(network.kind)){
      const status=output?'done':state.fault?.line===range.first?'fault':result===false?'skipped':'partial';
      const reads=outputEvent?.reads||[];
      let index=arithmetic(network.kind)?0:cursor;
      const values=[network.left,network.right].map(raw=>/^-?\d+$/.test(raw)?Number(raw):reads[index++]?.value);
      const calculation=output && values.every(Number.isInteger)?values.join(' '+operators[network.kind]+' '):'';
      return{status,branches,result,output,calculation,pins:[]};
    }
    return{status:output?'done':'partial',branches,result,output,pins:['coil','SET','RESET'].includes(network.kind)?[]:logic.writes};
  }
  // Explain only this instruction's recorded reads, never the live variable table.
  function explainFor(network,evidence,branchIndex=0,contactIndex=0){
    const waiting={unbound:'先生成并编译当前图形，再执行网络单步。',pending:'先执行网络单步；本扫描还没有读取这个网络。',fault:'本网络执行失败，没有已提交的读写证据。请先查看故障位置。',unavailable:'这段执行证据已超出保留窗口，请在新扫描中重新观察。'};
    if(waiting[evidence.status])return{steps:[waiting[evidence.status]],branches:[],output:'尚不能判断本次导通结果。'};
    const branch=network.branches[branchIndex],contact=branch?.[contactIndex],observed=evidence.branches?.[branchIndex]?.contacts[contactIndex];
    if(!contact||!observed||observed.raw===null||observed.powered===null)return{steps:['所选触点的执行证据不完整，不能推断导通。'],branches:[],output:'请重新执行后观察。'};
    const bit=value=>Number(value),steps=[
      '读取：本次指令读取 '+contact.name+' = '+bit(observed.raw)+'；这是写入前的读值。',
      '触点：'+(contact.nc?'常闭对读值取反，0 时闭合、1 时断开':'常开直接使用读值，1 时闭合、0 时断开')+'，所以此处'+(observed.closed?'闭合':'断开')+'。'
    ];
    const blocker=branch.slice(0,contactIndex).findIndex((_,i)=>evidence.branches[branchIndex].contacts[i].closed===false);
    steps.push('串联：'+(observed.powered?'从左母线到此处全部闭合，因此导通。':blocker>=0?'前面的触点 '+branch[blocker].name+'（第 '+(blocker+1)+' 个）断开，电源无法到达此处。':'此触点断开，电源无法通过此处。'));
    const branches=evidence.branches.map((b,i)=>'支路 '+(i+1)+'：'+(b.powered===null?'证据不完整':b.powered?'全部串联条件成立 → 导通':'存在断开的串联条件 → 不导通'));
    steps.push('并联：'+(evidence.result===null?'证据不完整，暂不能判断合并结果。':evidence.result?'至少一条支路导通，合并结果为 1。':'所有支路均不导通，合并结果为 0。'));
    if(evidence.status==='skipped')return{steps,branches,output:'使能断开，跳过计算，输出保留原值。'};
    if(numeric(network.kind)&&!evidence.output)return{steps,branches,output:'已读取使能，等待执行运算。'};
    if(evidence.calculation)steps.push('本拍运算：'+evidence.calculation+'。'+(arithmetic(network.kind)?'':'比较成立且支路导通时输出为 1。'));
    const pin=suffix=>evidence.pins?.find(p=>p.name.toUpperCase()===(network.instance+'.'+suffix).toUpperCase());
    if(['TON','TOF','TP'].includes(network.kind)){
      const et=pin('ET'),pt=pin('PT'),q=pin('Q');
      if(et&&pt&&q&&evidence.result!==null){
        const text=network.kind==='TON'
          ?(!evidence.result?'使能为 0，计时复位。':q.after?'已达到设定时间。':'持续使能并继续扫描，直到达到设定时间。')
          :network.kind==='TOF'
            ?(evidence.result?'IN 为 1，Q 立即为 1；ET 清零。':q.after?'IN 已断开，Q 在延时窗口内保持 1。':'延时已到，Q 回到 0。')
            :(evidence.result?'IN 为 1；只有新的上升沿启动一轮脉冲。':q.after?'脉冲输出保持 1，期间不重触发。':'脉冲未运行或已结束。');
        steps.push((network.kind==='TON'?'定时器':network.kind==='TOF'?'关断延时定时器':'脉冲定时器')+'：IN = '+bit(evidence.result)+'，ET = '+et.after+' ms / PT = '+pt.after+' ms，Q = '+bit(q.after)+'。'+text);
      }
    }
    if(network.kind==='CTU'){
      const cv=pin('CV'),pv=pin('PV'),q=pin('Q'),cu=pin('CU'),reset=pin('RESET'),m=pin('M');
      if(cv&&pv&&q&&cu&&reset&&m&&evidence.result!==null){
        const reason=reset.after?'复位优先，计数值清零；即使 CU 同时上升也不计数。'
          :!cu.after?'CU 为 0；保持计数值，并记住 0，等待下一次上升沿。'
          :m.before?'CU 保持为 1，没有新上升沿，不重复计数。'
          :cv.after===cv.before?'检测到 0 → 1，但计数已达 INT 上限，保持 32767。'
          :'检测到 0 → 1，计数值加 1。';
        steps.push('计数器：CU = '+bit(cu.after)+'，RESET = '+bit(reset.after)+'，上次调用记忆 M = '+bit(m.before)+'，PV = '+pv.after+'，CV = '+cv.before+' → '+cv.after+'，Q = '+bit(q.after)+'。'+reason);
      }
    }
    if(network.kind==='R_TRIG'){const m=pin('M'),q=pin('Q');if(m&&q&&evidence.result!==null)steps.push('上升沿：上次调用记忆 M = '+bit(m.before)+'，本次 CLK = '+bit(evidence.result)+'，Q = '+bit(q.after)+'；只有 0 → 1 的调用产生一次脉冲。');}
    const output=evidence.output?'写入：'+network.output+' 从 '+bit(evidence.output.before)+' 变为 '+bit(evidence.output.after)+'。这是本网络当时的程序写入；后续网络仍可覆盖，设备端子在刷新阶段更新。':'函数块已调用，输出赋值尚未执行；继续单步查看写入结果。';
    return{steps,branches,output};
  }
  function mount(container,onGenerate,onBindingChange=()=>{},options={}){
    let document=initial(),undo=[],redo=[],active=null,sourceMap=null,dragged=null,latest=null,canvases=[];
    const el=(tag,text)=>{const node=window.document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
    const summary=el('summary','梯形图编辑 · 线圈 / 定时 / 计数 / 置位复位'),hint=el('p','支路之间为 OR，同一支路内为 AND。生成 ST 并编译后，用网络单步观察：读值 → 触点闭合 → 支路导通 → 线圈写入。亮线表示电源能从左母线走到这里；闭合触点也可能被前面的断点阻断。');hint.className='hint';
    const bar=el('div'),list=el('div'),message=el('p'),body=el('fieldset');bar.className='ld-actions';message.className='hint';message.setAttribute('role','status');body.className='ld-body';
    const button=(text,handler)=>{const b=el('button',text);b.type='button';b.onclick=handler;return b;};
    function invalidate(){message.classList.remove('error');active=null;sourceMap=null;onBindingChange();}
    function commit(change){if(body.disabled)return;undo.push(clone(document));if(undo.length>64)undo.shift();redo=[];change();invalidate();draw();}
    function loadExample(example){
      if(body.disabled)return;
      commit(()=>document=clone(example.document));
      choose.value=example.id;choose.onchange();options.onLoad?.(example);
    }
    const back=button('撤销',()=>{if(!undo.length)return;redo.push(clone(document));document=undo.pop();invalidate();draw();});
    const forward=button('重做',()=>{if(!redo.length)return;undo.push(clone(document));document=redo.pop();invalidate();draw();});
    const addNetwork=button('+ 网络',()=>{
      if(document.networks.length>=24)return;
      commit(()=>{
        const id='N'+(Math.max(0,...document.networks.map(n=>Number(n.id.slice(1))))+1);
        document.networks.push({id,kind:'coil',output:'xOut'+id.slice(1),branches:[[{name:'xInput',nc:false}]]});
      });
    });
    function build(compile=false){
      if(body.disabled)return;
      try{const result=generate(document);invalidate();message.textContent=result.warnings.join('；')||(compile?'正在生成并编译梯形图…':'已生成 ST，编译成功后才显示执行证据。');onGenerate(result.source,compile);paint(latest);}catch(e){message.classList.add('error');message.textContent=e.message;}
    }
    function loadDraft(value){
      generate(value);
      commit(()=>{document=clone(value);});
      message.textContent='已载入故障图，可撤销。直接验收当前图，或生成并编译后用网络单步观察。';
    }
    function newDraft(){
      if(body.disabled)return false;
      commit(()=>{document={version:1,networks:[{id:'N1',kind:'coil',output:'xOutput',branches:[[{name:'xInput',nc:false}]]}]};});
      message.textContent='已新建梯形图：一个常开触点 → 一个输出线圈。可撤销恢复原图；编译前保留原 ST。';
      return true;
    }
    container.addEventListener('keydown',event=>{
      if(body.disabled||!(event.ctrlKey||event.metaKey))return;
      const key=event.key.toLowerCase(),text=event.target.matches('input,textarea,select')||event.target.isContentEditable;
      if(key==='enter'){event.preventDefault();if(text)event.target.blur();build(true);}
      else if(!text&&key==='z'){event.preventDefault();(event.shiftKey?forward:back).click();}
      else if(!text&&key==='y'){event.preventDefault();forward.click();}
    });
    bar.append(addNetwork,back,forward,button('生成 ST',()=>build()),button('生成并编译',()=>build(true)));
    const library=el('section');library.className='ld-library';
    const examples=options.examples||[],choose=el('select'),preview=el('p'),steps=el('ol'),current=el('p');
    choose.id='ladder-example';choose.setAttribute('aria-label','梯形图学习示例');preview.className='hint';steps.className='ld-steps';current.className='ld-example-current hint';
    if(examples.length){
      const label=el('label','循序练习');label.htmlFor=choose.id;
      for(const example of examples){const option=el('option',example.title);option.value=example.id;choose.append(option);}
      choose.value=examples.find(example=>sameLogic(example.document,document))?.id||examples[0].id;
      const selected=()=>examples.find(example=>example.id===choose.value);
      function describe(){const example=selected();preview.textContent=example.concept;steps.replaceChildren(...example.steps.map(text=>el('li',text)));}
      choose.onchange=describe;describe();
      const load=button('载入示例（可撤销）',()=>{loadExample(selected());message.textContent='已载入示例图。点击“生成并编译”后按步骤操作现场输入；选择示例不会自动覆盖 ST。';});
      const actions=el('div');actions.className='ld-actions';actions.append(choose,load);library.append(label,actions,preview,steps,current);
    }
    const legend=el('p','读值 → 常开/常闭 → 串并联导通 → 写入程序值 → 刷新端子。实线高亮表示导通，虚线表示未导通；旁边文字说明断点。');legend.className='ld-legend hint';
    const builder=el('div');builder.className='ld-builder-guide';
    builder.append(el('strong','搭建步骤：拖入元件 → 连接端子 → 设置变量 → 编译运行'),el('p','每个网络都有自由接线画布。从工具栏拖入常开、常闭触点或接线节点，拖动图中元件移动位置，点击输出端子再点击输入端子接线。线条交叉不连接；通过同一端子或接线节点分支、合并。选中后 Delete 删除，Esc 取消接线；也可用按钮放置与键盘移动。输出可选普通线圈、TON / TOF / TP 定时、R_TRIG 上升沿、CTU 计数器或 SET / RESET 置位复位线圈。'));
    builder.append(el('p','快捷键：Ctrl+Z 撤销 · Ctrl+Y / Ctrl+Shift+Z 重做 · Ctrl+A 全选触点与接线节点 · Ctrl+C / X / V 复制、剪切、粘贴整组及内部连线 · Ctrl+D 复制所选 · Delete / Backspace 删除 · 方向键移动，Shift 加速 · Esc 取消接线 · Ctrl+Enter 编译 · Ctrl+S 保存。Shift / Ctrl 点击或空白处框选可多选；空格拖动平移，Ctrl+滚轮缩放。输入框使用系统文本编辑快捷键。'));
    body.append(library,bar,message,list,builder,hint,legend);container.replaceChildren(summary,body);
    function field(value,label,change){const input=el('input');input.value=value;input.setAttribute('aria-label',label);input.onchange=()=>commit(()=>change(input.value.trim()));return input;}
    function draw(){
      const canvasStates=new Map(canvases.map(editor=>[editor.id,editor.state()]));
      list.replaceChildren();canvases=[];back.disabled=!undo.length;forward.disabled=!redo.length;
      current.textContent='当前图：'+(examples.find(example=>sameLogic(example.document,document))?.title||'自定义编辑')+'。上方步骤是所选示例的操作提示。';
      for(const[index,n]of document.networks.entries()){
        const section=el('section');section.className='ld-network';section.dataset.network=n.id;
        const example=examples.find(item=>sameLogic(item.document,document));
        const teaching=example?.id==='setreset'?(index===0?'置位请求导通后灯保持亮。继续看下一网络能否覆盖它。':'复位网络最后写入。同一扫描中两个请求都为真时，最终灯灭。'):example?.concept;
        if(teaching){const tip=el('p',n.id+' · '+teaching);tip.className='ld-teaching';section.append(tip);}
        const notes=el('label',n.id+' 网络注释');notes.className='ld-notes';
        const comment=el('textarea');comment.rows=2;comment.maxLength=400;
        comment.value=n.comment||'';comment.placeholder='记录控制目的、导通条件和预期结果…';
        comment.oninput=()=>{if(comment.value)n.comment=comment.value;else delete n.comment;};
        notes.append(comment);section.append(notes);
        const head=el('div');head.className='ld-actions';const handle=el('strong',n.id);handle.draggable=true;handle.tabIndex=0;handle.title='拖动网络编号调整顺序，也可用上移和下移按钮';
        handle.ondragstart=()=>{dragged=index;};section.ondragover=e=>e.preventDefault();section.ondrop=e=>{e.preventDefault();if(dragged!==null&&dragged!==index)commit(()=>{const moved=document.networks.splice(dragged,1)[0];document.networks.splice(index,0,moved);});dragged=null;};head.append(handle);
        const type=el('select');type.setAttribute('aria-label',n.id+' 元件类型');
        const choices=[['coil','普通线圈'],['SET','SET 置位'],['RESET','RESET 复位'],['TON','TON 延时'],['TOF','TOF 关断延时'],['TP','TP 脉冲'],['R_TRIG','R_TRIG 上升沿'],['CTU','CTU 计数器']];
        for(const [key,op] of Object.entries(operators))choices.push([key,key+' '+op+(arithmetic(key)?' 算术':' 比较')]);
        for(const[value,label]of choices){const option=el('option',label);option.value=value;type.append(option);}type.value=n.kind;
        type.onchange=()=>commit(()=>{
          n.kind=type.value;
          if(numeric(n.kind)){n.left??='iValue';n.right??='1';}
          n.instance=n.instance||'fb'+n.id.slice(1);n.pt=n.pt??20;n.pv=n.pv??1;n.reset=n.reset??'';n.count=n.count??'';
        });head.append(type,field(n.output,n.id+' 输出变量',value=>n.output=value));
        head.append(button('↑',()=>{if(index)commit(()=>{[document.networks[index-1],document.networks[index]]=[n,document.networks[index-1]];});}),button('↓',()=>{if(index<document.networks.length-1)commit(()=>{[document.networks[index+1],document.networks[index]]=[n,document.networks[index+1]];});}),button('删除',()=>commit(()=>document.networks.splice(index,1))));section.append(head);
        if(['TON','TOF','TP','R_TRIG','CTU'].includes(n.kind)){
          const config=el('div');config.className='ld-actions';config.append(el('span','实例'),field(n.instance,n.id+' 实例名',value=>n.instance=value));
          if(['TON','TOF','TP'].includes(n.kind))config.append(el('span','PT / ms'),field(n.pt,n.id+' 延时毫秒',value=>n.pt=Number(value)));
          if(n.kind==='CTU'){
            config.append(el('span','PV'),field(n.pv,n.id+' 预置计数值',value=>n.pv=Number(value)));
            config.append(el('span','复位变量'),field(n.reset??'',n.id+' 复位变量',value=>n.reset=value));
            config.append(el('span','计数值输出'),field(n.count??'',n.id+' 计数值变量',value=>n.count=value));
          }
          section.append(config);
        }
        if(numeric(n.kind)){
          const config=el('div');config.className='ld-actions';
          config.append(el('span','INT'),field(n.left??'',n.id+' 左操作数',v=>n.left=v),el('strong',operators[n.kind]),field(n.right??'',n.id+' 右操作数',v=>n.right=v));
          section.append(config,el('p','填写整数或 INT 变量名。'+(arithmetic(n.kind)?'使能断开时保留原值，整数除法向零截断。':'使能导通且比较成立时写入 1，否则写入 0。')));
        }
        const workspace=el('section');workspace.className='ld-canvas-editor';workspace.append(el('h3','自由拖放与端子接线'));section.append(workspace);
        canvases.push(canvas.mount(workspace,n,commit,()=>body.disabled,canvasStates.get(n.id)));
        if(n.canvas)section.append(button('按当前支路重新自动布线',()=>{try{const paths=canvas.branches(n.canvas);commit(()=>{n.branches=paths;delete n.canvas;});}catch(e){message.textContent='请先修复接线再自动布线：'+e.message;}}));
        for(const[bi,branch]of (n.canvas?[]:n.branches).entries()){
          const row=el('div');row.className='ld-branch';row.append(el('span',bi?'OR':'IF'));
          for(const[ci,c]of branch.entries()){
            const contact=el('div');contact.className='ld-contact';const polarity=button(c.nc?'|/|':'| |',()=>commit(()=>c.nc=!c.nc));polarity.setAttribute('aria-label',n.id+' 支路'+(bi+1)+' 触点'+(ci+1)+' 切换常开常闭');contact.append(polarity,field(c.name,n.id+' 支路'+(bi+1)+' 触点'+(ci+1),value=>c.name=value),button('×',()=>commit(()=>branch.splice(ci,1))));row.append(contact);
          }
          const addContact=nc=>{if(branch.length<6)commit(()=>branch.push({name:'xInput'+(branch.length+1),nc}));};
          row.append(button('+ 常开触点',()=>addContact(false)),button('+ 常闭触点',()=>addContact(true)),button('删支路',()=>commit(()=>n.branches.splice(bi,1))));section.append(row);
        }
        if(!n.canvas)section.append(button('+ 并联支路',()=>{if(n.branches.length<6)commit(()=>n.branches.push([{name:'xInput',nc:false}]));}));
        const status=el('p');status.className='ld-status';section.append(status);
        const diagram=window.document.createElementNS('http://www.w3.org/2000/svg','svg');diagram.classList.add('ld-diagram');        diagram.setAttribute('viewBox','0 0 640 '+(n.branches.length*96+44));diagram.setAttribute('role','group');diagram.setAttribute('aria-label',n.id+' 梯形图执行时读值与支路导通');
        diagram.classList.toggle('short-rung',n.branches.every(b=>b.length<=2));
        diagram.style.minWidth=Math.max(480,Math.max(...n.branches.map(b=>b.length))*95+140)+'px';
        const viewport=el('div');viewport.className='ld-viewport';viewport.tabIndex=0;viewport.setAttribute('role','region');viewport.setAttribute('aria-label',n.id+' 梯形图，可横向滚动查看');viewport.append(diagram);section.append(viewport);
        const pins=el('p');pins.className='ld-pins hint';section.append(pins);list.append(section);
        const inspector=el('details');inspector.className='ld-inspector';inspector.id='ladder-inspector-'+n.id;
        const inspectTitle=el('summary','为什么导通？逐步看懂本网络'),picker=el('select'),inspectSteps=el('ol'),branchResults=el('ul'),outputReason=el('p');
        picker.setAttribute('aria-label',n.id+' 详解触点');picker.className='ld-inspect-contact';
        for(const[bi,branch]of n.branches.entries())for(const[ci,c]of branch.entries()){const option=el('option','支路 '+(bi+1)+' · 触点 '+(ci+1)+' · '+c.name+'（'+(c.nc?'常闭':'常开')+'）');option.value=bi+':'+ci;picker.append(option);}
        picker.onchange=()=>paint(latest);inspectSteps.className='ld-reason-steps';branchResults.className='ld-branch-results';outputReason.className='ld-output-reason';
        inspector.append(inspectTitle,picker,inspectSteps,branchResults,outputReason);section.append(inspector);
        const help=el('p','点击图中触点或按 Enter / 空格查看讲解；方向键切换触点。实线框为所选触点，带“断点”的虚线框为阻断它的前级触点。');help.className='ld-inspect-help hint';viewport.after(help);
        function inspect(value){
          if(body.disabled)return;
          picker.value=value;inspector.open=true;
          diagram.querySelector('[data-contact="'+value+'"]')?.focus({preventScroll:true});
          paint(latest);
          diagram.querySelector('[data-contact="'+value+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
        }
        diagram.onclick=event=>{const contact=event.target.closest('[data-contact]');if(contact)inspect(contact.dataset.contact);};
        diagram.onkeydown=event=>{
          const contact=event.target.closest('[data-contact]');if(!contact||body.disabled)return;
          const keys=Array.from(picker.options,option=>option.value),index=keys.indexOf(contact.dataset.contact);
          let next=index;
          if(event.key==='ArrowRight'||event.key==='ArrowDown')next=Math.min(keys.length-1,index+1);
          else if(event.key==='ArrowLeft'||event.key==='ArrowUp')next=Math.max(0,index-1);
          else if(event.key==='Home')next=0;else if(event.key==='End')next=keys.length-1;
          else if(event.key!=='Enter'&&event.key!==' ')return;
          event.preventDefault();inspect(keys[next]);
        };
        inspector.ontoggle=()=>paint(latest);
      }paint(latest);for(const editor of canvases)editor.restoreFocus();
    }
    function paint(state){
      latest=state;
      for(const n of document.networks){
        const section=list.querySelector('[data-network="'+n.id+'"]'),svg=section.querySelector('svg.ld-diagram');
        const focused=svg.contains(window.document.activeElement)?window.document.activeElement.dataset.contact:null;
        svg.replaceChildren();section.classList.toggle('current',Boolean(sourceMap&&sourceMap[state?.line]===n.id));
        const practice=window.document.body.classList.contains('practice');
        const evidence=active?evidenceFor(n,active.networks[n.id],state):{status:'unbound'};
        const emptyContact=practice?(evidence.status==='unbound'?'等待编译':state?.scan?'本拍还没执行':'还没扫描'):'尚无执行证据';
        canvases.find(editor=>editor.id===n.id)?.paint(evidence);
        const picker=section.querySelector('.ld-inspect-contact'),[selectedBranch,selectedContact]=picker.value.split(':').map(Number),explanation=explainFor(n,evidence,selectedBranch,selectedContact);
        const inspecting=section.querySelector('.ld-inspector').open;
        const observed=evidence.branches?.[selectedBranch]?.contacts[selectedContact];
        const blocker=inspecting&&observed?.powered===false?n.branches[selectedBranch].slice(0,selectedContact).findIndex((_,i)=>evidence.branches[selectedBranch].contacts[i].closed===false):-1;
        section.querySelector('.ld-reason-steps').replaceChildren(...explanation.steps.map(text=>el('li',text)));
        section.querySelector('.ld-branch-results').replaceChildren(...explanation.branches.map(text=>el('li',text)));
        section.querySelector('.ld-output-reason').textContent=explanation.output;
        const bit=value=>value===null||value===undefined?'?':Number(value);
        const labels={unbound:'待生成 ST 并编译绑定；图中修改不会自动改变程序。',pending:'本扫描尚未执行',fault:'本网络执行失败；未提交写入',unavailable:'本扫描证据已超出保留窗口',partial:'函数块已调用，输出赋值尚未执行',done:'已执行'};
        labels.skipped='使能断开，跳过计算，保留原值';
        if(numeric(n.kind))labels.partial='已读取使能，等待运算';
        const outputText=evidence.output?n.output+'：'+bit(evidence.output.before)+' → '+bit(evidence.output.after):'';
        const status=section.querySelector('.ld-status');
        if(practice){
          const scan=state?.scan||0;
          const simple={unbound:'等待编译',pending:'还没扫描到这一条',fault:'这一条执行出错',unavailable:'记录已过期，请重新扫描',done:'已执行',skipped:'条件没满足，保持原值',partial:numeric(n.kind)?'已读取，等待运算':'已调用，等待写入结果'}[evidence.status];
          const result=evidence.status==='unbound'?'等待编译':!scan?'还没扫描':outputText?((evidence.calculation?evidence.calculation+' → ':'')+outputText):simple;
          status.textContent=n.id+' · '+(evidence.status==='unbound'||!scan?'':'第 '+scan+' 次扫描 · ')+result;
        }else{
          status.textContent=n.id+' · 扫描 '+(state?.scan||0)+' · '+labels[evidence.status]+(evidence.calculation?' · '+evidence.calculation:'')+(evidence.output?' · '+outputText+'（程序值，端子在刷新阶段更新）':'');
        }
        const pinsNode=section.querySelector('.ld-pins');
        if(practice){
          const pin=suffix=>evidence.pins?.find(item=>item.name.toUpperCase()===(n.instance+'.'+suffix).toUpperCase());
          let summary='';
          if(['TON','TOF','TP'].includes(n.kind)&&pin('ET')&&pin('PT'))summary='已计时 '+Number(pin('ET').after)+' ms / 设定 '+Number(pin('PT').after)+' ms';
          else if(n.kind==='CTU'&&pin('CV')&&pin('PV'))summary='计数值 '+Number(pin('CV').after)+' / 目标 '+Number(pin('PV').after);
          pinsNode.textContent=summary;pinsNode.hidden=!summary;
        }else{
          pinsNode.hidden=false;
          pinsNode.textContent=(evidence.pins||[]).map(pin=>pin.name+' '+Number(pin.before)+' → '+Number(pin.after)+(pin.name.toUpperCase().endsWith('.ET')||pin.name.toUpperCase().endsWith('.PT')?' ms':'')).join('；');
        }
        const ns='http://www.w3.org/2000/svg',add=(tag,attrs,text,parent=svg)=>{const node=window.document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))node.setAttribute(k,v);if(text!==undefined)node.textContent=text;parent.append(node);return node;};
        const height=n.branches.length*96+44;add('path',{d:'M12 15V'+(height-10)+'M628 15V'+(height-10),class:'rail'});
        for(const[bi,branch]of n.branches.entries()){
          const y=44+bi*96,branchEvidence=evidence.branches?.[bi];add('path',{d:'M12 '+y+'H35',class:branchEvidence?'energized':'wire'});add('path',{d:'M510 '+y+'H530',class:branchEvidence?.powered?'energized':'wire'});
          for(const[ci,c]of branch.entries()){
            const x=35+ci*475/branch.length,width=475/branch.length,contact=branchEvidence?.contacts[ci],incoming=ci?branchEvidence?.contacts[ci-1].powered:Boolean(branchEvidence),cls=contact?.powered?'energized':'wire';
            const selected=inspecting&&bi===selectedBranch&&ci===selectedContact,isBlocker=bi===selectedBranch&&ci===blocker;
            const group=add('g',{class:'ld-diagram-contact'+(isBlocker?' ld-blocker':''),'data-contact':bi+':'+ci,role:'button',tabindex:body.disabled?-1:0,'aria-disabled':String(body.disabled),'aria-pressed':String(selected),'aria-controls':'ladder-inspector-'+n.id,'aria-label':n.id+' 支路 '+(bi+1)+' 触点 '+(ci+1)+' '+c.name+' '+(c.nc?'常闭':'常开')+(isBlocker?'，前级断点':'')+'，查看讲解'});
            const item=(tag,attrs,text)=>add(tag,attrs,text,group);
            item('path',{d:'M'+(x+3)+' '+(y-29)+'H'+(x+width-3)+'V'+(y+47)+'H'+(x+3)+'Z',class:'ld-contact-hit'});
            item('path',{d:'M'+x+' '+y+'H'+(x+width*.35),class:incoming?'energized':'wire'});
            item('path',{d:'M'+(x+width*.65)+' '+y+'H'+(x+width)+'M'+(x+width*.35)+' '+(y-11)+'V'+(y+11)+'M'+(x+width*.65)+' '+(y-11)+'V'+(y+11)+(c.nc?'M'+(x+width*.3)+' '+(y+13)+'L'+(x+width*.7)+' '+(y-13):''),class:cls});
            const label=item('text',{x:x+width/2,y:y-17,'text-anchor':'middle'},c.name.length>Math.floor(width/7)?c.name.slice(0,Math.max(3,Math.floor(width/7)-1))+'…':c.name);
            const title=window.document.createElementNS(ns,'title');title.textContent=c.name+' · '+(c.nc?'常闭':'常开');label.append(title);
            item('text',{x:x+width/2,y:y+27,'text-anchor':'middle'},contact?'读 '+bit(contact.raw)+' / '+(contact.closed===null?'未知':contact.closed?'闭合':'断开'):'读 ?');
            item('text',{x:x+width/2,y:y+42,'text-anchor':'middle'},(isBlocker?'断点 · ':'')+(contact?(contact.powered===null?'未知':contact.powered?'导通':contact.closed?'前级阻断':'此处断开'):emptyContact));
          }
        }
        const block=!['coil','SET','RESET'].includes(n.kind);
        add('path',{d:'M530 '+(44+(n.branches.length-1)*96)+'V44H'+(block?550:568),class:evidence.result?'energized':'wire'});
        const powered=arithmetic(n.kind)?!!evidence.output:evidence.output?.after;
        add('path',{d:'M'+(block?614:596)+' 44H628',class:powered?'energized':'wire'});
        if(numeric(n.kind)){
          add('rect',{x:550,y:27,width:64,height:66,rx:4,class:evidence.result?'energized':'wire'});
          add('text',{x:582,y:47,'text-anchor':'middle'},n.kind);
          add('text',{x:582,y:68,'text-anchor':'middle'},evidence.status==='skipped'?'保持':bit(evidence.output?.after));
        }
        else if(block){const q=evidence.pins?.find(pin=>pin.name.toUpperCase()===(n.instance+'.Q').toUpperCase());add('rect',{x:550,y:27,width:64,height:66,rx:4,class:q?.after?'energized':'wire'});add('text',{x:582,y:47,'text-anchor':'middle'},n.kind);add('text',{x:582,y:68,'text-anchor':'middle'},'Q '+(q?bit(q.before)+' → '+bit(q.after):'?'));}
        else{add('circle',{cx:582,cy:44,r:14,class:evidence.output?.after?'energized':'wire'});if(n.kind!=='coil')add('text',{x:582,y:49,'text-anchor':'middle'},n.kind==='SET'?'S':'R');add('text',{x:582,y:75,'text-anchor':'middle'},evidence.output?bit(evidence.output.before)+' → '+bit(evidence.output.after):'?');}
        const outputLabel=add('text',{x:582,y:20,'text-anchor':'middle','aria-label':n.output},n.output.length>12?n.output.slice(0,11)+'…':n.output);const outputTitle=window.document.createElementNS(ns,'title');outputTitle.textContent=n.output;outputLabel.append(outputTitle);
        if(focused)svg.querySelector('[data-contact="'+focused+'"]')?.focus({preventScroll:true});
      }
    }
    function bind(source,success=true){
      invalidate();
      try{const generated=generate(document);if(success&&generated.source===source){active=generated;sourceMap=generated.map;message.textContent=generated.warnings.join('；')||'图与编译源码已绑定。可用网络单步观察执行证据。';}}catch{}
      paint(latest);onBindingChange();
    }
    function editorState(){return {document:clone(document),undo:clone(undo),redo:clone(redo),example:choose.value,bound:Boolean(active)};}
    function restoreEditor(state){
      document=clone(state.document);undo=clone(state.undo);redo=clone(state.redo);
      if(examples.length&&state.example){choose.value=state.example;choose.onchange();}
      invalidate();draw();message.textContent='';
    }
    function restore(value){
      generate(value,{draft:true});
      const next=clone(value);
      for(const network of next.networks)if(network.canvas){try{network.branches=canvas.branches(network.canvas);}catch{}}
      restoreEditor({document:next,undo:[],redo:[],example:examples.find(e=>sameLogic(e.document,value))?.id});
    }
    draw();return{paint,bind,loadExample,newDraft,loadDraft,editorState,restoreEditor,restore,compile:()=>build(true),setBusy(value){body.disabled=value;for(const editor of canvases)editor.setBusy(value);for(const contact of list.querySelectorAll('.ld-diagram-contact')){contact.setAttribute('tabindex',value?-1:0);contact.setAttribute('aria-disabled',String(value));}},example:()=>active?examples.find(example=>sameLogic(example.document,document)):null,bound:()=>Boolean(active),endLines:()=>active?Object.values(active.networks).map(n=>n.last):[],clear(){invalidate();paint(latest);},document:()=>clone(document)};
  }
  return{initial,generate,evidenceFor,explainFor,mount};
});
