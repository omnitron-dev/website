---
sidebar_position: 2
id: "ru/titan/validation/contracts"
slug: "/ru/docs/titan/validation/contracts"
title: "Контракты"
description: "Контракты методов — связывают схемы входа и выхода в едином объявлении."
locale: "ru"
canonicalId: "titan/validation/contracts"
canonicalSha256: "e53df0dfc3e42e68"
---

# Контракты {#contracts}

`Contract` объединяет схемы входа и выхода по каждому методу (а также необязательные
метаданные) для всего сервиса. `@Contract` применяет его к **классу**
сервиса, сопоставляя имя каждого метода с его `{ input, output, … }`.

## Базовая структура {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="Порядок декораторов важен для WebSocket / TCP / Unix"}
TypeScript выполняет декораторы класса снизу вверх, и `@Contract` объединяется с
метаданными `'netron:service'` только тогда, когда `'netron:service'` уже существует. Если разместить
`@Contract(...)` **ниже** `@Service(...)`, то `@Service` перезапишет
`'netron:service'` со значением `contract: undefined`: HTTP переключится на резервный вариант
`'validation:contract'`, но WebSocket, TCP и Unix (`RemotePeer`) читают только
`stub.definition.meta` и молча пропустят валидацию. Всегда размещайте
`@Contract(...)` **выше** `@Service(...)` или передавайте
`@Service({ name, version, contract })`.
:::

Каждый `MethodContract` может объявлять `input`, `output`,
`errors` (`Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) и расширение `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Проверка во время выполнения в версии `v0.4.48` разделена на два уровня:

1. **Автоматическая валидация входных данных Netron RPC (`validateMethodInput`).** При каждом
   входящем вызове RPC по HTTP, WebSocket, TCP и Unix Netron разбирает первый
   аргумент по схеме `input` метода перед вызовом обработчика.
   При ошибках выбрасывается `TitanError` с кодом `ErrorCode.INVALID_ARGUMENT` (статус `400`,
   с полем `details.fields`, включаемым только при `NODE_ENV === 'development'`).
   Netron **не** выполняет валидацию `output` или `stream` автоматически.
2. **Полное применение `ValidationMiddleware` (`applyToInstance` / `wrapService`).**
   Обёртывание экземпляра сервиса через
   `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
   (или `wrapService(instance, UsersContract)`) из
   `@omnitron-dev/titan/validation` обеспечивает валидацию `input`, `output` и фрагментов
   `stream` (а `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
   применяет декораторы `@Validate` уровня метода), выбрасывая `ValidationError`
   (статус `422`) при сбое.
3. **Серверные метаданные.** `@Contract` сохраняет контракт в
   `validation:contract` и объединяет его с `netron:service` для серверной
   диспетчеризации и генерации HTTP OpenAPI. Поскольку схемы Zod нельзя
   сериализовать в msgpack, `publicServiceMetadata` явно удаляет `contract`
   перед отправкой определений сервисов по бинарному протоколу Netron.

## Зачем нужны контракты, а не просто схемы {#why-contracts-not-just-schemas}

Декоратор уровня метода `@Validate(mc)` записывает метаданные для `ValidationMiddleware` на
один конкретный метод. Декоратор уровня класса `@Contract` добавляет:

- **Автоматическую валидацию входных данных Netron RPC.** Встраивается напрямую в диспетчеризацию HTTP,
  WebSocket, TCP и Unix без ручного обёртывания экземпляра.
- **Один объект контракта для всего сервиса.** Описывайте `input`/`output` каждого метода
  в едином отображении, импортируйте его и переиспользуйте на клиенте.
