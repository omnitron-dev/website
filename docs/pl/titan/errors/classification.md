---
sidebar_position: 4
id: "pl/titan/errors/classification"
slug: "/pl/docs/titan/errors/classification"
title: "Klasyfikacja błędów"
description: "Kategoryzacja błędów na potrzeby telemetrii, ponawiania prób oraz alertowania."
locale: "pl"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Klasyfikacja błędów {#error-classification}

Różne rodzaje awarii wymagają różnych reakcji. Błąd 404 to nie to samo
co 500. Przekroczenie limitu czasu to nie błąd uwierzytelniania. Titan
udostępnia funkcje pomocnicze klasyfikatora w dwóch miejscach.

## Klasyfikacja oparta na `ErrorCode` {#errorcode-driven-classification}

Najszybsza klasyfikacja wykorzystuje sam kod błędu. Dla znanego
`ErrorCode`:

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

Te funkcje pomocnicze działają wyłącznie na samym kodzie — nie ma potrzeby
posiadania pełnej instancji błędu (powiązane eksporty obejmują `toHttpStatus`
oraz `ERROR_METADATA`). Jest to przydatne w oprogramowaniu pośredniczącym
(middleware) i telemetrii, gdzie dostępny jest tylko kod. Zauważ, że
`isRetryableError(code)` zwraca `true` dla kodów `408`, `429`, `500`, `502`,
`503`, `504`, `507` oraz `511` — w tym `500 INTERNAL_SERVER_ERROR`.

## Wyliczenie `ErrorCategory` {#errorcategory-enum}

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

Mapowanie z `ErrorCode` na `ErrorCategory` leży po stronie
implementacji (`getErrorCategory(code)`); samo wyliczenie (enum) stanowi
słownik kategorii.

## `isOperationalError(error)` — do decyzji o ponawianiu {#isoperationalerrorerror--for-retry-decisions}

Błędy operacyjne to te wywołane przez systemy zewnętrzne (sieć,
dysk, baza danych, zewnętrzne API) — w odróżnieniu od błędów programistycznych.
Zazwyczaj kwalifikują się one do ponowienia próby.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Klasyfikator sprawdza `code` / `errno` (oraz rekurencyjnie `cause`) względem
dwóch wyeksportowanych zbiorów:

- `OPERATIONAL_PG_SQLSTATES` — kody `SQLSTATE` bazy Postgres należące do
  zbioru błędów operacyjnych (błąd połączenia, przekroczenie limitu czasu,
  serializacja itd.).
- `OPERATIONAL_NET_CODES` — sieciowe kody błędów (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Aby wykrywać długotrwałe fale błędów operacyjnych, użyj
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (z
`@omnitron-dev/titan/utils`), które zwraca licznik z przesuwnym oknem
typu `() => boolean` (domyślnie `25` błędów na `60_000` ms) — śledzi ono
eskalację fali błędów zamiast rozszerzać zbiory kodów operacyjnych.

## Łączenie wszystkiego razem {#putting-it-together}

Typowy wzorzec ponawiania / telemetrii:

```typescript
import { delay } from '@omnitron-dev/common';
import { computeBackoff, isOperationalError } from '@omnitron-dev/titan/utils';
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
      await delay(computeBackoff({ attempt, baseMs: 100, maxMs: 5_000 }));
    }
  }
  throw lastError;
}
```

Aby uzyskać gotowe mechanizmy odporności, użyj `retry()` i `CircuitBreaker`
z `@omnitron-dev/titan/utils` — zobacz
[Odporność](../resilience/overview.md).

## Partycjonowanie telemetrii {#telemetry-partitioning}

```typescript
catch (e) {
  const code =
    e instanceof TitanError ? e.code : ErrorCode.INTERNAL_ERROR;
  metrics.recordTyped('counter', 'rpc_errors_total', {
    app:      'my-api',
    code:     String(code),
    category: getErrorCategory(code),
  }, 1);
  throw e;
}
```

Teraz Twoje dashboardy mogą wyświetlać „błędy klienta” oddzielnie od
„błędów serwera” — te pierwsze to zazwyczaj błędy po stronie klienta,
natomiast te drugie zwykle wskazują na problem po Twojej stronie.

## Polityka alertowania {#alerting-policy}

```typescript
app.on(ApplicationEvent.Error, (data) => {
  const error = data instanceof Error ? data : (data as { error?: Error }).error;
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
  w tym błędy programistyczne (które znów zakończą się niepowodzeniem) oraz
  błędy walidacji (które się nie zmienią). Klasyfikuj przed ponowieniem.
- **Dopasowywanie komunikatów błędów jako ciągów znaków.** Kruche podejście.
  Jeśli komunikat się zmieni (i18n, aktualizacja biblioteki), klasyfikacja
  przestanie działać po cichu. Używaj kodów.
- **Ślepe ponawianie `500 INTERNAL_ERROR`.** Ponieważ `isRetryableError(500)`
  zwraca `true` (zbiór kodów podlegających ponowieniu to `408, 429, 500, 502, 503, 504, 507, 511`),
  jawnie wyklucz `ErrorCode.INTERNAL_ERROR` w swoim predykacie podczas
  ponawiania wywołań nieidempotentnych lub gdy błędy 500 wskazują na błędy
  aplikacji, a nie przejściowe usterki infrastruktury.

→ Powrót do [Przegląd błędów](./overview.md).
