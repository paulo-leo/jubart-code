'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {execFile}=require('node:child_process'),{promisify}=require('node:util');
const {rootOf}=require('./projects.cjs');
const {redact,text,hasSecret,sha}=require('./security.cjs');
const runFile=promisify(execFile);
async function findLocalProgram(name){if(!['git','gh','npm','node','composer','php'].includes(name))return null;const paths=(process.env.PATH||'').split(path.delimiter).filter(path.isAbsolute);if(process.platform!=='win32')paths.push('/usr/local/bin','/usr/bin','/bin');if(process.platform==='darwin')paths.push('/opt/homebrew/bin');for(const dir of new Set(paths)){const file=path.join(dir,name+(process.platform==='win32'?'.exe':''));try{if((await fs.stat(file)).isFile()){await fs.access(file,process.platform==='win32'?0:1);return file;}}catch{}}return null;}
function branchName(v){if(typeof v!=='string'||v.length>150||!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(v)||v.includes('..')||v.includes('//')||v.endsWith('/')||v.endsWith('.')||v.split('/').some(x=>x.startsWith('.')||x.endsWith('.lock')))throw Error('Nome de branch inválido.');return v;}
function githubRemote(raw){const value=String(raw||'').trim();let match=/^(?:https:\/\/github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/i.exec(value);if(!match||[match[1],match[2]].some(x=>x==='.'||x==='..'))return null;return {repository:match[1]+'/'+match[2],url:value};}
function cleanEnv(network=false){const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^GIT_/i.test(k)&&!['NODE_OPTIONS','BASH_ENV','ENV','LD_PRELOAD'].includes(k)&&!/(?:password|secret|token|api.?key|authorization|credential)/i.test(k)));Object.assign(env,{GIT_TERMINAL_PROMPT:'0',GIT_OPTIONAL_LOCKS:'0',GIT_NO_REPLACE_OBJECTS:'1',GH_PROMPT_DISABLED:'1'});if(!network){env.GIT_CONFIG_NOSYSTEM='1';env.GIT_CONFIG_GLOBAL=os.devNull;env.LC_ALL='C';env.LANG='C';}return env;}
const gitMessages=Object.freeze({
 'not-initialized':'Este projeto ainda não possui um repositório Git.',
 'not-installed':'Git não encontrado no computador.',
 'outside-root':'A pasta selecionada faz parte de outro repositório Git. Abra a raiz do repositório.',
 'remote':'O histórico Git local não está disponível para projetos SSH.',
 'unavailable':'Não foi possível consultar o Git. Verifique o acesso à pasta, a configuração e a integridade do repositório.'
});
function gitStateError(state){return Object.assign(Error(gitMessages[state]),{gitState:state});}
function gitStateOf(error){return Object.hasOwn(gitMessages,error?.gitState)?error.gitState:'unavailable';}
async function session(project,{resolve=findLocalProgram,run=runFile}={}){if(project.location==='ssh')throw gitStateError('remote');const root=await rootOf(project),exe=await resolve('git');if(!exe)throw gitStateError('not-installed');const local=async(args,network=false)=>run(exe,['--no-pager','-c','core.fsmonitor=false',...(!network?['-c','core.hooksPath='+os.devNull]:[]),...args],{cwd:root,env:cleanEnv(network),shell:false,windowsHide:true,timeout:network?90000:15000,maxBuffer:512*1024});
 let top;try{top=String((await local(['rev-parse','--show-toplevel'])).stdout).trim();}catch(e){
  if(e.code===128&&/not a git repository/i.test(String(e.stderr||''))){
   // Um marcador .git existente pode indicar um repositório danificado, não uma pasta nova.
   try{await fs.lstat(path.join(root,'.git'));}catch(markerError){if(markerError.code==='ENOENT')throw gitStateError('not-initialized');}
  }
  throw gitStateError('unavailable');
 }
 if(await fs.realpath(top)!==root)throw gitStateError('outside-root');
 try{const filters=await local(['config','--get-regexp','^filter\\..*\\.(clean|process)$']);if(String(filters.stdout).trim())throw Error('Filtros externos Git não são executados.');}catch(e){if(e.code!==1)throw e;}
 return {root,local,resolve,run};}
