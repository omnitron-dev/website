---
sidebar_position: 5
id: "zh-tw/omnitron/orchestrator"
slug: "/zh-tw/docs/omnitron/orchestrator"
title: "協調器"
description: "個別應用程式的啟動管線 — 引導啟動、分支程序、監看變更與交接處理。"
locale: "zh-tw"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# 協調器 {#orchestrator}

協調器是背景服務中針對個別應用程式的啟動管線。背景服務決定**何時**啟動應用程式；協調器則負責處理**如何**啟動 — 定位引導程式、視需要編譯 TypeScript、解析相依性、分支出正確的子程序、接線相依性注入 (DI)、在開發環境中掛載檔案監看器、監管異常崩潰，並進行乾淨的資源釋放與拆解。

已依據 `src/orchestrator/` 驗證：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 頂層服務
- `app-handle.ts` — 個別應用程式的監管狀態
- `bootstrap-loader.ts` — 定位與載入 bootstrap.{js,ts}
- `bootstrap-process.ts` — 個別應用程式的引導進入點（經典模式）
- `module-worker-process.ts` — 個別程序的進入點（工作者模式）
- `classic-launcher.ts` — 分支經典模式的引導程式
- `ts-compiler.ts` — 即時（JIT）TypeScript 編譯
- `file-watcher.ts` — 開發環境中的熱重載
- `dependency-resolver.ts` — 依據拓撲排序的啟動順序
- `service-router.ts` — 導向應用程式的 RPC 路由
- `process-janitor.ts` — 孤兒程序與殭屍程序回收
- `build-service.ts` — 正式環境套件封裝 / tarball
:::

## 兩種啟動模式 {#two-launch-modes}

協調器支援兩種截然不同的應用程式啟動形式。模式的選擇嚴格取決於 `IEcosystemAppEntry` 宣告：設定 `bootstrap` 的項目會以**引導（模組工作者）模式**執行，而設定 `script` 的項目則以**經典模式**執行。

### 經典模式 {#classic-mode}

單一子程序會在分離的程序群組中直接執行該項目的 `script` 檔案。該進入點負責建立每一個 `Application`、每一個 `@Module`，以及任何內部的子程序管理。

| 特性                           | 行為                                                   |
| ------------------------------ | ------------------------------------------------------ |
| 分支數                         | 每個應用程式 1 個                                      |
| 記憶體                         | 所有 Titan 模組皆位於單一程序中                        |
| 啟動時間                       | 較高 — 需載入所有內容                                  |
| 使用情境                       | 舊版應用程式、單體架構風格服務                         |
| 崩潰語意                       | 全應用程式層級；整個程序終止，背景服務將其重新啟動     |

### 模組工作者模式（新應用程式預設） {#module-worker-mode-default-for-new-apps}

針對 `defineSystem({processes: [...]})` 中宣告的每個 `IProcessEntry` 建立一個子程序。每個子程序**僅**匯入該程序的模組檔案，並直接執行 `Application.create(module)`。

| 特性                           | 行為                                                            |
| ------------------------------ | --------------------------------------------------------------- |
| 分支數                         | N — 每個 `IProcessEntry` 一個（× `instances`）                  |
| 記憶體                         | 單一程序最低用量 — 僅包含該模組所使用的部分                     |
| 啟動時間                       | 單一程序較低；總時間可能相近但可平行處理                        |
| 使用情境                       | 現代化多程序應用程式、工作者集區、隔離性需求                    |
| 崩潰語意                       | 個別程序層級；背景服務僅重新啟動失敗的程序                      |

在 `IEcosystemAppEntry` 上設定 `bootstrap` 以啟用模組工作者模式（搭配 `processes: [...]` 的 `defineSystem`），或設定 `script` 以啟用經典單一程序模式。

## 應用程式控制代碼 {#app-handle}

`AppHandle` 是保存在協調器內部、針對個別應用程式的監管紀錄。它包含：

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

每個應用程式對應一個 `AppHandle`。此控制代碼在重新啟動後依然保留；每次重新啟動時會替換 `childProcess` / `supervisor` 參考。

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

就緒交握（ready handshake）是強制性的 — 在至少一個子程序回報就緒之前，背景服務不會將應用程式視為「執行中」。

## 引導載入器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

