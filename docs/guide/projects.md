# Projetos, código e ambiente

## Projetos
A tela Projetos lista as pastas cadastradas. Ao abrir uma pasta, a visão geral reúne atividade, equipe, linha do tempo, testes e ambiente. O avatar é personalizável com símbolos marinhos ou iniciais. O modo Código é opcional.

## Criar um projeto com templates

Use **Novo projeto** e escolha **Do zero**, **Minhas skills** ou um dos templates de objetivos (e-commerce, pedidos, blog, publicidade, landing page, mobile, SaaS, dashboard, API e gestão). As Skills recomendadas podem ser marcadas ou desmarcadas e complementadas pelas Skills da biblioteca. A criação prepara a pasta, o README com o escopo inicial e as instruções Markdown em `.jubart/skills/<identificador>/SKILL.md`. O `jubart.json` mantém a configuração normal de ambiente.

O template não instala dependências, não inicia agentes, não publica e não consome tokens de IA. Após criar, use **Planejar com as Skills do projeto** para preparar o primeiro pedido, ou escreva seu próprio objetivo. O agente consulta referências pertinentes pelas regras normais de contexto. Edite as Skills locais na seção Skills do projeto. Os projetos existentes não são alterados.

## Editor
Abra arquivos no explorador em árvore, utilize abas, divisão de painéis, destaque de sintaxe, quebra de linha, busca e substituição. Ctrl/⌘+S salva o arquivo; Ctrl/⌘+Shift+S salva todos; Ctrl/⌘+F busca no editor e Ctrl/⌘+P abre a busca rápida. Os atalhos são personalizáveis em Configurações → Atalhos. O indicador de alterações não salvas avisa antes de fechar.

A pesquisa do projeto é delimitada a arquivos permitidos. O agente pode sugerir alterações; a revisão mostra o conteúdo e revalida o hash antes de gravar.

## jubart.json
O arquivo na raiz descreve o ambiente, e é criado quando ausente no registro do projeto. Use **Projetos → Ambiente** ou /environment. Configure tipo de projeto, execução local ou remota, porta e protocolo da prévia, indentação e caminhos de runtimes por plataforma.

Exemplo parcial:

```json
{
  "version": 1,
  "projectType": "php",
  "execution": "local",
  "server": {"protocol": "http", "host": "127.0.0.1", "port": 8000},
  "editor": {"tabSize": 4, "insertSpaces": true}
}
```

Python, PHP, Composer, Node/npm, Java, Go, Flutter/Dart e ferramentas mobile podem ser descritos conforme o editor de ambiente. Caminhos declarados precisam existir e ser autorizados. Não armazene senhas ou chaves nesse arquivo. Declarar uma porta não inicia nem comprova um servidor.

## Resumo e execução

A primeira guia de cada projeto mostra o resumo, o endereço declarado e o passo a passo de inicialização, armazenados em `jubart.json`, no campo opcional `runbook`. Use **Documentar execução** para detectar scripts de desenvolvimento e revisar o guia, sem precisar de um modelo de IA.

- **Executar projeto** inicia a prévia HTML local ou um script de inicialização npm/Composer existente, no terminal local. A primeira execução do script requer a revisão do comando e do manifesto. Alterações no manifesto, no guia ou na ferramenta exigem nova revisão. A aprovação fica no aplicativo, e não no arquivo compartilhado.
- Os demais passos documentados são instruções copiáveis: não são interpretados como comandos automáticos. Dependências e ambientes Docker, WSL, OrbStack ou SSH devem ser preparados conforme as instruções do projeto.
- O endereço de uma prévia estática é verificado; a porta configurada de um script não prova que o servidor está disponível. Confira o terminal.
- Edite o guia a qualquer momento, encerre a sessão iniciada pelo botão ou revogue a aprovação.

Exemplo para um projeto com um script `dev` no `package.json`:

```json
{
  "runbook": {
    "summary": "Aplicação web",
    "steps": [
      {"title": "Instalar dependências", "command": "npm install", "description": "Quando necessário, executar após revisão."},
      {"title": "Iniciar", "command": "npm run dev", "description": "Abrir o endereço exibido pelo servidor."}
    ],
    "launch": {"kind": "npm", "script": "dev"}
  }
}
```

Este trecho complementa os demais campos existentes de `jubart.json`; não substitui a configuração de ambiente.

## Skills do projeto

Abra **Projetos → Skills** para encontrar as referências Markdown de Jubart, Agents, Codex, Claude Code, Gemini, OpenCode e GitHub Copilot, incluindo `AGENTS.md` e `CLAUDE.md`. Filtre por origem, tipo ou nome e edite o documento no diretório original. Você também pode criar uma nova Skill na origem escolhida.

A revisão e adequação por IA utilizam o provedor selecionado e o documento em edição. A proposta pode ser comparada ao texto atual e incorporada ao rascunho; a gravação exige confirmação e validação da versão do arquivo. As alterações só passam a existir no disco após salvar. A biblioteca não modifica Skills pessoais, credenciais, scripts ou links simbólicos. A inclusão automática nas conversas continua limitada pela relevância e pelo orçamento de contexto.
