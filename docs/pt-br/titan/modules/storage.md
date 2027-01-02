---
id: "pt-br/titan/modules/storage"
slug: "/pt-br/docs/titan/modules/storage"
title: "Módulo titan-storage"
description: "Armazenamento de objetos local e S3 por trás de um único contrato de adaptador por streaming."
locale: "pt-br"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Módulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornece `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` e o token de injeção `STORAGE_ADAPTER`. Ele é responsável pelos bytes dos objetos
e pelo ciclo de vida do adaptador. Registros de conta, autorização, tenants, cotas, links de
compartilhamento e metadados da aplicação continuam sendo responsabilidade do código da aplicação.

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

O módulo fornece `StorageModule.forRoot({ backend: 's3' | 'local' })` (sem as opções
`forRootAsync` ou `isGlobal`) e registra um adaptador selecionado usando as
dependências de configuração e logger do Titan. Atualmente, o pacote inclui as
dependências do SDK do S3; escolher o backend local evita inicializar um cliente S3,
mas não remove esses pacotes da instalação. Ambos os adaptadores implementam
a mesma interface de streaming no lado do servidor; este não é um cliente de upload para navegador.

## Configuração e ciclo de vida {#configuration-and-lifecycle}

| Backend | Configuração |
| --- | --- |
| Local | `storage.local.basePath`; o padrão é `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opcionais: `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Se `storage.s3` estiver ausente, o S3 lê `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` do ambiente — todas as quatro variáveis precisam
estar definidas ou a inicialização lançará um erro. Forneça as credenciais por meio
da configuração em tempo de execução. A inicialização local resolve o caminho configurado em relação
ao diretório de trabalho da aplicação sem criar arquivos. A primeira operação de
armazenamento cria e valida a raiz; operações concorrentes compartilham esse trabalho.
Portanto, um adaptador local não utilizado deixa o sistema de arquivos intacto quando outro
provedor atende à aplicação. Uma falha de inicialização alcança todos os chamadores em espera
e pode ser tentada novamente após o problema de armazenamento ser corrigido.

A inicialização do S3 cria dois clientes do SDK compartilhando um único pool de sockets HTTP — o
cliente padrão com retentativas e um cliente dedicado de tentativa única para
gravações com `singleAttempt: true` — e não registra valores de bucket nem de endpoint nos logs.
`toJSON()` retorna `{ backend: 's3' }` para que a serialização do adaptador não vaze
configurações, credenciais ou clientes. `onDestroy()` destrói ambos os clientes e
limpa o destino ativo. A responsabilidade pelo ciclo de vida pertence ao Titan quando o
adaptador é registrado como um provedor do módulo. Um chamador que constrói um adaptador
diretamente precisa invocar o ciclo de vida por conta própria.

### Fixando um destino S3 {#pinning-an-s3-destination}

Quando as operações de armazenamento precisam direcionar para um único bucket e endpoint revisados — nunca para um
endpoint padrão da AWS do ambiente nem para uma configuração modificada em tempo de execução — fixe um `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`) carregado de um plano confiável
independente:

- `S3Adapter.createVerified(config, logger, expected)` inicializa um novo
  adaptador e verifica sua rota ativa sem fazer chamadas de rede, destruindo
  o adaptador se a verificação falhar (o chamador ainda é responsável por `onDestroy()`).
- Em um adaptador injetado por DI, faça o narrowing com `storage instanceof S3Adapter` e chame
  `storage.assertDestination(expected)` após a inicialização.
- `endpoint` precisa ser uma origem HTTP ou HTTPS explícita e sem credenciais (sem
  userinfo, prefixo de caminho, query string ou fragmento); `bucket`, `region` (padrão
  `'us-east-1'`) e `forcePathStyle` (padrão `true`) devem corresponder exatamente.
