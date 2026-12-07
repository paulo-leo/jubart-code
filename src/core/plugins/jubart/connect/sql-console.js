'use strict';
const {randomUUID,createHash}=require('node:crypto');
const ACTION='database.sql.execute';
const NAMES=['jubart_sql_plan','jubart_sql_execute','jubart_sql_result'];
const STORAGE='jubart.sql.receipts.v1';
const PERMISSION='SQL exige execute + database.sql.execute. Habilite a ação na chave pelo painel e reconecte.';
const hash=value=>createHash('sha256').update(value).digest('hex');
const UNKNOWN=new Set(['submitting','accepted','running','unknown']);
const ID=/^sql-[a-f0-9]{32}$/;
const TAB_SEPARATOR='::sql-tab::';
function tabKey(profileId,tabId='default'){if(typeof profileId!=='string'||!profileId||profileId.includes(TAB_SEPARATOR)||typeof tabId!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(tabId))throw Error('Aba SQL inválida.');return tabId==='default'?profileId:profileId+TAB_SEPARATOR+tabId;}
function owner(id){return id.split(TAB_SEPARATOR)[0];}
function tabName(id){return id.split(TAB_SEPARATOR)[1]||'default';}

function assertSchema(tools,name,args){
 const schema=tools.find(t=>t.name===name)?.inputSchema;
 if(!schema||schema.type!=='object'||!schema.properties)throw Error('Ferramenta ou schema não anunciado: '+name+'. '+(NAMES.includes(name)?PERMISSION:'Atualize a conexão.'));
 for(const k of schema.required||[])if(!Object.hasOwn(args,k))throw Error('Schema exige o campo '+k+'.');
 for(const [k,v] of Object.entries(args)){
  const p=schema.properties[k];if(!p)throw Error('Campo não anunciado no schema: '+k+'.');
  if(p.type==='string'&&typeof v!=='string'||p.type==='boolean'&&typeof v!=='boolean'||p.type==='object'&&(!v||typeof v!=='object'||Array.isArray(v)))throw Error('Campo inválido: '+k);
  if(p.enum&&!p.enum.includes(v)||p.const!==undefined&&p.const!==v)throw Error('Valor não anunciado: '+k);
  if(typeof v==='string'&&(p.pattern&&!new RegExp(p.pattern).test(v)||p.minLength!==undefined&&v.length<p.minLength||p.maxLength!==undefined&&v.length>p.maxLength||p.format==='uuid'&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v)))throw Error('Valor inválido para '+k+'.');
 }
 return args;
}
function sqlCapabilities(tools,listing){
 return NAMES.every(n=>tools.some(t=>t.name===n&&t.inputSchema?.properties))&&listing?.sql?.allowed!==false&&listing?.sql?.readOnly!==false;
}
function payload(listing,input){
 const connection=listing?.connections?.find(c=>c.id===input.connectionId);
 if(!connection||!listing.revision||input.revision!==listing.revision)throw Error('Conexão ou revisão mudou. Atualize a listagem.');
 const sql=input.sql;if(typeof sql!=='string'||!sql.trim()||Buffer.byteLength(sql)>65536)throw Error('Informe SQL de consulta (até 64 KiB).');
 if(typeof input.batch!=='boolean')throw Error('Modo de consulta inválido.');
 return {connectionId:connection.id,revision:listing.revision,sql,batch:input.batch};
}
function receiptEnvelope(value,record){
 if(!value||value.requestId!==record.requestId||!ID.test(value.queryId)||value.readOnly!==true||!['accepted','running','success','error','rejected','unknown'].includes(value.state)||value.connection?.id!==record.connectionId||value.connectionRevision!==record.revision||value.sqlHash!==record.sqlHash||value.batch!==record.batch||(record.queryId&&record.queryId!==value.queryId))throw Error('Recibo SQL não corresponde à intenção ou não confirma modo somente leitura.');
 return value;
}
function metadata(r){return {requestId:r.requestId,queryId:r.queryId,connectionId:r.connectionId,revision:r.revision,sqlHash:r.sqlHash,batch:r.batch,state:r.state,scope:r.scope,startedAt:r.startedAt};}
class SqlConsole{
 constructor({storage,onUpdate=()=>{}}={}){this.storage=storage;this.onUpdate=onUpdate;this.records=new Map(Object.entries(storage?.get(STORAGE,{})||{}).map(([id,r])=>[id,{...r,state:UNKNOWN.has(r.state)?'unknown':r.state,error:'Sessão anterior: consulte o recibo antes de repetir.'}]));this.plans=new Map();this.busy=new Set();this.expirations=new Map();this.phases=new Map();this.errors=new Map();}
 public(id){const p=this.plans.get(id),r=this.records.get(id);return {busy:this.busy.has(id),phase:this.phases.get(id)||null,error:this.errors.get(id)||null,plan:p?{id:p.id,preview:p.preview,connectionId:p.payload.connectionId,revision:p.payload.revision,batch:p.payload.batch}:null,receipt:r?{...metadata(r),scope:undefined,envelope:r.envelope,error:r.error,recoverable:!!r.queryId||!!r.payload}:null};}
 keys(profileId){return [...new Set([...this.records.keys(),...this.plans.keys(),...this.busy,...this.errors.keys()])].filter(id=>owner(id)===profileId);}
 pending(profileId){return this.keys(profileId).find(id=>UNKNOWN.has(this.records.get(id)?.state))}
 workspace(profileId){const ids=this.keys(profileId),pending=this.pending(profileId),active=ids.find(id=>this.busy.has(id));return {tabs:Object.fromEntries(ids.map(id=>[tabName(id),this.public(id)])),pendingTab:pending?tabName(pending):null,busyTab:active?tabName(active):null};}
 clearProfilePreviews(profileId){for(const id of this.keys(profileId)){this.plans.delete(id);this.errors.delete(id);}}
 async forgetProfile(profileId){if(this.pending(profileId))throw Error('Recupere o recibo SQL antes de remover esta conexão.');for(const id of this.keys(profileId))this.drop(id);await this.persist();}
 reportError(id,message){this.errors.set(id,message);this.onUpdate();}
 drop(id){clearTimeout(this.expirations.get(id));this.expirations.delete(id);this.plans.delete(id);this.records.delete(id);this.errors.delete(id);this.phases.delete(id);}
 async closeTab(id){if(this.busy.has(id)||UNKNOWN.has(this.records.get(id)?.state))throw Error('A aba possui uma consulta pendente. Recupere o recibo antes de fechá-la.');await this.forget(id);this.onUpdate();}
 async persist(){const value=Object.fromEntries([...this.records].map(([id,r])=>[id,metadata(r)]));await this.storage?.update(STORAGE,value);}
 async forget(id){this.drop(id);await this.persist();}
 clearPreview(id){this.plans.delete(id);}
 scope(client){return hash(JSON.stringify([client.url,client.token]));}
 async run(id,phase,fn){if([...this.busy].some(k=>owner(k)===owner(id)))throw Error('Aguarde a consulta SQL atual.');this.errors.delete(id);this.busy.add(id);this.phases.set(id,phase);this.onUpdate();try{return await fn();}finally{this.busy.delete(id);this.phases.delete(id);this.onUpdate();}}
 async discover(client){const tools=await client.connect(),listing=await client.read('database-connections');if(!sqlCapabilities(tools,listing))throw Error(PERMISSION);return {tools,listing};}
 async plan(id,client,input){return this.run(id,'validating',async()=>{
  this.plans.delete(id);if(this.pending(owner(id)))throw Error('Existe uma consulta de resultado incerto. Recupere o recibo antes de outra intenção.');
  if(this.keys(owner(id)).length>12)throw Error('Limite de abas SQL atingido. Feche uma aba concluída.');const {tools,listing}=await this.discover(client);const args=payload(listing,input);
  const preview=await client.call(NAMES[0],assertSchema(tools,NAMES[0],args));
  if(preview?.executes!==false||preview.readOnly!==true||preview.action!==ACTION||preview.connection?.id!==args.connectionId||preview.revision!==args.revision||preview.batch!==args.batch||preview.sqlHash!==hash(args.sql))throw Error('O servidor não confirmou a prévia SQL correspondente.');
  this.plans.set(id,{id:randomUUID(),payload:args,preview,scope:this.scope(client)});
 });}
 async execute(id,client,planId){return this.run(id,'executing',async()=>{
  const p=this.plans.get(id);if(!p||p.id!==planId||p.scope!==this.scope(client))throw Error('Prévia inválida. Gere uma nova prévia da consulta.');
  if(this.pending(owner(id)))throw Error('Recupere primeiro a consulta anterior.');
  const {tools,listing}=await this.discover(client);payload(listing,p.payload);
  const r={...metadata({requestId:randomUUID(),connectionId:p.payload.connectionId,revision:p.payload.revision,sqlHash:hash(p.payload.sql),batch:p.payload.batch,state:'submitting',scope:p.scope,startedAt:new Date().toISOString()}),payload:p.payload};
  const args=assertSchema(tools,NAMES[1],{...r.payload,requestId:r.requestId});
  this.plans.delete(id);this.records.set(id,r);await this.persist();this.onUpdate();
  await this.retrieve(id,client,r,NAMES[1],args);
 });}
 accept(id,r,value){
  r.queryId=value.queryId;r.state=value.state;r.envelope=value;r.error=null;delete r.payload;
  clearTimeout(this.expirations.get(id));this.expirations.delete(id);
  const expiry=Date.parse(value.resultExpiresAt)||Date.now()+300000;if(value.result){
   const timer=setTimeout(()=>{if(this.records.get(id)===r&&r.envelope===value){const {result,error,...rest}=value;r.envelope={...rest,resultAvailable:false,note:'Resultado expirado da memória do cliente. Consulte o recibo; não reexecute para recuperar.'};this.onUpdate();}this.expirations.delete(id);},Math.max(0,Math.min(expiry-Date.now(),300000)));timer.unref?.();this.expirations.set(id,timer);
  }
 }
 async retrieve(id,client,r,name,args){
  try{const value=receiptEnvelope(await client.call(name,args),r);this.accept(id,r,value);}
  catch(e){r.state='unknown';r.envelope=null;clearTimeout(this.expirations.get(id));this.expirations.delete(id);r.error=require('./mcp').safeMessage(e,client.token);}
  await this.persist();this.onUpdate();
  // Poll only the receipt: never resubmit the query automatically.
  for(let i=0;i<5&&['accepted','running'].includes(r.state)&&r.queryId;i++){
   await new Promise(resolve=>setTimeout(resolve,800));
   try{const tools=await client.connect();const value=receiptEnvelope(await client.call(NAMES[2],assertSchema(tools,NAMES[2],{queryId:r.queryId})),r);this.accept(id,r,value);}
   catch(e){r.state='unknown';r.envelope=null;clearTimeout(this.expirations.get(id));this.expirations.delete(id);r.error=require('./mcp').safeMessage(e,client.token);}await this.persist();this.onUpdate();
  }
 }
 async recover(id,client,input={}){return this.run(id,'recovering',async()=>{
  const r=this.records.get(id);if(!r||r.scope!==this.scope(client))throw Error('Recibo indisponível para esta conexão ou chave.');
  const tools=await client.connect();
  if(r.queryId){await this.retrieve(id,client,r,NAMES[2],assertSchema(tools,NAMES[2],{queryId:r.queryId}));return;}
  if(!UNKNOWN.has(r.state))throw Error('Não existe solicitação incerta.');
  const original=r.payload||{connectionId:r.connectionId,revision:r.revision,sql:input.sql,batch:r.batch};
  if(typeof original.sql!=='string'||hash(original.sql)!==r.sqlHash)throw Error('Cole a consulta original exatamente como enviada para recuperar o mesmo UUID.');
  await this.retrieve(id,client,r,NAMES[1],assertSchema(tools,NAMES[1],{...original,requestId:r.requestId}));
 });}
 async acknowledge(id,client){const r=this.records.get(id);if(this.busy.has(id)||!r||r.scope!==this.scope(client))throw Error('Recibo indisponível.');await this.forget(id);this.onUpdate();}
}
module.exports={SqlConsole,tabKey,assertSchema,sqlCapabilities,payload,receiptEnvelope,PERMISSION,ACTION,NAMES};
