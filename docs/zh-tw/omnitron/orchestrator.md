---
sidebar_position: 5
id: "zh-tw/omnitron/orchestrator"
slug: "/zh-tw/docs/omnitron/orchestrator"
title: "編排器"
description: "每個應用程式的啟動管線 — 引導、分支建立、監看與交接。"
locale: "zh-tw"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# 編排器 {#orchestrator}

編排器是常駐程式（daemon）針對每個應用程式的啟動管線。常駐程式決定**何時**啟動應用程式；編排器則處理**如何**啟動——定位引導程式、視需要編譯 TypeScript、解析相依性、分支建立正確的子程序、連接相依性注入（DI）、在開發模式中附加檔案監看器、監控崩潰狀況，以及乾淨地終止程序。

已依據 `src/orchestrator/` 驗證：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 頂層服務
- `app-handle.ts` — 個別應用程式的監控狀態
- `bootstrap-loader.ts` — 定位並載入 bootstrap.{js,ts}
- `bootstrap-process.ts` — 個別應用程式引導進入點（經典模式）
- `module-worker-process.ts` — 個別程序進入點（工作程序模式）
- `classic-launcher.ts` — 分支建立經典模式引導程式
- `ts-compiler.ts` — 即時（JIT）TypeScript 編譯
- `file-watcher.ts` — 開發模式熱重載
- `dependency-resolver.ts` — 依拓撲排序啟動順序
- `service-router.ts` — 路由至應用程式的 RPC 呼叫
- `process-janitor.ts` — 孤兒與殭屍程序回收
- `build-service.ts` — 正式環境套件建置 / tarball 封裝
:::

## 兩種啟動模式 {#two-launch-modes}

編排器支援兩種截然不同的應用程式啟動形式。模式的選擇嚴格依據 `IEcosystemAppEntry` 的宣告：設定 `bootstrap` 的項目會以**引導（模組工作程序）模式**執行，而設定 `script` 的項目則以**經典模式**執行。

### 經典模式 {#classic-mode}

單一子程序會在獨立分離的程序群組中直接執行該項目的 `script` 檔案。該進入點負責建立每一個 `Application`、每一個 `@Module`，以及任何內部的子程序管理。

| 特性 | 行為 |
| ---- | ---- |
| 分支建立（Fork） | 每個應用程式 1 個 |
| 記憶體 | 所有 Titan 模組皆在同一個程序中 |
| 啟動時間 | 較高 — 載入所有內容 |
| 使用情境 | 傳統應用程式、單體架構風格的服務 |
| 崩潰語意 | 全應用程式層級；整個程序終止，常駐程式會重新啟動它 |

### 模組工作程序模式（新應用程式預設） {#module-worker-mode-default-for-new-apps}

針對 `defineSystem({processes: [...]})` 中宣告的每一個 `IProcessEntry` 建立一個子程序。每個子程序**僅**匯入該程序的模組檔案，並直接執行 `Application.create(module)`。

| 特性 | 行為 |
| ---- | ---- |
| 分支建立（Fork） | N 個 — 每個 `IProcessEntry` 各一個（× `instances`） |
| 記憶體 | 個別程序最小值 — 僅包含該模組所使用的部分 |
| 啟動時間 | 單一程序較低；總計可能相近但可平行化執行 |
| 使用情境 | 現代化多程序應用程式、工作程序池、隔離需求 |
| 崩潰語意 | 個別程序層級；常駐程式僅重新啟動失敗的程序 |

在 `IEcosystemAppEntry` 上設定 `bootstrap` 即可啟用模組工作程序模式（搭配 `processes: [...]` 的 `defineSystem`），或設定 `script` 以使用經典單一程序模式。

## 應用程式控制代碼 {#app-handle}

`AppHandle` 是保存於編排器內部的個別應用程式監控記錄。其承載內容包括：

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

每個應用程式對應一個 `AppHandle`。控制代碼會在重新啟動期間保留；每次重新啟動時僅會替換 `childProcess` / `supervisor` 參考。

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

就緒交握（ready handshake）是強制性的 — 在至少有一個子程序回報就緒之前，常駐程式不會將該應用程式視為「執行中」。

## 引導載入器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

載入宣告於 `IEcosystemAppEntry.bootstrap` 上的明確 `bootstrapPath`。在正式環境中，當 `bootstrapPath` 指向 `/src/<rel>.ts` 且對應的 `/dist/<rel>.js` 建置輸出存在時，`bootstrap-loader.ts` 會自動對應至該已編譯檔案（`toCompiledPath()`）；它不會自動探索未宣告的 `<cwd>/dist/bootstrap.js` 或 `<cwd>/src/bootstrap.ts` 檔案。

