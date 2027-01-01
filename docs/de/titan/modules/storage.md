---
id: "de/titan/modules/storage"
slug: "/de/docs/titan/modules/storage"
title: "Titan-Storage-Modul"
description: "Lokaler und S3-basierter Objektspeicher hinter einem einheitlichen Streaming-Adapter-Vertrag."
locale: "de"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Titan-Storage-Modul {#titan-storage}

`@omnitron-dev/titan-storage` stellt `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `StorageModule` und das Injection-Token `STORAGE_ADAPTER`
bereit. Das Paket verwaltet Objektbytes und den Lebenszyklus der Adapter. Kontodatensätze,
Autorisierung, Mandanten (Tenants), Quoten, Freigabelinks und Anwendungsmetadaten verbleiben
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
`forRootAsync`- oder `isGlobal`-Option) und registriert einen ausgewählten Adapter unter Verwendung
der Config- und Logger-Abhängigkeiten von Titan. Das Paket enthält derzeit die S3-SDK-Abhängigkeiten;
die Wahl des lokalen Backends vermeidet die Initialisierung eines S3-Clients,
entfernt diese Pakete jedoch nicht aus der Installation. Beide Adapter implementieren
dieselbe serverseitige Streaming-Schnittstelle; dies ist kein Browser-Upload-Client.

## Konfiguration und Lebenszyklus {#configuration-and-lifecycle}

| Backend | Konfiguration |
| --- | --- |
| Lokal | `storage.local.basePath`; Standardwert ist `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; optional `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Wenn `storage.s3` nicht vorhanden ist, liest S3 `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` und `S3_BUCKET` aus der Umgebung – alle vier Variablen müssen
gesetzt sein, sonst wirft die Initialisierung einen Fehler. Stellen Sie Zugangsdaten über die
Runtime-Konfiguration bereit. Die lokale Initialisierung löst den konfigurierten Pfad relativ zum
Arbeitsverzeichnis der Anwendung auf, ohne Dateien anzulegen. Die erste Speicheroperation
erstellt und validiert das Stammverzeichnis; gleichzeitige Operationen teilen sich diese Arbeit.
Ein ungenutzter lokaler Adapter lässt das Dateisystem daher unberührt, wenn ein anderer
Provider die Anwendung bedient. Eine fehlgeschlagene Initialisierung erreicht jeden wartenden
Aufrufer und kann erneut versucht werden, nachdem das Speicherproblem behoben wurde.

Die S3-Initialisierung erstellt zwei SDK-Clients, die sich einen gemeinsamen HTTP-Socket-Pool teilen – den
Standard-Client mit automatischen Wiederholungen (Retries) und einen dedizierten Single-Attempt-Client für
Schreibvorgänge mit `singleAttempt: true` – und protokolliert keine Bucket- oder Endpoint-Werte.
`toJSON()` gibt `{ backend: 's3' }` zurück, sodass das Serialisieren des Adapters keine
Konfiguration, Zugangsdaten oder Clients preisgeben kann. `onDestroy()` zerstört beide Clients und
löscht das aktive Ziel. Die Lebenszyklusverantwortung liegt bei Titan, wenn der
Adapter als Modul-Provider registriert ist. Ein Aufrufer, der einen Adapter direkt
instanziiert, muss dessen Lebenszyklus selbst aufrufen.

### S3-Ziel fixieren (Pinning) {#pinning-an-s3-destination}

Wenn Speicheroperationen genau einen geprüften Bucket und Endpoint ansteuern müssen – niemals einen
Umgebungs-AWS-Endpoint oder eine geänderte Runtime-Konfiguration –, fixieren Sie ein `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`), das aus einem unabhängigen,
vertrauenswürdigen Plan geladen wurde:

- `S3Adapter.createVerified(config, logger, expected)` initialisiert einen neuen
  Adapter und überprüft seine aktive Route ohne Netzwerkaufrufe; schlägt die Überprüfung
  fehl, wird der Adapter zerstört (der Aufrufer bleibt weiterhin für `onDestroy()` verantwortlich).
- Bei einem per DI injizierten Adapter engen Sie den Typ mit `storage instanceof S3Adapter` ein und rufen
  nach der Initialisierung `storage.assertDestination(expected)` auf.
- `endpoint` muss ein expliziter, zugangsdatenfreier HTTP- oder HTTPS-Origin sein (ohne
  Userinfo, Pfadpräfix, Query-String oder Fragment); `bucket`, `region` (Standard
  `'us-east-1'`) und `forcePathStyle` (Standard `true`) müssen exakt übereinstimmen.
- Sobald das Ziel fixiert ist, überprüft eine Middleware sowohl die aktuelle Konfiguration als auch die aufgelöste
  HTTP-Anfrage (`protocol`, `hostname`, `port` und Bucket-Pfadpräfix) vor
  jedem SDK-Versand – **einschließlich Retries**, `getSignedUrl()` und
  `getStorageInfo()` (sogar vor der Rückgabe zwischengespeicherter Nutzungsdaten).
- Jede Zielabweichung, ungültige Route oder Konfigurationsdrift wirft den
  bereinigten Fehler `S3 destination is unavailable or has changed`, ohne
  Zugangsdaten, URLs oder Bucket-Namen preiszugeben. Ein fixierter Adapter lehnt eine erneute Initialisierung ab
  (`onInit()` wirft selbst nach `onDestroy()` einen Fehler); instanziieren Sie einen neuen `S3Adapter`,
  nachdem Sie Einstellungen geändert oder Zugangsdaten rotiert haben.

Das Pinning überprüft die aufgelöste Anfrage-Route gegen Ihren erwarteten Plan; es
kann nicht erkennen, was sich hinter einem DNS-Namen oder Proxy verbirgt, eine bereits
gesendete Anfrage abbrechen oder die Autorisierung des Aufrufers nachweisen.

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

Sowohl `LocalAdapter.exists()` als auch `S3Adapter.exists()` geben `false` **ausschließlich**
für ein fehlendes Objekt zurück (lokal `ENOENT`; bei S3 HTTP 404 `NotFound` oder `NoSuchKey`),
während Berechtigungsfehler (403), unsichere Pfade, Verbindungsfehler
und mehrdeutige Fehler weitergereicht werden. Die Nutzungsberechnung
schlägt bei nicht lesbaren Verzeichnissen fehl, anstatt eine scheinbar
vollständige Teilsumme zurückzugeben. Bewahren Sie persistente Daten außerhalb versiegelter Anwendungs- und
Execution-Owner-Runtimes auf.

## Operationen {#operations}

Übergeben Sie beim Kopieren den ursprünglichen Objektschlüssel an den S3-Adapter. Ein Schlüssel wie `каталог/a b%20.png` behält sowohl sein Leerzeichen als auch sein literales `%20`. Der Adapter kodiert den Copy-Header.

| Bereich | Methoden |
| --- | --- |
| Objektbytes und Metadaten | `put`, `get`, `head`, `exists` |
| Auflisten und Kopieren | `list`, `copy` |
| Entfernen | `delete`, `deleteMany` mit Fehlern pro Schlüssel |
| Temporäre Bereitstellung | `getSignedUrl` |
| Multipart-Uploads | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Nutzung | `getStorageInfo` |

`put` akzeptiert einen Node-`Readable` oder `Buffer` sowie `PutOptions`; `get` liefert einen
Stream mit Inhaltsmetadaten zurück und unterstützt Byte-Bereiche sowie bedingte Lesezugriffe.
`list` verwendet Continuation-Tokens und kann Präfixe gruppieren. Kopier- und Upload-Ergebnisse
enthalten ein ETag und können eine Backend-Versions-ID enthalten. Leiten Sie Versionierung nicht aus
einem optionalen Ergebnisfeld ab.

| Optionsvertrag | Felder |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` und `head(key, { signal })` akzeptieren ein `AbortSignal` sowohl beim
`S3Adapter` als auch beim `LocalAdapter`: Ein Abbruch bricht ausstehende SDK- oder Dateisystemanfragen
ab, zerstört einen nicht beanspruchten S3-Stream mitten in den Headern und stoppt den zurückgegebenen
Stream (einschließlich Byte-Bereichs-Lesevorgängen).

`S3Adapter` speichert Ergebnisse von `getStorageInfo()` für `60_000` ms im Cache (`STORAGE_INFO_CACHE_TTL`),
fasst gleichzeitige kalte Bucket-Scans über Aufrufer hinweg zusammen (befüllt den Cache erst
nach vollständigem Durchlauf, gibt flache Kopien zurück und bricht aktive Scans bei
`onDestroy()` oder erneuter Initialisierung ab), weist fehlende, leere, zyklische oder nicht fortschreitende S3-Paginierungs-Tokens
bei `list()`, `listParts()` und `getStorageInfo()` zurück und
gibt bei `list()`-Einträgen `contentType: ''` zurück (verwenden Sie `head()` für den gespeicherten
Content-Type). Überprüfen Sie S3-Lese-Transportzähler und Socket-Warteschlangen des HTTP-Agents über
`S3Adapter.getReadMetrics(): S3ReadMetrics` (stellt numerische `S3ReadCounters`
für `GET`/`HEAD`/`LIST` sowie `pool: { active, idle, queued }` bereit, ausgenommen
`ListParts` und abgebrochene Wartende, ohne Schlüssel, Buckets, Endpoints oder Header). Beim `LocalAdapter` berechnet `put()` ein MD5-ETag und ignoriert
`checksumSHA256`, `contentLength` sowie `singleAttempt`; `get()` wirft `new Error('Not Modified')`
bei einer fehlenden Bedingungsübereinstimmung; `list()` setzt `maxKeys` standardmäßig auf `1000` (und wirft
`RangeError` bei ungültigen Werten); `uploadPart()` validiert `partNumber` im Bereich `1..10000`; und `getSignedUrl()`
gibt eine lokale Platzhalter-`file`-URI mit `?expires=<ms>` zurück.

### S3-Uploads mit einzelnem Versuch {#single-attempt-s3-uploads}

Übergeben Sie `singleAttempt: true` in `PutOptions`, wenn ein Upload zu einem
kapazitätsgesteuerten oder idempotenzüberwachten Job gehört und das S3-SDK
`PutObject` nicht automatisch wiederholen darf. Der Adapter sendet diese Anfrage über seinen isolierten
Client (`maxAttempts: 1`, `followRegionRedirects: false`), ohne
reguläre PUTs, Lesevorgänge, Kopien, Multipart-Uploads oder gleichzeitige Aufrufer zu beeinträchtigen.

- **Ablehnungen vor dem Versand oder explizite Ablehnungen** werden unverändert weitergereicht: Validierungs-,
  Signatur- oder Pinning-Zielfehler vor dem Netzwerkversand, HTTP `3xx`
  (einschließlich `301`/`307` ohne Weiterleitungen zu folgen), explizite `4xx` außer
  `408`, HTTP `507` und `XMinioStorageFull`.
- **Mehrdeutige Fehler nach dem Versand** (abgebrochene Verbindungen, `408`, `5xx` außer
  `507`/`XMinioStorageFull`) werfen `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` bleibt erhalten; `error.key` gibt den
  Objektschlüssel zurück, hält ihn jedoch aus `error.message` und der JSON-Serialisierung heraus).
