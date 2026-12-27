---
sidebar_position: 5
id: "de/utilities/msgpack"
slug: "/de/docs/utilities/msgpack"
title: "MessagePack (msgpack)"
description: "Binäre RPC-Werte kodieren, JavaScript-Typen registrieren und MessagePack-Frames lesen."
locale: "de"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron verwendet dieses Paket zum Kodieren von RPC-Argumenten und -Ergebnissen. Der Standard-Serializer verarbeitet einfache Daten und stellt Erweiterungs-Codecs für JavaScript-Werte wie `Date`, `Map`, `Set` und `BigInt` bereit.

## Auswahl eines Wire-Formats {#why-messagepack-not-json}

Verwenden Sie MessagePack, wenn eine Gegenstelle binäre Payloads erwartet oder beide Gegenstellen gemeinsame Erweiterungs-Codecs nutzen. JSON eignet sich für menschenlesbare Konfigurationen, Logs und HTTP-Clients. Über eine sprachübergreifende Grenze hinweg sollten Sie die Darstellung von Datumsangaben, Ganzzahlen und Erweiterungswerten mit dem anderen Endpunkt abstimmen.

## Schnellstart {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

Der Standard-Serializer registriert die in diesem Beispiel verwendeten Erweiterungstypen.

## Integrierte native Typen {#built-in-native-types}

| Typ | Ext-ID | Hinweise |
| --- | ------ | -------- |
| `Error` (inkl. Unterklassen) | 126 | Name + Stack + Nachricht + benutzerdefinierte eigene Felder |
| `Date` | 125 | uint64 ms-Epoche |
| `Map<K, V>` | 124 | Schlüssel können jeden kodierbaren Typ haben |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Quelle + Flags |
| `BigInt` | 120 | Beliebige Genauigkeit (als String kodiert) |
| `Long` | 119 | 64-Bit-Ganzzahlen über die Bibliothek `long` |
| `Buffer` | Binärformat | Binäre Eingabe für den Encoder. Der Decoder liest kodierte Bytes auch aus einer `Uint8Array`-Ansicht. |

Wird beim Import durch `registerCommonTypesFor()` auf dem Standard-`serializer` registriert, sodass `encode`/`decode` diese Typen sofort unterstützen.

## Benutzerdefinierte Erweiterungen {#custom-extensions}

Registrieren Sie Ihren eigenen Typ auf einem `Serializer` mit einer eindeutigen ID. Benutzertypen verwenden **1–99** (100–109 sind für Netron reserviert, 110–118 für interne Typen, 119–126 für die oben genannten integrierten Typen; der gültige Bereich ist 0–127). Der `encode`-Callback **schreibt in den bereitgestellten Buffer**; `decode` liest daraus:

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

Ein leerer `new Serializer()` enthält zunächst keine Registrierungen – rufen Sie `registerCommonTypesFor` auf, falls Sie auch die nativen Typen benötigen. Der Empfänger benötigt dieselbe Registrierung, um den Typ korrekt zu dekodieren.

## Eine Nachricht lesen {#safe-decoding--trydecode}

`tryDecode` liest den ersten Wert. Bei unvollständiger Eingabe oder einem Dekodierungsfehler wird `null` zurückgegeben. Verwenden Sie `decode`, wenn Sie bei einem vollständigen Frame die Fehlermeldung benötigen. Der Aufrufer bleibt zwischen den Aufrufen Eigentümer des Eingabe-Buffers.

Auf `main` entspricht `bytesConsumed` der Länge des ersten kodierten Werts. Ein Aufrufer kann die verbleibenden Bytes für den nächsten Lesevorgang behalten. Dieses Beispiel verwendet zwei vollständige Nachrichten, damit die Grenze sichtbar wird.

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

Bei npm `0.4.12` übergeben Sie `tryDecode` jeweils einen vollständigen Frame. Diese Version meldet die Länge des übergebenen Buffers. Auf `main` berücksichtigen die Top-Level-Hilfsfunktionen außerdem den aktuellen Lese-Offset eines `SmartBuffer`. Verwenden Sie `serializer.decode(cursor)`, um den Cursor beim Lesen weiterzubewegen.

## Performance messen {#performance}

Führen Sie Benchmarks mit der Payload und der Runtime durch, die Sie im Produktivbetrieb einsetzen. Eine kurze RPC-Anfrage, eine große Collection und eine registrierte Erweiterung durchlaufen unterschiedliche Codepfade. Das Paket vergleicht Kodierung und Dekodierung getrennt. Führen Sie in einem gebauten Omni-Checkout Folgendes aus:

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Dekodierungsmessungen auf `main` verwenden vorab kodierte Eingaben. Dokumentieren Sie die Node-Version, den Workload und die Ausgabegröße, wenn Sie zwei Revisionen vergleichen.

