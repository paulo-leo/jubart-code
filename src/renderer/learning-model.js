'use strict';
(function(root){
const TYPES=Object.freeze({input:{label:'Entrada',color:'input'},assign:{label:'Variável',color:'variable'},print:{label:'Saída',color:'output'},ifThen:{label:'Se (if)',color:'decision'},if:{label:'Se / senão (if/else)',color:'decision'},switch:{label:'Escolha (switch)',color:'switch'},for:{label:'Para (for)',color:'for'},while:{label:'Enquanto (while)',color:'while'},repeat:{label:'Repetição',color:'loop'},comment:{label:'Comentário',color:'comment'},function:{label:'Função',color:'function'},call:{label:'Chamar função',color:'call'},math:{label:'Matemática',color:'math'}});
const LANGS=['javascript','typescript','python','portugol'],reserved=new Set(('true false True False null None let const var function class return if else elif for while in range print console break continue import from def and or not new this global nonlocal async await yield pass export default switch case delete try catch finally').split(' '));
const validVar=s=>typeof s==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(s)&&!reserved.has(s);
function uid(){return globalThis.crypto?.randomUUID?.()||'block-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);}
function block(type){if(!TYPES[type])throw Error('Tipo de bloco desconhecido.');return {id:uid(),type,name:TYPES[type].label,comment:'',variable:'valor',expression:['if','ifThen','while'].includes(type)?'valor > 0':type==='switch'?'valor':type==='for'?'5':type==='repeat'?'3':type==='print'?'valor':'0',body:[],otherwise:[],...(type==='for'?{variable:'i',from:'0',step:'1'}:type==='switch'?{cases:[{value:'1',body:[]},{value:'2',body:[]}]}:type==='input'?{prompt:'Informe um valor:',inputType:'number'}:type==='function'?{functionName:'somar',parameters:'a:number, b:number',returnType:'number',expression:'a + b'}:type==='call'?{functionName:'somar',arguments:'1, 2',variable:'resultado'}:type==='math'?{operation:'sqrt',arguments:'9',variable:'resultado'}:{})};}
const childLists=b=>[b.body||[],b.otherwise||[],...(b.cases||[]).map(c=>c.body)];
function str(value,max){if(typeof value!=='string'||value.length>max||value.includes('\0'))throw Error('Texto de aprendizado inválido.');return value;}
function blockSignature(blocks){const source=JSON.stringify(blocks);let h=2166136261;for(let i=0;i<source.length;i++){h^=source.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16)+':'+source.length;}
function normalize(raw){
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.blocks))throw Error('Projeto de aprendizado inválido.');
 const name=str(raw.name,100).trim();if(!name)throw Error('Informe o nome do projeto.');
 let count=0;const seen=new Set();
 function list(rows,depth=0){if(!Array.isArray(rows)||depth>8)throw Error('Estrutura de blocos inválida ou profunda demais.');return rows.map(r=>{if(++count>140||!r||!Object.hasOwn(TYPES,r.type)||typeof r.id!=='string'||!/^[\w-]{1,100}$/.test(r.id)||seen.has(r.id)||['start','end'].includes(r.id)||(r.id.endsWith('-join')||r.id.endsWith('-return')||/-branch-\d+$/.test(r.id)))throw Error('Limite de blocos ou identificador inválido.');seen.add(r.id);const b={id:r.id,type:r.type,name:str(r.name??TYPES[r.type].label,80),comment:str(r.comment??'',400),variable:str(r.variable??'valor',40),expression:str(r.expression??'0',500),body:[],otherwise:[]};if(r.type==='input'){b.prompt=str(r.prompt??'Informe um valor:',160);if(!['text','number','boolean'].includes(r.inputType??'number'))throw Error('Tipo de entrada inválido.');b.inputType=r.inputType??'number';}if(r.type==='function'){if(depth)throw Error('Declare funções no nível principal.');b.functionName=str(r.functionName??'somar',40);b.parameters=str(r.parameters??'',300);b.returnType=r.returnType??'number';if(!['number','text','boolean'].includes(b.returnType))throw Error('Tipo de retorno inválido.');}if(r.type==='call'){b.functionName=str(r.functionName??'somar',40);b.arguments=str(r.arguments??'',500);}if(r.type==='math'){b.operation=str(r.operation??'sqrt',30);b.arguments=str(r.arguments??'',500);}if(r.type==='for'){b.from=str(r.from??'0',500);b.step=str(r.step??'1',500);}if(r.type==='switch'){if(!Array.isArray(r.cases)||r.cases.length<1||r.cases.length>6)throw Error('Adicione de 1 a 6 casos.');b.cases=r.cases.map(c=>({value:str(c.value,250),body:list(c.body||[],depth+1)}));}if(['if','ifThen','repeat','for','while','function'].includes(r.type))b.body=list(r.body||[],depth+1);if(['if','switch'].includes(r.type))b.otherwise=list(r.otherwise||[],depth+1);return b;});}
 const blocks=list(raw.blocks),breakpoints=Array.isArray(raw.breakpoints)?[...new Set(raw.breakpoints.filter(id=>typeof id==='string'&&seen.has(id)))].slice(0,140):[],language=LANGS.includes(raw.language)?raw.language:'javascript';
 const value={name,description:str(raw.description??'',1000),language,blocks,breakpoints},source=raw.source;
 if(source&&typeof source.text==='string'&&source.text.length<=65536&&!source.text.includes('\0')&&source.language===language&&source.signature===blockSignature(blocks)&&source.locations&&typeof source.locations==='object'){
  const locations=Object.create(null),max=source.text.split(/\r?\n/).length;for(const [key,line] of Object.entries(source.locations)){if((seen.has(key)||key.endsWith('-return')&&seen.has(key.slice(0,-7)))&&Number.isInteger(line)&&line>=1&&line<=max)locations[key]=line;}
  value.source={text:source.text,language,signature:source.signature,locations};
 }return value;
}
function parse(source){
 const re=/\s*(?:(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|("(?:[^"\\]|\\.)*")|([A-Za-z][A-Za-z0-9_]*)|(===|!==|==|!=|<=|>=|&&|\|\||[+\-*/%<>()!]))/gy,t=[];let i=0;
 while(i<source.length){if(!source.slice(i).trim())break;re.lastIndex=i;const m=re.exec(source);if(!m)throw Error('Expressão inválida perto de: '+source.slice(i,i+20));i=re.lastIndex;if(t.length>180)throw Error('Expressão longa demais.');if(m[1]){const n=Number(m[1]);if(!Number.isFinite(n))throw Error('Número inválido.');t.push({type:'literal',value:n});}else if(m[2]){t.push({type:'literal',value:JSON.parse(m[2])});}else if(m[3]){if(['true','false','True','False'].includes(m[3]))t.push({type:'literal',value:/^true$/i.test(m[3])});else if(['and','or','not'].includes(m[3]))t.push({type:'op',value:({and:'&&',or:'||',not:'!'})[m[3]]});else{if(!validVar(m[3]))throw Error('Variável inválida: '+m[3]);t.push({type:'var',value:m[3]});}}else t.push({type:'op',value:({'===':'==','!==':'!='})[m[4]]||m[4]});}
 let k=0;const priority={'||':1,'&&':2,'==':3,'!=':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6};
 function expr(min=0,depth=0){if(depth>50)throw Error('Expressão complexa demais.');const a=t[k++];if(!a)throw Error('Expressão incompleta.');let n;if(a.type==='literal'||a.type==='var')n=a;else if(['-','+','!'].includes(a.value))n={type:'unary',op:a.value,right:expr(7,depth+1)};else if(a.value==='('){n=expr(0,depth+1);if(t[k++]?.value!==')')throw Error('Parêntese não fechado.');}else throw Error('Operando inválido.');
 while(t[k]?.type==='op'&&priority[t[k].value]>=min){const op=t[k++].value;n={type:'binary',op,left:n,right:expr(priority[op]+1,depth+1)};}return n;}
 const result=expr();if(k!==t.length)throw Error('Expressão não reconhecida.');return result;
}
function evaluate(n,vars){
 if(n.type==='literal')return n.value;if(n.type==='var'){if(!Object.hasOwn(vars,n.value))throw Error('Variável ainda não definida: '+n.value);return vars[n.value];}
 if(n.type==='unary'){const a=evaluate(n.right,vars);if(n.op==='!')return !a;if(typeof a!=='number')throw Error('Operação requer número.');return n.op==='-'?-a:a;}
 const a=evaluate(n.left,vars);if(n.op==='&&'||n.op==='||'){if(typeof a!=='boolean')throw Error('Operador lógico requer valores booleanos.');if(n.op==='&&'&&!a||n.op==='||'&&a)return a;const right=evaluate(n.right,vars);if(typeof right!=='boolean')throw Error('Operador lógico requer valores booleanos.');return right;}const b=evaluate(n.right,vars);
 if(n.op==='==')return a===b;if(n.op==='!=')return a!==b;if(['<','>','<=','>='].includes(n.op)){if(typeof a!==typeof b)throw Error('Compare valores do mesmo tipo.');return n.op==='<'?a<b:n.op==='>'?a>b:n.op==='<='?a<=b:a>=b;}
 if(n.op==='+'&&typeof a==='string'&&typeof b==='string'){if(a.length+b.length>4000)throw Error('Texto longo demais.');return a+b;}
 if(typeof a!=='number'||typeof b!=='number')throw Error('A operação requer dois números.');if(['/','%'].includes(n.op)&&b===0)throw Error('Divisão por zero.');
 const out=n.op==='+'?a+b:n.op==='-'?a-b:n.op==='*'?a*b:n.op==='/'?a/b:a%b;if(!Number.isFinite(out))throw Error('Resultado numérico inválido.');return out;
}
function expressionCode(n,lang){
 const py=lang==='python';if(n.type==='literal')return typeof n.value==='boolean'?(py?(n.value?'True':'False'):String(n.value)):JSON.stringify(n.value);
 if(n.type==='var')return n.value;if(n.type==='unary')return '('+(n.op==='!'&&py?'not ':n.op)+expressionCode(n.right,lang)+')';
 const op=py?({'&&':'and','||':'or'})[n.op]||n.op:({'==':'===','!=':'!=='})[n.op]||n.op;
 return '('+expressionCode(n.left,lang)+' '+op+' '+expressionCode(n.right,lang)+')';
}
const portugolReserved=new Set('programa funcao inicio inteiro real cadeia caracter logico vazio const se senao para enquanto faca escolha caso contrario pare retorne inclua biblioteca verdadeiro falso e ou nao leia escreva'.split(' '));
function portugolExpression(text){return String(text).replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[A-Za-z_][A-Za-z0-9_]*/g,token=>{const terms={verdadeiro:'true',falso:'false',e:'&&',ou:'||',nao:'!'};return Object.hasOwn(terms,token)?terms[token]:token;});}
function parseForLanguage(text,lang){return parse(lang==='portugol'?portugolExpression(text):text);}
// All functions use the same restricted expression parser as ordinary blocks.
const MATH=Object.freeze({sqrt:{label:'Raiz quadrada',arity:1,fn:Math.sqrt,py:'math.sqrt',por:'mat.raiz'},pow:{label:'Potência',arity:2,fn:Math.pow,py:'math.pow',por:'mat.potencia'},abs:{label:'Valor absoluto',arity:1,fn:Math.abs,py:'abs',por:'mat.valor_absoluto'},min:{label:'Mínimo',arity:2,fn:Math.min,py:'min',por:'mat.menor_numero'},max:{label:'Máximo',arity:2,fn:Math.max,py:'max',por:'mat.maior_numero'}});
function argumentNodes(source,lang){
 if(!source.trim())return [];const parts=[];let start=0,depth=0,quoted=false,escape=false;
 for(let i=0;i<source.length;i++){const c=source[i];if(quoted){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quoted=false;continue;}if(c==='"')quoted=true;else if(c==='(')depth++;else if(c===')')depth--;else if(c===','&&depth===0){parts.push(source.slice(start,i));start=i+1;}}
 parts.push(source.slice(start));if(parts.length>8)throw Error('Use até oito argumentos.');return parts.map(part=>parseForLanguage(part,lang));
}
function parameters(source){const rows=source.trim()?source.split(',').map(part=>{const [name,type='number',...extra]=part.trim().split(':').map(x=>x.trim());if(extra.length||!validVar(name)||portugolReserved.has(name)||!['number','text','boolean'].includes(type))throw Error('Parâmetro inválido. Use nome:number, nome:text ou nome:boolean.');return {name,type};}):[];if(rows.length>8||new Set(rows.map(x=>x.name)).size!==rows.length)throw Error('Use até oito parâmetros distintos.');return rows;}
function registry(p){const map=new Map();for(const b of p.blocks.filter(b=>b.type==='function')){if(!validVar(b.functionName)||portugolReserved.has(b.functionName)||['Math','math','abs','min','max','input','float','str','process','require','mat','Error','Number'].includes(b.functionName)||map.has(b.functionName))throw Error('Nome de função inválido ou repetido: '+b.functionName);map.set(b.functionName,{block:b,params:parameters(b.parameters)});}return map;}
function getCall(b,functions,lang){const args=argumentNodes(b.arguments,lang),fn=b.type==='call'?functions.get(b.functionName):Object.hasOwn(MATH,b.operation)?MATH[b.operation]:null;if(!fn)throw Error('Função não encontrada: '+(b.functionName||b.operation));if(args.length!==(b.type==='call'?fn.params.length:fn.arity))throw Error('Quantidade de argumentos incorreta.');if(!validVar(b.variable)||portugolReserved.has(b.variable))throw Error('Variável de resultado inválida.');return {args,fn};}
function switchCases(b,lang){const seen=new Set();return b.cases.map(c=>{const ast=parseForLanguage(c.value,lang);if(ast.type!=='literal'&&!(ast.type==='unary'&&['-','+'].includes(ast.op)&&ast.right.type==='literal'&&typeof ast.right.value==='number'))throw Error('Use um número ou texto literal em cada caso.');const value=evaluate(ast,{});if(typeof value!=='number'&&typeof value!=='string')throw Error('Use um número ou texto literal em cada caso.');if(seen.has(value))throw Error('Casos repetidos na escolha.');seen.add(value);return {...c,value,ast};});}
function modularCode(p,lang){
 const funcs=registry(p),py=lang==='python',ts=lang==='typescript',por=lang==='portugol',lines=[],refs={},locations=Object.create(null),comment=py?'#':'//';let counter=0,hasInput=false,hasMath=false;
 function scan(rows){for(const b of rows){hasInput ||= b.type==='input';hasMath ||= b.type==='math';childLists(b).forEach(scan);}}scan(p.blocks);
 const asyncJS=hasInput&&!py&&!por,add=(d,text)=>lines.push('    '.repeat(d)+text),main=p.blocks.filter(b=>b.type!=='function'),porType={number:'real',text:'cadeia',boolean:'logico'},tsType={number:'number',text:'string',boolean:'boolean'};
 function exp(n){if(!por)return expressionCode(n,lang);if(n.type==='literal')return typeof n.value==='boolean'?(n.value?'verdadeiro':'falso'):JSON.stringify(n.value);if(n.type==='var')return n.value;if(n.type==='unary')return '('+(n.op==='!'?'nao ':n.op)+exp(n.right)+')';return n.op==='/'?'((1.0 * '+exp(n.left)+') / '+exp(n.right)+')':'('+exp(n.left)+' '+(({'&&':'e','||':'ou'})[n.op]||n.op)+' '+exp(n.right)+')';}
 const expr=b=>exp(parseForLanguage(b.expression,p.language));
 function varsFor(rows,params){const vars=new Map(params.map(q=>[q.name,porType[q.type]])),paramNames=new Set(vars.keys()),assigns=[];if(params.some(q=>funcs.has(q.name)))throw Error('Um parâmetro não pode ter o nome de uma função.');
  function walk(rows){for(const b of rows){if(['assign','input','call','math','for'].includes(b.type)){if(!validVar(b.variable)||portugolReserved.has(b.variable)||funcs.has(b.variable))throw Error('Nome de variável inválido ou reservado: '+b.variable);let type=b.type==='input'?porType[b.inputType]:b.type==='call'?porType[getCall(b,funcs,p.language).fn.block.returnType]:b.type==='math'?'real':b.type==='for'?'inteiro':null; if(b.type==='math')getCall(b,funcs,p.language);if(b.type==='assign')assigns.push(b);if(!vars.has(b.variable)||type)vars.set(b.variable,type||vars.get(b.variable));}childLists(b).forEach(walk);}}walk(rows);
  function infer(n){if(n.type==='literal')return typeof n.value==='string'?'cadeia':typeof n.value==='boolean'?'logico':Number.isInteger(n.value)?'inteiro':'real';if(n.type==='var')return vars.get(n.value);if(n.type==='unary')return n.op==='!'?'logico':infer(n.right);if(['==','!=','<','>','<=','>=','&&','||'].includes(n.op))return 'logico';const a=infer(n.left),b=infer(n.right);if(!a||!b)return null;if(n.op==='+'&&a==='cadeia'&&b==='cadeia')return 'cadeia';return a==='inteiro'&&b==='inteiro'&&n.op!=='/'?'inteiro':'real';}
  for(let i=0;i<=assigns.length;i++)for(const b of assigns){const t=infer(parseForLanguage(b.expression,p.language));if(t&&(!vars.get(b.variable)||vars.get(b.variable)==='inteiro'&&t==='real'))vars.set(b.variable,t);}
  return {vars,paramNames,infer};
 }
 function emitScope(rows,d,params=[],ret=null){const scope=varsFor(rows,params);for(const [name,type] of scope.vars){if(scope.paramNames.has(name))continue;if(por){if(!type)throw Error('Tipo não identificado: '+name);add(d,type+' '+name);}else if(!py)add(d,'let '+name+(ts?': '+(type==='cadeia'?'string':type==='logico'?'boolean':type?'number':'number | string | boolean'):'')+';');}
  function visit(rows,depth){if(py&&(!rows.length||rows.every(b=>b.type==='comment'))&&(ret===null||depth!==d))add(depth,'pass');for(const b of rows){const start=lines.length;b.comment.split(/\r?\n/).filter(Boolean).forEach(c=>add(depth,comment+' '+c));locations[b.id]=lines.length+1;const end=py||por?'':';';
   if(b.type==='comment')add(depth,comment+' '+b.name.replace(/\r?\n/g,' '));
   else if(b.type==='input'){if(por){add(depth,'escreva('+JSON.stringify(b.prompt+' ')+')');locations[b.id]=lines.length+1;add(depth,'leia('+b.variable+')');}else add(depth,b.variable+' = '+(asyncJS?'await ':'')+'_jubart_read('+JSON.stringify(b.prompt)+', '+JSON.stringify(b.inputType)+')'+(ts?' as '+tsType[b.inputType]:'')+end);}
   else if(b.type==='call'||b.type==='math'){const {args,fn}=getCall(b,funcs,p.language),a=args.map(exp);if(por&&b.type==='math'&&b.operation==='sqrt')a.push('2.0');const name=b.type==='call'?(asyncJS?'await ':'')+b.functionName:por?fn.por:py?fn.py:'Math.'+b.operation;add(depth,b.variable+' = '+name+'('+a.join(', ')+')'+end);}
   else if(b.type==='assign')add(depth,b.variable+' = '+expr(b)+end);
   else if(b.type==='print')add(depth,por?'escreva('+expr(b)+', "\\n")':(py?'print(':'console.log(')+expr(b)+')'+end);
   else if(b.type==='if'||b.type==='ifThen'){add(depth,py?'if '+expr(b)+':':(por?'se':'if')+' ('+expr(b)+') {');visit(b.body,depth+1);if(b.otherwise.length){add(depth,py?'else:':por?'} senao {':'} else {');visit(b.otherwise,depth+1);}if(!py)add(depth,'}');}
   else if(b.type==='while'){add(depth,py?'while '+expr(b)+':':(por?'enquanto':'while')+' ('+expr(b)+') {');visit(b.body,depth+1);if(!py)add(depth,'}');}
   else if(b.type==='for'){
    const k=++counter,i='_jubart_i'+k,limit='_jubart_n'+k,step='_jubart_s'+k,start='_jubart_a'+k,a=exp(parseForLanguage(b.from,p.language)),n=expr(b),inc=exp(parseForLanguage(b.step,p.language));
    if(py){add(depth,start+' = '+a);add(depth,limit+' = '+n);add(depth,step+' = '+inc);add(depth,'if not all(type(v) in (int, float) and int(v) == v for v in ('+start+', '+limit+', '+step+')) or '+step+' <= 0: raise ValueError("Positive integer step and integer bounds required")');locations[b.id]=lines.length+1;add(depth,'for '+i+' in range(int('+start+'), int('+limit+'), int('+step+')):');add(depth+1,b.variable+' = '+i);}
    else if(por){for(const source of [b.from,b.expression,b.step])if(scope.infer(parseForLanguage(source,p.language))!=='inteiro')throw Error('O laço for em Portugol exige limites e passo inteiros.');add(depth,'inteiro '+start+' = '+a);add(depth,'inteiro '+limit+' = '+n);add(depth,'inteiro '+step+' = '+inc);locations[b.id]=lines.length+1;add(depth,'para (inteiro '+i+' = '+start+'; '+step+' > 0 e '+i+' < '+limit+'; '+i+' = '+i+' + '+step+') {');add(depth+1,b.variable+' = '+i);}
    else {add(depth,'const '+start+' = '+a+', '+limit+' = '+n+', '+step+' = '+inc+';');add(depth,'if (!['+start+', '+limit+', '+step+'].every(Number.isSafeInteger) || '+step+' <= 0) throw new Error("Positive integer step and integer bounds required");');locations[b.id]=lines.length+1;add(depth,'for (let '+i+' = '+start+'; '+i+' < '+limit+'; '+i+' += '+step+') {');add(depth+1,b.variable+' = '+i+';');}
    visit(b.body,depth+1);if(!py)add(depth,'}');
   }
   else if(b.type==='switch'){
    const cases=switchCases(b,p.language),e=expr(b),k=++counter,temp='_jubart_choice'+k;
    if(py){add(depth,temp+' = '+e);add(depth,'if type('+temp+') not in (int, float, str): raise ValueError("Number or text required")');add(depth,'match '+temp+':');for(const c of cases){add(depth+1,'case '+exp({type:'literal',value:c.value})+':');visit(c.body,depth+2);}add(depth+1,'case _:');visit(b.otherwise,depth+2);}
    else if(por){const type=scope.infer(parseForLanguage(b.expression,p.language));if(!['inteiro','real','cadeia'].includes(type))throw Error('Escolha em Portugol exige um valor numérico ou texto.');if(cases.some(c=>typeof c.value!==(type==='cadeia'?'string':'number')))throw Error('Escolha em Portugol exige casos do mesmo tipo.');add(depth,type+' '+temp+' = '+e);if(type==='inteiro'&&cases.every(c=>Number.isInteger(c.value))){locations[b.id]=lines.length+1;add(depth,'escolha ('+temp+') {');for(const c of cases){add(depth+1,'caso '+String(c.value)+':');visit(c.body,depth+2);add(depth+2,'pare');}add(depth+1,'caso contrario:');visit(b.otherwise,depth+2);add(depth+2,'pare');add(depth,'}');}else{for(const [j,c] of cases.entries()){add(depth,(j?'} senao se':'se')+' ('+temp+' == '+exp({type:'literal',value:c.value})+') {');visit(c.body,depth+1);}add(depth,'} senao {');visit(b.otherwise,depth+1);add(depth,'}');}}
    else {add(depth,'const '+temp+' = '+e+';');add(depth,'if (!["number", "string"].includes(typeof '+temp+')) throw new Error("Number or text required");');add(depth,'switch ('+temp+') {');for(const c of cases){add(depth+1,'case '+exp({type:'literal',value:c.value})+':');visit(c.body,depth+2);add(depth+2,'break;');}add(depth+1,'default:');visit(b.otherwise,depth+2);add(depth+2,'break;');add(depth,'}');}
   }
   else if(b.type==='repeat'){const i='_jubart_i'+(++counter),n='_jubart_n'+counter,e=expr(b);if(por){if(scope.infer(parseForLanguage(b.expression,p.language))!=='inteiro')throw Error('A repetição em Portugol exige uma contagem inteira.');add(depth,'inteiro '+n+' = '+e);add(depth,'para (inteiro '+i+' = 0; '+i+' < '+n+'; '+i+'++) {');}else add(depth,py?'for '+i+' in range(int('+e+')):':'for (let '+i+' = 0, '+n+' = '+e+'; '+i+' < '+n+'; '+i+'++) {');visit(b.body,depth+1);if(!py)add(depth,'}');}
   refs[b.id]=lines.slice(start).join('\n');}}
  visit(rows,d);if(ret){locations[ret.id+'-return']=lines.length+1;add(d,(por?'retorne ':'return ')+expr(ret)+(py||por?'':';'));}}
 if(por){add(0,'programa {');if(hasMath)add(1,'inclua biblioteca Matematica --> mat');}
 else if(hasInput)lines.push(...inputCodePreamble(lang));else if(py&&hasMath)add(0,'import math');
 const d=por?1:asyncJS?2:0;
 for(const {block:b,params} of funcs.values()){const start=lines.length;locations[b.id]=start+1;const args=params.map(q=>por?porType[q.type]+' '+q.name:ts?q.name+': '+tsType[q.type]:q.name).join(', ');add(d,por?'funcao '+porType[b.returnType]+' '+b.functionName+'('+args+') {':py?'def '+b.functionName+'('+args+'):':(asyncJS?'async ':'')+'function '+b.functionName+'('+args+')'+(ts?': '+(asyncJS?'Promise<'+tsType[b.returnType]+'>':tsType[b.returnType]):'')+' {');emitScope(b.body,d+1,params,b);if(!py)add(d,'}');refs[b.id]=lines.slice(start).join('\n');add(d,'');}
 if(por){add(1,'funcao inicio() {');emitScope(main,2);add(1,'}');add(0,'}');}else{emitScope(main,d);if(hasInput)lines.push(...inputCodePostamble(lang));}
 return {code:lines.join('\n')+'\n',refs,locations};
}
function generatePortugol(p){
 const types=new Map(),assignments=[],ast=new Map(),lines=[],refs={},locations=Object.create(null);let counter=0;
 const numeric=t=>t==='inteiro'||t==='real',merge=(a,b)=>!a?b:!b?a:a===b?a:numeric(a)&&numeric(b)?'real':null;
 function inspect(rows){for(const b of rows){if(!['comment','input'].includes(b.type))ast.set(b.id,parseForLanguage(b.expression,p.language));if(b.type==='assign'||b.type==='input'){if(!validVar(b.variable)||portugolReserved.has(b.variable))throw Error('Nome de variável inválido para Portugol: '+b.variable);if(!types.has(b.variable))types.set(b.variable,null);if(b.type==='assign')assignments.push(b);else{const t={text:'cadeia',number:'real',boolean:'logico'}[b.inputType],next=merge(types.get(b.variable),t);if(!next)throw Error('Portugol exige um tipo fixo para a variável '+b.variable+'.');types.set(b.variable,next);}}inspect(b.body);inspect(b.otherwise);}}inspect(p.blocks);
 function infer(n){
  if(n.type==='literal')return typeof n.value==='string'?'cadeia':typeof n.value==='boolean'?'logico':Number.isInteger(n.value)&&Math.abs(n.value)<=2147483647?'inteiro':'real';
  if(n.type==='var'){if(!types.has(n.value))throw Error('Variável ainda não definida: '+n.value);return types.get(n.value);}
  const right=infer(n.right);if(n.type==='unary')return n.op==='!'?'logico':right;
  const left=infer(n.left);if(['==','!=','<','>','<=','>=','&&','||'].includes(n.op))return 'logico';
  if(n.op==='/'&&numeric(left)&&numeric(right))return 'real';
  if(n.op==='+'&&left==='cadeia'&&right==='cadeia')return 'cadeia';
  return numeric(left)&&numeric(right)?merge(left,right):null;
 }
 for(let i=0;i<=assignments.length;i++)for(const b of assignments){const t=infer(ast.get(b.id));if(t){const current=types.get(b.variable),next=merge(current,t);if(!next)throw Error('Portugol exige um tipo fixo para a variável '+b.variable+'.');types.set(b.variable,next);}}
 for(const [name,type] of types)if(!type)throw Error('Não foi possível inferir o tipo Portugol de '+name+'.');
 function expr(n){
  if(n.type==='literal'){if(typeof n.value==='boolean')return n.value?'verdadeiro':'falso';return JSON.stringify(n.value);}
  if(n.type==='var')return n.value;
  if(n.type==='unary')return '('+(n.op==='!'?'nao ':n.op)+expr(n.right)+')';
  const op=({'&&':'e','||':'ou'})[n.op]||n.op;
  // Real division matches the didactic interpreter even for integer operands.
  return n.op==='/'?'((1.0 * '+expr(n.left)+') / '+expr(n.right)+')':'('+expr(n.left)+' '+op+' '+expr(n.right)+')';
 }
 const add=(d,line)=>lines.push('    '.repeat(d)+line);
 add(0,'programa {');add(1,'funcao inicio() {');add(2,'// '+p.name.replace(/\r?\n/g,' '));
 for(const [name,type] of types)add(2,type+' '+name);
 function visit(rows,d){for(const b of rows){const start=lines.length;
  b.comment.split(/\r?\n/).filter(Boolean).forEach(c=>add(d,'// '+c));
  locations[b.id]=lines.length+1;
  if(b.type==='comment')add(d,'// '+b.name.replace(/\r?\n/g,' '));
  else if(b.type==='input'){add(d,'escreva('+JSON.stringify(b.prompt+' ')+')');locations[b.id]=lines.length+1;add(d,'leia('+b.variable+')');}
  else{const n=ast.get(b.id),e=expr(n);
   if(b.type==='assign')add(d,b.variable+' = '+e);
   else if(b.type==='print')add(d,'escreva('+e+', "\\n")');
   else if(b.type==='if'){add(d,'se ('+e+') {');visit(b.body,d+1);if(b.otherwise.length){add(d,'} senao {');visit(b.otherwise,d+1);}add(d,'}');}
   else{const number=++counter,index='_jubart_i'+number,limit='_jubart_n'+number;if(infer(n)!=='inteiro')throw Error('A repetição em Portugol exige uma contagem inteira.');add(d,'inteiro '+limit+' = '+e);locations[b.id]=lines.length+1;add(d,'para (inteiro '+index+' = 0; '+index+' < '+limit+'; '+index+'++) {');visit(b.body,d+1);add(d,'}');}
  }
  refs[b.id]=lines.slice(start).join('\n');
 }}
 visit(p.blocks,2);add(1,'}');add(0,'}');return {code:lines.join('\n')+'\n',refs,locations};
}

function inputCodePreamble(lang){
 if(lang==='python')return [
 'import math',
 'def _jubart_read(prompt, kind):',
 '    raw = input(prompt + " ")',
 '    if kind == "text":',
 '        return raw',
 '    if kind == "number":',
 '        number = float(raw.replace(",", "."))',
 '        if not math.isfinite(number):',
 '            raise ValueError("Invalid number")',
 '        return number',
 '    value = raw.strip().lower()',
 '    if value in ("true", "verdadeiro", "1"):',
 '        return True',
 '    if value in ("false", "falso", "0"):',
 '        return False',
 '    raise ValueError("Invalid boolean")'
 ];
 const ts=lang==='typescript';
 return [
 'const _jubart_rl = require("node:readline").createInterface({input: process.stdin, terminal: false});',
 'const _jubart_lines = _jubart_rl[Symbol.asyncIterator]();',
 'async function _jubart_read(prompt'+(ts?': string':'')+', kind'+(ts?': string':'')+') {',
 '    process.stdout.write(prompt + " ");',
 '    const item = await _jubart_lines.next();',
 '    if (item.done) throw new Error("Input ended");',
 '    const raw = item.value;',
 '    if (kind === "text") return raw;',
 '    if (kind === "number") {',
 '        const number = Number(raw.replace(",", "."));',
 '        if (!raw.trim() || !Number.isFinite(number)) throw new Error("Invalid number");',
 '        return number;',
 '    }',
 '    const value = raw.trim().toLowerCase();',
 '    if (["true", "verdadeiro", "1"].includes(value)) return true;',
 '    if (["false", "falso", "0"].includes(value)) return false;',
 '    throw new Error("Invalid boolean");',
 '}',
 'async function _jubart_main() {',
 '    try {'
 ];
}
function inputCodePostamble(lang){return lang==='python'?[]:['    } finally {','        _jubart_rl.close();','    }','}','_jubart_main().catch(error => { console.error(error.message); process.exitCode = 1; });'];}

function generate(raw,lang=raw.language){
 const normalized=normalize(raw),modular=rows=>rows.some(b=>['function','call','math','ifThen','switch','for','while'].includes(b.type)||childLists(b).some(modular));if(modular(normalized.blocks))return modularCode(normalized,lang);
 if(lang==='portugol')return generatePortugol(normalized);
 const p=normalize(raw),py=lang==='python',lines=[],refs={},locations=Object.create(null),vars=new Set();let counter=0,hasInput=false;function inspect(rows){for(const b of rows){if(b.type==='input')hasInput=true;if(b.type==='assign'||b.type==='input'){if(!validVar(b.variable))throw Error('Nome de variável inválido: '+b.variable);vars.add(b.variable);}inspect(b.body);inspect(b.otherwise);}}inspect(p.blocks);
 const add=(depth,line)=>lines.push('    '.repeat(depth)+line),comment=py?'#':'//';
 if(hasInput)lines.push(...inputCodePreamble(lang));const depth=hasInput&&!py?2:0;add(depth,comment+' '+p.name.replace(/\r?\n/g,' '));if(!py&&vars.size)add(depth,'let '+[...vars].map(v=>lang==='typescript'?v+': number | string | boolean':v).join(', ')+';');
 function visit(rows,d){if(!rows.length&&py)add(d,'pass');for(const b of rows){const start=lines.length;b.comment.split(/\r?\n/).filter(Boolean).forEach(c=>add(d,comment+' '+c));locations[b.id]=lines.length+1;if(b.type==='comment'){add(d,comment+' '+b.name.replace(/\r?\n/g,' '));refs[b.id]=lines.slice(start).join('\n');continue;}if(b.type==='input'){add(d,b.variable+' = '+(py?'':'await ')+'_jubart_read('+JSON.stringify(b.prompt)+', '+JSON.stringify(b.inputType)+')'+(py?'':';'));refs[b.id]=lines.slice(start).join('\n');continue;}
 const exp=expressionCode(parseForLanguage(b.expression,p.language),lang);if(b.type==='assign')add(d,b.variable+' = '+exp+(py?'':';'));else if(b.type==='print')add(d,(py?'print(':'console.log(')+exp+ (py?')':');'));else if(b.type==='if'){add(d,py?'if '+exp+':':'if ('+exp+') {');visit(b.body,d+1);if(b.otherwise.length){add(d,py?'else:':'} else {');visit(b.otherwise,d+1);}if(!py)add(d,'}');}else{const i='_jubart_i'+(++counter);add(d,py?'for '+i+' in range(int('+exp+')):':'for (let '+i+' = 0, _jubart_n'+counter+' = '+exp+'; '+i+' < _jubart_n'+counter+'; '+i+'++) {');visit(b.body,d+1);if(!py)add(d,'}');}refs[b.id]=lines.slice(start).join('\n');}}
 visit(p.blocks,depth);if(hasInput)lines.push(...inputCodePostamble(lang));return {code:lines.join('\n')+'\n',refs,locations};
}
function parseInput(value,type){
 const raw=String(value??'');if(raw.length>500||raw.includes('\0'))throw Error('Entrada muito longa.');
 if(type==='text')return raw;
 if(type==='number'){if(!raw.trim()||!Number.isFinite(Number(raw.replace(',','.'))))throw Error('Informe um número válido.');return Number(raw.replace(',','.'));}
 const normalized=raw.trim().toLowerCase();if(['true','verdadeiro','1'].includes(normalized))return true;if(['false','falso','0'].includes(normalized))return false;throw Error('Escolha verdadeiro ou falso.');
}
function trace(raw,max=600,inputs=[]){
 const p=normalize(raw),vars=Object.create(null),output=[],events=[],waiting=Symbol('input');let last='start',inputIndex=0,awaitingInput=null,currentVars=vars,currentScope='principal';
 const push=(id,phase,detail='',extra={})=>{if(events.length>=max)throw Error('Limite didático de '+max+' passos atingido.');events.push({id,phase,detail,variables:{...currentVars},scope:currentScope,output:output.slice(),...extra});};
 try{const funcs=registry(p);push('start','start');
  function visit(rows,vars=Object.create(null),scope='principal',stack=[]){for(const b of rows){if(b.type==='function')continue;last=b.id;currentVars=vars;currentScope=scope;const val=()=>evaluate(parseForLanguage(b.expression,p.language),vars);
   if(b.type==='input'){
    if(!validVar(b.variable))throw Error('Nome de variável inválido.');
    const info={prompt:b.prompt,inputType:b.inputType,variable:b.variable,inputIndex};
    if(inputIndex>=inputs.length){awaitingInput=info;push(b.id,'input-wait',b.prompt,info);throw waiting;}
    vars[b.variable]=parseInput(inputs[inputIndex++],b.inputType);push(b.id,'input',b.variable+' = '+String(vars[b.variable]),info);
   }else if(b.type==='call'||b.type==='math'){const {args,fn}=getCall(b,funcs,p.language),values=args.map(a=>evaluate(a,vars));let result;if(b.type==='math'){if(values.some(v=>typeof v!=='number'))throw Error('A função matemática exige números.');result=fn.fn(...values);if(!Number.isFinite(result))throw Error('Resultado matemático inválido.');}else{if(stack.includes(b.functionName)||stack.length>=8)throw Error('Recursão não suportada neste laboratório.');const local=Object.create(null);fn.params.forEach((q,i)=>{if(typeof values[i]!==({text:'string',number:'number',boolean:'boolean'})[q.type])throw Error('Tipo incorreto para o parâmetro '+q.name);local[q.name]=values[i];});push(b.id,'call',b.functionName+'('+values.join(', ')+')');currentVars=local;currentScope=b.functionName;last=fn.block.id;push(fn.block.id,'function',b.functionName);visit(fn.block.body,local,b.functionName,[...stack,b.functionName]);currentVars=local;currentScope=b.functionName;last=fn.block.id+'-return';result=evaluate(parseForLanguage(fn.block.expression,p.language),local);if(typeof result!==({text:'string',number:'number',boolean:'boolean'})[fn.block.returnType])throw Error('Tipo de retorno incorreto.');push(last,'return',String(result));}currentVars=vars;currentScope=scope;last=b.id;vars[b.variable]=result;push(b.id,b.type==='call'?'call-result':'math',b.variable+' = '+String(result));
   }else if(b.type==='assign'){if(!validVar(b.variable))throw Error('Nome de variável inválido.');vars[b.variable]=val();push(b.id,'assign',b.variable+' = '+String(vars[b.variable]));}
   else if(b.type==='print'){output.push(String(val()).slice(0,500));push(b.id,'print',output.at(-1));}
   else if(b.type==='comment')push(b.id,'comment');
   else if(b.type==='if'||b.type==='ifThen'){const yes=!!val();push(b.id,yes?'true':'false');visit(yes?b.body:b.otherwise,vars,scope,stack);}
   else if(b.type==='switch'){const value=val();if(!['number','string'].includes(typeof value))throw Error('Escolha exige um número ou texto.');const cases=switchCases(b,p.language),index=cases.findIndex(c=>c.value===value),branch=index<0?'Padrão':'Caso '+b.cases[index].value;push(b.id,'switch',branch,{branch});visit(index<0?b.otherwise:cases[index].body,vars,scope,stack);}
   else if(b.type==='for'){if(!validVar(b.variable))throw Error('Nome de variável inválido.');const start=evaluate(parseForLanguage(b.from,p.language),vars),limit=val(),step=evaluate(parseForLanguage(b.step,p.language),vars);if(![start,limit,step].every(Number.isSafeInteger)||step<=0)throw Error('For exige limites inteiros e passo positivo.');let count=0;for(let i=start;i<limit;i+=step){last=b.id;currentVars=vars;currentScope=scope;if(++count>1000)throw Error('Limite de 1000 iterações.');vars[b.variable]=i;push(b.id,'loop',b.variable+' = '+i);visit(b.body,vars,scope,stack);}last=b.id;currentVars=vars;currentScope=scope;push(b.id,'done');}
   else if(b.type==='while'){let count=0;while(val()){last=b.id;currentVars=vars;currentScope=scope;if(++count>1000)throw Error('Limite de 1000 iterações.');push(b.id,'loop',String(count));visit(b.body,vars,scope,stack);}last=b.id;currentVars=vars;currentScope=scope;push(b.id,'done');}
   else{const n=val();if(!Number.isInteger(n)||n<0||n>1000)throw Error('Repetição exige inteiro entre 0 e 1000.');for(let i=0;i<n;i++){last=b.id;push(b.id,'loop',String(i+1)+' / '+n);visit(b.body,vars,scope,stack);}last=b.id;currentVars=vars;currentScope=scope;push(b.id,'done');}
  }}visit(p.blocks,vars);currentVars=vars;currentScope='principal';push('end','end');return {events,error:''};
 }catch(e){if(e===waiting)return {events,error:'',awaitingInput};return {events,error:e.message,errorId:last};}
}
function debugSession(raw,inputs=[]){
 const result=trace(raw,600,inputs),events=result.events.slice();
 if(result.error){const last=events.at(-1);events.push({id:result.errorId,phase:'error',detail:result.error,variables:last?.variables||{},output:last?.output||[]});}
 return {...result,awaitingInput:result.awaitingInput||null,errorId:result.errorId||null,events,inputs:[...inputs],index:-1,pending:null,playing:false,reason:'ready',resumeAfterInput:false};
}
function debugAdvance(run,breakpoints=[],manual=false){
 if(run.events[run.index]?.phase==='input-wait')return run;
 const next=run.index+1;if(next>=run.events.length){run.playing=false;return run;}
 // A paused breakpoint points at the NEXT block, before its effects. Continue
 // executes that one event once, and stops again on later encounters.
 if(!manual&&run.pending!==next&&breakpoints.includes(run.events[next].id)&&!['error','call-result'].includes(run.events[next].phase)){
  run.pending=next;run.playing=false;run.reason='breakpoint';return run;
 }
 run.pending=null;run.index=next;const event=run.events[next];
 if(event.phase==='input-wait'){run.resumeAfterInput=!manual&&run.playing;run.playing=false;run.reason='input';}else if(event.phase==='error'){run.playing=false;run.reason='error';}else if(next===run.events.length-1){run.playing=false;run.reason='complete';}else if(manual){run.playing=false;run.reason='step';}else run.reason='running';
 return run;
}
function debugPrevious(run){
 run.playing=false;if(run.pending!==null)run.pending=null;else run.index=Math.max(-1,run.index-1);
 run.reason=run.index<0?'ready':run.events[run.index]?.phase==='input-wait'?'input':'step';return run;
}
function debugProvideInput(raw,run,value){
 const event=run.events[run.index];if(event?.phase!=='input-wait')throw Error('Nenhuma entrada pendente.');
 parseInput(value,event.inputType);const index=run.index,playing=run.resumeAfterInput===true,next=debugSession(raw,[...run.inputs,String(value)]);
 Object.assign(run,next,{index,playing,pending:null,reason:playing?'running':'step',resumeAfterInput:false});return run;
}
function example(kind){if(kind==='for-index'||kind==='while-loop'||kind==='switch-menu'){const print=expression=>({...block('print'),expression});if(kind==='for-index')return [{...block('for'),name:'Contar de 1 a 5',from:'1',expression:'6',body:[print('i')]}];if(kind==='while-loop')return [{...block('assign'),variable:'valor',expression:'3'},{...block('while'),name:'Contagem regressiva',expression:'valor > 0',body:[print('valor'),{...block('assign'),variable:'valor',expression:'valor - 1'}]}];return [{...block('input'),name:'Escolher opção',variable:'opcao',prompt:'Digite 1 ou 2:'},{...block('switch'),expression:'opcao',cases:[{value:'1',body:[print('"Olá!"')]},{value:'2',body:[print('"Até logo!"')]}],otherwise:[print('"Opção inválida"')]}];}if(['function-sum','average','area','sqrt'].includes(kind)){const read=(variable,prompt)=>({...block('input'),variable,prompt,name:prompt}),out={...block('print'),expression:'resultado'};if(kind==='sqrt')return [read('valor','Informe o número:'),{...block('math'),operation:'sqrt',arguments:'valor',variable:'resultado'},out];const names={ 'function-sum':'somar',average:'media',area:'area'},expressions={'function-sum':'a + b',average:'(a + b) / 2',area:'a * b'},name=names[kind],fn={...block('function'),name:'Função '+name,functionName:name,parameters:'a:number, b:number',expression:expressions[kind]};return [fn,read('primeiro',kind==='area'?'Informe a largura:':'Informe o primeiro número:'),read('segundo',kind==='area'?'Informe a altura:':'Informe o segundo número:'),{...block('call'),functionName:name,arguments:'primeiro, segundo',variable:'resultado'},out];}if(kind==='classifier'){const assign=(name,variable,expression)=>({...block('assign'),name,variable,expression});const decision=block('if');decision.name='Classificar pelo limiar';decision.expression='pontuacao >= 0';decision.body=[{...block('print'),name:'Classe positiva',expression:'"Classe A"'}];decision.otherwise=[{...block('print'),name:'Classe negativa',expression:'"Classe B"'}];return [assign('Entrada 1','entrada1','0.8'),assign('Entrada 2','entrada2','0.4'),assign('Peso 1','peso1','0.7'),assign('Peso 2','peso2','0.3'),assign('Viés','vies','-0.5'),assign('Soma ponderada','pontuacao','entrada1 * peso1 + entrada2 * peso2 + vies'),decision];}const a=block('assign'),b=block('print');a.name='Inicializar';a.variable='total';a.expression='0';b.expression='total';if(kind==='sum'){const loop=block('repeat'),add=block('assign');loop.expression='5';add.name='Somar';add.variable='total';add.expression='total + 2';loop.body=[add];return [a,loop,b];}if(kind==='decision'){a.variable='nota';a.expression='8';const d=block('if'),yes=block('print'),no=block('print');d.expression='nota >= 7';yes.expression='"Aprovado"';no.expression='"Revisar"';d.body=[yes];d.otherwise=[no];return [a,d];}a.expression='42';return [a,b];}
function graph(raw){
 const p=normalize(raw),nodes=[],edges=[],CELL=220,ROW=104;let y=0;
 const node=(id,label,type,x,row,detail='')=>nodes.push({id,label,type,x,y:row*ROW+42,detail});
 const edge=(from,to,label='',kind='normal')=>edges.push({from,to,label,kind});
 const isDecision=b=>['if','ifThen','switch'].includes(b.type),isLoop=b=>['repeat','for','while'].includes(b.type);
 function branches(b){return b.type==='switch'?[...b.cases.map(c=>({body:c.body,label:'Caso '+c.value})),{body:b.otherwise,label:'Padrão'}]:[{body:b.body,label:'Sim'},{body:b.otherwise,label:'Não'}];}
 // Allocate non-overlapping horizontal lanes even for nested branches.
 function width(rows){return Math.max(1,...rows.map(b=>isDecision(b)?branches(b).reduce((n,c)=>n+width(c.body),0):isLoop(b)?1+2*width(b.body):1));}
 function visit(rows,prev,x,label='',kind='normal'){
  for(const b of rows){
   node(b.id,b.name||TYPES[b.type].label,b.type,x,y++,isDecision(b)||isLoop(b)?(b.type==='for'?b.variable+' < '+b.expression:b.expression):'');edge(prev,b.id,label,kind);label='';kind='normal';prev=b.id;
   if(isDecision(b)){
    const paths=branches(b),lanes=paths.map(c=>width(c.body)),sum=lanes.reduce((n,w)=>n+w,0),startY=y;let nextY=y,left=x-sum*CELL/2;
    const tails=[];
    for(const [i,c] of paths.entries()){
     const branchX=left+lanes[i]*CELL/2;left+=lanes[i]*CELL;y=startY;
     if(c.body.length)tails.push(visit(c.body,b.id,branchX,c.label,'branch'));
     else{const id=b.id+'-branch-'+i;node(id,'','join',branchX,y++);edge(b.id,id,c.label,'branch');tails.push(id);}
     nextY=Math.max(nextY,y);
    }
    y=nextY;const join=b.id+'-join';node(join,'','join',x,y++);for(const tail of tails)edge(tail,join,'','merge');prev=join;
   }else if(isLoop(b)){
    const bodyX=x+CELL*(1+width(b.body))/2;let tail;
    if(b.body.length)tail=visit(b.body,b.id,bodyX,'Repetir','branch');
    else{tail=b.id+'-branch-0';node(tail,'','join',bodyX,y++);edge(b.id,tail,'Repetir','branch');}
    edge(tail,b.id,'Voltar','back');const join=b.id+'-join';node(join,'','join',x,y++);edge(b.id,join,'Fim');prev=join;
   }
  }return prev;
 }
 node('start','Início','start',0,y++);const last=visit(p.blocks.filter(b=>b.type!=='function'),'start',0);node('end','Fim','end',0,y++);edge(last,'end');
 const definitions=p.blocks.filter(b=>b.type==='function');
 for(const b of definitions){node(b.id,b.functionName,'function',0,y++);const tail=visit(b.body,b.id,0);node(b.id+'-return','Retorno','return',0,y++);edge(tail,b.id+'-return');}
 const calls=[];function find(rows){for(const b of rows){if(b.type==='call')calls.push(b);childLists(b).forEach(find);}}find(p.blocks);
 for(const b of calls){const fn=definitions.find(f=>f.functionName===b.functionName);if(fn){edges.push({from:b.id,to:fn.id,label:'Chamar',module:true});edges.push({from:fn.id+'-return',to:b.id,label:'Retornar',module:true});}}
 return {nodes,edges};
}
function tokenizeDemo(source){const tokens=String(source).toLowerCase().match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu)||[],vocab=[...new Set(tokens)],index=new Map(vocab.map((token,i)=>[token,i]));return {tokens,vocab,ids:tokens.map(t=>index.get(t))};}
// Independent, didactic quantities: parameters, storage precision and context.
function modelScaleDemo({billions,bits,context,input,output}){
 if(!Number.isFinite(billions)||billions<=0||billions>10000||![4,8,16,32].includes(bits))throw Error('Escala ou precisão inválida.');
 if(![context,input,output].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100000000)||context===0)throw Error('Quantidade de tokens inválida.');
 const parameters=Math.round(billions*1e9),weightBytes=parameters*bits/8,used=input+output;
 return {parameters,weightBytes,weightGB:weightBytes/1e9,used,remaining:Math.max(0,context-used),excess:Math.max(0,used-context),availableOutput:Math.max(0,context-input),inputInWindow:Math.min(input,context),outputInWindow:Math.min(output,Math.max(0,context-input))};
}
function parameterNeuronDemo(w1,w2,bias,x1=2,x2=3){
 if(![w1,w2,bias,x1,x2].every(Number.isFinite))throw Error('Valor numérico inválido.');
 const z=x1*w1+x2*w2+bias;return {parameters:3,z,output:Math.max(0,z)};
}
// Illustrative causal-attention positions, not actual latency/FLOPs or an LLM.
function llmProcessingDemo(promptTokens,decodedTokens,useCache=true){
 if(!Number.isInteger(promptTokens)||promptTokens<1||promptTokens>4096||!Number.isInteger(decodedTokens)||decodedTokens<0||decodedTokens>64)throw Error('Tamanho da simulação inválido.');
 const triangular=n=>n*(n+1)/2,prefill=triangular(promptTokens);
 const steps=Array.from({length:decodedTokens},(_,i)=>{const tokens=promptTokens+i+1;return {tokens,pairs:useCache?tokens:triangular(tokens),cachedTokens:useCache?tokens:0};});
 const decode=steps.reduce((sum,item)=>sum+item.pairs,0);
 return {prefill,decode,total:prefill+decode,contextTokens:promptTokens+decodedTokens,cacheTokens:useCache?promptTokens+decodedTokens:0,steps};
}
// Local lexical retrieval: demonstrates selecting passages, not semantic embeddings.
function ragDemo(query,documents,topK=2){
 if(typeof query!=='string'||query.length>1000||!Array.isArray(documents)||documents.length>20||!Number.isInteger(topK)||topK<1||topK>5)throw Error('Consulta de demonstração inválida.');
 const ignored=new Set('a o as os de da do das dos e em no na nos nas para por com um uma qual quais que quando como onde meu minha se sua seu ao aos the a of in on at for to is are what when where how and or my with el la los las de del en y para por un una cual cuales que cuando como donde'.split(' '));
 const terms=text=>[...new Set(tokenizeDemo(text.normalize('NFD').replace(/\p{M}/gu,'')).tokens.filter(t=>/^[\p{L}\p{N}]+$/u.test(t)&&!ignored.has(t)))];
 const words=terms(query),ranked=documents.map((doc,i)=>{if(!doc||typeof doc.title!=='string'||typeof doc.text!=='string')throw Error('Documento didático inválido.');const set=new Set(terms(doc.title+' '+doc.text)),matched=words.filter(w=>set.has(w));return {id:i+1,title:doc.title,text:doc.text,score:matched.length,matched};}).sort((a,b)=>b.score-a.score||a.id-b.id);
 return {terms:words,ranked,selected:ranked.filter(d=>d.score>0).slice(0,topK)};
}
function contextDemo(source,limit){const m=tokenizeDemo(source),capacity=Math.max(1,Math.min(24,Math.floor(Number(limit)||1))),included=Math.min(capacity,m.tokens.length);return {...m,included,excluded:m.tokens.length-included};}
function llmCreate(source){const {tokens,vocab,ids}=tokenizeDemo(source);if(tokens.length<2||tokens.length>500)throw Error('Use de 2 a 500 tokens no conjunto didático.');if(vocab.length>30)throw Error('Use até 30 tokens diferentes neste modelo didático.');return {tokens,vocab,ids,weights:vocab.map(()=>vocab.map(()=>0)),steps:0,baseSteps:0,fineTuneSteps:0,weightEdits:0,loss:[],last:null};}
function softmax(row){const max=Math.max(...row),e=row.map(x=>Math.exp(x-max)),sum=e.reduce((a,b)=>a+b,0);return e.map(x=>x/sum);}
function llmStep(model,rate=.3){const i=(model.baseSteps??(model.steps-(model.fineTuneSteps||0)))%(model.ids.length-1),from=model.ids[i],to=model.ids[i+1];model.baseSteps=(model.baseSteps??(model.steps-(model.fineTuneSteps||0)))+1;return llmPairUpdate(model,from,to,rate,'training',i);}
function llmGenerateTrace(raw,source,count=6){
 const m=llmSnapshot(raw);
 if(typeof source!=='string'||source.length>2000||!Number.isInteger(count)||count<1||count>12)throw Error('Informe de 1 a 12 tokens para gerar.');
 const {tokens}=tokenizeDemo(source);if(!tokens.length||tokens.length>100)throw Error('Informe de 1 a 100 tokens de entrada.');
 const unknown=[...new Set(tokens.filter(t=>!m.vocab.includes(t)))];let token=tokens.at(-1);
 if(!m.vocab.includes(token))throw Error('O último token não existe no vocabulário: '+token);
 const steps=[];
 for(let i=0;i<count;i++){
  const row=m.vocab.indexOf(token),weights=m.weights[row].slice(),probabilities=softmax(weights),selected=probabilities.indexOf(Math.max(...probabilities));
  steps.push({input:token,row,weights,probabilities,selected,output:m.vocab[selected]});token=m.vocab[selected];
 }
 return {input:tokens,unknown,steps,output:steps.map(s=>s.output)};
}
function llmPairUpdate(model,from,to,rate,source,sequenceIndex){
 const probabilities=softmax(model.weights[from]),loss=-Math.log(Math.max(probabilities[to],1e-12));
 model.weights[from]=model.weights[from].map((w,j)=>w+rate*((j===to?1:0)-probabilities[j]));model.steps++;model.loss.push(loss);if(model.loss.length>150)model.loss.shift();
 model.last={from,to,loss,probabilities:softmax(model.weights[from]),source,sequenceIndex};return model;
}
function llmCloneModel(model){
 llmSnapshot(model);
 return {...model,tokens:[...model.tokens],vocab:[...model.vocab],ids:[...model.ids],weights:model.weights.map(row=>row.slice()),loss:model.loss.slice(),last:model.last?{...model.last,probabilities:model.last.probabilities.slice()}:null};
}
function llmComparePair(before,after,from,to){
 return {input:before.vocab[from],target:before.vocab[to],beforeWeight:before.weights[from][to],afterWeight:after.weights[from][to],beforeProbability:softmax(before.weights[from])[to],afterProbability:softmax(after.weights[from])[to],beforePrediction:llmPredict(before,before.vocab[from]).prediction,afterPrediction:llmPredict(after,after.vocab[from]).prediction};
}
function llmFineTune(model,source,rate,steps){
 if(typeof source!=='string'||source.length>65536||!Number.isFinite(rate)||rate<.01||rate>1||!Number.isInteger(steps)||steps<1||steps>1000||model.steps+steps>10000)throw Error('Parâmetros de ajuste fino inválidos ou limite de passos atingido.');
 const {tokens}=tokenizeDemo(source);if(tokens.length<2||tokens.length>500)throw Error('Use de 2 a 500 tokens no conjunto didático.');
 const unknown=[...new Set(tokens.filter(t=>!model.vocab.includes(t)))];if(unknown.length)throw Error('Tokens fora do vocabulário: '+unknown.join(', '));
 const indices=tokens.map(t=>model.vocab.indexOf(t)),next=llmCloneModel(model);next.baseSteps=model.baseSteps??(model.steps-(model.fineTuneSteps||0));next.fineTuneSteps=(model.fineTuneSteps||0)+steps;
 for(let i=0;i<steps;i++){const index=i%(indices.length-1);llmPairUpdate(next,indices[index],indices[index+1],rate,'fine-tune',index);}
 return {model:next,comparison:llmComparePair(model,next,indices[0],indices[1])};
}
function llmSetWeight(model,input,target,value){
 const from=model.vocab.indexOf(input),to=model.vocab.indexOf(target);if(from<0||to<0||!Number.isFinite(value)||value< -20||value>20)throw Error('Escolha tokens válidos e um peso entre -20 e 20.');
 const next=llmCloneModel(model);next.weights[from][to]=value;next.weightEdits=(model.weightEdits||0)+1;
 return {model:next,comparison:llmComparePair(model,next,from,to)};
}
function llmSnapshot(raw){
 if(!raw||typeof raw!=='object'||!Number.isInteger(raw.steps)||raw.steps<0||raw.steps>10000||!Array.isArray(raw.vocab)||raw.vocab.length<1||raw.vocab.length>30||new Set(raw.vocab).size!==raw.vocab.length||raw.vocab.some(t=>typeof t!=='string'||!t||t.length>8192)||!Array.isArray(raw.weights)||raw.weights.length!==raw.vocab.length||raw.weights.some(row=>!Array.isArray(row)||row.length!==raw.vocab.length||row.some(v=>typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>10000)))throw Error('Pesos ou vocabulário inválidos.');
 return {format:'jubart-bigram',version:1,steps:raw.steps,vocab:[...raw.vocab],weights:raw.weights.map(row=>[...row])};
}
function llmPredict(raw,token){
 const m=llmSnapshot(raw),i=m.vocab.indexOf(token);if(i<0)throw Error('Token fora do vocabulário.');
 const probabilities=softmax(m.weights[i]),top=probabilities.indexOf(Math.max(...probabilities));
 return {input:token,prediction:m.vocab[top],probabilities:m.vocab.map((t,j)=>({token:t,probability:Number(probabilities[j].toFixed(6))}))};
}
function llmExport(raw,language,token){
 const m=llmSnapshot(raw),result=llmPredict(m,token),ext={javascript:'js',python:'py',json:'json'}[language];
 if(!Object.hasOwn({javascript:1,python:1,json:1},language))throw Error('Formato de exportação inválido.');
 const json=JSON.stringify,weights='[\n'+m.weights.map(row=>'  '+json(row)).join(',\n')+'\n]';
 if(language==='json')return {ext,code:json({...m,exampleToken:token},null,2)+'\n',result};
 if(language==='javascript')return {ext,result,code:[
 '// Jubart Code — educational bigram model (not a Transformer).',
 '// Snapshot of learned weights. Rows = current token, columns = next token.',
 'const VOCAB = '+json(m.vocab)+';',
 'const WEIGHTS = '+weights+';',
 'const TRAINING_STEPS = '+m.steps+';',
 '',
 'function softmax(row) {',
 '  const max = Math.max(...row);',
 '  const scores = row.map(weight => Math.exp(weight - max));',
 '  const total = scores.reduce((sum, score) => sum + score, 0);',
 '  return scores.map(score => score / total);',
 '}',
 '',
 'function predict(token) {',
 '  const index = VOCAB.indexOf(token);',
 '  if (index === -1) throw new Error("Unknown token: " + token);',
 '  const probs = softmax(WEIGHTS[index]);',
 '  const best = probs.indexOf(Math.max(...probs));',
 '  return {',
 '    input: token, prediction: VOCAB[best],',
 '    probabilities: VOCAB.map((word, i) => ({',
 '      token: word, probability: Number(probs[i].toFixed(6))',
 '    }))',
 '  };',
 '}',
 '',
 '// Run: node jubart-bigram.js [token]',
 'const token = process.argv[2] ?? '+json(token)+';',
 'console.log(JSON.stringify(predict(token), null, 2));',''
 ].join('\n')};
 // JSON-quoted strings and finite numbers are valid Python literals.
 return {ext,result,code:[
 '# Jubart Code — educational bigram model (not a Transformer).',
 '# Snapshot of learned weights. Rows = current token, columns = next token.',
 'import math',
 'import json',
 'import sys',
 '',
 'VOCAB = '+json(m.vocab),
 'WEIGHTS = '+weights,
 'TRAINING_STEPS = '+m.steps,
 '',
 'def softmax(row):',
 '    maximum = max(row)',
 '    scores = [math.exp(weight - maximum) for weight in row]',
 '    total = sum(scores)',
 '    return [score / total for score in scores]',
 '',
 'def predict(token):',
 '    if token not in VOCAB:',
 '        raise ValueError("Unknown token: " + token)',
 '    probs = softmax(WEIGHTS[VOCAB.index(token)])',
 '    best = max(range(len(probs)), key=lambda i: probs[i])',
 '    return {',
 '        "input": token, "prediction": VOCAB[best],',
 '        "probabilities": [',
 '            {"token": word, "probability": round(probs[i], 6)}',
 '            for i, word in enumerate(VOCAB)',
 '        ]',
 '    }',
 '',
 '# Run: python3 jubart-bigram.py [token]',
 'if __name__ == "__main__":',
 '    token = sys.argv[1] if len(sys.argv) > 1 else '+json(token),
 '    print(json.dumps(predict(token), ensure_ascii=False, indent=2))',''
 ].join('\n')};
}

