---
sidebar_position: 3
id: "zh-tw/auth/abac-conditions"
slug: "/zh-tw/docs/auth/abac-conditions"
title: "ABAC 條件"
description: "使用 PolicyEngine 與 @Auth 評估情境式存取原則（時間區間、IP 規則、速率限制、功能旗標與自訂條件式）。"
locale: "zh-tw"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# ABAC 條件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition`、`BuiltInPolicies` 與 `@Auth({ policies })`
實作並強制執行於 `@omnitron-dev/titan/netron/auth`。當僅靠角色與權限檢查不足以應付需求——例如存取權限還取決於呼叫端的存取**時間**、**地點**或**最近一次驗證的時間**——請在 `PolicyEngine` 上註冊內建或自訂的 ABAC 原則。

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

`BuiltInPolicies` 提供常見的原則範本：

| 工廠函式                                         | 產生的原則名稱 / 用途                                          |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                  | 拒絕匿名呼叫端                                                 |
| `requireRole(role)`                              | 需要單一角色                                                   |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 組合多個角色                                                   |
| `requirePermission(perm)`                        | 需要單一權限（支援萬用字元）                                   |
| `requireAnyPermission([…])`                      | 符合任一權限即可                                               |
| `requirePermissionPattern(pattern)`              | 依據 glob/正規表示式模式比對呼叫端權限                         |
| `requireResourceOwner()`                         | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`             | 每日時間區間（`cacheable: false`）                             |
| `requireBusinessHours(config)`                   | 營業日與營業時間區間（`cacheable: false`）                     |
| `requireIP([…])` / `blockIP([…])`                | IP 允許清單（`ip:whitelist:...`）/ 封鎖清單（`ip:blacklist:...`） |
| `requireIPRange(cidr)`                           | 允許位於指定 CIDR 網段內的呼叫端                               |
| `requireAttribute(path, value)`                  | 針對 `ExecutionContext` 進行任意點分隔路徑比對（例如 `auth.metadata.tier`）`=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`   | OAuth2/OIDC 權限範圍（scope）                                  |
| `rateLimit(maxRequests, windowMs)`               | 依呼叫端計算的記憶體內速率限制（`cacheable: false`）           |
| `requireRateLimit(logger, config)`               | 支援記錄器的可組態速率限制（`cacheable: false`）               |
| `requireTenantIsolation()`                       | 多租戶不變量：操作者的租戶 === 資源的租戶                      |
| `requireEnvironment(env)`                        | 僅允許於特定部署環境中執行                                     |
| `requireFeatureFlag(flag, enabled?)`             | 以功能旗標控管（`feature:<flag>:<enabled>`）                   |

## 自訂原則 {#custom-policies}

自訂原則是一個單純的物件——將其註冊於 PolicyEngine 並從 `@Auth` 依名稱參照：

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

## 原則組合 {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT — BuiltInPolicies.blockIP(['203.0.113.10']) generates 'ip:blacklist:203.0.113.10'
@Auth({ policies: { not: 'ip:blacklist:203.0.113.10' } })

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

> **針對對時間與速率敏感的自訂原則設定 `cacheable: false`。**
> 除非 `policy.cacheable === false`，否則 `PolicyEngine` 預設會將原則決策快取 60 秒。內建的時間區間與速率限制工廠函式會自動設定 `cacheable: false`；若在自訂的升階 MFA 或具時效性的原則中遺漏此設定，已過期的檢查最多仍可能持續通過長達 60 秒。

引擎會在第一個具有決定性的分支處進行短路求值（short-circuit）——在 AND 邏輯下只要有一個葉節點拒絕便立即失敗；在 OR 邏輯下只要有一個節點允許便立即成功。

## 失敗語意 {#failure-semantics}

`enforceMethodAuthorization` 會建構一個 `TitanError`（`ErrorCode.FORBIDDEN`），其 `message` 為 `PolicyDecision.reason || 'Access denied by policy'`，且 HTTP 傳輸層會將該訊息直接序列化至 HTTP `403` JSON 回應中。請讓 `PolicyDecision.reason` 保持通用且對呼叫端安全——切勿將內部診斷資訊、時間戳記、機密門檻值或帳號狀態放入 `reason`。僅供維運人員檢視的詳細資訊應放入 `PolicyDecision.metadata` 與稽核日誌（請參閱[稽核軌跡](./audit-trail.md)）。

## 逐次呼叫組態 {#per-call-configuration}

部分內建原則會接收專屬於該閘道的參數。`@Auth({ policies })` 會向 `PolicyEngine` 登錄檔解析**原則名稱字串**——它不接受內嵌的原則物件——因此請在啟動階段（bootstrap）註冊一次參數化工廠函式，之後再以該工廠函式產生的名稱來參照：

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

每個工廠函式都會根據其引數以決定性方式推導出 `name`（請參閱 `BuiltInPolicies` 原始碼），因此已註冊的執行個體與 `@Auth` 參照會保持同步。

## 延伸閱讀 {#see-also}

- [權限](./permissions.md) — 更單純、僅針對權限的檢查閘道，可涵蓋約 80% 的使用情境。
- [個別使用者覆寫](./overrides.md) — 在角色衍生權限之上額外授予的權限。
- [稽核軌跡](./audit-trail.md) — 每一項原則決策都會連同拒絕原因一起寫入稽核日誌。
