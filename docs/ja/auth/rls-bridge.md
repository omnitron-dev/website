---
sidebar_position: 4
id: "ja/auth/rls-bridge"
slug: "/ja/docs/auth/rls-bridge"
title: "RLS ブリッジ"
description: "アプリケーションの権限を PostgreSQL の行レベルセキュリティ（RLS）ポリシーへ引き継ぐための設計提案です。"
locale: "ja"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# RLS ブリッジ {#rls-bridge}

:::caution{title="設計 RFC"}
ここで説明する RLS ブリッジのスタック（ラッパー、`permVer` の強制、汎用ポリシープロジェクション）は計画中のアーキテクチャであり、現在の Omnitron にはまだ実装されていません。コード抜粋は、独自の auth-utils パッケージに実装する際のリファレンス形状として扱ってください。
:::

上記の認証レイヤーは**呼び出し**を制御し、`@kysera/rls` は**行**を制御します。両者は同じ ID（ユーザーの `AuthContext`）を使用し、Netron の呼び出しラッパーから @kysera RLS の AsyncLocalStorage スコープへとブリッジされます。

このページでは、ラッパー、ポリシー定義の形式、およびラッパーのホットパスを共有するリクエスト単位の権限バージョン（`permVer`）の強制について説明します。

## 共有ラッパー {#the-shared-wrapper}

フリート内のすべてのバックエンド（例: `main`、`accounting`、`storage`、`messaging`、`analytics`）は、`@yourorg/auth-utils` の同じ `createRlsInvocationWrapper` を組み込みます。このラッパーは、認証済みのすべての RPC において **4 つ**の処理を実行します。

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

`bootstrap.ts` 内:

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

`deferredPermVerRedis` 参照には、DI コンテナから Redis を解決できるようになったタイミングで `afterCreate` 内で値が設定されます。同じ基盤クライアントが、permVer の参照先とアクティビティ更新のシンクの両方を兼ねます。

### ユーザーアクティビティ {#user-activity}

`touchUserActivity` ヘルパーは、アトミックな `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` を実行します。これにより、5 つのバックエンド全体のリクエスト量にかかわらず、ユーザーあたり 60 秒間に最大 1 回の Redis 書き込みに抑えられます。`main` 内の専用 `UserActivityFlusherService` が 30 秒間隔で実行され、dirty 名前空間を SCAN し、`GREATEST()` でクランプした UPDATE FROM VALUES（単調かつ冪等）で `users.last_active_at` をバッチ更新してから、キーを UNLINK します。

「ユーザーが何か操作してから `users.last_active_at` が更新されるまで」の最悪遅延は `windowSeconds + flushIntervalMs` ≈ 90 秒です。バックエンド間の新たな RPC トラフィックは発生せず、各バックエンドが共有の Redis 名前空間に書き込み、`main` のみが読み取ります。

## RLS ポリシー {#rls-policies}

ポリシーは、すべての SELECT / INSERT / UPDATE / DELETE の前にプラグイン内で実行されるテーブル単位の allow / deny / filter です。`defineRLSSchema`、`allow`、`deny`、`filter` ビルダーは、`@omnitron-dev/titan-database/rls` から再エクスポートされる実際の `@kysera/rls` API です。条件関数は `PolicyEvaluationContext` を受け取ります。ID 情報には `ctx.auth` を、評価対象のレコードには `ctx.row`（読み取り／更新／削除）または `ctx.data`（作成）を使用します。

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

`ctx.auth`（`RLSAuthContext`）には `userId`、`roles`、`permissions`、`tenantId`、`attributes`、および `isSystem` が含まれます。ブリッジがアプリケーションの `AuthContext` からこれらを設定するため、DB レイヤーは呼び出し側のゲートが検証するのと同じ ID を参照できます。

## STRICT ティアと PERMISSIVE ティアのプラグイン構成 {#strict-vs-permissive-plugin-tiers}

`allowUnfilteredQueries: true` を設定した単一のプラグインインスタンスでは、従来 RLS が単なる推奨ヒントに留まってしまいます。そのため、2 つのプラグインインスタンスによってスキーマを 2 つのティアに分割します。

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

| ティア      | テーブル                                                                       | 動作                                                                         |
|-------------|--------------------------------------------------------------------------------|------------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 認証コンテキストなしのクエリ → 0 行返却 / 拒否。`'system'` のエスケープハッチあり。 |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 匿名の公開読み取りが可能。認証済みの呼び出し元にはポリシーが適用されます。         |

マイグレーション、バックグラウンドワーカー、および明示的なサービス層トランザクションのための正当なエスケープ手段として、すべてのポリシーに `'system'` の skipFor が組み込まれています。

## permVer カウンター {#permver-counter}

`perm-v:{userId}` Redis キーは、ユーザーの実効権限セットを変更する任意のコードパスによってインクリメントされます。

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

インクリメント箇所（本番環境）:

| 変更内容                                              | 呼び出し元                                            |
|-------------------------------------------------------|-------------------------------------------------------|
| プラットフォームロールの変更（`adminUpdateRole`）     | `UsersService.adminUpdateRole`                        |
| ユーザー単位のプラットフォームオーバーライド付与 / 剥奪 | `UserPermissionService.{grant,revoke,replaceAll}`     |
| 従業員単位の組織オーバーライド付与 / 剥奪             | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 組織所有権の強制移譲                                  | `OrganizationsService.forceTransferOwnership`         |

JWT は `pv` クレームにスナップショットを保持します。すべてのバックエンドの呼び出しラッパーは、呼び出しごとにライブカウンターを参照し、不一致の場合は `PERMISSION_VERSION_STALE`（401）を返します。これによりクライアントのリフレッシュ処理が最新の権限セットを持つ新しい JWT を発行します。

## Redis フェイルオープン {#redis-fail-open}

permVer チェックはベストエフォートであり、GET 時に Redis 障害が発生した場合は、`auth.session.fail_open`（MED-2）と同様に `auth.permver.fail_open` ログタグを出力してフェイルオープンします。DB 側のセッション失効パスが引き続き信頼できる最終的なキルスイッチとなります。

## 関連項目 {#see-also}

- [ユーザー単位のオーバーライド](./overrides.md) — インクリメントのトリガーとなる操作について。
- [監査証跡](./audit-trail.md) — すべてのインクリメントは、それを引き起こした変更とともに監査ログに記録されます。
- `@kysera/rls` の公式ドキュメント — 上記のブリッジを超えたスキーマ定義の詳細。
