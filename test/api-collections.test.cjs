'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),api=require('../src/core/api-collections.cjs');
const mock=()=>({data:{apiLabEnvironments:[{id:'private-env',name:'Dev',variables:[{name:'SECRET',value:'hidden-private-fixture'}]}]},save:async()=>{}});
const request={name:'Enviar comprovante',method:'POST',url:'{{BASE_URL}}/upload',headers:[{name:'Authorization',value:'Bearer {{TOKEN}}',enabled:true}],params:[{name:'page',value:'1',enabled:false}],bodyType:'multipart',form:[{name:'user',value:'demo',type:'text'},{name:'attachment',type:'file',value:'/private/secret.pdf',fileId:'opaque-path',file:{name:'secret.pdf',id:'ref'}}],environment:'Dev'};
test('API collection round trip preserves request template but omits environment values and file references',async()=>{
 const store=mock(),saved=await api.saveRequest(store,{collectionName:'API de teste',request});const json=api.transfer(store,saved.collectionId);
 assert.doesNotMatch(json,/hidden-private-fixture|opaque-path|secret.pdf|private-env/);assert.match(json,/\{\{TOKEN\}\}/);assert.equal(JSON.parse(json).format,'jubart-api-collection');
 const imported=await api.importPackage(store,json);assert.notEqual(imported.id,saved.collectionId);assert.notEqual(imported.requests[0].id,saved.requestId);assert.equal(imported.requests[0].form[1].type,'file');assert.equal(imported.requests[0].form[1].value,'');assert.equal(imported.requests[0].params[0].enabled,false);assert.equal(store.data.apiLabCollections.length,2);
 await api.saveRequest(store,{collectionId:saved.collectionId,requestId:saved.requestId,request:{...request,name:'Alterado'}});assert.equal(store.data.apiLabCollections[0].requests.length,1);assert.equal(store.data.apiLabCollections[0].requests[0].name,'Alterado');
 await api.removeRequest(store,imported.id,imported.requests[0].id);assert.equal(store.data.apiLabCollections.length,2);assert.equal(imported.requests.length,0);
});
test('API collection refuses literal authentication and incompatible import without storing partial data',async()=>{
 const store=mock();assert.throws(()=>api.normalizedRequest({...request,headers:[{name:'Authorization',value:'Bearer abc123'}]}),/credenciais literais/);
 assert.throws(()=>api.normalizedRequest({...request,bodyType:'json',body:'{"password":"abc"}'}),/credenciais literais/);
 assert.doesNotThrow(()=>api.normalizedRequest({...request,bodyType:'json',body:'{"password":"{{PASSWORD}}"}'}));
 for(const raw of ['{}',JSON.stringify({format:api.FORMAT,version:2,name:'Invalid',requests:[request]}),JSON.stringify({format:api.FORMAT,version:1,name:'Invalid',requests:[request,{...request,headers:[{name:'Cookie',value:'abc=xyz'}]}]})])await assert.rejects(api.importPackage(store,raw));
 assert.equal(store.data.apiLabCollections?.length||0,0);
});

test('Named collections can hold multiple requests and remain reusable when emptied',async()=>{
 const store=mock(),login=await api.createCollection(store,'Login'),users=await api.createCollection(store,'Usuários');
 for(let i=0;i<5;i++)await api.saveRequest(store,{collectionId:login.id,request:{...request,name:'Login '+i}});
 await api.saveRequest(store,{collectionId:users.id,request:{...request,name:'Listar usuários'}});
 assert.equal(login.requests.length,5);assert.equal(users.requests.length,1);
 await api.renameCollection(store,login.id,'Autenticação');assert.equal(login.name,'Autenticação');
 const first=login.requests[0];await api.saveRequest(store,{collectionId:login.id,requestId:first.id,request:{...request,name:'Login atualizado'}});assert.equal(login.requests.length,5);assert.equal(login.requests[0].id,first.id);
 for(const r of [...login.requests])await api.removeRequest(store,login.id,r.id);
 assert.equal(login.requests.length,0);assert.equal(store.data.apiLabCollections.length,2);
 const empty=await api.importPackage(store,api.transfer(store,login.id));assert.equal(empty.requests.length,0);
});
