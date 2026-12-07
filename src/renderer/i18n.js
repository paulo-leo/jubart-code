'use strict';
(function(root){
 const catalogs=typeof module==='object'&&module.exports?require('./locales/catalogs.js'):root.JubartLocaleCatalogs;
 const DEFAULT_LOCALE='pt-BR',languages=Object.freeze([{id:'pt-BR',name:'Português (Brasil)'},{id:'en-US',name:'English'},{id:'es',name:'Español'}].map(Object.freeze));
 let current=DEFAULT_LOCALE,overrides={};
 function normalizeLocale(value,{strict=false}={}){if(languages.some(x=>x.id===value))return value;if(strict)throw Error('Idioma não suportado.');return DEFAULT_LOCALE;}
 const placeholders=v=>[...String(v).matchAll(/\{([\w]+)\}/g)].map(m=>m[1]).sort().join('\0');
 function normalizeOverrides(raw,{strict=false}={}){const output={};if(raw==null)return output;const bad=()=>{if(strict)throw Error('Tradução inválida. Preserve os marcadores e utilize chaves do catálogo.');};if(typeof raw!=='object'||Array.isArray(raw)){bad();return output;}let size=0;
  for(const [locale,entries] of Object.entries(raw)){if(!languages.some(x=>x.id===locale)||!entries||typeof entries!=='object'||Array.isArray(entries)){bad();continue;}const changes={};for(const [key,value] of Object.entries(entries)){const base=catalogs[locale][key];if(!Object.hasOwn(catalogs[locale],key)||typeof value!=='string'||!value.trim()||value.length>4096||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value)||placeholders(base)!==placeholders(value)){bad();continue;}size+=key.length+value.length;if(size>500000){bad();break;}if(value!==base)Object.defineProperty(changes,key,{value,enumerable:true,writable:true,configurable:true});}if(Object.keys(changes).length)output[locale]=changes;}
  return output;
 }
 function setOverrides(raw){overrides=normalizeOverrides(raw);return overrides;}
 function baseCatalog(locale){return {...catalogs[normalizeLocale(locale)]};}
 function translate(locale,key,params){if(typeof key!=='string')return key;const id=normalizeLocale(locale),cat=catalogs[id],fallback=catalogs[DEFAULT_LOCALE],custom=overrides[id]||{};const value=Object.hasOwn(custom,key)?custom[key]:Object.hasOwn(cat,key)?cat[key]:Object.hasOwn(fallback,key)?fallback[key]:key;return params?value.replace(/\{([\w]+)\}/g,(m,k)=>Object.hasOwn(params,k)?String(params[k]??'—'):m):value;}
 function setLocale(value){current=normalizeLocale(value);if(typeof document!=='undefined')document.documentElement.lang=current;return current;}
 function text(key,params){return translate(current,key,params);}
 // Only built-in metadata is localized; user-entered names, logs, code and chat are kept verbatim.
 function catalogRows(rows,fields=['label','description','group']){return Array.isArray(rows)?rows.map(row=>{const copy={...row};for(const field of fields)if(typeof copy[field]==='string')copy[field]=text(copy[field]);return copy;}):rows;}
 const api=Object.freeze({DEFAULT_LOCALE,languages,normalizeLocale,normalizeOverrides,setOverrides,baseCatalog,translate,text,setLocale,locale:()=>current,catalogRows});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.JubartI18n=api;
})(globalThis);
