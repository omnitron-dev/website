---
sidebar_position: 4
id: "ja/auth/rls-bridge"
slug: "/ja/docs/auth/rls-bridge"
title: "RLS ブリッジ"
description: "アプリケーションの権限を PostgreSQL の行レベルセキュリティ（RLS）ポリシーへ引き継ぐための設計提案です。"
locale: "ja"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# RLS ブリッジ {#rls-bridge}

:::caution{title="提供済みのプリミティブとアプリケーションアーキテクチャの違い"}
低レベルの RLS ブリッジプリミティブは、`@omnitron-dev/titan/netron/auth` および `@omnitron-dev/titan-database/rls` に**すでに同梱されています**。
これには `mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、`withSystemRLSContext`、さらに `getCurrentRLSAuthContext`（`@omnitron-dev/titan/netron/auth` からのみエクスポート）およびガードデコレーターである `@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、`@RequirePermission`、`@RequireAdmin`、`@RlsProtected` と `RlsGuardError` が含まれます（注意: `@RequireRlsContext({ permissions })` は `.some(...)` によって権限の **ANY-of（いずれか 1 つ）** をチェックするのに対し、Netron の `@Auth({ permissions })` は **ALL-of（すべて）** をチェックします）。
以下に示す高レベルのアプリケーションラッパー（`createRlsInvocationWrapper`、Redis による `permVer` 強制、および `touchUserActivity` フラッシャー）は、独自のアプリケーション認証パッケージ内で組み立てるリファレンスアーキテクチャです。
:::

上記の認証レイヤーは**呼び出し**をゲートし、`@kysera/rls` は**行**をゲートします。両者は同じアイデンティティ（ユーザーの `AuthContext`）を使用しており、Netron の呼び出しラッパーから @kysera RLS の AsyncLocalStorage スコープへとブリッジされます。

このページでは、ラッパー、ポリシー記述の形式、およびラッパーのホットパスを共有するリクエストごとの権限バージョン（`permVer`）の強制について説明します。

## 共有ラッパー {#the-shared-wrapper}

フリート内のすべてのバックエンド（`main`、`accounting`、`storage`、`messaging`、`analytics` など）は、`@yourorg/auth-utils` から提供される同一の `createRlsInvocationWrapper` を組み込みます。このラッパーは、認証済みのすべての RPC において**4 つ**の処理を行います。

```ts
// packages/auth-utils/src/rls-invocation-wrapper.ts
export function createRlsInvocationWrapper(options) {
  return async (metadata, fn) => {
    const authCtx = metadata.get('authContext');
    if (!authCtx) return fn();                               // 1. anon → no RLS scope

    // 2. permVer check (stale-permissions defence)
    if (options.permVerRedis) {
      const tokenPv = authCtx.metadata?.pv ?? 0;
      const currentPv = parseInt(await options.permVerRedis.get(`perm-v:${authCtx.userId}`) ?? '0', 10);
      if (currentPv > tokenPv) {
        throw Object.assign(new Error('Permission version stale'), {
          code: 'PERMISSION_VERSION_STALE',
          statusCode: 401,
        });
      }
    }

    // 3. User-activity touch — debounced Redis marker that
    //    the flusher worker in `main` batches into
    //    `users.last_active_at`. Fire-and-forget; a Redis
    //    hiccup must never delay the request.
    if (options.activityRedis) {
      void touchUserActivity(options.activityRedis, authCtx.userId).catch(() => undefined);
    }

    // 4. RLS context propagation
    const rlsCtx = mapAuthToRLSContext(authCtx, { defaultTenantId: authCtx.metadata?.tenantId ?? 'default' });
    return rlsContext.runAsync(rlsCtx, fn);
  };
}
```

`bootstrap.ts` での設定は次のとおりです。

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

`deferredPermVerRedis` 参照は、DI コンテナから Redis を解決できるようになった時点で `afterCreate` 内で設定されます。同じ基盤クライアントが、permVer の参照とアクティビティ記録シンクの両方を兼ねています。

### ユーザーアクティビティ {#user-activity}

`touchUserActivity` ヘルパーは、アトミックな `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` を実行します。これにより、5 つのバックエンド全体でのリクエスト量にかかわらず、Redis への書き込みはユーザーあたり 60 秒間に最大 1 回に抑えられます。`main` にある専用の `UserActivityFlusherService` は 30 秒間隔で実行され、dirty 名前空間を SCAN して、`GREATEST()` でクランプした UPDATE FROM VALUES（単調かつべき等）によって `users.last_active_at` をバッチ更新し、その後キーを UNLINK します。

「ユーザーが何か操作を行った」時点から「`users.last_active_at` が更新される」時点までの最悪ケースの遅延は、`windowSeconds + flushIntervalMs` ≈ 90 秒です。新しいバックエンド間 RPC トラフィックは発生せず、各バックエンドが共有 Redis 名前空間へ書き込み、`main` のみが読み取ります。

