---
sidebar_position: 3
id: "uk/titan/errors/factories"
slug: "/uk/docs/titan/errors/factories"
title: "Фабрики помилок"
description: "Простори імен Errors, NetronErrors, HttpErrors та AuthErrors."
locale: "uk"
canonicalId: "titan/errors/factories"
canonicalSha256: "9ce69ab9ce11fa4b"
---

# Фабрики помилок {#error-factories}

Фабрика — це функція, яка створює правильно типізовану помилку `TitanError`
для типового сценарію. Titan групує фабрики у чотири простори імен.

## `Errors` — загальний простір імен {#errors--the-general-namespace}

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
| `Errors.create(code, message, details?)`         | різний    | будь-який             |

`Errors.validation(fields, options?)` приймає масив об'єктів
`{ field, message, code? }` (делегуючи виклик до
`ValidationError.fromFieldErrors`), а не рядок повідомлення.
`Errors.tooManyRequests` повертає підклас `RateLimitError`.

Каталог є вичерпним — найновіші методи перевіряйте у вихідному коді.
Для кодів, які не мають окремої фабрики, використовуйте
`Errors.create(code, message, details)`.

## `NetronErrors` — специфічні для RPC {#netronerrors--rpc-specific}

```typescript
import { NetronErrors } from '@omnitron-dev/titan/errors';
```

Обгортає збої транспортного рівня. Використовується внутрішньо в Netron;
зазвичай ви перехоплюєте такі помилки на клієнті, а не викидаєте їх на
сервері.

| Фабрика                                                       | Що означає                                  |
| ------------------------------------------------------------- | ------------------------------------------- |
| `NetronErrors.serviceNotFound(serviceId)`                     | Такого сервісу не існує                     |
| `NetronErrors.methodNotFound(serviceId, method)`              | У сервісі немає такого методу               |
| `NetronErrors.connectionFailed(transport, address, cause?)`   | Не вдалося встановити з'єднання             |
| `NetronErrors.connectionTimeout(transport, address)`          | Час очікування спроби з'єднання вичерпано   |
| `NetronErrors.connectionClosed(transport, reason?)`           | З'єднання закрито (коректне завершення)     |
| `NetronErrors.transportLost(transport, peerId, packetId?, reason?)` | З'єднання зникло посеред RPC-виклику (результат невідомий) |
| `NetronErrors.rpcTimeout(serviceId, method, timeoutMs)`       | RPC-виклик перевищив встановлений дедлайн   |
| `NetronErrors.invalidRequest(reason, details?)` / `invalidResponse(...)` | Некоректний формат RPC-запиту або відповіді |
| `NetronErrors.peerNotFound(peerId)` / `peerDisconnected(...)` / `peerUnauthorized(...)` | Збої на рівні вузла (peer) |
| `NetronErrors.streamClosed(streamId, reason?)` / `streamBackpressure(...)` / `streamError(...)` | Збої на рівні потоку (stream) |
| `NetronErrors.serializeEncode(value, cause?)` / `serializeDecode(...)` | Помилки серіалізації або десеріалізації |

Кожна з них повертає відповідний підклас `NetronError`
(`ServiceNotFoundError`, `TransportError`, `TransportLostError`,
`RpcError`, `PeerError`, `StreamError`, `SerializationError`).

## `HttpErrors` — коли потрібен підклас `HttpError` {#httperrors--when-you-need-an-httperror-subclass}

```typescript
import { HttpErrors } from '@omnitron-dev/titan/errors';
```

Працює подібно до `Errors`, але створює екземпляри `HttpError` (або його
підкласів), щоб працювала перевірка `instanceof HttpError`:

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

`HttpErrors` також надає `HttpErrors.fromStatus(status, message?, details?)`
і `HttpErrors.tooManyRequests(retryAfter?)` (повертає `RateLimitError`).

## `AuthErrors` — підкласи для автентифікації {#autherrors--auth-specific-subclasses}

```typescript
import { AuthErrors } from '@omnitron-dev/titan/errors';
```

Надає `bearerTokenRequired`, `invalidToken`, `tokenExpired` (створюють
`AuthError`) та `insufficientPermissions` (створює `PermissionError`). Для
`RateLimitError` використовуйте `Errors.tooManyRequests` або `HttpErrors.tooManyRequests`.

## Допоміжні функції перетворення {#conversion-helpers}

### `toTitanError(error)` {#totitanerrorerror}

Перетворює будь-яке викинуте значення (нативний `Error`, рядок, об'єкт) у
`TitanError`, класифікуючи помилки Zod (`400`), PostgreSQL `SQLSTATE` `22xxx`
(`400`) / `23xxx` (`409`), помилки HTTP-статусу (`.status` / `.statusCode`),
а також маскуючи програмні, системні та інші помилки бази даних як загальні `500`:

```typescript
try {
  await someThirdPartyCall();
} catch (e) {
  throw toTitanError(e);
}
```

Корисно на межах системи, де ви не контролюєте, що саме може бути викинуто.

### `ensureError(value)` {#ensureerrorvalue}

Приводить значення до `TitanError`. На відміну від `toTitanError`, `ensureError`
завжди обгортає звичайний `Error` як `500 INTERNAL_ERROR` з його вихідним повідомленням
(без зіставлення Zod / SQLSTATE та маскування збоїв).

### `assert(condition, errorOrMessage, details?)` {#assertcondition-errorormessage-details}

Викидає `TitanError`, якщо умова хибна (falsy) (передання звичайного рядкового
повідомлення викидає `500 INTERNAL_ERROR`; передайте екземпляр `TitanError` для
конкретного статус-коду). Звужує тип у гілці істинності:

```typescript
import { assert, Errors } from '@omnitron-dev/titan/errors';

function process(input: Input | null) {
  assert(input !== null, Errors.badRequest('input required'));
  // input is `Input` here, not `Input | null`.
}
```

### `assertDefined(value, message)` {#assertdefinedvalue-message}

Спеціалізований `assert` для null/undefined — зверніть увагу, що він викидає
`500 INTERNAL_ERROR` (а не `404`), тому для клієнтських відповідей 404
використовуйте `if (!user) throw Errors.notFound(...)` або
`assert(user != null, Errors.notFound('user', id))`:

```typescript
import { assertDefined } from '@omnitron-dev/titan/errors';

const config = registry.get('primary');
assertDefined(config, 'primary config missing');
// `config` is narrowed to non-null / non-undefined.
```

### `assertType(value, predicate, message)` {#asserttypevalue-predicate-message}

Спеціалізований `assert` із предикатом типу (викидає `400 BAD_REQUEST` у разі
невідповідності).

Серед додаткових утиліт обробки помилок, які експортуються з `@omnitron-dev/titan/errors`,
є `tryAsync`, `trySync`, `handleError`, `ErrorHandlerChain`,
`createErrorBoundary`, `retryWithBackoff`, `ErrorLogger`, `ErrorMatcher` та
`documentContractErrors`. (Зауважте, що `@omnitron-dev/titan/errors` також експортує
полегшений клас `CircuitBreaker<T>`, який відрізняється від повноцінного
`CircuitBreaker` із підтримкою подій у `@omnitron-dev/titan/utils`.)

## Власні фабрики проєкту {#custom-project-factories}

Для доменно-специфічних помилок, які повторюються в різних модулях, обгорніть
загальні фабрики в допоміжний модуль для конкретного домену:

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

Це варто робити, коли та сама помилка зустрічається в кількох методах.
