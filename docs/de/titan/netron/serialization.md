---
sidebar_position: 7
id: "de/titan/netron/serialization"
slug: "/de/docs/titan/netron/serialization"
title: "Serialisierung"
description: "msgpack als Wire-Format – Typen, benutzerdefinierte Codecs und wann Sie sie überschreiben sollten."
locale: "de"
canonicalId: "titan/netron/serialization"
canonicalSha256: "96476e3042dd8d7f"
---

# Serialisierung {#serialization}

Netron kodiert RPC-Argumente, -Ergebnisse und -Fehler mit `@omnitron-dev/msgpack`.
Einfache Werte verwenden MessagePack-Wire-Formate. JavaScript-Typen und
Netron-Service-Referenzen verwenden Extension-Codes, auf die sich beide Peers
geeinigt haben. Titan und der Netron-Browser-Client konfigurieren für diese Werte
dieselben Wire-Verträge.
[MessagePack und Wire-Kompatibilität](../../utilities/msgpack.md#spec-compliance)

## Was der Serializer nativ verarbeitet {#what-the-serializer-handles-natively}

| Typ              | Wire-Form                                    |
| ---------------- | -------------------------------------------- |
| `null`           | nil                                          |
| `undefined`      | Extension 0, enthält ein einzelnes Null-Byte |
| `boolean`        | true / false                                 |
| `number`         | int (8/16/32/64) oder float (32/64)          |
| `string`         | utf-8 mit Längenpräfix                       |
| `Buffer`         | bin (Rohbytes)                               |
| Einfache Objekte | map                                          |
| Arrays           | array                                        |

Alles andere – `Date`, `BigInt`, `Map`, `Set`, benutzerdefinierte Klassen –
wird über *registrierte Typen* (siehe unten) verarbeitet.

## Von Titan bereitgestellte registrierte Typen {#registered-types-titan-ships}

Ein registrierter („Extension“-)Typ ist ein einzelner Byte-Code, der mit einem
`encode`/`decode`-Callback verknüpft ist. Codes bestehen aus einem Byte (`0..127`),
und die Registrierungszuordnung (`registerCommonTypesFor` in `packages/msgpack/src/index.ts`)
unterteilt den Bereich wie folgt:

- **`119..126`** — Standardbibliotheks- / Runtime-Typen (die Registrierungen der
  gängigen Typen).
- **`110..118`** — reserviert (`TitanError` wird hier, bei `110`, von der
  Titan-Wire-Schicht registriert).
- **`100..109`** — Netrons eigenes Proxy-/Stream-Wiring.
- **`1..99`** — frei für Ihre eigenen benutzerdefinierten Typen.

Die gängigen Typen, die von
`registerCommonTypesFor` (`packages/msgpack/src/index.ts`) registriert werden:

| Typ      | Code  | Wire-Form                                                                      |
| -------- | ----- | ------------------------------------------------------------------------------ |
| `Long`   | `119` | Unsigned-Flag + 64-Bit-Int (das `long`-Paket)                                  |
| `BigInt` | `120` | als Dezimalzeichenkette kodiert                                                |
| `RegExp` | `121` | `source` + `flags`                                                             |
| `Set`    | `123` | Größenpräfix + jeder Wert                                                      |
| `Map`    | `124` | Größenpräfix + jeweils `key`, `value`                                          |
| `Date`   | `125` | Epoch-Millisekunden als `UInt64` (nicht ISO)                                   |
| `Error`  | `126` | Std-Error-ID + `name` / `stack` / `message` + eigene benutzerdefinierte Felder |

(`122` ist reserviert und ungenutzt.)

Die Titan-Wire-Schicht
(`packages/titan/src/netron/packet/serializer.ts`) registriert den Rest:

| Typ               | Code  | Hinweise                                                      |
| ----------------- | ----- | ------------------------------------------------------------- |
| `TitanError`      | `110` | Vollständiger strukturierter Fehler, behält Klasse + Code bei |
| `Definition`      | `109` | Service-Definitionsmetadaten (intern)                         |
| `Reference`       | `108` | Service-Referenz (internes Proxy-Wiring)                      |
| `StreamReference` | `107` | Stream-Handle (intern; siehe [Streaming](./streaming.md))     |

`TitanError` (Code `110`) sorgt dafür, dass typisierte Fehler unversehrt über
das Wire übertragen werden. Er wird **vor** den gängigen Typen registriert
(`packages/titan/src/netron/packet/serializer.ts`), gerade damit sein Handler
noch vor dem generischen `Error`-Handler (`126`) geprüft wird – `TitanError`
erbt von `Error`, sodass der spezifischere Codec Vorrang haben muss. Beim
Dekodieren rekonstruiert er den passenden Fehler samt `code`, `message`,
Tracing-Feldern, `cause`-Kette sowie allen subklassenspezifischen Feldern
(`serviceId`, `requiredPermission`, `retryAfter`, …). Stack-Traces werden
**standardmäßig auf dem Wire weggelassen** (`includeStackTraces` in
`packages/titan/src/netron/packet/serializer.ts`, Sicherheitsrichtlinie T#38),
um keine serverinternen Pfade preiszugeben; Entwickler-Tooling kann dies über
`getSerializerErrorOptions()` und
`setSerializerErrorOptions({ includeStackTraces: true })` inspizieren oder aktivieren.

## Benutzerdefinierte Typen {#custom-types}

Für Domänentypen, die Sie als solche übertragen möchten (wobei die
Klassenidentität auf Empfängerseite erhalten bleibt), registrieren Sie einen Typ
auf dem gemeinsamen `serializer`. Die Signatur ist **positionell**:

```
serializer.register(typeCode, constructor, encode, decode)
```

(`Serializer.register`, `packages/msgpack/src/serializer.ts`). `typeCode` muss im
Bereich `0..127` liegen, andernfalls wirft `register` einen `RangeError`; wählen
Sie einen Code im Benutzerbereich **`1..99`**, da `100..126` reserviert sind
(siehe die Tabellen oben). Der `encode`-Callback lautet `(value, buf) => void`
und der `decode`-Callback gibt den rekonstruierten Wert zurück. `buf` ist ein
`SmartBuffer`: Schreiben Sie Felder mit `serializer.encode(field, buf)` und
lesen Sie sie in **derselben Reihenfolge** mit `serializer.decode(buf)` wieder
aus (oder nutzen Sie die typisierten Primitiven des Buffers direkt, wie es der
integrierte `Date`-Codec mit `writeUInt64BE`/`readUInt64BE` tut).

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

Beide Peers müssen sich über den Extension-Code sowie über die Reihenfolge und
Kodierung seiner Felder einig sein. Jeder Peer kann den Code an seinen eigenen
Konstruktor binden. Wenn nur eine Seite ihn registriert oder die Codes
voneinander abweichen, kann der Empfänger den Wert nicht rekonstruieren.

## Wann Sie KEINEN benutzerdefinierten Codec verwenden sollten {#when-not-to-use-a-custom-codec}

- **Für JSON-artige Daten.** Einfache Objekte und Arrays werden nativ
  serialisiert. Ein benutzerdefinierter Codec für `User` oder `Order` erzeugt
  Overhead, ohne die Semantik zu verändern.
- **Für einmalige Typen.** Benutzerdefinierte Codecs sind Infrastruktur. Wenn
  nur eine einzige Methode einen Typ verwendet, senden Sie einfach ein einfaches
  Objekt und rekonstruieren es auf der Gegenseite.
- **Wenn Peers unabhängig aktualisiert werden.** Ein Empfänger wirft bei einem
  unbekannten Extension-Code einen Fehler. Führen Sie den Reader ein, bevor Sie
  eine neue Extension senden.

## Payload-Limits {#payload-limits}

Die Standard-Paketobergrenze liegt bei **16 MiB**
(`DEFAULT_MAX_PACKET_SIZE` in `netron/packet/index.ts`) und kann pro Transport
über die Option `maxPacketSize` überschrieben werden (`maxPacketSize` in
`netron/transport/types.ts`). Sie wird innerhalb von `decodePacket` **vor** dem
Ausführen des msgpack-Decoders geprüft (`decodePacket` in derselben Datei), sodass
ein übergroßer Frame keine entsprechende Scratch-Allokation erzwingen und den
Host durch OOM zum Absturz bringen kann. Bei Überschreitung des Limits wirft
die Dekodierung einen `TitanError` mit dem Code `PAYLOAD_TOO_LARGE` (HTTP 413).
TCP lehnt zusätzlich bereits anhand der *deklarierten* Länge ab, bevor der Body
gelesen wird (`TcpTransport`).

Jeder Transport bringt außerdem eine eigene Body-/Frame-Obergrenze mit: Der
HTTP-Transport begrenzt Request-Bodies (Standard **10 MB**; die öffentliche Option
`maxRequestSize` akzeptiert entweder eine Byte-`number` oder eine menschenlesbare
Zeichenkette wie `'10mb'` – `transport/types.ts`), und WebSocket besitzt ein
eigenes numerisches `maxPayload` (`websocket/types.ts`). Eine Option
`maxPayloadBytes` existiert nicht.

Für größere Übertragungen (Datei-Uploads, Massendaten) verwenden Sie:

- **Streaming-Methoden** — liefern Chunks statt eines einzigen großen Arrays.
- **Out-of-Band-Transfer** — übergeben Sie eine URL oder einen Storage-Key über
  Netron; laden Sie die Bytes über einen separaten HTTP-Pfad herunter bzw. hoch.

## Round-Trip-Typtreue {#round-trip-type-fidelity}

Die gängigen Codecs kodieren ein `Date` als Epoch-Millisekunden, ein `BigInt` als
Dezimalziffern und eine `Map` als Paaranzahl gefolgt von kodierten Schlüsseln und
Werten. `undefined` besitzt eine eigene Extension. Ein auf `undefined` gesetztes
Feld bleibt nach dem Dekodieren vorhanden und lässt sich von einem fehlenden
Feld oder von `null` unterscheiden.

Verwenden Sie einfache Records für Anwendungsdaten. Eine benutzerdefinierte
Klasse benötigt einen registrierten Codec, um eine Instanz wiederherzustellen.
Funktionswerte und zyklische Graphen können nicht als gewöhnliche Records
übertragen werden.

## Performance {#performance}

Messen Sie die Kodierungs- und Dekodierungskosten anhand repräsentativer Requests
und Responses. Wenn eine Response ungenutzte Felder enthält, projizieren Sie das
Ergebnis vor der Kodierung. Für Collections, die das Paketlimit des Transports
überschreiten, geben Sie einen Stream zurück.
[Paket-Benchmarks](../../utilities/msgpack.md#performance)

## Anti-Patterns {#anti-patterns}

- **Ganze DB-Zeilen senden.** Der Repository-Abruf liefert eine Zeile mit jeder
  Spalte; der Client benötigt davon nur drei. Projizieren Sie auf dem Server auf
  eine kompaktere Struktur.
- **String-IDs als `BigInt`.** Die msgpack-`BigInt`-Kodierung ist in beiden
  Richtungen eine String-Konvertierung. Wenn der Wert in eine `Number` passt
  (innerhalb von `Number.isSafeInteger`), verwenden Sie `number`; handelt es sich
  um eine 64-Bit-DB-ID, verwenden Sie `string`.
- **Fehler als einfache Objekte kodieren.** Entfernt die Klassenidentität.
  Verwenden Sie `TitanError`-Subklassen; der Codec des Frameworks behält sie bei.
