---
sidebar_position: 8
id: "zh-tw/omnitron/infrastructure"
slug: "/zh-tw/docs/omnitron/infrastructure"
title: "基礎設施"
description: "Postgres / Redis / S3 / 自訂容器的宣告式佈建。"
locale: "zh-tw"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# 基礎設施 {#infrastructure}

Omnitron 將基礎設施視為**應用程式的宣告式相依項目**。應用程式只需宣告其所需資源（Postgres 資料庫、Redis 執行個體、自訂區塊鏈背景程式，或任何服務）。所屬的堆疊會佈建缺少的服務、解析連線參數，並在應用程式啟動時注入這些參數。節點配置或外部管理的堆疊則會使用明確的連線設定，而不會額外佈建這些服務的另一份複本。

請使用[拓撲工作區](./topology.md)來檢視配置位置與繫結關係。跨節點修復、資源感知配置與資料復原遵循[控制平面設計](./resilient-control-plane.md)；單純佈建容器並不會自動實作這些保證。

已依據 `apps/omnitron/src/infrastructure/` 驗證：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 協調編排服務
- `service-resolver.ts` — 為每個堆疊挑選合適的提供者
- `container-runtime.ts` — Docker 提供者
- `stack-infra-manager.ts` — 個別堆疊的生命週期管理
- `server-registry.ts` — 裸機連線登錄檔
- `config-normalizer.ts` — 結構描述驗證
- `host-ingress.service.ts` — 共用主機 Ingress 生命週期
- `host-ingress-config.ts` — 主機閘道組態
- `infrastructure-gate.ts` — 就緒屏障（在相依服務健全前阻擋應用程式啟動）
- `phantom-endpoint-janitor.ts` — 清理失效的解析結果
- `presets/` — 內建預設設定（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供者執行時期合約
- `types.ts` — 公開型別
:::

## 兩層宣告 {#two-layers-of-declaration}

| 層級 | 宣告內容 | 位置 |
| ----- | ---------------- | ----- |
| **生態系統** | 整個專案存在哪些服務 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **應用程式** | 此特定應用程式需要什麼 | `config/default.json` → `omnitron: { ... }` |

生態系統層負責說明「我們在連接埠 5432 執行 Postgres 並包含這些資料庫」；應用程式層負責說明「我需要透過這些環境變數存取 `main` 資料庫」。解析器會將兩者串接起來。

## 基礎設施擁有權 {#infrastructure-ownership}

相依項目探索能回答應用程式需要什麼，但不會授予每個節點佈建該相依項目或執行其遷移的權限。堆疊的 `infrastructureOwnership` 用於宣告該責任歸屬：

| 模式 | 責任歸屬 |
| --- | --- |
| `stack`（預設） | 堆疊會將探索到的需求與基礎設施宣告合併、佈建服務並負責其遷移 |
| `controller` | 產生的本機節點配置會使用控制器提供的連線設定來啟動應用程式；其 `managedOrigin` 用於識別來源專案／堆疊 |
| `external` | 堆疊會針對明確組態的現有服務啟動應用程式；由外部維運人員負責佈建與遷移 |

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

控制器仍須對來源堆疊的基礎設施負責。重新啟動其節點配置時，不得將應用程式需求重新解讀為新的 `sample/deployed` 容器、替換預設資料庫／Redis 端點，或重新執行遷移。產生的配置會保留已解析的應用程式組態及其明確的來源繫結。這套機制規範了 Omnitron 的佈建與遷移階段；應用程式自有的啟動掛鉤仍遵循應用程式本身的組態，且必須遵守相同的擁有權原則。

非擁有模式僅適用於本機應用程式配置，不適用於控制器的遠端／叢集堆疊。這些模式會拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略屬於其他堆疊的生態系統預設值；請明確提供應用程式連線設定。當只有部分相依項目位於外部時，擁有權堆疊仍可使用個別服務的外部覆寫。擁有權診斷能將這些情況與 Docker 背景程式無法使用區分開來。在透過適當檢查驗證端點可連線性、憑證與結構描述之前，外部服務的就緒狀態仍為**未知**；跳過佈建並不足以證明資料庫已就緒。

當堆疊轉為非擁有狀態時，擁有權重新整理可釋放過時的處理程序內監視器。它不會停止或移除容器、變更磁碟區或執行遷移。具有 `managedOrigin` 但沒有明確擁有權模式的舊版配置，在遷移前會處於安全關閉（fail-closed）失敗狀態。較舊的未繫結產生組態無法從其名稱識別；它需要經過稽核的來源繫結與相容的執行時期。新的產生器不會回溯修復執行中的節點。

