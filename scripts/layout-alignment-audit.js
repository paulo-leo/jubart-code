(()=>{
 const scope=document.body;if(!scope)return [];
 const selector='button,.badge,select,input:not([type=hidden]):not([type=radio]):not([type=checkbox]):not([type=range]):not([type=color]),.button-row,.plugin-actions,.environment-actions,.team-member-actions';
 const findings=[],seen=new Set();
 const name=e=>e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/).join('.'):''),center=r=>r.top+r.height/2;
 const visible=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&c.position!=='absolute'&&c.position!=='fixed';};
 function record(row){const k=JSON.stringify(row);if(!seen.has(k)){seen.add(k);findings.push(row);}}
 for(const parent of [scope,...scope.querySelectorAll('*')]){
  const css=getComputedStyle(parent);
  if(!['flex','inline-flex'].includes(css.display)||!['row','row-reverse'].includes(css.flexDirection)||css.alignItems!=='center')continue;
  const children=[...parent.children].filter(e=>e.matches(selector)&&visible(e)&&['auto','center'].includes(getComputedStyle(e).alignSelf));
  for(let i=0;i<children.length;i++)for(let j=i+1;j<children.length;j++){
   const a=children[i],b=children[j],ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();
   const horizontal=Math.min(ar.right,br.right)-Math.max(ar.left,br.left);
   const overlap=Math.min(ar.bottom,br.bottom)-Math.max(ar.top,br.top);
   if(horizontal>1||overlap<Math.min(ar.height,br.height)*.4)continue;
   const delta=Math.abs(center(ar)-center(br));if(delta<=1.5)continue;
   record({parent:name(parent),a:name(a),b:name(b),delta:Math.round(delta*10)/10,margins:[getComputedStyle(a).marginBlockStart,getComputedStyle(b).marginBlockStart]});
  }
 }
 for(const b of scope.querySelectorAll('button.btn,button.icon-btn')){
  if(!visible(b))continue;const r=b.getBoundingClientRect(),icon=b.querySelector(':scope > .ui-icon'),label=b.querySelector(':scope > .button-label');
  if(icon&&visible(icon)&&Math.abs(center(icon.getBoundingClientRect())-center(r))>1.5)record({parent:name(b),a:'icon',b:'button',delta:Math.round(Math.abs(center(icon.getBoundingClientRect())-center(r))*10)/10});
  if(label&&visible(label)&&Math.abs(center(label.getBoundingClientRect())-center(r))>1.5)record({parent:name(b),a:'label',b:'button',delta:Math.round(Math.abs(center(label.getBoundingClientRect())-center(r))*10)/10});
 }
 return findings;
})()
