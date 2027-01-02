---
sidebar_position: 1
id: "uk/titan/errors/overview"
slug: "/uk/docs/titan/errors/overview"
title: "Помилки"
description: "Типізована система помилок на основі TitanError, HTTP-кодів стану та фабрик, керованих ErrorCode."
locale: "uk"
canonicalId: "titan/errors/overview"
canonicalSha256: "879aeec551b16d33"
---

# Помилки {#errors}

Помилки в Titan є **значеннями** — екземплярами `TitanError` (або одного з
його вузьких підкласів), що містять код, HTTP-подібний статус, повідомлення та
структурований об'єкт `details`. Вони серіалізуються через Netron зі збереженням
своєї ідентичності.

Ця сторінка є точкою входу. Детальніше у:

- [Ієрархія](./hierarchy.md) — кожен клас помилок.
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

Три причини, чому він успадковує нативний `Error`:

- `instanceof Error` забезпечує сумісність зі сторонніми інструментами.
- Зберігається властивість `stack`.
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

`ErrorCode` — це enum, який фреймворк використовує для класифікації помилок. Кожен
код відповідає:

- HTTP-статусу (400, 401, 404, 422, 429, 500, 503, …).
- Категорії `ErrorCategory` (клієнтська помилка, серверна помилка або тимчасова помилка).
- Повідомленню за замовчуванням.
- Підказці щодо політики повторних спроб.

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

Ідіоматичний спосіб викидання помилок — через простір імен `Errors`:
короткі фабричні методи, що створюють належним чином типізований `TitanError`:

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

Простір імен `Errors` містить методи для кожного поширеного випадку:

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

- **`NetronErrors`** — транспортно-специфічні (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — коли вам потрібен саме підклас `HttpError`.
- **`AuthErrors`** — для підкласів `AuthError` і `PermissionError`
  (для `RateLimitError` використовуйте `Errors.tooManyRequests` / `HttpErrors.tooManyRequests`).

Повний перелік дивіться в розділі [Фабрики](./factories.md).

## HTTP-код стану є універсальним {#the-http-status-code-is-universal}

Коди стану є містком між кожним транспортом і кожним фреймворком.
Навіть якщо ви обслуговуєте запити через WebSocket, ваша помилка несе
HTTP-подібний код стану, щоб клієнт (або будь-яке проміжне ПЗ) міг здійснювати
маршрутизацію на його основі.

## На клієнті {#on-the-client}

Netron зберігає поля `code`, `httpStatus`, `message` і `details` помилки
під час передачі мережею. Віддалені клієнти отримують `TitanError` зі збереженим
вмістом (у бінарних транспортах і `@omnitron-dev/netron-browser`
десеріалізовані з мережі помилки надходять як `TitanError`; лише `parseHttpError`
у Node HTTP додатково реконструює `AuthError` для `401` та
`RateLimitError` для `429` — `PermissionError`, `DomainError` і
`AggregateError` ніколи не реконструюються як підкласи на віддалених клієнтах):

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

На віддалених клієнтах завжди розрізняйте помилки за допомогою `e instanceof TitanError` разом
із `e.code` (або `getDomainCode(e)` для доменно-специфічних кодів). Залишайте
перевірки `instanceof` для вужчих підкласів (`AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) для перехоплень усередині процесу
(або Node HTTP `401` / `429`) — дивіться [Ієрархія](./hierarchy.md).

## Внутрішні та доменні помилки {#internal-vs-domain-errors}

Фреймворк розрізняє дві категорії:

- **Доменні помилки** — екземпляри `TitanError` (або його підкласів),
  викинуті з вашої бізнес-логіки. Видимі для клієнта. Клієнт
  отримує типізовану помилку зі збереженим кодом, статусом і деталями.
- **Нативні / сторонні помилки** — перетворюються через `toTitanError(error)`:
  - Помилки валідації Zod стають `400 BAD_REQUEST` зі структурованим полем `issues`.
  - PostgreSQL `SQLSTATE` `22xxx` стає `400`, а `23xxx` стає `409`
    (із замаскованими, безпечними для клієнта повідомленнями).
  - Помилки, що містять `.status` / `.statusCode`, зберігають свій HTTP-статус і
    повідомлення.
  - Програмні збої (`TypeError`, `RangeError`, `ReferenceError`,
    `SyntaxError`), системні помилки (`errno` / `syscall` / `ERR_*`) та інші
    збої бази даних маскуються як узагальнені відповіді `500 INTERNAL_ERROR`, щоб
    внутрішні деталі та трасування стека ніколи не просочилися назовні.
  - Звичайний `new Error('...')` без цих маркерів стає `500 INTERNAL_ERROR`
    зі збереженням свого повідомлення (тому ніколи не інтерполюйте секрети чи внутрішні
    шляхи в повідомлення звичайних `Error`).

**Завжди викидайте `TitanError` (через фабрику) для збоїв, видимих клієнту.**
Звичайний `throw new Error('user not found')` перетворюється на 500 для
сторони виклику без жодної структури, на яку можна покластися.

## Помилки в хуках життєвого циклу {#errors-in-lifecycle-hooks}

Обробка збоїв залежить від фази:

- **`onInit()` / `@PostConstruct` жадібного провайдера** — відхиляє
  `Application.create()` під час `eagerlyInitialize()` (будь-які решта хуків,
  охоплені `container.initialize()` наприкінці `start()`, логують помилки без
  переривання запуску).
- **`onStart` модуля або застосунку** — логує модуль або хук, що зазнав збою, відкочує
  запущені модулі у зворотному порядку, звільняє контейнер і повторно викидає помилку
  з `Application.start()`.
- **`onStop` застосунку** — повторно викидає помилку, якщо не передано `app.stop({ force: true })`.
- **`onStop` модуля та `onDestroy` провайдера** — логуються та ізолюються під час
  коректного завершення роботи, щоб решта хуків очищення все одно виконалися (`app.stop({ graceful: false })`
  без `force: true` повторно викидає помилки `onStop` модуля).

Для умов у `onStart` модуля (або `app.onStart`), при яких доцільно робити повторні спроби,
використовуйте допоміжну функцію `computeBackoff` із `@omnitron-dev/titan/utils` у власному
циклі повторів. Не дозволяйте тимчасовому збою аварійно завершувати весь запуск.

## Допоміжні функції {#helper-functions}

- `createError(options)` — створює `TitanError` із
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — повертає звичайний `boolean`, перевіряючи, чи
  містить `error` відповідний `code` (не звужує `error` як TypeScript type guard).
- `ensureError(value)` — приводить будь-яке викинуте значення до
  `TitanError`. Корисно для адаптерів, що перехоплюють невідомі значення.
- `toTitanError(error)` — перетворює нативний `Error` (або інший
  клас помилок) у `TitanError`.
- `assert(condition, errorOrMessage)` — викидає `TitanError`, якщо
  умова хибна (falsy). Виконує звуження типу значення.

Для структурованого звітування про операційні помилки з приховуванням облікових даних поза RPC-відповідями
`@omnitron-dev/titan/diagnostics` експортує `describeError`,
`redactDiagnosticText` і `sanitizeDiagnostic` поряд із контрактом
`DiagnosticEvent` / `DiagnosticSink`. Дивіться
[Операційна діагностика](../../omnitron/diagnostics.md#one-transport-independent-contract).
