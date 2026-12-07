'use strict';
const gitWorkspaceCache=new Map(),gitWorkspacePending=new Set(),gitIndicatorCache=new Map(),gitIndicatorPending=new Set(),gitCommitDrafts=new Map();
function gitBranchIndicator(p){
 const buttonNode=button('',()=>showGitWorkspace(p),{cls:'btn small git-branch-chip',ico:'git',title:'Git'});
 buttonNode.dataset.gitIndicator=p.id;buttonNode.append(el('span','git-branch-name'));paintGitIndicator(buttonNode,p);void refreshGitIndicator(p);return buttonNode;
}
function paintGitIndicator(node,p){
 const record=gitIndicatorCache.get(p.id)?.record,g=record?.value;
 const label=g?(g.branch||JubartI18n.text('HEAD destacado')):record?.state==='not-initialized'?JubartI18n.text('Sem Git'):record?.state==='remote'?'Git · SSH':record?JubartI18n.text('Git indisponível'):'Git…';
 node.querySelector('.git-branch-name').textContent=label;
 node.classList.toggle('git-dirty',!!g?.dirty);node.classList.toggle('git-connected',!!g);
 node.title=JubartI18n.text('Gerenciar Git')+' · '+label+(g?.dirty?' · '+JubartI18n.text('Alterações locais'):'');node.setAttribute('aria-label',node.title);
}
async function refreshGitIndicator(p,force=false){
 if(!p||gitIndicatorPending.has(p.id)||(!force&&Date.now()-(gitIndicatorCache.get(p.id)?.at||0)<10000))return;
 gitIndicatorPending.add(p.id);try{const record=await call('git.inspectState',{projectId:p.id});gitIndicatorCache.set(p.id,{record,at:Date.now()});}
 catch{gitIndicatorCache.set(p.id,{record:{state:'unavailable'},at:Date.now()});}
 finally{gitIndicatorPending.delete(p.id);for(const node of document.querySelectorAll('[data-git-indicator]'))if(node.dataset.gitIndicator===p.id)paintGitIndicator(node,p);}
}
setInterval(()=>{if(document.querySelector('[data-git-indicator]')&&project())void refreshGitIndicator(project());},10000);
function gitWorkspacePanel(p){
 const box=el('div','git-workspace');box.dataset.gitWorkspace=p.id;drawGitWorkspace(box,p);
 if(!gitWorkspaceCache.has(p.id)&&!gitWorkspacePending.has(p.id))void refreshGitWorkspace(p);
 return box;
}
function redrawGitWorkspace(p){for(const node of document.querySelectorAll('[data-git-workspace]'))if(node.dataset.gitWorkspace===p.id)drawGitWorkspace(node,p);for(const node of document.querySelectorAll('[data-git-inspector]'))if(node.dataset.gitInspector===p.id)drawGitInspector(node,p);}
async function refreshGitWorkspace(p){
 if(gitWorkspacePending.has(p.id))return;
 gitWorkspacePending.add(p.id);redrawGitWorkspace(p);
 try{const r=await call('git.workspace',{projectId:p.id});gitWorkspaceCache.set(p.id,r);gitIndicatorCache.set(p.id,{record:r,at:Date.now()});for(const node of document.querySelectorAll('[data-git-indicator]'))if(node.dataset.gitIndicator===p.id)paintGitIndicator(node,p);}
 catch(e){gitWorkspaceCache.set(p.id,{state:'unavailable',message:e.message});}
 finally{gitWorkspacePending.delete(p.id);redrawGitWorkspace(p);}
}
function showGitWorkspace(p){let close;const body=gitWorkspacePanel(p);close=modal('Git · '+p.name,body,[button(JubartI18n.text('Fechar'),()=>close())],true);void refreshGitWorkspace(p);}
function gitTerminal(p){modalRoot.replaceChildren();if(p.location==='ssh'){openPage('ssh');return;}void openTerminal(undefined,{projectId:p.id});}
async function gitWorkspaceAction(p,kind,raw={}){
 const layout=editorLayouts.get(p.id),switching=['switch','pull'].includes(kind);
 if(switching&&layout?.all().some(s=>s.dirty||s.saving))throw Error(JubartI18n.text('Salve os arquivos abertos antes de trocar de branch.'));
 if(switching&&state.runs.some(r=>r.projectId===p.id&&['running','queued','pausing','paused'].includes(r.state)))throw Error(JubartI18n.text('Encerre as tarefas ativas antes de trocar de branch.'));
 const result=await call('git.action',{projectId:p.id,kind,...raw});
 if(result&&switching&&layout){for(const s of layout.all()){if(s.dirty||s.saving)continue;try{const data=await call('file.read',{projectId:p.id,path:s.path});s.widget?.view.destroy();Object.assign(s,data,{originalText:data.text,dirty:false,widget:null,scroll:null});}catch{layout.close(s.path);s.widget?.view.destroy();}}if(project()?.id===p.id)syncEditorAliases(layout);await refreshExplorer(p);}
 if(result){gitOutput.set(p.id,result.output);if(kind==='commit')gitCommitDrafts.delete(p.id);toast(JubartI18n.text('Operação Git concluída.'));}
 gitCache.delete(p.id);await refreshGitWorkspace(p);return result;
}
const gitWorkspaceTabs=new Map(),gitStageSelections=new Map(),gitSuggestionBusy=new Set();
function gitWorkspaceTab(p,tab){gitWorkspaceTabs.set(p.id,tab);redrawGitWorkspace(p);for(const box of document.querySelectorAll('[data-git-workspace]'))if(box.dataset.gitWorkspace===p.id){const scroll=box.closest('.page-scroll');if(scroll)scroll.scrollTop=0;}}
function gitWorkspaceNavigation(p,g){
 const tr=JubartI18n.text,current=gitWorkspaceTabs.get(p.id)||'changes',nav=el('nav','git-workspace-tabs');nav.setAttribute('role','tablist');nav.setAttribute('aria-label',tr('Seções do Git'));
 const tabs=[['changes','Alterações','file',g.inventory.total],['commit','Commit','check',g.staged.length],['branches','Branches','git',g.branches.length],['history','Histórico','book',g.history.length],['remote','Sincronização','refresh',null]];
 for(const [id,label,ico,count] of tabs){const b=button(tr(label),()=>gitWorkspaceTab(p,id),{cls:'git-workspace-tab'+(id===current?' selected':''),ico});b.dataset.gitTab=id;b.setAttribute('role','tab');b.setAttribute('aria-selected',String(id===current));if(count!==null)b.append(el('span','git-tab-count',count));nav.append(b);}
 return nav;
}
function gitCardHeading(title,description,tools=null){return append(el('div','git-workspace-heading'),append(el('div','git-workspace-title'),el('h3','',title),description?el('p','muted',description):null),tools);}
function gitResourceList(placeholder,items,draw,empty){
 const search=input('',placeholder),list=el('div','git-list'),body=el('div','git-list-content');search.classList.add('git-list-search');
 function filter(){const q=search.value.trim().toLocaleLowerCase(),visible=items.filter(x=>x.search.toLocaleLowerCase().includes(q));list.replaceChildren(...(visible.length?visible.map(x=>draw(x.value)):[el('div','git-empty',empty)]));}
 search.addEventListener('input',filter);filter();body.append(search,list);return body;
}
function gitChangesTab(p,g,busy){
 const tr=JubartI18n.text,files=g.inventory.files,selected=gitStageSelections.get(p.id)||new Map();gitStageSelections.set(p.id,selected);
 const available=new Map(files.map(f=>[f.path,f.hash]));for(const [path,f] of selected)if(available.get(path)!==f.hash)selected.delete(path);
 const search=input('',tr('Filtrar arquivos…')),rows=el('div','git-file-list git-list'),count=el('small','muted');
 const stage=button(tr('Adicionar selecionados ao stage'),async()=>{stage.disabled=true;try{await call('git.stage.selected',{projectId:p.id,files:[...selected.values()]});selected.clear();gitWorkspaceTabs.set(p.id,'commit');await refreshGitWorkspace(p);}finally{controls();}},{cls:'btn small primary',ico:'plus',disabled:true});
 const all=button(tr('Selecionar todos'),()=>{for(const f of visible())if(selected.size<100)selected.set(f.path,f);paint();},{cls:'btn small',disabled:busy||!files.length});
 const clear=button(tr('Limpar seleção'),()=>{selected.clear();paint();},{cls:'btn small',disabled:true});
 function visible(){const q=search.value.trim().toLocaleLowerCase();return files.filter(f=>f.path.toLocaleLowerCase().includes(q));}
 function controls(){count.textContent=selected.size+' / 100 · '+tr('selecionados');stage.disabled=busy||!selected.size;clear.disabled=busy||!selected.size;}
 function paint(){const shown=visible();rows.replaceChildren(...(shown.length?shown.map(f=>{const c=el('input');c.type='checkbox';c.checked=selected.has(f.path);c.disabled=busy;c.addEventListener('change',()=>{if(c.checked&&selected.size<100)selected.set(f.path,f);else{c.checked=false;selected.delete(f.path);}controls();});return append(el('label','git-file-row'),c,icon('file'),el('span','mono',f.path));}):[el('div','git-empty',tr('Nenhum arquivo verificável pendente.'))]));controls();}
 search.addEventListener('input',paint);paint();
 return append(el('section','card git-workspace-card'),gitCardHeading(tr('Alterações locais'),tr('Selecione os arquivos que deseja incluir no próximo commit.'),badge(g.inventory.total)),append(el('div','git-list-toolbar'),search,append(el('div','button-row'),all,clear)),rows,g.inventory.skipped?el('small','muted',g.inventory.skipped+' · '+tr('Arquivos não selecionáveis nesta lista')):null,append(el('div','git-card-footer'),count,append(el('div','button-row'),button(tr('Ir para commit'),()=>gitWorkspaceTab(p,'commit'),{cls:'btn small',ico:'arrow'}),stage)));
}
function gitCommitTab(p,g,busy){
 const tr=JubartI18n.text,commit=input(gitCommitDrafts.get(p.id)||'','feat: descrição');commit.addEventListener('input',()=>gitCommitDrafts.set(p.id,commit.value));
 const providers=state.providers.filter(x=>x.kind!=='jubart'),providerPicker=select(providers.map(x=>({value:x.id,label:x.name})),providers.find(x=>x.id===state.settings.providerId)?.id||providers[0]?.id||'');
 const suggesting=gitSuggestionBusy.has(p.id);
 const suggest=button(tr(suggesting?'Gerando…':'Gerar mensagem com IA'),async()=>{if(gitSuggestionBusy.has(p.id))return;gitSuggestionBusy.add(p.id);redrawGitWorkspace(p);try{const msg=await call('git.suggestCommit',{projectId:p.id,providerId:providerPicker.value});gitCommitDrafts.set(p.id,msg);}finally{gitSuggestionBusy.delete(p.id);redrawGitWorkspace(p);}},{cls:'btn small',ico:'spark',disabled:busy||suggesting||!g.staged.length||g.stagedUnsafe||!providers.length});
 const staged=append(el('section','card git-workspace-card'),gitCardHeading(tr('Arquivos preparados no stage'),tr('Somente estes arquivos entram no commit.'),badge(g.staged.length)),g.staged.length?gitResourceList(tr('Filtrar arquivos…'),g.staged.map(f=>({value:f,search:f})),f=>append(el('div','git-file-row'),icon('file'),el('span','mono',f),iconButton('close',tr('Retirar do stage'),()=>gitWorkspaceAction(p,'unstage',{files:[f]}),busy||g.stagedUnsafe)),tr('Nenhum arquivo encontrado.')):el('div','git-empty',tr('Nenhum arquivo no stage.')),append(el('div','git-card-footer'),button(tr('Alterações locais'),()=>gitWorkspaceTab(p,'changes'),{cls:'btn small',ico:'file'})));
 const form=append(el('section','card git-workspace-card git-commit-form'),gitCardHeading(tr('Criar commit'),tr('Escreva a mensagem ou solicite uma sugestão à IA.')),field(tr('Título / mensagem'),commit),field(tr('Provedor de IA'),append(el('div','git-inline-field'),providerPicker,suggest)),el('small','muted',tr('A sugestão de IA usa somente a branch e os nomes dos arquivos no stage. Revise a mensagem antes de criar o commit.')),append(el('div','git-card-footer'),button(tr('Criar commit'),()=>gitWorkspaceAction(p,'commit',{message:commit.value}),{cls:'btn primary small',ico:'check',disabled:busy||!g.staged.length||g.stagedUnsafe})));
 return append(el('div','git-commit-grid'),staged,form);
}
function gitBranchesTab(p,g,busy){
 const tr=JubartI18n.text,newBranch=input('','feature/minha-tarefa'),branches=gitResourceList(tr('Pesquisar branches…'),g.branches.map(b=>({value:b,search:b.name+' '+b.upstream})),b=>{const current=b.name===g.branch;
 return append(el('div','git-branch-row'),icon('git'),append(el('div','git-branch-detail'),el('strong','mono',b.name),b.upstream?el('small','muted',b.upstream):null),current?badge(tr('Branch atual'),'accent'):button(tr('Trocar'),()=>gitWorkspaceAction(p,'switch',{name:b.name}),{cls:'btn small',ico:'arrow',disabled:busy||g.dirty}),iconButton('edit',tr('Renomear branch'),async()=>{const name=input(b.name,'feature/nome'),fromModal=!!document.querySelector('.modal .git-workspace');let close;close=modal(tr('Renomear branch'),field(tr('Nome da branch'),name),[button(tr('Cancelar'),()=>{close();if(fromModal)showGitWorkspace(p);}),button(tr('Revisar e confirmar'),async()=>{close();await gitWorkspaceAction(p,'rename',{name:b.name,newName:name.value});if(fromModal)showGitWorkspace(p);},{cls:'btn small primary',ico:'check'})]);},busy),iconButton('trash',tr('Excluir branch integrada'),()=>gitWorkspaceAction(p,'delete',{name:b.name}),busy||current));},tr('Nenhuma branch encontrada.'));
 return append(el('section','card git-workspace-card'),gitCardHeading(tr('Branches locais'),tr('Crie, selecione ou organize as branches deste repositório.'),badge(g.branches.length)),append(el('div','git-inline-field git-create-branch'),newBranch,button(tr('Nova branch'),()=>gitWorkspaceAction(p,'branch',{name:newBranch.value}),{cls:'btn small primary',ico:'plus',disabled:busy})),g.dirty?el('div','project-notice',tr('Conclua alterações locais antes de trocar de branch.')):null,branches);
}
function gitHistoryTab(p,g){
 const tr=JubartI18n.text;
 return append(el('section','card git-workspace-card'),gitCardHeading(tr('Histórico de commits'),tr('Últimos commits da branch atual.'),badge(g.history.length)),g.history.length?gitResourceList(tr('Pesquisar commits…'),g.history.map(h=>({value:h,search:h.hash+' '+h.title})),h=>append(el('div','git-history-row'),icon('git'),append(el('div'),el('strong','',h.title),el('small','muted',fmt(h.at))),button(h.hash.slice(0,8),()=>copy(h.hash),{cls:'btn small ghost mono',ico:'copy',title:h.hash})),tr('Nenhum commit encontrado.')):el('div','git-empty',tr('Sem commits')));
}
function gitSyncTab(p,g,busy){
 const tr=JubartI18n.text;
 return append(el('section','card git-workspace-card'),gitCardHeading(tr('Sincronização'),g.repository||tr('Origin GitHub não cadastrado')),append(el('div','button-row'),button(tr('Fetch'),()=>gitWorkspaceAction(p,'fetch'),{cls:'btn small',ico:'refresh',disabled:busy||!g.remote||!g.branch}),button(tr('Pull (fast-forward)'),()=>gitWorkspaceAction(p,'pull'),{cls:'btn small',ico:'arrow',disabled:busy||!g.remote||!g.head||!g.branch||g.dirty}),button(tr('Publicar branch'),()=>gitWorkspaceAction(p,'push',{base:g.base||'main'}),{cls:'btn small primary',ico:'up',disabled:busy||!g.remote||!g.head||!g.branch||g.dirty||['main','master',g.base].includes(g.branch)})),el('small','muted',tr('Fetch atualiza a referência remota; pull avança a branch somente sem conflitos. Publicação e PR exigem confirmação.')),append(el('div','git-card-footer'),button(tr('Preparar publicação'),()=>showGitPublication(p),{cls:'btn small',ico:'git'}),button(tr('Git e Pull Requests'),()=>{modalRoot.replaceChildren();openDelivery('git');void refreshGit(p);},{cls:'btn small',ico:'git'})),append(el('details','delivery-details'),el('summary','','git status'),el('pre','git-output',g.status)),gitOutput.has(p.id)?append(el('details','delivery-details'),el('summary','',tr('Último resultado')),el('pre','git-output',gitOutput.get(p.id))):null);
}
function drawGitWorkspace(box,p){
 const tr=JubartI18n.text,r=gitWorkspaceCache.get(p.id),g=r?.value,busy=gitWorkspacePending.has(p.id)||state.gitBusy?.includes(p.id);
 const header=el('div','git-workspace-header');
 header.append(gitCardHeading(tr('Gerenciar Git'),p.name,append(el('div','button-row'),button(tr('Abrir terminal'),()=>gitTerminal(p),{cls:'btn small',ico:'terminal'}),button(busy?tr('Consultando…'):tr('Atualizar Git'),()=>refreshGitWorkspace(p),{cls:'btn small',ico:'refresh',disabled:busy}))));
 box.replaceChildren(header);
 if(!g){box.append(el('div','project-notice',r?.message?tr(r.message):tr('Consultando…')));if(r?.state==='not-initialized')box.append(button(tr('Inicializar Git local'),async()=>{if(await requestConfirmation(tr('Inicializar Git neste projeto?'))){await call('git.initialize',{projectId:p.id});await refreshGitWorkspace(p);}},{cls:'btn small primary',ico:'git',disabled:busy}));return;}
 header.append(append(el('div','git-summary-row'),append(el('div','git-current-branch'),icon('git'),el('strong','mono',g.branch||tr('HEAD destacado'))),badge(g.dirty?tr('Alterações locais'):tr('Limpo'),g.dirty?'warn':'good'),badge(g.head?g.head.slice(0,8):tr('Sem commits')),g.repository?badge(g.repository):null),gitWorkspaceNavigation(p,g));
 const tab=gitWorkspaceTabs.get(p.id)||'changes',content=el('div','git-workspace-content');content.dataset.gitContent=tab;content.setAttribute('role','tabpanel');
 content.append(tab==='commit'?gitCommitTab(p,g,busy):tab==='branches'?gitBranchesTab(p,g,busy):tab==='history'?gitHistoryTab(p,g):tab==='remote'?gitSyncTab(p,g,busy):gitChangesTab(p,g,busy));
 box.append(content);
}

