---
sidebar_position: 2
id: "uk/titan/di/providers"
slug: "/uk/docs/titan/di/providers"
title: "Провайдери"
description: "Типи провайдерів, які підтримує Nexus, та допоміжні функції для їх створення."
locale: "uk"
canonicalId: "titan/di/providers"
canonicalSha256: "f5ed3b8f9485830b"
---

# Провайдери {#providers}

Провайдер вказує контейнеру, *як* отримати значення для токена.
Nexus надає чотири базові форми, а також асинхронні, умовні та
мульти-варіанти — і допоміжні функції, що їх створюють.

```typescript
import {
  createValueProvider,
  createFactoryProvider,
  createClassProvider,
  createTokenProvider,
  createMultiProvider,
  createConditionalProvider,
  isAsyncProvider,
  isMultiProvider,
  isConstructor,
  hasScope,
} from '@omnitron-dev/titan/nexus';
```

## 1. ClassProvider — `useClass` {#1-classprovider--useclass}

Варіант за замовчуванням. Контейнер викликає `new` для класу, попередньо
розв'язуючи залежності його конструктора.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` також приймає `condition` (предикат контексту) та
`fallback` (провайдер, який використовується, коли умова не виконується). `async` та
`timeout`/`retry` належать до `FactoryProvider`, а не до `ClassProvider`.

У Titan саме в це перетворюється `@Module({ providers: [ConsoleLogger] })`.
Запис із самим класом є скороченою формою:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Використовуйте, коли: значенням є клас, який ви контролюєте і який контейнер може
створити.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Заздалегідь створене значення. Контейнер щоразу повертає те саме значення.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Або через допоміжну функцію — зверніть увагу, що допоміжні функції приймають токен і повертають
кортеж `[token, provider]`, готовий для розпакування в `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Використовуйте, коли: значенням є дані, зовнішній об'єкт або константа.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Функція, яка викликається один раз (у межах області видимості) для створення значення. Фабрика
може оголошувати власні залежності через `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [ConfigService],
  scope:  Scope.Singleton,
});
```

Фабрика може повертати Promise; оголосіть це через `async: true` або використайте
`resolveAsync` на боці викликача:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [ConfigService],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Використовуйте, коли: значення потребує асинхронного налаштування, складної логіки
створення або рішення під час виконання.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Створює псевдонім одного токена на інший. Розв'язання псевдоніма повертає те саме,
що й розв'язання іншого токена.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Використовуйте, коли: потрібно, щоб два токени посилалися на один об'єкт —
перемикачі функцій (feature flags), що визначають реалізацію, обгортки абстракцій,
поступова міграція між двома інтерфейсами.

## 5. MultiProvider — `multi: true` (або `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Кілька провайдерів реєструються під одним мульти-токеном. Використовуйте `resolveAll`
(або `@InjectAll` з `@omnitron-dev/titan/decorators` у конструкторі), щоб
розв'язати їх усі у вигляді масиву (`container.resolve(VALIDATORS)` повертає лише
**перший** зареєстрований провайдер і викидає `DependencyNotFoundError`, якщо жодного
не зареєстровано):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Повний шаблон дивіться в розділі [Мультиін'єкція](./multi-injection.md).

## Умовні провайдери — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

```typescript
import { createConditionalProvider } from '@omnitron-dev/titan/nexus';

// createConditionalProvider(token, provider, condition, fallback?)
// returns a [token, provider] tuple with `condition`/`fallback` attached.
const [token, provider] = createConditionalProvider(
  BILLING_SERVICE,
  { useClass: StripeBillingService, scope: Scope.Singleton },
  (ctx) => ctx.metadata?.billingProvider === 'stripe',
  { useClass: NoopBillingService },
);

container.register(token, provider);
```

Предикат `condition` виконується під час розв'язання для
`ResolutionContext`; якщо він повертає false, використовується провайдер
`fallback`. (`condition` та `fallback` є повноправними полями кожної
форми провайдера — див. `types.ts`.)

## Зведення параметрів провайдерів {#provider-options-summary}

| Параметр     | За замовчуванням     | Ефект                                                       |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Час життя — див. [Області видимості](./scopes.md)           |
| `inject`     | `[]`                 | Токени для аргументів `useFactory` або параметрів конструктора |
| `multi`      | `false`              | Мультиін'єкція — кілька провайдерів на один токен           |
| `async`      | `false`              | Лише `FactoryProvider` — провайдер повертає Promise         |
| `condition`  | —                    | Предикат контексту; переходить до `fallback`, коли false    |
| `fallback`   | —                    | Провайдер, що використовується, коли `condition` повертає false |

## Предикати провайдерів {#provider-predicates}

Допоміжні предикати для інтроспекції:

| Функція                        | Що перевіряє                                |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Чи є значення конструктором класу?          |
| `isAsyncProvider(provider)`    | Чи повертає провайдер Promise?              |
| `isMultiProvider(provider)`    | Чи зареєстровано його з `multi: true`?      |
| `hasScope(provider, scope)`    | Чи оголошує `provider` зазначений `Scope` (`provider.scope === scope`)? |

## Вибір між типами провайдерів {#choosing-between-provider-types}

| Якщо у вас є …                                               | Використовуйте                   |
| ------------------------------------------------------------ | -------------------------------- |
| Клас, який можна створити безпосередньо через `new`          | `useClass`                       |
| Заздалегідь створений об'єкт, літерал або константа          | `useValue`                       |
| Функція, яка створює значення (синхронна або асинхронна)     | `useFactory`                     |
| Один токен, який має віддзеркалювати інший                   | `useToken`                       |
| Кілька незалежних внесків для одного споживача               | `multi: true`                    |
| Умовний вибір на основі контексту / конфігурації             | `createConditionalProvider`      |

## Антипатерни {#anti-patterns}

- **`useFactory` для тривіального створення.** Якщо фабрика виглядає просто як
  `() => new MyClass()`, використовуйте `useClass`.
- **`useValue` для змінного спільного стану.** Провайдер `useValue`
  щоразу повертає *те саме посилання*. Якщо споживачі його змінюють,
  стан стає глобальним. Обгортайте змінний стан у клас.
- **Асинхронні провайдери на критичних шляхах.** Асинхронне розв'язання очікує на
  Promise під час кожного виклику (у межах області видимості). Надавайте перевагу завчасному асинхронному налаштуванню в
  хуках життєвого циклу `onStart`.
