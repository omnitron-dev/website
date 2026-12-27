---
sidebar_position: 2
id: "ja/auth/overrides"
slug: "/ja/docs/auth/overrides"
title: "ユーザーごとのオーバーライド"
description: "ロールのデフォルト権限に加えて個別の権限を付与または拒否するための設計案。"
locale: "ja"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# ユーザーごとのオーバーライド {#per-user-overrides}

:::caution{title="設計 RFC"}
ロールのデフォルト権限に重ねて適用するユーザーごとの権限オーバーライドは、計画中の認可スタックの一部です。現在の Omnitron では `(user, role)` のみを保存しており、以下のオーバーライドテーブルとマージルールは目標とする設計です。
:::

ユーザーの**有効な権限セット**は、次の和集合になります。

1. ユーザーが保持するすべてのロールのデフォルト権限、および
2. ユーザーに直接付与された任意の**カスタム権限**。

オーバーライドレイヤーは厳密に加算的であり、オーバーライドできるのは追加のみです。ロール由来の権限を削除するには、個々のエントリを否定するのではなく、ユーザーのロールを変更してください。これにより、「解決（resolve）」パスは予期しない減算セマンティクスのない単一の和集合演算に保たれます。

## オーバーライドが存在する理由 {#why-overrides-exist}

オーバーライドがない場合、1 人のモデレーターに単一の追加機能（たとえば `admin.security.alerts`）を付与する唯一の方法は、`admin.security.*` の全権限を含む `security` ティアに昇格させることになってしまいます。オーバーライドを使うことで、副作用なしに、より限定された意図を表現できます。

## 2 つのスコープ、同一の形状 {#two-scopes-identical-shape}

| スコープ | ストレージカラム | サービス |
|----------|---------------------------------------------|------------------------------------------|
| プラットフォーム | `users.customPermissions: string[]` | `UserPermissionService` |
| 組織 | `employees.customPermissions: string[]` | `EmployeePermissionService` |

各サービスは同じ 3 つの操作を公開しています。

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

すべてのミューテーションは、次の 3 つの処理をアトミックに実行します。

1. 正規のレジストリ（`isValidPlatformPermission` / `isValidOrgPermission`）に対して権限キーを**検証**します。タイプミスは拒否されます。
2. **監査ログ行を書き込みます**（`actorType: 'admin'`、`targetType: 'user'|'employee'`、`details: { permission }`）。
3. **対象の権限バージョンをインクリメント**し、対象ユーザーが保持するすべての有効なアクセストークンが次のリクエスト時に古い状態（stale）になるようにして、リフレッシュフローで更新後の権限セットを使って再発行されるようにします。

## 解決 {#resolution}

`auth.service.signin` / `refresh` はロール由来の権限セットとオーバーライドの両方を読み取り、その和集合を JWT に組み込みます。

```ts
const rolePerms = await rbacService.resolvePermissions(user.platformRole);
const overrides = parseUserOverrides(user.customPermissions);
const effective = rbacService.resolveEffectivePermissions(
  user.platformRole,
  overrides,
  rolePerms,
);
const accessToken = await createAccessToken(user.id, user.platformRole, effective, …);
```

組織スコープでも、`DynamicPolicyService.loadPermissions` を通じて同じ構造が適用されます。

## ライブ伝播 {#live-propagation}

権限の付与または取り消しを行うと `AuthService.bumpPermissionVersion(userId)` が実行され、Redis 内の `omni:perm-v:{userId}` カウンターがインクリメントされます。認証済みのすべての呼び出しにおいて、呼び出しラッパー（[RLS ブリッジ → permVer の強制](./rls-bridge.md)）が JWT の `pv` クレームとライブカウンターを比較します。

- 一致 → リクエストは続行されます。
- トークンのスナップショットの方が古い → `PERMISSION_VERSION_STALE`（401）。クライアントのリフレッシュトークンフローが最新の権限セットを持つ新しい JWT を発行し、元のリクエストは自動的にリトライされます。再サインインは不要です。

伝播ウィンドウの上限は RPC 1 ラウンドトリップ分です。

## 管理用 RPC サーフェス {#admin-rpc-surface}

プラットフォーム側のエンドポイントは `UsersService` に配置されており、`admin.users.permissions` によってゲートされています（レジストリで `critical` として宣言されているため、汎用的な `admin` ロールにはデフォルトで含まれず、オペレーターが明示的に付与します）。

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

組織側のエンドポイントは `Organizations` に配置されており、ロール割り当てと同じ `org.roles.assign` 権限を使用します（従業員ごとのオーバーライドは、組織内でのロール割り当てと同じ権限サーフェスに属します）。

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## 関連項目 {#see-also}

- [権限](./permissions.md) — レジストリ、文法、マッチャー。
- [RLS ブリッジ](./rls-bridge.md) — permVer カウンター + 呼び出しラッパー。
- [監査証跡](./audit-trail.md) — 各ミューテーションが記録する内容。
