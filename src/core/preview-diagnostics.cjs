'use strict';
const {redact,hasSecret}=require('./security.cjs');
const MAX_ENTRIES=80,MAX_BYTES=12000;
function localOrigin(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)&&!u.username&&!u.password?u.origin:null;}catch{return null;}}
function clean(value,limit=1000){
 const text=String(value??'').slice(0,8000);
 // Never relay credential-bearing console messages, query strings or fragments.
 if(hasSecret(text)||/\b(?:cookie|set-cookie|authorization|password|passwd|senha|secret|credential|credencial|token|api[_ -]?key|session[_ -]?id)\b\s*[:=]/i.test(text)||/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/.test(text))return '[mensagem sensível omitida]';
 return redact(text.replace(/https?:\/\/[^\s"'<>]+/gi,raw=>{try{const u=new URL(raw);return u.origin+u.pathname;}catch{return '[URL omitida]';}}).replace(/[\x00-\x08\x0b-\x1f\x7f]/g,' ')).slice(0,limit);
}
function sourceName(url,origin){try{const u=new URL(url);if(u.origin!==origin)return null;return clean(u.pathname,180);}catch{return null;}}
class PreviewDiagnostics{
 constructor(){this.reset(null);}
 reset(url){this.origin=localOrigin(url);this.entries=[];this.bytes=0;this.dropped=0;this.startedAt=new Date().toISOString();}
 observe({frameURL,source,level,message,line}={}){
  if(!this.origin||localOrigin(frameURL)!==this.origin||!['debug','info','warning','error'].includes(level)||typeof message!=='string')return;
  const file=sourceName(source,this.origin);
  // Local page scripts only; ignore third-party scripts and DevTools evaluation.
  if(!file)return;
  const entry={at:new Date().toISOString(),level,message:clean(message),source:file,line:Number.isInteger(line)&&line>=0?line:null},size=Buffer.byteLength(JSON.stringify(entry));
  if(size>MAX_BYTES)return;
  while(this.entries.length>=MAX_ENTRIES||this.bytes+size>MAX_BYTES){const old=this.entries.shift();if(!old)break;this.bytes-=Buffer.byteLength(JSON.stringify(old));this.dropped++;}
  this.entries.push(entry);this.bytes+=size;
 }
 snapshot(url){if(!this.origin||localOrigin(url)!==this.origin)throw Error('O console não corresponde à prévia local atual.');return {origin:this.origin,startedAt:this.startedAt,observedAt:new Date().toISOString(),entries:this.entries.map(x=>({...x})),dropped:this.dropped,limitations:'Somente mensagens observadas do console da página local desde a navegação. Não inclui cookies, cabeçalhos, corpos de requisição ou console de terceiros.'};}
}
function intent(value){
 const q=String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/\b(?:nao|not|don't|no)\s+(?:inspecione|verifique|analise|consulte|leia|capture|mostre|corrija)\b/.test(q))return false;
 const action=/\b(?:inspecione|inspecionar|verifique|verificar|analise|analisar|consulte|consultar|leia|ler|veja|mostre|diagnostique|diagnosticar|corrija|corrigir|investigue|investigar|check|inspect|debug|analyze|review|analiza|inspecciona|consulta|revisa)\b/;
 return action.test(q)&&(/\b(?:console|consola)\b/.test(q)||/\b(?:navegador|browser|previa)\b/.test(q)&&/\b(?:logs?|erros?|bugs?|inspecion\w*|diagnostic\w*)\b/.test(q));
}
module.exports={PreviewDiagnostics,localOrigin,intent,clean};
