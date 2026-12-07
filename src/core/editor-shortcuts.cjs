'use strict';
const ACTIONS=Object.freeze([
 {id:'save',label:'Salvar arquivo',description:'Grava o arquivo ativo, quando houver alterações não salvas.'},
 {id:'find',label:'Buscar no arquivo',description:'Abre a pesquisa no editor.'},
 {id:'replace',label:'Substituir no arquivo',description:'Busca e substitui texto no arquivo ativo.'},
 {id:'quickOpen',label:'Abrir arquivo ou pasta',description:'Localiza caminhos em todo o projeto.'},
 {id:'projectSearch',label:'Pesquisar no projeto',description:'Busca referências no conteúdo dos arquivos.'},
 {id:'gotoLine',label:'Ir para linha',description:'Navega diretamente para uma linha do código.'},
 {id:'saveAll',label:'Salvar todos os arquivos',description:'Grava as alterações de todas as abas abertas.'},
 {id:'closeTab',label:'Fechar aba ativa',description:'Fecha o arquivo ativo, protegendo alterações não salvas.'},
 {id:'nextTab',label:'Próxima aba',description:'Seleciona a próxima aba no painel ativo.'},
 {id:'previousTab',label:'Aba anterior',description:'Seleciona a aba anterior no painel ativo.'},
 {id:'codeExplorer',label:'Alternar explorador de arquivos',description:'Mostra ou oculta o explorador e a pesquisa do projeto.'},
 {id:'codeSidebar',label:'Alternar menu lateral no editor',description:'Mostra ou oculta a navegação principal durante a edição.'},
 {id:'codeFocus',label:'Alternar foco do editor',description:'Expande o código e restaura o layout anterior ao sair.'},
 {id:'chatFocus',group:'chat',label:'Alternar modo foco',description:'Expande o chat ou restaura as duas laterais.'},
 {id:'chatInspector',group:'chat',label:'Alternar painel do projeto',description:'Abre ou recolhe o painel direito do chat.'},
 {id:'chatFiles',group:'chat',label:'Arquivos no chat',description:'Abre a aba de arquivos do projeto no chat.'},
 {id:'chatActivity',group:'chat',label:'Atividade dos agentes',description:'Exibe a fila e o estado dos agentes no painel direito.'},
 {id:'chatContext',group:'chat',label:'Contexto no chat',description:'Exibe as referências e ferramentas do projeto.'},
 {id:'focusComposer',group:'chat',label:'Focar campo de mensagem',description:'Leva o cursor ao compositor do chat.'},
 {id:'chatAttachFile',group:'chat',label:'Anexar arquivo ao chat',description:'Abre a seleção de arquivos para o contexto.'},
 {id:'chatAttachMcp',group:'chat',label:'Anexar contexto MCP',description:'Abre a seleção das conexões MCP.'},
 {id:'chatAppearance',group:'chat',label:'Aparência do chat',description:'Abre a personalização de cores e animações.'},
 {id:'chatTerminal',group:'chat',label:'Alternar terminal no chat',description:'Mostra ou oculta o terminal integrado à conversa.'},
 {id:'newChat',group:'navigation',label:'Nova conversa',description:'Inicia uma conversa no projeto selecionado.'},
 {id:'modeChat',group:'navigation',label:'Abrir modo Chat',description:'Volta à conversa atual.'},
 {id:'modeCode',group:'navigation',label:'Abrir modo Código',description:'Exibe o editor do projeto.'},
 {id:'modeTerminal',group:'navigation',label:'Abrir modo Terminal',description:'Exibe o terminal do estúdio sem executar comandos.'},
 {id:'modeBrowser',group:'navigation',label:'Abrir modo Navegador',description:'Exibe o navegador integrado.'},
 {id:'projectCatalog',group:'navigation',label:'Abrir projetos',description:'Exibe a listagem de projetos.'},
 {id:'openLearning',group:'navigation',label:'Abrir Aprendizado',description:'Abre os algoritmos, fluxogramas e o laboratório didático de IA.'},
 {id:'openAgents',group:'navigation',label:'Abrir agentes',description:'Exibe a configuração e o histórico de agentes.'},
 {id:'openIntegrations',group:'navigation',label:'Abrir integrações',description:'Exibe os modelos e as conexões cadastrados.'},
 {id:'openSettings',group:'navigation',label:'Abrir configurações',description:'Abre as preferências gerais do estúdio.'},
 {id:'resetPanelWidths',group:'navigation',label:'Restaurar largura dos painéis',description:'Restaura o tamanho padrão do menu lateral, explorador e painel do projeto.'},
 {id:'openShortcuts',group:'navigation',label:'Abrir atalhos',description:'Abre a lista de atalhos personalizáveis.'}
].map(a=>Object.freeze({group:'editor',...a})));
const defaults=(platform=process.platform)=>({save:'Mod+s',find:'Mod+f',replace:platform==='darwin'?'Mod+Alt+f':'Mod+h',quickOpen:'Mod+p',projectSearch:'Mod+Shift+f',gotoLine:'Mod+g',saveAll:'Mod+Shift+s',closeTab:platform==='darwin'?'Mod+Alt+w':'Mod+w',nextTab:platform==='darwin'?'Mod+Alt+arrowright':'Mod+pagedown',previousTab:platform==='darwin'?'Mod+Alt+arrowleft':'Mod+pageup',codeExplorer:'Mod+Alt+b',codeSidebar:'Mod+b',codeFocus:'Mod+Alt+enter',chatFocus:'Mod+Shift+enter',chatInspector:'Mod+Shift+i',chatFiles:'Mod+Shift+e',chatActivity:'Mod+Shift+a',chatContext:'Mod+Shift+d',focusComposer:'Mod+Shift+m',chatAttachFile:'',chatAttachMcp:'',chatAppearance:'',chatTerminal:'',newChat:'Mod+Shift+n',modeChat:'Mod+Alt+c',modeCode:'Mod+Alt+e',modeTerminal:'Mod+Shift+t',modeBrowser:'Mod+Shift+o',projectCatalog:'Mod+Shift+p',openLearning:'Mod+Shift+l',openAgents:'',openIntegrations:'',openSettings:'',resetPanelWidths:'Mod+Alt+0',openShortcuts:'Mod+,'});
function canonical(raw){
 if(raw===''||raw===null)return '';
 if(typeof raw!=='string'||raw.length>45)throw Error('Atalho inválido.');const parts=raw.split('+'),key=parts.pop()?.toLowerCase();
 if(!/^(?:[a-z0-9,.]|f(?:[1-9]|1[0-2])|pageup|pagedown|arrowleft|arrowright|arrowup|arrowdown|enter|escape|space)$/.test(key||''))throw Error('Use letra, número, F1–F12, setas, Enter, Esc, espaço, vírgula ou Page Up/Down.');
 if(parts.some(x=>!['Mod','Ctrl','Meta','Alt','Shift'].includes(x))||new Set(parts).size!==parts.length||!parts.some(x=>['Mod','Ctrl','Meta','Alt'].includes(x)))throw Error('Utilize Ctrl, Cmd ou Alt junto à tecla.');
 if(parts.includes('Mod')&&(parts.includes('Ctrl')||parts.includes('Meta')))throw Error('Combine apenas um modificador principal.');
 return ['Mod','Ctrl','Meta','Alt','Shift'].filter(x=>parts.includes(x)).join('+')+'+'+key;
}
function physical(value,platform){const parts=value.split('+');if(parts[0]==='Mod'){parts[0]=platform==='darwin'?'Meta':'Ctrl';}return parts.join('+');}
function normalize(raw,{strict=false,platform=process.platform}={}){
 const base=defaults(platform);if(raw===undefined||raw===null)return base;
 if(typeof raw!=='object'||Array.isArray(raw)){if(strict)throw Error('Atalhos inválidos.');return base;}
 try{
  if(Object.keys(raw).some(k=>!Object.hasOwn(base,k)))throw Error('Atalho desconhecido.');
  const out={},seen=new Set();
  // A legacy customization takes precedence over new defaults. A conflicting
  // new command starts unassigned instead of resetting an user's shortcuts.
  const order=strict?ACTIONS:[...ACTIONS.filter(a=>Object.hasOwn(raw,a.id)),...ACTIONS.filter(a=>!Object.hasOwn(raw,a.id))];
  for(const a of order){
   let value=Object.hasOwn(raw,a.id)?canonical(raw[a.id]):base[a.id],chord=physical(value,platform);
   if(chord&&seen.has(chord)){if(strict)throw Error('Dois comandos usam o mesmo atalho.');value='';chord='';}
   if(chord)seen.add(chord);out[a.id]=value;
  }return out;
 }catch(e){if(strict)throw e;return base;}
}
module.exports={ACTIONS,defaults,canonical,physical,normalize};
