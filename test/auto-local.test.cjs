'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const policy=require('../src/core/agent-policy.cjs'),auto=require('../src/core/auto-local.cjs'),projects=require('../src/core/projects.cjs'),{Engine}=require('../src/core/engine.cjs'),{Store}=require('../src/core/store.cjs'),{StaticPreviews}=require('../src/core/web-delivery.cjs');
const fence=String.fromCharCode(96).repeat(3),block=(name,v)=>fence+name+'\n'+JSON.stringify(v)+'\n'+fence;
async function fixture(fn){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-auto-local-test-')),p=await projects.createProject(dir,'fixture'),store=new Store(path.join(dir,'store')),previews=new StaticPreviews();await store.load();store.data.projects.push(p);store.data.providers.push({id:'p',name:'fixture',kind:'openai',model:'fixture'});const t={id:'t',projectId:p.id,title:'Nova conversa',context:[],messages:[]};store.data.threads.push(t);try{await fn({p,store,t,previews});}finally{previews.dispose();await fs.rm(dir,{recursive:true,force:true});}}
async function wait(store,id){for(let n=0;n<150;n++){if(store.data.runs.find(r=>r.id===id)?.state==='complete')return;await new Promise(r=>setTimeout(r,20));}throw Error('timeout');}
test('automatic scope is not silently inherited from a legacy auto setting or override',()=>{assert.equal(policy.effective({agentPolicy:{mode:'auto'}},{}).autoLocal,false);assert.equal(policy.effective({agentPolicy:{mode:'auto',autoLocal:true}},{agentMode:'auto'}).autoLocal,false);assert.equal(policy.effective({agentPolicy:{mode:'auto',autoLocal:true}},{agentMode:'confirm'}).autoLocal,false);assert.equal(policy.effective({}, {agentMode:'auto',agentAutoLocal:true}).autoLocal,true);});
test('authorized static web creation writes new files, records absent manifest, preserves proposed files after followup and verifies HTTP',()=>fixture(async({p,store,t,previews})=>{store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true});let calls=0;const e=new Engine({store,openStaticPreview:(key,p,b)=>previews.start(key,p,b),run:async(_pr,_k,m)=>{if(++calls===1)return 'Proposta.\n'+block('jubart-files',[{path:'index.html',content:'<!doctype html><h1>Fixture</h1>'}])+'\n'+block('jubart-actions',[{kind:'read_file',path:'package.json',reason:'Confirmar manifesto'}]);assert.match(m.at(-1).content,/Arquivo não encontrado/);return 'Página preparada.';}});const {runId}=await e.send({threadId:t.id,prompt:'Crie uma landing page',providerId:'p'});await wait(store,runId);const m=t.messages.at(-1);assert.equal(m.actions[0].state,'unavailable');assert.equal(m.actions[0].automatic,true);assert.equal(m.proposals[0].state,'applied');assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/Fixture/);assert.equal(m.webDelivery.state,'complete');assert.equal((await fetch(previews.public()[m.id].url)).status,200);assert.equal(calls,2);e.dispose();}));
test('existing files, non-web requests, remote projects and disabled scope are never automatically written',()=>fixture(async({p,store,t})=>{await fs.writeFile(path.join(p.directory,'index.html'),'original');const proposals=await projects.prepare(p,[{path:'index.html',content:'new'}]);const ctx=policy.normalize({mode:'auto',autoLocal:true});assert.equal(auto.canCreate(ctx,p,'Crie uma landing page',proposals),false);const newFiles=await projects.prepare(p,[{path:'new.html',content:'new'}]);assert.equal(auto.canCreate(ctx,p,'Explique a landing page',newFiles),false);assert.equal(auto.canCreate(ctx,{...p,location:'ssh'},'Crie uma landing page',newFiles),false);assert.equal(auto.canCreate(ctx,p,'Não crie uma landing page',newFiles),false);assert.equal(auto.canRead({kind:'read_file',path:'unselected.js'},ctx,p,t),false);assert.equal(auto.canRead({kind:'read_file',path:'package.json'},ctx,p,t),true);}));
test('manifest shares only transient non-sensitive context; build and test remain review after auto file creation',()=>fixture(async({p,store,t})=>{store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true});await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({scripts:{build:'node build.js',test:'node test.js'}}));let calls=0;const e=new Engine({store,run:async(_pr,_k,m)=>{if(++calls===1)return 'Consulta.\n'+block('jubart-actions',[{kind:'read_file',path:'package.json',reason:'Ver scripts'},{kind:'build',reason:'Validar build'}]);assert.match(m.at(-1).content,/node build.js/);return 'Preparado.\n'+block('jubart-files',[{path:'index.html',content:'<h1>fixture</h1>'}]);}});const {runId}=await e.send({threadId:t.id,prompt:'Crie uma landing page',providerId:'p'});await wait(store,runId);const m=t.messages.at(-1);assert.equal(m.actions.find(a=>a.kind==='read_file').state,'complete');assert.doesNotMatch(m.actions.find(a=>a.kind==='read_file').output,/node build.js/);assert.equal(m.actions.find(a=>a.kind==='build').state,'review');assert.equal(m.proposals[0].state,'applied');e.dispose();}));
test('npm dependency installation is a fixed reviewed task; never auto-executes lifecycle scripts',()=>fixture(async({p})=>{const {taskInfo,runTask}=require('../src/core/tasks.cjs');await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({dependencies:{react:'^19.0.0'},scripts:{build:'vite build'}}));const task=await taskInfo(p,'dependencies');assert.deepEqual(task.args,['install','--ignore-scripts','--no-audit','--no-fund']);let calls=0;assert.equal((await runTask(p,'dependencies',{confirm:async()=>false,resolve:async()=>'/fixture/npm',run:async()=>{calls++;return {stdout:''};}})).state,'cancelled');assert.equal(calls,0);await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({dependencies:{other:'file:../other'}}));await assert.rejects(taskInfo(p,'dependencies'),/externas ou locais/);}));
test('project-wide scope creates new source files for explicit non-web requests and verifies actual directory/hash',()=>fixture(async({p,store,t})=>{store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project'});let modelInput;const e=new Engine({store,run:async(_p,_k,m)=>{modelInput=m.at(-1).content;return 'Código preparado.\n'+block('jubart-files',[{path:'src/example.py',content:'def example():\n    return 42\n'},{path:'config.json',content:'{"enabled": true}'}]);}});const {runId}=await e.send({threadId:t.id,prompt:'Crie um módulo Python com um arquivo de configuração',providerId:'p'});await wait(store,runId);const m=t.messages.at(-1);assert.ok(m.proposals.every(x=>x.state==='applied'));assert.equal(m.projectWork.directory,p.directory);assert.ok(m.projectWork.checks.every(x=>x.state==='complete'&&x.hash));assert.match(modelInput,/projectRoot/);assert.equal(m.webDelivery,undefined);assert.equal(await fs.readFile(path.join(p.directory,'src','example.py'),'utf8'),'def example():\n    return 42\n');e.dispose();}));
test('location questions show the real project root and the prior proposal status, without applying historical proposals',()=>fixture(async({p,store,t})=>{t.messages.push({id:'prev',role:'assistant',text:'Proposta anterior',proposals:[{path:'old.html',state:'review'}]});let messages;const e=new Engine({store,run:async(_p,_k,m)=>{messages=m;return 'O caminho observado está nos metadados.';}});const {runId}=await e.send({threadId:t.id,prompt:'Em qual pasta está o projeto?',providerId:'p'});await wait(store,runId);assert.equal(t.messages.at(-1).projectWork.directory,p.directory);assert.match(JSON.stringify(messages),/Estado real das propostas/);assert.match(JSON.stringify(messages),/projectRoot/);await assert.rejects(fs.stat(path.join(p.directory,'old.html')),{code:'ENOENT'});e.dispose();}));
test('multiple distinct file reads and invalid-action repair lead to real presentation edits in the authorized scope',()=>fixture(async({p,store,t,previews})=>{store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Old heading</h1><link rel="stylesheet" href="style.css">');await fs.writeFile(path.join(p.directory,'style.css'),'h1{color:black}');let calls=0;const e=new Engine({store,openStaticPreview:(key,p,b)=>previews.start(key,p,b),run:async(_p,_k,m)=>{calls++;if(calls===1)return 'Vou melhorar.\n'+block('jubart-actions',[{kind:'inspect',reason:'A'},{kind:'inspect',reason:'B'}]);if(calls===2){assert.match(m.at(-1).content,/anterior era inválida/);return 'Ler arquivos.\n'+block('jubart-actions',[{kind:'read_file',path:'index.html',reason:'HTML'},{kind:'read_file',path:'style.css',reason:'CSS'}]);}assert.match(m.at(-1).content,/Old heading/);assert.match(m.at(-1).content,/color:black/);return 'Melhoria preparada.\n'+block('jubart-files',[{path:'index.html',content:'<h1>New heading</h1><link rel="stylesheet" href="style.css">'},{path:'style.css',content:'h1{color:purple}'}]);}});const {runId}=await e.send({threadId:t.id,prompt:'achei a landipahge muito simples, melhore ela, deixe mais impactante',providerId:'p'});await wait(store,runId);const m=t.messages.at(-1);assert.equal(calls,3);assert.ok(m.actions.every(x=>x.state==='complete'&&x.automatic));assert.ok(m.proposals.every(x=>x.state==='applied'));assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/New heading/);assert.match(await fs.readFile(path.join(p.directory,'style.css'),'utf8'),/purple/);assert.equal(m.projectWork.checks.length,2);assert.equal((await fetch(previews.public()[m.id].url)).status,200);e.dispose();}));
test('existing presentation edits are not auto-applied when the file changes after being read, or for configuration paths',()=>fixture(async({p,store,t})=>{store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});await fs.writeFile(path.join(p.directory,'index.html'),'original');let calls=0;const e=new Engine({store,run:async()=>{if(++calls===1)return block('jubart-actions',[{kind:'read_file',path:'index.html',reason:'HTML'}]);await fs.writeFile(path.join(p.directory,'index.html'),'human edit');return block('jubart-files',[{path:'index.html',content:'model edit'}]);}});const {runId}=await e.send({threadId:t.id,prompt:'Melhore o layout da página',providerId:'p'});await wait(store,runId);assert.equal(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),'human edit');assert.equal(t.messages.at(-1).proposals[0].state,'review');assert.equal(auto.presentationPath('vite.config.js'),false);assert.equal(auto.presentationPath('src/server/api.ts'),false);assert.equal(auto.presentationPath('../outside.html'),false);e.dispose();}));
test('automatic Git status is a fixed read-only action with actual receipt',()=>fixture(async({p,store,t})=>{const {findLocalProgram}=require('../src/core/git-delivery.cjs'),{execFile}=require('node:child_process'),run=require('node:util').promisify(execFile);const git=await findLocalProgram('git');if(!git)return;await run(git,['init','-b','main'],{cwd:p.directory});store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});let n=0;const e=new Engine({store,run:async(_p,_key,m)=>{if(++n===1)return 'Consultando.';assert.match(m.at(-1).content,/README.md/);return 'Estado consultado.';}});const {runId}=await e.send({threadId:t.id,prompt:'Verifique o git status',providerId:'p'});await wait(store,runId);const a=t.messages.at(-1).actions.find(x=>x.kind==='git');assert.equal(a.state,'complete');assert.equal(a.automatic,true);assert.match(a.output,/README.md/);e.dispose();}));
test('automatic mode can open an existing static page without asking for another approval or creating files',()=>fixture(async({p,store,t,previews})=>{await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Existing preview</h1>');store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});const e=new Engine({store,openStaticPreview:(key,p,b)=>previews.start(key,p,b),run:async()=> 'Vou conferir a página existente.'});const {runId}=await e.send({threadId:t.id,prompt:'Abra a página no navegador',providerId:'p'});await wait(store,runId);const m=t.messages.at(-1);assert.equal(m.webDelivery.state,'complete');assert.equal(m.webDelivery.autoOpen,true);assert.equal(m.proposals.length,0);assert.match(await (await fetch(previews.public()[m.id].url)).text(),/Existing preview/);assert.equal(auto.openIntent('Não abra a página'),false);e.dispose();}));

test('explicit external logo is imported once and existing presentation files are read and edited automatically',()=>fixture(async({p,store,t})=>{
 const source=path.join(path.dirname(p.directory),'logo original.svg'),svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#123456"/></svg>';
 await fs.writeFile(source,svg);await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Old</h1>');store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 let calls=0;const e=new Engine({store,run:async(_pr,_key,m)=>{calls++;if(calls===1){assert.match(m.at(-1).content,/public\/assets\/logo-original.svg/);assert.equal(await fs.readFile(path.join(p.directory,'public/assets/logo-original.svg'),'utf8'),svg);return block('jubart-actions',[{kind:'read_file',path:'index.html',reason:'Integrar logo'}]);}assert.match(m.at(-1).content,/Old/);return block('jubart-files',[{path:'index.html',content:'<h1>New</h1><img src="public/assets/logo-original.svg" alt="Logo">'}]);}});
 const {runId}=await e.send({threadId:t.id,prompt:'Use a logo "'+source+'" na página',providerId:'p',externalFromUser:true});await wait(store,runId);
 const m=t.messages.at(-1);assert.equal(calls,2);assert.equal(m.actions.find(a=>a.kind==='external_reference').imported,true);assert.ok(m.actions.every(a=>a.state==='complete'&&a.automatic));assert.equal(m.proposals[0].state,'applied');assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/logo-original.svg/);assert.equal(await fs.readFile(source,'utf8'),svg);e.dispose();
}));
test('external references are limited to direct user paths, protected sources and overwrites are refused',()=>fixture(async({p,store,t})=>{
 const ext=require('../src/core/external-references.cjs'),dir=path.dirname(p.directory),svg='<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>',source=path.join(dir,'logo.svg'),secret=path.join(dir,'.env'),link=path.join(dir,'link.svg');
 await fs.writeFile(source,svg);await fs.writeFile(secret,'fixture');await fs.symlink(source,link);await fs.mkdir(path.join(p.directory,'public/assets'),{recursive:true});await fs.writeFile(path.join(p.directory,'public/assets/logo.svg'),'human file');
 assert.equal(ext.references('Use a logo https://example.test/logo.svg').length,0);
 assert.equal(ext.references('Confira C:\\Users\\Paulo\\logo.svg',{platform:'win32'})[0].copy,false);
 const result=await ext.processReferences(p,[{source,copy:true},{source:secret,copy:true},{source:link,copy:true}]);assert.equal(result.actions[0].state,'complete');assert.match(result.actions[0].path,/logo-[a-f0-9]+.svg$/);assert.equal(result.actions[1].state,'unavailable');assert.equal(result.actions[2].state,'unavailable');assert.equal(await fs.readFile(path.join(p.directory,'public/assets/logo.svg'),'utf8'),'human file');
 const second=await ext.processReferences(p,[{source,copy:true}]);assert.equal(second.actions[0].imported,false);
 const active=path.join(dir,'active.svg');await fs.writeFile(active,'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');assert.equal((await ext.processReferences(p,[{source:active,copy:true}])).actions[0].state,'unavailable');
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});const another=path.join(dir,'other.svg');await fs.writeFile(another,svg);
 const e=new Engine({store,run:async()=> 'Resposta fixture.'});const {runId}=await e.send({threadId:t.id,prompt:'Use a logo '+another,providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'error');assert.equal(t.messages.at(-1).actions.some(a=>a.kind==='external_reference'),false);await assert.rejects(fs.stat(path.join(p.directory,'public/assets/other.svg')),{code:'ENOENT'});e.dispose();
}));

test('sim continua a tarefa pendente, usa a inspeção anterior e verifica apenas os arquivos conhecidos',()=>fixture(async({p,store,t})=>{
 const source=path.join(path.dirname(p.directory),'brand.svg'),svg='<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>';
 await fs.writeFile(source,svg);await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Old</h1>');
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 const observedAt=new Date().toISOString(),facts={location:'local',manifests:{},observedAt};
 t.messages.push({id:'goal',role:'user',text:'Use a logo "'+source+'" na página',at:observedAt},{id:'pending',role:'assistant',text:'Posso aplicar a identidade visual? Preciso consultar o HTML.',at:observedAt,actions:[{kind:'inspect',state:'complete',output:JSON.stringify({facts,paths:[{path:'index.html',type:'file'}],observedAt})},{kind:'read_file',state:'review',path:'index.html'}]});
 let inspections=0,calls=0;const original=policy.inventory,walk=auto.presentationInventory;policy.inventory=async()=>{inspections++;throw Error('Não repetir inspeção');};auto.presentationInventory=async()=>{throw Error('Não repetir inventário visual');};
 const e=new Engine({store,run:async(_pr,_key,m)=>{calls++;if(calls===1){assert.match(m.at(-1).content,/Continuação da conversa/);assert.match(m.at(-1).content,/Old/);assert.match(m.at(-1).content,/public\/assets\/brand.svg/);assert.match(m.at(-1).content,/Inspeção anterior/);return block('jubart-actions',[{kind:'inspect',reason:'Verificar estrutura'},{kind:'read_file',path:'index.html',reason:'Ler HTML'}]);}return block('jubart-files',[{path:'index.html',content:'<h1>New</h1><img src="public/assets/brand.svg">'}]);}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'sim',providerId:'p',externalFromUser:true});await wait(store,runId);const m=t.messages.at(-1);assert.equal(inspections,0);assert.equal(m.actions.find(a=>a.kind==='inspect')?.reused,true);assert.equal(m.actions.find(a=>a.kind==='read_file')?.reused,true);assert.equal(m.proposals[0]?.state,'applied');assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/brand.svg/);assert.equal(t.messages.at(-2).text,'sim');}finally{e.dispose();policy.inventory=original;auto.presentationInventory=walk;}
}));
test('short acknowledgement of a finished task does not repeat writes or inherit assistant-only external paths',()=>fixture(async({p,store,t})=>{
 const source=path.join(path.dirname(p.directory),'private-logo.svg');await fs.writeFile(source,'<svg xmlns="http://www.w3.org/2000/svg"/>');store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 t.messages.push({id:'goal',role:'user',text:'Melhore a página.'},{id:'done',role:'assistant',text:'Concluído. Outra logo está em '+source,proposals:[{path:'index.html',state:'applied'}]});
 const e=new Engine({store,run:async()=> 'Tudo certo.'});const {runId}=await e.send({threadId:t.id,prompt:'sim',providerId:'p',externalFromUser:true});await wait(store,runId);assert.ok(!t.messages.at(-1).actions.some(a=>a.kind==='external_reference'));await assert.rejects(fs.stat(path.join(p.directory,'public/assets/private-logo.svg')),{code:'ENOENT'});e.dispose();
}));
test('continuação usa importação já concluída sem ler novamente a origem e respeita solicitação de nova inspeção',()=>fixture(async({p,store,t})=>{
 const c=require('../src/core/conversation-continuity.cjs'),ext=require('../src/core/external-references.cjs'),source=path.join(path.dirname(p.directory),'brand.svg');await fs.writeFile(source,'<svg xmlns="http://www.w3.org/2000/svg"/>');const r=await ext.processReferences(p,[{source,copy:true}]);await fs.unlink(source);const receipt=JSON.parse(r.actions[0].output);assert.equal((await ext.verifyImported(p,receipt)).unchanged,true);
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});t.messages.push({id:'goal',role:'user',text:'Use a logo '+source+' na página'},{id:'pending',role:'assistant',text:'Preciso integrar a logo.',actions:r.actions});
 const e=new Engine({store,run:async(_p,_k,m)=>{assert.match(m.at(-1).content,/Importação anterior verificada/);return 'Logo disponível.';}});const {runId}=await e.send({threadId:t.id,prompt:'pode continuar',providerId:'p',externalFromUser:true});assert.equal((await waitForTerminal(store,runId)).state,'error');assert.ok(!t.messages.at(-1).actions.some(a=>a.kind==='external_reference'));assert.equal(c.resolve(t,'inspecione novamente').refresh,true);e.dispose();
}));

