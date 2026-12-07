'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events'),{StartupSplash}=require('../src/core/startup-splash.cjs');
class WindowFixture extends EventEmitter{
 constructor(options){super();this.options=options;this.destroyed=false;this.visible=false;this.webContents=new EventEmitter();this.webContents.messages=[];this.webContents.setWindowOpenHandler=fn=>this.handler=fn;this.webContents.send=(_channel,value)=>this.webContents.messages.push(value);}
 isDestroyed(){return this.destroyed;}
 removeMenu(){}
 setWindowButtonVisibility(){}
 show(){this.visible=true;}
 focus(){}
 destroy(){this.destroyed=true;this.visible=false;this.emit('closed');}
 async loadFile(){this.webContents.emit('did-finish-load');this.emit('ready-to-show');}
}
function fixture(options={}){let time=0;return new StartupSplash({BrowserWindow:WindowFixture,screen:{getPrimaryDisplay:()=>({workAreaSize:{width:800,height:600}})},version:'0.1.0',now:()=>time,wait:async ms=>{time+=ms;},...options});}
test('splash local e isolado acompanha etapas, fecha somente após revelar a janela principal',async()=>{
 const s=fixture(),order=[];s.open();const w=s.window;assert.equal(w.options.show,false);assert.equal(w.options.webPreferences.sandbox,true);assert.equal(w.options.webPreferences.nodeIntegration,false);assert.deepEqual(w.handler(),{action:'deny'});assert.equal(s.presented,true);
 s.advance('workspace');s.advance('tools','es');s.advance('boot');assert.equal(s.phase,'tools');assert.equal(s.state().locale,'es');s.advance('interface');
 await s.finish(()=>{assert.equal(s.phase,'ready');assert.ok(s.now()-s.shownAt>=3000);assert.equal(w.isDestroyed(),false);order.push('reveal');});assert.deepEqual(order,['reveal']);assert.equal(w.isDestroyed(),true);assert.equal(s.active,false);assert.ok(w.webContents.messages.some(m=>m.progress===100));
 await s.finish(()=>order.push('duplicate'));assert.deepEqual(order,['reveal']);
});
test('falha do splash não bloqueia inicialização principal e encerramento cancela revelação',async()=>{
 class Broken extends WindowFixture{async loadFile(){throw Error('fixture failure');}}
 const s=fixture({BrowserWindow:Broken});s.open();await s.ready;let reveal=0;await s.finish(()=>reveal++);assert.equal(reveal,1);
 const cancelled=fixture();cancelled.open();cancelled.dispose();await cancelled.finish(()=>reveal++);assert.equal(reveal,1);
});
