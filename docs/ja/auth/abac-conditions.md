---
sidebar_position: 3
id: "ja/auth/abac-conditions"
slug: "/ja/docs/auth/abac-conditions"
title: "ABAC 条件"
description: "PolicyEngine と @Auth を使用して、コンテキストに応じたアクセスポリシー（時間帯、IP ルール、レート制限、機能フラグ、カスタム述語）を評価します。"
locale: "ja"
canonicalId: "auth/abac-conditions"
canonicalSha256: "43d18f5ca41e9ca1"
---

# ABAC 条件 {#abac-conditions}

`PolicyEngine`、`PolicyDefinition`、および `BuiltInPolicies` は
`@omnitron-dev/titan/netron/auth` に実装されており、`@Auth`、`@Public`、`@Service`
デコレーターは `@omnitron-dev/titan/decorators` から提供されています。ロールと
パーミッションの組み合わせによるチェックだけでは不十分な場合（アクセス可否が呼び出し元の**日時**、
**場所**、または**認証からの経過時間**にも依存する場合など）は、`PolicyEngine` に
組み込みまたはカスタムの ABAC ポリシーを登録します。

`PolicyDefinition` は、リクエストの `ExecutionContext` を受け取り
`PolicyDecision` を返す、名前付きの非同期かつ副作用のない関数です。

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

`BuiltInPolicies` には一般的な形式が用意されています。

| ファクトリー                                     | 生成されるポリシー名 / 目的                                    |
|--------------------------------------------------|----------------------------------------------------------------|
| `requireAuth()`                                   | 匿名の呼び出し元を拒否します                                   |
| `requireRole(role)`                               | 単一のロールが必要です                                         |
| `requireAnyRole([…])` / `requireAllRoles([…])`   | 複数のロールを組み合わせます                                   |
| `requirePermission(perm)`                         | 単一のパーミッションが必要です（ワイルドカード対応）           |
| `requireAnyPermission([…])`                       | いずれかのパーミッションが必要です                             |
| `requirePermissionPattern(pattern)`               | コロン区切りの `*` セグメントワイルドカードに対して呼び出し元のパーミッションを照合します（`[^:]*`、ワイルドカード最大 5 個、正規表現メタ文字はエスケープ済み） |
| `requireResourceOwner()`                          | `auth.userId === resource.owner`（`policyEngine.evaluate()` 経由の手動 `ExecutionContext` のみ — Netron RPC は `context.resource` を設定しません） |
| `requireTimeWindow(start, end, tz?)`              | 1 日の時間帯ウィンドウ（`cacheable: false`）                   |
| `requireBusinessHours(config)`                    | 営業日および営業時間ウィンドウ（`cacheable: false`）           |
| `requireIP([…])` / `blockIP([…])`                 | IP 許可リスト（`ip:whitelist:...`）/ ブロックリスト（`ip:blacklist:...`） |
| `requireIPRange(cidr)`                            | CIDR ブロック内の呼び出し元を許可します                        |
| `requireAttribute(path, value)`                   | `ExecutionContext` に対する任意のドット区切りパス（例: `auth.metadata.tier`）が `=== value` であることを照合します |
| `requireScope(scope)` / `requireAnyScope([…])`    | OAuth2/OIDC スコープ                                           |
| `rateLimit(maxRequests, windowMs)`                | 呼び出し元ごとのインメモリレート制限（`cacheable: false`）     |
| `requireRateLimit(logger, config)`                | ロガー対応の設定可能なレート制限（`cacheable: false`）         |
| `requireTenantIsolation()`                        | マルチテナント不変条件: アクターのテナント === リソースのテナント（`policyEngine.evaluate()` 経由の手動 `ExecutionContext` のみ — Netron RPC は `context.resource` を設定しません） |
| `requireEnvironment(env)`                         | 特定のデプロイ環境でのみ許可します（`policyEngine.evaluate()` 経由の手動 `ExecutionContext` のみ — Netron RPC は `context.environment.env` を設定しません） |
| `requireFeatureFlag(flag, enabled?)`              | 機能フラグの背後にゲートを設けます（`feature:<flag>:<enabled>`） |

## カスタムポリシー {#custom-policies}

カスタムポリシーはプレーンなオブジェクトです。PolicyEngine に登録し、
`@Auth` から名前で参照します。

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

## 合成 {#composition}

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

> **時間やレートに依存するカスタムポリシーには `cacheable: false` を設定してください。**
> `PolicyEngine` は `policy.cacheable === false` でない限り、デフォルトでポリシー判定を
> 60 秒間キャッシュします。組み込みの時間帯およびレート制限ファクトリーは自動的に
> `cacheable: false` を設定しますが、カスタムのステップアップ MFA や時間制限ポリシーで
> これを省略すると、期限切れのチェックが最大 60 秒間通過し続けてしまいます。

`or` / `evaluateAny` はいずれかの分岐が許可した時点で順次短絡評価（ショートサーキット）します。
`and` / `evaluateAll` は `Promise.all` を介してすべての分岐を並列実行します（短絡評価は**行いません**）。

## 失敗時のセマンティクス {#failure-semantics}

`enforceMethodAuthorization` は、`PolicyDecision.reason || 'Access denied by policy'` を
`message` とする `TitanError`（`ErrorCode.FORBIDDEN`）を構築し、HTTP トランスポートはその
メッセージを HTTP `403` の JSON レスポンスへ直接シリアライズします。`PolicyDecision.reason` は
呼び出し元に対して汎用的かつ安全な内容に保ち、内部診断情報、タイムスタンプ、シークレットのしきい値、
アカウント状態などを `reason` に含めないでください。運用担当者向けの詳細情報は `PolicyDecision.metadata` と
監査ログに記録してください（[監査証跡](./audit-trail.md)を参照）。

## 呼び出しごとの設定 {#per-call-configuration}

いくつかの組み込みポリシーは、ゲート固有のパラメーターを受け取ります。
`@Auth({ policies })` は `PolicyEngine` レジストリに対して**ポリシー名の文字列**を解決し、
インラインのポリシーオブジェクトは受け付けないため、パラメーター化されたファクトリーを
ブートストラップ時に一度登録し、ファクトリーが生成する名前で参照してください。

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

各ファクトリーは引数から決定論的に `name` を導出するため（`BuiltInPolicies` のソースを参照）、
登録されたインスタンスと `@Auth` での参照は常に同期が保たれます。

## 関連項目 {#see-also}

- [パーミッション](./permissions.md) — 約 80% のケースをカバーする、よりシンプルなパーミッションのみのゲートです。
- [ユーザーごとのオーバーライド](./overrides.md) — ロール由来のパーミッションに対する追加の付与です。
- [監査証跡](./audit-trail.md) — `AuditLogger` インスタンスが `PolicyEngine` に渡されると、ポリシー判定（拒否理由を含む）は `auditLogger.logAuth(...)` を介して監査ログに記録されます。
