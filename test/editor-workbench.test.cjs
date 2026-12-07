'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {searchProject}=require('../src/core/project-search.cjs'),projects=require('../src/core/projects.cjs'),shortcuts=require('../src/core/editor-shortcuts.cjs'),{Store}=require('../src/core/store.cjs');
test('Pesquisa global local, por conteúdo, literais, filtros e caminhos',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-search-'));try{
 const p=await projects.selectProject(root,'Fixture'),deep='src/level1/level2/level3/level4/level5';
 await fs.mkdir(path.join(root,deep),{recursive:true});await fs.mkdir(path.join(root,'node_modules'));await fs.writeFile(path.join(root,deep,'module.js'),'Needle needle needlex\nconst expr = "a+b";\n');await fs.writeFile(path.join(root,'node_modules','skip.js'),'Needle');await fs.writeFile(path.join(root,'.env'),'Needle');await fs.writeFile(path.join(root,'private.js'),'Needle\nAuthorization: Bearer fixture-credentials-123');await fs.symlink(path.join(root,deep),path.join(root,'linked'));
 const q=await searchProject(p,{query:'Needle',wholeWord:true});assert.equal(q.matches,2);assert.equal(q.rows[0].path,deep+'/module.js');assert.deepEqual(q.rows[0].matches.map(m=>[m.line,m.column,m.match]),[[1,1,'Needle'],[1,8,'needle']]);
 assert.equal((await searchProject(p,{query:'Needle',caseSensitive:true,wholeWord:true})).matches,1);
 assert.equal((await searchProject(p,{query:'a+b'})).matches,1);
 assert.equal((await searchProject(p,{query:'module.js',mode:'paths'})).rows[0].path,deep+'/module.js');
 assert.ok((await searchProject(p,{query:'level5',mode:'paths'})).rows.some(r=>r.type==='folder'&&r.path===deep));
 assert.equal((await searchProject(p,{query:'Needle',scope:deep})).matches,3);
 assert.equal((await projects.walk(p,{directory:deep})).rows[0].path,deep+'/module.js');
 await assert.rejects(searchProject(p,{query:'Needle',scope:'../'}));await assert.rejects(searchProject(p,{query:'Needle',scope:'linked'}));
 const c=new AbortController();c.abort();await assert.rejects(searchProject(p,{query:'Needle'},{signal:c.signal}),/substituída/);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('Atalhos têm padrões multiplataforma, validação de colisões e persistência',async()=>{
 assert.equal(shortcuts.defaults('darwin').replace,'Mod+Alt+f');assert.equal(shortcuts.defaults('linux').save,'Mod+s');
 assert.throws(()=>shortcuts.normalize({find:'Ctrl+s'},{strict:true,platform:'linux'}),/mesmo atalho/);
 assert.throws(()=>shortcuts.normalize({find:'a'},{strict:true}),/Utilize/);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-shortcuts-'));try{const storage={isEncryptionAvailable:()=>false};const a=new Store(dir,{safeStorage:storage});await a.load();a.data.settings.editorShortcuts=shortcuts.normalize({find:'Mod+Shift+b'},{strict:true});await a.save();const b=new Store(dir,{safeStorage:storage});await b.load();assert.equal(b.data.settings.editorShortcuts.find,'Mod+Shift+b');}finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('atalhos de chat e navegação, remoção e migração de preferências antigas',()=>{
 for(const platform of ['linux','win32','darwin']){
  const d=shortcuts.defaults(platform),values=Object.values(d).filter(Boolean).map(v=>shortcuts.physical(v,platform));assert.equal(values.length,new Set(values).size);
  assert.equal(shortcuts.normalize({chatFocus:'Mod+Shift+enter',chatInspector:''},{strict:true,platform}).chatInspector,'');
  assert.equal(shortcuts.normalize({find:'Mod+Shift+i'},{platform}).find,'Mod+Shift+i');assert.equal(shortcuts.normalize({find:'Mod+Shift+i'},{platform}).chatInspector,'');
  assert.throws(()=>shortcuts.normalize({...d,chatFocus:'Mod+s'},{strict:true,platform}),/mesmo atalho/);
 }
 assert.equal(shortcuts.canonical('Mod+,'),'Mod+,');assert.equal(shortcuts.canonical('Mod+Shift+Enter'),'Mod+Shift+enter');assert.equal(shortcuts.canonical(''), '');
});

test('atalhos de layout do editor são independentes e respeitam preferências antigas',()=>{
 for(const platform of ['linux','win32','darwin']){
  const d=shortcuts.defaults(platform);
  assert.equal(d.codeExplorer,'Mod+Alt+b');assert.equal(d.codeSidebar,'Mod+b');assert.equal(d.codeFocus,'Mod+Alt+enter');
  const old=shortcuts.normalize({find:'Mod+b'},{platform});
  assert.equal(old.find,'Mod+b');assert.equal(old.codeSidebar,'');
  assert.equal(shortcuts.normalize({codeFocus:'',codeExplorer:'Mod+Alt+x'},{strict:true,platform}).codeExplorer,'Mod+Alt+x');
  assert.throws(()=>shortcuts.normalize({codeExplorer:'Mod+b'},{strict:true,platform}),/mesmo atalho/);
 }
});

test('atalho de Aprendizado é global, personalizável e preserva atalhos legados',()=>{
 for(const platform of ['linux','win32','darwin']){
  assert.equal(shortcuts.defaults(platform).openLearning,'Mod+Shift+l');
  assert.equal(shortcuts.ACTIONS.find(a=>a.id==='openLearning').group,'navigation');
  assert.equal(shortcuts.normalize({openLearning:'Mod+Alt+l'},{strict:true,platform}).openLearning,'Mod+Alt+l');
  const old=shortcuts.normalize({find:'Mod+Shift+l'},{platform});
  assert.equal(old.find,'Mod+Shift+l');assert.equal(old.openLearning,'');
 }
});
