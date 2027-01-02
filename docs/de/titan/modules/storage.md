---
id: "de/titan/modules/storage"
slug: "/de/docs/titan/modules/storage"
title: "Titan-Speicher"
description: "Lokaler und S3-Objektspeicher hinter einem einheitlichen Streaming-Adapter-Vertrag."
locale: "de"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# Titan-Speicher {#titan-storage}

`@omnitron-dev/titan-storage` stellt `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` und das Injection-Token `STORAGE_ADAPTER` bereit. Es verwaltet
Objekt-Bytes und den Adapter-Lebenszyklus. Kontodatensätze, Autorisierung,
Mandanten, Kontingente, Freigabe-Links und Anwendungsmetadaten verbleiben im
Anwendungscode.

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

Das Modul stellt `StorageModule.forRoot({ backend: 's3' | 'local' })` bereit
(ohne Option `forRootAsync` oder `isGlobal`) und registriert einen ausgewählten
Adapter unter Verwendung der Konfigurations- und Logger-Abhängigkeiten von
Titan. Das Paket enthält derzeit die S3-SDK-Abhängigkeiten; die Wahl des
lokalen Backends vermeidet zwar die Initialisierung eines S3-Clients, entfernt
diese Pakete jedoch nicht aus der Installation. Beide Adapter implementieren
dieselbe serverseitige Streaming-Schnittstelle; dies ist kein
Browser-Upload-Client.

## Konfiguration und Lebenszyklus {#configuration-and-lifecycle}

| Backend | Konfiguration |
| --- | --- |
| Lokal | `storage.local.basePath`; standardmäßig `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; optional `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Fehlt `storage.s3`, liest S3 `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`
und `S3_BUCKET` aus der Umgebung — alle vier Variablen müssen gesetzt sein,
andernfalls löst die Initialisierung einen Fehler aus. Stellen Sie
Zugangsdaten über die Runtime-Konfiguration bereit. Die lokale Initialisierung
löst den konfigurierten Pfad relativ zum Arbeitsverzeichnis der Anwendung auf,
ohne Dateien anzulegen. Die erste Speicheroperation erstellt und validiert das
Stammverzeichnis; nebenläufige Operationen teilen sich diese Arbeit. Ein
ungenutzter lokaler Adapter lässt das Dateisystem daher unberührt, wenn ein
anderer Provider die Anwendung bedient. Eine fehlgeschlagene Initialisierung
erreicht jeden wartenden Aufrufer und kann nach Behebung des Speicherproblems
erneut versucht werden.

Die S3-Initialisierung erstellt zwei SDK-Clients, die sich einen
HTTP-Socket-Pool teilen — den standardmäßigen Client mit Wiederholungsversuchen
und einen dedizierten Einzelversuch-Client für Schreibvorgänge mit
`singleAttempt: true` — und protokolliert weder Bucket- noch Endpoint-Werte.
`toJSON()` gibt `{ backend: 's3' }` zurück, sodass die Serialisierung des
Adapters weder Konfigurationen noch Zugangsdaten oder Clients preisgeben kann.
`onDestroy()` zerstört beide Clients und löscht das aktive Ziel. Die
Verantwortung für den Lebenszyklus liegt bei Titan, wenn der Adapter als
Modul-Provider registriert ist. Ein Aufrufer, der einen Adapter direkt
instanziiert, muss dessen Lebenszyklus selbst aufrufen.

### Fixieren eines S3-Ziels {#pinning-an-s3-destination}

Wenn Speicheroperationen genau auf einen geprüften Bucket und Endpoint abzielen
müssen — niemals auf einen umgebungsabhängigen AWS-Endpoint oder eine
geänderte Runtime-Konfiguration — fixieren Sie ein `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`), das aus einem unabhängigen,
vertrauenswürdigen Plan geladen wird:

- `S3Adapter.createVerified(config, logger, expected)` initialisiert einen neuen
  Adapter und überprüft dessen aktive Route ohne Netzwerkaufrufe; schlägt die
  Überprüfung fehl, wird der Adapter zerstört (der Aufrufer bleibt weiterhin
  für `onDestroy()` verantwortlich).
- Grenzen Sie bei einem per DI injizierten Adapter mit
  `storage instanceof S3Adapter` ein und rufen Sie nach der Initialisierung
  `storage.assertDestination(expected)` auf.
