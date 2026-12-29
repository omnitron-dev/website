---
sidebar_position: 2
id: "uk/titan/errors/hierarchy"
slug: "/uk/docs/titan/errors/hierarchy"
title: "Ієрархія помилок"
description: "Класи, які експортує фреймворк, — і коди, що класифікують їхню суть."
locale: "uk"
canonicalId: "titan/errors/hierarchy"
canonicalSha256: "45ec27625108d0eb"
---

# Ієрархія помилок {#error-hierarchy}

Titan розрізняє **класи** (типи JavaScript, які можна перевірити через
`instanceof`) та **коди** (значення переліку `ErrorCode`, що
класифікують базову помилку). Більшість помилок є екземплярами
`TitanError` із певним `ErrorCode`; лише кілька мають окремі
підкласи.

## Ієрархія класів {#class-hierarchy}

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

Це повне дерево класів.

Такі помилки, як «не знайдено» (404), «конфлікт» (409), «помилка валідації» (422)
**не є** окремими класами — це екземпляри `TitanError`
зі значеннями `code: ErrorCode.NOT_FOUND`, `ErrorCode.CONFLICT`,
`ErrorCode.VALIDATION_ERROR`. Використовуйте простір імен `Errors`, щоб викидати
їх, і `e.code === ErrorCode.X`, щоб розрізняти на клієнті.

Під час декодування з HTTP-відповіді `TitanError.responseStatus` фіксує
фактичний транспортний HTTP-статус незалежно від зіставленого `httpStatus` (він
виключається з дротових конвертів RPC, щоб код у тілі не міг підробити транспортний статус,
і перевіряється методом `TitanError.isRetryable()`).

## Вузькоспеціалізовані підкласи — коли важлива ідентичність класу {#the-narrow-subclasses--when-class-identity-matters}

Три підкласи виділені окремо, оскільки їм потрібні додаткові поля понад те,
що містить `TitanError`:

### `AuthError` (401) {#autherror-401}

Помилка автентифікації. Містить контекст автентифікації (провайдер,
причину, підказки для клієнта щодо того, як пройти повторну автентифікацію).

```typescript
import { AuthError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new AuthError('session expired', { reason: 'token_expired', refreshable: true });

// Or use a static factory:
throw AuthError.tokenExpired();
throw AuthError.bearerTokenRequired('api');
throw AuthError.invalidToken('signature mismatch');
```

Перехоплюйте за допомогою `instanceof AuthError`, коли потрібна спеціальна
обробка автентифікації (наприклад, перенаправлення на сторінку входу). Третій аргумент `options`
містить `{ authType, realm }` для заголовка `WWW-Authenticate`.

### `PermissionError` (403) {#permissionerror-403}

Помилка авторизації — клієнт відомий, але йому бракує потрібної області дії (scope) або
ролі. Містить відсутню можливість (capability) для діагностики.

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

Обмеження частоти запитів. Містить підказку про час очікування перед повтором:

```typescript
import { RateLimitError } from '@omnitron-dev/titan/errors';

// Constructor is positional: (message?, details?, options?)
throw new RateLimitError('too many requests', undefined, { retryAfter: 60 }); // seconds

// Or, most commonly, via the factory:
import { Errors } from '@omnitron-dev/titan/errors';
throw Errors.tooManyRequests(60);
```

`options` приймає `{ limit, remaining, resetTime, retryAfter }`;
`getRateLimitHeaders()` формує відповідні заголовки відповіді `X-RateLimit-*` /
`Retry-After`. Для відповідей HTTP `429` і `503`
`parseHttpError` / `decodeHttpError` зберігають більше значення із заголовка `Retry-After`
та `details.retryAfter`, а `TitanError.getRetryStrategy()` дотримується
цього мінімального порогу, повертаючи `shouldRetry: false`, якщо необхідна затримка
некоректна або перевищує `2_147_483_647` мс.

### `AggregateError` {#aggregateerror}

Кілька помилок, об'єднаних в одну. Корисно, коли пакетна операція
завершується частковим збоєм:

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

Згруповані помилки доступні у властивості `.errors`, а однорядковий опис —
у `.summary`. `TitanError.aggregate(errors, opts?)` є еквівалентним
статичним скороченням.

### `DomainError` {#domainerror}

Базовий клас для класів помилок, специфічних для проєкту. Використовуйте допоміжну
функцію `defineDomainCodes`, щоб оголосити типізований простір імен кодів, а потім створюйте помилки з нього:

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

Фреймворк надає допоміжні функції `createDomainErrorFactory`,
`createSimpleDomainFactory`, `isDomainCode`, `isDomainError`,
`getDomainCode` для точнішої типізації — актуальні сигнатури дивіться у вихідному коді.

## Широке використання `ErrorCode` {#the-wide-use-of-errorcode}

Для всього, що *не* входить до наведеного вище дерева класів, використовуйте відповідний
`ErrorCode`:

| Статус | Код                        | Як викинути                                                        |
| ------ | -------------------------- | ------------------------------------------------------------------ |
| 400    | `BAD_REQUEST`              | `Errors.badRequest(...)`                                           |
| 401    | `UNAUTHORIZED`             | `Errors.unauthorized(...)` або `new AuthError(...)`                |
| 403    | `FORBIDDEN`                | `Errors.forbidden(...)` або `new PermissionError(...)`             |
| 404    | `NOT_FOUND`                | `Errors.notFound(resource, id?)`                                   |
| 409    | `CONFLICT`                 | `Errors.conflict(...)` / `Errors.alreadyExists(...)`               |
| 422    | `VALIDATION_ERROR`         | `Errors.validation(fields, opts?)`                                 |
| 429    | `TOO_MANY_REQUESTS`        | `Errors.tooManyRequests(retryAfter?)` або `new RateLimitError(...)` |
| 500    | `INTERNAL_ERROR`           | `Errors.internal(...)` (рідко; зазвичай фреймворк обгортає сам)    |
| 503    | `SERVICE_UNAVAILABLE`      | `Errors.unavailable(...)`                                          |

Простір імен `NetronErrors` охоплює транспортні збої:
`serviceNotFound`, `methodNotFound`, `connectionFailed`,
`connectionTimeout`, `connectionClosed`, `transportLost`,
`peerNotFound`, `rpcTimeout`, `invalidRequest`, `streamClosed`,
`serializeEncode`/`serializeDecode`. Вони створюють відповідний
підклас `NetronError` (`ServiceNotFoundError`, `TransportError`,
`RpcError`, …) із потрібним кодом.

## Розрізнення помилок на клієнті {#discrimination-on-the-client}

Є два способи, обидва підтримуються:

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

Використовуйте диспетчеризацію на основі класів, коли маєте справу з підкласом. Використовуйте диспетчеризацію
на основі кодів для решти варіантів `TitanError`.
