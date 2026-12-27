---
sidebar_position: 5
id: "zh-tw/omnitron/orchestrator"
slug: "/zh-tw/docs/omnitron/orchestrator"
title: "編排器"
description: "個別應用程式的啟動管線 — 引導載入、分叉行程、監看與交接。"
locale: "zh-tw"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# 編排器 {#orchestrator}

編排器（Orchestrator）是守護行程針對個別應用程式的啟動管線。守護行程決定**何時**啟動應用程式；編排器則負責**如何**啟動——定位引導程式、視需要編譯 TypeScript、解析相依性、分叉出正確的子行程、串接 DI、在開發模式中掛載檔案監看器、監管崩潰狀況，並乾淨地進行拆解（tear down）。

已根據 `src/orchestrator/` 驗證：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 頂層服務
- `app-handle.ts` — 個別應用程式的監管狀態
- `bootstrap-loader.ts` — 定位並載入 bootstrap.{js,ts}
- `bootstrap-process.ts` — 個別應用程式的引導進入點（經典模式）
- `module-worker-process.ts` — 個別行程進入點（工作行程模式）
- `classic-launcher.ts` — 分叉經典模式的引導程式
- `ts-compiler.ts` — JIT TypeScript 編譯
- `file-watcher.ts` — 開發模式熱重載
- `dependency-resolver.ts` — 依拓撲順序排列啟動順序
- `service-router.ts` — 導向應用程式的 RPC 路由
- `process-janitor.ts` — 孤立行程與殭屍行程回收
- `build-service.ts` — 正式環境打包檔／tarball
:::

## 兩種啟動模式 {#two-launch-modes}

編排器支援兩種截然不同的應用程式啟動形態。模式取決於應用程式的 `defineSystem(...)` 結構與 `bootstrap.{js,ts}` 的匯出內容。

### 經典模式 {#classic-mode}

單一子行程端對端執行應用程式的 `bootstrap.{js,ts}`。該引導程式負責建立每個 `Application`、每個 `@Module`，以及任何內部的子行程管理。

| 特性 | 行為 |
| ---- | ---- |
| 分叉數 | 每個應用程式 1 個 |
| 記憶體 | 所有 Titan 模組位於單一行程內 |
| 啟動時間 | 較高——載入所有內容 |
| 使用情境 | 舊版應用程式、單體式架構服務 |
| 崩潰語意 | 整個應用程式層級；整個引導程式終止，由守護行程重新啟動 |

### 模組工作行程模式（新應用程式預設） {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` 中宣告的每個 `IProcessEntry` 對應一個子行程。每個子行程**僅**匯入該行程的模組檔案，並直接執行 `Application.create(module)`。

| 特性 | 行為 |
| ---- | ---- |
| 分叉數 | N — 每個 `IProcessEntry`（× `instances`）對應一個 |
| 記憶體 | 單一行程最小化——僅包含該模組所使用的內容 |
| 啟動時間 | 單一行程較低；總時間可能相近但可平行化處理 |
| 使用情境 | 現代化多行程應用程式、工作行程集區、隔離需求 |
| 崩潰語意 | 個別行程層級；守護行程僅重新啟動失敗的行程 |

編排器會根據引導程式匯出的是包含 `processes: [...]` 的 `defineSystem()` 結果（模組工作行程模式），或是傳統單一應用程式模組（經典模式），自動選擇模式。

## 應用程式控制代碼 {#app-handle}

`AppHandle` 是保存在編排器內部、針對個別應用程式的監管記錄。它包含：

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

每個應用程式對應一個 `AppHandle`。該控制代碼在重新啟動後仍會保留；`childProcess` / `supervisor` 參照則會在每次重新啟動時替換。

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

就緒交握（ready handshake）是強制性的——在至少有一個子行程回報就緒之前，守護行程不會將應用程式視為「執行中」。

## 引導載入器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

定位並載入應用程式的引導模組。解析順序如下：

