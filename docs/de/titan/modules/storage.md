---
id: "de/titan/modules/storage"
slug: "/de/docs/titan/modules/storage"
title: "Speichermodul titan-storage"
description: "Lokaler und S3-Objektspeicher hinter einem einheitlichen Streaming-Adapter-Vertrag."
locale: "de"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` stellt `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` und das Injection-Token `STORAGE_ADAPTER` bereit.
Das Paket verwaltet die Objektbytes und den Lebenszyklus des Adapters. Kontodatensätze, Autorisierung,
Mandanten, Kontingente, Freigabelinks und Anwendungsmetadaten verbleiben im Anwendungscode.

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
der Konfigurations- und Logger-Abhängigkeiten von Titan. Das Paket enthält derzeit die S3-SDK-Abhängigkeiten;
die Wahl des lokalen Backends verhindert zwar die Initialisierung eines S3-Clients,
entfernt diese Pakete jedoch nicht aus der Installation. Beide Adapter implementieren
dieselbe serverseitige Streaming-Schnittstelle; dies ist kein Browser-Upload-Client.

## Konfiguration und Lebenszyklus {#configuration-and-lifecycle}

| Backend | Konfiguration |
| --- | --- |
| Lokal | `storage.local.basePath`; Standardwert ist `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; optional `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

Wenn `storage.s3` nicht vorhanden ist, liest S3 `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` und `S3_BUCKET` aus der Umgebung – alle vier Variablen müssen
gesetzt sein, da die Initialisierung sonst eine Ausnahme auslöst. Stellen Sie Zugangsdaten über die
Runtime-Konfiguration bereit. Die lokale Initialisierung löst den konfigurierten Pfad relativ zum
Arbeitsverzeichnis der Anwendung auf, ohne Dateien anzulegen. Die erste Speicheroperation
erstellt und validiert das Stammverzeichnis; nebenläufige Operationen teilen sich diese Arbeit.
Ein ungenutzter lokaler Adapter lässt das Dateisystem daher unberührt, wenn ein anderer
Provider die Anwendung bedient. Eine fehlgeschlagene Initialisierung erreicht jeden wartenden
Aufrufer und kann erneut versucht werden, nachdem das Speicherproblem behoben wurde.

Die S3-Initialisierung erstellt ihren Client; beim Teardown wird er zerstört. Die Verantwortung für den Lebenszyklus
liegt bei Titan, wenn der Adapter als Modul-Provider registriert ist. Ein Aufrufer,
der einen Adapter direkt instanziiert, muss dessen Lebenszyklus selbst aufrufen.

Sowohl `LocalAdapter.exists()` als auch `S3Adapter.exists()` geben `false` **nur**
bei einem fehlenden Objekt zurück (lokal `ENOENT`; unter S3 HTTP 404 `NotFound` oder `NoSuchKey`),
während Berechtigungsfehler (403), unsichere Pfade, Verbindungsfehler
und mehrdeutige Fehler weitergeleitet werden. Die Berechnung des Speicherverbrauchs
schlägt bei nicht lesbaren Verzeichnissen fehl, anstatt eine scheinbar
vollständige Teilsumme zurückzugeben. Bewahren Sie persistente Daten außerhalb versiegelter Anwendungs- und
Execution-Owner-Runtimes auf.

## Operationen {#operations}

Übergeben Sie beim Kopieren den ursprünglichen Objektschlüssel an den S3-Adapter. Ein Schlüssel wie `каталог/a b%20.png` behält sowohl sein Leerzeichen als auch sein literales `%20`. Der Adapter kodiert den Copy-Header.

| Bereich | Methoden |
| --- | --- |
| Objektdaten und Metadaten | `put`, `get`, `head`, `exists` |
| Auflisten und Kopieren | `list`, `copy` |
| Löschen | `delete`, `deleteMany` mit Fehlern pro Schlüssel |
| Temporäre Auslieferung | `getSignedUrl` |
| Multipart-Uploads | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Speicherverbrauch | `getStorageInfo` |

`put` akzeptiert einen Node-`Readable` oder `Buffer` sowie `PutOptions`; `get` gibt einen
Stream mit Inhaltsmetadaten zurück und unterstützt Byte-Bereiche sowie bedingte Lesevorgänge.
`list` verwendet Continuation-Tokens und kann Präfixe gruppieren. Kopier- und Upload-Ergebnisse
enthalten ein ETag und können eine Backend-Versions-ID enthalten. Leiten Sie keine Versionierung aus
einem optionalen Ergebnisfeld ab.

| Optionsvertrag | Felder |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` und `head(key, { signal })` akzeptieren sowohl bei
`S3Adapter` als auch bei `LocalAdapter` ein `AbortSignal`: Ein Abbruch bricht ausstehende SDK- oder Dateisystemanfragen
ab, zerstört einen nicht beanspruchten S3-Stream mitten in den Headern und stoppt den zurückgegebenen
Stream (einschließlich Byte-Bereichs-Lesevorgängen).

