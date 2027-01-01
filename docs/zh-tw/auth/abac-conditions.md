---
sidebar_position: 3
id: "zh-tw/auth/abac-conditions"
slug: "/zh-tw/docs/auth/abac-conditions"
title: "ABAC 條件"
description: "透過 PolicyEngine 與 @Auth 評估情境式存取原則（時間視窗、IP 規則、速率限制、功能旗標與自訂述詞）。"
locale: "zh-tw"
canonicalId: "auth/abac-conditions"
canonicalSha256: "3577fdc22ccf1124"
---

# ABAC 條件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition`、`BuiltInPolicies` 與 `@Auth({ policies })` 皆於 `@omnitron-dev/titan/netron/auth` 中實作並強制執行。當僅靠角色與權限檢查仍不足夠時——例如存取權限還取決於呼叫端的請求**時間**、**來源位置**，或**最近一次通過驗證的時間**——即可在 `PolicyEngine` 上註冊內建或自訂的 ABAC 原則。

`PolicyDefinition` 是一個具名、非同步且無副作用的函式，接收請求的 `ExecutionContext` 並回傳 `PolicyDecision`。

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

`BuiltInPolicies` 內建提供了常見的原則類型：

| 工廠函式                                         | 產生的原則名稱／用途                                           |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | 拒絕匿名呼叫端                                                 |
| `requireRole(role)`                               | 需要單一角色                                                   |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 組合多個角色                                                   |
| `requirePermission(perm)`                         | 需要單一權限（支援萬用字元）                                   |
| `requireAnyPermission([…])`                       | 符合任一權限即可                                               |
| `requirePermissionPattern(pattern)`               | 依 glob／正規表示式模式比對呼叫端權限                          |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | 每日時段視窗（`cacheable: false`）                             |
| `requireBusinessHours(config)`                    | 營業日與營業時間視窗（`cacheable: false`）                     |
| `requireIP([…])` / `blockIP([…])`                 | IP 允許清單（`ip:whitelist:...`）／封鎖清單（`ip:blacklist:...`） |
| `requireIPRange(cidr)`                            | 允許 CIDR 網段內的呼叫端                                       |
| `requireAttribute(path, value)`                   | 針對 `ExecutionContext` 的任意點號路徑進行比對（例如 `auth.metadata.tier`）`=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2／OIDC 範圍（scope）                                     |
| `rateLimit(maxRequests, windowMs)`                | 依呼叫端的記憶體內速率限制（`cacheable: false`）               |
| `requireRateLimit(logger, config)`                | 結合日誌記錄器的可設定速率限制（`cacheable: false`）           |
| `requireTenantIsolation()`                        | 多租戶不變條件：執行者的租戶 === 資源的租戶                    |
| `requireEnvironment(env)`                         | 僅允許在特定部署環境中存取                                     |
| `requireFeatureFlag(flag, enabled?)`              | 依功能旗標控管存取（`feature:<flag>:<enabled>`）               |

## 自訂原則 {#custom-policies}

自訂原則是一個單純的物件——在 PolicyEngine 上註冊它，並從 `@Auth` 依名稱引用：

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

class Transfers {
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

// NOT — negate an allow-policy (e.g. deny in production)
@Auth({ policies: { not: 'env:production' } })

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

> **對時間或速率敏感的自訂原則，請設定 `cacheable: false`。**
> 除非 `policy.cacheable === false`，否則 `PolicyEngine` 預設會將原則決策快取 60 秒。內建的時間視窗與速率限制工廠函式會自動設定 `cacheable: false`；若在自訂的強化 MFA 驗證或有時效性的原則上遺漏此設定，已過期的檢查最多仍可能持續通過長達 60 秒。

`or`／`evaluateAny` 會依序執行，只要任一分支允許存取便立即短路回傳；`and`／`evaluateAll` 則透過 `Promise.all` 並行執行所有分支（**不會**短路）。

## 失敗語意 {#failure-semantics}

`enforceMethodAuthorization` 會建構一個 `TitanError`（`ErrorCode.FORBIDDEN`），其 `message` 為 `PolicyDecision.reason || 'Access denied by policy'`，而 HTTP 傳輸層會將該訊息直接序列化至 HTTP `403` JSON 回應中。請保持 `PolicyDecision.reason` 對呼叫端而言為通用且安全的內容——切勿在 `reason` 中放入內部診斷資訊、時間戳記、機密閾值或帳號狀態。僅供維運人員檢視的詳細資訊應放入 `PolicyDecision.metadata` 與稽核日誌（請參閱[稽核軌跡](./audit-trail.md)）。

## 個別呼叫設定 {#per-call-configuration}

部分內建原則會接收專屬於該存取閘道的參數。`@Auth({ policies })` 會向 `PolicyEngine` 註冊表解析**原則名稱字串**（不接受內聯的原則物件），因此請在啟動階段註冊一次參數化的工廠函式，之後再以該工廠函式產生的名稱來引用：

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

每個工廠函式都會根據其引數以決定性的方式推導出 `name`（請參閱 `BuiltInPolicies` 原始碼），確保已註冊的執行個體與 `@Auth` 的引用保持一致。

## 延伸閱讀 {#see-also}

- [權限](./permissions.md)——較為精簡的純權限閘道，可涵蓋約 80% 的使用情境。
- [依使用者覆寫權限](./overrides.md)——在依角色推導的權限之上額外授予權限。
- [稽核軌跡](./audit-trail.md)——每筆原則決策連同拒絕原因皆會寫入稽核日誌。
