---
sidebar_position: 7
id: "zh-tw/omnitron/configuration"
slug: "/zh-tw/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem() 與 defineSystem() 的所有欄位。"
locale: "zh-tw"
canonicalId: "omnitron/configuration"
canonicalSha256: "231866d03fd7c92c"
---

# 設定 {#configuration}

一個儲存庫就是一個[包含多個堆疊的專案](./projects.md)。請使用根組態來定義共用的應用程式設定；額外的組態可以提供具名堆疊，而無需建立額外的專案。

Omnitron 由兩個檔案驅動：

| 檔案 | 用途 | 匯入項目 |
| ---- | ---- | -------- |
| `omnitron.config.ts`（儲存庫根目錄） | **Ecosystem（生態系）** — 定義有哪些應用程式、堆疊與基礎設施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（每個應用程式） | **System（系統）** — 定義應用程式執行的處理程序 | `defineSystem({ ... })` |

生態系檔案會將資料或工廠函式作為 `default` 匯出；啟動檔案（bootstrap）則會匯出其系統定義。生態系載入器會在選定的專案目錄中依序檢查 `omnitron.config.ts`、`.js` 與 `.mjs`。也可使用 `loadEcosystemConfigFile` 指定明確的檔案。守護程序（daemon）會在啟動時讀取每個應用程式的啟動檔案。

已根據 `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）驗證。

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

當省略監督（supervisor）、監控（monitoring）與日誌記錄（logging）的設定區段時，將使用其預設值。

### 工廠函式與全新組態讀取 {#factories-and-fresh-configuration-reads}

非同步工廠函式可將建置輸入與執行時期密鑰分離：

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

`runtime` 是預設階段。一般發佈建置器會提供 `release`；它不需要讀取範例中的權杖（token）。範例中所選取的應用程式仍必須宣告啟動檔案、指令碼或確切的發佈參考。建置輸入與匯入的註冊項目會參與[來源准入](./releases.md)。

每次讀取都會在一個全新、短生命週期的處理程序中評估實際檔案及其完整的原生匯入圖（import graph）。變更遞移匯入會在下一次重新載入時生效；不會保留先前選取所殘留的 ESM 或 CommonJS 快取。TypeScript、`import.meta.url`、`createRequire`、呼叫端工作目錄以及目前的環境變數皆保留其正常語意。相對的應用程式路徑隨後會錨定至組態目錄；明確的絕對路徑 `cwd` 則會予以保留。

工廠函式會傳回純粹的宣告式物件、陣列與有限原始型別值（finite primitive values）。選用的 `undefined` 值會被保留。結果內的函式、存取子（accessors）、類別實例、循環參照、symbol 與 bigint 值會被拒絕，而非默默移除或強制轉型。請將可執行的生命週期掛勾（hooks）放在 `defineSystem` 中，而非放在生態系結果內。工廠函式不得啟動服務，也不得依賴修改控制器的 `process.env`：其處理程序會在讀取完成後結束。組態仍屬於具備檔案系統與網路存取權限的可信任可執行程式碼；此隔離機制控制的是新鮮度與生命週期，而非權限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 預設為 60 秒，並接受最高十分鐘的正數值。定義與生態系讀取使用相同的子處理程序生命週期：呼叫端會等待結果與處理程序結束、逾時會終止讀取器，而父處理程序斷線會結束擱置中的非同步讀取。輸出為私有且限制為 1 MiB；傳回的資料限制為 16 MiB。失敗時會保留長度受限且已遮罩憑證的原因與起因（cause）。匯入時的輸出不會污染 CLI 的 JSON 輸出。

### 頂層欄位 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 欄位 | 型別 | 必填 | 預設值 |
| ---- | ---- | :--: | ------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | 連接埠 `8080`，映像檔 `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | | one_for_one / 5 / 60 000 ms / expo（在 `defineEcosystem` 中為選填，會在解析後的 `IEcosystemConfig` 上填入） |
| `monitoring` | `{ healthCheck, metrics }` | | 15 s / 5 s（在 `defineEcosystem` 中為選填，會在解析後的 `IEcosystemConfig` 上填入） |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | | info / 50 MB / 10 / true / 14 days（在 `defineEcosystem` 中為選填，會在解析後的 `IEcosystemConfig` 上填入） |

