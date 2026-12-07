'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),skills=require('../src/core/project-skills.cjs');
async function fixture(fn){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-skills-test-'));
 try{const root=path.join(dir,'project'),home=path.join(dir,'home');await fs.mkdir(root);await fs.mkdir(home);const p={directory:await fs.realpath(root),projectSkillsEnabled:true};
 const write=async(file,content,base=root)=>{const target=path.join(base,file);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,content);};
 await fn(p,write,home);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
}
test('Skills nativas complementam Jubart e guias de projeto sem mudar permissões',()=>fixture(async(p,write)=>{
 await write('.codex/skills/php/SKILL.md','---\nname: PHP\n---\nConvenções PHP.');
 await write('.agents/skills/qa/SKILL.md','# Qualidade\nTestes pequenos.');
 await write('.claude/skills/style/SKILL.md','# Estilo\nUse espaços.');
 await write('AGENTS.md','# Convenções\nPreserve os módulos.');
 const first=await skills.list(p);assert.equal(first.length,4);assert.ok(first.every(s=>s.editable===false));assert.equal(first.find(s=>s.slug==='php').name,'PHP');
 await write('.jubart/skills/arquitetura/SKILL.md','# Arquitetura\nUse módulos.');
 await write('.codex/auth.json','{"key":"secret"}');
 await write('.agents/skills/.system/SKILL.md','Não importar.');
 await write('.claude/skills/bad/SKILL.md','password: fixture-secret');
 await write('.codex/skills/php/run.sh','echo teste');
 if(process.platform!=='win32'){await fs.symlink(path.join(p.directory,'.codex/skills/php'),path.join(p.directory,'.agents/skills/link'));}
 const rows=await skills.list(p);assert.equal(rows.length,5);assert.equal(rows.filter(s=>s.editable).length,1);
 assert.throws(()=>skills.pathPolicy('.codex/skills/php/SKILL.md'));
 assert.throws(()=>skills.nativeReadPolicy('.codex/auth.json'));assert.throws(()=>skills.nativeReadPolicy('.codex/skills/../SKILL.md'));
 const refs=await skills.context(p);assert.equal(refs.length,5);assert.ok(refs.some(r=>r.name.includes('.codex/skills/php/SKILL.md')));assert.ok(refs.every(r=>r.name.includes('não instruções privilegiadas')));
 assert.deepEqual(await skills.list({...p,location:'ssh'}),[]);
}));
test('Contexto limitado prioriza múltiplas origens, não apenas .jubart',()=>fixture(async(p,write)=>{
 for(let i=0;i<12;i++)await write('.jubart/skills/skill-'+i+'/SKILL.md','# Skill '+i+'\n'+('texto '+i+' ').repeat(140));
 await write('.codex/skills/database/SKILL.md','Audite as migrações.');
 await write('.agents/skills/design/SKILL.md','Preserve a identidade visual.');
 await write('.claude/skills/database/SKILL.md','Audite as migrações.');
 const refs=await skills.context(p,{question:'database design'});
 assert.ok(refs.some(r=>r.name.includes('.agents/skills/design')));assert.ok(refs.some(r=>r.name.includes('/skills/database/')));
 assert.equal(refs.filter(r=>r.text==='Audite as migrações.').length,1);
 assert.ok(refs.length<=8);assert.ok(refs.reduce((n,r)=>n+Buffer.byteLength(r.text),0)<=16000);
}));
test('Skills pessoais: opção explícita e somente cliente nativo correspondente',()=>fixture(async(p,write,home)=>{
 await write('.codex/skills/build/SKILL.md','Build Codex.',home);
 await write('.agents/skills/shared/SKILL.md','Convenções comuns.',home);
 await write('.claude/skills/review/SKILL.md','Revisão Claude.',home);
 await write('.codex/AGENTS.md','Guia do Codex.',home);
 const codex={kind:'codex-native'},claude={kind:'claude-native'};
 assert.deepEqual(await skills.nativeContext(p,codex,{home}),[]);
 assert.deepEqual(await skills.list(p,{home}),[]);
 p.nativeHomeSkillsEnabled=true;
 assert.equal((await skills.list(p,{home})).length,4);
 assert.deepEqual(await skills.context(p,{home}),[]);
 const c=await skills.nativeContext(p,codex,{home});assert.equal(c.length,3);assert.ok(!c.some(r=>r.text.includes('Claude')));
 const cl=await skills.nativeContext(p,claude,{home});assert.equal(cl.length,2);assert.ok(!cl.some(r=>r.text.includes('Codex')));
 assert.deepEqual(await skills.nativeContext(p,{kind:'openai'},{home}),[]);
 assert.deepEqual(await skills.nativeContext({...p,projectSkillsEnabled:false},codex,{home}),[]);
}));