當解析後的檔案為 TypeScript 時，會經由內嵌的 TS 編譯器處理。當它已經是編譯後的 JS 時，則直接以 `import` 載入。

## TS 編譯器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣告讀取器會使用 esbuild 編譯 TypeScript 引導定義，使純 Node 在啟動工作程序之前就能檢查最新的拓撲。宣告讀取、工作程序建置與受監看的重建作業共用 `runtime-package-resolution.ts`：

- TypeScript 工作區相依套件會連同其相對匯入、裝飾器（decorators）與建構函式參數屬性一併編譯。純 ESM（ESM-only）的套件匯出亦可正常運作。
- 已編譯的 SDK 與登錄檔套件會維持外部相依（external），以保留其已安裝的模組與 DI 識別身分。每次匯入都會保留從其原始套件選取的相依性，包括程式庫的私有相依版本。
- 外部路徑相對於**實體輸出目錄**。已註冊的專案可能是目錄符號連結（symlink）；Node 在匯入輸出時會解析該符號連結。若使用其詞法深度（lexical depth）將會產生無效的相依路徑。ESM 路徑也會透過 URL 編碼保留空格、`#` 與 `%`。

請透過開發堆疊的已註冊路徑（包含任何符號連結）進行驗證，而非僅透過實體簽出目錄。請驗證初始啟動、修改共用程式庫以觸發受監看的重建，以及停用監看後的全新手動重新啟動。這將能檢查常駐擁有者所使用的相同編譯原則。

| 行為 | 發生時機 |
| ---- | ---- |
| 全新編譯 | 每次呼叫 `compileBootstrap`（跨啟動之間無 mtime 快取或重用） |
| 編譯錯誤 | 擲出例外 — 向上呈現給呼叫端 |
| 來源對應（Source maps） | 若提供 `onInputs` 則為外部（`sourcemap: 'external'`）；否則為 `false` |
| 輸出位置 | 緊鄰原始碼旁，作為專屬的 `0o600` 隱藏點檔案 `.${name}.<uuid>.omnitron-compiled.mjs`（已加入 gitignore），於釋放或程序結束時解除連結移除 — 不使用全域快取目錄 |

## 相依性解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

讀取每個程序的 `topology` 宣告（`expose` / `access`）所隱含的拓撲圖，並計算啟動順序，使**提供者（providers）**先於**消費者（consumers）**啟動：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

宣告 `topology: { access: ['SomeService'] }` 的程序會等待在 `SomeService` 上宣告 `topology: { expose: true }` 的程序進入就緒狀態。循環相依會在啟動時被偵測並回報為組態錯誤。

## 服務路由器 — `service-router.ts` {#service-router--service-routerts}

在編排器與個別應用程式程序之間路由 RPC 呼叫。當常駐程式的 `exec({name, service, method, args})` 抵達時，路由器會：

1. 依據應用程式名稱查詢 `AppHandle`。
2. 在應用程式中找出代管所請求服務的程序（透過已探索的服務對應表）。
3. 透過該程序的 Netron 傳輸層代理呼叫。
4. 回傳結果。

針對集區模式（`instances > 1`），路由器會透過 PM 集區的 `execute()` 進行分派，並採用二選一冪次法（power-of-two-choices，P2C）原則在執行個體之間進行負載平衡。

## 檔案監看器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在開發模式中（或當應用程式的 `watch` 啟用時），編排器會為每個應用程式執行一個建構於 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）之上的 `FileWatcher`。當檔案變更時：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

啟發式規則：

- **引導模式應用程式完全略過 `fs.watch`。**其匯入圖由 `BuildService`（esbuild `context.watch`）精確監看，該服務確切知道哪些檔案參與打包——在此之上對同一目錄樹執行 `fs.watch` 會產生重複且錯開的重啟觸發（這是開發模式重啟風暴的主要原因）。
- **經典 / 非引導應用程式**會取得 `fs.watch` 監看器，在發生變更時先進行防彈跳（debounce）再呼叫 `restartApp`。
- 遺失監看目錄會以 **error** 層級記錄（否則熱重載會靜默失效），而非 warn。
- **先編譯後停止與監看事件：**在停止現行服務世代之前，執行擁有者會準備所有程序套件（或編譯經典 TypeScript / 對經典 JavaScript 執行 Node 語法檢查）。建置失敗會完整保留現行的服務 PID 與監看註冊，記錄結構化的 `SourceWatchReading`（包含 `build.state`、`attempt`、`accepted`，以及透過 `omnitron watch status` 與 Console 呈現的已清理 `issue`），並在子程序結束時移除所擁有的暫存編譯進入點。

