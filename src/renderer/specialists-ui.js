'use strict';
let specialistSearch='',specialistGroup='all',triageQuestion='',triageResult=null,triageBusy=false;
const specText=s=>JubartI18n.text(s);
function roleName(id){return state.roles?.find(r=>r.id===id)?.label||specText(id==='chat'?'Assistente':id);}
function openSpecialistCatalog(){openPage('agents');agentTab='specialists';render();}
function addSpecialist(id){if(!state.providers.length){openIntegrations();toast(specText('Conecte um plugin ou provedor primeiro.'));return;}if(pipelineDraft.length>=4)return toast(specText('Máximo de quatro etapas.'),true);pipelineDraft.push({role:id,providerId:state.providers[0].id});toast(specText('Especialista adicionado ao rascunho da equipe.'));render();}
function specialistGroups(){return [...new Set((state.roles||[]).map(r=>r.group).filter(Boolean))];}
function specialistCard(r,{compact=false}={}){
 const card=append(el('div','specialist-catalog-card'+(compact?' compact agent-specialist':'')),agentAvatar({role:r.id,state:'idle'},{small:true}),append(el('div','specialist-copy'),el('strong','',r.label),compact?null:el('small','muted',r.description)),compact?null:iconButton('plus',specText('Adicionar ao pipeline'),()=>addSpecialist(r.id),pipelineDraft?.length>=4));
 card.dataset.specialist=r.id;card.title=r.label+' · '+r.description;return card;
}
function specialistSettingsSummary(){
 const box=append(el('section','card specialist-settings-summary'),append(el('div','project-section-head'),append(el('div'),el('h3','',specText('Especialistas disponíveis')),el('p','muted',specText('Equipe multidisciplinar para todo o ciclo de vida do software.'))),append(el('div','button-row'),badge(String(state.roles.length)+' '+specText('especialistas'),'accent'),button(specText('Ver catálogo'),openSpecialistCatalog,{ico:'layers'}))));
 for(const group of specialistGroups()){const roles=state.roles.filter(r=>r.group===group),d=el('details','specialist-settings-group');append(d,append(el('summary'),el('strong','',group),badge(String(roles.length))),append(el('div','agent-specialist-grid'),...roles.map(r=>specialistCard(r,{compact:true}))));box.append(d);}
 return box;
}
function triagePanel(){
 const tr=specText,fieldInput=input(triageQuestion,tr('Ex.: planeje a implantação e a validação da aplicação'));fieldInput.id='triage-question';fieldInput.addEventListener('input',()=>triageQuestion=fieldInput.value);
 const go=async()=>{if(triageBusy||!triageQuestion.trim())return;triageBusy=true;triageResult=null;render();try{triageResult=await call('agents.route',{question:triageQuestion});}finally{triageBusy=false;render();}};
 fieldInput.addEventListener('keydown',action(async e=>{if(e.key==='Enter')await go();}));
 const enabled=state.settings.agentPolicy?.autoSpecialist!==false,res=triageResult;
 const panel=append(el('section','card specialist-router'),append(el('div','specialist-router-header'),append(el('div','specialist-router-icon'),img('assets/whale.svg')),append(el('div','spacer'),el('div','eyebrow','JUBART · '+tr('TRIAGEM INTELIGENTE')),el('h2','',tr('Orquestrador')),el('p','muted',tr('O coordenador local aproveita o contexto da conversa, seleciona os especialistas e registra suas entregas.'))),badge(tr(enabled?'Triagem ativa':'Triagem desativada'),enabled?'good':'warn')),append(el('div','specialist-router-input'),fieldInput,button(tr(triageBusy?'Analisando…':'Identificar especialista'),go,{cls:'btn primary',ico:'spark',disabled:triageBusy})),el('small','muted',tr('Pedidos simples usam um especialista; tarefas multidisciplinares podem receber contribuições adicionais. Equipes manuais têm prioridade. A seleção local não consome tokens.')));
 if(res)panel.append(append(el('div','specialist-router-result'),agentAvatar({role:res.primary,state:'idle'}),append(el('div','spacer'),el('small','muted',tr('Especialista selecionado')),el('strong','',roleName(res.primary)),el('p','muted',tr(res.reason))),res.collaborators.length?append(el('div','specialist-router-suggestions'),el('small','muted',tr('Colaboradores sugeridos')),append(el('div','button-row'),...res.collaborators.map(id=>badge(roleName(id),'accent')))):null));
 return panel;
}
function renderSpecialistCatalog(p){
 const tr=specText,groups=specialistGroups();if(specialistGroup!=='all'&&!groups.includes(specialistGroup))specialistGroup='all';const search=input(specialistSearch,tr('Pesquisar especialista…')),group=select([{value:'all',label:tr('Todas as especialidades')},...groups.map(g=>({value:g,label:g}))],specialistGroup,v=>{specialistGroup=v;render();}),list=el('div','specialist-catalog-groups');
 search.id='specialist-search';search.setAttribute('aria-label',tr('Pesquisar especialista…'));
 const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const fill=()=>{const q=norm(specialistSearch.trim());list.replaceChildren();let n=0;for(const g of groups){if(specialistGroup!=='all'&&specialistGroup!==g)continue;const roles=state.roles.filter(r=>r.group===g&&(!q||norm(r.label+' '+r.description+' '+r.group).includes(q)));if(!roles.length)continue;n+=roles.length;list.append(append(el('section','specialist-group'),append(el('div','specialist-group-heading'),el('h3','',g),badge(String(roles.length))),append(el('div','specialist-catalog-grid'),...roles.map(r=>specialistCard(r)))));}if(!n)list.append(el('div','empty-card',tr('Nenhum especialista encontrado.')));};
 search.addEventListener('input',()=>{specialistSearch=search.value;fill();});fill();p.append(triagePanel(),append(el('div','specialist-catalog-toolbar'),append(el('div'),el('h2','',tr('Especialistas disponíveis')),el('p','muted',tr('Selecione os papéis para montar sua equipe.'))),append(el('div','button-row'),search,group,button(tr('Ver sequência'),()=>{agentTab='setup';render();},{ico:'agent'}))),list);
}
function showOrchestration(runId){
 const run=state.runs.find(r=>r.id===runId),o=run?.orchestration;if(!o)return;
 const tr=specText,h=o.history||{},body=el('div','orchestration-details');
 const result=o.result||{},verified=result.verified??0,pending=result.pending??0;
 append(body,append(el('div','orchestration-overview'),agentAvatar({role:'orchestrator',state:run.state}),append(el('div','spacer'),el('strong','',tr('Orquestrador')),el('p','muted',tr(o.resuming?'Objetivo pendente retomado':'Pedido atual coordenado'))),badge(stateName(o.state),stateTone(o.state))));
 body.append(append(el('div','orchestration-metrics'),...[[h.priorMessages||0,'Respostas consideradas'],[h.verified||0,'Arquivos verificados antes'],[h.pending||0,'Propostas anteriores pendentes'],[verified,'Arquivos verificados nesta execução']].map(([n,k])=>append(el('div','orchestration-stat'),el('strong','',String(n)),el('small','muted',tr(k))))));
 body.append(el('h3','',tr('Especialistas delegados')));
 for(const [i,s] of run.stages.entries()){body.append(append(el('div','orchestration-step'),el('span','muted',String(i+1).padStart(2,'0')),agentAvatar(s,{small:true}),append(el('div','spacer'),el('strong','',s.agentName||roleName(s.role)),el('small','muted',tr(s.purpose||'')+' · '+s.providerName)),badge(tr(s.advisory?'Consultivo':'Entrega'),'accent'),badge(stateName(s.state),stateTone(s.state))));}
 body.append(el('h3','',tr('Decisões do coordenador')),append(el('ul','orchestration-decisions'),...(o.decisions||[]).map(d=>el('li','',tr(d)))));
 if(result.total)body.append(el('p','muted',result.completed+'/'+result.total+' '+tr('etapas concluídas')+' · '+pending+' '+tr('propostas aguardando revisão')));
 let close;close=modal(tr('Orquestrador da conversa'),body,[button(tr('Atualizar'),()=>{close();showOrchestration(runId);},{ico:'refresh'}),button(tr('Fechar'),()=>close())],{wide:true});
}
function chatRoutingBadge(run,stage){
 const r=run?.routing;if(run?.orchestration){
  const o=run.orchestration;
  // One compact, interactive indicator per agent response. Details are based
  // on actual persisted stages, not merely suggestions from the model.
  const label=button(specText('Orquestrador'),()=>showOrchestration(run.id),{cls:'chat-routing-hint orchestration-link',ico:'spark',title:specText('Ver delegação e decisões')});
  return label;
 }
 if(r?.mode!=='automatic'||r.primary==='chat'||stage.role!==r.primary)return null;
 const label=el('span','chat-routing-hint');label.append(icon('spark'),el('span','',specText('Triagem')));label.title=specText('Especialista selecionado')+': '+roleName(r.primary)+' · '+specText(r.reason)+(r.collaborators?.length?' · '+specText('Colaboradores sugeridos')+': '+r.collaborators.map(roleName).join(', '):'');label.setAttribute('aria-label',label.title);return label;
}
