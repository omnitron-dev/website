---
id: "zh-tw/omnitron/projects"
slug: "/zh-tw/docs/omnitron/projects"
title: "專案與堆疊"
description: "建立或註冊 Xec 與 Kysera 專案、執行一次性命令，並在具名環境中監管應用程式。"
locale: "zh-tw"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# 專案與堆疊 {#projects-and-stacks}

只需註冊一次儲存庫。專案擁有其應用程式與內部程式庫；堆疊則為單一具名環境選取應用程式、基礎架構與配置位置。`local`、`test`、`stage` 與 `prod` 是一般的堆疊名稱，而非獨立的專案。堆疊可以執行於單一機器，或跨越多個節點，混用行程、容器與明確設定的外部服務。

| 邊界 | 擁有權 | 不代表 |
| --- | --- | --- |
| 專案（Project） | 儲存庫、應用程式定義、內部程式庫、堆疊設定 | 單一伺服器或單一環境 |
| 堆疊（Stack） | 應用程式選取、服務覆寫、節點、部署原則 | 新專案或原始碼複本 |
| 配置（Placement） | 實體節點上的特定應用程式／服務 | 整個堆疊的擁有權 |
| 服務連線（Service connection） | 消費端明確的目的地與憑證 | 部署或停止提供端的權限 |

將共用的內部程式碼保留在工作區套件中。從 [Omnitron 套件登錄檔](../getting-started/package-registry.md) 取得獨立版本化的程式庫並鎖定其版本。開發簽出（checkout）是明確的本機覆寫，而非對另一個儲存庫檔案系統的正式環境相依性。

## 依據工作負載選擇專案 {#choose-a-project}

Omnitron 0.4.15 在 **專案 → 建立專案** 中針對自動化、儲存與監管提供獨立選項。請在下方選擇一個工作項目以檢視對應的 CLI 命令。每個範例都請在各自獨立的空目錄中執行。

:::tabs{label="選擇獨立專案"}
:::tab{label="Xec" value="xec"}
使用 Xec 進行隨選儲存庫檢查。此入門範本只有一個執行時期相依套件 `@xec-sh/core`。

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

該命令會使用 Node 檢查產生的程式、印出檔案名稱後結束。請在 `starter-task.js` 中擴充您要執行的檢查工作。
:::
:::tab{label="Kysera" value="kysera"}
當腳本需要儲存與擷取資料時，請使用 Kysera。SQLite 可讓您在自己的機器上完整試用整個流程。

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

該命令會在 `starter.sqlite` 中建立 `starter_events`、透過 Kysera 執行器（executor）插入一筆事件，並依其 ID 讀回資料。若要使用既有的 PostgreSQL 或 MySQL 資料庫，請在建立時選擇 `--database postgresql` 或 `--database mysql`，並在執行命令時提供 `PROJECT_OBSERVATIONS_DATABASE_URL`。請使用允許此範例建立資料表並寫入一筆資料列的資料庫。
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
針對必須留下持久結果的工作（例如記錄本機檢查的結果），請將兩者結合使用。

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec 會檢查程式並呼叫資料命令。輸出結果包含已儲存的事件 ID。每次全新呼叫都會寫入一筆資料列。資訊清單（manifest）包含 Xec、Kysera 執行器、Kysely 與 SQLite 驅動程式。當工作負載有需要時，可再加入您的報表查詢與排程。
:::
:::

每個範例都會執行至完成且不宣告任何堆疊。若行程需要持續保持上線，請針對一般背景工作程式選擇 `--service node`，或針對 Titan 的應用程式生命週期選擇 `--service titan`。Omnitron 接著會宣告一個 `dev` 堆疊並觀察工作程式的就緒狀態。您可以將任一服務與相同的自動化及儲存選項搭配使用。

