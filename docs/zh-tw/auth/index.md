---
sidebar_position: 0
id: "zh-tw/auth/index"
slug: "/zh-tw/docs/auth"
title: "驗證與授權"
description: "探索已實作的存取與權杖 API，接著深入了解提案中的應用程式授權模型。"
locale: "zh-tw"
canonicalId: "auth/index"
canonicalSha256: "b4ee3486931112a4"
---

# 驗證與授權 {#authentication-authorisation}

:::info{title="實作狀態"}
[共享存取原則](./access-policy.md)、Titan JWT/工作階段介面卡及 Netron 授權閘道均已完成實作。明確標記為「Design RFC」的頁面描述了額外的應用程式架構。目前的 Omnitron 守護程式提供 JWT 簽發、工作階段生命週期管理，以及 `admin`、`operator` 和 `viewer` 角色（請參閱 [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) 中的 `OmnitronAuth`）。這些頁面說明了更廣泛的應用程式授權設計。關於已實作的守護程式角色檢查，請參閱[操作員驗證](../omnitron/auth-rbac.md)。
:::

Titan/Omnitron 的驗證介面分為四個層級。每一層皆可獨立組合；您可以根據當下想完成的任務，選擇接下來要閱讀的頁面。

| 如果您想要… | 請從這裡開始 |
|----------------------------------------------------------------|-------------------------------------------|
| 在伺服器與 UI 之間共享角色與權限 | [共享存取原則](./access-policy.md) |
| 驗證 JWT 並解析使用者 | [`@titan-auth` JWT 基本元件](../titan/modules/auth.mdx)（加上 `./preset/shared-session`、`./preset/session-authority` — 依 `service_role` + `sessions.resolve` 管控的 `SessionAuthorityService` — 用於限定範圍 S2S `ServiceTokenPolicy` 權杖的 `./preset/service-token`，以及用於離線代碼/Passkey 復原的 `./owner-recovery`） |
| 依角色 / 權限 / 原則管控 RPC 方法 | [`@Auth` 裝飾器與 PolicyEngine](../titan/netron/authentication.md) |
| 組合權限字串（語法、萬用字元、階層架構） | [權限](./permissions.md) |
| 在單一使用者現有角色之上額外授予權限 | [個別使用者覆寫](./overrides.md) |
| 套用屬性型條件（時間區間、MFA、IP） | [ABAC 條件](./abac-conditions.md) |
| 將驗證內容投影至 `@kysera/rls` 原則 | [RLS 橋接器](./rls-bridge.md) |
| 擷取每項授權決策以供稽核 | [稽核軌跡](./audit-trail.md) |
| 將權杖傳送至用戶端 — Cookie 或 Bearer，以及 CSRF | [權杖簽發與傳輸](./token-issuance.md) |
| 了解這四個層級如何協同運作 | [心智模型](./mental-model.md) |
| 從 `@RequireRole(...)` 遷移至權限字串 | [遷移指南：驗證 v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 初次整合者的閱讀順序 {#reading-order-for-first-time-integrators}

1. **[心智模型](./mental-model.md)** — 一頁內容與一張圖表，說明角色 / 權限 / 條件 / RLS 如何結合運作。
2. **[權限](./permissions.md)** — 語法、萬用字元與階層式前綴授權。讀過一次即可隨時查閱。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — 設定 JWT 驗證器與 `@Auth` 裝飾器。
4. **[ABAC 條件](./abac-conditions.md)** — 當您需要角色/權限之外的閘道控制時使用（例如時段、MFA 進階驗證、請求 IP、功能旗標）。
5. **[RLS 橋接器](./rls-bridge.md)** — 當您的閘道控制也需要套用至資料庫層時使用。
6. **[稽核軌跡](./audit-trail.md)** — 當您需要在事後證明某項決策當時是如何做成的時候使用。

每個頁面皆連結回 [`recipes/api-service`](../titan/recipes/api-service.md) 與 [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) 中的可執行範例。
