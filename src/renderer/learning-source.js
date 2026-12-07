'use strict';
// Teaching language parser: source text becomes restricted blocks; never eval or shell.
(function(root){
const m=typeof module==='object'&&module.exports?require('./learning-model.js'):root.JubartLearning;
const ext={javascript:'js',typescript:'ts',python:'py',portugol:'por'},types={number:'number',string:'text',boolean:'boolean',float:'number',int:'number',str:'text',bool:'boolean',real:'number',inteiro:'number',cadeia:'text',logico:'boolean'};
const ident=/^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const signature=m.blockSignature;
function splitArgs(text){if(!text.trim())return [];let quote='',escaped=false,depth=0,start=0;const out=[];for(let i=0;i<text.length;i++){const c=text[i];if(quote){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(c==='(')depth++;else if(c===')')depth--;else if(c===','&&depth===0){out.push(text.slice(start,i).trim());start=i+1;}}if(quote||depth!==0)throw Error('Argumentos incompletos.');out.push(text.slice(start).trim());return out;}
function expression(text,lang){let value=text.trim().replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g,q=>{if(q[0]==='"')return q;return JSON.stringify(q.slice(1,-1).replace(/\\(.)/g,(_,c)=>{if(!Object.hasOwn({"'":"'","\\":"\\",n:"\n",r:"\r",t:"\t",'"':'"'},c))throw Error('Escape não suportado.');return {"'":"'","\\":"\\",n:"\n",r:"\r",t:"\t",'"':'"'}[c];}));});if(lang==='portugol')value=m.portugolExpression(value);m.parse(value);return value;}
function literalText(text,lang){const n=m.parse(expression(text,lang));if(n.type!=='literal'||typeof n.value!=='string')throw Error('Use uma mensagem de entrada entre aspas.');return n.value;}
function braceTokens(source){
 const rows=[];let buf='',line=1,start=1,depth=0,quote='',escape=false;
 const push=()=>{if(buf.trim())rows.push({text:buf.trim(),line:start});buf='';start=line;};
 const add=c=>{if(!buf.trim())start=line;buf+=c;};
 for(let i=0;i<source.length;i++){const c=source[i],n=source[i+1];
  if(quote){add(c);if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote='';if(c==='\n')line++;continue;}
  if(c==='"'||c==="'"){add(c);quote=c;continue;}
  if(c==='/'&&n==='/'){push();let j=source.indexOf('\n',i);if(j<0)j=source.length;rows.push({text:source.slice(i,j),line});i=j-1;continue;}
  if(c==='/'&&n==='*'){push();const j=source.indexOf('*/',i+2);if(j<0)throw Error('Linha '+line+': comentário sem fechamento.');const comment=source.slice(i+2,j);rows.push({text:'// '+comment.replace(/\s+/g,' ').trim(),line});line+=(comment.match(/\n/g)||[]).length;i=j+1;continue;}
  if(c==='(')depth++;if(c===')')depth--;if(depth<0)throw Error('Linha '+line+': parêntese inesperado.');
  if(!depth&&c==='{'){add(c);push();continue;}if(!depth&&c==='}'){push();rows.push({text:'}',line});continue;}
  if(!depth&&(c===';'||c==='\n')){push();if(c==='\n')line++;continue;}
  if(!depth&&c===':'&&/^\s*(?:case\b|caso\b|default\s*$)/.test(buf)){add(c);push();continue;}
  if(c==='\n'){line++;add(' ');}else add(c);
 }
 if(quote||depth)throw Error('Linha '+start+': expressão ou texto sem fechamento.');push();
 // Allow opening braces on the next line.
 const out=[];for(const r of rows){if(r.text==='{'&&out.length&&!out.at(-1).text.endsWith('{'))out.at(-1).text+=' {';else out.push(r);}return out;
}
function pythonTokens(source){return source.split(/\r?\n/).map((raw,i)=>{let quote='',escaped=false,end=raw.length;for(let n=0;n<raw.length;n++){const c=raw[n];if(quote){if(escaped)escaped=false;else if(c==='\\')escaped=true;else if(c===quote)quote='';}else if(c==='"'||c==="'")quote=c;else if(c==='#'&&raw.slice(0,n).trim()){end=n;break;}}const prefix=raw.match(/^\s*/)[0];if(prefix.includes('\t'))throw Error('Linha '+(i+1)+': use espaços na indentação.');return {text:raw.slice(0,end).trim(),line:i+1,indent:prefix.length};}).filter(r=>r.text);}
function compile(raw,text){
 if(typeof text!=='string'||text.length>65536||text.includes('\0'))throw Error('Código didático inválido ou maior que 64 KiB.');
 const lang=raw.language,py=lang==='python',por=lang==='portugol';if(!ext[lang])throw Error('Linguagem não suportada.');
 const rows=py?pythonTokens(text):braceTokens(text),locations=Object.create(null),declared=new Map(),oldFunctions=new Map((raw.blocks||[]).filter(b=>b.type==='function').map(b=>[b.functionName,b]));let cursor=0,count=0;
 const err=(r,msg)=>{throw Error('Linha '+(r?.line||rows.at(-1)?.line||1)+': '+msg);};
 const create=(r,type,props)=>{if(++count>140)err(r,'Limite de 140 blocos.');const b={...m.block(type),...props};locations[b.id]=r.line;return b;};
 const expr=(r,v)=>{try{return expression(v,lang);}catch(e){err(r,e.message);}};
 const name=(r,v)=>{if(!ident.test(v))err(r,'Identificador inválido.');return v;};
 const str=(r,v)=>{try{return literalText(v,lang);}catch(e){err(r,e.message);}};
 const args=(r,v)=>splitArgs(v).map(v=>expr(r,v)).join(', ');
 const type=v=>types[v]||null;
 function functionProps(r,fn,params,returnKind){
  const old=oldFunctions.get(fn),oldParams=old?.parameters?.split(',').map(p=>p.trim().split(':'))||[];
  const parts=splitArgs(params).map((p,i)=>{let n,k;if(por){const match=p.match(/^(real|inteiro|cadeia|logico)\s+([A-Za-z]\w*)$/);if(!match)err(r,'Declare o tipo do parâmetro.');[,k,n]=match;}else{const match=p.match(/^([A-Za-z]\w*)(?:\s*:\s*(number|string|boolean|float|int|str|bool))?$/);if(!match)err(r,'Parâmetro não reconhecido.');[,n,k]=match;}return name(r,n)+':'+(type(k)||oldParams.find(x=>x[0]===n)?.[1]||'number');});
  return {functionName:name(r,fn),name:fn,parameters:parts.join(', '),returnType:type(returnKind)||old?.returnType||'number'};
 }
 function assignment(r,v,value){
  v=name(r,v);value=value.trim();let match;
  if((match=value.match(/^(?:await\s+)?_jubart_read\((.*)\)$/))){const parts=splitArgs(match[1]);if(parts.length!==2)err(r,'Entrada incompleta.');const kind=str(r,parts[1]);if(!['number','text','boolean'].includes(kind))err(r,'Tipo de entrada inválido.');return create(r,'input',{variable:v,prompt:str(r,parts[0]),inputType:kind});}
  if((match=value.match(/^(?:Number|parseFloat|float|int)\s*\(\s*(?:prompt|input)\s*\((.*)\)\s*\)$/)))return create(r,'input',{variable:v,prompt:match[1].trim()?str(r,match[1]):'Informe um valor:',inputType:'number'});
  if((match=value.match(/^(?:prompt|input)\s*\((.*)\)$/)))return create(r,'input',{variable:v,prompt:match[1].trim()?str(r,match[1]):'Informe um valor:',inputType:'text'});
  if((match=value.match(/^(?:await\s+)?([A-Za-z]\w*(?:\.[A-Za-z]\w*)?)\s*\((.*)\)$/))){
   const mathNames={'Math.sqrt':'sqrt','Math.pow':'pow','Math.abs':'abs','Math.min':'min','Math.max':'max','math.sqrt':'sqrt','math.pow':'pow',abs:'abs',min:'min',max:'max','mat.raiz':'sqrt','mat.potencia':'pow','mat.valor_absoluto':'abs','mat.menor_numero':'min','mat.maior_numero':'max'},op=mathNames[match[1]];
   if(op){let values=splitArgs(match[2]);if(match[1]==='mat.raiz'){if(values.length!==2||Number(values[1])!==2)err(r,'A demonstração aceita raiz quadrada.');values=values.slice(0,1);}return create(r,'math',{variable:v,operation:op,arguments:values.map(x=>expr(r,x)).join(', ')});}
   if(ident.test(match[1]))return create(r,'call',{variable:v,functionName:match[1],arguments:args(r,match[2])});
   err(r,'Chamada fora das funções didáticas.');
  }
  return create(r,'assign',{name:v,variable:v,expression:expr(r,value)});
 }
 function simple(r){const t=r.text;let a;
  if(py&&/^(?:let|const|var|console\.log|escreva|leia)\b/.test(t)||!py&&!por&&/^(?:print|escreva|leia)\s*\(/.test(t)||por&&/^(?:let|const|var|console\.log|print)\b/.test(t))err(r,'Comando não pertence à linguagem escolhida.');

  if(t.startsWith('//')||t.startsWith('#')){const c=t.slice(t.startsWith('//')?2:1).trim().slice(0,400);return create(r,'comment',{name:c.slice(0,80)||'Comentário',comment:c});}
  if(py&&(t==='pass'||t==='import math'))return null;
  if(por&&/^inclua biblioteca Matematica\s*-->\s*mat$/.test(t))return null;
  if((a=t.match(/^(?:let|const|var)\s+([A-Za-z]\w*)(?:\s*:\s*(?:number|string|boolean)(?:\s*\|\s*(?:number|string|boolean))*)?$/)))return null;
  if(por&&(a=t.match(/^(real|inteiro|cadeia|logico)\s+([A-Za-z]\w*)(?:\s*=\s*(.+))?$/))){declared.set(a[2],type(a[1]));return a[3]===undefined?null:assignment(r,a[2],a[3]);}
  if(lang==='javascript'&&/^(?:let|const|var)\s+[A-Za-z]\w*\s*:/.test(t))err(r,'Anotações de tipo pertencem ao TypeScript.');
  if((a=t.match(/^(?:(?:let|const|var)\s+)?([A-Za-z]\w*)(?:\s*:\s*(?:number|string|boolean|int|float|str|bool))?\s*(\+=|-=|\*=|\/=|%=|=(?!=))\s*(.+)$/))){return assignment(r,a[1],a[2]==='='?a[3]:a[1]+' '+a[2][0]+' ('+a[3]+')');}
  if((a=t.match(/^([A-Za-z]\w*)(\+\+|--)$/)))return assignment(r,a[1],a[1]+(a[2]==='++'?' + 1':' - 1'));
  if(por&&(a=t.match(/^leia\s*\(([A-Za-z]\w*)\)$/)))return create(r,'input',{variable:name(r,a[1]),inputType:declared.get(a[1])||'number',prompt:'Informe um valor:'});
  if((a=t.match(/^(?:console\.log|print|escreva)\s*\((.*)\)$/))){let values=splitArgs(a[1]);if(por&&values.length===2&&values[1]==='"\\n"')values=values.slice(0,1);if(values.length!==1)err(r,'Use uma expressão por saída.');return create(r,'print',{expression:expr(r,values[0])});}
  err(r,'Sintaxe não reconhecida ou fora do subconjunto didático.');
 }
 function braceRows(depth=0,stop=()=>false){
  if(depth>8)err(rows[cursor],'Estrutura profunda demais.');const out=[];
  while(cursor<rows.length&&!stop(rows[cursor])){const r=rows[cursor++],t=r.text;let a;
   if((a=t.match(/^(?:if|se)\s*\((.*)\)\s*\{$/))){const b=create(r,'ifThen',{expression:expr(r,a[1])});b.body=braceBody(r,depth);if(/^(?:else|senao)\s*\{$/.test(rows[cursor]?.text||'')){cursor++;b.type='if';b.name=m.TYPES.if.label;b.otherwise=braceBody(r,depth);}else if(/^(?:else if|senao se)\s*\(/.test(rows[cursor]?.text||'')){const chained=rows[cursor];chained.text=chained.text.replace(/^(?:else |senao )/,'');b.type='if';b.name=m.TYPES.if.label;const start=cursor;let balance=0,stopAt=rows.length;for(let j=start;j<rows.length;j++){if(rows[j].text.endsWith('{'))balance++;if(rows[j].text==='}')balance--;if(balance===0&&rows[j].text==='}'&&!/^(?:else|senao)\b/.test(rows[j+1]?.text||'')){stopAt=j+1;break;}}b.otherwise=braceRows(depth+1,()=>cursor>=stopAt);}out.push(b);continue;}
   if((a=t.match(/^(?:while|enquanto)\s*\((.*)\)\s*\{$/))){const b=create(r,'while',{expression:expr(r,a[1])});b.body=braceBody(r,depth);out.push(b);continue;}
   if((a=t.match(/^(?:for|para)\s*\(\s*(?:(?:let|var|inteiro)\s+)?([A-Za-z]\w*)\s*=\s*(.+?)\s*;\s*\1\s*(<=|<)\s*(.+?)\s*;\s*(.+?)\s*\)\s*\{$/))){let step;if(a[5].trim()===a[1]+'++'||a[5].trim()==='++'+a[1])step='1';else{const x=a[5].match(new RegExp('^'+a[1]+'\\s*(?:\\+=\\s*|=\\s*'+a[1]+'\\s*\\+\\s*)(.+)$'));if(!x)err(r,'O for didático usa incremento positivo.');step=x[1];}const b=create(r,'for',{variable:name(r,a[1]),from:expr(r,a[2]),expression:expr(r,a[3]==='<='?'('+a[4]+')+1':a[4]),step:expr(r,step)});b.body=braceBody(r,depth);out.push(b);continue;}
   if((a=t.match(/^(?:switch|escolha)\s*\((.*)\)\s*\{$/))){const b=create(r,'switch',{expression:expr(r,a[1]),cases:[],otherwise:[]});let hadDefault=false;while(cursor<rows.length&&rows[cursor].text!=='}'){const c=rows[cursor++],isDefault=/^(?:default|caso contrario)\s*:$/.test(c.text),value=c.text.match(/^(?:case|caso)\s+(.+):$/);if((!isDefault&&!value)||hadDefault)err(c,'Caso inválido ou após o padrão.');const body=braceRows(depth+1,line=>/^(?:case\b|caso\b|default\s*:|break$|pare$|\}$)/.test(line.text));if(['break','pare'].includes(rows[cursor]?.text))cursor++;else if(!isDefault&&rows[cursor]?.text!=='}')err(c,'Finalize cada caso com break/pare.');if(isDefault){hadDefault=true;b.otherwise=body;}else b.cases.push({value:expr(c,value[1]),body});}if(rows[cursor++]?.text!=='}')err(r,'Escolha sem fechamento.');out.push(b);continue;}
   if((a=t.match(/^function\s+([A-Za-z]\w*)\s*\((.*)\)\s*(?::\s*(number|string|boolean))?\s*\{$/))||(por&&(a=t.match(/^funcao\s+(?:(real|inteiro|cadeia|logico)\s+)?([A-Za-z]\w*)\s*\((.*)\)\s*\{$/)))){if(depth)err(r,'Declare funções no nível principal.');const [fn,params,ret]=por?[a[2],a[3],a[1]]:[a[1],a[2],a[3]];if(por&&fn==='inicio'){out.push(...braceBody(r,depth));continue;}const b=create(r,'function',functionProps(r,fn,params,ret));b.body=braceRows(depth+1,line=>/^(?:return|retorne)\b|^\}$/.test(line.text));const end=rows[cursor++],result=end?.text.match(/^(?:return|retorne)\s+(.+)$/);if(!result)err(r,'A função deve terminar com return/retorne.');b.expression=expr(end,result[1]);locations[b.id+'-return']=end.line;if(rows[cursor++]?.text!=='}')err(r,'A função deve terminar após o retorno.');out.push(b);continue;}
   // A prompt immediately followed by leia is one input block.
   if(por&&(a=t.match(/^escreva\s*\((.*)\)$/))&&rows[cursor]?.text.match(/^leia\s*\([A-Za-z]\w*\)$/)){const read=rows[cursor++],v=read.text.match(/^leia\s*\(([A-Za-z]\w*)\)$/)[1];out.push(create(r,'input',{variable:v,inputType:declared.get(v)||'number',prompt:str(r,a[1])}));continue;}
   const b=simple(r);if(b)out.push(b);
  }return out;
 }
 function braceBody(r,depth){const body=braceRows(depth+1,line=>line.text==='}');if(rows[cursor++]?.text!=='}')err(r,'Bloco sem chave de fechamento.');return body;}
 function pythonRows(indent=0,depth=0,stop=()=>false){
  if(depth>8)err(rows[cursor],'Estrutura profunda demais.');const out=[];
  while(cursor<rows.length&&rows[cursor].indent>=indent&&!stop(rows[cursor])){const r=rows[cursor++],t=r.text;let a;if(r.indent!==indent)err(r,'Indentação inesperada.');
   if((a=t.match(/^if\s+(.+):$/))){const b=create(r,'ifThen',{expression:expr(r,a[1])});b.body=pythonBody(r,depth);if(rows[cursor]?.indent===indent&&rows[cursor].text==='else:'){const e=rows[cursor++];b.type='if';b.name=m.TYPES.if.label;b.otherwise=pythonBody(e,depth);}else if(rows[cursor]?.indent===indent&&/^elif\s+.+:$/.test(rows[cursor].text)){rows[cursor].text=rows[cursor].text.replace(/^elif /,'if ');b.type='if';b.name=m.TYPES.if.label;let stopAt=cursor+1;while(stopAt<rows.length&&(rows[stopAt].indent>indent||rows[stopAt].indent===indent&&/^(?:elif\b|else:)/.test(rows[stopAt].text)))stopAt++;b.otherwise=pythonRows(indent,depth+1,()=>cursor>=stopAt);}out.push(b);continue;}
   if((a=t.match(/^while\s+(.+):$/))){const b=create(r,'while',{expression:expr(r,a[1])});b.body=pythonBody(r,depth);out.push(b);continue;}
   if((a=t.match(/^for\s+([A-Za-z]\w*)\s+in\s+range\((.*)\):$/))){const vals=splitArgs(a[2]);if(vals.length<1||vals.length>3)err(r,'range aceita de um a três argumentos.');const b=create(r,'for',{variable:name(r,a[1]),from:expr(r,vals.length===1?'0':vals[0]),expression:expr(r,vals.length===1?vals[0]:vals[1]),step:expr(r,vals[2]||'1')});b.body=pythonBody(r,depth);out.push(b);continue;}
   if((a=t.match(/^match\s+(.+):$/))){const b=create(r,'switch',{expression:expr(r,a[1]),cases:[],otherwise:[]});const caseIndent=rows[cursor]?.indent;if(!(caseIndent>indent))err(r,'Adicione os casos da escolha.');let hadDefault=false;while(rows[cursor]?.indent===caseIndent){const c=rows[cursor++],match=c.text.match(/^case\s+(.+):$/);if(!match||hadDefault)err(c,'Caso inválido.');const body=pythonBody(c,depth+1);if(match[1]==='_'){b.otherwise=body;hadDefault=true;}else b.cases.push({value:expr(c,match[1]),body});}out.push(b);continue;}
   if((a=t.match(/^def\s+([A-Za-z]\w*)\s*\((.*)\)\s*(?:->\s*(float|int|str|bool))?\s*:$/))){if(depth)err(r,'Declare funções no nível principal.');const b=create(r,'function',functionProps(r,a[1],a[2],a[3]));const level=rows[cursor]?.indent;if(!(level>indent))err(r,'Corpo de função ausente.');b.body=pythonRows(level,depth+1,line=>line.indent===level&&/^return\b/.test(line.text));const end=rows[cursor++],result=end?.text.match(/^return\s+(.+)$/);if(!result||end.indent!==level)err(r,'A função deve terminar com return.');b.expression=expr(end,result[1]);locations[b.id+'-return']=end.line;if(rows[cursor]?.indent>indent)err(rows[cursor],'A função deve terminar após o retorno.');out.push(b);continue;}
   const b=simple(r);if(b)out.push(b);
  }return out;
 }
 function pythonBody(r,depth){const level=rows[cursor]?.indent;if(!(level>r.indent))err(r,'Bloco sem indentação ou conteúdo.');return pythonRows(level,depth+1);}
 let blocks;if(por&&rows[0]?.text==='programa {'){cursor++;blocks=braceRows(0,r=>r.text==='}');if(rows[cursor++]?.text!=='}')err(rows[0],'Programa sem fechamento.');}else blocks=py?pythonRows():braceRows();
 if(cursor!==rows.length)err(rows[cursor],'Bloco ou comando inesperado.');
 function preserve(next,previous){for(const [i,b] of next.entries()){const prior=previous?.[i];if(!prior||prior.type!==b.type||(['assign','input','call','math','for'].includes(b.type)&&prior.variable!==b.variable)||b.type==='function'&&prior.functionName!==b.functionName)continue;
  const original=b.id;b.id=prior.id;if(prior.name&&b.type!=='comment')b.name=prior.name;locations[b.id]=locations[original];delete locations[original];if(locations[original+'-return']){locations[b.id+'-return']=locations[original+'-return'];delete locations[original+'-return'];}
  const children=m.childLists(b),oldChildren=m.childLists(prior);for(const [j,child] of children.entries())preserve(child,oldChildren[j]);}}
 preserve(blocks,raw.blocks);
 let project;try{project=m.normalize({...raw,blocks,breakpoints:raw.breakpoints||[],source:undefined});m.generate(project);}catch(e){err(rows[0],e.message);}
 return {...raw,...project,source:{text,language:lang,signature:signature(project.blocks),locations}};
}
// Source selection is independent of export; stale source is discarded when blocks change.
function storedSource(p){const source=p.source;return source&&source.language===p.language&&source.signature===signature(p.blocks)?source:null;}
function fromBlocks(p){
 const existing=storedSource(p);if(existing)return {code:existing.text,locations:existing.locations};
 // Use straightforward source for the editor, avoiding executable runtime preambles.
 const lang=p.language,py=lang==='python',por=lang==='portugol',ts=lang==='typescript',lines=[],locations={},typesPor={number:'real',text:'cadeia',boolean:'logico'},typesPy={number:'float',text:'str',boolean:'bool'},typesTs={number:'number',text:'string',boolean:'boolean'}, funcs=new Map(p.blocks.filter(b=>b.type==='function').map(b=>[b.functionName,b]));let loop=0;
 const add=(d,t)=>lines.push('    '.repeat(d)+t),end=py||por?'':';',comment=py?'#':'//';
 const e=x=>{if(lang==='python')return String(x).replace(/"(?:[^"\\]|\\.)*"|\b(?:true|false)\b|&&|\|\||===|!==|!(?!=)/g,v=>v[0]==='"'?v:({true:'True',false:'False','&&':' and ','||':' or ','===':'==','!==':'!=','!':'not '})[v]);if(por)return String(x).replace(/"(?:[^"\\]|\\.)*"|\b(?:true|false|True|False)\b|&&|\|\||===|!==|!(?!=)/g,v=>v[0]==='"'?v:({true:'verdadeiro',false:'falso',True:'verdadeiro',False:'falso','&&':' e ','||':' ou ','===':'==','!==':'!=','!':'nao '})[v]);return String(x);};
 const vars=(rows)=>{const map=new Map();function walk(bs){for(const b of bs){if(['assign','input','call','math','for'].includes(b.type)&&!map.has(b.variable)){let t=b.type==='input'?typesPor[b.inputType]:b.type==='for'?'inteiro':b.type==='call'?typesPor[funcs.get(b.functionName)?.returnType]:b.type==='assign'&&/^"/.test(b.expression)?'cadeia':b.type==='assign'&&/^(?:true|false|verdadeiro|falso)$/.test(b.expression)?'logico':b.type==='assign'&&/^-?\d+$/.test(b.expression)?'inteiro':'real';map.set(b.variable,t||'real');}m.childLists(b).forEach(walk);}}walk(rows);return map;};
 function declarations(rows,d,params=[]){if(py)return;for(const [v,t] of vars(rows))if(!params.includes(v))add(d,por?t+' '+v:'let '+v+(ts?': number | string | boolean':'')+';');}
 function visit(rows,d){if(py&&!rows.length)add(d,'pass');for(const b of rows){if(b.type==='function')continue;locations[b.id]=lines.length+1;if(b.comment&&b.type!=='comment')add(d,comment+' '+b.comment.replace(/\r?\n/g,' '));locations[b.id]=lines.length+1;
  if(b.type==='comment')add(d,comment+' '+(b.comment||b.name).replace(/\r?\n/g,' '));
  else if(b.type==='assign')add(d,b.variable+' = '+e(b.expression)+end);
  else if(b.type==='input'){if(por){add(d,'escreva('+JSON.stringify(b.prompt)+')');add(d,'leia('+b.variable+')');}else{const prompt=(py?'input':'prompt')+'('+JSON.stringify(b.prompt)+')';add(d,b.variable+' = '+(b.inputType==='number'?(py?'float':'Number')+'('+prompt+')':b.inputType==='boolean'?'_jubart_read('+JSON.stringify(b.prompt)+', "boolean")':prompt)+end);}}
  else if(b.type==='print')add(d,(py?'print':por?'escreva':'console.log')+'('+e(b.expression)+')'+end);
  else if(b.type==='call')add(d,b.variable+' = '+b.functionName+'('+e(b.arguments)+')'+end);
  else if(b.type==='math'){const pyNames={sqrt:'math.sqrt',pow:'math.pow',abs:'abs',min:'min',max:'max'},porNames={sqrt:'mat.raiz',pow:'mat.potencia',abs:'mat.valor_absoluto',min:'mat.menor_numero',max:'mat.maior_numero'};add(d,b.variable+' = '+(py?pyNames[b.operation]:por?porNames[b.operation]:'Math.'+b.operation)+'('+e(b.arguments)+(por&&b.operation==='sqrt'?', 2.0':'')+')'+end);}
  else if(['if','ifThen','while'].includes(b.type)){const keyword=b.type==='while'?(por?'enquanto':'while'):(por?'se':'if');add(d,py?keyword+' '+e(b.expression)+':':keyword+' ('+e(b.expression)+') {');visit(b.body,d+1);if(!py)add(d,'}');if(b.type==='if'){add(d,py?'else:':por?'senao {':'else {');visit(b.otherwise,d+1);if(!py)add(d,'}');}}
  else if(b.type==='for'||b.type==='repeat'){const v=b.type==='for'?b.variable:'contador'+(++loop),from=b.type==='for'?e(b.from):'0',limit=e(b.expression),step=b.type==='for'?e(b.step):'1';add(d,py?'for '+v+' in range('+from+', '+limit+', '+step+'):':(por?'para (inteiro ':'for (let ')+v+' = '+from+'; '+v+' < '+limit+'; '+v+(por?' = '+v+' + ':' += ')+step+') {');visit(b.body,d+1);if(!py)add(d,'}');}
  else if(b.type==='switch'){add(d,py?'match '+e(b.expression)+':':(por?'escolha':'switch')+' ('+e(b.expression)+') {');for(const c of b.cases){add(d+1,(por?'caso ':'case ')+e(c.value)+':');visit(c.body,d+2);if(!py)add(d+2,por?'pare':'break;');}add(d+1,py?'case _:':por?'caso contrario:':'default:');visit(b.otherwise,d+2);if(!py){add(d+2,por?'pare':'break;');add(d,'}');}}
 }}
 if(por)add(0,'programa {');else if(py&&JSON.stringify(p.blocks).includes('"type":"math"'))add(0,'import math');
 if(por&&JSON.stringify(p.blocks).includes('"type":"math"'))add(1,'inclua biblioteca Matematica --> mat');
 const depth=por?1:0;
 for(const b of funcs.values()){const params=b.parameters.trim()?b.parameters.split(',').map(v=>v.trim().split(':')):[],a=params.map(([n,t='number'])=>por?(typesPor[t]||'real')+' '+n:ts?n+': '+(typesTs[t]||'number'):py?n+': '+(typesPy[t]||'float'):n).join(', ');locations[b.id]=lines.length+1;add(depth,por?'funcao '+typesPor[b.returnType]+' '+b.functionName+'('+a+') {':py?'def '+b.functionName+'('+a+') -> '+typesPy[b.returnType]+':':'function '+b.functionName+'('+a+')'+(ts?': '+typesTs[b.returnType]:'')+' {');declarations(b.body,depth+1,params.map(x=>x[0]));if(b.body.length)visit(b.body,depth+1);locations[b.id+'-return']=lines.length+1;add(depth+1,(por?'retorne ':'return ')+e(b.expression)+end);if(!py)add(depth,'}');add(depth,'');}
 const main=p.blocks.filter(b=>b.type!=='function');if(por)add(1,'funcao inicio() {');declarations(main,por?2:0);visit(main,por?2:0);if(por){add(1,'}');add(0,'}');}
 return {code:lines.join('\n')+(lines.length?'\n':''),locations};
}
const api={compile,fromBlocks,storedSource,signature,ext};if(typeof module==='object'&&module.exports)module.exports=api;else root.JubartLearningSource=api;
})(globalThis);
