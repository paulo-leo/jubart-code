'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash,randomUUID}=require('node:crypto');
const {SqlConsole,sqlCapabilities,NAMES}=require('../src/core/plugins/jubart/connect/sql-console');
const {McpClient,resourceOptions,actionVariants}=require('../src/core/plugins/jubart/connect/mcp');
const hash=s=>createHash('sha256').update(s).digest('hex');
const connection={id:'a'.repeat(24),name:'Fixture',engine:'postgres',database:'demo',user:'reader'};
const revision='b'.repeat(64),queryId='sql-'+'c'.repeat(32),input={connectionId:connection.id,revision,sql:'SELECT 1 AS item, NULL AS item;',batch:false};
const field={connectionId:{type:'string',pattern:'^[a-f0-9]{24}$'},revision:{type:'string',pattern:'^[a-f0-9]{64}$'},sql:{type:'string',minLength:1,maxLength:65536},batch:{type:'boolean'}};
const tool=(name,properties,required=Object.keys(properties))=>({name,inputSchema:{type:'object',properties,required,additionalProperties:false}});
const sqlTools=[tool(NAMES[0],field),tool(NAMES[1],{...field,requestId:{type:'string',format:'uuid'}}),tool(NAMES[2],{queryId:{type:'string',pattern:'^sql-[a-f0-9]{32}$'}})];
const listing={connections:[connection],revision,sql:{allowed:true,readOnly:true}};
function store(){let state={};return {get:(key,fallback)=>state[key]||fallback,update:async(key,v)=>{state[key]=structuredClone(v);},snapshot:()=>JSON.stringify(state)};}
function fixture({allowed=true,failFirst=false,remoteState='success',badPlan=false}={}){
 const calls=[];let sent=null;
 const client={url:'http://localhost:9090/mcp',token:'fixture-protected-token',connect:async()=>allowed?sqlTools:[],read:async()=>({...listing,sql:{allowed,readOnly:true}}),call:async(name,args)=>{
  calls.push({name,args:structuredClone(args)});
  if(name===NAMES[0]){
   if(!/^SELECT /i.test(args.sql))throw Error('Política SQL somente leitura: recusado (fixture).');
   return {action:'database.sql.execute',executes:false,readOnly:true,connection,revision,batch:args.batch,sqlHash:badPlan?'invalid':hash(args.sql),impact:'Consulta simulada'};
  }
  if(name===NAMES[1]){
   if(sent)assert.deepEqual(args,sent,'retry idempotente');
   else{sent=args;if(failFirst)throw Error('Timeout após envio');}
  }
  const data={requestId:sent.requestId,queryId,state:remoteState,readOnly:true,connection,connectionRevision:revision,sqlHash:hash(sent.sql),batch:sent.batch,resultAvailable:remoteState==='success',resultExpiresAt:new Date(Date.now()+60000).toISOString()};
  if(remoteState==='success')data.result={columns:['item','item'],rows:[[1,null]],returnedRows:1,affectedRows:0,truncated:true};
  return data;
 }};
 return {client,calls};
}
test('SQL indisponível sem anúncio e permissão: listagem não concede consultas',async()=>{
 const f=fixture({allowed:false}),c=new SqlConsole();
 assert.equal(sqlCapabilities([],listing),false);
 await assert.rejects(c.plan('p',f.client,input),/database.sql.execute/);
 assert.equal(f.calls.length,0);assert.equal(c.public('p').plan,null);
});
test('prévia vinculada à conexão/revisão/SQL, confirmação separada e grade posicional preservada',async()=>{
 const f=fixture(),storage=store(),c=new SqlConsole({storage});
 await assert.rejects(c.execute('p',f.client,'invented'),/Prévia inválida/);
 await assert.rejects(c.plan('p',f.client,{...input,revision:'d'.repeat(64)}),/revisão mudou/);
 await assert.rejects(c.plan('p',f.client,{...input,sql:'UPDATE fixture SET x=1'}),/somente leitura/);
 assert.equal(f.calls.filter(x=>x.name===NAMES[1]).length,0);
 await c.plan('p',f.client,input);const p=c.public('p').plan;
 await c.execute('p',f.client,p.id);const r=c.public('p').receipt;
 assert.equal(r.state,'success');assert.deepEqual(r.envelope.result.columns,['item','item']);assert.deepEqual(r.envelope.result.rows,[[1,null]]);
 assert.equal(r.envelope.result.truncated,true);assert.equal(f.calls.filter(x=>x.name===NAMES[1]).length,1);
 await assert.rejects(c.execute('p',f.client,p.id),/Prévia inválida/);
 assert.ok(!storage.snapshot().includes(input.sql));assert.ok(!storage.snapshot().includes('columns'));assert.ok(!storage.snapshot().includes(f.client.token));
 await c.recover('p',f.client);assert.equal(f.calls.at(-1).name,NAMES[2]);await c.forget('p');
});
test('timeout conserva UUID e hash; após reinício recupera com texto original, sem nova intenção',async()=>{
 const f=fixture({failFirst:true}),storage=store(),c=new SqlConsole({storage});await c.plan('p',f.client,input);await c.execute('p',f.client,c.public('p').plan.id);
 const r=c.public('p').receipt;assert.equal(r.state,'unknown');assert.equal(r.queryId,undefined);
 await assert.rejects(c.plan('p',f.client,input),/resultado incerto/);
 const restored=new SqlConsole({storage});await assert.rejects(restored.recover('p',f.client,{sql:'SELECT 2'}),/original/);
 await assert.rejects(restored.recover('p',{...f.client,token:'another-token'},{sql:input.sql}),/chave/);
 await restored.recover('p',f.client,{sql:input.sql});assert.equal(restored.public('p').receipt.requestId,r.requestId);
 const execs=f.calls.filter(x=>x.name===NAMES[1]);assert.equal(execs.length,2);assert.deepEqual(execs[0].args,execs[1].args);await restored.forget('p');
});
test('estado unknown com queryId consulta recibo e não reenvia; prévia incompatível não é aceita',async()=>{
 const f=fixture({remoteState:'unknown'}),c=new SqlConsole();await c.plan('p',f.client,input);await c.execute('p',f.client,c.public('p').plan.id);assert.equal(c.public('p').receipt.state,'unknown');
 await c.recover('p',f.client);assert.equal(f.calls.at(-1).name,NAMES[2]);assert.equal(f.calls.filter(x=>x.name===NAMES[1]).length,1);
 const bad=fixture({badPlan:true});await assert.rejects(c.plan('other',bad.client,input),/prévia SQL correspondente/);await c.forget('p');
});
test('descoberta MCP: aliases de leitura, backup autorizado e envelope SQL isError preservado; sem SQL genérico',async()=>{
 const tools=[...sqlTools,tool('jubart_database_connections',{engine:{type:'string',enum:['all','postgres','mariadb']}},[]),tool('jubart_backup_read',{engine:{type:'string'}},[]),tool('jubart_backup_run',{engine:{type:'string'},revision:{type:'string'},requestId:{type:'string',format:'uuid'}}),tool('jubart_php_runtime',{},[]),tool('jubart_images_read',{},[]),{name:'infra_plan',inputSchema:{properties:{operation:{oneOf:[{properties:{action:{const:'database.sql.execute'}}},{properties:{action:{const:'backup.run'}}}]}}},destructive:false}];
 const calls=[];const fetch=async(url,opt)=>{const m=JSON.parse(opt.body);if(m.method==='notifications/initialized')return new Response(null,{status:202});let result;if(m.method==='initialize')result={protocolVersion:'2025-03-26',capabilities:{tools:{}}};else if(m.method==='tools/list')result={tools};else{calls.push(m.params);const n=m.params.name;const value=n===NAMES[2]?{queryId,state:'unknown'}:n==='jubart_database_connections'?listing:{observed:true};result={isError:n===NAMES[2],content:[{type:'text',text:JSON.stringify(value)}]};}return new Response(JSON.stringify({jsonrpc:'2.0',id:m.id,result}),{headers:{'content-type':'application/json'}});};
 const c=new McpClient('http://localhost:9090/mcp','mock-token',fetch);const announced=await c.connect();
 assert.deepEqual(resourceOptions(announced),['database-connections','backups','php-runtime','images']);assert.deepEqual(actionVariants(announced).map(v=>v.name),['backup.run']);
 assert.deepEqual((await c.read('database-connections')).connections,[connection]);
 await c.read('php-runtime');await c.read('images');await c.read('backups',{engine:'postgres'});
 const rid=randomUUID();await c.execute({action:'backup.run',engine:'postgres',revision},rid);assert.equal(calls.at(-1).name,'jubart_backup_run');assert.deepEqual(calls.at(-1).arguments,{engine:'postgres',revision,requestId:rid});
 assert.equal((await c.call(NAMES[2],{queryId})).state,'unknown');
 await assert.rejects(c.call('jubart_database_connections',{password:'fixture'}),/Campo não anunciado/);
 await assert.rejects(c.plan({action:'database.sql.execute'}),/área SQL dedicada/);
});

