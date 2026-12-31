/* Editable directed ladder wiring. Coordinates never determine electrical order. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PlcLadderCanvas=api;})(globalThis,()=>{
  'use strict';
  let copied=null;
  function fromNetwork(network){
    const nodes=[{id:'left',kind:'left',x:40,y:80},{id:'output',kind:'output',x:860,y:80},{id:'right',kind:'right',x:1040,y:80}],edges=[];
    network.branches.forEach((branch,bi)=>{let previous='left';branch.forEach((c,ci)=>{const id='c'+bi+'_'+ci;nodes.push({id,kind:'contact',name:c.name,nc:c.nc,x:180+ci*110,y:80+bi*100});edges.push({from:previous,to:id});previous=id;});edges.push({from:previous,to:'output'});});
    edges.push({from:'output',to:'right'});return{version:1,nodes,edges};
  }
  function branches(graph,draft=false){
    if(graph?.version!==1||!Array.isArray(graph.nodes)||!Array.isArray(graph.edges)||graph.nodes.length>64||graph.edges.length>128)throw new Error('画布数据无效或超过 64 元件 / 128 连线');
    const nodes=new Map(),next=new Map(),incoming=new Map(),pairs=new Set();
    for(const node of graph.nodes){
      if(typeof node.id!=='string'||!node.id||nodes.has(node.id)||!['left','right','output','contact','junction'].includes(node.kind)||!Number.isFinite(node.x)||!Number.isFinite(node.y)||node.x<20||node.x>1160||node.y<40||node.y>760)throw new Error('画布元件 ID、类型或位置无效');
      nodes.set(node.id,node);next.set(node.id,[]);incoming.set(node.id,[]);
    }
    const one=kind=>{const found=graph.nodes.filter(n=>n.kind===kind);if(found.length!==1)throw new Error('每个网络需要一个 '+kind+' 元件');return found[0].id;};
    const left=one('left'),right=one('right'),output=one('output');
    for(const edge of graph.edges){
      const key=JSON.stringify([edge.from,edge.to]);
      if(!nodes.has(edge.from)||!nodes.has(edge.to)||edge.from===edge.to||pairs.has(key))throw new Error('连线端点无效、自连接或重复');
      if(!draft&&(edge.to===left||edge.from===right||edge.from===output&&edge.to!==right||edge.to===right&&edge.from!==output))throw new Error('母线 / 输出接线方向无效，输出必须连接右母线');
      pairs.add(key);next.get(edge.from).push(edge.to);incoming.get(edge.to).push(edge.from);
    }
    if(draft)return;
    const visited=new Set(),stack=new Set();
    function cycle(id){if(stack.has(id))throw new Error('连线形成回路，请断开回接线');if(visited.has(id))return;stack.add(id);for(const to of next.get(id))cycle(to);stack.delete(id);visited.add(id);}
    for(const id of nodes.keys())cycle(id);
    const reach=(start,links)=>{const seen=new Set();function walk(id){if(seen.has(id))return;seen.add(id);for(const to of links.get(id))walk(to);}walk(start);return seen;};
    const powered=reach(left,next),finished=reach(right,incoming);
    for(const node of graph.nodes)if(!powered.has(node.id)||!finished.has(node.id))throw new Error('存在未连接元件或悬空支路：'+(node.name||node.id));
    const paths=[];
    function walk(id,path){
      if(id===output){if(!path.length)throw new Error('母线到输出之间至少需要一个触点');if(paths.length>=6)throw new Error('最多支持 6 条导通路径');paths.push(path);return;}
      const node=nodes.get(id),updated=node.kind==='contact'?[...path,{name:node.name,nc:node.nc}]:path;
      if(updated.length>6)throw new Error('每条导通路径最多 6 个触点');
      for(const to of next.get(id))walk(to,updated);
    }
    walk(left,[]);return paths;
  }
  function fragment(graph,ids){
    const selected=new Set(ids),nodes=graph.nodes.filter(n=>selected.has(n.id)&&['contact','junction'].includes(n.kind)).map(n=>({...n}));
    const copiedIds=new Set(nodes.map(n=>n.id));
    return{nodes,edges:graph.edges.filter(e=>copiedIds.has(e.from)&&copiedIds.has(e.to)).map(e=>({...e}))};
  }
  function paste(graph,block){
    if(!block?.nodes.length)return[];
    if(graph.nodes.length+block.nodes.length>64||graph.edges.length+block.edges.length>128)throw new Error('粘贴后超过 64 元件 / 128 连线限制');
    const mapping=new Map(),used=new Set(graph.nodes.map(n=>n.id));
    const dx=Math.min(40,1160-Math.max(...block.nodes.map(n=>n.x))),dy=Math.min(40,760-Math.max(...block.nodes.map(n=>n.y)));
    for(const node of block.nodes){let i=1;while(used.has('c'+i))i++;const id='c'+i;used.add(id);mapping.set(node.id,id);graph.nodes.push({...node,id,x:node.x+dx,y:node.y+dy});}
    for(const edge of block.edges)graph.edges.push({...edge,from:mapping.get(edge.from),to:mapping.get(edge.to)});
    return Array.from(mapping.values());
  }
  function monitoring(graph,evidence){
    const nodes=Object.create(null),edges={},usable=['done','partial','skipped'].includes(evidence?.status),result=()=>({nodes:Object.fromEntries(Object.entries(nodes)),edges});
    if(!usable)return result();
    // Path order is the same DFS order used by branches() and the generated ST.
    try{branches(graph);}catch{return result();}
    const byId=new Map(graph.nodes.map(n=>[n.id,n])),next=new Map(graph.nodes.map(n=>[n.id,[]]));
    graph.edges.forEach((e,i)=>next.get(e.from).push({to:e.to,index:i}));
    const left=graph.nodes.find(n=>n.kind==='left').id;let bi=0;
    const merge=(previous,value)=>previous===true||value===true?true:previous===null||value===null?null:previous===undefined?value:previous;
    function path(id,steps){
      const node=byId.get(id);
      if(node.kind==='output'){
        const observed=evidence.branches?.[bi++];if(!observed)return;let ci=0,power=true;
        for(const step of steps){
          const item=byId.get(step.id);
          if(item.kind==='contact'){
            const contact=observed.contacts[ci++];power=contact?.powered??null;
            const entry=nodes[item.id]||{};nodes[item.id]={raw:contact?.raw??null,closed:contact?.closed??null,powered:merge(entry.powered,power)};
          }
          edges[step.edge]=merge(edges[step.edge],power);
        }
        const after=evidence.output?.after;
        const powered=typeof after==='number'?true:evidence.status==='skipped'?false:after??null;
        nodes[id]={powered};
        for(const edge of next.get(id))edges[edge.index]=powered;
        return;
      }
      for(const edge of next.get(id))path(edge.to,[...steps,{id,edge:edge.index}]);
    }
    path(left,[]);return result();
  }
  function mount(host,network,change,isBusy,ui={}){
    const dom=host.ownerDocument,ns='http://www.w3.org/2000/svg';
    let ids=new Set(ui.ids||[]),edgeIndex=null,pending=null,tool=null,drag=null,wiring=null,pan=null,marquee=null;
    let ignoreClick=false,suppressFocus=false,zoom=ui.zoom||1,latestEvidence=null;
    const graph=()=>network.canvas||fromNetwork(network);
    const html=(tag,text)=>{const node=dom.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
    const toolbar=html('div');toolbar.className='ld-actions ld-palette';
    const status=html('p');status.className='hint';status.setAttribute('role','status');
    const viewport=html('div');viewport.className='ld-canvas-viewport';viewport.tabIndex=0;viewport.setAttribute('aria-label',network.id+' 画布滚动区');
    const svg=dom.createElementNS(ns,'svg');svg.classList.add('ld-canvas');svg.tabIndex=0;svg.setAttribute('viewBox','0 0 1200 800');svg.setAttribute('aria-label',network.id+' 自由接线画布');svg.setAttribute('role','group');
    viewport.append(svg);
    const properties=html('div');properties.className='ld-actions ld-canvas-properties';
    const help=html('p','Shift / Ctrl 点击多选，拖动空白处框选；中键或空格拖动平移，Ctrl+滚轮缩放。监视文字与高亮来自本次指令证据，修改后重新编译。');help.className='hint';
    const addButton=(label,action)=>{const b=html('button',label);b.type='button';b.onclick=action;toolbar.append(b);return b;};
    const edit=fn=>{if(isBusy())return;change(()=>{network.canvas=network.canvas||fromNetwork(network);fn(network.canvas);try{network.branches=branches(network.canvas);}catch{}});};
    const kinds=[['contact','常开触点'],['nc','常闭触点'],['junction','接线节点']];
    let draggingKind=null;
    for(const[kind,label]of kinds){
      const b=addButton('拖入'+label,()=>{tool=kind;pending=null;status.textContent='点击画布空白处放置'+label;});
      b.draggable=true;
      let press=null;
      const stopPress=()=>{
        if(!press)return null;
        const p=press;press=null;
        window.removeEventListener('pointermove',onMove);window.removeEventListener('pointerup',onUp);window.removeEventListener('pointercancel',onCancel);
        return p;
      };
      const onMove=ev=>{if(press&&Math.abs(ev.clientX-press.x)+Math.abs(ev.clientY-press.y)>8)press.moved=true;};
      const onUp=ev=>{
        const p=stopPress();if(!p||!p.moved||p.native)return;
        const rect=viewport.getBoundingClientRect();
        if(ev.clientX>=rect.left&&ev.clientX<=rect.right&&ev.clientY>=rect.top&&ev.clientY<=rect.bottom){ev.preventDefault();place(kind,point(ev));}
      };
      const onCancel=()=>{stopPress();};
      b.ondragstart=e=>{
        if(press)press.native=true;
        if(isBusy()){e.preventDefault();return;}
        draggingKind=kind;
        try{e.dataTransfer.setData('application/x-plc-component',kind);e.dataTransfer.setData('text/plain',kind);e.dataTransfer.effectAllowed='copy';}catch{}
        e.stopPropagation();
      };
      b.ondragend=()=>{draggingKind=null;};
      b.addEventListener('pointerdown',e=>{
        if(isBusy()||e.button!==0)return;
        if(press)stopPress();
        press={x:e.clientX,y:e.clientY,moved:false,native:false};
        window.addEventListener('pointermove',onMove);window.addEventListener('pointerup',onUp);window.addEventListener('pointercancel',onCancel);
      });
    }
    addButton('删除所选',remove);addButton('取消接线',()=>{pending=null;tool=null;draw();});
    addButton('缩小',()=>setZoom(zoom-.25));addButton('放大',()=>setZoom(zoom+.25));
    addButton('适应窗口',fit);addButton('100%',()=>setZoom(1));
    addButton('水平对齐',()=>align('y'));addButton('垂直对齐',()=>align('x'));
    host.append(toolbar,viewport,properties,help,status);
    let space=false;
    function size(){svg.style.width=1200*zoom+'px';svg.style.height=800*zoom+'px';svg.dataset.zoom=String(zoom);}
    function setZoom(value,anchor){
      const before=zoom;zoom=Math.round(Math.max(.25,Math.min(2,value))*100)/100;
      const x=anchor?.x??viewport.clientWidth/2,y=anchor?.y??viewport.clientHeight/2;
      const sx=(viewport.scrollLeft+x)/before,sy=(viewport.scrollTop+y)/before;size();
      viewport.scrollLeft=sx*zoom-x;viewport.scrollTop=sy*zoom-y;
    }
    function fit(){zoom=Math.max(.1,Math.min(1,(viewport.clientWidth-4)/1200));size();viewport.scrollLeft=0;viewport.scrollTop=0;}
    function point(e){
      let local;
      try{const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const matrix=svg.getScreenCTM();if(!matrix)throw new Error('no matrix');local=p.matrixTransform(matrix.inverse());}
      catch{const rect=svg.getBoundingClientRect();local={x:(e.clientX-rect.left)*1200/Math.max(1,rect.width),y:(e.clientY-rect.top)*800/Math.max(1,rect.height)};}
      return{x:Math.max(20,Math.min(1160,Math.round(local.x/20)*20)),y:Math.max(40,Math.min(760,Math.round(local.y/20)*20))};
    }
    function place(kind,p){
      if(!kinds.some(k=>k[0]===kind))return;
      if(graph().nodes.length>=64){status.textContent='每个网络最多 64 个元件';return;}
      edit(g=>{let i=1;while(g.nodes.some(n=>n.id==='c'+i))i++;const id='c'+i;g.nodes.push({id,kind:kind==='nc'?'contact':kind,name:'xInput'+i,nc:kind==='nc',...p});ids=new Set([id]);edgeIndex=null;});
    }
    function dragged(e){
      if(draggingKind)return draggingKind;
      try{return e.dataTransfer?.getData('application/x-plc-component')||e.dataTransfer?.getData('text/plain')||'';}catch{return '';}
    }
    viewport.ondragenter=e=>{if(!isBusy())e.preventDefault();};
    viewport.ondragover=e=>{if(isBusy())return;e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect='copy';};
    viewport.ondrop=e=>{const kind=dragged(e);if(!kind)return;e.preventDefault();e.stopPropagation();draggingKind=null;place(kind,point(e));};
    function remove(){
      if(isBusy())return;
      const removable=new Set(graph().nodes.filter(n=>ids.has(n.id)&&['contact','junction'].includes(n.kind)).map(n=>n.id));
      if(edgeIndex===null&&!removable.size)return;
      edit(g=>{if(edgeIndex!==null){g.edges.splice(edgeIndex,1);edgeIndex=null;return;}g.nodes=g.nodes.filter(n=>!removable.has(n.id));g.edges=g.edges.filter(e=>!removable.has(e.from)&&!removable.has(e.to));ids.clear();});
    }
    function duplicate(block){
      if(!block?.nodes.length)return;
      if(graph().nodes.length+block.nodes.length>64||graph().edges.length+block.edges.length>128){status.textContent='粘贴后超过 64 元件 / 128 连线限制';return;}
      edit(g=>{ids=new Set(paste(g,block));edgeIndex=null;});
    }
    function align(axis){const chosen=Array.from(ids,id=>graph().nodes.find(n=>n.id===id)).filter(Boolean);if(chosen.length<2)return;const value=chosen[0][axis];edit(g=>{for(const n of g.nodes)if(ids.has(n.id))n[axis]=value;});}
    function shift(items,dx,dy){
      dx=Math.max(20-Math.min(...items.map(n=>n.x)),Math.min(1160-Math.max(...items.map(n=>n.x)),dx));
      dy=Math.max(40-Math.min(...items.map(n=>n.y)),Math.min(760-Math.max(...items.map(n=>n.y)),dy));
      return{dx,dy};
    }
    function move(dx,dy){const items=graph().nodes.filter(n=>ids.has(n.id));if(!items.length)return;const delta=shift(items,dx,dy);if(!delta.dx&&!delta.dy)return;edit(g=>{for(const n of g.nodes)if(ids.has(n.id)){n.x+=delta.dx;n.y+=delta.dy;}});}
    function pin(id,side){
      if(isBusy())return;
      if(!pending){pending={id,side};draw();return;}
      if(pending.side===side||pending.id===id){status.textContent='请选择不同元件的相反方向端子';return;}
      const edge=side==='in'?{from:pending.id,to:id}:{from:id,to:pending.id};
      if(graph().edges.some(e=>e.from===edge.from&&e.to===edge.to)){pending=null;draw();status.textContent='这两个端子已连接';return;}
      if(graph().edges.length>=128){status.textContent='每个网络最多 128 条连线';return;}
      pending=null;edit(g=>g.edges.push(edge));
    }
    function mark(){
      for(const group of svg.querySelectorAll('[data-node]')){const selected=ids.has(group.dataset.node);group.classList.toggle('selected',selected);group.setAttribute('aria-pressed',String(selected));}
      for(const edge of svg.querySelectorAll('[data-edge]'))edge.classList.toggle('selected',Number(edge.dataset.edge)===edgeIndex);
      showProperties();
    }
    function select(id,additive=false){
      if(additive){if(ids.has(id))ids.delete(id);else ids.add(id);}else if(!ids.has(id))ids=new Set([id]);
      edgeIndex=null;mark();
    }
    function draw(){
      const focusedId=svg.contains(dom.activeElement)?dom.activeElement.closest('[data-node]')?.dataset.node:null;
      svg.replaceChildren();const g=graph(),nodes=new Map(g.nodes.map(n=>[n.id,n]));
      const add=(tag,attrs,text,parent=svg)=>{const node=dom.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))node.setAttribute(k,v);if(text!==undefined)node.textContent=text;parent.append(node);return node;};
      for(const[ei,e]of g.edges.entries()){
        const a=nodes.get(e.from),b=nodes.get(e.to);if(!a||!b)continue;const x=a.x+40,tx=b.x-40,mid=(x+tx)/2;
        const path=add('path',{d:'M'+x+' '+a.y+'H'+mid+'V'+b.y+'H'+tx,class:'ld-canvas-wire',tabindex:0,role:'button','aria-label':'连线 '+e.from+' → '+e.to,'data-edge':ei});
        const choose=()=>{if(isBusy())return;ids.clear();edgeIndex=ei;mark();};
        path.onclick=choose;path.onfocus=choose;
        path.onkeydown=ev=>{if(isBusy())return;if(ev.key==='Delete'||ev.key==='Backspace'){ev.preventDefault();choose();remove();}else if(ev.key==='Enter'){choose();}};
      }
      for(const n of g.nodes){
        const group=add('g',{transform:'translate('+n.x+' '+n.y+')',class:'ld-canvas-node','data-node':n.id,tabindex:0,role:'button','aria-label':(n.kind==='contact'?n.nc?'常闭触点 ':'常开触点 ':n.kind+' ')+(n.name||network.output)});
        add('rect',{x:-40,y:-30,width:80,height:60,rx:6,class:'ld-canvas-hit'},undefined,group);
        const shape=d=>add('path',{d,class:'ld-canvas-symbol'},undefined,group);
        if(n.kind==='contact')shape('M-40 0H-12M12 0H40M-12 -14V14M12 -14V14'+(n.nc?'M-16 17L16 -17':''));
        else if(n.kind==='output'){shape('M-40 0H-18M18 0H40');if(['coil','SET','RESET'].includes(network.kind)){add('circle',{r:18,class:'ld-canvas-symbol'},undefined,group);if(network.kind!=='coil')add('text',{y:5,'text-anchor':'middle'},network.kind==='SET'?'S':'R',group);}else{add('rect',{x:-25,y:-18,width:50,height:36,class:'ld-canvas-symbol'},undefined,group);add('text',{y:4,'text-anchor':'middle'},network.kind,group);}}
        else if(n.kind==='junction'){shape('M-40 0H40');add('circle',{r:5,class:'ld-canvas-junction'},undefined,group);}
        else shape('M0 -28V28M-40 0H40');
        const label=n.kind==='contact'?n.name:n.kind==='output'?network.output:n.kind==='left'?'左母线':n.kind==='right'?'右母线':'接线节点';
        add('text',{y:-38,'text-anchor':'middle'},label?.length>14?label.slice(0,13)+'…':label,group);add('title',{},label,group);
        if(['contact','output'].includes(n.kind))add('text',{y:45,'text-anchor':'middle',class:'ld-canvas-reading'},'尚无执行证据',group);
        for(const side of n.kind==='left'?['out']:n.kind==='right'?['in']:['in','out']){
          const terminal=add('circle',{cx:side==='in'?-40:40,cy:0,r:7,class:'ld-canvas-terminal'+(pending?.id===n.id&&pending.side===side?' pending':''),'data-pin':side,tabindex:0,role:'button','aria-label':n.id+' '+(side==='in'?'输入端子':'输出端子')},undefined,group);
          terminal.onclick=e=>{e.stopPropagation();pin(n.id,side);};
          terminal.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();svg.focus({preventScroll:true});pin(n.id,side);}};
        }
        group.onfocus=()=>{if(!suppressFocus&&!isBusy()){select(n.id);}};
        group.onpointerdown=e=>{
          if(isBusy()||e.button!==0||space)return;e.preventDefault();
          select(n.id,e.shiftKey||e.ctrlKey||e.metaKey);suppressFocus=true;group.focus({preventScroll:true});suppressFocus=false;
          if(!ids.has(n.id))return;
          drag={start:point(e),items:g.nodes.filter(item=>ids.has(item.id)).map(item=>({...item})),delta:{dx:0,dy:0}};
          svg.setPointerCapture(e.pointerId);
        };
        group.onkeydown=e=>{
          if(isBusy()||e.target!==group)return;
          if(e.key==='Enter'){select(n.id);showProperties();}
        };
      }
      mark();paint(latestEvidence);
      try{branches(g);status.textContent=pending?'请选择另一端子；Esc 取消':'接线完整，可编译。选中 '+ids.size+' 个元件。';}catch(e){status.textContent=pending?'请选择另一端子；Esc 取消。'+e.message:e.message;}
      if(focusedId)Array.from(svg.querySelectorAll('[data-node]')).find(item=>item.dataset.node===focusedId)?.focus({preventScroll:true});
    }
    function showProperties(){
      properties.replaceChildren();if(edgeIndex!==null){properties.append(html('span','已选择连线，Delete 删除'));return;}
      const chosen=graph().nodes.filter(n=>ids.has(n.id));if(!chosen.length)return;
      properties.append(html('span',chosen.length>1?'已选择 '+chosen.length+' 个元件':'所选：'+chosen[0].id));
      if(chosen.length!==1||chosen[0].kind!=='contact')return;const n=chosen[0];
      const input=html('input');input.value=n.name;input.setAttribute('aria-label',network.id+' 画布触点变量');input.onchange=()=>edit(g=>g.nodes.find(v=>v.id===n.id).name=input.value.trim());
      const toggle=html('button',n.nc?'改为常开':'改为常闭');toggle.type='button';toggle.onclick=()=>edit(g=>{const v=g.nodes.find(v=>v.id===n.id);v.nc=!v.nc;});properties.append(input,toggle);
    }
    function paint(evidence){
      latestEvidence=evidence;const values=monitoring(graph(),evidence);
      for(const group of svg.querySelectorAll('[data-node]')){
        const value=Object.hasOwn(values.nodes,group.dataset.node)?values.nodes[group.dataset.node]:undefined;group.classList.toggle('ld-powered',value?.powered===true);group.classList.toggle('ld-closed',value?.closed===true);
        const reading=group.querySelector('.ld-canvas-reading');if(!reading)continue;
        reading.textContent=!value?'尚无执行证据':value.raw!==undefined?'读 '+(value.raw===null?'?':Number(value.raw))+' / '+(value.closed===null?'未知':value.closed?'闭合':'断开')+' / '+(value.powered===null?'未知':value.powered?'导通':'阻断'):evidence.status==='skipped'?'保持原值':'写 '+(evidence.output?Number(evidence.output.after):'?');
      }
      for(const path of svg.querySelectorAll('[data-edge]')){const value=values.edges[path.dataset.edge];path.classList.toggle('ld-powered',value===true);path.dataset.power=value===true?'on':value===false?'off':'unknown';}
    }
    function cancel(){pending=null;tool=null;drag=null;wiring=null;pan=null;marquee=null;space=false;svg.classList.remove('ld-panning');svg.focus({preventScroll:true});draw();}
    host.onkeydown=e=>{
      const text=e.target.matches('input,textarea,select')||e.target.isContentEditable;if(text||isBusy())return;
      if(e.key==='Escape'){e.preventDefault();cancel();return;}
      if(e.key===' '&&svg.contains(e.target)){e.preventDefault();space=true;svg.classList.add('ld-panning');return;}
      const command=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();
      if(command&&key==='a'){e.preventDefault();ids=new Set(graph().nodes.filter(n=>['contact','junction'].includes(n.kind)).map(n=>n.id));edgeIndex=null;mark();return;}
      if(command&&(key==='c'||key==='x')){e.preventDefault();const block=fragment(graph(),ids);if(block.nodes.length){copied=block;if(key==='x')remove();else status.textContent='已复制 '+block.nodes.length+' 个元件及内部连线';}return;}
      if(command&&key==='v'){e.preventDefault();duplicate(copied);return;}
      if(command&&key==='d'){e.preventDefault();duplicate(fragment(graph(),ids));return;}
      if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove();return;}
      if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const step=e.shiftKey?100:20;move(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0,e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0);}
    };
    host.onkeyup=e=>{if(e.key===' '){space=false;svg.classList.remove('ld-panning');}};
    host.addEventListener('focusout',e=>{if(!host.contains(e.relatedTarget)){space=false;svg.classList.remove('ld-panning');}});
    viewport.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey)||isBusy())return;e.preventDefault();const rect=viewport.getBoundingClientRect();setZoom(zoom+(e.deltaY<0?.1:-.1),{x:e.clientX-rect.left,y:e.clientY-rect.top});},{passive:false});
    svg.addEventListener('pointerdown',e=>{
      if(isBusy())return;
      if(e.button===1||e.button===0&&space){e.preventDefault();e.stopImmediatePropagation();pan={x:e.clientX,y:e.clientY,left:viewport.scrollLeft,top:viewport.scrollTop};svg.setPointerCapture(e.pointerId);return;}
      const terminal=e.target.closest('[data-pin]');
      if(terminal&&e.button===0){e.preventDefault();e.stopImmediatePropagation();svg.focus({preventScroll:true});wiring={id:terminal.closest('[data-node]').dataset.node,side:terminal.dataset.pin,start:point(e),moved:false};svg.setPointerCapture(e.pointerId);return;}
      if(e.target===svg&&e.button===0&&!tool&&!pending){e.preventDefault();svg.focus({preventScroll:true});marquee={start:point(e),end:point(e),base:e.shiftKey?new Set(ids):new Set(),moved:false};svg.setPointerCapture(e.pointerId);}
    },true);
    svg.onpointermove=e=>{
      if(isBusy())return;
      if(pan){viewport.scrollLeft=pan.left+pan.x-e.clientX;viewport.scrollTop=pan.top+pan.y-e.clientY;return;}
      const p=point(e);
      if(wiring){
        if(Math.abs(p.x-wiring.start.x)+Math.abs(p.y-wiring.start.y)<10)return;wiring.moved=true;
        let line=svg.querySelector('.ld-wire-preview');if(!line){line=dom.createElementNS(ns,'path');line.setAttribute('class','ld-canvas-wire ld-wire-preview');line.style.pointerEvents='none';svg.append(line);}
        line.setAttribute('d','M'+wiring.start.x+' '+wiring.start.y+'H'+p.x+'V'+p.y);return;
      }
      if(drag){
        drag.delta=shift(drag.items,p.x-drag.start.x,p.y-drag.start.y);
        for(const n of drag.items){const group=Array.from(svg.querySelectorAll('[data-node]')).find(g=>g.dataset.node===n.id);group?.setAttribute('transform','translate('+(n.x+drag.delta.dx)+' '+(n.y+drag.delta.dy)+')');}
        const moved=new Set(drag.items.map(n=>n.id)),positions=new Map(graph().nodes.map(n=>[n.id,{x:n.x+(moved.has(n.id)?drag.delta.dx:0),y:n.y+(moved.has(n.id)?drag.delta.dy:0)}]));
        graph().edges.forEach((edge,i)=>{const a=positions.get(edge.from),b=positions.get(edge.to),x=a.x+40,tx=b.x-40,mid=(x+tx)/2;svg.querySelector('[data-edge="'+i+'"]')?.setAttribute('d','M'+x+' '+a.y+'H'+mid+'V'+b.y+'H'+tx);});
        return;
      }
      if(marquee){
        marquee.end=p;marquee.moved=Math.abs(p.x-marquee.start.x)+Math.abs(p.y-marquee.start.y)>10;
        let rect=svg.querySelector('.ld-selection-box');if(!rect){rect=dom.createElementNS(ns,'rect');rect.setAttribute('class','ld-selection-box');svg.append(rect);}
        const x=Math.min(p.x,marquee.start.x),y=Math.min(p.y,marquee.start.y),width=Math.abs(p.x-marquee.start.x),height=Math.abs(p.y-marquee.start.y);
        for(const[k,v]of Object.entries({x,y,width,height}))rect.setAttribute(k,v);
        ids=new Set(marquee.base);for(const n of graph().nodes)if(n.x>=x&&n.x<=x+width&&n.y>=y&&n.y<=y+height)ids.add(n.id);edgeIndex=null;mark();
      }
    };
    svg.onpointerup=e=>{
      if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);
      if(pan){pan=null;ignoreClick=true;return;}
      if(wiring){
        const start=wiring;wiring=null;const target=dom.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pin]');svg.querySelector('.ld-wire-preview')?.remove();ignoreClick=true;
        if(start.moved){pending={id:start.id,side:start.side};if(target&&svg.contains(target))pin(target.closest('[data-node]').dataset.node,target.dataset.pin);else draw();}else pin(start.id,start.side);return;
      }
      if(drag){const moved=drag;drag=null;if(moved.delta.dx||moved.delta.dy)edit(g=>{for(const n of g.nodes)if(moved.items.some(item=>item.id===n.id)){n.x+=moved.delta.dx;n.y+=moved.delta.dy;}});else mark();ignoreClick=true;return;}
      if(marquee){const moved=marquee.moved;marquee=null;svg.querySelector('.ld-selection-box')?.remove();if(!moved){ids.clear();edgeIndex=null;mark();}ignoreClick=true;}
    };
    svg.onpointercancel=()=>cancel();
    svg.onclick=e=>{if(ignoreClick){ignoreClick=false;e.stopPropagation();return;}if(e.target===svg&&tool){const kind=tool;tool=null;place(kind,point(e));}};
    // Suppress the click synthesized after a captured pointer gesture.
    svg.addEventListener('click',e=>{if(ignoreClick){ignoreClick=false;e.stopImmediatePropagation();e.preventDefault();}},true);
    size();draw();
    return{
      id:network.id,paint,
      restoreFocus(){
        viewport.scrollLeft=ui.scrollLeft||0;viewport.scrollTop=ui.scrollTop||0;
        if(ui.focusCanvas)svg.focus({preventScroll:true});
        if(ui.focusId)Array.from(svg.querySelectorAll('[data-node]')).find(node=>node.dataset.node===ui.focusId)?.focus({preventScroll:true});
      },
      state:()=>({ids:Array.from(ids),zoom,scrollLeft:viewport.scrollLeft,scrollTop:viewport.scrollTop,focusCanvas:host.contains(dom.activeElement)&&!dom.activeElement.matches('input,select,textarea'),focusId:svg.contains(dom.activeElement)?Array.from(ids)[0]||dom.activeElement.closest('[data-node]')?.dataset.node:null}),
      setBusy(value){
        if(value){pending=null;tool=null;drag=null;wiring=null;pan=null;marquee=null;space=false;svg.classList.remove('ld-panning');svg.querySelector('.ld-wire-preview')?.remove();svg.querySelector('.ld-selection-box')?.remove();for(const pin of svg.querySelectorAll('.pending'))pin.classList.remove('pending');}
        svg.tabIndex=value?-1:0;viewport.tabIndex=value?-1:0;
        for(const node of svg.querySelectorAll('[tabindex]')){node.setAttribute('tabindex',value?-1:0);node.setAttribute('aria-disabled',String(value));}
      }
    };
  }
  return{fromNetwork,branches,fragment,paste,monitoring,mount};
});
