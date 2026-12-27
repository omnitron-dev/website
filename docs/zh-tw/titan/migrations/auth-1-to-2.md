---
sidebar_position: 50
id: "zh-tw/titan/migrations/auth-1-to-2"
slug: "/zh-tw/docs/titan/migrations/auth-1-to-2"
title: "Auth v1 → v2 遷移"
description: "將應用程式遷移至規劃中授權模型的設計提案。"
locale: "zh-tw"
canonicalId: "titan/migrations/auth-1-to-2"
canonicalSha256: "92fe5050cc5cb8e8"
---

# 遷移：Auth v1 → v2 {#migration-auth-v1-v2}

:::caution{title="設計 RFC"}
此遷移計畫配合 [驗證與授權](../../auth/index.md) 中記錄的規劃中授權堆疊。統一權限引擎、`pv` 聲明（claim）與 RLS 橋接層均為目標架構，並非目前 Omnitron 建置版本已實際推出的變更。請將以下步驟視為交付給採用該堆疊之平台團隊的升級契約。
:::

Auth 介面新增了統一權限引擎、裝飾器外觀（decorator façades）、每位使用者的覆寫設定、即時 `permVer` 傳播以及更嚴格的 RLS 分層。連線層級的 JWT 結構新增了一個聲明（`pv`）；其餘部分皆可向下相容或透過 codemod 自動轉換。

本頁列出既有應用程式從統一前介面升級時的呼叫端變更。

## 重點摘要 {#tldr}

| 變更前 | 變更後 |
|-----------------------------------------------------------------|------------------------------------------------------------------------------------|
| `@Public({auth:{roles:['admin','superadmin'], permissions:['admin.users.ban']}})` | `@RequirePlatformPermission('admin.users.ban', { roles: ['admin','superadmin'] })` |
| `@Public({auth:{permissions:['admin.users.list']}})` | `@RequirePlatformPermission('admin.users.list')` |
| 服務方法 `this.requirePermission(actor, orgId, 'shops.create')` | （逐步改為）在 RPC 上使用 `@RequireOrgPermission('org.shops.create')`；保留服務層防護作為縱深防禦 |
| 前端 `user.platformRole === 'admin'` | `usePermission('admin.x.y')` / `<PermissionGuard permission="admin.x.y">` |
| 前端 `<RoleGuard roles={['admin','superadmin']}>` | `<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view', …]}>` |
| 在三個檔案中內嵌 `ADMIN_ROLES = ['admin','superadmin']` | `import { ADMIN_ROLES, isAdminRole } from 'src/auth/admin-roles'` |

## 權限字串 {#permission-strings}

權限鍵值並未變更，而是擴充了集合（新增項目：`admin.users.permissions`、`admin.orgs.*`、`admin.security.impersonate` 以及完整的 `org.*` 登錄項目）；舊鍵值仍可正常運作。比對器現在於所有範圍中保持一致——萬用字元（`admin.*`）與階層式前綴授權（`admin.users` 可授予 `admin.users.ban`）在平台與組織層級皆以相同方式運作。

## 裝飾器外觀 {#decorator-façades}

`@RequirePlatformPermission` 與 `@RequireOrgPermission` 裝飾器會編譯為：

| 裝飾器 | 底層實作 |
|-----------------------------------------------|--------------------------------------------------------------|
| `@RequirePlatformPermission(p)` | `@Public({auth:{permissions:[p]}})` |
| `@RequirePlatformPermission(p, { roles })` | `@Public({auth:{permissions:[p], roles}})` |
| `@RequireOrgPermission(p)` | `@Public({auth:{policies:[org-permission:p:default]}})` |
| `@RequireOrgPermission(p, { argIndex, field })` | `@Public({auth:{policies:[org-permission:p:argIdx.field]}})` |
| `@RequireAnyOrgPermission([a, b])` | `@Public({auth:{policies:[org-permission:any:a,b:default]}})` |
| `@RequirePlatformOrOrgPermission(plat, org)` | OR 複合條件 (platform || org) |

遷移過程相當機械化。預先建置的 codemod（位於 `scripts/migrate-auth-decorators.mjs`）可處理上述兩種形式——您也可以直接搜尋 `@Public({ auth: { ` 並手動重寫；其中平台變體是最常見的情況。

## `permVer` JWT 聲明 {#permver-jwt-claim}

存取權杖新增了一個聲明：

```ts
{
  sub: '<userId>',
  roles: [...],
  permissions: [...],
  pv: 7,                  // ← NEW. Snapshot of user's permission-version counter at mint time.
  // ... existing claims
}
```