async function importedLogo({p,t},options={}){
 const ext=require('../src/core/external-references.cjs'),source=path.join(path.dirname(p.directory),'icon.svg');
 await fs.writeFile(source,'<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>');
 const {content,...receipt}=await ext.inspectReference(p,{source,copy:true});
 t.context.push({id:'logo',kind:'design',name:'Arquivo importado · '+receipt.destination,text:JSON.stringify(receipt)});
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Old page</h1>');
 t.messages.push({id:'goal',role:'user',text:options.goal||'Integre a logo na landing page e preserve o layout.'},{id:'pending',role:'assistant',text:options.reply||'Preciso da logo para continuar.'});
 return receipt;
}
async function waitForTerminal(store,id){for(let n=0;n<200;n++){const r=store.data.runs.find(r=>r.id===id);if(['complete','error','cancelled'].includes(r?.state))return r;await new Promise(r=>setTimeout(r,20));}throw Error('timeout');}
test('imported logo acknowledgment resumes the visual edit, repairs invalid actions and verifies actual writes',()=>fixture(async f=>{
 const {p,store,t}=f,r=await importedLogo(f);store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 const phases=[],e=new Engine({store,onProgress:()=>phases.push(t.messages.at(-1)?.activity?.events?.at(-1)?.phase),run:async(_pr,_key,m)=>{
  if(++calls===1){assert.match(m.at(-1).content,/Old page/);assert.match(m.at(-1).content,/Referência importada verificada/);assert.match(m.at(-1).content,/public\/assets\/icon.svg/);return 'Vou integrar a logo.\n'+block('jubart-actions',[{kind:'unsupported',reason:'fixture'}]);}
  assert.match(m.at(-1).content,/solicitação anterior era inválida/);
  return 'Logo integrada.\n'+block('jubart-files',[{path:'index.html',content:'<h1>Old page</h1><img src="'+r.destination+'">'}]);
 }});let calls=0;
 try{const {runId}=await e.send({threadId:t.id,prompt:'a logo é essa',providerId:'p',externalFromUser:true});const run=await waitForTerminal(store,runId),m=t.messages.at(-1);assert.equal(run.state,'complete');assert.equal(calls,2);assert.equal(m.proposals[0].state,'applied');assert.ok(m.projectWork.checks.every(c=>c.state==='complete'));assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/public\/assets\/icon.svg/);assert.ok(!m.actions.some(a=>a.kind==='external_reference'));for(const phase of ['resume_asset','repair_actions','apply_files','verify_files','complete'])assert.ok(m.activity.events.some(x=>x.phase===phase),phase);assert.ok(phases.includes('resume_asset'));assert.equal(m.pending,false);}finally{e.dispose();}
}));
test('a promise without delivered edits is not a successful automatic continuation',()=>fixture(async f=>{
 const {p,t,store}=f;await importedLogo(f,{reply:'Vou utilizar a logo. Solicitação de ação inválida.'});store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 let calls=0;const e=new Engine({store,run:async()=>{calls++;return 'Vou continuar.';}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'essa é a logo',providerId:'p'});const run=await waitForTerminal(store,runId);assert.equal(run.state,'error');assert.ok(calls>=2&&calls<=5);assert.equal(t.messages.at(-1).error,true);assert.match(t.messages.at(-1).text,/não foi concluída/);assert.equal(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),'<h1>Old page</h1>');}finally{e.dispose();}
}));
test('asset acknowledgment requires an unchanged receipt and an unfinished visual user goal',()=>fixture(async f=>{
 const {p,t}=f,c=require('../src/core/conversation-continuity.cjs'),r=await importedLogo(f);
 const verified=await c.verifiedAsset(t,p,'a logo é essa');assert.ok(verified);assert.equal(c.resolve(t,'a logo é essa',{asset:verified}).active,true);assert.equal(c.resolve(t,'a logo é essa').active,false);
 assert.equal(c.resolve({...t,messages:[{role:'user',text:'O que é este projeto?'},{role:'assistant',text:'Preciso de contexto.'}]},'a logo é essa',{asset:verified}).active,false);
 assert.equal(c.resolve({...t,messages:[t.messages[0],{role:'assistant',text:'Logo integrada.',proposals:[{state:'applied'}]}]},'a logo é essa',{asset:verified}).active,false);
 assert.equal(await c.verifiedAsset(t,{...p,location:'ssh'},'a logo é essa'),null);
 await fs.writeFile(path.join(p.directory,r.destination),'changed');assert.equal(await c.verifiedAsset(t,p,'a logo é essa'),null);
}));

