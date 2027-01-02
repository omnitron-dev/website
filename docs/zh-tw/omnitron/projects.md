---
id: "zh-tw/omnitron/projects"
slug: "/zh-tw/docs/omnitron/projects"
title: "專案與堆疊"
description: "建立或註冊 Xec 與 Kysera 專案、執行一次性指令，並在具名環境中監管應用程式。"
locale: "zh-tw"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# 專案與堆疊 {#projects-and-stacks}

只需註冊一次儲存庫。專案擁有其應用程式與內部函式庫；
堆疊則為單一具名環境選取所需的應用程式、基礎架構與配置位置。
`local`、`test`、`stage` 與 `prod` 都只是一般的堆疊名稱，而非獨立的專案。
一個堆疊可以在單一機器上執行，或跨越多個節點，同時混合處理程序、容器，
以及明確設定的外部服務。

| 邊界 | 擁有項目 | 並不代表 |
| --- | --- | --- |
| 專案（Project） | 儲存庫、應用程式定義、內部函式庫、堆疊設定 | 單一伺服器或單一環境 |
| 堆疊（Stack） | 應用程式選取、服務覆寫、節點、部署原則 | 新專案或原始碼複本 |
| 配置位置（Placement） | 實體節點上的特定應用程式／服務 | 對整個堆疊的所有權 |
| 服務連線（Service connection） | 消費端明確的目的地與憑證 | 部署或停止提供端的權限 |

將共用的內部程式碼保留在工作區套件中。從 [Omnitron 套件登錄庫](../getting-started/package-registry.md) 取得獨立版本化的函式庫並鎖定其版本。開發簽出版本是明確的本機覆寫，而非對另一個儲存庫檔案系統的正式環境相依性。

## 根據工作負載選擇專案 {#choose-a-project}

Omnitron 0.4.15 在 **Projects → Create project** 中為自動化、儲存與監管提供各自獨立的選項。請在下方選擇一項任務以檢視對應的 CLI 指令，並在各自獨立的空目錄中執行每個範例。

:::tabs{label="選擇獨立專案"}
:::tab{label="Xec" value="xec"}
使用 Xec 進行隨選儲存庫檢查。入門範本只有一個執行時期相依套件 `@xec-sh/core`。

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

此指令會透過 Node 檢查產生的程式、印出檔案名稱並結束。請在 `starter-task.js` 中擴充您要執行的檢查作業。
:::
:::tab{label="Kysera" value="kysera"}
當指令碼需要儲存並擷取資料時，請使用 Kysera。SQLite 可讓您在本機上測試完整流程。

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

此指令會在 `starter.sqlite` 中建立 `starter_events`、透過 Kysera 執行器寫入一筆事件，並依其 ID 讀回資料。若要使用現有的 PostgreSQL 或 MySQL 資料庫，請在建立時選取 `--database postgresql` 或 `--database mysql`，並在執行指令時提供 `PROJECT_OBSERVATIONS_DATABASE_URL`。請使用允許此範例建立資料表並寫入一筆資料列的資料庫。
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
將兩者結合，用於必須留下持久性結果的工作，例如記錄本機檢查的執行結果。

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec 會檢查這些程式並叫用資料指令。輸出會包含已儲存的事件 ID。每次全新叫用都會寫入一筆資料列。資訊清單包含 Xec、Kysera 執行器、Kysely 以及 SQLite 驅動程式。當工作負載需要時，請自行加入報告查詢與排程。
:::
:::

每個範例都會執行至結束，且宣告零個堆疊。如果處理程序需要持續保持在線，請為一般背景工作人員選取 `--service node`，或為 Titan 的應用程式生命週期選取 `--service titan`。Omnitron 接著會宣告一個 `dev` 堆疊，並觀察該背景工作人員的就緒狀態。您可以將任一服務類型與相同的自動化及儲存選項搭配使用。

