---
sidebar_position: 8
id: "zh-tw/omnitron/infrastructure"
slug: "/zh-tw/docs/omnitron/infrastructure"
title: "基礎架構"
description: "宣告式佈建 Postgres / Redis / S3 / 自訂容器。"
locale: "zh-tw"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# 基礎架構 {#infrastructure}

Omnitron 將基礎架構視為**應用程式的宣告式相依項目**。應用程式只需宣告它需要什麼（Postgres 資料庫、Redis 執行個體、自訂區塊鏈守護程序，或任何其他服務）。擁有該應用程式的堆疊會佈建缺少的服務、解析連線參數，並在應用程式啟動時將其注入。節點配置或外部管理的堆疊則會使用明確的連線設定，而不會重複佈建這些服務的另一個副本。

使用[拓樸工作區](./topology.md)來檢查配置位置與繫結。跨節點修復、資源感知配置與資料復原皆遵循[控制平面設計](./resilient-control-plane.md)；單純佈建容器並無法實現這些保證。

已針對 `apps/omnitron/src/infrastructure/` 驗證：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 協調器服務
- `service-resolver.ts` — 為每個堆疊挑選合適的提供者
- `container-runtime.ts` — Docker 提供者
- `stack-infra-manager.ts` — 單一堆疊的生命週期管理
- `server-registry.ts` — 裸機連線登錄檔
- `config-normalizer.ts` — 結構描述驗證
- `host-ingress.service.ts` — 共用主機 Ingress 生命週期
- `host-ingress-config.ts` — 主機閘道設定
- `infrastructure-gate.ts` — 就緒閘道（在相依項目健康之前阻擋應用程式啟動）
- `phantom-endpoint-janitor.ts` — 清理無效的解析結果
- `presets/` — 內建預設集（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供者執行時期合約
- `types.ts` — 公開型別
:::

## 兩層宣告 {#two-layers-of-declaration}

| 層級 | 宣告內容 | 位置 |
| ----- | ---------------- | ----- |
| **生態系統** | 整個專案存在哪些服務 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **應用程式** | 此特定應用程式需要什麼 | `config/default.json` → `omnitron: { ... }` |

生態系統層負責說明「我們在連接埠 5432 上執行 Postgres，並包含這些資料庫」；應用程式層則說明「我需要存取 `main` 資料庫，並使用這些環境變數」。解析器會將兩者串接起來。

## 基礎架構擁有權 {#infrastructure-ownership}

相依項目探索僅回答了應用程式需要什麼，但並未賦予每個節點佈建該相依項目或執行其遷移的權限。堆疊的 `infrastructureOwnership` 負責宣告這項責任：

| 模式 | 責任 |
| --- | --- |
| `stack`（預設） | 堆疊會將探索到的需求與基礎架構宣告合併，佈建服務並擁有其遷移作業 |
| `controller` | 產生的本機節點配置會使用控制器提供的連線設定來啟動應用程式；其 `managedOrigin` 會識別來源專案／堆疊 |
| `external` | 堆疊會針對明確設定的現有服務啟動應用程式；由外部操作人員負責佈建與遷移作業 |

產生的配置會同時包含這兩個欄位：

```typescript
stacks: {
  deployed: {
    type: 'local',
    apps: ['api'],
    infrastructureOwnership: 'controller',
    managedOrigin: { project: 'sample', stack: 'test' },
  },
}
```

控制器仍對來源堆疊的基礎架構負責。重新啟動其節點配置時，不得將應用程式需求重新解讀為新的 `sample/deployed` 容器、替換預設資料庫／Redis 端點或重新執行遷移。產生的配置會保留已解析的應用程式設定及其明確的來源繫結。這規範了 Omnitron 的佈建與遷移階段；應用程式自身擁有的啟動勾點仍遵循應用程式本身的設定，且必須遵守相同的擁有權原則。

非擁有模式僅適用於本機應用程式配置，不適用於控制器的遠端／叢集堆疊。這些模式會拒絕堆疊層級的基礎架構宣告與 `serviceOverrides`，並忽略屬於其他堆疊的生態系統預設值；請明確提供應用程式連線資訊。當只有部分相依項目為外部服務時，擁有權堆疊仍可使用個別服務的外部覆寫設定。擁有權診斷會區分這些情況與 Docker 守護程序無法使用的狀況。在透過適當檢查驗證端點可達性、憑證與結構描述之前，外部就緒狀態仍為**未知**；跳過佈建並不代表資料庫已就緒。

當堆疊轉為非擁有狀態時，擁有權重新整理會釋放過時的處理程序內監視器。它不會停止或移除容器、變更磁碟區或執行遷移。具有 `managedOrigin` 但沒有明確擁有權模式的舊版配置會採用預設拒絕（fail closed）直到完成遷移。較舊且未繫結的產生設定無法僅從名稱識別；它需要經過稽核的來源繫結與相容的執行時期。新的產生器不會回溯修復正在執行的節點。