test('status question followed by então faça resumes the actual pending logo goal instead of the status question',()=>fixture(async f=>{
 const {p,store,t}=f,r=await importedLogo(f,{reply:'Vou integrar a logo. Solicitação de ação inválida; nenhuma ação inválida foi executada.'});store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 t.messages.push({role:'user',text:'a logo é essa'},{role:'assistant',text:'Vou usar a logo. Solicitação de ação inválida; nenhuma ação inválida foi executada.'},{role:'user',text:'foi feita?'},{role:'assistant',text:'Ainda não, falta integrar a logo.'});
 let calls=0;const e=new Engine({store,run:async(_pr,_key,m)=>{
  if(++calls===1){assert.match(m.at(-1).content,/Integre a logo na landing page/);assert.match(m.at(-1).content,/Old page/);return block('jubart-actions',[{kind:'unsupported',reason:'fixture'}]);}
  return 'Integrada.\n'+block('jubart-files',[{path:'index.html',content:'<h1>Old page</h1><img src="'+r.destination+'">'}]);
 }});
 try{
  const status=await e.send({threadId:t.id,prompt:'não entendi se foi feita ou não?',providerId:'p'});assert.equal((await waitForTerminal(store,status.runId)).state,'complete');assert.equal(calls,0);assert.match(t.messages.at(-1).text,/Não — a alteração ainda não foi aplicada/);assert.match(t.messages.at(-1).text,/A importação não comprova a integração/);
  const retry=await e.send({threadId:t.id,prompt:'então faça',providerId:'p',externalFromUser:true});assert.equal((await waitForTerminal(store,retry.runId)).state,'complete');assert.equal(calls,2);assert.equal(t.messages.at(-1).proposals[0].state,'applied');assert.match(t.messages.at(-1).text,/Resultado: arquivos gravados e verificados/);assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/public\/assets\/icon.svg/);
  const done=await e.send({threadId:t.id,prompt:'já fez?',providerId:'p'});await waitForTerminal(store,done.runId);assert.equal(calls,2);assert.match(t.messages.at(-1).text,/Sim — alteração gravada e verificada/);assert.match(t.messages.at(-1).text,/index.html/);
 }finally{e.dispose();}
}));
test('unresolved invalid actions are never reported as complete, even outside the visual edit intent',()=>fixture(async({p,t,store})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 const e=new Engine({store,run:async()=> 'Vou fazer.\n'+block('jubart-actions',[{kind:'unsupported',reason:'fixture'}])});
 try{const {runId}=await e.send({threadId:t.id,prompt:'então faça',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'error');assert.equal(t.messages.at(-1).error,true);assert.match(t.messages.at(-1).text,/Resultado: ação não concluída/);assert.equal(t.messages.at(-1).activity.events.at(-1).phase,'failed');assert.equal(t.messages.at(-1).proposals.length,0);}finally{e.dispose();}
}));

