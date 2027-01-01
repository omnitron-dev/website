---
sidebar_position: 2
id: "uk/titan/di/providers"
slug: "/uk/docs/titan/di/providers"
title: "Провайдери"
description: "Типи провайдерів, які підтримує Nexus, і допоміжні функції для їх створення."
locale: "uk"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Провайдери {#providers}

Провайдер вказує контейнеру, *як* отримати значення для токена.
Nexus надає чотири основні форми, а також асинхронні, умовні й множинні
варіанти — і допоміжні функції, що їх створюють.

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
розв’язуючи залежності його конструктора.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` також приймає `condition` (предикат контексту) і
`fallback` (провайдер, який використовується, коли умова не виконується). `async` і
`timeout`/`retry` належать до `FactoryProvider`, а не до `ClassProvider`.

У Titan саме в це перетворюється `@Module({ providers: [ConsoleLogger] })`.
Запис у вигляді самого класу є скороченою формою:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Використовуйте, коли: значенням є клас, яким ви керуєте і який контейнер може
створити.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Попередньо створене значення. Контейнер щоразу повертає те саме значення.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Або через допоміжну функцію — зверніть увагу, що допоміжні функції приймають токен і повертають
кортеж `[token, provider]`, готовий до розгортання в `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Використовуйте, коли: значенням є дані, зовнішній об’єкт або константа.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Функція, яка викликається один раз (на область видимості) для створення значення. Фабрика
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

Фабрика може повертати Promise; оголосіть її з `async: true` або використовуйте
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

Під час використання `resolveAsync` (або `resolveManyAsync`) `FactoryProvider` також може
оголошувати `timeout` (мс) і `retry`:

- Додатний `timeout` обмежує кожну спробу виклику фабрики — включно зі звичайними функціями,
  що повертають Promise навіть без `async: true` (встановіть `async: true` на
  обгорнутих асинхронних фабриках, щоб запобігти випадковому синхронному виклику `resolve()`).
- Впроваджені залежності розв’язуються до запуску таймера дедлайну: спроба 1
  повторно використовує ці розв’язані залежності без подвійного розв’язання transient-залежностей, тоді як
  наступні повторні спроби розв’язують нові transient-залежності. Ініціалізація виконується
  лише після успішного завершення фабрики, а таймери дедлайну очищуються одразу
  після завершення.
- Тайм-аут **не** скасовує тіло фабрики, що вже виконується — вмикайте
  `retry` лише для фабрик, безпечних до накладання викликів.
- `clearCache()` ізолює застарілі асинхронні розв’язання, щоб фабрики, які ще виконуються, не могли
  повторно заповнити очищені кеші, водночас зберігаючи відстеження звільнення ресурсів;
  `destroyInstances()` і `dispose()` відхиляють запізнілі створення в процесі виконання з помилкою
  `ContainerDisposedError` та звільняють запізнілі невитребувані ресурси.

Використовуйте, коли: створення значення потребує асинхронного налаштування, складної логіки
конструювання або рішення під час виконання.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Створює псевдонім одного токена для іншого. Розв’язання псевдоніма повертає те саме значення,
до якого розв’язується інший токен.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Використовуйте, коли: потрібно, щоб два токени посилалися на один і той самий об’єкт —
прапорці функцій, що визначають реалізацію, обгортки абстракцій,
поступова міграція між двома інтерфейсами.

## 5. MultiProvider — `multi: true` (або `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Кілька провайдерів реєструються за одним і тим самим мультитокеном. Використовуйте `resolveAll`
(або `@InjectAll` із `@omnitron-dev/titan/decorators` у конструкторі), щоб
розв’язати їх усі як масив (`container.resolve(VALIDATORS)` повертає лише
**перший** зареєстрований провайдер і викидає `DependencyNotFoundError`, якщо жодного
не зареєстровано):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Повний шаблон дивіться у розділі [Мультиін’єкція](./multi-injection.md).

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

Предикат `condition` виконується під час розв’язання для поточного
`ResolutionContext`; якщо він повертає false, використовується провайдер `fallback`.
(`condition` і `fallback` є повноправними полями кожної
форми провайдера — див. `types.ts`.)

## Зведення параметрів провайдера {#provider-options-summary}

| Параметр     | За замовчуванням     | Ефект                                                       |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Час життя — див. [Області видимості](./scopes.md)           |
| `inject`     | `[]`                 | Токени для аргументів `useFactory` або параметрів конструктора |
| `multi`      | `false`              | Мультиін’єкція — кілька провайдерів на один токен           |
| `async`      | `false`              | Лише `FactoryProvider` — провайдер повертає Promise (блокує синхронний `resolve()`) |
| `timeout`    | —                    | Лише `FactoryProvider` — дедлайн на одну спробу в мс при `resolveAsync` (також обмежує фабрики з Promise без `async`) |
| `retry`      | —                    | Лише `FactoryProvider` — політика повторних спроб для безпечних до накладання асинхронних фабрик при `resolveAsync` |
| `condition`  | —                    | Предикат контексту; переходить до `fallback`, коли false    |
| `fallback`   | —                    | Провайдер, що використовується, коли `condition` повертає false |

## Предикати провайдерів {#provider-predicates}

Допоміжні предикати для інтроспекції:

| Функція                        | Що перевіряє                                |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Чи є значення конструктором класу?          |
| `isAsyncProvider(provider)`    | Чи повертає провайдер Promise?              |
| `isMultiProvider(provider)`    | Чи зареєстрований він із `multi: true`?     |
| `hasScope(provider, scope)`    | Чи оголошує `provider` вказаний `Scope` (`provider.scope === scope`)? |

## Вибір між типами провайдерів {#choosing-between-provider-types}

| Якщо у вас є …                                               | Використовуйте                   |
| ------------------------------------------------------------ | -------------------------------- |
| Клас, який можна створити через `new` напряму                | `useClass`                       |
| Попередньо створений об’єкт, літерал або константа           | `useValue`                       |
| Функція, що повертає значення (синхронна або асинхронна)     | `useFactory`                     |
| Один токен, який має повторювати інший                       | `useToken`                       |
| Кілька незалежних внесків до одного споживача                | `multi: true`                    |
| Умова на основі контексту / конфігурації                     | `createConditionalProvider`      |

## Антипатерни {#anti-patterns}

- **`useFactory` для тривіального створення.** Якщо фабрика виглядає просто як
  `() => new MyClass()`, використовуйте `useClass`.
- **`useValue` для змінюваного спільного стану.** Провайдер `useValue`
  щоразу видає *те саме посилання*. Якщо споживачі його змінюють,
  стан стає глобальним. Обгортайте змінюваний стан у клас.
- **Асинхронні провайдери на критичних шляхах.** Асинхронне розв’язання очікує
  Promise при кожному виклику (на область видимості). Надавайте перевагу завчасному асинхронному налаштуванню в
  хуках життєвого циклу `onStart`.

## Звільнення ресурсів і очищення кешу {#disposal-and-cache-clearing}

`container.clearCache()` очищує як кешовані екземпляри контейнера, так і
поточні записи `resolutionState.resolved` у процесі виконання, не змінюючи батьківські
`scopedInstances`. Конкурентні виклики `container.dispose()` відстежують активний
граф звільнення ресурсів через `AsyncLocalStorage`: незалежні викликачі очікують повного завершення роботи
перед спрацюванням `LifecycleEvent.ContainerDisposed` (що можна перевірити через
`LifecycleManager.hasListeners(event)`), тоді як циклічні вкладені виклики `dispose()`
повертаються негайно замість взаємного блокування.
