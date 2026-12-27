---
id: "zh-tw/omnitron/flows"
slug: "/zh-tw/docs/omnitron/flows"
title: "事件流程"
description: "觀測主機狀態、建立決策模型，並分派通知、經審查的維護任務或指派給 Studio 成員的工作。"
locale: "zh-tw"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# 事件流程 {#event-flows}

流程（flow）會在擁有該工作區的控制器上將觀測結果轉化為決策。管理員可以在 **Flows** 中繪製流程；Studio 團隊領導者（lead）也可以在團隊聊天室（team room）中提出相同的圖形。兩者都在同一個編輯器中開啟，使用相同的元件目錄、驗證器與範例事件預覽。

:::info{title="互動式預覽"}
在主機上啟用流程之前，請先使用範例事件試用下方的磁碟監控器。
:::

公開的 `@omnitron-dev/omnitron/flows` 進入點提供了編輯器所使用的圖形型別、驗證、登錄檔與預覽評估器。預覽會計算經過的節點與擬議的效果；啟用則會授權控制器實際發送這些效果。[API 索引](../reference/api-index.mdx)

## 建置磁碟空間監控器 {#disk-space}

從磁碟空間範本開始。選擇控制器上的磁碟區、設定時間間隔，並輸入低水位門檻值與較高的復原門檻值。預設輸出會在空間不足時記錄一則本地通知，並在空間復原時記錄另一則通知。

下方的紀錄範例會在低於 10 GiB 時進入低水位狀態，並在達到 12 GiB 時復原。瀏覽各筆觀測紀錄，看看何時該觸發動作。這些範例皆由 Omnitron 的流程引擎進行評估。

<DiskFlowTrace hydrate="visible" locale="zh-tw" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

選擇來源、輸入範例事件並檢視醒目提示的連線。預覽會列出將傳達至各目的地的資料與效果。儲存草稿、確認目標工作區，然後啟用經審查的修訂版本。控制器會在其本地歷史紀錄中記錄後續的觀測結果與傳送紀錄。專案操作員可以預覽團隊提案，並使用**提交給管理員審查（Submit for administrator review）**將其定義分享給此控制器的管理員。專案與堆疊（stack）決定草稿出現的位置以及它可以針對的動作。操作員會收到該修訂版本的收據；私人聊天室、提供者對話與連接器仍保留在團隊內。管理員會在目標工作區中開啟提交的草稿，並在啟用前進行審查。

## 選擇動作 {#actions}

| 元件 | 結果 |
| --- | --- |
| 本地通知 | 在流程工作區中記錄一則操作員可見的通知。 |
| 指派 Studio 任務 | 將設定好的指派內容傳送給指定的團隊與成員。傳送結果會標示產生的回合（turn）。 |
| 要求管線審查 | 準備所選的管線修訂版本，供管理員進行檢查。 |
| 執行已核准的發佈管線 | 使用受限的本地發佈步驟啟動已釘選的專案維護管線。磁碟讀數與傳入訊息永遠不會成為命令參數。 |

若要自動化清理作業，請先發佈並驗證一個知道自己擁有哪筆資料的專案維護任務，然後將其本地發佈管線與修訂版本繫結至低水位分支。在同一個空間不足期間內的第二次訊號會讓該事件保持開啟狀態；下一次清理要等到空間復原並再次下降後才符合執行資格。管理員可以暫停流程並檢查個別的傳送紀錄。[管線執行與復原](./automation.md)

## 連接事件來源 {#sources}

手動來源可接受測試輸入。傳入事件來源則會選擇一種事件類型。經過驗證的 Netron 用戶端會將事件提交給特定的啟用實例，而控制器也可以在其工作區中觀測即時的堆疊生命週期事件。離線的控制器會錯過本地廣播。納入（admission）前的背壓（backpressure）會由控制器回報。磁碟來源會在控制器的作業系統帳號權限下讀取可用的檔案系統位元組數。

