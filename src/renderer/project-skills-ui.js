'use strict';
const skillWorkspaceCache=new Map(),skillWorkspaceBusy=new Set(),skillWorkspaceFilters=new Map();
function redrawSkillWorkspace(p){for(const box of document.querySelectorAll('[data-skill-workspace]'))if(box.dataset.skillWorkspace===p.id)drawSkillWorkspace(box,state.projects.find(x=>x.id===p.id)||p);}
async function refreshSkillWorkspace(p){
 if(!p||p.location==='ssh'||skillWorkspaceBusy.has(p.id))return;
 skillWorkspaceBusy.add(p.id);redrawSkillWorkspace(p);
 try{skillWorkspaceCache.set(p.id,{catalog:await call('project.skills.catalog',{projectId:p.id})});}
 catch(e){skillWorkspaceCache.set(p.id,{error:e.message});}
 finally{skillWorkspaceBusy.delete(p.id);redrawSkillWorkspace(p);}
}
function projectSkillWorkspace(p){
 const box=el('div','skill-workspace');box.dataset.skillWorkspace=p.id;drawSkillWorkspace(box,p);
 if(!skillWorkspaceCache.has(p.id)&&!skillWorkspaceBusy.has(p.id)&&p.location!=='ssh')void refreshSkillWorkspace(p);
 return box;
}
function drawSkillWorkspace(box,p){
 const tr=JubartI18n.text,cache=skillWorkspaceCache.get(p.id),catalog=cache?.catalog,busy=skillWorkspaceBusy.has(p.id);
 const filter=skillWorkspaceFilters.get(p.id)||{owner:'all',kind:'all',query:''};skillWorkspaceFilters.set(p.id,filter);
 const toolbar=append(el('div','skill-workspace-heading'),append(el('div','skill-workspace-identity'),append(el('span','skill-workspace-symbol'),icon('book')),append(el('div'),el('h2','',tr('Skills do projeto')),el('p','muted',tr('Instruções e conhecimentos reutilizáveis, no diretório original de cada agente.')))),append(el('div','button-row'),button(tr(busy?'Carregando…':'Atualizar'),()=>refreshSkillWorkspace(p),{cls:'btn small',ico:'refresh',disabled:busy||p.location==='ssh'}),button(tr('Nova Skill'),()=>newProjectReference(p,catalog),{cls:'btn primary small',ico:'plus',disabled:busy||!catalog})));
 box.replaceChildren(toolbar);
 if(p.location==='ssh'){box.append(el('div','project-notice',tr('Skills em disco são locais.')));return;}
 if(cache?.error)box.append(el('div','project-notice',cache.error));
 if(!catalog){if(!cache?.error)box.append(el('div','git-empty',tr('Carregando…')));return;}
 const rows=catalog.rows,tabbar=el('nav','skill-origin-tabs');tabbar.setAttribute('role','tablist');tabbar.setAttribute('aria-label',tr('Origem das Skills'));
 for(const group of [{owner:'all',origin:tr('Todas'),folder:''},...catalog.sources]){
  const count=group.owner==='all'?rows.length:rows.filter(s=>s.owner===group.owner).length;
  const b=button(group.origin,()=>{filter.owner=group.owner;redrawSkillWorkspace(p);},{cls:'skill-origin-tab'+(filter.owner===group.owner?' selected':''),ico:group.owner==='all'?'layers':'book',title:group.folder||tr('Todas')});b.setAttribute('role','tab');b.setAttribute('aria-selected',String(filter.owner===group.owner));b.dataset.skillOrigin=group.owner;b.append(el('span','skill-origin-count',count));tabbar.append(b);
 }
 const search=input(filter.query,tr('Pesquisar Skills e guias…')),kind=select([{value:'all',label:tr('Todos os tipos')},{value:'skill',label:'SKILL.md'},{value:'guide',label:tr('Guias de agentes')}],filter.kind,v=>{filter.kind=v;paint();}),list=el('div','skill-reference-list'),counter=el('small','muted');
 function paint(){
  const q=filter.query.toLocaleLowerCase(),visible=rows.filter(s=>(filter.owner==='all'||s.owner===filter.owner)&&(filter.kind==='all'||(filter.kind==='guide')===s.guide)&&(!q||(s.name+' '+s.path+' '+s.origin).toLocaleLowerCase().includes(q)));
  counter.textContent=visible.length+' / '+rows.length;
  list.replaceChildren(...(visible.length?visible.map(s=>append(el('article','skill-reference-row'),append(el('span','skill-reference-icon'),icon(s.guide?'file':'book')),append(el('div','skill-reference-info'),append(el('div','skill-reference-title'),el('strong','',s.name),badge(s.origin,'accent'),badge(s.guide?tr('Guia'):'SKILL.md')),el('small','mono muted',s.path)),append(el('div','skill-reference-actions'),button(tr('Editar'),()=>editProjectReference(p,s),{cls:'btn small',ico:'edit'}),button(tr('Revisar com IA'),()=>editProjectReference(p,s,true),{cls:'btn small',ico:'spark',disabled:!s.reviewable||!state.providers.some(x=>x.kind!=='jubart')})))):[el('div','git-empty',tr('Nenhuma Skill ou guia encontrado.'))]));
 }
 search.addEventListener('input',()=>{filter.query=search.value;paint();});paint();
 const enabled=el('input');enabled.type='checkbox';enabled.checked=p.projectSkillsEnabled!==false;enabled.addEventListener('change',action(async()=>{await call('project.skills.enable',{projectId:p.id,enabled:enabled.checked});}));
 box.append(append(el('div','skill-context-card'),icon('shield'),append(el('div'),el('strong','',tr('Contexto dos agentes')),el('small','muted',tr('As referências do projeto são selecionadas conforme a relevância e os limites de contexto. Nenhuma permissão é ampliada.'))),append(el('label','check-row'),enabled,tr('Usar nas conversas'))),tabbar,append(el('section','card skill-library-card'),append(el('div','skill-library-toolbar'),search,kind,counter),list),el('p','muted skill-workspace-note',tr('Somente Markdown reconhecido do projeto. Arquivos pessoais, credenciais e links simbólicos não são editados aqui.')));
}
function newProjectReference(p,catalog){
 const tr=JubartI18n.text,owner=select(catalog.sources.map(s=>({value:s.owner,label:s.origin})),'jubart'),slug=input('','minha-skill'),name=input('','Minha Skill'),description=el('textarea','studio-textarea');description.placeholder=tr('Descreva o objetivo e as orientações da Skill.');
 let close;close=modal(tr('Nova Skill'),append(el('div','skill-create-form'),field(tr('Origem'),owner),field(tr('Identificador'),slug),field(tr('Nome'),name),field(tr('Descrição'),description),el('p','muted',tr('O documento será criado na pasta de Skills da origem escolhida, sem substituir arquivos existentes.'))),[button(tr('Cancelar'),()=>close()),button(tr('Criar Skill'),async()=>{
  const key=slug.value.trim(),label=name.value.trim(),body=description.value.trim();if(!key||!label||!body)throw Error(tr('Informe nome e conteúdo da Skill.'));
  const content=owner.value==='jubart'?'# '+label+'\n\n'+body+'\n':'---\nname: '+key+'\ndescription: '+JSON.stringify(label)+'\n---\n\n# '+label+'\n\n'+body+'\n';
  const saved=await call('project.skills.write',{projectId:p.id,create:true,owner:owner.value,slug:key,expectedHash:null,content});if(saved){close();await refreshSkillWorkspace(p);toast(tr('Skill salva.'));}
 },{cls:'btn primary small',ico:'save'})]);
}
async function editProjectReference(p,row,focusAI=false){
 const tr=JubartI18n.text,data=await call('project.skills.read',{projectId:p.id,path:row.path}),draft=el('textarea','skill-source-editor');draft.value=data.content;draft.spellcheck=false;draft.setAttribute('aria-label',tr('Conteúdo Markdown'));
 const providers=state.providers.filter(x=>x.kind!=='jubart'),providerPicker=select(providers.map(x=>({value:x.id,label:x.name+' · '+(x.model||tr('Padrão'))})),providers.find(x=>x.id===state.settings.providerId)?.id||providers[0]?.id||'');
 const objective=input('',tr('Ex.: adequar aos padrões atuais do projeto'));objective.maxLength=1500;
 const note=el('small','muted'),result=el('div','skill-review-result'),preview=el('div','skill-markdown-preview'),tabs=el('div','skill-editor-tabs');let close,working=false,active='source',lastReview=null;
 const save=button(tr('Salvar alterações'),async()=>{if(working||draft.value===data.content)return;const saved=await call('project.skills.write',{projectId:p.id,path:data.path,expectedHash:data.hash,content:draft.value});if(saved){close();await refreshSkillWorkspace(p);toast(tr('Skill salva.'));}},{cls:'btn primary small',ico:'save',disabled:true});
 const analyze=button(tr('Revisar com IA'),()=>review('review'),{cls:'btn small',ico:'spark'}),adapt=button(tr('Adequar com IA'),()=>review('adapt'),{cls:'btn small primary',ico:'spark'});
 function update(){const bytes=new TextEncoder().encode(draft.value).length;note.textContent=Math.round(bytes/1024*10)/10+' KiB · '+tr(draft.value===data.content?'Sem alterações':'Alterações não salvas');save.disabled=working||draft.value===data.content||!draft.value.trim();analyze.disabled=adapt.disabled=working||!providers.length||bytes>32768||!draft.value.trim();}
 function showTab(id){active=id;for(const b of tabs.children)b.classList.toggle('selected',b.dataset.skillEditorTab===id);draft.hidden=id!=='source';preview.hidden=id!=='preview';if(id==='preview')preview.replaceChildren(markdown(draft.value));}
 for(const [id,label] of [['source','Markdown'],['preview',tr('Visualização')]]){const b=button(label,()=>showTab(id),{cls:'skill-origin-tab'+(id===active?' selected':'')});b.dataset.skillEditorTab=id;tabs.append(b);}
 async function review(mode){
  if(working)return;const submitted=draft.value;working=true;result.replaceChildren(append(el('div','skill-review-loading'),img('assets/whale.svg'),el('span','',tr('A IA está revisando a referência…'))));update();
  try{const answer=await call('project.skills.review',{projectId:p.id,path:data.path,expectedHash:data.hash,content:submitted,providerId:providerPicker.value,objective:objective.value,mode});lastReview=answer;
   result.replaceChildren(append(el('div','skill-review-heading'),icon('spark'),el('strong','',tr('Revisão da IA'))),markdown(answer.review));
   if(typeof answer.content==='string'){const diff=el('details','delivery-details');diff.append(el('summary','',tr('Comparar proposta com o texto atual')),append(el('div','diff-grid'),append(el('div'),el('h3','',tr('Antes')),el('pre','diff-before',submitted)),append(el('div'),el('h3','',tr('Depois')),el('pre','diff-after',answer.content))));result.append(diff,button(tr('Usar proposta'),async()=>{if(draft.value!==submitted&&!await requestConfirmation(tr('Substituir o rascunho atual pela proposta?')))return;draft.value=lastReview.content;showTab('source');update();},{cls:'btn primary small',ico:'check'}));}
  }catch(e){result.replaceChildren(el('div','project-notice',e.message));}finally{working=false;update();}
 }
 draft.addEventListener('input',update);
 const ai=append(el('details','skill-ai-tools'),append(el('summary'),icon('spark'),el('strong','',tr('Revisão e adequação com IA')),el('span','spacer'),badge(tr('Opcional'))),el('p','muted',tr('Somente o documento selecionado e o objetivo informado são enviados ao provedor. A proposta não altera o arquivo até você salvar.')),field(tr('Provedor de IA'),providerPicker),field(tr('Objetivo da revisão (opcional)'),objective),append(el('div','button-row'),analyze,adapt),result);ai.open=focusAI;
 const body=append(el('div','skill-editor-dialog'),append(el('div','button-row'),badge(row.origin,'accent'),badge(row.guide?tr('Guia'):'SKILL.md'),el('code','skill-editor-path',data.path)),tabs,draft,preview,note,ai);
 close=modal(row.name,body,[button(tr('Fechar'),async()=>{if(draft.value!==data.content&&!await requestConfirmation(tr('Descartar alterações não salvas?')))return;close();}),save],true);showTab('source');update();
 if(focusAI)objective.focus();
}
