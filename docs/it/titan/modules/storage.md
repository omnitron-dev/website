---
id: "it/titan/modules/storage"
slug: "/it/docs/titan/modules/storage"
title: "Modulo titan-storage"
description: "Archiviazione di oggetti locale e S3 dietro un unico contratto di adapter in streaming."
locale: "it"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# Modulo titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fornisce `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` e il token di iniezione `STORAGE_ADAPTER`. È responsabile dei byte
degli oggetti e del ciclo di vita dell'adapter. Record degli account,
autorizzazione, tenant, quote, link di condivisione e metadati applicativi
restano codice applicativo.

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

Il modulo fornisce `StorageModule.forRoot({ backend: 's3' | 'local' })` (senza
opzioni `forRootAsync` o `isGlobal`) e registra l'adapter selezionato utilizzando
le dipendenze di configurazione e logger di Titan. Il pacchetto include
attualmente le dipendenze dell'SDK S3; scegliere il backend locale evita
l'inizializzazione di un client S3, ma non rimuove tali pacchetti
dall'installazione. Entrambi gli adapter implementano la stessa interfaccia di
streaming lato server; questo non è un client di upload per il browser.

## Configurazione e ciclo di vita {#configuration-and-lifecycle}

| Backend | Configurazione |
| --- | --- |
| Locale | `storage.local.basePath`; valore predefinito `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; opzionali `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Se `storage.s3` è assente, S3 legge `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` e `S3_BUCKET` dall'ambiente: tutte e quattro le variabili devono
essere impostate, altrimenti l'inizializzazione solleva un'eccezione. Fornisci
le credenziali tramite la configurazione di runtime. L'inizializzazione locale
risolve il percorso configurato rispetto alla directory di lavoro
dell'applicazione senza creare file. La prima operazione di archiviazione crea e
valida la root; le operazioni concorrenti condividono questo lavoro. Un adapter
locale inutilizzato lascia quindi intatto il filesystem quando un altro
provider serve l'applicazione. Un'inizializzazione fallita raggiunge ogni
chiamante in attesa e può essere ritentata dopo aver risolto il problema di
archiviazione.

L'inizializzazione S3 crea due client SDK che condividono un unico pool di
socket HTTP — il client standard con nuovi tentativi e un client dedicato a
tentativo singolo per le scritture `singleAttempt: true` — e non registra nei
log alcun valore di bucket o endpoint. `toJSON()` restituisce `{ backend: 's3' }`
in modo che la serializzazione dell'adapter non possa esporre configurazione,
credenziali o client. `onDestroy()` distrugge entrambi i client e cancella la
destinazione attiva. La titolarità del ciclo di vita spetta a Titan quando
l'adapter è registrato come provider del modulo. Un chiamante che costruisce
direttamente un adapter deve invocarne personalmente il ciclo di vita.

### Vincolare una destinazione S3 {#pinning-an-s3-destination}

Quando le operazioni di archiviazione devono puntare a un bucket e a un endpoint
verificati — mai a un endpoint AWS ambientale o a una configurazione di runtime
modificata — vincola un'istanza `S3Destination` (`endpoint`, `bucket`, `region`,
`forcePathStyle`) caricata da un piano attendibile e indipendente:

- `S3Adapter.createVerified(config, logger, expected)` inizializza un nuovo
  adapter e ne verifica il percorso attivo senza effettuare chiamate di rete,
  distruggendo l'adapter se la verifica fallisce (il chiamante resta comunque
  responsabile di `onDestroy()`).
- Su un adapter iniettato tramite DI, restringi il tipo con
  `storage instanceof S3Adapter` e chiama `storage.assertDestination(expected)`
  dopo l'inizializzazione.
- `endpoint` deve essere un'origine HTTP o HTTPS esplicita e priva di
  credenziali (senza userinfo, prefisso di percorso, query string o frammento);
  `bucket`, `region` (valore predefinito `'us-east-1'`) e `forcePathStyle`
  (valore predefinito `true`) devono corrispondere esattamente.
