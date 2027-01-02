---
sidebar_position: 6
id: "zh-tw/titan/recipes/multi-tenant-saas"
slug: "/zh-tw/docs/titan/recipes/multi-tenant-saas"
title: "多租戶 SaaS"
description: "租戶隔離資料庫（RLS）、依租戶進行的情境注入，以及租戶範圍的速率限制。"
locale: "zh-tw"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "e1566a15fcddf516"
---

# 多租戶 SaaS {#multi-tenant-saas}

這是一個由單一程序服務多個租戶，且**絕不能**在租戶之間洩漏資料的 SaaS 後端。三個核心基礎原語讓這件事既安全又順手：

1. **資料庫層級的資料列層級安全性（Row-level security，RLS）。** 每筆查詢都會自動限制在目前租戶的範圍內。
2. **DI 容器中的情境注入。** 相同的服務權杖可以依據不同租戶解析出不同的提供者，而你的程式碼完全無需察覺。
3. **租戶範圍的速率限制。** 免費 / 專業 / 企業方案等級是依租戶計算，而非依程序計算。

這份實作指南延伸自[API 服務堆疊](./api-service.md)——請先閱讀該篇；這裡的差異在於疊加於其上的租戶隔離模式。

## 設計輪廓 {#shape}

- **身分 → 租戶。** JWT 攜帶 `tenantId`；驗證中介軟體會將其設定到請求情境中。
- **每次查詢皆套用 RLS。** 儲存庫上的 `@Policy`、`@Filter`、`@Allow`、`@Deny` 會依 `tenantId` 限制查詢結果。
- **依租戶解析。** 同一個 `STORAGE` 權杖對企業租戶解析為 S3，對免費方案則解析為本機磁碟——相同的程式碼，不同的後端。
- **分級限制。** 每個租戶的速率限制都反映其訂閱方案。
- **依租戶區分的快取鍵。** 快取鍵包含租戶前綴，因此讀取操作絕不會跨租戶。

## 架構 {#architecture}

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

## 設定租戶情境 {#setting-the-tenant-context}

自訂驗證中介軟體步驟，在 JWT 驗證完成後，將 `tenantId` 標記到請求情境上：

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

將其接線為 Netron 中介軟體（或放入你的傳輸配接器中），讓它在每個 `@Service` 方法執行之前運作。

## 依租戶區分的 DI —— 情境提供者 {#per-tenant-di--contextual-providers}

設計目標：單一 `STORAGE` 權杖對企業租戶解析為 S3，對免費方案則解析為本機磁碟——相同的服務程式碼、不同的後端，且沒有任何 `if` 陳述式滲透到商業邏輯中。

在 Nexus 中將 `STORAGE` 註冊為 **`Scope.Request` 工廠提供者**，從作用中的作用域情境讀取 `USER_TIER`（使用 `Scope.Singleton` 會把第一個租戶的後端快取起來給所有人用）：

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

> **`createContextAwareProvider` 與 Nexus `Container` 提供者的差異：**
> `createContextAwareProvider`（來自 `@omnitron-dev/titan/nexus`）是用來建立供 `ContextManager.selectProvider(...)` 與 `ResolutionStrategy` 類別（例如 `TenantStrategy` 等）使用的 `ContextAwareProvider` 物件（`{ provide(context), canProvide?(context) }`），而非直接作為 `Container` 提供者定義傳入。搭配 `ContextManager.createResolutionContext()` 使用 `createContextAwareProvider` 時，請透過 `getContextManager().getCurrentContext().get(USER_TIER)` 從作用中的情境讀取 `USER_TIER`（不要使用無型別的 `'tenant'` 鍵）。關於完整的情境提供者模型、`@InjectContext` 以及撰寫自訂 `ResolutionStrategy`，請參閱 [DI / 情境注入](../di/contextual-injection.md)。

## 為每個儲存庫套用 RLS {#rls-on-every-repository}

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

RLS 情境是透過在查詢外層呼叫 `rlsContext.runAsync(...)`（來自 `@kysera/rls`）所建立——請從你的驗證中介軟體接線，讓每個請求都在其租戶的情境內執行：

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

之後，透過 `OrdersRepository` 執行的每一筆一般查詢，都會受限於目前作用中 RLS 情境所屬的租戶。`@BypassRLS` 是用於跨租戶操作的明確逃生出口——每次使用都應經過稽核。

> 強制執行 RLS 需要在連線上啟用 Kysera 的 `rlsPlugin`（請將其加入 `kysera.plugins`）。`@Policy`/`@Filter`/`@Allow`/`@Deny` 裝飾器負責宣告規則，而該外掛則負責強制執行。

## 租戶範圍的快取鍵 {#tenant-scoped-cache-keys}

`@Cacheable` 的 `keyGenerator`/`tags` 回呼函式接收的是**方法引數**（`(...args)`），而非環境情境。因此用來作為鍵前綴的 `tenantId` 必須能從引數取得——最簡單的契約就是明確將它傳入：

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

