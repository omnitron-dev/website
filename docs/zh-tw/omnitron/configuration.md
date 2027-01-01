---
sidebar_position: 7
id: "zh-tw/omnitron/configuration"
slug: "/zh-tw/docs/omnitron/configuration"
title: "組態設定"
description: "omnitron.config.ts、defineEcosystem() 與 defineSystem() 的所有欄位說明。"
locale: "zh-tw"
canonicalId: "omnitron/configuration"
canonicalSha256: "9583dafb299a4363"
---

# 組態設定 {#configuration}

一個儲存庫即為一個[包含多個堆疊的專案](./projects.md)。請使用根組態來定義共用的應用程式設定；額外的組態檔案可以貢獻具名堆疊，而無需建立額外的專案。

Omnitron 由兩個檔案驅動：

| 檔案 | 用途 | 匯入 |
| ---- | ---- | ---- |
| `omnitron.config.ts`（儲存庫根目錄） | **Ecosystem（生態系統）** — 存在的應用程式、堆疊、基礎設施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（每個應用程式） | **System（系統）** — 應用程式執行的處理程序 | `defineSystem({ ... })` |

生態系統會以 `default` 匯出資料或工廠函式；啟動引導程式（bootstrap）則會匯出其系統定義。生態系統載入器會在所選的專案目錄中依序檢查 `omnitron.config.ts`、`.js` 與 `.mjs`。也可透過 `loadEcosystemConfigFile` 指定明確的檔案。守護程序（daemon）會在啟動時讀取每個應用程式的啟動引導程式。

已對照 `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）驗證。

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

若省略監管（supervisor）、監控（monitoring）與日誌記錄（logging）的組態區段，系統將使用其預設值。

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

`runtime` 為預設階段。一般發佈建置器會提供 `release`；它不需要讀取範例中的權杖（token）。範例中所選的應用程式仍須宣告啟動引導程式（bootstrap）、指令碼（script）或精確的發佈版本參照。建置輸入與匯入的註冊項目會參與[來源准入檢查（source admission）](./releases.md)。

每次讀取都會在一個新的短生命週期處理程序中，求值實際檔案及其完整的原生匯入圖（import graph）。變更間接匯入（transitive import）會在下次重新載入時生效；系統不會保留先前選擇所殘留的 ESM 或 CommonJS 快取。TypeScript、`import.meta.url`、`createRequire`、呼叫端的工作目錄以及目前環境均保有其原本的語意。相對的應用程式路徑隨後會錨定至組態目錄；明確指定的絕對 `cwd` 路徑則會保留。

工廠函式會傳回純宣告式物件、陣列與有限的基本型別值。選用的 `undefined` 值會被保留。結果中的函式、存取子（accessor）、類別執行個體、循環參照、Symbol 與 BigInt 值都會遭到拒絕，而不會被靜默移除或強制轉型。請將可執行的生命週期掛鉤（lifecycle hook）放在 `defineSystem` 中，而非放在生態系統的傳回結果中。工廠函式不得啟動服務或依賴修改控制器的 `process.env`：其處理程序在讀取完成後就會結束。組態仍屬於具有檔案系統與網路存取權限的受信任可執行程式碼；此隔離機制控制的是資料新鮮度與生命週期，而非權限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 預設為 60 秒，並接受最高十分鐘的正數值。定義讀取與生態系統讀取使用相同的子處理程序生命週期：呼叫端會等待結果與處理程序結束，超過期限時會終止讀取程序，而父處理程序中斷連線則會結束待處理的非同步讀取。輸出為私有且上限為 1 MiB；傳回資料的上限為 16 MiB。失敗時會保留有長度限制且已遮罩憑證的失敗原因與根本原因。匯入時的輸出不會污染 CLI 的 JSON 輸出。

### 頂層欄位 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 欄位 | 型別 | 必填 | 預設值 |
| ---- | ---- | :--: | ------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | 連接埠 `8080`，映像檔 `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 ms / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 s / 5 s |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 MB / 10 / true / 14 天 |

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
| `name` | 唯一的應用程式 ID — 供每個 CLI 指令使用 |
| `bootstrap` | 相對於 `cwd` 或絕對路徑的原始碼或編譯後啟動引導程式路徑 |
| `script` | 傳統 `main.ts` 的路徑（舊版單一處理程序應用程式） |
| `enabled` | 設為 `false` 時會在 `startAll` 期間略過 |
| `critical` | 當機次數超過 `maxRestarts` 時會導致**守護程序（daemon）**停止運作 |
| `dependsOn` | 等待這些應用程式回報健康狀態後，再啟動此應用程式 |
| `env` | 應用程式層級的環境變數，會合併並覆寫處理程序環境變數 |
| `cwd` | 相對路徑的基準目錄；會自動標記為組態檔案所在的目錄 |
| `restartPolicy` | 個別應用程式覆寫生態系統的 `supervision`（包含 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom` | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用於匯入已驗證的產生端發佈構件（release artifact） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 發佈支援型應用程式的編譯後進入點、僅限請求驗證的進入點，以及已安裝的邊界根目錄 |
| `startupTimeout` | 在視為失敗前等待就緒交握（ready handshake）的最長毫秒數（預設值：bootstrap 子程序為 `60_000` ms，傳統 `script` 應用程式為 `30_000` ms） |
| `watch` | 開發模式檔案監看：字串代表目錄；完整組態物件；或設為 `false` |
| `staticCheckoutFiles` | 採用 `watch: false` 的傳統應用程式中，符合僅簽出（checkout-only）`omnitron sdk reattest` 資格、相對於 `cwd` 的精確受追蹤靜態瀏覽器資源（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`） |