使用 `--keep-infrastructure` 進行維護停止也會保留持久性的保留原則。經檢閱的保留啟動會重新檢查現有的原生資源，而不會進行佈建或重新執行設定與遷移。一般啟動與自動啟動無法繞過該原則。恢復保留的版本時，請遵循[保留啟動檢閱](./cli.md#restart-with-preserved-infrastructure)；僅當明確意欲進行這些變更時，才選擇另外檢閱的協調作業。

## 就緒狀態包含必要的服務設定 {#readiness-includes-required-service-setup}

執行中的容器、成功的原生健康狀況探測，以及已完成的服務設定，是三件各自獨立的事實。Omnitron 會保留這三項狀態。帶有 `postProvision` 的預設集必須順利完成，基礎架構才會轉為就緒狀態。PostgreSQL 資料庫建立與必要擴充套件，以及停用匿名存取的 MinIO 儲存桶建立，皆屬於必要設定。部分成功不允許堆疊回報為就緒；診斷資訊會指出失敗的宣告項目。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 來查看設定狀態與原因。Console 會在「Containers」與堆疊基礎架構中顯示相同的證據。Docker 健康狀況欄位仍維持原生探測結果；在失敗的設定旁，它仍可能顯示為 `healthy`。`pending` 表示設定尚未完成，`ready` 確認已觀察到的容器世代已完成設定，而 `failed` 則包含其失敗原因。缺少設定觀察結果代表**未經驗證**；較舊的守護程序或僅含原生資訊的清單無法證明設定已成功。當本機守護程序無法使用時，未指定範圍的 `infra status` 會標記為僅含原生資料。

若未指定 `--stack`，清查範圍會涵蓋這台機器。若指定 `--stack example/dev`，控制器會解析公開的專案與堆疊，接著依已註冊的擁有權標籤選取本機容器。對於遠端或叢集堆疊，結果會來自其節點。回報零個服務的節點會與未回報清查結果的節點分開識別。不完整的跨節點涵蓋範圍會傳回非零結束代碼，並保留有回應節點的資料列。若控制器無法解析所請求的堆疊，指令會回報失敗。

當原生健康狀況允許時，失敗的設定會以有上限的退避方式重試。這不會重新啟動原本健康的容器。新的容器身分、重新啟動時間或變更的設定宣告都會使先前的確認失效。後端交接會保留觀察結果；原生輪詢無法抹除失敗的設定。降級回較舊的後端後，它不會強制執行這些新的設定診斷。

自訂預設集勾點必須具備冪等性，且在任何必要步驟失敗時擲回錯誤。PostgreSQL 擴充套件必須存在於選取的映像檔中。即使是由較舊設定所建立的儲存桶，MinIO 設定重試也會將其還原為 `anonymous=none`。設定錯誤會使用 Titan 診斷資訊，並在限制文字長度前先對已知的服務憑證進行遮罩。基礎架構就緒結果並不證明應用程式結構描述遷移、外部服務或端對端應用程式健康狀況；這些項目各自擁有獨立的檢查機制。

原生迴歸檢查 `node test/runtime/preset-readiness.mjs dist`（建置後於 `apps/omnitron` 目錄下執行）需要已快取的 PostgreSQL 與 MinIO 預設集映像檔。它只會建立沒有網路與未發佈連接埠、具有受限 CPU／記憶體與記憶體支援資料的私人容器，並在之後移除這些確切的容器。

## 生態系統層 — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

```typescript
// omnitron.config.ts
export default defineEcosystem({
  // ...
  infrastructure: {
    services: {
      db:      { preset: 'postgres', config: { databases: { main: {}, ledger: {} } } },
      cache:   { preset: 'redis' },
      storage: { preset: 'minio', config: { buckets: ['uploads'] } },
      gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    },
  },
});
```

每個項目支援兩種形式：

- **預設集簡寫** — `{ preset: 'postgres', config?: {...} }`。預設集登錄檔會將其展開為完整的 `IServiceRequirement`。
- **完整需求** — 用於自訂服務的直接 `IServiceRequirement` 物件。

### 內建預設集 {#built-in-presets}

| 預設集 | 類型 | 預設連接埠 | 備註 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可設定擴充套件、資料庫、版本 |
| `redis` | cache | `6379` | 可設定 maxmemory 原則 |
| `minio` | storage | `9000` (API)、`9001` (console) | 儲存桶、配額、公開／私人 |
| `openresty` | gateway | `8080` | 掛載 `configDir`、支援熱重載 Lua |
| `tor` | daemon | 可設定 | 支援隱藏服務 |

預設集皆有版本控制：升級 omnitron 版本可能會變更預設集的預設值，但每個專案都會釘選自己的生態系統設定。

### 舊版結構 {#legacy-shape}

```typescript
infrastructure: {
  postgres:   { ... },
  redis:      { ... },
  minio:      { ... },
  gateway:    { ... },
  tor:        { ... },
  containers: { my-service: { ... } },
}
```

為了維持向下相容性，舊版結構目前仍可運作，但統一的 `services: { ... }` 對應表將是未來的標準形式。

## 應用程式層 — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

在每個應用程式的 `config/default.json` 中：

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

解析器會將此設定與生態系統層的宣告合併，並產生個別應用程式的環境變數注入結果。

### 布林值簡寫 {#shorthand-booleans}

| 宣告 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共用的 Postgres 中為此應用程式自動建立一個資料庫；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（預設集架構支援替代方案；目前僅內建 `postgres`） |
| `"redis": true` | 在共用的 Redis 容器中自動指派一個 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 共用 MinIO 上的預設儲存桶（除非透過 `image` / `docker.image` 釘選，否則會從隨附的 MinIO Dockerfile 建置） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 具名儲存桶與配額 |

`database.dedicated` 與 `redis.dedicated` 存在於 TypeScript 介面中以供未來相容，但解析器**不會讀取**它們 — 同一堆疊中的每個應用程式會共用同一個 PostgreSQL 容器（各自獨立的資料庫）以及同一個 Redis 容器（各自獨立的 DB 索引）。當應用程式需要隔離的伺服器時，請使用獨立的堆疊或明確的 `serviceOverrides.external` 主機。

### 自訂基礎架構 {#custom-infrastructure}

對於需要預設集以外基礎架構的應用程式，請在 `infrastructure: { <name>: {...} }` 下宣告完整的 `IServiceRequirement`。

## `IServiceRequirement` — 通用結構 {#iservicerequirement--the-universal-shape}

```typescript
interface IServiceRequirement {
  description?: string;
  type?: 'database' | 'cache' | 'daemon' | 'gateway' | 'storage' | 'sidecar' | 'tool';

  // Named ports this service exposes
  ports: Record<string, number>;

  // Env vars to inject INTO THE APP (not the service container)
  env: Record<string, string>;

  // Optional health check definition
  healthCheck?: IServiceHealthCheck;

  // Other services this service depends on
  dependsOn?: string[];

  // Secrets injected via ${secret:name} templates
  secrets?: Record<string, string | SecretRef>;

  // Docker provisioning (dev/test)
  docker?: IDockerServiceConfig;

  // Bare-metal provisioning (prod)
  bareMetal?: IBareMetalServiceConfig;

  version?:        string;
  networkMode?:    string;       // 'regtest' | 'testnet' | 'mainnet' | custom
  critical?:       boolean;      // default true; app blocks on this
  startupTimeout?: number;       // default 120 000
}
```

### 環境變數範本化 {#env-variable-templating}

`env` 的值支援三種範本預留位置：

| 範本 | 解析結果 |
| -------- | ----------- |
| `${host}` | 佈建程式解析的主機名稱／IP |
| `${port:<name>}` | 具名連接埠的已解析連接埠號 |
| `${secret:<name>}` | 執行時期已解密的密鑰值 |

範例：

```json
{
  "infrastructure": {
    "search": {
      "type": "daemon",
      "ports": { "http": 9200 },
      "env": {
        "SEARCH_URL":      "http://${host}:${port:http}",
        "SEARCH_API_KEY":  "${secret:searchApiKey}"
      },
      "docker": { "image": "elasticsearch:8.11.0" }
    }
  }
}
```

應用程式在啟動時會收到實際的 `SEARCH_URL=http://localhost:9200` 與 `SEARCH_API_KEY=<decrypted value>`。

### 網路模式 {#network-modes}

`networkMode` 讓單一宣告能依環境不同而採用不同的佈建方式：

```json
{
  "ledger-daemon": {
    "type": "daemon",
    "ports": { "rpc": 18443 },
    "env":   { "LEDGER_URL": "http://${host}:${port:rpc}" },
    "docker": {
      "variants": {
        "regtest": { "image": "ledger:latest", "command": ["--regtest"] },
        "testnet": { "image": "ledger:latest", "command": ["--testnet"] },
        "mainnet": { "image": "ledger:latest", "command": ["--mainnet"] }
      }
    }
  }
}
```

在堆疊層級或透過環境變數設定 `networkMode`；解析器會挑選相符的變體。

## 佈建流程 {#provisioning-flow}

```mermaid
sequenceDiagram
  participant A as App declaration
  participant E as Ecosystem config
  participant R as Resolver
  participant CR as Container runtime
  participant SR as Server registry
  participant G as Infrastructure gate
  participant App as App process

  A->>R: merge app + ecosystem declarations
  E->>R: stack-level overrides
  R->>R: pick provider per service (docker vs bare-metal)
  alt provider = docker
    R->>CR: provision container
    CR->>CR: pull image, create network, start container
    CR-->>R: ContainerState
  else provider = bare-metal
    R->>SR: connect to declared server
    SR-->>R: connection info
  end
  R->>R: build env map (resolve ${host} / ${port:name} / ${secret:name})
  R->>G: signal service ready
  G->>App: release start gate
  App->>App: receives env, connects to infrastructure
```

**基礎架構閘道**（`infrastructure-gate.ts`）會阻擋應用程式啟動，直到所有 `critical: true` 的服務皆處於健康狀態。非關鍵服務則採盡力而為方式處理。

## 堆疊層級覆寫 {#stack-level-overrides}

```typescript
stacks: {
  dev: {
    type: 'local',
    serviceOverrides: {
      // All apps using 'search' connect to a dev cluster:
      search: { external: { host: '10.0.1.5', ports: { http: 9200 } } },
    },
  },
  prod: {
    type: 'cluster',
    serviceOverrides: {
      // Use specific image in prod:
      search: { docker: { image: 'elasticsearch:8.11.0-secured' } },
    },
  },
}
```

`IServiceOverride` 結構：

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — 停用佈建，改為指向現有的伺服器。
- `docker: { ... }` — 覆寫 Docker 設定。
- `bareMetal: { ... }` — 覆寫裸機設定。
- `startupTimeout?: number` — 覆寫啟動就緒逾時上限（毫秒）。
- `disabled: true` — 針對此堆疊完全跳過此服務。

覆寫也可以使用 `<appName>/<serviceName>` 索引鍵來限定於特定應用程式範圍：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供者 {#docker-provider}

Docker 是 `dev` / `test` 堆疊的預設值。該提供者會：

1. 拉取映像檔（若本機尚無該映像檔）。
2. 若缺少容器網路則予以建立。
3. 使用宣告的連接埠 / 磁碟區 / 環境變數啟動容器。
4. 輪詢 Docker 的健康檢查，直到狀態健康（或達到 `startupTimeout`）。
5. 向解析器回報 `ContainerState`。

容器生命週期會持續進行協調（reconcile）——提供者會定期驗證已宣告的服務是否與執行中的容器相符。發生偏移的容器會被重新啟動；孤立的容器則會被移除。

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped'
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway'
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

請注意，`volumes` 是一個**對應表**（`name → path | spec`），而非陣列，且容器環境變數欄位為 `environment`（而非 `env`）。系統並未提供 `privileged` / `capabilities` 欄位。

### 容器資源限制 {#container-resource-limits}

`docker.resources` 會透過同一個配置器套用至服務容器與 Docker 應用程式：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

記憶體大小採用 Docker 的二進位單位。正值的 RAM 限制或保留量必須至少為 6 MiB；保留量不可超過非零的硬性限制。保留量屬於軟性目標，而非硬性上限。將記憶體或 CPU 設為零會移除該項限制，並不會設定置換空間（swap）。CPU 數值必須為有限、非負且能以 nano CPU 精確表示的值。共享記憶體大小設為零時將選用 Docker 的預設值。頂層 `docker.shmSize` 若有設定，將覆寫 `docker.resources.shmSize`。

驗證會在建立網路、磁碟區或容器之前執行。建立完成後，Omnitron 會檢查實際的 Docker `HostConfig`，包含 CPU 配額覆寫；僅有預期規格標籤並不足以證明限制已實際生效。相同的觀測結果也會參與基礎架構協調與交接接管（handoff adoption）。

**現有部署：** 早期版本可能會保留資源宣告而未將其傳遞給 Docker。現在協調機制會將這些容器（包含有狀態服務）回報為需要重新建立。請在維護時段前檢查規劃方案、具名磁碟區、映像檔釘選與實際限制。後端交接必須拒絕不相符的基礎架構，而非靜默接受；當需要重新建立時，預期會產生替換後的容器 ID。既有的具名磁碟區會被重複使用，但替換容器將會中斷服務。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

具名磁碟區會依需求建立，並在容器重新啟動後保留。繫結掛載（bind mount）則會原封不動地從主機路徑讀取資料。

## 裸機提供者 {#bare-metal-provider}

針對 `prod` 堆疊（或任何不希望使用 Docker 的環境），請宣告裸機佈建提示。這些設定會告訴 Omnitron 如何在目標主機上安裝 / 定位 / 驗證該服務：

```typescript
{
  type: 'database',
  ports: { tcp: 5432 },
  env: { DATABASE_URL: 'postgres://${secret:db_user}:${secret:db_pass}@${host}:${port:tcp}/main' },
  bareMetal: {
    systemdUnit:     'postgresql',
    dataDir:         '/var/lib/postgresql/data',
    validateCommand: 'pg_isready',
  },
  secrets: {
    db_user: { secret: 'db_user' },
    db_pass: { secret: 'db_pass' },
  },
}
```

對於非由您管理的外部主機，建議使用帶有 `external: { host, ports }` 的堆疊 `serviceOverride`（見下文）——這會停用佈建流程並僅建立連線設定。

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
  binaryRelease?: {
    name:        string;
    version:     string;
    executables: string[];
    archives:    Record<string, { url: string; sha256: string; directory?: string }>;
  };
  installCommand?:  string;   // install the service executable
  systemdUnit?:     string;   // systemd service name
  configFile?:      string;   // config path on the target machine
  configTemplate?:  string;   // template (uses ${...} syntax)
  dataDir?:         string;   // data dir; omnitron ensures it exists
  user?:            string;   // user to run the service as
  bindAddress?:     string;   // bind address for remote/cluster stacks
  validateCommand?: string;   // check whether the service is installed
  variants?:        Record<string, Partial<IBareMetalServiceConfig>>; // per networkMode
}
```

此處沒有服務探索層（沒有 `consul` / `k8s` 提供者）——裸機設定僅描述安裝方式與磁碟上的配置結構。即時的外部端點則是透過 `serviceOverrides.external` 進行串接。

### 追蹤主機套件 {#tracking-host-packages}

請在使用主機相依項目的裸機變體下宣告這些相依性。例如，使用系統 Tor 代理的服務可以追蹤該主機發行版的穩定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

選用的 HTTPS 套件庫會選擇其 `<VERSION_CODENAME>/main` 二進位套件通道。請在節點上搭配限定範圍的 `Signed-By` 金鑰進行設定。若未指定套件庫，主機的 APT 策略將會選擇候選版本。像 `Requires=tor@default.service` 這類 systemd 相依性僅用於排序服務啟動順序，並不帶有任何套件版本限制。

`omnitron infra inspect <project>/<stack>` 會讀取本機索引並回報已安裝版本、候選版本、套件鎖定（hold）與來源不符項目。管理員也可在 Console 的 **Stacks → Diagnose → Inspect hosts** 中檢視相同證據。堆疊佈建在解析版本前，會於非特權的私人 `0700` APT 狀態目錄中重新整理套件清單。預覽畫面會列出所有新增的遞移相依性。佈建流程會再次檢查選取結果，並拒絕移除、降級、變更其他已安裝套件或更動相依性集合的操作。套件維護者指令碼可能會重新啟動服務，因此請在維護時段內檢閱線上升級。套件檢查會在檢視與佈建時執行。若需要在部署之間進行更新，請在主機上設定排程修補維護。

對於以經驗證封存檔而非發行版套件形式交付的裸機服務，請宣告 `binaryRelease`（包含 `name`、`version`、`executables`，以及各架構的 `archives[arch]`，其中帶有 `url`、`sha256` 與選用的 `directory`）。佈建流程會使用主機的 Python 3.9+ 驗證器驗證封存檔摘要，並將可執行檔解壓縮至 `/opt/omnitron/binaries/<name>/<version>` 目錄下。

Docker 的 `tor` 預設設定具有獨立的套件生命週期。其 Alpine 3.24 進入點（entrypoint）會在啟動時從穩定分支解析 Tor，即使容器內已安裝該套件亦同。執行中的處理程序在重新啟動前會保留目前的二進位檔。請分別獨立檢視系統代理與 Onion 閘道器。

## 容器狀態 {#container-state}

`OmnitronInfra` RPC 服務會公開以下介面：

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheckDeclared?: boolean;
  healthCheck?: {
    completedAt:    string;
    exitCode:       number;
    startedAt?:     string;
    failingStreak?: number;
    retries?:       number;
    maxAgeMs?:      number;
  };
  startedAt?:  string;
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` 會印出此資訊。

僅當容器處於 `running` 狀態時，健康狀態才代表目前的 Docker 探測結果。已停止、已暫停或正在重新啟動的容器會回報其生命週期狀態與 `health: none`；Docker 在前一次執行時儲存的探測結果不會被重複用作目前的判定依據。只有在容器處於 `running` 狀態、`exitCode` 為安全整數，且奈秒精確度比較確認 `completedAt >= startedAt` 時，`IStackInfraStatus['services'][name]` 上才會填入 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）——即使發生在同一毫秒內，來自較早容器實例的探測也會被捨棄。`healthCheck` 是最近一次已完成原生探測的診斷中繼資料（不同於彙總的 `health`，且在尚未完成更新的探測期間，它在多次輪詢中可能會重複出現）。保留准入檢查與 `doctor`（`infra.health-probe`）會強制要求最新的原生探測：若目前 `(containerId, startedAt)` 的最近一次已完成探測遺失、過時（預設超過 60 秒或超過 `interval + timeout`）或失敗（`exitCode !== 0` 或 `failingStreak > 0`），僅有 Docker 的彙總 `healthy` 字串已不足以通過；保留前置檢查（preflight）會以 `probe-unverified` 阻擋作業。結束失敗、OOM 終止及其原因仍可在 `error` 中取得。相同的讀取結果會同步提供給 CLI、Console（**Not ready**）與拓撲檢視。

在本機 Docker 守護程式重新啟動後，若同層容器（sibling）在兩分鐘內重新啟動，因結束代碼 `255` 而退出的保留 `always`/`unless-stopped` 容器將會自動復原；而重新載入的檢出閘道器（checkout gateway）會對照替換的工作程序驗證其掛載樹與 Lua 位元組（請使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 來銜接較舊的後端）。

## 協調迴圈 {#reconcile-loop}

背景服務內部會定期執行協調器：

```mermaid
flowchart LR
  T((tick)) --> Read[Read declared services]
  Read --> List[List actual containers]
  List --> Diff[Diff declared vs actual]
  Diff --> Decide{action}
  Decide -- missing --> Create[Create + start]
  Decide -- stopped --> Start[Start it again]
  Decide -- changed-spec --> Recreate[Stop + remove + create]
  Decide -- unhealthy --> Confirm{Fresh failures + elapsed grace?}
  Confirm -- no --> Wait[Keep container and report reason]
  Confirm -- yes --> Delay{Recovery backoff elapsed?}
  Delay -- no --> Wait
  Delay -- yes --> Verify{Same incarnation still failing?}
  Verify -- no --> Wait
  Verify -- yes --> Rebuild[Remove + create under service lock]
  Decide -- restarting --> Yield[Yield to Docker]
  Decide -- ok --> NoOp[Skip]
  Create --> Update[Update state]
  Start --> Update
  Recreate --> Update
  Rebuild --> Update
```

協調器每 30 秒執行一次，也會依需求觸發執行（`omnitron infra up` /
`infra down`）。

### 套用變更後的宣告 {#applying-changed-declarations}

重新讀取專案設定後，啟動已停止或失敗的堆疊時，會再次解析目前的基礎設施宣告。本機管理員與接收節點會透過相同的佈建路徑套用此計畫。現有的觀察者（observer）會被重複使用；其首次宣告並非永久快取。啟動已在執行中的堆疊仍維持冪等性，不會部署設定變更。

變更映像檔、環境變數、掛載、指令或原生健康檢查時，會經過標準的規格協調流程。系統只會重新建立受影響的容器；未變更的服務則保留其原生識別碼。具名資料卷會維持原位。即使容器規格未變更，變更資料庫或儲存桶設定也會使先前的就緒狀態結果失效，必須重新完成必要設定並取得成功。替換容器可能會中斷受影響的服務：套用變更後的宣告前，請先規劃該次中斷並驗證資料／結構描述（schema）的相容性。

在取代先前的定義之前，系統會先完成候選方案的完整解析。先前的健康掃描、原生協調與端點清理會先排空。針對同一個堆疊同時進行的佈建、停止、擁有權重新整理或後端交接，不會靜默確認衝突的操作。重試失敗時會保留觀察者與已接受的預期狀態，以便進行診斷與後續重試。若解析無效，則會完整保留先前的定義。

移除宣告只會釋放其觀察者，**不會**刪除該容器或其資料。若要明確移除堆疊擁有的資源，仍需走一般的經審查停止路徑。僅限監控的擁有權重新整理也保持獨立：它無法變更保留容器的規格。

建置完成後，從 `apps/omnitron` 執行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可測試原生重新設定、冪等重試，以及搭配保留資料卷標記（volume sentinel）的經審查停止／啟動流程。此測試裝置會使用來自快取 `alpine:3.24` 的兩個隔離容器，不公開任何連接埠，並在驗證完成後僅移除其自身的容器與暫時資料卷。

### 已停止的容器又重新啟動 {#a-container-you-stopped-comes-back}

這是維運人員最先遇到的狀況，而且很容易誤判為其他問題。**任何已宣告但未在執行中的服務，都會在下一個週期內重新啟動** —— 在你停止它之後的 30 秒內，`docker stop` 看起來就像被還原了一樣。背景服務會記錄 `Service not running — auto-restarting`。

在嘗試對基礎設施重現服務中斷狀況前，建議先了解這一點：`docker stop sample-dev-redis` 的效果只會持續到下一個協調週期，而不會讓服務維持停止狀態。容器本身的 `RestartCount` 會維持為 `0`（這不是 Docker 執行的），但 `StartedAt` 會更新，這也是區分此機制與 Docker 重啟原則的方式。若要讓服務保持停止，請透過 `omnitron infra down` 停止它（這屬於已宣告的意圖，而非協調器需要修正的偏移），或是執行一個不受背景服務管理的一次性容器。

### 何時停止重試 {#when-it-stops-trying}

重啟失敗會進入指數退避（exponential backoff）：從 30 秒開始，每次加倍直到上限 15 分鐘。復原執行中但**不健康**的容器也會採用相同的延遲，並計入每一次重建嘗試，包括建立成功但新容器尚未轉為健康的狀況。`starting`、未知的健康狀態以及成功的建立呼叫皆不視為完成復原。唯有當執行中的容器被觀測為 `healthy`（或未宣告原生探測），且沒有失敗的必要設定時，才會清除延遲。退避狀態可在背景服務的診斷日誌中檢視。

不健康狀態的復原須同時符合下列所有條件：

- 針對相同的完整容器 ID 與 `StartedAt`，有不同次已完成且失敗的 Docker 探測；重複讀取同一份快取結果不計為另一次失敗。
- 自首次有效觀測到該不健康執行個體起算至少經過 60 秒，且在該期限或之後有新的失敗紀錄。
- 最後一次探測距離現在不超過 60 秒，且時間戳記不能在未來或早於目前容器的啟動時間。若缺少或無效的原生證據，系統會保留容器不予移除，並記錄等待復原的原因。
- 重試延遲已到期，且在移除前立即執行過一次全新的原生檢查。若容器已復原、已重啟或已被取代，則會取消該移除決定。

Docker 自身的 `restarting` 狀態交由其原生重啟原則處理。自動健康復原與一般佈建使用相同的個別容器變更鎖定，且兩者皆會在移交監控擁有權之前完成排空。僅有具備相符 Omnitron 配置標籤的確切原生 ID 才能被移除。探測指令的輸出不會包含在 `healthCheck` 中；其中繼資料僅包含完成時間與結束代碼，因此指令輸出不會透過此診斷欄位外洩。

後端交接會保留原生失敗證據與重試延遲。匯入較舊的快照會啟動新的確認視窗：歷史輪詢次數無法證明為不同次的失敗。回滾至較舊的後端會恢復該版本的復原原則，而不會保留較新版本的安全保證。

若要驗證 Docker 真實的探測時間戳記與經過的寬限時間，請在建置完成後從 `apps/omnitron` 執行 `node test/runtime/native-health-recovery.mjs dist`。該測試會在一個配置 0.25 CPU、32 MiB 記憶體、無網路、無連接埠與無資料卷的拋棄式容器中使用快取的 `alpine:3.24` 映像檔，觀察實際失敗與復原至少 60 秒，最後僅移除其自身的容器。

## 幽靈端點清理器 {#phantom-endpoint-janitor}

當應用程式當機或被移除時，狀態儲存區會留下過時的環境變數注入項目。幽靈清理器會掃描並清理這些項目：

- 僅被已移除應用程式參照的端點 → 標記為幽靈。
- 超過保留視窗期限的幽靈端點會從狀態儲存區中移除。
- 底層 Docker 容器除非有明確要求，否則不會被移除（維運人員可能需要保留資料）。

## 基礎設施中的機密資訊 {#secrets-in-infrastructure}

每個服務透過 `secrets` 宣告：

```json
{
  "secrets": {
    "db_password": { "secret": "production_db_password" },
    "api_key":     { "secret": "search_api_key" }
  },
  "env": {
    "DB_PASS": "${secret:db_password}",
    "API_KEY": "${secret:api_key}"
  }
}
```

冒號 `:` 前方的字串是在範本中使用的邏輯名稱；`{ secret: 'X' }` 則參照背景服務加密機密儲存區中的金鑰（`omnitron secret set X ...`）。機密資訊會在**注入當下**解析 —— 絕不會寫入磁碟。

## 個別服務的健康檢查 {#health-checks-per-service}

健康檢查是單一具區辨性的 `{ type, target }` 配對，而非一組巢狀的探測區塊：

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: {
    port: string;
    method: string;
    path?: string;
    auth?: { type?: 'digest' | 'basic'; user: string; password: string } | { type: 'cookie'; file: string };
    report?: string[];               // fields surfaced by `omnitron infra inspect`
    boundedProbe?: boolean;          // opt-in: exec curl budgeted inside Docker timeout
    requireResult?: boolean;         // requires boundedProbe + curl 8.4+ + jq
    probeNetrcFile?: string;         // absolute container path to read-only localhost netrc
    probeNetrcAuth?: 'basic' | 'digest';
  };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

共有四種探測類型 —— `http`、`tcp`、`command` 與 `jsonrpc`（適用於 JSON-RPC 2.0 背景服務與 RPC 節點）。基礎設施閘門會依據這些結果決定何時放行相依應用程式的啟動閘門。

### 受限 JSON-RPC 探測與私有探測帳號 {#bounded-jsonrpc-probes}

除非選擇啟用 `boundedProbe: true`（明確指定的 `docker.healthCheck` 一律優先），否則 JSON-RPC 健康檢查會保留原有的 `CMD-SHELL` 指令與 `containerSpecHash`。切換 `boundedProbe` 會變更不可變的 Docker 健康檢查設定，因此無論開啟或關閉皆須經過審查的容器替換流程（`--infrastructure preserve` 會拒絕規格不相符的變更）：

- **預算化逾時與安全的 `curl` 旗標：** 要求外層 Docker `timeout >= 2ms`（預設 `'10s'`）。Omnitron 會將總傳輸時間預算設為 Docker 逾時的 80%，並將連線逾時設為該值的一半，上限為 `2s`（下限為 `1ms`；例如 `10s` → 連線逾時 `2s`、`--max-time` `8s`），且執行 `curl -q -sf --globoff --noproxy '*'`（停用 `.curlrc`、Proxy 與 URL 萬用字元展開）。若未設定 `requireResult`，系統會以 `exec curl ... --output /dev/null` 取代外層 shell。
- **嚴格的 JSON-RPC 2.0 驗證（`requireResult: true`）：** 需要 `boundedProbe: true`，且容器內具備 `curl` 8.4+ 與 `jq`。系統會透過 `--max-filesize 65536`（64 KiB）限制回應大小，並驗證 curl 結束代碼為 `0`、HTTP `200`，以及單一 JSON-RPC 2.0 物件（`jsonrpc == "2.0"`、`id == "health"`、無 `error` 欄位、`has("result")`、`.result != null` —— `false` 與 `0` 皆為有效值 —— 且數值為有限數）。缺少 `jq` 會導致探測失敗；回應主體與剖析錯誤都會被捨棄，以免探測輸出外洩。
- **保存庫佈建的探測憑證（`probeNetrcFile` / `probeNetrcAuth`）：** 使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 佈建或輪換憑證，該指令會將檔案寫入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（權限為 `0600`，位於權限 `0700` 的目錄中）。在 `docker.volumes` 中以唯讀方式掛載其**父目錄**（`readonly: true`，切勿直接綁定單一檔案，以免在原子輪換期間釘住舊的 inode），接著設定 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，並省略內嵌的 `auth`。採用 Cookie 驗證的背景服務則需要使用自訂 `command` 或 `docker.healthCheck`。

## API 閘道器整合 {#api-gateway-integration}

當設定了 `gateway`（預設範本或自訂）時，Omnitron 會依據你的 `configDir` 加上自動產生的上游對映表（由 `gateway-render.ts` 與 `presets/gateway-openresty.ts` 算繪）具體化產出 OpenResty 設定。

```mermaid
flowchart LR
  Apps[Per-app HTTP ports]
  Apps --> Upstream[Generated upstream map]
  ConfigDir[Operator-written nginx config<br/>references upstreams by name]
  Upstream --> Mount[Mount into OpenResty container]
  ConfigDir --> Mount
  Mount --> Gateway[OpenResty / Lua]
  Gateway --> Browser
```

這表示即使應用程式行程變更了連接埠，維運人員撰寫的 nginx 設定也不需修改 —— 自動產生的上游對映表永遠會指向目前的位置。當路由至本機 Unix 網域通訊端時，請設定 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 僅在 TCP 上游有需要時，才會開啟條件式主機 TCP 防火牆規則。

## 主機持有的公開 Ingress {#host-owned-public-ingress}

對於多租戶正式環境 Linux 主機，`OmnitronInfra` 會獨立於應用程式堆疊與背景服務重啟之外，單獨持有一個公開的 OpenResty 容器。該容器帶有專用的 `omnitron.host-ingress.*` 標籤，並刻意省略 `omnitron.managed`、專案與堆疊標籤，以確保堆疊拆除與一般的 `infra down` 指令絕不會選取到它。狀態與私密不可變憑證快照位於 `~/.omnitron/host-ingress`（請以嚴格權限進行備份）；發佈作業會針對以 `@sha256:...` 摘要鎖定的映像檔使用 `--pull never`、Linux `flock` 鎖定機制，以及受限的容器資源上限（`1` 個 worker、`1` 顆 CPU、`256 MiB` 記憶體、`64` 個 PID、`64 MiB` tmpfs）。

主機只需設定一次（設定完成後即不可變更；控制端監聽器僅繫結至 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 會指定 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 與 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主機與未知的 TLS SNI 皆會遭到拒絕。

應用程式會透過以完整 `(project, stack, app)` 擁有者元組作為鍵值的比較並交換（compare-and-swap）世代來發佈路由（僅在首次發佈時設定 `expectedGeneration: null`；上游位址僅限使用字面值 `127.0.0.1` 或 `::1`；`maxBodyBytes` 預設為 `16 MiB`，允許範圍為 `1–128 MiB`）：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 唯讀狀態：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 唯讀准入檢查（擁有權、保留連接埠、結構描述、憑證 SAN/金鑰相符性；回報 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可變暫存搭配實際 `nginx -t` 驗證，不異動 `current`（`nativeConfigValidated: true`，並回傳 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 不可分割符號連結發佈搭配迴路世代確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除單一 `(project, stack, app)` 擁有者，同時保持其他租戶完整無損 |
| `omnitron --json infra ingress restore <manifest>` | 在不影響其他租戶的情況下，將單一擁有者回復至受 `expectedGeneration` + `expectedOwnerRevision` 保護的 `fromGeneration` |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二個租戶加入之前，回復最初的 sequence-1 舊版來源端接管 |
| `omnitron --json infra ingress recover` | 在發生當機後完成或回復中斷的發佈或接管日誌 |

若要在部署期間將單一租戶置於維護狀態而不干擾其他租戶，請保留其網域、TLS 與 `reservedPorts`，並將其 locations 替換為 `[{ "path": "/", "deny": 503 }]`（會回應 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要從應用程式持有的主機網路來源端進行首次遷移，請在第一次 `validate`/`apply` 時提供 `takeover` 描述子（`containerId`、`containerName`、`expectedLabels` 以及鎖定的葉憑證 DER `certificateSha256` 探針）；`stack start --infrastructure preserve --dry-run` 會在 `retainedIngress` 下追蹤已驗證的前代實例。現在當路由撤回後，完整的 `stack stop` 可以完成原始專案的移除作業，同時驗證較新的服務世代、作用中的主機 Proxy 與已退役的前代識別，並在中斷未完成的停止流程期間阻擋自動重建。請參閱 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md)。

