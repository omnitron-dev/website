---
sidebar_position: 3
id: "ru/titan/validation/error-handling"
slug: "/ru/docs/titan/validation/error-handling"
title: "Обработка ошибок валидации"
description: "Что видят клиенты при сбое валидации — и как настроить формат ошибки."
locale: "ru"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Обработка ошибок валидации {#validation-error-handling}

Когда валидация завершается с ошибкой, фреймворк выбрасывает `ValidationError`. Клиент получает по сети тот же класс с той же полезной нагрузкой. На этой странице описано, что содержится в ошибке и как настроить её формат для клиента.

## Формат ошибки по умолчанию {#default-error-shape}

Канонический класс `ValidationError` (из `@omnitron-dev/titan/errors`) наследуется от `TitanError`, поэтому, как и любая другая ошибка, он содержит `code` / `httpStatus` / `details`. Проблемы валидации находятся в `details.errors`, а расположение каждой проблемы задаётся в виде **строки `path` с разделителями-точками**:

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

> Облегчённый `ValidationError` из
> `@omnitron-dev/titan/validation` (используемый в `ValidationEngine`)
> отличается: в нём `code` — это строка `'VALIDATION_ERROR'`,
> `statusCode` равен `422`, а метод `toJSON()` возвращает `{ code, message,
> errors }`. Оба класса предоставляют список проблем в массиве `errors`,
> а не `fields`.

Код состояния `422` соответствует соглашению REST для случаев «синтаксически корректно, но семантически неверно». Для запросов, которые вообще не удаётся разобрать (повреждённый msgpack, неизвестный сервис), фреймворк использует `400`.

## На стороне клиента {#on-the-client-side}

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

Ошибка сохраняется при передаче по сети — Netron сериализует `TitanError` и восстанавливает его как тот же класс (иерархия общая благодаря `@omnitron-dev/netron-protocol`), поэтому `code`, `httpStatus` и `details` доходят без изменений.

## Структурированные ошибки полей {#structured-field-errors}

Каждая запись в `validationErrors` (дублируется в `details.errors`):

| Поле       | Тип        | Значение                                                |
| ---------- | ---------- | ------------------------------------------------------- |
| `path`     | `string`   | Путь к некорректному полю через точку (`'address.zip'`) |
| `message`  | `string`   | Человекочитаемое сообщение (из Zod или переопределённое) |
| `code`     | `string`   | Код проблемы Zod (`invalid_format`, `too_small`)        |
| `expected` | `unknown?` | Что ожидалось (когда применимо)                         |
| `received` | `unknown?` | Что было получено (когда применимо)                     |

`path` формируется путём объединения пути проблемы Zod через `.`, поэтому вложенные поля выглядят как `'address.zip'`. Формы на фронтенде могут использовать его напрямую:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Настройка сообщений {#customising-messages}

Сообщения для отдельных полей через Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Или глобально через пользовательскую карту ошибок:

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

## Преобразование в клиентские форматы {#translating-to-client-formats}

У канонического `ValidationError` есть вспомогательные методы для распространённых форматов и запросов по отдельным полям:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` также отлично подходят для включения в тело ответа API.)

## Ошибки валидации и доменные ошибки {#validation-vs-domain-errors}

Две категории ошибок легко перепутать:

- **`ValidationError`** — входные данные не соответствуют схеме. Статус 422. Клиенту нужно исправить входные данные.
- **Конфликт / доменная ошибка** — входные данные соответствуют схеме, но не могут быть применены (email уже занят, заказ уже отправлен). Статус 409, выбрасывается через `Errors.conflict(...)` (`TitanError` с `ErrorCode.CONFLICT`) или `DomainError`. Клиент должен повторить запрос с другими данными или показать доменное сообщение.

Используйте подходящую категорию. Выбрасывание `ValidationError` для ситуации «email уже занят» сообщает клиенту «ваш email имеет неверный формат», что неверно.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Антипаттерны {#anti-patterns}

- **Перехват `ValidationError` и повторный выброс как `Error`.** Удаляет структурированные детали; клиент видит неинформативную ошибку 500.
- **Ручная валидация в теле метода.** Сводит на нет выигрыш в производительности от предварительно скомпилированного валидатора и дублирует схему. Используйте `@Validate` или `@Contract`.
- **Возврат ошибок валидации как успешных значений.** Ответ 200 с массивом `errors` вынуждает клиента проверять и HTTP-статус, и тело ответа. Выбрасывайте ошибку — пусть о сбое сигнализирует фреймворк.

→ Назад к [Обзору валидации](./overview.md).

## Отклонённые HTTP-загрузки {#rejected-http-uploads}

Нативный HTTP-транспорт Node возвращает коррелированный ответ `413` ещё до вызова сервиса, если заявленная длина или потоковое тело запроса превышает `maxRequestSize`. Он отбрасывает оставшиеся входные данные, не сохраняя их фрагменты в памяти. Немедленное закрытие сокета сразу после отправки отказа может прервать всё ещё продолжающуюся загрузку, из-за чего клиент увидит `EPIPE` или `ECONNRESET` вместо HTTP-результата. Поэтому транспорт даёт обоим направлениям — и ответа, и запроса — завершиться перед запрошенным закрытием соединения.

Отклонённые загрузки по-прежнему ограничены параметром `requestTimeout`; если для обычного выполнения запросов этот тайм-аут явно отключён, утилизация отклонённого тела всё равно ограничивается стандартным значением в 30 секунд по умолчанию. Клиент, который так и не завершает загрузку, не сможет бесконечно удерживать отклонённый запрос открытым. Лимиты допуска и валидация на уровне сервиса остаются независимыми.
