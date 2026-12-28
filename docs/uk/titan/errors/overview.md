---
sidebar_position: 1
id: "uk/titan/errors/overview"
slug: "/uk/docs/titan/errors/overview"
title: "Помилки"
description: "Типізована система помилок, побудована на TitanError, кодах стану HTTP та фабриках на основі ErrorCode."
locale: "uk"
canonicalId: "titan/errors/overview"
canonicalSha256: "419fef0b16e1975e"
---

# Помилки {#errors}

Помилки в Titan — це **значення** — екземпляри `TitanError` (або одного з його вузьких підкласів), що містять код, статус у стилі HTTP, повідомлення та структурований об'єкт `details`. Вони серіалізуються через Netron зі збереженням своєї ідентичності.

Ця сторінка є точкою входу. Детальніше у розділах:

- [Ієрархія](./hierarchy.md) — кожен клас помилки.
- [Фабрики](./factories.md) — простори імен `Errors`, `NetronErrors`,
  `HttpErrors`, `AuthErrors`.
- [Класифікація](./classification.md) — групування помилок для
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
- Асинхронні трасування стека в сучасному Node приєднуються природним чином.

Створюється напряму, коли жодна фабрика не підходить:

```typescript
import { TitanError, ErrorCode } from '@omnitron-dev/titan/errors';

throw new TitanError({
  code:    ErrorCode.CONFLICT,
  message: 'Cannot delete user with active orders',
  details: { userId, orderCount: 5 },
});
```

## `ErrorCode` — універсальний словник {#errorcode--the-universal-vocabulary}

`ErrorCode` — це перелічення (enum), яке фреймворк використовує для класифікації помилок. Кожен код зіставляється з:

- Статусом HTTP (400, 401, 404, 422, 429, 500, 503, …).
- Значенням `ErrorCategory` (клієнтська помилка, серверна помилка або тимчасова).
- Повідомленням за замовчуванням.
- Підказкою щодо політики повторних спроб.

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

Ідіоматичний спосіб викидати помилки — через простір імен `Errors`, що надає короткі фабричні методи для створення правильно типізованого `TitanError`:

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

У просторі імен `Errors` є методи для кожного поширеного випадку:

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
- **`HttpErrors`** — коли потрібен саме підклас `HttpError`.
- **`AuthErrors`** — для підкласів `AuthError` / `PermissionError` /
  `RateLimitError`.

Дивіться повний перелік у розділі [Фабрики](./factories.md).

## Код стану HTTP є універсальним {#the-http-status-code-is-universal}

Коди стану є містком між усіма транспортами та фреймворками. Навіть якщо ви обслуговуєте запити через WebSocket, ваша помилка містить код стану у стилі HTTP, щоб клієнт (або будь-яке проміжне ПЗ) міг виконувати маршрутизацію на його основі.

## На стороні клієнта {#on-the-client}

Netron зберігає код помилки, статус та деталі під час передачі мережею. Клієнт отримує `TitanError` (або відповідний підклас) із тим самим корисним навантаженням:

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

Для розрізнення на основі класів перевіряйте вужчі класи помилок (`HttpError`, `AuthError`, `PermissionError`, `RateLimitError`, `AggregateError`, `DomainError`) — дивіться [Ієрархія](./hierarchy.md).

## Внутрішні та доменні помилки {#internal-vs-domain-errors}

Фреймворк розрізняє дві категорії:

- **Доменні помилки** — екземпляри `TitanError` (або його підкласів), викинуті з вашої бізнес-логіки. Видимі клієнту. Клієнт отримує типізовану помилку з незміненим кодом, статусом та деталями.
- **Внутрішні помилки** — нативні екземпляри `Error`, що спливають із коду вашого сервісу. Фреймворк обгортає їх у `INTERNAL_ERROR` (статус 500), журналює оригінал із повним стеком і надсилає клієнту загальне повідомлення. Клієнт ніколи не бачить трасування стека чи імен внутрішніх класів.

**Завжди викидайте `TitanError` (через фабрику) для збоїв, які мають бути видимі клієнту.** Звичайний `throw new Error('user not found')` перетворюється для викликача на 500 без жодної структури, на яку можна було б зреагувати.

## Помилки в хуках життєвого циклу {#errors-in-lifecycle-hooks}

Хук життєвого циклу, який викидає помилку, перериває відповідну фазу. Помилка записується в журнал з іменем провайдера, що зазнав збою, та повторно викидається з `Application.start()` (для `onInit` / `onStart`) або журналюється та ізолюється (для `onStop` / `onDestroy`).

Для умов у `onStart`, при яких можлива повторна спроба, використовуйте допоміжну функцію `computeBackoff` із `@omnitron-dev/titan/utils` у власному циклі повторних спроб. Не дозволяйте тимчасовому збою зірвати весь запуск.

## Допоміжні функції {#helper-functions}

- `createError(options)` — створює `TitanError` із
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — перевірка зі звуженням типу для конкретного
  коду.
- `ensureError(value)` — приводить будь-яке викинуте значення до
  `TitanError`. Корисно для адаптерів, які перехоплюють невідомі значення.
- `toTitanError(error)` — перетворює нативний `Error` (або інший
  клас помилки) на `TitanError`.
- `assert(condition, errorOrMessage)` — викидає `TitanError`, якщо умова
  хибна. Звужує тип значення.

Для структурованого звітування про операційні помилки поза RPC-відповідями з приховуванням облікових даних `@omnitron-dev/titan/diagnostics` експортує `describeError`, `redactDiagnosticText` та `sanitizeDiagnostic` разом із контрактом `DiagnosticEvent` / `DiagnosticSink`. Дивіться [Операційна діагностика](../../omnitron/diagnostics.md#one-transport-independent-contract).