載入在 `IEcosystemAppEntry.bootstrap` 上明確宣告的 `bootstrapPath`。在正式環境中，當 `bootstrapPath` 指向 `/src/<rel>.ts` 且對應的 `/dist/<rel>.js` 建置輸出存在時，`bootstrap-loader.ts` 會自動對應至該已編譯的檔案（`toCompiledPath()`）；它不會自動探索未宣告的 `<cwd>/dist/bootstrap.js` 或 `<cwd>/src/bootstrap.ts` 檔案。

當解析出的檔案為 TypeScript 時，會透過內嵌的 TS 編譯器進行處理；當它已經是編譯後的 JS 時，則直接進行 `import`。

## TS 編譯器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

宣告讀取器會使用 esbuild 編譯 TypeScript 引導定義，使原生 Node 能在啟動工作者之前檢視最新的拓撲。宣告讀取、工作者建置以及受監看時的重建皆共用 `runtime-package-resolution.ts`：

- TypeScript 工作區相依套件會連同其相對匯入、裝飾器及建構子參數屬性一併編譯，並支援純 ESM 套件匯出。
- 已編譯的 SDK 與登錄檔套件會維持外部引用，以保留其已安裝的模組與 DI 識別身分。每個匯入都會保留從其原始套件選取的相依性，包括程式庫的私有相依版本。
- 外部路徑是相對於**實體輸出目錄**。已註冊的專案可能是目錄符號連結；Node 在匯入輸出時會解析該符號連結。若使用其詞法深度，將會產生無效的相依路徑。ESM 路徑也會透過 URL 編碼保留空格、`#` 與 `%`。

請透過開發堆疊的已註冊路徑（包含任何符號連結）進行驗證，而非僅透過實體檢出目錄。請驗證首次啟動、編輯共用程式庫觸發監看重建，以及停用監看後的全新手動重新啟動。這能檢查與常駐擁有者相同的編譯原則。

> 此模組已標記為 `@deprecated` — 已由會預先封裝每個進入點的 `BuildService` 取代。目前保留僅用於 bootstrap-loader 的備援機制與 classic-launcher 的相容性。

| 行為                               | 觸發時機                                      |
| ---------------------------------- | --------------------------------------------- |
| 全新編譯                           | 冷啟動；快取未命中（依據來源檔案 `mtime`）    |
| 重用快取輸出                       | 來源檔案的 `mtime` 自上次編譯後未變更         |
| 編譯錯誤                           | 拋出例外 — 傳遞呈現給呼叫端                   |
| Source maps                        | 不產生（`sourcemap: false`）                  |
| 輸出位置                           | 位於來源檔案旁，命名為 `<name>.omnitron-compiled.mjs`（已加入 gitignore），在背景服務路徑匯入後隨即刪除 — 無全域快取目錄 |

## 相依性解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

讀取由各程序的 `topology` 宣告（`expose` / `access`）所隱含的拓撲圖，並計算啟動順序以確保**提供者（providers）**先於**消費者（consumers）**啟動：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

宣告 `topology: { access: ['SomeService'] }` 的程序會等待在 `SomeService` 上宣告 `topology: { expose: true }` 的程序進入就緒狀態。循環相依會在啟動時被偵測並回報為組態錯誤。

## 服務路由器 — `service-router.ts` {#service-router--service-routerts}

在協調器與個別應用程式程序之間路由 RPC 呼叫。當背景服務的 `exec({name, service, method, args})` 請求抵達時，路由器會：

1. 依據應用程式名稱查詢 `AppHandle`。
2. 在應用程式中找出託管所請求服務的程序（透過探索到的服務對應表）。
3. 透過該程序的 Netron 傳輸層代理轉發該呼叫。
4. 回傳結果。

針對集區模式（`instances > 1`），路由器會透過 PM 集區的 `execute()` 進行分派，並使用二選一冪次（power-of-two-choices，P2C）原則在各個執行個體間進行負載平衡。

## 檔案監看器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在開發模式中（或當應用程式啟用 `watch` 時），協調器會為每個應用程式執行一個建置於 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）之上的 `FileWatcher`。當檔案變更時：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

啟發式規則：

