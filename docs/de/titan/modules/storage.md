---
id: "de/titan/modules/storage"
slug: "/de/docs/titan/modules/storage"
title: "Speichermodul titan-storage"
description: "Lokaler und S3-basierter Objektspeicher hinter einem einheitlichen Streaming-Adapter-Vertrag."
locale: "de"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# Speichermodul titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` stellt `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` sowie das Injection-Token `STORAGE_ADAPTER` bereit.
Es verwaltet die Objekt-Bytes und den Adapter-Lebenszyklus. Kontodatensätze,
Autorisierung, Mandanten, Kontingente, Freigabe-Links und Anwendungsmetadaten
verbleiben im Anwendungscode.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Das Modul registriert einen ausgewählten Adapter unter Verwendung der
Konfigurations- und Logger-Abhängigkeiten von Titan. Das Paket enthält derzeit
die S3-SDK-Abhängigkeiten; die Wahl des lokalen Backends verhindert die
Initialisierung eines S3-Clients, entfernt diese Pakete jedoch nicht aus der
Installation. Beide Adapter implementieren dieselbe serverseitige
Streaming-Schnittstelle; es handelt sich hierbei nicht um einen Browser-Upload-Client.

## Konfiguration und Lebenszyklus {#configuration-and-lifecycle}

| Backend | Konfiguration |
| --- | --- |
| Lokal | `storage.local.basePath`; Standardwert ist `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; optional `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Wenn `storage.s3` nicht vorhanden ist, liest S3 `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` und `S3_BUCKET` aus der Umgebung. Stellen Sie Zugangsdaten über die
Runtime-Konfiguration bereit. Die lokale Initialisierung löst den konfigurierten Pfad
relativ zum Arbeitsverzeichnis der Anwendung auf, ohne Dateien anzulegen. Die erste
Speicheroperation erstellt und validiert das Root-Verzeichnis; gleichzeitige Operationen
teilen sich diese Arbeit. Ein ungenutzter lokaler Adapter lässt das Dateisystem daher
unberührt, wenn ein anderer Provider die Anwendung bedient. Eine fehlgeschlagene
Initialisierung wird an jeden wartenden Aufrufer weitergegeben und kann erneut versucht
werden, nachdem das Speicherproblem behoben wurde.

Die S3-Initialisierung erstellt ihren Client; beim Teardown wird er zerstört. Die
Verantwortung für den Lebenszyklus liegt bei Titan, wenn der Adapter als
Modul-Provider registriert ist. Ein Aufrufer, der einen Adapter direkt instanziiert,
muss dessen Lebenszyklus selbst aufrufen.

`exists()` gibt `false` für ein fehlendes Objekt zurück. Berechtigungsfehler, unsichere
Pfade und beschädigte Metadaten bleiben Fehler. Die Nutzungsberechnung schlägt bei nicht
lesbaren Verzeichnissen fehl, anstatt eine scheinbar vollständige Teilsumme
zurückzugeben. Bewahren Sie persistente Daten außerhalb von versiegelten Anwendungs- und
Execution-Owner-Runtimes auf.

## Operationen {#operations}

Übergeben Sie beim Kopieren den ursprünglichen Objektschlüssel an den S3-Adapter. Ein Schlüssel wie `каталог/a b%20.png` behält sowohl sein Leerzeichen als auch sein literales `%20`. Der Adapter kodiert den Copy-Header.

| Bereich | Methoden |
| --- | --- |
| Objekt-Bytes und Metadaten | `put`, `get`, `head`, `exists` |
| Auflisten und Kopieren | `list`, `copy` |
| Entfernen | `delete`, `deleteMany` mit Fehlern pro Schlüssel |
| Temporäre Bereitstellung | `getSignedUrl` |
| Multipart-Uploads | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Nutzung | `getStorageInfo` |

`put` akzeptiert ein Node-`Readable` oder einen `Buffer` sowie `PutOptions`; `get` gibt
einen Stream mit Inhaltsmetadaten zurück und unterstützt Byte-Ranges sowie bedingte
Lesevorgänge. `list` verwendet Continuation-Tokens und kann Präfixe gruppieren. Kopier-
und Upload-Ergebnisse enthalten ein ETag und können eine Backend-Versions-ID enthalten.
Leiten Sie keine Versionierung aus einem optionalen Ergebnisfeld ab.

Geben Sie dem Dienst für lokalen Speicher exklusiven Schreibzugriff auf sein
Root-Verzeichnis. Objektoperationen lehnen Pfade ab, die aus dem Root-Verzeichnis
ausbrechen, sowie symbolische Links darunter. Das Verzeichnis `.uploads` und
`.meta.json`-Sidecar-Dateien gehören zum Adapter. Ein Listing-Cursor gehört zu dem
Präfix und dem Trennzeichen (Delimiter), mit dem er erstellt wurde. Eine Seite zählt
sowohl Objekte als auch gruppierte Präfixe auf `maxKeys` an.

Eine Multipart-Upload-ID ist an ihren ursprünglichen Objektschlüssel gebunden. Der
Abschluss validiert die übergebenen Teilnummern und ETags und setzt das Objekt auf
demselben Dateisystem zusammen, bevor dessen Inhalt ersetzt wird. Ein fehlerhafter
Teilbeleg lässt den vorherigen Inhalt verfügbar und hält die hochgeladenen Teile für
einen erneuten Versuch bereit.

Verwenden Sie `listParts`, um die maßgeblichen Teilnummern und ETags des Backends zu
erhalten, bevor Sie einen Multipart-Upload abschließen. Die lokale Multipart-Buchführung
erfolgt im Arbeitsspeicher und geht bei einem Prozessneustart verloren; verwenden Sie ein
dauerhaftes Backend, wenn diese Einschränkung nicht akzeptabel ist. Das Verhalten von
signierten URLs beim lokalen Adapter erfordert zudem eine HTTP-Auslieferungsroute in der
Anwendung. Die S3-Nutzungsmeldung ist zwischengespeichert (cached); sie ist kein atomares
Kontingent-Limit.

## Anwendungsgrenze {#application-boundary}

Lösen Sie einen zulässigen Objektschlüssel auf, bevor Sie den Adapter aufrufen. Setzen
Sie Ressourceneigentümerschaft, Zugriffsrichtlinien, Upload-Limits und transaktionale
Metadatenänderungen in Anwendungsdiensten durch. Leiten Sie eine Autorisierung niemals
allein aus einer erfolgreichen Speicheroperation ab. Teilweise Löschfehler müssen für
Bereinigungsjobs sichtbar bleiben.

Vollständige exportierte Typen finden Sie unter [Kompositionsgrenzen](../../foundations/composition.md),
[gemeinsame Zugriffsrichtlinie](../../auth/access-policy.md) und im
[API-Index](../../reference/api-index.mdx).