// Compact Git controls in the chat inspector; use the same verified backend
// actions and confirmation dialogs as the full project workspace.
const gitInspectorOperations=new Set(),gitInspectorFilters=new Map(),gitInspectorProviders=new Map();
function gitInspectorPanel(p){
 const box=el('div','chat-inspector-section git-inspector');box.dataset.gitInspector=p.id;drawGitInspector(box,p);
 if(!gitWorkspaceCache.has(p.id)&&!gitWorkspacePending.has(p.id))void refreshGitWorkspace(p);
 return box;
}
async function gitInspectorOperate(p,fn){
 if(gitInspectorOperations.has(p.id))return;
 gitInspectorOperations.add(p.id);redrawGitWorkspace(p);
 try{return await fn();}
 finally{gitInspectorOperations.delete(p.id);await refreshGitWorkspace(p);redrawGitWorkspace(p);}
}
function gitChangeSymbol(code,untracked=false){return untracked?'U':code===' '?'—':code;}
async function showGitFileDiff(p,file,staged){
 const tr=JubartI18n.text,body=append(el('div','git-diff-modal'),el('p','muted mono',file),el('p','muted',tr(staged?'Alterações no stage':'Alterações locais')),el('p','muted',tr('Consultando…')));let close;close=modal(tr('Diferenças do arquivo'),body,[button(tr('Fechar'),()=>close())],true);
 try{const diff=await call('git.fileDiff',{projectId:p.id,path:file,staged});if(!body.isConnected)return;const pre=el('pre','git-diff-code');for(const line of diff.text.split('\n'))pre.append(el('span',line.startsWith('+++')||line.startsWith('---')||line.startsWith('@@')?'diff-meta':line.startsWith('+')?'diff-add':line.startsWith('-')?'diff-del':'',line+'\n'));body.replaceChildren(el('p','muted mono',file),el('p','muted',tr(staged?'Alterações no stage':'Alterações locais')),diff.text?pre:el('p','muted',tr('Nenhuma diferença textual disponível.')));if(diff.limited)body.append(el('div','project-notice',tr('Diff limitado. Abra o arquivo no editor para conferir o restante.')));}
 catch(e){if(body.isConnected)body.replaceChildren(el('p','muted mono',file),el('div','project-notice',e.message));}
}
function drawGitInspector(box,p){
 const tr=JubartI18n.text,r=gitWorkspaceCache.get(p.id),g=r?.value,busy=gitWorkspacePending.has(p.id)||gitInspectorOperations.has(p.id)||state.gitBusy?.includes(p.id);
 const heading=append(el('div','git-inspector-heading'),append(el('div','git-inspector-branch'),icon('git'),el('strong','truncate',g?.branch||tr(r?.state==='not-initialized'?'Sem Git':'Git'))),iconButton('refresh',tr('Atualizar Git'),()=>refreshGitWorkspace(p),busy),iconButton('terminal',tr('Abrir terminal do projeto'),()=>openTerminal(undefined,{projectId:p.id})),iconButton('panel',tr('Gerenciar Git'),()=>showGitWorkspace(p)));
 box.replaceChildren(heading);
 if(!g){box.append(el('div','git-inspector-empty',r?.message||tr('Consultando…')));if(r?.state==='not-initialized')box.append(button(tr('Inicializar Git local'),()=>gitInspectorOperate(p,async()=>{if(await requestConfirmation(tr('Inicializar Git neste projeto?')))await call('git.initialize',{projectId:p.id});}),{cls:'btn primary small',ico:'git',disabled:busy}));return;}
 const activeProject=state.runs.some(run=>run.projectId===p.id&&['running','queued','pausing','paused'].includes(run.state));
 const disabledPush=busy||activeProject||!g.remote||!g.head||!g.branch||g.dirty||['main','master',g.base].includes(g.branch);
 const disabledPull=busy||activeProject||!g.remote||!g.head||!g.branch||g.dirty;
 const sync=append(el('div','git-inspector-sync'),button(tr('Fetch'),()=>gitInspectorOperate(p,()=>gitWorkspaceAction(p,'fetch')),{cls:'btn small',ico:'refresh',disabled:busy||!g.remote||!g.branch,title:tr('Consultar referências remotas')}),button('Pull',()=>gitInspectorOperate(p,()=>gitWorkspaceAction(p,'pull')),{cls:'btn small',ico:'down',disabled:disabledPull,title:tr('Pull (fast-forward)')}),button('Push',()=>gitInspectorOperate(p,()=>gitWorkspaceAction(p,'push',{base:g.base||'main'})),{cls:'btn small',ico:'up',disabled:disabledPush,title:tr('Publicar branch')}));
 box.append(append(el('div','git-inspector-meta'),badge(g.dirty?tr('Alterações locais'):tr('Limpo'),g.dirty?'warn':'good'),g.repository?el('small','truncate muted',g.repository):el('small','muted',tr('Origin GitHub não cadastrado'))),sync);
 if(!g.remote)box.append(button(tr('Preparar publicação'),()=>showGitPublication(p),{cls:'btn small',ico:'git'}));
 else if(['main','master',g.base].includes(g.branch))box.append(el('small','muted git-inspector-hint',tr('Publique uma branch de trabalho, não a branch principal.')));
 if(busy)box.append(append(el('div','git-inspector-busy'),el('span','dot pulse'),el('small','',tr('Operação Git em andamento.'))));
 const list=g.changes?.files||[],candidates=new Map(g.inventory.files.map(x=>[x.path,x])),stagedPaths=new Set(g.staged),staged=list.filter(f=>!f.untracked&&f.index!==' '),unstaged=list.filter(f=>f.untracked||f.worktree!==' ');
 const filter=input(gitInspectorFilters.get(p.id)||'',tr('Filtrar arquivos…'));filter.addEventListener('input',()=>{gitInspectorFilters.set(p.id,filter.value);paintLists();});box.append(filter);
 const rows=el('div','git-inspector-lists');box.append(rows);
 const stageOne=file=>gitInspectorOperate(p,()=>call('git.stage.selected',{projectId:p.id,files:[candidates.get(file.path)]}));
 const unstageOne=file=>gitInspectorOperate(p,()=>gitWorkspaceAction(p,'unstage',{files:[file.path]}));
 function paintLists(){
  const q=filter.value.toLocaleLowerCase().trim();
  const group=(title,entries,isStaged)=>{
   const visible=entries.filter(f=>f.path.toLocaleLowerCase().includes(q)),section=el('section','git-inspector-group');
   const all=visible.filter(f=>candidates.has(f.path)).slice(0,100);
   section.append(append(el('div','git-inspector-group-head'),el('strong','',tr(title)),badge(entries.length),el('span','spacer'),!isStaged&&all.length?iconButton('plus',tr('Adicionar arquivos visíveis ao stage'),()=>gitInspectorOperate(p,()=>call('git.stage.selected',{projectId:p.id,files:all.map(f=>candidates.get(f.path))})),busy):null));
   if(!visible.length)section.append(el('small','muted git-inspector-empty',tr('Nenhum arquivo encontrado.')));
   for(const file of visible){const code=isStaged?file.index:file.worktree,symbol=gitChangeSymbol(code,file.untracked),statusLabel=tr(file.untracked?'Novo arquivo':({A:'Adicionado',M:'Modificado',D:'Excluído',R:'Renomeado',C:'Copiado',U:'Conflito',T:'Tipo alterado'}[code]||'Alterações locais')),open=button('',()=>showGitFileDiff(p,file.path,isStaged),{cls:'git-inspector-file-open',title:file.path+' · '+statusLabel+' · '+tr('Diferenças do arquivo')});open.setAttribute('aria-label',file.path+' · '+tr('Diferenças do arquivo'));append(open,icon('file'),el('span','truncate',file.path.split('/').at(-1)),el('span','git-change-mark '+(file.untracked||code==='A'?'added':code==='D'?'deleted':'changed'),symbol));
    section.append(append(el('div','git-inspector-file'),open,iconButton(isStaged?'minus':'plus',tr(isStaged?'Retirar do stage':'Adicionar ao stage'),()=>isStaged?unstageOne(file):stageOne(file),busy||(isStaged?g.stagedUnsafe||!stagedPaths.has(file.path):!candidates.has(file.path)))));}
   return section;
  };
  rows.replaceChildren(group('Arquivos preparados no stage',staged,true),group('Alterações locais',unstaged,false));
 }
 paintLists();const omitted=g.changes?.skipped||0;
 if(omitted||g.changes?.limited||g.changes?.unavailable)box.append(el('small','muted git-inspector-hint',tr('Há arquivos protegidos ou não disponíveis nesta lista. Consulte o terminal para revisar o restante.')));
 const commit=el('textarea');commit.rows=2;commit.placeholder=tr('Mensagem do commit');commit.value=gitCommitDrafts.get(p.id)||'';
 commit.addEventListener('input',()=>{gitCommitDrafts.set(p.id,commit.value);manual.disabled=busy||activeProject||!g.staged.length||g.stagedUnsafe||!commit.value.trim();});
 const ready=!busy&&!activeProject&&g.staged.length>0&&!g.stagedUnsafe;
 const manual=button(tr('Commit manual'),()=>gitInspectorOperate(p,()=>gitWorkspaceAction(p,'commit',{message:commit.value})),{cls:'btn small primary',ico:'check',disabled:!ready||!commit.value.trim()});
 const providers=state.providers.filter(x=>x.kind!=='jubart'),pick=select(providers.map(x=>({value:x.id,label:x.name})),gitInspectorProviders.get(p.id)||providers.find(x=>x.id===state.settings.providerId)?.id||providers[0]?.id||'',v=>gitInspectorProviders.set(p.id,v));pick.title=tr('Provedor de IA');
 const suggest=async(autoCommit)=>gitInspectorOperate(p,async()=>{const msg=await call('git.suggestCommit',{projectId:p.id,providerId:pick.value});gitCommitDrafts.set(p.id,msg);if(autoCommit)await gitWorkspaceAction(p,'commit',{message:msg});});
 box.append(append(el('section','git-inspector-commit'),append(el('div','git-inspector-group-head'),icon('check'),el('strong','',tr('Criar commit')),badge(g.staged.length)),commit,manual,providers.length?append(el('div','git-inspector-ai'),pick,iconButton('spark',tr('Gerar mensagem com IA'),()=>suggest(false),!ready),button(tr('Commit com IA'),()=>suggest(true),{cls:'btn small',ico:'spark',disabled:!ready})):null,el('small','muted',tr('Somente arquivos no stage entram no commit.'))));
 if(g.history?.length)box.append(append(el('section','git-inspector-group'),append(el('div','git-inspector-group-head'),el('strong','',tr('Histórico de commits')),el('span','spacer'),iconButton('book',tr('Ver histórico completo'),()=>{gitWorkspaceTabs.set(p.id,'history');showGitWorkspace(p);})),...g.history.slice(0,3).map(h=>append(el('div','git-inspector-history'),el('span','git-history-dot'),append(el('div'),el('strong','truncate',h.title),el('small','muted',h.hash.slice(0,8)+' · '+fmt(h.at)))))));
 if(gitOutput.has(p.id))box.append(append(el('details','git-inspector-output'),el('summary','',tr('Último resultado')),el('pre','git-output',gitOutput.get(p.id))));
}
// Refresh local observations periodically while the Git tab is in use.
setInterval(()=>{const node=document.querySelector('[data-git-inspector]'),p=project();if(node&&p&&node.dataset.gitInspector===p.id&&!node.contains(document.activeElement)&&!gitInspectorOperations.has(p.id)&&!state.gitBusy?.includes(p.id))void refreshGitWorkspace(p);},15000);