- **Fehlendes oder leeres ETag** bei einem Erfolg mit `singleAttempt: true` wirft
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, kein
  `S3PutOutcomeUnknownError`). Reguläre PUTs behalten ihr bestehendes `{ etag }`
  Rückgabeverhalten bei.

Protokollieren Sie den eindeutigen Objektschlüssel, die Operations-ID und den erwarteten Digest vor dem Versand,
gleichen Sie ungewisse Ergebnisse mit `head(key)` und `get(key)` auf demselben
Adapter ab und verlassen Sie sich auf dauerhafte Anwendungsbelege, statt einen Upload-Fehler
oder einen nachfolgenden Lesevorgang als Beweis für ein Anwendungs-Commit zu werten. `singleAttempt` begrenzt
ausschließlich SDK-Retries – es verhindert keine Wiederholungen durch Aufrufer oder Proxy-Retries.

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

### Belege für Massenlöschungen {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` erstellt vorab einen Snapshot und dedupliziert `keys` (eine Veränderung
des Eingabe-Arrays nach dem Aufruf hat keine Wirkung; die exakte literale Schreibweise der Schlüssel bleibt
erhalten) und validiert vor dem Senden eines Batches, dass jeder Eintrag eine nicht-leere Zeichenkette ist
(`Invalid S3 deletion key`). Schlüssel werden in Batches zu `1_000` Schlüsseln gesendet
(`S3_DELETE_BATCH`, `Quiet: false`) und jeder angeforderte Schlüssel in jedem Batch muss
**genau einmal** über `Deleted` und `Errors` hinweg mit übereinstimmender Schreibweise erscheinen:

