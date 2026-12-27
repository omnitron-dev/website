---
id: "it/titan/modules/storage"
slug: "/it/docs/titan/modules/storage"
title: "Modulo titan-storage"
description: "Object storage locale e S3 dietro un unico contratto di adapter in streaming."
locale: "it"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# Modulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornisce `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` e il token di iniezione `STORAGE_ADAPTER`.
Gestisce i byte degli oggetti e il ciclo di vita dell'adapter. Record degli account, autorizzazione,
tenant, quote, link di condivisione e metadati applicativi restano responsabilità del codice applicativo.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Il modulo registra l'adapter selezionato utilizzando le dipendenze di configurazione e logger di Titan.
Il pacchetto include attualmente le dipendenze dell'SDK S3; la scelta del backend locale
evita di inizializzare un client S3, ma non rimuove tali pacchetti dall'installazione.
Entrambi gli adapter implementano la stessa interfaccia di streaming lato server;
non si tratta di un client di caricamento per browser.

## Configurazione e ciclo di vita {#configuration-and-lifecycle}

| Backend | Configurazione |
| --- | --- |
| Locale | `storage.local.basePath`; valore predefinito `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opzionali `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Se `storage.s3` è assente, S3 legge `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` dall'ambiente. Fornire le credenziali tramite la
configurazione a runtime. L'inizializzazione locale risolve il percorso configurato rispetto
alla directory di lavoro dell'applicazione senza creare file. La prima operazione di
archiviazione crea e valida la directory radice; le operazioni concorrenti condividono questa attività.
Un adapter locale inutilizzato lascia quindi intatto il filesystem quando un altro
provider serve l'applicazione. Un'inizializzazione fallita viene propagata a ogni chiamante
in attesa e può essere ritentata dopo aver risolto il problema di archiviazione.

L'inizializzazione S3 crea il proprio client; la chiusura lo distrugge. La titolarità
del ciclo di vita appartiene a Titan quando l'adapter è registrato come provider del modulo.
Un chiamante che costruisce direttamente un adapter deve invocarne personalmente il ciclo di vita.

`exists()` restituisce `false` per un oggetto mancante. Errori di permessi, percorsi non sicuri
e metadati corrotti continuano a generare errori. Il calcolo dello spazio utilizzato fallisce sulle
directory non leggibili anziché restituire un totale parziale apparentemente completo.
Mantenere i dati persistenti al di fuori dei runtime sigillati dell'applicazione e dell'execution-owner.

## Operazioni {#operations}

Passare la chiave originale dell'oggetto all'adapter S3 durante la copia. Una chiave come `каталог/a b%20.png` conserva sia lo spazio sia il valore letterale `%20`. L'adapter codifica l'intestazione di copia.

| Superficie | Metodi |
| --- | --- |
| Byte e metadati dell'oggetto | `put`, `get`, `head`, `exists` |
| Elenco e copia | `list`, `copy` |
| Rimozione | `delete`, `deleteMany` con errori per singola chiave |
| Consegna temporanea | `getSignedUrl` |
| Caricamenti multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilizzo | `getStorageInfo` |

`put` accetta un `Readable` di Node o un `Buffer` e `PutOptions`; `get` restituisce uno
stream con i metadati del contenuto e supporta intervalli di byte e letture condizionali.
`list` utilizza token di continuazione e può raggruppare i prefissi. I risultati di copia e caricamento
includono un ETag e possono includere un ID di versione del backend. Non dedurre il versioning da
un campo opzionale del risultato.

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

Per l'archiviazione locale, concedere al servizio l'accesso esclusivo in scrittura alla sua directory radice.
Le operazioni sugli oggetti rifiutano i percorsi che escono dalla radice e i collegamenti simbolici al di sotto
di essa. La directory `.uploads` e i file sidecar `.meta.json` appartengono all'adapter.
Un cursore di elenco è legato al prefisso e al delimitatore che lo hanno generato.
Una pagina conteggia sia gli oggetti sia i prefissi raggruppati nel limite `maxKeys`.

Un ID di caricamento multipart è vincolato alla chiave originale dell'oggetto. La finalizzazione
valida i numeri di parte e gli ETag forniti e assembla l'oggetto sullo
stesso filesystem prima di sostituirne il contenuto. Una ricevuta di parte non valida lascia
disponibile il contenuto precedente e le parti caricate pronte per un nuovo tentativo.

Utilizzare `listParts` per ottenere i numeri di parte e gli ETag autorevoli del backend
prima di completare un caricamento multipart. Il tracciamento multipart locale risiede in memoria
e viene perso al riavvio del processo; utilizzare un backend durevole quando questo vincolo non è
accettabile. Il comportamento degli URL firmati dell'adapter locale richiede inoltre una rotta HTTP
applicativa per la consegna. Il report dell'utilizzo S3 è memorizzato in cache; non costituisce un controllo atomico delle quote.

## Confine applicativo {#application-boundary}

Risolvere una chiave oggetto consentita prima di chiamare l'adapter. Applicare la titolarità delle risorse,
le policy di accesso, i limiti di caricamento e le modifiche transazionali dei metadati nei
servizi applicativi. Non dedurre mai l'autorizzazione semplicemente da un'operazione di
archiviazione riuscita. Gli errori di eliminazione parziale devono rimanere visibili ai job di pulizia.

Consultare [i confini di composizione](../../foundations/composition.md),
[la policy di accesso condivisa](../../auth/access-policy.md) e l'[indice delle API](../../reference/api-index.mdx) per l'elenco completo dei tipi esportati.
