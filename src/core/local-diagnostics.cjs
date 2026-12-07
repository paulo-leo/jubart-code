'use strict';
// Typed, read-only diagnostic operations. No shell interpolation, model-defined
// executables, arbitrary argv, project scripts, network, or SSH operations.
const {spawn}=require('node:child_process');
const projects=require('./projects.cjs'),{findLocalProgram}=require('./git-delivery.cjs');
const {relativeFile,redact,fail,hasSecret}=require('./security.cjs');
const analysis=require('./code-analysis.cjs');
const CHECKS=Object.freeze(['workspace','runtime','syntax','analysis']);
function validate(check,relative){
 if(!CHECKS.includes(check))throw Error('Diagnóstico desconhecido.');
 if(check==='syntax'){const file=relativeFile(relative);if(!/\.(?:js|mjs|cjs)$/i.test(file))throw Error('Validação de sintaxe disponível para JavaScript (.js, .mjs, .cjs).');return file;}
 if(check==='analysis')return relative===undefined?null:analysis.checkPath(relative);
 if(relative!==undefined)throw Error('Este diagnóstico não aceita caminho.');
 return null;
}
function command(check,file){validate(check,file??undefined);return check==='analysis'?'Python · análise estática (AST, JSON, métricas)'+(file?' · '+file:''):check==='workspace'?'Inventário local e referências (somente leitura)':check==='runtime'?'node --version':'node --check · '+file+' (conteúdo verificado via stdin)';}
function runNode(exe,args,{root,input='',signal}={}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(Error('Diagnóstico interrompido.'));
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(?:PATH|SYSTEMROOT|WINDIR|TEMP|TMP|TMPDIR|LANG|LC_ALL)$/i.test(k)));
  let child;try{child=spawn(exe,args,{cwd:root,env,shell:false,windowsHide:true,stdio:['pipe','pipe','pipe']});}catch(e){reject(e);return;}
  let result='',truncated=false,settled=false;
  const finish=(err,value)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);err?reject(err):resolve(value);};
  const abort=()=>{child.kill();finish(Error('Diagnóstico interrompido.'));};
  const timer=setTimeout(()=>{child.kill();finish(Error('Tempo limite do diagnóstico.'));},8000);
  signal?.addEventListener('abort',abort,{once:true});
  const collect=b=>{if(result.length>=12000){truncated=true;return;}result+=String(b).slice(0,12000-result.length);};
  child.stdout.on('data',collect);child.stderr.on('data',collect);child.stdin.on('error',()=>{});
  child.on('error',e=>finish(e));child.on('close',code=>finish(null,{state:code===0?'complete':'error',exitCode:code,output:redact(result).trim()+(truncated?'\n[saída limitada]':'')}));
  child.stdin.end(input);
 });
}
async function run(project,check,relative,{signal,resolve=findLocalProgram,execute=runNode,candidate,pythonResolve,pythonExecute,candidateModuleType}={}){
 const file=validate(check,relative),label=command(check,file)+(candidate!==undefined?' · proposta em memória':'');
 if(check==='analysis')return analysis.run(project,file??undefined,{signal,...(pythonResolve?{resolve:pythonResolve}:{}),...(pythonExecute?{execute:pythonExecute}:{})});
 try{
  if(project.location==='ssh')throw Error('Diagnóstico local não está disponível para um projeto remoto.');
  const root=await projects.rootOf(project);if(signal?.aborted)throw Error('Diagnóstico interrompido.');
  if(check==='workspace'){
   const listing=await projects.walk(project,{includeVisualReferences:true}),paths=listing.rows.filter(x=>x.type==='file').map(x=>x.path).filter(p=>redact(p)===p).slice(0,100);
   const data={paths,truncated:listing.truncated||listing.rows.filter(x=>x.type==='file').length>paths.length,web:await require('./web-delivery.cjs').facts(project)};
   return {state:'complete',command:label,output:JSON.stringify(data,null,2).slice(0,12000),paths,exitCode:null};
  }
  const exe=await resolve('node');if(!exe)return {state:'unavailable',command:label,output:'Node.js não encontrado no ambiente local.',exitCode:null};
  if(check==='runtime'){const r=await execute(exe,['--version'],{root,signal});return {...r,command:label};}
  let observed;
  if(candidate!==undefined){if(typeof candidate!=='string'||Buffer.byteLength(candidate)>256*1024||candidate.includes('\0')||hasSecret(candidate))throw Error('Proposta inválida ou contém possível credencial.');observed={text:candidate};}
  else observed=await projects.inspect(project,file);
  let mode=file.endsWith('.cjs')?'commonjs':'module';
  if(file.endsWith('.js')&&candidate!==undefined&&['module','commonjs'].includes(candidateModuleType))mode=candidateModuleType;
  else if(file.endsWith('.js')){try{const manifest=await projects.inspect(project,'package.json');mode=JSON.parse(manifest.text).type==='module'?'module':'commonjs';}catch{mode='commonjs';}}
  const args=['--check','--input-type='+mode],r=await execute(exe,args,{root,input:observed.text,signal});
  return {...r,command:label,output:r.output|| (r.state==='complete'?'Sintaxe JavaScript válida (não executada).':'Não foi possível validar a sintaxe.'),...(observed.hash?{hash:observed.hash}:{})};
 }catch(e){return {state:signal?.aborted?'cancelled':'error',command:label,output:fail(e),exitCode:null};}
}
module.exports={CHECKS,validate,command,run};