若要透過控制器操作此任務，請在專案目錄中使用 `npm run --silent pipeline` 產生其定義。產生的 README 會引導您完成檢查、儲存、審查與啟動該定義的步驟。其執行紀錄與輸出會顯示在系統工作區的 **管線（Pipelines）** 下方。審查階段會鎖定圖形與工作目錄，實際執行時則會使用啟動當時該處既有的原始碼與相依套件。

[Studio 訪談](./studio.md#try-agent-studio) 提供了引導式的方式，讓您在建立檔案前先選擇相同的功能並檢視其影響。

## 匯入既有的 Xec 或 Kysera 專案 {#bring-an-existing-project}

在您要管理的儲存庫或工作區成員中，檢視偵測到的套件宣告、產生設定，然後註冊該目錄。

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

預覽動作會讀取套件資訊清單以及宣告的 npm、Yarn 或 pnpm 工作區成員。寫入動作僅會新增帶有空白 `apps` 與 `stacks` 的 `omnitron.config.ts`。您既有的腳本、相依套件、鎖定檔（lockfile）與資料庫都會保留其現有的生命週期。如果儲存庫已經有設定檔，請檢視內容後直接進行註冊。

## 從單一設定開始 {#start-with-one-configuration}

在根目錄的 `omnitron.config.ts` 中定義一次應用程式，並在其 `stacks` 對應表中描述各個環境。註冊根目錄後，即可在所有地方使用相同的專案身分識別：

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

請參閱[設定](./configuration.md)、[基礎架構覆寫](./infrastructure.md#stack-level-overrides)與[版本准入](./releases.md)。升級（promote）版本不會建立另一個專案。

## 在大型儲存庫中組合設定 {#compose-configurations-in-a-large-repository}

同一個儲存庫內獨立維護的設定目錄，可以將堆疊貢獻給其擁有者專案。它仍是一個設定來源，而非專案選單中的另一個工作區。每個來源堆疊在所屬專案中都會取得一個明確且唯一的名稱：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console 透過 **專案 → 匯入堆疊（Import stacks）** 提供相同的操作。該目錄必須解析至已註冊的儲存庫內部；符號連結不得逸出此邊界。所有已設定及使用者建立的來源堆疊都必須對應，發生名稱衝突時會遭到拒絕。由於設定屬於可執行的專案程式碼，匯入設定為管理員層級的操作。

若針對已歸屬於某個已註冊專案的目錄執行新的 `project add`，系統會拒絕並引導您改為匯入其堆疊。專案設定會顯示設定來源，而導覽結構仍維持 **專案 → 堆疊**。

## 在不中斷應用程式的情況下整併舊版註冊 {#consolidate-an-older-registration-without-interrupting-applications}

如果儲存庫的子目錄先前已註冊為 `sample-research`，請明確附加其既有的執行時期身分識別：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

這會以不可分割（atomic）的方式移除獨立的目錄專案，並將其設定指派給 `sample`。它不會停止、重新啟動或重新命名任何行程。自動啟動設定、密鑰（secrets）、檢查點（checkpoints）、日誌／指標身分識別以及既有的實驗註冊都會保留其原始命名空間。CLI 堆疊操作會將公開名稱解析至這些命名空間。`omnitron logs sample/research/api` 會解析到與其先前名稱相同的應用程式。底層行程診斷資訊仍可能顯示保留下來的執行時期名稱。

專案層級的日誌與指標會包含所擁有的設定來源；選取單一堆疊則會將範圍縮小至該來源。Console 會在所屬專案內還原先前提及的舊註冊儲存選取狀態。基礎架構圖表亦採用相同的擁有權歸屬。

此 RPC 需要 `expectedRevision`；CLI 與 Console 會提供它們所讀取的目錄修訂版本。若發生並行變更，該操作會遭到拒絕而非直接覆寫。設定擁有權與移除舊專案資料列會一併在 SQLite 中以 FULL 同步持久性提交。復原與資料庫備份列舉都會包含每一個來源。

若僅要復原擁有權變更而不還原較新的歷史紀錄：

```bash
omnitron project configuration detach sample research
```

這會還原先前的獨立註冊並保留其執行時期狀態。切勿為了復原匯入而以舊的完整背景服務資料庫覆蓋較新的遙測資料。擁有已匯入設定的擁有者專案，在解除關聯之前無法被移除。

## 跨專案邊界重複使用服務 {#reuse-a-service-across-project-boundaries}

消費端專案不會匯入提供端專案的設定，也不會共用其生命週期。請使用堆疊的 `serviceOverrides.external` 宣告外部目的地，並透過專案的密鑰機制繫結消費端憑證。提供端仍需負責其自身的部署、資料與可用性。停止消費端絕對不能連帶停止該提供端或移除其資料。請為每個消費端堆疊使用獨立且最小權限的憑證，並搭配明確的 API／通訊協定版本與相容性原則。

目前這些連線都是明確的端點。外部覆寫會停用該服務的本機佈建；拓撲圖呈現的是設定依據，而非即時流量或健康狀態的證明。跨專案合約探索、自動選擇提供端以及感知消費端的滾動更新皆屬於未來的控制平面能力，並非由單一端點或共用顯示名稱所隱含的權限。

關於預期配置（desired placement）、觀測狀態（observed state）與已准入執行（admitted execution）之間的差異，請參閱[拓撲工作區](./topology.md)與[韌性控制平面合約](./resilient-control-plane.md)。


## 驗證獨立堆疊的啟動 {#verify-a-standalone-stack-start}

若要在開發者簽出內容變動時讓本機堆疊維持在已審查的程式碼上，請[準備並選取本機版本](./releases.md#pin-a-local-stack)。為每個堆疊記錄該選取結果。其工作目錄與持久性資料仍會附加在已註冊的專案上。簽出路徑本身並非開發模式的證明：請檢查執行中應用程式的版本身分識別。關於目前整個堆疊的選取邊界與 HMR 行為，請參閱[開發模式與已選取的版本](./releases.md#development-mode-and-a-selected-release)。

在啟動本機堆疊之前，請開啟 **堆疊 → 診斷（Diagnose）** 或執行 `omnitron stack diagnose sample local`。這項唯讀檢查會顯示每個服務的管理對象，以及在應用程式停止時可驗證的先決條件。

當您準備啟動堆疊時，請執行 `omnitron --json stack start sample local`。檢查結束代碼（exit code）、`data.outcome`，以及 `data.online` 與 `data.total` 計數。部分啟動會傳回結束代碼 1。若連線中斷，請先讀取目前狀態，再提交另一次啟動請求。

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

在 Console 中開啟該堆疊的 **應用程式（Applications）** 區段，或在 CLI 狀態輸出中讀取 **Apps** 資料列。**行程（Process）** 與 **健康狀態（Health）** 是分開的欄位：上線中的行程仍可能未通過網域檢查。堆疊健康狀態摘要會標示警告、失敗與遺失的觀測值；詳細資訊則會保留應用程式與節點資訊。**啟動先決條件（Start prerequisites）** 會在不啟動任何項目的情況下檢查設定與佈建狀態。請參閱[行程與健康狀態讀數](./diagnostics.md#process-health-and-start-prerequisites)。

獨立部署會使用一般的啟動工作流程。在已納入註冊的高可用性（HA）叢集上，維運人員若要復原先前已停止的安裝，可以[恢復其已驗證的版本](#resume-installed-applications)。

## 已確認的堆疊停止 {#confirmed-stack-stops}

在 Console 中，於堆疊卡片或其詳細資訊頁面選擇 **Review stop…**（檢視停止作業…）。檢視者也可透過 `omnitron --json stack stop <project> <stack> --dry-run` 取得相同的唯讀清冊。每一列都會標明節點、執行時期註冊資訊、應用程式與容器。無法使用的擁有者或缺少來源繫結時，系統會顯示其原因並阻止確認。開啟或關閉檢視畫面不會變更自動恢復設定，也不會建立停止作業。

選擇要停止**應用程式與基礎設施**（預設值），或**僅停止應用程式**並保留堆疊的容器。若選擇後者，請在檢視與執行時皆使用 `--keep-infrastructure`：

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

操作人員可在 Console 中確認已檢視的清冊。若要用於自動化流程，請將回傳的 `data.digest` 透過 `--review <digest>` 傳遞給相同的指令。該摘要（digest）會綁定所選模式以及應用程式／資源清冊。變更模式、程序世代（process generation）、配置（allocation）或資源清單時，必須重新進行檢視。非零結束狀態碼與 null 摘要表示無法驗證完整影響範圍。

`omnitron stack stop <project> <stack>` 會在**發送任何停止指令之前，於每個參與節點上準備一份經過擁有權檢查的計畫**。每個節點會在其私有 SQLite 日誌（journal）中記錄作業識別碼、目前的應用程式世代，以及不可變的 Docker 容器 ID。計畫在執行前若超過十分鐘將會過期。準備階段不會停止應用程式或移除容器。

一旦獲得准許（admitted），控制器便會持久性地停用自動堆疊恢復。程序擁有者會在終止任何程序之前，先持久化儲存一個獨立的執行屏障（execution fence）。該屏障也會拒絕監視器重新啟動、擴縮容以及自動復原啟動。唯有在前一次停止獲得確認後，明確執行新的堆疊啟動才能清除此屏障。

在預設模式下，應用程式會先於其基礎設施終止。在正常（graceful）移除容器之前，系統會先排空基礎設施協調作業與已准許的佈建任務。Docker 磁碟區（volumes）將會保留。若程序結束失敗，則會阻止該節點移除基礎設施。

使用 `--keep-infrastructure` 時，應用程式終止與其執行屏障的行為相同，但現有容器、基礎設施擁有權與遠端目標清冊都會保留，所選取的發行版本亦維持不變。兩種模式下都會停用自動應用程式恢復：即使保留容器，在後端或擁有者重新啟動後也不會再次啟用應用程式。維護完成時，請使用明確的堆疊啟動。因此，已停止的應用程式堆疊仍可能擁有正在執行的基礎設施；請分別檢查 `stack runtime` 與基礎設施診斷資訊。其他堆疊與節點 RPC 連線仍可正常使用。

節點只有在確認程序已終止、RPC 服務已撤回，且符合請求的基礎設施結果後，才會回傳持久性回執（durable receipt）：完整停止時確認容器已不存在，而僅停止應用程式時則確認保留的容器 ID 與先前相同。若保留的容器清冊發生變動，該作業將維持未確認狀態。重試相同的作業識別碼會協調其回執；舊的回執無法確認較新的應用程式世代。逾時或連線中斷仍屬於**未確認**狀態。這並不代表應用程式已經停止，也不會觸發僅依據純應用程式名稱、連接埠或目錄來強制終止程序的備援機制。

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

回應中包含 `stopOperation`：涵蓋其識別碼、階段（phase）、已提交的意圖（committed intent）、各節點結果與診斷原因。Console 使用相同的持久化狀態，即使在頁面或後端重新載入後亦然。失敗的停止作業會保留協調所需的資源；請在開始新的部署前完成該停止作業。每次使用者觸發的停止作業都會將成功或失敗記錄於稽核軌跡（audit trail）中。

### 恢復已安裝的應用程式 {#resume-installed-applications}

在操作人員確認已簽署的停止作業後，經選舉產生的控制器便可在原本的節點上恢復相同的已安裝應用程式。請在 Console 中使用 **Resume installed apps**（恢復已安裝的應用程式），或執行：

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

每個節點必須仍繫結至來源堆疊，並保留已停止的程序世代與經過驗證的發行版本構件（artifacts）。該停止作業必須能識別每個節點的確切作業，且未曾移除任何容器。配置位置變更、缺少擁有者能力（capability）、不含節點作業 ID 的舊版回執，或缺少安裝檔案，都會導致無法進行復原。若要取代舊版回執，請檢視並執行一次新的停止作業。當應用程式需要不同的發行版本或組態時，請使用部署流程。

程序擁有者會在經過驗證的啟動時，將應用程式世代、啟動組態、資訊清單（manifest）、封存檔（archive）與已安裝目錄樹繫結在一起。僅靠後端升級無法為舊版擁有者重建這項佐證資料。傳統 Node 應用程式必須在 30 秒內透過 IPC 確認就緒狀態（例如 `process.send?.("ready")`）。

準備階段會在首次啟動前檢查每個節點。每個擁有者會依相依性順序恢復其應用程式。節點只有在觀察到所有應用程式皆上線後，才會確認成功。結果會標明該次作業、個別節點、觀察到的應用程式、時間與失敗原因。若確認訊息遺失，系統會觸發讀取節點的持久性回執。控制器會在遇到第一個狀態不確定的目標時停止派送。若結果為部分成功或未確認，CLI 會回傳非零結束碼。

斷線後，請使用堆疊狀態（stack status）來檢查持久化儲存的 `resumeOperation`。單次觀察僅描述該瞬間的應用程式狀態。若要了解目前的健康狀況，請檢查堆疊的即時配置（live placements）與應用程式診斷資訊。在部分啟動後，請先檢查受影響的節點，然後檢視並完成一次新的停止作業，再進行下一次復原嘗試。復原作業會維持先前已停用的自動啟動原則。

### 現有配置與推出部署 {#existing-allocations-and-rollout}

產生的節點組態會帶有 `managedOrigin: { project, stack }` 與 `infrastructureOwnership: 'controller'`。來源堆疊擁有佈建與遷移權；產生的本機配置會使用明確解析的連線並啟動應用程式，而不會額外建立另一個基礎設施堆疊。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。遠端控制器停止與直接停止該產生的本機堆疊，皆使用相同的來源繫結協定，並包含其基礎設施。發佈作業會保留此繫結，且拒絕覆寫屬於另一個堆疊的配置。現有的未繫結配置需要進行明確且經過佐證檢查的遷移；新的控制器絕不會根據專案名稱猜測擁有權。缺乏此協定的舊版擁有者與節點必須先升級，才能使用已確認的遠端停止功能。在僅停止應用程式的作業中，接收端必須在其清冊／計畫與回執中明確確認 `keepInfrastructure: true`。忽略此欄位的舊版接收端會在準備階段（停止任何節點之前）即遭拒絕；控制器絕不會默默改為執行完整停止。這是一項啟用先決條件，而非自動相容模式。

舊版 `project/deployed/app` 命名空間在單一節點上仍僅支援每個專案一個來源堆疊。在同一節點上並行執行多個來源堆疊，需要使用 [G09](./release-readiness.md) 中的標準配置模型（canonical allocation model）；在此之前，發生衝突時將會遭到拒絕。部署目的地會在遠端作業開始前以持久化方式記錄。停止作業會將該日誌與目前的宣告合併，並在控制器重新啟動後仍保留已移除的目的地；唯有在收到所有回執且日誌修訂版相符後，才會清除相關義務。即使將遠端宣告變更為本機宣告，也不會抹除遠端義務。在此日誌機制存在之前所進行的部署，需要一份經過稽核的初始清冊；無法取得的歷史來源會維持為明確的缺口（gaps）。每個參與節點上的 Docker 清冊都必須可讀取；無法存取的 Docker daemon 不會被解讀為空清冊。這些邊界會讓完整生命週期閘道維持開啟狀態，直到配置遷移與機群驗收（fleet acceptance）通過為止。
