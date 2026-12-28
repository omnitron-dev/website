---
sidebar_position: 3
id: "de/utilities/cuid"
slug: "/de/docs/utilities/cuid"
title: "cuid-Generator"
description: "Kollisionsresistente, URL-sichere eindeutige IDs für verteilte Systeme."
locale: "de"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Schneller, kollisionsresistenter Generator für eindeutige Identifikatoren (IDs).
URL-sicher, opak und unsortiert – ideal für verteilte Systeme, in denen eine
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
- `isCuid(id)` — ressourcenschonende Gültigkeitsprüfung (erstes Zeichen `a-z`, Rest `[a-z0-9]`, Länge 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — gibt eine Closure
  zurück, die IDs mit benutzerdefinierter Länge, benutzerdefiniertem Fingerprint oder benutzerdefiniertem Zähler-Seed generiert.

## Eigenschaften {#properties}

| Eigenschaft | Wert |
| ----------- | ---- |
| Länge | 16 Zeichen (Standard; konfigurierbar über `createOptimizedCuid`) |
| Alphabet | `[a-z0-9]` (URL-sicher, Groß-/Kleinschreibung nicht relevant) |
| Zeit-basiertes Seeding | Ja — `Date.now()` + ein prozessbezogener Zähler speisen den Hash, die Ausgabe ist jedoch ein SHA3-512-Digest und **kein** literales Zeitpräfix |
| Kollisionsresistent | Hash aus Zeitstempel + Salt pro Aufruf + monotonem Zähler + prozessbezogenem Fingerprint |
| Vorhersagbar | Nein — gesalzene Hash-Ausgabe |
| Geschwindigkeit | ca. 3 Mio. IDs/Sek. auf modernen CPUs |

## Format {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Das erste Zeichen ist ein zufälliger Buchstabe aus `a–z`; der Rest ist ein Base36-kodierter
SHA3-512-Digest aus dem Zeitstempel, einem Salt pro Aufruf, einem monotonen Zähler und einem
prozessbezogenen Fingerprint. Es gibt **keine** literale Teilzeichenkette für Zeit oder Zähler,
die sich wieder herausparsen ließe — die IDs sind vollständig unsortiert.

## Wann Sie cuid verwenden sollten {#when-to-use-cuid}

- **Verteilte Primärschlüssel** — auf dem Client generieren und an den
  Server senden, ohne Koordinations-Roundtrip.
- **Öffentlich sichtbare IDs** — kurz genug für URLs und opak genug,
  um keine Informationen über Reihenfolge oder Skalierung preiszugeben.
- **Opake, koordinationsfreie Identifikatoren** — überall ohne zentralen
  Allokator generierbar, ohne Zeilenanzahl oder Einfügereihenfolge
  offenzulegen.

## Wann Sie cuid NICHT verwenden sollten {#when-not-to-use-cuid}

- **Kryptografische Zufälligkeit** — cuid ist kollisionsresistent, aber
  nicht kryptografisch zufällig. Verwenden Sie für Session-Tokens oder API-Schlüssel
  `crypto.randomBytes`.
- **Lexikalisch nach Zeit sortierbare Schlüssel** — die Ausgabe ist ein gesalzener Hash
  und kein sortierbares Zeitpräfix. Eine Sortierung nach cuid ergibt **keine**
  chronologische Reihenfolge. Verwenden Sie dafür ein Snowflake- oder ULID-Schema.
- **Numerische IDs** — cuid ist ein String. Wenn Sie ganzzahlige
  Primärschlüssel benötigen, verwenden Sie ein Snowflake-ähnliches Schema.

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

Der Client generiert einen Schlüssel und wiederholt die Anfrage bei einem Netzwerkfehler mit
demselben Schlüssel — der Server dedupliziert.

### Datenbank-Standardwert {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

Die meisten Repositories verwenden cuid als Standardwert für ID-Spalten; Sie müssen sie
für Inserts fast nie manuell generieren.

## Performance {#performance}

| Szenario | Durchsatz |
| -------- | --------- |
| Einzel-Thread auf moderner CPU | ca. 3 Mio. IDs/Sek. |
| Innerhalb einer Hot-Loop (ohne I/O) | ca. 5 Mio.+ IDs/Sek. |
| Prozessübergreifend (prozessbezogene Zähler werden zurückgesetzt) | linear, ohne Contention |

Der Generator ist aus Sicht des Aufrufers zustandslos — keine
Lock-Contention zwischen Aufrufen.

## Einsatz im Stack {#where-its-used-in-the-stack}

- **`titan-database`** — Standard für Primärschlüssel in Repositories.
- **Omnitron** — interne Request-IDs, Prozess-IDs, Run-IDs.
- **`titan-pm`** — Worker-Pool-IDs.
- **`titan-events`** — Nachrichten-IDs.

## Siehe auch {#see-also}

- [common](./common.md) — verwandtes Hilfsmodul (Prädikate, Promises, …)
- [titan-database](../titan/modules/database.mdx) — primärer Anwendungsfall für cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  kryptografische Alternative, wenn Kollisionsresistenz allein nicht ausreicht
