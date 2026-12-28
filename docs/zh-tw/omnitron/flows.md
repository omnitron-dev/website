---
id: "zh-tw/omnitron/flows"
slug: "/zh-tw/docs/omnitron/flows"
title: "事件流程"
description: "觀察主機狀態、建立決策模型，並分派通知、經過審查的維護任務，或指派工作給 Studio 成員。"
locale: "zh-tw"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# 事件流程 {#event-flows}

流程會在擁有工作區的控制器上，將觀察結果轉換為決策。管理員可以在**流程**中繪製流程圖，Studio 負責人也可以在團隊室中提議相同的圖表。兩者皆於同一個編輯器中開啟，並共用相同的元件目錄、驗證器與範例事件預覽功能。

:::info{title="互動預覽"}
在主機上啟用流程之前，請先使用範例事件試用下方的磁碟監控器。
:::

公開的 `@omnitron-dev/omnitron/flows` 進入點揭露了編輯器所使用的圖表型別、驗證、登錄檔與預覽評估器。預覽會計算經過的節點與預期的效果；啟用則會授權控制器執行並傳遞這些效果。[API 索引](../reference/api-index.mdx)

## 建立磁碟空間監控器 {#disk-space}

從磁碟空間範本開始。選擇控制器上的磁碟區、設定間隔時間，並輸入偏低門檻值與較高的復原門檻值。預設輸出會在空間不足時記錄一筆本機通知，並在復原時記錄另一筆通知。

下方的記錄範例會在低於 10 GiB 時進入偏低狀態，並在達到 12 GiB 時復原。瀏覽各項觀察記錄即可查看何時應觸發動作。這些樣本皆由 Omnitron 的流程引擎進行評估。

<DiskFlowTrace hydrate="visible" locale="zh-tw" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

選擇來源、輸入範例事件並檢視醒目顯示的連線。預覽會列出將送達各個目的地的資料與效果。儲存草稿、檢查目標工作區，並啟用經過審查的修訂版本。控制器會將後續的觀察結果與傳遞記錄保存在本機歷史紀錄中。專案操作人員可以預覽團隊提案，並使用**提交給管理員審查**將其定義分享給此控制器的管理員。專案與堆疊決定了草稿顯示的位置以及它可指定的目標動作。操作人員會收到該修訂版本的回執。私人團隊室、提供者對話與連接器則仍保留於團隊內部。管理員會在目標工作區中開啟已提交的草稿，並在啟用前進行審查。

## 選擇動作 {#actions}

| 元件 | 結果 |
| --- | --- |
| 本機通知 | 在流程工作區中記錄操作人員可見的通知。 |
| 指派 Studio 任務 | 將設定的指派工作傳送至指定的團隊與成員。該次傳遞會識別產生的對話回合。 |
| 請求管線審查 | 準備所選的管線修訂版本，供管理員檢查。 |
| 執行已核准的發佈管線 | 使用受限的本機發佈步驟，啟動已釘選的專案維護管線。磁碟讀數與傳入訊息絕不會成為指令參數。 |

若要自動化清理作業，請先發佈並驗證一個明確掌握其所屬資料的專案維護任務，並將其本機發佈管線與修訂版本綁定至偏低（low）分支。在同一個空間不足區間內的第二次訊號會讓該事件保持開啟狀態；必須在復原並再次下降後，才會符合下一次清理的觸發條件。管理員可以暫停流程並檢查個別的傳遞記錄。[管線執行與復原](./automation.md)

## 連接事件來源 {#sources}

手動來源會接受測試輸入；傳入事件來源則會選取事件類型。經過驗證的 Netron 用戶端會將事件提交至特定的啟用實例，而控制器可在其工作區中觀察即時的堆疊生命週期事件。離線的控制器將會錯過本機廣播。准入前的背壓（backpressure）會由控制器回報。磁碟來源則會在控制器的作業系統帳號權限下讀取可用的檔案系統位元組數。

事件會識別其來源節點、類型與具名值。請使用**選取欄位**來限制送達輸出的資料。各個分支可以獨立運作。控制器會將已處理的事件、條件與傳遞 ID 一併提交。重複提交相同的事件會傳回原本的回執；若在相同識別下更改其內容，則會引發衝突。

