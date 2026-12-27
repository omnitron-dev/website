---
sidebar_position: 4
id: "zh-tw/auth/rls-bridge"
slug: "/zh-tw/docs/auth/rls-bridge"
title: "RLS 橋接器"
description: "將應用程式權限傳遞至 PostgreSQL 資料列層級安全性政策（Row-Level Security）的設計提案。"
locale: "zh-tw"
canonicalId: "auth/rls-bridge"
canonicalSha256: "6d0b5a60e9e4e0dc"
---

# RLS 橋接器 {#rls-bridge}

:::caution{title="設計 RFC"}
此處記錄的 RLS 橋接堆疊（包裝函式、`permVer` 強制驗證、泛型政策投影）為規劃中的架構，而非 Omnitron 目前實際提供的功能。請將這些程式碼片段視為您在自己的 auth-utils 套件中實作時的參考範本。
:::

上層的驗證層負責控管**呼叫**，而 `@kysera/rls` 則負責控管**資料列**。兩者使用相同的身分資訊——即使用者的 `AuthContext`——並透過 Netron 呼叫包裝函式橋接至 @kysera RLS 的 AsyncLocalStorage 作用域（scope）中。

本頁將介紹包裝函式、政策撰寫形式，以及共用該包裝函式熱路徑（hot path）的逐請求權限版本（`permVer`）強制驗證機制。

## 共用包裝函式 {#the-shared-wrapper}

系統中的所有後端服務（例如 `main`、`accounting`、`storage`、`messaging`、`analytics`）皆接線使用來自 `@yourorg/auth-utils` 的同一個 `createRlsInvocationWrapper`。該包裝函式會在每次經過驗證的 RPC 呼叫時執行**四項**工作：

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

當 DI 容器能夠解析 Redis 後，`deferredPermVerRedis` 參考會在 `afterCreate` 中填入；同一個底層用戶端會同時兼作 permVer 查詢與活動狀態更新（activity-touch）的寫入目標。

### 使用者活動紀錄 {#user-activity}

`touchUserActivity` 輔助函式會執行原子的 `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` 指令——無論這五個後端服務的請求量多高，每位使用者每 60 秒最多只會寫入一次 Redis。位於 `main` 中的專屬 `UserActivityFlusherService` 會每 30 秒執行一次，對 dirty 命名空間執行 SCAN，使用以 `GREATEST()` 限制的 UPDATE FROM VALUES（具備單調遞增性與冪等性）批次更新 `users.last_active_at`，最後再透過 UNLINK 移除這些鍵。

從「使用者執行操作」到「`users.last_active_at` 推進更新」的最壞情況延遲為 `windowSeconds + flushIntervalMs` ≈ 90 秒。此機制不會產生額外的跨後端 RPC 流量——每個後端僅會寫入共用的 Redis 命名空間，並僅由 `main` 負責讀取。

## RLS 政策 {#rls-policies}

政策是針對個別資料表定義的 allow／deny／filter 規則，會在每次執行 SELECT／INSERT／UPDATE／DELETE 之前於外掛程式內部執行。`defineRLSSchema`、`allow`、`deny`、`filter` 建構器皆為真實的 `@kysera/rls` API，並由 `@omnitron-dev/titan-database/rls` 重新匯出。條件函式會接收一個 `PolicyEvaluationContext`：其中 `ctx.auth` 代表身分資訊，而 `ctx.row`（用於讀取／更新／刪除）或 `ctx.data`（用於建立）則代表正在評估的資料列：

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

`ctx.auth`（型別為 `RLSAuthContext`）包含 `userId`、`roles`、`permissions`、`tenantId`、`attributes` 與 `isSystem`——橋接器會從應用程式的 `AuthContext` 填入這些欄位，使資料庫層能夠看到與呼叫端驗證閘門相同的身分資訊。

## STRICT 與 PERMISSIVE 外掛程式層級 {#strict-vs-permissive-plugin-tiers}

過去使用單一外掛程式執行個體並設定 `allowUnfilteredQueries: true` 時，會使 RLS 退化為僅具建議性質的提示。因此，結構描述透過兩個外掛程式執行個體拆分為兩個層級：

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

| 層級        | 資料表                                                                     | 行為                                                                     |
|-------------|----------------------------------------------------------------------------|--------------------------------------------------------------------------|
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 缺乏驗證上下文的查詢 → 回傳 0 筆資料／拒絕執行。提供 `'system'` 逃生門。 |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 允許匿名公開讀取。政策僅套用於已驗證的呼叫端。                           |

每項政策皆內建 `'system'` 的 skipFor 設定，作為資料庫遷移（migrations）、背景工作者（background workers）及明確的服務層交易（service-layer transactions）之合法逃生管道。

## permVer 計數器 {#permver-counter}

任何會異動使用者有效權限集合的程式碼路徑，皆會遞增 `perm-v:{userId}` 這個 Redis 鍵的值：

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

遞增觸發點（正式環境）：

| 異動項目                                          | 呼叫端                                            |
|---------------------------------------------------|---------------------------------------------------|
| 平台角色變更（`adminUpdateRole`）                 | `UsersService.adminUpdateRole`                    |
| 個別使用者平台覆寫權限授予／撤銷                  | `UserPermissionService.{grant,revoke,replaceAll}` |
| 個別員工組織覆寫權限授予／撤銷                    | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 強制轉移組織擁有權                                | `OrganizationsService.forceTransferOwnership`     |

JWT 會在 `pv` 宣告（claim）中攜帶該快照值。每個後端的呼叫包裝函式都會在每次呼叫時查詢即時的計數器——若發生不一致 ⇒ 回傳 `PERMISSION_VERSION_STALE`（401）⇒ 用戶端重新整理權杖並簽發包含最新權限集合的新 JWT。

## Redis 故障開放機制 {#redis-fail-open}

permVer 檢查屬於盡力而為（best-effort）機制：當執行 GET 時若發生 Redis 中斷，系統會採取故障開放（fail open）並記錄 `auth.permver.fail_open` 日誌標籤，與 `auth.session.fail_open`（MED-2）的設計一致。資料庫端的工作階段撤銷路徑仍然是具權威性的終止開關（kill switch）。

## 延伸閱讀 {#see-also}

- [個別使用者覆寫權限](./overrides.md) —— 了解觸發計數器遞增的條件。
- [稽核軌跡](./audit-trail.md) —— 每次遞增都會連同觸發該異動的操作一併寫入稽核日誌。
- `@kysera/rls` 上游文件 —— 超越上述橋接機制的結構描述撰寫細節。
