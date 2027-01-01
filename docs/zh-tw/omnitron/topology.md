---
id: "zh-tw/omnitron/topology"
slug: "/zh-tw/docs/omnitron/topology"
title: "拓撲工作區"
description: "檢視實體配置與已設定的連線、審查目標變更，並將目標意圖與執行時期執行保持分離。"
locale: "zh-tw"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# 拓撲工作區 {#topology-workspace}

使用 **Topology** 來回答三個問題：宣告了什麼、正在何處執行，以及每條連線有哪些依據佐證。使用 **Workspace** 為專案和堆疊設計並審查目標配置。

:::note{title="執行邊界"}
工作區儲存的是目標意圖。**Accept target** 與 `omnitron topology apply` 不會變更可執行的專案設定、啟動或停止應用程式、遷移資料，也不會影響自動恢復。一般的堆疊部署會繼續使用專案已設定的堆疊。目標並非已核准的執行時期遷移。

自動節點替換、資源感知的叢集排程與資料庫容錯移轉皆定義於[具韌性的控制平面設計](./resilient-control-plane.md)。僅儲存目標並不會啟用這些功能。
:::

## 閱讀基礎設施地圖 {#read-the-infrastructure-map}

全域地圖結合了此守護程序的實際處理程序／容器清單，以及跨已註冊專案的遠端堆疊觀測結果。選擇專案或堆疊可縮小該檢視範圍。複本卡片具有實體節點身分識別：兩個執行相同應用程式的節點仍會保持為各自獨立的配置。

| 依據 | 含義 |
| --- | --- |
| 處理程序觀測 | 擁有該處理程序的守護程序回應了此處理程序及其狀態 |
| 容器觀測 | 擁有該容器的執行時期回傳了此容器的狀態與健康狀態 |
| 已設定端點 | 應用程式啟動設定指定了此目的地 |
| 已宣告相依性 | 應用程式宣告了啟動相依性 |
| 未知觀測 | 無法讀取此來源；尚未證實不存在或失敗 |

從設定推導出的連線並不代表存在即時流量。迴路端點只會連線至同一實體節點上的服務。模糊不清的端點不會被任意附加到第一個符合的資料庫。已停止的容器不會僅因為其最後一次健康檢查成功就被視為健康。

遠端觀測會保留每個節點的錯誤與觀測時間。無法連線的複本不會抹除健康的複本、變成空白清單，或被算作已確認停止的應用程式。邏輯應用程式摘要可能處於降級狀態，同時節點檢查器會說明哪個配置無法讀取。

