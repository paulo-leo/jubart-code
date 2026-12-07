'use strict';
(function(root){
 const shapes=['entity','class','rectangle','ellipse','actor','usecase','activity','decision','start','end','state','component','package','server','note','lane'];
 const shapeLabels={entity:'Entidade',class:'Classe',rectangle:'Retângulo',ellipse:'Elipse',actor:'Ator',usecase:'Caso de uso',activity:'Atividade',decision:'Decisão / gateway',start:'Início',end:'Fim',state:'Estado',component:'Componente',package:'Pacote',server:'Nó de implantação',note:'Nota',lane:'Raia / grupo'};
 const cat=[
 ['mer','MER · Entidade-relacionamento','Dados','Modele entidades, atributos, chaves e cardinalidades de bancos de dados.','entity',[['Cliente','entity',['id: PK']],['Pedido','entity',['cliente_id: FK']]],[[0,1,'1:N']]],
 ['uml','UML · Classes','UML estrutural','Descreva classes, atributos, métodos e relacionamentos do código.','class',[['Pedido','class',['+total(): decimal']],['Item','class',['quantidade: int']]],[[0,1,'1..*']]],
 ['object','UML · Objetos','UML estrutural','Mostre instâncias e valores concretos em um momento do sistema.','class',[['pedido1: Pedido','class',['total = 90']],['item1: Item','class',['quantidade = 2']]],[[0,1,'contém']]],
 ['component','UML · Componentes','UML estrutural','Mostre módulos, interfaces e dependências entre partes do software.','component',[['Frontend','component'],['API','component'],['Banco','entity']],[[0,1,'HTTP'],[1,2,'SQL']]],
 ['deployment','UML · Implantação','UML estrutural','Explique onde software e serviços são executados, incluindo hosts e runtimes.','server',[['Cliente','rectangle'],['Servidor','server'],['Banco','server']],[[0,1,'HTTPS'],[1,2,'rede privada']]],
 ['package','UML · Pacotes','UML estrutural','Organize módulos e suas dependências em pacotes de software.','package',[['Domínio','package'],['Aplicação','package'],['Infra','package']],[[1,0,'usa'],[2,1,'usa']]],
 ['composite','UML · Estrutura composta','UML estrutural','Represente partes internas de um componente e as conexões entre elas.','component',[['Componente','lane'],['Parte A','component'],['Parte B','component']],[[1,2,'interface']]],
 ['profile','UML · Perfis','UML estrutural','Modele estereótipos e extensões de uma linguagem de modelagem.','class',[['«profile» API','package'],['«stereotype» Recurso','class']],[[0,1,'define']]],
 ['usecase','UML · Casos de uso','UML comportamental','Explique objetivos dos usuários e interações com o sistema.','usecase',[['Cliente','actor'],['Criar pedido','usecase'],['Consultar pedido','usecase']],[[0,1,''],[0,2,'']]],
 ['activity','UML · Atividades','UML comportamental','Descreva fluxos de trabalho, decisões e etapas de uma atividade.','activity',[['Início','start'],['Validar','activity'],['Aprovado?','decision'],['Publicar','activity'],['Fim','end']],[[0,1,''],[1,2,''],[2,3,'sim'],[3,4,'']]],
 ['state','UML · Máquina de estados','UML comportamental','Mostre estados de um objeto, eventos e transições do seu ciclo de vida.','state',[['Rascunho','state'],['Em análise','state'],['Aprovado','state']],[[0,1,'enviar'],[1,2,'aprovar'],[1,0,'revisar']]],
 ['sequence','UML · Sequência','UML interação','Mostre mensagens entre participantes na ordem temporal.','rectangle',[['Cliente','actor'],['API','component'],['Banco','entity']],[[0,1,'Solicitar'],[1,2,'Consultar'],[2,1,'Resultado'],[1,0,'Responder']]],
 ['communication','UML · Comunicação','UML interação','Mostre participantes, links e mensagens numeradas em uma colaboração.','component',[['Cliente','actor'],['API','component'],['Banco','entity']],[[0,1,'1: enviar'],[1,2,'2: consultar']]],
 ['timing','UML · Temporização','UML interação','Registre estados e eventos relacionados ao tempo em uma visão esquemática.','state',[['Ativo · t0','state'],['Aguardando · t1','state'],['Ativo · t2','state']],[[0,1,'10 ms'],[1,2,'20 ms']]],
 ['interaction','UML · Visão geral de interação','UML interação','Organize interações e sequências em um fluxo de nível mais alto.','activity',[['Início','start'],['Autenticação','component'],['Pedido','component'],['Fim','end']],[[0,1,''],[1,2,''],[2,3,'']]],
 ['flow','Fluxograma','Processos e ideias','Represente passos, decisões e caminhos de um procedimento.','activity',[['Início','start'],['Processar','activity'],['OK?','decision'],['Fim','end']],[[0,1,''],[1,2,''],[2,3,'sim']]],
 ['process','Processo · BPMN simplificado','Processos e ideias','Esboce eventos, tarefas, gateways e participantes de um processo de negócio.','activity',[['Pedido recebido','start'],['Analisar','activity'],['Autorizar?','decision'],['Concluir','end']],[[0,1,''],[1,2,''],[2,3,'sim']]],
 ['freeform','Desenho livre','Processos e ideias','Crie explicações visuais, notas, formas e traços livres no canvas.','note',[['Ideia central','note'],['Detalhe','ellipse'],['Próxima etapa','rectangle']],[[0,1,''],[0,2,'']]],
 ['wireframe','Wireframe','Interfaces','Esboce a estrutura e hierarquia de uma tela sem detalhar a identidade visual.'],
 ['prototype','Protótipo interativo','Interfaces','Modele telas, componentes, estilos e navegação antes de implementar.']
 ].map(([id,label,group,purpose,shape,nodes,edges])=>({id,label,group,purpose,shape:shape||null,nodes,edges}));
 const diagramTypes=cat.filter(x=>x.shape).map(x=>x.id),types=cat.map(x=>x.id);
 function get(type){return cat.find(x=>x.id===type);}
 function example(type){const c=get(type);if(!c)throw Error('Tipo de design inválido.');if(c.shape){const nodes=c.nodes.map(([title,shape,fields=[]],i)=>({id:'n'+(i+1),title,shape,fields}));return {version:1,type,title:c.label,nodes,edges:c.edges.map(([from,to,label])=>({from:nodes[from].id,to:nodes[to].id,label})),...(type==='freeform'?{strokes:[{color:'#5bd4dc',width:3,points:[{x:42,y:130},{x:100,y:175},{x:170,y:140},{x:210,y:182}]}]}:{})};}return {version:1,type,title:c.label,layout:'mobile',accent:'#35bfc8',start:'s1',screens:[{id:'s1',title:'Início',description:'Prévia da tela',components:[{kind:'heading',label:'Bem-vindo'},{kind:'input',label:'Nome'},{kind:'button',label:'Continuar',target:'s2'}]},{id:'s2',title:'Confirmação',components:[{kind:'text',label:'Concluído'}]}]};}
 const api={catalog:cat,types,diagramTypes,shapes,shapeLabels,get,example,isDiagram:type=>diagramTypes.includes(type)};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.JubartDesignCatalog=api;
})(globalThis);
