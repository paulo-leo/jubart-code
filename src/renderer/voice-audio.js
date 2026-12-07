'use strict';
(function(root){
 const RATE=16000,MAX_SECONDS=90;
 function encode(blocks,sampleRate){
  if(!Number.isFinite(sampleRate)||sampleRate< RATE||sampleRate>192000)throw Error('Taxa de áudio não suportada.');
  const size=Math.min(blocks.reduce((n,b)=>n+b.length,0),sampleRate*MAX_SECONDS);
  const samples=new Float32Array(size);let offset=0;
  for(const b of blocks){const part=b.subarray(0,size-offset);samples.set(part,offset);offset+=part.length;if(offset>=size)break;}
  const n=Math.floor(size*RATE/sampleRate),buf=new ArrayBuffer(44+n*2),v=new DataView(buf);
  const ascii=(at,s)=>{for(let i=0;i<s.length;i++)v.setUint8(at+i,s.charCodeAt(i));};
  ascii(0,'RIFF');v.setUint32(4,36+n*2,true);ascii(8,'WAVE');ascii(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,RATE,true);v.setUint32(28,RATE*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);ascii(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++){const start=Math.floor(i*sampleRate/RATE),end=Math.min(size,Math.floor((i+1)*sampleRate/RATE));let sum=0;for(let j=start;j<end;j++)sum+=samples[j]||0;const x=Math.max(-1,Math.min(1,sum/(end-start)));v.setInt16(44+i*2,Math.round(x*(x<0?32768:32767)),true);}
  return new Uint8Array(buf);
 }
 function base64(bytes){let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw);}
 const api={RATE,MAX_SECONDS,encode,base64};if(typeof module==='object'&&module.exports)module.exports=api;else root.JubartVoiceAudio=api;
})(globalThis);