事件會標示其來源節點、類型與具名數值。使用**選取欄位（Select fields）**來限制傳送至輸出的資料。各分支可以獨立運作。控制器會一併提交已處理的事件、條件與傳送 ID。重複提交相同的事件會傳回原本的收據；若在相同識別碼下變更其內容，則會引發衝突。

## 從單一控制器監控網狀架構 {#mesh}

選擇**已註冊節點（Enrolled node）**作為磁碟來源。從機群登錄檔（fleet registry）中挑選節點，並選擇其常駐程式（daemon）回報的確切掛載點。該修訂版本會繫結節點識別碼、管理端點以及已核准的 SSH 主機金鑰。新鮮且經過驗證的讀數會將節點 ID、掛載點與可用位元組數帶入圖形中。啟用該流程的控制器擁有其門檻值、通知與傳送收據。

已斷線的對等節點（peer）、遺失的掛載點或變更的主機金鑰都會顯示為來源錯誤。在有效樣本抵達之前，先前的門檻狀態會維持不變。更換註冊資訊或變更其受信任的識別身分都需要重新審查。同一個控制器上的多個流程會在一次取樣過程中共享對等節點快照。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

在已儲存的流程上開啟**近期事件（Recent events）**，即可檢視**取樣中斷（Sampling interrupted）**與**取樣恢復（Sampling resumed）**。第一次觀測失敗會開啟一個中斷區間（gap）；重複失敗會讓該區間保持開啟。當控制器在跳過一個時間間隔後重新啟動時，歷史紀錄也會標示錯過的期限。下一個有效的量測值將驅動決策。中斷區間內的歷史數值為未知。

當網路分割發生期間仍必須繼續清理時，請將磁碟監控器及其通過驗證的清理管線放置於磁碟區本身的控制器上。若要進行集中監管，請選擇已註冊的對等節點作為來源，並將通知保留在操作員的控制器上。機群部署與復原各有其針對目標的專屬收據。每個 Studio 聊天室與流程日誌都只有一個擁有者控制器。[節點與機群架構](./architecture.md)

若要讓第二個控制器擁有手動通知流程，請向它傳送一份未啟用的草稿以供本地審查。目的地管理員可決定是否啟用該流程。[將流程傳送至另一個控制器](./studio.md#peer-flow-review)

## 擴充控制器 {#components}

每個元件都會宣告其版本、欄位與輸出連接埠。開發人員可以在 `$OMNITRON_HOME/flow-components.json` 安裝受限的 JSON 元件套件，並在控制器啟動時載入。透過組合內建的欄位轉換與選用的最終決策，產生的元件就會出現在人類編輯器與團隊領導者的 MCP 目錄中，其指紋也會納入受審查的流程修訂版本。

例如，**磁碟保留（Disk reserve）**元件可以選取 `freeBytes`，並套用由操作員定義下限與復原值的門檻，在每個專案中公開相同的 **low** 與 **recovered** 連接埠。格式錯誤的套件會產生診斷訊息，同時內建元件仍可正常使用。自訂主機也可以透過 `@omnitron-dev/omnitron/flows` 存取此版本化登錄檔。[與 Studio 團隊協作](./studio.md#team-room)

## 程式化流程 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

使用 `@omnitron-dev/omnitron/flows` 即可在不啟動常駐程式的情況下離線驗證、編譯與預覽流程（圖形最多支援 `maxFlowNodes` = `64` 個無環節點與 `128` 條邊）：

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
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 驗證結構、節點上限（`maxFlowNodes = 64`）、無環性與各元件的欄位結構描述（schema） |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 一次編譯鄰接索引，或執行單次預覽並傳回 `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 驗證事件識別碼／純量資料上限（最多 32 個鍵、16 KiB）並檢查保留的常駐程式事件類型（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`） |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 註冊自訂的版本化元件（`name@version`）並檢視可用的節點描述子（`FlowNodeDescriptor`） |
