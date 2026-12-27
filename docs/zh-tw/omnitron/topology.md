---
id: "zh-tw/omnitron/topology"
slug: "/zh-tw/docs/omnitron/topology"
title: "拓撲工作區"
description: "檢視實體配置與已組態的連線、審查目標變更，並將目標意圖與執行時期的執行分離。"
locale: "zh-tw"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# 拓撲工作區 {#topology-workspace}

使用 **Topology** 回答三個問題：宣告了什麼、它在何處執行，以及每條連線有哪些證據支持。使用 **Workspace** 為專案和堆疊設計與審查目標配置。

:::note{title="執行邊界"}
工作區會儲存目標意圖。**Accept target** 與 `omnitron topology apply` 不會變更可執行的專案組態、啟動或停止應用程式、遷移資料，或影響自動恢復（auto-resume）。一般堆疊部署會繼續使用專案已組態的堆疊。目標並非已核准的執行時期遷移。

自動節點替換、資源感知的叢集（fleet）排程以及資料庫容錯移轉已定義於[彈性控制平面設計](./resilient-control-plane.md)。儲存目標並不會啟用這些功能。
:::

## 讀取基礎設施地圖 {#read-the-infrastructure-map}

全域地圖結合了此常駐程式的實際程序/容器清冊，以及跨已註冊專案的遠端堆疊觀測結果。選擇專案或堆疊可縮小該檢視範圍。複本卡片具有實體節點身分：執行相同應用程式的兩個節點仍會維持為各自獨立的配置。

| 證據 | 意義 |
| --- | --- |
| 程序觀測（Process observation） | 所屬常駐程式回報了此程序及其狀態 |
| 容器觀測（Container observation） | 所屬執行時期回傳了此容器的狀態與健康狀況 |
| 已組態端點（Configured endpoint） | 應用程式啟動組態指定了此目的地 |
| 已宣告相依性（Declared dependency） | 應用程式宣告了啟動相依性 |
| 未知觀測（Unknown observation） | 無法讀取此來源；尚未證明其不存在或已失敗 |

從組態推導出的連線並不代表存在即時流量。迴環（loopback）端點只會連線至同一實體節點上的服務。模糊不清的端點不會被任意附加到第一個符合的資料庫。已停止的容器不會僅因為其最後一次健康檢查成功就被視為健康。

遠端觀測會保留每個節點的錯誤與觀測時間。無法連線的複本不會抹除健康的複本、不會變成空白清冊，也不會被算作已確認停止的應用程式。邏輯應用程式摘要可能會呈現降級狀態，同時節點檢視器會說明無法讀取哪個配置。

