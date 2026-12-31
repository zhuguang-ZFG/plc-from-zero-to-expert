// Mirror Studio controls so field bindings, pending writes and run locks stay shared.
const PlcHmi=(()=>{
  const byId=id=>document.getElementById(id);
  const panel=byId('hmi');
  const actions=[['network','network-step'],['scan','scan'],['run','run']];
  for(const [key,id] of actions)byId('hmi-'+key).onclick=()=>byId(id).click();
  let signature='',tiles=[];

  function rebuild(variables){
    for(const id of ['hmi-inputs','hmi-outputs','hmi-tags'])byId(id).replaceChildren();
    let index=0;
    tiles=variables.map(v=>{
      const input=v.scope==='input';
      const field=input?'studio-input-'+index++:null;
      const toggle=input&&v.type==='BOOL';
      const tile=document.createElement(toggle?'button':'div');
      tile.className='hmi-tag';
      if(toggle){
        tile.type='button';
        tile.onclick=()=>byId(field)?.click();
      }
      const title=document.createElement('strong'),detail=document.createElement('small');
      title.textContent=v.name;
      tile.append(title,detail);
      byId(input?'hmi-inputs':'hmi-outputs').append(tile);
      const label=document.createElement('label'),alias=document.createElement('input');
      alias.maxLength=32;
      alias.placeholder='显示名称';
      alias.oninput=()=>{title.textContent=alias.value.trim()||v.name;};
      label.append(v.name,alias);
      byId('hmi-tags').append(label);
      return {tile,detail,field,toggle};
    });
  }

  function update(state,running){
    if(!panel.open)return;
    for(const [key,id] of actions)byId('hmi-'+key).disabled=byId(id).disabled;
    byId('hmi-run').textContent=running?'暂停运行':'连续运行';
    const status=byId('hmi-status');
    status.classList.toggle('alarm',!!state?.fault);
    status.textContent=state?'第 '+state.scan+' 次扫描 · '+state.time+' ms · '+
      (state.fault?.message||byId('source-location').textContent):'请先编译程序';
    const variables=(state?.variables||[]).filter(v=>v.scope==='input'||v.scope==='output');
    const key=JSON.stringify(variables.map(v=>[v.name,v.type,v.scope]));
    if(key!==signature){rebuild(variables);signature=key;}
    variables.forEach((v,i)=>{
      const {tile,detail,field,toggle}=tiles[i];
      const control=field&&byId(field);
      const value=field?v.external:v.output;
      if(toggle){
        tile.disabled=!control||control.disabled;
        tile.setAttribute('aria-pressed',String(!!control?.checked));
      }
      tile.classList.toggle('on',value===true);
      detail.textContent=v.name+' · '+(field?'现场 ':'端子 ')+Number(value)+
        (field?' · 采样 ':' · 程序 ')+Number(v.value)+(control?.dataset.bound==='true'?' · 设备绑定':'');
    });
  }
  return {update};
})();
