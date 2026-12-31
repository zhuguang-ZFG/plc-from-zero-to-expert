/* Shared UI transport: browser Worker or the packaged native Rust session. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.PlcPlatform=api;})(globalThis,root=>{
  'use strict';
  const invoke=root.__TAURI__?.core?.invoke;
  class NativeTransport {
    constructor(call){this.call=call;this.queue=Promise.resolve();this.closed=false;}
    postMessage(data){
      this.queue=this.queue.then(async()=>{
        if(this.closed)return;
        try{
          const text=await this.call('plc_dispatch',{operation:data.operation,payload:data.payload||''});
          const result=JSON.parse(text);
          if(!this.closed)this.onmessage?.({data:{id:data.id,version:data.version,result}});
        }catch(error){if(!this.closed)this.onerror?.({message:String(error?.message||error)});}
      });
    }
    terminate(){this.closed=true;}
  }
  const desktop=typeof invoke==='function';
  if(desktop&&root.document){
    root.document.addEventListener('click',event=>{
      const anchor=event.target.closest?.('a[href]');if(!anchor)return;
      const url=new URL(anchor.href,root.location.href);
      if(['http:','https:'].includes(url.protocol)&&url.origin!==root.location.origin){
        event.preventDefault();invoke('open_external',{url:url.href}).catch(error=>root.alert('无法打开外部链接：'+error));
      }
    });
    root.document.addEventListener('DOMContentLoaded',()=>{
      if(root.parent!==root||root.document.getElementById('source'))return;
      const back=root.document.createElement('a');back.href='/assets/studio/index.html';back.textContent='返回仿真课堂';
      back.title='恢复上次编辑的工程；仿真从初始状态开始';
      back.style.cssText='position:fixed;bottom:20px;right:20px;z-index:999;background:#087b5d;color:white;padding:10px 16px;border-radius:8px;font:14px sans-serif;text-decoration:none';
      root.document.body.append(back);
    });
  }
  return{
    desktop,NativeTransport,
    createTransport:()=>desktop?new NativeTransport(invoke):new root.Worker('worker.js'),
    save:(name,contents)=>invoke('save_document',{name,contents}),
    open:()=>invoke('open_project')
  };
});
