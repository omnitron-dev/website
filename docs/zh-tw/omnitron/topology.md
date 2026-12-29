---
id: "zh-tw/omnitron/topology"
slug: "/zh-tw/docs/omnitron/topology"
title: "拓樸工作區"
description: "檢查實體配置與已組態的連線、審查目標變更，並將目標意圖與執行時期的執行狀態分離。"
locale: "zh-tw"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# 拓樸工作區 {#topology-workspace}

使用**拓樸**來回答三個問題：宣告了什麼、正在何處執行，以及每條連線有何依據支持。使用**工作區**來設計並審查專案與堆疊的目標配置。

:::note{title="執行邊界"}
工作區儲存的是目標意圖。**接受目標**與 `omnitron topology apply` 不會變更可執行的專案組態、啟動或停止應用程式、遷移資料，也不會影響自動恢復。一般堆疊部署仍會繼續使用專案已組態的堆疊。目標並非已核准的執行時期遷移。

自動節點替換、資源感知的叢集調度與資料庫容錯移轉已規範於[彈性控制平面設計](./resilient-control-plane.md)中。這些功能不會因為儲存目標而啟用。
:::

## 解讀基礎架構地圖 {#read-the-infrastructure-map}

全域地圖結合了此守護程式（daemon）實際的程序／容器清單，以及跨已註冊專案的遠端堆疊觀測結果。選取特定專案或堆疊可縮小檢視範圍。複本卡片具有實體節點身分：執行相同應用程式的兩個節點仍會保持為各自獨立的配置。

| 依據 | 意義 |
| --- | --- |
| 程序觀測 | 所屬守護程式回傳了此程序及其狀態 |
| 容器觀測 | 所屬執行時期回傳了此容器的狀態與健康狀況 |
| 已組態端點 | 應用程式啟動組態指定了此目的地 |
| 已宣告相依性 | 應用程式宣告了啟動相依性 |
| 未知觀測 | 無法讀取此來源；尚未證實其不存在或已失敗 |

從組態推導出的連線並不代表存在即時流量。迴環（loopback）端點僅會連線至同一實體節點上的服務。模糊不清的端點不會被任意附加到第一個符合的資料庫。已停止的容器也不會僅因最後一次健康檢查成功就被視為健康。

遠端觀測會保留個別節點的錯誤與觀測時間。無法連線的複本不會抹除健康的複本、不會變成空白清單，也不會被計為已確認停止的應用程式。當邏輯應用程式摘要顯示降級時，節點檢查器會說明無法讀取哪一個配置。