1. 來自 `IEcosystemAppEntry.bootstrap` 的明確路徑。
2. `<cwd>/dist/bootstrap.js`（正式環境建置）。
3. `<cwd>/src/bootstrap.ts`（開發模式——需要 TS 編譯器）。

當來源為 TypeScript 時，會經由內嵌的 TS 編譯器處理；當來源已是編譯好的 JS 時，則直接進行 `import`。

## TS 編譯器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣告讀取器會使用 esbuild 編譯 TypeScript 引導定義，讓原生 Node 在啟動工作行程之前就能檢查最新的拓撲結構。宣告讀取、工作行程建置以及監看重編共用 `runtime-package-resolution.ts`：

- TypeScript 工作區相依套件會連同其相對匯入、裝飾器（decorators）與建構函式參數屬性一併編譯，且支援僅限 ESM 的套件匯出（ESM-only package exports）。
- 已編譯的 SDK 與登錄檔（registry）套件會保持為外部參照（external），保留其已安裝的模組與 DI 身分識別。每個匯入都會保留從其原始套件選取的相依性，包括程式庫的私有相依套件版本。
- 外部路徑係相對於**實體輸出目錄**。已註冊的專案可能是目錄符號連結（symlink）；Node 在匯入輸出結果時會解析該符號連結。若使用其詞彙深度（lexical depth）將會產生無效的相依性路徑。ESM 路徑也會透過 URL 編碼保留空格、`#` 與 `%`。

請透過開發堆疊的已註冊路徑（包含任何符號連結）進行驗證，而非僅透過實體檢出目錄。驗證項目應包含首次啟動、修改共享程式庫以觸發監看重編，以及停用監看後的全新手動重新啟動。這可確認其與常駐擁有者（resident owner）採用相同的編譯原則。

> 此模組已標記為 `@deprecated`——已由預先打包每個進入點的 `BuildService` 取代。目前保留僅作為 bootstrap-loader 的備援機制與 classic-launcher 的相容性支援。

| 行為 | 觸發時機 |
| ---- | -------- |
| 全新編譯 | 冷啟動；快取未命中（依來源檔案 `mtime` 判斷） |
| 重用快取輸出 | 來源檔案 `mtime` 自上次編譯後未變更 |
| 編譯錯誤 | 擲出例外——直接傳回給呼叫端 |
| 來源對應表（Source maps） | 不輸出（`sourcemap: false`） |
| 輸出位置 | 位於來源檔案旁，命名為 `<name>.omnitron-compiled.mjs`（已加入 gitignore），在守護行程路徑匯入後即解除連結——無全域快取目錄 |

## 相依性解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

讀取各行程 `topology` 宣告（`expose` / `access`）所隱含的拓撲圖，並計算啟動順序，使**提供者（providers）**先於**消費者（consumers）**啟動：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

宣告 `topology: { access: ['SomeService'] }` 的行程，會等待在 `SomeService` 上宣告 `topology: { expose: true }` 的行程進入就緒狀態。啟動時會偵測循環相依並回報為設定錯誤。

## 服務路由器 — `service-router.ts` {#service-router--service-routerts}

在編排器與個別應用程式行程之間路由 RPC 呼叫。當守護行程的 `exec({name, service, method, args})` 抵達時，路由器會：

1. 依應用程式名稱查詢 `AppHandle`。
2. 在應用程式內找出託管該請求服務的行程（透過已探索的服務對應表）。
3. 透過該行程的 Netron 傳輸層代理呼叫。
4. 回傳結果。

對於集區模式（`instances > 1`），路由器會透過 PM 集區的 `execute()` 進行派送，並採用二選一冪次法則（power-of-two-choices，P2C）原則在各個執行個體間進行負載平衡。

## 檔案監看器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在開發模式（或應用程式啟用 `watch` 時），編排器會為每個應用程式執行一個基於 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）建置的 `FileWatcher`。當檔案發生變更時：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

