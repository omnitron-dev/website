---
sidebar_position: 7
id: "zh-tw/omnitron/configuration"
slug: "/zh-tw/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem() 與 defineSystem() 的所有欄位說明。"
locale: "zh-tw"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# 設定 {#configuration}

一個儲存庫即為一個[包含多個堆疊的專案](./projects.md)。請使用根設定來定義共用的應用程式設定；其他設定檔可以提供具名堆疊，而無需建立額外的專案。

Omnitron 由兩個檔案驅動：

| 檔案 | 用途 | 匯入 |
| ---- | ------- | ------- |
| `omnitron.config.ts`（儲存庫根目錄） | **生態系統（Ecosystem）** — 存在哪些應用程式、堆疊與基礎設施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（各應用程式） | **系統（System）** — 應用程式執行哪些程序 | `defineSystem({ ... })` |

生態系統會將資料或工廠函式匯出為 `default`；bootstrap 則會匯出其系統定義。生態系統載入器會在選定的專案目錄中依序檢查 `omnitron.config.ts`、`.js` 與 `.mjs`。也可使用 `loadEcosystemConfigFile` 明確指定檔案。背景服務（daemon）會在啟動時讀取每個應用程式的 bootstrap。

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

當省略監督器（supervisor）、監控與記錄設定區段時，將使用其預設值。

### 工廠函式與全新設定讀取 {#factories-and-fresh-configuration-reads}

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

`runtime` 為預設階段。一般發佈建置器會提供 `release`，因此不需要讀取範例中的權杖。範例中選取的應用程式仍必須宣告 bootstrap、script 或確切的發佈參考。建置輸入與匯入的註冊資訊都會參與[來源准入](./releases.md)。

每次讀取都會在一個全新、短生命週期的程序中評估實際檔案及其完整的原生匯入圖。變更間接相依的匯入項目會在下次重新載入時生效；不會保留先前選取時留下的 ESM 或 CommonJS 快取。TypeScript、`import.meta.url`、`createRequire`、呼叫端的工作目錄以及目前環境均維持其正常語意。相對應用程式路徑隨後會錨定至設定檔所在目錄；明確指定的絕對 `cwd` 則會保留。

工廠函式會傳回純宣告式物件、陣列與有限的基本型別值。選填的 `undefined` 值會被保留。結果中的函式、存取子（accessor）、類別執行個體、循環參考、symbol 與 bigint 值都會被拒絕，而不會默默移除或強制轉換。請將可執行的生命週期鉤子放在 `defineSystem` 中，而非生態系統的傳回結果中。工廠函式不得啟動服務，也不得依賴變更控制器的 `process.env`：其程序會在讀取完成後結束。設定檔仍屬於具有檔案系統與網路存取權限的受信任可執行程式碼；此隔離機制控制的是資料新鮮度與生命週期，而非權限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 預設為 60 秒，並可接受最高十分鐘的正數值。定義與生態系統的讀取使用相同的子程序生命週期：呼叫端會等待結果與程序結束，逾時會終止讀取程序，且父程序斷線時會結束擱置中的非同步讀取。輸出為私有且上限為 1 MiB；傳回的資料上限為 16 MiB。失敗時會保留長度受限且已遮罩憑證的失敗原因與根本原因。匯入時的輸出不會汙染 CLI JSON。

### 頂層欄位 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 欄位 | 型別 | 必填 | 預設值 |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | 連接埠 `8080`，映像檔 `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 s / 5 s                           |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 天     |

