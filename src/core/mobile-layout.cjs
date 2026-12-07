'use strict';
const PROFILES=Object.freeze({phone:Object.freeze({width:390,height:760,label:'Celular · 390 px'}),android:Object.freeze({width:412,height:800,label:'Android · 412 px'}),tablet:Object.freeze({width:768,height:900,label:'Tablet · 768 px'})});
const TITLE_HEIGHT=45,TOOLBAR_HEIGHT=82,CHROME=TITLE_HEIGHT+TOOLBAR_HEIGHT,PADDING=16;
function profile(value){if(!Object.hasOwn(PROFILES,value))throw Error('Formato de dispositivo inválido.');return PROFILES[value];}
function floatViewport(width,height,key){const p=profile(key);const w=Math.max(1,Math.min(p.width,Math.floor(width)-PADDING*2)),h=Math.max(1,Math.min(p.height,Math.floor(height)-CHROME-PADDING*2));return {x:Math.max(0,Math.floor((width-w)/2)),y:CHROME+Math.max(0,Math.floor((height-CHROME-h)/2)),width:w,height:h};}
function floatSize(key,workArea){const p=profile(key);return {width:Math.max(320,Math.min(p.width+PADDING*2+20,workArea.width-20)),height:Math.max(300,Math.min(p.height+CHROME+PADDING*2+35,workArea.height-20))};}
module.exports={PROFILES,CHROME,TITLE_HEIGHT,TOOLBAR_HEIGHT,profile,floatViewport,floatSize};