function importLearning(source,filename){
 if(typeof source!=='string'||source.length>65536||source.includes('\0'))throw Error('Arquivo de aprendizado inválido.');
 const name=String(filename||'Algoritmo').replace(/\.[^.]+$/,'').replace(/[\r\n]/g,' ').slice(0,100)||'Algoritmo',extension=String(filename).split('.').pop().toLowerCase(),language={js:'javascript',ts:'typescript',py:'python',por:'portugol'}[extension];
 if(extension==='json'){
  const parsed=JSON.parse(source.replace(/^\uFEFF/,''));if(parsed.format!=='jubart-learning'||parsed.version!==1)throw Error('Formato de algoritmo JSON inválido.');
  const project=normalize(parsed.project);generate(project);return project;
 }
 if(!language)throw Error('Selecione um algoritmo JavaScript, TypeScript, Python, Portugol ou JSON.');
 if(language==='portugol')return importPortugol(source,name);
 const py=language==='python';let sourceLines=source.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/),prefix=inputCodePreamble(language),suffix=inputCodePostamble(language);if(prefix.every((line,i)=>sourceLines[i]===line)&&suffix.every((line,i)=>sourceLines[sourceLines.length-suffix.length+i]===line))sourceLines=sourceLines.slice(prefix.length,sourceLines.length-suffix.length);const lines=sourceLines.join('\n').split(/\r?\n/).map((raw,i)=>({raw,index:i+1,text:raw.trim()})).filter(x=>x.text);
 let cursor=0,count=0;
 function error(line,message='Comando fora do subconjunto didático.') {throw Error('Linha '+(line?.index??(lines.at(-1)?.index||0)+1)+': '+message);}
 function create(type,line,props={}){if(++count>140)error(line,'Limite de 140 blocos.');return {...block(type),...props};}
 function expression(text,line){text=text.trim();try{
  // Convert ordinary single-quoted string literals without evaluating source.
  text=text.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g,quoted=>{if(quoted[0]==='"')return quoted;const value=quoted.slice(1,-1).replace(/\\(.)/g,(_,c)=>{if(!Object.hasOwn({"'":"'","\\":"\\",n:"\n",r:"\r",t:"\t"},c))throw Error('Escape de texto não suportado.');return {"'":"'","\\":"\\",n:"\n",r:"\r",t:"\t"}[c];});return JSON.stringify(value);});
  parse(text);return text;}catch(e){error(line,e.message);}}
 function ensureUnusedIndex(rows,index,line){const used=n=>n.type==='var'?n.value===index:n.type==='unary'?used(n.right):n.type==='binary'?(used(n.left)||used(n.right)):false;for(const b of rows){if((b.type==='assign'&&b.variable===index)||(b.type!=='comment'&&used(parse(b.expression))))error(line,'Neste laboratório, use repetições sem acessar o índice do laço.');ensureUnusedIndex(b.body,index,line);ensureUnusedIndex(b.otherwise,index,line);}}

 function simple(line,text){
  if(text.startsWith(py?'#':'//'))return create('comment',line,{name:text.slice(py?1:2).trim().slice(0,80)||'Comentário',comment:text.slice(py?1:2).trim().slice(0,400)});
  if(py&&text==='pass')return null;
  // The generator emits a declaration-only preamble. All actual assignments remain blocks.
  if(!py&&/^(?:let|var)\s+[A-Za-z][A-Za-z0-9_]*(?:\s*:\s*number\s*\|\s*string\s*\|\s*boolean)?(?:\s*,\s*[A-Za-z][A-Za-z0-9_]*(?:\s*:\s*number\s*\|\s*string\s*\|\s*boolean)?)*;$/.test(text))return null;
  const read=text.match(/^(?:(?:let|const|var)\s+)?([A-Za-z][A-Za-z0-9_]*)\s*=\s*(?:await\s+)?_jubart_read\(("(?:[^"\\]|\\.)*"),\s*"(text|number|boolean)"\)\s*;?$/);
  if(read){if(!validVar(read[1]))error(line,'Nome de variável inválido.');return create('input',line,{variable:read[1],prompt:JSON.parse(read[2]),inputType:read[3]});}
  if(py){const numeric=text.match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*float\(input\((.*)\)\)$/),readPython=numeric||text.match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*input\((.*)\)$/);if(readPython){try{const ast=readPython[2].trim()?parse(expression(readPython[2],line)):{type:'literal',value:''};if(ast.type!=='literal'||typeof ast.value!=='string')error(line);return create('input',line,{variable:readPython[1],prompt:ast.value,inputType:numeric?'number':'text'});}catch(e){error(line,e.message);}}}
  const a=text.match(py?/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+)$/:/^(?:(?:let|const|var)\s+)?([A-Za-z][A-Za-z0-9_]*)(?:\s*:\s*(?:number|string|boolean))?\s*=\s*([^]*?)\s*;?$/);
  if(a){if(!validVar(a[1]))error(line,'Nome de variável inválido.');return create('assign',line,{name:a[1],variable:a[1],expression:expression(a[2],line)});}
  const out=text.match(py?/^print\((.*)\)$/:/^console\.log\((.*)\)\s*;?$/);
  if(out)return create('print',line,{expression:expression(out[1],line)});
  error(line);
 }
 function jsRows(depth=0,inside=false){
  if(depth>8)error(lines[cursor],'Estrutura profunda demais.');const rows=[];
  while(cursor<lines.length){
   const line=lines[cursor],text=line.text;
   if(text==='}'||text==='} else {'){if(!inside)error(line,'Chave de fechamento inesperada.');return rows;}
   cursor++;
   let m=text.match(/^if\s*\((.*)\)\s*\{$/);
   if(m){const b=create('if',line,{expression:expression(m[1],line)});b.body=jsRows(depth+1,true);
    const close=lines[cursor++];if(!close)error(line,'Bloco sem fechamento.');
    if(close.text==='} else {'||close.text==='}'&&lines[cursor]?.text==='else {'){if(close.text==='}')cursor++;b.otherwise=jsRows(depth+1,true);if(lines[cursor++]?.text!=='}')error(line,'Bloco else sem fechamento.');}
    rows.push(b);continue;
   }
   // The bounded repeat syntax emitted by Jubart Code is deliberately exact.
   m=text.match(/^for\s*\(let (_jubart_i\d+) = 0, (_jubart_n\d+) = (.+); \1 < \2; \1\+\+\)\s*\{$/);
   if(m){const b=create('repeat',line,{expression:expression(m[3],line)});b.body=jsRows(depth+1,true);if(lines[cursor++]?.text!=='}')error(line,'Repetição sem fechamento.');rows.push(b);continue;}
   m=text.match(/^for\s*\(\s*let\s+([A-Za-z][A-Za-z0-9_]*)\s*=\s*0\s*;\s*\1\s*<\s*(\d+)\s*;\s*\1\+\+\s*\)\s*\{$/);
   if(m){const b=create('repeat',line,{expression:expression(m[2],line)});b.body=jsRows(depth+1,true);if(lines[cursor++]?.text!=='}')error(line,'Repetição sem fechamento.');ensureUnusedIndex(b.body,m[1],line);rows.push(b);continue;}
   const b=simple(line,text);if(b)rows.push(b);
  }
  if(inside)error(lines[cursor],'Bloco sem fechamento.');return rows;
 }
 function indentation(line){const prefix=line.raw.match(/^\s*/)[0];if(prefix.includes('\t'))error(line,'Use espaços para a indentação.');return prefix.length;}
 function pythonRows(indent=0,depth=0){if(depth>8)error(lines[cursor],'Estrutura profunda demais.');const rows=[];
  while(cursor<lines.length){
   const line=lines[cursor],level=indentation(line),text=line.text;if(level<indent)return rows;if(level!==indent)error(line,'Indentação inesperada.');if(text==='else:')return rows;cursor++;
   let m=text.match(/^if (.+):$/);
   if(m){const b=create('if',line,{expression:expression(m[1],line)});b.body=childRows(line,indent,depth);if(lines[cursor]?.text==='else:'&&indentation(lines[cursor])===indent){const otherwise=lines[cursor++];b.otherwise=childRows(otherwise,indent,depth);}rows.push(b);continue;}
   m=text.match(/^for (_jubart_i\d+) in range\(int\((.+)\)\):$/);
   if(m){const b=create('repeat',line,{expression:expression(m[2],line)});b.body=childRows(line,indent,depth);rows.push(b);continue;}
   m=text.match(/^for ([A-Za-z][A-Za-z0-9_]*) in range\((.+)\):$/);
   if(m){const b=create('repeat',line,{expression:expression(m[2],line)});b.body=childRows(line,indent,depth);ensureUnusedIndex(b.body,m[1],line);rows.push(b);continue;}
   const b=simple(line,text);if(b)rows.push(b);
  }return rows;
 }
 function childRows(line,indent,depth){const next=lines[cursor];if(!next||indentation(next)<=indent)error(line,'Bloco sem conteúdo.');return pythonRows(indentation(next),depth+1);}
 const blocks=py?pythonRows():jsRows();if(cursor!==lines.length)error(lines[cursor]);const project=normalize({name,language,description:'',blocks});generate(project);return project;
}
function importPortugol(source,name){
 // Only the educational one-function structure is accepted; translate the supported
 // statements into canonical block syntax instead of running the source file.
 const raw=source.replace(/^\uFEFF/,'').split(/\r?\n/).map((text,i)=>({text:text.trim(),line:i+1})).filter(x=>x.text),lines=[];
 for(let i=0;i<raw.length;i++){const item=raw[i];if(raw[i+1]?.text==='{'&&/^(?:programa|funcao\s+inicio\s*\(\s*\)|se\s*\(.*\)|senao|para\s*\(.*\))$/.test(item.text)){lines.push({...item,text:item.text+' {'});i++;}else lines.push(item);}
 const error=item=>{throw Error('Linha '+(item?.line??1)+': comando Portugol fora do subconjunto didático.');};
 if(!/^programa\s*\{$/.test(lines[0]?.text||'')||!/^funcao\s+inicio\s*\(\s*\)\s*\{$/.test(lines[1]?.text||'')||lines.at(-1)?.text!=='}'||lines.at(-2)?.text!=='}')error(lines[0]);
 const body=lines.slice(2,-2),out=[],declared=new Map();
 for(let i=0;i<body.length;i++){
  const item=body[i],s=item.text;let m;
  if(s.startsWith('//')){out.push(s);continue;}
  if(s==='}'||s==='} senao {'||s==='senao {'){out.push(s.replace('senao','else'));continue;}
  if((m=s.match(/^se\s*\((.*)\)\s*\{$/))){out.push('if ('+portugolExpression(m[1])+') {');continue;}
  if((m=s.match(/^inteiro (_jubart_n\d+)\s*=\s*(.+)$/))){
   const loop=body[i+1]?.text.match(/^para \(inteiro (_jubart_i\d+) = 0; \1 < (_jubart_n\d+); \1\+\+\) \{$/);
   if(!loop||loop[2]!==m[1])error(item);
   out.push('for (let '+loop[1]+' = 0, '+m[1]+' = '+portugolExpression(m[2])+'; '+loop[1]+' < '+m[1]+'; '+loop[1]+'++) {');i++;continue;
  }
  if((m=s.match(/^para\s*\(\s*inteiro\s+([A-Za-z][A-Za-z0-9_]*)\s*=\s*0\s*;\s*\1\s*<\s*(\d+)\s*;\s*\1\+\+\s*\)\s*\{$/))){out.push('for (let '+m[1]+'=0; '+m[1]+'<'+m[2]+'; '+m[1]+'++) {');continue;}
  if((m=s.match(/^(?:inteiro|real|cadeia|logico)\s+([A-Za-z][A-Za-z0-9_]*)(?:\s*=\s*(.+))?$/))){if(portugolReserved.has(m[1]))error(item);declared.set(m[1],s.split(/\s+/)[0]);out.push('let '+m[1]+(m[2]===undefined?'':' = '+portugolExpression(m[2]))+';');continue;}
  if((m=s.match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(.+)$/))){if(portugolReserved.has(m[1]))error(item);out.push(m[1]+' = '+portugolExpression(m[2])+';');continue;}
  if((m=s.match(/^escreva\s*\((.*)\)$/))){const read=body[i+1]?.text.match(/^leia\s*\(([A-Za-z][A-Za-z0-9_]*)\)$/);if(read&&declared.has(read[1])){try{const prompt=JSON.parse(m[1]);if(typeof prompt!=='string')error(item);const kind=({inteiro:'number',real:'number',cadeia:'text',logico:'boolean'})[declared.get(read[1])];out.push(read[1]+' = _jubart_read('+JSON.stringify(prompt.trimEnd())+', '+JSON.stringify(kind)+');');i++;continue;}catch{error(item);}}
   const expr=m[1].replace(/,\s*"\\n"\s*$/,'');out.push('console.log('+portugolExpression(expr)+');');continue;}
  if((m=s.match(/^leia\s*\(([A-Za-z][A-Za-z0-9_]*)\)$/))&&declared.has(m[1])){out.push(m[1]+' = _jubart_read("Informe um valor:", "'+({inteiro:'number',real:'number',cadeia:'text',logico:'boolean'})[declared.get(m[1])]+'");');continue;}
  error(item);
 }
 const p=importLearning(out.join('\n'),name+'.js');p.language='portugol';generatePortugol(p);return p;
}

function exportLearning(raw){const p=normalize(raw);return JSON.stringify({format:'jubart-learning',version:1,project:p},null,2)+'\n';}

// A teaching-only scheduler. The clock advances only by explicit simulated steps;
// nothing here starts a process, connects to a provider or runs host commands.
function automationDemo(){
 return {tick:0,nextId:1,queue:[],active:null,completed:[],finished:0,worker:true,scheduled:true,log:[]};
}
function automationDemoStep(raw,action){
 const s={...raw,queue:raw.queue.map(j=>({...j})),active:raw.active?{...raw.active}:null,completed:raw.completed.map(j=>({...j})),log:raw.log.slice()};
 const log=(kind,id)=>{s.log.push({tick:s.tick,kind,id});s.log=s.log.slice(-8);};
 function enqueue(source){if(s.queue.length>=8){log('full',null);return;}const job={id:s.nextId++,source,created:s.tick,phase:'queued'};s.queue.push(job);log(source==='timer'?'scheduled':'manual',job.id);}
 if(action==='event'){enqueue('manual');return s;}
 if(action==='worker'){s.worker=!s.worker;log(s.worker?'workerOn':'workerOff',null);return s;}
 if(action==='schedule'){s.scheduled=!s.scheduled;return s;}
 if(action!=='tick')return s;
 s.tick++;
 if(s.scheduled&&s.tick%3===0)enqueue('timer');
 if(!s.worker)return s;
 if(s.active){
  if(s.active.phase==='context'){s.active.phase='model';log('model',s.active.id);}
  else if(s.active.phase==='model'){s.active.phase='verify';log('verify',s.active.id);}
  else{const done={...s.active,phase:'done',finished:s.tick};s.finished++;s.completed=[done,...s.completed].slice(0,5);log('done',done.id);s.active=null;}
 }else if(s.queue.length){s.active={...s.queue.shift(),phase:'context'};log('started',s.active.id);}
 return s;
}

const api={TYPES,MATH,LANGS,blockSignature,childLists,block,normalize,parse,evaluate,generate,trace,debugSession,debugAdvance,debugPrevious,debugProvideInput,parseInput,automationDemo,automationDemoStep,example,graph,tokenizeDemo,contextDemo,modelScaleDemo,parameterNeuronDemo,llmProcessingDemo,ragDemo,llmCreate,llmStep,softmax,llmSnapshot,llmPredict,llmExport,llmGenerateTrace,llmFineTune,llmSetWeight,importLearning,exportLearning,portugolExpression};if(typeof module==='object'&&module.exports)module.exports=api;else root.JubartLearning=api;
})(globalThis);
