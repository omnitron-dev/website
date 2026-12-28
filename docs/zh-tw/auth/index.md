---
sidebar_position: 0
id: "zh-tw/auth/index"
slug: "/zh-tw/docs/auth"
title: "驗證與授權"
description: "尋找已實作的存取與權杖 API，並探索提案中的應用程式授權模型。"
locale: "zh-tw"
canonicalId: "auth/index"
canonicalSha256: "6efa25094fd1dfa2"
---

# 驗證與授權 {#authentication-authorisation}

:::info{title="實作狀態"}
[共享存取原則](./access-policy.md)、Titan JWT/工作階段配接器以及 Netron 授權閘門皆已實作。明確標記為 Design RFC 的頁面則描述額外的應用程式架構。目前的 Omnitron 常駐程式隨附 JWT 核發、工作階段生命週期，以及 `admin`、`operator` 與 `viewer` 角色（請參閱 [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) 中的 `OmnitronAuth`）。這些頁面描述了更廣泛的應用程式授權設計。如需已實作的常駐程式角色檢查，請參閱[操作員驗證](../omnitron/auth-rbac.md)。
:::

Titan/Omnitron 的驗證介面分為四層。每一層皆可獨立組合；您接下來要閱讀的頁面，應依據您想達成的目標來選擇。

| 如果您想…                                                      | 請從這裡開始                              |
|----------------------------------------------------------------|-------------------------------------------|
| 在伺服器與 UI 之間共享角色與權限 | [共享存取原則](./access-policy.md) |
| 驗證 JWT 並解析使用者                                          | [`@titan-auth` JWT 基本元件](../titan/modules/auth.mdx)（加上 `./preset/shared-session`、`./preset/session-authority` 與 `./owner-recovery`） |
| 依據角色 / 權限 / 原則限制 RPC 方法存取                        | [`@Auth` 裝飾器與 PolicyEngine](../titan/netron/authentication.md) |
| 組合權限字串（語法、萬用字元、階層）                           | [權限](./permissions.md)                  |
| 在角色之上為單一使用者授予額外權限                             | [個別使用者覆寫](./overrides.md)          |
| 套用屬性式條件（時間區間、MFA、IP）                            | [ABAC 條件](./abac-conditions.md)         |
| 將驗證情境投影至 `@kysera/rls` 原則                            | [RLS 橋接器](./rls-bridge.md)             |
| 擷取每項授權決策以供稽核                                       | [稽核軌跡](./audit-trail.md)              |
| 將權杖傳送至用戶端 — Cookie 或 Bearer，以及 CSRF               | [權杖核發與傳輸](./token-issuance.md)     |
| 了解這四層如何彼此配合                                         | [心智模型](./mental-model.md)             |
| 從 `@RequireRole(...)` 遷移至權限字串                          | [遷移指南：auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 初次整合者的閱讀順序 {#reading-order-for-first-time-integrators}

1. **[心智模型](./mental-model.md)** — 一頁篇幅、一張圖表，說明角色 / 權限 / 條件 / RLS 如何結合。
2. **[權限](./permissions.md)** — 語法、萬用字元、階層式前綴授權。讀過一次即可隨時查閱。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — 設定 JWT 驗證器與 `@Auth` 裝飾器。
4. 當您需要超越角色/權限的控制閘門（時段、MFA 進階驗證、請求 IP、功能旗標）時，請參閱 **[ABAC 條件](./abac-conditions.md)**。
5. 當您的控制閘門也需要套用於資料庫層時，請參閱 **[RLS 橋接器](./rls-bridge.md)**。
6. 當您需要在事後證明某項決策是如何做成時，請參閱 **[稽核軌跡](./audit-trail.md)**。

每個頁面皆連結回 [`recipes/api-service`](../titan/recipes/api-service.md) 與 [`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md) 中的可執行範例。