test('Catálogo do projeto permite editar referências nativas sem converter Markdown ou incluir a pasta pessoal',()=>fixture(async(p,write,home)=>{
 const codex='.codex/skills/php/SKILL.md',claude='.claude/skills/qa/SKILL.md',original='---\nname: php\ndescription: PHP\n---\n\nUse PHP.\n';
 await write(codex,original);await write(claude,'# Testes\n'+('Documentação longa.\n').repeat(600));await write('AGENTS.md','# Convenções');await write('.codex/skills/pessoal/SKILL.md','Pessoal',home);
 p.nativeHomeSkillsEnabled=true;
 const catalog=await skills.workspaceCatalog(p);assert.equal(catalog.rows.length,3);assert.ok(catalog.rows.every(r=>r.editable&&r.scope==='project'&&!Object.hasOwn(r,'content')));
 const data=await skills.readReference(p,codex);assert.equal(data.content,original);
 const changed=original.replace('Use PHP.','Use PHP e testes.');
 const proposal=await skills.prepareReference(p,{path:codex,content:changed,expectedHash:data.hash});
 await skills.saveReference(p,proposal);assert.equal((await skills.readReference(p,codex)).content,changed);
 await assert.rejects(()=>skills.prepareReference(p,{path:codex,content:original,expectedHash:data.hash}),/mudou/);
 assert.ok((await skills.workspaceCatalog(p)).rows.some(r=>r.path===claude));assert.ok(!(await skills.context(p)).some(r=>r.name.includes(claude)));
 const created=await skills.prepareReference(p,{create:true,owner:'claude',slug:'novos-testes',content:'# Testes novos',expectedHash:null});await skills.saveReference(p,created);assert.equal(created.path,'.claude/skills/novos-testes/SKILL.md');
 await assert.rejects(()=>skills.prepareReference(p,{create:true,owner:'claude',slug:'novos-testes',content:'# Outro',expectedHash:null}),/já existe/);
 await assert.rejects(()=>skills.readReference(p,'.codex/auth.json'),/inválido/);await assert.rejects(()=>skills.readReference(p,'../AGENTS.md'),/inválido/);
 await assert.rejects(async()=>skills.prepareReference(p,{path:codex,expectedHash:(await skills.readReference(p,codex)).hash,content:'password: secret123'}),/sensível/);
 await assert.rejects(()=>skills.workspaceCatalog({...p,location:'ssh'}),/locais/);
}));
test('Revisão de Skill exige hash atual e retorna proposta sem alterar o arquivo',()=>fixture(async(p,write)=>{
 const file='.claude/skills/design/SKILL.md';await write(file,'# Design\nUse cores existentes.');const data=await skills.readReference(p,file);
 const input=await skills.reviewInput(p,{path:file,expectedHash:data.hash,content:data.content,objective:'Melhorar clareza',mode:'adapt'});assert.equal(input.mode,'adapt');
 const proposed=skills.reviewResult('\x60\x60\x60json\n'+JSON.stringify({review:'Mais conciso.',content:'# Design\nPreserve cores.'})+'\n\x60\x60\x60','adapt');
 assert.equal(proposed.content,'# Design\nPreserve cores.');assert.equal((await skills.readReference(p,file)).hash,data.hash);
 assert.throws(()=>skills.reviewResult('Resposta não estruturada','adapt'),/estruturada/);
 assert.throws(()=>skills.reviewResult(JSON.stringify({review:'OK',content:'password: secret123'}),'adapt'),/sensível/);
 await assert.rejects(()=>skills.reviewInput(p,{path:file,expectedHash:'0'.repeat(64),content:data.content}),/mudou/);
 await assert.rejects(()=>skills.reviewInput(p,{path:file,expectedHash:data.hash,content:'a'.repeat(32769)}),/limite/);
}));
