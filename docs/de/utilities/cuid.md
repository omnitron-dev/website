---
sidebar_position: 3
id: "de/utilities/cuid"
slug: "/de/docs/utilities/cuid"
title: "cuid – Eindeutige IDs"
description: "Kollisionsresistente, URL-sichere und eindeutige IDs für verteilte Systeme."
locale: "de"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Schneller, kollisionsresistenter Generator für eindeutige Identifikatoren. URL-sicher,
monoton sortierbar und geeignet für verteilte Systeme, in denen eine
koordinationsfreie ID-Erzeugung erforderlich ist.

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

- `cuid()` — erzeugt eine ID (standardmäßig 16 Zeichen).
- `isCuid(id)` — schnelle Gültigkeitsprüfung (erstes Zeichen `a-z`, Rest `[a-z0-9]`, Länge 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — gibt eine Closure
  zurück, die IDs mit benutzerdefinierter Länge, benutzerdefiniertem Fingerprint oder benutzerdefiniertem Zähler-Seed erzeugt.

## Eigenschaften {#properties}

| Eigenschaft | Wert |
| -------- | ----- |
| Länge | 16 Zeichen (Standard; konfigurierbar über `createOptimizedCuid`) |
| Alphabet | `[a-z0-9]` (URL-sicher, Groß-/Kleinschreibung nicht beachtet) |
| Zeitbasiert (Time-Seeded) | Ja — `Date.now()` + ein prozessspezifischer Zähler speisen den Hash, die Ausgabe ist jedoch ein SHA3-512-Digest und **kein** wörtliches Zeitpräfix |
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

Das erste Zeichen ist ein zufälliger Buchstabe `a–z`; der Rest ist ein Base36-kodierter
SHA3-512-Digest aus dem Zeitstempel, einem Salt pro Aufruf, einem monotonen Zähler und einem
prozessspezifischen Fingerprint. Es gibt **keine** wörtliche Zeit- oder Zähler-Teilzeichenkette, die
Sie wieder herausparsen können — die Sortierbarkeit ist approximativ, nicht lexikalisch.

## Wann Sie cuid verwenden sollten {#when-to-use-cuid}

- **Verteilte Primärschlüssel** — auf dem Client erzeugen, an den
  Server senden, ohne Koordinations-Roundtrip.
- **Öffentlich sichtbare IDs** — kurz genug für URLs und opak genug,
  um keine Informationen über Reihenfolge oder Skalierung preiszugeben.
- **Opake, koordinationsfreie Identifikatoren** — überall erzeugbar,
  ohne zentrale Vergabestelle und ohne Zeilenanzahlen oder die
  Einfügereihenfolge offenzulegen.

## Wann Sie cuid NICHT verwenden sollten {#when-not-to-use-cuid}

- **Kryptografische Zufälligkeit** — cuid ist kollisionsresistent, aber
  nicht kryptografisch zufällig. Verwenden Sie für Session-Tokens oder API-Schlüssel
  `crypto.randomBytes`.
- **Lexikalisch nach Zeit sortierbare Schlüssel** — die Ausgabe ist ein gesalzener Hash
  und kein sortierbares Zeitpräfix. Eine Sortierung nach cuid ergibt **keine**
  chronologische Reihenfolge. Nutzen Sie ein Snowflake-/ULID-Schema, falls Sie das benötigen.
- **Numerische IDs** — cuid ist ein String. Wenn Sie ganzzahlige
  Primärschlüssel benötigen, verwenden Sie ein Snowflake-ähnliches Schema.

## Beispiele {#examples}

### IDs für Entitäten erzeugen {#generate-ids-for-entities}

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

Der Client erzeugt einen Schlüssel und wiederholt die Anfrage bei einem Netzwerkfehler mit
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

Die meisten Repositories verwenden cuid standardmäßig für ID-Spalten; Sie müssen
IDs bei Inserts fast nie manuell erzeugen.

## Performance {#performance}

| Szenario | Durchsatz |
| -------- | ---------- |
| Einzelner Thread auf moderner CPU | ~3 Mio. IDs/Sek. |
| Innerhalb einer Hot-Loop (ohne I/O) | ~5 Mio.+ IDs/Sek. |
| Prozessübergreifend (prozessspezifischer Zähler wird zurückgesetzt) | linear, keine Contention |

Aus Sicht des Aufrufers ist der Generator zustandslos — keine
Lock-Contention zwischen Aufrufen.

## Einsatz im Stack {#where-its-used-in-the-stack}

- **`titan-database`** — Standard für Repository-Primärschlüssel.
- **Omnitron** — interne Request-IDs, Prozess-IDs und Run-IDs.
- **`titan-pm`** — Worker-Pool-IDs.
- **`titan-events`** — Nachrichten-IDs.

## Siehe auch {#see-also}

- [common](./common.md) — verwandtes Utility (Prädikate, Promises, …)
- [titan-database](../titan/modules/database.mdx) — primärer Anwendungsfall für cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  kryptografische Alternative, wenn Kollisionsresistenz nicht ausreicht
