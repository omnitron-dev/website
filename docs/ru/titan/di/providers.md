---
sidebar_position: 2
id: "ru/titan/di/providers"
slug: "/ru/docs/titan/di/providers"
title: "Провайдеры"
description: "Типы провайдеров, с которыми работает Nexus, и вспомогательные функции для их создания."
locale: "ru"
canonicalId: "titan/di/providers"
canonicalSha256: "8ef7881ccbbc1411"
---

# Провайдеры {#providers}

Провайдер указывает контейнеру, *как* получить значение для токена.
Nexus предоставляет четыре базовые формы, а также асинхронные, условные
и множественные варианты — и вспомогательные функции для их создания.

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

Вариант по умолчанию. Контейнер вызывает `new` для класса, предварительно
разрешая зависимости его конструктора.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
  inject:   [],                // explicit dependency list for this provider
  multi:    false,             // single token
});
```

`ClassProvider` также принимает `condition` (предикат контекста) и
`fallback` (провайдер, используемый при невыполнении условия). `async` и
`timeout`/`retry` относятся к `FactoryProvider`, а не к `ClassProvider`.

В Titan именно в такую форму преобразуется `@Module({ providers: [ConsoleLogger] })`.
Запись в виде простого класса — это сокращённая форма:

```typescript
@Module({ providers: [ConsoleLogger] })   // same as { useClass: ConsoleLogger }
```

Используйте, когда: значением является класс под вашим контролем, который контейнер
может инстанцировать самостоятельно.

## 2. ValueProvider — `useValue` {#2-valueprovider--usevalue}

Готовое значение. Контейнер каждый раз выдаёт одно и то же значение.

```typescript
container.register(API_KEY, { useValue: 'sk_live_…' });
container.register(CONFIG,  { useValue: { tier: 'redis-lru', max: 10_000 } });
```

Или через вспомогательную функцию — обратите внимание, что такие функции принимают
токен и возвращают кортеж `[token, provider]`, готовый для распаковки в `register`:

```typescript
const [token, provider] = createValueProvider(API_KEY, 'sk_live_…');
container.register(token, provider);
```

Используйте, когда: значением являются данные, внешний объект или константа.

## 3. FactoryProvider — `useFactory` {#3-factoryprovider--usefactory}

Функция, вызываемая один раз (в пределах области видимости) для создания значения. Фабрика
может объявлять собственные зависимости через `inject`.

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

Фабрика может возвращать Promise; укажите `async: true` или используйте
`resolveAsync` на вызывающей стороне:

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

При использовании `resolveAsync` (или `resolveManyAsync`) `FactoryProvider` также может
задавать `timeout` (мс) и `retry`:

- Положительный `timeout` ограничивает каждую попытку вызова фабрики — включая обычные функции,
  возвращающие Promise даже без `async: true` (устанавливайте `async: true` на
  обёрнутых асинхронных фабриках, чтобы предотвратить случайный синхронный вызов `resolve()`).
- Внедрённые зависимости разрешаются до запуска таймера дедлайна: первая попытка
  повторно использует эти разрешённые зависимости без двойного разрешения transient-зависимостей, тогда как
  последующие повторные попытки разрешают свежие transient-зависимости. Инициализация запускается
  только после успешного выполнения фабрики, а таймеры дедлайна очищаются сразу
  после завершения.
- Истечение тайм-аута **не** отменяет уже выполняющееся тело фабрики — включайте
  `retry` только для фабрик, которые безопасно перекрываются во времени.
- `clearCache()` изолирует устаревшие асинхронные разрешения, чтобы выполняющиеся в данный момент фабрики не могли
  повторно заполнить очищенные кэши, сохраняя при этом отслеживание освобождения ресурсов;
  `destroyInstances()` и `dispose()` отклоняют запоздавшие незавершённые создания с ошибкой
  `ContainerDisposedError` и освобождают запоздавшие невостребованные ресурсы.

Используйте, когда: значение требует асинхронной настройки, сложной логики
конструирования или принятия решения во время выполнения.

## 4. TokenProvider — `useToken` {#4-tokenprovider--usetoken}

Создаёт псевдоним одного токена для другого. Разрешение псевдонима возвращает то,
во что разрешается целевой токен.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,
});

container.register(AUDIT_LOGGER, {
  useToken: LOGGER,           // same instance as LOGGER
});
```

Используйте, когда: вы хотите, чтобы два токена ссылались на один и тот же объект —
фича-флаги, выбирающие реализацию, обёртки абстракций,
постепенная миграция между двумя интерфейсами.

