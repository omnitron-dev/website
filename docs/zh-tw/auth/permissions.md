---
sidebar_position: 1
id: "zh-tw/auth/permissions"
slug: "/zh-tw/docs/auth/permissions"
title: "權限"
description: "了解共享存取核心如何比對權限模式，以及應用程式必須在何處強制執行比對結果。"
locale: "zh-tw"
canonicalId: "auth/permissions"
canonicalSha256: "371150379e38a1c6"
---

# 權限 {#permissions}

權限比對實作於[共享存取核心](./access-policy.md)。
Netron 的 `@Auth({ permissions })` 使用**明確（explicit）**比對；應用程式原則則可選擇
**階層式（hierarchical）**比對，這也是 `access/permissions` 的預設模式。
本頁範例說明傳輸閘門與應用程式目錄；
監管者（supervisor）的操作員角色則維持為獨立的原則。

## 語法 {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| 語彙記號    | 範例                                      | 說明                                          |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | 頂層網域                                      |
| `resource`  | `users`, `shops`, `employees`             | 該範圍內的實體                                |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| 對資源執行的動詞                              |
| `sub`       | `own`, `assigned`                         | 選用的細分限定（例如 `posts.edit.own`）       |

應用程式自有登錄表（registry）的鍵值範例：

```
admin.users.list
admin.users.ban
admin.users.permissions
admin.orgs.recovery
site.posts.edit.own
org.shops.create
org.employees.invite
```

## 萬用字元 {#wildcards}

授予萬用字元會授權所有符合該前綴的鍵值。

| 已授予               | 授權範圍                                                            |
|----------------------|---------------------------------------------------------------------|
| `*`                  | 所有範圍內的所有權限（保留給擁有者角色）                            |
| `admin.*`            | 所有以 `admin.` 開頭的鍵值（`admin.users.list`、`admin.users.ban` 等） |
| `admin.users.*`      | `admin.users.list`、`admin.users.ban` 等                            |

結尾的 `.*` 是明確（且唯一）的萬用字元格式：
已授予項目必須以 `.*` 結尾，才會套用前綴展開。
在**明確模式**下，不帶星號的純前綴（`admin.users`）**只會**授權
完全相符的鍵值 `admin.users`——不會隱含授予
其底下的其他鍵值。當您想表示「此路徑底下的所有項目」時，
請完整寫出 `.*`。

## 組合 {#composition}

在 `@Auth({permissions})` 中列出兩個權限的方法，
預設會要求*同時具備兩者*：

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

若要達成*任一符合*的語意，請在 `PolicyEngine` 上註冊
`BuiltInPolicies.requireAnyPermission`，並透過其產生的名稱來參照。
`@Auth` 的 `policies` 欄位接受的是原則**名稱字串**（或其構成的
`{ all } / { any }` / `and|or|not` 運算式），
絕對不接受內嵌的原則物件：

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

請參閱 [ABAC 條件](./abac-conditions.md)，了解更豐富的
組合方式（and / or / not、時段、MFA 閘門）。

## 比對器 {#matcher}

`permissionMatches(granted, required)` 在以下情況會回傳 true：

1. `granted === '*'`（完整萬用字元）
2. `granted === required`（完全比對）
3. `granted` 以 `.*` 結尾，且 `required` 以該前綴開頭
   （例如 `admin.users.*` 涵蓋 `admin.users.ban`）

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

此比對器位於
[`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)
（`netron/auth/utils.ts`）。`hasPermission(grantedPermissions, required)`
會將其套用至已授予的權限集合（只要有任何已授予項目
涵蓋 `required` 即回傳 true）。`@Auth({ permissions })` 則要求**所有**
列出的權限都必須滿足，且每一項都會透過這個比對器進行解析。

## 範圍 {#scopes}

系統開箱即內建兩種範圍；兩者共用相同的比對器、
登錄表結構以及覆寫機制——唯一的差異在於
授權資料的儲存位置。

| 範圍        | 儲存位置                                       | 裝飾器                            |
|-------------|------------------------------------------------|-----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions` | `@RequirePlatformPermission(p)`   |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`        |

組織範圍（`org`）的裝飾器可接受一個 `OrgIdResolver`，讓單一
權限套用於從呼叫引數中擷取出的
特定組織：

```ts
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## 驗證 {#validation}

角色定義中參照的每一個權限鍵值，
都會在寫入時依據登錄表進行驗證：

```ts
isValidPermissionKey('admin.users.ban', PLATFORM_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   PLATFORM_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', PLATFORM_PERMISSIONS) // false — typo refused
```

只要出現任何未知的鍵值，`createRole` / `updateRole` 就會拒絕整筆變更——
登錄表是唯一的真實來源，拼寫錯誤
絕不會進入持久層。

## 延伸閱讀 {#see-also}

- [個別使用者覆寫](./overrides.md) — 在不提升單一使用者角色的情況下，
  為其附加額外授權。
- [ABAC 條件](./abac-conditions.md) — 非權限類型的閘門
  （時間區間、MFA、IP）。
- [心智模型](./mental-model.md) — 各層級如何組合運作。
