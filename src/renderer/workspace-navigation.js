'use strict';
// Project index is a route, not a change to the currently selected project.
let projectCatalogQuery='',chatInspectorOpen=true,chatInspectorTab='files',chatFocusMode=false;
let chatFocusScroll=null;
const chatExpandedFolders=new Map(),chatFileQueries=new Map(),chatFileInventory=new Map(),chatFileScroll=new Map();
const wsText=s=>JubartI18n.text(s);
function isChatFocusMode(){return chatFocusMode&&page==='workspace'&&mode==='chat';}
function rememberChatFocusScroll(){chatFocusScroll={nav:$('.sidebar-nav')?.scrollTop||0,side:$('.sidebar-scroll')?.scrollTop||0};}
function toggleChatFocus(){
 if(page!=='workspace'||mode!=='chat')return;
 if(!chatFocusMode)rememberChatFocusScroll();
 chatFocusMode=!chatFocusMode;render();
}
function shortcutTooltip(text,id){const chord=shortcutValue(id);return text+(chord?' · '+chordLabel(chord):'');}
function toggleChatInspector(){if(!project()||page!=='workspace'||mode!=='chat')return;if(isChatFocusMode()){openChatInspector();return;}chatInspectorOpen=!chatInspectorOpen;render();}
function focusModeControl(){
 const active=isChatFocusMode(),b=iconButton(active?'restore-window':'maximize-window',shortcutTooltip(wsText(active?'Sair do modo foco (Esc)':'Expandir chat · Modo foco'),'chatFocus'),toggleChatFocus);
 b.classList.add('chat-focus-toggle');b.classList.toggle('active-toggle',active);b.setAttribute('aria-pressed',String(active));return b;
}
function openChatInspector(tab=chatInspectorTab){
 chatFocusMode=false;chatInspectorOpen=true;chatInspectorTab=tab;render();
}
function chatInspectorReopen(){
 const b=button('',()=>openChatInspector(),{cls:'chat-inspector-reopen',title:shortcutTooltip(wsText('Reabrir painel do projeto'),'chatInspector'),ico:'panel'});
 b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls','chat-project-inspector');return b;
}
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.defaultPrevented||modalRoot.children.length||confirmationVisible()||$('.slash-menu:not([hidden])'))return;
 if(chatSwitcherPanel?.isConnected){e.preventDefault();e.stopImmediatePropagation();closeChatSwitcher();return;}
 if(!isChatFocusMode())return;
 e.preventDefault();e.stopImmediatePropagation();toggleChatFocus();
},true);

