---
sidebar_position: 6
id: "uk/titan/di/contextual-injection"
slug: "/uk/docs/titan/di/contextual-injection"
title: "Контекстне впровадження"
description: "Визначення різних провайдерів на основі контексту виконання — поточного користувача, середовища, прапорців функцій, тенанта."
locale: "uk"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "2d69dc0e20e33250"
---

# Контекстне впровадження {#contextual-injection}

Контекстне впровадження дає змогу одному токену розв'язуватися в **різні
провайдери** залежно від контексту виконання — поточного користувача,
активного тенанта, середовища чи прапорця функцій. Та сама залежність,
але різна реалізація, яка обирається для кожного запиту або області дії.

Уся підсистема розміщена у файлі
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/nexus/context.ts).
Вона складається з чотирьох рухомих частин:

- **`ContextProvider`** — сховище пар ключ/значення контексту
  (`get`/`set`/`has`/…) з успадкуванням через ланцюжок батьківських контекстів.
- **`ContextManager`** — володіє активним `ContextProvider`
  (ізольованим для кожного асинхронного потоку через `AsyncLocalStorage`) та реєстром
  стратегій розв'язання.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  отримуючи масив кандидатів-провайдерів і `ResolutionContext`,
  вона обирає один із них.
- **`ContextAwareProvider`** — `{ provide(ctx), canProvide?(ctx) }`;
  провайдер, значення якого обчислюється на основі контексту розв'язання.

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

## Коли це потрібно {#when-you-need-it}

Три сценарії, які зводяться до принципу «ця залежність залежить від того, хто
звертається»:

1. **Мультитенантність.** Тенант A використовує інший бекенд сховища,
   ніж тенант B.
2. **Прапорці функцій.** Нові користувачі отримують новий платіжний процесор,
   а давні — застарілий.
3. **Поведінка залежно від ролі.** Адміністратори бачать запити з урахуванням аудиту,
   а звичайні користувачі — звичайні запити.

Без контекстного впровадження вам довелося б писати
`if (tenant === 'X') { useA() } else { useB() }` у кожному споживачі.
Контекстне впровадження переносить це рішення до контейнера.

## Як розв'язання передає контекст {#how-resolution-threads-context}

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

Варто одразу зафіксувати два факти щодо цього потоку:

1. **Значення контексту зберігаються в `ContextProvider`, а не в
   `ContextManager`.** `ContextManager.getCurrentContext()` повертає
   активний `ContextProvider`, а `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` — це методи саме *цього* об'єкта
   (інтерфейс `ContextProvider` у `nexus/context.ts`).
2. **Вибір стратегії — це явний виклик.** Стратегія ніколи не запускається
   «автоматично» під час простого виклику `container.resolve(token)`. Код, який
   має кілька кандидатів-провайдерів для токена, викликає
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   що проходить по зареєстрованих стратегіях і повертає один провайдер
   (`ContextManager.selectProvider`). Об'єкт `ResolutionContext.metadata`, який вона зчитує,
   формується функцією `createResolutionContext`, що перетворює поточний
   `ContextProvider` на звичайний об'єкт через `toObject()`
   (`createResolutionContext`).

Чотири будівельні блоки:

- **`ContextProvider`** — сховище пар ключ/значення для окремого потоку.
- **`ContextKey<T>`** — типізований ключ для одного елемента контексту.
- **`ResolutionStrategy`** — зіставляє `(candidate providers, context) →
  one provider`.
- **`ContextAwareProvider`** — провайдер, значення якого обчислюється з
  контексту розв'язання.

## Вбудовані стратегії {#built-in-strategies}

| Стратегія               | Що вона зчитує                     |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | Ідентифікатор тенанта з контексту  |
| `RoleBasedStrategy`     | Роль поточного користувача         |
| `EnvironmentStrategy`   | `context.metadata['environment']` (встановлюється через `ContextKeys.Environment` — не зчитує `process.env.NODE_ENV` автоматично) |
| `FeatureFlagStrategy`   | Запит прапорця                     |