使用 `--keep-infrastructure` 進行維護停止時，也會保留持久性的保留原則。經過檢閱的保留啟動會重新檢查現有的原生資源，而不進行佈建或重新執行設定與遷移。一般啟動與自動啟動無法繞過該原則。恢復保留的發行版本時，請遵循[保留啟動檢閱](./cli.md#restart-with-preserved-infrastructure)；僅在確實有意進行變更時，才選擇另外檢閱的協調流程。

## 就緒狀態包含必要的服務設定 {#readiness-includes-required-service-setup}

執行中的容器、成功的原生健康狀態探測，以及已完成的服務設定，是三項獨立的事實。Omnitron 會保留這三者的狀態。具有 `postProvision` 的預設設定必須順利完成，基礎設施才會進入就緒狀態。PostgreSQL 資料庫建立與必要擴充套件，以及停用匿名存取的 MinIO 貯體建立，皆屬於必要設定。部分成功並不允許堆疊回報就緒；診斷訊息會指出失敗的宣告。

請使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 來檢視設定狀態與原因。Console 會在 Containers 與堆疊基礎設施中顯示相同的佐證資料。Docker 健康狀態欄仍保留原生探測結果；在失敗的設定旁仍可能顯示 `healthy`。`pending` 表示設定尚未完成、`ready` 確認已針對觀測到的容器世代完成設定，而 `failed` 則會包含其失敗原因。缺少設定觀測紀錄代表**尚未驗證**；較舊的背景程式或僅含原生資訊的清單無法證明設定已成功。當本機背景程式無法使用時，未指定範圍的 `infra status` 會標記僅含原生的資料。

若未指定 `--stack`，清查範圍會涵蓋此機器。若指定 `--stack example/dev`，控制器會解析公開的專案與堆疊，然後依其登錄的擁有權標籤選取本機容器。對於遠端或叢集堆疊，結果會來自其各個節點。回報零個服務的節點，會與未回報其清查資料的節點分別標示。不完整的逐節點涵蓋會傳回非零結束代碼，並保留來自有回應節點的資料列。若控制器無法解析所請求的堆疊，指令會回報失敗。

當原生健康狀態允許時，失敗的設定會以有界退避進行重試。這不會重新啟動原本健全的容器。新的容器識別碼、重新啟動時間或變更的設定宣告都會使先前的確認失效。後端交接會保留觀測紀錄；原生輪詢無法清除失敗的設定紀錄。較舊的後端在復原後不會強制執行這些新的設定診斷。

自訂預設設定掛鉤必須具備冪等性，並在任何必要步驟失敗時擲出錯誤。所選映像檔中必須存在 PostgreSQL 擴充套件。即使貯體是由較舊組態所建立，MinIO 設定重試仍會將其還原為 `anonymous=none`。設定錯誤會使用 Titan 診斷機制，並在截斷文字前將已知的服務憑證遮罩。基礎設施就緒結果並不證明應用程式結構描述遷移、外部服務或端對端應用程式健康狀態已就緒；這些項目各有獨立的檢查。

原生迴歸檢查 `node test/runtime/preset-readiness.mjs dist`（建置後從 `apps/omnitron` 執行）需要預先快取的 PostgreSQL 與 MinIO 預設映像檔。它只會建立沒有網路或已發佈連接埠、具備受限 CPU／記憶體與記憶體支援資料的私人容器，並在之後移除這些確切的容器。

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

每個項目支援兩種格式：

- **預設設定簡寫** — `{ preset: 'postgres', config?: {...} }`。預設設定登錄檔會將其展開為完整的 `IServiceRequirement`。
- **完整需求** — 用於自訂服務的直接 `IServiceRequirement` 物件。

### 內建預設設定 {#built-in-presets}

| 預設設定 | 類型 | 預設連接埠 | 備註 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可組態擴充套件、資料庫、版本 |
| `redis` | cache | `6379` | 可組態 maxmemory 原則 |
| `minio` | storage | `9000` (API), `9001` (console) | 貯體、配額、公開／私人 |
| `openresty` | gateway | `8080` | 掛載 `configDir`、可熱重載 Lua |
| `tor` | daemon | 可組態 | 支援隱藏服務 |

預設設定具有版本控制：升級 omnitron 版本可能會變更預設設定的預設值，但每個專案都會釘選自己的生態系統組態。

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

目前仍可運作以維持向後相容性，但往後統一的 `services: { ... }` 對應表才是標準格式。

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

解析器會將此設定與生態系統層級宣告合併，並產生個別應用程式的環境變數注入。

### 簡寫布林值 {#shorthand-booleans}

| 宣告 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共用的 Postgres 中為此應用程式自動建立一個資料庫；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（預設設定架構支援替代方案；目前僅內建提供 `postgres`） |
| `"redis": true` | 在共用的 Redis 容器中自動指派一個 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 共用 MinIO 上的預設貯體（除非透過 `image` / `docker.image` 釘選，否則從隨附的 MinIO Dockerfile 建置） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 具備配額的具名貯體 |

TypeScript 介面上雖然存在 `database.dedicated` 與 `redis.dedicated` 以供未來相容，但解析器**不會讀取**它們 — 堆疊中的每個應用程式皆共用同一個 PostgreSQL 容器（各自獨立的資料庫）與同一個 Redis 容器（各自獨立的 DB 索引）。當應用程式需要隔離的伺服器時，請使用獨立的堆疊或明確的 `serviceOverrides.external` 主機。

### 自訂基礎設施 {#custom-infrastructure}

對於需要超出預設設定之基礎設施的應用程式，請在 `infrastructure: { <name>: {...} }` 下宣告完整的 `IServiceRequirement`。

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

| 範本 | 解析結果 |
| -------- | ----------- |
| `${host}` | 佈建器解析的主機名稱／IP |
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

`networkMode` 讓單一宣告能依環境不同進行差異化佈建：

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

**基礎設施閘門**（`infrastructure-gate.ts`）會阻擋應用程式啟動，直到每個 `critical: true` 的服務皆處於健全狀態。非關鍵服務則採盡力而為（best-effort）原則。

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

- `external: { host, ports }` — 停用佈建，改為指向現有伺服器。
- `docker: { ... }` — 覆寫 Docker 組態。
- `bareMetal: { ... }` — 覆寫裸機組態。
- `disabled: true` — 在此堆疊中完全跳過此服務。

覆寫也可以使用 `<appName>/<serviceName>` 鍵來限定至特定應用程式範圍：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供者 {#docker-provider}

Docker 是 `dev` / `test` 堆疊的預設選項。此提供者會執行以下步驟：

1. 拉取映像檔（若本機尚無）。
2. 若容器網路不存在則予以建立。
3. 使用宣告的連接埠 / 磁碟區 / 環境變數啟動容器。
4. 輪詢 Docker 的健康檢查直到恢復健康（或達到 `startupTimeout`）。
5. 向解析器回報 `ContainerState`。

容器生命週期會進行協調——提供者會定期驗證宣告的服務是否與執行中的容器相符。發生偏移的容器會被重新啟動；孤立的容器則會被移除。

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

請注意，`volumes` 是一個**對應表**（`name → path | spec`），而非陣列；容器環境變數則為 `environment`（而非 `env`）。此處沒有 `privileged` / `capabilities` 欄位。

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

記憶體大小採用 Docker 的二進位單位。正數的 RAM 上限或保留量必須至少為 6 MiB；保留量不得超過非零的硬性上限。保留量是軟性目標，而非硬性上限。將記憶體或 CPU 設為零會移除該限制；這不會設定交換空間（swap）。CPU 數值必須為有限值、非負數，且能以奈秒級 CPU（nano CPU）精確表示。將共享記憶體大小設為零會選用 Docker 的預設值。頂層的 `docker.shmSize` 若有設定，將會覆寫 `docker.resources.shmSize`。

驗證會在建立網路、磁碟區或容器之前執行。建立完成後，Omnitron 會檢查實際的 Docker `HostConfig`，包括 CPU 配額覆寫；僅有期望規格標籤並不足以證明限制已強制生效。相同的觀察結果也會參與基礎設施協調與交接納管流程。

**既有部署：**早期版本可能會保留資源宣告而未將其傳遞給 Docker。現在協調程序會將這些容器回報為需要重新建立，包括有狀態服務。請在維護時段之前檢查計畫、具名磁碟區、映像檔釘選版本以及實際限制。後端交接必須拒絕不符的基礎設施，而非靜默接受；當需要重新建立時，預期會產生替換用的容器 ID。既有的具名磁碟區會被重複使用，但替換容器將會中斷服務。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

具名磁碟區會依需求建立，並在容器重新啟動後保留資料。繫結掛載（bind mount）則會原封不動地從主機路徑讀取資料。

## 裸機提供者 {#bare-metal-provider}

針對 `prod` 堆疊（或任何不希望使用 Docker 的環境），請宣告裸機佈建提示（provisioning hints）。這些設定會告訴 Omnitron 如何在目標主機上安裝 / 定位 / 驗證服務：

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

對於不由您管理的外部主機，建議使用帶有 `external: { host, ports }` 的堆疊 `serviceOverride`（請見下文）——這會停用佈建並僅建立連線配置。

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

此處沒有服務探索層（無 `consul` / `k8s` 提供者）——裸機設定僅描述安裝方式與磁碟上的配置。即時的外部端點會透過 `serviceOverrides.external` 進行連線。

### 追蹤主機套件 {#tracking-host-packages}

在使用主機相依項目的裸機變體下宣告這些相依性。例如，使用系統 Tor 代理伺服器的服務可以追蹤主機發行版的穩定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

選用的 HTTPS 套件庫會選擇其 `<VERSION_CODENAME>/main` 二進位檔通道。請在節點上設定帶有範圍限制的 `Signed-By` 金鑰。若未指定套件庫，則會由主機的 APT 原則來選取候選版本。諸如 `Requires=tor@default.service` 的 systemd 相依性僅用於排序服務，並不帶有任何套件版本限制。

`omnitron infra inspect <project>/<stack>` 會讀取本機索引並回報已安裝版本與候選版本、套件鎖定（hold）狀態以及來源不符情況。管理員可在 Console 的 **Stacks → Diagnose → Inspect hosts** 檢視相同的證據。堆疊佈建會在解析版本之前，於無特權的私有 `0700` APT 狀態目錄中重新整理套件清單。預覽會列出所有新增的遞移相依項目。佈建會再次檢查所選項目，並拒絕移除、降級、變更其他已安裝套件或變更相依性集合的操作。套件維護者指令碼可能會重新啟動服務，因此請在維護時段內檢視即時升級。套件檢查會在檢視與佈建時執行。若您需要在兩次部署之間進行更新，請在主機上設定排程修補維護。

針對以已驗證封存檔（而非發行版套件）形式提供的裸機服務，請宣告 `binaryRelease`（包含 `name`、`version`、`executables`，以及每個架構的 `archives[arch]`，其中含 `url`、`sha256` 與選用的 `directory`）。佈建程序會使用主機的 Python 3.9+ 驗證器來驗證封存檔摘要，並將可執行檔解壓縮至 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker 的 `tor` 預設設定具有獨立的套件生命週期。其 Alpine 3.24 進入點會在啟動時從穩定分支解析 Tor，即使容器中已安裝該套件亦然。執行中的程序會保留目前的二進位檔直到重新啟動為止。請分別檢視系統代理伺服器與洋蔥閘道器。

## 容器狀態 {#container-state}

`OmnitronInfra` RPC 服務會公開：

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

`omnitron infra status` / `omnitron infra ps` 會輸出此資訊。

僅當容器處於 `running` 狀態時，健康狀態才是目前的 Docker 探針結果。已停止、暫停或正在重新啟動的容器會回報其生命週期狀態與 `health: none`；Docker 先前執行時儲存的探針結果不會被重複用做目前的判定。只有在容器處於 `running` 狀態、`exitCode` 為安全整數，且奈秒級精確度比較確認 `completedAt >= startedAt` 時，才會將 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）填入 `IStackInfraStatus['services'][name]`——來自較早容器實例的探針即使發生在同一毫秒內也會被捨棄。`healthCheck` 是最近一次完成之原生探針的診斷中繼資料（與彙總的 `health` 不同，且在沒有更新的探針完成前，它可能會在多次輪詢間重複出現）。保留准入（preservation admission）與 `doctor`（`infra.health-probe`）會強制要求最新的原生探針：如果目前 `(containerId, startedAt)` 最近一次完成的探針遺失、過時（預設超過 60 秒，或超過 `interval + timeout`）或失敗（`exitCode !== 0` 或 `failingStreak > 0`），Docker 彙總的 `healthy` 字串便不再足夠；保留預檢（preservation preflight）會以 `probe-unverified` 加以阻擋。結束失敗、OOM 終止及其原因仍保留於 `error` 中。相同的讀數會提供給 CLI、Console（**Not ready**）與拓撲使用。

在本機 Docker 守護程序重新啟動後，若在兩分鐘內有同級容器重新啟動，則以結束代碼 `255` 結束的保留 `always`/`unless-stopped` 容器會自動復原；而重新載入的 checkout gateway 會針對替換的工作程序驗證其掛載樹與 Lua 位元組（請使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 來銜接較舊的後端）。

## 協調迴圈 {#reconcile-loop}

常駐程式（daemon）內部會執行一個定期協調器：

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

協調器每 30 秒執行一次，也會依需求觸發（`omnitron infra up` /
`infra down`）。

### 套用變更後的宣告 {#applying-changed-declarations}

重新讀取專案設定後，啟動已停止或失敗的堆疊時會再次解析目前的基礎設施宣告。本機管理器與接收端節點會透過相同的佈建路徑套用此計畫。現有的觀察器（observer）會被重複使用；其首次宣告並非永久快取。啟動已在執行中的堆疊仍維持冪等性，且不會部署設定變更。

映像檔、環境變數、掛載、命令或原生健康檢查若有變更，會經過標準的規格協調流程。僅受影響的容器會被重建；未變更的服務則保留其原生識別身分。具名磁碟區（named volume）會保持原位。變更資料庫或儲存貯體（bucket）設定時，即使容器規格未變，也會使先前的就緒狀態結果失效，且必要的設定必須再次成功完成。替換容器可能會中斷受影響的服務：在套用變更後的宣告前，請先規劃該次中斷並驗證資料與結構（schema）相容性。

在替換先前的定義之前，會先完整解析候選方案。先前的健康掃描、原生協調與端點清理作業會先排空（drain）完成。並行執行的佈建、停止、擁有權重新整理或後端交接，無法針對同一個堆疊靜默認可互相衝突的操作。失敗的重試會保留觀察器以及已接受的期望狀態，以利診斷與重試。無效的解析則會保留先前的定義不動。

移除宣告會釋放其觀察器，但**不會**刪除該容器或其資料。明確移除仍須針對堆疊所擁有的資源走標準的經審查停止路徑。僅限監控的擁有權重新整理同樣保持獨立：它無法變更保留中容器的規格。

建置完成後，從 `apps/omnitron` 執行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可演練原生重新設定、冪等重試，以及搭配保留磁碟區哨兵（sentinel）進行的經審查停止／啟動流程。此測試治具使用來自已快取 `alpine:3.24` 的兩個隔離容器，不公開任何連接埠，並在驗證完成後僅移除其自身的容器與暫時磁碟區。

### 你停止的容器又自己啟動了 {#a-container-you-stopped-comes-back}

這是維運人員最常先遇到的情況，而且很容易誤以為是其他問題。**任何已宣告但未在執行的服務，都會在一個週期（tick）內重新啟動**——在你停止它之後最多 30 秒，`docker stop` 看起來就像是失效了一樣。常駐程式會記錄 `Service not running — auto-restarting`。

在嘗試針對基礎設施重現中斷情境前，值得先了解這點：`docker stop sample-dev-redis` 的效果只會維持到下一個協調週期，而不會讓服務持續保持停止。容器本身的 `RestartCount` 仍維持為 `0`（這並非 Docker 所為），而 `StartedAt` 時間戳記會往前推進——這正是區分它與 Docker 重新啟動原則的方式。若要讓服務保持停止狀態，請透過 `omnitron infra down` 停止它（這是明確宣告的意圖，而非協調器需要修正的組態飄移），或是執行一個不由常駐程式管理的拋棄式容器。

### 何時會停止重試 {#when-it-stops-trying}

重新啟動失敗會進入指數退避（exponential backoff）：從 30 秒開始，每次加倍直到上限 15 分鐘。針對執行中但處於 **unhealthy** 狀態的容器進行復原時，會採用相同的延遲時間，並計入每一次重建嘗試，包含建立成功但新容器尚未變為健康的嘗試。`starting`、未知的健康狀態以及成功的建立呼叫，皆不構成復原完成。當執行中的容器被觀測為 `healthy`（或未宣告原生探針）且沒有失敗的必要設定時，才會清除該延遲。退避狀態在常駐程式的診斷日誌中皆可檢視。

針對不健康容器執行復原必須同時符合以下所有條件：

- 針對同一個完整容器 ID 與 `StartedAt`，須有多次不同且已完成並失敗的 Docker 探針檢查；重複讀取同一筆快取結果不算作另一次失敗。
- 自首次有效觀測到該不健康執行個體起至少經過 60 秒，且在該期限當下或之後出現一次新的失敗。
- 最後一次探針檢查距今不超過 60 秒，且時間戳記不能位於未來或早於目前容器的啟動時間。若缺少原生證據或證據無效，容器會保留原位，並記錄復原正在等待的原因。
- 重試延遲已到期，且在移除前立即執行過一次全新的原生檢查。若容器已復原、重新啟動或已被替換，則取消該移除決定。

Docker 本身的 `restarting` 狀態交由其原生的重新啟動原則處理。自動健康復原與一般佈建共用同一把單容器變更鎖，且兩者皆須在監控擁有權交接前排空完成。只有符合 Omnitron 配置標籤的確切原生 ID 才能被移除。探針命令的輸出會從 `healthCheck` 中排除；其中繼資料僅包含完成時間與結束代碼，因此命令輸出不會透過此診斷欄位外洩。

後端交接會保留原生失敗證據與重試延遲。匯入較舊的快照會開啟一個新的確認視窗：歷史輪詢次數無法證明屬於各自獨立的失敗。回退（rollback）至較舊的後端版本時，會恢復該版本的復原原則，而不會保留較新版本的安全性保證。

若要驗證 Docker 實際的探針時間戳記與經過的寬限期，請在建置後從 `apps/omnitron` 執行 `node test/runtime/native-health-recovery.mjs dist`。該測試會在單一拋棄式容器中使用已快取的 `alpine:3.24` 映像檔，配置 0.25 CPU、32 MiB 記憶體，且不設定網路、連接埠或磁碟區。它會觀測實際的失敗與復原過程至少 60 秒，隨後僅移除其自身的容器。

## 幽靈端點清理器 {#phantom-endpoint-janitor}

當機或被移除的應用程式會在狀態存放區中留下過時的環境變數注入項目。幽靈端點清理器（phantom janitor）會清除這些項目：

- 僅被已移除應用程式參照的端點 → 標記為幽靈（phantom）。
- 超過保留時間視窗的幽靈端點會從狀態存放區中移除。
- 除非明確要求，否則不會移除底層的 Docker 容器（維運人員可能會希望保留相關資料）。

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

`:` 前方的字串是範本中使用的邏輯名稱；`{ secret: 'X' }` 則指向常駐程式加密密鑰存放區中的鍵值（`omnitron secret set X ...`）。密鑰會在**注入時期**解析，絕不會寫入磁碟。

## 每個服務的健康檢查 {#health-checks-per-service}

健康檢查是一個單一的可區分 `{ type, target }` 配對，而非一組巢狀的探針區塊：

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
    auth?: { user: string; password: string };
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

共有四種探針類型：`http`、`tcp`、`command` 與 `jsonrpc`（適用於 JSON-RPC 2.0 常駐程式與 RPC 節點）。基礎設施閘道（infrastructure gate）會依據這些檢查結果來決定何時解除相依應用程式的啟動閘門。

### 受限邊界的 JSON-RPC 探針與私有探針帳號 {#bounded-jsonrpc-probes}

JSON-RPC 健康檢查會保留其現有的 `CMD-SHELL` 命令與 `containerSpecHash`，除非你選擇啟用 `boundedProbe: true`（明確指定的 `docker.healthCheck` 一律優先）。切換 `boundedProbe` 會改變不可變的 Docker 健康檢查設定，無論開啟或關閉皆須經過審查後的容器替換流程（`--infrastructure preserve` 會拒絕規格不相符的變更）：

- **編列預算的逾時與安全 `curl` 旗標：** 外層 Docker `timeout` 必須大於等於 `2ms`（預設為 `'10s'`）。Omnitron 會將總傳輸時間預算設為 Docker 逾時時間的 80%，連線逾時則為該值的一半且上限為 `2s`（下限為 `1ms`；例如 `10s` → 連線 `2s`、`--max-time` `8s`），並執行 `curl -q -sf --globoff --noproxy '*'`（停用 `.curlrc`、Proxy 與 URL 萬用字元展開）。若未設定 `requireResult`，則會以 `exec curl ... --output /dev/null` 取代外層 Shell。
- **嚴格的 JSON-RPC 2.0 驗證（`requireResult: true`）：** 需要在容器內具備 `boundedProbe: true`、`curl` 8.4+ 與 `jq`。它會將回應大小限制在 `--max-filesize 65536`（64 KiB），並驗證 curl 結束代碼為 `0`、HTTP `200`，以及單一 JSON-RPC 2.0 物件（`jsonrpc == "2.0"`、`id == "health"`、無 `error` 欄位、`has("result")`、`.result != null`——`false` 與 `0` 皆為有效值——且須為有限數值）。若缺少 `jq`，探針會判定失敗；回應主體與剖析錯誤皆會被捨棄，以免探針輸出外洩。
- **由保管庫佈建的探針憑證（`probeNetrcFile` / `probeNetrcAuth`）：** 使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 來佈建或輪替憑證，此命令會寫入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位於權限 `0700` 目錄中的 `0600` 檔案）。在 `docker.volumes` 中以唯讀方式掛載其**上層目錄**（`readonly: true`，切勿直接綁定單一檔案，因為那會在原子性輪替後仍鎖定舊的 inode），接著設定 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，並省略行內 `auth`。使用 Cookie 驗證的常駐程式則需要自訂 `command` 或 `docker.healthCheck`。

## API 閘道整合 {#api-gateway-integration}

當設定了 `gateway`（預設組態或自訂）時，Omnitron 會依據你的 `configDir` 加上自動產生的上游映射表，具象化產生一份 OpenResty 設定檔。這項作業由 `gateway-generator.ts` 負責。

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

這代表即使你的應用程式處理程序更換了連接埠，維運人員撰寫的 nginx 設定也不需要跟著修改——自動產生的上游映射表一律會指向目前的位置。當路由至本機 Unix domain socket 時，請設定 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 僅會在 TCP 上游有所需要時，才開啟條件式的主機 TCP 防火牆規則。

## 主機擁有的公開 Ingress {#host-owned-public-ingress}

對於多租戶的正式環境 Linux 主機，`OmnitronInfra` 會獨立於應用程式堆疊與背景服務重新啟動之外，擁有單一公開的 OpenResty 容器。該容器帶有專用的 `omnitron.host-ingress.*` 標籤，並刻意省略 `omnitron.managed`、專案與堆疊標籤，使堆疊拆解與一般的 `infra down` 永遠不會選取它。狀態與私有的不可變憑證快照存放在 `~/.omnitron/host-ingress`（備份時請套用嚴格的權限）；發佈作業會針對以 `@sha256:...` 摘要固定的映像檔使用 `--pull never`、Linux `flock` 鎖定，以及受限的容器資源上限（`1` 個 worker、`1` 顆 CPU、`256 MiB` RAM、`64` 個 PID、`64 MiB` tmpfs）。

主機只需設定一次（設定完成後即為不可變；控制監聽器僅繫結至 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 與 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主機與未知的 TLS SNI 將會遭到拒絕。

應用程式會透過以完整 `(project, stack, app)` 擁有者元組為索引鍵的比較並交換（compare-and-swap）世代來發佈路由（僅在首次發佈時使用 `expectedGeneration: null`；上游端點僅限於字面的 `127.0.0.1` 或 `::1`；`maxBodyBytes` 預設為 `16 MiB`，有效範圍為 `1–128 MiB`）：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 唯讀狀態：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 唯讀准入檢查（擁有權、保留連接埠、結構描述、憑證 SAN／金鑰比對；回報 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可變暫存區與實際的 `nginx -t` 檢查，且不會變更 `current`（`nativeConfigValidated: true`，並回傳 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 不可分割的符號連結發佈與迴圈（loopback）世代確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除單一 `(project, stack, app)` 擁有者，同時保持其他租戶完整無損 |
| `omnitron --json infra ingress restore <manifest>` | 在不影響其他租戶的情況下，將單一擁有者回復至受 `expectedGeneration` + `expectedOwnerRevision` 保護的 `fromGeneration` |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二個租戶加入之前，回復初始 sequence-1 的舊版來源接管 |
| `omnitron --json infra ingress recover` | 在當機後完成或回復中斷的發佈或接管日誌（journal） |

若要在部署期間將單一租戶設為維護模式而不干擾其他租戶，請保留其網域、TLS 與 `reservedPorts`，並將其位置（locations）替換為 `[{ "path": "/", "deny": 503 }]`（會回傳 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要從應用程式擁有的主機網路來源進行初始遷移，請在首次執行 `validate`/`apply` 時提供 `takeover` 描述子（`containerId`、`containerName`、`expectedLabels` 以及固定的分葉 DER `certificateSha256` 探測）；`stack start --infrastructure preserve --dry-run` 會在 `retainedIngress` 下追蹤已驗證的前代容器。現在完整的 `stack stop` 可以在撤回原始專案的路由後完成移除該專案，並在驗證較新的服務世代、作用中的主機代理與已退役的前代身分之同時，於未完成的停止過程中封鎖自動重建。請參閱
[HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md)。

## 儲存根目錄與批次保留 {#storage-roots-and-batch-reservations}

會讓本機磁碟區或 MinIO 物件儲存空間持續成長的長期執行作業，可以透過控制器擁有的 SQLite 保留機制來協調容量，而不必互相搶佔剩餘磁碟空間。請使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 儲存 VM 映像檔、後端儲存與暫存目錄的執行個體本機檔案系統識別資訊（`device` + `inode`）（初始值可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，並持久化儲存於 `SavedDaemonConfig.storageRoots` 下，且永遠不會在 RPC 背景服務設定中公開）。在已設定虛擬儲存根目錄的受管主背景服務上，這些相同的根目錄也會啟用[控制器指標保留空間保護](./observability.md#metric-persistence-and-confirmation)。

有兩個公開子路徑公開了共用的准入與預算輔助程式：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`）— 橫跨共用裝置、各掛載點上限與 VM／後端儲存／暫存根目錄保留峰值成長空間（考量 `minio-data` 的 `2x` 成長），依據最新觀測結果提交每個批次（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`），並在控制器重新啟動後保留未結算的票證（ticket）。在 `StorageBatch` 上傳入 `observedSettlement: true`，即可要求 `submitStorage`/`settleStorage` 具備精確的票證一致性，並在釋放容量之前完成符合目前擁有者與拓撲的最新寫入後觀測（`settleStorage({ ticket, outcome, snapshot })`）（若舊版控制器在回傳的租約中省略了 `observedSettlement: true`，`runStorageBatch` 會取消未提交的保留並回傳 `{ state: 'reconcile', batch }`，而非退回至未受保護的寫入）。在回覆遺失後，請先透過 `OmnitronInfra.storageStatus` 進行調節，再重新結算或提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`）— 計算每個檔案系統的保留空間（總容量的 1/64，限制在 1–8 GiB 之間）與 MinIO 寫入餘裕（未知大小分段的 1% 下限加 1 GiB，或已知大小分段的 `2x`）。Console 的 **Containers → Check space** 與 `omnitron doctor --volumes-only` 皆讀取這些相同的餘裕設定。

### 受信任的儲存作業與有界本機日誌 {#trusted-storage-jobs}

對於必須在 worker 當機後存活且不能重複執行或過早釋放已保留容量的受信任排程器，請將 `openStorageJournal` 與 `bindStorageJob` 配對使用（請參閱
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)）：

- **原則固定（`StorageJobPolicy`）**：固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 個不重複的 `(service, role)` 目的地（`role` 為 `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 位元十六進位 `containerId`、`startedAt`、絕對路徑 `mount`、正數 `maxBytes`），以及選填的 `maxScratchBytes`。任何 `'postgres-data'` 的固定設定都必須為同一個 `service` 搭配對應的 `'postgres-wal'` 固定設定（反之亦然）。
- **執行時期與檔案系統不變量（`openStorageJournal`）**：會延遲載入 `node:sqlite`，且需要 **POSIX + 具備 `enableDefensive` 與 `StatementSync.prototype.iterate` 的 `node:sqlite`**（測試基準版本：**Node.js 24.13.0**）。日誌路徑必須是位於由 `process.getuid()` 擁有之 `0700` 目錄內、無符號連結的標準路徑，且為單一連結的 `0600` 檔案（建議使用 `umask 077`），並搭配儲存在 SQLite 外部的穩定 32 位元組 `integrityKey`（在 `close()` 時清零）。在佈建期間請傳入**一次** `create: true`，並在一般啟動時省略它。所有中繼資料與每個插槽（slot）的記錄皆採用固定寬度填補並以 HMAC-SHA256 密封，因此終端更新永遠不會在達到容量上限時讓資料庫膨脹，且磁碟上不會出現任何明文的業務 ID、擁有者、掛載點或雜湊值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 預設為 `1024` 個生命週期 ID（包含已結算與已回復的項目）。`store.capacity()` 會回報 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — 當 `maxEntries = 1024` 時，`maxDatabaseBytes` 為 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 為 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），而 `quotaBytes` 為 `25.75 MiB`。耗盡 ID 預算或檔案系統配額會擲出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、`reason: 'limit' | 'storage'`）。
- **執行與復原**：僅對先前未曾見過的已授權操作呼叫 `store.approve(approval)`，持久化儲存回傳的 `StorageJobKey`，並執行 `jobs.run(key.id)`。`run(id)` 使用 `observedSettlement: true`，在消耗單一持久結算憑證前會先驗證目前的擁有者與收據（若在最後一次讀取收據期間存取權限過期，仍會保留結算資格），並在任何不確定結果下回傳 `{ state: 'reconcile', batch }`。重新啟動後，請在不帶 `create: true` 的情況下重新開啟日誌，驗證 `store.matchesApproval(reconstructed, savedKey)`，並呼叫 `jobs.reconcile(savedKey.id)` — `reconcile` 永遠不會保留、提交或執行新工作，也永遠不會呼叫 `approve()`。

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

當將堆疊從舊版主機擁有的基礎架構（`postgres`、`minio`、`nominatim`）遷出時，`OmnitronRetainedBindings`（`omnitron retained-bindings`）會作為明確的託管人通訊協定透過本機 Unix Socket 執行，並使用雙向 Ed25519 + X25519 ECDH-ES/A256GCM 密封：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 印出用於雙向密封的託管人公開金鑰身分 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 依據精確的宣告摘要核准經過審查的舊版繫結票證 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 將已核准的繫結膠囊密封或套用至新的輸出檔案 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤銷先前核准的繫結票證 |

## CLI 介面 {#cli-surface}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建所有基礎架構 |
| `omnitron infra down` | 依觀測到的 Docker ID 停止並移除擁有的獨立容器。其磁碟區將會保留。舊版的 `--volumes` 旗標會回傳錯誤。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本機主機清冊，或所選堆疊的觀測容器與設定 |
| `omnitron infra logs [service] [-f] [-n N]` | 即時追蹤容器日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會回傳用戶端結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--dry-run]` | 依相依性順序解析並執行工作區套件遷移指令碼。使用 `--dry-run` 可檢查套件。 |
| `omnitron infra reset --yes` | 重建擁有的獨立容器並重複使用其現有磁碟區。 |

當同一部主機上的多個堆疊具有相同的服務時，請明確選取所屬的堆疊。CLI 會比對專案與堆疊標籤，並依 ID 開啟受檢視的容器。若缺少指定範圍的應用程式資料庫，指令將會以錯誤結束。對於遠端堆疊，請在其節點上開啟終端機並在該處執行指令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整參考：[CLI / 基礎架構](./cli.md#infrastructure)。

## 失敗模式 {#failure-modes}

| 症狀 | 原因 | 修正方式 |
| ------- | ----- | --- |
| 應用程式卡在「waiting for infrastructure」 | 關鍵服務狀態不健康或逾時 | 執行 `omnitron infra status` 檢查；調高 `startupTimeout` |
| `omnitron infra up` 回報連接埠衝突 | 兩個 stack 競爭同一個連接埠 | 在 stack 設定中使用 `portOffsets` |
| 協調器（Reconciler）持續重新建立容器 | 映像檔已變更但快取過期 | 執行 `docker pull` 或 `omnitron infra reset` |
| 應用程式中出現幽靈環境變數 | 舊的服務宣告未清除 | 幽靈清理程式（Phantom janitor）會自動處理；請在保留視窗過後重新執行 |
| 健康檢查通過但應用程式無法連線 | 網路防火牆或 Docker 網路不匹配 | 確認容器位於正確的網路上；檢查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在應用程式程式碼中硬編碼 `DATABASE_URL`。** 這個子系統的核心目的就是自動注入該變數，請直接讀取 `process.env.DATABASE_URL`。
- **在重要服務上略過 `critical: true`。** 若未設定此項目，應用程式會在資料庫就緒前啟動並發生嚴重崩潰。預設值為 `true`，請保持預設即可。
- **在 dev 與 staging 之間共用 `redis` 執行個體卻未設定資料庫偏移量。** 這會導致鍵空間（keyspace）衝突。請使用 `portOffsets` 與 `redisDbOffset`。
- **使用容器重設來清空資料庫。** 重設操作會保留具名磁碟區（named volume）。請使用資料庫本身經過審查的維護程序來變更其內容。
- **在環境變數範本中直接以明文字串嵌入密鑰。** 請使用 `${secret:X}` 範本；背景常駐程式會在注入時自動解密。
- **繞過解析器而手動撰寫 Docker compose。** 與 `omnitron.config.ts` 之間的設定偏移會導致協調器不斷反覆重試（thrashing）。

## 佈建前的就緒檢查 {#readiness-before-provisioning}

在啟動環境之前，請先使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。這是一項觀測操作，而非應用程式 hook 的試執行（dry-run）。它會使用與實際佈建相同的解析器來解析本機基礎設施計畫，但不會保留連接埠或註冊新的擁有者。

即使明確覆寫了連接埠或憑證設定，系統仍會保留自動推斷的資料庫與儲存貯體（bucket）需求。若針對同一個容器出現衝突的宣告，系統會直接拒絕該計畫，而不會靜默選擇第一個應用程式的規格。無效的服務預設集（preset）會直接導致解析失敗，而非退回至其他舊版計畫。如需了解涵蓋範圍與自動化整合方式，請參閱[Console 就緒報告](./console.md#stacks)與[CLI 結束代碼](./cli.md#stack-management)。

## 延伸閱讀 {#see-also}

- [組態設定](./configuration.md) — `infrastructure: { ... }` 所在位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服務參考](./services-reference.md) — `OmnitronInfra` 方法
- [架構](./architecture.md#infrastructure-subsystem) — 此子系統在整體架構中的定位
