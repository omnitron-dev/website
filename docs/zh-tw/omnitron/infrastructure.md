---
sidebar_position: 8
id: "zh-tw/omnitron/infrastructure"
slug: "/zh-tw/docs/omnitron/infrastructure"
title: "基礎設施"
description: "Postgres / Redis / S3 與自訂容器的宣告式佈建。"
locale: "zh-tw"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# 基礎設施 {#infrastructure}

Omnitron 將基礎設施視為**應用程式的宣告式相依性**。應用程式宣告其所需資源（Postgres 資料庫、Redis 執行個體、自訂區塊鏈背景服務，或任何項目）。所屬堆疊會佈建缺少的服務、解析連線參數，並在應用程式啟動時注入這些參數。節點配置或外部管理的堆疊則使用明確的連線設定，不會重複佈建這些服務的另一份副本。

使用[拓樸工作區](./topology.md)來檢查配置位置與繫結。跨節點修復、資源感知配置與資料復原均遵循[控制平面設計](./resilient-control-plane.md)；僅佈建容器本身並不會實作這些保證。

已針對 `apps/omnitron/src/infrastructure/` 進行驗證：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 協調器服務
- `service-resolver.ts` — 為每個堆疊挑選合適的提供者
- `container-runtime.ts` — Docker 提供者
- `stack-infra-manager.ts` — 個別堆疊生命週期
- `server-registry.ts` — 裸機連線登錄檔
- `config-normalizer.ts` — 結構描述驗證
- `host-ingress.service.ts` — 共用主機連入生命週期
- `host-ingress-config.ts` — 主機閘道組態
- `infrastructure-gate.ts` — 就緒屏障（在相依服務健康前阻擋應用程式啟動）
- `phantom-endpoint-janitor.ts` — 清理失效的解析結果
- `presets/` — 內建預設集（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供者執行時期合約
- `types.ts` — 公開型別
:::

## 兩層宣告 {#two-layers-of-declaration}

| 層級 | 宣告內容 | 位置 |
| ----- | ---------------- | ----- |
| **生態系（Ecosystem）** | 整個專案存在哪些服務 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **應用程式（App）** | 此特定應用程式需要什麼 | `config/default.json` → `omnitron: { ... }` |

生態系層級說明「我們在連接埠 5432 上執行 Postgres 並包含這些資料庫」；應用程式層級則說明「我需要存取帶有這些環境變數的 `main` 資料庫」。解析器會將兩者串接在一起。

## 基礎設施擁有權 {#infrastructure-ownership}

相依性探索回答的是應用程式需要什麼，但這並不賦予每個節點佈建該相依性或執行其遷移的權限。堆疊的 `infrastructureOwnership` 會宣告這項責任：

| 模式 | 責任 |
| --- | --- |
| `stack`（預設） | 堆疊將探索到的需求與基礎設施宣告合併，佈建服務並負責其遷移 |
| `controller` | 產生的本機節點配置使用控制器提供的連線設定啟動應用程式；其 `managedOrigin` 識別來源專案/堆疊 |
| `external` | 堆疊針對明確設定的現有服務啟動應用程式；由外部維運人員負責佈建與遷移 |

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

控制器仍須對來源堆疊的基礎設施負責。重新啟動其節點配置時，不得將應用程式需求重新解讀為新的 `sample/deployed` 容器、替換預設資料庫/Redis 端點，或重新執行遷移。產生的配置會保留已解析的應用程式組態及其明確的來源繫結。這規範了 Omnitron 的佈建與遷移階段；應用程式擁有的啟動掛鉤仍遵循應用程式自身的組態，且必須遵守相同的擁有權原則。

非擁有模式僅適用於本機應用程式配置，不適用於控制器的遠端/叢集堆疊。這些模式會拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略屬於其他堆疊的生態系預設值；請明確提供應用程式連線。當僅部分相依性為外部服務時，擁有權堆疊仍可使用個別服務的外部覆寫。擁有權診斷會區分這些情況與無法使用的 Docker 背景服務。在透過適當檢查驗證端點可連線性、憑證與結構描述之前，外部就緒狀態仍為 **unknown**（未知）；跳過佈建並不足以證明資料庫已就緒。

擁有權重新整理可在堆疊變為非擁有時釋放過時的處理程序內監視器。它不會停止或移除容器、變更磁碟區或執行遷移。具有 `managedOrigin` 但沒有明確擁有權模式的舊版配置會採失敗關閉（fail closed），直到完成遷移為止。較舊的未繫結產生組態無法從其名稱識別；它需要經過稽核的來源繫結與相容的執行時期。新的產生器不會追溯修復執行中的節點。

