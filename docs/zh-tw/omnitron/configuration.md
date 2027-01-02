---
sidebar_position: 7
id: "zh-tw/omnitron/configuration"
slug: "/zh-tw/docs/omnitron/configuration"
title: "組態設定"
description: "omnitron.config.ts、defineEcosystem() 與 defineSystem() 的所有欄位說明。"
locale: "zh-tw"
canonicalId: "omnitron/configuration"
canonicalSha256: "cb817ef99f9a8814"
---

# 設定 {#configuration}

一個儲存庫就是一個[包含多個堆疊的專案](./projects.md)。請使用根目錄的設定來定義共用的應用程式設定；額外的設定檔案可以貢獻具名的堆疊（stack），而無須建立額外的專案。

Omnitron 由兩個檔案驅動：

| 檔案 | 用途 | 匯入 |
| ---- | ------- | ------- |
| `omnitron.config.ts`（儲存庫根目錄） | **Ecosystem（生態系統）** — 定義有哪些應用程式、堆疊與基礎設施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（每個應用程式各自擁有） | **System（系統）** — 定義應用程式要執行哪些處理程序 | `defineSystem({ ... })` |

生態系統設定會將資料或工廠函式匯出為 `default`；啟動引導程式（bootstrap）則會匯出其系統定義。生態系統載入器會在選定的專案目錄中依序尋找 `omnitron.config.ts`、`.js`，接著是 `.mjs`。也可以使用 `loadEcosystemConfigFile` 指定明確的檔案。守護程序（daemon）會在啟動時讀取每個應用程式的 bootstrap。

已依據 `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）驗證。

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

當省略監督（supervisor）、監控（monitoring）與日誌（logging）等設定區段時，系統會使用各自的預設值。

### 工廠函式與即時設定讀取 {#factories-and-fresh-configuration-reads}

非同步工廠函式可將建置輸入與執行時期密鑰分開處理：

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` 是預設階段（phase）。一般的發行建置器（release builder）會提供 `release`；它不需要讀取範例中的權杖（token）。範例中所選取的應用程式仍須宣告 bootstrap、script 或確切的發行版本參考（release reference）。建置輸入與匯入的註冊項目會參與[來源准入（source admission）](./releases.md)。

每次讀取都會在一個新的短生命週期處理程序中，評估實際檔案及其完整的原生匯入圖（import graph）。變更遞移匯入（transitive import）會在下次重新載入時生效；不會保留先前選取所殘留的 ESM 或 CommonJS 快取。TypeScript、`import.meta.url`、`createRequire`、呼叫端的工作目錄與目前的環境變數都會維持其正常語意。隨後，相對的應用程式路徑會錨定至設定檔所在目錄；明確指定的絕對路徑 `cwd` 則會保留。

工廠函式會傳回純宣告式物件、陣列與有限的基本型別值（primitive values）。選用的 `undefined` 值會被保留。結果中的函式、存取子（accessor）、類別實例、循環參考（cycle）、symbol 與 bigint 值都會被拒絕，而不會默默被移除或強制轉型。請將可執行的生命週期掛勾（lifecycle hook）放在 `defineSystem` 中，而非放在生態系統結果裡。工廠函式不得啟動服務，也不得依賴修改控制器的 `process.env`：其處理程序會在讀取完成後結束。設定檔仍屬於具備檔案系統與網路存取權的可信任可執行程式碼；此隔離機制控制的是資料新鮮度與生命週期，而非權限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 預設為 60 秒，可接受最多十分鐘的正值。定義檔讀取與生態系統讀取使用相同的子處理程序生命週期：呼叫端會等待結果與處理程序結束、超過期限會終止讀取程序，且當父程序斷開連線時，待處理的非同步讀取也會終止。輸出為私密且限制在 1 MiB 以內；傳回的資料限制在 16 MiB 以內。失敗時會保留有長度上限且已遮蔽憑證的失敗原因與根本原因（cause）。匯入過程的輸出不會汙染 CLI 的 JSON 輸出。

### 頂層欄位 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 欄位           | 型別                                                       | 必填     | 預設值                               |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`、image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo（在 `defineEcosystem` 中為選填，會在解析後的 `IEcosystemConfig` 上自動填入） |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 s / 5 s（在 `defineEcosystem` 中為選填，會在解析後的 `IEcosystemConfig` 上自動填入） |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 days（在 `defineEcosystem` 中為選填，會在解析後的 `IEcosystemConfig` 上自動填入） |

