---
id: "zh-tw/omnitron/access"
slug: "/zh-tw/docs/omnitron/access"
title: "Console 存取權限"
description: "Console 與 CLI 共用的人員角色、有效 RPC 權限、帳號管理與撤銷機制。"
locale: "zh-tw"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Console 存取權限 {#console-access}

**Access** 頁面（`/access`）會顯示目前帳號的權限。管理員可以建立帳號、變更角色與撤銷工作階段。`omnitron access` 會呼叫相同的 `OmnitronAccess` 服務。此服務執行於配備 PostgreSQL 與稽核服務的主節點（master）上。

## 跨介面的單一原則 {#one-policy-across-interfaces}

背景服務（daemon）會透過 Titan `@Public({ auth: … })` 中繼資料發佈方法。`OmnitronAccess.describe()` 會從實際註冊於 Netron 的服務讀取該中繼資料，並透過 Titan 的存取驗證器與授權管理員進行評估。瀏覽器端接收的是 `service.method` 功能目錄，而不會另外維護第二份角色與操作對應矩陣。

| 角色 | 適用對象與用途 | 範例 |
| --- | --- | --- |
| `viewer` | 觀測基礎架構 | 狀態、日誌、指標、健康檢查與部署紀錄 |
| `operator` | 操作應用程式 | 具備 viewer 讀取權限，加上生命週期管理、部署與經允許的節點操作 |
| `admin` | 管理控制平面（control plane） | 具備 operator 操作權限，加上帳號、設定、機密資訊、SSH 終端機與任意程式碼自動化 |

追蹤讀取（`getTrace`、`queryTraces`、`getServiceMap`）允許檢視者存取。
追蹤擷取（`ingestSpan`、`ingestBatch`）會寫入監控資料，需要
`operator` 或 `admin` 權限；檢視者存取權限不包含提交遙測（telemetry）資料。
這些 RPC 方法不會隱含授予機器身分存取權限。

以上為現有的背景服務角色，透過 `@omnitron-dev/access/roles` 定義。確切的授權來自各個 RPC 方法本身，而非這份摘要。`service_role` 是獨立的機器身分，無法指派給人員帳號。

Prism 精簡的 `@omnitron-dev/prism/auth` 進入點提供權限防護（guards），而不需匯入驗證表單或版面配置。Console 會使用該目錄來控管導覽、頁面進入、變更操作控制項與對話框。當頁面可見時，它每 15 秒會重新整理一次；若重新整理失敗，則會清除有效授權直到驗證成功為止。角色變更會由伺服器端獨立於此重新整理間隔之外立即強制執行。

目錄授權描述的是方法層級的規則。資源擁有權、線上工作階段與其他檢查在呼叫期間仍會適用。需要呼叫參數的動態原則會標記為 **Conditional**，UI 不會推測性地授予這些權限。隱藏介面控制項絕不能取代伺服器端授權。

## 管理帳號 {#manage-accounts}

在 **Access → Console accounts** 中，請以符合需求的最低權限角色來建立具名帳號。建立時預設為 viewer。使用者名稱允許 1–128 個字母、數字與 `. _ @ + -`，且必須以字母或數字開頭。初始密碼與後續變更密碼均採用相同驗證規則：至少 15 個 Unicode 字元且最多 256 個 UTF-8 位元組。機密資訊絕不會包含在帳號列表或稽核詳細資料中。

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

在終端機中，`--password-stdin` 會開啟隱藏輸入提示。管線（pipe）輸入會持續讀取直到 EOF。切勿將密碼放在 shell 引數或簽入版本控制的腳本中。在瀏覽器中建立帳號需要 HTTPS，僅本機開發的迴環位址（loopback）例外。

帳號列表每次最多包含 100 筆項目與一個接續游標。請使用 `omnitron access users --after <id>` 取得下一頁。亦支援全域 `--json` 參數。

### 並行登入 {#concurrent-sign-ins}

即使多個請求同時抵達，同一帳號的密碼驗證失敗次數仍會在 PostgreSQL 中累積。一旦遭到鎖定，該帳號會拒絕新的登入嘗試，直到記錄的解除期限為止。成功登入時，系統會重新檢查目前的密碼紀錄、鎖定狀態與角色，然後在單一交易（transaction）中建立工作階段並重設計數器。若資料庫發生錯誤，兩項寫入都會回復（rollback）。當 Console 請求透過 HTTP 或 WebSocket 抵達服務時，均適用相同原則。

## 變更角色與撤銷工作階段 {#change-roles-and-revoke-sessions}

請先檢視目前的角色，然後將其作為預期的先前值提交：

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

角色變更會在 PostgreSQL 中序列化執行，並在交易內部重新驗證操作者。過期的預期角色值會失敗，而不會覆寫另一位管理員的變更。最後一位管理員無法被降級。人員管理員無法變更自己的角色；請改由另一位管理員進行。僅限擁有者使用的本機 CLI 仍保留經作業系統授權的復原路徑。

變更角色會在同一交易中刪除該帳號的工作階段，並記錄 `account.role.change`。建立帳號會記錄 `account.create`；明確撤銷則會記錄 `account.sessions.revoke`。如果稽核寫入失敗，整個交易會回復。您可以在 **Audit** 頁面或使用 `omnitron audit --resource account` 檢視這些事件。

稽核軌跡會區分人員或本機 CLI 呼叫端（`user`）、控制平面對等端（`service`）以及自主背景服務作業（`system`）。服務會保留其經驗證的主體 ID；擁有 ID 並不會使其成為人員帳號。Console 與 CLI 會在該 ID 旁顯示服務類型。現有的稽核資料列會保留其原始佐證，不會事後重新標記。

提交（commit）後，背景服務會使快取的權杖（token）失效，並移除已准入之持續連線對等端的權限。撤銷後，正在進行中的驗證也無法還原快取的授權。SSH 會在每次操作以及每兩秒一次的生命週期掃描期間檢查線上工作階段。該帳號須重新登入以取得其新角色。

每次經過驗證的 HTTP、WebSocket 與 TCP 呼叫也都會檢查其准入身分。人員 JWT 需要有效的主節點工作階段（`sid`）；僅有已簽章的角色而無工作階段並不足夠。角色變更會拒絕現有的對等端，而非在通過方法閘門後才更改其權限。即使 socket 保持連線，過期的 JWT 也必須更新。工作階段儲存區中斷時會回傳 `503 SESSION_STORE_UNAVAILABLE`，而非誤判為已撤銷。

事件訂閱會在每次傳送前重新檢查授權。每個對等端同一時間允許一筆傳送中資料、最多 256 個佇列事件與 1 MiB 的佇列酬載（payload）；單一事件上限為 256 KiB。若發生授權失敗、傳送逾時或溢位，系統會關閉串流，讓 Console 恢復輪詢（polling）。這是即時通知串流，而非可重播的事件日誌；重新連線將會重新整理權威狀態。

撤銷只會結束工作階段；不會停用帳號或變更其密碼。帳號擁有者可以重新登入。變更個人密碼會保留呼叫端自身的工作階段，並撤銷其他工作階段。登出也會使受影響工作階段的快取授權失效。

## 範圍與擴充點 {#scope-and-extension-points}

Console 角色控管的是基礎架構管理。應用程式使用者、組織成員資格與租戶專屬原則屬於應用程式的存取層；請參閱[驗證與授權](../auth/index.md)。在 Console 中選取專案僅用於篩選工作區，**並非**租戶安全邊界。

此版本僅管理這三種固定的背景服務角色。尚未包含自訂角色編輯、依專案授權、邀請、帳號停權、SSO、一般 Console 使用者登入的密碼金鑰（passkey）或 MFA 註冊（安裝擁有者復原則使用位於 `/auth/owner-recovery/enroll` 的獨立委託 passkey 註冊程序；請參閱[安裝擁有者復原](./auth-rbac.md#installation-owner-recovery)）。單靠資料庫的雙因素驗證欄位並不會啟用這些流程。在 Console 中公開相關控制項之前，請先透過共用存取原則與伺服器端授權來實作這類功能。

## 啟用方式 {#activation}

請將主節點後端與 Console 作為同一版本一併更新。在切換線上服務的前端之前，
請先針對重新啟動後的主節點驗證 `omnitron access show`。
不包含 `OmnitronAccess` 的舊版背景服務無法提供權限目錄；
屆時新版 UI 會拒絕存取，而不會自行臆測授權。若要在不替換執行中前端的情況下
預備（staging）驗證資源，請參閱 [Console 建置工作流程](./console.md#production-build)。

## 實作與驗證 {#implementation-and-validation}

實作位於 `apps/omnitron/src/services/access.rpc-service.ts`、`shared/roles.ts`、`shared/dto/access.ts` 與 `webapp/src/auth/access.tsx`。新的公開方法會自動出現在目錄中；新的 UI 操作則必須使用其具型別的 RPC 權限。

整合測試會演練真實的 PostgreSQL 交易與 HTTP 授權：包含角色邊界、過期編輯、最後一位管理員保護、稽核失敗回復以及快取權杖撤銷。另一項獨立的 HTTP 迴歸測試會驗證檢視者可以讀取追蹤但無法
擷取 span 或批次資料，且遭拒絕的呼叫絕不會抵達收集器（collector）。
瀏覽器測試則涵蓋待定授權、重新整理失敗、帳號變更與檢視者隔離。關於終端機專屬的擁有權與限制，請參閱 [SSH 工作區](./terminal.md)。

## 自動化與未來代理 {#automation-and-future-agents}

Xec 管線方法需要 `admin` 權限，包含讀取定義與執行歷史紀錄。每次執行都會重新驗證人員工作階段，並要求具備持久性稽核意圖及經審閱的定義修訂版本。操作者的應用程式生命週期權限並不授予任意 shell 執行能力。請參閱 [Xec 自動化](./automation.md)。

發佈建置（release build）遵循相同的邊界：操作者使用其宣告的設定來建置已註冊的專案程式碼。
在執行前，明確的 SDK 來源或非空的環境變數覆寫
都需要經過重新驗證的管理員身分與持久性稽核意圖。
這兩者皆可能改變所執行的程式碼工具。稽核紀錄僅包含
環境變數名稱，不包含其值；在稽核寫入期間若發生權限撤銷，
將會阻止建置啟動。

本機 MCP 伺服器使用背景服務擁有者的管理用 Unix socket。代理用戶端中的工具選擇並不會縮減底層的權限；它並非委派身分。嵌入式代理需要中介器（broker）、隔離的工作程序以及由同一存取層評估的資源範圍授權；[代理設計](./agents.md)說明了此邊界與驗收測試。該委派路徑目前尚未啟用。
