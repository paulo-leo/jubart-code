'use strict';
const {endpoint,redact,safeName,hasSecret}=require('./security.cjs');
const {readBounded,streamEvents}=require('./providers.cjs');
const JUBART_READS=['guide','context','health','applications','apps','services','incidents','overview'];
function normalizeConnection(raw){if(!safeName(raw?.name)||!['jubart','external'].includes(raw.kind))throw Error('Conexão inválida.');let url=endpoint(raw.url);if(raw.kind==='jubart'&&!url.endsWith('/mcp'))url+='/mcp';return {name:raw.name.trim(),kind:raw.kind,url};}
class Mcp{
 constructor(config,key,{fetcher=fetch}={}){this.url=endpoint(config.url);this.key=key;this.fetcher=fetcher;this.id=0;this.session=null;this.protocol='2025-03-26';}
 headers(){return {'Content-Type':'application/json',Accept:'application/json, text/event-stream',...(this.key?{Authorization:'Bearer '+this.key}:{}),...(this.session?{'Mcp-Session-Id':this.session}:{}),'MCP-Protocol-Version':this.protocol};}
 async request(method,params={},notification=false){
  const id=notification?undefined:++this.id,body={jsonrpc:'2.0',method,params,...(id===undefined?{}:{id})};
  const r=await this.fetcher(this.url,{method:'POST',headers:this.headers(),body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(25000)});
  if(!r.ok){await r.body?.cancel().catch(()=>{});throw Error('MCP retornou HTTP '+r.status+'. Confira conexão e permissões.');}
  const session=r.headers.get('mcp-session-id');if(session)this.session=session;
  if(notification&&r.status===202){await r.body?.cancel().catch(()=>{});return;}
  if(notification){await r.body?.cancel().catch(()=>{});return;}
  let data;
  if((r.headers.get('content-type')||'').includes('text/event-stream')){
   // Stop at the matching JSON-RPC reply; SSE may stay open afterwards.
   const reader=r.body?.getReader();if(!reader)throw Error('Resposta MCP vazia.');
   const decoder=new TextDecoder();let pending='',size=0;try{outer:for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2*1024*1024)throw Error('Resposta MCP excede o limite.');pending+=decoder.decode(value,{stream:true});let m;while((m=/\r?\n\r?\n/.exec(pending))){const frame=pending.slice(0,m.index);pending=pending.slice(m.index+m[0].length);const raw=frame.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');if(raw){try{const msg=JSON.parse(raw);if(msg.id===id){data=msg;break outer;}}catch{}}}}}finally{await reader.cancel().catch(()=>{});}
  }else data=JSON.parse(await readBounded(r));
  if(!data||data.id!==id||data.error)throw Error('MCP não retornou uma resposta válida ou a operação foi recusada.');return data.result;
 }
 async connect(){const init=await this.request('initialize',{protocolVersion:this.protocol,capabilities:{},clientInfo:{name:'jubart-code',version:'0.1.0'}});if(typeof init?.protocolVersion!=='string')throw Error('MCP não confirmou protocolo.');this.protocol=init.protocolVersion;await this.request('notifications/initialized',{},true);return init;}
 async close(){if(!this.session)return;try{const r=await this.fetcher(this.url,{method:'DELETE',headers:this.headers(),redirect:'error',signal:AbortSignal.timeout(4000)});await r.body?.cancel().catch(()=>{});}catch{}this.session=null;}
 async list(method,key){const all=[];let cursor;for(let i=0;i<3;i++){const r=await this.request(method,cursor?{cursor}:{});if(!Array.isArray(r?.[key]))throw Error('Catálogo MCP inválido.');all.push(...r[key]);cursor=r.nextCursor;if(!cursor||all.length>=150)break;}return all.slice(0,150);}
}
async function withClient(config,key,fn,options){const c=new Mcp(config,key,options);try{const info=await c.connect();return await fn(c,info);}finally{await c.close();}}
async function discover(config,key,options){return withClient(config,key,async(c,info)=>{
 const tools=info.capabilities?.tools?await c.list('tools/list','tools'):[];
 const resources=info.capabilities?.resources?await c.list('resources/list','resources'):[];
 return {server:{name:redact(info.serverInfo?.name||'MCP'),version:redact(info.serverInfo?.version||'')},tools:tools.filter(t=>typeof t.name==='string').map(t=>({name:redact(t.name).slice(0,120),description:redact(t.description||'').slice(0,800),schema:redact(JSON.stringify(t.inputSchema||{})).slice(0,3000),readOnly:t.annotations?.readOnlyHint===true})),resources:resources.filter(r=>typeof r.uri==='string'&&r.uri.length<1500&&!hasSecret(r.uri)).map(r=>({uri:r.uri,name:redact(r.name||r.uri).slice(0,180),description:redact(r.description||'').slice(0,400)})),observedAt:new Date().toISOString()};
 },options);}
function boundedContext(value){return redact(JSON.stringify(value,null,2)).slice(0,48000);}
async function readJubart(config,key,resource,options){if(config.kind!=='jubart'||!JUBART_READS.includes(resource))throw Error('Consulta Jubart não permitida.');return withClient(config,key,async(c,info)=>{
 const tools=info.capabilities?.tools?await c.list('tools/list','tools'):[];const t=tools.find(x=>x.name==='infra_read');if(!t)throw Error('A chave não anuncia infra_read.');
 const schema=t.inputSchema?.properties?.resource;if(resource==='apps'&&Array.isArray(schema?.enum)&&!schema.enum.includes('apps')&&schema.enum.includes('applications'))resource='applications';if(Array.isArray(schema?.enum)&&!schema.enum.includes(resource))throw Error('Recurso não anunciado pelo servidor.');
 const result=await c.request('tools/call',{name:'infra_read',arguments:{resource}});if(result?.isError)throw Error('A consulta Jubart foi recusada.');return {name:'Jubart · '+resource,text:boundedContext(result.structuredContent||result.content||result),observedAt:new Date().toISOString()};
 },options);}
async function readResource(config,key,uri,options){if(typeof uri!=='string'||uri.length>1500||hasSecret(uri))throw Error('Recurso inválido.');return withClient(config,key,async(c,info)=>{if(!info.capabilities?.resources)throw Error('O servidor não anuncia recursos.');const resources=await c.list('resources/list','resources');if(!resources.some(x=>x.uri===uri))throw Error('Recurso não anunciado.');const result=await c.request('resources/read',{uri});return {name:'MCP · '+redact(uri).slice(0,150),text:boundedContext(result),observedAt:new Date().toISOString()};},options);}
module.exports={Mcp,withClient,normalizeConnection,discover,readJubart,readResource,JUBART_READS};
