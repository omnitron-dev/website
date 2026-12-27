---
sidebar_position: 4
id: "ru/titan/errors/classification"
slug: "/ru/docs/titan/errors/classification"
title: "Классификация ошибок"
description: "Категоризация ошибок для телеметрии, повторных попыток и настройки оповещений."
locale: "ru"
canonicalId: "titan/errors/classification"
canonicalSha256: "b8c8d82a51ce02d2"
---

# Классификация ошибок {#error-classification}

Разные типы сбоев требуют разной реакции. Ошибка 404 — это не 500. Тайм-аут — это не сбой аутентификации. В Titan есть вспомогательные функции классификации в двух местах.

## Классификация на основе `ErrorCode` {#errorcode-driven-classification}

Самая быстрая классификация опирается на сам код ошибки. Для известного `ErrorCode`:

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

Эти хелперы работают только с кодом — полный экземпляр ошибки не требуется. Это удобно в middleware и телеметрии, где у вас есть только код.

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

Сопоставление `ErrorCode` с `ErrorCategory` — ответственность реализации (`getErrorCategory(code)`); перечисление задаёт словарь категорий.

## `isOperationalError(error)` — для решений о повторных попытках {#isoperationalerrorerror--for-retry-decisions}

Операционные ошибки вызваны внешними системами (сеть, диск, база данных, сторонние API) — в отличие от ошибок программирования. Обычно их можно безопасно повторять.

```typescript
import { isOperationalError } from '@omnitron-dev/titan/utils';

if (isOperationalError(e)) {
  // Retry, log, alert as transient.
} else {
  // Programming error — log with full stack and fix the bug.
}
```

Классификатор распознаёт:

- Коды `SQLSTATE` Postgres из операционного набора (сбой соединения, тайм-аут, ошибка сериализации и т. д.).
- Сетевые коды ошибок (`ECONNREFUSED`, `ETIMEDOUT`, `EHOSTUNREACH`, `ENETUNREACH`, …).
- Специфические ошибки фреймворка с подсказками о возможности повтора.

Вы можете расширить операционный набор с помощью `createOperationalErrorRecorder` — см. исходный код в `utils/error-classification.ts`.

## Объединяем всё вместе {#putting-it-together}

Типичный паттерн для повторных попыток и телеметрии:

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

Для готовых механизмов отказоустойчивости используйте `retry()` и `CircuitBreaker` из `@omnitron-dev/titan/utils/resilience.ts` — см. [Отказоустойчивость](../resilience/overview.md).

## Разделение телеметрии {#telemetry-partitioning}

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

Теперь ваши дашборды могут отображать «клиентские ошибки» отдельно от «серверных ошибок» — первые обычно вызваны багами на стороне клиента, а вторые указывают на неполадки на вашей стороне.

## Политика оповещений {#alerting-policy}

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

## Антипаттерны {#anti-patterns}

- **Повторные попытки на основе `instanceof Error`.** Перехватывает всё подряд, включая программные баги (которые упадут снова) и ошибки валидации (которые не изменятся). Классифицируйте ошибку перед повтором.
- **Поиск подстрок в сообщениях об ошибках.** Хрупкий подход. Если сообщение изменится (локализация, обновление библиотеки), классификация незаметно сломается. Используйте коды.
- **Отношение ко всем 5xx как к временным сбоям.** Ошибка 500 — это обычно баг, а не временный сбой. Чётко определяйте, какие коды требуют повтора (`isRetryableError(code)` — безопасный вариант по умолчанию).

→ Назад к [Обзору ошибок](./overview.md).