- Uma vez fixado, o middleware verifica tanto a configuração atual quanto a requisição
  HTTP resolvida (`protocol`, `hostname`, `port` e o prefixo de caminho do bucket) antes
  de cada envio do SDK — **incluindo retentativas**, `getSignedUrl()` e
  `getStorageInfo()` (mesmo antes de retornar o uso em cache). Em chamadas de tentativa única
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`
  e `scanPrefix()`, o adaptador fixado também impõe chaves de objeto
  inequívocas (sem segmentos de ponto, barras invertidas ou caracteres de controle), verifica o
  método HTTP serializado exato, o caminho escapado, `host`, parâmetros de consulta e ausência de
  `x-amz-copy-source` imediatamente antes do transporte, e verifica novamente a fixação ativa no
  retorno (evitando envio duplicado em `putOnce` e destruindo respostas `GET`/`HEAD`
  tardias caso ocorra desvio de destino).
- Qualquer divergência de destino, rota inválida ou desvio de configuração lança o
  erro sanitizado `S3 destination is unavailable or has changed` sem vazar
  credenciais, URLs ou nomes de bucket. Um adaptador fixado rejeita reinicialização
  (`onInit()` lança erro mesmo após `onDestroy()`); construa um novo `S3Adapter`
  após alterar configurações ou rotacionar credenciais.

A fixação verifica a rota da requisição resolvida em relação ao seu plano esperado; ela
não consegue identificar o que está por trás de um nome DNS ou proxy, cancelar uma requisição já
enviada nem comprovar a autorização do chamador.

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

Tanto `LocalAdapter.exists()` quanto `S3Adapter.exists()` retornam `false` **apenas**
para um objeto ausente (`ENOENT` localmente; HTTP 404 `NotFound` ou `NoSuchKey` no
S3), permitindo que erros de permissão (403), caminhos inseguros, falhas de conexão
e erros ambíguos se propaguem. O cálculo de uso
falha em diretórios ilegíveis em vez de retornar um total parcial aparentemente
completo. Mantenha dados persistentes fora dos runtimes selados da aplicação e
do proprietário de execução.

## Operações {#operations}

Passe a chave original do objeto ao adaptador S3 ao copiar. Uma chave como `каталог/a b%20.png` mantém tanto o espaço quanto o `%20` literal. O adaptador codifica o cabeçalho de cópia.

| Superfície | Métodos |
| --- | --- |
| Bytes e metadados do objeto | `put`, `get`, `head`, `exists` |
| Listagem e cópia | `list`, `copy` |
| Remoção | `delete`, `deleteMany` com falhas por chave, `deleteVersionOnce` (S3 com versionamento) |
| Entrega temporária | `getSignedUrl` |
| Uploads multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Uso | `getStorageInfo`, `scanPrefix` (inventário S3 limitado sem cache) |

`put` aceita um `Readable` ou `Buffer` do Node e `PutOptions`; `get` retorna um
stream com metadados de conteúdo e oferece suporte a intervalos de bytes e leituras condicionais.
`list` usa tokens de continuação e pode agrupar prefixos. Os resultados de cópia e upload
trazem um ETag e podem incluir um ID de versão do backend. Não infira versionamento a partir
de um campo opcional do resultado.

| Contrato de opção | Campos |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` e `head(key, { signal })` aceitam um `AbortSignal` tanto
no `S3Adapter` quanto no `LocalAdapter`: o cancelamento interrompe requisições pendentes do SDK ou do sistema de arquivos,
destrói um stream S3 não reivindicado em meio aos cabeçalhos e para o stream
retornado (incluindo leituras por intervalo de bytes).

