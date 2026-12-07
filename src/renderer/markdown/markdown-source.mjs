import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js/lib/core';
import php from 'highlight.js/lib/languages/php';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import python from 'highlight.js/lib/languages/python';
import json from 'highlight.js/lib/languages/json';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import sql from 'highlight.js/lib/languages/sql';
import bash from 'highlight.js/lib/languages/bash';
import yaml from 'highlight.js/lib/languages/yaml';
import markdown from 'highlight.js/lib/languages/markdown';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import go from 'highlight.js/lib/languages/go';
import rust from 'highlight.js/lib/languages/rust';
import java from 'highlight.js/lib/languages/java';
import diff from 'highlight.js/lib/languages/diff';
import ini from 'highlight.js/lib/languages/ini';
for(const [name,language] of Object.entries({php,javascript,typescript,python,json,xml,css,sql,bash,yaml,markdown,dockerfile,go,rust,java,diff,ini}))hljs.registerLanguage(name,language);
// Portugol Studio syntax used by the educational algorithm editor.
hljs.registerLanguage('portugol',hljs=>({name:'Portugol',aliases:['por'],keywords:{keyword:'programa funcao inicio const se senao para enquanto faca escolha caso contrario pare retorne inclua biblioteca escreva leia e ou nao',type:'inteiro real cadeia caracter logico vazio',literal:'verdadeiro falso'},contains:[hljs.C_LINE_COMMENT_MODE,hljs.C_BLOCK_COMMENT_MODE,hljs.QUOTE_STRING_MODE,hljs.APOS_STRING_MODE,hljs.C_NUMBER_MODE]}));
const parser=new MarkdownIt({html:false,linkify:false,breaks:true,typographer:false,maxNesting:20});
const CACHE=new Map(), HIGHLIGHT_CACHE=new Map();
function cacheGet(cache,key,compute,max=70){if(cache.has(key)){const v=cache.get(key);cache.delete(key);cache.set(key,v);return v;}const value=compute();cache.set(key,value);if(cache.size>max)cache.delete(cache.keys().next().value);return value;}
export function parse(value){const source=String(value??'');return cacheGet(CACHE,source,()=>parser.parse(source,{}));}
export function safeLink(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function highlight(value,language){const name=String(language||'').trim().split(/\s+/)[0].toLowerCase();if(!name||!hljs.getLanguage(name)||value.length>60000)return null;try{return cacheGet(HIGHLIGHT_CACHE,name+'\0'+value,()=>hljs.highlight(value,{language:name,ignoreIllegals:true}).value,40);}catch{return null;}}
const allowed=new Set(['p','h1','h2','h3','h4','h5','h6','blockquote','ul','ol','li','strong','em','s','table','thead','tbody','tr','th','td']);
const make=(doc,tag,cls,value)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(value!==undefined)e.textContent=value;return e;};
// Highlight.js always escapes the input. Even its generated markup is converted
// to explicit text/span nodes; never attach HTML parsed from a model response.
function highlightedCode(doc,code,source,lang){const markup=highlight(source,lang);if(!markup){code.textContent=source;return;}const inert=new DOMParser().parseFromString(markup,'text/html');function appendSafe(parent,children){for(const child of children){if(child.nodeType===3)parent.append(doc.createTextNode(child.nodeValue||''));else if(child.nodeType===1&&child.tagName==='SPAN'){const span=doc.createElement('span');const classes=child.className.split(/\s+/).filter(c=>/^[a-zA-Z0-9_-]{1,60}$/.test(c));if(classes.length)span.className=classes.join(' ');appendSafe(span,child.childNodes);parent.append(span);}else parent.append(doc.createTextNode(child.textContent||''));}}appendSafe(code,inert.body.childNodes);}
function blockCode(doc,token,options){const lang=String(token.info||'').trim().split(/\s+/)[0].slice(0,35),source=token.content||'',wrap=make(doc,'div','code-block'),header=make(doc,'header','md-code-header'),label=make(doc,'span','md-code-label',lang||'Código'),btn=make(doc,'button','md-copy-code','Copiar código');btn.type='button';btn.setAttribute('aria-label','Copiar código '+lang);btn.addEventListener('click',()=>options.copy?.(source));header.append(label,btn);const pre=make(doc,'pre'),code=make(doc,'code','hljs');highlightedCode(doc,code,source,lang);pre.append(code);wrap.append(header,pre);return wrap;}
function renderTokens(doc,tokens,parent,options){const stack=[parent];for(const t of tokens){const current=()=>stack.at(-1);
 if(t.type==='inline'){renderTokens(doc,t.children||[],current(),options);continue;}
 if(t.type==='text'){let value=t.content||'';if(current().tagName==='LI'||(current().tagName==='P'||current().classList.contains('md-tight'))&&current().parentElement?.tagName==='LI'){const task=/^\[([ xX])\]\s+/.exec(value);if(task&&!current().childNodes.length){const checkbox=doc.createElement('input');checkbox.type='checkbox';checkbox.checked=task[1]!==' ';checkbox.disabled=true;checkbox.className='md-task-checkbox';checkbox.setAttribute('aria-label',checkbox.checked?'Concluído':'Pendente');current().append(checkbox);value=value.slice(task[0].length);}}current().append(doc.createTextNode(value));continue;}
 if(t.type==='code_inline'){current().append(make(doc,'code','md-inline-code',t.content));continue;}
 if(t.type==='fence'||t.type==='code_block'){current().append(blockCode(doc,t,options));continue;}
 if(t.type==='softbreak'||t.type==='hardbreak'){current().append(doc.createElement('br'));continue;}
 if(t.type==='hr'){current().append(doc.createElement('hr'));continue;}
 if(t.type==='image'){const url=safeLink(t.attrGet('src')),label=t.content||'Imagem';const span=make(doc,'span','md-image-ref','🖼 '+label+(url?' (imagem externa)':' (imagem não carregada)'));if(url&&options.openLink){span.classList.add('md-link');span.tabIndex=0;span.setAttribute('role','link');span.addEventListener('click',()=>options.openLink(url));span.addEventListener('keydown',e=>{if(e.key==='Enter')options.openLink(url);});}current().append(span);continue;}
 if(t.nesting===-1){if(stack.length>1)stack.pop();continue;}
 if(t.nesting===1){let e;
  if(t.hidden){e=make(doc,'span','md-tight');}
  else if(t.type==='link_open'){const url=safeLink(t.attrGet('href'));e=make(doc,url?'a':'span',url?'md-link':'');if(url){e.href=url;e.title=url;e.rel='noopener noreferrer';e.addEventListener('click',ev=>{ev.preventDefault();options.openLink?.(url);});}}
  else if(allowed.has(t.tag)){e=make(doc,t.tag);if(t.tag==='ol'){const start=Number(t.attrGet('start'));if(Number.isInteger(start)&&start>0&&start<100000)e.start=start;}if(t.tag==='th'||t.tag==='td'){const align=/^text-align:(left|center|right)$/.exec(t.attrGet('style')||'');if(align)e.classList.add('md-align-'+align[1]);}if(t.tag==='table'){const tableWrap=make(doc,'div','markdown-table-wrap');tableWrap.tabIndex=0;tableWrap.setAttribute('role','region');tableWrap.setAttribute('aria-label','Tabela da resposta');tableWrap.append(e);current().append(tableWrap);stack.push(e);continue;}}
  else e=make(doc,'span');
  current().append(e);stack.push(e);continue;
 }
 if(t.content)current().append(doc.createTextNode(t.content));
}}
export function render(value,options={}){const doc=options.document||document,box=make(doc,'div','markdown');try{renderTokens(doc,parse(value),box,options);}catch{box.replaceChildren(make(doc,'p','',String(value??'')));}return box;}
