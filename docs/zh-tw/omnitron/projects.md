---
id: "zh-tw/omnitron/projects"
slug: "/zh-tw/docs/omnitron/projects"
title: "專案與堆疊"
description: "建立或註冊 Xec 與 Kysera 專案、執行單次命令，並在具名環境中監督應用程式。"
locale: "zh-tw"
canonicalId: "omnitron/projects"
canonicalSha256: "c4dade65c1ca4ebd"
---

# 專案與堆疊 {#projects-and-stacks}

只需註冊一次儲存庫。專案擁有其應用程式與內部程式庫；
堆疊則為單一具名環境選取應用程式、基礎架構與配置位置。
`local`、`test`、`stage` 與 `prod` 是一般的堆疊名稱，而非獨立的專案。
堆疊可以在單一機器上執行，或橫跨多個節點，混合使用程序、容器
以及明確設定的外部服務。

| 邊界 | 擁有項目 | 不代表 |
| --- | --- | --- |
| 專案 | 儲存庫、應用程式定義、內部程式庫、堆疊設定 | 單一伺服器或單一環境 |
| 堆疊 | 應用程式選取、服務覆寫、節點、部署原則 | 新專案或原始碼複本 |
| 配置（Placement） | 實體節點上的特定應用程式／服務 | 整個堆疊的所有權 |
| 服務連線 | 消費端明確的目的地與憑證 | 部署或停止提供端的權限 |

將共用的內部程式碼保留在工作區套件中。從 [Omnitron 套件登錄檔](../getting-started/package-registry.md)
取得獨立版本化的程式庫並鎖定其版本。開發簽出（checkout）是明確的
本機覆寫，而非對另一個儲存庫檔案系統的正式環境相依性。

## 依工作負載選擇專案 {#choose-a-project}

Omnitron 0.4.15 在 **專案 → 建立專案** 中針對自動化、儲存與監督提供了獨立選項。請從下方選擇一項工作以檢視對應的 CLI 命令。每個範例都請在各自的空目錄中執行。

:::tabs{label="選擇獨立專案"}
:::tab{label="Xec" value="xec"}
使用 Xec 進行隨選儲存庫檢查。此入門範本僅有一個執行時期相依套件 `@xec-sh/core`。

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

該命令會使用 Node 檢查產生的程式、印出檔案名稱並結束。請在 `starter-task.js` 中擴充您要執行的檢查工作。
:::
:::tab{label="Kysera" value="kysera"}
當指令碼需要儲存與擷取資料時，請使用 Kysera。SQLite 讓您可以在本機上試用完整流程。

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

該命令會在 `starter.sqlite` 中建立 `starter_events`、透過 Kysera 執行器插入一筆事件，並依其 ID 讀回資料。若要使用現有的 PostgreSQL 或 MySQL 資料庫，請在建立時選擇 `--database postgresql` 或 `--database mysql`，並在執行命令時提供 `PROJECT_OBSERVATIONS_DATABASE_URL`。請使用允許此範例建立資料表並寫入資料列的資料庫。
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
將兩者結合，用於必須留下持久結果的工作，例如記錄本機檢查的結果。

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec 會檢查程式並叫用資料命令。輸出結果包含已儲存的事件 ID。每次全新叫用都會寫入一筆資料列。資訊清單包含 Xec、Kysera 執行器、Kysely 與 SQLite 驅動程式。當工作負載需要時，請自行新增報告查詢與排程。
:::
:::

每個範例都會執行至完成且不宣告任何堆疊。若程序需要保持在線，請選擇 `--service node` 以使用一般背景工作者（worker），或選擇 `--service titan` 以使用 Titan 的應用程式生命週期。Omnitron 接著會宣告一個 `dev` 堆疊並觀察該背景工作者的就緒狀態。您可以將任一種服務與相同的自動化及儲存選項結合使用。

若要透過控制器操作該工作，請使用 `npm run --silent pipeline` 在專案目錄中產生其定義。產生的 README 會引導您完成該定義的檢查、儲存、審閱與啟動。其執行紀錄與輸出會顯示在系統工作區的 **管線（Pipelines）** 下方。審閱會鎖定圖表與工作目錄，而執行時會使用開始執行當下該處現有的原始碼與相依套件。