若要透過控制器操作此任務，請在專案目錄中使用 `npm run --silent pipeline` 產生其定義。產生的 README 會引導您完成檢查、儲存、審查並啟動該確切定義的流程。其執行記錄與輸出會顯示在系統工作區的 **Pipelines** 下方。審查階段會鎖定圖表與工作目錄，實際執行時則會使用開始執行當下該目錄中的原始碼與相依套件。

[Studio 訪談](./studio.md#try-agent-studio) 提供引導式介面，讓您在建立檔案前先選擇相同的能力並檢視其影響。

## 匯入現有的 Xec 或 Kysera 專案 {#bring-an-existing-project}

在您想要管理的儲存庫或工作區成員目錄中，先檢視偵測到的套件宣告、產生設定檔，然後註冊該目錄。

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

預覽步驟會讀取套件資訊清單以及已宣告的 npm、Yarn 或 pnpm 工作區成員。寫入步驟只會新增包含空白 `apps` 與 `stacks` 的 `omnitron.config.ts`。您現有的指令碼、相依套件、lockfile 與資料庫都會保留原本的生命週期。如果儲存庫已經有設定檔，請檢視內容後直接進行註冊。

## 從單一設定開始 {#start-with-one-configuration}

在根目錄的 `omnitron.config.ts` 中定義一次應用程式，並在其 `stacks` 對應表中描述各個環境。註冊根目錄後，即可在所有地方使用相同的專案識別碼：

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

請參閱[設定](./configuration.md)、[基礎架構覆寫](./infrastructure.md#stack-level-overrides)與[版本準入](./releases.md)。將版本升級至後續環境並不會建立另一個專案。

## 在大型儲存庫中組合設定 {#compose-configurations-in-a-large-repository}

同一個儲存庫內獨立維護的設定目錄，可以為其擁有者提供堆疊。它仍只是設定來源，而非專案選單中的另一個工作區。每個來源堆疊都會在擁有該設定的專案中獲得明確且唯一的名稱：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console 透過 **Projects → Import stacks** 提供相同的操作。該目錄必須解析至已註冊儲存庫的內部路徑；符號連結無法跳脫該邊界。所有設定檔定義的來源堆疊與使用者建立的來源堆疊都必須進行對應；若發生命名衝突則會遭拒絕。設定檔屬於可執行的專案程式碼，因此匯入設定屬於管理員操作。

若對已被已註冊專案擁有的目錄執行新的 `project add`，系統將會拒絕並引導您改為匯入其堆疊。專案設定中會顯示設定來源，導覽階層仍維持 **project → stack**。

## 在不中斷應用程式的情況下整合舊版註冊項目 {#consolidate-an-older-registration-without-interrupting-applications}

如果儲存庫的子目錄先前曾註冊為 `sample-research`，請明確附加其現有的執行時期識別碼：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

這會以不可分割的方式移除獨立的目錄專案，並將其設定指派給 `sample`。此操作不會停止、重新啟動或重新命名處理程序。自動啟動設定、密鑰、檢查點、日誌／指標識別碼以及現有的實驗註冊項目都會保留其原始命名空間。CLI 堆疊操作會將公開名稱解析至這些命名空間。`omnitron logs sample/research/api` 會解析到與其先前名稱相同的應用程式。底層處理程序診斷資訊仍可能顯示保留下來的執行時期名稱。

全專案範圍的日誌與指標會包含所擁有的設定來源；選取單一堆疊則會將範圍縮小至該來源。Console 會在擁有專案內部還原先前註冊項目的已儲存選取狀態。基礎架構對應表也會使用相同的擁有權。

此 RPC 需要 `expectedRevision`；CLI 與 Console 會提供它們讀取到的目錄修訂版本。若發生並行變更，系統會拒絕該操作而非直接覆寫。設定擁有權的變更與舊專案資料列的移除，會在 SQLite 中以 FULL 同步持久性一併提交。復原與資料庫備份列舉都會包含每一個來源。

若只要復原擁有權變更，而不回溯較新的歷史記錄：

```bash
omnitron project configuration detach sample research
```

這會還原先前的獨立註冊項目並保留其執行時期狀態。請勿為了復原匯入操作而將舊的完整背景服務資料庫還原並覆寫較新的遙測資料。擁有已匯入設定的擁有者專案必須先將這些設定卸離，才能遭到移除。

## 跨專案邊界重複使用服務 {#reuse-a-service-across-project-boundaries}

消費端專案不會匯入提供端的設定，也不會共用其生命週期。請使用堆疊的 `serviceOverrides.external` 宣告外部目的地，並透過專案的密鑰機制繫結消費端憑證。提供端仍須對自身的部署、資料與可用性負責。停止消費端絕不可導致提供端停止運作或移除其資料。請為每個消費端堆疊使用獨立且最小權限的憑證，並明確指定 API／通訊協定版本與相容性原則。

目前這些連線都是明確指定的端點。外部覆寫會停用該服務的本機佈建；拓樸檢視所回報的是設定證據，而非即時流量或健康狀態的證明。跨專案合約探索、自動選擇提供端與具消費端感知能力的滾動部署皆屬於未來的控制平面能力，並不因端點或共用的顯示名稱而自動取得相關權限。

關於預期配置、觀察到的狀態與已準入執行之間的差異，請參閱[拓樸工作區](./topology.md)與[具韌性的控制平面合約](./resilient-control-plane.md)。

## 驗證獨立堆疊啟動 {#verify-a-standalone-stack-start}

若要在開發者簽出版本變動時讓本機堆疊保持在已審查的程式碼上，請[準備並選取本機版本](./releases.md#pin-a-local-stack)。請為每個堆疊記錄該選取項目。其工作目錄與持久性資料仍會附加在已註冊的專案上。
單憑簽出路徑不足以證明處於開發模式：請檢查執行中應用程式的版本識別資訊。關於目前整個堆疊的選取邊界與 HMR 行為，請參閱[開發模式與已選取的版本](./releases.md#development-mode-and-a-selected-release)。

在啟動本機堆疊之前，請開啟 **Stacks → Diagnose** 或執行 `omnitron stack diagnose sample local`。這項唯讀檢查會顯示每個服務由誰管理，以及在應用程式停止時可驗證哪些先決條件。

當您準備好啟動堆疊時，請執行 `omnitron --json stack start sample local`。請檢查結束代碼、`data.outcome`，以及 `data.online` 與 `data.total` 計數。部分啟動會傳回結束代碼 1。若連線中斷，請先讀取目前狀態，再重新送出另一次啟動指令。

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

請在 Console 中開啟堆疊的 **Applications** 區段，或在 CLI 狀態中讀取 **Apps** 資料列。**Process** 與 **Health** 是分開的欄位：在線的處理程序仍可能未通過網域健康檢查。堆疊健康狀態摘要會標出警告、失敗與遺失的觀測項目；詳細資訊則會保留所屬的應用程式與節點。**Start prerequisites** 會在不啟動任何項目的情況下檢查設定與佈建狀態。請參閱[處理程序與健康狀態讀數](./diagnostics.md#process-health-and-start-prerequisites)。

獨立部署會使用一般的啟動工作流程。在已加入的 HA 叢集上，維運人員若要復原先前已停止的安裝項目，可以[繼續執行其已驗證的版本](#resume-installed-applications)。

## 已確認的堆疊停止 {#confirmed-stack-stops}

在 Console 中，於堆疊卡片或其詳細資訊頁面選擇 **Review stop…**（檢閱停止…）。檢視者也可透過
`omnitron --json stack stop <project> <stack> --dry-run` 取得相同的唯讀清冊。每一列會識別節點、執行時期註冊資訊、
應用程式與容器。若擁有者無法使用或缺少來源繫結，
則會顯示原因並阻止確認。開啟或關閉檢閱畫面
不會變更自動恢復設定，也不會建立停止作業。

請選擇要停止**應用程式與基礎設施**（預設），或是
**僅停止應用程式**並保留該堆疊的容器。若為後者，請在檢閱與執行階段同時使用
`--keep-infrastructure`：

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

操作人員可以在 Console 中確認已檢閱的清冊。若用於自動化流程，請將
回傳的 `data.digest` 搭配 `--review <digest>` 傳遞給相同的指令。
準備冷執行時期轉換的本機管理員也可以傳入
`--for-runtime <artifact>`（保留冷基礎設施並維持備份）
以及 `--backup-window-minutes <1-60>`（預設為 `15`）。
此摘要會繫結所選的模式以及應用程式／資源清冊。
若變更模式、處理程序世代、配置或資源清單，則需要重新進行檢閱。
非零結束狀態碼與 null 摘要表示無法驗證完整影響範圍。
在發生不確定的網路斷線後，請使用 `omnitron stack status <project> <stack>` 檢查一般、本機或 `--keep-infrastructure`
停止狀態（檢視 `stopOperation`）。
針對遠端**完整**停止（未使用 `--keep-infrastructure`），請使用
`omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>` 確認狀態；
針對已註冊接收端上所選取的不可變版本，請使用
`omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` 確認啟動狀態
（請參閱 [CLI](./cli.md#recover-a-lost-reply)）。

`omnitron stack stop <project> <stack>` 會在**傳送任何停止指令之前，
先於每個參與節點上準備經過擁有權檢查的計畫**。每個節點都會在其私有 SQLite 日誌中記錄作業
識別碼、目前的應用程式世代，以及
不可變的 Docker 容器 ID。計畫在執行前經過十分鐘即會過期。
準備階段不會停止應用程式或移除容器。

一旦准入後，控制器便會永久停用自動堆疊恢復。處理程序
擁有者在終止任何項目之前，會先持久化一個獨立的執行屏障。該屏障
也會拒絕監視器重新啟動、擴縮以及自動復原啟動。只有在先前的停止作業獲得確認後，
明確的全新堆疊啟動才能清除此屏障。

在預設模式下，應用程式會在其基礎設施之前終止。
系統會在正常移除容器之前，先排空基礎設施協調作業與已准入的佈建作業。
Docker 磁碟區會被保留。若有處理程序結束失敗，
則會阻止該節點上的基礎設施移除。

使用 `--keep-infrastructure` 時，應用程式終止及其執行屏障的
行為相同，但現有的容器、基礎設施擁有權與遠端目標
清冊會維持不變。所選取的版本保持不變。在兩種模式下，自動應用程式恢復
皆會停用：在後端或擁有者重新啟動後，保留容器並不會重新啟用應用程式。
維護完成後，請使用明確的堆疊啟動。因此，已停止的應用程式堆疊仍可能擁有正在執行的基礎設施；
請分別檢查 `stack runtime` 與基礎設施診斷資訊。其他堆疊
與節點 RPC 連線仍可正常使用。

節點只有在確認處理程序終止、已撤銷 RPC
服務以及所請求的基礎設施結果後，才會回傳持久收據：完整停止時確認容器已不存在，
而僅停止應用程式時則確認保留的容器 ID 相同。
若保留的容器清冊發生變更，則該作業會維持未確認狀態。重試同一作業識別碼
會協調其收據；舊的收據無法確認較晚的應用程式
世代。逾時或失去連線仍會處於**未確認**狀態。這並不代表
應用程式已經停止，也不會觸發依單純應用程式名稱、連接埠或目錄
強制終止的備援機制。

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

回應中包含 `stopOperation`：其識別碼、階段、已提交意圖、
各節點結果與診斷原因。Console 使用相同的持久化狀態，
包括在頁面或後端重新載入後亦同。失敗的停止作業會保留協調所需的資源；
請先完成該作業再開始新的部署。每次使用者發起的停止都會在稽核軌跡中記錄成功或失敗。

### 恢復已安裝的應用程式 {#resume-installed-applications}

在操作人員確認已簽署的停止作業後，當選的控制器即可在其原始節點上恢復相同的已安裝應用程式。請在 Console 中使用 **Resume installed apps**（恢復已安裝的應用程式），或執行：

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

每個節點必須仍繫結至來源堆疊，並保留已停止的處理程序世代與已驗證的發行構件。該停止作業必須能識別每個節點的確切作業，且不得移除任何容器。配置位置變更、缺少擁有者能力、缺少節點作業 ID 的較舊收據或缺少安裝內容，都會阻止復原。請檢閱新的停止作業以取代較舊的收據。當應用程式需要不同的版本或組態時，請使用部署作業。

處理程序擁有者會在驗證啟動時繫結應用程式世代、啟動組態、資訊清單、封存檔與已安裝樹狀目錄。僅進行後端升級無法為舊的擁有者重建此證據。傳統 Node 應用程式必須在 30 秒內透過 IPC 確認就緒狀態（例如 `process.send?.("ready")`）。

準備階段會在第一次啟動前檢查每個節點。每個擁有者會依相依性順序恢復其應用程式。節點只有在觀察到所有應用程式皆上線後，才會確認成功。結果會識別該作業、個別節點、觀察到的應用程式、時間與失敗原因。若遺失確認訊息，則會觸發讀取該節點的持久收據。控制器會在遇到第一個不確定的目標時停止分派。針對部分成功或未確認的結果，CLI 會回傳非零結束碼。

斷線後，請使用堆疊狀態檢查持久化的 `resumeOperation`。觀察結果描述的是該時間點的應用程式狀態。若要檢視目前的健康狀況，請檢查堆疊的即時配置位置與應用程式診斷資訊。在發生部分啟動後，請先檢查受影響的節點，接著檢閱並完成一次全新的停止作業，然後再進行另一次復原嘗試。復原會維持先前已停用的自動啟動原則。

### 現有配置與部署推廣 {#existing-allocations-and-rollout}

產生的節點組態帶有 `managedOrigin: { project, stack }` 與
`infrastructureOwnership: 'controller'`。來源堆疊擁有佈建與
移轉的權限；產生的本機配置會使用明確解析的連線，
並啟動應用程式，而不會額外建立另一個基礎設施堆疊。請參閱
[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。遠端控制器停止與直接停止該產生的本機堆疊，
皆會使用相同的來源繫結通訊協定，包括其基礎設施在內。發佈作業會保留
此繫結，並拒絕覆寫由另一個堆疊擁有的配置。
現有的未繫結配置需要進行明確且經過證據檢查的移轉；
新的控制器絕不會根據專案名稱猜測擁有權。缺乏此通訊協定的舊版擁有者與
節點必須先進行升級，才能使用已確認的遠端停止功能。
在僅停止應用程式的作業中，接收端必須在其清冊／計畫與收據中明確確認 `keepInfrastructure: true`。
忽略此欄位的舊版接收端會在準備階段（任何節點停止之前）遭到拒絕；
控制器絕不會靜默改用完整停止。這是啟用的先決條件，
而非自動相容模式。

舊有的 `project/deployed/app` 命名空間在單一節點上仍支援每個專案對應一個來源堆疊。
同一節點上的並行來源堆疊需要 [G09](./release-readiness.md) 中的標準配置模型；
在此期間發生的衝突會遭到拒絕。
在遠端作業開始之前，部署目的地會被持久記錄。停止作業會將
該日誌與目前的宣告合併，並在控制器重新啟動期間保留已移除的目的地；
只有在收到所有收據且日誌修訂版本相符後，才會清除相關義務。
即使將宣告從遠端變更為本機，也不會清除遠端義務。
在此日誌機制存在之前所進行的部署，需要經過稽核的初始清冊；
無法取得的歷史來源會保留為明確的缺口。
每個參與節點上的 Docker 清冊都必須可讀取；無法使用的
Docker 守護程式不會被解讀為空清冊。這些邊界會讓
完整生命週期關卡保持開啟，直到配置移轉與叢集驗收通過為止。