- **引導模式的應用程式會完全略過 `fs.watch`。** 其匯入圖由 `BuildService`（esbuild `context.watch`）精確監看，它確切知道哪些檔案屬於該封裝套件 — 若在同一個目錄樹上額外執行 `fs.watch`，會產生重複且錯開的重啟觸發（這是造成開發模式重啟風暴的主要原因）。
- **經典 / 非引導模式的應用程式**會取得 `fs.watch` 監看器，在偵測到變更時進行防彈跳（debounce）後再呼叫 `restartApp`。
- 若監看目錄不存在，將會以 **error** 層級記錄（否則熱重載會在無聲中失效），而非 warn。
- **停止前編譯與監看事件：** 在停止目前提供服務的世代之前，執行擁有者會準備所有程序封裝（或編譯經典 TypeScript / 對經典 JavaScript 執行 Node 語法檢查）。建置失敗時會保持目前提供服務的 PID 與監看註冊完整運作，記錄結構化的 `SourceWatchReading`（包含由 `omnitron watch status` 與 Console 呈現的 `build.state`、`attempt`、`accepted` 以及經過清理的 `issue`），並在子程序結束時移除所擁有的暫存編譯進入點。

預設的防彈跳時間為 **300 ms**，可透過各應用程式的 `watch` 組態覆寫；編輯器存檔時常會產生多個事件，因此監看器會在每個時間視窗內將突發的多重事件合併為單一次重新啟動。

## 經典啟動器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

在分離的程序群組中直接分支執行 `entry.script`（透過 esbuild 編譯 `.ts`，並以 `tsx` 作為備援）並等待就緒狀態。其管理項目包含：

- 用於收集日誌的 stdio 管線導向。
- 訊號轉發（`SIGTERM` → 子程序）。
- 透過觀察結束代碼偵測崩潰，並在子程序結束時清理所擁有的暫存編譯進入點（檔案監看器會忽略這些檔案）。
- 個別應用程式的崩潰重啟退避計時器。

## 模組工作者進入點 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

這是 PM 工作者執行時期針對每個以模組為基礎的拓撲項目（每個 `IProcessEntry` 對應一個）所具現化的通用 `@Process` 相容類別。協調器會透過 PM `ProcessSupervisor` 來串接這些工作者，而非直接分支執行此檔案。每個工作者會：

