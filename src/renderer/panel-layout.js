'use strict';
// Layout-only preferences. Keep the original responsive sizes when unset.
const panelWidthStorage='jubart.panel-widths.v1';
const resizePanels=[
 {id:'sidebar',selector:'.app>.sidebar',side:'right',min:155,max:420,label:'Menu lateral',base:w=>w<=850?175:w<=1050?215:248},
 {id:'explorer',selector:'.files-pane',side:'right',min:165,max:540,label:'Explorador',base:w=>w<=850?170:w<=1050?205:258},
 {id:'inspector',selector:'.chat-inspector',side:'left',min:185,max:620,label:'Painel do projeto',base:w=>w<=920?222:w<=1150?252:300}
];
let panelWidths={},panelDrag=null,panelGeometryFrame=0;
try{const stored=JSON.parse(localStorage.getItem(panelWidthStorage)||'{}');for(const p of resizePanels)if(Number.isFinite(stored?.[p.id]))panelWidths[p.id]=Math.round(Math.max(p.min,Math.min(p.max,stored[p.id])));}catch{}
function persistPanelWidths(){try{if(Object.keys(panelWidths).length)localStorage.setItem(panelWidthStorage,JSON.stringify(panelWidths));else localStorage.removeItem(panelWidthStorage);}catch{}}
function activeResizePanels(){return resizePanels.map(p=>({...p,node:document.querySelector(p.selector)})).filter(p=>p.node&&getComputedStyle(p.node).display!=='none');}
function reservePanelSpace(){return 260+(document.querySelector('.context-pane')?.getBoundingClientRect().width||0);}
function fitPanelWidths(){
 const w=root.clientWidth||innerWidth,visible=activeResizePanels(),sizes={};
 for(const p of visible)sizes[p.id]=Math.max(p.min,Math.min(p.max,panelWidths[p.id]??p.base(w)));
 let excess=Math.max(0,Object.values(sizes).reduce((n,v)=>n+v,0)-Math.max(0,w-reservePanelSpace()));
 // Preserve the center on smaller windows; never erase the saved wider layout.
 for(const p of [...visible].reverse()){const delta=Math.min(excess,sizes[p.id]-p.min);sizes[p.id]-=delta;excess-=delta;}
 return {visible,sizes,w};
}
function applyPanelWidths(){
 const {visible,sizes,w}=fitPanelWidths();
 for(const p of resizePanels){if(sizes[p.id]!==undefined)root.style.setProperty('--panel-'+p.id+'-width',sizes[p.id]+'px');else root.style.removeProperty('--panel-'+p.id+'-width');}
 const total=Object.values(sizes).reduce((n,v)=>n+v,0);
 for(const p of visible){const handle=p.node.querySelector(':scope>.panel-resize-handle');if(!handle)continue;const current=sizes[p.id],max=Math.max(p.min,Math.min(p.max,w-reservePanelSpace()-(total-current)));handle.setAttribute('aria-valuemin',String(p.min));handle.setAttribute('aria-valuemax',String(max));handle.setAttribute('aria-valuenow',String(current));}
}
function resizePanel(id,width){
 const {visible,sizes,w}=fitPanelWidths(),p=visible.find(x=>x.id===id);if(!p)return;
 const other=Object.entries(sizes).filter(([k])=>k!==id).reduce((n,[,v])=>n+v,0),max=Math.max(p.min,Math.min(p.max,w-reservePanelSpace()-other));
 panelWidths[id]=Math.round(Math.max(p.min,Math.min(max,width)));applyPanelWidths();queuePanelGeometry();
}
function queuePanelGeometry(){if(panelGeometryFrame)return;panelGeometryFrame=requestAnimationFrame(()=>{panelGeometryFrame=0;if(mode==='browser'||page==='mobile')syncBrowserBounds();if(mode==='terminal'||terminalDrawer)terminalWidget?.fit();});}
function resetPanelWidths(id=null){if(id)delete panelWidths[id];else panelWidths={};persistPanelWidths();applyPanelWidths();queuePanelGeometry();}
function finishPanelDrag(e){
 if(!panelDrag||e?.pointerId!==undefined&&e.pointerId!==panelDrag.pointerId)return;
 const d=panelDrag;panelDrag=null;root.classList.remove('panel-resizing');delete root.dataset.resizingPanel;
 window.removeEventListener('pointermove',movePanelDrag,true);window.removeEventListener('pointerup',finishPanelDrag,true);window.removeEventListener('pointercancel',finishPanelDrag,true);window.removeEventListener('blur',finishPanelDrag);
 try{if(d.handle.hasPointerCapture(d.pointerId))d.handle.releasePointerCapture(d.pointerId);}catch{}
 persistPanelWidths();queuePanelGeometry();
}
function movePanelDrag(e){if(!panelDrag||e.pointerId!==panelDrag.pointerId)return;e.preventDefault();if(Math.abs(e.clientX-panelDrag.x)<1&&!panelDrag.moved)return;panelDrag.moved=true;resizePanel(panelDrag.id,panelDrag.width+(e.clientX-panelDrag.x)*panelDrag.sign);}
function mountPanelLayout(){
 for(const p of activeResizePanels()){
  const h=el('div','panel-resize-handle resize-'+p.side);h.tabIndex=0;h.dataset.panelResize=p.id;h.setAttribute('role','separator');h.setAttribute('aria-orientation','vertical');h.setAttribute('aria-label',JubartI18n.text('Redimensionar painel')+' · '+JubartI18n.text(p.label));h.title=shortcutTooltip(JubartI18n.text('Arraste para redimensionar · Clique duas vezes para restaurar'),'resetPanelWidths');
  h.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();if(panelDrag)finishPanelDrag();panelDrag={id:p.id,x:e.clientX,width:p.node.getBoundingClientRect().width,sign:p.side==='right'?1:-1,pointerId:e.pointerId,handle:h,moved:false};root.classList.add('panel-resizing');root.dataset.resizingPanel=p.id;try{h.setPointerCapture(e.pointerId);}catch{}window.addEventListener('pointermove',movePanelDrag,true);window.addEventListener('pointerup',finishPanelDrag,true);window.addEventListener('pointercancel',finishPanelDrag,true);window.addEventListener('blur',finishPanelDrag);});
  h.addEventListener('dblclick',e=>{e.preventDefault();resetPanelWidths(p.id);});
  h.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||e.ctrlKey||e.metaKey||e.altKey)return;e.preventDefault();e.stopPropagation();if(e.key==='Home')resetPanelWidths(p.id);else resizePanel(p.id,e.key==='End'?p.max:p.node.getBoundingClientRect().width+(e.key==='ArrowRight'?1:-1)*(p.side==='right'?1:-1)*(e.shiftKey?40:12));persistPanelWidths();});
  p.node.classList.add('resizable-panel');p.node.append(h);
 }
 applyPanelWidths();
}
window.addEventListener('resize',()=>{applyPanelWidths();queuePanelGeometry();});
