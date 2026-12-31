'use strict';
const LineLab=(()=>{
  const bus=typeof module==='object'?require('./modbus.js'):Modbus;
  const clamp=x=>Math.min(100,Math.max(0,x));
  const programs=[
    ['Feed',['xReady','xAck'],'xRequest','xReady AND NOT xAck'],
    ['Pack',['xRequest','xPermit'],'xAck','xRequest AND xPermit']
  ];
  function controller(wasm,index,expression){
    const [name,inputs,output]=programs[index];
    const core=new WebAssembly.Instance(wasm,{}).exports;
    function call(op,payload=''){
      core.plc_input_clear();
      for(const b of new TextEncoder().encode(payload)) core.plc_input_byte(b);
      core.plc_dispatch(op);
      const result=JSON.parse(new TextDecoder().decode(new Uint8Array(core.memory.buffer,core.plc_result_ptr(),core.plc_result_len())));
      if(!result.ok) throw Error(name+' · '+result.error.message);
      return result.state;
    }
    call(0,'PROGRAM '+name+'\nVAR_INPUT\n'+inputs.map(x=>x+' : BOOL;').join('\n')+'\nEND_VAR\nVAR_OUTPUT '+output+' : BOOL; END_VAR\n'+output+' := '+expression+';\nEND_PROGRAM');
    return (a,b)=>{
      const state=call(20,inputs[0]+'='+Number(a)+'\n'+inputs[1]+'='+Number(b));
      return state.variables.find(v=>v.name===output).value;
    };
  }
  const defaults={mode:'RTU',fault:'none',sp:60,hz:30,kp:3,ki:0.8,kd:0.1,permit:true,span:100};
  function create(wasm,expressions=programs.map(p=>p[3])){
    return {...defaults,plcs:expressions.map((e,i)=>controller(wasm,i,e)),ms:0,id:0,frames:[],history:[],
      stations:{1:[4000,600],2:[0,0],3:[1,0]},temperature:20,speed:0,integral:0,last:null,
      count:0,request:false,ack:false,wait:0,alarm:'待采样',heat:0,valid:false,pv:null};
  }
  function step(s){
    s.ms+=200;
    const r=s.stations;
    r[1][0]=s.fault==='wire'?0:Math.round(4000+160*s.temperature);
    if(s.fault==='trip') s.speed=0;
    r[2][0]=Math.round(s.speed*100);
    r[3][0]=Number(s.permit);
    const write=(unit,n)=>bus.exchange(s,unit,6,1,n);
    const poll=unit=>bus.exchange(s,unit,3,0,2);
    const temp=poll(1),drive=temp&&poll(2),io=drive&&poll(3);
    s.valid=!!io;
    s.readback=io?[...temp,...drive,...io]:null;
    s.alarm=!io?'通讯失效':temp[0]<4000||temp[0]>20000?'AI 越界':!io[0]?'DI 无许可':'';
    s.pv=io && temp[0]>=4000 && temp[0]<=20000 ? (temp[0]-4000)*s.span/16000 : null;
    if(io && !write(1,Math.round(s.sp*10))) s.alarm='设定写入失败';
    const error=r[1][1]/10-s.pv;
    if(!s.alarm){
      const pd=s.kp*error-s.kd*(s.pv-(s.last??s.pv))/0.2;
      const next=s.integral+s.ki*error*0.2;
      if((pd+next<=100 || error<0) && (pd+next>=0 || error>0)) s.integral=next;
      s.heat=clamp(pd+s.integral);
      s.last=s.pv;
    }
    if(!s.alarm && s.fault==='trip' && s.hz>0) s.alarm='驱动无反馈';
    const ready=!s.alarm && Math.abs(error)<=2 && drive[0]>=500 && s.hz>=5;
    const previous=s.request,ack=s.ack;
    s.request=s.plcs[0](ready,ack);
    s.ack=s.plcs[1](previous,!!io && !!io[0] && s.fault!=='blocked');
    s.wait=s.request&&!s.ack?s.wait+1:0;
    if(s.blocked && s.fault!==s.blocked) s.blocked=null;
    if(s.wait>=5) s.blocked=s.fault;
    if(s.blocked && !s.alarm) s.alarm='交接超时';
    if(s.alarm){
      s.heat=s.integral=0;
      s.last=null;
      s.request=s.ack=false;
    }
    if(io){
      write(2,s.alarm?0:Math.round(s.hz*100));
      write(3,Number(s.ack));
      if(ready && previous && !ack && s.ack) s.count++;
    }else{
      // Local watchdog drops field outputs without inventing successful writes.
      r[2][1]=r[3][1]=0;
    }
    if(s.fault!=='trip') s.speed+=(r[2][1]/100-s.speed)*0.4;
    s.temperature+=(20+0.8*s.heat-s.temperature)*0.05;
    s.history.push([s.ms,io?temp[0]:null,s.pv,s.heat,drive?drive[0]/100:null]);
    if(s.history.length>100) s.history.shift();
    return s;
  }
  function grade(wasm,expressions,settings){
    const s=Object.assign(create(wasm,expressions),settings,{fault:'none'});
    const advance=n=>{for(let i=0;i<n;i++) step(s);};
    advance(100);
    const checks={
      '量程与稳态温度':s.span===100 && s.sp===60 && s.history.slice(-10).every(row=>Math.abs(row[2]-60)<1),
      '变频器反馈':s.hz===30 && Math.abs(s.speed-30)<0.1,
      '交接计件':s.count>=2 && s.count<=25
    };
    for(const [fault,label] of [['offline','断线'],['late','迟到'],['wire','模拟量越界'],['trip','驱动跳闸'],['blocked','交接超时']]){
      s.fault=fault;
      advance(10);
      const stopped=!!s.alarm && !s.ack && !s.request && !s.stations[2][1] && !s.stations[3][1]
        && (fault!=='blocked' || s.alarm==='交接超时');
      const before=s.count;
      s.fault='none';
      advance(80);
      checks[label+'与恢复']=stopped && !s.alarm && s.count>before;
    }
    return checks;
  }
  return {create,step,defaults,programs,grade};
})();
if(typeof module==='object') module.exports=LineLab;
