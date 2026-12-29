---
sidebar_position: 5
id: "zh-tw/omnitron/orchestrator"
slug: "/zh-tw/docs/omnitron/orchestrator"
title: "協調器"
description: "每個應用程式的啟動管線 — 引導、分叉程序、監看與交接。"
locale: "zh-tw"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# 協調器 {#orchestrator}

協調器（Orchestrator）是常駐程式中負責每個應用程式的啟動管線。常駐程式決定**何時**啟動應用程式；協調器則負責**如何**啟動 — 定位 bootstrap、視需要編譯 TypeScript、解析相依性、分叉出正確的子程序、串接 DI、在開發模式中掛載檔案監看器、監督崩潰狀況，並乾淨地進行拆解。

已對照 `src/orchestrator/` 驗證：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 頂層服務
- `app-handle.ts` — 每個應用程式的監督器狀態
- `bootstrap-loader.ts` — 定位並載入 bootstrap.{js,ts}
- `bootstrap-process.ts` — 每個應用程式的 bootstrap 進入點（傳統模式）
- `module-worker-process.ts` — 每個程序的進入點（worker 模式）
- `classic-launcher.ts` — 分叉傳統模式的 bootstrap
- `ts-compiler.ts` — 即時（JIT）TypeScript 編譯
- `file-watcher.ts` — 開發模式熱重載
- `dependency-resolver.ts` — 依拓撲決定啟動順序
- `service-router.ts` — 導向應用程式的 RPC 路由
- `process-janitor.ts` — 回收孤兒程序與殭屍程序
- `build-service.ts` — 正式環境打包檔案 / tarball
:::

## 兩種啟動模式 {#two-launch-modes}

協調器支援兩種截然不同的應用程式啟動形式。模式的選擇嚴格依據 `IEcosystemAppEntry` 的宣告：設定了 `bootstrap` 的項目會以 **bootstrap（module-worker）模式**執行，而設定了 `script` 的項目則會以**傳統模式**執行。

### 傳統模式 {#classic-mode}

單一子程序會在獨立分離的程序群組中直接執行該項目的 `script` 檔案。該進入點負責建立所有的 `Application`、所有的 `@Module`，以及任何內部的子程序管理。

| 特性                           | 行為                                               |
| ------------------------------ | -------------------------------------------------- |
| 分叉（Fork）數量               | 每個應用程式 1 個                                  |
| 記憶體                         | 所有 Titan 模組都在同一個程序中                    |
| 啟動時間                       | 較高 — 會載入所有內容                              |
| 使用情境                       | 舊有應用程式、單體架構（monolith）風格的服務       |
| 崩潰語意                       | 整個應用程式層級；整個程序終止，常駐程式會重新啟動它 |

### 模組 Worker 模式（新應用程式預設） {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` 中所宣告的每個 `IProcessEntry` 對應一個子程序。每個子程序**僅**匯入該程序的模組檔案，並直接執行 `Application.create(module)`。

| 特性                           | 行為                                                            |
| ------------------------------ | --------------------------------------------------------------- |
| 分叉（Fork）數量               | N 個 — 每個 `IProcessEntry` 一個（× `instances`）               |
| 記憶體                         | 每個程序維持最小量 — 僅包含該模組所使用的部分                   |
| 啟動時間                       | 每個程序較低；總時間可能相近，但可平行化                        |
| 使用情境                       | 現代多程序應用程式、worker 集區、隔離需求                       |
| 崩潰語意                       | 單一程序層級；常駐程式僅重新啟動失敗的程序                      |

在 `IEcosystemAppEntry` 上設定 `bootstrap` 可使用模組 Worker 模式（搭配 `processes: [...]` 的 `defineSystem`），或設定 `script` 以使用傳統單程序模式。

## 應用程式控制代碼 {#app-handle}

`AppHandle` 是保存在協調器內部的每個應用程式監督器記錄。它包含：

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

每個應用程式對應一個 `AppHandle`。該控制代碼在重新啟動後依然保留；每次重新啟動時會替換其中的 `childProcess` / `supervisor` 參照。

## 啟動管線 {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

