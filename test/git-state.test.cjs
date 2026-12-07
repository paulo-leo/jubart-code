'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const run=require('node:util').promisify(require('node:child_process').execFile);
const git=require('../src/core/git-delivery.cjs');
async function fixture(fn){
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-git-state-test-'));
 try{await fn({directory:await fs.realpath(directory)});}finally{await fs.rm(directory,{recursive:true,force:true});}
}
test('pasta sem Git é estado normal em histórico e entrega, sem inicializar repositório',async t=>{
 if(!await git.findLocalProgram('git'))return t.skip('Git ausente');
 await fixture(async p=>{
  for(const read of [git.timeline,git.inspectState]){const r=await read(p);assert.equal(r.state,'not-initialized');assert.equal(r.value,null);assert.match(r.message,/ainda não possui/);assert.doesNotMatch(r.message,/fatal|Command failed/);}
  await assert.rejects(fs.lstat(path.join(p.directory,'.git')), {code:'ENOENT'});
 });
});
test('Git sem commits e histórico com commit são estados disponíveis',async t=>{
 const exe=await git.findLocalProgram('git');if(!exe)return t.skip('Git ausente');
 await fixture(async p=>{
  await run(exe,['init','-b','main','--template='],{cwd:p.directory});
  assert.deepEqual(await git.timeline(p),{state:'ready',value:[]});
  assert.equal((await git.inspectState(p)).value.branch,'main');
  await run(exe,['-c','user.name=Fixture','-c','user.email=fixture@example.test','-c','core.hooksPath='+os.devNull,'commit','--allow-empty','-m','Fixture'],{cwd:p.directory});
  const r=await git.timeline(p);assert.equal(r.state,'ready');assert.equal(r.value[0].title,'Fixture');
  await fs.mkdir(path.join(p.directory,'nested'));
  assert.equal((await git.timeline({directory:path.join(p.directory,'nested')})).state,'outside-root');
 });
});
test('falhas reais e contexto SSH não são confundidos com repositório ausente',async()=>{
 await fixture(async p=>{
  assert.equal((await git.timeline(p,{resolve:async()=>null})).state,'not-installed');
  assert.equal((await git.timeline({...p,location:'ssh'})).state,'remote');
  const options={resolve:async()=>'/fixture/git',run:async()=>{throw Object.assign(Error('Command failed: fixture private details'),{code:128,stderr:'fatal: not a git repository'});}};
  assert.equal((await git.timeline(p,options)).state,'not-initialized');
  await fs.mkdir(path.join(p.directory,'.git'));
  assert.equal((await git.timeline(p,options)).state,'unavailable');
  const r=await git.timeline(p,{...options,run:async()=>{throw Object.assign(Error('Command failed: private details'),{code:128,stderr:'fatal: dubious ownership'});}});
  assert.equal(r.state,'unavailable');assert.doesNotMatch(r.message,/private details|Command failed|fatal/);
 });
});

