'use strict';
const path=require('node:path');
// Programs outside Electron cannot read the ASAR virtual filesystem.
function unpackedPath(file){
 const parts=file.split(path.sep),index=parts.lastIndexOf('app.asar');
 if(index>=0)parts[index]='app.asar.unpacked';
 return parts.join(path.sep);
}
function runtimeScript(name){
 if(!['code-analysis.py','pty-host.py'].includes(name))throw Error('Recurso de runtime inválido.');
 return unpackedPath(path.resolve(__dirname,'../../scripts',name));
}
function nativePty(){
 const root=path.resolve(__dirname,'../../node_modules/node-pty');
 const real=unpackedPath(root);
 // node-pty on macOS maps app.asar to app.asar.unpacked itself. Loading
 // it from the real directory would make it append .unpacked a second time.
 if(process.platform==='darwin')return require('node-pty');
 return real!==root?require(real):require('node-pty');
}
module.exports={unpackedPath,runtimeScript,nativePty};
