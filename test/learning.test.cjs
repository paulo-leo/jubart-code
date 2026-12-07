'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),m=require('../src/renderer/learning-model.js');
const project=blocks=>({name:'Algoritmo fixture',language:'javascript',blocks});
test('Blocos de variável, repetição e saída geram JS, TS e Python e executam passo a passo',()=>{
 const p=project(m.example('sum')),r=m.trace(p);assert.equal(r.error,'');assert.equal(r.events.at(-1).variables.total,10);assert.deepEqual(r.events.at(-1).output,['10']);assert.equal(r.events.filter(x=>x.phase==='loop').length,5);
 assert.match(m.generate(p,'javascript').code,/console\.log\(total\)/);assert.match(m.generate(p,'typescript').code,/let total:/);assert.match(m.generate(p,'python').code,/for _jubart_i1 in range\(int\(5\)\):/);
 const g=m.graph(p);assert.ok(g.edges.some(e=>e.label==='Voltar'));assert.ok(g.edges.some(e=>e.label==='Fim'));assert.equal(g.nodes[0].id,'start');assert.equal(g.nodes.at(-1).id,'end');
});
test('Decisões percorrem somente o ramo correto; expressão nunca executa chamadas',()=>{
 const p=project(m.example('decision'));assert.deepEqual(m.trace(p).events.at(-1).output,['Aprovado']);p.blocks[0].expression='5';const r=m.trace(p);assert.equal(r.error,'');assert.deepEqual(r.events.at(-1).output,['Revisar']);
 assert.throws(()=>m.parse('process.exit()'),/inválida|reconhecida/);assert.throws(()=>m.parse('valor; outro'),/inválida/);assert.equal(m.evaluate(m.parse('2 + 3 * 4'),{}),14);
 p.blocks[0].expression='1 / 0';assert.match(m.trace(p).error,/zero/);const loop=m.block('repeat');loop.expression='1001';assert.match(m.trace(project([loop])).error,/1000/);
 loop.expression='1000';assert.match(m.trace(project([loop]),10).error,/Limite/);assert.throws(()=>m.normalize(project([loop,loop])),/identificador/);
});
test('Treinamento didático de bigrama altera pesos, melhora a previsão e reduz perda',()=>{
 const model=m.llmCreate('a b a b a b');assert.deepEqual(model.weights,[[0,0],[0,0]]);
 for(let i=0;i<100;i++)m.llmStep(model,.3);
 assert.ok(model.loss.at(-1)<model.loss[0]);assert.ok(m.softmax(model.weights[0])[1]>.9);assert.equal(model.steps,100);assert.ok(model.weights[0][1]>0);assert.throws(()=>m.llmCreate('única'),/tokens/);
});


test('Exemplo de perceptron demonstra entradas, pesos, viés e classificação',()=>{
 const p=project(m.example('classifier')),r=m.trace(p);assert.equal(r.error,'');assert.deepEqual(r.events.at(-1).output,['Classe A']);p.blocks[4].expression='-1';assert.deepEqual(m.trace(p).events.at(-1).output,['Classe B']);
});

test('Fundamentos: tokens repetidos mantêm IDs e a janela mostra apenas o contexto simulado disponível',()=>{
 const m=mLearningTokenFixture();
 function mLearningTokenFixture(){return require('../src/renderer/learning-model.js').tokenizeDemo('A baleia, a baleia!');}
 assert.deepEqual(m.tokens,['a','baleia',',','a','baleia','!']);
 assert.deepEqual(m.ids,[0,1,2,0,1,3]);
 const context=require('../src/renderer/learning-model.js').contextDemo('um dois três quatro',2);
 assert.equal(context.included,2);assert.equal(context.excluded,2);
 assert.equal(require('../src/renderer/learning-model.js').contextDemo('',8).included,0);
});

