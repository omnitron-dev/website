---
sidebar_position: 6
id: "zh/titan/recipes/multi-tenant-saas"
slug: "/zh/docs/titan/recipes/multi-tenant-saas"
title: "多租户 SaaS"
description: "租户隔离数据库（RLS）、按租户上下文注入以及租户级速率限制。"
locale: "zh"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# 多租户 SaaS {#multi-tenant-saas}

在 SaaS 后端中，单个进程需要服务于众多租户，并且**绝不能**在租户之间泄漏数据。以下三项核心原语使这一目标既安全又符合工程直觉：

1. **数据库行级安全（RLS）。** 每次查询都会自动限定到当前租户。
2. **DI 容器中的上下文注入。** 同一个服务令牌可以根据租户解析出不同的提供者，而业务代码无需感知。
3. **租户级速率限制。** 按租户（而非按进程）划分免费版 / 专业版 / 企业版配额档位。

本方案扩展自 [API 服务技术栈](./api-service.md) —— 建议先阅读该篇；本篇的差异在于在此基础上叠加了租户隔离模式。

## 架构形态 {#shape}

- **身份 → 租户。** JWT 携带 `tenantId`；认证中间件将其写入请求上下文。
- **每次查询均受 RLS 约束。** 仓储上的 `@Policy`、`@Filter`、`@Allow`、`@Deny` 根据 `tenantId` 限制查询结果。
- **按租户解析。** 同一个 `STORAGE` 令牌对企业租户解析为 S3，对免费版租户解析为本地磁盘 —— 同一份代码，不同的后端实现。
- **分层限流。** 每个租户的速率限制与其订阅方案相对应。
- **按租户划分的缓存键。** 缓存键包含租户前缀，确保读取操作绝不会跨租户命中。

## 架构 {#architecture}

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

## 设置租户上下文 {#setting-the-tenant-context}

自定义认证中间件步骤：在 JWT 验证通过后，将 `tenantId` 标记到请求上下文中：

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

将其作为 Netron 中间件（或在传输适配器中）接入，使其在每个 `@Service` 方法执行前运行。

## 按租户的依赖注入 —— 上下文提供者 {#per-tenant-di--contextual-providers}

设计意图：单一 `STORAGE` 令牌对企业租户解析为 S3，对免费版租户解析为本地磁盘 —— 服务代码完全相同，后端实现不同，且不会让 `if` 判断渗入业务逻辑。

在 Nexus 中将 `STORAGE` 注册为 **`Scope.Request` 工厂提供者**，从当前激活的作用域上下文中读取 `USER_TIER`（若使用 `Scope.Singleton`，则会把第一个租户的后端实例缓存给所有人使用）：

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

> **`createContextAwareProvider` 与 Nexus `Container` 提供者的区别：**
> `createContextAwareProvider`（来自 `@omnitron-dev/titan/nexus`）用于构造 `ContextAwareProvider` 对象（`{ provide(context), canProvide?(context) }`），供 `ContextManager.selectProvider(...)` 和 `ResolutionStrategy` 类（如 `TenantStrategy` 等）使用，而不是直接作为 `Container` 提供者定义传入。当配合 `ContextManager.createResolutionContext()` 使用 `createContextAwareProvider` 时，请通过 `getContextManager().getCurrentContext().get(USER_TIER)` 从当前上下文中读取 `USER_TIER`（而不是使用无类型的 `'tenant'` 键）。有关完整的上下文提供者模型、`@InjectContext` 以及编写自定义 `ResolutionStrategy` 的说明，请参阅 [DI / 上下文注入](../di/contextual-injection.md)。

## 为每个仓储启用 RLS {#rls-on-every-repository}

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

RLS 上下文通过 `rlsContext.runAsync(...)`（来自 `@kysera/rls`）围绕查询建立 —— 请从认证中间件中接入它，使每个请求都在其所属租户的上下文中运行：

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

此后，通过 `OrdersRepository` 发起的所有常规查询都会自动受限于当前 RLS 上下文中的租户。`@BypassRLS` 是用于跨租户操作的显式逃生通道 —— 每一次使用都应当经过审计。

> 要使 RLS 生效，必须在数据库连接上启用 Kysera 的 `rlsPlugin`（将其添加到 `kysera.plugins`）。`@Policy`/`@Filter`/`@Allow`/`@Deny` 装饰器用于声明规则，而该插件负责强制执行这些规则。

## 租户级缓存键 {#tenant-scoped-cache-keys}

`@Cacheable` 的 `keyGenerator`/`tags` 回调接收的是**方法参数**（`(...args)`），而不是环境上下文。因此，用于拼接键前缀的 `tenantId` 必须能从参数中获取到 —— 最简单的约定就是显式传递它：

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

