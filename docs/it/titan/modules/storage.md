---
id: "it/titan/modules/storage"
slug: "/it/docs/titan/modules/storage"
title: "Modulo titan-storage"
description: "Archiviazione oggetti locale e S3 dietro un unico contratto di adapter in streaming."
locale: "it"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Modulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornisce `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e il token di iniezione `STORAGE_ADAPTER`.
Gestisce i byte degli oggetti e il ciclo di vita dell'adapter. I record degli account,
l'autorizzazione, i tenant, le quote, i link di condivisione e i metadati applicativi
rimangono nel codice dell'applicazione.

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

Il modulo registra un singolo adapter selezionato utilizzando le dipendenze di configurazione
e logger di Titan. Il pacchetto include attualmente le dipendenze dell'SDK S3; scegliere
il backend locale evita di inizializzare un client S3, ma non rimuove quei pacchetti
dall'installazione. Entrambi gli adapter implementano la stessa interfaccia di streaming
lato server; non si tratta di un client di caricamento per browser.

## Configurazione e ciclo di vita {#configuration-and-lifecycle}

| Backend | Configurazione |
| --- | --- |
| Locale | `storage.local.basePath`; valore predefinito `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opzionali `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Se `storage.s3` è assente, S3 legge `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` dall'ambiente. Fornisci le credenziali tramite la
configurazione di runtime. L'inizializzazione locale risolve il percorso configurato rispetto
alla directory di lavoro dell'applicazione senza creare file. La prima operazione di
archiviazione crea e convalida la root; le operazioni concorrenti condividono questo lavoro.
Un adapter locale inutilizzato lascia quindi intatto il filesystem quando un altro
provider serve l'applicazione. Un'inizializzazione fallita si propaga a ogni chiamante in attesa
e può essere ritentata dopo aver risolto il problema di archiviazione.

L'inizializzazione di S3 crea il proprio client; la fase di teardown lo distrugge. La titolarità
del ciclo di vita appartiene a Titan quando l'adapter è registrato come provider del modulo.
Un chiamante che costruisce direttamente un adapter deve invocarne autonomamente il ciclo di vita.

`exists()` restituisce `false` per un oggetto mancante. Errori di permesso, percorsi non sicuri
e metadati corrotti restano errori. Il calcolo dello spazio utilizzato fallisce su directory
illeggibili invece di restituire un totale parziale apparentemente completo.
Mantieni i dati persistenti al di fuori dei runtime sigillati dell'applicazione e dell'execution-owner.

## Operazioni {#operations}

Passa la chiave originale dell'oggetto all'adapter S3 durante la copia. Una chiave come `каталог/a b%20.png` mantiene sia il proprio spazio sia il `%20` letterale. L'adapter codifica l'header di copia.

| Area funzionale | Metodi |
| --- | --- |
| Byte e metadati degli oggetti | `put`, `get`, `head`, `exists` |
| Elenco e copia | `list`, `copy` |
| Rimozione | `delete`, `deleteMany` con errori per singola chiave |
| Distribuzione temporanea | `getSignedUrl` |
| Caricamenti multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilizzo dello spazio | `getStorageInfo` |

`put` accetta un `Readable` di Node o un `Buffer` e `PutOptions`; `get` restituisce uno
stream con i metadati del contenuto e supporta intervalli di byte e letture condizionali.
`list` utilizza token di continuazione e può raggruppare i prefissi. I risultati di copia e caricamento
includono un ETag e possono includere un ID di versione del backend. Non dedurre la presenza del versioning da
un campo opzionale del risultato.

| Contratto delle opzioni | Campi |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` memorizza nella cache i risultati di `getStorageInfo()` per `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
e raggruppa le chiamate a `deleteMany` in batch di `1_000` chiavi (`S3_DELETE_BATCH`).

### Lettura/scrittura in streaming e URL firmati {#streaming-and-signed-urls}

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

### Flusso di caricamento multipart {#multipart-upload-flow}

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

Per l'archiviazione locale, assegna al servizio l'accesso esclusivo in scrittura alla sua root.
Le operazioni sugli oggetti rifiutano i percorsi che escono dalla root e i collegamenti simbolici al di sotto
di essa. La directory `.uploads` e i file sidecar `.meta.json` appartengono all'adapter.
Un cursore di elenco appartiene al prefisso e al delimitatore che lo hanno generato.
Una pagina conteggia sia gli oggetti sia i prefissi raggruppati ai fini di `maxKeys`.

Un ID di caricamento multipart è vincolato alla sua chiave oggetto originale. La finalizzazione
convalida i numeri di parte e gli ETag forniti e assembla l'oggetto sullo stesso filesystem
prima di sostituirne il contenuto. Una ricevuta di parte non valida lascia
disponibile il contenuto precedente e le parti caricate pronte per un nuovo tentativo.

Usa `listParts` per ottenere i numeri di parte e gli ETag autorevoli del backend
prima di completare un caricamento multipart. La contabilità multipart locale risiede in memoria
e va persa al riavvio del processo; utilizza un backend durevole quando questo vincolo non è
accettabile. Anche il comportamento degli URL firmati dell'adapter locale richiede una rotta HTTP
di distribuzione nell'applicazione. Il reporting dell'utilizzo su S3 è memorizzato nella cache; non costituisce un controllo atomico delle quote.

## Confine applicativo {#application-boundary}

Risolvi una chiave oggetto consentita prima di invocare l'adapter. Applica la titolarità
delle risorse, le policy di accesso, i limiti di caricamento e le modifiche transazionali ai metadati
nei servizi applicativi. Non dedurre mai l'autorizzazione semplicemente dal successo
di un'operazione di archiviazione. Gli errori di eliminazione parziale devono restare visibili ai job di pulizia.

Consulta [confini di composizione](../../foundations/composition.md),
[policy di accesso condivisa](../../auth/access-policy.md) e l'[indice delle API](../../reference/api-index.mdx)
per l'elenco completo dei tipi esportati.
