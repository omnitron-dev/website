---
id: "de/titan/modules/storage"
slug: "/de/docs/titan/modules/storage"
title: "titan-storage – Objektspeicher"
description: "Lokaler und S3-Objektspeicher hinter einem einheitlichen Streaming-Adapter-Vertrag."
locale: "de"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# titan-storage – Objektspeicher {#titan-storage}

`@omnitron-dev/titan-storage` stellt `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` und das Injection-Token `STORAGE_ADAPTER` bereit. Es verwaltet
die Objekt-Bytes und den Adapter-Lifecycle. Kontodatensätze, Autorisierung,
Mandanten (Tenants), Quotas, Freigabelinks und Anwendungsmetadaten verbleiben
im Anwendungscode.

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

Das Modul bietet `StorageModule.forRoot({ backend: 's3' | 'local' })` (ohne
`forRootAsync`- oder `isGlobal`-Option) und registriert einen ausgewählten
Adapter unter Verwendung der Config- und Logger-Abhängigkeiten von Titan. Das
Paket enthält derzeit die S3-SDK-Abhängigkeiten; die Wahl des lokalen Backends
verhindert zwar die Initialisierung eines S3-Clients, entfernt diese Pakete aber
nicht aus der Installation. Beide Adapter implementieren dasselbe serverseitige
Streaming-Interface; es handelt sich hierbei nicht um einen Browser-Upload-Client.

## Konfiguration und Lifecycle {#configuration-and-lifecycle}

| Backend | Konfiguration |
| --- | --- |
| Local | `storage.local.basePath`; Standardwert ist `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; optional `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Wenn `storage.s3` fehlt, liest S3 `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` und `S3_BUCKET` aus der Umgebung – alle vier Variablen müssen
gesetzt sein, andernfalls schlägt die Initialisierung mit einem Fehler fehl.
Stellen Sie Zugangsdaten über die Runtime-Konfiguration bereit. Die lokale
Initialisierung löst den konfigurierten Pfad relativ zum Arbeitsverzeichnis der
Anwendung auf, ohne Dateien anzulegen. Die erste Speicheroperation erstellt und
validiert das Wurzelverzeichnis; gleichzeitige Operationen teilen sich diese
Arbeit. Ein ungenutzter lokaler Adapter lässt das Dateisystem daher unberührt,
wenn ein anderer Provider die Anwendung bedient. Eine fehlgeschlagene
Initialisierung wird an jeden wartenden Aufrufer weitergereicht und kann nach
Behebung des Speicherproblems erneut versucht werden.

Die S3-Initialisierung erstellt zwei SDK-Clients, die sich einen gemeinsamen
HTTP-Socket-Pool teilen – den Standard-Client mit Wiederholungsversuchen und
einen dedizierten Single-Attempt-Client für Schreibvorgänge mit
`singleAttempt: true` – und protokolliert keine Bucket- oder Endpoint-Werte.
`toJSON()` gibt `{ backend: 's3' }` zurück, sodass beim Serialisieren des
Adapters weder Konfigurationen noch Zugangsdaten oder Clients preisgegeben
werden können. `onDestroy()` zerstört beide Clients und löscht das aktive Ziel.
Die Verantwortung für den Lifecycle liegt bei Titan, wenn der Adapter als
Modul-Provider registriert ist. Ein Aufrufer, der einen Adapter direkt
instanziiert, muss dessen Lifecycle selbst aufrufen.

### Pinning eines S3-Ziels {#pinning-an-s3-destination}

Wenn Speicheroperationen auf genau einen geprüften Bucket und Endpoint abzielen
müssen – niemals auf einen allgemeinen AWS-Endpoint aus der Umgebung oder eine
geänderte Runtime-Konfiguration –, pinnen Sie eine aus einem unabhängigen,
vertrauenswürdigen Plan geladene `S3Destination` (`endpoint`, `bucket`,
`region`, `forcePathStyle`):

