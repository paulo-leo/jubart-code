'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),analysis=require('../src/core/code-analysis.cjs'),env=require('../src/core/project-environment.cjs'),diagnostic=require('../src/core/local-diagnostics.cjs'),policy=require('../src/core/agent-policy.cjs');
async function fixture(fn){const directory=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-python-analysis-'));try{await fn({directory:await fs.realpath(directory)});}finally{await fs.rm(directory,{recursive:true,force:true});}}
test('Python tool receives bounded source text and returns structural metrics and parse findings without executing it',async t=>{
 if(!await env.discoverProgram('python'))return t.skip('Python not installed');
 await fixture(async p=>{
  const sentinel=path.join(p.directory,'executed'),code='from pathlib import Path\nPath('+JSON.stringify(sentinel)+').write_text("unexpected")\nclass Example:\n    def method(self):\n        return 1\n';
  await fs.writeFile(path.join(p.directory,'example.py'),code);await fs.writeFile(path.join(p.directory,'broken.py'),'def broken(:\n');
  await fs.writeFile(path.join(p.directory,'app.php'),'<?php echo "fixture";');
  await fs.writeFile(path.join(p.directory,'manifest.json'),'{"ok": true}');
  await fs.writeFile(path.join(p.directory,'.env'),'PASSWORD=fixture-secret-value');await fs.writeFile(path.join(p.directory,'hidden.py'),'password = "fixture-secret-value"');
  const a=await diagnostic.run(p,'analysis');assert.equal(a.state,'complete');const report=JSON.parse(a.output);assert.equal(report.output.totals.files,4);assert.equal(report.output.totals.syntaxErrors,1);assert.equal(report.output.totals.syntaxNotVerified,1);assert.equal(report.output.files.find(x=>x.path==='example.py').functions,1);assert.equal(report.output.files.find(x=>x.path==='example.py').classes,1);assert.equal(report.output.files.find(x=>x.path==='app.php').syntax,'not_verified');assert.doesNotMatch(a.output,/fixture-secret-value|write_text/);await assert.rejects(fs.access(sentinel));
  const one=await diagnostic.run(p,'analysis','broken.py');assert.equal(JSON.parse(one.output).output.totals.files,1);
 });
});
test('analysis schema accepts optional relative file only, rejects remote, missing runtime and protected paths',()=>fixture(async p=>{
 const fence=String.fromCharCode(96).repeat(3),parse=row=>policy.parseActions(fence+'jubart-actions\n'+JSON.stringify([{kind:'diagnose',check:'analysis',reason:'fixture',...row}])+'\n'+fence);
 assert.equal(parse({}).actions[0].check,'analysis');assert.equal(parse({path:'src/example.php'}).actions[0].path,'src/example.php');
 for(const row of [{path:'.env'},{path:'../source.py'},{path:'package-lock.json'},{command:'python script.py'}])assert.equal(parse(row).invalid,true);
 assert.equal((await analysis.run({...p,location:'ssh'})).state,'error');assert.equal((await analysis.run(p,undefined,{resolve:async()=>null})).state,'unavailable');
 assert.equal(analysis.intent('Analise o projeto'),true);assert.equal(analysis.intent('Não analise o projeto'),false);
}));
test('agents receive real Python input/output receipts on an explicit project analysis, with one provider call',async t=>{
 if(!await env.discoverProgram('python'))return t.skip('Python not installed');
 await fixture(async dir=>{
  const {Store}=require('../src/core/store.cjs'),{Engine}=require('../src/core/engine.cjs'),projects=require('../src/core/projects.cjs');const p=await projects.createProject(dir.directory,'Fixture code');await fs.writeFile(path.join(p.directory,'app.py'),'def hello():\n    return "ok"\n');const store=new Store(path.join(dir.directory,'store'));await store.load();store.data.projects.push(p);store.data.providers.push({id:'p',name:'fixture',kind:'openai'});const thread={id:'t',projectId:p.id,title:'Fixture',context:[],messages:[]};store.data.threads.push(thread);let calls=0;
  const e=new Engine({store,run:async(_p,_k,m)=>{calls++;assert.match(m.at(-1).content,/Análise estática Python/);assert.match(m.at(-1).content,/python_ast/);assert.match(m.at(-1).content,/app.py/);return 'Análise baseada na ferramenta.';}});
  try{const {runId}=await e.send({threadId:'t',prompt:'Analise o código deste projeto',providerId:'p',externalFromUser:true});for(let i=0;i<150&&['queued','running'].includes(store.data.runs.find(x=>x.id===runId)?.state);i++)await new Promise(r=>setTimeout(r,20));const m=thread.messages.at(-1);assert.equal(store.data.runs.find(r=>r.id===runId).state,'complete',m.text);const action=m.actions.find(a=>a.check==='analysis');assert.equal(action.state,'complete');assert.ok(JSON.parse(action.output).input.files.includes('app.py'));assert.equal(calls,1);}finally{e.dispose();}
 });
});
