'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),{execFile}=require('node:child_process'),{promisify}=require('node:util');
const {endpoint,hasSecret}=require('./security.cjs'),{readBounded}=require('./providers.cjs');
const MAX=44+90*16000*2, SECRET='voice:api';
const defaults=()=>({backend:'api',url:'https://api.openai.com/v1',model:'whisper-1',language:'pt',executable:'',modelFile:''});
function normalize(raw={}){
 const backend=raw.backend==='local'?'local':'api',language=['auto','pt','en','es'].includes(raw.language)?raw.language:'pt';
 if(backend==='local'){
  const executable=String(raw.executable||''),modelFile=String(raw.modelFile||'');
  if(!path.isAbsolute(executable)||!/^whisper-cli(?:\.exe)?$/i.test(path.basename(executable))||!path.isAbsolute(modelFile)||!modelFile.endsWith('.bin')||[executable,modelFile].some(s=>s.length>4096||/[\x00-\x1f]/.test(s)||hasSecret(s)))throw Error('Selecione o executável whisper-cli e o modelo .bin.');
  return {...defaults(),backend,language,executable,modelFile};
 }
 const url=endpoint(raw.url||defaults().url),model=String(raw.model||'').trim();
 if(url.length>500||hasSecret(url)||!/^[a-zA-Z0-9._:/-]{1,160}$/.test(model)||hasSecret(model))throw Error('Modelo ou endereço de transcrição inválido.');
 return {...defaults(),backend,language,url,model};
}
function loopback(url){return ['localhost','127.0.0.1','[::1]'].includes(new URL(url).hostname);}
function wav(raw){
 if(typeof raw!=='string'||raw.length>Math.ceil(MAX/3)*4||raw.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))throw Error('Gravação inválida ou muito longa.');
 const b=Buffer.from(raw,'base64');
 if(b.length<44+3200||b.length>MAX||b.toString('ascii',0,4)!=='RIFF'||b.readUInt32LE(4)!==b.length-8||b.toString('ascii',8,16)!=='WAVEfmt '||b.readUInt32LE(16)!==16||b.readUInt16LE(20)!==1||b.readUInt16LE(22)!==1||b.readUInt32LE(24)!==16000||b.readUInt32LE(28)!==32000||b.readUInt16LE(32)!==2||b.readUInt16LE(34)!==16||b.toString('ascii',36,40)!=='data'||b.readUInt32LE(40)!==b.length-44||b.length%2)throw Error('Gravação WAV inválida ou muito curta.');
 return b;
}
async function checkLocal(config){for(const f of [config.executable,config.modelFile]){const st=await fs.stat(f);if(!st.isFile())throw Error('Arquivo do Whisper indisponível.');}await fs.access(config.executable,require('node:fs').constants.X_OK);}
function transcript(text){if(typeof text!=='string'||text.length>24000)throw Error('Resposta de transcrição inválida.');return text.trim();}
async function transcribe(config,key,buffer,{signal,fetcher=fetch,run=promisify(execFile)}={}){
 if(config.backend==='api'){
  if(!key&&!loopback(config.url))throw Error('Configure a chave da API de transcrição.');
  const form=new FormData();form.append('file',new Blob([buffer],{type:'audio/wav'}),'ditado.wav');form.append('model',config.model);if(config.language!=='auto')form.append('language',config.language);
  let response;try{response=await fetcher(config.url+'/audio/transcriptions',{method:'POST',body:form,headers:key?{Authorization:'Bearer '+key}:{},redirect:'error',signal:AbortSignal.any([signal||new AbortController().signal,AbortSignal.timeout(120000)])});}catch{throw Error('Não foi possível acessar o serviço de transcrição.');}
  if(!response.ok){await response.body?.cancel().catch(()=>{});throw Error('Falha na API de transcrição (HTTP '+response.status+').');}
  const data=JSON.parse(await readBounded(response,65536));return transcript(data.text);
 }
 await checkLocal(config);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-voice-')),file=path.join(dir,'audio.wav'),out=path.join(dir,'transcript');
 try{await fs.writeFile(file,buffer,{mode:0o600});const env={};for(const k of ['PATH','HOME','USERPROFILE','SystemRoot','WINDIR','TEMP','TMP','LANG','LC_ALL'])if(process.env[k])env[k]=process.env[k];
  try{await run(config.executable,['-m',config.modelFile,'-f',file,'-l',config.language,'-otxt','-of',out,'-nt','-np'],{cwd:dir,env,signal,timeout:120000,maxBuffer:128*1024,windowsHide:true,shell:false});}catch{throw Error('Whisper local não concluiu a transcrição.');}
  if((await fs.stat(out+'.txt')).size>65536)throw Error('Resposta de transcrição inválida.');return transcript(await fs.readFile(out+'.txt','utf8'));
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
module.exports={SECRET,defaults,normalize,loopback,wav,checkLocal,transcribe};
