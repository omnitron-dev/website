---
sidebar_position: 1
id: "ru/titan/validation/overview"
slug: "/ru/docs/titan/validation/overview"
title: "Валидация"
description: "Валидация входных данных на границе сервиса на основе схем."
locale: "ru"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Валидация {#validation}

Задача сервиса — работать с достоверными входными данными. Для этого фреймворк должен знать, какую *структуру* эти данные должны иметь. Система валидации Titan использует схемы Zod на границе сервиса — декларативно, быстро и типобезопасно.

## Что валидирует Titan {#what-titan-validates}

По умолчанию — **только то, что вы сами укажете**. Titan не валидирует каждый параметр автоматически: это заставило бы описывать схему для каждого метода даже там, где система типов уже даёт необходимые гарантии.

Где валидация оправдана:

| Граница                                                          | Валидировать |
| ---------------------------------------------------------------- | ------------ |
| Метод `@Public`, вызываемый клиентом Netron                      | Да           |
| Внутренний метод, вызываемый другим `@Service` в том же процессе | Опционально  |
| Приватный вспомогательный метод внутри класса                    | Нет          |
| Параметры конструктора                                           | Нет          |

Общее правило: выполняйте валидацию на *границах доверия*. Метод `@Public` — классическая граница доверия: всё, что приходит по сети, считается недоверенным до тех пор, пока не пройдёт разбор по схеме.

## Минимальный пример {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` проверяет **первый аргумент** метода по схеме `input`. Для частых случаев существуют сокращения `@ValidateInput(schema, options?)` и `@ValidateOutput(schema, options?)`.

Тело `create` выполняется только в том случае, если входные данные прошли валидацию. В противном случае вызывающая сторона получает типизированную ошибку `ValidationError` с сообщениями об ошибках по отдельным полям из схемы.

## Как выполняется валидация {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Валидация выполняется **до** тела метода, на этапе диспетчеризации вызова Netron:

1. Транспорт принимает байты.
2. msgpack декодирует их в объект аргументов вызова.
3. `@Validate({ input })` (или декоратор уровня класса `@Contract`) применяет схему к первому аргументу метода.
4. При успехе: разобранное (и при необходимости преобразованное) значение заменяет исходные входные данные. Тело метода запускается уже с доверенным значением.
5. При ошибке: клиенту отправляется `ValidationError`. Тело метода не выполняется.

Схема **предварительно компилируется** при применении декоратора, а не при каждом вызове. Для типовых схем накладные расходы на валидацию одного вызова составляют микросекунды.

## Что можно описать в схеме {#what-you-can-express}

Zod предоставляет полный набор возможностей:

- Примитивные типы (`string`, `number`, `boolean`, `date`).
- Составные типы (`object`, `array`, `tuple`, `union`, `intersection`).
- Ограничения и уточнения (`min`, `max`, `regex`, `email`, пользовательские предикаты).
- Преобразования (`trim`, `toLowerCase`, пользовательские преобразования).
- Размеченные объединения (`z.discriminatedUnion`).
- Рекурсивные схемы (`z.lazy`).
- Брендированные типы (`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

TypeScript-тип `z.infer<typeof OrderSchema>` — это именно тот тип, который видит тело вашего метода.

## Параметры результата валидации {#validation-result-options}

Поведение управляется полем `options` контракта (`ValidationOptions`). Поле `mode` определяет, как обрабатываются неизвестные ключи:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Среди других параметров `ValidationOptions` — `abortEarly`, `coerce`, `errorFormat` (`'simple' | 'detailed'`), `errorMap` и `cacheValidators`. Точное поведение по умолчанию зависит от схемы (обычный `z.object` отбрасывает неизвестные ключи, если не применены `.strict()`/`.passthrough()`); для продакшн-API задавайте режим явно.

## Читайте далее {#read-on}

| Страница                                | Когда стоит прочитать                                      |
| --------------------------------------- | ---------------------------------------------------------- |
| [Контракты](./contracts.md)             | Схемы входа и выхода для каждого метода в виде контрактов  |
| [Обработка ошибок](./error-handling.md) | Что видят клиенты при ошибке валидации                     |
