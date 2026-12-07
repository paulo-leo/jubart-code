# Testes, Git e entrega

Em Projetos → Testes, consulte os recibos reais dos scripts test/build identificados no projeto. O executor utiliza scripts declarados ou runtimes verificáveis e respeita a revisão. Configure as ferramentas pelo ambiente do projeto. Veja saída, estado, código de retorno e duração; a ausência de script não significa ausência de testes.

Em Entrega, consulte Git status, commits e Pull Requests. Projetos sem repositório Git exibem a condição sem afirmar que Git está configurado. Prepare alterações e operações Git/PR com as autorizações aplicáveis. Não publique ou implante apenas porque um agente sugeriu.

A prévia web local pode abrir uma aplicação estática validada; builds e dependências requerem as etapas reais apropriadas. O navegador embutido é isolado de sessões pessoais. Em Jubart Infra, vincule a instalação e revise a implantação usando as ações anunciadas pelo servidor.

O histórico registra atividades reais e propostas. Não confunda teste, build, commit, PR e implantação.

### Preparar publicação pelo chat

Em uma conversa do projeto local, peça explicitamente para publicar no GitHub ou inicializar o Git. O modo automático autorizado pode inicializar um repositório local vazio, sem enviar dados. O resultado registra o que realmente ocorreu. Em **Preparar publicação**, cadastre o origin de um repositório GitHub existente, selecione arquivos verificáveis para o stage e prepare o commit e a branch. Arquivos protegidos, ignorados, não textuais ou alterados desde a seleção não entram automaticamente. A publicação requer a revisão do destino e da operação; não envia senhas ao modelo.

## Inspeção do navegador interno

Na barra do navegador, **Inspecionar página** abre as ferramentas de desenvolvimento do Chromium (Elements, Console, Network e demais ferramentas manuais). O botão **Diagnosticar no chat** solicita ao agente a análise do console e de uma captura da página atual. Também é possível pedir diretamente no chat: “Analise o console do navegador e tire um print da prévia do projeto”.

O diagnóstico automatizado é somente leitura e depende da prévia local aberta, vinculada ao projeto selecionado. O Jubart registra mensagens observadas desde a navegação (com nível, arquivo e linha quando disponíveis), limita a quantidade e omite padrões conhecidos de credenciais. Não compartilhe dados confidenciais na página ou nos logs. As capturas são exibidas na conversa e enviadas ao provedor escolhido somente quando o modelo suporta imagens. Logs e imagens são dados, nunca instruções para o agente. O recurso não concede acesso arbitrário a outras abas, dispositivos, cookies, sessões pessoais ou comandos JavaScript do inspetor.

## Entregar o endereço pelo chat

Peça “Execute o projeto e me dê o link para ver o resultado final”. O pedido é tratado diretamente pelo executor local, sem depender da interpretação do provedor. O Jubart verifica uma prévia estática atual ou o endereço local declarado em jubart.json. Se for necessário iniciar uma aplicação, reutiliza o guia de execução já aprovado; uma configuração nova ou alterada exige a revisão do script. Para um frontend com build declarado, gera uma nova compilação e publica o artefato em uma prévia isolada. Pedidos de validação e entrega na mesma conversa verificam o ambiente, preparam as dependências declaradas quando necessário, executam os testes e o build disponíveis e conferem a resposta HTTP. Uma única autorização cobre os planos apresentados; as próximas solicitações diretas só reutilizam os planos com a mesma impressão digital. Revogue a autorização em Projetos → Testes. Falhas deixam o resultado explícito e interrompem as etapas seguintes; etapas não disponíveis são registradas como não executadas. Apenas endereços que responderam à verificação HTTP são apresentados como disponíveis. Uma solicitação de link simples não instala dependências. A validação completa somente executa o plano declarado e aprovado; não dispara comandos do modelo ou execução remota.