拖曳圖表只會變更檢視版面配置。搜尋、圖表／清單檢視、連線檢查器與[鍵盤導覽](./console.md#topology)皆可在不編輯部署意圖的情況下繼續使用。

## 應用程式服務隔離 {#application-service-isolation}

處理程序拓撲是單一應用程式啟動內部的本機 RPC 圖表。每個宣告 `topology.expose` 或 `topology.access` 的應用程式都會獲得自己的原生 Netron 上下文與私有 Unix 接聽器，由常駐處理程序擁有者持有。後端的管理命名空間則是分開的。

兩個專案、堆疊或執行個體可以公開相同的服務名稱與版本，而不會共用提供者。例如，`sample/dev/quotes` 與 `sample/test/quotes` 都可以公開 `CollectorWorker`；每個取用者會透過 `createToken('topology:CollectorWorker')` 解析各自應用程式的工作者。不需要重新命名服務或進行額外的命名空間設定。

在單一應用程式內，每個服務名稱／版本只有一個已宣告的提供者。第二個提供者會造成啟動錯誤；Omnitron 絕不會靜默替換另一個提供者。集區代理會保留 PM 負載平衡，而單例代理在重新啟動後會解析目前的子處理程序，無需替換取用者的服務定義。

相同的有限探索檢查適用於集區與單一處理程序。應用程式會維持在 `starting` 狀態，直到其宣告的子處理程序皆已啟動且提供者發佈完成；單憑一個就緒的子處理程序無法宣告尚未完成的應用程式上線。缺少可呼叫的服務、無效的中繼資料與 RPC 失敗，都會在啟動錯誤中保留應用程式與提供者名稱。CLI 檢查與 Console 應用程式詳細資料會讀取同一筆記錄的失敗。啟動失敗會釋放該次啟動的資源；未完成的清理工作仍保持受管且可重試，而不會被回報為成功停止。

停止或重建單一應用程式只會關閉其接聽器與提供者。後端交接會保留這些由擁有者持有的上下文。既有的密封應用程式 SDK 會繼續使用其啟動合約與 `topology.access` API。較舊的擁有者必須升級才能獲得此隔離能力；此能力會回報為 `applicationTopology@1`，且升級擁有者需要進行計畫性的應用程式重新啟動。

主動連線至另一個應用程式的公開服務時，需使用明確的 Netron 端點。單純的同級查閱絕不會退回到另一個應用程式或管理通訊端。Unix 目錄使用 `0700` 權限，通訊端使用 `0600` 權限；這能區隔路由命名空間，而作業系統帳號與容器則為彼此不信任的工作負載提供隔離。

## 宣告涵蓋率 {#declaration-coverage}

為所選專案開啟 **Declarations** 以重新整理地圖所使用的啟動中繼資料。此管理動作會在獨立處理程序中讀取每個不重複的啟動檔案，並將其 `requires` 與 `omnitronConfig` 宣告提交至守護程序的 SQLite 儲存區。它不會呼叫應用程式生命週期掛鉤，也不會啟動堆疊。匯入動作可能會執行受信任的專案程式碼：重新整理是一項明確的管理員操作，而一般檢視者的讀取絕不會匯入啟動程式碼。

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

讀取時限為每個啟動檔案 30 秒，整個專案最多 90 秒。失敗或未讀取的宣告會保留其先前的快照與可見的涵蓋率警告；若為部分結果，CLI 會以非零結束碼結束。請在重建應用程式或變更其相依性後重新整理。HTTP 逾時並非取消操作：請先重新載入地圖以檢視已提交的涵蓋率，再行重試。

展開工具列下方的 **declarations available**，即可檢視每個應用程式的來源與擷取時間。JSON 圖表與 `topology show` 會公開相同的涵蓋率資訊：

| 來源 | 含義 |
| --- | --- |
| `entry` | 沒有啟動檔案；相依性來自已設定的應用程式進入點 |
| `launch` | 執行擁有者在載入此應用程式時所擷取的宣告 |
| `snapshot` | 來自明確重新整理或堆疊準備的持久化宣告 |
| `memory` | 僅在先前處理程序快取／檢查點中可用的相容性中繼資料 |
| `missing` | 啟動宣告無法取得；僅靠明確設定不足以達到完整涵蓋率 |

新的擁有者會在後端交接時攜帶啟動宣告。持久化的快照在冷重啟後端時也會保留下來。圖表會回報已變更或遺失的已擷取啟動檔案，而不會執行它。其雜湊值涵蓋所選的原始碼／編譯後啟動檔案，**而非整個匯入的相依性樹狀結構**。快照既不是持續的程式碼監看器，也不是即時連線的證明。失敗狀態、來源與擷取時間皆會保持可見，不會將未知的相依性轉變為不存在的相依性。私有宣告記錄會留在守護程序儲存區中；檢視者回應只會包含經過淨化的端點識別資訊、相依性依據與涵蓋率，絕不包含環境變數值或憑證。

## 設計目標 {#design-a-target}

1. 選擇專案與堆疊，然後開啟 **Workspace**。
2. 在 **Placement** 中，選擇已啟用的專案應用程式並將其指派給已註冊的叢集節點（`availableNodes[].draining` 標記處於 Fleet 配置保留中的節點）。當堆疊宣告 `capacity` 時，**Replica capacity** 面板會將已設定、就緒與計畫中的複本數量與流量預算進行比較，並為符合資格的節點提供 **Add replicas to draft**。本機目標沒有遠端節點；遠端目標有一個；叢集目標則有一個或多個。
3. 檢視 **Connections**。服務執行時期來自與佈建相同的基礎設施正規化與繫結規則。未知的有狀態性仍會維持未驗證狀態；圖表並不代表授權遷移資料庫。
4. 點選 **Save draft** 或按下 Ctrl/Command+S。儲存動作受到保護，可防止來自另一個 Console 或 CLI 工作階段的並行編輯衝突。
5. 點選 **Review plan** 以檢視新增項目、移除項目、變更前後的節點中繼資料與阻礙問題。計畫會繫結至目前的設定與草稿修訂版本，並在十分鐘後過期。
6. **Accept target** 會儲存該確切的計畫 ID，同時保持部署與重新啟動設定不變。使用 **Export JSON** 匯出可攜式目標。

檢視者與操作員皆可檢視工作區。變更操作目前需要管理員角色。伺服器對 Console 與 CLI 皆套用相同的權限閘道。應用程式定義、環境變數值與 SSH 憑證不會包含在可攜式文件或檢視者堆疊設定中傳輸。

當發生並行編輯或專案設定已變更時，請重新載入已儲存的目標或選擇 **Rebase edits**。Rebase 會載入最新的基準版本，同時在本機保留您的編輯內容；之後再重新儲存與審查。它不會靜默合併或套用衝突的計畫。關閉未儲存變更的編輯器前會先詢問，再捨棄本機編輯。窄螢幕視窗會使用全高對話框，並將內容容納於其捲動區域內。

## CLI 對等性 {#cli-parity}

| 指令 | 結果 |
| --- | --- |
| `omnitron topology refresh` | 不重啟工作負載的情況下執行明確的管理員宣告擷取（搭配確切堆疊傳入 `--release <id>` 以檢視已準備好的本機發行版本） |
| `omnitron topology capacity` | 將已宣告的堆疊 `capacity` 原則與已設定／就緒／計畫中的複本進行比較（傳入 `--draft` 以暫存符合資格的新增項目） |
| `omnitron topology show` | 已設定目標、已接受目標與觀測落差 |
| `omnitron topology export` | 可攜式 JSON 文件 |
| `omnitron topology draft` | 受修訂版本保護的草稿儲存 |
| `omnitron topology plan` | 驗證與具時效性的審查計畫 |
| `omnitron topology apply` | 接受明確的目標計畫 ID；不進行執行時期執行 |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

一般的 `topology export` 會直接寫出可攜式文件。加上 `--json` 時，標準 CLI 封裝格式會在 `data` 中包含該文件；匯入前請先擷取它。

JSON 工作區包含 `configured`、`desired`、`draft`、`plans`、`observed`、選用的 `capacity`（`CapacityReport`）、服務／相依性依據，以及已註冊節點選項（`availableNodes[]`，包含 `draining`）。`configured` 是目前可執行的專案設定。`desired` 則是已接受的目標；若尚未接受任何目標，則為已設定的配置。請在自動化流程中善用此區別。

可攜式 v1 文件刻意保持精簡：

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

名稱必須識別已啟用的應用程式。未知欄位、內嵌於文件中的憑證、重複的節點／應用程式、未指派的應用程式以及無效的相依性都會遭到拒絕。啟動時的 `dependsOn` 仍維持本機範圍：它無法僅因將目標配置到其他主機就成為跨主機就緒檢查。節點 `port` 是守護程序的 RPC 連接埠，而非資料庫、Redis 或閘道連接埠。

## 持久性與限制 {#durability-and-limits}

草稿、已接受的目標以及對應的接受紀錄皆使用本機守護程式的 SQLite 儲存區。修訂版比較與接受作業共用一個具備 FULL WAL 持久性的即時交易（immediate transaction）。這是本機持久性，並非多控制器共識，也不保證能在失去機器及其磁碟時免於資料遺失。請將守護程式狀態的備份納入控制平面復原流程的一部分。

近期計畫視窗包含二十個計畫。重複執行已保留且已接受的計畫會傳回先前的結果；已被逐出的計畫 ID 會遭到拒絕，絕不會重新執行。過時、過期或無效的未接受計畫無法變更目標。PostgreSQL 稽核屬於額外提供搜尋功能的紀錄，而非判斷本機接受作業是否已提交的權威依據。

目前的執行器透過現有的堆疊組態支援每個節點的應用程式子集。明確的 `nodes[].apps` 清單優先於角色標籤；空清單則不會指派任何應用程式行程。若省略此設定，角色為 `database` 或 `cache` 的叢集節點會維持僅限基礎架構的預設行為；其他配置則維持所有應用程式的預設行為。規劃器、觀察器與執行器共用這些規則。基礎架構宣告仍會依每個宣告的節點進行佈建。這**並非**選擇性服務配置、現有資料庫的複寫，或其磁碟區的自動遷移。

變更節點的角色標籤並不會建立資料庫叢集。取代目標中的主機亦不會授權接管寫入者身分。這些操作需要控制平面設計中的資源、執行、隔離（fencing）以及資料復原合約。
