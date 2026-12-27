---
sidebar_position: 8
id: "zh-tw/omnitron/infrastructure"
slug: "/zh-tw/docs/omnitron/infrastructure"
title: "基礎設施"
description: "Postgres / Redis / S3 與自訂容器的宣告式佈建。"
locale: "zh-tw"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# 基礎設施 {#infrastructure}

Omnitron 將基礎設施視為**應用程式的宣告式相依項目**。應用程式只需宣告自己需要什麼（Postgres 資料庫、Redis 執行個體、自訂區塊鏈常駐程式，或任何服務），由所屬堆疊負責佈建缺少的服務、解析連線參數，並在應用程式啟動時將這些參數注入。節點配置或由外部管理的堆疊則會直接採用明確指定的連線設定，而不會另外佈建一份重複的服務副本。

請使用[拓撲工作區](./topology.md)來檢視配置位置與繫結關係。跨節點修復、資源感知配置與資料復原均遵循[控制平面設計](./resilient-control-plane.md)；僅僅佈建容器本身並不會實作這些保證。

已依據 `apps/omnitron/src/infrastructure/` 驗證：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 編排器服務
- `service-resolver.ts` — 為每個堆疊挑選合適的提供者
- `container-runtime.ts` — Docker 提供者
- `stack-infra-manager.ts` — 個別堆疊的生命週期管理
- `server-registry.ts` — 裸機連線登錄檔
- `config-normalizer.ts` — 結構描述驗證
- `host-ingress.service.ts` — 共用主機輸入（ingress）生命週期
- `host-ingress-config.ts` — 主機閘道設定
- `infrastructure-gate.ts` — 就緒屏障（在相依項目健康前阻擋應用程式啟動）
- `phantom-endpoint-janitor.ts` — 清理無效的解析結果
- `presets/` — 內建預設集（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供者執行時期合約
- `types.ts` — 公開型別
:::

## 兩層宣告架構 {#two-layers-of-declaration}

| 層級 | 宣告內容 | 位置 |
| ----- | ---------------- | ----- |
| **生態系統（Ecosystem）** | 整個專案存在哪些服務 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **應用程式（App）** | 這個特定應用程式需要什麼 | `config/default.json` → `omnitron: { ... }` |

生態系統層會說明「我們在 5432 連接埠執行 Postgres，並包含這些資料庫」；應用程式層則會說明「我需要透過這些環境變數存取 `main` 資料庫」。解析器會將兩者串接在一起。

## 基礎設施擁有權 {#infrastructure-ownership}

相依性探索解決的是應用程式「需要什麼」的問題，但並不會賦予每個節點佈建該相依項目或執行其資料庫遷移（migration）的權限。堆疊的 `infrastructureOwnership` 用於宣告這項責任歸屬：

| 模式 | 責任歸屬 |
| --- | --- |
| `stack`（預設） | 堆疊將探索到的需求與基礎設施宣告合併，負責佈建服務並擁有其遷移作業的執行權 |
| `controller` | 產生的本機節點配置會使用控制器提供的連線設定啟動應用程式；其 `managedOrigin` 會識別來源專案／堆疊 |
| `external` | 堆疊會針對明確設定的現有服務啟動應用程式；由外部維運人員負責佈建與遷移作業 |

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

控制器仍對來源堆疊的基礎設施負責。重新啟動其節點配置時，不得將應用程式需求重新解讀為新的 `sample/deployed` 容器、替換為預設的資料庫／Redis 端點，或重新執行遷移。產生的配置會保留已解析的應用程式設定與其明確的來源繫結。這項機制規範了 Omnitron 的佈建與遷移階段；應用程式自身擁有的啟動勾點（startup hooks）仍遵循應用程式本身的設定，且必須遵守相同的擁有權原則。

非擁有模式僅適用於本機應用程式配置，不適用於控制器的遠端／叢集堆疊。這些模式會拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略屬於其他堆疊的生態系統預設值；請明確提供應用程式連線資訊。當只有部分相依項目為外部服務時，擁有權堆疊仍可使用個別服務的外部覆寫設定。擁有權診斷資訊會將這些情況與 Docker 常駐程式無法使用的情況區分開來。在透過適當檢查驗證端點可連線性、憑證與結構描述之前，外部就緒狀態仍為 **unknown（未知）**；略過佈建並不足以證明資料庫已經就緒。

