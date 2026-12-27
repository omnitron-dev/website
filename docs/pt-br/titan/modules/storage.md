---
id: "pt-br/titan/modules/storage"
slug: "/pt-br/docs/titan/modules/storage"
title: "Módulo titan-storage"
description: "Armazenamento de objetos local e S3 por trás de um único contrato de adaptador de streaming."
locale: "pt-br"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# Módulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornece `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e o token de injeção `STORAGE_ADAPTER`.
Ele é responsável pelos bytes dos objetos e pelo ciclo de vida do adaptador. Registros de conta, autorização,
tenants, cotas, links de compartilhamento e metadados da aplicação continuam sendo responsabilidade do código da aplicação.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

O módulo registra um adaptador selecionado usando as dependências de configuração e logger
do Titan. Atualmente, o pacote inclui as dependências do SDK do S3; escolher
o backend local evita a inicialização de um cliente S3, mas não remove esses
pacotes da instalação. Ambos os adaptadores implementam a mesma interface de
streaming no lado do servidor; este não é um cliente de upload para navegador.

## Configuração e ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuração |
| --- | --- |
| Local | `storage.local.basePath`; o padrão é `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionais: `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Se `storage.s3` estiver ausente, o S3 lê `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` do ambiente. Forneça as credenciais por meio da
configuração em tempo de execução. A inicialização local resolve o caminho configurado em relação
ao diretório de trabalho da aplicação sem criar arquivos. A primeira operação de armazenamento
cria e valida o diretório raiz; operações simultâneas compartilham esse trabalho.
Portanto, um adaptador local não utilizado deixa o sistema de arquivos intacto quando outro
provedor atende à aplicação. Uma falha na inicialização é propagada a todos os chamadores que estão aguardando
e pode ser tentada novamente após a correção do problema de armazenamento.

A inicialização do S3 cria seu cliente; o encerramento o destrói. A propriedade do ciclo de vida
pertence ao Titan quando o adaptador é registrado como um provedor de módulo. Um chamador
que instancia um adaptador diretamente deve invocar seu ciclo de vida por conta própria.

`exists()` retorna `false` para um objeto ausente. Erros de permissão, caminhos inseguros
e metadados corrompidos continuam gerando erros. O cálculo de uso falha em diretórios
ilegíveis em vez de retornar um total parcial aparentemente completo.
Mantenha dados persistentes fora de runtimes selados da aplicação e do proprietário de execução.

## Operações {#operations}

Passe a chave original do objeto ao adaptador S3 ao copiar. Uma chave como `каталог/a b%20.png` mantém tanto o espaço quanto o `%20` literal. O adaptador codifica o cabeçalho de cópia.

| Superfície | Métodos |
| --- | --- |
| Bytes e metadados do objeto | `put`, `get`, `head`, `exists` |
| Listagem e cópia | `list`, `copy` |
| Remoção | `delete`, `deleteMany` com falhas por chave |
| Entrega temporária | `getSignedUrl` |
| Uploads multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo` |

`put` aceita um `Readable` do Node ou um `Buffer` e `PutOptions`; `get` retorna um
stream com metadados de conteúdo e oferece suporte a intervalos de bytes e leituras condicionais.
`list` usa tokens de continuação e pode agrupar prefixos. Os resultados de cópia e upload
trazem uma ETag e podem trazer um ID de versão do backend. Não infira versionamento a partir de
um campo de resultado opcional.

### Leitura/gravação por streaming e URLs assinadas {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### Fluxo de upload multipart {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

Para o armazenamento local, conceda ao serviço acesso exclusivo de gravação ao diretório raiz.
As operações de objeto rejeitam caminhos que escapam da raiz e links simbólicos abaixo
dela. O diretório `.uploads` e os arquivos auxiliares `.meta.json` pertencem ao adaptador.
Um cursor de listagem pertence ao prefixo e ao delimitador que o emitiram.
Uma página contabiliza tanto os objetos quanto os prefixos agrupados em direção a `maxKeys`.

Um ID de upload multipart fica vinculado à sua chave de objeto original. A etapa de conclusão
verifica a numeração das partes e as ETags informadas e monta o objeto no
mesmo sistema de arquivos antes de substituir seu conteúdo. Um comprovante de parte inválido deixa
o conteúdo anterior disponível e as partes enviadas prontas para uma nova tentativa.

Use `listParts` para obter a numeração das partes e as ETags autoritativas do backend
antes de concluir um upload multipart. O controle multipart local fica em memória
e é perdido quando o processo é reiniciado; use um backend durável quando essa restrição for
inaceitável. O comportamento de URL assinada do adaptador local também precisa de uma rota de entrega
HTTP da aplicação. O relatório de uso do S3 é armazenado em cache; ele não é uma barreira atômica de cota.

## Fronteira da aplicação {#application-boundary}

Resolva uma chave de objeto permitida antes de chamar o adaptador. Aplique a propriedade
de recursos, a política de acesso, os limites de upload e as alterações transacionais de metadados nos
serviços da aplicação. Nunca derive autorização apenas de uma operação de armazenamento
bem-sucedida. Erros de exclusão parcial devem permanecer visíveis para jobs de limpeza.

Consulte [limites de composição](../../foundations/composition.md),
[política de acesso compartilhada](../../auth/access-policy.md) e o
[índice da API](../../reference/api-index.mdx) para ver todos os tipos exportados.