## 5. MultiProvider — `multi: true` (или `createMultiProvider`) {#5-multiprovider--multi-true-or-createmultiprovider}

Несколько провайдеров регистрируются для одного и того же мульти-токена. Используйте `resolveAll`
(или `@InjectAll` из `@omnitron-dev/titan/decorators` в конструкторе), чтобы
разрешить их все в виде массива (`container.resolve(VALIDATORS)` возвращает только
**первый** зарегистрированный провайдер и выбрасывает `DependencyNotFoundError`, если ни один
не зарегистрирован):

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

Полное описание паттерна см. в разделе [Множественное внедрение](./multi-injection.md).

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
`ResolutionContext`; если он возвращает false, используется провайдер
`fallback`. (`condition` и `fallback` — полноценные поля каждой
формы провайдера — см. `types.ts`.)

## Сводка параметров провайдера {#provider-options-summary}

| Параметр     | По умолчанию         | Действие                                                    |
| ------------ | -------------------- | ----------------------------------------------------------- |
| `scope`      | `Scope.Singleton`    | Время жизни — см. [Области видимости](./scopes.md)          |
| `inject`     | `[]`                 | Токены для аргументов `useFactory` или параметров конструктора |
| `multi`      | `false`              | Множественное внедрение — несколько провайдеров на токен    |
| `async`      | `false`              | Только `FactoryProvider` — провайдер возвращает Promise (блокирует синхронный `resolve()`) |
| `timeout`    | —                    | Только `FactoryProvider` — дедлайн на попытку в мс при `resolveAsync` (также ограничивает фабрики с Promise без `async`) |
| `retry`      | —                    | Только `FactoryProvider` — политика повторных попыток для безопасных к наложению асинхронных фабрик при `resolveAsync` |
| `condition`  | —                    | Предикат контекста; переключается на `fallback`, если возвращает false |
| `fallback`   | —                    | Провайдер, используемый, когда `condition` возвращает false |

## Предикаты провайдеров {#provider-predicates}

Вспомогательные предикаты для интроспекции:

| Функция                        | Что проверяет                               |
| ------------------------------ | ------------------------------------------- |
| `isConstructor(value)`         | Является ли значение конструктором класса?  |
| `isAsyncProvider(provider)`    | Возвращает ли провайдер Promise?            |
| `isMultiProvider(provider)`    | Зарегистрирован ли он с `multi: true`?      |
| `hasScope(provider, scope)`    | Объявляет ли `provider` указанный `Scope` (`provider.scope === scope`)? |

## Выбор между типами провайдеров {#choosing-between-provider-types}

| Если у вас есть …                                            | Используйте                      |
| ------------------------------------------------------------ | -------------------------------- |
| Класс, который можно создать напрямую через `new`            | `useClass`                       |
| Готовый объект, литерал или константа                        | `useValue`                       |
| Функция, создающая значение (синхронная или асинхронная)     | `useFactory`                     |
| Один токен, который должен дублировать другой                | `useToken`                       |
| Несколько независимых вкладов для одного потребителя         | `multi: true`                    |
| Условие на основе контекста / конфигурации                   | `createConditionalProvider`      |

## Антипаттерны {#anti-patterns}

- **`useFactory` для тривиального создания.** Если фабрика представляет собой просто
  `() => new MyClass()`, используйте `useClass`.
- **`useValue` для изменяемого общего состояния.** Провайдер `useValue`
  каждый раз выдаёт *ту же самую ссылку*. Если потребители изменяют
  её, состояние становится глобальным. Оборачивайте изменяемое состояние в класс.
- **Асинхронные провайдеры на критических путях.** Асинхронное разрешение ожидает
  Promise при каждом вызове (в пределах области видимости). Предпочитайте раннюю асинхронную инициализацию в
  хуках жизненного цикла `onStart`.

## Освобождение ресурсов и очистка кэша {#disposal-and-cache-clearing}

`container.clearCache()` очищает как кэшированные экземпляры контейнера, так и
текущие выполняющиеся записи `resolutionState.resolved`, не изменяя родительский
`scopedInstances`. Конкурентные вызовы `container.dispose()` отслеживают активный
граф освобождения через `AsyncLocalStorage`: независимые вызывающие стороны ожидают полного завершения работы
до срабатывания `LifecycleEvent.ContainerDisposed` (что можно проверить через
`LifecycleManager.hasListeners(event)`), тогда как циклические вложенные вызовы `dispose()`
возвращают управление немедленно вместо взаимной блокировки.
