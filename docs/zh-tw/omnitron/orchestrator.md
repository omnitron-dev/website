---
sidebar_position: 5
id: "zh-tw/omnitron/orchestrator"
slug: "/zh-tw/docs/omnitron/orchestrator"
title: "編排器"
description: "每個應用程式的啟動管線——引導、fork、監看與交接。"
locale: "zh-tw"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# 編排器 {#orchestrator}

編排器是守護行程（daemon）針對每個應用程式的啟動管線。守護行程決定**何時**啟動應用程式；編排器則負責**如何**啟動——定位引導程式（bootstrap）、視需要編譯 TypeScript、解析相依性、fork 正確的子處理程序、接線 DI、在開發模式附加檔案監看器、監管崩潰，以及乾淨地停止與清理。

已針對 `src/orchestrator/` 驗證：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 頂層服務
- `app-handle.ts` — 個別應用程式的監管狀態
- `bootstrap-loader.ts` — 定位與載入 bootstrap.{js,ts}
- `bootstrap-process.ts` — 個別應用程式引導進入點（傳統模式）
- `module-worker-process.ts` — 個別處理程序進入點（worker 模式）
- `classic-launcher.ts` — fork 傳統模式的引導程式
- `ts-compiler.ts` — 即時（JIT）TypeScript 編譯
- `file-watcher.ts` — 開發模式中的熱重載
- `dependency-resolver.ts` — 依拓樸排序啟動順序
- `service-router.ts` — 路由至應用程式的 RPC
- `process-janitor.ts` — 孤立與殭屍處理程序回收
- `build-service.ts` — 正式環境套件 / tarball
:::

## 兩種啟動模式 {#two-launch-modes}

編排器支援兩種不同的應用程式啟動形式。模式的選擇嚴格依據 `IEcosystemAppEntry` 宣告：設定 `bootstrap` 的項目以**引導（module-worker）模式**執行，而設定 `script` 的項目則以**傳統模式**執行。

### 傳統模式 {#classic-mode}

單一子處理程序直接在獨立的處理程序群組（detached process group）中執行該項目的 `script` 檔案。該進入點負責建立每個 `Application`、每個 `@Module`，以及任何內部的子處理程序管理。

| 特性                           | 行為                                               |
| ------------------------------ | -------------------------------------------------- |
| Fork 數量                      | 每個應用程式 1 個                                  |
| 記憶體                         | 所有 Titan 模組都在同一個處理程序中                |
| 啟動時間                       | 較長 — 會載入所有內容                              |
| 使用情境                       | 舊版應用程式、單體式架構服務                       |
| 崩潰語意                       | 應用程式層級；整個處理程序終止，守護行程會重新啟動它 |

### Module-worker 模式（新應用程式的預設模式） {#module-worker-mode-default-for-new-apps}

針對 `defineSystem({processes: [...]})` 中宣告的每個 `IProcessEntry` 建立一個子處理程序。每個子處理程序**僅**匯入該處理程序的模組檔案，並直接執行 `Application.create(module)`。

| 特性                           | 行為                                                            |
| ------------------------------ | --------------------------------------------------------------- |
| Fork 數量                      | N — 每個 `IProcessEntry` 一個（× `instances`）                  |
| 記憶體                         | 單一處理程序最小化 — 僅包含該模組所使用的內容                   |
| 啟動時間                       | 單一處理程序較短；總時間可能相近，但可平行化處理                |
| 使用情境                       | 現代多處理程序應用程式、worker 集區、隔離需求                   |
| 崩潰語意                       | 處理程序層級；守護行程僅重新啟動失敗的處理程序                  |

在 `IEcosystemAppEntry` 上設定 `bootstrap` 以啟用 module-worker 模式（搭配 `processes: [...]` 的 `defineSystem`），或設定 `script` 以啟用傳統單一處理程序模式。

## 應用程式控制代碼 {#app-handle}

`AppHandle` 是編排器內部保存的個別應用程式監管記錄。它包含：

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

每個應用程式對應一個 `AppHandle`。此控制代碼在重新啟動後依然保留；每次重新啟動時，都會替換 `childProcess` / `supervisor` 參考。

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

就緒交握（ready handshake）是強制性的——在至少有一個子處理程序回報就緒之前，守護行程不會將應用程式視為「執行中」。

