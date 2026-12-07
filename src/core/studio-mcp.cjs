'use strict';
const http=require('node:http'),crypto=require('node:crypto'),billing=require('./ai-billing.cjs');
const {safeName,redact}=require('./security.cjs');
const URI='jubart-code://project/summary',TOOL='studio_project_summary';
const versions=['2025-03-26','2025-06-18','2025-11-25'];
class StudioMcp{
 constructor({store}){this.store=store;this.server=null;this.details=null;this.token=null;}
 public(){return this.details?{...this.details}:null;}
 async start({projectId,name}){
  if(this.server)throw Error('Encerre o servidor MCP atual primeiro.');
  const project=this.store.project(projectId);if(!safeName(name))throw Error('Nome inválido.');
  const secret=crypto.randomBytes(32).toString('base64url');
  const server=http.createServer((req,res)=>void this.handle(req,res,secret,projectId,name).catch(()=>{if(!res.headersSent)res.writeHead(500);res.end();}));
  server.requestTimeout=10000;server.headersTimeout=5000;server.maxConnections=8;this.server=server;
  try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});}catch(e){this.server=null;throw Error('Não foi possível iniciar o MCP local.');}
  this.token=secret;this.details={name,projectId,projectName:project.name,url:'http://127.0.0.1:'+server.address().port+'/mcp',startedAt:new Date().toISOString()};return {...this.details,token:secret};
 }
 stop(){const server=this.server;this.server=null;this.details=null;this.token=null;if(server){server.close();server.closeAllConnections();}}
 summary(projectId){const p=this.store.project(projectId),data=this.store.data,runs=data.runs.filter(r=>r.projectId===projectId),tests=data.testRuns.filter(r=>r.projectId===projectId);
  return {project:{name:redact(p.name),location:p.location==='ssh'?'remote':'local'},conversations:data.threads.filter(t=>t.projectId===projectId).length,agents:{running:runs.filter(r=>['running','pausing'].includes(r.state)).length,queued:runs.filter(r=>r.state==='queued').length,completed:runs.filter(r=>r.state==='complete').length},tests:{approved:tests.filter(t=>t.state==='complete'&&t.exitCode===0).length,failed:tests.filter(t=>t.state==='error').length},observedAt:new Date().toISOString()};}
 async handle(req,res,token,projectId,name){
  const send=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(value===undefined?undefined:JSON.stringify(value));};
  if(this.token!==token||req.headers.host!=='127.0.0.1:'+this.server?.address()?.port||req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return send(403);
  const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+token);if(a.length!==b.length||!crypto.timingSafeEqual(a,b)){res.setHeader('WWW-Authenticate','Bearer');return send(401);}
  if(req.url!=='/mcp')return send(404);if(req.method!=='POST'){res.setHeader('Allow','POST');return send(405);}
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return send(415);
  const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>65536){return send(413);}chunks.push(chunk);}
  let q;try{q=JSON.parse(Buffer.concat(chunks));}catch{return send(400,{jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}});}
  if(!q||q.jsonrpc!=='2.0'||typeof q.method!=='string'||Array.isArray(q))return send(400,{jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid request'}});
  if(q.id===undefined)return send(202);
  const error=(code,message)=>send(200,{jsonrpc:'2.0',id:q.id,error:{code,message}}),ok=result=>send(200,{jsonrpc:'2.0',id:q.id,result});
  if(q.method!=='initialize'&&req.headers['mcp-protocol-version']&&!versions.includes(req.headers['mcp-protocol-version']))return send(400);
  if(q.method==='initialize')return ok({protocolVersion:versions.includes(q.params?.protocolVersion)?q.params.protocolVersion:versions[2],capabilities:{tools:{},resources:{}},serverInfo:{name,version:'0.1.0'}});
  if(q.method==='ping')return ok({});
  if(q.method==='tools/list')return ok({tools:[{name:TOOL,description:'Resumo de atividade do projeto selecionado. Somente leitura.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false}},...(billing.config(this.store.data).mcpExternal?billing.TOOLS:[])]});
  if(q.method==='resources/list')return ok({resources:[{uri:URI,name:'Project summary',mimeType:'application/json'}]});
  if(q.method==='tools/call'&&q.params?.name===TOOL&&Object.keys(q.params.arguments||{}).length===0){const data=this.summary(projectId);return ok({content:[{type:'text',text:JSON.stringify(data)}]});}
  if(q.method==='tools/call'&&billing.config(this.store.data).mcpExternal&&billing.TOOLS.some(t=>t.name===q.params?.name)){try{return ok({content:[{type:'text',text:JSON.stringify(billing.tool(this.store.data,q.params.name,q.params.arguments||{}))}]});}catch{return error(-32602,'Configuração de consumo inválida.');}}
  if(q.method==='resources/read'&&q.params?.uri===URI)return ok({contents:[{uri:URI,mimeType:'application/json',text:JSON.stringify(this.summary(projectId))}]});
  return error(-32601,'Método ou recurso não disponível.');
 }
}
module.exports={StudioMcp,URI,TOOL};
