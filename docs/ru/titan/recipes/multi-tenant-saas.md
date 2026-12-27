---
sidebar_position: 6
id: "ru/titan/recipes/multi-tenant-saas"
slug: "/ru/docs/titan/recipes/multi-tenant-saas"
title: "Мультитенантный SaaS"
description: "Изоляция базы данных по тенантам (RLS), контекстное внедрение зависимостей для каждого тенанта и ограничения частоты запросов в рамках тенанта."
locale: "ru"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# Мультитенантный SaaS {#multi-tenant-saas}

Бэкенд SaaS, в котором один процесс обслуживает множество тенантов и **не должен** допускать утечки данных между ними. Три опорных примитива делают такую архитектуру безопасной и удобной:

1. **Защита на уровне строк (RLS) в базе данных.** Каждый запрос автоматически ограничивается текущим тенантом.
2. **Контекстное внедрение в DI-контейнере.** Один и тот же токен сервиса может разрешаться в разные провайдеры для разных тенантов незаметно для вашего кода.
3. **Ограничения частоты запросов в рамках тенанта.** Тарифы free / pro / enterprise применяются к каждому тенанту, а не ко всему процессу.

Этот рецепт расширяет [стек API-сервиса](./api-service.md) — сначала изучите его; отличия здесь заключаются в паттернах изоляции тенантов, добавленных поверх базового стека.

## Структура {#shape}

- **Идентификация → тенант.** JWT содержит `tenantId`; middleware аутентификации записывает его в контекст запроса.
- **RLS в каждом запросе.** Декораторы `@Policy`, `@Filter`, `@Allow`, `@Deny` на репозиториях ограничивают результаты по `tenantId`.
- **Разрешение зависимостей по тенанту.** Токен `STORAGE` разрешается в S3 для корпоративных тенантов и в локальный диск для бесплатного тарифа — один и тот же код, разные бэкенды.
- **Тарифные ограничения.** Ограничение частоты запросов для каждого тенанта соответствует его тарифному плану.
- **Ключи кэша с привязкой к тенанту.** Ключи кэша включают префикс тенанта, поэтому операции чтения никогда не пересекаются между тенантами.

## Архитектура {#architecture}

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

## Установка контекста тенанта {#setting-the-tenant-context}

Пользовательский шаг middleware аутентификации, который после проверки JWT добавляет `tenantId` в контекст запроса:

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

Подключите его как middleware Netron (или в вашем транспортном адаптере), чтобы он выполнялся перед каждым методом `@Service`.

## DI с учётом тенанта — контекстные провайдеры {#per-tenant-di--contextual-providers}

Идея в следующем: единый токен `STORAGE` разрешается в S3 для корпоративных тенантов и в локальный диск для бесплатного тарифа — один и тот же код сервиса, разные бэкенды, без утечки операторов `if` в бизнес-логику.

`createContextAwareProvider` — это вспомогательная функция-идентификатор над интерфейсом `ContextAwareProvider`, представляющим собой единый объект с методом `provide(context)` и необязательным защитным методом `canProvide(context)` (`createContextAwareProvider` в `packages/titan/src/nexus/context.ts`). Здесь **нет** массива `strategies` и **нет** ключа `factory`; ветвление находится внутри `provide`, а тенант считывается из `metadata` контекста разрешения:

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

Тенант попадает в `context.metadata`, поскольку `ContextManager.createResolutionContext` объединяет активный `ContextProvider` в `metadata` (поэтому там видны установленный вашим middleware ключ `TENANT_ID`, а также встроенный `ContextKeys.Tenant`). Встроенные классы `ResolutionStrategy` (`TenantStrategy` и др.) представляют собой **отдельный** механизм — `ContextManager.selectProvider()` использует их для выбора среди *нескольких* зарегистрированных провайдеров; они не передаются в `createContextAwareProvider`.

Разрешайте `storageProvider` в области видимости **`Scope.Request`**, чтобы колбэк `provide` выполнялся заново для каждого запроса (`Singleton` закэшировал бы бэкенд первого тенанта для всех остальных). Подробное описание модели контекстных провайдеров, декоратора `@InjectContext` и написания собственной `ResolutionStrategy` смотрите в разделе [DI / Контекстное внедрение](../di/contextual-injection.md).

## RLS в каждом репозитории {#rls-on-every-repository}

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

Контекст RLS задаётся вокруг запроса с помощью `rlsContext.runAsync(...)` (из `@kysera/rls`) — подключите его из вашего middleware аутентификации, чтобы каждый запрос выполнялся внутри контекста своего тенанта:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

После этого каждый обычный запрос через `OrdersRepository` ограничивается тенантом из активного контекста RLS. Декоратор `@BypassRLS` — это явный способ обхода ограничения для межтенантных операций; каждое его использование должно проходить аудит.

> Для принудительного применения RLS требуется, чтобы на подключении был активен плагин Kysera `rlsPlugin` (добавьте его в `kysera.plugins`). Декораторы `@Policy`/`@Filter`/`@Allow`/`@Deny` объявляют правила, а плагин обеспечивает их соблюдение.

## Ключи кэша в рамках тенанта {#tenant-scoped-cache-keys}

