'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const {redact}=require('../security.cjs');
const {findProgram}=require('./index.cjs');
const {nativePhase}=require('../chat-progress.cjs'),billing=require('../ai-billing.cjs');
function nativeArgs(provider,cwd,images=[]){const model=provider.model?['--model',provider.model]:[];if(provider.kind==='codex-native')return ['exec','--json','--ephemeral','--ignore-user-config','--skip-git-repo-check','--sandbox','read-only','--color','never','--disable','shell_tool','--disable','unified_exec','--disable','apps','--disable','plugins','--disable','hooks','--disable','multi_agent','--disable','multi_agent_v2','--disable','memories','-c','approval_policy="never"','-c','web_search="disabled"','-C',cwd,...model,...images.map(file=>'--image='+file),'-'];return ['--print','--output-format','stream-json','--verbose','--include-partial-messages','--no-session-persistence','--restricted','--disable-slash-commands','--no-chrome','--tools','','--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--allowedTools','','--permission-mode','default',...model,...(images.length?['--input-format','stream-json']:[])];}
async function nativeChat(provider,messages,{signal,onText=()=>{},onProgress=()=>{},onUsage=()=>{},resolve=findProgram,images=[]}={}){
 onProgress('resolve_client');const file=await resolve(provider.kind==='codex-native'?'codex':'claude');if(!file)throw Error('Cliente nativo não encontrado no PATH.');
 onProgress('launch_client');const cwd=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-code-text-'));try{
  if(!Array.isArray(images)||images.length>2)throw Error('Imagens inválidas.');
  const imageFiles=[],validatedImages=[];for(const [i,value] of images.entries()){if(typeof value!=='string'||value.length>5600000||!/^[A-Za-z0-9+/=]+$/.test(value))throw Error('Imagem inválida.');const bytes=Buffer.from(value,'base64');if(bytes.length>4*1024*1024||!bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw Error('Imagem PNG inválida.');if(provider.kind==='codex-native'){const dest=path.join(cwd,'reference-'+i+'.png');await fs.writeFile(dest,bytes,{mode:0o600,flag:'wx'});imageFiles.push(dest);}else if(provider.kind==='claude-native'){validatedImages.push(bytes.toString('base64'));}else throw Error('Cliente nativo não suporta imagens.');}
  return await new Promise((resolve,reject)=>{
  let nativeFailure=null,done=false,output='',buffer='',timer,child;const codex=provider.kind==='codex-native',items=new Map();let lastText=0,lastEmitted='',firstText=true,providerFailed=false;const emitText=(force=false)=>{if(done||!output.trim()||output===lastEmitted)return;if(firstText){firstText=false;onProgress('text_received');}if(force||Date.now()-lastText>=90){lastText=Date.now();lastEmitted=output;onText(redact(output));}};
  const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);err?reject(err):resolve(value);};
  const abort=()=>{child?.kill();finish(Error('Resposta interrompida.'));};
  let claudeStreamed=false;
  const parse=line=>{
   if(done)return;let e;try{e=JSON.parse(line);}catch{return;}
   if(e.type==='turn.completed'&&e.usage||e.type==='result'&&e.usage)onUsage(e.usage);
   const phase=nativePhase(provider.kind,e);
   if(phase==='failed'){providerFailed=true;const detail=e.error||{message:typeof e.message==='string'?e.message:typeof e.result==='string'?e.result:''};const type=billing.classify(null,detail);if(type!=='unknown')nativeFailure=billing.providerError(null,detail);}
   if(phase&&phase!=='provider_finished')onProgress(phase);
   if(codex&&['item.updated','item.completed'].includes(e.type)&&e.item?.type==='agent_message'){
    items.set(e.item.id||'answer',String(e.item.text||''));output=[...items.values()].join('\n\n').slice(0,120000);emitText();
   }else if(!codex&&e.type==='stream_event'&&e.event?.type==='content_block_delta'&&typeof e.event.delta?.text==='string'){
    if(!claudeStreamed){claudeStreamed=true;output='';}
    output=(output+e.event.delta.text).slice(0,120000);emitText();
   }else if(!codex&&e.type==='assistant'&&!claudeStreamed&&Array.isArray(e.message?.content)){
    const text=e.message.content.filter(x=>x?.type==='text'&&typeof x.text==='string').map(x=>x.text).join('\n');if(text){output=text.slice(0,120000);emitText();}
   }else if(!codex&&e.type==='result'&&typeof e.result==='string'&&e.result.trim()){
    output=e.result.slice(0,120000);emitText(true);
   }
   if(phase==='provider_finished')onProgress(phase);
  };
  try{if(signal?.aborted)return finish(Error('Resposta interrompida.'));const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(?:password|secret|token|api[_-]?key|authorization|credential)/i.test(k)));child=spawn(file,nativeArgs(provider,cwd,codex?imageFiles:validatedImages),{cwd,env,shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});child.once('spawn',()=>{if(!done)onProgress('client_started');});child.stdout.setEncoding('utf8');child.stdout.on('data',chunk=>{buffer+=chunk;let i;while((i=buffer.indexOf('\n'))>=0){parse(buffer.slice(0,i));buffer=buffer.slice(i+1);}if(buffer.length>1024*1024)abort();});child.stderr.resume();child.on('error',()=>finish(Error('Não foi possível iniciar cliente nativo em modo isolado.')));child.on('close',code=>{if(done)return;if(buffer.trim())parse(buffer);emitText(true);if(code===0&&!providerFailed&&output.trim())onProgress('provider_finished');finish(code!==0||providerFailed||!output.trim()?(nativeFailure||Error(images.length?'Cliente nativo não concluiu a análise de imagem. Confira versão, login e suporte à visão do modelo.':'Cliente nativo não concluiu no modo isolado. Confira versão e login.')):null,redact(output));});signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(()=>{const e=new Error('Tempo limite do provedor nativo (180 s).');e.code='ETIMEDOUT';finish(e);child?.kill();},180000);child.stdin.on('error',()=>{});const prompt=messages.map(m=>m.role.toUpperCase()+':\n'+m.content).join('\n\n');const wire=!codex&&validatedImages.length?JSON.stringify({type:'user',message:{role:'user',content:[{type:'text',text:prompt},...validatedImages.map(data=>({type:'image',source:{type:'base64',media_type:'image/png',data}}))]},parent_tool_use_id:null,session_id:''})+'\n':prompt;child.stdin.end(wire,()=>{if(!done)onProgress('request_sent');});}catch(e){finish(Error('Cliente nativo indisponível.'));}
 });}finally{await fs.rm(cwd,{recursive:true,force:true});}
}
module.exports={nativeArgs,nativeChat};
