---
sidebar_position: 6
id: "zh/titan/recipes/multi-tenant-saas"
slug: "/zh/docs/titan/recipes/multi-tenant-saas"
title: "多租户 SaaS"
description: "租户隔离数据库（RLS）、按租户上下文注入、租户级限流。"
locale: "zh"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# 多租户 SaaS {#multi-tenant-saas}

一个由单进程服务多个租户、且**绝对不能**在租户间泄漏数据的 SaaS 后端。三个核心基础能力让这一切既安全又符合人体工程学：

1. **数据库行级安全（RLS）。** 每次查询自动限制在当前租户范围内。
2. **DI 容器中的上下文注入。** 同一个服务 Token 可以为不同租户解析为不同的提供者，而你的业务代码无需感知。
3. **租户级限流。** 按租户（而非按进程）划分免费版 / 专业版 / 企业版套餐。

本配方基于 [API 服务栈](./api-service.md) 扩展——请先阅读该文档；这里的差异在于叠加在其上的租户隔离模式。

## 架构形态 {#shape}

- **身份 → 租户。** JWT 携带 `tenantId`；鉴权中间件将其设置到请求上下文中。
- **每次查询均启用 RLS。** 仓库上的 `@Policy`、`@Filter`、`@Allow`、`@Deny` 会按 `tenantId` 约束查询结果。
- **按租户解析。** 一个 `STORAGE` Token 对企业租户解析为 S3，对免费版解析为本地磁盘——代码相同，后端不同。
- **分层限流。** 每个租户的速率限制反映其所属套餐。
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

自定义鉴权中间件步骤，在 JWT 验证通过后，将 `tenantId` 写入请求上下文：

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

将其接入 Netron 中间件（或你的传输适配器中），使其在每个 `@Service` 方法执行前运行。

## 按租户 DI —— 上下文提供者 {#per-tenant-di--contextual-providers}

核心意图：单个 `STORAGE` Token 对企业租户解析为 S3，对免费版解析为本地磁盘——相同的服务代码、不同的后端实现，且无需在业务逻辑中泄漏 `if` 判断。

`createContextAwareProvider` 是基于 `ContextAwareProvider` 接口的恒等辅助函数——即包含一个 `provide(context)` 方法和一个可选 `canProvide(context)` 守卫的单对象（`packages/titan/src/nexus/context.ts` 中的 `createContextAwareProvider`）。其中**没有** `strategies` 数组，也**没有** `factory` 键；分支逻辑位于 `provide` 内部，租户信息从解析上下文的 `metadata` 中读取：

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

租户信息会进入 `context.metadata`，是因为 `ContextManager.createResolutionContext` 会将当前活动的 `ContextProvider` 折叠进 `metadata`（因此中间件设置的 `TENANT_ID` 以及内置的 `ContextKeys.Tenant` 都会在此可见）。内置的 `ResolutionStrategy` 类（如 `TenantStrategy` 等）是**另一套独立**机制——`ContextManager.selectProvider()` 使用它们在*多个*已注册提供者之间进行选择；它们不会传入 `createContextAwareProvider`。

请以 **`Scope.Request`** 解析 `storageProvider`，使 `provide` 回调在每次请求时重新运行（若使用 `Singleton`，第一个租户的后端会被缓存并用于所有租户）。关于完整的上下文提供者模型、`@InjectContext` 以及编写自定义 `ResolutionStrategy`，请参阅 [DI / 上下文注入](../di/contextual-injection.md)。

## 每个仓库启用 RLS {#rls-on-every-repository}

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

RLS 上下文通过 `rlsContext.runAsync(...)`（来自 `@kysera/rls`）包裹查询来建立——在你的鉴权中间件中接入它，使每次请求都在其对应租户的上下文中运行：

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

此后，通过 `OrdersRepository` 发起的每次常规查询都会被约束在当前活动 RLS 上下文中的租户内。`@BypassRLS` 是用于跨租户操作的显式逃生通道——每次使用都应经过审计。

> 要使 RLS 生效，连接上必须激活 Kysera `rlsPlugin`（将其添加到 `kysera.plugins`）。`@Policy`/`@Filter`/`@Allow`/`@Deny` 装饰器用于声明规则；插件负责强制执行这些规则。

## 租户级缓存键 {#tenant-scoped-cache-keys}

`@Cacheable` 的 `keyGenerator`/`tags` 回调接收的是**方法参数**（`(...args)`），而非环境上下文。因此，用作键前缀的 `tenantId` 必须能从参数中获取——最简单的契约是显式传入它：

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

