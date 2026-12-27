---
sidebar_position: 2
id: "it/titan/best-practices/error-handling"
slug: "/it/docs/titan/best-practices/error-handling"
title: "Gestione degli errori"
description: "Lanciare l'errore giusto, nel punto giusto, per il chiamante giusto."
locale: "it"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Gestione degli errori {#error-handling}

Tre regole e diversi pattern.

## Regola 1 — Lanciare errori tipizzati al confine {#rule-1--throw-typed-errors-at-the-boundary}

Ogni metodo `@Public` dovrebbe lanciare un `TitanError` (tramite il namespace
`Errors` o le sue sottoclassi) per gli errori visibili al client. Un `Error`
nativo diventa un `INTERNAL_ERROR` (stato 500) — il client riceve un errore
del server opaco.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Il framework preserva codice, stato e dettagli attraverso la rete. I client
possono verificare `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
e agire sull'errore tipizzato.

## Regola 2 — Non intercettare ciò che non puoi gestire {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Ora il chiamante riceve `null` per due motivi diversi (nessun dato, oppure
un errore). Il guasto a monte diventa invisibile.

Meglio:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Oppure, se hai bisogno di un fallback:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

try {
  return await this.upstream.fetch();
} catch (e) {
  if (isOperationalError(e)) {
    this.logger.warn({ err: e }, 'upstream unavailable, using cache');
    return await this.cache.get();
  }
  throw e;
}
```

Intercetta ciò che puoi gestire. Rilancia ciò che non puoi gestire.

## Regola 3 — Le modalità di errore devono essere esplicite {#rule-3--failure-modes-should-be-explicit}

Un metodo che può fallire in modi diversi dovrebbe segnalarli con valori di
`ErrorCode` distinti. I chiamanti diramano sul codice, non facendo il parsing
del messaggio.

```typescript
import { Errors, DomainError, defineDomainCodes } from '@omnitron-dev/titan/errors';

const BillingCodes = defineDomainCodes('BILLING', {
  INSUFFICIENT_FUNDS: { status: 409, message: 'Insufficient funds' },
  ACCOUNT_FROZEN:     { status: 403, message: 'Account frozen'    },
});

class BillingAccounts {
  constructor(private readonly repo: AccountRepository) {}

  @Public()
  async transfer(from: string, to: string, amount: number) {
    const fromAcct = await this.repo.find(from);
    if (!fromAcct) throw Errors.notFound('account', from);

    const toAcct = await this.repo.find(to);
    if (!toAcct) throw Errors.notFound('account', to);

    if (fromAcct.balance < amount) {
      throw new DomainError({
        domainCode: BillingCodes.INSUFFICIENT_FUNDS,
        httpStatus: 409,
        message:    'Insufficient funds',
        details:    { available: fromAcct.balance, required: amount },
      });
    }

    if (fromAcct.frozen) {
      throw new DomainError({
        domainCode: BillingCodes.ACCOUNT_FROZEN,
        httpStatus: 403,
        message:    'Account frozen',
        details:    { accountId: from },
      });
    }

    return this.repo.transfer(from, to, amount);
  }
}
```

Il client controlla il codice di errore (oppure usa
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`) per
discriminare.

## Pattern {#patterns}

### Incapsulare gli errori di terze parti {#wrap-third-party-errors}

Le librerie esterne lanciano le proprie classi di errore. Incapsulale al
confine affinché il resto del tuo codice (e i tuoi client) vedano errori
Titan:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

async findById(id: string) {
  try {
    return await this.db.users.findOne({ id });
  } catch (e) {
    if (e instanceof MongoNetworkError) {
      throw Errors.unavailable('database', String(e));
    }
    throw e;          // unknown — let the framework wrap as INTERNAL_ERROR
  }
}
```

### Usare il campo cause {#use-the-cause-field}

Gli errori JavaScript moderni supportano `cause`. `Errors.internal` accetta
l'errore originale come secondo argomento, così puoi concatenare i fallimenti
senza perdere la causa sottostante:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Distinguere gli errori di validazione dagli errori di business {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed (422).
@Validate({ input: InputSchema })    // throws via the framework

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Entrambi sembrano "errori dell'utente" ma significano cose diverse.

### Centralizzare gli errori di dominio {#centralise-domain-errors}

Le definizioni di errore per modulo riducono la ripetizione:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Lancia da qualsiasi punto:

```typescript
throw usersErrors.notFound(id);
```

## Logging degli errori {#logging-errors}

Registra gli errori nei log al confine in cui decidi cosa farne —
non a ogni livello dello stack di chiamate.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}

// Middleware / interceptor — logs the error and lets it propagate
// to the client.
class ErrorLoggingInterceptor {
  async handle(ctx, next) {
    try {
      return await next();
    } catch (e) {
      this.logger.error({
        service: ctx.service,
        method:  ctx.method,
        err:     e,
      }, 'rpc.error');
      throw e;
    }
  }
}
```

Esegui il log una volta per errore. Più righe di log per lo stesso errore
offuscano l'indagine.

## Anti-pattern (riepilogo) {#anti-patterns-consolidated}

- **`Error` generico.** Nessun codice, nessuno stato, nessuna struttura —
  diventa un 500. Usa sempre il namespace `Errors`.
- **Catch-and-swallow (intercetta e ignora).** Nasconde il fallimento e
  produce bug silenziosi con dati errati. Rilancia ciò che non puoi gestire.
- **Catch-and-log-and-rethrow.** Raddoppia l'output nei log e non aggiunge
  valore. Esegui il log al livello più esterno, lancia all'interno.
- **Ritorni polimorfici.** `Promise<User | Error>` costringe i chiamanti
  a controllare il tipo del risultato. Lancia l'errore; lascia che sia il
  framework a segnalare il fallimento.
