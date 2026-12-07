'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),docs=require('../src/core/documentation.cjs'),{Engine}=require('../src/core/engine.cjs'),{Store}=require('../src/core/store.cjs'),projects=require('../src/core/projects.cjs'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
test('offline documentation catalog has all guides and allows only catalog IDs',async()=>{
 const catalog=await docs.catalog();assert.equal(catalog.length,14);assert.ok(catalog.every(d=>d.body.startsWith('# ')&&d.body.length>200));await assert.rejects(docs.read('../../.env'),/não encontrado/);
 const refs=await docs.autoContext('Como enviar um arquivo multipart no Jubart Code?');assert.ok(refs.some(r=>r.documentationId==='api'&&r.text.includes('multipart/form-data')));assert.ok(refs.length<=3);
 assert.deepEqual(await docs.autoContext('Implemente um formulário de upload para meu ERP'),[]);
 assert.ok((await docs.autoContext('Como usar o Super Agente?')).some(r=>r.documentationId==='agents'));
});
test('Engine supplies official docs for product questions and explicit attachments without reading arbitrary paths',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-docs-test-'));let engine;try{
  const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'fixture');store.data.projects.push(p);store.data.providers.push({id:'p',name:'Fixture',kind:'openai',model:'fixture'});const t={id:'thread',projectId:p.id,title:'Nova conversa',context:[{id:'doc',kind:'documentation',docId:'chat',name:'Guia',text:'FORGED'}],messages:[]};store.data.threads.push(t);
  let called=false;engine=new Engine({store,run:async(_p,_k,ms)=>{called=true;assert.match(ms.at(-1).content,/Guia oficial Jubart Code · Laboratório de APIs/);assert.match(ms.at(-1).content,/Guia oficial Jubart Code · Conversas/);assert.doesNotMatch(ms.at(-1).content,/FORGED/);return 'Use a aba Corpo.';}});
  const {runId}=await engine.send({threadId:t.id,prompt:'Como enviar JSON no laboratório de APIs do Jubart Code?',providerId:'p'});for(let n=0;n<150&&store.data.runs.find(r=>r.id===runId)?.state!=='complete';n++)await new Promise(r=>setTimeout(r,10));assert.ok(called);assert.equal(store.data.runs.find(r=>r.id===runId).state,'complete');
 }finally{engine?.dispose();await fs.rm(dir,{recursive:true,force:true});}
});
