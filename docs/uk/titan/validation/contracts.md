---
sidebar_position: 2
id: "uk/titan/validation/contracts"
slug: "/uk/docs/titan/validation/contracts"
title: "Контракти"
description: "Контракти методів — поєднання схем вхідних і вихідних даних в єдиному оголошенні."
locale: "uk"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Контракти {#contracts}

`Contract` об'єднує схеми вхідних і вихідних даних для кожного методу (а також необов'язкові метадані) всього сервісу. `@Contract` застосовує його до **класу** сервісу, зіставляючи назву кожного методу з його `{ input, output, … }`.

## Базова структура {#basic-shape}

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

Кожен `MethodContract` може оголошувати `input`, `output`, `errors` (`Record<httpStatus, ZodSchema>`), `stream`, `options` (`ValidationOptions`) та розширення `http` (`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`). Що відбувається при застосуванні контракту — `ValidationMiddleware` обгортає кожен метод, чий контракт оголошує `input` або `output` (`src/validation/validation-middleware.ts`):

1. **Валідація вхідних даних.** Перший аргумент розбирається за схемою `input` методу до виконання тіла методу. У разі помилки викидається `ValidationError` (статус 422).
2. **Валідація вихідних даних.** Повернуте значення розбирається за схемою `output` після виконання тіла методу. У разі помилки викидається та сама `ValidationError` — валідація вихідних даних проходить через ідентичний шлях `validateAsync`, що й вхідні дані. Для методу зі `stream` кожен згенерований елемент валідується за схемою `output`.
3. **Експозиція метаданих.** Декоратор зберігає контракт у метаданих рефлексії (`validation:contract`) та об'єднує його з метаданими сервісу `netron:service`, щоб клієнти (і консоль Omnitron) могли його інтроспектувати.

## Чому контракти, а не просто схеми {#why-contracts-not-just-schemas}

Декоратор рівня методу `@Validate(mc)` валідує один метод на місці. Декоратор рівня класу `@Contract` додає:

- **Один об'єкт контракту для всього сервісу.** Визначайте `input`/`output` кожного методу в єдиній мапі, імпортуйте її та повторно використовуйте на клієнті.
- **Валідація вихідних даних на межі.** Виявляє помилки на кшталт «я повернув `undefined`, хоча обіцяв `User`» до того, як значення покине сервіс. (Працює однаково в dev і prod — див. нижче.)
- **Інтроспекція мережевого формату.** Оскільки контракт зберігається в метаданих сервісу, консоль Omnitron може відображати його для будь-якого зареєстрованого сервісу.
- **Версіонування.** Контракт містить метадані, зокрема `version`, поряд із версією сервісу.
- **Схеми помилок для кожного статусу.** Мапа `errors` у `MethodContract` прив'язує схему Zod до кожного HTTP-статусу, який може повернути метод.

## Версіонування {#versioning}

Поле `version` контракту зберігається в його метаданих незалежно від версії сервісу:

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

Перед розгортанням або відкочуванням зміни схеми відповіді між незалежно розгорнутими читачами та провайдерами перевірте порядок розгортання за допомогою `checkResponseCompatibility({ current, next })` з `@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`, `ResponseCompatibility`):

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

Кожен зразок клонується через `structuredClone` перед валідацією, тому схеми не можуть змінювати фікстури; схема, яка відхиляє зразки своєї власної версії, негайно викидає помилку. Використовуйте `result.rollout` та `result.rollback` у перевірках готовності релізу, щоб підтвердити, чи мають читачі або провайдери розгортатися першими, чи зміна має статус `blocked` і потребує багатоетапного розширення.

## Попередньо визначені шаблони контрактів {#predefined-contract-templates}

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

Для повністю власного контракту також існує fluent-конструктор `contractBuilder()`: `contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Схеми помилок для кожного статусу {#per-status-error-schemas}

`MethodContract` може оголошувати корисне навантаження помилки для кожного статусу (поле `errors` має тип `Record<number, ZodSchema>` — HTTP-статус → схема корисного навантаження):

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

Ці схеми є *типізованими контрактами для помилок, які ви генеруєте*, а не автоматичним перехоплювачем. Викидайте валідовану за контрактом помилку через `ContractError.create(contract, method, status, payload)` — цей виклик знаходить схему для відповідного методу і статусу та розбирає `payload` за нею, тож некоректне корисне навантаження помилки одразу виявляється у джерелі:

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

Статичний тип `payload` виводиться з контракту через `ContractTypes.Errors`, тому неперелічений статус або корисне навантаження, що не відповідає схемі, спричинить помилку під час компіляції.

## Коли використовувати `@Validate`, а коли `@Contract` {#when-to-use-validate-vs-contract}

Обидва декоратори використовують **ту саму структуру `MethodContract`** — `@Validate` приймає один `MethodContract`, а `@Contract` приймає їх мапу. Тож вибір полягає не в тому, *які можливості валідації* ви отримаєте (обидва підтримують `input`, `output`, `errors`, `stream`, `options`), а в тому, *де знаходиться схема* і чи потрібен вам єдиний іменований, версіонований об'єкт контракту з підтримкою інтроспекції.

| Використовуйте `@Validate(mc)` (метод), коли … | Використовуйте `@Contract(c)` (клас), коли … |
| ---------------------------------------------- | -------------------------------------------- |
| Потрібно анотувати один метод на місці         | Потрібен один контракт для багатьох методів  |
| Схема є локальною для цього методу             | Потрібен єдиний перевикористовуваний об'єкт контракту |
| Не потрібен іменований/версіонований контракт  | Контракт стабільний і його варто версіонувати |
| Поверхня контракту невелика / ситуативна       | Клієнти/консоль мають інтроспектувати весь API |

`@Validate` — це декоратор методу для окремого методу; `@Contract` — це декоратор класу для всього сервісу. Коли присутні обидва, для цього методу перемагає `@Validate` на рівні методу (middleware перевіряє `validation:method` перед контрактом класу). Зручні псевдоніми `@ValidateInput(schema)` та `@ValidateOutput(schema)` обгортають `@Validate` для випадків лише з вхідними або лише з вихідними даними.

## Валідація вихідних даних {#output-validation}

Коли `MethodContract` оголошує `output`, повернуте значення валідується (однаково в dev і prod). Витрати невеликі, але ненульові (~1µs на об'єкт). У контракті немає вбудованого поля перемикання залежно від середовища; регулюйте це самостійно (наприклад, не вказуйте `output` поза dev або через `options`), якщо профілювання покаже, що це має значення. Валідація вихідних даних виявляє помилки, які інакше постачалися б як несумісні за мережевим форматом відповіді.

## Антипатерни {#anti-patterns}

- **Схема вбудована в кожному методі.** Визначайте схеми один раз (у файлі `schemas.ts`) та імпортуйте їх. Вбудовані схеми призводять до розбіжностей між сервером і клієнтом.
- **Валідація вихідних даних кожного методу.** Залишайте схеми вихідних даних для методів `@Public`. Внутрішні методи типізовані за допомогою TypeScript; валідація під час виконання там створює зайві витрати без жодної користі.
