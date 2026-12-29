---
sidebar_position: 3
id: "ja/auth/abac-conditions"
slug: "/ja/docs/auth/abac-conditions"
title: "ABAC 条件"
description: "PolicyEngine と @Auth を使用して、コンテキストに応じたアクセスポリシー（時間帯、IP ルール、レート制限、機能フラグ、カスタム述語）を評価します。"
locale: "ja"
canonicalId: "auth/abac-conditions"
canonicalSha256: "c71033c0234586c0"
---

# ABAC 条件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition`、`BuiltInPolicies`、および `@Auth({ policies })` は `@omnitron-dev/titan/netron/auth` で実装および強制されます。ロールとパーミッションのチェックだけでは不十分な場合、つまりアクセス可否が呼び出し元の**いつ**、**どこから**、あるいは**どれくらい最近認証されたか**に依存する場合には、組み込みまたはカスタムの ABAC ポリシーを `PolicyEngine` に登録します。

`PolicyDefinition` は、リクエストの `ExecutionContext` を受け取り `PolicyDecision` を返す、名前付き・非同期・副作用なしの関数です。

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
| `requireAuth()`                                   | 匿名の呼び出し元を拒否します                                   |
| `requireRole(role)`                               | 単一のロールを必須とします                                     |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 複数のロールを組み合わせます                                   |
| `requirePermission(perm)`                         | 単一のパーミッションを必須とします（ワイルドカード対応）       |
| `requireAnyPermission([…])`                       | いずれかのパーミッションを必須とします                         |
| `requirePermissionPattern(pattern)`               | 呼び出し元のパーミッションを glob / 正規表現パターンと照合します |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`                               |
| `requireTimeWindow(start, end, tz?)`              | 時刻ウィンドウ（`cacheable: false`）                           |
| `requireBusinessHours(config)`                    | 営業日および営業時間のウィンドウ（`cacheable: false`）         |
| `requireIP([…])` / `blockIP([…])`                 | IP 許可（`ip:whitelist:...`）/ ブロック（`ip:blacklist:...`）リスト |
| `requireIPRange(cidr)`                            | CIDR ブロック内の呼び出し元を許可します                        |
| `requireAttribute(path, value)`                   | `ExecutionContext` に対する任意のドット区切りパスの一致（例: `auth.metadata.tier`）`=== value` |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC スコープ                                           |
| `rateLimit(maxRequests, windowMs)`                | 呼び出し元ごとのインメモリレート制限（`cacheable: false`）     |
| `requireRateLimit(logger, config)`                | ロガー連携の設定可能なレート制限（`cacheable: false`）         |
| `requireTenantIsolation()`                        | マルチテナントの不変条件: アクターのテナント === リソースのテナント |
| `requireEnvironment(env)`                         | 特定のデプロイ環境でのみ許可します                             |
| `requireFeatureFlag(flag, enabled?)`              | 機能フラグによる制御（`feature:<flag>:<enabled>`）             |

## カスタムポリシー {#custom-policies}

カスタムポリシーはプレーンなオブジェクトです。`PolicyEngine` に登録し、`@Auth` から名前で参照します：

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

> **時間やレートに依存するカスタムポリシーでは `cacheable: false` を設定してください。**
> `PolicyEngine` は、`policy.cacheable === false` が指定されていない限り、デフォルトでポリシー判定を 60 秒間キャッシュします。組み込みの時間ウィンドウおよびレート制限ファクトリは自動的に `cacheable: false` を設定します。カスタムのステップアップ MFA や時間制限付きポリシーでこれを省略すると、期限切れのチェックが最大 60 秒間通過し続けてしまう可能性があります。

エンジンは最初に決定的な結果が出た分岐で短絡評価を行います。AND ではいずれか 1 つのリーフが拒否した時点で失敗し、OR ではいずれか 1 つが許可した時点で成功します。

## 失敗時のセマンティクス {#failure-semantics}

`enforceMethodAuthorization` は `PolicyDecision.reason || 'Access denied by policy'` を `message` とする `TitanError`（`ErrorCode.FORBIDDEN`）を構築し、HTTP トランスポートはそのメッセージをそのまま HTTP `403` JSON レスポンスにシリアライズします。`PolicyDecision.reason` は呼び出し元にとって安全で汎用的な内容にとどめ、内部診断情報、タイムスタンプ、秘密のしきい値、アカウント状態などは決して `reason` に含めないでください。運用担当者向けの詳細情報は `PolicyDecision.metadata` および監査ログに出力してください（[監査証跡](./audit-trail.md)を参照）。

## 呼び出しごとの設定 {#per-call-configuration}

一部の組み込みポリシーは、ゲート固有のパラメーターを受け取ります。`@Auth({ policies })` は `PolicyEngine` レジストリに対して**ポリシー名の文字列**を解決し、インラインのポリシーオブジェクトは受け付けません。そのため、パラメーター化されたファクトリをブートストラップ時に一度登録し、ファクトリが生成する名前で参照してください：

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

各ファクトリは引数から決定論的に `name` を導出するため（`BuiltInPolicies` のソースを参照）、登録されたインスタンスと `@Auth` の参照は常に同期が保たれます。

## 関連項目 {#see-also}

- [パーミッション](./permissions.md) — 約 80% のケースをカバーする、よりシンプルなパーミッションのみのゲートです。
- [ユーザーごとのオーバーライド](./overrides.md) — ロール由来のパーミッションに対する追加的な権限付与です。
- [監査証跡](./audit-trail.md) — すべてのポリシー判定は、拒否理由とともに監査ログに記録されます。
