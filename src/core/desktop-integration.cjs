'use strict';
const path=require('node:path');
const APP_ID='io.github.paulo_leo.JubartCode';
const DESKTOP_FILE=APP_ID+'.desktop';
const NAME='Jubart Code';
function safePath(v){if(typeof v!=='string'||!path.isAbsolute(v)||/[\x00-\x1f\x7f]/.test(v))throw Error('Caminho de instalação inválido.');return v;}
function desktopValue(v){return safePath(v).replace(/\\/g,'\\\\');}
function execArgument(v){return '"'+safePath(v).replace(/%/g,'%%').replace(/[\\"$`]/g,'\\$&').replace(/\\/g,'\\\\')+'"';}
function desktopEntry({root,node}){root=safePath(root);node=safePath(node);const script=path.join(root,'scripts','start.cjs'),icon=path.join(root,'src','renderer','assets','icon.png');
 return ['[Desktop Entry]','Version=1.0','Type=Application','Name='+NAME,'Comment=Estúdio de engenharia de software com agentes de IA','Exec='+execArgument(node)+' '+execArgument(script),'TryExec='+desktopValue(node),'Path='+desktopValue(root),'Icon='+desktopValue(icon),'Terminal=false','StartupNotify=true','StartupWMClass='+APP_ID,'Categories=Development;IDE;',''].join('\n');
}
module.exports={APP_ID,DESKTOP_FILE,NAME,desktopEntry};
