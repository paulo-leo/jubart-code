'use strict';
const treeScopes=new Map(),editorSides=new Map(),projectSearchStates=new Map();
let shortcutDraft=null,shortcutGroup='all',shortcutQuery='',shortcutUnassigned=false;
function chordLabel(chord){return String(chord||'').split('+').map(k=>k==='Mod'?(state.desktopPlatform==='darwin'?'Cmd':'Ctrl'):k==='Meta'?'Cmd/Meta':({pageup:'Page Up',pagedown:'Page Down',arrowleft:'←',arrowright:'→',arrowup:'↑',arrowdown:'↓',enter:'Enter',escape:'Esc',space:'Space'})[k]||(k.length===1||/^f\d+$/.test(k)?k.toUpperCase():k)).join('+');}
function physicalChord(chord){return String(chord||'').replace(/^Mod\+/,state.desktopPlatform==='darwin'?'Meta+':'Ctrl+');}
function shortcutValue(id){return state.settings.editorShortcuts?.[id]??state.editorShortcutDefaults?.[id]??'';}
function eventChord(e){
 if(e.isComposing||(e.ctrlKey&&e.metaKey)||e.getModifierState?.('AltGraph')||!(e.ctrlKey||e.metaKey||e.altKey))return '';
 let k=String(e.key||'').toLowerCase();if(k===' ')k='space';
 const valid=/^(?:[a-z0-9,.]|f(?:[1-9]|1[0-2])|pageup|pagedown|arrowleft|arrowright|arrowup|arrowdown|enter|escape|space)$/;
 if(!valid.test(k)&&e.altKey&&/^Key[A-Z]$/.test(e.code||''))k=e.code.slice(3).toLowerCase();
 if(!valid.test(k))return '';
 return [e.ctrlKey?'Ctrl':'',e.metaKey?'Meta':'',e.altKey?'Alt':'',e.shiftKey?'Shift':'',k].filter(Boolean).join('+');
}
// Independent editor layout preferences; focus is temporary, not a new workspace.
let codeExplorerOpen=true,codeSidebarOpen=true,codeFocusMode=false;
let codeSidebarScroll=null;
function codeWorkspaceActive(){return page==='workspace'&&mode==='code'&&!!project();}
function isCodeFocusMode(){return codeWorkspaceActive()&&codeFocusMode;}
function codeExplorerVisible(){return !isCodeFocusMode()&&codeExplorerOpen;}
function codeSidebarVisible(){return !codeWorkspaceActive()||(!codeFocusMode&&codeSidebarOpen);}
function rememberCodeSidebarScroll(){codeSidebarScroll={nav:$('.sidebar-nav')?.scrollTop||0,side:$('.sidebar-scroll')?.scrollTop||0};}
function toggleCodeExplorer(){
 if(!codeWorkspaceActive())return;
 if(codeFocusMode){codeFocusMode=false;codeExplorerOpen=true;}else codeExplorerOpen=!codeExplorerOpen;
 render();
}
function toggleCodeSidebar(){
 if(!codeWorkspaceActive())return;
 if(codeSidebarVisible()){rememberCodeSidebarScroll();codeSidebarOpen=false;}
 else{codeFocusMode=false;codeSidebarOpen=true;}
 render();
}
function toggleCodeFocus(){
 if(!codeWorkspaceActive())return;
 if(!codeFocusMode&&codeSidebarOpen)rememberCodeSidebarScroll();
 codeFocusMode=!codeFocusMode;render();
}
function revealCodeExplorer(){codeFocusMode=false;codeExplorerOpen=true;}
function codeLayoutControls(){
 const tr=JubartI18n.text,group=el('div','code-layout-controls');
 group.setAttribute('role','group');group.setAttribute('aria-label',tr('Layout do editor'));
 const make=(id,ico,title,active,fn,controls)=>{const b=iconButton(ico,shortcutTooltip(tr(title),id),fn);b.dataset.codeLayout=id;b.setAttribute('aria-pressed',String(active));if(controls){b.setAttribute('aria-expanded',String(active));b.setAttribute('aria-controls',controls);}b.classList.toggle('active-toggle',active);return b;};
 group.append(make('codeSidebar','sidebar-left',codeSidebarVisible()?'Ocultar menu lateral':'Mostrar menu lateral',codeSidebarVisible(),toggleCodeSidebar,'code-main-sidebar'),make('codeExplorer','folder',codeExplorerVisible()?'Ocultar explorador':'Mostrar explorador',codeExplorerVisible(),toggleCodeExplorer,'code-file-explorer'),make('codeFocus',isCodeFocusMode()?'restore-window':'maximize-window',isCodeFocusMode()?'Sair do foco do editor (Esc)':'Expandir editor · Modo foco',isCodeFocusMode(),toggleCodeFocus));
 return group;
}
window.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.defaultPrevented||!isCodeFocusMode()||modalRoot.children.length||confirmationVisible()||$('.editor-menu-popover,.cm-search,.header-language-picker[open]'))return;
 e.preventDefault();e.stopImmediatePropagation();toggleCodeFocus();
},true);
function editorFind(replace=false){if(!editor||editor.projectId!==selectedProject||!editorWidget)return toast(JubartI18n.text('Abra um arquivo primeiro.'));if(replace&&!editor.editing){editor.editing=true;render();}editorWidget.showSearch(replace);}
function openFolderInExplorer(p,path){revealCodeExplorer();treeScopes.set(p.id,path);treeQuery.delete(p.id);fileCache.delete(p.id);initializedTrees.delete(p.id);treeScroll.delete(p.id);editorSides.set(p.id,'explorer');mode='code';page='workspace';render();}
function searchState(p){if(!projectSearchStates.has(p.id))projectSearchStates.set(p.id,{query:'',mode:'content',scope:'',caseSensitive:false,wholeWord:false,result:null,error:'',busy:false,seq:0,timer:null});return projectSearchStates.get(p.id);}
function showGlobalSearch(paths=false){const p=project();if(!p)return;revealCodeExplorer();const d=searchState(p);if(paths)d.mode='paths';editorSides.set(p.id,'search');render();$('#project-search-input')?.focus();}
function editorExplorerNav(p){const tab=editorSides.get(p.id)||'explorer';return append(el('div','editor-explorer-tabs'),button(JubartI18n.text('Arquivos'),()=>{editorSides.set(p.id,'explorer');render();},{cls:'editor-explorer-tab '+(tab==='explorer'?'active':''),ico:'folder'}),button(JubartI18n.text('Pesquisa'),()=>showGlobalSearch(),{cls:'editor-explorer-tab '+(tab==='search'?'active':''),ico:'search',title:JubartI18n.text('Pesquisa no projeto · ')+chordLabel(shortcutValue('projectSearch'))}),iconButton('file',JubartI18n.text('Abrir arquivo ou pasta · ')+chordLabel(shortcutValue('quickOpen')),quickOpen),iconButton('close',shortcutTooltip(JubartI18n.text('Ocultar explorador'),'codeExplorer'),toggleCodeExplorer));}
function pathResult(p,r,done){const b=button('',async()=>{if(r.type==='folder'){openFolderInExplorer(p,r.path);done?.();}else if(await openFile(r.path))done?.();},{cls:'search-path-result'});b.title=r.path;return append(b,fileVisual(r),append(el('span','search-path-label'),el('strong','truncate',r.name),el('small','truncate',r.path)));}
function searchResults(p,d,container){container.replaceChildren();if(d.busy){container.append(append(el('div','search-feedback'),el('span','search-spinner'),el('span','',JubartI18n.text('Pesquisando projeto…'))));return;}if(d.error){container.append(el('p','search-feedback danger',d.error));return;}if(!d.query){container.append(el('p','search-feedback',JubartI18n.text('Digite um termo para buscar em todo o projeto.')));return;}if(!d.result)return;const r=d.result;container.append(el('p','search-summary',r.mode==='paths'?r.rows.length+JubartI18n.text(' caminhos encontrados'):r.matches+JubartI18n.text(' ocorrências em ')+r.rows.length+JubartI18n.text(' arquivo(s)')));if(r.truncated)container.append(el('p','search-limit',JubartI18n.text('Limite de pesquisa atingido. Refine o termo ou a pasta.')));if(!r.rows.length)container.append(el('p','search-feedback',JubartI18n.text('Nenhum resultado nos arquivos consultados.')));for(const row of r.rows){if(r.mode==='paths'){container.append(pathResult(p,row));continue;}const group=el('details','search-result-group');group.open=true;const title=append(el('summary'),fileVisual(row),el('span','truncate',row.name),badge(row.matches.length));title.title=row.path;group.append(title,el('div','search-result-path truncate',row.path));for(const m of row.matches){const b=button('',()=>openFile(row.path,m),{cls:'search-match'});b.title=row.path+':'+m.line+':'+m.column;append(b,el('span','search-line',m.line),append(el('span','search-snippet'),m.before,el('mark','',m.match),m.after));group.append(b);}container.append(group);}container.append(el('p','search-footnote',r.scanned+JubartI18n.text(' arquivos consultados')+(r.skipped?' · '+r.skipped+JubartI18n.text(' indisponíveis'):'')+JubartI18n.text('. Arquivos protegidos e dependências são ignorados.')));}
function queueSearch(p,d,container,immediate=false){clearTimeout(d.timer);const seq=++d.seq;d.busy=!!d.query.trim();d.error='';d.result=null;searchResults(p,d,container);if(!d.busy)return;d.timer=setTimeout(async()=>{try{const result=await call('file.search',{projectId:p.id,query:d.query,mode:d.mode,scope:d.scope,caseSensitive:d.caseSensitive,wholeWord:d.wholeWord});if(seq===d.seq)d.result=result;}catch(e){if(seq===d.seq)d.error=e.message;}finally{if(seq===d.seq){d.busy=false;if(container.isConnected)searchResults(p,d,container);else if(page==='workspace'&&mode==='code'&&selectedProject===p.id&&editorSides.get(p.id)==='search')render();}}},immediate?0:280);}
function projectSearchPane(p){const d=searchState(p),pane=el('div','project-search-pane'),results=el('div','project-search-results'),q=input(d.query,JubartI18n.text('Buscar no projeto…'));q.id='project-search-input';q.setAttribute('aria-label',JubartI18n.text('Pesquisar no projeto'));const scope=input(d.scope,JubartI18n.text('Ex.: src/components'));scope.id='project-search-scope';scope.setAttribute('aria-label',JubartI18n.text('Limitar a pasta'));const go=()=>queueSearch(p,d,results,true);const m=select([{value:'content',label:JubartI18n.text('Conteúdo dos arquivos')},{value:'paths',label:JubartI18n.text('Arquivos e pastas')}],d.mode,v=>{d.mode=v;go();render();});function toggle(label,key,title){const b=button(label,()=>{d[key]=!d[key];b.classList.toggle('active',d[key]);b.setAttribute('aria-pressed',String(d[key]));go();},{cls:'search-option '+(d[key]?'active':''),title});b.setAttribute('aria-pressed',String(d[key]));return b;}
q.addEventListener('input',()=>{d.query=q.value;queueSearch(p,d,results);});q.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go();}});scope.addEventListener('input',()=>{d.scope=scope.value;queueSearch(p,d,results);});const filter=el('details','search-scope');filter.open=!!d.scope;filter.append(el('summary','',JubartI18n.text('Limitar a uma pasta')),scope);
pane.append(m,append(el('div','search-query-row'),q,iconButton('search',JubartI18n.text('Executar pesquisa'),go)),append(el('div','search-options'),toggle('Aa','caseSensitive',JubartI18n.text('Diferenciar maiúsculas e minúsculas')),d.mode==='content'?toggle('ab','wholeWord',JubartI18n.text('Somente palavra inteira')):null),filter,results);searchResults(p,d,results);return pane;}
function quickOpen(){const p=project();if(!p)return;const d={query:'',mode:'paths',scope:'',caseSensitive:false,wholeWord:false,result:null,error:'',busy:false,seq:0,timer:null},q=input('',JubartI18n.text('Nome de arquivo ou pasta…')),results=el('div','quick-open-results'),body=append(el('div','quick-open-body'),q,results);q.id='quick-open-input';q.setAttribute('aria-label',JubartI18n.text('Buscar arquivo ou pasta'));const close=modal(JubartI18n.text('Abrir arquivo ou pasta'),body);let idx=-1;
async function doSearch(){const seq=++d.seq;d.query=q.value;idx=-1;results.replaceChildren();if(!d.query.trim()){results.append(el('p','search-feedback',JubartI18n.text('Busque pelo nome ou por parte do caminho.')));return;}results.append(el('p','search-feedback',JubartI18n.text('Localizando caminhos…')));try{const r=await call('file.search',{projectId:p.id,query:d.query,mode:'paths',channel:'quick'});if(seq!==d.seq||!results.isConnected)return;results.replaceChildren();for(const row of r.rows)results.append(pathResult(p,row,close));if(!r.rows.length)results.append(el('p','search-feedback',JubartI18n.text('Nenhum caminho encontrado.')));if(r.truncated)results.append(el('p','search-limit',JubartI18n.text('Refine a pesquisa para encontrar mais caminhos.')));}catch(e){if(seq===d.seq&&results.isConnected)results.replaceChildren(el('p','search-feedback danger',e.message));}}
q.addEventListener('input',()=>{clearTimeout(d.timer);++d.seq;d.timer=setTimeout(doSearch,200);});q.addEventListener('keydown',e=>{const rows=[...results.querySelectorAll('button')];if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();if(!rows.length)return;idx=Math.max(0,Math.min(rows.length-1,idx+(e.key==='ArrowDown'?1:-1)));rows.forEach((b,i)=>b.classList.toggle('highlighted',i===idx));rows[idx].scrollIntoView({block:'nearest'});}else if(e.key==='Enter'){e.preventDefault();rows[Math.max(0,idx)]?.click();}});results.append(el('p','search-feedback',JubartI18n.text('Busque pelo nome ou por parte do caminho.')));q.focus();}
function editorShortcutsPanel(){
 const tr=JubartI18n.text,defaults=state.editorShortcutDefaults||{},actions=state.editorShortcutActions||[];
 shortcutDraft??={...defaults,...state.settings.editorShortcuts};const draft=shortcutDraft,box=el('section','card editor-shortcut-settings'),rows=el('div','shortcut-rows'),notice=el('p','shortcut-conflict muted'),search=input(shortcutQuery,tr('Pesquisar comandos…'));search.id='shortcut-search';
 const groups=[['all','Todos'],['chat','Chat'],['editor','Editor'],['navigation','Navegação']];
 const tabs=el('div','shortcut-group-tabs');
 const unbound=el('input');unbound.type='checkbox';unbound.checked=shortcutUnassigned;
 const save=button(tr('Salvar atalhos'),async()=>{await call('settings.save',{editorShortcuts:draft});shortcutDraft=null;toast(tr('Atalhos salvos.'));render();},{cls:'btn primary',ico:'save'});
 function validate(){
  const seen=new Map(),conflicts=new Set();for(const a of actions){const key=physicalChord(draft[a.id]);if(!key)continue;if(seen.has(key)){conflicts.add(a.id);conflicts.add(seen.get(key));}else seen.set(key,a.id);}
  for(const row of rows.querySelectorAll('.shortcut-row'))row.classList.toggle('shortcut-conflicting',conflicts.has(row.dataset.shortcutId));
  notice.textContent=conflicts.size?tr('Combinações duplicadas: ')+actions.filter(a=>conflicts.has(a.id)).map(a=>a.label).join(' · '):'';
  save.disabled=conflicts.size>0;notice.hidden=!conflicts.size;
 }
 function redraw(){
  rows.replaceChildren();const q=search.value.toLocaleLowerCase().trim();
  const visible=actions.filter(a=>(shortcutGroup==='all'||(a.group||'editor')===shortcutGroup)&&(!shortcutUnassigned||!draft[a.id])&&(!q||[a.label,a.description,chordLabel(draft[a.id])].some(v=>String(v||'').toLocaleLowerCase().includes(q))));
  for(const a of visible){
   const k=input(chordLabel(draft[a.id]),tr('Sem atalho'));k.readOnly=true;k.title=tr('Clique e pressione a combinação desejada');k.setAttribute('aria-label',a.label);
   const clear=iconButton('close',tr('Remover atalho')+' · '+a.label,()=>assign(''),!draft[a.id]),reset=iconButton('refresh',tr('Restaurar atalho padrão')+' · '+a.label,()=>assign(defaults[a.id]||''),draft[a.id]===(defaults[a.id]||''));
   function assign(value){draft[a.id]=value;k.value=chordLabel(value);clear.disabled=!value;reset.disabled=value===(defaults[a.id]||'');validate();}
   k.addEventListener('keydown',e=>{if(e.key==='Tab')return;e.preventDefault();e.stopImmediatePropagation();if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&['Backspace','Delete'].includes(e.key)){assign('');return;}const value=eventChord(e);if(!value)return;assign(value.replace(state.desktopPlatform==='darwin'?/^Meta\+/:/^Ctrl\+/,'Mod+'));});
   const row=append(el('div','shortcut-row'),append(el('div','shortcut-description'),el('strong','',a.label),el('small','muted',a.description)),append(el('div','shortcut-binding'),k,clear,reset));row.dataset.shortcutId=a.id;rows.append(row);
  }
  if(!visible.length)rows.append(el('div','empty-card',tr('Nenhum comando encontrado.')));
  validate();
 }
 for(const [key,label] of groups){const b=button(tr(label),()=>{shortcutGroup=key;for(const tab of tabs.children)tab.classList.toggle('selected',tab.dataset.group===key);redraw();},{cls:'project-tab '+(shortcutGroup===key?'selected':'')});b.dataset.group=key;tabs.append(b);}
 search.addEventListener('input',()=>{shortcutQuery=search.value;redraw();});unbound.addEventListener('change',()=>{shortcutUnassigned=unbound.checked;redraw();});
 box.append(append(el('div','shortcut-settings-head'),append(el('div'),el('h3','',tr('Atalhos do Jubart Code')),el('p','muted',tr('Personalize os comandos do chat, editor e navegação.'))),badge(actions.length+' '+tr('comandos'))),tabs,append(el('div','shortcut-filter-row'),search,append(el('label','check-row'),unbound,tr('Somente sem atalho'))),rows,notice,append(el('div','button-row'),button(tr('Restaurar padrões'),()=>{shortcutDraft={...defaults};render();},{ico:'refresh'}),save));redraw();return box;
}
function shortcutApplies(command){
 if(command.group==='chat')return page==='workspace'&&mode==='chat';
 if(command.group==='editor'||!command.group)return page==='workspace'&&mode==='code'&&!!project();
 return command.group==='navigation';
}
async function dispatchShortcut(command){
 const id=command.id;
 if(command.group==='chat'){
  if(id==='chatFocus')toggleChatFocus();else if(id==='chatInspector'&&project())toggleChatInspector();else if(['chatFiles','chatActivity','chatContext'].includes(id)&&project())openChatInspector({chatFiles:'files',chatActivity:'activity',chatContext:'context'}[id]);
  else if(id==='focusComposer')$('#composer-input')?.focus();else if(id==='chatAttachFile'&&thread()&&!isBusy())await chooseFiles();else if(id==='chatAttachMcp'&&thread()&&!isBusy())attachMcp();else if(id==='chatAppearance')showAppearance();else if(id==='chatTerminal'){terminalDrawer=!terminalDrawer;render();}return;
 }
 if(command.group==='navigation'){
  const modes={modeChat:'chat',modeCode:'code',modeTerminal:'terminal',modeBrowser:'browser'};
  if(modes[id])openMode(modes[id]);else if(id==='newChat')await newThread();else if(id==='projectCatalog')openPage('project');else if(id==='openLearning')openPage('learning');else if(id==='openAgents')openPage('agents');else if(id==='openIntegrations')openIntegrations();else if(id==='openSettings')openGeneralSettings();else if(id==='resetPanelWidths')resetPanelWidths();else if(id==='openShortcuts'){settingsTab='shortcuts';shortcutDraft=null;openPage('settings');}return;
 }
 const focusedGroup=document.activeElement?.closest('.editor-group')?.dataset.group,layout=editorLayout();if(focusedGroup&&layout?.activeId!==focusedGroup)activeEditorGroup(layout,focusedGroup);
 if(id==='codeExplorer')toggleCodeExplorer();else if(id==='codeSidebar')toggleCodeSidebar();else if(id==='codeFocus')toggleCodeFocus();else if(id==='save')await saveEditor();else if(id==='find')editorFind();else if(id==='replace')editorFind(true);else if(id==='quickOpen')quickOpen();else if(id==='projectSearch')showGlobalSearch();else if(id==='gotoLine')editorWidget?.gotoLine();else if(id==='saveAll')await saveEditorTabs(editorLayout().all());else if(id==='closeTab')closeEditorTabs(editorLayout(),editor?[editor]:[]);else if(id==='nextTab'||id==='previousTab'){const layout=editorLayout(),g=layout.group();if(g.tabs.length>1){const index=g.tabs.findIndex(t=>t.path===g.selected),delta=id==='nextTab'?1:-1;selectEditorTab(layout,g,g.tabs[(index+delta+g.tabs.length)%g.tabs.length].path);}}
}
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||e.repeat||modalRoot.children.length||confirmationVisible()||e.target?.closest?.('.shortcut-binding,.xterm'))return;
 const pressed=eventChord(e);if(!pressed)return;const command=(state.editorShortcutActions||[]).find(a=>shortcutValue(a.id)&&physicalChord(shortcutValue(a.id))===pressed&&shortcutApplies(a));if(!command)return;
 e.preventDefault();e.stopPropagation();void action(()=>dispatchShortcut(command))();
},true);
