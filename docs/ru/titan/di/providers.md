---
sidebar_position: 2
id: "ru/titan/di/providers"
slug: "/ru/docs/titan/di/providers"
title: "Провайдеры"
description: "Типы провайдеров, с которыми работает Nexus, и вспомогательные функции для их создания."
locale: "ru"
canonicalId: "titan/di/providers"
canonicalSha256: "278e75e9c7cb7760"
---

# Провайдеры {#providers}

Провайдер сообщает контейнеру, *как* получить значение для токена.
Nexus предоставляет четыре основных вида провайдеров, а также
асинхронные, условные и множественные (multi) варианты — вместе со
вспомогательными функциями, которые их создают.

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

Вариант по умолчанию. Контейнер вызывает `new` для класса,
предварительно разрешая зависимости его конструктора.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` также принимает `condition` (предикат контекста) и
`fallback` (провайдер, используемый при ложном условии). Параметры
`async` и `timeout`/`retry` относятся к `FactoryProvider`, а не к
`ClassProvider`.

В Titan именно в такую форму преобразуется
`@Module({ providers: [ConsoleLogger] })`. Указание голого класса —
это сокращённая запись:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Когда использовать: значение представляет собой класс, которым вы
управляете и который контейнер может инстанцировать.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Заранее созданное значение. Контейнер каждый раз возвращает одно и то
же значение.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Или с помощью вспомогательной функции — обратите внимание, что хелперы
принимают токен и возвращают кортеж `[token, provider]`, готовый для
передачи через спред в `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Когда использовать: значение представляет собой данные, внешний объект
или константу.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Функция, вызываемая один раз (в пределах области видимости) для
создания значения. Фабрика может объявлять собственные зависимости
через `inject`.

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

Фабрика может возвращать Promise; объявите её с `async: true` или
используйте `resolveAsync` на стороне вызывающего кода:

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

При использовании `resolveAsync` (или `resolveManyAsync`)
`FactoryProvider` также может объявлять `timeout` (в мс) и `retry`:

- Положительный `timeout` ограничивает время каждой попытки фабрики —
  включая обычные функции, возвращающие Promise даже без `async: true`
  (устанавливайте `async: true` для обёрнутых асинхронных фабрик, чтобы
  предотвратить случайный синхронный вызов `resolve()`).
- Внедрённые зависимости разрешаются до запуска таймера дедлайна:
  первая попытка повторно использует эти разрешённые зависимости без
  двойного разрешения transient-зависимостей, тогда как последующие
  повторные попытки разрешают свежие transient-зависимости.
  Инициализация выполняется только после успешного завершения фабрики,
  а таймеры дедлайна очищаются сразу после завершения попытки.
- Истечение тайм-аута **не** отменяет уже выполняющееся тело фабрики —
  включайте `retry` только для тех фабрик, которые безопасно
  перекрывать во времени.
- `clearCache()` изолирует устаревшие асинхронные разрешения, чтобы
  выполняющиеся в данный момент фабрики не могли повторно заполнить
  очищенные кэши, сохраняя при этом отслеживание освобождения ресурсов;
  `destroyInstances()` и `dispose()` отклоняют запоздавшие создания с
  ошибкой `ContainerDisposedError` и освобождают запоздавшие
  невостребованные ресурсы.

Когда использовать: для получения значения требуется асинхронная
настройка, сложная логика конструирования или решение во время
выполнения.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Создаёт псевдоним одного токена для другого. Разрешение псевдонима
возвращает то же значение, к которому разрешается целевой токен.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Когда использовать: вы хотите, чтобы два токена ссылались на один и
тот же объект — например, для флагов функциональности, определяющих
конкретную реализацию, обёрток абстракций или постепенной миграции
между двумя интерфейсами.

## 5. MultiProvider — `multi: true` (или `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Несколько провайдеров регистрируются под одним и тем же мульти-токеном.
Используйте `resolveAll` (или `@InjectAll` из
`@omnitron-dev/titan/decorators` в конструкторе), чтобы разрешить их все
в виде массива (`container.resolve(VALIDATORS)` возвращает только
**первый** зарегистрированный провайдер и выбрасывает
`DependencyNotFoundError`, если не зарегистрировано ни одного):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Полное описание паттерна смотрите в разделе [Множественное внедрение](./multi-injection.md).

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

