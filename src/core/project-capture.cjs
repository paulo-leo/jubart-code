'use strict';
const {id}=require('./security.cjs');
function intent(question){
 const q=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/\b(?:nao|not|don't|no)\s+(?:tire|capture|captur\w*|faca|gere|take)\b/.test(q)||/\b(?:desktop|computador|monitor|tela inteira|outra janela|terminal|meu pc)\b/.test(q))return null;
 if(!/\b(?:print|screenshot|captura\w*|captur[ae]\w*|imagem da tela|captura de pantalla)\b/.test(q)||!/\b(?:tire|tirar|faca|fazer|capture|capturar|gere|gerar|take|mostre|analise|analisar|verifique|veja|analyze|inspect|analiza|revisa|captura)\b/.test(q))return null;
 const analyze=/\b(?:analise|analisar|verifique|avalie|review|analyze|inspect|diagnostique|analiza|revisa)\b/.test(q);
 const edit=/\b(?:melhore|modifique|altere|ajuste|atualize|corrija|implemente|crie|desenvolva|redesign|update|fix|adicione)\b/.test(q);
 return {when:edit?'after':'before',analyze:analyze&&!edit,only:!edit&&!analyze};
}
function supportsImage(provider){return !!provider&&['openai','anthropic','responses','codex-native','claude-native'].includes(provider.kind);}
function receipt(c){return {captureId:c.id,name:c.name,width:c.width,height:c.height,at:c.at};}
// Capture only the user's selected, previously verified project preview.
// The production callback owns the native window and local HTTP isolation.
async function recordCapture(message,project,callback,{includeImage=false,signal,fresh=false,strictActive=false}={}){
 if(signal?.aborted)throw Error('Captura interrompida.');
 const c=await callback(project,{includeImage,signal,fresh,strictActive});if(!c?.id)throw Error('Captura não confirmada.');
 message.captures||=[];message.captures.push(receipt(c));
 message.actions||=[];message.actions.push({id:id(),kind:'capture_preview',label:'Capturar prévia do projeto',state:'complete',automatic:true,output:'Captura registrada · '+(c.width||'—')+' × '+(c.height||'—')+' px',finishedAt:new Date().toISOString()});
 return c;
}
module.exports={intent,supportsImage,receipt,recordCapture};