`StackName` 為 `'dev' | 'test' | 'staging' | 'prod' | string`。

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

| 欄位 | 用途 |
| ---- | ---- |
| `name` | 唯一的應用程式 ID — 由所有 CLI 指令使用 |
| `bootstrap` | 原始碼或編譯後的啟動檔案路徑，相對於 `cwd` 或為絕對路徑 |
| `script` | 傳統 `main.ts` 的路徑（舊版單一處理程序應用程式） |
| `enabled` | `false` 時會在 `startAll` 期間略過 |
| `critical` | 崩潰次數超過 `maxRestarts` 會導致**守護程序**停止運作 |
| `dependsOn` | 啟動此應用程式前，先等待這些應用程式回報健康狀態 |
| `env` | 覆寫並合併於處理程序環境變數之上的應用程式層級環境變數 |
| `cwd` | 相對路徑的基準目錄；會自動標記為組態檔所在目錄 |
| `restartPolicy` | 針對個別應用程式覆寫生態系 `supervision`（包含 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom` | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用於匯入經驗證的產生端發佈構件 |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 具備發佈基礎之應用程式的編譯後進入點、僅限請求驗證的進入點，以及已安裝的邊界根目錄 |
| `startupTimeout` | 視為失敗前等待就緒交握（ready handshake）的最長毫秒數（預設值：bootstrap 子處理程序為 `60_000` ms，傳統 `script` 應用程式為 `30_000` ms） |
| `watch` | 開發模式檔案監看：字串代表目錄；完整設定；或 `false` |
| `staticCheckoutFiles` | 傳統 `watch: false` 應用程式上相對於 cwd 的確切追蹤靜態瀏覽器資產（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`），適用僅限 checkout 的 `omnitron sdk reattest` |