1. 透過 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` 與 `processName`。
2. 載入引導定義以尋找相符的 `IProcessEntry`。
3. 匯入該程序的 `module` 檔案。
4. 在模組的中繼資料中探索受 `@Service` 裝飾的提供者。
5. 使用該項目的模組建立一個 Titan `Application`。
6. 執行生命週期（`onInit` → `onStart`；當宣告 `activation: 'after-ready'` 時，`hooks.prepare(app, signal)` 會回傳一個 `PreparedOperation`，且擁有者會在呼叫 `claim` 之前及再次於 `activate` 之前驗證所有工作者與探針，並在處置提供者之前排空已準備的工作）。
7. 透過 Netron RPC 公開服務的方法並回報就緒。

一個關鍵的不變條件：子程序僅會匯入在 `IProcessEntry.module` 中宣告的**單一模組檔案** — 而非整個引導程式 — 因此擁有 10 個程序的應用程式會載入 10 個互不相交的程式碼子集。

## Titan 身分識別與已安裝的應用程式路徑 {#titan-identity-and-installed-application-paths}

應用程式與其 bootstrap 配接器必須解析至同一個實體 Titan 安裝位置。相同版本的兩份複本會匯出不同的 `Container` 類別。如果相依性注入回報身分識別不符，請檢查啟動診斷中的兩個路徑，並還原應用程式的凍結安裝版本。

耦合型與常駐型背景服務（daemon）都會從應用程式目前的相依套件中解析配接器。每個應用程式世代只會執行一次新的讀取器，因此單一程序與集區工作執行緒（pool worker）會共用所選的配接器。損壞的配接器或不同的 Titan 安裝位置都會導致無法啟動。當僅安裝了 Titan 時，應用程式可以使用解析同一個 Titan 的擁有者（owner）配接器。

耦合模式也接受未安裝亦未宣告任何框架套件的純 bootstrap。在此情況下，背景服務會提供自己的配接器。

此行為會宣告為擁有者能力 `applicationRuntimeResolution: 1`，並透過 `omnitron status --json` 與共用的背景服務狀態 API 回報於 `execution.ownerCapabilities` 中。較舊的擁有者在應用程式重新啟動後可能會保留 Node 套件的解析快取。此時若在相同的絕對 bootstrap 路徑下替換 `node_modules`，便可能導致以先前的配接器啟動新的應用程式。僅更新後端並不會更新擁有者的解析器。請還原先前一致的應用程式 SDK，或透過暫停應用程式與回復（rollback）機制來準備經過驗證的擁有者轉換。

針對開發中的 SDK 更新，請僅暫停受影響的原始碼監看器與應用程式，執行一般的凍結相依套件安裝，然後透過 Omnitron 重新啟動這些應用程式以重建其進入點。請保留其他專案的監看器選取狀態，並在還原原始選取狀態前先驗證就緒狀態（readiness）。驗證測試（qualification）必須在同一個常駐擁有者下演練升級與回復流程；從全新的 shell 成功匯入並無法涵蓋其快取的解析歷史紀錄。

針對已安裝的應用程式，請將每個程式碼修訂版本及其相依套件保留在獨立的實體目錄中，並保留專案的註冊與狀態路徑。透過現有的擁有者驗證新的啟動流程、重複執行一般的應用程式啟動，並測試切換回先前的安裝版本。當排程工作會啟動自己的直譯器時，請另外檢查工作指令。一般的本機開發堆疊則會直接執行其工作樹（working tree）。

## 程序清理器（Process janitor）— `process-janitor.ts` {#process-janitor--process-janitorts}

背景掃描機制，負責回收以下程序：

- **孤兒程序（Orphans）** — 所屬的 `AppHandle` 已不存在的子程序（例如：背景服務在產生程序途中被強制終止）。
- **殭屍程序（Zombies）** — 已結束執行但其結束狀態尚未被回收的子程序。

清理器會定期執行，但不會過於激進而誤殺正常的子程序。清理器的存在意味著背景服務重新啟動時，不會留下孤兒子程序 PID 外洩的問題。

## 建置服務（Build service）— `build-service.ts` {#build-service--build-servicets}

透過 esbuild 將每個程序進入點預先打包至應用程式的 `.omnitron-build/` 目錄中，使背景服務只需匯入單一編譯後的 `bootstrap.js`，而不必在每次啟動時重新編譯原始碼。這是執行時期的打包路徑；同時也驅動用於 bootstrap 模式熱重載的 esbuild 匯入圖（import-graph）監看器。

> `omnitron deploy build <app>` 所產生的部署用 **tarball** 屬於另一條獨立路徑：它會經過 `ArtifactBuilder`（`src/project/artifact-builder.ts`），執行應用程式的 `pnpm build`、解析工作區相依套件，並寫入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 會回報產物（artifact）路徑、版本、大小與檢查碼（checksum）。

## 重新載入語意 {#reload-semantics}

在支援的情況下，`omnitron reload <app>` 會觸發滾動式重新載入：

- 在 **module-worker 模式**下：`ProcessSupervisor.restartChild()` 會依序重新啟動每個宣告的子程序，且**一旦發生第一個子程序失敗、身分變更或 30 秒健康檢查逾時便會立即停止**，而不會繼續處理後續的子程序。多執行個體集區（`instances > 1`）會在啟動替代執行緒就緒的同時排空現有工作執行緒；單一執行個體子程序則會先停止再重新啟動，期間會有短暫空窗。
- 在 **classic 模式**（或任何沒有監管器的應用程式）下：會直接退回使用 `restartApp(name)`（先停止再啟動 — 不會並存分支執行）。

（在 `omnitron reload` 中省略 `<app>` 則會呼叫 `restartAll()`。）

## 監看控制（操作者 API） {#watch-control-operator-api}

`OmnitronDaemon` 服務公開了以下方法：

| 方法 | 效果 |
| --- | --- |
| `enableWatch({apps?})` | 開始監看列出的應用程式（若省略則監看全部） → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | 停止所有檔案監看器 |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }`，其中每個項目包含 `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 檢查、暫停或恢復個別應用程式的原始碼監看，並回傳收據（receipt） |

CLI 透過 `omnitron up` 的 `--no-watch` 旗標隱含提供這些控制 — 在執行時期無需重新啟動即可切換。

## 個別應用程式的可觀測性 {#per-app-observability}

每個已啟動的應用程式會回報以下訊號：

- **stdio 日誌** → 由背景服務的日誌收集器服務接收。
- **程序指標（Process metrics）** 由背景服務進行取樣。工作執行緒的樣本會透過已驗證的複寫寄件匣（replication outbox）傳送至控制器。
- **健康狀態探針（Health probes）** → 由背景服務的健康狀態排程器拉取。
- **就緒／關閉（Ready / shutdown）** → 透過 fork 通道進行 IPC 交握。

協調器會對每個 fork 程序自動植入檢測，因此這些訊號皆為自動回報 — 應用程式除了載入 `titan-health` / `titan-metrics` 模組外，無需明確接線任何設定。

## 失敗復原 {#failure-recovery}

| 症狀 | 協調器回應 |
| --- | --- |
| 子程序以非零結束碼結束 | 套用重新啟動原則；退避（backoff）等待；持久化記錄 `restarts++` |
| 子程序在就緒交握時逾時 | 視為啟動失敗；退避等待；重試直到達到 `maxRestarts` |
| 容器身分識別不符 | 顯示錯誤；將應用程式標記為 `crashed`；不進行自動重試 |
| TS 編譯錯誤 | 顯示錯誤；若為開發模式，監看器會在下次存檔時重新嘗試 |
| 找不到 bootstrap 模組 | 標記為 `crashed`；顯示來自載入器的錯誤 |
| 清理器發現孤兒程序 | 對孤兒程序發送 `SIGKILL`；寫入日誌 |

## 反模式 {#anti-patterns}

- **在 classic 模式下將許多 `@Module` 塞入單一龐大的 bootstrap。**
  這會在同一個程序中載入所有內容。建議改用 module-worker 模式，為每個關注點配置獨立程序。
- **直接修改背景服務狀態資料庫以移除當機的應用程式。** 請改用
  `omnitron stop project/stack/app` 來處理受影響的應用程式。
- **在正式環境中啟用檔案監看器。** 這不僅浪費 CPU，還可能在推送設定時意外觸發正式環境的熱重載。正式環境的生態系統應在堆疊或應用程式項目中設定 `watch: false`（或使用 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` 啟動背景服務）。
- **循環的拓撲宣告。** 相依性解析器會偵測循環依賴並拒絕啟動。請重構以打破循環（常見做法：引入一個由雙方共同匯入的共用介面模組）。
- **在同一個應用程式中混用 classic 與 worker 模式。** 請擇一使用。協調器可以同時並存執行兩種模式，但僅限於不同的應用程式之間 — 在單一應用程式內部，模式必須是全域一致的。

