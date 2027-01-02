---
sidebar_position: 7
id: "zh-tw/omnitron/configuration"
slug: "/zh-tw/docs/omnitron/configuration"
title: "設定"
description: "omnitron.config.ts、defineEcosystem() 與 defineSystem() 的完整欄位說明。"
locale: "zh-tw"
canonicalId: "omnitron/configuration"
canonicalSha256: "ac354c24f860d744"
---

# 設定 {#configuration}

一個儲存庫即為一個[包含多個堆疊的專案](./projects.md)。根目錄設定用於定義共用的應用程式；額外的設定檔可貢獻具名堆疊，而無需建立額外的專案。

Omnitron 由兩個檔案驅動：

| 檔案 | 用途 | 匯入 |
| ---- | ---- | ---- |
| `omnitron.config.ts`（儲存庫根目錄） | **生態系統（Ecosystem）** — 包含哪些應用程式、堆疊與基礎設施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（個別應用程式） | **系統（System）** — 應用程式執行的程序 | `defineSystem({ ... })` |

生態系統設定會以 `default` 匯出資料物件或工廠函式；啟動引導檔（bootstrap）則匯出其系統定義。生態系統載入器會依序在所選的專案目錄中尋找 `omnitron.config.ts`、`.js` 與 `.mjs`。您也可以透過 `loadEcosystemConfigFile` 指定明確的設定檔。守護程序（daemon）會在啟動時讀取每個應用程式的啟動引導檔。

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

當省略監督器（supervisor）、監控（monitoring）與日誌（logging）設定區段時，將使用各自的預設值。

### 工廠函式與即時設定讀取 {#factories-and-fresh-configuration-reads}

非同步工廠函式可將建置輸入與執行時期密鑰（secrets）分離：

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

`runtime` 為預設階段。一般發佈建置器會傳入 `release`；它不需要讀取範例中的權杖（token）。範例中所選取的應用程式仍必須宣告啟動引導檔（bootstrap）、指令碼（script）或精確的發佈參照。建置輸入與匯入的註冊項目會參與[來源准入（source admission）](./releases.md)。

每次讀取都會在全新的短生命週期程序中，評估實際檔案及其完整的原生匯入圖（import graph）。變更間接匯入（transitive import）的模組會在下次重新載入時生效；不會保留先前選取時殘留的 ESM 或 CommonJS 快取。TypeScript、`import.meta.url`、`createRequire`、呼叫端的工作目錄與目前的環境變數皆維持其正常語意。相對的應用程式路徑隨後會以設定檔目錄為基準進行定位；若明確指定絕對路徑的 `cwd`，則會保留該路徑。

工廠函式應回傳純粹的宣告式物件、陣列與有限的基本型別值（primitive values）。可選的 `undefined` 值會被保留。回傳結果中的函式、存取器（accessors）、類別執行個體、循環參照（cycles）、symbol 與 bigint 值將會被拒絕，而不會遭到靜默移除或強制轉型。請將可執行的生命週期勾點（lifecycle hooks）放在 `defineSystem` 中，而非生態系統的回傳結果裡。工廠函式不得啟動服務或依賴修改控制器的 `process.env`：其程序會在讀取完成後結束。設定檔仍屬於具備檔案系統與網路存取權限的受信任可執行程式碼；此隔離機制控制的是資料新鮮度與生命週期，而非權限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 預設為 60 秒，並接受最高達 10 分鐘的正數值。定義檔與生態系統的讀取採用相同的子程序生命週期：呼叫端會等待結果與程序結束、逾時截止時間會終止讀取程序，且父程序斷線時會結束擱置中的非同步讀取。輸出為私有且上限為 1 MiB；回傳資料的上限為 16 MiB。失敗時會保留長度受限且已遮蔽憑證資訊的原因與根因。匯入期間的輸出不會污染 CLI 的 JSON 輸出。

### 頂層欄位 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 欄位          | 型別                                                       | 必填 | 預設值                              |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | 連接埠 `8080`，映像檔 `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo（在 `defineEcosystem` 中為選填，解析後的 `IEcosystemConfig` 會自動填入） |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 秒 / 5 秒（在 `defineEcosystem` 中為選填，解析後的 `IEcosystemConfig` 會自動填入） |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 天（在 `defineEcosystem` 中為選填，解析後的 `IEcosystemConfig` 會自動填入） |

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