- `S3Adapter.createVerified(config, logger, expected)` initialisiert einen
  neuen Adapter und überprüft dessen aktive Route ohne Netzwerkaufrufe; schlägt
  die Überprüfung fehl, wird der Adapter zerstört (der Aufrufer bleibt
  weiterhin für `onDestroy()` verantwortlich).
- Bei einem per DI injizierten Adapter grenzen Sie den Typ mit
  `storage instanceof S3Adapter` ein und rufen nach der Initialisierung
  `storage.assertDestination(expected)` auf.
- `endpoint` muss eine explizite HTTP- oder HTTPS-Origin ohne Zugangsdaten sein
  (keine Userinfo, kein Pfadpräfix, kein Query-String und kein Fragment);
  `bucket`, `region` (Standard `'us-east-1'`) und `forcePathStyle` (Standard
  `true`) müssen exakt übereinstimmen.
- Nach dem Pinning überprüft die Middleware vor jedem SDK-Dispatch sowohl die
  aktuelle Konfiguration als auch die aufgelöste HTTP-Anfrage (`protocol`,
  `hostname`, `port` und Bucket-Pfadpräfix) – **einschließlich
  Wiederholungsversuchen**, `getSignedUrl()` und `getStorageInfo()` (noch vor
  der Rückgabe zwischengespeicherter Nutzungsdaten). Bei Single-Attempt-Aufrufen
  `put(..., { singleAttempt: true })`, `head()`, `get()`,
  `deleteVersionOnce()` und `scanPrefix()` erzwingt der gepinnte Adapter
  zusätzlich eindeutige Objektschlüssel (keine Punktsegmente, Backslashes oder
  Steuerzeichen), prüft unmittelbar vor dem Transport die exakte serialisierte
  HTTP-Methode, den maskierten Pfad, `host`, Query-Parameter sowie das Fehlen
  von `x-amz-copy-source` und überprüft den aktiven Pin bei der Rückkehr erneut
  (was doppelte Dispatches bei `putOnce` verhindert und verspätete
  `GET`/`HEAD`-Antworten bei einer Zielabweichung verwirft).
- Jede Zielabweichung, ungültige Route oder Konfigurationsabweichung wirft die
  bereinigte Fehlermeldung `S3 destination is unavailable or has changed`, ohne
  Zugangsdaten, URLs oder Bucket-Namen preiszugeben. Ein gepinnter Adapter lehnt
  eine erneute Initialisierung ab (`onInit()` wirft selbst nach `onDestroy()`
  einen Fehler); erstellen Sie nach Änderungen an den Einstellungen oder einer
  Rotation der Zugangsdaten einen neuen `S3Adapter`.

Pinning überprüft die aufgelöste Anfrage-Route anhand Ihres erwarteten Plans;
es kann weder erkennen, was sich hinter einem DNS-Namen oder Proxy verbirgt,
noch eine bereits abgesendete Anfrage abbrechen oder die Autorisierung des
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
einem fehlenden Objekt `false` zurück (`ENOENT` lokal; HTTP 404 `NotFound` oder
`NoSuchKey` bei S3), während Berechtigungsfehler (403), unsichere Pfade,
Verbindungsfehler und mehrdeutige Fehler weitergegeben werden. Die
Nutzungsberechnung schlägt bei nicht lesbaren Verzeichnissen fehl, anstatt
einen scheinbar vollständigen Teilwert zurückzugeben. Bewahren Sie persistente
Daten außerhalb versiegelter Anwendungs- und Execution-Owner-Runtimes auf.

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

`put` akzeptiert ein Node-`Readable` oder einen `Buffer` sowie `PutOptions`; `get` gibt einen
Stream mit Inhaltsmetadaten zurück und unterstützt Byte-Ranges sowie bedingte Lesezugriffe.
`list` verwendet Continuation-Tokens und kann Präfixe gruppieren. Kopier- und Upload-Ergebnisse
enthalten ein ETag und können eine Backend-Versions-ID enthalten. Schließen Sie nicht anhand eines
optionalen Ergebnisfelds auf eine aktive Versionierung.

