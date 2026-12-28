---
id: "de/titan/modules/storage"
slug: "/de/docs/titan/modules/storage"
title: "Objektspeicher (titan-storage)"
description: "Lokaler und S3-basierter Objektspeicher hinter einem einheitlichen Streaming-Adapter-Vertrag."
locale: "de"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# Objektspeicher (titan-storage) {#titan-storage}

`@omnitron-dev/titan-storage` stellt `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` und das Injection-Token `STORAGE_ADAPTER` bereit.
Das Paket verwaltet Objekt-Bytes und den Adapter-Lebenszyklus. Kontodatensätze,
Autorisierung, Mandanten, Kontingente, Freigabe-Links und Anwendungsmetadaten
verbleiben im Anwendungscode.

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

Das Modul registriert einen ausgewählten Adapter unter Verwendung der
Konfigurations- und Logger-Abhängigkeiten von Titan. Das Paket enthält derzeit
die S3-SDK-Abhängigkeiten; die Wahl des lokalen Backends vermeidet die
Initialisierung eines S3-Clients, entfernt diese Pakete jedoch nicht aus der
Installation. Beide Adapter implementieren dieselbe serverseitige
Streaming-Schnittstelle; dies ist kein Browser-Upload-Client.

## Konfiguration und Lebenszyklus {#configuration-and-lifecycle}

| Backend | Konfiguration |
| --- | --- |
| Lokal | `storage.local.basePath`; Standardwert ist `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; optional `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Fehlt `storage.s3`, liest S3 `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` und
`S3_BUCKET` aus der Umgebung. Stellen Sie Zugangsdaten über die Runtime-Konfiguration
bereit. Die lokale Initialisierung löst den konfigurierten Pfad relativ zum
Arbeitsverzeichnis der Anwendung auf, ohne Dateien anzulegen. Die erste
Speicheroperation erstellt und validiert das Stammverzeichnis; gleichzeitige
Operationen teilen sich diese Arbeit. Ein ungenutzter lokaler Adapter lässt das
Dateisystem daher unberührt, wenn ein anderer Provider die Anwendung bedient.
Eine fehlgeschlagene Initialisierung erreicht jeden wartenden Aufrufer und kann
nach Behebung des Speicherproblems erneut versucht werden.

Die S3-Initialisierung erstellt ihren Client; beim Herunterfahren wird er
zerstört. Die Verantwortung für den Lebenszyklus liegt bei Titan, wenn der
Adapter als Modul-Provider registriert ist. Ein Aufrufer, der einen Adapter
direkt instanziiert, muss dessen Lebenszyklus selbst aufrufen.

`exists()` gibt `false` für ein fehlendes Objekt zurück. Berechtigungsfehler,
unsichere Pfade und beschädigte Metadaten bleiben Fehler. Die Nutzungsberechnung
schlägt bei nicht lesbaren Verzeichnissen fehl, anstatt eine scheinbar
vollständige Teilsumme zurückzugeben. Bewahren Sie persistente Daten außerhalb
versiegelter Anwendungs- und Execution-Owner-Runtimes auf.

## Operationen {#operations}

Übergeben Sie beim Kopieren den ursprünglichen Objektschlüssel an den S3-Adapter.
Ein Schlüssel wie `каталог/a b%20.png` behält sowohl sein Leerzeichen als auch
sein wörtliches `%20`. Der Adapter kodiert den Copy-Header.

| Funktionsbereich | Methoden |
| --- | --- |
| Objekt-Bytes und Metadaten | `put`, `get`, `head`, `exists` |
| Auflisten und Kopieren | `list`, `copy` |
| Entfernen | `delete`, `deleteMany` mit Fehlern pro Schlüssel |
| Temporäre Auslieferung | `getSignedUrl` |
| Multipart-Uploads | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Nutzung | `getStorageInfo` |

`put` akzeptiert einen Node-`Readable` oder `Buffer` sowie `PutOptions`; `get`
gibt einen Stream mit Inhaltsmetadaten zurück und unterstützt Byte-Ranges sowie
bedingte Lesezugriffe. `list` verwendet Continuation-Tokens und kann Präfixe
gruppieren. Kopier- und Upload-Ergebnisse enthalten ein ETag und können eine
Backend-Versions-ID enthalten. Leiten Sie keine Versionierung aus einem
optionalen Ergebnisfeld ab.

| Optionsvertrag | Felder |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter` cached Ergebnisse von `getStorageInfo()` für `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
und bündelt `deleteMany`-Aufrufe in Batches von `1_000` Schlüsseln (`S3_DELETE_BATCH`).

### Streaming-Lese-/Schreibzugriffe und signierte URLs {#streaming-and-signed-urls}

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

### Multipart-Upload-Ablauf {#multipart-upload-flow}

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

Geben Sie dem Dienst bei lokalem Speicher exklusiven Schreibzugriff auf sein
Stammverzeichnis. Objekt-Operationen lehnen Pfade ab, die aus dem Stammverzeichnis
ausbrechen, sowie symbolische Links darunter. Das Verzeichnis `.uploads` und
`.meta.json`-Sidecar-Dateien gehören dem Adapter. Ein Listing-Cursor gehört zu
dem Präfix und Trennzeichen, das ihn ausgegeben hat. Eine Seite zählt sowohl
Objekte als auch gruppierte Präfixe auf `maxKeys` an.

Eine Multipart-Upload-ID ist an ihren ursprünglichen Objektschlüssel gebunden.
Der Abschluss validiert die angegebenen Teilnummern und ETags und setzt das
Objekt auf demselben Dateisystem zusammen, bevor dessen Inhalt ersetzt wird.
Ein fehlerhafter Teilbeleg lässt den vorherigen Inhalt verfügbar und die
hochgeladenen Teile für einen erneuten Versuch bereit.

Verwenden Sie `listParts`, um die maßgeblichen Teilnummern und ETags des Backends
abzurufen, bevor Sie einen Multipart-Upload abschließen. Die lokale
Multipart-Buchführung erfolgt im Arbeitsspeicher und geht bei einem Prozessneustart
verloren; verwenden Sie ein dauerhaftes Backend, wenn diese Einschränkung nicht
akzeptabel ist. Das Verhalten des lokalen Adapters für signierte URLs erfordert
zudem eine HTTP-Auslieferungsroute in der Anwendung. Die S3-Nutzungsmeldung ist
zwischengespeichert; sie ist kein atomares Kontingent-Gate.

## Anwendungsgrenze {#application-boundary}

Lösen Sie einen zulässigen Objektschlüssel auf, bevor Sie den Adapter aufrufen.
Setzen Sie Ressourceneigentum, Zugriffsrichtlinien, Upload-Limits und
transaktionale Metadatenänderungen in Anwendungsdiensten durch. Leiten Sie eine
Autorisierung niemals allein aus einer erfolgreichen Speicheroperation ab.
Teillöschfehler müssen für Bereinigungsjobs sichtbar bleiben.

Siehe [Kompositionsgrenzen](../../foundations/composition.md),
[gemeinsame Zugriffsrichtlinie](../../auth/access-policy.md) und den
[API-Index](../../reference/api-index.mdx) für die vollständigen exportierten Typen.
