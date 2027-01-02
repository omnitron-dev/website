---
id: "zh-tw/omnitron/projects"
slug: "/zh-tw/docs/omnitron/projects"
title: "專案與堆疊"
description: "建立或註冊 Xec 與 Kysera 專案、執行一次性指令，並在指定環境中監管應用程式。"
locale: "zh-tw"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# 專案與堆疊 {#projects-and-stacks}

只需註冊儲存庫一次。專案擁有其應用程式與內部程式庫；堆疊則為單一指定環境選擇應用程式、基礎設施與配置。`local`、`test`、`stage` 與 `prod` 是一般的堆疊名稱，而非獨立的專案。堆疊可以執行於單一機器上，也可以跨越多個節點，混合使用處理程序、容器與明確設定的外部服務。

| 邊界 | 擁有權責 | 不代表 |
| --- | --- | --- |
| 專案 | 儲存庫、應用程式定義、內部程式庫、堆疊設定 | 單一伺服器或單一環境 |
| 堆疊 | 應用程式選擇、服務覆寫、節點、部署原則 | 新的專案或程式碼複本 |
| 配置 | 實體節點上的特定應用程式或服務 | 整個堆疊的擁有權 |
| 服務連線 | 取用端明確的目的地與憑證 | 部署或停止提供端的權限 |

請將共用的內部程式碼保留在工作區套件中。從 [Omnitron 套件登錄庫](../getting-started/package-registry.md) 取得獨立版本化的程式庫並鎖定其版本。開發簽出（checkout）屬於明確的本機覆寫，而非對另一個儲存庫檔案系統的正式環境相依性。

## 依工作負載選擇專案 {#choose-a-project}

Omnitron 0.4.15 在 **專案 → 建立專案** 中為自動化、儲存與監管提供獨立的選項。請在下方選擇一項任務以檢視對應的 CLI 指令。每個範例都請在各自獨立的空目錄中執行。

:::tabs{label="選擇獨立專案"}
:::tab{label="Xec" value="xec"}
使用 Xec 進行隨需儲存庫檢查。此範本只有一個執行時期相依套件 `@xec-sh/core`。

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

該指令會使用 Node 檢查產生的程式、印出檔案名稱並結束。請在 `starter-task.js` 中擴充您要執行的檢查工作。
:::
:::tab{label="Kysera" value="kysera"}
當腳本需要儲存與擷取資料時，請使用 Kysera。SQLite 可讓您在自己的機器上試用完整流程。

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

該指令會在 `starter.sqlite` 中建立 `starter_events`、透過 Kysera 執行器插入一筆事件，並依其 ID 讀回該事件。若要使用現有的 PostgreSQL 或 MySQL 資料庫，請在建立時選擇 `--database postgresql` 或 `--database mysql`，並在執行指令時提供 `PROJECT_OBSERVATIONS_DATABASE_URL`。請使用允許此範例建立資料表並寫入資料列的資料庫。
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
將兩者結合，用於必須留下持久結果的工作，例如記錄本機檢查的結果。

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec 會檢查程式並呼叫資料指令。輸出會包含已儲存的事件 ID。每次重新呼叫都會寫入一筆資料列。資訊清單包含 Xec、Kysera 執行器、Kysely 以及 SQLite 驅動程式。當工作負載需要時，再加入您的報表查詢與排程。
:::
:::

每個範例都會執行至完成且不宣告任何堆疊。如果處理程序需要維持在線，請選擇 `--service node` 來使用一般背景工作（worker），或選擇 `--service titan` 來使用 Titan 的應用程式生命週期。Omnitron 接著會宣告一個 `dev` 堆疊並觀察該背景工作的就緒狀態。您可以將任一服務類型與相同的自動化及儲存選項搭配使用。

若要透過控制器操作該任務，請在專案目錄中使用 `npm run --silent pipeline` 產生其定義。產生的 README 會引導您完成檢查、儲存、檢閱並啟動該確切定義的流程。其執行記錄與輸出會顯示在系統工作區的 **管線** 下方。檢閱步驟會固定圖表與工作目錄；執行時則會使用啟動當時存在於該處的程式碼與相依套件。

