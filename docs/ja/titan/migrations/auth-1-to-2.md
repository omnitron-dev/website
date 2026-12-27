---
sidebar_position: 50
id: "ja/titan/migrations/auth-1-to-2"
slug: "/ja/docs/titan/migrations/auth-1-to-2"
title: "Auth v1 → v2 移行ガイド"
description: "アプリケーションを計画中の認可モデルへ移行するための設計提案です。"
locale: "ja"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# 移行ガイド: Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="設計 RFC"}
この移行計画は、[認証と認可](../../auth/index.md)で解説されている計画中の認可スタックに付随するものです。統合パーミッションエンジン、`pv` クレーム、および RLS ブリッジはいずれも目標とする構成であり、現在の Omnitron ビルドで実際に展開されている変更ではありません。以下の手順は、このスタックを採用するプラットフォームチームへ引き渡すアップグレード規約としてお取り扱いください。
:::

Auth のサーフェスには、統合パーミッションエンジン、デコレーターファサード、ユーザーごとのオーバーライド、ライブの `permVer` 伝播、およびより厳格な RLS 階層化が導入されました。ワイヤーレベルの JWT 形式には新しいクレーム（`pv`）が 1 つ追加されており、それ以外の部分は後方互換性が保たれているか、codemod による自動変換が可能です。

このページでは、統合前のサーフェスからアップグレードする既存アプリケーションにおける呼び出し側の変更点を一覧で説明します。

## 概要（TL;DR） {#tldr}

| 変更前                                                          | 変更後                                                                             |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})`             | `@RequirePlatformPermission('admin.users.list')`                                   |
| サービスメソッドの `this.requirePermission(actor, orgId, 'shops.create')` | （段階的に）RPC 側で `@RequireOrgPermission('org.shops.create')` を指定し、サービス層のガードは多層防御として維持 |
| フロントエンドの `user.platformRole === 'admin'`                  | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">`           |
| フロントエンドの `<RoleGuard roles={['admin','superadmin']}>`     | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>`             |
| 3 ファイルにおけるインラインの `ADMIN_ROLES = ['admin','superadmin']` | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'`                   |

## パーミッション文字列 {#permission-strings}

パーミッションキー自体は変更されていません。キーの集合が拡張され（新規エントリ: `admin.users.permissions`、`admin.orgs.*`、`admin.security.impersonate`、および `org.*` レジストリ全体）、従来のキーも引き続き機能します。マッチャーはすべてのスコープで一貫した動作をするようになり、ワイルドカード（`admin.*`）や階層的なプレフィックス付与（`admin.users` が `admin.users.ban` を許可する）がプラットフォーム側と組織（org）側の両方で同一に動作します。

## デコレーターファサード {#decorator-façades}

`@RequirePlatformPermission` および `@RequireOrgPermission` デコレーターは次のようにコンパイルされます。

| デコレーター                                  | 内部実装                                                     |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)`               | `@Public({auth:{permissions:[p]}})`                          |
| `@RequirePlatformPermission(p, { roles })`    | `@Public({auth:{permissions:[p], roles}})`                   |
| `@RequireOrgPermission(p)`                    | `@Public({auth:{policies:[org-permission:p:default]}})`      |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])`            | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)`  | OR 複合条件（platform || org）                               |

移行は機械的に行えます。あらかじめ用意されている codemod（`scripts/migrate-auth-decorators.mjs`）が両方のパターンを処理します。あるいは、`@Public({ auth: { ` を grep で検索して手動で書き換えることも可能です。圧倒的に多いのはプラットフォーム側のバリアントです。

## `permVer` JWT クレーム {#permver-jwt-claim}

アクセストークンにクレームが 1 つ追加されました。

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

`pv` をチェック**しない**検証器は引き続き動作し、このフィールドは無視されます。`@yourorg/auth-utils` の `createRlsInvocationWrapper` を利用する検証器では、`permVerRedis` クライアントを渡すだけで、標準機能として `pv` の強制検証が行われます。

クライアント側のハンドラーは、`PERMISSION_VERSION_STALE`（401）を `TOKEN_EXPIRED` と同様に扱い、リフレッシュフローを起動して呼び出しをリトライする必要があります。標準的な実装では、Netron RPC ラッパーにある既存の 401 時リフレッシュロジックに 3 行を追加します。

## ユーザーごとのパーミッションオーバーライド {#per-user-permission-overrides}

新しいサーフェスであるため、既存のアプリケーションでの移行作業は不要です。オーバーライドの採用は純粋な追加作業となります。関連する要素は次のとおりです。

- DB: `users.customPermissions: jsonb`（マイグレーション 045）。
- サービス: `UserPermissionService.{grant, revoke, replaceAll, list}`。
- RPC: `UsersService` 上の `adminListUserPermissions` / `adminGrantUserPermission` / `adminRevokeUserPermission` / `adminSetUserPermissions`（`admin.users.permissions` でゲート制御）。
- 組織スコープでも `EmployeePermissionService` を介して `employees.customPermissions` に同一の構成が用意されています。

実行時の動作の詳細については、[ユーザーごとのオーバーライド](../../auth/overrides.md)を参照してください。

## RLS プラグインの分割 {#rls-plugin-split}

修正前の単一の `rlsPlugin({ allowUnfilteredQueries: true, requireContext: false })` は、次の 2 つのプラグインインスタンスに置き換えられます。

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

アプリケーションに、認証済みコンテキストなしで STRICT テーブル（`audit_logs`、`platform_roles`、`users`、`user_sessions`、`organization_roles`）にアクセスするバックグラウンドワーカーやスクリプトがある場合は、必ず `'system'` ロールコンテキストに入る必要があります。コンテキスト欠落による従来の暗黙的なバイパスは廃止されました。

ブリッジの規約および `'system'` エスケープハッチについては、[RLS ブリッジ](../../auth/rls-bridge.md)を参照してください。

## フロントエンド {#frontend}

プレゼンテーション層のゲートは 2 つのプリミティブに分割されました。

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

`/admin` セクションのゲートは最も影響の大きい移行箇所でした。以前は `['admin','superadmin']` のロールセットがハードコードされており、`moderator` や `security` が締め出されていましたが、現在は一般的な管理者パーミッションの `anyOf` を指定した `PermissionGuard` により、管理者ケーパビリティを少なくとも 1 つ保持するすべての階層にセクションが開放されます。

## DTO — 削除されたアクターフィールド {#dtos--removed-actor-fields}

すべての `admin*` RPC DTO から `adminId: string` フィールドが削除されました。`getProfile` / `getProfileByUsername` / `getFollowers` / `getFollowing` の `viewerId` も同様に削除されています。サーバーは検証済み JWT から `actorId()` を通じてアクターを導出するため、クライアントが別の管理者として振る舞っていると主張する方法はなくなりました。

クライアントがこれらのフィールドを送信していた場合、新しい DTO は zod 境界でそれらを拒否します。呼び出し側から該当フィールドを削除してください。

## 簡易動作確認 {#quick-sanity-check}

アップグレード後、すべてのバックエンドは以下を満たしている必要があります。

1. エラーなしで omnitron 経由で起動すること。
2. `/health` で `HTTP 200` を返すこと。
3. 最初の認証済み呼び出しで、何も出力しない（正常系）、または Redis に到達できない場合は `auth.session.fail_open`（MED-2 テレメトリタグ）というログエントリを出力すること。

ロールが変更された瞬間に `PERMISSION_VERSION_STALE`（401）が返されるのが新しい標準動作であり、クライアントのリフレッシュトークンフローがこれを透過的に処理します。