| Optionsvertrag | Felder |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` und `head(key, { signal })` akzeptieren sowohl auf dem
`S3Adapter` als auch auf dem `LocalAdapter` ein `AbortSignal`: Ein Abbruch beendet ausstehende
SDK- oder Dateisystemanfragen, zerstört einen nicht beanspruchten S3-Stream mitten in den Headern
und stoppt den zurückgegebenen Stream (einschließlich Byte-Range-Lesevorgängen).

`S3Adapter` cacht Ergebnisse von `getStorageInfo()` für `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
führt gleichzeitige kalte Bucket-Scans über Aufrufer hinweg zusammen (befüllt den Cache erst
nach vollständigem Durchlauf, gibt flache Kopien zurück und bricht aktive Scans bei
`onDestroy()` oder einer Neuinitialisierung ab), lehnt fehlende, leere, zyklische oder nicht fortschreitende
S3-Paginierungs-Tokens bei `list()`, `listParts()` und `getStorageInfo()` ab und
gibt bei `list()`-Einträgen `contentType: ''` zurück (verwenden Sie `head()` für den gespeicherten
Content-Type). Über die Instanzmethode `storage.getReadMetrics(): S3ReadMetrics` eines initialisierten
`S3Adapter` können Sie S3-Lese-Transportzähler und HTTP-Agent-Socket-Warteschlangen prüfen (sie stellt
numerische `S3ReadCounters` für `GET`/`HEAD`/`LIST` sowie `pool: { active, idle, queued }` bereit,
ohne `ListParts` und abgebrochene Wartende, sowie ohne Schlüssel, Buckets, Endpunkte oder Header;
wirft einen Fehler, wenn sie vor `onInit()` aufgerufen wird). Auf dem `LocalAdapter` berechnet `put()` ein
MD5-ETag und ignoriert `checksumSHA256`, `contentLength` und `singleAttempt`; `get()` wirft `new Error('Not Modified')`
bei einer fehlgeschlagenen Bedingungsprüfung; `list()` setzt `maxKeys` standardmäßig auf `1000` (und wirft
bei ungültigen Werten einen `RangeError`); `uploadPart()` validiert `partNumber` im Bereich `1..10000`;
und `getSignedUrl()` gibt eine lokale Platzhalter-`file`-URI mit `?expires=<ms>` zurück.

### S3-Uploads mit einzelnem Versuch {#single-attempt-s3-uploads}

Übergeben Sie `singleAttempt: true` in `PutOptions`, wenn ein Upload zu einem
kapazitätsgesteuerten oder idempotenzverfolgten Job gehört und das S3-SDK
`PutObject` nicht automatisch wiederholen darf. Der Adapter sendet diese Anfrage über seinen isolierten
Client (`maxAttempts: 1`, `followRegionRedirects: false`), ohne gewöhnliche PUTs,
Lesezugriffe, Kopiervorgänge, Multipart-Uploads oder gleichzeitige Aufrufer zu beeinflussen.

- **Ablehnungen vor dem Versand oder explizite Ablehnungen** werden unverändert durchgereicht:
  Validierungs-, Signatur- oder Pinning-Zielfehler vor dem Netzwerkversand, HTTP `3xx`
  (einschließlich `301`/`307` ohne Weiterleitungen zu folgen), explizite `4xx` außer
  `408`, HTTP `507` und `XMinioStorageFull`.
- **Mehrdeutige Fehler nach dem Versand** (abgebrochene Verbindungen, `408`, `5xx` außer
  `507`/`XMinioStorageFull`) werfen `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` bleibt erhalten; `error.key` gibt den
  Objektschlüssel zurück, hält ihn jedoch aus `error.message` und der JSON-Serialisierung heraus).
- **Fehlendes oder leeres ETag** bei einem Erfolg mit `singleAttempt: true` wirft
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, kein
  `S3PutOutcomeUnknownError`). Gewöhnliche PUTs behalten ihr bestehendes `{ etag }`
  Rückgabeverhalten bei.

