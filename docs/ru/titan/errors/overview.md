---
sidebar_position: 1
id: "ru/titan/errors/overview"
slug: "/ru/docs/titan/errors/overview"
title: "Ошибки"
description: "Типизированная система ошибок на основе TitanError, кодов состояния HTTP и фабрик, управляемых ErrorCode."
locale: "ru"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# Ошибки {#errors}

Ошибки в Titan — это **значения**: экземпляры `TitanError` (или одного из его специализированных подклассов), содержащие код, HTTP-подобный статус, сообщение и структурированный объект `details`. Они сериализуются через Netron с сохранением своей идентичности.

Эта страница является вводной. Подробности см. в разделах:

- [Иерархия](./hierarchy.md) — каждый класс ошибок.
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

Три причины, по которым он наследуется от нативного `Error`:

- Проверка `instanceof Error` корректно работает со сторонними инструментами.
- Сохраняется свойство `stack`.
- В современных версиях Node асинхронные трассировки стека прикрепляются естественным образом.

Создаётся напрямую, если ни одна фабрика не подходит:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — универсальный словарь {#errorcode--the-universal-vocabulary}

`ErrorCode` — это перечисление, которое фреймворк использует для классификации ошибок. Каждый код сопоставляется со следующими элементами:

- Код состояния HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Категория `ErrorCategory` (ошибка клиента, ошибка сервера или временная ошибка).
- Сообщение по умолчанию.
- Подсказка для политики повторных попыток.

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

## Выброс правильной ошибки {#throwing-the-right-error}

Идиоматический способ выбросить ошибку — использовать пространство имён `Errors`, предоставляющее короткие фабричные методы, которые создают корректно типизированный `TitanError`:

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

Пространство имён `Errors` содержит методы для всех распространённых случаев:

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

- **`NetronErrors`** — специфичные для транспорта (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — когда вам нужен именно подкласс `HttpError`.
- **`AuthErrors`** — для подклассов `AuthError` / `PermissionError` /
  `RateLimitError`.

Полный список см. в разделе [Фабрики](./factories.md).

## Код состояния HTTP универсален {#the-http-status-code-is-universal}

Коды состояния служат мостом между любыми транспортами и любыми фреймворками. Даже если вы обслуживаете запросы по WebSocket, ваша ошибка содержит HTTP-подобный код состояния, чтобы клиент (или любой middleware) мог выполнить маршрутизацию на его основе.

## На клиенте {#on-the-client}

Netron сохраняет код ошибки, статус и детали при передаче по сети. Клиент получает `TitanError` (или соответствующий подкласс) с теми же данными:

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

Для различения на основе классов проверяйте принадлежность к более узким классам ошибок (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — см. [Иерархия](./hierarchy.md).

## Внутренние и доменные ошибки {#internal-vs-domain-errors}

Фреймворк различает две категории:

- **Доменные ошибки** — экземпляры `TitanError` (или его подклассов), выбрасываемые вашей бизнес-логикой. Видны клиенту. Клиент получает типизированную ошибку с нетронутым кодом, статусом и деталями.
- **Внутренние ошибки** — нативные экземпляры `Error`, всплывающие из кода вашего сервиса. Фреймворк оборачивает их как `INTERNAL_ERROR` (статус 500), записывает оригинал в журнал с полной трассировкой стека и отправляет клиенту общее сообщение. Клиент никогда не видит трассировку стека или имена ваших внутренних классов.

**Всегда выбрасывайте `TitanError` (через фабрику) для сбоев, которые должен видеть клиент.** Обычный `throw new Error('user not found')` превращается для вызывающей стороны в ошибку 500 без какой-либо структуры, на которую можно опираться.

## Ошибки в хуках жизненного цикла {#errors-in-lifecycle-hooks}

Хук жизненного цикла, выбрасывающий ошибку, прерывает соответствующую фазу. Ошибка записывается в журнал с именем сбойного провайдера и пробрасывается повторно из `Application.start()` (для `onInit` / `onStart`) либо записывается в журнал и изолируется (для `onStop` / `onDestroy`).

Для условий в `onStart`, допускающих повторную попытку, используйте вспомогательную функцию `computeBackoff` из `@omnitron-dev/titan/utils` в собственном цикле повторов. Не позволяйте временному сбою обрушить весь запуск.

## Вспомогательные функции {#helper-functions}

- `createError(options)` — создаёт `TitanError` из
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — проверка с сужением типа для конкретного кода.
- `ensureError(value)` — приводит любое выброшенное значение к `TitanError`. Полезно для адаптеров, перехватывающих неизвестные значения.
- `toTitanError(error)` — преобразует нативный `Error` (или другой класс ошибок) в `TitanError`.
- `assert(condition, errorOrMessage)` — выбрасывает `TitanError`, если условие ложно (falsy). Сужает тип значения.

Для структурированной отчётности об эксплуатационных ошибках с удалением учётных данных вне ответов RPC модуль `@omnitron-dev/titan/diagnostics` экспортирует `describeError`, `redactDiagnosticText` и `sanitizeDiagnostic` наряду с контрактом `DiagnosticEvent` / `DiagnosticSink`. См. [Эксплуатационная диагностика](../../omnitron/diagnostics.md#one-transport-independent-contract).