async function snapshot(s){const read=async(args)=>String((await s.local(args)).stdout).trim();let branch='';try{branch=branchName(await read(['symbolic-ref','--short','HEAD']));}catch{}let head='';try{head=await read(['rev-parse','--verify','HEAD']);}catch{}let remote=null;try{remote=githubRemote(await read(['remote','get-url','--push','origin']));}catch{}let base='main';try{base=branchName((await read(['symbolic-ref','--short','refs/remotes/origin/HEAD'])).replace(/^origin\//,''));}catch{}
 const status=await read(['status','--short','--branch']),staged=String((await s.local(['diff','--cached','--name-only','-z','--'])).stdout).split('\0').filter(Boolean);
 const stagedHash=sha(String((await s.local(['diff','--cached','--raw','--no-ext-diff','--'])).stdout));
 const dirty=String((await s.local(['status','--porcelain=v1','--untracked-files=normal'])).stdout).trim()!=='';
 return {branch,head,repository:remote?.repository||null,remote:remote?.url||null,base,dirty,stagedHash,staged:staged.map(x=>redact(x)),stagedUnsafe:staged.some(x=>hasSecret(x)||/(^|\/)\.env(?:\.|$)|(^|\/)(?:id_rsa|id_ed25519|credentials)(?:\.|$)/i.test(x)),status:redact(status).slice(0,16000),ghAvailable:!!await s.resolve('gh')};}
async function branches(s){
 const output=String((await s.local(['for-each-ref','--format=%(refname:short)%00%(objectname)%00%(upstream:short)','refs/heads'])).stdout);
 return output.split(/\r?\n/).flatMap(line=>{const [name,head,upstream]=line.split('\0');try{branchName(name);if(hasSecret(name))return [];return [{name,head,upstream:hasSecret(upstream)?'':upstream||''}];}catch{return [];}});
}
async function workspace(project,options){return gitReadState(project,async s=>{const g=await snapshot(s);return {...g,branches:await branches(s),inventory:await stageInventory(project,options),changes:await changesSession(s),history:await logSession(s)};},options);}
async function inspect(project,options){return snapshot(await session(project,options));}
function compareUrl(git,base){base=branchName(base);if(!git.repository||!git.branch||git.branch===base)throw Error('Selecione uma branch diferente da base e um origin GitHub.');return 'https://github.com/'+git.repository+'/compare/'+encodeURIComponent(base)+'...'+encodeURIComponent(git.branch)+'?expand=1';}
async function prepare(project,kind,raw,options){const s=await session(project,options),g=await snapshot(s);if(kind==='branch'){const name=branchName(raw.name);if(name===g.branch)throw Error('Branch já selecionada.');return {kind,name,git:g,detail:'Cria e seleciona a branch local '+name+'. Não publica arquivos.'};}
 if(['switch','rename','delete'].includes(kind)){
  const name=branchName(raw.name),refs=await branches(s),target=refs.find(x=>x.name===name);if(!target)throw Error('Branch local não encontrada.');
  if(kind==='switch'&&(g.dirty||name===g.branch))throw Error('Para trocar de branch, conclua as alterações locais e selecione outra branch.');
  if(kind==='delete'&&(!g.head||name===g.branch))throw Error('Não é possível excluir a branch atual.');
  const newName=kind==='rename'?branchName(raw.newName):null;if(newName&&refs.some(x=>x.name===newName))throw Error('Já existe uma branch com este nome.');
  return {kind,name,newName,targetHead:target.head,git:g,detail:kind==='switch'?'Trocar para '+name+' (sem descartar alterações).':kind==='rename'?'Renomear '+name+' para '+newName+'.':'Excluir branch local '+name+' somente se o Git confirmar que está integrada.'};
 }
 if(['fetch','pull'].includes(kind)){
  if(!g.branch||!g.remote)throw Error('Selecione uma branch local e configure um origin GitHub.');
  if(kind==='pull'&&(!g.head||g.dirty))throw Error('Conclua as alterações locais antes de atualizar a branch.');
  const origin=githubRemote(String((await s.local(['remote','get-url','origin'])).stdout).trim());
  if(!origin||origin.url!==g.remote)throw Error('Os destinos de leitura e publicação do origin devem coincidir.');
  const upstream=(await branches(s)).find(b=>b.name===g.branch)?.upstream;
  if(kind==='pull'&&upstream&&upstream!=='origin/'+g.branch)throw Error('A branch segue outro destino. Revise pelo terminal.');
  return {kind,git:g,origin:origin.url,detail:kind==='fetch'?'Consultar a branch homônima no origin GitHub e atualizar a referência local (sem alterar arquivos).':'Atualizar '+g.branch+' a partir da branch homônima no origin GitHub, somente fast-forward, sem descartar alterações.'};
 }
 if(kind==='unstage'){
  const files=raw.files;if(!Array.isArray(files)||!files.length||files.length>100||files.some(f=>typeof f!=='string'||!g.staged.includes(f)||hasSecret(f)))throw Error('Selecione arquivos preparados válidos.');
  if(g.stagedUnsafe)throw Error('Revise os arquivos sensíveis no terminal.');
  files.forEach(stagePath);return {kind,files:[...new Set(files)],git:g,detail:'Retirar do stage, preservando arquivos locais:\n'+files.join('\n')};
 }
 if(kind==='commit'){const message=text(raw.message,500);if(!message||!g.staged.length)throw Error('Adicione arquivos ao stage pelo Git antes de criar o commit.');if(g.stagedUnsafe)throw Error('O stage contém um caminho possivelmente sensível. Revise no terminal.');return {kind,message,git:g,detail:'Mensagem: '+message+'\nArquivos preparados no stage:\n'+g.staged.join('\n').slice(0,5000)};}
 const base=branchName(raw.base);compareUrl(g,base);if(!g.head||g.dirty)throw Error('Conclua ou revise as alterações locais antes de publicar ou abrir PR.');if(kind==='push'){if(['main','master'].includes(g.branch)||g.branch===base)throw Error('Publique uma branch de trabalho, não a branch principal.');return {kind,base,git:g,detail:'Publicará os commits desta branch em '+g.repository+'; sem force.'};}
 if(kind==='pr'){if(!g.ghAvailable)throw Error('GitHub CLI não instalado. Use o formulário no GitHub.');const title=text(raw.title,200),body=text(raw.body||'',8000);if(!title)throw Error('Informe título do Pull Request.');return {kind,base,title,body,draft:raw.draft===true,git:g,detail:'Abrirá um Pull Request em '+g.repository+' · '+g.branch+' → '+base+' (não fará merge).'};}
 throw Error('Operação Git não suportada.');}
async function execute(project,plan,options){const s=await session(project,options),g=await snapshot(s);if(g.branch!==plan.git.branch||g.head!==plan.git.head||g.remote!==plan.git.remote||g.dirty!==plan.git.dirty||g.stagedHash!==plan.git.stagedHash||g.status!==plan.git.status||JSON.stringify(g.staged)!==JSON.stringify(plan.git.staged)||g.stagedUnsafe)throw Error('O estado Git mudou desde a revisão. Prepare novamente.');
 if(['push','pr'].includes(plan.kind)){const effective=githubRemote(String((await s.local(['remote','get-url','--push','origin'],true)).stdout).trim());if(!effective||effective.url!==g.remote)throw Error('Destino Git efetivo mudou; confira configurações e redirecionamentos.');}
 if(['switch','rename','delete'].includes(plan.kind)){const target=(await branches(s)).find(x=>x.name===plan.name);if(!target||target.head!==plan.targetHead)throw Error('A branch mudou desde a revisão. Consulte novamente.');}
 let result;if(['fetch','pull'].includes(plan.kind)){
  const origin=githubRemote(String((await s.local(['remote','get-url','origin'],true)).stdout).trim());
  if(!origin||origin.url!==plan.origin||origin.url!==g.remote)throw Error('Destino de leitura mudou. Revise novamente.');
  const ref='refs/remotes/origin/'+g.branch;
  const fetched=await s.local(['fetch','--no-tags','--no-recurse-submodules','--refmap=','origin','refs/heads/'+g.branch+':'+ref],true);
  if(plan.kind==='fetch')result=fetched;
  else{const current=await snapshot(s);if(current.head!==g.head||current.branch!==g.branch||current.dirty||current.stagedHash!==g.stagedHash)throw Error('O workspace mudou durante a consulta. Não foi atualizado.');result=await s.local(['merge','--ff-only','--no-edit',ref]);result.stdout=String(fetched.stdout||'')+'\n'+String(result.stdout||'');result.stderr=String(fetched.stderr||'')+'\n'+String(result.stderr||'');}
 }else if(plan.kind==='switch')result=await s.local(['switch','--no-guess',plan.name]);else if(plan.kind==='rename')result=await s.local(['branch','-m',plan.name,plan.newName]);else if(plan.kind==='delete')result=await s.local(['branch','-d',plan.name]);else if(plan.kind==='unstage')result=await s.local(['--literal-pathspecs',...(g.head?['restore','--staged','--']:['rm','--cached','--']),...plan.files]);else if(plan.kind==='branch')result=await s.local(['switch','-c',plan.name],true);else if(plan.kind==='commit')result=await s.local(['commit','-m',plan.message],true);else if(plan.kind==='push')result=await s.local(['push',g.remote,'HEAD:refs/heads/'+g.branch],true);else if(plan.kind==='pr'){const gh=await s.resolve('gh');if(!gh)throw Error('GitHub CLI não encontrado.');const published=String((await s.local(['ls-remote','--heads',g.remote,'refs/heads/'+g.branch],true)).stdout).split(/\s+/)[0];if(published!==g.head)throw Error('A branch não está publicada com o commit atual. Publique antes de abrir PR.');result=await s.run(gh,['pr','create','--repo',g.repository,'--head',g.branch,'--base',plan.base,'--title',plan.title,'--body',plan.body,...(plan.draft?['--draft']:[])],{cwd:s.root,env:cleanEnv(true),shell:false,windowsHide:true,timeout:90000,maxBuffer:256*1024});}else throw Error('Plano inválido.');
 return {output:redact(String(result.stdout||'')+'\n'+String(result.stderr||'')).slice(0,16000),at:new Date().toISOString()};}
// Fixed, local Git operations. No model-generated command, arbitrary remote,
// broad add, hooks, or network access in these preparations.
function publicationIntent(question){
 const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 if(/\b(?:nao|don't|not|no)\s+(?:publique|publicar|envie|enviar|inicialize|iniciar|execute|rode|publish|push|initialize)\b/.test(q)||/^(?:por que|porque|why|como|how|o que|qual|que|what|puedo|posso)\b/.test(q))return false;
 return /^(?:(?:por favor,?\s*)?(?:publique|publicar|envie|enviar|publish|suba)\b.{0,170}\b(?:github|git|repositorio)\b|(?:inicialize|iniciar|initialize|init)\b.{0,100}\bgit\b|git init\s*[.!]?$|git push\s*[.!]?$)/.test(q);
}
async function initialize(project,{resolve=findLocalProgram,run=runFile}={}){
 const options={resolve,run},state=await inspectState(project,options);if(state.state==='ready')return {state:'ready',created:false,git:state.value,at:new Date().toISOString()};
 if(state.state!=='not-initialized')throw gitStateError(state.state);
 const root=await rootOf(project),exe=await resolve('git');if(!exe)throw gitStateError('not-installed');
 // Never reinitialize an existing marker, including damaged repositories.
 try{await fs.lstat(path.join(root,'.git'));throw Error('O marcador Git já existe. Atualize o estado.');}catch(e){if(e.code!=='ENOENT')throw e;}
 await run(exe,['--no-pager','-c','core.fsmonitor=false','-c','core.hooksPath='+os.devNull,'init','--template=','-b','main','--','.'],{cwd:root,env:cleanEnv(false),shell:false,windowsHide:true,timeout:15000,maxBuffer:128*1024});
 const current=await inspectState(project,options);if(current.state!=='ready')throw gitStateError(current.state);return {state:'ready',created:true,git:current.value,at:new Date().toISOString()};
}
async function setOrigin(project,raw,options){
 const target=githubRemote(raw);if(!target||!/^https:\/\/github\.com\//i.test(target.url))throw Error('Informe uma URL HTTPS de repositório GitHub, sem credenciais.');
 const s=await session(project,options),list=String((await s.local(['remote'])).stdout).split(/\r?\n/);if(list.includes('origin'))throw Error('O origin já existe. Nenhum destino foi alterado.');
 await s.local(['remote','add','origin',target.url]);return snapshot(s);
}
const stagePath=value=>{if(hasSecret(value))throw Error('Caminho sensível.');if(value==='.gitignore')return value;return require('./security.cjs').relativeReadFile(value);};
async function changesSession(s){
 let raw;try{raw=String((await s.local(['status','--porcelain=v1','-z','--untracked-files=all','--no-renames'])).stdout);}catch{return {files:[],total:null,skipped:0,limited:true,unavailable:true};}
 const records=raw.split('\0').filter(Boolean),files=[];
 for(const row of records.slice(0,500)){
  const code=row.slice(0,2),file=row.slice(3);
  if(!/^[ MTADRCU?!]{2}$/.test(code)||row[2]!==' ')continue;
  try{stagePath(file);files.push({path:file,index:code[0],worktree:code[1],untracked:code==='??'});}catch{}
 }
 return {files,total:records.length,skipped:Math.min(records.length,500)-files.length,limited:records.length>500};
}
async function fileDiff(project,file,staged=false,options){
 file=stagePath(file);const s=await session(project,options),changes=await changesSession(s),row=changes.files.find(x=>x.path===file);
 if(!row)throw Error('Arquivo fora das alterações verificadas. Atualize o Git.');
 const actual=await require('./projects.cjs').inspect(project,file,{allowMissing:true,pathPolicy:stagePath});
 let output='';
 if(row.untracked&&!staged){
  if(!actual.exists)throw Error('Arquivo alterado. Atualize o Git.');
  output='Novo arquivo: '+file+'\n'+actual.text.split(/\r?\n/).map(x=>'+'+x).join('\n');
 }else{
  try{output=String((await s.local(['--literal-pathspecs','diff',...(staged?['--cached']:[]),'--no-ext-diff','--no-textconv','--no-color','--no-renames','--unified=3','--',file])).stdout);}
  catch(e){if(e.code==='ERR_CHILD_PROCESS_STDIO_MAXBUFFER')throw Error('Diff muito grande. Consulte o arquivo no editor.');throw Error('Não foi possível consultar o diff.');}
 }
 if(hasSecret(output))throw Error('Diff pode conter credenciais; visualização protegida.');
 const limited=output.length>64000;return {path:file,staged:staged===true,text:output.slice(0,64000),limited};
}
async function stageInventory(project,options){
 const s=await session(project,options),raw=String((await s.local(['ls-files','--modified','--others','--exclude-standard','-z','--'])).stdout),paths=[...new Set(raw.split('\0').filter(Boolean))],files=[];
 for(const file of paths.slice(0,250)){try{const r=await require('./projects.cjs').inspect(project,file,{allowMissing:true,pathPolicy:stagePath});if(r.exists){files.push({path:file,hash:r.hash});continue;}const record=String((await s.local(['--literal-pathspecs','ls-files','--stage','-z','--',file])).stdout);if(/^100(?:644|755) [a-f0-9]{40,64} 0\t/.test(record)&&record.endsWith('\t'+file+'\0')&&record.split('\0').filter(Boolean).length===1)files.push({path:file,hash:sha('deleted:'+record),deleted:true});}catch{}}
 return {files,total:paths.length,limited:paths.length>250,skipped:paths.length-files.length};
}
async function stageSelected(project,selected,options){
 if(!Array.isArray(selected)||!selected.length||selected.length>100||selected.some(r=>!r||typeof r.path!=='string'||!/^[a-f0-9]{64}$/.test(r.hash))||new Set(selected.map(r=>r.path)).size!==selected.length)throw Error('Selecione até 100 arquivos verificados.');
 const s=await session(project,options),inv=await stageInventory(project,options),candidates=new Map(inv.files.map(r=>[r.path,r.hash]));
 for(const r of selected)if(candidates.get(r.path)!==r.hash)throw Error('Arquivo alterado ou fora da lista verificada. Consulte novamente.');
 await s.local(['--literal-pathspecs','add','--',...selected.map(r=>r.path)]);return snapshot(s);
}
async function logSession(s){let raw;try{raw=String((await s.local(['log','-n','40','--no-show-signature','--format=%H%x1f%aI%x1f%s%x1e','HEAD'])).stdout);}catch(e){if(/does not have any commits|unknown revision|bad revision/i.test(String(e.stderr||'')))return [];throw e;}return raw.split('\x1e').flatMap(record=>{const [hash,at,...title]=record.trim().split('\x1f');if(!/^[a-f0-9]{40,64}$/.test(hash)||!Number.isFinite(Date.parse(at)))return [];return [{hash,at,title:redact(title.join(' ')).slice(0,300)}];});}
async function log(project,options){return logSession(await session(project,options));}
async function gitReadState(project,read,options){
 try{return {state:'ready',value:await read(await session(project,options))};}
 catch(e){const state=gitStateOf(e);return {state,message:gitMessages[state],value:null};}
}
async function timeline(project,options){return gitReadState(project,logSession,options);}
async function inspectState(project,options){return gitReadState(project,snapshot,options);}
async function pullRequests(project,options){const s=await session(project,options),g=await snapshot(s);if(!g.repository)throw Error('Configure um origin GitHub.');const gh=await s.resolve('gh');if(!gh)throw Error('Instale e autentique o GitHub CLI para consultar PRs remotos.');const r=await s.run(gh,['pr','list','--repo',g.repository,'--state','all','--limit','30','--json','number,title,state,url,createdAt,updatedAt,mergedAt,closedAt,headRefName,baseRefName'],{cwd:s.root,env:cleanEnv(true),shell:false,windowsHide:true,timeout:30000,maxBuffer:256*1024});const rows=JSON.parse(r.stdout);return (Array.isArray(rows)?rows:[]).filter(x=>Number.isInteger(x.number)&&x.number>0&&['OPEN','CLOSED','MERGED'].includes(x.state)).map(x=>({number:x.number,title:redact(x.title).slice(0,300),state:x.state,url:'https://github.com/'+g.repository+'/pull/'+x.number,at:x.mergedAt||x.closedAt||x.createdAt,createdAt:x.createdAt,head:redact(x.headRefName),base:redact(x.baseRefName)}));}
// Commit suggestions deliberately expose only staged metadata, never file contents.
function commitSuggestionContext(g){if(!g.staged.length||g.stagedUnsafe)throw Error('Prepare arquivos seguros no stage antes de gerar a mensagem.');return JSON.stringify({branch:g.branch,staged:g.staged.slice(0,100)});}
function commitSuggestion(answer){return text(String(answer||'').trim().split(/\r?\n/)[0].replace(/^(?:["'`])|(?:["'`])$/g,'').trim(),500)||(()=>{throw Error('O provedor não retornou uma mensagem.');})();}
module.exports={workspace,fileDiff,commitSuggestionContext,commitSuggestion,publicationIntent,initialize,setOrigin,stageInventory,stageSelected,log,timeline,inspectState,pullRequests,findLocalProgram,githubRemote,branchName,compareUrl,inspect,prepare,execute};
