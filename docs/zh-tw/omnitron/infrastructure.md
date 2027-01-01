---
sidebar_position: 8
id: "zh-tw/omnitron/infrastructure"
slug: "/zh-tw/docs/omnitron/infrastructure"
title: "基礎設施"
description: "Postgres / Redis / S3 / 自訂容器的宣告式布建。"
locale: "zh-tw"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# 基礎設施 {#infrastructure}

Omnitron 將基礎設施視為**應用程式的宣告式相依性**。應用程式宣告其所需的資源（Postgres 資料庫、Redis 執行個體、自訂區塊鏈常駐程式等任何項目）。所屬的堆疊會布建缺少的服務、解析連線參數，並在應用程式啟動時注入這些參數。節點配置或由外部管理的堆疊會使用明確的連線設定，而不會另外布建一份相同的服務。

請使用[拓撲工作區](./topology.md)來檢視配置位置與繫結關係。跨節點修復、資源感知配置與資料復原皆遵循[控制平面設計](./resilient-control-plane.md)；僅布建容器本身並無法實現這些保證。

已依據 `apps/omnitron/src/infrastructure/` 驗證：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 協調器服務
- `service-resolver.ts` — 為每個堆疊挑選合適的提供者
- `container-runtime.ts` — Docker 提供者
- `stack-infra-manager.ts` — 每個堆疊的生命週期
- `server-registry.ts` — 裸機連線登錄檔
- `config-normalizer.ts` — 結構描述驗證
- `host-ingress.service.ts` — 共用主機 Ingress 生命週期
- `host-ingress-config.ts` — 主機閘道設定
- `infrastructure-gate.ts` — 就緒閘門（在相依項目健康之前阻擋應用程式啟動）
- `phantom-endpoint-janitor.ts` — 清理無效的解析結果
- `presets/` — 內建預設設定（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供者執行時期合約
- `types.ts` — 公開型別
:::

## 兩層宣告 {#two-layers-of-declaration}

| 層級 | 宣告內容 | 位置 |
| ----- | ---------------- | ----- |
| **生態系統** | 整個專案有哪些服務 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **應用程式** | 此特定應用程式需要什麼 | `config/default.json` → `omnitron: { ... }` |

生態系統層負責說明「我們在連接埠 5432 上執行 Postgres 並提供這些資料庫」；應用程式層則說明「我需要透過這些環境變數存取 `main` 資料庫」。解析器會將兩者串接在一起。

## 基礎設施擁有權 {#infrastructure-ownership}

相依性探索回答的是應用程式需要什麼，但這並不代表每個節點都有權限布建該相依性或執行其遷移。堆疊的 `infrastructureOwnership` 用於宣告該項職責：

| 模式 | 職責 |
| --- | --- |
| `stack`（預設） | 堆疊會將探索到的需求與基礎設施宣告合併、布建服務，並負責其遷移 |
| `controller` | 產生的本機節點配置會使用控制器提供的連線設定來啟動應用程式；其 `managedOrigin` 用於識別來源專案／堆疊 |
| `external` | 堆疊會針對明確設定的現有服務啟動應用程式；由外部維運人員負責布建與遷移 |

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

控制器仍需對來源堆疊的基礎設施負責。重新啟動其節點配置時，不得將應用程式需求重新解讀為新的 `sample/deployed` 容器、替換預設資料庫／Redis 端點，或重新執行遷移。產生的配置會保留已解析的應用程式設定及其明確的來源繫結。這適用於 Omnitron 的布建與遷移階段；應用程式自有的啟動勾點仍遵循應用程式本身的設定，且必須遵守相同的擁有權原則。

非擁有模式僅適用於本機應用程式配置，不適用於控制器的遠端／叢集堆疊。這些模式會拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略屬於其他堆疊的生態系統預設值；請明確提供應用程式連線設定。當只有部分相依性位於外部時，擁有基礎設施的堆疊仍可針對個別服務使用外部覆寫。擁有權診斷資訊能將這些情況與無法使用的 Docker 常駐程式區分開來。在透過適當檢查驗證端點可連線性、認證與結構描述之前，外部服務的就緒狀態仍為**未知**；跳過布建並不能證明資料庫已準備就緒。

當堆疊轉為非擁有模式時，擁有權重新整理可以釋放已過時的處理程序內監視器。它不會停止或移除容器、變更磁碟區，也不會執行遷移。具有 `managedOrigin` 但未明確指定擁有權模式的舊版配置在完成遷移前會以失敗關閉（fail closed）。較舊且未繫結的產生設定無法從其名稱識別；它需要經過稽核的來源繫結與相容的執行時期。新的產生器不會回溯修復正在執行的節點。

