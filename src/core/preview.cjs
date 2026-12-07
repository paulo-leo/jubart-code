'use strict';
const {WebContentsView,BrowserWindow,desktopCapturer}=require('electron');
const {id,redact}=require('./security.cjs'),{PreviewDiagnostics,localOrigin}=require('./preview-diagnostics.cjs');
const fs=require('node:fs/promises'),path=require('node:path');
function webURL(value){let u;try{u=new URL(value);}catch{throw Error('Informe uma URL HTTP ou HTTPS.');}if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error('Use HTTP/HTTPS sem credenciais na URL.');return u.href;}
class Preview{
 constructor(getWindow,{onNavigation=()=>{}}={}){this.getWindow=getWindow;this.onNavigation=onNavigation;this.sources=new Map();this.diagnostics=new PreviewDiagnostics();this.projectId=null;}
 ensure(){if(this.view&&!this.view.webContents.isDestroyed())return this.view;const win=this.getWindow();this.viewportKey=null;this.view=new WebContentsView({webPreferences:{partition:'jubart-preview-'+id(),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,webviewTag:false}});const wc=this.view.webContents,s=wc.session;

 this.diagnostics.reset(null);
 wc.on('did-start-navigation',details=>{if(details.isMainFrame&&!details.isSameDocument)this.diagnostics.reset(details.url);});
 wc.on('did-redirect-navigation',details=>{if(details.isMainFrame&&!details.isSameDocument)this.diagnostics.reset(details.url);});
 wc.on('did-navigate',(_e,url)=>{if(localOrigin(url)!==this.diagnostics.origin)this.diagnostics.reset(url);});
 for(const event of ['did-navigate','did-navigate-in-page','did-start-loading','did-stop-loading'])wc.on(event,()=>this.onNavigation(this.navigationState()));
 wc.on('console-message',details=>{try{if(details.frame!==wc.mainFrame)return;this.diagnostics.observe({frameURL:details.frame.url,source:details.sourceId,level:details.level,message:details.message,line:details.lineNumber});}catch{}});
 s.setPermissionRequestHandler((_w,_p,cb)=>cb(false));s.setPermissionCheckHandler(()=>false);s.on('will-download',e=>e.preventDefault());
 wc.setWindowOpenHandler(()=>({action:'deny'}));for(const event of ['will-navigate','will-redirect'])wc.on(event,(e,url)=>{try{webURL(typeof url==='string'?url:e.url);}catch{e.preventDefault();}});win.contentView.addChildView(this.view);this.view.setVisible(false);return this.view;}
 async open(url,projectId=null){const target=webURL(url),v=this.ensure();this.projectId=projectId;this.diagnostics.reset(target);await v.webContents.loadURL(target);this.onNavigation(this.navigationState());return v.webContents.getURL();}
 navigationState(){const wc=this.view?.webContents;if(!wc||wc.isDestroyed())return {projectId:null,url:'',canBack:false,canForward:false,loading:false};let url='';try{url=webURL(wc.getURL());}catch{}return {projectId:this.projectId,url,canBack:wc.navigationHistory.canGoBack(),canForward:wc.navigationHistory.canGoForward(),loading:wc.isLoadingMainFrame()};}
 inspect(){const wc=this.view?.webContents;if(!wc||wc.isDestroyed()||!this.view.getVisible())throw Error('Abra uma página no navegador antes de inspecionar.');if(wc.isDevToolsOpened())wc.devToolsWebContents?.focus();else wc.openDevTools({mode:'detach',activate:true});}
 consoleSnapshot(){const wc=this.view?.webContents;if(!wc||wc.isDestroyed()||wc.isLoadingMainFrame())throw Error('A prévia local ainda não está disponível.');return this.diagnostics.snapshot(wc.getURL());}
 bounds(raw){if(!this.view)return;if(!raw?.visible){this.view.setVisible(false);return;}const win=this.getWindow(),b=win.getContentBounds();const x=Math.max(0,Math.min(b.width,Math.floor(Number(raw.x)||0))),y=Math.max(0,Math.min(b.height,Math.floor(Number(raw.y)||0))),width=Math.max(0,Math.min(b.width-x,Math.floor(Number(raw.width)||0))),height=Math.max(0,Math.min(b.height-y,Math.floor(Number(raw.height)||0)));this.view.setBounds({x,y,width,height});this.view.setVisible(width>0&&height>0);
 // Keep Chromium's responsive viewport in sync with the native view even
 // when the platform compositor delivers a resize asynchronously.
 if(width>0&&height>0){
  const key=[width,height].join(':');
  if(this.viewportKey!==key){this.view.webContents.enableDeviceEmulation({screenPosition:'desktop',screenSize:{width,height},viewPosition:{x:0,y:0},deviceScaleFactor:0,viewSize:{width,height},scale:1});this.viewportKey=key;}
 }}
 navigate(action){const v=this.view?.webContents;if(!v)return;if(action==='reload')v.reload();if(action==='back'&&v.navigationHistory.canGoBack())v.navigationHistory.goBack();if(action==='forward'&&v.navigationHistory.canGoForward())v.navigationHistory.goForward();}
 async capture(){if(!this.view||!this.view.getVisible())throw Error('Abra uma página no navegador antes de capturar.');return this.view.webContents.capturePage();}
 async listSources(){this.sources.clear();const sources=await desktopCapturer.getSources({types:['screen','window'],thumbnailSize:{width:1280,height:720}});for(const s of sources.slice(0,40))if(!s.thumbnail.isEmpty())this.sources.set(s.id,{name:s.name,image:s.thumbnail});this.sourceTime=Date.now();return [...this.sources].map(([id,s])=>({id,name:s.name}));}
 takeSource(id){const s=this.sources.get(id);if(!s||Date.now()-this.sourceTime>60000)throw Error('Selecione a origem novamente.');this.sources.clear();return s;}
 dispose(){if(this.view&&!this.view.webContents.isDestroyed()){this.getWindow()?.contentView.removeChildView(this.view);this.view.webContents.close();}this.view=null;this.viewportKey=null;this.projectId=null;this.diagnostics.reset(null);this.sources.clear();}
}
// Render only an internally generated loopback preview, with a fresh
// isolated browser session and no requests to other hosts.
async function captureVerifiedURL(url){
 const u=new URL(url);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Prévia local inválida.');
 const win=new BrowserWindow({show:false,width:1280,height:800,useContentSize:true,webPreferences:{partition:'jubart-capture-'+id(),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,offscreen:true,backgroundThrottling:false}});
 const wc=win.webContents,session=wc.session;session.setPermissionRequestHandler((_w,_p,cb)=>cb(false));session.setPermissionCheckHandler(()=>false);session.on('will-download',e=>e.preventDefault());wc.setWindowOpenHandler(()=>({action:'deny'}));session.webRequest.onBeforeRequest({urls:['<all_urls>']},(d,cb)=>{let ok=false;try{const r=new URL(d.url);ok=r.origin===u.origin;}catch{}cb({cancel:!ok});});
 for(const event of ['will-navigate','will-redirect'])wc.on(event,(e,target)=>{try{if(new URL(typeof target==='string'?target:e.url).origin!==u.origin)e.preventDefault();}catch{e.preventDefault();}});
 let timer;try{await Promise.race([wc.loadURL(u.href),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('A prévia excedeu o tempo limite.')),10000);})]);clearTimeout(timer);await new Promise(r=>setTimeout(r,180));const image=await wc.capturePage(undefined,{stayHidden:true});if(image.isEmpty())throw Error('Não foi possível capturar a prévia.');return image;}finally{clearTimeout(timer);if(!win.isDestroyed())win.destroy();}
}
async function saveCapture(store,image,name){if(image.isEmpty())throw Error('Imagem indisponível.');if(store.data.captures.length>=30)throw Error('Limite de 30 capturas; remova uma anterior.');const size=image.getSize();if(size.width>20000||size.height>20000)throw Error('Dimensões da imagem excedem o limite.');const ratio=Math.min(1,1600/size.width,1200/size.height);const png=image.resize({width:Math.max(1,Math.round(size.width*ratio)),height:Math.max(1,Math.round(size.height*ratio))}).toPNG();if(png.length>8*1024*1024)throw Error('Imagem grande demais.');const entry={id:id(),name:redact(name).slice(0,120),at:new Date().toISOString()};const dir=path.join(store.dir,'captures');await fs.mkdir(dir,{recursive:true,mode:0o700});await fs.writeFile(path.join(dir,entry.id+'.png'),png,{mode:0o600,flag:'wx'});store.data.captures.unshift(entry);await store.save();return entry;}
function capturePath(store,id){if(!store.data.captures.some(c=>c.id===id)||!/^[-a-f0-9]{36}$/.test(id))throw Error('Captura não encontrada.');return path.join(store.dir,'captures',id+'.png');}
module.exports={Preview,saveCapture,capturePath,webURL,captureVerifiedURL};
