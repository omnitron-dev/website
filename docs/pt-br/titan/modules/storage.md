---
id: "pt-br/titan/modules/storage"
slug: "/pt-br/docs/titan/modules/storage"
title: "Armazenamento Titan"
description: "Armazenamento de objetos local e S3 sob um único contrato de adaptador por streaming."
locale: "pt-br"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Armazenamento Titan {#titan-storage}

`@omnitron-dev/titan-storage` fornece `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule` e o token de injeção
`STORAGE_ADAPTER`. Ele gerencia os bytes dos objetos e o ciclo de vida do
adaptador. Registros de conta, autorização, tenants, cotas, links de
compartilhamento e metadados da aplicação continuam sendo responsabilidade do
código da aplicação.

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

O módulo fornece `StorageModule.forRoot({ backend: 's3' | 'local' })` (sem opção
`forRootAsync` nem `isGlobal`) e registra um adaptador selecionado usando as
dependências de configuração e logger do Titan. O pacote atualmente inclui as
dependências do SDK S3; escolher o backend local evita inicializar um cliente
S3, mas não remove esses pacotes da instalação. Ambos os adaptadores implementam
a mesma interface de streaming no servidor; este não é um cliente de upload para
navegador.

## Configuração e ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuração |
| --- | --- |
| Local | `storage.local.basePath`; o padrão é `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionais `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Se `storage.s3` estiver ausente, o S3 lê `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` do ambiente — todas as quatro variáveis precisam
estar definidas ou a inicialização lança uma exceção. Forneça as credenciais por
meio da configuração de runtime. A inicialização local resolve o caminho
configurado em relação ao diretório de trabalho da aplicação sem criar arquivos.
A primeira operação de armazenamento cria e valida a raiz; operações simultâneas
compartilham esse trabalho. Um adaptador local não utilizado deixa, portanto, o
sistema de arquivos intacto quando outro provedor atende à aplicação. Uma falha
na inicialização alcança todos os chamadores em espera e pode ser tentada
novamente depois que o problema de armazenamento for corrigido.

A inicialização do S3 cria dois clientes do SDK compartilhando um mesmo pool de
sockets HTTP — o cliente padrão com retentativas e um cliente dedicado de
tentativa única para gravações com `singleAttempt: true` — e não registra
valores de bucket ou endpoint nos logs. `toJSON()` retorna `{ backend: 's3' }`
para que a serialização do adaptador não vaze configurações, credenciais ou
clientes. `onDestroy()` destrói ambos os clientes e limpa o destino ativo. A
responsabilidade pelo ciclo de vida pertence ao Titan quando o adaptador é
registrado como um provedor de módulo. Um chamador que construir um adaptador
diretamente deve invocar o ciclo de vida por conta própria.

### Fixação de um destino S3 {#pinning-an-s3-destination}

Quando as operações de armazenamento precisarem apontar para um único bucket e
endpoint revisados — nunca para um endpoint AWS do ambiente nem para uma
configuração de runtime modificada — fixe um `S3Destination` (`endpoint`,
`bucket`, `region`, `forcePathStyle`) carregado a partir de um plano confiável
independente:

- `S3Adapter.createVerified(config, logger, expected)` inicializa um novo
  adaptador e verifica sua rota ativa sem fazer chamadas de rede, destruindo o
  adaptador se a verificação falhar (o chamador ainda é responsável por
  `onDestroy()`).
- Em um adaptador injetado via DI, restrinja o tipo com
  `storage instanceof S3Adapter` e chame `storage.assertDestination(expected)`
  após a inicialização.
- `endpoint` deve ser uma origem HTTP ou HTTPS explícita e sem credenciais (sem
  userinfo, prefixo de caminho, query string ou fragmento); `bucket`, `region`
  (padrão `'us-east-1'`) e `forcePathStyle` (padrão `true`) devem corresponder
  exatamente.
- Uma vez fixado, o middleware verifica tanto a configuração atual quanto a
  requisição HTTP resolvida (`protocol`, `hostname`, `port` e prefixo de caminho
  do bucket) antes de cada despacho do SDK — **incluindo retentativas**,
  `getSignedUrl()` e `getStorageInfo()` (mesmo antes de retornar o uso em
  cache).
- Qualquer divergência de destino, rota inválida ou desvio de configuração lança
  o erro sanitizado `S3 destination is unavailable or has changed` sem vazar
  credenciais, URLs ou nomes de bucket. Um adaptador fixado rejeita
  reinicialização (`onInit()` lança erro mesmo após `onDestroy()`); construa um
  novo `S3Adapter` após alterar configurações ou rotacionar credenciais.

A fixação verifica a rota de requisição resolvida contra o plano esperado; ela
não consegue identificar o que está por trás de um nome DNS ou proxy, cancelar
uma requisição já despachada nem comprovar a autorização do chamador.

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

Tanto `LocalAdapter.exists()` quanto `S3Adapter.exists()` retornam `false`
**apenas** para um objeto ausente (`ENOENT` localmente; HTTP 404 `NotFound` ou
`NoSuchKey` no S3), deixando propagar erros de permissão (403), caminhos
inseguros, falhas de conexão e erros ambíguos. O cálculo de uso falha em
diretórios ilegíveis em vez de retornar um total parcial aparentemente completo.
Mantenha dados persistentes fora de runtimes selados da aplicação e do
execution-owner.

## Operações {#operations}

Passe a chave original do objeto para o adaptador S3 ao copiar. Uma chave como `каталог/a b%20.png` preserva tanto o espaço quanto o `%20` literal. O adaptador codifica o cabeçalho de cópia.

| Superfície | Métodos |
| --- | --- |
| Bytes e metadados de objeto | `put`, `get`, `head`, `exists` |
| Listagem e cópia | `list`, `copy` |
| Remoção | `delete`, `deleteMany` com falhas por chave |
| Entrega temporária | `getSignedUrl` |
| Envios multiparte | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo` |

`put` aceita um `Readable` ou `Buffer` do Node e `PutOptions`; `get` retorna uma
stream com metadados de conteúdo e oferece suporte a intervalos de bytes e
leituras condicionais. `list` usa tokens de continuação e pode agrupar prefixos.
Resultados de cópia e envio trazem um ETag e podem trazer um ID de versão do
backend. Não infira versionamento a partir de um campo opcional do resultado.

| Contrato de opção | Campos |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` e `head(key, { signal })` aceitam um `AbortSignal` tanto
no `S3Adapter` quanto no `LocalAdapter`: abortar cancela requisições pendentes do
SDK ou do sistema de arquivos, destrói uma stream S3 não consumida no meio dos
cabeçalhos e interrompe a stream retornada (incluindo leituras por intervalo de
bytes).

`S3Adapter` armazena em cache os resultados de `getStorageInfo()` por `60_000`
ms (`STORAGE_INFO_CACHE_TTL`), agrega varreduras frias simultâneas de bucket
entre chamadores (populando o cache apenas na travessia completa, retornando
cópias rasas e abortando varreduras ativas em `onDestroy()` ou
reinicialização), rejeita tokens de paginação S3 ausentes, em branco, cíclicos
ou que não avançam em `list()`, `listParts()` e `getStorageInfo()`, e retorna
`contentType: ''` nas entradas de `list()` (use `head()` para obter o tipo de
conteúdo armazenado). Inspecione os contadores de transporte de leitura S3 e as
filas de sockets do agente HTTP por meio de
`S3Adapter.getReadMetrics(): S3ReadMetrics` (expondo `S3ReadCounters` numéricos
para `GET`/`HEAD`/`LIST` além de `pool: { active, idle, queued }`, excluindo
`ListParts` e chamadores em espera cancelados, sem chaves, buckets, endpoints ou
cabeçalhos). No `LocalAdapter`, `put()` calcula um ETag MD5 e ignora
`checksumSHA256`, `contentLength` e `singleAttempt`; `get()` lança
`new Error('Not Modified')` em divergência condicional; `list()` define `maxKeys`
como `1000` por padrão (lançando `RangeError` em valores inválidos);
`uploadPart()` valida `partNumber` entre `1..10000`; e `getSignedUrl()` retorna
uma URI `file` local provisória contendo `?expires=<ms>`.

### Envios S3 em tentativa única {#single-attempt-s3-uploads}

Passe `singleAttempt: true` em `PutOptions` quando um envio pertencer a uma
tarefa com controle de capacidade ou rastreamento de idempotência e o SDK S3 não
puder repetir `PutObject` automaticamente. O adaptador envia essa requisição por
meio do seu cliente isolado (`maxAttempts: 1`, `followRegionRedirects: false`)
sem afetar PUTs comuns, leituras, cópias, envios multiparte ou chamadores
simultâneos.

- **Rejeições pré-despacho ou explícitas** se propagam sem alteração: falhas de
  validação, assinatura ou destino fixado antes do envio pela rede, HTTP `3xx`
  (incluindo `301`/`307` sem seguir redirecionamentos), `4xx` explícitos exceto
  `408`, HTTP `507` e `XMinioStorageFull`.
- **Falhas ambíguas pós-despacho** (conexões encerradas, `408`, `5xx` diferentes
  de `507`/`XMinioStorageFull`) lançam `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` preservada; `error.key` retorna a
  chave do objeto mantendo-a fora de `error.message` e da serialização JSON).
