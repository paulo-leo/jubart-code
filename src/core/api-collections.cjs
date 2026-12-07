'use strict';
const {id,safeName,hasSecret}=require('./security.cjs'),{METHODS,BODY_TYPES}=require('./api-lab.cjs');
const FORMAT='jubart-api-collection',VERSION=1,MAX_SIZE=2*1024*1024,MAX_REQUESTS=100,MAX_COLLECTIONS=30;
const VAR=/\{\{\s*[A-Za-z_][A-Za-z0-9_.-]{0,79}\s*\}\}/g;
const AUTH=/^(?:authorization|proxy-authorization|cookie|set-cookie|(?:x[-_])?(?:api[-_]?key|auth[-_]?token|access[-_]?token|refresh[-_]?token|client[-_]?secret|session[-_]?id|token|password|passwd|secret|credential))$/i;
const records=store=>Array.isArray(store.data.apiLabCollections)?store.data.apiLabCollections:(store.data.apiLabCollections=[]);
function checked(value,max=8192){if(typeof value!=='string'||Buffer.byteLength(value)>max||value.includes('\0'))throw Error('Conteúdo de teste de API inválido ou muito longo.');if(hasSecret(value.replace(VAR,'')))throw Error('Substitua credenciais literais por variáveis de ambiente antes de salvar ou compartilhar.');return value;}
function fieldRows(raw,kind){
 if(!Array.isArray(raw)||raw.length>60)throw Error('Campos de teste de API inválidos.');
 return raw.filter(r=>r?.name?.trim()).map(r=>{const name=checked(r.name,256).trim(),type=kind==='multipart'&&r.type==='file'?'file':'text';if(/[\r\n]/.test(name))throw Error('Campos de teste de API inválidos.');
  const value=type==='file'?'':checked(r.value??'');
  if(AUTH.test(name)&&value&&!/^\s*(?:(?:Bearer|Basic)\s+)?\{\{\s*[A-Za-z_][A-Za-z0-9_.-]{0,79}\s*\}\}\s*$/i.test(value))throw Error('Substitua credenciais literais por variáveis de ambiente antes de salvar ou compartilhar.');
  return {name,value,enabled:r.enabled!==false,type};
 });
}
const templateValue=v=>typeof v==='string'&&/^\s*(?:(?:Bearer|Basic)\s+)?\{\{\s*[A-Za-z_][A-Za-z0-9_.-]{0,79}\s*\}\}\s*$/i.test(v);
function inspectJsonSecrets(body){let parsed;try{parsed=JSON.parse(body);}catch{return;}const stack=[parsed];while(stack.length){const value=stack.pop();if(!value||typeof value!=='object')continue;for(const [k,v] of Object.entries(value)){if(AUTH.test(k)&&v!==null&&v!==''&&!templateValue(v))throw Error('Substitua credenciais literais por variáveis de ambiente antes de salvar ou compartilhar.');if(v&&typeof v==='object')stack.push(v);}}}
function normalizedRequest(raw){
 if(!raw||!safeName(raw.name)||!METHODS.includes(raw.method)||!BODY_TYPES.includes(raw.bodyType))throw Error('Teste de API inválido.');
 const url=checked(raw.url,4096).trim();if(!/^(?:https?:\/\/|\{\{)/i.test(url)||/[\r\n]/.test(url))throw Error('URL de teste inválida.');
 if(!url.includes('{{')){let u;try{u=new URL(url);}catch{throw Error('URL de teste inválida.');}if(u.username||u.password||u.hash)throw Error('URL de teste inválida.');for(const [k,v] of u.searchParams)if(AUTH.test(k)&&v)throw Error('Substitua credenciais literais por variáveis de ambiente antes de salvar ou compartilhar.');}
 else if(/(?:https?:\/\/[^/\s]*@|[?&](?:token|password|secret|api[_-]?key|access[_-]?token)=[^&\s{]+)/i.test(url))throw Error('Substitua credenciais literais por variáveis de ambiente antes de salvar ou compartilhar.');
 const body=['json','text'].includes(raw.bodyType)?checked(raw.body??'',256*1024):'',form=['multipart','urlencoded'].includes(raw.bodyType)?fieldRows(raw.form||[],raw.bodyType):[];
 if(raw.bodyType==='json')inspectJsonSecrets(body);
 return {name:raw.name.trim(),method:raw.method,url,params:fieldRows(raw.params||[],'params'),headers:fieldRows(raw.headers||[],'headers'),bodyType:raw.bodyType,body,form,environment:raw.environment&&safeName(raw.environment)?raw.environment.trim():''};
}
function collection(store,cid){const c=records(store).find(x=>x.id===cid);if(!c)throw Error('Coleção de API não encontrada.');return c;}
async function createCollection(store,name){
 const all=records(store);if(!safeName(name)||all.length>=MAX_COLLECTIONS)throw Error('Informe um nome válido para a coleção de API.');
 const c={id:id(),name:name.trim(),requests:[]};all.push(c);await store.save();return c;
}
async function renameCollection(store,cid,name){if(!safeName(name))throw Error('Informe um nome válido para a coleção de API.');const c=collection(store,cid);c.name=name.trim();await store.save();return c;}
async function saveRequest(store,raw){
 const recordsList=records(store),existing=raw.collectionId?collection(store,raw.collectionId):null;if(!existing&&(!safeName(raw.collectionName)||recordsList.length>=MAX_COLLECTIONS))throw Error('Informe um nome válido para a coleção de API.');
 const request=normalizedRequest(raw.request),c=existing||{id:id(),name:raw.collectionName.trim(),requests:[]};const old=raw.requestId?c.requests.find(x=>x.id===raw.requestId):null;
 if(raw.requestId&&!old)throw Error('Teste de API não encontrado.');if(!old&&c.requests.length>=MAX_REQUESTS)throw Error('Limite de 100 testes por coleção.');
 const next={id:old?.id||id(),...request};if(old)c.requests[c.requests.indexOf(old)]=next;else c.requests.push(next);if(!existing)recordsList.push(c);await store.save();return {collectionId:c.id,requestId:next.id};
}
function transfer(store,cid){const c=collection(store,cid),value={format:FORMAT,version:VERSION,name:c.name,requests:c.requests.map(normalizedRequest)},json=JSON.stringify(value,null,2);if(Buffer.byteLength(json)>MAX_SIZE)throw Error('Coleção de API excede 2 MiB.');return json;}
function parsePackage(raw){if(typeof raw!=='string'||Buffer.byteLength(raw)>MAX_SIZE)throw Error('Coleção de API excede 2 MiB.');let p;try{p=JSON.parse(raw);}catch{throw Error('Arquivo de coleção JSON inválido.');}if(!p||p.format!==FORMAT||p.version!==VERSION||!safeName(p.name)||!Array.isArray(p.requests)||p.requests.length>MAX_REQUESTS)throw Error('Formato de coleção Jubart inválido ou incompatível.');return {name:p.name.trim(),requests:p.requests.map(normalizedRequest)};}
async function importPackage(store,raw){const p=parsePackage(raw),all=records(store);if(all.length>=MAX_COLLECTIONS)throw Error('Limite de 30 coleções de API.');const c={id:id(),name:p.name,requests:p.requests.map(r=>({id:id(),...r}))};all.push(c);await store.save();return c;}
async function removeRequest(store,cid,rid){const c=collection(store,cid);if(!c.requests.some(r=>r.id===rid))throw Error('Teste de API não encontrado.');c.requests=c.requests.filter(r=>r.id!==rid);await store.save();return true;}
async function removeCollection(store,cid){collection(store,cid);store.data.apiLabCollections=records(store).filter(c=>c.id!==cid);await store.save();return true;}
module.exports={FORMAT,VERSION,MAX_SIZE,normalizedRequest,createCollection,renameCollection,saveRequest,transfer,parsePackage,importPackage,removeRequest,removeCollection};
