---
sidebar_position: 2
id: "uk/titan/validation/contracts"
slug: "/uk/docs/titan/validation/contracts"
title: "Контракти"
description: "Контракти методів — зв'язування схем вхідних і вихідних даних в єдиному оголошенні."
locale: "uk"
canonicalId: "titan/validation/contracts"
canonicalSha256: "e53df0dfc3e42e68"
---

# Контракти {#contracts}

`Contract` об'єднує схеми вхідних/вихідних даних для кожного методу (а також необов'язкові метадані) в межах усього сервісу. `@Contract` застосовує його до **класу** сервісу, зіставляючи назву кожного методу з його `{ input, output, … }`.

## Базова структура {#basic-shape}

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

:::caution{title="Порядок декораторів має значення для WebSocket / TCP / Unix"}
TypeScript виконує декоратори класів знизу вгору, і `@Contract` об'єднується з метаданими `'netron:service'` лише тоді, коли `'netron:service'` уже існує. Якщо розмістити `@Contract(...)` **нижче** за `@Service(...)`, то `@Service` перезапише `'netron:service'` зі значенням `contract: undefined`: HTTP перемикається на `'validation:contract'` як запасний варіант, але WebSocket, TCP і Unix (`RemotePeer`) читають лише `stub.definition.meta` та непомітно пропускатимуть валідацію. Завжди розміщуйте `@Contract(...)` **вище** за `@Service(...)` або передавайте `@Service({ name, version, contract })`.
:::

Кожен `MethodContract` може оголошувати `input`, `output`,
`errors` (`Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) та розширення `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Примусова перевірка під час виконання у `v0.4.48` поділяється на два рівні:

1. **Автоматична валідація вхідних даних Netron RPC (`validateMethodInput`).** Під час кожного
   вхідного RPC-виклику через HTTP, WebSocket, TCP або Unix Netron розбирає перший
   аргумент відповідно до схеми `input` методу перед викликом обробника.
   У разі помилки викидається `TitanError` з кодом `ErrorCode.INVALID_ARGUMENT` (статус `400`,
   де `details.fields` додається лише за `NODE_ENV === 'development'`).
   Netron **не** виконує валідацію `output` або `stream` автоматично.
2. **Повний контроль через `ValidationMiddleware` (`applyToInstance` / `wrapService`).**
   Обгортання екземпляра сервісу за допомогою
   `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
   (або `wrapService(instance, UsersContract)`) з
   `@omnitron-dev/titan/validation` забезпечує валідацію `input`, `output` і фрагментів
   `stream` (а `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
   застосовує декоратори `@Validate` на рівні методів), викидаючи `ValidationError`
   (статус `422`) у разі помилки.
3. **Публікація метаданих на стороні сервера.** `@Contract` зберігає контракт у
   `validation:contract` та об'єднує його з `netron:service` для серверної
   диспетчеризації й генерації HTTP OpenAPI. Оскільки схеми Zod не
   серіалізуються у msgpack, `publicServiceMetadata` явно видаляє `contract`
   перед надсиланням описів сервісів через бінарний транспорт Netron.

## Навіщо потрібні контракти, а не лише схеми {#why-contracts-not-just-schemas}

Декоратор методу `@Validate(mc)` записує метадані для `ValidationMiddleware`
безпосередньо для одного методу. Декоратор класу `@Contract` додає:

- **Автоматична валідація вхідних даних Netron RPC.** Вбудована безпосередньо в диспетчеризацію
  HTTP, WebSocket, TCP та Unix без ручного обгортання екземпляра.
- **Один об'єкт контракту для всього сервісу.** Визначайте `input`/`output`
  кожного методу в єдиній мапі, імпортуйте її та повторно використовуйте на клієнті.