- **ETag ausente ou em branco** em um sucesso com `singleAttempt: true` lança
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, que não
  é um `S3PutOutcomeUnknownError`). PUTs comuns mantêm seu comportamento de
  retorno `{ etag }` existente.

Registre a chave única do objeto, o ID da operação e o digest esperado antes do
despacho, concilie resultados incertos com `head(key)` e `get(key)` no mesmo
adaptador e baseie-se em evidências duráveis da aplicação em vez de tratar um
erro de envio ou uma leitura subsequente como prova de confirmação na aplicação.
`singleAttempt` limita apenas as retentativas do SDK — ele não impede reenvios
pelo chamador nem retentativas de proxy.

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### Comprovantes de exclusão em massa {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` captura uma cópia instantânea e remove duplicatas
de `keys` antecipadamente (alterar o array de entrada após a chamada não tem
efeito; a grafia literal exata da chave é preservada) e valida que cada entrada
seja uma string não vazia antes de enviar qualquer lote
(`Invalid S3 deletion key`). As chaves são enviadas em lotes de `1_000` chaves
(`S3_DELETE_BATCH`, `Quiet: false`) e cada chave solicitada em cada lote deve
aparecer **exatamente uma vez** entre `Deleted` e `Errors` com a mesma grafia:

- Chaves ausentes rejeitam com `Incomplete S3 deletion result`.
- Chaves em branco, duplicadas, contraditórias (tanto em `Deleted` quanto em
  `Errors`) ou não relacionadas rejeitam com
  `Unexpected or repeated S3 deletion result`.
