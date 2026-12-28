---
id: "zh-tw/omnitron/studio"
slug: "/zh-tw/docs/omnitron/studio"
title: "Agent Studio 與自動化"
description: "建立包含主導模型的團隊、連接本機配接器、共用工作並在流程編輯器中檢視即時自動化提案。"
locale: "zh-tw"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio 與自動化 {#agent-studio-and-automation}

:::info{title="可用性"}
Omnitron 0.4.15 包含團隊討論室、本機訂閱連接器、視覺化流程編輯器，以及可在建立前檢視的專案範本。跨控制器代理委派、原生行動用戶端與裝置操作目前為設計目標。[版本說明](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` 進入點會公開 `openStudioMcp`，以提供回合範圍（turn-scoped）的本機工具端點。連接器負責提供呼叫函式與中止訊號，而討論室及其委派的回合則決定哪些請求已獲授權。[API 索引](../reference/api-index.mdx)

## 與團隊協作 {#team-room}

在專案工作區中開啟 **Agent Studio → 新增團隊**。為討論室命名，選擇支援討論室工具的主導模型，並挑選允許參與的其他提供者。設定成員人數上限、委派次數上限與成本層級。在發送第一則訊息之前，您可以先檢視這個空白團隊。

使用 `omnitron studio connect <project> --account <id> --provider <name>` 連接已安裝的配接器。Studio 會顯示所選帳號與工作區對應的指令。在控制器上執行 `omnitron studio doctor` 即可檢查其可用性。Codex 與支援且已登入的 Claude Code 安裝環境可作為討論室的主導模型。Antigravity 則可透過其嚴格的無頭（headless）配接器完成指派的工作。內建的 Kimi 檢查會回報安裝環境是否可用；若要在討論室中執行 Kimi，則需要專為該安裝環境驗證的連接器。

若要連接您自己的推論服務，請以管理員權限在控制器上執行連接器。連接器會呼叫 `OmnitronStudio.connectAdapter`，並以諸如 `example.org/research` 的名稱為單一 Console 帳號與專案宣告其模型。當該連接器提供討論室工具時，可將其選為主導模型，或在指派工作前於 **團隊限制 → 允許的配接器** 中啟用。當新連接器加入時，現有團隊仍會保留其先前已核准的提供者。

| 您想要 | 操作位置 | 可驗證的內容 |
| --- | --- | --- |
| 向單一成員提問 | 在 **聊天** 中選擇收件者 | 日誌會標明發送者、收件者與提供者結果 |
| 在兩個模型之間分工 | **成員 → 新增成員**，接著前往 **任務**，或請主導模型委派 | 獨立的任務指派、狀態與回傳結果 |
| 保留達成共識的限制條件 | **記憶 → 新增筆記** | 作者與修訂版本，包含有人先一步編輯筆記時產生的衝突資訊 |
| 將建議轉換為自動化流程 | **流程 → 在流程編輯器中開啟** | 原始工作區、可編輯的圖表、範例事件與建議的傳遞項目 |

主導模型可以檢視已連接的模型目錄，並請求控制器徵召具備資格的專家模型。模型選擇會遵循討論室的提供者與價格限制。僅憑連接器宣告的模型名稱，並無法得知其成本或能力。當指派的工作者模型完成作業後，其結果會提供給主導模型，以便在原本的提供者對話中進行統整。

團隊成員可以讀取明確共用的回合與筆記。本機訂閱、提供者對話以及操作員工作階段則維持私密。若要將提案交由其他管理員審查，請在討論室中選擇 **提交給管理員審查** 並複製審查連結。該連結會在專案工作區中開啟共用的圖表，讓管理員在啟用前先檢視其參數與範例執行效果。[建置磁碟空間流程](./flows.md)

### 本機連接器 CLI、模型原則與自訂配接器 {#studio-cli-and-model-policy}

從控制器主機檢查已安裝的提供者 CLI，並連接本機訂閱配接器：

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **並行度與承載上限：** `--jobs` 接受 `1–8` 個並行回合（預設為 `1` 個進行中、`16` 個排隊中）。單則訊息與附加文字片段的上限為 `32 KiB`。中斷的回合會提供明確的控制選項：**停止回合**、**重試相同請求** 與 **撤回請求**。
- **職責與模型選擇原則：** 每個 Studio 指派都會宣告一項職責——`analyst`（`general`/`reasoning`）、`engineer`（`code`）、`reviewer`（`reasoning`/`code`）或 `operator`（`general`/`reasoning`）。這些職責決定預期的交付成果（`analysis`、`patch`、`review`、`runbook`），但絕不會取代 Omnitron RBAC。共用的瀏覽器安全輔助函式（`assertStudioAssignment`、`selectStudioModel`、`studioRoleRequirements`、`studioCatalogFromListing`、`createStudioProviderInput`、`studioUsageReport`）在進行自動選擇時需要明確的 `maxPrice` 或 `maxCostTier` 上限，會依碼位順序以模型 ID 打破平手，將缺少的權杖或計費計數器保留為 `null`（絕非 `0`），並在重試時拒絕靜默降級回退。
- **自訂提供者配接器：** 本機管理員程序會透過 `UnixSocketTransport` 連線，以具備命名空間的提供者 ID（例如 `example.org/research`）為每個帳號宣告最多 `32` 個目錄，並在 `OmnitronStudio` 上執行 `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` 迴圈，同時透過 `openStudioMcp` → `OmnitronStudio.teamTool` 提供回合範圍的工具。

## 試用 Agent Studio {#try-agent-studio}

1. 以操作員或管理員身分開啟 **工作區 → Agent Studio**。選擇 Codex 或 Antigravity。在 **連線詳細資訊** 下方複製連線指令，並以擁有該訂閱的作業系統使用者身分在守護程序主機上執行，同時保持該程序持續執行。
2. 在系統工作區中選擇 **規劃專案**。描述工作內容與一項可觀察到的結果。例如：「記錄本機檢查的結果，讓我明天能夠查看。」分析師會追問缺少的細節，例如該檢查是隨選執行，還是需要常駐服務。
3. 當建議準備就緒時，開啟 **檢視專案範本**。表單會顯示目標工作區位置、確切的相依套件、指令、影響效果與原始碼檔案。您可以變更任何選項；當計畫變更時，伺服器會推導出新的審查內容。
4. 管理員可以選擇 **建立專案** 來寫入並註冊已審查的檔案。產生的 README 會提供安裝與首次執行的指令。您也可以直接在 **專案** 中使用相同的表單。

對於已註冊的現有專案，請選擇其工作區並在該處開啟對話。連接器會從已安裝的提供者 CLI 探索可用模型。您可以明確挑選模型，或提供符合條件的原則，以依據任務與預算進行自動路由。每個已完成的回合都會記錄提供者回報的權杖計數。私密的暫存工作目錄會將對話與專案檔案隔離開來。**附加文字** 會將選取的文字加入可編輯的提示詞中，提供者則會透過訂閱者的帳號接收所提交的文字。

[選擇 Xec、Kysera 與服務](./projects.md#choose-a-project) 詳細說明了每個專案範本會執行的確切內容。

## 將流程傳送給另一台控制器進行審查 {#peer-flow-review}

Omnitron 0.4.15 已包含此工作流程。兩台控制器都必須託管 **流程**，且傳送端控制器必須已納管接收端並核准其 SSH 主機金鑰。

此傳輸接受大小上限為 64 KiB、且包含 **手動輸入** 與 **本機通知** 節點的已儲存圖表。它會共用流程名稱、節點、通知文字與連線關係；Studio 訊息、記憶與提供者憑證則會留在來源端控制器上。針對私密的 Studio 提案，請先使用 **提交給管理員審查**，讓本機管理員能夠開啟已儲存的修訂版本。

1. **傳送端管理員。** 在專案中開啟已儲存的流程，並選擇 **與控制器共用**。選取接收節點、檢視圖表，然後選擇 **準備公開邀請要約**。透過您已建立的通道將該公開要約交給接收端管理員。
2. **接收端管理員。** 在相同名稱的專案中開啟 **流程**，若來源端有使用堆疊，請選擇相同的堆疊。選擇 **接收流程**，貼上要約並向傳送端驗證傳輸 ID、來源註冊資訊與圖表摘要。選擇 **核發邀請** 並傳回公開邀請。該邀請的有效期為十分鐘，且在草稿送達前可使用 **撤銷邀請** 加以撤回。
3. **傳送端管理員。** 貼上邀請、驗證接收端註冊資訊，並選擇 **傳送已審查的圖表**。傳送端會在經驗證的 Netron 連線上先確認核發方的安裝環境，再傳送加密後的圖表。雙方會各自檢查自己的專案註冊資訊。
4. **接收端管理員。** 搭配原始要約使用 **檢查傳入的傳輸**，接著點擊 **開啟收到的草稿**。目標端會一併記錄一份未啟用的草稿與其收據。請預覽圖表，並在本地工作階段下另外核准啟用。之後，每台控制器皆可獨立編輯並運作各自的複本。

如果回覆遺失，請重新開啟原本已儲存的流程、選取相同的節點、貼上原始邀請並選擇 **檢查收據**。一旦獲接受，即使歷經重新啟動、邀請過期與後續編輯，該次傳輸仍會回傳其最初的目標端草稿 ID 與修訂版本。若交付狀態仍未確認，請保留原始邀請以供下次檢查；已撤銷或過期且未使用的邀請則需要重新建立要約。

## 工作流程與目前限制 {#the-everyday-experience}

| 工作流程 | 0.4.15 已提供 | 尚待實作項目 |
| --- | --- | --- |
| 啟動專案 | 討論需求、檢視專案範本的檔案與相依套件，並在「專案」中核准建立 | 在隔離的檢出環境中進行代理編輯並獨立驗收 |
| 變更現有專案 | 開啟其 Studio 討論室、附加選取的文字、指派審查者並記錄結果 | 將代理提出的修補程式套用至工作樹 |
| 自動化操作 | 繪製圖表、預覽範例、審查修訂版本並追蹤交付收據 | 從同一個編輯器編輯並啟用另一台控制器的圖表 |
| 觀察網格 | 選取已納管的節點與掛載點、觀察可用空間並在重新連線後檢查缺口 | 重播監控控制器從未收到的取樣資料 |
| 透過手機工作 | 使用響應式 Console 追蹤任務並審查提案 | 原生行動用戶端與經授權的裝置操作 |

## 基礎架構與剩餘工作 {#implementation-baseline}

於 2026 年 11 月 16 日依據 [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
與 [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
進行檢視。下表說明該歷史實作；上述操作導覽則說明隨後釋出的團隊討論室、回合範圍（turn-scoped）MCP 與持久化流程收件匣。

| 現有實作 | 可重用部分 | 此設計交付前的缺口 |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) 與 Xec Pipeline | 圖形驗證、執行、取消、修訂版本檢查與執行記錄 | 僅支援手動觸發；重新啟動會將未完成的工作標記為已中斷；並非具持久性的通用工作流程引擎 |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | 資料傳遞、相依性排序與所屬命令範圍 | 任務狀態保存於記憶體中；JavaScript 回呼無法自動重播 |
| Omnitron 發布與備份操作 | 具範圍界定的計畫、構件識別、選定操作日誌與對帳（reconciliation） | 對於任意外部副作用尚無通用的精確一次（exactly-once）契約 |
| Netron、Titan 與 Access | 通訊、生命週期、主體（principal）與原則原語 | 執行範圍（run-scoped）代理委派與每個工具邊界的強制執行 |
| [MCP 橋接器](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | 現有的本機操作員工具 | 作為受限代理中介層使用前，通訊協定生命週期、驗證、取消與有界並行度皆須經過資格驗證 |
| Prism 與 Lumen | 共用 UI、互動式文件、本機搜尋與靜態發布 | 原生行動端算繪器與額外工作流程操作的視覺化編寫功能 |

該修訂版本的 MCP 橋接器會宣告固定的舊版通訊協定與版本、自行發送初始化通知，
且會忽略取消通知。現有的本機操作員存取權限不得被表示為沙箱化的代理身分。
[代理安全性設計](./agents.md) 仍是委派與隔離的權威依據；本文件僅新增建立、聯合與工作流程語意，
而不會定義第二套權限系統。

## 協調與自動化參考系統 {#reference-systems}

| 參考對象 | 有價值的設計參考 | Omnitron 決策 |
| --- | --- | --- |
| [T3 Code 架構](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | 伺服器擁有的工作區、共用用戶端狀態、交易式意圖與副作用處理 | 保留這些邊界；使用 Netron/Titan 與現有的操作模型 |
| [T3 連線執行時期](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | 每個環境單一連線生命週期；將傳輸健康度與資料新鮮度分離 | 將共用同步機制置於 Netron 用戶端層，而非個別檢視中 |
| [Impeccable](https://impeccable.style/docs/) | 產品背景資訊、設計系統背景資訊、聚焦評論與決定性設計檢查 | 內建版本化品質指引加上獨立檢查；主觀評論仍標記為判斷意見 |
| [Claude Code 團隊](https://code.claude.com/docs/en/agent-teams) | 單一領隊、具名隊友、任務清單與具定址訊息 | 每個討論室成員皆可使用不同的本機配接器與供應商對話 |
| [OpenAI 代理編排](https://openai.github.io/openai-agents-python/multi_agent/) | 在專家代理執行工作時，管理者可保留責任 | 將指派群組的結果彙整為同一領隊的單一後續追蹤 |
| [AutoGen selector 團隊](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) 與 [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | 角色選擇與明確終止 | 將參與資格繫結至已驗證的目錄，並限制每次操作員請求的子工作上限 |
| [Node-RED 概念](https://nodered.org/docs/user-guide/concepts) | 訊息驅動流程、可重用子流程與易於理解的組合方式 | 具型別連接埠以及明確的持久化、背壓與副作用原則 |
| [n8n 佇列模式](https://docs.n8n.io/hosting/scaling/queue-mode/) | 分離連入接收、佇列工作與工作節點 | 有界專案佇列與明確准入機制；執行仍保留在 Xec 中 |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | 明確的代理步驟、流程狀態與人工決策 | 代理步驟使用與其他進入點相同的任務契約與驗證器 |
| [Temporal 執行](https://docs.temporal.io/workflow-execution) 與 [Restate 動作](https://docs.restate.dev/foundations/actions) | 具持久性的狀態轉換與已記錄的外部結果 | 採用明確的持久性語意，而不悄悄引入另一個執行服務 |

T3 Code 擁有真實的 [Expo/React Native 行動端用戶端](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
與 [Electron 桌面端外殼](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)。
其 [產品分析](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
與 [伺服器帳號檔案系統邊界](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
並非本文件建議的預設做法。Omnitron 的代理工作區必須與控制器帳號及其他專案隔離，
且此設計不需要任何第三方分析服務。

上述僅為參考研究對象，而非選來複製的相依項目。T3 Code 採用
[MIT 授權](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE)。
Impeccable 的 [Apache-2.0 授權](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
與相關聲明適用於任何重用素材。[n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
與 [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md)
則依元件不同而有不同的授權邊界。任何程式碼重用皆須針對個別檔案進行授權審查並保留相關聲明。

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
| Netron | 具型別傳輸、已驗證請求、訂閱與背壓；外部通訊協定於邊緣層進行配接 |
| Titan 與 Access | 服務生命週期、主體傳播與共用原則評估 |
| Xec Core/Ops | 執行範圍、取消、目標、圖形驗證與可重用工作流程執行原語 |
| Omnitron | 專案、配置、任務准入、具持久性的編排、操作收據與領域特定對帳 |
| Prism | 一致的工作台控制項、圖形編輯、審查介面、無障礙性與共用設計權杖（design tokens） |
| Lumen | 版本化的人類與代理文件、範例與工程指引 |
| Kysera/Titan 資料庫 | 交易式儲存庫與結構定義演進；不建立臨時的第二套持久化層 |

將決定性圖形操作與可攜式任務語意保留在 Xec 中，
由 Omnitron 向該引擎提供持久化、主體與資源配接器。
切勿為畫布實作一套重試排程器、為代理實作另一套，再為 CLI 實作第三套。
也不要將任意 Xec 指令碼解讀為可安全重播的工作流程：
它是一個具有已宣告副作用的明確活動。

## 任務、執行、嘗試與副作用 {#task-run-attempt-and-effect}

**任務（task）** 擁有預期成果與驗收契約。**執行（run）** 鎖定單一計畫、
來源快照、原則與預算。**嘗試（attempt）** 是某個步驟的一次執行。
**副作用（effect）** 則在多次重試之間識別單一預期的外部變更。
供應商對話會附加至執行上，但它並非權威的執行狀態。

在同一個交易中持久化命令去重、預期修訂版本檢查、狀態轉換與寄件匣（outbox）意圖。
工作節點會在租約與隔離世代（fencing generation）下認領寄件匣項目。
具有相同操作者範圍與承載摘要的重複命令會傳回其原始收據；
具有相同 ID 但不同承載的命令則會遭到拒絕。切勿在該交易內部執行任何外部 I/O。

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

已請求取消不等於已完成取消。補償是一個帶有自身結果的全新已授權操作；
它不會抹除原始歷史記錄。還原來源程式碼並不會復原已寄出的電子郵件、
付款或資料庫遷移。復原機制在重試未確認的副作用之前，
必須先檢查接收方的收據。若缺乏冪等性或對帳支援，
應暫停並等待決策，而不要承諾精確一次執行。

## 持久化記錄與通訊協定邊界 {#durable-records}

以下為建議的語意記錄，目前尚未匯出為 SDK 型別。
應只定義一次執行時期結構描述，並從中衍生 TypeScript DTO、CLI 表單、Console 表單與外部通訊協定配接器。

| 記錄 | 必要識別資訊與繫結 |
| --- | --- |
| 任務契約 | 任務 ID、負責主體、需求修訂版本、驗收修訂版本、工作區與資料原則 |
| 執行計畫 | 執行 ID、任務修訂版本、來源/構件摘要、具型別步驟、目標、原則修訂版本與預算保留 |
| 授權（Grant） | 核發者、主體、受眾、上層委派、允許的操作/資源、到期時間與撤銷世代 |
| 決策 | 計畫摘要、操作者、決策內容、到期時間、一次性 nonce 與必要的職責分離 |
| 副作用意圖 | 執行/步驟/嘗試 ID、穩定副作用 ID、接收方、輸入摘要與重播類別 |
| 收據 | 副作用 ID、接收方身分、授權世代、觀察到的結果與證據參照 |
| 事件 | 串流 ID、有序序號、結構描述版本、因果/關聯 ID 與有界承載參照 |
| 證據 | 準則 ID、驗證器身分/版本、構件/環境摘要、結果、完整性與保留的構件參照 |

收據所能證明的範圍不會超過接收方所觀察到的內容。應針對「已接受（accepted）」、
「已開始（started）」、「已成功（succeeded）」、「已失敗（failed）」、「已取消（cancelled）」
與「未確認（unconfirmed）」使用明確區分的結果狀態，切勿將逾時或遺失回覆簡併為「失敗且無副作用」。
序列化的整數、時間單位以及缺席/未知欄位皆須有明確的結構描述。
應保留結構化錯誤與有界診斷資訊，同時避免將機密資料傳送至用戶端。

初始通訊協定需要包含檢視（inspect）、驗證（validate）、準備（prepare）、准入（admit）、
觀察（observe）、取消（cancel）、對帳（reconcile）與補償（compensate）等操作。
唯讀方法不會啟動工作。準備操作會傳回確切的副作用與未解決的需求。
准入操作會以不可分割的方式比較已審查的摘要與目前的相關修訂版本。
對帳操作會查詢現有操作，而不會暗中建立另一次執行。

透過現有的資料庫抽象層持久化任務/執行狀態、決策、命令收據與待處理副作用。
資源租約與唯一性限制可保護並行准入。應將大型日誌、媒體與構件排除在熱狀態資料列之外，
改為儲存附帶保留期限與存取中繼資料的受控參照。
預算保留在整個任務樹中皆具備交易性，並依確認完成的結果歸還，而非依據代理的預估值。
必須為復原與診斷預留容量，使過載的工作節點無法阻塞自身的取消程序。

訂閱會從每個串流的序號恢復，並具備有界緩衝區。
當歷史記錄已被壓縮時，應傳回明確的快照邊界；
用戶端不得將不完整的重播合併至較新的投影狀態中。
資料庫備份、還原與歷史壓縮必須在其宣告的保留期間內，
保留有效的授權、未完成的副作用與命令去重記錄。

## 視覺化程式與原始碼是同一個成品 {#visual-programs-and-source}

針對可攜式工作流程子集，使用單一經版本控管且通過結構描述（schema）驗證的中介表示法。其中包含穩定的節點 ID、具型別的輸入／輸出埠、相依邊、效應類別、目標參照、逾時設定、重試與補償原則、成品版本以及受限的資源需求。畫布座標屬於呈現中繼資料，不具備可執行語意。

此子集產生的 TypeScript 宣告與視覺化編輯器必須能透過同一套表示法進行雙向往返轉換而不遺失語意。任意的 TypeScript 程式碼會維持為具備明確輸入與輸出的鎖定程式碼活動（pinned code activity），不會被靜默反編譯成可編輯的圖形。不支援的結構會如實標示為不支援，絕不以近似方式替代。

初始節點包含：輸入、具型別轉換、分支、受限平行映射（bounded parallel map）、Xec 任務、Netron 操作、代理程式任務、驗證、人工決策、計時器與輸出。迴圈必須設定迭代次數或時間預算。會合（join）語意會區分全部完成、首個成功結果與法定人數（quorum）結果。失敗邊與取消邊皆須明確定義。密鑰使用由伺服器解析的參照，絕不使用畫布文字欄位儲存。

流程修訂版本一旦獲得准入即不可變動；編輯會建立新的修訂版本。執行中的任務會保留其原本鎖定的定義。對等待中的執行作業進行升級或遷移屬於受審查的操作，且須經過狀態結構描述相容性檢查。未來的排程（cron）、Webhook 與事件觸發器在發佈前，必須先具備永續游標、重複資料刪除、錯失觸發原則、時區／日光節約時間行為及過載處理機制。

編輯器提供與畫布等效且支援鍵盤無障礙操作的步驟清單、具型別的連線錯誤提示、復原／重做、易讀的差異比對以及各步驟的佐證資料。大型圖表會依需求載入詳細資訊。行動裝置初期專注於檢視與控制執行作業；不會強迫小螢幕重現桌面版畫布。

[自動化執行時期設計](./workflow-runtime.md) 針對此共享表示法詳細規範了資料與控制語意、連接器合約、排程、除錯以及比較性驗收情境。

## 代理程式聯邦遵循人類權限 {#agent-federation}

每項任務都有一位負責的人類或受明確管理的服務主體（service principal）。代理程式僅能在可委派的授權範圍內建立子任務。子任務會取得目前父任務權限、專案原則、允許的目的地、執行範圍、有效期限及剩餘預算的交集。委派操作無法提高權限、重設預算或隱匿血緣關係。

每個信任網域皆自行驗證其准入資格。簽章訊息會綁定傳送者、接收者、任務／執行 ID、承載摘要、單次隨機數（nonce）與有效期限。遠端節點的功能通告僅描述相容性，並不構成存取授權。已註冊的節點會鎖定身分並維持重放保護（replay protection）。撤銷與網路分區行為皆有明確定義：新的變更操作需要當前有效的授權；已准入的效應則需要受限的隔離控管。

並行控制以工作區、堆疊或其他受影響的資源為單位。彼此獨立的專案可同時推進。兩個代理程式不能同時升級同一個專案中互相衝突的修訂版本。鎖定順序必須一致，並在認可時使用比較並交換（compare-and-set）；佇列爭用情形必須清晰可見。單一卡住的專案絕不能佔用整個機群層級的發佈鎖定。

MCP 用於公開工具，[ACP](https://agentclientprotocol.com/get-started/introduction) 用於適配編碼代理程式，而 [A2A](https://a2a-protocol.org/latest/specification/) 則可提供外部任務互通能力。這些協定皆終止於具備原則感知能力的配接器，內部通訊仍維持使用 Netron。供應商權杖、傳輸工作階段與 Omnitron 能力權限屬於不同的憑證，任何一者皆不得直接透傳作為另一者的替代品。

## 隱私屬於每一條邊界 {#privacy-on-each-edge}

原始碼、日誌、螢幕截圖、模型上下文與產生的成品皆帶有擁有者、機密分級及允許的目的地。模型呼叫、代理程式委派、成品上傳、預覽與支援匯出皆適用相同原則。除非經由授權的遮罩／解密操作建立新的允許形式，否則衍生摘要仍須保留來源的存取限制。

本地模型與私有託管推論屬於一等目標（first-class targets）。雲端模型則是審慎的外部流出（egress）選擇，介面須明確顯示供應商、端點與內容範圍。本地模型發生失敗時，絕不會靜默將其任務匯出至雲端供應商。即使推論在本地執行，模型的輸出仍視為不可信任。

代理程式工作節點只會取得作用域受限的工作區與經仲介代理的工具，而非守護程序的 Unix socket、Docker socket、主機家目錄或繼承而來的憑證存放區。若允許以控制器帳號執行無限制的 shell 存取，將會架空邏輯層級的專案權限。必須在實際的工作節點環境中拒絕主機掛載與未宣告的外部網路流出，並測試符號連結、子程序與網路逃逸路徑。作業系統與容器隔離支援度必須依各平台分別回報。

## 網頁、桌面與行動裝置 {#clients-and-devices}

各用戶端應共享協定結構描述、同步機制、正規化網域狀態、命令 ID 與錯誤語意。為每個環境配置單一連線擁有者，並搭配受限重試與重放／快照復原機制。用戶端須分別顯示連線健康狀態與資料新鮮度。切換環境時絕不會靜默容錯移轉至另一個節點。

網頁版與桌面版採用 Prism/MUI。原生行動裝置轉譯器必須共享 Prism 的設計權杖（token）與互動合約，同時使用原生平台控制項；MUI 的 DOM 元件並非 React Native 元件。在建立獨立轉譯器之前，應先抽離共享行為。評估桌面外殼時應依據實測的啟動時間、記憶體用量、更新機制與沙盒需求，而非僅基於品牌考量做選擇。

即使用戶端關閉或進入休眠，伺服器端的執行作業仍會持續運行。離線用戶端可讀取已標記的快取狀態並編輯草稿。破壞性命令不會被靜默排入佇列等待稍後執行。從手機核准操作時，伺服器端會重新驗證確切的計畫摘要、目標修訂版本、呼叫者權限與有效期限。

通知僅包含不透明的事件參照，不包含原始碼或密鑰。透過 APNs/FCM 進行原生推播會引入平台服務並帶來中繼資料暴露風險，因此應設為選用功能並明確說明該邊界。私有部署可使用前景訂閱或明確設定的私有通知路由。

**管理行動裝置**與**使用行動用戶端**截然不同。裝置註冊與裝置能力資訊清單決定了允許的操作項目。必須尊重 OS 權限與使用者同意；iOS、Android、桌面系統與受管裝置 API 所提供的控制能力並不相同。不支援的裝置操作一律維持不可用狀態。

## 透過重複使用佐證資料提升速度 {#speed-through-evidence-reuse}

資格驗證佐證資料僅在針對其所測試之完全相同的成品、相依性閉包、驗證器版本及相關執行環境時才可重複使用。請將這些識別資訊與結果一同儲存，並在變更時僅使受影響的相依性子圖失效。可變的工作目錄樹絕不能與已封裝的成品互換使用。針對目前目標權限、選定發佈版本及不可逆效應的檢查，在准入時仍須保持即時重新驗證。

建置一次即可；傳輸內容定址（content-addressed）成品；重複使用已驗證的已安裝閉包；避免重複掃描與複製相依套件。依據實際的資料變更與所需的復原點來規劃備份作業。維持其新鮮度與一致性原則，切勿為了達成延遲目標而停用備份。在任何服務中斷之前，先完成候選版本的暫存部署。

擬議的效能基準測試配置：1 個本地控制器、10 個獨立專案、100 個等待中的執行作業、10 個運作中的工作節點、10,000 筆保留的操作紀錄、本地 SSD，以及分別量測的 LAN/WAN 路徑。以下為初期目標，並非目前實測數據宣稱：

| 測量項目 | 驗收目標 |
| --- | --- |
| 本地快取的 `--help` / `--version` | p95 低於 100 毫秒；不掃描控制器或套件樹 |
| 准入已準備就緒的本地操作 | p95 低於 250 毫秒，不含明確需要的人工輸入時間 |
| UI 對本地輸入的回應時間 | p95 低於 100 毫秒；串流處理不得阻塞互動 |
| 在 LAN 上重新連線並建立資料新鮮度 | p95 低於 2 秒，且快照大小受限 |
| 獨立專案間的干擾 | 受阻的執行作業不會對無關的准入請求造成全域序列化 |
| 通過資格驗證的小型發佈，從已安裝候選版本到節點驗收 | 目標為 1–5 分鐘，並分別記錄備份、傳輸與重啟耗時 |

應完整回報冷啟動與熱啟動測量結果、承載大小、硬體規格、失敗次數與逾時情形。切勿排除失敗的執行紀錄，或將前置作業移出計時路徑以製造效能提升的假象。

## 失敗與相容性規則 {#failure-and-compatibility}

| 情境 | 必要行為 |
| --- | --- |
| 工作節點在認領前消失 | 其他符合資格的工作節點可認領該未變更的意圖 |
| 工作節點在派送後消失 | 隔離（fence）其租約；在重新派送前對穩定的效應 ID 進行對帳 |
| 控制器無法認可准入 | 不得從該未認可的請求啟動任何效應 |
| 資料庫在作業期間變成無法使用 | 不得准入新的變更；保留已觀察到的結果以供對帳，不得偽造成功狀態 |
| 節點發生網路分區 | 限制已准入作業的範圍；在未隔離原接收端之前，不得將相同的非冪等效應轉移至另一節點 |
| 用戶端或模型斷線 | 由伺服器擁有的作業與其預算依原則繼續執行；傳輸層重連不會建立新任務 |
| 兩個修訂版本競爭同一工作區 | 對其中一個修訂版本執行比較並交換（compare-and-set）；另一個則收到衝突通知並須重新審查 |
| 執行時期或結構描述變更 | 在啟用前檢查支援的合約與遷移機制；保留相容的復原成品 |
| 驗證準則（Oracle）在執行期間變更 | 維持原鎖定的執行標準；套用新的驗收原則需要明確發起新的評估 |
| 回呼無法安全恢復 | 將其效應標記為未確認或已中斷，並使用其宣告的對帳機制；不得重放任意程式碼 |

故障注入關卡（fault-injection gates）必須涵蓋永續意圖、派送、外部效應與收據認可之間的每一道邊界。必須針對真實的接收端與工作節點執行測試，包含延遲／亂序回應以及重複訊息。跨專案隔離、取消、撤銷與預算測試也必須在並行條件下執行。僅透過模擬（mock）測試通過並不足夠。

## 實作順序與發佈關卡 {#implementation-order}

1. **共享操作基礎：** 完成 MCP 生命週期與受限身分的資格驗證，集中管理結構描述與收據，並加入永續效應對帳與作用域受限的排程。故障注入測試必須先於代理程式寫入權限的開放。
2. **專案工作室：** 提供既有專案檢視與一項新專案範本、本地／私有模型配接器，以及隔離編輯、預覽與獨立驗收流程。使用[驗證測試框架](./agent-harness.md)作為執行合約。
3. **視覺化自動化：** 透過 Prism 公開相同的可攜式 Xec 圖表；CLI 與畫布須產生完全一致的標準修訂版本與執行結果。
4. **聯邦架構：** 在獨立的 Omnitron 節點之間加入接收端准入、預算保留、撤銷與重連測試。不允許存在無限制的遠端代理程式。
5. **用戶端：** 優先實作共享的網頁／桌面狀態，接著提供原生行動裝置檢視、決策核准與通知功能；裝置控制功能則依通過驗證的能力逐項發佈。

每個階段皆須交付包含診斷與復原機制的完整垂直路徑。切勿發佈尚未完成的功能按鈕，或將缺失的伺服器端合約隱藏在僅限用戶端的檢查背後。在開發這些功能期間，既有的應用程式操作仍須保持可用。

## 待驗證的構想，而非拿來交付的口號 {#ideas-to-prove}

- **依後果審查：** 在提出變更前，顯示受影響的資源、資料去向、停機時間與不可逆的影響。在執行後，將該模型與實際的操作回執進行比對。
- **選擇性重新驗證：** 維護從需求到產物與證據的相依性圖譜，使變更的不變量能精準地讓相依於它的證明失效。以刻意遺漏的邊來測試失效器。
- **具私密內容的可攜式證據：** 另一個節點無須接收原始碼或日誌，即可驗證產物身分與驗收來源。對證據主體的存取需另行授權；簽章僅能證明來源，無法證明惡意驗證者主張的真實性。
- **在邊界內贏得的自主權：** 反覆成功的評估可能會推薦範圍更窄、預先核准的作業劇本。它絕不會自行授予新權限、變更預言機或提高預算。

這些是將既有技術進行組合的提案。它們的價值必須與更簡單的實作進行比較衡量；並不假定其具備新穎性或全面優越性。
