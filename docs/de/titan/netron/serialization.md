---
sidebar_position: 7
id: "de/titan/netron/serialization"
slug: "/de/docs/titan/netron/serialization"
title: "Serialisierung"
description: "msgpack als Wire-Format – Typen, benutzerdefinierte Codecs und wann ein Überschreiben sinnvoll ist."
locale: "de"
canonicalId: "titan/netron/serialization"
canonicalSha256: "069d79380c52cdd7"
---

# Serialisierung {#serialization}

Netron kodiert RPC-Argumente, -Ergebnisse und -Fehler mit `@omnitron-dev/msgpack`.
Einfache Werte verwenden MessagePack-Wire-Formate. JavaScript-Typen und Netron-Service-Referenzen
nutzen Extension-Codes, auf die sich beide Kommunikationspartner verständigt haben. Titan und der
Netron-Browser-Client konfigurieren für diese Werte dieselben Wire-Verträge.
[MessagePack und Wire-Kompatibilität](../../utilities/msgpack.md#spec-compliance)

## Was der Serializer nativ verarbeitet {#what-the-serializer-handles-natively}

| Typ                 | Wire-Form                                    |
| ------------------- | -------------------------------------------- |
| `null` | nil |
| `undefined` | Extension 0, enthält ein einzelnes Null-Byte |
| `boolean`           | true / false                                 |
| `number`            | int (8/16/32/64) oder float (32/64)          |
| `string`            | UTF-8 mit Längenpräfix                       |
| `Buffer` | bin (Rohbytes) |
| Einfache Objekte    | map                                          |
| Arrays              | array                                        |

Alles andere – `Date`, `BigInt`, `Map`, `Set`, benutzerdefinierte Klassen –
wird über *registrierte Typen* (siehe unten) verarbeitet.

## Mitgelieferte registrierte Typen in Titan {#registered-types-titan-ships}

Ein registrierter („Extension“-)Typ ist ein einzelner Byte-Code, der mit einem
`encode`/`decode`-Callback verknüpft ist. Codes sind ein einzelnes Byte, `0..127`, und die
Registrierungs-Map (`registerCommonTypesFor` in `packages/msgpack/src/index.ts`) teilt den
Bereich wie folgt auf:

- **`119..126`** — Standardbibliothek- / Runtime-Typen (die Common-Type-Registrierungen).
- **`110..118`** — reserviert (`TitanError` wird hier, bei `110`, vom Titan-Wire-Layer registriert).
- **`100..109`** — Netrons eigenes Proxy-/Stream-Wiring.
- **`1..99`** — frei für Ihre eigenen benutzerdefinierten Typen.

Die von `registerCommonTypesFor` (`packages/msgpack/src/index.ts`) registrierten Common-Typen:

| Typ     | Code  | Wire-Form                                                                      |
| ------- | ----- | ------------------------------------------------------------------------------ |
| `Long`  | `119` | Unsigned-Flag + 64-Bit-Integer (das `long`-Paket)                              |
| `BigInt`| `120` | als Dezimalstring kodiert                                                      |
| `RegExp`| `121` | `source` + `flags`                                                             |
| `Set`   | `123` | Größenpräfix + jeder Wert                                                      |
| `Map`   | `124` | Größenpräfix + jedes `key`, `value`-Paar                                       |
| `Date`  | `125` | Epoch-Millisekunden als `UInt64` (nicht ISO)                                   |
| `Error` | `126` | Std-Error-ID + `name` / `stack` / `message` + eigene benutzerdefinierte Felder |

(`122` ist reserviert und ungenutzt.)

Der Titan-Wire-Layer (`packages/titan/src/netron/packet/serializer.ts`) registriert den Rest:

| Typ               | Code  | Hinweise                                                  |
| ----------------- | ----- | --------------------------------------------------------- |
| `TitanError`      | `110` | Vollständiger strukturierter Fehler, erhält Klasse + Code |
| `Definition`      | `109` | Metadaten der Service-Definition (intern)                 |
| `Reference`       | `108` | Service-Referenz (internes Proxy-Wiring)                  |
| `StreamReference` | `107` | Stream-Handle (intern; siehe [Streaming](./streaming.md)) |

`TitanError` (Code `110`) sorgt dafür, dass typisierte Fehler intakt über das
Netzwerk übertragen werden. Er wird **vor** den Common-Typen registriert
(`packages/titan/src/netron/packet/serializer.ts`), damit sein Handler gezielt vor dem
generischen `Error`-Handler (`126`) geprüft wird – `TitanError` erbt von `Error`, sodass der
spezifischere Codec Vorrang haben muss. Beim Dekodieren rekonstruiert er den passenden
Fehler samt `code`, `message`, Tracing-Feldern, `cause`-Kette und allen
unterklassenspezifischen Feldern (`serviceId`, `requiredPermission`,
`retryAfter`, …). Stack-Traces werden **auf der Leitung standardmäßig weggelassen**
(`includeStackTraces` in `packages/titan/src/netron/packet/serializer.ts`, Sicherheitsrichtlinie T#38),
um keine serverinternen Pfade preiszugeben; Entwicklerwerkzeuge können dies über
`setSerializerErrorOptions({ includeStackTraces: true })` explizit aktivieren.

## Benutzerdefinierte Typen {#custom-types}

Für Domänentypen, die Sie als solche übertragen möchten (sodass die Klassenidentität
auf Empfängerseite erhalten bleibt), registrieren Sie einen Typ auf dem gemeinsamen `serializer`.
Die Signatur ist **positional**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` muss im Bereich
`0..127` liegen, andernfalls wirft `register` einen `RangeError`; wählen Sie einen Code im
Benutzerbereich **`1..99`**, da `100..126` reserviert sind (siehe Tabellen oben).
Der `encode`-Callback hat die Signatur `(value, buf) => void` und der
`decode`-Callback gibt den rekonstruierten Wert zurück. `buf` ist ein
`SmartBuffer`: Schreiben Sie Felder mit `serializer.encode(field, buf)` und lesen Sie sie
in **derselben Reihenfolge** mit `serializer.decode(buf)` wieder aus
(oder nutzen Sie direkt die typisierten Primitive des Buffers, wie es der eingebaute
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

Beide Kommunikationspartner müssen sich über den Extension-Code sowie die Reihenfolge und
Kodierung der Felder einig sein. Jeder Peer kann den Code an seinen eigenen Konstruktor binden.
Wenn ihn nur eine Seite registriert oder die Codes voneinander abweichen, kann der Empfänger
den Wert nicht rekonstruieren.

## Wann KEIN benutzerdefinierter Codec verwendet werden sollte {#when-not-to-use-a-custom-codec}

- **Bei JSON-ähnlichen Daten.** Einfache Objekte und Arrays werden nativ serialisiert.
  Ein benutzerdefinierter Codec für `User` oder `Order` erzeugt Overhead, ohne die Semantik zu ändern.
- **Bei einmalig verwendeten Typen.** Benutzerdefinierte Codecs sind Infrastruktur. Wenn nur
  eine einzige Methode einen Typ verwendet, senden Sie einfach ein einfaches Objekt und rekonstruieren
  Sie es auf der anderen Seite.
- **Wenn Peers unabhängig voneinander aktualisiert werden.** Ein Empfänger wirft bei einem unbekannten
  Extension-Code einen Fehler. Führen Sie zuerst den Reader ein, bevor Sie eine neue Extension senden.

## Payload-Limits {#payload-limits}

Die standardmäßige Paketobergrenze liegt bei **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` in `netron/packet/index.ts`) und lässt sich pro Transport über die Option
`maxPacketSize` überschreiben (`maxPacketSize` in `netron/transport/types.ts`). Sie wird innerhalb von
`decodePacket` geprüft, **bevor** der msgpack-Decoder ausgeführt wird (`decodePacket` in derselben Datei),
sodass ein übergroßer Frame keine entsprechende Scratch-Allokation erzwingen und den Host per OOM
zum Absturz bringen kann. Bei Überschreitung des Limits wirft die Dekodierung einen `TitanError` mit dem
Code `PAYLOAD_TOO_LARGE` (HTTP 413). TCP lehnt zusätzlich bereits anhand der *deklarierten* Länge ab,
noch bevor der Body gelesen wird (`TcpTransport`).

Jeder Transport bringt außerdem eine eigene Body-/Frame-Begrenzung darüber mit: Der HTTP-Transport
begrenzt Request-Bodies (Standard **10 MB**; die öffentliche Option ist `maxRequestSize` als
lesbarer String wie `'10mb'` — `transport/types.ts`), und WebSocket besitzt sein eigenes numerisches
`maxPayload` (`websocket/types.ts`). Eine Option `maxPayloadBytes` existiert nicht.

Für größere Übertragungen (Datei-Uploads, Massendaten) verwenden Sie:

- **Streaming-Methoden** — liefern Chunks statt eines einzigen großen Arrays.
- **Out-of-Band-Transfer** — übergeben Sie eine URL oder einen Storage-Key über Netron und
  laden Sie die Bytes über einen separaten HTTP-Pfad herunter oder hoch.

## Typentreue beim Round-Trip {#round-trip-type-fidelity}

Die Common-Codecs kodieren ein `Date` als Epoch-Millisekunden, ein `BigInt` als Dezimalziffern
und eine `Map` als Paar-Anzahl gefolgt von kodierten Schlüsseln und Werten.
`undefined` besitzt eine eigene Extension. Ein auf `undefined` gesetztes Feld bleibt nach dem
Dekodieren vorhanden und lässt sich von einem fehlenden Feld oder `null` unterscheiden.

Verwenden Sie einfache Records für Anwendungsdaten. Eine benutzerdefinierte Klasse benötigt einen
registrierten Codec, um eine Instanz wiederherzustellen. Funktionswerte und zyklische Graphen
können nicht als gewöhnliche Records übertragen werden.

## Leistung {#performance}

Messen Sie die Encode- und Decode-Kosten bei repräsentativen Requests und Responses.
Wenn eine Response ungenutzte Felder enthält, projizieren Sie das Ergebnis vor dem Kodieren.
Für Collections, die das Paketlimit des Transports überschreiten, geben Sie einen Stream zurück.
[Paket-Benchmarks](../../utilities/msgpack.md#performance)

## Anti-Patterns {#anti-patterns}

- **Ganze Datenbankzeilen senden.** Ein Repository-Abruf liefert eine Zeile mit sämtlichen Spalten,
  der Client benötigt aber nur drei davon. Projizieren Sie die Daten bereits auf dem Server auf eine
  kleinere Struktur.
- **String-IDs als `BigInt`.** Die msgpack-`BigInt`-Kodierung ist in beide Richtungen eine
  String-Konvertierung. Wenn der Wert in ein `Number` passt (innerhalb von `Number.isSafeInteger`),
  verwenden Sie `number`; bei einer 64-Bit-DB-ID verwenden Sie `string`.
- **Fehler als einfache Objekte kodieren.** Dadurch geht die Klassenidentität verloren. Verwenden Sie
  `TitanError`-Unterklassen; der Codec des Frameworks erhält sie.
