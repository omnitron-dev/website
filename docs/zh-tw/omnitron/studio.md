---
id: "zh-tw/omnitron/studio"
slug: "/zh-tw/docs/omnitron/studio"
title: "Agent Studio 與自動化"
description: "建立包含主導模型的團隊、連線本機配接器、分配工作，並在流程編輯器中檢閱即時自動化提案。"
locale: "zh-tw"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio 與自動化 {#agent-studio-and-automation}

:::info{title="適用版本"}
Omnitron 0.4.15 包含團隊協作室、本機訂閱連接器、視覺化流程編輯器，以及可在建立前檢閱的專案範本。跨控制器代理委派、原生行動用戶端與裝置操作則為設計目標。[版本說明](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` 進入點會公開 `openStudioMcp`，用於回合範圍（turn-scoped）的本機工具端點。連接器會提供呼叫函式與中止訊號，並由協作室及其委派的回合決定哪些請求獲得授權。[API 索引](../reference/api-index.mdx)

## 與團隊協作 {#team-room}

在專案工作區中開啟 **Agent Studio → 新增團隊**。為協作室命名，選取支援協作室工具的主導模型，並選擇允許參與的其他提供者。設定最大成員數、委派次數與費用層級。您可以在傳送第一則訊息前先檢視空的團隊。

使用 `omnitron studio connect <project> --account <id> --provider <name>` 連線已安裝的配接器。Studio 會顯示所選帳號與工作區對應的指令。在控制器上執行 `omnitron studio doctor` 可檢查其可用性。Codex 與支援且已登入的 Claude Code 安裝皆可主導協作室。Antigravity 可使用其嚴格無頭（headless）配接器完成指派任務。內建的 Kimi 檢查會回報安裝是否可用；若要在協作室中執行 Kimi，則需要符合該安裝資格的連接器。

若要連線您自己的推論服務，請以管理員權限在控制器上執行連接器。連接器會呼叫 `OmnitronStudio.connectAdapter`，並以例如 `example.org/research` 的名稱，為單一 Console 帳號與專案宣告其模型。當該連接器提供協作室工具時，可將其選為主導模型；或是在指派工作前，於 **團隊限制 → 允許的配接器** 中加以啟用。當新的連接器加入時，現有團隊仍會保留原先已核准的提供者。

| 您的需求 | 操作位置 | 可驗證的項目 |
| --- | --- | --- |
| 向單一成員提問 | 在 **對話** 中選取收件者 | 日誌會記錄傳送者、收件者與提供者結果 |
| 在兩個模型之間分配工作 | **成員 → 新增成員**，接著前往 **任務**，或請主導模型進行委派 | 獨立的指派項目、狀態與回傳結果 |
| 保留雙方同意的限制條件 | **記憶 → 新增筆記** | 作者與修訂版本，包含有人搶先編輯該筆記時的衝突紀錄 |
| 將建議轉換為自動化流程 | **流程 → 在流程編輯器中開啟** | 原始工作區、可編輯的圖表、範例事件與建議的傳遞項目 |

主導模型可檢視已連線的模型目錄，並請求控制器招募合資格的專家模型。模型選擇會遵守協作室的提供者與價格限制。僅憑連接器宣告的模型名稱，無法得知其費用或能力。當指派的協作人員完成任務後，主導模型即可取得其結果，並在原本的提供者對話中進行彙整。

團隊成員可以讀取明確分享的回合與筆記。本機訂閱、提供者對話與操作員工作階段則會保持私密。若要將提案交給另一位管理員，請在協作室中選擇 **提交管理員檢閱** 並複製檢閱連結。該連結會在專案工作區中開啟共用的圖表，讓管理員在啟用前檢視其參數與範例效果。[建置磁碟空間流程](./flows.md)

## 試用 Agent Studio {#try-agent-studio}

1. 以操作員或管理員身分開啟 **工作區 → Agent Studio**。選取 Codex 或 Antigravity。在 **連線詳細資訊** 下方複製連線指令，並以擁有該訂閱的作業系統使用者身分在守護程序（daemon）主機上執行，同時讓該處理程序保持執行狀態。
2. 在系統工作區中選擇 **規劃專案**。描述工作內容與一項可觀察到的結果，例如：「記錄本機檢查的結果，以便我明天檢視。」分析師會進一步詢問缺少的細節，例如該檢查是隨選執行，還是需要常駐服務。
3. 當建議就緒時，開啟 **檢閱專案範本**。表單會顯示工作區目標路徑、確切的相依套件、指令、影響效果與原始碼檔案。您可以變更任何選項；當規劃有所變動時，伺服器會產生新的檢閱內容。
4. 管理員可以選擇 **建立專案** 來寫入並註冊已檢閱的檔案。產生的 README 會提供安裝與首次執行的指令。您也可以直接在 **專案** 中使用相同的表單。

針對現有的已註冊專案，請選取其工作區並在該處開啟對話。連接器會從已安裝的提供者 CLI 探索模型。您可以明確指定模型，或提供合資格的原則以依據任務與預算進行自動路由。每個完成的回合都會記錄提供者回報的 Token 數量。私密的暫存工作目錄會將對話與專案檔案隔離。**附加文字** 會將選取的文字加入可編輯的提示詞中。提供者會透過訂閱者的帳號接收送出的文字。

[選擇 Xec、Kysera 與服務](./projects.md#choose-a-project) 詳細說明了每個專案範本實際執行的內容。

## 將流程傳送至另一台控制器進行檢閱 {#peer-flow-review}

Omnitron 0.4.15 已包含此工作流程。兩台控制器都必須託管 **流程**，且傳送端控制器必須已納入接收端並核准其 SSH 主機金鑰。

此傳輸接受大小上限為 64 KiB、且包含 **手動輸入** 與 **本機通知** 節點的已儲存圖表，並會分享流程名稱、節點、通知文字與連線關係。Studio 訊息、記憶與提供者憑證皆會保留在原始控制器上。若是私密的 Studio 提案，請先使用 **提交管理員檢閱**，讓本機管理員能開啟已儲存的修訂版本。

1. **傳送端管理員。** 在專案中開啟已儲存的流程，並選擇 **與控制器分享**。選取接收節點、檢閱圖表，然後選擇 **準備公開要約（Public offer）**。透過您既有的通訊管道將公開要約提供給接收端管理員。
2. **接收端管理員。** 在同名專案中開啟 **流程**，若來源端有使用堆疊（stack），請選取相同的堆疊。選擇 **接收流程**，貼上要約，並與傳送端核對傳輸 ID、來源註冊資訊與圖表摘要。選擇 **核發邀請** 並回傳公開邀請。該邀請有效期限為十分鐘，且在草稿送達前可使用 **撤銷邀請** 加以收回。
3. **傳送端管理員。** 貼上邀請，核對接收端註冊資訊，然後選擇 **傳送已檢閱的圖表**。傳送端會在經驗證的 Netron 連線上驗證核發邀請的安裝實例，然後才傳送加密的圖表。雙方各自檢查自己的專案註冊資訊。
4. **接收端管理員。** 搭配原始要約使用 **檢查傳入傳輸**，接著點選 **開啟已接收的草稿**。目的地端會將一份未啟用的草稿及其收據一併記錄下來。預覽圖表後，在本機工作階段下另行核准啟用。現在每台控制器都能獨立編輯並操作各自的副本。

如果回覆遺失，請重新開啟原本已儲存的流程，選取相同的節點，貼上原本的邀請並選擇 **檢查收據**。一旦獲得接受，無論經過重新啟動、邀請過期或後續編輯，該傳輸都會回傳其最初的目的地草稿 ID 與修訂版本。若送達狀態仍未確認，請保留原始邀請供下次檢查使用。若未使用的邀請已遭撤銷或過期，則需要重新產生要約。

## 工作流程與目前限制 {#the-everyday-experience}

| 工作流程 | 0.4.15 已提供項目 | 尚待實作項目 |
| --- | --- | --- |
| 啟動專案 | 討論需求、檢視專案範本的檔案與相依套件，並在「專案」中核准建立 | 代理於獨立的簽出目錄中進行編輯並獨立驗收 |
| 變更現有專案 | 開啟其 Studio 協作室、附加選取文字、指派檢閱者並記錄結果 | 將代理建議的修補程式（patch）套用至工作樹 |
| 自動化維運操作 | 繪製圖表、預覽範例、檢閱修訂版本並追蹤傳遞收據 | 從同一個編輯器編輯並啟用另一台控制器的圖表 |
| 觀測網格狀態 | 選取已納入的節點與掛載點、觀察可用空間，並在重新連線後檢視缺口 | 重播監控控制器從未收到的取樣資料 |
| 使用手機操作 | 使用響應式 Console 追蹤任務與檢閱提案 | 原生行動用戶端與經同意的裝置操作 |

## 基礎架構與待辦工作 {#implementation-baseline}

於 2026 年 11 月 16 日依據 [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
與 [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
進行檢閱。下表說明該時期的歷史實作；上方導覽步驟則說明後續釋出的團隊協作室、回合範圍 MCP 與持久化流程收件匣。

| 現有實作 | 重用部分 | 距此設計可正式交付的差距 |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) 與 Xec Pipeline | 圖表驗證、執行、取消、修訂版本檢查與執行紀錄 | 僅支援手動觸發；重新啟動會將未完成工作標記為中斷；並非持久化的任意工作流程引擎 |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | 資料傳遞、相依性排序與擁有的指令範圍 | 任務狀態保存於記憶體中；JavaScript 回呼函式無法自動重播 |
| Omnitron 釋出與備份作業 | 範圍規劃、產物識別碼、特定作業日誌與對帳調節 | 對任意外部副作用缺乏通用的精確一次（exactly-once）契約 |
| Netron、Titan 與 Access | 通訊、生命週期、主體與原則基礎原語 | 執行範圍的代理委派與每個工具邊界上的強制執行 |
| [MCP 橋接器](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | 現有的本機操作員工具 | 在作為受限代理仲介使用前，通訊協定生命週期、驗證、取消與受限並行性仍需通過驗證 |
| Prism 與 Lumen | 共用 UI、互動式文件、本機搜尋與靜態發佈 | 原生行動轉譯器與更多工作流程操作的視覺化編排 |

該修訂版本的 MCP 橋接器會宣告固定的舊版通訊協定與版本、自行傳送初始化通知，並忽略取消通知。現有的本機操作員存取權不得被表示為沙盒化的代理身分。[代理安全性設計](./agents.md) 仍是委派與隔離的權威依據；本文件僅新增建立、聯邦與工作流程語意，而不會定義第二套權限系統。

## 協調與自動化參考系統 {#reference-systems}

| 參考系統 | 有價值的設計參考 | Omnitron 決策 |
| --- | --- | --- |
| [T3 Code 架構](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | 由伺服器端擁有的工作區、共用用戶端狀態、交易式意圖與副作用處理 | 保留這些邊界；使用 Netron/Titan 與現有的操作模型 |
| [T3 連線執行時期](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | 每個環境單一連線生命週期；將傳輸健康狀態與資料即時性分離 | 將共用同步機制置於 Netron 用戶端層，而非個別檢視畫面中 |
| [Impeccable](https://impeccable.style/docs/) | 產品情境、設計系統情境、聚焦評論與確定性設計檢查 | 內建版本化品質指引搭配獨立檢查；主觀評論仍標記為人工判斷 |
| [Claude Code 團隊](https://code.claude.com/docs/en/agent-teams) | 一位主導者、具名隊友、任務清單與指定收件人的訊息 | 每個聊天室成員皆可使用不同的本機配接器與提供者對話 |
| [OpenAI 代理編排](https://openai.github.io/openai-agents-python/multi_agent/) | 管理者在專家作業期間仍可保留責任歸屬 | 將指派群組的結果彙整為同一位主導者的單一後續處理 |
| [AutoGen 選擇器團隊](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) 與 [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | 角色選擇與明確終止條件 | 將參與權限繫結至已驗證的目錄，並限制每次操作員請求的子工作數量上限 |
| [Node-RED 概念](https://nodered.org/docs/user-guide/concepts) | 訊息驅動流程、可重用子流程與易於理解的組合方式 | 具型別連接埠以及明確的持久化、背壓與副作用策略 |
| [n8n 佇列模式](https://docs.n8n.io/hosting/scaling/queue-mode/) | 分離輸入入口、排隊工作與背景工作者 | 有上限的專案佇列與明確准入機制；執行仍保留在 Xec 中 |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | 明確的代理步驟、流程狀態與人工決策 | 代理步驟使用與其他進入點相同的任務契約與驗證器 |
| [Temporal 執行模型](https://docs.temporal.io/workflow-execution) 與 [Restate 動作](https://docs.restate.dev/foundations/actions) | 持久化的狀態轉換與已記錄的外部結果 | 採用明確的持久化語意，而不在無意間新增另一個執行服務 |

T3 Code 擁有真實的 [Expo/React Native 行動端用戶端](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
與 [Electron 桌面端外殼](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)。
然而，它的[產品分析](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
以及[伺服器帳號檔案系統邊界](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
並非此處所建議的預設架構。Omnitron 的代理工作區必須與控制器帳號及其他專案隔離，且此設計不需要任何第三方廠商分析服務。

這些皆為參考研究對象，而非選來直接複製的相依項目。T3 Code 採用
[MIT 授權](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE)。
Impeccable 的 [Apache-2.0 授權](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
與聲明適用於任何重複使用的素材。[n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
與 [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) 則依元件而有不同的授權邊界。任何程式碼重用皆須經過逐檔授權審查，並保留原始授權聲明。

## 單一執行路徑 {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| 層級 | 單一職責 |
| --- | --- |
| Netron | 具型別傳輸、經驗證的請求、訂閱與背壓控制；外部協定於邊界處進行適配 |
| Titan 與 Access | 服務生命週期、主體傳遞與共用策略評估 |
| Xec Core/Ops | 執行範圍、取消機制、目標管理、圖形驗證與可重用工作流程執行原語 |
| Omnitron | 專案、配置擺放、任務准入、持久化編排、操作收據與領域專屬對帳調節 |
| Prism | 一致的工作台控制項、圖形編輯、審查介面、無障礙性與共用設計權杖 |
| Lumen | 版本化的人類與代理文件、範例與工程指引 |
| Kysera/Titan Database | 交易式儲存庫與結構描述演進；不另設臨時的第二持久化層 |

將確定性圖形操作與可攜式任務語意保留在 Xec 中。Omnitron 則為該引擎提供持久化、主體與資源配接器。切勿為畫布實作一套重試排程器、為代理實作另一套，又為 CLI 實作第三套。也不要將任意 Xec 指令碼解讀為可安全重播的工作流程：它應被視為具有明確宣告副作用的顯式活動。

## 任務、執行、嘗試與副作用 {#task-run-attempt-and-effect}

**任務（task）** 擁有預期的結果與驗收契約。**執行（run）** 鎖定單一計畫、原始碼快照、策略與預算。**嘗試（attempt）** 代表某個步驟的單次執行。**副作用（effect）** 則在多次重試之間識別單一預期的外部變更。提供者對話會附加於執行之上；它並非權威性的執行狀態。

在單一交易中持久化命令去重、預期修訂版本檢查、狀態轉換與發件箱（outbox）意圖。工作者（worker）會在租約與隔離世代（fencing generation）的保護下認領發件箱項目。具備相同執行者範圍與酬載摘要的重複命令會回傳其原始收據；相同 ID 但酬載不同的請求則會被拒絕。絕對不可在該交易內部執行外部 I/O。

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

已請求取消並不等同於已完成取消。補償是一項經授權的新操作，並擁有其自身的結果；它不會抹除原始歷史紀錄。還原原始碼並不會回滾已寄出的電子郵件、付款或資料庫遷移。復原機制在重試未確認的副作用之前，必須先檢查接收方的收據。若缺乏冪等性或對帳調節支援，應暫停並等待決策，切勿承諾恰好一次（exactly-once）執行。

## 持久化記錄與協定邊界 {#durable-records}

以下為擬議的語意記錄，尚未成為匯出的 SDK 型別。應只定義一次執行時期結構描述，並從中推導出 TypeScript DTO、CLI 表單、Console 表單以及外部協定配接器。

| 記錄 | 必要識別資訊與繫結 |
| --- | --- |
| 任務契約 | 任務 ID、負責主體、需求修訂版本、驗收修訂版本、工作區與資料策略 |
| 執行計畫 | 執行 ID、任務修訂版本、原始碼／產物摘要、具型別步驟、目標、策略修訂版本與預算保留 |
| 授權（Grant） | 核發者、主體、受眾、上層委派、允許的操作／資源、到期時間與撤銷世代 |
| 決策 | 計畫摘要、執行者、決策內容、到期時間、一次性隨機數（nonce）與必要的職責分離 |
| 副作用意圖 | 執行／步驟／嘗試 ID、穩定副作用 ID、接收方、輸入摘要與重播類別 |
| 收據 | 副作用 ID、接收方身分、授權世代、觀測到的結果與證據參照 |
| 事件 | 串流 ID、有序序號、結構描述版本、因果／關聯 ID 與受限酬載參照 |
| 證據 | 準則 ID、驗證器身分／版本、產物／環境摘要、結果、完整性與保留產物參照 |

收據無法證明超出接收方所觀測範圍的事實。請對已接受、已開始、已成功、已失敗、已取消與未確認分別使用明確區分的結果狀態。絕對不要將逾時或遺失回應簡化歸類為「無副作用的失敗」。序列化的整數、時間單位以及缺漏／未知欄位皆須具備明確的結構描述。請保留結構化錯誤與受限的診斷資訊，但不可將機密資訊傳送給用戶端。

初始協定需要提供 inspect、validate、prepare、admit、observe、cancel、reconcile 與 compensate 等操作。唯讀方法不會啟動實際工作。prepare 會回傳確切的副作用與尚未解決的需求。admit 會以原子方式比對經過審查的摘要與目前相關的修訂版本。reconcile 則查詢現有操作；它不會在背後偷偷建立另一次執行。

透過現有的資料庫抽象層來持久化任務／執行狀態、決策、命令收據與待處理副作用。資源租約與唯一性約束可保護並行准入。請將大型日誌、媒體與產物排除在熱狀態資料列之外，改為儲存具備保留期限與存取中繼資料的受控參照。預算保留須跨越整個任務樹以交易方式執行，並在確認完成後歸還，而非依賴代理的估計值。請為復原與診斷預留容量，使過載的工作者不至於阻塞自身的取消流程。

訂閱會從每個串流各自的序號恢復，並具備有上限的緩衝區。當歷史紀錄經過壓縮（compacted）時，必須回傳明確的快照邊界；用戶端不得將不完整的重播合併至較新的投影狀態中。資料庫備份、還原與歷史紀錄壓縮，皆須在其宣告的保留期間內完整保存有效授權、未完成副作用與命令去重記錄。

## 視覺化程式與原始碼即同一產物 {#visual-programs-and-source}

針對可攜式工作流程子集，使用單一經過版本化與結構描述驗證的中間表示法（intermediate representation）。其中包含穩定的節點 ID、具型別的輸入／輸出連接埠、相依邊、副作用類別、目標參照、逾時設定、重試與補償策略、產物版本以及受限的資源需求。畫布座標僅為呈現用途的中繼資料，並不具備可執行語意。

此子集產生的 TypeScript 宣告與視覺化編輯器必須能夠透過同一份表示法進行雙向轉換（round-trip）而不遺失語意。任意的 TypeScript 程式碼會維持為鎖定的程式碼活動（code activity），並具備明確的輸入與輸出；系統不會將其暗自反編譯為可編輯的圖形。不支援的語法結構會如實顯示為不支援，絕不會以近似方式替代。

初始節點類型包含：輸入、具型別轉換、分支、有上限並行映射（bounded parallel map）、Xec 任務、Netron 操作、代理任務、驗證、人工決策、計時器與輸出。迴圈必須設定疊代次數或時間預算。會合（join）語意會區分全部完成、首個成功以及法定人數（quorum）結果。失敗與取消邊皆須明確指定。機密資訊採用由伺服器解析的參照，絕不使用畫布文字欄位存放。

流程修訂版本一旦獲得准入即不可變更。編輯會建立新的修訂版本，而進行中的執行仍會保留其原本鎖定的定義。對等待中的執行進行升級或遷移，屬於須經審查的操作，並會執行狀態結構描述相容性檢查。未來若要導入 cron、webhook 與事件觸發器，上線前必須具備持久化游標、去重機制、錯失觸發（misfire）策略、時區／日光節約時間行為與過載處理。

編輯器提供與畫布等價且支援鍵盤無障礙操作的步驟清單、具型別的連線錯誤提示、復原／重做、易於閱讀的差異比較（diff）以及各步驟的證據檢視。大型圖形會依需求延遲載入細節。行動端初期主要用於檢視與控制執行狀態；不會強迫小螢幕裝置重現桌面版畫布。

[自動化執行時期設計](./workflow-runtime.md)規範了此共用表示法的資料與控制語意、連接器契約、排程、除錯以及對照驗收情境。

## 代理聯邦遵循人類授權 {#agent-federation}

每項任務都必須有負責的人類或明確受管理的服務主體（service principal）。代理（agent）僅能在可委派的授權範圍內建立子任務。子任務會取得目前父級授權、專案原則、允許的目的地、執行範圍、有效期限與剩餘預算的交集。委派無法提高權限、重設預算或隱匿血緣關係（lineage）。

每個信任網域各自驗證其准入（admission）。簽章訊息會綁定傳送者、接收者、任務/執行 ID、酬載摘要（payload digest）、單次隨機數（nonce）與有效期限。遠端節點的功能通告（capability advertisement）僅描述相容性，並非存取授權。已註冊的節點會固定身分識別（pin identity）並維護重放保護（replay protection）。撤銷與網路分割（network-partition）的行為必須明確定義：新的變更操作需要目前有效的授權；已准入的效果則需要受限的圍堵控制（bounded containment）。

並行性（concurrency）以工作區、堆疊（stack）或其他受影響資源為單位。獨立專案可並行推進。兩個代理不能同時將同一個專案的衝突修訂版本升級發布（promote）。鎖定順序必須一致，並在提交時使用比較並交換（compare-and-set）；佇列競爭（queue contention）必須清晰可見。掛起的專案絕不能占用全艦隊層級（fleet-wide）的發布鎖定。

MCP 公開工具，[ACP](https://agentclientprotocol.com/get-started/introduction) 適配程式設計代理，而 [A2A](https://a2a-protocol.org/latest/specification/) 可提供外部任務互通性。這些協議皆終止於具備原則感知能力的配接器（policy-aware adapter）。內部通訊仍維持使用 Netron。提供者權杖（provider token）、傳輸工作階段（transport session）與 Omnitron 功能憑證（capability）屬於不同憑證，彼此絕不可互相替代或透傳。

## 隱私歸屬於每個邊界 {#privacy-on-each-edge}

原始碼、日誌、螢幕截圖、模型上下文與產生的產物（artifact）皆帶有擁有者、分類等級與允許的目的地。同一套原則適用於模型呼叫、代理委派、產物上傳、預覽與支援匯出（support export）。衍生摘要會保留來源限制，除非經授權的遮罩/解密級（redaction/declassification）操作建立了新的允許形式。

本地模型與私有託管推論屬於一等目標（first-class target）。雲端模型是必須明確決策的外送（egress）選擇，並須顯示提供者、端點與內容範圍。本地模型失敗時，絕不應靜默將其任務匯出至雲端提供者。即使推論在本地進行，模型輸出仍應視為不受信任。

代理工作者（agent worker）取得的是範圍受限的工作區與仲介工具（brokered tool），而非守護程式（daemon）的 Unix socket、Docker socket、主機家目錄或繼承的憑證儲存區。以控制器帳號取得不受限制的 shell 存取權，會使邏輯上的專案權限形同虛設。在實際的工作者環境中應拒絕主機掛載與未宣告的外送連線；並測試符號連結（symlink）、子行程與網路逃逸路徑。必須針對各平台回報作業系統與容器隔離的支援狀況。

## 網頁、桌面與行動裝置 {#clients-and-devices}

共用協定結構描述（schema）、同步機制、正規化網域狀態、命令 ID 與錯誤語意。為每個環境提供單一連線擁有者，並搭配受限重試與重放/快照復原機制。用戶端應分開顯示連線健康狀態與資料新鮮度（freshness）。切換環境時絕不靜默退回至另一個節點。

網頁端與桌面端使用 Prism/MUI。原生行動端轉譯器（renderer）必須共用 Prism 的設計權杖（token）與互動契約，同時使用原生平台控制項；MUI 的 DOM 元件並非 React Native 元件。在建立獨立的轉譯器前，應先抽離共用行為。應以實測的啟動時間、記憶體用量、更新與沙箱需求來評估桌面殼層（desktop shell），而非僅因品牌考量而選用。

伺服器端的執行會在用戶端關閉或休眠後繼續存在。離線用戶端可讀取標記的快取狀態並編輯草稿。破壞性命令不會靜默排入佇列等待後續執行。來自手機的核准操作，必須在伺服器端重新驗證確切的計畫摘要、目標修訂版本、呼叫者授權與有效期限。

通知僅包含不透明的事件參照，不包含原始碼或機密資訊。透過 APNs/FCM 發送原生推播會引入平台服務與中繼資料暴露風險；因此應將其設為選用功能並說明該邊界。私有部署可使用前景訂閱或明確設定的私有通知路由。

**管理行動裝置**與**使用行動用戶端**截然不同。註冊（enrollment）與裝置功能清單（capability manifest）決定允許的操作。必須尊重作業系統權限與使用者同意；iOS、Android、桌面與受管裝置 API 並不提供完全相同的控制能力。不支援的裝置操作應保持不可用狀態。

## 透過證據重用實現高速 {#speed-through-evidence-reuse}

驗證（qualification）證據僅能重用於其所測試的確切產物、相依性閉包（dependency closure）、驗證器版本與相關執行環境。將這些身分識別與結果一同儲存，並僅使受影響的相依性子圖失效。可變動的工作樹（working tree）絕不可與已封裝（sealed）的產物互換。針對目前目標授權、選定的發行版本與不可逆效果的檢查，在准入時仍須保持即時有效。

建置一次；傳輸內容定址（content-addressed）產物；重用經驗證的已安裝閉包；避免重複掃描與相依性複製。依據實際資料變更與所需的復原點來規劃備份工作。保留其新鮮度與一致性原則；切勿為了達成延遲目標而停用備份。在任何服務中斷前先暫存（stage）候選版本。

建議的基準測試設定檔：一個本地控制器、十個獨立專案、100 個等待中的執行作業、十個活躍工作者、10,000 筆保留的操作記錄、本地 SSD 以及分別量測的 LAN/WAN 路徑。以下為初期目標，而非目前宣稱的實測數據：

| 量測項目 | 驗收目標 |
| --- | --- |
| 本地快取的 `--help` / `--version` | p95 低於 100 ms；無控制器或套件樹掃描 |
| 准入已備妥的本地操作 | p95 低於 250 ms，不含明確需要的人類輸入 |
| UI 對本地輸入的回應 | p95 低於 100 ms；串流處理不得阻塞互動 |
| 在 LAN 上重新連線並建立新鮮度 | p95 低於 2 s，且快照大小受限 |
| 獨立專案間的干擾 | 受阻的執行作業不會對無關的准入造成全域序列化 |
| 已驗證的小型發行版本，從已安裝候選版本到節點驗收 | 目標 1–5 分鐘，並分開計算備份、傳輸與重新啟動時間 |

應回報冷啟動與暖啟動量測結果、酬載大小、硬體規格、失敗與逾時情況。切勿排除未成功的執行作業，或將前置作業移出計時路徑以製造效能提升的假象。

## 失敗與相容性規則 {#failure-and-compatibility}

| 情境 | 必要行為 |
| --- | --- |
| 工作者在認領（claim）前消失 | 另一個符合資格的工作者可認領未變更的意圖（intent） |
| 工作者在分派（dispatch）後消失 | 隔離（fence）其租約（lease）；在重新分派前對帳（reconcile）穩定的效果 ID |
| 控制器無法提交准入 | 該未提交的請求不得啟動任何效果 |
| 資料庫在作業期間變成不可用 | 不得准入新的變更；保留觀測到的結果以供對帳，不得偽造成功狀態 |
| 節點發生網路分割 | 限制已准入的作業範圍；在未隔離原始接收者前，不得將相同的非冪等效果轉移至另一節點 |
| 用戶端或模型斷線 | 伺服器擁有的作業與其預算依原則繼續執行；傳輸層重連不會建立新任務 |
| 兩個修訂版本競爭同一個工作區 | 以比較並交換提交其中一個修訂版本；另一個會收到衝突通知並需重新審查 |
| 執行時期或結構描述變更 | 在啟用前檢查支援的契約與遷移（migration）；保留相容的復原產物 |
| 執行期間預言機（oracle）變更 | 保留已固定的執行準則；新的驗收原則需要明確的新評估作業 |
| 回呼（callback）無法安全恢復 | 將其效果標記為未確認或中斷，並使用其宣告的對帳機制；切勿重放任意程式碼 |

錯誤注入（fault-injection）閘道必須涵蓋持久意圖、分派、外部效果與收據（receipt）提交之間的每個邊界。須針對真實的接收者與工作者執行這些測試，包含延遲/亂序回應與重複訊息。跨專案隔離、取消、撤銷與預算測試亦須在並行條件下執行。僅依賴模擬（mock-only）通過測試並不足夠。

## 實作順序與發布閘道 {#implementation-order}

1. **共用操作基礎建設：**驗證 MCP 生命週期與受限身分識別、集中管理結構描述與收據、新增持久效果對帳與範圍受限排程。錯誤注入測試須先於代理寫入權限實作。
2. **專案工作室（Project studio）：**現有專案檢視與一個新專案範本；本地/私有模型配接器；隔離的編輯、預覽與獨立驗收。使用[驗證測試框架](./agent-harness.md)作為執行契約。
3. **視覺化自動化：**透過 Prism 公開相同的可攜式 Xec 圖譜；CLI 與畫布產生完全一致的標準修訂版本與結果。
4. **聯邦（Federation）：**跨獨立的 Omnitron 節點新增接收者准入、預算保留、撤銷與重連測試。禁止無限制的遠端代理。
5. **用戶端：**先實作共用的網頁/桌面狀態，再加入原生行動端檢視、決策與通知；裝置控制功能依已驗證的能力逐步推出。

每個階段皆交付具備診斷與復原能力的完整垂直路徑。切勿發布未完成的按鈕，或將缺失的伺服器契約隱藏在純用戶端檢查之後。在開發這些功能期間，現有的應用程式操作仍維持可用。

## 需要驗證的構想，而非空喊的口號 {#ideas-to-prove}

- **依後果審查（Review by consequence）：**在提出變更前，顯示受影響的資源、資料目的地、停機時間與不可逆效果。在執行後，將該模型與實際操作收據進行比對。
- **選擇性重新驗證（Selective re-verification）：**維護從需求到產物與證據的相依性圖譜，使變更的不變量（invariant）精確地使依賴它的證明失效。以刻意遺漏邊的方式測試失效器（invalidator）。
- **具備私密內容的可攜式證據（Portable evidence with private contents）：**另一個節點無須接收原始碼或日誌，即可驗證產物身分與驗收來源（provenance）。對證據主體的存取屬於另一項獨立授權；簽章證明的是來源，而非惡意驗證者主張的真實性。
- **在邊界內贏得的自主權（Autonomy earned within a boundary）：**重複成功的評估可能會推薦範圍更窄的預核准操作手冊（playbook）。它本身絕不會授予新的權限、變更預言機或增加預算。

這些皆為既有技術的擬議組合。其價值必須相對於更簡單的實作進行衡量，並不預先假定其新穎性或普遍優越性。
