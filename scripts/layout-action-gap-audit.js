(()=>{
 const header='.section-title,.page-heading,.project-section-head,.jsection-head,.product-section-title,.teams-pane-heading,.environment-title,.agents-list-heading,.docker-row,.graphic-title-row,.button-row,.plugin-actions,.modal-footer,.automation-footer,.project-run-controls,.jserver-bar,.catalog-toolbar,.business-filter,.chat-inspector-path,.theme-section-header';
 const surface='.empty-card,.product-canvas-empty,.card,.product-panel,.jpanel,.project-panel,.card-grid,.resource-list,.docker-service-grid,.marine-run-list,.product-layout,.jdata,.project-notice,.delivery-alert,.pipeline-list,.business-filter-panel,.project-test-record,.project-overview-grid,.project-handoffs,.jtable-wrap,.jtable,.teams-file-scope,.graphic-canvas-frame,.project-catalog-list,.capture-grid,.business-panel,.jresource-list';
 const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
 const controls=e=>e.matches('button.btn')?[e]:e.matches(header)?[...e.querySelectorAll('button.btn,button.icon-btn')].filter(visible):[];
 const key=e=>e.tagName.toLowerCase()+'.'+String(e.className||'').trim().replace(/\s+/g,'.');
 const out=[],seen=new Set();
 function check(parent,action,target,after){
  if(!target.matches(surface)||action.matches(surface))return;
  const tr=target.getBoundingClientRect(),ar=action.getBoundingClientRect();
  // A wrapped horizontal row is not a vertical adjacency.
  if(after?tr.top<ar.top+2:tr.top>ar.top-2)return;
  for(const b of controls(action)){
   const r=b.getBoundingClientRect(),overlap=Math.min(r.right,tr.right)-Math.max(r.left,tr.left);if(overlap<Math.min(r.width,tr.width)*.25)continue;
   const gap=after?tr.top-r.bottom:r.top-tr.bottom;
   if(gap>=8||gap< -2)continue;
   const item={parent:key(parent),action:key(action),target:key(target),direction:after?'below':'above',gap:Math.round(gap*10)/10,button:b.textContent.trim().slice(0,75)};
   const id=JSON.stringify(item);if(!seen.has(id)){seen.add(id);out.push(item);}
  }
 }
 for(const parent of document.querySelectorAll('div,section,article,aside,main')){
  const children=[...parent.children].filter(visible);
  for(let i=0;i<children.length-1;i++){const a=children[i],b=children[i+1];check(parent,a,b,true);check(parent,b,a,false);}
 }
 return out;
})()
