---
sidebar_position: 4
id: "ja/auth/rls-bridge"
slug: "/ja/docs/auth/rls-bridge"
title: "RLS ブリッジ"
description: "アプリケーションの権限を PostgreSQL の行レベルセキュリティ（RLS）ポリシーへ引き継ぐための設計提案です。"
locale: "ja"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# RLS ブリッジ {#rls-bridge}

:::caution{title="提供済みプリミティブとアプリケーションアーキテクチャの違い"}
低レベルの RLS ブリッジプリミティブは、`@omnitron-dev/titan/netron/auth` および
`@omnitron-dev/titan-database/rls` に**すでに含まれており**、
`mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、
`withSystemRLSContext`、`getCurrentRLSAuthContext` に加え、ガードデコレーターである
`@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、
`@RequirePermission`、`@RequireAdmin`、`@RlsProtected`、および `RlsGuardError`
が提供されています（注: `@RequireRlsContext({ permissions })` は `.some(...)` を用いて
権限の **ANY-of（いずれかに一致）** をチェックする点に注意してください。これは
**ALL-of（すべてに一致）** をチェックする Netron の `@Auth({ permissions })` とは異なります）。
以下に示す上位のアプリケーションラッパー（`createRlsInvocationWrapper`、Redis による
`permVer` 強制、および `touchUserActivity` フラッシャー）は、アプリケーション独自の
認証パッケージ内で組み合わせて構築するリファレンスアーキテクチャです。
:::

前述の認証レイヤーは**呼び出し（calls）**を制御します。一方、`@kysera/rls` は
**行（rows）**を制御します。両者は同じ ID（ユーザーの `AuthContext`）を使用しており、
Netron の呼び出しラッパーから @kysera RLS の AsyncLocalStorage スコープへと
ブリッジされます。

このページでは、ラッパー、ポリシーの記述形式、およびラッパーのホットパスを共有する
リクエスト単位の権限バージョン（`permVer`）の強制について説明します。

## 共有ラッパー {#the-shared-wrapper}

フリート内のすべてのバックエンド（例: `main`、`accounting`、`storage`、
`messaging`、`analytics`）は、`@yourorg/auth-utils` から同じ
`createRlsInvocationWrapper` を組み込みます。このラッパーは、認証済みの
すべての RPC に対して **4 つ**の処理を実行します。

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

`deferredPermVerRedis` 参照は、DI コンテナから Redis を解決できるようになった
`afterCreate` 内で設定されます。この同じ基盤クライアントが、permVer のルックアップと
アクティビティ更新（activity-touch）の書き込み先の両方を兼ねます。

### ユーザーアクティビティ {#user-activity}

`touchUserActivity` ヘルパーは、アトミックな
`SET omni:activity:dirty:{userId} <iso-now> NX EX 60` を実行します。これにより、
5 つのバックエンド全体のリクエスト量にかかわらず、ユーザーあたり 60 秒間に最大 1 回しか
Redis への書き込みが発生しません。`main` 内の専用の
`UserActivityFlusherService` が 30 秒間隔で実行され、ダーティ名前空間を SCAN し、
`GREATEST()` でクランプされた UPDATE FROM VALUES を用いて
`users.last_active_at` をバッチ更新（単調増加かつべき等）した後、キーを UNLINK します。

「ユーザーが操作を行った」時点から「`users.last_active_at` が更新される」までの
最悪の遅延は、`windowSeconds + flushIntervalMs` ≈ 90 秒です。
バックエンド間の新しい RPC トラフィックは発生せず、各バックエンドが共有の Redis 名前空間に
書き込み、`main` のみが読み取ります。

## RLS ポリシー {#rls-policies}

ポリシーとは、すべての SELECT / INSERT / UPDATE / DELETE の前にプラグイン内で実行される、
テーブル単位の allow/deny/filter ルールです。`defineRLSSchema`、`allow`、`deny`、
`filter` ビルダーは実際の `@kysera/rls` API であり、`@omnitron-dev/titan-database/rls`
から再エクスポートされています。条件関数は `PolicyEvaluationContext` を受け取ります。
ID 用の `ctx.auth` と、評価対象レコード用の `ctx.row`（読み取り / 更新 / 削除）
または `ctx.data`（作成）が含まれます。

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

`ctx.auth`（`RLSAuthContext` 型）は、`userId`、`roles`、`permissions`、`tenantId`、
`attributes`、および `isSystem` を保持します。ブリッジがアプリケーションの `AuthContext`
からこれらの値を設定するため、DB レイヤーは呼び出し側のゲートがチェックするのと同じ ID を
参照できます。

## STRICT プラグイン層と PERMISSIVE プラグイン層の比較 {#strict-vs-permissive-plugin-tiers}

単一のプラグインインスタンスで `allowUnfilteredQueries: true` を設定すると、
従来 RLS は単なる参考程度のヒントに留まってしまいます。そこで、2 つのプラグインインスタンスを
使用してスキーマを 2 つの層に分割します。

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

| 層          | テーブル                                                                   | 動作                                                                     |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 認証コンテキストのないクエリは 0 行を返すか拒否されます。`'system'` によるエスケープハッチがあります。 |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 匿名の公開読み取りが機能します。認証済みの呼び出し元に対してポリシーが適用されます。 |

マイグレーション、バックグラウンドワーカー、および明示的なサービス層トランザクション向けの
正規のエスケープ手段として、すべてのポリシーに `'system'` の skipFor が組み込まれています。

## permVer カウンター {#permver-counter}

Redis キー `perm-v:{userId}` は、ユーザーの有効な権限セットを変更する
すべてのコードパスによってインクリメントされます。

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

インクリメント箇所（本番環境）:

| 変更内容                                          | 呼び出し元                                        |
|---------------------------------------------------|---------------------------------------------------|
| プラットフォームロールの変更（`adminUpdateRole`） | `UsersService.adminUpdateRole`                    |
| ユーザー単位のプラットフォームオーバーライドの付与 / 剥奪 | `UserPermissionService.{grant,revoke,replaceAll}` |
| 従業員単位の組織オーバーライドの付与 / 剥奪     | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 組織所有権の強制移譲                              | `OrganizationsService.forceTransferOwnership`     |

JWT は `pv` クレームにスナップショットを保持しています。各バックエンドの呼び出しラッパーは、
すべての呼び出し時にライブカウンターを参照します。不一致が発生した場合は
`PERMISSION_VERSION_STALE`（401）となり、クライアントのリフレッシュによって最新のセットを
含む新しい JWT が発行されます。

## Redis フェイルオープン {#redis-fail-open}

permVer チェックはベストエフォートで行われます。GET 時に Redis の障害が発生した場合は、
`auth.session.fail_open`（MED-2）と同様に、`auth.permver.fail_open` ログタグを出力して
フェイルオープンします。DB 側のセッション失効パスが引き続き信頼できるキルスイッチとして機能します。

## 関連項目 {#see-also}

- [ユーザー単位のオーバーライド](./overrides.md) — バージョンアップのトリガーとなる操作について説明しています。
- [監査証跡](./audit-trail.md) — すべてのバージョンアップは、それをトリガーした変更とともに監査ログに記録されます。
- `@kysera/rls` のアップストリームドキュメント — 上記のブリッジを超えたスキーマ記述の詳細について説明しています。
