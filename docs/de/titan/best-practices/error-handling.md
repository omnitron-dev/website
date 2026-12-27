---
sidebar_position: 2
id: "de/titan/best-practices/error-handling"
slug: "/de/docs/titan/best-practices/error-handling"
title: "Fehlerbehandlung"
description: "Den richtigen Fehler an der richtigen Stelle für den richtigen Aufrufer werfen."
locale: "de"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "66ddaf849fd68c89"
---

# Fehlerbehandlung {#error-handling}

Drei Regeln und mehrere Muster.

## Regel 1 – Typisierte Fehler an der Schnittstelle werfen {#rule-1--throw-typed-errors-at-the-boundary}

Jede `@Public`-Methode sollte bei für den Client sichtbaren Fehlern einen `TitanError` (über den `Errors`-Namespace oder dessen Unterklassen) werfen. Ein nativer `Error` wird zu einem `INTERNAL_ERROR` (Status 500) – Ihr Client sieht dann nur einen undurchsichtigen Serverfehler.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Das Framework erhält Code, Status und Details über das Netzwerk hinweg. Clients können mittels `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` prüfen und gezielt auf den typisierten Fehler reagieren.

## Regel 2 – Fangen Sie nichts ab, was Sie nicht behandeln können {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Der Aufrufer erhält nun aus zwei verschiedenen Gründen `null` (keine Daten oder ein Fehler). Der vorgelagerte Fehler wird unsichtbar.

Besser:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Oder, falls Sie einen Fallback benötigen:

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

Fangen Sie ab, was Sie behandeln können. Werfen Sie alles andere erneut.

## Regel 3 – Fehlerarten sollten explizit sein {#rule-3--failure-modes-should-be-explicit}

Eine Methode, die auf verschiedene Arten fehlschlagen kann, sollte diese über unterschiedliche `ErrorCode`-Werte signalisieren. Aufrufer verzweigen anhand des Codes, nicht durch das Parsen der Fehlermeldung.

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

Der Client prüft den Fehlercode (oder verwendet `isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`), um die Fälle zu unterscheiden.

## Muster {#patterns}

### Fehler von Drittanbietern kapseln {#wrap-third-party-errors}

Externe Bibliotheken werfen ihre eigenen Fehlerklassen. Kapseln Sie diese an der Schnittstelle, damit der Rest Ihres Codes (und Ihre Clients) Titan-Fehler sehen:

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

### Das Feld cause verwenden {#use-the-cause-field}

Moderne JavaScript-Fehler unterstützen `cause`. `Errors.internal` nimmt den ursprünglichen Fehler als zweites Argument entgegen, sodass Sie Fehler verketten können, ohne die zugrunde liegende Ursache zu verlieren:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Validierungsfehler von fachlichen Fehlern unterscheiden {#differentiate-validation-from-business-errors}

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

Beide wirken wie „Benutzerfehler“, bedeuten aber Unterschiedliches.

### Domänenfehler zentralisieren {#centralise-domain-errors}

Fehlerdefinitionen pro Modul reduzieren Wiederholungen:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Von überall aus werfen:

```typescript
throw usersErrors.notFound(id);
```

## Fehler protokollieren {#logging-errors}

Protokollieren Sie Fehler an der Grenze, an der Sie entscheiden, wie mit ihnen umzugehen ist – nicht auf jeder Ebene des Aufrufstacks.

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

Protokollieren Sie jeden Fehler nur einmal. Mehrere Protokollzeilen pro Fehler erschweren die Analyse.

## Anti-Patterns (zusammengefasst) {#anti-patterns-consolidated}

- **Generischer `Error`.** Kein Code, kein Status, keine Struktur – wird zu einem 500. Verwenden Sie immer den `Errors`-Namespace.
- **Abfangen und Verschlucken.** Verbirgt den Fehler und führt zu stillen Bugs durch falsche Daten. Werfen Sie erneut, was Sie nicht behandeln können.
- **Abfangen, Protokollieren und erneut Werfen.** Verdoppelt die Log-Ausgabe ohne Mehrwert. Protokollieren Sie auf der äußersten Ebene, werfen Sie innen.
- **Polymorphe Rückgabewerte.** `Promise<User | Error>` zwingt Aufrufer zur Typprüfung des Ergebnisses. Werfen Sie den Fehler und überlassen Sie dem Framework die Fehlersignalisierung.
