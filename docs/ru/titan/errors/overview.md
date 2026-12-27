---
sidebar_position: 1
id: "ru/titan/errors/overview"
slug: "/ru/docs/titan/errors/overview"
title: "Ошибки"
description: "Типизированная система ошибок на основе TitanError, кодов состояния HTTP и фабрик на базе ErrorCode."
locale: "ru"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# Ошибки {#errors}

Ошибки в Titan — это **значения**: экземпляры `TitanError` (или одного из его специализированных подклассов), содержащие код, HTTP-подобный статус, сообщение и структурированный объект `details`. Они сериализуются при передаче через Netron, сохраняя свою идентичность.

Эта страница служит отправной точкой. Подробнее см. в разделах:

- [Иерархия](./hierarchy.md) — все классы ошибок.
- [Фабрики](./factories.md) — пространства имён `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Классификация](./classification.md) — разделение ошибок для
  телеметрии и отказоустойчивости.

## Базовый класс — `TitanError` {#the-base-class--titanerror}

```typescript
class TitanError extends Error {
  readonly code:        ErrorCode | number;
  readonly category:    ErrorCategory;
  readonly httpStatus:  number;
  readonly details:     Record<string, any>;
  readonly context:     ErrorContext;
  readonly timestamp:   number;
  readonly requestId?:     string;
  readonly correlationId?: string;
  readonly spanId?:     string;
  readonly traceId?:    string;
  // …plus isRetryable() / getRetryStrategy() / withContext() /
  //    withDetails() / toJSON() helpers
}
```

Три причины, по которым он наследуется от встроенного `Error`:

- `instanceof Error` обеспечивает совместимость со сторонними инструментами.
- Сохраняется свойство `stack`.
- Асинхронные трассировки стека в современном Node прикрепляются естественным образом.

Конструируется напрямую, если ни одна фабрика не подходит:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — универсальный словарь {#errorcode--the-universal-vocabulary}

`ErrorCode` — это перечисление, которое фреймворк использует для классификации ошибок. Каждый код сопоставляется с:

- Статусом HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Категорией `ErrorCategory` (ошибка клиента, ошибка сервера или временный сбой).
- Сообщением по умолчанию.
- Рекомендацией для политики повторных попыток.

```typescript
import { ErrorCode } from '@omnitron-dev/titan/errors';

ErrorCode.BAD_REQUEST          // 400
ErrorCode.UNAUTHORIZED         // 401
ErrorCode.FORBIDDEN            // 403
ErrorCode.NOT_FOUND            // 404
ErrorCode.CONFLICT             // 409
ErrorCode.VALIDATION_ERROR     // 422
ErrorCode.RATE_LIMITED         // 429
ErrorCode.INTERNAL_ERROR       // 500
ErrorCode.SERVICE_UNAVAILABLE  // 503
// …more
```

## Выброс подходящей ошибки {#throwing-the-right-error}

Идиоматический способ выбросить ошибку — использовать пространство имён `Errors`: краткие фабричные методы, создающие корректно типизированный `TitanError`:

```typescript
import { Errors } from '@omnitron-dev/titan/errors';

@Public()
async findById(id: string) {
  const user = await this.repo.findById(id);
  if (!user) throw Errors.notFound('user', id);
  return user;
}

@Public()
async create(input: CreateInput) {
  if (await this.repo.findByEmail(input.email)) {
    throw Errors.alreadyExists('user', input.email);
  }
  return this.repo.create(input);
}
```

В пространстве имён `Errors` есть методы для всех распространённых случаев:

| Фабрика                      | Статус | Код                   |
| ---------------------------- | ------ | --------------------- |
| `Errors.badRequest(msg, …)`  | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(...)`   | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(...)`      | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)` | 404 | `NOT_FOUND`          |
| `Errors.conflict(msg, …)`    | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, id?)` | 409 | `CONFLICT`       |
| `Errors.validation(fields, opts?)` | 422 | `VALIDATION_ERROR`  |
| `Errors.tooManyRequests(retryAfter?)` | 429 | `TOO_MANY_REQUESTS` |
| `Errors.internal(msg, ...)`  | 500    | `INTERNAL_ERROR`      |
| `Errors.unavailable(...)`    | 503    | `SERVICE_UNAVAILABLE` |

Другие пространства имён:

- **`NetronErrors`** — для транспортного уровня (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — когда вам нужен именно подкласс `HttpError`.
- **`AuthErrors`** — для подклассов `AuthError` / `PermissionError` /
  `RateLimitError`.

Полный список методов см. в разделе [Фабрики](./factories.md).

## Универсальность кода состояния HTTP {#the-http-status-code-is-universal}

Коды состояния служат связующим звеном между всеми транспортами и фреймворками. Даже если вы работаете поверх WebSocket, ошибка несёт HTTP-подобный код состояния, чтобы клиент (или любое промежуточное ПО) мог выполнить маршрутизацию на его основе.

## На стороне клиента {#on-the-client}

Netron сохраняет код ошибки, статус и детали при передаче по сети. Клиент получает `TitanError` (или соответствующий подкласс) с тем же содержимым:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

Для различения по классам проверяйте принадлежность к более узким классам ошибок (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — см. [Иерархия](./hierarchy.md).

## Внутренние и доменные ошибки {#internal-vs-domain-errors}

Фреймворк различает две категории:

- **Доменные ошибки** — экземпляры `TitanError` (или его подклассов), выбрасываемые из вашей бизнес-логики. Они видны клиенту: клиент получает типизированную ошибку с нетронутыми кодом, статусом и деталями.
- **Внутренние ошибки** — экземпляры нативного `Error`, всплывающие из кода ваших сервисов. Фреймворк оборачивает их в `INTERNAL_ERROR` (статус 500), записывает в журнал оригинал с полным стеком вызовов и отправляет клиенту общее сообщение. Клиент никогда не увидит вашу трассировку стека или имена внутренних классов.

**Всегда выбрасывайте `TitanError` (через фабрику) для сбоев, которые должны быть видны клиенту.** Обычный `throw new Error('user not found')` превращается для вызывающей стороны в ошибку 500 без какой-либо структуры, на которую можно опереться.

## Ошибки в хуках жизненного цикла {#errors-in-lifecycle-hooks}

Хук жизненного цикла, выбросивший ошибку, прерывает соответствующую фазу. Ошибка записывается в журнал с именем сбойного провайдера и повторно выбрасывается из `Application.start()` (для `onInit` / `onStart`) либо логируется и изолируется (для `onStop` / `onDestroy`).

Для условий в `onStart`, допускающих повторную попытку, используйте вспомогательную функцию `computeBackoff` из `@omnitron-dev/titan/utils/backoff` в собственном цикле повторов. Не позволяйте временному сбою уронить весь запуск приложения.

## Вспомогательные функции {#helper-functions}

- `createError(options)` — создаёт `TitanError` из
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — проверка конкретного кода с сужением типа.
- `ensureError(value)` — преобразует любое выброшенное значение в
  `TitanError`. Полезно для адаптеров, перехватывающих неизвестные значения.
- `toTitanError(error)` — преобразует нативный `Error` (или другой класс ошибки) в `TitanError`.
- `assert(condition, errorOrMessage)` — выбрасывает `TitanError`, если условие ложно. Сужает тип значения.
