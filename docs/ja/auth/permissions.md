---
sidebar_position: 1
id: "ja/auth/permissions"
slug: "/ja/docs/auth/permissions"
title: "権限"
description: "共有アクセスコアで権限パターンがどのように照合されるか、またアプリケーションがその結果をどこで適用する必要があるかを確認します。"
locale: "ja"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# 権限 {#permissions}

権限の照合は[共有アクセスコア](./access-policy.md)に実装されています。
Netron の `@Auth({ permissions })` は**明示的（explicit）**照合を使用します。アプリケーションポリシーでは、`access/permissions` のデフォルトである**階層的（hierarchical）**照合を選択できます。
このページの例ではトランスポートゲートとアプリケーションカタログについて説明しています。supervisor のオペレーターロールは引き続き別個のポリシーとして扱われます。

## 文法 {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| トークン | 例 | 備考 |
|---|---|---|
| `scope` | `admin`, `site`, `commerce`, `org` | トップレベルのドメイン |
| `resource` | `users`, `shops`, `employees` | スコープ内のエンティティ |
| `action` | `list`, `view`, `create`, `edit`, `delete` | リソースに対する操作 |
| `sub` | `own`, `assigned` | オプションの限定修飾（例: `posts.edit.own`） |

アプリケーションが所有するレジストリのキーの例は以下のとおりです。

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## ワイルドカード {#wildcards}

ワイルドカードを付与すると、プレフィックスに一致するすべてのキーが認可されます。

| 付与された権限 | 認可される範囲 |
|---|---|
| `*` | すべてのスコープのすべての権限（オーナーロール用に予約） |
| `admin.*` | `admin.` で始まるすべてのキー（`admin.users.list`、`admin.users.ban` など） |
| `admin.users.*` | `admin.users.list`、`admin.users.ban` など |

末尾の `.*` が明示的（かつ唯一）なワイルドカード形式です。プレフィックス展開を適用するには、付与されるエントリの末尾が `.*` でなければなりません。**明示モード**では、アスタリスクのない単なるプレフィックス（`admin.users`）は完全一致するキー `admin.users` **のみ**を認可し、その配下のキーを暗黙的に付与することはありません。「この配下のすべて」を意味する場合は、必ず `.*` を明記してください。

## 組み合わせ {#composition}

`@Auth({permissions})` に 2 つの権限を指定したメソッドでは、デフォルトでその*両方*が必要になります。

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

*いずれか一方（either-of）*のセマンティクスが必要な場合は、`BuiltInPolicies.requireAnyPermission` を `PolicyEngine` に登録し、生成された名前で参照します。`@Auth` の `policies` フィールドにはポリシーの**名前文字列**（またはそれらを組み合わせた `{ all } / { any }` / `and|or|not` 式）を指定し、インラインのポリシーオブジェクトは決して渡さないでください。

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

より高度な組み合わせ（and / or / not、時間帯、MFA ゲート）については、[ABAC 条件](./abac-conditions.md)を参照してください。

## マッチャー {#matcher}

`permissionMatches(granted, required)` は次のいずれかの場合に true を返します。

1. `granted === '*'`（完全ワイルドカード）
2. `granted === required`（完全一致）
3. `granted` の末尾が `.*` であり、`required` がそのプレフィックスで始まる場合（例: `admin.users.*` は `admin.users.ban` をカバーします）

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

このマッチャーは [`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)（`netron/auth/utils.ts`）に配置されています。`hasPermission(grantedPermissions, required)` は、付与された権限のセット全体に対してこのマッチャーを適用します（付与されたいずれかのエントリが `required` をカバーしている場合に true を返します）。`@Auth({ permissions })` では指定された権限の**すべて**が必要となり、それぞれがこのマッチャーを通じて解決されます。

## スコープ {#scopes}

標準で 2 つのスコープが用意されています。どちらもマッチャー、レジストリ形状、およびオーバーライド機構を共有しており、権限の付与先（保存場所）のみが異なります。

| スコープ | 保存場所 | デコレーター |
|---|---|---|
| `platform` | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)` |
| `org` | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)` |

組織（org）スコープのデコレーターは `OrgIdResolver` を受け取るため、呼び出しの引数から抽出された特定の組織に対して単一の権限を適用できます。

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## バリデーション {#validation}

ロール定義で参照されるすべての権限キーは、書き込み時にレジストリに対して検証されます。

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

`createRole` / `updateRole` は、不明なキーが 1 つでも含まれているとミューテーション全体を拒否します。レジストリが信頼できる唯一の情報源（source of truth）であり、タイプミスが永続化層に到達することはありません。

## 関連項目 {#see-also}

- [ユーザーごとのオーバーライド](./overrides.md) — ロールを変更することなく、単一のユーザーに追加の権限を付与します。
- [ABAC 条件](./abac-conditions.md) — 権限以外のゲート（時間帯、MFA、IP）。
- [メンタルモデル](./mental-model.md) — 各レイヤーがどのように組み合わされるかを解説します。
