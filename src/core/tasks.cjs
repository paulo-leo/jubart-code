'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{execFile}=require('node:child_process'),{promisify}=require('node:util');
const {rootOf}=require('./projects.cjs'),{findLocalProgram:findProgram}=require('./git-delivery.cjs'),{redact,hasSecret,sha}=require('./security.cjs');
async function baseTaskInfo(project,kind){const root=await rootOf(project);
 if(kind==='git'){return {program:'git',args:['--no-pager','--no-optional-locks','-c','core.fsmonitor=false','-c','core.untrackedCache=false','status','--short','--branch'],root,detail:'Status somente leitura.'};}
 if(!['test','build','dependencies'].includes(kind))throw Error('Tarefa não suportada.');
 async function manifest(name){const file=path.join(root,name);let st;try{st=await fs.lstat(file);}catch(e){if(e.code==='ENOENT')return null;throw e;}if(!st.isFile()||st.isSymbolicLink()||st.size>512*1024)throw Error('Manifesto inválido.');const raw=await fs.readFile(file,'utf8');return {name,raw,data:JSON.parse(raw)};}
 const npm=await manifest('package.json');
 if(kind==='dependencies'){
  const deps={...npm?.data?.dependencies,...npm?.data?.devDependencies};
  if(!npm||!Object.keys(deps).length)throw Error('Nenhuma dependência npm declarada.');
  if(npm.data.packageManager&&!String(npm.data.packageManager).startsWith('npm@'))throw Error('O projeto usa outro gerenciador de pacotes.');
  if(Object.values(deps).some(v=>typeof v!=='string'||!v.trim()||/^(?:file:|link:|git\+|https?:|ssh:|workspace:|github:|gitlab:|bitbucket:)/i.test(v)||v.includes('/')))throw Error('Dependências externas ou locais precisam de instalação revisada fora deste fluxo.');
  const dir=await fs.lstat(path.join(root,'node_modules')).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(dir){if(!dir.isDirectory()||dir.isSymbolicLink())throw Error('Pasta node_modules inválida.');throw Error('node_modules já existe; dependências não serão reinstaladas automaticamente.');}
  return {program:'npm',args:['install','--ignore-scripts','--no-audit','--no-fund'],root,detail:'Instala dependências declaradas do npm, sem scripts de ciclo de vida. Requer acesso ao registro, pode criar package-lock.json e node_modules.',manifest:npm.raw,manifestName:npm.name};
 }
 const script=npm?.data?.scripts?.[kind],configuration=await require('./project-environment.cjs').read(project),preferPHP=kind==='test'&&configuration.config?.projectType==='php';
 if(!preferPHP&&typeof script==='string'&&script.trim()&&script.length<=3000&&!hasSecret(script))return {program:'npm',args:['--ignore-scripts','run',kind],root,detail:script,manifest:npm.raw,manifestName:npm.name};
 if(kind==='test'){const composer=await manifest('composer.json'),value=composer?.data?.scripts?.test;if(value!==undefined){const list=Array.isArray(value)?value:[value];if(list.length&&list.length<=10&&list.every(x=>typeof x==='string'&&x.trim()&&x.length<=3000&&!hasSecret(x)))return {program:'composer',args:['run-script','test','--no-interaction'],root,detail:list.join('\n'),manifest:composer.raw,manifestName:composer.name};}}
 if(kind==='test'){
  const composer=await manifest('composer.json'),deps={...composer?.data?.require,...composer?.data?.['require-dev']};
  async function checked(relative){const file=path.join(root,...relative.split('/'));try{const st=await fs.lstat(file);if(!st.isFile()||st.isSymbolicLink()||st.size>512*1024||await fs.realpath(file)!==file)return null;const bytes=await fs.readFile(file);return sha(bytes);}catch{return null;}}
  // Use only verified, conventional local PHP test runners; never infer from project name.
  const config=await checked('phpunit.xml')||await checked('phpunit.xml.dist'),autoload=await checked('vendor/autoload.php');
  const hasRunner=Object.hasOwn(deps,'phpunit/phpunit')||Object.hasOwn(deps,'pestphp/pest');
  if(composer&&config&&autoload&&hasRunner){const artisan=Object.hasOwn(deps,'laravel/framework')?await checked('artisan'):null;
   if(artisan)return {program:'php',args:['artisan','test'],root,detail:'Laravel · runner e configuração detectados. Executa os testes do projeto.',manifest:composer.raw,manifestName:composer.name,runnerProof:[artisan,autoload,config]};
   const phpunit=Object.hasOwn(deps,'phpunit/phpunit')?await checked('vendor/bin/phpunit'):null;
   if(phpunit)return {program:'php',args:['vendor/bin/phpunit'],root,detail:'PHPUnit instalado e configuração detectada.',manifest:composer.raw,manifestName:composer.name,runnerProof:[phpunit,autoload,config]};
  }
 }
 if(preferPHP&&typeof script==='string'&&script.trim()&&script.length<=3000&&!hasSecret(script))return {program:'npm',args:['--ignore-scripts','run',kind],root,detail:script,manifest:npm.raw,manifestName:npm.name};
 throw Error('Script '+kind+' não encontrado em package.json ou composer.json.');
}
async function taskInfo(project,kind){const spec=await baseTaskInfo(project,kind);if(kind==='git')return spec;return {...spec,...await require('./project-environment.cjs').executionSpec(project,spec.program)};}
function taskFingerprint(spec){return sha(Buffer.from(JSON.stringify([spec.root,spec.program,spec.args,spec.detail,spec.manifestName,spec.manifest,spec.runnerProof,spec.configHash,spec.runtime])));}
async function runTask(project,kind,{confirm,expectedSpec,signal,resolve=findProgram,run=promisify(execFile)}={}){
 if(signal?.aborted)return {state:'cancelled',output:'Cancelado antes de executar.',exitCode:null};
 const before=await taskInfo(project,kind);if(expectedSpec&&taskFingerprint(before)!==expectedSpec)throw Error('A tarefa mudou desde a proposta. Gere nova prévia.');if(kind!=='git'&&!await confirm(before))return {state:'cancelled',command:before.program+' '+before.args.join(' '),output:'Cancelado antes de executar.'};
 if(signal?.aborted)return {state:'cancelled',output:'Cancelado antes de executar.',exitCode:null};
 const current=await taskInfo(project,kind);if(taskFingerprint(current)!==taskFingerprint(before))throw Error('Manifesto mudou desde a revisão.');
 let exe=current.runtime?.exe||await resolve(current.program),prefix=current.runtime?.prefix||[];
 if(!exe&&process.platform==='win32'&&current.program==='npm'){const node=await resolve('node');if(node){const cli=path.join(path.dirname(node),'node_modules','npm','bin','npm-cli.js');try{if((await fs.lstat(cli)).isFile()){exe=node;prefix=[cli];}}catch{}}}
 if(!exe)throw Error('Programa '+current.program+' não encontrado no computador.');
 const command=(current.runtime?.display||current.program)+' '+current.args.join(' '),env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(?:password|secret|token|api.?key|authorization|credential)/i.test(k)&&!/^GIT_/i.test(k)&&!['NODE_OPTIONS','BASH_ENV','ENV','LD_PRELOAD'].includes(k)));
 if(current.runtime?.dirs?.length){const key=Object.keys(env).find(k=>k.toLowerCase()==='path')||'PATH';env[key]=[...current.runtime.dirs,env[key]||''].join(path.delimiter);}
 if(kind==='git'){Object.assign(env,{GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null',GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1'});const opts={cwd:current.root,env,shell:false,timeout:10000,maxBuffer:128*1024};const top=String((await run(exe,['rev-parse','--show-toplevel'],opts)).stdout).trim();if(await fs.realpath(top)!==current.root)throw Error('Cadastre a raiz do repositório Git.');try{const filters=await run(exe,['config','--get-regexp','^filter\\..*\\.(clean|process)$'],opts);if(String(filters.stdout).trim())throw Error('Filtros externos Git não são executados.');}catch(e){if(e.code!==1)throw e;}}
 try{const result=await run(exe,[...prefix,...current.args],{cwd:current.root,env,shell:false,timeout:kind==='git'?15000:180000,maxBuffer:256*1024,windowsHide:true,...(signal?{signal}:{})});return {state:'complete',command,output:redact(String(result.stdout||'')+'\n'+String(result.stderr||'')).slice(0,16000),exitCode:0};}catch(e){return {state:signal?.aborted?'cancelled':'error',command,output:redact(String(e.stdout||'')+'\n'+String(e.stderr||'')).slice(0,16000)||'Não foi possível confirmar a execução.',exitCode:Number.isInteger(e.code)?e.code:null};}
}
module.exports={taskInfo,runTask,taskFingerprint};
