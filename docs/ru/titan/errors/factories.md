---
sidebar_position: 3
id: "ru/titan/errors/factories"
slug: "/ru/docs/titan/errors/factories"
title: "Фабрики ошибок"
description: "Пространства имён Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "ru"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Фабрики ошибок {#error-factories}

Фабрика — это функция, которая создаёт правильно типизированную ошибку `TitanError`
для типового сценария. Titan группирует фабрики в четыре пространства имён.

## `Errors` — общее пространство имён {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Фабрика                                          | Статус      | Код                   |
| ------------------------------------------------ | ----------- | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400         | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401         | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403         | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404         | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409         | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409         | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422         | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429         | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408         | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500         | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501         | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503         | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401         | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403         | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | различается | любой                 |

`Errors.validation(fields, options?)` принимает массив объектов
`{ field, message, code? }` (делегируя вызов
`ValidationError.fromFieldErrors`), а не строку сообщения.
`Errors.tooManyRequests` возвращает подкласс `RateLimitError`.

Каталог является исчерпывающим — актуальные методы смотрите
в исходном коде. Для кодов, у которых нет отдельной фабрики,
используйте `Errors.create(code, message, details)`.

## `NetronErrors` — для RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Оборачивает сбои транспортного уровня. Используется внутри Netron;
обычно вы перехватываете эти ошибки на клиенте, а не выбрасываете
их на сервере.

| Фабрика                                                               | Что означает                                                   |
| --------------------------------------------------------------------- | -------------------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                             | Сервис не найден                                               |
| `NetronErrors.methodNotFound(serviceId, method)`                      | У сервиса нет такого метода                                    |
| `NetronErrors.connectionFailed(transport, address, cause?)`           | Не удалось установить соединение                               |
| `NetronErrors.connectionTimeout(transport, address)`                  | Истекло время ожидания подключения                             |
| `NetronErrors.connectionClosed(transport, reason?)`                   | Соединение закрыто (корректное завершение)                     |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)`   | Соединение прервалось в процессе RPC (результат неизвестен)    |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`               | RPC-вызов превысил допустимое время ожидания                   |
| `NetronErrors.invalidRequest(reason, details?)`                       | Некорректный RPC-запрос                                        |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)`         | Сбои на уровне пира                                            |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Сбои на уровне потока                                     |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Ошибки сериализации / десериализации                          |

Каждая фабрика возвращает соответствующий подкласс `NetronError`
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — когда нужен подкласс `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Работает аналогично `Errors`, но создаёт экземпляры `HttpError`
(или его подклассов), благодаря чему работает проверка `instanceof HttpError`:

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

## `AuthErrors` — подклассы для аутентификации и авторизации {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Создаёт экземпляры `AuthError`, `PermissionError` или `RateLimitError`.
Используйте это пространство имён, когда на клиенте важна диспетчеризация по классу ошибки.

## Вспомогательные функции преобразования {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Преобразует любое выброшенное значение (нативный `Error`, строку, объект)
в `TitanError`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Полезно на границах системы, где вы не контролируете, что именно может быть выброшено.

### `ensureError(value)` {#ensureerrorvalue}

Приводит значение к `TitanError`. Работает так же, как `toTitanError`,
но с немного иной политикой для входных значений, не являющихся ошибками.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Выбрасывает `TitanError`, если условие ложно (falsy). Сужает тип
в ветке истинности:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Специализированный `assert` для null/undefined:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Специализированный `assert` с предикатом типа.

## Пользовательские фабрики проекта {#custom-project-factories}

Для предметно-ориентированных ошибок, которые повторяются в разных модулях,
оберните общие фабрики во вспомогательный модуль для конкретного домена:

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

Это стоит делать, когда одна и та же ошибка возникает в нескольких методах.
