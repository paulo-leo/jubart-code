'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {ROLES,ROLE_IDS,CATALOG,route}=require('../src/core/specialists.cjs'),studio=require('../src/core/studio.cjs'),policy=require('../src/core/agent-policy.cjs'),{Engine}=require('../src/core/engine.cjs'),{Store}=require('../src/core/store.cjs'),projects=require('../src/core/projects.cjs');
test('catalog covers complete lifecycle and uses the same roles for teams and templates',()=>{
 assert.equal(CATALOG.length,ROLE_IDS.length);assert.ok(CATALOG.length>=25);assert.deepEqual(studio.ROLE_IDS,ROLE_IDS);assert.equal(new Set(CATALOG.map(r=>r.group)).size,6);
 for(const row of CATALOG){assert.ok(ROLES[row.id].instruction);assert.ok(row.description&&row.animal);assert.equal(row.instruction,undefined);}
 for(const t of studio.TEMPLATES)assert.deepEqual(studio.template(t).roles,t.roles);
});
test('triage routes domain-specific natural language without model calls',()=>{
 const cases=[['Planeje implantação com rollback','deployment'],['Crie uma pipeline ETL de carga de dados','etl'],['Otimize uma consulta SQL','database'],['Planeje campanha de marketing','marketing'],['Revise a segurança e prepare pentest defensivo','security'],['Crie uma aplicação Android','mobile'],['Corrija este bug','bug'],['Executar testes PHPUnit','test'],['Melhore a interface','design'],['Revise Docker Compose','devops'],['Investigue logs e incidentes','sre'],['Analise requisitos da entrevista','product'],['Melhore SEO','seo'],['Oi','chat']];
 for(const [question,expected] of cases){const result=route(question);assert.equal(result.primary,expected,question);assert.equal(policy.specialist(question),expected);assert.ok(result.collaborators.length<=2);assert.ok(result.collaborators.every(id=>ROLE_IDS.includes(id)&&id!==expected));}
});
test('engine records automatic triage, preserves manual team and keeps security advisory-only',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-specialists-'));let engine;
 try{const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'fixture');store.data.projects.push(p);store.data.providers.push({id:'p',name:'Fixture',kind:'openai',model:'fixture'});store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
  const t={id:'t',projectId:p.id,title:'Nova conversa',messages:[],context:[]};store.data.threads.push(t);
  const prompts=[],fence=String.fromCharCode(96).repeat(3);engine=new Engine({store,run:async(_p,_k,ms)=>{prompts.push(ms[0].content);return 'Revisão defensiva.'+'\n'+fence+'jubart-actions\n'+JSON.stringify([{kind:'inspect',reason:'fixture'}])+'\n'+fence+'\n'+fence+'jubart-files\n'+JSON.stringify([{path:'fixture.js',content:'const fixture=true;'}])+'\n'+fence;}});
  const {runId}=await engine.send({threadId:'t',prompt:'Revise segurança da aplicação',providerId:'p'});for(let i=0;i<200&&store.data.runs.find(r=>r.id===runId)?.state!=='complete';i++)await new Promise(r=>setTimeout(r,10));
  const r=store.data.runs.find(r=>r.id===runId);assert.equal(r.routing.primary,'security');assert.equal(r.stages[0].role,'security');assert.match(prompts[0],/AppSec defensivo/);assert.equal(t.messages.at(-1).actions.length,0);assert.equal(t.messages.at(-1).proposals.length,0);await assert.rejects(fs.stat(path.join(p.directory,'fixture.js')),{code:'ENOENT'});
  const m=await engine.send({threadId:'t',prompt:'Planeje marketing',pipeline:[{role:'docs',providerId:'p'}]});for(let i=0;i<200&&store.data.runs.find(r=>r.id===m.runId)?.state!=='complete';i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(store.data.runs.find(r=>r.id===m.runId).routing.mode,'manual');assert.equal(store.data.runs.find(r=>r.id===m.runId).stages[0].role,'docs');
 }finally{engine?.dispose();await fs.rm(dir,{recursive:true,force:true});}
});

