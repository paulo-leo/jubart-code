'use strict';
// Templates are curated, declarative project skills. They never install
// packages, create infrastructure, launch tools, or start an AI request.
const projects=require('./projects.cjs'),skills=require('./project-skills.cjs'),{text,sha}=require('./security.cjs');
const skill=(name,description,content)=>Object.freeze({name,description,content});
const SKILLS=Object.freeze({
 'product-discovery':skill('Descoberta e requisitos','Definir público, objetivos e critérios de aceitação.', 'Identifique o público, problema, objetivo mensurável e escopo do MVP. Separe requisitos confirmados de hipóteses. Registre regras, exceções, restrições e critérios de aceitação; solicite decisão somente quando ela muda o escopo. Use a linguagem do usuário.'),
 'architecture':skill('Arquitetura de software','Organizar módulos, dados e contratos.', 'Analise a tecnologia real do projeto antes de recomendar a stack. Defina responsabilidades de módulos, contratos e persistência; preserve configurações existentes. Mantenha decisões versionadas. Minimize dependências e documente trade-offs.'),
 'experience':skill('Experiência e interface','Desenhar fluxos intuitivos e acessíveis.', 'Planeje estados vazio, carregando, erro, sucesso e recuperação. Use hierarquia visual, componentes consistentes, navegação por teclado, contraste e feedback. Valide larguras de tela e permita movimento reduzido. Crie interfaces originais.'),
 'data-model':skill('Modelagem de dados','Definir entidades, relações e integridade.', 'Modele entidades, relacionamentos, restrições e índices a partir das regras confirmadas. Defina política de retenção e migrações revisáveis; preserve dados existentes e use dados fictícios em testes. Não exponha credenciais.'),
 'quality':skill('Qualidade e testes','Definir testes e validações com evidências.', 'Modele cenários de aceitação, limites e regressões. Use fixtures locais e contas de teste; não altere dados de produção. Distinga teste proposto, executado e aprovado. Registre resultados e limitações.'),
 'delivery-guide':skill('Documentação e entrega','Preparar documentação, ambiente e checklist.', 'Documente instalação, configuração sem segredos, comandos de execução, testes e ambientes. Atualize o guia de execução quando houver comandos reais verificados. Identifique o que ainda está pendente. Revise destinos, permissões e impacto antes de publicar.'),
 'commerce-catalog':skill('Catálogo e produtos','Organizar produtos, variantes e filtros.', 'Defina produto, categoria, variante, SKU, mídia, preço, estoque e estado de publicação. Planeje busca e filtros acessíveis. Trate preços e disponibilidade no servidor e mostre informação consistente ao comprador.'),
 'commerce-checkout':skill('Carrinho e checkout','Planejar compra, pagamento e atendimento.', 'Modele carrinho, cálculo de totais, frete, pedido e confirmação. Use valores monetários precisos. Prefira provedores de pagamento com ambiente de testes e checkout protegido. Não armazene dados completos de cartão. Considere cancelamento, devolução, falhas e idempotência dos eventos.'),
 'order-flow':skill('Fluxo de pedidos','Definir etapas, responsáveis e notificações.', 'Modele estados do pedido, transições permitidas, responsáveis, horários, cancelamento e histórico. Separe envio de confirmação de alterações reais. Trate duplicidade, atrasos e indisponibilidade. Valide regras com cenários de aceitação.'),
 'inventory':skill('Estoque e disponibilidade','Tratar reservas, saldo e concorrência.', 'Defina entradas, saídas, reservas, unidades, saldo disponível e regras de ajuste. Preserve rastreabilidade. Modele concorrência e conflitos sem presumir estoque; registre exceções e testes de consistência.'),
 'editorial':skill('Fluxo editorial','Organizar artigos, autores e publicação.', 'Defina rascunho, revisão, aprovação, publicação e arquivamento. Modele categorias, tags, URLs estáveis, revisão de conteúdo e acessibilidade editorial. Considere direitos de autoria e consentimento para imagens.'),
 'content-seo':skill('Conteúdo e SEO','Estruturar conteúdo, metadados e desempenho.', 'Planeje títulos, descrições, headings, links, texto alternativo e conteúdo original. Priorize leitura e desempenho; não prometa posicionamento garantido nem invente métricas. Valide metadados e páginas reais.'),
 'brand':skill('Identidade visual','Transformar briefing em direção visual.', 'Identifique público, mensagem, personalidade, sistema de cores, tipografia e iconografia. Produza alternativas originais; use apenas referências e ativos autorizados. Documente especificações, contraste e consistência.'),
 'campaign':skill('Campanhas e peças','Criar briefing, formatos e versões.', 'Defina objetivo da campanha, canais, público, formatos, chamada e entregáveis. Use mensagem honesta e verificável. Prepare variações autorizadas, respeite direitos de imagem, acessibilidade e requisitos de aprovação. Não publique sem revisão.'),
 'asset-production':skill('Produção de ativos','Especificar logos, imagens, GIFs e exportações.', 'Organize dimensões, formatos, proporções, transparência, nomes e versões. Planeje imagens e animações coerentes com o briefing, com alternativas estáticas. Revise legibilidade e qualidade de exportação; não copie marcas alheias.'),
 'mobile':skill('Experiência mobile','Planejar navegação, permissões e adaptação.', 'Modele fluxos mobile, navegação, touch, acessibilidade, offline e recuperação de rede. Solicite somente permissões necessárias. Use SDKs e emuladores reais indicados pelo ambiente; diferencie prévia web de teste nativo.'),
 'saas':skill('Produto SaaS','Organizar planos, equipes e isolamento.', 'Defina contas, equipes, perfis, limites de planos e ciclo de assinatura. Modele isolamento de dados, autorização por recurso, cobrança em ambiente de teste e estados de erro; valide acesso com casos de teste defensivos.'),
 'reports':skill('Indicadores e relatórios','Definir métricas confiáveis e filtros.', 'Documente origem, unidade, intervalo, fuso, fórmula e limitações de cada indicador. Diferencie zero, ausência de dados e falha. Planeje filtros, tabelas acessíveis e gráficos coerentes sem inventar valores.'),
 'api-contract':skill('Contratos de API','Planejar endpoints e contratos de dados.', 'Defina recursos, métodos, schemas, códigos HTTP, paginação e erros. Valide entradas e autorização, descreva versões e exemplos fictícios. Teste somente endpoints do ambiente de desenvolvimento autorizado. Documente os contratos e compatibilidade.')
});
const bundle=(id,name,description,icon,color,objective,skillIds)=>Object.freeze({id,name,description,icon,color,objective,skillIds});
const TEMPLATES=Object.freeze([
 bundle('ecommerce','E-commerce','Loja, catálogo, carrinho e checkout.','folder','#43d9b7','Planejar e desenvolver uma loja virtual, da descoberta ao checkout e à entrega.',['product-discovery','commerce-catalog','commerce-checkout','inventory','experience','quality','delivery-guide']),
 bundle('orders','Aplicativo de pedidos','Pedidos, acompanhamento e estoque.','layers','#f2bd6a','Criar um aplicativo de pedidos com catálogo, fluxo de atendimento e rastreabilidade.',['product-discovery','order-flow','inventory','data-model','experience','quality','delivery-guide']),
 bundle('blog','Blog e portal de conteúdo','Artigos, autores e fluxo editorial.','book','#9db6fb','Criar um blog ou portal com conteúdo acessível, fluxo editorial e publicação organizada.',['product-discovery','editorial','content-seo','experience','quality','delivery-guide']),
 bundle('advertising','Peças publicitárias','Campanhas, logos, imagens e animações.','palette','#df9bee','Criar um conjunto de peças publicitárias originais, com briefing, identidade visual e arquivos de entrega.',['product-discovery','brand','campaign','asset-production','quality','delivery-guide']),
 bundle('landing','Landing page','Apresentação de produto e conversão.','panel','#7bd5ee','Desenvolver uma landing page original, responsiva, acessível e com comunicação verificável.',['product-discovery','brand','experience','content-seo','quality','delivery-guide']),
 bundle('mobile','Aplicativo mobile','Fluxos para Android e iOS.','mobile','#b9a2ff','Planejar e desenvolver um aplicativo mobile com navegação, dados e testes por plataforma.',['product-discovery','architecture','mobile','experience','quality','delivery-guide']),
 bundle('saas','Sistema SaaS','Assinaturas, equipes e funcionalidades.','server','#77b9ff','Desenvolver um produto SaaS com equipes, módulos, isolamento e documentação.',['product-discovery','saas','architecture','data-model','experience','quality','delivery-guide']),
 bundle('dashboard','Dashboard e relatórios','Indicadores, filtros e visualização.','layers','#56d9d6','Construir um painel de indicadores e relatórios a partir de dados e métricas definidos.',['product-discovery','reports','data-model','experience','quality','delivery-guide']),
 bundle('api','API e integração','Contratos, dados e testes de API.','plug','#80b5eb','Desenvolver uma API documentada, com contratos, persistência, validações e testes locais.',['product-discovery','api-contract','architecture','data-model','quality','delivery-guide']),
 bundle('erp','Sistema de gestão','Regras de negócio, cadastro e processos.','users','#edb56f','Planejar um sistema de gestão com operações, regras de negócio, dados e relatórios rastreáveis.',['product-discovery','architecture','data-model','order-flow','reports','quality','delivery-guide'])
]);
function publicCatalog(){return {templates:TEMPLATES.map(t=>({...t})),skills:Object.entries(SKILLS).map(([id,{name,description}])=>({id,name,description}))};}
function select(raw={},library=[]){
 const id=raw.templateId||'blank',template=TEMPLATES.find(t=>t.id===id);
 if(!template&&!['blank','custom'].includes(id))throw Error('Template de projeto inválido.');
 const selected=raw.skillIds===undefined?(template?.skillIds||[]).map(s=>'builtin:'+s):raw.skillIds;
 if(!Array.isArray(selected)||selected.length>24||selected.some(s=>typeof s!=='string'||s.length>160)||new Set(selected).size!==selected.length)throw Error('Selecione até 24 Skills diferentes.');
 if(id==='blank'&&selected.length)throw Error('Selecione o modo de Skills para incluir instruções no projeto.');
 const rows=selected.map(key=>{
  if(key.startsWith('builtin:')){const slug=key.slice(8),entry=SKILLS[slug];if(!entry||!Object.hasOwn(SKILLS,slug))throw Error('Skill de template desconhecida.');return {slug,...entry};}
  if(key.startsWith('library:')){const item=library.find(x=>x.id===key.slice(8));if(!item)throw Error('Skill pessoal indisponível. Atualize a seleção.');return {slug:'personal-'+sha(String(item.id)).slice(0,16),name:text(item.name,100),content:text(item.content,8000)};}
  throw Error('Skill inválida.');
 });
 for(const r of rows){if(!r.name||!r.content)throw Error('Skill vazia.');text(r.content,8000);}
 return {id,name:template?.name||(id==='custom'?'Seleção personalizada':'Do zero'),objective:template?.objective||'',skills:rows};
}
async function create(parent,name,selection,library=[]){
 const plan=select(selection,library),p=await projects.createProject(parent,name);if(plan.id==='blank')return p;
 for(const skill of plan.skills){const draft=await skills.prepare(p,skill);if(draft.exists)throw Error('Skill já existe; não será sobrescrita.');await skills.save(p,draft);}
 const readme=await projects.inspect(p,'README.md'),intro='# '+p.name+'\n\n## Escopo inicial\n'+(plan.objective||'Projeto inicializado com Skills selecionadas.')+'\n\n## Skills do projeto\n'+(plan.skills.length?plan.skills.map(s=>'- '+s.name+' — .jubart/skills/'+s.slug+'/SKILL.md').join('\n'):'Nenhuma Skill incluída.')+'\n\nO projeto ainda não contém uma aplicação implementada. Revise o escopo, escolha a tecnologia e inicie uma tarefa no Jubart Code.\n';
 await projects.apply(p,{path:'README.md',hash:readme.hash,content:intro});
 return {...p,projectTemplate:{id:plan.id,name:plan.name,objective:plan.objective,skillCount:plan.skills.length,skillSlugs:plan.skills.map(x=>x.slug)}};
}
module.exports={publicCatalog,select,create};
