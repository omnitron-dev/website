---
sidebar_position: 7
id: "zh-tw/omnitron/configuration"
slug: "/zh-tw/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem() 與 defineSystem() 的所有欄位說明。"
locale: "zh-tw"
canonicalId: "omnitron/configuration"
canonicalSha256: "b3bc8daee1cce9d6"
---

# 設定 {#configuration}

一個儲存庫就是一個[包含多個堆疊的專案](./projects.md)。根目錄設定用於定義共用應用程式；其他設定檔可以在不建立額外專案的情況下提供具名堆疊。

Omnitron 由兩個檔案驅動：

| 檔案 | 用途 | 匯入項目 |
| ---- | ---- | -------- |
| `omnitron.config.ts`（儲存庫根目錄） | **Ecosystem（生態系）** — 存在哪些應用程式、堆疊與基礎設施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（各應用程式） | **System（系統）** — 應用程式執行哪些程序 | `defineSystem({ ... })` |

Ecosystem 會將資料或工廠函式作為 `default` 匯出；bootstrap 則匯出其系統定義。Ecosystem 載入器會依序檢查所選專案目錄中的 `omnitron.config.ts`、`.js` 與 `.mjs`。也可以透過 `loadEcosystemConfigFile` 指定明確的檔案。背景服務（daemon）會在啟動時讀取每個應用程式的 bootstrap。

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

當省略監督（supervisor）、監控（monitoring）與日誌記錄（logging）設定區段時，將使用其預設值。

### 工廠函式與重新讀取設定 {#factories-and-fresh-configuration-reads}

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

`runtime` 為預設階段。一般發行版本建置器（release builder）會傳入 `release`，因此不需要讀取範例中的權杖（token）。不過，範例中所選取的應用程式仍必須宣告 bootstrap、script 或確切的發行版本參照。建置輸入與匯入的註冊項目會參與[來源准入（source admission）](./releases.md)。

每次讀取都會在一個新的短生命週期程序中評估實際檔案及其完整的原生匯入圖。變更間接匯入（transitive import）會在下一次重新載入時生效；系統不會保留先前選取時所殘留的 ESM 或 CommonJS 快取。TypeScript、`import.meta.url`、`createRequire`、呼叫端工作目錄以及目前的環境變數皆會保留其正常語意。相對的應用程式路徑隨後會錨定至設定檔所在目錄；明確指定的絕對 `cwd` 則會予以保留。

工廠函式會傳回純宣告式物件、陣列與有限的基本型別值。選用的 `undefined` 值會被保留。結果中的函式、存取子（accessor）、類別執行個體、循環參照、symbol 與 bigint 值都會被拒絕，而非被靜默移除或強制轉型。請將可執行的生命週期掛勾（lifecycle hook）放在 `defineSystem` 中，而非 ecosystem 的傳回結果內。工廠函式不得啟動服務或依賴修改控制器的 `process.env`：其程序會在讀取完成後結束。設定檔仍屬於具有檔案系統與網路存取權限的受信任可執行程式碼；此隔離機制控制的是新鮮度與生命週期，而非權限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 預設為 60 秒，並接受大於零且最高十分鐘的值。定義檔與 ecosystem 讀取使用相同的子程序生命週期：呼叫端會等待結果與程序結束，逾時期限會終止讀取器，而父程序斷線會中止等待中的非同步讀取。輸出為私有且限制為 1 MiB；傳回的資料限制為 16 MiB。失敗時會保留有界且已遮罩憑證的理由與原因。匯入期間的輸出不會污染 CLI 的 JSON 輸出。

