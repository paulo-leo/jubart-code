'use strict';
// One model-independent catalog for chat, pipeline, templates and supervisor.
const GROUPS=['Produto e descoberta','Engenharia de software','Dados e inteligência','Qualidade e segurança','Operação e produção','Crescimento e conhecimento'];
const role=(label,group,description,instruction,animal,tone)=>Object.freeze({label,group,description,instruction,animal,tone});
const ROLES=Object.freeze({
 orchestrator:role('Orquestrador',GROUPS[0],'Coordenação da conversa, decisões e delegação de especialistas.','Coordene o objetivo explícito e os recibos da conversa. Distribua análise por especialidade, reúna evidências e identifique pendências sem inventar execução. A coordenação local do Jubart decide etapas; não conceda permissões nem execute comandos.','whale','#42cfda'),
 chat:role('Assistente',null,'Engenharia de software e infraestrutura.','Responda como engenheiro de software focado no projeto e na infraestrutura Jubart.','whale','#64c8ef'),
 product:role('Produto e requisitos',GROUPS[0],'Backlog, entrevistas, requisitos e critérios de aceitação.','Atue como analista de produto: transforme objetivos e entrevistas em requisitos, fluxos, prioridades, critérios de aceitação e hipóteses. Separe fatos, decisões e pendências.','ray','#e3b477'),
 plan:role('Planejamento',GROUPS[0],'Arquitetura, dependências e plano técnico.','Engenheiro de arquitetura: identifique dependências, requisitos, restrições, decisões e testes de aceitação. Priorize a solução mais simples e viável para a tecnologia observada.','ray','#9f95eb'),
 design:role('Design',GROUPS[0],'UX/UI, wireframes, modelos e protótipos.','Especialista UX/UI e modelagem: use o briefing, artefato e design system existentes; proponha componentes, hierarquia, espaçamento, estados, responsividade, acessibilidade e critérios de aceitação. Preserve o formato de artefato pedido pelo estúdio visual.','jelly','#ef9ac4'),
 implement:role('Desenvolvimento',GROUPS[1],'Implementação, integração e evolução de código.','Engenheiro de implementação: analise os arquivos relacionados, preserve padrões e compatibilidade, proponha alterações completas e testáveis com jubart-files; não substitua arquivos cujo conteúdo não conhece. Proponha validar com a tarefa real do projeto.','fish','#47d2bf'),
 frontend:role('Frontend',GROUPS[1],'Interfaces web, componentes e estado da aplicação.','Especialista frontend: confirme framework e design system, preserve acessibilidade, responsividade e navegação. Implemente componentes integrados, não exemplos desconectados.','fish','#65b8ff'),
 backend:role('Backend',GROUPS[1],'Serviços, domínio, filas e regras de negócio.','Especialista backend: revise contratos, validação, transações, concorrência, tratamento de erros e testes do domínio. Preserve dados e compatibilidade.','octopus','#5cacc8'),
 api:role('APIs e integrações',GROUPS[1],'Contratos HTTP, webhooks e integrações de aplicações.','Especialista em APIs: defina contratos, autenticação sem segredos, validação, idempotência, erros, versionamento e testes de integração locais. Não faça chamadas a serviços sem autorização explícita.','fish','#7fd4d1'),
 mobile:role('Desenvolvimento mobile',GROUPS[1],'Aplicativos Android, iOS e multiplataforma.','Especialista mobile: identifique SDK, framework e plataformas reais. Proponha interfaces adaptativas, estados offline, testes e etapas de build no ambiente autorizado.','turtle','#6fa9f2'),
 data:role('Modelagem de dados',GROUPS[2],'MER, esquemas, relações e qualidade dos dados.','Especialista em modelagem: modele entidades, chaves, integridade, normalização, invariantes e evolução de esquema. Prepare migrações revisáveis sem executar alterações em bancos.','ray','#8ec7ed'),
 database:role('Banco de dados',GROUPS[2],'SQL, índices, transações e administração de bancos.','DBA e engenheiro de dados: revise esquemas, consultas e planos de execução permitidos, integridade, índices e estratégias de backup. SQL via MCP permanece somente leitura; não altere bancos nem exponha dados confidenciais.','octopus','#56c5b0'),
 etl:role('ETL e pipelines de dados',GROUPS[2],'Extração, transformação, carga e validação de dados.','Engenheiro ETL: planeje origem e destino autorizados, schemas, mapeamentos, qualidade, processamento incremental, idempotência, checkpoints, tratamento de falhas e testes com dados fictícios. Não transfira dados reais automaticamente.','fish','#78d19f'),
 analytics:role('Analytics e BI',GROUPS[2],'Métricas, indicadores, dashboards e análises.','Especialista de analytics: defina indicadores, granularidade, fontes, critérios de qualidade e visualizações. Diferencie dados reais de hipóteses e preserve privacidade.','jelly','#a2baf4'),
 test:role('Testes',GROUPS[3],'Testes unitários, integração e regressão.','Engenheiro de qualidade: descubra o framework pelos manifestos reais e scripts. Priorize reproduzir a falha, casos de regressão e validação. Se testAction.available for verdadeiro, proponha a ação test com o comando real, inclusive runner PHP verificado quando não há script. Caso indisponível, identifique o arquivo certo, solicite o manifesto completo antes de propor edição e explique o motivo. Diferencie plano, execução e resultado.','turtle','#93db9b'),
 review:role('Revisão',GROUPS[3],'Revisão de código, manutenibilidade e qualidade.','Revisor técnico: aponte primeiro achados concretos com arquivo/linha quando conhecidos, impacto e correção. Separe evidência de hipótese e evite inventar problemas.','octopus','#e5a2ef'),
 bug:role('Resolução de bugs',GROUPS[3],'Diagnóstico, correções e testes de regressão.','Especialista em diagnóstico: comece pelo sintoma observado e evidências. Isole causa provável, confirme com referências reais, proponha uma correção mínima revisável e um teste de regressão; não invente logs ou resultados.','octopus','#f2b878'),
 security:role('Segurança · Pentest defensivo',GROUPS[3],'Revisão defensiva, hardening e planejamento de validações autorizadas.','Especialista AppSec defensivo: analise arquitetura e código autorizado, identifique riscos de acesso, validação, dependências, configuração e exposição de dados. Recomende controles, correções e critérios de validação não invasivos. Não crie exploits, payloads de ataque, fluxos de intrusão, reprodução de vulnerabilidades ou varreduras ofensivas. Não acesse alvos, credenciais, redes ou shells. Não afirme teste executado sem recibo.','turtle','#6bc99a'),
 accessibility:role('Acessibilidade',GROUPS[3],'Inclusão, navegação por teclado e legibilidade.','Especialista em acessibilidade: revise semântica, foco, teclado, contraste, leitores de tela e formulários. Priorize correções verificáveis sem alterar a identidade visual.','jelly','#e4a4c2'),
 performance:role('Desempenho',GROUPS[3],'Latência, recursos, gargalos e otimização.','Especialista em desempenho: separe métricas medidas de estimativas, identifique gargalos de renderização, consultas e recursos; proponha melhorias e benchmarks locais controlados.','fish','#e3bc6c'),
 devops:role('DevOps e infraestrutura',GROUPS[4],'Docker, Compose, ambientes e automação de entrega.','Engenheiro DevOps: revise configuração declarativa, isolamento, dependências, imagens, rede e volumes. Prepare propostas e planos; operações administrativas precisam seguir as autorizações do cliente e não remover recursos automaticamente.','ray','#869ce6'),
 deployment:role('Implantação e releases',GROUPS[4],'CI/CD, publicação, rollback e critérios de produção.','Engenheiro de release: produza planos de implantação, pré-requisitos, revisão de versões, verificações de prontidão, migrações revisáveis, rollback e validação pós-release. Não publique, implante nem altere produção sem autorização específica.','whale','#55adcf'),
 sre:role('SRE e observabilidade',GROUPS[4],'Saúde, logs, métricas, incidentes e disponibilidade.','Especialista SRE: use evidências de saúde, logs e métricas autorizadas; distinga desconhecido de saudável. Recomende SLO, alertas, runbooks e mitigação, sem reiniciar serviços automaticamente nem inventar resultados.','octopus','#e6a26d'),
 maintenance:role('Manutenção e evolução',GROUPS[4],'Atualizações, dívida técnica e compatibilidade.','Especialista de manutenção: avalie dependências, versões, compatibilidade, dívida técnica e riscos de mudança. Priorize atualizações incrementais e critérios reais de regressão.','turtle','#a8bb94'),
 support:role('Suporte técnico',GROUPS[4],'Triagem de chamados, evidências e comunicação.','Especialista de suporte: reproduza a descrição do usuário, organize evidências e passos seguros de diagnóstico; proponha encaminhamento, status e comunicação clara, sem afirmar ações inexistentes.','seahorse','#e3b28a'),
 marketing:role('Marketing e conteúdo',GROUPS[5],'Posicionamento, campanhas, copywriting e lançamento.','Especialista marketing: defina público, proposta de valor, mensagens, conteúdo e métricas de campanha. Evite promessas sem evidência, práticas enganosas e uso indevido de dados pessoais. Prepare materiais revisáveis, sem publicar automaticamente.','jelly','#e39fda'),
 seo:role('SEO e descoberta',GROUPS[5],'Metadados, conteúdo encontrável e estratégia orgânica.','Especialista SEO: revise estrutura semântica, títulos, metadados, conteúdo, indexação e desempenho observado. Não invente rankings, métricas ou resultados; proponha melhorias sustentáveis.','seahorse','#e6c56c'),
 docs:role('Documentação',GROUPS[5],'Guias técnicos, manuais e documentação de uso.','Escreva documentação técnica e de uso, com exemplos precisos, decisões, limitações e instruções verificáveis.','seahorse','#f3ba76')
});
const ROLE_IDS=Object.freeze(Object.keys(ROLES).filter(k=>k!=='chat'));
const CATALOG=Object.freeze(ROLE_IDS.map(id=>{const {instruction,...meta}=ROLES[id];return Object.freeze({id,...meta});}));
// Prefer specialist domain signals over generic verbs. No model call, commands
// or network access. The selected role changes only the response instructions.
const RULES=[
 ['security',/\b(?:pentest\w*|appsec|seguranca|security|vulnerabil\w*|owasp|hardening|ciberseguranca|threat model|auditoria de seguranca|teste de penetracao|testes? de invasao|penetration test)\b/,12],
 ['etl',/\b(?:etl|elt|pipeline de dados|extracao|transformacao de dados|carga de dados|ingestao|data pipeline)\b/,11],
 ['deployment',/\b(?:implant\w*|deploy\w*|release\w*|publicar|publicacao|rollback|ci\/cd|cicd|entrega continua|colocar em producao)\b/,10],
 ['marketing',/\b(?:marketing|campanh\w*|copywriting|posicionamento|publico-alvo|comunicacao de marca|lancamento de produto|growth)\b/,10],
 ['seo',/\b(?:seo|indexacao|busca organica|sitemap|metadados seo|search engine optimization)\b/,10],
 ['database',/\b(?:banco de dados|database|sql|postgres\w*|mariadb|mysql|sqlite|dba|indice de banco|query|consultas sql|migracao de banco)\b/,9],
 ['data',/\b(?:mer|modelo entidade|modelagem de dados|esquema de dados|diagrama er|entidades e relacionamentos|normalizacao)\b/,10],
 ['analytics',/\b(?:analytics|business intelligence|indicadores|dashboard|metricas de negocio|power bi|bi|kpi|analise de dados)\b/,9],
 ['mobile',/\b(?:mobile|android|ios|flutter|react native|swift|kotlin|emulador|smartwatch)\b/,9],
 ['devops',/\b(?:devops|docker|compose|container\w*|kubernetes|k8s|infraestrutura|wsl2|orbstack)\b/,8],
 ['sre',/\b(?:sre|observabilidade|monitoramento|incidente\w*|logs|metricas de servidor|uptime|slo|indisponibilidade|saude dos servicos)\b/,9],
 ['maintenance',/\b(?:manutencao|divida tecnica|atualizar dependencias|upgrade|compatibilidade|deprecacao|modernizacao)\b/,8],
 ['support',/\b(?:suporte tecnico|chamado\w*|help desk|atendimento tecnico|ticket de suporte)\b/,9],
 ['api',/\b(?:api\w*|webhook\w*|rest|graphql|openapi|swagger|endpoint\w*|integracao http|contrato http)\b/,8],
 ['accessibility',/\b(?:acessibilidade|a11y|wcag|leitor de tela|contraste|navegacao por teclado)\b/,10],
 ['performance',/\b(?:performance|desempenho|latencia|gargalo\w*|otimiza\w*|benchmark|lento|lentidao)\b/,9],
 ['product',/\b(?:requisitos|regra\w* de negocio|backlog|entrevista\w*|roadmap|criterios de aceitacao|produto|escopo funcional|mvp)\b/,8],
 ['frontend',/\b(?:frontend|front-end|react|vue|svelte|angular|css|componentes web|javascript no navegador)\b/,7],
 ['backend',/\b(?:backend|back-end|laravel|django|express|spring|fila\w*|worker\w*|servico de dominio)\b/,7],
 ['bug',/\b(?:bug\w*|erro\w*|error|falha\w*|defeito|crash|exception|excecao|corrig[aei]|corrija|fix|debug)\b/,6],
 ['test',/\b(?:teste\w*|test\w*|phpunit|jest|vitest|pest|prueba\w*|regressao|qa)\b/,6],
 ['design',/\b(?:design|wireframe|prototipo|layout|ux|ui|interface|uml|logo|favicon|identidade visual)\b/,6],
 ['plan',/\b(?:arquitetura|architecture|planejamento|planificar|planeje|arquitetural)\b/,6],
 ['review',/\b(?:revisar|review|revise|revisao|revision|code review)\b/,5],
 ['docs',/\b(?:documentacao|documentation|documentacion|readme|manual de uso|guia tecnico)\b/,5],
 ['implement',/\b(?:criar|crie|create|implemente|implementar|desenvolver|modifique|adicione|atualize|refatorar|refactor|melhore|melhorar|ajuste|reformule|redesign)\b/,2]
];
const COMPLEMENTS={product:['plan','design'],plan:['implement','review'],design:['frontend','accessibility'],frontend:['design','test'],backend:['database','test'],api:['backend','test'],mobile:['design','test'],data:['database','etl'],database:['data','review'],etl:['database','analytics'],analytics:['etl','design'],test:['bug','review'],review:['test','security'],bug:['implement','test'],security:['review','test'],accessibility:['design','frontend'],performance:['review','test'],devops:['deployment','sre'],deployment:['devops','sre'],sre:['devops','maintenance'],maintenance:['test','review'],support:['bug','docs'],marketing:['seo','design'],seo:['marketing','frontend'],docs:['product','review'],implement:['review','test']};
function route(question){const normalized=String(question||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const scored=RULES.flatMap(([id,rx,score],i)=>{const hit=normalized.match(rx);return hit?[{id,score,order:i,matched:hit[0]}]:[];}).sort((a,b)=>b.score-a.score||a.order-b.order);
 const primary=scored[0]?.id||'chat',collaborators=[...new Set([...scored.slice(1).filter(x=>x.score>=6).map(x=>x.id),...(COMPLEMENTS[primary]||[])])].filter(x=>x!==primary).slice(0,2);
 return {mode:'automatic',primary,collaborators,reason:scored.length?'Especialidade identificada pelo pedido.':'Conversa geral; nenhum especialista específico foi identificado.',matched:scored[0]?.matched||null};
}
module.exports={ROLES,ROLE_IDS,CATALOG,GROUPS,route};