- Una volta vincolata la destinazione, il middleware verifica sia la
  configurazione corrente sia la richiesta HTTP risolta (`protocol`, `hostname`,
  `port` e prefisso del percorso del bucket) prima di ogni invio dell'SDK —
  **inclusi i nuovi tentativi**, `getSignedUrl()` e `getStorageInfo()` (anche
  prima di restituire l'utilizzo memorizzato nella cache). Nelle operazioni a
  tentativo singolo `put(..., { singleAttempt: true })`, `head()`, `get()`,
  `deleteVersionOnce()` e `scanPrefix()`, l'adapter vincolato impone inoltre
  chiavi oggetto non ambigue (nessun segmento punto, backslash o carattere di
  controllo), verifica esattamente il metodo HTTP serializzato, il percorso con
  escape, `host`, i parametri di query e l'assenza di `x-amz-copy-source` subito
  prima del trasporto, e ricontrolla il vincolo attivo al ritorno (impedendo
  invii duplicati su `putOnce` e distruggendo le risposte `GET`/`HEAD` tardive
  in caso di deriva della destinazione).
- Qualsiasi mancata corrispondenza della destinazione, percorso non valido o
  deriva della configurazione solleva l'errore sanitizzato `S3 destination is unavailable or has changed`
  senza esporre credenziali, URL o nomi di bucket. Un adapter vincolato rifiuta
  la reinizializzazione (`onInit()` solleva un'eccezione anche dopo
  `onDestroy()`); costruisci un nuovo `S3Adapter` dopo aver modificato le
  impostazioni o ruotato le credenziali.

Il vincolo della destinazione verifica il percorso risolto della richiesta
rispetto al piano atteso; non può identificare ciò che si trova dietro un nome
DNS o un proxy, annullare una richiesta già inviata né dimostrare
l'autorizzazione del chiamante.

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
`NoSuchKey` su S3), lasciando propagare gli errori di permesso (403), i
percorsi non sicuri, gli errori di connessione e gli errori ambigui. Il calcolo
dell'utilizzo fallisce sulle directory non leggibili invece di restituire un
totale parziale apparentemente completo. Mantieni i dati persistenti al di fuori
dei runtime sigillati dell'applicazione e dell'execution owner.

## Operazioni {#operations}

Passa la chiave originale dell'oggetto all'adattatore S3 durante la copia. Una chiave come `каталог/a b%20.png` mantiene sia lo spazio sia il valore letterale `%20`. L'adattatore codifica l'intestazione di copia.

| Area | Metodi |
| --- | --- |
| Byte e metadati dell'oggetto | `put`, `get`, `head`, `exists` |
| Elenco e copia | `list`, `copy` |
| Rimozione | `delete`, `deleteMany` con errori per singola chiave, `deleteVersionOnce` (S3 con versioning) |
| Distribuzione temporanea | `getSignedUrl` |
| Caricamenti multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilizzo | `getStorageInfo`, `scanPrefix` (inventario S3 delimitato senza cache) |

`put` accetta un `Readable` di Node o un `Buffer` e `PutOptions`; `get` restituisce uno
stream con i metadati del contenuto e supporta intervalli di byte e letture condizionali.
`list` utilizza token di continuazione e può raggruppare i prefissi. I risultati di copia e caricamento
includono un ETag e possono includere un ID versione del backend. Non dedurre l'attivazione del versioning da
un campo opzionale nel risultato.

