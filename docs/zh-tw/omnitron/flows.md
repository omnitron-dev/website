---
id: "zh-tw/omnitron/flows"
slug: "/zh-tw/docs/omnitron/flows"
title: "事件流程"
description: "觀測主機、建構決策模型，並分派通知、經審核的維護任務或給 Studio 成員的工作項目。"
locale: "zh-tw"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# 事件流程 {#event-flows}

流程會在擁有工作區的控制器上，將觀測結果轉換為決策。管理員可以在 **Flows** 中繪製流程圖，Studio 負責人則可以在團隊工作室中提出相同的圖表。兩者皆在同一個編輯器中開啟，並使用相同的元件目錄、驗證器與範例事件預覽。

:::info{title="適用版本"}
Omnitron 0.4.15 隨附了編輯器與控制器執行時期。在主機上啟用磁碟監控前，請先使用下方的範例事件進行測試。
:::

公開的 `@omnitron-dev/omnitron/flows` 進入點揭露了編輯器所使用的圖表型別、驗證、登錄檔與預覽評估器。預覽會計算經過的節點與預期的執行效果；啟用則會授權控制器實際執行這些動作。[API 索引](../reference/api-index.mdx)

## 建置磁碟空間監控 {#disk-space}

從磁碟空間範本開始。選擇控制器上的磁碟區、設定檢查間隔，並輸入低空間閾值與較高的恢復閾值。預設輸出會在空間不足時記錄一則本機通知，並在恢復時記錄另一則通知。

下方記錄的範例會在可用空間低於 10 GiB 時進入低空間狀態，並在達到 12 GiB 時恢復。逐步檢視各筆觀測資料，了解何時會觸發動作。這些樣本均由 Omnitron 的流程引擎評估。

<DiskFlowTrace hydrate="visible" locale="zh-tw" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

選擇來源、輸入範例事件並檢視反白標示的連線。預覽會列出將傳遞至各目標的資料與執行效果。儲存草稿、確認目標工作區，並啟用經過審核的修訂版。控制器會將後續的觀測與傳遞紀錄寫入其本機歷史紀錄。專案操作人員可以預覽團隊提案，並使用 **Submit for administrator review** 將流程定義分享給此控制器的管理員。專案與堆疊會決定草稿顯示的位置以及可針對的動作。操作人員會收到該修訂版的回執。私密工作室、供應商對話與連接器則會保留在團隊中。管理員會在目標工作區中開啟已提交的草稿，並在啟用前進行審核。

## 選擇動作 {#actions}

| 元件 | 結果 |
| --- | --- |
| 本機通知 | 在流程工作區中記錄操作人員可見的通知。 |
| 指派 Studio 任務 | 將已設定的指派項目傳送給指定的團隊與成員。傳遞紀錄會標明產生的回合（turn）。 |
| 請求管線審核 | 準備所選的管線修訂版以供管理員檢視。 |
| 執行已核准的發行管線 | 使用受限的本機發行步驟啟動已釘選的專案維護管線。磁碟讀數與連入訊息絕不會成為指令參數。 |

若要自動化清理作業，請先發布並驗證一個明確知道自身所屬資料的專案維護任務，並將其本機發行管線與修訂版繫結至低空間分支。在同一個低空間區間內出現的第二個訊號會使事件保持開啟狀態。只有在空間恢復並再次下降後，才會符合執行下一次清理的資格。管理員可以暫停流程並檢視個別的傳遞紀錄。[管線執行與恢復](./automation.md)

## 連接事件來源 {#sources}

手動來源可接受測試輸入；連入事件來源則會選取特定事件類型。經過驗證的 Netron 用戶端會將事件提交至特定啟用執行個體，而控制器可以觀測其工作區中的即時堆疊生命週期事件。離線的控制器會錯過本機廣播。進入處理前的背壓（backpressure）會由控制器回報。磁碟來源則會在控制器的作業系統帳號權限下讀取檔案系統的可用位元組數。

每個事件都會標明其來源節點、類型與具名數值。使用 **Select fields** 可限制傳遞至輸出的資料。各分支可以獨立運作。控制器會一併提交已處理的事件、條件與傳遞 ID。重複提交相同的事件會傳回原始回執；在相同識別碼下更改內容則會引發衝突。

## 從單一控制器監控網狀架構 {#mesh}

選擇 **Enrolled node** 作為磁碟來源。從機群登錄檔中挑選節點，以及其背景服務回報的確切掛載點。此修訂版會繫結節點識別碼、管理端點與已核准的 SSH 主機金鑰。最新且經過驗證的讀數會將節點 ID、掛載點與可用位元組數帶入圖表中。啟用該流程的控制器擁有其閾值、通知與傳遞回執。

連線中斷的對等節點、遺失的掛載點或變更的主機金鑰都會顯示為來源錯誤。在有效樣本抵達前，先前的閾值狀態會維持不變。替換註冊資訊或變更其受信任身分時，必須重新進行審核。同一控制器上的多個流程在單次取樣期間會共用同一個對等節點快照。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

在已儲存的流程上開啟 **Recent events**，即可檢視 **Sampling interrupted** 與 **Sampling resumed**。第一次觀測失敗會開啟一個取樣中斷區間；重複失敗會使該中斷區間維持開啟。當控制器在跳過一個檢查間隔後重新啟動時，歷史紀錄也會標示錯過的期限。下一個有效的量測值將驅動後續決策。中斷區間內的歷史數值則為未知。

當網路分割發生時清理作業仍須持續執行，請將磁碟監控與其經檢驗的清理管線置於該磁碟區所屬的控制器上。若需集中監管，請選取已納管的對等節點作為來源，並將通知保留在操作人員的控制器上。機群部署與恢復各有其專屬目標的回執。每個 Studio 工作室與流程日誌都只有一個所屬控制器。[節點與機群架構](./architecture.md)

若要讓第二個控制器擁有手動通知流程，請傳送一份未啟用的草稿給它進行本機審核。目標端管理員可決定是否要啟用該流程。[將流程傳送至其他控制器](./studio.md#peer-flow-review)

## 擴充控制器 {#components}

每個元件都會宣告其版本、欄位與輸出埠。開發者可以在 `$OMNITRON_HOME/flow-components.json` 安裝受限的 JSON 元件套件，並在控制器啟動時載入。透過組合內建的欄位轉換與選用的最終決策，產生的元件會出現在圖形化編輯器與負責人的 MCP 目錄中，其指紋也會納入已審核的流程修訂版中。

例如，**Disk reserve** 元件可以選取 `freeBytes`，並套用由操作人員定義下限與恢復值的閾值。它在每個專案中都會公開相同的 **low** 與 **recovered** 連接埠。格式錯誤的元件套件會產生診斷訊息，而內建元件仍可正常使用。版本化的登錄檔也可透過 `@omnitron-dev/omnitron/flows` 提供給自訂主機使用。[與 Studio 團隊協作](./studio.md#team-room)