- Fehlende Schlüssel lehnen das Promise mit `Incomplete S3 deletion result` ab.
- Leere, doppelte, widersprüchliche (sowohl in `Deleted` als auch in `Errors`) oder unzusammenhängende
  Schlüssel lehnen mit `Unexpected or repeated S3 deletion result` ab.
- Fehler pro Schlüssel greifen ersatzweise auf `Message || Code || 'Deletion failed'` zurück.

Eine Ablehnung stoppt sofort, bevor ein späterer Batch gesendet wird. Frühere Batches
haben möglicherweise bereits Objekte entfernt; Aufrufer müssen daher frühere Schlüssel bei einer
Ablehnung abgleichen und dennoch `errors` prüfen, wenn das Promise aufgelöst wird.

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

Geben Sie dem Dienst für lokalen Speicher exklusiven Schreibzugriff auf sein Stammverzeichnis.
Objektoperationen lehnen Pfade ab, die aus dem Stammverzeichnis ausbrechen, sowie symbolische Links darunter.
Das Verzeichnis `.uploads` und `.meta.json`-Sidecar-Dateien gehören dem Adapter.
Ein Auflistungs-Cursor gehört zu dem Präfix und Trennzeichen, die ihn ausgestellt haben.
Eine Seite zählt sowohl Objekte als auch gruppierte Präfixe gegen `maxKeys`.

