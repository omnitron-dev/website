---
sidebar_position: 3
id: "uk/titan/validation/error-handling"
slug: "/uk/docs/titan/validation/error-handling"
title: "Обробка помилок валідації"
description: "Що бачать клієнти в разі збою валідації — і як налаштувати формат відповіді."
locale: "uk"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Обробка помилок валідації {#validation-error-handling}

Помилки валідації мають одну з двох структур залежно від того, який шар спрацював:

- **Автоматична валідація вхідних даних Netron RPC `@Contract` (`validateMethodInput`)**
  викидає `TitanError` із `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` та `details.fields`, заповненим **лише**
  коли `NODE_ENV === 'development'` (мінімальні деталі у продакшені запобігають
  розкриттю схеми).
- **`ValidationEngine` / `ValidationMiddleware` (явна обгортка над `@Validate`
  або `@Contract`)** викидає `ValidationError` (статус `422`) зі структурованими
  помилками для кожного поля.

На цій сторінці розглянуто обидві структури помилок і способи налаштування
повідомлень валідації для клієнтів.

## Типова структура помилки {#default-error-shape}

### Автоматична помилка Netron RPC `@Contract` (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Коли вбудований RPC-диспетчер Netron відхиляє невалідний аргумент `input`
для `@Contract`, клієнти отримують `TitanError` (`400`), а не `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `ValidationError` (`422`) з `@omnitron-dev/titan/errors` та `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Канонічний клас `ValidationError` (з `@omnitron-dev/titan/errors`)
успадковується від `TitanError`, тому містить `code` / `httpStatus` / `details`,
як і будь-яка інша помилка. Проблеми валідації зберігаються в `details.errors`, а
розташування кожної проблеми вказано як **рядок `path` із роздільником-крапкою**:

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
> відрізняється: у ньому `code` — це рядок `'VALIDATION_ERROR'`, а
> `statusCode` дорівнює `422`, і його метод `toJSON()` повертає `{ code, message,
> errors }`. Обидва класи надають перелік проблем у масиві `errors`, а не
> `fields`.

Код статусу `422` відповідає конвенції REST для стану «синтаксично коректно, але
семантично неправильно». Для запитів, які взагалі не вдається розпарсити (пошкоджений
msgpack, невідомий сервіс), фреймворк використовує `400`.

## На стороні клієнта {#on-the-client-side}

Перевіряйте як `ValidationError` (`422`, коли ваш сервіс викидає канонічний
`ValidationError` або обгорнутий за допомогою `ValidationMiddleware`), так і
`ErrorCode.INVALID_ARGUMENT` (`400`, коли автоматична перевірка вхідних даних `@Contract`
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
`@omnitron-dev/titan/errors` (або `TitanError` від автоматичної перевірки
`@Contract` у Netron), Netron серіалізує `TitanError` і відновлює його на
бінарних вузлах (а для HTTP перетворює на HTTP-статус + JSON-тіло), зберігаючи
`code`, `httpStatus` та `details`.

:::caution{title="Пастка двох класів в одному процесі"}
Під час перехоплення помилок валідації **в межах того самого процесу** від `ValidationEngine` або
`ValidationMiddleware` (обгортка `@Validate` / `@Contract`) викидається
полегшений `ValidationError` з `@omnitron-dev/titan/validation` —
**а не** підклас `TitanError` з `@omnitron-dev/titan/errors`. Перевірка
`e instanceof ValidationError` із класом з `/errors` усередині процесу поверне `false`;
імпортуйте відповідний `ValidationError` з
`@omnitron-dev/titan/validation` або перевіряйте
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Структуровані помилки полів {#structured-field-errors}

Кожен елемент у `validationErrors` (дублюється в `details.errors`):

| Поле       | Тип        | Значення                                                  |
| ---------- | ---------- | --------------------------------------------------------- |
| `path`     | `string`   | Шлях до некоректного поля через крапку (`'address.zip'`)  |
| `message`  | `string`   | Зрозуміле людині повідомлення (від Zod або перевизначене) |
| `code`     | `string`   | Код проблеми Zod (`invalid_format`, `too_small`)          |
| `expected` | `unknown?` | Що очікувалося (коли застосовно)                          |
| `received` | `unknown?` | Що було отримано (коли застосовно)                        |

`path` формується шляхом об'єднання шляху проблеми Zod через `.` — тому вкладені
поля мають вигляд на кшталт `'address.zip'`. Фронтенд-форми можуть використовувати його безпосередньо:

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
форматів і запитів щодо окремих полів:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` також доречно
передавати в тілі відповіді API.)

## Помилки валідації та доменні помилки {#validation-vs-domain-errors}

Дві категорії помилок легко сплутати:

- **`ValidationError`** — вхідні дані не відповідають схемі. Статус
  422. Клієнт має виправити вхідні дані.
- **Помилка конфлікту / доменна помилка** — вхідні дані відповідають схемі, але
  не можуть бути застосовані (електронна пошта вже зайнята, замовлення вже відправлено).
  Статус 409, викидається через `Errors.conflict(...)` (`TitanError` із
  `ErrorCode.CONFLICT`) або `DomainError`. Клієнт має повторити спробу з
  іншими даними або показати доменне повідомлення.

Використовуйте належний тип помилки. Викидання `ValidationError` для ситуації «електронна пошта вже
зайнята» повідомляє клієнту «ваша електронна пошта має невірний формат», що є неправильним.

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

- **Перехоплення `ValidationError` і повторне викидання як `Error`.** Знищує
  структуровані деталі; клієнт отримує неінформативну помилку 500.
- **Ручна валідація в тілі методу.** Нівелює перевагу продуктивності
  попередньо скомпільованого валідатора та дублює
  схему. Використовуйте `@Validate` або `@Contract`.
- **Повернення помилок валідації як успішного результату.** Відповідь 200
  із масивом `errors` змушує клієнт перевіряти як HTTP-статус,
  так і тіло відповіді. Викидайте помилку; нехай фреймворк сигналізує про збій.

→ Повернутися до [огляду валідації](./overview.md).

## Відхилені HTTP-завантаження {#rejected-http-uploads}

Нативний HTTP-транспорт Node повертає корельований код `413` перед викликом
сервісу, якщо заявлена довжина або потокове тіло перевищує
`maxRequestSize`. Він відкидає решту вхідних даних, не зберігаючи їхніх фрагментів.
Негайне закриття сокета після надсилання відмови може скинути завантаження, яке
ще триває, через що клієнт отримає `EPIPE` або `ECONNRESET` замість
HTTP-результату. Тому транспорт дозволяє завершитися напрямкам відповіді й запиту
перед запитаним закриттям.

Відхилені завантаження залишаються обмеженими параметром `requestTimeout`; якщо звичайне виконання
запиту явно вимкнуло цей тайм-аут, стандартний 30-секундний ліміт
усе одно обмежує утилізацію відхиленого тіла. Клієнт, який ніколи не завершує
завантаження, не може утримувати такий відхилений запит активним нескінченно довго. Ліміти допуску
та валідація сервісу залишаються незалежними.
