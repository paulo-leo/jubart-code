'use strict';
const path=require('node:path'),{spawn}=require('node:child_process'),projects=require('./projects.cjs'),environment=require('./project-environment.cjs'),{relativeFile,hasSecret,fail}=require('./security.cjs');
const SCRIPT=require('./runtime-path.cjs').runtimeScript('code-analysis.py'),SUPPORTED=/\.(?:py|js|mjs|cjs|jsx|ts|tsx|php|rb|go|rs|java|kt|cs|c|cpp|h|html|css|scss|vue|svelte|json)$/i;
const LIMITS={files:24,fileBytes:32768,inputBytes:250000};
function checkPath(value){const p=relativeFile(value);if(!SUPPORTED.test(p)||hasSecret(p)||/(?:^|\/)(?:package-lock\.json|composer\.lock|credentials?\.json|secrets?\.json)$/i.test(p))throw Error('Selecione um arquivo textual de código ou JSON permitido.');return p;}
function intent(value){const q=String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return /\b(?:analise|analisar|analyze|analyse|revise|revisar|review|inspecione|diagnostique|avalie)\b.{0,80}\b(?:projeto|project|codigo|code|codebase|repositorio|repository)\b/.test(q)&&! /\b(?:nao|not|don't|no)\s+(?:analise|analisar|analyze|analyse|revise|revisar|review|inspecione|diagnostique|avalie)\b/.test(q);}
function invoke(exe,payload,{signal}={}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(Error('Análise interrompida.'));
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(?:PATH|SYSTEMROOT|WINDIR|TEMP|TMP|TMPDIR|LANG|LC_ALL)$/i.test(k)));
  const child=spawn(exe,['-I','-S','-B','-X','utf8',SCRIPT],{cwd:path.dirname(SCRIPT),env,shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});let output='',settled=false;
  const finish=(err,result)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);err?reject(err):resolve(result);};
  const stop=()=>{child.kill();finish(Error('Análise interrompida.'));};
  const timer=setTimeout(()=>{child.kill();finish(Error('Tempo limite da análise Python.'));},8000);
  signal?.addEventListener('abort',stop,{once:true});child.stdout.setEncoding('utf8');child.stdout.on('data',chunk=>{output+=chunk;if(Buffer.byteLength(output)>48000){child.kill();finish(Error('Saída Python excedeu o limite.'));}});
  child.stderr.on('data',()=>{});child.stdin.on('error',()=>{});child.on('error',e=>finish(e));child.on('close',code=>{if(code!==0){finish(Error('A ferramenta Python não concluiu a análise.'));return;}try{finish(null,JSON.parse(output));}catch{finish(Error('Saída Python inválida.'));}});child.stdin.end(payload);
 });
}
async function run(project,relative,{signal,resolve=environment.discoverProgram,execute=invoke}={}){
 const command='Python · análise estática (AST, JSON, métricas)';
 try{
  if(project.location==='ssh')throw Error('Análise Python local indisponível para um projeto SSH.');
  if(signal?.aborted)throw Error('Análise interrompida.');
  const scope=relative?checkPath(relative):null,exe=await resolve('python');
  if(!exe)return {state:'unavailable',command,output:'Python não encontrado no host local. Nenhuma análise Python executada.',exitCode:null};
  const listing=scope?{rows:[{type:'file',path:scope}],truncated:false}:await projects.walk(project);
  const candidates=listing.rows.filter(x=>x.type==='file').flatMap(x=>{try{return [checkPath(x.path)];}catch{return [];}}).sort((a,b)=>a.split('/').length-b.split('/').length||a.localeCompare(b));
  const files=[],skipped=[];let sampleLimited=listing.truncated;
  for(const file of candidates){if(signal?.aborted)throw Error('Análise interrompida.');if(files.length>=LIMITS.files){sampleLimited=true;break;}try{const f=await projects.inspect(project,file);if(Buffer.byteLength(f.text)>LIMITS.fileBytes){skipped.push(file);continue;}const next={path:file,content:f.text};if(Buffer.byteLength(JSON.stringify({files:[...files,next]}))>LIMITS.inputBytes){sampleLimited=true;break;}files.push(next);}catch{skipped.push(file);}}
  if(!files.length)return {state:'unavailable',command,output:JSON.stringify({input:{scope:scope||'project',candidates:candidates.length,files:0},limitations:['Nenhum arquivo permitido e legível; não há resultado de análise.']}),exitCode:null};
  const result=await execute(exe,JSON.stringify({files}),{signal});
  if(!result||result.version!==1||!Array.isArray(result.files)||result.files.length!==files.length||result.files.some((r,i)=>r.path!==files[i].path)||result.totals?.files!==files.length)throw Error('Resultado da análise Python incompatível com a entrada.');
  const report={input:{scope:scope||'project',files:files.map(f=>f.path),candidates:candidates.length,skipped:skipped.length,limited:sampleLimited||skipped.length>0},output:result,observedAt:new Date().toISOString(),limitations:['Análise estática local; nenhum código do projeto foi executado.','Python: AST; JSON: parser; demais linguagens: métricas textuais, sem validação sintática.','Amostra delimitada a 24 arquivos, 32 KiB por arquivo e ao inventário acessível. Não é uma análise completa de segurança.']};
  return {state:'complete',command,output:JSON.stringify(report,null,2),exitCode:0};
 }catch(e){return {state:signal?.aborted?'cancelled':'error',command,output:fail(e),exitCode:null};}
}
module.exports={run,intent,checkPath};