### 頂層欄位 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 欄位 | 型別 | 必填 | 預設值 |
| ---- | ---- | :--: | ------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | port `8080`、image `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 ms / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 s / 5 s |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 MB / 10 / true / 14 days |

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
| `name` | 唯一的應用程式 ID — 供所有 CLI 指令使用 |
| `bootstrap` | 原始碼或編譯後的 bootstrap 路徑，相對於 `cwd` 或為絕對路徑 |
| `script` | 傳統 `main.ts` 的路徑（舊版單一程序應用程式） |
| `enabled` | 設為 `false` 時會在 `startAll` 期間略過 |
| `critical` | 當當機次數超過 `maxRestarts` 時會導致 **daemon** 停止 |
| `dependsOn` | 等待這些應用程式回報健康狀態後再啟動此應用程式 |
| `env` | 覆寫在程序環境變數之上的應用程式層級環境變數 |
| `cwd` | 相對路徑的基準目錄；會自動標記為設定檔所在目錄 |
| `restartPolicy` | 針對個別應用程式覆寫 ecosystem 的 `supervision`（包含 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom` | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用於匯入已驗證的產出端發行成品 |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 以發行版本為基礎之應用程式的編譯後進入點、僅限請求驗證進入點與已安裝邊界根目錄 |
| `startupTimeout` | 判定為失敗前等待就緒交握（ready handshake）的最大毫秒數（預設值：bootstrap 子程序為 `60_000` ms，傳統 `script` 應用程式為 `30_000` ms） |
| `watch` | 開發模式檔案監看：字串代表目錄；完整設定物件；或 `false` |
| `staticCheckoutFiles` | 傳統 `watch: false` 應用程式上確切相對於 `cwd` 的已追蹤靜態瀏覽器資產（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`），適用僅簽出（checkout-only）的 `omnitron sdk reattest` |

每個 ecosystem 項目描述一個應用程式。請使用 `processes[].instances` 在個別的 `defineSystem` 程序項目上宣告副本數量；傳統的 `script` 項目會啟動一個程序。沒有應用程式層級的 `instances` 覆寫欄位。既有設定中的非單一乘數（non-unit multiplier）會在生命週期變更前遭到拒絕，而不會靜默啟動少於請求數量的程序。執行時期集區調整大小使用 `omnitron scale <app> <count> --process <pool>`，且不會重寫已宣告的拓撲。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 個唯一命名的檢查。`intervalMs`（1–300 秒，預設 5 秒）限制結果重複使用的時間；`timeoutMs`（100 ms–10 秒，預設 3 秒）限制每次 HTTP 檢查的逾時時間。HTTP 探測會宣告 `url`、選用的成功狀態碼 `expectedStatus`，以及選用的包含 1–16 個確切 JSON 純量欄位的 `expect`。每個傳統應用程式的一個心跳（heartbeat）探測會宣告相對於 `cwd` 的 `file` 與 `maxAgeMs`（1 秒–24 小時）。可在該報告中合併多個領域檢查。Bootstrap 應用程式則透過 `hooks.onHealthCheck` 回報已完成的工作。請參閱[就緒與心跳範例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

檔案系統監看程式會比對完整的路徑區段：`['test']` 會排除測試目錄；`['test/**']` 並非 glob 模式，且不會比對到任何區段。預設排除項目包含 `node_modules`、`dist`、`.git` 與測試目錄。啟動（bootstrap）原始碼變更會使用編譯器的匯入圖，包含工作區函式庫。關於兩種監看程式模式，請參閱[開發指南](./recipes.md)。

監看（watch）是共用擁有者（owner）內部的應用程式原則。即使其他應用程式使用開發模式，已安裝的發行版本仍會同時排除在監看程式與原始碼編譯之外。其 `releaseRoot` 標記了已安裝的執行邊界；啟動收據與完整性檢查仍會驗證其檔案。請勿在原始碼項目中加入 `releaseRoot` 來繞過發行準入。

`watch: false` 會抑制原始碼項目的自動重建與重新啟動；明確的重新啟動仍會編譯其目前的 TypeScript 原始碼。停用監看會等待監看程式處置完成，並取消已排入佇列的自動重新啟動。重新啟用時會協調停用期間所做的變更，無需再次編輯檔案。

如果在重新啟動正在停止應用程式時明確重新定義該應用程式，先前的重新啟動請求將會被取消（包含相同的重新定義）。該應用程式會維持在目前定義下的停止狀態；請檢視它並明確啟動。當應用程式的定義未變更時，僅停用全域監看會讓已準入的重新啟動繼續完成。

停止與恢復已安裝的堆疊會保留其已驗證的發行版本，獨立於此監看原則之外。這些保證需要已更新的執行擁有者；僅更新控制器無法變更已載入至較舊擁有者中的監看程式。

### `IStackConfig` {#istackconfig}

堆疊（stack）在專案內界定了一個環境的範圍。開機與自動復原會獨立準入已啟用的堆疊：本機 Docker 是否可用不會限制遠端連接或使用外部基礎設施的堆疊。佈建失敗會保留在受影響的堆疊上，並以其自身的指數退避（從一分鐘到十五分鐘）重試。執行中與降級的堆疊仍維持在應用程式監管之下；復原不會將其整體重新啟動。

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

| 欄位             | 效果                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — 單一主機；`remote` — 單一遠端主機；`cluster` — 多節點                       |
| `infrastructureOwnership` | `stack`（預設）擁有佈建／遷移權；`controller` 為產生的非擁有者節點配置；`external` 使用明確設定的現有服務 |
| `managedOrigin`   | `controller` 配置所需的來源專案／堆疊繫結；絕不會從專案基底名稱推斷                     |
| `watch`           | 受管原始碼應用程式預設為 `true`；需要時可明確停用                                     |
| `nodes`           | 用於 `remote`/`cluster`：`IStackNode` 參與者清單                                     |
| `infrastructure`  | 依堆疊覆寫生態系統 `infrastructure`                                                  |
| `settings`        | 容器前綴、連接埠偏移、環境變數、日誌層級                                              |
| `apps`            | `'all'` 或明確清單 — 此堆疊中執行的生態系統應用程式                                   |
| `portRange`       | 在此視窗內自動為堆疊服務配置連接埠                                                    |
| `serviceOverrides`| 依服務覆寫已宣告的基礎設施（例如指向外部主機等）                                      |
| `capacity`        | 選擇性啟用的 `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、選用的 `monthlyCostPerHost`），供 `omnitron topology capacity` 與滾動部署暫停準入使用 |
| `release`         | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff`| 接收端本機已驗證的發行版本安裝指標（絕不會透過交接 RPC 提供）                         |

非擁有者模式僅適用於本機應用程式配置。它們會保留明確的應用程式連線設定、拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略可能屬於其他堆疊的生態系統基礎設施預設值。需求探索不會授權節點建立替代服務或執行其遷移。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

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

每個遠端節點都執行自己的 omnitron 監控程式（通常作為 **slave**）。主監控程式透過 `OmnitronSync` 服務協調狀態複寫。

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

連接埠偏移讓您能在同一台主機上並排執行 `dev` 與 `staging` 堆疊：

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
| `one_for_one`   | 僅重新啟動當機的應用程式；其他應用程式繼續執行                       |
| `one_for_all`   | 當其中一個應用程式當機時，重新啟動所有應用程式（不可分割的堆疊重新啟動） |
| `rest_for_one`  | 重新啟動當機的應用程式 + 在其之後啟動的每個應用程式（連鎖修復）      |

預設值：`one_for_one` / `5` 次重新啟動 / `60 000` 毫秒視窗 /
指數退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| 欄位                      | 效果                                            |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | 探測執行的頻率（預設 15 秒）                    |
| `healthCheck.timeout`     | 每次探測的逾時限制（預設 5 秒）                 |
| `metrics.interval`        | 取樣頻率（預設 5 秒）                           |
| `metrics.historyMaxAge`   | 永續歷史紀錄保留期間（預設為 `7d`）；Titan 會驗證該持續時間。在具有虛擬 `storageRoots` 的受管主節點上，`ControllerMetricsStorage` 會保護主機保留空間並調整封存頻率（[可觀測性](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention`       | 舊版數值設定；不會控制永續儲存體                |
| `alertSink`               | 選用的 Netron 傳遞目標 `{ app, service, method, host? }`，用於監控程式警示 |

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