Вони поєднуються з `ContextManager` для керування розв'язанням.

## Визначення ключа контексту {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` — це реєстр попередньо визначених ключів, які використовує фреймворк
(канонічний набір дивіться у вихідному коді).

## Встановлення контексту для кожного запиту {#setting-context-per-request}

`ContextManager` володіє реєстром стратегій та активним
контекстом. Аксесори ключ/значення —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
розташовані в об'єкті **`ContextProvider`**, який повертає `getCurrentContext()`,
тому middleware запиту звертається через менеджер для встановлення значень:

`ContextManager` не реєструється автоматично як провайдер контейнера; або зареєструйте
екземпляр явно, або викличте `getContextManager()` з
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

Щоб прив'язати контекст до одного асинхронного потоку — щоб паралельні запити не
бачили значень один одного — обгорніть обробник запиту в
`runWithContext`. Активний `ContextProvider` зберігається у фреймі
`AsyncLocalStorage`, тому кожен виклик `getCurrentContext()` усередині
колбеку (зокрема й після `await`) бачить той самий провайдер
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> `Container` у Nexus містить власний `ContextManager` та кореневий
> `ContextProvider`. `container.getContext()` повертає цей провайдер, а
> `container.withContext(fn)` виконує `fn` усередині контекстного фрейму
> контейнера (`Container.getContext` / `Container.withContext`) — це зручно, коли ви налаштовуєте
> контекст поза межами HTTP-рівня.

## Наскрізний приклад: вибір провайдера на основі контексту {#end-to-end-context-driven-provider-selection}

Ось повний цикл, що повторює інтеграційний тест у
`test/nexus/context/context.spec.ts`. Ми заповнюємо контекст у межах запиту,
виконуємо в ньому обробник, будуємо `ResolutionContext` і дозволяємо
стратегіям обрати потрібний провайдер із масиву кандидатів:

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

Покроковий розбір `ContextManager.selectProvider`:

- `selectProvider` завершується достроково, коли є 0 або 1 кандидат.
- Інакше метод перебирає стратегії **у порядку реєстрації**
  (`environment`, потім `feature-flag`, потім `tenant`, потім
  `role-based` за замовчуванням) і викликає `applies(token, ctx)` для кожної з них.
- Перша стратегія, для якої `applies` повертає `true`, запускає
  `select(providers, ctx)`; якщо це повертає істинний (truthy) провайдер, він
  перемагає. Тут `EnvironmentStrategy.applies` повертає `true` (метадані містять
  `environment`), а її `select` знаходить збіг `provider.environment ===
  'production'`.
- Якщо жодна стратегія не застосовується (або жодна не обирає провайдер), відбувається відкат до
  `providers[0]`.

Оскільки `environment` реєструється першою, вона має пріоритет над
`tenant`, коли обидві можуть спрацювати — порядок реєстрації вирішує конфлікти.

## Створення контекстно-залежного провайдера {#building-a-context-aware-provider}

`createContextAwareProvider` — це допоміжна функція-ідентичність над
інтерфейсом `ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` у `nexus/context.ts`). Вона повертає свій аргумент без змін; її єдина задача —
надати вам типізовану форму. Колбек `provide` отримує
активний `ResolutionContext` і повертає значення (або його Promise);
необов'язковий метод `canProvide` дає змогу провайдеру відмовитися від участі в певному контексті:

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

Усе розгалуження відбувається всередині `provide`; зчитуйте все необхідне з
`context.metadata`, яке `createResolutionContext` заповнила з
поточного `ContextProvider` через `toObject()` — тож ключ, встановлений як
`ContextKeys.Tenant` (з іменем `'tenant'`), доступний у
`context.metadata['tenant']`.

Це **окремий** механізм від `ResolutionStrategy`. Контекстно-залежний
провайдер обчислює *одне* значення з контексту;
стратегії *обирають між кількома* заздалегідь створеними провайдерами. Використовуйте
контекстно-залежний провайдер, коли значення дешево обчислити безпосередньо на місці; використовуйте
стратегії (+ `selectProvider`), коли маєте кілька конкретних
реалізацій на вибір.

