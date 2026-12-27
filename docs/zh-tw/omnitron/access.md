---
id: "zh-tw/omnitron/access"
slug: "/zh-tw/docs/omnitron/access"
title: "Console 存取權限"
description: "Console 與 CLI 共用的人員角色、有效 RPC 權限、帳號管理與撤銷機制。"
locale: "zh-tw"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Console 存取權限 {#console-access}

**存取權限（Access）**頁面（`/access`）會顯示目前帳號的權限。管理員可以建立帳號、變更角色並撤銷工作階段。`omnitron access` 會呼叫相同的 `OmnitronAccess` 服務。此服務執行於配備 PostgreSQL 與稽核服務的 master 節點上。

## 跨介面統一原則 {#one-policy-across-interfaces}

背景服務（daemon）會透過 Titan 的 `@Public({ auth: … })` 中繼資料發布方法。`OmnitronAccess.describe()` 會從實際註冊於 Netron 的服務讀取該中繼資料，並使用 Titan 的存取驗證器與授權管理員進行評估。瀏覽器會收到一份 `service.method` 能力目錄，而不會另外維護第二套角色與動作的對應矩陣。

| 角色 | 適用用途 | 範例 |
| --- | --- | --- |
| `viewer` | 觀察基礎設施 | 狀態、日誌、指標、健康狀態與部署紀錄 |
| `operator` | 操作應用程式 | 包含 viewer 的讀取權限，加上生命週期、部署與受允許的節點操作 |
| `admin` | 管理控制平面 | 包含 operator 的操作權限，加上帳號、組態、密鑰、SSH 終端機與任意程式碼自動化 |

追蹤讀取（`getTrace`、`queryTraces`、`getServiceMap`）允許 `viewer` 存取。
追蹤擷取寫入（`ingestSpan`、`ingestBatch`）會寫入監控資料，因此需要
`operator` 或 `admin` 權限；viewer 權限不包含提交遙測資料。
這些 RPC 方法不會隱含授予機器身分存取權。

這些是現有的背景服務角色，透過 `@omnitron-dev/access/roles` 定義。確切的授權來自各個 RPC 方法本身，而非此摘要。`service_role` 屬於獨立的機器身分，無法指派給人員帳號。

Prism 精簡的 `@omnitron-dev/prism/auth` 進入點提供權限守衛，而不會匯入驗證表單或版面配置。Console 會使用該權限目錄來管控導覽列、頁面進入、異動控制項與對話框。當頁面處於可見狀態時，目錄會每 15 秒重新整理一次；若重新整理失敗，則會清除目前的有效授權，直到驗證成功為止。角色變更會由伺服器端獨立於此重新整理間隔之外立即強制執行。

目錄中的授權描述的是方法層級的規則。在呼叫期間仍會套用資源擁有權、作用中工作階段及其他檢查。需要呼叫引數的動態原則會標示為**條件式（Conditional）**，UI 不會預先推測性地授予這些權限。隱藏介面控制項絕對不能取代伺服器端授權。

## 管理帳號 {#manage-accounts}

在**存取權限 → Console 帳號（Console accounts）**中，請以符合需求且權限最小的角色建立具名帳號。建立時的預設角色為 viewer。使用者名稱允許 1–128 個字母、數字及 `. _ @ + -`，且必須以字母或數字開頭。初始密碼與後續變更密碼採用相同的驗證規則：至少 15 個 Unicode 字元且最多 256 個 UTF-8 位元組。帳號列表與稽核詳細資料中絕不會包含任何密鑰。

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

在終端機中，`--password-stdin` 會開啟隱藏輸入提示；若透過管線傳入則會讀取至 EOF 為止。請勿將密碼放在 shell 引數或提交至版本控制的指令碼中。在瀏覽器中建立帳號必須使用 HTTPS，僅本機開發的迴圈位址（loopback）例外。

帳號列表最多包含 100 筆項目與一個接續游標。請使用 `omnitron access users --after <id>` 取得下一頁，並支援全域 `--json` 選項。

### 並行登入 {#concurrent-sign-ins}

針對同一帳號的密碼驗證失敗次數會在 PostgreSQL 中累計，即使多個請求同時抵達亦然。一旦帳號遭鎖定，在記錄的解除期限之前將拒絕新的登入請求。成功登入時會重新檢查目前的密碼紀錄、鎖定狀態與角色，接著在單一交易內建立工作階段並重設計數器；若資料庫發生失敗，兩項寫入都會回滾。當 Console 請求透過 HTTP 或 WebSocket 抵達服務時，皆適用相同原則。

## 變更角色與撤銷工作階段 {#change-roles-and-revoke-sessions}

請先檢視目前的角色，再將其作為預期的先前值提交：

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

角色變更會在 PostgreSQL 中序列化執行，並在交易內部重新驗證操作者。若預期的先前角色已過時，變更將會失敗，而不會覆寫另一位管理員所做的修改。最後一位管理員無法被降級。人員管理員無法變更自己的角色，請由另一位管理員操作。僅限擁有者使用的本機 CLI 則保留其作業系統授權的復原路徑。

變更角色會在同一筆交易中刪除該帳號的所有工作階段並記錄 `account.role.change`。建立帳號會記錄 `account.create`；明確撤銷則會記錄 `account.sessions.revoke`。若稽核寫入失敗，整個交易會回滾。您可以在**稽核（Audit）**頁面或使用 `omnitron audit --resource account` 檢視這些事件。

稽核軌跡會區分人員或本機 CLI 呼叫端（`user`）、控制平面對等節點（`service`）以及自主背景服務作業（`system`）。服務會保留其已驗證的主體 ID；擁有 ID 並不會使其被視為人員。Console 與 CLI 會在該 ID 旁顯示服務類型。既有的稽核資料列會保留其原始證據，不會追溯重新標記。

交易提交後，背景服務會使快取的權杖失效，並移除已核准連線之持久對等端（persistent peers）的權限。撤銷之後，已在進行中的驗證也無法恢復快取的授權。SSH 會在每次操作以及每兩秒一次的生命週期巡檢時檢查作用中的工作階段。該帳號須重新登入以取得新角色。

每次已驗證的 HTTP、WebSocket 與 TCP 呼叫也都會檢查其核准的身分。人員 JWT 必須具備作用中的 master 工作階段（`sid`）；僅有已簽章的角色而無工作階段並不足以通過驗證。角色變更會直接拒絕既有的對等端連線，而不會在通過方法閘門後才更改其權限。即使 Socket 仍保持連線，過期的 JWT 也必須重新換發。工作階段存放區中斷時會回傳 `503 SESSION_STORE_UNAVAILABLE`，而不會誤判為已撤銷。

事件訂閱在每次傳遞前都會重新檢查權限。每個對等端同時僅有一筆傳送中的訊息、最多 256 個排隊事件與 1 MiB 的排隊酬載；單一事件上限為 256 KiB。一旦發生授權失敗、傳遞逾時或溢位，串流便會關閉，讓 Console 恢復為輪詢模式。這是一條即時通知串流，而非可重播的事件日誌；重新連線會重新整理並取得具權威性的最新狀態。

撤銷只會結束工作階段，不會停用帳號或變更密碼，帳號擁有者仍可重新登入。變更個人密碼會保留呼叫者目前的工作階段，並撤銷其餘工作階段。登出同樣會使受影響工作階段的快取權限失效。

## 適用範圍與擴充點 {#scope-and-extension-points}

Console 角色控管的是基礎設施管理。應用程式使用者、組織成員資格與租戶專屬原則屬於應用程式的存取層；請參閱[驗證與授權](../auth/index.md)。在 Console 中選取專案僅用於篩選工作區，**並非**租戶安全邊界。

此版本僅管理上述三個固定的背景服務角色，未提供自訂角色編輯、依專案授權、邀請、帳號停權、SSO、通行密鑰（passkeys）或 MFA 註冊等功能。僅憑資料庫中的雙因素欄位並不會啟用這些流程。在將相關控制項公開於 Console 之前，請先透過共用存取原則與伺服器端授權實作這類功能。

## 啟用方式 {#activation}

請將 master 後端與 Console 作為同一版發行同步更新。在切換所提供的
前端之前，請先對已重新啟動的 master 執行 `omnitron access show` 進行驗證。
不含 `OmnitronAccess` 的舊版背景服務無法提供權限目錄；
此時新版 UI 會拒絕存取，而不會自行推測授權。請參閱
[Console 建置工作流程](./console.md#production-build)，了解如何在不取代執行中前端的情況下暫存驗證資產。

## 實作與驗證 {#implementation-and-validation}

相關實作位於 `apps/omnitron/src/services/access.rpc-service.ts`、`shared/roles.ts`、`shared/dto/access.ts` 與 `webapp/src/auth/access.tsx`。新增的公開方法會自動出現在權限目錄中；新的 UI 動作則必須使用其具型別的 RPC 權限。

整合測試會實際驗證 PostgreSQL 交易與 HTTP 授權：包含角色邊界、過時編輯、最後一位管理員保護、稽核失敗回滾以及快取權杖撤銷。另一項獨立的 HTTP 迴歸測試則驗證 viewer 可以讀取追蹤資料，但無法寫入 Span 或 Batch，且遭拒絕的呼叫絕對不會抵達收集器。瀏覽器測試涵蓋待決授權、重新整理失敗、帳號變更與 viewer 隔離。終端機專屬的擁有權與限制請參閱 [SSH 工作區](./terminal.md)。

## 自動化與未來代理程式 {#automation-and-future-agents}

Xec 管線（pipeline）方法需要 `admin` 權限，包含讀取定義與執行歷史紀錄。每次執行都會重新驗證人員工作階段，並要求具備持久性稽核意圖及經審閱的定義修訂版本。operator 的應用程式生命週期權限並不包含任意 shell 執行能力。請參閱 [Xec 自動化](./automation.md)。

發行建置遵循相同邊界：operator 會使用已註冊專案所宣告的設定來建置專案程式碼。若要指定明確的 SDK 來源或非空的環境變數覆寫，在執行前必須經由重新驗證的管理員並具備持久性稽核意圖，因為兩者皆可能改變程式碼工具所執行的內容。稽核紀錄僅包含環境變數名稱而不含其值；若在稽核寫入期間遭到撤銷，建置將會被阻止啟動。

本機 MCP 伺服器會使用背景服務擁有者的管理用 Unix Socket。在代理程式用戶端中選擇工具並不會縮減該底層權限，它並非委派身分。嵌入式代理程式需要由代理協調器（broker）、隔離的 worker 以及由此相同存取層評估的資源範圍授權所組成；[代理程式設計](./agents.md)描述了此邊界與驗收測試。該委派路徑目前尚未啟用。
