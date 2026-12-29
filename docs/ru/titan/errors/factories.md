---
sidebar_position: 3
id: "ru/titan/errors/factories"
slug: "/ru/docs/titan/errors/factories"
title: "Фабрики ошибок"
description: "Пространства имён Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "ru"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Фабрики ошибок {#error-factories}

Фабрика — это функция, создающая корректно типизированный экземпляр `TitanError`
для типового сценария. Titan группирует фабрики в четыре пространства имён.

## `Errors` — общее пространство имён {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Фабрика                                          | Статус    | Код                   |
| ------------------------------------------------ | --------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400       | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401       | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403       | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404       | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409       | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409       | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422       | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429       | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408       | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500       | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501       | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503       | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401       | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403       | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | различный | любой                 |

Функция `Errors.validation(fields, options?)` принимает массив объектов
`{ field, message, code? }` (делегируя вызов
`ValidationError.fromFieldErrors`), а не строку сообщения.
Фабрика `Errors.tooManyRequests` возвращает подкласс `RateLimitError`.

Перечень исчерпывающий — актуальный список методов проверяйте в исходном
коде. Для кодов, у которых нет отдельной фабрики, используйте
`Errors.create(code, message, details)`.

## `NetronErrors` — ошибки уровня RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Оборачивает сбои транспортного уровня. Используется внутри Netron;
как правило, вы перехватываете такие ошибки на клиенте, а не выбрасываете
их на сервере.

| Фабрика                                                                                      | Что означает                                                        |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                                                    | Сервис не найден                                                    |
| `NetronErrors.methodNotFound(serviceId, method)`                                             | В сервисе отсутствует указанный метод                               |
| `NetronErrors.connectionFailed(transport, address, cause?)`                                  | Не удалось установить соединение                                    |
| `NetronErrors.connectionTimeout(transport, address)`                                         | Истекло время ожидания подключения                                  |
| `NetronErrors.connectionClosed(transport, reason?)`                                          | Соединение закрыто (штатное завершение)                             |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`                          | Соединение оборвалось посреди RPC-вызова (результат неизвестен)     |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`                                      | RPC-вызов превысил установленный лимит времени                      |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)`                     | Некорректный формат RPC-запроса или ответа                          |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)`      | Сбои на уровне пира                                                 |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Сбои на уровне потока                                            |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)`                       | Ошибки сериализации или десериализации                              |

Каждая фабрика возвращает соответствующий подкласс `NetronError`
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — когда нужен подкласс `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Работает аналогично `Errors`, но создаёт экземпляры `HttpError` (или его
подклассов), чтобы работала проверка `instanceof HttpError`:

```typescript
import { HttpErrors, HttpError } from '@omnitron-dev/titan/errors';

try {
  const user = await users.findById(userId);
  if (!user) throw HttpErrors.notFound('User not found', { userId });
} catch (e) {
  if (e instanceof HttpError) {
    console.log(e.httpStatus);
  }
  throw e;
}
```

Пространство имён `HttpErrors` также предоставляет
`HttpErrors.fromStatus(status, message?, details?)` и
`HttpErrors.tooManyRequests(retryAfter?)` (возвращающий `RateLimitError`).

## `AuthErrors` — подклассы для аутентификации {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Предоставляет `bearerTokenRequired`, `invalidToken`, `tokenExpired` (создающие
`AuthError`) и `insufficientPermissions` (создающий `PermissionError`). Для
`RateLimitError` используйте `Errors.tooManyRequests` или `HttpErrors.tooManyRequests`.

## Вспомогательные функции преобразования {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Преобразует любое выброшенное значение (нативный `Error`, строку, объект) в
`TitanError`, классифицируя ошибки Zod (`400`), коды PostgreSQL `SQLSTATE` `22xxx`
(`400`) / `23xxx` (`409`), ошибки со статусом HTTP (`.status` / `.statusCode`),
а также маскируя программные, системные и прочие ошибки базы данных под обобщённые
ошибки `500`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Полезно на границах системы, где вы не контролируете, что именно может быть выброшено.

### `ensureError(value)` {#ensureerrorvalue}

Приводит значение к `TitanError`. В отличие от `toTitanError`, `ensureError`
всегда оборачивает обычный `Error` как `500 INTERNAL_ERROR` с его исходным сообщением
(без сопоставления Zod / SQLSTATE и маскирования сбоев).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Выбрасывает `TitanError`, если условие ложно (передача обычной строки сообщения
выбрасывает `500 INTERNAL_ERROR`; для конкретного кода статуса передайте экземпляр
`TitanError`). Сужает тип в ветке истинности:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Специализированный `assert` для проверки на null/undefined — обратите внимание, что он
выбрасывает `500 INTERNAL_ERROR` (а не `404`), поэтому для клиентских ошибок 404 используйте
`if (!user) throw Errors.notFound(...)` или `assert(user != null, Errors.notFound('user', id))`:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Специализированный `assert` с предикатом типа (выбрасывает `400 BAD_REQUEST` при
несоответствии).

Дополнительные утилиты обработки ошибок, экспортируемые из `@omnitron-dev/titan/errors`,
включают `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher` и
`documentContractErrors`. (Обратите внимание, что `@omnitron-dev/titan/errors` также
экспортирует облегчённый класс `CircuitBreaker<T>`, который отличается от полнофункционального
`CircuitBreaker` с генерацией событий из `@omnitron-dev/titan/utils`.)

## Пользовательские фабрики проекта {#custom-project-factories}

Для предметных ошибок, повторяющихся в разных модулях, оберните
общие фабрики в хелпер для конкретного домена:

```typescript
// users/errors.ts
import { Errors } from '@omnitron-dev/titan/errors';

export const usersErrors = {
  notFound:   (id: string)    => Errors.notFound('user', id),
  emailTaken: (email: string) => Errors.alreadyExists('user', email),
  inactive:   (id: string)    => Errors.conflict('user inactive', { userId: id }),
};
```

```typescript
// users/users.service.ts
import { usersErrors } from './errors.js';

throw usersErrors.notFound(id);
```

Это стоит делать, когда одна и та же ошибка встречается сразу в нескольких методах.
