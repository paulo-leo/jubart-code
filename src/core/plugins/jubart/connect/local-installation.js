'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {constants}=require('node:fs');
const GUEST='/home/jubart/jubart';
const ACTIONS=['openEnv','user','password','terminal'];
function localAction(value){if(!ACTIONS.includes(value))throw Error('Ação de acesso local inválida.');return value;}
function accountUsername(value){if(typeof value!=='string'||!/^[A-Za-z][A-Za-z0-9_.-]{2,47}$/.test(value))throw Error('Login de 3 a 48 caracteres, iniciando com letra; use letras, números, ponto, hífen ou sublinhado.');return value;}
function localDirectory(value,home=os.homedir()){if(typeof value!=='string'||/[\x00-\x1f\x7f]/.test(value))throw Error('Diretório local inválido.');const dir=value.startsWith('~/')?path.join(home,value.slice(2)):value;if(!path.isAbsolute(dir)||dir===path.parse(dir).root)throw Error('Selecione a pasta da instalação Jubart.');return path.normalize(dir);}
async function inspectLocalDirectory(value,io=fs){
 const directory=await io.realpath(localDirectory(value));
 const env=path.join(directory,'.env'),cli=path.join(directory,'jubart');
 // Check the selected checkout and file metadata only; never read .env contents.
 try{
  const files=await Promise.all([env,cli,path.join(directory,'install.sh'),path.join(directory,'compose.yaml')].map(f=>io.lstat(f)));
  if(files.some(f=>!f.isFile()||f.isSymbolicLink()))throw Error();
  await io.access(env,constants.R_OK);await io.access(cli,constants.X_OK);
 }catch{throw Error('A pasta precisa conter uma instalação Jubart, .env regular e CLI acessível pelo seu usuário. Não alteramos permissões automaticamente.');}
 return {directory,env,cli};
}
const composeEnv=()=>Object.fromEntries(['COMPOSE_FILE','COMPOSE_PROJECT_NAME','COMPOSE_PROFILES','COMPOSE_ENV_FILES','JUBART_ROOT','JUBART_SOURCE','JUBART_IMAGE','JUBART_CLI_IMAGE'].map(k=>[k,null]));
function nativeAccountTerminal(installation,action,username){
 localAction(action);if(action==='openEnv')throw Error('Use o editor local para abrir .env.');
 if(action==='terminal')return {cwd:installation.directory,env:composeEnv()};
 return {shellPath:installation.cli,shellArgs:action==='user'?['user',accountUsername(username)]:['password'],cwd:installation.directory,env:composeEnv()};
}
// This fixed script runs inside the official desktop guest as the ordinary
// jubart OS user. No SSH/MCP, no credentials in argv, no custom commands.
const GUEST_SCRIPT=[
 'set -eu',
 'dir=/home/jubart/jubart',
 'if [ -r /etc/jubart-desktop ]; then if [ "$(cat /etc/jubart-desktop 2>/dev/null)" != "$1" ]; then echo "Ambiente desktop Jubart não confirmado." >&2; exit 1; fi; elif [ ! -f /etc/jubart-desktop ] || [ ! -f "$dir/.desktop-install" ] || [ ! -f "$dir/.desktop-ready" ]; then echo "Ambiente desktop Jubart não confirmado. Termine a preparação oficial primeiro." >&2; exit 1; fi',
 'unset COMPOSE_FILE COMPOSE_PROJECT_NAME COMPOSE_PROFILES COMPOSE_ENV_FILES JUBART_ROOT JUBART_SOURCE JUBART_IMAGE JUBART_CLI_IMAGE',
 'export DOCKER_HOST=unix:///var/run/docker.sock DOCKER_CONTEXT=default',
 'if [ "$2" = terminal ]; then if [ -d "$dir" ]; then cd "$dir"; else cd /home/jubart; echo "Instalação ainda não concluída. Terminal aberto na pasta do usuário jubart."; fi; exec /bin/bash -i; fi',
 'if [ ! -f "$dir/.desktop-ready" ]; then echo "Instalação desktop Jubart não confirmada. Nenhuma alteração executada." >&2; exit 1; fi',
 'cd "$dir"',
 'if [ ! -f .env ] || [ -L .env ] || [ ! -r .env ] || [ ! -x ./jubart ]; then echo "Configuração ou CLI indisponível; confira a instalação e as permissões locais." >&2; exit 1; fi',
 'case "$2" in user) exec ./jubart user "$3" ;; password) exec ./jubart password ;; *) exit 2 ;; esac'
].join('; ');
function desktopAccountTerminal(method,provider,action,username){
 localAction(action);if(action==='openEnv')throw Error('Use o editor local e o compartilhamento do Ubuntu dedicado.');
 if(!['orbstack','wsl2'].includes(method)||typeof provider!=='string'||!provider)throw Error('Provedor desktop inválido.');
 const win=method==='wsl2',marker='jubart-desktop-v1:'+(win?'wsl':'orbstack');
 const args=[...(win?['--distribution','JubartDev','--user','jubart','--exec']:['-m','jubart-dev','-u','jubart']),'/bin/sh','-c',GUEST_SCRIPT,'jubart-connect',marker,action,...(action==='user'?[accountUsername(username)]:[])];
 return {shellPath:provider,shellArgs:args};
}
module.exports={GUEST,localAction,accountUsername,localDirectory,inspectLocalDirectory,nativeAccountTerminal,desktopAccountTerminal};
