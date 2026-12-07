'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const cap=require('../src/core/project-capture.cjs'),refs=require('../src/core/external-references.cjs'),policy=require('../src/core/agent-policy.cjs'),{Engine}=require('../src/core/engine.cjs'),{Store}=require('../src/core/store.cjs'),projects=require('../src/core/projects.cjs'),{nativeChat,nativeArgs}=require('../src/core/plugins/native-chat.cjs');
const PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO9+V9sAAAAASUVORK5CYII=';
test('capture intent limits automation to explicit local preview, and recalls only an unambiguous user asset',()=>{
 assert.deepEqual(cap.intent('Tire um print da página'),{when:'before',analyze:false,only:true});
 assert.equal(cap.intent('Melhore o layout e tire um print').when,'after');
 assert.equal(cap.intent('Analise a captura do projeto').analyze,true);
 assert.equal(cap.intent('Tire print do meu pc'),null);assert.equal(cap.intent('Não tire print'),null);
 const t={messages:[{role:'user',text:'A logo está em /tmp/brand.svg'},{role:'assistant',text:'Outra em /tmp/other.svg'}]};
 if(process.platform!=='win32'){assert.deepEqual(refs.recallAsset('Use a logo no site',t),[{source:'/tmp/brand.svg',copy:true}]);t.messages.push({role:'user',text:'Outra logo /tmp/two.svg'});assert.deepEqual(refs.recallAsset('Use a logo',t),[]);}
});
test('explicit capture-only request records a local receipt without calling a model; analysis supplies the PNG to Codex',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-capture-agent-'));let engine;
 try{const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'fixture');store.data.projects.push(p);store.data.providers.push({id:'p',name:'Fixture',kind:'codex-native',model:''});store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});const t={id:'t',projectId:p.id,title:'Nova conversa',messages:[],context:[]};store.data.threads.push(t);
 let captures=0,calls=0;engine=new Engine({store,captureProject:async(_p,{includeImage})=>({id:'cap-'+(++captures),name:'Prévia fixture',width:1280,height:800,...(includeImage?{image:PNG}:{})}),run:async(_p,_k,_ms,options)=>{calls++;assert.deepEqual(options.images,[PNG]);return 'Imagem analisada.';}});
 const finish=async prompt=>{const {runId}=await engine.send({threadId:'t',prompt,providerId:'p',externalFromUser:true});for(let i=0;i<200&&store.data.runs.find(r=>r.id===runId)?.state!=='complete';i++)await new Promise(r=>setTimeout(r,10));assert.equal(store.data.runs.find(r=>r.id===runId).state,'complete');return t.messages.at(-1);};
 const first=await finish('Tire um print da página');assert.equal(calls,0);assert.equal(first.captures[0].captureId,'cap-1');
 const second=await finish('Capture e analise o print da página');assert.equal(calls,1);assert.equal(second.captures[0].captureId,'cap-2');assert.equal(second.actions.find(a=>a.kind==='capture_preview').state,'complete');
 }finally{engine?.dispose();await fs.rm(dir,{recursive:true,force:true});}
});
test('native Codex receives an isolated temporary PNG via its image flag, without changing sandbox controls',{skip:process.platform==='win32'},async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-native-image-'));
 try{const executable=path.join(dir,'codex-fixture');await fs.writeFile(executable,'#!/usr/bin/env node\nconst fs=require("fs");const arg=process.argv.find(x=>x.startsWith("--image="));if(!arg||!process.argv.includes("read-only")||!fs.readFileSync(arg.slice(8)).subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))process.exit(2);process.stdin.resume();process.stdin.on("end",()=>console.log(JSON.stringify({type:"item.completed",item:{type:"agent_message",text:"Imagem recebida"}})));\n',{mode:0o700});
  const result=await nativeChat({kind:'codex-native'},[{role:'user',content:'Analise a imagem'}],{resolve:async()=>executable,images:[PNG]});assert.equal(result,'Imagem recebida');assert.ok(nativeArgs({kind:'codex-native'},'/tmp/fixture',['/tmp/fixture/ref.png']).includes('--image=/tmp/fixture/ref.png'));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('native Claude receives real PNG image blocks through stream-json stdin while retaining isolation',{skip:process.platform==='win32'},async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-claude-image-'));
 try{
  const executable=path.join(dir,'claude-fixture');
  await fs.writeFile(executable,'#!'+process.execPath+'\n'+
   'let input="";process.stdin.setEncoding("utf8");process.stdin.on("data",s=>input+=s);process.stdin.on("end",()=>{const a=process.argv.slice(2),v=JSON.parse(input),blocks=v.message.content;if(a[a.indexOf("--input-format")+1]!=="stream-json"||!a.includes("--restricted")||!a.includes("--no-session-persistence")||!a.includes("--strict-mcp-config")||a[a.indexOf("--tools")+1]!==""||v.type!=="user"||v.message.role!=="user"||v.parent_tool_use_id!==null||blocks.length!==3||!blocks[0].text.includes("Analise as imagens")||blocks.slice(1).some(b=>b.type!=="image"||b.source.type!=="base64"||b.source.media_type!=="image/png"||b.source.data!=='+JSON.stringify(PNG)+')||a.some(x=>x.includes("iVBORw0"))||require("fs").readdirSync(process.cwd()).length)process.exit(2);console.log(JSON.stringify({type:"stream_event",event:{type:"content_block_delta",delta:{text:"Analisando"}}}));console.log(JSON.stringify({type:"result",subtype:"success",result:"Imagens recebidas"}));});\n',{mode:0o700});
  const result=await nativeChat({kind:'claude-native'},[{role:'system',content:'Contexto de teste'},{role:'user',content:'Analise as imagens'}],{resolve:async()=>executable,images:[PNG,PNG]});
  assert.equal(result,'Imagens recebidas');
  assert.equal(nativeArgs({kind:'claude-native'},'/tmp/fixture',[]).includes('--input-format'),false);
  await assert.rejects(()=>nativeChat({kind:'claude-native'},[{role:'user',content:'teste'}],{resolve:async()=>executable,images:['AAAA']}),/PNG inválida/);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('attached image reaches selected native Codex and Claude Code in the same agent pipeline',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-native-image-pipeline-'));let engine;
 try{
  const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'fixture');store.data.projects.push(p);
  const {randomUUID}=require('node:crypto'),captureId=randomUUID(),captured={id:captureId,name:'Figura fixture'};
  await fs.mkdir(path.join(store.dir,'captures'),{recursive:true});await fs.writeFile(path.join(store.dir,'captures',captureId+'.png'),Buffer.from(PNG,'base64'));store.data.captures.push(captured);
  const kinds=['codex-native','claude-native'];for(const kind of kinds)store.data.providers.push({id:kind,name:kind,kind,model:''});
  const t={id:'thread',projectId:p.id,title:'Nova conversa',messages:[],context:[{id:'ref',kind:'capture',name:captured.name,captureId}]};store.data.threads.push(t);
  assert.ok(kinds.every(kind=>cap.supportsImage({kind})));assert.equal(cap.supportsImage({kind:'unknown-native'}),false);
  const used=[];engine=new Engine({store,run:async(p,_key,ms,options)=>{assert.deepEqual(options.images,[PNG]);assert.match(ms.at(-1).content,/Figura fixture/);used.push(p.kind);return 'Imagem analisada.';}});
  const {runId}=await engine.send({threadId:t.id,prompt:'Analise a figura',pipeline:kinds.map(providerId=>({providerId,role:'chat'})),pipelineMode:'sequential'});for(let i=0;i<200&&store.data.runs.find(r=>r.id===runId)?.state!=='complete';i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(store.data.runs.find(r=>r.id===runId).state,'complete');assert.deepEqual(used,kinds);
 }finally{engine?.dispose();await fs.rm(dir,{recursive:true,force:true});}
});