## Композиція з областями дії {#composition-with-scopes}

Контекстні провайдери зазвичай існують в області дії `Request` — контекст
змінюється від запиту до запиту, тож і розв'язання має змінюватися. Контекстний
провайдер з областю `Singleton` розв'язався б один раз і закешував результат,
зводячи нанівець саму ідею.

| Область дії   | Поведінка з контекстом                                        |
| ------------- | ------------------------------------------------------------- |
| `Singleton`   | Стратегія виконується один раз під час першого розв'язання; результат кешується назавжди |
| `Request`     | Стратегія виконується один раз на запит; результат кешується на час запиту |
| `Transient`   | Стратегія виконується під час кожного розв'язання             |

`Request` — це майже завжди правильна відповідь. (Це передбачає, що ви
підключили `selectProvider`/`provide` до фабрики, зареєстрованої в цій
області дії — область дії визначає, як часто ця фабрика перезапускається, а
саме у фабриці викликається стратегія або контекстно-залежний `provide`.)

## Декоратор `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` — це декоратор **параметра**, який позначає
параметр конструктора (або методу) для отримання одного **значення**
контексту, ідентифікованого його `ContextKey` — він не впроваджує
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

Під капотом декоратор лише записує метадані: він зберігає ключ
у мапі `context:inject` за індексом параметра через
`Reflect.defineMetadata('context:inject', …)` (декоратор `InjectContext`).
Наразі ані `container.resolve()`, ані будь-який вбудований сервісний рівень Titan
не зчитує метадані `'context:inject'` автоматично — обробляйте їх у власній
користувацькій фабриці чи резолвері або викликайте `getContextManager().getCurrentContext().get(key)`
безпосередньо.

Використовуйте його помірно. Витягування контексту в бізнес-код розмиває межу,
яку покликане провести контекстне впровадження: в ідеалі сервіс має
отримувати потрібну *реалізацію* й ніколи не перевіряти контекст
самостійно.

## Власні стратегії {#custom-strategies}

Реалізуйте `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— та зареєструйте її за допомогою `contextManager.registerStrategy(...)`:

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

`select` отримує **масив** кандидатів-провайдерів і
`ResolutionContext` та повертає обраний провайдер. `applies` визначає,
чи запускається стратегія взагалі для заданого токена/контексту.

`registerStrategy` індексує стратегії за `name`, тому реєстрація
стратегії, ім'я якої збігається з однією з вбудованих, замінює її; використовуйте нове
ім'я, щоб додати стратегію поруч із типовими, або `unregisterStrategy('environment')`,
щоб прибрати вбудовану. Новозареєстровані стратегії додаються в кінець, тому вони
перевіряються *після* чотирьох типових — порядок має значення, оскільки
перемагає перша стратегія, яка і `applies`, і повертає провайдер
(реєстрація стратегій та `selectProvider`).

## Антипатерни {#anti-patterns}

- **Контекстне впровадження для статичних рішень.** Якщо вибір сховища
  визначається під час запуску, використовуйте звичайний провайдер (або
  `EnvironmentStrategy` під час реєстрації). Контекстне впровадження додає
  витрати під час виконання.
- **Зчитування контексту вручну всередині сервісів.** Сенс
  контекстного впровадження полягає в тому, щоб перенести рішення у стратегію чи
  контекстно-залежний провайдер, а не в бізнес-логіку.
- **Забутий контекст.** Стратегія, яка зчитує `tenant` із
  контексту, що ніколи не встановлювався, не має з чим зіставити дані, тому
  `selectProvider` відкочується до `providers[0]`. Переконайтеся, що middleware,
  який встановлює контекст, виконується (усередині `runWithContext`) до початку
  вибору.
- **Стратегія з побічними ефектами.** Стратегії опитуються під час
  розв'язання; вони мають бути чистими функціями від контексту.