## Error-Round-Trips {#error-round-trips}

`Error` (und seine Standard-Unterklassen) werden vom integrierten Handler für Ext-Typ 126 kodiert – `name`, `message`, `stack` und alle benutzerdefinierten **eigenen** Felder bleiben erhalten:

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

Der serverseitige Stack-String bleibt erhalten – hilfreich für verteiltes Debugging. Beachten Sie, dass der Konstruktor mit einer kleinen Tabelle **integrierter** Fehlerklassen abgeglichen wird (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); eine benutzerdefinierte Klasse `class FooError extends Error` behält im Round-Trip ihre Daten und `.name`, wird aber als einfaches `Error`-Objekt und nicht als `FooError` dekodiert. Es gibt keine Methode `registerError` auf `Serializer`.

## SmartBuffer {#smartbuffer}

Interner, automatisch wachsender Buffer-Builder, exportiert über den Subpath `./smart-buffer`:

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

Bietet typisierte `writeXxx`- / `readXxx`-Methoden (UInt8/Int8, 16/32-Bit BE, 64-Bit BE über `long`, Float/Double) sowie `toBuffer()`, `getRemainingBuffer()` und die statischen Konstruktoren `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Wächst automatisch; eine Größenangabe im Voraus ist nicht erforderlich.

## API-Oberfläche {#api-surface}

| Export | Verwendung |
| --- | --- |
| `encode(value)` | Einen Wert mit dem gemeinsam genutzten Standard-Serializer kodieren. |
| `decode(bytes)` | Einen Wert lesen oder einen Dekodierungsfehler werfen. |
| `tryDecode(bytes)` | Einen Wert und die gelesene Länge zurückgeben oder `null` liefern. Siehe [Eine Nachricht lesen](#safe-decoding--trydecode) für releasespezifisches Framing. |
| `serializer` | Auf den gemeinsam genutzten Serializer und seine registrierten Erweiterungen zugreifen. |
| `Serializer` | Mit diesem benannten Export eine unabhängige Codec-Registry erstellen. |
| `registerCommonTypesFor(instance)` | Die gängigen JavaScript-Erweiterungen des Pakets auf einer Instanz registrieren. |
| `SmartBuffer` | Bytefolgen erstellen oder lesen. Import über `@omnitron-dev/msgpack/smart-buffer`. |

## Einsatz im Stack {#where-its-used-in-the-stack}

Der Netron-Packet-Serializer von Titan und der Netron-Browser-Client konfigurieren jeweils einen `Serializer` mit den Codecs, die ihre Gegenstellen teilen. Die Paket-Schicht definiert außerdem Service-Referenzen und typisierte Fehler. [Netron-Serialisierung](../titan/netron/serialization.md)

## Wire-Kompatibilität {#spec-compliance}

Einfache Objekte kodieren ihre eigenen aufzählbaren String-Schlüssel. Auf `main` verwenden bis zu 15 Paare `fixmap`, 16 bis 65.535 Paare `map16` und größere Objekte `map32`. Bidirektionale Tests decken 65.535, 65.536 und 70.000 Paare mit `@msgpack/msgpack` ab. Jede Omnitron-Gegenstelle, die eine Map mit mehr als 65.535 Paaren sendet oder empfängt, benötigt den Fix aus `main`. [MessagePack-Map-Formate](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Eine JavaScript-`Map` verwendet Erweiterung 124 und bewahrt die Typen ihrer Schlüssel. Gegenstellen mit einer anderen Implementierung benötigen passende Codecs für die Erweiterungswerte von Omnitron.

## Wann MessagePack und wann JSON verwenden {#when-to-use-vs-json}

| MessagePack verwenden | JSON verwenden |
| --------------------- | -------------- |
| RPC, bei dem Typen im Round-Trip erhalten bleiben müssen | Im Browser debuggbare HTTP-APIs |
| Speicherung, bei der die Größe entscheidend ist | Konfigurationsdateien |
| Stark binärlastige Payloads | Menschenlesbare Logs |
| Sprachübergreifend mit Erhalt der Struktur | Web-Standards (REST, GraphQL) |

Für Omnitron selbst gilt: MessagePack auf der Leitung (Wire), JSON für die Konfigurations- und menschenlesbare Inspektionsschicht.

## Siehe auch {#see-also}

- [Netron-Transporte](../frontend/netron/transports.md) — verwendet dieses Format als Standard-Wire-Format
- [common](./common.md) — zugehöriges Hilfspaket
- [eventemitter](./eventemitter.md) — wird gemeinsam in titan-events verwendet