啟發式規則：

- **引導模式（Bootstrap-mode）應用程式會完全略過 `fs.watch`。** 其匯入圖由 `BuildService`（esbuild `context.watch`）精準監看，該服務清楚知道哪些檔案會影響打包結果——若在此之上同時對同一目錄樹執行 `fs.watch`，會產生重複且錯開的重新啟動觸發（這是造成開發模式重新啟動風暴的主要原因）。
- **經典模式／非引導模式應用程式**會使用 `fs.watch` 監看器，在變更發生時先進行防彈跳（debounce），再呼叫 `restartApp`。
- 若遺失監看目錄，系統會以 **error** 等級記錄（否則熱重載會靜默失效），而非僅記錄為 warn。

預設防彈跳時間為 **300 ms**，可透過各應用程式的 `watch` 設定覆寫；編輯器儲存檔案時常會產生多個事件，因此監看器會將同一時間視窗內的突發事件合併為單一次重新啟動。

## 經典啟動器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

分叉執行 `bootstrap-process.js`（一個輕量包裝層）並等待就緒交握。負責管理：

- 用於日誌收集的 stdio 管線導向。
- 訊號轉發（`SIGTERM` → 子行程）。
- 透過結束代碼（exit-code）觀測進行崩潰偵測。
- 個別應用程式的崩潰重啟退避（backoff）計時器。

## 模組工作行程進入點 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

由 PM 工作行程執行時期為每個基於模組的拓撲項目（每個 `IProcessEntry` 一個）實例化的通用 `@Process` 相容類別。編排器透過 PM `ProcessSupervisor` 串接這些類別，而非直接分叉此檔案。每個工作行程會：

