'use strict';
let explorerMenu=null,explorerDrag=null;
function explorerParent(path){return path.split('/').slice(0,-1).join('/');}
function explorerDestination(p,row){return row?.type==='folder'?row.path:row?explorerParent(row.path):treeScopes.get(p.id)||'';}
function closeExplorerMenu(){if(!explorerMenu)return;const {node,outside,key}=explorerMenu;explorerMenu=null;node.remove();document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',key,true);}
function explorerLocal(p){return p?.location!=='ssh';}
function explorerSession(p,path){return editorLayout(p.id)?.find(path)?.session;}
function explorerClean(p,path){const s=explorerSession(p,path);if(s?.dirty||s?.saving){toast(JubartI18n.text('Salve ou feche as alterações antes de modificar o arquivo.'),true);return false;}return true;}
async function refreshExplorer(p){if(p.id===selectedProject)await ensureFiles(p,true);for(const key of [...chatFileInventory.keys()])if(key.startsWith(p.id+'\0'))chatFileInventory.delete(key);if(p.id===selectedProject)render();}
function explorerNameDialog(p,folder,row=null,isFolder=false){
 const tr=JubartI18n.text,x=input(row?.name||'',isFolder?tr('Nome da pasta'):tr('Nome do arquivo'));x.id='explorer-name';x.maxLength=180;
 let close,busy=false;const submit=async()=>{if(busy)return;const name=x.value.trim();if(!name)return toast(tr('Informe um nome válido, sem separadores de pasta.'),true);if(row&&!explorerClean(p,row.path))return;busy=true;try{
  const session=row?explorerSession(p,row.path):null,result=await call(row?'explorer.rename':isFolder?'explorer.mkdir':'explorer.create',{projectId:p.id,folder,name,...(row?{path:row.path,...(session?{hash:session.hash}:{})}:{})});
  if(row&&result.path!==row.path){const layout=editorLayout(p.id),found=layout.find(row.path);if(found){const {group,session:s}=found;s.widget?.view.destroy();s.widget=null;s.path=result.path;s.hash=result.hash;if(group.selected===row.path)group.selected=result.path;layout.intent++;}syncEditorAliases();}
  if(folder)collapsedFolders.delete(p.id+':'+folder);close();await refreshExplorer(p);
  if(!isFolder&&!row&&selectedProject===p.id)await openFile(result.path);else toast(tr(row?'Arquivo renomeado.':isFolder?'Pasta criada.':'Arquivo criado.'));
 }finally{busy=false;}};
 const save=button(tr(row?'Renomear':'Criar'),submit,{cls:'btn primary',ico:row?'edit':'plus'});
 close=modal(tr(row?'Renomear arquivo':isFolder?'Nova pasta':'Novo arquivo'),append(el('div'),el('p','muted mono',folder||p.name),field(tr(isFolder?'Nome da pasta':'Nome do arquivo'),x)),[button(tr('Cancelar'),()=>close()),save]);
 x.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();void action(submit)();}});x.focus();if(row)x.select();
}
function explorerCanMove(row,folder){
 return !!row&&row.path!=='jubart.json'&&explorerParent(row.path)!==folder&&!(row.type==='folder'&&(folder===row.path||folder.startsWith(row.path+'/')));
}
function explorerAffected(p,row){return editorLayout(p.id).all().filter(s=>s.path===row.path||row.type==='folder'&&s.path.startsWith(row.path+'/'));}
function explorerMoveClean(p,row){if(explorerAffected(p,row).some(s=>s.dirty||s.saving)){toast(JubartI18n.text('Salve ou feche as alterações dos arquivos antes de mover.'),true);return false;}return true;}
function rebaseExplorerPaths(p,row,target){
 const layout=editorLayout(p.id),rebase=path=>path===row.path||row.type==='folder'&&path.startsWith(row.path+'/')?target+path.slice(row.path.length):path;
 for(const group of layout.groups()){for(const session of group.tabs){const next=rebase(session.path);if(next===session.path)continue;session.widget?.view.destroy();session.widget=null;session.path=next;}if(group.selected)group.selected=rebase(group.selected);}
 layout.intent++;
 const prefix=p.id+':';for(const key of [...collapsedFolders])if(key.startsWith(prefix)){const old=key.slice(prefix.length),next=rebase(old);if(old!==next){collapsedFolders.delete(key);collapsedFolders.add(prefix+next);}}
 if(treeScopes.has(p.id))treeScopes.set(p.id,rebase(treeScopes.get(p.id)));if(p.id===selectedProject)syncEditorAliases(layout);
}
async function explorerMove(p,row,folder){
 if(!explorerCanMove(row,folder)||!explorerMoveClean(p,row))return false;
 const session=row.type==='file'?explorerSession(p,row.path):null;
 const result=await call('explorer.move',{projectId:p.id,path:row.path,kind:row.type,folder,...(session?{hash:session.hash}:{})});
 if(result.unchanged)return true;rebaseExplorerPaths(p,row,result.path);if(folder)collapsedFolders.delete(p.id+':'+folder);
 await refreshExplorer(p);toast(JubartI18n.text(row.type==='folder'?'Pasta movida.':'Arquivo movido.'));return true;
}
async function explorerMoveDialog(p,row){
 if(!explorerMoveClean(p,row))return;
 const tr=JubartI18n.text,data=await call('file.list',{projectId:p.id,directory:''}),folders=['',...(data.rows||[]).filter(f=>f.type==='folder').map(f=>f.path)].filter(f=>explorerCanMove(row,f));
 if(!folders.length)return toast(tr('Nenhuma pasta de destino disponível.'),true);
 const target=select(folders.map(f=>({value:f,label:f||tr('Raiz do projeto')})),folders[0],()=>{});target.id='explorer-move-target';
 const preview=el('p','mono muted explorer-move-preview'),refresh=()=>{preview.textContent=(target.value?target.value+'/':'')+row.name;};target.addEventListener('change',refresh);refresh();
 let close,busy=false;const submit=async()=>{if(busy)return;busy=true;try{if(await explorerMove(p,row,target.value))close();}finally{busy=false;}};
 const body=append(el('div'),field(tr('Origem'),el('p','mono muted',row.path)),field(tr('Destino'),target),preview,data.truncated?el('p','muted',tr('Lista limitada de pastas. Use arrastar e soltar para outros destinos visíveis.')):null);
 close=modal(tr('Mover para…'),body,[button(tr('Cancelar'),()=>close()),button(tr('Mover'),submit,{cls:'btn primary',ico:'arrow'})]);target.focus();
}
function clearExplorerDrag(){explorerDrag=null;document.querySelectorAll('.explorer-drop-target,.explorer-dragging').forEach(n=>n.classList.remove('explorer-drop-target','explorer-dragging'));}
document.addEventListener('dragend',clearExplorerDrag);
async function explorerDelete(p,row){
 if(!explorerClean(p,row.path))return;
 const session=explorerSession(p,row.path),r=await call('explorer.delete',{projectId:p.id,path:row.path,...(session?{hash:session.hash}:{})});if(!r)return;
 const layout=editorLayout(p.id),closed=layout.close(row.path);closed?.widget?.view.destroy();layout.intent++;syncEditorAliases();await refreshExplorer(p);toast(JubartI18n.text('Arquivo movido para a lixeira.'));
}
async function explorerCopy(p,row){await call('explorer.clipboard.write',{projectId:p.id,path:row.path});toast(JubartI18n.text('Arquivo copiado. Escolha a pasta de destino e cole.'));}
async function explorerPaste(p,folder,files=[]){
 if(!explorerLocal(p))return;
 if(files.length){
  const results=[];for(const f of Array.from(files).slice(0,30)){try{if(f.size>256*1024)throw Error(JubartI18n.text('Arquivo grande demais.'));const content=new TextDecoder("utf-8",{fatal:true}).decode(await f.arrayBuffer());await call('explorer.create',{projectId:p.id,folder,name:f.name,content});results.push({ok:true,name:f.name});}catch(e){results.push({ok:false,name:f.name,error:e.message});}}
  await explorerImportResult(p,results);return;
 }
 const native=await call('explorer.clipboard.paste',{projectId:p.id,folder});
 if(native.type==='import'){if(folder)collapsedFolders.delete(p.id+':'+folder);return explorerImportResult(p,native.results);}
 if(native.type==='empty')return explorerImport(p,folder);
 if(folder)collapsedFolders.delete(p.id+':'+folder);await refreshExplorer(p);toast(JubartI18n.text('Arquivo colado.'));
}
async function explorerImportResult(p,results){
 if(!results.length)return;await refreshExplorer(p);const failed=results.filter(r=>!r.ok);if(failed.length)modal(JubartI18n.text('Resultado da importação'),append(el('div','explorer-import-result'),el('p','muted',results.filter(r=>r.ok).length+' '+JubartI18n.text('arquivo(s) importado(s).')),failed.map(r=>append(el('div','explorer-import-error'),el('strong','',r.name),el('p','muted',r.error)))));else toast(JubartI18n.text('Arquivos importados.'));
}
async function explorerImport(p,folder){const r=await call('explorer.import',{projectId:p.id,folder});if(r?.length&&folder)collapsedFolders.delete(p.id+':'+folder);await explorerImportResult(p,r||[]);}
function showExplorerMenu(p,row,anchor,event){
 event?.preventDefault();closeExplorerMenu();closeEditorMenu();const tr=JubartI18n.text,folder=explorerDestination(p,row),local=explorerLocal(p),menu=el('div','editor-menu-list editor-menu-popover explorer-context-menu');menu.setAttribute('role','menu');
 const add=(label,ico,fn,disabled=false,key='')=>{const b=button(tr(label),()=>{closeExplorerMenu();return fn();},{cls:'btn ghost editor-menu-row',ico,disabled:disabled||!local});b.setAttribute('role','menuitem');if(key)b.append(el('kbd','editor-menu-shortcut',key));menu.append(b);};
 const mod=state.desktopPlatform==='darwin'?'Cmd':'Ctrl';
 add('Novo arquivo','file',()=>explorerNameDialog(p,folder));add('Nova pasta','folder',()=>explorerNameDialog(p,folder,null,true));menu.append(el('hr','editor-menu-divider'));
 if(row){add('Mover para…','arrow',()=>explorerMoveDialog(p,row),row.path==='jubart.json');}if(row?.type==='file'){add('Renomear arquivo','edit',()=>explorerNameDialog(p,folder,row),false,'F2');add('Copiar arquivo','copy',()=>explorerCopy(p,row),false,mod+'+C');add('Excluir arquivo','trash',()=>explorerDelete(p,row),false,'Del');menu.append(el('hr','editor-menu-divider'));}
 add('Colar arquivo','copy',()=>explorerPaste(p,folder),false,mod+'+V');add('Importar arquivos','attach',()=>explorerImport(p,folder));
 if(!local)menu.append(el('p','muted explorer-menu-note',tr('Ações de arquivos deste explorador estão disponíveis em projetos locais.')));
 document.body.append(menu);const a=anchor.getBoundingClientRect(),r=menu.getBoundingClientRect(),x=event?.clientX||a.right,y=event?.clientY||a.bottom;menu.style.maxHeight=Math.max(30,innerHeight-16)+'px';menu.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';menu.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';
 const outside=e=>{if(!menu.contains(e.target))closeExplorerMenu();},key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeExplorerMenu();if(anchor.isConnected)anchor.focus();return;}if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();const items=[...menu.querySelectorAll('button:not(:disabled)')];if(!items.length)return;const i=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:e.key==='ArrowDown'?(i+1)%items.length:(i-1+items.length)%items.length].focus();}};
 explorerMenu={node:menu,outside,key};document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',key,true);menu.querySelector('button:not(:disabled)')?.focus();
}
function bindExplorerActions(p,tree,list){
 const rowFor=node=>{const item=node?.closest?.('.code-tree-row');if(!item)return null;const path=item.dataset.filePath||item.dataset.folderPath;return {path,name:path.split('/').pop(),type:item.dataset.folderPath?'folder':'file'};};
 tree.addEventListener('contextmenu',e=>{if(!list.contains(e.target))return;const row=rowFor(e.target);showExplorerMenu(p,row,e.target.closest('.code-tree-row')||list,e);});
 list.addEventListener('keydown',e=>{const row=rowFor(e.target);if(!row||!explorerLocal(p)||e.isComposing)return;const mod=e.ctrlKey||e.metaKey,key=e.key.toLowerCase();if((key==='f2'||key==='delete')&&row.type==='file'){e.preventDefault();e.stopPropagation();void action(()=>key==='f2'?explorerNameDialog(p,explorerParent(row.path),row):explorerDelete(p,row))();}else if(mod&&key==='c'&&row.type==='file'){e.preventDefault();e.stopPropagation();void action(()=>explorerCopy(p,row))();}else if(mod&&key==='v'){e.preventDefault();e.stopPropagation();void action(()=>explorerPaste(p,explorerDestination(p,row)))();}});
 // Drag only the explicit project item; external drags never invoke a move.
 list.addEventListener('dragstart',e=>{const row=rowFor(e.target);if(!row||!explorerLocal(p)||row.path==='jubart.json'||!explorerMoveClean(p,row)){e.preventDefault();return;}clearExplorerDrag();explorerDrag={projectId:p.id,row};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-jubart-explorer','move');e.target.closest('.code-tree-row')?.classList.add('explorer-dragging');});
 const dropTarget=e=>{const row=rowFor(e.target);if(row?.type==='folder')return {folder:row.path,node:e.target.closest('.code-tree-row')};if(!row&&(list.contains(e.target)||e.target.closest('.pane-heading')))return {folder:treeScopes.get(p.id)||'',node:e.target.closest('.pane-heading')||list};return null;};
 tree.addEventListener('dragover',e=>{if(explorerDrag?.projectId!==p.id)return;document.querySelectorAll('.explorer-drop-target').forEach(n=>n.classList.remove('explorer-drop-target'));const target=dropTarget(e);if(!target||!explorerCanMove(explorerDrag.row,target.folder))return;e.preventDefault();e.dataTransfer.dropEffect='move';target.node.classList.add('explorer-drop-target');});
 tree.addEventListener('dragleave',e=>{if(!tree.contains(e.relatedTarget))tree.querySelectorAll('.explorer-drop-target').forEach(n=>n.classList.remove('explorer-drop-target'));});
 tree.addEventListener('drop',e=>{if(explorerDrag?.projectId!==p.id)return;e.preventDefault();e.stopPropagation();const target=dropTarget(e),row=explorerDrag.row;clearExplorerDrag();if(!target||!explorerCanMove(row,target.folder))return;void action(async()=>{if(row.type==='folder'&&!await requestConfirmation(JubartI18n.text('Mover pasta?'),row.path+' → '+(target.folder||JubartI18n.text('Raiz do projeto')),JubartI18n.text('Mover')))return;await explorerMove(p,row,target.folder);})();});
 tree.addEventListener('paste',e=>{if(!list.contains(e.target))return;const files=Array.from(e.clipboardData?.files||[]);if(!files.length||!explorerLocal(p))return;e.preventDefault();e.stopPropagation();void action(()=>explorerPaste(p,explorerDestination(p,rowFor(e.target)),files))();});
}
function explorerToolbar(p){const tr=JubartI18n.text;return append(el('div','explorer-header-actions'),iconButton('more',tr('Ações do explorador'),e=>showExplorerMenu(p,null,e.currentTarget)),iconButton('refresh',tr('Atualizar arquivos'),()=>ensureFiles(p,true)));}
function explorerCreationActions(p){
 const tr=JubartI18n.text,scope=()=>treeScopes.get(p.id)||'',disabled=!explorerLocal(p),actions=el('div','explorer-file-actions');
 actions.append(button(tr('Novo arquivo'),()=>explorerNameDialog(p,scope()),{cls:'btn small explorer-create-button',ico:'file',disabled}),button(tr('Nova pasta'),()=>explorerNameDialog(p,scope(),null,true),{cls:'btn small explorer-create-button',ico:'folder',disabled}));
 return actions;
}
