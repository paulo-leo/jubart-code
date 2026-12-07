'use strict';
const editorLayouts=new Map();
let draggedEditorTab=null;
let editorMinimapEnabled=true;try{editorMinimapEnabled=localStorage.getItem('jubart.editor.minimap')!=='off';}catch{}
function toggleEditorMinimap(){editorMinimapEnabled=!editorMinimapEnabled;try{localStorage.setItem('jubart.editor.minimap',editorMinimapEnabled?'on':'off');}catch{}render();}
function editorLayout(projectId=selectedProject){if(!projectId)return null;if(!editorLayouts.has(projectId))editorLayouts.set(projectId,new JubartEditorLayout());return editorLayouts.get(projectId);}
function editorSessionPath(session){return JubartEditorAbsolutePath(state.projects.find(p=>p.id===session.projectId)||project(),session.path,state.platform);}
function editorPathControl(session){
 const full=editorSessionPath(session),label=JubartI18n.text('Copiar caminho completo');
 const node=button(full,()=>copy(full),{cls:'editor-status-path',ico:'copy',title:full+'\n'+label});
 node.setAttribute('aria-label',label+': '+full);return node;
}
function syncEditorAliases(layout=editorLayout()){
 editor=layout?.current()||null;editorWidget=editor?.widget||null;
}
function activeEditorGroup(layout,id,focus=false){
 if(!layout.activate(id))return;syncEditorAliases(layout);
 for(const node of document.querySelectorAll('.editor-group')){const active=node.dataset.group===id;node.classList.toggle('group-active',active);const host=node.querySelector('.editor-host');if(host){host.removeAttribute('id');if(active)host.id='code-editor';}}
 for(const row of document.querySelectorAll('.file-row[data-file-path]')){const selected=row.dataset.filePath===editor?.path;row.classList.toggle('selected',selected);row.setAttribute('aria-selected',String(selected));}
 if(focus)editorWidget?.view.focus();
}
function selectEditorTab(layout,group,path){if(!layout.activate(group.id,path))return;syncEditorAliases(layout);render();activeEditorGroup(layout,group.id,true);}
function updateEditorTab(session){
 for(const node of document.querySelectorAll('.code-file-tab'))if(node.dataset.filePath===session.path){node.classList.toggle('dirty',session.dirty);node.querySelector('.code-tab-close').title=session.dirty?JubartI18n.text('Fechar aba com alterações não salvas'):JubartI18n.text('Fechar aba');node.querySelector('.code-tab-dirty').hidden=!session.dirty;}
}
function splitEditorGroup(layout,group,axis){if(!layout.split(group.id,axis)){toast(JubartI18n.text('Até quatro painéis de edição por projeto.'));return;}syncEditorAliases(layout);render();editorWidget?.view.focus();}
function mergeEditorGroup(layout,group){if(!layout.merge(group.id))return;syncEditorAliases(layout);render();editorWidget?.view.focus();}
async function saveEditorTabs(sessions){for(const session of sessions){if(session.saving)throw Error(JubartI18n.text('Aguarde os salvamentos em andamento.'));if(session.dirty){await saveEditor(session);if(session.dirty)throw Error(JubartI18n.text('Há alterações novas ainda não salvas.'));}}}
function closeEditorTabs(layout,sessions){
 const targets=sessions.filter(s=>layout.find(s.path)?.session===s);if(!targets.length)return;
 if(targets.some(s=>s.saving)){toast(JubartI18n.text('Aguarde os salvamentos em andamento.'));return;}
 const finish=()=>{for(const s of targets){if(layout.find(s.path)?.session!==s)continue;layout.close(s.path);s.widget?.view.destroy();s.widget=null;}syncEditorAliases(layout);render();};
 const dirty=targets.filter(s=>s.dirty);if(!dirty.length){finish();return;}
 const names=el('ul','editor-close-list');for(const s of dirty)names.append(el('li','mono',s.path));
 const body=append(el('div','editor-close-note'),el('p','',JubartI18n.text('Existem alterações não salvas nos arquivos abaixo. O que deseja fazer antes de fechar?')),names);let close;
 close=modal(dirty.length===1?JubartI18n.text('Fechar arquivo com alterações'):JubartI18n.text('Fechar arquivos com alterações'),body,[button(JubartI18n.text('Cancelar'),()=>close()),button(JubartI18n.text('Descartar e fechar'),()=>{close();finish();},{cls:'btn danger'}),button(JubartI18n.text('Salvar e fechar'),async()=>{await saveEditorTabs(dirty);close();finish();},{cls:'btn primary',ico:'save'})]);
}
let editorMenuState=null;
function closeEditorMenu(restoreFocus=false){
 if(!editorMenuState)return;
 const {anchor,list,outside,key,resize}=editorMenuState;editorMenuState=null;
 document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',key,true);window.removeEventListener('resize',resize);
 list.remove();anchor.setAttribute('aria-expanded','false');if(restoreFocus&&anchor.isConnected)anchor.focus({preventScroll:true});
}
async function editorEditOrSave(layout,group,session){
 activeEditorGroup(layout,group.id);
 if(!session.editing){session.editing=true;render();activeEditorGroup(layout,group.id,true);return;}
 await saveEditor(session);
}
function editorGroupMenu(layout,group,anchor){
 if(editorMenuState?.anchor===anchor){closeEditorMenu(true);return;}
 closeEditorMenu();activeEditorGroup(layout,group.id);
 const current=layout.current(group),others=group.tabs.filter(t=>t!==current),list=el('div','editor-menu-list editor-menu-popover');
 list.setAttribute('role','menu');list.setAttribute('aria-label',JubartI18n.text('Opções do editor'));list.id='editor-options-menu';
 const add=(label,fn,ico,disabled=false,shortcutId='',tooltip=label)=>{
  const chord=shortcutId?shortcutValue(shortcutId):'',hint=chordLabel(chord);
  const b=button(label,()=>{closeEditorMenu();return fn();},{cls:'btn ghost editor-menu-row',ico,disabled,title:hint?tooltip+' · '+hint:tooltip});b.setAttribute('role','menuitem');
  if(hint){const keys=el('kbd','editor-menu-shortcut',hint);keys.setAttribute('aria-hidden','true');b.setAttribute('aria-keyshortcuts',physicalChord(chord).replace(/^Ctrl\+/,'Control+'));b.append(keys);}
  list.append(b);return b;
 };
 if(current){
  add(JubartI18n.text('Buscar'),()=>editorFind(),'search',false,'find');
  add(JubartI18n.text('Substituir'),()=>editorFind(true),'refresh',false,'replace');
  add(JubartI18n.text('Ir para linha'),()=>current.widget?.gotoLine(),'code',false,'gotoLine');
  add(JubartI18n.text('Recarregar arquivo do disco'),()=>openFile(current.path,null,true),'refresh',current.saving);
  add(JubartI18n.text('Copiar caminho completo'),()=>copy(editorSessionPath(current)),'copy');
  add(JubartI18n.text('Anexar ao chat'),()=>attachFile(current.path),'attach',!thread()||isBusy());
  const wrap=add(JubartI18n.text('Quebrar linhas'),()=>{current.wrap=!current.wrap;current.widget?.wrap(current.wrap);render();},'layers',false,'',JubartI18n.text('Ativar ou desativar quebra de linhas'));
  wrap.setAttribute('role','menuitemcheckbox');wrap.setAttribute('aria-checked',String(!!current.wrap));if(current.wrap)wrap.append(icon('check'));
  const mini=add(JubartI18n.text('Minimapa do código'),toggleEditorMinimap,'panel');mini.setAttribute('role','menuitemcheckbox');mini.setAttribute('aria-checked',String(editorMinimapEnabled));if(editorMinimapEnabled)mini.append(icon('check'));
  const divide=el('hr','editor-menu-divider');divide.setAttribute('role','separator');list.append(divide);
 }
 add(JubartI18n.text('Salvar todos os arquivos abertos'),()=>saveEditorTabs(layout.all()),'save',!layout.all().some(t=>t.dirty),'saveAll');
 add(JubartI18n.text('Fechar aba atual'),()=>closeEditorTabs(layout,current?[current]:[]),'close',!current,'closeTab');
 add(JubartI18n.text('Fechar outras abas deste painel'),()=>closeEditorTabs(layout,others),'close',!others.length);
 add(JubartI18n.text('Fechar todas as abas deste painel'),()=>closeEditorTabs(layout,[...group.tabs]),'close',!group.tabs.length);
 add(JubartI18n.text('Fechar todos os arquivos do projeto'),()=>closeEditorTabs(layout,layout.all()),'close',!layout.all().length);
 if(layout.groups().length>1)add(JubartI18n.text('Unificar este painel com outro'),()=>mergeEditorGroup(layout,group),'layers');
 list.append(el('hr','editor-menu-divider'));add(JubartI18n.text('Restaurar largura dos painéis'),()=>resetPanelWidths(),'refresh',false,'resetPanelWidths');
 document.body.append(list);anchor.setAttribute('aria-expanded','true');
 const r=anchor.getBoundingClientRect(),margin=8,gap=5,below=innerHeight-r.bottom-gap-margin,above=r.top-gap-margin;
 list.style.maxHeight=Math.max(36,Math.max(below,above))+'px';
 const bounds=list.getBoundingClientRect(),up=bounds.height>below&&above>below;
 list.style.left=Math.max(margin,Math.min(r.right-bounds.width,innerWidth-bounds.width-margin))+'px';
 list.style.top=Math.max(margin,up?r.top-gap-bounds.height:r.bottom+gap)+'px';
 const outside=e=>{if(!list.contains(e.target)&&!anchor.contains(e.target))closeEditorMenu();};
 const key=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeEditorMenu(true);return;}
  if(e.key==='Tab'){closeEditorMenu(true);return;}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
  const items=[...list.querySelectorAll('button:not(:disabled)')];if(!items.length)return;
  e.preventDefault();e.stopPropagation();const i=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:e.key==='ArrowDown'?(i+1)%items.length:(i<0?items.length-1:(i-1+items.length)%items.length)].focus();
 };
 const resize=()=>closeEditorMenu();
 editorMenuState={anchor,list,outside,key,resize};document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',key,true);window.addEventListener('resize',resize);
 list.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
}
function editorTabsBar(layout,group){
 const bar=el('div','code-tabs-bar'),strip=el('div','code-tabs-strip');strip.setAttribute('role','tablist');strip.setAttribute('aria-label',JubartI18n.text('Arquivos abertos'));strip.scrollLeft=group.tabScroll||0;
 strip.addEventListener('scroll',()=>{group.tabScroll=strip.scrollLeft;});
 strip.addEventListener('wheel',e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)&&strip.scrollWidth>strip.clientWidth){strip.scrollLeft+=e.deltaY;e.preventDefault();}},{passive:false});
 for(const session of group.tabs){
  const tab=el('div','code-file-tab'+(group.selected===session.path?' selected':'')+(session.dirty?' dirty':''));tab.dataset.filePath=session.path;tab.draggable=true;
  const open=button('',()=>selectEditorTab(layout,group,session.path),{cls:'code-tab-open',title:editorSessionPath(session)});open.setAttribute('role','tab');open.setAttribute('aria-selected',String(group.selected===session.path));open.setAttribute('aria-label',session.path);
  open.append(fileVisual({name:session.path,type:'file'}),el('span','truncate',session.path.split('/').pop()));const dirty=el('span','code-tab-dirty');dirty.hidden=!session.dirty;dirty.title=JubartI18n.text('Não salvo');
  const end=iconButton('close',session.dirty?JubartI18n.text('Fechar aba com alterações não salvas'):JubartI18n.text('Fechar aba'),()=>closeEditorTabs(layout,[session]));end.classList.add('code-tab-close');end.setAttribute('aria-label',JubartI18n.text('Fechar ')+session.path);
  tab.append(open,dirty,end);tab.addEventListener('auxclick',e=>{if(e.button===1){e.preventDefault();closeEditorTabs(layout,[session]);}});
  tab.addEventListener('dragstart',e=>{draggedEditorTab={layout,path:session.path};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',session.path);tab.classList.add('dragging');});
  tab.addEventListener('dragend',()=>{draggedEditorTab=null;tab.classList.remove('dragging');document.querySelectorAll('.editor-drop-target').forEach(x=>x.classList.remove('editor-drop-target'));});
  tab.addEventListener('dragover',e=>{if(draggedEditorTab?.layout!==layout)return;e.preventDefault();e.stopPropagation();tab.classList.add('editor-drop-target');e.dataTransfer.dropEffect='move';});
  tab.addEventListener('dragleave',e=>{if(!tab.contains(e.relatedTarget))tab.classList.remove('editor-drop-target');});
  tab.addEventListener('drop',e=>{if(draggedEditorTab?.layout!==layout)return;e.preventDefault();e.stopPropagation();layout.move(draggedEditorTab.path,group.id,session.path);draggedEditorTab=null;syncEditorAliases(layout);render();});
  strip.append(tab);
 }
 if(!group.tabs.length)strip.append(el('span','empty-tabs-caption',JubartI18n.text('Nenhum arquivo aberto')));
 const current=layout.current(group);
 const quick=current?iconButton(current.editing?'save':'edit',current.editing?JubartI18n.text('Salvar · ')+chordLabel(shortcutValue('save')):JubartI18n.text('Editar arquivo'),()=>editorEditOrSave(layout,group,current),current.editing&&(!current.dirty||current.saving)):null;
 if(quick){quick.classList.add('editor-quick-action');quick.classList.toggle('has-changes',current.dirty);}
 const more=iconButton('more',JubartI18n.text('Opções do editor'),e=>editorGroupMenu(layout,group,e.currentTarget));more.setAttribute('aria-haspopup','menu');more.setAttribute('aria-expanded','false');
 const tools=append(el('div','code-tabs-actions'),quick,iconButton('split-right',JubartI18n.text('Dividir editor à direita'),()=>splitEditorGroup(layout,group,'row'),layout.groups().length>=4),iconButton('split-down',JubartI18n.text('Dividir editor abaixo'),()=>splitEditorGroup(layout,group,'column'),layout.groups().length>=4),more,layout.groups().length>1?iconButton('close',JubartI18n.text('Fechar painel (conservar arquivos)'),()=>mergeEditorGroup(layout,group)):null);

 bar.append(strip,tools);return bar;
}
function captureEditorViews(){
 const active=document.activeElement,records=[];
 for(const layout of editorLayouts.values())for(const session of layout.all()){const v=session.widget?.view;if(!v?.dom.isConnected)continue;session.scroll=[v.scrollDOM.scrollTop,v.scrollDOM.scrollLeft];records.push({session,focus:v.hasFocus,field:active&&v.dom.contains(active)&&active.closest('.cm-panels')?active:null});}
 return records;
}
function restoreEditorViews(records,selection){
 const layout=editorLayout();if(page!=='workspace'||mode!=='code'||!layout)return;
 for(const group of layout.groups()){const session=layout.current(group),v=session?.widget?.view;if(!v?.dom.isConnected)continue;if(session.scroll){v.scrollDOM.scrollTop=session.scroll[0];v.scrollDOM.scrollLeft=session.scroll[1];}
 const old=records.find(r=>r.session===session);if(group.id===layout.activeId&&old&&!selection&&!modalRoot.children.length){if(old.field?.isConnected)old.field.focus({preventScroll:true});else if(old.focus)v.focus();}
 const strip=document.querySelector('.editor-group[data-group="'+group.id+'"] .code-tabs-strip');if(strip){strip.scrollLeft=group.tabScroll||0;const chosen=strip.querySelector('.code-file-tab.selected');if(chosen){const a=chosen.getBoundingClientRect(),b=strip.getBoundingClientRect();if(a.right>b.right)strip.scrollLeft+=a.right-b.right;else if(a.left<b.left)strip.scrollLeft-=b.left-a.left;}}
 }
}
function renderEditorGroup(layout,group){
 const pane=el('section','editor-pane editor-group'+(layout.activeId===group.id?' group-active':''));pane.dataset.group=group.id;pane.setAttribute('aria-label',JubartI18n.text('Painel de código ')+(layout.groups().indexOf(group)+1));
 pane.addEventListener('focusin',()=>{if(layout.activeId!==group.id)activeEditorGroup(layout,group.id);});
 pane.addEventListener('pointerdown',()=>{if(layout.activeId!==group.id)activeEditorGroup(layout,group.id);});
 pane.addEventListener('dragover',e=>{if(draggedEditorTab?.layout===layout){e.preventDefault();pane.classList.add('editor-drop-target');e.dataTransfer.dropEffect='move';}});
 pane.addEventListener('dragleave',e=>{if(!pane.contains(e.relatedTarget))pane.classList.remove('editor-drop-target');});
 pane.addEventListener('drop',e=>{if(draggedEditorTab?.layout!==layout)return;e.preventDefault();layout.move(draggedEditorTab.path,group.id);draggedEditorTab=null;syncEditorAliases(layout);render();});
 pane.append(editorTabsBar(layout,group));const session=layout.current(group);
 if(!session){const blank=append(el('div','editor-empty'),icon('code'),el('h3','',JubartI18n.text('Selecione um arquivo')),el('p','',JubartI18n.text('Abra um arquivo do explorador ou arraste uma aba para este painel.')),button(JubartI18n.text('Localizar arquivo'),()=>{activeEditorGroup(layout,group.id);quickOpen();},{cls:'btn small',ico:'search'}));pane.append(blank);return pane;}
 const saveBtn=pane.querySelector('.editor-quick-action'),stat=el('span','editor-position'),lang=JubartEditor.languageFor(session.path)[0];
 const host=el('div','editor-host');if(layout.activeId===group.id)host.id='code-editor';
 const prefs=configFor(state.projects.find(p=>p.id===session.projectId))?.editor||{tabSize:4,insertSpaces:true};session.editorPrefs=prefs;const runtimeKey=({PHP:'php',JavaScript:'node',TypeScript:'node',Python:'python',Java:'java',Go:'go',Dart:'dart'})[lang],runtime=runtimeKey?configuredChain(project()).runtimes[runtimeKey]:null;const runtimeBadge=runtime?badge((envLabels[runtimeKey]||runtimeKey)+' · '+JubartI18n.text('Configurado'),'accent'):null;if(runtimeBadge)runtimeBadge.title=runtime;const modeStatus=badge(session.editing?JubartI18n.text('Editando'):JubartI18n.text('Somente leitura'),session.editing?'accent':'');const status=append(el('div','editor-status'),modeStatus,editorPathControl(session),stat,runtimeBadge,el('span','editor-status-language',lang),el('span','editor-status-indent', (prefs.insertSpaces?'Spaces: ':'Tab: ')+prefs.tabSize),el('span','editor-status-encoding','UTF-8'));pane.append(host,status);
 const updateDirty=()=>{saveBtn.disabled=session.editing&&(!session.dirty||session.saving);saveBtn.classList.toggle('has-changes',session.dirty);modeStatus.textContent=session.saving?JubartI18n.text('Salvando…'):session.dirty?JubartI18n.text('Alterações não salvas'):session.editing?JubartI18n.text('Editando · salvo'):JubartI18n.text('Somente leitura');updateEditorTab(session);};
 const onChange=value=>{session.text=value;session.dirty=value!==session.originalText;updateDirty();};const onPosition=(line,col,total)=>{stat.textContent='Ln '+line+', Col '+col+' · '+total+JubartI18n.text(' linhas');};
 session.minimap=editorMinimapEnabled;
 if(!session.widget)session.widget=JubartEditor.create(host,session,{onChange,onPosition,onSave:()=>void action(()=>saveEditor(session))()});
 else{host.append(session.widget.view.dom);session.widget.edit(session.editing);session.widget.wrap(session.wrap);session.widget.indent?.(prefs);session.widget.minimap?.(editorMinimapEnabled);}
 Object.assign(session.widget.callbacks,{onChange,onPosition});session.widget.position();updateDirty();return pane;
}
function renderEditorSplit(layout,node){
 if(node.kind==='group')return renderEditorGroup(layout,node);
 const split=el('div','editor-split '+(node.axis==='column'?'split-column':'split-row')),a=el('div','editor-split-child'),b=el('div','editor-split-child'),handle=el('div','editor-split-handle');
 const setRatio=v=>{node.ratio=Math.min(.8,Math.max(.2,v));a.style.flexBasis=(node.ratio*100)+'%';b.style.flexBasis=((1-node.ratio)*100)+'%';handle.setAttribute('aria-valuenow',String(Math.round(node.ratio*100)));};
 setRatio(node.ratio);handle.setAttribute('role','separator');handle.setAttribute('aria-orientation',node.axis==='row'?'vertical':'horizontal');handle.setAttribute('aria-label',JubartI18n.text('Redimensionar painéis'));handle.setAttribute('aria-valuemin','20');handle.setAttribute('aria-valuemax','80');handle.setAttribute('aria-valuenow',String(Math.round(node.ratio*100)));handle.tabIndex=0;
 handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();handle.setPointerCapture(e.pointerId);handle.classList.add('resizing');});
 handle.addEventListener('pointermove',e=>{if(!handle.hasPointerCapture(e.pointerId))return;const rect=split.getBoundingClientRect(),v=node.axis==='row'?(e.clientX-rect.left)/rect.width:(e.clientY-rect.top)/rect.height;setRatio(v);});
 handle.addEventListener('lostpointercapture',()=>handle.classList.remove('resizing'));
 handle.addEventListener('keydown',e=>{const keys=node.axis==='row'?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown'];if(keys.includes(e.key)){e.preventDefault();setRatio(node.ratio+(keys.indexOf(e.key)===0?-.05:.05));}});
 handle.addEventListener('dblclick',()=>setRatio(.5));a.append(renderEditorSplit(layout,node.first));b.append(renderEditorSplit(layout,node.second));split.append(a,handle,b);return split;
}
function renderEditorWorkbench(p){const layout=editorLayout(p.id);syncEditorAliases(layout);const area=append(el('div','editor-workbench'),renderEditorSplit(layout,layout.root));syncEditorAliases(layout);return area;}