`StackName` 的型別為 `'dev' | 'test' | 'staging' | 'prod' | string`。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` 中的每個項目：

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| 欄位            | 用途                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | 唯一的應用程式 ID — 由每個 CLI 指令使用                                   |
| `bootstrap`     | 原始碼或編譯後的 bootstrap 路徑，相對於 `cwd` 或使用絕對路徑              |
| `script`        | 傳統 `main.ts` 的路徑（舊版單一處理程序應用程式）                         |
| `enabled`       | 設為 `false` 時會在 `startAll` 期間略過                                   |
| `critical`      | 崩潰次數超過 `maxRestarts` 時會導致**守護程序（daemon）**停止運作         |
| `dependsOn`     | 等待這些應用程式回報健康狀態後，再啟動此應用程式                          |
| `env`           | 合併覆蓋於處理程序環境變數之上的應用程式層級環境變數                      |
| `cwd`           | 相對路徑的基準目錄；會自動標記為設定檔所在的目錄                          |
| `restartPolicy` | 針對個別應用程式覆寫生態系統的 `supervision`（包含 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom`   | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用於匯入已驗證的產出端發行成品（release artifact） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 以發行版本為基礎的應用程式之編譯後進入點、僅限請求驗證進入點與已安裝的邊界根目錄 |
| `startupTimeout`| 在判定為失敗前等待就緒交握（ready handshake）的最大毫秒數（預設值：bootstrap 子程序為 `60_000` ms，傳統 `script` 應用程式為 `30_000` ms） |
| `watch`         | 開發模式檔案監看：字串代表目錄；完整設定物件；或設為 `false`              |
| `staticCheckoutFiles` | 相對於 `cwd` 的確切受追蹤靜態瀏覽器資產（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`），適用於符合僅限 checkout 執行 `omnitron sdk reattest` 資格之 `watch: false` 傳統應用程式 |

一個生態系統項目描述一個應用程式。請使用 `processes[].instances` 在個別的 `defineSystem` 處理程序項目上宣告複本（replica）數量；傳統的 `script` 項目則會啟動一個處理程序。系統不提供應用程式層級的 `instances` 覆寫設定。若現有設定中出現非 1 的倍數設定，系統會在生命週期變更前直接拒絕，而不會默默啟動少於請求數量的處理程序。執行時期集區（pool）的擴縮請使用 `omnitron scale <app> <count> --process <pool>`，這不會改寫已宣告的拓撲結構。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 個具唯一名稱的檢查項目。`intervalMs`（1–300 秒，預設 5 秒）限制結果重用的時間範圍；`timeoutMs`（100 ms–10 秒，預設 3 秒）限制每次 HTTP 檢查的逾時時間。HTTP 探測器（probe）會宣告 `url`、選填的成功狀態碼 `expectedStatus`，以及選填的 `expect`（包含 1–16 個確切的 JSON 純量欄位）。每個傳統應用程式可宣告一個心跳探測器（heartbeat probe），包含相對於 `cwd` 的 `file` 與 `maxAgeMs`（1 秒–24 小時）。請將多個網域檢查整合至該報告中。Bootstrap 應用程式則透過 `hooks.onHealthCheck` 回報已完成的工作。請參閱[就緒狀態與心跳探測範例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

檔案系統監看器會比對完整的路徑區段：`['test']` 會排除測試目錄；`['test/**']` 並非 glob 模式，不會比對任何區段。預設排除項目包含 `node_modules`、`dist`、`.git` 與測試目錄。啟動（Bootstrap）原始碼變更會使用編譯器的匯入圖（import graph），包含工作區函式庫。兩種監看器模式請參閱[開發指南](./recipes.md)。

監看（Watch）是共享擁有者（shared owner）中的應用程式原則。已安裝的發行版本會從監看器與原始碼編譯兩者中排除，即使其他應用程式使用開發模式亦然。其 `releaseRoot` 標記了已安裝的執行邊界；啟動收據（launch receipts）與完整性檢查仍會驗證其檔案。切勿將 `releaseRoot` 新增至原始碼項目以繞過發行準入。

`watch: false` 會抑制原始碼項目的自動重新建置與重新啟動；明確的重新啟動仍會編譯其目前的 TypeScript 原始碼。停用監看會等待監看器釋放資源，並取消排隊中的自動重新啟動。啟用監看則會協調處理在停用期間所做的變更，無需再次編輯檔案。

如果在重新啟動正在停止應用程式時明確重新定義該應用程式，先前的重新啟動請求將會被取消，包含完全相同的重新定義。該應用程式會以目前的定義維持停止狀態；請檢視該應用程式並明確啟動它。當應用程式的定義未變更時，僅停用全域監看仍會讓已核准的重新啟動完成。

停止並恢復已安裝的堆疊（stack）會獨立於此監看原則之外保留其已驗證的發行版本。這些保證需要已更新的執行擁有者；僅更新控制器無法變更已載入至較舊擁有者中的監看器。

### `IStackConfig` {#istackconfig}

堆疊（stack）會在專案內劃分環境範圍。開機與自動復原會獨立核准已啟用的堆疊：本機 Docker 的可用性不會限制遠端掛載或使用外部基礎架構的堆疊。佈建失敗會持續關聯至受影響的堆疊，該堆疊會以一至十五分鐘的指數退避（exponential backoff）自行重試。執行中與降級狀態的堆疊會維持在應用程式監管之下；復原機制不會將其整體重新啟動。

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| 欄位             | 效果                                                                              |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — 單一主機；`remote` — 單一遠端主機；`cluster` — 多節點       |
| `infrastructureOwnership` | `stack`（預設）擁有佈建／遷移控制權；`controller` 為產生的非擁有節點配置；`external` 使用明確設定的現有服務 |
| `managedOrigin`   | `controller` 配置所需的來源專案／堆疊繫結；絕不會從專案基底名稱推斷 |
| `watch`           | 受管原始碼應用程式預設為 `true`；需要時可明確停用                                        |
| `nodes`           | 用於 `remote`/`cluster`：`IStackNode` 參與者清單                          |
| `infrastructure`  | 依個別堆疊覆寫生態系 `infrastructure`                                   |
| `settings`        | 容器前綴、連接埠位移、環境變數、日誌層級                                     |
| `apps`            | `'all'` 或明確清單 — 指定此堆疊中要執行的生態系應用程式                  |
| `portRange`       | 在此範圍內為堆疊服務自動配置連接埠                          |
| `serviceOverrides`| 依個別服務覆寫宣告的基礎架構（例如指向外部主機等）     |
| `capacity`        | 選用的 `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、選用的 `monthlyCostPerHost`），供 `omnitron topology capacity` 與滾動部署暫停準入使用 |
| `release`         | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff`| 接收端本機已驗證的發行版本安裝指標（絕不會透過交接 RPC 傳送） |

非擁有（non-owning）模式僅適用於本機應用程式配置。它們會保留明確的應用程式連線設定，拒絕堆疊層級的基礎架構宣告與 `serviceOverrides`，並忽略可能屬於其他堆疊的生態系基礎架構預設值。需求探索（requirement discovery）不會授權節點建立替代服務或執行其遷移。請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

每個遠端節點都會執行各自的 omnitron 背景服務（通常作為 **slave**）。主節點背景服務會透過 `OmnitronSync` 服務協調狀態複寫。

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

連接埠位移讓您可以在同一部主機上同時執行 `dev` 與 `staging` 堆疊：

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — 重新啟動原則 {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| 策略        | 行為                                                          |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | 僅重新啟動當機的應用程式；其餘應用程式繼續執行                      |
| `one_for_all`   | 當其中一個應用程式當機時，重新啟動所有應用程式（原子性堆疊重啟）           |
| `rest_for_one`  | 重新啟動當機的應用程式，以及在該應用程式之後啟動的所有應用程式（級聯修復） |

預設值：`one_for_one` / `5` 次重新啟動 / `60 000` 毫秒時間窗 /
指數退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| 欄位                     | 效果                                          |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | 探測執行的頻率（預設 15 秒）             |
| `healthCheck.timeout`     | 單次探測的逾時期限（預設 5 秒）                |
| `metrics.interval`        | 取樣頻率（預設 5 秒）                    |
| `metrics.historyMaxAge`   | 永續性歷史紀錄保留時間（預設 `7d`）；Titan 會驗證該時間長度。在具有虛擬 `storageRoots` 的受管主節點上，`ControllerMetricsStorage` 會保護主機保留空間並自動調整封存頻率（[可觀測性](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention`       | 舊版數值設定；不會控制永續性儲存體 |
| `alertSink`               | 選用的背景服務警示 Netron 傳遞目標 `{ app, service, method, host? }` |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` 與 `maxFiles` 會限制磁碟上輪替**檔案**的數量與大小。
`databaseRetentionDays` 則會限制**資料表** — 這是一種具備不同故障模式的獨立儲存空間，而在該設定出現之前，該資料表完全沒有上限：開發主機曾累積高達 13 GB 的 `logs`。兩週的時間長度足以調查週末發生的異常事件，同時也足夠精簡，讓該資料表不再佔據磁碟空間的首位。

資料保留機制只會刪除資料列，不會縮減檔案大小。Postgres 會將釋放的分頁保留在資料表內部以供重複使用，因此曾經龐大的資料表在磁碟上仍會維持龐大的佔用空間 — `doctor` 會將此情況另外回報為 `db.bloated`，並提示您使用 `VACUUM FULL` 或 `pg_repack` 回收空間。若 `logs` 資料表遠大於其實際存活資料列數，代表資料保留機制運作正常，只是空間尚未歸還給作業系統。

當背景服務接收的設定中缺少該鍵值時，會將資料保留機制**關閉** — 若收集器內部選用了錯誤的預設值，可能會刪除無人要求刪除的歷史紀錄。以正常方式載入的設定會包含上述預設值；手動組裝的設定則不會。

個別應用程式的覆寫設定位於 `IAppDefinition.observability.logging`
（請參閱下方的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定完成後，Omnitron 會為每個堆疊佈建一個 OpenResty/Lua 閘道容器 — 提供反向代理、維護模式（由 Redis 驅動）、速率限制，以及未來的 PoW 驗證碼。

## `defineSystem(definition)` — 各應用程式的 `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### 頂層欄位 — `IAppDefinition` {#top-level-fields--iappdefinition}

