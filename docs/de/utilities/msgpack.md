---
sidebar_position: 5
id: "de/utilities/msgpack"
slug: "/de/docs/utilities/msgpack"
title: "MessagePack-Serialisierung"
description: "Binäre RPC-Werte kodieren, JavaScript-Typen registrieren und MessagePack-Frames lesen."
locale: "de"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron verwendet dieses Paket zum Kodieren von RPC-Argumenten und -Ergebnissen. Der Standard-Serializer verarbeitet einfache Daten und stellt Erweiterungs-Codecs für JavaScript-Werte wie `Date`, `Map`, `Set` und `BigInt` bereit.

## Wahl des Übertragungsformats {#why-messagepack-not-json}

Verwenden Sie MessagePack, wenn ein Peer binäre Payloads erwartet oder beide Peers dieselben Erweiterungs-Codecs nutzen. JSON eignet sich gut für menschenlesbare Konfigurationen, Logs und HTTP-Clients. Über Sprachgrenzen hinweg sollten Sie mit dem anderen Endpunkt die Darstellung von Datumsangaben, Ganzzahlen und Erweiterungswerten abstimmen.

## Schnelleinstieg {#quick-start}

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
| `Error` (inkl. Unterklassen) | 126 | name + stack + message + eigene benutzerdefinierte Felder |
| `Date` | 125 | uint64-ms-Epoche |
| `Map<K, V>` | 124 | Schlüssel können jeden kodierbaren Typ haben |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Quelle + Flags |
| `BigInt` | 120 | Beliebige Genauigkeit (als String kodiert) |
| `Long` | 119 | 64-Bit-Ganzzahlen über die Bibliothek `long` |
| `Buffer` | Binärformat | Binäreingabe für den Encoder. Der Decoder liest kodierte Bytes auch aus einer `Uint8Array`-View. |

Diese werden beim Import über `registerCommonTypesFor()` auf dem Standard-`serializer` registriert, sodass `encode`/`decode` sie direkt verarbeiten können.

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

Ein reines `new Serializer()` startet leer — rufen Sie `registerCommonTypesFor` auf, wenn Sie auch die nativen Typen benötigen. Für Werte, die anstelle eines Klassenkonstruktors eine benutzerdefinierte Prädikatprüfung erfordern, verwenden Sie `serializer.registerEncoder(id, check, encode)` zusammen mit `serializer.registerDecoder(id, decode)` — beachten Sie, dass der `encode(obj)`-Callback von `registerEncoder` im Gegensatz zu `register()`, dessen `encode(obj, buf)` in einen `SmartBuffer` schreibt und `void` zurückgibt, **einen `Buffer` zurückgeben** muss, der die kodierten Payload-Bytes enthält. Der Empfänger benötigt dieselbe Registrierung, um den Typ korrekt zu dekodieren.

## Eine Nachricht lesen {#safe-decoding--trydecode}

`tryDecode` liest den ersten Wert und gibt `{ value, bytesConsumed }` zurück, wobei `bytesConsumed` die exakte Byte-Länge dieses kodierten Werts ist. Bei unvollständiger Eingabe oder einem Dekodierungsfehler wird `null` zurückgegeben. Verwenden Sie `decode`, wenn Sie bei einem vollständigen Frame den ausgelösten Fehler benötigen. Der Aufrufer behält zwischen den Aufrufen die Kontrolle über den Eingabe-Buffer und kann verbleibende Bytes mit `subarray(message.bytesConsumed)` abteilen. Dieses Beispiel verwendet zwei vollständige Nachrichten, damit die Grenze sichtbar wird.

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

Die Top-Level-Hilfsfunktionen `decode` und `tryDecode` berücksichtigen ebenfalls den aktuellen Lese-Offset eines `SmartBuffer`. Verwenden Sie `serializer.decode(cursor)`, wenn Sie den `SmartBuffer`-Cursor beim Lesen direkt vorrücken möchten.

## Leistung messen {#performance}

Führen Sie Benchmarks für die Payload und Runtime durch, die Sie einsetzen. Eine kurze RPC-Anfrage, eine große Collection und eine registrierte Erweiterung beanspruchen unterschiedliche Codepfade. Das Paket vergleicht Kodierung und Dekodierung getrennt. Führen Sie in einem gebauten Omni-Checkout Folgendes aus:

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Dekodierungsmessungen verwenden vorkodierte Eingaben. Dokumentieren Sie die Node-Version, den Workload und die Ausgabegröße, wenn Sie zwei Revisionen vergleichen.