使用 `--keep-infrastructure` 進行維護停止時，也會保留持久的保留原則。經過審查的保留啟動會重新檢查現有的原生資源，而不會重新布建或重新執行設定與遷移。一般啟動與自動啟動無法繞過此原則。恢復保留的發行版本時，請遵循[保留啟動審查](./cli.md#restart-with-preserved-infrastructure)；僅在確實打算套用相關變更時，才選擇另外審查的協調作業。

## 就緒狀態包含必要的服務設定 {#readiness-includes-required-service-setup}

執行中的容器、成功的原生健康狀況探測，以及已完成的服務設定，這三者是各自獨立的事實。Omnitron 會保留這三項資訊。具有 `postProvision` 的預設設定必須順利完成，基礎設施才會進入就緒狀態。PostgreSQL 資料庫建立與必要擴充功能，以及停用匿名存取的 MinIO 儲存貯體建立，皆屬於必要設定。部分成功不允許堆疊回報為就緒；診斷資訊會指出失敗的宣告。

請使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 來查看設定狀態與原因。Console 在「Containers」與堆疊基礎設施中會顯示相同的證據。Docker 健康狀況欄位仍維持為原生探測結果；即使設定失敗，該欄位仍可能顯示為 `healthy`。`pending` 表示設定尚未完成，`ready` 確認已觀察到的容器世代已完成設定，而 `failed` 則包含其失敗原因。缺少設定觀察結果代表**未經驗證**；較舊的常駐程式或僅含原生資訊的清單無法證明設定已成功。當本機常駐程式無法使用時，未指定範圍的 `infra status` 會將僅含原生資訊的資料標示出來。

未加上 `--stack` 時，清查範圍涵蓋本機。加上 `--stack example/dev` 時，控制器會解析公開的專案與堆疊，然後依其已註冊的擁有權標籤選取本機容器。對於遠端或叢集堆疊，結果會來自其各個節點。回報零個服務的節點會與未回報其清查結果的節點分開識別。不完整的節點涵蓋率會傳回非零結束代碼，並保留來自有回應節點的資料列。若控制器無法解析要求的堆疊，命令會回報失敗。

當原生健康狀況允許時，失敗的設定會以有上限的輪詢退避機制進行重試。這不會重新啟動原本健康的容器。新的容器身分、重新啟動時間或變更的設定宣告都會使先前的確認失效。後端交接會保留觀察結果；原生輪詢無法抹除失敗的設定狀態。較舊的後端在復原後不會強制執行這些新的設定診斷規則。

自訂預設設定勾點必須具備冪等性，並在任何必要步驟失敗時擲出例外。PostgreSQL 擴充功能必須存在於所選映像中。即使是由較舊設定建立的儲存貯體，MinIO 設定重試也會還原 `anonymous=none`。設定錯誤會使用 Titan 診斷機制，並在截斷文字前遮罩已知的服務認證。基礎設施就緒結果並不代表應用程式結構描述遷移、外部服務或端對端應用程式健康狀況已通過驗證；這些項目各自有獨立的檢查機制。

原生迴歸檢查 `node test/runtime/preset-readiness.mjs dist`（建置後於 `apps/omnitron` 執行）需要已快取的 PostgreSQL 與 MinIO 預設映像。它只會建立沒有網路或發佈連接埠、具備受限 CPU／記憶體與記憶體支援資料的私人容器，並在之後移除這些完全相同的容器。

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
| `postgres` | database | `5432` | 可設定擴充功能、資料庫、版本 |
| `redis` | cache | `6379` | 可設定 maxmemory 原則 |
| `minio` | storage | `9000` (API)、`9001` (console) | 儲存貯體、配額、公開／私人 |
| `openresty` | gateway | `8080` | 掛載 `configDir`，支援熱重載的 Lua |
| `tor` | daemon | 可設定 | 支援隱藏服務 |

預設設定具有版本區別：升級 omnitron 版本可能會變更預設設定的預設值，但每個專案都會鎖定自己的生態系統設定。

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

基於向後相容性仍可運作，但統一的 `services: { ... }` 對應表是未來的標準格式。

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

解析器會將此設定與生態系統層級的宣告合併，並產生每個應用程式的環境變數注入內容。

### 簡寫布林值 {#shorthand-booleans}

| 宣告 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共用的 Postgres 中為此應用程式自動建立一個資料庫；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（預設設定架構支援其他選項；目前僅內建 `postgres`） |
| `"redis": true` | 在共用的 Redis 容器中自動指派一個 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 在共用的 MinIO 上使用預設儲存貯體（除非透過 `image` / `docker.image` 鎖定，否則由隨附的 MinIO Dockerfile 建置） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 具備配額的具名儲存貯體 |

TypeScript 介面中存在 `database.dedicated` 與 `redis.dedicated` 以保留未來相容性，但解析器**不會讀取**它們 — 同一個堆疊中的每個應用程式都會共用一個 PostgreSQL 容器（各自獨立的資料庫）與一個 Redis 容器（各自獨立的 DB 索引）。當應用程式需要隔離的伺服器時，請使用獨立的堆疊或明確的 `serviceOverrides.external` 主機。

### 自訂基礎設施 {#custom-infrastructure}

對於需要預設設定以外基礎設施的應用程式，請在 `infrastructure: { <name>: {...} }` 下宣告完整的 `IServiceRequirement`。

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

### 環境變數範本 {#env-variable-templating}

`env` 值支援三種範本預留位置：

| 範本 | 解析結果 |
| -------- | ----------- |
| `${host}` | 布建器解析出的主機名稱／IP |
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

應用程式在啟動時會收到字面值 `SEARCH_URL=http://localhost:9200` 與 `SEARCH_API_KEY=<decrypted value>`。

### 網路模式 {#network-modes}

`networkMode` 讓同一份宣告能依不同環境進行差異化布建：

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

可在堆疊層級或透過環境變數設定 `networkMode`；解析器會挑選相符的變體。

## 布建流程 {#provisioning-flow}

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

**基礎設施閘門**（`infrastructure-gate.ts`）會阻擋應用程式啟動，直到所有 `critical: true` 的服務皆處於健康狀態為止。非關鍵服務則採盡力而為（best-effort）方式處理。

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

- `external: { host, ports }` — 停用布建，指向現有伺服器。
- `docker: { ... }` — 覆寫 Docker 設定。
- `bareMetal: { ... }` — 覆寫裸機設定。
- `disabled: true` — 針對此堆疊完全略過此服務。

覆寫也可以透過 `<appName>/<serviceName>` 鍵值設定為應用程式範圍：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供者 {#docker-provider}

Docker 是 `dev` / `test` 堆疊的預設選擇。此提供者會執行以下步驟：

1. 拉取映像檔（若本機不存在）。
2. 若缺少容器網路，則建立該網路。
3. 使用宣告的埠 / 磁碟區 / 環境變數啟動容器。
4. 輪詢 Docker 的健康檢查（healthcheck），直到狀態為健康（或達到 `startupTimeout`）。
5. 向解析器回報 `ContainerState`。

容器生命週期會持續進行協調——提供者會定期驗證所宣告的服務是否與執行中的容器相符。發生組態漂移的容器會被重新啟動；孤立的容器則會被移除。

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

請注意，`volumes` 是一個**對應表**（`name → path | spec`），而非陣列，且容器環境變數欄位為 `environment`（而非 `env`）。此外並沒有 `privileged` / `capabilities` 欄位。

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

記憶體大小採用 Docker 的二進位單位。正值的 RAM 限制或保留量必須至少為 6 MiB；保留量不可超過非零的硬性限制。保留量屬於軟性目標，而非硬性上限。將記憶體或 CPU 設為零會移除該項限制，並不會設定交換空間（swap）。CPU 數值必須為有限、非負，且能以奈秒級 CPU（nano CPUs）精確表示的數值。共用記憶體大小設為零時，將選用 Docker 的預設值。若頂層 `docker.shmSize` 存在，將會覆寫 `docker.resources.shmSize`。

驗證會在建立網路、磁碟區或容器之前執行。建立完成後，Omnitron 會檢查實際的 Docker `HostConfig`（包含 CPU 配額覆寫）；僅憑期望規格標籤並不足以證明限制已確實強制套用。這項實際觀測結果也會納入基礎架構協調與移交接管（handoff adoption）的流程中。

**既有部署注意事項：** 較早期的版本可能會保留資源宣告，卻未將其傳遞給 Docker。現在協調程序會將這類容器（包含具狀態服務）回報為需要重新建立。請在維護時段之前，先檢查執行計畫、具名磁碟區、映像檔釘選版本（image pins）與實際限制。後端移交必須拒絕不相符的基礎架構，而非靜默接受；當需要重新建立時，預期會產生替換後的容器 ID。既有的具名磁碟區將會被重複使用，但容器替換會造成服務中斷。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

具名磁碟區會依需求建立，並在容器重新啟動後保留資料。繫結掛載（bind mounts）則會直接按原樣讀取主機路徑。

## 裸機提供者 {#bare-metal-provider}

對於 `prod` 堆疊（或任何不希望使用 Docker 的環境），請宣告裸機佈建提示（provisioning hints）。這些設定會告知 Omnitron 如何在目標主機上安裝 / 定位 / 驗證服務：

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

對於不受您管理的外部主機，建議使用帶有 `external: { host, ports }` 的堆疊 `serviceOverride`（見下文）——這會停用佈建流程，僅負責建立連線。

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

此處沒有服務探索層（沒有 `consul` / `k8s` 提供者）——裸機組態僅描述安裝與磁碟上的檔案配置。運作中的外部端點則透過 `serviceOverrides.external` 進行連接。

### 追蹤主機套件 {#tracking-host-packages}

在使用主機相依套件的裸機變體（variant）下宣告這些相依性。例如，使用系統 Tor 代理的服務可以追蹤該主機發行版的穩定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

選用的 HTTPS 套件庫會選取其 `<VERSION_CODENAME>/main` 二進位套件通道。請在節點上搭配限定範圍的 `Signed-By` 金鑰進行設定。若未指定套件庫，主機的 APT 政策會自動選取候選版本。像 `Requires=tor@default.service` 這類 systemd 相依性僅用於規範服務啟動順序，並不帶有任何套件版本限制。

`omnitron infra inspect <project>/<stack>` 會讀取本機索引並回報已安裝與候選版本、套件保留狀態（package holds）以及來源不相符的情況。管理員也可以在 Console 中的 **堆疊 → 診斷 → 檢查主機（Stacks → Diagnose → Inspect hosts）** 檢視相同的佐證資料。堆疊佈建會在解析版本之前，於非特權的私有 `0700` APT 狀態目錄中重新整理套件清單。預覽畫面會列出所有新增的遞移相依套件（transitive dependencies）。佈建時會再次檢查選取結果，並拒絕任何移除、降級、變更其他已安裝套件或變更相依套件集合的操作。套件維護者指令碼可能會重新啟動服務，因此請在維護時段內檢視線上升級作業。套件檢查會在檢視與佈建時執行；若需要在兩次部署之間進行更新，請在主機上設定排程修補維護。

對於以經驗證的封存檔（verified archives）而非發行版套件形式發布的裸機服務，請宣告 `binaryRelease`（包含 `name`、`version`、`executables`，以及依架構區分、內含 `url`、`sha256` 與選用 `directory` 的 `archives[arch]`）。佈建程序會驗證封存檔雜湊摘要，並使用主機上的 Python 3.9+ 驗證器將執行檔解壓縮至 `/opt/omnitron/binaries/<name>/<version>` 目錄下。

Docker `tor` 預設組態（preset）具有獨立的套件生命週期。其 Alpine 3.24 進入點（entrypoint）會在啟動時從穩定分支解析 Tor，即使容器內已經安裝過該套件亦同。執行中的程序在重新啟動前會持續保留其當前的二進位執行檔。請分別獨立檢查系統代理與洋蔥閘道（onion gateway）。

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

`omnitron infra status` / `omnitron infra ps` 會印出此狀態資訊。

僅當容器處於 `running` 狀態時，健康狀態才反映當前的 Docker 探測結果。已停止、暫停或正在重啟的容器會回報其生命週期狀態與 `health: none`；Docker 先前執行階段所儲存的探測結果不會被重複拿來作為當前的判定依據。只有在容器處於 `running` 狀態、`exitCode` 為安全整數，且奈秒級精確度比較確認 `completedAt >= startedAt` 時，系統才會將 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）填入 `IStackInfraStatus['services'][name]`——即使在同一毫秒內，來自較早期容器執行實體的探測結果也會被捨棄。`healthCheck` 是最近一次完成之原生探測的診斷中繼資料（不同於彙總的 `health`，且在沒有更新的探測完成前，多次輪詢可能會重複顯示同一筆結果）。保留准許（preservation admission）與 `doctor`（`infra.health-probe`）都會強制要求最新的原生探測結果：若當前 `(containerId, startedAt)` 的最新已完成探測遺失、過時（預設超過 60 秒或 `interval + timeout`）或失敗（`exitCode !== 0` 或 `failingStreak > 0`），僅有 Docker 的彙總 `healthy` 字串已不足以通過；保留預檢（preservation preflight）將會以 `probe-unverified` 予以阻擋。結束失敗、OOM 終止（OOM kills）及其原因仍可透過 `error` 欄位取得。相同的讀取結果會同步提供給 CLI、Console（**尚未就緒（Not ready）**）與拓撲檢視使用。

在本機 Docker 守護程序重新啟動後，若同組中有其他容器在兩分鐘內重新啟動，系統會自動復原以結束代碼 `255` 結束且保留策略為 `always`/`unless-stopped` 的容器；而重新載入的檢出閘道（checkout gateway）會針對替換後的工作程序（replacement workers）驗證其掛載的檔案樹與 Lua 位元組（請使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 來橋接較舊的後端）。

## 協調迴圈 {#reconcile-loop}

Daemon 內部會執行一個週期性的協調器（reconciler）：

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

協調器每 30 秒執行一次，並可依需求手動觸發（`omnitron infra up` /
`infra down`）。

### 套用變更後的宣告 {#applying-changed-declarations}

重新讀取專案組態後，啟動已停止或失敗的 stack 會再次解析目前的基礎設施宣告。本機管理員與接收節點會透過相同的佈建路徑套用此計畫。現有的 observer 會被重複使用；其首次宣告並非永久快取。啟動已在執行中的 stack 仍具冪等性，不會部署組態變更。

映像檔、環境變數、掛載、命令或原生健康檢查若有變更，會進入正常的規格協調流程。僅受影響的容器會被重新建立；未變更的服務會保留其原生識別身分。具名磁碟區（named volumes）會保留在原地。即使容器規格未變更，更改資料庫或 bucket 設定也會使先前的就緒結果失效，且必要的設定必須再次成功。容器替換可能會中斷受影響的服務：在套用變更後的宣告之前，請先規劃該次中斷並驗證資料與結構描述（schema）的相容性。

在替換先前的定義之前，會先解析完整的候選設定。先前的健康掃描、原生協調與端點清理會先排空。並行佈建、停止、擁有權重新整理或後端交接無法對同一個 stack 靜默確認相互衝突的操作。重試失敗會保留 observer 與已接受的目標狀態，以利診斷與重試。無效的解析會讓先前的定義維持原樣。

移除宣告會釋放其 observer；這**不會**刪除該容器或其資料。若要明確移除，仍須對 stack 所擁有的資源執行一般的經審核停止路徑。僅供監控的擁有權重新整理也維持獨立：它無法變更保留容器的規格。

建置完成後，請從 `apps/omnitron` 執行
`node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，以測試原生重新組態、冪等重試，以及帶有保留磁碟區哨兵（sentinel）的經審核停止／啟動流程。此測試夾具（fixture）使用來自快取 `alpine:3.24` 的兩個隔離容器，不公開任何連接埠，並在驗證完成後僅移除其自身的容器與暫存磁碟區。

### 你停止的容器又重新啟動了 {#a-container-you-stopped-comes-back}

這是維運人員最常最先遇到的分支行為，而且很容易被誤認為其他問題。**未在執行中的已宣告服務會在一個 tick 內重新啟動** — 在你停止它之後最多 30 秒內，`docker stop` 看起來就像是沒生效一樣。Daemon 會記錄 `Service not running — auto-restarting`。

在嘗試對基礎設施重現服務中斷狀況之前，有件事值得了解：`docker stop sample-dev-redis` 的效果只會維持到下一個協調 tick，而不會讓服務持續保持停止。容器自身的 `RestartCount` 會維持為 `0` — 這不是 Docker 重啟的 — 而 `StartedAt` 時間會往後推進，這就是你區分它與 Docker 重啟策略的方式。若要讓服務持續保持停止，請透過 `omnitron infra down` 停止它（這屬於已宣告的意圖，而非協調器需要修正的偏移），或是執行一個不受 daemon 管理的免洗容器。

### 何時停止嘗試 {#when-it-stops-trying}

失敗的重啟會進入指數退避（exponential backoff）：從 30 秒開始，每次倍增，上限為 15 分鐘。針對執行中但為 **unhealthy** 的容器進行復原時，會採用相同的延遲並計算每一次重新建立的嘗試，包括成功建立但新容器尚未變為健康的狀況。`starting`、未知的健康狀態以及成功的建立呼叫，都不代表已完成復原。當執行中的容器被觀測為 `healthy`（或未宣告原生探測），且沒有失敗的必要設定時，便會清除該延遲。退避狀態仍會在 daemon 的診斷日誌中可見。

不健康復原（unhealthy recovery）必須同時滿足以下所有條件：

- 針對相同完整容器 ID 與 `StartedAt` 的不同次已完成且失敗的 Docker 探測；重複讀取單一快取結果不會算作另一次失敗。
- 自首次有效觀測到該不健康執行個體（incarnation）起至少經過 60 秒，且在該期限當下或之後有新的失敗紀錄。
- 最近一次探測距今不超過 60 秒，且時間戳記不在未來或早於目前容器的啟動時間。若缺少原生證據或證據無效，容器會保留在原地，並記錄復原等待的原因。
- 在移除前夕，重試延遲已到期且剛完成一次最新的原生檢查（native inspection）。已復原、已重啟或已被替換的容器會取消該移除決定。

Docker 自身的 `restarting` 狀態交由其原生重啟策略處理。自動健康復原與一般佈建使用相同的單一容器變更鎖（per-container mutation lock），且兩者都會在交接監控擁有權之前完成排空。唯有符合 Omnitron 配置標籤的精確原生 ID 才能被移除。探測命令的輸出會從 `healthCheck` 中排除；中繼資料僅包含完成時間與結束代碼（exit code），因此命令輸出不會透過此診斷欄位外洩。

後端交接會保留原生失敗證據與重試延遲。匯入較舊的快照會啟動新的確認視窗：歷史輪詢次數無法證明屬於不同的失敗事件。回復（rollback）至較舊的後端會還原該版本的復原策略；它不會保留較新版本的安全保證。

若要驗證 Docker 真實的探測時間戳記與經過的寬限期，請在建置完成後從 `apps/omnitron` 執行
`node test/runtime/native-health-recovery.mjs dist`。該測試會在單一可拋棄式容器中使用快取的 `alpine:3.24` 映像檔，配置 0.25 CPU、32 MiB 記憶體，且無網路、連接埠或磁碟區。它會觀測實際的失敗與復原過程至少 60 秒，隨後僅移除其自身的容器。

## 幽靈端點清理器 {#phantom-endpoint-janitor}

當機或被移除的應用程式會在狀態存放區（state store）中留下過時的環境變數注入。幽靈清理器（phantom janitor）會清理這些項目：

- 僅被已移除應用程式參照的端點 → 標記為幽靈（phantom）。
- 超過保留時間視窗的幽靈端點會從狀態存放區中移除。
- 除非明確要求，否則不會移除底層的 Docker 容器（維運人員可能希望保留資料）。

## 基礎設施中的機密資訊 {#secrets-in-infrastructure}

透過每個服務的 `secrets` 進行宣告：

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

`:` 之前的字串是在範本中使用的邏輯名稱；`{ secret: 'X' }` 則是指 daemon 加密機密存放區中的鍵值（`omnitron secret set X ...`）。機密資訊會在**注入時**解析 — 絕不會寫入磁碟。

## 每個服務的健康檢查 {#health-checks-per-service}

健康檢查是一組單一的可辨識 `{ type, target }` 配對，而非一組巢狀的探測區塊：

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

共有四種探測類型 — `http`、`tcp`、`command` 與 `jsonrpc`（適用於 JSON-RPC 2.0 daemon 與 RPC 節點）。基礎設施閘道（infrastructure gate）會依據這些檢查結果決定何時為相依應用程式放行啟動閘門。

### 有界 JSON-RPC 探測與私有探測帳號 {#bounded-jsonrpc-probes}

除非你選擇啟用 `boundedProbe: true`（明確指定的 `docker.healthCheck` 永遠具有最高優先權），否則 JSON-RPC 健康檢查會保留其既有的 `CMD-SHELL` 命令與 `containerSpecHash`。切換 `boundedProbe` 會改變不可變的 Docker 健康檢查設定，無論開啟或關閉皆須進行經審核的容器替換（`--infrastructure preserve` 會拒絕規格不相符的變更）：

- **預算逾時與安全的 `curl` 旗標：** 需要外層 Docker 的 `timeout >= 2ms`（預設為 `'10s'`）。Omnitron 會將總傳輸時間預算設為 Docker 逾時時間的 80%，連線逾時則設為該值的一半，上限為 `2s`（最小為 `1ms`；例如 `10s` → `2s` 連線逾時、`8s` `--max-time`），並執行 `curl -q -sf --globoff --noproxy '*'`（停用 `.curlrc`、Proxy 與 URL globbing）。在未啟用 `requireResult` 的情況下，會以 `exec curl ... --output /dev/null` 取代外層 shell。
- **嚴格的 JSON-RPC 2.0 驗證（`requireResult: true`）：** 要求 `boundedProbe: true`，且容器內須具備 `curl` 8.4+ 與 `jq`。它會將回應大小上限設為 `--max-filesize 65536`（64 KiB），並驗證 curl 結束代碼為 `0`、HTTP `200`，以及單一 JSON-RPC 2.0 物件（`jsonrpc == "2.0"`、`id == "health"`、無 `error` 欄位、`has("result")`、`.result != null` — `false` 與 `0` 皆為有效值 — 且為有限數字）。缺少 `jq` 會導致探測失敗；回應主體與剖析錯誤都會被捨棄，以免探測輸出外洩。
- **由 Vault 佈建的探測憑證（`probeNetrcFile` / `probeNetrcAuth`）：** 使用
  [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest)
  佈建或輪替憑證，該指令會寫入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（於 `0700` 目錄中的 `0600` 檔案）。在 `docker.volumes` 中以唯讀方式掛載其**父目錄**（`readonly: true`，切勿直接綁定單一檔案，否則在原子性輪替時會固定指向舊的 inode），接著設定 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，並省略內嵌的 `auth`。採用 Cookie 驗證的 daemon 則需要自訂 `command` 或 `docker.healthCheck`。

## API 閘道整合 {#api-gateway-integration}

當設定了 `gateway`（預設組態或自訂組態）時，Omnitron 會從你的 `configDir` 加上自動產生的 upstream 對應表，具體化產生一份 OpenResty 組態。此作業由 `gateway-generator.ts` 負責執行。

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

這表示即使應用程式行程變更了連接埠，維運人員撰寫的 nginx 組態也不必修改 — 自動產生的 upstream 對應表永遠會指向目前的位置。當路由至本機 Unix domain socket 時，請設定 `GATEWAY_UPSTREAM_TRANSPORT=unix`；僅當 TCP upstream 有需要時，Omnitron 才會開啟條件式的主機 TCP 防火牆規則。

## 主機擁有的公開 Ingress {#host-owned-public-ingress}

對於多租戶正式環境 Linux 主機，`OmnitronInfra` 會獨立於應用程式堆疊（stack）與背景常駐程式（daemon）重啟之外，單獨持有一個公開的 OpenResty 容器。該容器帶有專用的 `omnitron.host-ingress.*` 標籤，並刻意省略 `omnitron.managed`、project 與 stack 標籤，因此堆疊拆解與一般的 `infra down` 永遠不會選取到它。狀態與私有的不可變憑證快照位於 `~/.omnitron/host-ingress`（請使用嚴格權限進行備份）；發佈時會針對以 `@sha256:...` 摘要鎖定的映像檔使用 `--pull never`、Linux `flock` 鎖定，以及受限的容器資源上限（`1` 個 worker、`1` 顆 CPU、`256 MiB` 記憶體、`64` 個 PID、`64 MiB` tmpfs）。

設定主機一次即可（設定完成後即為不可變；控制監聽器僅繫結至 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 與 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主機與未知的 TLS SNI 都會被拒絕。

應用程式會透過以完整 `(project, stack, app)` 擁有者元組（tuple）為鍵值的比較並交換（compare-and-swap）世代機制來發佈路由（僅在首次發佈時使用 `expectedGeneration: null`；上游位址僅限字面上的 `127.0.0.1` 或 `::1`；`maxBodyBytes` 預設為 `16 MiB`，限制範圍為 `1–128 MiB`）：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 唯讀狀態：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 唯讀准入檢查（擁有權、保留連接埠、結構描述、憑證 SAN/金鑰相符性；回報 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可變暫存區與實際 `nginx -t` 驗證，不更動 `current`（`nativeConfigValidated: true`，回傳 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子性符號連結（symlink）發佈與迴路（loopback）世代確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除單一 `(project, stack, app)` 擁有者，同時保持其他租戶不受影響 |
| `omnitron --json infra ingress restore <manifest>` | 在 `expectedGeneration` + `expectedOwnerRevision` 保護下，將單一擁有者回滾至 `fromGeneration`，且不影響其他租戶 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二個租戶加入之前，回滾初始序列 1 的舊版來源接管 |
| `omnitron --json infra ingress recover` | 在當機後完成或回滾中斷的發佈或接管日誌（journal） |

若要在部署期間將單一租戶置於維護模式而不干擾其他租戶，請保留其網域、TLS 與 `reservedPorts`，並將其 locations 替換為 `[{ "path": "/", "deny": 503 }]`（會回應 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要從應用程式擁有的主機網路來源進行初始遷移，請在第一次執行 `validate`/`apply` 時提供 `takeover` 描述子（包含 `containerId`、`containerName`、`expectedLabels` 與固定的分葉憑證 DER `certificateSha256` 探測）；`stack start --infrastructure preserve --dry-run` 會在 `retainedIngress` 下追蹤已驗證的前身容器。完整的 `stack stop` 現在可以在其路由撤回後完成移除原始專案，同時驗證後續服務世代、作用中的主機 Proxy 與已退役的前身身分，並在停止尚未完成期間封鎖自動重建。請參閱 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md)。

## 儲存根目錄與批次預留 {#storage-roots-and-batch-reservations}

會使本機磁碟區或 MinIO 物件儲存空間增長的長期執行作業，可以透過控制器擁有的 SQLite 預留機制來協調容量，而非彼此競爭可用的磁碟空間。請使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 儲存 VM 映像檔、後備儲存（backing storage）與暫存（scratch）目錄的執行個體本機檔案系統識別資訊（`device` + `inode`）（初始值可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，並持久化儲存於 `SavedDaemonConfig.storageRoots` 下，且永遠不會在 RPC daemon 設定中公開）。

兩個公開子路徑公開了共用的准入與預算輔助函式：

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — 跨共用裝置、各掛載點上限以及 VM/後備/暫存根目錄預留峰值成長空間（考量 `minio-data` 的 `2x` 成長），根據最新的觀測結果（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`）提交每個批次，並在控制器重啟期間保留未結清的憑單（ticket）。若回應遺失，請在重新結算或再次提交前，透過 `OmnitronInfra.storageStatus` 進行核對。
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — 計算每個檔案系統的預留空間（容量的 1/64，限制在 1–8 GiB 之間）與 MinIO 寫入餘裕（1% 下限加上未知大小分段所需的 1 GiB，或已知大小分段的 `2x`）。Console 的 **Containers → Check space** 與 `omnitron doctor --volumes-only` 都會讀取這些相同的邊際值。

## 保留的基礎設施繫結 {#retained-infrastructure-bindings}

當將堆疊從舊版主機擁有的基礎設施（`postgres`、`minio`、`nominatim`）遷移出來時，`OmnitronRetainedBindings`（`omnitron retained-bindings`）會透過本機 Unix Socket 作為明確的保管人協定（custodian protocol）執行，並使用雙向 Ed25519 + X25519 ECDH-ES/A256GCM 封存（sealing）：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 印出用於雙向封存的保管人公開金鑰身分 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 依據確切的宣告摘要，核准已檢閱的舊版繫結憑單 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 將已核准的繫結封裝（capsule）封存或套用至新的輸出檔案 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤銷先前已核准的繫結憑單 |

## CLI 介面 {#cli-surface}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建所有基礎設施 |
| `omnitron infra down` | 依據觀測到的 Docker ID 停止並移除擁有的獨立容器。其磁碟區會被保留。舊版的 `--volumes` 旗標會回傳錯誤。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本機主機清單，或所選堆疊的已觀測容器與設定狀態 |
| `omnitron infra logs [service] [-f] [-n N]` | 即時追蹤或檢視容器日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會回傳用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--dry-run]` | 依相依性順序解析並執行工作區套件的遷移腳本。使用 `--dry-run` 可檢視套件。 |
| `omnitron infra reset --yes` | 重新建立擁有的獨立容器並重複使用其現有磁碟區。 |

當同一部主機上的多個堆疊都有相同的服務時，請明確選取所屬的堆疊。CLI 會比對 project 與 stack 標籤，並依 ID 開啟受檢視的容器。若找不到對應範圍的應用程式資料庫，指令將會以錯誤結束。對於遠端堆疊，請在其節點上開啟終端機並於該處執行指令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整參考：[CLI / 基礎設施](./cli.md#infrastructure)。

## 失敗模式 {#failure-modes}

| 徵狀 | 原因 | 修正方式 |
| ------- | ----- | --- |
| 應用程式卡在「waiting for infrastructure」 | 關鍵服務狀態不健康或逾時 | 執行 `omnitron infra status` 檢查；調高 `startupTimeout` |
| `omnitron infra up` 回報連接埠衝突 | 兩個堆疊競爭同一個連接埠 | 在堆疊設定中使用 `portOffsets` |
| 協調器（Reconciler）持續重建容器 | 映像檔已變更但快取過時 | 執行 `docker pull` 或 `omnitron infra reset` |
| 應用程式中出現幽靈環境變數 | 舊的服務宣告未清除 | 幽靈清理程式（Phantom janitor）會自動處理；在保留期間過後重新執行 |
| 健康檢查通過但應用程式無法連線 | 網路防火牆或 Docker 網路不匹配 | 確認容器位於正確的網路上；檢查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在應用程式程式碼中寫死 `DATABASE_URL`。** 此子系統的核心目的就是自動注入該變數。請讀取 `process.env.DATABASE_URL`。
- **在必要服務上略過 `critical: true`。** 若未設定，應用程式會在資料庫就緒前就啟動並嚴重當機。預設值為 `true`；請維持不變。
- **在開發與預備（staging）環境間共用 `redis` 執行個體卻未設定資料庫偏移量。** 鍵空間（Keyspace）會發生衝突。請使用 `portOffsets` 與 `redisDbOffset`。
- **使用容器重設來清空資料庫。** 重設會保留具名磁碟區。請使用資料庫自身經過檢閱的維護程序來變更其內容。
- **在環境變數範本中以字面值嵌入密鑰。** 請使用 `${secret:X}` 範本；背景常駐程式會在注入時進行解密。
- **繞過解析器而手動撰寫 Docker Compose 檔案。** 與 `omnitron.config.ts` 產生偏差會導致協調器反覆震盪（thrashing）。

## 佈建前的就緒檢查 {#readiness-before-provisioning}

在啟動環境前，請使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。這是一項觀測操作，而非應用程式勾點（hook）的預演（dry-run）執行。它會使用與佈建相同的解析器來解析本機基礎設施計畫，而不會預留連接埠或註冊新的擁有者。

即使明確覆寫連接埠或憑證，系統仍會保留自動推斷的資料庫與儲存貯體（bucket）需求。若對同一個容器有互相衝突的宣告，系統會拒絕該計畫，而不會默默採用第一個應用程式的規格。無效的服務預設（preset）會直接導致解析失敗，而不會退回使用不同的舊版計畫。涵蓋範圍請參閱[Console 就緒狀態報告](./console.md#stacks)，自動化相關說明請參閱[CLI 結束代碼](./cli.md#stack-management)。

## 延伸閱讀 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` 所在之處
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服務參考](./services-reference.md) — `OmnitronInfra` 方法
- [架構](./architecture.md#infrastructure-subsystem) — 此部分在整體架構中的位置
