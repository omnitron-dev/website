---
sidebar_position: 6
id: "ru/titan/di/contextual-injection"
slug: "/ru/docs/titan/di/contextual-injection"
title: "Контекстное внедрение"
description: "Разрешение различных провайдеров на основе контекста времени выполнения — текущего пользователя, окружения, фича-флагов, тенанта."
locale: "ru"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "f263dcb29db323c3"
---

# Контекстное внедрение {#contextual-injection}

Контекстное внедрение позволяет одному токену разрешаться в **разные
провайдеры** в зависимости от контекста времени выполнения — текущего пользователя,
активного тенанта, окружения или фича-флага. Одна и та же зависимость,
но разная реализация, выбираемая для каждого запроса или области видимости.

Вся подсистема находится в
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/titan/src/nexus/context.ts).
Она состоит из четырёх движущихся частей:

- **`ContextProvider`** — контейнер пар «ключ/значение» со значениями контекста
  (`get`/`set`/`has`/…), поддерживающий наследование по цепочке родителей.
- **`ContextManager`** — владеет активным `ContextProvider`
  (изолированным для каждого асинхронного потока через `AsyncLocalStorage`) и реестром
  стратегий разрешения.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  получив массив провайдеров-кандидатов и `ResolutionContext`,
  выбирает один из них.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  провайдер, значение которого вычисляется на основе контекста разрешения.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Когда это нужно {#when-you-need-it}

Три сценария, которые сводятся к одному: «эта зависимость зависит от того, кто
её запрашивает»:

1. **Мультитенантность.** Тенант A использует другой бэкенд хранилища,
   чем тенант B.
2. **Фича-флаги.** Новые пользователи получают новый платёжный процессор;
   старые пользователи — прежний.
3. **Поведение по ролям.** Администраторы видят запросы с учётом аудита; обычные
   пользователи — обычные запросы.

Без контекстного внедрения вам пришлось бы писать
`if (tenant === 'X') { useA() } else { useB() }` в каждом потребителе.
Контекстное внедрение переносит принятие этого решения в контейнер.

## Как контекст передаётся при разрешении {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Сразу стоит зафиксировать два факта об этом потоке выполнения:

1. **Значения контекста хранятся в `ContextProvider`, а не в
   `ContextManager`.** `ContextManager.getCurrentContext()` возвращает
   активный `ContextProvider`, а `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` — это методы *именно этого* объекта
   (интерфейса `ContextProvider` в `nexus/context.ts`).
2. **Выбор стратегии — это явный вызов.** Стратегия никогда не запускается
   «автоматически» при обычном вызове `container.resolve(token)`. Код, у которого
   есть несколько провайдеров-кандидатов для токена, вызывает
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   который проходит по зарегистрированным стратегиям и возвращает один провайдер
   (`ContextManager.selectProvider`). Объект `ResolutionContext.metadata`, который она читает,
   создаётся функцией `createResolutionContext`, разворачивающей текущий
   `ContextProvider` в обычный объект с помощью `toObject()`
   (`createResolutionContext`).

Четыре строительных блока:

- **`ContextProvider`** — контейнер пар «ключ/значение» для каждого потока выполнения.
- **`ContextKey<T>`** — типизированный ключ для одного элемента контекста.
- **`ResolutionStrategy`** — отображает `(провайдеры-кандидаты, контекст) →
  один провайдер`.
- **`ContextAwareProvider`** — провайдер, значение которого вычисляется на
  основе контекста разрешения.

## Встроенные стратегии {#built-in-strategies}

| Стратегия               | Что она читает                     |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | Идентификатор тенанта из контекста |
| `RoleBasedStrategy`     | Роль текущего пользователя         |
| `EnvironmentStrategy`   | `context.metadata['environment']` (устанавливается через `ContextKeys.Environment` — не читает `process.env.NODE_ENV` автоматически) |
| `FeatureFlagStrategy`   | Запрос флага                       |

Они объединяются с `ContextManager` для управления разрешением зависимостей.

## Определение ключа контекста {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` — это реестр предопределённых ключей, используемых фреймворком
(канонический набор смотрите в исходном коде).

## Установка контекста на запрос {#setting-context-per-request}

`ContextManager` владеет реестром стратегий и активным
контекстом. Методы доступа к ключам и значениям —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
находятся в **`ContextProvider`**, возвращаемом методом `getCurrentContext()`,
поэтому middleware запроса обращается к менеджеру для установки значений:

`ContextManager` не регистрируется автоматически как провайдер контейнера; либо зарегистрируйте
экземпляр явно, либо вызовите `getContextManager()` из
`@omnitron-dev/titan/nexus`.

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Чтобы привязать контекст к одному асинхронному потоку — так, чтобы параллельные запросы не
видели значения друг друга — оберните обработчик запроса в
`runWithContext`. Активный `ContextProvider` хранится во фрейме
`AsyncLocalStorage`, поэтому каждый вызов `getCurrentContext()` внутри
колбэка (в том числе через `await`) видит один и тот же провайдер
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> `Container` в Nexus хранит собственный `ContextManager` и корневой
> `ContextProvider`. `container.getContext()` возвращает этот провайдер, а
> `container.withContext(fn)` запускает `fn` внутри контекстного фрейма
> контейнера (`Container.getContext` / `Container.withContext`) — это удобно, когда вы настраиваете
> контекст вне HTTP-слоя.

## Сквозной пример: выбор провайдера на основе контекста {#end-to-end-context-driven-provider-selection}

Вот полный цикл, повторяющий интеграционный тест в
`test/nexus/context/context.spec.ts`. Мы заполняем контекст уровня
запроса, запускаем обработчик внутри него, создаём `ResolutionContext` и позволяем
стратегиям выбрать нужный провайдер из массива кандидатов:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Разберём работу `ContextManager.selectProvider`:

- `selectProvider` завершается досрочно, если кандидатов 0 или 1.
- В противном случае он перебирает стратегии **в порядке регистрации**
  (по умолчанию: `environment`, затем `feature-flag`, затем `tenant`, затем
  `role-based`) и вызывает `applies(token, ctx)` для каждой из них.
- Первая стратегия, для которой `applies` возвращает `true`, запускает
  `select(providers, ctx)`; если этот метод возвращает истинное (truthy) значение провайдера, она
  побеждает. Здесь `EnvironmentStrategy.applies` возвращает `true` (в метаданных есть
  `environment`), а её `select` находит совпадение `provider.environment ===
  'production'`.
- Если ни одна стратегия не применима (или ни одна не сделала выбор), происходит откат к
  `providers[0]`.

Поскольку `environment` зарегистрирована первой, она имеет приоритет над
`tenant`, когда обе могут подойти — порядок регистрации решает конфликт.

## Создание контекстно-зависимого провайдера {#building-a-context-aware-provider}

`createContextAwareProvider` — это вспомогательная функция-идентификатор над интерфейсом
`ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` в `nexus/context.ts`). Она возвращает свой аргумент без изменений; её единственная задача —
предоставить вам типизированную структуру. Колбэк `provide` получает
активный `ResolutionContext` и возвращает значение (или `Promise` этого значения);
опциональный метод `canProvide` позволяет провайдеру отказаться от участия в контексте:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Вся логика ветвления находится внутри `provide`; читайте всё необходимое из
`context.metadata`, который `createResolutionContext` заполнила из
текущего `ContextProvider` через `toObject()` — поэтому ключ, установленный как
`ContextKeys.Tenant` (с именем `'tenant'`), доступен для чтения в
`context.metadata['tenant']`.