- **Необов'язкова валідація вихідних даних через `ValidationMiddleware`.** За умови обгортання через
  `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
  (або `wrapService(instance, contract)`) виявляє помилки на кшталт «повернуто `undefined`,
  хоча обіцяли `User`» ще до того, як значення покине сервіс.
- **Серверні метадані для OpenAPI та інтроспекції.** Зберігаються в описі сервісу
  на стороні сервера (видаляються з бінарних мережевих описів Netron, оскільки
  схеми Zod не серіалізуються у msgpack).
- **Версіонування.** Контракт містить метадані, зокрема `version`,
  поряд із версією сервісу.
- **Схеми помилок для кожного статусу.** Мапа `errors` у `MethodContract`
  прив'язує схему Zod до кожного HTTP-статусу, який може повернути метод.

## Версіонування {#versioning}

Версія контракту (`version`) зберігається в його метаданих незалежно від
версії сервісу:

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

## Сумісність розгортання відповідей (`checkResponseCompatibility`) {#response-rollout-compatibility}

Перед розгортанням або відкатом зміни схеми відповіді між незалежно
розгорнутими споживачами (readers) і постачальниками (providers) перевірте порядок розгортання за допомогою
`checkResponseCompatibility({ current, next })` з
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

Кожен зразок перед валідацією клонується через `structuredClone`, щоб схеми не могли
змінити фікстури; схема, яка відхиляє зразки власної версії, негайно викидає
помилку. Використовуйте `result.rollout` та `result.rollback` у релізних перевірках, щоб
визначити, хто має розгортатися першим — споживачі чи постачальники, або чи зміна має статус
`blocked` і потребує багатоетапного розширення.

## Готові шаблони контрактів {#predefined-contract-templates}

Простір імен `Contracts` постачається з готовими структурами:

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

Для повністю власного контракту також доступний текучий `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Схеми помилок для кожного статусу {#per-status-error-schemas}

`MethodContract` може оголошувати корисне навантаження помилки для кожного статусу (поле
`errors` має тип `Record<number, ZodSchema>` — HTTP-статус → схема
корисного навантаження):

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

Ці схеми є *типізованими контрактами для помилок, які ви генеруєте*, а не
автоматичним перехоплювачем. Викидайте перевірену контрактом помилку за допомогою
`ContractError.create(contract, method, status, payload)` — вона знаходить
схему для відповідної пари метод+статус і розбирає `payload` за нею,
тож некоректне корисне навантаження помилки одразу виявляється у джерелі:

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

Статичний тип `payload` виводиться з контракту через
`ContractTypes.Errors`, тому неоголошений статус або корисне навантаження, яке
не відповідає схемі, призведе до помилки компіляції.

## Коли використовувати `@Validate`, а коли `@Contract` {#when-to-use-validate-vs-contract}

Обидва декоратори мають **однакову структуру `MethodContract`** — `@Validate`
приймає один `MethodContract`, а `@Contract` приймає їхню мапу. Проте у `v0.4.48`
диспетчеризація Netron RPC автоматично застосовує лише декоратор класу **`@Contract`**
(і тільки для `input`); декоратори рівня методу **`@Validate`**, `@ValidateInput`,
`@ValidateOutput`, а також перевірки `output`/`stream` вимагають обгортання через
`new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
`wrapService` / `wrapMethod`).

| Використовуйте `@Validate(mc)` (метод), коли …        | Використовуйте `@Contract(c)` (клас), коли …                     |
| ------------------------------------------------------ | ---------------------------------------------------------------- |
| Ви обгортаєте сервіс у `ValidationMiddleware`          | Ви хочете автоматичну валідацію вхідних даних Netron RPC         |
| Ви хочете анотувати один метод безпосередньо на місці  | Ви хочете один контракт, що охоплює багато методів               |
| Схема є локальною для цього методу                     | Ви хочете єдиний повторно використовуваний версіонований контракт |
| Вам також потрібна валідація `output` або `stream`     | Вам потрібні серверні метадані HTTP OpenAPI                      |

`@Validate` — це декоратор рівня окремого методу; `@Contract` — це
декоратор класу для всього сервісу. Коли виконується `ValidationMiddleware` і присутні обидва
декоратори, для відповідного методу пріоритет має `@Validate` рівня методу (проміжне ПЗ
перевіряє `validation:method` перед контрактом класу). Зручні псевдоніми
`@ValidateInput(schema)` та `@ValidateOutput(schema)` обгортають `@Validate`
для випадків валідації лише вхідних або лише вихідних даних.

## Валідація вихідних даних {#output-validation}

Коли `MethodContract` оголошує `output` **і** сервіс обгорнутий за допомогою
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(або `wrapService(instance, contract)`), повернене значення валідується (однаково в dev
і prod; сама диспетчеризація Netron RPC валідує лише `input`). Витрати
невеликі, але ненульові (~1µs на об'єкт). У контракті немає вбудованого поля
перемикання за середовищем; за потреби керуйте цим самостійно (наприклад, не вказуйте `output` поза dev
або використовуйте `options`), якщо профілювання покаже, що це має значення. Валідація вихідних даних виявляє помилки,
які інакше потрапили б у продакшн як несумісні з мережевим протоколом відповіді.

## Антипатерни {#anti-patterns}

- **Вбудовування схеми безпосередньо в кожен метод.** Визначайте схеми один раз (у файлі
  `schemas.ts`) та імпортуйте їх. Вбудовані схеми призводять до розбіжностей
  між сервером і клієнтом.
- **Валідація вихідних даних кожного методу.** Залиште схеми вихідних даних для
  методів із `@Public`. Внутрішні методи типізовані за допомогою TypeScript;
  валідація під час виконання там створює зайві витрати без жодної користі.
