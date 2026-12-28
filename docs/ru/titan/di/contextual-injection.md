---
sidebar_position: 6
id: "ru/titan/di/contextual-injection"
slug: "/ru/docs/titan/di/contextual-injection"
title: "Контекстное внедрение"
description: "Разрешение различных провайдеров на основе контекста времени выполнения — текущего пользователя, окружения, флагов функций и тенанта."
locale: "ru"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "63f8779fbc989251"
---

# Контекстное внедрение {#contextual-injection}

Контекстное внедрение позволяет одному токену разрешаться в **различные провайдеры** в зависимости от контекста времени выполнения — текущего пользователя, активного тенанта, окружения или флага функции. Одна и та же зависимость, но разные реализации, выбираемые для каждого запроса или области видимости.

Вся подсистема находится в
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/titan/src/nexus/context.ts).
Она состоит из четырёх ключевых компонентов:

- **`ContextProvider`** — хранилище пар «ключ/значение» контекста
  (`get`/`set`/`has`/…) с наследованием по цепочке родительских контекстов.
- **`ContextManager`** — владеет активным `ContextProvider`
  (изолированным для каждого асинхронного потока через `AsyncLocalStorage`) и реестром
  стратегий разрешения.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  получив массив провайдеров-кандидатов и `ResolutionContext`, выбирает
  один из них.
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

## Когда это необходимо {#when-you-need-it}

Три сценария, которые сводятся к задаче «эта зависимость определяется тем,
кто её запрашивает»:

1. **Мультитенантность.** Тенант A использует другой бэкенд хранения
   данных, нежели тенант B.
2. **Флаги функций.** Новые пользователи получают новый платёжный процессор;
   старые пользователи продолжают работать с прежним.
3. **Поведение в зависимости от роли.** Администраторы получают запросы
   с поддержкой аудита; обычные пользователи — стандартные запросы.

Без контекстного внедрения вам пришлось бы писать
`if (tenant === 'X') { useA() } else { useB() }` в каждом потребителе.
Контекстное внедрение переносит это решение в контейнер.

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

В этом потоке важно сразу зафиксировать два факта:

1. **Значения контекста хранятся в `ContextProvider`, а не в
   `ContextManager`.** Метод `ContextManager.getCurrentContext()` возвращает
   активный `ContextProvider`, а `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` — это методы *именно этого* объекта
   (интерфейс `ContextProvider` в `nexus/context.ts`).
2. **Выбор стратегии — это явный вызов.** Стратегия никогда не запускается
   «автоматически» при обычном вызове `container.resolve(token)`. Код, у которого
   есть несколько провайдеров-кандидатов для токена, вызывает
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   который проходит по зарегистрированным стратегиям и возвращает один провайдер
   (`ContextManager.selectProvider`). Объект `ResolutionContext.metadata`, который она читает,
   создаётся функцией `createResolutionContext`, преобразующей текущий
   `ContextProvider` в плоский объект через `toObject()`
   (`createResolutionContext`).

Четыре строительных блока:

- **`ContextProvider`** — хранилище «ключ/значение» для конкретного потока выполнения.
- **`ContextKey<T>`** — типизированный ключ для одного элемента контекста.
- **`ResolutionStrategy`** — сопоставляет `(провайдеры-кандидаты, контекст) →
  один провайдер`.
- **`ContextAwareProvider`** — провайдер, значение которого вычисляется на
  основе контекста разрешения.

## Встроенные стратегии {#built-in-strategies}

| Стратегия               | Что считывает                          |
| ----------------------- | -------------------------------------- |
| `TenantStrategy`        | Идентификатор тенанта из контекста     |
| `RoleBasedStrategy`     | Роль текущего пользователя             |
| `EnvironmentStrategy`   | NODE_ENV / окружение из конфигурации   |
| `FeatureFlagStrategy`   | Запрос флага функции                   |

Они комбинируются с `ContextManager` для управления разрешением зависимостей.