預設的防彈跳時間為 **300 ms**，可透過每個應用程式的 `watch` 組態覆寫；編輯器存檔通常會產生多個事件，因此監看器會將每個時間窗口內的突發事件合併為單一次重新啟動。

## 經典啟動器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

在獨立分離的程序群組中直接分支執行 `entry.script`（透過 esbuild 編譯 `.ts`，並以 `tsx` 作為備援）並等待就緒。負責管理：

- 用於收集日誌的 stdio 管線導向。
- 訊號轉發（`SIGTERM` → 子程序）。
- 透過結束代碼觀察進行崩潰偵測，並在子程序結束時清理所擁有的暫存編譯進入點（檔案監看器會忽略這些暫存檔；經典模式的崩潰重啟冷卻退避計時器由 `OrchestratorService.coolDownTimers` 管理）。

## 模組工作程序進入點 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM 工作程序執行時期會針對每一個基於模組的拓撲項目（每個 `IProcessEntry` 對應一個）具現化這個通用的 `@Process` 相容類別。編排器會透過 PM `ProcessSupervisor` 進行連接，而非直接分支執行此檔案。每個工作程序會：

1. 透過 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` + `processName`。
2. 載入引導定義以尋找相符的 `IProcessEntry`。
3. 匯入該程序的 `module` 檔案。
4. 在模組的中繼資料（metadata）中探索經 `@Service` 裝飾的提供者。
5. 使用該項目的模組建立 Titan `Application`。
6. 執行生命週期（`onInit` → `onStart`；當宣告 `activation: 'after-ready'` 時，`hooks.prepare(app, signal)` 會回傳 `PreparedOperation`，且擁有者會在呼叫 `claim` 之前及 `activate` 之前驗證所有工作程序與探針，並在提供者處置前排空已準備的工作）。
7. 透過 Netron RPC 公開該服務的方法並回報就緒。

一項關鍵的不變條件：子程序只會匯入宣告於 `IProcessEntry.module` 中的**單一模組檔案**——而非整個引導程式——因此擁有 10 個程序的應用程式會載入 10 個互不相交的程式碼子集。

## 內部服務群組觀測 {#internal-service-group-observation}

當已安裝的啟動（bootstrap）應用程式相依於[隔離的內部服務群組](./infrastructure.md#isolated-internal-service-groups)（`docker.network: { name, internal: true }`）時，控制器會將 `managedServiceGroups` 傳播至節點配置中，且執行擁有者在產生 worker 前會附加一個由擁有者生成的 `internalServices`（`InternalServicePlan`）（若直接在專案輸入中宣告則會被拒絕）：

- **釘選與強制關鍵性：** 在啟動 worker 之前，擁有者會釘選每個內部群組的容器、無 root 磁碟區、探測指令與迴環端點，並強制該應用程式中的每個受監管程序設定為 `critical: true`。在 `activation: 'after-ready'` 的 `claim` 與 `activate` 之前會重新檢查相同的釘選。
- **擁有者範圍的 worker IPC（`RUNTIME_CONTEXT.observeInternalGroup`）：** 經過驗證的已安裝 worker 會在 `InstalledRuntimeContext`（`@omnitron-dev/omnitron/runtime`）上收到 `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>`，底層由保留的父子 IPC（`omnitron:observe-internal-services`，每個 worker 僅限單一進行中請求、12 秒逾時、關機時中止，並嚴格限定於所屬的 fork）提供支援。
- **已確認的對等就緒狀態（`workersReady`）：** 只有在發出請求的 worker、所有程序集區中的每個同儕 worker 以及其已驗證的啟動發行版本在檢查內部群組前後皆確認上線時，`workersReady` 才會為 `true`，讓 worker 能夠在整個世代上線前閘控背景工作。支援此契約的擁有者會在 `execution.ownerCapabilities` 中宣告 `internalServiceObservation: 1`。

## Titan 識別與已安裝應用程式路徑 {#titan-identity-and-installed-application-paths}

應用程式與其啟動配接器（bootstrap adapter）必須解析至相同的實體 Titan 安裝。相同版本的兩份複本會匯出不同的 `Container` 類別。如果相依性注入回報識別不符，請檢查啟動診斷中的兩個路徑並還原應用程式的凍結安裝。

耦合與常駐守護程式皆會從應用程式目前的相依套件中解析配接器。每個應用程式世代只會執行一次全新讀取器，因此單一程序與集區 worker 會共用所選的配接器。損壞的配接器或不同的 Titan 安裝會阻止啟動。當僅安裝 Titan 時，應用程式可以使用能解析至該相同 Titan 的擁有者配接器。

耦合模式也接受未安裝亦未宣告任何框架套件的純粹啟動程式。在這種情況下，守護程式會提供自己的配接器。

此行為以擁有者能力 `applicationRuntimeResolution: 1` 宣告，並由 `omnitron status --json` 與共用守護程式狀態 API 在 `execution.ownerCapabilities` 中回報。較舊的擁有者可能會在應用程式重啟之間保留 Node 套件解析結果。在相同的絕對啟動路徑下替換 `node_modules` 時，可能會以先前的配接器啟動新的應用程式。僅更新後端並不會更新擁有者的解析器。請還原先前的相容應用程式 SDK，或透過應用程式暫停與復原機制準備經過驗證的擁有者轉換。

進行開發 SDK 更新時，請僅暫停受影響的原始碼監看器與應用程式，執行正常的凍結相依套件安裝，然後透過 Omnitron 重新啟動這些應用程式以重建其進入點。保留其他專案的監看器選擇。在恢復原始選擇之前驗證就緒狀態。驗證作業必須在單一常駐擁有者下演練升級與復原；從全新 shell 成功匯入並無法涵蓋其快取的解析歷史記錄。

對於已安裝的應用程式，請將每個程式碼修訂版本與其相依套件保留在各自獨立的實體目錄中。保留專案的註冊與狀態路徑。透過現有擁有者驗證新的啟動、重複一般應用程式啟動流程，並測試返回先前的安裝版本。當排程作業啟動自己的直譯器時，請另外檢查作業指令。一般的本地開發堆疊會執行其工作樹。

## 程序清理器 — `process-janitor.ts` {#process-janitor--process-janitorts}

定期執行的背景掃描，用於回收：

- **孤兒程序** — 其 `AppHandle` 已不存在的子程序（例如：守護程式在產生程序途中被終止）。
- **殭屍程序** — 已結束但尚未回收結束狀態的子程序。

清理器會定期執行；其動作不會過於激進而誤殺合法的子程序。清理器的存在意味著守護程式重新啟動時不會遺留孤兒子程序 PID 洩漏。

## 建置服務 — `build-service.ts` {#build-service--build-servicets}

透過 esbuild 將每個程序進入點預先打包至應用程式的 `.omnitron-build/` 目錄中，使守護程式只需匯入單一編譯後的 `bootstrap.js`，而不必在每次啟動時重新編譯原始碼。這是執行時期的打包路徑；它同時也驅動用於 bootstrap 模式熱重載的 esbuild 匯入圖監看器。

> `omnitron deploy build <app>` 的部署 **tarball** 則是另一條路徑：它透過 `ArtifactBuilder`（`src/project/artifact-builder.ts`）執行應用程式的 `pnpm build`、解析工作區相依項目，並寫入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 會回報產物路徑、版本、大小與總和檢查碼。

## 重載語意 {#reload-semantics}

`omnitron reload <app>` 會在支援的模式下觸發滾動重載：

- 在 **模組 worker 模式** 中：`ProcessSupervisor.restartChild()` 會依序重新啟動每個宣告的子程序，**並在第一個子程序失敗、識別變更或 30 秒健康檢查逾時時停止**，而不會繼續處理後續子程序。多執行個體集區（`instances > 1`）會在準備好替代 worker 的同時排空現有 worker；單一執行個體子程序則會停止並重新啟動（期間會有短暫中斷）。
- 在 **傳統模式**（或任何沒有監管器的應用程式）中：直接退回呼叫 `restartApp(name)`（先停止再啟動 — 無並行 fork）。

（在 `omnitron reload` 中省略 `<app>` 會呼叫 `restartAll()`。）

## 監看控制（維運人員 API） {#watch-control-operator-api}

`OmnitronDaemon` 服務公開了以下方法：

| 方法 | 效果 |
| --- | --- |
| `enableWatch({apps?})` | 開始監看列出的應用程式（若省略則監看全部）→ `{ watching: WatchedApplication[] }` |
| `disableWatch()` | 停止所有檔案監看器 |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }`，其中每個項目包含 `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 檢查、暫停或恢復個別應用程式的原始碼監看並附帶回執 |

CLI 透過 `omnitron up` 上的 `--no-watch` 旗標隱含地提供這些控制 — 在執行時期，您可以無需重新啟動即可切換。

## 個別應用程式可觀測性 {#per-app-observability}

每個啟動的應用程式都會回報：

- **stdio 日誌** → 由守護程式的日誌收集服務擷取。
- **程序指標** 由守護程式取樣。Worker 取樣資料會透過已驗證的複寫輸出箱（replication outbox）傳送至控制器。
- **健康探測** → 由守護程式的健康排程器拉取。
- **就緒／關閉** → 在 fork 通道上進行 IPC 交握。

協調器會為每個 fork 植入檢測機制，因此這些訊號皆為自動運作 — 應用程式除了載入 `titan-health` / `titan-metrics` 模組之外，無需明確接線任何內容。

## 故障復原 {#failure-recovery}

| 症狀 | 協調器回應 |
| --- | --- |
| 子程序以非零代碼結束 | 套用重啟原則；退避；持久化 `restarts++` |
| 子程序在就緒交握時逾時 | 視為啟動失敗；退避；最多重試 `maxRestarts` 次 |
| 容器識別不符 | 呈報錯誤；將應用程式標記為 `crashed`；不自動重試 |
| TS 編譯錯誤 | 呈報錯誤；若為開發模式，監看器將在下次儲存時重新嘗試 |
| 找不到啟動模組 | 標記為 `crashed`；呈報來自載入器的錯誤 |
| 清理器發現孤兒程序 | 對孤兒程序發送 `SIGKILL`；記錄日誌 |

## 反模式 {#anti-patterns}

- **在傳統模式中使用包含大量 `@Module` 的單一大型啟動檔。** 會將所有內容載入單一程序中。請優先使用模組 worker 模式，為每個關注點配置一個程序。
- **直接修改守護程式狀態資料庫以移除當機的應用程式。** 請使用 `omnitron stop project/stack/app` 來處理受影響的應用程式。
- **在正式環境中使用檔案監看器。** 這會浪費 CPU，並有在推送設定時意外觸發正式環境熱重載的風險。正式環境生態系統應在堆疊或應用程式項目上設定 `watch: false`（或使用 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` 啟動守護程式）。
- **循環拓撲宣告。** 相依性解析器會偵測循環並拒絕啟動。請重構以打破循環（通常的做法是：引入一個由雙方共同匯入的共用介面模組）。
- **在單一應用程式中混用傳統模式與 worker 模式。** 請擇一使用。協調器可以並行執行兩種模式，但僅限於不同應用程式之間 — 在單一應用程式內，模式是全域套用的。

