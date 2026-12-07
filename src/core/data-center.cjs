'use strict';
const {sha}=require('./security.cjs');
const ACTIVE=new Set(['queued','running','pausing','paused','planning','synthesizing','preparing']);
const CATEGORIES=['conversations','memory','tests','timeline','notifications','preferences'];
const arrays=(v)=>Array.isArray(v)?v:[];
function plan(data,{category,projectId=null,threadId=null}={}){
 if(!CATEGORIES.includes(category)||threadId!==null&&category!=='conversations'||category==='preferences'&&(projectId||threadId))throw Error('Categoria de dados inválida.');
 if(projectId!==null&&!arrays(data.projects).some(p=>p.id===projectId))throw Error('Projeto não encontrado.');
 if(threadId!==null&&!arrays(data.threads).some(t=>t.id===threadId&&(!projectId||t.projectId===projectId)))throw Error('Conversa não encontrada.');
 const within=x=>!projectId||x.projectId===projectId;
 const allThreads=arrays(data.threads).filter(t=>within(t)&&(!threadId||t.id===threadId));
 const threads=category==='memory'?allThreads.filter(t=>t.contextMemory||arrays(t.context).some(c=>c.kind==='memory')):allThreads;
 const threadIds=new Set(threads.map(t=>t.id)),runIds=new Set(arrays(data.runs).filter(r=>threadIds.has(r.threadId)).map(r=>r.id)),messageIds=new Set(threads.flatMap(t=>arrays(t.messages).map(m=>m.id))),stageIds=new Set(arrays(data.runs).filter(r=>runIds.has(r.id)).flatMap(r=>arrays(r.stages).map(s=>s.id)));
 const rows=category==='tests'?arrays(data.testRuns).filter(within):category==='timeline'?arrays(data.projectEvents).filter(within):category==='notifications'?arrays(data.notifications).filter(within):[];
 const ids=category==='conversations'||category==='memory'?[...threadIds]:rows.map(x=>x.id);
 const count=category==='preferences'?1:ids.length,counts={count,messages:category==='conversations'?messageIds.size:0,runs:category==='conversations'?runIds.size:0};
 const fingerprint=sha(JSON.stringify({category,projectId,threadId,ids:[...ids].sort(),...(category==='conversations'?{runs:[...runIds].sort(),messages:[...messageIds].sort()}:{}),...(category==='memory'?{memory:threads.map(t=>[t.id,t.contextMemory?.archiveDigest,arrays(t.context).filter(c=>c.kind==='memory').map(c=>c.id)])}:{}),...(category==='preferences'?{settings:data.settings}:{} )}));
 return {category,projectId,threadId,ids,threadIds,runIds,messageIds,stageIds,counts,fingerprint};
}
function assertIdle(data,p,busyThreads=new Set()){
 if(['notifications','preferences'].includes(p.category))return;
 const scopedProjectIds=new Set(p.threadId?arrays(data.threads).filter(t=>p.threadIds.has(t.id)).map(t=>t.projectId):p.projectId?[p.projectId]:arrays(data.projects).map(x=>x.id));
 const affected=t=>p.category==='conversations'||p.category==='memory'?p.threadIds.has(t.id):scopedProjectIds.has(t.projectId);
 if(arrays(data.threads).some(t=>affected(t)&&busyThreads.has(t.id))||arrays(data.runs).some(r=>ACTIVE.has(r.state)&&(p.category==='conversations'||p.category==='memory'?p.threadIds.has(r.threadId):scopedProjectIds.has(r.projectId)))||p.category==='conversations'&&arrays(data.superJobs).some(j=>ACTIVE.has(j.state)&&scopedProjectIds.has(j.projectId)))throw Error('Aguarde ou encerre as execuções ativas antes de limpar estes dados.');
}
function detach(value,p){
 if(!value||typeof value!=='object')return;
 if(Array.isArray(value)){value.forEach(v=>detach(v,p));return;}
 const lostThread=p.threadIds.has(value.threadId),lostRun=p.runIds.has(value.runId);
 if(lostThread)delete value.threadId;if(lostRun)delete value.runId;if(p.messageIds.has(value.messageId))delete value.messageId;if(p.stageIds.has(value.agentStageId))delete value.agentStageId;
 // Pending generation results live in conversations; saved artifacts remain untouched.
 if(value.generation&&(p.threadIds.has(value.generation.threadId)||p.runIds.has(value.generation.runId)))delete value.generation;
 if(lostThread&&Object.hasOwn(value,'proposals')&&typeof value.proposals==='number')delete value.proposals;
 for(const child of Object.values(value))detach(child,p);
}
function apply(data,p){
 const ids=new Set(p.ids);
 if(p.category==='conversations'){
  data.threads=arrays(data.threads).filter(t=>!ids.has(t.id));
  data.runs=arrays(data.runs).filter(r=>!p.runIds.has(r.id));
  data.notifications=arrays(data.notifications).filter(n=>!p.threadIds.has(n.target?.threadId)&&!p.runIds.has(n.target?.runId));
  for(const k of ['productItems','businessDocuments','visualAssets','dockerProjects','superJobs','testRuns','projectEvents','deliveries'])detach(data[k],p);
 }else if(p.category==='memory'){
  for(const t of arrays(data.threads))if(ids.has(t.id)){delete t.contextMemory;t.context=arrays(t.context).filter(x=>x.kind!=='memory');}
 }else if(p.category==='tests')data.testRuns=arrays(data.testRuns).filter(x=>!ids.has(x.id));
 else if(p.category==='timeline')data.projectEvents=arrays(data.projectEvents).filter(x=>!ids.has(x.id));
 else if(p.category==='notifications')data.notifications=arrays(data.notifications).filter(x=>!ids.has(x.id));
 return p.counts;
}
module.exports={CATEGORIES,plan,assertIdle,apply};
