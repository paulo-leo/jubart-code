'use strict';
const {id,text,hasSecret}=require('./security.cjs');
const TYPES=['logo','illustration','animation'];
const KINDS=['rect','ellipse','line','polygon','text'];
const MOTIONS=['none','float','pulse','rotate','fade','slide'];
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
function requireThat(ok){if(!ok)throw Error('Arte visual inválida: confira dimensões, camadas, cores e animação.');}
function color(v){requireThat(typeof v==='string'&&(/^(#[0-9a-f]{6}|transparent)$/i.test(v)));return v.toLowerCase();}
function num(v,min,max){requireThat(typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max);return v;}
function keys(v,list){requireThat(v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>list.includes(k)));}
function normalize(v){
 requireThat(v&&JSON.stringify(v).length<=16000&&!hasSecret(JSON.stringify(v)));keys(v,['version','type','title','width','height','background','durationMs','fps','elements']);
 requireThat(v.version===1&&TYPES.includes(v.type)&&integer(v.width,64,1024)&&integer(v.height,64,1024)&&Array.isArray(v.elements)&&v.elements.length<=48);
 const title=text(v.title,120);requireThat(title);
 const durationMs=v.type==='animation'?v.durationMs:0,fps=v.type==='animation'?v.fps:0;
 requireThat(v.type!=='animation'||integer(durationMs,500,4000)&&integer(fps,4,12));
 const elements=v.elements.map(e=>{
  keys(e,['kind','name','x','y','w','h','fill','stroke','strokeWidth','radius','opacity','rotation','text','fontSize','points','motion']);
  requireThat(KINDS.includes(e.kind));const motion=e.motion||'none';requireThat(MOTIONS.includes(motion));
  const item={kind:e.kind,name:text(e.name||e.kind,80),x:num(e.x,-1024,2048),y:num(e.y,-1024,2048),w:num(e.w,1,2048),h:num(e.h,1,2048),fill:color(e.fill||'transparent'),stroke:color(e.stroke||'transparent'),strokeWidth:num(e.strokeWidth??0,0,48),radius:num(e.radius??0,0,512),opacity:num(e.opacity??1,0,1),rotation:num(e.rotation??0,-360,360),motion:v.type==='animation'?motion:'none'};
  if(e.kind==='text'){item.text=text(e.text,180);item.fontSize=num(e.fontSize??24,6,256);}
  if(e.kind==='polygon'){requireThat(Array.isArray(e.points)&&e.points.length>=3&&e.points.length<=24);item.points=e.points.map(p=>{requireThat(Array.isArray(p)&&p.length===2);return p.map(n=>num(n,0,1));});}
  return item;
 });
 return {version:1,type:v.type,title,width:v.width,height:v.height,background:color(v.background),durationMs,fps,elements};
}
function parse(response){const blocks=[...String(response).matchAll(/^```jubart-graphic[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*$/gm)];requireThat(blocks.length===1);let raw;try{raw=JSON.parse(blocks[0][1]);}catch{throw Error('O modelo não retornou um JSON visual válido.');}return normalize(raw);}
function blank(raw){return normalize({version:1,type:raw.type,title:raw.title,width:Number(raw.width),height:Number(raw.height),background:'transparent',durationMs:2000,fps:8,elements:[]});}
function prompt(asset,request){
 return 'Tarefa exclusiva de criação gráfica. Não use ferramentas, código executável, comandos, arquivos, URLs ou ações. Retorne somente um bloco ```jubart-graphic contendo JSON válido. Crie uma composição visual original, com hierarquia, contraste e proporções. Use as dimensões e o tipo exatamente como solicitados. Formato: {"version":1,"type":"logo|illustration|animation","title":"nome","width":512,"height":512,"background":"#112233 ou transparent","durationMs":2000,"fps":8,"elements":[{"kind":"rect|ellipse|line|polygon|text","name":"camada","x":10,"y":10,"w":100,"h":80,"fill":"#33aaff","stroke":"transparent","strokeWidth":0,"radius":8,"opacity":1,"rotation":0,"motion":"none|float|pulse|rotate|fade|slide"}]}. Texto usa text e fontSize; polígono usa points (pares de coordenadas normalizadas 0..1). Coordenadas x/y são canto superior esquerdo; line liga os cantos. Até 48 camadas. Duração 500–4000ms, fps 4–12, movimentos em ciclo. Logo/ilustração são estáticos. Não inclua conteúdo externo.\nBase visual (dados): '+JSON.stringify(asset)+'\nPedido do usuário: '+text(request,2000);
}
function find(store,projectId,assetId){const a=store.data.visualAssets.find(x=>x.projectId===projectId&&x.id===assetId);if(!a)throw Error('Arte não encontrada.');return a;}
function create(store,projectId,raw){const asset=blank(raw),entry={id:id(),projectId,createdAt:new Date().toISOString(),revisions:[{id:id(),origin:'human',at:new Date().toISOString(),asset}]};store.data.visualAssets.unshift(entry);return entry;}
function save(entry,asset,origin='human',runId=null){const value=normalize(asset);if(value.type!==entry.revisions[0].asset.type)throw Error('Tipo da arte não pode ser alterado.');const prior=entry.revisions.find(x=>runId&&x.runId===runId);if(prior)return prior;const rev={id:id(),origin,runId,at:new Date().toISOString(),asset:value};entry.revisions.unshift(rev);return rev;}
function decodePackage(raw){requireThat(typeof raw==='string'&&raw.length<=24000);let pkg;try{pkg=JSON.parse(raw);}catch{throw Error('Arquivo de arte JSON inválido.');}keys(pkg,['format','version','asset']);requireThat(pkg.format==='jubart-graphic'&&pkg.version===1);return normalize(pkg.asset);}
function exportBytes(format,encoded){requireThat(['png','gif'].includes(format)&&typeof encoded==='string'&&encoded.length<=12*1024*1024&&/^[A-Za-z0-9+/]+={0,2}$/.test(encoded));const bytes=Buffer.from(encoded,'base64');requireThat(format==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes.subarray(0,6).toString()==='GIF89a'&&bytes.at(-1)===59);return bytes;}
// Only normalized primitive geometry is serialized. Text is escaped, never interpreted as markup.
const xml=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
function svg(asset){const a=normalize(asset),layers=a.elements.map(e=>{const style='fill="'+e.fill+'" stroke="'+e.stroke+'" stroke-width="'+e.strokeWidth+'" opacity="'+e.opacity+'" stroke-linejoin="round" stroke-linecap="round" transform="translate('+e.x+' '+e.y+') rotate('+e.rotation+' '+e.w/2+' '+e.h/2+')"';if(e.kind==='rect')return '<rect '+style+' width="'+e.w+'" height="'+e.h+'" rx="'+Math.min(e.radius,e.w/2,e.h/2)+'"/>';if(e.kind==='ellipse')return '<ellipse '+style+' cx="'+e.w/2+'" cy="'+e.h/2+'" rx="'+e.w/2+'" ry="'+e.h/2+'"/>';if(e.kind==='line')return '<line '+style+' x1="0" y1="0" x2="'+e.w+'" y2="'+e.h+'"/>';if(e.kind==='polygon')return '<polygon '+style+' points="'+e.points.map(p=>p[0]*e.w+','+p[1]*e.h).join(' ')+'"/>';return '<text '+style+' x="'+e.w/2+'" y="'+e.h/2+'" dominant-baseline="central" text-anchor="middle" font-family="sans-serif" font-weight="600" font-size="'+e.fontSize+'">'+xml(e.text)+'</text>';}).join('');return '<svg xmlns="http://www.w3.org/2000/svg" width="'+a.width+'" height="'+a.height+'" viewBox="0 0 '+a.width+' '+a.height+'"><title>'+xml(a.title)+'</title>'+(a.background==='transparent'?'':'<rect width="100%" height="100%" fill="'+a.background+'"/>')+layers+'</svg>';}
module.exports={normalize,parse,blank,prompt,find,create,save,exportBytes,svg,decodePackage};