- `endpoint` muss ein expliziter, zugangsdatenfreier HTTP- oder HTTPS-Origin
  sein (ohne Benutzerinformationen, Pfadpräfix, Query-String oder Fragment);
  `bucket`, `region` (Standard `'us-east-1'`) und `forcePathStyle` (Standard
  `true`) müssen exakt übereinstimmen.
- Nach dem Fixieren prüft eine Middleware vor jedem SDK-Versand sowohl die
  aktuelle Konfiguration als auch die aufgelöste HTTP-Anfrage (`protocol`,
  `hostname`, `port` und Bucket-Pfadpräfix) — **einschließlich
  Wiederholungsversuchen**, `getSignedUrl()` und `getStorageInfo()` (selbst
  vor der Rückgabe zwischengespeicherter Belegungsdaten). Bei Einzelversuchen
  mit `put(..., { singleAttempt: true })`, `head()`, `get()`,
  `deleteVersionOnce()` und `scanPrefix()` erzwingt der fixierte Adapter
  zusätzlich eindeutige Objektschlüssel (keine Punktsegmente, Backslashes oder
  Steuerzeichen), prüft unmittelbar vor dem Transport exakt die serialisierte
  HTTP-Methode, den maskierten Pfad, `host`, die Query-Parameter sowie das
  Fehlen von `x-amz-copy-source` und prüft bei der Rückkehr erneut die aktive
  Fixierung (wodurch ein doppelter Versand bei `putOnce` verhindert und
  verspätete `GET`-/`HEAD`-Antworten verworfen werden, falls eine
  Zielabweichung auftritt).
- Jede Zielabweichung, ungültige Route oder Konfigurationsabweichung löst den
  bereinigten Fehler `S3 destination is unavailable or has changed` aus, ohne
  Zugangsdaten, URLs oder Bucket-Namen preiszugeben. Ein fixierter Adapter lehnt
  eine erneute Initialisierung ab (`onInit()` löst selbst nach `onDestroy()`
  einen Fehler aus); erstellen Sie nach dem Ändern von Einstellungen oder
  dem Rotieren von Zugangsdaten einen neuen `S3Adapter`.

Das Fixieren prüft die aufgelöste Anfrageroute anhand Ihres erwarteten Plans;
es kann weder erkennen, was sich hinter einem DNS-Namen oder Proxy verbirgt,
noch eine bereits versendete Anfrage abbrechen oder die Autorisierung des
Aufrufers nachweisen.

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

Sowohl `LocalAdapter.exists()` als auch `S3Adapter.exists()` geben **nur** bei
einem fehlenden Objekt (`ENOENT` lokal; HTTP 404 `NotFound` oder `NoSuchKey`
unter S3) `false` zurück, während Berechtigungsfehler (403), unsichere Pfade,
Verbindungsfehler und mehrdeutige Fehler weitergeleitet werden. Die
Speicherplatzberechnung schlägt bei nicht lesbaren Verzeichnissen fehl, anstatt
eine scheinbar vollständige Teilsumme zurückzugeben. Halten Sie persistente
Daten außerhalb versiegelter Anwendungs- und Execution-Owner-Runtimes.

## Operationen {#operations}

Übergeben Sie beim Kopieren den ursprünglichen Objektschlüssel an den S3-Adapter. Ein Schlüssel wie `каталог/a b%20.png` behält sowohl sein Leerzeichen als auch sein literales `%20`. Der Adapter kodiert den Copy-Header.

| Bereich | Methoden |
| --- | --- |
| Objektbytes und Metadaten | `put`, `get`, `head`, `exists` |
| Auflisten und Kopieren | `list`, `copy` |
| Entfernen | `delete`, `deleteMany` mit Fehlern pro Schlüssel, `deleteVersionOnce` (versioniertes S3) |
| Temporäre Auslieferung | `getSignedUrl` |
| Multipart-Uploads | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Nutzung | `getStorageInfo`, `scanPrefix` (ungecachte begrenzte S3-Inventur) |