快取鍵會加上 `tenantId` 前綴；租戶 A 的快取命中**不可能**回傳給租戶 B。（如果你偏好從請求情境而非參數推導租戶，請在方法主體內從 nexus `ContextManager` 讀取，並使用 `keyPrefix` 搭配每次呼叫的快取控制代碼來組建鍵，而不是使用 `keyGenerator`。）

## 依租戶方案等級區分的速率限制 {#tenant-tier-rate-limits}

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

在你的服務中，`@RateLimit` 只接受一個選項物件；`keyGenerator` 接收的是方法引數（而非情境），且 `tier` 是一個等級名稱字串。請將租戶（及其解析出的方案等級）作為引數傳入：

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> `@RateLimit` 會先檢查 `this.__rateLimitService__`，若無則退回使用由 `TitanRateLimitModule` 發佈的環境 `RateLimitService`（注入 `@Inject(RATE_LIMIT_SERVICE_TOKEN) private readonly __rateLimitService__` 能讓相依性更明確，且在 `TitanRateLimitModule` 之外執行時為必要項目）。

## 跨模組接線注意事項 {#cross-module-wiring-notes}

| 關注點 | 接線細節 |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| 情境傳遞 | 共有兩個獨立的情境：nexus 的 `ContextManager`（於中介軟體設定）提供資料給 `ResolutionStrategy` 與依租戶區分的 DI；`@kysera/rls` 的驗證情境（透過 `rlsContext.runAsync` 設定）則提供資料給 RLS 的 `@Filter`/`@Allow` 規則。快取與速率限制鍵則來自方法引數 |
| RLS 繞過 | `@BypassRLS` 屬於結構性開關——每個使用案例都需要書面理由；並搭配稽核日誌 |
| 快取鍵前綴 | 務必將租戶納入 `keyGenerator` 中（來自方法引數）——絕不要只用原始 ID 作為鍵 |
| 依租戶區分的資料庫（進階） | 若需要實體隔離，請註冊多個具名連線（`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`），並搭配情境提供者挑選正確的連線 |
| 速率限制鍵 | 租戶範圍的鍵可防止單一租戶耗盡其他租戶的配額 |
| JWT 宣告 | `tenantId` 與 `tier` 必須是 JWT 上經過簽章的宣告——不能由用戶端自行提供 |
| 策略純粹性 | `ResolutionStrategy` 的 `applies`/`select`（以及提供者的 `provide`）必須是情境的純函式——副作用會使其難以測試且依賴執行順序 |

## 正式環境檢查清單 {#production-checklist}

- [ ] **JWT 攜帶經簽章的 `tenantId` 與 `tier` 宣告**（而非由標頭提供）
- [ ] **每個儲存庫都具備租戶範圍的 `@Filter`**，或是有正當理由的 `@BypassRLS`
- [ ] **每個快取鍵都包含租戶前綴**——無一例外
- [ ] **速率限制鍵包含租戶前綴**——比照辦理
- [ ] **`STORAGE`（或其他依租戶條件解析的提供者）依每個請求解析**（每個請求的作用域）——`Singleton` 會將第一個租戶的執行個體快取給所有人
- [ ] **跨租戶查詢（管理員流程）皆已稽核**——每一次 `@BypassRLS` 呼叫都已記錄
- [ ] **`TENANT_ID` 與 `USER_TIER` 情境鍵集中定義於同一處**並在各處匯入——鍵名稱拼寫錯誤會靜默破壞隔離性
- [ ] **整合測試涵蓋跨租戶存取嘗試**——斷言洩漏嘗試只會得到空結果，而非存取權限

## 多租戶專屬的反模式 {#anti-patterns-specific-to-multi-tenant}

- **未加租戶前綴就進行快取。** 租戶 A 的快取命中被回傳給租戶 B。這在程式碼審查中很容易遺漏；請使用規定 `@Cacheable` 必須搭配 `keyGenerator` 的 lint 規則來攔截。
- **`Singleton` 情境提供者。** 第一個租戶的執行個體會被永久快取。務必使用 `Scope.Request`。
- **沒有連線池上限的依租戶資料庫連線。** 單一 Pod 服務 100 個租戶 × 連線池上限 20 = 2,000 個連線；Postgres 在幾百個連線後就會拒絕連線。
- **沒有稽核軌跡的 `@BypassRLS`。** 請使用針對每個方法的稽核裝飾器來記錄每次繞過呼叫。
- **從標頭讀取 `tenantId`。** 很容易遭到偽造。務必從經過簽章的 JWT 宣告推導。

## 延伸閱讀 {#see-also}

- [API 服務堆疊](./api-service.md)——本指南所延伸的基礎架構
- [DI / 情境注入](../di/contextual-injection.md)——底層的設計模式
- [`titan-database` RLS](../modules/database.mdx#row-level-security)——`@Policy`、`@Filter`、`@Allow`、`@Deny`、`@BypassRLS`
- [`titan-cache`](../modules/cache.mdx)——用於依租戶區分鍵的 `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx)——分級方案