拖曳圖表僅會變更檢視版面配置。搜尋、圖表/清單檢視、連線檢視器以及[鍵盤導覽](./console.md#topology)皆可在不編輯部署意圖的情況下繼續使用。

## 應用程式服務隔離 {#application-service-isolation}

程序拓撲是單一應用程式啟動內部的本機 RPC 圖。每個宣告 `topology.expose` 或 `topology.access` 的應用程式都會取得自己原生的 Netron 內容（context）與私有 Unix 接聽器（listener），並由常駐程序擁有者持有。後端的管理命名空間則是分開的。

兩個專案、堆疊或執行個體可以公開相同的服務名稱與版本，而不會共用提供者。例如，`sample/dev/quotes` 與 `sample/test/quotes` 都可以公開 `CollectorWorker`；每個取用端會透過 `createToken('topology:CollectorWorker')` 解析自己應用程式的 worker。無需重新命名服務或進行額外的命名空間組態。

在單一應用程式內，每個服務名稱/版本只會有一個已宣告的提供者。第二個提供者會導致啟動錯誤；Omnitron 絕不會在無聲無息中取代另一個提供者。集區代理（pool proxy）會保留 PM 負載平衡，而單例代理（singleton proxy）會在重新啟動後解析目前的子程序，無需替換取用端的服務定義。

相同的有界探索檢查同時適用於集區與單一程序。應用程式會維持在 `starting` 狀態，直到其宣告的子程序皆已啟動且提供者發佈完成為止；僅有單一子程序就緒無法宣告尚未完成的應用程式已上線。缺少可呼叫服務、無效的中繼資料與 RPC 失敗，都會在啟動錯誤中保留應用程式與提供者名稱。CLI 檢查與 Console 應用程式詳細資料會讀取同一筆已記錄的失敗資訊。失敗的啟動會釋放該次啟動的資源；未完成的清理工作仍會維持受管且可重試的狀態，而不會被回報為成功停止。

停止或重建單一應用程式僅會關閉其接聽器與提供者。後端交接（handoff）會保留這些由擁有者持有的內容。既有的封裝應用程式 SDK 會繼續使用其啟動合約（bootstrap contract）與 `topology.access` API。較舊的擁有者必須升級才能取得此隔離能力；該能力會回報為 `applicationTopology@1`，且升級擁有者需要進行計畫性的應用程式重新啟動。

有意連線至另一個應用程式的公開服務時，請使用明確的 Netron 端點。單純的同層查找（sibling lookup）絕不會後備（fallback）至其他應用程式或管理 socket。Unix 目錄使用 `0700` 權限，而 socket 使用 `0600` 權限；這將路由命名空間加以區隔，同時由作業系統帳戶與容器在互不信任的工作負載之間提供隔離。

## 宣告涵蓋範圍 {#declaration-coverage}

開啟所選專案的 **Declarations**，以重新整理地圖所使用的啟動（bootstrap）中繼資料。此管理動作會在獨立程序中讀取每個唯一的啟動檔案，並將其 `requires` 與 `omnitronConfig` 宣告提交至常駐程式的 SQLite 儲存區。它不會呼叫應用程式生命週期勾點（lifecycle hook）或啟動堆疊。匯入可能會執行受信任的專案程式碼：重新整理是明確的管理員操作，而一般檢視者的讀取作業絕不會匯入啟動程式碼。

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

讀取時間窗限制為每個啟動檔案 30 秒、整個專案 90 秒。失敗或未讀取的宣告會保留其先前的快照，並顯示可見的涵蓋範圍警告；針對部分結果，CLI 會以非零結束碼結束。請在重建應用程式或變更其相依性後執行重新整理。HTTP 逾時並非取消操作：請在重試前重新載入地圖以檢視已提交的涵蓋範圍。

展開工具列下方的 **declarations available**，即可檢視每個應用程式的來源與擷取時間。JSON 圖表與 `topology show` 也會揭露相同的涵蓋範圍：

| 來源 | 意義 |
| --- | --- |
| `entry` | 無啟動檔案；相依性來自已組態的應用程式進入點（entry） |
| `launch` | 執行擁有者在載入此應用程式時所擷取的宣告 |
| `snapshot` | 來自明確重新整理或堆疊準備的持久化快照宣告 |
| `memory` | 僅存在於先前程序快取/檢查點中的相容性中繼資料 |
| `missing` | 無法取得啟動宣告；僅靠明確組態不足以達成完整涵蓋 |

新的擁有者會在後端交接期間攜帶啟動宣告（launch declaration）。持久化的快照也能在後端冷啟動（cold restart）後保留。圖表會回報已變更或遺失的已擷取啟動檔案，而不會執行該檔案。其雜湊值僅涵蓋所選的原始碼/已編譯啟動檔案，**而非整個匯入的相依性樹狀結構**。快照既不是持續的程式碼監看程式，也不是即時連線的證明。失敗資訊、來源與擷取時間都會保持可見，而不會將未知的相依性視為不存在。私有的宣告記錄會保留在常駐程式儲存區中；檢視者回應只會包含經過清理的端點識別碼、相依性證據與涵蓋範圍，絕不會包含環境變數值或認證資訊。

## 設計目標 {#design-a-target}

1. 選擇專案與堆疊，然後開啟 **Workspace**。
2. 在 **Placement** 中，選擇已啟用的專案應用程式並將其指派給已註冊的叢集節點。本機目標沒有遠端節點；遠端目標有一個遠端節點；群集（cluster）目標則有一個或多個遠端節點。
3. 檢視 **Connections**。服務執行時期源自與佈建（provisioning）相同的基礎設施正規化與繫結規則。未知的有狀態性（statefulness）仍為未驗證狀態；該圖表並未授予遷移資料庫的權限。
4. 點擊 **Save draft** 或按下 Ctrl/Command+S。儲存動作具備保護機制，可防止來自其他 Console 或 CLI 工作階段的並行編輯衝突。
5. 點擊 **Review plan**，檢視新增項目、移除項目、變更前後的節點中繼資料與阻擋問題。計畫會繫結至目前的組態與草稿修訂版本，並於十分鐘後過期。
6. **Accept target** 會儲存該確切的計畫 ID，但不會變更部署與重新啟動組態。可使用 **Export JSON** 匯出可攜式目標。

檢視者與操作員皆可檢視工作區。變更操作目前需要管理員角色。伺服器對 Console 與 CLI 強制執行相同的權限閘門。應用程式定義、環境變數值與 SSH 認證資訊不會包含在可攜式文件或檢視者堆疊組態中傳送。

發生並行編輯或專案組態變更時，請重新載入已儲存的目標或選擇 **Rebase edits**。Rebase 會載入最新的基準版本，同時在本機保留您的編輯內容；之後請再次儲存並審查。它不會在無聲無息中合併或套用衝突的計畫。關閉尚未儲存（dirty）的編輯器時，系統會在捨棄本機編輯前先行詢問。較窄的視窗會使用全高對話方塊，並將內容容納於其捲動區域內。

## CLI 功能對等 {#cli-parity}

| 指令 | 結果 |
| --- | --- |
| `omnitron topology refresh` | 明確的管理員宣告擷取，無需重新啟動工作負載 |
| `omnitron topology show` | 已組態目標、已核准目標與觀測缺口 |
| `omnitron topology export` | 可攜式 JSON 文件 |
| `omnitron topology draft` | 受修訂版本保護的草稿儲存 |
| `omnitron topology plan` | 驗證與具效期的審查計畫 |
| `omnitron topology apply` | 核准明確的目標計畫 ID；不進行執行時期執行 |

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

一般執行 `topology export` 會直接輸出可攜式文件。加上 `--json` 時，標準 CLI 信封（envelope）會將該文件置於 `data` 中；匯入前請先將其擷取出來。

JSON 工作區包含 `configured`、`desired`、`draft`、`plans`、`observed`、服務/相依性證據，以及已註冊節點選項。`configured` 是目前可執行的專案組態。`desired` 是已核准的目標，或在尚未核准任何目標時為已組態的配置。請在自動化流程中善用此區別。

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

名稱必須識別已啟用的應用程式。未知欄位、內嵌於文件中的認證資訊、重複的節點/應用程式、未指派的應用程式以及無效的相依性皆會遭到拒絕。啟動時的 `dependsOn` 仍維持為本機層級：它無法僅透過將目標配置到他處就變成跨主機的就緒狀態檢查。節點 `port` 指的是常駐程式的 RPC 連接埠，而非資料庫、Redis 或閘道連接埠。

## 持久性與限制 {#durability-and-limits}

草稿、已核准目標及對應的核准記錄皆使用本機常駐程式的 SQLite 儲存區。修訂版本比較與核准動作共用一個具備 FULL WAL 持久性的即時交易（immediate transaction）。這是本機持久性，並非多控制器共識，也不保證在機器與其磁碟遺失時資料不受影響。請將備份常駐程式狀態納入控制平面復原流程的一部分。

近期計畫視窗最多保留二十筆計畫。重複執行仍保留中的已核准計畫會回傳其先前的結果；已被逐出的計畫 ID 會遭到拒絕，絕不會重新執行。過時、已過期或無效的未核准計畫無法變更目標。PostgreSQL 稽核是一份額外可供搜尋的記錄；它並非判斷本機核准是否已提交的權威依據。

目前的執行器（executor）透過既有的堆疊組態支援每個節點的應用程式子集。明確的 `nodes[].apps` 清單優先於角色標籤；空清單表示不指派任何應用程式程序。省略該清單時，具有 `database` 或 `cache` 角色的群集節點會保留僅含基礎設施的預設行為；其他配置則保留包含所有應用程式的預設行為。規劃器、觀測器與執行器共用這些規則。基礎設施宣告仍會依據每個已宣告的節點進行佈建。這**並非**選擇性服務配置、既有資料庫的複寫，或其磁碟區的自動搬移。

變更節點的角色標籤並不會建立資料庫群集。在目標中替換主機並不授權接管寫入者身分（writer identity）。這些操作需要控制平面設計中的資源、執行、隔離（fencing）與資料復原合約。
