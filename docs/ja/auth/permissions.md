---
sidebar_position: 1
id: "ja/auth/permissions"
slug: "/ja/docs/auth/permissions"
title: "パーミッション"
description: "共有アクセスコアにおけるパーミッションパターンのマッチング方法と、アプリケーション側で結果を強制適用する必要がある箇所を確認します。"
locale: "ja"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# パーミッション {#permissions}

パーミッションのマッチングは [共有アクセスコア](./access-policy.md) に実装されています。
Netron の `@Auth({ permissions })` は**明示的（explicit）**マッチングを使用します。アプリケーションポリシーでは、`access/permissions` のデフォルトである**階層的（hierarchical）**マッチングを選択できます。
このページの例ではトランスポートゲートとアプリケーションカタログについて説明します。スーパーバイザーのオペレーターロールは引き続き別個のポリシーとして扱われます。

## 文法 {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| トークン    | 例                                        | 備考                                                |
|-------------|-------------------------------------------|-----------------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | トップレベルのドメイン                              |
| `resource`  | `users`, `shops`, `employees`             | スコープ内のエンティティ                            |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| リソースに対する操作                                |
| `sub`       | `own`, `assigned`                         | オプションの細分化（例: `posts.edit.own`）          |

アプリケーション所有のレジストリにおけるキーの例：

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

ワイルドカードを付与すると、そのプレフィックスに一致するすべてのキーが認可されます。

| 付与される権限       | 認可される対象                                                                 |
|----------------------|--------------------------------------------------------------------------------|
| `*`                  | すべてのスコープにおけるすべてのパーミッション（オーナーロール用に予約）       |
| `admin.*`            | `admin.` で始まるすべてのキー（`admin.users.list`、`admin.users.ban` など）    |
| `admin.users.*`      | `admin.users.list`、`admin.users.ban` など                                     |

末尾の `.*` は明示的な（そして唯一の）ワイルドカード形式です。プレフィックス展開を適用するには、付与されるエントリが `.*` で終わっている必要があります。**明示的モード**では、アスタリスクなしのプレフィックスのみ（`admin.users`）を指定しても、完全一致するキー `admin.users` **のみ**が認可され、その配下のキーが暗黙的に付与されることはありません。「この配下のすべて」を意味する場合は、必ず `.*` を明記してください。

## 合成 {#composition}

`@Auth({permissions})` に 2 つのパーミッションを列挙したメソッドは、デフォルトで*両方*を要求します：

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

*いずれか一方（either-of）*のセマンティクスが必要な場合は、`PolicyEngine` に `BuiltInPolicies.requireAnyPermission` を登録し、生成された名前で参照します。`@Auth` の `policies` フィールドには、ポリシーの**名前文字列**（またはそれらの `{ all } / { any }` や `and|or|not` 式）を指定します。インラインのポリシーオブジェクトは指定できません：

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

より高度な合成（and / or / not、時間帯、MFA ゲート）については、[ABAC 条件](./abac-conditions.md) を参照してください。

## マッチャー {#matcher}

`permissionMatches(granted, required)` は、次のいずれかの場合に true を返します：

1. `granted === '*'`（完全ワイルドカード）
2. `granted === required`（完全一致）
3. `granted` が `.*` で終わり、かつ `required` がそのプレフィックスで始まる場合
   （例: `admin.users.*` は `admin.users.ban` をカバーします）

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

このマッチャーは
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
（`netron/auth/utils.ts`）にあります。`hasPermission(grantedPermissions, required)`
は、付与されたパーミッションのセット全体に対してこのマッチャーを適用します（付与されたエントリのいずれかが
`required` をカバーしている場合に true となります）。`@Auth({ permissions })` は列挙されたパーミッションの**すべて**を要求し、それぞれがこのマッチャーによって解決されます。

## スコープ {#scopes}

:::caution{title="アプリケーション所有のパターン"}
`@omnitron-dev/access` と `@omnitron-dev/titan` が提供するのは、パーミッションマッチャー（`permissionMatches`、`hasPermission`、`isValidPermissionKey`）および Netron の `@Auth({ permissions, policies })` ゲートです。スコープ固有のデコレーター（`@RequirePlatformPermission`、`@RequireOrgPermission`）、ロールテーブル、カタログ定数（`PLATFORM_PERMISSIONS`）は、これらのプリミティブの上に定義する**アプリケーション層のパターン**であり、パッケージに組み込まれたエクスポートではありません。
:::

一般的なマルチテナント構成では、同じマッチャー、レジストリ形式、オーバーライド機構を共有しつつ、それぞれの権限付与の保存場所だけが異なる 2 つのアプリケーションスコープを定義します：

| スコープ    | 一般的なアプリケーションの保存先                    | カスタムデコレーターの例         |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

アプリケーションで組織（org）スコープのデコレーターを実装する場合は、`OrgIdResolver` を受け取るようにして、1 つのパーミッションキーが呼び出しの引数から抽出された組織にスコープされるようにします：

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## バリデーション {#validation}

アプリケーションのロール変更（ミューテーション）で参照されるすべてのパーミッションキーについて、`@omnitron-dev/access/permissions` の `isValidPermissionKey` を使用してアプリケーションのカタログと照合してバリデーションを行います：

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

不明なキーが 1 つでも含まれている場合は、アプリケーションサービス内でロール作成またはロール更新のミューテーション全体を拒否してください。カタログを信頼できる唯一の情報源（Source of Truth）とすることで、タイプミスが永続化層に到達するのを防ぎます。

## 関連項目 {#see-also}

- [ユーザーごとのオーバーライド](./overrides.md) — ロールを昇格させずに単一ユーザーへ権限を追加付与する方法。
- [ABAC 条件](./abac-conditions.md) — パーミッション以外のゲート（時間帯、MFA、IP）。
- [メンタルモデル](./mental-model.md) — 各レイヤーがどのように組み合わさるか。
