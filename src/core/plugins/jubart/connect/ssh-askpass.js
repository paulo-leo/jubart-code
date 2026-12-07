'use strict';
const fs=require('node:fs/promises');
const {constants}=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
// Request files contain only OpenSSH's prompt; replies travel through private FIFOs.
const helperScript=`#!/bin/sh
set -e
umask 077
base="$JUBART_SSH_ASKPASS_DIR/$$"
reply="$base.reply"
trap 'rm -f "$reply" "$base.request" "$base.tmp"' EXIT
mkfifo -m 600 "$reply"
printf '%s\\n%s' "$SSH_ASKPASS_PROMPT" "$1" > "$base.tmp"
mv "$base.tmp" "$base.request"
cat "$reply"
`;
function promptKind(flag,text){if(flag==='confirm'||/are you sure you want to continue connecting/i.test(text))return 'confirm';if(flag==='none')return 'notice';return /passphrase.*key|enter passphrase/i.test(text)?'passphrase':'password';}
async function createAskpass(onPrompt,onSecret=()=>{}){
 const directory=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-askpass-'));
 const helper=path.join(directory,'askpass');try{await fs.writeFile(helper,helperScript,{mode:0o700});}catch(e){await fs.rm(directory,{recursive:true,force:true});throw e;}
 let closed=false;const seen=new Set();
 async function reply(file,value){while(!closed){let fd;try{fd=await fs.open(file,constants.O_WRONLY|constants.O_NONBLOCK);await fd.writeFile(value+'\n');await fd.close();return;}catch(e){await fd?.close().catch(()=>{});if(e.code!=='ENXIO')return;await pause(30);}}}
 const worker=(async()=>{while(!closed){let names;try{names=await fs.readdir(directory);}catch{return;}for(const name of names.filter(n=>/^\d+\.request$/.test(n))){if(closed)return;if(seen.has(name))continue;seen.add(name);try{const raw=await fs.readFile(path.join(directory,name),'utf8');const offset=raw.indexOf('\n');const flag=raw.slice(0,offset),text=raw.slice(offset+1).slice(0,4000);const kind=promptKind(flag,text);let value=await onPrompt({kind,text});if(closed)return;if(kind==='confirm')value=value===true?'yes':'no';else if(kind==='notice')value='';else{value=typeof value==='string'&&!/[\r\n\0]/.test(value)?value:'';if(value)onSecret(value);}await reply(path.join(directory,name.replace('.request','.reply')),value);}catch{await reply(path.join(directory,name.replace('.request','.reply')),'');}}await pause(40);}})();
 worker.catch(()=>{});
 return {env:{SSH_ASKPASS:helper,SSH_ASKPASS_REQUIRE:'force',JUBART_SSH_ASKPASS_DIR:directory,DISPLAY:process.env.DISPLAY||'jubart-local'},async close(){closed=true;try{for(const name of await fs.readdir(directory)){if(!/^\d+\.reply$/.test(name))continue;let fd;try{fd=await fs.open(path.join(directory,name),constants.O_WRONLY|constants.O_NONBLOCK);await fd.writeFile('\n');}catch{}finally{await fd?.close().catch(()=>{});}}}finally{await fs.rm(directory,{recursive:true,force:true}).catch(()=>{});}}};
}
module.exports={createAskpass,promptKind};
