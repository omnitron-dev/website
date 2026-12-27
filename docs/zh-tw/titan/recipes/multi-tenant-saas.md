---
sidebar_position: 6
id: "zh-tw/titan/recipes/multi-tenant-saas"
slug: "/zh-tw/docs/titan/recipes/multi-tenant-saas"
title: "多租戶 SaaS"
description: "租戶隔離資料庫（RLS）、依租戶進行的情境注入，以及租戶範圍的速率限制。"
locale: "zh-tw"
canonicalId: "titan/recipes/multi-tenant-saas"
canonicalSha256: "6045c30932867097"
---

# 多租戶 SaaS {#multi-tenant-saas}

單一程序為多個租戶提供服務的 SaaS 後端，且**絕對不能**在租戶之間洩漏資料。三個核心基礎原語讓這件事既安全又符合開發人體工學：

1. **資料庫上的資料列層級安全性（RLS）。** 每個查詢都會自動受限於目前的租戶。
2. **DI 容器中的情境注入。** 相同的服務權杖可以在你的程式碼無須感知的情況下，解析出不同的各租戶提供者。
3. **租戶範圍的速率限制。** 依據每個租戶（而非每個程序）套用 free / pro / enterprise 等方案等級。

這份指南延伸自 [API 服務堆疊](./api-service.md) — 請先閱讀該篇；此處的差異在於疊加於其上的租戶隔離模式。

## 架構輪廓 {#shape}

- **身分 → 租戶。** JWT 攜帶 `tenantId`；驗證中介軟體會將它設定到請求情境中。
- **每次查詢皆套用 RLS。** Repository 上的 `@Policy`、`@Filter`、`@Allow`、`@Deny` 會依 `tenantId` 限制查詢結果。
- **依租戶解析。** `STORAGE` 權杖對企業級租戶解析為 S3，對免費方案則解析為本機磁碟 — 相同的程式碼，不同的後端。
- **分級限制。** 每個租戶的速率限制反映其所屬方案。
- **依租戶區隔的快取鍵。** 快取鍵包含租戶前綴，因此讀取作業絕不會跨租戶存取。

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

在驗證 JWT 之後，將 `tenantId` 標記到請求情境中的自訂驗證中介軟體步驟：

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

將其接線為 Netron 中介軟體（或放入你的傳輸配接器中），讓它在每個 `@Service` 方法之前執行。

## 依租戶區分的 DI — 情境提供者 {#per-tenant-di--contextual-providers}

其目的在於：單一 `STORAGE` 權杖對企業級租戶解析為 S3，對免費方案則解析為本機磁碟 — 相同的服務程式碼、不同的後端，且不會有 `if` 條件判斷滲入商業邏輯。

`createContextAwareProvider` 是 `ContextAwareProvider` 介面的恆等輔助函式 — 也就是一個包含 `provide(context)` 方法與可選 `canProvide(context)` 守衛的單一物件（位於 `packages/titan/src/nexus/context.ts` 中的 `createContextAwareProvider`）。其中**沒有** `strategies` 陣列，也**沒有** `factory` 鍵；分支邏輯位於 `provide` 內部，而租戶則是從解析情境的 `metadata` 讀取：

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

租戶資訊會落入 `context.metadata`，是因為 `ContextManager.createResolutionContext` 會將作用中的 `ContextProvider` 摺疊進 `metadata`（因此你在中介軟體設定的 `TENANT_ID`，以及內建的 `ContextKeys.Tenant`，都會在該處可見）。內建的 `ResolutionStrategy` 類別（`TenantStrategy` 等）則是**另一套獨立的**機制 — `ContextManager.selectProvider()` 會使用它們在*多個*已註冊的提供者之間做選擇；它們並不會被傳入 `createContextAwareProvider`。

請在 **`Scope.Request`** 中解析 `storageProvider`，讓 `provide` 回呼能在每次請求時重新執行（若為 `Singleton`，則會將第一位租戶的後端快取給所有人共用）。請參閱 [DI / 情境注入](../di/contextual-injection.md)，了解完整的情境提供者模型、`@InjectContext` 與撰寫自訂 `ResolutionStrategy`。

## 每個 Repository 上的 RLS {#rls-on-every-repository}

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

RLS 情境是透過在查詢外層呼叫 `rlsContext.runAsync(...)`（來自 `@kysera/rls`）所建立 — 請從你的驗證中介軟體接線，使每個請求都在其租戶的情境內執行：

```typescript
import { rlsContext } from '@kysera/rls';

return rlsContext.runAsync(
  { auth: { userId, tenantId, roles, isSystem: false }, timestamp: new Date() },
  async () => this.ordersRepo.findAll(),   // automatically filtered by tenant_id
);
```

之後透過 `OrdersRepository` 執行的每個一般查詢，都會受限於目前作用中 RLS 情境所屬的租戶。`@BypassRLS` 是專用於跨租戶操作的明確逃生艙口 — 每次使用都應經過稽核。

> RLS 強制執行需要 Kysera 的 `rlsPlugin` 在連線上處於啟用狀態（將其加入 `kysera.plugins`）。`@Policy`/`@Filter`/`@Allow`/`@Deny` 裝飾器負責宣告規則；該外掛程式則負責強制執行這些規則。

## 租戶範圍的快取鍵 {#tenant-scoped-cache-keys}

`@Cacheable` 的 `keyGenerator`/`tags` 回呼接收的是**方法引數**（`(...args)`），而非環境情境。因此，作為快取鍵前綴的 `tenantId` 必須能從引數取得 — 最簡單的契約就是明確地將它傳入：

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

