# Changelog

## [0.1.9] — Preview

- Amplia o banco de questões de 72 para 144, com alternativas equilibradas, distratores plausíveis e embaralhamento.
- Mostra acertos, erros e explicações imediatamente, sem confetes durante as perguntas.
- Compacta o resultado e a revisão das respostas, mantendo a revelação final, cronômetro e ranking.
- Inclui testes de regressão do quiz e da distribuição das alternativas.

## [0.1.8] — Preview

- Redesenha a visão simples: navegação de sessões, projetos recentes, descrições da conversa, chat com mais legibilidade e compositor compacto.
- Organiza ferramentas secundárias em menu acessível por teclado e acrescenta resumo da conversa no painel Contexto.
- Mantém a visão completa, os temas, os controles de autorização, os agentes e o painel Git.

## [0.1.7] — Preview

- Entrega web automática na mesma execução quando o usuário pede edição e execução: testes e build preexistentes, verificações HTTP e link final.
- Não repete confirmação para os planos locais explicitamente solicitados e inalterados; preserva revisão de novos scripts e tarefas fora do escopo.
- Corrige o status da entrega quando não concluída e permite validar novamente.

## [0.1.6] — Preview

- Guia Git no painel lateral do chat: branch atual, alterações e stage separados, diff textual, commits manuais e com IA, fetch, pull, push e histórico.
- Mostra arquivos adicionados, modificados e removidos; permite preparar exclusões já existentes, sem apagar arquivos.
- Mantém revisão explícita e as proteções das operações Git existentes.

## [0.1.5] — Preview

- Adiciona abertura direta do terminal integrado na visão do projeto, usando a pasta local ou a conexão SSH configurada, sem exigir conversa ou modelo de IA.
- Mantém acesso visível ao terminal e permite voltar à visão do projeto.

## [0.1.4] — Preview

- Formulários declarativos no chat, especialista de coleta de informações, validação dos campos e retomada da mesma conversa.
- Diferencia timeout de cancelamento; repete uma consulta isolada ao modelo em falha transitória no modo automático local, sem repetir operações.
- Marca sínteses complementares interrompidas como falhas e preserva o objetivo em confirmações informais.

## [0.1.3] — Preview

- Renderiza diagramas UML, MER e fluxogramas nativos no chat, com seleção de nós, expansão, exportação SVG/PNG/JSON e edição no Design.
- Preserva o contexto de refinamentos e retoma a conversa após a revisão de arquivos com recibos verificados.
- Simplifica a navegação com abas compactas, painel lateral de conversas, guia Conversas por projeto, guias responsivas e barra de status inferior.
- Melhora a rolagem durante respostas progressivas e a sinalização de agentes ativos.
- Ajusta o reconhecimento de pedidos informais de edição visual local, mantém verificações de arquivos e melhora diagnósticos de prévia e validação de entrega.

## [0.1.2] — Preview

- Substitui o cursor de streaming por uma baleia animada, com bolhas discretas e suporte a movimento reduzido.
- Mantém a animação contínua durante a chegada de novos trechos de texto.
- Valida automaticamente propostas autorizadas de JavaScript e JSON antes da gravação e tenta corrigir erros de sintaxe.
- Apresenta o resultado confirmado pelos recibos locais, com distinção entre arquivos gravados, prévia, testes e ações que ainda exigem autorização.

## [0.1.1] — Preview

- Corrige o caminho do auxiliar de terminal node-pty no macOS, evitando a duplicação de app.asar.unpacked.
- Garante permissão de execução de spawn-helper antes da assinatura.
- Melhora diagnósticos de empacotamento no GitHub Actions.

## [0.1.0] — Preview

Primeira versão pública do código-fonte do Jubart Code, sob a licença MIT.

- Estúdio desktop Electron com experiências de chat, código, terminal e prévia web.
- Integrações com clientes de IA locais e provedores configuráveis, orquestração de especialistas, contexto e registros de execução.
- Projetos, Git, testes, documentação, regras de negócio, design, mobile, Docker e integração opcional com Jubart Infra.
- Conexões MCP, SSH e colaboração Jubart Teams com controles de escopo.
- Temas, interface em português, inglês e espanhol, atalhos, busca e editor com abas.
- Laboratório de aprendizado visual de algoritmos e fundamentos de IA, com depuração, exportação de modelos didáticos e modo Questões.
- Questões com 72 perguntas, três níveis, rodada de 10 minutos, revisão final, animações e ranking local.
- Verificação de sintaxe e testes automatizados; instalação por código-fonte. Empacotamento Electron Builder e workflow de distribuição multiplataforma; validação de instalação em sistemas reais e assinaturas comerciais ainda pendentes.

As capacidades dependem do ambiente, dos clientes instalados, das permissões e das confirmações aplicáveis. Esta é uma versão Preview, não uma promessa de estabilidade de produção.
