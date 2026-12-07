'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const i18n=require('../src/renderer/i18n.js'),generated=require('../src/renderer/locales/catalogs.js'),{Store}=require('../src/core/store.cjs');
test('Todos os catálogos têm as mesmas chaves e o pacote está atualizado',()=>{
 const keys=Object.keys(generated['pt-BR']).sort();assert.ok(keys.length>1500);
 for(const id of ['pt-BR','en-US','es']){const json=require('../src/renderer/locales/'+id+'.json');assert.deepEqual(generated[id],json);assert.deepEqual(Object.keys(json).sort(),keys);assert.ok(Object.values(json).every(v=>typeof v==='string'&&v.length));}
 for(const key of keys)assert.equal(generated['pt-BR'][key],key);
});
test('Idioma padrão, alternância, fallback e metadados sem mutação',()=>{
 assert.equal(i18n.normalizeLocale('de-DE'),'pt-BR');assert.throws(()=>i18n.normalizeLocale('de-DE',{strict:true}),/não suportado/);
 i18n.setLocale('en-US');assert.equal(i18n.text('Configurações'),'Settings');assert.equal(i18n.text('Chat da equipe'),'Team chat');
 const rows=[{id:'workspace',label:'Conversas',description:'Chat, editor, terminal e navegador.'}];assert.equal(i18n.catalogRows(rows)[0].label,'Conversations');assert.equal(rows[0].label,'Conversas');
 i18n.setLocale('es');assert.equal(i18n.text('Configurações'),'Configuración');assert.equal(i18n.text('Chat da equipe'),'Chat del equipo');assert.equal(i18n.text('SELECT id FROM example'),'SELECT id FROM example');assert.equal(i18n.text('unknown key'),'unknown key');i18n.setLocale('pt-BR');assert.equal(i18n.text('Configurações'),'Configurações');
});
test('Preferência persistida e migração de configurações anteriores',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-i18n-'));try{
 let s=new Store(dir);await s.load();assert.equal(s.data.settings.locale,'pt-BR');s.data.settings.locale='es';await s.save(false);s=new Store(dir);await s.load();assert.equal(s.data.settings.locale,'es');delete s.data.settings.locale;await s.save(false);s=new Store(dir);await s.load();assert.equal(s.data.settings.locale,'pt-BR');s.data.settings.locale='unsupported';await s.save(false);s=new Store(dir);await s.load();assert.equal(s.data.settings.locale,'pt-BR');
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});

test('custom labels are validated, isolated per language and persisted without changing the shipped catalog',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-i18n-custom-'));try{
  const s=new Store(dir);await s.load();const original=i18n.baseCatalog('pt-BR')['Configurações'],custom=i18n.normalizeOverrides({'pt-BR':{'Configurações':'Preferências locais'},es:{'Configurações':'Mis preferencias'}},{strict:true});
  s.data.settings.languageOverrides=custom;await s.save(false);const loaded=new Store(dir);await loaded.load();assert.deepEqual(loaded.data.settings.languageOverrides,custom);
  i18n.setOverrides(loaded.data.settings.languageOverrides);assert.equal(i18n.translate('pt-BR','Configurações'),'Preferências locais');assert.equal(i18n.translate('es','Configurações'),'Mis preferencias');assert.equal(i18n.translate('en-US','Configurações'),'Settings');assert.equal(i18n.baseCatalog('pt-BR')['Configurações'],original);
  assert.throws(()=>i18n.normalizeOverrides({'pt-BR':{'Unknown':'x'}},{strict:true}));assert.throws(()=>i18n.normalizeOverrides({'pt-BR':{'Configurações':''}},{strict:true}));
  const key=Object.keys(i18n.baseCatalog('pt-BR')).find(k=>/\{[\w]+\}/.test(k));assert.ok(key);assert.throws(()=>i18n.normalizeOverrides({'pt-BR':{[key]:'Sem marcador'}},{strict:true}));
  i18n.setOverrides({});assert.equal(i18n.translate('pt-BR','Configurações'),original);
 }finally{i18n.setOverrides({});await fs.rm(dir,{recursive:true,force:true});}
});


test('Marcadores de tradução com valores ausentes não exibem null nem undefined',()=>{
 assert.equal(i18n.translate('pt-BR','Estado: {state}',{state:null}),'Estado: —');
 assert.equal(i18n.translate('pt-BR','Estado: {state}',{state:undefined}),'Estado: —');
 assert.equal(i18n.translate('pt-BR','Quantidade: {count}',{count:0}),'Quantidade: 0');
 assert.equal(i18n.translate('pt-BR','Valor: {value}',{value:false}),'Valor: false');
});
