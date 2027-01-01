---
sidebar_position: 2
id: "pl/titan/best-practices/error-handling"
slug: "/pl/docs/titan/best-practices/error-handling"
title: "Obsługa błędów"
description: "Rzucanie właściwego błędu, we właściwym miejscu i dla właściwego wywołującego."
locale: "pl"
canonicalId: "titan/best-practices/error-handling"
canonicalSha256: "14bbfe9226cecb5a"
---

# Obsługa błędów {#error-handling}

Trzy zasady i kilka wzorców.

## Zasada 1 — Rzucaj typowane błędy na granicy warstwy {#rule-1--throw-typed-errors-at-the-boundary}

Każda metoda oznaczona `@Public` powinna rzucać `TitanError` (za pomocą przestrzeni
nazw `Errors` lub jej podklas) w przypadku błędów widocznych dla klienta. Przez HTTP natywny
`Error` staje się nieprzejrzystym `500 INTERNAL_ERROR`; w transportach binarnych
(WebSocket, TCP, Unix) jego surowy komunikat jest przesyłany przez sieć jako msgpack ext `126`.
Rzucanie `TitanError` zapewnia klientom spójny, zamierzony kontrakt w każdym
transporcie.

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

// Wrong
throw new Error('user not found');

// Right
throw Errors.notFound('user', id);
```

Framework zachowuje kod, status oraz szczegóły podczas przesyłania przez
sieć. Klienci mogą sprawdzić `instanceof TitanError && e.code === ErrorCode.NOT_FOUND`
i zareagować na typowany błąd.

## Zasada 2 — Nie przechwytuj tego, czego nie potrafisz obsłużyć {#rule-2--dont-catch-what-you-cant-handle}

```typescript
// Wrong — catches and silences.
try {
  return await this.upstream.fetch();
} catch (e) {
  this.logger.error({ err: e }, 'upstream failed');
  return null;
}
```

Wywołujący otrzymuje teraz `null` z dwóch różnych powodów (brak danych lub
awaria). Błąd warstwy nadrzędnej staje się niewidoczny.

Lepiej:

```typescript
return await this.upstream.fetch();   // let the error propagate
```

Lub, jeśli potrzebujesz wartości awaryjnej:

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

Przechwytuj to, co potrafisz obsłużyć. Rzucaj dalej to, czego nie potrafisz.

## Zasada 3 — Scenariusze błędów powinny być jawne {#rule-3--failure-modes-should-be-explicit}

Metoda, która może zawieść na różne sposoby, powinna sygnalizować je za pomocą
różnych wartości `ErrorCode`. Wywołujący rozgałęziają logikę na podstawie kodu, a nie
parsowania komunikatu.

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

Klient sprawdza kod błędu (lub używa
`isDomainCode(e, BillingCodes, 'INSUFFICIENT_FUNDS')`), aby
rozróżnić przyczynę.

## Wzorce {#patterns}

### Opakowywanie błędów zewnętrznych bibliotek {#wrap-third-party-errors}

Zewnętrzne biblioteki rzucają własne klasy błędów. Opakowuj je na
granicy warstwy, aby reszta Twojego kodu (oraz klienci) widziała błędy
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

### Korzystanie z pola cause {#use-the-cause-field}

Nowoczesne błędy w JavaScript obsługują pole `cause`. `Errors.internal` przyjmuje
oryginalny błąd jako drugi argument, dzięki czemu możesz tworzyć łańcuchy błędów
bez utraty pierwotnej przyczyny:

```typescript
try {
  await this.upstream.fetch();
} catch (e) {
  throw Errors.internal('upstream down', e as Error);
}
```

### Odróżnianie błędów walidacji od błędów biznesowych {#differentiate-validation-from-business-errors}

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

Oba wyglądają jak „błąd użytkownika”, ale oznaczają coś innego.

### Centralizacja błędów domenowych {#centralise-domain-errors}

Definicje błędów przypisane do modułów ograniczają powtarzalność:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)     => Errors.notFound('user', id),
  emailTaken: (email: string)  => Errors.alreadyExists('user', email),
  inactive:   (id: string)     => Errors.conflict('user not active', { id }),
};
```

Rzucaj z dowolnego miejsca:

```typescript
throw usersErrors.notFound(id);
```

## Logowanie błędów {#logging-errors}

Loguj błędy na granicy, w której decydujesz, co z nimi zrobić —
a nie na każdym poziomie stosu wywołań.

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

Loguj błąd tylko raz. Wielokrotne wpisy w logach dla jednego błędu zaciemniają
analizę problemu.

## Antywzorce (podsumowanie) {#anti-patterns-consolidated}

- **Ogólny `Error`.** Brak kodu, brak statusu, brak struktury — zamienia się
  w 500. Zawsze używaj przestrzeni nazw `Errors`.
- **Przechwyć i przemilcz (catch-and-swallow).** Ukrywa awarię i powoduje ciche
  błędy nieprawidłowych danych. Rzucaj dalej to, czego nie potrafisz obsłużyć.
- **Przechwyć, zaloguj i rzuć dalej.** Podwaja liczbę wpisów w logach i nie wnosi
  żadnej wartości. Loguj na najbardziej zewnętrznym poziomie, rzucaj wewnątrz.
- **Polimorficzne wartości zwracane.** `Promise<User | Error>` zmusza wywołujących
  do sprawdzania typu wyniku. Rzucaj błąd i pozwól frameworkowi
  zasygnalizować niepowodzenie.
