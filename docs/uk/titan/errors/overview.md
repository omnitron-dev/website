---
sidebar_position: 1
id: "uk/titan/errors/overview"
slug: "/uk/docs/titan/errors/overview"
title: "Помилки"
description: "Типізована система помилок, побудована на TitanError, кодах стану HTTP та фабриках на основі ErrorCode."
locale: "uk"
canonicalId: "titan/errors/overview"
canonicalSha256: "2eb8ab0a1d2d954c"
---

# Помилки {#errors}

Помилки в Titan — це **значення**: екземпляри `TitanError` (або одного з
його вузьких підкласів), що містять код, статус у стилі HTTP,
повідомлення та структурований об'єкт `details`. Вони серіалізуються через
Netron зі збереженням своєї ідентичності.

Ця сторінка є вступною. Детальніше дивіться в розділах:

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

- `instanceof Error` забезпечує коректну роботу сторонніх інструментів.
- Властивість `stack` зберігається.
- Асинхронні трасування стека в сучасному Node додаються природним чином.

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

`ErrorCode` — це перелік (enum), який фреймворк використовує для класифікації помилок. Кожен
код відповідає:

- Статусу HTTP (400, 401, 404, 422, 429, 500, 503, …).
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

Ідіоматичний спосіб викидати помилки — через простір імен `Errors`, який надає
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

- **`NetronErrors`** — специфічні для транспорту (`serviceNotFound`,
  `methodNotFound`, `connectionFailed`, `rpcTimeout`, …).
- **`HttpErrors`** — коли вам потрібен саме підклас
  `HttpError`.
- **`AuthErrors`** — для підкласів `AuthError` / `PermissionError` /
  `RateLimitError`.

Повний перелік дивіться в розділі [Фабрики](./factories.md).

## Код стану HTTP є універсальним {#the-http-status-code-is-universal}

Коди стану є мостом між кожним транспортом і кожним
фреймворком. Навіть якщо ви працюєте поверх WebSocket, ваша помилка несе
код стану в стилі HTTP, щоб клієнт (або будь-яке проміжне ПЗ) міг виконувати
маршрутизацію на його основі.

## На боці клієнта {#on-the-client}

Netron зберігає код помилки, статус і деталі під час передачі
мережею. Клієнт отримує `TitanError` (або відповідний підклас) із
тим самим корисним навантаженням:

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

Для розрізнення на основі класів перевіряйте вужчі класи
помилок (`HttpError`, `AuthError`, `PermissionError`,
`RateLimitError`, `AggregateError`, `DomainError`) — дивіться
[Ієрархія](./hierarchy.md).

## Внутрішні помилки проти доменних {#internal-vs-domain-errors}

Фреймворк розрізняє дві категорії:

- **Доменні помилки** — екземпляри `TitanError` (або його підкласів),
  викинуті з вашої бізнес-логіки. Видимі для клієнта. Клієнт
  отримує типізовану помилку з незмінними кодом, статусом і деталями.
- **Внутрішні помилки** — нативні екземпляри `Error`, що спливають із
  коду вашого сервісу. Фреймворк обгортає їх як
  `INTERNAL_ERROR` (статус 500), логує оригінал із повним
  стеком і надсилає клієнту загальне повідомлення. Клієнт
  ніколи не бачить вашого трасування стека або імен внутрішніх класів.

**Завжди викидайте `TitanError` (через фабрику) для збоїв, які має бачити клієнт.**
Звичайне `throw new Error('user not found')` перетворюється на 500
для викликача без жодної структури, з якою можна було б працювати.

## Помилки в хуках життєвого циклу {#errors-in-lifecycle-hooks}

Хук життєвого циклу, який викидає помилку, перериває відповідну фазу. Помилка
логується з іменем провайдера, що зазнав збою, і повторно викидається з
`Application.start()` (для `onInit` / `onStart`) або логується та
ізолюється (для `onStop` / `onDestroy`).

Для станів у `onStart`, які допускають повторні спроби, використовуйте допоміжну
функцію `computeBackoff` із `@omnitron-dev/titan/utils/backoff` із власним циклом
повторних спроб. Не дозволяйте тимчасовому збою аварійно завершувати весь запуск.

## Допоміжні функції {#helper-functions}

- `createError(options)` — створює `TitanError` із
  `{ code, message, details, ... }`.
- `isErrorCode(error, code)` — перевірка зі звуженням типу для конкретного
  коду.
- `ensureError(value)` — перетворює будь-яке викинуте значення на
  `TitanError`. Корисно для адаптерів, які перехоплюють невідомі значення.
- `toTitanError(error)` — конвертує нативний `Error` (або інший
  клас помилки) у `TitanError`.
- `assert(condition, errorOrMessage)` — викидає `TitanError`, якщо
  умова хибна (falsy). Звужує тип значення.
