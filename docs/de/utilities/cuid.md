---
sidebar_position: 3
id: "de/utilities/cuid"
slug: "/de/docs/utilities/cuid"
title: "cuid-ID-Generator"
description: "Kollisionsresistente, URL-sichere eindeutige IDs für verteilte Systeme."
locale: "de"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Schneller, kollisionsresistenter Generator für eindeutige Identifikatoren. URL-sicher,
opak und unsortiert – geeignet für verteilte Systeme, in denen eine
koordinationsfreie ID-Generierung erforderlich ist.

Verifiziert anhand von `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — generiert eine ID (standardmäßig 16 Zeichen).
- `isCuid(id)` — kostengünstige Gültigkeitsprüfung (erstes Zeichen `a-z`, Rest `[a-z0-9]`, Länge 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — gibt eine Closure
  zurück, die IDs mit benutzerdefinierter Länge, benutzerdefiniertem Fingerprint oder
  benutzerdefiniertem Zähler-Seed generiert. Halten Sie `length` im Bereich `2..32`,
  wenn die generierten IDs mit `isCuid()` validiert werden sollen (Werte über `32`
  überschreiten die maximale Länge von `isCuid()`).

## Eigenschaften {#properties}

| Eigenschaft | Wert |
| ----------- | ---- |
| Länge | 16 Zeichen (Standard; konfigurierbar über `createOptimizedCuid`) |
| Alphabet | `[a-z0-9]` (URL-sicher, Groß-/Kleinschreibung wird ignoriert) |
| Zeitbasiert | Ja — `Date.now()` + ein prozessspezifischer Zähler speisen den Hash, aber die Ausgabe ist ein SHA3-512-Digest und **kein** literales Zeitpräfix |
| Kollisionsresistent | Hash aus Zeitstempel + Salt pro Aufruf + monotonem Zähler + prozessspezifischem Fingerprint |
| Vorhersagbar | Nein — gesalzene Hash-Ausgabe |
| Geschwindigkeit | ~3 Mio. IDs/Sek. auf modernen CPUs |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Das erste Zeichen ist ein zufälliger Buchstabe aus `a–z`; der Rest ist ein
Base36-codierter SHA3-512-Digest aus dem Zeitstempel, einem Salt pro Aufruf,
einem monotonen Zähler und einem prozessspezifischen Fingerprint. Es gibt
**keinen** literalen Zeit- oder Zähler-Teilstring, der sich wieder auslesen
ließe — die IDs sind vollständig unsortiert.

## Wann Sie cuid verwenden sollten {#when-to-use-cuid}

- **Verteilte Primärschlüssel** — auf dem Client generieren, an den
  Server senden, kein Koordinations-Roundtrip nötig.
- **Öffentlich sichtbare IDs** — kurz genug für URLs, opak genug,
  um keine Informationen über Reihenfolge oder Skalierung preiszugeben.
- **Opake, koordinationsfreie Identifikatoren** — überall ohne zentralen
  Allokator generierbar, ohne Zeilenanzahl oder Einfügereihenfolge offenzulegen.

## Wann Sie cuid NICHT verwenden sollten {#when-not-to-use-cuid}

- **Kryptografische Zufälligkeit** — cuid ist kollisionsresistent, aber
  nicht kryptografisch zufällig. Verwenden Sie für Session-Tokens oder
  API-Schlüssel `crypto.randomBytes`.
- **Lexikalisch nach Zeit sortierbare Schlüssel** — die Ausgabe ist ein
  gesalzener Hash, kein sortierbares Zeitpräfix. Das Sortieren nach cuid
  ergibt **keine** chronologische Reihenfolge. Verwenden Sie dafür ein
  Snowflake- oder ULID-Schema.
- **Numerische IDs** — cuid ist ein String. Wenn Sie Integer-Primärschlüssel
  benötigen, verwenden Sie ein Snowflake-ähnliches Schema.

## Beispiele {#examples}

### IDs für Entitäten generieren {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### Request-IDs {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Idempotenzschlüssel {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Der Client generiert einen Schlüssel und wiederholt die Anfrage bei einem
Netzwerkfehler mit demselben Schlüssel — der Server dedupliziert die Anfrage.

### Datenbank-Standardwert {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Die meisten Repositories verwenden cuid als Standardwert für ID-Spalten;
Sie müssen diese für Inserts fast nie manuell generieren.

## Performance {#performance}

| Szenario | Durchsatz |
| -------- | --------- |
| Single-Thread auf moderner CPU | ~3 Mio. IDs/Sek. |
| Innerhalb einer Hot-Loop (ohne I/O) | ~5 Mio.+ IDs/Sek. |
| Prozessübergreifend (prozessspezifischer Zähler wird zurückgesetzt) | linear, keine Lock-Konkurrenz |

Der Generator ist aus Sicht des Aufrufers zustandslos — keine
Lock-Konkurrenz zwischen Aufrufen.

## Verwendung im Stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — clientseitige Korrelations- und
  Request-Identifikatoren (der interne Konsument des Pakets in `v0.4.48`).
- **Anwendungscode** — URL-sichere, für Menschen leicht teilbare IDs (kürzer als
  eine 36-stellige UUID). Serverseitige Titan-/Omnitron-Pakete verwenden
  `generateUuidV7()` aus `@omnitron-dev/titan/utils` oder `node:crypto`-UUIDs
  für gespeicherte Datensätze und interne IDs, anstatt von `@omnitron-dev/cuid`
  abzuhängen.

## Siehe auch {#see-also}

- [common](./common.md) — verwandtes Utility-Paket (Prädikate, Promises, …)
- [titan-database](../titan/modules/database.mdx) — primärer Anwendungsfall für cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  kryptografische Alternative, wenn Kollisionsresistenz nicht ausreicht