test('initialization is local, idempotent, and refuses nested or remote projects',async t=>{
 if(!await git.findLocalProgram('git'))return t.skip('Git ausente');
 await fixture(async p=>{
  const initialized=await git.initialize(p);assert.equal(initialized.created,true);assert.equal(initialized.git.branch,'main');assert.equal(initialized.git.remote,null);assert.equal(initialized.git.head,'');
  assert.equal((await git.initialize(p)).created,false);
  await fs.mkdir(path.join(p.directory,'nested'));await assert.rejects(()=>git.initialize({directory:path.join(p.directory,'nested')}),/raiz/);
  await assert.rejects(()=>git.initialize({...p,location:'ssh'}),/SSH/);
 });
});
test('origin and selected local staging are constrained, no network, no protected files or changed hashes',async t=>{
 if(!await git.findLocalProgram('git'))return t.skip('Git ausente');
 await fixture(async p=>{
  await git.initialize(p);await fs.writeFile(path.join(p.directory,'README.md'),'Example');
  await fs.writeFile(path.join(p.directory,'.gitignore'),'node_modules/\n');
  await fs.writeFile(path.join(p.directory,'.env'),'PASSWORD=fixture-private-value');
  await fs.writeFile(path.join(p.directory,'private.txt'),'password: fixture-private-value');
  const g=await git.setOrigin(p,'https://github.com/example/fixture.git');assert.equal(g.repository,'example/fixture');
  await assert.rejects(()=>git.setOrigin(p,'https://github.com/example/other.git'),/já existe/);
  await assert.rejects(()=>git.setOrigin(p,'https://user:password@example.com/repo'),/HTTPS/);
  let list=await git.stageInventory(p);assert.deepEqual(list.files.map(x=>x.path).sort(),['.gitignore','README.md']);await fs.writeFile(path.join(p.directory,'README.md'),'changed');
  await assert.rejects(()=>git.stageSelected(p,list.files),/alterado/);list=await git.stageInventory(p);
  const staged=await git.stageSelected(p,list.files);assert.deepEqual(staged.staged.sort(),['.gitignore','README.md']);assert.equal(staged.head,'');
  await assert.rejects(()=>git.stageSelected(p,[{path:'.env',hash:'0'.repeat(64)}]),/fora da lista/);
 });
});
test('only an explicit direct publication or init request triggers local Git preparation',()=>{
 for(const q of ['Publique este projeto no GitHub','git init','git push','Inicialize o Git'])assert.equal(git.publicationIntent(q),true,q);
 for(const q of ['Por que não publicou?','Como publicar no GitHub?','Não publique no GitHub','Faça um resumo sobre GitHub','O que é Git?'])assert.equal(git.publicationIntent(q),false,q);
});
test('automatic chat prepares Git from the direct request with a real receipt; no files are sent',async t=>{
 if(!await git.findLocalProgram('git'))return t.skip('Git ausente');
 await fixture(async p=>{
  const {Store}=require('../src/core/store.cjs'),{Engine}=require('../src/core/engine.cjs'),policy=require('../src/core/agent-policy.cjs'),projects=require('../src/core/projects.cjs');
  const project=await projects.createProject(p.directory,'Project fixture'),store=new Store(path.join(p.directory,'store'));await store.load();store.data.projects.push(project);store.data.providers.push({id:'p',name:'fixture',kind:'openai',model:'fixture'});const thread={id:'t',projectId:project.id,title:'Fixture',context:[],messages:[]};store.data.threads.push(thread);store.data.settings.agentPolicy=policy.normalize({mode:'auto',autoLocal:true,autoLocalScope:'project-edit'});let calls=0;
  const engine=new Engine({store,run:async(_p,_k,ms)=>{calls++;assert.match(ms.at(-1).content,/Entrega Git/);assert.match(ms.at(-1).content,/\\?"created\\?":true/);return 'Repositório local inicializado; configure o destino.';}});
  try{const {runId}=await engine.send({threadId:'t',prompt:'Publique o projeto no GitHub',providerId:'p',externalFromUser:true});for(let i=0;i<150&&['queued','running'].includes(store.data.runs.find(x=>x.id===runId)?.state);i++)await new Promise(r=>setTimeout(r,20));const m=thread.messages.at(-1);assert.equal(store.data.runs.find(x=>x.id===runId).state,'complete',m.text);assert.equal(m.gitPreparation.created,true);assert.equal(m.actions.find(x=>x.kind==='git_init').state,'complete');assert.equal((await git.inspectState(project)).value.remote,null);assert.equal(calls,1);}finally{engine.dispose();}
 });
});

test('Git workspace exposes real branches, stage, history and reviewed local branch operations',async t=>{
 const exe=await git.findLocalProgram('git');if(!exe)return t.skip('Git ausente');
 await fixture(async p=>{
  await git.initialize(p);const local=args=>run(exe,args,{cwd:p.directory});
  await local(['config','user.name','Fixture']);await local(['config','user.email','fixture@example.test']);
  await fs.writeFile(path.join(p.directory,'README.md'),'Original');
  let w=(await git.workspace(p)).value;assert.equal(w.branch,'main');assert.equal(w.history.length,0);assert.equal(w.inventory.files[0].path,'README.md');
  await git.stageSelected(p,w.inventory.files);
  w=(await git.workspace(p)).value;assert.deepEqual(w.staged,['README.md']);
  assert.deepEqual(JSON.parse(git.commitSuggestionContext(w)),{branch:'main',staged:['README.md']});
  assert.equal(git.commitSuggestion('feat: adicionar README\nextra'),'feat: adicionar README');
  await git.execute(p,await git.prepare(p,'unstage',{files:['README.md']}));assert.equal(await fs.readFile(path.join(p.directory,'README.md'),'utf8'),'Original');
  await git.stageSelected(p,(await git.stageInventory(p)).files);
  await git.execute(p,await git.prepare(p,'commit',{message:'Initial fixture'}));
  await git.execute(p,await git.prepare(p,'branch',{name:'feature/demo'}));
  w=(await git.workspace(p)).value;assert.equal(w.branch,'feature/demo');assert.deepEqual(w.branches.map(b=>b.name).sort(),['feature/demo','main']);
  await fs.writeFile(path.join(p.directory,'README.md'),'Modified');
  await assert.rejects(()=>git.prepare(p,'switch',{name:'main'}),/alterações locais/);
  await fs.writeFile(path.join(p.directory,'README.md'),'Original');
  await git.execute(p,await git.prepare(p,'rename',{name:'feature/demo',newName:'feature/renamed'}));
  assert.equal((await git.inspect(p)).branch,'feature/renamed');
  await assert.rejects(()=>git.prepare(p,'delete',{name:'feature/renamed'}),/atual/);
  await git.execute(p,await git.prepare(p,'switch',{name:'main'}));
  await git.execute(p,await git.prepare(p,'delete',{name:'feature/renamed'}));
  w=(await git.workspace(p)).value;assert.equal(w.branch,'main');assert.deepEqual(w.branches.map(b=>b.name),['main']);assert.equal(w.history[0].title,'Initial fixture');
  await assert.rejects(()=>git.prepare(p,'switch',{name:'--force'}),/inválido/);
  assert.throws(()=>git.commitSuggestionContext({...w,staged:['.env'],stagedUnsafe:true}),/seguros/);
 });
});

