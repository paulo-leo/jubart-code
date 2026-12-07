# Jubart Infra e MCP

Jubart Infra é um plugin oficial opcional, pré-instalado no estúdio. Não é obrigatório para desenvolver aplicações. Abra Plugins ou Mais ferramentas → Jubart Infra.

## Conexão
Cadastre URL do MCP com Bearer, ou importe o perfil/código de conexão Jubart. As ferramentas e schemas são descobertos no servidor. A chave limita as ações anunciadas; não presuma permissões, disponibilidade ou versão. O catálogo de recursos não autoriza execução arbitrária.

O painel reúne aplicações, serviços, volumes, rede, backups, bancos, filas, monitoramento, incidentes, CLI e atualizações conforme capacidades disponíveis. Saúde operacional não equivale a container em execução. Eventos SSE são separados do transporte MCP; incidentes também podem ser consultados diretamente.

SQL via MCP permanece somente leitura. Alterações administrativas usam prévia, confirmação e recibos da operação; não contorne a política com Bash. Atualização/rollback só quando anunciados e autorizados.

## Instalação
O instalador oferece Linux local, servidor Linux por SSH, Ubuntu dedicado via OrbStack no macOS e WSL2 no Windows, de acordo com o detector e os instaladores suportados. Verifique os pré-requisitos e a origem/versionamento oficiais antes de instalar. O Jubart sempre executa em Linux. Os comandos locais e o terminal do Linux dedicado são diferentes de uma conexão MCP remota.

## MCP externo
Em Integrações → MCP / Conexões, adicione servidores Streamable HTTP, descubra o catálogo e selecione recursos autorizados como referência da conversa. O servidor MCP do estúdio expõe contexto de atividade de um projeto somente leitura em localhost, com credencial de sessão; não expõe shell, arquivos nem segredos. Desative quando não precisar.
