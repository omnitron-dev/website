---
sidebar_position: 1
id: "ru/titan/errors/overview"
slug: "/ru/docs/titan/errors/overview"
title: "Ошибки"
description: "Типизированная система ошибок на базе TitanError, HTTP-кодов состояния и фабрик на основе ErrorCode."
locale: "ru"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Ошибки {#errors}

Ошибки в Titan — это **значения**: экземпляры `TitanError` (или одного
из его узкоспециализированных подклассов), содержащие код, HTTP-подобный
статус, сообщение и структурированный объект `details`. Они сериализуются
через Netron с сохранением своей идентичности.

Эта страница является отправной точкой. Подробнее в разделах:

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

Три причины, по которым он наследуется от встроенного `Error`:

- `instanceof Error` корректно работает со сторонними инструментами.
- Сохраняется свойство `stack`.
- Асинхронные трассировки стека в современном Node подключаются естественным образом.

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

`ErrorCode` — это перечисление, которое фреймворк использует для
классификации ошибок. Каждый код сопоставляется со следующими параметрами:

- HTTP-статус (400, 401, 404, 422, 429, 500, 503, …).
- `ErrorCategory` (клиентская ошибка, серверная ошибка или временная ошибка).
- Сообщение по умолчанию.
- Рекомендация для политики повторных попыток.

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

Идиоматичный способ выброса ошибки — через пространство имён `Errors`:
короткие фабричные методы, возвращающие правильно типизированный `TitanError`:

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

- **`NetronErrors`** — транспортно-специфичные (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — когда вам нужен именно подкласс `HttpError`.
- **`AuthErrors`** — для подклассов `AuthError` и `PermissionError`
  (для `RateLimitError` используйте `Errors.tooManyRequests` /
  `HttpErrors.tooManyRequests`).

Полный список методов см. в разделе [Фабрики](./factories.md).

## HTTP-код состояния универсален {#the-http-status-code-is-universal}

Коды состояния служат мостом между любыми транспортами и фреймворками.
Даже если вы обслуживаете запросы по WebSocket, ошибка несёт HTTP-подобный
код состояния, чтобы клиент (или любой middleware) мог выполнить на его
основе маршрутизацию.

## На стороне клиента {#on-the-client}

Netron сохраняет код ошибки, статус и детали при передаче по сети.
Клиент получает `TitanError` (или соответствующий подкласс) с тем же
содержимым:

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

Для различения по классам проверяйте принадлежность к более узким классам
ошибок (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`,
`AggregateError`, `DomainError`) — см. [Иерархия](./hierarchy.md).

## Внутренние и доменные ошибки {#internal-vs-domain-errors}

Фреймворк различает две категории ошибок:

- **Доменные ошибки** — экземпляры `TitanError` (или его подклассов),
  выбрасываемые из вашей бизнес-логики. Они видны клиенту: клиент получает
  типизированную ошибку с нетронутыми кодом, статусом и деталями.
- **Нативные / сторонние ошибки** — преобразуются с помощью `toTitanError(error)`:
  - Ошибки валидации Zod становятся `400 BAD_REQUEST` со структурированным полем `issues`.
  - Коды PostgreSQL `SQLSTATE` `22xxx` преобразуются в `400`, а `23xxx` — в `409`
    (с безопасными замаскированными сообщениями для клиента).
  - Ошибки со свойствами `.status` / `.statusCode` сохраняют свой HTTP-статус и
    сообщение.
  - Программные сбои (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), системные ошибки (`errno` / `syscall` / `ERR_*`) и прочие
    сбои баз данных маскируются как общие ответы `500 INTERNAL_ERROR`, чтобы
    внутренние детали и трассировки стека никогда не утекли наружу.
  - Обычный `new Error('...')` без этих признаков становится `500 INTERNAL_ERROR`
    с сохранением сообщения (поэтому никогда не подставляйте секреты или
    внутренние пути в сообщения обычных `Error`).

**Для сбоев, которые должны быть видны клиенту, всегда выбрасывайте `TitanError`
(через фабрику).** Обычный `throw new Error('user not found')` вернёт
вызывающей стороне статус 500 без какой-либо структуры, на которую можно опереться.

## Ошибки в хуках жизненного цикла {#errors-in-lifecycle-hooks}

Хук жизненного цикла, выбросивший ошибку, прерывает соответствующую фазу.
Ошибка логируется с именем отказавшего провайдера или модуля и либо
пробрасывается дальше из `Application.start()` (для `onInit` провайдера или
`onStart` модуля / приложения), либо логируется и изолируется (для `onStop`
модуля / приложения или `onDestroy` провайдера).

Для ситуаций, допускающих повторные попытки в `onStart` модуля (или
`app.onStart`), используйте вспомогательную функцию `computeBackoff` из
`@omnitron-dev/titan/utils` в собственном цикле повторов. Не позволяйте
временному сбою обрушить весь запуск.

## Вспомогательные функции {#helper-functions}

- `createError(options)` — создаёт `TitanError` из
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — возвращает обычный `boolean`, проверяя,
  несёт ли `error` указанный `code` (не сужает тип `error` как TypeScript type guard).
- `ensureError(value)` — преобразует любое выброшенное значение в
  `TitanError`. Полезно для адаптеров, перехватывающих неизвестные значения.
- `toTitanError(error)` — преобразует нативный `Error` (или другой
  класс ошибок) в `TitanError`.
- `assert(condition, errorOrMessage)` — выбрасывает `TitanError`, если
  условие ложно. Сужает тип значения.

Для структурированной отчётности об операционных ошибках с удалением
учётных данных за пределами RPC-ответов пакет `@omnitron-dev/titan/diagnostics`
экспортирует `describeError`, `redactDiagnosticText` и `sanitizeDiagnostic`
наряду с контрактом `DiagnosticEvent` / `DiagnosticSink`. См.
[Операционная диагностика](../../omnitron/diagnostics.md#one-transport-independent-contract).