test('fetch and fast-forward pull check origin and preserve a dirty worktree, without network',async t=>{
 const exe=await git.findLocalProgram('git');if(!exe)return t.skip('Git ausente');
 await fixture(async p=>{
  const local=args=>run(exe,args,{cwd:p.directory});await git.initialize(p);
  await local(['config','user.name','Fixture']);await local(['config','user.email','fixture@example.test']);
  await local(['commit','--allow-empty','-m','Initial']);
  await git.setOrigin(p,'https://github.com/example/fixture.git');
  await local(['switch','-c','fixture-remote']);await fs.writeFile(path.join(p.directory,'README.md'),'new');
  await local(['add','README.md']);await local(['commit','-m','New remote commit']);const target=(await local(['rev-parse','HEAD'])).stdout.trim();
  await local(['switch','main']);let fetches=0;
  const options={resolve:git.findLocalProgram,run:async(program,args,opts)=>{
   if(args.includes('fetch')){fetches++;assert.ok(args.includes('--no-recurse-submodules'));assert.ok(args.includes('refs/heads/main:refs/remotes/origin/main'));assert.ok(!args.includes('--force'));await local(['update-ref','refs/remotes/origin/main',target]);return {stdout:'Simulated remote',stderr:''};}
   return run(program,args,opts);
  }};
  await git.execute(p,await git.prepare(p,'fetch',{},options),options);
  assert.notEqual((await git.inspect(p)).head,target);
  await fs.writeFile(path.join(p.directory,'local.txt'),'Local changes');
  await assert.rejects(()=>git.prepare(p,'pull',{},options),/alterações locais/);
  await fs.unlink(path.join(p.directory,'local.txt'));
  await git.execute(p,await git.prepare(p,'pull',{},options),options);
  assert.equal((await git.inspect(p)).head,target);assert.equal(await fs.readFile(path.join(p.directory,'README.md'),'utf8'),'new');assert.equal(fetches,2);
 });
});

test('Git inspector observes unstaged, staged, new and deleted files and safely previews textual diffs',async t=>{
 const exe=await git.findLocalProgram('git');if(!exe)return t.skip('Git ausente');
 await fixture(async p=>{
  const local=args=>run(exe,args,{cwd:p.directory});await git.initialize(p);await local(['config','user.name','Fixture']);await local(['config','user.email','fixture@example.test']);
  await fs.writeFile(path.join(p.directory,'README.md'),'Original\n');await fs.writeFile(path.join(p.directory,'delete.txt'),'Delete me\n');
  await git.stageSelected(p,(await git.stageInventory(p)).files);await git.execute(p,await git.prepare(p,'commit',{message:'Initial fixture'}));
  await fs.writeFile(path.join(p.directory,'README.md'),'Modified\n');await fs.writeFile(path.join(p.directory,'new.txt'),'New file\n');await fs.unlink(path.join(p.directory,'delete.txt'));await fs.writeFile(path.join(p.directory,'.env'),'FIXTURE=local');
  let g=(await git.workspace(p)).value;assert.equal(g.changes.files.find(f=>f.path==='README.md').worktree,'M');assert.ok(g.changes.files.find(f=>f.path==='new.txt').untracked);assert.equal(g.changes.files.find(f=>f.path==='delete.txt').worktree,'D');assert.ok(!g.changes.files.some(f=>f.path==='.env'));assert.ok(g.changes.skipped>=1);
  const diff=await git.fileDiff(p,'README.md');assert.match(diff.text,/-Original/);assert.match(diff.text,/\+Modified/);assert.match((await git.fileDiff(p,'new.txt')).text,/\+New file/);assert.match((await git.fileDiff(p,'delete.txt')).text,/-Delete me/);
  await assert.rejects(()=>git.fileDiff(p,'.env'));await assert.rejects(()=>git.fileDiff(p,'../README.md'));
  const selected=g.inventory.files.filter(f=>['README.md','delete.txt'].includes(f.path));assert.equal(selected.length,2);assert.equal(selected.find(x=>x.path==='delete.txt').deleted,true);
  await git.stageSelected(p,selected);g=(await git.workspace(p)).value;assert.equal(g.changes.files.find(f=>f.path==='README.md').index,'M');assert.equal(g.changes.files.find(f=>f.path==='delete.txt').index,'D');assert.match((await git.fileDiff(p,'README.md',true)).text,/\+Modified/);
  await fs.writeFile(path.join(p.directory,'config.txt'),'password=secretfixture123\n');await assert.rejects(()=>git.fileDiff(p,'config.txt'),/credencial/);
 });
});
