'use strict';
const {withClient}=require('./mcp.cjs');
const {redact,text,id,sha}=require('./security.cjs');
const ACTIONS={apply:'application.apply',create:'application.create'};
const safeId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,62}$/.test(value);
const safeToolNames=new Set(['infra_read','jubart_cli_help','jubart_cli_read','jubart_cli_plan','jubart_cli_execute','operation_status']);
function parseResult(result){
 let value=result?.structuredContent;
 if(!value){const part=result?.content?.find(c=>c.type==='text');try{value=JSON.parse(part?.text||'');}catch{throw Error('Retorno MCP inválido.');}}
 if(result?.isError){const action=Array.isArray(value?.missingActions)?value.missingActions.join(', '):'';throw Error('Operação MCP recusada.'+(action?' Permissão necessária: '+redact(action):' '+redact(value?.message||value?.error||'Confira permissões e o alvo.').slice(0,400)));}
 if(!value||typeof value!=='object')throw Error('Resposta MCP inválida.');
 return value;
}
async function client(config,key,work,options){if(config.kind!=='jubart')throw Error('Selecione uma instalação Jubart.');if(!key)throw Error('Cadastre uma chave Bearer Jubart.');return withClient(config,key,async(c,info)=>{
 const tools=info.capabilities?.tools?await c.list('tools/list','tools'):[];
 async function call(name,args){if(!safeToolNames.has(name))throw Error('Ferramenta não autorizada por esta integração.');const t=tools.find(x=>x.name===name);if(!t)throw Error('Ferramenta '+name+' não anunciada pela chave.');const schema=t.inputSchema;if(!schema||schema.type!=='object'||!schema.properties||Object.keys(args).some(k=>!Object.hasOwn(schema.properties,k))||(schema.required||[]).some(k=>!Object.hasOwn(args,k)))throw Error('Schema anunciado não é compatível com '+name+'.');for(const [k,v] of Object.entries(args)){const spec=schema.properties[k];if(spec.type==='string'&&typeof v!=='string'||spec.type==='array'&&!Array.isArray(v)||Array.isArray(spec.enum)&&!spec.enum.includes(v))throw Error('Parâmetro '+k+' não permitido pelo schema.');}return parseResult(await c.request('tools/call',{name,arguments:args}));}
 return work({call,tools,info});
 },options);}
