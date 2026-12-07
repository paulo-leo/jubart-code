'use strict';
require('esbuild').buildSync({entryPoints:['src/renderer/markdown/markdown-source.mjs'],bundle:true,platform:'browser',format:'iife',globalName:'JubartMarkdown',outfile:'src/renderer/markdown/markdown.bundle.js',minify:true,legalComments:'eof',target:'chrome120'});