當堆疊變為非擁有模式時，擁有權重新整理作業可以釋放過時的處理程序內監視器。它不會停止或移除容器、變更磁碟區，也不會執行遷移。具有 `managedOrigin` 但沒有明確擁有權模式的舊版配置會採取安全失敗（fail closed）機制，直到完成遷移為止。較舊的未繫結產生設定無法從名稱加以識別；它需要經過稽核的來源繫結與相容的執行時期。新的產生器不會回溯修復正在執行的節點。

使用 `--keep-infrastructure` 進行維護停止時，也會保留持久的保存原則。經過審核的保存啟動（preservation start）會重新檢查現有的原生資源，而不會重新佈建或重新執行設定與遷移。一般啟動與自動啟動皆無法繞過該原則。恢復保留的發行版本時，請遵循[保存啟動審核](./cli.md#restart-with-preserved-infrastructure)；僅在刻意進行這些變更時，才選擇另外審核的協調（reconciliation）作業。

## 就緒狀態包含必要的服務設定 {#readiness-includes-required-service-setup}

容器正在執行、原生健康度探測成功，以及服務設定完成，這三者是各自獨立的事實。Omnitron 會保留這三項狀態。帶有 `postProvision` 的預設集必須順利完成，基礎設施才會進入就緒狀態。建立 PostgreSQL 資料庫與必要的擴充功能，以及建立停用匿名存取的 MinIO 貯體（bucket），皆屬於必要設定。部分成功不允許堆疊回報就緒；診斷資訊會指出失敗的宣告項目。

請使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 來檢視設定狀態與原因。Console 會在「Containers」與堆疊基礎設施中顯示相同的佐證資料。Docker 健康度欄位仍維持原生探測的結果；在失敗的設定旁邊，它仍可能顯示為 `healthy`。`pending` 表示設定尚未完成，`ready` 確認已針對觀察到的容器世代（generation）完成設定，而 `failed` 則會包含失敗原因。缺少設定觀察結果表示**未經驗證（not verified）**；較舊的常駐程式或僅限原生的清單無法證明設定已經成功。當本機常駐程式無法使用時，未指定範圍的 `infra status` 會標記僅限原生的資料。

未指定 `--stack` 時，清單範圍涵蓋此機器。指定 `--stack example/dev` 時，控制器會解析公開的專案與堆疊，然後依註冊的擁有權標籤選取本機容器。對於遠端或叢集堆疊，結果會來自其節點。回報零個服務的節點會與未回報清單的節點分開識別。不完整的個別節點涵蓋率會傳回非零的結束碼，並保留來自有回應節點的資料列。如果控制器無法解析請求的堆疊，命令會回報失敗。

當原生健康度允許時，失敗的設定會以有界退避（bounded backoff）方式重試。這不會重新啟動原本健康的容器。新的容器識別碼、重新啟動時間或變更過的設定宣告，都會使先前的確認結果失效。後端交接（handoff）會保留觀察記錄；原生輪詢無法抹除失敗的設定狀態。回復（rollback）至較舊的後端後，舊版後端不會強制執行這些新的設定診斷檢查。

自訂預設集勾點必須具備冪等性（idempotent），並在任何必要步驟失敗時擲出錯誤。PostgreSQL 擴充功能必須存在於所選的映像檔中。即使是針對舊版設定所建立的貯體，MinIO 設定重試也會還原 `anonymous=none`。設定錯誤會使用 Titan 診斷機制，並在限制文字長度之前遮罩已知的服務憑證。基礎設施就緒結果並不保證應用程式結構描述遷移、外部服務或端對端應用程式的健康狀態；這些項目各有獨立的檢查機制。

原生迴歸檢查 `node test/runtime/preset-readiness.mjs dist`（建置後從 `apps/omnitron` 執行）需要已快取的 PostgreSQL 與 MinIO 預設集映像檔。它只會建立沒有網路、沒有發佈連接埠、具備受限 CPU／記憶體與記憶體備份資料的私有容器，並在結束後移除那些確切的容器。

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

- **預設集簡寫** — `{ preset: 'postgres', config?: {...} }`。預設集登錄檔會將其展開為完整的 `IServiceRequirement`。
- **完整需求** — 用於自訂服務的直接 `IServiceRequirement` 物件。

### 內建預設集 {#built-in-presets}

| 預設集 | 類型 | 預設連接埠 | 備註 |
| ------ | ---- | ------------- | ----- |
| `postgres` | 資料庫 | `5432` | 可設定擴充功能、資料庫、版本 |
| `redis` | 快取 | `6379` | 可設定 maxmemory 原則 |
| `minio` | 儲存空間 | `9000` (API)、`9001` (Console) | 貯體、配額、公開／私有設定 |
| `openresty` | 閘道 | `8080` | 掛載 `configDir`，支援熱重載的 Lua |
| `tor` | 常駐程式 | 可設定 | 支援隱藏服務（Hidden service） |

預設集具有版本區分：調升 omnitron 版本可能會變更預設集的預設值，但每個專案都會釘選各自的生態系統設定。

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

為了向下相容目前仍可運作，但今後統一的 `services: { ... }` 對應表才是標準格式。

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

解析器會將此設定與生態系統層級的宣告合併，並產生個別應用程式的環境變數注入內容。

### 簡寫布林值 {#shorthand-booleans}

| 宣告方式 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共用的 Postgres 中為此應用程式自動建立一個資料庫；注入 `DATABASE_URL` |
| `"database": { "dedicated": true }` | 佈建專屬的 Postgres 容器 |
| `"database": { "dialect": "mysql" }` | 方言提示（預設集架構支援多種替代方案；目前僅內建提供 `postgres`） |
| `"redis": true` | 自動指派一個 Redis DB 索引；注入 `REDIS_URL` |
| `"redis": { "dedicated": true }` | 專屬的 Redis 容器 |
| `"s3": true` | 共用 MinIO 上的預設貯體 |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 具名貯體與配額設定 |

### 自訂基礎設施 {#custom-infrastructure}

對於需要預設集以外基礎設施的應用程式，請在 `infrastructure: { <name>: {...} }` 下宣告完整的 `IServiceRequirement`。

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

### 環境變數範本化 {#env-variable-templating}

`env` 的值支援三種範本預留位置：

| 範本 | 解析結果 |
| -------- | ----------- |
| `${host}` | 佈建器解析出的主機名稱／IP |
| `${port:<name>}` | 該具名連接埠的已解析連接埠號碼 |
| `${secret:<name>}` | 在執行時期解密後的密鑰（secret）值 |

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

`networkMode` 讓單一宣告能夠依據不同環境進行不同的佈建方式：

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

**基礎設施閘門（infrastructure gate）**（`infrastructure-gate.ts`）會阻擋應用程式啟動，直到所有 `critical: true` 的服務皆處於健康狀態。非關鍵服務則採盡力而為（best-effort）原則。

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

- `external: { host, ports }` — 停用佈建，指向現有的伺服器。
- `docker: { ... }` — 覆寫 Docker 設定。
- `bareMetal: { ... }` — 覆寫裸機設定。
- `disabled: true` — 針對此堆疊完全略過此服務。

覆寫設定也可以透過 `<appName>/<serviceName>` 鍵值來限定特定應用程式的範圍：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供者 {#docker-provider}

Docker 是 `dev` / `test` 堆疊的預設選擇。此提供者會：

1. 拉取映像檔（若本機尚無該映像檔）。
2. 若容器網路不存在則予以建立。
3. 使用宣告的連接埠 / 磁碟區 / 環境變數啟動容器。
4. 輪詢 Docker 的健康檢查直到狀態為健康（或達到 `startupTimeout`）。
5. 向解析器回報 `ContainerState`。

容器生命週期會持續進行協調（reconcile）——提供者會定期驗證已宣告的服務是否與執行中的容器相符。發生漂移的容器會被重新啟動；孤立的容器則會被移除。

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

請注意，`volumes` 是一個**映射**（`name → path | spec`），而非陣列；容器環境變數欄位為 `environment`（而非 `env`）。此外沒有 `privileged` / `capabilities` 欄位。

### 容器資源限制 {#container-resource-limits}

`docker.resources` 透過相同的配置器套用至服務容器與 Docker 應用程式：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

記憶體大小採用 Docker 的二進位單位。正數的 RAM 上限或保留量必須至少為 6 MiB；保留量不可超過非零的硬性上限。保留量是軟性目標，而非硬性上限。將記憶體或 CPU 設為零會移除該項限制，並不會設定交換空間（swap）。CPU 數值必須是有限、非負數，且能以奈秒 CPU（nano CPU）精確表示。共享記憶體大小為零時會選用 Docker 的預設值。若存在頂層的 `docker.shmSize`，則會覆寫 `docker.resources.shmSize`。

驗證會在建立網路、磁碟區或容器之前執行。建立完成後，Omnitron 會檢查實際的 Docker `HostConfig`（包含 CPU 配額覆寫）；僅有期望規格（desired-spec）標籤並不足以證明限制已實際生效。相同的觀察結果也會參與基礎設施協調與交接接管（handoff adoption）。

**既有部署：** 較早的版本可能會保留資源宣告而未將其傳遞給 Docker。現在協調機制會將這些容器回報為需要重建，包括有狀態服務。請在維護時段前檢視計畫、具名磁碟區、映像檔釘選版本以及實際限制。後端交接必須拒絕不相符的基礎設施，而不是靜默接受；當需要重建時，預期會產生替換後的容器 ID。既有的具名磁碟區會被重複使用，但容器替換會中斷服務。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

具名磁碟區會按需建立並在容器重啟後保留。綁定掛載（bind mount）則會直接從主機路徑原樣讀取。

## 裸機提供者 {#bare-metal-provider}

對於 `prod` 堆疊（或任何不希望使用 Docker 的環境），請宣告裸機佈建提示。這些設定會告知 Omnitron 如何在目標主機上安裝 / 定位 / 驗證服務：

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

對於不由您管理的外部主機，建議使用帶有 `external: { host, ports }` 的堆疊 `serviceOverride`（見下文）——這會停用佈建程序，僅建立連線接線。

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

這裡沒有服務探索層（沒有 `consul` / `k8s` 提供者）——裸機設定僅描述安裝方式與磁碟上的配置。即時的外部端點則是透過 `serviceOverrides.external` 進行連接。

### 追蹤主機套件 {#tracking-host-packages}

在使用主機相依性的裸機變體下宣告這些相依性。例如，使用系統 Tor 代理的服務可以追蹤該主機發行版的穩定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

選用的 HTTPS 套件庫會選擇其 `<VERSION_CODENAME>/main` 二進位檔通道。請在節點上搭配限定範圍的 `Signed-By` 金鑰進行設定。若未指定套件庫，則會由主機的 APT 原則選擇候選版本。像 `Requires=tor@default.service` 這類 systemd 相依性僅用於排序服務啟動順序，並不帶有任何套件版本限制。

`omnitron infra inspect <project>/<stack>` 會讀取本機索引並回報已安裝版本與候選版本、套件鎖定（package hold）以及來源不相符的情況。管理員可在 Console 的 **Stacks → Diagnose → Inspect hosts** 下查看相同的佐證資訊。堆疊佈建會在解析版本前重新整理索引。預覽會列出任何新的遞移相依性。佈建過程會再次檢查選擇結果，並拒絕移除、降級、變更其他已安裝套件或相依性集合有所變動的操作。套件維護者指令碼可能會重新啟動服務，因此請在維護時段內檢視線上升級。套件檢查會在檢視（inspection）與佈建（provisioning）時執行。若需要在部署之間進行更新，請在主機上設定排程修補程式維護。

Docker 的 `tor` 預設組態擁有獨立的套件生命週期。其 Alpine 3.24 進入點會在啟動時從穩定分支解析 Tor，即使容器中已經安裝了該套件亦同。執行中的處理程序會保留其目前的二進位檔直到重新啟動為止。請分別獨立檢視系統代理與洋蔥閘道（onion gateway）。

## 容器狀態 {#container-state}

RPC 服務 `OmnitronInfra` 公開了以下介面：

```typescript
interface ContainerState {
  name:        string;
  image:       string;
  status:      'not_found' | 'created' | 'running' | 'paused' | 'restarting' | 'exited' | 'dead';
  containerId?: string;
  ports?:      Record<string, number>;
  health?:     'healthy' | 'unhealthy' | 'starting' | 'none';
  healthCheck?: { completedAt: string; exitCode: number };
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

健康狀態僅在容器處於 `running` 狀態時才是當前的 Docker 探測結果。已停止、已暫停或正在重新啟動的容器會回報其生命週期狀態及 `health: none`；Docker 上一次執行時所儲存的探測結果不會被重複用作當前的判定結果。結束失敗、OOM 終止及其原因仍會保留在 `error` 中。這份相同的讀取結果會提供給 CLI、Console 與拓樸圖使用。

## 協調迴圈 {#reconcile-loop}

背景程式（daemon）內部會執行一個週期性協調器（reconciler）：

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

協調器每 30 秒執行一次，並支援按需觸發（`omnitron infra up` / `infra down`）。

### 套用變更後的宣告 {#applying-changed-declarations}

重新讀取專案組態後，啟動已停止或失敗的堆疊會再次解析目前的基礎設施宣告。本機管理員與接收節點會透過相同的佈建路徑套用此計畫。既有的觀察器（observer）會被重複使用；其首次宣告不會成為永久快取。啟動已經在執行中的堆疊仍然具備冪等性（idempotent），且不會部署組態變更。

變更映像檔、環境變數、掛載、命令或原生健康檢查時，會經過正常的規格協調流程。只有受影響的容器會被重建；未變更的服務則會保留其原生識別資訊。具名磁碟區會保持原位。即使容器規格未變，變更資料庫或儲存桶設定仍會使先前的就緒狀態（readiness）結果失效，且必要的設定必須再次成功執行。容器替換可能會中斷受影響的服務：請在套用變更後的宣告之前規劃該中斷時段，並驗證資料與結構描述（schema）的相容性。

在替換先前的定義之前，會先解析完整的候選計畫。先前的健康檢查掃描、原生協調與端點清理會先排空完成。針對同一堆疊的並行佈建、停止、所有權重新整理或後端交接，無法靜默確認互相衝突的操作。失敗的重試會保留觀察器與已接受的期望狀態，以供診斷與重試之用。無效的解析結果會讓先前的定義保持完好。

移除宣告會釋放其觀察器；但**不會**刪除該容器或其資料。若要明確移除堆疊所擁有的資源，仍需透過一般的經審核停止路徑。僅供監控的所有權重新整理也維持獨立：它無法變更保留容器的規格。

建置完成後，從 `apps/omnitron` 執行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可測試原生重新組態、冪等重試，以及搭配保留磁碟區哨兵（sentinel）的經審核停止/啟動流程。此測試裝置會使用來自快取 `alpine:3.24` 的兩個隔離容器，不發佈任何連接埠，並在驗證後僅移除其自身的容器與暫存磁碟區。

### 你停止的容器又自動回來了 {#a-container-you-stopped-comes-back}

這是維運人員最常最先遇到的情況，且很容易被誤認為其他問題。**任何已宣告但未在執行中的服務，都會在一個週期（tick）內重新啟動**——在你停止它後最多 30 秒內，`docker stop` 的效果看起來就像被復原了一樣。背景程式會記錄 `Service not running — auto-restarting`。

在嘗試對基礎設施重現中斷故障之前，有一點值得事先了解：`docker stop sample-dev-redis` 的效果只會維持到下一個協調週期，而不會讓服務持續保持停止。容器本身的 `RestartCount` 會維持為 `0`（因為這不是 Docker 所為），但 `StartedAt` 時間會往前推進，這正是將此行為與 Docker 重啟原則區分開來的關鍵。若要讓服務保持停止狀態，請透過 `omnitron infra down` 來停止它（這屬於已宣告的意圖，而非協調器需要修正的漂移），或執行一個不受背景程式管理的拋棄式容器。

### 何時會停止嘗試 {#when-it-stops-trying}

失敗的重啟會進入指數退避（exponential backoff）：從 30 秒開始，每次倍增，上限為 15 分鐘。針對執行中但為 **unhealthy** 狀態容器的復原流程會使用相同的延遲時間，並計算每一次重建嘗試，包括已成功建立但新容器尚未變為健康的嘗試。`starting`、未知健康狀態以及成功的建立呼叫，皆不構成復原完成。當執行中的容器被觀察為 `healthy`（或未宣告原生探測），且沒有失敗的必要設定時，才會清除該延遲。退避狀態在背景程式的診斷日誌中保持可見。

非健康狀態（unhealthy）復原需要滿足以下所有條件：

- 針對相同的完整容器 ID 與 `StartedAt`，存在不同的已完成且失敗的 Docker 探測；重複讀取單一快取結果不會計為另一次失敗。
- 自首次有效觀察到該非健康容器實例起算已經過至少 60 秒，且在該期限或之後有新的失敗發生。
- 最後一次探測距今不超過 60 秒，且其時間戳記既不在未來，也不早於目前容器的啟動時間。若缺少或無效的原生佐證資訊，系統會保留該容器並記錄等待復原的原因。
- 在移除前立即確認重試延遲已到期且已完成一次全新的原生檢查。若容器已復原、已重啟或已被替換，則會取消該移除決定。

Docker 自身的 `restarting` 狀態交由其原生重啟原則處理。自動健康復原與一般佈建使用相同的每容器變更鎖（per-container mutation lock），且兩者都會在監控所有權交接之前排空。只有具備相符 Omnitron 配置標籤的確切原生 ID 才能被移除。探測命令的輸出內容會排除於 `healthCheck` 之外；該中繼資料僅包含完成時間與結束代碼，因此命令輸出不會透過此診斷欄位外洩。

後端交接會保留原生失敗佐證與重試延遲。匯入較舊的快照會開啟一個新的確認視窗：歷史輪詢次數無法證明各次獨立的失敗。退回（rollback）至較舊的後端版本會還原該版本的復原原則，而不會保留較新版本的安全保證。

若要驗證 Docker 的真實探測時間戳記與經過的寬限期，請在建置完成後於 `apps/omnitron` 執行 `node test/runtime/native-health-recovery.mjs dist`。該測試會在單一拋棄式容器中使用快取的 `alpine:3.24` 映像檔，配置 0.25 CPU、32 MiB 記憶體，且無網路、連接埠或磁碟區。它會觀察實際的失敗與復原過程至少 60 秒，接著僅移除其自身的容器。

## 幽靈端點清理器 {#phantom-endpoint-janitor}

當機或被移除的應用程式會在狀態存放區中留下過時的環境變數注入設定。幽靈端點清理器（phantom janitor）會負責清理這些項目：

- 僅由已移除應用程式參照的端點 → 標記為幽靈（phantom）。
- 超過保留時間視窗的幽靈端點會從狀態存放區中刪除。
- 除非明確要求，否則不會移除底層的 Docker 容器（維運人員可能希望保留資料）。

## 基礎設施中的密鑰 {#secrets-in-infrastructure}

透過每個服務的 `secrets` 欄位進行宣告：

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

冒號 `:` 前面的字串是在範本中使用的邏輯名稱；`{ secret: 'X' }` 則參照背景程式加密密鑰存放區中的鍵值（`omnitron secret set X ...`）。密鑰會**在注入時期**才進行解析——絕不會寫入磁碟。

## 每個服務的健康檢查 {#health-checks-per-service}

健康檢查是單一可區分的 `{ type, target }` 配對，而非一組巢狀探測區塊：

```typescript
interface IServiceHealthCheck {
  type:    'http' | 'tcp' | 'command' | 'jsonrpc';
  target:  string;        // http: URL path · tcp: port name · command: shell cmd · jsonrpc: method
  interval?:    string;   // default '30s'
  timeout?:     string;   // default '10s'
  retries?:     number;   // default 5
  startPeriod?: string;   // grace before first check; default '30s'
  jsonrpc?: { port: string; method: string; path?: string; auth?: {...} };
}
```

```json
{ "healthCheck": { "type": "command", "target": "pg_isready -U postgres", "interval": "5s", "retries": 10 } }
{ "healthCheck": { "type": "tcp",  "target": "tcp" } }
{ "healthCheck": { "type": "http", "target": "/healthz", "timeout": "10s" } }
```

共有四種探測類型——`http`、`tcp`、`command` 以及 `jsonrpc`（最後一項用於區塊鏈背景程式）。基礎設施閘道（infrastructure gate）會使用這些探測結果來決定何時為相依的應用程式放行啟動閘道。

## API 閘道整合 {#api-gateway-integration}

當設定了 `gateway`（預設或自訂）時，Omnitron 會從你的 `configDir` 加上自動產生的上游（upstream）對應表，具象化產生一份 OpenResty 設定檔。這部分由 `gateway-generator.ts` 負責處理。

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

這代表你的應用程式處理程序可以切換連接埠，而維運人員撰寫的 nginx 設定檔無需修改 — 自動產生的上游對應表會始終指向目前的位置。

## CLI 介面 {#cli-surface}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 布建所有基礎設施 |
| `omnitron infra down` | 依據觀測到的 Docker ID 停止並移除所屬的獨立容器。其磁碟區會被保留。舊版 `--volumes` 旗標會回傳錯誤。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本機主機清單，或所選堆疊觀測到的容器與設定 |
| `omnitron infra logs [service] [-f] [-n N]` | 即時追蹤容器日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會回傳用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell，或在指定的資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--dry-run]` | 依相依性順序解析並執行工作區套件的遷移腳本。使用 `--dry-run` 可檢視套件。 |
| `omnitron infra reset --yes` | 重新建立所屬的獨立容器並重複使用其現有磁碟區。 |

當同一部主機上的多個堆疊擁有相同的服務時，請明確指定所屬的堆疊。CLI 會比對專案與堆疊標籤，並依 ID 開啟檢視到的容器。若找不到指定範圍內的應用程式資料庫，該指令將會以錯誤結束。對於遠端堆疊，請在其節點上開啟終端機並於該處執行指令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整參考：[CLI / 基礎設施](./cli.md#infrastructure)。

## 失敗模式 {#failure-modes}

| 症狀 | 原因 | 修正方式 |
| ------- | ----- | --- |
| 應用程式卡在 "waiting for infrastructure" | 關鍵服務狀態不健康或逾時 | 執行 `omnitron infra status` 檢查；調高 `startupTimeout` |
| `omnitron infra up` 回報連接埠衝突 | 兩個堆疊競爭同一個連接埠 | 在堆疊設定中使用 `portOffsets` |
| 協調器持續重新建立容器 | 映像檔已變更但快取過時 | 執行 `docker pull` 或 `omnitron infra reset` |
| 應用程式中出現幽靈環境變數 | 舊的服務宣告尚未清除 | 幽靈清理程式（Phantom janitor）會自動處理；於保留期過後重新執行 |
| 健康檢查通過但應用程式無法連線 | 網路防火牆或 Docker 網路不匹配 | 確認容器位於正確的網路上；檢查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在應用程式碼中寫死 `DATABASE_URL`。** 此子系統的核心目的就是自動注入該變數。請改為讀取 `process.env.DATABASE_URL`。
- **在核心服務上略過 `critical: true`。** 若未設定此項，應用程式會在資料庫就緒前啟動並嚴重崩潰。預設值為 `true`；請保留該設定。
- **在開發與預備（staging）環境之間共用 `redis` 執行個體卻未設定 DB 偏移量。** 鍵空間（keyspace）會發生衝突。請使用 `portOffsets` 與 `redisDbOffset`。
- **使用容器重設來清空資料庫。** 重設會保留具名磁碟區。請使用資料庫本身經過審核的維護程序來變更其內容。
- **將機密資訊以字面值直接嵌入環境變數範本中。** 請使用 `${secret:X}` 範本；背景常駐程式會在注入時進行解密。
- **繞過解析器並手寫 Docker Compose 設定。** 與 `omnitron.config.ts` 產生組態漂移會導致協調器反覆震盪。

## 布建前的就緒檢查 {#readiness-before-provisioning}

在啟動環境之前，請先使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。這是一項觀測檢查，而非應用程式掛鉤（hook）的預演執行。它會使用與實際布建相同的解析器來解析本機基礎設施計畫，而不會保留連接埠或註冊新的擁有者。

自動推斷的資料庫與儲存桶（bucket）需求在明確覆寫連接埠或憑證後仍會保留。針對同一個容器的衝突宣告將會拒絕該計畫，而非靜默採用第一個應用程式的規格。無效的服務預設會直接使解析失敗，而不會退回採用其他舊版計畫。請參閱 [Console 就緒報告](./console.md#stacks) 以了解涵蓋範圍，以及 [CLI 結束代碼](./cli.md#stack-management) 以用於自動化作業。

## 延伸閱讀 {#see-also}

- [組態設定](./configuration.md) — `infrastructure: { ... }` 所在之處
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服務參考](./services-reference.md) — `OmnitronInfra` 方法
- [架構](./architecture.md#infrastructure-subsystem) — 本子系統在整體架構中的定位