## 從單一控制器監控網狀網路 {#mesh}

選擇**已納管節點**作為磁碟來源。從機群登錄表中挑選節點，以及其常駐程式回報的確切掛載點。該修訂版本會綁定節點識別碼、管理端點與已核准的 SSH 主機金鑰。最新且經過驗證的讀數會將節點 ID、掛載點與可用位元組數帶入圖表中。啟用該流程的控制器擁有其門檻值、通知與傳遞回執。

已斷線的對等節點、遺失的掛載點或變更過的主機金鑰都會顯示為來源錯誤。在收到有效樣本之前，先前的門檻值狀態會維持不變。替換註冊資訊或變更其信任身分需要重新進行審查。在單次取樣過程中，同一個控制器上的多個流程會共用一份對等節點快照。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

在已儲存的流程上開啟**近期事件**，即可查看**取樣中斷**與**取樣恢復**。第一次失敗的觀察會開啟一個資料缺口，連續的失敗則會讓該缺口保持開啟。當控制器在跳過一個間隔時間後重新啟動時，歷史紀錄也會標記錯過的截止時間。下一次有效的量測結果將驅動決策。缺口期間的歷史數值為未知。

當清理作業必須在網路分割期間持續執行時，請將磁碟監控器與其經過驗證的清理管線放置在該磁碟區所屬的控制器上。若要進行集中監管，請選取已納管的對等節點作為來源，並將通知保留在操作人員的控制器上。機群部署與復原各有其針對特定目標的回執。每個 Studio 團隊室與流程日誌都只有一個所屬的控制器。[節點與機群架構](./architecture.md)

若要讓第二個控制器擁有手動通知流程，請傳送一份未啟用的草稿給它進行本機審查。目標控制器上的管理員可決定是否要啟用該流程。[將流程傳送至另一個控制器](./studio.md#peer-flow-review)

## 擴充控制器 {#components}

每個元件都會宣告其版本、欄位與輸出連接埠。開發人員可以在 `$OMNITRON_HOME/flow-components.json` 安裝受限的 JSON 元件套件（必須由常駐程式帳號擁有，且不得具備群組或其他使用者的寫入權限；最多支援 `64` 個元件），並在控制器啟動時載入：

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

組合內建的欄位轉換與選用的最終決策，所產生的元件便會出現在人員編輯器與負責人的 MCP 目錄中。其指紋（fingerprint）也會納入經過審查的流程修訂版本。

例如，上方的**磁碟保留空間**元件會選取 `freeBytes`，並套用由操作人員定義下限與復原數值的門檻。它在每個專案中都會公開相同的 **low** 與 **recovered** 連接埠。格式錯誤的元件套件會產生診斷訊息，而內建元件仍可正常使用。自訂主機也可以透過 `@omnitron-dev/omnitron/flows` 使用版本化的登錄檔。

透過 RPC，`OmnitronFlows` 公開了用於將 Studio 提案交給專案管理員的 `submitProposal({ project, threadId, proposalId })`、支援游標分頁的 `list`，以及用於搭配 `OmnitronAlerts` 同步個別使用者已讀回執的 `markNotificationsRead`（在 `notifications` 上使用 `inboxFor`）。將控制器回溯至較舊的封裝發佈版本時，請先確保使用中的流程傳輸與較新的日誌記錄與目標執行時期相容。[與 Studio 團隊協作](./studio.md#team-room)

## 程式化流程 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

無需啟動常駐程式，即可使用 `@omnitron-dev/omnitron/flows` 離線驗證、編譯與預覽流程（圖表最多支援 `maxFlowNodes` = `64` 個無環節點與 `128` 條邊）：

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| 匯出項目 | 角色 |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 建立標準的四節點磁碟監控器（`host.disk@1` → `logic.threshold@1` → 兩個 `output.notify@1` 分支） |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 驗證結構、節點上限（`maxFlowNodes = 64`）、無環性與個別元件的欄位結構描述（schema） |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 編譯一次鄰接索引，或執行單次預覽並傳回 `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 驗證事件識別與純量資料限制（最多 32 個鍵、16 KiB），並檢查保留的常駐程式事件類型（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`） |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 註冊自訂的版本化元件（`name@version`），並檢查可用的節點描述元（`FlowNodeDescriptor`） |
