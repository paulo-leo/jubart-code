'use strict';
const PAGES=Object.freeze([
 {id:'workspace',label:'Conversas',ico:'chat',group:'Espaço de trabalho',description:'Chat, editor, terminal e navegador.',required:true},
 {id:'project',label:'Projetos',ico:'layers',group:'Espaço de trabalho',description:'Visão geral, atividade, entregas e testes.'},
 {id:'teams',label:'Equipes',ico:'users',group:'Espaço de trabalho',description:'Jubart Teams · colaboração direta entre computadores.'},
 {id:'agents',label:'Agentes',ico:'agent',group:'Espaço de trabalho',description:'Equipes, filas e execuções dos modelos.'},
 {id:'superagent',label:'Super Agente',ico:'spark',group:'Espaço de trabalho',description:'Objetivos, especialistas e supervisão de projetos.'},
 {id:'integrations',label:'Integrações',ico:'plug',group:'Conexões e ferramentas',description:'Modelos de IA, clientes nativos e MCP.'},
 {id:'billing',label:'Consumo e faturamento',ico:'layers',group:'Conexões e ferramentas',description:'Consumo de IA, limites, custos estimados e modelos por agente.'},
 {id:'api-lab',label:'Teste de APIs',ico:'plug',group:'Conexões e ferramentas',description:'Requisições HTTP manuais e inspeção de respostas.'},
 {id:'delivery',label:'Entrega',ico:'git',group:'Engenharia de software',description:'Git, Pull Requests e infraestrutura Jubart.'},
 {id:'learning',label:'Aprendizado',ico:'book',group:'Engenharia de software',description:'Blocos de algoritmos, fluxogramas e laboratório didático de IA.'},
 {id:'docs',label:'Documentação',ico:'book',group:'Conexões e ferramentas',description:'Guias locais, conceitos e referência do Jubart Code.'},
 {id:'library',label:'Skills e templates',ico:'book',group:'Conexões e ferramentas',description:'Instruções e modelos de equipes.'},
 {id:'docker',label:'Docker',ico:'server',group:'Engenharia de software',description:'Crie, revise e gerencie uma infraestrutura Compose local.'},
 {id:'jubart',label:'Jubart Infra',ico:'server',group:'Conexões e ferramentas',description:'Plugin oficial de infraestrutura, instalação e monitoramento.'},
 {id:'plugins',label:'Plugins',ico:'layers',group:'Conexões e ferramentas',description:'Extensões declarativas do estúdio.'},
 {id:'automations',label:'Automações',ico:'refresh',group:'Engenharia de software',description:'Tarefas recorrentes e fluxos de trabalho.'},
 {id:'design',label:'Design',ico:'spark',group:'Engenharia de software',description:'MER, UML, wireframes e protótipos.'},
 {id:'mobile',label:'Mobile',ico:'mobile',group:'Engenharia de software',description:'Emuladores e prévias de aplicativos.'},
 {id:'rules',label:'Regras de negócio',ico:'book',group:'Engenharia de software',description:'Requisitos e decisões de produto.'},
 {id:'bugs',label:'Bugs',ico:'bug',group:'Engenharia de software',description:'Diagnóstico, correções e validação.'},
 {id:'ssh',label:'SSH',ico:'server',group:'Conexões e ferramentas',description:'Perfis de acesso remoto.'}
].map(Object.freeze));
const DEFAULT_PAGES=Object.freeze(['workspace','project','teams','agents','superagent','docker']);
function normalizeSidebar(raw,{strict=false}={}){
 const ids=PAGES.map(p=>p.id);
 if(!Array.isArray(raw)){if(strict)throw Error('Selecione um conjunto válido de opções.');return [...DEFAULT_PAGES];}
 if(strict&&(raw.length>ids.length||raw.some(id=>typeof id!=='string'||!ids.includes(id))))throw Error('Opção de menu desconhecida.');
 return ids.filter(id=>id==='workspace'||raw.includes(id));
}
module.exports={PAGES,DEFAULT_PAGES,normalizeSidebar};
