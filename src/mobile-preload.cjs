'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const ALLOWED=new Set(['state','open','profile','dock','maximize','minimize','pin','nav','capture']);
contextBridge.exposeInMainWorld('mobilePreview',Object.freeze({
 async invoke(action,payload={}){if(!ALLOWED.has(action))throw Error('Ação indisponível.');const r=await ipcRenderer.invoke('jubart:mobile-window',action,payload);if(!r?.ok)throw Error(r?.error||'Operação indisponível.');return r.value;},
 onState(listener){if(typeof listener!=='function')return;const h=(_e,v)=>listener(v);ipcRenderer.on('jubart:mobile-state',h);return ()=>ipcRenderer.removeListener('jubart:mobile-state',h);}
}));
