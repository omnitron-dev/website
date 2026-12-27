---
sidebar_position: 2
id: "ru/titan/validation/contracts"
slug: "/ru/docs/titan/validation/contracts"
title: "Контракты"
description: "Контракты методов — привязка схем ввода и вывода в виде единого объявления."
locale: "ru"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Контракты {#contracts}

`Contract` объединяет схемы ввода и вывода для каждого метода (а также необязательные метаданные) в масштабах всего сервиса. Декоратор `@Contract` применяет его к **классу** сервиса, сопоставляя имя каждого метода с его описанием `{ input, output, … }`.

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

Каждый `MethodContract` может объявлять `input`, `output`, `errors` (`Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) и расширение `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Что происходит при применении контракта: `ValidationMiddleware` оборачивает каждый метод, чей контракт объявляет `input` или `output` (`src/validation/validation-middleware.ts`):

1. **Валидация ввода.** Перед выполнением тела метода первый аргумент разбирается по схеме `input` этого метода. При ошибке выбрасывается `ValidationError` (статус 422).
2. **Валидация вывода.** После выполнения тела метода возвращаемое значение разбирается по схеме `output`. При ошибке выбрасывается тот же `ValidationError` — валидация вывода проходит через тот же путь `validateAsync`, что и ввод. Для метода `stream` по схеме `output` валидируется каждый порождаемый элемент.
3. **Экспорт метаданных.** Декоратор сохраняет контракт в метаданных рефлексии (`validation:contract`) и объединяет его с метаданными сервиса `netron:service`, благодаря чему клиенты (и консоль Omnitron) могут выполнять его интроспекцию.

## Зачем нужны контракты, а не просто схемы {#why-contracts-not-just-schemas}

Декоратор уровня метода `@Validate(mc)` валидирует один метод по месту. Декоратор уровня класса `@Contract` добавляет следующее:

- **Единый объект контракта для всего сервиса.** Опишите `input`/`output` каждого метода в одном отображении, импортируйте его и переиспользуйте на клиенте.
- **Валидация вывода на границе.** Отлавливает ошибки вида «я вернул `undefined`, когда обещал `User`» ещё до того, как значение покинет сервис. (Выполняется как в dev, так и в prod — см. ниже.)
- **Интроспекция сетевого формата.** Поскольку контракт хранится в метаданных сервиса, консоль Omnitron может отображать его для любого зарегистрированного сервиса.
- **Версионирование.** Контракт хранит метаданные, включая `version`, наряду с версией сервиса.
- **Схемы ошибок для каждого статуса.** Поле `errors` в `MethodContract` привязывает схему Zod к каждому HTTP-статусу, который может вернуть метод.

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

## Готовые шаблоны контрактов {#predefined-contract-templates}

Пространство имён `Contracts` поставляется с готовыми формами:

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

Для полностью пользовательского контракта также предусмотрен текучий построитель `contractBuilder()`: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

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

Эти схемы представляют собой *типизированные контракты для выбрасываемых вами ошибок*, а не автоматический перехватчик. Выбрасывайте валидируемую по контракту ошибку через `ContractError.create(contract, method, status, payload)` — метод находит схему для этой пары «метод + статус» и разбирает по ней `payload`, поэтому некорректная полезная нагрузка ошибки сразу же отсекается в источнике:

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

Статический тип `payload` выводится из контракта через `ContractTypes.Errors`, поэтому неучтённый статус или полезная нагрузка, не соответствующая схеме, вызывают ошибку на этапе компиляции.

## Когда использовать `@Validate`, а когда `@Contract` {#when-to-use-validate-vs-contract}

Оба декоратора работают с **одной и той же структурой `MethodContract`**: `@Validate` принимает один `MethodContract`, а `@Contract` — карту таких контрактов. Поэтому выбор зависит не от *набора возможностей валидации* (оба поддерживают `input`, `output`, `errors`, `stream`, `options`), а от того, *где живёт схема* и нужен ли вам единый именованный, версионируемый и интроспектируемый объект контракта.

| Используйте `@Validate(mc)` (метод), когда …        | Используйте `@Contract(c)` (класс), когда …     |
| --------------------------------------------------- | ----------------------------------------------- |
| Нужно аннотировать один метод по месту              | Нужен единый контракт, охватывающий много методов |
| Схема локальна для этого метода                     | Нужен единый переиспользуемый объект контракта  |
| Именованный/версионируемый контракт не требуется    | Контракт стабилен и его стоит версионировать    |
| Поверхность контракта невелика или ситуативна       | Клиенты/консоль должны интроспектировать весь API |

`@Validate` — декоратор для отдельного метода; `@Contract` — декоратор класса для всего сервиса. Когда присутствуют оба, для этого метода побеждает `@Validate` уровня метода (middleware проверяет `validation:method` раньше контракта класса). Удобные псевдонимы `@ValidateInput(schema)` и `@ValidateOutput(schema)` оборачивают `@Validate` для случаев только с вводом или только с выводом.

## Валидация вывода {#output-validation}

Когда `MethodContract` объявляет `output`, возвращаемое значение валидируется (как в dev, так и в prod). Накладные расходы невелики, но не нулевые (~1 мкс на объект). Встроенного поля-переключателя по окружениям в контракте нет; при необходимости управляйте этим самостоятельно (например, опускайте `output` вне dev или настраивайте через `options`), если профилирование покажет, что это существенно. Валидация вывода отлавливает ошибки, которые иначе ушли бы наружу в виде ответов, несовместимых по сетевому формату.

## Антипаттерны {#anti-patterns}

- **Встраивание схемы прямо у каждого метода.** Объявляйте схемы один раз (в файле `schemas.ts`) и импортируйте их. Встроенные схемы приводят к расхождению между сервером и клиентом.
- **Валидация вывода каждого метода.** Оставьте схемы вывода для методов `@Public`. Внутренние методы типизированы TypeScript; валидация во время выполнения там лишь создаёт лишние накладные расходы без пользы.