`put` akzeptiert einen Node-`Readable` oder `Buffer` sowie `PutOptions`; `get` gibt einen
Stream mit Inhaltsmetadaten zurück und unterstützt Bytebereiche sowie bedingte Lesevorgänge.
`list` verwendet Continuation-Tokens und kann Präfixe gruppieren. Kopier- und Upload-Ergebnisse
enthalten ein ETag und können eine Backend-Versions-ID enthalten. Leiten Sie keine Versionierung
aus einem optionalen Ergebnisfeld ab.

| Optionsvertrag | Felder |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` und `head(key, { signal })` akzeptieren ein `AbortSignal` sowohl
auf `S3Adapter` als auch auf `LocalAdapter`: Ein Abbruch bricht ausstehende SDK- oder
Dateisystemanfragen ab, zerstört einen nicht beanspruchten S3-Stream mitten in den Headern
und stoppt den zurückgegebenen Stream (einschließlich Bytebereich-Lesevorgängen).

`S3Adapter` cached `getStorageInfo()`-Ergebnisse für `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
führt gleichzeitige kalte Bucket-Scans über Aufrufer hinweg zusammen (befüllt den Cache nur
bei vollständigem Durchlauf, gibt flache Kopien zurück und bricht aktive Scans bei
`onDestroy()` oder erneuter Initialisierung ab), lehnt fehlende, leere, zyklische oder nicht
voranschreitende S3-Paginierungs-Tokens bei `list()`, `listParts()` und `getStorageInfo()` ab
und gibt `contentType: ''` bei `list()`-Einträgen zurück (verwenden Sie `head()` für den
gespeicherten Content-Type). Prüfen Sie S3-Lese-Transportzähler und HTTP-Agent-Socket-Warteschlangen
über die Instanzmethode `storage.getReadMetrics(): S3ReadMetrics` auf einem initialisierten
`S3Adapter` (gibt numerische `S3ReadCounters` für `GET`/`HEAD`/`LIST` sowie
`pool: { active, idle, queued }` zurück, ohne `ListParts` und abgebrochene Wartende,
ohne Schlüssel, Buckets, Endpunkte oder Header; wirft einen Fehler bei Aufruf vor `onInit()`).
Auf `LocalAdapter` berechnet `put()` ein MD5-ETag und ignoriert `checksumSHA256`,
`contentLength` und `singleAttempt`; `get()` wirft `new Error('Not Modified')` bei einer
bedingten Nichtübereinstimmung; `list()` setzt `maxKeys` standardmäßig auf `1000` (und wirft
`RangeError` bei ungültigen Werten); `uploadPart()` validiert `partNumber` im Bereich `1..10000`;
und `getSignedUrl()` gibt eine lokale Platzhalter-`file`-URI mit `?expires=<ms>` zurück.

### S3-Uploads mit einzelnem Versuch {#single-attempt-s3-uploads}

Übergeben Sie `singleAttempt: true` in `PutOptions`, wenn ein Upload zu einem
kapazitätsgesteuerten oder idempotenzverfolgten Job gehört und das S3-SDK `PutObject`
nicht automatisch erneut versuchen darf. Der Adapter sendet diese Anfrage über seinen isolierten
Client (`maxAttempts: 1`, `followRegionRedirects: false`), ohne gewöhnliche PUTs, Lesevorgänge,
Kopien, Multipart-Uploads oder gleichzeitige Aufrufer zu beeinflussen.

- **Ablehnungen vor dem Versand oder explizite Ablehnungen** werden unverändert weitergegeben:
  Validierungs-, Signatur- oder gepinnte Ziel-Fehler vor dem Versand über das Netzwerk, HTTP `3xx`
  (einschließlich `301`/`307` ohne Weiterleitungen zu folgen), explizites `4xx` außer `408`,
  HTTP `507` und `XMinioStorageFull`.
- **Mehrdeutige Fehler nach dem Versand** (abgebrochene Verbindungen, `408`, `5xx` außer
  `507`/`XMinioStorageFull`) werfen `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` bleibt erhalten; `error.key` gibt den
  Objektschlüssel zurück, hält ihn aber aus `error.message` und der JSON-Serialisierung heraus).
- **Fehlendes oder leeres ETag** bei einem Erfolg mit `singleAttempt: true` wirft
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, kein
  `S3PutOutcomeUnknownError`). Gewöhnliche PUTs behalten ihr bestehendes
  `{ etag }`-Rückgabeverhalten bei.

