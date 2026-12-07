'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const security=require('../src/core/security.cjs'),projectFs=require('../src/core/projects.cjs'),{Store}=require('../src/core/store.cjs'),providers=require('../src/core/providers.cjs'),mcp=require('../src/core/mcp.cjs'),{Engine}=require('../src/core/engine.cjs'),{runTask}=require('../src/core/tasks.cjs');
async function temp(fn){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-code-test-'));try{await fn(dir);}finally{await fs.rm(dir,{recursive:true,force:true});}}
const wait=()=>new Promise(r=>setTimeout(r,20));
async function until(fn){for(let i=0;i<100;i++){if(fn())return;await wait();}throw Error('Tempo excedido.');}
test('URLs, caminhos e credenciais são validados',()=>{
 assert.equal(security.endpoint('http://127.0.0.1:9090/mcp'),'http://127.0.0.1:9090/mcp');assert.equal(security.endpoint('https://example.test/v1/'),'https://example.test/v1');
 for(const url of ['http://example.test','https://user:pass@example.test','https://example.test?token=abc','file:///tmp'])assert.throws(()=>security.endpoint(url));
 for(const file of ['../x.js','.env','src/.env','node_modules/a.js','/tmp/a.js','C:\\x.js','a/../x.js'])assert.throws(()=>security.relativeFile(file));
 assert.ok(security.hasSecret('Authorization: Bearer abcdefghijklmno'));assert.ok(security.hasSecret('{"password":"fixture-secret"}'));
});
test('criação de projeto, caminhos confinados, prévia e aplicação revisada',async()=>temp(async dir=>{
 const p=await projectFs.createProject(dir,'Projeto fixture');assert.equal(p.name,'Projeto fixture');assert.ok((await projectFs.walk(p)).rows.some(x=>x.path==='README.md'));await assert.rejects(()=>projectFs.createProject(dir,'Projeto fixture'));
 await fs.writeFile(path.join(p.directory,'.env'),'PRIVATE_FIXTURE');await fs.symlink(dir,path.join(p.directory,'outside'));assert.ok(!(await projectFs.walk(p)).rows.some(x=>x.name==='.env'||x.name==='outside'));
 await assert.rejects(()=>projectFs.read(p,'.env'));await assert.rejects(()=>projectFs.inspect(p,'outside/x.js',{allowMissing:true}));
 const f=String.fromCharCode(96).repeat(3),proposal=projectFs.parseProposal('Plano.\n'+f+'jubart-files\n[{"path":"src/index.js","content":"export const value = 1;"}]\n'+f);assert.equal(proposal.files.length,1);
 const [review]=await projectFs.prepare(p,proposal.files);await assert.rejects(()=>fs.access(path.join(p.directory,'src/index.js')));assert.equal(review.state,'review');const receipt=await projectFs.apply(p,review);assert.equal(receipt.state,'applied');assert.equal((await projectFs.read(p,'src/index.js')).text,'export const value = 1;');await assert.rejects(()=>projectFs.apply(p,review),/mudou/);
}));
test('store protege credenciais e não retoma execuções automaticamente',async()=>temp(async dir=>{
 const fake={isEncryptionAvailable:()=>true,getSelectedStorageBackend:()=>'gnome_libsecret',encryptString:v=>Buffer.from('cipher:'+v.split('').reverse().join('')),decryptString:b=>b.toString().slice(7).split('').reverse().join('')};
 const s=new Store(dir,{safeStorage:fake});await s.load();s.data.providers.push({id:'p',name:'API',kind:'openai',url:'https://example.test/v1',model:'fixture'});await s.putSecret('provider:p','fixture-private-value');s.data.runs.push({id:'r',state:'running',stages:[{state:'running'}]});await s.save();assert.doesNotMatch(JSON.stringify(s.public()),/fixture-private-value/);assert.doesNotMatch(await fs.readFile(path.join(dir,'credentials.json'),'utf8'),/fixture-private-value/);
 const restored=new Store(dir,{safeStorage:fake});await restored.load();assert.equal(restored.getSecret('provider:p'),'fixture-private-value');assert.equal(restored.data.runs[0].state,'interrupted');
 const session=new Store(path.join(dir,'other'),{safeStorage:{isEncryptionAvailable:()=>true,getSelectedStorageBackend:()=>'basic_text'}});await session.load();await session.putSecret('provider:p','fixture-session');assert.equal(session.getSecret('provider:p'),'fixture-session');assert.equal(await fs.readFile(path.join(dir,'other','credentials.json'),'utf8'),'{}');
}));
test('provedor compatível com OpenAI faz streaming real do protocolo e não segue redirects',async()=>{
 const events=[];let request;
 const response='data: '+JSON.stringify({choices:[{delta:{content:'Olá '}}]})+'\n\ndata: '+JSON.stringify({choices:[{delta:{content:'Jubart'}}]})+'\n\ndata: [DONE]\n\n';
 const result=await providers.apiChat({kind:'openai',url:'https://example.test/v1',model:'fixture'},'fixture-key',[{role:'user',content:'Oi'}],{fetcher:async(url,opts)=>{request={url,opts};return new Response(response,{headers:{'content-type':'text/event-stream'}});},onText:t=>events.push(t)});
 assert.equal(result,'Olá Jubart');assert.deepEqual(events,['Olá ','Olá Jubart']);assert.equal(request.url,'https://example.test/v1/chat/completions');assert.equal(request.opts.redirect,'error');assert.equal(request.opts.headers.Authorization,'Bearer fixture-key');
 const args=providers.nativeArgs({kind:'codex-native',model:''},'/tmp/fixture');assert.ok(args.includes('read-only'));assert.ok(args.includes('shell_tool'));assert.ok(!args.includes('--dangerously-bypass-approvals-and-sandbox'));
 const a=providers.nativeArgs({kind:'claude-native'},'/tmp/fixture');assert.ok(a.includes('--restricted'));assert.ok(a.includes('--strict-mcp-config'));
});
test('MCP inicializa, anuncia recursos, usa Bearer e só consulta recursos permitidos',async()=>{
 const seen=[];const fetcher=async(url,opts)=>{assert.equal(opts.redirect,'error');assert.equal(opts.headers.Authorization,'Bearer fixture');if(opts.method==='DELETE')return new Response(null,{status:200});const q=JSON.parse(opts.body);seen.push(q.method);if(q.method==='notifications/initialized')return new Response(null,{status:202});let result;
 if(q.method==='initialize')result={protocolVersion:'2025-03-26',capabilities:{tools:{},resources:{}},serverInfo:{name:'Fixture',version:'1'}};
 else if(q.method==='tools/list')result={tools:[{name:'infra_read',inputSchema:{properties:{resource:{enum:['health']}}}},{name:'infra_execute'}]};
 else if(q.method==='resources/list')result={resources:[{uri:'fixture://docs',name:'Docs'}]};
 else if(q.method==='tools/call'){assert.deepEqual(q.params,{name:'infra_read',arguments:{resource:'health'}});result={structuredContent:{health:'observado'}};}
 else if(q.method==='resources/read')result={contents:[{text:'docs'}]};else throw Error('Unexpected');
 return new Response(JSON.stringify({jsonrpc:'2.0',id:q.id,result}),{headers:{'content-type':'application/json','mcp-session-id':'fixture'}});
 };
 const c={kind:'jubart',url:'https://example.test/mcp'};const cat=await mcp.discover(c,'fixture',{fetcher});assert.equal(cat.tools.length,2);assert.equal(cat.resources.length,1);const context=await mcp.readJubart(c,'fixture','health',{fetcher});assert.match(context.text,/observado/);await assert.rejects(()=>mcp.readJubart(c,'fixture','guide',{fetcher}),/não anunciado/);await assert.rejects(()=>mcp.readJubart(c,'fixture','shell',{fetcher}),/não permitida/);assert.match((await mcp.readResource(c,'fixture','fixture://docs',{fetcher})).text,/docs/);assert.ok(!seen.includes('infra_execute'));
});
test('orquestra agentes de provedores diferentes e só gera propostas, sem escrever',async()=>temp(async dir=>{
 const project=await projectFs.createProject(dir,'Pipeline fixture'),s=new Store(path.join(dir,'store'));await s.load();s.data.projects.push(project);s.data.providers.push({id:'a',name:'Modelo A',kind:'openai',model:'one'},{id:'b',name:'Modelo B',kind:'anthropic',model:'two'});
 s.data.threads.push({id:'thread',projectId:project.id,title:'Nova conversa',messages:[],context:[{kind:'file',path:'README.md'}]});const calls=[];
 const fence=String.fromCharCode(96).repeat(3);const engine=new Engine({store:s,run:async(p,key,messages,{onText})=>{calls.push({id:p.id,prompt:messages.at(-1).content});const out=p.id==='a'?'Plano fixture.':fence+'jubart-files\n[{"path":"src/main.js","content":"const x = 1;"}]\n'+fence;onText(out);return out;}});
 const {runId}=await engine.send({threadId:'thread',prompt:'Crie um módulo',pipeline:[{role:'plan',providerId:'a'},{role:'implement',providerId:'b'}]});await until(()=>s.data.runs.find(r=>r.id===runId).state==='complete');assert.deepEqual(calls.map(x=>x.id),['a','b']);assert.match(calls[1].prompt,/Plano fixture/);assert.equal(s.thread('thread').messages.at(-1).proposals.length,1);await assert.rejects(()=>fs.access(path.join(project.directory,'src/main.js')));engine.dispose();
}));
test('tarefas só usam scripts existentes, confirmam execução e revalidam manifesto',async()=>temp(async dir=>{
 const project=await projectFs.createProject(dir,'Task fixture');const manifest=path.join(project.directory,'package.json');await fs.writeFile(manifest,JSON.stringify({scripts:{test:'node test.js'}}));
 let calls=0;const resolve=async()=>'/fixture/npm',run=async(file,args,opts)=>{calls++;assert.deepEqual(args.slice(-3),['--ignore-scripts','run','test']);assert.equal(opts.shell,false);assert.equal(opts.cwd,project.directory);return {stdout:'ok'};};
 assert.equal((await runTask(project,'test',{confirm:async()=>false,resolve,run})).state,'cancelled');assert.equal(calls,0);
 assert.equal((await runTask(project,'test',{confirm:async()=>true,resolve,run})).state,'complete');assert.equal(calls,1);await assert.rejects(()=>runTask(project,'build',{confirm:async()=>true,resolve,run}));
 await assert.rejects(()=>runTask(project,'test',{confirm:async()=>{await fs.writeFile(manifest,JSON.stringify({scripts:{test:'node different.js'}}));return true;},resolve,run}),/mudou/);
}));

test('plugins nativos identificam a instalação oficial do VS Code e evitam duplicar credenciais',async()=>temp(async home=>{
 const plugins=require('../src/core/plugins/index.cjs');
 assert.deepEqual(plugins.NATIVE_PLUGINS.map(x=>x.id),['codex','claude']);
 const root=path.join(home,'.vscode','extensions','anthropic.claude-code-2.1.335-linux-x64');
 const file=path.join(root,'resources','native-binary','claude');
 await fs.mkdir(path.dirname(file),{recursive:true});
 await fs.writeFile(path.join(root,'package.json'),JSON.stringify({publisher:'anthropic',name:'claude-code'}));
 await fs.writeFile(file,'fixture',{mode:0o755});
 const found=await plugins.discoverProgram('claude',{home,env:{PATH:''},platform:'linux',arch:'x64',check:async p=>p===file});
 assert.equal(found.file,file);assert.equal(found.source,'Extensão oficial · VS Code');
 assert.equal(await plugins.discoverProgram('claude',{home,env:{PATH:''},platform:'linux',arch:'arm64',check:async p=>p===file}),null);
 const status=await plugins.nativeStatus('claude-native',{resolve:async()=>found,run:async(_file,args)=>({stdout:args[0]==='--version'?'2.1.335 (Claude Code)':'{"loggedIn":true,"email":"private@example.test"}'})});
 assert.ok(status.authenticated);assert.equal(status.version,'2.1.335');assert.doesNotMatch(JSON.stringify(status),/private@example/);
 const rejected=await plugins.nativeStatus('codex-native',{resolve:async()=>'/fixture/codex',run:async(_file,args)=>({stdout:args[0]==='--version'?'codex-cli 1.2.3':'Not logged in'})});
 assert.equal(rejected.authenticated,false);
 assert.equal((await plugins.nativeStatus('codex-native',{resolve:async()=>null})).available,false);
}));

test('biblioteca de estúdio valida aparência, SSH e pacotes declarativos',()=>{
 const studio=require('../src/core/studio.cjs');
 assert.equal(studio.appearance({background:'custom',color:'#abcdef',animation:'bubbles'}).animation,'bubbles');
 assert.equal(studio.appearance({color:'url(evil)',animation:'invalid'}).animation,'none');
 assert.throws(()=>studio.ssh({name:'bad',host:'-oProxyCommand=bad',user:'root'}));
 const profile=studio.ssh({name:'dev',host:'localhost',user:'dev',port:22,index:'/home/dev/demo'});
 assert.deepEqual(studio.sshArgs(profile).slice(0,7),['-t','-p','22','-l','dev','--','localhost']);
 const pkg=studio.plugin({format:'jubart-code-plugin',version:1,name:'Demo',description:'fixture',skills:[{name:'Quality',content:'Review tests.'}],templates:[{name:'Review',roles:['review','test'],mode:'parallel'}],executable:'not loaded'});
 assert.equal(pkg.executable,undefined);assert.equal(pkg.templates[0].mode,'parallel');
 assert.throws(()=>studio.plugin({...pkg,version:99}));assert.throws(()=>studio.template({name:'Bad',roles:['shell']}));
});
test('agentes paralelos trabalham em duas linhas independentes, sem escrita no projeto',async()=>temp(async dir=>{
 const project=await projectFs.createProject(dir,'Parallel fixture'),s=new Store(path.join(dir,'store'));await s.load();s.data.projects.push(project);
 s.data.providers.push({id:'a',name:'Modelo A',kind:'openai',model:'fixture'},{id:'b',name:'Modelo B',kind:'anthropic',model:'fixture'});
 s.data.threads.push({id:'thread',projectId:project.id,title:'Nova conversa',messages:[],context:[{kind:'skill',name:'Style',text:'Use readable names.'}]});
 let active=0,peak=0;const calls=[];const engine=new Engine({store:s,run:async(p,_key,ms)=>{active++;peak=Math.max(peak,active);calls.push(ms.at(-1).content);await new Promise(r=>setTimeout(r,60));active--;return 'Revisão independente.';}});
 const {runId}=await engine.send({threadId:'thread',prompt:'Revise o projeto',pipelineMode:'parallel',pipeline:[{role:'review',providerId:'a'},{role:'test',providerId:'b'}]});await until(()=>s.data.runs.find(r=>r.id===runId).state==='complete');
 assert.equal(peak,2);assert.ok(calls.every(x=>x.includes('Use readable names.')));assert.ok(calls.every(x=>!x.includes('Revisão independente.')));engine.dispose();
}));
test('imagens explícitas usam o formato do provedor API sem vazamento para o texto',async()=>{
 const img=Buffer.from('fixture').toString('base64');
 for(const kind of ['openai','anthropic']){
  let payload;await providers.apiChat({kind,url:'https://example.test/v1',model:'fixture'},'fixture-key',[{role:'system',content:'rules'},{role:'user',content:'review image'}],{images:[img],fetcher:async(_url,o)=>{payload=JSON.parse(o.body);return new Response(JSON.stringify(kind==='anthropic'?{content:[{text:'ok'}]}:{choices:[{message:{content:'ok'}}]}),{headers:{'content-type':'application/json'}});}});
  const parts=payload.messages.at(-1).content;assert.equal(parts[0].text,'review image');assert.equal(parts[1].type,kind==='anthropic'?'image':'image_url');assert.doesNotMatch(parts[0].text,new RegExp(img));
 }
});

test('entrega Jubart descobre permissões, usa planId real e recupera recibo por requestId',async()=>{
 const delivery=require('../src/core/delivery.cjs');const crypto=require('node:crypto');
 const schema=props=>({type:'object',properties:Object.fromEntries(Object.entries(props).map(([k,v])=>[k,{type:v}]))});
 const tools=[{name:'infra_read',inputSchema:schema({resource:'string',app:'string'})},{name:'jubart_cli_help',inputSchema:schema({command:'string'})},{name:'jubart_cli_plan',inputSchema:schema({argv:'array'})},{name:'jubart_cli_execute',inputSchema:schema({planId:'string',requestId:'string'})},{name:'operation_status',inputSchema:schema({id:'string'})}];
 const calls=[];let allow=false,requestId,operationId='op-fixture';
 const body=r=>new Response(JSON.stringify(r),{headers:{'content-type':'application/json'}});
 const fetcher=async(_url,o)=>{if(o.method==='DELETE')return new Response(null,{status:204});const x=JSON.parse(o.body);if(x.method==='notifications/initialized')return new Response(null,{status:202});let result;
  if(x.method==='initialize')result={protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{version:'1.7.0'}};
  else if(x.method==='tools/list')result={tools};
  else{const {name,arguments:a}=x.params;calls.push({name,a});let value;
   if(name==='infra_read'){if(a.resource==='guide')value={skill:'read-only guidance'};else if(a.resource==='context')value={applications:[{id:'app2',name:'Fixture',type:'php',enabled:true}],capabilities:{scopes:['read','execute'],actions:allow?['application.apply']:[]},recentExecutions:requestId?[{requestId,operation:{id:operationId,state:'running'}}]:[]};else value={app:'app2'};}
   else if(name==='jubart_cli_help')value={commands:[{name:'app apply',available:allow,flags:[]}]};
   else if(name==='jubart_cli_plan'){assert.deepEqual(a.argv,['app','apply','app2']);value={planId:'1234567890abcdef',expiresAt:new Date(Date.now()+60000).toISOString(),commands:[]};}
   else if(name==='jubart_cli_execute'){assert.equal(a.planId,'1234567890abcdef');requestId=a.requestId;value={state:'accepted',operation:{id:operationId,state:'running'}};}
   else if(name==='operation_status'){assert.equal(a.id,operationId);value={operation:{id:operationId,state:'success'}};}
   result={content:[{type:'text',text:JSON.stringify(value)}]};
  }return body({jsonrpc:'2.0',id:x.id,result});};
 const c={kind:'jubart',id:'fixture',url:'https://example.test/mcp'},key='fixture-key',options={fetcher};
 const seen=await delivery.inspect(c,key,options);assert.equal(seen.permissions.apply,false);assert.equal(seen.apps[0].id,'app2');await assert.rejects(()=>delivery.plan(c,key,{verb:'apply',app:'app2'},options),/application\.apply/);assert.ok(!calls.some(x=>x.name==='jubart_cli_plan'));
 allow=true;const p=await delivery.plan(c,key,{verb:'apply',app:'app2'},options);assert.equal(p.state,'ready');assert.equal(p.planId,'1234567890abcdef');
 p.requestId=crypto.randomUUID();p.state='submitting';await delivery.execute(c,key,p,options);assert.equal(p.state,'running');assert.equal(requestId,p.requestId);
 p.operationId=undefined;p.state='unknown';await delivery.status(c,key,p,options);assert.equal(p.state,'success');assert.equal(calls.filter(x=>x.name==='jubart_cli_execute').length,1);
 await assert.rejects(()=>delivery.status(c,'changed-key',p,options),/credencial mudou/);
});
test('perfil de conexão oficial valida código e mantém token separado da URL',async()=>{
 const {decodeConnectionProfile,encodeConnectionProfile}=await import('../src/core/mcp-connection-profile.mjs');const keyId='0123456789abcdef',token='ic_mcp_'+keyId+'_'+'a'.repeat(43);
 const date=new Date().toISOString(),p={format:'jubart-mcp-connection',version:1,project:{name:'Fixture',composeProject:'fixture'},connection:{name:'Fixture',transport:'streamable-http',url:'http://localhost:9090/mcp'},authentication:{type:'bearer',token},key:{id:keyId,expiresAt:new Date(Date.now()+60000).toISOString()},createdAt:date};
 const decoded=decodeConnectionProfile(encodeConnectionProfile(p));assert.equal(decoded.authentication.token,token);assert.equal(decoded.connection.url,'http://localhost:9090/mcp');assert.throws(()=>decodeConnectionProfile(JSON.stringify({...p,key:{...p.key,id:'invalid'}})));
});
test('GitHub URLs e branches são validados; criação de PR exige branch publicada',async()=>temp(async dir=>{
 const git=require('../src/core/git-delivery.cjs'),project=await projectFs.createProject(dir,'Git fixture');
 assert.equal(git.githubRemote('git@github.com:owner/repo.git').repository,'owner/repo');assert.equal(git.githubRemote('https://user:secret@github.com/owner/repo.git'),null);assert.equal(git.githubRemote('https://example.test/owner/repo'),null);assert.throws(()=>git.branchName('-bad'));
 assert.equal(git.compareUrl({repository:'owner/repo',branch:'feature/demo'},'main'),'https://github.com/owner/repo/compare/main...feature%2Fdemo?expand=1');
 const seen=[],run=async(exe,args)=>{seen.push({exe,args});const c=args.findIndex(x=>['rev-parse','config','symbolic-ref','remote','status','diff','push','ls-remote','pr'].includes(x));const cmd=args[c];let stdout='';if(cmd==='rev-parse')stdout=args.includes('--show-toplevel')?project.directory:'a'.repeat(40);if(cmd==='config'){const e=Error('none');e.code=1;throw e;}if(cmd==='symbolic-ref')stdout=args.includes('refs/remotes/origin/HEAD')?'origin/main':'feature/demo';if(cmd==='remote')stdout='https://github.com/owner/repo.git';if(cmd==='ls-remote')stdout='b'.repeat(40)+'\trefs/heads/feature/demo';return {stdout};};
 const options={resolve:async n=>'/fixture/'+n,run};const p=await git.prepare(project,'pr',{base:'main',title:'Fixture',body:'Test'},options);await assert.rejects(()=>git.execute(project,p,options),/não está publicada/);assert.ok(!seen.some(x=>x.exe==='/fixture/gh'));
 const push=await git.prepare(project,'push',{base:'main'},options);await git.execute(project,push,options);const command=seen.find(x=>x.args.includes('push'));assert.ok(command.args.includes('HEAD:refs/heads/feature/demo'));assert.ok(!command.args.includes('--force'));
}));

test('Markdown completo reconhece tabelas, listas, citações e código sem HTML ativo',async()=>{
 const {parse,highlight,safeLink}=await import('../src/renderer/markdown/markdown-source.mjs');
 const fixture=['## Estado','| Item | Valor |','|:---|---:|','| **Projeto** | `app2` |','','1. Passo','','> Nota','','```php','<?php echo "ok";','```','','<em>HTML literal</em>'].join('\n');
 const tokens=parse(fixture);assert.ok(tokens.some(t=>t.type==='table_open'));assert.equal(tokens.filter(t=>t.type==='td_open').length,2);assert.ok(tokens.some(t=>t.type==='ordered_list_open'));assert.ok(tokens.some(t=>t.type==='blockquote_open'));assert.ok(tokens.some(t=>t.type==='fence'));assert.ok(!tokens.some(t=>t.type.startsWith('html_')));assert.match(highlight('<?php echo "ok";','php'),/hljs-/);assert.equal(safeLink('file:///etc/passwd'),null);assert.equal(safeLink('javascript:alert(1)'),null);assert.equal(safeLink('https://example.test/docs'),'https://example.test/docs');
 const studio=require('../src/core/studio.cjs');assert.equal(studio.appearance({speed:'fast',intensity:'vivid',processing:'ocean'}).processing,'ocean');assert.equal(studio.appearance({processing:'unknown'}).processing,'halo');
});

test('catálogo OpenCode identifica protocolos anunciados sem redirecionar credenciais',async()=>{
 const p={kind:'openai',url:'https://opencode.ai/inference/v1',model:''};let request;
 const data=[{id:'deepseek-fixture',api:{'chat-completions':{base_url:'https://untrusted.example'}}},{id:'claude-fixture',api:{messages:{}}},{id:'gpt-fixture',api:{responses:{}}},{id:'embedding-fixture',api:{embeddings:{}}}];
 const result=await providers.listModels(p,'fixture-key',{fetcher:async(url,opts)=>{request={url,opts};return new Response(JSON.stringify({data}),{headers:{'content-type':'application/json'}});}});
 assert.deepEqual(result.models,['deepseek-fixture','claude-fixture','gpt-fixture']);assert.equal(result.protocols['claude-fixture'],'anthropic');assert.equal(result.protocols['gpt-fixture'],'responses');assert.equal(request.url,'https://opencode.ai/inference/v1/models');assert.equal(request.opts.redirect,'error');
 assert.equal(providers.normalizeProvider({name:'Grok',kind:'responses',url:'https://api.x.ai/v1',model:'fixture'}).brand,'grok');
 assert.equal(providers.normalizeProvider({name:'DeepSeek',kind:'openai',url:'https://api.deepseek.com',model:''}).brand,'deepseek');
 for(const name of ['opencode','opencode-go','deepseek','openrouter','mistral','groq','grok'])assert.ok(providers.PRESETS.some(x=>x.id===name));
});
test('protocolo Responses faz streaming sem ferramentas e mantém armazenamento desativado',async()=>{
 let req;const events=['response.output_text.delta','response.output_text.delta'].map((type,i)=>'data: '+JSON.stringify({type,delta:i?'mundo':'Olá '})+'\n\n').join('');
 const text=await providers.apiChat({kind:'responses',url:'https://api.x.ai/v1',model:'fixture'},'fixture-key',[{role:'system',content:'rules'},{role:'user',content:'Hi'}],{fetcher:async(url,opts)=>{req={url,body:JSON.parse(opts.body),headers:opts.headers};return new Response(events,{headers:{'content-type':'text/event-stream'}});}});
 assert.equal(text,'Olá mundo');assert.equal(req.url,'https://api.x.ai/v1/responses');assert.equal(req.body.store,false);assert.equal(req.body.tools,undefined);assert.equal(req.headers.Authorization,'Bearer fixture-key');
});
test('OpenCode local é detectado separadamente e não é declarado autenticado',async()=>temp(async home=>{
 const clients=require('../src/core/plugins/index.cjs');const client=clients.MANUAL_CLIENTS[0],file=path.join(home,'.opencode','bin','opencode');await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,'fixture',{mode:0o755});
 const found=await clients.discoverProgram('opencode',{home,env:{PATH:''},platform:'linux',arch:'x64',check:async f=>f===file});assert.equal(found.file,file);
 const result=await clients.manualStatus(client,{resolve:async()=>found,run:async(_file,args)=>{assert.deepEqual(args,['--version']);return {stdout:'2.0.0'};}});
 assert.equal(result.available,true);assert.equal(result.authenticated,false);assert.equal(result.version,'2.0.0');assert.equal(clients.byKind('opencode-terminal'),undefined);
}));
test('equipes nomeadas colaboram com síntese e registram transferências reais',async()=>temp(async dir=>{
 const p=await projectFs.createProject(dir,'Equipe fixture'),s=new Store(path.join(dir,'store'));await s.load();s.data.projects.push(p);s.data.providers.push(...['a','b','c'].map(id=>({id,name:'Modelo '+id,kind:'openai',model:'fixture'})));s.data.threads.push({id:'team',projectId:p.id,title:'Nova conversa',messages:[],context:[]});
 let running=0,peak=0;const prompts={};const engine=new Engine({store:s,run:async(pr,_key,ms)=>{prompts[pr.id]=ms.at(-1).content;running++;peak=Math.max(peak,running);await wait();running--;return 'Contribuição '+pr.id;}});
 const {runId}=await engine.send({threadId:'team',prompt:'Crie um módulo',pipelineMode:'collaborative',pipeline:[{name:'Atlas',role:'plan',providerId:'a'},{name:'Coral',role:'test',providerId:'b'},{name:'Farol',role:'review',providerId:'c'}]});const r=s.data.runs.find(x=>x.id===runId);await until(()=>r.state==='complete');assert.equal(peak,2);assert.equal(r.handoffs.length,2);assert.equal(r.handoffs[0].to,'Farol');assert.match(prompts.c,/Contribuição a/);assert.match(prompts.c,/Contribuição b/);assert.doesNotMatch(prompts.a,/Contribuição b/);
 const journal=require('../src/core/project-journal.cjs');s.data.testRuns.push({projectId:p.id,threadId:'test-thread',agentStageId:r.stages[1].id,state:'complete',exitCode:0,command:'npm test'});const e=journal.evidence(s,r);assert.equal(e.tests.length,1);assert.match(journal.localSummary(e),/Atlas/);journal.record(s,{projectId:p.id,kind:'summary',title:'Resumo',detail:journal.localSummary(e),runId:r.id});assert.equal(s.data.projectEvents[0].runId,r.id);engine.dispose();
}));
test('pausar aguarda a etapa vigente e retomar não repete etapas concluídas',async()=>temp(async dir=>{
 const p=await projectFs.createProject(dir,'Pausa fixture'),s=new Store(path.join(dir,'store'));await s.load();s.data.projects.push(p);s.data.providers.push({id:'a',name:'Modelo A',kind:'openai',model:'fixture'});s.data.threads.push({id:'team',projectId:p.id,title:'Nova conversa',messages:[],context:[]});
 let release;const gate=new Promise(r=>release=r),calls=[];const engine=new Engine({store:s,run:async(_pr,_key,ms)=>{calls.push(ms.at(-1).content);if(calls.length===1)await gate;return 'Resultado '+calls.length;}});
 const {runId}=await engine.send({threadId:'team',prompt:'Planeje e revise',pipeline:[{role:'plan',providerId:'a'},{role:'review',providerId:'a'}]});const r=s.data.runs.find(x=>x.id===runId);await until(()=>calls.length===1);assert.equal(await engine.pause(runId),true);assert.equal(r.state,'pausing');release();await until(()=>r.state==='paused');assert.equal(calls.length,1);assert.equal(r.stages[0].state,'complete');assert.equal(await engine.resume(runId),true);await until(()=>r.state==='complete');assert.equal(calls.length,2);assert.match(calls[1],/Resultado 1/);engine.dispose();
}));
test('histórico Git consulta commits reais de um repositório temporário',async()=>temp(async dir=>{
 const g=require('../src/core/git-delivery.cjs'),git=await g.findLocalProgram('git');if(!git)return;const p=await projectFs.createProject(dir,'Git timeline fixture'),run=require('node:util').promisify(require('node:child_process').execFile);
 await run(git,['init','-b','main'],{cwd:p.directory});assert.deepEqual(await g.log(p),[]);await run(git,['add','README.md'],{cwd:p.directory});await run(git,['-c','user.name=Fixture','-c','user.email=fixture@example.test','-c','core.hooksPath='+os.devNull,'commit','-m','Commit local de teste'],{cwd:p.directory});const rows=await g.log(p);assert.equal(rows.length,1);assert.equal(rows[0].title,'Commit local de teste');assert.match(rows[0].hash,/^[a-f0-9]{40,64}$/);
}));
test('testes Composer usam somente script declarado, após autorização',async()=>temp(async dir=>{
 const p=await projectFs.createProject(dir,'Composer fixture');await fs.writeFile(path.join(p.directory,'composer.json'),JSON.stringify({scripts:{test:['@php artisan test']}}));let called=0;
 const r=await runTask(p,'test',{confirm:async spec=>{assert.equal(spec.program,'composer');assert.match(spec.detail,/artisan test/);return true;},resolve:async()=>'/fixture/composer',run:async(_exe,args)=>{called++;assert.deepEqual(args.slice(-3),['run-script','test','--no-interaction']);return {stdout:'Tests: 3 passed'};}});assert.equal(called,1);assert.equal(r.state,'complete');assert.match(r.output,/3 passed/);
}));
test('design IA valida MER, UML e protótipos, sem interpretar código ativo',()=>{
 const product=require('../src/core/product.cjs'),proto={version:1,type:'prototype',title:'Cadastro',accent:'#218cbe',layout:'mobile',start:'home',screens:[{id:'home',title:'Início',components:[{kind:'input',label:'Nome'},{kind:'button',label:'Continuar',target:'done'}]},{id:'done',title:'Concluído',components:[{kind:'text',label:'<script>texto</script>'},{kind:'button',target:'home',label:'Voltar'}]}]};
 const fence=String.fromCharCode(96).repeat(3);const artifact=product.parseArtifact('Design fixture.\n'+fence+'jubart-design\n'+JSON.stringify(proto)+'\n'+fence,'prototype');assert.equal(artifact.screens[0].components[1].target,'done');assert.equal(artifact.screens[1].components[0].label,'<script>texto</script>');
 assert.throws(()=>product.validateArtifact({...proto,start:'missing'},'prototype'));assert.throws(()=>product.validateArtifact({...proto,screens:[{...proto.screens[0],components:[{kind:'script',label:'alert(1)'}]}]},'prototype'));assert.throws(()=>product.validateArtifact({...proto,screens:[{...proto.screens[0],components:[{kind:'button',label:'bad',target:'javascript:alert(1)'}]}]},'prototype'));
 for(const type of ['mer','uml','flow']){const a=product.validateArtifact({version:1,type,title:'Modelagem',nodes:[{id:'A',title:'Pedido',fields:['id: UUID']},{id:'B',title:'Item',fields:['pedido_id: UUID']}],edges:[{from:'A',to:'B',label:'1:N'}]},type);assert.equal(a.edges[0].label,'1:N');assert.throws(()=>product.validateArtifact({...a,edges:[{from:'A',to:'C'}]},type));}
});
test('registros de produto, regras, revisão visual e bug dependem de evidência real',async()=>temp(async dir=>{
 const product=require('../src/core/product.cjs'),s=new Store(dir);await s.load();const projectId='p';const rule=product.saveItem(s,projectId,{kind:'rule',title:'Frete',description:'Pedidos elegíveis têm frete grátis',criteria:'Limite validado'});product.transition(rule,'approved');assert.equal(rule.status,'approved');product.saveItem(s,projectId,{...rule,description:'Regra revisada'});assert.equal(rule.status,'draft');assert.throws(()=>product.item(s,'other',rule.id));
 const design=product.saveItem(s,projectId,{kind:'diagram',format:'mer',title:'MER',description:'Pedidos'});assert.throws(()=>product.transition(design,'approved'));const f=String.fromCharCode(96).repeat(3),msg={id:'msg',text:f+'jubart-design\n'+JSON.stringify({version:1,type:'mer',title:'Pedidos',nodes:[{id:'A',title:'Pedido',fields:['id']}],edges:[]})+'\n'+f};product.saveArtifact(design,msg);product.saveArtifact(design,msg);assert.equal(design.revisions.length,1);product.transition(design,'approved');assert.match(product.makePrompt(design,'build','Construir'),/artefato aprovado/);
 const bug=product.saveItem(s,projectId,{kind:'bug',title:'Salvar falha',description:'Erro ao enviar formulário',criteria:'Salvar corretamente'});assert.throws(()=>product.transition(bug,'verified',[]));assert.throws(()=>product.transition(bug,'verified',[{productItemId:bug.id,projectId:'other',kind:'test',state:'complete',exitCode:0,finishedAt:new Date().toISOString()}]));product.transition(bug,'verified',[{productItemId:bug.id,projectId,kind:'test',state:'complete',exitCode:0,finishedAt:new Date(Date.now()+1000).toISOString()}]);assert.equal(bug.status,'verified');await s.save();const restored=new Store(dir);await restored.load();assert.equal(restored.data.productItems.length,3);
}));
test('Mobile detecta AVDs e simuladores, limita instalação a dispositivos virtuais',async()=>temp(async dir=>{
 const mobile=require('../src/core/mobile.cjs'),calls=[],uuid='12345678-1234-1234-1234-123456789abc',resolve=async n=>'/fixture/'+n,run=async(exe,args)=>{calls.push({exe,args});if(args[0]==='-list-avds')return {stdout:'Pixel_8_API_35\n--bad\n'};if(args[0]==='devices')return {stdout:'List of devices attached\nemulator-5554 device\nphysical-device device\nemulator-5556 offline\n'};if(args[0]==='simctl'&&args[1]==='list')return {stdout:JSON.stringify({devices:{'com.apple.CoreSimulator.SimRuntime.iOS-18-0':[{udid:uuid,name:'iPhone fixture',state:'Shutdown',isAvailable:true}]}})};return {stdout:'OK'};};
 const linux=await mobile.scan({platform:'linux',resolve,run});assert.deepEqual(linux.android.avds,['Pixel_8_API_35']);assert.equal(linux.android.devices.length,2);assert.equal(linux.ios.available,false);const mac=await mobile.scan({platform:'darwin',resolve,run});assert.equal(mac.ios.devices[0].id,uuid);
 let started;await mobile.start('android','Pixel_8_API_35',{platform:'linux',resolve,run,launch:(exe,args,opts)=>{started={exe,args,opts};const child=new(require('node:events').EventEmitter)();child.unref=()=>{};queueMicrotask(()=>child.emit('spawn'));return child;}});assert.deepEqual(started.args,['-avd','Pixel_8_API_35']);assert.equal(started.opts.shell,false);await assert.rejects(()=>mobile.start('android','-not-real',{platform:'linux',resolve,run}));
 const apk=path.join(dir,'fixture.apk');await fs.writeFile(apk,'fixture');await assert.rejects(()=>mobile.install('android','physical-device',apk,{platform:'linux',resolve,run}));await mobile.install('android','emulator-5554',apk,{platform:'linux',resolve,run});assert.deepEqual(calls.at(-1).args,['-s','emulator-5554','install',apk]);await mobile.start('ios',uuid,{platform:'darwin',resolve,run});assert.deepEqual(calls.at(-2).args,['simctl','boot',uuid]);assert.deepEqual(calls.at(-1).args,['-a','Simulator']);
}));
test('menu lateral padrão, personalização e persistência mantêm conversas acessíveis',async()=>temp(async dir=>{
 const nav=require('../src/core/navigation.cjs'),s=new Store(dir);await s.load();assert.deepEqual(s.data.settings.sidebarPages,['workspace','project','teams','agents','superagent','docker']);assert.deepEqual(nav.normalizeSidebar(['design','bugs']),['workspace','design','bugs']);assert.throws(()=>nav.normalizeSidebar(['unknown'],{strict:true}));s.data.settings.sidebarPages=nav.normalizeSidebar(['workspace','mobile','rules','mobile'],{strict:true});await s.save();const reload=new Store(dir);await reload.load();assert.deepEqual(reload.data.settings.sidebarPages,['workspace','mobile','rules']);
}));
test('lançador Linux usa identidade e ícone próprios e preserva caminhos com espaços',()=>{
 const {APP_ID,DESKTOP_FILE,desktopEntry}=require('../src/core/desktop-integration.cjs'),root=path.resolve(path.sep,'tmp','Meu projeto'),node=path.resolve(path.sep,'usr','bin','node'),entry=desktopEntry({root,node});assert.equal(DESKTOP_FILE,APP_ID+'.desktop');assert.ok(entry.includes('Name=Jubart Code'));assert.ok(entry.includes('StartupWMClass='+APP_ID));assert.ok(entry.includes('Icon='+path.join(root,'src','renderer','assets','icon.png')));assert.ok(entry.includes('"'+path.join(root,'scripts','start.cjs')+'"'));assert.throws(()=>desktopEntry({root:'relative',node}));
});
test('janela mobile mantém dimensão de dispositivo ao maximizar e adapta-se a telas menores',()=>{
 const {profile,floatViewport,floatSize,CHROME}=require('../src/core/mobile-layout.cjs');assert.equal(profile('phone').width,390);assert.throws(()=>profile('unknown'));const large=floatViewport(1800,1200,'phone');assert.equal(large.width,390);assert.equal(large.height,760);assert.equal(large.x,705);assert.ok(large.y>=CHROME);const small=floatViewport(350,540,'android');assert.equal(small.width,318);assert.ok(small.height<800);const size=floatSize('tablet',{width:900,height:650});assert.ok(size.width<=880&&size.height<=630);
});

test('navegação superficial conserva os arquivos da raiz apesar de pastas grandes',async()=>temp(async dir=>{
 const p=await projectFs.createProject(dir,'Workspace browse');await fs.mkdir(path.join(p.directory,'app'));
 await Promise.all(Array.from({length:370},(_,i)=>fs.writeFile(path.join(p.directory,'app','file'+i+'.js'),'const n=1;')));
 const root=await projectFs.walk(p,{shallow:true});assert.equal(root.truncated,false);assert.ok(root.rows.some(x=>x.path==='README.md'));assert.ok(root.rows.every(x=>x.depth===0));assert.ok(root.rows.some(x=>x.path==='app'));
 const child=await projectFs.walk(p,{directory:'app',shallow:true});assert.equal(child.rows.length,350);assert.equal(child.truncated,true);
 await assert.rejects(()=>projectFs.walk(p,{directory:'../',shallow:true}));
}));
