---
sidebar_position: 7
id: "zh-tw/omnitron/configuration"
slug: "/zh-tw/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem() 與 defineSystem() 的完整欄位說明。"
locale: "zh-tw"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# 設定 {#configuration}

一個儲存庫就是一個[擁有多個堆疊的專案](./projects.md)。請使用根目錄設定來存放共用的應用程式定義；額外設定可以貢獻具名堆疊，而無需建立額外專案。

Omnitron 由兩個檔案驅動：

| 檔案 | 用途 | 匯入項目 |
| ---- | ---- | -------- |
| `omnitron.config.ts`（儲存庫根目錄） | **Ecosystem（生態系統）** — 存在哪些應用程式、堆疊、基礎設施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（每個應用程式） | **System（系統）** — 應用程式執行哪些程序 | `defineSystem({ ... })` |

生態系統會將資料或工廠函式匯出為 `default`；啟動引導檔案（bootstrap）則會匯出其系統定義。生態系統載入器會依序在選定的專案目錄中檢查 `omnitron.config.ts`、`.js` 與 `.mjs`。也可使用 `loadEcosystemConfigFile` 指定明確的檔案。背景服務會在啟動時讀取每個應用程式的啟動引導檔案。

已針對 `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）完成驗證。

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

當省略監督機制、監控與日誌記錄的設定區段時，系統會使用其預設值。

### 工廠函式與全新設定讀取 {#factories-and-fresh-configuration-reads}

非同步工廠函式可以將建置輸入與執行時期機密資料分離：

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

`runtime` 為預設階段。一般發行版本建置器會提供 `release`；因此不需要讀取範例中的權杖。範例中所選的應用程式仍須宣告啟動引導檔案、指令碼或確切的發行版本參考。建置輸入與匯入的註冊項目均會參與[原始碼准入](./releases.md)。

每次讀取都會在全新的短生命週期程序中評估實際檔案及其完整的原生匯入圖。變更間接匯入的模組會在下次重新載入時生效；不會保留先前選擇所殘留的 ESM 或 CommonJS 快取。TypeScript、`import.meta.url`、`createRequire`、呼叫端的工作目錄與目前的環境變數皆保留其正常語意。相對的應用程式路徑隨後會錨定至設定目錄；明確指定的絕對 `cwd` 則會予以保留。

工廠函式應傳回純宣告式物件、陣列與有限的原始型別值。可選的 `undefined` 值會被保留。結果中的函式、存取子、類別實例、循環參照、Symbol 與 BigInt 值會被拒絕，而非靜默移除或強制轉型。請將可執行的生命週期掛鉤放在 `defineSystem` 中，而非生態系統的結果裡。工廠函式不得啟動服務或依賴變更控制器的 `process.env`：其程序會在讀取完成後結束。設定檔本身仍屬於具備檔案系統與網路存取權限的受信任可執行程式碼；此隔離機制控制的是新鮮度與生命週期，而非權限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 預設為 60 秒，並可接受上限為十分鐘的正數值。定義檔與生態系統的讀取使用相同的子程序生命週期：呼叫端會等待結果並等待程序結束，逾時會終止讀取程序，而父程序斷線會結束待處理的非同步讀取。輸出為私有且上限為 1 MiB；傳回的資料上限為 16 MiB。失敗時會保留受限且已遮罩憑證的原因與起因。匯入過程的輸出不會汙染 CLI 的 JSON 輸出。

### 頂層欄位 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 欄位             | 型別                                                       | 必填 | 預設值                               |
| ---------------- | ---------------------------------------------------------- | :--: | ------------------------------------ |
| `project`        | `string`                                                   |      | —                                    |
| `apps`           | `IEcosystemAppEntry[]`                                     |  ✓   | —                                    |
| `stacks`         | `Record<StackName, IStackConfig>`                          |      | —                                    |
| `infrastructure` | `InfrastructureConfig`                                     |      | —                                    |
| `gateway`        | `{ port?, configDir?, image? }`                            |      | 連接埠 `8080`，映像檔 `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`               |  ✓   | one_for_one / 5 / 60 000 ms / expo   |
| `monitoring`     | `{ healthCheck, metrics }`                                 |  ✓   | 15 s / 5 s                           |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |  ✓   | info / 50 MB / 10 / true / 14 天     |

`StackName` 為 `'dev' | 'test' | 'staging' | 'prod' | string`。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` 中的每個項目：

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| 欄位             | 用途                                                                      |
| ---------------- | ------------------------------------------------------------------------- |
| `name`           | 唯一的應用程式 ID — 供所有 CLI 指令使用                                   |
| `bootstrap`      | 原始碼或編譯後的啟動引導檔案路徑，相對於 `cwd` 或為絕對路徑               |
| `script`         | 傳統 `main.ts` 的路徑（舊式單程序應用程式）                               |
| `enabled`        | 設為 `false` 時會在 `startAll` 期間略過                                   |
| `critical`       | 崩潰次數超過 `maxRestarts` 會導致**背景服務**停止                         |
| `dependsOn`      | 等待這些應用程式回報健康狀態後，再啟動此應用程式                          |
| `env`            | 應用程式層級環境變數，會覆寫並合併至程序環境變數                          |
| `cwd`            | 相對路徑的基準目錄；自動標記為設定檔所在目錄                              |
| `restartPolicy`  | 針對個別應用程式覆寫生態系統的 `supervision` 設定                         |
| `startupTimeout` | 在判定為啟動失敗前，等待就緒交握的最大毫秒數                              |
| `watch`          | 開發模式檔案監看：字串代表目錄；完整設定物件；或設為 `false`              |

