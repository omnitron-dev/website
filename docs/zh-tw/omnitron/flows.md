---
id: "zh-tw/omnitron/flows"
slug: "/zh-tw/docs/omnitron/flows"
title: "事件流程"
description: "監測主機、建立決策模型，並派送通知、經審核的維護任務或交由 Studio 成員處理的工作。"
locale: "zh-tw"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# 事件流程 {#event-flows}

流程會在擁有工作區的控制器上，將監測結果轉換為決策。管理員可以在 **Flows** 中繪製流程，Studio 主導者也可以在團隊空間中提出相同的圖表。兩者都在同一個編輯器中開啟，並使用相同的元件目錄、驗證器與範例事件預覽。

:::info{title="互動式預覽"}
在主機上啟用流程之前，請先使用範例事件試用下方的磁碟監控。
:::

公開的 `@omnitron-dev/omnitron/flows` 進入點提供了編輯器所使用的圖表型別、驗證、登錄檔與預覽評估器。預覽會計算經過的節點與預期的效果，而啟用則授權控制器執行派送。[API 索引](../reference/api-index.mdx)

## 建立磁碟空間監控 {#disk-space}

從磁碟空間範本開始。在控制器上選擇一個磁碟區、設定間隔時間，並輸入低水位閾值與較高的恢復閾值。預設輸出會在空間不足時記錄一則本機通知，並在恢復時記錄另一則通知。

下方的記錄範例會在低於 10 GiB 時進入低水位狀態，並在達到 12 GiB 時恢復。切換查看各筆監測記錄，了解何時該觸發動作。這些樣本均由 Omnitron 的流程引擎評估。

<DiskFlowTrace hydrate="visible" locale="zh-tw" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

選擇來源、輸入範例事件，並檢視標示出的連線。預覽會列出將傳遞至各個目的地的資料與效果。儲存草稿、確認目標工作區，並啟用經過審核的修訂版。控制器會將後續的監測記錄與派送紀錄儲存在其本機歷史紀錄中。專案操作員可以預覽團隊提案，並使用 **提交管理員審核** 將其定義分享給此控制器的管理員。專案與堆疊會決定草稿顯示的位置以及可指向的動作。操作員會收到該修訂版的回執。私人空間、提供者對話與連接器則會保留在團隊內。管理員會在目標工作區中開啟提交的草稿，並在啟用前進行審核。

## 選擇動作 {#actions}

| 元件 | 結果 |
| --- | --- |
| 本機通知 | 在流程工作區中記錄一則操作員可見的通知。 |
| 指派 Studio 任務 | 將設定好的指派傳送至指定的團隊與成員。該次派送會識別產生的對話輪次。 |
| 要求管線審核 | 準備所選的管線修訂版以供管理員檢視。 |
| 執行已核准的發行管線 | 使用受限的本機發行步驟啟動已釘選的專案維護管線。磁碟讀數與傳入訊息絕不會成為指令參數。 |

若要自動化清理，請先發佈並驗證一個清楚其所屬資料的專案維護任務。將其本機發行管線與修訂版繫結至低水位分支。在同一個空間不足區間內的第二次訊號會讓事件維持開啟狀態。下一次清理須待系統恢復並再次下降後才會符合執行條件。管理員可以暫停流程並檢視個別的派送紀錄。[管線執行與復原](./automation.md)

## 連接事件來源 {#sources}

手動來源可接收測試輸入。傳入事件來源則可選擇事件類型。已驗證的 Netron 用戶端會將事件提交至特定的啟用執行個體，而控制器可在其工作區中監測即時的堆疊生命週期事件。離線的控制器會錯過本機廣播。進入准入前的背壓（backpressure）會由控制器回報。磁碟來源會在控制器的作業系統帳號權限下讀取可用的檔案系統位元組數。

事件會識別其來源節點、類型與具名數值。使用 **選擇欄位** 來限制傳送至輸出的資料。各分支可以獨立運作。控制器會一併提交已處理的事件、條件與派送 ID。重複提交相同的事件會傳回原始回執；若在相同識別下變更其內容，則會引發衝突。

## 從單一控制器監控網格 {#mesh}

