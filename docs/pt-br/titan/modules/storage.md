---
id: "pt-br/titan/modules/storage"
slug: "/pt-br/docs/titan/modules/storage"
title: "Armazenamento Titan (titan-storage)"
description: "Armazenamento de objetos local e S3 sob um único contrato de adaptador em streaming."
locale: "pt-br"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Armazenamento Titan (titan-storage) {#titan-storage}

`@omnitron-dev/titan-storage` fornece `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e o token de injeção `STORAGE_ADAPTER`.
Ele é responsável pelos bytes dos objetos e pelo ciclo de vida do adaptador. Registros de contas, autorização,
tenants, cotas, links de compartilhamento e metadados da aplicação permanecem no código da aplicação.

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

O módulo registra um adaptador selecionado usando as dependências de configuração e logger do Titan.
Atualmente, o pacote inclui as dependências do SDK do S3; escolher o backend local evita inicializar um cliente S3,
mas não remove esses pacotes da instalação. Ambos os adaptadores implementam a mesma interface de
streaming no lado do servidor; este não é um cliente de upload para navegador.

## Configuração e ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuração |
| --- | --- |
| Local | `storage.local.basePath`; o padrão é `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionais `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Se `storage.s3` estiver ausente, o S3 lê `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` do ambiente. Forneça as credenciais por meio da
configuração em tempo de execução. A inicialização local resolve o caminho configurado em relação ao
diretório de trabalho da aplicação sem criar arquivos. A primeira operação de armazenamento
cria e valida a raiz; operações concorrentes compartilham esse trabalho.
Portanto, um adaptador local não utilizado deixa o sistema de arquivos intacto quando outro
provedor atende à aplicação. Falhas na inicialização chegam a todos os chamadores em espera
e podem ser tentadas novamente após o problema de armazenamento ser corrigido.

A inicialização do S3 cria seu cliente; o encerramento o destrói. A responsabilidade pelo ciclo de vida
pertence ao Titan quando o adaptador é registrado como um provedor do módulo. Um chamador que
constrói um adaptador diretamente deve invocar seu ciclo de vida por conta própria.

`exists()` retorna `false` para um objeto ausente. Erros de permissão, caminhos inseguros
e metadados corrompidos continuam sendo tratados como erros. O cálculo de uso falha em diretórios
ilegíveis em vez de retornar um total parcial aparentemente completo.
Mantenha dados persistentes fora de runtimes selados da aplicação e do proprietário de execução.

## Operações {#operations}

Passe a chave original do objeto para o adaptador S3 ao copiar. Uma chave como `каталог/a b%20.png` preserva tanto o espaço quanto o `%20` literal. O adaptador codifica o cabeçalho de cópia.

| Superfície | Métodos |
| --- | --- |
| Bytes e metadados do objeto | `put`, `get`, `head`, `exists` |
| Listagem e cópia | `list`, `copy` |
| Remoção | `delete`, `deleteMany` com falhas por chave |
| Entrega temporária | `getSignedUrl` |
| Uploads multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo` |

`put` aceita um `Readable` ou `Buffer` do Node e `PutOptions`; `get` retorna um
stream com metadados de conteúdo e oferece suporte a intervalos de bytes e leituras condicionais.
`list` usa tokens de continuação e pode agrupar prefixos. Resultados de cópia e upload
trazem uma ETag e podem trazer um ID de versão do backend. Não infira versionamento a partir de
um campo opcional no resultado.

| Contrato de opções | Campos |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` armazena em cache os resultados de `getStorageInfo()` por `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
e agrupa chamadas de `deleteMany` em lotes de `1_000` chaves (`S3_DELETE_BATCH`).

### Leitura/gravação em streaming e URLs assinadas {#streaming-and-signed-urls}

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

Para armazenamento local, conceda ao serviço acesso exclusivo de escrita à sua raiz.
As operações de objeto rejeitam caminhos que escapem da raiz e links simbólicos abaixo
dela. O diretório `.uploads` e os arquivos auxiliares `.meta.json` pertencem ao adaptador.
Um cursor de listagem pertence ao prefixo e ao delimitador que o emitiram.
Uma página contabiliza tanto objetos quanto prefixos agrupados no limite de `maxKeys`.

Um ID de upload multipart é vinculado à chave original do objeto. A finalização
confere a numeração e as ETags das partes fornecidas e monta o objeto no
mesmo sistema de arquivos antes de substituir seu conteúdo. Um recibo de parte inválido mantém
o conteúdo anterior disponível e as partes enviadas prontas para uma nova tentativa.

Use `listParts` para obter do backend a numeração autoritativa das partes e suas ETags
antes de concluir um upload multipart. O controle local de uploads multipart fica em memória
e é perdido quando o processo reinicia; use um backend durável quando essa restrição for
inaceitável. O comportamento de URL assinada do adaptador local também exige uma rota HTTP
de entrega na aplicação. O relatório de uso do S3 é armazenado em cache; ele não funciona como um controle atômico de cota.

## Fronteira da aplicação {#application-boundary}

Resolva uma chave de objeto permitida antes de chamar o adaptador. Imponha propriedade de
recursos, política de acesso, limites de upload e alterações transacionais de metadados nos
serviços da aplicação. Nunca derive autorização apenas a partir de uma operação de
armazenamento bem-sucedida. Erros de exclusão parcial devem permanecer visíveis para jobs de limpeza.

Consulte [limites de composição](../../foundations/composition.md),
[política de acesso compartilhada](../../auth/access-policy.md) e o
[índice da API](../../reference/api-index.mdx) para ver todos os tipos exportados.