就緒交握（ready handshake）是強制性的 — 在至少有一個子程序回報就緒之前，常駐程式不會將該應用程式視為「執行中（running）」。

## Bootstrap 載入器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

載入宣告於 `IEcosystemAppEntry.bootstrap` 上的明確 `bootstrapPath`。在正式環境中，當 `bootstrapPath` 指向 `/src/<rel>.ts` 且對應的 `/dist/<rel>.js` 建置輸出存在時，`bootstrap-loader.ts` 會自動對應到該已編譯檔案（`toCompiledPath()`）；它不會自動探索未宣告的 `<cwd>/dist/bootstrap.js` 或 `<cwd>/src/bootstrap.ts` 檔案。

當解析出的檔案為 TypeScript 時，會透過內嵌的 TS 編譯器進行處理；當它已經是編譯後的 JS 時，則直接執行 `import`。

## TS 編譯器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣告讀取器會使用 esbuild 編譯 TypeScript bootstrap 定義，使純 Node 在啟動 worker 之前就能檢查最新的拓撲結構。宣告讀取、worker 建置與監看重建共用 `runtime-package-resolution.ts`：

- TypeScript 工作區相依套件會連同其相對匯入、裝飾器與建構子參數屬性一起編譯。僅支援 ESM 的套件匯出也能正常運作。
- 已編譯的 SDK 與登錄檔（registry）套件會保持為外部相依，以保留其已安裝的模組與 DI 身分識別。每個匯入都會保留從其原始套件選取的相依項目，包括函式庫的私有相依版本。
- 外部路徑是相對於**實體輸出目錄**計算的。已註冊的專案可能是目錄符號連結；Node 在匯入輸出時會解析該符號連結。若改用詞法深度，將會產生無效的相依路徑。ESM 路徑也會透過 URL 編碼保留空格、`#` 與 `%`。

請透過開發堆疊的已註冊路徑（包含任何符號連結）進行驗證，而非僅透過實體 checkout 目錄驗證。請驗證初次啟動、觸發監看重建的共享函式庫編輯，以及停用監看後的全新手動重啟。這會檢查與常駐擁有者所使用相同的編譯原則。

> 此模組已標記為 `@deprecated` — 已由預先打包所有進入點的 `BuildService` 取代。保留它是為了作為 bootstrap-loader 的備援方案及維持 classic-launcher 的相容性。

| 行為                               | 時機                                          |
| ---------------------------------- | --------------------------------------------- |
| 全新編譯                           | 冷啟動；快取未命中（依據來源檔案 mtime）      |
| 重複使用快取輸出                   | 來源檔案 `mtime` 自上次編譯後未變更           |
| 編譯錯誤                           | 拋出例外 — 傳遞回呼叫端                       |
| Source map                         | 不產生（`sourcemap: false`）                  |
| 輸出位置                           | 位於來源檔案旁，命名為 `<name>.omnitron-compiled.mjs`（已加入 gitignore），在常駐程式路徑中匯入後即解除連結 — 不使用全域快取目錄 |

## 相依性解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

讀取由每個程序的 `topology` 宣告（`expose` / `access`）所隱含的拓撲圖，並計算啟動順序，使**提供者（provider）**在**消費者（consumer）**之前啟動：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

宣告 `topology: { access: ['SomeService'] }` 的程序，會等待對 `SomeService` 宣告 `topology: { expose: true }` 的程序就緒。系統會在啟動時偵測循環相依並將其回報為組態錯誤。

## 服務路由器 — `service-router.ts` {#service-router--service-routerts}

在協調器與個別應用程式程序之間路由 RPC 呼叫。當常駐程式的 `exec({name, service, method, args})` 抵達時，路由器會：

1. 依據應用程式名稱查詢 `AppHandle`。
2. 在該應用程式內找出託管所請求服務的程序（透過已探索的服務對應表）。
3. 透過該程序的 Netron 傳輸層代理轉發呼叫。
4. 回傳結果。

對於集區模式（`instances > 1`），路由器會透過 PM 集區的 `execute()` 進行派送，該方法採用二選一（power-of-two-choices，P2C）原則在各個實例之間進行負載平衡。

