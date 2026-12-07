# Arquitetura e funcionamento

O Jubart Code é um aplicativo Electron desktop com uma interface própria. O estúdio não depende do VS Code nem de uma instalação Jubart para abrir projetos.

```text
                  Pessoa desenvolvedora
                             │
         Chat · Código · Design · Projetos · Testes
                             │
                  Renderer Electron + preload
                             │ IPC delimitado
                    Processo principal
           ┌─────────────────┼──────────────────┐
       Orquestração      Ferramentas locais    Integrações
       Agentes / filas   Arquivos, Git, testes  MCP / Docker / SSH
           │                 │                  │
       Provedor IA       Projeto selecionado   Alvos autorizados
           └─────────────────┴──────────────────┘
                  Estado local + armazenamento seguro
```

## Inteligência e ferramentas
O agente combina uma função especializada, o contexto da conversa e o modelo selecionado. O adaptador do provedor suporta clientes nativos isolados ou protocolos de API. Os modelos locais usam o motor de inferência configurado no computador. O aplicativo mantém a fila, interface, histórico e ferramentas independentemente do provedor.

O modelo não recebe acesso direto ao processo principal. Propostas são dados estruturados; o cliente verifica escopo, permissões, versões e resultados antes de agir. O registro distingue etapas propostas, iniciadas e concluídas.

## Infraestrutura
O projeto pode usar qualquer ambiente compatível. Docker local, SSH, MCP e o plugin Jubart Infra são integrações distintas. Uma conexão remota não prova identidade de instalação local. A opção Teams compartilha recursos selecionados entre computadores, não os privilégios do anfitrião.

## Dados
Históricos, configurações e registros são mantidos no armazenamento do estúdio. Chaves ficam protegidas pelo cofre do sistema, quando disponível. A documentação do produto é local, separada das skills e documentos dos projetos. Guias relevantes podem ser selecionados automaticamente para responder dúvidas sobre o estúdio.