1. 透過 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` + `processName`。
2. 載入引導定義以尋找相符的 `IProcessEntry`。
3. 匯入該行程的 `module` 檔案。
4. 在模組的中繼資料中探索標記了 `@Service` 裝飾器的提供者。
5. 使用該項目的模組建立一個 Titan `Application`。
6. 執行生命週期（`onInit` → `onStart`）。
7. 透過 Netron RPC 公開該服務的方法並回報就緒。

一項關鍵的不變條件（invariant）：子行程僅匯入 `IProcessEntry.module` 中宣告的**單一模組檔案**，而非整個引導程式——因此擁有 10 個行程的應用程式會載入 10 個互不相交的程式碼子集。

## Titan 身分識別與已安裝應用程式路徑 {#titan-identity-and-installed-application-paths}

應用程式與其引導配接器（bootstrap adapter）必須解析至同一個實體 Titan 安裝目錄。即使版本相同，兩份獨立安裝的複本仍會匯出不同的 `Container` 類別。若相依性注入回報身分識別不符，請在啟動診斷中檢查兩者路徑，並還原應用程式的凍結（frozen）安裝狀態。

耦合模式（coupled）與常駐模式（resident）守護行程皆會從應用程式目前的相依套件中解析配接器。每個應用程式世代只會執行一次全新讀取器，因此單一行程與集區工作行程會共用所選的配接器。受損的配接器或不同的 Titan 安裝會導致無法啟動。當僅安裝 Titan 時，應用程式可使用能解析至該相同 Titan 的擁有者配接器（owner adapter）。

耦合模式也接受未安裝亦未宣告任何框架套件的純引導程式。在此情況下，守護行程會提供自身的配接器。

此行為在 `omnitron status --json` 與共享守護行程狀態 API 的 `execution.ownerCapabilities` 中，宣告為擁有者能力 `applicationRuntimeResolution: 1`。較舊的擁有者可能會在應用程式重新啟動之間保留 Node 套件的解析快取。在此情況下，若於相同的絕對引導路徑下替換 `node_modules`，可能會導致先前版本的配接器對新應用程式執行啟動。僅更新後端並不會更新擁有者的解析器。請還原先前一致的應用程式 SDK，或搭配應用程式暫停與回復（rollback）機制來準備經過驗證的擁有者轉換。

針對開發環境的 SDK 更新，請僅暫停受影響的原始碼監看器與應用程式，執行一般的凍結相依套件安裝，然後透過 Omnitron 重新啟動這些應用程式以重建其進入點。請保留其他專案的監看器選取狀態，並在還原原始選取狀態前先驗證就緒狀態。驗證作業必須在單一常駐擁有者下實際測試升級與回復流程；在全新 shell 中成功匯入並無法涵蓋其快取解析歷史記錄。

針對已安裝的應用程式，請將每個程式碼修訂版本與其相依套件存放在獨立的實體目錄中，並保留專案的註冊與狀態路徑。透過現有擁有者驗證新版本的啟動、重複一般應用程式啟動流程，並測試返回先前安裝版本的回復作業。當排程工作會啟動其自身的直譯器時，請另外檢查工作指令。一般的本機開發堆疊則會直接執行其工作樹（working tree）。

## 程序清理程式 — `process-janitor.ts` {#process-janitor--process-janitorts}

在背景定期掃描並回收下列程序：

- **孤兒程序（Orphans）** — `AppHandle` 已不復存在的子程序（例如背景服務在產生程序途中遭強制終止）。
- **殭屍程序（Zombies）** — 已結束但結束狀態尚未被回收的子程序。

此清理程式會定期執行，且不會過度激進而誤殺合法的子程序。有了這個機制，即使背景服務重新啟動，也不會留下孤兒子程序 PID 洩漏的問題。

## 建置服務 — `build-service.ts` {#build-service--build-servicets}

透過 esbuild 將每個程序進入點預先打包至應用程式的 `.omnitron-build/` 目錄，讓背景服務只需匯入單一編譯後的 `bootstrap.js`，而不必在每次啟動時重新編譯原始碼。這是執行時期的打包路徑；它同時也驅動了用於 bootstrap 模式熱重載的 esbuild 匯入圖監看器。

> `omnitron deploy build <app>` 所產生的部署用 **tarball** 則屬於另一條路徑：它會經過 `ArtifactBuilder`（`src/project/artifact-builder.ts`），執行應用程式的 `pnpm build`、解析工作區相依套件，並寫入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 會回報產物路徑、版本、大小與校驗碼。

## 重載語意 {#reload-semantics}

`omnitron reload <app>` 會觸發**優雅（graceful）**重新啟動：

- 在 **module-worker 模式**下：工作程序會逐一輪替；集區大小在過程中維持不變；不會遺失任何請求。
- 在 **classic 模式**下：系統會並行分叉（fork）出一個新的 bootstrap 程序；對舊程序發送排空訊號（`SIGTERM`），待新程序回報就緒後即接管服務。

重載（reload）與重新啟動（restart）不同：重新啟動會先停止所有程序，造成一段停機空窗期；而重載則會在整個過程中保持服務容量在線。

## 監看控制（維運人員 API） {#watch-control-operator-api}

`OmnitronDaemon` 服務公開了以下方法：

| 方法                                      | 效果                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | 開始監看指定的應用程式（若省略則監看全部）            |
| `disableWatch()`                          | 停止所有檔案監看器                                    |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`              |

CLI 透過 `omnitron up` 上的 `--no-watch` 旗標隱含提供這些功能——在執行時期，您可以不經重新啟動即切換監看狀態。

## 單一應用程式可觀測性 {#per-app-observability}

每個啟動的應用程式都會回報下列資訊：

- **stdio 日誌** → 由背景服務的日誌收集服務擷取。
- **程序指標** → 由背景服務進行取樣。工作節點（worker）的取樣資料會透過經過驗證的複寫寄件匣（replication outbox）傳送至控制器。
- **健康狀態探測** → 由背景服務的健康狀態排程器主動拉取。
- **就緒／關閉** → 透過分叉（fork）通道進行的 IPC 交握。