Protokollieren Sie vor dem Versand den eindeutigen Objektschlüssel, die Operations-ID und
den erwarteten Digest, gleichen Sie unsichere Ergebnisse mit `head(key)` und `get(key)` auf
demselben Adapter ab und stützen Sie sich auf dauerhafte Anwendungsnachweise, anstatt einen
Upload-Fehler oder einen anschließenden Lesevorgang als Beweis für ein Anwendungs-Commit zu
werten. `singleAttempt` begrenzt nur SDK-Wiederholungsversuche — es verhindert keine
Wiederholungen durch Aufrufer oder Proxy-Retries.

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

### Versionslöschung mit einzelnem Versuch (`deleteVersionOnce`) {#single-attempt-version-deletion}

Rufen Sie auf einem gepinnten, versionierten S3-Bucket
`storage.deleteVersionOnce(expected, key, versionId)` auf, um eine geprüfte
unveränderliche Objektversion über den isolierten Single-Attempt-Client
(`maxAttempts: 1`, `followRegionRedirects: false`) zu löschen:

- Lehnt **vor dem Versand** (`Invalid S3 version deletion target`) bei leerer/nur aus
  Leerzeichen bestehender/nicht druckbarer/überlanger (`> 1024`) `versionId`, den Literalen
  `'null'`/`'undefined'`/`'*'` (unabhängig von Groß-/Kleinschreibung) oder mehrdeutigem `key`
  (Punktsegmente, Backslashes, Steuerzeichen, `> 1024` UTF-8-Bytes, ungültiges Unicode) ab.
- Überprüft `expected` gegen das aktive Pinning, prüft unmittelbar vor dem Transport die
  exakte serialisierte `DELETE`-Methode, den Host, den maskierten Pfad und den Query-Parameter
  `versionId` (und lehnt zusätzliche Query-Parameter außer `x-id=DeleteObject` ab) und prüft
  bei der Rückkehr erneut das aktive Pinning.
