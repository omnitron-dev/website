---
sidebar_position: 4
id: "zh-tw/auth/rls-bridge"
slug: "/zh-tw/docs/auth/rls-bridge"
title: "RLS 橋接"
description: "將應用程式權限帶入 PostgreSQL 資料列層級安全性政策（Row-Level Security Policy）的設計提案。"
locale: "zh-tw"
canonicalId: "auth/rls-bridge"
canonicalSha256: "0cd833488be9f571"
---

# RLS 橋接 {#rls-bridge}

:::caution{title="已內建的基礎原語與應用程式架構之區別"}
底層的 RLS 橋接原語**已隨附於** `@omnitron-dev/titan/netron/auth` 與 `@omnitron-dev/titan-database/rls` 中：包括 `mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、`withSystemRLSContext`、`getCurrentRLSAuthContext`，以及守衛裝飾器 `@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、`@RequirePermission`、`@RequireAdmin`、`@RlsProtected` 與 `RlsGuardError`。下文展示的高階應用程式包裝函式（`createRlsInvocationWrapper`、Redis `permVer` 強制檢查，以及 `touchUserActivity` 排清器）則是供您在自家應用程式驗證套件中組合使用的參考架構。
:::

上層的驗證層負責把關**呼叫**，而 `@kysera/rls` 則負責把關**資料列**。兩者共用同一份身分識別——使用者的 `AuthContext`——並透過橋接從 Netron 呼叫包裝函式傳遞至 @kysera RLS AsyncLocalStorage 作用域中。

本頁說明該包裝函式、政策的撰寫結構，以及共用該包裝函式熱路徑（hot path）的逐請求權限版本（`permVer`）強制檢查機制。

## 共用包裝函式 {#the-shared-wrapper}

叢集中的每個後端服務（例如 `main`、`accounting`、`storage`、`messaging`、`analytics`）都會接線使用來自 `@yourorg/auth-utils` 的同一個 `createRlsInvocationWrapper`。該包裝函式在每次已驗證的 RPC 呼叫上會執行**四項**工作：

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

一旦可從 DI 容器解析出 Redis，便會在 `afterCreate` 中填入 `deferredPermVerRedis` 參考；同一個底層用戶端會同時作為 permVer 查詢與使用者活動標記寫入的對象。

### 使用者活動 {#user-activity}

`touchUserActivity` 輔助函式會執行不可分割的 `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` 指令——無論五個後端服務的總請求量多高，每位使用者每 60 秒最多只會寫入一次 Redis。`main` 中的專用服務 `UserActivityFlusherService` 會每 30 秒執行一次，掃描（SCAN）該髒資料命名空間，透過以 `GREATEST()` 限制的 UPDATE FROM VALUES（具單調遞增性與冪等性）批次更新 `users.last_active_at`，接著 UNLINK 這些鍵。

從「使用者執行某項操作」到「`users.last_active_at` 更新推進」的最壞延遲時間為 `windowSeconds + flushIntervalMs` ≈ 90 秒。這不會產生額外的跨後端 RPC 流量——每個後端僅會寫入共用的 Redis 命名空間，並僅由 `main` 負責讀取。

## RLS 政策 {#rls-policies}

政策是針對個別資料表設定的 allow／deny／filter 規則，會在每次 SELECT / INSERT / UPDATE / DELETE 執行前於外掛程式內部運行。`defineRLSSchema`、`allow`、`deny`、`filter` 建構器為真正的 `@kysera/rls` API，並透過 `@omnitron-dev/titan-database/rls` 重新匯出。條件函式會接收一個 `PolicyEvaluationContext`：其中 `ctx.auth` 代表身分識別，而 `ctx.row`（讀取／更新／刪除）或 `ctx.data`（建立）則代表正在評估的紀錄：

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

`ctx.auth`（型別為 `RLSAuthContext`）會攜帶 `userId`、`roles`、`permissions`、`tenantId`、`attributes` 與 `isSystem`——橋接器會從應用程式的 `AuthContext` 填入這些欄位，使資料庫層能取得與呼叫端守衛檢查完全相同的身分識別。

## STRICT 與 PERMISSIVE 外掛程式層級 {#strict-vs-permissive-plugin-tiers}

過去若在單一外掛程式執行個體中設定 `allowUnfilteredQueries: true`，會使 RLS 退化為僅具建議性質的提示。因此，結構描述透過兩個外掛程式執行個體拆分為兩個層級：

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

| 層級        | 資料表                                                                     | 行為                                                                |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 缺乏驗證上下文的查詢 → 回傳 0 筆資料列／拒絕存取。提供 `'system'` 逃生通道。 |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 允許匿名公開讀取。已驗證的呼叫端則會套用政策檢查。    |

每項政策皆內建 `'system'` skipFor 設定，作為資料庫遷移、背景工作者及明確服務層交易的合法例外通道。

## permVer 計數器 {#permver-counter}

任何會變更使用者有效權限集合的程式碼路徑，都會遞增 `perm-v:{userId}` Redis 鍵：

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

遞增觸發點（正式環境）：

| 變更操作                                          | 呼叫端                                            |
|---------------------------------------------------|---------------------------------------------------|
| 平台角色變更（`adminUpdateRole`）          | `UsersService.adminUpdateRole`                    |
| 個別使用者的平台覆寫權限授予／撤銷         | `UserPermissionService.{grant,revoke,replaceAll}` |
| 個別員工的組織覆寫權限授予／撤銷          | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 強制轉移組織擁有權                       | `OrganizationsService.forceTransferOwnership`     |

JWT 會在 `pv` 宣告（claim）中攜帶此版本快照。每個後端的呼叫包裝函式在每次呼叫時都會查詢即時的計數器——若版本不符 ⇒ 回傳 `PERMISSION_VERSION_STALE`（401）⇒ 用戶端重新整理權杖並簽發包含最新權限集合的新 JWT。

## Redis 故障開放機制 {#redis-fail-open}

permVer 檢查採盡力而為（best-effort）原則：當 Redis 在 GET 操作期間發生異常時，系統會以故障開放（fail-open）模式放行，並記錄 `auth.permver.fail_open` 日誌標籤，此設計與 `auth.session.fail_open`（MED-2）一致。資料庫端的連線階段撤銷（session-revoke）路徑仍為最終權威的終止開關。

## 延伸閱讀 {#see-also}

- [個別使用者覆寫權限](./overrides.md) — 觸發版本遞增的操作。
- [稽核軌跡](./audit-trail.md) — 每次版本遞增皆會連同觸發該次變更的操作一併寫入稽核日誌。
- `@kysera/rls` 上游文件 — 上述橋接機制以外的結構描述撰寫細節。
