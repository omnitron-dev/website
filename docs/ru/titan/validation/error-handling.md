---
sidebar_position: 3
id: "ru/titan/validation/error-handling"
slug: "/ru/docs/titan/validation/error-handling"
title: "Обработка ошибок валидации"
description: "Что видят клиенты при сбое валидации — и как настроить формат ошибок."
locale: "ru"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Обработка ошибок валидации {#validation-error-handling}

Ошибки валидации принимают одну из двух форм в зависимости от того, какой уровень выполнил проверку:

- **Автоматическая валидация входных данных `@Contract` в Netron RPC (`validateMethodInput`)**
  выбрасывает `TitanError` с `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` и заполненным `details.fields` **только**
  при `NODE_ENV === 'development'` (минимальные сведения в продакшене предотвращают
  раскрытие схемы).
- **`ValidationEngine` / `ValidationMiddleware` (явно оборачивающие `@Validate`
  или `@Contract`)** выбрасывают `ValidationError` (статус `422`) со структурированными
  ошибками по каждому полю.

На этой странице рассмотрены обе формы ошибок и способы настройки клиентских
сообщений о валидации.

## Формат ошибок по умолчанию {#default-error-shape}

### Автоматический сбой `@Contract` в Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Когда встроенный диспетчер RPC в Netron отклоняет некорректный аргумент `input`
контракта `@Contract`, клиенты получают `TitanError` (`400`), а не `ValidationError`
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

### `ValidationError` (`422`) из `@omnitron-dev/titan/errors` и `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Канонический класс `ValidationError` (из `@omnitron-dev/titan/errors`)
наследует `TitanError`, поэтому он содержит поля `code` / `httpStatus` / `details`,
как и любая другая ошибка. Проблемы валидации хранятся в `details.errors`, а
путь к каждой проблеме представлен в виде **строки `path` с разделителем-точкой**:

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

> Облегчённый класс `ValidationError` из
> `@omnitron-dev/titan/validation` (используемый в `ValidationEngine`)
> отличается: в нём `code` — это строка `'VALIDATION_ERROR'`,
> `statusCode` равен `422`, а его метод `toJSON()` возвращает `{ code, message,
> errors }`. Оба класса предоставляют список проблем в массиве `errors`, а не
> `fields`.

Код состояния `422` следует соглашению REST для случаев «синтаксически корректно, но
семантически неверно». Для запросов, которые вообще не удаётся разобрать (повреждённый
msgpack, неизвестный сервис), фреймворк использует `400`.

## На стороне клиента {#on-the-client-side}

Проверяйте как `ValidationError` (`422`, когда ваш сервис выбрасывает каноническую
ошибку `ValidationError` или обёрнут с помощью `ValidationMiddleware`), так и
`ErrorCode.INVALID_ARGUMENT` (`400`, когда автоматическая проверка входных данных `@Contract`
в Netron отклоняет вызов):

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

Когда сервис выбрасывает каноническую ошибку `ValidationError` из
`@omnitron-dev/titan/errors` (или `TitanError` при автоматической проверке
`@Contract` в Netron), Netron сериализует `TitanError` и восстанавливает её на
бинарных узлах (а по HTTP преобразует в HTTP-статус и тело JSON), сохраняя
`code`, `httpStatus` и `details`.

:::caution{title="Ловушка двух классов внутри одного процесса"}
При перехвате ошибок валидации **внутри того же процесса** от `ValidationEngine` или
`ValidationMiddleware` (оборачивающих `@Validate` / `@Contract`) выбрасываемый объект
является облегчённым экземпляром `ValidationError` из `@omnitron-dev/titan/validation` —
**не** подклассом `TitanError` из `@omnitron-dev/titan/errors`. Проверка
`e instanceof ValidationError` по классу из `/errors` внутри того же процесса вернёт `false`;
импортируйте соответствующий `ValidationError` из
`@omnitron-dev/titan/validation` или проверяйте
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Структурированные ошибки по полям {#structured-field-errors}

Каждый элемент в `validationErrors` (дублируется в `details.errors`):

| Поле       | Тип        | Значение                                                      |
| ---------- | ---------- | ------------------------------------------------------------- |
| `path`     | `string`   | Путь к некорректному полю через точку (`'address.zip'`)       |
| `message`  | `string`   | Человекочитаемое сообщение (из Zod или переопределённое)      |
| `code`     | `string`   | Код проблемы Zod (`invalid_format`, `too_small`)              |
| `expected` | `unknown?` | Ожидаемое значение (если применимо)                           |
| `received` | `unknown?` | Полученное значение (если применимо)                          |

Поле `path` формируется объединением пути проблемы Zod через `.` — поэтому вложенные
поля выглядят как `'address.zip'`. Фронтенд-формы могут использовать его напрямую:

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

У канонического `ValidationError` есть вспомогательные методы для популярных
форматов и выборок по полям:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` также удобно передавать
в теле ответа API.)

## Ошибки валидации и доменные ошибки {#validation-vs-domain-errors}

Две категории ошибок, которые легко перепутать:

- **`ValidationError`** — входные данные не соответствуют схеме. Статус
  422. Клиенту следует исправить входные данные.
- **Конфликт / доменная ошибка** — входные данные соответствуют схеме, но
  не могут быть применены (email уже занят, заказ уже отправлен).
  Статус 409, выбрасывается через `Errors.conflict(...)` (экземпляр `TitanError` с
  `ErrorCode.CONFLICT`) или `DomainError`. Клиенту следует повторить запрос с
  другими данными или показать доменное сообщение.

Используйте подходящий вариант. Выбрасывание `ValidationError` для случая «email уже
занят» сообщает клиенту, что его email имеет неверный формат, что некорректно.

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

- **Перехват `ValidationError` и повторное выбрасывание как `Error`.** Удаляет
  структурированные детали; клиент видит неинформативную ошибку 500.
- **Ручная валидация в теле метода.** Сводит на нет прирост
  производительности предварительно скомпилированного валидатора и дублирует
  схему. Используйте `@Validate` или `@Contract`.
- **Возврат ошибок валидации как успешного результата.** Ответ 200
  с массивом `errors` вынуждает клиента проверять и HTTP-статус,
  и тело ответа. Выбрасывайте ошибку; пусть фреймворк сам сигнализирует о сбое.

→ Назад к [Обзору валидации](./overview.md).

## Отклонённые HTTP-загрузки {#rejected-http-uploads}

Нативный HTTP-транспорт Node возвращает коррелированный статус `413` до вызова
сервиса, если объявленная длина или передаваемое тело превышает
`maxRequestSize`. Он отбрасывает оставшиеся входные данные без сохранения их фрагментов.
Немедленное закрытие сокета сразу после отправки отказа может сбросить ещё
продолжающуюся загрузку, из-за чего клиент получит `EPIPE` или `ECONNRESET` вместо
результата HTTP. Поэтому транспорт позволяет завершиться передаче как ответа,
так и запроса перед запрошенным закрытием.

Отклонённые загрузки по-прежнему ограничены параметром `requestTimeout`; если при обычном
выполнении запроса этот таймаут был явно отключён, освобождение отклонённого тела
всё равно ограничивается стандартным 30-секундным значением по умолчанию. Клиент, который
так и не завершает загрузку, не сможет удерживать такой отклонённый запрос активным
бесконечно. Ограничения приёма и сервисная валидация остаются независимыми.
