// The arm camera projects the native joint positions (0.1 mm) into the work cell.
function mountAxisScene(svg) {
  const $=id=>document.getElementById(id);
  const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const set=(id,attrs)=>{for(const [key,value] of Object.entries(attrs)) $(id).setAttribute(key,value);};
  const green='#60efc6', amber='#ffc16b', dim='#5c7086';
  const motor=svg('g',{id:'motor-scene',hidden:'',fill:'#dcebf8','font-size':17});
  const arm=svg('g',{id:'arm-scene',hidden:'',fill:'#dcebf8','font-size':16});
  $('scene').append(motor,arm);
  const bolt=(x,y)=>`<circle cx="${x}" cy="${y}" r="4" fill="#142336" stroke="#bfccda"/><path d="M${x-2} ${y+1}l4 -2" stroke="#c3d4e5"/>`;
  motor.innerHTML=`
    <defs>
      <pattern id="thread" width="13" height="20" patternUnits="userSpaceOnUse"><path d="M0 0L13 20" stroke="#35495b" stroke-width="4"/><path d="M3 0L16 20" stroke="#edf6fd" stroke-width="2"/></pattern>
      <radialGradient id="hub"><stop stop-color="#f9feff"/><stop offset=".7" stop-color="#8499ae"/><stop offset="1" stop-color="#3d546a"/></radialGradient>
    </defs>
    <text id="motor-title" x="30" y="40" font-size="21" font-weight="bold"/>
    <text id="axis-position-label" x="30" y="75"/>
    <g id="screw-stage">
      <path d="M28 293H662L630 311H48Z" fill="#07101b"/>
      <rect x="167" y="265" width="496" height="32" rx="4" fill="url(#alloy)"/>
      <path d="M175 281H655" stroke="#263e50" stroke-width="7"/>
      ${repeat(8,i=>bolt(191+i*63,281))}
      <rect x="32" y="165" width="119" height="84" rx="9" fill="url(#paint)"/>
      <rect x="24" y="171" width="26" height="72" rx="7" fill="url(#steel)"/>
      ${repeat(8,i=>`<path d="M55 ${177+i*9}h80" stroke="#123449" stroke-width="4"/>`)}
      <rect x="65" y="190" width="62" height="34" rx="3" fill="#172739" stroke="#b1c6dc"/><text x="78" y="213">M2</text>
      <path d="M40 171V145Q40 129 58 129H139" fill="none" stroke="#080f18" stroke-width="8"/>
      <text x="26" y="113" fill="#9fbad3">编码器反馈</text>
      <rect x="143" y="156" width="13" height="103" fill="url(#post)"/>
      <rect x="156" y="198" width="485" height="20" fill="url(#shaft)"/>
      <rect x="221" y="198" width="398" height="20" fill="url(#thread)"/>
      <rect x="165" y="188" width="31" height="40" rx="3" fill="url(#alloy)"/><path d="M180 188v40" stroke="#cf902e" stroke-width="7"/>
      ${[201,607].map(x=>`<g transform="translate(${x} 0)"><rect y="165" width="36" height="101" rx="5" fill="url(#paint)"/>${bolt(18,179)}${bolt(18,250)}</g>`).join('')}
      <rect x="231" y="238" width="379" height="12" fill="url(#shaft)"/>
      <path d="M273 139H567" stroke="#8aa0ba"/>
      ${repeat(11,i=>`<path d="M${273+i*29.4} 139v${i%5?6:12}" stroke="#a7bdd1" stroke-width="2"/>`)}
      <path id="axis-target" d="M-8 121H8L0 136Z" fill="#ffbd60"/>
      <g id="slide"><rect id="servo-carriage" x="-37" y="177" width="74" height="75" rx="5" fill="url(#alloy)"/>
        <rect x="-45" y="164" width="90" height="15" rx="2" fill="#f6a23d"/><rect x="-26" y="193" width="52" height="30" rx="3" fill="#304860"/>
        <path d="M0 164V144" stroke="#5bffe0" stroke-width="4"/>${bolt(-28,186)}${bolt(28,240)}
        <text x="0" y="214" text-anchor="middle">滑台</text></g>
      <circle id="home-switch" cx="219" cy="208" r="7"/><circle id="end-switch" cx="625" cy="208" r="7"/>
      <text x="31" y="348" fill="#ffbd60" id="target-mm"/><text x="252" y="348" fill="#5bffe0" id="actual-mm"/><text x="466" y="348" id="axis-error"/>
    </g>
    <g id="step-stage">
      <g transform="translate(175 225)">
        <rect x="-106" y="-106" width="212" height="212" rx="23" fill="url(#steel)" stroke="#9fb2c2"/>
        ${[-90,90].map(x=>bolt(x,90)+bolt(x,-90)).join('')}
        <circle r="95" fill="#0b1520" stroke="#8fa5bb" stroke-width="5"/>
        ${repeat(40,i=>`<path d="M0 -90v${i%5?6:12}" transform="rotate(${i*9})" stroke="#a0b5c8" stroke-width="2"/>`)}
        <g id="motor-rotor"><circle r="65" fill="url(#hub)"/>
          ${repeat(8,i=>`<rect x="-10" y="-63" width="20" height="30" rx="4" fill="#263b50" transform="rotate(${i*45})"/>`)}
          <circle r="30" fill="url(#alloy)"/><rect x="-5" y="-29" width="10" height="13" fill="#26384d"/>
          <path d="M0 0V-78" stroke="${green}" stroke-width="5"/></g>
        <path id="command-angle" d="M-8 -100H8L0 -83Z" fill="${amber}"/>
      </g>
      <text x="175" y="361" text-anchor="middle" id="resolution"/>
      <text id="command-deg" x="332" y="151" fill="${amber}"/>
      <text id="actual-deg" x="332" y="190" fill="${green}"/>
      <path d="M332 211H660" stroke="#415772"/>
      <text id="missed-count" x="332" y="248"/>
      <text id="pulse-state" x="332" y="291"/>
      <text id="pulse-detail" x="332" y="334"/>
    </g>`;
  function motorView(p,vars) {
    const step=p.kind==='stepper';
    $('step-stage').toggleAttribute('hidden',!step);
    $('screw-stage').toggleAttribute('hidden',step);
    const alarm=p.axisAlarm||p.ptoError||p.driveFailure||p.jam;
    const moving=step?p.ptoHz>0:p.speed!==0;
    const status=p.jam?'机械卡住':p.driveFailure?'驱动失效':alarm?'轴报警':!p.feedback?'未就绪':p.inPosition?'已到位':moving?'定位中':'就绪';
    set('motor-title',{fill:alarm?amber:green});
    $('motor-title').textContent=(step?'步进电机':'伺服丝杠')+'   ·   '+status;
    if(step){
      const rev=p.stepsPerRev*p.microsteps;
      const degrees=n=>(n%rev)*360/rev;
      const angle=n=>Number(degrees(n).toFixed(5))+'°';
      $('axis-position-label').textContent=`实际 ${p.actualSteps} / 命令 ${p.pulseCount} 微步`;
      set('motor-rotor',{transform:`rotate(${degrees(p.actualSteps)})`});
      set('command-angle',{transform:`rotate(${degrees(p.pulseCount)})`});
      $('resolution').textContent=rev+' 微步 / 转';
      $('command-deg').textContent='▼  命令角度   '+angle(p.pulseCount);
      $('actual-deg').textContent='●  实际角度   '+angle(p.actualSteps);
      $('missed-count').textContent=`累计丢失   ${p.missedSteps} 微步`;
      set('missed-count',{fill:p.missedSteps?amber:green});
      const pto=vars.some(v=>v.scope==='output'&&v.name.toLowerCase()==='xptostart');
      $('pulse-state').textContent=pto?`PTO   ${p.ptoHz} Hz    /    HSC   ${p.hsc}`:'STEP   上升沿触发';
      $('pulse-detail').textContent=pto?`已发 ${p.ptoSent} 脉冲 · ${p.ptoDone?'发送完成':p.ptoBusy?'发送中':'等待启动'}`:`零位接近开关   ${p.proximity?'接通':'断开'}`;
    }else{
      const actual=p.position/10, goal=p.axes[0].target/10;
      const at=mm=>273+294*Math.min(1,Math.max(0,mm/p.stroke));

      set('slide',{transform:`translate(${at(actual)} 0)`});
      set('axis-target',{transform:`translate(${at(goal)} 0)`});
      set('thread',{x:(at(actual)-273)%13});
      set('home-switch',{fill:p.retracted?green:dim}); set('end-switch',{fill:p.extended?green:dim});
      $('axis-position-label').textContent=`行程 ${p.stroke} mm   ·   速度 ${p.speed} mm/s`;
      $('target-mm').textContent=`▼  目标 ${goal.toFixed(1)} mm`;
      $('actual-mm').textContent=`实际 ${actual.toFixed(1)} mm`;
      $('axis-error').textContent=`偏差 ${(goal-actual).toFixed(1)} mm`;
    }
  }

  arm.innerHTML=`
    <defs>
      <linearGradient id="robot-enamel" x2="0" y2="1"><stop stop-color="#ffd88e"/><stop offset=".23" stop-color="#ffad38"/><stop offset=".72" stop-color="#e37317"/><stop offset="1" stop-color="#894016"/></linearGradient>
      <clipPath id="cell-bounds"><rect x="8" y="51" width="684" height="279"/></clipPath>
    </defs>
    <text id="arm-status" x="23" y="34" font-size="19" font-weight="bold"/>
    <text id="camera-label" x="676" y="34" text-anchor="end" fill="#b3c9df" font-size="13"/>
    <g id="arm-svg-fallback" clip-path="url(#cell-bounds)">
      <path id="cell-floor" stroke="#42607c" opacity=".65" fill="none"/>
      <path id="arm-shadow" stroke="#030913" opacity=".48" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <g id="arm-base"><ellipse rx="57" ry="16" cy="9" fill="#0a131e"/>
        <path d="M-50 -4V6A50 14 0 0 0 50 6V-4Z" fill="url(#steel)"/><ellipse rx="50" ry="14" cy="-4" fill="url(#alloy)"/>
        ${[-39,39].map(x=>bolt(x,0)).join('')}</g>
      <g id="arm-links"/>
    </g>
    <g id="arm-viewport" hidden clip-path="url(#cell-bounds)">
      <foreignObject x="8" y="51" width="684" height="279"/>
      <g id="arm-overlay" pointer-events="none"/>
    </g>
    <path d="M24 339H675" stroke="#48627a"/>
    <text id="arm-jaw" x="24" y="369"/>
  `;
  const camera=$('arm-camera');
  const viewport=$('arm-viewport'), overlay=$('arm-overlay');
  const canvas=document.createElement('canvas');
  canvas.id='arm-3d';
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label','机械臂三维视图。拖动旋转，使用按钮缩放，方向键旋转，加减键缩放，Home 恢复视角');
  viewport.querySelector('foreignObject').append(canvas);
  const viewControls=document.createElement('div');
  viewControls.className='arm-view-controls';
  viewControls.setAttribute('role','group');
  viewControls.setAttribute('aria-label','机械臂三维视角控制');
  const control=(text,label,action)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=text;
    button.setAttribute('aria-label',label);
    button.addEventListener('click',action);
    return button;
  };
  viewControls.append(
    control('−','缩小机械臂视图',()=>magnify(1/1.15)),
    control('+','放大机械臂视图',()=>magnify(1.15)),
    control('复位','恢复默认机械臂视角',resetView)
  );
  $('scene').parentElement.append(viewControls);
  const preset={oblique:[.55,.48,true],side:[0,0,false],top:[0,Math.PI/2,false]};
  let lastArm, lastHistory, lastCursor, renderer, frame=0, drag, custom=false;
  let [yaw,pitch,perspective]=preset.oblique, zoom=1;
  function schedule(){
    if(!frame && lastArm) frame=requestAnimationFrame(()=>{frame=0;if(lastArm)drawArm(lastArm,lastHistory,lastCursor);});
  }
  function resetView(){
    [yaw,pitch,perspective]=preset[camera.value];zoom=1;custom=false;schedule();
  }
  function orbit(x,y){
    yaw=(yaw-x)%(2*Math.PI);pitch=Math.max(.08,Math.min(1.49,pitch+y));
    perspective=true;custom=true;schedule();
  }
  function magnify(ratio){zoom=Math.max(.70,Math.min(2.25,zoom*ratio));schedule();}
  camera.onchange=resetView;
  canvas.onpointerdown=e=>{
    if(e.button!==0||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
  };
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const {x,y}=drag;drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(x!==e.clientX||y!==e.clientY)orbit((e.clientX-x)*.009,(e.clientY-y)*.009);
  };
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.addEventListener('wheel',e=>{
    if(document.activeElement!==canvas&&!$('machine-view').open)return;
    e.preventDefault();magnify(e.deltaY<0?1.12:1/1.12);
  },{passive:false});
  canvas.onkeydown=e=>{
    const actions={ArrowLeft:()=>orbit(-.15,0),ArrowRight:()=>orbit(.15,0),ArrowUp:()=>orbit(0,.12),ArrowDown:()=>orbit(0,-.12),
      '+':()=>magnify(1.15),'=':()=>magnify(1.15),'-':()=>magnify(1/1.15),Home:resetView};
    if(!Object.hasOwn(actions,e.key))return;
    e.preventDefault();e.stopPropagation();actions[e.key]();
  };
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();schedule();});
  canvas.addEventListener('webglcontextrestored',()=>{renderer=undefined;schedule();});
  new ResizeObserver(schedule).observe($('scene'));
  function drawFallback(p){
    const mode=camera.value, top=mode==='top';
    const pitch=top?Math.PI/2:mode==='side'?0:0.4, yaw=mode==='oblique'?0.17:0;
    const c=Math.cos(pitch), s=Math.sin(pitch), a=Math.cos(yaw), b=Math.sin(yaw);
    const project=([x,y,z])=>[x*a-y*b,-z*c-(x*b+y*a)*s,z*s-(x*b+y*a)*c];
    const cell=p.armCell;
    const workpieceContact=cell.contactPart==='workpiece'||cell.contactPart==='工件'||
      cell.contactWith==='workpiece'||cell.contact==='workpiece';
    const joint=p.joints.map(project), origin=p.toolFrame[0];
    const tool=(length,width)=>project(origin.map((v,i)=>v+length*(p.toolFrame[1][i]-v)+width*(p.toolFrame[2][i]-v)));
    const gap=cell.jawGap/300;
    const jaws=[-gap,gap].map(w=>[tool(0,w),tool(cell.jawLength/300,w)]);
    const sphere=project(cell.position);
    const blocks=cell.blocks.map(({id,min,max})=>({id,points:Array.from({length:8},(_,i)=>
      project(min.map((v,j)=>i & (1<<j)?max[j]:v)))}));
    // Keep the base anchored. Zoom out only for poses beyond the normal work area.
    const ox=top?350:209, oy=top?196:259;
    const scale=Math.min(.66,...[...joint,...jaws.flat(),sphere,...blocks.flatMap(b=>b.points)].flatMap(([x,y])=>[
      (x<0?ox-38:662-ox)*10/Math.max(1,Math.abs(x)),(y<0?oy-80:307-oy)*10/Math.max(1,Math.abs(y))]));
    const screen=([x,y,z])=>[ox+x*scale/10,oy+y*scale/10,z];
    const [base,...points]=joint.map(screen), all=[base,...points];
    const xy=v=>v.slice(0,2).join(' ');
    const floor=(x,y)=>xy(screen(project([x,y,0])));
    set('cell-floor',{d:repeat(15,i=>{
      const n=(i-7)*1000;
      return `M${floor(n,-7000)}L${floor(n,7000)}M${floor(-7000,n)}L${floor(7000,n)}`;
    })});
    set('arm-shadow',{d:'M'+p.joints.map(([x,y])=>floor(x,y)).join('L')});
    set('arm-base',{transform:`translate(${ox} ${oy}) scale(${scale/.66})`});
    const parts=[];
    const faces=[[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6]];
    const surface=['#587487','#587487','#385568','#385568','#293e51','#7393a7'];
    for(const {id,points} of blocks){
      const corners=points.map(screen);
      faces.forEach((face,i)=>{
        const [a,b,c]=face.map(j=>corners[j]);
        if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>=0)return;
        const group=svg('polygon',{'data-fixture':id,points:face.map(j=>xy(corners[j])).join(' '),
          fill:cell.contact===id?'#a94d32':surface[i],stroke:'#94acbc','stroke-width':.7});
        parts.push({depth:face.reduce((sum,j)=>sum+points[j][2],0)/4,group});
      });
    }
    const [cx,cy,depth]=screen(sphere);
    parts.push({depth,group:svg('circle',{cx,cy,r:cell.radius*scale/10,
      fill:workpieceContact?'#f15b52':cell.holding?green:amber,stroke:'#33281a','stroke-width':1.3})});
    if(workpieceContact)parts.push({depth,group:svg('circle',{cx,cy,r:cell.radius*scale/10*1.7,
      fill:'none',stroke:'#ff6b5f','stroke-width':2,'data-workpiece-contact':true})});
    if(cell.contact==='floor'){
      const link=/^J([1-6])$/.exec(cell.contactPart);
      let point=cell.position,radius=cell.radius;
      if(link){
        const i=Number(link[1])-1, index=p.joints[i][2]<=p.joints[i+1][2]?i:i+1;
        point=p.joints[index];radius=cell.linkRadii[i];
      }else if(!['workpiece','工件'].includes(cell.contactPart)){
        const forward=p.toolFrame[1].map((v,i)=>(v-origin[i])/1000);
        const across=p.toolFrame[2].map((v,i)=>(v-origin[i])/1000);
        const at=(x,y)=>origin.map((v,i)=>v+x*forward[i]+y*across[i]);
        const gap=cell.jawGap,length=cell.jawLength;
        const ends=cell.contactPart==='夹爪座'?[at(0,-gap),at(0,gap)]:
          cell.contactPart==='左指'?[at(0,-gap),at(length,-gap)]:[at(0,gap),at(length,gap)];
        point=ends[ends[0][2]<=ends[1][2]?0:1];
      }
      const [x,y,contactDepth]=screen(project([point[0],point[1],0]));
      parts.push({depth:contactDepth,group:svg('circle',{cx:x,cy:y,r:Math.max(6,radius*scale/10*1.4),
        fill:'#f15b52','fill-opacity':'.45',stroke:'#ffe2d6','stroke-width':1.5,'data-floor-contact':cell.contactPart})});
    }
    const factor=Math.max(.33,scale/.66);
    all.slice(1).forEach((to,i)=>{
      const from=all[i], dx=to[0]-from[0],dy=to[1]-from[1];
      const length=Math.hypot(dx,dy), r=cell.linkRadii[i]*scale/10;
      const hit=cell.contactPart===`J${i+1}`||cell.contactWith===`J${i+1}`;
      const group=svg('g',{'data-axis':i+1,'data-collision':hit,transform:`translate(${xy(from)}) rotate(${Math.atan2(dy,dx)*180/Math.PI})`});
      const body=hit?'#f15b52':i===3||i===5?'url(#alloy)':'url(#robot-enamel)';
      group.innerHTML=`<line x2="${length}" stroke="${hit?'#84251d':'#142334'}" stroke-width="${2*r+3}" stroke-linecap="round"/>
        <rect x="${-r}" y="${-r}" width="${length+2*r}" height="${2*r}" rx="${r}" fill="${body}"/>
        ${length>r*3?`<path d="M${r} 0H${length-r}" stroke="#84461d" stroke-width="${r*.45}" stroke-linecap="round"/>
          <path d="M0 -${r*.7}Q${length*.55} -${r*1.8} ${length} -${r*.6}" stroke="#263344" stroke-width="${factor*5}" fill="none"/>`:''}
        <circle r="${r}" fill="url(#hub)" stroke="#1c2c3e" stroke-width="2"/>
        <circle r="${r*.72}" fill="#1a2b3d" stroke="#a8b7c9"/>
        <circle r="${r*.39}" fill="url(#shaft)"/>
        <path d="M0 -${r*.55}V-${r*.94}" stroke="${p.axes[i].velocity?green:amber}" stroke-width="3" transform="rotate(${p.axes[i].position/10})"/>`;
      // The bearing sits at the joint, even where the next link recedes behind it.
      const bearing=svg('g',{transform:group.getAttribute('transform')});
      bearing.append(...group.querySelectorAll('circle,path:last-child'));
      if(i<3){
        for(let j=0;j<6;j++) bearing.append(svg('circle',{cx:r*.84,cy:0,r:r*.065,fill:'#26354b',transform:'rotate('+(j*60)+')'}));
      }
      const depth=(from[2]+to[2])/2;
      const previous=i?(all[i-1][2]+from[2])/2:depth;
      parts.push({depth,group},{depth:Math.max(previous,depth)+r*12,group:bearing});
    });
    const grip=svg('g');
    const tips=jaws.map(pair=>pair.map(screen));
    const gripHit=['夹爪座','左指','右指'].includes(cell.contactPart)||['夹爪座','左指','右指'].includes(cell.contactWith);
    grip.innerHTML=`<path d="M${xy(tips[0][0])}L${xy(tips[1][0])}" stroke="${gripHit?'#f15b52':'#849baf'}" stroke-width="${13*factor}" stroke-linecap="round"/>
      ${tips.map(([u,v])=>`<path d="M${xy(u)}L${xy(v)}" stroke="${gripHit?'#f15b52':'#e7edf4'}" stroke-width="${6*factor}" stroke-linecap="round"/><circle cx="${v[0]}" cy="${v[1]}" r="${4*factor}" fill="${gripHit?'#f15b52':p.gripperClosed?green:amber}"/>`).join('')}`;
    parts.push({depth:all.at(-1)[2],group:grip});
    $('arm-links').replaceChildren(...parts.sort((x,y)=>x.depth-y.depth).map(part=>part.group));
    return {workpiece:[cx,cy],grip:screen(project(origin)),project:screen};
  }
  const markers=svg('g',{id:'arm-markers','pointer-events':'none','clip-path':'url(#cell-bounds)'});
  const trajectory=svg('path',{id:'arm-trajectory',fill:'none',stroke:'#60efc6','stroke-width':2.2,'stroke-linecap':'round','stroke-linejoin':'round'});
  const trajectoryHead=svg('circle',{id:'arm-trajectory-head',r:3.5,fill:'#60efc6',stroke:'#0b1622','stroke-width':1});
  const workpiece=svg('circle',{id:'arm-workpiece',r:5,fill:'none'});
  const grip=svg('circle',{id:'arm-grip',r:3,fill:'none'});
  markers.append(trajectory,trajectoryHead,workpiece,grip);
  viewport.after(markers);
  const jointReadout=svg('g',{id:'arm-axis-readout',role:'group','aria-label':'关节实际角度与目标角度','pointer-events':'none'});
  jointReadout.append(
    svg('rect',{x:18,y:62,width:174,height:149,rx:8,fill:'#0b1725','fill-opacity':'.88',stroke:'#526a81','stroke-width':.8}),
    svg('text',{x:29,y:81,fill:'#afc7da','font-size':12,'font-weight':'bold'},'关节 · 实际 → 目标'),
    svg('path',{d:'M29 194H46',fill:'none',stroke:'#60efc6','stroke-width':2}),
    svg('text',{x:51,y:197,fill:'#afc7da','font-size':9},'TCP'),
    svg('path',{d:'M84 194H101',fill:'none',stroke:'#ffae62','stroke-width':2,'stroke-dasharray':'4 3'}),
    svg('text',{x:106,y:197,fill:'#afc7da','font-size':9},'碰撞停止')
  );
  const jointValues=Array.from({length:6},(_,i)=>svg('text',{
    x:29,y:102+i*14,fill:'#dce8f1','font-size':11,'font-family':'ui-monospace,Consolas,monospace'
  },'J'+(i+1)));
  jointReadout.append(...jointValues);
  arm.append(jointReadout);
  const names={pickup:'取料台',dropoff:'放料台',obstacle:'障碍柱'};
  function drawArm(p,history,cursor){
    const cell=p.armCell;
    const workpieceContact=cell.contactPart==='workpiece'||cell.contactPart==='工件'||
      cell.contactWith==='workpiece'||cell.contact==='workpiece';
    p.axes.forEach((axis,i)=>{
      const signed=n=>(n>0?'+':'')+(n/10).toFixed(1)+'°';
      const hit=cell.contactPart===`J${i+1}`||cell.contactWith===`J${i+1}`;
      jointValues[i].textContent=`J${i+1} ${signed(axis.position)} → ${signed(axis.target)}`;
      jointValues[i].setAttribute('fill',hit?'#ff655a':p.axisAlarm?amber:axis.velocity?green:'#dce8f1');
    });
    if(renderer===undefined)renderer=createArmRenderer(canvas);
    viewport.toggleAttribute('hidden',!renderer);
    const scene=renderer?.render(p,{yaw,pitch,perspective,zoom});
    viewport.toggleAttribute('hidden',!scene);
    viewControls.hidden=!scene;
    $('arm-svg-fallback').toggleAttribute('hidden',Boolean(scene));
    arm.dataset.renderer=scene?'webgl':'svg';
    arm.dataset.view=[yaw,pitch,zoom].map(value=>value.toFixed(3)).join(',');
    let points;
    if(scene){
      points={workpiece:scene.project(scene.position),grip:scene.project(scene.origin),project:scene.project};
      const badges=scene.fixtures.map(({id,min,max})=>{
        const [x,y]=scene.project([(min[0]+max[0])/2,(min[1]+max[1])/2,max[2]]);
        const active=cell.contact===id;
        const label=svg('g',{'data-fixture-label':id,'data-contact':active,transform:'translate('+x+' '+y+')'});
        label.append(svg('path',{d:'M0 0L12 -13H20',fill:'none',stroke:active?'#ff7545':'#8ba6b6'}),
          svg('text',{x:22,y:-10,fill:active?'#ffab81':'#e5f1f8',class:'arm-annotation'},names[id]));
        return label;
      });
      if(workpieceContact){
        const [cx,cy]=points.workpiece;
        badges.push(svg('circle',{cx,cy,r:13,fill:'none',stroke:'#ff7545','stroke-width':2,'data-workpiece-contact':true}));
      }
      overlay.replaceChildren(...badges);
    }else points=drawFallback(p);
    let trail='',tip,lastTime=-1,lastScan=-1;
    for(let i=0;i<history.length&&i<=cursor;i++){
      const frame=history[i],sample=frame.plant;
      if(sample.kind!=='arm'||!sample.enabled){trail='';tip=undefined;lastTime=lastScan=-1;continue;}
      if(frame.time<lastTime||frame.scan<lastScan){trail='';tip=undefined;}
      lastTime=frame.time;lastScan=frame.scan;
      tip=points.project(sample.toolFrame[0].map(v=>v/10));
      trail+=(trail?'L':'M')+tip[0].toFixed(1)+' '+tip[1].toFixed(1);
    }
    const collision=Boolean(cell.contact);
    set('arm-trajectory',{d:trail,stroke:collision?'#ffae62':'#60efc6','stroke-dasharray':collision?'5 4':'none'});
    $('arm-trajectory-head').toggleAttribute('hidden',!tip);
    if(tip)set('arm-trajectory-head',{cx:tip[0],cy:tip[1],fill:collision?'#ffae62':'#60efc6'});
    set('arm-workpiece',{cx:points.workpiece[0],cy:points.workpiece[1],'data-held':cell.holding,'data-position':cell.position.join(',')});
    set('arm-grip',{cx:points.grip[0],cy:points.grip[1],'data-closed':p.gripperClosed});
    const fault=p.axisAlarm||p.jam||p.driveFailure;
    set('arm-status',{fill:fault?amber:green});
    const contact={self:'自碰撞',floor:'地面',pickup:'取料台',dropoff:'放料台',obstacle:'障碍柱',workpiece:'工件'}[cell.contact];
    const targets={pickup:'取料台',dropoff:'放料台',obstacle:'障碍柱',floor:'地面',workpiece:'工件'};
    const analysis=cell.contactPart?`${cell.contactPart} ↔ ${targets[cell.contactWith]||cell.contactWith}`:contact;
    $('arm-status').textContent='六轴机械臂 · '+(contact?'碰撞 · '+analysis:p.axisAlarm?'轴报警':p.jam?'卡住':p.driveFailure?'驱动失效':!p.feedback?'未就绪':p.inPosition?'已到位':'就绪');
    $('camera-label').textContent=(scene?'三维 · ':'简图 · ')+(scene&&custom?'自由视角':camera.selectedOptions[0].textContent);
    $('arm-jaw').textContent=cell.holding?'已夹持工件':p.gripperClosed?'夹爪闭合 · 空爪':'夹爪张开';
  }
  return (p,vars,history,cursor)=>{
    const active=p.kind==='arm'&&p.enabled;
    camera.hidden=!active;
    if(active){lastArm=p;lastHistory=history;lastCursor=cursor;schedule();}
    else{lastArm=null;viewControls.hidden=true;}
    if(p.kind==='servo'||p.kind==='stepper') motorView(p,vars);
  };
}

