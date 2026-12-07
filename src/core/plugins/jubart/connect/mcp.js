'use strict';
const { randomUUID } = require('node:crypto');
const maintenance=require('./official-updates');
const ALLOWED = new Set([...maintenance.TOOL_NAMES,'infra_read', 'infra_plan', 'infra_execute',  'operation_status','jubart_environment','jubart_cli_guide','jubart_cli_help','jubart_cli_read','jubart_cli_plan','jubart_cli_execute','jubart_database_connections','jubart_sql_plan','jubart_sql_execute','jubart_sql_result','jubart_php_runtime','jubart_images_read','jubart_backup_read','jubart_backup_configure','jubart_backup_run']);
const {ACTIONS,validateAdmin,assertRevision,assertRemoval}=require('./database-admin');
const READ_ALIASES={environment:'jubart_environment','cli-guide':'jubart_cli_guide','database-connections':'jubart_database_connections','backups':'jubart_backup_read','php-runtime':'jubart_php_runtime','images':'jubart_images_read',updates:'jubart_updates_read','update-check':'jubart_updates_check'};
const BACKUP_ALIASES={'backup.configure':'jubart_backup_configure','backup.run':'jubart_backup_run'};
const LIMIT = 8 * 1024 * 1024;
function endpoint(value) {
  let u; try { u = new URL(value.trim()); } catch { throw new Error('Informe uma URL HTTP ou HTTPS válida.'); }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.hash || u.search) throw new Error('Use uma URL HTTP(S) sem credenciais, query ou fragmento.');
  if (!u.pathname.replace(/\/$/,'').endsWith('/mcp')) u.pathname = u.pathname.replace(/\/$/,'') + '/mcp';else u.pathname=u.pathname.replace(/\/$/,'');
  return u.href;
}
function insecureRemote(value) { const u = new URL(value); return u.protocol === 'http:' && !['localhost', '127.0.0.1', '[::1]'].includes(u.hostname); }
function normalizeToken(value) {
  const t = String(value || '').trim().replace(/^Bearer\s+/i, '');
  if (/^jubart-connect-v1\./i.test(t)||t.startsWith('{')) throw new Error('Use Importar conexão Jubart para códigos e perfis JSON.');
  if (!t || /\s|[\x00-\x1f\x7f]/.test(t)) throw new Error('Chave MCP inválida. Cole apenas a chave ou Bearer seguido da chave.');
  return t;
}
function safeMessage(error, token) {
  let s = error instanceof Error ? error.message : String(error);
  if (token) s = s.split(token).join('[chave omitida]');
  return s.replace(/jubart-connect-v1\.[A-Za-z0-9_-]+/gi,'[código de conexão omitido]').replace(/ic_mcp_[A-Za-z0-9_-]+/g, '[chave omitida]').slice(0, 700);
}
const PERMISSION_HINT='Um administrador pode editar permissões da chave ativa em Conexão MCP → Chaves de API, mantendo o mesmo token e validade. Depois, recarregue as ferramentas. A conexão foi preservada.';
function permissionMessage(result){
  let data=result?.structuredContent;try{data||=JSON.parse(result?.content?.find(x=>x.type==='text')?.text||'null');}catch{}
  if(data?.code!=='MCP_PERMISSION_REQUIRED')return null;
  const valid=list=>Array.isArray(list)?list.filter(v=>typeof v==='string'&&/^[a-z][a-z0-9_.-]{0,79}$/.test(v)).slice(0,30):[];
  const missing=[...valid(data.missingScopes),...valid(data.missingActions)];
  return 'Permissão negada pelo MCP'+(missing.length?'. Necessário: '+missing.join(', '):'')+'. '+PERMISSION_HINT;
}
async function boundedBody(res) {
  if (!res.body) return '';
  const reader = res.body.getReader(); let size = 0; const chunks = [];
  try { while (true) { const {value, done} = await reader.read(); if (done) break; size += value.length; if (size > LIMIT) throw new Error('Resposta MCP excede 8 MiB. Refine a consulta.'); chunks.push(Buffer.from(value)); } }
  finally { await reader.cancel().catch(() => {}); }
  return Buffer.concat(chunks).toString('utf8');
}
function parseBody(body, contentType, id) {
  if (!body) return null;
  if (/text\/event-stream/i.test(contentType || '')) {
    for (const frame of body.split(/\r?\n\r?\n/)) {
      const data = frame.split(/\r?\n/).filter(x => x.startsWith('data:')).map(x => x.slice(5).trimStart()).join('\n');
      if (data) { const r = JSON.parse(data); if (r.id === id) return r; }
    }
    throw new Error('O servidor não retornou a resposta MCP esperada.');
  }
  return JSON.parse(body);
}
class McpClient {
  constructor(url, token, fetchImpl = globalThis.fetch) { this.url = endpoint(url); this.token = normalizeToken(token); this.fetch = fetchImpl; this.protocol = '2025-03-26'; this.session = null; this.tools = []; this.ready = null; }
  invalidate(){this.ready=null;this.tools=[];this.session=null;}
  async rpc(method, params, notification = false) {
    const id = notification ? undefined : randomUUID();
    const packet = {jsonrpc:'2.0', method, params, ...(notification ? {} : {id})};
    try {
      const headers = {'Authorization':`Bearer ${this.token}`, 'Content-Type':'application/json','Accept':'application/json, text/event-stream','MCP-Protocol-Version':this.protocol};
      if (this.session) headers['Mcp-Session-Id'] = this.session;
      const res = await this.fetch(this.url, {method:'POST', headers, body:JSON.stringify(packet), redirect:'error', signal:AbortSignal.timeout(60000)});
      if (!res.ok) { await res.body?.cancel().catch(()=>{}); if([401,403].includes(res.status))this.invalidate(); const info = {401:'Chave ausente, inválida, expirada ou revogada.',403:'Permissão negada pela chave MCP. '+PERMISSION_HINT,409:'Conflito de estado ou revisão; atualize o contexto.',429:'Limite de consultas atingido.'}[res.status] || 'Falha no servidor MCP.'; throw new Error(`HTTP ${res.status}: ${info}`); }
      if (res.headers.get('mcp-session-id')) this.session = res.headers.get('mcp-session-id');
      const body = await boundedBody(res);
      if (notification) return;
      const data = parseBody(body, res.headers.get('content-type'), id);
      if (!data || data.id !== id) throw new Error('Resposta JSON-RPC não corresponde à requisição.');
      if (data.error) throw new Error(data.error.message || 'Erro JSON-RPC.');
      if (!Object.hasOwn(data, 'result')) throw new Error('Resposta MCP sem resultado.');
      return data.result;
    } catch (e) { throw new Error(safeMessage(e, this.token)); }
  }
  async connect() {
    if (!this.ready) this.ready = (async () => {
      const result = await this.rpc('initialize', {protocolVersion:this.protocol,capabilities:{},clientInfo:{name:'jubart-code-infra',version:'0.1.0'}});
      if (!result?.protocolVersion || !result?.capabilities?.tools) throw new Error('O endpoint não anuncia ferramentas MCP.');
      this.protocol = result.protocolVersion; this.serverInfo = result.serverInfo;
      await this.rpc('notifications/initialized', {}, true);
      let cursor; const tools = []; let pages = 0;
      do { const r = await this.rpc('tools/list', cursor ? {cursor} : {}); if (!Array.isArray(r.tools)) throw new Error('Lista de ferramentas inválida.'); tools.push(...r.tools.filter(t=>ALLOWED.has(t.name))); cursor = r.nextCursor; if (++pages > 20) throw new Error('Lista MCP muito extensa.'); } while (cursor);
      this.tools = tools;
      if (!tools.length) throw new Error('Nenhuma ferramenta Jubart reconhecida nesta conexão.');
      return tools;
    })().catch(e=>{this.ready=null;throw e;});
    return this.ready;
  }
  async call(name, args) {
    if (!ALLOWED.has(name)) throw new Error('Ferramenta fora da integração Jubart.');
    await this.connect();
    if (!this.tools.some(t=>t.name===name)) throw new Error(`A chave não anuncia ${name}.`);
    if(['infra_plan','infra_execute','automation_execute'].includes(name)&&maintenance.isMaintenance(args?.operation?.action))throw Error('Use as ferramentas oficiais de atualização anunciadas, sem rota genérica.');
    if(['infra_plan','infra_execute','automation_execute'].includes(name)&&args?.operation?.action==='database.sql.execute')throw Error('Use a área SQL dedicada, somente leitura.');
    if(['infra_plan','infra_execute'].includes(name)&&ACTIONS.includes(args?.operation?.action)){const op=args.operation;if(!actionVariants(this.tools).some(v=>v.name===op.action))throw Error('Permissão necessária: '+op.action+'. Habilite a ação na chave pelo painel.');validateAdmin(op);if(name==='infra_plan'){const current=await this.read(op.action.startsWith('backup.')?'backups':'database-connections',op.engine&&op.action.startsWith('backup.')?{engine:op.engine}:{});assertRevision(op,current);}}
    if(name==='infra_plan'&&args?.operation?.action==='application.remove')assertRemoval(await this.read('app-directory',{app:args.operation.app}));
    if(name==='jubart_cli_plan'&&Array.isArray(args?.argv)){const a=require('./cli').normalizeArgv(args.argv);if(a[0]==='app'&&a[1]==='remove'){const data=resourceOptions(this.tools).includes('app-directory')?await this.read('app-directory',{app:a[2]}):await this.cliRead(['dir',a[2]]);assertRemoval(data?.data||data);}}
    if([...maintenance.TOOL_NAMES,...Object.values(READ_ALIASES),...Object.values(BACKUP_ALIASES),'jubart_sql_plan','jubart_sql_execute','jubart_sql_result'].includes(name))require('./sql-console').assertSchema(this.tools,name,args);
    const r = await this.rpc('tools/call', {name,arguments:args});
    if (r.isError&&['jubart_sql_execute','jubart_sql_result'].includes(name)){let envelope=r.structuredContent;try{envelope||=JSON.parse(r.content?.find(x=>x.type==='text')?.text||'null');}catch{}if(envelope?.queryId&&['error','rejected','unknown'].includes(envelope.state))return envelope;}
    if(r.isError){const denied=permissionMessage(r);if(denied){this.invalidate();throw new Error(safeMessage(denied,this.token));}const msg=r.content?.find(x=>x.type==='text')?.text;if(typeof msg==='string'&&/^Permissão negada/i.test(msg)){this.invalidate();throw new Error('Permissão negada pelo MCP. '+PERMISSION_HINT);}}
    if (r.isError) throw new Error(safeMessage(r.content?.find(x=>x.type==='text')?.text || 'Operação MCP recusada.',this.token));
    if (r.structuredContent) return r.structuredContent;
    const value = r.content?.find(x=>x.type==='text')?.text;
    if (typeof value !== 'string') throw new Error('Resposta Jubart sem conteúdo de texto.');
    try { return JSON.parse(value); } catch { return value; }
  }
  async read(resource, filters={}) { const tools=await this.connect(),alias=READ_ALIASES[resource];if(alias&&tools.some(t=>t.name===alias))return this.call(alias,filters);if(!resourceOptions(tools).includes(resource))throw Error('Recurso '+resource+' não anunciado pela chave.');return this.call('infra_read',{resource,...filters}); }
  async plan(operation) { if(maintenance.isMaintenance(operation?.action)){const tools=await this.connect();if(!maintenance.available(tools,operation.action))throw Error('Ferramentas de atualização oficial não anunciadas para esta chave.');return this.call(maintenance.toolFor(operation.action,'plan'),maintenance.fields(operation));}return this.call('infra_plan',{operation}); }
  async execute(operation,requestId) { const tools=await this.connect();if(maintenance.isMaintenance(operation?.action)){if(!maintenance.available(tools,operation.action))throw Error('Ferramentas de atualização oficial não anunciadas para esta chave.');return this.call(maintenance.toolFor(operation.action,'execute'),{...maintenance.fields(operation,true),requestId});}const alias=BACKUP_ALIASES[operation.action];if(alias&&tools.some(t=>t.name===alias)){validateAdmin(operation);const {action,...fields}=operation;return this.call(alias,{...fields,requestId});}return this.call('infra_execute',{requestId,operation}); }
  async cliHelp(command) { return this.call('jubart_cli_help',command?{command}:{}); }
  async cliRead(argv) { return this.call('jubart_cli_read',{argv:require('./cli').normalizeArgv(argv)}); }
  async cliPlan(argv) { return this.call('jubart_cli_plan',{argv:require('./cli').normalizeArgv(argv)}); }
  async cliExecute(planId,requestId) { if(!/^[a-f0-9]{32}$/.test(planId)||!/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId))throw Error('Identificadores inválidos.');return this.call('jubart_cli_execute',{planId,requestId}); }
  async incidents() { const tools=await this.connect();if(resourceOptions(tools).includes('incidents'))return this.read('incidents');const res=await this.fetch(new URL('/api/ai/incidents',this.url).href,{method:'GET',headers:{Authorization:`Bearer ${this.token}`,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(20000)});if(!res.ok){await res.body?.cancel().catch(()=>{});throw Error(`HTTP ${res.status}: histórico de incidentes indisponível.`);}return JSON.parse(await boundedBody(res)); }
  async status(id) { return this.call('operation_status',{id}); }
}
function resourceOptions(tools) { return [...new Set([...(tools.find(t=>t.name==='infra_read')?.inputSchema?.properties?.resource?.enum || []),...Object.keys(READ_ALIASES).filter(r=>tools.some(t=>t.name===READ_ALIASES[r]))])]; }
function resolveRef(root,node) { if (node?.$ref?.startsWith('#/')) { return node.$ref.slice(2).split('/').reduce((o,k)=>o?.[k.replace(/~1/g,'/').replace(/~0/g,'~')],root); } return node; }
function actionVariants(tools) {
  const root = tools.find(t=>t.name==='infra_plan')?.inputSchema || tools.find(t=>t.name==='infra_execute')?.inputSchema;
  if (!root) return maintenance.variants(tools);
  const op = resolveRef(root,root.properties?.operation); const list = op?.anyOf || op?.oneOf || (op?.properties ? [op] : []);
  return [...list.map(v=>resolveRef(root,v)).filter(v=>v?.properties?.action).map(v=>({name:v.properties.action.const || v.properties.action.enum?.[0], schema:{...v,properties:Object.fromEntries(Object.entries(v.properties).map(([k,p])=>[k,resolveRef(root,p)]))}})).filter(v=>typeof v.name==='string'&&v.name!=='database.sql.execute'&&!maintenance.isMaintenance(v.name)),...maintenance.variants(tools)];
}
module.exports = {McpClient, endpoint,insecureRemote,normalizeToken,safeMessage,resourceOptions,actionVariants,parseBody};
