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
    if(typeof name!=='string'||!name||!Array.isArray(state?.variables))return null;
    const key=name.toLowerCase();
    return state.variables.find(variable=>typeof variable?.name==='string'&&variable.name.toLowerCase()===key)||null;
  }
  function pathValue(root,path){
    if(typeof path!=='string'||!path)return{ok:false};
    let value=root;
    for(const part of path.replace(/\[(\d+)\]/g,'.$1').split('.')){
      if(!part||value===null||typeof value!=='object'||!Object.hasOwn(value,part))return{ok:false};
      value=value[part];
    }
    return{ok:true,value};
  }
  const comparisons={eq:(a,b)=>a===b,ne:(a,b)=>a!==b,gt:(a,b)=>a>b,gte:(a,b)=>a>=b,lt:(a,b)=>a<b,lte:(a,b)=>a<=b,
    between:(a,[min,max])=>a>=min&&a<=max,truthy:(a,b)=>Boolean(a)===b};
  const operators=Object.keys(comparisons);
  const isScalar=value=>typeof value==='boolean'||typeof value==='string'||Number.isFinite(value);
  function comparisonValid(operator,value){
    if(operator==='eq'||operator==='ne')return isScalar(value)||value===null;
    if(operator==='truthy')return typeof value==='boolean';
    if(operator==='between')return Array.isArray(value)&&value.length===2&&value.every(Number.isFinite)&&value[0]<=value[1];
    return Number.isFinite(value);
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
    if(!check||typeof check!=='object'||Array.isArray(check))return{ok:false,text:'验收条件无效'};
    const keys=operators.filter(key=>Object.hasOwn(check,key));
    if(Object.hasOwn(check,'noFault')&&check.noFault===true&&!keys.length&&check.var===undefined&&check.plant===undefined){
      const fault=state?.fault,ok=Boolean(state&&Object.hasOwn(state,'fault')&&fault===null);
      return{ok,text:(check.label||'程序不应执行故障')+(ok?'':fault?'，实际 '+fault.code+' '+fault.message:'，缺少故障状态')};
    }
    const [operator]=keys;
    if(keys.length!==1||Object.hasOwn(check,'noFault')||(check.var===undefined)===(check.plant===undefined)||!comparisonValid(operator,check[operator])){
      return{ok:false,text:(check.label||describe(check))+'，验收条件无效：须指定一个检查对象和一个有效的比较条件'};
    }
    let actual,exists=true;
    if(check.plant!==undefined){
      const resolved=pathValue(state?.plant,check.plant);
      exists=resolved.ok;actual=resolved.value;
    }else{
      const variable=findVariable(state,check.var),scope=check.scope??'value';
      if(!variable||!['value','output','external'].includes(scope)||!Object.hasOwn(variable,scope)||variable[scope]==null)exists=false;
      else actual=variable[scope];
    }
    const numeric=!['eq','ne','truthy'].includes(operator);
    const ok=exists&&(numeric?Number.isFinite(actual):isScalar(actual)||actual===null)&&comparisons[operator](actual,check[operator]);
    return{ok,text:describe(check)+(ok?'':'，实际为 '+(exists?JSON.stringify(actual):'缺少该变量或字段'))+(state?'（t='+state.time+' ms · 第 '+state.scan+' 次扫描）':'')};
  }
  async function grade(exercise,source,send){
    const result={ok:false,compileError:null,error:null,cases:[]};
    let reply;
    try{reply=await send(0,source);}catch(error){result.error='编译命令失败：'+error.message;return result;}
    if(reply?.ok!==true){result.compileError=reply?.error||{code:'E_COMPILE',message:'编译失败'};return result;}
    try{reply=await send(8,configurePayload(exercise));}catch(error){result.error='设备配置失败：'+error.message;return result;}
    if(reply?.ok!==true){result.error='设备配置失败：'+(reply?.error?.message||'未知错误');return result;}
    for(const test of exercise.tests||[]){
      const entry={name:test.name,ok:true,error:null,checks:[]};
      let state=null,aborted=false;
      const fail=message=>{entry.ok=false;entry.error=message;aborted=true;};
      const update=(response,message)=>{
        if(response?.ok!==true)fail(message+'：'+(response?.error?.message||'未知错误'));
        else if(!Number.isFinite(response.state?.time)||!Number.isInteger(response.state?.scan))fail(message+'：没有可检查的模拟快照');
        else state=response.state;
        return !aborted;
      };
      try{
        update(await send(5,''),'复位失败');
        for(const step of aborted?[]:test.steps||[]){
          let remaining=step.scans??0,mismatch=false;
          if(!Number.isSafeInteger(remaining)||remaining<0||
            (step.expect!==undefined&&!Array.isArray(step.expect))||
            (step.everyScan&&(remaining===0||!step.expect?.length))){
            fail('场景步的扫描次数或验收条件无效');break;
          }
          if(step.set){
            if(!update(await send(4,inputPayload(step.set)),'设置输入失败'))break;
          }
          if(step.faults){
            if(!update(await send(7,faultPayload(step.faults)),'设置故障失败'))break;
          }
          // Finish the interval after the first mismatch to preserve later steps' timing.
          do{
            if(remaining>0){
              const count=step.everyScan&&!mismatch?1:Math.min(1000,remaining);
              if(!update(await send(9,String(count)),'运行中止'))break;
              remaining-=count;
            }
            if(mismatch||(!step.everyScan&&remaining>0))continue;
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
      if(!entry.error&&!entry.checks.length)fail('场景没有验收条件');
      result.cases.push(entry);
    }
    result.ok=result.cases.length>0&&result.cases.every(entry=>entry.ok);
    return result;
  }
  return{grade,configurePayload,evaluate,inputPayload,faultPayload};
});
