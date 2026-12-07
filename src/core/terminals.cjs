'use strict';
const os=require('node:os'),path=require('node:path');
const {id}=require('./security.cjs');
const {spawn}=require('node:child_process'),{StringDecoder}=require('node:string_decoder');
function spawnPTY(file,args,options){
 try{return require('./runtime-path.cjs').nativePty().spawn(file,args,options);}catch(e){if(process.platform==='win32')throw Error('PTY nativo indisponível. Reinstale as dependências do terminal.');}
 const child=spawn('python3',[require('./runtime-path.cjs').runtimeScript('pty-host.py'),file,...args],{cwd:options.cwd,env:options.env,shell:false,stdio:['pipe','pipe','pipe']});
 const decoder=new StringDecoder('utf8');let buffer='',exitCode=1,dataFn=()=>{},exitFn=()=>{};child.stdout.setEncoding('utf8');child.stdout.on('data',chunk=>{buffer+=chunk;let i;while((i=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(i+1);try{const msg=JSON.parse(line);if(msg.data)dataFn(decoder.write(Buffer.from(msg.data,'base64')));if(Number.isInteger(msg.exitCode))exitCode=msg.exitCode;}catch{}}});child.stderr.on('data',d=>dataFn(String(d)));child.on('error',()=>dataFn('PTY indisponível: verifique Python 3.\r\n'));child.on('close',()=>{dataFn(decoder.end());exitFn({exitCode});});child.stdin.on('error',()=>{});
 const send=msg=>child.stdin.write(JSON.stringify(msg)+'\n');
 return {onData:fn=>dataFn=fn,onExit:fn=>exitFn=fn,write:data=>send({data}),resize:(cols,rows)=>send({cols,rows}),kill:()=>child.kill('SIGTERM')};
}
const {sshArgs}=require('./studio.cjs');
class Terminals{
 constructor(emit){this.emit=emit;this.sessions=new Map();}
 open({cwd,profile,keyPath,client,runtimeDirs=[]}){if(this.sessions.size>=6)throw Error('Limite de seis terminais.');let file,args=[];if(client){file=client.file;if(!path.isAbsolute(file))throw Error('Cliente local inválido.');args=Array.isArray(client.args)?client.args:[];}else if(profile){file=process.platform==='win32'?'ssh.exe':'ssh';args=sshArgs(profile,keyPath);}else if(process.platform==='win32'){file=process.env.ComSpec||'cmd.exe';}else{file=process.env.SHELL||'/bin/bash';if(!path.isAbsolute(file))file='/bin/sh';args=['-i'];}
 const sid=id(),session={id:sid,name:client?client.name:profile?profile.name:'Terminal local',cwd,buffer:'',state:'running',kind:profile?'ssh':'local',sshVerified:false};
 const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!/(?:password|secret|token|api[_-]?key|authorization|credential)/i.test(k)));
 if(runtimeDirs.length&&!profile&&(!client||client.projectRunbook)){const k=Object.keys(env).find(v=>v.toLowerCase()==='path')||'PATH';env[k]=[...runtimeDirs,env[k]||''].join(path.delimiter);}delete env.ELECTRON_RUN_AS_NODE;if(client?.projectRunbook)for(const k of ['NODE_OPTIONS','BASH_ENV','ENV','LD_PRELOAD','DYLD_INSERT_LIBRARIES'])delete env[k];if(client?.unsetCompose)for(const k of ['COMPOSE_FILE','COMPOSE_PROJECT_NAME','COMPOSE_PROFILES','COMPOSE_ENV_FILES','JUBART_ROOT','JUBART_SOURCE','JUBART_IMAGE','JUBART_CLI_IMAGE'])delete env[k];env.TERM='xterm-256color';env.COLORTERM='truecolor';const term=spawnPTY(file,args,{name:'xterm-256color',cols:100,rows:28,cwd:cwd||os.homedir(),env});session.term=term;this.sessions.set(sid,session);
 term.onData(data=>{session.buffer=(session.buffer+data).slice(-160000);this.emit({id:sid,data});});term.onExit(({exitCode})=>{session.state='closed';this.emit({id:sid,state:'closed',exitCode});});return {id:sid,name:session.name,cwd:session.cwd};
 }
 openRemote({profile,directory,stream}){if(this.sessions.size>=6){stream.close();throw Error('Limite de seis terminais.');}const sid=id(),session={id:sid,name:profile.name,cwd:directory||profile.index||'~',buffer:'',state:'running',kind:'ssh',sshVerified:true},decoder=new StringDecoder('utf8');session.term={write:data=>stream.write(data),resize:(cols,rows)=>stream.setWindow(rows,cols,0,0),kill:()=>stream.close()};this.sessions.set(sid,session);const append=data=>{const text=decoder.write(Buffer.from(data));session.buffer=(session.buffer+text).slice(-160000);this.emit({id:sid,data:text});};stream.on('data',append);stream.stderr?.on('data',append);const close=()=>{if(session.state==='closed')return;session.state='closed';this.emit({id:sid,state:'closed'});};stream.on('close',close);stream.on('error',close);return {id:sid,name:session.name,cwd:session.cwd};}
 get(id){const s=this.sessions.get(id);if(!s)throw Error('Terminal não encontrado.');return s;}
 list(){return [...this.sessions.values()].map(({id,name,cwd,state,kind,sshVerified})=>({id,name,cwd,state,kind,sshVerified}));}
 read(id){return this.get(id).buffer;}
 write(id,data){const s=this.get(id);if(s.state!=='running'||typeof data!=='string'||data.length>65536)throw Error('Entrada de terminal inválida.');s.term.write(data);}
 resize(id,cols,rows){const s=this.get(id);if(s.state==='running'&&Number.isInteger(cols)&&Number.isInteger(rows)&&cols>=10&&cols<=500&&rows>=2&&rows<=200)s.term.resize(cols,rows);}
 close(id){const s=this.get(id);this.sessions.delete(id);if(s.state==='running')s.term.kill();}
 dispose(){for(const sid of [...this.sessions.keys()])this.close(sid);}
}
module.exports={Terminals};