**未**檢查 `pv` 的驗證器仍可繼續運作；該欄位會被忽略。使用來自 `@yourorg/auth-utils` 之 `createRlsInvocationWrapper` 的驗證器，只要傳入 `permVerRedis` 用戶端即可開箱即用獲得 `pv` 強制驗證。

用戶端處理常式應將 `PERMISSION_VERSION_STALE`（401）視為與 `TOKEN_EXPIRED` 相同——觸發權杖重新整理流程並重試呼叫。標準實作只需在 Netron RPC 包裝函式既有的 401 重新整理邏輯中加入三行程式碼。

## 每位使用者的權限覆寫 {#per-user-permission-overrides}

此為全新介面；既有應用程式無需進行遷移——採用覆寫功能純屬疊加式變更。相關組件如下：

- 資料庫：`users.customPermissions: jsonb`（遷移 045）。
- 服務：`UserPermissionService.{grant, revoke, replaceAll, list}`。
- RPC：`UsersService` 上的 `adminListUserPermissions` / `adminGrantUserPermission` / `adminRevokeUserPermission` / `adminSetUserPermissions`，受 `admin.users.permissions` 權限控管。
- 透過 `EmployeePermissionService` 在 `employees.customPermissions` 上提供相同的組織範圍結構。

執行時期的運作方式請參閱 [每位使用者的權限覆寫](../../auth/overrides.md)。

## RLS 外掛程式拆分 {#rls-plugin-split}

修正前單一的 `rlsPlugin({ allowUnfilteredQueries: true, requireContext: false })` 已拆分為兩個外掛程式執行個體：

```ts
const strict = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: true,  allowUnfilteredQueries: false });
const permissive = rlsPlugin({ schema, bypassRoles: ['superadmin'], requireContext: false, allowUnfilteredQueries: true });

for (const t of STRICT_RLS_TABLES) registerTablePlugins(t, [...existing, strict]);
for (const t of PERMISSIVE_RLS_TABLES) registerTablePlugins(t, [...existing, permissive]);
```

如果您的應用程式有背景工作程式或指令碼會在沒有驗證內容的情況下存取 STRICT 資料表（`audit_logs`、`platform_roles`、`users`、`user_sessions`、`organization_roles`），它們**必須**進入 `'system'` 角色內容——先前透過缺少內容而靜默略過的機制已不再存在。

有關橋接契約與 `'system'` 逃生門，請參閱 [RLS 橋接層](../../auth/rls-bridge.md)。

## 前端 {#frontend}

展示層的閘道拆分為兩個基本元件：

```tsx
// Capability-based (preferred for new surfaces)
<PermissionGuard permission="admin.users.ban">…</PermissionGuard>

// Any-of (for routes accessible to multiple roles via different perms)
<PermissionGuard anyOf={['admin.users.list', 'admin.audit.view']}>…</PermissionGuard>

// Role-set (kept for the rare legitimate role-set semantics)
<RoleGuard roles={['admin', 'superadmin']}>…</RoleGuard>
```

`/admin` 區段閘道是影響最深遠的遷移——先前硬編碼的 `['admin','superadmin']` 角色集合將 `moderator` 與 `security` 排除在外；現在搭配常見管理員權限 `any-of` 的 `PermissionGuard`，讓擁有至少一項管理能力的每個層級都能開啟該區段。

## DTO — 已移除的操作者欄位 {#dtos--removed-actor-fields}

每個 `admin*` RPC DTO 都已移除 `adminId: string` 欄位。`getProfile` / `getProfileByUsername` / `getFollowers` / `getFollowing` 上的 `viewerId` 亦同。伺服器會透過 `actorId()` 從已驗證的 JWT 推導出操作者——用戶端再也無法宣稱自己正以其他管理員身分執行操作。

如果您的用戶端曾傳送這些欄位，新版 DTO 會在 zod 邊界將其拒絕；只需從呼叫中刪除該欄位即可。

## 快速健全性檢查 {#quick-sanity-check}

升級後，每個後端都應該：

1. 透過 Omnitron 無錯誤啟動。
2. 在 `/health` 回傳 `HTTP 200`。
3. 在第一次已驗證呼叫時記錄一筆項目：正常路徑下不記錄任何內容，或者若無法連線至 Redis 則記錄 `auth.session.fail_open`（MED-2 遙測標籤）。

當角色變更時立即回傳 `PERMISSION_VERSION_STALE`（401）已是新的正常行為——用戶端的重新整理權杖流程會透明地處理此狀況。