test('automatic visual edit preloads only relevant safe files and delivers in one model request',()=>fixture(async({p,t,store})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.mkdir(path.join(p.directory,'src'),{recursive:true});
 await fs.writeFile(path.join(p.directory,'src','App.jsx'),'export default function App(){return <h1>Before</h1>}');
 await fs.writeFile(path.join(p.directory,'src','auth.jsx'),'export default function Auth(){return <div>Private internal fixture</div>}');
 let calls=0;const e=new Engine({store,run:async(_pr,_k,m)=>{calls++;assert.match(m.at(-1).content,/Before/);assert.doesNotMatch(m.at(-1).content,/Private internal fixture/);return 'Atualização.\n'+block('jubart-files',[{path:'src/App.jsx',content:'export default function App(){return <h1>After</h1>}'}]);}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Melhore a interface da página',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete');assert.equal(calls,1);assert.equal(t.messages.at(-1).proposals[0].state,'applied');assert.match(await fs.readFile(path.join(p.directory,'src','App.jsx'),'utf8'),/After/);assert.ok(t.messages.at(-1).actions.some(a=>a.path==='src/App.jsx'&&a.automatic));}finally{e.dispose();}
}));
test('a valid, hash-protected edit survives a format-repair response which only summarizes it',()=>fixture(async({p,t,store})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Before</h1>');let calls=0;
 const e=new Engine({store,run:async(_pr,_k,m)=>{if(++calls===1)return block('jubart-files',[{path:'index.html',content:'<h1>After</h1>'}])+'\n'+block('jubart-actions',[{kind:'unknown',reason:'fixture'}]);assert.match(m.at(-1).content,/ação pedida não existe/);return 'A alteração proposta está pronta.';}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Melhore a interface',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete');assert.equal(calls,2);assert.equal(t.messages.at(-1).proposals[0].state,'applied');assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/After/);}finally{e.dispose();}
}));

test('legacy automatic conversations automatically apply the requested visual edits, without requiring hidden write flags',()=>fixture(async({p,t,store})=>{
 // Reproduction of the real stored state: agentMode alone, without the two
 // local write-consent fields introduced later.
 t.agentMode='auto';await fs.mkdir(path.join(p.directory,'src','landing'),{recursive:true});
 await fs.writeFile(path.join(p.directory,'src','landing','JubartLanding.jsx'),'export default function Page(){return <h1>Before</h1>}');
 await fs.writeFile(path.join(p.directory,'src','landing','JubartLanding.css'),'h1{color:blue}');
 await fs.writeFile(path.join(p.directory,'src','auth.jsx'),'protected fixture');
 const pol=policy.effective(store.data.settings,t);
 assert.equal(pol.autoLocal,false);assert.equal(auto.readEnabled(pol,p),true);assert.equal(auto.canEditScope(pol,p,'Melhore a interface'),true);
 assert.equal(auto.canRead({kind:'read_file',path:'src/auth.jsx'},pol,p,t),false);
 assert.equal(auto.canRead({kind:'read_file',path:'src/landing/JubartLanding.jsx'},pol,{...p,location:'ssh'},t),false);
 let calls=0;const e=new Engine({store,run:async(_pr,_k,m)=>{
  if(++calls===1)return block('jubart-actions',[{kind:'read_file',path:'src/landing/JubartLanding.jsx',reason:'Integrar logo'},{kind:'read_file',path:'src/landing/JubartLanding.css',reason:'Identidade visual'}]);
  assert.match(m.at(-1).content,/Before/);assert.match(m.at(-1).content,/color:blue/);
  return 'Alteração preparada.\n'+block('jubart-files',[{path:'src/landing/JubartLanding.jsx',content:'export default function Page(){return <h1>After</h1>}'}]);
 }});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Melhore a identidade visual da landing page',providerId:'p'});await waitForTerminal(store,runId);const m=t.messages.at(-1);assert.equal(calls,2);assert.ok(m.actions.filter(a=>a.kind==='read_file').every(a=>a.state==='complete'&&a.automatic));assert.equal(m.proposals[0].state,'applied');assert.match(await fs.readFile(path.join(p.directory,'src','landing','JubartLanding.jsx'),'utf8'),/After/);}finally{e.dispose();}
}));
test('path-only logo references, greetings and status queries do not replace an explicit pending visual goal',()=>{
 const c=require('../src/core/conversation-continuity.cjs'),source=process.platform==='win32'?'C:\\Projects\\logo.svg':'/tmp/logo.svg',goal='Inclua essa logo e a identidade visual da página: '+source;
 const thread={messages:[{role:'user',id:'g',text:goal},{role:'assistant',text:'Preciso da logo.'},{role:'user',text:'vc pode copiar do caminho'},{role:'assistant',text:'Vou copiar.'},{role:'user',text:'oi'},{role:'assistant',text:'Olá.'},{role:'user',text:'o icoin está neste caminho: '+source},{role:'assistant',text:'Preciso integrar.'},{role:'user',text:source+' a logo é essa'},{role:'assistant',text:'Vou integrar.'},{role:'user',text:'fez?'},{role:'assistant',text:'Ainda não.'},{role:'user',text:'então faça'},{role:'assistant',text:'Ainda não.',actions:[{kind:'read_file',path:'src/landing/JubartLanding.jsx',state:'review'}]}]};
 const result=c.resolve(thread,'então faça');assert.equal(result.active,true);assert.equal(result.goalId,'g');assert.equal(auto.webEditIntent(result.intent),true);
 thread.messages.push({role:'user',text:'Explique a arquitetura do banco'},{role:'assistant',text:'Explicação concluída.'});
 assert.equal(c.resolve(thread,'então faça').active,false);
});

test('automatic continuation applies unchanged pending visual proposals directly, without another model request or repeated approval',()=>fixture(async({p,t,store})=>{
 t.agentMode='auto';await fs.mkdir(path.join(p.directory,'src','landing'),{recursive:true});
 await fs.writeFile(path.join(p.directory,'src','landing','Page.jsx'),'export default function Page(){return <h1>Before</h1>}');
 await fs.writeFile(path.join(p.directory,'index.html'),'<title>Before</title>');
 const files=[{path:'src/landing/Page.jsx',content:'export default function Page(){return <h1>After</h1>}'},{path:'src/landing/Brand.css',content:'h1{color:blue}'},{path:'index.html',content:'<title>After</title>'}];
 const proposals=await projects.prepare(p,files),actions=[];
 for(const file of proposals.filter(x=>x.exists)){const r=await auto.read(p,file);actions.push({id:'read-'+file.path,kind:'read_file',path:file.path,automatic:true,state:r.state,output:r.output});}
 t.messages.push({id:'goal',role:'user',text:'Integre a logo na landing page'},{id:'pending',role:'assistant',text:'3 arquivos aguardando revisão.',actions,proposals});
 let calls=0;const e=new Engine({store,run:async()=>{calls++;throw Error('Não deve chamar novamente o modelo');}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'então faça',providerId:'p',externalFromUser:true});const run=await waitForTerminal(store,runId),m=t.messages.at(-1);assert.equal(run.state,'complete');assert.equal(calls,0);assert.ok(m.proposals.every(x=>x.state==='applied'));assert.ok(t.messages.find(x=>x.id==='pending').proposals.every(x=>x.state==='applied'&&x.appliedByMessageId===m.id));assert.equal(m.projectWork.checks.length,3);assert.ok(m.projectWork.checks.every(x=>x.state==='complete'));assert.match(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),/After/);assert.match(await fs.readFile(path.join(p.directory,'src','landing','Brand.css'),'utf8'),/blue/);}finally{e.dispose();}
}));
test('pending visual replay refuses stale or unproved files, unrelated goals, confirmation mode and remote projects',()=>fixture(async({p,t})=>{
 const c=require('../src/core/conversation-continuity.cjs');await fs.writeFile(path.join(p.directory,'index.html'),'original');
 const pol=policy.effective({}, {agentMode:'auto'}),proposal=(await projects.prepare(p,[{path:'index.html',content:'proposed'}]))[0],r=await auto.read(p,proposal);
 t.messages.push({id:'g',role:'user',text:'Melhore o layout da página'},{id:'p',role:'assistant',text:'Pendente.',proposals:[proposal],actions:[{kind:'read_file',path:proposal.path,state:'complete',automatic:true,output:r.output}]});
 const continued=c.resolve(t,'então faça');assert.ok(await auto.pendingVisualDelivery(pol,p,continued));
 assert.equal(await auto.pendingVisualDelivery({...pol,mode:'confirm'},p,continued),null);assert.equal(await auto.pendingVisualDelivery(pol,{...p,location:'ssh'},continued),null);assert.equal(await auto.pendingVisualDelivery(pol,p,{...continued,active:false}),null);
 await fs.writeFile(path.join(p.directory,'index.html'),'human update');assert.equal(await auto.pendingVisualDelivery(pol,p,continued),null);assert.equal(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),'human update');
 await fs.writeFile(path.join(p.directory,'index.html'),'original');t.messages.at(-1).actions=[];assert.equal(await auto.pendingVisualDelivery(pol,p,continued),null);
}));

