'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{parser}=require('@lezer/yaml');
const {normalize,yamlFor}=require('./docker-studio.cjs');
const LIMIT=64*1024;
const requireValid=(ok,message='Formato de infraestrutura não suportado.')=>{if(!ok)throw Error(message);};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function fields(v,allowed){requireValid(object(v)&&Object.keys(v).every(k=>allowed.includes(k)),'Compose contém campos não suportados pelo Docker do Jubart. Revise o arquivo antes de importar.');}
const array=v=>{requireValid(Array.isArray(v),'Esperada uma lista no Compose.');return v;};
const entries=v=>{requireValid(object(v),'Esperado um mapa no Compose.');return Object.entries(v);};
// Interpret only simple data nodes. Never resolve aliases, tags, includes or environment.
function parseYaml(source){
 const tree=parser.parse(source),kids=n=>{const a=[];for(let c=n.firstChild;c;c=c.nextSibling)if(c.name!=='Comment')a.push(c);return a;};
 let total=0;tree.iterate({enter(n){requireValid(!n.type.isError&&++total<=10000,'YAML inválido ou complexo demais.');}});
 let count=0;
 const raw=n=>source.slice(n.from,n.to);
 function read(n,depth=0){
  requireValid(n&&!n.type.isError&&depth<=24&&++count<=5000,'YAML inválido ou complexo demais.');
  const cs=kids(n),next=x=>read(x,depth+1);
  switch(n.name){
   case 'Stream':{const docs=cs.filter(c=>c.name==='Document');requireValid(docs.length===1&&cs.every(c=>['Document','DocEnd'].includes(c.name)),'Importe um único documento YAML.');return next(docs[0]);}
   case 'Document':{const nodes=cs.filter(c=>c.name!=='DirectiveEnd');requireValid(nodes.length===1,'Documento YAML inválido.');return next(nodes[0]);}
   case 'BlockMapping':case 'FlowMapping':{
    const result=Object.create(null);for(const p of cs){if(['{','}',','].includes(p.name))continue;requireValid(p.name==='Pair','Mapa YAML não suportado.');const a=kids(p);requireValid(a.length>=2&&a.length<=3&&a[0].name==='Key'&&a[1].name===':','Par YAML inválido.');const k=next(a[0]);requireValid(typeof k==='string'&&!Object.hasOwn(result,k)&&!['__proto__','constructor','prototype','<<'].includes(k),'Chave YAML inválida ou duplicada.');result[k]=a.length===3?next(a[2]):null;}return result;}
   case 'Key':case 'Item':requireValid(cs.length===1,'Valor YAML inválido.');return next(cs[0]);
   case 'BlockSequence':case 'FlowSequence':return cs.filter(c=>['[',']',',','-'].includes(c.name)===false).map(c=>{requireValid(c.name==='Item','Lista YAML não suportada.');return next(c);});
   case 'QuotedLiteral':{const s=raw(n);requireValid(!/[\r\n]/.test(s),'Strings YAML multilinha não suportadas.');if(s[0]==="'")return s.slice(1,-1).replace(/''/g,"'");try{return JSON.parse(s);}catch{throw Error('String YAML inválida ou escape não suportado.');}}
   case 'Literal':{const s=raw(n);requireValid(!/[\r\n]/.test(s),'Strings YAML multilinha não suportadas.');if(s==='null'||s==='~')return null;if(s==='true'||s==='false')return s==='true';return s;}
   default:throw Error('YAML contém recurso não suportado (âncoras, referências, tags ou blocos complexos).');
  }
 }
 return read(tree.topNode);
}
function fromCompose(raw){
 fields(raw,['version','services','networks','volumes']);
 if(raw.version!==undefined)requireValid(typeof raw.version==='string'&&/^\d+(\.\d+)?$/.test(raw.version),'Versão Compose não suportada.');
 const networks=entries(raw.networks??{}).map(([name,n])=>{n=n??{};fields(n,['driver','internal']);requireValid((n.driver===undefined||n.driver==='bridge')&&(n.internal===undefined||typeof n.internal==='boolean'),'Rede Compose não suportada.');return {name,internal:n.internal===true};});
 const volumes=entries(raw.volumes??{}).map(([name,v])=>{fields(v??{},[]);return {name};});
 const services=entries(raw.services).map(([name,s])=>{
  fields(s,['image','build','restart','security_opt','ports','networks','volumes','environment','depends_on']);
  if(s.security_opt!==undefined)requireValid(array(s.security_opt).length===1&&s.security_opt[0]==='no-new-privileges:true','Opções de segurança Compose não suportadas.');
  if(s.restart!==undefined)requireValid(['no','unless-stopped','on-failure'].includes(s.restart),'Política de reinício não suportada.');
  for(const key of ['ports','networks','volumes','environment','depends_on'])if(s[key]===null)throw Error('Campo Compose sem valor explícito.');
  const build=s.build!==undefined; if(build){if(s.build!=='.'){fields(s.build,['context','dockerfile']);requireValid(s.build.context==='.'&&(s.build.dockerfile===undefined||s.build.dockerfile==='Dockerfile'),'Build precisa usar o Dockerfile na raiz do projeto.');}requireValid(s.image===undefined,'Build combinado com imagem não suportado.');}
  const ports=array(s.ports??[]).map(v=>{const m=typeof v==='string'&&v.match(/^127\.0\.0\.1:(\d+):(\d+)$/);requireValid(m,'Portas importadas devem usar 127.0.0.1:host:container.');return {host:Number(m[1]),container:Number(m[2])};});
  const mounts=array(s.volumes??[]).map(v=>{const m=typeof v==='string'&&v.match(/^([a-z][a-z0-9-]*):(\/[^:]+)$/);requireValid(m,'Importe somente volumes nomeados, sem caminhos do host.');return {volume:m[1],target:m[2]};});
  const environment=[],secrets=[],seen=new Set();
  const env=Array.isArray(s.environment)?s.environment.map(v=>{requireValid(typeof v==='string'&&v.indexOf('=')>0,'Variável Compose sem valor explícito.');const i=v.indexOf('=');return [v.slice(0,i),v.slice(i+1)];}):entries(s.environment??{});
  for(const [key,value] of env){requireValid(!seen.has(key)&&typeof value==='string','Use valores de ambiente textuais, explícitos e únicos.');seen.add(key);if(value==='${JUBART_DOCKER_SECRET_'+key+':?Defina JUBART_DOCKER_SECRET_'+key+'}')secrets.push(key);else environment.push({name:key,value});}
  return {name,image:s.image??'',build,ports,networks:array(s.networks??[]),mounts,environment,secrets,dependsOn:array(s.depends_on??[]),restart:s.restart===undefined?'no':s.restart};
 });
 return normalize({version:1,services,networks,volumes});
}
function parseInfrastructure(source,extension){
 requireValid(typeof source==='string'&&Buffer.byteLength(source,'utf8')<=LIMIT,'Arquivo de infraestrutura excede 64 KB.');
 source=source.replace(/^\uFEFF/,'');
 let draft,format;
 if(extension==='.json'){let raw;try{raw=JSON.parse(source);}catch{throw Error('JSON de infraestrutura inválido.');}draft=normalize(raw);format='Jubart JSON';}
 else if(['.yaml','.yml'].includes(extension)){draft=fromCompose(parseYaml(source));format='Compose YAML';}
 else throw Error('Selecione um arquivo JSON, YAML ou YML.');
 return {draft,format};
}
async function readInfrastructure(file){
 const f=await fs.open(file,'r');try{const stat=await f.stat();requireValid(stat.isFile()&&stat.size<=LIMIT,'Arquivo de infraestrutura inválido ou superior a 64 KB.');const data=Buffer.alloc(LIMIT+1);let offset=0;while(offset<data.length){const {bytesRead}=await f.read(data,offset,data.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}requireValid(offset<=LIMIT,'Arquivo de infraestrutura excede 64 KB.');let source;try{source=new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,offset));}catch{throw Error('Arquivo deve estar em UTF-8.');}return parseInfrastructure(source,path.extname(file).toLowerCase());}finally{await f.close();}
}
function fileContent(draft,format){draft=normalize(draft);requireValid(draft.services.length>0,'Configure serviços primeiro.');if(format==='json')return JSON.stringify(draft,null,2)+'\n';if(format==='compose')return yamlFor(draft);throw Error('Formato de exportação inválido.');}
async function exportFile(file,draft,format){const ext=path.extname(file).toLowerCase();requireValid(format==='json'?ext==='.json':format==='compose'&&['.yaml','.yml'].includes(ext),'Extensão do arquivo incompatível.');await fs.writeFile(file,fileContent(draft,format),{flag:'wx',mode:0o600});return file;}
module.exports={parseInfrastructure,readInfrastructure,fileContent,exportFile};
