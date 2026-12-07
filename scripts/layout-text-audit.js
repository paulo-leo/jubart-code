(()=>{
 const selectors=['.editor-empty > p','.welcome-head > p','.product-canvas-empty > p','.notification-empty > p','.graphic-welcome > p','.teams-welcome-mini > p','.teams-chat-empty > p','.agents-empty > p','.teams-hero p','.page-heading p','.section-title p','.project-section-head p','.jsection-head p','.product-section-title p','.teams-pane-heading p','.environment-header p','.agents-list-heading p'];
 const found=[],ctx=document.createElement('canvas').getContext('2d');
 for(const p of document.querySelectorAll(selectors.join(','))){
  const text=p.textContent.trim(),r=p.getBoundingClientRect(),style=getComputedStyle(p),parent=p.parentElement,cs=getComputedStyle(parent);
  if(!r.width||!r.height||!text||text.includes('\n')||p.querySelector('br')||style.whiteSpace!=='normal'||style.visibility==='hidden')continue;
  let available=parent.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
  if(['flex','inline-flex'].includes(cs.display)&&cs.flexDirection.startsWith('row')){
   const others=[...parent.children].filter(n=>n!==p&&n.getBoundingClientRect().width>0);
   available-=others.reduce((s,n)=>s+n.getBoundingClientRect().width,0)+others.length*(parseFloat(cs.columnGap)||0);
  }
  ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;const width=ctx.measureText(text).width+(parseFloat(style.letterSpacing)||0)*Math.max(0,text.length-1);
  const range=document.createRange();range.selectNodeContents(p);const lines=new Set([...range.getClientRects()].filter(x=>x.width>0).map(x=>Math.round(x.top)));
  if(lines.size>1&&width+5<available&&width>r.width+2)found.push({scope:parent.className||parent.tagName,text:text.slice(0,100),lines:lines.size,width:Math.round(width),available:Math.round(available),actual:Math.round(r.width)});
  if(p.scrollWidth>p.clientWidth+3&&style.overflowX==='visible')found.push({scope:parent.className||parent.tagName,text:text.slice(0,100),overflow:p.scrollWidth-p.clientWidth});
 }
 return found;
})()
