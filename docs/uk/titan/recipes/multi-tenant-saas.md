---
sidebar_position: 6
id: "uk/titan/recipes/multi-tenant-saas"
slug: "/uk/docs/titan/recipes/multi-tenant-saas"
title: "Мультитенантний SaaS"
description: "Ізольована за тенантами база даних (RLS), контекстне впровадження для кожного тенанта, обмеження частоти запитів у межах тенанта."
locale: "uk"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# Мультитенантний SaaS {#multi-tenant-saas}

SaaS-бекенд, у якому один процес обслуговує багатьох тенантів і **не повинен** допускати витоку даних між ними. Три ключові примітиви роблять таку архітектуру безпечною та зручною:

1. **Захист на рівні рядків (Row-level security) у базі даних.** Кожен запит автоматично обмежується поточним тенантом.
2. **Контекстне впровадження в DI-контейнері.** Той самий токен сервісу може розв'язувати різні провайдери для кожного тенанта без відома вашого коду.
3. **Обмеження частоти запитів у межах тенанта.** Тарифи free / pro / enterprise застосовуються на рівні тенанта, а не на рівні процесу.

Цей рецепт розширює [стек API-сервісу](./api-service.md) — спершу ознайомтеся з ним; наведені тут відмінності описують патерни ізоляції тенантів, накладені поверх нього.

## Загальна структура {#shape}

- **Ідентичність → тенант.** JWT містить `tenantId`; middleware автентифікації записує його в контекст запиту.
- **RLS у кожному запиті.** `@Policy`, `@Filter`, `@Allow`, `@Deny` на репозиторіях обмежують результати за `tenantId`.
- **Розв'язання залежностей для кожного тенанта.** Токен `STORAGE` розв'язується у S3 для корпоративних тенантів і на локальний диск для безкоштовного тарифу — той самий код, інший бекенд.
- **Тарифні обмеження.** Ліміт частоти запитів кожного тенанта відповідає його тарифному плану.
- **Ключі кешу в межах тенанта.** Ключі кешу містять префікс тенанта, тож читання ніколи не перетинаються між тенантами.

## Архітектура {#architecture}

```mermaid
flowchart LR
  Req[Incoming request<br/>JWT with tenantId]
  Req --> Auth[titan-auth<br/>validate JWT]
  Auth --> Ctx[ContextManager<br/>set TENANT_ID]
  Ctx --> Strat[ResolutionStrategy<br/>per-tenant provider selection]
  Strat --> Service[Your @Service classes]
  Service --> RLS[titan-database<br/>RLS-enforced query]
  Service --> Cache[titan-cache<br/>key prefixed with tenantId]
  Service --> RL[titan-ratelimit<br/>tier from tenant plan]
  RLS --> PG[(PostgreSQL)]
  Cache -.L2.-> Redis[(Redis)]
  RL --> Redis
```

## Встановлення контексту тенанта {#setting-the-tenant-context}

Власний крок middleware автентифікації, який після перевірки JWT записує `tenantId` у контекст запиту:

```typescript
import { Injectable, Inject } from '@omnitron-dev/titan';
import { getContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt: JWTService,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    const ctxMgr = getContextManager();
    const scoped = ctxMgr.createScopedContext();
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // Always populate a per-request scoped context (never mutate globalContext).
      scoped.set(TENANT_ID, claims.tenant_id as string);
      scoped.set(USER_TIER, claims.tier as string);
    }
    return ctxMgr.runWithContext(scoped, () => next());
  }
}
```

Підключіть його як middleware у Netron (або у вашому транспортному адаптері), щоб він виконувався перед кожним методом `@Service`.

## DI для кожного тенанта — контекстні провайдери {#per-tenant-di--contextual-providers}

Ідея така: один токен `STORAGE` розв'язується у S3 для корпоративних тенантів і на локальний диск для безкоштовного тарифу — той самий код сервісу, інший бекенд, без жодних умов `if`, що просочуються в бізнес-логіку.

Зареєструйте `STORAGE` у Nexus як **фабричний провайдер із `Scope.Request`**, який зчитує `USER_TIER` з активного контексту області видимості (`Scope.Singleton` закешував би бекенд першого тенанта для всіх):

```typescript
import { createToken, getContextManager, Scope }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = {
  provide: STORAGE,
  scope:   Scope.Request,
  useFactory: () => {
    const tier = getContextManager().getCurrentContext().get(USER_TIER);
    return tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
};
```

