'use strict';
const {id,redact}=require('./security.cjs');
const MAX=500;
const clean=v=>redact(String(v??'')).replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,160);
const done=['complete','review','applied','success','verified'];
const failed=['error','failed','blocked'];
const uncertain=['partial','unknown','interrupted','cancelled','paused'];
function tone(s){return done.includes(s)?'success':failed.includes(s)?'error':uncertain.includes(s)?'warning':'info';}
function title(kind,state){
 const titles={
 agent:{running:'Agente iniciou tarefa',complete:'Agente concluiu tarefa',error:'Tarefa do agente falhou',cancelled:'Tarefa do agente cancelada',interrupted:'Tarefa do agente interrompida'},
 run:{running:'Execução de agentes iniciada',complete:'Execução de agentes concluída',error:'Execução de agentes falhou',cancelled:'Execução de agentes cancelada',interrupted:'Execução de agentes interrompida',paused:'Execução de agentes pausada'},
 super:{planning:'Super Agente iniciou missão',running:'Super Agente iniciou especialistas',paused:'Missão do Super Agente pausada',synthesizing:'Super Agente consolidando entregas',review:'Super Agente concluiu a missão',partial:'Super Agente concluiu com pendências',error:'Missão do Super Agente falhou',interrupted:'Missão do Super Agente interrompida',cancelled:'Missão do Super Agente cancelada'},
 specialist:{running:'Especialista iniciou tarefa',complete:'Especialista concluiu tarefa',error:'Tarefa do especialista falhou',blocked:'Tarefa do especialista bloqueada',cancelled:'Tarefa do especialista cancelada',interrupted:'Tarefa do especialista interrompida'},
 test:{running:'Testes do projeto iniciados',complete:'Testes do projeto concluídos',error:'Testes do projeto falharam',cancelled:'Testes do projeto cancelados',interrupted:'Testes do projeto interrompidos'},
 build:{running:'Build do projeto iniciado',complete:'Build do projeto concluído',error:'Build do projeto falhou',cancelled:'Build do projeto cancelado',interrupted:'Build do projeto interrompido'},
 docker:{running:'Operação Docker iniciada',complete:'Operação Docker concluída',error:'Operação Docker falhou',unknown:'Resultado Docker não confirmado'},
 delivery:{submitting:'Entrega iniciada',running:'Entrega em execução',complete:'Entrega concluída',success:'Entrega concluída',error:'Entrega falhou',failed:'Entrega falhou',unknown:'Resultado da entrega não confirmado'},
 action:{running:'Ação do agente iniciada',complete:'Ação do agente concluída',error:'Ação do agente falhou',interrupted:'Ação do agente interrompida',cancelled:'Ação do agente cancelada'}
 };return titles[kind]?.[state]||null;
}
function normalizeSettings(s){return {desktop:s?.desktop!==false,desktopStarts:s?.desktopStarts===true};}
function candidates(d){
 const result=[],projects=new Map((d.projects||[]).map(p=>[p.id,p])),threads=new Map((d.threads||[]).map(t=>[t.id,t])),ownedThreads=new Set();
 const add=(key,projectId,category,kind,state,subject,target={},at,override)=>{const p=projects.get(projectId);if(!p||!key||typeof state!=='string')return;const label=override||title(kind,state);const row={key,projectId,category,kind,state,title:label,subject:clean(subject),projectName:clean(p.name),target:{projectId,...target},severity:tone(state),at};result.push(row);return row;};
 for(const j of d.superJobs||[]){for(const t of [j.planner,j.summaryAgent,...(j.tasks||[])])if(t?.threadId)ownedThreads.add(t.threadId);add('super:'+j.id,j.projectId,'super','super',j.state,j.objective,{page:'superagent',jobId:j.id},j.state==='planning'?j.createdAt:j.finishedAt);for(const t of j.tasks||[])add('super-task:'+j.id+':'+t.id,j.projectId,'super','specialist',t.state,t.title,{page:'superagent',jobId:j.id,threadId:t.threadId},undefined);}
 for(const r of d.runs||[]){if(ownedThreads.has(r.threadId))continue;const stages=r.stages||[],t=threads.get(r.threadId),target={page:'workspace',threadId:r.threadId,runId:r.id};const hasStages=stages.length>0;const runTitle=title('run',r.state);
  // Single-agent runs announce their stage, avoiding two identical start/end messages.
  const suppress=hasStages&&stages.length===1&&['running','complete','error','cancelled','interrupted'].includes(r.state)&&!!title('agent',stages[0].state);
  const runRow=add('run:'+r.id,r.projectId,'agents','run',r.state,t?.title||'',target,r.finishedAt||r.startedAt||r.createdAt,suppress?'':runTitle);
  if(suppress&&runRow)runRow.title=null;
  for(const s of stages)add('stage:'+r.id+':'+s.id,r.projectId,'agents','agent',s.state,[s.agentName||'',s.providerName||''].filter(Boolean).join(' · ')||t?.title,target,s.finishedAt||s.startedAt);
 }
 for(const r of d.aiUsage||[]){if(!r.projectId||!['local_limit','quota','rate','auth'].includes(r.kind))continue;add('billing:'+r.id,r.projectId,'agents','billing','error',[r.providerName,r.model].filter(Boolean).join(' · '),{page:'billing',threadId:r.threadId},r.at,r.kind==='local_limit'?'Limite de consumo atingido':r.kind==='quota'?'Cota ou créditos do provedor esgotados':r.kind==='rate'?'Limite temporário do provedor':'Provedor requer reconexão');}
 for(const p of projects.values())add('project:'+p.id,p.id,'project','project','complete',p.name,{page:'project'},p.createdAt,'Projeto adicionado');
 for(const e of d.projectEvents||[])add('journal:'+e.id,e.projectId,'project','journal','complete',e.title,{page:'project',threadId:e.threadId,runId:e.runId},e.at,'Atividade do projeto');
 for(const t of d.testRuns||[])add('test:'+t.id,t.projectId,'project',t.kind==='build'?'build':'test',t.state,t.kind==='build'?'Build':'Testes',{page:'project',tab:'tests',threadId:t.threadId},t.finishedAt||t.startedAt||t.createdAt);
 for(const v of d.dockerProjects||[])for(const r of v.receipts||[])if(r.action!=='logs')add('docker:'+r.id,v.projectId,'project','docker',r.state,[r.action,r.service].filter(Boolean).join(' · '),{page:'docker',tab:'operations'},r.finishedAt||r.at);
 for(const r of d.deliveries||[])add('delivery:'+r.id,r.projectId,'project','delivery',r.state,'',{page:'delivery'},r.finishedAt||r.at||r.createdAt);
 // Approved agent actions are separate from model responses. Never capture outputs or command text.
 for(const t of (d.threads||[]).slice(0,100))for(const m of (t.messages||[]).slice(-50))for(const a of m.actions||[])add('action:'+m.id+':'+a.id,t.projectId,'agents','action',a.state,a.kind,{page:'workspace',threadId:t.id},a.finishedAt||a.startedAt);
 return result;
}
function reconcile(data,now=new Date().toISOString()){
 if(!Array.isArray(data.notifications))data.notifications=[];const previous=data.notificationCursor&&typeof data.notificationCursor==='object'?data.notificationCursor:null,rows=candidates(data),cursor=Object.create(null),added=[];
 for(const row of rows){cursor[row.key]=row.state;if(!previous||previous[row.key]===row.state||!row.title)continue;const event={id:id(),projectId:row.projectId,category:row.category,kind:row.kind,state:row.state,title:row.title,subject:row.subject,projectName:row.projectName,target:row.target,severity:row.severity,at:typeof row.at==='string'&&Number.isFinite(Date.parse(row.at))?row.at:now,createdAt:now,readAt:null};added.push(event);}
 data.notificationCursor=cursor;if(added.length){data.notifications=[...added.reverse(),...data.notifications].sort((a,b)=>Date.parse(b.createdAt||b.at)-Date.parse(a.createdAt||a.at)).slice(0,MAX);}
 return added;
}
function mark(data,{id:notificationId,all=false}={},now=new Date().toISOString()){const rows=data.notifications||[];let changed=0;for(const n of rows)if((all||n.id===notificationId)&&!n.readAt){n.readAt=now;changed++;}return changed;}
function clearRead(data){const rows=data.notifications||[];data.notifications=rows.filter(n=>!n.readAt);return rows.length-data.notifications.length;}
module.exports={MAX,reconcile,mark,clearRead,normalizeSettings,candidates};