let conversationCatalogQuery='',conversationCatalogProject='all';
const projectConversationQueries=new Map();
function conversationLastActivity(t){
 // Conversation chronology comes from messages, not a later rename or
 // unrelated setting change. Empty conversations fall back to creation/update.
 let latest=0;for(const m of t.messages||[])for(const v of [m.at,m.finishedAt]){const when=Date.parse(v||'');if(Number.isFinite(when))latest=Math.max(latest,when);}if(latest)return latest;
 return Date.parse(t.createdAt||t.updatedAt||'')||0;
}
function sortedConversations(rows){return [...rows].sort((a,b)=>conversationLastActivity(b)-conversationLastActivity(a)||String(a.id).localeCompare(String(b.id)));}
function newCatalogConversation(){
 const tr=JubartI18n.text;if(!state.projects.length)return projectDialog();
 if(state.projects.length===1){selectedProject=state.projects[0].id;return newThread();}
 let chosen=state.projects.some(p=>p.id===selectedProject)?selectedProject:state.projects[0].id;
 const picker=select(state.projects.map(p=>({value:p.id,label:p.name})),chosen,v=>chosen=v);
 let close;close=modal(tr('Nova conversa'),append(el('div'),el('p','modal-note',tr('Escolha o projeto associado à nova conversa.')),field(tr('Projeto'),picker)),[button(tr('Cancelar'),()=>close()),button(tr('Criar conversa'),async()=>{if(!state.projects.some(p=>p.id===chosen))return;selectedProject=chosen;syncEditorAliases();close();await newThread();},{cls:'btn primary',ico:'plus'})]);
}
function conversationCatalogPage(projectScope=null){
 const tr=JubartI18n.text,p=projectScope?el('section','project-conversations'):pageWrap(tr('CONVERSAS'),tr('Suas conversas'),tr('Continue de onde parou. Seus chats estão organizados pela atividade mais recente.'),button(tr('Nova conversa'),newCatalogConversation,{cls:'btn primary',ico:'plus'}));
 p.classList.add('conversation-catalog');
 if(conversationCatalogProject!=='all'&&!state.projects.some(x=>x.id===conversationCatalogProject))conversationCatalogProject='all';
 const create=projectScope?()=>newThread():newCatalogConversation,search=input(projectScope?projectConversationQueries.get(projectScope.id)||'':conversationCatalogQuery,tr('Pesquisar conversas…')),list=el('div','conversation-catalog-list'),count=el('small','muted conversation-catalog-count');
 search.id='conversation-catalog-search';search.setAttribute('aria-label',tr('Pesquisar conversas…'));search.autocomplete='off';
 const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const filter=projectScope?null:select([{value:'all',label:tr('Todos os projetos')},...state.projects.map(x=>({value:x.id,label:x.name}))],conversationCatalogProject,value=>{conversationCatalogProject=value;populate();});
 if(filter){filter.classList.add('conversation-catalog-project-filter');filter.setAttribute('aria-label',tr('Filtrar por projeto'));}
 function populate(){
  list.replaceChildren();const q=normalize(search.value),projects=new Map(state.projects.map(x=>[x.id,x])),all=state.threads.filter(t=>!projectScope||t.projectId===projectScope.id),rows=sortedConversations(all).filter(t=>{
   const project=projects.get(t.projectId);return project&&(projectScope||conversationCatalogProject==='all'||t.projectId===conversationCatalogProject)&&(!q||normalize(conversationTitle(t)+' '+project.name).includes(q));
  });
  count.textContent=rows.length+' '+tr(rows.length===1?'conversa':'conversas')+(rows.length!==all.length?' / '+all.length:'');
  if(!rows.length){list.append(append(el('div','product-canvas-empty'),img('assets/whale.svg'),el('h3','',tr(all.length?'Nenhuma conversa encontrada.':'Sua próxima conversa começa aqui.')),el('p','muted',tr(all.length?(projectScope?'Nenhuma conversa encontrada.':'Tente outro nome ou selecione outro projeto.'):'Crie uma conversa para começar a trabalhar no seu projeto.')),!all.length?button(tr('Nova conversa'),create,{cls:'btn primary',ico:'plus'}):null));return;}
  for(const t of rows){
   const project=projects.get(t.projectId),active=state.runs.find(r=>r.threadId===t.id&&['queued','running','pausing','paused'].includes(r.state)),busy=!!active||state.taskThreads?.includes(t.id),when=conversationLastActivity(t),title=conversationTitle(t)||tr('Nova conversa');
   const open=button('',()=>projectOpenThread(t.id),{cls:'conversation-catalog-open',title});open.dataset.threadId=t.id;
   const tag=append(el('span','conversation-project-tag'),el('span','truncate',project.name));const tagColor=JubartProjectAvatar.read(project.avatar).color;if(tagColor)tag.style.setProperty('--project-tag-color',tagColor);tag.title=project.name;
   const time=el('time','muted conversation-catalog-time',when?fmt(when):'—');if(when)time.dateTime=new Date(when).toISOString();
   append(open,append(el('span','conversation-catalog-icon'),icon('chat')),append(el('div','conversation-catalog-name'),el('strong','truncate',title),projectScope&&!busy?null:append(el('div','conversation-catalog-meta'),projectScope?null:tag,busy?append(el('span','conversation-catalog-live'),el('span','dot pulse'),stateName(active?.state||'running')):null)),time,icon('chevron'));
   const actions=append(el('div','conversation-catalog-actions'),iconButton('edit',tr('Renomear conversa'),()=>renameThread(t)),iconButton('trash',tr('Excluir conversa'),()=>deleteConversation(t),busy));list.append(append(el('div','conversation-catalog-item'),open,actions));
  }
 }
 search.addEventListener('input',()=>{if(projectScope)projectConversationQueries.set(projectScope.id,search.value);else conversationCatalogQuery=search.value;populate();});populate();
 p.append(append(el('div','catalog-toolbar conversation-catalog-toolbar'),append(el('div','catalog-search'),icon('search'),search),append(el('div','conversation-catalog-tools'),filter,count)),list);
 return p;
}