function appSummary(a){return {id:a.id,name:redact(a.name||a.id),type:redact(a.type||''),domain:redact(a.domain||''),enabled:a.enabled===true,service:redact(a.service||''),revision:typeof a.revision==='string'?a.revision:null};}
function permission(context,help,tools,verb){const action=ACTIONS[verb],command=help?.commands?.find(x=>x.name==='app '+verb);return context?.capabilities?.scopes?.includes('execute')===true&&context?.capabilities?.actions?.includes(action)===true&&command?.available===true&&['jubart_cli_plan','jubart_cli_execute','operation_status'].every(n=>tools.some(x=>x.name===n));}
async function inventory(api){await api.call('infra_read',{resource:'guide'});const context=await api.call('infra_read',{resource:'context'});let help;try{if(api.tools.some(t=>t.name==='jubart_cli_help'))help=await api.call('jubart_cli_help',{});}catch{}
 const apps=Array.isArray(context.applications)?context.applications.filter(a=>safeId(a.id)).map(appSummary):[];
 return {context,help,apps,permissions:{apply:permission(context,help,api.tools,'apply'),create:permission(context,help,api.tools,'create')},observedAt:context.observedAt||new Date().toISOString()};
}
async function inspect(config,key,options){return client(config,key,async api=>{const inv=await inventory(api);return {apps:inv.apps,permissions:inv.permissions,observedAt:inv.observedAt,server:redact(api.info.serverInfo?.version||''),actions:inv.context.capabilities?.actions?.filter(a=>Object.values(ACTIONS).includes(a))||[],limitations:'A leitura abrange toda a instalação. A aplicação precisa ter seus arquivos disponíveis no host Jubart; MCP não envia o checkout local.'};},options);}
async function directory(config,key,app,options){if(!safeId(app))throw Error('Aplicação inválida.');return client(config,key,async api=>{const ctx=await api.call('infra_read',{resource:'context'});if(!ctx.applications?.some(a=>a.id===app))throw Error('Aplicação não encontrada.');const result=await api.call('infra_read',{resource:'app-directory',app});return redact(JSON.stringify(result,null,2)).slice(0,16000);},options);}
function argvFor(raw,inv){const verb=raw.verb;
 if(!Object.hasOwn(ACTIONS,verb)||!inv.permissions[verb])throw Error('A chave precisa de execute + '+(ACTIONS[verb]||'ação específica')+' e das ferramentas CLI anunciadas.');
 if(!safeId(raw.app))throw Error('Informe o ID da aplicação.');
 if(verb==='apply'){if(!inv.apps.some(a=>a.id===raw.app))throw Error('Aplicação não encontrada.');return ['app','apply',raw.app];}
 if(inv.apps.some(a=>a.id===raw.app))throw Error('Este ID já existe; selecione uma aplicação existente.');
 const name=text(raw.name,100),domain=String(raw.domain||'').trim(),directory=text(raw.directory,400),type=raw.type;
 if(!name||!['php','node','static'].includes(type)||!directory.startsWith('/')||!/^([A-Za-z0-9][A-Za-z0-9.-]{0,252}|\[?[a-fA-F0-9:]+\]?)$/.test(domain)||/[\x00-\x1f]/.test(directory))throw Error('Informe nome, domínio sem protocolo, tipo e caminho absoluto no Linux de destino.');
 const args=['app','create',raw.app,'--name',name,'--domain',domain,'--directory',directory,'--type',type,'--enable','--save-only'];
 if(type==='node'){const port=Number(raw.port);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Porta Node inválida.');args.push('--port',String(port));}
 if(type==='php'&&raw.documentRoot){const value=text(raw.documentRoot,200);if(!value.startsWith('/'))throw Error('Document root precisa ser absoluto no container.');args.push('--document-root',value);}
 if(type==='static'&&raw.buildDirectory){const value=text(raw.buildDirectory,200);if(value.startsWith('/')||value.split('/').includes('..'))throw Error('Pasta de build relativa ao projeto.');args.push('--build-directory',value);}
 const help=inv.help.commands.find(x=>x.name==='app create');const flags=new Set(help.flags.map(x=>x.name));if(args.some(x=>x.startsWith('--')&&!flags.has(x)))throw Error('Uma flag não é anunciada pelo servidor.');return args;
}
async function plan(config,key,raw,options){return client(config,key,async api=>{const inv=await inventory(api),argv=argvFor(raw,inv),p=await api.call('jubart_cli_plan',{argv});
 if(typeof p.planId!=='string'||!/^[a-zA-Z0-9_-]{8,128}$/.test(p.planId)||!Number.isFinite(Date.parse(p.expiresAt))||Date.parse(p.expiresAt)<=Date.now())throw Error('Servidor não retornou uma prévia executável.');
 return {id:id(),connectionId:config.id,url:config.url,credentialHash:sha(key),verb:raw.verb,app:raw.app,argv,planId:p.planId,expiresAt:p.expiresAt,preview:redact(JSON.stringify(p,null,2)).slice(0,24000),state:'ready',createdAt:new Date().toISOString()};},options);}
function sameConnection(config,key,record){if(config.id!==record.connectionId||config.url!==record.url||sha(key)!==record.credentialHash)throw Error('Conexão ou credencial mudou. Recarregue a instalação e revise a intenção anterior.');}
function receipt(record,r){const op=r.operation;record.operationId=op?.id!==undefined?String(op.id):record.operationId;record.result=redact(JSON.stringify(r,null,2)).slice(0,18000);const observed=op?.state||r.state;record.state=observed==='success'||observed==='complete'?'success':['error','failed','cancelled'].includes(observed)?'error':observed==='unknown'?'unknown':observed==='running'||observed==='accepted'?'running':'unknown';record.updatedAt=new Date().toISOString();return record;}
async function execute(config,key,record,options){sameConnection(config,key,record);if(record.state!=='submitting'||!record.requestId||Date.parse(record.expiresAt)<=Date.now())throw Error('Prévia expirada ou não autorizada.');return client(config,key,async api=>{const inv=await inventory(api);if(!inv.permissions[record.verb])throw Error('A ação '+ACTIONS[record.verb]+' não está autorizada.');return receipt(record,await api.call('jubart_cli_execute',{planId:record.planId,requestId:record.requestId}));},options);}
async function status(config,key,record,options){sameConnection(config,key,record);if(!record.requestId)throw Error('Nenhuma execução foi autorizada.');return client(config,key,async api=>{if(!record.operationId){const context=await api.call('infra_read',{resource:'context'});const r=context.recentExecutions?.find(x=>x.requestId===record.requestId);if(!r?.operation?.id){record.state='unknown';return record;}record.operationId=String(r.operation.id);}
 return receipt(record,await api.call('operation_status',{id:record.operationId}));},options);}
module.exports={inspect,directory,plan,execute,status,receipt,argvFor,sameConnection};
