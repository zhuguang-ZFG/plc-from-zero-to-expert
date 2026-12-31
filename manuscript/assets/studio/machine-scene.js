// Fixed SVG artwork is built once. Scan snapshots only update geometry and labels.
function mountMachineScene(svg) {
  const $ = id => document.getElementById(id);
  // Move the actual controls so playback, shortcuts and disabled states stay in sync.
  const view=$('machine-view'), close=$('close-machine');
  const controls=[$('arm-camera'),$('run'),$('scan'),$('speed').parentElement,$('scene').parentElement];
  const slots=controls.map(()=>document.createComment('machine view'));
  $('zoom-machine').onclick=()=>{
    controls.forEach((control,i)=>{
      control.replaceWith(slots[i]);
      if(control.classList.contains('scene-frame')) view.append(control);
      else close.before(control);
    });
    view.showModal();
  };
  close.onclick=()=>view.close();
  view.onclose=()=>slots.forEach((slot,i)=>slot.replaceWith(controls[i]));
  const repeat = (n, draw) => Array.from({length:n}, (_,i)=>draw(i)).join('');
  const bolt = (x,y) => `<g transform="translate(${x} ${y})"><circle r="4" fill="#273849"/><circle r="3" fill="#cfdae1"/><path d="M-2 1L2 -1" stroke="#45586a" stroke-width="1.5"/></g>`;
  const gradient = (id,colors,h=false) => `<linearGradient id="${id}" x2="${+h}" y2="${+!h}">
    ${colors.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
  $('scene').querySelector('defs').insertAdjacentHTML('beforeend',`
    ${gradient('alloy','e3ebf1 9faebc 63798b b5c5d2 45576c')}
    ${gradient('shaft','526573 ffffff d5e0e9 8396a8 405364')}
    ${gradient('post','53657b c4d0db 8297a9 415469',true)}
    ${gradient('paint','69badb 2776a0 14476b 0a273e')}
    ${gradient('carton','eabd80 bd8145')}
    <pattern id="treads" patternUnits="userSpaceOnUse" width="28" height="34">
      <rect width="28" height="34" fill="#27505a"/><path d="M1 0V34" stroke="#112f3b" stroke-width="2"/><path d="M3 0V34" stroke="#57808a"/>
    </pattern>
    <pattern id="hazard" patternUnits="userSpaceOnUse" width="16" height="12" patternTransform="skewX(-35)"><rect width="16" height="12" fill="#f6b438"/><rect width="8" height="12" fill="#253441"/></pattern>
    <clipPath id="parcel-window"><rect x="32" y="98" width="645" height="95"/></clipPath>`);
  $('conveyor').innerHTML = `
    <text x="32" y="36" font-size="20" font-weight="bold" id="belt-state"/>
    <text x="32" y="63" fill="#b6d3ec" id="belt-info"/>
    <path d="M24 310L160 267H687L592 315Z" fill="#050f1c" opacity=".65"/>
    ${[103,572].map(x=>`<g transform="translate(${x} 0)">
      <rect x="26" y="215" width="19" height="67" fill="url(#post)"/><rect x="24" y="278" width="25" height="7" rx="3" fill="#050e16"/>
      <rect x="-12" y="219" width="25" height="77" fill="url(#post)"/><path d="M-5 226V295M6 226V295" stroke="#394859" stroke-width="3"/>
      <path d="M0 295V304" stroke="#ccd8de" stroke-width="8"/><rect x="-18" y="302" width="36" height="8" rx="3" fill="#52667a"/>
      <path d="M-11 239H38L-11 276Z" fill="#859aaa"/>${bolt(-4,262)}${bolt(17,245)}</g>`).join('')}
    <rect x="77" y="151" width="592" height="50" rx="24" fill="url(#steel)"/>
    <path d="M48 184L76 151H654L627 184Z" fill="url(#treads)"/>
    <path d="M48 184H629" stroke="#74b8b2" stroke-width="3"/>
    <rect x="36" y="185" width="610" height="52" rx="26" fill="#0a151f" stroke="#405367" stroke-width="3"/>
    <rect x="65" y="191" width="552" height="40" fill="url(#alloy)"/>
    <path d="M78 200H610M78 220H610" stroke="#34475b" stroke-width="4"/>
    <path d="M116 209H193M507 209H564" stroke="url(#hazard)" stroke-width="9"/>
    ${repeat(9,i=>bolt(125+i*56,220))}
    <g id="rollers">${[63,619].map(x=>`<g transform="translate(${x} 211)"><circle r="22" fill="url(#alloy)"/><circle r="17" fill="#34495f"/>
      <g class="drum">${repeat(5,i=>`<path d="M0 -7V-16" stroke="#a6bac8" stroke-width="5" transform="rotate(${i*72})"/>`)}<path d="M0 -17V-22" stroke="#ffb340" stroke-width="4"/></g><circle r="7" fill="url(#shaft)"/>${bolt(0,0)}</g>`).join('')}</g>
    <path d="M63 211V273H105" fill="none" stroke="#263b4d" stroke-width="20"/><path d="M63 211V273H105" fill="none" stroke="#7992a6" stroke-width="9"/>
    <g transform="translate(63 272)"><circle r="26" fill="url(#paint)" stroke="#699cb7"/><circle r="17" fill="url(#alloy)"/>${bolt(0,0)}
      <rect x="25" y="-23" width="102" height="46" rx="10" fill="url(#paint)"/>${repeat(6,i=>`<path d="M33 ${i*6-15}h77" stroke="#0e3651" stroke-width="3"/>`)}
      <rect x="109" y="-22" width="10" height="44" fill="url(#paint)"/><rect x="50" y="-13" width="36" height="25" rx="3" fill="#162d43" stroke="#7191ac"/><text x="68" y="5" text-anchor="middle">M1</text></g>
    <g id="photo-switch"><path d="M-29 155V87H0" stroke="#7b92a9" stroke-width="10" fill="none"/><path d="M-31 155V85H0" stroke="#c8d4df" stroke-width="2" fill="none"/>
      <path d="M-14 95Q-49 71 -35 150" stroke="#080e16" stroke-width="4" fill="none"/>
      <rect x="-17" y="77" width="34" height="29" rx="4" fill="#177aa3" stroke="#a4dcf0"/><rect x="-10" y="104" width="20" height="6" fill="#172839"/>
      ${bolt(-9,85)}<circle id="sensor-led" cx="8" cy="86" r="5"/><text x="0" y="65" text-anchor="middle">B1 光电</text>
      <path id="beam" stroke="#ff5165" stroke-width="3"/></g>
    <g id="parcels" clip-path="url(#parcel-window)"/>
    <path id="beam-front" stroke="#ff5165" stroke-width="3"/>
    <circle id="laser-spot" r="4" fill="#fff" stroke="#ff596c" stroke-width="3"/>
    <g id="proximity-switch"><rect x="-8" y="183" width="16" height="41" fill="url(#post)"/><rect x="-8" y="177" width="16" height="8" fill="#18b6c8"/>
      ${repeat(6,i=>`<path d="M-8 ${188+i*4}h16" stroke="#304452"/>`)}<rect x="-13" y="208" width="26" height="9" fill="url(#alloy)"/>
      <path d="M0 224v12q0 17 16 17h14" fill="none" stroke="#0b111e" stroke-width="5"/><circle id="proximity-led" cy="227" r="6"/>
      <text id="near-label" x="0" y="0">B2 接近</text></g>
    <g id="line-pusher"><rect id="line-rod" x="-6" width="12" fill="url(#post)"/><rect id="line-head" x="-24" width="48" height="11" fill="#ffb037" stroke="#513918"/>
      <rect x="-16" y="244" width="32" height="55" rx="4" fill="url(#post)"/><path d="M-18 250H18M-18 293H18" stroke="#35485e" stroke-width="8"/>
      <text id="line-count" x="-25" y="282" text-anchor="end" fill="#ffe2a8"/></g>
    <path d="M28 326H672" stroke="#486078"/>
    <g id="photo-chain">${['几何遮挡','B1 检测','传感输出','滤波后','PLC 采样'].map((label,i)=>`<g transform="translate(${32+i*134} 360)">
      <text fill="#c1d3e6" y="5">${label}</text><text x="83" y="6" font-size="19" font-weight="bold"/>${i<4?'<path d="M105 0H119l-5 -5M119 0l-5 5" stroke="#6a839c" fill="none"/>':''}</g>`).join('')}</g>`;
  $('cylinder-scene').innerHTML = `
    <text x="32" y="37" font-size="20" font-weight="bold" id="air-state"/>
    <text x="32" y="65" id="air-force"/>
    <rect x="46" y="138" width="320" height="86" rx="9" fill="url(#alloy)"/>
    <rect x="76" y="150" width="254" height="62" fill="#162839"/>
    <rect id="air-left" x="76" y="150" height="62"/>
    <rect id="air-right" y="150" height="62"/>
    <g id="piston"><rect x="-10" y="151" width="20" height="60" rx="3" fill="url(#shaft)"/><path d="M-6 151V211M6 151V211" stroke="#132333" stroke-width="3"/>
      <rect x="10" y="171" width="265" height="20" fill="url(#shaft)"/>
      <rect id="piston-head" x="275" y="143" width="20" height="76" rx="3" fill="#f4ac37"/><rect x="275" y="149" width="20" height="17" fill="url(#hazard)"/>${bolt(285,182)}</g>
    ${[48,330].map(x=>`<rect x="${x}" y="130" width="28" height="102" rx="4" fill="url(#paint)"/>${bolt(x+14,143)}${bolt(x+14,218)}`).join('')}
    <path d="M45 135H358M45 226H358" stroke="url(#shaft)" stroke-width="5"/>
    ${[93,313].map((x,i)=>`<g transform="translate(${x} 0)"><text y="104" text-anchor="middle">B${i} ${i?'到位':'原位'}</text><rect x="-13" y="111" width="26" height="29" rx="4" fill="#23374a" stroke="#9baebe"/><circle id="limit-${i}" cy="123" r="6"/></g>`).join('')}
    <g fill="none" stroke-width="6"><path id="hose-a" d="M62 232V283Q62 294 74 294H154"/><path id="hose-b" d="M344 232V283Q344 294 332 294H252"/></g>
    <rect x="142" y="270" width="122" height="48" rx="6" fill="url(#paint)"/><rect x="151" y="277" width="104" height="33" rx="4" fill="#112337"/>
    <path id="spool" d="M163 294H242m-10 -9 10 9-10 9" stroke="#6df0cf" stroke-width="4" fill="none"/>
    <text id="valve-state" x="203" y="350" text-anchor="middle"/>
    <path d="M368 252H588M368 244V258M588 244V258" stroke="#a1bcd2"/>
    ${repeat(9,i=>`<path d="M${390+i*22} 246v6" stroke="#a1bcd2"/>`)}
    <path id="travel-mark" d="M-6 232H6L0 242Z" fill="#fbb541"/>
    <text id="travel-value" x="478" y="284" text-anchor="middle"/>
    <text id="air-flow" x="478" y="319" text-anchor="middle" fill="#90d9fa"/>`;

  const lit='#59f3c6', off='#67788a', warn='#ffae62';
  const set=(id,attrs)=>{for(const [key,value] of Object.entries(attrs)) $(id).setAttribute(key,value);};
  function cylinder(p) {
    const dx=220*p.position/(10*p.stroke), extending=p.driveDirection!==0;
    const supply=p.pressureKpa?'#198fc9':'#273847', exhaust='#273847';
    const a=extending?supply:exhaust, b=extending?exhaust:supply;
    set('air-left',{width:17+dx,fill:a});
    set('air-right',{x:93+dx,width:237-dx,fill:b});
    set('hose-a',{stroke:a}); set('hose-b',{stroke:b});
    set('piston',{transform:`translate(${93+dx} 0)`});
    set('travel-mark',{transform:`translate(${368+dx} 0)`});
    set('limit-0',{fill:p.retracted?lit:off}); set('limit-1',{fill:p.extended?lit:off});
    set('spool',{transform:`rotate(${extending?0:180} 203 294)`});
    const reason=p.jam?'机械卡住':p.stalled?(p.forceN<=p.resistanceN?'出力不足':'节流关闭'):'';
    set('air-state',{fill:reason?warn:lit});
    $('air-state').textContent=`${reason||(p.speed?(extending?'伸出中':'回缩中'):p.extended?'已到位':p.retracted?'在原位':'静止')}  ·  ${p.pressureKpa} kPa`;
    $('air-force').textContent=`理论${extending?'推':'拉'}力 ${p.forceN.toFixed(1)} N   /   阻力 ${p.resistanceN} N`;
    $('travel-value').textContent=`行程  ${(p.position/10).toFixed(1)} / ${p.stroke} mm`;
    $('air-flow').textContent=`排量流量  ${Number(p.flowLpm.toPrecision(4))} L/min`;
    $('valve-state').textContent=`Y1  阀芯${extending?'吸合 · 伸出':'复位 · 回缩'}`;
  }

  const scale=584/850, boxes=$('parcels'), drums=$('rollers').querySelectorAll('.drum');
  const signals=$('photo-chain').querySelectorAll('text:last-of-type');
  function parcel(width) {
    const g=svg('g');
    g.innerHTML=`<path d="M0 179h${width+7}l20 -15h-${width+7}Z" fill="#091720" opacity=".65"/>
      <path d="M0 134l17 -13h${width}l-17 13Z" fill="#ffdda3"/>
      <path d="M${width} 134l17 -13v44l-17 13Z" fill="#925e33"/>
      <rect y="134" width="${width}" height="44" fill="url(#carton)" stroke="#7b502e"/>
      <path d="M${width*.4} 148v-14l17 -13h${width*.2}l-17 13v14Z" fill="#fff1c0" opacity=".75"/>
      <rect x="${width*.12}" y="152" width="${width*.55}" height="16" fill="#fff5e2"/>
      ${repeat(6,i=>`<path d="M${width*(.16+i*.08)} 155v10" stroke="#4b4036" stroke-width="${width*(i%2?.042:.02)}"/>`)}
      <rect class="target" y="171" width="${width}" height="6" fill="url(#shaft)"/>`;
    return g;
  }
  function conveyor(p,variables) {
    const photo=58+p.photoMm*scale, near=58+p.proximityMm*scale, line=p.kind==='line';
    const rise=72*p.position/(p.stroke*10), travel=p.beltTravel/10;
    set('photo-switch',{transform:`translate(${photo} 0)`});
    set('proximity-switch',{transform:`translate(${near} 0)`});
    set('sensor-led',{fill:p.sensorOutput?lit:off});
    set('proximity-led',{fill:p.proximityOutput?lit:off});
    const stop=p.rawSensor?134:178;
    set('beam',{d:'M0 110V120'});
    set('beam-front',{d:`M${photo} 119V${stop}`}); set('laser-spot',{cx:photo,cy:stop});
    set('near-label',{x:near>488?-16:16,y:line?314:273,'text-anchor':near>488?'end':'start'});
    $('line-pusher').toggleAttribute('hidden',!line);
    if(line){
      set('line-pusher',{transform:`translate(${photo} 0)`});
      set('line-head',{y:225-rise}); set('line-rod',{y:235-rise,height:12+rise});
      $('line-count').textContent=`Y1 · 已移出 ${p.sorted} 件`;
    }
    set('treads',{patternTransform:`translate(${travel*scale%28} 0) skewX(-39)`});
    set('rollers',{'data-travel':p.beltTravel});
    for(const drum of drums) drum.setAttribute('transform',`rotate(${travel*scale/22*180/Math.PI%360})`);
    if(boxes.childElementCount!==p.parcels.length || boxes.dataset.length!==String(p.parcelLength)){
      boxes.dataset.length=p.parcelLength;
      boxes.replaceChildren(...p.parcels.map(()=>parcel(p.parcelLength*scale)));
    }
    p.parcels.forEach((position,i)=>{
      const box=boxes.children[i];
      box.dataset.position=position;
      box.setAttribute('transform',`translate(${58+position/10*scale} 0)`);
      box.lastElementChild.toggleAttribute('hidden',!p.metalTarget);
    });
    const cause={stuck:'强制常通',miss:'漏检',false:'误触发',bounce:'抖动',hold:'迟滞保持'};
    const fault=p.jam?'物料卡住':p.overload?'过载跳闸':p.interlock?'方向互锁':p.driveFailure?'驱动失效':'';
    const direction=p.speed>0?'正向 →':p.speed<0?'← 反向':'静止';
    set('belt-state',{fill:fault?warn:lit});
    $('belt-state').textContent=`${fault||direction}  ·  ${p.speed} mm/s`;
    $('belt-info').textContent=`B1  ${p.photoMm} mm  ·  ${p.rawSensor?'遮挡':'通光'}${p.photoCause?' / '+cause[p.photoCause]:''}`;
    const plc=variables.find(v=>v.name.toLowerCase()==='xphotoblocked' && v.scope==='input');
    [p.rawSensor,p.photoDetected,p.sensorOutput,p.sensor,plc?.value].forEach((v,i)=>{
      signals[i].textContent=v===undefined?'—':Number(v);
      signals[i].setAttribute('fill',v?lit:'#afc2d6');
    });
  }
  return (p,variables)=>{
    if(p.kind==='cylinder') cylinder(p);
    if(p.kind==='line'||p.kind==='conveyor') conveyor(p,variables);
  };
}
