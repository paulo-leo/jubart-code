'use strict';
const {randomUUID}=require('node:crypto');

// Decisions are transient and scoped to a specific trusted renderer.
// No default approval, replay, persistence or authorization escalation.
class ConfirmationBroker{
 constructor({timeout=5*60*1000}={}){this.timeout=timeout;this.requests=new Map();}
 request(owner,content){
  if(!owner||owner.isDestroyed()||this.requests.size>=16)return Promise.resolve(false);
  const id=randomUUID();
  return new Promise(resolve=>{
   const timer=setTimeout(()=>this.cancel(id),this.timeout);timer.unref?.();
   this.requests.set(id,{owner,resolve,timer});
   try{owner.send('jubart:confirmation',{...content,id});}catch{this.finish(id,false);}
  });
 }
 finish(id,approved){
  const entry=this.requests.get(id);if(!entry)return false;
  this.requests.delete(id);clearTimeout(entry.timer);entry.resolve(approved===true);return true;
 }
 answer(owner,id,approved){const entry=this.requests.get(id);if(!entry||entry.owner!==owner||typeof approved!=='boolean')return false;return this.finish(id,approved);}
 cancel(id){
  const entry=this.requests.get(id);if(!entry)return;
  this.finish(id,false);
  try{if(!entry.owner.isDestroyed())entry.owner.send('jubart:confirmation-cancel',id);}catch{}
 }
 cancelOwner(owner){for(const [id,e] of this.requests)if(e.owner===owner)this.cancel(id);}
 cancelAll(){for(const id of this.requests.keys())this.cancel(id);}
}
module.exports={ConfirmationBroker};
