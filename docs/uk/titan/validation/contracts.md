---
sidebar_position: 2
id: "uk/titan/validation/contracts"
slug: "/uk/docs/titan/validation/contracts"
title: "Контракти"
description: "Контракти методів — зв’язуйте вхідні та вихідні схеми в єдиному оголошенні."
locale: "uk"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Контракти {#contracts}

`Contract` об’єднує схеми входу й виходу для окремих методів (а також опційні метадані) для всього сервісу. `@Contract` застосовує його до **класу** сервісу, зіставляючи назву кожного методу з його `{ input, output, … }`.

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

Кожен `MethodContract` може оголошувати `input`, `output`,
`errors` (`Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) та розширення `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
Що відбувається під час застосування контракту — `ValidationMiddleware`
обгортає кожен метод, чий контракт оголошує `input` або `output`
(`src/validation/validation-middleware.ts`):

1. **Валідація входу.** Перший аргумент парситься відповідно до
   `input` методу до виконання тіла методу. У разі помилки викидається
   `ValidationError` (статус 422).
2. **Валідація виходу.** Повернене значення парситься відповідно до
   `output` після виконання тіла методу. У разі помилки викидається той
   самий `ValidationError` — валідація виходу проходить тим самим шляхом
   `validateAsync`, що й вхідна. Для методу `stream` кожен згенерований
   елемент валідується за `output`.
3. **Експозиція метаданих.** Декоратор зберігає контракт у метаданих
   рефлексії (`validation:contract`) і об’єднує його з метаданими
   сервісу `netron:service`, щоб клієнти (і консоль Omnitron) могли
   виконувати його інтроспекцію.

## Навіщо потрібні контракти, а не просто схеми {#why-contracts-not-just-schemas}

Декоратор рівня методу `@Validate(mc)` валідує один метод на місці.
Декоратор рівня класу `@Contract` додає:

- **Один об’єкт контракту для всього сервісу.** Визначайте
  `input`/`output` кожного методу в єдиному відображенні, імпортуйте
  його та повторно використовуйте на клієнті.
- **Валідація виходу на межі сервісу.** Виявляє помилки на кшталт «я
  повернув `undefined`, коли обіцяв `User`», перш ніж значення залишить
  сервіс. (Працює як у dev, так і в prod — див. нижче.)
- **Інтроспекція мережевого формату.** Оскільки контракт зберігається в
  метаданих сервісу, консоль Omnitron може відобразити його для
  будь-якого зареєстрованого сервісу.
- **Версіонування.** Контракт містить метадані, зокрема `version`,
  поряд із версією сервісу.
- **Схеми помилок для кожного статусу.** Відображення `errors` у
  `MethodContract` прив’язує схему Zod до кожного HTTP-статусу, який
  може повернути метод.

## Версіонування {#versioning}

`version` контракту зберігається в його метаданих незалежно від версії
сервісу:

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

## Попередньо визначені шаблони контрактів {#predefined-contract-templates}

Простір імен `Contracts` постачає готові структури:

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

Для повністю кастомного контракту також існує текучий `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Схеми помилок для кожного статусу {#per-status-error-schemas}

`MethodContract` може оголошувати корисне навантаження помилки для
кожного статусу (поле `errors` має тип `Record<number, ZodSchema>` —
HTTP-статус → схема корисного навантаження):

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

Ці схеми є *типізованими контрактами для помилок, які ви викидаєте*, а
не автоматичним перехоплювачем. Викидайте провалідовану контрактом
помилку за допомогою
`ContractError.create(contract, method, status, payload)` — він знаходить
схему для цього методу й статусу та парсить `payload` відповідно до неї,
тож некоректне корисне навантаження помилки одразу виявляється у
джерелі:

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
`ContractTypes.Errors`, тому неперелічений статус або корисне
навантаження, яке не відповідає схемі, призводить до помилки компіляції.

## Коли використовувати `@Validate`, а коли `@Contract` {#when-to-use-validate-vs-contract}

Обидва декоратори мають **однакову структуру `MethodContract`** —
`@Validate` приймає один `MethodContract`, а `@Contract` приймає їхнє
відображення. Тож вибір полягає не в тому, *які можливості валідації* ви
отримуєте (обидва підтримують `input`, `output`, `errors`, `stream`,
`options`), а в тому, *де живе схема* і чи потрібен вам єдиний
іменований, версіонований, придатний до інтроспекції об’єкт контракту.

| Використовуйте `@Validate(mc)` (метод), коли …    | Використовуйте `@Contract(c)` (клас), коли …                    |
| ------------------------------------------------- | --------------------------------------------------------------- |
| Потрібно анотувати один метод на місці            | Потрібен один контракт, що охоплює багато методів               |
| Схема є локальною для цього методу                | Потрібен єдиний об’єкт контракту для повторного використання    |
| Не потрібен іменований або версіонований контракт | Контракт стабільний і його варто версіонувати                   |
| Поверхня контракту невелика / ситуативна          | Клієнти чи консоль мають виконувати інтроспекцію всього API      |

`@Validate` — це декоратор методу для окремого методу; `@Contract` — це
декоратор класу на рівні всього сервісу. Коли присутні обидва, для цього
методу перемагає `@Validate` рівня методу (проміжне ПЗ перевіряє
`validation:method` перед контрактом класу). Зручні псевдоніми
`@ValidateInput(schema)` та `@ValidateOutput(schema)` обгортають
`@Validate` для випадків лише зі входом або лише з виходом.

## Валідація виходу {#output-validation}

Коли `MethodContract` оголошує `output`, повернене значення валідується
(як у dev, так і в prod). Витрати невеликі, але ненульові (~1µs на
об’єкт). У контракті немає вбудованого поля перемикання залежно від
середовища; за потреби обмежуйте це самостійно (наприклад, не вказуйте
`output` поза dev або через `options`), якщо профілювання показує, що це
має значення. Валідація виходу виловлює помилки, які інакше потрапили б у
відповідь у вигляді несумісного мережевого формату.

## Антипатерни {#anti-patterns}

- **Схема вбудована в кожному методі.** Визначайте схеми один раз (у
  файлі `schemas.ts`) та імпортуйте їх. Вбудовані схеми призводять до
  розбіжностей між сервером і клієнтом.
- **Валідація виходу кожного методу.** Залишайте схеми виходу для
  методів `@Public`. Внутрішні методи типізовані TypeScript; валідація
  під час виконання там створює зайві витрати без жодної користі.
