---
sidebar_position: 2
id: "uk/titan/di/providers"
slug: "/uk/docs/titan/di/providers"
title: "Провайдери"
description: "Типи провайдерів, які підтримує Nexus, та допоміжні функції для їхнього створення."
locale: "uk"
canonicalId: "titan/di/providers"
canonicalSha256: "cd0f1b834e9ff4b2"
---

# Провайдери {#providers}

Провайдер вказує контейнеру, *як* створити значення для токена.
Nexus надає чотири основні форми, а також асинхронні, умовні та
мультипровайдери — і допоміжні функції, що їх створюють.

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

`ClassProvider` також приймає `condition` (предикат контексту) і
`fallback` (провайдер, який використовується, якщо умова не виконується). `async` та
`timeout`/`retry` належать до `FactoryProvider`, а не до `ClassProvider`.

У Titan саме на це перетворюється `@Module({ providers: [ConsoleLogger] })`.
Форма з голим класом є скороченням:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Коли використовувати: значення є класом, який ви контролюєте, і контейнер
може його сконструювати.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Заздалегідь створене значення. Контейнер щоразу повертає те саме значення.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Або через допоміжну функцію — зауважте, що допоміжні функції приймають токен і повертають
кортеж `[token, provider]`, готовий до розгортання в `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Коли використовувати: значенням є дані, зовнішній об'єкт або константа.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Функція, яка викликається один раз (у межах області дії) для створення значення. Фабрика
може оголосити власні залежності через `inject`.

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
`resolveAsync` на боці виклику:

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
оголошувати `timeout` (у мс) та `retry`:

- Додатне значення `timeout` обмежує кожну спробу фабрики — включно зі звичайними функціями,
  що повертають Promise навіть без `async: true` (встановіть `async: true` для
  обгорнутих асинхронних фабрик, щоб запобігти випадковому синхронному виклику `resolve()`).
- Впроваджені залежності розв'язуються до запуску таймера граничного часу: перша спроба
  повторно використовує ці розв'язані залежності без подвійного розв'язання transient-залежностей, тоді як
  наступні повторні спроби розв'язують нові transient-залежності. Ініціалізація виконується
  лише після успішного завершення фабрики, а таймери граничного часу очищаються негайно
  після завершення.
- Перевищення часу очікування **не** скасовує тіло фабрики, яке вже виконується — вмикайте
  `retry` лише для фабрик, безпечних для одночасного накладання виконань.
- `clearCache()` ізолює застарілі асинхронні розв'язання, щоб фабрики, які ще виконуються, не могли
  повторно заповнити очищений кеш, водночас зберігаючи відстеження звільнення ресурсів;
  `destroyInstances()` та `dispose()` відхиляють запізнілі створення, що перебували в процесі виконання, з помилкою
  `ContainerDisposedError` і звільняють запізнілі незатребувані ресурси.

Коли використовувати: значення потребує асинхронного налаштування, складної логіки
конструювання або прийняття рішення під час виконання.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Створює псевдонім одного токена для іншого. Розв'язання псевдоніма повертає те саме,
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

Коли використовувати: потрібно, щоб два токени посилалися на один і той самий об'єкт —
перемикачі функцій, що визначають потрібну реалізацію, обгортки абстракцій,
поступова міграція між двома інтерфейсами.

## 5. MultiProvider — `multi: true` (або `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Кілька провайдерів реєструються за одним і тим самим мультитокеном. Використовуйте `resolveAll`
(або `@InjectAll` з `@omnitron-dev/titan/decorators` у конструкторі), щоб
розв'язати їх усі як масив (`container.resolve(VALIDATORS)` повертає лише
**перший** зареєстрований провайдер і викидає `DependencyNotFoundError`, якщо жодного
не зареєстровано):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Повний патерн дивіться в розділі [Мультиін'єкція](./multi-injection.md).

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
`ResolutionContext`; якщо він повертає false, використовується провайдер
`fallback`. (`condition` і `fallback` є повноцінними полями кожної
форми провайдера — див. `types.ts`.)

## Зведення параметрів провайдерів {#provider-options-summary}

| Параметр     | За замовчуванням     | Дія                                                         |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Час життя — див. [Області дії](./scopes.md)                 |
| `inject`     | `[]`                 | Токени для аргументів `useFactory` або параметрів конструктора |
| `multi`      | `false`              | Мультиін'єкція — кілька провайдерів на один токен           |
| `async`      | `false`              | Лише `FactoryProvider` — провайдер повертає Promise (блокує синхронний `resolve()`) |
| `timeout`    | —                    | Лише `FactoryProvider` — граничний час на спробу в мс для `resolveAsync` (також обмежує Promise-фабрики без `async`) |
| `retry`      | —                    | Лише `FactoryProvider` — політика повторних спроб для безпечних до накладання асинхронних фабрик у `resolveAsync` |
| `condition`  | —                    | Предикат контексту; переходить до `fallback`, якщо повертає false |
| `fallback`   | —                    | Провайдер, який використовується, коли `condition` повертає false |

## Предикати провайдерів {#provider-predicates}

Допоміжні предикати для інтроспекції:

| Функція                        | Що перевіряє                                |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Чи є значення конструктором класу?          |
| `isAsyncProvider(provider)`    | Чи повертає провайдер Promise?              |
| `isMultiProvider(provider)`    | Чи зареєстровано його з `multi: true`?      |
| `hasScope(provider, scope)`    | Чи оголошує `provider` вказаний `Scope` (`provider.scope === scope`)? |

## Вибір типу провайдера {#choosing-between-provider-types}

| Якщо у вас є …                                               | Використовуйте                   |
| ------------------------------------------------------------ | -------------------------------- |
| Клас, який можна безпосередньо створити через `new`          | `useClass`                       |
| Готовий об'єкт, літерал або константа                        | `useValue`                       |
| Функція, що створює значення (синхронна або асинхронна)      | `useFactory`                     |
| Один токен, який має віддзеркалювати інший                   | `useToken`                       |
| Кілька незалежних внесків до одного споживача                | `multi: true`                    |
| Умова на основі контексту / конфігурації                     | `createConditionalProvider`      |

## Антипатерни {#anti-patterns}

- **`useFactory` для тривіального конструювання.** Якщо фабрика — це просто
  `() => new MyClass()`, використовуйте `useClass`.
- **`useValue` для змінюваного спільного стану.** Провайдер `useValue`
  щоразу повертає *те саме посилання*. Якщо споживачі змінюють
  його, стан стає глобальним. Обгортайте змінюваний стан у клас.
- **Асинхронні провайдери на гарячих шляхах.** Асинхронне розв'язання очікує на
  Promise під час кожного виклику (у межах області дії). Надавайте перевагу завчасному асинхронному налаштуванню в
  хуках життєвого циклу `onStart`.
