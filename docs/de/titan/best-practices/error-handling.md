---
sidebar_position: 2
id: "de/titan/best-practices/error-handling"
slug: "/de/docs/titan/best-practices/error-handling"
title: "Fehlerbehandlung"
description: "Den richtigen Fehler an der richtigen Stelle für den richtigen Aufrufer auslösen."
locale: "de"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# Fehlerbehandlung {#error-handling}

Drei Regeln und mehrere Muster.

## Regel 1 — Typisierte Fehler an der Grenze auslösen {#rule-1--throw-typed-errors-at-the-boundary}

Jede `@Public`-Methode sollte bei für Clients sichtbaren Fehlern einen `TitanError`
(über den `Errors`-Namespace oder dessen Unterklassen) auslösen. Über HTTP wird ein nativer
`Error` zu einem undurchsichtigen `500 INTERNAL_ERROR`; über binäre Transporte
(WebSocket, TCP, Unix) wird seine rohe Fehlermeldung über msgpack ext `126` übertragen.
Das Auslösen von `TitanError` bietet Clients einen konsistenten, klar definierten Vertrag über
jeden Transport hinweg.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Das Framework behält Code, Status und Details über das Netzwerk hinweg bei.
Clients können `instanceof TitanError && e.code === ErrorCode.NOT_FOUND` prüfen
und gezielt auf den typisierten Fehler reagieren.

## Regel 2 — Fangen Sie nicht ab, was Sie nicht behandeln können {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Der Aufrufer erhält nun aus zwei verschiedenen Gründen `null` (keine Daten oder
ein Fehler). Der vorgelagerte Fehler wird unsichtbar.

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

Fangen Sie ab, was Sie behandeln können. Werfen Sie erneut, was Sie nicht behandeln können.

## Regel 3 — Fehlerzustände sollten explizit sein {#rule-3--failure-modes-should-be-explicit}

Eine Methode, die auf unterschiedliche Weisen fehlschlagen kann, sollte dies mit
unterschiedlichen `ErrorCode`-Werten signalisieren. Aufrufer verzweigen anhand des Codes und nicht
durch Parsen der Fehlermeldung.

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

Der Client prüft den Fehlercode (oder verwendet
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`), um
zu unterscheiden.

## Muster {#patterns}

### Drittanbieterfehler einbetten {#wrap-third-party-errors}

Externe Bibliotheken werfen ihre eigenen Fehlerklassen. Kapseln Sie diese an der
Grenze, sodass der restliche Code (und Ihre Clients) Titan-Fehler
sehen:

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

### Das Feld `cause` verwenden {#use-the-cause-field}

Moderne JavaScript-Fehler unterstützen `cause`. `Errors.internal` akzeptiert den
ursprünglichen Fehler als zweites Argument, sodass Sie Fehler verketten können,
ohne die zugrunde liegende Ursache zu verlieren:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Validierungs- von Geschäftslogikfehlern unterscheiden {#differentiate-validation-from-business-errors}

```typescript
// Schema validation — input is malformed:
// - Automatic Netron RPC `@Contract` (placed above `@Service`) throws `400 INVALID_ARGUMENT`
// - `@Validate({ input: InputSchema })` wrapped with `ValidationMiddleware` throws `422 ValidationError`

// Business validation — input is well-formed but invalid in context (409).
if (input.endDate < input.startDate) {
  throw Errors.conflict('end before start', {
    startDate: input.startDate,
    endDate:   input.endDate,
  });
}
```

Beide wirken wie ein „Benutzerfehler“, bedeuten aber unterschiedliche Dinge.

### Domänenfehler zentralisieren {#centralise-domain-errors}

Modulspezifische Fehlerdefinitionen reduzieren Redundanz:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Von überall auslösen:

```typescript
throw usersErrors.notFound(id);
```

## Fehler protokollieren {#logging-errors}

Protokollieren Sie Fehler an der Grenze, an der Sie entscheiden, wie mit ihnen verfahren wird —
nicht auf jeder Ebene des Aufrufstapels.

```typescript
// Service — does not log; throws.
@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

```typescript
// Netron HTTP middleware — logs the error and lets it propagate
// to the client.
import type { MiddlewareFunction } from '@omnitron-dev/titan/netron/transport/http';

const errorLoggingMiddleware: MiddlewareFunction = async (ctx, next) => {
  try {
    return await next();
  } catch (e) {
    logger.error({
      service: ctx.serviceName,
      method:  ctx.methodName,
      err:     e,
    }, 'rpc.error');
    throw e;
  }
};
pipeline.use(errorLoggingMiddleware);
```

Protokollieren Sie jeden Fehler nur einmal. Mehrere Protokollzeilen pro Fehler erschweren die
Fehlersuche.

## Anti-Patterns (zusammengefasst) {#anti-patterns-consolidated}

- **Generischer `Error`.** Kein Code, kein Status, keine Struktur — wird zu
  einem 500-Fehler. Verwenden Sie immer den `Errors`-Namespace.
- **Catch-and-swallow.** Verbirgt den Fehler und führt zu stillen
  Fehldaten-Bugs. Werfen Sie erneut, was Sie nicht behandeln können.
- **Catch-and-log-and-rethrow.** Verdoppelt die Log-Ausgabe ohne
  Mehrwert. Protokollieren Sie auf der äußersten Ebene, werfen Sie innen.
- **Polymorphe Rückgabewerte.** `Promise<User | Error>` zwingt Aufrufer zur
  Typprüfung des Ergebnisses. Werfen Sie den Fehler und lassen Sie das Framework
  den Fehlschlag signalisieren.