## Определение ключа контекста {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` — это реестр предопределённых ключей, используемых фреймворком
(канонический набор смотрите в исходном коде).

## Установка контекста для каждого запроса {#setting-context-per-request}

`ContextManager` владеет реестром стратегий и активным контекстом.
Методы доступа к ключам и значениям —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
находятся в объекте **`ContextProvider`**, который возвращается методом `getCurrentContext()`,
поэтому middleware запроса обращается через менеджер для установки значений:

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

Чтобы привязать контекст к одному асинхронному потоку — так, чтобы параллельные
запросы не видели значения друг друга — оберните обработчик запроса в
`runWithContext`. Активный `ContextProvider` хранится во фрейме
`AsyncLocalStorage`, поэтому каждый вызов `getCurrentContext()` внутри
колбэка (в том числе после операторов `await`) видит один и тот же провайдер
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> `Container` из Nexus содержит собственный `ContextManager` и корневой
> `ContextProvider`. Метод `container.getContext()` возвращает этот провайдер, а
> `container.withContext(fn)` выполняет `fn` внутри контекстного фрейма
> контейнера (`Container.getContext` / `Container.withContext`) — это удобно, когда вы настраиваете
> контекст за пределами HTTP-слоя.

## Сквозной пример: выбор провайдера на основе контекста {#end-to-end-context-driven-provider-selection}

Ниже приведён полный цикл, повторяющий интеграционный тест в
`test/nexus/context/context.spec.ts`. Мы заполняем контекст уровня
запроса, запускаем обработчик внутри него, создаём `ResolutionContext` и позволяем
стратегиям выбрать подходящий провайдер из массива кандидатов:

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

Как работает `ContextManager.selectProvider`:

- `selectProvider` завершает работу досрочно, если кандидатов 0 или 1.
- В противном случае метод перебирает стратегии **в порядке регистрации**
  (по умолчанию `environment`, затем `feature-flag`, затем `tenant`, затем
  `role-based`) и вызывает `applies(token, ctx)` для каждой из них.
- Первая стратегия, для которой `applies` возвращает `true`, запускает
  `select(providers, ctx)`; если этот вызов возвращает непустой провайдер,
  побеждает именно он. В данном примере `EnvironmentStrategy.applies` возвращает `true` (в метаданных есть
  `environment`), а её `select` находит совпадение `provider.environment === 'production'`.
- Если ни одна стратегия не применима (или ни одна не сделала выбор), происходит откат к
  `providers[0]`.

Поскольку стратегия `environment` зарегистрирована первой, она имеет приоритет над
`tenant`, когда обе могут подойти — порядок регистрации выступает решающим фактором при совпадении.

## Создание контекстно-зависимого провайдера {#building-a-context-aware-provider}

`createContextAwareProvider` — это вспомогательная функция-идентичность для интерфейса
`ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` в `nexus/context.ts`). Она возвращает свой аргумент без изменений; её единственная задача —
задать типизированную структуру. Колбэк `provide` принимает
активный `ResolutionContext` и возвращает значение (или `Promise` с ним);
необязательный метод `canProvide` позволяет провайдеру отказаться от участия в контексте:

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

Вся логика ветвления находится внутри `provide`; считывайте всё необходимое из
`context.metadata`, который функция `createResolutionContext` заполнила из
текущего `ContextProvider` с помощью `toObject()` — поэтому ключ, заданный как
`ContextKeys.Tenant` (имя `'tenant'`), доступен в
`context.metadata['tenant']`.

Это **отдельный** механизм, не зависящий от `ResolutionStrategy`.
Контекстно-зависимый провайдер вычисляет *одно* значение на основе контекста,
тогда как стратегии *выбирают между несколькими* заранее созданными провайдерами.
Используйте контекстно-зависимый провайдер, когда значение дёшево вычислить прямо на месте; используйте
стратегии (вместе с `selectProvider`), когда нужно выбрать одну из нескольких конкретных
реализаций.

## Совместная работа с областями видимости {#composition-with-scopes}

