'use strict';
const product=require('./product.cjs'),catalog=require('../renderer/design-catalog.js');
const {id}=require('./security.cjs');
const INSTRUCTION='Quando o usuário solicitar um diagrama, fluxograma, desenho técnico, MER ou UML, apresente uma explicação breve e gere um bloco ```jubart-diagram com JSON declarativo, encerrado por três crases (sem HTML, SVG bruto, JavaScript ou comandos). O Jubart Code desenha e permite editar/exportar o resultado. Esquema: {"version":1,"type":"flow","title":"Fluxo de exemplo","nodes":[{"id":"inicio","title":"Início","shape":"start","fields":[]},{"id":"etapa","title":"Processar","shape":"rectangle","fields":[]}],"edges":[{"from":"inicio","to":"etapa","label":"","kind":"arrow"}]}. Tipos disponíveis: '+catalog.diagramTypes.join(', ')+'. Formas válidas: '+catalog.shapes.join(', ')+'. Até 22 nós, 40 relações, até 4 diagramas por resposta. Use IDs únicos e referências existentes; para fluxos complexos use posições inteiras {x,y} dentro de 2200×2600. Use os dados reais disponíveis ou identifique hipóteses. Não invente evidências.';
function parse(value){
 const lines=String(value??'').split(/\r?\n/),prose=[],artifacts=[];let fence=null,invalid=0;
 for(let i=0;i<lines.length;i++){
  const line=lines[i],opening=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
  if(fence){prose.push(line);if(new RegExp('^ {0,3}'+fence.char+'{'+fence.size+',}\\s*$').test(line))fence=null;continue;}
  if(!opening){prose.push(line);continue;}
  if(opening[1]==='```'&&opening[2].trim()==='jubart-diagram'){
   const body=[];while(++i<lines.length&&!/^ {0,3}```[ \t]*$/.test(lines[i]))body.push(lines[i]);
   if(i===lines.length){invalid++;break;}
   try{const payload=body.join('\n');if(artifacts.length>=4||Buffer.byteLength(payload)>42000)throw Error('Limite de diagramas.');const raw=JSON.parse(payload);if(!catalog.isDiagram(raw?.type))throw Error('Tipo inválido.');artifacts.push(product.validateArtifact(raw,raw.type));}catch{invalid++;}
   continue;
  }
  prose.push(line);fence={char:opening[1][0],size:opening[1].length};
 }
 return {text:prose.join('\n').trim(),artifacts,invalid};
}
function packageFor(artifact){return product.decodeDesignFile(product.validateArtifact(artifact,artifact.type));}
function find(store,threadId,messageId,diagramId){
 const thread=store.thread(threadId),message=thread.messages.find(m=>m.id===messageId&&m.role==='assistant'&&!m.pending),diagram=message?.diagrams?.find(d=>d.id===diagramId);
 if(!diagram||!catalog.isDiagram(diagram.artifact?.type))throw Error('Diagrama não encontrado.');
 return {thread,message,diagram,artifact:product.validateArtifact(diagram.artifact,diagram.artifact.type)};
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
// Export only from validated data: no markup or URLs supplied by a model.
function svg(raw){
 const a=product.validateArtifact(raw,raw.type),positions=new Map(),nodes=a.nodes,cols=Math.min(3,nodes.length),sequence=a.type==='sequence';
 const w=sequence?Math.max(440,nodes.length*180):Math.max(360,...nodes.map((n,i)=>(n.position?.x??20+(i%cols)*250)+240));
 const h=sequence?Math.max(200,110+a.edges.length*48):Math.max(150,...nodes.map((n,i)=>(n.position?.y??24+Math.floor(i/cols)*240)+Math.max(88,45+n.fields.length*16)+30)),titleHeight=42;
 const elements=[],rect=(x,y,width,height,rx=8)=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" rx="'+rx+'" fill="#e7f4f7" stroke="#397a88" stroke-width="1.5"/>';
 const label=(x,y,value,size=13,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" fill="#18343d">'+esc(value)+'</text>';
 for(const [i,n] of nodes.entries()){
  const x=sequence?Math.floor((i+.5)*w/nodes.length)-65:n.position?.x??20+(i%cols)*250,y=sequence?10:n.position?.y??24+Math.floor(i/cols)*240,width=sequence?130:206,height=sequence?44:Math.max(68,45+n.fields.length*16);
  positions.set(n.id,{x,y,w:width,h:height});
 }
 for(const [i,e] of a.edges.entries()){
  const f=positions.get(e.from),t=positions.get(e.to),fx=f.x+f.w/2,tx=t.x+t.w/2,fy=sequence?86+i*48:f.y+f.h,ty=sequence?fy:t.y;
  const d=e.from===e.to?'M'+fx+' '+fy+' c45 -35 70 40 0 24':sequence?'M'+fx+' '+fy+' H'+tx:'M'+fx+' '+fy+' V'+((fy+ty)/2)+' H'+tx+' V'+ty;
  elements.push('<path d="'+d+'" fill="none" stroke="#397a88" stroke-width="1.5" '+(e.kind==='line'?'':'marker-end="url(#arrow)" ')+(e.kind==='dashed'?'stroke-dasharray="5 4"':'')+'/>',label((fx+tx)/2,sequence?fy-8:(fy+ty)/2-8,e.label,11));
 }
 for(const n of nodes){
  const {x,y,w:width,h:height}=positions.get(n.id),cx=x+width/2,cy=y+height/2;
  if(sequence){elements.push('<line x1="'+cx+'" y1="'+(y+height)+'" x2="'+cx+'" y2="'+h+'" stroke="#6898a6" stroke-dasharray="5 5"/>');}
  if(n.shape==='decision')elements.push('<polygon points="'+cx+','+y+' '+(x+width)+','+cy+' '+cx+','+(y+height)+' '+x+','+cy+'" fill="#e7f4f7" stroke="#397a88"/>');
  else if(['ellipse','usecase','start','end'].includes(n.shape))elements.push('<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+width/2+'" ry="'+height/2+'" fill="#e7f4f7" stroke="#397a88"/>');
  else elements.push(rect(x,y,width,height));
  elements.push(label(cx,n.fields.length?y+22:cy+5,n.title.slice(0,29),13));
  n.fields.forEach((f,i)=>elements.push(label(x+10,y+40+i*16,f.slice(0,32),11,'start')));
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+(h+titleHeight)+'" viewBox="0 0 '+w+' '+(h+titleHeight)+'" font-family="system-ui,sans-serif"><title>'+esc(a.title)+'</title><defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10Z" fill="#397a88"/></marker></defs><rect width="100%" height="100%" fill="#ffffff"/>'+label(w/2,26,a.title,17)+'<g transform="translate(0 '+titleHeight+')">'+elements.join('')+'</g></svg>';
}
function result(value){const p=parse(value);return {text:p.text,diagrams:p.artifacts.map(artifact=>({id:id(),artifact})),invalid:p.invalid};}
module.exports={INSTRUCTION,parse,result,find,packageFor,svg};
