---
sidebar_position: 4
id: "uk/titan/errors/classification"
slug: "/uk/docs/titan/errors/classification"
title: "Класифікація помилок"
description: "Категоризація помилок для телеметрії, повторних спроб і політик сповіщень."
locale: "uk"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Класифікація помилок {#error-classification}

Різні типи збоїв потребують різної реакції. Код 404 — це не 500. Таймаут — це не помилка автентифікації. Titan надає допоміжні функції для класифікації у двох місцях.

## Класифікація на основі `ErrorCode` {#errorcode-driven-classification}

Найшвидша класифікація використовує сам код помилки. Для відомого `ErrorCode`:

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

Ці допоміжні функції працюють лише з кодом — повний екземпляр помилки не потрібен (супутні експорти включають `toHttpStatus` та `ERROR_METADATA`). Це зручно у проміжному ПЗ (middleware) та телеметрії, де ви маєте лише код. Зверніть увагу, що `isRetryableError(code)` повертає `true` для `408`, `429`, `500`, `502`, `503`, `504`, `507` та `511` — зокрема й для `500 INTERNAL_SERVER_ERROR`.

## Перелік `ErrorCategory` {#errorcategory-enum}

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

Відображення `ErrorCode` у `ErrorCategory` є відповідальністю реалізації (`getErrorCategory(code)`); сам перелік (enum) задає словник категорій.

## `isOperationalError(error)` — для рішень щодо повторних спроб {#isoperationalerrorerror--for-retry-decisions}

Операційні помилки спричинені зовнішніми системами (мережею, диском, базою даних, стороннім API) — на відміну від програмних помилок у коді. Зазвичай їх можна повторювати.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Класифікатор перевіряє `code` / `errno` (і рекурсивно `cause`) за двома експортованими наборами:

- `OPERATIONAL_PG_SQLSTATES` — коди `SQLSTATE` Postgres для збоїв підключення та зупинки сервера (винятки підключення `08000`–`08007`, зупинки `57P01`–`57P03` через дії адміністратора, аварію або неможливість підключення, а також `53300` — забагато підключень). Зверніть увагу, що `40001` (збій серіалізації) та `57014` (`query_canceled` / таймаут виконання запиту) **не** входять до цього набору — перевіряйте їх явно, якщо ваша політика повторних спроб їх охоплює.
- `OPERATIONAL_NET_CODES` — коди мережевих помилок (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).

Щоб виявляти тривалі шторми операційних помилок, використовуйте `createOperationalErrorRecorder({ windowMs?, maxErrors? })` (із `@omnitron-dev/titan/utils`), який повертає лічильник із ковзним вікном `() => boolean` (типово `25` помилок за `60_000` мс) — він відстежує ескалацію шторму, а не розширює набори операційних кодів.

## Поєднання в єдине ціле {#putting-it-together}

Типовий шаблон повторних спроб і телеметрії:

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

Для готових механізмів стійкості використовуйте `retry()` та `CircuitBreaker` із `@omnitron-dev/titan/utils` — див. [Стійкість](../resilience/overview.md).

## Розподіл телеметрії {#telemetry-partitioning}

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

Тепер ваші дашборди можуть показувати «помилки клієнта» окремо від «помилок сервера» — перші зазвичай є помилками на боці клієнта, тоді як другі зазвичай свідчать про проблему на вашому боці.

## Політика сповіщень {#alerting-policy}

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

## Антипатерни {#anti-patterns}

- **Повторні спроби на основі `instanceof Error`.** Перехоплює все поспіль, включно з програмними помилками (які повторяться знову) та помилками валідації (які не зміняться). Класифікуйте помилку перед повторною спробою.
- **Порівняння тексту повідомлень про помилки.** Крихкий підхід. Якщо повідомлення зміниться (i18n, оновлення бібліотеки), класифікація непомітно зламається. Використовуйте коди.
- **Сліпе повторення `500 INTERNAL_ERROR`.** Оскільки `isRetryableError(500)` повертає `true` (набір кодів для повторних спроб: `408, 429, 500, 502, 503, 504, 507, 511`), явно виключайте `ErrorCode.INTERNAL_ERROR` у вашому предикаті під час повторення неідемпотентних викликів або коли коди 500 свідчать про помилки в застосунку, а не про тимчасові інфраструктурні збої.

→ Назад до [Огляду помилок](./overview.md).
