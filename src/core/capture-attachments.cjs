'use strict';
const {id}=require('./security.cjs');
const DECISION_TTL=5*60*1000;
function normalizeImageConfirmation(value,{strict=false}={}){if(typeof value==='boolean')return value;if(strict)throw Error('Preferência de confirmação inválida.');return true;}
class CaptureAttachments{
 constructor({store,requireIdle,readSize,now=Date.now}){this.store=store;this.requireIdle=requireIdle;this.readSize=readSize;this.now=now;this.pending=new Map();}
 check(threadId,captureId){const t=this.store.thread(threadId);this.requireIdle(t);const c=this.store.data.captures.find(x=>x.id===captureId);if(!c)throw Error('Imagem não encontrada.');const exists=t.context.some(x=>x.captureId===captureId);if(!exists&&(t.context.length>=8||t.context.filter(x=>x.kind==='capture').length>=2))throw Error('Limite de imagens ou contextos.');return {t,c,exists};}
 async validated(threadId,captureId){const first=this.check(threadId,captureId);if(!first.exists&&await this.readSize(captureId)>4*1024*1024)throw Error('Imagem maior que 4 MiB; reduza-a antes de anexar.');return this.check(threadId,captureId);}
 prune(){const now=this.now();for(const [key,v] of this.pending)if(v.expiresAt<=now)this.pending.delete(key);}
 async prepare({threadId,captureId}){const record=await this.validated(threadId,captureId);if(record.exists)return {status:'attached',already:true};if(this.store.data.settings.confirmImageAttachments===false)return this.attach(record,false);
 this.prune();for(const [key,v] of this.pending)if(v.threadId===threadId&&v.captureId===captureId)this.pending.delete(key);
 if(this.pending.size>=32)throw Error('Há confirmações de imagem pendentes. Conclua-as antes de continuar.');const decisionId=id(),expiresAt=this.now()+DECISION_TTL;this.pending.set(decisionId,{threadId,captureId,expiresAt});return {status:'confirmation-required',decisionId,captureId,name:record.c.name,threadTitle:record.t.title,expiresAt};}
 async decide({decisionId,approved,remember=false}){if(typeof approved!=='boolean'||typeof remember!=='boolean')throw Error('Preferência de confirmação inválida.');this.prune();const request=this.pending.get(decisionId);if(!request)throw Error('Confirmação de imagem expirada. Anexe a imagem novamente.');this.pending.delete(decisionId);if(!approved)return {status:'cancelled'};const record=await this.validated(request.threadId,request.captureId);if(record.exists)return {status:'attached',already:true};return this.attach(record,remember);}
 async attach(record,remember){const {t,c,exists}=this.check(record.t.id,record.c.id);if(exists)return {status:'attached',already:true};t.context.push({id:id(),kind:'capture',captureId:c.id,name:c.name});if(remember)this.store.data.settings.confirmImageAttachments=false;await this.store.save();return {status:'attached',already:false};}
}
module.exports={CaptureAttachments,normalizeImageConfirmation,DECISION_TTL};