Это **отдельный** механизм, отличный от `ResolutionStrategy`. Контекстно-зависимый
провайдер вычисляет *одно* значение из контекста; стратегии
*выбирают между несколькими* заранее созданными провайдерами. Используйте
контекстно-зависимый провайдер, когда значение дёшево вычислить прямо на месте; используйте
стратегии (+ `selectProvider`), когда у вас есть несколько конкретных
реализаций на выбор.

## Композиция с областями видимости {#composition-with-scopes}

Контекстные провайдеры обычно живут в области видимости `Request` — контекст
меняется от запроса к запросу, поэтому и разрешение должно меняться. Контекстный провайдер
со скоупом `Singleton` разрешился бы один раз и закэшировал результат,
что лишило бы всю идею смысла.

| Область видимости | Поведение при использовании с контекстом                         |
| ----------------- | ---------------------------------------------------------------- |
| `Singleton`       | Стратегия запускается один раз при первом разрешении; результат кэшируется навсегда |
| `Request`         | Стратегия запускается один раз на запрос; результат кэшируется на время запроса |
| `Transient`       | Стратегия запускается при каждом разрешении                      |

`Request` — почти всегда правильный выбор. (Это предполагает, что вы
подключили `selectProvider`/`provide` к фабрике, зарегистрированной с этой
областью видимости — область видимости определяет, как часто эта фабрика выполняется повторно, а именно
в фабрике вызывается стратегия или контекстно-зависимый `provide`.)