一個生態系項目描述一個應用程式。請使用 `processes[].instances` 在個別 `defineSystem` 處理程序項目上宣告複本數量；傳統 `script` 項目會啟動一個處理程序。不存在應用程式層級的 `instances` 覆寫設定。現有組態中的非單位倍數會在生命週期變更前遭到拒絕，而非默默啟動比請求數量更少的處理程序。執行時期集區（pool）大小調整請使用 `omnitron scale <app> <count> --process <pool>`，且不會改寫已宣告的拓撲結構。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 個具唯一名稱的檢查項目。`intervalMs`（1–300 秒，預設 5 秒）限制結果重複使用的時間範圍；`timeoutMs`（100 ms–10 秒，預設 3 秒）限制每次 HTTP 檢查的逾時時間。HTTP 探針（probes）會宣告 `url`、選用的成功狀態碼 `expectedStatus`，以及選用的包含 1–16 個確切 JSON 純量欄位的 `expect`。每個傳統應用程式的一個心跳（heartbeat）探針會宣告相對於 `cwd` 的 `file` 與 `maxAgeMs`（1 秒–24 小時）。請在該報告中結合多個領域檢查。Bootstrap 應用程式則透過 `hooks.onHealthCheck` 回報已完成的工作。請參閱[就緒與心跳範例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

檔案系統監視器會比對完整的路徑區段：`['test']` 會排除測試目錄；`['test/**']` 不是 glob 模式，因此不會符合任何區段。預設排除項目包含 `node_modules`、`dist`、`.git` 與測試目錄。啟動（bootstrap）原始碼的變更會使用編譯器的匯入圖，包含工作區函式庫。兩種監視器模式的詳細說明請參閱[開發指南](./recipes.md)。

監視是共用擁有者（owner）內的應用程式原則。已安裝的發行版本會同時被排除在監視器與原始碼編譯之外，即使其他應用程式正在使用開發模式亦然。其 `releaseRoot` 會標記已安裝的執行邊界；啟動收據（launch receipt）與完整性檢查仍會驗證其檔案。請勿將 `releaseRoot` 新增至原始碼項目以繞過發行版本准入（release admission）。

`watch: false` 會抑制原始碼項目的自動重新建置與重新啟動；明確觸發的重新啟動仍會編譯其目前的 TypeScript 原始碼。停用監視時會等待監視器釋放，並取消已排入佇列的自動重新啟動。重新啟用時會協調停用期間所做的變更，無需再次編輯檔案。

如果應用程式在重新啟動已經正在停止它的過程中被明確重新定義，先前的重新啟動請求將會被取消，包含內容相同的重新定義。該應用程式會維持在目前定義下的停止狀態；請檢視其狀態並明確啟動它。當應用程式的定義未變更時，僅停用全域監視會讓已獲准入的重新啟動完成。

停止與恢復已安裝的堆疊會獨立於此監視原則保留其已驗證的發行版本。這些保證需要已更新的執行擁有者；僅更新控制器無法改變已載入於舊版擁有者中的監視器。

### `IStackConfig` {#istackconfig}

堆疊在專案內界定環境的範圍。啟動與自動復原會獨立准入已啟用的堆疊：本機 Docker 的可用性不會限制遠端連接或使用外部基礎設施的堆疊。佈建失敗仍會附屬於受影響的堆疊，該堆疊會以自身從 1 分鐘到 15 分鐘的指數退避進行重試。執行中與降級的堆疊會維持在應用程式監督之下；復原程序不會將它們整批重新啟動。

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

| 欄位              | 作用                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — 單一主機；`remote` — 單一遠端主機；`cluster` — 多節點                     |
| `infrastructureOwnership` | `stack`（預設）擁有佈建與遷移權；`controller` 為產生的非擁有節點配置；`external` 使用明確設定的既有服務 |
| `managedOrigin`   | `controller` 配置所需的來源專案/堆疊繫結；絕不會從專案基底名稱推斷                  |
| `watch`           | 受管理的原始碼應用程式預設為 `true`；需要時可明確停用                               |
| `nodes`           | 適用於 `remote`/`cluster`：`IStackNode` 參與者清單                                 |
| `infrastructure`  | 每個堆疊對生態系 `infrastructure` 的覆寫設定                                        |
| `settings`        | 容器前綴、連接埠偏移、環境變數、日誌層級                                            |
| `apps`            | `'all'` 或明確清單 — 指定此堆疊中要執行哪些生態系應用程式                           |
| `portRange`       | 在此範圍內為堆疊服務自動配置連接埠                                                  |
| `serviceOverrides`| 針對每個服務覆寫已宣告的基礎設施（例如指向外部主機等）                              |
| `capacity`        | 選用的 `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`，以及選用的 `monthlyCostPerHost`），供 `omnitron topology capacity` 與滾動部署暫停准入使用 |
| `release`         | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff`| 接收端本機已驗證發行版本安裝指標（絕不透過交接 RPC 傳遞）                         |

非擁有模式僅適用於本機應用程式配置。它們會保留明確的應用程式連線設定，拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略可能屬於其他堆疊的生態系基礎設施預設值。需求探索不會授權節點建立替代服務或執行其遷移。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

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

每個遠端節點都會執行各自的 omnitron 守護程序（通常作為 **slave**）。主控守護程序會透過 `OmnitronSync` 服務協調狀態複寫。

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

連接埠偏移讓您能在同一台主機上同時並排執行 `dev` 與 `staging` 堆疊：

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

| 策略            | 行為                                                               |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | 僅重新啟動當機的應用程式；其餘應用程式繼續執行                     |
| `one_for_all`   | 當其中一個應用程式當機時，重新啟動所有應用程式（原子性堆疊重新啟動） |
| `rest_for_one`  | 重新啟動當機的應用程式以及所有在它之後啟動的應用程式（連鎖修復）   |

預設值：`one_for_one` / `5` 次重新啟動 / `60 000` 毫秒時間視窗 / 指數退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| 欄位                      | 作用                                            |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | 探針執行的頻率（預設為 15 秒）                  |
| `healthCheck.timeout`     | 每次探針的逾時時間（預設為 5 秒）               |
| `metrics.interval`        | 指標取樣週期（預設為 5 秒）                     |
| `metrics.historyMaxAge`   | 持久歷史紀錄保留期間（預設為 `7d`）；Titan 會驗證該期間設定。在使用虛擬 `storageRoots` 的受管理主控節點上，`ControllerMetricsStorage` 會保護主機保留空間並自動調整封存週期（[可觀測性](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention`       | 舊版數值設定；不會控制持久化儲存體              |
| `alertSink`               | 選用的守護程序警示 Netron 傳送目標 `{ app, service, method, host? }` |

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

`maxSize` 與 `maxFiles` 會限制磁碟上輪替**檔案**的大小與數量。`databaseRetentionDays` 則用來限制**資料表** — 這屬於具有不同失敗模式的不同儲存體，在這個設定出現之前，資料表完全沒有上限：開發主機的 `logs` 曾達到 13 GB。兩週的時間長度足以讓您調查週末發生的事件，同時也足夠短，使資料表不再成為磁碟上體積最大的項目。

保留原則只會刪除資料列，並不會縮減檔案大小。Postgres 會將釋出的分頁保留在資料表內部並重複使用，因此曾經龐大的資料表在磁碟上仍會維持很大的體積 — `doctor` 會將此狀況另外回報為 `db.bloated`，並指示您使用 `VACUUM FULL` 或 `pg_repack` 來回收空間。當 `logs` 資料表的體積遠大於其實際有效資料列數量時，代表保留原則正在運作，只是空間尚未歸還給作業系統。

當守護程序收到的設定中缺少此鍵值時，會將保留功能**關閉** — 若在收集器內部選用錯誤的預設值，可能會刪除沒人要求刪除的歷史紀錄。以正常方式載入的設定會帶有上述預設值；手動組裝的設定則不會。

每個應用程式的覆寫設定位於 `IAppDefinition.observability.logging`（請參閱下方的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定完成後，Omnitron 會為每個堆疊佈建一個 OpenResty/Lua 閘道器容器 — 提供反向代理、維護模式（由 Redis 驅動）、速率限制以及未來的 PoW 驗證碼（captcha）功能。

## `defineSystem(definition)` — 每個應用程式的 `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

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
| `processes`      | `IProcessEntry[]` — 必須包含 ≥ 1 項                                                                                                 |  ✓   |
| `requires`       | `IAppRequirements` *(已棄用；請改用 `config/default.json` 中的 `omnitronConfig.infrastructure`)*                                    |      |
| `auth`           | 應用程式層級驗證管理員 / JWT 設定                                                                                                   |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |      |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 宣告式基礎架構（database、redis、s3、自訂服務）                                                               |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每個項目都會對應成一個獨立的 fork（或者當 `instances > 1` 時，對應成包含 N 個 fork 的集區）。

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

#### 拓撲 — 跨行程服務網格 {#topology--cross-process-service-mesh}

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

- `expose: true` — Omnitron 會從此行程自動探索 `@Service` 中繼資料，
  並在應用程式的私有 Netron 內容中註冊代理。集區採用負載平衡分派；
  單例（singleton）則會跟隨其目前的子行程。
- `access: [...]` — 此行程所需的 Netron 服務名稱清單。Bootstrap 會將代理
  注入 DI，對應至 `createToken('topology:{ServiceName}')`。

服務名稱會在單一應用程式啟動範圍內解析。其他專案或堆疊中的相同名稱
彼此獨立；同一應用程式內若出現重複的提供者，啟動將會失敗。請參閱
[應用程式服務隔離](./topology.md#application-service-isolation)。

`access` 會宣告要注入的同級（sibling）代理。同一應用程式中的行程共用
其私有服務命名空間。這並不會在這些同級行程之間建立作業系統層級的隔離或
個別方法的授權控制。

#### 傳輸層 {#transports}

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

設定 `transports.http.port` 或 `.websocket.port`，即可從這個特定行程
透過對應的協定公開 Netron。

#### 擴縮（集區模式，`instances > 1`） {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

`auto` 策略使用 `titan-pm` 自動擴縮器 — 協調器會依據目標值增減工作行程。
`fixed` 則不論負載為何，始終維持所宣告的 `instances` 數量。

#### 每個行程的驗證設定 {#per-process-auth}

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

`auth: false` 會明確停用驗證；省略時則繼承應用程式的驗證設定。

### `OmnitronAppConfig` — 宣告式基礎架構（每個應用程式的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

位於 `config/default.json` 的 `omnitron` 鍵之下（而非在 `bootstrap.ts` 中）：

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

| 欄位             | 型別                                                          |
| ---------------- | ------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不會讀取 `dedicated`；每個應用程式都會在堆疊共用的 PostgreSQL 容器中取得各自的資料庫） |
| `redis`          | `boolean \| { prefix?, dedicated? }`（不會讀取 `dedicated`；每個應用程式會共用堆疊的 Redis 容器，並分配專屬的 DB 索引） |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — 自訂容器              |

`services` 會啟用由守護程序為您接線的共用能力，而非由其佈建的基礎架構：

| 旗標 | 接線內容 |
| ---- | -------- |
| `discovery` | 向服務探索機制註冊應用程式 |
| `notifications` | 將應用程式連線至通知用的 Redis 資料庫 |
| `pricing` | 注入 `pricingRedis` — 包含主機、連接埠、密碼以及**定價應用程式自身的 Redis 資料庫索引** — 讓此應用程式能直接從來源讀取價格資料，而不需透過 RPC 查詢 |

`pricing` 值得特別留意：它在設計上就是跨應用程式的，資料庫索引是由守護程序
配置而非由您手動指定，而且除此之外沒有其他方式能讓應用程式取得連往另一個
應用程式 Redis 的連線。

Omnitron 會讀取這些設定，佈建缺少的基礎架構，並在啟動時將解析後的環境變數
（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入應用程式。應用程式永遠不會
寫死基礎架構位址。

→ 完整參考：[基礎架構](./infrastructure.md)。

### 生命週期掛鉤 {#lifecycle-hooks}

應用程式層級與行程層級的 `hooks` 具有相同的結構：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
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

行程層級的掛鉤會覆寫應用程式層級的設定。使用 `beforeStart` 進行結構描述
（schema）合理性檢查；使用 `prepare`（在單一執行個體行程上搭配
`activation: 'after-ready'`，以取代 `afterStart`）來以已驗證的工作行程與
探測就緒狀態作為啟用閘門（當任何行程宣告 `activation` 時，預設的
`shutdown.timeout` 會變為 `15_000` 毫秒 / `PREPARED_SHUTDOWN_MS`）；使用
`afterStart` 進行快取預熱；使用 `onHealthCheck` 將自訂檢查結果提供給
健康探測器。請回傳具名 `checks` 與可採取行動的 `message` 值：諸如
`details` 等任意欄位並非行程健康檢查合約的一部分。守護程序會為 CLI 與
Console 保留檢查名稱與訊息。請參閱[網域就緒狀態](./diagnostics.md#domain-readiness)。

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

自訂路由會與透過 Netron 公開的服務並存於相同的 HTTP 傳輸層上。

## 守護程序設定 — `IDaemonConfig`（非專案設定） {#daemon-config--idaemonconfig-not-project-config}

守護程序自身的設定 — 路徑、連接埠、角色、叢集、機密資訊、健康監視器 —
**並不**在 `omnitron.config.ts` 中。預設值已內建於程式中（請參閱
[守護程序 / 設定預設值](./daemon.md#daemon-configuration)）。受支援的
執行個體原則請持久化儲存於 `~/.omnitron/config.json`（或所選的
`OMNITRON_HOME`）。CLI 旗標與環境變數只會覆寫它們明確公開的設定項目。
這些屬於啟動時設定，而非即時動態變更。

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
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

另有三項執行個體層級設定儲存於 `SavedDaemonConfig`（`~/.omnitron/config.json`），
而非 `IDaemonConfig` 本身：`webapp?: boolean`（是否自動啟動 Console 伺服器）、
`releaseStore?: ReleaseStoreConfig`（相容於 S3 的成品儲存區
`{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`），
以及 `storageRoots?: StorageRootPolicy`（由 `omnitron storage roots` 儲存的
執行個體本機檔案系統識別資訊，最初可透過 `OMNITRON_STORAGE_VM_ROOT`、
`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 設定初始值，
永遠不會合併至 RPC 可見的守護程序設定中，且當受管理的 master 以虛擬模式設定時，
也會啟用 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)）。

### 資料庫備份原則 {#database-backup-policy}

將此欄位合併至守護程序現有的 `config.json` 中，並保留其餘設定與私密檔案權限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

此值為毫秒為單位的正整數，上限為 `86400000`（24 小時）。省略時會選用
30 分鐘。同一個時間預算涵蓋每次本機或 Docker PostgreSQL 傾印與還原作業，
包括串流、壓縮以及持久性檔案發佈。無效的值會在備份 RPC 與排程可用之前
拒絕啟動。S3 物件傳輸與 Tor 封存檔不使用此設定。

透過計畫性重啟或經審閱的[後端替換](./backend-handoff.md)來載入變更後的原則。
可使用 `omnitron backup schedules --json` 讀取生效的 `databaseTimeoutMs` 以及
上一次排程執行結果。此期限包含寫入持續增長之封存檔所花費的時間。逾時發生時，
診斷資訊會回報當下階段以及已處理的封存檔位元組數。對於 gzip 傾印而言，此計數
為壓縮後的位元組數。PostgreSQL 會另外回報未壓縮的傳輸進度。增加時間預算時，
請確認儲存空間足以容納整個封存檔。在還原逾時之前已經套用的 SQL 可能會留在
資料庫中。請參閱[備份與還原](./cli.md#backups)。

#### 從排程傾印中排除本機資料庫 {#scheduled-database-exclusions}

0.4.13 版原始碼在守護程序的 `config.json` 中新增了
`backups.scheduledDatabaseExclusions`。請將其設為精確的
`project/stack/database` 目標清單。指定 `project/stack` 的項目會涵蓋該主機上
該堆疊中的所有 PostgreSQL 資料庫。例如，開發人員可以排除可重建的快取與暫存環境，
同時讓現有的每小時排程繼續保護其他資料庫。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略或設為空清單時，會包含所有符合條件的資料庫。守護程序會在啟動時將此原則
套用至排程的 `all`、`full` 與單一資料庫執行輪次。控制平面、守護程序狀態以及
其他資源的備份則維持原有範圍。在完成經審閱的重啟或後端替換後，
`omnitron backup schedules --json` 會顯示已載入的排除項目、其涵蓋的可連線資料庫，
以及每次執行輪次所記錄的排除狀況。手動備份與還原仍會使用記錄的資料庫來源。
排程輪替（rotation）會保留屬於已排除資料庫的封存檔；當舊封存檔的記錄來源可能
符合排除條件時，也會一併保留。其他資料庫則維持正常的輪替機制。

## 執行時期 DTO（由 RPC 回傳） {#runtime-dtos-returned-by-rpc}

這些資料結構會出現在 `omnitron status` 的 JSON 輸出與 webapp 資料中。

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

定義於 `src/config/types.ts` — 確切的欄位結構請參閱該檔案
（`AggregatedHealthDto.apps[name]` 亦包含選用的 `observedAt`）。CLI 與
webapp 會透過具型別的 `DaemonClient` 直接使用這些結構。

## 驗證 {#validation}

`defineSystem()` 會在模組載入時使用 `validateProcessTopology`（亦自 `@omnitron-dev/omnitron` 與 `@omnitron-dev/omnitron/config` 匯出）進行同步驗證：

| 檢查項目                                         | 擲出錯誤                                          |
| --------------------------------------------- | ----------------------------------------------- |
| `name` 遺失或非字串                  | `DefineSystemError`                             |
| `processes` 為空                             | `DefineSystemError('At least one process must be defined')` |
| 非純物件或不可列舉的行程描述子 | `DefineSystemError` (`validateProcessTopology`) |
| 缺少 `name` 的行程                        | `DefineSystemError('Every process must have a name')` |
| 缺少 `module` 的行程                      | `DefineSystemError('Process X must have a module path')` |
| 重複的行程名稱                        | `DefineSystemError('Duplicate process name X')` |
| HTTP 連接埠非 1–65535 之間的整數                 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 連接埠非 1–65535 之間的整數            | `DefineSystemError('Process X has invalid WebSocket port N')` |
| 在 `instances > 1` 時使用固定 HTTP/WS 連接埠，或繫結位址重疊（`0.0.0.0`、`[::]`、標準化 IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 無效的自動擴展邊界（必須滿足 `2 <= instances <= maxInstances`） | `DefineSystemError` (`validateProcessTopology`) |
| 在 `instances > 1` 時使用 `activation: 'after-ready'`、缺少 `hooks.prepare`，或與 `afterStart` 併用 | `DefineSystemError` (`validateProcessTopology`) |
| 在沒有 HTTP/WS 連接埠的行程上設定 `rateLimit`，或原則無法序列化 | `DefineSystemError` (`validateRateLimits`) |

無效的設定會在 `import('bootstrap.js')` 時失敗 — daemon 會呈現該錯誤並將應用程式標記為 `errored`。

## 載入器行為 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 會**直接在 `cwd` 內**檢查 `omnitron.config.ts`、`omnitron.config.js` 與 `omnitron.config.mjs` — 它不會向上走訪父目錄。執行 `omnitron up` 時，解析順序會檢查：

1. 明確指定的 `--config <path>`。
2. 專案登錄檔中明確指定的 `--project <name>`。
3. 符合 `cwd` 的已註冊專案（直接位於 `cwd` 中的 `omnitron.config.ts`）。
4. 第一個已註冊專案，接著是 `loadEcosystemConfig(cwd)`。

儲存在專案目錄中 `omnitron.stacks.json` 內的使用者自訂堆疊（stacks），會合併在 `omnitron.config.ts` 的宣告之下（名稱衝突時以 `config.stacks` 優先）。`@omnitron-dev/omnitron/config` 亦匯出 `createOmnitronConfigSchema(z)`（用於驗證 `config/default.json` 中 `omnitron` 區塊的 Zod 驗證器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 與 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 會自動標記為宣告該應用程式之設定檔所在目錄 — 應用程式項目中的相對路徑會相對於專案根目錄解析，而非 daemon 的工作目錄。極少需要手動覆寫。

## 建議目錄配置 {#recommended-layout}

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
  - `nginx/` — 閘道設定（由 ecosystem.gateway 參照）
- `package.json`
:::

## 反模式 {#anti-patterns}

- **將機密資訊（secrets）放入 `omnitron.config.ts`。** 該檔案會被提交至版本控制。請改用 `omnitron secret set`，並在應用程式內透過 `process.env` 讀取。
- **在同一個應用程式上混用 `bootstrap` 與 `script`。** 請擇一使用：新程式碼使用 `bootstrap`，僅針對舊版傳統應用程式使用 `script`。
- **在各堆疊間寫死連接埠號碼。** 請使用 `portOffsets`，讓開發（dev）與預備（staging）環境能在同一主機上共存。
- **設定 `instances > 1` 卻沒有 `topology.expose`。** 若沒有 `expose`，worker 集區對同層應用程式而言將不可見。請補上該設定，或取消使用集區。
- **到處都設定 `critical: true`。** 這會導致任何當機都使整個 daemon 停機。請將 `critical` 保留給唯一缺席時確實會使整個部署失效的應用程式。
- **手動編輯 `config/default.json` 來新增基礎設施**，而非使用 `OmnitronAppConfig`。該結構描述（schema）會經過驗證 — 宣告式設定才是正確的做法。

## 互動式 SSH 原則 {#interactive-ssh-policy}

以程式方式建構或啟動 daemon（`DaemonStartOptions`）時，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 與 `disconnectTimeoutMs`。它不會從 `omnitron.config.ts` 讀取。請參閱 [SSH 原則表與預設值](./terminal.md#session-lifetime-and-limits)。

## 檔案工作區匯出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用於設定每個節點的管理員檔案存取權限；這並非專案生態系統設定。省略時會在 daemon 的作業系統權限範圍內公開 `/` 檔案系統。將 `enabled: false` 或 `roots: []` 設為停用匯出。明確指定的 `roots` 陣列會以 `{ id, label, path, readOnly? }` 項目取代預設值。設定範例與邊界請參閱[檔案工作區](./files.md#configure-access-per-node)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 這些設定所驅動的機制
- [Daemon](./daemon.md) — 本身的設定與生命週期
- [協調器（Orchestrator）](./orchestrator.md) — `defineSystem` 在啟動時的運作結果
- [基礎設施](./infrastructure.md) — `OmnitronAppConfig` 深入解析
- [CLI](./cli.md) — 讀取此設定的命令
