import {Terminal} from '@xterm/xterm';
import {FitAddon} from '@xterm/addon-fit';
export const DEFAULT_FONT_SIZE=14;
export function normalizeFontSize(value){return Number.isInteger(value)?Math.max(10,Math.min(26,value)):DEFAULT_FONT_SIZE;}
export const THEME=Object.freeze({
 background:'#0e1520',foreground:'#e4edf4',cursor:'#5bd4dc',cursorAccent:'#0e1520',selectionBackground:'#395369',
 black:'#18212d',red:'#ef6b73',green:'#8ed681',yellow:'#e5c27a',blue:'#739be5',magenta:'#c58def',cyan:'#6ed4da',white:'#dbe7f2',
 brightBlack:'#7890a4',brightRed:'#ff9095',brightGreen:'#a8ed96',brightYellow:'#ffdf9b',brightBlue:'#9abaff',brightMagenta:'#dfb6ff',brightCyan:'#91f2f3',brightWhite:'#ffffff'
});
export function create(parent,{onData,onResize,fontSize=DEFAULT_FONT_SIZE,onFontChange}){
 if(!parent.isConnected||!parent.clientWidth||!parent.clientHeight)throw Error('O terminal precisa estar visível antes de inicializar.');
 const terminal=new Terminal({cursorBlink:true,cursorStyle:'block',fontSize:normalizeFontSize(fontSize),fontFamily:'"Liberation Mono", "Cascadia Mono", Consolas, "Menlo", monospace',lineHeight:1.15,letterSpacing:0,scrollback:3000,theme:{...THEME},allowProposedApi:false});
 const fit=new FitAddon();terminal.loadAddon(fit);terminal.open(parent);terminal.onData(onData);terminal.onResize(onResize);
 let disposed=false,timer;
 function fitNow(){if(disposed||!parent.isConnected||!parent.clientWidth||!parent.clientHeight)return;try{fit.fit();terminal.refresh(0,terminal.rows-1);}catch{}}
 function requestFit(){clearTimeout(timer);timer=setTimeout(fitNow,30);}
 const observer=new ResizeObserver(requestFit);observer.observe(parent);
 terminal.attachCustomKeyEventHandler(event=>{if(event.type!=='keydown'||!(event.ctrlKey||event.metaKey)||event.altKey)return true;const next=['+','=','Add'].includes(event.key)?terminal.options.fontSize+1:['-','Subtract'].includes(event.key)?terminal.options.fontSize-1:event.key==='0'?DEFAULT_FONT_SIZE:null;if(next===null)return true;event.preventDefault();onFontChange?.(normalizeFontSize(next));return false;});
 function setFontSize(value){const size=normalizeFontSize(value);parent.style.setProperty('--terminal-font-size',size+'px');if(terminal.options.fontSize!==size){terminal.options.fontSize=size;requestFit();}}
 setFontSize(fontSize);requestFit();
 return {terminal,fit:requestFit,setFontSize,dispose:()=>{disposed=true;clearTimeout(timer);observer.disconnect();terminal.dispose();}};
}
