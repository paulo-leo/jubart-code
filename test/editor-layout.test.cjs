'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{EditorLayout}=require('../src/renderer/editor/editor-layout.js');
const session=(path,dirty=false)=>({path,dirty,text:'fixture:'+path});
test('Abas mantêm documentos independentes e não abrem duplicatas',()=>{
 const l=new EditorLayout(),a=session('a.js',true),b=session('b.js');l.add(a);l.add(b);assert.equal(l.all().length,2);assert.equal(l.current(),b);assert.equal(l.add(session('a.js')),a);assert.equal(l.current(),a);assert.equal(l.current().dirty,true);assert.equal(l.current().text,'fixture:a.js');
 assert.equal(l.close('a.js'),a);assert.equal(l.current(),b);assert.equal(l.all().length,1);
});
test('Painéis dividem nos dois eixos, movem abas sem duplicar e unificam sem perder alterações',()=>{
 const l=new EditorLayout(),a=session('a.js',true),b=session('b.js'),c=session('c.js',true);l.add(a);l.add(b);const first=l.activeId;const second=l.split(first,'row');assert.equal(l.root.axis,'row');assert.equal(l.current(second),b);assert.equal(l.current(l.group(first)),a);
 l.add(c);const third=l.split(second.id,'column');assert.equal(l.groups().length,3);assert.equal(l.root.second.axis,'column');assert.equal(l.current(third),c);
 assert.ok(l.move('a.js',third.id,'c.js'));assert.deepEqual(third.tabs.map(x=>x.path),['a.js','c.js']);assert.equal(l.current(),a);assert.equal(l.find('a.js').session,a);assert.equal(l.all().length,3);
 l.merge(third.id);assert.equal(l.groups().length,2);assert.equal(l.find('a.js').session,a);assert.equal(l.find('c.js').session,c);assert.equal(l.all().filter(t=>t.dirty).length,2);
});
test('Divisão com apenas um arquivo cria painel vazio e limita quantidade',()=>{
 const l=new EditorLayout(),a=session('a.js');l.add(a);const first=l.activeId,two=l.split();assert.equal(l.group().id,two.id);assert.equal(l.current(),null);assert.equal(l.current(l.group(first)),a);
 assert.ok(l.split());assert.ok(l.split());assert.equal(l.split(),null);assert.equal(l.groups().length,4);for(const g of [...l.groups()].slice(1))l.merge(g.id);assert.equal(l.groups().length,1);assert.equal(l.current(),a);
});

test('Editor mostra o caminho completo no sistema de arquivos do projeto',()=>{
 const {editorAbsolutePath}=require('../src/renderer/editor/editor-layout.js');
 assert.equal(editorAbsolutePath({directory:'/home/user/work'},'src/main.js','linux'),'/home/user/work/src/main.js');
 assert.equal(editorAbsolutePath({directory:'/Users/user/work/'},'src/main.js','darwin'),'/Users/user/work/src/main.js');
 assert.equal(editorAbsolutePath({directory:'C:\\Users\\user\\work\\'},'src/main.js','win32'),'C:\\Users\\user\\work\\src\\main.js');
 assert.equal(editorAbsolutePath({directory:'\\\\server\\share'},'src/main.js','win32'),'\\\\server\\share\\src\\main.js');
 assert.equal(editorAbsolutePath({directory:'/var/www/app',location:'ssh'},'src/main.js','win32'),'/var/www/app/src/main.js');
 assert.equal(editorAbsolutePath({directory:'/'},'README.md','linux'),'/README.md');
});
