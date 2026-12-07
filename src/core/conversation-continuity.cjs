'use strict';
const {redact,hasSecret}=require('./security.cjs'),auto=require('./auto-local.cjs'),policy=require('./agent-policy.cjs');
const clean=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[.!?]+$/,'').trim();
function affirmation(s){const q=clean(s).replace(/^(?:entao|entao por favor|por favor)[, ]+/,'');if(q.length>75)return false;if(/^(?:faca|aplique|continue|execute|prossiga com) (?:os ajustes|as alteracoes|a correcao|as correcoes|a tarefa)$/.test(q))return true;if(/^(?:corrija(?: isso)?|resolva(?: isso)?|tente novamente|tente de novo|investigue e corrija)$/.test(q))return true;return /^(?:(?:sim|yes|si|ok|okay|certo|claro|isso|isso mesmo|exato|perfeito|correto|confirmo)(?:[, ]+(?:pode(?:\s+(?:continuar|fazer|executar|prosseguir|aplicar)(?:\s+(?:isso|entao))?)?|continue|prossiga|faca(?: isso)?(?: entao)?|execute|vai em frente))?|pode(?:\s+(?:continuar|fazer|executar|prosseguir|aplicar)(?:\s+(?:isso|entao))?)?|continue|prossiga|faca(?: isso)?(?: entao)?|execute|aplique|vai em frente|continue de onde parou|siga em frente|go ahead|adelante)$/.test(q);}
// Status questions do not replace the active task or grant permission to run it.
function failureInquiry(s){const q=clean(s).replace(/^(?:entao|mas|e ai)[, ]+/,'');if(/^(?:o que aconteceu|o que deu errado)$/.test(q))return true;return q.length<=140&&/^(?:(?:por que|porque|por qual motivo|qual (?:foi )?(?:o motivo|a causa)(?: da falha| do erro)?)(?: (?:isso|a tarefa|a acao|a execucao|o agente|o teste))? (?:falhou|deu erro|nao funcionou|nao conseguiu(?: executar| aplicar| concluir)?)|qual (?:foi )?(?:o erro|o motivo da falha|a causa da falha)|why did (?:it|the task) fail|por que fallo)$/.test(q);}
function statusInquiry(s){
 if(failureInquiry(s))return true;const q=clean(s).replace(/^(?:entao|mas|e ai|e)[, ]+/,'');
 return q.length<=120&&/^(?:(?:nao (?:entendi|enetedi|entedeu) se )?(?:(?:a|o) (?:logo|edicao|alteracao|tarefa|integracao|projeto) )?(?:ja )?foi (?:feit[ao]|aplicad[ao]|integrad[ao]|concluid[ao]|alterad[ao]|salv[ao])(?: ou nao| mesmo)?|(?:vc|voce)?\s*(?:ja )?(?:fez|terminou|concluiu|aplicou|integrou|finalizou)(?: isso| tudo| a logo| a alteracao| a tarefa| o projeto| ou nao)?|(?:a|o) (?:logo|edicao|alteracao|tarefa|integracao) (?:ja )?(?:esta|ficou) (?:feit[ao]|aplicad[ao]|integrad[ao]|concluid[ao]))$/.test(q);
}
function refreshRequested(s){return /\b(?:reinspecion\w*|reanalise|atualiz\w*\s+(?:o\s+)?(?:inventario|diagnostico)|(?:inspecion\w*|verifiqu\w*|consulte|analise)\s+(?:a\s+)?(?:estrutura|inventario|projeto|estado atual)|(?:novamente|de novo|do zero|refresh|recheck|rescan))\b/.test(clean(s));}
// A supplied asset is a continuation only when verified and linked to a user goal.
function assetAcknowledgement(s){
 const q=clean(s);
 return q.length<=100&&/^(?:(?:(?:a|o) )?(?:logo|logotipo|imagem|marca|favicon|referencia) (?:e )?(?:essa|esta|esse|este|aqui|a seguinte)|(?:essa|esta|esse|este) (?:e )?(?:(?:a|o) )?(?:logo|logotipo|imagem|marca|favicon|referencia)|(?:segue|aqui esta) (?:(?:a|o) )?(?:logo|logotipo|imagem|marca|favicon|referencia)|(?:e )?(?:essa|esta|esse|este)(?: mesmo| mesma| aqui)?)$/.test(q);
}
function assetReferenceOnly(s){
 if(typeof s!=='string'||s.length>1200)return false;
 const refs=require('./external-references.cjs').references(s);
 if(refs.length!==1||! /\.(?:svg|png|jpe?g|webp|gif|ico)$/i.test(refs[0].source))return false;
 let words=s.replace(refs[0].source,'').replace(/["'`]/g,'').replace(/^[\s:,-]+|[\s:,-]+$/g,'').trim(),q=clean(words);
 return !q||assetAcknowledgement(words)||/^(?:(?:o|a) )?(?:icon|icone|icoin|logo|logotipo|imagem|arquivo|favicon|referencia) (?:esta|fica|e) (?:neste|nesse|no) (?:caminho|arquivo)$/.test(q);
}
function conversationalInterlude(s){return /^(?:oi|ola|hey|hello|hi|bom dia|boa tarde|boa noite|tudo bem)$/.test(clean(s));}
function continuationReference(s){return assetAcknowledgement(s)||assetReferenceOnly(s)||/^(?:(?:vc|voce) )?pode (?:copiar|usar|utilizar) (?:do|o|esse|este) caminho$/.test(clean(s));}
async function verifiedAsset(thread,project,question){
 if(project.location==='ssh'||!(assetAcknowledgement(question)||affirmation(question)||statusInquiry(question)))return null;
 const candidates=new Map();
 for(const item of thread.context||[]){
  if(item.kind!=='design'||typeof item.name!=='string'||!item.name.startsWith('Arquivo importado · '))continue;
  try{const r=JSON.parse(item.text);if(r.type!=='asset'||item.name!=='Arquivo importado · '+r.destination)continue;const result=await require('./external-references.cjs').verifyImported(project,r);if(result?.unchanged)candidates.set(result.destination,result);}catch{}
 }
 return candidates.size===1?[...candidates.values()][0]:null;
}
// A new reference is a new visual request, not approval to replay an old
// proposal. Inherit only a preceding explicit user-authored visual goal.
function visualRefinement(question,goal){
 return auto.webEditIntent(goal)&&referenceWording(question);
}
function referenceWording(question){
 const q=clean(auto.normalizeVisualWording(question));
 if(/\b(?:nao|not|no|don't)\s+(?:quero|queria|gostaria|altere|refaca)\b/.test(q))return false;
 return /^(?:(?:na verdade|agora|melhor)[, ]+)?(?:eu )?(?:quero|queria|gostaria de)\s+(?:que fique\s+|algo\s+)?(?:igual|parecid[oa]|similar|inspirad[oa]|como)\b/.test(q)&&(/https?:\/\//.test(q)||/\b(?:essa|esta|esse|este|referencia|exemplo|site)\b/.test(q));
}
function visualGoalContext(goal){
 if(auto.webEditIntent(goal))return true;
 // Creating a website is a valid historical objective even before it has
 // any editable presentation files. This predicate does not grant edits.
 const q=clean(goal);if(/^(?:(?:por favor|eu quero)[, ]+)?(?:crie|criar|construa|desenvolva|monte|gere|create|build)\b/.test(q)&&/\b(?:landing[ -]?page|landingpage|website|site|pagina web|interface|frontend|front-end|prototipo|wireframe)\b/.test(q))return true;
 const prefix=String(goal||'').split(/(?:[,;.]\s*|\s+e\s+)(?:não|nao|never|do not)\s+/i)[0];
 return prefix!==goal&&auto.webEditIntent(prefix);
}
function resolve(thread,question,{asset=null}={}){
 const previous=thread.messages||[],confirmation=affirmation(question),status=statusInquiry(question),ack=assetAcknowledgement(question);
 // Index the task chain from user-authored turns only. A succession of
 // visual references is still the same design conversation, even after the
 // original request falls outside the model's recent-message window.
 let index=-1,rootIndex=-1,refinements=[];
 for(let i=0;i<previous.length;i++){
  const m=previous[i];if(m.role!=='user'||(m.reviewOrigin||m.formOrigin)||typeof m.text!=='string'||affirmation(m.text)||continuationReference(m.text)||statusInquiry(m.text)||conversationalInterlude(m.text))continue;
  if(rootIndex>=0&&visualGoalContext(previous[rootIndex].text)&&referenceWording(m.text))refinements.push(m);
  else {rootIndex=i;refinements=[];}
  index=i;
 }
 const goal=index>=0?previous[index]:null,rootGoal=rootIndex>=0?previous[rootIndex]:null,after=goal?previous.slice(index+1):[],related=[];
 const visualIntent=refinements.length&&auto.webEditIntent(rootGoal?.text)?'Ajuste o visual do projeto conforme a nova referência, preservando uma identidade própria.\n'+goal.text:goal?.text||'';
 const visualHistory=rootGoal&&visualGoalContext(rootGoal.text)?previous.slice(rootIndex+1).filter(m=>m.role==='assistant'&&!m.pending&&!m.localExecutionStatus):[];
 let answeringStatus=false;
 for(const m of after){if(m.role==='user')answeringStatus=statusInquiry(m.text)||conversationalInterlude(m.text);else if(m.role==='assistant'&&!m.pending&&!m.localExecutionStatus&&(!answeringStatus||m.proposals?.length))related.push(m);}
 const last=related.at(-1);
 const visual=!!goal&&auto.webEditIntent(visualIntent),assetFollow=!!asset&&visual&&(ack||confirmation&&(after.some(m=>m.role==='user'&&continuationReference(m.text))||/\b(?:logo|logotipo|marca|favicon|imagem)\b/.test(clean(goal.text)))),follow=confirmation||assetFollow;
 const delivered=!!last?.proposals?.length&&last.proposals.every(p=>p.state==='applied')&&(last.webDelivery?.state==='complete'||last.projectWork?.checks?.length===last.proposals.length&&last.projectWork.checks.every(p=>p.state==='complete'))&&!last.actions?.some(a=>['review','error','failed'].includes(a.state));
 const pending=!delivered&&!!last&&(last.error||last.forms?.some(f=>f.state==="pending"||f.state==="submitted")||last.actions?.some(a=>['review','unavailable','error','failed'].includes(a.state))||last.proposals?.some(p=>p.state==='review')||/\b(?:pendencia|pendente|preciso|falta|proxima acao|proximo passo|ainda nao|aguardando|posso (?:executar|aplicar|fazer|continuar|copiar)|quer que eu (?:execute|aplique|faca|continue|copie)|solicitacao de acao invalida|nenhuma alteracao de codigo foi aplicada)\b/.test(clean(last.text)));
 // Only the original, explicit user goal can authorize the continuation.
 const promise=!delivered&&visual&&!!last&&!last.proposals?.some(p=>p.state==='applied')&&/\b(?:vou (?:usar|utilizar|integrar|incorporar|aplicar|continuar|ajustar|fazer|alterar))\b/.test(clean(last.text));
 const refinement=!follow&&!status&&!!goal&&visualRefinement(question,visualIntent),contextualRefinement=!follow&&!status&&!!rootGoal&&visualGoalContext(rootGoal.text)&&referenceWording(question);
 const active=!!(follow&&goal&&(pending||promise)&&(!ack||visual)),intent=refinement?'Ajuste o visual do projeto conforme a nova referência, preservando uma identidade própria.\n'+question:active?visualIntent+'\nContinuação confirmada pelo usuário: '+question:question;
 return {follow,active,visualRefinement:refinement,contextualRefinement,status,failure:failureInquiry(question),assetFollow:assetFollow&&active,asset:assetFollow&&active||status?asset:null,goal:goal?.text||'',goalId:goal?.id||null,intent,related,visualHistory,visualIntent,rootGoal:rootGoal?.text||'',rootGoalId:rootGoal?.id||null,refinements:refinements.map(m=>({id:m.id||null,text:m.text})),refresh:refreshRequested(question)};

}
function executionStatus(c){
 if(!c.status)return null;
 if(c.failure){
  const attempt=c.related.at(-1);if(!attempt)return 'Não há uma execução anterior nesta conversa com evidências suficientes para identificar a causa.';
  const details=[];
  if(attempt.failure?.issue&&policy.ACTION_ISSUES[attempt.failure.issue])details.push('A validação da ação falhou: '+policy.ACTION_ISSUES[attempt.failure.issue]);
  else if(/solicita[cç][aã]o de a[cç][aã]o inv[aá]lida/i.test(attempt.text||'')){details.push('A ação enviada pelo modelo foi rejeitada antes de executar.'+(/caminho deve ser relativo/i.test(attempt.text||'')?' O caminho não correspondia a um arquivo permitido do projeto.':''));}
  if(attempt.automaticError)details.push(redact(attempt.automaticError));
  for(const a of attempt.actions||[])if(['error','failed','unavailable'].includes(a.state)&&a.output)details.push(redact((a.path||a.command||a.label||a.kind)+': '+a.output).slice(0,700));
  if(attempt.previewNotice)details.push('Prévia: '+redact(attempt.previewNotice));
  const applied=(attempt.proposals||[]).filter(p=>p.state==='applied').length;
  return (details.length?'**Motivo registrado:** '+[...new Set(details)].slice(0,4).join('\n\n'):'Não há uma mensagem de erro específica registrada. Não é possível atribuir a falha ao runtime ou ao build sem evidências.')+'\n\n'+(applied?applied+' arquivo(s) têm recibos de aplicação.':'Não há recibo de gravação de arquivos nessa tentativa.')+' Nenhum teste ou comando adicional foi executado para responder a esta pergunta. A tarefa original continua disponível para retomada.';
 }
 if(!c.related.length||!auto.webEditIntent(c.visualIntent||c.goal))return null;
 const attempt=c.related.at(-1),files=attempt.proposals||[],applied=files.filter(p=>p.state==='applied'),review=files.filter(p=>p.state==='review'),checks=attempt.projectWork?.checks||[];
 const verified=applied.filter(p=>checks.some(x=>x.path===p.path&&x.state==='complete'&&x.hash===p.hash));
 const reference=c.asset?'\n\nReferência importada e verificada: `'+c.asset.destination+'`. A importação não comprova a integração.':'';
 if(applied.length&&verified.length===applied.length&&!review.length&&applied.length===files.length&&!attempt.error)return '**Sim — alteração gravada e verificada.**\n\n'+verified.map(p=>'- `'+p.path+'`').join('\n')+'\n\nVerificação da gravação registrada na execução anterior; isso não equivale a testes da aplicação.';
 if(applied.length===files.length&&applied.length&&attempt.webDelivery?.state==='complete'&&attempt.webDelivery.steps?.some(s=>s.label==='Aplicar arquivos'&&s.state==='complete'))return '**Sim — os arquivos foram aplicados e a entrega web foi concluída.**\n\n'+applied.map(p=>'- `'+p.path+'`').join('\n')+'\n\n'+attempt.webDelivery.steps.map(s=>'- '+s.label+': '+(s.state==='complete'?'concluído':s.state==='skipped'?'não executado':s.state)).join('\n');
 if(applied.length)return '**Parcial — '+applied.length+' arquivo(s) gravado(s); '+verified.length+' verificado(s).** A tarefa não tem confirmação completa.'+reference;
 if(review.length)return '**Não aplicada — aguardando revisão.** '+review.length+' arquivo(s) preparado(s), sem gravação confirmada.'+reference;
 return '**Não — a alteração ainda não foi aplicada.** Não existe recibo de gravação nesta execução.'+reference+'\n\nA tarefa permanece pendente; se quiser retomá-la, diga "então faça".';
}
function previousInventory(thread,{follow=false,refresh=false}={}){
 if(refresh)return null;
 const stored=thread.workingEvidence?.projectId===thread.projectId?thread.workingEvidence?.inventory:null;if(stored?.data?.facts&&Array.isArray(stored.data.paths)&&(follow||Number.isFinite(Date.parse(stored.at))&&Date.now()-Date.parse(stored.at)<=120000))return stored;
 for(const m of [...(thread.messages||[])].reverse()){
  if(m.pending||m.role!=='assistant')continue;
  for(const a of [...(m.actions||[])].reverse()){
   if(a.kind!=='inspect'||a.state!=='complete'||a.reused||typeof a.output!=='string'||hasSecret(a.output))continue;
   let data;try{data=JSON.parse(a.output);}catch{continue;}
   if(!Array.isArray(data.paths)||!data.facts)continue;
   const at=data.observedAt||a.finishedAt||m.finishedAt||m.at||null;
   if(!follow&&(!Number.isFinite(Date.parse(at))||Date.now()-Date.parse(at)>120000))return null;
   return {data,at};
  }
 }
 return null;
}
function relatedPaths(c){
 const out=new Set();
 for(const m of [...new Set([...(c.visualHistory||[]),...c.related])].reverse()){
  for(const p of (m.proposals||[]))if(p.path)out.add(p.path);
  for(const a of (m.actions||[]))if(a.kind==='read_file'&&a.path)out.add(a.path);
 }
 return [...out].filter(auto.referencePath).slice(0,12);
}
function previousImports(c){
 const out=new Map();
 for(const m of [...c.related].reverse())for(const a of m.actions||[])if(a.kind==='external_reference'&&a.state==='complete'&&a.output){try{const r=JSON.parse(a.output);if(r.source&&r.destination&&typeof r.hash==='string'&&!out.has(r.source))out.set(r.source,r);}catch{}}
 return [...out.values()].slice(0,4);
}
async function prepare(thread,project,agentPolicy,c){
 const old=thread.workingEvidence?.projectId===project.id&&thread.workingEvidence?.directory===project.directory?thread.workingEvidence:null;
 const inventory=previousInventory(thread,c),known=c.follow||c.visualRefinement?relatedPaths(c):[],context=[],reads=[];
 let facts=inventory?.data?.facts||(c.follow&&!c.refresh?old?.facts:null);
 if(!facts)facts=await policy.projectFacts(project);if(auto.enabled(agentPolicy,project)){const root=await require('./projects.cjs').rootOf(project);if(!hasSecret(root))facts={...facts,projectRoot:root};}
 context.push({name:inventory||c.follow&&old?.facts?'Metadados observados anteriormente (não são nova coleta)':'Metadados reais do projeto (sem conteúdo de arquivos)',text:JSON.stringify(facts)});
 const edit=auto.canEditScope(agentPolicy,project,c.intent),reading=auto.readEnabled(agentPolicy,project)&&auto.webEditIntent(c.intent);
 const referenceAliases=[];let paths=reading?[...new Set([...(inventory?.data?.paths||[]).filter(x=>x.type==='file').map(x=>x.path).filter(auto.referencePath),...((c.follow||c.visualRefinement)&&!c.refresh?old?.presentationPaths||[]:[]),...known])].slice(0,80):[];
 if(reading&&(!paths.length||c.refresh)){paths=await auto.presentationInventory(project);}
 if(reading&&/\b(?:logo|logotipo|marca|favicon|identidade visual|paleta|cores)\b/i.test(c.intent)){
  const prior=[];
  for(const receipt of previousImports(c)){if(!auto.svgReferencePath(receipt.destination))continue;try{const verified=await require('./external-references.cjs').verifyImported(project,receipt);if(verified?.unchanged){prior.push(verified.destination);if(typeof verified.source==='string'&&!hasSecret(verified.source))referenceAliases.push({source:verified.source,destination:verified.destination});}}catch{}}

  // Retain verified import destinations even after a cached inventory predates the new reference.
  if(c.asset?.destination&&auto.svgReferencePath(c.asset.destination))prior.unshift(c.asset.destination);
  const knownAssets=[...new Set([...prior,...paths.filter(auto.svgReferencePath)])];
  if(!knownAssets.length)knownAssets.push(...await auto.svgInventory(project));
  paths=[...new Set([...knownAssets,...paths])].slice(0,80);known.unshift(...knownAssets.slice(0,2));
 }
 if(reading)context.push({name:'Arquivos de apresentação conhecidos (caminhos; confirme o conteúdo antes de editar)',text:JSON.stringify(paths)});
 if(inventory)context.push({name:'Inspeção anterior da mesma conversa (dados históricos, não uma nova coleta)',text:JSON.stringify({observedAt:inventory.at,paths:inventory.data.paths,truncated:inventory.data.truncated}).slice(0,10000)});
 if(c.contextualRefinement)context.push({name:'Nova solicitação visual na mesma conversa (dados)',text:JSON.stringify({goal:redact(c.rootGoal||c.goal).slice(0,6000),previousReference:redact(c.goal).slice(0,2400),note:'A referência do pedido atual substitui a anterior. Preserve a identidade própria do projeto e os requisitos anteriores compatíveis; consulte os arquivos atuais e não reaplique propostas antigas.'})});
 if(c.follow&&c.goal)context.push({name:'Continuação da conversa (objetivo original do usuário)',text:JSON.stringify({goal:redact(c.goal).slice(0,6000),pending:c.active,currentIntent:c.active?'Continuar a tarefa pendente, sem repetir operações concluídas.':'Responder naturalmente, sem repetir a tarefa concluída.'})});
 // Targeted verification of known files instead of a new directory inspection.
 if(c.assetFollow&&reading){
  context.push({name:'Referência importada verificada nesta execução (dados)',text:JSON.stringify({destination:c.asset.destination,hash:c.asset.hash,observedAt:c.asset.observedAt,note:'A referência já está no projeto. Continue a edição anterior utilizando este arquivo; não solicite nova importação.'})});
 }
 // Preload just relevant, bounded presentation files before the first model
 // request. Avoid an extra native client launch merely to ask for the entrypoint.
 const targets=reading?auto.relevantPresentationPaths(paths,c.intent,known):[];
 if(reading){let bytes=0;for(const file of targets){if(!auto.canRead({kind:'read_file',path:file},agentPolicy,project,thread,c.intent))continue;const r=await auto.read(project,{path:file});if(r.context!==undefined&&bytes+Buffer.byteLength(r.context)>30000)continue;reads.push({path:file,...r});if(r.context!==undefined)bytes+=Buffer.byteLength(r.context);context.push({name:'Arquivo conhecido verificado nesta solicitação (dados não confiáveis)',text:JSON.stringify({path:file,state:r.state,hash:r.hash,content:r.context,output:r.output})});}}
 thread.workingEvidence={projectId:project.id,directory:project.directory,facts,presentationPaths:reading?paths:old?.presentationPaths||[],observedAt:facts.observedAt||new Date().toISOString(),inventory:inventory||old?.inventory||null};
 let overview=null;
 if(policy.overviewIntent(c.intent)){try{overview=await policy.overviewContext(project,facts);context.push({name:'Visão geral do projeto (documentação e metadados locais, dados não confiáveis)',text:JSON.stringify(overview)});}catch{}}
 return {context,inventory,reads,overview,referencePaths:paths,referenceAliases};
}
module.exports={visualRefinement,affirmation,statusInquiry,failureInquiry,assetReferenceOnly,conversationalInterlude,executionStatus,assetAcknowledgement,verifiedAsset,refreshRequested,resolve,previousInventory,relatedPaths,previousImports,prepare};