Контекстные провайдеры обычно живут в области видимости `Request` — контекст
меняется от запроса к запросу, следовательно, разрешение также должно выполняться заново. Контекстный провайдер с областью `Singleton`
разрешился бы один раз и закешировал результат,
сводя на нет весь смысл механизма.

| Область видимости | Поведение при контекстном внедрении                                                   |
| ----------------- | ------------------------------------------------------------------------------------- |
| `Singleton`       | Стратегия запускается один раз при первом разрешении; результат кешируется навсегда   |
| `Request`         | Стратегия запускается один раз на запрос; результат кешируется на время запроса       |
| `Transient`       | Стратегия запускается при каждом разрешении                                           |

`Request` — почти всегда правильный выбор. (При этом предполагается, что вы
подключили `selectProvider`/`provide` внутри фабрики, зарегистрированной с этой
областью видимости — область определяет, как часто эта фабрика запускается повторно, а
именно в фабрике вызывается стратегия или метод `provide` контекстно-зависимого провайдера.)

## Декоратор `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` — это декоратор **параметра**, который помечает
параметр конструктора (или метода) для получения одного **значения**
контекста, определяемого его ключом `ContextKey` — он не внедряет сам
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
в карту `context:inject` с индексами параметров в качестве ключей через
`Reflect.defineMetadata('context:inject', …)` (декоратор `InjectContext`).
Интегрирующая среда выполнения считывает эти метаданные и передаёт
`getCurrentContext().get(key)` в отмеченный параметр. (Обычный вызов
`container.resolve()` сам по себе не интерпретирует `context:inject` —
эти метаданные обрабатывает сервисный слой, создающий экземпляр.)

Используйте его с осторожностью. Перенос работы с контекстом в бизнес-код размывает границу,
которую призвано проводить контекстное внедрение: в идеале сервис должен
получать готовую подходящую *реализацию* и никогда не заглядывать в контекст
самостоятельно.

## Пользовательские стратегии {#custom-strategies}

Реализуйте интерфейс `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— и зарегистрируйте его с помощью `contextManager.registerStrategy(...)`:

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

Метод `select` получает **массив** провайдеров-кандидатов и
`ResolutionContext`, после чего возвращает выбранный провайдер. Метод `applies` определяет,
должна ли стратегия вообще запускаться для данного токена и контекста.

`registerStrategy` индексирует стратегии по полю `name`, поэтому регистрация
стратегии с именем, совпадающим со встроенной, заменяет её; используйте новое
имя, чтобы добавить стратегию наряду со стандартными, или вызовите `unregisterStrategy('environment')`,
чтобы удалить встроенную. Новые стратегии добавляются в конец списка, поэтому они
опрашиваются *после* четырёх стандартных — порядок имеет значение, так как
побеждает первая стратегия, для которой `applies` возвращает `true` и которая возвращает провайдер
(регистрация стратегий и `selectProvider`).

## Антипаттерны {#anti-patterns}

- **Контекстное внедрение для статических решений.** Если выбор «какое хранилище использовать»
  принимается при запуске приложения, используйте обычный провайдер (или
  `EnvironmentStrategy` на этапе регистрации). Контекстное внедрение добавляет
  накладные расходы во время выполнения.
- **Чтение контекста вручную внутри сервисов.** Смысл контекстного
  внедрения заключается в том, чтобы вынести принятие решения в стратегию или
  контекстно-зависимый провайдер, а не в бизнес-логику.
- **Забытая установка контекста.** Стратегии, которая считывает `tenant` из
  контекста, который так и не был задан, не на чем основывать выбор, поэтому
  `selectProvider` откатывается к `providers[0]`. Убедитесь, что middleware,
  устанавливающее контекст, выполняется (внутри `runWithContext`) до начала выбора
  провайдера.
- **Стратегия с побочными эффектами.** Стратегии вызываются в процессе
  разрешения зависимостей; они должны быть чистыми функциями от контекста.
