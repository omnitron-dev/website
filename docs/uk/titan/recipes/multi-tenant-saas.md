---
sidebar_position: 6
id: "uk/titan/recipes/multi-tenant-saas"
slug: "/uk/docs/titan/recipes/multi-tenant-saas"
title: "Мультитенантний SaaS"
description: "База даних з ізоляцією тенантів (RLS), контекстне впровадження для кожного тенанта, обмеження частоти запитів на рівні тенанта."
locale: "uk"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# Мультитенантний SaaS {#multi-tenant-saas}

Бекенд для SaaS, де один процес обслуговує багато тенантів і **не повинен** допускати витоку даних між ними. Три базові примітиви роблять це безпечним і зручним:

1. **Безпека на рівні рядків (RLS) у базі даних.** Кожен запит автоматично обмежується поточним тенантом.
2. **Контекстне впровадження в DI-контейнері.** Той самий токен сервісу може розв'язуватися в різні провайдери для різних тенантів, і ваш код про це навіть не знатиме.
3. **Обмеження частоти запитів на рівні тенанта.** Тарифні плани free / pro / enterprise діють для кожного тенанта, а не для всього процесу.

Цей рецепт розширює [стек API-сервісу](./api-service.md) — спершу прочитайте його; тут розглянуто саме патерни ізоляції тенантів, накладені поверх нього.

## Загальна структура {#shape}

- **Ідентифікація → тенант.** JWT містить `tenantId`; middleware автентифікації встановлює його в контексті запиту.
- **RLS у кожному запиті.** `@Policy`, `@Filter`, `@Allow`, `@Deny` у репозиторіях обмежують результати за `tenantId`.
- **Розв'язання залежностей для кожного тенанта.** Токен `STORAGE` розв'язується в S3 для корпоративних тенантів і в локальний диск для безкоштовного тарифу — той самий код, різний бекенд.
- **Тарифні обмеження.** Ліміт частоти запитів кожного тенанта відповідає його тарифному плану.
- **Ключі кешу для кожного тенанта.** Ключі кешу містять префікс тенанта, тому зчитування ніколи не перетинаються між тенантами.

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
import { ContextManager, createContextKey }
  from '@omnitron-dev/titan/nexus';
import { JWTService, JWT_SERVICE_TOKEN } from '@omnitron-dev/titan-auth';

export const TENANT_ID = createContextKey<string>('tenant.id');
export const USER_TIER = createContextKey<string>('user.tier');

@Injectable()
class TenantContextMiddleware {
  constructor(
    @Inject(JWT_SERVICE_TOKEN) private readonly jwt:     JWTService,
    private readonly context:                            ContextManager,
  ) {}

  async handle(request: { headers: Record<string, string> }, next: () => Promise<unknown>) {
    const token = request.headers['authorization']?.replace(/^Bearer /, '');
    if (token) {
      // IJWTPayload uses snake_case `tenant_id`; `tier` is a custom claim.
      const claims = await this.jwt.verify(token);
      // `set` lives on the ContextProvider, not on the manager: the manager
      // selects and scopes providers, the provider holds the values.
      const ctx = this.context.getCurrentContext();
      ctx.set(TENANT_ID, claims.tenant_id as string);
      ctx.set(USER_TIER, claims.tier as string);
    }
    return next();
  }
}
```

Підключіть це як middleware Netron (або у вашому транспортному адаптері), щоб воно виконувалося перед кожним методом `@Service`.

## DI для кожного тенанта — контекстні провайдери {#per-tenant-di--contextual-providers}

Мета: один токен `STORAGE` розв'язується в S3 для корпоративних тенантів і в локальний диск для безкоштовного тарифу — той самий код сервісу, різний бекенд, без жодних умов `if`, що просочуються в бізнес-логіку.

`createContextAwareProvider` — це ідентифікаційний хелпер над інтерфейсом `ContextAwareProvider`: один об'єкт із методом `provide(context)` та необов'язковою перевіркою `canProvide(context)` (`createContextAwareProvider` у `packages/titan/src/nexus/context.ts`). Тут **немає** масиву `strategies` і **немає** ключа `factory`; розгалуження міститься всередині `provide`, а тенант зчитується з `metadata` контексту розв'язання:

```typescript
import { createContextAwareProvider, createToken }
  from '@omnitron-dev/titan/nexus';