O `S3Adapter` armazena em cache os resultados de `getStorageInfo()` por `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
consolida varreduras frias concorrentes de bucket entre chamadores (preenchendo o cache apenas
na travessia completa, retornando cópias rasas e cancelando varreduras ativas em
`onDestroy()` ou na reinicialização), rejeita tokens de paginação do S3 ausentes, em branco, cíclicos ou que não avançam
em `list()`, `listParts()` e `getStorageInfo()`, e
retorna `contentType: ''` nas entradas de `list()` (use `head()` para obter o tipo de conteúdo armazenado). Inspecione os contadores de transporte de leitura do S3 e as filas de sockets do agente HTTP por meio do
método de instância `storage.getReadMetrics(): S3ReadMetrics` em um `S3Adapter` inicializado
(expondo `S3ReadCounters` numéricos para `GET`/`HEAD`/`LIST` além de
`pool: { active, idle, queued }`, excluindo `ListParts` e chamadores em espera cancelados,
sem chaves, buckets, endpoints ou cabeçalhos; lança erro se chamado antes de `onInit()`). No `LocalAdapter`, `put()` calcula um ETag MD5 e ignora
`checksumSHA256`, `contentLength` e `singleAttempt`; `get()` lança `new Error('Not Modified')`
em caso de divergência condicional; `list()` define `maxKeys` como `1000` por padrão (lançando
`RangeError` para valores inválidos); `uploadPart()` valida `partNumber` no intervalo `1..10000`; e `getSignedUrl()`
retorna um URI `file` local de espaço reservado contendo `?expires=<ms>`.

### Uploads S3 de tentativa única {#single-attempt-s3-uploads}

Passe `singleAttempt: true` em `PutOptions` quando um upload pertencer a uma
tarefa com controle de capacidade ou rastreamento de idempotência e o SDK do S3 não puder repetir
`PutObject` automaticamente. O adaptador envia essa requisição por meio do seu cliente
isolado (`maxAttempts: 1`, `followRegionRedirects: false`) sem afetar
PUTs comuns, leituras, cópias, uploads multipart ou chamadores concorrentes.

- **Rejeições pré-envio ou explícitas** propagam-se sem alterações: falhas de validação,
  assinatura ou destino fixado antes do envio pela rede, HTTP `3xx`
  (incluindo `301`/`307` sem seguir redirecionamentos), `4xx` explícito exceto
  `408`, HTTP `507` e `XMinioStorageFull`.
- **Falhas ambíguas pós-envio** (conexões interrompidas, `408`, `5xx` diferentes
  de `507`/`XMinioStorageFull`) lançam `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` preservado; `error.key` retorna a
  chave do objeto mantendo-a fora de `error.message` e da serialização JSON).
- **ETag ausente ou em branco** em um sucesso com `singleAttempt: true` lança
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, não sendo um
  `S3PutOutcomeUnknownError`). PUTs comuns mantêm seu comportamento existente de
  retorno `{ etag }`.

Registre a chave única do objeto, o ID da operação e o digest esperado antes do envio,
concilie resultados incertos com `head(key)` e `get(key)` no mesmo
adaptador e confie em evidências duráveis da aplicação em vez de tratar um erro de upload
ou uma leitura subsequente como prova de confirmação da aplicação. `singleAttempt` limita
apenas as tentativas do SDK — ele não impede repetições do chamador nem novas tentativas de proxy.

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

### Exclusão de versão em tentativa única (`deleteVersionOnce`) {#single-attempt-version-deletion}

Em um bucket S3 fixado e com versionamento, chame
`storage.deleteVersionOnce(expected, key, versionId)` para excluir uma versão
imutável revisada do objeto por meio do cliente isolado de tentativa única
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Rejeita **antes do envio** (`Invalid S3 version deletion target`) quando
  `versionId` estiver vazio/com espaços em branco/não imprimível/longo demais (`> 1024`), for literalmente
  `'null'`/`'undefined'`/`'*'` (sem distinção entre maiúsculas e minúsculas), ou quando `key` for ambígua (segmentos de
  ponto, barras invertidas, caracteres de controle, `> 1024` bytes UTF-8, Unicode
  inválido).
- Verifica `expected` em relação à fixação ativa, confere exatamente o método
  `DELETE` serializado, o host, o caminho escapado e a query `versionId` (rejeitando parâmetros
  de query extras além de `x-id=DeleteObject`) imediatamente antes do transporte, e
  verifica novamente a fixação ativa no retorno.
- Resolve `{ versionId }` **apenas** em HTTP `204` com
  `VersionId === versionId` correspondente e `!DeleteMarker`. Qualquer outro status
  pós-envio, recibo ausente/divergente, desvio de destino ou falha de transporte
  lança `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Nunca tente novamente às cegas nem recorra
  a `delete()` apenas com a chave; concilie o par exato `(key, versionId)` antes de
  liberar a cota.

### Inventário limitado de prefixo (`scanPrefix`) {#bounded-prefix-inventory}

Para conciliação de cota com o estado ativo do S3, chame
`storage.scanPrefix(expected, prefix, { signal, maxPages })` em um `S3Adapter`
fixado. Ao contrário de `getStorageInfo()`, `scanPrefix` nunca entra no cache de
uso de 60 segundos:

