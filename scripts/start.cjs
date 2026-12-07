'use strict';
const {spawn}=require('node:child_process'),path=require('node:path');
const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
const child=spawn(process.execPath,[require.resolve('electron/cli.js'),path.resolve(__dirname,'..'),...process.argv.slice(2)],{env,stdio:'inherit',shell:false,windowsHide:false});
child.on('error',e=>{console.error('Não foi possível iniciar o Electron: '+e.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
process.on('SIGINT',()=>child.kill('SIGINT'));process.on('SIGTERM',()=>child.kill('SIGTERM'));
