'use strict';
const lt=s=>JubartI18n.text(s),localCaptureCache=new Map();
async function importComputerFile(){
 if(!thread()||isBusy())return toast(lt('Abra uma conversa disponível.'),true);
 const r=await call('project.asset.import',{threadId:selectedThread});if(r)toast(lt('Arquivo importado no projeto: ')+r.destination);
}
async function captureProjectInChat(){if(!thread()||isBusy())return toast(lt('Abra uma conversa disponível.'),true);toast(lt('Capturando a prévia…'));await call('capture.project.message',{threadId:selectedThread});scrollFollow=true;render();}
function showLocalTools(){
 const tr=lt;let close;
 const item=(ico,title,detail,fn)=>append(button('',async()=>{close();await fn();},{cls:'local-tool-row',title:tr(title)}),append(el('span','local-tool-icon'),icon(ico)),append(el('span','local-tool-description'),el('strong','',tr(title)),el('small','muted',tr(detail))),icon('chevron'));
 close=modal(tr('Ferramentas locais'),append(el('div','local-tools-list'),item('file','Importar arquivo do computador','Escolha uma logo, imagem ou arquivo externo. O destino real é adicionado ao contexto.',importComputerFile),item('panel','Capturar prévia do projeto','Registre uma captura da aplicação local diretamente na conversa.',captureProjectInChat),item('panel','Capturar tela ou janela','Escolha manualmente o monitor ou a janela que deseja compartilhar.',captureScreen),item('layers','Imagens e capturas','Abra a biblioteca de imagens e anexe capturas para análise.',capturesPicker),item('terminal','Terminal integrado','Abra o terminal interativo do projeto.',()=>{terminalDrawer=true;render();}),el('p','modal-note',tr('O modo automático pode captar a prévia local quando solicitado. A captura de outras janelas exige sua escolha; o agente não recebe controle irrestrito do desktop.'))),[button(tr('Fechar'),()=>close())]);
}
function captureData(id){if(!localCaptureCache.has(id)){if(localCaptureCache.size>=8)localCaptureCache.delete(localCaptureCache.keys().next().value);localCaptureCache.set(id,call('capture.preview',{id}).catch(e=>{localCaptureCache.delete(id);throw e;}));}return localCaptureCache.get(id);}
function chatCaptureCard(ref){
 const tr=lt,c=(state.captures||[]).find(c=>c.id===ref.captureId);if(!c)return el('small','muted',tr('Captura não disponível.'));
 const picture=el('img','chat-capture-image');picture.alt=c.name;picture.loading='lazy';const previewImage=()=>captureData(c.id).then(data=>picture.src=data).catch(()=>picture.alt=tr('Captura não disponível.'));void previewImage();
 const show=async()=>{const data=await captureData(c.id);let close;close=modal(c.name,img(data,'capture-preview'),[button(tr('Fechar'),()=>close()),button(tr('Anexar para análise'),async()=>{close();await attachCapture(c);},{cls:'btn primary',ico:'attach',disabled:isBusy()})],true);};
 const card=append(el('figure','chat-capture-card'),append(el('button','chat-capture-image-button'),picture),append(el('figcaption'),append(el('div'),el('strong','',ref.name||c.name),ref.width&&ref.height?el('small','muted',ref.width+' × '+ref.height+' px'):null),button(tr('Anexar para análise'),()=>attachCapture(c),{cls:'btn small',ico:'attach',disabled:isBusy()})));
 card.querySelector('.chat-capture-image-button').type='button';card.querySelector('.chat-capture-image-button').title=tr('Visualizar');card.querySelector('.chat-capture-image-button').addEventListener('click',action(show));return card;
}
function messageCaptureRefs(m){return m.role==='user'?(m.context||[]).filter(c=>c.kind==='capture'&&c.captureId):m.captures||[];}
