'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('jubartSplash',Object.freeze({
 onState(listener){if(typeof listener!=='function')return;const handler=(_event,value)=>listener(value);ipcRenderer.on('jubart:splash-state',handler);return ()=>ipcRenderer.removeListener('jubart:splash-state',handler);}
}));