[Studio 訪談](./studio.md#try-agent-studio) 提供了引導式的方式，讓您在建立檔案前先選擇相同的功能並檢視其影響。

## 匯入現有的 Xec 或 Kysera 專案 {#bring-an-existing-project}

從您要管理的儲存庫或工作區成員中，檢查偵測到的套件宣告、產生設定，然後註冊該目錄。

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

預覽動作會讀取套件資訊清單以及宣告的 npm、Yarn 或 pnpm 工作區成員。寫入動作只會新增帶有空白 `apps` 與 `stacks` 的 `omnitron.config.ts`。您現有的指令碼、相依套件、鎖定檔案（lockfile）與資料庫都會維持目前的生命週期。若儲存庫已經有設定檔，請檢視後直接進行註冊。

## 從單一設定開始 {#start-with-one-configuration}

在根目錄的 `omnitron.config.ts` 中定義一次應用程式，並在其 `stacks` 對應中
描述各個環境。註冊根目錄後，即可在各處使用相同的專案識別身分：

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

請參閱[設定](./configuration.md)、[基礎架構覆寫](./infrastructure.md#stack-level-overrides)
與[版本准許](./releases.md)。提升版本（promoting a release）不會建立另一個專案。

## 在大型儲存庫中組合設定 {#compose-configurations-in-a-large-repository}

同一儲存庫內獨立維護的設定目錄可以將堆疊提供給其擁有者。
它仍屬於設定來源，而非專案選單中的另一個工作區。
每個來源堆疊都會在所屬專案中獲得一個明確且唯一的名稱：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console 透過 **專案 → 匯入堆疊** 提供相同的操作。該目錄
必須解析在已註冊的儲存庫範圍內；符號連結（symlink）不可逸出該邊界。
必須對應所有已設定及使用者建立的來源堆疊，名稱衝突將會被拒絕。
此設定屬於可執行的專案程式碼：匯入它屬於管理員操作。

若對已由某個已註冊專案擁有的目錄再次執行 `project add`，將會被拒絕
並引導改為匯入其堆疊。專案設定會顯示設定來源；
導覽結構仍維持為 **專案 → 堆疊**。

## 在不中斷應用程式的情況下整併舊有註冊 {#consolidate-an-older-registration-without-interrupting-applications}

若儲存庫子目錄先前已註冊為 `sample-research`，請明確附加
其現有的執行時期識別身分：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

此操作會以不可分割的方式（atomically）移除該獨立的目錄專案，並將其設定指派給
`sample`。它不會停止、重新啟動或重新命名程序。自動啟動設定、密鑰、
檢查點、日誌／指標識別身分以及現有的實驗註冊都會保留其
原本的命名空間。CLI 堆疊操作會將公開名稱解析至這些命名空間。
`omnitron logs sample/research/api` 所解析的應用程式與其舊名稱相同。
低階程序診斷資訊仍可能顯示保留下來的執行時期名稱。

專案層級的日誌與指標會包含所擁有的設定來源；選取單一
堆疊則會將範圍縮小至該來源。Console 會在所屬專案內還原先前
註冊項目已儲存的選取狀態。基礎架構對應圖也採用相同的所有權機制。

該 RPC 需要 `expectedRevision`；CLI 與 Console 會提供所讀取的目錄
修訂版（revision）。若發生並行變更，操作將會被拒絕而非覆寫。設定
所有權與舊專案資料列的移除會以 FULL 同步持久性（synchronous durability）
一併提交至 SQLite。復原與資料庫備份列舉皆會包含每個來源。

若要僅復原所有權變更，而不還原較新的歷史紀錄：

```bash
omnitron project configuration detach sample research
```

此命令會還原先前的獨立註冊並保留其執行時期狀態。
切勿為了復原匯入而將舊的完整常駐程式（daemon）資料庫覆寫回較新的遙測資料上。
擁有已匯入設定的擁有者在卸載（detach）這些設定之前無法被移除。

## 跨專案邊界重複使用服務 {#reuse-a-service-across-project-boundaries}

消費端專案不會匯入提供端的設定，也不會共用其生命週期。
請使用堆疊的 `serviceOverrides.external` 宣告外部目的地；並透過
專案的密鑰機制繫結消費端憑證。提供端仍須對自身的部署、
資料與可用性負責。停止消費端絕不可停止該提供端或移除其資料。
請為每個消費端堆疊使用獨立且最小權限的憑證，並搭配明確的 API／通訊協定版本與相容性原則。

目前這些連線都是明確的端點。外部覆寫會停用該服務的本機佈建；
拓撲所回報的是設定證據，而非即時流量或健康狀態的證明。
跨專案合約探索、自動提供端選取以及感知消費端的推出（rollout）屬於未來的控制平面能力，
而非由端點或共用顯示名稱所隱含的權限。

關於預期配置（desired placement）、觀察狀態（observed state）與已准許執行（admitted execution）
之間的區別，請參閱[拓撲工作區](./topology.md)與[韌性控制平面合約](./resilient-control-plane.md)。


## 驗證獨立堆疊的啟動 {#verify-a-standalone-stack-start}

若要在開發人員簽出（checkout）變更的同時，讓本機堆疊維持在已審閱的程式碼上，
請[準備並選取本機版本](./releases.md#pin-a-local-stack)。請為每個堆疊
記錄該選取項目。其工作目錄與持續性資料仍會附加在已註冊的專案上。
簽出路徑並非開發模式的證明：請檢查執行中應用程式的
版本識別身分。關於目前整個堆疊的選取邊界與 HMR 行為，
請參閱[開發模式與已選取版本](./releases.md#development-mode-and-a-selected-release)。

在啟動本機堆疊之前，請開啟 **堆疊 → 診斷** 或執行
`omnitron stack diagnose sample local`。這項唯讀檢查會顯示由誰管理
各項服務，以及在應用程式停止時可驗證哪些先決條件。

當您準備啟動該堆疊時，請執行 `omnitron --json stack start sample local`。
檢查結束代碼、`data.outcome`，以及 `data.online` 與 `data.total` 計數。
部分啟動會傳回結束代碼 1。若連線中斷，請先讀取目前
狀態，再送出另一次啟動請求。

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

在 Console 中開啟該堆疊的 **應用程式** 區段，或在 CLI 狀態中讀取 **Apps**
資料列。**程序** 與 **健康狀態** 是分開的欄位：在線的程序
可能未通過網域檢查。堆疊健康狀態摘要會標示警告、
失敗與遺漏的觀測值；詳細資訊則保留了應用程式與節點資訊。
**啟動先決條件** 會在不啟動任何項目的情況下檢查設定與佈建。請參閱[程序與健康狀態讀數](./diagnostics.md#process-health-and-start-prerequisites)。

獨立部署使用一般的啟動工作流程。在已納入註冊的 HA
叢集上，操作人員在復原先前記錄為停止的安裝項目時，可以
[恢復其已驗證的版本](#resume-installed-applications)。

## 已確認的堆疊停止 {#confirmed-stack-stops}

在 Console 中，於堆疊卡片或其詳細資訊頁面上選擇 **Review stop…**。檢視者也可透過
`omnitron --json stack stop <project> <stack> --dry-run` 取得相同的唯讀清冊。每一列都會識別節點、執行時期註冊、應用程式與容器。無法使用的擁有者或遺失的來源繫結會連同其原因一併顯示，並阻止確認操作。開啟或關閉此檢視不會變更自動恢復設定，也不會建立停止作業。

選擇要停止**應用程式與基礎架構**（預設選項），或是**僅停止應用程式**並保留該堆疊的容器。若選擇後者，請在檢視與執行時皆加上 `--keep-infrastructure`：

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

操作人員可以在 Console 中確認已檢視的清冊。若用於自動化流程，請將回傳的 `data.digest` 透過 `--review <digest>` 傳遞給同一個指令。正在準備冷執行時期轉換的本機管理員，也可以傳入 `--for-runtime <artifact>`（保留冷基礎架構並保留備份）與 `--backup-window-minutes <1-60>`（預設為 `15`）。此摘要會繫結所選模式以及應用程式／資源清冊。若變更模式、行程世代、配置或資源清單，就必須重新進行檢視。非零的結束狀態與空摘要代表無法驗證完整影響範圍。在發生不確定的網路中斷後，請使用 `omnitron stack confirm-stop` / `stack confirm-start` 檢查已確認的狀態（參閱 [CLI](./cli.md#recover-a-lost-reply)）。

`omnitron stack stop <project> <stack>` 會在**傳送任何停止指令前，先於每個參與節點上**準備經過擁有權檢查的計畫。每個節點都會在其私有 SQLite 日誌中記錄作業識別碼、目前的應用程式世代，以及不可變的 Docker 容器 ID。計畫若在十分鐘內未執行將會過期。準備階段不會停止應用程式或移除容器。

一旦准許執行，控制器就會永久停用自動堆疊恢復。行程擁有者在終止任何程序前，會先持久化一個獨立的執行圍籬。該圍籬也會拒絕監看器重啟、擴縮與自動復原啟動。唯有在前一次停止獲得確認後，明確的新堆疊啟動才能清除此圍籬。

在預設模式下，應用程式會先於其基礎架構終止。基礎架構協調與已准許的佈建作業會在優雅移除容器前先行排空。Docker 磁碟區會被保留。若行程結束失敗，將會阻止該節點移除基礎架構。

使用 `--keep-infrastructure` 時，應用程式終止與其執行圍籬的機制相同，但現有容器、基礎架構擁有權與遠端目標清冊都會保留。所選發行版本維持不變。在兩種模式下都會停用自動應用程式恢復：即使保留容器，在後端或擁有者重啟後也不會再次啟用應用程式。維護完成後，請使用明確的堆疊啟動。因此，已停止的應用程式堆疊仍可能擁有正在執行的基礎架構；請分別檢查 `stack runtime` 與基礎架構診斷資訊。其他堆疊與節點 RPC 連線則維持可用。

節點只有在確認行程終止、已撤回 RPC 服務以及所請求的基礎架構結果後，才會回傳持久收據：完整停止時為容器不存在，僅停止應用程式時則為相同的保留容器 ID。若保留的容器清冊發生變更，該作業會維持未確認狀態。重試同一個作業識別碼會協調其收據；舊收據無法確認較新的應用程式世代。逾時或連線中斷會維持**未確認**狀態。這並不代表應用程式已停止，也不會觸發依單純應用程式名稱、連接埠或目錄進行強制終止的後備機制。

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

回應中包含 `stopOperation`：其識別碼、階段、已提交意圖、各節點結果與診斷原因。Console 使用相同的持久化狀態，包括在頁面或後端重新載入之後亦然。失敗的停止作業會保留進行協調所需的資源；請在開始新的部署前先完成該作業。每一次使用者觸發的停止都會在稽核軌跡中記錄成功或失敗。

### 恢復已安裝的應用程式 {#resume-installed-applications}

在操作人員確認經過簽章的停止作業後，經選出的控制器可以在其原始節點上恢復相同的已安裝應用程式。請在 Console 中使用 **Resume installed apps**，或執行：

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

每個節點必須仍繫結至來源堆疊，並保留已停止的行程世代與已驗證的發行構件。該次停止必須識別每個節點的確切作業，且不得移除任何容器。配置位置變更、缺少擁有者功能、沒有節點作業 ID 的較舊收據或缺少安裝內容，都會阻止復原。請檢視並執行一次新的停止作業，以取代較舊的收據。當應用程式需要不同的發行版本或設定時，請使用部署。

行程擁有者會在經過驗證的啟動時繫結應用程式世代、啟動設定、資訊清單、封存檔與已安裝目錄樹。僅升級後端無法為舊的擁有者重建此證據。傳統 Node 應用程式必須在 30 秒內透過 IPC 確認就緒狀態（例如 `process.send?.("ready")`）。

準備階段會在第一次啟動前檢查每個節點。每個擁有者會依相依性順序恢復其應用程式。節點只有在觀察到所有應用程式皆上線後才會確認成功。結果會識別該作業、個別節點、觀察到的應用程式、時間與失敗原因。遺失確認訊號會觸發讀取節點的持久收據。控制器會在遇到第一個不確定的目標時停止派發。對於部分完成或未確認的結果，CLI 會回傳非零的結束代碼。

在斷線後，請使用堆疊狀態檢查持久化的 `resumeOperation`。觀察記錄描述的是該瞬間的應用程式狀態。若要了解目前健康狀況，請檢查堆疊的即時配置位置與應用程式診斷資訊。在部分啟動後，請檢查受影響的節點，然後在進行另一次復原嘗試前檢視並完成一次新的停止作業。復原會維持先前已停用的自動啟動原則。

### 現有配置與推行 {#existing-allocations-and-rollout}

產生的節點設定會帶有 `managedOrigin: { project, stack }` 與 `infrastructureOwnership: 'controller'`。來源堆疊擁有佈建與遷移的權限；產生的本機配置會使用明確解析的連線並啟動應用程式，而不會另外建立其他基礎架構堆疊。請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。遠端控制器停止與直接停止該產生的本機堆疊，皆會使用相同的來源繫結協定，包含其基礎架構在內。發佈作業會保留此繫結，並拒絕覆寫屬於其他堆疊的配置。既有的未繫結配置需要進行明確且經過證據檢查的遷移；新控制器絕不會從專案名稱猜測擁有權。缺乏此協定的舊版擁有者與節點必須先升級，才能使用經確認的遠端停止功能。在僅停止應用程式的操作中，接收端必須在其清冊／計畫與收據中明確確認 `keepInfrastructure: true`。忽略此欄位的舊版接收端會在準備階段（任何節點停止前）遭到拒絕；控制器絕不會默默改為執行完整停止。這是一項啟用前置條件，而非自動相容模式。

舊版的 `project/deployed/app` 命名空間在每個節點上仍僅支援每個專案一個來源堆疊。在同一節點上並行執行多個來源堆疊需要使用 [G09](./release-readiness.md) 中的標準配置模型；在此之前發生衝突將會遭到拒絕。部署目的地會在遠端作業開始前先行持久記錄。停止作業會將該日誌與目前的宣告合併，並在控制器重啟後仍保留已移除的目的地；唯有在取得所有收據與相符的日誌修訂版後，才會清除這些待完成義務。即使將宣告從遠端變更為本機，也不會抹除遠端義務。在此日誌存在前進行的部署需要經過稽核的初始清冊；無法取得的歷史來源會保持為明確標示的缺口。每個參與節點上的 Docker 清冊都必須可讀取；無法使用的 Docker 守護行程不會被解讀為空清冊。這些邊界會讓完整生命週期閘門維持開放狀態，直到配置遷移與機群驗收通過為止。
