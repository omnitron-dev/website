---
id: "pt-br/titan/modules/storage"
slug: "/pt-br/docs/titan/modules/storage"
title: "Módulo titan-storage"
description: "Armazenamento de objetos local e em S3 por trás de um único contrato de adaptador em streaming."
locale: "pt-br"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# Módulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornece `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e o token de injeção `STORAGE_ADAPTER`.
Ele é responsável pelos bytes dos objetos e pelo ciclo de vida do adaptador. Registros de conta, autorização,
tenants, cotas, links de compartilhamento e metadados da aplicação permanecem no código da aplicação.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

O módulo registra um único adaptador selecionado usando as dependências de configuração e logger do Titan.
Atualmente, o pacote inclui as dependências do SDK do S3; escolher o backend local evita inicializar um cliente S3, mas não remove esses pacotes da instalação. Ambos os adaptadores implementam a mesma interface de streaming no servidor; este não é um cliente de upload para navegador.

## Configuração e ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuração |
| --- | --- |
| Local | `storage.local.basePath`; o padrão é `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionais `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Se `storage.s3` estiver ausente, o S3 lê `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` do ambiente. Forneça as credenciais por meio da
configuração de runtime. A inicialização local resolve o caminho configurado em relação
ao diretório de trabalho da aplicação sem criar arquivos. A primeira operação de
armazenamento cria e valida a raiz; operações concorrentes compartilham esse trabalho.
Um adaptador local não utilizado deixa, portanto, o sistema de arquivos intacto quando outro
provedor atende à aplicação. Uma falha na inicialização atinge todos os chamadores em espera
e pode ser tentada novamente após a correção do problema de armazenamento.

A inicialização do S3 cria seu cliente; o encerramento o destrói. A responsabilidade pelo ciclo de vida
pertence ao Titan quando o adaptador é registrado como um provedor de módulo. Um chamador que
instancie um adaptador diretamente deve invocar o ciclo de vida por conta própria.

`exists()` retorna `false` para um objeto ausente. Erros de permissão, caminhos inseguros
e metadados corrompidos continuam gerando erro. O cálculo de uso falha em diretórios
ilegíveis em vez de retornar um total parcial aparentemente completo.
Mantenha dados persistentes fora dos runtimes selados da aplicação e do execution-owner.

## Operações {#operations}

Passe a chave original do objeto ao adaptador S3 ao copiar. Uma chave como `каталог/a b%20.png` mantém tanto o espaço quanto o `%20` literal. O adaptador codifica o cabeçalho de cópia.

| Superfície | Métodos |
| --- | --- |
| Bytes e metadados de objetos | `put`, `get`, `head`, `exists` |
| Listagem e cópia | `list`, `copy` |
| Remoção | `delete`, `deleteMany` com falhas por chave |
| Entrega temporária | `getSignedUrl` |
| Uploads multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo` |

`put` aceita um `Readable` do Node ou um `Buffer` e `PutOptions`; `get` retorna um
stream com metadados de conteúdo e oferece suporte a intervalos de bytes e leituras condicionais.
`list` usa tokens de continuação e pode agrupar prefixos. Os resultados de cópia e upload
trazem uma ETag e podem incluir um ID de versão do backend. Não infira versionamento a partir de
um campo opcional do resultado.

Para armazenamento local, conceda ao serviço acesso exclusivo de escrita à sua raiz.
As operações de objeto rejeitam caminhos que escapem da raiz e links simbólicos abaixo
dela. O diretório `.uploads` e os arquivos auxiliares `.meta.json` pertencem ao adaptador.
Um cursor de listagem pertence ao prefixo e ao delimitador que o emitiram.
Uma página contabiliza tanto objetos quanto prefixos agrupados no limite de `maxKeys`.

Um ID de upload multipart é vinculado à chave original do objeto. A finalização
verifica a numeração das partes e as ETags fornecidas e monta o objeto no
mesmo sistema de arquivos antes de substituir seu conteúdo. Um comprovante de parte inválido mantém
o conteúdo anterior disponível e as partes enviadas prontas para uma nova tentativa.

Use `listParts` para obter a numeração oficial das partes e as ETags do backend
antes de concluir um upload multipart. O controle local de uploads multipart fica em memória
e é perdido quando o processo é reiniciado; use um backend durável quando essa restrição for
inaceitável. O comportamento de URL assinada do adaptador local também exige uma rota HTTP de
entrega na aplicação. O relatório de uso do S3 é armazenado em cache; ele não é uma barreira atômica de cota.

## Fronteira da aplicação {#application-boundary}

Resolva uma chave de objeto permitida antes de chamar o adaptador. Aplique propriedade
de recursos, política de acesso, limites de upload e alterações transacionais de metadados nos
serviços da aplicação. Nunca derive autorização apenas de uma operação de armazenamento
bem-sucedida. Erros de exclusão parcial devem permanecer visíveis para os jobs de limpeza.

Consulte [limites de composição](../../foundations/composition.md),
[política de acesso compartilhada](../../auth/access-policy.md) e o
[índice da API](../../reference/api-index.mdx) para ver todos os tipos exportados.
