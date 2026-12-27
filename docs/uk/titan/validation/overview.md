---
sidebar_position: 1
id: "uk/titan/validation/overview"
slug: "/uk/docs/titan/validation/overview"
title: "Валідація"
description: "Валідація вхідних даних на межі сервісу на основі схем."
locale: "uk"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Валідація {#validation}

Завдання сервісу — довіряти своїм вхідним даним. Для цього фреймворк повинен знати *структуру*, яку ці дані мають мати. Система валідації Titan використовує схеми Zod на межі сервісу — декларативно, швидко та безпечно щодо типів.

## Що валідує Titan {#what-titan-validates}

Типово — **лише те, про що ви його попросите**. Titan не валідує автоматично кожен параметр — це змусило б описувати схему для кожного методу навіть тоді, коли система типів уже надає вам потрібні гарантії.

Де валідація доцільна:

| Межа                                                             | Валідація   |
| ---------------------------------------------------------------- | ----------- |
| Метод `@Public`, викликаний із клієнта Netron                    | Так         |
| Внутрішній метод, викликаний з іншого `@Service` у межах процесу | Опціонально |
| Приватний допоміжний метод усередині класу                       | Ні          |
| Параметри конструктора                                           | Ні          |

Загальне правило: виконуйте валідацію на *межах довіри*. Метод `@Public` є канонічною межею довіри; усе, що надходить мережею, вважається недовіреним, доки його не буде розпарсено за схемою.

## Мінімальний приклад {#the-minimal-example}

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

`@Validate` перевіряє **перший аргумент** методу за схемою `input`. Для поширених випадків існують скорочення `@ValidateInput(schema, options?)` та `@ValidateOutput(schema, options?)`.

Тіло методу `create` виконується лише тоді, коли вхідні дані проходять валідацію. Інакше сторона виклику отримує типізовану помилку `ValidationError` із повідомленнями про помилки на рівні полів зі схеми.

## Як виконується валідація {#how-validation-runs}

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

Валідація відбувається **до** виконання тіла методу як частина диспетчеризації виклику Netron:

1. Транспорт отримує байти.
2. msgpack декодує їх в об'єкт аргументу виклику.
3. `@Validate({ input })` (або `@Contract` на рівні класу) перевіряє перший аргумент методу за схемою.
4. У разі успіху: розпарсене (і, можливо, трансформоване) значення замінює необроблені вхідні дані. Тіло методу виконується з уже довіреним значенням.
5. У разі помилки: клієнту надсилається `ValidationError`. Тіло методу не виконується.

Схема **попередньо компілюється** під час застосування декоратора, а не під час кожного виклику. Накладні витрати на валідацію одного виклику для типових схем становлять лічені мікросекунди.

## Що можна описати {#what-you-can-express}

Zod надає повний набір інструментів:

- Примітивні типи (`string`, `number`, `boolean`, `date`).
- Складені типи (`object`, `array`, `tuple`, `union`, `intersection`).
- Уточнення та обмеження (`min`, `max`, `regex`, `email`, власні предикати).
- Трансформації (`trim`, `toLowerCase`, власні перетворення).
- Розмічені об'єднання (`z.discriminatedUnion`).
- Рекурсивні схеми (`z.lazy`).
- Брендовані типи (`.brand<'UserId'>`).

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

Тип TypeScript `z.infer<typeof OrderSchema>` — це саме той тип, який бачить тіло вашого методу.

## Параметри результату валідації {#validation-result-options}

Поведінка керується параметром `options` контракту (`ValidationOptions`). Поле `mode` визначає, як обробляються невідомі ключі:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Інші параметри `ValidationOptions` включають `abortEarly`, `coerce`, `errorFormat` (`'simple' | 'detailed'`), `errorMap` та `cacheValidators`. Точна типова поведінка залежить від схеми (звичайний `z.object` відкидає невідомі ключі, якщо не застосовано `.strict()`/`.passthrough()`); для продакшн-API задавайте це явно.

## Читайте далі {#read-on}

| Сторінка                               | Коли читати                                                     |
| -------------------------------------- | --------------------------------------------------------------- |
| [Контракти](./contracts.md)            | Схеми вхідних і вихідних даних для окремих методів як контракти |
| [Обробка помилок](./error-handling.md) | Що бачать клієнти, коли валідація не проходить                 |