`maxSize` 與 `maxFiles` 限制磁碟上輪替的**檔案**大小與數量。
`databaseRetentionDays` 則限制**資料表**——這是一種具有不同失敗模式的不同儲存體，在該設定出現之前，資料表完全沒有上限：開發主機的 `logs` 曾達到 13 GB。兩週的時間長度足以調查週末發生的事件，同時也短到足以讓該資料表不再是磁碟上佔用空間最大的項目。

保留機制會刪除資料列，但不會縮減檔案大小。Postgres 會將釋放的頁面保留在資料表內部並重複使用，因此曾經很大的資料表在磁碟上仍會維持較大的佔用空間——`doctor` 會將此情況另外回報為 `db.bloated`，並提示您使用 `VACUUM FULL` 或 `pg_repack` 回收空間。若 `logs` 資料表遠大於其有效資料列數，表示保留機制正在運作，只是空間尚未歸還給作業系統。

當監控程式收到的設定中缺少該鍵時，會將保留機制**關閉**——在收集器內部選用錯誤的預設值可能會刪除沒人要求刪除的歷史紀錄。透過正常方式載入的設定會帶入上述預設值；手動組裝的設定則不會。

依應用程式的覆寫設定位於 `IAppDefinition.observability.logging`
（請參閱下方的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定完成後，Omnitron 會為每個堆疊佈建一個 OpenResty/Lua 閘道容器——提供反向代理、維護模式（由 Redis 驅動）、速率限制，以及未來的 PoW 驗證碼。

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