[Studio 訪談](./studio.md#try-agent-studio) 提供了一種引導式的方式，讓您在建立檔案前先選擇相同的功能並檢視其效果。

## 匯入現有的 Xec 或 Kysera 專案 {#bring-an-existing-project}

從您要管理的儲存庫或工作區成員中，檢查偵測到的套件宣告、產生設定檔，然後註冊該目錄。

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

預覽操作會讀取套件資訊清單以及宣告的 npm、Yarn 或 pnpm 工作區成員。寫入操作僅會新增帶有空白 `apps` 與 `stacks` 的 `omnitron.config.ts`。您現有的腳本、相依套件、鎖定檔案與資料庫都會維持原有的生命週期。如果儲存庫已經有設定檔，請檢閱後直接進行註冊。

## 從單一設定開始 {#start-with-one-configuration}

在根目錄的 `omnitron.config.ts` 中定義一次應用程式，並在其 `stacks` 對應中描述各個環境。註冊根目錄，然後在各處使用相同的專案識別：

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

請參閱[設定](./configuration.md)、[基礎設施覆寫](./infrastructure.md#stack-level-overrides)與[發佈准入](./releases.md)。提升（promote）發佈版本並不會建立另一個專案。

## 在大型儲存庫中組合設定 {#compose-configurations-in-a-large-repository}

同一個儲存庫內獨立維護的設定目錄，可以為其擁有者貢獻堆疊。它仍屬於設定來源，而非專案選單中的另一個工作區。每個來源堆疊都會在所屬專案中取得一個明確且唯一的名稱：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console 透過 **專案 → 匯入堆疊** 提供相同的操作。該目錄必須解析在已註冊的儲存庫範圍內；符號連結無法跳脫該邊界。請對應所有已設定與使用者建立的來源堆疊；名稱衝突會遭到拒絕。由於設定屬於可執行的專案程式碼，因此匯入設定是一項管理員操作。

若嘗試對已由已註冊專案擁有的目錄執行新的 `project add`，將會遭到拒絕並引導您改為匯入其堆疊。專案設定會顯示設定來源；導覽結構仍維持為 **專案 → 堆疊**。

## 在不中斷應用程式的情況下整合舊有註冊 {#consolidate-an-older-registration-without-interrupting-applications}

如果儲存庫的子目錄先前已註冊為 `sample-research`，請明確附加其現有的執行時期識別：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

這會以不可分割的方式移除獨立的目錄專案，並將其設定指派給 `sample`。此操作不會停止、重新啟動或重新命名處理程序。自動啟動設定、密鑰、檢查點、日誌／指標識別以及現有的實驗註冊都會保留原有的命名空間。CLI 堆疊操作會將公開名稱解析為這些命名空間。`omnitron logs sample/research/api` 會解析出與其舊名稱相同的應用程式。底層的處理程序診斷資訊仍可能會顯示保留的執行時期名稱。

全專案的日誌與指標會包含所擁有的設定來源；選擇單一堆疊則會將範圍縮小至該來源。Console 會在所屬專案中還原先前註冊的已儲存選項。基礎設施地圖也採用相同的擁有權。

該 RPC 需要 `expectedRevision`；CLI 與 Console 會提供它們所讀取的目錄修訂版。若發生並行變更，操作將會遭到拒絕而不會覆寫它。設定擁有權與移除舊專案資料列的操作會在 SQLite 中以 FULL 同步持久性一併提交。復原與資料庫備份列舉都會包含每一個來源。

若要僅復原擁有權變更，而不還原較新的歷史記錄：

```bash
omnitron project configuration detach sample research
```

這會還原先前的獨立註冊並保留其執行時期狀態。請勿透過覆蓋舊的完整常駐程式資料庫來復原匯入，以免覆蓋掉較新的遙測資料。擁有已匯入設定的擁有者在卸離這些設定之前無法被移除。

## 跨專案邊界重複使用服務 {#reuse-a-service-across-project-boundaries}

取用端專案不會匯入提供端的設定或共用其生命週期。請使用堆疊的 `serviceOverrides.external` 宣告外部目的地，並透過專案的密鑰機制繫結取用端憑證。提供端仍須對其部署、資料與可用性負責。停止取用端絕不能停止該提供端或移除其資料。請為每個取用端堆疊使用獨立且最小權限的憑證，並明確指定 API／通訊協定版本與相容性原則。

目前這些連線皆為明確的端點。外部覆寫會停用該服務的本機佈建；拓撲回報的是設定證據，而非即時流量或健康狀態的證明。跨專案合約探索、自動選擇提供端以及感知取用端的推展（rollout）屬於未來的控制平面功能，並非端點或共用顯示名稱所隱含的權限。

關於預期配置、觀察狀態與准入執行之間的區別，請參閱[拓撲工作區](./topology.md)與[彈性控制平面合約](./resilient-control-plane.md)。


## 驗證獨立堆疊啟動 {#verify-a-standalone-stack-start}

若要在開發者簽出內容變更時，讓本機堆疊維持在已檢閱的程式碼上，請[準備並選擇本機發佈版本](./releases.md#pin-a-local-stack)。請為每個堆疊記錄該選擇。其工作目錄與持久性資料仍會附加至已註冊的專案。簽出路徑並不能證明開發模式：請檢查執行中應用程式的發佈識別。關於目前的堆疊層級選擇邊界與 HMR 行為，請參閱[開發模式與已選擇的發佈版本](./releases.md#development-mode-and-a-selected-release)。

在啟動本機堆疊之前，請開啟 **堆疊 → 診斷** 或執行 `omnitron stack diagnose sample local`。這項唯讀檢查會顯示各服務的管理負責者，以及在應用程式停止時可驗證的前置條件。

當您打算啟動該堆疊時，請執行 `omnitron --json stack start sample local`。請檢查結束代碼、`data.outcome`，以及 `data.online` 與 `data.total` 計數。部分啟動會傳回結束代碼 1。若連線中斷，請先讀取目前狀態，再送出另一次啟動請求。

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

請在 Console 中開啟該堆疊的 **應用程式** 區段，或在 CLI 狀態中讀取 **Apps** 資料列。**處理程序** 與 **健康狀態** 是各自獨立的欄位：已上線的處理程序仍可能有失敗的網域檢查。堆疊健康狀態摘要會標示警告、失敗與遺漏的觀察結果；詳細資訊則會保留應用程式與節點資訊。**啟動前置條件** 會在不啟動任何項目的情況下檢查設定與佈建。請參閱[處理程序與健康狀態讀數](./diagnostics.md#process-health-and-start-prerequisites)。

獨立部署使用一般的啟動工作流程。在已註冊的高可用性（HA）叢集上，操作員若要復原先前已停止的安裝，可以[恢復其已驗證的發佈版本](#resume-installed-applications)。

## 經確認的堆疊停止 {#confirmed-stack-stops}

在 Console 中，於堆疊卡片或其詳細資訊頁面上選擇 **Review stop…**（檢視停止…）。檢視者也可透過
`omnitron --json stack stop <project> <stack> --dry-run` 取得相同的唯讀清冊。每一列都會識別節點、執行時期註冊資訊、
應用程式與容器。無法使用的擁有者或缺少來源繫結的項目會顯示其原因並阻止確認。開啟或關閉檢視畫面
不會變更自動恢復設定，也不會建立停止作業。

請選擇要停止**應用程式與基礎架構**（預設值），或**僅停止應用程式**並保留堆疊的容器。
若選擇後者，請在檢視與執行時皆加上 `--keep-infrastructure`：

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

操作人員可以在 Console 中確認已檢視的清冊。若用於自動化流程，請將回傳的
`data.digest` 透過 `--review <digest>` 傳遞給同一個指令。
正在準備冷執行時期轉換的本機管理員，也可以傳入
`--for-runtime <artifact>`（保留冷基礎架構並暫留備份）
與 `--backup-window-minutes <1-60>`（預設為 `15`）。
該摘要（digest）同時繫結了所選模式以及應用程式／資源清冊。
若變更模式、處理程序世代、配置或資源清單，則需要重新進行檢視。
非零的結束狀態碼與 null 摘要表示無法驗證完整影響範圍。
在發生不確定的網路中斷後，請使用 `omnitron stack status <project> <stack>`
檢查一般、本機或 `--keep-infrastructure` 的停止狀態（查看 `stopOperation`）。
針對遠端**完整**停止（未使用 `--keep-infrastructure`），請使用
`omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>` 確認狀態；
針對已註冊接收端上所選取的不可變發行版本，請使用
`omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` 確認啟動狀態
（請參閱 [CLI](./cli.md#recover-a-lost-reply)）。

`omnitron stack stop <project> <stack>` 會在**傳送任何停止指令之前，先在每個參與的節點上**
準備經過擁有權檢查的計畫。每個節點都會在其私有 SQLite 日誌中記錄作業識別碼、
目前的應用程式世代，以及不可變的 Docker 容器 ID。計畫在執行前於十分鐘後過期。
準備階段不會停止應用程式或移除容器。

一旦獲得准許，控制器便會持久性地停用自動堆疊恢復。處理程序擁有者在終止任何項目之前，
會先持久化儲存一個獨立的執行圍欄（execution fence）。該圍欄也會拒絕監看程式（watcher）重新啟動、
擴縮以及自動復原啟動。唯有在前一次停止獲得確認後，明確的新堆疊啟動才可清除該圍欄。

在預設模式下，應用程式會在基礎架構之前終止。
基礎架構協調作業與已准許的佈建作業會先排空（drain），再依序平順移除容器。
Docker 磁碟區（volume）會被保留。若處理程序結束失敗，則會阻止該節點上的基礎架構移除作業。

使用 `--keep-infrastructure` 時，應用程式終止與其執行圍欄的行為相同，
但現有容器、基礎架構擁有權與遠端目標清冊都會保留，所選取的發行版本亦維持不變。
兩種模式下都會停用自動應用程式恢復：在後端或擁有者重新啟動後，保留容器並不會重新啟用應用程式。
維護完成時，請使用明確的堆疊啟動。因此，已停止的應用程式堆疊仍可能擁有正在執行的基礎架構；
請分別檢查 `stack runtime` 與基礎架構診斷資訊。其他堆疊與節點 RPC 連線則維持可用。

唯有在確認處理程序已終止、RPC 服務已撤回，且已達成所要求的基礎架構結果（完整停止時為容器不存在；
僅停止應用程式時為保留相同的容器 ID）之後，節點才會回傳持久性收據（receipt）。
若保留的容器清冊有所變更，該作業會維持未確認狀態。重試同一個作業識別碼會協調其收據；
舊收據無法確認較新的應用程式世代。逾時或連線中斷會維持**未確認**狀態。
這並不代表應用程式已經停止，也不會觸發改以單純的應用程式名稱、連接埠或目錄來強制終止的備援機制。

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

回應中包含 `stopOperation`：其識別碼、階段、已提交意圖、各節點結果與診斷原因。
Console 會使用相同的持久化狀態，即使在頁面或後端重新載入後亦同。
失敗的停止作業會保留協調所需的資源；請在開始新的部署前先完成該作業。
每次使用者觸發的停止都會在稽核軌跡中記錄成功或失敗。

### 恢復已安裝的應用程式 {#resume-installed-applications}

在操作人員確認已簽署的停止作業後，經推選的控制器可以在原本的節點上恢復相同的已安裝應用程式。請在 Console 中使用 **Resume installed apps**（恢復已安裝的應用程式），或執行：

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

每個節點必須仍繫結至來源堆疊，並保留已停止的處理程序世代與經過驗證的發行成品。該次停止必須能識別每個節點的確切作業，且不得移除任何容器。配置位置變更、缺少擁有者能力、缺乏節點作業 ID 的舊收據或遺失安裝內容，都會阻止復原。請檢視並執行一次新的停止以取代較舊的收據。當應用程式需要不同的發行版本或設定時，請使用部署（deployment）。

處理程序擁有者會在經驗證的啟動時，繫結應用程式世代、啟動設定、資訊清單（manifest）、封存檔與已安裝的目錄樹。單靠後端升級無法為舊的擁有者重建這些證據。傳統 Node 應用程式必須在 30 秒內透過 IPC 確認就緒（例如 `process.send?.("ready")`）。

準備階段會在首次啟動前檢查每個節點。每個擁有者會依相依性順序恢復其應用程式。節點唯有在觀察到所有應用程式皆已上線後，才會確認成功。結果會識別作業、個別節點、觀察到的應用程式、時間與失敗原因。若確認回覆遺失，將會觸發讀取節點的持久性收據。控制器會在遇到第一個不確定的目標時停止派送。若結果為部分成功或未確認，CLI 會回傳非零的結束代碼。

連線中斷後，請使用堆疊狀態檢查已持久化儲存的 `resumeOperation`。觀察結果僅描述該時間點的應用程式狀態。若要確認目前的健康狀況，請檢查堆疊的即時配置位置與應用程式診斷資訊。在部分啟動後，請先檢查受影響的節點，接著檢視並完成一次新的停止作業，再進行另一次復原嘗試。復原會維持先前已停用的自動啟動原則。

### 現有配置與推展 {#existing-allocations-and-rollout}

產生的節點設定會帶有 `managedOrigin: { project, stack }` 與
`infrastructureOwnership: 'controller'`。來源堆疊擁有佈建與遷移的權責；
產生的本機配置會使用明確解析的連線，並直接啟動應用程式，而不會另外建立另一個基礎架構堆疊。
請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。
遠端控制器停止與對該產生之本機堆疊的直接停止，皆使用相同的來源繫結通訊協定，且包含其基礎架構。
發佈作業會保留此繫結，並拒絕覆寫屬於另一個堆疊的配置。
現有的未繫結配置需要明確且經證據檢查的遷移；新的控制器絕不會從專案名稱猜測擁有權。
缺乏此通訊協定的舊擁有者與節點必須先完成升級，才能使用經確認的遠端停止功能。
在僅停止應用程式的作業中，接收端必須在其清冊／計畫與收據中明確確認 `keepInfrastructure: true`。
忽略此欄位的舊版接收端會在準備階段（於任何節點停止之前）即遭拒絕；
控制器絕不會靜默改用完整停止。這是一項啟用先決條件，而非自動相容模式。

舊版的 `project/deployed/app` 命名空間在每個節點上仍支援每個專案對應一個來源堆疊。
同一個節點上的並行來源堆疊則需要 [G09](./release-readiness.md) 中的標準配置模型；在此之前，衝突的配置會遭到拒絕。
在遠端作業開始之前，部署目的地會被持久性地記錄。停止作業會將該日誌與目前的宣告合併，
並在控制器重新啟動後仍保留已移除的目的地；唯有在取得每一份收據及相符的日誌修訂版後，相關義務才會被清除。
即使將宣告從遠端變更為本機，也不會抹除遠端義務。在該日誌機制存在之前所進行的部署，
需要一份經過稽核的初始清冊；無法取得的歷史來源則會保留為明確的缺口。
每個參與節點上的 Docker 清冊都必須是可讀取的；無法使用的 Docker 常駐程式（daemon）不會被解讀為空清冊。
對於 Linux user-manager 主機上的遠端堆疊，`omnitron stack maintenance --user-hold`
會嚴格釘選至該堆疊所選取的遠端發行版本與已註冊接收端（請參閱
[Linux 系統交付](./cluster.md#linux-system-delivery)），且在控制器預設私有存放區中已確認的遠端部署，
會在兩個替代版本確認後自動淘汰未受參照的過時應用程式封存檔，同時保留回復能力（請參閱
[確認後的封存檔淘汰](./releases.md#post-confirmation-archive-retirement)）。
這些邊界會讓完整生命週期閘門保持開啟狀態，直到配置遷移與機群（fleet）驗收通過為止。