## 檔案監看器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在開發模式（或啟用應用程式的 `watch` 時），協調器會為每個應用程式執行一個建構於 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）之上的 `FileWatcher`。當檔案變更時：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

運作機制：

- **Bootstrap 模式應用程式會完全略過 `fs.watch`。** 其匯入圖由 `BuildService`（esbuild `context.watch`）精確監看，它確切知道哪些檔案參與了打包 — 若在此之上同時對同一目錄樹執行 `fs.watch`，會產生重複且交錯的重啟觸發（這是開發模式重啟風暴的主因）。
- **傳統 / 非 bootstrap 應用程式**會啟用 `fs.watch` 監看器，在變更發生時先進行防抖（debounce），然後呼叫 `restartApp`。
- 找不到監看目錄時會以 **error** 層級記錄（否則熱重載會靜默失效），而非 warn。

預設的防抖時間為 **300 ms**，可透過各應用程式的 `watch` 組態覆寫；編輯器存檔通常會產生多個事件，因此監看器會將單一時間視窗內的突發事件合併為一次重啟。

## 傳統啟動器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

在獨立分離的程序群組中直接分叉 `entry.script`（透過 esbuild 編譯 `.ts`，並以 `tsx` 作為備援），並等待其就緒。負責管理：

- 用於收集日誌的 stdio 管線導向。
- 訊號轉發（`SIGTERM` → 子程序）。
- 透過觀察結束代碼偵測崩潰。
- 每個應用程式的崩潰重啟退避計時器。

## 模組 Worker 進入點 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM worker 執行時期為每個以模組為基礎的拓撲項目（每個 `IProcessEntry` 一個）實例化的通用 `@Process` 相容類別。協調器是透過 PM 的 `ProcessSupervisor` 來串接這些類別，而非直接分叉此檔案。每個 worker 會：

