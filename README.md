<p align="center">
  <img src="src/renderer/assets/whale.svg" alt="Baleia Jubart" width="112" />
</p>

<h1 align="center">Jubart Code</h1>

<p align="center"><strong>Da primeira ideia ao software em produção. IA para potencializar a engenharia, liberdade para construir do seu jeito.</strong></p>

<p align="center">IDE desktop independente · Agentes de IA · Código aberto · MIT</p>

O **Jubart Code** é um estúdio de engenharia de software criado por Paulo Leonardo Da S. Cassimiro ([GitHub](https://github.com/paulo-leo)). Foi projetado para reunir a inteligência dos modelos de IA, a capacidade criativa das pessoas e as ferramentas reais de desenvolvimento em um único ambiente.

## Por que o Jubart Code existe?

Criar software vai muito além de escrever linhas de código. É necessário compreender um problema, conversar com pessoas, registrar regras de negócio, planejar, projetar interfaces, desenvolver, testar, documentar, implantar e manter o sistema. Hoje, essas atividades frequentemente ficam espalhadas por editores, chats, terminais, ferramentas de design, APIs e painéis de infraestrutura. O contexto se perde entre ferramentas e o desenvolvedor acaba gastando energia repetindo trabalho, em vez de resolver problemas.

**O Jubart Code procura reduzir essa fragmentação.** Sua proposta é organizar o ciclo de engenharia em um espaço de trabalho colaborativo, no qual agentes especializados e pessoas compartilham contexto, evidências, projetos e resultados. O chat é a experiência principal, mas o código, o terminal e a edição humana continuam disponíveis.

## Uma IDE agnóstica de modelos

A ferramenta não pretende criar mais um modelo de linguagem. O Jubart Code é a camada de organização, contexto e ferramentas: pode aproveitar clientes como Codex e Claude Code, provedores de IA por API e modelos locais compatíveis. Escolher um provedor não deve significar ficar preso a ele.

| Da ideia à entrega | O que o estúdio reúne |
| --- | --- |
| Descoberta e planejamento | Regras de negócio, entrevistas, documentação, especialistas e Skills |
| Design e arquitetura | Diagramas, protótipos, wireframes e artefatos visuais |
| Desenvolvimento | Chat, editor de código, projetos, terminal, Git e testes |
| Integração e infraestrutura | MCP, conexões SSH, testes de API, Docker e plugin opcional [Jubart Infra](https://github.com/paulo-leo/jubart) |
| Colaboração | Agentes especializados, equipes, registros e fluxos de trabalho |
| Aprendizado | Algoritmos visuais, laboratório didático de IA e desafios gamificados |

Essas capacidades dependem da configuração do ambiente, dos modelos disponíveis, das permissões e das confirmações aplicáveis. A IA é uma facilitadora: não substitui a análise crítica, a responsabilidade técnica, os testes, a segurança ou a administração do ambiente.

## O projeto é seu também

O Jubart Code é um projeto de código aberto sob a [licença MIT](LICENSE). A visão do desenvolvedor é uma proposta, **não uma imposição de como você deve desenvolver software**.

Se você gosta da ideia, experimente, compartilhe feedback, abra uma [Issue](https://github.com/paulo-leo/jubart-code/issues) ou envie melhorias. Se não gostar de uma funcionalidade, do design, dos resultados ou da direção do projeto, você não precisa aceitar as decisões originais: **faça um fork, modifique o código e construa a sua própria versão do Jubart Code, do jeito que fizer sentido para você.** A licença permite usar, modificar e redistribuir o código próprio, inclusive comercialmente, preservando os avisos exigidos. Componentes e marcas de terceiros mantêm seus respectivos termos.

## Estado do projeto

Versão **0.1.1 — Preview**. O projeto está em desenvolvimento ativo, com instalação a partir do código-fonte. A distribuição é automatizada pelo GitHub Actions para Linux, Windows e macOS. Consulte [Releases](https://github.com/paulo-leo/jubart-code/releases) para baixar os instaladores assim que uma rodada de compilação e validação for concluída. A validação completa em sistemas reais e as assinaturas reconhecidas ainda estão em evolução. Consulte o [CHANGELOG](CHANGELOG.md), os [avisos de terceiros](THIRD_PARTY_NOTICES.md) e a [documentação](docs/guide).

## Baixar o aplicativo

Acesse [GitHub Releases](https://github.com/paulo-leo/jubart-code/releases). Os instaladores são gerados para x64 e ARM64:

| Sistema | Arquivo |
| --- | --- |
| Linux (Ubuntu/Debian e outros) | AppImage ou .deb |
| Windows | Instalador .exe |
| macOS | .dmg para Intel ou Apple Silicon |

O arquivo `SHA256SUMS.txt` permite verificar a integridade de cada download. As primeiras releases são Preview: os instaladores Windows não possuem certificado comercial e os pacotes macOS têm assinatura ad-hoc, sem notarização da Apple. Podem ocorrer avisos ou bloqueios dos mecanismos de proteção do sistema; não os desative. Git, Python, Docker, clientes de IA e SDKs são necessários apenas para os recursos que os utilizam.

Contribuidores: veja [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) para compilar e publicar versões.

## Executar

Requisitos: Node.js **22.12+** e npm. No Linux, o Electron requer as bibliotecas gráficas do sistema. No Windows e macOS, instale as dependências na própria plataforma.

```sh
git clone https://github.com/paulo-leo/jubart-code.git
cd jubart-code
npm ci
npm start
```

O launcher remove `ELECTRON_RUN_AS_NODE` herdado do VS Code para abrir o aplicativo gráfico corretamente.

### Ubuntu/Linux: erro de sandbox ao iniciar

Em sistemas com restrições de namespaces do AppArmor, o auxiliar fornecido pelo npm pode não ser aceito pelo Chromium. Se aparecer `SUID sandbox helper binary ... not configured correctly`, há uma configuração de desenvolvimento opcional:

```sh
npm run setup:linux-sandbox
npm run smoke
npm start
```

O comando procura um auxiliar Chromium já instalado pelo pacote do VS Code ou Google Chrome, verifica propriedade, permissões, diretórios e versão de API, e cria um link apenas dentro de `node_modules/electron/dist`. O binário npm original fica preservado como `chrome-sandbox.npm-original`. A compatibilidade deve ser conferida com o smoke após mudanças no Electron ou no auxiliar. O comando não usa sudo, não desativa o sandbox nem modifica o AppArmor. Se não houver um auxiliar compatível, solicite ao administrador a configuração do sandbox apropriada para o Electron. Após reinstalar as dependências, o ajuste poderá precisar ser repetido. Não execute o Electron como root nem desabilite seu sandbox.


## Documentação integrada

Abra **Documentação** no menu do Jubart Code ou use `/docs` no chat. Os guias locais em [docs/guide](docs/guide) explicam os conceitos, funções, configurações e limites do estúdio. A central funciona sem IA; os agentes recebem guias relacionados às dúvidas sobre o Jubart Code ou anexados explicitamente pelo usuário.

## Como começar

**Aprendizado:** monte algoritmos com blocos, edite JavaScript, TypeScript, Python ou Portugol, acompanhe o fluxo no depurador, explore fundamentos de IA e dispute desafios locais de 10 questões com cronômetro, pontuação, revisão e ranking. Os exercícios não dependem de serviços de IA.

1. **Novo projeto** cria uma pasta nova e README; **Abrir pasta existente** registra um projeto sem modificar seus arquivos.
2. Em **Integrações → Plugins nativos**, o Jubart detecta Codex e Claude Code no PATH, nos diretórios locais usuais e nas extensões oficiais do VS Code. Clique em **Conectar sessão local** para usar o login existente. Para outros modelos, abra **APIs e modelos** e cadastre um provedor de API. OpenAI, Anthropic, DeepSeek, Gemini, Ollama e APIs compatíveis com OpenAI têm presets. Descubra os modelos ou informe o identificador manualmente.
3. Abra uma conversa e escolha um modelo no compositor. Anexe somente arquivos que deseje compartilhar.
4. Em **Agentes**, organize Planejamento, Desenvolvimento e Revisão e escolha um provedor diferente para cada etapa. Ative Agentes no compositor para executar a sequência.
5. No modo **Código**, navegue pelas pastas recolhíveis, busque arquivos e use o editor CodeMirror com destaque de sintaxe, números de linha, busca (Ctrl/⌘+F), quebra de linha e rolagem independente. O indicador **Não salvo** acompanha as alterações; salve diretamente com Ctrl/⌘+S ou pelo botão Salvar. As propostas geradas pelo chat mostram o antes/depois e podem ser aplicadas uma a uma.
   - Use a aba **Pesquisa** para encontrar referências no conteúdo ou nomes de arquivos e pastas em todo o projeto. A busca local oferece filtros de pasta, maiúsculas/minúsculas e palavra inteira; os resultados levam à linha correspondente. Ctrl/⌘+P abre a busca rápida.
   - No editor, use Buscar e Substituir (uma ocorrência ou todas), e Ctrl/⌘+G para ir a uma linha. Configure os atalhos em **Configurações → Atalhos**. A pesquisa respeita as restrições existentes de arquivos protegidos, formatos textuais e limites de leitura; os resultados não são enviados aos modelos de IA.
   - Abra vários arquivos em abas independentes, arraste para reordenar ou mover entre painéis, divida à direita ou abaixo (até quatro painéis) e redimensione pelo separador. Cada arquivo mantém edição, histórico e rolagem durante a sessão. Fechar um painel reúne os arquivos em outro; fechar uma aba alterada oferece salvar, descartar ou cancelar. Ctrl/⌘+Shift+S salva todos os arquivos abertos. As abas ficam separadas por projeto.
6. No painel de contexto, execute consultas Git ou scripts test/build existentes com as autorizações exibidas.
7. Cadastre uma conexão Jubart ou MCP Streamable HTTP; no painel de contexto, vincule o projeto à instalação Jubart. Descubra o catálogo; escolha explicitamente um recurso de leitura para adicionar ao contexto do chat.

## Funcionalidades da versão 0.1.x

- Aplicativo Electron para Linux, Windows e macOS; validação gráfica feita no Linux.
- Conversas persistentes por projeto, novos chats, reutilização de prompt, interrupção, streaming de respostas.
- Editor CodeMirror com destaque de sintaxe PHP, JavaScript, TypeScript, HTML, CSS, JSON, Python, SQL, YAML, Markdown e outras linguagens; visualização, edição e propostas revisáveis.
- Plugins nativos Codex e Claude Code, reutilizando sessões locais (inclusive executáveis de extensões oficiais do VS Code), em modo textual isolado; provedores API OpenAI-compatible e Anthropic.
- Pipeline de até quatro agentes e duas conversas simultâneas, com fila e registro de estados.
- Integrações MCP, consulta de catálogo, recursos externos e leituras Jubart (conforme ferramentas e schema anunciados).
- Ferramentas locais de status Git, testes e build de scripts npm existentes, com confirmação nas tarefas que executam código.
- Histórico compacto de execuções e avatares marinhos originais por função, com animações distintas para execução, espera, conclusão e estados interrompidos. A rede de agentes mantém os nomes dos modelos e os recibos reais de atividade.
- Onze temas globais com prévias (seis escuros e cinco claros), mais tema personalizado com cores primária e de fundo, ajuste de contraste e configuração persistente em **Configurações → Geral → Aparência**. O editor, terminal, Markdown e interface mobile acompanham o tema global; a personalização específica do chat continua independente.

## Segurança e escopo

O processo principal controla filesystem, rede, execução de tarefas e armazenamento. O renderer não possui Node.js e usa uma API IPC explícita. Chaves ficam no `safeStorage` do Electron quando existe cofre seguro; caso contrário, apenas na memória da sessão. Não são enviadas ao modelo. Não são lidos arquivos .env, chaves privadas ou pastas ocultas pela interface do agente. O usuário seleciona arquivos/recursos de contexto e autoriza a aplicação de propostas.

A execução de scripts locais exige confirmação, pois scripts do projeto são código executável. Não há ferramenta de shell irrestrita, execução de SSH ou automação de alterações administrativas remotas. O pipeline não aplica código sozinho. O MCP externo anuncia ferramentas e recursos, mas a lista de ferramentas não é uma autorização de execução. A infraestrutura Jubart é consultada em modo leitura; deploy/alterações administrativas não estão integrados nesta primeira versão.

Os estados são registrados localmente em `app.getPath('userData')`. Execuções interrompidas pelo fechamento do aplicativo não são retomadas automaticamente.

## Testes

```sh
npm run check
npm test
npm run smoke
npm run smoke -- --smoke-workspace
```

O smoke usa armazenamento isolado e dados de teste. Nenhuma credencial, modelo ou infraestrutura real é usada pelos testes.

## Estrutura

- `src/main.cjs`: processo Electron, janela e operações IPC.
- `src/preload.cjs`: bridge isolada entre interface e processo principal.
- `src/core/`: projetos, histórico, credenciais, provedores, MCP, orquestração e tarefas.
- `src/core/plugins/`: catálogo integrado, descoberta e adaptação segura dos clientes nativos.
- `src/renderer/`: interface original Chat/Código, integrações e agentes; editor CodeMirror empacotado localmente com `npm run build:editor`.
- `test/`: testes automatizados.
- `docs/architecture.md`: arquitetura e próximos passos.

Código próprio sob a [licença MIT](LICENSE); componentes e marcas de terceiros seguem seus respectivos termos. Consulte [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).


## Estúdio de desenvolvimento ampliado

- **Chat**: Markdown completo com tabelas, títulos, listas, citações, links controlados e sintaxe em blocos de código. Aparência persistente (tema, cor própria, oito animações, intensidade, velocidade e halo de processamento), menu de comandos `/`, biblioteca de Skills, imagem colada com Ctrl+V, imagens e capturas anexáveis mediante confirmação. Imagens são encaminhadas aos modelos com visão pelo Codex nativo (PNG temporário), Claude Code nativo (entrada stream-json) ou APIs compatíveis; não é necessária uma chave adicional para sessões nativas.
- **Terminal**: modo Terminal e painel dentro do chat, com xterm.js e sessões interativas locais/SSH. Cores ANSI/256 cores e truecolor, shell interativo, fonte monoespaçada e tamanho persistente de 10 a 26 px (A− / A+; Ctrl++ / Ctrl+- e Ctrl+0). O host é validado na primeira conexão; os perfis aceitam senha, chave privada ou agente SSH e guardam credenciais no cofre do sistema (ou somente em memória). Sem senha cadastrada, o terminal usa OpenSSH interativo. O agente não controla o shell. No POSIX, se o módulo opcional node-pty não estiver disponível, o relay usa Python 3 da máquina. No Windows, o módulo nativo é necessário.
- **Navegador**: prévia HTTP/HTTPS integrada com sessão isolada, captura da página, sem compartilhamento de cookies do navegador pessoal. Recursos de câmera, microfone, acesso a arquivos e download automático estão bloqueados.
- **Design**: briefing, paleta, galeria de capturas de tela/janelas, importação PNG/JPEG/WebP e exportação PNG. Capturas permanecem locais até anexar explicitamente à conversa e enviar a mensagem.
- **Skills & templates**: biblioteca reutilizável, salvar respostas como Skill; papéis de planejamento, implementação, revisão, design, testes e documentação.
- **Agentes**: etapas sequenciais compartilham resultados; etapas paralelas trabalham independentemente, até duas por conversa de cada vez. Propostas ainda são revisadas pelo usuário.
- **Automações**: receitas salvas, com tarefa e equipe; executadas sob demanda em uma nova conversa, sem cron ou execução com o aplicativo fechado.
- **Plugins**: criar, exportar e importar JSON versionado `jubart-code-plugin`, com Skills e templates. Importação e adição de conteúdo requerem revisão. Não carrega código de terceiros ou segredos.
- **SSH**: cadastro de host, usuário, porta, pasta inicial e método de autenticação. Abra o terminal manual, edite um projeto remoto via SFTP ou consulte a saúde do host com operações somente leitura.

```sh
npm run build:editor
npm run build:terminal
npm run build:markdown
npm run check
npm test
npm run smoke -- --smoke-workspace
```

O smoke verifica também as categorias de ferramentas, menu de comandos, animação, terminal PTY e captura de uma página HTTP de teste na máquina. Não abre conexões SSH reais nem consome créditos de modelos.


## Entrega de software com Jubart

Abra **Entrega** no menu do projeto ou use os atalhos `/deploy` e `/pr` no chat.

1. Cadastre uma URL/chave MCP ou importe o código/JSON oficial do Jubart. Vincule a instalação ao projeto.
2. Consulte a instalação: ferramentas anunciadas, guia, contexto e ajuda CLI. O cliente apresenta as aplicações e as permissões efetivamente concedidas.
3. Selecione uma aplicação e vincule-a ao projeto. Consulte a pasta real no host. Para cadastro de uma nova aplicação, `application.create` permite preparar `app create ... --save-only`; para aplicar o cadastro e runtime, `application.apply` permite preparar `app apply APP`.
4. Revise a prévia emitida pelo servidor. A execução exige confirmação e usa seu planId e UUID por intenção. O recibo é armazenado e acompanhado por operation_status; após resultado incerto, consulte o recibo antes de outra intenção.
5. Em **Git e Pull Requests**, consulte o status local, crie branch, confirme um commit somente dos arquivos já preparados no stage, publique uma branch de trabalho e abra um PR. O GitHub CLI (`gh` com login existente) permite criar o PR diretamente. Sem gh, abra o formulário de comparação do GitHub. Nenhum force push ou merge é feito.

**Limite importante:** o MCP aplica configurações da aplicação no destino; não envia automaticamente os arquivos locais nem executa git pull. Disponibilize o código no diretório do Linux Jubart por um fluxo de entrega autorizado (Git/CI ou terminal SSH interativo) antes de aplicar. A aplicação do runtime pode reconstruir o container e atualizar o proxy. O client não concede permissões a si mesmo. A implantação não é testada contra containers reais durante o desenvolvimento.


### Catálogo de IA e clientes locais

As marcas originais de Codex/OpenAI, Claude Code, DeepSeek, Gemini, OpenCode, OpenRouter e Ollama são armazenadas localmente, com variantes quando disponíveis. Consulte `src/renderer/assets/providers/ATTRIBUTION.md`.

- **Plugins de chat nativos:** Codex e Claude Code reutilizam seus logins locais.
- **OpenCode:** detecta o executável instalado e permite abrir sua sessão interativa no terminal do projeto. Para participar do chat/agentes, configure OpenCode Models ou OpenCode Go pela API oficial. Não se exporta o login local.
- **APIs:** OpenAI, Claude, DeepSeek, Gemini, OpenCode Models/Go, OpenRouter, Mistral, Groq, Grok, Ollama e endpoints personalizáveis. Protocolo Chat Completions, Responses ou Messages; para o catálogo OpenCode, a seleção de modelo identifica o protocolo anunciado automaticamente.
- Chaves continuam no armazenamento protegido. Nenhum modelo é declarado conectado só por estar listado no catálogo.

### Centro de acompanhamento do projeto

Selecione um projeto na barra lateral ou abra **Projetos**. As abas mostram atividade de etapas concluídas nos últimos sete dias, o fluxo dos agentes por execução, as transferências de contexto, os eventos de Git e entrega e os recibos de testes/builds. Configure até quatro agentes nomeados por projeto, com funções e provedores independentes. O modo colaborativo executa as contribuições iniciais em paralelo (até duas de cada vez) e envia os resultados concluídos ao último agente para síntese. O modo sequencial entrega os resultados às próximas etapas e o paralelo independente não compartilha respostas.

Os testes usam scripts declarados no `package.json` ou `composer.json` (testes PHP), confirmados antes da execução. A aba separa propostas dos agentes de resultados observados, registra comando, saída, estado, código de saída quando disponível e duração. A linha do tempo consulta até 40 commits do HEAD local; PRs remotos exigem consentimento e GitHub CLI autenticado. Os resumos podem ser registrados localmente ou elaborados por um modelo escolhido com os dados da execução.

Ao fechar a janela com agentes ativos, **Execução em segundo plano** mantém o processo Electron em execução na bandeja (se a bandeja estiver indisponível, a janela é minimizada). Reabra pelo ícone ou iniciando o aplicativo novamente. Pausar espera a etapa ou lote atual terminar; retomar não repete etapas concluídas. Ao encerrar o processo ou desligar o computador, tarefas pendentes são marcadas como interrompidas na próxima abertura, sem repetir ações ou chamadas automaticamente.

### Mobile Studio, Design & Modelagem, Regras e Bugs

- **Mobile:** detecta Android Emulator e ADB em SDKs instalados localmente, lista AVDs e emuladores disponíveis e inicia o dispositivo escolhido. No macOS, detecta dispositivos iOS do Xcode e abre Simulator. Instale APKs ou bundles `.app` compilados mediante seleção do pacote e confirmação do destino virtual. O Jubart Code não instala o SDK, não publica aplicativos e não emula iOS no Linux/Windows. A prévia responsiva usa o navegador isolado, não o runtime nativo do Android/iOS.
- **Design:** crie MER, UML, fluxogramas, wireframes e protótipos navegáveis. O agente produz um contrato JSON declarativo versionado (`jubart-design`), validado antes de renderizar. As telas aceitam campos ilustrativos e botões de navegação; não executam HTML ou JavaScript gerado pelo modelo. Importe ou cole imagens na janela de geração: use Codex, Claude Code ou um provedor API com suporte à visão. Aprove a versão mais recente para solicitar construção ou atualização do aplicativo, revise as propostas de arquivos e aplique explicitamente.
- **Regras de negócio:** registre descrição, critérios de aceitação, decisões e histórico por projeto. Discuta com a equipe, aprove ou reabra a regra. Selecione regras aprovadas como referências em design, implementação e correção.
- **Bugs:** mantenha descrição, passos de reprodução, impacto, critérios, discussão e correções propostas. Revise e aplique os arquivos na própria área; execute o script de teste declarado no projeto com autorização. Os recibos ficam vinculados ao bug e ao laboratório de testes. A resolução exige um teste bem-sucedido após a última revisão e a confirmação humana do comportamento corrigido; não confunda teste aprovado com garantia universal de correção.

### Menu lateral e integração desktop

O menu padrão é compacto, com Conversas, Projetos e Agentes. Abra **Configurações → Menu lateral** para escolher atalhos, visualizar a prévia, salvar ou restaurar o padrão. As áreas não fixadas continuam acessíveis em **Mais ferramentas**, e Conversas e Configurações permanecem disponíveis. A seleção é persistida no workspace local.

O aplicativo usa um cabeçalho Jubart integrado com logo, nome, ferramentas do contexto e três controles coloridos de janela. As áreas livres permitem arrastar a janela pelo sistema operacional; minimizar, maximizar/restaurar e fechar continuam usando as operações nativas do Electron. No Windows e Linux a barra de menu padrão do Electron é removida; no macOS o menu fica na barra global do sistema. No Linux, para registrar o ícone e a entrada do Jubart Code no lançador de aplicativos, execute `npm run install:desktop` uma vez na pasta do projeto. O registro é somente do usuário, não precisa de sudo e usa a identidade `io.github.paulo_leo.JubartCode`. Após mover o checkout, execute o comando novamente. No macOS o ícone do Dock é configurado na execução; no Windows a janela usa o ícone e o identificador do aplicativo. A distribuição de instaladores nativos continua sendo uma etapa separada.

### Plugin nativo oficial: Jubart Infra

O desenvolvimento não depende da infraestrutura Jubart. O plugin **Jubart Infra** vem pré-instalado e ativado, com componentes portáteis do checkout local do Jubart Connect 0.23.18 (licença MIT preservada em `src/core/plugins/jubart/connect/LICENSE`). Abra **Plugins → Jubart Infra**, ou use **Mais ferramentas → Jubart Infra**. Também pode fixá-lo pelo menu lateral.

O plugin oferece cadastro/importação de conexões existentes, descoberta de tools/schemas, guide/context, consultas de serviços, aplicações, rede, armazenamento, bancos, backups, automações, PHP, imagens, monitoramento SSE e incidentes. A CLI usa comandos estruturados anunciados, nunca shell de agente; SQL utiliza a política somente leitura do servidor e recibos associados à conexão. A administração usa prévias, confirmação explícita e acompanhamento por UUID/recibo. Atualização/rollback MCP dependem das ferramentas e permissões disponíveis. Logs, resultados e documentos são tratados como dados não confiáveis.

A instalação distingue Linux local, macOS/OrbStack, Windows/WSL2 e servidor Linux SSH. O catálogo consulta as origens oficiais do GitHub e Docker Hub. O procedimento reaproveita os instaladores do Connect, exige uma verificação bem-sucedida da configuração e autorização específica antes de instalar. Autenticação remota automática usa agente SSH ou chave privada com identidade do host previamente confirmada. O acesso por senha permanece no terminal manual. A instalação não sobrescreve diretórios existentes e não executa operações reais durante testes de desenvolvimento. Para acessar painel remoto privado, utilize túnel SSH autorizado.

Desativar o plugin suspende o monitoramento e bloqueia suas operações/consultas, sem desinstalar o Jubart, apagar credenciais ou remover projetos. O editor, chat, Git/PR, modelos, testes e MCP externos continuam disponíveis. A interface é própria do Electron: não exige VS Code nem carrega as APIs da extensão. Também é possível localizar uma instalação existente, verificar o painel local, abrir terminal e iniciar o fluxo interativo oficial de troca de usuário/senha. No Linux o .env é aberto no editor do sistema sem exposição à IA. Os fluxos portados são validados por fixtures; funções específicas do VS Code não são carregadas neste plugin.

A prévia responsiva do Mobile Studio oferece **Soltar janela**, **Maximizar** e **Ancorar**. A mesma sessão de navegação é movida entre o painel e uma janela nativa redimensionável, sem recarregar o aplicativo. A janela pode permanecer aberta durante uso do chat/editor/navegador; a prévia mobile e o navegador comum têm sessões isoladas entre si. Em telas grandes os formatos simulados são centralizados. No Wayland, a janela é vinculada à janela principal (a fixação sobre outros aplicativos depende do compositor); em plataformas compatíveis, o botão de fixação permite alterar o modo sempre no topo. Fechar a janela flutuante devolve a prévia ao painel.

## Jubart Teams

Plugin nativo opcional para equipes P2P, convites de uso único, aprovação, arquivos compartilhados revisionados, chat, presença e visibilidade dos agentes. Consulte [Jubart Teams](docs/JUBART_TEAMS.md) para configurar a colaboração e entender o escopo e as limitações.

## Idiomas da interface

O idioma padrão do Jubart Code é **Português (Brasil)**. Em **Configurações → Geral → Idioma**, escolha português, inglês ou espanhol. A preferência é salva localmente e a interface é atualizada sem reiniciar o aplicativo.

Os catálogos ficam em `src/renderer/locales/pt-BR.json`, `en-US.json` e `es.json`. As chaves usam o texto base em português; os valores contêm a mensagem localizada. Para alterar uma tradução, edite os três catálogos quando necessário e execute:

```sh
npm run build:locales
npm test
```

As traduções são carregadas de arquivos empacotados, sem serviços de tradução externos. O idioma da interface não altera caminhos, código, comandos, credenciais, mensagens já existentes, resultados de IA ou dados recebidos dos servidores. Textos externos permanecem no idioma de origem; mensagens que ainda não possuem tradução usam o português como fallback.

Ao anexar uma imagem ao chat, o Jubart Code exibe uma confirmação própria com prévia da imagem. Marque **Não perguntar novamente** e confirme para pular apenas esse aviso nos próximos anexos. Para reativá-lo, abra **Configurações → Geral → Confirmações** e habilite a confirmação de anexos ou use **Restaurar confirmações**. A preferência não envia imagens automaticamente e não desativa confirmações de outras operações.


## Estúdio Visual: colaboração humana e IA

Em **Design & Modelagem**, escolha **Criar com IA** (fluxo principal) ou **Criar manualmente**. O botão **Editar eu mesmo** abre um editor visual para MER, UML, fluxogramas, wireframes e protótipos, inclusive para versões geradas pelos agentes. Edite elementos e relações, organize diagramas arrastando os elementos, configure telas, componentes, navegação, cores e layout, com prévia em tempo real e desfazer/refazer.

**Salvar versão** registra uma nova revisão humana; **Salvar e continuar com IA** usa essa revisão como referência explícita na solicitação de refinamento. O resultado do agente permanece uma proposta até ser salvo pelo usuário. Cada versão indica sua origem e preserva as versões anteriores; uma nova revisão exige nova aprovação antes de construção. Resultados desatualizados não substituem silenciosamente a versão atual. O editor trabalha com o contrato declarativo de design e não executa HTML/JavaScript arbitrário. Rascunhos não salvos permanecem em memória enquanto o aplicativo estiver aberto.

### Projetos remotos por SSH (Jubart Code)

Em **Conexões SSH**, cadastre um perfil com senha (padrão), chave privada
(com frase secreta opcional) ou agente OpenSSH. A chave é lida somente no
processo principal para autenticar; o caminho, senha e frase secreta ficam no
cofre do sistema, ou somente em memória quando o cofre não está disponível.
A primeira conexão exige a confirmação do fingerprint SHA-256 do host; se
mudar, a conexão é bloqueada. Confirme a identidade com o administrador.

- **Conectar**: abre um terminal interativo manual no diretório inicial.
- **Abrir projeto**: registra a pasta Linux remota e habilita leitura, busca,
  edição e gravação de arquivos de código por SFTP; não copia todo o projeto.
  O editor limita a leitura a arquivos textuais autorizados, evita links
  simbólicos e arquivos sensíveis, verifica o hash antes de gravar e usa
  substituição atômica quando suportada pelo servidor. Para arquivos novos,
  use uma pasta já existente.
- **Diagnóstico do host**: coleta sistema, tempo de atividade, memória e
  disco com consultas fixas somente leitura. O resultado pode ser revisado e
  anexado à conversa do projeto remoto.
- **Chat e agentes**: selecionam arquivos remotos como referências e propõem
  alterações revisáveis. A IA não recebe senha, chave ou acesso ao terminal.
  Comandos Git, builds e testes no host remoto podem ser executados pelo
  usuário no terminal SSH; ferramentas de execução local não são usadas no
  caminho remoto.

Use uma conta SSH de privilégios mínimos e uma pasta específica de projeto.

### Regras gerais e ações dos agentes

Em **Configurações → Agentes IA**, selecione estilo objetivo (padrão), resumido,
equilibrado ou detalhado, escreva regras gerais de engenharia e configure a
seleção automática de especialistas. A equipe escolhida explicitamente sempre
prevalece. As preferências valem em todos os modelos e nas próximas mensagens.

O contexto local opcional identifica tecnologias, presença de scripts e
marcadores reais do projeto, sem compartilhar manifestos completos ou segredos.
O modo de autorização pode ser definido globalmente ou por conversa. No modo
automático, com o escopo local autorizado, o Jubart Code prepara seletivamente os arquivos de apresentação relevantes antes de consultar a IA. O modelo utiliza o protocolo de ações estruturadas; falhas de formato recebem tentativas limitadas de correção com diagnóstico. O cliente grava arquivos novos solicitados e alterações de apresentação autorizadas somente quando os hashes ainda correspondem aos arquivos lidos; registra os recibos e distingue leitura, proposta, gravação e verificação. Não abre shell automaticamente. Propostas de equipe e operações fora desse escopo permanecem sujeitas a revisão.
No modo de confirmação, o chat mostra cartões para inspecionar, consultar Git,
anexar arquivos específicos, executar os testes ou realizar build. O executor deriva os comandos das
capacidades reais do projeto, não de texto livre do modelo, e revalida a prévia
antes de executar. Testes, builds e mudanças fora do escopo autorizado continuam sujeitos a
confirmação explícita. Quando um projeto PHP não tem script test, um runner
Laravel/PHPUnit local verificável pode ser oferecido após confirmação. Ações,
estado, saídas e recibos reais permanecem na conversa e no histórico de testes.

### Orquestrador da conversa

O modo automático selecionado na conversa permite ler e editar arquivos de apresentação seguros da pasta do projeto quando o pedido visual é explícito; não depende de campos legados de autorização extra. Operações externas e outros escopos continuam separados. Ao confirmar a continuação de uma edição pendente, o Jubart reaproveita propostas com recibos de leitura e hashes ainda válidos, sem consultar novamente o modelo.

Com a seleção automática de especialistas habilitada, o Orquestrador local
considera o objetivo atual, recibos de arquivos e ações concluídas ou pendentes
na conversa selecionada. Pedidos simples continuam usando uma única chamada de
modelo. Pedidos locais com etapas explícitas de planejamento, design,
implementação ou validação podem receber até duas contribuições consultivas,
seguidas pelo especialista responsável pela entrega. A coordenação não delega
comandos livres nem amplia permissões: apenas a etapa de entrega utiliza o
executor existente dentro do escopo já autorizado. Especialistas consultivos
não executam ações. O provedor selecionado na conversa é usado por padrão; equipes
manuais preservam os modelos definidos pelo usuário. O botão **Orquestrador**
mostra decisões, agentes realmente chamados, status e recibos da entrega.

### Catálogo de design, JSON e compartilhamento P2P

O estúdio visual oferece 20 tipos de artefatos, com categorias, finalidade,
exemplos visuais e a opção de usar o exemplo como rascunho manual: MER, os 14
tipos de diagramas UML, fluxograma, processo BPMN simplificado, desenho livre,
wireframe e protótipo. As notações são representações visuais do estúdio, não
um validador formal de UML/BPMN. Diagramas de sequência usam participantes,
linhas de vida e a ordem das mensagens; os demais modelos usam formas e
relações editáveis. O desenho livre aceita traços delimitados no canvas.

Uma versão salva pode ser exportada em JSON (formato `jubart-design`, versão
1). A importação aceita o pacote ou um artefato JSON v1 e cria uma nova cópia
versionada; o original não é substituído. Agentes recebem um exemplo do tipo,
o contrato validado de formas, relações e traços e a versão de referência.

Em uma sessão ativa do Jubart Teams, o anfitrião ou um participante com
permissão de desenvolvimento pode publicar explicitamente uma versão salva.
A aba **Designs** lista as versões compartilhadas; participantes autorizados
podem visualizar e importar cópias em seus projetos. O conteúdo é transferido
pela mesma conexão P2P autenticada, sem servidor central. A publicação é um
snapshot, não coedição simultânea: participantes editam suas cópias e podem
publicar outra versão. A publicação não inclui automaticamente arquivos do
projeto, credenciais ou conversas. Encerrar a sessão remove o catálogo
temporário; cópias já importadas ficam preservadas.

### Criação visual com IA

Abra **Design & Modelagem → Criação visual com IA**, use o atalho de brilho no cabeçalho do chat ou digite `/image`. Crie um canvas para logotipo, ícone/ilustração ou GIF; escolha um modelo configurado, descreva a composição e acompanhe a geração. O resultado validado aparece como uma nova versão editável. As camadas podem ser ajustadas manualmente (formas, posições, cores, opacidade, texto e movimento) e refinadas com IA.

Exportações: PNG com transparência, SVG estático para arte vetorial, GIF animado em loop (até 384 px no lado maior, paleta de 256 cores) e JSON editável `jubart-graphic` v1, também importável. O canvas usa geometria declarativa produzida pelos modelos de texto existentes; não é um gerador de fotografias por difusão. Não executa scripts, comandos ou código do modelo.

### Super Agente · objetivos de engenharia

Abra **Super Agente** no menu lateral, no atalho do chat ou pelo comando `/super`. Escolha um projeto local (novo ou existente), escreva o objetivo e selecione os modelos já configurados. O supervisor prepara um plano estruturado com até seis tarefas, distribui especialistas entre os provedores escolhidos, executa até duas tarefas independentes em paralelo e repassa os resultados das dependências. A linha do tempo registra planejamento, execução e síntese final; a missão pode ser pausada entre etapas ou cancelada. Com a preferência de atividades em segundo plano habilitada, fechar a janela não encerra a missão; encerrar o processo interrompe-a e não repete operações automaticamente.

O supervisor prepara alterações de código, propostas de teste, documentação, protótipos, gráficos, skills e automações reutilizáveis. O painel da missão permite revisar código e salvar entregas; arquivos existentes precisam ter sido lidos na tarefa e passar pela conferência de revisão. Testes, builds, alterações de código e outras ações com efeitos no ambiente exigem aprovação; automações salvas são templates sob demanda, não processos autônomos. Não é concedido shell irrestrito, acesso SSH ou implantação automática.

Projetos novos incluem `.jubart/skills/`. O painel **Skills do projeto** permite criar, editar e habilitar o compartilhamento de referências locais com os agentes:
```text
.jubart/
  skills/
    arquitetura/
      SKILL.md
```

As skills são dados textuais limitados, sem acesso a segredos ou autorização para executar comandos; alterações são revisadas, e caminhos com links simbólicos são bloqueados. Projetos existentes podem habilitar a leitura pelo painel.

### Infraestrutura Docker por projeto

Abra **Docker** no menu ou digite `/docker` no chat. O estúdio é independente do plugin Jubart Infra e separa Motor local (todos os recursos do motor), Infraestrutura do projeto (arquitetura e IA, serviços, redes, volumes, variáveis protegidas e operações) e Arquivos.

Na aba Containers do motor local, ações individuais de iniciar, parar, reiniciar,
pausar, retomar e remover containers parados ficam disponíveis conforme o estado
observado. A operação valida a identidade do motor e o ID completo antes e depois
da ação. Parada, reinício, pausa e remoção exigem confirmação; remoção não utiliza
force nem elimina volumes ou imagens. A interface atualiza o inventário e mostra
o resultado ou uma incerteza quando não foi possível verificar o estado.


Na aba **Arquivos**, importe um `infrastructure.json` ou um `compose.yaml` / `compose.yml` compatível, revise a prévia e confirme a substituição do rascunho. A importação aceita apenas o subconjunto Compose suportado pelo editor (portas explícitas em 127.0.0.1, volumes nomeados, dependências, redes bridge e variáveis sem credenciais); campos incompatíveis são rejeitados. Exporte YAML ou JSON individualmente, ou o pacote de implantação em uma nova pasta. Nenhum container é iniciado ao importar.

- **Linux:** Docker Engine e Compose v2 locais (socket Unix padrão).
- **macOS:** Docker CLI e contexto local OrbStack, sem alterar o contexto global.
- **Windows:** selecione uma distribuição WSL2 com Docker Engine e Compose v2 disponíveis; o projeto deve estar no disco Windows montado ou na própria distribuição.
- **IA:** descreva a infraestrutura; o arquiteto propõe um manifesto estruturado, com suporte a imagens, Dockerfile local, dependências, portas locais, redes bridge e volumes nomeados. O Super Agente também pode preparar entregas Docker para revisão.
- **Manual:** cadastre serviços e recursos, configure referências protegidas e inspecione o Compose antes de aplicar.
- **Operações:** após verificar o motor, aplique, inicie, pare, reinicie ou consulte logs do escopo Compose exclusivo do projeto. O manifesto é validado antes de aplicar. Alterações de runtime exigem aprovação. Não há shell arbitrário, acesso remoto, remoção de volumes ou portas públicas automáticas.
- **Exportação:** salva um novo diretório com `compose.yaml`, `.env.example`, `infrastructure.json`, `DEPLOY.md` e, quando existe configuração de build validada, Dockerfile e .dockerignore. O pacote não inclui segredos ou dados dos volumes. Revise a publicação de portas/TLS, backups e credenciais antes de implantar em produção. A execução local não comprova disponibilidade em produção.

A infraestrutura local precisa estar previamente instalada. Exportar ou importar não implanta o projeto. Os valores protegidos são guardados pelo mecanismo seguro do sistema (ou somente na sessão quando indisponível). O manifesto utiliza referências `JUBART_DOCKER_SECRET_*` para os valores que serão fornecidos ao Docker.

### Central de notificações

O sino no cabeçalho mostra a quantidade de notificações não lidas. A central registra transições reais de execuções de IA, especialistas, missões do Super Agente, testes/builds, operações Docker, entregas e eventos registrados pelo projeto. O histórico local retém até 500 avisos, com filtros por projeto/categoria, marcação individual ou em massa e remoção de avisos já lidos. Abrir um aviso direciona à conversa, missão, testes ou área de gerenciamento correspondente. Eventos antigos não são recriados ao migrar uma instalação.

Em **Configurações → Geral → Notificações**, escolha se deseja receber avisos do sistema quando a janela estiver em segundo plano, e se também deseja ser avisado do início das tarefas. O histórico interno permanece ativo. O aviso do sistema não inclui código, logs, credenciais nem o objetivo da tarefa; os detalhes ficam na central.

### Ambiente do projeto · jubart.json

Cada projeto novo tem `jubart.json` na raiz. Ao abrir um projeto existente, o Jubart Code cria esse arquivo somente quando ausente, sem substituir nenhuma configuração. Arquivos inválidos são preservados para edição manual.

Acesse **Projetos → Ambiente** ou use `/environment` no chat. Configure o tipo de aplicação, destino de execução, porta local da prévia, indentação e caminhos de ferramentas por sistema operacional. Exemplo mínimo (os demais campos são preenchidos pelo editor de configuração):

```json
{
  "version": 1,
  "projectType": "php",
  "execution": "local",
  "server": { "protocol": "http", "host": "127.0.0.1", "port": 8000 },
  "editor": { "tabSize": 4, "insertSpaces": true },
  "toolchains": {
    "linux": { "runtimes": { "php": "/usr/bin/php" } },
    "win32": { "runtimes": { "php": "C:\\\\php\\\\php.exe" } },
    "darwin": { "runtimes": { "php": "/opt/homebrew/bin/php" } }
  }
}
```

O arquivo pode descrever PHP, Node/npm, Composer, Python, Java, Go, Flutter e Dart, além de Android SDK, Emulator, ADB, AVD preferido, Xcode (DEVELOPER_DIR), xcrun e Simulator preferido. Caminhos são específicos de cada máquina; revise-os ao compartilhar o repositório. Não inclua senhas, chaves nem tokens. O tipo de projeto e portas explicitamente declaradas em manifestos simples são detectados sem executar programas.

A prévia usa a porta local configurada; a porta não comprova que exista um servidor ativo. O editor usa a indentação declarada, os agentes recebem contexto do arquivo se o contexto do projeto estiver habilitado, e as tarefas de teste/build existentes usam os runtimes PHP, npm e Composer configurados após confirmação e revalidação. Um destino Docker/WSL2/OrbStack/SSH não autoriza executar um teste no host incorreto. O terminal com ambiente é opcional e revisa os diretórios que serão incorporados ao PATH. Caminhos personalizados de SDKs exigem autorização antes de serem usados; a alteração do arquivo ou das ferramentas invalida a autorização. O arquivo não concede execução arbitrária nem instala dependências.

### Regras de negócio, entrevistas e documentação

A área **Regras de negócio** reúne quatro guias: Regras, Entrevistas, Linha do tempo e Documentação. As regras permitem classificação geral, setor e decisão sobre implementação. As entrevistas registram assunto, nome e função do entrevistado, setor, método, data/hora, resumo, fluxo atual, constatações, próximos passos, necessidade de implementação e vínculos com regras. As revisões e anexos aparecem na linha do tempo.

É possível referenciar arquivos textuais do projeto ou importar cópias privadas de documentos e imagens (até 10 MiB por arquivo). Textos e conteúdo textual extraível de Office/ODF podem entrar no contexto selecionado; PDF, imagens e formatos sem texto extraível ficam disponíveis como anexos humanos, com síntese textual opcional. A extração não preserva layout, fórmulas ou conteúdo de imagens. Os anexos não são executados nem enviados automaticamente aos modelos.

Gere resumos executivos, especificações de requisitos, documentação do sistema e documentação de processos com a IA selecionada, utilizando regras, entrevistas, anexos escolhidos e até seis arquivos técnicos do projeto. Salve e refina versões ou escreva documentos manualmente; a exportação é Markdown. Também é possível anexar uma versão de documento à conversa e iniciar uma missão do Super Agente (nova aplicação ou manutenção de projeto local) com as referências selecionadas. Regras aprovadas podem ser habilitadas para contexto automático; entrevistas e anexos, que podem conter dados pessoais, exigem seleção e confirmação explícitas. Nenhuma decisão de entrevista constitui autorização para modificar o sistema.

### Memória e economia de tokens

Na conversa, abra o ícone de memória ou use `/memoria`. Escolha **Equilibrado** (padrão), **Economia máxima** ou **Original**. O curador local seleciona decisões, requisitos e recibos antigos relevantes, compacta saídas repetitivas e mantém as mensagens recentes. O histórico integral continua armazenado localmente. Pesquise a mensagem original e fixe-a no contexto quando precisar de detalhes exatos. O modo Original mantém a janela anterior de até 12 mensagens.

O curador de IA opcional resume trechos antigos com um modelo escolhido pelo usuário; exige confirmação, pode consumir créditos e não substitui evidências ou permissões. O resumo é vinculado ao histórico e invalidado quando suas fontes mudam. As estimativas comparam o volume aproximado de tokens do histórico anterior e compactado; não representam faturamento ou garantia de desempenho. Arquivos anexados, solicitação atual, schemas e operações estruturadas não são comprimidos por esse recurso.

A estratégia foi inspirada na ideia de economia de contexto e comunicação técnica concisa do [Caveman](https://github.com/juliusbrussee/caveman), sem instalar proxy ou dependência externa.

### Central de dados

Em **Configurações → Central de dados**, selecione todos os projetos ou um projeto específico para limpar conversas, memória compactada, histórico de testes, linha do tempo e notificações. A lixeira ao lado de cada conversa permite excluir individualmente. A confirmação informa o escopo e as consequências; execuções em andamento bloqueiam a exclusão de seus registros. Também é possível restaurar preferências visuais. Arquivos no disco, projetos, credenciais, conexões, Skills e artefatos salvos são preservados.