// Open conversations form an independent, session-local workspace. Closing a
// tab never deletes the conversation or stops a run in the engine.
let chatOpenTabs=[],refreshChatSwitcher=null,chatSwitcherPanel=null,chatSwitcherProject="all";
const chatNavigationActiveStates=new Set(['queued','running','pausing','paused']);
function chatNavigationEntry(t){
 const run=state.runs.find(r=>r.threadId===t.id&&chatNavigationActiveStates.has(r.state));
 const busy=!!run||!!state.taskThreads?.includes(t.id);
 const latest=run||state.runs.filter(r=>r.threadId===t.id).sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0))[0];
 const stages=latest?.stages||[];
 const stage=stages.find(s=>['running','pausing','paused','preparing'].includes(s.state))||stages.find(s=>s.state==='queued')||stages.at(-1);
 const p=state.projects.find(p=>p.id===t.projectId);
 return {t,p,busy,status:run?.state||(busy?'running':'idle'),stage,agent:stage?projectName(stage):wsText('Assistente'),provider:stage?.providerName||'',title:conversationTitle(t)||wsText('Nova conversa')};
}
function globalChatEntries(){
 const projects=new Set(state.projects.map(p=>p.id));
 return sortedConversations(state.threads.filter(t=>projects.has(t.projectId))).map(chatNavigationEntry).sort((a,b)=>Number(b.busy)-Number(a.busy));
}
function chatNavigationMeta(entry,showStatus=true){
 const {p,agent,provider,busy,status}=entry;
 const tag=el('span','chat-nav-project truncate',p?.name||'');
 if(p){const color=JubartProjectAvatar.read(p.avatar).color;if(color)tag.style.setProperty('--project-tag-color',color);}
 return append(el('span','chat-nav-meta'),tag,el('span','truncate', [agent,provider].filter(Boolean).join(' · ')),busy&&showStatus?el('span','chat-nav-state '+status,stateName(status)):null);
}
function chatNavigationRow(entry,choose,cls=''){
 const {t,busy,status,stage,title}=entry,active=t.id===selectedThread&&page==='workspace'&&mode==='chat';
 const sidebar=cls==='sidebar-agent-row',phase=-Math.floor(performance.now());
 const b=button('',()=>choose(t.id),{cls:'chat-nav-row '+cls+(active?' selected':''),title:[title,entry.p?.name,entry.agent,entry.provider,busy?stateName(status):''].filter(Boolean).join(' · ')});
 if(sidebar)b.style.setProperty('--sidebar-pulse-phase',phase+'ms');
 b.dataset.threadId=t.id;b.dataset.runState=status;b.setAttribute('aria-current',String(active));
 append(b,agentAvatar({...stage,role:stage?.role||'chat',state:busy?status:stage?.state||'idle'},{small:true,phase:sidebar?phase:0}),append(el('span','chat-nav-copy'),el('strong','truncate',title),chatNavigationMeta(entry)),busy?el('span','thread-run-dot '+status):icon('chevron'));
 return b;
}
function markChatSwitcherTrigger(b){
 b.dataset.chatSwitcher='true';b.setAttribute('aria-controls','chat-conversation-offcanvas');b.setAttribute('aria-expanded',String(!!chatSwitcherPanel?.isConnected));return b;
}
function syncChatSwitcherTriggers(){for(const b of document.querySelectorAll('[data-chat-switcher]'))markChatSwitcherTrigger(b);}
function closeChatSwitcher({restoreFocus=true}={}){
 if(!chatSwitcherPanel)return;
 chatSwitcherPanel.remove();chatSwitcherPanel=null;refreshChatSwitcher=null;syncChatSwitcherTriggers();syncBrowserBounds();
 if(restoreFocus)document.querySelector('[data-chat-switcher]')?.focus({preventScroll:true});
}
function showChatSwitcher(){
 if(chatSwitcherPanel?.isConnected){closeChatSwitcher();return;}
 const tr=wsText,search=input('',tr('Pesquisar conversas…')),list=el('div','chat-switcher-list'),count=el('small','muted chat-switcher-count');
 const panel=el('aside','chat-switcher-offcanvas');panel.id='chat-conversation-offcanvas';panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','chat-switcher-heading');
 const heading=el('h2','','');heading.id='chat-switcher-heading';heading.textContent=tr('Todas as conversas');
 search.id='chat-switcher-search';search.setAttribute('aria-label',tr('Pesquisar conversas…'));search.autocomplete='off';
 if(!state.projects.some(p=>p.id===chatSwitcherProject))chatSwitcherProject='all';
 let matching=[];
 const choose=id=>{closeChatSwitcher({restoreFocus:false});projectOpenThread(id);};
 const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const filter=select([{value:'all',label:tr('Todos os projetos')},...state.projects.map(p=>({value:p.id,label:p.name}))],chatSwitcherProject,value=>{chatSwitcherProject=value;populate();});
 filter.classList.add('chat-switcher-project-filter');filter.setAttribute('aria-label',tr('Filtrar por projeto'));
 function populate(){
  const query=normalize(search.value);matching=globalChatEntries().filter(e=>(chatSwitcherProject==='all'||e.t.projectId===chatSwitcherProject)&&(!query||normalize([e.title,e.p?.name,e.agent,e.provider].join(' ')).includes(query)));
  const focused=document.activeElement?.closest('.chat-switcher-list .chat-nav-row')?.dataset.threadId;
  list.replaceChildren();count.textContent=matching.length+' '+tr(matching.length===1?'conversa':'conversas')+(matching.length!==state.threads.length?' / '+state.threads.length:'');
  for(const busy of [true,false]){const group=matching.filter(e=>e.busy===busy);if(!group.length)continue;list.append(append(el('div','chat-switcher-group'),el('span','',tr(busy?'Agentes em atividade':'Conversas recentes')),el('span','sidebar-agent-count',group.length)));for(const e of group)list.append(chatNavigationRow(e,choose));}
  if(!matching.length)list.append(el('div','side-empty',tr('Nenhuma conversa encontrada.')));
  if(focused)[...list.querySelectorAll('.chat-nav-row')].find(b=>b.dataset.threadId===focused)?.focus({preventScroll:true});
 }
 search.addEventListener('input',populate);search.addEventListener('keydown',e=>{if(e.key==='Enter'&&matching.length){e.preventDefault();choose(matching[0].t.id);}});
 append(panel,append(el('div','chat-switcher-header'),append(el('div','chat-switcher-heading'),icon('chat'),heading),iconButton('close',tr('Fechar'),()=>closeChatSwitcher())),append(el('div','chat-switcher-controls'),append(el('div','chat-switcher-search'),icon('search'),search),append(el('div','chat-switcher-filter-row'),filter,count)),list,append(el('div','chat-switcher-footer'),button(tr('Nova conversa'),()=>{closeChatSwitcher({restoreFocus:false});newCatalogConversation();},{cls:'btn primary',ico:'plus'})));
 chatSwitcherPanel=panel;document.body.append(panel);syncChatSwitcherTriggers();syncBrowserBounds();
 refreshChatSwitcher=()=>{if(!panel.isConnected){refreshChatSwitcher=null;return;}const position=list.scrollTop;populate();list.scrollTop=position;};
 populate();search.focus({preventScroll:true});
}
function closeChatTab(id){
 const index=chatOpenTabs.indexOf(id);chatOpenTabs=chatOpenTabs.filter(x=>x!==id);
 if(id===selectedThread&&page==='workspace'&&mode==='chat'){
  const next=chatOpenTabs[Math.min(index,chatOpenTabs.length-1)];
  if(next)projectOpenThread(next);else openPage('workspace');
 }else render();
}
function chatConversationDock(){
 const tr=wsText,dock=el('div','chat-conversation-dock'),valid=new Set(state.threads.map(t=>t.id));
 chatOpenTabs=chatOpenTabs.filter(id=>valid.has(id));if(selectedThread&&valid.has(selectedThread)&&!chatOpenTabs.includes(selectedThread))chatOpenTabs.push(selectedThread);
 dock.classList.toggle('single-tab',chatOpenTabs.length<=1);const tabs=el('div','chat-dock-tabs');tabs.setAttribute('aria-label',tr('Conversas abertas'));tabs.setAttribute('role','group');
 for(const id of chatOpenTabs){
  const t=state.threads.find(x=>x.id===id);if(!t)continue;
  const e=chatNavigationEntry(t),selected=id===selectedThread;
  const tab=el('div','chat-dock-tab'+(selected?' selected':''));tab.dataset.threadId=id;
  const open=button('',()=>projectOpenThread(id),{cls:'chat-dock-open',title:e.title+' · '+(e.p?.name||'')+(e.busy?' · '+stateName(e.status):'')});
  open.setAttribute('aria-current',String(selected));append(open,append(el('span','chat-dock-copy'),el('strong','truncate',e.title)),e.busy?el('span','thread-run-dot '+e.status):null);
  append(tab,open,iconButton('close',tr('Fechar aba da conversa')+' · '+e.title,()=>closeChatTab(id)));tabs.append(tab);
 }
 const switcher=markChatSwitcherTrigger(button(tr('Conversas'),showChatSwitcher,{cls:'chat-dock-switch',ico:'chat',title:tr('Trocar conversa')+' · '+tr('Todas as conversas')}));switcher.append(el('span','chat-dock-count',state.threads.length));
 const live=globalChatEntries().filter(e=>e.busy);if(live.length){const status=live.some(e=>e.status==='running'||e.status==='pausing')?'running':live.some(e=>e.status==='queued')?'queued':'paused';const beacon=append(el('span','chat-dock-live'),el('span','thread-run-dot '+status),el('span','',live.length));beacon.title=tr('Agentes em atividade')+' · '+live.length;switcher.append(beacon);}
 const jump=dir=>tabs.scrollBy({left:dir*Math.max(100,tabs.clientWidth*.65),behavior:'smooth'});
 const prev=iconButton('chevron',tr('Conversas abertas'),()=>jump(-1)),next=iconButton('chevron',tr('Conversas abertas'),()=>jump(1));prev.classList.add('chat-dock-prev');next.classList.add('chat-dock-next');
 append(dock,prev,tabs,next,iconButton('plus',tr('Nova conversa'),newCatalogConversation),switcher);
 const syncArrows=()=>{prev.disabled=tabs.scrollLeft<=1;next.disabled=tabs.scrollLeft+tabs.clientWidth>=tabs.scrollWidth-1;};tabs.addEventListener('scroll',syncArrows);
 requestAnimationFrame(()=>{const selected=tabs.querySelector('.selected');if(selected){if(selected.offsetLeft<tabs.scrollLeft)tabs.scrollLeft=selected.offsetLeft;else if(selected.offsetLeft+selected.offsetWidth>tabs.scrollLeft+tabs.clientWidth)tabs.scrollLeft=selected.offsetLeft+selected.offsetWidth-tabs.clientWidth;}syncArrows();});
 return dock;
}
function sidebarActiveChatAgents(){
 const rows=globalChatEntries().filter(e=>e.busy);if(!rows.length)return null;
 const section=el('section','sidebar-active-agents');
 append(section,append(el('div','side-title sidebar-active-heading'),el('span','',wsText('Agentes em atividade')),el('span','sidebar-agent-count',rows.length),markChatSwitcherTrigger(iconButton('search',wsText('Trocar conversa'),showChatSwitcher))));
 for(const e of rows.slice(0,4))section.append(chatNavigationRow(e,projectOpenThread,'sidebar-agent-row'));
 if(rows.length>4)section.append(markChatSwitcherTrigger(button(wsText('Todas as conversas'),showChatSwitcher,{cls:'chat-activity-more',ico:'chevron'})));
 return section;
}

