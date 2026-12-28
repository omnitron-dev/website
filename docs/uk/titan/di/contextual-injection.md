---
sidebar_position: 6
id: "uk/titan/di/contextual-injection"
slug: "/uk/docs/titan/di/contextual-injection"
title: "Контекстна ін'єкція"
description: "Отримання різних провайдерів залежно від контексту виконання — поточного користувача, середовища, прапорців функціональності чи тенанта."
locale: "uk"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "63f8779fbc989251"
---

# Контекстна ін'єкція {#contextual-injection}

Контекстна ін'єкція дозволяє одному токену розв'язуватися у **різні
провайдери** залежно від контексту виконання — поточного користувача,
активного тенанта, середовища або прапорця функціональності. Та сама залежність,
але інша реалізація, що обирається для кожного запиту або області видимості.

Уся підсистема розташована у
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/titan/src/nexus/context.ts).
Вона складається з чотирьох компонентів:

- **`ContextProvider`** — сховище ключ/значення для параметрів контексту
  (`get`/`set`/`has`/…) із успадкуванням через ланцюжок батьківських контекстів.
- **`ContextManager`** — володіє активним `ContextProvider`
  (ізольованим для кожного асинхронного потоку через `AsyncLocalStorage`) та реєстром
  стратегій розв'язання.
- **`ResolutionStrategy`** — `{ name, applies(token, ctx), select(providers, ctx) }`;
  отримуючи масив кандидатів-провайдерів і `ResolutionContext`, вона
  обирає одного з них.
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
2. **Прапорці функціональності.** Нові користувачі отримують новий платіжний процесор;
   старі користувачі залишаються на застарілому.
3. **Поведінка залежно від ролі.** Адміністратори бачать запити з аудитом; звичайні
   користувачі — звичайні запити.

Без контекстної ін'єкції вам довелося б писати
`if (tenant === 'X') { useA() } else { useB() }` у кожному споживачі.
Контекстна ін'єкція переносить це рішення в контейнер.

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

Варто одразу зафіксувати два факти про цей потік:

1. **Значення контексту зберігаються у `ContextProvider`, а не у
   `ContextManager`.** `ContextManager.getCurrentContext()` повертає
   активний `ContextProvider`, а `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` — усе це методи *цього* об'єкта
   (інтерфейс `ContextProvider` у `nexus/context.ts`).
2. **Вибір стратегії є явним викликом.** Стратегія ніколи не запускається
   «автоматично» при звичайному `container.resolve(token)`. Код, який
   має кілька провайдерів-кандидатів для токена, викликає
   `ContextManager.selectProvider(token, providers, resolutionContext)`,
   який проходить по зареєстрованих стратегіях і повертає один провайдер
   (`ContextManager.selectProvider`). Об'єкт `ResolutionContext.metadata`, який він зчитує,
   формується функцією `createResolutionContext`, що перетворює поточний
   `ContextProvider` у плоский об'єкт через `toObject()`
   (`createResolutionContext`).

Чотири базові будівельні блоки:

- **`ContextProvider`** — сховище ключ/значення для окремого потоку виконання.
- **`ContextKey<T>`** — типізований ключ для одного елемента контексту.
- **`ResolutionStrategy`** — зіставляє `(провайдери-кандидати, контекст) →
  один провайдер`.
- **`ContextAwareProvider`** — провайдер, значення якого обчислюється на основі
  контексту розв'язання.

## Вбудовані стратегії {#built-in-strategies}

| Стратегія               | Що вона зчитує                         |
| ----------------------- | -------------------------------------- |
| `TenantStrategy`        | Ідентифікатор тенанта з контексту      |
| `RoleBasedStrategy`     | Роль поточного користувача             |
| `EnvironmentStrategy`   | NODE_ENV / середовище з конфігурації   |
| `FeatureFlagStrategy`   | Запит прапорця функціональності        |

Вони поєднуються з `ContextManager` для керування процесом розв'язання.

## Визначення ключа контексту {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` — це реєстр попередньо визначених ключів, які використовує фреймворк
(повний канонічний перелік дивіться у вихідному коді).

## Налаштування контексту для кожного запиту {#setting-context-per-request}

