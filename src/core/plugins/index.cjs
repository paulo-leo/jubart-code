'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const runFile = promisify(execFile);

// Built-in adapters, not arbitrary third-party code loaded from projects.
const NATIVE_PLUGINS = Object.freeze([
  Object.freeze({id:'codex', kind:'codex-native', name:'Codex', command:'codex', extension:'openai.chatgpt', vendor:'OpenAI', description:'Reutilize a sessão do Codex CLI ou do cliente instalado no VS Code.'}),
  Object.freeze({id:'claude', kind:'claude-native', name:'Claude Code', command:'claude', extension:'anthropic.claude-code', vendor:'Anthropic', description:'Reutilize a sessão do Claude Code; não é necessário cadastrar uma chave adicional.'})
]);
const MANUAL_CLIENTS=Object.freeze([
 Object.freeze({id:'opencode',kind:'opencode-terminal',name:'OpenCode',command:'opencode',vendor:'Anomaly',description:'Cliente de programação local. Abra a sessão interativa no terminal do projeto ou use a API OpenCode Models no chat.'})
]);
const byManualId=id=>MANUAL_CLIENTS.find(p=>p.id===id);
const byKind = kind => NATIVE_PLUGINS.find(p => p.kind === kind);
async function executable(file) {
  try {
    if (!(await fs.stat(file)).isFile()) return false;
    await fs.access(file, process.platform === 'win32' ? 0 : 1);
    return true;
  } catch { return false; }
}
function versionOrder(a,b) { return b.localeCompare(a, 'en', {numeric:true}); }
async function discoverProgram(name,{home=os.homedir(),env=process.env,platform=process.platform,arch=process.arch,check=executable}={}) {
  const plugin=[...NATIVE_PLUGINS,...MANUAL_CLIENTS].find(p=>p.command===name);
  if(!plugin) return null;
  const binary=name+(platform==='win32'?'.exe':'');
  const paths=(env.PATH||'').split(platform==='win32'?';':':').filter(p=>path.isAbsolute(p));
  // GUI processes may not inherit the interactive shell's PATH.
  if(name==='opencode')paths.push(path.join(home,'.opencode','bin'));
  paths.push(path.join(home,'.local','bin'),path.join(home,'.npm-global','bin'),path.join(home,'.volta','bin'));
  if(platform==='darwin')paths.push('/opt/homebrew/bin','/usr/local/bin');
  if(platform==='linux')paths.push('/usr/local/bin','/usr/bin');
  if(platform==='win32'&&env.LOCALAPPDATA)paths.push(path.join(env.LOCALAPPDATA,'Programs','Claude'),path.join(env.LOCALAPPDATA,'Microsoft','WinGet','Links'));
  for(const dir of [...new Set(paths)]) {
    const file=path.join(dir,binary);
    if(await check(file))return {file,source:'Cliente local · PATH'};
  }
  const nvm=path.join(home,'.nvm','versions','node');
  for(const version of (await fs.readdir(nvm).catch(()=>[])).filter(v=>/^v\d+\.\d+\.\d+$/.test(v)).sort(versionOrder)) {
    const file=path.join(nvm,version,'bin',binary);
    if(await check(file))return {file,source:'Cliente local · NVM'};
  }
  if(!plugin.extension)return null;
  const roots=[path.join(home,'.vscode','extensions'),path.join(home,'.vscode-insiders','extensions')];
  const cpu=arch==='arm64'?'arm64':'x64';
  const platformTag=platform==='win32'?'win32':platform;
  const codexTag=(platform==='win32'?'windows':platform==='darwin'?'darwin':'linux')+'-'+(arch==='arm64'?'aarch64':'x86_64');
  for(const root of roots) {
    const entries=(await fs.readdir(root).catch(()=>[])).filter(n=>n.startsWith(plugin.extension+'-')).sort(versionOrder);
    for(const entry of entries) {
      // Ignore VS Code packages for a different target or architecture.
      const target=entry.match(/-(linux|darwin|win32)-(x64|arm64)$/);
      if(target&&(target[1]!==platformTag||target[2]!==cpu))continue;
      const dir=path.join(root,entry);
      let manifest;try{manifest=JSON.parse(await fs.readFile(path.join(dir,'package.json'),'utf8'));}catch{continue;}
      if((manifest.publisher+'.'+manifest.name).toLowerCase()!==plugin.extension)continue;
      const files=name==='codex'?[path.join(dir,'bin',codexTag,binary),path.join(dir,'bin',platformTag+'-'+cpu,binary),path.join(dir,'bin',binary)]:[path.join(dir,'resources','native-binary',binary)];
      for(const file of files)if(await check(file))return {file,source:'Extensão oficial · VS Code'};
    }
  }
  return null;
}
async function findProgram(name){return (await discoverProgram(name))?.file||null;}
async function nativeStatus(kind,{resolve=discoverProgram,run=runFile}={}) {
  const plugin=byKind(kind);
  if(!plugin)throw Error('Plugin nativo desconhecido.');
  const found=await resolve(plugin.command);
  if(!found)return {available:false,authenticated:false,detail:'Cliente não encontrado. Instale o cliente oficial ou sua extensão do VS Code.'};
  const file=typeof found==='string'?found:found.file;
  const options={timeout:10000,maxBuffer:32768,windowsHide:true,shell:false};
  let version='';
  try {const r=await run(file,['--version'],options);version=(String(r.stdout).match(/\d+\.\d+\.\d+(?:[-.][\w.]+)?/)||[])[0]||'';}catch{}
  let authenticated=false;
  try {
    const r=await run(file,plugin.id==='codex'?['login','status']:['auth','status','--json'],options);
    const result=String(r.stdout)+' '+String(r.stderr||'');
    authenticated=plugin.id==='codex'?/logged in|authenticated/i.test(result)&&!/not logged in|not authenticated|unauthenticated/i.test(result):JSON.parse(r.stdout).loggedIn===true;
  } catch {}
  return {available:true,authenticated,version,source:typeof found==='string'?'Cliente local':found.source,detail:authenticated?'Sessão local confirmada.':'Cliente instalado; autenticação não confirmada.'};
}
async function manualStatus(client,{resolve=discoverProgram,run=runFile}={}){const found=await resolve(client.command);if(!found)return {kind:client.kind,available:false,authenticated:false,detail:'Cliente não encontrado. Instale o executável oficial para abri-lo no terminal.'};let version='';try{const r=await run(found.file,['--version'],{timeout:10000,maxBuffer:8192,windowsHide:true,shell:false});version=(String(r.stdout).match(/\d+\.\d+\.\d+(?:[-.][\w.]+)?/)||[])[0]||'';}catch{}return {kind:client.kind,available:true,authenticated:false,version,source:found.source,detail:'Cliente localizado. Sessão e permissões são gerenciadas pelo próprio terminal.'};}
module.exports={NATIVE_PLUGINS,MANUAL_CLIENTS,byManualId,manualStatus,byKind,discoverProgram,findProgram,nativeStatus};
