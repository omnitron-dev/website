---
sidebar_position: 4
id: "ru/titan/errors/classification"
slug: "/ru/docs/titan/errors/classification"
title: "Классификация ошибок"
description: "Категоризация ошибок для телеметрии, повторных попыток и оповещений."
locale: "ru"
canonicalId: "titan/errors/classification"
canonicalSha256: "4627a2900d88ee32"
---

# Классификация ошибок {#error-classification}

Разные виды сбоев требуют разной реакции. Ошибка 404 — это не
500. Тайм-аут — это не сбой аутентификации. Titan предоставляет
вспомогательные функции классификации в двух местах.

## Классификация на основе `ErrorCode` {#errorcode-driven-classification}

Самая быстрая классификация опирается на сам код ошибки. Для известного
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

Эти вспомогательные функции работают только с самим кодом — полный экземпляр
ошибки не требуется (среди сопутствующих экспортов также есть `toHttpStatus` и `ERROR_METADATA`).
Это удобно в middleware и телеметрии, где у вас есть только код. Обратите внимание, что
`isRetryableError(code)` возвращает `true` для `408`, `429`, `500`, `502`, `503`,
`504`, `507` и `511` — включая `500 INTERNAL_SERVER_ERROR`.

## Перечисление `ErrorCategory` {#errorcategory-enum}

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

Сопоставление `ErrorCode` с `ErrorCategory` является задачей
реализации (`getErrorCategory(code)`); само перечисление
задаёт словарь категорий.

## `isOperationalError(error)` — для решений о повторных попытках {#isoperationalerrorerror--for-retry-decisions}

Операционные ошибки — это ошибки, вызванные внешними системами (сетью,
диском, базой данных, сторонним API), в отличие от программных багов.
Обычно такие операции можно безопасно повторить.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Классификатор проверяет `code` / `errno` (и рекурсивно `cause`) по двум
экспортируемым наборам:

- `OPERATIONAL_PG_SQLSTATES` — коды `SQLSTATE` Postgres из операционного набора
  (сбой подключения, тайм-аут, ошибка сериализации и т. д.).
- `OPERATIONAL_NET_CODES` — сетевые коды ошибок (`ECONNREFUSED`, `ETIMEDOUT`,
  `EHOSTUNREACH`, `ENETUNREACH`, …).

Чтобы выявлять продолжительные лавины операционных ошибок, используйте
`createOperationalErrorRecorder({ windowMs?, maxErrors? })` (из
`@omnitron-dev/titan/utils`), которая возвращает счётчик со скользящим окном
`() => boolean` (по умолчанию `25` ошибок за `60_000` мс) — она отслеживает эскалацию
лавины ошибок, не расширяя сами наборы операционных кодов.

## Собираем всё вместе {#putting-it-together}

Типичный шаблон для повторных попыток и телеметрии:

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

Для готовых механизмов отказоустойчивости используйте `retry()` и `CircuitBreaker` из
`@omnitron-dev/titan/utils` — см. раздел
[Отказоустойчивость](../resilience/overview.md).

## Разделение телеметрии {#telemetry-partitioning}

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

Теперь ваши дашборды могут показывать «клиентские ошибки» отдельно от «серверных
ошибок» — первые обычно вызваны ошибками на стороне клиента, а вторые, как правило,
указывают на проблему на вашей стороне.

## Политика оповещений {#alerting-policy}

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

## Антипаттерны {#anti-patterns}

- **Повторная попытка на основе `instanceof Error`.** Перехватывает всё подряд,
  включая программные баги (которые снова завершатся ошибкой) и ошибки
  валидации (результат которых не изменится). Классифицируйте ошибку перед повтором.
- **Поиск подстрок в сообщениях об ошибках.** Хрупкий подход. Если сообщение
  изменится (i18n, обновление библиотеки), классификация незаметно сломается.
  Используйте коды.
- **Слепые повторы при `500 INTERNAL_ERROR`.** Поскольку `isRetryableError(500)`
  возвращает `true` (набор повторяемых кодов: `408, 429, 500, 502, 503, 504, 507, 511`),
  явно исключайте `ErrorCode.INTERNAL_ERROR` в вашем предикате при повторении
  неидемпотентных вызовов или в случаях, когда ошибки 500 указывают на баги приложения, а не на
  временные сбои инфраструктуры.

→ Назад к разделу [Обзор ошибок](./overview.md).