`StackName` 為 `'dev' | 'test' | 'staging' | 'prod' | string`。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` 中的每個項目：

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| 欄位 | 用途 |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | 唯一的應用程式 ID — 供所有 CLI 指令使用                                   |
| `bootstrap`     | 原始碼或編譯後的 bootstrap 路徑，相對於 `cwd` 或絕對路徑                 |
| `script`        | 傳統 `main.ts` 的路徑（舊式單一程序應用程式）                             |
| `enabled`       | 設為 `false` 時會在 `startAll` 期間略過                                   |
| `critical`      | 當當機次數超過 `maxRestarts` 時會連帶關閉 **daemon**                      |
| `dependsOn`     | 等待這些應用程式回報健康狀態後再啟動此應用程式                            |
| `env`           | 覆寫並合併至程序環境變數上的應用程式層級環境變數                          |
| `cwd`           | 相對路徑的基準目錄；會自動設定為設定檔所在目錄                            |
| `restartPolicy` | 針對個別應用程式覆寫生態系統的 `supervision`（包含 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom`   | 從另一個已註冊的生產者專案／堆疊匯入已驗證的發佈構件                      |
| `startupTimeout`| 視為失敗前等待就緒交握的最大毫秒數                                        |
| `watch`         | 開發模式檔案監看：字串代表目錄；完整設定物件；或 `false`                  |

每個生態系統項目描述一個應用程式。請透過 `defineSystem` 中各程序項目的 `processes[].instances` 來宣告複本數量；傳統的 `script` 項目只會啟動一個程序。不存在全應用程式層級的 `instances` 覆寫設定。若現有設定中出現非單一倍數（non-unit multiplier）的設定，系統會在生命週期變更前予以拒絕，而不會默默啟動比要求數量更少的程序。執行時期調整程序集區大小請使用 `omnitron scale <app> <count> --process <pool>`，這不會改寫宣告的拓撲結構。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 個名稱不重複的檢查項目。`intervalMs`（1–300 秒，預設 5 秒）限制結果快取重用的時間；`timeoutMs`（100 毫秒–10 秒，預設 3 秒）限制每次 HTTP 檢查的逾時時間。HTTP 探針需宣告 `url`、選填的成功狀態碼 `expectedStatus`，以及選填的 `expect`（包含 1–16 個確切的 JSON 純量欄位）。每個傳統應用程式的心跳探針需宣告相對於 `cwd` 的 `file` 與 `maxAgeMs`（1 秒–24 小時），並可在該報告中合併多項領域檢查。Bootstrap 應用程式則透過 `hooks.onHealthCheck` 回報已完成的工作。請參閱[就緒狀態與心跳範例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

檔案系統監看器會比對完整的路徑區段：`['test']` 會排除 test 目錄；`['test/**']` 並非 glob 樣式，因此不會比對到任何區段。預設排除項目包含 `node_modules`、`dist`、`.git` 與測試目錄。Bootstrap 原始碼變更會使用編譯器的匯入圖，包含工作區函式庫。兩種監看器模式的詳細說明請參閱[開發配方](./recipes.md)。

監看是共用擁有者（shared owner）中的應用程式層級策略。即使其他應用程式使用開發模式，已安裝的發佈版本也會被排除於監看器與原始碼編譯之外。其 `releaseRoot` 標記了已安裝的執行邊界；啟動收據與完整性檢查仍會驗證其檔案。請勿為了繞過發佈准入而將 `releaseRoot` 加到原始碼項目中。

`watch: false` 會抑制原始碼項目的自動重新建置與重新啟動；明確執行重新啟動時仍會編譯其目前的 TypeScript 原始碼。停用監看時會等待監看器釋放資源並取消佇列中的自動重新啟動。重新啟用時會協調在停用期間所做的變更，無需再次編輯檔案。

若在重新啟動正在停止應用程式的過程中明確重新定義該應用程式，較早的重新啟動請求將會被取消（包含完全相同的重新定義）。該應用程式會維持停止狀態並保留目前的定義；請進行檢查並明確啟動它。僅停用全域監看時，只要應用程式定義未變更，已准入的重新啟動仍會完成。

停止並恢復已安裝的堆疊會獨立於此監看策略保留其已驗證的發佈版本。這些保證需要已更新的執行擁有者（execution owner）；僅更新控制器無法改變已載入於較舊擁有者中的監看器。

### `IStackConfig` {#istackconfig}

堆疊（stack）用來界定專案中的一個環境範圍。開機啟動與自動復原會獨立准入已啟用的堆疊：本機 Docker 的可用性不會阻擋遠端連接或使用外部基礎設施的堆疊。佈建失敗會保持附屬於受影響的堆疊，並以自身從一分鐘到十五分鐘的指數退避間隔進行重試。執行中與降級狀態的堆疊會留在應用程式監督之下；復原機制不會將其整批重新啟動。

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
  release?:           StackReleaseRequirements;
}
```

| 欄位 | 效果 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — 單一主機；`remote` — 單一遠端主機；`cluster` — 多節點                     |
| `infrastructureOwnership` | `stack`（預設）擁有佈建／資料庫遷移權；`controller` 為產生的非擁有者節點配置；`external` 使用明確設定的現有服務 |
| `managedOrigin`   | `controller` 配置所需的來源專案／堆疊繫結；絕不會從專案基本名稱（basename）推斷      |
| `watch`           | 受管理的原始碼應用程式預設為 `true`；必要時可明確停用                                |
| `nodes`           | 用於 `remote`／`cluster`：`IStackNode` 參與節點清單                                 |
| `infrastructure`  | 針對個別堆疊覆寫生態系統的 `infrastructure`                                         |
| `settings`        | 容器前綴、連接埠偏移量、環境變數、記錄層級                                          |
| `apps`            | `'all'` 或明確清單 — 指定哪些生態系統應用程式在此堆疊中執行                         |
| `portRange`       | 在此範圍內自動為堆疊服務配置連接埠                                                  |
| `serviceOverrides`| 針對個別服務覆寫已宣告的基礎設施（例如指向外部主機等）                              |
| `release`         | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote` |
| `installedHandoff`| 接收端本機已驗證發佈安裝的指標（絕不會透過交接 RPC 傳遞）                           |