const STORAGE = createToken<IStorage>('Storage');

const storageProvider = createContextAwareProvider<IStorage>({
  // `context` is the active ResolutionContext; read tenant from its metadata.
  provide(context) {
    const tenant = context.metadata?.['tenant'] as { id: string; tier: string } | undefined;
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalDiskStorage();
  },
});
```

Тенант потрапляє в `context.metadata`, оскільки `ContextManager.createResolutionContext` переносить активний `ContextProvider` у `metadata` (тому `TENANT_ID`, який встановило ваше middleware, а також вбудований `ContextKeys.Tenant`, там доступні). Вбудовані класи `ResolutionStrategy` (`TenantStrategy` тощо) — це **окремий** механізм: `ContextManager.selectProvider()` використовує їх для вибору серед *кількох* зареєстрованих провайдерів; їх не передають у `createContextAwareProvider`.

Розв'язуйте `storageProvider` у **`Scope.Request`**, щоб функція зворотного виклику `provide` виконувалася повторно для кожного запиту (`Singleton` закешував би бекенд першого тенанта для всіх інших). Дивіться [DI / Контекстне впровадження](../di/contextual-injection.md), щоб дізнатися більше про повну модель контекстних провайдерів, `@InjectContext` і написання власної `ResolutionStrategy`.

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

Після цього кожен звичайний запит через `OrdersRepository` обмежується тенантом з активного контексту RLS. `@BypassRLS` — це явний обхідний шлях для міжтенантних операцій; кожне його використання має проходити аудит.

> Забезпечення RLS вимагає, щоб плагін Kysera `rlsPlugin` був активним на з'єднанні (додайте його до `kysera.plugins`). Декоратори `@Policy`/`@Filter`/`@Allow`/`@Deny` оголошують правила, а плагін забезпечує їх виконання.

## Ключі кешу на рівні тенанта {#tenant-scoped-cache-keys}

Функції зворотного виклику `keyGenerator`/`tags` у `@Cacheable` отримують **аргументи методу** (`(...args)`), а не зовнішній контекст. Тож `tenantId`, яким доповнюється префікс ключа, має бути доступним із аргументів — найпростіший контракт полягає в тому, щоб передавати його явно:

```typescript
import { Cacheable, CacheInvalidate } from '@omnitron-dev/titan-cache';

