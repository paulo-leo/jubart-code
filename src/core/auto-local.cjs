'use strict';
const {fail,relativeFile,relativeReadFile}=require('./security.cjs'),projects=require('./projects.cjs'),web=require('./web-delivery.cjs');
const MANIFESTS=new Set(['package.json','composer.json','tsconfig.json','jsconfig.json']);
// A selected automatic conversation permits bounded local presentation work.
// Extra legacy flags still gate external references and other creation scopes.
function readEnabled(policy,project){return policy.mode==='auto'&&policy.projectContext===true&&project.location!=='ssh';}
function enabled(policy,project){return readEnabled(policy,project)&&policy.autoLocal===true;}
function presentationPath(value){try{relativeFile(value);}catch{return false;}if(typeof value!=='string'||/(?:^|[/.-])(?:secret|secrets|credential|credentials|password|token|auth|config|server|api|middleware)(?:[/.-]|$)/i.test(value))return false;return /\.(?:html|css|scss|jsx|tsx|vue|svelte)$/i.test(value)||/^(?:src\/(?:[^/]+\/)*[^/]+|(?:app|main|index|script))\.(?:js|mjs|ts)$/i.test(value);}
function svgReferencePath(value){try{return typeof value==='string'&&/\.svg$/i.test(value)&&relativeReadFile(value)===value&&!/(?:^|[/.-])(?:secret|secrets|credential|credentials|password|token|auth|config|server|api|middleware)(?:[/.-]|$)/i.test(value);}catch{return false;}}
function referencePath(value){return presentationPath(value)||svgReferencePath(value);}
// Explicit requests for a visual change can be phrased as an imperative or
// as a desired appearance. URL contents never grant edit permission.
const VISUAL_SUBJECT=/\b(?:landi\w*|pagina|site|website|frontend|front-end|interface|layout|design|visual|aparencia|parallax|pararax|animacao|animacoes|impactante|estilo|css|componente|ui|ux|logo|logotipo|favicon|marca|identidade visual|paleta|cores|tipografia)\b/;
const VISUAL_EDIT_VERB=/\b(?:melhore|melhorar|ajuste|ajustar|deixar|modifique|modificar|atualize|atualizar|refatore|refatorar|redesign|improve|update|corrija|corrigir|reformule|reformular|refaca|refazer|altere|alterar|edite|editar|mude|mudar|recrie|recriar|redesenhe|redesenhar|remodele|deixe|implemente|use|usar|utilize|utilizar|coloque|colocar|adicione|adicionar|inclua|incluir|incorpore|incorporar|integre|integrar|troque|trocar|substitua|substituir|copie|copiar|importe|importar)\b/;
const VISUAL_DESIRE=/\b(?:quero|queria|gostaria de|preciso de)\s+(?:que\s+)?(?:(?:o|a|um|uma|meu|minha|nosso|nossa)\s+)?(?:visual|design|layout|estilo|interface|aparencia|identidade visual|pagina|site|landing[ -]?page)\s+(?:(?:do|da|deste|desta)\s+(?:site|pagina|projeto|aplicacao|landing[ -]?page)\s+)?(?:(?:seja|fique|tenha)\s+)?(?:parecid[oa]|similar|inspirad[oa]|como|igual|mais\s+\w+|diferente|renovad[oa]|modern[oa]|nov[oa])\b/;
// Normalize common transposed letters only in the request vocabulary.
// This does not change paths, proposals, permission flags or file policies.
function normalizeVisualWording(value){
 return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  .replace(/\b(?:igaul|igula|igaual|igau)\b/g,'igual')
  .replace(/\b(?:pgaina|pagian|pga ina|pagi na|pgina|pagin a)\b/g,'pagina')
  .replace(/\b(?:desgin|desguin|desing|desingn|desg in)\b/g,'design')
  .replace(/\b(?:landipage|landipahge|landpage)\b/g,'landingpage');
}
function webEditIntent(question){
 const q=normalizeVisualWording(String(question||'').replace(/https?:\/\/[^\s]+/gi,' '));
 if(!VISUAL_SUBJECT.test(q))return false;
 // Do not interpret a negated request, a quoted reference or a request for
 // advice as permission to overwrite files.
 if(/\b(?:nao|not|don't|no)\s+(?:(?:quero|queria|preciso|gostaria de)\b|(?:alter(?:e|ar)|edite|editar|mude|mudar)\b)/.test(q))return false;
 if(/\b(?:apenas|somente|so)\s+(?:analise|analisar|compare|comparar|explique|explicar|descreva|descrever|sugira|sugerir|opine|avaliar|avalie|oriente|orientar)\b/.test(q))return false;
 if([...q.matchAll(/\b(?:nao|not|don't|no)\s+([\w-]+)/g)].some(m=>VISUAL_EDIT_VERB.test(m[1])))return false;
 if(/^(?:por favor[, ]+)?(?:como (?:posso|faco|fazer|melhorar|refazer)|quero saber|gostaria de saber|explique|compare|sugira|oriente)\b/.test(q.trim()))return false;
 return VISUAL_EDIT_VERB.test(q)||VISUAL_DESIRE.test(q)||/\b(?:quero|queria|gostaria de)\s+(?:(?:um|uma|o|a)\s+)?(?:efeito\s+)?(?:parallax|pararax|animacao|animacoes)\b/.test(q);
}
// Keep non-executing documentation work local and only for explicitly
// requested project documentation. Agent instructions and protected files
// remain outside the automatic edit scope.
function documentationPath(value){
 try{if(relativeFile(value)!==value)return false;}catch{return false;}
 if(/(?:^|[/.-])(?:agents?|skills?|claude|codex|prompts?|instructions?|secret|secrets|credentials?|password|token|auth|config|security)(?:[/.-]|$)/i.test(value))return false;
 return /^(?:README|CHANGELOG)\.md$/i.test(value)||/^docs\/(?:[^/]+\/)*[^/]+\.md$/i.test(value);
}
function documentationIntent(question){
 const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 return /\b(?:crie|gere|escreva|edite|atualize|melhore|corrija|documente|write|update|edit|document)\b/.test(q)&&/\b(?:readme|changelog|documentacao|documentation|docs\/|guia)\b/.test(q)&&! /\b(?:nao|not|don't|no)\s+(?:crie|gere|escreva|edite|atualize|melhore|corrija|documente|write|update|edit|document)\b/.test(q);
}
function explicitSourcePath(value,question){
 try{if(relativeFile(value)!==value)return false;}catch{return false;}
 if(!/\.(?:php|py|rb|go|rs|java|kt|cs|c|cpp|h|js|mjs|cjs|jsx|ts|tsx|vue|svelte|md|txt)$/i.test(value)||/(?:^|[/.-])(?:secret|secrets|credentials?|password|token|auth|config|server|api|middleware|agents?|skills?|claude|codex|prompts?|instructions?|security)(?:[/.-]|$)/i.test(value))return false;
 return String(question||'').split(/[\s`"'(),;]+/).map(v=>v.replace(/^\.\//,'').replace(/[.?!:]$/,'')).includes(value);
}
function documentationScope(policy,project,question){return enabled(policy,project)&&policy.autoLocalScope==='project-edit'&&documentationIntent(question);}
function editablePath(policy,project,question,file){return readEnabled(policy,project)&&(webEditIntent(question)&&presentationPath(file)||documentationScope(policy,project,question)&&documentationPath(file));}
function canEditScope(policy,project,question){return readEnabled(policy,project)&&(webEditIntent(question)||documentationScope(policy,project,question));}
function canRead(action,policy,project,thread,question=''){return readEnabled(policy,project)&&action.kind==='read_file'&&(MANIFESTS.has(action.path)||thread.context?.some(c=>c.kind==='file'&&c.path===action.path)||presentationPath(action.path)||(webEditIntent(question)&&svgReferencePath(action.path))||(enabled(policy,project)&&policy.autoLocalScope==='project-edit'&&(documentationPath(action.path)||explicitSourcePath(action.path,question))));}
function canEdit(policy,project,question,proposals,proofs){return canEditScope(policy,project,question)&&proposals.length>0&&proposals.every(p=>p.state==='review'&&editablePath(policy,project,question,p.path)&&(p.exists?typeof p.hash==='string'&&proofs.get(p.path)===p.hash:p.hash===null));}
async function pendingVisualDelivery(policy,project,continued){
 if(!continued?.active||!canEditScope(policy,project,continued.intent))return null;
 const message=continued.related?.at(-1),proposals=message?.proposals||[];
 // Never revive a discarded proposal, a partial delivery, or an unrelated turn.
 if(!proposals.length||proposals.length>8||proposals.some(p=>p.state!=='review'||!presentationPath(p.path)))return null;
 const proofs=new Map();
 for(const a of message.actions||[]){
  if(a.kind!=='read_file'||a.state!=='complete'||a.automatic!==true||!presentationPath(a.path))continue;
  const prefix='Arquivo lido: '+a.path+' · SHA-256 ',hash=typeof a.output==='string'&&a.output.startsWith(prefix)?a.output.slice(prefix.length):'';
  if(/^[a-f0-9]{64}$/.test(hash))proofs.set(a.path,hash);
 }
 if(!canEdit(policy,project,continued.intent,proposals,proofs))return null;
 try{
  const fence=String.fromCharCode(96).repeat(3),files=projects.parseProposal(fence+'jubart-files\n'+JSON.stringify(proposals.map(p=>({path:p.path,content:p.content})))+'\n'+fence).files;
  const checked=await projects.prepare(project,files);
  if(checked.some((p,i)=>p.path!==proposals[i].path||p.hash!==proposals[i].hash))return null;
  return {messageId:message.id,files,proofs,bases:new Map(proposals.map(p=>[p.path,p.hash]))};
 }catch{return null;}
}

async function presentationInventory(project){const listing=await projects.walk(project,{includeVisualReferences:true});return listing.rows.filter(x=>x.type==='file'&&referencePath(x.path)).slice(0,80).map(x=>x.path);}

// A targeted asset lookup fills older cached inventories without repeating
// the entire project scan or accessing directories outside the project.
async function svgInventory(project){
 const out=new Set();
 for(const directory of ['', 'public','public/assets','assets','src/assets','static','static/assets']){
  try{const listing=await projects.walk(project,{directory,shallow:true,includeVisualReferences:true});for(const entry of listing.rows){if(entry.type==='file'&&svgReferencePath(entry.path))out.add(entry.path);if(out.size>=20)return [...out];}}catch{}
 }
 return [...out];
}
function relevantPresentationPaths(paths,question,known=[]){
 const q=String(question||'').toLowerCase(),visualReference=/\b(?:logo|logotipo|marca|favicon|landing|landi\w*|identidade visual|paleta|cores)\b/i.test(q);
 const rank=p=>{const v=p.toLowerCase(),base=v.split('/').at(-1);
  if(q.includes(v))return 0;
  if(svgReferencePath(p))return /(?:logo|icon|brand|marca|favicon)/i.test(v)&&visualReference?1:5;
  if(visualReference&&/(?:landing|hero|header|brand|logo|home)/i.test(v))return 1;
  if(/^(?:app|main|index)\.(?:jsx|tsx|vue|svelte|html|js|ts|css)$/.test(base))return 2;
  if(/^(?:styles?|global|globals|layout)\.(?:css|scss|jsx|tsx|vue)$/.test(base))return 3;
  return 5;
 };
 const preferred=paths.filter(p=>referencePath(p)&&rank(p)<5).sort((a,b)=>rank(a)-rank(b));
 const assets=visualReference?[...new Set([...known,...preferred].filter(svgReferencePath))].slice(0,2):[];return [...new Set([...assets,...known.filter(presentationPath),...preferred])].slice(0,6);
}

const CREATE=/\b(?:crie|criar|create|desenvolva|desenvolver|construa|construir|implemente|implementar|adicione|adicionar|add|gere|gerar|generate|escreva|write)\b/i;
const DENY=/\b(?:não|nao|not|don't|no)\s+(?:crie|criar|create|desenvolva|construa|implemente|adicione|gere|escreva)\b/i;
const EXT_WEB=/\.(?:html|css|scss|js|mjs|jsx|ts|tsx|vue|svelte|json|md)$/i;
const EXT_PROJECT=/\.(?:html|css|scss|js|mjs|cjs|jsx|ts|tsx|vue|svelte|json|md|txt|php|py|rb|go|rs|java|kt|cs|c|cpp|h|xml|toml)$/i;
function canCreate(policy,project,question,proposals){const general=['project','project-edit'].includes(policy.autoLocalScope);return enabled(policy,project)&&(general||web.webIntent(question))&&CREATE.test(question)&&!DENY.test(question)&&proposals.length>0&&proposals.every(p=>p.state==='review'&&!p.exists&&p.hash===null&&p.path!=='jubart.json'&&(general?EXT_PROJECT:EXT_WEB).test(p.path));}
function locationIntent(question){return /\b(?:qual pasta|qual diretório|onde (?:est[áa]|ficam?|salvou|criou)|caminho (?:do projeto|absoluto)|which folder|project path|where (?:is|did)|en qu[eé] carpeta)\b/i.test(String(question||''));}
function openIntent(question){if(/\b(?:não|nao|not|don't|no)\s+(?:abra|abrir|exiba|mostre|open|mostrar|ver)\b/i.test(String(question||'')))return false;return /\b(?:abra|abrir|exiba|mostre|open|mostrar|ver)\s+(?:(?:o|a|no|na|the|el|la|uma?)\s+)?(?:pr[eé]via|aplica[çc][ãa]o|p[aá]gina|site|preview|landing[ -]?page|app|navegador|projeto)\b/i.test(String(question||''));}
// A direct request for the current result is a local preview operation, not
// an instruction to generate new files or execute arbitrary project scripts.
function previewDeliveryIntent(question){
 const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
 if(/\b(?:nao|not|don't|no)\s+/.test(q))return false;
 const intro='(?:(?:por favor|entao)[, ]+)?(?:(?:eu )?quero que (?:vc|voce) )?';
 const target='(?:(?:o|a|meu|minha|este|esse|esta|essa) )?(?:projeto|proejto|aplicacao|pagina|site|landing[ -]?page|app|previa)';
 const action='(?:execute|executar|inicie|inicia|rode|rodar|abra|abrir|coloque para rodar)';
 const link='(?:(?:me de|de-me|me envie|envie|me passe|passe|forneca|mostre|me mostre) (?:o )?(?:link|endereco)|(?:eu )?quero (?:o )?(?:link|endereco))';
 const suffix='(?: (?:para|pra) (?:eu |mim )?(?:ver|vwer|visualizar|acessar|conferir|testar|abrir)(?: (?:(?:o|a) )?(?:resultado(?: final)?|projeto|pagina|site|aplicacao|previa))?)?';
 return new RegExp('^'+intro+action+'(?: '+target+')?(?: e '+link+'(?: (?:do|da) '+target+')?)?'+suffix+'$').test(q)&&new RegExp('(?:'+target+'|'+link+'|resultado)').test(q)||
 new RegExp('^(?:(?:por favor|entao)[, ]+)?'+link+'(?: (?:do|da) '+target+')?'+suffix+'$').test(q);
}
// Continue the latest delivery goal when the user explicitly asks to
// validate and deliver the result. Do not interpret a general question or
// a vague confirmation as authorization to start a project.
function validationDeliveryIntent(question,previousGoal=''){
 const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 if(/\b(?:nao|not|don't|no)\s+(?:valid\w*|test\w*|execut\w*|rod\w*|inici\w*)/.test(q)||/^(?:como|por que|porque|explique|quero saber)\b/.test(q))return false;
 if(/\b(?:crie|criar|desenvolva|implemente|modifique|altere|edite|refatore|melhore|corrija|reformule|adicione|integre|construa)\b/.test(q))return false;
 if(!/\b(?:validar|valide|validacao|teste|testar|verifique|verificar|confira)\b/.test(q)||! /\b(?:entreg\w*|emntreg\w*|resultado|resul\w{2,8}|link|endereco)\b/.test(q))return false;
 return /\b(?:projeto|proejto|pagina|site|landingpage|landing[ -]?page|aplicacao|previa)\b/.test(q)||previewDeliveryIntent(previousGoal)||web.webIntent(previousGoal)&&/\b(?:crie|criar|melhore|ajuste|refaca|desenvolv\w*|quero|execute|valide)\b/i.test(previousGoal);
}
function combinedDeliveryIntent(question){
 const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 if(!webEditIntent(question)&&!web.webIntent(question))return false;
 if(/^(?:como|por que|porque|explique|quero saber)\b/.test(q)||/\b(?:nao|not|don't|no)\s+(?:execut\w*|rod\w*|valid\w*|test\w*|inici\w*|abr\w*)/.test(q))return false;
 // An explicit second instruction to build/validate/deliver the selected project.
 return /\b(?:e|depois|ao final|no final|em seguida|apos isso)\s+(?:(?:ao|no) final\s+)?(?:execute|executar|rode|rodar|valide|validar|teste|testar|compile|compilar|abra|abrir|inicie|iniciar)\b/.test(q)||/\b(?:e|depois|ao final|no final)\s+(?:me (?:de|entregue|passe|envie)|entregue)\s+(?:o )?(?:link|endereco|resultado final)\b/.test(q);
}
function gitStatusIntent(question){const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return /\bgit\s+status\b|\b(?:estado|status|situacao|mudancas|alteracoes)\s+(?:do|no|de)\s+(?:git|repositorio)\b/.test(q)&&!/\b(?:nao|not|don't)\s+(?:consulte|verifique|execute|rode)\b/.test(q);}
function staticValidationIntent(question){const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();return /\b(?:verifique|verificar|teste|testar|valide|validar|confira|check)\b/.test(q)&&/\b(?:pagina|landing|site|website|previa|html)\b/.test(q)&&!/\b(?:nao|not|don't)\s+(?:verifique|teste|valide|confira)\b/.test(q);}
async function verifyCreated(project,proposals){const checks=[];for(const p of proposals){try{const file=await projects.inspect(project,p.path);if(p.hash!==file.hash)throw Error('Arquivo mudou após gravação.');if(p.path.endsWith('.json'))JSON.parse(file.text);checks.push({path:p.path,state:'complete',hash:file.hash,detail:p.path.endsWith('.json')?'Gravação confirmada e JSON válido.':'Gravação confirmada por SHA-256.'});}catch(e){checks.push({path:p.path,state:'error',detail:fail(e)});}}return checks;}

async function read(project,action){try{const svg=svgReferencePath(action.path);const file=await projects.inspect(project,action.path,{allowMissing:true,...(svg?{pathPolicy:relativeReadFile}:{})});if(!file.exists)return {state:'unavailable',output:'Arquivo não encontrado: '+action.path};if(svg){
 // SVG is inspected as data. Reject active markup and external references.
 require('./external-references.cjs').validateSvg(file.text);
 // Include real observed color literals even when the vector is too large.
 const colors=[...new Set([...file.text.matchAll(/(?:#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\([^()]{1,50}\)|hsla?\([^()]{1,50}\))/g)].map(m=>m[0]))].slice(0,48);
 const context=JSON.stringify({path:action.path,colors,source:Buffer.byteLength(file.text)<=12000?file.text:undefined,limited:Buffer.byteLength(file.text)>12000});
 return {state:'complete',output:'Referência SVG verificada: '+action.path+' · SHA-256 '+file.hash,context,hash:file.hash};
 }if(Buffer.byteLength(file.text)>(presentationPath(action.path)?24000:12000))return {state:'unavailable',output:'Arquivo excede o limite de contexto automático.'};return {state:'complete',output:'Arquivo lido: '+action.path+' · SHA-256 '+file.hash,context:file.text,hash:file.hash};}catch(e){return {state:'unavailable',output:fail(e)};}}
module.exports={readEnabled,enabled,canRead,canCreate,canEdit,canEditScope,editablePath,documentationPath,documentationIntent,explicitSourcePath,pendingVisualDelivery,webEditIntent,normalizeVisualWording,presentationPath,svgReferencePath,referencePath,presentationInventory,svgInventory,relevantPresentationPaths,read,locationIntent,openIntent,previewDeliveryIntent,validationDeliveryIntent,combinedDeliveryIntent,gitStatusIntent,staticValidationIntent,verifyCreated};
