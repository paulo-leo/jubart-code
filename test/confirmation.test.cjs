'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{ConfirmationBroker}=require('../src/core/confirmation.cjs');
const client=()=>({messages:[],isDestroyed:()=>false,send(channel,value){this.messages.push({channel,value});}});
test('confirmation only accepts an explicit boolean from the owner and consumes the ID once',async()=>{
 const b=new ConfirmationBroker(),a=client(),other=client(),p=b.request(a,{message:'Review',detail:'Data',label:'Confirm'}),id=a.messages[0].value.id;
 assert.equal(b.answer(other,id,true),false);assert.equal(b.answer(a,id,'true'),false);assert.equal(b.answer(a,'invented',true),false);assert.equal(b.answer(a,id,true),true);assert.equal(await p,true);assert.equal(b.answer(a,id,true),false);
});
test('cancellation, owner loss and timeout never approve pending requests',async()=>{
 const b=new ConfirmationBroker({timeout:30}),a=client(),other=client(),one=b.request(a,{message:'one'}),two=b.request(a,{message:'two'}),three=b.request(other,{message:'three'});
 b.cancelOwner(a);assert.equal(await one,false);assert.equal(await two,false);assert.equal(a.messages.filter(m=>m.channel==='jubart:confirmation-cancel').length,2);assert.equal(b.requests.size,1);
 await new Promise(r=>setTimeout(r,45));assert.equal(await three,false);assert.equal(b.requests.size,0);
 assert.equal(await b.request(null,{}),false);const dead={isDestroyed:()=>true};assert.equal(await b.request(dead,{}),false);
});
test('failed event delivery denies the operation',async()=>{
 const b=new ConfirmationBroker(),a={isDestroyed:()=>false,send(){throw Error('renderer closed');}};assert.equal(await b.request(a,{}),false);assert.equal(b.requests.size,0);
});
