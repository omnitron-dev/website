---
sidebar_position: 2
id: "ru/titan/errors/hierarchy"
slug: "/ru/docs/titan/errors/hierarchy"
title: "Иерархия ошибок"
description: "Классы, которые экспортирует фреймворк, и коды, классифицирующие суть ошибок."
locale: "ru"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "45ec27625108d0eb"
---

# Иерархия ошибок {#error-hierarchy}

Titan различает **классы** (типы JavaScript, которые можно проверять через
`instanceof`) и **коды** (значения перечисления `ErrorCode`, классифицирующие
исходную ошибку). Большинство ошибок являются экземплярами `TitanError` с
конкретным `ErrorCode`; некоторые имеют отдельные подклассы.

## Иерархия классов {#class-hierarchy}

```mermaid
classDiagram
  Error <|-- TitanError
  TitanError <|-- HttpError
  HttpError <|-- AuthError
  HttpError <|-- PermissionError
  HttpError <|-- RateLimitError
  TitanError <|-- AggregateError
  TitanError <|-- DomainError

  class TitanError {
    +code: ErrorCode | number
    +category: ErrorCategory
    +httpStatus: number
    +responseStatus?: number
    +details: object
    +context?: ErrorContext
    +correlationId?: string
    +traceId?: string
  }
  class HttpError { +httpStatus }
  class AuthError { 401 }
  class PermissionError { 403 }
  class RateLimitError { 429 }
  class AggregateError { +errors }
  class DomainError { +domainCode }
```

Это полное дерево классов.

Такие ошибки, как «не найдено» (404), «конфликт» (409), «ошибка валидации» (422),
**не** являются отдельными классами — это экземпляры `TitanError` с кодами
`code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT`, `ErrorCode.VALIDATION_ERROR`.
Для их выбрасывания используйте пространство имён `Errors`; на клиенте
различайте их с помощью `e.code === ErrorCode.X`.

При декодировании из HTTP-ответа `TitanError.responseStatus` фиксирует
фактический транспортный статус HTTP независимо от сопоставленного `httpStatus`
(он исключён из сетевых конвертов RPC, поэтому код в теле ответа не может
подделать транспортный статус, и проверяется методом `TitanError.isRetryable()`).

## Узкоспециализированные подклассы — когда важен тип класса {#the-narrow-subclasses--when-class-identity-matters}

Три подкласса выделены отдельно, поскольку им требуются дополнительные поля
сверх тех, что несёт `TitanError`:

### `AuthError` (401) {#autherror-401}

