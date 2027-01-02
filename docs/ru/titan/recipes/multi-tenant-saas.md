---
sidebar_position: 6
id: "ru/titan/recipes/multi-tenant-saas"
slug: "/ru/docs/titan/recipes/multi-tenant-saas"
title: "Мультитенантный SaaS"
description: "Изолированная по тенантам база данных (RLS), контекстное внедрение зависимостей для каждого тенанта и ограничения частоты запросов на уровне тенанта."
locale: "ru"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# Мультитенантный SaaS {#multi-tenant-saas}

Бэкенд SaaS-приложения, в котором один процесс обслуживает множество тенантов и **не должен** допускать утечки данных между ними. Три базовых примитива делают такое решение надёжным и удобным в разработке:

1. **Безопасность на уровне строк (RLS) в базе данных.** Каждый запрос автоматически ограничивается текущим тенантом.
2. **Контекстное внедрение зависимостей в DI-контейнере.** Один и тот же токен сервиса может разрешаться в разные провайдеры для каждого тенанта без ведома вашего кода.
3. **Ограничения частоты запросов на уровне тенанта.** Тарифы free / pro / enterprise применяются к каждому тенанту отдельно, а не ко всему процессу целиком.

Этот рецепт расширяет [стек API-сервиса](./api-service.md) — сначала ознакомьтесь с ним; здесь рассмотрены паттерны изоляции тенантов, добавляемые поверх базовой архитектуры.

## Общая схема {#shape}

- **Идентификация → тенант.** JWT содержит `tenantId`; middleware аутентификации записывает его в контекст запроса.
- **RLS в каждом запросе.** Декораторы `@Policy`, `@Filter`, `@Allow` и `@Deny` на репозиториях ограничивают результаты по `tenantId`.
- **Разрешение зависимостей для каждого тенанта.** Токен `STORAGE` разрешается в S3 для корпоративных тенантов (enterprise) и в локальный диск для бесплатного тарифа — один и тот же код, разные бэкенды.
- **Тарифные ограничения.** Ограничение частоты запросов каждого тенанта соответствует его тарифному плану.
- **Ключи кеша для каждого тенанта.** Ключи кеша включают префикс тенанта, поэтому чтение никогда не пересекается между тенантами.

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

Пользовательский шаг middleware аутентификации, который после проверки JWT записывает `tenantId` в контекст запроса:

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

Подключите его как middleware Netron (или в вашем транспортном адаптере), чтобы он выполнялся перед каждым методом `@Service`.

## DI для каждого тенанта — контекстные провайдеры {#per-tenant-di--contextual-providers}

Идея: один токен `STORAGE` разрешается в S3 для корпоративных тенантов и в локальный диск для бесплатного тарифа — один и тот же код сервиса, разные бэкенды и никаких условных операторов `if`, просачивающихся в бизнес-логику.

Зарегистрируйте `STORAGE` в Nexus как **фабричный провайдер с областью видимости `Scope.Request`**, который считывает `USER_TIER` из активного ограниченного контекста (`Scope.Singleton` закешировал бы бэкенд первого тенанта для всех остальных):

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

> **`createContextAwareProvider` против провайдеров Nexus `Container`:**
> `createContextAwareProvider` (из `@omnitron-dev/titan/nexus`) создаёт объект `ContextAwareProvider` (`{ provide(context), canProvide?(context) }`) для `ContextManager.selectProvider(...)` и классов `ResolutionStrategy` (`TenantStrategy` и др.), а не передаётся напрямую как определение провайдера `Container`. При использовании `createContextAwareProvider` с `ContextManager.createResolutionContext()` считывайте `USER_TIER` через `getContextManager().getCurrentContext().get(USER_TIER)` (а не по нетипизированному ключу `'tenant'`) из активного контекста. Полное описание модели контекстных провайдеров, декоратора `@InjectContext` и написания собственной `ResolutionStrategy` см. в разделе [DI / Контекстное внедрение](../di/contextual-injection.md).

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

Контекст RLS устанавливается вокруг запроса с помощью `rlsContext.runAsync(...)` (из `@kysera/rls`) — подключите его из вашего middleware аутентификации, чтобы каждый запрос выполнялся внутри контекста своего тенанта:

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

После этого каждый обычный запрос через `OrdersRepository` ограничивается тенантом из активного контекста RLS. Декоратор `@BypassRLS` является явным механизмом обхода для межтенантных операций — каждое его использование должно проходить аудит.

> Для принудительного применения RLS на подключении должен быть активен плагин Kysera `rlsPlugin` (добавьте его в `kysera.plugins`). Декораторы `@Policy`/`@Filter`/`@Allow`/`@Deny` объявляют правила, а плагин обеспечивает их соблюдение.

## Ключи кеша на уровне тенанта {#tenant-scoped-cache-keys}

Обратные вызовы `keyGenerator`/`tags` декоратора `@Cacheable` получают **аргументы метода** (`(...args)`), а не внешний контекст. Поэтому `tenantId`, которым предваряется ключ, должен быть доступен из аргументов — самый простой контракт заключается в том, чтобы передавать его явно:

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

