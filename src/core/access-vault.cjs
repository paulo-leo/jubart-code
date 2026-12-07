'use strict';
const {id,text,hasSecret}=require('./security.cjs');
const TYPES=Object.freeze(['local','ssh','database','email','api','other']);
const key=id=>'access-vault:'+id;
function plain(value,max){const v=text(value??'',max);if(/[\x00-\x1f\x7f]/.test(v))throw Error('Informe dados de identificação em uma única linha.');return v;}
function normalize(data,raw){
 if(!TYPES.includes(raw.type))throw Error('Tipo de acesso inválido.');
 const name=plain(raw.name,120),username=plain(raw.username,200),target=plain(raw.target,300),purpose=text(raw.purpose||'',500),projectId=raw.projectId||null,sshId=raw.sshId||null;
 if(!name)throw Error('Informe um nome para o acesso.');
 if(projectId&&!data.projects.some(p=>p.id===projectId))throw Error('Projeto não encontrado.');
 if(sshId&&(raw.type!=='ssh'||!data.sshProfiles.some(p=>p.id===sshId)))throw Error('Perfil SSH não encontrado.');
 if(target&&/^[a-z]+:\/\/[^/]*@/i.test(target))throw Error('Não inclua credenciais no endereço.');
 return {name,type:raw.type,username,target,purpose,projectId,sshId};
}
function entries(data){return Array.isArray(data.accessVault)?data.accessVault:[];}
function find(data,id){const item=entries(data).find(x=>x.id===id);if(!item)throw Error('Acesso não encontrado.');return item;}
function available(data,projectId){return entries(data).filter(x=>!x.projectId||x.projectId===projectId);}
function isAvailable(item,projectId){return !item.projectId||item.projectId===projectId;}
function publicEntries(store){return entries(store.data).map(({id,name,type,username,target,purpose,projectId,sshId,createdAt})=>{
 const linked=sshId&&store.data.sshProfiles.find(p=>p.id===sshId),secretKey=key(id),hasCredential=!sshId&&!!store.getSecret(secretKey);
 return {id,name,type,username,target,purpose,projectId,sshId,createdAt,hasCredential,credentialStorage:hasCredential?(store.session.has(secretKey)?'session':'protected'):'none',sshAvailable:!!linked};
});}
async function save(store,raw){
 const normalized=normalize(store.data,raw),prior=raw.id?find(store.data,raw.id):null,entry={...normalized,id:prior?.id||id(),createdAt:prior?.createdAt||new Date().toISOString()};
 const password=raw.password;
 if(password!==undefined&&(typeof password!=='string'||password.length>8192||/[\r\n\x00]/.test(password)))throw Error('Credencial inválida.');
 // A changed identity must not silently retain a password for the old target.
 const changed=prior&&['type','username','target','sshId'].some(k=>prior[k]!==entry[k]);
 if(entry.sshId&&password)throw Error('Gerencie a credencial pelo perfil SSH vinculado.');
 if(entry.sshId||raw.clearPassword===true||changed&&!password)await store.putSecret(key(entry.id),'');
 else if(password)await store.putSecret(key(entry.id),password);
 if(!Array.isArray(store.data.accessVault))store.data.accessVault=[];
 if(prior)store.data.accessVault[store.data.accessVault.indexOf(prior)]=entry;else store.data.accessVault.push(entry);
 // References never contain a credential. Remove bindings whose scope changed.
 if(prior){for(const t of store.data.threads)t.context=(t.context||[]).filter(x=>x.kind!=='access-reference'||x.accessId!==entry.id||isAvailable(entry,t.projectId));}
 await store.save();return publicEntries(store).find(e=>e.id===entry.id);
}
async function remove(store,id){const entry=find(store.data,id);await store.putSecret(key(id),'');store.data.accessVault=entries(store.data).filter(x=>x.id!==entry.id);for(const t of store.data.threads)t.context=(t.context||[]).filter(x=>x.kind!=='access-reference'||x.accessId!==id);await store.save();return true;}
function attach(data,thread,id){const entry=find(data,id);if(!isAvailable(entry,thread.projectId))throw Error('Acesso pertence a outro projeto.');if((thread.context||[]).some(c=>c.kind==='access-reference'&&c.accessId===id))return false;if((thread.context||[]).length>=8)throw Error('Limite de oito contextos.');thread.context??=[];thread.context.push({kind:'access-reference',id:require('./security.cjs').id(),accessId:id,name:entry.name});return true;}
// The model receives a deliberately non-secret reference. It never receives
// account identifiers, endpoints, passwords, or a credential lookup tool.
function modelContext(data,projectId,accessId){const entry=entries(data).find(x=>x.id===accessId&&isAvailable(x,projectId));if(!entry)return null;return {name:'Referência de acesso · '+entry.name,text:JSON.stringify({name:entry.name,type:entry.type,authentication:'manual pelo usuário',notice:'Referência informativa. Não contém credenciais nem concede acesso. Se necessário, solicite autenticação no recurso apropriado.'})};}
module.exports={TYPES,key,normalize,entries,find,available,publicEntries,save,remove,attach,modelContext};
