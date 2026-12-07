'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {Teams}=require('../src/core/plugins/teams/index.cjs'),T=require('../src/core/plugins/teams/transport.cjs'),{Store}=require('../src/core/store.cjs'),projects=require('../src/core/projects.cjs');
async function until(fn,msg='Tempo excedido'){for(let i=0;i<150;i++){if(fn())return;await new Promise(r=>setTimeout(r,20));}throw Error(msg);}
test('Convite é estrito, temporário, opaco e preserva dados de conexão',()=>{
 const v={version:1,groupId:T.randomId(),inviteId:T.randomId(),key:T.randomKey().toString('base64url'),host:'127.0.0.1',port:24561,expiresAt:Date.now()+60000};assert.deepEqual(T.parseInvite(T.makeInvite(v)),v);
 assert.throws(()=>T.parseInvite(T.makeInvite({...v,expiresAt:Date.now()-1})),/expirado/);assert.throws(()=>T.parseInvite(T.makeInvite({...v,host:'0.0.0.0'})),/inválido/);assert.throws(()=>T.parseInvite(T.makeInvite({...v,key:'invalid'})),/inválido/);assert.throws(()=>T.parseInvite('junk'));
});
test('Duas pontas TLS reais: aprovação, leitura restrita, concorrência, revisão, mensagens, reconexão e revogação',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-teams-test-'));const managers=[];try{
 const hostStore=new Store(path.join(root,'host')),guestStore=new Store(path.join(root,'guest')),otherStore=new Store(path.join(root,'other')),rejectStore=new Store(path.join(root,'reject'));for(const s of [hostStore,guestStore,otherStore,rejectStore])await s.load();
 const p=await projects.createProject(root,'Projeto fixture');await fs.mkdir(path.join(p.directory,'src'));await fs.writeFile(path.join(p.directory,'src','main.js'),'export const fixture = 1;\n');await fs.writeFile(path.join(p.directory,'other.js'),'export const privateFile = true;');await fs.writeFile(path.join(p.directory,'.env'),'FIXTURE=secret');hostStore.data.projects.push(p);hostStore.data.runs.push({id:'fixture-run',projectId:p.id,state:'running',stages:[{role:'implement',agentName:'Agente fixture',providerName:'Modelo fixture',state:'running',prompt:'PROMPT_PRIVATE_FIXTURE'}]});await hostStore.save(false);
 const host=new Teams({store:hostStore,confirm:async()=>true}),guest=new Teams({store:guestStore}),other=new Teams({store:otherStore}),reject=new Teams({store:rejectStore});managers.push(host,guest,other,reject);
 await assert.rejects(host.create({name:'Grupo',owner:'Paulo',projectId:p.id,files:['.env']}));const id=await host.create({name:'Equipe fixture',description:'Teste de colaboração',owner:'Paulo',projectId:p.id,files:['src/main.js','README.md'],shareAgents:true});
 await host.start(id,'127.0.0.1');const invite=host.invite(id,10),raw=T.parseInvite(invite.code);assert.equal(host.preview(invite.code).host,'127.0.0.1');assert.ok(!JSON.stringify(host.public()).includes(raw.key));assert.ok(!JSON.stringify(host.public()).includes('PROMPT_PRIVATE_FIXTURE'));
 await assert.rejects(reject.join(T.makeInvite({...raw,key:T.randomKey().toString('base64url')}),'Visitante'),/autenticar/);
 await guest.join(invite.code,'Gabriel');await until(()=>host.room(id).pending.size===1,'Aprovação não chegou');await assert.rejects(async()=>guest.request(id,'doc.read',{path:'src/main.js'}),/não conectada/);
 host.approve(id,[...host.room(id).pending.keys()][0],'viewer');await until(()=>guest.guest(id).status==='connected'&&guest.guest(id).snapshot);assert.equal(guest.guest(id).snapshot.agents[0].agents[0].name,'Agente fixture');assert.equal(guest.guest(id).role,'viewer');
 const design=require('../src/core/product.cjs'),catalog=require('../src/renderer/design-catalog.js'),artifact=catalog.example('activity'),entry=design.saveItem(hostStore,p.id,{kind:'diagram',format:'activity',title:'Processo fixture',description:'Descrição do processo'}),rev=design.saveManualArtifact(entry,artifact,{expectedHead:null,baseRevisionId:null}),pkg=design.designPackage(entry,rev);
 await assert.rejects(async()=>guest.request(id,'design.publish',{package:pkg}),/Permissão/);assert.equal(await host.hostOperation(id,'design.publish',{package:pkg}),true);await until(()=>guest.guest(id).snapshot.designs?.length===1);const sharedId=guest.guest(id).snapshot.designs[0].id;assert.equal(guest.guest(id).snapshot.designs[0].format,'activity');assert.equal(guest.guest(id).snapshot.designs[0].package,undefined);assert.deepEqual((await guest.request(id,'design.read',{designId:sharedId})).package,pkg);
 assert.throws(()=>design.normalizedPackage({...pkg,artifact:{...artifact,type:'unknown'}}));
 await assert.rejects(reject.join(invite.code,'Visitante'),/autenticar/);
 const first=await guest.request(id,'doc.read',{path:'src/main.js'});assert.equal(first.text,'export const fixture = 1;\n');await assert.rejects(guest.request(id,'doc.read',{path:'other.js'}),/não está incluído/);await assert.rejects(async()=>guest.request(id,'doc.read',{path:'.env'}));await assert.rejects(async()=>guest.request(id,'doc.update',{path:'src/main.js',revision:first.revision,text:'const a=2;'}),/Permissão/);
 const mid=guest.guest(id).member.id;host.permission(id,mid,'developer');await until(()=>guest.guest(id).role==='developer');assert.equal(await guest.request(id,'design.publish',{package:pkg}),true);await until(()=>guest.guest(id).snapshot.designs?.length===2);await host.hostOperation(id,'design.remove',{designId:sharedId});await until(()=>guest.guest(id).snapshot.designs?.length===1);await assert.rejects(guest.request(id,'design.read',{designId:sharedId}),/não está incluído/);const invite2=host.invite(id,10);await other.join(invite2.code,'Mariana');await until(()=>host.room(id).pending.size===1);host.approve(id,[...host.room(id).pending.keys()][0],'developer');await until(()=>other.guest(id).status==='connected'&&other.guest(id).snapshot);
 const a=await guest.request(id,'doc.read',{path:'src/main.js'}),b=await other.request(id,'doc.read',{path:'src/main.js'});assert.equal(a.revision,b.revision);
 const results=await Promise.allSettled([guest.request(id,'doc.update',{path:a.path,revision:a.revision,text:'export const fixture = 2;\n'}),other.request(id,'doc.update',{path:b.path,revision:b.revision,text:'export const fixture = 3;\n'})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.match(results.find(r=>r.status==='rejected').reason.message,/Versão desatualizada/);
 assert.equal(await fs.readFile(path.join(p.directory,a.path),'utf8'),first.text);const current=await host.hostOperation(id,'doc.read',{path:a.path});assert.ok(current.dirty);await host.apply(id,a.path,current.revision);assert.equal(await fs.readFile(path.join(p.directory,a.path),'utf8'),current.text);
 const rd1=await guest.request(id,'doc.read',{path:'README.md'}),rd2=await other.request(id,'doc.read',{path:'README.md'});await guest.request(id,'doc.update',{path:rd1.path,revision:rd1.revision,baseText:rd1.text,text:'Cabeçalho A\n'+rd1.text});const merged=await other.request(id,'doc.update',{path:rd2.path,revision:rd2.revision,baseText:rd2.text,text:rd2.text+'\nRodapé B'});assert.equal(merged.merged,true);assert.ok(merged.text.startsWith('Cabeçalho A')&&merged.text.endsWith('Rodapé B'));await guest.request(id,'presence',{path:rd1.path,line:2,column:3});await until(()=>other.guest(id).snapshot.members.some(m=>m.name==='Gabriel'&&m.cursor?.line===2));
 const guestProject=await projects.createProject(root,'Projeto do convidado');guestStore.data.projects.push(guestProject);const guestRoom=await guest.create({name:'Segundo grupo',owner:'Gabriel',projectId:guestProject.id,files:['README.md']});await guest.start(guestRoom,'127.0.0.1');const reverse=guest.invite(guestRoom,5);await host.join(reverse.code,'Paulo');await until(()=>guest.room(guestRoom).pending.size===1);guest.approve(guestRoom,[...guest.room(guestRoom).pending.keys()][0],'viewer');await until(()=>host.guest(guestRoom).status==='connected');assert.ok(host.hosted.has(id)&&guest.guests.has(id)&&guest.hosted.has(guestRoom)&&host.guests.has(guestRoom));guest.stop(guestRoom);host.leave(guestRoom);

 await assert.rejects(async()=>guest.request(id,'chat.send',{text:invite2.code}),/credencial/);await guest.request(id,'chat.send',{text:'Olá equipe, revisão disponível.'});await until(()=>other.guest(id).snapshot.chat.some(c=>c.author==='Gabriel'));
 const fresh=await guest.request(id,'doc.read',{path:a.path});await guest.request(id,'doc.update',{path:a.path,revision:fresh.revision,text:'export const fixture = 4;\n'});await fs.writeFile(path.join(p.directory,a.path),'export const external = true;\n');const stale=await host.hostOperation(id,'doc.read',{path:a.path});await assert.rejects(host.apply(id,a.path,stale.revision),/mudou no disco/);assert.equal(await fs.readFile(path.join(p.directory,a.path),'utf8'),'export const external = true;\n');await host.discard(id,a.path,stale.revision);
 guest.guest(id).wire.close();await until(()=>guest.guest(id).status==='disconnected'&&!host.room(id).members.get(mid).wire);await guest.reconnect(id);await until(()=>guest.guest(id).status==='connected');host.revoke(id,mid);await until(()=>guest.guest(id).status==='revoked'||guest.guest(id).status==='disconnected');assert.ok(!host.room(id).members.has(mid));await assert.rejects(async()=>guest.request(id,'doc.read',{path:a.path}),/não conectada/);
 host.stop(id);await until(()=>other.guest(id).status==='disconnected');assert.equal(host.public().groups.length,1);const saved=await fs.readFile(hostStore.file,'utf8');assert.ok(!saved.includes(raw.key));assert.ok(!saved.includes('jubart-teams-v1.'));
 }finally{for(const m of managers)m.dispose();await fs.rm(root,{recursive:true,force:true});}
});
test('Mescla conservadora somente combina alterações disjuntas',()=>{
 const {mergeDisjoint}=require('../src/core/plugins/teams/merge.cjs');
 assert.equal(mergeDisjoint('abc\ndef\nghi','ABC\ndef\nghi','abc\ndef\nGHI'),'ABC\ndef\nGHI');assert.equal(mergeDisjoint('abc','axc','ayc'),null);assert.equal(mergeDisjoint('abc','aXbc','aYbc'),null);assert.equal(mergeDisjoint('abc','xbc','abc'),'xbc');
});