Eine Multipart-Upload-ID ist an ihren ursprünglichen Objektschlüssel gebunden. Die Finalisierung
validiert die übergebenen Teilnummern und ETags und setzt das Objekt auf
demselben Dateisystem zusammen, bevor dessen Inhalt ersetzt wird. Ein fehlerhafter Teilbeleg lässt
den bisherigen Inhalt verfügbar und die hochgeladenen Teile für einen erneuten Versuch bereit.

Verwenden Sie `listParts`, um die maßgeblichen Teilnummern und ETags des Backends abzurufen,
bevor Sie einen Multipart-Upload abschließen. Die lokale Multipart-Verwaltung erfolgt im Arbeitsspeicher
und geht bei einem Prozessneustart verloren; verwenden Sie ein dauerhaftes Backend, wenn diese Einschränkung
nicht akzeptabel ist. Das Verhalten signierter URLs beim lokalen Adapter erfordert zudem eine
HTTP-Auslieferungsroute der Anwendung. Die S3-Nutzungsberichterstattung ist zwischengespeichert; sie ist kein atomares Quoten-Gate.

## Anwendungsgrenze {#application-boundary}

Lösen Sie einen zulässigen Objektschlüssel auf, bevor Sie den Adapter aufrufen. Setzen Sie
Ressourceneigentümerschaft, Zugriffsrichtlinien, Upload-Limits und transaktionale Metadatenänderungen in
Anwendungsdiensten durch. Leiten Sie Autorisierung niemals allein aus einer erfolgreichen
Speicheroperation ab. Partielle Löschfehler müssen für Bereinigungsjobs sichtbar bleiben.

Siehe [Kompositionsgrenzen](../../foundations/composition.md),
[gemeinsame Zugriffsrichtlinie](../../auth/access-policy.md) und den
[API-Index](../../reference/api-index.mdx) für die vollständigen exportierten Typen.
