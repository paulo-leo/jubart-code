'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),visual=require('../src/core/visual-assets.cjs'),graphic=require('../src/renderer/visual-graphic.js'),{Store}=require('../src/core/store.cjs'),{Engine}=require('../src/core/engine.cjs'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const example=()=>({...visual.blank({type:'animation',title:'Baleia',width:256,height:256}),elements:[{kind:'ellipse',name:'Baleia azul',x:31,y:42,w:120,h:80,fill:'#2288bb',motion:'float'}]});
const fence=String.fromCharCode(96).repeat(3);
test('canvas declarativo normaliza camadas e recusa campos livres, segredos, URLs e dimensões excessivas',()=>{
 const a=visual.normalize(example());assert.equal(a.elements[0].opacity,1);assert.equal(a.elements[0].motion,'float');
 assert.deepEqual(visual.parse(fence+'jubart-graphic\n'+JSON.stringify(a)+'\n'+fence),a);
 for(const bad of [{...a,width:9999},{...a,elements:[{...a.elements[0],url:'https://example.test'}]},{...a,background:'url(foo)'},{...a,elements:[{...a.elements[0],motion:'javascript'}]},{...a,title:'password: confidential'}])assert.throws(()=>visual.normalize(bad));
 assert.throws(()=>visual.parse('{}'));assert.throws(()=>visual.parse(fence+'jubart-graphic\n{}\n'+fence));
});
test('revisões gráficas são persistentes e idempotentes por runId',()=>{
 const store={data:{visualAssets:[]}},entry=visual.create(store,'p',{type:'animation',title:'Baleia',width:256,height:256});
 const v=visual.save(entry,example(),'ai','run-1');assert.equal(visual.save(entry,example(),'ai','run-1').id,v.id);assert.equal(entry.revisions.length,2);assert.equal(visual.find(store,'p',entry.id),entry);assert.throws(()=>visual.find(store,'other',entry.id));
});
test('GIF89a possui paleta, repetição, dois quadros, transparência e fim; exportação valida assinatura',()=>{
 const frames=[Uint8Array.from([255,0,0,255,0,0,0,0]),Uint8Array.from([0,255,0,255,0,0,0,0])],gif=graphic.encodeGif(2,1,frames,12);
 assert.equal(Buffer.from(gif.slice(0,6)).toString(),'GIF89a');assert.equal(gif.at(-1),59);assert.ok(Buffer.from(gif).includes(Buffer.from('NETSCAPE2.0')));assert.deepEqual(visual.exportBytes('gif',Buffer.from(gif).toString('base64')),Buffer.from(gif));assert.throws(()=>visual.exportBytes('png',Buffer.from(gif).toString('base64')));
 // Parse data subblocks and independently verify each 9-bit LZW code (literal-only stream).
 let i=13+768+19;for(const expected of [224,28]){assert.deepEqual([...gif.slice(i,i+4)],[33,249,4,9]);i+=8;assert.equal(gif[i],44);i+=10;assert.equal(gif[i++],8);const data=[];while(gif[i]){const n=gif[i++];data.push(...gif.slice(i,i+n));i+=n;}i++;let bits=0,value=0;const codes=[];for(const b of data){value|=b<<bits;bits+=8;if(bits>=9){codes.push(value&511);value>>>=9;bits-=9;}}assert.deepEqual(codes,[256,expected,0,257]);}assert.equal(gif[i],59);
});
test('geração visual usa provedor configurado sem contexto de arquivos ou preparação de ações',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'graphic-test-'));try{const s=new Store(dir);await s.load();s.data.projects.push({id:'p',name:'Projeto',directory:dir});s.data.providers.push({id:'api',name:'Modelo fixture',kind:'openai'});s.data.threads.push({id:'t',projectId:'p',title:'Arte',messages:[],context:[{kind:'file',path:'nao-existe.js'}]});let messages;
 const answer=fence+'jubart-graphic\n'+JSON.stringify(example())+'\n'+fence;
 const engine=new Engine({store:s,run:async(_p,_key,m)=>{messages=m;return answer;}});
 const {runId}=await engine.send({threadId:'t',prompt:visual.prompt(visual.normalize(example()),'Logo e animação'),pipeline:[{role:'design',providerId:'api'}],visualOnly:true});
 for(let n=0;n<100&&s.data.runs[0].state!=='complete';n++)await new Promise(r=>setTimeout(r,20));
 const m=s.thread('t').messages.at(-1);assert.equal(s.data.runs[0].id,runId);assert.equal(s.data.runs[0].state,'complete');assert.deepEqual(m.actions,[]);assert.deepEqual(m.proposals,[]);assert.equal(visual.parse(m.text).type,'animation');assert.doesNotMatch(JSON.stringify(messages),/nao-existe.js|Metadados reais do projeto/);await s.save(false);engine.dispose();
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('SVG exporta apenas geometria validada e escapa texto',()=>{
 const a={...example(),type:'logo',title:'<Marca>',elements:[{kind:'text',x:0,y:0,w:200,h:40,fill:'#112233',text:'<script>alert(1)</script>',fontSize:24}]};
 const svg=visual.svg(a);assert.match(svg,/&lt;script&gt;/);assert.doesNotMatch(svg,/<script>/);assert.match(svg,/viewBox="0 0 256 256"/);
});
test('JSON visual é portável e validado antes de importar',()=>{const a=visual.normalize(example()),data={format:'jubart-graphic',version:1,asset:a};assert.deepEqual(visual.decodePackage(JSON.stringify(data)),a);assert.throws(()=>visual.decodePackage(JSON.stringify({...data,version:2})));assert.throws(()=>visual.decodePackage(JSON.stringify({...data,url:'https://example.test'})));});
