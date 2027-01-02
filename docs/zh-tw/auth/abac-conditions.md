---
sidebar_position: 3
id: "zh-tw/auth/abac-conditions"
slug: "/zh-tw/docs/auth/abac-conditions"
title: "ABAC 條件"
description: "使用 PolicyEngine 與 @Auth 評估情境式存取原則（時間窗口、IP 規則、速率限制、功能旗標與自訂述詞）。"
locale: "zh-tw"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# ABAC 條件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition` 與 `BuiltInPolicies` 實作於
`@omnitron-dev/titan/netron/auth`，而 `@Auth`、`@Public` 與 `@Service`
裝飾器則來自 `@omnitron-dev/titan/decorators`。當角色加上權限檢查仍不足以因應需求時——例如存取權限還取決於呼叫端的**時間**、**來源位置**或**最近一次驗證的時間**——請在 `PolicyEngine` 上註冊內建或自訂的 ABAC 原則。

`PolicyDefinition` 是一個具名、非同步且無副作用的函式，會接收請求的 `ExecutionContext` 並回傳 `PolicyDecision`。

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  /** Default true (cached 60s by PolicyEngine); set false for time-sensitive or rate-limit policies. */
  cacheable?: boolean;
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
  onDestroy?: () => void;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## 內建原則 {#built-in-policies}

`BuiltInPolicies` 提供常見的原則形式：

| 工廠函式 | 產生的原則名稱 / 用途 |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()` | 拒絕匿名呼叫端 |
| `requireRole(role)` | 需要單一角色 |
| `requireAnyRole([…])` / `requireAllRoles([…])` | 組合多個角色 |
| `requirePermission(perm)` | 需要單一權限（支援萬用字元） |
| `requireAnyPermission([…])` | 符合任一權限即可 |
| `requirePermissionPattern(pattern)` | 以冒號分隔的 `*` 區段萬用字元比對呼叫端權限（`[^:]*`，最多 5 個萬用字元；會跳脫正規表示式中介字元） |
| `requireResourceOwner()` | `auth.userId === resource.owner`（僅限透過 `policyEngine.evaluate()` 手動傳入 `ExecutionContext`——Netron RPC 不會填入 `context.resource`） |
| `requireTimeWindow(start, end, tz?)` | 每日時間窗口（`cacheable: false`） |
| `requireBusinessHours(config)` | 營業日與營業時間窗口（`cacheable: false`） |
| `requireIP([…])` / `blockIP([…])` | IP 允許（`ip:whitelist:...`）/ 封鎖（`ip:blacklist:...`）清單 |
| `requireIPRange(cidr)` | 允許指定 CIDR 網段內的呼叫端 |
| `requireAttribute(path, value)` | 針對 `ExecutionContext` 進行任意點分隔路徑比對（例如 `auth.metadata.tier`）`=== value` |
| `requireScope(scope)` / `requireAnyScope([…])` | OAuth2/OIDC 範圍（scope） |
| `rateLimit(maxRequests, windowMs)` | 依個別呼叫端計算的記憶體內速率限制（`cacheable: false`） |
| `requireRateLimit(logger, config)` | 具備記錄器支援的可設定速率限制（`cacheable: false`） |
| `requireTenantIsolation()` | 多租戶不變條件：執行者的租戶 === 資源的租戶（僅限透過 `policyEngine.evaluate()` 手動傳入 `ExecutionContext`——Netron RPC 不會填入 `context.resource`） |
| `requireEnvironment(env)` | 僅允許在特定部署環境中執行（僅限透過 `policyEngine.evaluate()` 手動傳入 `ExecutionContext`——Netron RPC 不會填入 `context.environment.env`） |
| `requireFeatureFlag(flag, enabled?)` | 透過功能旗標控制存取（`feature:<flag>:<enabled>`） |

## 自訂原則 {#custom-policies}

自訂原則是一個純物件——在 PolicyEngine 上註冊該物件，即可在 `@Auth` 中透過名稱參照：

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
  cacheable: false, // required — PolicyEngine caches decisions for 60s by default!
  evaluate: (ctx) => {
    const stepUpAt = (ctx.auth?.metadata as { stepUpAt?: number } | undefined)?.stepUpAt;
    if (!stepUpAt) return { allowed: false, reason: 'No step-up MFA in session' };
    const ageMs = Date.now() - stepUpAt;
    if (ageMs > maxAgeSeconds * 1000) {
      return {
        allowed: false,
        reason: 'Step-up MFA required',
        metadata: { ageSeconds: Math.floor(ageMs / 1000) },
      };
    }
    return { allowed: true };
  },
});

// app bootstrap
policyEngine.registerPolicy(requireRecentMfa(300));

// Import `Auth`, `Public`, `Service` from '@omnitron-dev/titan/decorators'
@Service('transfers@1.0.0')
class Transfers {
  @Public()
  @Auth({ policies: ['recent-mfa:300s'] })
  async transferLargeAmount(request: TransferRequest) {
    return ledger.submit(request);
  }
}
```