`S3Adapter` speichert die Ergebnisse von `getStorageInfo()` für `60_000` ms (`STORAGE_INFO_CACHE_TTL`) im Cache,
führt gleichzeitige kalte Bucket-Scans über Aufrufer hinweg zusammen (wobei der Cache nur
bei vollständigem Durchlauf befüllt wird, flache Kopien zurückgegeben werden und aktive Scans bei
`onDestroy()` oder einer Neuinitialisierung abgebrochen werden), bündelt `deleteMany`-Aufrufe in Blöcken von `1_000` Schlüsseln
(`S3_DELETE_BATCH`), lehnt fehlende, leere, zyklische oder nicht fortschreitende S3-Paginierungs-Tokens
bei `list()`, `listParts()` und `getStorageInfo()` ab und
gibt bei `list()`-Einträgen `contentType: ''` zurück (verwenden Sie `head()` für den gespeicherten Inhaltstyp).
Prüfen Sie S3-Lese-Transportzähler und HTTP-Agent-Socket-Warteschlangen über
`S3Adapter.getReadMetrics(): S3ReadMetrics` (gibt numerische `S3ReadCounters`
für `GET`/`HEAD`/`LIST` sowie `pool: { active, idle, queued }` aus, ohne
`ListParts` und abgebrochene Wartende sowie ohne Schlüssel, Buckets, Endpunkte oder Header). Bei `LocalAdapter` berechnet `put()` ein MD5-ETag und ignoriert
`checksumSHA256` / `contentLength`; `get()` wirft `new Error('Not Modified')`
bei einer bedingten Abweichung; `list()` setzt `maxKeys` standardmäßig auf `1000` (und wirft
`RangeError` bei ungültigen Werten); `uploadPart()` validiert `partNumber` im Bereich `1..10000`; und `getSignedUrl()`
gibt eine lokale Platzhalter-`file`-URI mit `?expires=<ms>` zurück.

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
Objekt-Operationen lehnen Pfade ab, die aus dem Stammverzeichnis ausbrechen, sowie symbolische Links darunter.
Das Verzeichnis `.uploads` und `.meta.json`-Sidecar-Dateien gehören zum Adapter.
Ein Auflistungs-Cursor gehört zu dem Präfix und dem Trennzeichen, die ihn ausgestellt haben.
Eine Seite zählt sowohl Objekte als auch gruppierte Präfixe auf `maxKeys` an.

Eine Multipart-Upload-ID ist an ihren ursprünglichen Objektschlüssel gebunden. Der Abschluss
validiert die übergebenen Teilnummern und ETags und setzt das Objekt auf
demselben Dateisystem zusammen, bevor dessen Inhalt ersetzt wird. Bei einer fehlerhaften Teilbestätigung bleiben die
vorherigen Inhalte verfügbar und die hochgeladenen Teile für einen erneuten Versuch bereit.

Verwenden Sie `listParts`, um vor dem Abschließen eines Multipart-Uploads die maßgeblichen Teilnummern und ETags
des Backends abzurufen. Die lokale Multipart-Buchführung erfolgt im Arbeitsspeicher
und geht bei einem Prozessneustart verloren; verwenden Sie ein persistentes Backend, wenn diese Einschränkung nicht
akzeptabel ist. Das Verhalten signierter URLs des lokalen Adapters erfordert zudem eine
HTTP-Auslieferungsroute in der Anwendung. Die S3-Speicherverbrauchsmeldung wird zwischengespeichert; sie ist kein atomares Kontingent-Gate.

## Anwendungsgrenze {#application-boundary}

Lösen Sie einen zulässigen Objektschlüssel auf, bevor Sie den Adapter aufrufen. Setzen Sie Ressourceneigentümerschaft,
Zugriffsrichtlinien, Upload-Limits und transaktionale Metadatenänderungen in
Anwendungsdiensten durch. Leiten Sie eine Autorisierung niemals allein aus einer erfolgreichen
Speicheroperation ab. Fehler bei teilweiser Löschung müssen für Bereinigungsjobs sichtbar bleiben.

Weitere Informationen zu allen exportierten Typen finden Sie unter [Kompositionsgrenzen](../../foundations/composition.md),
[gemeinsame Zugriffsrichtlinie](../../auth/access-policy.md) und im
[API-Index](../../reference/api-index.mdx).
