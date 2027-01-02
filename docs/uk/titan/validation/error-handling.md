---
sidebar_position: 3
id: "uk/titan/validation/error-handling"
slug: "/uk/docs/titan/validation/error-handling"
title: "Обробка помилок валідації"
description: "Що бачать клієнти в разі збою валідації — і як налаштувати формат відповіді."
locale: "uk"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Обробка помилок валідації {#validation-error-handling}

Помилки валідації набувають однієї з двох форм залежно від того, який шар виконував перевірку:

- **Автоматична перевірка вхідних даних Netron RPC `@Contract` (`validateMethodInput`)**
  викидає `TitanError` із `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` і `details.fields`, який заповнюється **лише**
  тоді, коли `NODE_ENV === 'development'` (мінімальні деталі в продакшені запобігають
  розкриттю схеми).
- **`ValidationEngine` / `ValidationMiddleware` (явне обгортання `@Validate`
  або `@Contract`)** викидає `ValidationError` (статус `422`) зі структурованими
  помилками для кожного поля.

На цій сторінці розглянуто обидві форми помилок і способи налаштування клієнтських
повідомлень про валідацію.

## Типова структура помилки {#default-error-shape}

### Автоматичний збій Netron RPC `@Contract` (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Коли вбудований RPC-диспетчер Netron відхиляє невалідний аргумент `input` для `@Contract`,
клієнти отримують `TitanError` (`400`), а не `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `ValidationError` (`422`) з `@omnitron-dev/titan/errors` та `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Канонічний `ValidationError` (з `@omnitron-dev/titan/errors`)
наслідує `TitanError`, тому він містить `code` / `httpStatus` / `details`,
як і будь-яка інша помилка. Проблеми валідації зберігаються в `details.errors`, а
розташування кожної проблеми задається як **рядок `path` із розділювачем-крапкою**:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> Полегшений `ValidationError` з
> `@omnitron-dev/titan/validation` (який використовує `ValidationEngine`)
> відрізняється: у ньому `code` — це рядок `'VALIDATION_ERROR'`,
> `statusCode` дорівнює `422`, а метод `toJSON()` повертає `{ code, message,
> errors }`. Обидва варіанти надають перелік проблем у масиві `errors`, а не
> `fields`.

Код статусу `422` відповідає конвенції REST для «синтаксично коректного, але
семантично помилкового» запиту. Для запитів, які взагалі не вдається розпарсити (пошкоджений
msgpack, невідомий сервіс), фреймворк використовує `400`.

## На боці клієнта {#on-the-client-side}

Перевіряйте як `ValidationError` (`422`, коли ваш сервіс викидає канонічний
`ValidationError` або обгорнутий за допомогою `ValidationMiddleware`), так і
`ErrorCode.INVALID_ARGUMENT` (`400`, коли автоматична перевірка `@Contract`
у Netron відхиляє виклик):

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Коли сервіс викидає канонічний `ValidationError` з
`@omnitron-dev/titan/errors` (або `TitanError` під час автоматичної перевірки
`@Contract` у Netron), Netron серіалізує `TitanError` і відновлює його на
бінарних вузлах (а для HTTP перетворює на HTTP-статус + JSON-тіло), зберігаючи
`code`, `httpStatus` та `details`.

:::caution{title="Пастка двох класів усередині процесу"}
Під час перехоплення помилок валідації **усередині процесу** від `ValidationEngine` або
`ValidationMiddleware` (що обгортає `@Validate` / `@Contract`) викинутий об'єкт
є полегшеним `ValidationError` з `@omnitron-dev/titan/validation` —
**а не** підкласом `TitanError` з `@omnitron-dev/titan/errors`. Перевірка
`e instanceof ValidationError` щодо класу з `/errors` поверне `false`
усередині процесу; імпортуйте відповідний `ValidationError` з
`@omnitron-dev/titan/validation` або перевіряйте
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Структуровані помилки полів {#structured-field-errors}

Кожен елемент у `validationErrors` (продубльований у `details.errors`):

| Поле       | Тип        | Значення                                                  |
| ---------- | ---------- | --------------------------------------------------------- |
| `path`     | `string`   | Шлях до хибного поля через крапку (`'address.zip'`)       |
| `message`  | `string`   | Зрозуміле людині повідомлення (від Zod або перевизначене) |
| `code`     | `string`   | Код проблеми Zod (`invalid_format`, `too_small`)          |
| `expected` | `unknown?` | Що очікувалося (коли застосовно)                          |
| `received` | `unknown?` | Що було отримано (коли застосовно)                        |

`path` формується шляхом об'єднання шляху проблеми Zod через `.` — тому вкладені
поля виглядають як `'address.zip'`. Фронтенд-форми можуть використовувати його безпосередньо:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Налаштування повідомлень {#customising-messages}

Повідомлення для окремих полів через Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Або глобально через власну карту помилок:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## Перетворення у клієнтські формати {#translating-to-client-formats}

Канонічний `ValidationError` має допоміжні методи для поширених
форматів і запитів за окремими полями:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` також доречно передавати
в тілі відповіді API.)

## Помилки валідації проти доменних помилок {#validation-vs-domain-errors}

Дві категорії помилок, які легко сплутати:

- **`ValidationError`** — вхідні дані не відповідають схемі. Статус
  422. Клієнт має виправити вхідні дані.
- **Помилка конфлікту / доменна помилка** — вхідні дані відповідають схемі, але
  не можуть бути застосовані (електронна пошта вже зайнята, замовлення вже відправлено).
  Статус 409, викидається через `Errors.conflict(...)` (`TitanError` із
  `ErrorCode.CONFLICT`) або `DomainError`. Клієнт має повторити спробу з
  іншими даними або показати доменне повідомлення.

Використовуйте правильний варіант. Викидання `ValidationError` для ситуації «електронна пошта
вже зайнята» повідомляє клієнту «ваша електронна пошта має неправильний формат», що є хибним.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Антипатерни {#anti-patterns}

- **Перехоплення `ValidationError` і повторне викидання як `Error`.** Це прибирає
  структуровані деталі; клієнт отримує непрозорий статус 500.
- **Ручна валідація в тілі методу.** Це нівелює виграш у продуктивності
  попередньо скомпільованого валідатора та дублює
  схему. Використовуйте `@Validate` або `@Contract`.
- **Повернення помилок валідації як успішних значень.** Відповідь 200
  із масивом `errors` змушує клієнта перевіряти і HTTP-статус,
  і тіло. Викидайте помилку; дозвольте фреймворку сигналізувати про збій.

→ Назад до [Огляду валідації](./overview.md).

## Відхилені HTTP-завантаження {#rejected-http-uploads}

Нативний HTTP-транспорт Node повертає скорельований статус `413` ще до виклику
сервісу, якщо оголошена довжина або потокове тіло перевищує
`maxRequestSize`. Він відкидає решту вхідних даних без збереження їхніх фрагментів.
Негайне закриття сокета після надсилання відмови може скинути завантаження, яке ще
триває, через що клієнт побачить `EPIPE` або `ECONNRESET` замість результату
HTTP. Тому транспорт дозволяє напрямкам відповіді й запиту завершитися
перед запитаним закриттям.

Відхилені завантаження залишаються обмеженими параметром `requestTimeout`; якщо звичайне виконання
запиту явно вимкнуло цей таймаут, стандартні 30 секунд усе одно
обмежують час утилізації відхиленого тіла. Клієнт, який так і не завершує
завантаження, не зможе нескінченно утримувати цей відхилений запит активним. Ліміти допуску
та сервісна валідація залишаються незалежними.
