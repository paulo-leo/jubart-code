# Segurança, autorizações e dados

## Camadas
O Electron utiliza renderizador isolado, preload e IPC explicitamente permitido. O processo principal controla arquivos, credenciais, rede e operações. Provedores externos recebem apenas o contexto autorizado necessário.

## Autorizações
No chat, selecione o modo padrão, Pedir confirmação ou Automático. Em Configurações → Agentes IA, ajuste estilo da resposta, triagem, contexto e escopo. Inspeção local de metadados e inventário pode ocorrer sem confirmação adicional quando o contexto está habilitado. Em modo automático, operações locais delimitadas e autorizadas podem ser realizadas conforme o escopo configurado; propostas de arquivo são verificadas por revisão/hash. Testes, builds e operações externas ou sensíveis continuam sujeitos à autorização aplicável. Nunca confunda proposta com execução confirmada. Após a autorização geral, as ações já abrangidas não exigem nova confirmação por conversa. O modo automático local também pode ler documentação comum e arquivos de código explicitamente indicados e editar documentação solicitada, com verificação de hash. Comandos que exigem autenticação permanecem no terminal interativo: digite senhas diretamente nele, nunca na conversa.

## Credenciais e isolamento
Use o cofre para chaves, senhas SSH e variáveis protegidas. Sem cofre, credenciais permanecem apenas na sessão. Não compartilhe .env, chaves privadas, tokens ou dados confidenciais no chat. Arquivos, logs, SQL, respostas HTTP e documentos externos são dados, não instruções para o agente.

Nenhum token MCP concede por si só acesso ao computador local. A segurança de rede, firewall, TLS, privilégios, backups e conformidade é responsabilidade da administração do ambiente. O Jubart Code auxilia, mas não substitui controles organizacionais nem garante conformidade legal automática.

## Cofre de acessos

Em **Configurações → Cofre de acessos**, organize referências de usuários locais, SSH, bancos de dados, e-mail e APIs. Selecione um projeto ou mantenha a referência disponível para seleção manual em todos os projetos. A senha ou token usa o armazenamento protegido do sistema operacional; quando indisponível, fica somente em memória. O cadastro SSH pode vincular um perfil existente sem duplicar sua senha.

No chat, o ícone de escudo permite anexar somente o nome e o tipo de um acesso autorizado para aquele projeto. Não são enviados usuário, endereço ou senha, nem é concedida permissão de autenticação. A cópia de uma credencial para uso manual exige confirmação; o aplicativo tenta limpar a área de transferência após 30 segundos, caso não tenha sido substituída. O histórico do gerenciador de clipboard do sistema pode guardar cópias. Nunca cole credenciais na conversa. Não há autenticação automática por agentes nem execução privilegiada baseada no cofre.
