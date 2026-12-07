'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),{EventEmitter}=require('node:events');
const {StudioMcp}=require('../src/core/studio-mcp.cjs'),mcp=require('../src/core/mcp.cjs'),api=require('../src/core/api-lab.cjs'),{SSHWorkspace}=require('../src/core/ssh-workspace.cjs');
test('MCP local authentication, discovery and scoped resource; no tokens in public state',async()=>{
 const p={id:'p',name:'Fixture'},store={project:id=>{assert.equal(id,'p');return p;},data:{runs:[{projectId:'p',state:'running'},{projectId:'other',state:'running'}],threads:[{projectId:'p',messages:[{text:'Private'}]}],testRuns:[]}},s=new StudioMcp({store});
 const result=await s.start({projectId:'p',name:'Fixture MCP'});
 try{
  assert.equal(s.public().token,undefined);
  const bad=await fetch(result.url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(bad.status,401);
  const catalog=await mcp.discover({url:result.url},result.token);assert.equal(catalog.tools[0].name,'studio_project_summary');
  const resource=await mcp.readResource({url:result.url},result.token,catalog.resources[0].uri);assert.match(resource.text,/running/);assert.doesNotMatch(resource.text,/Private/);
  await mcp.withClient({url:result.url},result.token,async c=>{const r=await c.request('tools/call',{name:'studio_project_summary',arguments:{}});assert.equal(JSON.parse(r.content[0].text).agents.running,1);await assert.rejects(c.request('tools/call',{name:'shell',arguments:{}}));});
  const origin=await fetch(result.url,{method:'POST',headers:{Origin:'https://example.test',Authorization:'Bearer '+result.token,'Content-Type':'application/json'},body:'{}'});assert.equal(origin.status,403);
 }finally{s.stop();}
 assert.equal(s.public(),null);
});
test('API lab manual HTTP verbs, JSON response, status and no redirects',async()=>{
 let hits=0;const server=http.createServer((req,res)=>{hits++;if(req.url==='/redirect'){res.writeHead(302,{Location:'/target'});return res.end();}let body='';req.on('data',c=>body+=c);req.on('end',()=>{res.writeHead(201,{'Content-Type':'application/json'});res.end(JSON.stringify({method:req.method,body}));});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 try{const x=await api.request({url,method:'POST',headers:[['Content-Type','application/json']],body:'{"ok":true}'});assert.equal(x.status,201);assert.equal(JSON.parse(x.body).body,'{"ok":true}');const r=await api.request({url:url+'/redirect',method:'GET'});assert.equal(r.status,302);assert.equal(hits,2);assert.throws(()=>api.normalize({url:'file:///tmp/a',method:'GET'}));assert.throws(()=>api.normalize({url,method:'GET',headers:[['Host','other']]}));}finally{server.close();server.closeAllConnections();}
});
test('remote task uses reviewed declared build on registered target, checks revision and real receipt',async()=>{
 const profile={id:'ssh',host:'fixture.test',user:'dev',port:22},p={sshId:'ssh',sshHost:profile.host,sshUser:profile.user,sshPort:22,directory:'/workspace/demo'},calls=[];
 const workspace=new SSHWorkspace({store:{data:{sshProfiles:[profile]},getSecret:()=>''}});
 let hash='one';workspace.inspect=async(_p,file)=>({exists:file==='package.json',text:'{"scripts":{"build":"fixture-build"}}',hash});
 workspace.connect=async()=>({exec(command,cb){calls.push(command);const stream=new EventEmitter();stream.stderr=new EventEmitter();stream.close=()=>{};cb(null,stream);setImmediate(()=>{stream.emit('data','built');stream.emit('close',0);});}});
 const plan=await workspace.projectTaskPlan(p,'build');hash='two';await assert.rejects(workspace.runProjectTask(p,'build',plan),/mudou/);assert.equal(calls.length,0);const r=await workspace.runProjectTask(p,'build',await workspace.projectTaskPlan(p,'build'));assert.equal(r.state,'complete');assert.equal(r.exitCode,0);assert.equal(r.output,'built');assert.deepEqual(calls,["cd -- '/workspace/demo' && npm --ignore-scripts run build"]);
});

test('API environments resolve parameters and protected credentials without persisting secret plaintext',async()=>{
 const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{Store}=require('../src/core/store.cjs');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-api-env-'));
 try{const store=new Store(dir);await store.load();
  const env=await api.saveEnvironment(store,{name:'Desenvolvimento',variables:[{name:'BASE_URL',value:'http://127.0.0.1:3000',secret:false},{name:'TOKEN',value:'fixture-secret-987',secret:true},{name:'SEARCH',value:'João & Maria',secret:false}]});
  assert.equal(env.variables.find(x=>x.name==='TOKEN').value,undefined);assert.equal(env.variables.find(x=>x.name==='TOKEN').hasValue,true);assert.doesNotMatch(await fs.readFile(store.file,'utf8'),/fixture-secret-987/);assert.doesNotMatch(JSON.stringify(store.public()),/fixture-secret-987/);
  const variables=api.variablesFor(store,env.id),spec=api.normalize({method:'POST',url:'{{BASE_URL}}/orders?existing=1',params:[{name:'q',value:'{{SEARCH}}'},{name:'tag',value:'a'},{name:'tag',value:'b'},{name:'disabled',value:'x',enabled:false}],headers:[['Authorization','Bearer {{TOKEN}}']],bodyType:'json',body:'{"name":"{{SEARCH}}"}'},{variables});
  assert.equal(new URL(spec.url).searchParams.get('q'),'João & Maria');assert.deepEqual(new URL(spec.url).searchParams.getAll('tag'),['a','b']);assert.equal(new URL(spec.url).searchParams.has('disabled'),false);assert.equal(spec.headers.get('authorization'),'Bearer fixture-secret-987');assert.equal(spec.headers.get('content-type'),'application/json');assert.equal(JSON.parse(spec.body).name,'João & Maria');
  assert.throws(()=>api.normalize({method:'GET',url:'{{BASE_URL}}/x?token={{TOKEN}}'},{variables}),/protegidas/);
  assert.throws(()=>api.normalize({method:'GET',url:'{{MISSING}}'},{variables}),/não definida/);
  assert.throws(()=>api.normalize({method:'POST',url:'{{BASE_URL}}',bodyType:'json',body:'{'},{variables}),/JSON inválido/);
  await api.saveEnvironment(store,{id:env.id,name:'Dev',variables:[{name:'TOKEN',value:'',secret:true}]});assert.equal(api.variablesFor(store,env.id).get('TOKEN').value,'fixture-secret-987');
  await api.removeEnvironment(store,env.id);assert.equal(store.getSecret('api-lab:'+env.id+':TOKEN'),'');
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('API multipart sends selected file and text with generated boundary; urlencoded and GET behave correctly',async()=>{
 const fixture=Buffer.from('fixture file bytes'),fields=[{name:'name',type:'text',value:'João'},{name:'attachment',type:'file',fileId:'fixture'},{name:'ignored',value:'private',enabled:false}];
 const opts={fileInfo:key=>key==='fixture'?{size:fixture.length}:null,loadFile:async key=>{assert.equal(key,'fixture');return {name:'test.txt',bytes:fixture,mime:'text/plain'};},fetcher:async(_url,init)=>{const req=new Request('http://127.0.0.1/test',init);assert.match(req.headers.get('content-type'),/^multipart\/form-data; boundary=/);const form=await req.formData();assert.equal(form.get('name'),'João');assert.equal(form.get('attachment').name,'test.txt');assert.equal(await form.get('attachment').text(),'fixture file bytes');assert.equal(form.has('ignored'),false);assert.equal(init.redirect,'manual');return new Response('{"ok":true}',{status:201,headers:{'Content-Type':'application/json'}});}};
 const r=await api.request({method:'POST',url:'http://127.0.0.1/test',bodyType:'multipart',headers:[['Content-Type','multipart/form-data']],form:fields},opts);assert.equal(r.status,201);
 const form=api.normalize({method:'POST',url:'http://127.0.0.1/',bodyType:'urlencoded',form:[{name:'name',value:'a b & c'}]});assert.equal(form.body,'name=a+b+%26+c');
 const get=api.normalize({method:'GET',url:'http://127.0.0.1/',bodyType:'multipart',form:fields});assert.equal(get.body,undefined);assert.deepEqual(get.form,[]);
 assert.throws(()=>api.normalize({method:'POST',url:'http://127.0.0.1/',bodyType:'multipart',form:fields}),/Selecione novamente/);
});
