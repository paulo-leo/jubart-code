'use strict';
function transient(error){
 if(error?.billingKind)return false;
 const code=String(error?.code||''),message=String(error?.message||error||'');
 if(/(?:unauthori[sz]ed|forbidden|quota|credit|billing|insufficient|rate.limit|\b40[13]\b|\b429\b|credencia|autentica|cancelad|interrompida)/i.test(message))return false;
 return /^(?:ETIMEDOUT|ECONNRESET|EAI_AGAIN|UND_ERR_CONNECT_TIMEOUT|UND_ERR_HEADERS_TIMEOUT)$/.test(code)||/\b(?:ETIMEDOUT|ECONNRESET|EAI_AGAIN|timeout|timed out|fetch failed|connection reset|tempo limite)\b/i.test(message);
}
// Retries only the isolated model request. No project actions are replayed.
async function invoke(call,{signal,enabled=false,onRetry=()=>{}}={}){
 try{return await call();}catch(e){if(!enabled||signal?.aborted||!transient(e))throw e;onRetry();if(signal?.aborted)throw e;return await call();}
}
module.exports={transient,invoke};
