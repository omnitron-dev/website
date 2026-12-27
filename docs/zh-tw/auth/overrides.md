---
sidebar_position: 2
id: "zh-tw/auth/overrides"
slug: "/zh-tw/docs/auth/overrides"
title: "個別使用者權限覆寫"
description: "在角色預設權限之外，針對個別權限進行授予或拒絕的設計提案。"
locale: "zh-tw"
canonicalId: "auth/overrides"
canonicalSha256: "ec1dfd6e8b4ff9d0"
---

# 個別使用者權限覆寫 {#per-user-overrides}

:::caution{title="設計 RFC"}
在角色預設權限之上疊加個別使用者的權限覆寫，是規劃中授權架構的一部分。目前的 Omnitron 僅儲存 `(user, role)`；下方的覆寫資料表與合併規則為目標設計。
:::

使用者的**有效權限集合**是以下兩者的聯集：

1. 其所持有每個角色的預設權限，以及
2. 直接授予該使用者的任何**自訂權限**。

覆寫層嚴格採用累加模式——覆寫只能「新增（ADD）」；若要移除源自角色的權限，請變更使用者的角色，而非否定單一項目。這能讓「解析」路徑保持為單純的集合聯集運算，避免出現預期之外的減法語意。

## 為何需要權限覆寫 {#why-overrides-exist}

若沒有權限覆寫機制，要為某位版主額外授予單一權限——例如 `admin.security.alerts`——唯一的方法就是將其提升至 `security` 層級，但這會同時附帶整組 `admin.security.*` 權限。覆寫機制能以更精確的範圍表達權限意圖，而不產生額外副作用。

## 兩種作用域，相同結構 {#two-scopes-identical-shape}

| 作用域 | 儲存欄位 | 服務 |
|--------|---------------------------------------------|------------------------------------------|
| 平台 | `users.customPermissions: string[]` | `UserPermissionService` |
| 組織 | `employees.customPermissions: string[]` | `EmployeePermissionService` |

每個服務都公開相同的三項操作：

```ts
service.grant(targetId, permission, actorId)
service.revoke(targetId, permission, actorId)
service.replaceAll(targetId, permissions, actorId)
```

每次變更都會以原子性方式執行三項動作：

1. **驗證**權限鍵是否符合標準註冊表（`isValidPlatformPermission` / `isValidOrgPermission`）。拼字錯誤將直接被拒絕。
2. **寫入一筆稽核日誌記錄**（`actorType: 'admin'`、`targetType: 'user'|'employee'`、`details: { permission }`）。
3. **遞增目標的權限版本**，使該使用者持有的所有現行存取權杖在下次請求時立即失效，並讓權杖重新整理流程依據更新後的集合重新簽發權杖。

## 解析機制 {#resolution}

`auth.service.signin` / `refresh` 會同時讀取源自角色的權限集合與覆寫項目，並將兩者的聯集寫入 JWT 中：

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

在組織作用域中，也透過 `DynamicPolicyService.loadPermissions` 套用相同的結構。

## 即時傳播 {#live-propagation}

授予或撤銷權限時，會觸發 `AuthService.bumpPermissionVersion(userId)`，進而遞增 Redis 中的 `omni:perm-v:{userId}` 計數器。在每次經過身分驗證的呼叫中，調用包裝器（[RLS 橋接 → permVer 強制檢查](./rls-bridge.md)）會將 JWT 的 `pv` 聲明與即時權限計數器進行比對：

- 相符 → 請求繼續執行。
- 權杖快照較舊 → 回傳 `PERMISSION_VERSION_STALE` (401)。用戶端的重新整理權杖流程會依據最新集合簽發新的 JWT；原始請求隨即自動重試，無需重新登入。

傳播延遲上限僅為一次 RPC 來回時間。

## 管理員 RPC 介面 {#admin-rpc-surface}

平台端的端點位於 `UsersService` 上，並受 `admin.users.permissions` 權限控管（在註冊表中宣告為 `critical`——一般 `admin` 角色預設不會取得此權限，必須由營運人員明確授予）：

```
adminListUserPermissions({ userId }): { permissions: string[] }
adminGrantUserPermission({ userId, permission })
adminRevokeUserPermission({ userId, permission })
adminSetUserPermissions({ userId, permissions: string[] })
```

組織端的端點位於 `Organizations` 上，並使用與角色指派相同的 `org.roles.assign` 權限（針對個別員工的權限覆寫與組織內的角色指派屬於相同的權限控制層級）：

```
grantEmployeePermission({ employeeId, permission })
revokeEmployeePermission({ employeeId, permission })
setEmployeePermissions({ employeeId, permissions: string[] })
```

## 延伸閱讀 {#see-also}

- [權限](./permissions.md) — 註冊表、語法與比對器。
- [RLS 橋接](./rls-bridge.md) — permVer 計數器與調用包裝器。
- [稽核軌跡](./audit-trail.md) — 每次變更寫入的內容。
