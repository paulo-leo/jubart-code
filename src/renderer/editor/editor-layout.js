'use strict';
/* A project-local layout. A document belongs to exactly one pane, so no
   divergent copies of unsaved text can exist when tabs are moved. */
class EditorLayout {
 constructor(){this.nextId=1;this.root=this.newGroup();this.activeId=this.root.id;this.intent=0;}
 newGroup(){return {kind:'group',id:'g'+this.nextId++,tabs:[],selected:null};}
 groups(node=this.root){return node.kind==='group'?[node]:[...this.groups(node.first),...this.groups(node.second)];}
 group(id=this.activeId){return this.groups().find(g=>g.id===id)||null;}
 find(path){for(const group of this.groups()){const session=group.tabs.find(t=>t.path===path);if(session)return {group,session};}return null;}
 current(group=this.group()){return group?.tabs.find(t=>t.path===group.selected)||null;}
 activate(id,path){const g=this.group(id);if(!g)return false;if(path!==undefined){if(!g.tabs.some(t=>t.path===path))return false;g.selected=path;}this.activeId=g.id;return true;}
 add(session,target=this.activeId,select=true){const existing=this.find(session.path);if(existing){if(select)this.activate(existing.group.id,session.path);return existing.session;}const g=this.group(target)||this.group()||this.groups()[0];g.tabs.push(session);if(select||!g.selected)g.selected=session.path;if(select)this.activeId=g.id;return session;}
 replaceNode(oldId,replacement,node=this.root){if(node.kind==='group')return node.id===oldId?replacement:node;node.first=this.replaceNode(oldId,replacement,node.first);node.second=this.replaceNode(oldId,replacement,node.second);return node;}
 split(id=this.activeId,axis='row'){const g=this.group(id);if(!g||this.groups().length>=4)return null;const fresh=this.newGroup();this.root=this.replaceNode(id,{kind:'split',id:'s'+this.nextId++,axis:axis==='column'?'column':'row',ratio:.5,first:g,second:fresh});if(g.tabs.length>1&&g.selected)this.move(g.selected,fresh.id);else this.activate(fresh.id);return fresh;}
 move(path,target,before=null){const found=this.find(path),to=this.group(target);if(!found||!to||before===path)return false;const from=found.group,i=from.tabs.indexOf(found.session);from.tabs.splice(i,1);if(from.selected===path)from.selected=from.tabs[Math.min(i,from.tabs.length-1)]?.path||null;const index=before?to.tabs.findIndex(t=>t.path===before):-1;to.tabs.splice(index<0?to.tabs.length:index,0,found.session);this.activate(to.id,path);return true;}
 close(path){const f=this.find(path);if(!f)return null;const i=f.group.tabs.indexOf(f.session);f.group.tabs.splice(i,1);if(f.group.selected===path)f.group.selected=f.group.tabs[Math.min(i,f.group.tabs.length-1)]?.path||null;return f.session;}
 merge(id=this.activeId){const all=this.groups(),g=this.group(id);if(!g||all.length<2)return false;const i=all.indexOf(g),target=all[i===0?1:i-1],selected=g.selected;target.tabs.push(...g.tabs);if(selected||!target.selected)target.selected=selected||target.tabs[0]?.path||null;const drop=node=>{if(node.kind==='group')return node.id===id?null:node;const first=drop(node.first),second=drop(node.second);if(!first)return second;if(!second)return first;node.first=first;node.second=second;return node;};this.root=drop(this.root);this.activeId=target.id;return true;}
 all(){return this.groups().flatMap(g=>g.tabs);}
}
// Project files use slash-separated relative paths even on Windows. Display
// the path in the project's own filesystem (SSH paths are always POSIX).
function editorAbsolutePath(project,relative,platform){
 const root=project?.directory;
 if(typeof root!=='string'||!root)return relative||'';
 const windows=project.location!=='ssh'&&(platform==='win32'||/^(?:[A-Za-z]:[\\/]|\\\\)/.test(root));
 if(windows)return root.replace(/\//g,'\\').replace(/\\+$/,'')+'\\'+String(relative||'').replace(/\//g,'\\');
 return root.replace(/\/+$/,'')+'/'+String(relative||'').replace(/^\/+/, '');
}
if(typeof module==='object'&&module.exports)module.exports={EditorLayout,editorAbsolutePath};else {globalThis.JubartEditorLayout=EditorLayout;globalThis.JubartEditorAbsolutePath=editorAbsolutePath;}
