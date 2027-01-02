---
sidebar_position: 1
id: "ru/titan/errors/overview"
slug: "/ru/docs/titan/errors/overview"
title: "Ошибки"
description: "Типизированная система ошибок на основе TitanError, кодов состояния HTTP и фабрик, управляемых ErrorCode."
locale: "ru"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Ошибки {#errors}

Ошибки в Titan — это **значения**: экземпляры `TitanError` (или одного из
его узких подклассов), несущие код, статус в стиле HTTP, сообщение и
структурированный объект `details`. Они сериализуются через Netron с
сохранением своей идентичности.

Эта страница является отправной точкой. Подробнее см. в разделах:

- [Иерархия](./hierarchy.md) — все классы ошибок.
- [Фабрики](./factories.md) — пространства имён `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Классификация](./classification.md) — разделение ошибок для телеметрии и
  отказоустойчивости.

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

`ErrorCode` — это перечисление (enum), которое фреймворк использует для
классификации ошибок. Каждый код сопоставляется со следующими данными:

- Статус HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Значение `ErrorCategory` (ошибка клиента, ошибка сервера или временная ошибка).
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

## Выброс нужной ошибки {#throwing-the-right-error}

Идиоматичный способ выбросить ошибку — обратиться к пространству имён
`Errors`, предоставляющему короткие фабричные методы, которые создают
правильно типизированный `TitanError`:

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

- **`NetronErrors`** — специфичные для транспорта (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — когда вам нужен именно подкласс `HttpError`.
- **`AuthErrors`** — для подклассов `AuthError` и `PermissionError`
  (для `RateLimitError` используйте `Errors.tooManyRequests` /
  `HttpErrors.tooManyRequests`).

Полный список см. в разделе [Фабрики](./factories.md).

## Код состояния HTTP универсален {#the-http-status-code-is-universal}

Коды состояния служат мостом между любыми транспортами и любыми
фреймворками. Даже если вы обслуживаете запросы по WebSocket, ваша
ошибка несёт код состояния в стиле HTTP, чтобы клиент (или любой
middleware) мог выполнять маршрутизацию на его основе.

## На стороне клиента {#on-the-client}

Netron сохраняет `code`, `httpStatus`, `message` и `details` ошибки при
передаче по сети. Удалённые клиенты получают `TitanError` с сохранённой
полезной нагрузкой (при передаче через бинарные транспорты и
`@omnitron-dev/netron-browser` десериализованные из сети ошибки приходят
как `TitanError`; только `parseHttpError` в Node HTTP дополнительно
воссоздаёт `AuthError` для `401` и `RateLimitError` для `429` —
`PermissionError`, `DomainError` и `AggregateError` никогда не
воссоздаются как подклассы на удалённых клиентах):

```typescript
import { TitanError, ErrorCode, getDomainCode } from '@omnitron-dev/titan/errors';

try {
  await users.findById('missing');
} catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) {
    // e.details.resource === 'user', e.details.id === 'missing'
  }
}
```

На удалённых клиентах всегда различайте ошибки по `e instanceof TitanError`
вместе с `e.code` (или `getDomainCode(e)` для доменно-специфичных кодов).
Проверки `instanceof` для более узких подклассов (`AuthError`,
`PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`)
оставьте для перехвата внутри процесса (или для `401` / `429` в Node HTTP) —
см. [Иерархия](./hierarchy.md).

## Внутренние и доменные ошибки {#internal-vs-domain-errors}

Фреймворк различает две категории:

- **Доменные ошибки** — экземпляры `TitanError` (или его подклассов),
  выбрасываемые из вашей бизнес-логики. Видны клиенту. Клиент получает
  типизированную ошибку с нетронутым кодом, статусом и деталями.
- **Нативные и сторонние ошибки** — преобразуются через `toTitanError(error)`:
  - Ошибки валидации Zod становятся `400 BAD_REQUEST` со структурированным
    полем `issues`.
  - Коды PostgreSQL `SQLSTATE` `22xxx` становятся `400`, а `23xxx` — `409`
    (с замаскированными безопасными для клиента сообщениями).
  - Ошибки со свойствами `.status` / `.statusCode` сохраняют свой статус
    HTTP и сообщение.
  - Программные сбои (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), системные ошибки (`errno` / `syscall` / `ERR_*`) и
    прочие сбои базы данных маскируются под общие ответы
    `500 INTERNAL_ERROR`, чтобы внутренние детали и трассировки стека
    никогда не утекли наружу.
  - Обычный `new Error('...')` без этих маркеров становится
    `500 INTERNAL_ERROR`, сохраняя своё сообщение (поэтому никогда не
    подставляйте секреты или внутренние пути в сообщения обычных `Error`).

**Всегда выбрасывайте `TitanError` (через фабрику) для сбоев, которые
должны быть видны клиенту.** Обычный `throw new Error('user not found')`
превращается для вызывающей стороны в 500-ю ошибку без какой-либо
структуры, на которую можно опереться.

## Ошибки в хуках жизненного цикла {#errors-in-lifecycle-hooks}

Обработка сбоев зависит от фазы:

- **`onInit()` / `@PostConstruct` у eager-провайдера** — отклоняет
  `Application.create()` во время выполнения `eagerlyInitialize()` (все
  оставшиеся хуки, охватываемые `container.initialize()` в конце `start()`,
  логируют ошибки без прерывания запуска).
- **`onStart` модуля или приложения** — логирует сбойный модуль или хук,
  откатывает запущенные модули в обратном порядке, освобождает ресурсы
  контейнера и повторно выбрасывает ошибку из `Application.start()`.
- **`onStop` приложения** — повторно выбрасывает ошибку, если только не
  передан параметр `app.stop({ force: true })`.
- **`onStop` модуля и `onDestroy` провайдера** — логируются и изолируются
  во время корректного завершения работы (graceful shutdown), чтобы
  оставшиеся хуки очистки всё равно выполнились (`app.stop({ graceful: false })`
  без `force: true` повторно выбрасывает ошибки `onStop` модуля).

Для условий в `onStart` модуля (или `app.onStart`), допускающих повторную
попытку, используйте вспомогательную функцию `computeBackoff` из
`@omnitron-dev/titan/utils` с собственным циклом повторов. Не позволяйте
временному сбою обрушить весь запуск.

## Вспомогательные функции {#helper-functions}

- `createError(options)` — создаёт `TitanError` из
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — возвращает обычный `boolean`, проверяя,
  несёт ли `error` указанный `code` (не сужает тип `error` как TypeScript
  type guard).
- `ensureError(value)` — приводит любое выброшенное значение к
  `TitanError`. Полезно для адаптеров, перехватывающих неизвестные значения.
- `toTitanError(error)` — преобразует нативный `Error` (или другой класс
  ошибки) в `TitanError`.
- `assert(condition, errorOrMessage)` — выбрасывает `TitanError`, если
  условие ложно. Сужает тип значения.

Для структурированного отчёта об операционных ошибках со скрытием учётных
данных вне ответов RPC модуль `@omnitron-dev/titan/diagnostics` экспортирует
`describeError`, `redactDiagnosticText` и `sanitizeDiagnostic` наряду с
контрактом `DiagnosticEvent` / `DiagnosticSink`. См.
[Операционная диагностика](../../omnitron/diagnostics.md#one-transport-independent-contract).