| 欄位             | 型別                                                                                                                                | 必填 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :--: |
| `name`           | `string`                                                                                                                            |  ✓   |
| `version`        | `string`                                                                                                                            |  ✓   |
| `processes`      | `IProcessEntry[]` — 必須包含 ≥ 1 個項目                                                                                             |  ✓   |
| `requires`       | `IAppRequirements` *（已棄用；請改用 `config/default.json` 中的 `omnitronConfig.infrastructure`）*                                  |      |
| `auth`           | 應用程式層級的驗證管理員 / JWT 設定                                                                                                 |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |      |
| `hooks`          | `beforeCreate`、`afterCreate`、`beforeStart`、`afterStart`、`beforeStop`、`afterStop`、`onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 宣告式基礎設施（資料庫、Redis、S3、自訂服務）                                                                 |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每個項目都會成為一個獨立的 fork（當 `instances > 1` 時，則為 N 個 fork 組成的集區）。

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### 拓撲 — 跨程序服務網格 {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron 會自動探索此程序中的 `@Service` 中繼資料，並在應用程式的私有 Netron context 中註冊代理。集區會使用負載平衡分派；單例則會跟隨其當前的子程序。
- `access: [...]` — 此程序所需的 Netron 服務名稱清單。Bootstrap 會將代理注入 DI 中，並使用 `createToken('topology:{ServiceName}')` 作為權杖。

服務名稱會在單一應用程式啟動範圍內解析。另一個專案或堆疊中的相同名稱彼此獨立；若單一應用程式內出現重複的提供者，啟動將會失敗。請參閱[應用程式服務隔離](./topology.md#application-service-isolation)。

`access` 宣告要注入的同層代理。同一應用程式中的程序共享其私有服務命名空間。它不會在這些同層程序之間建立作業系統隔離或個別方法的授權控制。

#### 傳輸協定 {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

設定 `transports.http.port` 或 `.websocket.port`，即可透過這些協定從此特定程序公開 Netron。

#### 擴展（集區模式，`instances > 1`） {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

`auto` 策略使用 `titan-pm` 自動擴展器——協調器會根據目標值新增或移除背景工作程序（若省略，預設為 `maxInstances: instances * 4`、`targetCPU: 70`、`targetMemory: 80`、`queueThreshold: 10` 與 `cooldownPeriod: 30_000`）。`fixed` 則無論負載為何，都會維持所宣告的 `instances` 數量。

#### 個別程序驗證 {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` 會明確停用驗證；若省略則繼承應用程式的驗證設定。