## Error-Round-Trips {#error-round-trips}

`Error` (und seine Standard-Unterklassen) werden durch den integrierten Handler für Ext-Typ 126 kodiert — `name`, `message`, `stack` und alle benutzerdefinierten **eigenen** Felder bleiben vollständig erhalten:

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

Der serverseitige Stack-String bleibt erhalten — das ist nützlich für verteiltes Debugging. Beachten Sie, dass der Konstruktor mit einer kleinen Tabelle **integrierter** Error-Klassen (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`) abgeglichen wird; eine benutzerdefinierte `class FooError extends Error` überträgt ihre Daten und `.name` zwar im Round-Trip, wird aber wieder als einfacher `Error` dekodiert, nicht als `FooError`. Auf `Serializer` gibt es keine `registerError`-Methode.

## SmartBuffer {#smartbuffer}

Interner automatisch wachsender Buffer-Builder, exportiert über den Subpath `./smart-buffer`:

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

Stellt typisierte `writeXxx`- / `readXxx`-Methoden (UInt8/Int8, 16/32-Bit BE, 64-Bit BE über `long`, Float/Double), Cursor-/Buffer-Hilfsfunktionen (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`), `toBuffer()`, `getRemainingBuffer()` sowie die statischen Konstruktoren `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()` bereit. Wächst automatisch; keine Vorabdimensionierung erforderlich.

## API-Oberfläche {#api-surface}

| Export | Verwendung |
| --- | --- |
| `encode(value)` | Einen Wert mit dem gemeinsam genutzten Standard-Serializer kodieren. |
| `decode(bytes)` | Einen Wert lesen oder einen Dekodierungsfehler auslösen. |
| `tryDecode(bytes)` | Einen Wert und seine exakte `bytesConsumed`-Länge lesen oder `null` zurückgeben. Siehe [Eine Nachricht lesen](#safe-decoding--trydecode). |
| `serializer` | Auf den gemeinsam genutzten Serializer und seine registrierten Erweiterungen zugreifen. |
| `Serializer` | Mit diesem benannten Export eine unabhängige Codec-Registry erstellen. |
| `registerCommonTypesFor(instance)` | Die gängigen JavaScript-Erweiterungen des Pakets auf einer Instanz registrieren. |
| `SmartBuffer` | Bytefolgen erstellen oder lesen. Importieren aus `@omnitron-dev/msgpack/smart-buffer`. |

## Wo es eingesetzt wird {#where-its-used-in-the-stack}

Sowohl der Netron-Paket-Serializer von Titan als auch der Netron-Browser-Client konfigurieren jeweils einen `Serializer` mit den Codecs, die ihre Peers gemeinsam nutzen. Die Paket-Schicht definiert außerdem Service-Referenzen und typisierte Fehler. [Netron-Serialisierung](../titan/netron/serialization.md)

## Übertragungskompatibilität {#spec-compliance}

Einfache Objekte kodieren ihre eigenen aufzählbaren String-Schlüssel: Bis zu 15 Paare verwenden `fixmap`, 16 bis 65.535 verwenden `map16` und größere Objekte verwenden `map32`. Bidirektionale Tests decken 65.535, 65.536 und 70.000 Paare mit `@msgpack/msgpack` ab. [MessagePack-Map-Formate](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Eine JavaScript-`Map` verwendet Erweiterung 124 und behält die Typen ihrer Schlüssel bei. Peers, die eine andere Implementierung nutzen, benötigen passende Codecs für die Erweiterungswerte von Omnitron.

## Wann im Vergleich zu JSON verwenden {#when-to-use-vs-json}

| MessagePack verwenden | JSON verwenden |
| --------------------- | -------------- |
| RPC, bei dem Typen im Round-Trip erhalten bleiben müssen | Im Browser debuggbare HTTP-APIs |
| Speicherung, bei der die Größe eine Rolle spielt | Konfigurationsdateien |
| Stark binärlastige Payloads | Menschenlesbare Logs |
| Sprachübergreifend mit Erhalt der Struktur | Webstandards (REST, GraphQL) |

Für Omnitron selbst gilt: MessagePack für die Übertragung, JSON für die Konfigurations- und menschliche Inspektionsebene.

## Siehe auch {#see-also}

- [Netron-Transporte](../frontend/netron/transports.md) — verwendet dies als Standard-Übertragungsformat
- [common](./common.md) — verwandtes Hilfspaket
- [eventemitter](./eventemitter.md) — wird zusammen in titan-events verwendet
