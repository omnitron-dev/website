---
sidebar_position: 3
id: "it/utilities/cuid"
slug: "/it/docs/utilities/cuid"
title: "Identificatori cuid"
description: "ID univoci URL-safe e resistenti alle collisioni per sistemi distribuiti."
locale: "it"
canonicalId: "utilities/cuid"
canonicalSha256: "00246b8f431e4548"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generatore di identificatori univoci rapido e resistente alle collisioni.
URL-safe, opaco e non ordinato, adatto a sistemi distribuiti in cui è
richiesta la generazione di ID senza coordinamento.

Verificato rispetto a `packages/cuid/src/`.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — genera un ID (16 caratteri per impostazione predefinita).
- `isCuid(id)` — controllo di validità economico (primo carattere `a-z`, resto `[a-z0-9]`, lunghezza 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — restituisce una closure
  che genera ID con lunghezza, fingerprint o seed del contatore personalizzati. Mantieni `length`
  nell'intervallo `2..32` se gli ID generati verranno validati con `isCuid()` (valori
  superiori a `32` superano la lunghezza massima di `isCuid()`).

## Proprietà {#properties}

| Proprietà | Valore |
| --------- | ------ |
| Lunghezza | 16 caratteri (predefinita; configurabile tramite `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (URL-safe, case-insensitive) |
| Basato sul tempo | Sì — `Date.now()` + un contatore per processo alimentano l'hash, ma l'output è un digest SHA3-512, **non** un prefisso temporale letterale |
| Resistente alle collisioni | Hash di tempo + salt per chiamata + contatore monotonico + fingerprint per processo |
| Prevedibile | No — output hash con salt |
| Velocità | ~3M ID/sec su CPU moderne |

## Formato {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Il primo carattere è una lettera casuale `a–z`; il resto è un digest
SHA3-512 in base36 del timestamp, di un salt per chiamata, di un contatore monotonico e di una
fingerprint per processo. Non è presente **alcuna** sottostringa letterale di tempo o contatore
estraibile — gli ID non sono affatto ordinati.

## Quando usare cuid {#when-to-use-cuid}

- **Chiavi primarie distribuite** — genera sul client, invia al
  server, nessun round-trip di coordinamento.
- **ID esposti pubblicamente** — sufficientemente brevi per gli URL, abbastanza opachi
  da non rivelare informazioni sull'ordinamento o sulla scala.
- **Identificatori opachi e privi di coordinamento** — genera ovunque
  senza un allocatore centrale e senza esporre il conteggio delle righe o
  l'ordine di inserimento.

## Quando NON usare cuid {#when-not-to-use-cuid}

- **Casualità crittografica** — cuid è resistente alle collisioni ma
  non crittograficamente casuale. Per token di sessione o chiavi API
  usa `crypto.randomBytes`.
- **Chiavi ordinabili lessicalmente per tempo** — l'output è un hash con salt,
  non un prefisso temporale ordinabile. Ordinare per cuid **non** produce
  un ordine cronologico. Se ne hai bisogno, usa uno schema snowflake/ULID.
- **ID numerici** — cuid è una stringa. Se hai bisogno di chiavi primarie
  intere, usa uno schema in stile snowflake.

## Esempi {#examples}

### Generare ID per entità {#generate-ids-for-entities}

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

### ID delle richieste {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### Chiavi di idempotenza {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

Il client genera una chiave e, in caso di errore di rete, riprova usando la
stessa chiave — il server esegue la deduplicazione.

### Valore predefinito nel database {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

La maggior parte dei repository imposta cuid come valore predefinito per le colonne ID; non è quasi mai
necessario generarli manualmente per gli inserimenti.

## Prestazioni {#performance}

| Scenario | Throughput |
| -------- | ---------- |
| CPU moderna single-thread | ~3M ID/sec |
| All'interno di un hot loop (senza I/O) | ~5M+ ID/sec |
| Cross-processo (reset del contatore per processo) | lineare, nessuna contesa |

Il generatore è stateless dal punto di vista del chiamante — nessuna
contesa di lock tra le chiamate.

## Dove viene usato nello stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — identificatori di correlazione e di richiesta
  lato client (il consumer interno del pacchetto nella versione `v0.4.47`).
- **Codice applicativo** — ID URL-safe e condivisibili dagli utenti (più brevi di un UUID
  da 36 caratteri). I pacchetti server-side di Titan/Omnitron usano `generateUuidV7()` da
  `@omnitron-dev/titan/utils` oppure gli UUID di `node:crypto` per le righe salvate e gli
  ID interni, anziché dipendere da `@omnitron-dev/cuid`.

## Vedi anche {#see-also}

- [common](./common.md) — utilità sorella (predicati, promise, …)
- [titan-database](../titan/modules/database.mdx) — caso d'uso principale per cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa crittografica quando la sola resistenza alle collisioni non è sufficiente
