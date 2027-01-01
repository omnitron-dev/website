---
id: "it/titan/modules/storage"
slug: "/it/docs/titan/modules/storage"
title: "Modulo titan-storage"
description: "Archiviazione oggetti locale e S3 dietro un unico contratto adapter in streaming."
locale: "it"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornisce `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e il token di injection `STORAGE_ADAPTER`.
Gestisce i byte degli oggetti e il ciclo di vita dell'adapter. I record degli
account, l'autorizzazione, i tenant, le quote, i link di condivisione e i
metadati applicativi restano responsabilità del codice applicativo.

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

Il modulo espone `StorageModule.forRoot({ backend: 's3' | 'local' })` (senza
opzioni `forRootAsync` o `isGlobal`) e registra l'adapter selezionato utilizzando
le dipendenze di configurazione e logger di Titan. Il pacchetto include
attualmente le dipendenze dell'SDK S3; la scelta del backend locale evita
l'inizializzazione di un client S3, ma non rimuove tali pacchetti dall'installazione.
Entrambi gli adapter implementano la stessa interfaccia di streaming lato server:
non si tratta di un client di upload per browser.

## Configurazione e ciclo di vita {#configuration-and-lifecycle}

| Backend | Configurazione |
| --- | --- |
| Locale | `storage.local.basePath`; valore predefinito `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opzionali `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Se `storage.s3` è assente, S3 legge `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` dall'ambiente: tutte e quattro le variabili devono
essere impostate, altrimenti l'inizializzazione solleva un'eccezione. Fornisci
le credenziali tramite la configurazione a runtime. L'inizializzazione locale
risolve il percorso configurato rispetto alla directory di lavoro
dell'applicazione senza creare file. La prima operazione di storage crea e
valida la root; le operazioni concorrenti condividono questo lavoro. Un adapter
locale inutilizzato lascia quindi intatto il filesystem quando un altro
provider serve l'applicazione. Un'inizializzazione fallita raggiunge ogni
chiamante in attesa e può essere ritentata dopo aver risolto il problema di
storage.

L'inizializzazione S3 crea il proprio client; lo smontaggio lo distrugge. La
titolarità del ciclo di vita spetta a Titan quando l'adapter è registrato come
provider del modulo. Un chiamante che istanzia direttamente un adapter deve
invocarne personalmente il ciclo di vita.

Sia `LocalAdapter.exists()` che `S3Adapter.exists()` restituiscono `false`
**solo** per un oggetto mancante (`ENOENT` in locale; HTTP 404 `NotFound` o
`NoSuchKey` su S3), lasciando invece propagare errori di permesso (403),
percorsi non sicuri, errori di connessione ed errori ambigui. Il calcolo
dell'utilizzo fallisce sulle directory non leggibili anziché restituire un totale
parziale apparentemente completo. Mantieni i dati persistenti al di fuori dei
runtime sigillati dell'applicazione e dell'execution-owner.

## Operazioni {#operations}

Passa la chiave oggetto originale all'adapter S3 durante la copia. Una chiave come `каталог/a b%20.png` conserva sia lo spazio sia il `%20` letterale. L'adapter codifica l'intestazione di copia.

| Superficie | Metodi |
| --- | --- |
| Byte dell'oggetto e metadati | `put`, `get`, `head`, `exists` |
| Elenco e copia | `list`, `copy` |
| Rimozione | `delete`, `deleteMany` con errori per singola chiave |
| Distribuzione temporanea | `getSignedUrl` |
| Upload multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilizzo | `getStorageInfo` |

`put` accetta un `Readable` o un `Buffer` di Node e `PutOptions`; `get`
restituisce uno stream con i metadati del contenuto e supporta intervalli di
byte e letture condizionali. `list` utilizza token di continuazione e può
raggruppare prefissi. I risultati di copia e upload includono un ETag e possono
includere un ID di versione del backend. Non dedurre il versioning da un campo
opzionale del risultato.

| Contratto delle opzioni | Campi |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` e `head(key, { signal })` accettano un `AbortSignal` sia
su `S3Adapter` sia su `LocalAdapter`: l'annullamento interrompe le richieste
pendenti dell'SDK o del filesystem, distrugge uno stream S3 non ancora reclamato
a metà delle intestazioni e arresta lo stream restituito (comprese le letture
per intervalli di byte).