test('a manually completed web delivery overrides old review prose and is not executed again',()=>{
 const c=require('../src/core/conversation-continuity.cjs'),t={messages:[{id:'g',role:'user',text:'Integre a logo na landing page'},{id:'done',role:'assistant',text:'Aguardando revisão. Resultado: edição não aplicada.',proposals:[{path:'index.html',state:'applied'}],actions:[],webDelivery:{state:'complete',steps:[{label:'Aplicar arquivos',state:'complete'},{label:'Testes do projeto',state:'skipped'},{label:'Build do projeto',state:'complete'}]}}]};
 assert.equal(c.resolve(t,'então faça').active,false);const status=c.executionStatus(c.resolve(t,'fez?'));assert.match(status,/arquivos foram aplicados/);assert.match(status,/Testes do projeto: não executado/);assert.match(status,/Build do projeto: concluído/);
});

test('visual recovery reads the imported SVG palette and normalizes only in-project references',()=>fixture(async f=>{
 const {p,store,t}=f;store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 const asset='public/assets/icon.svg';await fs.mkdir(path.join(p.directory,'public/assets'),{recursive:true});
 await fs.writeFile(path.join(p.directory,asset),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#12AABB" d="M0 0H24V24Z"/></svg>');
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Before</h1>');await fs.writeFile(path.join(p.directory,'style.css'),'h1{color:#9933ff}');
 let calls=0;const engine=new Engine({store,run:async(_pr,_key,m)=>{
  if(++calls===1){assert.match(m.at(-1).content,/12AABB/);return block('jubart-actions',[{kind:'read_file',path:path.join(p.directory,asset),reason:'Ler SVG da marca'}]);}
  if(calls===2){assert.match(m.at(-1).content,/Referência SVG verificada/);return block('jubart-actions',[{kind:'read_file',path:'./style.css',reason:'Consultar CSS'}]);}
  if(calls===3)return 'Vou ajustar a paleta.';
  assert.match(m.at(-1).content,/12AABB/);return block('jubart-files',[{path:'style.css',content:'h1{color:#12AABB}'}]);
 }});
 try{const {runId}=await engine.send({threadId:t.id,prompt:'Melhore a identidade visual da página com as cores da logo',providerId:'p'});const run=await waitForTerminal(store,runId);assert.equal(run.state,'complete',t.messages.at(-1).text);assert.equal(calls,4);assert.equal(t.messages.at(-1).proposals[0]?.state,'applied');assert.equal(await fs.readFile(path.join(p.directory,'style.css'),'utf8'),'h1{color:#12AABB}');assert.ok(t.messages.at(-1).actions.some(a=>a.path===asset&&a.state==='complete'));}finally{engine.dispose();}
}));
test('SVG recovery is read-only, rejects unsafe references and never escapes the project',()=>fixture(async({p,t,store})=>{
 const options={visualProject:p,knownPaths:['public/assets/icon.svg']};
 const readAction=value=>block('jubart-actions',[{kind:'read_file',path:value,reason:'Ler marca'}]);
 assert.equal(policy.parseActions(readAction('icon.svg'),options).actions[0].path,'public/assets/icon.svg');
 assert.equal(policy.parseActions(readAction('../icon.svg'),options).issue,'path');
 assert.equal(policy.parseActions(readAction(path.join(path.dirname(p.directory),'outside.svg')),options).issue,'path');
 assert.throws(()=>projects.parseProposal(block('jubart-files',[{path:'public/assets/icon.svg',content:'<svg/>'}])));
 await fs.writeFile(path.join(p.directory,'bad.svg'),'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');assert.equal((await auto.read(p,{path:'bad.svg'})).state,'unavailable');
 if(process.platform!=='win32'){const outside=path.join(path.dirname(p.directory),'outside.svg');await fs.writeFile(outside,'<svg xmlns="http://www.w3.org/2000/svg"/>');await fs.symlink(outside,path.join(p.directory,'linked.svg'));assert.equal((await auto.read(p,{path:'linked.svg'})).state,'unavailable');}
 const pol=policy.normalize({mode:'auto',projectContext:true});assert.equal(auto.canRead({kind:'read_file',path:'auth.svg'},pol,p,t,'Melhore a identidade visual'),false);assert.equal(auto.canRead({kind:'read_file',path:'icon.svg'},pol,{...p,location:'ssh'},t,'Melhore a identidade visual'),false);
}));

test('automatic visual recovery repairs a malformed file proposal without overwriting outside scope',()=>fixture(async({p,t,store})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Before</h1>');
 let calls=0;const engine=new Engine({store,run:async(_p,_k,m)=>{
  if(++calls===1)return block('jubart-files',[{path:'../index.html',content:'<h1>Bad</h1>'}]);
  if(calls===2){assert.match(m.at(-1).content,/proposta de arquivos não passou na validação/);throw Error('ETIMEDOUT');}
  return block('jubart-files',[{path:'index.html',content:'<h1>After</h1>'}]);
 }});
 try{const {runId}=await engine.send({threadId:t.id,prompt:'Melhore o visual da página',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete',t.messages.at(-1).text);assert.equal(calls,3);assert.equal(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),'<h1>After</h1>');assert.ok(t.messages.at(-1).projectWork.checks.every(c=>c.state==='complete'));}finally{engine.dispose();}
}));

test('asking why an action failed explains the previous evidence without model or losing the original goal',()=>fixture(async({p,store,t})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 t.messages.push({id:'goal',role:'user',text:'Melhore o visual da página'},{id:'failure',role:'assistant',text:'Solicitação de ação inválida; nenhuma ação inválida foi executada. O caminho deve ser relativo, permitido e pertencente ao projeto.',error:true,failure:{kind:'action_validation',issue:'path'},actions:[]});
 let calls=0;const engine=new Engine({store,run:async()=>{calls++;return 'Não deve chamar o modelo.';}});
 try{const {runId}=await engine.send({threadId:t.id,prompt:'por que falhou?',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete');assert.equal(calls,0);assert.match(t.messages.at(-1).text,/Motivo registrado/);assert.match(t.messages.at(-1).text,/caminho deve ser relativo/);assert.equal(t.messages.at(-1).localExecutionStatus,true);const continued=require('../src/core/conversation-continuity.cjs').resolve(t,'então faça');assert.equal(continued.goal,'Melhore o visual da página');assert.equal(continued.active,true);}finally{engine.dispose();}
}));
test('automatic local diagnostic feeds genuine terminal syntax failure to model and applies scoped correction',()=>fixture(async({p,store,t})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});await fs.mkdir(path.join(p.directory,'src'),{recursive:true});
 await fs.writeFile(path.join(p.directory,'src/main.js'),'const = ;');
 // Node executable discovery is independent of any model-controlled path.
 let calls=0;const engine=new Engine({store,run:async(_p,_k,m)=>{
  if(++calls===1)return block('jubart-actions',[{kind:'diagnose',check:'syntax',path:'src/main.js',reason:'Diagnosticar sintaxe do arquivo'}]);
  assert.match(m.at(-1).content,/SyntaxError/);assert.match(m.at(-1).content,/node --check/);
  if(calls===2)return block('jubart-files',[{path:'src/main.js',content:'const still = ;'}]);
  assert.match(m.at(-1).content,/sintaxe da proposta falhou/);assert.equal(await fs.readFile(path.join(p.directory,'src/main.js'),'utf8'),'const = ;');
  return block('jubart-files',[{path:'src/main.js',content:'const valid = true;'}]);
 }});
 try{const {runId}=await engine.send({threadId:t.id,prompt:'Corrija o erro na interface da página src/main.js',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete',t.messages.at(-1).text);assert.equal(calls,3);assert.ok(t.messages.at(-1).actions.some(x=>x.candidate&&x.state==='complete'));assert.ok(t.messages.at(-1).actions.some(x=>x.candidate&&x.state==='error'));const receipt=t.messages.at(-1).actions.find(x=>x.kind==='diagnose');assert.equal(receipt.automatic,true);assert.equal(receipt.state,'error');assert.ok(receipt.exitCode!==0);assert.equal(t.messages.at(-1).proposals[0].state,'applied');assert.equal(await fs.readFile(path.join(p.directory,'src/main.js'),'utf8'),'const valid = true;');}finally{engine.dispose();}
}));

test('authorized documentation updates do not need per-file review; source reads require explicit safe project paths',()=>fixture(async({p,store,t})=>{
 const pol=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 store.data.settings.agentPolicy=pol;
 await fs.mkdir(path.join(p.directory,'docs'));await fs.writeFile(path.join(p.directory,'docs','setup.md'),'# Original fixture');
 const [proposal]=await projects.prepare(p,[{path:'docs/setup.md',content:'# Guia atualizado'}]);
 assert.equal(auto.canEdit(pol,p,'Atualize a documentação docs/setup.md',[proposal],new Map()),false);
 assert.equal(auto.canEdit(pol,p,'Atualize a documentação docs/setup.md',[proposal],new Map([[proposal.path,proposal.hash]])),true);
 assert.equal(auto.canEdit(pol,p,'Não atualize a documentação',[proposal],new Map([[proposal.path,proposal.hash]])),false);
 for(const file of ['AGENTS.md','docs/AGENTS.md','docs/skills/setup.md','docs/security.md','.env','../README.md'])assert.equal(auto.documentationPath(file),false,file);
 assert.equal(auto.canRead({kind:'read_file',path:'app/Example.php'},pol,p,t,'Leia app/Example.php.'),true);
 assert.equal(auto.canRead({kind:'read_file',path:'app/Example.php'},pol,p,t,'Explique o projeto.'),false);
 assert.equal(auto.canRead({kind:'read_file',path:'app/auth.php'},pol,p,t,'Leia app/auth.php.'),false);
 assert.equal(auto.canRead({kind:'read_file',path:'app/Example.php'},pol,{...p,location:'ssh'},t,'Leia app/Example.php.'),false);
 let calls=0;const e=new Engine({store,run:async(_pr,_k,m)=>{calls++;if(calls===1)return 'Lendo o guia.\n'+block('jubart-actions',[{kind:'read_file',path:'docs/setup.md',reason:'Consultar versão atual'}]);assert.match(m.at(-1).content,/Original fixture/);return 'Guia atualizado.\n'+block('jubart-files',[{path:'docs/setup.md',content:'# Guia atualizado'}]);}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Atualize a documentação docs/setup.md',providerId:'p'});await wait(store,runId);const m=t.messages.at(-1);assert.equal(m.proposals[0].state,'applied');assert.equal(m.proposals[0].automatic,true);assert.equal(await fs.readFile(path.join(p.directory,'docs/setup.md'),'utf8'),'# Guia atualizado');assert.equal(m.webDelivery,undefined);assert.equal(calls,2);}finally{e.dispose();}
}));

test('automatic delivery validates and repairs supported JavaScript without a model-requested diagnosis',()=>fixture(async({p,store,t})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.mkdir(path.join(p.directory,'src'),{recursive:true});
 await fs.writeFile(path.join(p.directory,'src/main.js'),'const before = true;');
 let calls=0;const engine=new Engine({store,run:async(_p,_k,m)=>{
  if(++calls===1)return 'Vou editar.\n'+block('jubart-files',[{path:'src/main.js',content:'const broken = ;'}]);
  assert.match(m.at(-1).content,/sintaxe da proposta falhou/);
  assert.equal(await fs.readFile(path.join(p.directory,'src/main.js'),'utf8'),'const before = true;');
  return 'Aguardando aplicação manual.\n'+block('jubart-files',[{path:'src/main.js',content:'const after = true;'}]);
 }});
 try{const {runId}=await engine.send({threadId:t.id,prompt:'Melhore a interface em src/main.js',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete');const m=t.messages.at(-1);assert.equal(calls,2);assert.equal(await fs.readFile(path.join(p.directory,'src/main.js'),'utf8'),'const after = true;');assert.ok(m.actions.some(a=>a.candidate&&a.state==='error'));assert.ok(m.actions.some(a=>a.candidate&&a.state==='complete'));assert.doesNotMatch(m.text,/Aguardando aplicação manual/);assert.match(m.text,/alterado\(s\) e conferido/);assert.match(m.text,/sintaxe foi validada/);}finally{engine.dispose();}
}));

test('automatic creation repairs invalid JSON and checks ES modules against the proposed manifest before writing',()=>fixture(async({p,store,t})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 let calls=0;const engine=new Engine({store,run:async(_p,_k,m)=>{
  if(++calls===1)return block('jubart-files',[{path:'package.json',content:'{"type":"module",}'},{path:'src/main.js',content:'export const valid = true;'}]);
  assert.match(m.at(-1).content,/JSON inválido/);
  await assert.rejects(fs.access(path.join(p.directory,'package.json')));
  return block('jubart-files',[{path:'package.json',content:'{"type":"module"}'},{path:'src/main.js',content:'export const valid = true;'}]);
 }});
 try{const {runId}=await engine.send({threadId:t.id,prompt:'Crie uma aplicação JavaScript com módulos ES',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete',t.messages.at(-1).text);const m=t.messages.at(-1);assert.equal(calls,2);assert.equal(JSON.parse(await fs.readFile(path.join(p.directory,'package.json'),'utf8')).type,'module');assert.ok(m.proposals.every(f=>f.state==='applied'));assert.ok(m.actions.some(a=>a.candidate&&a.path==='package.json'&&a.state==='error'));assert.ok(m.actions.some(a=>a.candidate&&a.path==='src/main.js'&&a.state==='complete'));}finally{engine.dispose();}
}));

test('visual reference wording is a local editing intent, not just a request for advice',()=>{
 for(const q of ['quero o visual parecido com este site: https://orca.dev/','refaça a landing page','gostaria de uma interface mais moderna','quero o layout do projeto inspirado neste site','queria um design similar','preciso de uma aparência diferente','quero que o visual seja igaul a este: https://example.test/','deixe igual a esta pgaina no desgin: https://example.test/','quero que a interface fique mais limpa'])assert.equal(auto.webEditIntent(q),true,q);
 for(const q of ['quero saber como é o visual deste site','só analise o visual','compare o visual deste site','não quero o visual parecido com este site','não melhore a interface','como posso refazer o layout?','quero ver https://example.test/melhore/visual','não altere a página','não quero que o visual seja igaul a este','só analise a pgaina no desgin','compare o desgin com este site','quero que o visual seja explicado','quero ver https://example.test/pgaina/desgin'])assert.equal(auto.webEditIntent(q),false,q);
});
test('automatic reference-based redesign writes the CSS and serves fresh verified static content',()=>fixture(async({p,store,t,previews})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.writeFile(path.join(p.directory,'index.html'),'<!doctype html><link rel="stylesheet" href="style.css"><h1>Original</h1>');
 await fs.writeFile(path.join(p.directory,'style.css'),'h1{color:black}');
 let calls=0;const e=new Engine({store,openStaticPreview:(key,project,b)=>previews.start(key,project,b),run:async(_p,_k,m)=>{calls++;assert.match(m.at(-1).content,/color:black/);return block('jubart-files',[{path:'style.css',content:'h1{color:teal}'}]);}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'quero o visual parecido com este site: https://orca.dev/',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete');const m=t.messages.at(-1);assert.equal(calls,1);assert.equal(m.proposals[0].state,'applied');assert.equal(m.proposals[0].automatic,true);assert.equal(m.webDelivery.state,'complete');assert.ok(m.projectWork.checks.every(x=>x.state==='complete'));assert.equal(await (await fetch(previews.public()[m.id].url+'style.css')).text(),'h1{color:teal}');}finally{e.dispose();}
}));
test('automatic local visual edits recognize informal spelling and conditional phrasing without review of the CSS',()=>fixture(async({p,store,t,previews})=>{
 t.agentMode='auto';t.agentAutoLocal=true;t.agentAutoScope='project-edit';
 await fs.writeFile(path.join(p.directory,'index.html'),'<!doctype html><link rel="stylesheet" href="style.css"><h1>Fixture</h1>');
 await fs.writeFile(path.join(p.directory,'style.css'),'h1{color:black}');
 let calls=0;const e=new Engine({store,openStaticPreview:(key,project,b)=>previews.start(key,project,b),run:async(_p,_k,m)=>{calls++;assert.match(m.at(-1).content,calls===1?/color:black/:/color:teal/);return block('jubart-files',[{path:'style.css',content:calls===1?'h1{color:teal}':'h1{color:navy}'}]);}});
 try{
  for(const prompt of ['quero que o visual seja igaul a este: https://example.test/','deixe igual a esta pgaina no desgin: https://example.test/']){
   const {runId}=await e.send({threadId:t.id,prompt,providerId:'p',externalFromUser:true});assert.equal((await waitForTerminal(store,runId)).state,'complete');
   const m=t.messages.at(-1),file=m.proposals[0];assert.equal(file.state,'applied',m.text);assert.equal(file.automatic,true);assert.equal(m.webDelivery.state,'complete');assert.ok(m.projectWork.checks.every(x=>x.state==='complete'));assert.ok(!m.actions.some(a=>a.state==='review'));
   assert.equal(await (await fetch(previews.public()[m.id].url+'style.css')).text(),calls===1?'h1{color:teal}':'h1{color:navy}');
  }
  assert.equal(calls,2);
 }finally{e.dispose();}
}));
test('automatic interface edits are verified even if a runtime is declared, without executing its scripts',()=>fixture(async({p,store,t,previews})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.writeFile(path.join(p.directory,'index.html'),'<!doctype html><link rel="stylesheet" href="style.css"><h1>Original</h1>');
 await fs.writeFile(path.join(p.directory,'style.css'),'h1{color:black}');
 await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({scripts:{build:'node build.js',test:'node test.js'}}));
 const e=new Engine({store,openStaticPreview:(key,project,b)=>previews.start(key,project,b),run:async()=>block('jubart-files',[{path:'style.css',content:'h1{color:teal}'}])});
 try{const {runId}=await e.send({threadId:t.id,prompt:'quero o visual parecido com este site: https://orca.dev/',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete');const m=t.messages.at(-1);assert.equal(m.proposals[0].state,'applied');assert.equal(m.webDelivery.state,'review');assert.ok(m.projectWork.checks.every(x=>x.state==='complete'));assert.equal(m.webDelivery.steps.find(x=>x.label==='Build do projeto').state,'review');assert.equal(m.webDelivery.steps.find(x=>x.label==='Prévia HTTP local').state,'unavailable');assert.equal(previews.public()[m.id],undefined);assert.equal(store.data.testRuns.length,0);}finally{e.dispose();}
}));

test('a new visual reference continues the user goal, without replaying an old proposal',()=>{
 const continuity=require('../src/core/conversation-continuity.cjs'),thread={messages:[
  {role:'user',id:'goal',text:'quero o visual parecido com este site: https://example.test/'},
  {role:'assistant',text:'Visual atualizado.',proposals:[{path:'src/landing/JubartBrand.css',state:'applied'}]}
 ]};
 const prompt='na verdade, eu quero igual a essa: https://example.org/';
 const c=continuity.resolve(thread,prompt);assert.equal(c.visualRefinement,true);assert.equal(c.active,false);assert.equal(auto.webEditIntent(c.intent),true);assert.match(c.intent,/nova referência/);
 assert.equal(continuity.resolve({messages:[...thread.messages,{role:'user',text:'Explique o banco de dados'}]},prompt).visualRefinement,false);
 assert.equal(continuity.resolve(thread,'não quero igual a essa: https://example.org/').visualRefinement,false);
 assert.equal(auto.webEditIntent('quero efeito pararax'),true);
 assert.equal(continuity.resolve(thread,'quero igaul a essa: https://example.org/').visualRefinement,true);
});
test('automatic follow-up uses the new visual reference and obtains current CSS before applying',()=>fixture(async({p,store,t})=>{
 t.agentMode='auto';t.agentAutoLocal=true;t.agentAutoScope='project-edit';
 await fs.mkdir(path.join(p.directory,'src','landing'),{recursive:true});
 await fs.writeFile(path.join(p.directory,'src/landing/JubartBrand.css'),'h1{color:navy}');
 t.messages.push({role:'user',id:'goal',text:'quero o visual parecido com este site: https://example.test/'},{role:'assistant',text:'Visual atualizado.',proposals:[{path:'src/landing/JubartBrand.css',state:'applied'}]});
 let calls=0;const e=new Engine({store,run:async(_p,_k,m)=>{calls++;assert.match(m.at(-1).content,/color:navy/);assert.match(m.at(-1).content,/referência do pedido atual substitui a anterior/i);return block('jubart-files',[{path:'src/landing/JubartBrand.css',content:'h1{color:teal}'}]);}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'na verdade, eu quero igual a essa: https://example.org/',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete',t.messages.at(-1).text);assert.equal(calls,1);assert.equal(t.messages.at(-1).proposals[0].state,'applied');assert.equal(t.messages.at(-1).proposals[0].automatic,true);assert.equal(await fs.readFile(path.join(p.directory,'src/landing/JubartBrand.css'),'utf8'),'h1{color:teal}');}finally{e.dispose();}
}));
test('automatic edit retries the proposed file when unrelated context exhausted the read budget',()=>fixture(async({p,store,t})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.mkdir(path.join(p.directory,'src','landing'),{recursive:true});
 const unrelated='/* Unrelated marker '+ 'a'.repeat(20000)+' */',target='/* Target marker '+ 'b'.repeat(18000)+' */\nh1{color:black}';
 await fs.writeFile(path.join(p.directory,'extra.css'),unrelated);
 await fs.writeFile(path.join(p.directory,'src/landing/JubartBrand.css'),target);
 let calls=0;const e=new Engine({store,run:async(_p,_k,m)=>{
  calls++;
  if(calls===1)return block('jubart-actions',[{kind:'read_file',path:'extra.css',reason:'Ler estilos auxiliares'},{kind:'read_file',path:'src/landing/JubartBrand.css',reason:'Ler marca'}]);
  if(calls===2){assert.match(m.at(-1).content,/Limite de contexto automático atingido/);assert.doesNotMatch(m.at(-1).content,/Target marker/);return block('jubart-files',[{path:'src/landing/JubartBrand.css',content:'h1{color:gray}'}]);}
  assert.match(m.at(-1).content,/Target marker/);assert.doesNotMatch(m.at(-1).content,/Unrelated marker/);assert.equal(await fs.readFile(path.join(p.directory,'src/landing/JubartBrand.css'),'utf8'),target);
  return block('jubart-files',[{path:'src/landing/JubartBrand.css',content:target.replace('color:black','color:teal')}]);
 }});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Melhore a interface',providerId:'p'});assert.equal((await waitForTerminal(store,runId)).state,'complete',t.messages.at(-1).text);const m=t.messages.at(-1);assert.equal(calls,3);assert.equal(m.proposals[0].state,'applied');assert.equal(m.proposals[0].automatic,true);assert.equal(await fs.readFile(path.join(p.directory,'src/landing/JubartBrand.css'),'utf8'),target.replace('color:black','color:teal'));assert.ok(m.actions.some(a=>a.path==='src/landing/JubartBrand.css'&&a.state==='unavailable'));assert.ok(m.actions.some(a=>a.path==='src/landing/JubartBrand.css'&&a.state==='complete'));}finally{e.dispose();}
}));

test('automatic direct link requests return a freshly verified local preview without consuming a model call',()=>fixture(async({p,store,t,previews})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>First result</h1>');
 let calls=0;const e=new Engine({store,openStaticPreview:(key,p,b,options)=>previews.start(key,p,b,options),run:async()=>{calls++;throw Error('Link retrieval must not consume a model call.');}});
 try{
  const first=await e.send({threadId:t.id,prompt:'execute o projeto',providerId:'p'});assert.equal((await waitForTerminal(store,first.runId)).state,'complete');const m=t.messages.at(-1),url=previews.public()[m.id].url;assert.match(await(await fetch(url)).text(),/First result/);assert.equal(m.webDelivery.state,'complete');assert.match(m.text,/link abaixo/);
  await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Second result</h1>');
  const second=await e.send({threadId:t.id,prompt:'me de o link do proejto',providerId:'p'});assert.equal((await waitForTerminal(store,second.runId)).state,'complete');const latest=t.messages.at(-1),next=previews.public()[latest.id];assert.match(await(await fetch(next.url)).text(),/Second result/);assert.equal(previews.public()[m.id],undefined);assert.equal(latest.webDelivery.autoOpen,false);assert.equal(calls,0);
 }finally{e.dispose();}
}));
test('a direct link request does not fabricate a URL or execute an unapproved runtime',()=>fixture(async({p,store,t,previews})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Runtime fixture</h1>');
 await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({scripts:{dev:'node server.js',build:'node build.js'}}));
 let calls=0,available=null;const e=new Engine({store,openStaticPreview:(key,p,b,options)=>previews.start(key,p,b,options),resolveLivePreview:async()=>available,run:async()=>{calls++;throw Error('Not a model task.');}});
 try{
  const one=await e.send({threadId:t.id,prompt:'execute e me de o link',providerId:'p'});assert.equal((await waitForTerminal(store,one.runId)).state,'complete');const m=t.messages.at(-1);assert.equal(m.webDelivery.state,'review');assert.equal(m.webDelivery.observedURL,undefined);assert.equal(previews.public()[m.id],undefined);
  available={url:'http://127.0.0.1:3210/',status:200,observedAt:new Date().toISOString()};
  const two=await e.send({threadId:t.id,prompt:'me de o link do projeto',providerId:'p'});assert.equal((await waitForTerminal(store,two.runId)).state,'complete');const n=t.messages.at(-1);assert.equal(n.webDelivery.observedURL,available.url);assert.equal(n.webDelivery.state,'complete');assert.match(n.webDelivery.detail,/não comprova um novo build/);assert.equal(calls,0);assert.equal(store.data.testRuns.length,0);
 }finally{e.dispose();}
}));

test('natural direct delivery wording is recognized without turning unrelated prompts into executions',()=>{
 for(const q of ['quero que vc execute e me de o link para eu vwer o resultado final','quero que você execute o projeto e me passe o link para visualizar','quero o link do projeto','me dê o endereço para ver o resultado final','rode o projeto'])assert.equal(auto.previewDeliveryIntent(q),true,q);
 for(const q of ['não execute o projeto','explique como executar o projeto','crie uma página e me de o link','execute comandos arbitrários e me de o link','quero que vc execute uma alteração no projeto'])assert.equal(auto.previewDeliveryIntent(q),false,q);
});
test('explicit natural preview request enters the local delivery flow without asking the model',()=>fixture(async({p,store,t,previews})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Needs build</h1>');
 await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({scripts:{build:'node fixture.cjs'}}));
 let calls=0,launches=0;
 const e=new Engine({store,openStaticPreview:(key,p,b,options)=>previews.start(key,p,b,options),resolveLivePreview:async()=>null,launchRequestedPreview:async(project,{key,steps,threadId})=>{
  launches++;assert.equal(project.id,p.id);await fs.mkdir(path.join(p.directory,'dist'),{recursive:true});await fs.writeFile(path.join(p.directory,'dist/index.html'),'<h1>Verified fixture</h1>');
  await previews.start(key,p,true,{replaceGroup:threadId});steps.push({label:'Prévia HTTP local',state:'complete',detail:'HTTP 200'});return {state:'complete',detail:'Prévia verificada.'};
 },run:async()=>{calls++;throw Error('Direct preview is local.');}});
 try{
  const question='quero que vc execute e me de o link para eu vwer o resultado final';
  const first=await e.send({threadId:t.id,prompt:question,providerId:'p'});await waitForTerminal(store,first.runId);assert.equal(launches,0);assert.equal(t.messages.at(-1).webDelivery.state,'review');
  const second=await e.send({threadId:t.id,prompt:question,providerId:'p',externalFromUser:true});await waitForTerminal(store,second.runId);const m=t.messages.at(-1);assert.equal(m.webDelivery.state,'complete');assert.match(await(await fetch(previews.public()[m.id].url)).text(),/Verified fixture/);assert.equal(launches,1);assert.equal(calls,0);
 }finally{e.dispose();}
}));

test('validation delivery follow-up inherits an explicit preview goal but does not start an unrelated task',()=>{
 const previous='quero que vc execute e me de o link para eu vwer o resultado final';
 assert.equal(auto.validationDeliveryIntent('mas vc quem tem que validar tudo, vc tem que me emntregar só o resulyado fional',previous),true);
 assert.equal(auto.validationDeliveryIntent('Valide o projeto e me entregue o resultado final',''),true);
 assert.equal(auto.validationDeliveryIntent('como validar e entregar o resultado do projeto',previous),false);
 assert.equal(auto.validationDeliveryIntent('não valide o projeto, me dê o resultado',previous),false);
 assert.equal(auto.validationDeliveryIntent('valide tudo e me entregue o resultado final','Explique o banco de dados'),false);
 assert.equal(auto.validationDeliveryIntent('Crie uma landing page, valide tudo e me entregue o resultado final',previous),false);
});

test('automatic follow-up retries the same request after a provider timeout; terminal failure is not complete',()=>fixture(async({p,store,t})=>{
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Old</h1>');
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 let calls=0;
 const e=new Engine({store,run:async()=>{calls++;if(calls===1)return 'Vou consultar.\n'+block('jubart-actions',[{kind:'read_file',path:'index.html',reason:'Conferir HTML'}]);if(calls===2)throw Object.assign(Error('Tempo limite do provedor.'),{code:'ETIMEDOUT'});return block('jubart-files',[{path:'index.html',content:'<h1>New</h1>'}]);}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Melhore o visual da página HTML',providerId:'p'});await waitForTerminal(store,runId);assert.ok(calls>=3);assert.equal(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),'<h1>New</h1>');assert.ok(t.messages.at(-1).activity.events.some(x=>x.phase==='provider_retry'));}finally{e.dispose();}
}));
test('form blocks changes until explicit answers, and same conversation gets the answers',()=>fixture(async({p,store,t})=>{
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 const spec={version:1,title:'Estilo',fields:[{id:'name',label:'Nome',type:'text',required:true}]};
 let calls=0,context='';const e=new Engine({store,run:async(_p,_k,ms)=>{calls++;context=JSON.stringify(ms);return calls===1?'Escolha o título.\n'+block('jubart-form',spec):'Resposta recebida.';}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Crie um formulário dinâmico para configurar a página',providerId:'p'});await waitForTerminal(store,runId);
 const m=t.messages.at(-1);assert.equal(m.forms[0].state,'pending');assert.equal(m.proposals.length,0);assert.equal(m.actions.length,0);assert.doesNotMatch(m.text,/jubart-form/);
 const f=m.forms[0];f.answers=require('../src/core/chat-forms.cjs').answers(f,{name:'Projeto Marinho'});f.state='submitted';
 const next=await e.send({threadId:t.id,prompt:'continue',providerId:'p',formContext:{formTitle:f.title,answers:f.answers},formOrigin:{messageId:m.id,formId:f.id}});await waitForTerminal(store,next.runId);
 assert.match(context,/Projeto Marinho/);assert.equal(t.messages.filter(x=>x.formOrigin).length,1);
 }finally{e.dispose();}
}));

test('exhausted follow-up timeout reports error and does not claim files written',()=>fixture(async({p,store,t})=>{
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Old</h1>');
 store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 let calls=0;const e=new Engine({store,run:async()=>{if(++calls===1)return 'Vou conferir.\n'+block('jubart-actions',[{kind:'read_file',path:'index.html',reason:'Conferir HTML'}]);throw Object.assign(Error('Tempo limite do provedor.'),{code:'ETIMEDOUT'});}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Melhore o visual da página HTML',providerId:'p'});const run=await waitForTerminal(store,runId);assert.equal(run.state,'error');assert.equal(calls,3);const m=t.messages.at(-1);assert.equal(m.error,true);assert.equal(m.proposals.length,0);assert.match(m.text,/Tempo limite/);assert.equal(await fs.readFile(path.join(p.directory,'index.html'),'utf8'),'<h1>Old</h1>');}finally{e.dispose();}
}));

test('combined web edit and delivery request recognizes the reported wording without triggering for advice or negation',()=>{
 for(const q of ['quero que altere a landipage para algo mais mderno e ao final execute para mim','melhore a interface e depois valide','Crie uma landing page e me dê o link'])assert.equal(auto.combinedDeliveryIntent(q),true,q);
 for(const q of ['melhore a interface','não execute o projeto e altere a página','explique como editar o site e executar','altere a página mas não execute','execute comandos arbitrários'])assert.equal(auto.combinedDeliveryIntent(q),false,q);
});
test('explicit automatic edit continues to build and preview via the same local delivery callback',()=>fixture(async({p,store,t,previews})=>{
 const web=require('../src/core/web-delivery.cjs');store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});
 await fs.writeFile(path.join(p.directory,'index.html'),'<h1>Old</h1>');await fs.writeFile(path.join(p.directory,'style.css'),'h1{color:black}');await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({scripts:{build:'vite build'}}));
 let launched=0;const e=new Engine({store,openStaticPreview:(key,p,b)=>previews.start(key,p,b),run:async()=>block('jubart-files',[{path:'style.css',content:'h1{color:teal}'}]),launchRequestedPreview:async(project,opts)=>{launched++;assert.equal(opts.validate,true);assert.equal(await fs.readFile(path.join(project.directory,'style.css'),'utf8'),'h1{color:teal}');const build=(await web.buildTasks(project)).find(x=>x.kind==='build');assert.equal(web.automaticallyAuthorized(build,opts.automaticFingerprints),true);opts.steps.push({label:'Build do projeto',state:'complete',detail:'Fixture'});return {state:'complete',detail:'Prévia verificada fixture'};}});
 try{const {runId}=await e.send({threadId:t.id,prompt:'Melhore a landing page e ao final execute para mim',providerId:'p',externalFromUser:true});assert.equal((await waitForTerminal(store,runId)).state,'complete');assert.equal(launched,1);assert.equal(t.messages.at(-1).webDelivery.state,'complete');assert.match(t.messages.at(-1).text,/Prévia verificada fixture/);}
 finally{e.dispose();}
}));
test('one-shot authorization only covers existing unchanged test and build plans, not dependencies or remote',()=>fixture(async({p})=>{
 const web=require('../src/core/web-delivery.cjs');await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({scripts:{build:'vite build'},dependencies:{vite:'^6.0.0'}}));
 const hashes=await web.automaticTaskFingerprints(p);const plans=await web.buildTasks(p),build=plans.find(x=>x.kind==='build');assert.equal(web.automaticallyAuthorized(build,hashes),true);assert.equal(web.automaticallyAuthorized({...build,kind:'dependencies'},hashes),false);
 await fs.writeFile(path.join(p.directory,'package.json'),JSON.stringify({scripts:{build:'vite build --mode changed'}}));assert.equal(web.automaticallyAuthorized((await web.buildTasks(p)).find(x=>x.kind==='build'),hashes),false);
 assert.deepEqual(await web.automaticTaskFingerprints({...p,location:'ssh'}),[]);
}));
