# Conversas, contexto e voz

Escolha um projeto e abra **Conversas**. O chat é o modo principal do Jubart Code.

## Compositor
Use **Enter** para enviar e **Shift+Enter** para quebrar linha. Escolha o provedor e ative uma equipe de agentes quando a tarefa exigir especialistas. O menu **/** lista comandos do aplicativo, como /plan, /code, /test, /build, /git, /skills, /memoria, /environment e /docs. Os atalhos não concedem acesso arbitrário ao terminal.

- **Anexar arquivo:** selecione referências do projeto. No painel Arquivos, expanda as pastas e use o clipe para anexar.
- **Imagens:** cole com Ctrl+V ou use Imagens e capturas. Até duas imagens por contexto; Codex, Claude Code e APIs vision-capable recebem imagens. Verifique o conteúdo antes de compartilhar.
- **MCP:** escolha uma conexão e o recurso de leitura; a disponibilidade depende das ferramentas e permissões.
- **Skills:** anexe instruções reutilizáveis.
- **Documentação:** /docs abre os guias; selecione um guia e adicione ao contexto da conversa. Para perguntas sobre o Jubart Code, o agente recebe automaticamente trechos pertinentes do guia instalado.

## Ditado de voz
Clique no microfone. Em Configurações → Voz, selecione API de transcrição compatível ou Whisper.cpp local com modelo .bin instalado. Grave, finalize e revise o texto reconhecido antes de enviar. O microfone não permanece ligado em segundo plano.

## Respostas e histórico
Acompanhe streaming, duração e atividade expansível. Ações concluídas e comandos são recolhidos; ações pendentes de autorização ficam identificadas. Você pode copiar, salvar como Skill, reutilizar um prompt, reenviar e renomear ou excluir uma conversa.

O painel lateral mostra arquivos em árvore, atividade e contexto. O modo foco recolhe os painéis laterais. Em Memória e economia de tokens, escolha o nível de compactação; o histórico original é preservado até uma exclusão solicitada.

Os modos de autorização não tornam o agente uma sessão de shell irrestrita. Consulte o guia de segurança.

### Compactação manual do contexto

Use **Compactar contexto**, junto ao compositor, ou digite `/compact` (`/compactar`). O curador local atualiza a memória e ativa Economia máxima apenas nesta conversa, sem usar um modelo de IA. O marcador no histórico apresenta a estimativa de redução e abre a consulta às mensagens originais. Os arquivos, recibos e mensagens permanecem intactos. A compactação vale para os próximos pedidos; aguarde a conclusão de uma execução ativa para compactar. Em Memória e economia de tokens, você pode alterar o modo ou solicitar um resumo adicional com IA.

### Continuidade entre mensagens e modelos

O curador local recompõe a memória a cada solicitação. Em conversas extensas, combina mensagens recentes, trechos antigos relevantes e um registro compacto de objetivos, requisitos, referências e recibos. Uma nova referência visual mantém a tarefa anterior como contexto, mas substitui a referência anterior; uma confirmação retoma somente a pendência correspondente. A memória acompanha a conversa ao trocar de provedor, sem chamar um modelo adicional para compactar. Os registros são históricos: não comprovam o estado atual de um arquivo nem concedem permissões. O histórico original não é removido. Referências históricas a imagens preservam o nome, não implicam envio automático de imagens removidas do contexto.


## Diagramas na própria conversa

Peça ao agente um fluxograma, MER, diagrama UML (incluindo sequência e atividade), processo ou modelo técnico. O orquestrador pode selecionar o especialista de design ou de dados. A resposta inclui um desenho vetorial nativo com nós, setas e rótulos; clique em um nó para consultar seus detalhes. Expanda o desenho ou exporte SVG, PNG e JSON. **Editar no design** salva uma versão no projeto para edição humana ou refinamento. Ao solicitar mudanças no diagrama, a conversa reaproveita os dados declarativos anteriores.

O cliente valida o esquema, os limites e as relações entre nós. O conteúdo gerado não é executado como HTML, SVG bruto, scripts ou comandos. Diagramas inválidos não são desenhados. A exportação e o salvamento exigem a escolha explícita do usuário.


### Formulários dinâmicos e recuperação

O especialista **Coleta de informações** pode produzir um formulário declarativo diretamente na conversa. Peça, por exemplo, “Crie um formulário dinâmico com o nome e o formato do documento”. Quando faltam informações essenciais, os agentes também podem solicitar campos de texto, texto longo, número, data, escolha e confirmação de uma opção. Preencha e selecione **Enviar respostas e continuar**: as respostas são validadas, registradas na conversa e encaminhadas ao provedor original. O formulário não solicita credenciais, não executa comandos e não concede permissões adicionais. Se a tarefa já tiver contexto suficiente, os agentes não precisam criar um formulário.

No modo automático local, uma falha temporária do provedor permite uma nova tentativa da consulta isolada, preservando os recibos de leitura e sem repetir operações. Cancelamento manual, falta de autorização e limites de cobrança não são reexecutados por essa recuperação. Ao esgotar a tentativa, a execução é marcada como falha, não como concluída. Confirmações curtas como “então faça os ajustes” retomam o objetivo pendente da mesma conversa.


### Git no painel lateral

Na guia **Git** do espaço do projeto, consulte a branch, os arquivos modificados, novos e excluídos e os arquivos já preparados no stage. Clique no arquivo para ver o diff textual; use + e − para preparar ou retirar alterações. O commit manual usa a sua mensagem. A opção **Commit com IA** gera a mensagem usando os nomes dos arquivos preparados e apresenta a confirmação do commit. Fetch consulta o origin; Pull só atualiza por fast-forward em um workspace limpo, e Push publica uma branch de trabalho revisada, sem force. A gestão completa de branches e PRs permanece disponível. Projetos SSH usam o terminal interativo; arquivos protegidos não são expostos pela consulta.


### Entrega automática de uma edição web

Ao pedir explicitamente uma alteração e a execução do resultado na mesma mensagem, o modo automático local habilitado aplica os arquivos autorizados e conduz os testes e o build já declarados pelo projeto à prévia HTTP. Os planos são registrados antes da edição, novamente conferidos antes de executar e não criam uma autorização permanente. O link aparece após verificação do resultado. Caso nenhum teste exista, ele aparece como não executado. Novos scripts, novos downloads de dependências e operações fora desse fluxo mantêm suas confirmações específicas. Em caso de erro ou cancelamento, a entrega não é apresentada como concluída. O modo de confirmação mantém sua revisão.


### Visão simples

A visão simples prioriza a conversa: projetos recentes acima das sessões, busca, filtros, descrições das últimas mensagens e estado dos agentes. O botão + do compositor reúne anexos, MCP, Skills, contexto, terminal, memória, comandos e ferramentas visuais. Os controles de modelo, autorização, envio e voz continuam visíveis. O painel Contexto apresenta o resumo da conversa, enquanto Arquivos, Atividade e Git continuam disponíveis. O switch do rodapé restaura a visão completa sem alterar o histórico ou a execução dos agentes.