協調器（Orchestrator）會對每個分叉程序進行檢測插樁（instrument），因此這些訊號都是自動產生的——除了載入 `titan-health` / `titan-metrics` 模組之外，應用程式無須明確接線任何設定。

## 故障復原 {#failure-recovery}

| 症狀                               | 協調器回應                                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| 子程序以非零狀態結束               | 套用重新啟動策略；退避等待；持久化 `restarts++`                |
| 子程序在就緒交握時逾時             | 視為啟動失敗；退避等待；最多重試 `maxRestarts` 次              |
| 容器身分不符                       | 呈現錯誤；將應用程式標記為 `crashed`；不自動重試               |
| TS 編譯錯誤                        | 呈現錯誤；若為開發模式，監看器會在下次存檔時重新嘗試           |
| 找不到 bootstrap 模組              | 標記為 `crashed`；呈現來自載入器的錯誤                         |
| 清理程式發現孤兒程序               | 對孤兒程序發送 `SIGKILL`；記錄日誌                             |

## 反模式 {#anti-patterns}

- **在 classic 模式下使用包含大量 `@Module` 的單一龐大 bootstrap。**
  這會將所有內容載入同一個程序中。建議改用 module-worker 模式，依關注點各自獨立為單一程序。
- **直接修改背景服務狀態資料庫以移除已當機的應用程式。** 請使用 `omnitron stop project/stack/app` 來處理受影響的應用程式。
- **在正式環境啟用檔案監看器。** 這會浪費 CPU 資源，並有在推送設定時意外觸發正式環境熱重載的風險。正式環境生態系統應設定 `watch.enabled: false`。
- **循環拓樸宣告。** 相依性解析器會偵測循環並拒絕啟動。請進行重構以打破循環（常見做法是引入一個雙方共同匯入的共用介面模組）。
- **在單一應用程式中混用 classic 與 worker 模式。** 請擇一使用。協調器可以並行執行兩種模式，但僅限於跨應用程式的情況——在單一應用程式內部，模式是全域套用的。

## 停止確認機制 {#stop-acknowledgements}

應用程式唯有在其監管器（supervisor）、classic 程序群組與拓樸集區皆確認終止後，才會被標記為 `stopped`。失敗的集區會保留其控制代碼以供復原。classic 啟動器使用 Titan 的程序終止輔助函式；僅發送訊號或等待逾時並不能視為成功停止。

基礎架構拆解（teardown）會回報失敗的容器，並保留堆疊擁有權與連接埠保留，直到移除成功為止。Xec Docker 轉接器會將名稱解析為不可變的容器 ID，並在移除後驗證該容器已不存在。若發生名稱遭替換、背景服務無法使用或請求遭拒等情況，皆視為明確失敗。

Xec Docker 轉接器會保留所請求的停止寬限期，並預留傳輸確認所需的時間。若期限屆滿，則結果屬於未知狀態。在重試或上報問題之前，請先依據原始 ID 檢查該容器。

RPC 服務撤回也是確認流程的一部分。若撤回失敗，系統會保留其路由器以便重試，同時程序終止仍會繼續執行。已銷毀的集區會拒絕延遲抵達的背景產生（spawn）請求；銷毀屬於終局狀態。

擁有者會為每個專案／堆疊儲存一份 FULL 持久性（FULL-durability）的 SQLite 圍籬（fence）。該圍籬會將停止操作繫結至確切的控制代碼世代（handle generation）與操作身分。自動恢復無法清除刻意執行的停止動作。有關控制器／節點回執、推出先決條件及剩餘配置限制，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [背景服務](./daemon.md) — 呼叫協調器的元件
- [架構](./architecture.md) — 協調器在整體中的定位
- [titan-pm](../titan/modules/pm.mdx) — 協調器所建構於其上的程序管理器
- [服務參考](./services-reference.md) — 透過服務路由器路由的 `OmnitronDaemon.exec`
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
