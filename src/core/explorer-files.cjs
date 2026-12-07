'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const projects=require('./projects.cjs'),{visiblePart,relativeFile,hasSecret}=require('./security.cjs');
const MAX=256*1024;
function name(value){if(typeof value!=='string'||value.length>180||!visiblePart(value)||/[\/<>|?*"\x00-\x1f]/.test(value)||hasSecret(value))throw Error('Informe um nome válido, sem separadores de pasta.');return value;}
function local(p){if(p.location==='ssh')throw Error('Ações de arquivos deste explorador estão disponíveis em projetos locais.');}
async function directory(p,relative=''){
 local(p);if(typeof relative!=='string'||relative.length>400||relative&&relative.split('/').some(x=>!visiblePart(x)||x==='.'||x==='..'))throw Error('Pasta inválida.');
 const root=await projects.rootOf(p);let current=root;for(const part of relative?relative.split('/'):[]){current=path.join(current,part);const s=await fs.lstat(current);if(!s.isDirectory()||s.isSymbolicLink())throw Error('Pasta simbólica ou inválida.');}return current;
}
function filePath(folder,filename){return relativeFile((folder?folder+'/':'')+name(filename));}
function protect(relative){if(relative==='jubart.json')throw Error('O arquivo jubart.json controla o ambiente do projeto e não pode ser removido ou renomeado pelo explorador.');}
async function create(p,folder,filename,content=''){
 await directory(p,folder);const relative=filePath(folder,filename);
 const result=await projects.apply(p,{path:relative,hash:null,content});return {path:relative,hash:result.hash};
}
async function mkdir(p,folder,filename){
 const parent=await directory(p,folder),part=name(filename),relative=(folder?folder+'/':'')+part;
 if(relative.length>400)throw Error('Caminho muito longo.');await fs.mkdir(path.join(parent,part),{mode:0o755});return {path:relative};
}
async function rename(p,relative,filename,expectedHash){
 local(p);relative=relativeFile(relative);protect(relative);const parent=path.posix.dirname(relative),folder=parent==='.'?'':parent;
 const target=filePath(folder,filename);if(target===relative)return {path:relative,unchanged:true};
 await directory(p,folder);const old=await projects.inspect(p,relative);if(expectedHash!==undefined&&old.hash!==expectedHash)throw Error('Arquivo mudou no disco. Recarregue antes de renomear.');
 const destination=path.join(path.dirname(old.file),name(filename));
 // A hard link is exclusive: never replace another file, even in a race.
 await fs.link(old.file,destination);
 try{const latest=await projects.inspect(p,relative);if(latest.hash!==old.hash)throw Error('Arquivo mudou durante a operação.');await fs.unlink(old.file);}catch(e){await fs.unlink(destination).catch(()=>{});throw e;}
 return {path:target,hash:old.hash};
}
async function move(p,relative,folder,kind,expectedHash){
 local(p);if(!['file','folder'].includes(kind)||typeof relative!=='string'||!relative)throw Error('Selecione um arquivo ou pasta do projeto.');
 const parent=await directory(p,folder),filename=name(path.posix.basename(relative)),target=(folder?folder+'/':'')+filename;
 if(target.length>400)throw Error('Caminho muito longo.');
 if(kind==='folder'&&(folder===relative||folder.startsWith(relative+'/')))throw Error('Não é possível mover uma pasta para dentro dela mesma.');
 if(kind==='file'){relative=relativeFile(relative);protect(relative);}else await directory(p,relative);
 if(relative===target)return {path:relative,unchanged:true};
 const destination=path.join(parent,filename);
 try{await fs.lstat(destination);throw Error('Já existe um arquivo ou pasta com esse nome no destino.');}catch(e){if(e.code!=='ENOENT')throw e;}
 if(kind==='file'){
  const old=await projects.inspect(p,relative);if(expectedHash!==undefined&&old.hash!==expectedHash)throw Error('Arquivo mudou no disco. Recarregue antes de mover.');
  // Hard-link creation is exclusive; unlink the original only after verification.
  await fs.link(old.file,destination);
  try{const current=await projects.inspect(p,relative);if(current.hash!==old.hash)throw Error('Arquivo mudou durante a operação.');await fs.unlink(old.file);}catch(e){await fs.unlink(destination).catch(()=>{});throw e;}
  return {path:target,hash:old.hash};
 }
 const source=await directory(p,relative);await directory(p,folder);
 // Move the directory as a unit; no recursive deletion or copying, no symlink traversal.
 // Reserve an exclusive destination on POSIX before rename (the empty reservation
 // is replaced by the source directory). Windows refuses an existing destination.
 if(process.platform==='win32'){await fs.rename(source,destination);}
 else{await fs.mkdir(destination,{mode:0o700});try{await fs.rename(source,destination);}catch(e){await fs.rmdir(destination).catch(()=>{});throw e;}}
 return {path:target};
}
async function prepareDelete(p,relative){local(p);relative=relativeFile(relative);protect(relative);return projects.inspect(p,relative);}
async function remove(p,relative,expectedHash,trash){
 const old=await prepareDelete(p,relative);if(old.hash!==expectedHash)throw Error('Arquivo mudou desde a confirmação.');await trash(old.file);return {path:old.relative};
}
async function copy(source,p,relative,folder){
 local(source);local(p);const old=await projects.inspect(source,relative);return create(p,folder,path.posix.basename(old.relative),old.text);
}
async function importSelected(p,folder,files){
 await directory(p,folder);const out=[];
 for(const file of files.slice(0,30)){const filename=path.basename(file);try{const s=await fs.lstat(file);if(!s.isFile()||s.isSymbolicLink()||s.size>MAX)throw Error('Arquivo simbólico, binário ou grande demais.');const bytes=await fs.readFile(file);if(bytes.length>MAX||bytes.includes(0))throw Error('Arquivo não textual.');const content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);out.push({name:filename,...await create(p,folder,filename,content),ok:true});}catch(e){out.push({name:filename,ok:false,error:require('./security.cjs').fail(e)});}}
 return out;
}
function clipboardPaths(clipboard,platform=process.platform){
 const formats=clipboard.availableFormats(),paths=[];const {fileURLToPath}=require('node:url');
 const append=value=>{if(path.isAbsolute(value)&&!value.includes('\0')&&!paths.includes(value)&&paths.length<30)paths.push(value);};
 for(const format of ['text/uri-list','x-special/gnome-copied-files','public.file-url']){
  if(!formats.includes(format))continue;const buffer=clipboard.readBuffer(format);if(buffer.length>262144)continue;
  for(const line of buffer.toString('utf8').split(/\r?\n/)){if(!line.startsWith('file:'))continue;try{append(fileURLToPath(line));}catch{}}
 }
 if(platform==='win32'){
  if(formats.includes('CF_HDROP')){const b=clipboard.readBuffer('CF_HDROP');if(b.length>=20&&b.length<=262144){const start=b.readUInt32LE(0);if(start>=20&&start<b.length&&b.readUInt32LE(16))for(const value of b.subarray(start).toString('utf16le').split('\0'))append(value);}}
  if(formats.includes('FileNameW')){const b=clipboard.readBuffer('FileNameW');if(b.length<=262144)for(const value of b.toString('utf16le').split('\0'))append(value);}
 }
 return paths;
}
module.exports={create,mkdir,rename,move,prepareDelete,remove,copy,importSelected,clipboardPaths};