`S3Adapter` memorizza nella cache i risultati di `getStorageInfo()` per `60_000`
ms (`STORAGE_INFO_CACHE_TTL`), accorpa le scansioni concorrenti a freddo del
bucket tra i chiamanti (popolando la cache solo al completamento della scansione,
restituendo copie superficiali e annullando le scansioni attive su `onDestroy()`
o re-inizializzazione), raggruppa le chiamate `deleteMany` in blocchi da `1_000`
chiavi (`S3_DELETE_BATCH`), rifiuta i token di paginazione S3 mancanti, vuoti,
ciclici o non progressivi su `list()`, `listParts()` e `getStorageInfo()`, e
restituisce `contentType: ''` sulle voci di `list()` (usa `head()` per il
content type memorizzato). Ispeziona i contatori di trasporto in lettura S3 e le
code dei socket dell'agente HTTP tramite `S3Adapter.getReadMetrics(): S3ReadMetrics`
(che espone i `S3ReadCounters` numerici per `GET`/`HEAD`/`LIST` più `pool: { active, idle, queued }`,
escludendo `ListParts` e i waiter annullati, senza chiavi, bucket, endpoint o
intestazioni). Su `LocalAdapter`, `put()` calcola un ETag MD5 e ignora
`checksumSHA256` / `contentLength`; `get()` solleva `new Error('Not Modified')`
in caso di mancata corrispondenza condizionale; `list()` imposta `maxKeys`
predefinito a `1000` (sollevando `RangeError` su valori non validi);
`uploadPart()` valida `partNumber` nell'intervallo `1..10000`; e
`getSignedUrl()` restituisce un URI `file` locale segnaposto con `?expires=<ms>`.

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

Per lo storage locale, concedi al servizio accesso esclusivo in scrittura alla
sua root. Le operazioni sugli oggetti rifiutano i percorsi che escono dalla root
e i link simbolici al di sotto di essa. La directory `.uploads` e i file sidecar
`.meta.json` appartengono all'adapter. Un cursore di elenco appartiene al
prefisso e al delimitatore che lo hanno emesso. Una pagina conteggia sia gli
oggetti sia i prefissi raggruppati ai fini di `maxKeys`.

Un ID di upload multipart è vincolato alla sua chiave oggetto originale. La
finalizzazione valida i numeri di parte e gli ETag forniti e assembla l'oggetto
sullo stesso filesystem prima di sostituirne il contenuto. Una ricevuta di
parte errata lascia disponibile il contenuto precedente e mantiene le parti
caricate pronte per un nuovo tentativo.

Usa `listParts` per ottenere i numeri di parte e gli ETag autorevoli del
backend prima di completare un upload multipart. Il tracciamento multipart
locale risiede in memoria e viene perso al riavvio del processo; usa un backend
durevole quando tale vincolo non è accettabile. Anche il comportamento degli URL
firmati dell'adapter locale richiede una route HTTP applicativa per la
distribuzione. Il reporting dell'utilizzo S3 è memorizzato in cache; non è un
meccanismo atomico di controllo delle quote.

## Confine applicativo {#application-boundary}

Risolvi una chiave oggetto consentita prima di chiamare l'adapter. Applica nei
servizi applicativi la titolarità delle risorse, le policy di accesso, i limiti
di upload e le modifiche transazionali ai metadati. Non dedurre mai
l'autorizzazione dal solo esito positivo di un'operazione di storage. Gli errori
di eliminazione parziale devono rimanere visibili ai job di pulizia.

Consulta [confini di composizione](../../foundations/composition.md),
[policy di accesso condivise](../../auth/access-policy.md) e l'[indice delle
API](../../reference/api-index.mdx) per tutti i tipi esportati.
