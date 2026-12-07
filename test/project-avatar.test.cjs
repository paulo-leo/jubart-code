'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const avatars=require('../src/renderer/project-avatar-model.js'),{Store}=require('../src/core/store.cjs');
test('initials are a safe fallback for existing projects and support Unicode names',()=>{
 assert.equal(avatars.initials('wp-erp'),'WE');assert.equal(avatars.initials('xx'),'XX');assert.equal(avatars.initials('Árvore'),'ÁR');assert.equal(avatars.initials('...'),'PR');assert.deepEqual(avatars.read(undefined),{symbol:'initials',color:null});
});
test('project avatar only accepts known symbols and opaque RGB colors',()=>{
 assert.deepEqual(avatars.normalize({symbol:'dolphin',color:'#cf85ad'}),{symbol:'dolphin',color:'#CF85AD'});assert.equal(Object.keys(avatars.SYMBOLS).length,11);
 for(const avatar of [{symbol:'<svg>',color:'#123456'},{symbol:'toString',color:'#123456'},{symbol:'fish',color:'url(https://example.com)'},{symbol:'fish',color:'#12'},{symbol:'fish',color:'#12345678'}])assert.throws(()=>avatars.normalize(avatar));
 assert.deepEqual(avatars.read({symbol:'unknown',color:'red'}),avatars.DEFAULT);assert.equal(avatars.backing('#000000'),'#F7F8FA');assert.equal(avatars.backing('#FFFFFF'),'#111827');
});
test('avatar preference remains isolated to project and persists in workspace',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-avatar-'));try{const s=new Store(dir);await s.load();s.data.projects.push({id:'one',name:'First',directory:dir,avatar:avatars.normalize({symbol:'crab',color:'#F8D46E'})},{id:'two',name:'Second',directory:dir});await s.save(false);const again=new Store(dir);await again.load();assert.equal(again.project('one').avatar.symbol,'crab');assert.equal(again.project('one').avatar.color,'#F8D46E');assert.deepEqual(avatars.read(again.project('two').avatar),avatars.DEFAULT);}finally{await fs.rm(dir,{recursive:true,force:true});}
});