Erfassen Sie den eindeutigen Objektschlüssel, die Operations-ID und den erwarteten Digest vor dem Versand,
gleichen Sie unsichere Ergebnisse mit `head(key)` und `get(key)` auf demselben
Adapter ab und stützen Sie sich auf dauerhafte Anwendungsnachweise, statt einen Upload-Fehler
oder einen nachfolgenden Lesevorgang als Beleg für einen Anwendungs-Commit zu werten. `singleAttempt` begrenzt
nur SDK-Wiederholungen — es verhindert keine erneuten Aufrufe durch den Aufrufer oder Proxy-Wiederholungen.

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

### Löschen einer Version mit einzelnem Versuch (`deleteVersionOnce`) {#single-attempt-version-deletion}

Rufen Sie auf einem gepinnten, versionierten S3-Bucket
`storage.deleteVersionOnce(expected, key, versionId)` auf, um eine geprüfte,
unveränderliche Objektversion über den isolierten Single-Attempt-Client
(`maxAttempts: 1`, `followRegionRedirects: false`) zu löschen:

- Lehnt **vor dem Versand** (`Invalid S3 version deletion target`) ab bei
  leerer/nur aus Leerzeichen bestehender/nicht druckbarer/überlanger (`> 1024`) `versionId`,
  den Literalen `'null'`/`'undefined'`/`'*'` (unabhängig von Groß-/Kleinschreibung) oder einem mehrdeutigen `key`
  (Punktsegmente, Backslashes, Steuerzeichen, `> 1024` UTF-8-Bytes, ungültiges Unicode).
- Prüft `expected` gegen den aktiven Pin, kontrolliert unmittelbar vor dem Transport die exakte serialisierte
  `DELETE`-Methode, den Host, den maskierten Pfad und den `versionId`-Query-Parameter (wobei zusätzliche
  Query-Parameter außer `x-id=DeleteObject` abgelehnt werden) und prüft bei der Rückkehr erneut den aktiven Pin.
- Löst `{ versionId }` **ausschließlich** bei HTTP `204` mit übereinstimmender
  `VersionId === versionId` und `!DeleteMarker` auf. Jeder andere Status nach dem Versand,
  eine fehlende/abweichende Quittung, eine Zielabweichung (Destination Drift) oder ein Transportfehler
  wirft `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Wiederholen Sie den Vorgang niemals blind und weichen Sie nicht
  auf ein reines `delete()` per Schlüssel aus; gleichen Sie exakt `(key, versionId)` ab, bevor Sie
  Kontingente (Quota) freigeben.

### Begrenzte Präfix-Inventur (`scanPrefix`) {#bounded-prefix-inventory}

Für den Kontingentabgleich gegen den aktuellen S3-Zustand rufen Sie
`storage.scanPrefix(expected, prefix, { signal, maxPages })` auf einem gepinnten
`S3Adapter` auf. Anders als `getStorageInfo()` nutzt `scanPrefix` niemals den 60-Sekunden-Nutzungscache:

- Validiert ein nicht-leeres, wohlgeformtes `prefix` (`<= 1024` UTF-8-Bytes) sowie eine sichere
  Ganzzahl `maxPages >= 1` (`Invalid S3 prefix scan bounds`) und prüft bei jeder Seite die
  exakte serialisierte `ListObjectsV2`-`GET`-Anfrage (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, kein `delimiter` und keine weiteren Parameter).
- Erzwingt eine strikte Sortierung der Schlüssel nach UTF-8-Bytes und schlägt explizit fehl bei fehlenden,
  negativen oder unsicheren Größenangaben, `CommonPrefixes`, wiederholten Schlüsseln oder unvollständiger /
  überschrittener Paginierung (`Incomplete or inconsistent S3 prefix page`,
  `Invalid S3 prefix object`, `Unordered S3 prefix objects`,
  `S3 prefix scan exceeded its page limit`), und gibt `{ usedBytes, objectCount }`
  erst zurück, nachdem die letzte Seite verifiziert wurde.

### Quittungen für Massenlöschungen {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` erstellt vorab einen Snapshot und dedupliziert `keys` (eine Änderung
des Eingabe-Arrays nach dem Aufruf hat keine Auswirkung; die exakte literale Schreibweise der Schlüssel
bleibt erhalten) und validiert vor dem Senden eines Batches, dass jeder Eintrag eine nicht-leere Zeichenkette ist
(`Invalid S3 deletion key`). Schlüssel werden in Batches zu je `1_000` Schlüsseln gesendet
(`S3_DELETE_BATCH`, `Quiet: false`), und jeder angeforderte Schlüssel jedes Batches muss über
`Deleted` und `Errors` hinweg **genau einmal** mit übereinstimmender Schreibweise erscheinen:

