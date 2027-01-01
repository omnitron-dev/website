---
sidebar_position: 2
id: "ru/titan/validation/contracts"
slug: "/ru/docs/titan/validation/contracts"
title: "Контракты"
description: "Контракты методов — привязка схем ввода и вывода в виде единого объявления."
locale: "ru"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Контракты {#contracts}

`Contract` объединяет схемы ввода и вывода для каждого метода (а также необязательные метаданные) для всего сервиса целиком. Декоратор `@Contract` применяет его к **классу** сервиса, сопоставляя имя каждого метода с его описанием `{ input, output, … }`.

## Базовая структура {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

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

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

Каждый `MethodContract` может объявлять поля `input`, `output`, `errors` (`Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) и расширение `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Что происходит при применении контракта: `ValidationMiddleware` оборачивает каждый метод, контракт которого объявляет `input` или `output` (`src/validation/validation-middleware.ts`):

1. **Валидация входных данных.** Перед выполнением тела метода первый аргумент разбирается по схеме `input` этого метода. При ошибке выбрасывается `ValidationError` (статус 422).
2. **Валидация выходных данных.** После выполнения тела метода возвращаемое значение проверяется по схеме `output`. Ошибки выбрасывают тот же `ValidationError` — валидация выходных данных проходит через тот же конвейер `validateAsync`, что и входные данные. Для метода с `stream` каждый порождённый элемент валидируется по схеме `output`.
3. **Раскрытие метаданных.** Декоратор сохраняет контракт в метаданных рефлексии (`validation:contract`) и объединяет его с метаданными сервиса `netron:service`, чтобы клиенты (и консоль Omnitron) могли выполнять его интроспекцию.

## Зачем использовать контракты вместо отдельных схем {#why-contracts-not-just-schemas}

Декоратор уровня метода `@Validate(mc)` валидирует один конкретный метод на месте. Декоратор уровня класса `@Contract` добавляет следующее:

- **Единый объект контракта для всего сервиса.** Определите `input`/`output` каждого метода в одной структуре, импортируйте её и переиспользуйте на клиенте.
- **Валидация выходных данных на границе.** Отлавливает ошибки вроде «я вернул `undefined`, хотя обещал `User`» до того, как значение покинет сервис. (Работает как в dev-, так и в prod-режиме — подробнее см. ниже.)
- **Интроспекция формата передачи.** Поскольку контракт хранится в метаданных сервиса, консоль Omnitron может отобразить его для любого зарегистрированного сервиса.
- **Версионирование.** Контракт содержит метаданные, включая поле `version`, наряду с версией сервиса.
- **Схемы ошибок для каждого статуса.** Поле `errors` в `MethodContract` привязывает Zod-схему к каждому HTTP-статусу, который может вернуть метод.

## Версионирование {#versioning}

Поле `version` контракта хранится в его метаданных независимо от версии сервиса:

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

Перед выкаткой или откатом изменения схемы ответа между независимо развёртываемыми читателями и поставщиками проверьте порядок развёртывания с помощью `checkResponseCompatibility({ current, next })` из `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`):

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

Каждый образец клонируется через `structuredClone` перед валидацией, чтобы схемы не могли изменять фикстуры; схема, отклоняющая образцы собственной версии, немедленно выбрасывает ошибку. Используйте `result.rollout` и `result.rollback` в проверках релиза, чтобы подтвердить, кого нужно развёртывать первым — читателей или поставщиков, либо является ли изменение заблокированным (`blocked`) и требует многошагового расширения.

## Предопределённые шаблоны контрактов {#predefined-contract-templates}

Пространство имён `Contracts` поставляется с готовыми шаблонами:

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

Для полностью пользовательского контракта также доступен текучий построитель `contractBuilder()`: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Схемы ошибок для каждого статуса {#per-status-error-schemas}

`MethodContract` может объявлять полезную нагрузку ошибки для каждого статуса (поле `errors` имеет тип `Record<number, ZodSchema>` — HTTP-статус → схема полезной нагрузки):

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

Эти схемы представляют собой *типизированные контракты для выбрасываемых вами ошибок*, а не автоматический перехватчик. Выбрасывайте ошибку, валидированную по контракту, с помощью `ContractError.create(contract, method, status, payload)` — этот метод находит схему для данной комбинации метода и статуса и проверяет `payload` по ней, поэтому некорректная полезная нагрузка ошибки обнаруживается сразу у источника:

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

Статический тип `payload` выводится из контракта через `ContractTypes.Errors`, поэтому неуказанный статус или не соответствующая схеме полезная нагрузка вызовут ошибку на этапе компиляции.

## Когда использовать `@Validate`, а когда `@Contract` {#when-to-use-validate-vs-contract}

Оба декоратора используют **одну и ту же структуру `MethodContract`** — `@Validate` принимает один `MethodContract`, а `@Contract` принимает их отображение. Поэтому выбор зависит не от того, *какие функции валидации* вы получите (оба поддерживают `input`, `output`, `errors`, `stream`, `options`), а от того, *где хранится схема* и нужен ли вам единый именованный, версионируемый и доступный для интроспекции объект контракта.

| Используйте `@Validate(mc)` (метод), когда … | Используйте `@Contract(c)` (класс), когда … |
| -------------------------------------------- | ------------------------------------------- |
| Вы хотите аннотировать один метод на месте   | Вы хотите один контракт для множества методов |
| Схема локальна для этого метода              | Вам нужен единый переиспользуемый объект контракта |
| Вам не нужен именованный/версионируемый контракт | Контракт стабилен и его стоит версионировать |
| Поверхность контракта мала / ситуативна      | Клиенты или консоль должны интроспектировать весь API |

`@Validate` — это декоратор для отдельного метода; `@Contract` — декоратор класса для всего сервиса. Когда присутствуют оба, для данного метода побеждает `@Validate` на уровне метода (middleware проверяет `validation:method` перед контрактом класса). Удобные псевдонимы `@ValidateInput(schema)` и `@ValidateOutput(schema)` оборачивают `@Validate` для случаев только с входными или только с выходными данными.

## Валидация выходных данных {#output-validation}

Когда `MethodContract` объявляет `output`, возвращаемое значение валидируется (как в dev, так и в prod). Затраты невелики, но не равны нулю (~1 мкс на объект). В контракте нет встроенного поля для переключения по окружениям; при необходимости управляйте этим самостоятельно (например, не указывайте `output` вне dev-среды или через `options`), если профилирование покажет, что это важно. Валидация выходных данных отлавливает ошибки, которые иначе отправились бы как несовместимые по формату ответы.

## Антипаттерны {#anti-patterns}

- **Схемы, определённые встроенно у каждого метода.** Объявляйте схемы один раз (в файле `schemas.ts`) и импортируйте их. Встроенные схемы приводят к расхождению между сервером и клиентом.
- **Валидация выходных данных каждого метода.** Оставьте схемы вывода для `@Public`-методов. Внутренние методы типизированы TypeScript; валидация во время выполнения там создаёт накладные расходы без какой-либо пользы.