缓存键以 `tenantId` 为前缀；命中租户 A 的缓存**绝不会**返回给租户 B。（如果你更倾向于从请求上下文而非参数中获取租户，请在方法体内从 nexus 的 `ContextManager` 读取租户，并结合 `keyPrefix` 与按次调用的缓存句柄来构建键，而不是使用 `keyGenerator`。）

## 租户套餐限流 {#tenant-tier-rate-limits}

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

在你的服务中：`@RateLimit` 仅接收一个选项对象；`keyGenerator` 接收方法参数（而非上下文），`tier` 为套餐名称字符串。将租户（及其解析后的套餐）作为参数传入：

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> 该装饰器还需要通过 `__rateLimitService__`（`@Inject(RATE_LIMIT_SERVICE_TOKEN)`）注入限流器——请参阅 API 服务栈——否则它会静默放行所有请求。

## 跨模块接入说明 {#cross-module-wiring-notes}

| 关注点 | 接入细节 |
| --- | --- |
| 上下文传播 | 存在两个独立的上下文：nexus 的 `ContextManager`（在中间件中设置）驱动 `ResolutionStrategy` 与按租户 DI；`@kysera/rls` 鉴权上下文（通过 `rlsContext.runAsync` 设置）驱动 RLS 的 `@Filter`/`@Allow` 规则。缓存键与限流键来自方法参数 |
| RLS 绕过 | `@BypassRLS` 属于结构性旁路——每处使用都需要书面理由，并配合审计日志 |
| 缓存键前缀 | 始终将租户（来自方法参数）折叠进 `keyGenerator`——切勿仅以原始 id 作为键 |
| 按租户分库（进阶） | 如需物理隔离，可注册多个命名连接（`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`），再配合上下文提供者选择对应连接 |
| 限流键 | 租户级键可防止单个租户耗尽其他租户的配额 |
| JWT 声明 | `tenantId` 和 `tier` 必须是 JWT 上的已签名声明——绝不能由客户端直接提供 |
| 策略纯度 | `ResolutionStrategy` 的 `applies`/`select`（以及提供者的 `provide`）必须是关于上下文的纯函数——副作用会使其无法测试且依赖调用顺序 |

## 生产检查清单 {#production-checklist}

- [ ] **JWT 将 `tenantId` 和 `tier` 作为已签名声明携带**（而非由请求头提供）
- [ ] **每个仓库都为租户范围配置了 `@Filter`**，或者有充分理由使用 `@BypassRLS`
- [ ] **每个缓存键都包含租户前缀**——无一例外
- [ ] **限流键包含租户前缀**——同样无一例外
- [ ] **`STORAGE`（或其他依赖租户的提供者）按请求解析**（per-request 作用域）——`Singleton` 会为所有人缓存第一个租户的实例
- [ ] **跨租户查询（管理流程）经过审计**——记录每一次 `@BypassRLS` 调用
- [ ] **`TENANT_ID` 和 `USER_TIER` 上下文键在一处定义**并在各处导入——键名拼写错误会静默破坏隔离性
- [ ] **集成测试覆盖跨租户访问尝试**——断言泄漏尝试返回空结果，而非获得访问权限

## 多租户特有反模式 {#anti-patterns-specific-to-multi-tenant}

- **不带租户前缀进行缓存。** 租户 A 的缓存命中返回给租户 B。这在代码审查中很容易遗漏；可通过 lint 规则强制要求 `@Cacheable` 必须配置 `keyGenerator`。
- **`Singleton` 上下文提供者。** 第一个租户的实例会被永久缓存。请始终使用 `Scope.Request`。
- **不设连接池上限的按租户数据库连接。** 一个 Pod 挂载 100 个租户 × 连接池上限 20 = 2_000 个连接；Postgres 在几百个连接之后就会拒绝连接。
- **没有审计轨迹的 `@BypassRLS`。** 请使用按方法的审计装饰器记录每次绕过调用。
- **从请求头获取 `tenantId`。** 极易被伪造。务必从已签名的 JWT 声明中提取。

## 另请参阅 {#see-also}

- [API 服务栈](./api-service.md)——本配方所扩展的基础栈
- [DI / 上下文注入](../di/contextual-injection.md)——底层设计模式
- [`titan-database` RLS](../modules/database.mdx#row-level-security)——`@Policy`、`@Filter`、`@Allow`、`@Deny`、`@BypassRLS`
- [`titan-cache`](../modules/cache.mdx)——用于按租户划分键的 `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx)——分层套餐
