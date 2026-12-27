---
sidebar_position: 2
id: "ru/titan/di/providers"
slug: "/ru/docs/titan/di/providers"
title: "Провайдеры"
description: "Типы провайдеров, которые понимает Nexus, и вспомогательные функции для их создания."
locale: "ru"
canonicalId: "titan/di/providers"
canonicalSha256: "7f1a3f6a4d0efb5d"
---

# Провайдеры {#providers}

Провайдер сообщает контейнеру, *как* создать значение для токена.
Nexus предоставляет четыре базовые формы, а также асинхронные, условные и мульти-варианты — и вспомогательные функции для их создания.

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

Вариант по умолчанию. Контейнер вызывает `new` для класса, предварительно разрешая зависимости его конструктора.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` также принимает `condition` (предикат контекста) и `fallback` (провайдер, используемый при невыполнении условия). Параметры `async` и `timeout`/`retry` относятся к `FactoryProvider`, а не к `ClassProvider`.

В Titan именно в такую форму преобразуется `@Module({ providers: [ConsoleLogger] })`. Указание одного класса — это сокращённая запись:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Используйте, когда: значение представляет собой класс, которым вы управляете, и контейнер может создать его экземпляр.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Заранее созданное значение. Контейнер каждый раз возвращает одно и то же значение.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Или через вспомогательную функцию — обратите внимание, что такие функции принимают токен и возвращают кортеж `[token, provider]`, готовый к передаче через spread в `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Используйте, когда: значение представляет собой данные, внешний объект или константу.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Функция, вызываемая один раз (в пределах области видимости) для получения значения. Фабрика может объявлять собственные зависимости через `inject`.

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

Фабрика может возвращать Promise; укажите `async: true` или используйте `resolveAsync` на вызывающей стороне:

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

Используйте, когда: для создания значения требуется асинхронная инициализация, сложная логика конструирования или решение во время выполнения.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Создаёт псевдоним одного токена для другого. Разрешение псевдонима возвращает то же значение, к которому разрешается целевой токен.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Используйте, когда: нужно, чтобы два токена ссылались на один и тот же объект — например, для флагов функциональности, определяющих выбор реализации, обёрток абстракций или постепенной миграции между двумя интерфейсами.

## 5. MultiProvider — `multi: true` (или `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Несколько провайдеров регистрируются под одним и тем же мульти-токеном. Разрешение возвращает массив.

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator, multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator, multi: true });

const validators = container.resolve(VALIDATORS);  // IValidator[]
```

Подробное описание паттерна смотрите в разделе [Мульти-инъекция](./multi-injection.md).

## Условные провайдеры — `createConditionalProvider` {#conditional-providers--createconditionalprovider}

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

Предикат `condition` выполняется во время разрешения с передачей `ResolutionContext`; если он возвращает `false`, используется провайдер `fallback`. (`condition` и `fallback` являются полями первого класса в каждой форме провайдера — см. `types.ts`.)

## Сводка параметров провайдера {#provider-options-summary}

| Параметр     | По умолчанию         | Действие                                                    |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Время жизни — см. [Области видимости](./scopes.md)          |
| `inject`     | `[]`                 | Токены для аргументов `useFactory` или параметров конструктора |
| `multi`      | `false`              | Мульти-инъекция — несколько провайдеров на один токен       |
| `async`      | `false`              | Только для `FactoryProvider` — провайдер возвращает Promise |
| `condition`  | —                    | Предикат контекста; при `false` используется `fallback`     |
| `fallback`   | —                    | Провайдер, используемый, когда `condition` возвращает `false` |

## Предикаты провайдеров {#provider-predicates}

Вспомогательные предикаты для интроспекции:

| Функция                        | Что проверяет                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Является ли значение конструктором класса?  |
| `isAsyncProvider(provider)`    | Возвращает ли провайдер Promise?            |
| `isMultiProvider(provider)`    | Зарегистрирован ли он с `multi: true`?      |
| `hasScope(provider)`           | Задана ли у провайдера явная область видимости? |

## Выбор типа провайдера {#choosing-between-provider-types}

| Если у вас есть …                                            | Используйте                      |
| ------------------------------------------------------------ | -------------------------------- |
| Класс, который можно создать напрямую через `new`            | `useClass`                       |
| Заранее созданный объект, литерал или константа              | `useValue`                       |
| Функция, возвращающая значение (синхронно или асинхронно)    | `useFactory`                     |
| Токен, который должен ссылаться на другой токен              | `useToken`                       |
| Несколько независимых вкладов для одного потребителя         | `multi: true`                    |
| Условие на основе контекста / конфигурации                   | `createConditionalProvider`      |

## Антипаттерны {#anti-patterns}

- **`useFactory` для тривиального создания экземпляра.** Если фабрика выглядит как `() => new MyClass()`, используйте `useClass`.
- **`useValue` для изменяемого общего состояния.** Провайдер `useValue` каждый раз выдаёт *одну и ту же ссылку*. Если потребители изменяют объект, состояние становится глобальным. Оборачивайте изменяемое состояние в класс.
- **Асинхронные провайдеры на горячих путях.** Асинхронное разрешение ожидает Promise при каждом вызове (в рамках области видимости). Предпочитайте упреждающую асинхронную инициализацию в хуках жизненного цикла `onStart`.
