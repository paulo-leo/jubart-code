'use strict';
const {endpoint,normalizeToken,safeMessage}=require('./mcp');
const MAX_FRAME=4*1024*1024;
const MAX_JSON=8*1024*1024;
const MIN_RETRY=10000,MAX_RETRY=120000;
const DURABLE=new Set(['incident','recovery']);
function eventUrl(mcpUrl,pathname='/api/ai/events'){return new URL(pathname,endpoint(mcpUrl)).href;}
function cursorId(v){if(typeof v==='number')return Number.isSafeInteger(v)&&v>=0?v:undefined;if(typeof v!=='string'||!/^\d{1,15}$/.test(v))return undefined;const n=Number(v);return Number.isSafeInteger(n)?n:undefined;}
function boundedString(v,max=300){return typeof v==='string'?v.slice(0,max):undefined;}
function abortableDelay(ms,signal){return new Promise(resolve=>{if(signal.aborted)return resolve();const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve();};const timer=setTimeout(done,ms);signal.addEventListener('abort',done,{once:true});});}
class SSEParser {
  constructor(onFrame,onRetry){this.onFrame=onFrame;this.onRetry=onRetry;this.buffer='';this.decoder=new TextDecoder();this.event='';this.data=[];this.id=undefined;this.size=0;}
  push(bytes){this.buffer+=this.decoder.decode(bytes,{stream:true});if(this.buffer.length>MAX_FRAME)throw new Error('Evento SSE excede o limite.');let index;while((index=this.buffer.indexOf('\n'))>=0){let line=this.buffer.slice(0,index);this.buffer=this.buffer.slice(index+1);if(line.endsWith('\r'))line=line.slice(0,-1);this.line(line);}}
  line(line){if(!line){if(this.data.length){const raw=this.data.join('\n');let payload;try{payload=JSON.parse(raw);}catch{throw new Error('Evento SSE contém JSON inválido.');}this.onFrame({type:this.event||'message',id:this.id,data:payload});}this.event='';this.data=[];this.id=undefined;this.size=0;return;}if(line.startsWith(':'))return;const split=line.indexOf(':');const field=split===-1?line:line.slice(0,split);let value=split===-1?'':line.slice(split+1);if(value.startsWith(' '))value=value.slice(1);if(field==='event')this.event=value;else if(field==='data'){this.size+=value.length;if(this.size>MAX_FRAME)throw new Error('Evento SSE excede o limite.');this.data.push(value);}else if(field==='id'&&!value.includes('\0'))this.id=cursorId(value);else if(field==='retry'&&/^\d+$/.test(value))this.onRetry(Math.max(MIN_RETRY,Math.min(MAX_RETRY,Number(value))));}
}
async function readJSON(res){if(!res.body)throw new Error('Resposta sem corpo.');const reader=res.body.getReader();const decoder=new TextDecoder();let result='',size=0;try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_JSON)throw new Error('Snapshot excede 8 MiB.');result+=decoder.decode(value,{stream:true});}result+=decoder.decode();return JSON.parse(result);}finally{await reader.cancel().catch(()=>{});}}
function checkSnapshot(data){return data&&typeof data==='object'&&data.summary&&Array.isArray(data.services)&&Array.isArray(data.incidents);}
function statusTime(data){return typeof data?.lastCheckAt==='string'?data.lastCheckAt:'';}
class IncidentFeed {
  constructor({url,token,lastEventId,fetchImpl=globalThis.fetch,onChange=()=>{},onEvent=()=>{},onCursor=()=>{},minRetry=MIN_RETRY,delay=abortableDelay}){this.url=eventUrl(url);this.snapshotUrl=eventUrl(url,'/api/ai/incidents');this.token=normalizeToken(token);this.fetch=fetchImpl;this.cursor=cursorId(lastEventId);this.onChange=onChange;this.onEvent=onEvent;this.onCursor=onCursor;this.minRetry=minRetry;this.delay=delay;this.retryMs=minRetry;this.controller=new AbortController();this.data={connection:'connecting',summary:null,settings:null,services:[],incidents:[],recent:[],lastEventAt:null,error:null,snapshotError:null};this.refreshing=false;this.refreshWanted=false;this.closed=false;this.terminal=null;}
  emit(){if(!this.closed)this.onChange({...this.data,recent:[...this.data.recent]});}
  setConnection(connection,error=null){this.data.connection=connection;this.data.error=error;this.emit();}
  updateCursor(id){if(id===undefined||id===this.cursor)return;this.cursor=id;this.onCursor(id);}
  applySnapshot(data,force=false){if(!checkSnapshot(data))throw new Error('Snapshot de monitoramento inválido.');if(!force&&statusTime(data.summary)<statusTime(this.data.summary))return;this.data.summary=data.summary;this.data.settings=data.settings||this.data.settings;this.data.services=data.services;this.data.incidents=data.incidents;this.data.snapshotError=null;this.emit();}
  frame({type,id,data}){
    if(this.closed||this.terminal)return;
    this.data.lastEventAt=new Date().toISOString();
    if(type==='auth-expired'){this.terminal='unauthorized';this.setConnection('unauthorized','Chave expirada, revogada ou sem permissão de leitura. Confira as permissões no painel; reconecte com a mesma chave se ainda válida ou atualize a credencial se inválida.');this.current?.abort();return;}
    if(type==='snapshot'){// Cursor pode voltar após restauração do painel; o snapshot é a referência atual.
      this.applySnapshot(data,true);const next=id??cursorId(data.summary.sequence);if(next!==undefined)this.updateCursor(next);return;
    }
    if(DURABLE.has(type)){
      const eventId=id??cursorId(data?.id);if(eventId===undefined||!data?.incident||typeof data.incident.id!=='string')return;
      if(this.cursor!==undefined&&eventId<=this.cursor)return;
      this.updateCursor(eventId);const incident=data.incident;
      const item={type,id:eventId,at:boundedString(data.at,40)||new Date().toISOString(),incident};
      this.data.recent=[item,...this.data.recent].slice(0,50);
      this.data.incidents=[incident,...this.data.incidents.filter(x=>x.id!==incident.id)];
      this.onEvent(item);this.emit();return;
    }
    if(type==='status'||type==='settings'){
      const summary=type==='settings'?data?.summary:data;
      if(type==='settings'&&data?.settings)this.data.settings=data.settings;
      if(summary&&typeof summary==='object'&&statusTime(summary)>=statusTime(this.data.summary)){
        const changed=statusTime(summary)!==statusTime(this.data.summary);
        this.data.summary=summary;this.emit();if(changed||type==='settings'||this.data.snapshotError)this.requestSnapshot();
      }else this.emit();return;
    }
    if(type==='monitor-error'){this.data.snapshotError=boundedString(data?.message,300)||'O monitor do Jubart informou uma falha.';this.emit();}
  }
  requestSnapshot(){if(this.closed||this.terminal)return;this.refreshWanted=true;if(this.refreshing)return;this.refreshing=true;void (async()=>{try{while(this.refreshWanted&&!this.closed&&!this.terminal){this.refreshWanted=false;try{const signal=AbortSignal.any([this.controller.signal,AbortSignal.timeout(20000)]);const res=await this.fetch(this.snapshotUrl,{method:'GET',headers:{Authorization:`Bearer ${this.token}`,Accept:'application/json'},redirect:'error',signal});if(!res.ok){await res.body?.cancel().catch(()=>{});if([401,403].includes(res.status)){this.terminal='unauthorized';this.setConnection('unauthorized','A chave não possui acesso de leitura ou expirou.');this.current?.abort();return;}throw new Error(`HTTP ${res.status} ao consultar observações.`);}const data=await readJSON(res);if(!this.closed&&!this.terminal)this.applySnapshot(data);}catch(e){if(!this.closed&&!this.terminal){this.data.snapshotError=safeMessage(e,this.token);this.emit();}}}}finally{this.refreshing=false;}})();}
  start(){if(!this.task)this.task=this.loop().catch(e=>{if(!this.closed&&!this.terminal)this.setConnection('error',safeMessage(e,this.token));});return this.task;}
  stop(){if(this.closed)return;this.closed=true;this.controller.abort();this.current?.abort();void this.reader?.cancel().catch(()=>{});}
  async loop(){let failures=0;while(!this.closed&&!this.terminal){this.setConnection(failures?'reconnecting':'connecting',this.data.error);let timer,reader;const ctl=new AbortController();this.current=ctl;const onAbort=()=>ctl.abort();this.controller.signal.addEventListener('abort',onAbort,{once:true});let sawSnapshot=false;let retryAfter=0;const arm=()=>{clearTimeout(timer);timer=setTimeout(()=>ctl.abort(),45000);};try{arm();const headers={Authorization:`Bearer ${this.token}`,Accept:'text/event-stream','Cache-Control':'no-cache'};if(this.cursor!==undefined)headers['Last-Event-ID']=String(this.cursor);const res=await this.fetch(this.url,{method:'GET',headers,redirect:'error',signal:ctl.signal});if(!res.ok){await res.body?.cancel().catch(()=>{});if([401,403].includes(res.status)){this.terminal='unauthorized';this.setConnection('unauthorized','A chave não possui acesso de leitura ou expirou.');break;}if([404,405,501].includes(res.status)){this.terminal='unsupported';this.setConnection('unsupported','Esta versão do painel não disponibiliza o endpoint SSE.');break;}if(res.status===429){const seconds=Number(res.headers.get('retry-after'));retryAfter=Number.isFinite(seconds)?Math.min(MAX_RETRY,seconds*1000):0;}throw new Error(`HTTP ${res.status} ao conectar aos eventos.`);}if(!res.headers.get('content-type')?.includes('text/event-stream')||!res.body){await res.body?.cancel().catch(()=>{});this.terminal='unsupported';this.setConnection('unsupported','O endpoint não retornou um fluxo SSE.');break;}
      this.setConnection('connected');const parser=new SSEParser(frame=>{if(frame.type==='snapshot')sawSnapshot=true;this.frame(frame);},ms=>{this.retryMs=ms;});reader=res.body.getReader();this.reader=reader;while(!this.closed&&!this.terminal){const {done,value}=await reader.read();if(done)break;arm();parser.push(value);}if(!this.closed&&!this.terminal)throw new Error('O fluxo SSE foi encerrado.');
    }catch(e){if(!this.closed&&!this.terminal){failures=sawSnapshot?1:Math.min(failures+1,8);this.setConnection('reconnecting',safeMessage(e,this.token));}}finally{clearTimeout(timer);this.controller.signal.removeEventListener('abort',onAbort);ctl.abort();await reader?.cancel().catch(()=>{});if(this.reader===reader)this.reader=null;if(this.current===ctl)this.current=null;}
    if(!this.closed&&!this.terminal){const wait=Math.max(this.minRetry,retryAfter,Math.min(MAX_RETRY,this.retryMs*2**Math.max(0,failures-1)));await this.delay(wait,this.controller.signal);}
  }}
}
module.exports={IncidentFeed,SSEParser,eventUrl,cursorId};
