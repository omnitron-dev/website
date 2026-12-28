---
sidebar_position: 3
id: "ja/auth/abac-conditions"
slug: "/ja/docs/auth/abac-conditions"
title: "ABAC 条件"
description: "PolicyEngine と @Auth を使用して、コンテキストに応じたアクセスポリシー（時間帯、IP ルール、レート制限、機能フラグ、カスタム述語）を評価します。"
locale: "ja"
canonicalId: "auth/abac-conditions"
canonicalSha256: "62aa1c870ab55f63"
---

# ABAC 条件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition`、`BuiltInPolicies`、および `@Auth({ policies })` は `@omnitron-dev/titan/netron/auth` で実装および適用されています。ロール + パーミッションのチェックだけでは不十分な場合 — すなわち、アクセスが呼び出し元の **いつ（時間帯）**、**どこから（場所）**、または **どれくらい最近認証されたか** にも依存する場合 — には、組み込みまたはカスタムの ABAC ポリシーを `PolicyEngine` に登録します。

`PolicyDefinition` は、リクエストの `ExecutionContext` を受け取り `PolicyDecision` を返す、名前付きの非同期かつ副作用のない関数です。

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

## 組み込みポリシー {#built-in-policies}

`BuiltInPolicies` には一般的な形式が用意されています：

| ファクトリ                                       | 生成されるポリシー名 / 用途                                    |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | 匿名呼び出し元を拒否します                                     |
| `requireRole(role)`                               | 単一のロールを必須とします                                     |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 複数のロールを組み合わせます                                   |
| `requirePermission(perm)`                         | 単一のパーミッションを必須とします（ワイルドカード対応）       |
| `requireAnyPermission([…])`                       | いずれか 1 つ（Any-of）                                        |
| `requirePermissionPattern(pattern)`               | 呼び出し元のパーミッションを glob / 正規表現パターンと照合します |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | 時間帯ウィンドウ（`cacheable: false`）                         |
| `requireBusinessHours(config)`                    | 営業日および営業時間ウィンドウ（`cacheable: false`）           |
| `requireIP([…])` / `blockIP([…])`                 | IP 許可（`ip:whitelist:...`） / 拒否（`ip:blacklist:...`）リスト |
| `requireIPRange(cidr)`                            | CIDR ブロック内の呼び出し元を許可します                        |
| `requireAttribute(path, value)`                   | `ExecutionContext` に対する任意のドット区切りパス（例：`auth.metadata.tier`）が `=== value` に一致すること |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC スコープ                                           |
| `rateLimit(maxRequests, windowMs)`                | 呼び出し元ごとのインメモリレート制限（`cacheable: false`）     |
| `requireRateLimit(logger, config)`                | ロガー連携の設定可能なレート制限（`cacheable: false`）         |
| `requireTenantIsolation()`                        | マルチテナント不変条件：アクターのテナント === リソースのテナント |
| `requireEnvironment(env)`                         | 特定のデプロイ環境でのみ許可します                             |
| `requireFeatureFlag(flag, enabled?)`              | 機能フラグの背後にゲートを設けます（`feature:<flag>:<enabled>`） |

## カスタムポリシー {#custom-policies}

カスタムポリシーはプレーンなオブジェクトです。PolicyEngine に登録し、`@Auth` から名前で参照します：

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

## 合成 {#composition}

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

> **時間やレートに敏感なカスタムポリシーには `cacheable: false` を設定してください。**
> `PolicyEngine` は、`policy.cacheable === false` が指定されていない限り、デフォルトでポリシー判定を 60 秒間キャッシュします。組み込みの時間帯およびレート制限ファクトリは自動的に `cacheable: false` を設定しますが、カスタムのステップアップ MFA や期限付きポリシーでこれを省略すると、期限切れのチェックが最大 60 秒間通過し続けてしまいます。

エンジンは最初に決定が下された分岐で短絡評価（ショートサーキット）を行います。AND はいずれかのリーフが拒否した時点で即座に失敗し、OR はいずれか 1 つが許可した時点で即座に成功します。

## 失敗時のセマンティクス {#failure-semantics}

`PolicyDecision.reason` は `false` の判定とともに監査ログに記録されるため、運用者はどのゲートがなぜ拒否したのかを確認できます。同じ監査ログ UI（[監査証跡](./audit-trail.md) を参照）を通じて管理者に理由を表示し、呼び出し元には絶対に返さないでください（情報漏洩になります）。

## 呼び出しごとの設定 {#per-call-configuration}

組み込みポリシーの一部は、ゲート固有のパラメーターを受け取ります。`@Auth({ policies })` は `PolicyEngine` レジストリに対して **ポリシー名の文字列** を解決し、インラインのポリシーオブジェクトは受け付けません。そのため、パラメーター化されたファクトリをブートストラップ時に一度登録し、ファクトリが生成する名前で参照してください：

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

各ファクトリは引数から決定論的に `name` を導出するため（`BuiltInPolicies` のソースを参照）、登録されたインスタンスと `@Auth` での参照は一貫性を保ちます。

## 関連項目 {#see-also}

- [パーミッション](./permissions.md) — 約 80% のケースをカバーする、よりシンプルなパーミッションのみのゲートです。
- [ユーザーごとのオーバーライド](./overrides.md) — ロール由来のパーミッションに対する追加的な付与です。
- [監査証跡](./audit-trail.md) — すべてのポリシー判定は拒否理由とともに監査ログに記録されます。
