'use strict';
const fs=require('node:fs');
require('esbuild').buildSync({entryPoints:['src/renderer/terminal/terminal-source.mjs'],bundle:true,platform:'browser',format:'iife',globalName:'JubartTerminal',outfile:'src/renderer/terminal/terminal.bundle.js',minify:true,legalComments:'eof',target:'chrome120'});
fs.copyFileSync(require.resolve('@xterm/xterm/css/xterm.css'),'src/renderer/terminal/xterm.css');

// xterm creates dynamic style elements. Attach the same local UI CSP nonce
// as CodeMirror; keep script-src and remote preview isolation unchanged.
const bundle='src/renderer/terminal/terminal.bundle.js';
let count=0;
const source=fs.readFileSync(bundle,'utf8').replace(/([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\.createElement\("style"\)/g,match=>{count++;return 'Object.assign('+match+', {nonce:"jubart-editor-style"})';});
if(!count)throw Error('Revise a integração CSP do xterm após atualizar a dependência.');
fs.writeFileSync(bundle,source);
