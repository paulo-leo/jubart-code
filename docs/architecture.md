# Arquitetura · Jubart Code

```text
                    Renderizador Electron
          Chat · Código · Agentes · Integrações
                            │
                  Preload + IPC explícito
                            │
                Processo principal Electron
        ┌───────────────────┼───────────────────┐
    Projetos locais   Orquestrador/filas     MCP / Jubart
        │                   │                   │
  Leitura e diffs      Provedores de IA     Contexto de leitura
  Tarefas revisadas    APIs/CLI isolada     Recursos anunciados
        └───────────────────┼───────────────────┘
                   Estado local + cofre
```

## Modelo de execução

- Uma conversa pertence a um projeto.
- Cada pedido gera uma execução, com uma ou várias etapas. Cada etapa tem papel, provedor e estado.
- O modelo recebe o pedido, referências explicitamente selecionadas e resultados anteriores delimitados.
- Propostas de arquivo permanecem pendentes até revisão e confirmação. Hash da versão anterior é revalidado antes de gravar.
- Tarefas do projeto são comandos fixados pelo cliente. Scripts test/build são descobertos no manifesto local e revisados antes de executar.
- O catálogo MCP não representa autorização. O usuário seleciona recursos de leitura. O processo principal mantém a autenticação fora do renderer.

## Independência de modelo

Um adaptador transforma mensagens em chamadas de API OpenAI-compatible, Anthropic ou clientes nativos no modo textual isolado. A lógica de histórico, arquivos, MCP e orquestração não depende do provedor.

## Próximas evoluções

Editor com realce semântico, diff visual mais rico, catálogo de ferramentas de engenharia, integrações de testes por linguagem, apoio a desenvolvimento WSL/OrbStack, empacotamento assinado por plataforma e integração administrativa Jubart com prévias oficiais.
