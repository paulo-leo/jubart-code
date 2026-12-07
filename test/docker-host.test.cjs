'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {DockerHostMonitor,memoryBytes,localSocket}=require('../src/core/docker-host.cjs');
const a='a'.repeat(64),b='b'.repeat(64),out=(stdout='',code=0)=>({stdout,stderr:code?'fixture failure':'',code,unknown:false});
function fixture(platform='linux'){
 const calls=[];let engine='engine-fixture',endpoint='unix:///Users/fixture/.orbstack/run/docker.sock',failVolumes=false,unknownAction=false;const states=new Map([[a,'running'],[b,'exited']]);
 const monitor=new DockerHostMonitor({platform,cwd:'/fixture',resolve:async(name)=>'/fixture/'+name,run:async(_exe,args)=>{calls.push(args);
  if(args.includes('--list'))return out(args.includes('--running')?'Ubuntu\n':'Ubuntu    Running    2\nJubartDev    Stopped    2\nLegacy    Running    1');
  if(args.includes('context'))return out(JSON.stringify(endpoint));
  if(args.includes('info'))return out(JSON.stringify({ID:engine,OSType:'linux',Architecture:'aarch64',ServerVersion:'fixture',NCPU:4,MemTotal:8*1024**3}));
  if(args.includes('ps'))return out([...states].map(([ID,State])=>JSON.stringify({ID,Names:ID===a?'outside-project':'standalone',Image:ID===a?'nginx:alpine':'postgres:16',State,Status:State==='running'?'Up (healthy)':State,Project:ID===a?'other-project':''})).join('\n'));
  const op=args.at(-2),id=args.at(-1);if(['start','stop','restart','pause','unpause','rm'].includes(op)){if(unknownAction)return {...out(),unknown:true,code:null};if(op==='rm')states.delete(id);else states.set(id,({start:'running',stop:'exited',restart:'running',pause:'paused',unpause:'running'})[op]);return out(id);}

  if(args.includes('stats'))return out(JSON.stringify({ID:a,CPUPerc:'12.5%',MemUsage:'128MiB / 8GiB',MemPerc:'1.5%',NetIO:'1kB / 2kB',BlockIO:'0B / 0B',PIDs:'3'}));
  if(args.includes('image'))return out(JSON.stringify({ID:'sha256:example',Repository:'nginx',Tag:'alpine',Size:'40MB'}));
  if(args.includes('network'))return out(JSON.stringify({ID:'net',Name:'bridge',Driver:'bridge',Scope:'local'}));
  if(args.includes('volume'))return failVolumes?out('',1):out(JSON.stringify({Name:'volume',Driver:'local'}));
  if(args.includes('logs'))return out('fixture log\nAuthorization: Bearer sample-token-123456');
  throw Error('Unexpected command');
 }});
 return {monitor,calls,setEngine:v=>engine=v,setEndpoint:v=>endpoint=v,failVolumes:()=>failVolumes=true,setState:(id,v)=>states.set(id,v),unknownAction:()=>unknownAction=true};
}
test('host inventory includes other Compose projects and standalone resources, no project scope or writes',async()=>{
 const {monitor,calls}=fixture(),r=await monitor.snapshot();assert.equal(r.containers.length,2);assert.equal(r.containers[0].project,'other-project');assert.equal(r.containers[1].state,'exited');assert.equal(r.metrics.cpu,12.5);assert.equal(r.metrics.memoryBytes,128*1024**2);assert.equal(r.metrics.running,1);assert.equal(r.images.length,1);assert.equal(r.networks.length,1);assert.equal(r.volumes.length,1);
 assert.ok(calls.every(x=>x[0]==='--host'&&x[1]==='unix:///var/run/docker.sock'));assert.ok(calls.every(x=>!x.includes('--filter')&&!x.includes('compose')&&!x.includes('start')&&!x.includes('stop')));
 assert.doesNotMatch((await monitor.logs('',a)).output,/sample-token-123456/);await assert.rejects(()=>monitor.logs('','c'.repeat(64)),/não observado/);
});
test('partial resources and metrics are not interpreted as empty inventory',async()=>{const {monitor,failVolumes}=fixture();failVolumes();const r=await monitor.snapshot();assert.equal(r.volumes,null);assert.ok(r.errors.volumes);assert.equal(r.containers.length,2);});
test('OrbStack is explicit and remote TCP endpoints are rejected; engine change invalidates log scope',async()=>{
 const f=fixture('darwin'),r=await f.monitor.snapshot();assert.equal(r.method,'orbstack');assert.ok(f.calls.some(x=>x.includes('orbstack')));f.setEngine('changed');await assert.rejects(()=>f.monitor.logs('',a),/Motor mudou/);f.setEndpoint('tcp://remote.example:2375');await assert.rejects(()=>f.monitor.snapshot(),/socket local/);assert.equal(localSocket('unix:///var/run/docker.sock'),true);
});
test('WSL2 only lists installed v2 distros, queries a running distro and never starts a stopped distro',async()=>{
 const f=fixture('win32');assert.deepEqual(await f.monitor.distros(),[{name:'Ubuntu',running:true},{name:'JubartDev',running:false}]);await assert.rejects(()=>f.monitor.snapshot('JubartDev'),/não está em execução/);await assert.rejects(()=>f.monitor.snapshot('Legacy'),/distribuição WSL2/);
 const r=await f.monitor.snapshot('Ubuntu');assert.equal(r.method,'wsl2');assert.ok(f.calls.filter(x=>x.includes('--exec')).every(x=>x[1]==='Ubuntu'&&x.includes('unix:///var/run/docker.sock')));assert.equal(memoryBytes('1.5GiB'),1.5*1024**3);assert.equal(memoryBytes('unknown'),null);
});

