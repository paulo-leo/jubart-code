# Docker e infraestrutura do projeto

A área Docker funciona independentemente do plugin Jubart Infra. **Motor local** exibe containers, imagens, redes e volumes observados no engine configurado, inclusive fora do projeto. A disponibilidade depende do Docker Engine/Compose e dos contextos locais: Linux, WSL2 no Windows e OrbStack no macOS.

## Infraestrutura do projeto
Crie ou refine serviços, redes, volumes e variáveis protegidas manualmente ou com auxílio de um agente. O manifesto Compose proposto é validado e revisado. A seção Operações verifica o engine e oferece a aplicação autorizada do escopo exclusivo do projeto. Não execute a configuração até revisar portas, armazenamento e imagens.

## Arquivos
Importe o formato suportado de infraestrutura ou Compose para um rascunho. Revise antes de aplicar. Exporte os arquivos de infraestrutura em um novo diretório, incluindo Compose e exemplo de ambiente quando aplicável. Segredos, dados existentes dos volumes e credenciais não são exportados.

A execução local não comprova produção saudável. Use backups, proteção de rede, TLS e controles de acesso antes da implantação.
