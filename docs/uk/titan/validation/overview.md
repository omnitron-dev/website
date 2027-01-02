---
sidebar_position: 1
id: "uk/titan/validation/overview"
slug: "/uk/docs/titan/validation/overview"
title: "Валідація"
description: "Валідація вхідних даних на межі сервісу на основі схем."
locale: "uk"
canonicalId: "titan/validation/overview"
canonicalSha256: "9a2e8d464d062b81"
---

# Валідація {#validation}

Завдання сервісу — довіряти своїм вхідним даним. Для цього фреймворку потрібно знати, яку *структуру* повинні мати вхідні дані. Система валідації Titan використовує схеми Zod на межі сервісу — декларативно, швидко та безпечно з погляду типізації.

## Що валідує Titan {#what-titan-validates}

За замовчуванням — **лише те, що ви попросите**. Titan не валідує автоматично кожен параметр — це змусило б мати схему для кожного методу, навіть коли система типів уже надає необхідні гарантії.

Де валідація виправдана:

| Межа                                                             | Валідувати  |
| ---------------------------------------------------------------- | ----------- |
| Метод `@Public`, викликаний із клієнта Netron                    | Так         |
| Внутрішній метод, викликаний з іншого `@Service` у межах процесу | Опціонально |
| Приватний допоміжний метод усередині класу                       | Ні          |
| Параметри конструктора                                           | Ні          |

Загальне правило: валідуйте на *межах довіри*. Метод `@Public` є канонічною межею довіри; усе, що надходить мережею, вважається недовіреним, доки не буде розібрано відповідно до схеми.

## Мінімальний приклад {#the-minimal-example}

Автоматична диспетчеризація RPC у Netron валідує **схеми `input`, оголошені через декоратор рівня класу `@Contract(...)`**, розміщений **над** `@Service(...)` (або передані як `@Service({ name, version, contract })`):

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Коли автоматична валідація вхідних даних `@Contract` завершується невдачею під час виклику Netron RPC, тіло методу не виконується, а Netron викидає `TitanError` із кодом `INVALID_ARGUMENT` (`400`, причому деталі щодо полів включаються лише тоді, коли `NODE_ENV === 'development'`, щоб уникнути розкриття схеми).

### Декоратор рівня методу `@Validate` та `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Декоратори методів `@Validate({ input?, output?, options? })`, `@ValidateInput(schema, options?)` та `@ValidateOutput(schema, options?)` записують метадані валідації на методі, але **диспетчеризація RPC у Netron не викликає `ValidationMiddleware` автоматично у `v0.4.47`**. Щоб примусово застосувати валідацію `@Validate`, `@ValidateInput`, `@ValidateOutput` або валідацію `output` / `stream` контракту (яка викидає `ValidationError`, статус `422`), створіть `new ValidationMiddleware(new ValidationEngine())` з `@omnitron-dev/titan/validation` і викличте `applyToInstance(instance)` / `wrapService(instance, contract)` (або `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` для методів лише з `@Validate`):

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## Як працює валідація {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

Для автоматичної диспетчеризації RPC у Netron:

1. Транспорт отримує байти.
2. msgpack декодує їх у список аргументів виклику.
3. Netron знаходить запис `@Contract` рівня класу для методу (`validateMethodInput`) і розбирає перший аргумент відповідно до `contract.input`.
4. У разі успіху: розібране значення передається в тіло методу.
5. У разі невдачі: Netron викидає `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`). Тіло методу не виконується.

Якщо ви також хочете, щоб виконувалися декоратори `@Validate`, схеми `output` або валідація чанків `stream`, обгорніть сервіс за допомогою `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (або `wrapService(instance, contract)` / `wrapMethod(...)`) — ця обгортка виконує валідацію до та після тіла методу й викидає `ValidationError` (`422`). `ValidationEngine` безумовно кешує скомпільовані валідатори після першого використання.

## Що можна описати {#what-you-can-express}

Zod надає повний набір інструментів:

- Примітивні типи (`string`, `number`, `boolean`, `date`).
- Складені типи (`object`, `array`, `tuple`, `union`, `intersection`).
- Уточнення (`min`, `max`, `regex`, `email`, власні предикати).
- Перетворення (`trim`, `toLowerCase`, власні функції відображення).
- Дискриміновані об'єднання (`z.discriminatedUnion`).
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

Тип TypeScript `z.infer<typeof OrderSchema>` — це тип, який бачить тіло вашого методу.

## Параметри результату валідації {#validation-result-options}

Поведінка керується полем `options` (`ValidationOptions`) контракту. Поле `mode` визначає, як обробляються невідомі ключі:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Інші активні поля `ValidationOptions` включають `abortEarly`, `coerce` та `errorFormat` (`'simple' | 'detailed'`). У `v0.4.47` поля `cacheValidators`, `lazyCompilation` та `errorMap` для окремого виклику наявні в типі, але під час виконання нічого не роблять — скомпільовані валідатори кешуються безумовно, а власні карти помилок потрібно реєструвати глобально через `z.setErrorMap(...)`. Точна поведінка за замовчуванням для невідомих ключів залежить від схеми (звичайний `z.object` відкидає невідомі ключі, якщо не застосовано `.strict()` / `.passthrough()`); для продакшен-API задавайте це явно.

## Читайте далі {#read-on}

| Сторінка                               | Коли читати                                            |
| -------------------------------------- | ------------------------------------------------------ |
| [Контракти](./contracts.md)            | Схеми вхідних + вихідних даних методів як контракти    |
| [Обробка помилок](./error-handling.md) | Що бачать клієнти, коли валідація завершується невдачею |
