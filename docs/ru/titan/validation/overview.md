---
sidebar_position: 1
id: "ru/titan/validation/overview"
slug: "/ru/docs/titan/validation/overview"
title: "Валидация"
description: "Валидация входных данных на границе сервиса на основе схем."
locale: "ru"
canonicalId: "titan/validation/overview"
canonicalSha256: "c5d25a1e05d06e9d"
---

# Валидация {#validation}

Задача сервиса — работать с входными данными, которым можно доверять. Для этого фреймворку необходимо знать, какую *структуру* должны иметь эти данные. Система валидации Titan использует схемы Zod на границе сервиса — декларативно, быстро и с полной типобезопасностью.

## Что валидирует Titan {#what-titan-validates}

По умолчанию — **только то, что вы сами укажете**. Titan не валидирует каждый параметр автоматически: это вынудило бы писать схему для каждого метода даже там, где система типов уже даёт необходимые гарантии.

Где валидация оправдана:

| Граница                                                  | Валидировать |
| -------------------------------------------------------- | ------------ |
| Метод `@Public`, вызываемый из клиента Netron            | Да           |
| Внутренний метод, вызываемый из другого `@Service` внутри процесса | Опционально |
| Приватный вспомогательный метод внутри класса            | Нет          |
| Параметры конструктора                                   | Нет          |

Общее правило: выполняйте валидацию на *границах доверия*. Метод `@Public` — это классическая граница доверия; всё, что приходит по сети, считается недоверенным, пока не пройдёт разбор по схеме.

## Минимальный пример {#the-minimal-example}

Автоматическая диспетчеризация Netron RPC валидирует **схемы `input`, объявленные через декоратор уровня класса `@Contract(...)`** над `@Service(...)` (или переданные через `@Service({ name, version, contract })`):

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

Если автоматическая валидация входных данных по `@Contract` при вызове Netron RPC завершается ошибкой, тело метода не выполняется, а Netron выбрасывает `TitanError` с кодом `INVALID_ARGUMENT` (`400`; подробности по полям включаются только при `NODE_ENV === 'development'`, чтобы не раскрывать структуру схемы).

### Декоратор уровня метода `@Validate` и `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Декораторы методов `@Validate({ input?, output?, options? })`, `@ValidateInput(schema, options?)` и `@ValidateOutput(schema, options?)` записывают метаданные валидации для метода, но **в `v0.4.51` диспетчер Netron RPC не вызывает `ValidationMiddleware` автоматически**. Чтобы применить валидацию `@Validate`, `@ValidateInput`, `@ValidateOutput` или валидацию `output` / `stream` из контракта (которая выбрасывает `ValidationError` со статусом `422`), создайте `new ValidationMiddleware(new ValidationEngine())` из `@omnitron-dev/titan/validation` и вызовите `applyToInstance(instance)` / `wrapService(instance, contract)` (или `wrapMethod(instance, method, middleware.getMethodContract(instance, method))` для методов только с `@Validate`):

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

## Как работает валидация {#how-validation-runs}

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

При автоматической диспетчеризации Netron RPC:

1. Транспорт получает байты.
2. msgpack декодирует их в список аргументов вызова.
3. Netron находит запись для метода в декораторе уровня класса `@Contract` (`validateMethodInput`) и разбирает первый аргумент по схеме `contract.input`.
4. При успехе: разобранное значение передаётся в тело метода.
5. При ошибке: Netron выбрасывает `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`). Тело метода не выполняется.

Если вам также нужно, чтобы выполнялись декораторы `@Validate`, схемы `output` или валидация фрагментов `stream`, оберните сервис с помощью `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)` (или `wrapService(instance, contract)` / `wrapMethod(...)`) — эта обёртка выполняет валидацию до и после тела метода и выбрасывает `ValidationError` (`422`). `ValidationEngine` безусловно кэширует скомпилированные валидаторы после первого использования.

## Что можно описать в схемах {#what-you-can-express}

Zod предоставляет полный набор инструментов:

- Примитивные типы (`string`, `number`, `boolean`, `date`).
- Составные типы (`object`, `array`, `tuple`, `union`, `intersection`).
- Уточнения и проверки (`min`, `max`, `regex`, `email`, пользовательские предикаты).
- Преобразования (`trim`, `toLowerCase`, пользовательские преобразователи).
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

Тип TypeScript `z.infer<typeof OrderSchema>` — это именно тот тип, который получает тело вашего метода.

## Параметры результата валидации {#validation-result-options}

Поведение управляется параметром контракта `options` (`ValidationOptions`). Поле `mode` определяет, как обрабатываются неизвестные ключи:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

К другим действующим полям `ValidationOptions` относятся `abortEarly`, `coerce` и `errorFormat` (`'simple' | 'detailed'`). В `v0.4.51` поля `cacheValidators`, `lazyCompilation` и передаваемый для отдельного вызова `errorMap` присутствуют в типе, но во время выполнения ничего не делают — скомпилированные валидаторы кэшируются безусловно, а пользовательские карты ошибок необходимо регистрировать глобально через `z.setErrorMap(...)`. Точное поведение по умолчанию для неизвестных ключей зависит от схемы (обычный `z.object` отбрасывает неизвестные ключи, если не применены `.strict()` / `.passthrough()`); для продакшен-API задавайте его явно.

## Читайте далее {#read-on}

| Страница                                          | Когда читать                                                                |
| ------------------------------------------------- | --------------------------------------------------------------------------- |
| [Контракты](./contracts.md)                       | Схемы входных и выходных данных для каждого метода в виде контрактов        |
| [Обработка ошибок](./error-handling.md)           | Что видят клиенты при ошибке валидации                                      |
