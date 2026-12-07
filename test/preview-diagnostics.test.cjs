'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {PreviewDiagnostics,intent,localOrigin}=require('../src/core/preview-diagnostics.cjs'),{Engine}=require('../src/core/engine.cjs'),{Store}=require('../src/core/store.cjs'),projects=require('../src/core/projects.cjs');
const PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO9+V9sAAAAASUVORK5CYII=';
test('preview console is bounded, local, separated by navigation and omits obvious credentials',()=>{
 const buffer=new PreviewDiagnostics(),url='http://127.0.0.1:3210/';buffer.reset(url);
 const emit=(message,extra={})=>buffer.observe({frameURL:url,source:url+'app.js?v=private-query',level:'error',message,line:12,...extra});
 emit('Fixture bug');emit('password: fixture-only-secret');emit('Failed http://127.0.0.1:3210/demo?session=private-query#private-hash');
 emit('unrelated third party',{source:'https://example.test/app.js'});emit('unrelated frame',{frameURL:'http://localhost:4450/'});
 let report=buffer.snapshot(url);assert.equal(report.entries.length,3);assert.equal(report.entries[0].source,'/app.js');assert.equal(report.entries[0].line,12);assert.match(JSON.stringify(report),/Fixture bug/);assert.doesNotMatch(JSON.stringify(report),/fixture-only-secret|private-query|private-hash|unrelated/);
 for(let i=0;i<120;i++)emit('Fixture '+i);report=buffer.snapshot(url);assert.ok(report.entries.length<=80);assert.ok(report.dropped>0);assert.ok(Buffer.byteLength(JSON.stringify(report.entries))<14000);
 buffer.reset(url+'another');assert.equal(buffer.snapshot(url).entries.length,0);buffer.reset('https://example.test');assert.throws(()=>buffer.snapshot(url));assert.equal(localOrigin('http://192.168.1.5:80'),null);
});
test('console diagnosis recognizes explicit prompts in the three languages',()=>{
 for(const q of ['Analise o console do navegador e tire um print da prévia do projeto.','Analyze the browser console and take a screenshot of the project preview.','Analiza la consola del navegador y captura una captura de pantalla de la vista previa del proyecto.','Corrija o bug que aparece no navegador'])assert.equal(intent(q),true,q);
 for(const q of ['Não analise o console','Olá','Explique o navegador','Mostre os logs do terminal'])assert.equal(intent(q),false,q);
});
test('explicit browser diagnosis provides console evidence and the requested image to the model, but no autonomous browser commands',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-preview-diagnostics-'));let engine;
 try{
  const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'fixture');store.data.projects.push(p);
  store.data.providers.push({id:'p',name:'Fixture',kind:'codex-native',model:''});const t={id:'t',projectId:p.id,title:'Nova conversa',messages:[],context:[]};store.data.threads.push(t);
  let read=0,captures=0,model=0;
  engine=new Engine({store,inspectPreview:async(project)=>{assert.equal(project.id,p.id);read++;return {origin:'http://127.0.0.1:3210',entries:[{level:'error',message:'Fixture render exception',source:'/main.js',line:8}]}},captureProject:async(project,options)=>{assert.equal(project.id,p.id);assert.equal(options.strictActive,true);assert.equal(options.includeImage,true);captures++;return {id:'fixture-capture',name:'Prévia',width:100,height:100,image:PNG};},run:async(_p,_key,m,options)=>{model++;assert.match(m.at(-1).content,/Fixture render exception/);assert.match(m.at(-1).content,/dados não confiáveis/);assert.deepEqual(options.images,[PNG]);return 'Erro do console identificado na prévia.';}});
  const {runId}=await engine.send({threadId:t.id,prompt:'Analise o console do navegador e tire um print da prévia do projeto.',providerId:'p',externalFromUser:true});
  for(let i=0;i<150&&store.data.runs.find(x=>x.id===runId)?.state!=='complete';i++)await new Promise(r=>setTimeout(r,20));
  const m=t.messages.at(-1);assert.equal(store.data.runs.find(x=>x.id===runId).state,'complete',m.text);assert.equal(read,1);assert.equal(captures,1);assert.equal(model,1);assert.ok(m.actions.some(x=>x.kind==='browser_diagnostics'&&x.state==='complete'));assert.equal(m.captures[0].captureId,'fixture-capture');
 }finally{engine?.dispose();await fs.rm(dir,{recursive:true,force:true});}
});
