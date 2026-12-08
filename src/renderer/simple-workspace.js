'use strict';
function simpleConversationDescription(thread){
 const title=String(conversationTitle(thread)||'').trim().toLocaleLowerCase();
 const messages=(thread.messages||[]).filter(m=>!m.pending&&!m.formOrigin&&!m.reviewOrigin&&typeof m.text==='string');
 for(const m of [...messages].reverse()){
  const value=m.text.split(/\r?\n/).map(v=>v.trim()).find(v=>v&&!v.startsWith('```')&&!v.startsWith('|')&&!v.startsWith('---'));
  if(!value)continue;
  const preview=value.replace(/^#{1,6}\s+|^[-*]\s+/g,'').replace(/[*_`]/g,'').replace(/\s+/g,' ').trim();
  if(preview&&preview.toLocaleLowerCase()!==title)return preview.slice(0,100)+(preview.length>100?'…':'');
 }
 return '';
}
// Secondary tools stay in a keyboard-accessible non-modal menu attached to the composer.
function simpleComposerMenu(actions){
 const tr=JubartI18n.text,root=el('div','simple-composer-menu'),panel=el('div','simple-tools-panel'),trigger=iconButton('plus',tr('Adicionar contexto e ferramentas'),()=>setOpen(panel.hidden));
 trigger.classList.add('simple-tools-trigger');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-haspopup','true');panel.hidden=true;
 function setOpen(open){panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open)panel.querySelector('button:not(:disabled)')?.focus({preventScroll:true});}
 panel.append(el('div','simple-tools-heading',tr('Contexto e ferramentas')));
 for(const item of actions){
  if(!item)continue;item.classList.add('simple-tools-action');const title=item.title||item.getAttribute('aria-label')||'';
  item.append(el('span','simple-tools-label',title));item.addEventListener('click',()=>setOpen(false));panel.append(item);
 }
 root.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){event.stopPropagation();setOpen(false);trigger.focus();}});
 root.addEventListener('focusout',()=>setTimeout(()=>{if(!root.contains(document.activeElement))setOpen(false);},0));
 return append(root,trigger,panel);
}

function simpleSessionSummary(t,p){
 const tr=JubartI18n.text,card=el('section','simple-session-summary'),recent=[...(t.messages||[])].reverse();
 const goal=recent.find(m=>m.role==='user'&&!m.formOrigin&&!m.reviewOrigin&&m.text),last=recent.find(m=>m.role==='assistant'&&!m.pending&&m.text),active=state.runs.find(r=>r.threadId===t.id&&['queued','running','pausing','paused'].includes(r.state));
 const excerpt=(m,max)=>{const text=String(m?.text||'').split(/\n\s*```/)[0].replace(/[*_`]/g,'').trim();return text.slice(0,max)+(text.length>max?'…':'');};
 append(card,append(el('div','simple-session-summary-head'),icon('chat'),el('strong','',tr('Resumo da conversa')),active?badge(stateName(active.state),'accent'):null),el('strong','simple-session-title',conversationTitle(t)),goal?append(el('div','simple-session-description'),el('small','muted',tr('Último pedido')),el('p','',excerpt(goal,280))):el('p','muted',tr('Sua próxima conversa começa aqui.')),last?append(el('div','simple-session-description'),el('small','muted',tr('Última resposta')),el('p','',excerpt(last,240))):null,append(el('div','simple-session-tools'),button(tr('Abrir código'),()=>openProjectEditor(p),{cls:'btn small',ico:'code'}),button(tr('Abrir terminal'),()=>openTerminal(undefined,{projectId:p.id}),{cls:'btn small',ico:'terminal'})));
 return card;
}
