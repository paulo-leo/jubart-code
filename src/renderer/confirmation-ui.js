'use strict';
// Keep confirmations independent of the editing modal below them. In
// particular, application rerenders do not erase the pending decision.
const confirmationRoot=$('#confirmation-root'),confirmationQueue=[];
let activeConfirmation=null,confirmationFocus=null,confirmationInert=null;
function confirmationVisible(){return !!activeConfirmation;}
function requestConfirmation(message,detail='',label=JubartI18n.text('Confirmar')){
 return new Promise(resolve=>enqueueConfirmation({message,detail,label,cancelLabel:JubartI18n.text('Cancelar'),resolve}));
}
function enqueueConfirmation(entry){
 confirmationQueue.push(entry);
 if(!activeConfirmation)showNextConfirmation();
}
function showNextConfirmation(){
 if(activeConfirmation)return;
 const entry=confirmationQueue.shift();
 if(!entry){
  confirmationRoot.replaceChildren();
  if(confirmationInert){root.inert=confirmationInert.root;modalRoot.inert=confirmationInert.modal;confirmationInert=null;}
  syncBrowserBounds();if(confirmationFocus?.isConnected)confirmationFocus.focus({preventScroll:true});confirmationFocus=null;return;
 }
 if(!confirmationInert){confirmationFocus=document.activeElement;confirmationInert={root:root.inert,modal:modalRoot.inert};root.inert=true;modalRoot.inert=true;}
 activeConfirmation=entry;
 const overlay=el('div','overlay jubart-confirmation-overlay'),box=el('section','modal jubart-confirmation-dialog');
 box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','jubart-confirmation-title');
 const title=el('h2','',entry.message);title.id='jubart-confirmation-title';
 const detail=el('div','jubart-confirmation-detail',entry.detail||'');detail.id='jubart-confirmation-detail';
 if(entry.detail)box.setAttribute('aria-describedby',detail.id);
 const cancel=button(entry.cancelLabel||JubartI18n.text('Cancelar'),()=>settleConfirmation(false),{cls:'btn jubart-confirm-cancel'});
 const yes=button(entry.label||JubartI18n.text('Confirmar'),()=>settleConfirmation(true),{cls:'btn primary jubart-confirm-accept',ico:'check'});
 append(box,append(el('div','jubart-confirmation-head'),img('assets/icon.png'),append(el('div'),el('small','eyebrow','JUBART CODE'),title)),entry.detail?detail:null,append(el('div','modal-footer'),entry.info?null:cancel,yes));
 overlay.append(box);confirmationRoot.replaceChildren(overlay);
 overlay.addEventListener('mousedown',e=>{if(e.target===overlay)settleConfirmation(false);});
 syncBrowserBounds();(entry.info?yes:cancel).focus({preventScroll:true});
}
function settleConfirmation(approved,notify=true){
 const entry=activeConfirmation;if(!entry)return;
 activeConfirmation=null;confirmationRoot.replaceChildren();
 if(notify)entry.resolve?.(approved===true);
 showNextConfirmation();
}
function dismissHostConfirmation(id){
 const queued=confirmationQueue.findIndex(e=>e.id===id);if(queued!==-1)confirmationQueue.splice(queued,1);
 if(activeConfirmation?.id===id)settleConfirmation(false,false);
}
// Capture on the window, ahead of the editor/ordinary-modal key handlers.
window.addEventListener('keydown',e=>{
 if(!activeConfirmation)return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();settleConfirmation(false);return;}
 const controls=[...confirmationRoot.querySelectorAll('button:not(:disabled)')];
 if(e.key==='Tab'){e.preventDefault();e.stopImmediatePropagation();const i=controls.indexOf(document.activeElement);controls[i<0?(e.shiftKey?controls.length-1:0):(i+(e.shiftKey?-1:1)+controls.length)%controls.length]?.focus();return;}
 // Only a focused confirmation control handles Enter/Space.
 if(!confirmationRoot.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();return;}
 // Do not allow global application shortcuts while the confirmation is open.
 if(e.key==='Enter'||e.key===' '){e.stopImmediatePropagation();return;}if(e.key!=='ArrowUp'&&e.key!=='ArrowDown'&&e.key!=='PageUp'&&e.key!=='PageDown')e.preventDefault();e.stopImmediatePropagation();
},true);
if(window.jubart){
 window.jubart.onConfirmation(entry=>enqueueConfirmation({...entry,resolve:approved=>void window.jubart.answerConfirmation(entry.id,approved).catch(e=>toast(e.message,true))}));
 window.jubart.onConfirmationCancel(dismissHostConfirmation);
}
