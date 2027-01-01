---
id: "pt-br/titan/modules/storage"
slug: "/pt-br/docs/titan/modules/storage"
title: "Armazenamento Titan"
description: "Armazenamento de objetos local e S3 sob um único contrato de adaptador de streaming."
locale: "pt-br"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# Armazenamento Titan {#titan-storage}

`@omnitron-dev/titan-storage` fornece `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e o token de injeção `STORAGE_ADAPTER`.
Ele é responsável pelos bytes dos objetos e pelo ciclo de vida do adaptador. Registros de conta, autorização,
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

O módulo fornece `StorageModule.forRoot({ backend: 's3' | 'local' })` (sem
opção `forRootAsync` ou `isGlobal`) e registra o adaptador selecionado usando
as dependências de configuração e logger do Titan. O pacote atualmente inclui as
dependências do SDK S3; escolher o backend local evita inicializar um cliente S3,
mas não remove esses pacotes da instalação. Ambos os adaptadores implementam
a mesma interface de streaming no lado do servidor; este não é um cliente de upload para navegador.

## Configuração e ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuração |
| --- | --- |
| Local | `storage.local.basePath`; o padrão é `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionais `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Se `storage.s3` estiver ausente, o S3 lê `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` do ambiente — todas as quatro variáveis devem
estar definidas ou a inicialização lançará uma exceção. Forneça as credenciais por meio da
configuração em tempo de execução. A inicialização local resolve o caminho configurado em relação
ao diretório de trabalho da aplicação sem criar arquivos. A primeira operação de
armazenamento cria e valida a raiz; operações concorrentes compartilham esse trabalho.
Um adaptador local não utilizado, portanto, deixa o sistema de arquivos intacto quando outro
provedor atende à aplicação. Falhas na inicialização alcançam todos os chamadores
em espera e podem ser tentadas novamente após o reparo do problema de armazenamento.

A inicialização do S3 cria seu cliente; o encerramento o destrói. A responsabilidade pelo ciclo de vida
pertence ao Titan quando o adaptador é registrado como um provedor de módulo. Um chamador
que instancia um adaptador diretamente deve invocar seu ciclo de vida por conta própria.

Tanto `LocalAdapter.exists()` quanto `S3Adapter.exists()` retornam `false` **apenas**
para um objeto ausente (`ENOENT` localmente; HTTP 404 `NotFound` ou `NoSuchKey` no
S3), permitindo que erros de permissão (403), caminhos inseguros, falhas de conexão
e erros ambíguos sejam propagados. O cálculo de uso
falha em diretórios ilegíveis em vez de retornar um total parcial aparentemente
completo. Mantenha os dados persistentes fora dos runtimes selados da aplicação e
do proprietário de execução.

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
`list` usa tokens de continuação e pode agrupar prefixos. Os resultados de cópia e upload
trazem uma ETag e podem incluir um ID de versão do backend. Não infira versionamento a partir de
um campo de resultado opcional.

| Contrato de opção | Campos |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` e `head(key, { signal })` aceitam um `AbortSignal` tanto em
`S3Adapter` quanto em `LocalAdapter`: abortar cancela requisições pendentes do SDK ou do sistema
de arquivos, destrói um stream S3 ainda não consumido no meio dos cabeçalhos e interrompe o stream
retornado (incluindo leituras por intervalo de bytes).

`S3Adapter` armazena em cache os resultados de `getStorageInfo()` por `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
unifica varreduras frias concorrentes de bucket entre chamadores (preenchendo o cache apenas
após a travessia completa, retornando cópias rasas e abortando varreduras ativas em
`onDestroy()` ou reinicialização), agrupa chamadas de `deleteMany` em lotes de `1_000` chaves
(`S3_DELETE_BATCH`), rejeita tokens de paginação S3 ausentes, em branco, cíclicos ou que não avançam
em `list()`, `listParts()` e `getStorageInfo()`, e
retorna `contentType: ''` nas entradas de `list()` (use `head()` para o tipo de conteúdo
armazenado). Inspecione os contadores de transporte de leitura do S3 e as filas de sockets do agente HTTP por meio de
`S3Adapter.getReadMetrics(): S3ReadMetrics` (expondo `S3ReadCounters` numéricos
para `GET`/`HEAD`/`LIST` além de `pool: { active, idle, queued }`, excluindo
`ListParts` e chamadores em espera cancelados, sem chaves, buckets, endpoints ou cabeçalhos). No `LocalAdapter`, `put()` calcula uma ETag MD5 e ignora
`checksumSHA256` / `contentLength`; `get()` lança `new Error('Not Modified')`
em caso de incompatibilidade condicional; `list()` define `maxKeys` como `1000` por padrão (lançando
`RangeError` para valores inválidos); `uploadPart()` valida `partNumber` no intervalo `1..10000`; e `getSignedUrl()`
retorna uma URI `file` local provisória contendo `?expires=<ms>`.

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

Para o armazenamento local, conceda ao serviço acesso exclusivo de escrita à sua raiz.
As operações de objeto rejeitam caminhos que escapem da raiz e links simbólicos abaixo
dela. O diretório `.uploads` e os arquivos auxiliares `.meta.json` pertencem ao adaptador.
Um cursor de listagem pertence ao prefixo e ao delimitador que o emitiram.
Uma página contabiliza tanto objetos quanto prefixos agrupados em `maxKeys`.

Um ID de upload multipart está vinculado à chave original do seu objeto. A finalização
confere a numeração e as ETags informadas para cada parte e monta o objeto no
mesmo sistema de arquivos antes de substituir seu conteúdo. Um comprovante de parte inválido mantém
o conteúdo anterior disponível e as partes enviadas prontas para uma nova tentativa.

Use `listParts` para obter a numeração de partes e as ETags autoritativas do backend
antes de concluir um upload multipart. O controle local de uploads multipart é mantido em memória
e é perdido ao reiniciar o processo; use um backend durável quando essa restrição for
inaceitável. O comportamento de URL assinada do adaptador local também exige uma rota de
entrega HTTP na aplicação. O relatório de uso do S3 é armazenado em cache; ele não é uma barreira atômica de cota.

## Fronteira da aplicação {#application-boundary}

Resolva uma chave de objeto permitida antes de chamar o adaptador. Aplique a posse
de recursos, a política de acesso, os limites de upload e as alterações transacionais de metadados nos
serviços da aplicação. Nunca derive autorização apenas a partir de uma operação de
armazenamento bem-sucedida. Erros de exclusão parcial devem permanecer visíveis para as tarefas de limpeza.

Consulte [fronteiras de composição](../../foundations/composition.md),
[política de acesso compartilhada](../../auth/access-policy.md) e o
[índice da API](../../reference/api-index.mdx) para obter os tipos completos exportados.
