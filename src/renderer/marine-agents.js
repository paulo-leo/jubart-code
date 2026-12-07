'use strict';
// Original, vector marine mascots. Model/provider identity stays in the text;
// these characters communicate agent role and actual execution state.
const marineRoles=()=>({
 chat:{animal:'whale',name:JubartI18n.text('Baleia Jubart'),tone:'#64c8ef'},
 plan:{animal:'ray',name:JubartI18n.text('Raia'),tone:'#9f95eb'},
 implement:{animal:'fish',name:JubartI18n.text('Peixe'),tone:'#47d2bf'},
 review:{animal:'octopus',name:JubartI18n.text('Polvo'),tone:'#e5a2ef'},
 design:{animal:'jelly',name:JubartI18n.text('Água-viva'),tone:'#ef9ac4'},
 test:{animal:'turtle',name:JubartI18n.text('Tartaruga'),tone:'#93db9b'},
 bug:{animal:'octopus',name:JubartI18n.text('Polvo'),tone:'#f2b878'},
 docs:{animal:'seahorse',name:JubartI18n.text('Cavalo-marinho'),tone:'#f3ba76'}
});
const marineStates=new Set(['queued','running','pausing','paused','preparing','complete','error','cancelled','interrupted','idle']);
function marineSvg(tag,attrs){const node=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs||{}))node.setAttribute(k,String(v));return node;}
function animalDrawing(animal){
 if(animal==='whale')return img('assets/whale.svg','marine-animal-image');
 const svg=marineSvg('svg',{viewBox:'0 0 48 42','aria-hidden':'true',class:'marine-animal-svg'}),body=marineSvg('g',{});svg.append(body);
 const path=(d,fill='var(--animal-color)',stroke='none',extra={})=>body.append(marineSvg('path',{d,fill,stroke,'stroke-linecap':'round','stroke-linejoin':'round',...extra}));
 const ellipse=(cx,cy,rx,ry,fill='var(--animal-color)')=>body.append(marineSvg('ellipse',{cx,cy,rx,ry,fill}));
 const eye=(x,y)=>{ellipse(x,y,1.8,2,'#18364d');ellipse(x+.5,y-.6,.55,.55,'#fff');};
 if(animal==='fish'){
  path('M15 20 4 10 5 30Z','#5799d8');path('M20 13 Q17 3 30 10 L34 15Z','#79d9e5');
  ellipse(28,21,16,11);path('M16 24 Q27 34 41 25 Q38 32 28 32 Q20 32 16 24Z','#d7f7f4');path('M23 22 Q31 24 25 30 Q20 28 23 22Z','#39a6b7');eye(36,19);path('M40 23Q42 24 43 22','none','#1a4f66',{'stroke-width':1.1});
 }else if(animal==='ray'){
  path('M23 24 Q19 34 27 39 Q33 42 30 36','none','#85a5f0',{'stroke-width':2.6});
  path('M24 8 Q20 13 10 13 Q4 12 2 6 Q3 23 16 27 L24 32 32 27 Q45 23 46 6 Q44 12 38 13 Q28 13 24 8Z');
  path('M13 18Q24 28 35 18 Q31 27 24 29 Q17 27 13 18Z','#d9d7ff');eye(19,16);eye(29,16);path('M22 21 Q24 23 26 21','none','#52649f',{'stroke-width':1.2});
 }else if(animal==='octopus'){
  path('M12 23 Q5 36 12 37 Q17 38 18 29 Q18 40 23 39 Q27 38 27 29 Q28 39 33 37 Q38 35 34 28 Q41 37 43 31 Q45 26 36 22Z','#a77cde');
  ellipse(25,18,15,13);ellipse(25,24,13,7,'#eabcf4');eye(19,18);eye(31,18);path('M22 24 Q25 27 28 24','none','#8b518e',{'stroke-width':1.3});
 }else if(animal==='jelly'){
  for(let i=0;i<4;i++)path('M'+(12+i*8)+' 23 Q'+(8+i*8)+' 29 '+(12+i*8)+' 35 T'+(12+i*8)+' 39','none',i%2?'#b9a2f0':'#ef9ac4',{'stroke-width':2.6});
  path('M5 22 C5 2 43 2 43 22 Q40 28 34 24 Q29 28 24 24 Q19 28 14 24 Q8 28 5 22Z');path('M11 16 Q18 7 26 12','none','#fce3f0',{'stroke-width':2.2});eye(19,20);eye(29,20);
 }else if(animal==='turtle'){
  path('M14 13 Q4 5 3 12 Q3 19 14 19Z','#61bfa8');path('M13 27 Q4 34 8 37 Q14 39 20 29Z','#61bfa8');path('M27 27 Q35 39 39 34 Q39 29 31 25Z','#61bfa8');path('M7 23 2 25 8 27Z','#76c3a5');ellipse(36,19,9,8,'#a7dfb5');ellipse(21,21,15,12);ellipse(21,21,10,9,'#5ba98d');path('M21 12 29 17 29 25 21 30 13 25 13 17Z','none','#b7edbf',{'stroke-width':1.4});eye(40,17);
 }else{
  path('M31 9 Q34 5 38 8 L42 13 Q44 16 38 19 L31 17 Q26 25 30 29 Q40 34 33 39 Q22 45 17 35 Q13 27 20 19 Q13 19 13 13 Q19 6 31 9Z');
  path('M18 15 Q10 12 12 7 L24 10Z','#f6db9f');path('M22 23 11 26 20 30Z','#d59e6b');path('M22 23Q18 29 22 34 Q28 40 31 35','none','#fff0d1',{'stroke-width':2});eye(34,12);
 }
 return svg;
}
function agentAvatar(stage,{small=false,phase=0}={}){
 const catalog=state.roles?.find(r=>r.id===stage?.role),role=marineRoles()[stage?.role]||(catalog?{animal:catalog.animal||'whale',name:catalog.label,tone:catalog.tone||'#64c8ef'}:marineRoles().chat),status=marineStates.has(stage?.state)?stage.state:'idle',avatar=el('span','marine-avatar marine-'+role.animal+' marine-'+status+(small?' marine-small':''));
 avatar.style.setProperty('--animal-color',role.tone);avatar.style.setProperty('--marine-phase',phase+'ms');avatar.dataset.agentState=status;avatar.title=role.name+(status!=='idle'?' · '+stateName(status):'');avatar.setAttribute('aria-hidden','true');
 const pool=append(el('span','marine-pool'),el('span','marine-orbit'),append(el('span','marine-animal'),animalDrawing(role.animal)),el('i','marine-bubble bubble-a'),el('i','marine-bubble bubble-b'),el('i','marine-bubble bubble-c'));
 avatar.append(pool);
 if(status!=='idle'){const mark=el('span','marine-state-mark');const ico=status==='complete'?'check':status==='error'||status==='cancelled'||status==='interrupted'?'close':status==='paused'?'pause':status==='running'||status==='pausing'||status==='preparing'?'spark':null;mark.append(ico?icon(ico):el('span','marine-state-dot'));avatar.append(mark);}
 return avatar;
}
function marineStage(stage,phase,options={}){
 const status=marineStates.has(stage.state)?stage.state:'idle',name=projectName(stage),model=stage.providerName||JubartI18n.text('Modelo indisponível'),showStatus=options.showStatus!==false;
 const card=append(el('div','marine-stage marine-stage-'+status+(options.inline?' marine-stage-inline':'')),agentAvatar(stage,{phase,small:options.inline===true}),append(el('div','marine-stage-text'),el('strong','truncate',name),append(el('div','marine-stage-meta'),el('span','truncate',model),showStatus?el('span','marine-meta-divider'):null,showStatus?el('span','marine-stage-state',stateName(status)):null)));
 card.title=name+' · '+model+' · '+stateName(status);return card;
}
// Use only recorded stages, never the current pipeline or suggested routing roles.
function runStageStarted(stage){return !!(stage.startedAt||stage.messageId||['running','pausing','complete','error'].includes(stage.state));}
function runSpecialistDetails(run){
 const tr=JubartI18n.text,t=state.threads.find(x=>x.id===run.threadId),stages=Array.isArray(run.stages)?run.stages:[],started=stages.filter(runStageStarted),planned=stages.filter(s=>!runStageStarted(s)),body=el('div','run-specialist-details');
 const group=(label,rows)=>{
  if(!rows.length)return null;
  const list=el('div','run-specialist-list');
  for(const s of rows){
   const n=stages.indexOf(s)+1,m=t?.messages?.find(x=>x.id===s.messageId),role=state.roles?.find(x=>x.id===s.role),name=projectName(s);
   const identity=append(el('div','run-specialist-identity'),el('strong','',name),el('span','muted',role?tr(role.label):tr('Especialidade não registrada')),el('small','muted',[s.providerName||tr('Modelo indisponível'),m?.model].filter(Boolean).join(' · ')));
   const timing=append(el('div','run-specialist-status'),badge(stateName(s.state),stateTone(s.state)),Number.isFinite(s.durationMs)?el('small','muted',projectDuration(s.durationMs)):null,s.startedAt?el('small','muted',fmt(s.startedAt)):null);
   const row=append(el('div','run-specialist-row'),el('span','run-specialist-number',String(n).padStart(2,'0')),agentAvatar(s,{phase:-n*180}),identity,timing);
   row.dataset.specialistRole=s.role||'';list.append(row);
  }
  return append(el('section','run-specialist-group'),append(el('div','run-specialist-group-title'),el('h3','',tr(label)),badge(String(rows.length))),list);
 };
 body.append(append(el('div','run-specialist-meta'),append(el('div'),el('strong','',conversationTitle(t)||tr('Conversa')),el('small','muted',projectMode(run.mode)+' · '+fmt(run.createdAt))),badge(stateName(run.state),stateTone(run.state))));
 if(started.length)body.append(group('Agentes que participaram',started));else body.append(el('div','empty-card',tr('Nenhum especialista iniciou esta execução.')));
 if(planned.length)body.append(group('Etapas que não iniciaram',planned));
 body.append(el('p','muted run-specialist-note',tr('São exibidas somente as etapas registradas nesta execução. Agentes sugeridos, mas não acionados, não contam como participantes.')));
 return body;
}
function showRunSpecialists(runId){
 const run=state.runs.find(x=>x.id===runId);if(!run)return toast(JubartI18n.text('Execução não disponível.'),true);
 const tr=JubartI18n.text;let close;close=modal(tr('Especialistas da execução'),runSpecialistDetails(run),[button(tr('Fechar'),()=>close()),state.threads.some(t=>t.id===run.threadId)?button(tr('Abrir conversa'),()=>{close();projectOpenThread(run.threadId);},{cls:'btn primary',ico:'chat'}):null].filter(Boolean));
}
function compactAgentRunList(runs){
 const list=el('div','marine-run-list'),phase=-Math.floor(performance.now());list.style.setProperty('--marine-phase',phase+'ms');
 if(!runs.length)return append(list,el('div','empty-card',JubartI18n.text('Nenhuma execução registrada. Envie uma mensagem para começar.')));
 const heading=append(el('div','marine-run-columns'),el('span','',JubartI18n.text('Conversa')),el('span','',JubartI18n.text('Agentes')),el('span','',JubartI18n.text('Estado')),el('span','',JubartI18n.text('Ações')));heading.setAttribute('aria-hidden','true');list.append(heading);
 const ordered=[...runs].sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
 for(const [runIndex,r] of ordered.entries()){const t=state.threads.find(x=>x.id===r.threadId),proj=state.projects.find(x=>x.id===r.projectId),status=r.state,stageCount=Array.isArray(r.stages)?r.stages.length:0;
  const meta=append(el('div','marine-run-meta'),el('span','truncate',proj?.name||JubartI18n.text('Projeto')),el('span','marine-meta-divider'),el('span','marine-run-date',fmt(r.createdAt)));
  const header=append(el('button','marine-run-heading marine-run-detail-trigger'),el('strong','truncate',conversationTitle(t)||JubartI18n.text('Conversa')),meta);header.type='button';header.title=JubartI18n.text('Ver especialistas desta execução');header.addEventListener('click',action(()=>showRunSpecialists(r.id)));
  const stages=el('button','marine-run-stages marine-run-detail-trigger');stages.type='button';stages.title=JubartI18n.text('Ver especialistas desta execução');stages.setAttribute('aria-label',stages.title);stages.addEventListener('click',action(()=>showRunSpecialists(r.id)));for(const [i,s] of (r.stages||[]).entries()){if(i&&r.mode==='sequential')stages.append(append(el('span','marine-run-arrow'),icon('arrow')));stages.append(marineStage(s,phase-runIndex*360-i*180,{inline:true,showStatus:stageCount>1||s.state!==status}));}
  if(!stageCount)stages.append(el('span','marine-no-stage',JubartI18n.text('Nenhuma etapa registrada.')));stages.append(append(el('span','marine-run-detail-chevron'),icon('chevron')));
  const execution=append(el('div','marine-run-status'),append(el('span','marine-execution-state marine-execution-'+status),el('i','marine-execution-dot'),el('span','',stateName(status))),el('small','marine-execution-mode',projectMode(r.mode)));
  const controls=projectRunControls(r),row=append(el('article','marine-run-row '+(projectActive(r)?'marine-run-active':'')+' marine-run-'+status+(stageCount>1?' marine-run-multi':'')),header,stages,execution,controls);row.dataset.runId=r.id;row.setAttribute('aria-label',JubartI18n.text('Execução: ')+(conversationTitle(t)||JubartI18n.text('Conversa'))+' · '+stateName(status));list.append(row);
 }
 return list;
}
function pipelineAgentAvatar(stage,i){return append(el('span','marine-pipeline-icon'),agentAvatar({...stage,state:'idle'},{phase:-i*240}),el('span','marine-pipeline-number',String(i+1).padStart(2,'0')));}
