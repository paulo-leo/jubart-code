'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
// node-pty uses an executable spawn-helper on macOS. Repair package modes
// before the app is signed, and only on the known native helper files.
async function prepareMacPty(root){
 const paths=['build/Release/spawn-helper','build/Debug/spawn-helper','prebuilds/darwin-x64/spawn-helper','prebuilds/darwin-arm64/spawn-helper'];
 const found=[];
 for(const relative of paths){const helper=path.join(root,relative);let st;try{st=await fs.lstat(helper);}catch(e){if(e.code==='ENOENT')continue;throw e;}if(!st.isFile()||st.isSymbolicLink())throw Error('Auxiliar PTY inválido: '+relative);await fs.chmod(helper,(st.mode&0o777)|0o111);found.push(relative);}
 if(!found.length)throw Error('Nenhum auxiliar spawn-helper do node-pty foi empacotado.');
 return found;
}
module.exports=async context=>{
 if(context.electronPlatformName!=='darwin')return;
 const root=path.join(context.appOutDir,context.packager.appInfo.productFilename+'.app','Contents','Resources','app.asar.unpacked','node_modules','node-pty');
 console.log('Auxiliares PTY macOS preparados: '+(await prepareMacPty(root)).join(', '));
};
module.exports.prepareMacPty=prepareMacPty;
