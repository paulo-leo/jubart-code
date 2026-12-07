'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const memory=require('../src/core/context-memory.cjs'),{Engine}=require('../src/core/engine.cjs'),{Store}=require('../src/core/store.cjs'),projects=require('../src/core/projects.cjs');
function transcript(){const messages=[{id:'goal',role:'user',text:'Crie uma aplicação. Não altere o banco de produção.'},{id:'decision',role:'assistant',text:'Decisão: usar PostgreSQL e preservar o arquivo src/config.ts.'}];for(let i=0;i<16;i++)messages.push({id:'m'+i,role:i%2?'assistant':'user',text:i%2?'Relatório '+i+'\n'+('log de execução repetido\n'.repeat(350)):'Verifique a etapa '+i,...(i%2?{actions:[{kind:'build',state:'error',output:'build failed: missing fixture.css\n'+'linha de saída\n'.repeat(500)}],proposals:[{path:'src/app.jsx',state:'applied'}]}:{})});return messages;}
test('balanced/economy compact older history, recover relevant decisions and preserve original messages',()=>{const t={messages:transcript()},before=JSON.stringify(t);const original=memory.plan(t,'PostgreSQL configuração','original'),compact=memory.plan(t,'PostgreSQL configuração','economy');assert.equal(original.history.length,12);assert.equal(compact.history.length,4);assert.match(compact.summary,/Não altere o banco de produção/);assert.match(compact.summary,/PostgreSQL/);assert.ok(compact.sources.includes('goal'));assert.ok(compact.record.metrics.estimatedAfter<compact.record.metrics.estimatedBefore);assert.equal(JSON.stringify(t),before);assert.ok(compact.history.some(x=>x.content.includes('src/app.jsx')));});
test('short balanced conversations preserve exact existing history and estimates; current prompt is not modified',()=>{const t={messages:[{id:'user',role:'user',text:'Escreva uma resposta completa.'},{id:'assistant',role:'assistant',text:'Resposta específica.'}]};const p=memory.plan(t,'nova pergunta','balanced');assert.deepEqual(p.history,[{role:'user',content:t.messages[0].text},{role:'assistant',content:t.messages[1].text}]);assert.equal(p.summary,'');assert.equal(p.record.metrics.savedPercent,0);});
test('AI curator supplement is bound to archive fingerprint and can survive incremental history growth',()=>{const t={messages:transcript()},p=memory.plan(t,'','balanced');t.contextMemory={...p.record,aiSummary:{text:'Decisões antigas preservadas.',digest:p.digest,archiveCount:p.archived.length,provider:'fixture'}};assert.match(memory.plan(t,'','balanced').summary,/Resumo IA/);t.messages.push({id:'next',role:'user',text:'Pergunta seguinte'});assert.match(memory.plan(t,'','balanced').summary,/Resumo IA/);t.messages[0].text='Mudança de decisão';assert.doesNotMatch(memory.plan(t,'','balanced').summary,/Resumo IA/);assert.throws(()=>memory.validateAISummary('password: private-fixture'));});
test('history and receipts are redacted in compact excerpts; original artifacts remain in history',()=>{const t={messages:transcript()};t.messages[0].text+=' access_token: secret-fixture';const p=memory.plan(t,'token erro','economy');assert.doesNotMatch(p.summary,/secret-fixture/);assert.match(t.messages[0].text,/secret-fixture/);const input=memory.summaryInput(t,'economy');assert.ok(input.count<=input.total);assert.doesNotMatch(input.text,/secret-fixture/);});
test('engine sends compact memory with unchanged prompt and explicitly fixed original message, no extra AI call',async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-memory-test-'));try{const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'fixture');store.data.projects.push(p);store.data.providers.push({id:'p',name:'fixture',kind:'openai',model:'fixture'});const msgs=transcript(),thread={id:'t',projectId:p.id,title:'Fixture',memoryMode:'economy',messages:msgs,context:[{kind:'memory',messageId:'goal',name:'Memória · goal'}]};store.data.threads.push(thread);let calls=0,sent;const engine=new Engine({store,run:async(_p,_key,ms)=>{calls++;sent=ms;return 'Resposta final.';}});const question='Qual era a decisão sobre PostgreSQL?';const {runId}=await engine.send({threadId:'t',prompt:question,providerId:'p'});for(let i=0;i<100&&store.data.runs.find(x=>x.id===runId).state!=='complete';i++)await new Promise(r=>setTimeout(r,20));assert.equal(calls,1);assert.match(sent.at(-1).content,/Memória compactada/);assert.ok(sent.at(-1).content.includes(question));assert.match(sent.at(-1).content,/Não altere o banco de produção/);assert.equal(thread.contextMemory.mode,'economy');assert.equal(thread.messages[0].id,'goal');assert.ok(thread.contextMemory.metrics.savedPercent>0);engine.dispose();}finally{await fs.rm(dir,{recursive:true,force:true});}});

test('manual compaction records an anchor, preserves messages, and survives the next request',()=>{
 const t={messages:transcript(),memoryMode:'original'},history=JSON.stringify(t.messages),r=memory.compact(t);
 assert.equal(r.mode,'economy');assert.equal(r.manualCompaction.throughMessageId,t.messages.at(-1).id);assert.ok(r.manualCompaction.savedPercent>0);
 assert.equal(JSON.stringify(t.messages),history);t.memoryMode=r.mode;t.contextMemory=r;
 t.messages.push({id:'next',role:'user',text:'Continue a implementação.'});const p=memory.plan(t,'Continue a implementação.','economy');
 assert.deepEqual(p.record.manualCompaction,r.manualCompaction);assert.match(p.summary,/Não altere o banco de produção/);
 assert.equal(memory.plan(t,'','original').record.manualCompaction,undefined);
 assert.equal(memory.plan({...t,messages:t.messages.filter(m=>m.id!==r.manualCompaction.throughMessageId)},'','economy').record.manualCompaction,undefined);
 assert.throws(()=>memory.compact({messages:[]}),/mensagens/);
});

test('local handoff recovers the visual goal, latest reference and verified receipts after repeated compactions',()=>{
 const c=require('../src/core/conversation-continuity.cjs'),t={messages:[
  {id:'goal',role:'user',text:'Reformule a landing page, preserve nossa logo e não altere o backend.'},
  {id:'a',role:'assistant',text:'Visual gravado.',proposals:[{path:'src/Brand.css',state:'applied',hash:'fixture'}],projectWork:{checks:[{path:'src/Brand.css',state:'complete',hash:'fixture'}]}},
  {id:'reference',role:'user',text:'quero parecido com este site: https://example.test/',context:[{kind:'capture',name:'Referência de layout',captureId:'fixture'}]},
  {id:'failure',role:'assistant',text:'Não foi possível concluir.',error:true,actions:[{kind:'read_file',state:'error',path:'src/Brand.css',output:'Arquivo não encontrado'}]},
 ]};
 for(let i=0;i<12;i++)t.messages.push({id:'status-'+i,role:'user',text:'fez?'},{id:'status-answer-'+i,role:'assistant',text:'Ainda pendente.',localExecutionStatus:true});
 const next='na verdade, quero igual a essa: https://example.org/',continued=c.resolve(t,next);
 assert.equal(continued.contextualRefinement,true);assert.equal(continued.visualRefinement,false);assert.equal(continued.rootGoalId,'goal');assert.equal(continued.goalId,'reference');assert.equal(continued.active,false);
 t.contextMemory=memory.compact(t);const p=memory.plan(t,next,'economy',{continuation:continued}),checkpoint=p.record.checkpoint;
 assert.match(checkpoint.goal.text,/não altere o backend/);assert.match(checkpoint.goal.latest.text,/example.test/);assert.equal(checkpoint.goal.referenceChanged,true);
 assert.ok(checkpoint.references.some(r=>r.name==='Referência de layout'));assert.ok(checkpoint.receipts.some(r=>r.id==='failure'&&r.error));assert.ok(checkpoint.receipts.some(r=>r.files.some(file=>file.path==='src/Brand.css'&&file.verified)));
 assert.ok(JSON.stringify(checkpoint).length<10000);assert.equal(p.history.length,4);
 t.messages.push({id:'new-ref',role:'user',text:next},{id:'new-fail',role:'assistant',text:'Ainda não aplicada.',error:true});
 const retry=c.resolve(t,'então faça');assert.equal(retry.active,true);assert.match(retry.intent,/example.org/);assert.doesNotMatch(retry.intent,/example.test/);assert.equal(require('../src/core/auto-local.cjs').webEditIntent(retry.intent),false);t.messages[0].text='Reformule a landing page, preserve a logo e o backend.';const permitted=c.resolve(t,'então faça');assert.equal(permitted.active,true);assert.equal(require('../src/core/auto-local.cjs').webEditIntent(permitted.intent),true);assert.match(permitted.intent,/example.org/);
 t.messages.push({role:'user',text:'Explique o banco de dados.'});
 assert.equal(c.resolve(t,'quero igual a essa: https://example.net/').contextualRefinement,false);
});
test('checkpoint never crosses conversations or carries protected attachment metadata',()=>{
 const t={messages:[{id:'goal',role:'user',text:'Crie uma interface',context:[{kind:'access-reference',name:'private-fixture'},{kind:'file',name:'src/App.jsx'},{kind:'file',name:'password: hidden-fixture'}]}]};
 for(let i=0;i<15;i++)t.messages.push({role:'assistant',text:'Relatório '+i});
 const p=memory.plan(t,'e essa interface?','economy'),saved=JSON.stringify(p.record.checkpoint);
 assert.doesNotMatch(saved,/private-fixture|hidden-fixture/);assert.match(saved,/src\/App.jsx/);
 const another=memory.plan({messages:[{role:'user',text:'Outro projeto'}],contextMemory:p.record},'Olá','balanced');
 assert.equal(another.checkpoint,null);assert.doesNotMatch(JSON.stringify(another.history),/src\/App.jsx/);
});
test('engine passes the same compacted visual goal to a replacement provider without replaying prior proposals',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-continuity-provider-'));try{
  const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'fixture');store.data.projects.push(p);
  for(const id of ['p1','p2'])store.data.providers.push({id,name:id,kind:'openai',model:'fixture'});
  const thread={id:'t',projectId:p.id,title:'Fixture',memoryMode:'economy',messages:[{id:'goal',role:'user',text:'Melhore o visual da landing page, preserve a identidade e não altere o backend.'},{id:'done',role:'assistant',text:'Visual anterior concluído.',proposals:[{path:'src/Brand.css',state:'applied'}]}],context:[]};
  for(let i=0;i<10;i++)thread.messages.push({id:'q'+i,role:'user',text:'fez?'},{id:'a'+i,role:'assistant',text:'Sim.',localExecutionStatus:true});
  store.data.threads.push(thread);await store.save();let calls=0,sent,used;
  const engine=new Engine({store,run:async(provider,_key,ms)=>{calls++;used=provider.id;sent=ms;return 'Resposta de teste, sem alteração.';}});
  try{const {runId}=await engine.send({threadId:'t',prompt:'quero parecido com este site: https://example.test/',providerId:'p2'});
   for(let i=0;i<150&&['queued','running'].includes(store.data.runs.find(x=>x.id===runId).state);i++)await new Promise(r=>setTimeout(r,20));
   assert.equal(used,'p2');assert.ok(calls>=1);assert.match(sent.at(-1).content,/Continuidade da conversa/);assert.match(sent.at(-1).content,/não altere o backend/);assert.match(sent.at(-1).content,/example.test/);
   assert.ok(thread.contextMemory.checkpoint.goal);assert.ok(thread.contextMemory.automaticCompaction);assert.equal(thread.messages[1].proposals[0].state,'applied');
  }finally{engine.dispose();}
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('new reference retains a previous website creation goal as context, not expanded authorization',()=>{const c=require('../src/core/conversation-continuity.cjs').resolve({messages:[{id:'creation',role:'user',text:'Crie uma landing page em React e mantenha a logo.'},{role:'assistant',text:'Projeto criado.'}]},'quero igual a essa: https://example.test/');assert.equal(c.contextualRefinement,true);assert.equal(c.rootGoalId,'creation');assert.equal(c.visualRefinement,false);});

test('compaction timeline preserves earlier markers after another compaction and drops deleted anchors',()=>{
 const t={messages:transcript()};const first=memory.compact(t);t.contextMemory=first;t.memoryMode='economy';
 t.messages.push({id:'new-marker',role:'user',text:'Continue de onde parou.'});
 const second=memory.compact(t);assert.deepEqual(second.compactions.map(m=>m.throughMessageId),[first.manualCompaction.throughMessageId,'new-marker']);
 t.contextMemory=second;t.messages=t.messages.filter(m=>m.id!==first.manualCompaction.throughMessageId);
 assert.deepEqual(memory.plan(t,'','economy').record.compactions.map(m=>m.throughMessageId),['new-marker']);
});
