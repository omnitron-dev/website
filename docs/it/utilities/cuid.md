---
sidebar_position: 3
id: "it/utilities/cuid"
slug: "/it/docs/utilities/cuid"
title: "ID univoci cuid"
description: "ID univoci URL-safe resistenti alle collisioni per sistemi distribuiti."
locale: "it"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generatore rapido di identificatori univoci resistente alle collisioni. Sicuro per gli URL,
opaco e non ordinato, adatto ai sistemi distribuiti in cui
è richiesta la generazione di ID senza coordinamento.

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
- `isCuid(id)` — verifica rapida di validità (primo carattere `a-z`, resto `[a-z0-9]`, lunghezza 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — restituisce una closure
  che genera ID con lunghezza, fingerprint o seed del contatore personalizzati.

## Proprietà {#properties}

| Proprietà | Valore |
| --------- | ------ |
| Lunghezza | 16 caratteri (predefinita; configurabile tramite `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (URL-safe, case-insensitive) |
| Basato sul tempo | Sì — `Date.now()` + un contatore per processo alimentano l'hash, ma l'output è un digest SHA3-512, **non** un prefisso temporale letterale |
| Resistente alle collisioni | Hash di timestamp + salt per chiamata + contatore monotonico + fingerprint per processo |
| Prevedibile | No — output di un hash con salt |
| Velocità | ~3 milioni di ID/sec su CPU moderne |

## Formato {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Il primo carattere è una lettera casuale `a–z`; la parte restante è un digest
SHA3-512 in base36 composto da timestamp, un salt per chiamata, un contatore monotonico e un
fingerprint per processo. Non è presente **alcuna** sottostringa letterale di tempo o contatore
da poter estrarre tramite parsing: gli ID sono completamente non ordinati.

## Quando usare cuid {#when-to-use-cuid}

- **Chiavi primarie distribuite** — genera sul client, invia al
  server, nessun round-trip di coordinamento.
- **ID esposti pubblicamente** — sufficientemente brevi per gli URL, abbastanza opachi
  da non rivelare informazioni su ordinamento o scala.
- **Identificatori opachi senza coordinamento** — genera ovunque
  senza un allocatore centrale e senza esporre il numero di righe o
  l'ordine di inserimento.

## Quando NON usare cuid {#when-not-to-use-cuid}

- **Casualità crittografica** — cuid è resistente alle collisioni, ma
  non è crittograficamente casuale. Per token di sessione o chiavi API
  usa `crypto.randomBytes`.
- **Chiavi ordinabili lessicalmente nel tempo** — l'output è un hash con salt,
  non un prefisso temporale ordinabile. Ordinare per cuid **non** produce
  un ordine cronologico. Se hai bisogno di questa caratteristica, usa uno schema snowflake/ULID.
- **ID numerici** — cuid è una stringa. Se ti servono chiavi primarie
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

Il client genera una chiave e riprova in caso di errore di rete utilizzando la
stessa chiave; il server esegue la deduplicazione.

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
| In un hot loop (senza I/O) | ~5M+ ID/sec |
| Tra processi diversi (reset del contatore per processo) | lineare, nessuna contesa |

Dal punto di vista del chiamante il generatore è stateless — nessuna
contesa di lock tra le chiamate.

## Dove viene utilizzato nello stack {#where-its-used-in-the-stack}

- **`titan-database`** — valore predefinito per le chiavi primarie dei repository.
- **Omnitron** — ID interni delle richieste, ID dei processi, ID delle esecuzioni.
- **`titan-pm`** — ID dei pool di worker.
- **`titan-events`** — ID dei messaggi.

## Vedi anche {#see-also}

- [common](./common.md) — utility correlata (predicati, promise, …)
- [titan-database](../titan/modules/database.mdx) — caso d'uso principale per cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa crittografica quando la resistenza alle collisioni non è sufficiente
