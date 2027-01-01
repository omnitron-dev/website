---
sidebar_position: 4
id: "ru/titan/errors/classification"
slug: "/ru/docs/titan/errors/classification"
title: "Классификация ошибок"
description: "Категоризация ошибок для телеметрии, повторных попыток и принятия решений об оповещениях."
locale: "ru"
canonicalId: "titan/errors/classification"
canonicalSha256: "9a6923c73c35b95c"
---

# Классификация ошибок {#error-classification}

Разные виды сбоев требуют разной реакции. Ошибка 404 — это не 500. Таймаут — не сбой аутентификации. Titan предоставляет вспомогательные классификаторы в двух местах.

## Классификация на основе `ErrorCode` {#errorcode-driven-classification}

Самая быстрая классификация опирается непосредственно на сам код ошибки. Для известного `ErrorCode`:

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

Эти вспомогательные функции работают только с кодом — полный экземпляр ошибки не требуется (в числе сопутствующих экспортов также есть `toHttpStatus` и `ERROR_METADATA`). Это удобно в middleware и телеметрии, когда у вас есть только код. Обратите внимание, что `isRetryableError(code)` возвращает `true` для `408`, `429`, `500`, `502`, `503`, `504`, `507` и `511` — включая `500 INTERNAL_SERVER_ERROR`.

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

Сопоставление `ErrorCode` с `ErrorCategory` является ответственностью реализации (`getErrorCategory(code)`); перечисление служит словарём категорий.

## `isOperationalError(error)` — для решений о повторных попытках {#isoperationalerrorerror--for-retry-decisions}

Операционные ошибки вызываются внешними системами (сетью, диском, базой данных, сторонним API) и отличаются от ошибок программирования. Как правило, при таких ошибках допустимы повторные попытки.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Классификатор проверяет `code` / `errno` (и рекурсивно `cause`) по двум экспортируемым наборам:

- `OPERATIONAL_PG_SQLSTATES` — коды Postgres `SQLSTATE` для сбоев подключения и остановки сервера (`08000`–`08007` — исключения подключения, `57P01`–`57P03` — административная остановка, аварийное завершение или невозможность подключения, а также `53300` — слишком много подключений). Обратите внимание, что `40001` (ошибка сериализации) и `57014` (`query_canceled` / таймаут оператора) **не** входят в этот набор — сопоставляйте их явно, если ваша политика повторных попыток их охватывает.
- `OPERATIONAL_NET_CODES` — коды сетевых ошибок (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).

Чтобы обнаруживать продолжительные штормы операционных ошибок, используйте `createOperationalErrorRecorder({ windowMs?, maxErrors? })` (из `@omnitron-dev/titan/utils`), которая возвращает счётчик со скользящим окном вида `() => boolean` (по умолчанию `25` ошибок за `60_000` мс) — она отслеживает эскалацию шторма, а не расширяет наборы операционных кодов.

## Собираем всё вместе {#putting-it-together}

Типичный паттерн повторных попыток и телеметрии:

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

Для готовых механизмов отказоустойчивости используйте `retry()` и `CircuitBreaker` из `@omnitron-dev/titan/utils` — см. раздел [Отказоустойчивость](../resilience/overview.md).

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

Теперь ваши дашборды могут отображать «ошибки клиента» отдельно от «ошибок сервера» — первые обычно вызваны ошибками на стороне клиента, а вторые обычно указывают на проблему на вашей стороне.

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

- **Повторные попытки на основе `instanceof Error`.** Перехватывает всё подряд, включая ошибки программирования (которые повторятся снова) и ошибки валидации (результат которых не изменится). Классифицируйте ошибку перед повторной попыткой.
- **Сопоставление сообщений об ошибках по строкам.** Хрупкий подход. Если сообщение изменится (i18n, обновление библиотеки), классификация незаметно сломается. Используйте коды.
- **Слепые повторные попытки для `500 INTERNAL_ERROR`.** Поскольку `isRetryableError(500)` возвращает `true` (набор кодов для повтора: `408, 429, 500, 502, 503, 504, 507, 511`), явно исключайте `ErrorCode.INTERNAL_ERROR` в вашем предикате при повторе неидемпотентных вызовов или когда ответы 500 указывают на ошибки приложения, а не на временные сбои инфраструктуры.

→ Назад к [Обзору ошибок](./overview.md).
