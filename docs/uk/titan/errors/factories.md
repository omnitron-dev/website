---
sidebar_position: 3
id: "uk/titan/errors/factories"
slug: "/uk/docs/titan/errors/factories"
title: "Фабрики помилок"
description: "Простори імен Errors / NetronErrors / HttpErrors / AuthErrors."
locale: "uk"
canonicalId: "titan/errors/factories"
canonicalSha256: "aff9751fb130d35f"
---

# Фабрики помилок {#error-factories}

Фабрика — це функція, яка створює коректно типізовану помилку `TitanError`
для типового сценарію. Titan групує фабрики у чотири простори імен.

## `Errors` — загальний простір імен {#errors--the-general-namespace}

```typescript
import { Errors } from '@omnitron-dev/titan/errors';
```

| Фабрика                                          | Статус | Код                   |
| ------------------------------------------------ | ------ | --------------------- |
| `Errors.badRequest(message?, details?)`          | 400    | `BAD_REQUEST`         |
| `Errors.unauthorized(message?, details?)`        | 401    | `UNAUTHORIZED`        |
| `Errors.forbidden(message?, details?)`           | 403    | `FORBIDDEN`           |
| `Errors.notFound(resource, id?)`                 | 404    | `NOT_FOUND`           |
| `Errors.conflict(message, details?)`             | 409    | `CONFLICT`            |
| `Errors.alreadyExists(resource, identifier?)`    | 409    | `CONFLICT`            |
| `Errors.validation(fields, options?)`            | 422    | `VALIDATION_ERROR`    |
| `Errors.tooManyRequests(retryAfter?)`            | 429    | `TOO_MANY_REQUESTS`   |
| `Errors.timeout(operation, timeoutMs)`           | 408    | `REQUEST_TIMEOUT`     |
| `Errors.internal(message?, cause?)`              | 500    | `INTERNAL_ERROR`      |
| `Errors.notImplemented(feature)`                 | 501    | `NOT_IMPLEMENTED`     |
| `Errors.unavailable(service, reason?)`           | 503    | `SERVICE_UNAVAILABLE` |
| `Errors.invalidCredentials(message?)`            | 401    | `UNAUTHORIZED`        |
| `Errors.permissionDenied(permission)`            | 403    | `FORBIDDEN`           |
| `Errors.create(code, message, details?)`         | різний | будь-який             |

`Errors.validation(fields, options?)` приймає масив
`{ field, message, code? }` (делегуючи виклик до
`ValidationError.fromFieldErrors`), а не рядок повідомлення.
`Errors.tooManyRequests` повертає підклас `RateLimitError`.

Каталог є вичерпним — актуальний список методів дивіться у вихідному коді.
Використовуйте `Errors.create(code, message, details)` для кодів, які
не мають окремої фабрики.

## `NetronErrors` — специфічні для RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Огортає збої транспортного рівня. Використовується всередині Netron; зазвичай
ви перехоплюєте ці помилки на клієнті, а не викидаєте їх на сервері.

| Фабрика                                                       | Що вона позначає                                   |
| ------------------------------------------------------------- | -------------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | Сервіс не знайдено                                 |
| `NetronErrors.methodNotFound(serviceId, method)`              | Метод на сервісі не знайдено                       |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Не вдалося встановити з'єднання                    |
| `NetronErrors.connectionTimeout(transport, address)`          | Час очікування спроби з'єднання вичерпано          |
| `NetronErrors.connectionClosed(transport, reason?)`           | З'єднання закрито (коректне завершення)            |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | З'єднання зникло посеред RPC (результат невідомий) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | Виклик RPC перевищив встановлений дедлайн          |
| `NetronErrors.invalidRequest(reason, details?)`               | Некоректно сформований RPC-запит                   |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` | Збої на рівні вузла (peer)                         |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` | Збої на рівні потоку                  |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Помилки (де)серіалізації                 |

Кожна фабрика повертає відповідний підклас `NetronError`
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — коли потрібен підклас `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Працює подібно до `Errors`, але створює екземпляри `HttpError` (або його
підкласів), завдяки чому працює перевірка `instanceof HttpError`:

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

## `AuthErrors` — підкласи для автентифікації та авторизації {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Створює екземпляри `AuthError`, `PermissionError` або `RateLimitError`.
Використовуйте, коли на клієнті важлива диспетчеризація за класом помилки.

## Допоміжні функції перетворення {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Перетворює будь-яке викинуте значення (нативний `Error`, рядок, об'єкт) на
`TitanError`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Корисно на межах системи, де ви не контролюєте, що саме може бути викинуто.

### `ensureError(value)` {#ensureerrorvalue}

Приводить значення до `TitanError`. Працює так само, як `toTitanError`, але
має дещо іншу політику для вхідних даних, які не є помилками.

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Викидає `TitanError`, якщо умова є хибною (falsy). Звужує тип у гілці
істинності:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Спеціалізований `assert` для значень null/undefined:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const user = await this.repo.findById(id);
assertDefined(user, 'user not found');
// `user` is `User`, not `User | undefined`.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Спеціалізований `assert` із предикатом типу.

## Власні фабрики проєкту {#custom-project-factories}

Для доменно-специфічних помилок, які повторюються у різних модулях, обгорніть
загальні фабрики у допоміжний модуль для конкретного домену:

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

Це варто робити, коли одна й та сама помилка трапляється у кількох методах.