Сбой аутентификации. Содержит контекст, специфичный для аутентификации
(провайдер, причина, подсказки для клиента о том, как пройти повторную
аутентификацию).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Перехватывайте по `instanceof AuthError`, когда требуется специальная
обработка аутентификации (например, перенаправление на страницу входа). Третий
аргумент `options` передаёт `{ authType, realm }` для заголовка `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Сбой авторизации — вызывающая сторона известна, но ей не хватает нужной области
видимости (scope) или роли. Содержит отсутствующую возможность (capability) для
диагностики.

```typescript
import { PermissionError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new PermissionError('users:write scope required', undefined, {
  requiredPermission: 'users:write',
  userPermissions:    ['users:read'],
});

// Or use the static factory:
throw PermissionError.insufficientPermissions('users:write', ['users:read']);
```

### `RateLimitError` (429) {#ratelimiterror-429}

Ограничение частоты запросов. Содержит подсказку о времени повторной попытки:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` принимает `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` формирует соответствующие заголовки ответа
`X-RateLimit-*` / `Retry-After`. Для HTTP-ответов `429` и `503` функции
`parseHttpError` / `decodeHttpError` сохраняют большее из значений заголовка
`Retry-After` и `details.retryAfter`, а `TitanError.getRetryStrategy()`
учитывает этот нижний порог, возвращая `shouldRetry: false`, если требуемая
задержка некорректна или превышает `2_147_483_647` мс.

### `AggregateError` {#aggregateerror}

Несколько ошибок, объединённых в одну. Удобно, когда пакетная операция
завершается с частичными сбоями:

```typescript
import { AggregateError, toTitanError, type TitanError } from '@omnitron-dev/titan/errors';

const errors: TitanError[] = [];
for (const item of batch) {
  try {
    await this.processItem(item);
  } catch (e) {
    errors.push(toTitanError(e));
  }
}
if (errors.length > 0) {
  // Constructor is positional: (errors[], options?). Code is MULTIPLE_ERRORS (600),
  // message is auto-generated ("N errors occurred"); pass { deduplicate: true } to
  // collapse identical code+message pairs.
  throw new AggregateError(errors, { deduplicate: true });
}
```

Объединённые ошибки доступны в свойстве `.errors`, а однострочная сводка —
в `.summary`. `TitanError.aggregate(errors, opts?)` является эквивалентным
статическим сокращением.

### `DomainError` {#domainerror}

Базовый класс для проектных классов ошибок. Используйте вспомогательную
функцию `defineDomainCodes`, чтобы объявить типизированное пространство имён
кодов, а затем создавайте из него ошибки:

```typescript
import { defineDomainCodes, DomainError } from '@omnitron-dev/titan/errors';

// Code config keys are `status` (HTTP) + `message` (+ optional `retryable`).
const BillingCodes = defineDomainCodes('BILLING', {
  CARD_DECLINED:        { status: 402, message: 'Payment declined' },
  INSUFFICIENT_BALANCE: { status: 409, message: 'Insufficient balance' },
  FRAUD_DETECTED:       { status: 403, message: 'Fraudulent activity detected' },
});

// BillingCodes.CARD_DECLINED is the string 'BILLING_CARD_DECLINED'.
// DomainError takes { domainCode, httpStatus?, message, details? }.
throw new DomainError({
  domainCode: BillingCodes.CARD_DECLINED,
  httpStatus: 402,
  message:    'Card 4242 declined',
  details:    { last4: '4242', reason: 'do_not_honor' },
});
```

Для более богатой типизации фреймворк предоставляет вспомогательные функции
`createDomainErrorFactory`, `createSimpleDomainFactory`, `isDomainCode`,
`isDomainError`, `getDomainCode` — актуальные сигнатуры смотрите в исходном коде.

## Широкое применение `ErrorCode` {#the-wide-use-of-errorcode}

Для всего, что *не* входит в приведённое выше дерево классов, используйте
соответствующий `ErrorCode`:

| Статус | Код                        | Выброс через                       |
| ------ | -------------------------- | ---------------------------------- |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` или `new AuthError(...)` |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` или `new PermissionError(...)` |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)` |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)` |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` или `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (редко; обычно оборачивается фреймворком) |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`          |

Пространство имён `NetronErrors` охватывает сбои транспортного уровня:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Они создают соответствующий подкласс
`NetronError` (`ServiceNotFoundError`, `TransportError`, `RpcError`, …) с
нужным кодом.

## Различение ошибок на клиенте {#discrimination-on-the-client}

Поддерживаются два способа:

```typescript
import { TitanError, ErrorCode, AuthError, PermissionError, RateLimitError }
  from '@omnitron-dev/titan/errors';

catch (e) {
  // By class (works for the four subclasses above + DomainError)
  if (e instanceof AuthError)        return redirectToLogin();
  if (e instanceof PermissionError)  return showForbiddenScreen();
  if (e instanceof RateLimitError)   return backoff(e.details.retryAfter);

  // By code (for everything else)
  if (e instanceof TitanError) {
    switch (e.code) {
      case ErrorCode.NOT_FOUND:        return show404();
      case ErrorCode.CONFLICT:         return showConflict(e.details);
      case ErrorCode.VALIDATION_ERROR: return showFormErrors(e.details);
    }
  }

  // Unknown — re-throw
  throw e;
}
```

Используйте диспетчеризацию на основе классов, когда имеете дело с подклассом.
Для длинного хвоста вариантов `TitanError` используйте диспетчеризацию на основе
кодов.
