---
sidebar_position: 3
id: "ru/titan/validation/error-handling"
slug: "/ru/docs/titan/validation/error-handling"
title: "Обработка ошибок валидации"
description: "Что видят клиенты при сбое валидации — и как настроить формат ответа."
locale: "ru"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Обработка ошибок валидации {#validation-error-handling}

При сбое валидации фреймворк выбрасывает `ValidationError`. Клиент получает по сети тот же класс с теми же данными. На этой странице описано, что содержится в ошибке и как настроить её формат для клиента.

## Формат ошибки по умолчанию {#default-error-shape}

Канонический класс `ValidationError` (из `@omnitron-dev/titan/errors`) наследуется от `TitanError`, поэтому, как и любая другая ошибка, содержит поля `code` / `httpStatus` / `details`. Список проблем валидации находится в `details.errors`, а расположение каждой проблемы задаётся **строкой `path` через точку**:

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

> Облегчённый класс `ValidationError` из `@omnitron-dev/titan/validation` (используемый в `ValidationEngine`) отличается: в нём `code` — это строка `'VALIDATION_ERROR'`, а `statusCode` равен `422`, при этом метод `toJSON()` возвращает `{ code, message, errors }`. Оба класса предоставляют список проблем в массиве `errors`, а не `fields`.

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

Ошибка сохраняется при передаче по сети — Netron сериализует `TitanError` и восстанавливает его на стороне получателя как экземпляр того же класса (иерархия классов общая через `@omnitron-dev/netron-protocol`), поэтому поля `code`, `httpStatus` и `details` доходят в неизменном виде.

:::caution{title="Ловушка с двумя классами внутри одного процесса"}
При перехвате ошибок валидации **внутри процесса** (вне сетевой десериализации Netron) `ValidationEngine`, `@Validate` и `@Contract` выбрасывают облегчённый `ValidationError` из `@omnitron-dev/titan/validation` — а **не** подкласс `TitanError` из `@omnitron-dev/titan/errors`. Проверка `e instanceof ValidationError` по классу из `/errors` внутри процесса вернёт `false`; импортируйте соответствующий `ValidationError` из `@omnitron-dev/titan/validation` или проверяйте `e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Структурированные ошибки полей {#structured-field-errors}

Каждая запись в `validationErrors` (дублируется в `details.errors`):

| Поле       | Тип        | Значение                                                      |
| ---------- | ---------- | ------------------------------------------------------------- |
| `path`     | `string`   | Путь к проблемному полю через точку (`'address.zip'`)         |
| `message`  | `string`   | Человекочитаемое сообщение (от Zod или переопределённое)      |
| `code`     | `string`   | Код проблемы Zod (`invalid_format`, `too_small`)              |
| `expected` | `unknown?` | Что ожидалось (когда применимо)                               |
| `received` | `unknown?` | Что было получено (когда применимо)                           |

`path` формируется путём объединения пути проблемы Zod через `.` — поэтому вложенные поля выглядят как `'address.zip'`. Фронтенд-формы могут использовать его напрямую:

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

Канонический `ValidationError` предоставляет вспомогательные методы для распространённых форматов и выборки по отдельным полям:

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

Две категории ошибок, которые легко перепутать:

- **`ValidationError`** — входные данные не соответствуют схеме. Статус 422. Клиент должен исправить входные данные.
- **Конфликт / доменная ошибка** — входные данные соответствуют схеме, но не могут быть применены (email уже занят, заказ уже отправлен). Статус 409, выбрасывается через `Errors.conflict(...)` (`TitanError` с `ErrorCode.CONFLICT`) или через `DomainError`. Клиент должен повторить запрос с другими данными или показать доменное сообщение.

Используйте подходящую категорию. Выброс `ValidationError` для ошибки «email уже занят» сообщает клиенту «ваш email имеет неверный формат», что некорректно.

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

- **Перехват `ValidationError` и повторный выброс как `Error`.** Удаляет структурированные детали; клиент получает неинформативную ошибку 500.
- **Ручная валидация в теле метода.** Сводит на нет прирост производительности от предварительно скомпилированного валидатора и дублирует схему. Используйте `@Validate` или `@Contract`.
- **Возврат ошибок валидации как успешных значений.** Ответ 200 с массивом `errors` заставляет клиента проверять как HTTP-статус, так и тело ответа. Выбрасывайте ошибку — пусть фреймворк сам сигнализирует о сбое.

→ Назад к [Обзору валидации](./overview.md).

## Отклонённые HTTP-загрузки {#rejected-http-uploads}

Нативный HTTP-транспорт Node возвращает коррелированный ответ `413` ещё до вызова сервиса, если объявленная длина или передаваемое потоком тело запроса превышает `maxRequestSize`. При этом оставшиеся входные данные отбрасываются без сохранения их фрагментов. Немедленное закрытие сокета сразу после отправки отказа может сбросить ещё продолжающуюся загрузку, из-за чего клиент увидит `EPIPE` или `ECONNRESET` вместо HTTP-ответа. Поэтому транспорт позволяет завершиться передаче ответа и запроса перед запрошенным закрытием соединения.

Отклонённые загрузки по-прежнему ограничены тайм-аутом `requestTimeout`; если для обычного выполнения запросов этот тайм-аут явно отключён, утилизация отклонённого тела всё равно ограничивается стандартным значением по умолчанию в 30 секунд. Клиент, который так и не завершает загрузку, не сможет бесконечно удерживать такой отклонённый запрос активным. Ограничения приёма запросов и валидация на уровне сервиса остаются независимыми.
