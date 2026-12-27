---
sidebar_position: 3
id: "it/utilities/cuid"
slug: "/it/docs/utilities/cuid"
title: "Identificatori cuid"
description: "ID univoci compatibili con gli URL e resistenti alle collisioni per sistemi distribuiti."
locale: "it"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generatore di identificatori univoci veloce e resistente alle collisioni.
Compatibile con gli URL, ordinabile in modo monotono, adatto ai sistemi
distribuiti che richiedono la generazione di ID senza coordinamento.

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

- `cuid()` — genera un ID (predefinito a 16 caratteri).
- `isCuid(id)` — controllo economico di validità (primo carattere `a-z`, resto `[a-z0-9]`, lunghezza 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — restituisce una closure
  che genera ID con lunghezza, fingerprint o seed del contatore personalizzati.

## Proprietà {#properties}

| Proprietà | Valore |
| --------- | ------ |
| Lunghezza | 16 caratteri (predefinita; configurabile tramite `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (compatibile con gli URL, case-insensitive) |
| Basato sul tempo | Sì — `Date.now()` + un contatore per processo alimentano l'hash, ma l'output è un digest SHA3-512, **non** un prefisso temporale letterale |
| Resistente alle collisioni | Hash di timestamp + salt per chiamata + contatore monotono + fingerprint per processo |
| Prevedibile | No — output di hash con salt |
| Velocità | ~3M ID/sec su CPU moderne |

## Formato {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

Il primo carattere è una lettera casuale `a–z`; la parte restante è un digest
SHA3-512 in base 36 del timestamp, di un salt per chiamata, di un contatore monotono
e di un fingerprint per processo. Non esiste **alcuna** sottostringa letterale di tempo o contatore
estraibile tramite parsing — l'ordinabilità è approssimativa, non lessicale.

## Quando usare cuid {#when-to-use-cuid}

- **Chiavi primarie distribuite** — genera sul client, invia al
  server, nessun round-trip di coordinamento.
- **ID esposti pubblicamente** — sufficientemente brevi per gli URL, abbastanza
  opachi da non rivelare informazioni sull'ordine o sulla scala.
- **Identificatori opachi senza coordinamento** — genera ovunque
  senza un allocatore centrale e senza esporre il conteggio delle righe
  o l'ordine di inserimento.

## Quando NON usare cuid {#when-not-to-use-cuid}

- **Casualità crittografica** — cuid è resistente alle collisioni ma
  non è crittograficamente casuale. Per token di sessione o chiavi API
  usa `crypto.randomBytes`.
- **Chiavi ordinabili lessicalmente nel tempo** — l'output è un hash con salt,
  non un prefisso temporale ordinabile. Ordinare per cuid **non** produce
  un ordine cronologico. Usa uno schema snowflake/ULID se hai bisogno di questa proprietà.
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

### ID di richiesta {#request-ids}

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

Il client genera una chiave e ritenta in caso di errore di rete utilizzando
la stessa chiave — il server esegue la deduplicazione.

### Valore predefinito del database {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

La maggior parte dei repository imposta come predefinito cuid per le colonne ID; non è quasi mai
necessario generarli manualmente per gli inserimenti.

## Prestazioni {#performance}

| Scenario | Throughput |
| -------- | ---------- |
| CPU moderna a singolo thread | ~3M ID/sec |
| In un hot loop (senza I/O) | ~5M+ ID/sec |
| Multi-processo (il contatore per processo si azzera) | lineare, nessuna contesa |

Il generatore è stateless dal punto di vista del chiamante — nessuna
contesa sui lock tra le chiamate.

## Dove viene utilizzato nello stack {#where-its-used-in-the-stack}

- **`titan-database`** — valore predefinito per le chiavi primarie dei repository.
- **Omnitron** — ID di richiesta interni, ID di processo, ID di esecuzione.
- **`titan-pm`** — ID dei worker pool.
- **`titan-events`** — ID dei messaggi.

## Vedi anche {#see-also}

- [common](./common.md) — utility gemella (predicati, promise, …)
- [titan-database](../titan/modules/database.mdx) — caso d'uso principale per cuid
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa crittografica quando la resistenza alle collisioni non è sufficiente
