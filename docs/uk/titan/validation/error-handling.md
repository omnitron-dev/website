---
sidebar_position: 3
id: "uk/titan/validation/error-handling"
slug: "/uk/docs/titan/validation/error-handling"
title: "Обробка помилок валідації"
description: "Що бачать клієнти, коли валідація не проходить — і як налаштувати форму помилки."
locale: "uk"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Обробка помилок валідації {#validation-error-handling}

Коли валідація не проходить, фреймворк викидає `ValidationError`.
Клієнт отримує по мережі той самий клас із тим самим корисним навантаженням.
На цій сторінці розглянуто, що міститься в помилці та як налаштувати її
форму для клієнта.

## Стандартна форма помилки {#default-error-shape}

Канонічний `ValidationError` (з `@omnitron-dev/titan/errors`)
успадковується від `TitanError`, тож він містить `code` / `httpStatus` / `details`,
як і будь-яка інша помилка. Проблеми валідації містяться в `details.errors`, а
розташування кожної проблеми задається через **`path` у вигляді рядка, розділеного крапками**:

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
> відрізняється: там `code` — це рядок `'VALIDATION_ERROR'`,
> `statusCode` дорівнює `422`, а його `toJSON()` повертає `{ code, message,
> errors }`. Обидва надають список проблем у масиві `errors`, а не
> `fields`.

Код стану `422` відповідає конвенції REST для «синтаксично коректних, але
семантично хибних» даних. Для запитів, які взагалі не вдається розпарсити (пошкоджений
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

Помилка зберігається під час передачі по мережі — Netron серіалізує
`TitanError` і відновлює її як той самий клас (ієрархія
спільна через `@omnitron-dev/netron-protocol`), тому `code`, `httpStatus`
і `details` залишаються неушкодженими.

## Структуровані помилки полів {#structured-field-errors}

Кожен запис у `validationErrors` (продубльований у `details.errors`):

| Поле       | Тип        | Значення                                                  |
| ---------- | ---------- | --------------------------------------------------------- |
| `path`     | `string`   | Шлях до помилкового поля через крапку (`'address.zip'`)   |
| `message`  | `string`   | Зрозуміле людині повідомлення (від Zod або перевизначене) |
| `code`     | `string`   | Код проблеми Zod (`invalid_format`, `too_small`)          |
| `expected` | `unknown?` | Що очікувалося (коли застосовно)                          |
| `received` | `unknown?` | Що було отримано (коли застосовно)                        |

`path` формується шляхом об'єднання шляху проблеми Zod через `.` — тому вкладені
поля мають вигляд `'address.zip'`. Фронтенд-форми можуть використовувати це напряму:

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

(`getSimpleFormat` / `getDetailedFormat` також чудово підходять для того, щоб
передавати їх у тілі відповіді API.)

## Помилки валідації та доменні помилки {#validation-vs-domain-errors}

Дві категорії помилок, які легко сплутати:

- **`ValidationError`** — вхідні дані не відповідають схемі. Статус
  422. Клієнт має виправити вхідні дані.
- **Конфлікт / доменна помилка** — вхідні дані відповідають схемі, але
  не можуть бути застосовані (email уже зайнятий, замовлення вже відправлене).
  Статус 409, викидається через `Errors.conflict(...)` (`TitanError` із
  `ErrorCode.CONFLICT`) або `DomainError`. Клієнт має повторити спробу з
  іншими даними або показати доменне повідомлення.

Використовуйте правильний варіант. Викидання `ValidationError` для «email уже
зайнятий» повідомляє клієнту «ваш email має неправильний формат», що є хибним.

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

- **Перехоплення `ValidationError` і повторне викидання як `Error`.** Видаляє
  структуровані деталі; клієнт отримує непрозорий статус 500.
- **Ручна валідація в тілі методу.** Нівелює
  перевагу продуктивності попередньо скомпільованого валідатора та дублює
  схему. Використовуйте `@Validate` або `@Contract`.
- **Повернення помилок валідації як успішних значень.** Відповідь 200
  із масивом `errors` змушує клієнта перевіряти і HTTP-статус,
  і тіло відповіді. Викидайте помилку; нехай фреймворк сигналізує про збій.

→ Назад до [Огляду валідації](./overview.md).

## Відхилені HTTP-завантаження {#rejected-http-uploads}

Нативний HTTP-транспорт Node повертає корельований код `413` ще до виклику
сервісу, якщо або оголошена довжина, або потокове тіло перевищує
`maxRequestSize`. Він відкидає решту вхідних даних, не зберігаючи їхніх фрагментів.
Негайне закриття сокета після надсилання відмови може скинути завантаження,
що ще триває, через що клієнт отримає `EPIPE` або `ECONNRESET` замість
HTTP-результату. Тому транспорт дозволяє завершитися напрямкам відповіді та
запиту перед запитаним закриттям.

Відхилені завантаження залишаються обмеженими параметром `requestTimeout`; якщо для
звичайного виконання запиту цей тайм-аут було явно вимкнено, стандартні 30 секунд
усе одно обмежують утилізацію відхиленого тіла. Клієнт, який так і не завершує
завантаження, не може тримати такий відхилений запит активним нескінченно. Ліміти допуску
та сервісна валідація залишаються незалежними.
