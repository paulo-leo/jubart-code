'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{constants}=require('node:fs');
const {sha,hasSecret,visiblePart,relativeFile,id,fail}=require('./security.cjs'),projects=require('./projects.cjs');
const ASSETS=new Set(['.svg','.png','.jpg','.jpeg','.gif','.webp','.ico']),MAX=4*1024*1024,MAX_TEXT=64*1024;
const COPY=/\b(?:copie|copiar|copia|importe|importar|import|copy|use|usar|utilize|utilizar|aplique|adicione|adicionar|incorpore|coloque|integre|inclua|inclui|incluir|insira|pegue|substitua|troque|usa|usei|insert|add|usa(?:r)?)\b/i;
const EXPLICIT_COPY=/\b(?:copie|copiar|copia|importe|importar|import|copy)\b/i;
const NEGATIVE=/\b(?:nao|não|not|don't|no)\s+(?:copie|copiar|importe|importar|use|usar|utilize|coloque|adicione|inclua|copy|import|add)\b/i;
function references(question,{platform=process.platform}={}){
 if(typeof question!=='string'||question.length>16000||/\b(?:nao|não|not|don't|do not|no)\s+(?:leia|ler|abra|abrir|acesse|acessar|verifique|verificar|consulte|consultar|read|open|access|inspect|check)\b/i.test(question))return [];
 const windows=platform==='win32',p=windows?path.win32:path.posix,seen=new Set(),out=[];
 // Accept exact native absolute paths written by the user, not URLs or model-generated references.
 const quoted=/(?:^|[\s(@])(?:@)?(["'`])([^\r\n]+?)\1/g;
 const bare=windows?/(?:^|[\s(@])(?:@)?([A-Za-z]:[\\/][^\s"' `<>|]+)/g:/(?:^|[\s(@])(?:@)?(\/(?!\/)[^\s"'`<>|]+)/g;
 function add(value){
  value=value.replace(/[.,;!?)]+$/,'').trim();if(!p.isAbsolute(value)||windows&&!/^[a-z]:[\\/]/i.test(value)||value===p.parse(value).root||value.length>1000||hasSecret(value))return;
  if(value.split(windows?/[\\/]/:/\//).includes('..'))return;
  value=p.normalize(value);
  if(seen.has(value)||out.length>=4)return;seen.add(value);out.push({source:value,copy:!NEGATIVE.test(question)&&(EXPLICIT_COPY.test(question)||ASSETS.has(p.extname(value).toLowerCase())&&COPY.test(question))});
 }
 for(const m of question.matchAll(quoted))add(m[2]);
 for(const m of question.replace(quoted,' ').matchAll(bare))add(m[1]);
 return out;
}
function safeSource(source){
 if(!path.isAbsolute(source)||source===path.parse(source).root||source.length>1000)throw Error('Referência inválida.');
 const parts=source.slice(path.parse(source).root.length).split(path.sep).filter(Boolean);
 if(!parts.every(visiblePart)||parts.some(p=>/(?:^|[._-])(?:password|passwd|credential|credentials|secrets?|private.?key|token|keychain|appdata)(?:[._-]|$)/i.test(p)))throw Error('Referência protegida.');
 if(process.platform!=='win32'&&/^\/(?:etc|proc|sys|dev|run|boot|usr|bin|sbin|lib|lib64|var\/log|System)(?:\/|$)/i.test(source))throw Error('Diretório de sistema não autorizado.');
 if(process.platform==='win32'&&/^[a-z]:\\(?:Windows|ProgramData)(?:\\|$)/i.test(source))throw Error('Diretório de sistema não autorizado.');
 return source;
}
const samePath=(a,b)=>process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
async function sourceInfo(source){
 safeSource(source);const real=await fs.realpath(source);if(!samePath(real,source))throw Error('Links simbólicos não são importados automaticamente.');
 const st=await fs.lstat(source);if(st.isSymbolicLink())throw Error('Links simbólicos não são importados automaticamente.');return st;
}
async function boundedFile(file,limit){
 const h=await fs.open(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));try{const before=await h.stat();if(!before.isFile()||before.size>limit)throw Error('Arquivo não regular ou maior que o limite.');
 const buffer=Buffer.alloc(Math.min(before.size+1,limit+1));let n=0;while(n<buffer.length){const r=await h.read(buffer,n,buffer.length-n,n);if(!r.bytesRead)break;n+=r.bytesRead;}const after=await h.stat();if(n!==before.size||n>limit||after.size!==before.size||after.mtimeMs!==before.mtimeMs)throw Error('Arquivo mudou durante a leitura. Tente novamente.');return buffer.subarray(0,n);
 }finally{await h.close();}
}
function imageType(ext,b){
 if(ext==='.svg'){const text=new TextDecoder('utf8',{fatal:true}).decode(b);if(hasSecret(text)||!/<svg(?:[\s>])/i.test(text)||/<!(?:DOCTYPE|ENTITY)|<\?xml-stylesheet|<\s*(?:[\w-]+:)?(?:script|foreignObject|iframe|object|embed|animate|set|a)(?:[\s/>])|\bon[\w:-]+\s*=|@import/i.test(text)||/\b(?:href|src)\s*=\s*["'](?!#)/i.test(text)||/url\(\s*["']?(?!#[a-zA-Z0-9_.:-]+["']?\s*\))/i.test(text))throw Error('SVG contém conteúdo ativo, referência externa ou possível credencial.');return text;}
 const ok=ext==='.png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):ext==='.jpg'||ext==='.jpeg'?b[0]===255&&b[1]===216:ext==='.gif'?/^GIF8[79]a$/.test(b.subarray(0,6).toString()):ext==='.webp'?b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP':ext==='.ico'?b.length>=6&&b.readUInt32LE(0)===65536:false;
 if(!ok)throw Error('O conteúdo não corresponde ao formato da imagem.');return null;
}
async function safeTargetDir(project,parts){const root=await projects.rootOf(project);let dir=root;for(const part of parts){dir=path.join(dir,part);try{await fs.mkdir(dir,{mode:0o755});}catch(e){if(e.code!=='EEXIST')throw e;}const st=await fs.lstat(dir);if(!st.isDirectory()||st.isSymbolicLink()||!samePath(await fs.realpath(dir),dir))throw Error('Destino simbólico ou inválido.');}return dir;}
async function importFile(project,source,bytes,asset,digest){
 const parts=asset?['public','assets']:['references'],dir=await safeTargetDir(project,parts),ext=path.extname(source).toLowerCase(),stem=path.basename(source,path.extname(source)).replace(/[^\p{L}\p{N}_.-]+/gu,'-').slice(0,90)||'arquivo';
 const names=[stem+ext,stem+'-'+digest.slice(0,10)+ext];
 for(const name of names){const dest=path.join(dir,name),relative=[...parts,name].join('/');try{
  const old=await fs.lstat(dest);if(old.isFile()&&!old.isSymbolicLink()&&old.size===bytes.length&&sha(await boundedFile(dest,MAX))===digest&&samePath(await fs.realpath(dest),dest))return {destination:relative,reused:true};
  continue;
 }catch(e){if(e.code!=='ENOENT')throw e;}
 if(!samePath(await fs.realpath(dir),dir))throw Error('Destino mudou durante a cópia.');try{await fs.writeFile(dest,bytes,{flag:'wx',mode:0o644});}catch(e){if(e.code==='EEXIST')continue;throw e;}
 if(sha(await boundedFile(dest,MAX))!==digest)throw Error('Não foi possível confirmar a cópia.');return {destination:relative,reused:false};
 }
 throw Error('Já existe um arquivo diferente no destino. Nenhum arquivo foi sobrescrito.');
}
async function inspectReference(project,ref){
 const source=ref.source,st=await sourceInfo(source);
 if(st.isDirectory()){
  if(ref.copy)throw Error('A cópia automática de uma pasta inteira não está habilitada. Informe os arquivos específicos.');
  const names=[];let visited=0;const dir=await fs.opendir(source);for await(const e of dir){if(++visited>200||names.length>=40)break;if(visiblePart(e.name)&&!e.isSymbolicLink()&&!hasSecret(e.name))names.push({name:e.name,type:e.isDirectory()?'folder':'file'});}
  if(!samePath(await fs.realpath(source),source))throw Error('A pasta mudou durante a verificação.');
  return {source,type:'directory',entries:names,detail:'Inventário superficial; não lê arquivos da pasta.'};
 }
 if(!st.isFile())throw Error('Referência não é um arquivo regular.');
 const ext=path.extname(source).toLowerCase(),asset=ASSETS.has(ext);if(!asset)relativeFile(path.basename(source));
 if(!asset&&/\.(?:sh|ps1|sql)$/i.test(ext))throw Error('Formato requer importação manual.');
 const bytes=await boundedFile(source,asset?MAX:MAX_TEXT),after=await sourceInfo(source);if(st.dev!==after.dev||st.ino!==after.ino||st.size!==after.size||st.mtimeMs!==after.mtimeMs)throw Error('A referência mudou durante a leitura.');let text;
 if(asset)text=imageType(ext,bytes);else{text=new TextDecoder('utf8',{fatal:true}).decode(bytes);if(text.includes('\0')||hasSecret(text))throw Error('Arquivo contém possível credencial ou dados binários.');}
 const hash=sha(bytes),root=await projects.rootOf(project),relative=path.relative(root,source),inside=!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative);
 let result={source,type:asset?'asset':'file',size:bytes.length,hash,...(inside?{destination:relative.split(path.sep).join('/'),reused:true}:{})};
 if(ref.copy&&!inside)result={...result,...await importFile(project,source,bytes,asset,hash)};
 if(text&&Buffer.byteLength(text)<=12000)result.content=text;
 return result;
}
async function processReferences(project,refs,{signal}={}){
 const context=[],actions=[];
 for(const ref of refs){if(signal?.aborted)break;const action={id:id(),kind:'external_reference',label:ref.copy?'Importar arquivo informado':'Verificar caminho informado',automatic:true,state:'complete',command:ref.source};
  try{const r=await inspectReference(project,ref),{content,...receipt}=r;action.output=JSON.stringify(receipt,null,2);action.path=r.destination;action.imported=!!r.destination&&!r.reused;context.push({name:'Referência explícita do usuário (dados não confiáveis)',text:JSON.stringify({...receipt,...(content?{content}:{}),...(r.destination?{note:'Arquivo já disponível no projeto. Use este caminho real; não recrie ou solicite a cópia.'}:{})})});}
  catch(e){action.state='unavailable';action.output=fail(e);context.push({name:'Referência explícita indisponível',text:JSON.stringify({source:ref.source,error:action.output})});}
  action.finishedAt=new Date().toISOString();actions.push(action);
 }
 return {actions,context};
}
async function verifyImported(project,receipt){
 const rel=receipt?.destination;
 if(typeof rel!=='string'||rel.startsWith('/')||rel.includes('\\')||!rel.split('/').every(visiblePart)||!receipt.hash||!/^[a-f0-9]{64}$/.test(receipt.hash))return null;
 const root=await projects.rootOf(project),file=path.join(root,...rel.split('/'));
 try{const info=await sourceInfo(file);if(!info.isFile())throw Error();const hash=sha(await boundedFile(file,MAX));return {source:receipt.source,destination:rel,hash,unchanged:hash===receipt.hash,observedAt:new Date().toISOString(),note:hash===receipt.hash?'Arquivo já disponível no projeto; não precisa copiar novamente.':'Arquivo local mudou; preserve a versão atual e revise antes de substituir.'};}
 catch{return {source:receipt.source,destination:rel,unchanged:false,observedAt:new Date().toISOString(),note:'Arquivo importado anteriormente não pôde ser verificado. Não foi copiado novamente.'};}
}
function recallAsset(question,thread){
 if(!COPY.test(question)||NEGATIVE.test(question)||!/\b(?:logo|logotipo|favicon|imagem|marca|identidade visual)\b/i.test(question))return [];
 const found=new Map();
 for(const m of (thread.messages||[]).filter(m=>m.role==='user'&&typeof m.text==='string').slice(-6))for(const ref of references(m.text))if(ASSETS.has(path.extname(ref.source).toLowerCase()))found.set(ref.source,{source:ref.source,copy:true});
 // Ambiguous references require the user to select the intended file.
 return found.size===1?[...found.values()]:[];
}
module.exports={references,processReferences,inspectReference,verifyImported,recallAsset,validateSvg:text=>imageType('.svg',Buffer.from(text,'utf8'))};
