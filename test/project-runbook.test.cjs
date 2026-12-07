'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),j=require('../src/core/project-environment.cjs'),r=require('../src/core/project-runbook.cjs'),projects=require('../src/core/projects.cjs');
async function fixture(fn){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-runbook-test-'));try{await fn(await projects.createProject(dir,'fixture'),dir);}finally{await fs.rm(dir,{recursive:true,force:true});}}
test('detecta scripts, persiste o guia e invalida aprovação quando o manifesto muda',async()=>fixture(async(p,dir)=>{
 const file=path.join(p.directory,'package.json'),manifest={description:'Aplicação de exemplo',scripts:{dev:'node server.js',test:'node test.js'}};await fs.writeFile(file,JSON.stringify(manifest));
 const result=await r.discover(p);assert.equal(result.summary,'Aplicação de exemplo');assert.deepEqual(result.launch,{kind:'npm',script:'dev'});assert.equal(result.choices.length,2);
 const e=await j.read(p),fake=path.join(dir,process.platform==='win32'?'npm.exe':'npm');await fs.writeFile(fake,'fixture',{mode:0o755});e.config.toolchains[process.platform].runtimes.npm=fake;e.config.server.port=5173;e.config.runbook={summary:result.summary,steps:result.steps,launch:result.launch};
 const saved=await j.save(p,e.config,e.hash);assert.deepEqual((await j.read(p)).config.runbook,saved.config.runbook);assert.match((await j.context(p)).text,/Aplicação de exemplo/);
 const spec=await r.prepare(p);assert.deepEqual(spec.args,['--ignore-scripts','run','dev']);assert.equal(spec.url,'http://127.0.0.1:5173');assert.equal(spec.detail,'node server.js');
 manifest.scripts.dev='node changed.js';await fs.writeFile(file,JSON.stringify(manifest));assert.notEqual((await r.prepare(p)).fingerprint,spec.fingerprint);
 delete manifest.scripts.dev;await fs.writeFile(file,JSON.stringify(manifest));await assert.rejects(()=>r.prepare(p),/Script de inicialização/);
 saved.config.execution='docker';await j.save(p,saved.config,saved.hash);await assert.rejects(()=>r.prepare(p),/ambiente/);
}));
test('prévia estática descoberta e comandos de documentação nunca viram argumentos',async()=>fixture(async p=>{
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Fixture</h1>');const found=await r.discover(p);assert.equal(found.launch.kind,'static');
 const e=await j.read(p);e.config.runbook={summary:'Fixture',steps:[{title:'Preparar',command:'echo instrução manual'}],launch:found.launch};const saved=await j.save(p,e.config,e.hash);assert.equal((await r.prepare(p)).kind,'static');assert.equal((await r.prepare(p)).args,undefined);
 saved.config.runbook.launch={kind:'manual'};await j.save(p,saved.config,saved.hash);await assert.rejects(()=>r.prepare(p),/manuais/);
}));
test('guia valida tipo, nomes de scripts e possíveis credenciais',()=>{
 for(const x of [{launch:{kind:'shell'}},{launch:{kind:'npm',script:'dev && other'}},{summary:'password=example123'},{steps:[{title:'',command:'test'}]},{launch:{kind:'npm',script:'test'}},{launch:{kind:'npm'}}])assert.throws(()=>r.normalize(x));
 assert.equal(r.normalize({summary:'Página',steps:[],launch:{kind:'manual'}}).summary,'Página');
});