| Contratto delle opzioni | Campi |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` e `head(key, { signal })` accettano un `AbortSignal` sia su
`S3Adapter` sia su `LocalAdapter`: l'annullamento interrompe le richieste in sospeso verso l'SDK o il filesystem,
distrugge uno stream S3 non ancora reclamato a metà degli header e ferma lo stream
restituito (comprese le letture di intervalli di byte).

`S3Adapter` memorizza nella cache i risultati di `getStorageInfo()` per `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
accorpa le scansioni a freddo simultanee del bucket tra i chiamanti (popolando la cache solo
al completamento dell'attraversamento, restituendo copie superficiali e annullando le scansioni attive su
`onDestroy()` o alla reinizializzazione), rifiuta i token di paginazione S3 mancanti, vuoti, ciclici o che non avanzano
su `list()`, `listParts()` e `getStorageInfo()`, e
restituisce `contentType: ''` nelle voci di `list()` (usa `head()` per ottenere il content type
memorizzato). È possibile ispezionare i contatori del trasporto di lettura S3 e le code dei socket dell'agente HTTP tramite il
metodo di istanza `storage.getReadMetrics(): S3ReadMetrics` su un
`S3Adapter` inizializzato (che espone `S3ReadCounters` numerici per `GET`/`HEAD`/`LIST` oltre a
`pool: { active, idle, queued }`, escludendo `ListParts` e gli elementi in attesa annullati,
senza chiavi, bucket, endpoint o header; solleva un'eccezione se chiamato prima di `onInit()`). Su `LocalAdapter`, `put()` calcola un ETag MD5 e ignora
`checksumSHA256`, `contentLength` e `singleAttempt`; `get()` solleva `new Error('Not Modified')`
in caso di mancata corrispondenza condizionale; `list()` imposta per impostazione predefinita `maxKeys` a `1000` (sollevando
`RangeError` per valori non validi); `uploadPart()` convalida `partNumber` nell'intervallo `1..10000`; e `getSignedUrl()`
restituisce un URI `file` locale segnaposto con `?expires=<ms>`.

### Caricamenti S3 a tentativo singolo {#single-attempt-s3-uploads}

Passa `singleAttempt: true` in `PutOptions` quando un caricamento appartiene a un
job con controllo della capacità o tracciamento dell'idempotenza e l'SDK S3 non deve ritentare
`PutObject` automaticamente. L'adattatore invia quella richiesta tramite il suo client
isolato (`maxAttempts: 1`, `followRegionRedirects: false`) senza influire su
PUT ordinari, letture, copie, caricamenti multipart o chiamanti simultanei.

- **Rifiuti pre-invio o espliciti** vengono propagati invariati: errori di convalida,
  firma o destinazione fissata prima dell'invio in rete, HTTP `3xx`
  (inclusi `301`/`307` senza seguire i reindirizzamenti), `4xx` espliciti eccetto
  `408`, HTTP `507` e `XMinioStorageFull`.
- **Errori ambigui post-invio** (connessioni interrotte, `408`, `5xx` diversi
  da `507`/`XMinioStorageFull`) sollevano `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` preservato; `error.key` restituisce la
  chiave dell'oggetto escludendola però da `error.message` e dalla serializzazione JSON).
- **ETag mancante o vuoto** in caso di successo con `singleAttempt: true` solleva
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, che non è un
  `S3PutOutcomeUnknownError`). I PUT ordinari mantengono il comportamento di ritorno esistente `{ etag }`.

Registra la chiave univoca dell'oggetto, l'ID dell'operazione e il digest atteso prima dell'invio,
riconcilia gli esiti incerti con `head(key)` e `get(key)` sullo stesso
adattatore e fai affidamento su prove applicative durevoli anziché considerare un errore di caricamento
o una lettura successiva come prova del commit applicativo. `singleAttempt` limita
solo i tentativi dell'SDK — non impedisce ripetizioni da parte del chiamante o tentativi del proxy.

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

### Eliminazione della versione a tentativo singolo (`deleteVersionOnce`) {#single-attempt-version-deletion}

Su un bucket S3 fissato e con versioning abilitato, chiama
`storage.deleteVersionOnce(expected, key, versionId)` per eliminare una singola versione
immutabile verificata dell'oggetto tramite il client isolato a tentativo singolo
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Rifiuta **prima dell'invio** (`Invalid S3 version deletion target`) in caso di
  `versionId` vuoto/con soli spazi/non stampabile/troppo lungo (`> 1024`), valori letterali
  `'null'`/`'undefined'`/`'*'` (senza distinzione tra maiuscole e minuscole) o `key` ambigua (segmenti
  con punti, backslash, caratteri di controllo, `> 1024` byte UTF-8, Unicode non valido).
- Verifica `expected` rispetto al pin attivo, controlla esattamente il metodo serializzato
  `DELETE`, l'host, il percorso con escape e il parametro query `versionId` (rifiutando parametri
  query aggiuntivi diversi da `x-id=DeleteObject`) immediatamente prima del trasporto e
  ricontrolla il pin attivo al ritorno.
