'use strict';
// Local, finite coordinator. All plan inputs are user intent and recorded
// outcomes. A specialist's output is never authority to add a tool or target.
const {redact,hasSecret,relativeFile}=require('./security.cjs'),auto=require('./auto-local.cjs');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const SAFE_ROLES=new Set(['chat','product','plan','design','implement','frontend','backend','api','mobile','data','analytics','test','review','bug','accessibility','performance','docs','marketing','seo','maintenance']);
const SENSITIVE=/\b(?:pentest\w*|appsec|security|seguranca|vulnerabil\w*|exploit\w*|intrusao|invasao|hacker|ssh|root|producao|deploy\w*|implant\w*|rollback|firewall|credencia\w*|token|ataque|malware|sql injection)\b/;
const BUILD=/\b(?:crie|criar|desenvolv\w*|implemente|implementar|construa|construir|corrija|corrigir|modifique|ajuste|melhore|reformule|adicione|integre|integrar|atualize|create|implement|build|fix|improve)\b/;
const NEGATION=/\b(?:nao|not|don't)\s+(?:crie|criar|desenvolva|implemente|implementar|construa|corrija|modifique|ajuste|melhore|adicione|integre|execute|aplique)\b/;
const explicit=/\b(?:orquestrador|orquestre|orquestrar|delegue|delegar|especialistas|equipe de agentes|coordene)\b/;
const safePath=value=>{try{return !hasSecret(value)&&relativeFile(value);}catch{return false;}};
function evidence(thread,continued){
 // The active turn may resume an earlier goal, but this summary never authorizes
 // replaying a historical action. Retain only recorded receipts and statuses.
 const source=continued?.active&&continued.related?.length?continued.related:(thread.messages||[]).filter(m=>m.role==='assistant'&&!m.pending&&!m.localExecutionStatus);
 const files=new Map(),actions=new Map(),failures=[];
 for(const m of source.slice(-12)){
  for(const p of m.proposals||[]){const file=safePath(p.path);if(!file||!['applied','review','discarded'].includes(p.state))continue;
   const verified=p.state==='applied'&&(m.projectWork?.checks||[]).some(c=>c.path===file&&c.hash===p.hash&&c.state==='complete');
   files.set(file,{path:file,state:p.state,verified,at:p.at||m.finishedAt||null});
  }
  for(const a of m.actions||[]){if(!['inspect','read_file','test','build','git','external_reference','capture_preview'].includes(a.kind))continue;const file=safePath(a.path)||null;if(!a.state)continue;actions.set(a.kind+':'+(file||''),{kind:a.kind,path:file,state:a.state,reused:a.reused===true});}
  if(m.error||/Solicitação de ação inválida; nenhuma ação inválida foi executada\./.test(m.text||''))failures.push({messageId:m.id||null,at:m.finishedAt||m.at||null});
 }
 const list=[...files.values()].slice(-20),receipts=[...actions.values()].slice(-20);
 return {scope:'selected-conversation',files:list,actions:receipts,failures:failures.slice(-5),priorMessages:Math.min(source.length,12),verified:list.filter(x=>x.verified).length,pending:list.filter(x=>x.state==='review').length};
}
function plan(thread,question,{continued,routing,project,providerId,requested=false}={}){
 const q=norm(question),primary=routing.primary,history=evidence(thread,continued);
 const delegates=[],safe=project.location!=='ssh'&&SAFE_ROLES.has(primary)&&!SENSITIVE.test(q);
 const building=BUILD.test(q)&&!NEGATION.test(q);
 const visual=auto.webEditIntent(question)||/\b(?:interface|frontend|landing\w*|pagina|site|layout|react|vue|design)\b/.test(q);
 const planning=/\b(?:planeje|planejar|planejamento|arquitetura|requisitos|especificacao)\b/.test(q);
 const designing=/\b(?:desenhe|prototip\w*|design|ux|wireframe|layout|identidade visual)\b/.test(q);
 const reviewing=/\b(?:revise|revisar|revisao|valide|validar|teste|testar|testes|regressao|qualidade)\b/.test(q);
 const asked=explicit.test(q)||requested,add=(role,purpose)=>{if(SAFE_ROLES.has(role)&&!delegates.some(x=>x.role===role)&&delegates.length<2)delegates.push({role,purpose,advisory:true,providerId});};
 let owner=primary;
 // Dispatch supporting specialists only when the user's request spans phases
 // or explicitly asks for delegation. Simple messages keep one model request.
 if(safe&&building&&(asked||planning||reviewing||designing&&primary!=='design')){
  if(planning||asked&&!continued?.active)add('plan','Definir abordagem e preservar decisões do projeto.');
  if(visual&&designing)add('design','Recomendar a interface, componentes e critérios visuais.');
  if(reviewing)add('test','Identificar critérios de validação e casos de regressão; sem executar código.');
  if(visual)owner='frontend';
  else if(['plan','test','review','chat','product'].includes(owner))owner='implement';
 }else if(safe&&asked&&!building&&primary!=='chat'){
  const support=(routing.collaborators||[]).find(r=>SAFE_ROLES.has(r)&&r!==primary);
  if(support)add(support,'Contribuir com análise complementar, sem executar alterações.');
 }
 const advisory=delegates.filter(d=>d.role!==owner);
 const stages=[...advisory,{role:owner,purpose:'Entregar a resposta ou a alteração autorizada e registrar o resultado.',advisory:false,providerId}];
 return {coordinator:'orchestrator',state:'queued',mode:stages.length>1?'delegated':'direct',goalId:continued?.active?continued.goalId:null,resuming:continued?.active===true,selectedRole:owner,stages,history,decisions:[continued?.active?'Retomar o objetivo pendente da conversa.':'Usar o pedido atual e os recibos existentes.',stages.length>1?'Delegar somente as especialidades complementares necessárias.':'Responder com um especialista, sem etapas adicionais.','Apenas o responsável pela entrega pode preparar ações e aplicar alterações dentro do escopo já autorizado.']};
}
function delivery(run,thread){
 const owner=run.stages.find(s=>s.id===run.orchestration?.ownerStageId),m=thread.messages.find(x=>x.id===owner?.messageId);
 const files=m?.proposals||[],applied=files.filter(x=>x.state==='applied'),pending=files.filter(x=>x.state==='review');
 const verified=applied.filter(p=>(m.projectWork?.checks||[]).some(c=>c.path===p.path&&c.hash===p.hash&&c.state==='complete'));
 return {state:run.state==='complete'?(m?.forms?.some(f=>f.state==='pending')||pending.length||m?.webDelivery?.state==='review'?'review':['error','cancelled'].includes(m?.webDelivery?.state)?m.webDelivery.state:'complete'):run.state,completed:run.stages.filter(s=>s.state==='complete').length,total:run.stages.length,applied:applied.length,verified:verified.length,pending:pending.length,ownerMessageId:m?.id||null};
}
module.exports={plan,evidence,delivery};
