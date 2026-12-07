'use strict';
const {id,sha,hasSecret,redact}=require('./security.cjs'),{ROLES}=require('./specialists.cjs');
const DEFAULT_MESSAGE='O modelo atingiu um limite de utilização configurado. Consulte Consumo e faturamento para verificar o motivo e selecionar outro provedor.';
const initial=()=>({message:DEFAULT_MESSAGE,action:'stop',fallbacks:[],rules:{},assignments:{},mcpExternal:false});
const number=(v,max)=>{if(v===null||v===''||v===undefined)return null;const n=Number(v);if(!Number.isFinite(n)||n<0||n>max)throw Error('Limite ou tarifa inválida.');return n;};
function normalize(raw,data,{strict=false}={}){
 const value={...initial(),...(raw||{})},ids=new Set((data.providers||[]).map(p=>p.id)),rules={},assignments={};
 if(strict&&(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!Object.hasOwn(initial(),k))))throw Error('Configuração de consumo inválida.');
 if(!['stop','fallback'].includes(value.action))throw Error('Selecione parar ou trocar o modelo.');
 if(typeof value.message!=='string'||!value.message.trim()||value.message.length>1000||hasSecret(value.message))throw Error('Mensagem de limite inválida.');
 if(!Array.isArray(value.fallbacks)||value.fallbacks.length>20)throw Error('Lista de fallback inválida.');
 const fallbacks=[...new Set(value.fallbacks.filter(pid=>ids.has(pid)))];
 if(strict&&value.fallbacks.some(pid=>!ids.has(pid)))throw Error('Provedor alternativo não cadastrado.');
 for(const [pid,r] of Object.entries(value.rules||{})){if(!ids.has(pid)){if(strict)throw Error('Provedor não cadastrado.');continue;}if(!r||typeof r!=='object'||Array.isArray(r)||strict&&Object.keys(r).some(k=>!['period','tokens','usd','inputPrice','outputPrice','action','fallbackId'].includes(k)))throw Error('Regra inválida.');
  if(r.period!==undefined&&!['daily','monthly'].includes(r.period))throw Error('Período inválido.');
  if(r.action!==undefined&&!['inherit','stop','fallback'].includes(r.action))throw Error('Ação inválida.');
  if(r.fallbackId&&(!ids.has(r.fallbackId)||r.fallbackId===pid))throw Error('Modelo alternativo inválido.');
  rules[pid]={period:r.period||'monthly',tokens:number(r.tokens,1e12),usd:number(r.usd,1e9),inputPrice:number(r.inputPrice,1e7),outputPrice:number(r.outputPrice,1e7),action:r.action||'inherit',fallbackId:r.fallbackId||''};
  if(rules[pid].usd!==null&&rules[pid].usd>0&&(rules[pid].inputPrice===null||rules[pid].outputPrice===null))throw Error('Informe as tarifas de entrada e saída para limitar custos estimados.');
 }
 for(const [role,pid] of Object.entries(value.assignments||{})){if(!Object.hasOwn(ROLES,role)||!ids.has(pid)){if(strict&&pid)throw Error('Especialista ou provedor inválido.');continue;}assignments[role]=pid;}
 return {message:value.message.trim(),action:value.action,fallbacks,rules,assignments,mcpExternal:value.mcpExternal===true};
}
function config(data){try{return normalize(data.settings?.aiBilling,data);}catch{return initial();}}
function revision(data){return sha(JSON.stringify(config(data)));}
function usage(raw){if(!raw||typeof raw!=='object')return null;const read=(...keys)=>{for(const k of keys){const n=raw[k];if(Number.isSafeInteger(n)&&n>=0)return n;}return null;};
 const input=read('input_tokens','prompt_tokens','promptTokenCount'),output=read('output_tokens','completion_tokens','candidatesTokenCount'),total=read('total_tokens','totalTokenCount');
 const cached=read('cached_input_tokens','cache_read_input_tokens','prompt_cache_hit_tokens')??raw.prompt_tokens_details?.cached_tokens??raw.input_tokens_details?.cached_tokens??null;
 if(input===null&&output===null&&total===null)return null;
 const extra=(Number.isSafeInteger(raw.cache_creation_input_tokens)?raw.cache_creation_input_tokens:0)+(Number.isSafeInteger(raw.cache_read_input_tokens)?raw.cache_read_input_tokens:0);return {input:input===null?null:input+extra,output,total:total??(input!==null&&output!==null?input+extra+output:null),cached:Number.isSafeInteger(cached)&&cached>=0?cached:null};
}
function classify(status,raw={}){
 const code=String(raw?.code||raw?.type||'').toLowerCase(),msg=String(raw?.message||'').toLowerCase();
 if(status===401||status===403||/authentication|invalid_api_key|unauthorized|permission_error/.test(code))return 'auth';
 if(status===402||/credit_balance_exhausted|insufficient_quota|spend_limit_exceeded|usage_limit_exceeded|insufficient_balance|billing_hard_limit|quota_exceeded/.test(code)||/credit balance|out of credits|insufficient (?:balance|credits)|usage limit|quota exceeded|spend limit/.test(msg))return 'quota';
 if(status===429||/rate_limit|too_many_requests/.test(code)||/rate limit|too many requests/.test(msg))return 'rate';
 if(status>=500||/overloaded|service_unavailable/.test(code))return 'unavailable';
 return 'unknown';
}
const reasonLabels={quota:'Créditos ou cota do provedor esgotados.',rate:'Limite temporário de requisições ou tokens do provedor.',auth:'Credencial inválida ou acesso negado.',unavailable:'Provedor temporariamente indisponível.',unknown:'Motivo não identificado.',local_limit:'Limite local de consumo atingido.'};
function providerError(status,raw,retryAfter=null){const kind=classify(status,raw),e=Error((status?'O provedor respondeu HTTP '+status+'. ':'')+reasonLabels[kind]);e.billingKind=kind;if(Number.isFinite(retryAfter)&&retryAfter>0)e.retryAt=new Date(Date.now()+Math.min(86400,retryAfter)*1000).toISOString();return e;}
function rows(data){return Array.isArray(data.aiUsage)?data.aiUsage:[];}
function within(row,period,now){return String(row.at||'').slice(0,period==='daily'?10:7)===now.toISOString().slice(0,period==='daily'?10:7);}
function totals(list){const out={requests:0,input:0,output:0,tokens:0,estimatedTokens:0,estimatedUsd:0,unknown:0,costKnown:0,errors:0};for(const x of list){if(x.attempted===false)continue;out.requests++;if(x.kind!=='complete')out.errors++;if(x.usage?.input!==null&&x.usage?.input!==undefined)out.input+=x.usage.input;if(x.usage?.output!==null&&x.usage?.output!==undefined)out.output+=x.usage.output;if(Number.isFinite(x.usage?.total))out.tokens+=x.usage.total;else{out.unknown++;out.estimatedTokens+=x.estimate||0;}if(Number.isFinite(x.estimatedUsd)){out.estimatedUsd+=x.estimatedUsd;out.costKnown++;}}return out;}
function status(data,pid,now=new Date()){
 const c=config(data),r=c.rules[pid]||{},list=rows(data).filter(x=>x.providerId===pid),t=totals(list.filter(x=>within(x,r.period||'monthly',now))),last=list.find(x=>x.attempted!==false);
 const cap=r.tokens!=null&&t.tokens+t.estimatedTokens>=r.tokens||r.usd!=null&&t.estimatedUsd>=r.usd;
 const observed=last&&Date.parse(last.at)>Date.parse(data.aiProviderReset?.[pid]||'1970-01-01'),providerBlocked=observed&&['quota','auth'].includes(last.kind),retry=observed&&last?.kind==='rate'&&Date.parse(last.retryAt||'')>now.getTime();
 return {...t,period:r.period||'monthly',rule:r,state:cap?'local_limit':providerBlocked?last.kind:retry?'rate':observed&&last?.kind==='complete'?'available':observed?last?.kind||'unknown':'unknown',lastAt:last?.at||null,retryAt:last?.retryAt||null,blocked:!!(cap||providerBlocked||retry)};
}
function publicState(data){const c=config(data),now=new Date(),list=rows(data),providers=(data.providers||[]).map(p=>({id:p.id,name:redact(p.name),kind:p.kind,model:redact(p.model||'Padrão do cliente'),...status(data,p.id,now),balance:data.aiProviderBalances?.[p.id]||null}));
 return {revision:revision(data),config:c,providers,totals:totals(list.filter(x=>within(x,'monthly',now))),history:list.slice(0,500),roles:Object.entries(ROLES).map(([id,r])=>({id,label:r.label})),period:'UTC'};}