// Match channels by declaration order. No physical addresses are invented.
function mountCabinet(){
  const panel=document.getElementById('io-cabinet');
  let latest, signature, channels=[];
  function update(){
    if(!panel.open||!latest) return;
    const io=latest.variables.filter(v=>v.type==='BOOL'&&['input','output'].includes(v.scope));
    const key=JSON.stringify(io.map(v=>[v.name,v.scope]));
    if(signature!==key){
      signature=key;
      panel.querySelectorAll('.io-bank').forEach(bank=>bank.replaceChildren());
      channels=io.map(v=>{
        const row=document.createElement('div');
        const label=document.createElement('span');
        label.textContent=v.name;
        row.append(label,document.createElement('b'),document.createElement('b'));
        panel.querySelector('[data-bank="'+v.scope+'"]').append(row);
        return row;
      });
      panel.querySelectorAll('.io-bank').forEach(bank=>{if(!bank.childElementCount) bank.textContent='未声明开关量';});
    }
    io.forEach((v,i)=>{
      const pair=v.scope==='input'?[v.external,v.value]:[v.value,v.output];
      channels[i].classList.toggle('io-pending',pair[0]!==pair[1]);
      pair.forEach((value,j)=>{
        const lamp=channels[i].children[j+1];
        lamp.textContent=value==null?'—':Number(value);
        lamp.classList.toggle('io-lit',Boolean(value));
      });
    });
    panel.querySelector('output').textContent=`第 ${latest.scan} 次扫描 · ${latest.time} ms`;
  }
  panel.ontoggle=update;
  return state=>{latest=state;update();};
}