## 停止確認機制 {#stop-acknowledgements}

應用程式必須在其監管器、classic 程序群組與拓撲集區都確認終止後，才會被標記為 `stopped`。失敗的集區會保留其控制代碼（handle）以便復原。classic 啟動器會使用 Titan 的程序終止輔助函式；僅發送訊號或等待逾時並不會被視為成功停止。

基礎設施拆解（teardown）會回報失敗的容器，並保留堆疊擁有權與連接埠保留設定，直到移除成功為止。Xec Docker 配接器會將名稱解析為不可變的容器 ID，並在移除後驗證其確實不存在。名稱已被替換、背景服務無法使用或請求遭拒絕，都會明確視為失敗。

Xec Docker 配接器會保留請求的停止寬限期（grace period），並預留時間等待傳輸確認。若超過期限，結果將視為未知。在重試或上報問題之前，請先使用原始 ID 檢查該容器的狀態。

RPC 服務撤銷（withdrawal）也是確認程序的一部分。撤銷失敗時會保留其路由器以便重試，同時程序終止仍會繼續執行。已銷毀的集區會拒絕延遲送達的背景產生請求；銷毀操作為不可逆的終結狀態。

擁有者會為每個專案／堆疊儲存一個 FULL 持久性（durability）的 SQLite 防護柵欄（fence），將停止操作繫結至確切的控制代碼世代與操作識別碼。自動恢復機制無法清除蓄意執行的停止操作。有關控制器／節點收據、部署先決條件與剩餘配置限制，請參閱[已確認的堆疊停止](./projects.md#confirmed-stack-stops)。

## 延伸閱讀 {#see-also}

- [背景服務（Daemon）](./daemon.md) — 呼叫協調器的元件
- [架構（Architecture）](./architecture.md) — 協調器在整體架構中的定位
- [titan-pm](../titan/modules/pm.mdx) — 協調器所建構於其上的程序管理員
- [服務參考（Services reference）](./services-reference.md) — `OmnitronDaemon.exec` 透過服務路由器進行路由
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
