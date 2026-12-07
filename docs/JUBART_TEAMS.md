# Jubart Teams — colaboração direta

Plugin nativo do Jubart Code para colaboração em uma rede alcançável, antes do commit e da publicação em GitHub/GitLab. Não depende de repositório ou servidor central.

## Criar e convidar

1. Abra **Equipes → Criar equipe**. Defina nome, descrição, seu nome e projeto.
2. O código textual elegível do projeto é selecionado por padrão (até 2.000 arquivos e 380.000 bytes de nomes de caminhos). Use **Selecionar projeto**, filtre por pasta ou nome e marque/desmarque todos os resultados, ou limpe a seleção. Dependências e artefatos (vendor, node_modules, dist, build, coverage etc.) começam excluídos; podem ser exibidos e selecionados explicitamente. Arquivos de credenciais (.env, chaves), caminhos protegidos, links simbólicos, arquivos binários/grandes e possíveis segredos continuam bloqueados. Revise o escopo antes de convidar. A seleção é um inventário de arquivos existentes, não uma autorização para arquivos futuros; para incluir novos arquivos, encerre a sessão e use **Editar compartilhamento**. O limite de varredura e os itens indisponíveis são informados.
3. Escolha se deseja publicar nomes, modelos e estados de agentes do projeto (sem mensagens, prompts, logs ou chaves).
4. Pressione **Iniciar sessão** e selecione uma interface local autorizada. O aplicativo escuta apenas no IP selecionado, em uma porta temporária. Não configura firewall, roteadores ou exposição pública.
5. Gere um convite por pessoa; o código contém endereço, ID e uma chave criptográfica aleatória temporária de uso único. Trate-o como uma senha. Envie por um canal confiável.
6. No outro Jubart Code, **Equipes → Entrar em equipe**, cole o convite, revise endereço/validade e conecte. O anfitrião aprova a solicitação como Visualizador ou Desenvolvedor.

Cada instalação pode hospedar e participar de grupos simultaneamente. O anfitrião mantém a referência do projeto; o código não passa por um serviço do Jubart. Somente convidados aprovados recebem inventário, conteúdo e atividade. Administrador/anfitrião pode retirar permissões, revogar convites e participantes.

## Colaboração

- **Arquivos**: editor CodeMirror, busca/substituição, sintaxe e rascunhos. Visualizadores leem; desenvolvedores compartilham rascunhos com revisão explícita. Cada revisão é propagada para outros participantes; uma atualização limpa pode ser sincronizada automaticamente. Alterações locais não enviadas nunca são sobrepostas por uma atualização.
- **Concorrência**: revisões otimistas e mescla de três vias conservadora para alterações independentes. Se as edições se sobrepuserem, a versão é preservada e o participante recebe um conflito para copiar/revisar o texto. Não é um CRDT de edição por tecla.
- **Revisar e aplicar**: o anfitrião vê disco atual e rascunho e confirma. O hash do arquivo no disco é revalidado antes de gravar. Nenhum código é executado automaticamente.
- **Chat da equipe**, **Agentes** e **Atividade**: mensagens diretas entre participantes aprovados (com identificação, horários e rolagem automática), estados de agentes do anfitrião (quando autorizados), eventos e presença por arquivo/linha. Participantes não recebem terminal remoto, SQL, credenciais, acesso MCP, arquivos fora do escopo ou autorização para operar agentes de outras pessoas.

## Sessão e rede

A conexão usa TLS 1.2 autenticado por chave pré-compartilhada de 256 bits, com suíte ECDHE-PSK-CHACHA20-POLY1305, sem tickets/reutilização de sessão. A chave de convite não é enviada em texto; uma chave distinta é entregue ao participante após aprovação, dentro do canal autenticado, para reconexão durante a sessão. Convites e chaves permanecem na memória, não entram no workspace JSON ou logs. Há limites de tamanho, participantes, filas e arquivos. Desative o plugin ou encerre a sessão para fechar os sockets.

O transporte direto não é um túnel para atravessar automaticamente NAT/CGNAT. Funciona entre IPs alcançáveis (LAN ou rede privada autorizada). Para conexões entre redes sem caminho direto, uma futura versão precisa de descoberta/relay ou WebRTC; não há serviço externo habilitado automaticamente. Testes atuais validam loopback real, não topologias WAN.

Cadastro de equipes persiste localmente; sessões, chaves, mensagens, presença e rascunhos são mantidos em memória. A sessão não é reaberta após reiniciar o processo. Se a opção de trabalho em segundo plano estiver ativa, uma sessão hospedada pode continuar com a janela oculta; sair do processo encerra a conexão. Aplique ou copie alterações pendentes antes de encerrar. Revogar não apaga cópias já recebidas.

O Jubart Teams não substitui controle de versão, autenticação da rede, administração de máquinas ou revisão de código. Não existe envio automático ao GitHub.