Предикат `condition` выполняется во время разрешения относительно
`ResolutionContext`; если он возвращает `false`, используется провайдер
`fallback`. (`condition` и `fallback` — полноправные поля каждого типа
провайдеров, см. `types.ts`.)

## Сводка параметров провайдеров {#provider-options-summary}

| Параметр     | По умолчанию         | Действие                                                    |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Время жизни — см. [Области видимости](./scopes.md)          |
| `inject`     | `[]`                 | Токены для аргументов `useFactory` или параметров конструктора |
| `multi`      | `false`              | Множественное внедрение — несколько провайдеров на один токен |
| `async`      | `false`              | Только для `FactoryProvider` — провайдер возвращает Promise (блокирует синхронный `resolve()`) |
| `timeout`    | —                    | Только для `FactoryProvider` — дедлайн на попытку в мс при `resolveAsync` (также ограничивает Promise-фабрики без `async`) |
| `retry`      | —                    | Только для `FactoryProvider` — политика повторов для безопасных к перекрытию асинхронных фабрик при `resolveAsync` |
| `condition`  | —                    | Предикат контекста; при `false` переключается на `fallback` |
| `fallback`   | —                    | Провайдер, используемый, когда `condition` возвращает `false` |

## Предикаты провайдеров {#provider-predicates}

Вспомогательные предикаты для интроспекции:

| Функция                        | Что проверяет                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Является ли значение конструктором класса?  |
| `isAsyncProvider(provider)`    | Возвращает ли провайдер Promise?            |
| `isMultiProvider(provider)`    | Зарегистрирован ли провайдер с `multi: true`? |
| `hasScope(provider, scope)`    | Объявляет ли `provider` указанный `Scope` (`provider.scope === scope`)? |

## Выбор типа провайдера {#choosing-between-provider-types}

| Если у вас есть …                                            | Используйте                      |
| ------------------------------------------------------------ | -------------------------------- |
| Класс, который можно инстанцировать напрямую через `new`     | `useClass`                       |
| Заранее созданный объект, литерал или константа              | `useValue`                       |
| Функция, создающая значение (синхронно или асинхронно)       | `useFactory`                     |
| Токен, который должен дублировать другой токен               | `useToken`                       |
| Несколько независимых вкладов для одного потребителя         | `multi: true`                    |
| Выбор на основе контекста / конфигурации                     | `createConditionalProvider`      |

## Антипаттерны {#anti-patterns}

- **`useFactory` для тривиального конструирования.** Если фабрика
  представляет собой просто `() => new MyClass()`, используйте
  `useClass`.
- **`useValue` для изменяемого общего состояния.** Провайдер
  `useValue` каждый раз выдаёт *одну и ту же ссылку*. Если потребители
  изменяют объект, состояние становится глобальным. Оборачивайте
  изменяемое состояние в класс.
- **Асинхронные провайдеры на горячих путях.** Асинхронное разрешение
  ожидает завершения Promise при каждом вызове (в рамках области
  видимости). Предпочитайте заблаговременную асинхронную инициализацию
  в хуках жизненного цикла `onStart`.

## Освобождение ресурсов и очистка кэша {#disposal-and-cache-clearing}

`container.clearCache()` очищает как кэшированные экземпляры
контейнера, так и текущие незавершённые записи
`resolutionState.resolved`, не изменяя родительские `scopedInstances`.
Параллельные вызовы `container.dispose()` отслеживают активный граф
освобождения через `AsyncLocalStorage`: независимые вызывающие стороны
ожидают полного завершения очистки до срабатывания
`LifecycleEvent.ContainerDisposed` (это можно проверить с помощью
`LifecycleManager.hasListeners(event)`), тогда как циклические вложенные
вызовы `dispose()` возвращаются немедленно вместо взаимной блокировки.
