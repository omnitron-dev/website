---
id: "it/titan/modules/storage"
slug: "/it/docs/titan/modules/storage"
title: "Modulo titan-storage"
description: "Archiviazione di oggetti locale e su S3 dietro un unico contratto adapter in streaming."
locale: "it"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# Modulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornisce `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e il token di injection `STORAGE_ADAPTER`.
Gestisce i byte degli oggetti e il ciclo di vita dell'adapter. Record degli account, autorizzazione,
tenant, quote, link di condivisione e metadati applicativi restano responsabilità del codice applicativo.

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

Il modulo mette a disposizione `StorageModule.forRoot({ backend: 's3' | 'local' })` (senza
opzioni `forRootAsync` o `isGlobal`) e registra l'adapter selezionato utilizzando
le dipendenze di configurazione e logging di Titan. Il pacchetto include attualmente le dipendenze
dell'SDK S3; scegliere il backend locale evita l'inizializzazione di un client S3,
ma non rimuove tali pacchetti dall'installazione. Entrambi gli adapter implementano
la stessa interfaccia di streaming lato server; non si tratta di un client di upload per browser.

## Configurazione e ciclo di vita {#configuration-and-lifecycle}

| Backend | Configurazione |
| --- | --- |
| Locale | `storage.local.basePath`; il valore predefinito è `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opzionali `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Se `storage.s3` non è presente, S3 legge `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` dall'ambiente: tutte e quattro le variabili devono
essere impostate, altrimenti l'inizializzazione solleva un'eccezione. Fornire le credenziali tramite
la configurazione runtime. L'inizializzazione locale risolve il percorso configurato rispetto
alla directory di lavoro dell'applicazione senza creare file. La prima operazione
di archiviazione crea e valida la directory radice; le operazioni concorrenti condividono questo lavoro.
Un adapter locale inutilizzato lascia quindi il filesystem intatto quando l'applicazione
è servita da un altro provider. Un'inizializzazione fallita raggiunge ogni chiamante
in attesa e può essere ritentata dopo aver risolto il problema di archiviazione.

L'inizializzazione di S3 crea il relativo client; la fase di teardown lo distrugge. La gestione del ciclo di vita
spetta a Titan quando l'adapter è registrato come provider del modulo. Un chiamante
che istanzia direttamente un adapter deve invocarne manualmente il ciclo di vita.

`LocalAdapter.exists()` restituisce `false` per un oggetto mancante, lasciando
propagare come errori i problemi di permessi, i percorsi non sicuri e i metadati corrotti.
`S3Adapter.exists()` restituisce `false` su qualsiasi errore di `HeadObject` (inclusi errori di autenticazione,
permessi o rete), quindi verifica direttamente `head()` quando devi
distinguere gli oggetti mancanti dagli errori di trasporto o di credenziali. Il calcolo
dello spazio utilizzato fallisce sulle directory non leggibili anziché restituire un
totale parziale apparentemente completo. Mantieni i dati persistenti al di fuori dei runtime
sigillati dell'applicazione e dell'execution owner.

## Operazioni {#operations}

Passa la chiave originale dell'oggetto all'adapter S3 durante la copia. Una chiave come `каталог/a b%20.png` mantiene sia lo spazio sia il valore letterale `%20`. L'adapter codifica l'header di copia.

| Superficie | Metodi |
| --- | --- |
| Byte e metadati dell'oggetto | `put`, `get`, `head`, `exists` |
| Elenco e copia | `list`, `copy` |
| Rimozione | `delete`, `deleteMany` con errori per singola chiave |
| Distribuzione temporanea | `getSignedUrl` |
| Upload multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilizzo | `getStorageInfo` |

`put` accetta un `Readable` o un `Buffer` di Node e `PutOptions`; `get` restituisce uno
stream con i metadati del contenuto e supporta intervalli di byte e letture condizionali.
`list` utilizza token di continuazione e può raggruppare i prefissi. I risultati di copia e upload
includono un ETag e possono includere un ID di versione del backend. Non dedurre l'attivazione del versioning
da un campo opzionale nel risultato.

| Contratto delle opzioni | Campi |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` memorizza nella cache i risultati di `getStorageInfo()` per `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
raggruppa le chiamate `deleteMany` in blocchi di `1_000` chiavi (`S3_DELETE_BATCH`) e
restituisce `contentType: ''` sulle voci di `list()` (usa `head()` per ottenere il content type
archiviato). Su `LocalAdapter`, `put()` calcola un ETag MD5 e ignora
`checksumSHA256` / `contentLength`; `get()` solleva `new Error('Not Modified')`
in caso di mancata corrispondenza condizionale; `list()` imposta `maxKeys` a `1000` per impostazione predefinita (sollevando
`RangeError` per valori non validi); `uploadPart()` valida `partNumber` nell'intervallo `1..10000`; e `getSignedUrl()`
restituisce un URI `file` locale segnaposto con `?expires=<ms>`.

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

### Flusso di upload multipart {#multipart-upload-flow}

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

Per l'archiviazione locale, concedi al servizio l'accesso esclusivo in scrittura alla sua directory radice.
Le operazioni sugli oggetti rifiutano i percorsi che escono dalla directory radice e i collegamenti simbolici al di sotto
di essa. La directory `.uploads` e i file sidecar `.meta.json` appartengono all'adapter.
Un cursore di elenco appartiene al prefisso e al delimitatore che lo hanno generato.
Una pagina conta sia gli oggetti sia i prefissi raggruppati rispetto a `maxKeys`.

Un ID di upload multipart è vincolato alla chiave originale dell'oggetto. La finalizzazione
valida i numeri di parte e gli ETag forniti e assembla l'oggetto sullo
stesso filesystem prima di sostituirne il contenuto. Una ricevuta di parte non valida lascia
disponibili i contenuti precedenti e le parti caricate pronte per un nuovo tentativo.

Usa `listParts` per ottenere i numeri di parte e gli ETag autorevoli del backend
prima di completare un upload multipart. Il tracciamento locale degli upload multipart risiede in memoria
e viene perso al riavvio del processo; usa un backend persistente quando questo vincolo
non è accettabile. Il comportamento degli URL firmati dell'adapter locale richiede inoltre una rotta
applicativa per la distribuzione HTTP. La segnalazione dell'utilizzo su S3 è memorizzata in cache; non rappresenta un controllo atomico sulle quote.

## Confine applicativo {#application-boundary}

Risolvi una chiave oggetto consentita prima di chiamare l'adapter. Applica la titolarità
delle risorse, le policy di accesso, i limiti di upload e le modifiche transazionali ai metadati
all'interno dei servizi applicativi. Non dedurre mai l'autorizzazione semplicemente dal successo
di un'operazione di archiviazione. Gli errori di eliminazione parziale devono rimanere visibili ai job di pulizia.

Consulta [i confini di composizione](../../foundations/composition.md),
[la policy di accesso condivisa](../../auth/access-policy.md) e
[l'indice delle API](../../reference/api-index.mdx) per l'elenco completo dei tipi esportati.
