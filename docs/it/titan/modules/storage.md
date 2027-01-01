---
id: "it/titan/modules/storage"
slug: "/it/docs/titan/modules/storage"
title: "Modulo titan-storage"
description: "Archiviazione oggetti locale e S3 dietro un unico contratto di adapter in streaming."
locale: "it"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornisce `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule` e il token di iniezione
`STORAGE_ADAPTER`. Gestisce i byte degli oggetti e il ciclo di vita
dell'adapter. I record degli account, l'autorizzazione, i tenant, le quote, i
link di condivisione e i metadati applicativi restano responsabilità del codice
applicativo.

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
opzioni `forRootAsync` o `isGlobal`) e registra un adapter selezionato
utilizzando le dipendenze di configurazione e logging di Titan. Il pacchetto
include attualmente le dipendenze dell'SDK S3; scegliere il backend locale
evita di inizializzare un client S3, ma non rimuove tali pacchetti
dall'installazione. Entrambi gli adapter implementano la stessa interfaccia di
streaming lato server; questo non è un client di upload per browser.

## Configurazione e ciclo di vita {#configuration-and-lifecycle}

| Backend | Configurazione |
| --- | --- |
| Locale | `storage.local.basePath`; valore predefinito `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opzionali `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Se `storage.s3` è assente, S3 legge `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` dall'ambiente — tutte e quattro le variabili
devono essere impostate, altrimenti l'inizializzazione solleva un'eccezione.
Fornire le credenziali tramite la configurazione runtime. L'inizializzazione
locale risolve il percorso configurato rispetto alla directory di lavoro
dell'applicazione senza creare file. La prima operazione di archiviazione crea e
valida la radice; le operazioni concorrenti condividono questo lavoro. Un
adapter locale inutilizzato lascia quindi intatto il filesystem quando un altro
provider serve l'applicazione. Un'inizializzazione fallita raggiunge ogni
chiamante in attesa e può essere ritentata dopo aver risolto il problema di
archiviazione.

L'inizializzazione S3 crea due client SDK che condividono un unico pool di
socket HTTP — il client standard con retry e un client dedicato a singolo
tentativo per le scritture con `singleAttempt: true` — e non registra nei log
alcun valore di bucket o endpoint. `toJSON()` restituisce `{ backend: 's3' }`
affinché la serializzazione dell'adapter non possa esporre configurazione,
credenziali o client. `onDestroy()` distrugge entrambi i client e cancella la
destinazione attiva. La proprietà del ciclo di vita appartiene a Titan quando
l'adapter è registrato come provider di modulo. Un chiamante che costruisce
direttamente un adapter deve invocarne il ciclo di vita in autonomia.

### Vincolo di una destinazione S3 {#pinning-an-s3-destination}

Quando le operazioni di archiviazione devono indirizzare un unico bucket e un
unico endpoint verificati — mai un endpoint AWS ambientale né una
configurazione runtime modificata — è necessario vincolare una `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`) caricata da un piano
attendibile indipendente:

- `S3Adapter.createVerified(config, logger, expected)` inizializza un nuovo
  adapter e ne verifica il percorso attivo senza effettuare chiamate di rete,
  distruggendo l'adapter se la verifica fallisce (il chiamante resta comunque
  responsabile di `onDestroy()`).
- Su un adapter iniettato tramite DI, restringere il tipo con
  `storage instanceof S3Adapter` e chiamare
  `storage.assertDestination(expected)` dopo l'inizializzazione.
- `endpoint` deve essere un'origine HTTP o HTTPS esplicita e priva di
  credenziali (nessun userinfo, prefisso di percorso, query string o
  frammento); `bucket`, `region` (predefinito `'us-east-1'`) e `forcePathStyle`
  (predefinito `true`) devono corrispondere esattamente.
