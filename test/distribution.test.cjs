'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),os=require('node:os'),{spawnSync}=require('node:child_process');
const runtime=require('../src/core/runtime-path.cjs');
test('packaged runtime helpers use real ASAR-unpacked paths',()=>{
 const root=path.join(os.tmpdir(),'resources','app.asar'),original=path.join(root,'scripts','code-analysis.py');
 assert.equal(runtime.unpackedPath(original),path.join(os.tmpdir(),'resources','app.asar.unpacked','scripts','code-analysis.py'));
 assert.equal(runtime.unpackedPath(path.join(os.tmpdir(),'app.asar.fixture','file')),path.join(os.tmpdir(),'app.asar.fixture','file'));
 assert.ok(fs.existsSync(runtime.runtimeScript('code-analysis.py')));assert.throws(()=>runtime.runtimeScript('../unknown'));
});
test('release requires one artifact for each platform/architecture/format and emits SHA256 manifest',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'jubart-release-fixture-')),v=require('../package.json').version,prefix='Jubart-Code-'+v+'-';
 const names=['linux-x86_64.AppImage','linux-amd64.deb','linux-arm64.AppImage','linux-arm64.deb','windows-x64.exe','windows-arm64.exe','macos-x64.dmg','macos-arm64.dmg'];
 try{for(const name of names){const fd=fs.openSync(path.join(dir,prefix+name),'w');fs.ftruncateSync(fd,1024*1024);fs.closeSync(fd);}
 const script=path.join(__dirname,'../scripts/release-files.cjs'),r=spawnSync(process.execPath,[script,dir],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);const rows=fs.readFileSync(path.join(dir,'SHA256SUMS.txt'),'utf8').trim().split('\n');assert.equal(rows.length,8);assert.ok(rows.every(x=>/^[a-f0-9]{64}  Jubart-Code-/.test(x)));
 fs.rmSync(path.join(dir,prefix+names[0]));assert.notEqual(spawnSync(process.execPath,[script,dir]).status,0);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('macOS packaging restores executable mode on known PTY helper before signing',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'jubart-mac-pty-')),dir=path.join(root,'prebuilds','darwin-arm64');fs.mkdirSync(dir,{recursive:true});const file=path.join(dir,'spawn-helper');
 try{fs.writeFileSync(file,'fixture',{mode:0o644});const found=await require('../scripts/after-pack.cjs').prepareMacPty(root);assert.deepEqual(found,['prebuilds/darwin-arm64/spawn-helper']);if(process.platform!=='win32')assert.equal(fs.statSync(file).mode&0o111,0o111);}
 finally{fs.rmSync(root,{recursive:true,force:true});}
});