| 欄位           | 用途                                                                   |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | 唯一的應用程式 ID — 供所有 CLI 指令使用                                 |
| `bootstrap`     | 原始碼或編譯後的啟動引導檔路徑，相對於 `cwd` 或為絕對路徑                |
| `script`        | 傳統 `main.ts` 的路徑（舊版單一程序應用程式）                 |
| `enabled`       | 設為 `false` 時會在 `startAll` 期間略過                                          |
| `critical`      | 當崩潰次數超過 `maxRestarts` 時會導致**守護程序（daemon）**停止                   |
| `dependsOn`     | 在啟動此應用程式前，等待所列出的應用程式回報健康狀態            |
| `env`           | 覆寫並合併至程序環境變數的應用程式層級環境變數                                    |
| `cwd`           | 相對路徑的基準目錄；會自動設定為設定檔所在的目錄          |
| `restartPolicy` | 針對個別應用程式覆寫生態系統的 `supervision` 設定（包含 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom`   | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用於匯入已驗證的生產者發佈成品（release artifact） |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 以發佈成品為基礎的應用程式之編譯進入點、僅限請求驗證進入點與已安裝的邊界根目錄 |
| `startupTimeout`| 就緒交握（ready handshake）的最長等待毫秒數，逾時即視為失敗（預設值：啟動引導子程序為 `60_000` ms，傳統 `script` 應用程式為 `30_000` ms） |
| `watch`         | 開發模式檔案監看：字串代表目錄；完整設定物件；或設為 `false` 停用        |
| `staticCheckoutFiles` | 符合僅限 checkout 執行 `omnitron sdk reattest` 資格的傳統 `watch: false` 應用程式上，相對於 `cwd` 的確切追蹤靜態瀏覽器資產（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`） |

