---
sidebar_position: 1
id: "uk/titan/errors/overview"
slug: "/uk/docs/titan/errors/overview"
title: "Помилки"
description: "Типізована система помилок, побудована на основі TitanError, HTTP-кодів стану та фабрик на базі ErrorCode."
locale: "uk"
canonicalId: "titan/errors/overview"
canonicalSha256: "4232f2fd219eb592"
---

# Помилки {#errors}

Помилки в Titan — це **значення**: екземпляри `TitanError` (або одного з його вузьких підкласів), що містять код, статус у стилі HTTP, повідомлення та структурований об'єкт `details`. Вони серіалізуються через Netron зі збереженням своєї ідентичності.

Ця сторінка є вступною точкою. Детальніше:

- [Ієрархія](./hierarchy.md) — усі класи помилок.
- [Фабрики](./factories.md) — простори імен `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Класифікація](./classification.md) — розподіл помилок для
  телеметрії та відмовостійкості.

## Базовий клас — `TitanError` {#the-base-class--titanerror}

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

Три причини, чому він успадковується від нативного `Error`:

- `instanceof Error` забезпечує сумісність зі сторонніми інструментами.
- Властивість `stack` зберігається.
- Асинхронні трасування стека в сучасному Node прикріплюються природним чином.

Створюється безпосередньо, коли жодна фабрика не підходить:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — універсальний словник {#errorcode--the-universal-vocabulary}

`ErrorCode` — це перелік (enum), який фреймворк використовує для класифікації помилок. Кожен код відповідає таким параметрам:

- HTTP-статус (400, 401, 404, 422, 429, 500, 503, …).
- `ErrorCategory` (клієнтська помилка, серверна помилка або тимчасова помилка).
- Повідомлення за замовчуванням.
- Підказка щодо політики повторних спроб.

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

## Викидання правильної помилки {#throwing-the-right-error}

Ідіоматичний спосіб викинути помилку — скористатися простором імен `Errors`, який містить короткі фабричні методи, що створюють належним чином типізований `TitanError`:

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

Простір імен `Errors` має методи для кожного поширеного випадку:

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

Інші простори імен:

- **`NetronErrors`** — специфічні для транспорту (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — коли вам потрібен саме підклас `HttpError`.
- **`AuthErrors`** — для підкласів `AuthError` та `PermissionError`
  (для `RateLimitError` використовуйте `Errors.tooManyRequests` /
  `HttpErrors.tooManyRequests`).

Повний перелік дивіться в розділі [Фабрики](./factories.md).

## Код стану HTTP є універсальним {#the-http-status-code-is-universal}

Коди стану — це міст між кожним транспортом і кожним фреймворком. Навіть якщо ви обслуговуєте запити через WebSocket, ваша помилка містить код стану в стилі HTTP, щоб клієнт (або будь-яке проміжне ПЗ) міг маршрутизувати обробку на його основі.

## На клієнті {#on-the-client}

Netron зберігає код помилки, статус та деталі під час передачі мережею. Клієнт отримує `TitanError` (або відповідний підклас) з тим самим корисним навантаженням:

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

Для розрізнення за класами перевіряйте належність до вужчих класів помилок (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — дивіться [Ієрархія](./hierarchy.md).

## Внутрішні та доменні помилки {#internal-vs-domain-errors}

Фреймворк розрізняє дві категорії:

- **Доменні помилки** — екземпляри `TitanError` (або його підкласів), викинуті з вашої бізнес-логіки. Видимі для клієнта. Клієнт отримує типізовану помилку з незмінним кодом, статусом і деталями.
- **Нативні / сторонні помилки** — перетворюються через `toTitanError(error)`:
  - Помилки валідації Zod стають `400 BAD_REQUEST` зі структурованим полем `issues`.
  - Помилки PostgreSQL `SQLSTATE` `22xxx` стають `400`, а `23xxx` стають `409`
    (із замаскованими безпечними для клієнта повідомленнями).
  - Помилки, що містять `.status` / `.statusCode`, зберігають свій HTTP-статус і
    повідомлення.
  - Помилки програмування (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), системні помилки (`errno` / `syscall` / `ERR_*`) та інші
    збої баз даних маскуються під загальні відповіді `500 INTERNAL_ERROR`, щоб
    внутрішні деталі та трасування стека ніколи не витікали назовні.
  - Звичайні `new Error('...')` без цих маркерів стають `500 INTERNAL_ERROR`
    зі збереженням повідомлення (тому ніколи не підставляйте секрети або внутрішні
    шляхи в повідомлення звичайних `Error`).

**Завжди викидайте `TitanError` (через фабрику) для збоїв, видимих клієнту.** Звичайний виклик `throw new Error('user not found')` перетвориться на відповідь 500 для сторони, що викликає, без жодної структури, на яку можна покластися.

## Помилки в хуках життєвого циклу {#errors-in-lifecycle-hooks}

Хук життєвого циклу, який викидає помилку, перериває відповідну фазу. Помилка журналюється з іменем провайдера чи модуля, де стався збій, і повторно викидається з `Application.start()` (для `onInit` провайдера або `onStart` модуля / застосунку) або журналюється й ізолюється (для `onStop` модуля / застосунку чи `onDestroy` провайдера).

Для умов, що допускають повторні спроби, у методі `onStart` модуля (або `app.onStart`) використовуйте допоміжну функцію `computeBackoff` з `@omnitron-dev/titan/utils` разом із власним циклом повторних спроб. Не дозволяйте тимчасовому збою аварійно завершувати весь запуск.

## Допоміжні функції {#helper-functions}

- `createError(options)` — створює `TitanError` із
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — повертає звичайне значення `boolean`, перевіряючи, чи містить `error` код `code` (не звужує тип `error` як TypeScript type guard).
- `ensureError(value)` — приводить будь-яке викинуте значення до
  `TitanError`. Корисно для адаптерів, які перехоплюють невідомі значення.
- `toTitanError(error)` — перетворює нативний `Error` (або інший
  клас помилки) на `TitanError`.
- `assert(condition, errorOrMessage)` — викидає `TitanError`, якщо
  умова хибна (falsy). Звужує тип значення.

Для структурованого операційного звітування про помилки з приховуванням облікових даних поза RPC-відповідями модуль `@omnitron-dev/titan/diagnostics` експортує `describeError`, `redactDiagnosticText` і `sanitizeDiagnostic` разом із контрактом `DiagnosticEvent` / `DiagnosticSink`. Дивіться [Операційна діагностика](../../omnitron/diagnostics.md#one-transport-independent-contract).
