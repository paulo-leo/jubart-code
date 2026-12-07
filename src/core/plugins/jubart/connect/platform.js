'use strict';
const fs=require('node:fs/promises');
const {constants}=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const NPM_PACKAGES={codex:'@openai/codex',claude:'@anthropic-ai/claude-code',gemini:'@google/gemini-cli',npm:'npm',pnpm:'pnpm',yarn:'yarn'};
function platformInfo(platform=process.platform,arch=process.arch){
  return {platform,arch,name:({win32:'Windows',darwin:'macOS',linux:'Linux'})[platform]||platform,localInstall:platform==='linux'&&['x64','arm64'].includes(arch),desktopInstall:['x64','arm64'].includes(arch)?platform==='darwin'?'orbstack':platform==='win32'?'wsl2':null:null};
}
// Use absolute executables, never shell wrappers or workspace-relative PATH entries.
function searchPaths(platform,env,home){
  const win=platform==='win32',p=win?path.win32:path.posix;
  const get=k=>win?env[Object.keys(env).find(n=>n.toLowerCase()===k.toLowerCase())]:env[k];
  const values=(get('PATH')||'').split(p.delimiter).map(s=>s.replace(/^"|"$/g,''));
  if(win){
    if(get('APPDATA'))values.push(p.join(get('APPDATA'),'npm'));
    if(get('SystemRoot'))values.push(p.join(get('SystemRoot'),'System32','OpenSSH'),p.join(get('SystemRoot'),'System32'),p.join(get('SystemRoot'),'System32','WindowsPowerShell','v1.0'));
    if(get('ProgramFiles'))values.push(p.join(get('ProgramFiles'),'nodejs'),p.join(get('ProgramFiles'),'Git','cmd'));
  }else if(platform==='darwin')values.push('/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin','/Applications/OrbStack.app/Contents/MacOS/bin');
  if(home)values.push(p.join(home,'.local','bin'));
  return [...new Set(values.filter(v=>p.isAbsolute(v)))];
}
async function resolveProgram(name,{platform=process.platform,arch=process.arch,env=process.env,home=os.homedir(),extensionPath,io=fs}={}){
  if(!['codex','claude','gemini','ssh','sftp','pdftotext','node','git','npm','pnpm','yarn','php','composer','docker','uname','bash','zsh','cmd','orb','powershell','wsl'].includes(name))throw Error('Programa não suportado.');
  const win=platform==='win32',p=win?path.win32:path.posix,filename=name+(win?'.exe':'');
  const executable=async file=>{try{if(!(await io.stat(file)).isFile())return false;await io.access(file,win?constants.F_OK:constants.X_OK);return true;}catch{return false;}};
  const paths=searchPaths(platform,env,home);
  const roots=extensionPath?name==='codex'?[p.join(extensionPath,'bin')]:name==='claude'?[p.join(extensionPath,'resources','native-binary')]:[]:[];
  const candidates=[];
  const osPattern=win?/^(?:win32|windows|win)(?:[-_]|$)/i:platform==='darwin'?/^(?:darwin|macos|mac|osx)(?:[-_]|$)/i:/^linux(?:[-_]|$)/i;
  const archPattern=arch==='x64'?/(?:^|[-_])(?:x64|x86_64|amd64)(?:[-_]|$)/i:arch==='arm64'?/(?:^|[-_])(?:arm64|aarch64)(?:[-_]|$)/i:null;
  for(const root of roots){
    candidates.push(p.join(root,filename));
    try{for(const d of await io.readdir(root,{withFileTypes:true}))if(d.isDirectory()&&osPattern.test(d.name)&&archPattern?.test(d.name))candidates.push(p.join(root,d.name,filename));}catch{}
  }
  candidates.push(...paths.map(dir=>p.join(dir,filename)));
  for(const file of candidates)if(await executable(file))return {file,prefix:[]};
  // npm on Windows exposes .cmd shims. Launch the known package's JavaScript bin
  // with Node directly instead of asking cmd.exe to parse user arguments.
  if(win&&NPM_PACKAGES[name]){
    const node=await resolveProgram('node',{platform,arch,env,home,io});
    if(!node)return null;
    for(const dir of paths){
      const root=p.join(dir,'node_modules',NPM_PACKAGES[name]);
      try{
        const pkg=JSON.parse(await io.readFile(p.join(root,'package.json'),'utf8'));
        const entry=typeof pkg.bin==='string'?pkg.bin:pkg.bin?.[name];
        if(pkg.name!==NPM_PACKAGES[name]||typeof entry!=='string'||p.isAbsolute(entry)||!/\.(?:js|mjs|cjs)$/i.test(entry))continue;
        const file=p.resolve(root,entry),relative=p.relative(root,file);
        if(!relative||relative==='..'||relative.startsWith('..'+p.sep)||p.isAbsolute(relative)||!await executable(file))continue;
        return {file:node.file,prefix:[file]};
      }catch{}
    }
  }
  return null;
}
function nativeEnv(env=process.env,platform=process.platform,home=os.homedir()){
  if(platform!=='darwin')return env;
  // Native clients installed with Homebrew/npm may use /usr/bin/env node.
  return {...env,PATH:searchPaths(platform,env,home).join(path.posix.delimiter)};
}
function launchSpec(command,args){
  if(typeof command==='string')return {file:command,args};
  if(!command?.file||!Array.isArray(command.prefix))throw Error('Executável não encontrado.');
  return {file:command.file,args:[...command.prefix,...args]};
}
module.exports={platformInfo,searchPaths,resolveProgram,launchSpec,nativeEnv};
