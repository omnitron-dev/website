---
id: "it/titan/modules/storage"
slug: "/it/docs/titan/modules/storage"
title: "Modulo di archiviazione titan-storage"
description: "Archiviazione a oggetti locale e S3 dietro un unico contratto di adattatore in streaming."
locale: "it"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Modulo di archiviazione titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornisce `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` e il token di iniezione `STORAGE_ADAPTER`. Gestisce i byte degli
oggetti e il ciclo di vita dell'adattatore. I record degli account,
l'autorizzazione, i tenant, le quote, i link di condivisione e i metadati
dell'applicazione restano a carico del codice applicativo.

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
opzioni `forRootAsync` o `isGlobal`) e registra l'adattatore selezionato
utilizzando le dipendenze di configurazione e logging di Titan. Il pacchetto
include attualmente le dipendenze dell'SDK S3; scegliere il backend locale evita
di inizializzare un client S3, ma non rimuove tali pacchetti dall'installazione.
Entrambi gli adattatori implementano la stessa interfaccia di streaming lato
server; non si tratta di un client di upload per il browser.

## Configurazione e ciclo di vita {#configuration-and-lifecycle}

| Backend | Configurazione |
| --- | --- |
| Locale | `storage.local.basePath`; valore predefinito `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opzionali `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Se `storage.s3` è assente, S3 legge `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` dall'ambiente — tutte e quattro le variabili
devono essere impostate, altrimenti l'inizializzazione genera un'eccezione.
Fornire le credenziali tramite la configurazione di runtime. L'inizializzazione
locale risolve il percorso configurato rispetto alla directory di lavoro
dell'applicazione senza creare file. La prima operazione di archiviazione crea e
convalida la directory radice; le operazioni concorrenti condividono questo
lavoro. Un adattatore locale inutilizzato lascia quindi intatto il filesystem
quando un altro provider serve l'applicazione. Un'inizializzazione fallita si
propaga a ogni chiamante in attesa e può essere ritentata dopo aver risolto il
problema di archiviazione.

L'inizializzazione di S3 crea due client SDK che condividono un unico pool di
socket HTTP — il client standard con retry e un client dedicato a tentativo
singolo per le scritture con `singleAttempt: true` — e non registra nei log
alcun valore di bucket o endpoint. `toJSON()` restituisce `{ backend: 's3' }`,
in modo che la serializzazione dell'adattatore non possa esporre configurazione,
credenziali o client. `onDestroy()` distrugge entrambi i client e cancella la
destinazione attiva. La gestione del ciclo di vita spetta a Titan quando
l'adattatore è registrato come provider del modulo. Un chiamante che istanzia
direttamente un adattatore deve invocarne manualmente il ciclo di vita.

### Pinning di una destinazione S3 {#pinning-an-s3-destination}

Quando le operazioni di archiviazione devono indirizzare un unico bucket ed
endpoint verificati — mai un endpoint AWS implicito nell'ambiente o una
configurazione di runtime modificata — esegui il pinning di una `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`) caricata da un piano
affidabile indipendente:

- `S3Adapter.createVerified(config, logger, expected)` inizializza un nuovo
  adattatore e ne verifica il percorso attivo senza effettuare chiamate di rete,
  distruggendo l'adattatore se la verifica fallisce (la chiamata a `onDestroy()`
  resta comunque a carico del chiamante).
- Su un adattatore iniettato tramite DI, esegui il narrowing con
  `storage instanceof S3Adapter` e invoca `storage.assertDestination(expected)`
  dopo l'inizializzazione.
- `endpoint` deve essere un'origine HTTP o HTTPS esplicita e priva di
  credenziali (senza userinfo, prefisso di percorso, query string o fragment);
  `bucket`, `region` (predefinito `'us-east-1'`) e `forcePathStyle` (predefinito
  `true`) devono corrispondere esattamente.