使用 `--keep-infrastructure` 進行維護停止也會保留持久的保存原則。經檢視的保存啟動會重新檢查現有的原生資源，而不執行佈建或重新執行設定與遷移。一般啟動與自動啟動無法繞過該原則。恢復保留的發行版本時，請遵循[保存啟動檢視](./cli.md#restart-with-preserved-infrastructure)；僅在確實打算進行這些變更時，才選擇另外檢視的協調程序。

## 就緒狀態包含必要的服務設定 {#readiness-includes-required-service-setup}

執行中的容器、成功的原生健康狀態探查，以及已完成的服務設定，這三者是各自獨立的事實。Omnitron 會保留這三項資訊。帶有 `postProvision` 的預設集必須成功完成，基礎設施才會進入就緒狀態。PostgreSQL 資料庫建立與必要擴充套件，以及啟用並停用匿名存取的 MinIO 儲存貯體建立，皆屬於必要設定。部分成功不允許堆疊回報就緒；診斷資訊會標明失敗的宣告。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 來檢視設定狀態與原因。Console 會在「容器（Containers）」與「堆疊基礎設施（stack infrastructure）」中顯示相同的證據。Docker 健康狀態欄仍顯示原生探查結果；失敗設定旁仍可能顯示 `healthy`。`pending` 表示設定尚未完成，`ready` 確認已針對觀測到的容器世代完成設定，而 `failed` 則包含其原因。缺少設定觀測結果代表**未經驗證**；較舊的背景服務或僅包含原生資訊的清單無法證明設定已成功。當本機背景服務無法使用時，未限定範圍的 `infra status` 會標記僅含原生的資料。

未指定 `--stack` 時，清單涵蓋此機器。指定 `--stack example/dev` 時，控制器會解析公開專案與堆疊，接著依其已註冊的擁有權標籤選取本機容器。對於遠端或叢集堆疊，結果來自其各個節點。回報零個服務的節點會與未回報清單的節點分開識別。不完整的個別節點涵蓋範圍會傳回非零結束代碼，並保留來自有回應節點的資料列。若控制器無法解析所請求的堆疊，指令會回報失敗。

失敗的設定會在原生健康狀態允許的情況下，以有界退避（bounded backoff）重試。這不會重新啟動原本健康的容器。新的容器身分、重新啟動時間或變更後的設定宣告，都會使先前的確認失效。後端交接會保留觀測記錄；原生輪詢無法抹除失敗的設定。回復後，較舊的後端不會強制執行這些新的設定診斷。

自訂預設集掛鉤必須具備冪等性，並在任何必要步驟失敗時擲回例外。所選映像檔中必須存在 PostgreSQL 擴充套件。即使儲存貯體是由較舊組態所建立，MinIO 設定重試仍會還原 `anonymous=none`。設定錯誤會使用 Titan 診斷，並在限制文字長度前對已知的服務憑證進行遮罩編輯。基礎設施就緒結果並不證明應用程式結構描述遷移、外部服務或端對端應用程式健康狀態；這些項目各有獨立的檢查。

原生迴歸檢查 `node test/runtime/preset-readiness.mjs dist`（建置後於 `apps/omnitron` 執行）需要已快取的 PostgreSQL 與 MinIO 預設集映像檔。它只會建立沒有網路或發布連接埠、具備受限 CPU/記憶體與記憶體支援資料的私人容器，並在之後移除這些確切的容器。

## 生態系層級 — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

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
| `postgres` | 資料庫 | `5432` | 可設定擴充套件、資料庫、版本 |
| `redis` | 快取 | `6379` | 可設定 maxmemory 原則 |
| `minio` | 儲存空間 | `9000` (API)、`9001` (主控台) | 儲存貯體、配額、公開/私人 |
| `openresty` | 閘道 | `8080` | 掛載 `configDir`，支援熱重載 Lua |
| `tor` | 背景服務 | 可設定 | 支援隱藏服務 |

預設集具有版本區分：提升 omnitron 版本可能會改變預設集的預設值，但每個專案都會鎖定自己的生態系組態。

### 舊版格式 {#legacy-shape}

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

為了向下相容仍可運作，但統一的 `services: { ... }` 對應表是未來的標準形式。

## 應用程式層級 — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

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

解析器會將此設定與生態系層級的宣告合併，並產生個別應用程式的環境變數注入。

### 簡寫布林值 {#shorthand-booleans}

| 宣告 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共用 Postgres 中為此應用程式自動建立一個資料庫；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（預設集架構支援替代方案；目前僅內建 `postgres`） |
| `"redis": true` | 在共用 Redis 容器中自動指派一個 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 共用 MinIO 上的預設儲存貯體（除非透過 `image` / `docker.image` 鎖定，否則從隨附的 MinIO Dockerfile 建置） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 具備配額的具名儲存貯體 |

`database.dedicated` 與 `redis.dedicated` 存在於 TypeScript 介面中以供未來相容，但解析器**不會讀取**它們 — 堆疊中的每個應用程式皆共用一個 PostgreSQL 容器（各自獨立的資料庫）與一個 Redis 容器（各自獨立的 DB 索引）。當應用程式需要隔離的伺服器時，請使用獨立堆疊或明確的 `serviceOverrides.external` 主機。

### 自訂基礎設施 {#custom-infrastructure}

對於需要超出預設集範圍之基礎設施的應用程式，請在 `infrastructure: { <name>: {...} }` 下宣告完整的 `IServiceRequirement`。

## `IServiceRequirement` — 通用格式 {#iservicerequirement--the-universal-shape}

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

### 環境變數範本 {#env-variable-templating}

`env` 值支援三種範本預留位置：

| 範本 | 解析為 |
| -------- | ----------- |
| `${host}` | 佈建器解析的主機名稱 / IP |
| `${port:<name>}` | 具名連接埠的已解析連接埠號 |
| `${secret:<name>}` | 執行時期解密後的密鑰值 |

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

應用程式在啟動時會收到字面值 `SEARCH_URL=http://localhost:9200` 與 `SEARCH_API_KEY=<decrypted value>`。

### 網路模式 {#network-modes}

`networkMode` 讓單一宣告能依環境進行不同的佈建：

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

**基礎設施閘門（infrastructure gate）**（`infrastructure-gate.ts`）會阻擋應用程式啟動，直到所有 `critical: true` 的服務皆處於健康狀態。非關鍵服務則採盡力而為（best-effort）模式。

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

`IServiceOverride` 格式：

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — 停用佈建，改為指向現有伺服器。
- `docker: { ... }` — 覆寫 Docker 組態。
- `bareMetal: { ... }` — 覆寫裸機組態。
- `startupTimeout?: number` — 覆寫啟動就緒期限（毫秒）。
- `disabled: true` — 針對此堆疊完全略過此服務。

覆寫也可以使用 `<appName>/<serviceName>` 索引鍵限定於特定應用程式範圍：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供者 {#docker-provider}

Docker 是 `dev` / `test` 堆疊的預設選擇。此提供者會：

1. 拉取映像檔（若本機尚無該映像檔）。
2. 若容器網路不存在，則建立該網路。
3. 使用宣告的連接埠 / 磁碟區 / 環境變數啟動容器。
4. 輪詢 Docker 的健康檢查，直到變為健康狀態（或達到 `startupTimeout`）。
5. 向解析器回報 `ContainerState`。

容器生命週期會持續進行協調 — 提供者會定期驗證已宣告的服務是否與執行中的容器相符。發生偏移的容器會被重新啟動；孤立的容器則會被移除。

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

請注意 `volumes` 是一個**對應表**（`name → path | spec`）而非陣列，且容器環境變數欄位為 `environment`（而非 `env`）。此處沒有 `privileged` / `capabilities` 欄位。

### 容器資源限制 {#container-resource-limits}

`docker.resources` 會透過相同的配置器套用至服務容器與 Docker 應用程式：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

記憶體大小採用 Docker 的二進位單位。正數的 RAM 上限或保留量必須至少為 6 MiB；保留量不得超過非零的硬性上限。保留量是軟性目標，而非硬性上限。將記憶體或 CPU 設為零會移除該限制；這不會設定交換空間（swap）。CPU 數值必須為有限值、非負數，且能以奈秒 CPU（nano CPUs）精確表示。將共享記憶體大小設為零會選用 Docker 的預設值。當頂層 `docker.shmSize` 存在時，會覆寫 `docker.resources.shmSize`。

驗證作業會在建立網路、磁碟區或容器之前執行。建立完成後，Omnitron 會檢查實際的 Docker `HostConfig`，包括 CPU 配額覆寫；僅有預期規格標籤並不足以證明限制已生效。相同的觀測結果也會參與基礎架構協調與交接接管（handoff adoption）。

**現有部署：**早期版本可能會保留資源宣告而未將其傳遞給 Docker。現在協調程序會將這類容器回報為需要重新建立，包含具狀態服務在內。請在維護時段之前檢視計畫、具名磁碟區、映像檔釘選版本以及實際限制。後端交接必須拒絕不相符的基礎架構，而非靜默接受；當需要重新建立時，預期會產生替代的容器 ID。既有的具名磁碟區會重複使用，但更換容器會中斷服務。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

具名磁碟區會依需求建立，並在容器重新啟動後保留。繫結掛載（bind mount）則會原封不動地讀取主機路徑。

## 裸機提供者 {#bare-metal-provider}

針對 `prod` 堆疊（或任何不希望使用 Docker 的環境），請宣告裸機佈建提示（bare-metal provisioning hints）。這些設定會告知 Omnitron 如何在目標主機上安裝 / 定位 / 驗證服務：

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

對於非由您管理的外部主機，建議使用帶有 `external: { host, ports }` 的堆疊 `serviceOverride`（見下文）— 這會停用佈建並僅接線連線設定。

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

此處沒有服務探索層（沒有 `consul` / `k8s` 提供者）— 裸機組態僅描述安裝與磁碟上的配置。即時的外部端點會透過 `serviceOverrides.external` 進行接線。

### 追蹤主機套件 {#tracking-host-packages}

在使用主機相依性的裸機變體下宣告該相依套件。例如，使用系統 Tor 代理伺服器的服務可以追蹤該主機發行版的穩定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

選用的 HTTPS 套件庫會選取其 `<VERSION_CODENAME>/main` 二進位檔通道。請在節點上設定並搭配限定範圍的 `Signed-By` 金鑰。若未指定套件庫，則由主機的 APT 原則選取候選套件。諸如 `Requires=tor@default.service` 之類的 systemd 相依性僅用於排列服務啟動順序，並不帶有任何套件版本限制。

`omnitron infra inspect <project>/<stack>` 會讀取本機索引並回報已安裝與候選版本、套件鎖定（package holds）以及來源不相符等資訊。管理員可在 Console 中的 **Stacks → Diagnose → Inspect hosts** 檢視相同的佐證資訊。堆疊佈建在解析版本之前，會先在無特權的私有 `0700` APT 狀態目錄中重新整理套件清單。預覽畫面會列出所有新增的遞移相依套件（transitive dependencies）。佈建程序會再次檢查所選項目，並拒絕移除套件、降級、變更其他已安裝套件或變更相依性集合的操作。套件維護者指令碼可能會重新啟動服務，因此請於維護時段內檢視即時升級。套件檢查會在檢視與佈建時執行。若您需要在兩次部署之間進行更新，請在主機上設定排程修補維護。

對於以已驗證封存檔（而非發行版套件）形式提供的裸機服務，請宣告 `binaryRelease`（包含 `name`、`version`、`executables`，以及各架構的 `archives[arch]`，其中含 `url`、`sha256` 與選用的 `directory`）。佈建程序會驗證封存檔摘要，並使用主機上的 Python 3.9+ 驗證器將執行檔解壓縮至 `/opt/omnitron/binaries/<name>/<version>` 目錄下。

Docker 的 `tor` 預設設定擁有獨立的套件生命週期。其 Alpine 3.24 進入點會在啟動時從穩定分支解析 Tor，即使容器內已安裝該套件亦然。執行中的程序在重新啟動之前會保留目前的二進位檔。請分別檢視系統代理伺服器與洋蔥閘道器。

## 容器狀態 {#container-state}

`OmnitronInfra` RPC 服務公開了以下介面：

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

僅當容器處於 `running` 狀態時，健康狀態才是目前的 Docker 探測結果。已停止、已暫停或正在重新啟動的容器會回報其生命週期狀態與 `health: none`；Docker 先前執行時儲存的探測結果不會被重複使用作為目前的判定結果。只有在容器處於 `running` 狀態、`exitCode` 為安全整數，且奈秒級精確度比較確認 `completedAt >= startedAt` 時，系統才會填入 `IStackInfraStatus['services'][name]` 上的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）— 來自較早容器生命週期的探測結果即使位於同一毫秒內也會被捨棄。`healthCheck` 是最近一次完成的原生探測之診斷中繼資料（有別於彙總的 `health`，且在尚未完成更新的探測期間可能會在多次輪詢中重複出現）。保留准入（preservation admission）與 `doctor`（`infra.health-probe`）皆強制要求新鮮的原生探測：若目前 `(containerId, startedAt)` 最近一次完成的探測遺失、過時（預設超過 60 秒或超過 `interval + timeout`）或失敗（`exitCode !== 0` 或 `failingStreak > 0`），僅憑 Docker 的彙總 `healthy` 字串已不足以通過檢查；保留預檢（preservation preflight）會以 `probe-unverified` 阻擋操作。結束失敗、OOM 終止及其原因仍會保留於 `error` 中。相同的讀數也會提供給 CLI、Console（**Not ready**）與拓撲檢視使用。

在本機 Docker 守護程序重新啟動後，若同級容器（sibling）在兩分鐘內重新啟動，則以退出碼 `255` 結束且保留為 `always`/`unless-stopped` 的容器將會自動復原；此外，重新載入的 checkout gateway 會針對替代的工作程序（replacement workers）驗證其掛載目錄樹與 Lua 位元組（請使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 來橋接較舊的後端）。

## 協調迴圈 {#reconcile-loop}

常駐程式內部會定期執行協調器：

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

協調器每 30 秒執行一次，並支援隨需觸發（`omnitron infra up` /
`infra down`）。

### 套用變更後的宣告 {#applying-changed-declarations}

重新讀取專案設定後，啟動已停止或失敗的堆疊時會再次解析目前的基礎設施宣告。
本機管理員與接收節點會透過相同的佈建路徑套用此計畫。既有的觀察者會被重複使用；
其首次宣告並非永久快取。啟動已在執行中的堆疊仍具備冪等性，不會部署設定變更。

映像檔、環境變數、掛載、命令或原生健康檢查若有變更，會經過一般的規格協調流程。
僅受影響的容器會被重建；未變更的服務會保留其原生身分識別。具名磁碟區則維持原位。
即使容器規格未變更，變更資料庫或儲存桶設定仍會使先前的就緒結果失效，且必要設定必須重新成功執行。
容器替換可能會中斷受影響的服務：請在套用變更後的宣告之前規劃該中斷時間，並驗證資料與結構描述的相容性。

在替換先前的定義之前，會先完整解析候選方案。較早的健康掃描、原生協調與端點清理會先排空。
並行佈建、停止、擁有權重新整理或後端交接，無法為同一堆疊靜默確認互相衝突的操作。
失敗的重試會保留觀察者與已接受的預期狀態，以供診斷與重試。無效的解析會讓先前的定義維持原樣。

移除宣告會釋放其觀察者；它**不會**刪除該容器或其資料。明確移除仍需透過一般的經審核停止路徑來處理該堆疊所擁有的資源。
僅供監控的擁有權重新整理亦維持獨立：它無法變更所保留容器的規格。

建置完成後，請從 `apps/omnitron` 執行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，
以測試透過保留磁碟區哨兵（sentinel）進行的原生重新設定、冪等重試與經審核的停止／啟動流程。
該測試治具使用來自已快取 `alpine:3.24` 的兩個隔離容器，不發布任何連接埠，並在驗證後僅移除自身的容器與暫存磁碟區。

### 你停止的容器又重新啟動了 {#a-container-you-stopped-comes-back}

這是維運人員最常先遇到的分支行為，而且很容易誤以為是其他問題。**未在執行中的已宣告服務會在一個週期內重新啟動** —
在你停止它之後最多 30 秒，`docker stop` 看起來就像是失效了。常駐程式會記錄 `Service not running — auto-restarting`。

在嘗試針對基礎設施重現服務中斷之前，值得先了解這一點：`docker stop sample-dev-redis`
只會持續到下一個協調週期，而不會讓服務維持停止狀態。容器本身的 `RestartCount`
維持為 `0` — 這不是 Docker 做的 — 但 `StartedAt` 會更新，這正是你區分此行為與 Docker 重新啟動原則的方法。
若要讓服務維持停止，請透過 `omnitron infra down` 停止它（這是已宣告的意圖，而非協調器會修正的偏移），
或是執行一個不由常駐程式管理的一次性容器。

### 何時停止重試 {#when-it-stops-trying}

失敗的重新啟動會進入指數退避（exponential backoff）：從 30 秒開始，每次倍增直到上限 15 分鐘。
針對執行中但**不健康**容器的復原流程會使用相同的延遲，並計入每一次重建嘗試，包括建立成功但新容器尚未變成健康的狀況。
`starting`、未知的健康狀態以及成功的建立呼叫都不算完成復原。當觀察到執行中的容器為 `healthy`
（或未宣告原生探測），且沒有失敗的必要設定時，就會清除該延遲。
退避狀態仍可在常駐程式的診斷日誌中查看。

不健康狀態復原必須滿足以下所有條件：

- 不同且已完成並失敗的 Docker 探測，且對應相同的完整容器 ID 與
  `StartedAt`；重新讀取單一快取結果不計為另一次失敗。
- 自首次有效觀察到該不健康執行個體起至少經過 60 秒，且在期限屆滿時或之後出現新的失敗。
- 最後一次探測距今不超過 60 秒，且時間戳記非未來時間，也不早於目前容器的啟動時間。
  若缺少原生證據或證據無效，容器會維持原狀並記錄復原正在等待的原因。
- 重試延遲已到期，且在移除前立即執行過一次新的原生檢查。若容器已復原、已重新啟動或已被替換，則取消該移除決定。

Docker 本身的 `restarting` 狀態會交由其原生重新啟動原則處理。自動健康復原與一般佈建使用相同的每容器變更鎖定，
且兩者都會在交接監控擁有權之前排空。僅具有相符 Omnitron 配置標籤的確切原生 ID 才能被移除。
探測命令輸出會從 `healthCheck` 中排除；該中繼資料僅包含完成時間與結束代碼，因此命令輸出不會透過此診斷欄位外洩。

後端交接會保留原生失敗證據與重試延遲。匯入較舊的快照會啟動新的確認視窗：
歷史輪詢次數無法證明屬於不同的失敗。回滾至較舊的後端會恢復該版本的復原原則；它不會保留較新的安全保證。

若要驗證 Docker 的真實探測時間戳記與經過的寬限期，請在建置完成後從 `apps/omnitron` 執行
`node test/runtime/native-health-recovery.mjs dist`。它會在一個配置
0.25 CPU、32 MiB 記憶體且無網路、無連接埠與無磁碟區的一次性容器中使用已快取的 `alpine:3.24` 映像檔。
該測試會觀察至少 60 秒的實際失敗與復原過程，然後僅移除自身的容器。

## 幽靈端點清理器 {#phantom-endpoint-janitor}

當機或被移除的應用程式會在狀態存放區中留下過時的環境變數注入。幽靈端點清理器（phantom janitor）會掃描並清理這些項目：

- 僅由已移除應用程式參照的端點 → 標記為幽靈端點（phantom）。
- 超過保留視窗的幽靈端點會從狀態存放區中捨棄。
- 底層 Docker 容器除非明確要求，否則不會被移除（維運人員可能需要保留資料）。

## 基礎設施中的密鑰 {#secrets-in-infrastructure}

透過每個服務的 `secrets` 宣告：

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

冒號（`:`）前的字串是在範本中使用的邏輯名稱；`{ secret: 'X' }`
則參照常駐程式加密密鑰存放區中的金鑰（`omnitron secret set X ...`）。
密鑰會在**注入時**即時解析 — 絕不會寫入磁碟。

## 每個服務的健康檢查 {#health-checks-per-service}

健康檢查是一個單一的辨別聯集 `{ type, target }` 配對，
而非一組巢狀的探測區塊：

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

共有四種探測類型 — `http`、`tcp`、`command` 與 `jsonrpc`（適用於 JSON-RPC 2.0
常駐程式與 RPC 節點）。基礎設施閘門會依據這些探測結果，決定何時為相依的應用程式放行啟動閘門。

### 有界限的 JSON-RPC 探測與私人探測帳號 {#bounded-jsonrpc-probes}

除非你選擇啟用 `boundedProbe: true`（明確指定的 `docker.healthCheck` 始終擁有最高優先順序），
否則 JSON-RPC 健康檢查會保留既有的 `CMD-SHELL` 命令與 `containerSpecHash`。
切換 `boundedProbe` 會變更不可變的 Docker 健康檢查設定，因此不論開啟或關閉都需要經過審核的容器替換流程
（`--infrastructure preserve` 會拒絕規格不相符的變更）：

- **受預算限制的逾時與安全的 `curl` 旗標：** 需要外層 Docker `timeout >= 2ms`
  （預設為 `'10s'`）。Omnitron 會將總傳輸時間預算設為 Docker 逾時的 80%，
  連線逾時則設為該值的一半且上限為 `2s`（下限 `1ms`；例如 `10s`
  → `2s` 連線、`8s` `--max-time`），並執行 `curl -q -sf --globoff --noproxy '*'`
  （停用 `.curlrc`、Proxy 與 URL 萬用字元展開）。若未設定 `requireResult`，
  則會以 `exec curl ... --output /dev/null` 取代外層殼層。
- **嚴格的 JSON-RPC 2.0 驗證（`requireResult: true`）：** 需要
  `boundedProbe: true`、容器內的 `curl` 8.4+ 與 `jq`。透過 `--max-filesize 65536`
  （64 KiB）限制回應大小，並驗證 curl 結束代碼為 `0`、HTTP 狀態為 `200`，
  以及單一 JSON-RPC 2.0 物件（`jsonrpc == "2.0"`、`id == "health"`、無 `error` 欄位、
  `has("result")`、`.result != null` — `false` 與 `0` 皆為有效值 —
  且為有限數值）。若缺少 `jq` 則探測失敗；回應主體與剖析錯誤會被捨棄，以確保探測輸出不會外洩。
- **由 Vault 佈建的探測憑證（`probeNetrcFile` / `probeNetrcAuth`）：**
  使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  佈建或輪替憑證，該命令會將檔案寫入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`
  （位於 `0700` 目錄中且權限為 `0600`）。請在 `docker.volumes` 中以唯讀模式掛載**上層目錄**
  （`readonly: true`，切勿直接繫結單一檔案，以免在原子輪替時鎖住舊的 inode），
  然後設定 `probeNetrcFile: "<mountTarget>/health.netrc"`、
  `probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，並省略行內 `auth`。
  採用 Cookie 驗證的常駐程式則需要自訂 `command` 或 `docker.healthCheck`。

## API 閘道整合 {#api-gateway-integration}

當設定了 `gateway`（預設集或自訂設定）時，Omnitron
會根據你的 `configDir` 加上自動產生的上游對映（由 `gateway-render.ts` 與
`presets/gateway-openresty.ts` 呈現），具象化產生一份 OpenResty 設定檔。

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

這表示即使你的應用程式處理程序更換了連接埠，維運人員撰寫的 nginx 設定也無需變更 —
產生的上游對映始終會指向目前的位置。當路由至本機 Unix domain socket 時，
請設定 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 僅在 TCP 上游有需要時，
才會開啟條件式主機 TCP 防火牆規則。

## 主機擁有的公開 Ingress {#host-owned-public-ingress}

針對多租戶正式環境 Linux 主機，`OmnitronInfra` 會獨立於應用程式堆疊與背景服務重啟之外，單獨擁有一座公開的 OpenResty 容器。該容器帶有專用的 `omnitron.host-ingress.*` 標籤，並刻意省略 `omnitron.managed`、專案及堆疊標籤，因此堆疊拆解與一般的 `infra down` 永遠不會選取到它。狀態與私密不可變憑證快照位於 `~/.omnitron/host-ingress`（請以嚴格權限進行備份）；發佈作業會使用 `--pull never` 針對由 `@sha256:...` 摘要鎖定的映像檔、Linux `flock` 鎖定機制，以及受限的容器資源上限（`1` 個 worker、`1` 顆 CPU、`256 MiB` RAM、`64` 個 PID、`64 MiB` tmpfs）。

只需設定主機一次（設定完成後即不可變更；控制接聽器僅繫結至 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 與 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主機與未知的 TLS SNI 都會遭到拒絕。

應用程式會透過以完整 `(project, stack, app)` 擁有者元組為鍵值的比較並交換（compare-and-swap）世代來發佈路由（僅在首次發佈時使用 `expectedGeneration: null`；上游限制為字面位址 `127.0.0.1` 或 `::1`；`maxBodyBytes` 預設為 `16 MiB`，限制範圍為 `1–128 MiB`）：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 唯讀狀態：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 唯讀準入檢查（擁有權、保留連接埠、結構描述、憑證 SAN/金鑰相符性；回報 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可變暫存搭配實際 `nginx -t` 驗證，但不更動 `current`（`nativeConfigValidated: true`，傳回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 不可分割（atomic）符號連結發佈加上迴圈世代確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除單一 `(project, stack, app)` 擁有者，同時保持其他租戶不受影響 |
| `omnitron --json infra ingress restore <manifest>` | 在不影響其他租戶的情況下，將單一擁有者復原至由 `expectedGeneration` + `expectedOwnerRevision` 保護的 `fromGeneration` |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二個租戶加入之前，復原最初序列為 1 的舊版來源接管 |
| `omnitron --json infra ingress recover` | 在發生異常終止後，完成或復原中斷的發佈或接管日誌 |

若要在部署期間將單一租戶置於維護狀態而不干擾其他租戶，請保留其網域、TLS 與 `reservedPorts`，並將其 location 取代為 `[{ "path": "/", "deny": 503 }]`（提供 `503`、`Retry-After: 60`、`Cache-Control: no-store` 回應）。針對從應用程式擁有的主機網路來源進行初始遷移時，請於首次 `validate`/`apply` 提供 `takeover` 描述子（`containerId`、`containerName`、`expectedLabels` 以及固定的分葉 DER `certificateSha256` 探測）；`stack start --infrastructure preserve --dry-run` 會在 `retainedIngress` 下追蹤已驗證的前置容器。在原始專案的路由撤銷後，完整的 `stack stop` 現在可以完成移除該專案，驗證後續的服務世代、作用中的主機 Proxy 與已退役的前置容器身分，同時在未完成的停止過程中封鎖自動重建。請參閱 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md)。

## 儲存根目錄與批次預留 {#storage-roots-and-batch-reservations}

會使本機磁碟區或 MinIO 物件儲存增長的長時間執行任務，可透過控制器擁有的 SQLite 預留機制來協調容量，而非彼此競搶可用磁碟空間。請使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 儲存 VM 映像檔、後端儲存與暫存目錄的執行個體本機檔案系統識別資訊（`device` + `inode`）（初始值可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，並持久化於 `SavedDaemonConfig.storageRoots` 下，且永不在 RPC 背景服務設定中公開）。在已設定虛擬儲存根目錄的受管理主控背景服務上，這些相同的根目錄也會啟用[控制器指標保留保護](./observability.md#metric-persistence-and-confirmation)。

兩個公開子路徑提供了共用的準入與預算輔助程式：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`）— 在共用裝置、每個掛載限制與 VM/後端/暫存根目錄之間預留峰值增長空間（將 `minio-data` 的 `2x` 增長納入計算），依據最新觀測結果提交每個批次（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`），並在控制器重新啟動後保留未結清的憑單。在 `StorageBatch` 上傳入 `observedSettlement: true`，可要求在 `submitStorage`/`settleStorage` 上具有完全相同的憑單，並要求在釋放容量前具備與目前擁有者及拓撲相符的全新寫入後觀測（`settleStorage({ ticket, outcome, snapshot })`）（若舊版控制器在傳回的租約上省略了 `observedSettlement: true`，`runStorageBatch` 會取消未提交的預留並傳回 `{ state: 'reconcile', batch }`，而非退回未受保護的寫入）。在遺失回覆後，請於再次結算或提交前透過 `OmnitronInfra.storageStatus` 進行對帳。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`）— 計算每個檔案系統的保留空間（1/64 容量，限制於 1–8 GiB 之間）與 MinIO 寫入餘裕（未知大小部分為 1% 下限加 1 GiB，已知大小部分則為 `2x`）。Console **Containers → Check space** 與 `omnitron doctor --volumes-only` 皆讀取這些相同的餘裕值。

### 受信任的儲存任務與受限本機日誌 {#trusted-storage-jobs}

針對必須在背景工作者異常終止後仍能存活，且不會重複執行或過早釋放已預留容量的受信任排程器，請將 `openStorageJournal` 與 `bindStorageJob` 搭配使用（請參閱 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)）：

- **原則固定（`StorageJobPolicy`）**：固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 個唯一的 `(service, role)` 目的地（`role` 為 `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 字元十六進位 `containerId`、`startedAt`、絕對路徑 `mount`、正數 `maxBytes`），以及選用的 `maxScratchBytes`。任何 `'postgres-data'` 固定項目皆需要針對相同 `service` 的相符 `'postgres-wal'` 固定項目（反之亦然）。
- **執行時期與檔案系統不變數（`openStorageJournal`）**：延遲載入 `node:sqlite`，並要求 **POSIX + 具備 `enableDefensive` 與 `StatementSync.prototype.iterate` 的 `node:sqlite`**（已測試基準版本：**Node.js 24.13.0**）。日誌路徑必須是位於 `process.getuid()` 所擁有之 `0700` 目錄內、無符號連結的標準路徑，搭配 `0600` 單一連結檔案（建議 `umask 077`）以及儲存於 SQLite 外部的穩定 32 位元組 `integrityKey`（於 `close()` 時歸零）。僅於佈建期間傳入**一次** `create: true`，一般啟動時請省略。所有中繼資料與每個槽位的記錄皆採用固定寬度填充並以 HMAC-SHA256 密封，因此在達到容量上限時終端更新絕不會使資料庫膨脹，且磁碟上不會出現明文業務 ID、擁有者、掛載點或雜湊值。
- **受限容量（`StorageJournalFullError`）**：`maxEntries` 預設為 `1024` 個存留期 ID（包含已結算與已復原的項目）。`store.capacity()` 會回報 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — 當 `maxEntries = 1024` 時，`maxDatabaseBytes` 為 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 為 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），而 `quotaBytes` 為 `25.75 MiB`。耗盡 ID 預算或檔案系統配額會擲回 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）。
- **執行與復原比較**：僅針對先前未見過的已授權作業呼叫 `store.approve(approval)`，持久化傳回的 `StorageJobKey`，並執行 `jobs.run(key.id)`。`run(id)` 會使用 `observedSettlement: true`，在消耗單一持久結算宣告（settlement claim）前驗證目前擁有者與收據（若在最後讀取收據期間存取權限過期，則保留結算資格），並在任何不確定的結果時傳回 `{ state: 'reconcile', batch }`。重新啟動後，請在不帶 `create: true` 的情況下重新開啟日誌，驗證 `store.matchesApproval(reconstructed, savedKey)`，然後呼叫 `jobs.reconcile(savedKey.id)` — `reconcile` 絕不會預留、提交或執行新工作，也絕不會呼叫 `approve()`。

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

## 保留的基礎架構繫結 {#retained-infrastructure-bindings}

將堆疊從舊版主機擁有的基礎架構（`postgres`、`minio`、`nominatim`）遷移出來時，`OmnitronRetainedBindings`（`omnitron retained-bindings`）會作為明確的託管通訊協定透過本機 Unix socket 執行，並使用雙邊 Ed25519 + X25519 ECDH-ES/A256GCM 密封：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 印出用於雙邊密封的託管人公開金鑰身分 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 依據確切的宣告摘要核准已檢閱的舊版繫結憑單 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 將已核准的繫結膠囊密封或套用至新輸出檔案 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤銷先前已核准的繫結憑單 |

## CLI 介面 {#cli-surface}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建所有基礎架構 |
| `omnitron infra down` | 依據觀測到的 Docker ID 停止並移除擁有的獨立容器。其磁碟區會被保留。舊版 `--volumes` 旗標會傳回錯誤。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本機主機清單，或所選堆疊之觀測到的容器與設定 |
| `omnitron infra logs [service] [-f] [-n N]` | 即時追蹤容器日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會傳回用戶端的結束狀態。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 檢閱、執行或檢查已註冊堆疊的遷移（包含使用 `--release --ledger` 準備的本機版本遷移），或依相依性順序執行獨立的工作區遷移指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重新建立擁有的獨立容器並重複使用其現有磁碟區。 |

當同一部主機上的多個堆疊具有相同服務時，請明確選取擁有該服務的堆疊。CLI 會比對專案與堆疊標籤，並依據 ID 開啟受檢查的容器。若缺少限定範圍的應用程式資料庫，指令將以錯誤結束。針對遠端堆疊，請於其節點上開啟終端機並在該處執行指令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整參考：[CLI / 基礎架構](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 症狀 | 原因 | 修正方式 |
| ------- | ----- | --- |
| 應用程式卡在「waiting for infrastructure」 | 關鍵服務狀態不健康或逾時 | 使用 `omnitron infra status` 檢查；調高 `startupTimeout` |
| `omnitron infra up` 回報連接埠衝突 | 兩個堆疊競爭同一個連接埠 | 在堆疊設定中使用 `portOffsets` |
| 協調器（Reconciler）持續重新建立容器 | 映像檔已變更但快取過舊 | 執行 `docker pull` 或 `omnitron infra reset` |
| 應用程式出現幽靈環境變數 | 舊的服務宣告未清除 | 幽靈清理程式（Phantom janitor）會自動處理；於保留期間結束後重新執行 |
| 健康檢查通過但應用程式無法連線 | 網路防火牆或 Docker 網路不符 | 確認容器位於正確的網路；檢查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在應用程式碼中寫死 `DATABASE_URL`。** 此子系統的核心目的就是自動注入該變數。請讀取 `process.env.DATABASE_URL`。
- **在必要服務上省略 `critical: true`。** 若未設定此項，應用程式會在資料庫就緒前啟動並嚴重當機。預設值為 `true`；請保留預設值。
- **在 dev 與 staging 環境之間共用 `redis` 執行個體卻未設定資料庫偏移量。** 這會導致鍵空間（keyspace）衝突。請使用 `portOffsets` 與 `redisDbOffset`。
- **使用容器重設來清空資料庫。** 重設會保留具名磁碟區（named volumes）。請使用資料庫本身經審查的維護程序來變更其內容。
- **將機密資訊以字面值嵌入環境變數範本。** 請使用 `${secret:X}` 範本；背景服務（daemon）會在注入時進行解密。
- **繞過解析器（resolver）手動撰寫 Docker Compose 檔案。** 與 `omnitron.config.ts` 產生組態偏移會導致協調器不斷反覆重試與重建。

## 佈建前的就緒狀態檢查 {#readiness-before-provisioning}

在啟動環境之前，請使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。這是一項觀察作業，而非應用程式掛鉤（hooks）的空跑（dry-run）執行。它會使用與實際佈建相同的解析器來解析本機基礎設施計畫，但不會保留連接埠或註冊新的擁有者。

即使明確覆寫連接埠或憑證，系統自動推斷的資料庫與儲存貯體（bucket）需求仍會保留。針對同一容器的衝突宣告會直接拒絕該計畫，而不會靜默採用第一個應用程式的規格。無效的服務預設集（preset）會直接導致解析失敗，而不會退回使用其他舊版計畫。涵蓋範圍請參閱 [Console 就緒報告](./console.md#stacks)，自動化相關說明請參閱 [CLI 結束代碼](./cli.md#stack-management)。

## 延伸閱讀 {#see-also}

- [組態設定](./configuration.md) — `infrastructure: { ... }` 的定義位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服務參考](./services-reference.md) — `OmnitronInfra` 方法
- [架構](./architecture.md#infrastructure-subsystem) — 此子系統在整體架構中的定位
