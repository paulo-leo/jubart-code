'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const diagnostic=require('../src/core/local-diagnostics.cjs'),policy=require('../src/core/agent-policy.cjs');
const fence=String.fromCharCode(96).repeat(3),block=rows=>fence+'jubart-actions\n'+JSON.stringify(rows)+'\n'+fence;
async function fixture(fn){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'jubart-diagnostic-'));try{const p={directory:await fs.realpath(dir)};await fn(p);}finally{await fs.rm(dir,{recursive:true,force:true});}}
test('diagnostics use fixed arguments with real Node output and reject arbitrary commands',()=>fixture(async p=>{
 const good='safe.js',bad='broken.js',sentinel=path.join(p.directory,'sentinel.txt');
 await fs.writeFile(path.join(p.directory,good),'require("node:fs").writeFileSync('+JSON.stringify(sentinel)+',"executed");');
 await fs.writeFile(path.join(p.directory,bad),'const = ;');
 const opts={resolve:async()=>process.execPath};
 const runtime=await diagnostic.run(p,'runtime',undefined,opts);assert.equal(runtime.state,'complete');assert.match(runtime.output,/^v\d+\./);assert.equal(runtime.exitCode,0);
 const valid=await diagnostic.run(p,'syntax',good,opts);assert.equal(valid.state,'complete');assert.equal(valid.exitCode,0);await assert.rejects(fs.access(sentinel));
 const invalid=await diagnostic.run(p,'syntax',bad,opts);assert.equal(invalid.state,'error');assert.match(invalid.output,/SyntaxError/);
 const workspace=await diagnostic.run(p,'workspace');assert.ok(workspace.paths.includes(bad));
 for(const row of [{check:'shell'},{check:'runtime',command:'pwd'},{check:'runtime',path:'safe.js'},{check:'syntax',path:'../safe.js'},{check:'syntax',path:'.env'},{check:'syntax',path:'file.php'}])assert.equal(policy.parseActions(block([{kind:'diagnose',reason:'fixture',...row}])).invalid,true);
 const parsed=policy.parseActions(block([{kind:'diagnose',check:'runtime',reason:'fixture'},{kind:'diagnose',check:'syntax',path:'safe.js',reason:'fixture'}]));assert.equal(parsed.actions.length,2);
 assert.equal((await diagnostic.run({...p,location:'ssh'},'runtime',undefined,opts)).state,'error');
}));