- Erros por chave recorrem a `Message || Code || 'Deletion failed'`.

Uma rejeição interrompe imediatamente antes do envio de qualquer lote posterior.
Lotes anteriores podem já ter removido objetos, portanto os chamadores devem
conciliar chaves anteriores em caso de rejeição e ainda assim inspecionar
`errors` sempre que a promise for resolvida.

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

### Fluxo de envio multiparte {#multipart-upload-flow}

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

Para armazenamento local, dê ao serviço acesso exclusivo de gravação à sua
raiz. Operações de objeto rejeitam caminhos que escapem da raiz e links
simbólicos abaixo dela. O diretório `.uploads` e os arquivos auxiliares
`.meta.json` pertencem ao adaptador. Um cursor de listagem pertence ao prefixo e
ao delimitador que o emitiram. Uma página contabiliza tanto objetos quanto
prefixos agrupados em relação a `maxKeys`.

Um ID de envio multiparte fica vinculado à sua chave de objeto original. A
etapa de conclusão confere a numeração e as ETags das partes informadas e monta
o objeto no mesmo sistema de arquivos antes de substituir seu conteúdo. Um
comprovante inválido de uma parte mantém o conteúdo anterior disponível e as
partes enviadas prontas para nova tentativa.

Use `listParts` para obter do backend a numeração e as ETags autoritativas das
partes antes de concluir um envio multiparte. O registro multiparte local fica
em memória e é perdido na reinicialização do processo; use um backend durável
quando essa restrição for inaceitável. O comportamento de URL assinada do
adaptador local também exige uma rota de entrega HTTP na aplicação. O relatório
de uso do S3 é armazenado em cache; ele não funciona como uma barreira atômica
de cota.

## Fronteira da aplicação {#application-boundary}

Resolva uma chave de objeto permitida antes de chamar o adaptador. Aplique
propriedade de recursos, política de acesso, limites de envio e alterações
transacionais de metadados nos serviços da aplicação. Nunca derive autorização
apenas a partir de uma operação de armazenamento bem-sucedida. Erros de
exclusão parcial devem permanecer visíveis para as tarefas de limpeza.

Consulte [limites de composição](../../foundations/composition.md),
[política de acesso compartilhada](../../auth/access-policy.md) e o
[índice da API](../../reference/api-index.mdx) para ver todos os tipos
exportados.