## 引導載入器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

載入 `IEcosystemAppEntry.bootstrap` 上明確宣告的 `bootstrapPath`。在正式環境中，當 `bootstrapPath` 指向 `/src/<rel>.ts` 且對應的 `/dist/<rel>.js` 建置輸出存在時，`bootstrap-loader.ts` 會自動對應到該已編譯的檔案（`toCompiledPath()`）；它不會自動探索未宣告的 `<cwd>/dist/bootstrap.js` 或 `<cwd>/src/bootstrap.ts` 檔案。

當解析出的檔案是 TypeScript 時，會透過內嵌的 TS 編譯器進行編譯；當檔案已經是編譯好的 JS 時，則直接以 `import` 載入。

## TS 編譯器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣告讀取器會使用 esbuild 編譯 TypeScript 引導定義，讓純 Node 能在啟動 worker 之前檢查最新的拓樸。宣告讀取、worker 建置與監看重建共用 `runtime-package-resolution.ts`：

- TypeScript 工作區相依套件會連同其相對匯入、裝飾器（decorator）與建構函式參數屬性一起編譯。僅支援 ESM 的套件匯出也能正常運作。
- 已編譯的 SDK 與登錄檔套件會保持為外部相依（external），以保留其已安裝的模組與 DI 身分識別。每個匯入都會保留從其原始套件選取的相依版本，包括程式庫的私有相依版本。
- 外部路徑是相對於**實體輸出目錄**解析的。已登錄的專案可能是目錄符號連結（symlink）；Node 在匯入輸出時會解析該符號連結。若使用其詞彙深度（lexical depth），將會產生無效的相依路徑。ESM 路徑也會透過 URL 編碼保留空格、`#` 與 `%`。

請透過已登錄的路徑（包含任何符號連結）來驗證開發堆疊，而不僅僅透過實體簽出目錄。請驗證初始啟動、修改共用程式庫以觸發監看重建，以及停用監看後的全新手動重新啟動。這會檢查與常駐擁有者（resident owner）相同的編譯原則。

| 行為                               | 時機                                          |
| ---------------------------------- | --------------------------------------------- |
| 全新編譯                           | 每次呼叫 `compileBootstrap` 時（不在多次啟動間使用 mtime 快取或重複使用） |
| 編譯錯誤                           | 擲出例外 — 回報給呼叫端                       |
| Source map                         | 當提供 `onInputs` 時為外部形式（`sourcemap: 'external'`）；否則為 `false` |
| 輸出位置                           | 緊鄰原始碼作為專屬 `0o600` 隱藏檔 `.${name}.<uuid>.omnitron-compiled.mjs`（已列入 gitignore），在釋放 / 處理程序結束時取消連結 — 不使用全域快取目錄 |

## 相依性解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

讀取每個處理程序的 `topology` 宣告（`expose` / `access`）所隱含的拓樸圖，並計算啟動順序，確保**提供者（provider）**先於**消費者（consumer）**啟動：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

宣告 `topology: { access: ['SomeService'] }` 的處理程序，會等待在 `SomeService` 上宣告 `topology: { expose: true }` 的處理程序就緒。循環相依會在啟動時被偵測並回報為設定錯誤。

## 服務路由器 — `service-router.ts` {#service-router--service-routerts}

在編排器與個別應用程式處理程序之間路由 RPC 呼叫。當守護行程的 `exec({name, service, method, args})` 抵達時，路由器會：

1. 依應用程式名稱查詢 `AppHandle`。
2. 透過已探索的服務對應表，在應用程式內找出託管所請求服務的處理程序。
3. 透過該處理程序的 Netron 傳輸層代理呼叫。
4. 回傳結果。

對於集區模式（`instances > 1`），路由器會透過 PM 集區的 `execute()` 進行分派，該方法採用二選一隨機（power-of-two-choices，P2C）原則在各個執行個體間進行負載平衡。

## 檔案監看器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在開發模式（或啟用應用程式的 `watch` 時），編排器會為每個應用程式執行一個建構於 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）之上的 `FileWatcher`。當檔案變更時：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

判斷準則：