一個生態系統項目描述一個應用程式。請使用 `processes[].instances` 在個別的 `defineSystem` 處理程序項目上宣告複本數量；傳統的 `script` 項目會啟動單一處理程序。系統不提供應用程式層級的 `instances` 覆寫設定。現有組態中若出現非 1 的乘數，會在生命週期變更前遭到拒絕，而不會靜默啟動比請求數量更少的處理程序。執行時期調整處理程序集區大小時，會使用 `omnitron scale <app> <count> --process <pool>`，且不會改寫已宣告的拓撲結構。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 個具唯一名稱的檢查項目。`intervalMs`（1–300 秒，預設 5 秒）限制結果的重用時間；`timeoutMs`（100 ms–10 秒，預設 3 秒）限制每次 HTTP 檢查的逾時時間。HTTP 探測器會宣告 `url`、選用的成功狀態碼 `expectedStatus`，以及選用的 `expect`（包含 1–16 個精確的 JSON 純量欄位）。每個傳統應用程式可有一個心跳探測器（heartbeat probe），用於宣告相對於 `cwd` 的 `file` 以及 `maxAgeMs`（1 秒–24 小時）。請在該報告中整合多項領域檢查。Bootstrap 應用程式則透過 `hooks.onHealthCheck` 回報已完成的工作。請參閱[就緒狀態與心跳探測範例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

檔案系統監看器會比對完整的路徑區段：`['test']` 會排除 test 目錄；`['test/**']` 並非 glob 模式，且不會比對任何區段。預設排除項目包含 `node_modules`、`dist`、`.git` 與 test 目錄。Bootstrap 原始碼變更會使用編譯器的匯入圖（import graph），包含工作區函式庫。關於兩種監看器模式，請參閱[開發指南](./recipes.md)。

監看（Watch）是共用擁有者內的應用程式原則。即使其他應用程式使用開發模式，已安裝的發行版本仍會同時被排除在監看器與原始碼編譯之外。其 `releaseRoot` 標記了已安裝的執行邊界；啟動收據與完整性檢查仍會驗證其檔案。請勿將 `releaseRoot` 加入原始碼項目中以繞過發行準入。

`watch: false` 會抑制原始碼項目的自動重建與重新啟動；明確觸發的重新啟動仍會編譯其目前的 TypeScript 原始碼。停用監看會等待監看器處置完成，並取消佇列中的自動重新啟動。重新啟用時，會自動調和停用期間所做的變更，無須再次編輯檔案。

如果在重新啟動已經正在停止應用程式的過程中明確重新定義該應用程式，先前的重新啟動請求將會被取消，即使重新定義的內容完全相同亦然。該應用程式會維持停止狀態並保留目前定義；請檢查後再明確啟動。當應用程式定義未變更時，僅停用全域監看會讓已準入的重新啟動繼續完成。

停止並恢復已安裝的堆疊會獨立於此監看原則之外保留其已驗證的發行版本。這些保證需要已更新的執行擁有者；僅更新控制器無法變更已載入至較舊擁有者中的監看器。

### `IStackConfig` {#istackconfig}

堆疊（Stack）在專案內劃定一個環境範圍。啟動與自動復原會獨立準入已啟用的堆疊：本機 Docker 的可用性不會阻擋遠端掛接或使用外部基礎架構的堆疊。佈建失敗會保留在受影響的堆疊上，並以專屬的指數退避（從 1 分鐘到 15 分鐘）重試。執行中與降級的堆疊會繼續受應用程式監督；復原流程不會將其整體重新啟動。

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

| 欄位 | 效果 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` — 單一主機；`remote` — 單一遠端主機；`cluster` — 多節點 |
| `infrastructureOwnership` | `stack`（預設）擁有佈建與遷移權限；`controller` 為產生的非擁有者節點配置；`external` 使用明確設定的現有服務 |
| `managedOrigin` | `controller` 配置所需的來源專案/堆疊繫結；絕不會從專案基本名稱推斷 |
| `watch` | 受管理的原始碼應用程式預設為 `true`；需要時可明確停用 |
| `nodes` | 用於 `remote`/`cluster`：參與的 `IStackNode` 清單 |
| `infrastructure` | 針對個別堆疊覆寫生態系統的 `infrastructure` |
| `settings` | 容器前綴、連接埠位移、環境變數、日誌層級 |
| `apps` | `'all'` 或明確清單 — 指定哪些生態系統應用程式在此堆疊中執行 |
| `portRange` | 在此範圍內為堆疊服務自動配置連接埠 |
| `serviceOverrides` | 針對個別服務覆寫已宣告的基礎架構（例如指向外部主機等） |
| `capacity` | 選用的 `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`，以及選填的 `monthlyCostPerHost`），供 `omnitron topology capacity` 與滾動部署暫停準入使用 |
| `release` | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 接收端本機的已驗證發行版本安裝指標（絕不透過交接 RPC 提供） |

非擁有者模式僅適用於本機應用程式配置。這些模式會保留明確的應用程式連線設定、拒絕堆疊層級的基礎架構宣告與 `serviceOverrides`，並忽略可能屬於其他堆疊的生態系統基礎架構預設值。需求探索不會授權節點建立替代服務或執行其遷移。請參閱[基礎架構擁有權](./infrastructure.md#infrastructure-ownership)。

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

每個遠端節點都會執行各自的 omnitron 常駐程式（通常作為 **slave**）。主（master）常駐程式會透過 `OmnitronSync` 服務協調狀態複寫。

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

連接埠位移讓您可以在同一台主機上並排執行 `dev` 與 `staging` 堆疊：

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

| 策略 | 行為 |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one` | 僅重新啟動當機的應用程式；其他應用程式繼續執行 |
| `one_for_all` | 當任一應用程式當機時重新啟動所有應用程式（原子性堆疊重啟） |
| `rest_for_one` | 重新啟動當機的應用程式以及在其之後啟動的所有應用程式（級聯修復） |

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

| 欄位 | 效果 |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval` | 探測執行的頻率（預設 15 秒） |
| `healthCheck.timeout` | 每次探測的逾時上限（預設 5 秒） |
| `metrics.interval` | 取樣週期（預設 5 秒） |
| `metrics.historyMaxAge` | 永續歷史資料保留時間（預設為 `7d`）；Titan 會驗證該時間長度 |
| `metrics.retention` | 舊版數值設定；不會控制永續儲存空間 |
| `alertSink` | 選用的 Netron 傳遞目標 `{ app, service, method, host? }`，用於常駐程式警報 |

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

`maxSize` 與 `maxFiles` 限制磁碟上輪替**檔案**的大小與數量。`databaseRetentionDays` 則限制**資料表** — 這屬於不同失敗模式的另一種儲存空間；在這個設定出現之前，該資料表完全沒有上限：開發主機曾累積高達 13 GB 的 `logs`。兩週的時間長度足以調查週末發生的事件，同時也短到讓該資料表不再佔據磁碟的最大空間。

保留原則只會刪除資料列，不會縮減檔案大小。Postgres 會將釋出的分頁保留在資料表內部並重複使用，因此曾經變大的資料表在磁碟上仍會維持龐大 — `doctor` 會將此狀況單獨回報為 `db.bloated`，並指示您使用 `VACUUM FULL` 或 `pg_repack` 回收空間。若 `logs` 資料表遠大於其現存資料列數量，代表保留機制運作正常，只是空間尚未歸還給作業系統。

當常駐程式收到的設定中缺少該鍵值時，會將保留功能**關閉** — 若在收集器內部選用了錯誤的預設值，可能會刪除沒人要求刪除的歷史紀錄。以正常方式載入的設定會帶有上述預設值；手動組裝的設定則不會。

個別應用程式的覆寫設定位於 `IAppDefinition.observability.logging`（請參閱下方的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定完成後，Omnitron 會為每個堆疊佈建一個 OpenResty/Lua 閘道器容器 — 提供反向代理、維護模式（由 Redis 驅動）、速率限制，以及未來的 PoW 驗證碼功能。

## `defineSystem(definition)` — 個別應用程式的 `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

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
| `requires`       | `IAppRequirements` *(已棄用；請改用 `config/default.json` 中的 `omnitronConfig.infrastructure`)*                                    |      |
| `auth`           | 應用程式層級的驗證管理員 / JWT 設定                                                                                                 |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |      |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 宣告式基礎設施（database、redis、s3、自訂服務）                                                               |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每個項目都會成為一個獨立的 fork（或在 `instances > 1` 時成為包含 N 個 fork 的集區）。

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

- `expose: true` — Omnitron 會自動探索此程序的 `@Service` 中繼資料，
  並在該應用程式的私有 Netron 內容中註冊 Proxy。集區會使用負載平衡分派；
  單例（singleton）則跟隨其目前的子程序。
- `access: [...]` — 此程序所需的 Netron 服務名稱清單。Bootstrap 會以
  `createToken('topology:{ServiceName}')` 將 Proxy 注入 DI。

服務名稱會在單一應用程式啟動範圍內解析。其他專案或堆疊中的相同名稱彼此獨立；
若同一應用程式內存在重複的提供者，啟動將會失敗。請參閱[應用程式服務隔離](./topology.md#application-service-isolation)。

`access` 宣告要注入的同級 Proxy。同一應用程式中的程序共用其私有服務命名空間；
它不會在這些同級程序之間建立作業系統隔離或逐方法的授權控管。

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

設定 `transports.http.port` 或 `.websocket.port`，即可從此特定程序透過這些通訊協定公開 Netron。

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

`auto` 策略會使用 `titan-pm` 自動擴展器——編排器會根據目標指標新增或移除 worker。
`fixed` 則無論負載高低，都會維持宣告的 `instances` 數量。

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

設為 `auth: false` 會明確停用驗證；若省略則繼承應用程式的驗證設定。

### `OmnitronAppConfig` — 宣告式基礎設施（個別應用程式的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

位於 `config/default.json` 中的 `omnitron` 鍵底下（而非 `bootstrap.ts`）：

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
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不會讀取 `dedicated`；每個應用程式都會在堆疊共用的 PostgreSQL 容器中取得專屬資料庫） |
| `redis`          | `boolean \| { prefix?, dedicated? }`（不會讀取 `dedicated`；每個應用程式會共用堆疊的 Redis 容器並分配到專屬的 DB 索引） |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — 自訂容器              |

`services` 用於啟用常駐程式為您串接的共用能力，而非由其佈建的基礎設施：

| 旗標            | 串接內容 |
| --------------- | -------- |
| `discovery`     | 向服務探索機制註冊此應用程式 |
| `notifications` | 將此應用程式連線至通知專用的 Redis 資料庫 |
| `pricing`       | 注入 `pricingRedis`——包含主機、連接埠、密碼以及**定價應用程式自身的 Redis 資料庫索引**——讓此應用程式能直接從來源讀取價格資料，而不必透過 RPC 查詢 |

`pricing` 特別值得留意：它的設計本質即為跨應用程式存取，資料庫索引是由常駐程式動態分配而非由您手動指定，且沒有其他機制能讓應用程式直接連線至另一個應用程式的 Redis。

Omnitron 會讀取這些設定、佈建缺少的基礎設施，並在啟動時將解析後的環境變數（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入應用程式。應用程式永遠不需要寫死基礎設施位址。

→ 完整參考：[基礎設施](./infrastructure.md)。

### 生命週期掛鉤 {#lifecycle-hooks}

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

程序層級的掛鉤會覆寫應用程式層級的掛鉤。使用 `beforeStart` 進行結構描述（schema）的基本檢查；在單一執行個體程序上使用 `prepare`（搭配 `activation: 'after-ready'`，以取代 `afterStart`）來以已驗證的 worker 與探測器就緒狀態作為啟用閘門（當任何程序宣告 `activation` 時，預設的 `shutdown.timeout` 會變為 `15_000` 毫秒 / `PREPARED_SHUTDOWN_MS`）；使用 `afterStart` 進行快取預熱；使用 `onHealthCheck` 向健康狀態探測器公開自訂檢查。請回傳具名的 `checks` 並附上具體可行的 `message` 值：諸如 `details` 等任意欄位並不屬於程序健康狀態合約的一部分。常駐程式會為 CLI 與 Console 保留檢查名稱與訊息。請參閱[網域就緒狀態](./diagnostics.md#domain-readiness)。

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

常駐程式自身的設定（路徑、連接埠、角色、叢集、密鑰、健康狀態監控器）**不**在 `omnitron.config.ts` 中。預設值已內建於程式中（請參閱[常駐程式 / 設定預設值](./daemon.md#daemon-configuration)）。請將支援的執行個體原則保存於 `~/.omnitron/config.json`（或選定的 `OMNITRON_HOME`）。CLI 旗標與環境變數僅會覆寫其明確公開的設定項目。這些皆為啟動時期設定，而非即時動態變更。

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

另有三項執行個體層級的設定儲存在 `SavedDaemonConfig`（`~/.omnitron/config.json`）中，而非 `IDaemonConfig` 本身：`webapp?: boolean`（是否自動啟動 Console 伺服器）、`releaseStore?: ReleaseStoreConfig`（相容 S3 的成品儲存區 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`），以及 `storageRoots?: StorageRootPolicy`（由 `omnitron storage roots` 儲存的執行個體本機檔案系統識別資訊，初始可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，且絕不會合併至 RPC 可見的常駐程式設定中）。

### 資料庫備份原則 {#database-backup-policy}

將此欄位合併至常駐程式現有的 `config.json`，同時保留其他設定與私密檔案權限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

此值為以毫秒為單位的正整數，上限為 `86400000`（24 小時）；省略時預設為 30 分鐘。相同的時間預算涵蓋每次本機或 Docker PostgreSQL 的傾印與還原作業，包含串流、壓縮與持久性檔案發佈。無效的值會在備份 RPC 與排程啟用前拒絕啟動。S3 物件傳輸與 Tor 封存檔不會使用此設定。

請透過計畫性重新啟動或經審核的[後端替換](./backend-handoff.md)來載入變更後的原則。使用 `omnitron backup schedules --json` 可讀取生效中的 `databaseTimeoutMs` 與最近一次排程執行結果。此期限包含寫入持續增長的封存檔所花費的時間。逾時時，診斷資訊會回報當時所處階段與已處理的封存檔位元組數。對於 gzip 傾印檔，此計數為壓縮後的位元組數；PostgreSQL 會另外回報未壓縮的傳輸進度。調高時間預算時，請確認儲存空間足以容納完整的封存檔。在還原逾時前已套用的 SQL 陳述式可能會殘留於資料庫中。請參閱[備份與還原](./cli.md#backups)。

#### 從排程傾印中排除本機資料庫 {#scheduled-database-exclusions}

0.4.13 版原始碼在常駐程式的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。請將其設為精確的 `project/stack/database` 目標清單。若項目名稱為 `project/stack`，則會涵蓋此主機上該堆疊中的所有 PostgreSQL 資料庫。例如，開發人員可以排除可重建的快取與暫存（scratch）環境，同時讓現有的每小時排程繼續保護其他資料庫。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

若省略此欄位或設為空清單，則會包含所有符合資格的資料庫。常駐程式會在啟動時將此原則套用至排程的 `all`、`full` 與單一資料庫執行作業。控制平面、常駐程式狀態及其他資源備份仍維持其正常範圍。在經審核的重新啟動或後端替換之後，`omnitron backup schedules --json` 會顯示已載入的排除項目、其涵蓋的可連線資料庫，以及每次執行所記錄的排除項目。手動備份與還原仍會使用已記錄的資料庫來源資訊。排程輪替會保留屬於已排除資料庫的封存檔；當較舊封存檔的已記錄來源資訊可能符合排除條件時，亦會予以保留。其他資料庫則維持正常的輪替機制。

## 執行時期 DTO（由 RPC 回傳） {#runtime-dtos-returned-by-rpc}

這些資料結構會出現在 `omnitron status` 的 JSON 輸出及 Web 應用程式資料中。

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

定義於 `src/config/types.ts` — 確切欄位結構請參閱該檔案（`AggregatedHealthDto.apps[name]` 亦包含選填的 `observedAt`）。CLI 與 Web 應用程式會透過具型別的 `DaemonClient` 直接使用這些結構。

## 驗證 {#validation}

`defineSystem()` 會在模組載入時使用 `validateProcessTopology` 進行同步驗證
（該函式亦從 `@omnitron-dev/omnitron` 與 `@omnitron-dev/omnitron/config` 匯出）：

| 檢查項目 | 拋出錯誤 |
| --- | --- |
| `name` 缺失或非字串 | `DefineSystemError` |
| `processes` 為空 | `DefineSystemError('At least one process must be defined')` |
| 非一般物件或不可列舉的程序描述元 | `DefineSystemError` (`validateProcessTopology`) |
| 缺少 `name` 的程序 | `DefineSystemError('Every process must have a name')` |
| 缺少 `module` 的程序 | `DefineSystemError('Process X must have a module path')` |
| 重複的程序名稱 | `DefineSystemError('Duplicate process name X')` |
| HTTP 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| 固定 HTTP/WS 連接埠搭配 `instances > 1`，或繫結位址重疊（`0.0.0.0`、`[::]`、正規化後的 IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 無效的自動擴展邊界（必須滿足 `2 <= instances <= maxInstances`） | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` 搭配 `instances > 1`、缺少 `hooks.prepare`，或與 `afterStart` 同時使用 | `DefineSystemError` (`validateProcessTopology`) |
| 在沒有 HTTP/WS 連接埠或使用不可序列化原則的程序上設定 `rateLimit` | `DefineSystemError` (`validateRateLimits`) |

無效的組態會在執行 `import('bootstrap.js')` 時失敗——守護程序會呈現該錯誤並將應用程式標記為 `errored`。

## 載入器行為 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 會**直接於 `cwd` 內**檢查 `omnitron.config.ts`、`omnitron.config.js` 與 `omnitron.config.mjs`——它不會向上遍歷父目錄。執行 `omnitron up` 時，解析順序檢查如下：

1. 明確指定的 `--config <path>`。
2. 專案登錄表中明確指定的 `--project <name>`。
3. 與 `cwd` 相符的已註冊專案（`omnitron.config.ts` 直接位於 `cwd` 中）。
4. 第一個已註冊的專案，接著為 `loadEcosystemConfig(cwd)`。

儲存在專案目錄 `omnitron.stacks.json` 中的使用者自訂堆疊，會合併至 `omnitron.config.ts` 的宣告下方（名稱衝突時以 `config.stacks` 為優先）。`@omnitron-dev/omnitron/config` 亦匯出 `createOmnitronConfigSchema(z)`（用於 `config/default.json` 中 `omnitron` 區塊的 Zod 驗證器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 與 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 會自動標記為宣告該應用程式的組態檔所在目錄——應用程式項目中的相對路徑會相對於專案根目錄解析，而非守護程序的工作目錄。通常極少需要手動覆寫。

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
  - `nginx/` — 閘道組態（由 ecosystem.gateway 參照）
- `package.json`
:::

## 反模式 {#anti-patterns}

- **將機密資訊放入 `omnitron.config.ts`。** 該檔案會被提交至版本控制。請改用 `omnitron secret set` 並在應用程式內透過 `process.env` 讀取。
- **在同一個應用程式上混用 `bootstrap` 與 `script`。** 請擇一使用：新程式碼使用 `bootstrap`，僅在舊版傳統應用程式使用 `script`。
- **在各堆疊間寫死連接埠編號。** 請使用 `portOffsets`，讓開發與預備環境能共存於同一台主機。
- **使用 `instances > 1` 卻未設定 `topology.expose`。** 若沒有 `expose`，集區中的工作程序對同層程序而言是不可見的。請補上該設定或取消集區。
- **到處設定 `critical: true`。** 這會導致任何崩潰都使整個守護程序停止運作。請僅將 `critical` 保留給缺少它就真的會使部署失效的那個應用程式。
- **手動編輯 `config/default.json` 來新增基礎設施**，而不使用 `OmnitronAppConfig`。該結構描述經過驗證——宣告式設定才是正確的做法。

## 互動式 SSH 原則 {#interactive-ssh-policy}

在以程式化方式建構或啟動守護程序（`DaemonStartOptions`）時，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 與 `disconnectTimeoutMs`。它不會從 `omnitron.config.ts` 讀取。請參閱 [SSH 原則表與預設值](./terminal.md#session-lifetime-and-limits)。


## 檔案工作區匯出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用於針對每個節點設定管理員的檔案存取權限；它並非專案生態系設定。若省略此設定，則會在守護程序的作業系統權限範圍內公開 `/` 檔案系統。設定 `enabled: false` 或 `roots: []` 可停用匯出。明確指定的 `roots` 陣列會以 `{ id, label, path, readOnly? }` 項目取代預設值。設定範例與邊界限制請參閱[檔案工作區](./files.md#configure-access-per-node)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 這些組態所驅動的機制
- [守護程序](./daemon.md) — 本身的組態與生命週期
- [協調器](./orchestrator.md) — `defineSystem` 在啟動時的轉換結果
- [基礎設施](./infrastructure.md) — `OmnitronAppConfig` 深入解析
- [CLI](./cli.md) — 讀取此組態的指令
