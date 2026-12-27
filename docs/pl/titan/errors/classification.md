---
sidebar_position: 4
id: "pl/titan/errors/classification"
slug: "/pl/docs/titan/errors/classification"
title: "Klasyfikacja błędów"
description: "Kategoryzacja błędów na potrzeby telemetrii, ponowień i reguł alertowania."
locale: "pl"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Klasyfikacja błędów {#error-classification}

Różne rodzaje awarii wymagają różnych reakcji. Błąd 404 to nie 500.
Przekroczenie limitu czasu to nie błąd uwierzytelniania. Titan udostępnia
funkcje pomocnicze klasyfikatora w dwóch miejscach.

## Klasyfikacja oparta na `ErrorCode` {#errorcode-driven-classification}

Najszybsza klasyfikacja wykorzystuje sam kod błędu. Dla znanego `ErrorCode`:

```typescript
import {
  ErrorCode,
  ErrorCategory,
  getErrorCategory,
  isClientError,
  isServerError,
  isRetryableError,
  getErrorName,
  getDefaultMessage,
} from '@omnitron-dev/titan/errors';

const code = ErrorCode.SERVICE_UNAVAILABLE;

getErrorCategory(code);   // ErrorCategory.SERVER
isClientError(code);      // false  — 5xx
isServerError(code);      // true
isRetryableError(code);   // true   — 503 is retryable
getErrorName(code);       // 'SERVICE_UNAVAILABLE'
getDefaultMessage(code);  // 'The service is temporarily unavailable'
```

Te funkcje pomocnicze operują na samym kodzie — nie wymagają pełnej
instancji błędu. Przydają się w middleware i telemetrii, gdzie dysponujesz
jedynie kodem.

## Typ wyliczeniowy `ErrorCategory` {#errorcategory-enum}

```typescript
import { ErrorCategory } from '@omnitron-dev/titan/errors';

ErrorCategory.CLIENT       // 4xx
ErrorCategory.SERVER       // 5xx
ErrorCategory.AUTH         // 401, 403, 407
ErrorCategory.VALIDATION   // 422
ErrorCategory.RATE_LIMIT   // 429
ErrorCategory.SUCCESS      // 2xx
ErrorCategory.CUSTOM       // 600+
```

Mapowanie z `ErrorCode` na `ErrorCategory` należy do implementacji
(`getErrorCategory(code)`); typ wyliczeniowy stanowi słownik kategorii.

## `isOperationalError(error)` — przy decyzjach o ponowieniu {#isoperationalerrorerror--for-retry-decisions}

Błędy operacyjne to błędy wywołane przez systemy zewnętrzne (sieć, dysk,
baza danych, zewnętrzne API) — w odróżnieniu od błędów programistycznych.
Zazwyczaj nadają się do ponowienia.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Klasyfikator rozpoznaje:

- Kody `SQLSTATE` bazy Postgres należące do zbioru błędów operacyjnych
  (błąd połączenia, limit czasu, serializacja itd.).
- Kody błędów sieciowych (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`,
  `ENETUNREACH`, …).
- Określone błędy frameworka ze wskazówkami dotyczącymi ponowienia.

Zbiór błędów operacyjnych możesz rozszerzyć za pomocą
`createOperationalErrorRecorder` — zobacz źródło w
`utils/error-classification.ts`.

## Połączenie wszystkiego w całość {#putting-it-together}

Typowy wzorzec ponawiania i telemetrii:

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';
import { TitanError, isRetryableError } from '@omnitron-dev/titan/errors';

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable =
        isOperationalError(e) ||
        (e instanceof TitanError && isRetryableError(e.code));
      if (!retryable) throw e;
      await sleep(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Gotowe mechanizmy odporności zapewniają `retry()` oraz `CircuitBreaker` z
`@omnitron-dev/titan/utils/resilience.ts` — zobacz
[Odporność na awarie](../resilience/overview.md).

## Podział telemetrii {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.counter('rpc.errors', {
    code:    String(code),
    category: getErrorCategory(code),
  }).inc();
  throw e;
}
```

Teraz Twoje dashboardy mogą wyświetlać „błędy klienta” oddzielnie od
„błędów serwera” — te pierwsze to zazwyczaj błędy po stronie klienta,
natomiast te drugie zwykle wskazują na problem po Twojej stronie.

## Polityka alertowania {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, ({ error }) => {
  const code = error instanceof TitanError ? error.code : ErrorCode.INTERNAL_ERROR;

  if (isServerError(code) || isRetryableError(code)) {
    oncall.page({ error });
  }
  if (code === ErrorCode.UNAUTHORIZED || code === ErrorCode.FORBIDDEN) {
    securityFeed.report(error);
  }
});
```

## Antywzorce {#anti-patterns}

- **Ponawianie na podstawie `instanceof Error`.** Przechwytuje wszystko,
  włącznie z błędami programistycznymi (które poniosą porażkę ponownie)
  oraz błędami walidacji (które się nie zmienią). Klasyfikuj przed ponowieniem.
- **Dopasowywanie komunikatów błędów po ciągu znaków.** Kruche podejście.
  Jeśli treść komunikatu się zmieni (i18n, aktualizacja biblioteki),
  klasyfikacja przestaje działać po cichu. Używaj kodów.
- **Traktowanie wszystkich błędów 5xx jako przejściowych.** Kod 500 to
  zwykle błąd w kodzie, a nie awaria przejściowa. Bądź precyzyjny co do
  tego, które kody uzasadniają ponowienie (`isRetryableError(code)` to
  bezpieczna wartość domyślna).

→ Powrót do [Przeglądu błędów](./overview.md).
