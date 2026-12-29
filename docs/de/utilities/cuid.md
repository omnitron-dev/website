---
sidebar_position: 3
id: "de/utilities/cuid"
slug: "/de/docs/utilities/cuid"
title: "cuid (Eindeutige IDs)"
description: "Kollisionsresistente, URL-sichere eindeutige IDs für verteilte Systeme."
locale: "de"
canonicalId: "utilities/cuid"
canonicalSha256: "1486b7ec5b2b02b3"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Schneller, kollisionsresistenter Generator für eindeutige Identifikatoren.
URL-sicher, opak und unsortiert – geeignet für verteilte Systeme, in denen eine
koordinationsfreie ID-Generierung erforderlich ist.

Verifiziert gegen `packages/cuid/src/`.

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
| Alphabet | `[a-z0-9]` (URL-sicher, Groß-/Kleinschreibung nicht relevant) |
| Zeitbasiert (Seed) | Ja — `Date.now()` + ein prozessspezifischer Zähler fließen in den Hash ein, aber die Ausgabe ist ein SHA3-512-Digest und **kein** wörtliches Zeitpräfix |
| Kollisionsresistent | Hash aus Zeitstempel + pro Aufruf erzeugtem Salt + monotonem Zähler + prozessspezifischem Fingerprint |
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
Base36-kodierter SHA3-512-Digest des Zeitstempels, eines pro Aufruf erzeugten Salts,
eines monotonen Zählers und eines prozessspezifischen Fingerprints. Es gibt
**keinen** wörtlichen Zeit- oder Zähler-Teilstring, der sich wieder auslesen ließe —
die IDs sind vollständig unsortiert.

## Wann Sie cuid verwenden sollten {#when-to-use-cuid}

- **Verteilte Primärschlüssel** — auf dem Client generieren, an den
  Server senden, ganz ohne Koordinations-Roundtrip.
- **Öffentlich sichtbare IDs** — kurz genug für URLs, opak genug, um keine
  Informationen über Reihenfolge oder Skalierung preiszugeben.
- **Opake, koordinationsfreie Identifikatoren** — überall ohne zentralen
  Allokator generierbar, ohne Zeilenanzahlen oder Einfügereihenfolgen offenzulegen.

## Wann Sie cuid NICHT verwenden sollten {#when-not-to-use-cuid}

- **Kryptografische Zufälligkeit** — cuid ist kollisionsresistent, aber
  nicht kryptografisch zufällig. Verwenden Sie für Session-Tokens oder API-Keys
  `crypto.randomBytes`.
- **Lexikalisch nach Zeit sortierbare Schlüssel** — die Ausgabe ist ein gesalzener Hash
  und kein sortierbares Zeitpräfix. Eine Sortierung nach cuid ergibt **keine**
  chronologische Reihenfolge. Verwenden Sie dafür ein Snowflake- oder ULID-Schema.
- **Numerische IDs** — cuid ist ein String. Wenn Sie ganzzahlige Primärschlüssel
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
Netzwerkfehler mit demselben Schlüssel — der Server dedupliziert.

### Datenbank-Standardwert {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Die meisten Repositories verwenden für ID-Spalten standardmäßig cuid; für Inserts
müssen Sie diese fast nie manuell generieren.

## Performance {#performance}

| Szenario | Durchsatz |
| -------- | --------- |
| Single-Thread auf moderner CPU | ~3 Mio. IDs/Sek. |
| Innerhalb einer Hot-Loop (ohne I/O) | ~5 Mio.+ IDs/Sek. |
| Prozessübergreifend (prozessspezifischer Zähler wird zurückgesetzt) | linear, keine Lock-Contention |

Der Generator ist aus Sicht des Aufrufers zustandslos — über Aufrufe hinweg
tritt keine Lock-Contention auf.

## Einsatzbereiche im Stack {#where-its-used-in-the-stack}

- **`titan-database`** — Standard für Primärschlüssel in Repositories.
- **Omnitron** — interne Request-IDs, Prozess-IDs, Run-IDs.
- **`titan-pm`** — Worker-Pool-IDs.
- **`titan-events`** — Nachrichten-IDs.

## Siehe auch {#see-also}

- [common](./common.md) — verwandtes Utility (Prädikate, Promises, …)
- [titan-database](../titan/modules/database.mdx) — primärer Anwendungsfall für cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  kryptografische Alternative, wenn Kollisionsresistenz nicht ausreicht