1. 透過 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` + `processName`。
2. 載入 bootstrap 定義以找出相符的 `IProcessEntry`。
3. 匯入該程序的 `module` 檔案。
4. 在模組的中繼資料中探索帶有 `@Service` 裝飾器的提供者。
5. 使用該項目的模組建立一個 Titan `Application`。
6. 執行生命週期（`onInit` → `onStart`）。
7. 透過 Netron RPC 公開該服務的方法並回報就緒。

一項關鍵的不變條件：子程序僅匯入宣告於 `IProcessEntry.module` 中的**單一模組檔案** — 而非整個 bootstrap — 因此擁有 10 個程序的應用程式會載入 10 個互不相交的程式碼子集。

## Titan 身分識別與已安裝應用程式路徑 {#titan-identity-and-installed-application-paths}

應用程式與其引導配接器（bootstrap adapter）必須解析至同一個實體 Titan 安裝位置。即使是同一版本的兩份複本，也會匯出不同的 `Container` 類別。如果相依性注入回報身分識別不符，請在啟動診斷資訊中檢查這兩個路徑，並還原應用程式的凍結安裝（frozen installation）。

耦合模式與常駐模式守護程序都會從應用程式目前的相依性解析配接器。每個應用程式世代（generation）都會執行一次新的讀取器，因此單一處理程序與集區背景工作（pool workers）會共用所選定的配接器。配接器受損或指向不同的 Titan 安裝位置皆會阻止啟動。當僅安裝 Titan 時，應用程式可以使用解析至該相同 Titan 的擁有者配接器（owner adapter）。

耦合模式也接受未安裝亦未宣告任何框架套件的純引導程式（plain bootstrap）。在此情況下，守護程序會提供自身的配接器。

此行為會通告為擁有者能力 `applicationRuntimeResolution: 1`，並由 `omnitron status --json` 與共用的守護程序狀態 API 在 `execution.ownerCapabilities` 中回報。較舊的擁有者可能會在應用程式重新啟動之間保留 Node 套件解析結果。若在相同的絕對引導路徑下替換 `node_modules`，就可能導致以先前的配接器來啟動新版應用程式。僅更新後端並不會更新擁有者的解析器。請還原先前的相容應用程式 SDK，或透過應用程式暫停與復原機制準備經過驗證的擁有者轉換。

進行開發 SDK 更新時，請僅暫停受影響的原始碼監看器與應用程式，執行正常的凍結相依性安裝，然後透過 Omnitron 重新啟動這些應用程式以重建其進入點。請保留其他專案的監看器選取狀態，並在還原原始選取狀態前驗證就緒狀態（readiness）。驗證作業必須在同一個常駐擁有者下測試升級與復原；從全新 Shell 成功匯入並不涵蓋其快取的解析歷史紀錄。

對於已安裝的應用程式，請將每個程式碼修訂版本及其相依性保留在各自獨立的實體目錄中，並保留專案的註冊與狀態路徑。透過現有擁有者驗證新版本的啟動、重複一般的應用程式啟動流程，並測試切回先前的安裝版本。當排程工作（scheduled job）自行啟動直譯器時，請分開檢查工作命令。一般的本機開發堆疊則會直接執行其工作樹（working tree）。

## 處理程序清理器 — `process-janitor.ts` {#process-janitor--process-janitorts}

在背景定期掃描並回收下列項目：

- **孤兒處理程序（Orphans）** — 其 `AppHandle` 已不存在的子處理程序（例如守護程序在建立過程中遭強制終止）。
- **殭屍處理程序（Zombies）** — 已結束但尚未回收結束狀態的子處理程序。

此清理器會定期執行，但絕不會過度積極而誤殺正常的子處理程序。清理器的存在確保守護程序重新啟動後不會遺留孤兒子處理程序 PID 造成資源洩漏。

## 建置服務 — `build-service.ts` {#build-service--build-servicets}

透過 esbuild 將每個處理程序進入點預先打包至應用程式的 `.omnitron-build/` 目錄中，使守護程序只需匯入單一編譯後的 `bootstrap.js`，而不必在每次啟動時重新編譯原始碼。這是執行時期打包路徑；它同時也驅動用於引導模式（bootstrap-mode）熱重載的 esbuild 匯入圖監看器。

> 用於 `omnitron deploy build <app>` 的部署 **tarball** 屬於另一條路徑：它會經過 `ArtifactBuilder`（`src/project/artifact-builder.ts`），執行應用程式的 `pnpm build`、解析工作區相依性，並寫入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 會回報產物路徑、版本、大小與總和檢查碼（checksum）。

## 重載語意 {#reload-semantics}

`omnitron reload <app>` 會在支援的模式下觸發滾動式重載：

- 在 **模組背景工作模式（module-worker mode）**下：`ProcessSupervisor.restartChild()` 會依序重新啟動每個宣告的子處理程序。多執行個體集區（`instances > 1`）會在準備好替換背景工作的同時排空現有背景工作；單一執行個體子處理程序則會先停止再重新啟動，期間會有短暫間隔。
- 在 **傳統模式（classic mode）**下（或任何沒有監督器的應用程式）：會直接退回使用 `restartApp(name)`（先停止再啟動——不會並行建立新分支處理程序）。

（在 `omnitron reload` 中省略 `<app>` 會呼叫 `restartAll()`。）

## 監看控制（操作員 API） {#watch-control-operator-api}

`OmnitronDaemon` 服務公開了下列方法：

| 方法                                    | 效果                                                |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | 開始監看列出的應用程式（若省略則監看全部）→ `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | 停止所有檔案監看器                                |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`，其中每個項目包含 `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 檢視、暫停或恢復個別應用程式的原始碼監看，並傳回確認回條（receipt） |

CLI 會透過 `omnitron up` 上的 `--no-watch` 旗標隱含提供這些控制選項——在執行時期即可切換，無需重新啟動。

## 個別應用程式的可觀測性 {#per-app-observability}

每個已啟動的應用程式都會回報：

- **stdio 日誌** → 由守護程序的日誌收集服務擷取。
- **處理程序指標**由守護程序進行取樣。背景工作節點的樣本會透過經過驗證的複寫寄件匣（replication outbox）送達控制器。
- **健康狀態探測（Health probes）** → 由守護程序的健康狀態排程器拉取。
- **就緒 / 關機** → 透過 fork 通道上的 IPC 交握傳遞。

