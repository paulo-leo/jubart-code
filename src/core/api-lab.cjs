'use strict';
const METHODS=['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS'],BODY_TYPES=['none','json','text','urlencoded','multipart'];
const {performance}=require('node:perf_hooks'),{id,safeName,hasSecret}=require('./security.cjs');
const MAX_FILE=8*1024*1024,MAX_UPLOAD=16*1024*1024,MAX_TEXT=256*1024,VAR=/^[A-Za-z_][A-Za-z0-9_.-]{0,79}$/;
const envs=store=>Array.isArray(store.data.apiLabEnvironments)?store.data.apiLabEnvironments:(store.data.apiLabEnvironments=[]);
const secretKey=(envId,name)=>'api-lab:'+envId+':'+name;
function environments(store){return envs(store).map(e=>({id:e.id,name:e.name,variables:e.variables.map(v=>v.secret?{name:v.name,secret:true,hasValue:!!store.getSecret(secretKey(e.id,v.name))}:{name:v.name,secret:false,value:v.value})}));}
async function saveEnvironment(store,raw){
 if(!safeName(raw.name)||!Array.isArray(raw.variables)||raw.variables.length>60)throw Error('Ambiente ou variáveis inválidos.');
 const records=envs(store),old=raw.id?records.find(e=>e.id===raw.id):null;if(raw.id&&!old)throw Error('Ambiente não encontrado.');
 if(!old&&records.length>=30)throw Error('Limite de 30 ambientes.');
 const envId=old?.id||id(),seen=new Set(),updates=[],variables=[];
 for(const v of raw.variables){if(!v||typeof v.name!=='string'||!VAR.test(v.name)||seen.has(v.name)||typeof v.value!=='string'||v.value.length>8192||/[\x00\r\n]/.test(v.value))throw Error('Nome de variável inválido, duplicado ou valor muito longo.');seen.add(v.name);
  if(v.secret===true){const previous=old?.variables.find(x=>x.name===v.name&&x.secret);if(v.value)updates.push([secretKey(envId,v.name),v.value]);else if(!previous)throw Error('Informe o valor da variável protegida.');variables.push({name:v.name,secret:true});}
  else{if(hasSecret(v.value)||/(?:password|passwd|secret|(?:api|access|auth)[_-]?key|token|authorization|credential)/i.test(v.name)&&v.value)throw Error('Use a opção Protegida para armazenar credenciais.');variables.push({name:v.name,secret:false,value:v.value});}
 }
 for(const [key,value] of updates)await store.putSecret(key,value);
 for(const v of old?.variables||[])if(v.secret&&!variables.some(x=>x.secret&&x.name===v.name))await store.putSecret(secretKey(envId,v.name),'');
 const result={id:envId,name:raw.name.trim(),variables};if(old)records[records.indexOf(old)]=result;else records.push(result);await store.save();return environments(store).find(e=>e.id===envId);
}
async function removeEnvironment(store,envId){const records=envs(store),e=records.find(x=>x.id===envId);if(!e)throw Error('Ambiente não encontrado.');for(const v of e.variables)if(v.secret)await store.putSecret(secretKey(e.id,v.name),'');store.data.apiLabEnvironments=records.filter(x=>x.id!==envId);await store.save();return true;}
function variablesFor(store,envId){const map=new Map();if(!envId)return map;const e=envs(store).find(x=>x.id===envId);if(!e)throw Error('Ambiente não encontrado.');for(const v of e.variables)map.set(v.name,{secret:v.secret,value:v.secret?store.getSecret(secretKey(e.id,v.name))||undefined:v.value});return map;}
function interpolate(value,vars,{allowSecret=true}={}){if(typeof value!=='string')throw Error('Campo de requisição inválido.');return value.replace(/\{\{\s*([A-Za-z_][A-Za-z0-9_.-]{0,79})\s*\}\}/g,(_m,name)=>{const v=vars.get(name);if(!v||v.value===undefined)throw Error('Variável não definida: '+name);if(v.secret&&!allowSecret)throw Error('Variáveis protegidas não podem ser usadas na URL ou nos parâmetros.');return v.value;});}
function rows(raw,max=60){if(raw===undefined)return [];if(!Array.isArray(raw)||raw.length>max)throw Error('Quantidade de campos inválida.');return raw.filter(r=>r?.enabled!==false);}
function normalize(raw,{variables=new Map(),fileInfo=()=>null}={}){
 const sub=(v,allowSecret=true)=>interpolate(v,variables,{allowSecret});
 let u;const address=sub(raw.url,false);try{u=new URL(address);}catch{throw Error('Informe uma URL HTTP válida.');}
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash)throw Error('URL inválida ou com credenciais.');
 if(!METHODS.includes(raw.method))throw Error('Método HTTP inválido.');
 for(const r of rows(raw.params)){if(typeof r.name!=='string'||typeof r.value!=='string')throw Error('Parâmetro inválido.');if(!r.name.trim())continue;u.searchParams.append(sub(r.name,false),sub(r.value,false));}
 if(u.href.length>4096)throw Error('URL muito longa.');
 const headers=new Headers(),entries=raw.headers||[];if(!Array.isArray(entries)||entries.length>40)throw Error('Cabeçalhos inválidos.');
 for(const row of entries){if(!Array.isArray(row)||row.length!==2)throw Error('Cabeçalho inválido.');const k=sub(row[0],false).trim(),v=sub(row[1]);if(!k)continue;if(v.length>8192||/^(?:host|content-length|transfer-encoding|connection|upgrade|proxy-|sec-)/i.test(k))throw Error('Cabeçalho não permitido.');try{headers.set(k,v);}catch{throw Error('Cabeçalho inválido.');}}
 const type=raw.bodyType??(raw.body?'text':'none');if(!BODY_TYPES.includes(type))throw Error('Tipo de corpo inválido.');
 let body,form=[];if(!['GET','HEAD'].includes(raw.method)){
  if(type==='json'||type==='text'){body=sub(raw.body||'');if(Buffer.byteLength(body)>MAX_TEXT)throw Error('Corpo excede o limite de 256 KB.');if(type==='json'){try{JSON.parse(body);}catch{throw Error('JSON inválido. Confira os campos e variáveis.');}if(!headers.has('Content-Type'))headers.set('Content-Type','application/json');}if(body==='')body=undefined;}
  if(type==='urlencoded'||type==='multipart'){
   let bytes=0,totalFiles=0;for(const r of rows(raw.form)){const name=sub(r.name,false).trim();if(!name)continue;if(name.length>200||/[\x00-\x1f]/.test(name))throw Error('Nome de campo inválido.');if(r.type==='file'){
    if(type!=='multipart')throw Error('Arquivos exigem multipart/form-data.');const f=fileInfo(r.fileId);if(!f||f.size>MAX_FILE)throw Error('Selecione novamente o arquivo do formulário.');totalFiles+=f.size;if(totalFiles>MAX_UPLOAD)throw Error('Limite total de arquivos: 16 MiB.');form.push({name,type:'file',fileId:r.fileId});
   }else{const value=sub(r.value||'');bytes+=Buffer.byteLength(name)+Buffer.byteLength(value);if(bytes>MAX_TEXT)throw Error('Corpo excede o limite de 256 KB.');form.push({name,type:'text',value});}}
   if(type==='urlencoded'){body=new URLSearchParams(form.map(r=>[r.name,r.value])).toString();headers.set('Content-Type','application/x-www-form-urlencoded');}
   else headers.delete('Content-Type');
  }
 }
 return {url:u.href,method:raw.method,headers,body,form,bodyType:type};
}
async function requestPrepared(r,{fetcher=fetch,loadFile=async()=>{throw Error('Arquivo indisponível.');}}={}){
 let body=r.body;
 if(r.bodyType==='multipart'&&!['GET','HEAD'].includes(r.method)){const form=new FormData();let total=0;for(const row of r.form){if(row.type==='file'){const f=await loadFile(row.fileId);total+=f.bytes.length;if(f.bytes.length>MAX_FILE||total>MAX_UPLOAD)throw Error('Limite total de arquivos: 16 MiB.');form.append(row.name,new Blob([f.bytes],{type:f.mime||'application/octet-stream'}),f.name);}else form.append(row.name,row.value);}body=form;}
 const start=performance.now();let response;
 try{response=await fetcher(r.url,{method:r.method,headers:r.headers,body,redirect:'manual',signal:AbortSignal.timeout(20000)});}catch{throw Error('Não foi possível enviar a requisição. Confira URL, rede e certificado TLS.');}
 const reader=response.body?.getReader(),chunks=[];let size=0,truncated=false;
 if(reader)try{for(;;){const {done,value}=await reader.read();if(done)break;const remaining=1024*1024-size;if(value.length>remaining){chunks.push(Buffer.from(value.subarray(0,remaining)));size+=remaining;truncated=true;break;}chunks.push(Buffer.from(value));size+=value.length;}}finally{await reader.cancel().catch(()=>{});}
 const contentType=response.headers.get('content-type')||'',text=/^(?:text\/|application\/(?:json|[^;]+\+json|xml|javascript|x-www-form-urlencoded))/i.test(contentType)||!contentType;
 return {status:response.status,statusText:response.statusText,durationMs:Math.round(performance.now()-start),bytes:size,truncated,headers:[...response.headers].filter(([k])=>!['set-cookie','authorization','proxy-authorization'].includes(k)),body:text?Buffer.concat(chunks).toString('utf8'):'',binary:!text};
}
async function request(raw,options={}){return requestPrepared(normalize(raw,options),options);}
module.exports={METHODS,BODY_TYPES,MAX_FILE,MAX_UPLOAD,normalize,request,requestPrepared,environments,saveEnvironment,removeEnvironment,variablesFor,interpolate};
