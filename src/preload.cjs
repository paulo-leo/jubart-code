'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('jubart',Object.freeze({
 async invoke(action,payload={}){const result=await ipcRenderer.invoke('jubart:invoke',action,payload);if(!result?.ok)throw Error(result?.error||'Operação indisponível.');return result.value;},
 answerConfirmation(id,approved){return ipcRenderer.invoke('jubart:confirmation-answer',id,approved);},
 onConfirmation(listener){if(typeof listener!=='function')return;const h=(_e,v)=>listener(v);ipcRenderer.on('jubart:confirmation',h);return ()=>ipcRenderer.removeListener('jubart:confirmation',h);},
 onConfirmationCancel(listener){if(typeof listener!=='function')return;const h=(_e,v)=>listener(v);ipcRenderer.on('jubart:confirmation-cancel',h);return ()=>ipcRenderer.removeListener('jubart:confirmation-cancel',h);},
 onTerminal(listener){if(typeof listener!=='function')return;const h=(_e,v)=>listener(v);ipcRenderer.on('jubart:terminal',h);return ()=>ipcRenderer.removeListener('jubart:terminal',h);},
 onResize(listener){if(typeof listener!=='function')return;const h=()=>listener();ipcRenderer.on('jubart:resize',h);return ()=>ipcRenderer.removeListener('jubart:resize',h);},
 onWindowState(listener){if(typeof listener!=='function')return;const h=(_e,v)=>listener(v);ipcRenderer.on('jubart:window-state',h);return ()=>ipcRenderer.removeListener('jubart:window-state',h);},
 onNotificationOpen(listener){if(typeof listener!=='function')return;const h=(_e,v)=>listener(v);ipcRenderer.on('jubart:notification-open',h);return ()=>ipcRenderer.removeListener('jubart:notification-open',h);},
 onBrowserNavigation(listener){if(typeof listener!=='function')return;const h=(_e,v)=>listener(v);ipcRenderer.on('jubart:browser-navigation',h);return ()=>ipcRenderer.removeListener('jubart:browser-navigation',h);},
 onChatProgress(listener){if(typeof listener!=='function')return;const h=(_e,v)=>listener(v);ipcRenderer.on('jubart:chat-progress',h);return ()=>ipcRenderer.removeListener('jubart:chat-progress',h);},
 onState(listener){if(typeof listener!=='function')return;const handler=(_event,state)=>listener(state);ipcRenderer.on('jubart:state',handler);return ()=>ipcRenderer.removeListener('jubart:state',handler);}
}));
