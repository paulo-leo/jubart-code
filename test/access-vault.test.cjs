'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{Store}=require('../src/core/store.cjs'),vault=require('../src/core/access-vault.cjs');
async function fixture(fn,secure=true){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-vault-fixture-'));const safeStorage={isEncryptionAvailable:()=>secure,getSelectedStorageBackend:()=>secure?'kwallet':'basic_text',encryptString:s=>Buffer.from([...s].reverse().join('')),decryptString:b=>[...b.toString()].reverse().join('')};try{const s=new Store(dir,{safeStorage});await s.load();s.data.projects=[{id:'p',name:'Projeto'},{id:'q',name:'Outro'}];s.data.threads=[{id:'t',projectId:'p',context:[],messages:[]},{id:'u',projectId:'q',context:[],messages:[]}];await fn(s,dir,safeStorage);}finally{await fs.rm(dir,{recursive:true,force:true});}}
test('Vault uses protected storage and only explicit non-secret references reach the model',()=>fixture(async(s,dir,safeStorage)=>{
 const secret='fixture-private-password',row=await vault.save(s,{type:'database',name:'Banco de teste',username:'db-fixture',target:'db.example.test',projectId:'p',purpose:'Desenvolvimento',password:secret});
 assert.equal(row.credentialStorage,'protected');assert.equal(s.getSecret(vault.key(row.id)),secret);
 assert.doesNotMatch(JSON.stringify(s.public()),/fixture-private-password/);
 assert.doesNotMatch(await fs.readFile(s.file,'utf8'),/fixture-private-password/);
 assert.doesNotMatch(await fs.readFile(s.secretFile,'utf8'),/fixture-private-password/);
 assert.throws(()=>vault.attach(s.data,s.data.threads[1],row.id),/outro projeto/);
 assert.ok(vault.attach(s.data,s.data.threads[0],row.id));assert.equal(vault.attach(s.data,s.data.threads[0],row.id),false);
 const model=vault.modelContext(s.data,'p',row.id);assert.match(model.text,/autenticação|authentication|manual/);assert.doesNotMatch(JSON.stringify(model),/fixture-private-password|db-fixture|db\.example\.test/);
 assert.equal(vault.modelContext(s.data,'q',row.id),null);
 await s.save();const loaded=new Store(dir,{safeStorage});await loaded.load();assert.equal(loaded.getSecret(vault.key(row.id)),secret);
 await vault.save(s,{...row,target:'another.example.test'});assert.equal(s.getSecret(vault.key(row.id)),'');
 await vault.remove(s,row.id);assert.equal(vault.modelContext(s.data,'p',row.id),null);assert.equal(s.data.threads[0].context.length,0);
}));
test('Without a secure OS backend, secret is session-only and does not survive restart',()=>fixture(async(s,dir,safeStorage)=>{
 const row=await vault.save(s,{type:'local',name:'Conta local',username:'fixture',password:'fixture-session-only'});
 assert.equal(row.credentialStorage,'session');assert.equal(await fs.readFile(s.secretFile,'utf8'),'{}');assert.doesNotMatch(await fs.readFile(s.file,'utf8'),/fixture-session-only/);
 const loaded=new Store(dir,{safeStorage});await loaded.load();assert.equal(vault.publicEntries(loaded)[0].hasCredential,false);
},false));
test('SSH entry links existing profile without duplicating or exposing password',()=>fixture(async s=>{
 s.data.sshProfiles=[{id:'ssh-fixture',name:'Host fixture',host:'host.example.test',user:'fixture'}];await s.putSecret('ssh-password:ssh-fixture','fixture-ssh-password');
 const row=await vault.save(s,{type:'ssh',name:'Ambiente de desenvolvimento',sshId:'ssh-fixture'});
 assert.equal(row.sshAvailable,true);assert.equal(row.hasCredential,false);assert.equal(s.getSecret(vault.key(row.id)),'');
 await assert.rejects(()=>vault.save(s,{...row,password:'test'}),/perfil SSH/);
 await vault.remove(s,row.id);assert.equal(s.getSecret('ssh-password:ssh-fixture'),'fixture-ssh-password');
}));
