# Provedores de IA e modelos locais

O Jubart Code não é um modelo de IA. Seu orquestrador adapta mensagens ao provedor selecionado, mantendo os projetos e conversas no estúdio.

## Integrações → Plugins nativos
Codex (OpenAI) e Claude Code (Anthropic) reutilizam a sessão local do executável oficial, inclusive quando localizado na extensão instalada do VS Code. Verifique as sessões e conecte o cliente. O modo usado pelo estúdio é isolado e aceita texto e imagens. OpenCode oferece sessão interativa ou uso do catálogo por API; não equivale a uma sessão nativa de chat integrada.

## Modelos locais
Abra a aba Modelos locais. Detecte os endpoints conhecidos ou configure um servidor HTTP compatível em localhost.

| Motor | URL base padrão |
|---|---|
| Ollama | http://127.0.0.1:11434/v1 |
| LM Studio | http://127.0.0.1:1234/v1 |
| llama.cpp | http://127.0.0.1:8080/v1 |
| vLLM | http://127.0.0.1:8000/v1 |

O catálogo usa os modelos anunciados pelo endpoint, sem presumir que estão instalados. Selecione modelos como Llama, DeepSeek Coder, Mistral, Qwen, Gemma, Phi ou StarCoder conforme o catálogo real. O hardware, o motor e o modelo determinam a capacidade de inferência, visão e velocidade. Nenhuma instalação ou download é iniciado automaticamente.

## APIs e modelos
Cadastre OpenAI, Anthropic, DeepSeek, Gemini, OpenRouter, Mistral, Groq ou endpoint compatível. Escolha o protocolo correto (Chat Completions, Responses ou Messages) e o identificador anunciado. As chaves ficam no armazenamento protegido do sistema, quando disponível; não são copiadas entre clientes. Modelos locais podem funcionar sem chave se o servidor permitir.
