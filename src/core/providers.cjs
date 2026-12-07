'use strict';
const {apiPhase}=require('./chat-progress.cjs'),billing=require('./ai-billing.cjs');
const {nativeArgs,nativeChat}=require('./plugins/native-chat.cjs');
const {findProgram,nativeStatus}=require('./plugins/index.cjs');
const {endpoint,safeName,redact}=require('./security.cjs');
const PRESETS=[
 {id:'openai',brand:'openai',name:'OpenAI',kind:'openai',url:'https://api.openai.com/v1',model:'',hint:'GPT e modelos de programação'},
 {id:'anthropic',brand:'claude',name:'Anthropic · Claude',kind:'anthropic',url:'https://api.anthropic.com/v1',model:'',hint:'Claude Messages API'},
 {id:'deepseek',brand:'deepseek',name:'DeepSeek',kind:'openai',url:'https://api.deepseek.com',model:'deepseek-flash',hint:'API oficial · Flash e Pro'},
 {id:'gemini',brand:'gemini',name:'Google Gemini',kind:'openai',url:'https://generativelanguage.googleapis.com/v1beta/openai',model:'',hint:'Gemini · API compatível'},
 {id:'opencode',brand:'opencode',name:'OpenCode Models',kind:'openai',url:'https://opencode.ai/inference/v1',model:'',hint:'Catálogo de modelos OpenCode · API'},
 {id:'opencode-go',brand:'opencode',name:'OpenCode Go',kind:'openai',url:'https://opencode.ai/inference/go/v1',model:'',hint:'Modelos da assinatura Go · API'},
 {id:'openrouter',brand:'openrouter',name:'OpenRouter',kind:'openai',url:'https://openrouter.ai/api/v1',model:'',hint:'Catálogo de múltiplos provedores'},
 {id:'mistral',brand:'mistral',name:'Mistral AI',kind:'openai',url:'https://api.mistral.ai/v1',model:'',hint:'Mistral e modelos de código'},
 {id:'groq',brand:'groq',name:'Groq',kind:'openai',url:'https://api.groq.com/openai/v1',model:'',hint:'Inferência de modelos via API'},
 {id:'grok',brand:'grok',name:'Grok · xAI',kind:'responses',url:'https://api.x.ai/v1',model:'',hint:'Grok · Responses API'},
 {id:'ollama',brand:'ollama',name:'Ollama',kind:'openai',url:'http://127.0.0.1:11434/v1',model:'',localRuntime:true,hint:'Gerenciador de modelos locais · Llama, DeepSeek, Qwen, Mistral e outros'},
 {id:'lmstudio',brand:'lmstudio',name:'LM Studio',kind:'openai',url:'http://127.0.0.1:1234/v1',model:'',localRuntime:true,hint:'Servidor local de modelos GGUF e outros formatos compatíveis'},
 {id:'llamacpp',brand:'llamacpp',name:'llama.cpp',kind:'openai',url:'http://127.0.0.1:8080/v1',model:'',localRuntime:true,hint:'Servidor de inferência local · modelos GGUF'},
 {id:'vllm',brand:'vllm',name:'vLLM',kind:'openai',url:'http://127.0.0.1:8000/v1',model:'',localRuntime:true,hint:'Servidor de inferência compatível com OpenAI'},

 {id:'codex',brand:'openai',name:'Codex CLI',kind:'codex-native',url:'',model:'',hint:'Sessão nativa · texto e imagens'},
 {id:'claude',brand:'claude',name:'Claude Code',kind:'claude-native',url:'',model:'',hint:'Sessão nativa · texto e imagens'},
 {id:'custom',brand:'custom',name:'API personalizada',kind:'openai',url:'',model:'',hint:'Chat Completions, Responses ou Messages'}
];
function brandForProvider(raw){if(raw.kind==='codex-native')return 'openai';if(raw.kind==='claude-native')return 'claude';try{const url=new URL(raw.url),loop=['localhost','127.0.0.1','[::1]'].includes(url.hostname);if(loop)return PRESETS.find(p=>p.localRuntime&&new URL(p.url).port===url.port)?.brand||'custom';return PRESETS.find(p=>p.url&&!p.localRuntime&&new URL(p.url).hostname===url.hostname)?.brand||'custom';}catch{return 'custom';}}
function modelFamily(model){const q=String(model||'').toLowerCase();if(/deepseek/.test(q))return 'DeepSeek';if(/qwen|qwq/.test(q))return 'Qwen';if(/codestral|mistral|mixtral|devstral/.test(q))return 'Mistral';if(/llama|code-llama/.test(q))return 'Meta · Llama';if(/gemma/.test(q))return 'Google · Gemma';if(/phi[-:_. ]?\d/.test(q))return 'Microsoft · Phi';if(/starcoder/.test(q))return 'StarCoder';return '';}
async function probeLocal(runtimeId,{fetcher=fetch}={}){
 const p=PRESETS.find(x=>x.id===runtimeId&&x.localRuntime===true);if(!p)throw Error('Motor local desconhecido.');
 try{const r=await fetcher(p.url+'/models',{redirect:'error',signal:AbortSignal.timeout(3500),headers:{Accept:'application/json'}});if(!r.ok){await r.body?.cancel().catch(()=>{});return {id:p.id,status:[401,403].includes(r.status)?'auth':'unavailable',models:[]};}
  const data=JSON.parse(await readBounded(r,512*1024));if(!Array.isArray(data.data))return {id:p.id,status:'unavailable',models:[]};
  const models=[...new Set(data.data.filter(x=>safeName(x?.id)).map(x=>x.id))].slice(0,200).map(name=>({id:name,family:modelFamily(name)}));return {id:p.id,status:'available',models};
 }catch{return {id:p.id,status:'unavailable',models:[]};}
}
function normalizeProvider(raw){if(!safeName(raw?.name)||!['openai','anthropic','responses','codex-native','claude-native'].includes(raw.kind))throw Error('Provedor inválido.');const native=raw.kind.endsWith('-native');const model=String(raw.model||'').trim();if(model.length>160||/[\x00-\x1f\x7f]/.test(model))throw Error('Informe o identificador do modelo.');const p={name:raw.name.trim(),kind:raw.kind,url:native?'':endpoint(raw.url),model};return {...p,brand:brandForProvider(p)};}
async function readBounded(response,limit=2*1024*1024){if(!response.body)throw Error('Resposta sem corpo.');const r=response.body.getReader(),chunks=[];let size=0;try{for(;;){const {done,value}=await r.read();if(done)break;size+=value.length;if(size>limit)throw Error('Resposta excede o limite.');chunks.push(Buffer.from(value));}return Buffer.concat(chunks).toString('utf8');}finally{await r.cancel().catch(()=>{});}}
async function streamEvents(response,onEvent){if(!response.body)throw Error('Resposta sem fluxo.');const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',size=0;const emit=frame=>{const data=frame.split(/\r?\n/).filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trimStart()).join('\n');if(!data||data==='[DONE]')return;try{onEvent(JSON.parse(data));}catch(e){if(!(e instanceof SyntaxError))throw e;}};
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>4*1024*1024)throw Error('Resposta excede o limite.');buffer+=decoder.decode(value,{stream:true});let m;while((m=/\r?\n\r?\n/.exec(buffer))){const frame=buffer.slice(0,m.index);buffer=buffer.slice(m.index+m[0].length);emit(frame);}if(buffer.length>1024*1024)throw Error('Evento excede o limite.');}buffer+=decoder.decode();if(buffer.trim())emit(buffer);}finally{await reader.cancel().catch(()=>{});}}
function headers(provider,key){return provider.kind==='anthropic'?{'Content-Type':'application/json','x-api-key':key,'anthropic-version':'2023-06-01'}:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})};}
async function apiChat(provider,key,messages,{signal,onText=()=>{},onProgress=()=>{},onUsage=()=>{},fetcher=fetch,images=[]}={}){
 if(!provider.model)throw Error('Escolha ou descubra um modelo nas configurações do provedor.');
 const anthropic=provider.kind==='anthropic',responses=provider.kind==='responses',url=endpoint(provider.url)+(anthropic?'/messages':responses?'/responses':'/chat/completions');
 if(images.length){if(images.length>2||images.some(x=>typeof x!=='string'||x.length>5600000||!/^[A-Za-z0-9+/=]+$/.test(x)))throw Error('Imagens inválidas.');messages=messages.map((m,i)=>i===messages.length-1&&m.role==='user'?{...m,content:[{type:responses?'input_text':'text',text:m.content},...images.map(data=>anthropic?{type:'image',source:{type:'base64',media_type:'image/png',data}}:responses?{type:'input_image',image_url:'data:image/png;base64,'+data}:{type:'image_url',image_url:{url:'data:image/png;base64,'+data}})]}:m);}
 const body=anthropic?{model:provider.model,max_tokens:8192,stream:true,system:messages.filter(m=>m.role==='system').map(m=>m.content).join('\n'),messages:messages.filter(m=>m.role!=='system')}:responses?{model:provider.model,input:messages,stream:true,store:false}:{model:provider.model,messages,stream:true,...(['openai','deepseek'].includes(brandForProvider(provider))?{stream_options:{include_usage:true}}:{})};
 onProgress('request_sent');const res=await fetcher(url,{method:'POST',headers:headers(provider,key),body:JSON.stringify(body),redirect:'error',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(180000)]):AbortSignal.timeout(180000)});
 if(!res.ok){let error={};try{const d=JSON.parse(await readBounded(res,65536));error=d.error||d;}catch{}throw billing.providerError(res.status,error,Number(res.headers.get('retry-after')));}
 onProgress('response_connected');let output='',lastText=0,lastEmitted='';const add=t=>{if(typeof t!=='string'||!t)return;const first=!output;output=(output+t).slice(0,120000);if(first)onProgress('text_received');if(first||Date.now()-lastText>=90){lastText=Date.now();lastEmitted=output;onText(redact(output));}};
 if((res.headers.get('content-type')||'').includes('text/event-stream'))await streamEvents(res,e=>{const phase=apiPhase(provider.kind,e);if(phase)onProgress(phase);if(e.usage||e.message?.usage||e.response?.usage)onUsage(e.usage||e.message?.usage||e.response?.usage);if(e.error||e.type==='error'||['response.failed','response.incomplete'].includes(e.type))throw billing.providerError(null,e.error||e.response?.error||e);add(anthropic?e.type==='content_block_delta'?e.delta?.text:null:responses?e.type==='response.output_text.delta'?e.delta:null:e.choices?.[0]?.delta?.content);});
 else{const data=JSON.parse(await readBounded(res));if(data.usage||data.usageMetadata)onUsage(data.usage||data.usageMetadata);if(data.error||['failed','incomplete'].includes(data.status))throw billing.providerError(null,data.error||data);add(anthropic?(data.content||[]).map(x=>x.text||'').join(''):responses?data.output_text||((data.output||[]).flatMap(x=>Array.isArray(x.content)?x.content:[]).filter(x=>x.type==='output_text').map(x=>x.text||'').join('')):data.choices?.[0]?.message?.content);}
 if(!output.trim())throw Error('O modelo não retornou texto.');if(output!==lastEmitted)onText(redact(output));onProgress('provider_finished');return redact(output);
}
function modelProtocol(model){const api=model?.api;if(!api||typeof api!=='object')return null;return api['chat-completions']?'openai':api['messages']?'anthropic':api['responses']?'responses':null;}
async function listModels(provider,key,{fetcher=fetch}={}){if(provider.kind.endsWith('-native'))return {models:[],note:'Informe um modelo aceito pelo cliente ou deixe o padrão.'};const url=endpoint(provider.url)+'/models';const r=await fetcher(url,{headers:headers(provider,key),redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok){await r.body?.cancel().catch(()=>{});throw Error('Catálogo respondeu HTTP '+r.status+'.');}const d=JSON.parse(await readBounded(r));const rows=(Array.isArray(d.data)?d.data:[]).filter(x=>safeName(x?.id)&&x.id.length<160);
 if(brandForProvider(provider)==='opencode'){const compatible=rows.map(x=>[x.id,modelProtocol(x)]).filter(x=>x[1]).slice(0,200);return {models:compatible.map(x=>x[0]),protocols:Object.fromEntries(compatible),note:compatible.length?'O protocolo é selecionado a partir do catálogo oficial.':'O catálogo não anunciou modelos compatíveis com Chat Completions, Responses ou Messages. Informe manualmente um modelo e protocolo suportados.'};}
 return {models:rows.map(x=>x.id).slice(0,200)};
}
async function chat(provider,key,messages,options){return provider.kind.endsWith('-native')?nativeChat(provider,messages,options):apiChat(provider,key,messages,options);}
module.exports={PRESETS,brandForProvider,probeLocal,modelFamily,normalizeProvider,modelProtocol,apiChat,listModels,nativeStatus,nativeArgs,findProgram,chat,readBounded,streamEvents};
