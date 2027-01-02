---
sidebar_position: 2
id: "uk/titan/di/providers"
slug: "/uk/docs/titan/di/providers"
title: "Провайдери"
description: "Типи провайдерів, які підтримує Nexus, та допоміжні функції для їх створення."
locale: "uk"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Провайдери {#providers}

Провайдер вказує контейнеру, *як* створити значення для токена.
Nexus надає чотири основні форми, а також асинхронні, умовні та
мульти-варіанти — разом із допоміжними функціями для їх створення.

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

Типовий варіант. Контейнер викликає `new` для класу, попередньо
розв'язавши залежності його конструктора.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` також приймає `condition` (предикат контексту) і
`fallback` (провайдер, який використовується, коли умова не виконується). `async` та
`timeout`/`retry` належать до `FactoryProvider`, а не до `ClassProvider`.

У Titan саме в таку форму перетворюється `@Module({ providers: [ConsoleLogger] })`.
Запис самого класу є скороченою формою:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Використовуйте, коли: значенням є клас, який ви контролюєте і який контейнер може
інстанціювати.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Заздалегідь створене значення. Контейнер щоразу повертає те саме значення.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Або через допоміжну функцію — зверніть увагу, що ці функції приймають токен і повертають
кортеж `[token, provider]`, готовий для передачі через spread у `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Використовуйте, коли: значенням є дані, зовнішній об'єкт або константа.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Функція, що викликається один раз (у межах області видимості) для створення значення. Фабрика
може оголошувати власні залежності через `inject`.

```typescript
container.register(DB_POOL, {
  useFactory: (config: ConfigService) => {
    return createPool({
      url: config.get('database.url'),
      max: config.get('database.pool.max'),
    });
  },
  inject: [CONFIG_SERVICE_TOKEN],
  scope:  Scope.Singleton,
});
```

Фабрика може повертати Promise; оголосіть це через `async: true` або використовуйте
`resolveAsync` на стороні виклику:

```typescript
container.register(REDIS_CLIENT, {
  useFactory: async (config: ConfigService) => {
    const client = createRedisClient({ url: config.get('redis.url') });
    await client.connect();
    return client;
  },
  inject: [CONFIG_SERVICE_TOKEN],
  async:  true,
  scope:  Scope.Singleton,
});

const redis = await container.resolveAsync(REDIS_CLIENT);
```

Під час використання `resolveAsync` (або `resolveManyAsync`) `FactoryProvider` також може
вказувати `timeout` (мс) та `retry`:

- Додатний `timeout` обмежує час кожної спроби фабрики — включно зі звичайними функціями,
  що повертають Promise, навіть без `async: true` (встановлюйте `async: true` для
  обгорнутих асинхронних фабрик, щоб запобігти випадковому синхронному виклику `resolve()`).
- Ін'єктовані залежності розв'язуються до запуску таймера граничного часу: перша спроба
  повторно використовує ці розв'язані залежності без подвійного розв'язання transient-залежностей,
  тоді як наступні повторні спроби розв'язують нові transient-залежності. Ініціалізація виконується
  лише після успішного завершення фабрики, а таймери граничного часу очищуються одразу
  після завершення (settlement).
- Перевищення часу очікування **не** скасовує тіло фабрики, яке вже виконується — вмикайте
  `retry` лише для фабрик, безпечних для одночасного перекриття.
- `clearCache()` блокує застарілі асинхронні розв'язання, щоб фабрики, які ще виконуються, не могли
  повторно заповнити очищений кеш, водночас зберігаючи відстеження утилізації;
  `destroyInstances()` і `dispose()` відхиляють запізнілі створення, що тривають, із помилкою
  `ContainerDisposedError` та утилізують запізнілі незатребувані ресурси.

Використовуйте, коли: значення потребує асинхронного налаштування, складної логіки
конструювання або рішення під час виконання.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Створює псевдонім одного токена на інший. Розв'язання псевдоніма повертає те саме,
що й розв'язання цільового токена.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Використовуйте, коли: ви хочете, щоб два токени посилалися на один об'єкт —
перемикачі функцій (feature flags), що визначають реалізацію, обгортки абстракцій,
поступова міграція між двома інтерфейсами.

## 5. MultiProvider — `multi: true` (або `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Кілька провайдерів реєструються під одним мульти-токеном. Використовуйте `resolveAll`
(або `@InjectAll` із `@omnitron-dev/titan/decorators` у конструкторі), щоб
розв'язати їх усі як масив (`container.resolve(VALIDATORS)` повертає лише
**перший** зареєстрований провайдер і викидає `DependencyNotFoundError`, якщо не
зареєстровано жодного):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Див. [Мультиін'єкція](./multi-injection.md), щоб ознайомитися з повним патерном.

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
(`condition` і `fallback` є повноцінними полями кожної форми провайдера —
див. `types.ts`.)

## Зведення параметрів провайдера {#provider-options-summary}

| Параметр     | Типово               | Ефект                                                                                   |
| ------------ | -------------------- | --------------------------------------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Час життя — див. [Області видимості](./scopes.md)                                       |
| `inject`     | `[]`                 | Токени для аргументів `useFactory` або параметрів конструктора                          |
| `multi`      | `false`              | Мультиін'єкція — кілька провайдерів на один токен                                       |
| `async`      | `false`              | Лише `FactoryProvider` — провайдер повертає Promise (блокує синхронний `resolve()`)     |
| `timeout`    | —                    | Лише `FactoryProvider` — граничний час на спробу в мс у `resolveAsync` (також обмежує не-`async` фабрики з Promise) |
| `retry`      | —                    | Лише `FactoryProvider` — політика повторних спроб для безпечних до перекриття асинхронних фабрик у `resolveAsync` |
| `condition`  | —                    | Предикат контексту; переходить до `fallback`, якщо повертає false                       |
| `fallback`   | —                    | Провайдер, що використовується, коли `condition` повертає false                         |

## Предикати провайдерів {#provider-predicates}

Допоміжні предикати для інтроспекції:

| Функція                        | Що перевіряє                                                                  |
| ------------------------------ | ----------------------------------------------------------------------------- |
| `isConstructor(value)`         | Чи є значення конструктором класу?                                            |
| `isAsyncProvider(provider)`    | Чи повертає провайдер Promise?                                                |
| `isMultiProvider(provider)`    | Чи зареєстровано провайдер із `multi: true`?                                  |
| `hasScope(provider, scope)`    | Чи оголошує `provider` вказаний `Scope` (`provider.scope === scope`)?         |

## Вибір між типами провайдерів {#choosing-between-provider-types}

| Якщо у вас є …                                               | Використовуйте                   |
| ------------------------------------------------------------ | -------------------------------- |
| Клас, який можна напряму створити через `new`                | `useClass`                       |
| Попередньо створений об'єкт, літерал або константа           | `useValue`                       |
| Функція, що створює значення (синхронно чи асинхронно)       | `useFactory`                     |
| Один токен, який має віддзеркалювати інший                   | `useToken`                       |
| Кілька незалежних внесків для одного споживача               | `multi: true`                    |
| Умовний вибір на основі контексту / конфігурації             | `createConditionalProvider`      |

## Антипатерни {#anti-patterns}

- **`useFactory` для тривіального конструювання.** Якщо фабрика виглядає просто як
  `() => new MyClass()`, використовуйте `useClass`.
- **`useValue` для змінюваного спільного стану.** Провайдер `useValue`
  щоразу видає *те саме посилання*. Якщо споживачі змінюють
  його, стан стає глобальним. Обгортайте змінюваний стан у клас.
- **Асинхронні провайдери на гарячих шляхах (hot paths).** Асинхронне розв'язання очікує
  Promise під час кожного виклику (у межах області видимості). Надавайте перевагу завчасному асинхронному налаштуванню
  у хуках життєвого циклу `onStart`.

## Утилізація та очищення кешу {#disposal-and-cache-clearing}

`container.clearCache()` очищує як кешовані екземпляри контейнера, так і
поточні записи `resolutionState.resolved`, що виконуються, не змінюючи батьківський
`scopedInstances`. Одночасні виклики `container.dispose()` відстежують активний
граф утилізації через `AsyncLocalStorage`: незалежні виклики очікують повного завершення роботи
перед спрацюванням `LifecycleEvent.ContainerDisposed` (можна перевірити через
`LifecycleManager.hasListeners(event)`), тоді як циклічні вкладені виклики `dispose()`
повертають керування негайно замість взаємного блокування (deadlock).
