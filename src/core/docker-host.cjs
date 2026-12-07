'use strict';
const os=require('node:os');
const {findProgram,runProcess,wslList,decodeLines}=require('./docker-studio.cjs');
const {redact,fail}=require('./security.cjs');
const safe=(v,n=300)=>redact(String(v??'')).replace(/[\x00-\x1f]/g,' ').slice(0,n);
const percent=v=>{const s=String(v??'').trim();return /^\d+(?:\.\d+)?%$/.test(s)?Number(s.slice(0,-1)):null;};
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const CONTAINER_ID=/^[a-f0-9]{64}$/;
const CONTAINER_ACTIONS=Object.freeze({
 start:{states:['created','exited'],expected:'running'},
 stop:{states:['running','restarting'],expected:'exited'},
 restart:{states:['running'],expected:'running'},
 pause:{states:['running'],expected:'paused'},
 unpause:{states:['paused'],expected:'running'},
 remove:{states:['created','exited','dead'],expected:'removed',command:'rm'}
});
const INFO_FORMAT='{"ID":{{json .ID}},"OSType":{{json .OSType}},"Architecture":{{json .Architecture}},"ServerVersion":{{json .ServerVersion}},"NCPU":{{json .NCPU}},"MemTotal":{{json .MemTotal}}}';
const CONTAINER_FORMAT='{"ID":{{json .ID}},"Names":{{json .Names}},"Image":{{json .Image}},"State":{{json .State}},"Status":{{json .Status}},"Ports":{{json .Ports}},"Project":{{json (.Label "com.docker.compose.project")}},"Service":{{json (.Label "com.docker.compose.service")}}}';
function memoryBytes(value){const m=String(value||'').trim().match(/^(\d+(?:\.\d+)?)\s*(B|kB|KB|KiB|MB|MiB|GB|GiB|TB|TiB)$/i);if(!m)return null;const unit=m[2].toLowerCase(),base=unit.includes('i')?1024:1000,power={b:0,kb:1,kib:1,mb:2,mib:2,gb:3,gib:3,tb:4,tib:4}[unit];return Number(m[1])*Math.pow(base,power);}
function localSocket(value){return typeof value==='string'&&/^unix:\/\/\/[A-Za-z0-9_./ -]+$/.test(value)&&!value.includes('/../');}
class DockerHostMonitor{
 constructor({platform=process.platform,resolve=findProgram,run=runProcess,cwd=os.homedir()}={}){this.platform=platform;this.resolve=resolve;this.run=run;this.cwd=cwd;this.pending=new Map();this.cache=new Map();this.actionPlans=new WeakSet();this.actionBusy=new Set();}
 async distros(){
  if(this.platform!=='win32')return [];
  const exe=await this.resolve('wsl',this.platform),opts={cwd:this.cwd,encoding:'utf16le'};
  const list=await this.run(exe,['--list','--verbose'],opts);if(list.code!==0||list.unknown)throw Error('Não foi possível listar distribuições WSL2.');
  const running=await this.run(exe,['--list','--running','--quiet'],opts);
  const names=new Set(running.code===0&&!running.unknown?String(running.stdout).replace(/\0|^\uFEFF/g,'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean):[]);
  return wslList(list.stdout).map(name=>({name,running:names.has(name)}));
 }
 async target(distro=''){
  let exe,args,method,label;
  if(this.platform==='win32'){
   const list=await this.distros(),target=list.find(x=>x.name===distro);
   if(!target)throw Error('Selecione uma distribuição WSL2 instalada.');
   if(!target.running)throw Error('A distribuição WSL2 não está em execução. Inicie-a manualmente e atualize.');
   exe=await this.resolve('wsl',this.platform);args=['--distribution',target.name,'--exec','docker','--host','unix:///var/run/docker.sock'];method='wsl2';label='WSL2 · '+target.name;
  }else{
   if(!['linux','darwin'].includes(this.platform))throw Error('Sistema não suportado.');
   exe=await this.resolve('docker',this.platform);let endpoint='unix:///var/run/docker.sock';
   if(this.platform==='darwin'){
    const r=await this.run(exe,['context','inspect','orbstack','--format','{{json .Endpoints.docker.Host}}'],{cwd:this.cwd});
    if(r.code!==0||r.unknown)throw Error('Contexto OrbStack indisponível. Abra o OrbStack.');
    try{endpoint=JSON.parse(r.stdout.trim());}catch{throw Error('Contexto OrbStack inválido.');}
    if(!localSocket(endpoint))throw Error('O contexto OrbStack não aponta para um socket local.');
   }
   args=['--host',endpoint];method=this.platform==='darwin'?'orbstack':'linux';label=method==='orbstack'?'macOS · OrbStack':'Linux · Docker Engine';
  }
  const spec={exe,args,method,label,distro:method==='wsl2'?distro:''};
  const r=await this.command(spec,['info','--format',INFO_FORMAT]);if(r.code!==0||r.unknown)throw Error('Docker Engine inacessível. '+safe(r.stderr,250));
  let info;try{info=JSON.parse(r.stdout);}catch{throw Error('Resposta do motor Docker inválida.');}
  if(info.OSType!=='linux'||typeof info.ID!=='string'||!info.ID)throw Error('Motor Docker Linux não confirmado.');
  return {...spec,engineId:info.ID,architecture:safe(info.Architecture,80)||'unknown',engineVersion:safe(info.ServerVersion,80)||'unknown',cpuCores:positive(info.NCPU),memoryTotal:positive(info.MemTotal)};
 }
 command(spec,args,opts={}){return this.run(spec.exe,[...spec.args,...args],{cwd:this.cwd,...opts});}
 async collect(distro){
  const spec=await this.target(distro),errors={};
  const read=async(key,args,pick)=>{
   try{const r=await this.command(spec,args);if(r.code!==0||r.unknown)throw Error(safe(r.stderr,240)||'Consulta indisponível.');const raw=decodeLines(r.stdout);return {rows:raw.slice(0,500).map(pick).filter(Boolean),truncated:raw.length>500};}
   catch(e){errors[key]=fail(e);return {rows:null,truncated:false};}
  };
  const [containers,images,networks,volumes]=await Promise.all([
   read('containers',['ps','-a','--no-trunc','--format',CONTAINER_FORMAT],x=>CONTAINER_ID.test(x.ID)?{id:x.ID,name:safe(x.Names),image:safe(x.Image),state:safe(x.State,40),status:safe(x.Status),ports:safe(x.Ports,500),project:safe(x.Project),service:safe(x.Service)}:null),
   read('images',['image','ls','--no-trunc','--format','{{json .}}'],x=>({id:safe(x.ID),repository:safe(x.Repository),tag:safe(x.Tag),size:safe(x.Size,60),created:safe(x.CreatedSince,100)})),
   read('networks',['network','ls','--no-trunc','--format','{{json .}}'],x=>({id:safe(x.ID),name:safe(x.Name),driver:safe(x.Driver),scope:safe(x.Scope)})),
   read('volumes',['volume','ls','--format','{{json .}}'],x=>({name:safe(x.Name),driver:safe(x.Driver),scope:safe(x.Scope)}))
  ]);
  const stats=containers.rows===null?{rows:null,truncated:false}:!containers.rows.some(c=>c.state==='running')?{rows:[],truncated:false}:await read('stats',['stats','--no-stream','--no-trunc','--format','{{json .}}'],x=>{
   const id=String(x.ID||x.Container||'');if(!/^[a-f0-9]{12,64}$/.test(id))return null;
   const memory=String(x.MemUsage||'').split('/')[0]?.trim();
   return {id,cpu:percent(x.CPUPerc),memoryPercent:percent(x.MemPerc),memory:safe(x.MemUsage,80),memoryBytes:memoryBytes(memory),network:safe(x.NetIO,80),block:safe(x.BlockIO,80),pids:safe(x.PIDs,20)};
  });
  const measured=stats.rows?.filter(x=>x.cpu!==null&&x.memoryBytes!==null)||[],running=containers.rows?.filter(c=>c.state==='running')||[];
  const result={label:spec.label,method:spec.method,distro:spec.distro,engineId:spec.engineId,architecture:spec.architecture,engineVersion:spec.engineVersion,cpuCores:spec.cpuCores,memoryTotal:spec.memoryTotal,at:new Date().toISOString(),containers:containers.rows,images:images.rows,networks:networks.rows,volumes:volumes.rows,stats:stats.rows,errors,truncated:{containers:containers.truncated,images:images.truncated,networks:networks.truncated,volumes:volumes.truncated,stats:stats.truncated},metrics:{cpu:stats.rows===null?null:measured.length?measured.reduce((n,x)=>n+x.cpu,0):running.length===0?0:null,memoryBytes:stats.rows===null?null:measured.length?measured.reduce((n,x)=>n+x.memoryBytes,0):running.length===0?0:null,measured:measured.length,running:containers.rows===null?null:running.length}};
  this.cache.set(spec.distro,result);return result;
 }
 snapshot(distro=''){
  const key=this.platform==='win32'?String(distro):'';if(this.pending.has(key))return this.pending.get(key);
  const pending=this.collect(key).finally(()=>this.pending.delete(key));this.pending.set(key,pending);return pending;
 }
 async observedContainer(spec,id){
  const r=await this.command(spec,['ps','-a','--no-trunc','--filter','id='+id,'--format',CONTAINER_FORMAT]);
  if(r.code!==0||r.unknown)throw Error('Não foi possível verificar o estado atual do container.');
  const rows=decodeLines(r.stdout).filter(x=>x.ID===id);
  if(rows.length>1)throw Error('Identidade do container ambígua.');
  const row=rows[0];return row?{id:row.ID,name:safe(row.Names),state:safe(row.State,40),status:safe(row.Status),project:safe(row.Project)}:null;
 }
 async planAction(distro,{containerId,action,engineId,expectedState}={}){
  const key=this.platform==='win32'?String(distro||''):'',cached=this.cache.get(key),rule=Object.hasOwn(CONTAINER_ACTIONS,action)?CONTAINER_ACTIONS[action]:null;
  if(!rule||!CONTAINER_ID.test(containerId))throw Error('Ação de container inválida.');
  const observed=cached?.containers?.find(c=>c.id===containerId);
  if(!observed||cached.engineId!==engineId)throw Error('Container ou motor não observado. Atualize o inventário.');
  if(observed.state!==expectedState||!rule.states.includes(expectedState))throw Error('Ação indisponível para o estado observado do container. Atualize o inventário.');
  const spec=await this.target(key);if(spec.engineId!==engineId)throw Error('Motor mudou. Atualize o inventário.');
  const current=await this.observedContainer(spec,containerId);
  if(!current||current.state!==expectedState)throw Error('O estado do container mudou. Atualize o inventário.');
  const plan=Object.freeze({distro:key,containerId,action,engineId,expectedState,name:current.name,project:current.project,label:spec.label,createdAt:Date.now()});
  this.actionPlans.add(plan);return plan;
 }
 async executeAction(plan){
  if(!this.actionPlans.has(plan))throw Error('Prévia de ação inválida ou já utilizada.');
  this.actionPlans.delete(plan);
  if(Date.now()-plan.createdAt>120000)throw Error('Confirmação expirada. Atualize o inventário.');
  const lock=plan.engineId+':'+plan.containerId,rule=CONTAINER_ACTIONS[plan.action];
  if(this.actionBusy.has(lock))throw Error('Já existe uma ação em execução neste container.');
  this.actionBusy.add(lock);
  try{
   const spec=await this.target(plan.distro);if(spec.engineId!==plan.engineId)throw Error('Motor mudou. Atualize o inventário.');
   const before=await this.observedContainer(spec,plan.containerId);
   if(!before||before.state!==plan.expectedState||!rule.states.includes(before.state))throw Error('O estado do container mudou desde a confirmação. Atualize o inventário.');
   // Fixed arguments, full observed ID, local socket only. There is deliberately
   // no free-form shell, force removal, volume deletion, or daemon-wide action.
   this.cache.delete(plan.distro);
   let command;try{command=await this.command(spec,[rule.command||plan.action,plan.containerId],{timeout:120000});}catch(e){command={code:null,unknown:true,stdout:'',stderr:fail(e)};}
   let after=null,observed=false,notice='';
   try{const checked=await this.target(plan.distro);if(checked.engineId!==plan.engineId)throw Error('Motor mudou após a operação.');after=await this.observedContainer(checked,plan.containerId);observed=true;}catch(e){notice=fail(e);}
   const observedState=observed?(after?.state||'removed'):null,matched=observed&&observedState===rule.expected;
   const state=command.unknown?'unknown':command.code!==0?'error':matched?'complete':'unknown';
   return {containerId:plan.containerId,action:plan.action,engineId:plan.engineId,name:plan.name,from:before.state,observedState,status:after?.status||'',state,exitCode:command.code,at:new Date().toISOString(),output:safe([command.stdout,command.stderr,notice].filter(Boolean).join(' | '),2000)};
  }finally{this.actionBusy.delete(lock);}
 }

 async logs(distro,id){
  const key=this.platform==='win32'?String(distro||''):'',cached=this.cache.get(key);
  if(!CONTAINER_ID.test(id)||!cached?.containers?.some(c=>c.id===id))throw Error('Container não observado. Atualize o inventário.');
  const spec=await this.target(key);if(spec.engineId!==cached.engineId)throw Error('Motor mudou. Atualize o inventário.');
  const r=await this.command(spec,['logs','--tail','100','--timestamps',id],{timeout:20000});
  if(r.code!==0||r.unknown)throw Error('Logs indisponíveis: '+safe(r.stderr,250));
  return {at:new Date().toISOString(),output:redact((r.stdout+'\n'+r.stderr).trim()).slice(0,20000)};
 }
}
module.exports={DockerHostMonitor,CONTAINER_ACTIONS,memoryBytes,percent,localSocket};
