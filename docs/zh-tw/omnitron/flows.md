---
id: "zh-tw/omnitron/flows"
slug: "/zh-tw/docs/omnitron/flows"
title: "事件流程"
description: "監控主機狀態、建立決策模型，並派送通知、經審查的維護任務，或指派工作給 Studio 成員。"
locale: "zh-tw"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# 事件流程 {#event-flows}

流程會在擁有工作區的控制端上，將觀測結果轉化為決策。管理員可以在 **Flows** 中繪製流程圖，而 Studio 負責人也能在團隊討論室中提案相同的圖表。兩者皆於同一個編輯器中開啟，並共用同一套元件目錄、驗證器與範例事件預覽。

:::info{title="互動預覽"}
在主機上啟用流程前，請先使用範例事件試用下方的磁碟監控器。
:::

公開的 `@omnitron-dev/omnitron/flows` 進入點匯出了編輯器所使用的圖表型別、驗證功能、登錄庫與預覽評估器。預覽會計算經過的節點與擬議的效果；啟用則會授權控制端實際執行這些效果。[API 索引](../reference/api-index.mdx)

## 建置磁碟空間監控器 {#disk-space}

從磁碟空間範本開始。選擇控制端上的磁碟區、設定檢查間隔，並輸入低空間閾值與較高的恢復閾值。預設輸出會在空間不足時記錄一筆本機通知，並在恢復時再記錄一筆。

下方的錄製範例會在低於 10 GiB 時進入低空間狀態，並在達到 12 GiB 時恢復。逐步檢視各筆觀測資料，即可看出何時會觸發動作。這些樣本皆由 Omnitron 的流程引擎評估產生。

<DiskFlowTrace hydrate="visible" locale="zh-tw" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

選擇來源、輸入範例事件並檢視高亮顯示的連線。預覽會列出將傳送至各個目的地的資料與效果。儲存草稿、確認目標工作區，並啟用經過審查的修訂版本。控制端會將後續的觀測與派送紀錄保存在本機歷史紀錄中。專案操作人員可以預覽團隊提案，並使用 **Submit for administrator review** 將其定義分享給此控制端的管理員。專案與堆疊決定了草稿的顯示位置以及可指定的動作目標。操作人員會收到該修訂版本的回執；私人討論室、供應商對話與連接器則會保留在團隊內。管理員會在目標工作區中開啟已提交的草稿，並於啟用前進行審查。

## 選擇動作 {#actions}

| 元件 | 結果 |
| --- | --- |
| 本機通知 | 在流程工作區中記錄一筆操作人員可見的通知。 |
| 指派 Studio 任務 | 將設定好的指派工作傳送至指定的團隊與成員。該次派送會標示出對應產生的對話輪次。 |
| 請求管線審查 | 備妥選定的管線修訂版本，供管理員進行檢視。 |
| 執行核准的發布管線 | 使用受限的本機發布步驟，啟動釘選的專案維護管線。磁碟讀數與傳入訊息絕不會成為指令參數。 |

若要自動執行清理作業，請先發布並驗證一項明確知道自身所屬資料的專案維護任務。將其本機發布管線與修訂版本繫結至低空間分支。在同一次低空間區間內觸發的第二次訊號，會維持該事件處於開啟狀態；直到空間恢復並再次下降後，才會符合執行下一次清理的條件。管理員可以暫停流程並檢視個別派送紀錄。[管線執行與恢復](./automation.md)

## 連接事件來源 {#sources}

手動來源可接受測試輸入；傳入事件來源則可選擇事件類型。經過驗證的 Netron 用戶端會將事件提交至特定的啟用執行個體，而控制端也能在工作區中觀測即時的堆疊生命週期事件。離線的控制端將錯過本機廣播。進入處理前的背壓（backpressure）會由控制端回報。磁碟來源則會在控制端的作業系統帳號權限下，讀取檔案系統的可用位元組數。

每個事件都會標示其來源節點、類型與具名數值。使用 **Select fields** 可限制傳達至輸出的資料內容。各分支可獨立運作。控制端會一併提交已處理的事件、條件與派送 ID。重複提交相同的事件會傳回原始回執；若以相同身分識別碼變更其內容，則會引發衝突錯誤。

## 從單一控制端監控網格 {#mesh}

