'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),billing=require('../src/core/ai-billing.cjs'),providers=require('../src/core/providers.cjs');
const a={id:'a',name:'A',kind:'openai',model:'a-model',url:'https://api.openai.com/v1'},b={id:'b',name:'B',kind:'anthropic',model:'b-model',url:'https://api.anthropic.com/v1'};
function fixture(config={}){return {data:{providers:[a,b],settings:{aiBilling:{...billing.initial(),...config}},aiUsage:[]},getSecret:()=>'',save:async()=>{}};}
test('receipts report actual tokens separately from estimates, rules cap next requests and protect plan',async()=>{
 const s=fixture({rules:{a:{tokens:10,inputPrice:1,outputPrice:2}}});let calls=0;
 await billing.invoke(s,async(_p,_key,_m,o)=>{calls++;o.onUsage({prompt_tokens:7,completion_tokens:4,total_tokens:11});return 'ok';},a,[],{});
 assert.equal(billing.status(s.data,'a').tokens,11);assert.equal(billing.status(s.data,'a').blocked,true);assert.equal(billing.publicState(s.data).totals.estimatedUsd,15/1e6);
 await assert.rejects(billing.invoke(s,async()=>{calls++;return 'never';},a,[],{}),/limite/i);assert.equal(calls,1);assert.equal(billing.publicState(s.data).totals.requests,1);
 const plan=billing.plan(s.data,{rules:{a:{tokens:15}},assignments:{design:'b'}});assert.equal(plan.next.rules.a.inputPrice,1);assert.equal(plan.next.assignments.design,'b');assert.equal(s.data.settings.aiBilling.rules.a.tokens,10);
 assert.throws(()=>billing.plan(s.data,{mcpExternal:true}));assert.throws(()=>billing.plan(s.data,{assignments:{design:'missing'}}));
});
test('fallback is opt-in, handles quota before text, and never replays partial responses',async()=>{
 const s=fixture({action:'fallback',fallbacks:['b']}),seen=[],switched=[];
 const runner=async(p,_k,_m,o)=>{seen.push(p.id);if(p.id==='a')throw billing.providerError(429,{code:'insufficient_quota'});o.onUsage({input_tokens:3,output_tokens:2});return 'fallback';};
 assert.equal(await billing.invoke(s,runner,a,[],{}, {},p=>switched.push(p.id)),'fallback');assert.deepEqual(seen,['a','b']);assert.deepEqual(switched,['b']);assert.equal(billing.status(s.data,'a').state,'quota');
 const other=fixture({action:'fallback',fallbacks:['b']});await assert.rejects(billing.invoke(other,async(p,_k,_m,o)=>{assert.equal(p.id,'a');o.onText('partial');throw billing.providerError(402,{});},a,[],{}),/limite/i);assert.equal(other.data.aiUsage.length,1);
});
test('API response exposes reported usage and structured quota/rate status',async()=>{
 const usage=[];const response=new Response('data: '+JSON.stringify({choices:[{delta:{content:'ok'}}]})+'\n\ndata: '+JSON.stringify({choices:[],usage:{prompt_tokens:5,completion_tokens:2,total_tokens:7}})+'\n\n',{headers:{'content-type':'text/event-stream'}});
 assert.equal(await providers.apiChat(a,'',[],{fetcher:async()=>response,onUsage:x=>usage.push(x)}),'ok');assert.equal(usage[0].total_tokens,7);
 await assert.rejects(providers.apiChat(a,'',[],{fetcher:async()=>new Response(JSON.stringify({error:{code:'credit_balance_exhausted'}}),{status:429})}),e=>e.billingKind==='quota');
 await assert.rejects(providers.apiChat(a,'',[],{fetcher:async()=>new Response('{}',{status:429,headers:{'retry-after':'60'}})}),e=>e.billingKind==='rate'&&!!e.retryAt);
});
