'use strict';
const vt=s=>JubartI18n.text(s);
let voiceJob=null;
const voiceActive=threadId=>!!voiceJob&&voiceJob.threadId===threadId;
function voiceSettingsPanel(){return append(el('section','card voice-settings-card'),el('h3','',vt('Reconhecimento de voz')),el('p','muted',vt('Dite mensagens em português, inglês ou espanhol. O texto é revisado antes de enviar ao agente.')),button(vt('Configurar transcrição'),showVoiceSettings,{ico:'mic'}));}
async function showVoiceSettings(){
 if(voiceJob)return toast(vt('Finalize a gravação antes de alterar a transcrição.'));
 const status=await call('voice.status'),cfg=status.config,backend=select([{value:'api',label:vt('API compatível (OpenAI / local)')},{value:'local',label:vt('Whisper local (offline)')}],cfg.backend),lang=select([{value:'pt',label:'Português'},{value:'en',label:'English'},{value:'es',label:'Español'},{value:'auto',label:vt('Detectar idioma')}],cfg.language),url=input(cfg.url),model=input(cfg.model),key=input('',status.hasCredential?vt('Chave protegida salva'):'','password'),exe=input(cfg.executable),bin=input(cfg.modelFile);
 const picker=(x,kind)=>append(el('div','voice-file-row'),x,button(vt('Selecionar'),async()=>{const f=await call('voice.pickFile',{kind});if(f)x.value=f;},{ico:'folder'}));
 const api=append(el('div','voice-fields'),field(vt('URL base da API'),url),field(vt('Modelo de transcrição'),model),field(vt('Chave da API de transcrição'),key,vt('Não use o login nativo do Codex ou Claude como chave. HTTP local pode funcionar sem chave.')),el('p','modal-note',vt('A gravação será enviada somente ao endereço configurado. O serviço precisa implementar /audio/transcriptions.'))),local=append(el('div','voice-fields'),field('whisper-cli',picker(exe,'executable')),field(vt('Modelo Whisper (.bin)'),picker(bin,'model')),el('p','modal-note',vt('Instale o Whisper.cpp e obtenha um modelo multilíngue antes de selecionar os arquivos. O áudio permanece no computador.')));
 const toggle=()=>{api.hidden=backend.value!=='api';local.hidden=backend.value!=='local';};backend.addEventListener('change',toggle);toggle();
 const body=append(el('div','voice-fields'),field(vt('Motor de transcrição'),backend),field(vt('Idioma da fala'),lang),api,local,el('p','muted',vt('A gravação começa somente ao clicar no microfone. O áudio não é salvo no histórico.')));
 let close;close=modal(vt('Reconhecimento de voz'),body,[button(vt('Cancelar'),()=>close()),button(vt('Salvar'),async()=>{const payload={backend:backend.value,language:lang.value,url:url.value,model:model.value,executable:exe.value,modelFile:bin.value};if(backend.value==='api'&&key.value)payload.key=key.value;await call('voice.configure',payload);key.value='';close();toast(vt('Transcrição configurada. Clique no microfone para falar.'));},{cls:'btn primary',ico:'save'})]);
}
function voiceMicButton(threadId,busy){const active=voiceActive(threadId),recording=active&&voiceJob.phase==='recording';const b=iconButton(recording?'stop':'mic',vt(recording?'Encerrar e transcrever':'Falar com o agente'),()=>toggleVoice(threadId),busy||!!voiceJob&&!recording);b.classList.add('voice-mic');b.classList.toggle('recording',recording);b.setAttribute('aria-pressed',String(recording));return b;}
function voiceStatusStrip(threadId){if(!voiceActive(threadId))return null;const j=voiceJob,rec=j.phase==='recording',label=rec?'Gravando sua voz…':j.phase==='starting'?'Ativando microfone…':'Transcrevendo sua fala…';const timer=el('span','voice-time',rec?voiceTime(j):'');const strip=append(el('div','voice-status '+j.phase),el('span','voice-dot'),el('span','voice-label',vt(label)),timer,el('span','spacer'),iconButton('close',vt('Cancelar gravação'),()=>cancelVoiceUI()));strip.setAttribute('role','status');return strip;}
function voiceTime(j){const n=Math.min(90,Math.floor((Date.now()-j.started)/1000));return String(Math.floor(n/60))+':'+String(n%60).padStart(2,'0')+' / 1:30';}
function releaseVoice(j){clearInterval(j.timer);clearTimeout(j.deadline);j.stream?.getTracks().forEach(t=>t.stop());try{j.processor?.disconnect();j.source?.disconnect();j.gain?.disconnect();}catch{}if(j.context)void j.context.close().catch(()=>{});}
function cancelVoiceUI({rerender=true}={}){const j=voiceJob;if(!j)return;voiceJob=null;releaseVoice(j);j.blocks=[];if(j.id)void call('voice.cancel',{id:j.id}).catch(()=>{});if(rerender)render();}
function reconcileVoice(){if(voiceJob&&(selectedThread!==voiceJob.threadId||page!=='workspace'||mode!=='chat'||isBusy()))cancelVoiceUI({rerender:false});}
async function toggleVoice(threadId){
 if(voiceActive(threadId)){if(voiceJob.phase==='recording')await finishVoice(voiceJob);return;}
 if(voiceJob||isBusy()||selectedThread!==threadId)return;
 const status=await call('voice.status');if(voiceJob||selectedThread!==threadId||page!=='workspace'||mode!=='chat'||isBusy())return;if(!status.configured)return showVoiceSettings();
 const j={threadId,phase:'starting',blocks:[],count:0};voiceJob=j;render();
 try{
  const lease=await call('voice.begin',{threadId});j.id=lease.id;if(voiceJob!==j){void call('voice.cancel',lease);return;}
  j.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
  if(voiceJob!==j){releaseVoice(j);return;}
  j.context=new AudioContext();await j.context.resume();if(voiceJob!==j){releaseVoice(j);return;}
  j.rate=j.context.sampleRate;j.source=j.context.createMediaStreamSource(j.stream);j.processor=j.context.createScriptProcessor(4096,1,1);j.gain=j.context.createGain();j.gain.gain.value=0;
  j.processor.onaudioprocess=e=>{if(voiceJob!==j||j.phase!=='recording')return;const data=e.inputBuffer.getChannelData(0),left=Math.max(0,j.rate*90-j.count);if(left){const block=new Float32Array(data.subarray(0,left));j.blocks.push(block);j.count+=block.length;}if(j.count>=j.rate*90)void finishVoice(j);};
  j.source.connect(j.processor);j.processor.connect(j.gain);j.gain.connect(j.context.destination);j.phase='recording';j.started=Date.now();j.timer=setInterval(()=>{const t=document.querySelector('.voice-time');if(t)t.textContent=voiceTime(j);},250);j.deadline=setTimeout(()=>void finishVoice(j),90000);render();
 }catch(e){if(voiceJob===j){cancelVoiceUI();toast(vt('Não foi possível acessar o microfone.')+' '+(e.name==='NotAllowedError'?vt('Confira a permissão de microfone do sistema.'):e.message||''),true);}}
}
async function finishVoice(j){
 if(voiceJob!==j||j.phase!=='recording')return;
 j.phase='transcribing';releaseVoice(j);render();
 try{const wav=JubartVoiceAudio.base64(JubartVoiceAudio.encode(j.blocks,j.rate));j.blocks=[];const value=await call('voice.transcribe',{id:j.id,threadId:j.threadId,wav});if(voiceJob!==j)return;if(!value){toast(vt('Nenhuma fala reconhecida.'));return;}
  const old=drafts.get(j.threadId)||'',combined=old+(old&&!/\s$/.test(old)?' ':'')+value;drafts.set(j.threadId,combined);toast(vt('Fala transcrita. Revise e envie ao agente.'));
 }catch(e){if(voiceJob===j)toast(e.message,true);}finally{if(voiceJob===j){voiceJob=null;render();document.querySelector('#composer-input')?.focus();}}
}
window.addEventListener('beforeunload',()=>cancelVoiceUI({rerender:false}));document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelVoiceUI({rerender:false});else render();});
