---
id: "zh-tw/titan/modules/rls"
slug: "/zh-tw/docs/titan/modules/rls"
title: "RLS 上下文守衛"
description: "內建的上下文守衛裝飾器、其略過語意，以及與資料庫原則之間的邊界。"
locale: "zh-tw"
canonicalId: "titan/modules/rls"
canonicalSha256: "52b0a5767a2f1024"
---

# RLS 上下文守衛 {#rls-context-guards}

`@omnitron-dev/titan/module/rls` 是守衛裝飾器的公開進入點。儘管路徑名稱如此，它並未匯出可供註冊的 `RlsModule`。這些裝飾器會直接讀取目前的 `@kysera/rls` 上下文。

```typescript
import { RequireRlsContext } from '@omnitron-dev/titan/module/rls';

class TenantReports {
  @RequireRlsContext({ requireUser: true, requireTenant: true })
  async list() {
    // Query a repository whose row policies are configured separately.
    return [];
  }
}
```

請在呼叫方法前先建立受信任的上下文。來自未經驗證請求資料的上下文並非授權邊界。

## 守衛與行為 {#guards-and-behaviour}

| 匯出項目 | 檢查內容 |
| --- | --- |
| `RequireRlsContext(options?)` | 上下文存在，且符合所選的使用者、租戶、角色與權限要求 |
| `RequireUser()` | 上下文包含使用者 |
| `RequireTenant()` | 上下文包含租戶 |
| `RequireRole(role)` | 上下文包含使用者與指定角色 |
| `RequirePermission(permission)` | 上下文包含使用者與指定權限 |
| `RequireAdmin()` | 上下文明確標記為 `auth.isSystem`；僅有 `admin` 角色字串並不足夠 |
| `RlsProtected(message?)` | 存在任何 RLS 上下文 |
| `getRlsGuardRequirements(target, key)` | 讀取宣告的守衛中繼資料 |
| `RlsGuardError` | 未滿足守衛要求時擲出的錯誤 |
| `RLS_GUARD_METADATA_KEY` | 包含已宣告要求的中繼資料鍵值 |

`RequireRlsContextOptions` 接受 `requireUser`、`requireTenant`、`roles`、`permissions` 與 `message`。在 `roles` 與 `permissions` 中，實作會接受**任意**符合的項目。同時提供這兩組條件時，兩組皆必須通過檢查。帶有 `auth.isSystem` 的受信任上下文會**略過這些檢查**。

這個包裝函式是非同步的。請等待（await）受守衛保護的方法執行完成，並同時測試允許與拒絕的呼叫。

## 將 Netron 驗證橋接至 RLS 上下文 {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth` 匯出了執行時期輔助函式，可將已通過驗證的 Netron `AuthContext` 對應至 `@kysera/rls` 執行作用域（`@omnitron-dev/titan-database/rls` 也會重新匯出 `mapAuthToRLSContext`、`withAuthRLSContext`、`withSystemRLSContext` 與 `RlsGuardError`，而 `getCurrentRLSAuthContext` 與 `type AuthContext` 則僅由 `@omnitron-dev/titan/netron/auth` 匯出）：

```typescript
import {
  mapAuthToRLSContext,
  withAuthRLSContext,
  withSystemRLSContext,
  getCurrentRLSAuthContext,
  RlsGuardError,
  type AuthContext,
} from '@omnitron-dev/titan/netron/auth';

export async function runTenantQuery<T>(
  auth: AuthContext,
  run: () => Promise<T>,
): Promise<T> {
  try {
    return await withAuthRLSContext(auth, async () => {
      const current = getCurrentRLSAuthContext();
      if (!current) throw new Error('Missing RLS context');
      return run();
    });
  } catch (error) {
    if (error instanceof RlsGuardError) {
      throw new Error(`RLS guard denied: ${error.message}`);
    }
    throw error;
  }
}

// Explicit system scope for trusted background maintenance (bypasses RLS guards):
export async function runSystemMaintenance<T>(run: () => Promise<T>, tenantId?: string) {
  return withSystemRLSContext(run, tenantId);
}
```

當您需要直接取得對應後的 `RLSContext` 物件時，請使用 `mapAuthToRLSContext(auth, options?)`，並將 `withSystemRLSContext` 限制僅用於經過稽核的內部工作。

## 三個獨立的邊界 {#three-separate-boundaries}

1. [RPC 身分驗證](../netron/authentication.md)負責建立身分。
2. 上下文守衛控制方法是否能在該上下文中執行。
3. [資料庫 RLS](./database.mdx)限制可讀取或寫入的資料列。

單靠裝飾器並不會建立資料庫資料列原則、啟動交易，或跨遠端呼叫傳遞身分。請在儲存庫（repository）邊界測試租戶隔離性，包括缺少上下文與跨租戶請求的情境。

較廣義的 [RLS 橋接](../../auth/rls-bridge.md)是一項關於組合機制的設計提案。其中的權限版本控制與活動追蹤擴充功能，與這些已發佈的守衛相互獨立。