### `OmnitronAppConfig` — 宣告式基礎設施（各應用程式的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

位於 `config/default.json` 中的 `omnitron` 鍵值下（而非 `bootstrap.ts`）：

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| 欄位             | 型別                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不會讀取 `dedicated`；每個應用程式都會在堆疊的共用 PostgreSQL 容器中取得自己的資料庫） |
| `redis`          | `boolean \| { prefix?, dedicated? }`（不會讀取 `dedicated`；每個應用程式都會共用堆疊的 Redis 容器並分配到專屬的 DB 索引）                 |
| `s3`             | `boolean \| { bucket?, quota? }`                                                                                                          |
| `services`       | `{ discovery?, notifications?, pricing? }`                                                                                                |
| `infrastructure` | `Record<string, IServiceRequirement>` — 自訂容器                                                                                          |

`services` 會啟用由守護程序為您串接的共用能力，而非由它佈建的基礎設施：

| 旗標            | 串接內容                                                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `discovery`     | 向服務探索機制註冊應用程式                                                                                                       |
| `notifications` | 將應用程式連線至通知專用的 Redis 資料庫                                                                                          |
| `pricing`       | 注入 `pricingRedis`（包含主機、連接埠、密碼以及**定價應用程式自身的 Redis 資料庫索引**），讓此應用程式能直接從來源讀取價格資料，而不必透過 RPC 請求 |

