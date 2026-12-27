---
sidebar_position: 5
id: "zh-tw/auth/audit-trail"
slug: "/zh-tw/docs/auth/audit-trail"
title: "稽核軌跡"
description: "記錄應用程式操作授權者及其對應稽核項目追蹤機制的設計提案。"
locale: "zh-tw"
canonicalId: "auth/audit-trail"
canonicalSha256: "cf930197cb3c40dd"
---

# 稽核軌跡 {#audit-trail}

:::caution{title="設計 RFC"}
此處描述的結構化 `audit_logs` 與從 JWT 取得操作者的規範屬於規劃中的驗證堆疊。目前的 Omnitron 僅會將操作者活動輸出至背景服務（daemon）日誌；以下具型別的稽核資料表與輔助函式皆為參考設計。
:::

每一項與授權相關的變更操作都會寫入平台的 `audit_logs` 資料表。稽核軌跡是平台問責機制的基礎——若缺乏這套機制，在封閉且匿名的平台上將無法進行事後事件重建。

## 資料結構 {#shape}

```ts
interface NewAuditLog {
  actorId?: string;          // user.id (always from JWT — never from request body)
  actorType: 'user' | 'organization' | 'system' | 'admin';
  action: string;            // dot-separated event name
  targetType?: string;       // 'user' | 'employee' | 'organization' | 'shop' | …
  targetId?: string;
  details?: Record<string, unknown>;
  userAgent?: string;
}
```

平台以機制強制保護兩個不變量：

1. **`actorId` 一律取自已驗證的 JWT**（位於 `@yourorg/auth-utils` 中的 `actorId()` 輔助函式）。它絕對不會從請求的 DTO 中讀取。這能徹底杜絕操作者偽造（actor-spoofing）類型的漏洞（例如偽造 DTO 讓自己的操作掛上他人的身分）。
2. **`audit_logs` 資料表屬於 STRICT RLS 層級**（`requireContext: true, allowUnfilteredQueries: false`）。未攜帶已驗證內容（context）的原始 `sql\`SELECT …\`` 查詢將拒絕回傳任何資料列——唯一合法的寫入來源是執行於真實 JWT 下的服務層程式碼路徑，或是 `'system'` 例外通道（例如資料庫遷移、背景工作者）。

## 記錄項目 {#what-gets-logged}

| 操作介面 | 動作前綴 |
|-----------------------------------------------|------------------------------------------|
| 使用者停權 / 封鎖 / 角色變更 | `admin.user.statusChanged`, `admin.user.roleChanged` |
| 角色 CRUD（平台層級） | `admin.role.created`, `admin.role.updated`, `admin.role.deleted` |
| 個別使用者平台權限覆寫 | `admin.user.permissionGranted`, `admin.user.permissionRevoked`, `admin.user.permissionsReplaced` |
| 個別員工組織權限覆寫 | `org.employee.permissionGranted`, `org.employee.permissionRevoked`, `org.employee.permissionsReplaced` |
| 強制轉移組織擁有權（管理員復原） | `admin.org.ownership.forceTransferred` |
| 組織生命週期（核准 / 停權 / 封鎖 / 驗證） | `org.approved`, `org.suspended`, `org.banned`, `org.verificationUpdated` |
| 商店審核管理 | `shop.approved`, `shop.suspended`, `shop.banned`, `commerce.shop.*` |
| 爭議處理 | `dispute.moderatorAssigned`, `dispute.resolved` |
| 驗證（針對使用者的特權操作） | `auth.password.reset`, `auth.totp.disabled`, `auth.pgp.disabled`, `auth.sessions.revoked` |

每一個會變更特權資源的管理端 RPC 方法，要嘛直接透過 `AuditLogRepository.log()` 寫入，要嘛委派給會執行此寫入的服務（[個別使用者覆寫](./overrides.md) 中的個別權限服務即為標準範本）。

## 復原與操作者擷取不變量 {#recovery--actor-capture-invariant}

管理員復原介面（`OrganizationsService.forceTransferOwnership`）要求操作者提供 `reason`（至少 8 個字元），並將其與執行復原的管理員 ID 一併寫入稽核日誌：

```ts
{
  actorId,                  // recovering admin (from JWT)
  actorType: 'admin',
  action: 'admin.org.ownership.forceTransferred',
  targetType: 'organization',
  targetId: orgId,
  details: { fromUserId, toUserId, reason },
}
```

相同的模式也適用於其他復原性質的操作；原因欄位在 RPC-zod schema 層級即被強制要求，因此不會因慣例而變成選填欄位。

## 讀取介面 {#read-surface}

管理介面透過 `Audit` RPC 服務進行讀取：

- `/admin/audit` — 全域動態清單，可依 `action`、`targetType`、`targetId` 與日期範圍篩選。
- 個別使用者／個別組織的稽核分頁 — 採用相同查詢，但範圍限定於該實體。

讀取路徑本身受 `admin.audit.view` 權限控管，並由 `audit_logs` 上的 STRICT RLS 原則提供雙重保護：

```ts
audit_logs: {
  policies: [
    allow('read', (ctx) => hasPermission(ctx.auth.permissions ?? [], 'admin.audit.view'), { name: 'adminAuditRead' }),
    deny(['create', 'update', 'delete'], undefined, { name: 'systemOnlyWrite' }),
  ],
  skipFor: ['system'],
  defaultDeny: true,
}
```

`@kysera/rls` 的 `deny(op, condition)` 會在條件為真時進行阻擋；若未傳入條件呼叫，則**一律**拒絕。搭配 `skipFor: ['system']`，除了 `'system'` 以外的所有角色都會被拒絕執行寫入操作，確保稽核項目只能透過已授權的服務層路徑寫入——絕不可能透過用戶端直接發出的原始 INSERT 寫入。

## 遮罩處理 {#redaction}

自由格式的 `details` 物件會依原樣寫入，並遵守兩項規則：

1. **絕對不可包含密碼、密鑰或權杖。** 慣用的格式為 `{ field: 'password', changed: true }`——僅記錄欄位已變更，而不記錄其值。
2. **針對自由格式文字欄位**（例如 `reason`），內容會保留操作者輸入的原始文字。稽核日誌僅供平台管理員內部使用。

針對歷史記錄進行的遮罩清理作業為獨立的批次任務——相關程序請參閱安全性檢查清單。

## 延伸閱讀 {#see-also}

- [權限](./permissions.md) — `admin.audit.view` 及其所屬的註冊表。
- [RLS 橋接](./rls-bridge.md) — `audit_logs` 上的 STRICT 層級保證。
- [心智模型](./mental-model.md) — 稽核機制如何將四個層級串聯起來。
