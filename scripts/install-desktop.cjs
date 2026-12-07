'use strict';
const fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {desktopEntry,DESKTOP_FILE}=require('../src/core/desktop-integration.cjs');
(async()=>{if(process.platform!=='linux'){console.log('O registro .desktop é específico do Linux.');return;}
 const root=path.resolve(__dirname,'..'),xdg=process.env.XDG_DATA_HOME,dir=path.join(xdg&&path.isAbsolute(xdg)?xdg:path.join(os.homedir(),'.local','share'),'applications'),file=path.join(dir,DESKTOP_FILE),tmp=file+'.'+process.pid+'.tmp';
 await fs.access(path.join(root,'src','renderer','assets','icon.png'));await fs.mkdir(dir,{recursive:true});
 try{await fs.writeFile(tmp,desktopEntry({root,node:process.execPath}),{flag:'wx',mode:0o644});await fs.rename(tmp,file);}finally{await fs.rm(tmp,{force:true}).catch(()=>{});}
 console.log('Lançador do Jubart Code registrado em '+file);
})().catch(e=>{console.error('Não foi possível registrar o lançador: '+e.message);process.exitCode=1;});
