'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const show=(id,value)=>$(id).textContent=value;
  const expressions=()=>[$('feed').value,$('pack').value];
  let wasm,s,timer,exam;
  const pause=()=>{clearInterval(timer);timer=null;};
  const format=x=>x==null?'—':x.toFixed(1);
  function plot(){
    const c=$('plot').getContext('2d');
    c.clearRect(0,0,880,276);
    for(const [index,color,scale] of [[1,'#159a79',0.005],[2,'#4285ed',1],[3,'#ed9023',1]]){
      c.strokeStyle=color;c.lineWidth=4;c.beginPath();
      let gap=true;
      s.history.forEach((row,i)=>{
        if(row[index]==null){gap=true;return;}
        const x=i*8.85,y=272-row[index]*scale*2.68;
        if(gap) c.moveTo(x,y); else c.lineTo(x,y);
        gap=false;
      });
      c.stroke();
    }
  }
  function display(){
    show('display',$('alias').value+' · '+(s.readback?.[$('tag').selectedIndex]??'无效'));
  }
  function render(){
    show('time',(s.ms/1000).toFixed(1)+' s');
    show('status',s.alarm||'通讯正常 · 自动');
    $('status').classList.toggle('ok',!s.alarm);
    show('pv',format(s.pv));show('heat',format(s.heat));show('speed',format(s.history.at(-1)?.[4]));show('count',s.count);
    show('format',s.mode==='RTU'?'RTU · 寄存器高字节在前，CRC 低字节在前。':'TCP · MBAP 事务号、协议号、长度、站号，寄存器高字节在前。');
    show('frames',s.frames.slice(-12).join('\n')||'单步查看请求与应答');
    const r=s.readback||Array(6).fill('—');
    show('registers',['站号   40001 回读     40002 回读','01     '+r[0]+' μA       '+r[1]+' × 0.1°C','02     '+r[2]+' × 0.01Hz  '+r[3]+' × 0.01Hz','03     DI '+r[4]+'           DO '+r[5]].join('\n'));
    show('samples','ms / μA / °C / % / Hz\n'+s.history.slice().reverse().map(row=>row.map(format).join('  ')).join('\n'));
    show('pending','当前给定 '+s.sp+' °C · '+s.hz+' Hz，写后下一拍回读。');
    show('handshake','A 请求 '+Number(s.request)+'  →  B 确认 '+Number(s.ack)+'  · 等待 '+s.wait+' 拍');
    $('send').disabled=!s.valid||!!exam;
    display();plot();
  }
  function settings(){
    const values={mode:$('mode').value,permit:$('permit').value==='1',fault:$('fault').value,sp:s?.sp??60,hz:s?.hz??30};
    for(const id of ['kp','ki','kd','span']){
      const el=$(id);
      if(!el.value||!el.checkValidity()) throw Error(id+' 请输入 '+el.min+' 至 '+el.max+' 范围内的有效数值');
      values[id]=el.valueAsNumber;
    }
    return values;
  }
  function reset(){
    pause();
    s=Object.assign(LineLab.create(wasm,expressions()),settings());
    render();
  }
  function advance(n){
    Object.assign(s,settings());
    for(let i=0;i<n;i++) LineLab.step(s);
    render();
  }
  function report(error){pause();show('status',error.message);$('status').classList.remove('ok');}
  function guard(fn){return ()=>{try{fn();}catch(error){report(error);}};}
  $('pause').onclick=pause;
  $('one').onclick=guard(()=>{pause();advance(1);});
  $('fast').onclick=guard(()=>{pause();advance(100);});
  $('runLine').onclick=guard(()=>{pause();advance(1);timer=setInterval(guard(()=>advance(1)),200);});
  $('restart').onclick=$('compileLine').onclick=guard(reset);
  $('tag').onchange=$('alias').oninput=()=>{if(s)display();};
  $('target').onchange=()=>{
    $('command').max=$('target').value==='sp'?100:50;
    $('command').value=s[$('target').value];
  };
  $('send').onclick=()=>{
    const input=$('command');
    if(!input.reportValidity()||!input.value)return;
    s[$('target').value]=input.valueAsNumber;
    render();
  };
  $('grade').onclick=guard(()=>{
    pause();
    const config=settings();
    const worker=new Worker('line-grade.js');
    $('grade').disabled=$('challenge').disabled=true;
    show('result','正在独立运行验收场景…');
    worker.onmessage=({data})=>{
      const checks=Object.entries(data.checks||{});
      show('result',data.error||('通过 '+checks.filter(([,ok])=>ok).length+' / '+checks.length+'\n'+checks.map(([name,ok])=>(ok?'✓ ':'未通过 · ')+name).join('\n')));
      $('grade').disabled=$('challenge').disabled=false;worker.terminate();
    };
    worker.onerror=()=>{show('result','验收线程加载失败');$('grade').disabled=$('challenge').disabled=false;worker.terminate();};
    worker.postMessage({wasm,expressions:expressions(),config});
  });
  for(const option of Array.from($('fault').options).slice(1)) $('answer').add(option.cloneNode(true));
  $('challenge').onclick=guard(()=>{
    pause();
    const sample=LineLab.create(wasm);
    for(let i=0;i<100;i++) LineLab.step(sample);
    const choice=$('answer').options[Math.floor(Math.random()*$('answer').length)];
    sample.fault=choice.value;
    for(let i=0;i<10;i++) LineLab.step(sample);
    exam=s;s=sample;
    for(const el of document.querySelectorAll('input,select,button')) if(!el.closest('#quiz')) el.disabled=true;
    $('quiz').hidden=false;show('result','独立样机 · 默认参数与程序，提交后返回原现场。');render();
  });
  $('submit').onclick=()=>{
    const answer=Array.from($('answer').options).find(o=>o.value===s.fault);
    show('result',($('answer').value===s.fault?'诊断正确 · ':'诊断错误 · ')+answer.textContent+'。证据为'+s.alarm+(s.fault==='late'?'，有迟到帧':s.fault==='offline'?'，无应答':''));
    s=exam;exam=null;$('quiz').hidden=true;
    for(const el of document.querySelectorAll('input,select,button')) el.disabled=false;
    render();
  };
  $('feed').value=LineLab.programs[0][3];$('pack').value=LineLab.programs[1][3];
  fetch('plc_lesson.wasm').then(r=>r.arrayBuffer()).then(bytes=>WebAssembly.compile(bytes)).then(module=>{
    wasm=module;reset();
    for(const id of ['runLine','one','fast','restart','compileLine','challenge','grade']) $(id).disabled=false;
  }).catch(report);
})();