缓存键以 `tenantId` 作为前缀；租户 A 的缓存命中**绝不可能**返回给租户 B。（如果你更倾向于从请求上下文而非参数中派生租户，可以在方法体内部从 nexus 的 `ContextManager` 中读取租户信息，然后使用 `keyPrefix` 配合按次调用的缓存句柄来构建键，而不是使用 `keyGenerator`。）

## 按租户档位的速率限制 {#tenant-tier-rate-limits}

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

在你的服务中：`@RateLimit` 仅接受一个选项对象；`keyGenerator` 接收方法参数（而非上下文），且 `tier` 是一个档位名称字符串。请将租户（及其解析后的档位）作为参数传入：

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` 会先检查 `this.__rateLimitService__`，然后再回退到 `TitanRateLimitModule` 发布的环境 `RateLimitService`（注入 `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__` 可以使该依赖显式化，并且在 `TitanRateLimitModule` 之外运行时这是必需的）。

## 跨模块接线说明 {#cross-module-wiring-notes}

| 关注点 | 接线细节 |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| 上下文传播 | 存在两个独立的上下文：nexus 的 `ContextManager`（在中间件中设置）驱动 `ResolutionStrategy` 与按租户的 DI；`@kysera/rls` 认证上下文（通过 `rlsContext.runAsync` 设置）驱动 RLS 的 `@Filter`/`@Allow` 规则。缓存键和速率限制键则来自方法参数 |
| RLS 绕过 | `@BypassRLS` 属于结构性操作 —— 每次使用都需要书面说明理由，并配合审计日志记录 |
| 缓存键前缀 | 始终将租户折叠进 `keyGenerator` 中（取自方法参数）—— 绝不要仅以原始 id 作为键 |
| 按租户分库（进阶） | 如需物理隔离，请注册多个命名连接（`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`），并配合上下文提供者选择对应的连接 |
| 速率限制键 | 租户作用域的键可防止某个租户耗尽其他租户的配额 |
| JWT 声明 | `tenantId` 和 `tier` 必须是 JWT 上的已签名声明 —— 不能由客户端自行提供 |
| 策略纯度 | `ResolutionStrategy` 的 `applies`/`select`（以及提供者的 `provide`）必须是上下文的纯函数 —— 副作用会导致它们不可测试且依赖执行顺序 |

## 生产检查清单 {#production-checklist}

- [ ] **JWT 将 `tenantId` 和 `tier` 作为已签名声明携带**（而非由请求头提供）
- [ ] **每个仓储都配置了用于租户作用域的 `@Filter`**，或者已给出使用 `@BypassRLS` 的充分理由
- [ ] **每个缓存键都包含租户前缀** —— 无一例外
- [ ] **速率限制键包含租户前缀** —— 同样无一例外
- [ ] **`STORAGE`（或其他依赖租户条件的提供者）按请求解析**（request 作用域）—— `Singleton` 会把第一个租户的实例缓存给所有用户
- [ ] **跨租户查询（管理流程）经过审计** —— 每次 `@BypassRLS` 调用均记录日志
- [ ] **`TENANT_ID` 和 `USER_TIER` 上下文键在一处统一定义**并在各处导入 —— 键名拼写错误会静默破坏隔离性
- [ ] **集成测试覆盖跨租户访问尝试** —— 断言越权泄漏尝试返回空结果，而非获得访问权限

## 多租户专属反模式 {#anti-patterns-specific-to-multi-tenant}

- **缓存时未加租户前缀。** 租户 A 的缓存命中结果被返回给租户 B。这在代码审查中很容易遗漏；可通过 lint 规则强制要求在 `@Cacheable` 上配置 `keyGenerator` 来拦截。
- **将上下文提供者设为 `Singleton`。** 第一个租户的实例会被永久缓存。务必使用 `Scope.Request`。
- **不设连接池上限的按租户数据库连接。** 单个 Pod 若服务 100 个租户 × 最大连接池 20 = 2,000 个连接；Postgres 在几百个连接后就会拒绝新连接。
- **使用 `@BypassRLS` 却没有审计追踪。** 应使用按方法粒度的审计装饰器记录每一次绕过调用。
- **从请求头读取 `tenantId`。** 极易被伪造。务必从已签名的 JWT 声明中派生。

## 另请参阅 {#see-also}

- [API 服务技术栈](./api-service.md) —— 本方案所扩展的基础架构
- [DI / 上下文注入](../di/contextual-injection.md) —— 底层设计模式
- [`titan-database` RLS](../modules/database.mdx#row-level-security) —— `@Policy`、`@Filter`、`@Allow`、`@Deny`、`@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) —— 用于按租户划分键的 `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx) —— 分级配额方案
