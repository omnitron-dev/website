---
sidebar_position: 3
id: "ja/auth/abac-conditions"
slug: "/ja/docs/auth/abac-conditions"
title: "ABAC 条件"
description: "時間帯、ネットワーク条件、直近の認証状態などのコンテキストに基づくアクセスルールを評価するための設計案。"
locale: "ja"
canonicalId: "auth/abac-conditions"
canonicalSha256: "07943e4c92523e86"
---

# ABAC 条件 {#abac-conditions}

:::caution{title="設計 RFC"}
ABAC 条件（時間帯、IP、直近の MFA ゲートなど）は、計画中の認可スタックの一部です。現在の Omnitron はリクエスト属性の述語を評価しません。以下に示すポリシー形式は目標設計です。
:::

ロールとパーミッションのチェックだけでは不十分な場合——つまり、呼び出し元が**いつ**、**どこから**、あるいは**どれほど直近に認証されたか**にもアクセスが依存する場合は、ABAC ポリシーを作成します。

`PolicyDefinition` は、リクエストの `ExecutionContext` を受け取り、`PolicyDecision` を返す、名前付きの非同期かつ副作用のない関数です。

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

## 組み込みポリシー {#built-in-policies}

`BuiltInPolicies` は一般的な形式を提供します：

| ファクトリ | 目的 |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()` | 匿名の呼び出し元を拒否します |
| `requireRole(role)` | 単一のロールを必須とします |
| `requireAnyRole([…])` / `requireAllRoles([…])` | 複数のロールを組み合わせます |
| `requirePermission(perm)` | 単一のパーミッションを必須とします（ワイルドカード対応） |
| `requireAnyPermission([…])` | いずれか 1 つを必須とします |
| `requireResourceOwner()` | `auth.userId === resource.owner` |
| `requireTimeWindow(start, end, tz?)` | 時間帯ウィンドウを指定します |
| `requireIP([…])` / `blockIP([…])` | IP 許可リスト / ブロックリストを指定します |
| `requireAttribute(path, value)` | `ExecutionContext` に対する任意のドット区切りパスの一致（例：`auth.metadata.tier`）`=== value` |
| `requireScope(scope)` / `requireAnyScope([…])` | OAuth2/OIDC スコープを検証します |
| `rateLimit(maxRequests, windowMs)` | 呼び出し元ごとのレート制限（上限超過時にポリシーが拒否を返します） |
| `requireTenantIsolation()` | マルチテナントの不変条件：アクターのテナント === リソースのテナント |
| `requireEnvironment(env)` | 特定のデプロイ環境でのみ許可します |
| `requireFeatureFlag(flag, enabled?)` | 機能フラグの背後でアクセスを制御します |

## カスタムポリシー {#custom-policies}

カスタムポリシーはプレーンなオブジェクトです。PolicyEngine に登録し、`@Auth` から名前で参照します：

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

## 合成 {#composition}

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

エンジンは最初に結果が確定したブランチで短絡評価を行います。AND はいずれか 1 つのリーフが拒否した時点で失敗し、OR はいずれか 1 つが許可した時点で成功します。

## 失敗時のセマンティクス {#failure-semantics}

`PolicyDecision.reason` は `false` の判定結果とともに監査ログに記録されるため、運用者はどのゲートがなぜ拒否したのかを把握できます。この理由は同じ監査ログ UI を通じて管理者に表示してください（[監査証跡](./audit-trail.md)を参照）。呼び出し元には決してそのまま返さないでください。情報漏洩につながります。

## 呼び出しごとの設定 {#per-call-configuration}

一部の組み込みポリシーは、ゲート固有のパラメーターを受け取ります。`@Auth({ policies })` は `PolicyEngine` レジストリに対して**ポリシー名の文字列**を解決するため、インラインのポリシーオブジェクトは受け付けません。そのため、ブートストラップ時にパラメーター化されたファクトリを一度登録し、ファクトリが生成する名前で参照します：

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

各ファクトリは引数から決定論的に `name` を導出するため（`BuiltInPolicies` のソースを参照）、登録されたインスタンスと `@Auth` からの参照は常に一致します。

## 関連項目 {#see-also}

- [パーミッション](./permissions.md) — ケースの約 80% をカバーする、よりシンプルなパーミッションのみのゲートです。
- [ユーザーごとのオーバーライド](./overrides.md) — ロール由来のパーミッションに対する追加の許可設定です。
- [監査証跡](./audit-trail.md) — すべてのポリシー判定は拒否理由とともに監査ログに記録されます。