每個生態系統項目描述一個應用程式。請使用 `processes[].instances` 在個別 `defineSystem` 程序項目上宣告複本數量；傳統的 `script` 項目則會啟動單一程序。沒有應用程式層級的 `instances` 覆寫設定。現有設定中的非單位倍數會在生命週期變更前遭到拒絕，而不會靜默啟動少於要求數量的程序。執行時期的程序池（pool）縮放請使用 `omnitron scale <app> <count> --process <pool>`，且此操作不會重寫已宣告的拓撲結構。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1 至 16 個名稱不重複的檢查項目。`intervalMs`（1–300 秒，預設 5 秒）限制結果的重複使用間隔；`timeoutMs`（100 ms–10 秒，預設 3 秒）限制每次 HTTP 檢查的逾時時間。HTTP 探測器（probes）會宣告 `url`、可選的成功狀態碼 `expectedStatus`，以及可選的 `expect`（包含 1–16 個精確的 JSON 純量欄位）。每個傳統應用程式的心跳（heartbeat）探測器會宣告相對於 `cwd` 的 `file` 與 `maxAgeMs`（1 秒–24 小時），並可將多項領域檢查整合至該報告中。啟動引導應用程式則透過 `hooks.onHealthCheck` 回報已完成的工作。請參閱[就緒與心跳範例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

檔案系統監看器會比對完整的路徑區段：`['test']` 會排除名為 test 的目錄；`['test/**']` 並不是 glob 模式，也不會符合任何區段。預設排除項目包含 `node_modules`、`dist`、`.git` 與測試目錄。啟動（bootstrap）原始碼變更會使用編譯器的匯入圖（import graph），包含工作區函式庫。關於兩種監看器模式，請參閱[開發指南](./recipes.md)。

監看是共用擁有者（shared owner）中的應用程式原則。已安裝的發行版本會同時排除於監看器與原始碼編譯之外，即使其他應用程式處於開發模式亦然。其 `releaseRoot` 標記了已安裝的執行邊界；啟動收據與完整性檢查仍會驗證其檔案。請勿將 `releaseRoot` 加入原始碼項目中以繞過發行準入（release admission）。

`watch: false` 會抑制原始碼項目的自動重建與重啟；明確執行的重啟仍會編譯其目前的 TypeScript 原始碼。停用監看會等待監看器處置完成，並取消排隊中的自動重啟。重新啟用時，則會協調在停用期間所做的變更，無需再次編輯檔案。

若應用程式在重啟作業已經正在停止它時遭到明確重新定義，先前的重啟請求將會被取消，包含定義完全相同的重新定義。該應用程式會維持在目前的定義下並處於停止狀態；請檢視它並明確啟動它。當應用程式定義未變更時，僅停用全域監看仍會讓已獲准的重啟完成。

停止並恢復已安裝的堆疊會保留其已驗證的發行版本，獨立於此監看原則之外。這些保證需要已更新的執行擁有者；僅更新控制器無法變更早已載入至較舊擁有者中的監看器。

### `IStackConfig` {#istackconfig}

堆疊會在專案內劃定一個環境的範圍。開機啟動與自動復原會獨立核准已啟用的堆疊：本機 Docker 是否可用不會阻擋遠端掛載或使用外部基礎設施的堆疊。佈建失敗會維持附著於受影響的堆疊，並以一至十五分鐘的指數退避自行重試。正在執行中與降級的堆疊會維持在應用程式監督之下；復原作業不會對其進行整批重啟。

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

| 欄位              | 效果                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — 單一主機；`remote` — 單一遠端主機；`cluster` — 多節點                     |
| `infrastructureOwnership` | `stack`（預設）擁有佈建與遷移權限；`controller` 為產生的非擁有節點配置；`external` 使用明確設定的現有服務 |
| `managedOrigin`   | `controller` 配置所需的來源專案／堆疊繫結；絕不會從專案基底名稱推斷                  |
| `watch`           | 對於受管理的原始碼應用程式預設為 `true`；必要時可明確停用                           |
| `nodes`           | 用於 `remote`/`cluster`：`IStackNode` 參與者清單                                    |
| `infrastructure`  | 依堆疊覆寫生態系統的 `infrastructure`                                               |
| `settings`        | 容器前綴、連接埠偏移量、環境變數、記錄層級                                           |
| `apps`            | `'all'` 或明確清單 — 指定哪些生態系統應用程式在此堆疊中執行                         |
| `portRange`       | 在此範圍內為堆疊服務自動配置連接埠                                                  |
| `serviceOverrides`| 依服務覆寫已宣告的基礎設施（例如指向外部主機等）                                    |
| `capacity`        | 選用的 `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`、選用的 `monthlyCostPerHost`），供 `omnitron topology capacity` 與滾動部署暫停準入使用 |
| `release`         | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff`| 接收端本機已驗證的發行安裝指標（絕不透過交接 RPC 傳遞）                           |

非擁有模式僅適用於本機應用程式配置。它們會保留明確的應用程式連線設定、拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略可能屬於其他堆疊的生態系統基礎設施預設值。需求探索不會授權節點建立替代服務或執行其遷移。請參閱[基礎設施所有權](./infrastructure.md#infrastructure-ownership)。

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

每個遠端節點都會執行各自的 omnitron 守護程式（通常作為 **slave**）。Master 守護程式會透過 `OmnitronSync` 服務協調狀態複寫。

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

連接埠偏移量可讓您在同一台主機上並排執行 `dev` 與 `staging` 堆疊：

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

| 策略            | 行為                                                               |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | 僅重啟當機的應用程式；其餘應用程式繼續執行                         |
| `one_for_all`   | 當任一應用程式當機時重啟所有應用程式（原子性堆疊重啟）             |
| `rest_for_one`  | 重啟當機的應用程式 + 在其之後啟動的每一個應用程式（級聯修復）       |

預設值：`one_for_one` / `5` 次重啟 / `60 000` 毫秒時間視窗 / 指數退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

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
| `healthCheck.timeout`     | 每次探測的逾時期限（預設 5 秒）                 |
| `metrics.interval`        | 取樣頻率（預設 5 秒）                           |
| `metrics.historyMaxAge`   | 持久化歷史記錄保存期間（預設為 `7d`）；Titan 會驗證該期間。在具備虛擬 `storageRoots` 的受管理 master 上，`ControllerMetricsStorage` 會保護主機保留空間並調整封存頻率（[可觀測性](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention`       | 舊版數值設定；不會控制持久化儲存區              |
| `alertSink`               | 選用的 Netron 遞送目標 `{ app, service, method, host? }`，用於守護程式警示 |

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

`maxSize` 與 `maxFiles` 會限制磁碟上輪替的**檔案**大小與數量。`databaseRetentionDays` 則會限制**資料表** — 這是另一種具有不同失敗模式的儲存區，在這個設定存在之前，資料表完全沒有上限：開發主機上的 `logs` 曾膨脹到 13 GB。兩週的時間長度足以調查週末發生的事件，同時也足夠短，能讓該資料表不再成為磁碟上最大的項目。

保留機制會刪除資料列，但不會縮小檔案大小。Postgres 會將釋放的頁面保留在資料表內部並重複使用，因此曾經很大的資料表在磁碟上仍會維持很大的體積 — `doctor` 會將此狀況另外回報為 `db.bloated`，並提示您使用 `VACUUM FULL` 或 `pg_repack` 回收空間。若 `logs` 資料表遠大於其現存資料列數量，即表示保留機制運作正常，只是空間尚未歸還給作業系統。

當接收到的設定中缺少此鍵值時，守護程式會將保留機制設為**關閉** — 若在收集器內部選用錯誤的預設值，可能會刪除沒人要求刪除的歷史記錄。以正常方式載入的設定會帶入上述預設值；手動組裝的設定則不會。

依應用程式覆寫的設定位於 `IAppDefinition.observability.logging`（請參閱下方的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

設定後，Omnitron 會為每個堆疊佈建一個 OpenResty/Lua 閘道容器 — 提供反向代理、維護模式（由 Redis 驅動）、速率限制以及未來的 PoW 驗證碼。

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
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name`           | `string`                                                                                                                            |    ✓     |
| `version`        | `string`                                                                                                                            |    ✓     |
| `processes`      | `IProcessEntry[]` — 必須包含 ≥ 1 個項目                                                                                                |    ✓     |
| `requires`       | `IAppRequirements` *（已棄用；請改用 `config/default.json` 中的 `omnitronConfig.infrastructure`）*                                    |          |
| `auth`           | 應用程式層級驗證管理員 / JWT 組態                                                                                                 |          |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |          |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |          |
| `hooks`          | `beforeCreate`、`afterCreate`、`beforeStart`、`afterStart`、`beforeStop`、`afterStop`、`onHealthCheck`                              |          |
| `omnitronConfig` | `OmnitronAppConfig` — 宣告式基礎設施（database、redis、s3、自訂服務）                                                      |          |
| `env`            | `Record<string, string>`                                                                                                            |          |
| `cwd`            | `string`                                                                                                                            |          |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |          |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每個項目都會成為一個 fork（或當 `instances > 1` 時成為由 N 個 fork 組成的集區）。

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

- `expose: true` — Omnitron 會自動探索此程序的 `@Service` 中繼資料，並在應用程式的私人 Netron 環境中註冊代理（proxy）。集區使用負載平衡分派；單例（singleton）則跟隨其目前的子程序。
- `access: [...]` — 此程序所需的 Netron 服務名稱清單。Bootstrap 會將代理注入至 DI 中的 `createToken('topology:{ServiceName}')`。

服務名稱會在單一應用程式啟動範圍內解析。另一個專案或 stack 中的相同名稱彼此獨立；同一應用程式內若有重複的提供者，將導致啟動失敗。請參閱[應用程式服務隔離](./topology.md#application-service-isolation)。

`access` 宣告所注入的同層代理（sibling proxy）。同一應用程式中的程序共用其私人服務命名空間。它不會在這些同層程序之間建立作業系統層級的隔離或逐方法授權。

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

設定 `transports.http.port` 或 `.websocket.port`，即可透過這些通訊協定從此特定程序公開 Netron。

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

`auto` 策略使用 `titan-pm` 自動擴展器 — 協調器會依據目標值新增或移除 worker（省略時預設為 `maxInstances: instances * 4`、`targetCPU: 70`、`targetMemory: 80`、`queueThreshold: 10` 及 `cooldownPeriod: 30_000`）。`fixed` 則無論負載如何，皆維持所宣告的 `instances` 數量。

#### 逐程序驗證 {#per-process-auth}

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

`auth: false` 會明確停用；若省略則繼承應用程式的驗證設定。

### `OmnitronAppConfig` — 宣告式基礎設施（各應用程式的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

位於 `config/default.json` 中的 `omnitron` 鍵之下（而非 `bootstrap.ts` 中）：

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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不會讀取 `dedicated`；每個應用程式都會在 stack 的共用 PostgreSQL 容器中取得各自的資料庫） |
| `redis`           | `boolean \| { prefix?, dedicated? }`（不會讀取 `dedicated`；每個應用程式皆共用 stack 的 Redis 容器，並分配一個 DB 索引） |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — 自訂容器     |

`services` 用於啟用由守護程序（daemon）為您接線的共用功能，而非由其佈建的基礎設施：

| 旗標 | 接線內容 |
| ---- | ------------- |
| `discovery` | 向服務探索註冊應用程式 |
| `notifications` | 將應用程式連線至 notifications Redis 資料庫 |
| `pricing` | 注入 `pricingRedis` — 主機、連接埠、密碼與 **pricing 應用程式自己的 Redis 資料庫索引** — 讓此應用程式可直接從來源讀取價格資料，而不必透過 RPC 請求 |

`pricing` 是值得注意的項目：它在設計上就是跨應用程式的，資料庫索引由守護程序配置而非由您手動填寫，且除此之外沒有其他機制能讓應用程式取得連往另一個應用程式 Redis 的連線。

Omnitron 會讀取這些設定、佈建缺少的基礎設施，並在啟動時將解析後的環境變數（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入應用程式。應用程式永遠不需要寫死基礎設施位址。

→ 完整參考：[基礎設施](./infrastructure.md)。

### 生命週期掛鉤 {#lifecycle-hooks}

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

程序層級的掛鉤會覆寫應用程式層級的掛鉤。對於類別模組項目（包含具名匯出），`afterCreate(app, RootModule)` 會接收傳遞給 `Application.create` 的確切已載入 `ModuleConstructor`，使 worker 本機繫結與 [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) 共用相同的類別識別，而不會產生雙重打包（double-bundle）不相符的問題（工廠或命名空間備援模式則不適用；現有的單一引數 `afterCreate(app)` 掛鉤仍保持相容）。請使用 `beforeStart` 進行結構描述（schema）健全性檢查；在單一執行個體程序上使用 `prepare`（搭配 `activation: 'after-ready'`，取代 `afterStart`），以將啟用動作閘控在已驗證的 worker 與探測（probe）就緒狀態之後（當任一程序宣告 `activation` 時，預設的 `shutdown.timeout` 會變為 `15_000` ms / `PREPARED_SHUTDOWN_MS`）；使用 `afterStart` 進行快取預熱；使用 `onHealthCheck` 向健康探測回報自訂檢查。請傳回具名的 `checks` 以及可採取行動的 `message` 值：`details` 等任意欄位不屬於程序健康契約的一部分。守護程序會為 CLI 與 Console 保留檢查名稱與訊息。請參閱[網域就緒狀態](./diagnostics.md#domain-readiness)。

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

## 守護程序組態 — `IDaemonConfig`（非專案組態） {#daemon-config--idaemonconfig-not-project-config}

守護程序本身的組態 — 路徑、連接埠、角色、叢集、機密、健康監控器 — **並不在** `omnitron.config.ts` 中。預設值皆已內建（請參閱[守護程序 / 組態預設值](./daemon.md#daemon-configuration)）。請將支援的執行個體原則保留在 `~/.omnitron/config.json`（或所選的 `OMNITRON_HOME`）中。CLI 旗標與環境變數僅會覆寫其明確公開的設定。這些都是啟動時設定，而非即時變更。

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

另有三項執行個體層級設定儲存在 `SavedDaemonConfig`（`~/.omnitron/config.json`）中，而非 `IDaemonConfig` 本身：`webapp?: boolean`（是否自動啟動 Console 伺服器）、`releaseStore?: ReleaseStoreConfig`（相容 S3 的成品儲存區 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`），以及 `storageRoots?: StorageRootPolicy`（由 `omnitron storage roots` 儲存的執行個體本機檔案系統識別資訊，最初可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，絕不會合併至 RPC 可見的守護程序設定中，並且在以虛擬模式組態時，也會在受管理的 master 上啟用 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)）。