Ключи кеша начинаются с префикса `tenantId`; попадание в кеш для тенанта A **не может** быть возвращено тенанту B. (Если вы предпочитаете получать тенанта из контекста запроса, а не из параметра, считайте его из `ContextManager` в nexus внутри тела метода и сформируйте ключ с помощью `keyPrefix` и обработчика кеша для каждого вызова вместо `keyGenerator`.)

## Ограничения частоты запросов по тарифам тенанта {#tenant-tier-rate-limits}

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

В вашем сервисе. `@RateLimit` принимает только объект параметров; `keyGenerator` получает аргументы метода (а не контекст), а `tier` — это строковое имя тарифа. Передайте тенант (и определённый для него тариф) в качестве аргументов:

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` сначала проверяет `this.__rateLimitService__`, а при отсутствии обращается к общему `RateLimitService`, опубликованному модулем `TitanRateLimitModule` (внедрение `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__` делает зависимость явной и обязательно при запуске вне `TitanRateLimitModule`).

## Замечания по связыванию между модулями {#cross-module-wiring-notes}

| Аспект | Детали связывания |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Передача контекста | Два разных контекста: `ContextManager` из nexus (устанавливается в middleware) питает `ResolutionStrategy` и DI для каждого тенанта; контекст аутентификации `@kysera/rls` (устанавливается через `rlsContext.runAsync`) питает правила RLS `@Filter`/`@Allow`. Ключи кеша и ограничения частоты запросов берутся из аргументов метода |
| Обход RLS | `@BypassRLS` является структурным исключением — каждому сценарию использования требуется письменное обоснование; сочетайте его с журналом аудита |
| Префикс ключа кеша | Всегда включайте тенанта в `keyGenerator` (из аргумента метода) — никогда не стройте ключ только по необработанному идентификатору |
| База данных для каждого тенанта (продвинутый сценарий) | Для физической изоляции зарегистрируйте несколько именованных подключений (`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`), а контекстный провайдер выберет нужное |
| Ключ ограничения частоты запросов | Ключ в области видимости тенанта не позволяет одному тенанту исчерпать лимит другого |
| Утверждения JWT | `tenantId` и `tier` должны быть подписанными утверждениями (claims) в JWT — клиент не может передавать их самостоятельно |
| Чистота стратегии | Методы `applies`/`select` у `ResolutionStrategy` (и `provide` у провайдера) должны быть чистыми функциями от контекста — побочные эффекты делают их нетестируемыми и зависимыми от порядка |

## Чек-лист для продакшена {#production-checklist}

- [ ] **JWT содержит `tenantId` и `tier` как подписанные утверждения** (а не значения из заголовков)
- [ ] **Каждый репозиторий имеет `@Filter` для области видимости тенанта** ИЛИ обоснованный `@BypassRLS`
- [ ] **Каждый ключ кеша включает префикс тенанта** — без исключений
- [ ] **Ключи ограничения частоты запросов включают префикс тенанта** — аналогично
- [ ] **`STORAGE` (и другие зависящие от тенанта провайдеры) разрешаются на каждый запрос** (область видимости per-request) — `Singleton` закешировал бы экземпляр первого тенанта для всех
- [ ] **Межтенантные запросы (административные сценарии) проходят аудит** — каждый вызов `@BypassRLS` логируется
- [ ] **Ключи контекста `TENANT_ID` и `USER_TIER` определены в одном месте** и импортируются повсюду — опечатки в ключах незаметно нарушают изоляцию
- [ ] **Интеграционные тесты покрывают попытки межтенантного доступа** — проверяйте, что попытки утечки возвращают пустые результаты, а не доступ к данным

## Антипаттерны, специфичные для мультитенантности {#anti-patterns-specific-to-multi-tenant}

- **Кеширование без префикса тенанта.** Попадание в кеш для тенанта A возвращается тенанту B. Легко пропустить на код-ревью; выявляйте с помощью правила линтера, требующего `keyGenerator` в `@Cacheable`.
- **Контекстные провайдеры со статусом `Singleton`.** Экземпляр первого тенанта кешируется навсегда. Всегда используйте `Scope.Request`.
- **Подключения к БД для каждого тенанта без лимитов пула.** Один под со 100 тенантами × максимум 20 в пуле = 2 000 подключений; Postgres отклонит их уже после нескольких сотен.
- **`@BypassRLS` без журнала аудита.** Используйте декоратор аудита уровня метода, который логирует каждый вызов обхода.
- **`tenantId` из заголовка.** Легко подделать. Всегда извлекайте его из подписанных утверждений JWT.

## Смотрите также {#see-also}

- [Стек API-сервиса](./api-service.md) — основа, которую расширяет этот рецепт
- [DI / Контекстное внедрение](../di/contextual-injection.md) — базовый паттерн
- [RLS в `titan-database`](../modules/database.mdx#row-level-security) — `@Policy`, `@Filter`, `@Allow`, `@Deny`, `@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — `keyGenerator` для ключей на уровне тенанта
- [`titan-ratelimit`](../modules/ratelimit.mdx) — тарифные планы
