---
sidebar_position: 4
id: "zh-tw/auth/rls-bridge"
slug: "/zh-tw/docs/auth/rls-bridge"
title: "RLS 橋接"
description: "將應用程式權限帶入 PostgreSQL 資料列層級安全性（RLS）原則的設計提案。"
locale: "zh-tw"
canonicalId: "auth/rls-bridge"
canonicalSha256: "a77bcb064481429e"
---

# RLS 橋接 {#rls-bridge}

:::caution{title="已內建的原語與應用程式架構"}
底層的 RLS 橋接原語**已內建於**
`@omnitron-dev/titan/netron/auth` 與 `@omnitron-dev/titan-database/rls` 中：
`mapAuthToRLSAuthContext`、`mapAuthToRLSContext`、`withAuthRLSContext`、
`withSystemRLSContext`、`getCurrentRLSAuthContext`，以及防護裝飾器
`@RequireRlsContext`、`@RequireUser`、`@RequireTenant`、`@RequireRole`、
`@RequirePermission`、`@RequireAdmin`、`@RlsProtected` 與 `RlsGuardError`
（注意：`@RequireRlsContext({ permissions })` 會透過 `.some(...)` 檢查**任一符合（ANY-of）**權限，
不同於 Netron `@Auth({ permissions })` 的**全部符合（ALL-of）**檢查）。
下方所示的較高層級應用程式包裝函式（`createRlsInvocationWrapper`、Redis
`permVer` 強制驗證，以及 `touchUserActivity` 清倉排程器）為參考架構，
供您在自己的應用程式驗證套件中自行組合實作。
:::

上層的驗證層負責把關**呼叫**，而 `@kysera/rls` 負責把關**資料列**。
兩者使用相同的身分識別（即使用者的 `AuthContext`），
透過橋接從 Netron 呼叫包裝函式傳遞至 @kysera RLS 的 AsyncLocalStorage 作用域。

本頁涵蓋該包裝函式、原則撰寫結構，以及與包裝函式共用熱路徑的每次請求權限版本（`permVer`）強制驗證機制。

## 共用包裝函式 {#the-shared-wrapper}

服務叢集中的每個後端（例如 `main`、`accounting`、`storage`、`messaging`、`analytics`）都會接線來自 `@yourorg/auth-utils` 的同一個 `createRlsInvocationWrapper`。該包裝函式會在每次經過驗證的 RPC 上執行**四項**工作：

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

一旦可從 DI 容器解析出 Redis，便會在 `afterCreate` 中填入 `deferredPermVerRedis` 參考；同一個底層用戶端會同時用於 permVer 查詢與活動時間更新（activity-touch）接收端。

### 使用者活動 {#user-activity}

`touchUserActivity` 輔助函式會執行原子的 `SET omni:activity:dirty:{userId} <iso-now> NX EX 60` 操作——無論五個後端的總請求量多高，每位使用者每 60 秒最多只會寫入一次 Redis。`main` 中專責的 `UserActivityFlusherService` 會每 30 秒執行一次，掃描（SCAN）dirty 命名空間，透過以 `GREATEST()` 限制的 UPDATE FROM VALUES 批次更新 `users.last_active_at`（具單調性與冪等性），然後將鍵值 UNLINK 移除。

從「使用者執行某項操作」到「`users.last_active_at` 更新推進」之間，最壞情況下的延遲為 `windowSeconds + flushIntervalMs` ≈ 90 秒。此機制不會產生額外的跨後端 RPC 流量——各後端僅寫入共用的 Redis 命名空間，並僅由 `main` 讀取。

## RLS 原則 {#rls-policies}

原則是針對個別資料表設定的 allow/deny/filter 規則，會在每次 SELECT / INSERT / UPDATE / DELETE 執行前於外掛程式內部運作。`defineRLSSchema`、`allow`、`deny`、`filter` 建構函式皆為真實的 `@kysera/rls` API，並由 `@omnitron-dev/titan-database/rls` 重新匯出。條件函式會接收一個 `PolicyEvaluationContext`：其中 `ctx.auth` 代表身分識別，而 `ctx.row`（讀取/更新/刪除）或 `ctx.data`（建立）則代表正在評估的資料列：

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

`ctx.auth`（型別為 `RLSAuthContext`）包含 `userId`、`roles`、`permissions`、`tenantId`、`attributes` 與 `isSystem`——橋接層會從應用程式的 `AuthContext` 填入這些欄位，使資料庫層能看見與呼叫端閘道檢查相同的身分識別。

## STRICT 與 PERMISSIVE 外掛程式層級 {#strict-vs-permissive-plugin-tiers}

在過去，單一外掛程式執行個體若啟用 `allowUnfilteredQueries: true`，會使 RLS 退化為僅具建議性質的提示。因此，結構描述透過兩個外掛程式執行個體拆分為兩個層級：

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
| STRICT      | `audit_logs`, `platform_roles`, `users`, `user_sessions`, `organization_roles` | 沒有驗證內容（auth context）的查詢 → 回傳 0 筆資料列或遭拒絕。提供 `'system'` 逃生通道。 |
| PERMISSIVE  | `posts`, `comments`, `organizations`, `employees`, `shops`, `products`, `orders`, `notifications`, `disputes` | 允許匿名公開讀取。原則會套用至已通過驗證的呼叫端。    |

每個原則都內建了 `'system'` skipFor，作為資料庫遷移、背景工作者以及明確的服務層交易的合法逃生通道。

## permVer 計數器 {#permver-counter}

任何會變更使用者有效權限集合的程式碼路徑，都會遞增 `perm-v:{userId}` Redis 鍵值：

```ts
authService.bumpPermissionVersion(userId)     // single bump (INCR + EXPIRE)
authService.bumpPermissionVersionMany(userIds) // batched pipeline
```

遞增觸發點（正式環境）：

| 變更操作                                          | 呼叫端                                            |
|---------------------------------------------------|---------------------------------------------------|
| 平台角色變更（`adminUpdateRole`）          | `UsersService.adminUpdateRole`                    |
| 個別使用者平台覆寫授權／撤銷         | `UserPermissionService.{grant,revoke,replaceAll}` |
| 個別員工組織覆寫授權／撤銷          | `EmployeePermissionService.{grant,revoke,replaceAll}` |
| 強制轉移組織擁有權                       | `OrganizationsService.forceTransferOwnership`     |

JWT 會在 `pv` 聲明（claim）中攜帶該快照值。每個後端的呼叫包裝函式在每次呼叫時都會查詢即時的計數器——若不相符 ⇒ 回傳 `PERMISSION_VERSION_STALE`（401）⇒ 用戶端重新整理權杖並核發包含最新權限集合的新 JWT。

## Redis 容錯放行（fail-open） {#redis-fail-open}

permVer 檢查採用盡力而為（best-effort）策略：當 GET 發生 Redis 中斷時會採取容錯放行（fail-open），並記錄 `auth.permver.fail_open` 日誌標籤，此設計比照 `auth.session.fail_open`（MED-2）。資料庫端的 session 撤銷路徑仍為最終的權威終止開關（kill switch）。

## 延伸閱讀 {#see-also}

- [個別使用者覆寫](./overrides.md) — 觸發版本遞增的情境。
- [稽核軌跡](./audit-trail.md) — 每次遞增都會連同觸發它的變更操作一併寫入稽核日誌。
- `@kysera/rls` 上游文件 — 上述橋接機制以外的結構描述撰寫細節。