> **`createContextAwareProvider` проти провайдерів `Container` у Nexus:**
> `createContextAwareProvider` (з `@omnitron-dev/titan/nexus`) створює об'єкт
> `ContextAwareProvider` (`{ provide(context), canProvide?(context) }`)
> для `ContextManager.selectProvider(...)` і класів `ResolutionStrategy`
> (`TenantStrategy` тощо), а не передається безпосередньо як визначення
> провайдера для `Container`. Використовуючи `createContextAwareProvider` разом із
> `ContextManager.createResolutionContext()`, зчитуйте `USER_TIER` через
> `getContextManager().getCurrentContext().get(USER_TIER)` (а не через
> нетипізований ключ `'tenant'`) з активного контексту. Докладніше про повну
> модель контекстних провайдерів, `@InjectContext` і написання власної
> `ResolutionStrategy` див. у [DI / Контекстне впровадження](../di/contextual-injection.md).

## RLS у кожному репозиторії {#rls-on-every-repository}

```typescript
import { BaseRepository, Repository, Policy, Filter, BypassRLS }
  from '@omnitron-dev/titan-database';
import { rlsContext } from '@kysera/rls';

@Repository<Order>({ table: 'orders' })
@Policy({ skipFor: ['admin', 'service_role'] })       // these roles bypass RLS
// BaseRepository is an alias of @kysera/repository's ContextAwareRepository,
// which takes two parameters: the DB schema and the table name. The row type
// comes from Database['orders'] — there is no third parameter.
class OrdersRepository extends BaseRepository<Database, 'orders'> {
  // Filter: auto-adds a WHERE clause to reads. The context is the
  // @kysera/rls auth context (ctx.auth), NOT the DI ContextManager.
  @Filter({ operations: ['select', 'update', 'delete'] })
  tenantFilter(ctx: { auth: { tenantId: string } }) {
    return { tenant_id: ctx.auth.tenantId };
  }

  @BypassRLS()
  async adminListAllAcrossTenants() {
    // Reserved for admin / system flows
    return this.findAll();
  }
}
```

Контекст RLS встановлюється за допомогою `rlsContext.runAsync(...)` (з `@kysera/rls`) навколо запиту — підключіть його у своєму middleware автентифікації, щоб кожен запит виконувався в контексті відповідного тенанта:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

Після цього кожен звичайний запит через `OrdersRepository` обмежується тенантом в активному контексті RLS. `@BypassRLS` — це явний обхідний шлях для міжтенантних операцій; кожне його використання слід аудитувати.

> Застосування RLS вимагає, щоб на з'єднанні був активний плагін Kysera `rlsPlugin` (додайте його до `kysera.plugins`). Декоратори `@Policy`/`@Filter`/`@Allow`/`@Deny` оголошують правила, а плагін забезпечує їхнє виконання.

## Ключі кешу в межах тенанта {#tenant-scoped-cache-keys}

