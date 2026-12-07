'use strict';
const path=require('node:path');
const stages=Object.freeze({boot:12,workspace:38,tools:67,interface:88,ready:100});
const MIN_VISIBLE_MS=3000,EXIT_MS=240;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
class StartupSplash{
 constructor({BrowserWindow,screen,locale='pt-BR',version='',minimum=MIN_VISIBLE_MS,exit=EXIT_MS,now=Date.now,wait=delay}){
  Object.assign(this,{BrowserWindow,screen,locale,version,minimum,exit,now,wait});
  this.phase='boot';this.window=null;this.shownAt=null;this.finished=null;this.cancelled=false;this.loaded=false;this.presented=false;
 }
 get active(){return !!this.window&&!this.window.isDestroyed();}
 state(){return {phase:this.phase,progress:stages[this.phase],locale:this.locale,version:this.version};}
 open(){
  if(this.active||this.cancelled)return;
  const area=this.screen.getPrimaryDisplay().workAreaSize,root=path.join(__dirname,'..');
  const w=new this.BrowserWindow({title:'Jubart Code · Inicializando',width:Math.min(640,area.width),height:Math.min(438,area.height),center:true,frame:false,show:false,resizable:false,maximizable:false,minimizable:false,fullscreenable:false,skipTaskbar:true,backgroundColor:'#081a29',icon:path.join(root,'renderer','assets','icon.png'),webPreferences:{preload:path.join(root,'splash-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
  this.window=w;w.removeMenu();if(process.platform==='darwin')w.setWindowButtonVisibility(false);
  const owner=w.webContents;owner.setWindowOpenHandler(()=>({action:'deny'}));owner.on('will-navigate',e=>e.preventDefault());
  this.ready=new Promise(resolve=>{
   let resolved=false;const settle=()=>{if(!resolved){resolved=true;resolve();}};
   w.once('ready-to-show',()=>{if(this.active&&!this.cancelled){w.show();this.shownAt=this.now();this.presented=true;this.send();}settle();});
   w.once('closed',()=>{if(this.window===w)this.window=null;settle();});
   owner.once('did-finish-load',()=>{this.loaded=true;this.send();});
   owner.once('render-process-gone',()=>{this.closeWindow();settle();});
   w.loadFile(path.join(root,'renderer','splash.html')).catch(()=>{this.closeWindow();settle();});
  });
 }
 send(){if(this.active&&this.loaded){try{this.window.webContents.send('jubart:splash-state',this.state());}catch{}}}
 advance(phase,locale){if(this.cancelled||!Object.hasOwn(stages,phase)||stages[phase]<stages[this.phase])return;if(locale)this.locale=locale;this.phase=phase;this.send();}
 focus(){if(this.active&&this.presented)this.window.focus();}
 finish(reveal){
  if(this.finished)return this.finished;
  this.finished=(async()=>{
   // A broken splash must never prevent the main window from opening.
   if(this.active&&!this.presented)await Promise.race([this.ready,this.wait(1000)]);
   if(this.cancelled)return;
   if(this.active&&this.shownAt!==null){const remaining=Math.max(0,this.minimum-(this.now()-this.shownAt));if(remaining)await this.wait(remaining);}
   if(this.cancelled)return;
   this.advance('ready');
   if(this.active&&this.presented&&this.exit)await this.wait(this.exit);
   if(this.cancelled)return;
   try{reveal();}finally{this.dispose();}
  })();
  return this.finished;
 }
 closeWindow(){const w=this.window;this.window=null;if(w&&!w.isDestroyed())w.destroy();}
 dispose(){this.cancelled=true;this.closeWindow();}
}
module.exports={StartupSplash,stages};
