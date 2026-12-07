'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const ROOT=path.resolve(__dirname,'../../docs/guide'),MAX_DOC=16*1024;
const CATALOG=[
 ['start','Conheça o Jubart Code','Primeiros passos','Identidade, proposta e conceitos essenciais.','book',['primeiros passos','conceitos','o que e jubart code','introducao','arquitetura']],
 ['architecture','Arquitetura e funcionamento','Referência','Camadas Electron, orquestração, ferramentas e dados.','layers',['arquitetura','electron','camada','ipc','funcionamento','orquestracao','independente de modelo']],
 ['chat','Conversas, contexto e voz','Primeiros passos','Chat, anexos, arquivos, memória e ditado.','chat',['conversa','chat','microfone','voz','whisper','transcricao','anexar','imagem','captura','memoria','tokens','atalho /docs','compositor']],
 ['projects','Projetos, código e ambiente','Engenharia','Editor, explorador, atalhos e jubart.json.','code',['jubart.json','ambiente','editor','codigo','arquivo','pasta','busca','substituir','runtime','toolchain','projeto']],
 ['models','Provedores de IA e modelos locais','Inteligência artificial','Conexão com IA nativa, APIs e inferência local.','plug',['provedor','modelo','ollama','lm studio','llama.cpp','vllm','codex','claude','deepseek','mistral','qwen','gemini','opencode','integracoes']],
 ['agents','Agentes, especialistas e Super Agente','Inteligência artificial','Pipelines, especialistas, fila, histórico e supervisão.','agent',['super agente','especialista','agente','pipeline','fila','historico','execucao','paralelo','sequencial','orquestracao']],
 ['security','Segurança, autorizações e dados','Referência','Escopo, confirmações, credenciais e isolamento.','shield',['seguranca','autorizacao','permissao','automatico','confirmacao','credencial','token','cofre','privacidade','limite']],
 ['infra','Jubart Infra e MCP','Infraestrutura','Conexões, instalação, monitoramento e operações MCP.','server',['jubart infra','mcp','instalacao','sse','incidente','sql','backup','painel','orbstack','wsl2','atualizacao']],
 ['docker','Docker e infraestrutura do projeto','Infraestrutura','Engine, Compose, containers, redes e volumes.','server',['docker','compose','container','redes','volume','imagem','engine','motor local','infraestrutura']],
 ['api','Laboratório de APIs','Engenharia','HTTP, JSON, multipart, ambientes e coleções.','plug',['laboratorio de apis','teste de api','api','http','multipart','json','parametro','cabecalho','colecao','variavel','formulario','postman']],
 ['product','Design, Mobile, regras de negócio e bugs','Engenharia','Modelagem, protótipos, entrevistas e correções.','spark',['design','uml','mer','wireframe','prototipo','mobile','android','ios','emulador','entrevista','regra de negocio','bug','documentacao do sistema']],
 ['ssh-teams','SSH e colaboração com Jubart Teams','Infraestrutura','Acessos remotos, equipes e compartilhamento.','users',['ssh','jubart teams','p2p','equipe','colaboracao','convite','host','remoto','sftp']],
 ['delivery','Testes, Git e entrega','Engenharia','Laboratório de testes, PRs e implantação.','git',['git','pull request','commit','build','teste','implantacao','entrega','preview','previa','navegador']],
 ['settings','Configurações, skills e automações','Referência','Preferências, personalização, biblioteca e dados.','settings',['configuracao','skill','template','automacao','atalho','menu lateral','tema','aparencia','idioma','notificacao','central de dados','documentacao']]
].map(([id,title,group,summary,icon,keywords])=>Object.freeze({id,title,group,summary,icon,keywords:Object.freeze(keywords)}));
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
async function read(id){const item=CATALOG.find(x=>x.id===id);if(!item)throw Error('Guia de documentação não encontrado.');const file=path.join(ROOT,item.id+'.md'),st=await fs.stat(file);if(!st.isFile()||st.size>MAX_DOC)throw Error('Guia indisponível.');return {...item,body:await fs.readFile(file,'utf8')};}
async function catalog(){return Promise.all(CATALOG.map(item=>read(item.id)));}
function productQuestion(question){const q=fold(question);return /\b(?:jubart code|jubartcode|jubart\.json|jubart teams|jubart infra|super agente|laboratorio de apis|teste de apis|estudio jubart|(?:no|do|neste|deste) jubart)\b/.test(q)&&/\b(?:como|onde|qual|quais|o que|para que|por que|explique|documentacao|guia|ajuda|consultar|usar|configurar|funciona|how|what|where|help|guide|como usar|donde|que es)\b/.test(q);}
function relevant(question){const q=fold(question),rank=CATALOG.map((d,i)=>({id:d.id,score:d.keywords.reduce((n,k)=>n+(q.includes(k)?(k.includes(' ')?4:1):0),0),i})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.i-b.i);
 return rank.length?rank.slice(0,3).map(x=>x.id):['start','security'];
}
async function autoContext(question,already=[]){if(!productQuestion(question))return [];const result=[];let bytes=0;for(const key of relevant(question)){if(already.includes(key))continue;const d=await read(key).catch(()=>null);if(!d)continue;const n=Buffer.byteLength(d.body);if(bytes+n>12000)continue;bytes+=n;result.push({name:'Guia oficial Jubart Code · '+d.title,text:d.body,documentationId:d.id});}return result;}
module.exports={CATALOG,read,catalog,productQuestion,relevant,autoContext};
