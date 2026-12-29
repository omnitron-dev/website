---
sidebar_position: 0
id: "zh-tw/auth/index"
slug: "/zh-tw/docs/auth"
title: "身分驗證與授權"
description: "尋找已實作的存取與權杖 API，並進一步探索提案中的應用程式授權模型。"
locale: "zh-tw"
canonicalId: "auth/index"
canonicalSha256: "fbae63ebf0100013"
---

# 身分驗證與授權 {#authentication-authorisation}

:::info{title="實作狀態"}
[共用存取原則](./access-policy.md)、Titan JWT／工作階段配接器以及 Netron 授權閘門皆已實作完成。明確標註為「Design RFC」的頁面則描述了額外的應用程式架構。目前的 Omnitron 常駐程式內建了 JWT 簽發、工作階段生命週期管理，以及 `admin`、`operator` 與 `viewer` 角色（請參閱[服務參考](../omnitron/services-reference.md#omnitronauth--authrpc-servicets)中的 `OmnitronAuth`）。這些頁面旨在說明更廣泛的應用程式授權設計；如需了解已實作的常駐程式角色檢查機制，請參閱[操作員身分驗證](../omnitron/auth-rbac.md)。
:::

Titan／Omnitron 的驗證與授權介面分為四個層級。每一層皆可獨立組合；您可以依據目前要處理的任務，選擇接下來要閱讀的頁面。

| 如果您想要…… | 請從這裡開始 |
|----------------------------------------------------------------|-------------------------------------------|
| 在伺服器與 UI 之間共用角色與權限 | [共用存取原則](./access-policy.md) |
| 驗證 JWT 並解析使用者 | [`@titan-auth` JWT 基礎元件](../titan/modules/auth.mdx)（另有 `./preset/shared-session`、`./preset/session-authority` — 受 `service_role` + `sessions.resolve` 保護的 `SessionAuthorityService` — 以及用於離線驗證碼／密碼金鑰復原的 `./owner-recovery`） |
| 依據角色／權限／原則為 RPC 方法設定存取閘門 | [`@Auth` 裝飾器與 PolicyEngine](../titan/netron/authentication.md) |
| 組合權限字串（語法、萬用字元、階層結構） | [權限](./permissions.md) |
| 在單一使用者現有角色之外額外授予權限 | [個別使用者覆寫](./overrides.md) |
| 套用屬性導向條件（時段、MFA、IP） | [ABAC 條件](./abac-conditions.md) |
| 將驗證內容對應至 `@kysera/rls` 原則 | [RLS 橋接](./rls-bridge.md) |
| 記錄每一筆授權決策以供稽核 | [稽核軌跡](./audit-trail.md) |
| 將權杖傳送至用戶端 — Cookie 或 Bearer 權杖，以及 CSRF 防護 | [權杖簽發與傳輸](./token-issuance.md) |
| 了解這四個層級如何協同運作 | [心智模型](./mental-model.md) |
| 從 `@RequireRole(...)` 遷移至權限字串 | [遷移指南：auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 初次整合的建議閱讀順序 {#reading-order-for-first-time-integrators}

1. **[心智模型](./mental-model.md)** — 單頁搭配一張圖表，說明角色／權限／條件／RLS 如何結合運作。
2. **[權限](./permissions.md)** — 語法、萬用字元、階層式前綴授權。讀過一次，隨時查閱。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — 設定 JWT 驗證器與 `@Auth` 裝飾器。
4. **[ABAC 條件](./abac-conditions.md)** — 當您需要超越角色／權限層級的存取閘門（例如時段限制、MFA 進階驗證、請求來源 IP、功能旗標）時參閱。
5. **[RLS 橋接](./rls-bridge.md)** — 當您的存取閘門也必須套用至資料庫層級時參閱。
6. **[稽核軌跡](./audit-trail.md)** — 當您需要在事後證明某項授權決策的依據與過程時參閱。

每個頁面皆附有連結，可回頭查閱 [`recipes/api-service`](../titan/recipes/api-service.md) 與 [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) 中的可執行範例。