非擁有者模式僅適用於本機應用程式配置。這些模式會保留明確的應用程式連線設定，拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略可能屬於其他堆疊的生態系統基礎設施預設值。需求探索（requirement discovery）不會授權節點建立替代服務或執行其資料庫遷移。請參閱[基礎設施擁有權](./infrastructure.md#infrastructure-ownership)。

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

每個遠端節點都會執行自己的 omnitron 背景服務（通常作為 **slave**）。主控端（master）背景服務會透過 `OmnitronSync` 服務協調狀態複寫。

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

連接埠偏移量可讓您在同一部主機上同時並行執行 `dev` 與 `staging` 堆疊：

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
| `one_for_all`   | 當任一應用程式當機時，重新啟動所有應用程式（原子性堆疊重新啟動）   |
| `rest_for_one`  | 重新啟動當機的應用程式，以及在它之後啟動的所有應用程式（連鎖修復） |

預設值：`one_for_one` / 重新啟動 `5` 次 / `60 000` 毫秒時間視窗 /
指數退避（exponential backoff）`{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| 欄位                      | 作用                                                                       |
| ------------------------- | -------------------------------------------------------------------------- |
| `healthCheck.interval`    | 探測執行的頻率（預設為 15 秒）                                             |
| `healthCheck.timeout`     | 每次探測的逾時上限（預設為 5 秒）                                          |
| `metrics.interval`        | 取樣週期（預設為 5 秒）                                                    |
| `metrics.historyMaxAge`   | 持久歷史紀錄的保存時間（預設為 `7d`）；Titan 會驗證此時間長度              |
| `metrics.retention`       | 舊版數值設定；不會控制持久儲存區                                           |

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

`maxSize` 與 `maxFiles` 用於限制磁碟上輪替（rotated）**檔案**的大小與數量。
`databaseRetentionDays` 則用於限制**資料表**——這是具有不同失敗模式的另一種儲存區，
在該欄位出現之前，這張資料表完全沒有上限：開發主機上的 `logs` 曾達到 13 GB。
兩週的時間既足以調查週末發生的事件，也夠短，能避免該資料表成為磁碟上佔用空間最大的項目。

保留原則會刪除資料列，但不會縮小檔案體積。Postgres 會將釋放的頁面保留在資料表內部並重複使用，
因此曾經很大的資料表在磁碟上仍會維持龐大——`doctor` 會將此情況另外回報為 `db.bloated`，
並提示您使用 `VACUUM FULL` 或 `pg_repack` 回收空間。若 `logs` 資料表遠大於其現存資料列數量，
代表保留機制正常運作中，只是空間尚未歸還給系統。

當背景服務收到的組態中缺少此鍵時，會將保留功能**關閉**——若收集器內部選用了錯誤的預設值，
可能會刪除沒人要求刪除的歷史紀錄。透過正常方式載入的組態會帶入上述預設值；
手動組裝的組態則不會。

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

設定完成後，Omnitron 會為每個堆疊佈建一個 OpenResty/Lua 閘道容器——
提供反向代理、維護模式（由 Redis 驅動）、速率限制，以及未來的 PoW 驗證碼（captcha）功能。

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
| `requires`       | `IAppRequirements` *（已棄用；請改用 `config/default.json` 中的 `omnitronConfig.infrastructure`）*                                  |      |
| `auth`           | 應用程式層級的驗證管理員 / JWT 組態                                                                                                 |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |      |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 宣告式基礎設施（database、redis、s3、自訂服務）                                                               |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每個項目都會對應成正好一個分支（fork）處理程序（或在 `instances > 1` 時成為包含 N 個分支處理程序的集區）。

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

- `expose: true` — Omnitron 會自動探索此處理程序中的 `@Service` 中繼資料，
  並在應用程式的私有 Netron 環境中註冊代理程式。集區採用負載平衡派送；
  單例（singleton）則會跟隨其目前的子處理程序。
- `access: [...]` — 此處理程序所需的 Netron 服務名稱清單。
  啟動程序（Bootstrap）會將代理程式注入至相依性注入（DI）容器中，使用的權杖為
  `createToken('topology:{ServiceName}')`。

服務名稱僅在單一應用程式啟動範圍內解析。其他專案或堆疊中的相同名稱彼此獨立；
單一應用程式內若有重複的提供者，將導致啟動失敗。請參閱[應用程式服務隔離](./topology.md#application-service-isolation)。

`access` 用於宣告要注入的同層代理程式。同一應用程式內的處理程序會共用其私有服務命名空間，
這並不會在這些同層處理程序之間建立作業系統層級的隔離或逐方法的授權控管。

#### 傳輸層（Transports） {#transports}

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

設定 `transports.http.port` 或 `.websocket.port`，即可從這個特定處理程序透過對應通訊協定公開 Netron。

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

`auto` 策略會使用 `titan-pm` 自動擴展器——協調器會依據目標值增減背景工作處理程序（worker）。
`fixed` 則不論負載多寡，皆維持所宣告的 `instances` 數量。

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

`auth: false` 會明確停用驗證；若省略則會繼承應用程式的驗證設定。

### `OmnitronAppConfig` — 宣告式基礎設施（個別應用程式的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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

| 欄位              | 型別                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不會讀取 `dedicated`；每個應用程式都會在堆疊的共用 PostgreSQL 容器中取得各自的資料庫） |
| `redis`           | `boolean \| { prefix?, dedicated? }`（不會讀取 `dedicated`；每個應用程式會透過指派的 DB 索引共用堆疊的 Redis 容器）        |
| `s3`              | `boolean \| { bucket?, quota? }`                                                                                          |
| `services`        | `{ discovery?, notifications?, pricing? }`                                                                                |
| `infrastructure`  | `Record<string, IServiceRequirement>` — 自訂容器                                                                          |

`services` 用於啟用由背景服務為您接線的共用功能，而非由其佈建的基礎設施：

| 旗標            | 接線內容 |
| --------------- | -------- |
| `discovery`     | 向服務探索（service discovery）註冊應用程式 |
| `notifications` | 將應用程式連線至通知專用的 Redis 資料庫 |
| `pricing`       | 注入 `pricingRedis` —— 包含主機、連接埠、密碼以及**定價應用程式自身的 Redis 資料庫索引** —— 讓此應用程式能直接從來源讀取價格資料，而不必透過 RPC 請求 |

`pricing` 是相當值得留意的功能：它在設計上即為跨應用程式使用，
資料庫索引是由背景服務動態分配而非由您手動指定，且沒有其他機制能讓一個應用程式連線至另一個應用程式的 Redis。

Omnitron 會讀取這些設定、佈建缺少的基礎設施，並在啟動時將解析後的環境變數
（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入應用程式中。
應用程式完全不需要將基礎設施位址寫死在程式碼內。

→ 完整參考：[基礎設施](./infrastructure.md)。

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

處理程序層級的掛鉤會覆寫應用程式層級的掛鉤。建議使用 `beforeStart` 進行結構描述（schema）完整性檢查、
使用 `afterStart` 預熱快取，並使用 `onHealthCheck` 將自訂檢查公開給健康狀態探測器。
請回傳具名的 `checks` 以及具可執行性的 `message` 值：諸如 `details` 等任意欄位並不屬於處理程序健康狀態合約的一部分。
背景服務會為 CLI 與 Console 保留檢查名稱與訊息。請參閱[網域就緒狀態](./diagnostics.md#domain-readiness)。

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

## Daemon 設定 — `IDaemonConfig`（非專案設定） {#daemon-config--idaemonconfig-not-project-config}

Daemon 自身的設定——包含路徑、連接埠、角色、叢集、密鑰與健康檢查監控——**不會**放在 `omnitron.config.ts` 中。預設值已內建於程式中（請參閱 [Daemon / 設定預設值](./daemon.md#daemon-configuration)）。請將支援的執行個體原則永久保存於 `~/.omnitron/config.json`（或所選定的 `OMNITRON_HOME`）。CLI 旗標與環境變數僅會覆寫其明確公開的設定項目。這些屬於啟動時設定，而非執行期間的即時變更。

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### 資料庫備份原則 {#database-backup-policy}

將此欄位合併至 daemon 現有的 `config.json` 中，並保留其餘設定與私密檔案權限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

此數值為以毫秒為單位的正整數，最大值為 `86400000`（24 小時）。若省略此設定，預設為 30 分鐘。相同的時間預算涵蓋每一項本機或 Docker PostgreSQL 傾印與還原作業，包含串流、壓縮及持久性檔案發佈。無效的數值會在備份 RPC 與排程啟用前拒絕啟動。S3 物件傳輸與 Tor 封存檔不使用此設定。

請透過計畫性重啟或經審核的[後端替換](./backend-handoff.md)來載入變更後的原則。使用 `omnitron backup schedules --json` 讀取生效的 `databaseTimeoutMs` 與最近一次排程執行結果。此期限包含寫入持續增長之封存檔所花費的時間。逾時發生時，診斷資訊會回報當時所處的階段與已處理的封存檔位元組數。對於 gzip 傾印檔而言，此計數為壓縮後的位元組數；PostgreSQL 則會另外回報未壓縮的傳輸進度。提高時間預算時，請確認儲存空間足以容納整個封存檔。還原作業逾時前已套用的 SQL 可能會留在資料庫中。請參閱[備份與還原](./cli.md#backups)。

#### 從排程傾印中排除本機資料庫 {#scheduled-database-exclusions}

0.4.13 原始碼在 daemon 的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。請將其設為精確的 `project/stack/database` 目標清單。以 `project/stack` 命名的項目會涵蓋此主機上該堆疊中的所有 PostgreSQL 資料庫。例如，開發人員可以排除可重建的快取與暫存環境，同時讓現有的每小時排程繼續保護其他資料庫。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

若省略此欄位或設為空清單，則會包含所有符合條件的資料庫。Daemon 會在啟動時將此原則套用至排程的 `all`、`full` 與單一資料庫執行回合。控制平面、daemon 狀態及其他資源備份仍維持其原本的範圍。在經審核的重啟或後端替換之後，`omnitron backup schedules --json` 會顯示已載入的排除項目、其涵蓋的可連線資料庫，以及每次執行回合所記錄的排除項目。手動備份與還原仍會使用所記錄的資料庫來源。排程輪替會保留屬於已排除資料庫的封存檔；當較舊封存檔所記錄的來源可能符合排除條件時，亦會予以保留。其他資料庫則維持正常的輪替機制。

## 執行時期 DTO（由 RPC 回傳） {#runtime-dtos-returned-by-rpc}

這些資料結構會出現在 `omnitron status` 的 JSON 輸出以及網頁應用程式資料中。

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

### `AggregatedMetricsDto`、`AggregatedHealthDto`、`LogEntryDto`、`AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

定義於 `src/config/types.ts` —— 確切的欄位結構請參閱該檔案。CLI 與網頁應用程式會透過具備型別定義的 `DaemonClient` 直接使用這些 DTO。

## 驗證 {#validation}

`defineSystem()` 會在模組載入時同步進行驗證：

| 檢查項目 | 擲出例外 |
| --------------------------------------------- | ----------------------------------------------- |
| 缺少 `name` 或非字串型別 | `DefineSystemError` |
| `processes` 為空 | `DefineSystemError('At least one process must be defined')` |
| 處理程序缺少 `name` | `DefineSystemError('Every process must have a name')` |
| 處理程序缺少 `module` | `DefineSystemError('Process X must have a module path')` |
| 重複的處理程序名稱 | `DefineSystemError('Duplicate process name X')` |
| HTTP 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid WebSocket port N')` |

無效的設定會在 `import('bootstrap.js')` 時失敗——daemon 會顯示該錯誤並將應用程式標記為 `errored`。

## 載入器行為 {#loader-behaviour}

當 CLI 執行時，`loader.ts` 會從目前工作目錄（CWD）向上自動偵測 `omnitron.config.ts`。解析順序如下：

1. `omnitron up` 上明確指定的 `--config <path>`。
2. 目前工作目錄（CWD）中的 `omnitron.config.ts`。
3. 沿父目錄向上遍歷至檔案系統根目錄尋找 `omnitron.config.ts`。

`IEcosystemAppEntry` 上的 `cwd` 會自動標記為宣告該應用程式之設定檔所在的目錄——應用程式項目中的相對路徑會相對於專案根目錄解析，而非 daemon 的工作目錄。通常不需要手動覆寫。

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
  - `nginx/` — 閘道器設定（由 ecosystem.gateway 參照）
- `package.json`
:::

## 反模式 {#anti-patterns}

- **將密鑰放入 `omnitron.config.ts`。** 此檔案會被提交至版本控制。請使用 `omnitron secret set` 並在應用程式內部透過 `process.env` 讀取。
- **在同一個應用程式上混用 `bootstrap` 與 `script`。** 請擇一使用：新程式碼使用 `bootstrap`，僅針對舊版傳統應用程式使用 `script`。
- **在各堆疊間寫死連接埠號。** 請使用 `portOffsets`，讓 dev 與 staging 環境能共存於同一台主機。
- **設定 `instances > 1` 卻未設定 `topology.expose`。** 若沒有 `expose`，集區背景工作執行緒對同層執行個體而言將是不可見的。請補上該設定，或移除集區設定。
- **到處都設定 `critical: true`。** 如此一來任何一次當機都會導致整個 daemon 停止運作。請將 `critical` 保留給唯一一個缺席即會使整個部署失效的應用程式。
- **手動編輯 `config/default.json` 來新增基礎設施**，而非使用 `OmnitronAppConfig`。其結構定義會經過驗證——宣告式設定才是正確的做法。

## 互動式 SSH 原則 {#interactive-ssh-policy}

以程式化方式建構或啟動 daemon（`DaemonStartOptions`）時，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 與 `disconnectTimeoutMs`。系統不會從 `omnitron.config.ts` 讀取這些設定。請參閱 [SSH 原則表與預設值](./terminal.md#session-lifetime-and-limits)。

## 檔案工作區匯出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用於依節點設定管理員的檔案存取權限；它並非專案生態系設定。若省略此設定，系統會在 daemon 作業系統權限範圍內公開 `/` 檔案系統。設定 `enabled: false` 或 `roots: []` 可停用匯出。明確指定的 `roots` 陣列會以 `{ id, label, path, readOnly? }` 項目取代預設值。設定範例與邊界說明請參閱[檔案工作區](./files.md#configure-access-per-node)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 這些設定所驅動的運作機制
- [Daemon](./daemon.md) — Daemon 自身設定與生命週期
- [協調器](./orchestrator.md) — `defineSystem` 在啟動時的轉換結果
- [基礎設施](./infrastructure.md) — `OmnitronAppConfig` 深入解析
- [CLI](./cli.md) — 讀取此設定的命令
