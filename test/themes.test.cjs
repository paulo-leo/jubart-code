'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const t=require('../src/renderer/theme/theme-model.js'),{Store}=require('../src/core/store.cjs');
test('Catálogo possui temas distintos e preserva os temas existentes',()=>{
 assert.ok(t.PRESETS.filter(p=>p.mode==='dark').length>=5);assert.ok(t.PRESETS.filter(p=>p.mode==='light').length>=5);
 assert.equal(new Set(t.PRESETS.map(p=>p.id)).size,t.PRESETS.length);assert.equal(t.build('ocean').vars.bg,'#0f141d');assert.equal(t.build('light').vars.bg,'#f4f7fa');for(const p of t.PRESETS){const theme=t.build(p.id);assert.equal(theme.mode,p.mode);assert.ok(t.contrast(theme.vars['on-primary'],theme.primary)>=4.5);assert.equal(theme.vars.primary,p.primary);assert.ok(theme.vars['syntax-keyword']);}
});
test('Tema personalizado mantém cores escolhidas e contraste de texto, links, botões e sintaxe',()=>{
 for(const background of ['#000000','#ffffff','#777777','#767676','#00ffff','#ff0000','#00ff00','#0000ff','#24202a','#c0a3ee','#0f141d','#f4f7fa'])for(const primary of ['#000000','#ffffff','#777777','#ff00ff',background]){
  const p=t.build('custom',{background,primary}),v=p.vars;assert.equal(v.bg,background);assert.equal(v.primary,primary);assert.ok(t.contrast(v['on-primary'],primary)>=4.5);
  for(const bg of [v.bg,v.side,v.surface,v.surface2]){assert.ok(t.contrast(v.text,bg)>=4.5,background+' '+v.text+' '+bg);assert.ok(t.contrast(v.accent,bg)>=4.5,background+' '+v.accent+' '+bg);}
  assert.ok(t.contrast(v['syntax-keyword'],v.bg)>=4.5);const terminal=t.terminalTheme(p);assert.equal(terminal.background,v['terminal-bg']);assert.ok(t.contrast(terminal.foreground,terminal.background)>=4.5);assert.ok(t.contrast(terminal.red,terminal.background)>=4.5);
 }
});
test('Configuração valida RGB e persiste tema personalizado ao trocar de tema',async()=>{
 assert.throws(()=>t.normalizeTheme('outro',{strict:true}),/desconhecido/);for(const value of ['red','url(x)','#123','#12345678'])assert.throws(()=>t.normalizeCustom({primary:value,background:'#000000'},{strict:true}),/RRGGBB/);
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-theme-test-'));try{
 const store=new Store(dir,{});await store.load();store.data.settings.theme='custom';store.data.settings.customTheme=t.normalizeCustom({primary:'#AA33FF',background:'#FAFAFA'},{strict:true});await store.save(false);
 const restored=new Store(dir,{});await restored.load();assert.equal(restored.data.settings.theme,'custom');assert.deepEqual(restored.data.settings.customTheme,{primary:'#aa33ff',background:'#fafafa'});restored.data.settings.theme='forest';await restored.save(false);
 const third=new Store(dir,{});await third.load();assert.equal(third.data.settings.theme,'forest');assert.deepEqual(third.data.settings.customTheme,restored.data.settings.customTheme);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
