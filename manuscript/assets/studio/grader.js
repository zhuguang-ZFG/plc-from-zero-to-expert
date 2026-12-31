/* Behavior grader: runs the submitted program and scenario steps in the shared Rust kernel.
   It never inspects source text; every verdict comes from sampled snapshots. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PlcGrader=api;
})(globalThis,()=>{
  'use strict';
  const defaults={onDelay:20,offDelay:30,travel:1000,targetSpeed:200,acceleration:500,deceleration:500,sensorResponse:2,inputFilter:3,stroke:100,parcelLength:60,metalTarget:true,stepsPerRev:200,microsteps:16};
  function configurePayload(exercise){
    const plant=exercise.plant||'none';
    const p=Object.assign({},defaults,exercise.settings||{});
    return [plant,plant==='none'?0:1,p.onDelay,p.offDelay,p.travel,p.targetSpeed,p.acceleration,p.deceleration,p.sensorResponse,p.inputFilter,p.stroke,p.parcelLength,Number(p.metalTarget),p.stepsPerRev,p.microsteps].join(',');
  }
  function inputValue(value){return value===true?'1':value===false?'0':String(value);}
  function inputPayload(inputs){
    return Object.entries(inputs||{}).map(([name,value])=>name+'='+inputValue(value)).join('\n');
  }
  function faultPayload(faults){
    const f=faults||{};
    return [f.jam,f.feedback,f.sensor,f.drive].map(value=>value?1:0).join(',');
  }
  function findVariable(state,name){
    const key=String(name).toLowerCase();
    return state?.variables?.find(variable=>variable.name.toLowerCase()===key)||null;
  }
  function pathValue(root,path){
    let value=root;
    for(const part of String(path).replace(/\[(\d+)\]/g,'.$1').split('.').filter(Boolean)){
      if(value===null||value===undefined||typeof value!=='object'||!(part in value))return{ok:false};
      value=value[part];
    }
    return{ok:true,value};
  }
  function comparison(actual,check){
    if(Object.hasOwn(check,'eq'))return actual===check.eq;
    if(Object.hasOwn(check,'ne'))return actual!==check.ne;
    if(Object.hasOwn(check,'gt'))return actual>check.gt;
    if(Object.hasOwn(check,'gte'))return actual>=check.gte;
    if(Object.hasOwn(check,'lt'))return actual<check.lt;
    if(Object.hasOwn(check,'lte'))return actual<=check.lte;
    if(Array.isArray(check.between))return actual>=check.between[0]&&actual<=check.between[1];
    if(Object.hasOwn(check,'truthy'))return Boolean(actual)===Boolean(check.truthy);
    return true;
  }
  function describe(check){
    if(check.label)return check.label;
    const scope={value:'',output:'（输出端子）',external:'（现场输入）'}[check.scope||'value']||'';
    const name=check.var!==undefined?check.var+scope:'plant.'+check.plant;
    if(Object.hasOwn(check,'eq'))return name+' 应为 '+JSON.stringify(check.eq);
    if(Object.hasOwn(check,'ne'))return name+' 不应为 '+JSON.stringify(check.ne);
    if(Object.hasOwn(check,'gt'))return name+' 应大于 '+check.gt;
    if(Object.hasOwn(check,'gte'))return name+' 应不小于 '+check.gte;
    if(Object.hasOwn(check,'lt'))return name+' 应小于 '+check.lt;
    if(Object.hasOwn(check,'lte'))return name+' 应不大于 '+check.lte;
    if(Array.isArray(check.between))return name+' 应在 '+check.between[0]+'..'+check.between[1]+' 之间';
    if(Object.hasOwn(check,'truthy'))return name+' 应为 '+check.truthy;
    return name;
  }
  function evaluate(state,check){
    if(check.noFault){
      const ok=!state?.fault;
      return{ok,text:(check.label||'程序不应执行故障')+(ok?'':'，实际 '+state.fault.code+' '+state.fault.message)};
    }
    let actual,exists=true;
    if(check.plant!==undefined){
      const resolved=pathValue(state?.plant,check.plant);
      exists=resolved.ok;actual=resolved.value;
    }else{
      const variable=findVariable(state,check.var),scope=check.scope||'value';
      if(!variable)exists=false;else actual=variable[scope];
    }
    const ok=exists&&comparison(actual,check);
    return{ok,text:describe(check)+(ok?'':'，实际为 '+(exists?JSON.stringify(actual):'缺少该变量或字段'))+(state?'（t='+state.time+' ms · 第 '+state.scan+' 次扫描）':'')};
  }
  async function grade(exercise,source,send){
    const result={ok:false,compileError:null,error:null,cases:[]};
    let reply;
    try{reply=await send(0,source);}catch(error){result.error='编译命令失败：'+error.message;return result;}
    if(!reply?.ok){result.compileError=reply?.error||{code:'E_COMPILE',message:'编译失败'};return result;}
    try{reply=await send(8,configurePayload(exercise));}catch(error){result.error='设备配置失败：'+error.message;return result;}
    if(!reply?.ok){result.error='设备配置失败：'+(reply?.error?.message||'未知错误');return result;}
    for(const test of exercise.tests||[]){
      const entry={name:test.name,ok:true,error:null,checks:[]};
      let state=null,aborted=false;
      const fail=message=>{entry.ok=false;entry.error=message;aborted=true;};
      try{
        reply=await send(5,'');
        if(!reply?.ok)fail('复位失败：'+(reply?.error?.message||'未知错误'));
        else state=reply.state;
        for(const step of aborted?[]:test.steps||[]){
          if(step.set){
            reply=await send(4,inputPayload(step.set));
            if(!reply?.ok){fail('设置输入失败：'+(reply?.error?.message||'未知错误'));break;}
            state=reply.state;
          }
          if(step.faults){
            reply=await send(7,faultPayload(step.faults));
            if(!reply?.ok){fail('设置故障失败：'+(reply?.error?.message||'未知错误'));break;}
            state=reply.state;
          }
          let remaining=step.scans||0, mismatch=false;
          // Finish the interval after the first mismatch to preserve later steps' timing.
          do{
            if(remaining>0){
              const count=step.everyScan&&!mismatch?1:Math.min(1000,remaining);
              reply=await send(9,String(count));
              if(!reply?.ok){fail('运行中止：'+(reply?.error?.message||'未知错误'));break;}
              state=reply.state;
              remaining-=count;
            }
            if(mismatch||(!step.everyScan&&remaining>0))continue;
            if(!state){fail('没有可检查的模拟快照');break;}
            for(const check of step.expect||[]){
              const evaluated=evaluate(state,check);
              if(!evaluated.ok){
                mismatch=true;
                entry.ok=false;
                if(step.everyScan)evaluated.text='本段第 '+(step.scans-remaining)+' 拍首次不符 · '+evaluated.text;
              }
              entry.checks.push(evaluated);
            }
          }while(remaining>0);
          if(aborted)break;
        }
      }catch(error){fail('执行异常：'+error.message);}
      if(entry.error||entry.checks.some(check=>!check.ok))entry.ok=false;
      result.cases.push(entry);
    }
    result.ok=result.cases.length>0&&result.cases.every(entry=>entry.ok);
    return result;
  }
  return{grade,configurePayload,evaluate,inputPayload,faultPayload};
});