- **Опциональную валидацию вывода с `ValidationMiddleware`.** При обёртывании через
  `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
  (или `wrapService(instance, contract)`) отлавливает ошибки вида «вернулся `undefined`,
  хотя обещан `User`» до того, как значение покинет сервис.
- **Серверные метаданные OpenAPI и интроспекции.** Хранятся в определении
  сервиса на сервере (и удаляются из бинарных определений Netron на проводе, поскольку
  схемы Zod не сериализуются в msgpack).
- **Версионирование.** Контракт содержит метаданные, включая `version`,
  наряду с версией сервиса.
- **Схемы ошибок по статусам.** Поле `errors` в `MethodContract`
  связывает схему Zod с каждым HTTP-статусом, который может вернуть метод.

## Версионирование {#versioning}

Версия контракта `version` хранится в его метаданных независимо от
версии сервиса:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Совместимость при выкатке ответов (`checkResponseCompatibility`) {#response-rollout-compatibility}

Перед выкаткой или откатом изменения схемы ответа между независимо
развёртываемыми потребителями и поставщиками проверьте порядок выкатки с помощью
`checkResponseCompatibility({ current, next })` из
`@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`,
`ResponseCompatibility`):

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Каждый образец клонируется через `structuredClone` перед валидацией, чтобы схемы не могли
изменить фикстуры; схема, отклоняющая образцы своей же версии, немедленно выбрасывает ошибку. Используйте `result.rollout` и `result.rollback` в проверках релиза, чтобы
убедиться, должны ли потребители или поставщики развёртываться первыми, либо изменение
имеет статус `blocked` и требует многоэтапного расширения.

## Готовые шаблоны контрактов {#predefined-contract-templates}

Пространство имён `Contracts` поставляет готовые заготовки:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

Для полностью пользовательского контракта также доступен текучий построитель `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Схемы ошибок по HTTP-статусам {#per-status-error-schemas}

`MethodContract` может объявлять полезную нагрузку ошибки для каждого статуса (поле
`errors` имеет тип `Record<number, ZodSchema>` — HTTP-статус → схема полезной
нагрузки):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

Эти схемы являются *типизированными контрактами для выбрасываемых вами ошибок*, а не
автоматическим перехватчиком. Выбрасывайте ошибку, проверенную контрактом, с помощью
`ContractError.create(contract, method, status, payload)` — метод находит
схему для данной пары метода и статуса и разбирает `payload` по ней,
поэтому некорректная полезная нагрузка ошибки падает сразу у источника:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

Статический тип `payload` выводится из контракта через
`ContractTypes.Errors`, поэтому неуказанный статус или полезная нагрузка,
не соответствующая схеме, приводят к ошибке на этапе компиляции.

## Когда использовать `@Validate`, а когда `@Contract` {#when-to-use-validate-vs-contract}

Оба декоратора используют **одну и ту же структуру `MethodContract`** — `@Validate`
принимает один `MethodContract`, а `@Contract` принимает их отображение. Однако в `v0.4.48`
диспетчеризация Netron RPC автоматически применяет только декоратор класса **`@Contract`**
(и только для `input`); декораторы уровня метода **`@Validate`**, `@ValidateInput`,
`@ValidateOutput`, а также проверки `output`/`stream` требуют обёртывания с помощью
`new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
`wrapService` / `wrapMethod`).

| Используйте `@Validate(mc)` (метод), когда …        | Используйте `@Contract(c)` (класс), когда …     |
| --------------------------------------------------- | ----------------------------------------------- |
| Вы обёртываете сервис с `ValidationMiddleware`      | Вам нужна автоматическая валидация ввода Netron RPC |
| Вы хотите аннотировать один метод на месте          | Вы хотите один контракт на множество методов    |
| Схема локальна для данного метода                   | Вам нужен единый переиспользуемый версионируемый контракт |
| Вам также нужна валидация `output` или `stream`     | Вам нужны серверные метаданные HTTP OpenAPI     |

`@Validate` — это декоратор метода для отдельного метода; `@Contract` — это
декоратор класса для всего сервиса. Когда запускается `ValidationMiddleware` и присутствуют
оба декоратора, для данного метода побеждает `@Validate` уровня метода (middleware
проверяет `validation:method` раньше контракта класса). Удобные псевдонимы
`@ValidateInput(schema)` и `@ValidateOutput(schema)` обёртывают `@Validate`
для случаев валидации только входа или только выхода.

## Валидация вывода {#output-validation}

Когда `MethodContract` объявляет `output` **и** сервис обёрнут с помощью
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(или `wrapService(instance, contract)`), возвращаемое значение валидируется (одинаково в dev
и prod; сама диспетчеризация Netron RPC валидирует только `input`). Накладные расходы
невелики, но не равны нулю (~1 мкс на объект). В контракте нет встроенного поля переключения
по окружениям; ограничивайте её самостоятельно (например, опуская `output` вне dev
или через `options`), если профилирование покажет, что это важно. Валидация вывода отлавливает ошибки,
которые иначе ушли бы по сети в виде несовместимых с контрактом ответов.

## Антипаттерны {#anti-patterns}

- **Встроенная схема у каждого метода.** Определяйте схемы один раз (в файле
  `schemas.ts`) и импортируйте их. Встроенные схемы приводят к расхождению
  между сервером и клиентом.
- **Валидация вывода каждого метода.** Оставьте схемы вывода для
  методов с `@Public`. Внутренние методы типизированы TypeScript;
  валидация во время выполнения там лишь создаёт накладные расходы без пользы.
