---
id: "zh-tw/titan/modules/rls"
slug: "/zh-tw/docs/titan/modules/rls"
title: "RLS 上下文守衛"
description: "內建提供的上下文守衛裝飾器、其略過語意以及與資料庫原則之間的界線。"
locale: "zh-tw"
canonicalId: "titan/modules/rls"
canonicalSha256: "6810cb8b32351c96"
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

在呼叫該方法之前，請先建立受信任的上下文。由未經驗證的請求資料所提供的上下文並非授權邊界。

## 守衛與行為 {#guards-and-behaviour}

| 匯出項目 | 檢查條件 |
| --- | --- |
| `RequireRlsContext(options?)` | 上下文存在，並符合所選的使用者、租戶、角色與權限要求 |
| `RequireUser()` | 上下文包含使用者 |
| `RequireTenant()` | 上下文包含租戶 |
| `RequireRole(role)` | 上下文包含使用者及指定角色 |
| `RequirePermission(permission)` | 上下文包含使用者及指定權限 |
| `RequireAdmin()` | 上下文已明確標記為 `auth.isSystem`；僅有 `admin` 角色字串並不足夠 |
| `RlsProtected(message?)` | 存在任何 RLS 上下文 |
| `getRlsGuardRequirements(target, key)` | 讀取已宣告的守衛中繼資料 |
| `RlsGuardError` | 未符合守衛要求時拋出的錯誤 |
| `RLS_GUARD_METADATA_KEY` | 包含已宣告要求的中繼資料鍵 |

`RequireRlsContextOptions` 接受 `requireUser`、`requireTenant`、`roles`、`permissions` 與 `message`。在 `roles` 與 `permissions` 中，實作會接受**任意**相符的項目；若同時提供這兩組條件，則兩組都必須通過。具備 `auth.isSystem` 的受信任上下文會**略過這些檢查**。

此包裝器為非同步運作。呼叫受守衛保護的方法時請務必 await，並同時測試允許通過與遭到拒絕的呼叫情境。

## 三道獨立邊界 {#three-separate-boundaries}

1. [RPC 驗證](../netron/authentication.md) 負責建立身分識別。
2. 上下文守衛控制方法是否可以在該上下文中執行。
3. [資料庫 RLS](./database.mdx) 限制可讀取或寫入的資料列。

單靠裝飾器並不會安裝資料庫資料列原則、啟動交易，也不會跨越遠端呼叫傳遞身分。請在儲存庫（repository）邊界測試租戶隔離性，包括缺少上下文以及跨租戶請求的情境。

範圍更廣的 [RLS 橋接器](../../auth/rls-bridge.md) 是一項用於組合架構的設計提案，其中的權限版本與活動追蹤擴充功能與這些隨附提供的守衛各自獨立。
