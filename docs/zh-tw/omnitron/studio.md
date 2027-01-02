---
id: "zh-tw/omnitron/studio"
slug: "/zh-tw/docs/omnitron/studio"
title: "Agent Studio 與自動化"
description: "建立包含主導模型的團隊、連線本機配接器、分享工作並在流程編輯器中檢視即時自動化提案。"
locale: "zh-tw"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio 與自動化 {#agent-studio-and-automation}

:::info{title="可用性"}
Omnitron 0.4.15 包含團隊協作室、本機訂閱連接器、視覺化流程編輯器，以及可在建立前先行檢視的專案範本（project starters）。跨控制器的代理委派、原生行動端用戶端與裝置操作目前為設計目標。[版本說明](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` 進入點會公開 `openStudioMcp`，用於提供限定單一回合（turn-scoped）的本機工具端點。連接器負責提供呼叫函式與中止訊號，而協作室及其委派的回合則決定哪些請求獲得授權。[API 索引](../reference/api-index.mdx)

## 使用團隊協作 {#team-room}

在專案工作區中開啟 **Agent Studio → New team**。為協作室命名，選擇支援協作室工具的主導模型（lead），並挑選允許參與的其他供應商。設定成員數量上限、委派次數上限與成本層級。在送出第一則訊息前，您可以先檢視這個空的團隊設定。

使用 `omnitron studio connect <project> --account <id> --provider <name>` 連線已安裝的配接器。Studio 會針對所選帳號與工作區顯示對應的指令。在控制器上執行 `omnitron studio doctor` 可檢查其可用性。Codex 與受支援且已登入的 Claude Code 安裝環境皆可擔任協作室主導者。Antigravity 可透過其嚴格的無頭（headless）配接器完成指派任務。內建的 Kimi 檢查會回報系統是否已安裝該環境；若要在協作室中執行 Kimi，則須使用通過該安裝環境驗證的連接器。

若要連線您自己的推論服務，請以管理員權限在控制器上執行連接器。連接器會呼叫 `OmnitronStudio.connectAdapter`，並以諸如 `example.org/research` 的名稱，針對單一 Console 帳號與專案宣告其模型。當該連接器提供協作室工具時，可將其選為主導者；或在指派工作前，先於 **Team limits → Allowed adapters** 中啟用它。當有新的連接器加入時，現有團隊仍會保留原先核准的供應商設定。

| 您的需求 | 操作位置 | 可驗證的內容 |
| --- | --- | --- |
| 向單一成員提問 | 在 **Chat** 中選擇收件者 | 日誌會標明發送者、接收者與供應商回傳結果 |
| 在兩個模型之間分工 | **Members → Add member**，接著至 **Tasks**，或請主導者進行委派 | 各自獨立的任務指派、狀態與回傳結果 |
| 保留已達成共識的限制條件 | **Memory → Add note** | 作者與修訂版本，包含有人搶先編輯該備註時的衝突提示 |
| 將建議轉換為自動化流程 | **Flows → Open in flow editor** | 原始工作區、可編輯的流程圖、範例事件與建議的派送目標 |

主導者可檢視已連線的模型目錄，並請求控制器徵召符合條件的專家模型。模型選擇會遵守協作室設定的供應商與價格上限。僅憑連接器宣告的模型名稱並無法得知其成本或能力。當指派的執行成員完成任務後，主導者即可取得其結果，並在原本的供應商對話中進行彙整。

團隊成員僅能讀取明確分享的回合與備註。本機訂閱、供應商對話以及操作員工作階段皆會維持私密。若要將提案交給另一位管理員，請在協作室中選擇 **Submit for administrator review** 並複製審查連結。該連結會在專案工作區中開啟共享的流程圖，管理員可在啟用前檢視其參數與範例執行效果。[建置磁碟空間監控流程](./flows.md)

### 本機連接器 CLI、模型原則與自訂配接器 {#studio-cli-and-model-policy}

從控制器主機檢查已安裝的供應商 CLI，並連線本機訂閱配接器：

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **並行處理與酬載上限：** `--jobs` 接受 `1–8` 個並行回合（預設同時執行 `1` 個；每個連接器總計最多 `16` 個待處理回合，包含執行中與排隊中的回合）。單一訊息與附加文字片段的上限為 `32 KiB`。遭到中斷的回合會提供明確的控制選項：**Stop turn**、**Retry same request** 與 **Withdraw request**。
- **職責與模型選擇原則：** 每個 Studio 任務指派都會宣告一項職責——`analyst`（`general`/`reasoning`）、`engineer`（`code`）、`reviewer`（`reasoning`/`code`）或 `operator`（`general`/`reasoning`）。這些職責會決定預期的交付成果（`analysis`、`patch`、`review`、`runbook`），且絕對不會取代 Omnitron RBAC。從 `@omnitron-dev/omnitron/dto/services` 匯出的瀏覽器安全共用輔助函式（`assertStudioAssignment`、`selectStudioModel`、`studioRoleRequirements`、`studioCatalogFromListing`、`createStudioProviderInput`、`studioUsageReport`）在進行自動選取時需要明確的 `maxPrice` 或 `maxCostTier` 上限；若遇同分則依模型 ID 的字碼點（code-point）順序決定，將缺少的 Token 或計費計數器保留為 `null`（絕不補 `0`），並在重試時拒絕靜默降級（silent fallback）。
- **自訂供應商配接器：** 本機管理員程序透過 `UnixSocketTransport` 進行連線，在每個 Studio 工作區（依帳號、專案與目錄劃分範圍）中，以具備命名空間的供應商 ID（例如 `example.org/research`）註冊最多 `32` 個已連線供應商，並在 `OmnitronStudio` 上執行 `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` 迴圈，同時透過 `openStudioMcp` → `OmnitronStudio.teamTool` 提供限定單一回合的工具服務。

## 試用 Agent Studio {#try-agent-studio}

1. 以操作員或管理員身分開啟 **Workspace → Agent Studio**。選擇 Codex 或 Antigravity。在 **Connection details** 下方複製連線指令，並以擁有該訂閱權限的作業系統使用者身分在背景服務（daemon）主機上執行該指令，讓該程序保持運作。
2. 在系統工作區中選擇 **Plan a project**。描述這項工作以及一項您希望能觀察到的結果。例如：「記錄本機檢查的結果，以便我明天檢視。」分析師（analyst）會進一步詢問缺少的細節，例如該檢查是隨選執行還是需要常駐服務。
3. 當建議方案準備就緒時，開啟 **Review project starter**。此表單會顯示工作區目標路徑、確切的相依套件、指令、執行影響與原始檔。您可以變更任何選項，計畫變更時伺服器也會隨之推導出新的審查內容。
4. 管理員可選擇 **Create project** 來寫入並註冊經過審查的檔案。系統產生的 README 會提供安裝與首次執行的指令。您也可以直接在 **Projects** 中使用相同的表單。

對於現有的已註冊專案，請選擇其工作區並在該處開啟對話。連接器會從已安裝的供應商 CLI 探索可用模型。您可以明確指定模型，或提供符合條件的原則，以依據任務與預算進行自動路由。每個完成的回合都會記錄供應商回報的 Token 數量。系統會使用私密的暫存工作目錄將對話與專案檔案隔離。**Attach text** 可將選取的文字加入可編輯的提示詞中，而供應商會透過訂閱者的帳號接收提交的文字。

[選擇 Xec、Kysera 與服務](./projects.md#choose-a-project) 詳細說明了每個專案範本所執行的確切內容。

## 將流程傳送至其他控制器進行審查 {#peer-flow-review}

Omnitron 0.4.15 已包含此工作流程。雙方控制器皆須託管 **Flows**，且傳送端控制器必須已納入接收端並核准其 SSH 主機金鑰。

此傳輸接受最大 64 KiB 且包含 **Manual input** 與 **Local notification** 節點的已儲存流程圖。它會分享流程名稱、節點、通知文字與連線關係；而 Studio 訊息、記憶體與供應商憑證則會保留在原控制器上。若是私密的 Studio 提案，請先使用 **Submit for administrator review**，讓本機管理員能開啟已儲存的修訂版本。

1. **傳送端管理員。** 在所屬專案中開啟已儲存的流程並選擇 **Share with a controller**。選取接收節點、檢視流程圖，接著選擇 **Prepare public offer**。透過雙方既有的聯絡管道將此公開要約（public offer）交給接收端管理員。
2. **接收端管理員。** 在同名專案中開啟 **Flows**，若來源端有使用堆疊（stack），請選擇相同的堆疊。選擇 **Receive a flow**，貼上要約並與傳送端核對傳輸 ID、來源註冊資訊與流程圖摘要（digest）。選擇 **Issue invitation** 並回傳公開邀請函（public invitation）。該邀請函有效期限為十分鐘，且在草稿送達前皆可透過 **Revoke invitation** 撤回。
3. **傳送端管理員。** 貼上邀請函，驗證接收端註冊資訊並選擇 **Send reviewed graph**。傳送端會在經身分驗證的 Netron 連線上驗證核發邀請的安裝環境，然後才傳送加密後的流程圖。雙方各自檢查自己的專案註冊資訊。
4. **接收端管理員。** 搭配原始要約使用 **Check incoming transfer**，接著點擊 **Open received draft**。目標端會將一份未啟用的草稿與其收據一併記錄下來。請先預覽流程圖，再於本機工作階段中另外核准啟用。此後，每個控制器便能獨立編輯及操作各自的複本。

若回覆遺失，請重新開啟原本已儲存的流程、選取相同節點、貼上原始邀請函並選擇 **Check receipt**。一旦獲得接受，即使歷經重啟、邀請函過期或後續編輯，該次傳輸仍會回傳最初的目標草稿 ID 與修訂版本。若派送狀態仍未確認，請保留原始邀請函以供下次檢查使用；若未使用的邀請函已被撤銷或過期，則需要重新產生要約。

## 工作流程與目前限制 {#the-everyday-experience}

| 工作流程 | 0.4.15 已提供功能 | 尚待實作項目 |
| --- | --- | --- |
| 啟動新專案 | 討論需求、檢視專案範本的檔案與相依套件，並在 Projects 中核准建立 | 代理在隔離的簽出目錄中進行編輯並搭配獨立驗收 |
| 變更現有專案 | 開啟對應的 Studio 協作室、附加選取文字、指派審查者並記錄結果 | 將代理建議的修補程式（patch）套用至工作樹（working tree） |
| 自動化維運作業 | 繪製流程圖、預覽範例、審查修訂版本並追蹤派送收據 | 從同一個編輯器直接編輯並啟用另一個控制器的流程圖 |
| 觀測網狀網路（mesh） | 選取已納入的節點與掛載點、觀測可用空間，並在重新連線後檢查資料斷層 | 重播監控控制器從未收到的取樣資料 |
| 使用手機操作 | 透過響應式 Console 追蹤任務並審查提案 | 原生行動端用戶端與經授權同意的裝置操作 |

## 基礎架構與待完成工作 {#implementation-baseline}

已於 2026 年 11 月 16 日依據 [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
與 [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
完成檢視。下表說明該歷史實作；上述操作導覽則說明後續發布的團隊協作室、回合範圍（turn-scoped）MCP 與持久化流程收件匣。

| 現有實作 | 可重用項目 | 本設計上線前尚缺的能力 |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) 與 Xec Pipeline | 圖形驗證、執行、取消、修訂版檢查與執行紀錄 | 僅支援手動觸發；重新啟動會將未完成工作標記為已中斷；並非可持久化的通用工作流程引擎 |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | 資料傳遞、相依性排序與受控命令範圍 | 任務狀態保存於記憶體中；JavaScript 回呼無法自動重播 |
| Omnitron 發布與備份操作 | 範圍計畫、產物識別、選定操作日誌與對帳調節 | 缺乏適用於任意外部副作用的通用恰好一次（exactly-once）契約 |
| Netron、Titan 與 Access | 通訊、生命週期、主體（principal）與原則原語 | 具備執行範圍限制的代理委派，以及在每個工具邊界強制執行檢查 |
| [MCP 橋接器](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | 現有的本機操作員工具 | 需先通過協定生命週期、驗證、取消與受限並行度之資格審查，才能作為受限代理仲介器使用 |
| Prism 與 Lumen | 共用 UI、互動式文件、本機搜尋與靜態發布 | 原生行動端轉譯器與其他工作流程操作的視覺化編排介面 |

該修訂版的 MCP 橋接器會通告固定的舊版協定與版本、自行發送初始化通知，並忽略取消通知。
現有的本機操作員存取權限不得表示為沙箱化代理身分。[代理安全性設計](./agents.md)仍然是委派與隔離的權威依據；本文件僅新增建立、聯邦化（federation）與工作流程語意，而不定義第二套權限系統。

## 協調與自動化參考系統 {#reference-systems}

| 參考系統 | 有價值的設計參考 | Omnitron 決策 |
| --- | --- | --- |
| [T3 Code 架構](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | 伺服器擁有的工作區、共用用戶端狀態、交易式意圖與副作用處理 | 保留這些邊界；使用 Netron/Titan 與現有的操作模型 |
| [T3 連線執行時期](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | 每個環境單一連線生命週期；將傳輸健康狀態與資料新鮮度分離 | 將共用同步邏輯置於 Netron 用戶端層，而非個別檢視中 |
| [Impeccable](https://impeccable.style/docs/) | 產品背景脈絡、設計系統脈絡、聚焦式評審與確定性設計檢查 | 內建版本化品質指引搭配獨立檢查；主觀評審仍標示為判斷意見 |
| [Claude Code teams](https://code.claude.com/docs/en/agent-teams) | 一位主導者、具名隊友、任務清單與指定收件者的訊息 | 每個協作室成員皆可使用不同的本機配接器與提供者對話 |
| [OpenAI 代理編排](https://openai.github.io/openai-agents-python/multi_agent/) | 管理者可在專家作業期間保留責任歸屬 | 將指派群組的結果彙整為同一位主導者的單一後續處理 |
| [AutoGen 選擇器團隊](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) 與 [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | 角色選擇與明確終止條件 | 將參與權限繫結至已驗證的目錄，並限制每次操作員請求的子工作範圍 |
| [Node-RED 概念](https://nodered.org/docs/user-guide/concepts) | 訊息驅動流程、可重用子流程與易於理解的組合方式 | 型別化連接埠，搭配明確的持久化、背壓與副作用原則 |
| [n8n 佇列模式](https://docs.n8n.io/hosting/scaling/queue-mode/) | 分離進入點、佇列化工作與背景工作程序 | 受限的專案佇列與明確准入控制；執行仍保留於 Xec 中 |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | 明確的代理步驟、流程狀態與人工決策 | 代理步驟使用與其他進入點相同的任務契約與驗證器 |
| [Temporal 執行模型](https://docs.temporal.io/workflow-execution) 與 [Restate 動作模型](https://docs.restate.dev/foundations/actions) | 可持久化的狀態轉移與已記錄的外部結果 | 採用明確的持久化語意，但不靜默引入另一個執行服務 |

T3 Code 擁有真實的 [Expo/React Native 行動端用戶端](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
與 [Electron 桌面應用程式外殼](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)。
其[產品分析功能](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
與[伺服器帳號檔案系統邊界](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
並非本處所建議的預設設計。Omnitron 的代理工作區必須與控制器帳號及其他專案隔離，且此設計不需要任何廠商分析服務。

這些皆為參考研究，而非選來複製的相依項目。T3 Code 採用 [MIT 授權](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE)。
Impeccable 的 [Apache-2.0 授權](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
與聲明適用於重用的素材。[n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
與 [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md)
則依元件而有不同的授權邊界。任何程式碼重用皆須經過針對特定檔案的授權審查並保留相關聲明。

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
| Netron | 型別化傳輸、已驗證請求、訂閱與背壓；外部協定於邊緣進行適配 |
| Titan 與 Access | 服務生命週期、主體（principal）傳播與共用原則評估 |
| Xec Core/Ops | 執行範圍、取消、目標、圖形驗證與可重用工作流程執行原語 |
| Omnitron | 專案、配置放置、任務准入、持久化編排、操作回執與領域專屬對帳調節 |
| Prism | 一致的工作台控制項、圖形編輯、審查介面、無障礙性與共用設計權杖（design tokens） |
| Lumen | 版本化的人類與代理文件、範例及工程指引 |
| Kysera/Titan Database | 交易式儲存庫與結構描述演進；不另設臨時的第二持久化層 |

將確定性圖形操作與可攜式任務語意保留於 Xec 中。
Omnitron 則為該引擎提供持久化、主體與資源配接器。
切勿為畫布、代理與 CLI 分別實作三套不同的重試排程器。也切勿將任意 Xec 腳本解讀為可安全重播的工作流程：它應被視為具備已宣告副作用的明確活動（activity）。

## 任務、執行、嘗試與副作用 {#task-run-attempt-and-effect}

**任務（task）**擁有預期成果與驗收契約。**執行（run）**會鎖定單一計畫、來源快照、原則與預算。**嘗試（attempt）**是某個步驟的單次執行。**副作用（effect）**則在多次重試之間識別單一預期的外部變更。
提供者對話會附加於單次執行上；它本身並非具權威性的執行狀態。

在單一交易中持久化命令去重、預期修訂版檢查、狀態轉移與寄件匣（outbox）意圖。背景工作程序會於租約與隔離世代（fencing generation）的保護下認領寄件匣項目。具備相同執行者範圍與酬載摘要的重複命令會傳回其原始回執；相同 ID 但酬載不同的命令則會被拒絕。切勿在該交易內部執行外部 I/O。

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

已請求取消並不等同於已完成取消。補償（compensation）是一項具備自身結果的新授權操作；它不會抹除原始歷史紀錄。還原來源程式碼並不會復原已寄出的電子郵件、付款或資料庫遷移。復原程序在重試未確認的副作用前，必須先檢查接收方的回執。若缺乏冪等性或對帳調節支援，應暫停並等待決策，而非承諾恰好一次執行。

## 持久化紀錄與協定邊界 {#durable-records}

以下為擬議的語意紀錄，目前尚未成為匯出的 SDK 型別。應定義單一執行時期結構描述，並從中衍生出 TypeScript DTO、CLI 表單、Console 表單與外部協定配接器。

| 紀錄 | 必要識別與繫結項目 |
| --- | --- |
| 任務契約（Task contract） | 任務 ID、負責主體、需求修訂版、驗收修訂版、工作區與資料原則 |
| 執行計畫（Run plan） | 執行 ID、任務修訂版、來源／產物摘要、型別化步驟、目標、原則修訂版與預算保留 |
| 授權（Grant） | 核發者、主旨（subject）、對象（audience）、上層委派、允許的操作／資源、到期時間與撤銷世代 |
| 決策（Decision） | 計畫摘要、執行者、決策結果、到期時間、一次性 nonce 與所需的職責分離要求 |
| 副作用意圖（Effect intent） | 執行／步驟／嘗試 ID、穩定副作用 ID、接收方、輸入摘要與重播類別 |
| 回執（Receipt） | 副作用 ID、接收方身分、授權世代、觀測結果與證據參考 |
| 事件（Event） | 串流 ID、有序序號、結構描述版本、因果／關聯 ID 與受限酬載參考 |
| 證據（Evidence） | 準則 ID、驗證器身分／版本、產物／環境摘要、結果、完整性與保留產物參考 |

回執所能證明的範圍不會超過接收方實際觀測到的內容。應針對已接受（accepted）、已開始（started）、成功（succeeded）、失敗（failed）、已取消（cancelled）與未確認（unconfirmed）使用各自獨立的結果狀態。切勿將逾時或遺失回覆簡併為「失敗且無副作用」。序列化整數、時間單位與缺失／未知欄位皆須具備明確的結構描述。應保留結構化錯誤與受限診斷資訊，且不得將機密資訊傳送至用戶端。

初始協定需要檢查（inspect）、驗證（validate）、準備（prepare）、准入（admit）、觀測（observe）、取消（cancel）、對帳調節（reconcile）與補償（compensate）等操作。唯讀方法不會啟動工作。準備操作會傳回確切的副作用與未解決需求。准入操作會以不可分割的方式（atomically）比對經審查的摘要與目前的相關修訂版。對帳調節操作會查詢現有操作，而不會暗中建立另一次執行。

透過現有的資料庫抽象層持久化任務／執行狀態、決策、命令回執與待處理副作用。資源租約與唯一性條件約束可保護並行准入。應將大型日誌、媒體與產物排除於高熱度狀態資料列之外，改為儲存附帶保留期限與存取中繼資料的受控參考。預算保留在整個任務樹中採交易式管理，並依據已確認的完成狀態進行結算返還，而非依賴代理的估計值。應為復原與診斷預留容量，使過載的背景工作程序無法阻塞自身的取消操作。

訂閱會從每個串流各自的序號接續，並具備受限緩衝區。
當歷史紀錄已進行壓縮時，應傳回明確的快照邊界；用戶端不得將不完整的重播合併至較新的投影（projection）中。資料庫備份、還原與歷史紀錄壓縮必須在其宣告的保留期間內，妥善保留有效授權、未結副作用與命令去重紀錄。

## 視覺化程式與原始碼即為同一構件 {#visual-programs-and-source}

針對可攜式工作流程子集，使用單一且經版本化及結構描述驗證的中介表示法。其中包含穩定的節點 ID、具型別的輸入/輸出埠、相依邊、效應類別、目標參考、逾時設定、重試與補償策略、構件版本，以及有界的資源需求。畫布座標僅為呈現用中繼資料，不具可執行語意。

此子集所產生的 TypeScript 宣告與視覺化編輯器必須能透過同一套表示法進行雙向轉換，且不遺失語意。任意的 TypeScript 程式碼會維持為具有明確輸入與輸出的鎖定程式碼活動，不會被靜默反編譯為可編輯的圖形。不支援的語法結構會如實標示，絕不進行近似轉換。

初始節點類型包含：輸入、具型別轉換、分支、有界平行映射、Xec 任務、Netron 操作、代理任務、驗證、人工決策、計時器與輸出。迴圈必須設定反覆次數或時間預算。會合（join）語意須區分「全部完成」、「首個成功」與「法定人數結果」。失敗與取消邊必須明確標示。機密資訊採用伺服器端解析的參考，絕不使用畫布文字欄位。

流程修訂版本一旦獲得准入即不可變更。編輯操作會建立新的修訂版本。執行中的任務會保留其鎖定的定義。升級或遷移處於等待狀態的執行任務，屬於須經審查的操作，並須進行狀態結構描述相容性檢查。未來的 cron、Webhook 與事件觸發器在發布前，必須具備持久化游標、去重複機制、錯失觸發策略、時區/日光節約時間（DST）行為以及過載處理能力。

編輯器提供與畫布等價且支援鍵盤無障礙操作的步驟清單、具型別的連線錯誤提示、復原/重做、可讀的差異比對以及逐步驗證證據。大型圖形會按需載入詳細資訊。行動裝置初期僅用於檢視與控制執行任務；不強迫在小螢幕上重現桌面版畫布。

[自動化執行時期設計](./workflow-runtime.md)為此共享表示法規範了資料與控制語意、連接器契約、排程、除錯以及比較性驗收情境。

## 代理聯盟遵循人類授權 {#agent-federation}

每項任務都必須有一位負責的人類或明確受管理的服務主體。代理僅能在可委派授權的範圍內建立子任務。子任務所獲得的權限，為目前父任務授權、專案策略、允許的目的地、執行範圍、有效期限與剩餘預算之交集。委派不得擴大權限、重設預算或隱匿任務脈絡。

每個信任網域皆自行驗證准入資格。簽章訊息會綁定傳送端、接收端、任務/執行 ID、酬載摘要、隨機數（nonce）與有效期限。遠端節點的功能宣告僅用於描述相容性，並非存取授權。已註冊納管的節點會鎖定身分並維持重放保護。撤銷與網路分割時的行為必須明確定義：新的變更操作需要目前有效且可接受的授權；已准入的效應則需要有界的控管隔離。

並行控制以工作區、堆疊或其他受影響的資源為單位。彼此獨立的專案可並行推進。兩個代理不得同時升版同一專案中相互衝突的修訂版本。鎖定須維持一致的順序，並在提交時使用比較並設定（compare-and-set）；佇列競爭狀況必須是可見的。單一卡住的專案絕不得佔住整個機群的發布鎖定。

MCP 負責公開工具，[ACP](https://agentclientprotocol.com/get-started/introduction) 負責配接程式設計代理，而 [A2A](https://a2a-protocol.org/latest/specification/) 則可提供外部任務的互通性。這些協定皆終止於具備策略感知能力的配接器。內部通訊仍維持使用 Netron。供應商權杖、傳輸工作階段與 Omnitron 能力權限屬於各自獨立的憑證；任何一者皆不得直接透傳作為另一者的替代品。

## 隱私權屬於每條邊 {#privacy-on-each-edge}

原始碼、記錄檔、螢幕截圖、模型上下文與產生的構件皆帶有擁有者、機密分級與允許的目的地標記。同一套策略適用於模型呼叫、代理委派、構件上傳、預覽以及支援匯出。衍生摘要會保留來源的限制條件，除非經過授權的遮罩編修或解密降級操作確立了新的允許形式。

本地模型與私有託管的推論服務是一等目標。雲端模型則是必須明確選擇的外部傳出（egress）路徑，且須顯示供應商、端點與內容範圍。本地模型失敗時，絕不會靜默將任務匯出至雲端供應商。即使推論在本地執行，模型的輸出仍視為不可信任。

代理工作者僅能取得受限範圍的工作區與經仲介受控的工具，而無法存取背景服務的 Unix socket、Docker socket、主機家目錄或繼承的憑證存放區。以控制器帳號提供無限制的 Shell 存取會使邏輯專案權限形同虛設。在實際的工作者環境中，須拒絕主機掛載與未經宣告的外部傳出；並測試符號連結、子程序與網路逃逸路徑。作業系統與容器隔離的支援狀態必須按平台分別回報。

## 網頁、桌面與行動裝置 {#clients-and-devices}

共享協定結構描述、同步機制、正規化網域狀態、指令 ID 與錯誤語意。為每個環境配置單一連線擁有者，並具備有界重試與重放/快照復原機制。用戶端須分別顯示連線健康狀態與資料新鮮度。切換環境時，絕不會靜默退回至另一個節點。

網頁與桌面端採用 Prism/MUI。原生行動端轉譯器必須在使用原生平台控制項的同時，共享 Prism 的設計權杖與互動契約；MUI 的 DOM 元件並非 React Native 元件。在建立獨立的轉譯器之前，應先抽離共享行為。評估桌面外殼框架時，應依據實測的啟動時間、記憶體用量、更新機制與沙盒需求，而非僅基於品牌偏好進行選型。

伺服器端的執行任務在用戶端關閉或休眠後仍可繼續運行。離線用戶端可讀取帶有標記的快取狀態並編輯草稿。破壞性指令不會被靜默排入佇列等待後續執行。來自手機端的核准操作，會在伺服器端重新驗證確切的計畫摘要、目標修訂版本、呼叫端授權與有效期限。

通知僅包含不透明的事件參考，不包含原始碼或機密資訊。透過 APNs/FCM 進行原生推播會引入平台服務並造成中繼資料外洩風險；因此應將其設為選用並明確說明該邊界。私有部署可使用前景訂閱或明確組態的私有通知路由。

**管理行動裝置**與**使用行動用戶端**截然不同。註冊納管與裝置能力清單定義了允許執行的操作。必須尊重作業系統權限與使用者同意；iOS、Android、桌面端與受管裝置 API 所提供的控制能力並不相同。不支援的裝置操作必須維持為不可用狀態。

## 透過重用驗證證據提升速度 {#speed-through-evidence-reuse}

僅當構件、相依閉包、驗證器版本以及相關執行環境與受測對象完全一致時，資格驗證證據才可重用。請將這些識別資訊隨同結果一併儲存，並僅使受影響的相依子圖失效。可變工作樹絕不可與封裝構件互換使用。針對目前目標授權、所選發布版本以及不可逆效應的檢查，在准入時必須保持即時最新。

一次建置；傳輸內容定址構件；重用已經過驗證的已安裝閉包；避免重複掃描與相依套件複製。依據實際資料變更量與所需復原點來規劃備份作業。保留備份的新鮮度與一致性策略；切勿為了達成延遲目標而停用備份。在任何服務中斷發生前，先行暫存候選版本。

建議的基準測試組態：一個本地控制器、十個獨立專案、100 個等待中的執行任務、十個活躍工作者、10,000 筆保留的操作記錄、本地 SSD，以及分別量測的 LAN/WAN 路徑。以下為初期目標，而非目前承諾的數據：

| 量測項目 | 驗收目標 |
| --- | --- |
| 本地快取的 `--help` / `--version` | p95 低於 100 ms；不掃描控制器或套件樹 |
| 准入已備妥的本地操作 | p95 低於 250 ms（不包含明確要求的人工輸入時間） |
| UI 對本地輸入的回應 | p95 低於 100 ms；串流處理不得阻塞互動操作 |
| 在 LAN 上重新連線並確認資料新鮮度 | 搭配有界快照大小時，p95 低於 2 s |
| 獨立專案間的干擾 | 單一受阻的執行任務不會對無關的准入請求造成全域序列化等待 |
| 經資格驗證的小型發布，從已安裝候選版本到節點驗收 | 目標 1–5 分鐘，並分別記錄備份、傳輸與重啟耗時 |

回報冷啟動與熱啟動的量測數據、酬載大小、硬體規格、失敗次數與逾時情形。不得排除未成功的執行任務，也不得將前置作業移出計時路徑以製造效能提升的假象。

## 故障與相容性規則 {#failure-and-compatibility}

| 情境 | 必要行為 |
| --- | --- |
| 工作者在認領任務前消失 | 其他符合資格的工作者可認領該未變更的意圖 |
| 工作者在分派任務後消失 | 隔離其租約；在重新分派前，先對穩定的效應 ID 進行對帳 |
| 控制器無法提交准入請求 | 不得從該未提交的請求啟動任何效應 |
| 執行期間資料庫無法使用 | 不得准入新的變更操作；保留已觀察到的結果以供後續對帳，且不得偽造成功狀態 |
| 節點發生網路分割 | 限制已准入作業的範圍；在未隔離原接收端的情況下，不得將相同的非冪等性效應轉移至另一節點 |
| 用戶端或模型斷線 | 由伺服器持有的工作及其預算依策略繼續執行；傳輸層重新連線不會建立新任務 |
| 兩個修訂版本競爭同一工作區 | 對其中一個修訂版本執行比較並設定（compare-and-set）；另一方收到衝突回應並附帶重新審查需求 |
| 執行時期或結構描述變更 | 啟用前檢查支援的契約與遷移程序；保留相容的復原構件 |
| 執行期間判斷準則（Oracle）變更 | 維持已鎖定的執行標準；新的驗收策略必須透過明確的新評估來執行 |
| 回呼無法安全恢復 | 將其效應標記為未確認或已中斷，並執行其宣告的對帳流程；不得任意重播程式碼 |

故障注入關卡必須涵蓋持久化意圖、分派、外部效應與回執提交之間的每一道邊界。須針對真實的接收端與工作者執行測試，並納入延遲/亂序回應及重複訊息情境。跨專案隔離、取消、撤銷與預算測試也必須在並行環境下執行。僅依賴模擬測試（mock）通過並不足夠。

## 實作順序與發布關卡 {#implementation-order}

1. **共享操作基礎：** 完成 MCP 生命週期與受限身分的資格驗證、集中管理結構描述與回執，並新增持久化效應對帳與受限範圍排程。故障注入測試須先於代理寫入權限的開放。
2. **專案工作室：** 支援既有專案檢視與單一新專案範本、本地/私有模型配接器，以及隔離的編輯、預覽與獨立驗收。使用[驗證測試架構](./agent-harness.md)作為執行契約。
3. **視覺化自動化：** 透過 Prism 公開相同的可攜式 Xec 圖形；CLI 與畫布產生完全一致的標準修訂版本與結果。
4. **聯盟機制：** 跨獨立的 Omnitron 節點新增接收端准入、預算保留、撤銷與重新連線測試。禁止無限制的遠端代理。
5. **用戶端：** 優先實作共享的網頁/桌面端狀態，其次為原生行動端檢視、決策與通知；裝置控制功能則依各別通過驗證的能力逐步發布。

每個階段皆須交付包含診斷與復原能力的完整垂直路徑。切勿發布尚未完成的按鈕，也不要以僅限用戶端的檢查來掩蓋缺失的伺服器契約。在開發這些功能的同時，既有的應用程式操作仍維持可用。

## 有待驗證的想法，而非直接交付的口號 {#ideas-to-prove}

- **依後果審查：** 在提出變更前，顯示受影響的資源、資料目的地、停機時間與不可逆的影響，並在執行後將該模型與實際的操作收據進行比對。
- **選擇性重新驗證：** 維護從需求到產物與證據的相依圖，讓有所變動的不變條件能精準地使依賴它的證明失效，並以刻意遺漏的邊來測試這套失效機制。
- **具備私密內容的可攜式證據：** 其他節點無須接收原始碼或日誌，即可驗證產物身分與驗收來源。對證據主體的存取權屬於獨立授權；簽章所證明的是來源出處，而非惡意驗證者主張的真實性。
- **在邊界內取得的自主性：** 反覆通過評估可能會建議採用範圍更窄、預先核准的執行手冊，但絕不會自行授予新權限、變更驗證基準或提高預算。

這些都是將既有技術重新組合的提案。它們的價值必須與更簡單的實作方式進行比較衡量，而不應預先假定其具有新穎性或普遍的優越性。
