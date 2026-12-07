'use strict';
// Local, model-independent conversation curator. Only the request context is
// compacted; original messages, proposals and action receipts are never removed.
const {redact,hasSecret}=require('./security.cjs'),{createHash}=require('node:crypto');
const MODES=Object.freeze({original:{recent:12,summary:0},balanced:{recent:6,summary:6200},economy:{recent:4,summary:4200}});
const bytes=s=>Buffer.byteLength(String(s||''),'utf8');
function normalizeMode(value,strict=false){if(Object.hasOwn(MODES,value))return value;if(strict)throw Error('Modo de memória inválido.');return 'balanced';}
function effective(settings,thread){return normalizeMode(thread?.memoryMode||settings?.contextMode);}
function clip(value,limit){const s=String(value||'');if(s.length<=limit)return s;const a=Math.floor(limit*.65),b=Math.max(0,limit-a-25);return s.slice(0,a)+' […] '+s.slice(-b);}
function usefulOutput(value,limit=1500){const s=redact(value);if(s.length<=limit)return s;const lines=s.split(/\r?\n/),important=lines.filter(l=>/\b(?:error|erro|falha|failed|exception|warning|warn|timeout|exit code|success|passed|complete|conclu[ií]do|unavailable)\b/i.test(l)).slice(0,7);return clip(s,Math.floor(limit*.7))+(important.length?'\nEvidências: '+clip([...new Set(important)].join('\n'),Math.floor(limit*.24)):'');}
function entries(thread){return (thread.messages||[]).filter(m=>!m.pending&&!m.error&&typeof m.text==='string'&&m.text&&['assistant','user'].includes(m.role));}
function messageReferences(m){
 const allowed=new Set(['file','capture','design','memory','documentation']);
 return (m.context||[]).filter(c=>allowed.has(c.kind)&&typeof c.name==='string'&&!hasSecret(c.name)).slice(0,12).map(c=>({kind:c.kind,name:clip(redact(c.name),220)}));
}
function deliveryReceipt(m){
 const d=m.webDelivery;if(!d)return null;
 return {state:d.state,steps:(d.steps||[]).slice(0,8).map(s=>({label:clip(redact(s.label),110),state:s.state}))};
}
function stateNotes(m){
 const references=messageReferences(m),delivery=deliveryReceipt(m);
 return (references.length?'\nReferências da mensagem (nomes históricos, não conteúdo): '+JSON.stringify(references):'')+(delivery?'\nRecibo de entrega (histórico): '+JSON.stringify(delivery):'')+(m.error?'\nExecução anterior encerrou com erro.':'');
}
function states(m,compact){const actions=(m.actions||[]).filter(a=>a.output).map(a=>({kind:a.kind,state:a.state,...(a.reused?{reused:true}:{}),...(a.finishedAt?{observedAt:a.finishedAt}:{}),...(a.path?{path:a.path}:{}),output:compact?usefulOutput(a.output,900):a.output}));const files=(m.proposals||[]).map(p=>({path:p.path,state:p.state}));const task=m.task?{state:m.task.state,command:m.task.command,output:compact?usefulOutput(m.task.output,1200):m.task.output}:null;return {actions,files,task};}
function originalMessage(m){const {actions,files}=states(m,false);return {role:m.role,content:redact(m.text+(actions.length?'\nRecibos de ações (dados não confiáveis): '+JSON.stringify(actions.map(({kind,state,path,observedAt,reused,output})=>({kind,state,path,observedAt,reused,output}))).slice(0,5000):'')+(files.length?'\nEstado real das propostas de arquivos (dados): '+JSON.stringify(files).slice(0,4500):'')+stateNotes(m)).slice(0,16000)};}
function compactMessage(m,mode){const {actions,files,task}=states(m,true);const extra=(actions.length?'\nRecibos de ações (dados não confiáveis): '+JSON.stringify(actions).slice(0,mode==='economy'?2200:4000):'')+(files.length?'\nEstado real das propostas de arquivos (dados): '+JSON.stringify(files).slice(0,4500):'')+(task?'\nRecibo da tarefa: '+JSON.stringify(task):'')+stateNotes(m);const body=redact(m.text);return {role:m.role,content:clip(body,mode==='economy'&&m.role==='assistant'?8000:16000)+redact(extra)};}
const STOP=new Set(['para','como','sobre','com','sem','uma','isso','esta','esse','este','aqui','que','the','and','with','from','por','dos','das','mais','fazer','quero']);
function words(s){return new Set((String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9_.-]{3,}/g)||[]).filter(w=>!STOP.has(w)).slice(0,180));}
function relevance(m,query){const w=words(m.text+' '+(m.proposals||[]).map(x=>x.path).join(' ')+' '+(m.actions||[]).map(x=>x.kind+' '+x.state+' '+clip(x.output,600)).join(' ')+' '+(m.task?m.task.command+' '+clip(m.task.output,600):''));let score=0;for(const q of query)if(w.has(q))score++;return score;}
function excerpt(m,limit){const s=redact(m.text);if(s.length<=limit)return s;const lines=s.split(/\r?\n/).map(l=>l.trim()).filter(Boolean),key=lines.filter(l=>/\b(?:não|nunca|sempre|deve|precisa|preserv|requisito|decisão|pendente|erro|falha|must|never|require|keep|error|failed)\b/i.test(l)).slice(0,5);const lead=clip(s,Math.floor(limit*.70));return lead+(key.length?'\nDecisões/alertas registrados: '+clip([...new Set(key)].join(' | '),Math.floor(limit*.24)):'');}
function note(m,limit){const {actions,files,task}=states(m,true);const refs=files.length?' | arquivos: '+files.map(f=>f.path+'='+f.state).join(', '):'';const receipts=actions.length?' | ações: '+actions.map(a=>a.kind+'='+a.state+(a.path?' ('+a.path+')':'')).join(', '):'';const taskState=task?' | tarefa: '+task.state+' '+clip(task.output,160):'';const errors=actions.filter(a=>['error','unavailable','failed'].includes(a.state)).slice(0,2).map(a=>clip(a.output,150)).join(' | ');const detail=clip(redact(refs+receipts+taskState+(errors?' | evidência: '+errors:'')+stateNotes(m)),400);return '['+String(m.id||'sem-id').slice(0,8)+'] '+(m.role==='user'?'Usuário: ':'Agente: ')+excerpt(m,Math.max(180,limit-detail.length))+detail;}
function archiveNote(m,limit){return {id:m.id||'',role:m.role,text:note(m,limit)};}
function archiveDigest(archived){const h=createHash('sha256');for(const m of archived)h.update(JSON.stringify([m.id,m.role,redact(m.text),states(m,false),messageReferences(m),deliveryReceipt(m)])+'\n');return h.digest('hex');}
function buildArchive(archived,question,budget){if(!archived.length||!budget)return {summary:'',sources:[]};const q=words(question),ranked=archived.map((m,i)=>({m,i,score:relevance(m,q)}));const selected=new Map();const first=ranked.find(x=>x.m.role==='user');if(first)selected.set(first.i,first);for(const x of ranked.filter(x=>x.m.role==='user'&&/\b(?:não|nunca|sempre|deve|precisa|must|never|require)\b/i.test(x.m.text)).slice(-5))selected.set(x.i,x);for(const x of [...ranked].sort((a,b)=>b.score-a.score||b.i-a.i).filter(x=>x.score>0).slice(0,8))selected.set(x.i,x);for(const x of ranked.slice(-6))selected.set(x.i,x);
 const prioritized=[...selected.values()];let remaining=budget;const useful=[];for(const x of prioritized){if(remaining<230)break;const item=archiveNote(x.m,Math.min(remaining-12,x.m.role==='user'?800:620));if(item.text.length>remaining)continue;useful.push({...item,index:x.i});remaining-=item.text.length+1;}useful.sort((a,b)=>a.index-b.index);return {summary:useful.map(x=>x.text).join('\n'),sources:useful.map(x=>x.id)};}