- Una volta applicato il vincolo, il middleware verifica sia la configurazione
  corrente sia la richiesta HTTP risolta (`protocol`, `hostname`, `port` e
  prefisso del percorso del bucket) prima di ogni invio all'SDK — **inclusi i
  retry**, `getSignedUrl()` e `getStorageInfo()` (persino prima di restituire
  l'utilizzo memorizzato nella cache).
- Qualsiasi mancata corrispondenza della destinazione, instradamento non valido
  o deriva della configurazione solleva l'errore sanitizzato
  `S3 destination is unavailable or has changed` senza esporre credenziali,
  URL o nomi di bucket. Un adapter vincolato rifiuta la reinizializzazione
  (`onInit()` solleva un'eccezione anche dopo `onDestroy()`); costruire un nuovo
  `S3Adapter` dopo aver modificato le impostazioni o ruotato le credenziali.

Il vincolo verifica il percorso risolto della richiesta rispetto al piano
atteso; non può identificare cosa si trovi dietro un nome DNS o un proxy,
annullare una richiesta già inviata o dimostrare l'autorizzazione del chiamante.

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

Sia `LocalAdapter.exists()` che `S3Adapter.exists()` restituiscono `false`
**solo** per un oggetto mancante (`ENOENT` in locale; HTTP 404 `NotFound` o
`NoSuchKey` su S3), lasciando propagare errori di permessi (403), percorsi non
sicuri, errori di connessione ed errori ambigui. Il calcolo dell'utilizzo
fallisce sulle directory non leggibili anziché restituire un totale parziale
apparentemente completo. Mantenere i dati persistenti al di fuori dei runtime
sigillati dell'applicazione e dell'execution owner.

## Operazioni {#operations}

Passare la chiave originale dell'oggetto all'adapter S3 durante la copia. Una
chiave come `каталог/a b%20.png` conserva sia lo spazio sia il `%20` letterale.
L'adapter codifica l'header di copia.

| Superficie | Metodi |
| --- | --- |
| Byte e metadati dell'oggetto | `put`, `get`, `head`, `exists` |
| Elenco e copia | `list`, `copy` |
| Rimozione | `delete`, `deleteMany` con errori per singola chiave |
| Distribuzione temporanea | `getSignedUrl` |
| Caricamenti multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilizzo | `getStorageInfo` |

`put` accetta un `Readable` di Node o un `Buffer` e `PutOptions`; `get`
restituisce uno stream con i metadati del contenuto e supporta intervalli di
byte e letture condizionali. `list` utilizza token di continuazione e può
raggruppare i prefissi. I risultati di copia e caricamento includono un ETag e
possono includere un ID di versione del backend. Non dedurre il versioning da
un campo di risultato opzionale.

| Contratto opzioni | Campi |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` e `head(key, { signal })` accettano un `AbortSignal` sia
su `S3Adapter` sia su `LocalAdapter`: l'interruzione annulla le richieste SDK o
filesystem in sospeso, distrugge uno stream S3 non ancora reclamato a metà
degli header e arresta lo stream restituito (incluse le letture a intervalli di
byte).

`S3Adapter` memorizza nella cache i risultati di `getStorageInfo()` per
`60_000` ms (`STORAGE_INFO_CACHE_TTL`), unifica le scansioni a freddo
concorrenti del bucket tra i chiamanti (popolando la cache solo al termine di
una scansione completa, restituendo copie superficiali e interrompendo le
scansioni attive su `onDestroy()` o reinizializzazione), rifiuta token di
paginazione S3 mancanti, vuoti, ciclici o che non avanzano in `list()`,
`listParts()` e `getStorageInfo()`, e restituisce `contentType: ''` sulle voci
di `list()` (usare `head()` per il content type memorizzato). Ispezionare i
contatori di trasporto in lettura S3 e le code dei socket dell'agente HTTP
tramite `S3Adapter.getReadMetrics(): S3ReadMetrics` (che espone `S3ReadCounters`
numerici per `GET`/`HEAD`/`LIST` più `pool: { active, idle, queued }`,
escludendo `ListParts` e i chiamanti in attesa annullati, senza chiavi, bucket,
endpoint o header). Su `LocalAdapter`, `put()` calcola un ETag MD5 e ignora
`checksumSHA256`, `contentLength` e `singleAttempt`; `get()` solleva
`new Error('Not Modified')` in caso di mancata corrispondenza condizionale;
`list()` imposta `maxKeys` predefinito a `1000` (sollevando `RangeError` su
valori non validi); `uploadPart()` valida `partNumber` nell'intervallo
`1..10000`; e `getSignedUrl()` restituisce un URI `file` locale segnaposto con
`?expires=<ms>`.

### Caricamenti S3 a singolo tentativo {#single-attempt-s3-uploads}

Passare `singleAttempt: true` in `PutOptions` quando un caricamento appartiene
a un job con controllo di capacità o tracciamento dell'idempotenza e l'SDK S3 non
deve ritentare `PutObject` automaticamente. L'adapter invia tale richiesta
attraverso il suo client isolato (`maxAttempts: 1`,
`followRegionRedirects: false`) senza influenzare PUT ordinari, letture, copie,
caricamenti multipart o chiamanti concorrenti.

- **Rifiuti pre-invio o espliciti** si propagano invariati: errori di
  validazione, firma o destinazione vincolata prima dell'invio su rete, HTTP
  `3xx` (inclusi `301`/`307` senza seguire i reindirizzamenti), `4xx` espliciti
  eccetto `408`, HTTP `507` e `XMinioStorageFull`.
- **Errori ambigui post-invio** (connessioni interrotte, `408`, `5xx` diversi da
  `507`/`XMinioStorageFull`) sollevano `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` preservata; `error.key` restituisce
  la chiave dell'oggetto mantenendola esclusa da `error.message` e dalla
  serializzazione JSON).
- **ETag mancante o vuoto** su un successo con `singleAttempt: true` solleva
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, non un
  `S3PutOutcomeUnknownError`). I PUT ordinari mantengono il comportamento di
  ritorno esistente `{ etag }`.

Registrare la chiave univoca dell'oggetto, l'ID dell'operazione e il digest
atteso prima dell'invio, riconciliare gli esiti incerti con `head(key)` e
`get(key)` sullo stesso adapter e fare affidamento su evidenze applicative
durevoli anziché considerare un errore di caricamento o una lettura successiva
come prova di commit applicativo. `singleAttempt` limita soltanto i retry
dell'SDK — non impedisce riproduzioni da parte del chiamante né retry dei proxy.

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

### Ricevute di eliminazione in blocco {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` crea uno snapshot e deduplica `keys` in anticipo
(mutare l'array di input dopo la chiamata non ha effetto; l'ortografia letterale
esatta delle chiavi viene preservata) e valida che ogni voce sia una stringa
non vuota prima di inviare qualsiasi batch (`Invalid S3 deletion key`). Le
chiavi vengono inviate in batch da `1_000` chiavi (`S3_DELETE_BATCH`,
`Quiet: false`) e ogni chiave richiesta in ciascun batch deve comparire
**esattamente una volta** tra `Deleted` ed `Errors` con ortografia
corrispondente:

- Le chiavi mancanti provocano il rigetto con
  `Incomplete S3 deletion result`.
- Chiavi vuote, duplicate, contraddittorie (presenti sia in `Deleted` che in
  `Errors`) o non correlate provocano il rigetto con
  `Unexpected or repeated S3 deletion result`.
- Gli errori per singola chiave ricadono su `Message || Code || 'Deletion failed'`.

Un rigetto si arresta immediatamente prima che venga inviato qualsiasi batch
successivo. I batch precedenti potrebbero aver già rimosso degli oggetti, quindi
i chiamanti devono riconciliare le chiavi precedenti in caso di rigetto e
continuare a ispezionare `errors` ogniqualvolta la promise si risolve.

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

Per l'archiviazione locale, concedere al servizio l'accesso in scrittura
esclusivo alla sua radice. Le operazioni sugli oggetti rifiutano i percorsi che
escono dalla radice e i collegamenti simbolici al di sotto di essa. La
directory `.uploads` e i file collaterali `.meta.json` appartengono all'adapter.
Un cursore di elenco appartiene al prefisso e al delimitatore che lo hanno
emesso. Una pagina conteggia sia gli oggetti sia i prefissi raggruppati verso
`maxKeys`.

Un ID di caricamento multipart è associato alla sua chiave oggetto originale.
La finalizzazione valida i numeri di parte e gli ETag forniti e assembla
l'oggetto sullo stesso filesystem prima di sostituirne il contenuto. Una
ricevuta di parte errata lascia disponibili i contenuti precedenti e le parti
caricate pronte per un nuovo tentativo.

Usare `listParts` per ottenere dal backend i numeri di parte e gli ETag
autorevoli prima di completare un caricamento multipart. La contabilità
multipart locale risiede in memoria e va persa al riavvio del processo; usare
un backend durevole quando tale vincolo non è accettabile. Anche il
comportamento degli URL firmati dell'adapter locale richiede una rotta HTTP
applicativa per la distribuzione. La segnalazione dell'utilizzo S3 è memorizzata
nella cache; non costituisce un controllo atomico delle quote.

## Confine applicativo {#application-boundary}

Risolvere una chiave oggetto consentita prima di chiamare l'adapter. Applicare
la proprietà delle risorse, le policy di accesso, i limiti di caricamento e le
modifiche transazionali ai metadati nei servizi applicativi. Non derivare mai
l'autorizzazione semplicemente da un'operazione di archiviazione riuscita. Gli
errori di eliminazione parziale devono rimanere visibili ai job di pulizia.

Consultare [confini di composizione](../../foundations/composition.md),
[policy di accesso condivisa](../../auth/access-policy.md) e
l'[indice API](../../reference/api-index.mdx) per l'elenco completo dei tipi
esportati.
