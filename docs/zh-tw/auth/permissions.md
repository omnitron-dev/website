---
sidebar_position: 1
id: "zh-tw/auth/permissions"
slug: "/zh-tw/docs/auth/permissions"
title: "權限"
description: "了解權限模式如何在共用存取核心中進行比對，以及應用程式必須在何處強制執行結果。"
locale: "zh-tw"
canonicalId: "auth/permissions"
canonicalSha256: "1daaac829243e36b"
---

# 權限 {#permissions}

權限比對是在[共用存取核心](./access-policy.md)中實作的。Netron 的 `@Auth({ permissions })` 使用**明確（explicit）**比對。應用程式原則可以選擇**階層式（hierarchical）**比對，這也是 `access/permissions` 的預設模式。本頁的範例說明傳輸層閘道與應用程式目錄；監管程式的操作員角色仍屬於獨立的原則。

## 語法 {#grammar}

```
<scope>.<resource>[.<action>][.<sub>]
```

| 權杖        | 範例                                      | 說明                                          |
|-------------|-------------------------------------------|-----------------------------------------------|
| `scope`     | `admin`, `site`, `commerce`, `org`        | 頂層網域                                      |
| `resource`  | `users`, `shops`, `employees`             | 範圍內的實體                                  |
| `action`    | `list`, `view`, `create`, `edit`, `delete`| 對資源執行的動詞                              |
| `sub`       | `own`, `assigned`                         | 選用的細分項目（例如 `posts.edit.own`）       |

應用程式自有登錄檔的鍵值範例：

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

| 已授予               | 授權範圍                                                                 |
|----------------------|--------------------------------------------------------------------------|
| `*`                  | 所有範圍中的所有權限（保留給擁有者角色）                                 |
| `admin.*`            | 所有以 `admin.` 開頭的鍵值（`admin.users.list`、`admin.users.ban` 等）   |
| `admin.users.*`      | `admin.users.list`、`admin.users.ban` 等                                 |

結尾的 `.*` 是明確的（且唯一的）萬用字元形式：已授予的項目必須以 `.*` 結尾，才會套用前綴展開。在**明確模式**下，不帶星號的純前綴（`admin.users`）**僅**授權確切的鍵值 `admin.users`，不會隱含授予其底下的鍵值。當您的意思是「此階層底下的所有項目」時，請完整寫出 `.*`。

## 組合 {#composition}

在 `@Auth({permissions})` 中列出兩個權限的方法，預設要求*同時具備兩者*：

```ts
@Auth({ permissions: ['admin.orders.view', 'admin.users.view'] })
```

若要實現*任一符合（either-of）*的語意，請在 `PolicyEngine` 上註冊 `BuiltInPolicies.requireAnyPermission`，並透過其產生的名稱來參照。`@Auth` 的 `policies` 欄位接受原則**名稱字串**（或由其組成的 `{ all } / { any }` / `and|or|not` 運算式），絕不接受內嵌的原則物件：

```ts
// bootstrap
policyEngine.registerPolicy(
  BuiltInPolicies.requireAnyPermission(['admin.orders.view', 'admin.users.view']),
);

// service — the factory names itself `permission:any:admin.orders.view,admin.users.view`
@Auth({ policies: ['permission:any:admin.orders.view,admin.users.view'] })
```

如需更豐富的組合方式（and / or / not、時段、MFA 閘道），請參閱 [ABAC 條件](./abac-conditions.md)。

## 比對器 {#matcher}

當符合下列任一條件時，`permissionMatches(granted, required)` 會傳回 true：

1. `granted === '*'`（完整萬用字元）
2. `granted === required`（完全相符）
3. `granted` 以 `.*` 結尾且 `required` 以該前綴開頭（例如 `admin.users.*` 涵蓋 `admin.users.ban`）

```ts
permissionMatches('admin.*', 'admin.users.ban')          // true
permissionMatches('admin.users.*', 'admin.users.ban')    // true
permissionMatches('admin.users', 'admin.users.ban')      // false (no trailing .*)
permissionMatches('admin.users.list', 'admin.users.ban') // false
permissionMatches('admin.*', 'site.posts.create')        // false
```

此比對器位於 [`@omnitron-dev/titan/netron/auth`](../titan/netron/authentication.md)（`netron/auth/utils.ts`）。`hasPermission(grantedPermissions, required)` 會將其套用至已授予的權限集合（只要任一已授予項目涵蓋 `required` 即傳回 true）。`@Auth({ permissions })` 要求具備列出的**所有**權限，且每個權限都會透過此比對器解析。

## 範圍 {#scopes}

:::caution{title="應用程式自有的模式"}
`@omnitron-dev/access` 與 `@omnitron-dev/titan` 提供了權限比對器（`permissionMatches`、`hasPermission`、`isValidPermissionKey`）以及 Netron 的 `@Auth({ permissions, policies })` 閘道。特定範圍的裝飾器（`@RequirePlatformPermission`、`@RequireOrgPermission`）、角色資料表以及目錄常數（`PLATFORM_PERMISSIONS`）則是您在這些基本元件之上定義的**應用程式層模式**，並非預先封裝的匯出項目。
:::

常見的多租戶配置會定義兩個應用程式範圍，它們共用相同的比對器、登錄檔結構與覆寫機制，僅在各項授權的儲存位置上有所不同：

| 範圍        | 典型應用程式儲存位置                                | 自訂裝飾器範例                   |
|-------------|-----------------------------------------------------|----------------------------------|
| `platform`  | `users.platformRole` + `users.customPermissions`    | `@RequirePlatformPermission(p)`  |
| `org`       | `employees.roleIds[]` + `employees.customPermissions` | `@RequireOrgPermission(p)`     |

當您在應用程式中實作組織範圍（org-scope）的裝飾器時，請讓它接受一個 `OrgIdResolver`，使單一權限鍵值能將範圍限定於從呼叫引數中擷取出的組織：

```ts
// Example application-defined decorators (not built-in exports):
@RequireOrgPermission('org.shops.create')                          // default: args[0].organizationId
@RequireOrgPermission('org.shops.update', { argIndex: 0, field: 'orgId' })
@RequireOrgPermission('org.disputes.respond', (args) => args[0].dispute.organizationId)
```

## 驗證 {#validation}

請使用 `@omnitron-dev/access/permissions` 中的 `isValidPermissionKey`，針對您應用程式的目錄來驗證應用程式角色異動中所參照的每一個權限鍵值：

```ts
import { isValidPermissionKey } from '@omnitron-dev/access/permissions';

isValidPermissionKey('admin.users.ban', APP_PERMISSIONS) // true
isValidPermissionKey('admin.users.*',   APP_PERMISSIONS) // true (wildcard, at least one key under it)
isValidPermissionKey('admin.users.lban', APP_PERMISSIONS) // false — typo refused
```

一旦發現任何未知的鍵值，請在應用程式服務中拒絕整個角色建立或角色更新異動——目錄是唯一的真實來源，以確保錯字永遠不會寫入持久層。

## 延伸閱讀 {#see-also}

- [個別使用者覆寫](./overrides.md) — 不必提升使用者角色即可對單一使用者額外授權。
- [ABAC 條件](./abac-conditions.md) — 非權限型閘道（時間窗口、MFA、IP）。
- [心智模型](./mental-model.md) — 各層級如何組合運作。