test('resultado expira na memória, revogação não exibe tabela anterior nem gera outro UUID',async()=>{
 const f=fixture(),original=f.client.call;f.client.call=async(name,args)=>{const result=await original(name,args);if(name===NAMES[1])result.resultExpiresAt=new Date(Date.now()+1).toISOString();return result;};
 const c=new SqlConsole();await c.plan('p',f.client,input);await c.execute('p',f.client,c.public('p').plan.id);const id=c.public('p').receipt.requestId;
 await new Promise(resolve=>setTimeout(resolve,15));assert.equal(c.public('p').receipt.envelope.result,undefined);assert.equal(c.public('p').receipt.envelope.resultAvailable,false);
 f.client.call=async()=>{throw Error('HTTP 403: Permissão negada pela chave MCP.');};await c.recover('p',f.client);assert.equal(c.public('p').receipt.state,'unknown');assert.equal(c.public('p').receipt.envelope,null);assert.equal(c.public('p').receipt.requestId,id);await c.forget('p');
});

test('abas independentes mantêm suas próprias prévias, tabelas e recibos por perfil',async()=>{
 const {tabKey}=require('../src/core/plugins/jubart/connect/sql-console'),storage=store(),updates=[];
 const c=new SqlConsole({storage,onUpdate:()=>updates.push(c.workspace('p'))}),a=tabKey('p'),b=tabKey('p','q-second');
 const f1=fixture(),f2=fixture(),input2={...input,sql:'SELECT 2 AS second'};
 await c.plan(a,f1.client,input);await c.plan(b,f2.client,input2);
 const plans=c.workspace('p').tabs;assert.notEqual(plans.default.plan.id,plans['q-second'].plan.id);
 await assert.rejects(c.execute(b,f2.client,plans.default.plan.id),/Prévia inválida/);
 await c.execute(a,f1.client,plans.default.plan.id);await c.execute(b,f2.client,plans['q-second'].plan.id);
 const tabs=c.workspace('p').tabs;assert.equal(tabs.default.receipt.state,'success');assert.equal(tabs['q-second'].receipt.state,'success');assert.notEqual(tabs.default.receipt.requestId,tabs['q-second'].receipt.requestId);assert.notEqual(tabs.default.receipt.sqlHash,tabs['q-second'].receipt.sqlHash);
 assert.ok(updates.some(w=>w.tabs.default?.phase==='validating'));assert.ok(updates.some(w=>w.tabs['q-second']?.phase==='executing'));
 assert.ok(!storage.snapshot().includes(input.sql));assert.ok(!storage.snapshot().includes(input2.sql));const restored=new SqlConsole({storage});assert.equal(restored.workspace('p').tabs['q-second'].receipt.requestId,tabs['q-second'].receipt.requestId);
 await c.closeTab(a);assert.equal(c.workspace('p').tabs.default,undefined);assert.ok(c.workspace('p').tabs['q-second'].receipt);await c.forgetProfile('p');
});
test('consulta incerta de uma aba bloqueia outra intenção e impede fechar ou apagar o perfil',async()=>{
 const {tabKey}=require('../src/core/plugins/jubart/connect/sql-console'),f=fixture({failFirst:true}),c=new SqlConsole(),a=tabKey('p','q-first'),b=tabKey('p','q-second');
 await c.plan(a,f.client,input);await c.execute(a,f.client,c.public(a).plan.id);assert.equal(c.workspace('p').pendingTab,'q-first');
 await assert.rejects(c.plan(b,f.client,input),/resultado incerto/);
 await assert.rejects(c.closeTab(a),/pendente/);await assert.rejects(c.forgetProfile('p'),/recibo SQL/);
 await c.recover(a,f.client);assert.equal(c.workspace('p').pendingTab,null);await c.closeTab(a);assert.deepEqual(c.workspace('p').tabs,{});
});
