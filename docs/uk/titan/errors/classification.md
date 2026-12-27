---
sidebar_position: 4
id: "uk/titan/errors/classification"
slug: "/uk/docs/titan/errors/classification"
title: "Класифікація помилок"
description: "Категоризація помилок для телеметрії, повторних спроб і налаштування сповіщень."
locale: "uk"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Класифікація помилок {#error-classification}

Різні типи збоїв потребують різної реакції. 404 — це не
500. Таймаут — це не помилка автентифікації. Titan надає допоміжні функції
класифікації у двох місцях.

## Класифікація на основі `ErrorCode` {#errorcode-driven-classification}

Найшвидша класифікація використовує сам код помилки. Для відомого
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

Ці допоміжні функції працюють лише з кодом — повний екземпляр помилки
не потрібен. Це зручно в middleware та телеметрії, де у вас є тільки код.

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

Зіставлення `ErrorCode` з `ErrorCategory` є відповідальністю
реалізації (`getErrorCategory(code)`); перелік задає словник категорій.

## `isOperationalError(error)` — для рішень щодо повторних спроб {#isoperationalerrorerror--for-retry-decisions}

Операційні помилки спричинені зовнішніми системами (мережею,
диском, базою даних, стороннім API) — на відміну від програмних помилок у коді.
Зазвичай їх можна повторити.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Класифікатор розпізнає:

- Коди `SQLSTATE` Postgres з операційного набору (збій з'єднання,
  таймаут, серіалізація тощо).
- Коди мережевих помилок (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`,
  `ENETUNREACH`, …).
- Конкретні помилки фреймворку з підказками щодо повторних спроб.

Ви можете розширити набір операційних помилок за допомогою
`createOperationalErrorRecorder` — дивіться вихідний код у
`utils/error-classification.ts`.

## Поєднання підходів {#putting-it-together}

Типовий патерн для повторних спроб і телеметрії:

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

Для готових механізмів відмовостійкості використовуйте `retry()` і `CircuitBreaker` з
`@omnitron-dev/titan/utils/resilience.ts` — дивіться
[Відмовостійкість](../resilience/overview.md).

## Розподіл телеметрії {#telemetry-partitioning}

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

Тепер ваші дашборди можуть показувати «клієнтські помилки» окремо від «серверних
помилок» — перші зазвичай є помилками на боці клієнта, а другі зазвичай
вказують на проблему на вашому боці.

## Політика сповіщень {#alerting-policy}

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

## Антипатерни {#anti-patterns}

- **Повторні спроби на основі `instanceof Error`.** Перехоплює все поспіль,
  включно з програмними помилками (які повторяться знову) та помилками
  валідації (які не зміняться). Класифікуйте помилку перед повторною спробою.
- **Порівняння рядків у повідомленнях про помилки.** Крихкий підхід. Якщо повідомлення
  зміниться (i18n, оновлення бібліотеки), класифікація мовчки зламається.
  Використовуйте коди.
- **Трактування всіх 5xx як тимчасових.** Помилка 500 — це зазвичай баг, а не
  тимчасовий збій. Чітко визначайте, які коди потребують повторної спроби
  (безпечним варіантом за замовчуванням є `isRetryableError(code)`).

→ Повернутися до [Огляду помилок](./overview.md).
