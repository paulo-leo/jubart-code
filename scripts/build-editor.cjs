'use strict';
require('esbuild').buildSync({entryPoints:['src/renderer/editor/editor-source.mjs'],bundle:true,platform:'browser',format:'iife',globalName:'JubartEditor',outfile:'src/renderer/editor/editor.bundle.js',minify:true,legalComments:'eof',target:'chrome120'});