test('Modelo de bigramas exporta os pesos reais e uma previsão executável em JavaScript, Python e JSON',()=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
 const model=m.llmCreate('minha casa');for(let i=0;i<31;i++)m.llmStep(model,.3);
 const snapshot=m.llmSnapshot(model),example=m.llmPredict(snapshot,'minha'),json=m.llmExport(snapshot,'json','minha');
 assert.equal(example.prediction,'casa');assert.ok(example.probabilities[1].probability>.9);
 assert.deepEqual(JSON.parse(json.code).weights,model.weights);
 assert.deepEqual(JSON.parse(json.code).vocab,['minha','casa']);
 assert.equal(JSON.parse(json.code).steps,31);
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'jubart-bigram-test-'));
 try{
  const js=m.llmExport(snapshot,'javascript','minha'),jsPath=path.join(temp,'model.js');
  fs.writeFileSync(jsPath,js.code);
  const run=spawnSync(process.execPath,[jsPath],{encoding:'utf8',timeout:5000});
  assert.equal(run.status,0,run.stderr);assert.deepEqual(JSON.parse(run.stdout),example);
  const python=m.llmExport(snapshot,'python','minha'),pyPath=path.join(temp,'model.py');
  fs.writeFileSync(pyPath,python.code);
  const py=spawnSync('python3',[pyPath],{encoding:'utf8',timeout:5000});
  if(py.error?.code!=='ENOENT'){assert.equal(py.status,0,py.stderr);assert.deepEqual(JSON.parse(py.stdout),example);}
  assert.throws(()=>m.llmExport(snapshot,'unsupported','minha'),/Formato/);
  assert.throws(()=>m.llmPredict(snapshot,'desconhecido'),/Token/);
  assert.throws(()=>m.llmSnapshot({...snapshot,weights:[[NaN,0],[0,0]]}),/inválidos/);
  m.llmStep(model,.3);assert.notDeepEqual(snapshot.weights,model.weights);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

test('Importa código didático e JSON sem executar a origem, preservando a saída do algoritmo',()=>{
 for(const [language,extension] of [['javascript','js'],['typescript','ts'],['python','py']]){
  for(const kind of ['sum','decision','classifier']){
   const original={...project(m.example(kind)),language},source=m.generate(original).code;
   const imported=m.importLearning(source,'fixture.'+extension);
   assert.equal(imported.language,language);
   assert.deepEqual(m.trace(imported).events.at(-1).output,m.trace(original).events.at(-1).output);
  }
 }
 const original=project(m.example('sum'));assert.deepEqual(m.importLearning(m.exportLearning(original),'algo.json'),m.normalize(original));
 assert.deepEqual(m.trace(m.importLearning("print('olá')",'example.py')).events.at(-1).output,['olá']);
 assert.throws(()=>m.importLearning('import os\nos.system("echo test")','example.py'),/Linha 1/);
 assert.throws(()=>m.importLearning('console.log(process.env);','example.js'),/Linha 1/);
 assert.throws(()=>m.importLearning('while (true) {\n}','example.js'),/Linha 1/);
 assert.throws(()=>m.importLearning('for i in range(3):\n    print(i)','example.py'),/índice/);
 assert.throws(()=>m.importLearning('{"format":"wrong"}','example.json'),/Formato/);
});

test('Portugol Studio gera código, importa .por e executa expressões didáticas em português',()=>{
 for(const kind of ['sum','decision','classifier']){
  const p={...project(m.example(kind)),language:'portugol'},generated=m.generate(p).code,imported=m.importLearning(generated,'algoritmo.por');
  assert.match(generated,/programa \{/);assert.match(generated,/funcao inicio\(\)/);assert.match(generated,/escreva\(/);
  assert.equal(imported.language,'portugol');assert.deepEqual(m.trace(imported).events.at(-1).output,m.trace(p).events.at(-1).output);
 }
 const p={...project([m.block('print')]),language:'portugol'};p.blocks[0].expression='verdadeiro e nao falso';
 assert.match(m.generate(p).code,/verdadeiro e \(nao falso\)/);assert.deepEqual(m.trace(p).events.at(-1).output,['true']);
 const source='programa\n{\nfuncao inicio()\n{\ninteiro total = 7\nse (total >= 5)\n{\nescreva("sim")\n}\nsenao\n{\nescreva("não")\n}\n}\n}';
 assert.deepEqual(m.trace(m.importLearning(source,'teste.por')).events.at(-1).output,['sim']);
 assert.throws(()=>m.importLearning('programa {\nfuncao inicio() {\nleia(x)\n}\n}','arquivo.por'),/subconjunto/);
});

test('Depuração pausa antes dos efeitos, retoma o bloco uma vez, volta e pausa novamente em laços',()=>{
 const p=project(m.example('sum')),assign=p.blocks[0].id,loop=p.blocks[1].id,run=m.debugSession(p);
 m.debugAdvance(run,[assign]);assert.equal(run.index,0);m.debugAdvance(run,[assign]);assert.equal(run.reason,'breakpoint');assert.equal(run.index,0);assert.equal(run.events[run.index].variables.total,undefined);
 m.debugAdvance(run,[assign]);assert.equal(run.events[run.index].variables.total,0);
 m.debugAdvance(run,[loop]);assert.equal(run.reason,'breakpoint');m.debugAdvance(run,[loop]);assert.equal(run.events[run.index].phase,'loop');
 m.debugAdvance(run,[loop]);assert.equal(run.events[run.index].variables.total,2);
 m.debugAdvance(run,[loop]);assert.equal(run.reason,'breakpoint');assert.equal(run.events[run.index].variables.total,2);
 m.debugPrevious(run);assert.equal(run.pending,null);assert.equal(run.events[run.index].variables.total,2);
 m.debugPrevious(run);assert.equal(run.events[run.index].variables.total,0);
 const saved=m.normalize({...p,breakpoints:[assign,assign,'invalid',loop]});assert.deepEqual(saved.breakpoints,[assign,loop]);assert.deepEqual(m.importLearning(m.exportLearning(saved),'fixture.json').breakpoints,[assign,loop]);
 for(const language of m.LANGS){const g=m.generate({...p,language}),lines=g.code.split('\n');assert.ok(lines[g.locations[assign]-1].includes('total = 0'));assert.match(lines[g.locations[loop]-1],/for |para /);}
 const err=project([m.block('assign')]);err.blocks[0].expression='1 / 0';const failed=m.debugSession(err);m.debugAdvance(failed,[],true);m.debugAdvance(failed,[],true);assert.equal(failed.reason,'error');assert.equal(failed.events[failed.index].phase,'error');
});

test('Inferência revela pesos e probabilidades sem alterá-los; ajuste fino continua do modelo aprendido',()=>{
 const x=m.llmCreate('a baleia nada. a baleia aprende.');for(let i=0;i<30;i++)m.llmStep(x);
 const original=m.llmSnapshot(x),generation=m.llmGenerateTrace(x,'a baleia',3);
 assert.equal(generation.steps.length,3);assert.equal(generation.steps[0].input,'baleia');assert.equal(generation.steps[1].input,generation.steps[0].output);assert.ok(Math.abs(generation.steps[0].probabilities.reduce((a,b)=>a+b,0)-1)<1e-8);assert.deepEqual(m.llmSnapshot(x),original);
 assert.throws(()=>m.llmGenerateTrace(x,'desconhecido',1),/vocabulário/);
 const adjusted=m.llmFineTune(x,'baleia aprende',.1,20);assert.equal(adjusted.model.steps,50);assert.equal(adjusted.model.baseSteps,30);assert.equal(adjusted.model.fineTuneSteps,20);assert.ok(adjusted.comparison.afterProbability>adjusted.comparison.beforeProbability);assert.deepEqual(m.llmSnapshot(x),original);assert.deepEqual(adjusted.model.vocab,x.vocab);
 assert.throws(()=>m.llmFineTune(x,'baleia novo',.1,10),/vocabulário/);
 const edited=m.llmSetWeight(adjusted.model,'baleia','nada',10);assert.equal(edited.comparison.afterWeight,10);assert.equal(m.llmPredict(edited.model,'baleia').prediction,'nada');assert.equal(edited.model.steps,50);assert.equal(edited.model.weightEdits,1);assert.notEqual(adjusted.model.weights[1][2],10);
 assert.throws(()=>m.llmSetWeight(x,'baleia','nada',Infinity),/peso/);m.llmStep(adjusted.model);assert.equal(adjusted.model.last.source,'training');assert.equal(adjusted.model.baseSteps,31);
});

test('Simulação de automação separa agendador, fila, worker e chamada ao modelo',()=>{
 let s=m.automationDemo();s=m.automationDemoStep(s,'worker');s=m.automationDemoStep(s,'event');assert.equal(s.queue.length,1);assert.equal(s.active,null);
 for(let i=0;i<3;i++)s=m.automationDemoStep(s,'tick');assert.equal(s.tick,3);assert.equal(s.queue.length,2);assert.equal(s.active,null);
 s=m.automationDemoStep(s,'worker');s=m.automationDemoStep(s,'tick');assert.equal(s.active.phase,'context');assert.equal(s.queue.length,1);
 s=m.automationDemoStep(s,'tick');assert.equal(s.active.phase,'model');
 s=m.automationDemoStep(s,'tick');assert.equal(s.active.phase,'verify');assert.equal(s.queue.length,2);
 s=m.automationDemoStep(s,'tick');assert.equal(s.finished,1);assert.equal(s.active,null);
 s=m.automationDemoStep(s,'schedule');const before=s.queue.length;for(let i=0;i<3;i++)s=m.automationDemoStep(s,'tick');assert.equal(s.queue.length,before-1);
});

test('Entrada de usuário pausa antes de gravar, aceita tipos, retoma fluxos e exporta/importa as quatro linguagens',()=>{
 const a={...m.block('input'),prompt:'Valor?',variable:'valor',inputType:'number'},b={...m.block('print'),expression:'valor + 1'},p=project([a,b]);
 const r=m.debugSession(p);m.debugAdvance(r,[],true);m.debugAdvance(r,[],true);
 assert.equal(r.reason,'input');assert.equal(r.events[r.index].variables.valor,undefined);assert.throws(()=>m.debugProvideInput(p,r,'abc'),/número/);
 m.debugProvideInput(p,r,'7,5');assert.equal(r.events[r.index].variables.valor,7.5);m.debugAdvance(r,[],true);assert.deepEqual(r.events[r.index].output,['8.5']);
 assert.equal(m.parseInput('verdadeiro','boolean'),true);assert.equal(m.parseInput('falso','boolean'),false);assert.equal(m.parseInput('Ana','text'),'Ana');
 for(const [language,extension] of [['javascript','js'],['typescript','ts'],['python','py'],['portugol','por']]){
  const generated=m.generate({...p,language}),imported=m.importLearning(generated.code,'input.'+extension);
  assert.equal(imported.blocks.find(b=>b.type==='input').prompt,'Valor?');assert.deepEqual(m.trace(imported,600,['7']).events.at(-1).output,['8']);assert.ok(generated.locations[a.id]>0);
 }
 const input=m.importLearning('x = float(input("Valor:"))\nprint(x)','example.py');assert.equal(input.blocks[0].inputType,'number');
 const loop=m.block('repeat');loop.expression='2';loop.body=[a,b];const repeated=project([loop]),trace=m.trace(repeated,600,['1']);assert.equal(trace.awaitingInput.inputIndex,1);assert.deepEqual(trace.events.at(-1).output,['2']);
});

test('Funções são declaradas uma vez, chamadas com parâmetros locais e retornam ao programa principal',()=>{
 const p=project(m.example('function-sum')),fn=p.blocks[0],call=p.blocks[3];
 fn.body=[{...m.block('assign'),variable:'temp',expression:'a + b'}];fn.expression='temp';
 const r=m.trace(p,600,['8','5']);assert.equal(r.error,'');assert.deepEqual(r.events.at(-1).output,['13']);assert.equal(r.events.at(-1).variables.temp,undefined);
 assert.deepEqual(r.events.filter(e=>['call','function','return','call-result'].includes(e.phase)).map(e=>e.phase),['call','function','return','call-result']);
 assert.equal(r.events.find(e=>e.phase==='function').variables.a,8);assert.equal(r.events.find(e=>e.phase==='function').scope,'somar');
 assert.equal(r.events.find(e=>e.phase==='return').variables.temp,13);
 const g=m.graph(p);assert.ok(g.edges.some(e=>e.from===call.id&&e.to===fn.id&&e.module));assert.ok(g.nodes.some(n=>n.id===fn.id+'-return'));
 assert.deepEqual(m.importLearning(m.exportLearning(p),'modulos.json'),m.normalize(p));
 const declared=project([fn]);assert.equal(m.trace(declared).events.length,2);
 const wrong=structuredClone(p);wrong.blocks[3].arguments='8';assert.match(m.trace(wrong,600,['8','5']).error,/argumentos/);
 const recursion=structuredClone(p);recursion.blocks[0].body.push({...m.block('call'),arguments:'a,b'});assert.match(m.trace(recursion,600,['8','5']).error,/Recursão/);
});
test('Biblioteca matemática calcula operações, rejeita resultados inválidos e acompanha entradas dentro de funções',()=>{
 for(const [operation,args,value] of [['sqrt','81',9],['pow','2, 5',32],['min','2, -5',-5],['max','2, -5',2],['abs','-9',9]]){
 const p=project([{...m.block('math'),operation,arguments:args}, {...m.block('print'),expression:'resultado'}]);assert.deepEqual(m.trace(p).events.at(-1).output,[String(value)]);
 }
 assert.match(m.trace(project([{...m.block('math'),arguments:'-1'}])).error,/matemático/);
 const fn={...m.block('function'),parameters:'',expression:'valor',body:[m.block('input')]},c={...m.block('call'),arguments:''};const p=project([fn,c,{...m.block('print'),expression:'resultado'}]);const run=m.debugSession(p);
 while(run.events[run.index]?.phase!=='input-wait')m.debugAdvance(run,[],true);
 assert.equal(run.events[run.index].scope,'somar');m.debugProvideInput(p,run,'7');assert.deepEqual(run.events.at(-1).output,['7']);
});
test('Exemplos interativos exportam código funcional com funções em JS, TS, Python e sintaxe Portugol',()=>{
 const {spawnSync}=require('node:child_process');
 for(const [kind,expected] of [['function-sum',12],['average',6],['area',27],['sqrt',3]]){
 const p=project(m.example(kind));assert.deepEqual(m.trace(p,600,['9','3']).events.at(-1).output,[String(expected)]);
 for(const lang of ['javascript','typescript','python']){
 const generated=m.generate(p,lang);const run=spawnSync(lang==='python'?'python3':process.execPath,lang==='python'?['-c',generated.code]:lang==='typescript'?['--experimental-strip-types','--input-type=commonjs-typescript','-e',generated.code]:['-e',generated.code],{encoding:'utf8',input:'9\n3\n',timeout:5000});
 if(run.error?.code==='ENOENT'&&lang==='python')continue;
 assert.equal(run.status,0,run.stderr);assert.equal(Number(run.stdout.trim().split(/\s+/).at(-1)),expected);
 }
 const por=m.generate(p,'portugol').code;assert.match(por,/funcao inicio\(\)/);assert.match(por,/escreva\(resultado, "\\n"\)/);if(kind==='sqrt')assert.match(por,/mat\.raiz\(valor, 2\.0\)/);else assert.match(por,/funcao real .*\(real a, real b\)/);
 }
});

test('If, if/else, for com contador, while e switch executam caminhos corretos e geram código equivalente',()=>{
 const assign=(variable,expression)=>({...m.block('assign'),variable,expression}),print=expression=>({...m.block('print'),expression});
 const loop={...m.block('for'),from:'1',expression:'6',step:'2',body:[assign('total','total + i')]};
 const whileBlock={...m.block('while'),expression:'total < 11',body:[assign('total','total + 1')]};
 const only={...m.block('ifThen'),expression:'total == 11',body:[print('"then"')]},both={...m.block('if'),expression:'total < 10',body:[print('"erro"')],otherwise:[print('"else"')]};
 const choice={...m.block('switch'),expression:'total',cases:[{value:'10',body:[print('"dez"')]},{value:'11',body:[print('"onze"')]}],otherwise:[print('"outro"')]};
 const p=project([assign('total','0'),loop,whileBlock,only,both,choice,print('total')]),expected=['then','else','onze','11'];
 const r=m.trace(p);assert.equal(r.error,'');assert.deepEqual(r.events.at(-1).output,expected);assert.deepEqual(r.events.filter(e=>e.id===loop.id&&e.phase==='loop').map(e=>e.variables.i),[1,3,5]);
 assert.equal(r.events.filter(e=>e.id===whileBlock.id&&e.phase==='loop').length,2);
 assert.equal(r.events.find(e=>e.id===choice.id).branch,'Caso 11');
 assert.deepEqual(m.importLearning(m.exportLearning(p),'control.json'),m.normalize(p));
 const {spawnSync}=require('node:child_process');
 for(const lang of ['javascript','typescript','python']){
  const code=m.generate(p,lang).code,proc=spawnSync(lang==='python'?'python3':process.execPath,lang==='python'?['-c',code]:lang==='typescript'?['--experimental-strip-types','--input-type=commonjs-typescript','-e',code]:['-e',code],{encoding:'utf8',timeout:5000});
  if(proc.error?.code==='ENOENT'&&lang==='python')continue;
  assert.equal(proc.status,0,proc.stderr);assert.deepEqual(proc.stdout.trim().split(/\r?\n/),expected);
 }
 const por=m.generate(p,'portugol').code;assert.match(por,/para \(/);assert.match(por,/enquanto \(/);assert.match(por,/escolha \(/);assert.match(por,/caso contrario:/);
 const fallback=structuredClone(p);fallback.blocks[5].expression='99';assert.ok(m.trace(fallback).events.at(-1).output.includes('outro'));
 const broken=structuredClone(p);broken.blocks[1].step='0';assert.match(m.trace(broken).error,/passo positivo/);
 broken.blocks[1].step='1';broken.blocks[5].cases[1].value='10';assert.match(m.trace(broken).error,/repetidos/);
 const unending=project([{...m.block('while'),expression:'true',body:[]}]);assert.match(m.trace(unending,20).error,/Limite/);
});
test('Fluxograma tem setas de entrada, decisão, ramos paralelos, união e retorno sem nós sobrepostos',()=>{
 const p=project([{...m.block('if'),body:[{...m.block('for'),body:[m.block('print')]}],otherwise:[{...m.block('switch'),cases:[{value:'1',body:[m.block('print')]},{value:'2',body:[]}]}]},m.block('print')]),g=m.graph(p);
 assert.ok(g.edges.some(e=>e.label==='Sim'&&e.kind==='branch'));assert.ok(g.edges.some(e=>e.label==='Não'));assert.ok(g.edges.some(e=>e.label==='Voltar'&&e.kind==='back'));assert.ok(g.edges.some(e=>e.label==='Padrão'));assert.ok(g.edges.some(e=>e.kind==='merge'));
 assert.equal(new Set(g.nodes.map(n=>n.x+','+n.y)).size,g.nodes.length);
 assert.ok(g.edges.every(e=>g.nodes.some(n=>n.id===e.from)&&g.nodes.some(n=>n.id===e.to)));
});
test('Modelos de controle de fluxo demonstram contador, repetição condicional e menu interativo',()=>{
 assert.deepEqual(m.trace(project(m.example('for-index'))).events.at(-1).output,['1','2','3','4','5']);
 assert.deepEqual(m.trace(project(m.example('while-loop'))).events.at(-1).output,['3','2','1']);
 const p=project(m.example('switch-menu'));assert.ok(m.trace(p).awaitingInput);assert.deepEqual(m.trace(p,600,['2']).events.at(-1).output,['Até logo!']);assert.deepEqual(m.trace(p,600,['7']).events.at(-1).output,['Opção inválida']);
});

test('Escala de parâmetros, precisão e orçamento de contexto são medidas independentes',()=>{
 const p={billions:7,bits:16,context:128000,input:96000,output:16000};
 const a=m.modelScaleDemo(p);assert.equal(a.parameters,7000000000);assert.equal(a.weightGB,14);assert.equal(a.used,112000);assert.equal(a.remaining,16000);assert.equal(a.availableOutput,32000);
 const q=m.modelScaleDemo({...p,bits:4});assert.equal(q.weightGB,3.5);assert.equal(q.parameters,a.parameters);assert.equal(q.remaining,a.remaining);
 const bigger=m.modelScaleDemo({...p,billions:70});assert.equal(bigger.weightGB,140);assert.equal(bigger.remaining,a.remaining);
 const overflow=m.modelScaleDemo({...p,context:8000});assert.equal(overflow.excess,104000);assert.equal(overflow.remaining,0);assert.equal(overflow.outputInWindow,0);assert.equal(overflow.inputInWindow,8000);
 assert.throws(()=>m.modelScaleDemo({...p,output:-1}),/tokens/);assert.throws(()=>m.modelScaleDemo({...p,bits:3}),/precisão/);
 const original=m.parameterNeuronDemo(.5,1,0);assert.equal(original.parameters,3);assert.equal(original.output,4);const changed=m.parameterNeuronDemo(-2,-1,0);assert.equal(changed.parameters,3);assert.equal(changed.output,0);
});

test('Simulação de prefill e decode ilustra o reaproveitamento de atenção pelo cache KV',()=>{
 const cached=m.llmProcessingDemo(8,2,true),uncached=m.llmProcessingDemo(8,2,false);
 assert.equal(cached.prefill,36);assert.equal(cached.contextTokens,10);assert.equal(cached.cacheTokens,10);assert.equal(cached.decode,19);assert.equal(cached.total,55);
 assert.equal(uncached.prefill,36);assert.equal(uncached.contextTokens,10);assert.equal(uncached.cacheTokens,0);assert.equal(uncached.decode,100);assert.equal(uncached.total,136);
 assert.ok(m.llmProcessingDemo(128,8,true).prefill>m.llmProcessingDemo(32,8,true).prefill);
 assert.throws(()=>m.llmProcessingDemo(0,2),/simulação/);assert.throws(()=>m.llmProcessingDemo(8,100),/simulação/);
});
test('RAG didático seleciona trechos por correspondência lexical e não inventa resultado para consulta sem evidência',()=>{
 const docs=[{title:'Biblioteca — horários',text:'A biblioteca fictícia abre das 9h às 18h.'},{title:'Laboratório — reservas',text:'Reservas de até duas horas.'},{title:'Atendimento — suporte',text:'Suporte por e-mail.'}];
 const result=m.ragDemo('Qual é o horário da biblioteca?',docs,1);assert.equal(result.selected.length,1);assert.equal(result.selected[0].id,1);assert.match(result.selected[0].text,/9h/);
 assert.equal(m.ragDemo('laboratorio reservas',docs,1).selected[0].id,2);
 assert.equal(m.ragDemo('qual é a senha de conexão?',docs,2).selected.length,0);
 assert.equal(m.ragDemo('biblioteca suporte',docs,2).selected.length,2);
 assert.throws(()=>m.ragDemo('x',docs,0),/inválida/);
});

test('Código editável permite criar algoritmo em JS, TS, Python e Portugol com validação e linhas',()=>{
 const source=require('../src/renderer/learning-source.js');
 const cases=[
 ['javascript','let total = 0;\nfor (let i = 1; i <= 3; i++) { total += i; }\nif (total === 6) { console.log(total); } else { console.log(0); }'],
 ['typescript','let total: number = 0;\nfor (let i = 1; i < 4; ++i) { total += i; }\nconsole.log(total);'],
 ['python','total = 0\nfor i in range(1, 4):\n    total += i\nif total < 0:\n    print(0)\nelif total == 6:\n    print(total)\nelse:\n    print(1)'],
 ['portugol','programa {\nfuncao inicio() {\ninteiro total = 0\npara (inteiro i=1; i<4; i++) {\ntotal = total + i\n}\nescreva(total)\n}\n}']
 ];
 for(const [language,text] of cases){const p=source.compile({...project([]),language},text);assert.deepEqual(m.trace(p).events.at(-1).output,['6']);assert.equal(source.fromBlocks(p).code,text);assert.ok(Object.values(p.source.locations).every(n=>n>=1));const restored=m.importLearning(m.exportLearning(p),'code.json');assert.equal(source.fromBlocks(restored).code,text);assert.deepEqual(m.trace(restored).events.at(-1).output,['6']);}
 const bad=project([]);assert.throws(()=>source.compile(bad,'let x = 3;\nlet y = ;'),/Linha 2/);assert.throws(()=>source.compile(bad,'console.log(process.env.SECRET)'),/Linha 1/);assert.throws(()=>source.compile(bad,'require("fs")'),/Linha 1/);assert.throws(()=>source.compile({...bad,language:'python'},'let x = 3'),/Linha 1/);
});
test('Código de funções, operações matemáticas e switch permite alternar entre autoria visual e textual',()=>{
 const source=require('../src/renderer/learning-source.js');
 for(const language of m.LANGS)for(const kind of ['first','sum','decision','for-index','while-loop','switch-menu','function-sum','sqrt']){
  const p={...project(m.example(kind)),language},text=source.fromBlocks(p).code,q=source.compile(p,text),a=m.trace(p,600,['1','3']),b=m.trace(q,600,['1','3']);
  assert.equal(b.error,'',language+' '+kind+' '+b.error);assert.deepEqual(b.events.at(-1).output,a.events.at(-1).output,language+' '+kind);assert.equal(source.fromBlocks(q).code,text);
 }
 const p=project(m.example('first'));p.breakpoints=[p.blocks[0].id];const original=source.fromBlocks(p).code,edited=source.compile(p,original.replace('42','51'));assert.equal(edited.blocks[0].id,p.blocks[0].id);assert.deepEqual(edited.breakpoints,p.breakpoints);assert.deepEqual(m.trace(edited).events.at(-1).output,['51']);edited.blocks[0].expression='90';assert.equal(m.normalize(edited).source,undefined);assert.match(source.fromBlocks(edited).code,/90/);
});
