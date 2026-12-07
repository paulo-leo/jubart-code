'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const dir=path.resolve(process.argv[2]||'release-assets'),version=require('../package.json').version;
const targets=[['linux','x64',['AppImage','deb']],['linux','arm64',['AppImage','deb']],['windows','x64',['exe']],['windows','arm64',['exe']],['macos','x64',['dmg']],['macos','arm64',['dmg']]];
const aliases={x64:['x64','x86_64','amd64'],arm64:['arm64','aarch64']};
const listed=fs.readdirSync(dir).filter(n=>/\.(?:AppImage|deb|exe|dmg)$/.test(n));const found=[];
for(const [os,arch,exts] of targets)for(const ext of exts){const names=aliases[arch].map(a=>'Jubart-Code-'+version+'-'+os+'-'+a+'.'+ext),matches=listed.filter(n=>names.includes(n));if(matches.length!==1)throw Error('Artefato ausente ou duplicado: '+os+' '+arch+' '+ext);found.push(matches[0]);}
if(found.length!==listed.length)throw Error('Artefato inesperado no conjunto de distribuição.');
async function main(){const hashes=[];for(const file of found.sort()){const full=path.join(dir,file);if(fs.statSync(full).size<1024*1024)throw Error('Artefato incompleto: '+file);const hash=crypto.createHash('sha256');for await(const bytes of fs.createReadStream(full))hash.update(bytes);hashes.push(hash.digest('hex')+'  '+file);}fs.writeFileSync(path.join(dir,'SHA256SUMS.txt'),hashes.join('\n')+'\n');console.log(found.length+' instaladores verificados; SHA256SUMS.txt gerado.');}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
