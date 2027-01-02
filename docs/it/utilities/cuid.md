---
sidebar_position: 3
id: "it/utilities/cuid"
slug: "/it/docs/utilities/cuid"
title: "Generatore di ID cuid"
description: "ID univoci resistenti alle collisioni e sicuri per URL per sistemi distribuiti."
locale: "it"
canonicalId: "utilities/cuid"
canonicalSha256: "5d5ac6c80178e777"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

Generatore rapido di identificatori univoci resistenti alle collisioni. Sicuri per
URL, opachi e non ordinati, adatti a sistemi distribuiti in cui è richiesta
la generazione di ID senza coordinamento.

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
- `isCuid(id)` — verifica economica di validità (primo carattere `a-z`, resto `[a-z0-9]`, lunghezza 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — restituisce una closure
  che genera ID con lunghezza, fingerprint o seed del contatore personalizzati. Mantieni `length`
  nell'intervallo `2..32` se gli ID generati verranno validati con `isCuid()` (valori
  superiori a `32` superano la lunghezza massima di `isCuid()`).

## Proprietà {#properties}

| Proprietà | Valore |
| --------- | ------ |
| Lunghezza | 16 caratteri (predefinita; configurabile tramite `createOptimizedCuid`) |
| Alfabeto | `[a-z0-9]` (sicuro per URL, case-insensitive) |
| Seed temporale | Sì — `Date.now()` + un contatore per processo alimentano l'hash, ma l'output è un digest SHA3-512, **non** un prefisso temporale letterale |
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

Il primo carattere è una lettera `a–z` casuale; il resto è un digest SHA3-512
in base36 di timestamp, salt per chiamata, contatore monotono e fingerprint per
processo. Non è presente **alcuna** sottostringa letterale di tempo o contatore
da poter estrarre tramite parsing — gli ID sono completamente non ordinati.

## Quando usare cuid {#when-to-use-cuid}

- **Chiavi primarie distribuite** — genera sul client e invia al
  server, senza round-trip di coordinamento.
- **ID esposti pubblicamente** — abbastanza corti per gli URL e abbastanza opachi
  da non rivelare informazioni sull'ordine o sulla scala.
- **Identificatori opachi senza coordinamento** — genera ovunque
  senza un allocatore centrale e senza esporre il numero di righe o
  l'ordine di inserimento.

## Quando NON usare cuid {#when-not-to-use-cuid}

- **Casualità crittografica** — cuid è resistente alle collisioni ma
  non crittograficamente casuale. Per token di sessione o chiavi API
  usa `crypto.randomBytes`.
- **Chiavi ordinabili lessicalmente per tempo** — l'output è un hash con salt,
  non un prefisso temporale ordinabile. L'ordinamento per cuid **non** restituisce
  l'ordine cronologico. Usa uno schema snowflake o ULID se hai questa esigenza.
- **ID numerici** — cuid è una stringa. Se hai bisogno di chiavi
  primarie intere, usa uno schema di tipo snowflake.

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

Il client genera una chiave e ritenta in caso di errore di rete usando la
stessa chiave — il server effettua la deduplicazione.

### Valore predefinito nel database {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database` non dipende da `@omnitron-dev/cuid` — il suo
helper integrato per gli ID del database è `UUID_V7_DEFAULT` (`uuid_v7()`) di PostgreSQL
abbinato a `generateUuidV7()` da `@omnitron-dev/titan/utils`. Genera esplicitamente
i valori `cuid()` nel codice applicativo quando desideri identificatori stringa
corti e sicuri per URL.

## Prestazioni {#performance}

| Scenario | Throughput |
| -------- | ---------- |
| CPU moderna single-thread | ~3M ID/sec |
| In hot loop (senza I/O) | ~5M+ ID/sec |
| Cross-process (reset del contatore per processo) | lineare, nessuna contesa |

Il generatore è stateless dal punto di vista del chiamante — nessuna
contesa di lock tra le chiamate.

## Dove viene usato nello stack {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — identificatori di correlazione e di richiesta
  lato client (il consumer interno del pacchetto nella `v0.4.49`).
- **Codice applicativo** — ID sicuri per URL e facilmente condivisibili (più corti di un
  UUID da 36 caratteri). I pacchetti Titan/Omnitron lato server usano `generateUuidV7()` da
  `@omnitron-dev/titan/utils` oppure UUID di `node:crypto` per le righe salvate e
  gli ID interni, anziché dipendere da `@omnitron-dev/cuid`.

## Vedi anche {#see-also}

- [common](./common.md) — utility gemella (predicati, promise, …)
- [titan-database](../titan/modules/database.mdx) — chiavi primarie del database (usa `UUID_V7_DEFAULT` / `generateUuidV7()`)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  alternativa crittografica quando la resistenza alle collisioni non è sufficiente