- Valida um `prefix` não vazio e bem formado (`<= 1024` bytes UTF-8) e um inteiro
  seguro `maxPages >= 1` (`Invalid S3 prefix scan bounds`), e verifica a
  requisição `GET` `ListObjectsV2` exata serializada (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, sem `delimiter` ou parâmetros extras) em cada página.
- Impõe HTTP `200` (`$metadata.httpStatusCode === 200`, rejeitando respostas
  parciais como `206`), rejeita respostas com `StartAfter` ou `Delimiter` não vazios
  para que listagens parciais ou com limite inferior não possam comprovar um prefixo vazio
  antes de liquidar a cota de armazenamento, impõe ordenação estrita de chaves em bytes UTF-8 e
  falha explicitamente em tamanhos ausentes, negativos ou inseguros, `CommonPrefixes`,
  chaves repetidas ou paginação incompleta / excedida (`Incomplete or
  inconsistent S3 prefix page`, `Invalid S3 prefix object`,
  `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`),
  retornando `{ usedBytes, objectCount }` somente após a verificação da página final.

### Recibos de exclusão em massa {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` captura um snapshot e remove duplicatas de `keys` antecipadamente (alterar
o array de entrada após a chamada não tem efeito; a grafia literal exata da chave é
preservada) e valida que cada entrada é uma string não vazia antes de enviar
qualquer lote (`Invalid S3 deletion key`). As chaves são enviadas em lotes de `1_000` chaves
(`S3_DELETE_BATCH`, `Quiet: false`) e cada chave solicitada em cada lote deve
aparecer **exatamente uma vez** entre `Deleted` e `Errors` com grafia correspondente:

- Chaves ausentes rejeitam com `Incomplete S3 deletion result`.
- Chaves em branco, duplicadas, contraditórias (tanto em `Deleted` quanto em `Errors`) ou não relacionadas
  rejeitam com `Unexpected or repeated S3 deletion result`.
- Erros por chave recorrem a `Message || Code || 'Deletion failed'`.

Uma rejeição interrompe imediatamente o processo antes do envio de qualquer lote posterior. Lotes anteriores
podem já ter removido objetos, portanto os chamadores devem conciliar as chaves anteriores em caso de
rejeição e ainda inspecionar `errors` sempre que a promise for resolvida.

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

Para armazenamento local, conceda ao serviço acesso exclusivo de gravação à sua raiz.
As operações de objeto rejeitam caminhos que escapem da raiz e links simbólicos abaixo
dela. O diretório `.uploads` e os arquivos auxiliares `.meta.json` pertencem ao adaptador.
Um cursor de listagem pertence ao prefixo e ao delimitador que o emitiram.
Uma página contabiliza tanto objetos quanto prefixos agrupados no limite de `maxKeys`.

Um ID de upload multipart é vinculado à chave original do objeto. A finalização
confere a numeração e as ETags das partes informadas e monta o objeto no
mesmo sistema de arquivos antes de substituir o conteúdo. Um recibo de parte inválido mantém
o conteúdo anterior disponível e as partes enviadas prontas para nova tentativa.

Use `listParts` para obter do backend as ETags e a numeração oficial das partes
antes de concluir um upload multipart. O controle multipart local fica em memória
e é perdido ao reiniciar o processo; use um backend durável quando essa restrição for
inaceitável. O comportamento de URL assinada do adaptador local também exige uma rota de entrega
HTTP da aplicação. O relatório de uso do S3 é armazenado em cache; ele não é um controle atômico de cota.

## Fronteira da aplicação {#application-boundary}

Resolva uma chave de objeto permitida antes de chamar o adaptador. Aplique a posse do
recurso, a política de acesso, os limites de upload e as alterações transacionais de metadados nos
serviços da aplicação. Nunca derive autorização apenas de uma operação de armazenamento
bem-sucedida. Erros de exclusão parcial devem permanecer visíveis para as tarefas de limpeza.

Consulte [limites de composição](../../foundations/composition.md),
[política de acesso compartilhada](../../auth/access-policy.md) e o
[índice da API](../../reference/api-index.mdx) para ver todos os tipos exportados.
