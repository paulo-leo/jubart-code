'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),identity=require('../src/core/identity.cjs'),{Engine}=require('../src/core/engine.cjs'),{Store}=require('../src/core/store.cjs'),projects=require('../src/core/projects.cjs'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
test('identity questions identify Jubart Code first and accurately distinguish selected provider',()=>{
 for(const q of ['quem é vc?','o que é você?','Como foi projetado?','Quem te criou?','Qual o seu nome?','O que é o Jubart Code?','Who are you?','¿Quién eres?'])assert.equal(identity.identityIntent(q),true,q);
 for(const q of ['Quem é o cliente?','O que é este projeto?','Quem é você? Crie uma aplicação.','Como foi projetado o banco de dados?'])assert.equal(identity.identityIntent(q),false,q);
 assert.match(identity.answer({kind:'codex-native'},'pt-BR'),/^Sou o \*\*Jubart Code\*\*/);
 assert.match(identity.answer({kind:'codex-native'},'pt-BR'),/Codex \(OpenAI\)/);
 assert.match(identity.answer({kind:'claude-native',model:'sonnet'},'pt-BR'),/Claude Code \(Anthropic\) · sonnet/);
 assert.match(identity.answer({kind:'openai',name:'Ollama',model:'qwen'},'en-US'),/Ollama · qwen/);
 assert.match(identity.answer({kind:'claude-native'},'es'),/^Soy \*\*Jubart Code\*\*/);
});
test('identity is answered locally without inspecting the project or calling any model',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-identity-'));let engine;
 try{const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'Identity fixture');store.data.projects.push(p);
  const t={id:'identity-thread',projectId:p.id,title:'Nova conversa',messages:[],context:[{id:'bad',kind:'file',path:'.env'}]};store.data.threads.push(t);
  store.data.providers.push({id:'a',kind:'codex-native',name:'Codex',model:''},{id:'b',kind:'claude-native',name:'Claude Code',model:''});
  let calls=0;engine=new Engine({store,run:async()=>{calls++;throw Error('provider should not be called');}});
  const {runId}=await engine.send({threadId:t.id,prompt:'Quem é vc?',pipeline:[{role:'plan',providerId:'a'},{role:'review',providerId:'b'}]});
  for(let n=0;n<150&&store.data.runs.find(r=>r.id===runId)?.state!=='complete';n++)await new Promise(r=>setTimeout(r,10));
  assert.equal(store.data.runs.find(r=>r.id===runId).state,'complete');assert.equal(calls,0);assert.equal(t.messages.length,2);const m=t.messages.at(-1);assert.equal(m.localIdentity,true);assert.match(m.text,/Sou o \*\*Jubart Code/);assert.match(m.text,/Codex \(OpenAI\)/);assert.equal(m.actions.length,0);assert.deepEqual(t.messages[0].context,[]);
 }finally{engine?.dispose();await fs.rm(dir,{recursive:true,force:true});}
});