test('individual Docker lifecycle uses only observed full IDs and fixed local commands',async()=>{
 const f=fixture(),m=f.monitor;
 const sequence=[['start',b,'exited','running'],['pause',b,'running','paused'],['unpause',b,'paused','running'],['restart',b,'running','running'],['stop',b,'running','exited'],['remove',b,'exited','removed']];
 for(const [action,id,expectedState,observed] of sequence){
  const r=await m.snapshot(),plan=await m.planAction('',{containerId:id,action,engineId:r.engineId,expectedState});
  const result=await m.executeAction(plan);assert.equal(result.state,'complete');assert.equal(result.observedState,observed);assert.equal(result.containerId,id);
  assert.ok(f.calls.some(args=>args.at(-2)===(action==='remove'?'rm':action)&&args.at(-1)===id&&args.length===4));await assert.rejects(()=>m.executeAction(plan),/já utilizada/);
 }
 const final=await m.snapshot();assert.equal(final.containers.some(c=>c.id===b),false);assert.equal(final.volumes.length,1);assert.ok(f.calls.every(x=>!x.includes('--force')&&!x.includes('-v')&&!x.includes('prune')));
});
test('Docker lifecycle rejects arbitrary operations, unobserved targets, wrong state and engine changes',async()=>{
 const f=fixture(),m=f.monitor,r=await m.snapshot(),base={containerId:a,engineId:r.engineId,expectedState:'running'};
 await assert.rejects(()=>m.planAction('',{...base,action:'exec'}),/inválida/);
 await assert.rejects(()=>m.planAction('',{...base,action:'stop',containerId:'a'.repeat(12)}),/inválida/);
 await assert.rejects(()=>m.planAction('',{...base,action:'stop',containerId:'c'.repeat(64)}),/não observado/);
 await assert.rejects(()=>m.planAction('',{...base,action:'remove'}),/indisponível/);
 const plan=await m.planAction('',{...base,action:'stop'});f.setState(a,'paused');await assert.rejects(()=>m.executeAction(plan),/estado.*mudou/i);
 f.setState(a,'running');const next=await m.planAction('',{...base,action:'restart'});f.setEngine('other');await assert.rejects(()=>m.executeAction(next),/Motor mudou/);
 assert.ok(!f.calls.some(x=>['stop','restart','rm'].includes(x.at(-2))));
});
test('uncertain Docker command does not report success or retry automatically',async()=>{
 const f=fixture(),m=f.monitor,r=await m.snapshot(),plan=await m.planAction('',{containerId:a,engineId:r.engineId,expectedState:'running',action:'stop'});
 f.unknownAction();const result=await m.executeAction(plan);assert.equal(result.state,'unknown');assert.equal(result.observedState,'running');assert.equal(f.calls.filter(x=>x.at(-2)==='stop').length,1);
});
