---
sidebar_position: 0
id: "zh-tw/auth/index"
slug: "/zh-tw/docs/auth"
title: "身份驗證與授權"
description: "查找已實作的存取與權杖 API，並進一步探索擬議中的應用程式授權模型。"
locale: "zh-tw"
canonicalId: "auth/index"
canonicalSha256: "f7eadce22db5bbb7"
---

# 身份驗證與授權 {#authentication-authorisation}

:::info{title="實作狀態"}
[共享存取政策](./access-policy.md)、Titan JWT／工作階段配接器與 Netron 授權閘道皆已實作。明確標示為「設計 RFC」（Design RFC）的頁面則描述額外的應用程式架構。目前的 Omnitron 常駐程式內建 JWT 核發、工作階段生命週期，以及 `admin`、`operator` 與 `viewer` 角色（請參閱 [services-reference](../omnitron/services-reference.md#omnitronauth--authrpc-servicets) 中的 `OmnitronAuth`）。這些頁面描述的是更廣泛的應用程式授權設計。如需了解已實作的常駐程式角色檢查，請參閱[操作員身份驗證](../omnitron/auth-rbac.md)。
:::

Titan/Omnitron 的驗證介面分為四個層級。每一層都可獨立組合；請依據您要達成的目標選擇接下來要閱讀的頁面。

| 如果您想要…                                                    | 從這裡開始                                |
|----------------------------------------------------------------|-------------------------------------------|
| 在伺服器與 UI 之間共享角色與權限                               | [共享存取政策](./access-policy.md)        |
| 驗證 JWT 並解析使用者                                          | [`@titan-auth` JWT 原語](../titan/modules/auth.mdx) |
| 依據角色／權限／政策管制 RPC 方法                              | [`@Auth` 裝飾器與 PolicyEngine](../titan/netron/authentication.md) |
| 組合權限字串（語法、萬用字元、階層結構）                       | [權限](./permissions.md)                  |
| 在現有角色之外為單一使用者授予權限                             | [個別使用者覆寫](./overrides.md)          |
| 套用屬性型條件（時間區間、MFA、IP）                            | [ABAC 條件](./abac-conditions.md)         |
| 將驗證上下文投影至 `@kysera/rls` 政策                          | [RLS 橋接](./rls-bridge.md)               |
| 擷取每一項授權決策以供稽核                                     | [稽核軌跡](./audit-trail.md)              |
| 將權杖傳送至用戶端 — Cookie 或 Bearer，以及 CSRF               | [權杖核發與傳輸方式](./token-issuance.md) |
| 了解這四個層級如何協同運作                                     | [心智模型](./mental-model.md)             |
| 從 `@RequireRole(...)` 遷移至權限字串                          | [遷移指南：auth v1 → v2](../titan/migrations/auth-1-to-2.md) |

## 初次整合者的閱讀順序 {#reading-order-for-first-time-integrators}

1. **[心智模型](./mental-model.md)** — 一頁篇幅、一張圖表，
   說明角色／權限／條件／RLS 如何結合。
2. **[權限](./permissions.md)** — 語法、萬用字元、
   階層式前綴授權。讀過一次即可隨時查閱參考。
3. **[`@titan-auth`](../titan/modules/auth.mdx)** — 設定
   JWT 驗證器與 `@Auth` 裝飾器。
4. **[ABAC 條件](./abac-conditions.md)** — 當您需要
   角色／權限以外的閘道控制時（時段限制、MFA 強化驗證、
   請求 IP、功能旗標）。
5. **[RLS 橋接](./rls-bridge.md)** — 當您的閘道控制也需要
   套用至資料庫層級時。
6. **[稽核軌跡](./audit-trail.md)** — 當您需要在事後證明
   某項決策是如何做出來的。

每個頁面皆可連結回
[`recipes/api-service`](../titan/recipes/api-service.md) 與
[`recipes/multi-tenant-saas`](../titan/recipes/multi-tenant-saas.md)
中的可執行範例。