拖曳圖表只會變更檢視版面配置。搜尋、圖表／清單檢視、連線檢查器以及[鍵盤導覽](./console.md#topology)皆可在不編輯部署意圖的情況下繼續使用。

## 應用程式服務隔離 {#application-service-isolation}

程序拓樸是單一應用程式啟動內部的本機 RPC 圖譜。每個宣告 `topology.expose` 或 `topology.access` 的應用程式都會取得專屬的原生 Netron 上下文與私有 Unix 接聽程式（listener），並由常駐程序擁有者持有。後端的管理命名空間則與之分離。

兩個專案、堆疊或執行個體可以公開相同的服務名稱與版本，而無需共用提供者。例如，`sample/dev/quotes` 與 `sample/test/quotes` 皆可公開 `CollectorWorker`；每個取用端會透過 `createToken('topology:CollectorWorker')` 解析各自應用程式的 worker，不需要重新命名服務或設定額外的命名空間。

在單一應用程式內，每個服務名稱／版本只能有一個已宣告的提供者。若出現第二個提供者將會導致啟動錯誤；Omnitron 永遠不會在背後默默替換另一個提供者。集區 Proxy 會保留程序管理負載平衡，而單例 Proxy 在重新啟動後會解析目前的子程序，不會替換取用端的服務定義。

集區與單一程序適用相同的有界探索檢查。在已宣告的子程序皆已啟動且提供者發佈完成之前，應用程式會維持在 `starting` 狀態；單一就緒的子程序無法宣告尚未完成的應用程式上線。遺漏可呼叫服務、無效的中繼資料以及 RPC 失敗，皆會在啟動錯誤中保留應用程式與提供者名稱。CLI 檢查與 Console 應用程式詳細資訊會讀取同一筆已記錄的失敗資料。啟動失敗會釋放該次啟動的資源；未完成的清理作業仍保留所有權並可重試，而不會回報為成功停止。

停止或重建單一應用程式只會關閉其接聽程式與提供者。後端交接會保留這些由擁有者持有的上下文。現有已封裝的應用程式 SDK 會繼續使用其啟動契約與 `topology.access` API。較舊的擁有者必須升級才能獲得此隔離能力；此能力會回報為 `applicationTopology@1`，且升級擁有者需要進行規劃性的應用程式重新啟動。

若要明確連線至另一個應用程式的公開服務，請使用明確的 Netron 端點。單純的同層查找絕對不會回退至其他應用程式或管理 socket。Unix 目錄權限為 `0700`，socket 權限為 `0600`；這能區隔路由命名空間，而作業系統帳號與容器則可為彼此互不信任的工作負載提供隔離。

## 宣告涵蓋率 {#declaration-coverage}

為所選專案開啟**宣告**以重新整理地圖使用的啟動中繼資料。此管理操作會在獨立程序中讀取每個唯一的啟動檔案，並將其 `requires` 與 `omnitronConfig` 宣告寫入守護程式的 SQLite 儲存區。它不會呼叫應用程式生命週期勾點，也不會啟動堆疊。匯入操作可能會執行受信任的專案程式碼：重新整理屬於明確的管理員操作，而一般檢視者讀取絕不會匯入啟動程式碼。

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

讀取時限為每個啟動檔案 30 秒，整個專案合計 90 秒。失敗或未讀取的宣告會保留先前的快照並顯示可見的涵蓋率警告；若為部分結果，CLI 將以非零結束代碼退出。在重建應用程式或變更其相依性後請重新整理。HTTP 逾時並不代表取消操作：重試前請先重新載入地圖，以檢查已提交的涵蓋率。

展開工具列下方的**可用宣告**，即可檢查每個應用程式的來源與擷取時間。JSON 圖表與 `topology show` 會公開相同的涵蓋率資訊：

| 來源 | 意義 |
| --- | --- |
| `entry` | 無啟動檔案；相依性來自已組態的應用程式進入點 |
| `launch` | 執行擁有者在載入此應用程式時所擷取的宣告 |
| `snapshot` | 來自明確重新整理或堆疊準備的持久化宣告 |
| `memory` | 僅存於先前程序快取／檢查點中的相容性中繼資料 |
| `missing` | 啟動宣告無法取得；僅靠明確組態不足以達到完整涵蓋率 |

新的擁有者會在後端交接時攜帶啟動宣告。持久化的快照在後端冷重啟後亦會保留。圖表會回報已變更或遺失的已擷取啟動檔案，而不會執行該檔案。其雜湊值涵蓋所選的原始碼／編譯後啟動檔案，**而非整個匯入的相依性樹狀結構**。快照並非持續的程式碼監看器，也不是即時連線的證明。失敗狀態、來源與擷取時間都會保持可見，而不會將未知的相依性視為不存在。私有的宣告記錄會留在守護程式儲存區中；檢視者回應僅包含經過淨化的端點身分、相依性依據與涵蓋率，絕不包含環境變數值或憑證。

## 設計目標 {#design-a-target}

1. 選取專案與堆疊，然後開啟**工作區**。
2. 在**配置**中，選擇已啟用的專案應用程式並將其指派給已註冊的叢集節點。本機目標沒有遠端節點；遠端目標有一個遠端節點；叢集目標則有一個或多個遠端節點。
3. 檢查**連線**。服務執行時期遵循與佈建相同的基礎架構正規化及繫結規則。未知的有狀態性仍屬於未驗證狀態；圖表本身並不授予重新配置資料庫的權限。
4. 按一下**儲存草稿**或按下 Ctrl/Command+S。儲存動作具備保護機制，可防止來自另一個 Console 或 CLI 工作階段的並行編輯衝突。
5. 按一下**審查計畫**，以檢查新增項目、移除項目、變更前後的節點中繼資料與阻擋問題。計畫會繫結至目前的組態與草稿修訂版本，並於十分鐘後過期。
6. **接受目標**會儲存該確切的計畫 ID，且不會變更部署與重新啟動組態。透過**匯出 JSON** 可匯出可攜式目標文件。

檢視者與操作員皆可檢查工作區。目前變更操作需要管理員角色權限，伺服器對 Console 與 CLI 會強制執行相同的權限閘道。應用程式定義、環境變數值與 SSH 憑證不會包含在可攜式文件或檢視者的堆疊組態中。

發生並行編輯或專案組態變更時，請重新載入已儲存的目標或選擇**重定編輯基準**。重定基準會在保留您本機編輯內容的同時載入最新基準版本；之後請再次儲存並審查。系統不會在背後默默合併或套用衝突的計畫。關閉尚未儲存的編輯器前，系統會先詢問是否捨棄本機編輯。較窄的視窗會使用全高對話框，並將內容容納於其捲動區域內。

## CLI 對等操作 {#cli-parity}

| 命令 | 結果 |
| --- | --- |
| `omnitron topology refresh` | 不重啟工作負載的情況下進行明確的管理員宣告擷取（搭配精確堆疊傳入 `--release <id>` 可檢查已準備好的本機發行版本） |
| `omnitron topology show` | 已組態目標、已接受目標與觀測缺口 |
| `omnitron topology export` | 可攜式 JSON 文件 |
| `omnitron topology draft` | 受修訂版本保護的草稿儲存 |
| `omnitron topology plan` | 驗證並產生具時效性的審查計畫 |
| `omnitron topology apply` | 接受明確的目標計畫 ID；不進行執行時期的執行動作 |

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

一般的 `topology export` 會直接寫出可攜式文件。加上 `--json` 時，標準 CLI 封裝格式會將該文件置於 `data` 欄位中；匯入前請先擷取該內容。

JSON 工作區包含 `configured`、`desired`、`draft`、`plans`、`observed`、服務／相依性依據以及已註冊節點選項。`configured` 為目前可執行的專案組態。`desired` 為已接受的目標，若尚未接受任何目標，則為已組態的配置。請在自動化流程中善用這項區別。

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

名稱必須對應至已啟用的應用程式。未知欄位、內嵌於文件中的憑證、重複的節點／應用程式、未指派的應用程式以及無效的相依性皆會遭到拒絕。啟動 `dependsOn` 仍維持為本機層級：不能僅因將目標配置至他處就變成跨主機的就緒狀態檢查。節點 `port` 指的是守護程式 RPC 連接埠，而非資料庫、Redis 或閘道連接埠。

## 持久性與限制 {#durability-and-limits}

草稿、已接受目標與對應的接受記錄皆使用本機守護程式的 SQLite 儲存區。修訂版本比對與接受動作共用具有 FULL WAL 持久性的即時交易。這屬於本機持久性，並非多控制器共識，也無法保證在遺失整台機器及其磁碟時資料不遺失。請將備份守護程式狀態納入控制平面復原流程的一環。

近期計畫視窗最多保留二十筆計畫。重複執行仍保留中的已接受計畫會傳回先前的結果；已被逐出的計畫 ID 則會遭到拒絕，絕對不會重新執行。過時、已過期或無效的未接受計畫無法變更目標。PostgreSQL 稽核記錄僅作為額外的可搜尋紀錄；它並非判斷本機接受動作是否已提交的權威依據。

目前的執行器透過現有的堆疊組態支援個別節點的應用程式子集。明確指定的 `nodes[].apps` 清單優先於角色標籤；空清單表示不指派任何應用程式程序。若省略此欄位，角色為 `database` 或 `cache` 的叢集節點會保留「僅限基礎架構」的預設值；其他配置則保留「所有應用程式」的預設值。規劃器、觀測器與執行器共用這些規則。基礎架構宣告仍會依據每個已宣告的節點進行佈建。這**並非**選擇性服務配置、現有資料庫的複寫，或其磁碟區的自動搬移。

變更節點的角色標籤並不會建立資料庫叢集。在目標中替換主機也不代表授權接管寫入者身分。這些操作需要依循控制平面設計中的資源、執行、隔離防護（fencing）與資料復原契約。
