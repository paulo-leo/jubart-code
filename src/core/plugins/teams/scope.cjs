'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {relativeFile,hasSecret}=require('../../security.cjs'),projects=require('../../projects.cjs');
const MAX_FILES=2000,MAX_PATH_BYTES=380000,MAX_SCAN=40000,MAX_ROWS=10000;
const optional=new Set(['vendor','node_modules','dist','build','coverage','target','__pycache__']);
const protectedName=n=>n.startsWith('.')&&!['.gitignore','.gitattributes','.editorconfig','.dockerignore'].includes(n.toLowerCase())||/^(?:env|backups|secrets?|credentials?|id_rsa|id_ed25519)(?:\.|$)/i.test(n)||/^(?:auth\.json|.*\.(?:pem|key|pfx|p12|kdbx))$/i.test(n);
function teamPath(value){
 if(typeof value!=='string'||value.length>400)throw Error('Caminho inválido.');
 const parts=value.split('/');
 if(parts.some(p=>protectedName(p))||hasSecret(value))throw Error('Caminho protegido.');
 const safe=parts.map((p,i)=>{
  if(i<parts.length-1&&optional.has(p.toLowerCase()))return 'dependency';
  if(i===parts.length-1&&['.gitignore','.gitattributes','.editorconfig','.dockerignore'].includes(p.toLowerCase()))return 'ignore.txt';
  // Additional common textual project files; the existing content and path checks still apply.
  if(i===parts.length-1&&(/\.(?:lock|ini|cfg|conf|properties|svg|csv|graphql|gql|bash|zsh|bat|cmd|gradle|kts|cmake|rst|m|mm|swift|dart|kt|proto|tf|hcl|prisma|less|sass|htm|shtml|make|go|mod|sum|r|lua)$/i.test(p)||/^(?:Gemfile|Rakefile|Procfile|Brewfile|Dockerfile\.[A-Za-z0-9_-]+)$/i.test(p)))return p+'.txt';
  return p;
 });
 relativeFile(safe.join('/'));return value;
}
function fileSet(files){
 if(!Array.isArray(files)||!files.length||files.length>MAX_FILES)throw Error('Escolha de 1 a '+MAX_FILES+' arquivos textuais.');
 const result=[...new Set(files.map(teamPath))];
 if(Buffer.byteLength(JSON.stringify(result))>MAX_PATH_BYTES)throw Error('Limite de tamanho do inventário compartilhado atingido.');
 return result;
}
async function inventory(project,{includeGenerated=false}={}){
 const root=await projects.rootOf(project),rows=[],deferred=[];let visited=0,truncated=false,unavailable=0;
 async function visit(dir,prefix='',depth=0,extra=false){
  if(depth>40){truncated=true;return;}
  let entries;try{entries=await fs.readdir(dir,{withFileTypes:true});}catch(e){if(!prefix)throw e;unavailable++;return;}
  entries.sort((a,b)=>a.name.localeCompare(b.name));
  for(const entry of entries){
   if(++visited>MAX_SCAN||rows.length>=MAX_ROWS){truncated=true;return;}
   const name=entry.name,rel=prefix?prefix+'/'+name:name;
   if(hasSecret(rel)) {unavailable++;continue;}
   const isExtra=extra||optional.has(name.toLowerCase());
   if(protectedName(name)||entry.isSymbolicLink()){rows.push({path:rel,type:entry.isDirectory()?'folder':'file',status:'protected'});continue;}
   if(entry.isDirectory()){
    if(isExtra&&!extra){rows.push({path:rel,type:'folder',status:'optional'});if(includeGenerated)deferred.push({dir:path.join(dir,name),rel,depth:depth+1});continue;}
    // Validate every ancestor before traversal; do not follow links.
    try{teamPath(rel+'/file.txt');const st=await fs.lstat(path.join(dir,name));if(!st.isDirectory()||st.isSymbolicLink())throw Error();}catch{unavailable++;continue;}
    await visit(path.join(dir,name),rel,depth+1,isExtra);
   }else if(entry.isFile()){
    try{teamPath(rel);}catch{unavailable++;continue;}
    try{const f=await projects.inspect(project,rel,{pathPolicy:teamPath});if(/jubart-(?:teams|connect)-v1\.[A-Za-z0-9_-]{40,}/i.test(f.text))throw Error();rows.push({path:rel,type:'file',status:isExtra?'optional':'ready'});}
    catch{rows.push({path:rel,type:'file',status:'protected'});}
   }
   if(truncated&&visited>MAX_SCAN)return;
  }
 }
 await visit(root);
 for(const item of deferred){if(visited>=MAX_SCAN||rows.length>=MAX_ROWS){truncated=true;break;}try{teamPath(item.rel+'/file.txt');const st=await fs.lstat(item.dir);if(!st.isDirectory()||st.isSymbolicLink())throw Error();}catch{unavailable++;continue;}await visit(item.dir,item.rel,item.depth,true);}
 return {rows,truncated,unavailable,maxFiles:MAX_FILES,maxPathBytes:MAX_PATH_BYTES};
}
module.exports={teamPath,fileSet,inventory,MAX_FILES,MAX_PATH_BYTES};