- Risolve `{ versionId }` **solo** su HTTP `204` con `VersionId === versionId` corrispondente
  e `!DeleteMarker`. Qualsiasi altro stato post-invio, ricevuta mancante/non corrispondente,
  deviazione della destinazione o errore di trasporto solleva `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Non ritentare mai alla cieca né ripiegare
  su `delete()` basato sulla sola chiave; riconcilia l'esatta coppia `(key, versionId)` prima
  di rilasciare la quota.

### Inventario delimitato per prefisso (`scanPrefix`) {#bounded-prefix-inventory}

Per la riconciliazione della quota rispetto allo stato S3 in tempo reale, chiama
`storage.scanPrefix(expected, prefix, { signal, maxPages })` su un
`S3Adapter` fissato. A differenza di `getStorageInfo()`, `scanPrefix` non utilizza mai la cache
di utilizzo di 60 secondi:

- Convalida un `prefix` non vuoto e ben formato (`<= 1024` byte UTF-8) e un intero sicuro
  `maxPages >= 1` (`Invalid S3 prefix scan bounds`), e verifica l'esatta
  richiesta `GET` `ListObjectsV2` serializzata (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, senza `delimiter` o parametri aggiuntivi) su ogni pagina.
- Impone un ordinamento rigoroso delle chiavi in byte UTF-8 e fallisce esplicitamente su dimensioni
  mancanti, negative o non sicure, `CommonPrefixes`, chiavi ripetute o paginazione incompleta /
  superata (`Incomplete or inconsistent S3 prefix page`,
  `Invalid S3 prefix object`, `Unordered S3 prefix objects`,
  `S3 prefix scan exceeded its page limit`), restituendo `{ usedBytes, objectCount }`
  solo dopo la verifica dell'ultima pagina.

### Ricevute di eliminazione in blocco {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` acquisisce uno snapshot e deduplica `keys` in anticipo (la modifica
dell'array di input dopo la chiamata non ha alcun effetto; l'ortografia letterale esatta della chiave viene
preservata) e convalida che ogni voce sia una stringa non vuota prima di inviare
qualsiasi batch (`Invalid S3 deletion key`). Le chiavi vengono inviate in batch da `1_000` chiavi
(`S3_DELETE_BATCH`, `Quiet: false`) e ogni chiave richiesta in ciascun batch deve
comparire **esattamente una volta** tra `Deleted` ed `Errors` con ortografia corrispondente:

- Le chiavi mancanti vengono rifiutate con `Incomplete S3 deletion result`.
- Le chiavi vuote, duplicate, contraddittorie (presenti sia in `Deleted` sia in `Errors`) o non correlate
  vengono rifiutate con `Unexpected or repeated S3 deletion result`.
- Gli errori per singola chiave ricadono su `Message || Code || 'Deletion failed'`.

Un rifiuto interrompe immediatamente l'operazione prima che venga inviato qualsiasi batch successivo. I batch precedenti
potrebbero aver già rimosso degli oggetti, quindi i chiamanti devono riconciliare le chiavi precedenti in caso di
rifiuto e ispezionare comunque `errors` ogni volta che la promise viene risolta.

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

Per lo storage locale, concedi al servizio l'accesso esclusivo in scrittura alla relativa directory radice.
Le operazioni sugli oggetti rifiutano i percorsi che escono dalla radice e i collegamenti simbolici al di sotto
di essa. La directory `.uploads` e i file sidecar `.meta.json` appartengono all'adattatore.
Un cursore di elenco appartiene al prefisso e al delimitatore che lo hanno emesso.
Una pagina conteggia sia gli oggetti sia i prefissi raggruppati nel limite di `maxKeys`.

Un ID di caricamento multipart è vincolato alla chiave originale dell'oggetto. La finalizzazione
convalida i numeri di parte e gli ETag forniti e assembla l'oggetto sullo
stesso filesystem prima di sostituirne il contenuto. Una ricevuta di parte non valida lascia
il contenuto precedente disponibile e le parti caricate pronte per un nuovo tentativo.

Usa `listParts` per ottenere dal backend i numeri di parte e gli ETag autorevoli
prima di completare un caricamento multipart. Il tracciamento multipart locale avviene in memoria
e viene perso al riavvio del processo; usa un backend durevole quando questo vincolo è
inaccettabile. Anche il comportamento degli URL firmati dell'adattatore locale richiede una rotta HTTP
di distribuzione nell'applicazione. La segnalazione dell'utilizzo S3 è memorizzata nella cache; non costituisce un controllo atomico della quota.

## Confine applicativo {#application-boundary}

Risolvi una chiave oggetto consentita prima di chiamare l'adattatore. Applica la proprietà
della risorsa, la policy di accesso, i limiti di caricamento e le modifiche transazionali ai metadati nei
servizi applicativi. Non derivare mai l'autorizzazione semplicemente da un'operazione
di storage riuscita. Gli errori di eliminazione parziale devono rimanere visibili ai job di pulizia.

Consulta [i confini di composizione](../../foundations/composition.md),
[la policy di accesso condivisa](../../auth/access-policy.md) e
[l'indice API](../../reference/api-index.mdx) per l'elenco completo dei tipi esportati.
