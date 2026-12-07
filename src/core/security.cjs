'use strict';
const path=require('node:path');
const crypto=require('node:crypto');
const SECRET=/-----BEGIN [^\r\n]*PRIVATE KEY-----|\b(?:sk-(?:proj-|ant-)?[\w-]{12,}|gh[pousr]_[\w-]{12,}|github_pat_[\w-]{12,}|ic_mcp_[\w-]{6,}|jubart-connect-v1\.[\w-]+|AKIA[A-Z0-9]{16})\b|\b(?:password|passwd|secret|api[_-]?key|access[_-]?token|private[_-]?key|authorization|panel_password)["']?\s*[:=]\s*["']?[^\s,;"']{4,}/gi;
const SKIP=new Set(['node_modules','vendor','dist','build','coverage','backups','secrets','credentials','target','__pycache__']);
const EXT=/\.(?:js|mjs|cjs|jsx|ts|tsx|php|py|rb|go|rs|java|kt|cs|c|cpp|h|html|css|scss|json|md|txt|yaml|yml|toml|xml|vue|svelte|sql|sh|ps1|gitignore)$/i;
function redact(v){return String(v??'').replace(/\b(?:authorization|proxy-authorization)["']?\s*[:=]\s*["']?(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi,'[credencial protegida]').replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{10,}/gi,'[credencial protegida]').replace(SECRET,'[credencial protegida]').replace(/([a-z]+:\/\/[^\s/@:]+:)[^\s/@]+@/gi,'$1[protegido]@');}
const hasSecret=v=>redact(v)!==String(v??'');
function safeName(name){return typeof name==='string'&&name.length<=160&&name.trim()&&!/[\x00-\x1f\x7f]/.test(name)&&!hasSecret(name);}
function visiblePart(part){return !!part&&!part.startsWith('.')&&!SKIP.has(part.toLowerCase())&&!/^(?:env|secrets?|credentials?|id_rsa|id_ed25519)(?:\.|$)/i.test(part)&&!/[\x00-\x1f\x7f\\:]/.test(part)&&!/[.\s]$/.test(part);}
function relativeFile(value){if(typeof value!=='string'||value.length>400||value.startsWith('/')||value.includes('\\'))throw Error('Use um caminho relativo ao projeto.');const parts=value.split('/');if(!parts.every(visiblePart)||(!EXT.test(parts.at(-1))&&!['Dockerfile','Makefile','README','LICENSE'].includes(parts.at(-1))))throw Error('Caminho protegido, inválido ou formato não suportado.');return parts.join('/');}
// SVG references are textual assets, not editable source files. Keep this
// policy separate from relativeFile, which is used for proposals and writes.
function relativeReadFile(value){if(typeof value==='string'&&/\.svg$/i.test(value)){if(value.length>400||value.startsWith('/')||value.includes('\\')||!value.split('/').every(visiblePart))throw Error('Caminho de referência SVG inválido.');return value;}return relativeFile(value);}
function endpoint(value){let u;try{u=new URL(String(value));}catch{throw Error('Informe uma URL válida.');}if(u.username||u.password||u.search||u.hash)throw Error('URL não pode conter credenciais, query ou fragmento.');const loop=['localhost','127.0.0.1','[::1]'].includes(u.hostname);if(u.protocol!=='https:'&&!(loop&&u.protocol==='http:'))throw Error('Use HTTPS ou HTTP em localhost.');return u.href.replace(/\/$/,'');}
function id(){return crypto.randomUUID();}
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
function text(value,max=12000){if(typeof value!=='string'||value.length>max||hasSecret(value))throw Error('Texto inválido ou contém possível credencial.');return value.trim();}
function fail(e){return redact(e?.message||'Não foi possível concluir.').replace(/[\x00-\x1f]/g,' ').slice(0,600);}
module.exports={redact,hasSecret,safeName,visiblePart,relativeFile,relativeReadFile,endpoint,id,sha,text,fail};