- Una volta eseguito il pinning, il middleware verifica sia la configurazione
  corrente sia la richiesta HTTP risolta (`protocol`, `hostname`, `port` e
  prefisso di percorso del bucket) prima di ogni invio tramite SDK — **inclusi
  i retry**, `getSignedUrl()` e `getStorageInfo()` (anche prima di restituire
  l'utilizzo memorizzato nella cache). Per le operazioni a tentativo singolo
  `put(..., { singleAttempt: true })`, `head()`, `get()`,
  `deleteVersionOnce()` e `scanPrefix()`, l'adattatore con pinning impone
  inoltre chiavi oggetto non ambigue (niente segmenti punto, backslash o
  caratteri di controllo), verifica esattamente il metodo HTTP serializzato, il
  percorso con escape, `host`, i parametri di query e l'assenza di
  `x-amz-copy-source` immediatamente prima del trasporto, e ricontrolla il pin
  attivo al ritorno (prevenendo l'invio duplicato su `putOnce` e distruggendo le
  risposte `GET`/`HEAD` tardive in caso di deriva della destinazione).
- Qualsiasi discrepanza della destinazione, instradamento non valido o deriva
  della configurazione genera l'errore sanitizzato
  `S3 destination is unavailable or has changed` senza esporre credenziali, URL
  o nomi di bucket. Un adattatore con pinning rifiuta la reinizializzazione
  (`onInit()` genera un'eccezione anche dopo `onDestroy()`); istanzia un nuovo
  `S3Adapter` dopo aver modificato le impostazioni o ruotato le credenziali.

Il pinning verifica l'instradamento risolto della richiesta rispetto al piano
atteso; non può identificare cosa si trovi dietro un nome DNS o un proxy,
annullare una richiesta già inviata né dimostrare l'autorizzazione del
chiamante.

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

Sia `LocalAdapter.exists()` sia `S3Adapter.exists()` restituiscono `false`
**solo** per un oggetto mancante (`ENOENT` in locale; HTTP 404 `NotFound` o
`NoSuchKey` su S3), lasciando propagare gli errori di autorizzazione (403), i
percorsi non sicuri, gli errori di connessione e gli errori ambigui. Il calcolo
dello spazio utilizzato fallisce sulle directory non leggibili anziché
restituire un totale parziale apparentemente completo. Mantieni i dati
persistenti al di fuori dei runtime sigillati dell'applicazione e
dell'execution owner.

## Operazioni {#operations}

Passa la chiave originale dell'oggetto all'adattatore S3 durante la copia. Una chiave come `каталог/a b%20.png` mantiene sia lo spazio sia il valore letterale `%20`. L'adattatore codifica l'header di copia.

| Superficie | Metodi |
| --- | --- |
| Byte e metadati dell'oggetto | `put`, `get`, `head`, `exists` |
| Elenco e copia | `list`, `copy` |
| Rimozione | `delete`, `deleteMany` con errori per singola chiave, `deleteVersionOnce` (S3 con versioning) |
| Distribuzione temporanea | `getSignedUrl` |
| Upload multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilizzo | `getStorageInfo`, `scanPrefix` (inventario S3 limitato senza cache) |

`put` accetta un `Readable` di Node o un `Buffer` e `PutOptions`; `get` restituisce uno stream con i metadati del contenuto e supporta intervalli di byte e letture condizionali. `list` utilizza token di continuazione e può raggruppare i prefissi. I risultati di copia e upload contengono un ETag e possono includere un ID di versione del backend. Non dedurre la presenza del versioning da un campo facoltativo del risultato.

| Contratto delle opzioni | Campi |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` e `head(key, { signal })` accettano un `AbortSignal` sia su `S3Adapter` sia su `LocalAdapter`: l'annullamento interrompe le richieste SDK o filesystem in sospeso, distrugge uno stream S3 non ancora reclamato durante la ricezione degli header e arresta lo stream restituito (incluse le letture di intervalli di byte).

`S3Adapter` memorizza nella cache i risultati di `getStorageInfo()` per `60_000` ms (`STORAGE_INFO_CACHE_TTL`), accorpa le scansioni concorrenti a freddo del bucket tra i chiamanti (popolando la cache solo al completamento della scansione, restituendo copie superficiali e annullando le scansioni attive su `onDestroy()` o alla reinizializzazione), rifiuta i token di paginazione S3 mancanti, vuoti, ciclici o non progressivi su `list()`, `listParts()` e `getStorageInfo()`, e restituisce `contentType: ''` sulle voci di `list()` (usa `head()` per ottenere il content type archiviato). Puoi ispezionare i contatori del trasporto di lettura S3 e le code dei socket dell'agente HTTP tramite il metodo d'istanza `storage.getReadMetrics(): S3ReadMetrics` su un `S3Adapter` inizializzato (che espone `S3ReadCounters` numerici per `GET`/`HEAD`/`LIST` oltre a `pool: { active, idle, queued }`, escludendo `ListParts` e i waiter annullati, senza chiavi, bucket, endpoint o header; lancia un'eccezione se chiamato prima di `onInit()`). Su `LocalAdapter`, `put()` calcola un ETag MD5 e ignora `checksumSHA256`, `contentLength` e `singleAttempt`; `get()` lancia `new Error('Not Modified')` in caso di mancata corrispondenza condizionale; `list()` imposta `maxKeys` a `1000` per impostazione predefinita (lanciando `RangeError` per valori non validi); `uploadPart()` valida `partNumber` nell'intervallo `1..10000`; e `getSignedUrl()` restituisce un URI `file` locale segnaposto con `?expires=<ms>`.

### Upload S3 a singolo tentativo {#single-attempt-s3-uploads}

Passa `singleAttempt: true` in `PutOptions` quando un upload appartiene a un job a capacità controllata o tracciato per idempotenza e l'SDK S3 non deve ritentare automaticamente `PutObject`. L'adattatore invia la richiesta tramite il proprio client isolato (`maxAttempts: 1`, `followRegionRedirects: false`) senza influenzare le operazioni PUT ordinarie, le letture, le copie, gli upload multipart o i chiamanti concorrenti.

- **I rifiuti pre-invio o espliciti** si propagano invariati: errori di validazione, firma o destinazione fissata prima dell'invio in rete, HTTP `3xx` (inclusi `301`/`307` senza seguire i reindirizzamenti), `4xx` espliciti eccetto `408`, HTTP `507` e `XMinioStorageFull`.
- **I fallimenti ambigui post-invio** (connessioni interrotte, `408`, `5xx` diversi da `507`/`XMinioStorageFull`) lanciano `S3PutOutcomeUnknownError` (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, con `cause` preservata; `error.key` restituisce la chiave dell'oggetto mantenendola esclusa da `error.message` e dalla serializzazione JSON).
- **Un ETag mancante o vuoto** in una risposta di successo con `singleAttempt: true` lancia `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, che non è un `S3PutOutcomeUnknownError`). Le operazioni PUT ordinarie mantengono il comportamento esistente di restituzione di `{ etag }`.

Registra la chiave univoca dell'oggetto, l'ID dell'operazione e il digest atteso prima dell'invio, riconcilia gli esiti incerti con `head(key)` e `get(key)` sullo stesso adattatore e fai affidamento su prove applicative durevoli invece di trattare un errore di upload o una lettura successiva come prova di commit applicativo. `singleAttempt` limita solo i tentativi dell'SDK: non impedisce eventuali replay del chiamante o nuovi tentativi da parte dei proxy.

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

### Eliminazione di una versione a singolo tentativo (`deleteVersionOnce`) {#single-attempt-version-deletion}

Su un bucket S3 fissato con versioning abilitato, chiama `storage.deleteVersionOnce(expected, key, versionId)` per eliminare una singola versione immutabile verificata dell'oggetto tramite il client isolato a singolo tentativo (`maxAttempts: 1`, `followRegionRedirects: false`):

- Rifiuta **prima dell'invio** (`Invalid S3 version deletion target`) in caso di `versionId` vuoto, composto da soli spazi, con caratteri non stampabili o troppo lungo (`> 1024`), valori letterali `'null'`/`'undefined'`/`'*'` (senza distinzione tra maiuscole e minuscole), oppure `key` ambigua (segmenti punto, backslash, caratteri di controllo, `> 1024` byte UTF-8, Unicode non valido).
- Verifica `expected` rispetto al pin attivo, controlla l'esatto metodo `DELETE` serializzato, l'host, il percorso con escape e la query `versionId` (rifiutando parametri di query aggiuntivi diversi da `x-id=DeleteObject`) immediatamente prima del trasporto, e ricontrolla il pin attivo al ritorno.
- Risolve `{ versionId }` **solo** con HTTP `204`, `VersionId === versionId` corrispondente e `!DeleteMarker`. Qualsiasi altro stato post-invio, ricevuta mancante o non corrispondente, deriva della destinazione o errore di trasporto lancia `S3DeleteVersionOutcomeUnknownError` (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Non ritentare mai alla cieca e non ripiegare su `delete()` basato sulla sola chiave; riconcilia la coppia esatta `(key, versionId)` prima di rilasciare la quota.

### Inventario limitato per prefisso (`scanPrefix`) {#bounded-prefix-inventory}

Per la riconciliazione delle quote rispetto allo stato S3 reale, chiama `storage.scanPrefix(expected, prefix, { signal, maxPages })` su un `S3Adapter` fissato. A differenza di `getStorageInfo()`, `scanPrefix` non partecipa mai alla cache di utilizzo di 60 secondi:

- Valida un `prefix` non vuoto e ben formato (`<= 1024` byte UTF-8) e un intero sicuro `maxPages >= 1` (`Invalid S3 prefix scan bounds`), e verifica l'esatta richiesta `GET` `ListObjectsV2` serializzata (`list-type=2`, `max-keys=1000`, `prefix`, `continuation-token`, nessun `delimiter` né parametri extra) su ogni pagina.
- Impone HTTP `200` (`$metadata.httpStatusCode === 200`, rifiutando risposte parziali come `206`), rifiuta risposte con `StartAfter` o `Delimiter` non vuoti in modo che elenchi parziali o con limite inferiore non possano attestare un prefisso vuoto prima di regolare la quota di archiviazione, impone un ordinamento stretto dei byte UTF-8 delle chiavi e fallisce esplicitamente in caso di dimensioni mancanti, negative o non sicure, `CommonPrefixes`, chiavi ripetute o paginazione incompleta / oltre il limite (`Incomplete or inconsistent S3 prefix page`, `Invalid S3 prefix object`, `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`), restituendo `{ usedBytes, objectCount }` solo dopo aver verificato l'ultima pagina.

### Ricevute di eliminazione massiva {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` acquisisce uno snapshot e deduplica `keys` in anticipo (la mutazione dell'array di input dopo la chiamata non ha effetto; l'ortografia letterale esatta della chiave viene preservata) e valida che ogni elemento sia una stringa non vuota prima di inviare qualsiasi batch (`Invalid S3 deletion key`). Le chiavi vengono inviate in batch da `1_000` chiavi (`S3_DELETE_BATCH`, `Quiet: false`) e ogni chiave richiesta in ciascun batch deve comparire **esattamente una volta** tra `Deleted` ed `Errors` con la medesima grafia:

- Le chiavi mancanti vengono rifiutate con `Incomplete S3 deletion result`.
- Le chiavi vuote, duplicate, contraddittorie (presenti sia in `Deleted` sia in `Errors`) o non correlate vengono rifiutate con `Unexpected or repeated S3 deletion result`.
- Gli errori per singola chiave ricorrono a `Message || Code || 'Deletion failed'`.

Un rifiuto interrompe immediatamente l'operazione prima dell'invio di qualsiasi batch successivo. I batch precedenti potrebbero aver già rimosso degli oggetti, quindi i chiamanti devono riconciliare le chiavi precedenti in caso di rifiuto e ispezionare comunque `errors` ogni volta che la promise si risolve.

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

Per lo storage locale, concedi al servizio l'accesso esclusivo in scrittura alla sua root. Le operazioni sugli oggetti rifiutano i percorsi che escono dalla root e i collegamenti simbolici al di sotto di essa. La directory `.uploads` e i file sidecar `.meta.json` appartengono all'adattatore. Un cursore di elenco appartiene al prefisso e al delimitatore che lo hanno emesso. Una pagina conteggia sia gli oggetti sia i prefissi raggruppati rispetto a `maxKeys`.

Un ID di upload multipart è vincolato alla chiave originale dell'oggetto. La finalizzazione valida i numeri di parte e gli ETag forniti e assembla l'oggetto sullo stesso filesystem prima di sostituirne il contenuto. Una ricevuta di parte non valida lascia disponibile il contenuto precedente e mantiene pronte le parti caricate per un nuovo tentativo.

Usa `listParts` per ottenere i numeri di parte e gli ETag autorevoli dal backend prima di completare un upload multipart. Il tracciamento multipart locale risiede in memoria e viene perso al riavvio del processo; utilizza un backend durevole quando questo vincolo non è accettabile. Anche il comportamento degli URL firmati dell'adattatore locale richiede una rotta applicativa HTTP per la distribuzione. Il reporting dell'utilizzo di S3 è memorizzato nella cache; non costituisce un controllo atomico delle quote.

## Confine applicativo {#application-boundary}

Risolvi una chiave oggetto consentita prima di chiamare l'adattatore. Applica nei servizi applicativi la titolarità delle risorse, la policy di accesso, i limiti di upload e le modifiche transazionali dei metadati. Non dedurre mai l'autorizzazione semplicemente da un'operazione di storage riuscita. Gli errori di eliminazione parziale devono rimanere visibili ai job di pulizia.

Consulta [i confini di composizione](../../foundations/composition.md), [la policy di accesso condivisa](../../auth/access-policy.md) e l'[indice delle API](../../reference/api-index.mdx) per i tipi esportati completi.
