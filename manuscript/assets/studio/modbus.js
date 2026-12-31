'use strict';
const Modbus = (() => {
  const word = n => [n >> 8 & 255, n & 255];
  const read = (a,i) => a[i]*256+a[i+1];
  function crc(bytes) {
    let value=65535;
    for(const b of bytes){
      value^=b;
      for(let bit=0;bit<8;bit++) value=(value>>>1)^((value&1)?0xa001:0);
    }
    return value;
  }
  function pack(mode,id,body){
    return mode==='TCP' ? [...word(id),0,0,...word(body.length),...body] : [...body,...word(crc(body)).reverse()];
  }
  function unpack(mode,id,bytes){
    if(mode==='TCP'){
      if(bytes.length<8 || read(bytes,0)!==id || read(bytes,2)!==0 || read(bytes,4)!==bytes.length-6) return null;
      return bytes.slice(6);
    }
    return bytes.length>=4 && crc(bytes)===0 ? bytes.slice(0,-2) : null;
  }
  function respond(mode,id,bytes,stations){
    const body=unpack(mode,id,bytes);
    if(!body || body.length!==6) return null;
    const [unit,fn]=body, regs=stations[unit];
    if(!regs) return null;
    const address=read(body,2), value=read(body,4);
    const exception=code=>pack(mode,id,[unit,fn|128,code]);
    if(fn===3){
      if(!value || value>125) return exception(3);
      if(address+value>regs.length) return exception(2);
      return pack(mode,id,[unit,3,2*value,...regs.slice(address,address+value).flatMap(word)]);
    }
    if(fn!==6) return exception(1);
    if(address!==1) return exception(2);
    if(value>[0,1000,5000,1][unit]) return exception(3);
    regs[address]=value;
    return pack(mode,id,body);
  }
  function exchange(state,unit,fn,address,value){
    const {mode,stations,fault}=state;
    const body=[unit,fn,...word(address),...word(value)];
    const log=(label,bytes=[])=>{
      const hex=bytes.map(b=>b.toString(16).padStart(2,'0')).join(' ').toUpperCase();
      state.frames.push(state.ms+' ms · '+unit+'站 '+label+' '+hex);
      if(state.frames.length>96) state.frames.shift();
    };
    for(let attempt=0;attempt<2;attempt++){
      const id=state.id=(state.id+1)&65535;
      const request=pack(mode,id,body);
      log(attempt?'重试 →':'请求 →',request);
      const response=fault==='offline'?null:respond(mode,id,request,stations);
      if(!response || fault==='late'){
        log('超时 30 ms');
        if(response) log('迟到 35 ms · 丢弃',response);
        continue;
      }
      log('应答 ←',response);
      const reply=unpack(mode,id,response);
      if(!reply || reply[0]!==unit || reply[1]!==fn) return null;
      if(fn===6) return reply.length===6 && reply.every((b,i)=>b===body[i]) ? [value] : null;
      if(reply[2]!==2*value || reply.length!==3+2*value) return null;
      return Array.from({length:value},(_,i)=>read(reply,3+2*i));
    }
    return null;
  }
  return {pack,unpack,respond,exchange};
})();
if(typeof module==='object') module.exports=Modbus;