Колбэки `keyGenerator`/`tags` декоратора `@Cacheable` получают **аргументы метода** (`(...args)`), а не внешний контекст. Поэтому идентификатор `tenantId`, используемый как префикс ключа, должен быть доступен из аргументов — простейший контракт заключается в его явной передаче:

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

Ключи кэша снабжаются префиксом `tenantId`; запись из кэша для тенанта A **не может** быть возвращена тенанту B. (Если вы предпочитаете получать тенанта из контекста запроса вместо параметра, считайте его из `ContextManager` в nexus внутри тела метода и сформируйте ключ с помощью `keyPrefix` + дескриптора кэша на вызов вместо `keyGenerator`.)

## Ограничения частоты запросов по тарифу тенанта {#tenant-tier-rate-limits}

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

В вашем сервисе. Декоратор `@RateLimit` принимает только объект параметров; `keyGenerator` получает аргументы метода (а не контекст), а `tier` — это строка с названием тарифа. Передайте тенанта (и определённый для него тариф) в качестве аргументов:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> Декоратору также требуется внедрённый ограничитель в виде `__rateLimitService__` (`@Inject(RATE_LIMIT_SERVICE_TOKEN)`) — см. описание стека API-сервиса — иначе он будет незаметно пропускать каждый запрос.

## Примечания по межмодульной связке {#cross-module-wiring-notes}

| Аспект | Детали связывания |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Распространение контекста | Два разных контекста: `ContextManager` в nexus (устанавливается в middleware) питает `ResolutionStrategy` и DI с учётом тенанта; контекст аутентификации `@kysera/rls` (устанавливается через `rlsContext.runAsync`) питает правила RLS `@Filter`/`@Allow`. Ключи кэша и ограничений частоты запросов берутся из аргументов метода |
| Обход RLS | Декоратор `@BypassRLS` является структурным — каждый случай использования требует письменного обоснования; обязательно сочетайте его с журналом аудита |
| Префикс ключа кэша | Всегда включайте тенанта в `keyGenerator` (из аргумента метода) — никогда не стройте ключ только по необработанному идентификатору |
| Отдельная БД на тенанта (продвинутый уровень) | Для физической изоляции зарегистрируйте несколько именованных подключений (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`), а контекстный провайдер выберет нужное |
| Ключ ограничения частоты | Ключ в рамках тенанта не позволяет одному тенанту исчерпать квоту другого |
| Поля (claims) JWT | `tenantId` и `tier` должны быть подписанными полями (claims) в JWT — клиент не может передавать их напрямую |
| Чистота стратегий | Методы `applies`/`select` у `ResolutionStrategy` (и метод `provide` у провайдера) должны быть чистыми функциями от контекста — побочные эффекты делают их нетестируемыми и зависимыми от порядка вызова |

## Чек-лист для продакшена {#production-checklist}

- [ ] **JWT содержит `tenantId` и `tier` как подписанные поля (claims)** (а не значения из заголовков)
- [ ] **Каждый репозиторий имеет `@Filter` для области видимости тенанта** ИЛИ использование `@BypassRLS` обосновано
- [ ] **Каждый ключ кэша включает префикс тенанта** — без исключений
- [ ] **Ключи ограничения частоты запросов включают префикс тенанта** — аналогично
- [ ] **`STORAGE` (и другие зависящие от тенанта провайдеры) разрешаются на каждый запрос** (область видимости per-request) — `Singleton` закэшировал бы экземпляр первого тенанта для всех остальных
- [ ] **Межтенантные запросы (административные сценарии) проходят аудит** — каждый вызов `@BypassRLS` журналируется
- [ ] **Ключи контекста `TENANT_ID` и `USER_TIER` определены в одном месте** и импортируются повсеместно — опечатки в ключах незаметно нарушают изоляцию
- [ ] **Интеграционные тесты проверяют попытки межтенантного доступа** — убедитесь, что попытки утечки возвращают пустые результаты, а не данные

## Антипаттерны мультитенантной архитектуры {#anti-patterns-specific-to-multi-tenant}

- **Кэширование без префикса тенанта.** Результат из кэша для тенанта A возвращается тенанту B. Это легко упустить на код-ревью; перехватывайте такие случаи правилом линтера, требующим наличия `keyGenerator` в `@Cacheable`.
- **Контекстные провайдеры со скоупом `Singleton`.** Экземпляр первого тенанта кэшируется навсегда. Всегда используйте `Scope.Request`.
- **Отдельные подключения к БД на тенанта без лимитов пула.** Под с 100 тенантами × максимум пула 20 = 2_000 подключений; Postgres начнёт отклонять их уже после нескольких сотен.
- **`@BypassRLS` без журнала аудита.** Используйте декоратор аудита на уровне метода, который регистрирует каждый вызов обхода RLS.
- **Получение `tenantId` из заголовка.** Заголовок легко подделать. Всегда извлекайте идентификатор из подписанных полей JWT.

## Смотрите также {#see-also}

- [Стек API-сервиса](./api-service.md) — основа, которую расширяет этот рецепт
- [DI / Контекстное внедрение](../di/contextual-injection.md) — базовый паттерн
- [RLS в `titan-database`](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` для ключей с привязкой к тенанту
- [`titan-ratelimit`](../modules/ratelimit.mdx) — тарифные планы
