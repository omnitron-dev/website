---
sidebar_position: 3
id: "ru/titan/validation/error-handling"
slug: "/ru/docs/titan/validation/error-handling"
title: "Обработка ошибок валидации"
description: "Что видят клиенты при сбое валидации — и как настроить этот формат."
locale: "ru"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Обработка ошибок валидации {#validation-error-handling}

Ошибки валидации принимают один из двух форматов в зависимости от того, какой слой их сгенерировал:

- **Автоматическая валидация входных данных `@Contract` в Netron RPC (`validateMethodInput`)**
  выбрасывает `TitanError` с `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` и полем `details.fields`, которое заполняется **только**
  при `NODE_ENV === 'development'` (минимальные подробности в продакшене предотвращают
  раскрытие схемы).
- **`ValidationEngine` / `ValidationMiddleware` (явно оборачивающие `@Validate`
  или `@Contract`)** выбрасывают `ValidationError` (статус `422`) со структурированными
  ошибками по каждому полю.

На этой странице рассмотрены оба формата ошибок и способы настройки клиентских
сообщений валидации.

## Формат ошибок по умолчанию {#default-error-shape}

### Автоматическая ошибка Netron RPC `@Contract` (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Когда встроенный RPC-диспетчер Netron отклоняет некорректный аргумент `input`
контракта `@Contract`, клиенты получают `TitanError` (`400`), а не `ValidationError`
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

### `ValidationError` (`422`) из `@omnitron-dev/titan/errors` и `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Канонический `ValidationError` (из `@omnitron-dev/titan/errors`)
наследуется от `TitanError`, поэтому содержит `code` / `httpStatus` / `details`,
как и любая другая ошибка этого типа. Проблемы валидации находятся в `details.errors`, а
местоположение каждой проблемы задаётся **строкой `path` через точку**:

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
> отличается: там `code` — это строка `'VALIDATION_ERROR'`,
> `statusCode` равен `422`, а метод `toJSON()` возвращает `{ code, message,
> errors }`. Оба варианта предоставляют список проблем в массиве `errors`, а не
> `fields`.

Код состояния `422` следует соглашению REST для ошибок «синтаксически корректно, но
семантически неверно». Для запросов, которые вообще не удаётся разобрать (повреждённый
msgpack, неизвестный сервис), фреймворк использует `400`.

## На стороне клиента {#on-the-client-side}

Проверяйте как `ValidationError` (`422`, когда ваш сервис выбрасывает канонический
`ValidationError` или использует обёртку `ValidationMiddleware`), так и
`ErrorCode.INVALID_ARGUMENT` (`400`, когда автоматическая проверка `@Contract` в Netron
отклоняет вызов):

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

Когда сервис выбрасывает канонический `ValidationError` из
`@omnitron-dev/titan/errors` (или `TitanError` при автоматической проверке
`@Contract` в Netron), Netron сериализует `TitanError` и восстанавливает его на
бинарных узлах (а для HTTP преобразует в HTTP-статус и JSON-тело), сохраняя
`code`, `httpStatus` и `details`.

:::caution{title="Ловушка двух классов внутри одного процесса"}
При перехвате ошибок валидации **внутри одного процесса** из `ValidationEngine` или
`ValidationMiddleware` (оборачивающих `@Validate` / `@Contract`) выброшенный объект
является облегчённым `ValidationError` из `@omnitron-dev/titan/validation`, а **не**
подклассом `TitanError` из `@omnitron-dev/titan/errors`. Проверка
`e instanceof ValidationError` относительно класса из `/errors` внутри одного процесса вернёт `false`;
импортируйте соответствующий `ValidationError` из
`@omnitron-dev/titan/validation` или проверяйте
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Структурированные ошибки полей {#structured-field-errors}

Каждый элемент в `validationErrors` (дублируется в `details.errors`):

| Поле       | Тип        | Значение                                                      |
| ---------- | ---------- | ------------------------------------------------------------- |
| `path`     | `string`   | Путь через точку к ошибочному полю (`'address.zip'`)          |
| `message`  | `string`   | Человекочитаемое сообщение (из Zod или переопределённое)      |
| `code`     | `string`   | Код проблемы Zod (`invalid_format`, `too_small`)              |
| `expected` | `unknown?` | Что ожидалось (когда применимо)                               |
| `received` | `unknown?` | Что было получено (когда применимо)                           |

`path` строится путём объединения пути проблемы Zod через `.` — поэтому вложенные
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

У канонического `ValidationError` есть вспомогательные методы для распространённых
форматов и запросов по отдельным полям:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` также отлично подходят для включения
в тело ответа API.)

## Ошибки валидации и доменные ошибки {#validation-vs-domain-errors}

Две категории ошибок, которые легко перепутать:

- **`ValidationError`** — входные данные не соответствуют схеме. Статус
  422. Клиент должен исправить входные данные.
- **Конфликт / доменная ошибка** — входные данные соответствуют схеме, но
  не могут быть применены (email уже занят, заказ уже отправлен).
  Статус 409, выбрасывается через `Errors.conflict(...)` (`TitanError` с
  `ErrorCode.CONFLICT`) или `DomainError`. Клиент должен повторить запрос с
  другими данными или показать доменное сообщение.

Используйте подходящий вариант. Выбрасывание `ValidationError` в ситуации «email уже
занят» сообщает клиенту «ваш email некорректно отформатирован», что неверно.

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
- **Ручная валидация в теле метода.** Сводит на нет прирост производительности
  от заранее скомпилированного валидатора и дублирует
  схему. Используйте `@Validate` или `@Contract`.
- **Возврат ошибок валидации как успешного результата.** Ответ 200
  с массивом `errors` заставляет клиента проверять как HTTP-статус,
  так и тело ответа. Выбрасывайте ошибку; пусть фреймворк сам сообщает о сбое.

→ Назад к [Обзору валидации](./overview.md).

## Отклонённые HTTP-загрузки {#rejected-http-uploads}

Нативный HTTP-транспорт Node возвращает коррелированный код `413` до вызова
сервиса, если объявленный размер или потоковое тело превышают
`maxRequestSize`. Он отбрасывает оставшиеся входные данные без сохранения их чанков.
Немедленное закрытие сокета сразу после отправки отказа может сбросить ещё
передаваемую загрузку, из-за чего клиент увидит `EPIPE` или `ECONNRESET` вместо
HTTP-результата. Поэтому транспорт даёт потокам ответа и запроса
завершиться перед запрошенным закрытием.

Отклонённые загрузки по-прежнему ограничены параметром `requestTimeout`; если обычное выполнение
запросов явно отключило этот таймаут, стандартное значение по умолчанию в 30 секунд
всё равно ограничивает очистку отклонённого тела. Клиент, который никогда не завершает
загрузку, не сможет бесконечно удерживать этот отклонённый запрос открытым. Лимиты приёма
и сервисная валидация остаются независимыми.