快取鍵會加上 `tenantId` 前綴；租戶 A 的快取命中**不可能**回傳給租戶 B。（如果你偏好從請求情境而非參數取得租戶資訊，請在方法主體內從 nexus `ContextManager` 讀取該資訊，並改用 `keyPrefix` 搭配每次呼叫的快取控點來建立鍵，而非使用 `keyGenerator`。）

## 租戶等級速率限制 {#tenant-tier-rate-limits}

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

在你的服務中。`@RateLimit` 僅接受一個選項物件；`keyGenerator` 接收方法引數（而非情境），且 `tier` 為等級名稱字串。請將租戶（及其解析後的等級）作為引數傳入：

```typescript
@Public()
@RateLimit({
  tier:         'pro',                              // tier name from this tenant's plan
  keyGenerator: (tenantId: string) => `tenant:${tenantId}`,
})
async create(tenantId: string, input: CreateInput) { /* … */ }
```

> 此裝飾器也必須透過 `@Inject(RATE_LIMIT_SERVICE_TOKEN)` 將限制器注入為 `__rateLimitService__` — 請參閱 API 服務堆疊 — 否則它會靜默放行所有請求。

## 跨模組接線注意事項 {#cross-module-wiring-notes}

| 關注點 | 接線細節 |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| 情境傳遞 | 兩個不同的情境：nexus 的 `ContextManager`（於中介軟體設定）負責提供給 `ResolutionStrategy` 與依租戶區分的 DI；`@kysera/rls` 驗證情境（透過 `rlsContext.runAsync` 設定）負責提供給 RLS 的 `@Filter`/`@Allow` 規則。快取與速率限制的鍵則來自方法引數 |
| 略過 RLS | `@BypassRLS` 屬於結構性機制 — 每個使用案例都需要書面理由；並應搭配稽核記錄使用 |
| 快取鍵前綴 | 務必在 `keyGenerator` 中納入租戶資訊（來自方法引數） — 絕不要直接以原始 ID 作為鍵 |
| 依租戶區分資料庫（進階） | 若要實現實體隔離，請註冊多個具名連線（`TitanDatabaseModule.forRoot({ connections: { tenantA, tenantB }})`），並搭配情境提供者挑選對應的連線 |
| 速率限制鍵 | 租戶範圍的鍵可防止某個租戶耗盡其他租戶的配額 |
| JWT 宣告 | `tenantId` 與 `tier` 必須是 JWT 上的已簽章宣告 — 絕不能由用戶端自行提供 |
| 策略純粹性 | `ResolutionStrategy` 的 `applies`/`select`（以及提供者的 `provide`）必須是相對於情境的純函式 — 副作用會使其無法測試且依賴執行順序 |

## 正式環境檢查清單 {#production-checklist}

- [ ] **JWT 攜帶 `tenantId` 與 `tier` 作為已簽章宣告**（而非由標頭提供）
- [ ] **每個 Repository 皆具備用於租戶範圍的 `@Filter`**，或是有正當理由使用 `@BypassRLS`
- [ ] **每個快取鍵皆包含租戶前綴** — 無一例外
- [ ] **速率限制鍵包含租戶前綴** — 同上
- [ ] **`STORAGE`（或其他依租戶決定的提供者）以每次請求解析**（per-request 範圍） — `Singleton` 會將第一位租戶的實例快取給所有人共用
- [ ] **跨租戶查詢（管理員流程）經過稽核** — 記錄每一次 `@BypassRLS` 呼叫
- [ ] **`TENANT_ID` 與 `USER_TIER` 情境鍵集中定義於單一位置**並在各處匯入 — 鍵名稱的拼字錯誤會靜默破壞隔離性
- [ ] **整合測試涵蓋跨租戶存取嘗試** — 斷言資料洩漏嘗試會取得空結果，而非成功存取

## 多租戶專屬的反模式 {#anti-patterns-specific-to-multi-tenant}

- **快取未加上租戶前綴。** 租戶 A 的快取命中被回傳給租戶 B。這在程式碼審查時很容易遺漏；請使用要求 `@Cacheable` 必須設定 `keyGenerator` 的 lint 規則來攔截。
- **`Singleton` 情境提供者。** 第一位租戶的實例會被永久快取。務必使用 `Scope.Request`。
- **沒有限制連線池上限的依租戶資料庫連線。** 一個 Pod 若有 100 個租戶 × 連線池上限 20 = 2,000 條連線；Postgres 在超過數百條連線後就會開始拒絕連線。
- **使用 `@BypassRLS` 卻沒有稽核軌跡。** 請使用每方法層級的稽核裝飾器，記錄每一次略過 RLS 的呼叫。
- **從標頭讀取 `tenantId`。** 非常容易被偽造。務必從已簽章的 JWT 宣告取得。

## 延伸閱讀 {#see-also}

- [API 服務堆疊](./api-service.md) — 本指南所延伸的基礎架構
- [DI / 情境注入](../di/contextual-injection.md) — 底層設計模式
- [`titan-database` RLS](../modules/database.mdx#row-level-security) — `@Policy`、`@Filter`、`@Allow`、`@Deny`、`@BypassRLS`
- [`titan-cache`](../modules/cache.mdx) — 用於各租戶快取鍵的 `keyGenerator`
- [`titan-ratelimit`](../modules/ratelimit.mdx) — 分級方案
