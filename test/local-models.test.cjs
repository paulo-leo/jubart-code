'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),p=require('../src/core/providers.cjs');
test('local runtime presets classify loopback endpoints by port, not hostname alone',()=>{
 const presets=p.PRESETS.filter(x=>x.localRuntime);assert.equal(presets.length,4);
 for(const x of presets){assert.equal(p.normalizeProvider({name:x.name,kind:'openai',url:x.url,model:'fixture'}).brand,x.brand);assert.equal(p.brandForProvider({kind:'openai',url:x.url.replace('127.0.0.1','localhost')}),x.brand);}
 assert.equal(p.brandForProvider({kind:'openai',url:'http://127.0.0.1:9999/v1'}),'custom');
});
test('local model catalog only consults fixed loopback endpoint and returns advertised model families',async()=>{
 const result=await p.probeLocal('ollama',{fetcher:async(url,opts)=>{assert.equal(url,'http://127.0.0.1:11434/v1/models');assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,undefined);return Response.json({data:[{id:'llama3.2'},{id:'deepseek-coder:6.7b'},{id:'qwen2.5-coder'},{id:'mistral'},{id:'phi-4'},{id:'gemma3'},{id:'qwen2.5-coder'}]});}});
 assert.equal(result.status,'available');assert.deepEqual(result.models.map(m=>m.family),['Meta · Llama','DeepSeek','Qwen','Mistral','Microsoft · Phi','Google · Gemma']);
 assert.equal((await p.probeLocal('lmstudio',{fetcher:async()=>new Response('',{status:401})})).status,'auth');
 assert.equal((await p.probeLocal('llamacpp',{fetcher:async()=>{throw Error('offline');}})).status,'unavailable');
 await assert.rejects(p.probeLocal('https://example.test',{fetcher:async()=>{throw Error('must not call');}}),/desconhecido/);
});