`pricing` 是特別值得留意的一項：它在設計上就是跨應用程式的，資料庫索引由守護程序配置而非由您手動指定，而且沒有其他機制能讓一個應用程式連線到另一個應用程式的 Redis。

Omnitron 會讀取這些設定、佈建缺少的基礎設施，並在啟動時將解析後的環境變數（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入應用程式。應用程式永遠不需要寫死基礎設施位址。

→ 完整參考：[基礎設施](./infrastructure.md)。

### 生命週期勾點 {#lifecycle-hooks}

應用程式層級與程序層級的 `hooks` 具有相同的結構：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

程序層級的勾點會覆寫應用程式層級的勾點。對於類別模組進入點（包含具名匯出），`afterCreate(app, RootModule)` 會接收傳遞給 `Application.create` 的確切已載入 `ModuleConstructor`，使背景工作程序本地繫結與 [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) 共享類別識別而不致產生雙重打包不相符問題（若使用工廠函式或命名空間備援則不會傳入；現有的單引數 `afterCreate(app)` 勾點仍維持相容）。使用 `beforeStart` 進行結構描述完整性檢查；使用 `prepare`（在單一執行個體程序上搭配 `activation: 'after-ready'`，以取代 `afterStart`）依據已驗證的背景工作程序與探測器就緒狀態來把關啟用時機（當任一程序宣告 `activation` 時，預設 `shutdown.timeout` 會變為 `15_000` 毫秒 / `PREPARED_SHUTDOWN_MS`）；使用 `afterStart` 進行快取預熱；使用 `onHealthCheck` 將自訂檢查結果提供給健康探測器。請回傳具名 `checks` 並附上可採取行動的 `message` 值：例如 `details` 等任意欄位並不屬於程序健康檢查合約的一部分。守護程序會為 CLI 與 Console 保留檢查名稱與訊息。請參閱[網域就緒狀態](./diagnostics.md#domain-readiness)。

### 自訂路由 {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

自訂路由會與 Netron 公開的服務並存於同一個 HTTP 傳輸協定上。

## 守護程序設定 — `IDaemonConfig`（非專案設定） {#daemon-config--idaemonconfig-not-project-config}

守護程序本身的設定——路徑、連接埠、角色、叢集、密鑰、健康監視器——**不**在 `omnitron.config.ts` 中。預設值已內建（請參閱[守護程序 / 設定預設值](./daemon.md#daemon-configuration)）。請將支援的執行個體原則保存於 `~/.omnitron/config.json`（或選定的 `OMNITRON_HOME`）。CLI 旗標與環境變數僅會覆寫其明確公開的設定項目。這些屬於啟動時設定，而非即時動態變更。

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

還有三項額外的執行個體層級設定儲存在 `SavedDaemonConfig`（`~/.omnitron/config.json`）中，而非 `IDaemonConfig` 本身：`webapp?: boolean`（是否自動啟動 Console 伺服器）、`releaseStore?: ReleaseStoreConfig`（相容 S3 的成品儲存區 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`），以及 `storageRoots?: StorageRootPolicy`（由 `omnitron storage roots` 儲存的執行個體本地檔案系統識別資料，初始可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，永遠不會合併至 RPC 可見的守護程序設定中，且當在虛擬模式下設定時，也會在受管主節點上啟用 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)）。

### 資料庫備份原則 {#database-backup-policy}

將此欄位合併至守護程序現有的 `config.json` 中，並保留其餘設定與私有檔案權限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

該值為以毫秒為單位的正整數，上限為 `86400000`（24 小時）。若省略則預設為 30 分鐘。同一時間預算涵蓋每一次本地或 Docker PostgreSQL 的傾印與還原，包括串流、壓縮與持久檔案發佈。無效的值會在備份 RPC 與排程就緒前拒絕啟動。S3 物件傳輸與 Tor 封存檔不使用此設定。

請透過計畫性重新啟動或經審閱的[後端替換](./backend-handoff.md)來載入變更後的原則。使用 `omnitron backup schedules --json` 讀取生效的 `databaseTimeoutMs` 與上一次排程執行記錄。期限包含寫入持續成長之封存檔所花費的時間。逾時時，診斷資訊會回報所處階段及已處理的封存位元組數。對於 gzip 傾印而言，此計數為壓縮後的位元組數；PostgreSQL 會另外回報未壓縮的傳輸進度。增加時間預算時，請確認儲存空間足以容納整個封存檔。在還原逾時前已套用的 SQL 可能會留在資料庫中。請參閱[備份與還原](./cli.md#backups)。

#### 從排程傾印中排除本地資料庫 {#scheduled-database-exclusions}

0.4.13 原始碼在守護程序的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。請將其設為精確的 `project/stack/database` 目標清單。指定為 `project/stack` 的項目會涵蓋此主機上該堆疊中的每一個 PostgreSQL 資料庫。例如，開發人員可以排除可重建的快取與暫存環境，同時讓現有的每小時排程繼續保護其他資料庫。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

若省略或為空清單，則會包含所有符合資格的資料庫。守護程序會在啟動時將此原則套用至排程的 `all`、`full` 與單一資料庫執行作業。控制平面、守護程序狀態與其他資源的備份仍維持其正常範圍。在經過審閱的重新啟動或後端替換之後，`omnitron backup schedules --json` 會顯示已載入的排除項目、其涵蓋的可連線資料庫，以及每次執行作業所記錄的排除項目。手動備份與還原仍會使用已記錄的資料庫來源。排程輪替會保留屬於已排除資料庫的封存檔；當較舊封存檔所記錄的來源可能符合排除條件時，亦會將其保留。其他資料庫則維持正常的輪替機制。

## 執行時期 DTO（由 RPC 回傳） {#runtime-dtos-returned-by-rpc}

這些結構會出現在 `omnitron status` 的 JSON 輸出與 Web 應用程式資料中。

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`、`AggregatedHealthDto`、`LogEntryDto`、`AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

定義於 `src/config/types.ts` —— 請參閱該檔案以取得確切的欄位結構（`AggregatedHealthDto.apps[name]` 亦包含選用的 `observedAt`）。CLI 與 Web 應用程式會透過具型別的 `DaemonClient` 直接取用這些結構。

## 驗證 {#validation}

`defineSystem()` 會在載入模組時使用 `validateProcessTopology`（同時從 `@omnitron-dev/omnitron` 與 `@omnitron-dev/omnitron/config` 匯出）同步進行驗證：

| 檢查項目 | 擲出錯誤 |
| --------------------------------------------- | ----------------------------------------------- |
| 缺少 `name` 或非字串 | `DefineSystemError` |
| `processes` 為空 | `DefineSystemError('At least one process must be defined')` |
| 非一般物件或不可列舉的行程描述子 | `DefineSystemError` (`validateProcessTopology`) |
| 行程缺少 `name` | `DefineSystemError('Every process must have a name')` |
| 行程缺少 `module` | `DefineSystemError('Process X must have a module path')` |
| 重複的行程名稱 | `DefineSystemError('Duplicate process name X')` |
| HTTP 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` 時使用固定 HTTP/WS 連接埠，或繫結位址重疊（`0.0.0.0`、`[::]`、標準化 IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 無效的自動擴展邊界（必須滿足 `2 <= instances <= maxInstances`） | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` 搭配 `instances > 1`、缺少 `hooks.prepare` 或與 `afterStart` 並用 | `DefineSystemError` (`validateProcessTopology`) |
| 在沒有 HTTP/WS 連接埠的行程上設定 `rateLimit`，或原則無法序列化 | `DefineSystemError` (`validateRateLimits`) |

無效的組態會在 `import('bootstrap.js')` 時失敗——背景服務會顯示該錯誤並將應用程式標記為 `errored`。

## 載入器行為 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 會**直接在 `cwd` 內**檢查 `omnitron.config.ts`、`omnitron.config.js` 與 `omnitron.config.mjs`——它不會向上遍歷父目錄。執行 `omnitron up` 時，解析順序如下：

1. 明確指定的 `--config <path>`。
2. 專案登錄檔中明確指定的 `--project <name>`。
3. 符合 `cwd` 的已註冊專案（直接在 `cwd` 中的 `omnitron.config.ts`）。
4. 第一個已註冊的專案，接著是 `loadEcosystemConfig(cwd)`。

儲存在專案目錄 `omnitron.stacks.json` 中的使用者自訂堆疊會合併至 `omnitron.config.ts` 的宣告之下（發生名稱衝突時以 `config.stacks` 優先）。`@omnitron-dev/omnitron/config` 亦匯出 `createOmnitronConfigSchema(z)`（用於驗證 `config/default.json` 中 `omnitron` 區塊的 Zod 驗證器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 與 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 會自動標記為宣告該應用程式之組態檔所在的目錄——應用程式項目內的相對路徑會相對於專案根目錄解析，而非背景服務的工作目錄。極少需要手動覆寫。

## 建議目錄結構 {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — 編譯產物
  - `ingest/`
- `infra/`
  - `nginx/` — 閘道組態檔（由 ecosystem.gateway 參照）
- `package.json`
:::

## 反模式 {#anti-patterns}

- **將機密資訊放入 `omnitron.config.ts`。** 此檔案會被提交至版本控制。請使用 `omnitron secret set` 並在應用程式內透過 `process.env` 讀取。
- **在同一個應用程式上混用 `bootstrap` 與 `script`。** 請擇一使用：新程式碼請用 `bootstrap`，`script` 僅用於舊版傳統應用程式。
- **在各個堆疊間寫死連接埠號。** 請使用 `portOffsets`，讓 dev / staging 環境能在同一台主機上共存。
- **設定 `instances > 1` 卻未設定 `topology.expose`。** 若沒有 `expose`，集區工作程序對同級程序而言將不可見。請加上該設定，或移除集區。
- **到處使用 `critical: true`。** 如此一來，任何耗盡重試次數的重啟迴圈都會將應用程式標記為 `crashed` 並將問題上報至其監督者（在 `one_for_all` / `rest_for_one` 策略下會停用同級子程序，但不會終止背景服務或無關的應用程式）。請僅將 `critical` 保留給缺少它會真正使整個堆疊失效的行程或應用程式。
- **手動編輯 `config/default.json` 來新增基礎設施**，而非使用 `OmnitronAppConfig`。該結構描述會經過驗證——宣告式才是正確的做法。

## 互動式 SSH 原則 {#interactive-ssh-policy}

以程式化方式建構或啟動背景服務（`DaemonStartOptions`）時，`IDaemonConfig.terminal` 可接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 與 `disconnectTimeoutMs`。這些設定不會從 `omnitron.config.ts` 讀取。請參閱 [SSH 原則表與預設值](./terminal.md#session-lifetime-and-limits)。

## 檔案工作區匯出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用於設定每個節點的管理員檔案存取權限；它並非專案生態系統設定。省略時會在背景服務作業系統權限範圍內公開 `/` 檔案系統。設定 `enabled: false` 或 `roots: []` 可停用匯出。明確的 `roots` 陣列會以 `{ id, label, path, readOnly?, protectedPaths? }` 項目取代預設值（每個根目錄最多可設定 128 個相對於根目錄的受保護路徑）。組態範例與邊界說明請參閱[檔案工作區](./files.md#configure-access-per-node)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 這些組態所驅動的內容
- [背景服務](./daemon.md) — 專屬組態與生命週期
- [編排器](./orchestrator.md) — `defineSystem` 在啟動時的轉換結果
- [基礎設施](./infrastructure.md) — 深入探討 `OmnitronAppConfig`
- [CLI](./cli.md) — 讀取此組態的命令
