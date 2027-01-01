---
sidebar_position: 4
id: "zh-tw/auth/rls-bridge"
slug: "/zh-tw/docs/auth/rls-bridge"
title: "RLS 橋接器"
description: "將應用程式權限傳遞至 PostgreSQL 資料列層級安全性原則的設計提案。"
locale: "zh-tw"
canonicalId: "auth/rls-bridge"
canonicalSha256: "44ca43323cde0b20"
---

# RLS 橋接器 {#rls-bridge}

:::caution{title="已內建的原語與應用程式架構"}
底層的 RLS 橋接原語**已經內建**於 `@omnitron-dev/titan/netron/auth` 與 `@omnitron-dev/titan-database/rls` 中：
`mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、`withSystemRLSContext`，加上 `getCurrentRLSAuthContext`（僅從 `@omnitron-dev/titan/netron/auth` 匯出），以及守衛裝飾器 `@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、`@RequirePermission`、`@RequireAdmin`、`@RlsProtected` 與 `RlsGuardError`（注意：`@RequireRlsContext({ permissions })` 透過 `.some(...)` 檢查是否具備**任一（ANY-of）**權限，與 Netron `@Auth({ permissions })` 檢查是否具備**全部（ALL-of）**權限不同）。
下方所示的較高層級應用程式包裝器（`createRlsInvocationWrapper`、Redis `permVer` 強制檢查，以及 `touchUserActivity` 排清器）是您在自己的應用程式驗證套件中組合使用的參考架構。
:::

上方的驗證層負責管制**呼叫**。`@kysera/rls` 則負責管制**資料列**。兩者使用相同的身分識別——即使用者的 `AuthContext`——由 Netron 呼叫包裝器橋接至 @kysera RLS 的 AsyncLocalStorage 作用域中。

本頁涵蓋該包裝器、原則撰寫形式，以及共用該包裝器熱路徑的逐請求權限版本（`permVer`）強制檢查機制。

## 共用包裝器 {#the-shared-wrapper}

叢集中的每個後端（例如 `main`、`accounting`、`storage`、`messaging`、`analytics`）都會接上來自 `@yourorg/auth-utils` 的同一個 `createRlsInvocationWrapper`。該包裝器在每次已驗證的 RPC 上會執行**四項**工作：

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

在 `bootstrap.ts` 中：

```ts
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper({
    permVerRedis: deferredPermVerRedis.ref,
    activityRedis: deferredPermVerRedis.activityRef,
  }),
}
```

一旦能從 DI 容器解析出 Redis，`deferredPermVerRedis` 參考就會在 `afterCreate` 中填入；同一個底層用戶端會同時作為 permVer 查詢與活動更新接收端（activity-touch sink）。

### 使用者活動 {#user-activity}

`touchUserActivity` 輔助函式會執行原子的 `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` 操作——無論所有五個後端的請求量有多大，每位使用者每 60 秒最多只會進行一次 Redis 寫入。`main` 中專用的 `UserActivityFlusherService` 會每 30 秒執行一次，掃描（SCAN）dirty 命名空間，透過以 `GREATEST()` 限制的 UPDATE FROM VALUES（具備單調性與冪等性）批次更新 `users.last_active_at`，接著 UNLINK 這些鍵。

從「使用者執行操作」到「`users.last_active_at` 推進」的最差延遲時間為 `windowSeconds + flushIntervalMs` ≈ 90 秒。這不會產生任何新的後端間 RPC 流量——每個後端都寫入共用的 Redis 命名空間；只有 `main` 會讀取。

## RLS 原則 {#rls-policies}

原則是逐資料表設定的 allow/deny/filter 規則，會在每次 SELECT / INSERT / UPDATE / DELETE 之前於外掛程式內部執行。`defineRLSSchema`、`allow`、`deny`、`filter` 建構器為實際的 `@kysera/rls` API，並從 `@omnitron-dev/titan-database/rls` 重新匯出。條件函式會接收一個 `PolicyEvaluationContext`：透過 `ctx.auth` 取得身分識別，並透過 `ctx.row`（讀取/更新/刪除）或 `ctx.data`（建立）取得正在評估的記錄：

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

`ctx.auth`（一個 `RLSAuthContext`）帶有 `userId`、`roles`、`permissions`、`tenantId`、`attributes` 與 `isSystem`——橋接器會從應用程式的 `AuthContext` 填入這些欄位，使資料庫層看到與呼叫端閘道所檢查相同的身分識別。

## STRICT 與 PERMISSIVE 外掛程式層級 {#strict-vs-permissive-plugin-tiers}

過去若使用單一且帶有 `allowUnfilteredQueries: true` 的外掛程式執行個體，會使 RLS 退化為僅供參考的建議性提示。因此，結構描述透過兩個外掛程式執行個體拆分為兩個層級：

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

| 層級 | 資料表 | 行為 |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 無驗證上下文的查詢 → 回傳 0 列 / 拒絕。具備 `'system'` 逃生出口。 |
| PERMISSIVE | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 允許匿名公開讀取。原則適用於已驗證的呼叫端。 |

每個原則都內建 `'system'` 的 skipFor 設定，作為遷移、背景工作程式與明確服務層交易的合法逃生出口。

## permVer 計數器 {#permver-counter}

任何會異動使用者有效權限集合的程式碼路徑，都會遞增 `perm-v:{userId}` Redis 鍵：

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

遞增位置（正式環境）：

| 異動 | 呼叫端 |
|---------------------------------------------------|---------------------------------------------------|
| 平台角色變更（`adminUpdateRole`） | `UsersService.adminUpdateRole` |
| 逐使用者平台覆寫授予 / 撤銷 | `UserPermissionService.{grant,revoke,replaceAll}` |
| 逐員工組織覆寫授予 / 撤銷 | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 強制轉移組織擁有權 | `OrganizationsService.forceTransferOwnership` |

JWT 會在 `pv` 宣告中攜帶此快照。每個後端的呼叫包裝器在每次呼叫時都會查詢即時的計數器——若不相符 ⇒ 回傳 `PERMISSION_VERSION_STALE` (401) ⇒ 用戶端透過權杖重新整理簽發包含最新權限集合的新 JWT。

## Redis 失效開放 {#redis-fail-open}

permVer 檢查屬於盡力而為（best-effort）機制：當 GET 操作遇到 Redis 故障時會採失效開放（fail open）策略，並加上 `auth.permver.fail_open` 記錄標籤，這與 `auth.session.fail_open` (MED-2) 的做法一致。資料庫端的工作階段撤銷路徑仍是具權威性的緊急開關。

## 延伸閱讀 {#see-also}

- [逐使用者覆寫](./overrides.md) — 什麼會觸發遞增。
- [稽核軌跡](./audit-trail.md) — 每次遞增都會連同觸發它的異動一起寫入稽核記錄。
- `@kysera/rls` 上游文件 — 上述橋接之外的結構描述撰寫細節。