test('Orquestrador verifica recibos e delega somente fases explícitas de desenvolvimento local',()=>{
 const o=require('../src/core/orchestrator.cjs'),thread={messages:[{id:'old',role:'assistant',text:'Afirmação sem recibo',proposals:[{path:'src/App.jsx',state:'applied',hash:'a'},{path:'index.html',state:'review',hash:'b'}],projectWork:{checks:[{path:'src/App.jsx',state:'complete',hash:'a'}]}}]};
 const project={location:'local'},p='p',q='Planeje e implemente a interface e valide os testes';
 const r=o.plan(thread,q,{routing:route(q),project,providerId:p});assert.equal(r.coordinator,'orchestrator');assert.equal(r.mode,'delegated');assert.deepEqual(r.stages.map(s=>s.role),['plan','test','frontend']);assert.ok(r.stages.slice(0,-1).every(s=>s.advisory));assert.equal(r.history.verified,1);assert.equal(r.history.pending,1);
 for(const goal of ['Oi','Melhore a interface','Revise segurança e pentest defensivo','Planeje a implantação e valide os testes'])assert.equal(o.plan(thread,goal,{routing:route(goal),project,providerId:p}).stages.length,1,goal);
 const remote=o.plan(thread,q,{routing:route(q),project:{location:'ssh'},providerId:p});assert.equal(remote.stages.length,1);
});

test('Orquestrador entrega os resultados consultivos ao responsável, que aplica somente a edição autorizada',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-orchestrator-'));let e;
 try{
  const store=new Store(path.join(dir,'store'));await store.load();const p=await projects.createProject(dir,'fixture');store.data.projects.push(p);store.data.providers.push({id:'p',name:'Fixture',kind:'openai',model:'fixture'});
  store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Before</h1>');
  const t={id:'t',projectId:p.id,title:'Nova conversa',messages:[{id:'prior',role:'assistant',text:'Histórico',proposals:[{path:'index.html',state:'review'}]}],context:[]};store.data.threads.push(t);let calls=0;const fence=String.fromCharCode(96).repeat(3),block=(tag,v)=>fence+tag+'\n'+JSON.stringify(v)+'\n'+fence;
  e=new Engine({store,run:async(_p,_k,ms)=>{
   calls++;
   if(calls===1){assert.match(ms[0].content,/somente análise consultiva/);return 'Preserve o título.\n'+block('jubart-files',[{path:'other.html',content:'Não aplicar'}]);}
   if(calls===2){assert.match(ms.at(-1).content,/Preserve o título/);return 'Valide que o título está presente.\n'+block('jubart-actions',[{kind:'build',reason:'fixture'}]);}
   assert.match(ms.at(-1).content,/Preserve o título/);assert.match(ms.at(-1).content,/Valide que o título/);assert.match(ms.at(-1).content,/Antes|Before/);
   return 'Interface atualizada.\n'+block('jubart-files',[{path:'index.html',content:'<h1>After</h1>'}]);
  }});
  const {runId}=await e.send({threadId:t.id,prompt:'Planeje e implemente melhorias na interface da página e valide os testes',providerId:'p'});
  let run;for(let i=0;i<250;i++){run=store.data.runs.find(r=>r.id===runId);if(['complete','error','cancelled'].includes(run.state))break;await new Promise(r=>setTimeout(r,10));}
  assert.equal(run.state,'complete');assert.equal(calls,3);assert.equal(run.orchestration.state,'complete');assert.equal(run.orchestration.result.verified,1);assert.equal(run.orchestration.history.pending,1);assert.equal(run.handoffs.length,3);
  assert.ok(t.messages.filter(m=>m.role==='assistant'&&m.runId===runId).slice(0,2).every(m=>!m.proposals.length&&!m.actions.length));assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/After/);await assert.rejects(fs.stat(path.join(p.directory,'other.html')),{code:'ENOENT'});
 }finally{e?.dispose();await fs.rm(dir,{recursive:true,force:true});}
});
