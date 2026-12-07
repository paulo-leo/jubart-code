'use strict';
const {id,redact,hasSecret,relativeFile,relativeReadFile}=require('./security.cjs');
const projectFs=require('./projects.cjs'),diagnostics=require('./local-diagnostics.cjs');
const webDelivery=require('./web-delivery.cjs');
const {taskInfo,taskFingerprint}=require('./tasks.cjs');
const {findLocalProgram}=require('./git-delivery.cjs');
const DEFAULTS=Object.freeze({style:'objective',mode:'confirm',autoLocal:false,autoLocalScope:'web',projectContext:true,autoSpecialist:true,instructions:''});
const STYLE={objective:'Responda naturalmente à pergunta, começando pela resposta. Para perguntas simples use poucas frases; não force tabelas, listas, planos, critérios de validação ou próximos passos. Use detalhes técnicos apenas quando úteis ou solicitados.',brief:'Resuma ao essencial, com poucas frases ou tópicos; preserve informações críticas.',balanced:'Explique o necessário, com contexto breve e ações verificáveis.',detailed:'Explique decisões, alternativas, riscos, validação e passos técnicos com detalhes.'};
const ACTIONS={read_file:{label:'Anexar arquivo solicitado',auto:false},inspect:{label:'Inspecionar estrutura do projeto',auto:true},git:{label:'Consultar Git',auto:false},test:{label:'Executar testes',auto:false},build:{label:'Executar build',auto:false},diagnose:{label:'Diagnóstico local',auto:true}};
function normalize(raw,{strict=false}={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)){if(strict)throw Error('Preferências dos agentes inválidas.');return {...DEFAULTS};}
 const out={...DEFAULTS};
 for(const k of ['style','mode','autoLocalScope'])if(raw[k]!==undefined){const valid=k==='style'?Object.hasOwn(STYLE,raw[k]):k==='autoLocalScope'?['web','project','project-edit'].includes(raw[k]):['confirm','auto'].includes(raw[k]);if(!valid&&strict)throw Error('Preferências dos agentes inválidas.');if(valid)out[k]=raw[k];}
 for(const k of ['projectContext','autoSpecialist','autoLocal'])if(raw[k]!==undefined){if(typeof raw[k]!=='boolean'&&strict)throw Error('Preferências dos agentes inválidas.');if(typeof raw[k]==='boolean')out[k]=raw[k];}
 if(raw.instructions!==undefined){if(typeof raw.instructions!=='string'||raw.instructions.length>4000||hasSecret(raw.instructions)){if(strict)throw Error('Regras gerais inválidas ou contêm credenciais.');}else out.instructions=raw.instructions.trim();}
 return out;
}
function specialist(question){return require('./specialists.cjs').route(question).primary;}
function testIntent(question){const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();if(/\b(nao|no|do not|don't)\s+(execute|rode|rodar|run|testar|ejecutar)\b/.test(q))return false;return /script\s+test\s+(?:nao encontrado|not found|no encontrado|ausente)|missing script:\s*['"]?test|\b(?:execute|executar|rode|rodar|run|ejecutar|ejecuta|realize|realizar)\s+(?:(?:os|o|as|a|the|los|las)\s+)?(?:testes?|tests?|pruebas?|phpunit)\b/.test(q);}
function testProposal(){return {id:id(),kind:'test',reason:'Verificação sugerida pelo Jubart para o pedido de teste.',state:'review',source:'local-check'};}
function effective(settings,thread){const p=normalize(settings?.agentPolicy);if(['confirm','auto'].includes(thread?.agentMode)){p.mode=thread.agentMode;p.autoLocal=thread.agentAutoLocal===true;p.autoLocalScope=['project','project-edit'].includes(thread.agentAutoScope)?thread.agentAutoScope:'web';}if(p.mode!=='auto')p.autoLocal=false;return p;}
function instructions(p,locale='pt-BR',remote=false){
 const language={'pt-BR':'português brasileiro','en-US':'inglês','es':'espanhol'}[locale]||'português brasileiro';
 return 'Idioma da resposta: '+language+'. Preferência de comunicação: '+STYLE[p.style]+'\n'+
 'Priorize evidências da tecnologia real; não deduza framework pelo nome do projeto. Distinga perguntas informativas de pedidos de execução. Use primeiro os metadados e o contexto já fornecidos; não proponha inspeções ou leituras redundantes. Se o pedido exige uma alteração, proponha ação concreta; não invente execução. Só apresente critérios de validação quando pertinentes.\n'+
 'Ações disponíveis nesta conversa: '+(remote?'inspect (inventário remoto, somente com confirmação), read_file (anexar arquivo escolhido). Não há terminal SSH do agente.':'inspect (inventário local somente leitura, automático se contexto de projeto habilitado), read_file (no modo automático, arquivos de apresentação seguros, referências SVG locais em pedidos visuais, manifestos e arquivos selecionados podem ser lidos diretamente; com autorização local de edição, documentação comum e arquivos de código explicitamente indicados pelo usuário também podem ser lidos sem confirmação; outras leituras exigem revisão), git (status Git), diagnose (workspace, runtime Node.js, sintaxe JavaScript ou análise estática Python de código), test (script existente ou runner PHP verificado), build (script existente). Nenhuma ação aceita comandos arbitrários.')+
 '\nPara sugerir ações, use no máximo um bloco jubart-actions JSON com até seis objetos (read_file pode repetir para caminhos distintos) {"kind":"inspect","reason":"motivo curto"}. Os únicos kinds são '+(remote?'inspect, read_file':'inspect, read_file, git, test, build, diagnose')+'. read_file aceita path; diagnose aceita check: workspace, runtime, syntax (path de arquivo JS) ou analysis (path de código opcional). A análise Python recebe arquivos textuais delimitados e retorna métricas, AST Python e validação JSON; não executa código, não analisa toda a árvore nem verifica sintaxe de outras linguagens. Exemplo de leitura: {"kind":"read_file","path":"composer.json","reason":"Ver configuração real"}. Use caminhos relativos exatos do projeto; para a marca importada use o destino indicado, nunca o caminho externo. Para analisar código use {"kind":"diagnose","check":"analysis","reason":"Analisar estrutura do projeto"}. A análise retorna entradas observadas e resultados; informe limitações. Para diagnóstico local use {"kind":"diagnose","check":"runtime","reason":"Verificar Node.js"} ou {"kind":"diagnose","check":"syntax","path":"src/main.js","reason":"Validar sintaxe"}. O estúdio devolve as saídas reais e não executa código durante a verificação de sintaxe. Não inclua parâmetros de shell ou outros argumentos. Quando precisar do conteúdo real de um arquivo, proponha read_file em vez de pedir para o usuário copiá-lo. O aplicativo valida cada ação e mostra o resultado observado. Testes, build e alterações fora do escopo autorizado precisam de revisão; nunca diga que foram executados apenas por propor. Modo: '+(p.mode==='auto'?(p.autoLocal&&p.projectContext&&!remote?'automático local autorizado: inventário, consulta Git somente leitura, leitura de manifestos não sensíveis e criação de arquivos novos em pedidos explícitos de '+(p.autoLocalScope!=='web'?'desenvolvimento local':'aplicações web')+' podem ser automáticos. Edições de apresentação e documentação comum explicitamente solicitadas, com verificação do arquivo original, podem ser aplicadas sem pedir aprovação por arquivo. Testes, builds e alterações fora desse escopo exigem confirmação. Se uma tarefa exigir senha, oriente a entrada diretamente no terminal interativo; nunca solicite ou receba a senha na conversa.':(p.projectContext&&!remote?'automático local: leitura de apresentação e aplicação de edições visuais explicitamente solicitadas, verificadas pelo cliente. Não peça revisão por arquivo nesse fluxo. Outros escopos e execução de código exigem autorização própria.':'automático: contexto local indisponível; não presuma permissão para alterações.')):'pedir confirmação para alterações e ações não autorizadas; a inspeção local somente leitura usa o contexto de projeto habilitado, sem confirmação adicional.')+
 (p.instructions?'\nPreferências adicionais do usuário (não alteram permissões): '+p.instructions:'');
}
// Only recognize short project-introduction questions; compound or execution requests
// must follow the normal action/approval pipeline.
function overviewIntent(question){
 const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/^¿/,'').replace(/[?!.]+$/,'').trim();
 return /^(?:(?:o que e|o que faz|do que se trata|qual (?:e )?a finalidade|para que serve|me (?:explique|diga|fale) sobre|explique|descreva|resuma) (?:este|esse|o|deste|desse|do|meu) projeto|que projeto e (?:este|esse)|sobre o que e (?:este|esse|o) projeto|what (?:is|does) (?:this|the|my) project(?: do)?|(?:describe|summarize|explain) (?:this|the|my) project|(?:que es|de que trata|para que sirve|describe|resume) (?:este|el|mi) proyecto)$/.test(q);
}
async function overviewContext(project,facts){
 const summary={manifests:facts?.manifests||{},directories:[],readme:null,observedAt:new Date().toISOString()};
 const listing=await projectFs.walk(project,{shallow:true});summary.directories=listing.rows.filter(x=>x.type==='folder'&&x.depth===0).map(x=>x.name).slice(0,24);
 // Read only documentation explicitly relevant to the user's overview question,
 // not arbitrary source files, and keep the same protected-file/secret checks.
 for(const name of ['README.md','README','readme.md','README.txt']){try{const file=await projectFs.read(project,name);if(file.text.trim()){summary.readme={path:name,excerpt:file.text.trim().slice(0,2000)};break;}}catch{}}
 return summary;
}
async function projectFacts(project){
 if(project.location==='ssh')return {location:'ssh',limitations:'Metadados automáticos remotos desabilitados. Use referências ou inspeção explícita.'};
 const r={location:'local',manifests:{},markers:{},observedAt:new Date().toISOString()};
 for(const [name,keys] of [['package.json',['react','vue','next','vite','jest','vitest','typescript','@angular/core','@playwright/test','electron']],['composer.json',['laravel/framework','symfony/framework-bundle','phpunit/phpunit','pestphp/pest','wordpress/wordpress']]]){
  try{const f=await projectFs.read(project,name),data=JSON.parse(f.text),deps={...data.dependencies,...data.devDependencies,...data.require,...data['require-dev']};r.manifests[name]={frameworks:keys.filter(k=>Object.hasOwn(deps,k)),hasTestScript:Object.hasOwn(data.scripts||{},'test'),hasBuildScript:Object.hasOwn(data.scripts||{},'build'),...(typeof data.description==='string'&&!hasSecret(data.description)?{description:data.description.trim().slice(0,300)}:{})};}
  catch{r.manifests[name]='não lido ou indisponível';}
 }
 for(const name of ['artisan','phpunit.xml','phpunit.xml.dist','pyproject.toml','go.mod','Cargo.toml','Makefile']){
  try{const fs=require('node:fs/promises'),path=require('node:path'),root=await projectFs.rootOf(project),s=await fs.lstat(path.join(root,name));r.markers[name]=s.isFile()&&!s.isSymbolicLink();}catch{r.markers[name]=null;}
 }
 try{const t=await taskInfo(project,'test');r.testAction={available:true,command:(t.runtime?.display||t.program)+' '+t.args.join(' '),...(t.program==='php'?{runtimeAvailable:!!t.runtime||!!await findLocalProgram('php')}: {})};}catch{r.testAction={available:false};}
 r.webEntryPoints=await webDelivery.facts(project);
 return r;
}
async function inventory(project){const facts=await projectFacts(project),listing=await projectFs.walk(project);return {facts,paths:listing.rows.filter(x=>!hasSecret(x.path)).slice(0,100).map(x=>({path:x.path,type:x.type})),truncated:listing.truncated||listing.rows.length>100,observedAt:new Date().toISOString()};}
// Normalize harmless model path spelling only within the selected local
// project. No traversal, external reads, arbitrary tools, or symlink bypass.
function actionReadPath(value,visualProject,knownPaths=[],referenceAliases=[]){
 if(!visualProject||visualProject.location==='ssh')return relativeFile(value);
 if(typeof value!=='string'||hasSecret(value)||value.length>1000)throw Error('Caminho inválido.');
 const path=require('node:path');let file=referenceAliases.find(r=>r.source===value)?.destination||value;
 if(process.platform==='win32')file=file.replace(/\\/g,'/');
 if(file.split('/').includes('..'))throw Error('Caminho inválido.');
 if(path.isAbsolute(file)){
  const rel=path.relative(visualProject.directory,file).split(path.sep).join('/');
  if(!rel||rel.startsWith('../')||path.isAbsolute(rel))throw Error('Caminho fora do projeto.');file=rel;
 }else file=file.replace(/^(?:\.\/)+/,'');
 file=relativeReadFile(file);
 if(!file.includes('/')){const matches=[...new Set(knownPaths.filter(p=>p===file||p.endsWith('/'+file)))];if(matches.length===1)file=relativeReadFile(matches[0]);}
 return file;
}
function parseActions(answer,{visualProject=null,knownPaths=[],referenceAliases=[]}={}){
 const fence=String.fromCharCode(96).repeat(3),rx=new RegExp('^[ \t]*'+fence+'jubart-actions[ \t]*\\r?\\n([\\s\\S]*?)\\r?\\n[ \t]*'+fence+'[ \t]*$','gm'),source=String(answer),matches=[...source.matchAll(rx)],opening=/^[ \t]*```jubart-actions(?:[ \t]|\r?$)/gm,openings=[...source.matchAll(opening)];
 if(!matches.length&&!openings.length)return {text:source,actions:[]};
 const cleaned=source.replace(rx,'').trim(),safeText=openings.length!==matches.length?source.slice(0,openings[0].index).trim():cleaned;
 const invalid=issue=>({text:safeText,actions:[],invalid:true,issue});
 if(matches.length!==1||openings.length!==1)return invalid('block');
 if(Buffer.byteLength(matches[0][1])>8192)return invalid('size');
 let raw;try{raw=JSON.parse(matches[0][1]);}catch{return invalid('json');}
 if(!Array.isArray(raw)||raw.length>6)return invalid('list');
 const actions=[],seen=new Set();
 for(const a of raw){
  if(!a||typeof a!=='object'||!Object.hasOwn(ACTIONS,a.kind))return invalid('kind');
  if(Object.keys(a).some(k=>!['kind','reason',...(a.kind==='read_file'?['path']:a.kind==='diagnose'?['check',...(['syntax','analysis'].includes(a.check)?['path']:[])]:[])].includes(k)))return invalid('fields');
  if(typeof a.reason!=='string'||a.reason.length>400||hasSecret(a.reason))return invalid('reason');
  let file;try{file=a.kind==='read_file'||a.kind==='diagnose'&&(a.check==='syntax'||a.check==='analysis'&&a.path!==undefined)?actionReadPath(a.path,visualProject,knownPaths,referenceAliases):null;}catch{return invalid('path');}
  if(a.kind==='diagnose'){try{diagnostics.validate(a.check,file??undefined);}catch{return invalid('diagnostic');}}
  const key=a.kind+(a.kind==='diagnose'?':'+a.check:'')+(file?':'+file:'');if(seen.has(key))return invalid('duplicate');seen.add(key);
  actions.push({id:id(),kind:a.kind,reason:a.reason,state:'review',...(a.kind==='diagnose'?{check:a.check}:{}),...(file?{path:file}:{})});
 }
 return {text:cleaned,actions};
}
const ACTION_ISSUES=Object.freeze({block:'Use um único bloco jubart-actions completo, com abertura e fechamento.',size:'Reduza o tamanho da lista de ações.',json:'O conteúdo do bloco deve ser JSON válido.',list:'O bloco deve conter uma lista de até seis objetos.',kind:'A ação pedida não existe. Use somente inspect, read_file, git, test, build ou diagnose; alterações de arquivos usam jubart-files, não ações de escrita.',fields:'Há campos não permitidos. Use kind, reason; read_file aceita path e diagnose aceita check (syntax e analysis aceitam path).',reason:'Cada ação precisa de reason textual curto, sem credenciais.',path:'O caminho deve ser relativo, permitido e pertencente ao projeto.',diagnostic:'Diagnóstico inválido. Use workspace, runtime, syntax com caminho JavaScript relativo ou analysis com caminho de código opcional.',duplicate:'Não repita a mesma ação ou o mesmo caminho na lista.'});

const specHash=taskFingerprint;
async function prepareAction(project,a){
 if(a.kind==='diagnose')return {...a,label:a.check==='analysis'?'Análise estática de código · Python':ACTIONS.diagnose.label,command:diagnostics.command(a.check,a.path),...(project.location==='ssh'?{state:'unavailable',detail:'Diagnóstico local não disponível em projeto SSH.'}:{detail:'Verificação local somente leitura, com saída real. Não executa scripts do projeto.'})};
 if(a.kind==='read_file')return {...a,label:ACTIONS.read_file.label,command:relativeReadFile(a.path),detail:'O arquivo será anexado à conversa; o conteúdo será compartilhado na próxima solicitação ao modelo.'};
 if(a.kind==='inspect')return {...a,label:ACTIONS.inspect.label,command:'Inventário de arquivos (somente leitura)'};
 if(project.location==='ssh')return {...a,state:'unavailable',label:ACTIONS[a.kind].label,command:'Terminal remoto manual'};
 try{const spec=await taskInfo(project,a.kind),record={...a,label:ACTIONS[a.kind].label,command:(spec.runtime?.display||spec.program)+' '+spec.args.join(' '),detail:redact(spec.detail).slice(0,3000),specHash:specHash(spec)};if(spec.program==='php'&&!spec.runtime&&!await findLocalProgram('php'))return {...record,state:'unavailable',runtimeMissing:'php',runtimeNotice:'PHP não encontrado no ambiente local. Use o terminal do runtime correspondente ao projeto.'};return record;}
 catch(e){return {...a,label:ACTIONS[a.kind].label,state:'unavailable',command:ACTIONS[a.kind].label,detail:redact(e.message).slice(0,500)};}
}
module.exports={DEFAULTS,STYLE,ACTIONS,ACTION_ISSUES,overviewIntent,overviewContext,normalize,specialist,testIntent,testProposal,effective,instructions,projectFacts,inventory,parseActions,prepareAction,specHash};
