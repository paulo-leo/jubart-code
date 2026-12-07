'use strict';
(function(root){
 const SYMBOLS=Object.freeze({initials:'Iniciais',whale:'Baleia',dolphin:'Golfinho',fish:'Peixe',octopus:'Polvo',turtle:'Tartaruga',ray:'Raia',jellyfish:'Água-viva',seahorse:'Cavalo-marinho',starfish:'Estrela-do-mar',crab:'Caranguejo'});
 const DEFAULT=Object.freeze({symbol:'initials',color:null});
 function normalize(raw){
  if(raw===null||raw===undefined)return {...DEFAULT};
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||!Object.hasOwn(SYMBOLS,raw.symbol))throw Error('Símbolo do projeto inválido.');
  const color=raw.color??null;if(color!==null&&(typeof color!=='string'||!/^#[0-9a-fA-F]{6}$/.test(color)))throw Error('Informe uma cor HEX válida (#RRGGBB).');
  return {symbol:raw.symbol,color:color?.toUpperCase()||null};
 }
 function read(raw){try{return normalize(raw);}catch{return {...DEFAULT};}}
 function initials(name){
  const words=String(name||'').normalize('NFC').match(/[\p{L}\p{N}]+/gu)||[];
  const chars=words.length>1?[Array.from(words[0])[0],Array.from(words[1])[0]]:Array.from(words[0]||'PR').slice(0,2);
  return Array.from(chars.join('').toLocaleUpperCase()).slice(0,2).join('')||'PR';
 }
 function backing(color){
  if(!color)return null;
  const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.25?'#111827':'#F7F8FA';
 }
 const api={SYMBOLS,DEFAULT,normalize,read,initials,backing};if(typeof module==='object'&&module.exports)module.exports=api;else root.JubartProjectAvatar=api;
})(globalThis);
