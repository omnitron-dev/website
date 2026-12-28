---
sidebar_position: 4
id: "ja/auth/rls-bridge"
slug: "/ja/docs/auth/rls-bridge"
title: "RLS ブリッジ"
description: "アプリケーションの権限を PostgreSQL の行レベルセキュリティポリシーへ引き渡すための設計提案です。"
locale: "ja"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# RLS ブリッジ {#rls-bridge}

:::caution{title="提供済みのプリミティブとアプリケーションアーキテクチャの違い"}
低レベルの RLS ブリッジプリミティブは、`@omnitron-dev/titan/netron/auth` および `@omnitron-dev/titan-database/rls` に**すでに含まれており**、`mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、`withSystemRLSContext`、`getCurrentRLSAuthContext`、さらにガードデコレーターである `@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、`@RequirePermission`、`@RequireAdmin`、`@RlsProtected`、および `RlsGuardError` が提供されています。以下に示す高レベルのアプリケーションラッパー（`createRlsInvocationWrapper`、Redis の `permVer` 強制、`touchUserActivity` フラッシャー）は、各自のアプリケーション認証パッケージ内で組み合わせて構築するリファレンスアーキテクチャです。
:::

前述の認証レイヤーは**呼び出し**を制御します。`@kysera/rls` は**行**を制御します。これらは同じアイデンティティ（ユーザーの `AuthContext`）を使用し、Netron の呼び出しラッパーから @kysera RLS の AsyncLocalStorage スコープへとブリッジされます。

このページでは、ラッパー、ポリシーの記述形式、およびラッパーのホットパスを共有するリクエストごとのパーミッションバージョン（`permVer`）の強制について説明します。

## 共有ラッパー {#the-shared-wrapper}

フリート内のすべてのバックエンド（例: `main`、`accounting`、`storage`、`messaging`、`analytics`）は、`@yourorg/auth-utils` から同じ `createRlsInvocationWrapper` を組み込みます。このラッパーは、認証済みのすべての RPC で以下の **4 つ**の処理を実行します。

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

`deferredPermVerRedis` 参照は、DI コンテナーから Redis を解決できるようになった段階で `afterCreate` 内で設定されます。この同一の基盤クライアントが、`permVer` のルックアップとアクティビティ更新のシンクの両方を兼ねます。

### ユーザーアクティビティ {#user-activity}

`touchUserActivity` ヘルパーは、アトミックな `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` を実行します。これにより、5 つのバックエンド全体のリクエスト量に関わらず、ユーザーごとの Redis 書き込みは 60 秒間に最大 1 回に抑えられます。`main` にある専用の `UserActivityFlusherService` が 30 秒間隔で動作し、dirty 名前空間を SCAN して、`GREATEST()` でクランプされた UPDATE FROM VALUES（単調かつ冪等）により `users.last_active_at` をバッチ更新した後、キーを UNLINK します。

「ユーザーが何か操作を行った」時点から「`users.last_active_at` が進む」時点までの最悪ケースの遅延は、`windowSeconds + flushIntervalMs` ≒ 90 秒です。バックエンド間の新たな RPC トラフィックは発生せず、各バックエンドが共有の Redis 名前空間に書き込み、`main` のみが読み取ります。

## RLS ポリシー {#rls-policies}

ポリシーは、すべての SELECT / INSERT / UPDATE / DELETE の実行前にプラグイン内部で動作するテーブル単位の allow/deny/filter です。`defineRLSSchema`、`allow`、`deny`、`filter` ビルダーは実際の `@kysera/rls` API であり、`@omnitron-dev/titan-database/rls` から再エクスポートされています。条件関数は `PolicyEvaluationContext` を受け取ります。アイデンティティには `ctx.auth` を、評価対象のレコードには `ctx.row`（読み取り／更新／削除時）または `ctx.data`（作成時）を使用します。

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

`ctx.auth`（`RLSAuthContext`）には `userId`、`roles`、`permissions`、`tenantId`、`attributes`、`isSystem` が含まれます。ブリッジはアプリケーションの `AuthContext` からこれらを設定するため、データベースレイヤーは呼び出し側のゲートが検証するのと同じアイデンティティを参照できます。

## STRICT と PERMISSIVE のプラグイン階層 {#strict-vs-permissive-plugin-tiers}

従来のように単一のプラグインインスタンスで `allowUnfilteredQueries: true` を設定すると、RLS は単なる助言的なヒントに弱体化してしまいます。そのため、2 つのプラグインインスタンスを用いてスキーマを 2 つの階層に分割しています。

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

| 階層 | テーブル | 動作 |
|------|----------|------|
| STRICT | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 認証コンテキストなしのクエリは 0 行または拒否。`'system'` のエスケープハッチあり。 |
| PERMISSIVE | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 匿名の公開読み取りが機能します。認証済み呼び出し元にはポリシーが適用されます。 |

マイグレーション、バックグラウンドワーカー、および明示的なサービス層トランザクション向けの正当なエスケープ手段として、すべてのポリシーに `'system'` の skipFor が組み込まれています。

## permVer カウンター {#permver-counter}

`perm-v:{userId}` Redis キーは、ユーザーの実効パーミッションセットを変更するすべてのコードパスによってインクリメントされます。

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

インクリメント箇所（本番環境）:

| 変更内容 | 呼び出し元 |
|----------|------------|
| プラットフォームロールの変更（`adminUpdateRole`） | `UsersService.adminUpdateRole` |
| ユーザーごとのプラットフォームオーバーライドの付与 / 剥奪 | `UserPermissionService.{grant,revoke,replaceAll}` |
| 従業員ごとの組織オーバーライドの付与 / 剥奪 | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 組織所有権の強制移譲 | `OrganizationsService.forceTransferOwnership` |

JWT は `pv` クレームにこのスナップショットを保持します。各バックエンドの呼び出しラッパーはすべての呼び出しでライブカウンターを参照し、不一致の場合は `PERMISSION_VERSION_STALE`（401）を返します。これによりクライアントのリフレッシュ処理が最新のセットを持つ新しい JWT を発行します。

## Redis フェイルオープン {#redis-fail-open}

`permVer` チェックはベストエフォートで動作します。GET 時の Redis 障害では `auth.session.fail_open`（MED-2）と同様に、`auth.permver.fail_open` ログタグを出力してフェイルオープンします。データベース側のセッション失効（session-revoke）パスが引き続き信頼できる強制停止手段（kill switch）となります。

## 関連項目 {#see-also}

- [ユーザーごとのオーバーライド](./overrides.md) — インクリメントのトリガーとなる操作について。
- [監査証跡](./audit-trail.md) — すべてのインクリメントは、それを引き起こした変更とともに監査ログに記録されます。
- `@kysera/rls` アップストリームドキュメント — 上記のブリッジ以外のスキーマ作成の詳細について。