## RLS ポリシー {#rls-policies}

ポリシーとは、すべての SELECT / INSERT / UPDATE / DELETE の**前**にプラグイン内で実行される、テーブル単位の allow / deny / filter です。`defineRLSSchema`、`allow`、`deny`、`filter` ビルダーは実際の `@kysera/rls` API であり、`@omnitron-dev/titan-database/rls` から再エクスポートされています。条件関数は `PolicyEvaluationContext` を受け取ります。アイデンティティには `ctx.auth` を、評価対象のレコードには `ctx.row`（読み取り／更新／削除）または `ctx.data`（作成）を使用します。

```ts
// rls-schema.ts
import { defineRLSSchema, allow } from '@omnitron-dev/titan-database/rls';

export const platformRLSSchema = defineRLSSchema<Database>({
  users: {
    policies: [
      allow('read', () => true, { name: 'publicProfiles' }),
      allow('update', (ctx) => ctx.auth.userId === ctx.row?.id, { name: 'ownUpdate' }),
      allow('update', (ctx) => {
        const targetRole = (ctx.row?.platformRole as string) ?? 'user';
        return canModerateUserWithRole(ctx.auth.roles, targetRole);
      }, { name: 'tieredAdminUpdate' }),
    ],
    skipFor: ['system'],
    defaultDeny: false,
  },
  // …
});
```

`ctx.auth`（`RLSAuthContext`）は `userId`、`roles`、`permissions`、`tenantId`、`attributes`、`isSystem` を保持します。ブリッジがアプリケーションの `AuthContext` からこれらの値を設定するため、DB レイヤーは呼び出し側のゲートがチェックするものと同じアイデンティティを参照できます。

## STRICT と PERMISSIVE のプラグインティア {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true` を設定した単一のプラグインインスタンスでは、これまで RLS が単なる推奨ヒント程度に弱まってしまっていました。そこで、2 つのプラグインインスタンスを使用してスキーマを 2 つのティアに分割します。

```ts
// modules/rbac/rls-plugins.ts
const strict = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: true,         // fail closed on missing context
  allowUnfilteredQueries: false, // fail closed on missing filters
});

const permissive = rlsPlugin({
  schema: platformRLSSchema,
  bypassRoles: ['superadmin'],
  requireContext: false,         // anonymous reads OK
  allowUnfilteredQueries: true,
});

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, […existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, […existing, permissive]);
```

| ティア      | テーブル                                                                   | 動作                                                                     |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 認証コンテキストなしのクエリ → 0 行／拒否。`'system'` によるエスケープハッチあり。 |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 匿名の公開読み取りが可能。認証済みの呼び出し元にはポリシーが適用される。 |

マイグレーション、バックグラウンドワーカー、および明示的なサービスレイヤートランザクションのための正当なエスケープ手段として、すべてのポリシーに `'system'` skipFor が組み込まれています。

## permVer カウンター {#permver-counter}

`perm-v:{userId}` Redis キーは、ユーザーの有効な権限セットを変更するすべてのコードパスによってインクリメントされます。

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

インクリメント箇所（本番環境）:

| 変更内容                                          | 呼び出し元                                        |
|---------------------------------------------------|---------------------------------------------------|
| プラットフォームロールの変更（`adminUpdateRole`） | `UsersService.adminUpdateRole`                    |
| ユーザー単位のプラットフォームオーバーライドの付与／剥奪 | `UserPermissionService.{grant,revoke,replaceAll}` |
| 従業員単位の組織オーバーライドの付与／剥奪      | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 組織所有権の強制移譲                              | `OrganizationsService.forceTransferOwnership`     |

JWT はこのスナップショットを `pv` クレームに保持します。すべてのバックエンドの呼び出しラッパーは、毎回の呼び出しでライブカウンターを参照します。不一致が発生した場合は `PERMISSION_VERSION_STALE`（401）となり、クライアントがリフレッシュを実行して最新の権限セットを含む新しい JWT を発行します。

## Redis のフェイルオープン {#redis-fail-open}

permVer チェックはベストエフォートで行われます。GET 時に Redis 障害が発生した場合は、`auth.session.fail_open`（MED-2）と同様に、`auth.permver.fail_open` ログタグを出力してフェイルオープンします。DB 側のセッション失効パスが、引き続き権威あるキルスイッチとして機能します。

## 関連項目 {#see-also}

- [ユーザー単位のオーバーライド](./overrides.md) — インクリメントのトリガーとなる操作。
- [監査証跡](./audit-trail.md) — すべてのインクリメントは、それをトリガーした変更とともに監査ログへ記録されます。
- `@kysera/rls` のアップストリームドキュメント — 上記のブリッジ以外のスキーマ記述の詳細。