## 停止確認 {#stop-acknowledgements}

只有在應用程式的監管器、傳統程序群組與拓撲集區皆確認終止後，該應用程式才會被標記為 `stopped`。失敗的集區會保留其控制代碼以供復原。傳統啟動器使用 Titan 的程序終止輔助工具；已發送的訊號或已逾時的等待不能算作成功的停止。

基礎設施拆解會回報失敗的容器，並保留堆疊擁有權與連接埠保留，直到移除成功為止。Xec Docker 配接器會將名稱解析為不可變的容器 ID，並在移除後驗證其已不存在。遭到替換的名稱、無法使用的守護程式或被拒絕的請求皆屬於明確的失敗。

Xec Docker 配接器會保留請求的停止寬限期，並為傳輸確認預留時間。若超過期限，結果將視為未知。在重試或升級處理之前，請先透過原始 ID 檢查該容器。

RPC 服務撤回也是確認程序的一部分。失敗的撤回會保留其路由器以供重試，同時程序終止仍會繼續執行。已銷毀的集區會拒絕延遲的背景產生請求；銷毀是不可逆的終止狀態。

擁有者會為每個專案／堆疊儲存一個 FULL 持久性的 SQLite 柵欄（fence）。它將停止作業繫結至確切的控制代碼世代與操作識別。自動恢復無法清除刻意執行的停止。有關控制器／節點回執、推出先決條件與剩餘配置限制，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [守護程式](./daemon.md) — 呼叫協調器的元件
- [架構](./architecture.md) — 協調器在整體架構中的定位
- [titan-pm](../titan/modules/pm.mdx) — 協調器所建構於其上的程序管理器
- [服務參考](./services-reference.md) — `OmnitronDaemon.exec` 透過服務路由器進行路由
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
