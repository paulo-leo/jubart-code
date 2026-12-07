# Laboratório de APIs

Abra **Teste de APIs** em Mais ferramentas (ou fixe no menu). O cliente HTTP é manual e separa a requisição da resposta.

## Requisição
Selecione GET, POST, PUT, PATCH, DELETE, HEAD ou OPTIONS, informe a URL e use abas:
- Parâmetros: pares de chave/valor de query, codificados automaticamente e ativáveis.
- Cabeçalhos: Accept, Content-Type, Authorization e outros campos permitidos.
- Corpo: sem corpo, JSON, texto, form URL encoded ou multipart/form-data.
- Multipart: selecione Texto ou Arquivo por campo e escolha o arquivo manualmente. Até 8 MiB por arquivo e 16 MiB no total. O boundary é criado pelo cliente. GET e HEAD não enviam corpo.

JSON possui formatação e validação. A resposta exibe status, duração, tamanho, corpo e cabeçalhos; não executa o conteúdo e não segue redirecionamentos automaticamente.

## Ambientes
Crie ambientes Desenvolvimento, Homologação e Produção. Use variáveis como `{{BASE_URL}}` e `{{TOKEN}}`. Marque credenciais como Protegida; não utilize variáveis protegidas em URLs ou queries.

## Coleções
Salve a requisição, agrupe testes e reabra para editar. Exporte ou copie o JSON versionado Jubart; importe por arquivo ou texto. O pacote não contém valores de ambiente, credenciais protegidas, respostas nem arquivos selecionados. Reconfigure os valores e selecione os arquivos novamente após importar. A importação não executa requisições.

Métodos que podem alterar dados exigem confirmação. Confira o destino antes de enviar.
