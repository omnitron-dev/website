---
sidebar_position: 2
id: "uk/titan/di/providers"
slug: "/uk/docs/titan/di/providers"
title: "Провайдери"
description: "Типи провайдерів, які підтримує Nexus, та допоміжні функції для їхнього створення."
locale: "uk"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# Провайдери {#providers}

Провайдер вказує контейнеру, *як* отримати значення для токена.
Nexus надає чотири базові форми, а також асинхронні, умовні та
множинні варіанти — разом із допоміжними функціями для їх створення.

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
розв'язавши залежності його конструктора.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` також приймає `condition` (предикат контексту) та
`fallback` (провайдер, який використовується, якщо умова не виконується). `async` і
`timeout`/`retry` належать до `FactoryProvider`, а не до `ClassProvider`.

У Titan саме на це перетворюється `@Module({ providers: [ConsoleLogger] })`.
Запис самого класу є скороченою формою:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Коли використовувати: значенням є клас, яким ви керуєте і який контейнер може
інстанціювати.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Заздалегідь створене значення. Контейнер щоразу повертає одне й те саме значення.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Або за допомогою допоміжної функції — зверніть увагу, що допоміжні функції приймають токен і повертають
кортеж `[token, provider]`, готовий до розгортання через spread у `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Коли використовувати: значенням є дані, зовнішній об'єкт або константа.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Функція, що викликається один раз (на область видимості) для створення значення. Фабрика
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

Фабрика може повертати Promise; вкажіть `async: true` або використовуйте
`resolveAsync` на стороні виклику:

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

Коли використовувати: значення потребує асинхронного налаштування, складної логіки
створення або прийняття рішення під час виконання.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Створює псевдонім одного токена на інший. Розв'язання псевдоніма повертає те,
до чого розв'язується інший токен.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Коли використовувати: потрібно, щоб два токени посилалися на один і той самий об'єкт —
перемикачі функцій (feature flags) для вибору реалізації, обгортки абстракцій,
поступова міграція між двома інтерфейсами.

## 5. MultiProvider — `multi: true` (або `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Кілька провайдерів реєструються під одним мульти-токеном. Розв'язання
повертає масив.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

Дивіться [Множинне впровадження](./multi-injection.md), щоб ознайомитися з повним патерном.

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

Предикат `condition` виконується під час розв'язання відносно
`ResolutionContext`; якщо він повертає false, використовується провайдер `fallback`.
(`condition` і `fallback` є повноправними полями кожної форми провайдера — дивіться `types.ts`.)

## Зведення параметрів провайдера {#provider-options-summary}

| Параметр    | За замовчуванням  | Ефект                                                                    |
| ----------- | ----------------- | ------------------------------------------------------------------------ |
| `scope`     | `Scope.Singleton` | Життєвий цикл — дивіться [Області видимості](./scopes.md)                |
| `inject`    | `[]`              | Токени для аргументів `useFactory` або параметрів конструктора           |
| `multi`     | `false`           | Множинне впровадження — кілька провайдерів на один токен                 |
| `async`     | `false`           | Лише для `FactoryProvider` — провайдер повертає Promise                  |
| `condition` | —                 | Предикат контексту; перемикається на `fallback`, якщо повертає false     |
| `fallback`  | —                 | Провайдер, що використовується, коли `condition` повертає false          |

## Предикати провайдерів {#provider-predicates}

Допоміжні предикати для інтроспекції:

| Функція                     | Що перевіряє                                         |
| --------------------------- | ---------------------------------------------------- |
| `isConstructor(value)`      | Чи є значення конструктором класу?                   |
| `isAsyncProvider(provider)` | Чи повертає провайдер Promise?                       |
| `isMultiProvider(provider)` | Чи зареєстрований він із `multi: true`?              |
| `hasScope(provider)`        | Чи має провайдер явно задану область видимості?      |

## Вибір між типами провайдерів {#choosing-between-provider-types}

| Якщо у вас є …                                           | Використовуйте              |
| -------------------------------------------------------- | --------------------------- |
| Клас, який можна створити безпосередньо через `new`      | `useClass`                  |
| Заздалегідь створений об'єкт, літерал або константа      | `useValue`                  |
| Функція, що створює значення (синхронно або асинхронно)  | `useFactory`                |
| Один токен, який має повторювати інший                   | `useToken`                  |
| Кілька незалежних внесків для одного споживача           | `multi: true`               |
| Умовна логіка на основі контексту / конфігурації         | `createConditionalProvider` |

## Антипатерни {#anti-patterns}

- **`useFactory` для тривіального створення.** Якщо фабрика — це лише
  `() => new MyClass()`, використовуйте `useClass`.
- **`useValue` для змінюваного спільного стану.** Провайдер `useValue`
  щоразу повертає *те саме посилання*. Якщо споживачі змінюють
  його, стан стає глобальним. Обгортайте змінюваний стан у клас.
- **Асинхронні провайдери на гарячих шляхах.** Асинхронне розв'язання очікує
  Promise під час кожного виклику (на область видимості). Надавайте перевагу завчасному асинхронному налаштуванню в
  хуках життєвого циклу `onStart`.