Функції зворотного виклику `keyGenerator`/`tags` у `@Cacheable` отримують **аргументи методу** (`(...args)`), а не зовнішній контекст. Тому `tenantId`, яким починається ключ, має бути доступним через аргументи — найпростіший контракт полягає в тому, щоб передавати його явно:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/netron';
import {
  Cacheable,
  CacheInvalidate,
  CACHE_SERVICE_TOKEN,
  type ICacheService,
} from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    // @Cacheable and @CacheInvalidate read the cache off `this.cacheService`
    @Inject(CACHE_SERVICE_TOKEN) private readonly cacheService: ICacheService,
  ) {}

  @Public()
  @Cacheable({
    cacheName:    'users',
    keyGenerator: (tenantId: string, id: string) => `${tenantId}:u:${id}`,
    ttl:          60,
    tags:         (tenantId: string, id: string) => [`tenant:${tenantId}:user:${id}`],
  })
  async findById(tenantId: string, id: string) {
    return this.repo.find(id);            // RLS applies inside the repo
  }

  @CacheInvalidate({
    cacheName: 'users',
    tags:      (tenantId: string, input: { id: string }) => [`tenant:${tenantId}:user:${input.id}`],
  })
  async update(tenantId: string, input: { id: string; patch: Partial<User> }) {
    return this.repo.update(input.id, input.patch);
  }
}
```

Ключі кешу мають префікс `tenantId`; кешоване значення тенанта A **не може** бути повернуте тенанту B. (Якщо ви волієте отримувати тенанта з контексту запиту, а не з параметра, зчитайте його з `ContextManager` у Nexus всередині тіла методу та сформуйте ключ за допомогою `keyPrefix` + обробника кешу на виклик замість `keyGenerator`.)

## Обмеження частоти запитів за тарифами тенантів {#tenant-tier-rate-limits}

```typescript
TitanRateLimitModule.forRoot({
  storageType: 'redis',
  strategy:    'sliding-window',
  defaultTier: { name: 'free', limit: 100, windowMs: 60_000 },
  tiers: {                                          // each tier needs a `name`
    free:       { name: 'free',       limit: 100,     windowMs: 60_000 },
    pro:        { name: 'pro',        limit: 1_000,   windowMs: 60_000 },
    enterprise: { name: 'enterprise', limit: 100_000, windowMs: 60_000 },
  },
})
```

У вашому сервісі. `@RateLimit` приймає лише об'єкт параметрів; `keyGenerator` отримує аргументи методу (а не контекст), а `tier` є рядком із назвою тарифу. Передайте тенанта (та його визначений тариф) як аргументи:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` спершу перевіряє `this.__rateLimitService__` і за його відсутності звертається до глобального `RateLimitService`, опублікованого модулем `TitanRateLimitModule` (впровадження `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__` робить залежність явною та є обов'язковим під час роботи поза межами `TitanRateLimitModule`).

## Нотатки щодо міжмодульного зв'язування {#cross-module-wiring-notes}

| Аспект | Деталі зв'язування |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Поширення контексту | Два окремі контексти: `ContextManager` у Nexus (встановлюється в middleware) живить `ResolutionStrategy` + DI для кожного тенанта; контекст автентифікації `@kysera/rls` (встановлюється через `rlsContext.runAsync`) живить правила RLS `@Filter`/`@Allow`. Ключі кешу та обмеження частоти запитів беруться з аргументів методу |
| Обхід RLS | `@BypassRLS` є структурним — кожен випадок використання потребує письмового обґрунтування; поєднуйте його з журналом аудиту |
| Префікс ключа кешу | Завжди включайте тенанта до `keyGenerator` (з аргументу методу) — ніколи не будуйте ключ лише на сирому ідентифікаторі |
| Окрема БД для кожного тенанта (просунутий рівень) | Для фізичної ізоляції зареєструйте кілька іменованих з'єднань (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`), а контекстний провайдер обере потрібне |
| Ключ обмеження частоти запитів | Ключ у межах тенанта запобігає тому, щоб один тенант вичерпав квоту іншого |
| Твердження (claims) JWT | `tenantId` і `tier` мають бути підписаними твердженнями в JWT — клієнт не може передавати їх довільно |
| Чистота стратегії | `applies`/`select` у `ResolutionStrategy` (і `provide` у провайдера) мають бути чистими функціями контексту — побічні ефекти роблять їх нетестованими та залежними від порядку виконання |

## Контрольний список для продакшену {#production-checklist}

- [ ] **JWT містить `tenantId` і `tier` як підписані твердження** (не передаються через заголовки)
- [ ] **Кожен репозиторій має `@Filter` для області видимості тенанта** АБО обґрунтований `@BypassRLS`
- [ ] **Кожен ключ кешу містить префікс тенанта** — без винятків
- [ ] **Ключі обмеження частоти запитів містять префікс тенанта** — так само
- [ ] **`STORAGE` (або інші залежні від тенанта провайдери) розв'язуються на кожен запит** (область видимості на запит) — `Singleton` закешує екземпляр першого тенанта для всіх
- [ ] **Міжтенантні запити (адміністративні сценарії) проходять аудит** — кожен виклик `@BypassRLS` журналюється
- [ ] **Ключі контексту `TENANT_ID` і `USER_TIER` визначені в одному місці** та імпортуються всюди — помилки в написанні ключів непомітно порушують ізоляцію
- [ ] **Інтеграційні тести перевіряють спроби міжтенантного доступу** — переконайтеся, що спроби витоку повертають порожні результати, а не доступ до даних

## Антипатерни, специфічні для мультитенантності {#anti-patterns-specific-to-multi-tenant}

- **Кешування без префікса тенанта.** Кешоване значення тенанта A повертається тенанту B. Легко пропустити під час код-рев'ю; відстежуйте правилом лінтера, яке вимагає `keyGenerator` у `@Cacheable`.
- **Контекстні провайдери зі скоупом `Singleton`.** Екземпляр першого тенанта кешується назавжди. Завжди використовуйте `Scope.Request`.
- **Окремі підключення до БД для кожного тенанта без обмежень пулу.** Под зі 100 тенантами × максимум пулу 20 = 2 000 з'єднань; Postgres відхиляє підключення після кількох сотень.
- **`@BypassRLS` без журналу аудиту.** Використовуйте декоратор аудиту на рівні методу, який журналює кожен виклик обходу.
- **`tenantId` із заголовка.** Легко підробити. Завжди отримуйте його з підписаних тверджень JWT.

## Див. також {#see-also}

- [Стек API-сервісу](./api-service.md) — основа, яку розширює цей рецепт
- [DI / Контекстне впровадження](../di/contextual-injection.md) — базовий патерн
- [RLS у `titan-database`](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` для ключів кожного тенанта
- [`titan-ratelimit`](../modules/ratelimit.mdx) — тарифні плани
