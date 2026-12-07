# Jubart Code — Preview

Estúdio de engenharia de software com agentes de IA, código aberto e licença MIT.

## Novidades da v0.1.4

- Formulários dinâmicos diretamente na conversa, com especialista de coleta de informações e retomada após o envio.
- Recuperação de falhas temporárias do modelo no modo automático local; timeout não é cancelamento manual, e uma tarefa interrompida não aparece como concluída.
- Melhor continuidade para confirmações informais como “então faça os ajustes”.

## Downloads

- Linux x64 e ARM64: AppImage e pacote Debian (.deb).
- Windows x64 e ARM64: instalador .exe.
- macOS Intel e Apple Silicon: imagem .dmg.
- SHA256SUMS.txt: hashes para verificar a integridade dos downloads.

Esta é uma Preview. Os binários Windows não possuem certificado comercial; os aplicativos macOS têm assinatura ad-hoc, sem Developer ID nem notarização. Os sistemas operacionais podem mostrar avisos ou impedir a abertura. Não desative mecanismos de segurança do sistema. A assinatura de distribuição confiável ficará para uma versão posterior.

O Electron inclui o runtime do aplicativo. Git, Docker, Python, clientes de IA e SDKs são dependências opcionais de funcionalidades específicas, e não pré-requisitos para abrir o estúdio. A conexão com Jubart Infra é opcional. Instalações em ambientes reais ainda precisam ser validadas: as verificações do CI não garantem a compatibilidade de todos os recursos.

Código-fonte e documentação: https://github.com/paulo-leo/jubart-code
