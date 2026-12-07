# Distribuição do Jubart Code

Os instaladores são construídos com Electron Builder (versão fixada no lockfile), mantendo os recursos do estúdio no ASAR. Os auxiliares Python e módulos nativos precisam de caminhos reais e ficam em app.asar.unpacked. O aplicativo usa uma pasta de dados estável fora da instalação.

## Construção local

Use a plataforma e a arquitetura de destino, Node.js 22.12+ e npm:

```sh
npm ci
npm run build:assets
npm run check
npm test
npm run dist -- --linux --x64
npm run package:verify -- x64
```

No Windows use `--win`; no macOS use `--mac`. Para ARM64 use `--arm64` e verifique em um host ARM64. Dependências nativas como node-pty exigem toolchain C/C++/Python quando não há binário precompilado. No Linux de desenvolvimento, sem esse toolchain, a aplicação pode recorrer ao helper Python POSIX; o workflow oficial exige a verificação do PTY nativo. Não desative o sandbox do Electron.

O comando package:verify inspeciona o ASAR, os arquivos de runtime reais, a versão e a execução de um terminal de teste pelo próprio binário Electron. Não abre conexões externas nem usa instalações reais Jubart. Pacotes e metadados gerados em release/ ficam fora do Git.

## GitHub Actions

O workflow .github/workflows/release.yml pode ser executado manualmente para gerar artefatos de teste. Uma tag vX.Y.Z cujo número coincida com package.json dispara os seis builds nativos:

- Linux x64 e ARM64: AppImage e .deb.
- Windows x64 e ARM64: NSIS .exe.
- macOS x64 e ARM64: .dmg.

A publicação ocorre somente após todos os jobs de compilação e validação concluírem. A etapa final reúne exatamente oito instaladores, gera SHA256SUMS.txt e publica uma pre-release. O token automático do GitHub Actions só recebe permissão de gravação no job de release. Uma release pública existente não é sobrescrita.

Antes de criar uma nova tag, atualize a versão do package.json e package-lock.json, o CHANGELOG e as notas de distribuição. Confirme os testes e envie o commit. A tag deve apontar para esse commit.

## Assinatura e limitações

Os pacotes Preview para Windows não têm certificado comercial. No macOS, usam assinatura ad-hoc e não têm notarização. Não são equivalentes a um aplicativo assinado por Developer ID ou Authenticode. Não contorne as proteções do sistema para instalar. Assinatura, notarização, estratégia de atualização automática e validação em máquinas reais são etapas posteriores. Os hashes permitem verificar integridade, mas não substituem assinatura criptográfica do publicador.