// Recent use includes explicit navigation and actual recorded project activity.
function projectLastActivity(p){
 const times=[p.createdAt,p.updatedAt,p.lastAccessedAt];
 for(const t of state.threads.filter(t=>t.projectId===p.id))times.push(t.updatedAt,conversationLastActivity(t));
 for(const collection of ['runs','testRuns','projectEvents','deliveries','superJobs','productItems'])for(const row of state[collection]||[])if(row.projectId===p.id)times.push(row.at,row.createdAt,row.startedAt,row.finishedAt,row.updatedAt);
 return Math.max(0,...times.map(v=>typeof v==='number'?v:Date.parse(v||'')).filter(Number.isFinite));
}
function sortedProjects(rows){
 const ranked=rows.map(p=>({p,at:projectLastActivity(p)}));return ranked.sort((a,b)=>b.at-a.at||a.p.name.localeCompare(b.p.name)||String(a.p.id).localeCompare(String(b.p.id))).map(r=>r.p);
}
function noteProjectAccess(id){
 if(!id)return;void call('project.touch',{projectId:id}).catch(()=>{});
}
function projectCatalogPage(){
 const p=pageWrap(wsText('PROJETOS'),wsText('Seus projetos'),wsText('Escolha um projeto para abrir seu ambiente de trabalho.'),append(el('div','button-row'),button(wsText('Abrir pasta existente'),openExisting,{ico:'folder'}),button(wsText('Novo projeto'),projectDialog,{cls:'btn primary',ico:'plus'})));
 p.classList.add('project-catalog');
 const search=input(projectCatalogQuery,wsText('Pesquisar projetos…')),list=el('div','project-catalog-list');search.setAttribute('aria-label',wsText('Pesquisar projetos…'));search.id='project-catalog-search';
 function populate(){
  list.replaceChildren();const q=projectCatalogQuery.trim().toLocaleLowerCase(),rows=sortedProjects(state.projects.filter(p=>[p.name,p.directory,p.sshHost].some(x=>String(x||'').toLocaleLowerCase().includes(q))));
  if(!rows.length){list.append(append(el('div','product-canvas-empty'),img('assets/whale.svg'),el('h3','',wsText(state.projects.length?'Nenhum projeto encontrado.':'Seu próximo projeto começa aqui.')),el('p','muted',wsText(state.projects.length?'Tente outro nome ou caminho.':'Crie um projeto ou abra uma pasta existente.')),!state.projects.length?button(wsText('Novo projeto'),projectDialog,{cls:'btn primary',ico:'plus'}):null));return;}
  for(const item of rows){
   const threads=state.threads.filter(t=>t.projectId===item.id),runs=state.runs.filter(r=>r.projectId===item.id),active=runs.filter(projectActive).length;
   const open=button('',()=>chooseProject(item),{cls:'project-catalog-open',title:item.name});open.dataset.projectId=item.id;
   append(open,projectAvatar(item),append(el('span','catalog-project-name'),el('strong','truncate',item.name),el('small','truncate muted',item.directory)),append(el('span','catalog-project-meta'),badge(wsText(item.location==='ssh'?'Projeto remoto SSH':'Estúdio local')),active?append(el('span','catalog-project-live'),el('span','dot pulse'),active+' '+wsText('em andamento')):el('small','muted',threads.length+' '+wsText('conversas'))),icon('chevron'));const edit=iconButton('edit',wsText('Personalizar avatar do projeto')+' · '+item.name,()=>projectAvatarDialog(item));edit.classList.add('project-catalog-edit');const code=button(wsText('Código'),()=>openProjectEditor(item),{cls:'btn ghost small project-catalog-code',ico:'code',title:wsText('Abrir projeto no editor de código')+' · '+item.name});code.dataset.projectCode=item.id;list.append(append(el('div','project-catalog-item'),open,code,edit));
  }
 }
 search.addEventListener('input',()=>{projectCatalogQuery=search.value;populate();});populate();
 p.append(append(el('div','catalog-toolbar'),append(el('div','catalog-search'),icon('search'),search),badge(state.projects.length+' '+wsText('projetos cadastrados'))),list);
 return p;
}
function workspaceFileKey(p,dir){return p.id+'\0'+dir;}
function loadChatFiles(p,dir,force=false){
 const key=workspaceFileKey(p,dir),current=chatFileInventory.get(key);
 if(current?.loading||(!force&&current))return;
 const entry={loading:true,rows:current?.rows||[],truncated:false,error:''};chatFileInventory.set(key,entry);
 void call('file.list',{projectId:p.id,directory:dir,shallow:true}).then(data=>{entry.rows=data.rows||[];entry.truncated=data.truncated;}).catch(e=>{entry.error=e.message;}).finally(()=>{entry.loading=false;if(page==='workspace'&&mode==='chat'&&selectedProject===p.id&&chatInspectorOpen&&chatInspectorTab==='files')schedule();});
}
async function previewChatFile(p,f){
 const data=await call('file.read',{projectId:p.id,path:f.path});
 if(selectedProject!==p.id)return;
 let close;close=modal(f.name,append(el('div','chat-file-preview'),el('p','mono muted',f.path),el('pre','',data.text)),[button(wsText('Fechar'),()=>close()),button(wsText('Anexar ao contexto'),async()=>{await attachFile(f.path);close();},{ico:'attach',disabled:!thread()||isBusy()}),button(wsText('Abrir no editor'),async()=>{close();await openFile(f.path);},{cls:'btn primary',ico:'code'})],true);
}
function chatFiles(p){
 const key=workspaceFileKey(p,''),query=chatFileQueries.get(key)||'';
 if(!chatExpandedFolders.has(p.id))chatExpandedFolders.set(p.id,new Set());
 const expanded=chatExpandedFolders.get(p.id),searchFolded=new Set(),entryFor=dir=>chatFileInventory.get(workspaceFileKey(p,dir));
 if(!entryFor('')&&p.location!=='ssh')loadChatFiles(p,'');
 const box=el('div','chat-inspector-section'),pathline=el('div','chat-inspector-path'),list=el('div','chat-inspector-files chat-file-tree');
 const filter=input(query,wsText('Filtrar arquivos…'));filter.id='chat-file-filter';filter.setAttribute('aria-label',wsText('Filtrar arquivos…'));filter.title=wsText('Filtra arquivos e pastas já carregados.');
 const refresh=()=>{for(const k of [...chatFileInventory.keys()])if(k.startsWith(p.id+'\0'))chatFileInventory.delete(k);loadChatFiles(p,'',true);render();};
 const collapse=()=>{expanded.clear();searchFolded.clear();filter.value='';chatFileQueries.set(key,'');populate();};
 append(pathline,icon('folder'),el('span','truncate mono',p.name),iconButton('minus',wsText('Recolher todas as pastas'),collapse),iconButton('refresh',wsText('Atualizar arquivos'),refresh));
 function populate(){
  list.replaceChildren();const q=filter.value.trim().toLocaleLowerCase(),visible=new Map();let total=0,limited=false;
  function matches(f){
   if(!q)return true;if(visible.has(f.path))return visible.get(f.path);
   const result=f.path.toLocaleLowerCase().includes(q)||f.type==='folder'&&(entryFor(f.path)?.rows||[]).some(matches);
   visible.set(f.path,result);return result;
  }
  const note=(parent,depth,body)=>{const n=append(el('div','chat-inspector-note chat-tree-note'),body);n.style.setProperty('--tree-depth',String(Math.min(depth,12)));parent.append(n);};
  function branch(dir,depth,parent){
   const e=entryFor(dir);
   if(!e){if(dir||p.location!=='ssh'){loadChatFiles(p,dir);note(parent,depth,[el('span','dot pulse'),wsText('Carregando arquivos…')]);}else note(parent,depth,[el('p','muted',wsText('Consulte os arquivos da pasta SSH autorizada.')),button(wsText('Carregar arquivos'),()=>{loadChatFiles(p,'',true);populate();},{cls:'btn primary',ico:'folder'})]);return;}
   if(e.loading&&!e.rows.length){note(parent,depth,[el('span','dot pulse'),wsText('Carregando arquivos…')]);return;}
   if(e.error){note(parent,depth,[el('p','muted',e.error),button(wsText('Tentar novamente'),()=>{loadChatFiles(p,dir,true);populate();},{ico:'refresh'})]);return;}
   const rows=e.rows.filter(matches);
   if(!rows.length&&!q)note(parent,depth,el('span','muted',wsText(dir?'Pasta vazia.':'Nenhum arquivo encontrado.')));
   for(const f of rows){
    if(total>=1000){limited=true;break;}total++;
    const folder=f.type==='folder',isOpen=folder&&(!q||!searchFolded.has(f.path))&&(expanded.has(f.path)||!!q&&(entryFor(f.path)?.rows||[]).some(matches));
    const main=button('',()=>{if(!folder)return previewChatFile(p,f);if(isOpen){expanded.delete(f.path);if(q)searchFolded.add(f.path);}else{searchFolded.delete(f.path);expanded.add(f.path);if(!entryFor(f.path))loadChatFiles(p,f.path);}populate();},{cls:'chat-file-entry',title:f.path});
    main.dataset.chatFile=f.path;if(folder)main.setAttribute('aria-expanded',String(isOpen));
    const expander=folder?append(el('span','chat-tree-chevron'),icon(isOpen?'down':'chevron')):el('span','chat-tree-spacer');
    append(main,expander,fileVisual({...f,expanded:isOpen}),el('span','truncate',f.name));
    const row=append(el('div','chat-file-row chat-tree-row'+(isOpen?' folder-open':'')),main,!folder?iconButton('attach',wsText('Anexar ao contexto')+' · '+f.name,()=>attachFile(f.path),!thread()||isBusy()):null);
    row.style.setProperty('--tree-depth',String(Math.min(depth,12)));parent.append(row);
    if(isOpen)branch(f.path,depth+1,parent);
   }
   if(e.truncated)note(parent,depth,el('span','muted',wsText('Lista limitada a 350 itens nesta pasta.')));
  }
  branch('',0,list);
  if(q&&!total)list.append(el('p','chat-inspector-note muted',wsText('Nenhum arquivo encontrado nos itens carregados.')));
  if(limited)list.append(el('p','chat-inspector-note muted',wsText('Recolha algumas pastas para visualizar mais arquivos.')));
 }
 filter.addEventListener('input',()=>{searchFolded.clear();chatFileQueries.set(key,filter.value);populate();});populate();requestAnimationFrame(()=>{if(list.isConnected)list.scrollTop=chatFileScroll.get(key)||0;});list.addEventListener('scroll',()=>chatFileScroll.set(key,list.scrollTop));
 return append(box,pathline,append(el('div','chat-inspector-filter'),icon('search'),filter),list);
}
function elapsedActivity(start){const ms=Date.now()-Date.parse(start);if(!Number.isFinite(ms))return '—';const n=Math.max(0,Math.floor(ms/1000));return Math.floor(n/60)+'m '+String(n%60).padStart(2,'0')+'s';}
function activityDuration(stage){
 const node=el('small','muted',Number.isFinite(stage.durationMs)?projectDuration(stage.durationMs):stage.state==='running'&&stage.startedAt?elapsedActivity(stage.startedAt):stage.startedAt?fmt(stage.startedAt):'—');
 if(stage.state==='running'&&stage.startedAt)node.dataset.liveStart=stage.startedAt;return node;
}
setInterval(()=>{for(const node of document.querySelectorAll('[data-live-start]'))node.textContent=elapsedActivity(node.dataset.liveStart);},1000);
// A conversation's live status belongs to the window header, not the message stream.
function chatHeaderActivity(){
 if(page!=='workspace'||mode!=='chat'||!thread())return null;
 const run=activeRun();if(!run)return null;
 const stages=(run.stages||[]).filter(s=>s.state==='running').map(projectName);
 const label=stateName(run.state)+(stages.length?' · '+stages.join(', '):'');
 return {state:run.state,label,processing:state.settings.appearance?.processing||'halo'};
}
function chatOpenRun(r,s){
 if(!state.threads.some(t=>t.id===r.threadId))return;
 projectOpenThread(r.threadId);
 if(s?.messageId){scrollFollow=false;requestAnimationFrame(()=>document.querySelectorAll('[data-chat-message]').forEach(n=>{if(n.dataset.chatMessage===s.messageId)n.scrollIntoView({block:'center'});}));}
}
function chatActivityGroup(p,label,runs,{limit=Infinity,tone='complete'}={}){
 if(!runs.length)return null;
 const list=append(el('section','chat-activity-group'),append(el('div','chat-activity-group-head'),el('span','activity-state-dot state-'+tone),el('h3','',wsText(label)),el('small','chat-activity-count',runs.length)));
 for(const r of runs.slice(0,limit)){
  const t=state.threads.find(t=>t.id===r.threadId),stageList=el('div','chat-activity-stages'),row=el('article','chat-activity-run '+(projectActive(r)?'live':''));row.dataset.activityRun=r.id;row.dataset.activityState=r.state;
  const title=t?conversationTitle(t):wsText('Execução'),status=el('span','chat-activity-run-state state-'+r.state,stateName(r.state));status.title=stateName(r.state);
  const head=button('',()=>chatOpenRun(r),{cls:'chat-activity-run-title',title:t?title:wsText('Conversa não disponível.'),disabled:!t});
  append(head,el('span','activity-state-dot state-'+r.state),append(el('div','chat-activity-run-copy'),el('strong','truncate',title),el('small','muted truncate',projectMode(r.mode))),status,icon('chevron'));row.append(head);
  for(const [i,s] of (r.stages||[]).entries()){
   const b=button('',()=>chatOpenRun(r,s),{cls:'chat-activity-stage',title:projectName(s)+' · '+stateName(s.state),disabled:!t});
   append(b,agentAvatar(s,{small:true,phase:-i*200}),append(el('div','chat-activity-stage-copy'),el('strong','truncate',projectName(s)),el('small','muted truncate',s.providerName||wsText('Modelo indisponível'))),append(el('div','chat-activity-stage-status'),s.state!==r.state?el('small','chat-activity-stage-state state-'+s.state,stateName(s.state)):null,activityDuration(s)));
   stageList.append(b);
  }
  if(stageList.children.length)row.append(stageList);
  if(projectActive(r)){const controls=el('div','chat-activity-controls');if(['queued','running'].includes(r.state))controls.append(iconButton('pause',wsText('Pausar após a etapa atual'),()=>call('chat.pause',{runId:r.id})));if(r.state==='paused')controls.append(iconButton('play',wsText('Retomar'),()=>call('chat.resume',{runId:r.id})));controls.append(iconButton('stop',wsText('Interromper'),()=>call('chat.cancel',{runId:r.id})),iconButton('book',wsText('Resumo'),()=>projectSummary(r)));row.append(controls);}
  list.append(row);
 }
 if(runs.length>limit)list.append(button(wsText('Ver histórico completo'),()=>{openPage('agents');agentTab='history';agentRunProject=p.id;agentHistoryStatus='all';render();},{cls:'btn small',ico:'arrow'}));
 return list;
}
function chatActivity(p){
 const runs=state.runs.filter(r=>r.projectId===p.id).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
 const groups=[{label:'Em andamento',short:'Ativas',tone:'running',runs:runs.filter(r=>['running','pausing'].includes(r.state))},{label:'Na fila ou pausadas',short:'Fila',tone:'queued',runs:runs.filter(r=>['queued','paused'].includes(r.state))},{label:'Execuções encerradas',short:'Encerradas',tone:'ended',runs:runs.filter(r=>!projectActive(r)),limit:6}];
 const overview=el('div','chat-activity-overview');for(const g of groups){const item=append(el('div','chat-activity-metric'+(g.runs.length?' has-runs':'')),append(el('div','chat-activity-metric-value'),el('span','activity-state-dot state-'+(g.runs.length?g.tone:'idle')),el('strong','',g.runs.length)),el('small','',wsText(g.short)));item.title=wsText(g.label)+' · '+g.runs.length;overview.append(item);}
 const content=append(el('div','chat-inspector-section chat-activity-scroll'),overview);
 if(!runs.length)content.append(append(el('div','chat-activity-all-empty'),icon('agent'),el('strong','',wsText('Nenhuma atividade ainda')),el('small','muted',wsText('As execuções dos agentes aparecerão aqui.'))));
 else for(const g of groups)if(g.runs.length)append(content,chatActivityGroup(p,g.label,g.runs,{tone:g.tone,limit:g.limit}));
 return content;
}
function chatInspector(p){
 const box=el('aside','chat-inspector'),active=state.runs.filter(r=>r.projectId===p.id&&projectActive(r)).length,tabs=el('nav','chat-inspector-tabs');
 for(const [key,label,ico] of [['files','Arquivos','folder'],['activity','Atividade','agent'],['context','Contexto','layers'],['git','Git','git']]){
  const b=button(wsText(label),()=>{chatInspectorTab=key;render();if(key==='git')void refreshGitWorkspace(p);},{cls:'chat-inspector-tab '+(chatInspectorTab===key?'selected':''),ico});b.dataset.inspectorTab=key;b.setAttribute('aria-current',chatInspectorTab===key?'page':'false');if(key==='activity'&&active)b.append(el('span','chat-inspector-live-count',active));tabs.append(b);
 }
 const head=append(el('div','chat-inspector-head'),append(el('div','chat-inspector-project'),projectAvatar(p),append(el('div'),el('strong','truncate',p.name),el('small','muted',wsText('Espaço do projeto')))),iconButton('close',wsText('Ocultar painel do projeto'),()=>{chatInspectorOpen=false;render();}));
 const content=chatInspectorTab==='files'?chatFiles(p):chatInspectorTab==='activity'?chatActivity(p):chatInspectorTab==='git'?gitInspectorPanel(p):contextPane({embedded:true});
 if(simpleViewEnabled()&&chatInspectorTab==='context'&&thread())content.prepend(simpleSessionSummary(thread(),p));
 box.id='chat-project-inspector';return append(box,head,tabs,content);
}
function chatActionFailed(m){return !m.pending&&(m.error===true||/Solicitação de ação inválida; nenhuma ação inválida foi executada\./i.test(m.text||''));}
function chatMessageStage(m){
 const run=m.runId&&state.runs.find(r=>r.id===m.runId&&r.threadId===thread()?.id),stage=run?.stages?.find(s=>s.messageId===m.id);
 if(!stage)return null;
 const outcome=m.forms?.some(f=>f.state==='pending')?'waiting_input':!m.pending&&['error','cancelled','review'].includes(m.webDelivery?.state)?m.webDelivery.state:chatActionFailed(m)&&stage.state==='complete'?'error':stage.state==='complete'&&m.proposals?.some(p=>p.state==='review')?'review':stage.state;
 return {run,stage:outcome!==stage.state?{...stage,state:outcome}:stage};
}
function chatStageReceipt(info){
 if(!info)return null;const {run,stage}=info,transfers=(run.handoffs||[]).filter(h=>h.toStageId===stage.id);
 const line=append(el('div','chat-stage-receipt'),el('span','activity-state-dot state-'+stage.state),el('strong','',stateName(stage.state)),el('span','muted',stage.startedAt?fmt(stage.startedAt):''),Number.isFinite(stage.durationMs)?el('span','muted',projectDuration(stage.durationMs)):null,transfers.length?el('span','chat-stage-transfer',transfers.length+' '+wsText('transferência(s) de contexto')):null);
 const route=chatRoutingBadge(run,stage);if(route)line.append(route);line.dataset.stageId=stage.id;return line;
}