## 儲存根目錄與批次保留 {#storage-roots-and-batch-reservations}

會使本機磁碟區或 MinIO 物件儲存持續成長的長期執行工作，可以透過控制器持有的 SQLite 保留機制來協調容量，而非彼此競爭剩餘磁碟空間。請使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 儲存 VM 映像檔、後端儲存區與暫存目錄的執行個體本機檔案系統識別（`device` + `inode`）（初始值可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，並持久化於 `SavedDaemonConfig.storageRoots` 下，且絕不會暴露在 RPC 背景服務設定中）。在已設定虛擬儲存根目錄的受管主背景服務上，這些相同的根目錄也會啟用[控制器指標保留保護](./observability.md#metric-persistence-and-confirmation)。

有兩個公開子路徑提供共用的准入與預算輔助程式：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`，以及型別 `StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageJobKey`、`StorageRecovery`）—— 橫跨共用裝置、各掛載點上限以及 VM/backing/scratch 根目錄保留尖峰成長量（針對 `minio-data` 計入 `2x` 成長量），依據最新觀測結果提交每個批次（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`），並在控制器重啟期間保留未結算票證。在 `StorageBatch` 上傳入 `observedSettlement: true`，即可要求 `submitStorage`/`settleStorage` 必須符合精確票證一致性，並在釋放容量前取得與目前擁有者及拓撲相符的最新寫入後觀測結果（`settleStorage({ ticket, outcome, snapshot })`）（若舊版控制器在回傳的租約中省略 `observedSettlement: true`，`runStorageBatch` 會取消未提交的保留並回傳 `{ state: 'reconcile', batch }`，而不會退回執行未受保護的寫入）。版本化批次會在 `reserveStorage` 時傳送 64 位十六進位的 `jobVersion` 與 `withdrawalDigest`（設定 `withdrawalDigest` 時要求 `snapshot.readyDecline === true`），並在 `reserveStorage` 與 `submitStorage` 之後透過 `storageStatus` 驗證 `outstandingVersionDigest`、`withdrawalDigest` 與 `outstandingTopology`，再進行領取/執行或結算。在執行時期重啟準備、回復保留或後端交接之前，`OmnitronDaemon` 會呼叫 `StorageAdmission.assertDrained()`，並在仍有任何未結算儲存保留時拒絕交接。若發生回覆遺失，請在重新結算或提交前透過 `OmnitronInfra.storageStatus` 進行調節對帳。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`）—— 計算每個檔案系統的保留空間（總容量的 1/64，限制在 1–8 GiB 之間）與 MinIO 寫入餘裕（未知大小分片為 1% 下限加上 1 GiB，已知大小分片則為 `2x`）。Console 中的 **Containers → Check space** 與 `omnitron doctor --volumes-only` 皆讀取這些相同的餘裕值。

### 受信任的儲存工作與有界本機日誌 {#trusted-storage-jobs}

對於必須在 worker 當機後仍能存續，且不得重複執行或過早釋放已保留容量的受信任排程器，請將 `openStorageJournal` 與 `bindStorageJob` 配對使用（請參閱 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)）：

- **原則鎖定（`StorageJobPolicy`）**：鎖定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 個唯一的 `(service, role)` 目的地（`role` 為 `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 位十六進位 `containerId`、`startedAt`、絕對路徑 `mount`、正數 `maxBytes`），以及選用的 `maxScratchBytes`。任何 `'postgres-data'` 鎖定皆需要同一 `service` 對應的 `'postgres-wal'` 鎖定（反之亦然）。
- **執行時期與檔案系統不變量（`openStorageJournal`）**：會延遲載入 `node:sqlite`，且要求 **POSIX 加上具備 `enableDefensive` 與 `StatementSync.prototype.iterate` 的 `node:sqlite`**（已測試基準版本：**Node.js 24.13.0**）。日誌路徑必須是位於由 `process.getuid()` 擁有且權限為 `0700` 目錄內、無符號連結的正規路徑，並搭配 `0600` 單一連結檔案（建議 `umask 077`）以及儲存於 SQLite 外部的穩定 32 位元組 `integrityKey`（於 `close()` 時歸零）。僅在佈建期間傳入**一次** `create: true`，一般啟動時請省略該參數。所有中繼資料與每個槽位的記錄皆採用固定寬度填充並以 HMAC-SHA256 密封，確保終態更新在滿載時絕不會使資料庫膨脹，且磁碟上不會出現任何明文業務 ID、擁有者、掛載點或雜湊值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 預設為 `1024` 個生命週期 ID（包含已結算與已回復的項目）。`store.capacity()` 會回報 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`——當 `maxEntries = 1024` 時，`maxDatabaseBytes` 為 `8.25 MiB`（`(maxEntries + 32) * 8192`）、`settlementReserveBytes` 為 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），而 `quotaBytes` 為 `25.75 MiB`。耗盡 ID 預算或檔案系統配額時，會擲出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）。
- **執行、撤回與隔離復原**：僅針對先前未見過的已授權作業呼叫 `store.approve(approval)`，持久化回傳的 `StorageJobKey`，並執行 `jobs.run(key.id)`。`run(id)` 會使用 `observedSettlement: true`，在執行前驗證目前的擁有者、已持久化的工作版本、撤回證明與儲存拓撲，並在遇到任何不確定結果時回傳 `{ state: 'reconcile', batch }`。重啟後請在不帶 `create: true` 的情況下重新開啟日誌，驗證 `store.matchesApproval(reconstructed, savedKey)`，並呼叫 `jobs.reconcile(savedKey.id)`——`reconcile` 絕不會保留、提交或執行新工作，也絕不會呼叫 `approve()`。
  - **`store.declineReady(options: StorageDeclineOptions)`**：不可分割地將尚未領取的 `'ready'` 項目轉換為 `'withdrawn'`（`StorageJobEntry['state']`），提交 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`，並僅在確認控制器已於 `revision + 1` 記錄 `declined` 且無應用程式回條後才回傳 `true`（`StorageJobJournal.withdrawalDigest?` 會提供證明摘要）。若缺少確認訊息，該義務將維持開啟狀態。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**：在發生非預期擁有者遺失後，於嚴格較新的 `successor` 執行授權（更高的 epoch 與相同的根原則摘要）下，針對已證明提交、已過期、已提交且版本化的工作進行緊急單次嘗試結算。此操作要求 `readFence(key)` 回傳 `StorageRecovery`（`outcome: 'committed'`、`successor`、64 位十六進位 `fenceDigest`）、在 `successor` 下於票證過期後進行兩次最新觀測、儲存拓撲維持不變，並在帳本中記錄持久化的 `minimumEpoch` 下限。

```ts
import { createHash } from 'node:crypto';
import {
  bindStorageJob,
  openStorageJournal,
  StorageJournalFullError,
  type StorageApproval,
  type StorageJobKey,
  type StorageJobPolicy,
  type StorageJobReceipt,
} from '@omnitron-dev/omnitron/storage-batch';
import type { IOmnitronInfraService } from '@omnitron-dev/omnitron/dto/services';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

export async function runApprovedStorageJob(
  infra: IOmnitronInfraService,
  policy: StorageJobPolicy,
  integrityKey: Uint8Array,
  executeOnce: (key: Readonly<StorageJobKey>, expiresAt: string) => Promise<void>,
  readReceipt: (key: Readonly<StorageJobKey>) => Promise<StorageJobReceipt | undefined>,
) {
  const store = openStorageJournal({
    file: '/var/lib/scheduler/storage-journal.sqlite',
    integrityKey,
    policy,
    maxEntries: 1024,
    execute: executeOnce,
    readReceipt,
  });

  try {
    const jobs = bindStorageJob(infra, policy, store.journal);
    const approval: StorageApproval = {
      id: 'page-0042',
      revision: 0,
      subjectHash: sha256('svc:catalog-sync'),
      sourceHash: sha256('snapshot-2027-01-01'),
      cursorHash: sha256('cursor-0041'),
      intentHash: sha256('sync-pages:42'),
      scratchBytes: 16 * 1024 * 1024,
      volumes: policy.destinations.map(({ maxBytes, ...pin }) => ({
        ...pin,
        bytes: Math.min(maxBytes, 64 * 1024 * 1024),
      })),
    };

    const key = store.approve(approval);
    const result = await jobs.run(key.id);
    return result.state === 'reconcile'
      ? await jobs.reconcile(key.id)
      : result;
  } catch (error) {
    if (error instanceof StorageJournalFullError) {
      throw new Error(`Storage journal full (${error.reason})`, { cause: error });
    }
    throw error;
  } finally {
    store.close();
  }
}
```

## 保留基礎設施繫結 {#retained-infrastructure-bindings}

當將堆疊從舊版主機持有的基礎設施（`postgres`、`minio`、`nominatim`）遷出時，`OmnitronRetainedBindings`（`omnitron retained-bindings`）會作為明確的託管通訊協定，透過本機 Unix Socket 使用雙向 Ed25519 + X25519 ECDH-ES/A256GCM 密封機制執行：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 印出用於雙向密封的託管端公開金鑰識別 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 依據精確的宣告摘要核准經過審查的舊版繫結票證 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 將已核准的繫結膠囊密封或套用至新的輸出檔案 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤銷先前核准的繫結票證 |

## CLI 介面 {#cli-surface}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建所有基礎設施 |
| `omnitron infra down` | 依觀測到的 Docker ID 停止並移除所屬的獨立容器，同時保留其磁碟區。舊版的 `--volumes` 旗標會傳回錯誤。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本機主機清單，或所選 stack 的觀測容器與設定 |
| `omnitron infra logs [service] [-f] [-n N]` | 即時追蹤並輸出容器日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機 stack 的 PostgreSQL shell 或執行單次 SQL 指令。此指令會傳回用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機 stack 的 Redis shell 或在指定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 檢視、執行或檢查已註冊 stack 的遷移（包含透過 `--release --ledger` 處理的已備妥本機發行遷移），或依相依順序執行獨立的工作區遷移腳本。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重新建立所屬的獨立容器並重複使用其現有的磁碟區。 |

當同一台主機上的多個 stack 擁有相同服務時，請明確指定所屬的 stack。CLI 會比對專案與 stack 標籤，並依據 ID 開啟受檢查的容器。若找不到對應範圍的應用程式資料庫，指令將會以錯誤結束。對於遠端 stack，請在其節點上開啟終端機並於該處執行指令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整參考：[CLI / 基礎設施](./cli.md#infrastructure)。

## 常見故障模式 {#failure-modes}

| 症狀 | 原因 | 解決方式 |
| ------- | ----- | --- |
| 應用程式卡在「waiting for infrastructure」 | 關鍵服務狀態不健康或逾時 | 執行 `omnitron infra status` 檢查；調高 `startupTimeout` |
| `omnitron infra up` 回報連接埠衝突 | 兩個 stack 競爭同一個連接埠 | 在 stack 設定中使用 `portOffsets` |
| 協調器（Reconciler）不斷重新建立容器 | 映像檔已變更但快取過舊 | 執行 `docker pull` 或 `omnitron infra reset` |
| 應用程式出現幽靈環境變數 | 舊的服務宣告尚未清除 | 幽靈清理程式（Phantom janitor）會自動處理；請於保留視窗過後重新執行 |
| 健康檢查通過但應用程式無法連線 | 網路防火牆或 Docker 網路不符 | 確認容器位於正確的網路上；檢查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在應用程式程式碼中寫死 `DATABASE_URL`。** 此子系統的核心目的就是自動注入該變數，請直接讀取 `process.env.DATABASE_URL`。
- **在必要服務上省略 `critical: true`。** 若未設定此選項，應用程式可能會在資料庫就緒前啟動並嚴重崩潰。預設值為 `true`，請保持預設即可。
- **在 dev 與 staging 之間共用 `redis` 執行個體卻未設定 DB 偏移量。** 鍵空間將會發生衝突，請使用 `portOffsets` 與 `redisDbOffset`。
- **試圖透過重設容器來清空資料庫。** 重設會保留具名磁碟區。請使用資料庫本身經過審核的維護程序來變更其內容。
- **在環境變數範本中直接嵌入明文密鑰。** 請使用 `${secret:X}` 範本，常駐程式會在注入時自動解密。
- **繞過解析器而手動撰寫 Docker Compose。** 與 `omnitron.config.ts` 產生設定偏移會導致協調器不斷重複重建。

## 佈建前的就緒檢查 {#readiness-before-provisioning}

在啟動環境之前，請先執行 `omnitron stack diagnose <project> <stack>` 或使用 **Stacks → Diagnose**。這是一項觀測檢查，而非應用程式掛鉤（hooks）的模擬執行（dry-run）。它會使用與實際佈建相同的解析器來解析本機基礎設施計畫，但不會保留連接埠或註冊新的擁有者。

自動推斷的資料庫與儲存貯體（bucket）需求在明確覆寫連接埠或憑證後仍會保留。針對同一容器的衝突宣告將會拒絕整個計畫，而不是默默採用第一個應用程式的規格。無效的服務預設集（preset）會直接導致解析失敗，而不會退回採用其他舊版計畫。相關涵蓋範圍請參閱 [Console 就緒狀態報告](./console.md#stacks)，自動化整合請參閱 [CLI 結束代碼](./cli.md#stack-management)。

## 延伸閱讀 {#see-also}

- [組態設定](./configuration.md) — `infrastructure: { ... }` 的定義位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服務參考](./services-reference.md) — `OmnitronInfra` 方法
- [架構](./architecture.md#infrastructure-subsystem) — 本子系統在整體架構中的定位
