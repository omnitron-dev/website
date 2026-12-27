---
sidebar_position: 3
id: "zh-tw/auth/abac-conditions"
slug: "/zh-tw/docs/auth/abac-conditions"
title: "ABAC 條件"
description: "用於評估情境式存取規則（如時間區間、網路條件與近期驗證狀態）的設計提案。"
locale: "zh-tw"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# ABAC 條件 {#abac-conditions}

:::caution{title="設計 RFC"}
ABAC 條件（時段、IP、近期 MFA 閘道）是規劃中授權堆疊的一部分。目前的 Omnitron 尚未評估請求屬性述詞；下方的原則結構為目標設計。
:::

當僅憑角色與權限檢查還不足以判斷——當存取還取決於呼叫端的存取**時間**、**來源位置**或**最近一次驗證的時間**——請撰寫 ABAC 原則。

`PolicyDefinition` 是一個具名、非同步且無副作用的函式，接收請求的 `ExecutionContext` 並回傳 `PolicyDecision`。

```ts
interface PolicyDefinition {
  name: string;
  description?: string;
  tags?: string[];
  evaluate: (ctx: ExecutionContext) => Promise<PolicyDecision> | PolicyDecision;
}

interface PolicyDecision {
  allowed: boolean;
  reason?: string;
  metadata?: Record<string, unknown>;
}
```

## 內建原則 {#built-in-policies}

`BuiltInPolicies` 提供了常見的原則形式：

| 工廠函式                                         | 用途                                                           |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | 拒絕匿名呼叫端                                                 |
| `requireRole(role)`                               | 需要單一角色                                                   |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 組合多個角色                                                   |
| `requirePermission(perm)`                         | 需要單一權限（支援萬用字元）                                   |
| `requireAnyPermission([…])`                       | 符合任一權限即可                                               |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                                |
| `requireTimeWindow(start, end, tz?)`              | 每日時段區間                                                   |
| `requireIP([…])` / `blockIP([…])`                 | IP 允許／封鎖清單                                              |
| `requireAttribute(path, value)`                   | 針對 `ExecutionContext` 進行任意點分隔路徑比對（例如 `auth.metadata.tier`）`=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC 權限範圍（scope）                                  |
| `rateLimit(maxRequests, windowMs)`                | 每個呼叫端的速率限制（超過配額時原則會回傳拒絕）               |
| `requireTenantIsolation()`                        | 多租戶不變量：操作者的租戶 === 資源的租戶                      |
| `requireEnvironment(env)`                         | 僅允許在特定部署環境中存取                                     |
| `requireFeatureFlag(flag, enabled?)`              | 透過功能旗標進行閘道控制                                       |

## 自訂原則 {#custom-policies}

自訂原則是一個單純的物件——將其註冊到 PolicyEngine 上，並透過 `@Auth` 以名稱參照：

```ts
// my-policies.ts
import type { PolicyDefinition } from '@omnitron-dev/titan/netron/auth';

export const requireRecentMfa = (maxAgeSeconds: number): PolicyDefinition => ({
  name: `recent-mfa:${maxAgeSeconds}s`,
  description: `Caller must have stepped up MFA within the last ${maxAgeSeconds} seconds`,
  tags: ['mfa', 'step-up'],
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

## 組合原則 {#composition}

```ts
// AND (default)
@Auth({ policies: ['role:admin', 'recent-mfa:300s'] })

// OR
@Auth({ policies: { any: ['role:admin', 'role:security'] } })

// NOT
@Auth({ policies: { not: 'block-ip:tor-exits' } })

// Nested
@Auth({
  policies: {
    and: [
      'role:admin',
      { or: ['recent-mfa:300s', 'feature-flag:mfa-bypass'] },
    ],
  },
})
```

引擎會在第一個具決定性的分支進行短路評估——只要有一個葉節點拒絕，AND 便立即失敗；只要有一個葉節點允許，OR 便立即成功。

## 失敗語意 {#failure-semantics}

`PolicyDecision.reason` 會連同 `false` 決定一併記錄到稽核日誌中，讓維運人員能看到是哪個閘道拒絕以及拒絕原因。請透過同一套稽核日誌 UI 將原因呈現給管理員（參閱[稽核軌跡](./audit-trail.md)）；切勿將原因回傳給呼叫端——這會造成資訊洩漏。

## 逐次呼叫組態 {#per-call-configuration}

部分內建原則會接受特定於該閘道的參數。`@Auth({ policies })` 會向 `PolicyEngine` 登錄檔解析**原則名稱字串**——它不接受行內原則物件——因此請在啟動階段註冊一次參數化的工廠函式，接著以該工廠產生的名稱來參照：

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

每個工廠函式都會根據其引數決定性地推導出 `name`（參閱 `BuiltInPolicies` 原始碼），因此已註冊的執行個體與 `@Auth` 的參照會保持同步。

## 延伸閱讀 {#see-also}

- [權限](./permissions.md) — 涵蓋約 80% 情境的較簡易純權限閘道。
- [逐一使用者覆寫](./overrides.md) — 在角色衍生權限之上額外疊加的授權。
- [稽核軌跡](./audit-trail.md) — 每一筆原則決定都會連同拒絕原因一併寫入稽核日誌。
