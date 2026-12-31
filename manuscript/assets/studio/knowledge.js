/* The MkDocs index is built from the shipped textbook and loaded on demand. */
'use strict';
(()=>{
  const get=id=>document.getElementById(id),dialog=get('knowledge'),query=get('knowledge-query');
  const normalize=text=>text.toLowerCase().replaceAll(String.fromCharCode(8203),'');
  const chapters=/^ch(?:0[1-9]|1[0-9]|2[0-4])[/]$/;
  const sectionNames=['认知与准备','编程语言基础','工程方法与核心功能','汇川平台实战','系统集成与可靠性','精通与进阶'];
  const chapterEnds=[4,9,14,19,22,24];
  let catalog=null,loading=false;
  function links(items,host){
    const ul=document.createElement('ul');
    for(const {title,url} of items){const li=document.createElement('li'),a=document.createElement('a');a.textContent=title;a.href=url;li.append(a);ul.append(li);}
    host.append(ul);
  }
  function render(){
    const host=get('knowledge-results'),status=get('knowledge-status');
    host.replaceChildren();
    if(!catalog)return;
    const terms=normalize(query.value).trim().split(/\s+/).filter(Boolean);
    if(!terms.length){
      const home=catalog.filter(item=>chapters.test(item.location));
      let low=0;
      for(const [i,high] of chapterEnds.entries()){
        const group=document.createElement('details'),summary=document.createElement('summary');
        summary.textContent=sectionNames[i]+' · '+(low+1)+'–'+high+' 章';group.append(summary);
        links(home.filter(item=>{const n=Number(item.location.slice(2,4));return n>low&&n<=high;}),group);
        host.append(group);low=high;
      }
      const extra=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='实训、排错与附录';extra.append(summary);
      links(catalog.filter(i=>!i.location.includes('#')&&!chapters.test(i.location)&&i.location),extra);host.append(extra);
      status.textContent=home.length+' 章教材，另含图谱、附录和实训。';return;
    }
    const hits=catalog.map(item=>{
      const inTitle=terms.filter(term=>item.titleKey.includes(term)).length;
      return {item,score:terms.every(term=>item.titleKey.includes(term)||item.body.includes(term))?1+3*inTitle:0};
    }).filter(hit=>hit.score).sort((a,b)=>b.score-a.score);
    status.textContent=hits.length?'找到 '+hits.length+' 项'+(hits.length>40?'，显示前 40 项。':'。'):'没有找到。试试更短的关键词。';
    links(hits.slice(0,40).map(hit=>hit.item),host);
  }
  query.addEventListener('input',render);
  get('open-knowledge').onclick=async()=>{
    dialog.showModal();query.focus();
    if(catalog||loading)return;
    loading=true;const status=get('knowledge-status');status.textContent='正在读取教材索引…';
    try{
      const base=new URL('../../',location.href),response=await fetch(new URL('search/search_index.json',base));
      if(!response.ok)throw new Error('index');
      const {docs}=await response.json();
      catalog=docs.flatMap(({location,title,text})=>{
        const url=new URL(location||'./',base);
        if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return [];
        // Explicit index.html also works in packaged Windows WebView.
        if(url.pathname.endsWith('/'))url.pathname+='index.html';
        return [{location,title:title.replaceAll(String.fromCharCode(8203),''),url:url.href,titleKey:normalize(title),body:normalize(text||'')}];
      });
      render();
    }catch{
      catalog=null;status.textContent='教材索引暂时不可用。仍可从书目打开教材。';
      const home=new URL('../../index.html',location.href);
      links([{title:'打开教材首页',url:home.href}],get('knowledge-results'));
    }finally{loading=false;}
  };
})();