協調器會為每個 fork 植入檢測（instrument），因此這些訊號皆為自動產生——應用程式除了載入 `titan-health` / `titan-metrics` 模組之外，無需明確串接任何設定。

## 故障復原 {#failure-recovery}

| 症狀                            | 協調器回應                                          |
| ---------------------------------- | -------------------------------------------------------------- |
| 子處理程序以非零代碼結束               | 套用重新啟動原則；進行退避（backoff）；持久化 `restarts++`           |
| 子處理程序在就緒交握時逾時 | 視為啟動失敗；進行退避；重試最多 `maxRestarts` 次     |
| 容器身分識別不符        | 顯示錯誤；將應用程式標記為 `crashed`；不進行自動重試              |
| TS 編譯錯誤                   | 顯示錯誤；若為開發模式，監看器會在下次儲存檔案時重新嘗試 |
| 找不到引導模組         | 標記為 `crashed`；顯示來自載入器的錯誤                  |
| 清理器發現孤兒處理程序               | 對孤兒處理程序發送 `SIGKILL`；記錄日誌                                      |

## 反模式 {#anti-patterns}

- **在傳統模式下將大量 `@Module` 塞入單一龐大的引導程式中。**
  這會將所有內容載入同一個處理程序。建議改用模組背景工作模式，依關注點切分為一個處理程序對應一個職責。
- **直接修改守護程序狀態資料庫以移除當機的應用程式。** 請改用
  `omnitron stop project/stack/app` 來處理受影響的應用程式。
- **在正式環境啟用檔案監看器。** 這會浪費 CPU 資源，並有在推送設定時意外觸發正式環境熱重載的風險。正式環境生態系統應在堆疊或應用程式項目上設定 `watch: false`（或使用 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` 啟動守護程序）。
- **循環拓撲宣告。** 相依性解析器會偵測循環並拒絕啟動。請重構以打破循環（常見做法：引入一個供雙方匯入的共用介面模組）。
- **在同一個應用程式中混用傳統模式與背景工作模式。** 請擇一使用。協調器可以並行執行兩種模式，但僅限跨不同應用程式——在單一應用程式內部，模式是全域性的。

## 停止確認 {#stop-acknowledgements}

唯有在應用程式的監督器、傳統處理程序群組與拓撲集區皆確認終止後，應用程式才會被標記為 `stopped`。失敗的集區會保留其控制代碼（handle）以便復原。傳統啟動器使用 Titan 的處理程序終止輔助程式；僅發送訊號或等待逾時並不會被視為成功停止。

基礎設施拆解（teardown）會回報失敗的容器，並保留堆疊擁有權與連接埠保留設定，直到移除成功為止。Xec Docker 配接器會將名稱解析為不可變的容器 ID，並在移除後驗證其已不存在。名稱遭替換、守護程序無法使用或請求遭拒皆屬於明確的失敗。

Xec Docker 配接器會保留請求的停止寬限期，並預留傳輸確認的時間。若期限屆滿，則結果為未知。在重試或升級處理之前，請先依據其原始 ID 檢查該容器。

RPC 服務撤回也是確認流程的一部分。撤回失敗時會保留其路由器以便重試，同時處理程序終止仍會繼續執行。已銷毀的集區會拒絕延遲的背景產生請求；銷毀屬於終結狀態。

擁有者會為每個專案／堆疊儲存一份具備 FULL 持久性的 SQLite 圍欄（fence），將該停止作業繫結至確切的控制代碼世代與操作身分識別。自動恢復無法清除刻意執行的停止。請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)，以了解控制器／節點確認回條、推展先決條件以及剩餘配置限制。

## 延伸閱讀 {#see-also}

- [守護程序](./daemon.md) — 呼叫協調器的元件
- [架構](./architecture.md) — 協調器在整體架構中的定位
- [titan-pm](../titan/modules/pm.mdx) — 協調器所建構於其上的處理程序管理員
- [服務參考](./services-reference.md) — 透過服務路由器進行路由的 `OmnitronDaemon.exec`
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