每個生態系統項目描述一個應用程式。請使用 `processes[].instances` 在個別的 `defineSystem` 程序項目上宣告複本數量；傳統的 `script` 項目會啟動一個程序。系統不提供應用程式層級的 `instances` 覆寫。現有設定中若有非單一倍數設定，會在生命週期變更前遭到拒絕，而非靜默啟動少於預期的程序。執行時期的集區擴縮請使用 `omnitron scale <app> <count> --process <pool>`，且不會重寫已宣告的拓撲結構。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 個具唯一名稱的檢查項目。`intervalMs`（1–300 秒，預設 5 秒）限制結果重用的時間範圍；`timeoutMs`（100 毫秒–10 秒，預設 3 秒）限制每次 HTTP 檢查的逾時時間。HTTP 探針會宣告 `url`、選用的成功狀態碼 `expectedStatus`，以及選用的 `expect`（包含 1–16 個確切的 JSON 純量欄位）。每個傳統應用程式可有一個心跳探針，宣告相對於 `cwd` 的 `file` 與 `maxAgeMs`（1 秒–24 小時）。可將多個領域檢查合併至該報告中。啟動引導式應用程式則透過 `hooks.onHealthCheck` 回報已完成的工作。請參閱[就緒狀態與心跳檢查範例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

檔案系統監看器會比對完整的路徑區段：`['test']` 會排除測試目錄；`['test/**']` 並非 glob 模式，且不會比對任何區段。預設排除項目包含 `node_modules`、`dist`、`.git` 與測試目錄。啟動引導檔案原始碼的變更會使用編譯器的匯入圖，包含工作區函式庫。關於兩種監看模式，請參閱[開發實務指南](./recipes.md)。

監看是共用擁有者內的應用程式原則。即使其他應用程式使用開發模式，已安裝的發行版本仍會同時排除在監看器與原始碼編譯之外。其 `releaseRoot` 標記了已安裝的執行邊界；啟動收據與完整性檢查仍會驗證其檔案。請勿將 `releaseRoot` 加入原始碼項目中以試圖繞過發行版本准入。

`watch: false` 會抑制原始碼項目的自動重新建置與重新啟動；明確觸發的重新啟動仍會編譯其目前的 TypeScript 原始碼。停用監看會等待監看器釋放，並取消已排隊的自動重新啟動。重新啟用時，則會協調在停用期間所做的變更，而無需再次編輯檔案。

如果在重新啟動已經正在停止應用程式的過程中明確重新定義該應用程式，先前的重新啟動請求將會被取消，即使該重新定義與原本完全相同亦然。應用程式會維持停止狀態並保留其目前的定義；請檢查後再明確啟動它。當應用程式的定義未變更時，僅停用全域監看仍會讓已准入的重新啟動完成。

停止並恢復已安裝的堆疊會保留其已驗證的發行版本，獨立於此監看原則之外。這些保證需要已更新的執行擁有者；僅更新控制器無法變更舊版執行擁有者中已載入的監看器。

### `IStackConfig` {#istackconfig}

堆疊會在專案中劃分一個環境範圍。啟動與自動復原會獨立准入已啟用的堆疊：本機 Docker 的可用性不會阻擋遠端連線或使用外部基礎設施的堆疊。佈建失敗會保持附著於受影響的堆疊，該堆疊會以一到十五分鐘的專屬指數退避重試。執行中與降級的堆疊仍受應用程式監督機制管理；復原不會將其整個重新啟動。

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| 欄位                      | 效果                                                                              |
| ------------------------- | --------------------------------------------------------------------------------- |
| `type`                    | `local` — 單一主機；`remote` — 單一遠端主機；`cluster` — 多節點                   |
| `infrastructureOwnership` | `stack`（預設）擁有佈建與遷移權；`controller` 為產生的非擁有節點配置；`external` 使用明確設定的現有服務 |
| `managedOrigin`           | `controller` 配置所需的來源專案/堆疊繫結；絕不從專案基本名稱推論                  |
| `watch`                   | 受管原始碼應用程式預設為 `true`；必要時可明確停用                                 |
| `nodes`                   | 用於 `remote`/`cluster`：`IStackNode` 參與者清單                                  |
| `infrastructure`          | 針對個別堆疊覆寫生態系統的 `infrastructure` 設定                                  |
| `settings`                | 容器前綴、連接埠偏移量、環境變數、日誌層級                                        |
| `apps`                    | `'all'` 或明確清單 — 指定哪些生態系統應用程式在此堆疊中執行                       |
| `portRange`               | 在此視窗範圍內為堆疊服務自動配置連接埠                                            |
| `serviceOverrides`        | 針對個別服務覆寫已宣告的基礎設施（例如指向外部主機等）                            |

非擁有模式僅適用於本機應用程式配置。它們會保留明確的應用程式連線設定、拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略可能屬於其他堆疊的生態系統基礎設施預設值。需求探索並不授權節點建立替代服務或執行其遷移。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

每個遠端節點都會執行各自的 omnitron 守護程序（通常作為 **slave**）。master 守護程序透過 `OmnitronSync` 服務協調狀態複寫。

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

連接埠位移讓您可以在同一台主機上同時執行 `dev` 與 `staging` 堆疊：

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — 重啟原則 {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| 策略 | 行為 |
| --- | --- |
| `one_for_one` | 僅重啟當機的應用程式；其餘繼續執行 |
| `one_for_all` | 當其中一個應用程式當機時重啟所有應用程式（原子性堆疊重啟） |
| `rest_for_one` | 重啟當機的應用程式與在它之後啟動的每個應用程式（連鎖修復） |

預設值：`one_for_one`／`5` 次重啟／`60 000` 毫秒時間視窗／指數退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| 欄位 | 效果 |
| --- | --- |
| `healthCheck.interval` | 探測執行的頻率（預設 15 秒） |
| `healthCheck.timeout` | 每次探測的逾時上限（預設 5 秒） |
| `metrics.interval` | 取樣週期（預設 5 秒） |
| `metrics.historyMaxAge` | 永續性歷史紀錄保留期間（預設為 `7d`）；Titan 會驗證此期間格式 |
| `metrics.retention` | 舊版數值設定；不會控制永續性儲存區 |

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

`maxSize` 與 `maxFiles` 限制磁碟上輪替的**檔案**數量與大小。
`databaseRetentionDays` 則限制**資料表**的保留範圍——這是另一種具有不同失效模式的儲存區，在這個設定出現之前，該資料表完全沒有上限：開發主機的 `logs` 曾達到 13 GB。兩週的時間長度足以調查週末發生的事件，同時也足夠短，使該資料表不再成為磁碟上最大的項目。

保留機制會刪除資料列，但不會縮減檔案大小。Postgres 會將釋放的頁面保留在資料表內部並重複使用，因此曾經很大的資料表在磁碟上仍會維持較大的體積——`doctor` 會將此情況另外回報為 `db.bloated`，並提示您使用 `VACUUM FULL` 或 `pg_repack` 回收空間。當 `logs` 資料表遠大於其實際存活的資料列數時，代表保留機制正在正常運作，只是空間尚未歸還給作業系統。

當守護程序收到的設定中缺少此鍵值時，會將保留機制**關閉**——在收集器內部自行挑選錯誤的預設值，可能會刪除沒人要求刪除的歷史紀錄。透過正常方式載入的設定會帶入上述預設值；手動組裝的設定則不會。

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

設定完成後，Omnitron 會為每個堆疊佈建一個 OpenResty/Lua 閘道器容器——提供反向代理、維護模式（由 Redis 驅動）、速率限制，以及未來的 PoW 驗證碼（captcha）。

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

| 欄位 | 型別 | 必填 |
| --- | --- | :---: |
| `name` | `string` | ✓ |
| `version` | `string` | ✓ |
| `processes` | `IProcessEntry[]` — 必須包含 ≥ 1 個項目 | ✓ |
| `requires` | `IAppRequirements` *（已棄用；請改用 `config/default.json` 中的 `omnitronConfig.infrastructure`）* | |
| `auth` | 應用程式層級驗證管理員／JWT 設定 | |
| `config` | `{ sources?, envPrefix? }` | |
| `shutdown` | `{ timeout?, priority?, drainConnections? }` | |
| `hooks` | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck` | |
| `omnitronConfig` | `OmnitronAppConfig` — 宣告式基礎架構（database、redis、s3、自訂服務） | |
| `env` | `Record<string, string>` | |
| `cwd` | `string` | |
| `observability` | `{ metrics?, tracing?, logging? }` | |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每個項目都會成為恰好一個子處理程序分支（fork）（或當 `instances > 1` 時成為包含 N 個分支的集區）。

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### 拓撲 — 跨處理程序服務網格 {#topology--cross-process-service-mesh}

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

- `expose: true` — Omnitron 會自動探索此處理程序中的 `@Service` 中繼資料，並在應用程式的私有 Netron 內容中註冊代理程式。集區採用負載平衡分派；單例則會跟隨其當前的子處理程序。
- `access: [...]` — 此處理程序所需的 Netron 服務名稱清單。Bootstrap 會透過 `createToken('topology:{ServiceName}')` 將代理程式注入至 DI 中。

服務名稱會在單一應用程式啟動範圍內解析。另一個專案或堆疊中的相同名稱彼此獨立；同一個應用程式內若出現重複的提供者會導致啟動失敗。請參閱[應用程式服務隔離](./topology.md#application-service-isolation)。

`access` 用於宣告要注入的同層代理程式。同一應用程式中的處理程序共用其私有服務命名空間，但不會在這些同層處理程序之間建立作業系統層級的隔離或個別方法的授權控制。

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

設定 `transports.http.port` 或 `.websocket.port`，即可從此特定處理程序透過這些通訊協定公開 Netron。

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

`auto` 策略使用 `titan-pm` 自動擴展器——協調器會根據目標指標新增或移除背景工作處理程序。`fixed` 則無論負載如何，皆維持宣告的 `instances` 數量。

#### 個別處理程序驗證 {#per-process-auth}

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

### `OmnitronAppConfig` — 宣告式基礎架構（個別應用程式的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

位於 `config/default.json` 的 `omnitron` 鍵值下（而非 `bootstrap.ts` 中）：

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

| 欄位 | 型別 |
| --- | --- |
| `database` | `boolean \| { dialect?, pool?, extensions?, dedicated? }` |
| `redis` | `boolean \| { prefix?, dedicated? }` |
| `s3` | `boolean \| { bucket?, quota? }` |
| `services` | `{ discovery?, notifications?, quotes? }` |
| `infrastructure` | `Record<string, IServiceRequirement>` — 自訂容器 |

`services` 用於啟用由守護程序為您連接的共用功能，而非由其佈建的基礎架構：

| 旗標 | 連接的項目 |
| --- | --- |
| `discovery` | 將應用程式註冊至服務探索 |
| `notifications` | 將應用程式連線至通知用的 Redis 資料庫 |
| `quotes` | 注入 `quotesRedis`（包含主機、連接埠、密碼以及 **quotes 應用程式自身的 Redis 資料庫索引**），讓此應用程式能從來源端直接讀取價格資料，而不必透過 RPC 向 quotes 查詢 |

`quotes` 特別值得留意：它在設計上是跨應用程式的，資料庫索引是由守護程序分配而非由您手動指定，且沒有其他機制能讓應用程式取得另一個應用程式的 Redis 連線。

Omnitron 會讀取這些設定、佈建缺少的基礎架構，並在啟動時將解析後的環境變數（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入至應用程式。應用程式永遠不需要寫死基礎架構位址。

→ 完整參考：[基礎架構](./infrastructure.md)。

### 生命週期掛鉤 {#lifecycle-hooks}

應用程式層級與處理程序層級的 `hooks` 具有相同的結構：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

處理程序層級的掛鉤會覆寫應用程式層級的掛鉤。可使用 `beforeStart` 執行結構描述基本檢查、使用 `afterStart` 預熱快取，並使用 `onHealthCheck` 向健康狀態探測公開自訂檢查。請回傳具名的 `checks` 並搭配可採取行動的 `message` 值：如 `details` 等任意欄位並非處理程序健康狀態契約的一部分。守護程序會為 CLI 與 Console 保留檢查名稱與訊息。請參閱[網域就緒狀態](./diagnostics.md#domain-readiness)。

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

守護程序自身的設定（路徑、連接埠、角色、叢集、密鑰、健康監控器）**不會**放在 `omnitron.config.ts` 中。預設值已內建於程式中（請參閱 [守護程序／預設設定](./daemon.md#daemon-configuration)）。請將支援的執行個體原則持久化儲存於 `~/.omnitron/config.json`（或選定的 `OMNITRON_HOME`）中。CLI 旗標與環境變數僅會覆寫其明確公開的設定。這些屬於啟動時設定，而非即時異動。

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### 資料庫備份原則 {#database-backup-policy}

將此欄位合併至守護程序現有的 `config.json` 中，同時保留其他設定與私密檔案權限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

此數值為以毫秒為單位的正整數，上限為 `86400000`（24 小時）。若省略則預設為 30 分鐘。相同的時間預算適用於每次本機或 Docker PostgreSQL 傾印與還原，包含串流、壓縮與持久性檔案發佈。無效的值會在備份 RPC 與排程就緒前拒絕啟動。S3 物件傳輸與 Tor 封存不使用此設定。

透過計劃性重新啟動或經審核的[後端替換](./backend-handoff.md)來載入變更後的原則。使用 `omnitron backup schedules --json` 讀取生效的 `databaseTimeoutMs` 與上一次排程執行結果。此期限包含寫入持續增長的封存檔案所花費的時間。逾時時，診斷資訊會回報所處階段與已處理的封存位元組數。對於 gzip 傾印而言，此計數為壓縮後的位元組數。PostgreSQL 會另行回報未壓縮的傳輸進度。調高時間預算時，請確認儲存空間足以容納整個封存檔案。在還原逾時前已套用的 SQL 可能會保留在資料庫中。請參閱[備份與還原](./cli.md#backups)。

#### 從排程傾印中排除本機資料庫 {#scheduled-database-exclusions}

0.4.13 原始碼在守護程序的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。請將其設為精確的 `project/stack/database` 目標清單。命名為 `project/stack` 的項目會涵蓋此主機上該堆疊中的每個 PostgreSQL 資料庫。例如，開發人員可以排除可重現的快取與暫存環境，同時讓現有的每小時排程繼續保護其他資料庫。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略或留空清單會包含所有符合條件的資料庫。守護程序會在啟動時將此原則套用至排程的 `all`、`full` 與單一資料庫執行作業。控制平面、守護程序狀態與其他資源的備份則維持正常範圍。在經過審核的重新啟動或後端替換後，`omnitron backup schedules --json` 會顯示已載入的排除項目、其涵蓋的可連線資料庫，以及每次執行作業記錄的排除項目。手動備份與還原仍會使用記錄的資料庫來源。排程輪替會保留屬於已排除資料庫的封存檔案；當舊封存檔案記錄的來源可能符合某項排除規則時，也會予以保留。其他資料庫則維持正常的輪替機制。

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
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

定義於 `src/config/types.ts` — 請參閱該檔案以取得確切的欄位結構。CLI 與 Web 應用程式會透過具型別的 `DaemonClient` 直接使用這些結構。

## 驗證 {#validation}

`defineSystem()` 會在模組載入時進行同步驗證：

| 檢查項目 | 擲出錯誤 |
| --------------------------------------------- | ----------------------------------------------- |
| 缺少 `name` 或非字串 | `DefineSystemError` |
| `processes` 為空 | `DefineSystemError('At least one process must be defined')` |
| 處理程序未設定 `name` | `DefineSystemError('Every process must have a name')` |
| 處理程序未設定 `module` | `DefineSystemError('Process X must have a module path')` |
| 處理程序名稱重複 | `DefineSystemError('Duplicate process name X')` |
| HTTP 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid WebSocket port N')` |

無效的設定會在 `import('bootstrap.js')` 時失敗 — 守護程序會顯示錯誤並將應用程式標記為 `errored`。

## 載入器行為 {#loader-behaviour}

執行 CLI 時，`loader.ts` 會從目前工作目錄（CWD）向上自動偵測 `omnitron.config.ts`。解析順序如下：

1. 在 `omnitron up` 明確指定的 `--config <path>`。
2. 目前工作目錄（CWD）中的 `omnitron.config.ts`。
3. 沿上層目錄逐級查找直到檔案系統根目錄的 `omnitron.config.ts`。

`IEcosystemAppEntry` 上的 `cwd` 會自動標記為宣告該應用程式之設定檔所在的目錄 — 應用程式項目中的相對路徑會相對於專案根目錄解析，而非守護程序的工作目錄。通常不需要手動覆寫。

## 建議的目錄結構 {#recommended-layout}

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

- **將密鑰放入 `omnitron.config.ts`。** 此檔案會被提交至版本控制。請改用 `omnitron secret set`，並在應用程式內透過 `process.env` 讀取。
- **在同一個應用程式上混用 `bootstrap` 與 `script`。** 請擇一使用：新程式碼使用 `bootstrap`，僅針對舊版傳統應用程式使用 `script`。
- **在各個堆疊中寫死連接埠號碼。** 請使用 `portOffsets`，讓 dev／staging 環境能共存在同一部主機上。
- **設定 `instances > 1` 卻沒有 `topology.expose`。** 若未設定 `expose`，其他同層服務將看不見集區中的背景工作程序。請加上此設定或移除集區設定。
- **到處都設定 `critical: true`。** 這會導致任何崩潰都使整個守護程序停止運作。請將 `critical` 保留給真正缺一不可、一旦中斷就會使整個部署失效的單一應用程式。
- **手動編輯 `config/default.json` 來新增基礎設施**，而非使用 `OmnitronAppConfig`。該結構描述會經過驗證 — 宣告式設定才是正確的做法。

## 互動式 SSH 原則 {#interactive-ssh-policy}

`daemon.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 與 `disconnectTimeoutMs`。請參閱 [SSH 原則表與範例](./terminal.md#session-lifetime-and-limits)。這是由守護程序強制執行的啟動原則，與瀏覽器設定無關。

## 檔案工作區匯出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 會依節點設定管理員的檔案存取權限；這並非專案生態系統設定。若省略此設定，則會在守護程序作業系統權限範圍內公開 `/` 檔案系統。設定 `enabled: false` 或 `roots: []` 可停用匯出。明確指定的 `roots` 陣列會以 `{ id, label, path, readOnly? }` 項目取代預設值。如需設定範例與邊界說明，請參閱[檔案工作區](./files.md#configure-access-per-node)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 這些設定所驅動的運作機制
- [守護程序](./daemon.md) — 自身設定與生命週期
- [編排器](./orchestrator.md) — `defineSystem` 在啟動時的實際轉換結果
- [基礎設施](./infrastructure.md) — 深入瞭解 `OmnitronAppConfig`
- [CLI](./cli.md) — 讀取此設定的命令
