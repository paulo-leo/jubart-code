'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {decodeDesignFile,normalizedPackage}=require('./product.cjs');
const MAX=128000;
async function readDesignFile(file){const f=await fs.open(file,'r');try{const st=await f.stat();if(!st.isFile()||st.size>MAX)throw Error('Arquivo de design inválido ou sensível.');const buf=Buffer.alloc(MAX+1),{bytesRead}=await f.read(buf,0,buf.length,0);if(bytesRead>MAX)throw Error('Arquivo de design inválido ou sensível.');let data;try{data=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(buf.subarray(0,bytesRead)));}catch{throw Error('Arquivo de design inválido ou sensível.');}return decodeDesignFile(data);}finally{await f.close();}}
async function writeDesignFile(file,raw){const pkg=normalizedPackage(raw),bytes=Buffer.from(JSON.stringify(pkg,null,2)+'\n');if(bytes.length>MAX)throw Error('Arquivo de design inválido ou sensível.');const temp=path.join(path.dirname(file),'.jubart-design-'+randomUUID()+'.tmp');try{await fs.writeFile(temp,bytes,{flag:'wx',mode:0o600});await fs.rename(temp,file);}finally{await fs.rm(temp,{force:true}).catch(()=>{});}return true;}
module.exports={readDesignFile,writeDesignFile};