## Декоратор `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` — это декоратор **параметра**, который помечает
параметр конструктора (или метода) для получения одного
**значения** контекста, идентифицируемого своим `ContextKey` — он не внедряет сам
`ContextManager`:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Под капотом декоратор лишь записывает метаданные: он сохраняет ключ
в карту `context:inject`, индексированную по номеру параметра, с помощью
`Reflect.defineMetadata('context:inject', …)` (декоратор `InjectContext`).
Ни `container.resolve()`, ни какой-либо встроенный сервисный слой Titan в настоящее время не
читают метаданные `'context:inject'` автоматически — обрабатывайте их в своей собственной
пользовательской фабрике или резолвере, либо вызывайте `getContextManager().getCurrentContext().get(key)`
напрямую.

Используйте его экономно. Извлечение контекста в бизнес-код размывает границу,
которую призвано провести контекстное внедрение: в идеале сервис получает
готовую правильную *реализацию* и никогда не инспектирует контекст
сам.

## Пользовательские стратегии {#custom-strategies}

Реализуйте `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— и зарегистрируйте её с помощью `contextManager.registerStrategy(...)`:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` получает **массив** провайдеров-кандидатов и
`ResolutionContext` и возвращает выбранный провайдер. `applies` определяет,
будет ли стратегия вообще запускаться для данного токена и контекста.

`registerStrategy` индексирует стратегии по полю `name`, поэтому регистрация
стратегии, чьё имя совпадает со встроенной, заменяет её; используйте новое
имя, чтобы добавить стратегию наряду со стандартными, или `unregisterStrategy('environment')`,
чтобы удалить встроенную. Новые зарегистрированные стратегии добавляются в конец, поэтому они
опрашиваются *после* четырёх стратегий по умолчанию — порядок имеет значение, поскольку
побеждает первая стратегия, для которой одновременно выполняется `applies` и возвращается провайдер
(регистрация стратегий и `selectProvider`).

## Антипаттерны {#anti-patterns}

- **Контекстное внедрение для статических решений.** Если выбор «какое хранилище использовать»
  принимается при запуске приложения, используйте обычный провайдер (или
  `EnvironmentStrategy` на этапе регистрации). Контекстное внедрение добавляет
  накладные расходы во время выполнения.
- **Чтение контекста вручную внутри сервисов.** Смысл
  контекстного внедрения заключается в том, чтобы перенести принятие решения в стратегию или
  контекстно-зависимый провайдер, а не в бизнес-логику.
- **Забытая установка контекста.** Стратегии, которая читает `tenant` из
  контекста, который так и не был установлен, не с чем сопоставляться, поэтому
  `selectProvider` откатывается к `providers[0]`. Убедитесь, что middleware,
  устанавливающее контекст, выполняется (внутри `runWithContext`) до того, как происходит выбор
  провайдера.
- **Стратегия с побочными эффектами.** Стратегии опрашиваются во время
  разрешения зависимостей; они должны быть чистыми функциями от контекста.
