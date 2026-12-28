---
sidebar_position: 3
id: "zh-tw/auth/abac-conditions"
slug: "/zh-tw/docs/auth/abac-conditions"
title: "ABAC 條件"
description: "透過 PolicyEngine 與 @Auth 評估情境式存取策略（時間視窗、IP 規則、速率限制、功能旗標與自訂述詞）。"
locale: "zh-tw"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# ABAC 條件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition`、`BuiltInPolicies` 與 `@Auth({ policies })`
皆實作並強制執行於 `@omnitron-dev/titan/netron/auth`。當僅靠角色與權限檢查仍不足夠時——例如存取權限還取決於呼叫端的**時間**、**地點**或**最近完成驗證的時間**——請在 `PolicyEngine` 上註冊內建或自訂的 ABAC 策略。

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

## 內建策略 {#built-in-policies}

`BuiltInPolicies` 提供了常見的策略形式：

| 工廠函式                                         | 產生的策略名稱／用途                                           |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | 拒絕匿名呼叫端                                                 |
| `requireRole(role)`                               | 需要單一角色                                                   |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 組合多個角色                                                   |
| `requirePermission(perm)`                         | 需要單一權限（支援萬用字元）                                   |
| `requireAnyPermission([…])`                       | 符合任一權限即可                                               |
| `requirePermissionPattern(pattern)`               | 以 glob／正規表示式模式比對呼叫端權限                          |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | 每日時段視窗（`cacheable: false`）                             |
| `requireBusinessHours(config)`                    | 營業日與營業時間視窗（`cacheable: false`）                     |
| `requireIP([…])` / `blockIP([…])`                 | IP 允許清單（`ip:whitelist:...`）／封鎖清單（`ip:blacklist:...`） |
| `requireIPRange(cidr)`                            | 允許位於指定 CIDR 網段內的呼叫端                               |
| `requireAttribute(path, value)`                   | 針對 `ExecutionContext` 進行任意點記法路徑比對（例如 `auth.metadata.tier`）`=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2／OIDC 範圍                                              |
| `rateLimit(maxRequests, windowMs)`                | 每個呼叫端的記憶體內速率限制（`cacheable: false`）             |
| `requireRateLimit(logger, config)`                | 由日誌記錄器支援的可設定速率限制（`cacheable: false`）         |
| `requireTenantIsolation()`                        | 多租戶不變條件：執行者租戶 === 資源租戶                        |
| `requireEnvironment(env)`                         | 僅允許於特定部署環境中存取                                     |
| `requireFeatureFlag(flag, enabled?)`              | 透過功能旗標進行控制（`feature:<flag>:<enabled>`）             |

## 自訂策略 {#custom-policies}

自訂策略是一個純粹的物件——將其註冊至
PolicyEngine，即可在 `@Auth` 中以名稱參照：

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
      return { allowed: false, reason: `Step-up MFA expired (${Math.floor(ageMs / 1000)}s ago)` };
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

## 策略組合 {#composition}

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

> **請在對時間與速率敏感的自訂策略上設定 `cacheable: false`。**
> 除非 `policy.cacheable === false`，否則 `PolicyEngine` 預設會將策略決策快取 60 秒。內建的時間視窗與速率限制工廠函式會自動設定 `cacheable: false`；若在自訂的升階 MFA 或具時效性的策略上遺漏此設定，已過期的檢查最多仍會持續通過長達 60 秒。

引擎會在遇到第一個具決定性的分支時短路求值——只要有一個葉節點拒絕，AND 即判定失敗；只要有一個葉節點允許，OR 即判定成功。

## 失敗語意 {#failure-semantics}

`PolicyDecision.reason` 會與 `false` 決策一同記錄至稽核日誌中，讓維運人員了解是哪個關卡拒絕存取以及原因。請透過相同的稽核日誌介面（參閱[稽核軌跡](./audit-trail.md)）向管理員呈現該原因；切勿將其回傳給呼叫端——這會造成資訊洩漏。

## 個別呼叫設定 {#per-call-configuration}

部分內建策略會接受針對該關卡的專屬參數。`@Auth({ policies })` 會向 `PolicyEngine` 登錄檔解析**策略名稱字串**——它不接受行內策略物件——因此請在啟動時先註冊一次參數化的工廠函式，之後再以該工廠函式產生的名稱來參照：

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

每個工廠函式都會根據其引數確定性地推導出 `name`（詳見 `BuiltInPolicies` 原始碼），因此已註冊的執行個體與 `@Auth` 參照會保持同步。

## 延伸閱讀 {#see-also}

- [權限](./permissions.md) — 更簡潔的純權限關卡，可涵蓋約 80% 的使用情境。
- [個別使用者覆寫](./overrides.md) — 在角色衍生權限之上額外授予的權限。
- [稽核軌跡](./audit-trail.md) — 每項策略決策都會連同拒絕原因一併記錄於稽核日誌。