- Löst **nur** bei HTTP `204` mit übereinstimmender `VersionId === versionId` und
  `!DeleteMarker` zu `{ versionId }` auf. Jeder andere Status nach dem Versand, eine fehlende
  oder abweichende Quittung, eine Zielabweichung oder ein Transportfehler wirft
  `S3DeleteVersionOutcomeUnknownError` (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`).
  Wiederholen Sie den Vorgang niemals blind und fallen Sie nicht auf ein reines
  Schlüssel-`delete()` zurück; gleichen Sie das exakte `(key, versionId)`-Paar ab, bevor Sie
  Kontingente freigeben.

### Begrenzte Präfix-Inventur (`scanPrefix`) {#bounded-prefix-inventory}

Für den Kontingentabgleich gegen den Live-Zustand von S3 rufen Sie
`storage.scanPrefix(expected, prefix, { signal, maxPages })` auf einem gepinnten
`S3Adapter` auf. Im Gegensatz zu `getStorageInfo()` nutzt `scanPrefix` niemals den
60-Sekunden-Nutzungscache:

- Validiert ein nicht leeres, wohlgeformtes `prefix` (`<= 1024` UTF-8-Bytes) sowie eine sichere
  Ganzzahl `maxPages >= 1` (`Invalid S3 prefix scan bounds`) und überprüft auf jeder Seite die
  exakte serialisierte `ListObjectsV2`-`GET`-Anfrage (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, kein `delimiter` oder zusätzliche Parameter).
- Erzwingt HTTP `200` (`$metadata.httpStatusCode === 200`, lehnt Teilantworten wie `206` ab),
  lehnt Antworten mit nicht leerem `StartAfter` oder `Delimiter` ab, sodass partielle oder
  nach unten begrenzte Auflistungen vor der Abrechnung von Speicherkontingenten kein leeres
  Präfix vortäuschen können, erzwingt eine strikte UTF-8-Byte-Sortierung der Schlüssel und
  schlägt explizit fehl bei fehlenden, negativen oder unsicheren Größen, `CommonPrefixes`,
  wiederholten Schlüsseln oder unvollständiger bzw. überschrittener Paginierung (`Incomplete or
  inconsistent S3 prefix page`, `Invalid S3 prefix object`,
  `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`), und gibt
  `{ usedBytes, objectCount }` erst zurück, nachdem die letzte Seite verifiziert wurde.

### Empfangsbestätigungen für Massenlöschungen {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` erstellt vorab einen Snapshot von `keys` und dedupliziert diese
(eine Änderung des Eingabe-Arrays nach dem Aufruf hat keine Auswirkung; die exakte literale
Schreibweise der Schlüssel bleibt erhalten) und validiert vor dem Senden eines Batches, dass
jeder Eintrag ein nicht leerer String ist (`Invalid S3 deletion key`). Schlüssel werden in
Batches zu `1_000` Schlüsseln gesendet (`S3_DELETE_BATCH`, `Quiet: false`), und jeder
angeforderte Schlüssel in jedem Batch muss mit übereinstimmender Schreibweise **genau einmal**
über `Deleted` und `Errors` hinweg erscheinen:

- Fehlende Schlüssel führen zu einer Ablehnung mit `Incomplete S3 deletion result`.
- Leere, doppelte, widersprüchliche (sowohl in `Deleted` als auch in `Errors`) oder nicht
  zugehörige Schlüssel führen zu einer Ablehnung mit `Unexpected or repeated S3 deletion result`.
- Fehler pro Schlüssel greifen auf `Message || Code || 'Deletion failed'` zurück.

Eine Ablehnung stoppt sofort, bevor ein späterer Batch gesendet wird. Frühere Batches haben
möglicherweise bereits Objekte entfernt, daher müssen Aufrufer bei einer Ablehnung frühere
Schlüssel abgleichen und `errors` dennoch prüfen, wann immer das Promise aufgelöst wird.

### Streaming-Lese-/Schreibvorgänge und signierte URLs {#streaming-and-signed-urls}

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

### Ablauf von Multipart-Uploads {#multipart-upload-flow}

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

Geben Sie dem Service für lokalen Speicher exklusiven Schreibzugriff auf sein Stammverzeichnis.
Objektoperationen lehnen Pfade ab, die aus dem Stammverzeichnis ausbrechen, sowie symbolische
Links darunter. Das `.uploads`-Verzeichnis und die `.meta.json`-Sidecar-Dateien gehören dem
Adapter. Ein Listing-Cursor gehört zu dem Präfix und dem Delimiter, die ihn ausgestellt haben.
Eine Seite zählt sowohl Objekte als auch gruppierte Präfixe gegen `maxKeys`.

Eine Multipart-Upload-ID ist an ihren ursprünglichen Objektschlüssel gebunden. Die
Finalisierung validiert die angegebenen Teilnummern und ETags und setzt das Objekt auf
demselben Dateisystem zusammen, bevor dessen Inhalt ersetzt wird. Eine fehlerhafte
Teilquittung belässt den vorherigen Inhalt verfügbar und hält die hochgeladenen Teile für
einen erneuten Versuch bereit.

Verwenden Sie `listParts`, um die maßgeblichen Teilnummern und ETags des Backends zu
erhalten, bevor Sie einen Multipart-Upload abschließen. Die lokale Multipart-Buchführung
erfolgt im Arbeitsspeicher und geht bei einem Prozessneustart verloren; verwenden Sie ein
dauerhaftes Backend, wenn diese Einschränkung nicht akzeptabel ist. Das Verhalten signierter
URLs des lokalen Adapters erfordert zudem eine HTTP-Auslieferungsroute in der Anwendung. Die
S3-Nutzungsmeldung ist gecached; sie ist kein atomares Kontingent-Gate.

## Anwendungsgrenze {#application-boundary}

Ermitteln Sie einen zulässigen Objektschlüssel, bevor Sie den Adapter aufrufen. Setzen Sie
Ressourceneigentümerschaft, Zugriffsrichtlinien, Upload-Limits und transaktionale
Metadatenänderungen in Anwendungsservices durch. Leiten Sie eine Autorisierung niemals allein
aus einer erfolgreichen Speicheroperation ab. Partielle Löschfehler müssen für
Bereinigungsjobs sichtbar bleiben.

Siehe [Kompositionsgrenzen](../../foundations/composition.md),
[gemeinsame Zugriffsrichtlinie](../../auth/access-policy.md) und den
[API-Index](../../reference/api-index.mdx) für alle exportierten Typen.