- **引導模式應用程式完全略過 `fs.watch`。**其匯入圖是由 `BuildService`（esbuild `context.watch`）精確監看的，它確切知道哪些檔案構成了建置套件——若在此之上對同一目錄樹執行 `fs.watch`，會產生重複且錯開的重新啟動觸發（這是開發模式重新啟動風暴的主要原因）。
- **傳統 / 非引導模式應用程式**會取得 `fs.watch` 監看器，在變更時進行防彈跳（debounce）後呼叫 `restartApp`。
- 缺少監看目錄會以 **error** 層級記錄（否則熱重載會靜默失效），而非 warn。
- **停止前編譯與監看事件：**在停止現行提供服務的世代之前，執行擁有者（execution owner）會先準備所有處理程序的建置套件（或編譯傳統模式 TypeScript / 對傳統模式 JavaScript 執行 Node 語法檢查）。建置失敗會保留現行服務的 PID 與監看註冊不變，記錄結構化的 `SourceWatchReading`（包含 `build.state`、`attempt`、`accepted` 以及由 `omnitron watch status` 與 Console 呈現的淨化版 `issue`），並在子處理程序結束時移除所擁有的暫存編譯進入點。

預設防彈跳時間為 **300 ms**，可透過每個應用程式的 `watch` 設定覆寫；編輯器存檔通常會產生多個事件，因此監看器會將同一個時間視窗內的突發事件合併為單一次重新啟動。

## 傳統啟動器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

直接在獨立的處理程序群組中 fork `entry.script`（透過 esbuild 編譯 `.ts`，並以 `tsx` 作為備援）並等待其就緒。負責管理：

- 用於日誌收集的 stdio 導管（piping）。
- 訊號轉發（`SIGTERM` → 子處理程序）。
- 透過觀察結束代碼偵測崩潰，並在子處理程序結束時清理所擁有的暫存編譯進入點（檔案監看器會忽略這些暫存檔；傳統模式的崩潰重啟冷卻退避計時器由 `OrchestratorService.coolDownTimers` 管理）。

## Module-worker 進入點 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

由 PM worker 執行時期針對每個基於模組的拓樸項目（每個 `IProcessEntry` 對應一個）所具現化的通用 `@Process` 相容類別。編排器透過 PM `ProcessSupervisor` 進行接線，而非直接 fork 此檔案。每個 worker 會：

