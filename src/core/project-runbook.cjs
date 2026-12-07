'use strict';
// Portable documentation plus explicitly reviewed, named project launch
// recipes. Documentation text is never interpreted as a shell command.
const fs=require('node:fs/promises'),path=require('node:path'),{sha,hasSecret}=require('./security.cjs'),projects=require('./projects.cjs');
const env=()=>require('./project-environment.cjs');
const KINDS=['manual','static','npm','composer'],SCRIPT=/^(?:dev|start|serve|preview|develop|watch)(?::[A-Za-z0-9_-]+)*$/;
function plain(value,max){if(typeof value!=='string'||value.length>max||value.includes('\0')||hasSecret(value))throw Error('Documentação inválida ou contém possível credencial.');return value.trim();}
function normalize(value){
 if(value==null)return null;if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['summary','steps','launch'].includes(k)))throw Error('Guia de execução inválido.');
 const summary=plain(value.summary??'',5000),steps=value.steps||[];
 if(!Array.isArray(steps)||steps.length>12)throw Error('Use até 12 passos de execução.');
 const rows=steps.map(step=>{if(!step||typeof step!=='object'||Object.keys(step).some(k=>!['title','command','description'].includes(k)))throw Error('Passo de execução inválido.');const title=plain(step.title??'',120),command=plain(step.command??'',600),description=plain(step.description??'',1500);if(!title)throw Error('Informe o título de cada passo.');return {title,command,description};});
 const launch=value.launch||{kind:'manual'};if(!launch||typeof launch!=='object'||Array.isArray(launch)||Object.keys(launch).some(k=>!['kind','script'].includes(k))||!KINDS.includes(launch.kind))throw Error('Tipo de abertura inválido.');
 const script=['npm','composer'].includes(launch.kind)?launch.script:null;if(script!==null&&(typeof script!=='string'||script.length>80||!SCRIPT.test(script)))throw Error('Escolha um script de inicialização declarado no manifesto.');
 if(['npm','composer'].includes(launch.kind)&&!script)throw Error('Escolha um script de inicialização.');
 return {summary,steps:rows,launch:{kind:launch.kind,script}};
}
async function manifest(p,name){try{const f=await projects.inspect(p,name,{allowMissing:true});if(!f.exists)return null;return {hash:f.hash,json:JSON.parse(f.text)};}catch{return null;}}
async function discover(p){
 if(p.location==='ssh')return {summary:'',steps:[],choices:[{kind:'manual',script:null,label:'Instruções manuais'}],launch:{kind:'manual',script:null}};
 const npm=await manifest(p,'package.json'),composer=await manifest(p,'composer.json'),choices=[{kind:'manual',script:null,label:'Instruções manuais'}];
 const preferred=[];
 for(const [kind,m] of [['npm',npm],['composer',composer]])for(const [script,entry] of Object.entries(m?.json?.scripts||{})){if(!SCRIPT.test(script))continue;const entries=Array.isArray(entry)?entry:[entry];if(!entries.length||entries.length>10||entries.some(v=>typeof v!=='string'||!v.trim()||v.length>3000||hasSecret(v)))continue;const label=kind==='npm'?'npm run '+script:'composer run-script '+script;const option={kind,script,label};choices.push(option);preferred.push(option);}
 let isStatic=false;try{isStatic=(await projects.inspect(p,'index.html',{allowMissing:true})).exists&&!npm;}catch{}
 if(isStatic)choices.push({kind:'static',script:null,label:'Prévia HTML local'});
 let summary='';for(const m of [npm,composer])if(typeof m?.json?.description==='string'){try{summary=plain(m.json.description,5000);if(summary)break;}catch{}}
 if(!summary){try{const f=await projects.inspect(p,'README.md',{allowMissing:true});if(f.exists)summary=plain(f.text.slice(0,1500),5000);}catch{}}
 const target=preferred.find(x=>x.script==='dev')||preferred.find(x=>x.script==='start')||preferred[0]||(isStatic?choices.at(-1):choices[0]);
 const steps=[];
 if(target.kind==='npm')steps.push({title:'Preparar dependências',command:'npm install',description:'Quando necessário, instale as dependências após revisar o manifesto. Não é executado automaticamente.'},{title:'Iniciar aplicação',command:target.label,description:'Executa o script de desenvolvimento declarado no package.json.'});
 else if(target.kind==='composer')steps.push({title:'Preparar dependências',command:'composer install',description:'Quando necessário, instale as dependências de forma revisada.'},{title:'Iniciar aplicação',command:target.label,description:'Executa o script declarado no composer.json.'});
 else if(target.kind==='static')steps.push({title:'Abrir página',command:'',description:'O Jubart Code cria uma prévia HTTP local verificada de index.html.'});
 return {summary,steps,choices,launch:{kind:target.kind,script:target.script}};
}
async function prepare(p){
 if(p.location==='ssh')throw Error('Use o ambiente remoto indicado no guia.');const e=await env().read(p);
 if(e.status!=='ready'||!e.config.runbook)throw Error('Documente a execução do projeto primeiro.');
 if(e.config.execution!=='local')throw Error('Este projeto usa '+e.config.execution+'. Siga os passos documentados nesse ambiente.');
 const launch=e.config.runbook.launch,root=await projects.rootOf(p);
 if(launch.kind==='manual')throw Error('Este guia contém somente passos manuais.');
 if(launch.kind==='static')return {kind:'static',root,hash:e.hash,fingerprint:sha(JSON.stringify([e.hash,'static']))};
 const kind=launch.kind,manifestName=kind==='npm'?'package.json':'composer.json',m=await manifest(p,manifestName),script=m?.json?.scripts?.[launch.script];
 const values=Array.isArray(script)?script:[script];if(!values.length||values.length>10||values.some(v=>typeof v!=='string'||!v.trim()||v.length>3000||hasSecret(v)))throw Error('Script de inicialização ausente, inválido ou alterado.');
 const spec=await env().executionSpec(p,kind);let runtime=spec.runtime;
 if(!runtime){let f=await env().discoverProgram(kind);let prefix=[];if(!f&&kind==='npm'&&process.platform==='win32'){const node=await env().discoverProgram('node'),cli=node&&path.join(path.dirname(node),'node_modules','npm','bin','npm-cli.js');if(cli){try{const proof=await env().proof(cli);f=node;prefix=[proof.real];}catch{}}}
  if(!f)throw Error(kind+' não encontrado. Configure o runtime no ambiente do projeto.');const proof=await env().proof(f),extra=await Promise.all(prefix.map(file=>env().proof(file)));runtime={exe:proof.real,prefix,dirs:[],proof:[proof,...extra],display:[proof.real,...prefix].join(' ')};}
 const args=kind==='npm'?['--ignore-scripts','run',launch.script]:['--no-plugins','--no-interaction','run-script',launch.script];
 const fingerprint=sha(JSON.stringify([e.hash,m.hash,kind,launch.script,runtime.proof,args]));
 return {kind,root,hash:e.hash,fingerprint,command:kind+' '+args.join(' '),detail:values.join('\n'),manifest:manifestName,exe:runtime.exe,args:[...(runtime.prefix||[]),...args],dirs:runtime.dirs||[],url:env().url(e.config)};
}
module.exports={normalize,discover,prepare};
