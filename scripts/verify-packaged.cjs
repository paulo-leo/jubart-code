'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process'),asar=require('@electron/asar');
const version=require('../package.json').version;
if(process.env.GITHUB_ACTIONS==='true')process.on('uncaughtException',e=>{console.error('::error::'+String(e.message).replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A').slice(0,3000));process.exitCode=1;});
const platform=process.platform,arch=process.argv[2]||process.arch,output=path.resolve(__dirname,'../release'),allowFallback=process.argv.includes('--allow-posix-fallback');
if(arch!==process.arch)throw Error('Execute a verificação na arquitetura do pacote.');
const candidates=fs.readdirSync(output,{withFileTypes:true}).filter(d=>d.isDirectory());
let bundle;
for(const d of candidates){const dir=path.join(output,d.name);if(platform==='darwin'){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){if(!entry.isDirectory()||!entry.name.endsWith('.app'))continue;const contents=path.join(dir,entry.name,'Contents'),resources=path.join(contents,'Resources'),executable=path.join(contents,'MacOS','Jubart Code');if(fs.existsSync(path.join(resources,'app.asar'))&&fs.existsSync(executable))bundle={resources,executable};}}else{
 const resources=path.join(dir,'resources'),executable=path.join(dir,platform==='win32'?'Jubart Code.exe':'jubart-code');
 if(fs.existsSync(path.join(resources,'app.asar'))&&fs.existsSync(executable))bundle={resources,executable};
}}
if(!bundle)throw Error('Pacote Electron desempacotado não encontrado.');
const archive=path.join(bundle.resources,'app.asar'),unpacked=path.join(bundle.resources,'app.asar.unpacked');
const entries=new Set(asar.listPackage(archive).map(x=>x.replace(/\\/g,'/').replace(/^\//,'')));
for(const f of ['src/main.cjs','src/preload.cjs','src/renderer/index.html','src/renderer/editor/editor.bundle.js','src/renderer/terminal/terminal.bundle.js','src/renderer/locales/catalogs.js','docs/guide/start.md','LICENSE','THIRD_PARTY_NOTICES.md','scripts/code-analysis.py','scripts/pty-host.py'])if(!entries.has(f))throw Error('Arquivo obrigatório ausente: '+f);
for(const f of entries)if(/(^|\/)(?:\.env(?:\..*)?|credentials\.json|workspace\.json|\.git|\.npmrc|\.ssh)(?:\/|$)/i.test(f)&&!f.startsWith('node_modules/'))throw Error('Arquivo privado no pacote.');
for(const f of ['scripts/code-analysis.py','scripts/pty-host.py'])if(!fs.statSync(path.join(unpacked,f)).isFile())throw Error('Recurso Python não foi desempacotado.');
const p=JSON.parse(asar.extractFile(archive,'package.json').toString('utf8'));if(p.version!==version||p.main!=='src/main.cjs')throw Error('Manifesto empacotado divergente.');
const program=`
const path=require('node:path');
const base=process.argv[1],arch=process.argv[2],allowFallback=process.argv[3]==='true';
if(process.arch!==arch||!process.versions.electron)throw Error('Runtime Electron ou arquitetura incorreta.');
const archive=base.replace(/\.unpacked$/,'');
const runtime=require(path.join(archive,'src/core/runtime-path.cjs'));
const fs=require('node:fs');for(const name of ['code-analysis.py','pty-host.py'])if(!fs.statSync(runtime.runtimeScript(name)).isFile())throw Error('Script externo inválido.');
const ssh=require(path.join(archive,'node_modules','ssh2'));if(typeof ssh.Client!=='function')throw Error('SSH indisponível.');
let pty;try{pty=runtime.nativePty();}catch(e){if(allowFallback&&process.platform!=='win32'){console.log('JUBART_PACKAGE_OK: fallback POSIX disponível');process.exit(0);}throw e;}
if(process.platform==='darwin'){const helperDirs=['build/Release','build/Debug','prebuilds/darwin-'+arch],root=path.join(base,'node_modules','node-pty');console.log('macOS helpers: '+helperDirs.map(d=>{const p=path.join(root,d,'spawn-helper');try{const s=fs.statSync(p);return d+' mode='+((s.mode&511).toString(8));}catch{return d+' ausente';}}).join('; '));}
const marker='jubart-package-pty',win=process.platform==='win32',term=pty.spawn(win?'cmd.exe':'/bin/sh',win?['/d','/c','echo '+marker]:['-c','printf '+marker],{name:'xterm-256color',cols:80,rows:24,cwd:process.cwd(),env:process.env});
let output='';const timeout=setTimeout(()=>{try{term.kill();}catch{}console.error('PTY sem resposta');process.exit(1);},10000);
term.onData(data=>output+=data);
term.onExit(({exitCode})=>setTimeout(()=>{clearTimeout(timeout);if(exitCode!==0||!output.includes(marker)){console.error('PTY não validado');process.exit(1);}console.log('JUBART_PACKAGE_OK: PTY nativo e SSH disponíveis');process.exit(0);},150));
`;
const env={...process.env,ELECTRON_RUN_AS_NODE:'1'};const r=spawnSync(bundle.executable,['-e',program,unpacked,arch,String(allowFallback)],{env,encoding:'utf8',timeout:20000,windowsHide:true});
if(r.error||r.status!==0||!r.stdout.includes('JUBART_PACKAGE_OK'))throw Error('Pacote não validado pelo runtime Electron: '+(r.error?.message||('retorno '+r.status+' sinal '+(r.signal||'—')+'\n'+(r.stdout||'')+'\n'+(r.stderr||''))).slice(0,2600));
const os=platform==='darwin'?'macos':platform==='win32'?'windows':'linux',exts=platform==='linux'?['.AppImage','.deb']:platform==='win32'?['.exe']:['.dmg'];
for(const ext of exts){const matches=fs.readdirSync(output).filter(n=>n.startsWith('Jubart-Code-'+version+'-'+os+'-')&&n.endsWith(ext));if(matches.length!==1||fs.statSync(path.join(output,matches[0])).size<1024*1024)throw Error('Artefato ausente ou incompleto: '+ext);console.log(matches[0]);}
console.log(r.stdout.trim());
