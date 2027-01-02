---
sidebar_position: 8
id: "zh-tw/omnitron/infrastructure"
slug: "/zh-tw/docs/omnitron/infrastructure"
title: "基礎設施"
description: "Postgres / Redis / S3 與自訂容器的宣告式佈建。"
locale: "zh-tw"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# 基礎設施 {#infrastructure}

Omnitron 將基礎設施視為**應用程式的宣告式相依項目**。應用程式只需宣告它需要什麼（Postgres 資料庫、Redis 執行個體、自訂區塊鏈常駐程式，或任何服務），所屬堆疊便會佈建缺少的服務、解析連線參數，並在應用程式啟動時注入這些參數。節點配置或外部管理的堆疊則會使用明確的連線設定，而不會額外佈建另一份服務複本。

請使用[拓樸工作區](./topology.md)來檢視配置位置與繫結關係。跨節點修復、資源感知配置與資料復原均遵循[控制平面設計](./resilient-control-plane.md)；僅佈建容器本身並不會提供這些保障。

已依據 `apps/omnitron/src/infrastructure/` 驗證：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 協調器服務
- `service-resolver.ts` — 為每個堆疊選擇合適的提供者
- `container-runtime.ts` — Docker 提供者
- `stack-infra-manager.ts` — 單一堆疊生命週期管理
- `server-registry.ts` — 裸機連線登錄檔
- `config-normalizer.ts` — 結構描述驗證
- `host-ingress.service.ts` — 共用主機 Ingress 生命週期
- `host-ingress-config.ts` — 主機閘道組態
- `infrastructure-gate.ts` — 就緒閘門（在相依項目健康之前阻擋應用程式啟動）
- `phantom-endpoint-janitor.ts` — 清理無效的解析結果
- `presets/` — 內建預設集（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供者執行時期合約
- `types.ts` — 公開型別
:::

## 兩層宣告 {#two-layers-of-declaration}

| 層級 | 宣告內容 | 位置 |
| ----- | ---------------- | ----- |
| **生態系（Ecosystem）** | 整個專案存在哪些服務 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **應用程式（App）** | 此特定應用程式需要什麼 | `config/default.json` → `omnitron: { ... }` |

生態系層級說明「我們在連接埠 5432 執行 Postgres，並包含這些資料庫」；應用程式層級則說明「我需要透過這些環境變數存取 `main` 資料庫」。解析器會將兩者串接起來。

## 基礎設施擁有權 {#infrastructure-ownership}

相依項目探索只回答應用程式需要什麼，並不代表每個節點都有權佈建該相依項目或執行其資料庫遷移。堆疊的 `infrastructureOwnership` 用來宣告該責任歸屬：

| 模式 | 責任歸屬 |
| --- | --- |
| `stack`（預設） | 堆疊會將探索到的需求與基礎設施宣告合併，負責佈建服務並擁有其遷移作業 |
| `controller` | 產生的本機節點配置會使用控制器提供的連線設定啟動應用程式；其 `managedOrigin` 用於識別來源專案／堆疊 |
| `external` | 堆疊會針對明確組態的現有服務啟動應用程式；由外部維運人員負責佈建與遷移作業 |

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

控制器仍對來源堆疊的基礎設施負責。重新啟動其節點配置時，絕不可將應用程式需求重新解讀為新的 `sample/deployed` 容器、替換預設資料庫／Redis 端點或重新執行遷移。產生的配置會保留已解析的應用程式組態及其明確的來源繫結。這規範了 Omnitron 的佈建與遷移階段；應用程式自身擁有的啟動掛鉤仍遵循應用程式自己的組態，且必須遵守相同的擁有權政策。

非擁有模式僅適用於本機應用程式配置，不適用於控制器的遠端／叢集堆疊。這些模式會拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略屬於其他堆疊的生態系預設值；請明確提供應用程式連線設定。當僅有部分相依項目為外部服務時，擁有權堆疊仍可針對個別服務使用外部覆寫設定。擁有權診斷會將這些情況與 Docker 常駐程式無法使用的情況區分開來。在透過適當的檢查驗證端點可達性、憑證與結構描述之前，外部就緒狀態仍為**未知**；略過佈建並不能證明資料庫已就緒。

當堆疊轉為非擁有狀態時，擁有權重新整理可釋放過時的處理程序內監視器。它不會停止或移除容器、變更磁碟區或執行遷移。具有 `managedOrigin` 但沒有明確擁有權模式的舊版配置會採取安全失敗（fail closed），直到完成遷移為止。較舊的未繫結產生組態無法從名稱辨識；它需要經過稽核的來源繫結與相容的執行時期。新的產生器不會回溯修復正在執行的節點。