選擇 **已註冊節點** 作為磁碟來源。從機群登錄檔中挑選節點，並選取其常駐程式（daemon）回報的確切掛載點。該修訂版會繫結節點識別碼、管理端點與已核准的 SSH 主機金鑰。最新且經驗證的讀數會將節點 ID、掛載點與可用位元組數帶入圖表中。啟用該流程的控制器擁有其閾值、通知與派送回執。

斷線的對等節點、遺失的掛載點或變更的主機金鑰都會顯示為來源錯誤。在收到有效樣本之前，系統會維持先前的閾值狀態。替換註冊資訊或變更其受信任的識別身分需要重新審核。同一控制器上的多個流程會在同一次取樣期間共用對等節點快照。在 Linux 對等節點上，`mesh.disk@1` 會透過固定的 `OmnitronInfra.inspectHostServices` 測量 `/`（驗證錨定於 `/` 掛載點的 `/etc/os-release`），並透過輕量級的 `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` 讀取非根目錄掛載點。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

在已儲存的流程上開啟 **最近事件**，即可查看 **取樣中斷** 與 **取樣恢復**。首次失敗的監測會開啟一個資料缺口，重複失敗則會使該缺口保持開啟。當控制器在跳過一個間隔後重新啟動時，歷史紀錄也會標示錯過的期限。下一次有效的測量結果將驅動決策。缺口期間內的歷史數值為未知。

當清理作業必須在網路分割期間繼續執行時，請將磁碟監控與其經過驗證的清理管線放置於該磁碟區所屬的控制器上。若要進行集中監督，請選取已註冊的對等節點作為來源，並將通知保留在操作員的控制器上。機群部署與復原各有其針對目標的回執。每個 Studio 空間與流程日誌都只有一個所屬控制器。[節點與機群架構](./architecture.md)

若要讓第二個控制器擁有手動通知流程，請將未啟用的草稿傳送給該控制器以進行本機審核。目的地管理員可決定是否啟用該流程。[將流程傳送至另一個控制器](./studio.md#peer-flow-review)

## 擴充控制器 {#components}

每個元件都會宣告其版本、欄位與輸出連接埠。開發人員可以在 `$OMNITRON_HOME/flow-components.json` 安裝有上限的 JSON 元件套件（由常駐程式帳號擁有，且不得有群組或其他使用者的寫入權限；最多 `64` 個元件），並在控制器啟動時載入：

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

組合內建的欄位轉換與選用的最終決策。產生的元件會出現在人工編輯器與主導者的 MCP 目錄中，其指紋也會納入經過審核的流程修訂版。

例如，上方的 **磁碟保留空間** 元件會選取 `freeBytes`，並套用由操作員定義之下限與恢復值的閾值。它在每個專案中都會公開相同的 **low** 與 **recovered** 連接埠。格式錯誤的套件會產生診斷訊息，而內建元件仍可正常使用。自訂主機也可透過 `@omnitron-dev/omnitron/flows` 使用此版本化登錄檔。

透過 RPC，`OmnitronFlows` 公開了 `submitProposal({ project, threadId, proposalId })` 以將 Studio 提案交給專案管理員、支援游標分頁的 `list`，以及 `markNotificationsRead`（搭配 `notifications` 上的 `inboxFor`）以配合 `OmnitronAlerts` 同步每位使用者的已讀回執。當將控制器回溯至較舊的封存發行版時，請先確保使用中的流程傳輸與較新的日誌記錄與目標執行時期相容。[與 Studio 團隊協作](./studio.md#team-room)

## 程式化流程 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

使用 `@omnitron-dev/omnitron/flows` 可在不啟動常駐程式的情況下離線驗證、編譯與預覽流程（圖表最多支援 `maxFlowNodes` = `64` 個無環節點與 `128` 條邊）：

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 建立標準的四節點磁碟監控（`host.disk@1` → `logic.threshold@1` → 兩個 `output.notify@1` 分支） |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 驗證結構、節點上限（`maxFlowNodes = 64`）、無環性與各元件的欄位結構描述 |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 編譯一次鄰接索引，或執行單次預覽並傳回 `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 驗證事件識別／純量資料上限（最多 32 個鍵、16 KiB），並檢查保留的常駐程式事件類型（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`） |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 註冊自訂的版本化元件（`name@version`）並檢視可用的節點描述子（`FlowNodeDescriptor`） |