test('Compartilhamento do projeto: inventário profundo, seleção em massa, exclusões e escopo persistente',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-teams-scope-'));let host,guest;
 try{
  const store=new Store(path.join(root,'state'));await store.load();const p=await projects.createProject(root,'Projeto escopo');store.data.projects.push(p);
  const deep='src/a/b/c/d/e/f';await fs.mkdir(path.join(p.directory,deep),{recursive:true});
  for(let i=0;i<105;i++)await fs.writeFile(path.join(p.directory,deep,'item-'+i+'.js'),'export const x = 1;');
  await fs.mkdir(path.join(p.directory,'vendor'));await fs.writeFile(path.join(p.directory,'vendor','dep.js'),'export const dep = 1;');
  await fs.writeFile(path.join(p.directory,'.env'),'TEST=fixture');await fs.writeFile(path.join(p.directory,'config.js'),'const password = "test-credential";');
  await fs.writeFile(path.join(p.directory,'local.js'),'export const local = true;');
  await fs.mkdir(path.join(p.directory,'.git'));await fs.writeFile(path.join(p.directory,'.git','config'),'fixture');
  let linked=true;try{await fs.symlink(path.join(p.directory,'.env'),path.join(p.directory,'linked.txt'));}catch(e){if(!['EPERM','EACCES','ENOTSUP'].includes(e.code))throw e;linked=false;}
  host=new Teams({store,confirm:async()=>true});const inv=await host.inventory(p.id,false);
  assert.equal(inv.truncated,false);assert.equal(inv.rows.filter(r=>r.status==='ready').length,108);
  assert.equal(inv.rows.find(r=>r.path==='vendor').status,'optional');assert.ok(!inv.rows.some(r=>r.path==='vendor/dep.js'));
  for(const f of ['.env','.git','config.js',...(linked?['linked.txt']:[])])assert.equal(inv.rows.find(r=>r.path===f).status,'protected');
  const expanded=await host.inventory(p.id,true);assert.equal(expanded.rows.find(r=>r.path==='vendor/dep.js').status,'optional');
  const chosen=inv.rows.filter(r=>r.status==='ready'&&r.path!=='local.js').map(r=>r.path);chosen.push('vendor/dep.js');const id=await host.create({name:'Equipe',owner:'Paulo',projectId:p.id,files:chosen});
  assert.equal(host.config(id).files.length,108);const reload=new Store(store.dir);await reload.load();assert.deepEqual(reload.data.teams[0].files,chosen);
  await assert.rejects(host.scope(id,['.env']));await assert.rejects(host.scope(id,['.git/config']));await assert.rejects(host.scope(id,['linked.txt']));
  await assert.rejects(projects.read(p,'vendor/dep.js')); // general editor policy unchanged
  await host.scope(id,chosen);await host.start(id,'127.0.0.1');
  const guestStore=new Store(path.join(root,'guest'));await guestStore.load();guest=new Teams({store:guestStore});await guest.join(host.invite(id).code,'Visitante');await until(()=>host.room(id).pending.size===1);host.approve(id,[...host.room(id).pending.keys()][0],'viewer');await until(()=>guest.guest(id).snapshot?.files.length===108);assert.equal((await guest.request(id,'doc.read',{path:'vendor/dep.js'})).text,'export const dep = 1;');assert.ok(!guest.guest(id).snapshot.files.some(f=>f.path==='.env'||f.path==='local.js'));
  assert.equal((await host.hostOperation(id,'doc.read',{path:'vendor/dep.js'})).text,'export const dep = 1;');
  await assert.rejects(host.hostOperation(id,'doc.read',{path:'local.js'}),/não está incluído/);await assert.rejects(host.scope(id,['README.md']),/Encerre/);
  await fs.writeFile(path.join(p.directory,'new.js'),'export const newFile = true;');await assert.rejects(host.hostOperation(id,'doc.read',{path:'new.js'}),/não está incluído/);
  const doc=await host.hostOperation(id,'doc.read',{path:'vendor/dep.js'});await host.hostOperation(id,'doc.update',{path:doc.path,revision:doc.revision,text:'export const dep = 2;'});
  const draft=await host.hostOperation(id,'doc.read',{path:doc.path});assert.equal((await host.original(id,doc.path)).text,'export const dep = 1;');
  await host.apply(id,doc.path,draft.revision);assert.equal(await fs.readFile(path.join(p.directory,doc.path),'utf8'),'export const dep = 2;');
  await host.hostOperation(id,'chat.send',{text:'Olá equipe.'});assert.equal(host.snapshot(host.room(id)).chat[0].memberId,'host');await until(()=>guest.guest(id).snapshot.chat[0]?.memberId==='host');
  host.stop(id);await host.scope(id,['README.md','new.js']);assert.deepEqual(host.config(id).files,['README.md','new.js']);
 }finally{guest?.dispose();host?.dispose();await fs.rm(root,{recursive:true,force:true});}
});