1. 透過 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` 與 `processName`。
2. 載入引導定義以尋找相符的 `IProcessEntry`。
3. 匯入該處理程序的 `module` 檔案。
4. 在模組的中繼資料（metadata）中探索帶有 `@Service` 裝飾器的提供者。
5. 使用該項目的模組建立 Titan `Application`。
6. 執行生命週期（`onInit` → `onStart`；當宣告 `activation: 'after-ready'` 時，`hooks.prepare(app, signal)` 會回傳 `PreparedOperation`，且擁有者會在呼叫 `claim` 之前及 `activate` 之前再次驗證所有 worker 與探測，並在處置提供者之前排空已準備的工作）。
7. 透過 Netron RPC 公開服務的方法並回報就緒。

一個關鍵的不變條件：子處理程序僅匯入 `IProcessEntry.module` 中宣告的**單一模組檔案**——而非整個引導檔——因此具有 10 個處理程序的應用程式會載入 10 個互不重疊的程式碼子集。

## Titan 識別與已安裝的應用程式路徑 {#titan-identity-and-installed-application-paths}

應用程式與其引導（bootstrap）配接器必須解析至同一個實體 Titan 安裝。即使版本相同，兩份複本仍會匯出不同的 `Container` 類別。若依賴注入回報識別不符，請檢查啟動診斷中的兩個路徑，並還原應用程式的凍結安裝。

耦合式與常駐型背景服務（daemon）都會從應用程式目前的依賴項目中解析配接器。每個應用程式世代只會執行一次新的讀取器，因此單一處理程序與集區（pool）工作程序會共用所選的配接器。損壞的配接器或不同的 Titan 安裝會導致無法啟動。當僅安裝 Titan 時，應用程式可使用解析至同一個 Titan 的擁有者（owner）配接器。

耦合模式也接受未安裝或宣告任何框架套件的純引導程式。在此情況下，背景服務會提供自己的配接器。

此行為會宣告為擁有者能力 `applicationRuntimeResolution: 1`，並由 `omnitron status --json` 及共用的背景服務狀態 API 在 `execution.ownerCapabilities` 中回報。較舊的擁有者可能會在應用程式重新啟動之間保留 Node 套件解析快取。在相同的絕對引導路徑下替換 `node_modules`，可能會導致以先前的配接器啟動新的應用程式。僅更新後端並不會更新擁有者的解析器。請還原先前一致的應用程式 SDK，或透過應用程式暫停與回復機制準備合格的擁有者轉移。

進行開發用 SDK 更新時，請僅暫停受影響的原始碼監看器與應用程式，執行正常的凍結依賴項目安裝，然後透過 Omnitron 重新啟動這些應用程式以重建其進入點。請保留其他專案的監看器選取狀態，並在還原原始選取前驗證就緒狀態。驗證測試必須在同一個常駐擁有者下演練升級與回復；從全新的 shell 成功匯入並無法涵蓋其快取的解析歷史記錄。

對於已安裝的應用程式，請將每個程式碼修訂版及其依賴項目保存在不同的實體目錄中。保留專案的註冊與狀態路徑。透過現有擁有者驗證新的啟動流程，重複執行一般的應用程式啟動，並測試回復至先前的安裝。當排程工作啟動其自身的直譯器時，請另外檢查工作命令。一般的本機開發堆疊則會直接執行其工作樹。

## 處理程序清理器 — `process-janitor.ts` {#process-janitor--process-janitorts}

在背景執行掃描並回收下列處理程序：

- **孤兒處理程序（Orphans）** — `AppHandle` 已不存在的子處理程序（例如背景服務在產生處理程序途中遭到終止）。
- **殭屍處理程序（Zombies）** — 已結束但尚未回收結束狀態的子處理程序。

清理器會定期執行，且不會過於激進而誤殺合法的子處理程序。清理器的存在代表背景服務重新啟動時不會遺留孤兒子處理程序的 PID 洩漏。

## 建置服務 — `build-service.ts` {#build-service--build-servicets}

透過 esbuild 將每個處理程序的進入點預先打包至應用程式的 `.omnitron-build/` 目錄，使背景服務只需匯入單一編譯後的 `bootstrap.js`，而不必在每次啟動時重新編譯原始碼。這是執行時期的打包路徑；同時它也驅動用於引導模式熱重載（hot reload）的 esbuild 匯入圖譜監看器。

> `omnitron deploy build <app>` 的部署用 **tarball** 則是另一條獨立路徑：它會經由 `ArtifactBuilder`（`src/project/artifact-builder.ts`）執行應用程式的 `pnpm build`、解析工作區依賴項目，並寫入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 會回報產出物路徑、版本、大小與校驗碼。

## 重載語意 {#reload-semantics}

`omnitron reload <app>` 會在支援的情況下觸發滾動重載（rolling reload）：

- 在**模組工作程序模式（module-worker mode）**下：`ProcessSupervisor.restartChild()` 會依序重新啟動每個宣告的子處理程序，並**在第一個子處理程序失敗、識別變更或發生 30 秒健康檢查逾時時停止**，而不會繼續重啟後續的子處理程序。多執行個體集區（`instances > 1`）會在啟動替代工作程序並待其就緒的同時排空舊工作程序；單一執行個體的子處理程序則會先停止再重新啟動，期間會有短暫空窗。
- 在**傳統模式（classic mode）**（或任何沒有監管器的應用程式）下：直接退回呼叫 `restartApp(name)`（先停止再啟動，不進行並行分叉）。

（在 `omnitron reload` 中省略 `<app>` 會呼叫 `restartAll()`。）

## 監看控制（操作員 API） {#watch-control-operator-api}

`OmnitronDaemon` 服務提供以下方法：

| 方法 | 效果 |
| --- | --- |
| `enableWatch({apps?})` | 開始監看列出的應用程式（若省略則監看全部）→ `{ watching: WatchedApplication[] }` |
| `disableWatch()` | 停止所有檔案監看器 |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }`，其中每個項目包含 `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 檢查、暫停或恢復個別應用程式的原始碼監看，並回傳憑據（receipt） |

CLI 透過 `omnitron up` 的 `--no-watch` 旗標隱含提供這些控制 — 在執行時期即可切換，無需重新啟動。

## 個別應用程式的可觀測性 {#per-app-observability}

每個已啟動的應用程式會回報下列資訊：

- **stdio 日誌** → 由背景服務的日誌收集器服務擷取。
- **處理程序指標** → 由背景服務進行取樣。工作節點（worker）的樣本會透過已驗證的複寫發件箱（replication outbox）送達控制器。
- **健康探測** → 由背景服務的健康排程器主動拉取。
- **就緒 / 關閉** → 透過分叉（fork）通道上的 IPC 交握傳遞。

協調器會為每個分叉建立檢測機制，因此這些訊號都是自動產生的 — 除了載入 `titan-health` / `titan-metrics` 模組之外，應用程式無需明確接線任何設定。

## 故障復原 {#failure-recovery}

| 徵兆 | 協調器回應 |
| --- | --- |
| 子處理程序以非零狀態結束 | 套用重新啟動原則；執行退避（backoff）；持久化 `restarts++` |
| 子處理程序在就緒交握時逾時 | 視為啟動失敗；執行退避；重試最多至 `maxRestarts` 次 |
| 容器識別不符 | 顯示錯誤；將應用程式標記為 `crashed`；不進行自動重試 |
| TS 編譯錯誤 | 顯示錯誤；若為開發模式，監看器會在下次儲存時重新嘗試 |
| 找不到引導模組 | 標記為 `crashed`；顯示來自載入器的錯誤 |
| 清理器發現孤兒處理程序 | 對孤兒處理程序發送 `SIGKILL`；寫入日誌 |

## 反模式 {#anti-patterns}

- **在傳統模式下於單一大型引導程式中包含過多 `@Module`。**
  這會將所有內容載入至單一處理程序中。建議改用模組工作程序模式，為每個關注點配置一個獨立處理程序。
- **直接修改背景服務狀態資料庫以移除當機的應用程式。** 請使用 `omnitron stop project/stack/app` 來處理受影響的應用程式。
- **在正式環境中啟用檔案監看器。** 這不僅浪費 CPU 資源，還可能在推送設定時意外觸發正式環境的熱重載。正式環境的生態系統應在堆疊或應用程式項目上設定 `watch: false`（或使用 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` 啟動背景服務）。
- **循環拓撲宣告。** 依賴關係解析器會偵測循環並拒絕啟動。請重構以打破循環（通常可透過引入一個由雙方共同匯入的共用介面模組來解決）。
- **在同一個應用程式中混用傳統模式與工作程序模式。** 請擇一使用。協調器可以並行執行兩種模式，但僅限於不同應用程式之間 — 在單一應用程式內部，模式為全域設定。

