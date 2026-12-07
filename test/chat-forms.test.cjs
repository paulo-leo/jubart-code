'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),forms=require('../src/core/chat-forms.cjs'),recovery=require('../src/core/provider-recovery.cjs'),continuity=require('../src/core/conversation-continuity.cjs');
const spec={version:1,title:'Novo documento',fields:[{id:'name',label:'Nome',type:'text',required:true},{id:'format',label:'Formato',type:'radio',required:true,options:[{value:'md',label:'Markdown'},{value:'txt',label:'Texto'}]},{id:'count',label:'Quantidade',type:'number',required:true},{id:'include',label:'Incluir resumo',type:'checkbox',required:false}]};
const fence=String.fromCharCode(96).repeat(3),block=(obj)=>fence+'jubart-form\n'+JSON.stringify(obj)+'\n'+fence;
test('declarative form parses, validates typed answers and rejects mixed execution or credential fields',()=>{
 const r=forms.result('Informe os detalhes.\n'+block(spec));assert.equal(r.text,'Informe os detalhes.');assert.equal(r.form.state,'pending');
 assert.deepEqual(forms.answers(r.form,{name:'Documento',format:'md',count:2,include:false}).map(x=>x.value),['Documento','md',2,false]);
 for(const raw of [{name:'',format:'md',count:2},{name:'a',format:'other',count:2},{name:'a',format:'md',count:'2'},{name:'a',format:'md',count:2,extra:true}])assert.throws(()=>forms.answers(r.form,raw));
 assert.equal(forms.parse(block({...spec,fields:[{id:'senha',label:'Senha',type:'text',required:true}]})).invalid,true);
 assert.equal(forms.parse(block(spec)+'\n'+fence+'jubart-files\n[]\n'+fence).invalid,true);
 assert.equal(forms.parse(block(spec)+'\n'+block(spec)).invalid,true);
 assert.equal(forms.parse(fence+'jubart-form\n{').invalid,true);
});
test('retry only temporary provider failures, not manual cancellation or billing errors',async()=>{
 let calls=0,retries=0;
 assert.equal(await recovery.invoke(async()=>{if(!calls++)throw Object.assign(Error('Tempo limite do provedor.'),{code:'ETIMEDOUT'});return 'ok';},{enabled:true,onRetry:()=>retries++}),'ok');assert.equal(calls,2);assert.equal(retries,1);
 for(const e of [Error('Resposta interrompida.'),Error('403 forbidden'),Object.assign(Error('timeout'),{billingKind:'quota'})]){calls=0;await assert.rejects(recovery.invoke(async()=>{calls++;throw e;},{enabled:true}));assert.equal(calls,1);}
 calls=0;await assert.rejects(recovery.invoke(async()=>{calls++;throw Error('timeout');},{enabled:true}));assert.equal(calls,2);
 const c=new AbortController();calls=0;await assert.rejects(recovery.invoke(async()=>{calls++;c.abort();throw Error('timeout');},{enabled:true,signal:c.signal}));assert.equal(calls,1);
});
test('status inquiry and informal affirmation retain previous editing goal',()=>{
 const t={messages:[{id:'1',role:'user',text:'Revise tudo e melhore a UI/UX'},{role:'assistant',error:true,text:'Tempo limite.'},{role:'user',text:'o que aconteceu?'},{role:'assistant',text:'A consulta falhou.'}]};
 const c=continuity.resolve(t,'então faça os ajustes');assert.equal(c.goalId,'1');assert.equal(c.active,true);assert.match(c.intent,/UI\/UX/);
});
