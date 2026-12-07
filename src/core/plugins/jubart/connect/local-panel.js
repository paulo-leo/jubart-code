'use strict';
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {GUEST,inspectLocalDirectory}=require('./local-installation');
const {resolveProgram}=require('./platform');
const {discoverReleases,sortVersions,VERSION}=require('./install-catalog');
const ID='jubart-connect.jubart-connect';
const SCRIPT=[
 'set -eu',
 'root=$1; provider=$2',
 'if [ "$provider" != native ]; then [ "$root" = /home/jubart/jubart ] && [ -f "$root/.desktop-ready" ] || exit 2; if [ -r /etc/jubart-desktop ]; then [ "$(cat /etc/jubart-desktop)" = "jubart-desktop-v1:$provider" ] || exit 2; else [ -f /etc/jubart-desktop ] && [ -f "$root/.desktop-install" ] || exit 2; fi; unset DOCKER_CONTEXT; export DOCKER_HOST=unix:///var/run/docker.sock; fi',
 'cd "$root"; root=$(pwd -P); [ "$root" != / ] && [ -f .env ] && [ ! -L .env ] && [ -f compose.yaml ] && [ ! -L compose.yaml ] && [ -f install.sh ] && [ -x ./jubart ] || exit 2',
 'if [ -n "${DOCKER_CONTEXT:-}" ]; then endpoint=$(docker context inspect --format \'{{.Endpoints.docker.Host}}\'); else endpoint=${DOCKER_HOST:-$(docker context inspect --format \'{{.Endpoints.docker.Host}}\')}; fi',
 'case "$endpoint" in unix://*) [ -S "${endpoint#unix://}" ] || exit 2 ;; *) exit 2 ;; esac',
 'unset DOCKER_HOST DOCKER_CONTEXT',
 'd(){ docker --host "$endpoint" "$@"; }',
 'ids=$(d container ls --quiet --no-trunc --filter "label=com.docker.compose.project.working_dir=$root" --filter "label=com.docker.compose.service=panel")',
 'set -- $ids; [ "$#" = 1 ] || exit 2; id=$1; case "$id" in *[!a-f0-9]*) exit 2;; esac; [ "${#id}" -eq 64 ] || exit 2',
 '[ "$(d container inspect --format \'{{index .Config.Labels "com.docker.compose.project.working_dir"}}\' "$id")" = "$root" ] && [ "$(d container inspect --format \'{{index .Config.Labels "com.docker.compose.service"}}\' "$id")" = panel ] && [ "$(d container inspect --format \'{{.State.Running}}\' "$id")" = true ] || exit 2',
 'printf "VERSION=%s\\n" "$(d container inspect --format \'{{index .Config.Labels "org.opencontainers.image.version"}}\' "$id")"',
 'd container port "$id" 3000/tcp'
].join('; ').replace('}; ;','};');
function inspectionSpec(target){
 if(target.method==='native')return {file:'/bin/sh',args:['-c',SCRIPT,'jubart-local-update',target.directory,'native']};
 if(!['wsl2','orbstack'].includes(target.method)||!target.provider)throw Error('Provedor local inválido.');
 const win=target.method==='wsl2';return {file:target.provider,args:[...(win?['--distribution','JubartDev','--user','jubart','--exec']:['-m','jubart-dev','-u','jubart']),'/bin/sh','-c',SCRIPT,'jubart-local-update',GUEST,win?'wsl':'orbstack']};
}
function observedPanel(output){
 const lines=String(output).trim().split(/\r?\n/);const version=lines[0]?.slice(8);
 if(!lines[0]?.startsWith('VERSION='))throw Error('Não foi possível confirmar o painel local.');
 const ports=[...new Set(lines.slice(1).map(line=>/^(?:127\.0\.0\.1|0\.0\.0\.0):(\d{1,5})$/.exec(line.trim())?.[1]).filter(Boolean).map(Number))];
 if(ports.length!==1||ports[0]<1||ports[0]>65535)throw Error('O painel não tem uma porta IPv4 local publicada inequívoca. Inicie o painel ou confira sua publicação no terminal local.');
 return {version:VERSION.test(version)?version:null,port:ports[0],url:'http://127.0.0.1:'+ports[0]+'/#panel-maintenance'};
}
function releaseCandidate(version,catalog){
 if(!version||catalog?.hub?.status!=='ready')return null;
 return sortVersions(catalog.hub.versions.filter(v=>VERSION.test(v)&&v.split('.')[0]===version.split('.')[0]&&v!==version&&sortVersions([v,version])[0]===v))[0]||null;
}
async function inspectPanel(target,run=promisify(execFile)){
 const spec=inspectionSpec(target);let output;
 try{({stdout:output}=await run(spec.file,spec.args,{timeout:15000,maxBuffer:16384,windowsHide:true,cwd:target.method==='native'?target.directory:undefined}));}catch{throw Error('Painel local não confirmado. Verifique se a instalação e o Docker dedicado estão em execução e se a publicação local está disponível.');}
 return observedPanel(output);
}
module.exports={inspectionSpec,observedPanel,releaseCandidate,inspectPanel};