| 欄位             | 型別                                                                                                                                | 必填     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — 必須包含 ≥ 1 個項目                                                                                             |    ✓     |
| `requires`       | `IAppRequirements` *（已棄用；請改用 `config/default.json` 中的 `omnitronConfig.infrastructure`）*                                  |          |
| `auth`           | 應用程式層級的認證管理員／JWT 設定                                                                                                  |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |          |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — 宣告式基礎設施（database、redis、s3、自訂服務）                                                               |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每個項目都會成為一個獨立的 fork 程序（或在 `instances > 1` 時成為包含 N 個 fork 程序的集區）。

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

- `expose: true` — Omnitron 會自動探索此程序中的 `@Service` 中繼資料，並在應用程式的私有 Netron context 中註冊代理程式（proxy）。集區使用負載平衡分派；單例（singleton）則跟隨其目前的子程序。
- `access: [...]` — 此程序所需的 Netron 服務名稱清單。Bootstrap 會將代理程式注入到 `createToken('topology:{ServiceName}')` 底下的 DI 中。

服務名稱會在單一應用程式啟動範圍內解析。另一個專案或堆疊（stack）中的相同名稱彼此獨立；單一應用程式內的重複提供者會導致啟動失敗。請參閱[應用程式服務隔離](./topology.md#application-service-isolation)。

`access` 宣告要注入的同層代理程式（sibling proxy）。同一應用程式中的程序共用其私有服務命名空間。它不會在這些同層程序之間建立作業系統隔離或逐一方法的授權。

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

設定 `transports.http.port` 或 `.websocket.port`，即可透過該特定程序在這些通訊協定上公開 Netron。

#### 擴展（集區模式，`instances > 1`） {#scaling-pool-mode-instances--1}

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

`auto` 策略使用 `titan-pm` 自動擴展器 — 協調器會依據目標值新增／移除 worker。`fixed` 則不論負載為何，都會維持所宣告的 `instances` 數量。

#### 逐程序認證 {#per-process-auth}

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

`auth: false` 會明確停用認證；若省略，則繼承應用程式的認證設定。

### `OmnitronAppConfig` — 宣告式基礎設施（每個應用程式的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

位於 `config/default.json` 的 `omnitron` 鍵底下（而非 `bootstrap.ts` 中）：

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

| 欄位              | 型別                                                          |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不會讀取 `dedicated`；每個應用程式都會在堆疊共用的 PostgreSQL 容器中取得各自的資料庫） |
| `redis`           | `boolean \| { prefix?, dedicated? }`（不會讀取 `dedicated`；每個應用程式都會共用堆疊的 Redis 容器並獲配獨立的 DB 索引） |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — 自訂容器              |

`services` 用於啟用常駐程式（daemon）為您接線的共用能力，而非由其佈建的基礎設施：

| 旗標 | 接線內容 |
| ---- | ------------- |
| `discovery` | 向服務探索（service discovery）註冊應用程式 |
| `notifications` | 將應用程式連線至通知 Redis 資料庫 |
| `pricing` | 注入 `pricingRedis` — 包含主機、連接埠、密碼以及 **pricing 應用程式專屬的 Redis 資料庫索引** — 讓此應用程式能直接從來源讀取價格資料，而不必透過 RPC 請求 |

其中特別值得留意的是 `pricing`：它在設計上是跨應用程式的，資料庫索引由常駐程式配置而非由您手動填寫，且沒有其他機制能讓應用程式取得連往另一個應用程式 Redis 的連線。

Omnitron 會讀取這些設定、佈建缺少的基礎設施，並在啟動時將解析後的環境變數（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入應用程式中。應用程式絕不應硬編碼基礎設施位址。

→ 完整參考文件：[基礎設施](./infrastructure.md)。

### 生命週期掛鉤（Lifecycle hooks） {#lifecycle-hooks}

應用程式層級與程序層級的 `hooks` 具有相同的結構：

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

程序層級的掛鉤會覆寫應用程式層級的掛鉤。請使用 `beforeStart` 進行結構描述健全性檢查；在單一實例程序上使用 `prepare`（搭配 `activation: 'after-ready'`，取代 `afterStart`），以在確認 worker 與探針就緒後才允許啟用（當任何程序宣告 `activation` 時，預設的 `shutdown.timeout` 會變為 `15_000` ms / `PREPARED_SHUTDOWN_MS`）；使用 `afterStart` 進行快取預熱；使用 `onHealthCheck` 向健康檢查探針公開自訂檢查。請回傳具名的 `checks` 與具體可行的 `message` 值：諸如 `details` 等任意欄位並不屬於程序健康檢查合約的一部分。常駐程式會同時為 CLI 與 Console 保留檢查名稱與訊息。請參閱[網域就緒狀態](./diagnostics.md#domain-readiness)。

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

## 常駐程式設定 — `IDaemonConfig`（非專案設定） {#daemon-config--idaemonconfig-not-project-config}

常駐程式自身的設定 — 路徑、連接埠、角色、叢集、密鑰、健康監視器 — **並不**在 `omnitron.config.ts` 中。預設值已內建於程式內（請參閱[常駐程式／設定預設值](./daemon.md#daemon-configuration)）。受支援的實例原則會持久化儲存於 `~/.omnitron/config.json`（或所選定的 `OMNITRON_HOME`）中。CLI 旗標與環境變數僅會覆寫其明確公開的設定。這些皆為啟動時期設定，而非即時動態變更。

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

另有三項實例層級設定儲存於 `SavedDaemonConfig`（`~/.omnitron/config.json`）而非 `IDaemonConfig` 本身：`webapp?: boolean`（是否自動啟動 Console 伺服器）、`releaseStore?: ReleaseStoreConfig`（相容於 S3 的成品儲存庫 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`），以及 `storageRoots?: StorageRootPolicy`（由 `omnitron storage roots` 儲存的實例本機檔案系統識別資訊，初始可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入種子設定，絕不會合併到 RPC 可見的常駐程式設定中，且在設定為虛擬模式時，亦會在受管主節點上啟用 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)）。

### 資料庫備份原則 {#database-backup-policy}

將此欄位合併至常駐程式現有的 `config.json`，同時保留其餘設定與私密檔案權限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

該值為以毫秒為單位的正整數，最大值為 `86400000`（24 小時）。若省略則採用 30 分鐘。相同的時間預算涵蓋每一次本機或 Docker PostgreSQL 傾印與還原，包括串流、壓縮以及持久性檔案發佈。若設定值無效，系統會在備份 RPC 與排程啟用前拒絕啟動。S3 物件傳輸與 Tor 封存檔不使用此設定。

請透過計畫性重啟或經審核的[後端替換](./backend-handoff.md)來載入已變更的原則。可使用 `omnitron backup schedules --json` 讀取生效中的 `databaseTimeoutMs` 與最近一次排程執行的結果。期限包含寫入持續增長之封存檔所花費的時間。逾時發生時，診斷資訊會回報當時所處階段以及已處理的封存檔位元組數。對於 gzip 傾印，此數值為壓縮後的位元組數；PostgreSQL 則會另外回報未壓縮的傳輸進度。提高時間預算時，請確認儲存空間足以容納完整的封存檔。還原逾時前已套用的 SQL 可能會殘留在資料庫中。請參閱[備份與還原](./cli.md#backups)。

#### 從排程傾印中排除本機資料庫 {#scheduled-database-exclusions}

0.4.13 程式碼在常駐程式的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。請將其設為精確的 `project/stack/database` 目標清單。指定 `project/stack` 的項目會涵蓋此主機上該堆疊中的所有 PostgreSQL 資料庫。例如，開發人員可以排除可重建的快取與暫存（scratch）環境，同時讓現有的每小時排程繼續保護其餘資料庫。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

若省略此欄位或設為空清單，則會納入所有符合條件的資料庫。常駐程式會在啟動時將此原則套用至排程的 `all`、`full` 與單一資料庫備份流程。控制平面（control-plane）、常駐程式狀態與其他資源的備份仍維持原本的範圍。在經審核的重啟或後端替換之後，`omnitron backup schedules --json` 會顯示已載入的排除項目、其涵蓋的可連線資料庫，以及每次執行所記錄的排除項目。手動備份與還原仍會使用已記錄的資料庫來源（origin）。排程輪替（rotation）會保留屬於被排除資料庫的封存檔；當舊封存檔所記錄的來源可能符合排除條件時，同樣會予以保留。其餘資料庫則維持正常的輪替機制。

## 執行時期 DTO（由 RPC 回傳） {#runtime-dtos-returned-by-rpc}

這些資料結構會出現在 `omnitron status` 的 JSON 輸出與網頁應用程式資料中。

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
  workspace?: string;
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

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

定義於 `src/config/types.ts` — 確切的欄位結構請參閱該檔案（`AggregatedHealthDto.apps[name]` 亦包含選用的 `observedAt`）。CLI 與網頁應用程式會透過強型別的 `DaemonClient` 直接使用這些型別。

## 驗證 {#validation}

`defineSystem()` 會在模組載入時使用 `validateProcessTopology`（同時從 `@omnitron-dev/omnitron` 與 `@omnitron-dev/omnitron/config` 匯出）同步進行驗證：

| 檢查項目 | 拋出例外 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` 缺失或非字串 | `DefineSystemError` |
| `processes` 為空 | `DefineSystemError('At least one process must be defined')` |
| 非純物件或不可列舉的行程描述子 | `DefineSystemError` (`validateProcessTopology`) |
| 行程缺少 `name` | `DefineSystemError('Every process must have a name')` |
| 行程缺少 `module` | `DefineSystemError('Process X must have a module path')` |
| 重複的行程名稱 | `DefineSystemError('Duplicate process name X')` |
| HTTP 連接埠非 1–65535 之間的整數 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 連接埠非 1–65535 之間的整數 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| 在 `instances > 1` 時使用固定 HTTP/WS 連接埠，或繫結位址重疊（`0.0.0.0`、`[::]`、正規化後的 IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 無效的自動擴展邊界（必須滿足 `2 <= instances <= maxInstances`） | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` 搭配 `instances > 1`、缺少 `hooks.prepare`，或與 `afterStart` 同時使用 | `DefineSystemError` (`validateProcessTopology`) |
| 在沒有 HTTP/WS 連接埠的行程上設定 `rateLimit`，或原則不可序列化 | `DefineSystemError` (`validateRateLimits`) |

無效的設定會在 `import('bootstrap.js')` 時失敗——常駐程式會將錯誤呈現出來，並將應用程式標記為 `errored`。

## 載入器行為 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 會**直接在 `cwd` 內**檢查 `omnitron.config.ts`、`omnitron.config.js` 與 `omnitron.config.mjs`——它不會向上走訪父目錄。執行 `omnitron up` 時，解析順序如下：

1. 明確指定的 `--config <path>`。
2. 專案登錄檔中明確指定的 `--project <name>`。
3. 符合 `cwd` 的已登錄專案（`omnitron.config.ts` 直接位於 `cwd` 內）。
4. 第一個已登錄的專案，接著是 `loadEcosystemConfig(cwd)`。

儲存在專案目錄下 `omnitron.stacks.json` 中的使用者自訂堆疊，會合併在 `omnitron.config.ts` 的宣告之下（名稱衝突時以 `config.stacks` 優先）。`@omnitron-dev/omnitron/config` 亦匯出 `createOmnitronConfigSchema(z)`（用於 `config/default.json` 中 `omnitron` 區塊的 Zod 驗證器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 與 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 會自動標記為宣告該應用程式的設定檔所在目錄——應用程式項目內的相對路徑會相對於專案根目錄解析，而非相對於常駐程式的工作目錄。通常極少需要手動覆寫。

## 建議的目錄結構 {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — 編譯產出物
  - `ingest/`
- `infra/`
  - `nginx/` — 閘道設定（由 ecosystem.gateway 參照）
- `package.json`
:::

## 反模式 {#anti-patterns}

- **將機密資訊放入 `omnitron.config.ts`。** 此檔案會被提交至版本控制。請改用 `omnitron secret set`，並在應用程式內透過 `process.env` 讀取。
- **在同一個應用程式上混用 `bootstrap` 與 `script`。** 請擇一使用：新程式碼使用 `bootstrap`，僅舊版傳統應用程式才使用 `script`。
- **跨堆疊硬編碼連接埠號碼。** 請使用 `portOffsets`，讓 dev / staging 環境能共存於同一台主機上。
- **設定 `instances > 1` 卻未設定 `topology.expose`。** 若沒有 `expose`，集區工作程序對同級程序而言將是不可見的。請加上該設定，或移除集區設定。
- **到處都設定 `critical: true`。** 如此一來任何崩潰都會導致整個常駐程式停止。請僅將 `critical` 保留給缺少後就會真正讓部署失效的那個應用程式。
- **手動編輯 `config/default.json` 來新增基礎設施**，而非使用 `OmnitronAppConfig`。該結構描述會經過驗證——宣告式設定才是正確的做法。

## 互動式 SSH 策略 {#interactive-ssh-policy}

以程式化方式建構或啟動常駐程式（`DaemonStartOptions`）時，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 與 `disconnectTimeoutMs`。這些設定不會從 `omnitron.config.ts` 讀取。請參閱 [SSH 策略表與預設值](./terminal.md#session-lifetime-and-limits)。


## 檔案工作區匯出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用於設定每個節點的管理員檔案存取權限；它並非專案生態系統設定。省略時會在常駐程式作業系統權限範圍內公開 `/` 檔案系統。將 `enabled: false` 或 `roots: []` 設為停用匯出。明確的 `roots` 陣列會以 `{ id, label, path, readOnly? }` 項目取代預設值。設定範例與邊界請參閱[檔案工作區](./files.md#configure-access-per-node)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 這些設定所驅動的運作機制
- [常駐程式](./daemon.md) — 自身設定與生命週期
- [編排器](./orchestrator.md) — `defineSystem` 在啟動時的轉換結果
- [基礎設施](./infrastructure.md) — `OmnitronAppConfig` 深入解析
- [CLI](./cli.md) — 讀取此設定的命令