將磁碟來源選擇為 **Enrolled node**。從叢集登錄庫中挑選節點，以及其背景服務回報的精確掛載點。修訂版本會繫結節點識別碼、管理端點與核准的 SSH 主機金鑰。最新且經過驗證的讀數會將節點 ID、掛載點與可用位元組數帶入圖表中。啟用該流程的控制端擁有其閾值、通知與派送回執的掌控權。

連線中斷的對等節點、遺失的掛載點或變更的主機金鑰，都會顯示為來源錯誤。在收到有效樣本之前，先前的閾值狀態將維持不變。替換節點註冊或變更其受信任身分時，需要重新進行審查。同一個控制端上的多個流程會在單次取樣過程中共用同一份對等節點快照。在 Linux 對等節點上，`mesh.disk@1` 會透過釘選的 `OmnitronInfra.inspectHostServices` 量測 `/`（驗證錨定於 `/` 掛載點的 `/etc/os-release`），並透過輕量的 `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` 讀取非根目錄掛載點。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

在已儲存的流程上開啟 **Recent events**，即可檢視 **Sampling interrupted** 與 **Sampling resumed**。第一次觀測失敗會開啟一個中斷區間；重複失敗則會使該區間持續開啟。當控制端在跳過一個檢查間隔後重新啟動時，歷史紀錄也會標記出錯過的期限。下一筆有效的量測資料將會驅動決策，而中斷區間內的歷史數值則為未知。

當網路分區期間仍必須持續執行清理作業時，請將磁碟監控器及其通過驗證的清理管線部署於該磁碟區所屬的控制端上。若要進行集中監管，則可選擇已納管的對等節點作為來源，並將通知保留在操作人員的控制端上。叢集部署與恢復作業各自擁有針對特定目標的回執。每個 Studio 討論室與流程日誌都只有一個所屬控制端。[節點與叢集架構](./architecture.md)

若要讓第二個控制端擁有手動通知流程，請將未啟用的草稿傳送給該控制端進行本機審查，由目標端管理員決定是否啟用。[將流程傳送至其他控制端](./studio.md#peer-flow-review)

## 擴充控制端 {#components}

每個元件都會宣告其版本、欄位與輸出埠。開發者可以在 `$OMNITRON_HOME/flow-components.json` 安裝受限的 JSON 元件套件包（檔案需歸屬於背景服務帳號，且不得具備群組或其他人寫入權限；最多支援 `64` 個元件），並於控制端啟動時載入：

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

組合內建的欄位轉換與選用的最終決策，產生的元件便會出現在人工編輯器與負責人的 MCP 目錄中，其指紋亦會納入經審查的流程修訂版本計算。

例如，上方的 **Disk reserve** 元件會選取 `freeBytes`，並套用由操作人員定義的下限與恢復值閾值；它在每個專案中都會公開相同的 **low** 與 **recovered** 輸出埠。格式錯誤的元件套件包會產生診斷訊息，同時內建元件仍可正常使用。此版本化的登錄庫亦可透過 `@omnitron-dev/omnitron/flows` 提供給自訂主機使用。

透過 RPC，`OmnitronFlows` 公開了用於將 Studio 提案轉交給專案管理員的 `submitProposal({ project, threadId, proposalId })`、支援游標分頁的 `list`，以及用於搭配 `OmnitronAlerts` 同步個別使用者已讀回執的 `markNotificationsRead`（並在 `notifications` 上提供 `inboxFor`）。將控制端回復至較舊的封裝版本時，請先確認作用中的流程轉移與較新的日誌紀錄皆與目標執行時期相容。[與 Studio 團隊協作](./studio.md#team-room)

## 程式化流程 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

使用 `@omnitron-dev/omnitron/flows` 可在不啟動背景服務的情況下，於離線環境驗證、編譯與預覽流程（圖表最多支援 `maxFlowNodes` = `64` 個無環節點與 `128` 條邊）：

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 建置標準的四節點磁碟監控器（`host.disk@1` → `logic.threshold@1` → 兩個 `output.notify@1` 分支） |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 驗證結構、節點上限（`maxFlowNodes = 64`）、無環性與各元件的欄位結構描述 |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 單次編譯鄰接索引，或執行單次預覽並傳回 `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 驗證事件身分與純量資料邊界（最多 32 個鍵、16 KiB），並檢查保留的背景服務事件類型（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`） |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 註冊自訂的版本化元件（`name@version`）並檢視可用的節點描述子（`FlowNodeDescriptor`） |
