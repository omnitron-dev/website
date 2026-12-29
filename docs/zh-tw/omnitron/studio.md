---
id: "zh-tw/omnitron/studio"
slug: "/zh-tw/docs/omnitron/studio"
title: "Agent Studio 與自動化"
description: "使用主導模型建立團隊、連接本機轉接器、分工協作，並在流程編輯器中檢閱即時自動化提案。"
locale: "zh-tw"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio 與自動化 {#agent-studio-and-automation}

:::info{title="可用性"}
Omnitron 0.4.15 包含團隊協作室（team room）、本機訂閱連接器、視覺化流程編輯器，以及可在建立前檢閱的專案起始範本。跨控制器的代理委派、原生行動裝置用戶端與裝置操作則為規劃中的設計目標。[版本資訊](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` 進入點會公開 `openStudioMcp`，提供輪次範圍（turn-scoped）的本機工具端點。連接器會提供呼叫函式與中止訊號（abort signal），而協作室及其委派輪次則決定哪些請求獲得授權。[API 索引](../reference/api-index.mdx)

## 與團隊協作 {#team-room}

在專案工作區中開啟 **Agent Studio → 新增團隊**。為協作室命名，選擇支援協作室工具的主導模型（lead），並挑選允許參與的其他提供者。設定最大成員數、委派次數與費用層級。在傳送第一則訊息前，您可以先檢視這個空的團隊。

使用 `omnitron studio connect <project> --account <id> --provider <name>` 連接已安裝的轉接器。Studio 會顯示所選帳號與工作區對應的指令。在控制器上執行 `omnitron studio doctor` 即可檢查其可用性。Codex 與受支援且已登入的 Claude Code 安裝環境可擔任協作室的主導者；Antigravity 可透過其嚴格的無頭（headless）轉接器完成指派任務；內建的 Kimi 檢查則會回報安裝環境是否可用。若要在協作室中執行 Kimi，需要針對該安裝環境完成驗證的連接器。

若要連接您自己的推論服務，請在控制器上以管理員權限執行連接器。該連接器會呼叫 `OmnitronStudio.connectAdapter`，並以例如 `example.org/research` 的名稱為單一 Console 帳號與專案發布其模型。當它提供協作室工具時，可將其選為主導者；或者在指派工作前，於 **團隊限制 → 允許的轉接器** 中啟用它。當新的連接器上線時，現有團隊仍會保留其原本核准的提供者。

| 您想要做什麼 | 操作位置 | 可驗證的內容 |
| --- | --- | --- |
| 向單一成員傳送問題 | 在 **聊天** 中選擇收件者 | 日誌會記錄傳送者、收件者與提供者結果 |
| 在兩個模型之間分配工作 | **成員 → 新增成員**，接著前往 **任務**，或請主導者進行委派 | 各自獨立的指派任務、狀態與回傳結果 |
| 保留已達成共識的限制條件 | **記憶 → 新增筆記** | 作者與修訂版本，若有人先編輯過該筆記亦會包含衝突資訊 |
| 將建議轉換為自動化流程 | **流程 → 在流程編輯器中開啟** | 原始工作區、可編輯的圖形、範例事件與建議的傳遞目標 |

主導者可檢視已連接的模型目錄，並請控制器招募符合資格的專家模型。模型選擇會遵循協作室的提供者與價格上限限制。僅憑連接器發布的模型名稱本身，無法得知其成本或能力。當指派的工作模型完成任務後，其結果會提供給主導者，以便在原本的提供者對話中進行彙整。

團隊成員可以讀取明確分享的輪次與筆記。本機訂閱、提供者對話與操作員工作階段則保持私密。若要將提案交給另一位管理員，請在協作室中選擇 **提交給管理員審核** 並複製審核連結。該連結會在專案工作區中開啟共用的圖形，讓管理員在啟用前先檢視其參數與範例執行效果。[建置磁碟空間流程](./flows.md)

### 本機連接器 CLI、模型原則與自訂轉接器 {#studio-cli-and-model-policy}

從控制器主機檢查已安裝的提供者 CLI，並連接本機訂閱轉接器：

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **並行數與承載上限：**`--jobs` 接受 `1–8` 個並行輪次（預設為 `1` 個執行中、`16` 個排隊中）。單則訊息與附加的文字片段上限為 `32 KiB`。中斷的輪次會提供明確的控制選項：**停止輪次**、**重試相同請求** 與 **撤回請求**。
- **職責與模型選擇原則：**每項 Studio 指派任務都會宣告一項職責——`analyst`（`general`/`reasoning`）、`engineer`（`code`）、`reviewer`（`reasoning`/`code`）或 `operator`（`general`/`reasoning`）。這些職責會決定預期的交付項目（`analysis`、`patch`、`review`、`runbook`），且絕不會取代 Omnitron RBAC。從 `@omnitron-dev/omnitron/dto/services` 匯出的共用瀏覽器安全輔助函式（`assertStudioAssignment`、`selectStudioModel`、`studioRoleRequirements`、`studioCatalogFromListing`、`createStudioProviderInput`、`studioUsageReport`）在自動選擇時需要明確的 `maxPrice` 或 `maxCostTier` 上限，依模型 ID 的字碼指標（code-point）順序打破平手，將缺少的 Token 或計費計數器保留為 `null`（絕不使用 `0`），並在重試時拒絕靜默退回（silent fallback）。
- **自訂提供者轉接器：**本機管理員程序透過 `UnixSocketTransport` 連線，在具備命名空間的提供者 ID（例如 `example.org/research`）下為每個帳號發布最多 `32` 個目錄，並在 `OmnitronStudio` 上執行 `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` 迴圈，同時透過 `openStudioMcp` → `OmnitronStudio.teamTool` 提供輪次範圍的工具。

## 試用 Agent Studio {#try-agent-studio}

1. 以操作員或管理員身分開啟 **工作區 → Agent Studio**。選擇 Codex 或 Antigravity。在 **連線詳細資訊** 下方複製連線指令，並以擁有該訂閱的作業系統使用者身分在守護程序（daemon）主機上執行，同時保持該程序持續運行。
2. 在系統工作區中選擇 **規劃專案**。描述該工作以及一項可供觀察的結果，例如：「記錄本機檢查的結果，讓我明天可以查看。」分析師會詢問缺少的細節，例如該檢查是依需求執行，還是需要常駐服務。
3. 當建議準備就緒時，開啟 **檢閱專案起始範本**。表單會顯示工作區目的地、確切的相依套件、指令、執行效果與原始碼檔案。您可以變更任何選項；當計畫變更時，伺服器會重新推導新的檢閱內容。
4. 管理員可選擇 **建立專案** 來寫入並註冊已檢閱的檔案。產生的 README 會提供安裝與首次執行的指令。您也可以直接在 **專案** 中使用相同表單。

對於現有且已註冊的專案，請選擇其工作區並在其中開啟對話。連接器會從已安裝的提供者 CLI 探索模型。您可以明確挑選模型，或提供符合條件的原則以依據任務與預算進行自動路由。每個完成的輪次都會記錄提供者回報的 Token 數量。私密的暫存工作目錄會將對話與專案檔案隔離。**附加文字** 會將選取的文字加入可編輯的提示詞中，而提供者會透過訂閱者的帳號接收提交的文字。

[選擇 Xec、Kysera 與服務](./projects.md#choose-a-project) 說明了每個起始範本具體會執行的內容。

## 將流程傳送給另一台控制器進行審核 {#peer-flow-review}

Omnitron 0.4.15 已包含此工作流程。兩台控制器都必須託管 **流程**，且傳送端控制器必須已納入接收端節點並核准其 SSH 主機金鑰。

此傳輸接受最大 64 KiB、包含 **手動輸入** 與 **本機通知** 節點的已儲存圖形。它會分享流程名稱、節點、通知文字與連線關係；Studio 訊息、記憶與提供者憑證則會留在原始控制器上。若是私密的 Studio 提案，請先使用 **提交給管理員審核**，讓本機管理員可以開啟已儲存的修訂版本。

1. **傳送端管理員。** 在專案中開啟已儲存的流程，並選擇 **與控制器分享**。選取接收端節點、檢閱圖形，然後選擇 **準備公開要約**。透過您既有的管道將公開要約提供給接收端管理員。
2. **接收端管理員。** 在同名專案中開啟 **流程**，若來源端有使用堆疊（stack），請選擇相同的堆疊。選擇 **接收流程**，貼上要約，並與傳送端核對傳輸 ID、來源註冊資訊與圖形摘要。選擇 **發出邀請** 並回傳公開邀請。該邀請在十分鐘內有效，在草稿送達前皆可使用 **撤銷邀請** 予以收回。
3. **傳送端管理員。** 貼上邀請、驗證接收端註冊資訊，並選擇 **傳送已檢閱的圖形**。傳送端會在經過驗證的 Netron 連線上驗證發出邀請的安裝環境，然後才傳送加密的圖形。雙方各自檢查其專案註冊資訊。
4. **接收端管理員。** 搭配原始要約使用 **檢查傳入傳輸**，接著選擇 **開啟收到的草稿**。目的地端會將一份未啟用的草稿及其收據一併記錄下來。請先預覽圖形，並在單獨的本機工作階段中核准啟用。之後每台控制器都可以獨立編輯並操作各自的複本。

如果回覆遺失，請重新開啟原本儲存的流程、選取相同的節點、貼上原始邀請，並選擇 **檢查收據**。一旦獲得接受，即使歷經重新啟動、邀請過期或後續編輯，該傳輸仍會回傳其首次建立的目的地草稿 ID 與修訂版本。若傳遞狀態仍未確認，請保留原始邀請供下次檢查使用。已被撤銷或過期且未使用的邀請則需要重新建立要約。

## 工作流程與目前限制 {#the-everyday-experience}

| 工作流程 | 0.4.15 已提供 | 仍待實作的項目 |
| --- | --- | --- |
| 開始新專案 | 討論需求、檢視起始範本的檔案與相依套件，並在「專案」中核准建立 | 代理在隔離的簽出目錄中進行編輯並具備獨立驗收流程 |
| 變更現有專案 | 開啟其 Studio 協作室、附加選取的文字、指派審核者並記錄結果 | 將代理提出的修補程式（patch）套用至工作樹 |
| 自動化作業 | 繪製圖形、預覽範例、檢閱修訂版本並追蹤傳遞收據 | 在同一個編輯器中編輯並啟用另一台控制器的圖形 |
| 觀測網狀網路（mesh） | 選取已納入的節點與掛載點、觀測可用空間，並在重新連線後檢查資料缺口 | 重播監控控制器從未收到的取樣資料 |
| 使用手機工作 | 使用響應式 Console 追蹤任務並檢閱提案 | 原生行動裝置用戶端與經授權的裝置操作 |

## 基礎架構與待完成工作 {#implementation-baseline}

於 2026 年 11 月 16 日依據 [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
與 [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
進行檢視。下表描述該歷史實作；上述操作導覽則說明了後續發佈的團隊工作室、回合範圍 MCP 與持久化流程收件匣。

| 現有實作 | 可重用項目 | 此設計發佈前的缺口 |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) 與 Xec Pipeline | 圖形驗證、執行、取消、修訂檢查與執行記錄 | 僅支援手動觸發；重新啟動會將未完成工作標記為已中斷；並非耐用的任意工作流程引擎 |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | 資料傳遞、相依性排序與所屬命令範圍 | 任務狀態保存於記憶體中；JavaScript 回呼函式無法自動重播 |
| Omnitron 發佈與備份操作 | 範圍規劃、產物識別碼、特定操作日誌與核對機制 | 針對任意外部效應缺乏通用的精確一次（exactly-once）契約 |
| Netron、Titan 與 Access | 通訊、生命週期、主體與原則基礎原語 | 執行範圍的代理委派，以及在每個工具邊界的強制執行 |
| [MCP 橋接器](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | 現有本機操作員工具 | 在作為受限代理仲介程式使用前，協定生命週期、驗證、取消與有界並行性均需經過驗證資格審查 |
| Prism 與 Lumen | 共用 UI、互動式文件、本機搜尋與靜態發佈 | 原生行動裝置轉譯器，以及更多工作流程操作的視覺化編寫功能 |

該修訂版本中的 MCP 橋接器會通告固定的舊版協定與版本、自行傳送初始化通知，
並忽略取消通知。現有的本機操作員存取權限不得表示為沙盒化的代理身分。
[代理安全性設計](./agents.md) 仍是委派與隔離的權威規範；
本文件僅新增建立、聯邦與工作流程語意，而不會定義第二套權限系統。

## 協調與自動化參考系統 {#reference-systems}

| 參考對象 | 有價值的設計參考 | Omnitron 決策 |
| --- | --- | --- |
| [T3 Code 架構](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | 伺服器擁有的工作區、共用用戶端狀態、交易式意圖與效應處理 | 保留這些邊界；使用 Netron/Titan 與現有的操作模型 |
| [T3 連線執行時期](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | 每個環境單一連線生命週期；將傳輸健康狀態與資料新鮮度分離 | 將共用同步機制置於 Netron 用戶端層，而非個別檢視中 |
| [Impeccable](https://impeccable.style/docs/) | 產品上下文、設計系統上下文、聚焦評論與決定性設計檢查 | 內建版本化品質指引搭配獨立檢查；主觀評論仍標記為判斷意見 |
| [Claude Code 團隊](https://code.claude.com/docs/en/agent-teams) | 一名主導者、具名隊友、任務清單與定址訊息 | 每位工作室成員可使用不同的本機配接器與提供者對話 |
| [OpenAI 代理編排](https://openai.github.io/openai-agents-python/multi_agent/) | 管理者可在專家工作期間保留責任 | 將指派群組的結果彙整為同一主導者的單一後續處理 |
| [AutoGen 選擇器團隊](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) 與 [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | 角色選擇與明確終止 | 將參與資格繫結至已驗證目錄，並依操作員請求限制子工作數量 |
| [Node-RED 概念](https://nodered.org/docs/user-guide/concepts) | 訊息驅動流程、可重用子流程與易於理解的組合方式 | 具型別的連接埠，以及明確的持久化、背壓與效應原則 |
| [n8n 佇列模式](https://docs.n8n.io/hosting/scaling/queue-mode/) | 分離進入點、佇列工作與工作程序 | 有界專案佇列與明確准入控制；執行作業仍保留在 Xec 中 |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | 明確的代理步驟、流程狀態與人工決策 | 代理步驟使用與其他進入點相同的任務契約與驗證器 |
| [Temporal 執行模型](https://docs.temporal.io/workflow-execution) 與 [Restate 動作](https://docs.restate.dev/foundations/actions) | 耐用狀態轉換與已記錄的外部結果 | 採用明確的耐用性語意，且不私下新增另一個執行服務 |

T3 Code 具備實際的 [Expo/React Native 行動端用戶端](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
與 [Electron 桌面端外殼](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)。
其[產品分析](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
與[伺服器帳戶檔案系統邊界](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
並非此處建議的預設做法。Omnitron 的代理工作區必須與控制器帳戶及其他專案隔離。
此設計不需要任何廠商分析服務。

這些皆為參考研究，而非選來複製的相依套件。T3 Code 採用
[MIT 授權](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE)。
若重用 Impeccable 的素材，須遵守其 [Apache-2.0 授權條款](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
與相關聲明。[n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
與 [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md)
的授權邊界則依元件而異。任何程式碼重用皆須進行針對特定檔案的授權審查並保留聲明。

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
| Netron | 具型別傳輸、已驗證請求、訂閱與背壓；外部協定於邊緣處配接 |
| Titan 與 Access | 服務生命週期、主體傳播與共用原則評估 |
| Xec Core/Ops | 執行範圍、取消、目標、圖形驗證與可重用工作流程執行原語 |
| Omnitron | 專案、放置位置、任務准入、耐用編排、操作回執與特定領域的核對機制 |
| Prism | 一致的工作台控制項、圖形編輯、審查介面、無障礙功能與共用設計權杖 |
| Lumen | 版本化的人類與代理文件、範例與工程指引 |
| Kysera/Titan Database | 交易式儲存庫與結構描述演進；不另設臨時性的第二個持久化層 |

將決定性圖形操作與可攜式任務語意保留在 Xec 中。
Omnitron 則向該引擎提供持久化、主體與資源配接器。
切勿為畫布實作一套重試排程器、為代理實作另一套，又為 CLI 實作第三套。
不要將任意 Xec 腳本解讀為可安全重播的工作流程：它應是一個具有明確宣告效應的活動。

## 任務、執行、嘗試與效應 {#task-run-attempt-and-effect}

**任務**擁有預期成果與驗收契約。**執行**會鎖定單一計畫、
原始碼快照、原則與預算。**嘗試**是步驟的單次執行。
**效應**則在多次重試間識別單一預期的外部變更。
提供者對話會附加至一次執行；它本身並非權威的執行狀態。

在單一交易中持久化命令重複消除、預期修訂檢查、狀態轉換與寄件匣意圖。
工作程序會在租約與防護世代下認領寄件匣項目。
具有相同操作者範圍與酬載摘要的重複命令會傳回其原始回執；
相同識別碼但不同酬載的命令則會遭到拒絕。切勿在該交易內執行外部 I/O。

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

已請求取消並不等於已完成取消。補償是一項新的、經授權的操作，
具有其自身的結果；它不會抹除原始歷史記錄。
還原原始碼並無法回復電子郵件、付款或資料庫遷移。
復原機制在重試未確認的效應前，必須先檢查接收方的回執。
若缺乏冪等性或核對支援，應停止並等待決策，而非承諾精確一次的執行。

## 耐用記錄與協定邊界 {#durable-records}

以下為建議的語意記錄，尚未成為匯出的 SDK 型別。
應只定義一次執行時期結構描述，並從中衍生 TypeScript DTO、CLI 表單、Console 表單與外部協定配接器。

| 記錄 | 必要識別碼與繫結 |
| --- | --- |
| 任務契約 | 任務 ID、負責主體、需求修訂版、驗收修訂版、工作區與資料原則 |
| 執行計畫 | 執行 ID、任務修訂版、原始碼/產物摘要、具型別步驟、目標、原則修訂版與預算保留 |
| 授權 | 核發者、主旨、對象、父代委派、允許的操作/資源、到期時間與撤銷世代 |
| 決策 | 計畫摘要、操作者、決策、到期時間、一次性 nonce 與必要的職責分離 |
| 效應意圖 | 執行/步驟/嘗試 ID、穩定效應 ID、接收方、輸入摘要與重播類別 |
| 回執 | 效應 ID、接收方身分、授權世代、觀察到的結果與證據參照 |
| 事件 | 串流 ID、有序序號、結構描述版本、因果/關聯 ID 與有界酬載參照 |
| 證據 | 準則 ID、驗證器身分/版本、產物/環境摘要、結果、完整性與保留的產物參照 |

回執所能證明的範圍，無法超過其接收方實際觀察到的結果。
應針對已接受、已啟動、已成功、已失敗、已取消與未確認使用各自獨立的結果狀態。
切勿將逾時或遺失的回覆簡化歸類為「失敗且無效應」。
序列化整數、時間單位與缺失/未知欄位皆須具備明確的結構描述。
應保留結構化錯誤與有界診斷資訊，同時避免將機密資料傳送至用戶端。

初始協定需要檢視、驗證、準備、准入、觀察、取消、核對與補償等操作。
唯讀方法不會啟動工作。準備操作會傳回確切的效應與尚未解決的需求。
准入操作會以不可分割的方式比較已審查的摘要與目前相關的修訂版。
核對操作只會查詢現有的操作，不會私下建立另一次執行。

透過現有的資料庫抽象層持久化任務/執行狀態、決策、命令回執與待處理效應。
資源租約與唯一性限制可保護並行准入。應將大型日誌、媒體與產物排除在熱狀態資料列之外；
改為儲存帶有保留期限與存取中繼資料的受控參照。
預算保留在整個任務樹中是交易式的，並在確認完成時歸還，而非依賴代理的估計值。
應為復原與診斷預留容量，以免過載的工作程序阻礙自身的取消操作。

訂閱會從每個串流的序號繼續恢復，並具備有界緩衝區。
當歷史記錄已壓縮時，應傳回明確的快照邊界；
用戶端不得將不完整的重播合併至較新的投影中。
資料庫備份、還原與歷史壓縮必須在其宣告的保留期間內，
保留使用中的授權、未決效應與命令重複消除記錄。

## 視覺化程式與原始碼是同一產物 {#visual-programs-and-source}

針對可攜式工作流程子集，應採用單一具備版本控制且經結構描述（schema）驗證的中介表示法。其中包含穩定的節點 ID、具備型別的輸入／輸出連接埠、相依邊、效應類別、目標參照、逾時設定、重試與補償原則、產物版本，以及有界的資源需求。畫布座標屬於呈現中繼資料，而非可執行語意。

此子集產生的 TypeScript 宣告與視覺化編輯器必須透過同一套表示法進行雙向轉換（round-trip），且不得遺失語意。任意的 TypeScript 程式碼會保留為具備明確輸入與輸出的固定程式碼活動（pinned code activity），不會被靜默反編譯為可編輯的圖形。不支援的結構會如實標示為不支援，絕不以近似方式處理。

初始節點包含：輸入、型別轉換、分支、有界平行映射（bounded parallel map）、Xec 任務、Netron 操作、代理人任務、驗證、人工決策、計時器與輸出。迴圈必須具備疊代次數或時間預算。會合（join）語意會區分全部結果、首個成功結果與法定人數（quorum）結果。失敗與取消邊均須明確定義。機密資訊採用由伺服器解析的參照，絕不使用畫布文字欄位存放。

流程修訂版本一旦獲准進入（admitted），即為不可變（immutable）。編輯動作會建立新的修訂版本。執行中的執行個體（run）會保留其原先鎖定的定義。對等待中的執行個體進行升級或移轉，屬於需經審查的操作，並須通過狀態結構描述相容性檢查。未來的 cron、webhook 與事件觸發器在釋出前，必須具備持久性游標（durable cursor）、去重複、失誤觸發原則（misfire policy）、時區／日光節約時間行為及過載處理機制。

編輯器提供與畫布等價且支援鍵盤無障礙操作的步驟清單、型別化的連線錯誤提示、復原／重做、可讀性高的差異比較（diff）以及各步驟的證據紀錄。大型圖表會依需求載入細節。行動裝置初期以檢視與控制執行個體為主，不會強迫在小螢幕上重現桌面版畫布。

[自動化執行時期設計](./workflow-runtime.md)規範了這套共享表示法的資料與控制語意、連接器契約、排程、除錯與比較驗收情境。

## 代理人聯邦遵循人類權限 {#agent-federation}

每項任務都必須有負責的人類或明確受管理的服務主體（service principal）。代理人只能在可委派的授權範圍內建立子任務。子任務所獲得的權限，為目前父層權限、專案原則、允許目的地、執行範圍、有效期限與剩餘預算的交集。委派不得擴大權限、重設預算或隱匿任務脈絡。

每個信任網域皆自行驗證准入資格。簽章訊息會繫結發送者、接收者、任務／執行 ID、酬載摘要、nonce 與有效期限。遠端節點的功能宣告僅用於描述相容性，並非存取授權。已納管的節點會鎖定身分並維持重放防護。撤銷與網路分割行為均有明確規範：新的變更操作需要當下可接受的權限；已獲准的效應則須具備有界的圍堵措施。

並行控制以工作區、堆疊（stack）或其他受影響的資源為單位。彼此獨立的專案可同時推進。兩個代理人不能同時升版同一專案中相互衝突的修訂版本。鎖定必須維持一致的取得順序，並在認可（commit）時使用 compare-and-set；佇列競爭狀態必須清晰可見。單一停擺的專案絕不能佔住整個機群的釋出鎖定。

MCP 負責公開工具，[ACP](https://agentclientprotocol.com/get-started/introduction) 負責適配程式設計代理人，而 [A2A](https://a2a-protocol.org/latest/specification/) 則可提供外部任務互通能力。這些協定皆終止於具備原則感知能力的配接器（adapter），內部通訊仍維持使用 Netron。供應商權杖、傳輸工作階段與 Omnitron 權能（capability）是彼此獨立的憑證；任何一者都不得直接透傳並作為另一者的替代品。

## 隱私權屬於每一條邊 {#privacy-on-each-edge}

原始碼、紀錄檔、螢幕擷取畫面、模型上下文以及產生的產物，皆帶有擁有者、機密分級與允許目的地資訊。相同的原則適用於模型呼叫、代理人委派、產物上傳、預覽以及支援匯出。衍生摘要會保留原始來源的限制，除非經過授權的遮罩／解密操作建立了新的允許形式。

本地模型與私有託管推論是一等目標。雲端模型則是審慎的外部傳輸選擇，介面會明確顯示供應商、端點與內容範圍。當本地模型發生失敗時，絕不會在未經同意下將任務輸出至雲端供應商。即使推論是在本地進行，模型的輸出仍視為不受信任。

代理人背景程式（worker）只會取得範圍受限的工作區與經仲介的工具，而不會取得守護程式的 Unix socket、Docker socket、主機家目錄或繼承的憑證存放區。若以控制器帳號提供無限制的 shell 存取權，將使邏輯上的專案權限形同虛設。在實際的 worker 環境中，應禁止主機掛載與未經宣告的外部連線，並測試符號連結、子程序與網路逃逸路徑。各平台所支援的作業系統與容器隔離能力也必須如實回報。

## 網頁、桌面與行動裝置 {#clients-and-devices}

共用協定結構描述、同步機制、正規化網域狀態、命令 ID 與錯誤語意。為每個環境配置單一連線擁有者，並具備有界重試與重放／快照復原機制。用戶端應分別顯示連線健康度與資料新鮮度。切換環境時，絕不會靜默降級回退至另一個節點。

網頁與桌面端採用 Prism／MUI。原生行動裝置轉譯器必須共用 Prism 的設計權杖（token）與互動契約，同時採用原生平台控制項；MUI 的 DOM 元件並非 React Native 元件。在建立獨立的轉譯器之前，應先抽離共用行為。評估桌面端外殼（shell）時，應根據實測的啟動時間、記憶體用量、更新機制與沙箱需求來做決定，而非出於品牌考量而選擇。

即使在用戶端關閉或休眠後，伺服器端的執行仍會持續進行。離線用戶端可讀取標註清楚的快取狀態並編輯草稿。具破壞性的命令不會在背景靜默排入佇列以待稍後執行。透過手機進行核准時，伺服器會重新驗證精確的計畫摘要、目標修訂版本、呼叫者權限與有效期限。

通知僅包含不透明的事件參照，不包含原始碼或機密資訊。透過 APNs／FCM 發送原生推播會引入平台服務並帶來中繼資料外洩風險；應將其設為選用功能並明確說明該邊界。私有部署可使用前景訂閱或明確組態的私有通知路由。

**管理行動裝置**與**使用行動端用戶端**是兩件不同的事。裝置納管與裝置能力清單定義了允許的操作。請尊重作業系統權限與使用者同意；iOS、Android、桌面端與受管裝置 API 提供的控制能力並不相同。不支援的裝置操作應維持不可用狀態。

## 透過重複使用證據提升速度 {#speed-through-evidence-reuse}

品質驗證證據僅對其測試當下完全一致的產物、相依性閉包（dependency closure）、驗證器版本及相關執行環境才可重複使用。請將這些識別資訊隨同結果一併儲存，並僅針對受影響的相依性子圖（subgraph）進行失效處理。可變動的工作樹（working tree）絕不能與已封存的產物互換。針對目前目標權限、選定釋出版本與不可逆效應的檢查，在准入時仍必須保持最新狀態。

建置一次、傳輸內容定址（content-addressed）產物、重複使用已驗證的安裝閉包，避免重複掃描與複製相依套件。依據實際的資料變更量與所需的復原點來規劃備份作業。維持備份的新鮮度與一致性原則，切勿為了達成延遲目標而停用備份。在任何服務中斷之前，先預先暫存（stage）候選版本。

擬議的基準測試設定檔：一個本地控制器、十個獨立專案、100 個等待中的執行個體、十個活躍的 worker、10,000 筆保留的操作紀錄、本地 SSD，以及分別量測的 LAN／WAN 路徑。以下為初期目標，而非目前宣稱的實測結果：

| 量測項目 | 驗收目標 |
| --- | --- |
| 本地快取的 `--help` / `--version` | p95 低於 100 ms；不執行控制器或套件樹掃描 |
| 准入已備妥的本地操作 | p95 低於 250 ms，不含明確要求的人工輸入時間 |
| UI 對本地輸入的回應 | p95 低於 100 ms；串流處理不得阻塞互動 |
| 在 LAN 上重新連線並建立資料新鮮度 | p95 低於 2 秒，且快照大小維持有界 |
| 獨立專案間的干擾 | 受阻的執行個體不會對無關的准入請求施加全域序列化 |
| 經驗證的小型釋出，從安裝候選版本到節點驗收 | 目標 1–5 分鐘，備份、傳輸與重啟時間分開計算 |

報告應同時涵蓋冷啟動與熱啟動量測結果、酬載大小、硬體規格、失敗與逾時紀錄。切勿排除失敗的執行，或將前置作業移出計時路徑以製造效能提升的假象。

## 失敗與相容性規則 {#failure-and-compatibility}

| 情境 | 必要行為 |
| --- | --- |
| Worker 在認領前消失 | 另一個符合資格的 worker 可認領該未變更的意圖 |
| Worker 在派送後消失 | 隔離（fence）其租約；在重新派送前先對帳該穩定的效應 ID |
| 控制器無法認可（commit）准入請求 | 不得從該未認可的請求啟動任何效應 |
| 作業期間資料庫無法使用 | 不得准入新的變更操作；保留已觀測到的結果以供後續對帳，絕不憑空製造成功狀態 |
| 節點發生網路分割 | 限制已獲准作業的範圍；在未隔離原接收者之前，不得將相同的非冪等（non-idempotent）效應轉移至其他節點 |
| 用戶端或模型斷線 | 由伺服器持有的作業與其預算會依原則繼續執行；傳輸重新連線不會建立新任務 |
| 兩個修訂版本競爭同一個工作區 | 對其中一個修訂版本執行 compare-and-set；另一個則收到衝突回應並附帶新的審查要求 |
| 執行時期或結構描述變更 | 啟用前檢查受支援的契約與移轉；保留相容的復原產物 |
| 執行期間 Oracle 變更 | 保留當初鎖定的執行準則；新的驗收原則需要明確發起新的評估 |
| 回呼（callback）無法安全恢復 | 將其效應標記為未確認或已中斷，並使用其宣告的對帳機制；切勿重播任意程式碼 |

故障注入閘道（fault-injection gate）必須涵蓋持久性意圖、派送、外部效應與收據認可之間的每一個邊界。測試應針對真實的接收端與 worker 執行，並包含延遲／亂序回應與重複訊息。跨專案隔離、取消、撤銷與預算測試也必須在並行條件下執行。僅靠模擬（mock）測試通過並不足夠。

## 實作順序與釋出閘道 {#implementation-order}

1. **共用操作基礎設施：** 驗證 MCP 生命週期與受限身分、集中管理結構描述與收據，並加入持久性效應對帳與範圍受限的排程機制。故障注入測試須先於代理人寫入權限完成。
2. **專案工作室：** 既有專案檢視與單一新專案範本；本地／私有模型配接器；隔離的編輯、預覽與獨立驗收。採用[驗證測試架構](./agent-harness.md)作為執行契約。
3. **視覺化自動化：** 透過 Prism 公開同一套可攜式 Xec 圖表；CLI 與畫布會產生完全一致的標準化修訂版本與結果。
4. **聯邦機制：** 在獨立的 Omnitron 節點間加入接收端准入、預算保留、撤銷與重新連線測試。禁止存在未受限制的遠端代理人。
5. **用戶端：** 優先完成網頁／桌面端共用狀態，接著推出原生行動裝置檢視、決策與通知功能；裝置控制功能則依通過驗證的能力逐項釋出。

每個階段皆須交付具備診斷與復原機制的完整垂直路徑。切勿發布未完成的按鈕，或以僅限用戶端的檢查來掩蓋缺失的伺服器契約。在開發這些功能的同時，既有的應用程式操作仍維持可用。

## 待驗證的構想，而非拿來發布的口號 {#ideas-to-prove}

- **依後果進行審查：** 在提議變更前，先顯示受影響的資源、資料目的地、停機時間與不可逆的影響；執行後再將該模型與實際的操作收據進行比對。
- **選擇性重新驗證：** 維護從需求到產物與證據的相依性圖譜，使變更的不變量能精準地讓依賴它的證明失效。並透過刻意遺漏的邊（edge）來測試失效機制。
- **具備私密內容的可攜式證據：** 其他節點無須接收原始碼或日誌，即可驗證產物身分與驗收出處（provenance）。對證據主體的存取權需另行授予；簽章僅能證明出處，無法證明惡意驗證者主張的真實性。
- **在邊界內贏得的自主權：** 反覆通過評估可能會建議採用更限縮且經預先核准的執行手冊（playbook），但它絕不會自行授予新的權限、變更預言機（oracle）或提高預算。

以上皆為既有技術的組合提案。其價值必須與更簡單的實作方式相比來衡量；不應預設新穎性或普遍的優越性。