## 組合原則 {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// Direct blacklist — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
// (already returns { allowed: !blocked }; do NOT wrap it in `not`, which would allow ONLY the blocked IP!)
@Auth({ policies: ['ip:blacklist:203.0.113.10'] })

// NOT — negate an allow-policy built from Netron-populated fields
// (Do NOT use `env:*`, `requireResourceOwner()`, or `requireTenantIsolation()` directly in `@Auth`:
// Netron RPC does not populate `context.environment.env` or `context.resource`, so `{ not: 'env:production' }`
// would evaluate to allowed everywhere, including in production.)
@Auth({ policies: { not: 'role:guest' } })

// Nested — BuiltInPolicies.requireFeatureFlag('mfa-bypass') generates 'feature:mfa-bypass:true'
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature:mfa-bypass:true'] },
    ],
  },
})
```

> **對時間與速率敏感的自訂原則請設定 `cacheable: false`。**
> 除非 `policy.cacheable === false`，否則 `PolicyEngine` 預設會將原則決策快取 60 秒。內建的時間窗口與速率限制工廠函式會自動設定 `cacheable: false`；若在自訂的強化 MFA（step-up MFA）或具時效性的原則中遺漏此設定，可能會讓已過期的檢查持續通過長達 60 秒。

`or` / `evaluateAny` 會依序執行，並在任一分支允許存取時立即短路回傳；`and` / `evaluateAll` 則會透過 `Promise.all` 並行執行所有分支（**不會**短路）。

## 失敗語意 {#failure-semantics}

`enforceMethodAuthorization` 會建構一個 `TitanError`（`ErrorCode.FORBIDDEN`），其 `message` 為 `PolicyDecision.reason || 'Access denied by policy'`，而 HTTP 傳輸層會將該訊息直接序列化至 HTTP `403` JSON 回應中。請確保 `PolicyDecision.reason` 保持通用且對呼叫端安全——切勿在 `reason` 中放入內部診斷資訊、時間戳記、機密閾值或帳號狀態。僅供維運人員檢視的詳細資訊應放在 `PolicyDecision.metadata` 與稽核日誌中（請參閱[稽核軌跡](./audit-trail.md)）。

## 單次呼叫設定 {#per-call-configuration}

部分內建原則會接受特定於該關卡的參數。`@Auth({ policies })` 會向 `PolicyEngine` 登錄檔解析**原則名稱字串**，並不接受行內原則物件——因此請在啟動階段註冊一次參數化的工廠函式，再使用該工廠函式產生的名稱來參照：

```ts
// bootstrap — register the parametrised instances
policyEngine.registerPolicies([
  BuiltInPolicies.rateLimit(100, 60_000),                                   // name: ratelimit:100/60000
  BuiltInPolicies.requireTimeWindow('09:00', '18:00', 'Europe/Berlin'),     // name: time:09:00-18:00:Europe/Berlin
  BuiltInPolicies.requireFeatureFlag('beta-checkout-v2', true),             // name: feature:beta-checkout-v2:true
]);

// service — reference by generated name
@Auth({
  policies: [
    'ratelimit:100/60000',
    'time:09:00-18:00:Europe/Berlin',
    'feature:beta-checkout-v2:true',
  ],
})
```

每個工廠函式都會根據其引數決定性地推導出 `name`（請參閱 `BuiltInPolicies` 原始碼），使註冊的執行個體與 `@Auth` 的參照保持一致。

## 延伸閱讀 {#see-also}

- [權限](./permissions.md) — 涵蓋約 80% 情境的較簡易純權限關卡。
- [個別使用者覆寫](./overrides.md) — 在角色衍生權限之外額外授予的權限。
- [稽核軌跡](./audit-trail.md) — 當提供 `AuditLogger` 執行個體給 `PolicyEngine` 時，原則決策會透過 `auditLogger.logAuth(...)` 寫入稽核日誌（包含拒絕原因）。
