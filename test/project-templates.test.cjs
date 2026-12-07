'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),templates=require('../src/core/project-templates.cjs'),skills=require('../src/core/project-skills.cjs'),{Store}=require('../src/core/store.cjs'),env=require('../src/core/project-environment.cjs');
async function fixture(fn){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-project-template-'));try{await fn(dir);}finally{await fs.rm(dir,{recursive:true,force:true});}}
test('curated templates contain distinct reusable skill bundles and validated choices',()=>{
 const catalog=templates.publicCatalog();assert.equal(catalog.templates.length,10);
 for(const t of catalog.templates){assert.ok(t.skillIds.length>=5);assert.equal(templates.select({templateId:t.id}).skills.length,t.skillIds.length);}
 for(const invalid of [{templateId:'unknown'},{templateId:'blank',skillIds:['builtin:quality']},{templateId:'custom',skillIds:['builtin:quality','builtin:quality']},{templateId:'custom',skillIds:['builtin:../bad']},{templateId:'custom',skillIds:['library:missing']}])assert.throws(()=>templates.select(invalid));
 assert.equal(templates.select({templateId:'blank'}).skills.length,0);
});
test('project template writes only selected markdown Skills and README, preserving valid jubart.json',()=>fixture(async dir=>{
 const p=await templates.create(dir,'Loja fixture',{templateId:'ecommerce',skillIds:['builtin:commerce-catalog','builtin:quality','library:custom']},[{id:'custom',name:'Skill pessoal',content:'Registre os critérios de aceitação.'}]);
 assert.equal(p.projectTemplate.id,'ecommerce');assert.equal(p.projectTemplate.skillCount,3);
 const list=await skills.list(p,{includeHome:false});assert.equal(list.length,3);assert.ok(list.some(s=>s.name==='Catálogo e produtos'));assert.ok(list.some(s=>s.name==='Skill pessoal'));
 assert.match((await fs.readFile(path.join(p.directory,'README.md'),'utf8')),/ainda não contém uma aplicação implementada/);
 assert.equal((await env.read(p)).status,'ready');assert.equal((await fs.readdir(p.directory)).sort().join(','),'.jubart,README.md,jubart.json');
 const context=await skills.context(p,{question:'Catálogo de produtos'});assert.ok(context.some(x=>x.text.includes('SKU')));
 const store=new Store(path.join(dir,'data'));await store.load();store.data.projects.push(p);await store.save(false);const restored=new Store(store.dir);await restored.load();assert.equal(restored.project(p.id).projectTemplate.skillCount,3);
 await assert.rejects(()=>templates.create(dir,'Loja fixture',{templateId:'blog'}),{code:'EEXIST'});
 assert.equal((await skills.list(p,{includeHome:false})).length,3);
}));
test('blank and invalid personal skill do not create unwanted files',()=>fixture(async dir=>{
 const p=await templates.create(dir,'Blank fixture',{templateId:'blank',skillIds:[]});assert.equal(p.projectTemplate,undefined);assert.deepEqual(await skills.list(p,{includeHome:false}),[]);
 await assert.rejects(()=>templates.create(dir,'Invalid fixture',{templateId:'custom',skillIds:['library:bad']},[{id:'bad',name:'Invalid',content:'password: fixture-secret-value'}]));
 await assert.rejects(fs.stat(path.join(dir,'Invalid fixture')),{code:'ENOENT'});
}));
