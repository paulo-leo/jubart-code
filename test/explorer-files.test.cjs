'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{pathToFileURL}=require('node:url');
const projects=require('../src/core/projects.cjs'),files=require('../src/core/explorer-files.cjs');
test('explorador cria, copia, renomeia e exclui arquivos autorizados sem sobrescrever',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-explorer-'));try{const p=await projects.selectProject(root,'Test');
 await files.mkdir(p,'','src');await files.mkdir(p,'','copy');const first=await files.create(p,'src','sample.js','export const x = 1;');
 await assert.rejects(files.create(p,'src','sample.js','other'));
 await files.copy(p,p,'src/sample.js','copy');assert.equal(await fs.readFile(path.join(root,'copy/sample.js'),'utf8'),'export const x = 1;');
 await assert.rejects(files.copy(p,p,'src/sample.js','copy'));
 await assert.rejects(files.rename(p,'src/sample.js','renamed.js','stale'));
 const renamed=await files.rename(p,'src/sample.js','renamed.js',first.hash);assert.equal(renamed.path,'src/renamed.js');await assert.rejects(fs.stat(path.join(root,'src/sample.js')));
 await assert.rejects(files.remove(p,renamed.path,'stale',f=>fs.unlink(f)));
 await files.remove(p,renamed.path,renamed.hash,f=>fs.unlink(f));await assert.rejects(fs.stat(path.join(root,'src/renamed.js')));
 await assert.rejects(files.create(p,'','../outside.js'));await assert.rejects(files.create(p,'','secret.env'));await assert.rejects(files.create(p,'','example.js','password="secret123"'));
 await fs.symlink(path.join(root,'src'),path.join(root,'linked'));await assert.rejects(files.create(p,'linked','unsafe.js'));
 await files.create(p,'','jubart.json','{}');await assert.rejects(files.prepareDelete(p,'jubart.json'));
 const imported=await files.importSelected(p,'copy',[path.join(root,'jubart.json'),path.join(root,'copy/sample.js')]);assert.ok(imported[0].ok);assert.equal(imported[1].ok,false);
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
test('lista de arquivos da área de transferência usa somente formatos de arquivos explícitos',()=>{
 const target=path.join(os.tmpdir(),'sample file.js'),url=pathToFileURL(target).href;
 const clip={availableFormats:()=>['text/uri-list','text/plain'],readBuffer:()=>Buffer.from(url+'\nhttps://example.org/not-a-file\n')};
 assert.deepEqual(files.clipboardPaths(clip,'linux'),[target]);
 assert.deepEqual(files.clipboardPaths({...clip,availableFormats:()=>['text/plain']},'linux'),[]);
});
test('movimenta arquivos e árvores de diretórios dentro do projeto sem sobrescrever',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-explorer-move-'));try{
 const p=await projects.selectProject(root,'Move');await files.mkdir(p,'','src');await files.mkdir(p,'','out');await files.mkdir(p,'src','nested');
 const f=await files.create(p,'src/nested','sample.js','export const value = 42;');
 await assert.rejects(files.move(p,'src','src/nested','folder'));
 await assert.rejects(files.move(p,'src/nested/sample.js','out','file','stale'));
 await files.create(p,'out','sample.js','already present');await assert.rejects(files.move(p,'src/nested/sample.js','out','file',f.hash));
 assert.equal(await fs.readFile(path.join(root,'out/sample.js'),'utf8'),'already present');
 await files.mkdir(p,'','archive');const moved=await files.move(p,'src/nested/sample.js','archive','file',f.hash);assert.equal(moved.path,'archive/sample.js');
 await assert.rejects(fs.stat(path.join(root,'src/nested/sample.js')));
 await files.create(p,'src/nested','new.py','print("fixture")');await files.mkdir(p,'out','src');await assert.rejects(files.move(p,'src','out','folder'));await fs.rmdir(path.join(root,'out/src'));
 const folder=await files.move(p,'src','out','folder');assert.equal(folder.path,'out/src');assert.equal(await fs.readFile(path.join(root,'out/src/nested/new.py'),'utf8'),'print("fixture")');
 await assert.rejects(fs.stat(path.join(root,'src')));
 await fs.symlink(path.join(root,'archive'),path.join(root,'linked'));await assert.rejects(files.move(p,'archive/sample.js','linked','file'));
 await assert.rejects(files.move(p,'out/src','../','folder'));
 await files.create(p,'','jubart.json','{}');await assert.rejects(files.move(p,'jubart.json','out','file'));
 }finally{await fs.rm(root,{recursive:true,force:true});}
});