`ContextManager` володіє реєстром стратегій та активним
контекстом. Методи доступу до ключів/значень —
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` —
розташовані в **`ContextProvider`**, який повертається через `getCurrentContext()`,
тож проміжне програмне забезпечення запиту звертається через менеджер для встановлення значень:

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
бачили значень один одного — обгорніть обробник запиту у
`runWithContext`. Активний `ContextProvider` зберігається у фреймі
`AsyncLocalStorage`, тому кожен виклик `getCurrentContext()` усередині
зворотного виклику (зокрема й після `await`) бачить той самий провайдер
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
> контекст поза межами HTTP-шару.

## Наскрізний приклад: вибір провайдера на основі контексту {#end-to-end-context-driven-provider-selection}

Ось повний цикл, що відтворює інтеграційний тест у
`test/nexus/context/context.spec.ts`. Ми заповнюємо контекст рівня запиту,
запускаємо обробник усередині нього, створюємо `ResolutionContext` і дозволяємо
стратегіям вибрати потрібний провайдер із масиву кандидатів:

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

Як працює `ContextManager.selectProvider`:

- `selectProvider` одразу завершує роботу, якщо кандидатів 0 або 1.
- Інакше він перебирає стратегії **у порядку реєстрації**
  (`environment`, потім `feature-flag`, потім `tenant`, а далі
  `role-based` за замовчуванням) і для кожної викликає `applies(token, ctx)`.
- Перша стратегія, для якої `applies` повертає `true`, запускає
  `select(providers, ctx)`; якщо це повертає істинний провайдер, він
  перемагає. Тут `EnvironmentStrategy.applies` повертає `true` (метадані містять
  `environment`), а її метод `select` знаходить збіг `provider.environment ===
  'production'`.
- Якщо жодна стратегія не застосовується (або нічого не обирає), повертається резервний варіант
  `providers[0]`.

Оскільки `environment` реєструється першою, вона має пріоритет над
`tenant`, коли спрацьовують обидві — порядок реєстрації вирішує конфлікти.

## Створення провайдера з урахуванням контексту {#building-a-context-aware-provider}

`createContextAwareProvider` — це допоміжна функція-ідентичність для
інтерфейсу `ContextAwareProvider` — `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` у `nexus/context.ts`). Вона повертає свій аргумент без змін; її єдине завдання —
надати вам типізовану структуру. Функція зворотного виклику `provide` отримує
активний `ResolutionContext` і повертає значення (або Promise із ним);
необов'язковий метод `canProvide` дозволяє провайдеру відмовитися від обробки контексту:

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

Це **окремий** механізм, відмінний від `ResolutionStrategy`.
Провайдер з урахуванням контексту обчислює *одне* значення з контексту;
стратегії ж *обирають між кількома* заздалегідь створеними провайдерами. Використовуйте
`ContextAwareProvider`, коли значення легко обчислити на місці; використовуйте
стратегії (+ `selectProvider`), коли у вас є кілька конкретних
реалізацій на вибір.

## Поєднання з областями видимості {#composition-with-scopes}

Контекстні провайдери зазвичай існують в області видимості `Request` — контекст
змінюється від запиту до запиту, отже й розв'язання має змінюватися. Контекстний провайдер
з областю `Singleton` розв'язався б один раз і закешував результат,
нівелюючи всю ідею.

| Область видимості | Поведінка з контекстом                                                              |
| ----------------- | ----------------------------------------------------------------------------------- |
| `Singleton`       | Стратегія виконується один раз при першому розв'язанні; результат кешується назавжди |
| `Request`         | Стратегія виконується один раз на запит; результат кешується на час запиту          |
| `Transient`       | Стратегія виконується при кожному розв'язанні                                      |

`Request` майже завжди є правильним вибором. (Це передбачає, що ви
підключили `selectProvider`/`provide` до фабрики, зареєстрованої з цією
областю видимості — саме вона визначає, як часто фабрика перезапускається, а всередині
фабрики викликається стратегія або контекстно-залежний `provide`.)

## Декоратор `@InjectContext` {#injectcontext-decorator}

`@InjectContext(key)` — це декоратор **параметра**, який позначає параметр
конструктора (або методу) для отримання одного **значення** контексту,
визначеного за його `ContextKey` — він не ін'єктує сам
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
у мапу `context:inject`, індексовану за позицією параметра, через
`Reflect.defineMetadata('context:inject', …)` (декоратор `InjectContext`).
Середовище виконання, що інтегрує цей механізм, зчитує метадані та передає
`getCurrentContext().get(key)` для позначеного параметра. (Звичайний виклик
`container.resolve()` сам по собі не інтерпретує `context:inject` —
його обробляє сервісний шар, який створює екземпляр.)

Використовуйте його помірно. Витягування контексту в бізнес-код розмиває межу,
яку покликана провести контекстна ін'єкція: в ідеалі сервіс має
отримувати потрібну *реалізацію* і ніколи не заглядати в контекст
самостійно.

## Власні стратегії {#custom-strategies}

Реалізуйте `ResolutionStrategy` — `{ name, applies(token, ctx), select(providers, ctx) }`
— і зареєструйте її за допомогою `contextManager.registerStrategy(...)`:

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

`select` отримує **масив** провайдерів-кандидатів та
`ResolutionContext` і повертає обраний провайдер. `applies` контролює,
чи застосовується стратегія взагалі для заданого токена/контексту.

`registerStrategy` індексує стратегії за `name`, тож реєстрація
стратегії з іменем, що збігається з вбудованою, замінює її; використовуйте нове
ім'я, щоб додати стратегію поруч зі стандартними, або `unregisterStrategy('environment')`,
щоб вилучити вбудовану. Новозареєстровані стратегії додаються в кінець, тому вони
перевіряються *після* чотирьох стандартних — порядок має значення, оскільки
перемагає перша стратегія, для якої спрацьовує `applies` і яка повертає провайдер
(реєстрація стратегії та `selectProvider`).

## Антипатерни {#anti-patterns}

- **Контекстна ін'єкція для статичних рішень.** Якщо питання «яке сховище обрати»
  вирішується під час запуску, використовуйте звичайний провайдер (або
  `EnvironmentStrategy` на етапі реєстрації). Контекстна ін'єкція додає
  накладні витрати під час виконання.
- **Ручне зчитування контексту всередині сервісів.** Сенс контекстної
  ін'єкції полягає в тому, щоб перенести вибір у стратегію або
  провайдер з урахуванням контексту, а не в бізнес-логіку.
- **Забутий контекст.** Стратегія, яка зчитує `tenant` із
  контексту, що ніколи не встановлювався, не має з чим зіставити дані, тому
  `selectProvider` повертає резервний `providers[0]`. Переконайтеся, що проміжне програмне забезпечення,
  яке встановлює контекст, виконується (усередині `runWithContext`) до того, як відбувається
  вибір.
- **Стратегія з побічними ефектами.** Стратегії опитуються під час
  розв'язання; вони мають бути чистими функціями від контексту.
