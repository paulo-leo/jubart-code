# Agentes, especialistas e Super Agente

## Equipes de agentes
Em Agentes, monte um pipeline de especialistas: planejamento, desenvolvimento, revisão, design, testes, bugs, documentação, produto, dados, banco, marketing, implantação e outros. Cada etapa pode utilizar um provedor diferente e um nome personalizado.

O modo sequencial compartilha resultados entre etapas; paralelo executa etapas independentes com concorrência limitada; colaborativo inclui uma síntese final. O pipeline padrão admite até quatro etapas por pedido e o executor limita a concorrência. A seleção automática de especialista classifica a tarefa quando nenhuma equipe é indicada.

## Histórico
Em Agentes → Em andamento e Histórico, filtre por projeto/estado. Pause após a etapa atual, retome ou interrompa. Clique no nome ou na coluna Agentes para ver avatares, modelos, estados, duração e etapas não iniciadas. O Resumo registra evidências na linha do tempo. A execução de uma conversa não prova a execução de todos os especialistas sugeridos.

## Super Agente
Abra Super Agente, ou /super. Descreva o objetivo, escolha o projeto local e provedores. O supervisor prepara um plano estruturado, distribui tarefas delimitadas e registra as entregas. Revise propostas de código, design, skills e automações. O supervisor não recebe shell irrestrito, não amplia permissões e não aplica alterações fora do escopo autorizado.

Em segundo plano, o estúdio pode manter tarefas ao ocultar a janela na bandeja quando habilitado. Encerrar o processo ou desligar a máquina interrompe a execução; não prometa continuação automática em outro computador.


## Skills de múltiplas origens

A pasta `.jubart/skills/<nome>/SKILL.md` não substitui as referências nativas.
Em projetos locais, o Jubart Code também descobre Skills em `.agents/skills`,
`.codex/skills`, `.claude/skills`, `.gemini/skills`, `.opencode/skills` e
`.github/skills`, além de guias como `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`
e `.github/copilot-instructions.md`. As convenções relevantes entram no contexto
dos agentes com limites de tamanho, alternância de origens e deduplicação.
Em **Projetos → Skills**, filtre por origem e consulte ou edite o Markdown
original do projeto. A revisão por IA gera uma proposta para comparação antes
da gravação confirmada. Arquivos pessoais continuam somente para consulta
quando habilitados na biblioteca; nunca são modificados por essa área.

É possível optar por incluir também Skills pessoais da pasta do usuário.
As referências do Codex ou Claude Code e de `.agents/skills` correspondentes
são fornecidas somente ao respectivo cliente nativo em execuções de um provedor.
Nenhuma configuração, token, script ou pasta simbólica é importada; referências
não concedem novas permissões. Não envie dados confidenciais em Skills.

## Ferramenta Python de análise de código

Quando o usuário pede explicitamente para analisar ou revisar o código de um projeto local com contexto habilitado, o Jubart Code executa uma análise estática antes da resposta do modelo. O agente também pode solicitar `diagnose` com `check: "analysis"` e um `path` relativo opcional. O Python recebe uma entrada JSON de arquivos textuais verificados e devolve JSON de métricas, linhas, linguagens e resultados de parsing. O AST de Python conta classes, funções e imports e detecta erros de sintaxe; o parser JSON verifica documentos JSON. Para outras linguagens são métricas textuais, não validação sintática.

A lista de entradas, resultado e limitações ficam nos recibos da atividade. O analisador não importa nem executa os arquivos analisados, não acessa SSH, não envia o texto integral ao modelo e não instala ferramentas. A amostra é limitada a 24 arquivos e 32 KiB por arquivo; arquivos protegidos ou sensíveis não são lidos. Se Python não estiver disponível no host, registre essa limitação sem inventar resultados.
