---
sidebar_position: 7
id: "de/titan/netron/serialization"
slug: "/de/docs/titan/netron/serialization"
title: "Serialisierung"
description: "msgpack als Wire-Format – Typen, benutzerdefinierte Codecs und wann ein Überschreiben sinnvoll ist."
locale: "de"
canonicalId: "titan/netron/serialization"
canonicalSha256: "8a1be0aaffcf5975"
---

# Serialisierung {#serialization}

Netron kodiert RPC-Argumente, Ergebnisse und Fehler mit `@omnitron-dev/msgpack`.
Einfache Werte verwenden MessagePack-Wire-Formate. JavaScript-Typen und
Netron-Service-Referenzen verwenden Extension-Codes, auf die sich beide Peers
geeinigt haben. Titan und der Netron-Browser-Client konfigurieren für diese Werte
dieselben Wire-Verträge.
[MessagePack und Wire-Kompatibilität](../../utilities/msgpack.md#spec-compliance)

## Was der Serializer nativ verarbeitet {#what-the-serializer-handles-natively}

| Typ                 | Wire-Format                            |
| ------------------- | -------------------------------------- |
| `null` | nil |
| `undefined` | Extension 0, enthält ein Null-Byte |
| `boolean`           | true / false                           |
| `number`            | int (8/16/32/64) oder float (32/64)    |
| `string`            | UTF-8 mit Längenpräfix                 |
| `Buffer` | bin (Rohbytes) |
| Einfache Objekte    | map                                    |
| Arrays              | array                                  |

Alles andere – `Date`, `BigInt`, `Map`, `Set`, benutzerdefinierte Klassen –
wird über *registrierte Typen* (siehe unten) verarbeitet.

## Von Titan mitgelieferte registrierte Typen {#registered-types-titan-ships}

Ein registrierter („Extension“-)Typ ist ein einzelner Byte-Code gepaart mit einem
`encode`/`decode`-Callback. Codes bestehen aus einem einzigen Byte, `0..127`, und die
Registrierungs-Map (`registerCommonTypesFor` in `packages/msgpack/src/index.ts`) unterteilt den
Bereich wie folgt:

- **`119..126`** — Standardbibliothek- / Runtime-Typen (die Common-Type-Registrierungen).
- **`110..118`** — reserviert (`TitanError` ist hier, bei `110`, durch den Titan-Wire-Layer registriert).
- **`100..109`** — Netrons eigene Proxy-/Stream-Verdrahtung.
- **`1..99`** — frei für Ihre eigenen benutzerdefinierten Typen.

Die von `registerCommonTypesFor` (`packages/msgpack/src/index.ts`) registrierten Common Types:

| Typ     | Code  | Wire-Format                                                 |
| ------- | ----- | ----------------------------------------------------------- |
| `Long`  | `119` | Unsigned-Flag + 64-Bit-Int (das `long`-Paket)               |
| `BigInt`| `120` | als Dezimalzeichenkette kodiert                             |
| `RegExp`| `121` | `source` + `flags`                                          |
| `Set`   | `123` | Größenpräfix + jeder Wert                                   |
| `Map`   | `124` | Größenpräfix + jeweils `key`, `value`                       |
| `Date`  | `125` | Epoch-Millisekunden als `UInt64` (nicht ISO)                |
| `Error` | `126` | Std-Error-ID + `name` / `stack` / `message` + eigene Felder |

(`122` ist reserviert und ungenutzt.)

Der Titan-Wire-Layer
(`packages/titan/src/netron/packet/serializer.ts`) registriert den Rest:

| Typ               | Code  | Hinweise                                                                                                                    |
| ----------------- | ----- | --------------------------------------------------------------------------------------------------------------------------- |
| `TitanError`      | `110` | Strukturierter `TitanError`, behält `name`, `code`, `details` und eigene Felder bei (Basis-`TitanError`-Prototyp beim Dekodieren) |
| `Definition`      | `109` | Metadaten der Service-Definition (intern)                                                                                   |
| `Reference`       | `108` | Service-Referenz (interne Proxy-Verdrahtung)                                                                                |
| `StreamReference` | `107` | Stream-Handle (intern; siehe [Streaming](./streaming.md))                                                                   |

`TitanError` (Code `110`) sorgt dafür, dass typisierte Fehler intakt über die
Leitung übertragen werden. Er wird **vor** den Common Types
(`packages/titan/src/netron/packet/serializer.ts`) registriert, genau damit sein Handler vor dem
generischen `Error`-Handler (`126`) geprüft wird – `TitanError` erbt von `Error`, sodass der
spezifischere Codec gewinnen muss. Beim Dekodieren wird ein Basis-`TitanError` rekonstruiert,
der den ursprünglichen `name`, `code`, `message`, Tracing-Felder, die `cause`-Kette
sowie eigene aufzählbare Subklassen-Felder (`serviceId`, `requiredPermission`,
`retryAfter`, …) trägt – Subklassen-`instanceof`-Prototypen werden über das Wire-Format
nicht wiederhergestellt, daher sollten Empfänger anhand von `e.code` (oder `e.name`) verzweigen. Stack-Traces werden **standardmäßig auf der Leitung weggelassen**
(`includeStackTraces` in `packages/titan/src/netron/packet/serializer.ts`, Sicherheitsrichtlinie T#38), um keine
serverinternen Pfade preiszugeben. Die internen Hilfsfunktionen `getSerializerErrorOptions()` und
`setSerializerErrorOptions({ includeStackTraces: true })` existieren in
`netron/packet/serializer.ts` für interne Diagnosen und werden in `v0.4.48`
nicht aus `@omnitron-dev/titan/netron` re-exportiert.

## Benutzerdefinierte Typen {#custom-types}

Für Domain-Typen, die Sie als solche übertragen möchten (unter Beibehaltung der
Klassenidentität beim Empfänger), registrieren Sie einen Typ am gemeinsamen `serializer`.
Die Signatur ist **positional**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` muss in
`0..127` liegen, andernfalls wirft `register` einen `RangeError`; wählen Sie einen Code aus dem
Benutzerbereich **`1..99`**, da `100..126` reserviert sind (siehe die Tabellen
oben). Der `encode`-Callback hat die Signatur `(value, buf) => void` und der
`decode`-Callback gibt den rekonstruierten Wert zurück. `buf` ist
ein `SmartBuffer`: Schreiben Sie Felder mit `serializer.encode(field, buf)` und
lesen Sie sie in **derselben Reihenfolge** mit `serializer.decode(buf)` wieder aus
(oder verwenden Sie direkt die typisierten Primitiven des Buffers, wie es der integrierte
`Date`-Codec mit `writeUInt64BE`/`readUInt64BE` tut).

```typescript
import { serializer } from '@omnitron-dev/titan/netron';

class Money {
  constructor(public readonly amount: bigint, public readonly currency: string) {}
}

serializer.register(
  32,                                       // user-defined code in the 1..99 band
  Money,
  (m: Money, buf) => {                      // encode: write fields into buf
    serializer.encode(m.amount.toString(), buf);
    serializer.encode(m.currency, buf);
  },
  (buf) => {                                // decode: read fields back, same order
    const amount   = serializer.decode(buf) as string;
    const currency = serializer.decode(buf) as string;
    return new Money(BigInt(amount), currency);
  },
);
```

Beide Peers müssen sich über den Extension-Code sowie über die Reihenfolge und Kodierung
seiner Felder einig sein. Jeder Peer kann den Code an seinen eigenen Konstruktor binden. Wenn nur eine Seite ihn registriert
oder die Codes voneinander abweichen, kann der Empfänger den Wert nicht rekonstruieren.

## Wann Sie KEINEN benutzerdefinierten Codec verwenden sollten {#when-not-to-use-a-custom-codec}

- **Bei JSON-förmigen Daten.** Einfache Objekte und Arrays werden
  nativ serialisiert. Ein benutzerdefinierter Codec für `User` oder `Order` erzeugt Overhead,
  ohne die Semantik zu verändern.
- **Bei einmalig verwendeten Typen.** Benutzerdefinierte Codecs sind Infrastruktur. Wenn nur
  eine Methode einen Typ verwendet, senden Sie einfach ein einfaches Objekt und rekonstruieren
  Sie es auf der anderen Seite.
- **Wenn Peers unabhängig voneinander aktualisiert werden.** Ein Empfänger wirft bei einem unbekannten
  Extension-Code einen Fehler. Führen Sie zuerst den Reader ein, bevor Sie eine neue Extension senden.

## Payload-Limits {#payload-limits}

Die Standard-Obergrenze für Pakete beträgt **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` in `netron/packet/index.ts`) und kann pro
Transport über die Option `maxPacketSize` (`maxPacketSize` in `netron/transport/types.ts`) überschrieben werden. Sie
wird in `decodePacket` geprüft, **bevor** der msgpack-Decoder ausgeführt wird
(`decodePacket` in derselben Datei), sodass ein übergroßer Frame keine entsprechende
Scratch-Allokation erzwingen und den Host per OOM zum Absturz bringen kann. Bei Überschreitung des Limits wirft die Dekodierung einen
`TitanError` mit dem Code `PAYLOAD_TOO_LARGE` (HTTP 413). TCP lehnt zusätzlich
bereits anhand der *deklarierten* Länge ab, bevor der Body gelesen wird
(`TcpTransport`).

Jeder Transport hat darüber hinaus seine eigene Body-/Frame-Obergrenze: Der
HTTP-Transport begrenzt Request-Bodies (Standard **10 MB**; `TransportOptions.maxRequestSize`
ist in `transport/types.ts` als menschenlesbarer Größen-`string` wie `'10mb'`, `'512kb'` oder
`'1024b'` typisiert, wobei `server.ts` zur Laufzeit auch numerische Byte-Werte
parst), und WebSocket hat ein eigenes numerisches
`maxPayload` (`websocket/types.ts`). Eine Option `maxPayloadBytes` existiert
nicht.

Für größere Übertragungen (Datei-Uploads, Massendaten) verwenden Sie:

- **Streaming-Methoden** — liefern Sie Chunks statt eines einzigen großen Arrays.
- **Out-of-Band-Übertragung** — übergeben Sie eine URL oder einen Storage-Key über Netron;
  laden Sie die Bytes über einen separaten HTTP-Pfad herunter bzw. hoch.

## Round-Trip-Typtreue {#round-trip-type-fidelity}

Die Common Codecs kodieren ein `Date` als Epoch-Millisekunden, ein `BigInt` als Dezimalziffern
und eine `Map` als Paaranzahl gefolgt von kodierten Schlüsseln und Werten.
`undefined` hat eine eigene Extension. Ein auf `undefined` gesetztes Feld bleibt
nach dem Dekodieren vorhanden und lässt sich von einem fehlenden Feld oder `null` unterscheiden.

Verwenden Sie einfache Records für Anwendungsdaten. Eine benutzerdefinierte Klasse benötigt einen registrierten
Codec, um eine Instanz wiederherzustellen. Funktionswerte und zyklische Graphen können nicht
als gewöhnliche Records übertragen werden.

## Performance {#performance}

Messen Sie die Kodierungs- und Dekodierungskosten bei repräsentativen Requests und Responses.
Wenn eine Response ungenutzte Felder enthält, projizieren Sie das Ergebnis vor der Kodierung.
Geben Sie bei Sammlungen, die das Paketlimit des Transports überschreiten, einen Stream zurück.
[Paket-Benchmarks](../../utilities/msgpack.md#performance)

## Anti-Patterns {#anti-patterns}

- **Ganze DB-Zeilen senden.** Eine Repository-Abfrage gibt eine Zeile mit
  allen Spalten zurück; der Client benötigt davon nur drei. Projizieren Sie auf dem Server
  auf eine kleinere Struktur.
- **String-IDs als `BigInt`.** Die msgpack-`BigInt`-Kodierung ist
  in beide Richtungen eine String-Konvertierung. Wenn der Wert in eine `Number` passt
  (innerhalb von `Number.isSafeInteger`), verwenden Sie `number`; bei einer 64-Bit-DB-ID verwenden Sie `string`.
- **Fehler als einfache Objekte kodieren.** Entfernt `TitanError`-Struktur, `code`
  und `name`. Werfen Sie `TitanError` (oder dessen Subklassen), damit der Codec
  `name`, `code`, `details` und eigene aufzählbare Felder beibehält (unterscheiden Sie auf Empfängerseite
  anhand von `e.code` oder `e.name`).