- Fehlende Schlüssel führen zu einer Ablehnung mit `Incomplete S3 deletion result`.
- Leere, doppelte, widersprüchliche (sowohl in `Deleted` als auch in `Errors`) oder unzugehörige
  Schlüssel führen zu einer Ablehnung mit `Unexpected or repeated S3 deletion result`.
- Fehler pro Schlüssel greifen als Fallback auf `Message || Code || 'Deletion failed'` zurück.

Eine Ablehnung stoppt den Vorgang sofort, bevor ein weiterer Batch gesendet wird. Frühere Batches
können jedoch bereits Objekte entfernt haben; Aufrufer müssen daher bei einer Ablehnung frühere Schlüssel
abgleichen und bei Auflösung des Promise weiterhin `errors` prüfen.

### Streaming-Lese-/Schreibzugriff und signierte URLs {#streaming-and-signed-urls}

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
Objektoperationen lehnen Pfade ab, die aus dem Stammverzeichnis ausbrechen, sowie symbolische Links darunter.
Das Verzeichnis `.uploads` und `.meta.json`-Sidecars gehören dem Adapter.
Ein Auflistungs-Cursor gehört zu dem Präfix und dem Delimiter, mit dem er ausgestellt wurde.
Eine Seite zählt sowohl Objekte als auch gruppierte Präfixe auf `maxKeys` an.

Eine Multipart-Upload-ID ist an ihren ursprünglichen Objektschlüssel gebunden. Der Abschluss
validiert die übergebenen Teilnummern und ETags und setzt das Objekt auf
demselben Dateisystem zusammen, bevor dessen Inhalt ersetzt wird. Eine fehlerhafte Teilquittung lässt
den vorherigen Inhalt verfügbar und hält die hochgeladenen Teile für einen erneuten Versuch bereit.

Verwenden Sie `listParts`, um die maßgeblichen Teilnummern und ETags des Backends zu erhalten,
bevor Sie einen Multipart-Upload abschließen. Die lokale Multipart-Buchführung erfolgt im Arbeitsspeicher
und geht bei einem Prozessneustart verloren; verwenden Sie ein persistentes Backend, wenn diese Einschränkung nicht
akzeptabel ist. Das Verhalten signierter URLs beim lokalen Adapter erfordert zudem eine
HTTP-Auslieferungsroute der Anwendung. Die S3-Nutzungsmeldung ist gecacht; sie ist kein atomares Kontingent-Gate.

## Anwendungsgrenze {#application-boundary}

Ermitteln Sie einen zulässigen Objektschlüssel, bevor Sie den Adapter aufrufen. Setzen Sie
Ressourceneigentum, Zugriffsrichtlinien, Upload-Limits und transaktionale Metadatenänderungen in
Anwendungsservices durch. Leiten Sie eine Autorisierung niemals allein aus einer erfolgreichen
Speicheroperation ab. Fehler bei Teillöschungen müssen für Bereinigungsjobs sichtbar bleiben.

Weitere Informationen zu allen exportierten Typen finden Sie unter
[Kompositionsgrenzen](../../foundations/composition.md),
[gemeinsame Zugriffsrichtlinie](../../auth/access-policy.md) und im
[API-Index](../../reference/api-index.mdx).