使用 `--keep-infrastructure` 的維護停止也會保留持久的保存政策。經過審查的保存啟動會重新檢查現有的原生資源，而不重新佈建或重新執行設定與遷移。一般啟動與自動啟動無法繞過該政策。恢復保留的版本時，請遵循[保存啟動審查](./cli.md#restart-with-preserved-infrastructure)；僅當確實要套用這些變更時，才選擇另外審查的協調（reconciliation）。

## 就緒狀態包含必要的服務設定 {#readiness-includes-required-service-setup}

執行中的容器、成功的原生健康探測，以及已完成的服務設定，這三者是各自獨立的事實。Omnitron 會保留這三項紀錄。具有 `postProvision` 的預設集必須成功完成後，基礎設施才會進入就緒狀態。建立 PostgreSQL 資料庫與所需擴充功能，以及建立停用匿名存取的 MinIO 儲存貯體，皆屬於必要設定。部分成功不允許堆疊回報為就緒；診斷資訊會指出失敗的宣告。

請使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 來檢視設定狀態與原因。Console 會在「容器（Containers）」與堆疊基礎設施中顯示相同的證據。Docker 健康狀態欄仍保留原生探測結果；即使設定失敗，該欄仍可能顯示為 `healthy`。`pending` 表示設定尚未完成、`ready` 確認已針對觀測到的容器世代完成設定，而 `failed` 則會包含其失敗原因。缺乏設定觀測紀錄表示**未經驗證**；較舊的常駐程式或僅含原生清單的資料無法證明設定已成功。當本機常駐程式無法使用時，未指定範圍的 `infra status` 會標記僅有原生資料。

未指定 `--stack` 時，盤點範圍涵蓋此機器。若指定 `--stack example/dev`，控制器會解析公開專案與堆疊，接著依已註冊的擁有權標籤選取本機容器。對於遠端或叢集堆疊，結果會來自其各節點。回報零個服務的節點會與未回報盤點結果的節點分開識別。不完整的節點覆蓋率會傳回非零結束代碼，並保留有回應節點的資料列。若控制器無法解析所要求的堆疊，命令會回報失敗。

在原生健康狀態允許的情況下，失敗的設定會以有上限的退避時間重試。這不會重新啟動原本健康的容器。新的容器識別、重新啟動時間或變更後的設定宣告都會使先前的確認失效。後端交接會保留觀測紀錄；原生輪詢無法抹除失敗的設定。回復（rollback）後的較舊後端不會強制執行這些新的設定診斷。

自訂預設集掛鉤必須具備冪等性，且在任何必要步驟失敗時擲回錯誤。PostgreSQL 擴充功能必須存在於所選映像檔中。即使是較舊組態建立的儲存貯體，MinIO 設定重試也會還原 `anonymous=none`。設定錯誤會使用 Titan 診斷資訊，並在限制文字長度前先遮罩已知的服務憑證。基礎設施就緒結果並不證明應用程式結構描述遷移、外部服務或端對端應用程式的健康狀態；這些項目另有獨立的檢查機制。

原生迴歸檢查 `node test/runtime/preset-readiness.mjs dist`（建置後從 `apps/omnitron` 執行）需要已快取的 PostgreSQL 與 MinIO 預設集映像檔。它只會建立沒有網路或發佈連接埠、具備受限 CPU／記憶體與記憶體支援資料的私人容器，並在結束後移除那些完全對應的容器。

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
- **完整需求** — 直接為自訂服務提供 `IServiceRequirement` 物件。

### 內建預設集 {#built-in-presets}

| 預設集 | 類型 | 預設連接埠 | 備註 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可組態擴充功能、資料庫、版本 |
| `redis` | cache | `6379` | 可組態 maxmemory 政策 |
| `minio` | storage | `9000` (API)、`9001` (console) | 儲存貯體、配額、公開／私人設定 |
| `openresty` | gateway | `8080` | 掛載 `configDir`，支援熱重載 Lua |
| `tor` | daemon | 可組態 | 支援隱藏服務 |

預設集具有版本控制：升級 omnitron 版本可能會變更預設集的預設值，但每個專案都會鎖定自己的生態系組態。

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

為了向下相容目前仍可運作，但未來統一的 `services: { ... }` 對應表才是標準格式。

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

解析器會將此組態與生態系層級的宣告合併，並產生每個應用程式的環境變數注入內容。

### 簡寫布林值 {#shorthand-booleans}

| 宣告 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共用 Postgres 中自動為此應用程式建立一個資料庫；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（預設集架構支援其他選項；目前僅內建提供 `postgres`） |
| `"redis": true` | 在共用 Redis 容器中自動指派一個 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 在共用 MinIO 上的預設儲存貯體（除非透過 `image` / `docker.image` 鎖定，否則由隨附的 MinIO Dockerfile 建置） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 具名儲存貯體與配額 |

`database.dedicated` 與 `redis.dedicated` 存在於 TypeScript 介面中以供未來相容，但解析器**不會讀取**它們——同一個堆疊中的每個應用程式會共用一個 PostgreSQL 容器（各自獨立的資料庫）與一個 Redis 容器（各自獨立的 DB 索引）。當應用程式需要隔離的伺服器時，請使用獨立的堆疊或明確指定 `serviceOverrides.external` 主機。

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

### 環境變數範本 {#env-variable-templating}

`env` 的值支援三種範本預留位置：

| 範本 | 解析結果 |
| -------- | ----------- |
| `${host}` | 佈建程式解析出的主機名稱 / IP |
| `${port:<name>}` | 具名連接埠解析後的連接埠 |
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

在堆疊層級或透過環境變數設定 `networkMode`，解析器便會挑選對應的變體。當堆疊覆寫切換了原本已宣告預設 `networkMode` 服務的 `networkMode` 時，必須為作用中的佈建程式（`docker` 或 `bareMetal`）宣告對應的變體，且基礎區塊中出現的每個命令或範本欄位（Docker 為 `command`/`entrypoint`；裸機為 `unitTemplate`/`configTemplate`/`installCommand`）都必須由變體或覆寫明確提供，而不能靜默繼承原本網路的命令。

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

**基礎設施閘門（infrastructure gate）**（`infrastructure-gate.ts`）會阻擋應用程式啟動，直到所有 `critical: true` 的服務皆處於健康狀態。非關鍵服務則採盡力而為（best-effort）方式處理。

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — 停用佈建，指向現有的伺服器。
- `docker: { ... }` — 覆寫 Docker 設定。
- `bareMetal: { ... }` — 覆寫裸機設定。
- `startupTimeout?: number` — 覆寫啟動就緒期限（毫秒）。
- `critical?: true` — 在此堆疊中將選用服務提升為必要服務；應用程式範圍的覆寫（`app/service`）無法放寬共用的 `critical: true`。
- `internalProbeAuth?: 'basic' | 'digest'` — 強制使用[受限的 JSON-RPC 健康探測](#bounded-jsonrpc-probes)，並將專用的唯讀 `probe-netrc` 磁碟區掛載於 `/run/probe/health.netrc`（`boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`，且無行內 `jsonrpc.auth`）。應用程式範圍的覆寫無法變更共用的 `internalProbeAuth`。
- `disabled: true` — 在此堆疊中完全略過此服務。

覆寫也可以使用 `<appName>/<serviceName>` 鍵來限定於應用程式範圍：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供者 {#docker-provider}

Docker 是 `dev` / `test` 堆疊的預設選項。此提供者會執行以下步驟：

1. 拉取映像檔（若本機尚無）。
2. 若容器網路不存在，則建立該網路。
3. 使用宣告的連接埠 / 磁碟區 / 環境變數啟動容器。
4. 輪詢 Docker 的健康檢查，直到狀態變為健康（或達到 `startupTimeout`）。
5. 向解析器回報 `ContainerState`。

容器生命週期會進行協調（reconciled）——提供者會定期驗證已宣告的服務是否與執行中的容器相符。發生偏離的容器會被重新啟動；孤立的容器則會被移除。

### `IDockerServiceConfig` {#idockerserviceconfig}

```typescript
interface IDockerNetworkConfig {
  name:      string;
  driver?:   string;
  subnet?:   string;
  gateway?:  string;
  internal?: true;     // stack-local isolated rootless bridge `omni-internal-<sha256>`
}

interface IDockerServiceConfig {
  image?:        string;                              // required unless `build` given
  build?:        { context: string; dockerfile?: string; args?: Record<string,string>; tag?: string };
  portMappings?: Record<string, number>;              // host-port overrides, keyed by port name
  publishPorts?: readonly string[];                   // explicit distinct named ports published on loopback (for internal networks)
  bindHost?:     string;                              // default '127.0.0.1'
  environment?:  Record<string, string>;              // env for the SERVICE container
  volumes?:      Record<string, string | IVolumeMount>; // name → mount path | full spec
  command?:      string[];
  entrypoint?:   string[];
  user?:         string;
  healthCheck?:  ContainerHealthCheck;
  resources?:    ResourceLimits;
  restart?:      string;                              // default 'unless-stopped' ('no' required/default for internal groups)
  shmSize?:      string;
  network?:      string | IDockerNetworkConfig;
  extraHosts?:   string[];                            // e.g. 'host.docker.internal:host-gateway' (forbidden on internal groups)
  labels?:       Record<string, string>;
  variants?:     Record<string, Partial<IDockerServiceConfig>>;   // for networkMode
}
```

請注意，`volumes` 是一個**對應表（map）**（`name → path | spec`），而非陣列；容器環境變數欄位為 `environment`（而非 `env`）。此外，此設定不提供 `privileged` / `capabilities` 欄位。

#### 隔離的內部服務群組 {#isolated-internal-service-groups}

設定 `docker.network: { name: '<group>', internal: true }` 會將服務納入堆疊本機隔離的 Docker 橋接網路，名稱為 `omni-internal-<sha256([project, stack, group])>`，並附帶擁有權標籤（`omnitron.network-group`、`omnitron.network-id`）。一般網路與縮寫的 Docker 網路 ID 均無法加入內部群組。內部服務會強制執行嚴格的安全強化：

- **禁止無人值守重啟或權限提升：**`restart` 預設且必須為 `'no'`（並停用保留的 exit-255 無人值守重啟），`critical` 不得為 `false`，禁止使用 `extraHosts`、掛載 `docker.sock`、主機命名空間與權限提升，且發佈的接聽程式僅限回環位址（`127.0.0.1`）。
- **明確連接埠發佈（`publishPorts`）：**將回環接聽程式限制為一組非空且不重複的具名連接埠清單。應用程式環境變數範本 `${port:<name>}` 僅能參照已發佈的連接埠，容器健康檢查仍繼續使用內部容器連接埠，且應用程式範圍的覆寫無法移除或擴充共用的 `publishPorts` 清單。
- **無根（rootless）私有磁碟區釘選：**新的具名磁碟區僅能在本機無根 Docker 引擎（`name=rootless`）上從空的 `_data` 目錄配置，並記錄 `omnitron.volume-owner`、全新的 UUIDv4 `omnitron.volume-creation`，以及僅在經過驗證的前代重建之間延續的 SHA-256 `omnitron.internal-volumes` 收據。
- **Worker 觀察：**控制器會將 `managedServiceGroups` 傳播至節點配置，在啟動前鎖定容器、行程與端點識別身分，強制將該應用程式中的受監管行程設為 `critical: true`，並公開 `RUNTIME_CONTEXT.observeInternalGroup(group)`（僅當所有 worker 及其啟動發行版本都確認上線時才回傳 `workersReady: true`）。請參閱[編排器 — 內部服務觀察](./orchestrator.md#internal-service-group-observation)。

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

記憶體大小使用 Docker 的二進位單位。正數的 RAM 上限或保留量必須至少為 6 MiB；保留量不得超過非零的硬性上限。保留量是軟性目標，而非硬性上限。將記憶體或 CPU 設為零會移除該限制，這不會設定交換空間（swap）。CPU 數值必須是有限的非負數，且能以奈米 CPU（nano CPUs）精確表示。將共用記憶體大小設為零會選用 Docker 的預設值。若存在頂層的 `docker.shmSize`，則會覆寫 `docker.resources.shmSize`。

驗證會在建立網路、磁碟區或容器之前執行。建立完成後，Omnitron 會檢查實際的 Docker `HostConfig`（包含 CPU 配額覆寫）；僅憑期望規格標籤並不足以證明限制已強制生效。相同的觀察結果也會參與基礎設施協調與交接納管。

**現有部署：**較早的版本可能會保留資源宣告，但未將其傳遞給 Docker。現在協調程序會將這些容器回報為需要重建，包含有狀態服務在內。請在維護時段前檢查執行計畫、具名磁碟區、映像檔釘選與實際限制。後端交接必須拒絕不相符的基礎設施，而非靜默接受；當需要重建時，預期會產生替換的容器 ID。現有的具名磁碟區會被重複使用，但容器替換會中斷服務。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

具名磁碟區會依需求建立，並在容器重新啟動後保留。繫結掛載（bind mounts）則會按原樣讀取主機路徑。

## 裸機提供者 {#bare-metal-provider}

對於 `prod` 堆疊（或任何不想使用 Docker 的場景），請宣告裸機佈建提示。這些設定會告訴 Omnitron 如何在目標主機上安裝 / 定位 / 驗證該服務：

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

對於不由您管理的外部主機，建議使用帶有 `external: { host, ports }` 的堆疊 `serviceOverride`（見下文）——這會停用佈建，僅進行連線接線。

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

此處沒有服務探索層（沒有 `consul` / `k8s` 提供者）——裸機設定僅描述安裝與磁碟上的配置。實際的外部端點則是透過 `serviceOverrides.external` 進行接線。

### 追蹤主機套件 {#tracking-host-packages}

在使用主機相依項目的裸機變體下宣告這些相依項目。例如，使用系統 Tor 代理的服務可以追蹤該主機發行版的穩定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

選用的 HTTPS 套件庫會選擇其 `<VERSION_CODENAME>/main` 二進位通道。請使用具作用域的 `Signed-By` 金鑰在節點上進行設定。若未指定套件庫，則會由主機的 APT 原則選取候選版本。諸如 `Requires=tor@default.service` 的 systemd 相依性僅用於排序服務，不帶有套件版本限制。

`omnitron infra inspect <project>/<stack>` 會讀取本機索引，並回報已安裝版本與候選版本、套件保留（holds）狀態以及來源不相符的情況。管理員也可以在 Console 的 **Stacks → Diagnose → Inspect hosts** 下檢視相同的證據。堆疊佈建在解析版本前，會於非特權的私有 `0700` APT 狀態目錄中重新整理套件清單。預覽畫面會列出任何新增的遞移相依套件。佈建程序會再次檢查選取結果，並拒絕移除、降級、變更其他已安裝套件或變更相依套件集的操作。套件維護者指令碼可能會重新啟動服務，因此請在維護時段內檢閱線上升級。套件檢查會在檢查與佈建期間執行。若您需要在部署之間進行更新，請在主機上設定排程修補程式維護。

對於以已驗證封存檔而非發行版套件形式提供的裸機服務，請宣告 `binaryRelease`（包含 `name`、`version`、`executables`，以及各架構的 `archives[arch]`，其中含 `url`、`sha256` 與選用的 `directory`）。佈建程序會驗證封存檔摘要，並使用主機的 Python 3.9+ 驗證器將執行檔解壓縮至 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker 的 `tor` 預設集具有獨立的套件生命週期。其 Alpine 3.24 進入點會在啟動時從穩定分支解析 Tor，即使容器內已安裝套件亦然。執行中的行程會維持其目前的二進位檔，直到重新啟動為止。請分別檢查系統代理與洋蔥閘道（onion gateway）。

## 容器狀態 {#container-state}

`OmnitronInfra` RPC 服務公開以下資訊：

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` 會印出此資訊。

僅當容器處於 `running` 狀態時，健康狀態（`health`）才代表目前的 Docker 探測結果。已停止、暫停或正在重啟的容器會回報其生命週期狀態及 `health: none`；Docker 上一次執行時儲存的探測結果不會被重複使用作為目前的判定結果。僅當容器處於 `running` 狀態、`exitCode` 為安全整數，且奈秒精確度比較確認 `completedAt >= startedAt` 時，`IStackInfraStatus['services'][name]` 上的 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）才會填入數值——即使發生在同一毫秒內，來自較早容器實例的探測也會被捨棄。`healthCheck` 是最近一次已完成原生探測的診斷中繼資料（與彙總的 `health` 不同，且在沒有更新的探測完成期間，它可能會在多次輪詢中重複出現）。保留准入（preservation admission）與 `doctor`（`infra.health-probe`）會強制要求最新的原生探測：若目前 `(containerId, startedAt)` 的最新已完成探測遺失、過時（預設超過 60 秒或超過 `interval + timeout`）或失敗（`exitCode !== 0` 或 `failingStreak > 0`），僅有 Docker 的彙總 `healthy` 字串將不再足夠；當過時或失敗的探測出現在其他方面皆健康且未變更的容器世代上時，保留預檢（preservation preflight）會回報 `probe-pending`（允許啟動後驗收在其觀察期限內等待），而當無法確立探測證據時，則會以 `probe-unverified` 阻擋。結束失敗、OOM 終止及其原因仍可在 `error` 中取得。相同的讀取結果會提供給 CLI、Console（**Not ready**）與拓撲（topology）。

本機 Docker 常駐程式重新啟動後，若同層（sibling）容器在兩分鐘內重新啟動，則以結束代碼 `255` 結束並保留的 `always`/`unless-stopped` 容器將會自動復原；且重新載入的 checkout gateway 會針對替換的 worker 驗證其掛載的目錄樹與 Lua 位元組（請使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 來橋接較舊的後端）。

## 協調迴圈 {#reconcile-loop}

背景常駐程式內部會執行一個週期性的協調器：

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

協調器每 30 秒執行一次，並支援依需求觸發（`omnitron infra up` / `infra down`）。

### 套用已變更的宣告 {#applying-changed-declarations}

重新讀取專案組態後，啟動已停止或失敗的堆疊時，會再次解析目前的基礎設施宣告。本機管理程式與接收節點會透過相同的佈建路徑來套用此計畫。既有的觀察器會被重複使用；其首次宣告並不是永久快取。啟動已經在執行中的堆疊仍具備冪等性，不會部署組態變更。

變更映像檔、環境變數、掛載、指令或原生健康檢查時，會經過正常的規格協調流程。只有受影響的容器會被重建；未變更的服務則會保留其原生識別身分。具名磁碟區會保留在原位。即使容器規格未變更，修改資料庫或儲存貯體設定也會使先前的就緒結果失效，且必要設定必須重新成功執行。容器替換可能會中斷受影響的服務：請在套用變更後的宣告之前，規劃好該中斷窗口並驗證資料與結構描述的相容性。

在替換先前的定義之前，系統會先解析完整的候選配置。較早的健康掃描、原生協調與端點清理會先排空完成。針對同一個堆疊，並行佈建、停止、擁有權重新整理或後端交接，皆無法無聲地確認相互衝突的操作。失敗的重試會保留觀察器與已接受的預期狀態，以便進行診斷與重試。若解析無效，則會完整保留先前的定義。

移除宣告只會釋放其觀察器；並**不會**刪除該容器或其資料。明確移除仍需針對堆疊所擁有的資源執行常規的經審核停止路徑。僅限監控的擁有權重新整理也維持獨立：它無法變更保留容器的規格。

建置完成後，請從 `apps/omnitron` 執行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，以測試原生重新組態、冪等重試，以及搭配保留磁碟區哨兵的經審核停止／啟動流程。此測試裝置會使用來自已快取 `alpine:3.24` 的兩個隔離容器，不公開任何連接埠，並在驗證後僅移除其自身的容器與暫存磁碟區。

### 你停止的容器會重新出現 {#a-container-you-stopped-comes-back}

這是維運人員最常最先遇到的狀況，而且很容易誤以為是其他問題。**任何已宣告但未在執行中的服務，都會在一個週期內重新啟動**——在你停止它之後最多 30 秒內，`docker stop` 看起來就像被還原了一樣。背景常駐程式會記錄 `Service not running — auto-restarting`。

在嘗試對基礎設施重現中斷故障之前，值得先了解這一點：`docker stop sample-dev-redis` 的效果只會維持到下一個協調週期，而不會讓服務持續保持停止。容器自身的 `RestartCount` 會維持為 `0`——這不是 Docker 所為——而 `StartedAt` 則會更新，這正是將此現象與 Docker 重啟策略區分開來的依據。若要讓服務持續保持停止，請透過 `omnitron infra down` 來停止它（這屬於已宣告的意圖，而非協調器需要修正的狀態飄移），或改為執行不由背景常駐程式管理的拋棄式容器。

### 何時停止嘗試 {#when-it-stops-trying}

失敗的重啟會進入指數退避：從 30 秒開始，每次倍增直到上限 15 分鐘。針對執行中但處於 **unhealthy**（不健康）狀態的容器進行復原時，會採用相同的延遲機制，並計入每一次重建嘗試，包括已成功建立但新容器尚未轉為健康的嘗試。`starting`、未知的健康狀態以及單純成功的建立呼叫，皆不構成復原。當執行中的容器被觀測為 `healthy`（或未宣告原生探測），且沒有失敗的必要設定時，該延遲便會清除。退避狀態仍會顯示在背景常駐程式的診斷日誌中。

不健康容器的復原需要同時滿足以下所有條件：

- 針對同一完整容器 ID 與 `StartedAt`，存在多次不同且已完成但失敗的 Docker 探測；重複讀取單一快取結果不計為另一次失敗。
- 自首次有效觀測到該不健康容器實例起算至少經過 60 秒，且在該期限或之後發生新的失敗。
- 最後一次探測時間距今不超過 60 秒，且時間戳記不位於未來或早於目前容器啟動時間。若缺少原生證據或證據無效，容器會保持原狀並記錄復原正在等待的原因。
- 重試延遲已到期，且在移除前立即執行過一次全新的原生檢查。若容器已復原、重新啟動或被替換，則會取消該移除決定。

Docker 本身的 `restarting` 狀態會交由其原生重啟策略處理。自動健康復原與常規佈建共用同一個容器級別的變更鎖，且兩者皆會在交接監控擁有權之前排空完成。只有具備相符 Omnitron 配置標籤的確切原生 ID 才能被移除。探測指令輸出不會包含在 `healthCheck` 中；其中繼資料僅包含完成時間與結束代碼，因此指令輸出不會透過此診斷欄位外洩。

後端交接會保留原生失敗證據與重試延遲。匯入較舊的快照則會開啟新的確認視窗：歷史輪詢次數無法證明發生過不同的失敗。復原至較舊版本的後端會還原該版本的復原策略；它不會保留較新版本的安全保障。

若要驗證 Docker 真實的探測時間戳記與經過的寬限期，請在建置完成後從 `apps/omnitron` 執行 `node test/runtime/native-health-recovery.mjs dist`。該測試會在單一拋棄式容器中使用已快取的 `alpine:3.24` 映像檔，配置 0.25 CPU、32 MiB 記憶體，且不設定網路、連接埠或磁碟區。它會觀測實際的失敗與復原過程至少 60 秒，然後僅移除其自身的容器。

## 幽靈端點清理程式 {#phantom-endpoint-janitor}

當機或被移除的應用程式會在狀態存放區中留下過時的環境變數注入紀錄。幽靈清理程式會負責清理這些項目：

- 僅被已移除應用程式參照的端點 → 標記為幽靈。
- 超過保留期限的幽靈端點會從狀態存放區中移除。
- 除非明確要求，否則底層的 Docker 容器不會被移除（維運人員可能需要保留資料）。

## 基礎設施中的密鑰 {#secrets-in-infrastructure}

每個服務可透過 `secrets` 來宣告：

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

`:` 之前的字串為範本中使用的邏輯名稱；`{ secret: 'X' }` 則指向背景常駐程式加密密鑰存放區中的金鑰（`omnitron secret set X ...`）。密鑰會在**注入時**才進行解析——絕不會寫入磁碟。

## 每個服務的健康檢查 {#health-checks-per-service}

健康檢查是一個單一的區分聯集 `{ type, target }` 配對，而非一組巢狀探測區塊：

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
    resultProfile?: 'strict-v1';     // opt-in: process-group watchdog + streaming jq duplicate-field rejection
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

共有四種探測類型——`http`、`tcp`、`command` 與 `jsonrpc`（適用於 JSON-RPC 2.0 背景常駐程式與 RPC 節點）。基礎設施閘門會依據這些探測結果，決定何時為相依應用程式放行啟動閘門。

### 有界 JSON-RPC 探測與私人探測帳號 {#bounded-jsonrpc-probes}

除非你選擇啟用 `boundedProbe: true`（明確指定的 `docker.healthCheck` 一律優先），否則 JSON-RPC 健康檢查會保留其既有的 `CMD-SHELL` 指令與 `containerSpecHash`。切換 `boundedProbe` 會變更不可變的 Docker 健康檢查，且無論開啟或關閉皆需要經審核的容器替換（`--infrastructure preserve` 會拒絕規格不相符的變更）：

- **預算化逾時與安全的 `curl` 旗標：** 需要外層 Docker `timeout >= 2ms`（預設為 `'10s'`）。Omnitron 會將總傳輸時間預算設為 Docker 逾時的 80%，並將連線逾時設為該值的一半且上限為 `2s`（下限 `1ms`；例如 `10s` → 連線 `2s`、`--max-time` `8s`），且執行 `curl -q -sf --globoff --noproxy '*'`（停用 `.curlrc`、Proxy 與 URL globbing）。在未設定 `requireResult` 的情況下，它會以 `exec curl ... --output /dev/null` 取代外層 shell。
- **嚴格的 JSON-RPC 2.0 驗證（`requireResult: true`）：** 需要 `boundedProbe: true`，且容器內須具備 `curl` 8.4+ 與 `jq`。系統會透過 `--max-filesize 65536`（64 KiB）限制回應大小上限，並驗證 curl 結束代碼為 `0`、HTTP 狀態為 `200`，以及回應為單一 JSON-RPC 2.0 物件（`jsonrpc == "2.0"`、`id == "health"`、無 `error` 欄位、`has("result")`、`.result != null` —— `false` 與 `0` 皆為有效值 —— 且數值為有限值）。缺少 `jq` 會導致探測失敗；回應主體與剖析錯誤都會被丟棄，以確保探測輸出不會外洩。
- **嚴格串流設定檔（`resultProfile: 'strict-v1'`）：** 此為選用的強化設定，需要 `boundedProbe: true`、`requireResult: true`、外層 Docker `timeout >= 1s`、POSIX `/bin/sh`、`curl` 8.4+、`jq` 1.7+（`--stream`）、GNU coreutils `timeout`（不使用 `--foreground` 的程序群組訊號傳遞），以及會回收已結束子程序的容器 init。`curl` 會分配到 Docker 逾時的 70%（`--max-filesize 65536`），而一個位於 80% 閾值的獨立 `LC_ALL=C timeout --signal=KILL` 看門狗會終止整個程序群組（包含卡住的 `jq` 剖析器），且 `jq -ne --stream` 會在 `jq` 折疊結構之前，拒絕重複的頂層封裝欄位（包含跳脫拼寫與不連續的物件值）、巢狀深度 `> 64` 以及非有限數／NaN 數值。省略 `resultProfile` 會逐位元組保留既有的產生指令。
- **由 Vault 佈建的探測憑證（`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`）：** 請使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 來佈建或輪換憑證，該指令會寫入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位於 `0700` 目錄中的 `0600` 檔案）。請在 `docker.volumes` 中將**父目錄**以唯讀方式掛載（`readonly: true`，切勿直接綁定單一檔案，因為這會在原子輪換期間釘住舊的 inode），接著設定 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，並省略內嵌 `auth`。在隔離的服務群組上，設定堆疊覆寫 `internalProbeAuth: 'basic' | 'digest'` 會自動強制啟用 `boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`，並將專用的唯讀 `probe-netrc` 磁碟區掛載至 `/run/probe/health.netrc`（於容器建立後從釘選的本機 `health.netrc` inode 填入，且不會將憑證寫入摘要或收據中；禁止使用內嵌 `jsonrpc.auth`）。採用 Cookie 驗證的背景常駐程式則需要自訂 `command` 或 `docker.healthCheck`。

## API 閘道整合 {#api-gateway-integration}

當設定了 `gateway`（預設組態或自訂）時，Omnitron 會根據你的 `configDir` 以及自動產生的上游對應表（由 `gateway-render.ts` 與 `presets/gateway-openresty.ts` 算繪）具體產生一份 OpenResty 組態。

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

這表示即使你的應用程式程序更換了連接埠，維運人員撰寫的 nginx 組態也不需要更動——自動產生的上游對應表始終會指向目前的位置。當路由至本機 Unix domain sockets 時，請設定 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 僅會在 TCP 上游需要時，才開啟條件式的主機 TCP 防火牆規則。

## 主機擁有的公開 Ingress {#host-owned-public-ingress}

對於多租戶正式環境的 Linux 主機，`OmnitronInfra` 會獨立於應用程式堆疊與守護程式重啟之外，單獨管理一個公開的 OpenResty 容器。該容器帶有專用的 `omnitron.host-ingress.*` 標籤，並刻意省略 `omnitron.managed`、專案與堆疊標籤，因此堆疊拆解與一般的 `infra down` 永遠不會選取到它。狀態與私有的不可變憑證快照存放在 `~/.omnitron/host-ingress`（請以嚴格的權限進行備份）；發佈作業會對以 `@sha256:...` 摘要鎖定的映像檔使用 `--pull never`、Linux `flock` 鎖定，以及受限的容器資源上限（`1` 個 worker、`1` 個 CPU、`256 MiB` 記憶體、`64` 個 PID、`64 MiB` tmpfs）。

只需對主機進行一次設定（設定完成後即為不可變；控制監聽器僅會繫結至 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 會指定 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 與 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主機與未知的 TLS SNI 皆會被拒絕。

應用程式會透過以完整 `(project, stack, app)` 擁有者元組為索引鍵的比較並交換（compare-and-swap）世代機制來發佈路由（僅在首次發佈時使用 `expectedGeneration: null`；上游位址僅限使用字面的 `127.0.0.1` 或 `::1`；`maxBodyBytes` 預設為 `16 MiB`，容許範圍為 `1–128 MiB`）：

| 指令 | 效果 |
| ---- | ---- |
| `omnitron --json infra ingress status` | 唯讀狀態：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 唯讀准入檢查（擁有權、保留埠號、結構描述、憑證 SAN／金鑰是否相符；回報 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 在不變更 `current` 的情況下進行不可變暫存與真實 `nginx -t` 驗證（`nativeConfigValidated: true`，並回傳 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子性符號連結發佈與迴路世代確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除單一 `(project, stack, app)` 擁有者，同時保持其他租戶完整無損 |
| `omnitron --json infra ingress restore <manifest>` | 在不影響其他租戶的情況下，將單一擁有者復原至受 `expectedGeneration` + `expectedOwnerRevision` 保護的 `fromGeneration` |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二個租戶加入前，復原初始序號為 1 的舊版來源交接 |
| `omnitron --json infra ingress recover` | 在系統崩潰後完成或復原遭到中斷的發佈或接管日誌 |

若要在部署期間將單一租戶切換為維護模式而不干擾其他租戶，請保留其網域、TLS 與 `reservedPorts`，並將其 locations 替換為 `[{ "path": "/", "deny": 503 }]`（會回應 `503`、`Retry-After: 60` 與 `Cache-Control: no-store`）。若要從應用程式擁有的主機網路來源進行初始遷移，請在首次執行 `validate`/`apply` 時提供 `takeover` 描述元（包含 `containerId`、`containerName`、`expectedLabels` 與釘選葉節點 DER `certificateSha256` 探測）；`stack start --infrastructure preserve --dry-run` 會在 `retainedIngress` 下追蹤已驗證的前置項目。在原專案的路由撤回之後，完整的 `stack stop` 現在即可完成該原專案的移除作業，並驗證後續的服務世代、作用中的主機代理與已退役的前置項目身分，同時在停止未完成期間阻擋自動重建。請參閱 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md)。

## 儲存空間根目錄與批次保留 {#storage-roots-and-batch-reservations}

會讓本機磁碟區或 MinIO 物件儲存持續成長的長時間執行工作，可以透過控制器擁有的 SQLite 保留機制來協調容量，而無需互相競逐可用的磁碟空間。請使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 儲存 VM 映像檔、支援儲存空間與暫存目錄的實例本機檔案系統識別資訊（`device` + `inode`）（初始值可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，並持久化保存於 `SavedDaemonConfig.storageRoots` 下，且永遠不會在 RPC 守護程式設定中公開）。在已設定虛擬儲存根目錄的受管主守護程式上，這些相同的根目錄也會啟用[控制器指標保留保護](./observability.md#metric-persistence-and-confirmation)。

三個公開子路徑會揭露共用的准入、預算與受信任背景工作程序掛載輔助函式：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`readStorageHeadroom`、`storageTopology`、`storageSuccessor`、`StorageJournalFullError`，以及型別 `StorageHeadroom`、`StoragePeak`、`StoragePeakHeadroom`、`StorageDeclineGuard`、`StorageDeclineGuardRequest`、`StorageDeclineRelease`、`StorageUnapprovedDecline`、`StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageJobKey`、`StorageRecovery`、`StorageObligation`）— 橫跨共用裝置、個別掛載點上限與 VM／backing／scratch 根目錄保留峰值成長空間（並計入 `minio-data` 的 `2x` 成長量），針對全新觀測結果提交每個批次（`OmnitronInfra.observeStorage`、`storageStatus`、`guardStorageDecline`、`reserveStorage`、`submitStorage`、`settleStorage`），並在控制器重啟期間持續保留未結清的憑單。在 `StorageBatch` 上傳入 `observedSettlement: true`，即可要求 `submitStorage`/`settleStorage` 具備精確的深層憑單相等性（`isDeepStrictEqual`）、在分派前對**每一筆**作用中保留項目進行完整重新檢查（若在執行全新觀測期間有任何保留項目發生變更則失敗），以及在釋放容量前取得符合目前擁有者與拓撲的寫入後全新觀測結果（`settleStorage({ ticket, outcome, snapshot })`）（若舊版控制器在回傳的租約中省略了 `observedSettlement: true`，`runStorageBatch` 會取消未提交的保留並回傳 `{ state: 'reconcile', batch }`，而不會退回執行無保護的寫入）。呼叫 `readStorageHeadroom(authority, policy, observation)`（可選擇傳入第 4 個 `peak: StoragePeak` 參數），即可使用與准入檢查完全相同的集區預算模型，在不重新整理清冊或保留空間的情況下計算被動式擁有者檢查基準餘裕空間（`StorageHeadroom`）或合併計畫峰值餘裕空間（`StoragePeakHeadroom`，包含 `requiredBytes`、`deficitBytes` 與 `fitsPeak`）（`storageStatus({ ...scope, headroom: snapshotId })` 會針對擁有者保留的快照與即時保留基準繫結 `StorageStatus.headroom`）。使用 `storageTopology(snapshot)` 與 `storageSuccessor(previous, successor)` 檢視拓撲索引鍵，並在跨實例切換時驗證較新的執行紀元。具備版本控制的批次會在 `reserveStorage` 上傳送 64 位十六進位的 `jobVersion` 與 `withdrawalDigest`（當設定 `withdrawalDigest` 時要求 `snapshot.readyDecline === true`），並在執行 `reserveStorage` 與 `submitStorage` 之後透過 `storageStatus` 驗證 `outstandingVersionDigest`、`withdrawalDigest` 與 `outstandingTopology`，接著才進行認領／執行或結算；當設定 `withdrawalDigest` 時，若發生容量拒絕（`paused_capacity`，包含 `insufficient`／`expired`）、回傳租約缺少 `observedSettlement: true`，或分派前憑單逾期，系統會保留該次保留請求並回傳 `{ state: 'reconcile', batch }`，直到 `declineReady` 驗證撤回並推進修訂版本為止。在執行時期重啟準備、復原保留或後端交接之前，`OmnitronDaemon` 會呼叫 `StorageAdmission.assertDrained()`，並在仍有任何未結清的儲存空間保留或作用中的拒絕防護時拒絕交接。在遺失回應之後，請先透過 `OmnitronInfra.storageStatus` 進行協調，再重新結算或提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`、`RuntimeCopyRefused`）— 計算每個檔案系統的保留空間（總容量的 1/64，限制在 1–8 GiB 之間）與 MinIO 寫入餘裕空間（未知大小分片的下限為 1% 加上 1 GiB，已知大小分片則為 `2x`），並公開 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`），該錯誤會在 `omnitron --json backend install` 於建立複本前因保留檢查遭到拒絕時發出。Console 中的 **Containers → Check space** 與 `omnitron doctor --volumes-only` 都會讀取這些相同的安全邊際。
- **`@omnitron-dev/omnitron/storage-bootstrap`**（`startStorageBootstrap`、`StorageBootstrapOptions<Approval>`、`StorageExecutor<Approval>`）— 在受信任的擁有者行程內啟動一個**全新**且專用的單一實例已安裝 `BootstrapProcess`，並將單一認領的 `StorageExecutor` 掛載至已安裝的 Titan 實例，而不會加入現有的背景工作程序或從背景工作程序匯出項目或設定中探索執行器。它會驗證嚴格的 9 個索引鍵選項物件（作為原始作用中進入點的 `bootstrapPath`、`processName`、當發行別名與 `defineSystem().name` 不同時使用的選用 `definitionName`、精確的 `root` 建構函式、具備 `entry.mode === 'bootstrap'` 且經過即時驗證的 `InstalledRuntimeContext`、單一認領的 `executor`、非 nullish 的 `approval`、選用的 `recoveryId`，以及在每個啟動邊界呼叫的 `current()` 存活性／租約檢查）。它會拒絕待命、`requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、多實例集區或缺少 `afterCreate` 鉤子的設定。它會在 `afterCreate(app, ModuleClass)` 之前執行 `executor.prepareAttachment(app, root, approval, recoveryId)`，一律在 `finally` 中呼叫 `cancel()` 並在 `{ staged: true }` 時等待 `attached`，僅在確認 `attached === true` 時保持執行器開啟，並保證在遭到拒絕、失敗或呼叫 `shutdown()` 時執行冪等的單次關閉拆解。

### 受信任的儲存作業與有界本機日誌 {#trusted-storage-jobs}

對於必須在背景工作程序當機後仍能正常運作、且不會重複執行或過早釋放保留容量的受信任排程器，請將 `openStorageJournal` 與 `bindStorageJob` 搭配使用（請參閱 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)）：

- **原則固定（`StorageJobPolicy`）與涵蓋範圍預檢（`doctor --storage-job`）**：
  固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 個唯一的
  `(service, role)` 目的地（`role` 為 `'postgres-data' | 'postgres-wal' |
  'minio-data'`、64 位元十六進位 `containerId`、`startedAt`、絕對路徑 `mount`、正數
  `maxBytes`），以及選填的 `maxScratchBytes`。任何 `'postgres-data'` 固定都必須為同一個 `service` 配對對應的 `'postgres-wal'` 固定（反之亦然）。執行
  `omnitron --json doctor --storage-job <policy.json>`（`<= 128 KiB`，由呼叫端擁有，不可有連結或群組／全域寫入權限；與 `--compare-volumes` 互斥），即可針對單次
  `OmnitronInfra.observeStorage()` 呼叫驗證原則涵蓋範圍，而無需保留空間或傳送寫入作業
  （`data.jobCoverage` 包含以 1 為基底的目的地序數、`'scratch'`、
  `writeVerified: false`，以及在涵蓋不完整時產生的 `infra.storage-job` 診斷項目）。
- **執行時期與檔案系統不變條件（`openStorageJournal`）**：延遲載入
  `node:sqlite`，且需要 **POSIX + 具備 `enableDefensive` 與 `StatementSync.prototype.iterate` 的 `node:sqlite`**（測試基準版本：
  **Node.js 24.13.0**）。日誌路徑必須是位於 `process.getuid()` 所擁有之 `0700` 目錄內的無符號連結標準路徑，搭配 `0600`
  單一連結檔案（建議使用 `umask 077`），以及儲存於 SQLite 之外的穩定 32 位元組
  `integrityKey`（於 `close()` 時歸零）。僅於佈建期間傳入**一次** `create: true`，並在一般啟動時省略此參數。
  所有中繼資料與個別插槽記錄皆採用固定寬度填充與 HMAC-SHA256
  密封，因此終端更新永遠不會使資料庫在滿載時擴張，且磁碟上不會出現任何明文業務 ID、擁有者、掛載點或雜湊值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 預設為
  `1024` 個生命週期 ID（包含已結算與已復原的項目）。
  `store.capacity()` 會回報 `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }`——在 `maxEntries = 1024` 時，
  `maxDatabaseBytes` 為 `8.25 MiB`（`(maxEntries + 32) * 8192`），
  `settlementReserveBytes` 為 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），而
  `quotaBytes` 為 `25.75 MiB`。耗盡 ID 配額或檔案系統配額時，會擲出
  `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`，
  `reason: 'limit' | 'storage'`）。
- **執行、撤回與隔離復原**：僅針對先前未曾見過的已授權操作呼叫 `store.approve(approval)`，持久化傳回的
  `StorageJobKey`，並執行 `jobs.run(key.id)`。`run(id)` 使用
  `observedSettlement: true`，在執行前驗證目前的擁有者、持久化的作業版本、撤回證明與儲存拓撲，並在任何不確定的結果時傳回
  `{ state: 'reconcile', batch }`。重新啟動後，在不帶 `create: true` 的情況下重新開啟日誌，驗證
  `store.matchesApproval(reconstructed, savedKey)`，並呼叫
  `jobs.reconcile(savedKey.id)`——`reconcile` 永遠不會保留、提交或執行新工作，也永遠不會呼叫 `approve()`。
  - **`StorageApproval.evidence` 與唯讀義務／宣告查詢**：附加選填的 `evidence: { proofSha256, review }`（兩者皆為小寫 64 位元十六進位 SHA-256），即可將核准繫結至結構描述 `'storage-job/2'`（保留 `+192` 位元組插槽空間，在 `matchesApproval` 中必須完全一致；舊版核准仍維持 `'storage-job/1'`）。使用 `store.readObligation(id, authority)`（`authority`：`storageStatus` + `observeStorage`）來檢查尚未解決的已舉證 `StorageObligation`（包含已過期但尚未結清的保留），而不會簽發、宣告、提交或結算；並使用 `store.readClaim(key, approval)` 取得本機的 `{ deadlineMs, dispatched }` 快照，即使在擁有者關閉票證後亦然（過期永遠不會清除宣告，且這兩個值皆無法證明應用程式已認可）。
  - **核准前拒絕防護（`OmnitronInfra.guardStorageDecline` 與 `TrustedJournal.declineUnapproved`）：**
    在 `approve()` 提交前拒絕候選項目時，透過 `guardStorageDecline`（`StorageDeclineGuard`，繫結至 `attemptId`、`guardId`、`owner`、`revision`、`versionDigest`、`topology` 與 SHA-256 `guardBinding`）取得持久性的命名空間排除鎖定，封鎖 `reserve`、`submit`、`declineReady` 與擁有者移交，直到以 `result: 'declined-unapproved' | 'approval-won'` 與 `receiptDigest` 釋放（或在 `recovery: { successor, fenceDigest }` 下回收）為止。在本機日誌中，`store.unapprovedKey(input)`、`store.declineUnapproved(input)`（在同一個日誌插槽中寫入終端狀態 `'storage-job/declined-unapproved/1'`，以與 `approve()` 進行原子競爭）以及 `store.readUnapprovedDecline(input)` 會在回覆遺失時跨程序記錄並確認核准前拒絕。
  - **`store.declineReady(options: StorageDeclineOptions)`**：以原子方式將未認領的 `'ready'` 項目轉換為 `'withdrawn'`（`StorageJobEntry['state']`），檢查 `storageStatus({ ...scope, declineId })`（`declineCheck: { id, released, sampledAfterMs }`），要求撤回觀測的 `measuredAt` 必須嚴格大於 `sampledAfterMs`（擁有者時鐘），透過 `release?: Readonly<StorageDeclineRelease>` 繫結任何先前的 `approval-won` 防護，提交 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`，並且僅在確認控制器於 `revision + 1` 記錄了 `declined` 且無應用程式收據後才傳回 `true`（由 `StorageJobJournal.withdrawalDigest?` 提供證明摘要）。若遺失確認訊息，該義務將會保持開啟狀態。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**：在發生未預期的擁有者遺失後，於嚴格較新的 `successor` 執行授權（更高的 epoch 與相同的根原則摘要）下，針對已證明已認可、已過期、已提交且具版本的作業進行緊急單次嘗試結算。要求 `readFence(key)` 傳回 `StorageRecovery`（`outcome: 'committed'`、`successor`、64 位元十六進位 `fenceDigest`）、在 `successor` 下於票證過期後進行兩次全新觀測、儲存拓撲未變更，並在帳本中記錄持久性的 `minimumEpoch` 下限。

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

將堆疊從舊版主機擁有的基礎架構（`postgres`、`minio`、`nominatim`）遷移出來時，`OmnitronRetainedBindings`（`omnitron retained-bindings`）會透過本機 Unix Socket 作為明確的保管人協定執行，並使用雙向 Ed25519 + X25519 ECDH-ES/A256GCM 密封：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 列印用於雙向密封的保管人公開金鑰身分識別 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 根據確切的宣告摘要核准經過審查的舊版繫結票證 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 將已核准的繫結封裝密封或套用至新的輸出檔案 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤銷先前已核准的繫結票證 |

## CLI 介面 {#cli-surface}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建所有基礎架構 |
| `omnitron infra down` | 根據觀測到的 Docker ID 停止並移除擁有的獨立容器。其磁碟區會被保留。舊版的 `--volumes` 旗標會傳回錯誤。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本機主機清冊，或所選堆疊觀測到的容器與設定 |
| `omnitron infra logs [service] [-f] [-n N]` | 即時追蹤容器日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會傳回用戶端的結束狀態碼。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 審查、執行或檢查已註冊堆疊的遷移（包含使用 `--release --ledger` 準備好的本機發行版本遷移），或依相依性順序執行獨立的工作區遷移指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重新建立擁有的獨立容器並重複使用其現有磁碟區。 |

當同一部主機上的多個堆疊擁有相同的服務時，請明確選取擁有該服務的堆疊。CLI 會比對專案與堆疊標籤，並依據 ID 開啟檢查的容器。若缺少限定範圍的應用程式資料庫，指令將會以錯誤結束。對於遠端堆疊，請在該節點上開啟終端機並在該處執行指令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整參考：[CLI / 基礎架構](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 徵兆 | 原因 | 修正方式 |
| ------- | ----- | --- |
| 應用程式卡在「waiting for infrastructure」 | 關鍵服務狀態不健康或逾時 | 執行 `omnitron infra status` 檢查；調高 `startupTimeout` |
| `omnitron infra up` 回報連接埠衝突 | 兩個堆疊競爭同一個連接埠 | 在堆疊設定中使用 `portOffsets` |
| 協調器持續重新建立容器 | 映像檔已變更但快取過時 | 執行 `docker pull` 或 `omnitron infra reset` |
| 應用程式中出現幽靈環境變數 | 舊的服務宣告未清除 | 幽靈清理程序會自動處理；請在保留視窗過後重新執行 |
| 健康檢查通過但應用程式無法連線 | 網路防火牆 / Docker 網路不符 | 確認容器位於正確的網路上；檢查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在應用程式程式碼中寫死 `DATABASE_URL`。** 此子系統的核心目的就是自動注入該變數。請改為讀取 `process.env.DATABASE_URL`。
- **在核心服務上省略 `critical: true`。** 若未設定此項，應用程式會在資料庫就緒前啟動並嚴重當機。預設值為 `true`，請保持預設設定。
- **在 dev 與 staging 環境間共用 `redis` 執行個體卻未設定 DB 偏移量。** 鍵值空間會發生衝突。請使用 `portOffsets` 與 `redisDbOffset`。
- **使用容器重設來清空資料庫。** 重設作業會保留具名磁碟區。請使用資料庫本身經過審查的維護程序來變更其內容。
- **在環境變數範本中直接嵌入機密資料字面值。** 請使用 `${secret:X}` 範本；背景常駐程式會在注入時進行解密。
- **繞過解析器而手動撰寫 Docker Compose。** 與 `omnitron.config.ts` 產生偏移會導致協調器不斷反覆重建。

## 佈建前的就緒檢查 {#readiness-before-provisioning}

在啟動環境之前，請使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。這是一項觀測操作，而非應用程式勾點的試執行。它會使用與佈建相同的解析器來解析本機基礎架構計畫，且不會保留連接埠或註冊新的擁有者。

即使明確覆寫連接埠或認證資訊，系統自動推斷的資料庫與儲存貯體需求依然有效。針對同一個容器的衝突宣告將會拒絕整個計畫，而不是靜默選取第一個應用程式的規格。無效的服務預設集會導致解析失敗，而不會退回使用其他舊版計畫。關於涵蓋範圍請參閱 [Console 就緒報告](./console.md#stacks)，關於自動化整合則請參閱 [CLI 結束代碼](./cli.md#stack-management)。

## 延伸閱讀 {#see-also}

- [組態設定](./configuration.md) — `infrastructure: { ... }` 的定義位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服務參考](./services-reference.md) — `OmnitronInfra` 方法
- [系統架構](./architecture.md#infrastructure-subsystem) — 本模組在整體架構中的定位