### 資料庫備份原則 {#database-backup-policy}

將此欄位合併至守護程序現有的 `config.json` 中，並保留其餘設定與私密檔案權限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

該值為正整數（單位為毫秒），上限為 `86400000`（24 小時）。若省略則採用 30 分鐘。相同的時間預算涵蓋每次本機或 Docker PostgreSQL 傾印與還原，包括串流、壓縮與持久性檔案發佈。無效的值會在備份 RPC 與排程可用之前拒絕啟動。S3 物件傳輸與 Tor 封存不使用此設定。

請透過計劃性重新啟動或經審核的[後端替換](./backend-handoff.md)來載入變更後的原則。使用 `omnitron backup schedules --json` 讀取有效的 `databaseTimeoutMs` 與最近一次排程執行結果。此期限包含寫入持續增長之封存檔的時間。逾時時，診斷資訊會回報所處階段與已處理的封存位元組數。對於 gzip 傾印，此計數為壓縮後的位元組數。PostgreSQL 會另外回報未壓縮的傳輸進度。增加時間預算時，請確認儲存空間足以容納整個封存檔。在還原逾時前已套用的 SQL 可能會留在資料庫中。請參閱[備份與還原](./cli.md#backups)。

#### 從排程傾印中排除本機資料庫 {#scheduled-database-exclusions}

0.4.13 版本在守護程序的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。請將其設為精確的 `project/stack/database` 目標清單。名為 `project/stack` 的項目會涵蓋此主機上該 stack 中的所有 PostgreSQL 資料庫。例如，開發人員可以排除可重建的快取與暫存環境，同時讓現有的每小時排程繼續保護其他資料庫。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略或空清單表示包含所有符合條件的資料庫。守護程序會在啟動時將此原則套用至排程的 `all`、`full` 及單一資料庫執行回合。控制平面、守護程序狀態與其他資源備份仍維持其正常範圍。在經過審核的重新啟動或後端替換之後，`omnitron backup schedules --json` 會顯示已載入的排除項目、其涵蓋的可連線資料庫，以及每個執行回合所記錄的排除項目。手動備份與還原仍會使用所記錄的資料庫來源。排程輪替會保留屬於已排除資料庫的封存檔；當較舊封存檔所記錄的來源可能符合排除條件時，亦會予以保留。其他資料庫則維持正常輪替。

## 執行時期 DTO（由 RPC 傳回） {#runtime-dtos-returned-by-rpc}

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

定義於 `src/config/types.ts` — 確切欄位結構請參閱該檔案（`AggregatedHealthDto.apps[name]` 亦包含選用的 `observedAt`）。CLI 與 webapp 會直接透過具型別的 `DaemonClient` 取用這些型別。

## 驗證 {#validation}

`defineSystem()` 會在載入模組時使用 `validateProcessTopology`（同時從 `@omnitron-dev/omnitron` 與 `@omnitron-dev/omnitron/config` 匯出）進行同步驗證：

| 檢查項目 | 擲出錯誤 |
| --------------------------------------------- | ----------------------------------------------- |
| 缺少 `name` 或非字串 | `DefineSystemError` |
| `processes` 為空 | `DefineSystemError('At least one process must be defined')` |
| 非純物件（non-plain）或不可列舉（non-enumerable）的行程描述子 | `DefineSystemError`（`validateProcessTopology`） |
| 行程缺少 `name` | `DefineSystemError('Every process must have a name')` |
| 行程缺少 `module` | `DefineSystemError('Process X must have a module path')` |
| 重複的行程名稱 | `DefineSystemError('Duplicate process name X')` |
| HTTP 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 連接埠非 1–65535 的整數 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| 在 `instances > 1` 時使用固定 HTTP/WS 連接埠，或繫結位址重疊（`0.0.0.0`、`[::]`、正規化 IPv6） | `DefineSystemError`（`validateProcessTopology`） |
| 無效的自動擴展邊界（必須符合 `2 <= instances <= maxInstances`） | `DefineSystemError`（`validateProcessTopology`） |
| `activation: 'after-ready'` 搭配 `instances > 1`、缺少 `hooks.prepare`，或與 `afterStart` 同時使用 | `DefineSystemError`（`validateProcessTopology`） |
| 在沒有 HTTP/WS 連接埠的行程上設定 `rateLimit`，或原則無法序列化 | `DefineSystemError`（`validateRateLimits`） |

無效的設定會在 `import('bootstrap.js')` 時失敗——守護行程會顯示該錯誤，並將應用程式標記為 `errored`。

## 載入器行為 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 會**直接在 `cwd` 內**檢查 `omnitron.config.ts`、`omnitron.config.js` 與 `omnitron.config.mjs`——它不會往上層目錄遍歷搜尋。執行 `omnitron up` 時，解析檢查順序如下：

1. 明確指定的 `--config <path>`。
2. 專案登錄檔中明確指定的 `--project <name>`。
3. 符合 `cwd` 的已登錄專案（`omnitron.config.ts` 直接位於 `cwd` 內）。
4. 第一個已登錄的專案，接著是 `loadEcosystemConfig(cwd)`。

儲存在專案目錄中 `omnitron.stacks.json` 的使用者自訂堆疊，會合併到 `omnitron.config.ts` 的宣告下方（名稱衝突時以 `config.stacks` 優先）。`@omnitron-dev/omnitron/config` 亦匯出 `createOmnitronConfigSchema(z)`（用於 `config/default.json` 中 `omnitron` 區塊的 Zod 驗證器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 與 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 會自動標記為宣告該應用程式的設定檔所在目錄——應用程式項目中的相對路徑會相對於專案根目錄解析，而非守護行程的工作目錄。通常很少需要手動覆寫。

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
  - `nginx/` — 閘道設定（由 ecosystem.gateway 參照）
- `package.json`
:::

## 反模式 {#anti-patterns}

- **將機密資訊放進 `omnitron.config.ts`。** 該檔案會提交至版本控制。請使用 `omnitron secret set`，並在應用程式內透過 `process.env` 讀取。
- **在同一個應用程式上混用 `bootstrap` 與 `script`。** 請擇一使用：新程式碼使用 `bootstrap`，僅在舊版傳統應用程式中使用 `script`。
- **跨堆疊寫死連接埠號碼。** 請使用 `portOffsets`，讓 dev / staging 環境能共存於同一台主機上。
- **設定 `instances > 1` 卻沒有 `topology.expose`。** 若沒有 `expose`，對同層元件而言，集區背景工作行程是不可見的。請補上 `expose` 或移除集區設定。
- **到處設定 `critical: true`。** 這會導致任何當機事件都拖垮守護行程。請將 `critical` 保留給真正缺少就會使整個部署失效的關鍵應用程式。
- **手動編輯 `config/default.json` 來新增基礎設施**，而非使用 `OmnitronAppConfig`。該結構描述會經過驗證——宣告式設定才是正確的做法。

## 互動式 SSH 原則 {#interactive-ssh-policy}

以程式化方式建構或啟動守護行程（`DaemonStartOptions`）時，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 與 `disconnectTimeoutMs`。這些設定不會從 `omnitron.config.ts` 讀取。請參閱 [SSH 原則表與預設值](./terminal.md#session-lifetime-and-limits)。

## 檔案工作區匯出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用於依節點設定管理員檔案存取權限；它並非專案生態系統設定。若省略此設定，則會在守護行程的作業系統權限範圍內公開 `/` 檔案系統。設定 `enabled: false` 或 `roots: []` 可停用匯出。明確指定的 `roots` 陣列會以 `{ id, label, path, readOnly?, protectedPaths? }` 項目取代預設值（每個根目錄最多支援 128 個相對於根目錄的受保護路徑）。設定範例與邊界限制請參閱[檔案工作區](./files.md#configure-access-per-node)。

## 延伸閱讀 {#see-also}

- [架構](./architecture.md) — 這些設定所驅動的內容
- [守護行程](./daemon.md) — 自身設定與生命週期
- [編排器](./orchestrator.md) — `defineSystem` 在啟動時的運作方式
- [基礎設施](./infrastructure.md) — `OmnitronAppConfig` 深入解析
- [CLI](./cli.md) — 讀取此設定的指令
