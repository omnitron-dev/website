---
id: "zh-tw/titan/modules/rls"
slug: "/zh-tw/docs/titan/modules/rls"
title: "RLS 上下文守衛"
description: "已隨附發佈的上下文守衛裝飾器、其略過語意以及與資料庫原則之間的邊界。"
locale: "zh-tw"
canonicalId: "titan/modules/rls"
canonicalSha256: "b14bb0622e52de14"
---

# RLS 上下文守衛 {#rls-context-guards}

`@omnitron-dev/titan/module/rls` 是守衛裝飾器的公開進入點。儘管其路徑如此，它並未匯出可供註冊的 `RlsModule`。這些裝飾器會直接讀取目前的 `@kysera/rls` 上下文。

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

請在呼叫方法之前建立受信任的上下文。由未經驗證的請求資料所提供的上下文並非授權邊界。

## 守衛與行為 {#guards-and-behaviour}

| 匯出項目 | 檢查內容 |
| --- | --- |
| `RequireRlsContext(options?)` | 上下文存在，且符合所選的使用者、租戶、角色與權限要求 |
| `RequireUser()` | 上下文包含使用者 |
| `RequireTenant()` | 上下文包含租戶 |
| `RequireRole(role)` | 上下文包含使用者及指定角色 |
| `RequirePermission(permission)` | 上下文包含使用者及指定權限 |
| `RequireAdmin()` | 上下文已明確標記為 `auth.isSystem`；僅有 `admin` 角色字串並不足夠 |
| `RlsProtected(message?)` | 存在任何 RLS 上下文 |
| `getRlsGuardRequirements(target, key)` | 讀取已宣告的守衛中繼資料 |
| `RlsGuardError` | 當未滿足守衛要求時拋出的錯誤 |
| `RLS_GUARD_METADATA_KEY` | 包含已宣告要求的中繼資料鍵 |

`RequireRlsContextOptions` 接受 `requireUser`、`requireTenant`、`roles`、`permissions` 與 `message`。在 `roles` 與 `permissions` 之中，實作會接受**任意**相符的項目。同時提供這兩組條件時，則兩組皆須通過。具有 `auth.isSystem` 的受信任上下文會**略過這些檢查**。

此包裝函式為非同步。請對受守衛保護的方法進行 await，並同時測試通過與被拒絕的呼叫。

## 將 Netron 驗證橋接至 RLS 上下文 {#bridging-netron-auth-to-rls-context}

`@omnitron-dev/titan/netron/auth`（以及 `@omnitron-dev/titan-database/rls`）匯出了執行時期輔助函式，可將已通過驗證的 Netron `AuthContext` 對應至 `@kysera/rls` 執行範圍：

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
2. 上下文守衛負責控制方法是否可在該上下文中執行。
3. [資料庫 RLS](./database.mdx)負責限制可讀取或寫入的資料列。

單靠裝飾器本身並不會安裝資料庫資料列原則、啟動交易，或在遠端呼叫之間傳遞身分。請在儲存庫邊界測試租戶隔離性，包括缺少上下文以及跨租戶請求的情況。

更廣泛的 [RLS 橋接](../../auth/rls-bridge.md)是一項針對組合設計的提案。其權限版本與活動追蹤擴充功能獨立於這些已隨附發佈的守衛之外。
