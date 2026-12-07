// Declarative form controls: never render model-provided HTML.
const chatFormDrafts=new Map(),chatFormSubmitting=new Set();
function chatFormCard(m,f,t){
 const tr=JubartI18n.text,card=el('section','chat-form-card'),form=el('form','chat-form-fields'),editable=f.state==='pending'&&t?.messages.at(-1)?.id===m.id;
 const draft=chatFormDrafts.get(f.id)||Object.fromEntries((f.answers||[]).map(x=>[x.id,x.value]));if(editable)chatFormDrafts.set(f.id,draft);
 append(card,append(el('div','chat-form-header'),icon('file'),append(el('div'),el('strong','',f.title),f.description?el('p','muted',f.description):null),badge(tr(editable?'Aguardando respostas':f.state==='submitted'?'Respostas enviadas':'Formulário encerrado'),editable?'warn':'good')));
 for(const field of f.fields||[]){
  const box=el('fieldset','chat-form-field'),legend=el('legend','',field.label+(field.required?' *':''));box.append(legend);
  if(!editable){box.append(el('div','chat-form-answer',field.type==='checkbox'?(draft[field.id]?tr('Sim'):tr('Não')):String(draft[field.id]??'—')));form.append(box);continue;}
  if(field.type==='radio'){
   for(const o of field.options){const x=input(o.value,'','radio');x.name=f.id+'-'+field.id;x.checked=draft[field.id]===o.value;x.required=field.required;x.addEventListener('change',()=>{draft[field.id]=o.value;});box.append(append(el('label','chat-form-radio'),x,el('span','',o.label)));}
  }else{
   let x;if(field.type==='select'){x=select([{value:'',label:tr('Selecione uma opção')},...field.options],draft[field.id]??'');}
   else if(field.type==='textarea'){x=el('textarea');x.value=draft[field.id]??'';x.rows=3;x.maxLength=3000;}
   else{x=input(draft[field.id]??'',field.placeholder,field.type==='checkbox'?'checkbox':field.type);if(field.type==='checkbox')x.checked=draft[field.id]===true;else if(field.type==='number')x.step='any';else if(field.type==='text')x.maxLength=500;}
   x.setAttribute('aria-label',field.label);x.required=field.required&&field.type!=='checkbox';if(field.type==='checkbox'&&!Object.hasOwn(draft,field.id))draft[field.id]=false;
   const change=()=>{draft[field.id]=field.type==='checkbox'?x.checked:field.type==='number'?(x.value===''?null:x.valueAsNumber):x.value;};x.addEventListener('input',change);x.addEventListener('change',change);box.append(x);
  }form.append(box);
 }
 if(editable){
  const send=button(tr('Enviar respostas e continuar'),()=>{}, {ico:'arrow',cls:'btn primary',disabled:chatFormSubmitting.has(f.id)||isBusy()});send.type='submit';form.append(append(el('div','chat-form-footer'),el('small','muted',tr('As respostas serão usadas na mesma conversa. Não informe credenciais.')),send));
  form.addEventListener('submit',async e=>{e.preventDefault();if(chatFormSubmitting.has(f.id)||!form.reportValidity())return;chatFormSubmitting.add(f.id);send.disabled=true;try{scrollFollow=true;await call('chat.form.submit',{threadId:t.id,messageId:m.id,formId:f.id,answers:draft});chatFormDrafts.delete(f.id);render();}catch(e){toast(e.message,true);send.disabled=false;}finally{chatFormSubmitting.delete(f.id);}});
 }
 card.append(form);return card;
}