function record(data,p,meta,messages,output,reported,e){
 const c=config(data),r=c.rules[p.id]||{},u=usage(reported),estimate=Math.ceil((JSON.stringify(messages||[]).length+String(output||'').length)/4),priceKnown=r.inputPrice!==null&&r.inputPrice!==undefined&&r.outputPrice!==null&&r.outputPrice!==undefined;
 const input=u?.input??Math.ceil(JSON.stringify(messages||[]).length/4),out=u?.output??Math.ceil(String(output||'').length/4);
 const receipt={id:id(),at:new Date().toISOString(),providerId:p.id,providerName:redact(p.name),model:redact(p.model||'Padrão do cliente'),projectId:meta.projectId||null,threadId:meta.threadId||null,runId:meta.runId||null,stageId:meta.stageId||null,role:meta.role||'chat',kind:e?(e.billingKind||'unknown'):'complete',attempted:!e?.billingStop,usage:u,estimate:u?.total!=null?null:e?0:estimate,estimatedUsd:priceKnown&&(!e||u)?(input*r.inputPrice+out*r.outputPrice)/1e6:null,...(e?.retryAt?{retryAt:e.retryAt}:{})};
 data.aiUsage=[receipt,...rows(data).filter(x=>Date.parse(x.at)>Date.now()-100*86400000)];return receipt;
}
function fallbackCandidates(data,pid){const c=config(data),r=c.rules[pid]||{},action=r.action&&r.action!=='inherit'?r.action:c.action;return action==='fallback'?[...new Set([r.fallbackId,...c.fallbacks].filter(p=>p&&p!==pid))]:[];}
function stopError(data,kind){const e=Error(config(data).message+' '+(reasonLabels[kind]||reasonLabels.unknown));e.billingKind=kind;e.billingStop=true;return e;}
function plan(data,patch){if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!['message','action','fallbacks','rules','assignments'].includes(k)))throw Error('Campos de configuração não permitidos.');const old=config(data);const rules={...old.rules};for(const [pid,r] of Object.entries(patch.rules||{}))rules[pid]={...rules[pid],...r};const next=normalize({...old,...patch,rules,assignments:{...old.assignments,...(patch.assignments||{})}},data,{strict:true});return {revision:revision(data),next};}
const TOOLS=[{name:'studio_ai_billing_read',description:'Consulta consumo, disponibilidade, regras e atribuições sem credenciais.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true}},{name:'studio_ai_billing_plan',description:'Valida proposta de configuração local de consumo e roteamento; não aplica nem altera faturamento externo.',inputSchema:{type:'object',properties:{patch:{type:'object',properties:{message:{type:'string'},action:{enum:['stop','fallback']},fallbacks:{type:'array',items:{type:'string'}},rules:{type:'object'},assignments:{type:'object'}},additionalProperties:false}},required:['patch'],additionalProperties:false},annotations:{readOnlyHint:true}}];
function tool(data,name,args={}){if(name===TOOLS[0].name&&Object.keys(args).length===0)return publicState(data);if(name===TOOLS[1].name&&Object.keys(args).length===1)return plan(data,args.patch);throw Error('Ferramenta de faturamento inválida.');}
function chatIntent(q){return /^\/faturamento(?:\s|$)/i.test(q);}
function parseChat(data,answer){const match=/^\s*```jubart-billing\s*\n([\s\S]*?)\n```\s*$/m.exec(answer);if(!match)return {text:answer};if(match[1].length>24000)throw Error('Proposta de faturamento excede o limite.');return {text:answer.replace(match[0],'').trim(),billingPlan:tool(data,'studio_ai_billing_plan',{patch:(()=>{const parsed=JSON.parse(match[1]);return parsed.patch||parsed;})()})};}
async function invoke(store,run,requested,messages,options={},meta={},onSwitch=()=>{}){
 const data=store.data,attempted=new Set();let p=requested;const origin=requested.id,candidates=()=>fallbackCandidates(data,origin).map(pid=>data.providers.find(x=>x.id===pid)).filter(x=>x&&!attempted.has(x.id)&&!status(data,x.id).blocked&&(!options.images?.length||require('./project-capture.cjs').supportsImage(x)));
 const next=(kind)=>{const alt=candidates()[0];if(!alt)throw stopError(data,kind);onSwitch(alt,kind,p);return alt;};
 for(;;){
  if(options.signal?.aborted)throw Error('Resposta interrompida.');
  attempted.add(p.id);const current=status(data,p.id);
  if(current.blocked){const blocked=stopError(data,current.state);record(data,p,meta,[],null,null,blocked);await store.save();p=next(current.state);continue;}
  let reported=null,partial='',answer;
  try{
   answer=await run(p,store.getSecret('provider:'+p.id),messages,{...options,onUsage:u=>{reported={...reported,...u};options.onUsage?.(u);},onText:t=>{partial=String(t||'');options.onText?.(t);}});
   record(data,p,meta,messages,answer,reported,null);await store.save();return answer;
  }catch(e){
   if(options.signal?.aborted){record(data,p,meta,messages,partial,reported,e);await store.save();throw e;}
   if(e.billingKind==='rate'&&!e.retryAt)e.retryAt=new Date(Date.now()+60000).toISOString();
   record(data,p,meta,messages,partial,reported,e);await store.save();
   if(['quota','rate','local_limit'].includes(e.billingKind)){
    if(!partial.trim())p=next(e.billingKind);else throw stopError(data,e.billingKind);
   }else throw e;
  }
 }
}
module.exports={initial,normalize,config,revision,usage,classify,providerError,reasonLabels,status,publicState,record,fallbackCandidates,stopError,plan,TOOLS,tool,chatIntent,parseChat,invoke};