@Service('users@1.0.0')
class UsersService {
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

Ключі кешу мають префікс `tenantId`; влучання в кеш для тенанта A **не може** бути повернуте тенанту B. (Якщо ви надаєте перевагу отриманню тенанта з контексту запиту замість параметра, зчитайте його з nexus `ContextManager` усередині тіла методу та сформуйте ключ за допомогою `keyPrefix` + обробника кешу на виклик замість `keyGenerator`.)

## Обмеження частоти запитів за тарифами тенанта {#tenant-tier-rate-limits}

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

У вашому сервісі. `@RateLimit` приймає лише об'єкт параметрів; `keyGenerator` отримує аргументи методу (а не контекст), а `tier` є рядком назви тарифного плану. Передавайте тенанта (та визначений для нього тариф) як аргументи:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Декоратор також вимагає, щоб обмежувач частоти був впроваджений як `__rateLimitService__` (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — дивіться стек API-сервісу — інакше він мовчки дозволятиме кожен запит.

## Примітки щодо зв'язування між модулями {#cross-module-wiring-notes}

| Аспект | Деталі зв'язування |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Поширення контексту | Два окремі контексти: nexus `ContextManager` (встановлюється в middleware) живить `ResolutionStrategy` + DI для кожного тенанта; контекст автентифікації `@kysera/rls` (встановлюється через `rlsContext.runAsync`) живить правила RLS `@Filter`/`@Allow`. Ключі кешу/обмеження частоти надходять з аргументів методу |
| Обхід RLS | `@BypassRLS` має структурний характер — кожен випадок використання потребує письмового обґрунтування; поєднуйте його з журналом аудиту |
| Префікс ключа кешу | Завжди включайте тенанта в `keyGenerator` (з аргументу методу) — ніколи не будуйте ключ лише на сирому id |
| Окрема база даних для тенанта (просунутий варіант) | Для фізичної ізоляції зареєструйте кілька іменованих з'єднань (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`) + контекстний провайдер вибиратиме потрібне |
| Ключ обмеження частоти запитів | Ключ із прив'язкою до тенанта запобігає тому, щоб один тенант вичерпав квоту іншого |
| Твердження JWT | `tenantId` і `tier` мають бути підписаними твердженнями в JWT — клієнт не може передавати їх довільно |
| Чистота стратегії | `applies`/`select` у `ResolutionStrategy` (і `provide` у провайдера) мають бути чистими функціями від контексту — побічні ефекти роблять їх нетестованими та залежними від порядку виконання |

## Контрольний список для продакшену {#production-checklist}

- [ ] **JWT містить `tenantId` і `tier` як підписані твердження** (не передаються через заголовки)
- [ ] **Кожен репозиторій має `@Filter` для області дії тенанта** АБО обґрунтований `@BypassRLS`
- [ ] **Кожен ключ кешу містить префікс тенанта** — без винятків
- [ ] **Ключі обмеження частоти запитів містять префікс тенанта** — так само
- [ ] **`STORAGE` (або інші провайдери, залежні від тенанта) розв'язуються для кожного запиту** (per-request scope) — `Singleton` закешував би екземпляр першого тенанта для всіх
- [ ] **Міжтенантні запити (адміністративні потоки) проходять аудит** — кожен виклик `@BypassRLS` журналюється
- [ ] **Ключі контексту `TENANT_ID` і `USER_TIER` визначені в одному місці** та імпортуються всюди — одруківки в ключах непомітно порушують ізоляцію
- [ ] **Інтеграційні тести покривають спроби міжтенантного доступу** — перевіряйте, що спроби витоку отримують порожні результати, а не доступ

## Антипатерни, специфічні для мультитенантності {#anti-patterns-specific-to-multi-tenant}

- **Кешування без префікса тенанта.** Влучання в кеш для тенанта A повертається тенанту B. Це легко пропустити під час рев'ю коду; перехоплюйте за допомогою правила лінтера, яке вимагає `keyGenerator` у `@Cacheable`.
- **Контекстні провайдери зі scope `Singleton`.** Екземпляр першого тенанта кешується назавжди. Завжди використовуйте `Scope.Request`.
- **Окремі підключення до бази даних для кожного тенанта без обмежень пулу.** Под зі 100 тенантами × максимум пулу 20 = 2_000 з'єднань; Postgres почне відхиляти підключення вже після кількох сотень.
- **`@BypassRLS` без журналу аудиту.** Використовуйте декоратор аудиту на рівні методу, який логує кожен виклик обходу.
- **`tenantId` із заголовка.** Легко підробити. Завжди отримуйте його з підписаних тверджень JWT.

## Дивіться також {#see-also}

- [Стек API-сервісу](./api-service.md) — основа, яку розширює цей рецепт
- [DI / Контекстне впровадження](../di/contextual-injection.md) — базовий патерн
- [RLS у `titan-database`](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` для ключів на рівні тенанта
- [`titan-ratelimit`](../modules/ratelimit.mdx) — тарифні плани