## 停止確認 {#stop-acknowledgements}

唯有在其監管器、傳統處理程序群組與拓撲集區均確認終止後，應用程式才會被標記為 `stopped`。失敗的集區會保留其控制代碼以供復原。傳統啟動器使用 Titan 的處理程序終止輔助函式；僅發送訊號或等待逾時並不會被視為成功停止。

基礎架構拆解作業會回報失敗的容器，並保留堆疊所有權與連接埠保留，直到移除成功為止。Xec Docker 配接器會將名稱解析為不可變的容器 ID，並在移除後驗證其已不存在。名稱遭到替換、背景服務無法使用或請求遭到拒絕，皆會視為明確失敗。

Xec Docker 配接器會保留請求的停止寬限期，並為傳輸確認預留時間。若期限屆滿，則結果為未知。在重試或上報問題之前，請先依據原始 ID 檢查該容器。

RPC 服務撤回也是確認流程的一部分。撤回失敗時會保留其路由器以供重試，同時處理程序終止仍會繼續執行。已銷毀的集區會拒絕延遲的背景產生請求；銷毀屬於終結狀態。

擁有者會為每個專案/堆疊儲存具備 FULL 持久性的 SQLite 防護柵欄（fence），將停止操作綁定至確切的控制代碼世代與操作識別。自動恢復無法清除刻意執行的停止操作。關於控制器/節點憑據、推出前置條件與剩餘配置限制，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [背景服務](./daemon.md) — 呼叫協調器的元件
- [架構](./architecture.md) — 協調器在系統中的定位
- [titan-pm](../titan/modules/pm.mdx) — 協調器所建構於其上的處理程序管理員
- [服務參考](./services-reference.md) — `OmnitronDaemon.exec` 透過服務路由器進行路由
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