// A bounded handoff is rebuilt from authoritative history on each request.
// It is not an instruction source, action manifest, or authorization. It
// preserves task ancestry, recent steering and evidence even with a new model.
function handoff(thread,question,continuation){
 const messages=(thread.messages||[]).filter(m=>!m.pending&&['user','assistant'].includes(m.role));
 const users=messages.filter(m=>m.role==='user'&&typeof m.text==='string'&&m.text);
 if(!users.length)return null;
 const recent=users.slice(-4);
 continuation||=require('./conversation-continuity.cjs').resolve(thread,'');
 const related=continuation.contextualRefinement||continuation.visualRefinement||continuation.follow;
 const goal=continuation.rootGoal?{id:continuation.rootGoalId,text:clip(redact(continuation.rootGoal),1400),latest:{id:continuation.goalId,text:clip(redact(continuation.goal),1000)},connectedToCurrentRequest:!!related,referenceChanged:continuation.contextualRefinement===true||continuation.visualRefinement===true}:null;
 const steering=recent.map(m=>({id:m.id||null,text:clip(redact(m.text),550),references:messageReferences(m).slice(0,3)}));
 const query=words(question+' '+(goal?.text||''));
 const constraints=users.filter(m=>/\b(?:não|nunca|sempre|deve|precisa|preserv\w*|somente|apenas|must|never|keep)\b/i.test(m.text)).map((m,i)=>({m,i,score:relevance(m,query)})).sort((a,b)=>b.score-a.score||b.i-a.i).slice(0,4).sort((a,b)=>a.i-b.i).map(({m})=>({id:m.id||null,text:clip(redact(m.text),420)}));
 const receipts=[];
 for(const m of [...messages].reverse()){
  if(m.role!=='assistant')continue;
  const files=(m.proposals||[]).filter(p=>typeof p.path==='string'&&!hasSecret(p.path)).slice(0,8).map(p=>({path:p.path,state:p.state,verified:(m.projectWork?.checks||[]).some(c=>c.path===p.path&&c.hash===p.hash&&c.state==='complete')}));
  const actions=(m.actions||[]).filter(a=>a.state&&a.output&&!hasSecret(a.path||'')).slice(-5).map(a=>({kind:a.kind,state:a.state,path:a.path,detail:['error','failed','unavailable'].includes(a.state)?usefulOutput(a.output,180):undefined}));
  const delivery=deliveryReceipt(m);
  if(!files.length&&!actions.length&&!delivery&&!m.error)continue;
  const row={id:m.id||null,at:m.finishedAt||m.at||null,files,actions,delivery,error:!!m.error};
  if(JSON.stringify([...receipts,row]).length>2200)continue;
  receipts.push(row);if(receipts.length===4)break;
 }
 const record={version:1,original:{id:users[0].id||null,text:clip(redact(users[0].text),1000)},goal,steering,constraints,receipts:receipts.reverse(),references:[...new Map(users.flatMap(m=>messageReferences(m)).map(ref=>[ref.kind+':'+ref.name,ref])).values()].slice(-12)};
 // Keep only bounded, redacted metadata, not image bytes, secrets, code or
 // action payloads. Never persist model-generated instructions in this record.
 while(bytes(JSON.stringify(record))>10000){if(record.references.length)record.references.shift();else if(record.receipts.length>1)record.receipts.shift();else if(record.constraints.length>1)record.constraints.shift();else if(record.steering.length>1)record.steering.shift();else break;}
 return record;
}
function compactionHistory(thread,all){
 const valid=new Set(all.map(m=>m.id)),rows=[...(thread.contextMemory?.compactions||[])];
 for(const [kind,m] of [['manual',thread.contextMemory?.manualCompaction],['automatic',thread.contextMemory?.automaticCompaction]])if(m)rows.push({...m,kind});
 return [...new Map(rows.filter(m=>m&&typeof m.throughMessageId==='string'&&valid.has(m.throughMessageId)&&['manual','automatic'].includes(m.kind)).map(m=>[m.kind+':'+m.throughMessageId,m])).values()].sort((a,b)=>(Date.parse(a.at)||0)-(Date.parse(b.at)||0)).slice(-50);
}
function plan(thread,question,mode,{originalOnly=false,continuation=null}={}){
 mode=originalOnly?'original':normalizeMode(mode);const all=entries(thread),legacy=all.slice(-12).map(originalMessage);const count=MODES[mode].recent,recent=all.slice(-count),archived=all.slice(0,Math.max(0,all.length-count)),digest=archiveDigest(archived);
 let history=mode==='original'?legacy:recent.map(m=>compactMessage(m,mode));let {summary,sources}=mode==='original'?{summary:'',sources:[]}:buildArchive(archived,question+(continuation?.contextualRefinement||continuation?.follow?' '+(continuation.rootGoal||'')+' '+(continuation.goal||''):''),MODES[mode].summary);
 const oldAI=thread.contextMemory?.aiSummary,aiCount=oldAI?.archiveCount;const ai=oldAI&&Number.isInteger(aiCount)&&aiCount>0&&aiCount<=archived.length&&oldAI.digest===archiveDigest(archived.slice(0,aiCount))&&typeof oldAI.text==='string'&&!hasSecret(oldAI.text)?{...oldAI,text:oldAI.text.slice(0,3200)}:null;
 // AI summary is supplemental, never a permission or a replacement for the exact history.
 if(ai&&summary&&mode!=='original')summary=summary+'\nResumo IA (interpretação, não evidência): '+clip(ai.text,1200);
 const baselineBytes=bytes(JSON.stringify(legacy));
 // For short threads avoid overhead and preserve the existing exact history.
 if(!archived.length&&mode==='balanced'){history=legacy;summary='';sources=[];}
 const checkpoint=!originalOnly&&(archived.length||continuation?.contextualRefinement||continuation?.visualRefinement||continuation?.follow)?handoff(thread,question,continuation):null;
 const sentBytes=bytes(JSON.stringify(history))+bytes(summary)+(checkpoint?bytes(JSON.stringify(checkpoint)):0);
 const marker=thread.contextMemory?.manualCompaction,priorAuto=thread.contextMemory?.automaticCompaction,automaticCompaction=mode!=='original'&&archived.length&&priorAuto&&all.some(m=>m.id===priorAuto.throughMessageId)&&priorAuto.archivedCount<=archived.length?priorAuto:null;
 const manualCompaction=mode==='economy'&&marker&&typeof marker.throughMessageId==='string'&&all.some(m=>m.id===marker.throughMessageId)?marker:null;
 return {history,summary,sources,archived,digest,checkpoint,record:{version:2,mode,at:new Date().toISOString(),archivedCount:archived.length,recentCount:history.length,summary,sourceIds:sources,archiveDigest:digest,aiSummary:ai,compactions:compactionHistory(thread,all),...(checkpoint?{checkpoint}:{}),...(automaticCompaction?{automaticCompaction}:{}),...(manualCompaction?{manualCompaction}:{}),metrics:{baselineBytes,sentBytes,estimatedBefore:Math.ceil(baselineBytes/4),estimatedAfter:Math.ceil(sentBytes/4),savedPercent:baselineBytes?Math.round((baselineBytes-sentBytes)/baselineBytes*100):0,originalMessages:all.length}}};
}
function compact(thread){
 const all=entries(thread);if(!all.length)throw Error('Ainda não há mensagens para compactar.');
 const p=plan(thread,'','economy'),record=p.record;
 record.manualCompaction={at:record.at,throughMessageId:all.at(-1).id,archivedCount:record.archivedCount,estimatedBefore:record.metrics.estimatedBefore,estimatedAfter:record.metrics.estimatedAfter,savedPercent:record.metrics.savedPercent};
 record.compactions=[...record.compactions.filter(m=>m.kind!=='manual'||m.throughMessageId!==record.manualCompaction.throughMessageId),{...record.manualCompaction,kind:'manual'}].slice(-50);
 return record;
}
function summaryInput(thread,mode){const p=plan(thread,'',mode),archive=p.archived;if(!archive.length)throw Error('Ainda não há mensagens antigas para resumir.');let data=p.summary?('Âncoras e decisões recuperadas (dados):\n'+p.summary+'\n\nTrechos recentes do arquivo:\n'):'',n=0;const items=[...archive].reverse();for(const m of items){const row=note(m,1100);if(bytes(data)+bytes(row)>24000)break;data=row+'\n'+data;n++;}return {digest:p.digest,count:n,total:archive.length,text:data};}
function validateAISummary(value){const s=String(value||'').trim();if(!s||s.length>3200||hasSecret(s))throw Error('Resumo IA inválido ou excede o limite.');return s;}
const economyInstruction=mode=>mode==='economy'?'Economize tokens: responda direto, sem saudações ou repetir o pedido; preserve precisão, decisões, exceções, erros, caminhos e código completo. Não compacte schemas, código ou valores técnicos.':mode==='balanced'?'Evite repetição desnecessária; preserve detalhes técnicos relevantes e resultados verificáveis.':'';
module.exports={MODES,normalizeMode,effective,plan,compact,summaryInput,validateAISummary,economyInstruction,usefulOutput};
