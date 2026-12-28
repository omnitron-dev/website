---
sidebar_position: 3
id: "uk/titan/validation/error-handling"
slug: "/uk/docs/titan/validation/error-handling"
title: "Обробка помилок валідації"
description: "Що бачать клієнти в разі збою валідації — і як налаштувати форму помилки."
locale: "uk"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Обробка помилок валідації {#validation-error-handling}

Коли валідація завершується помилкою, фреймворк викидає `ValidationError`.
Клієнт отримує по мережі той самий клас із тим самим корисним навантаженням.
На цій сторінці описано вміст помилки та способи налаштування її
вигляду для клієнта.

## Типова структура помилки {#default-error-shape}

Канонічний `ValidationError` (з `@omnitron-dev/titan/errors`)
успадковується від `TitanError`, тому містить поля `code` / `httpStatus` / `details`,
як і будь-яка інша помилка. Проблеми валідації зберігаються в `details.errors`, а
розташування кожної проблеми задається як **рядок `path` із роздільниками-крапками**:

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

> Полегшений `ValidationError` із
> `@omnitron-dev/titan/validation` (який використовує `ValidationEngine`)
> відрізняється: у ньому `code` є рядком `'VALIDATION_ERROR'`,
> `statusCode` дорівнює `422`, а метод `toJSON()` повертає `{ code, message,
> errors }`. Обидва варіанти надають перелік проблем у масиві `errors`, а не
> `fields`.

Код стану `422` відповідає конвенції REST для запитів, які «синтаксично коректні, але
семантично помилкові». Для запитів, які взагалі не вдалося розібрати (пошкоджений
msgpack, невідомий сервіс), фреймворк використовує `400`.

## На боці клієнта {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

Помилка зберігається під час передавання мережею — Netron серіалізує
`TitanError` і відновлює її як той самий клас (ієрархія класів є
спільною через `@omnitron-dev/netron-protocol`), тож `code`, `httpStatus`
і `details` доходять без змін.

:::caution{title="Пастка подвійного класу в межах одного процесу"}
Під час перехоплення помилок валідації **у межах одного процесу** (поза мережевою
десеріалізацією Netron) `ValidationEngine`, `@Validate` та `@Contract` викидають
полегшений `ValidationError` з `@omnitron-dev/titan/validation` — **а не**
підклас `TitanError` з `@omnitron-dev/titan/errors`. Перевірка
`e instanceof ValidationError` для класу з `/errors` поверне `false`
у межах одного процесу; імпортуйте відповідний `ValidationError` з
`@omnitron-dev/titan/validation` або перевіряйте
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Структуровані помилки полів {#structured-field-errors}

Кожен елемент у `validationErrors` (дзеркально відображений у `details.errors`):

| Поле       | Тип        | Значення                                                  |
| ---------- | ---------- | --------------------------------------------------------- |
| `path`     | `string`   | Шлях через крапку до некоректного поля (`'address.zip'`)  |
| `message`  | `string`   | Зрозуміле людині повідомлення (від Zod або перевизначене) |
| `code`     | `string`   | Код проблеми Zod (`invalid_format`, `too_small`)          |
| `expected` | `unknown?` | Що очікувалося (коли застосовно)                          |
| `received` | `unknown?` | Що було отримано (коли застосовно)                        |

`path` формується об'єднанням шляху проблеми Zod через `.` — тому вкладені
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

Або глобально через власну мапу помилок:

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

(`getSimpleFormat` / `getDetailedFormat` також чудово підходять для
передавання в тілі відповіді API.)

## Помилки валідації та доменні помилки {#validation-vs-domain-errors}

Дві категорії помилок, які легко сплутати:

- **`ValidationError`** — вхідні дані не відповідають схемі. Статус
  422. Клієнт має виправити вхідні дані.
- **Конфлікт / доменна помилка** — вхідні дані відповідають схемі, але
  не можуть бути застосовані (електронна пошта вже зайнята, замовлення вже відправлено).
  Статус 409, викидається через `Errors.conflict(...)` (`TitanError` із
  `ErrorCode.CONFLICT`) або `DomainError`. Клієнт має повторити запит з
  іншими даними або показати доменне повідомлення.

Обирайте правильну категорію. Викидання `ValidationError` для випадку «електронна пошта вже
зайнята» повідомляє клієнту «ваша електронна пошта має неправильний формат», що є хибним.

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

- **Перехоплення `ValidationError` і повторне викидання як `Error`.** Це
  прибирає структуровані деталі; клієнт отримує неінформативну помилку 500.
- **Ручна валідація в тілі методу.** Нівелює перевагу в продуктивності
  попередньо скомпільованого валідатора та дублює схему. Використовуйте
  `@Validate` або `@Contract`.
- **Повернення помилок валідації як успішних значень.** Відповідь 200
  із масивом `errors` змушує клієнт перевіряти і HTTP-статус,
  і тіло відповіді. Викидайте помилку; дозвольте фреймворку сигналізувати про збій.

→ Назад до [Огляду валідації](./overview.md).

## Відхилені HTTP-завантаження {#rejected-http-uploads}

Нативний HTTP-транспорт Node повертає корельовану відповідь `413` ще до виклику
сервісу, якщо заявлена довжина або потокове тіло запиту перевищує
`maxRequestSize`. Він відкидає решту вхідних даних без збереження їхніх фрагментів.
Негайне закриття сокета одразу після надсилання відмови може скинути завантаження,
яке ще триває, через що клієнт отримає `EPIPE` або `ECONNRESET` замість
HTTP-результату. Тому транспорт дає змогу обом напрямкам — відповіді та запиту —
завершитися перед запитаним закриттям.

Відхилені завантаження й надалі обмежуються `requestTimeout`; якщо для звичайного виконання
запитів цей тайм-аут явно вимкнено, стандартне 30-секундне значення за замовчуванням
усе одно обмежує час утилізації відхиленого тіла. Клієнт, який ніколи не завершує
завантаження, не може утримувати такий відхилений запит активним нескінченно. Ліміти допуску
та валідація на рівні сервісу залишаються незалежними.
