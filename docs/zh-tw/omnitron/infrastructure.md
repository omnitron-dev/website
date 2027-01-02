---
sidebar_position: 8
id: "zh-tw/omnitron/infrastructure"
slug: "/zh-tw/docs/omnitron/infrastructure"
title: "基礎設施"
description: "宣告式佈建 Postgres / Redis / S3 / 自訂容器。"
locale: "zh-tw"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# 基礎設施 {#infrastructure}

Omnitron 將基礎設施視為**應用程式的宣告式相依項目**。應用程式宣告其所需資源（例如 Postgres 資料庫、Redis 執行個體、自訂區塊鏈守護程式，或任何服務）。擁有該應用程式的堆疊（stack）會佈建缺少的服務、解析連線參數，並在應用程式啟動時注入這些參數。節點配置（node allocation）或外部受管堆疊則使用明確的連線設定，不會重複佈建這些服務。

使用[拓撲工作區](./topology.md)來檢視配置位置與繫結關係。跨節點修復、資源感知配置與資料復原皆遵循[控制平面設計](./resilient-control-plane.md)；僅佈建容器本身並不會實現這些保證。

已依據 `apps/omnitron/src/infrastructure/` 驗證：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 協調器服務
- `service-resolver.ts` — 為每個堆疊挑選合適的提供者
- `container-runtime.ts` — Docker 提供者
- `stack-infra-manager.ts` — 各堆疊的生命週期管理
- `server-registry.ts` — 裸機連線登錄表
- `config-normalizer.ts` — 結構描述驗證
- `host-ingress.service.ts` — 共用主機入口（host ingress）生命週期
- `host-ingress-config.ts` — 主機閘道設定
- `infrastructure-gate.ts` — 就緒屏障（在相依服務健康之前阻擋應用程式啟動）
- `phantom-endpoint-janitor.ts` — 清理無效的解析結果
- `presets/` — 內建預設集（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供者執行時期合約
- `types.ts` — 公開型別
:::

## 兩層宣告架構 {#two-layers-of-declaration}

| 層級 | 宣告內容 | 位置 |
| ----- | ---------------- | ----- |
| **生態系（Ecosystem）** | 整個專案存在哪些服務 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **應用程式（App）** | 此特定應用程式需要什麼 | `config/default.json` → `omnitron: { ... }` |

生態系層宣告「我們在連接埠 5432 上執行 Postgres 並包含這些資料庫」；應用程式層則宣告「我需要透過這些環境變數存取 `main` 資料庫」。解析器（resolver）會將兩者串接起來。

## 基礎設施擁有權 {#infrastructure-ownership}

相依項目探索僅能回答應用程式需要什麼，並不代表每個節點都有權限佈建該相依項目或執行其遷移（migration）。堆疊的 `infrastructureOwnership` 負責宣告該項職責：

| 模式 | 職責 |
| --- | --- |
| `stack`（預設） | 堆疊會將探索到的需求與基礎設施宣告合併，佈建服務並負責其遷移作業 |
| `controller` | 產生的本機節點配置會使用控制器提供的連線設定來啟動應用程式；其 `managedOrigin` 會識別來源專案／堆疊 |
| `external` | 堆疊會針對明確設定的現有服務啟動應用程式；由外部維運者負責佈建與遷移作業 |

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

控制器仍對來源堆疊的基礎設施負責。重新啟動其節點配置時，不得將應用程式需求重新解譯為新的 `sample/deployed` 容器、替換成預設的資料庫／Redis 端點，或重新執行遷移。產生的配置會保留已解析的應用程式設定及其明確的來源繫結。此規範適用於 Omnitron 的佈建與遷移階段；由應用程式自行擁有的啟動掛鉤（startup hook）仍遵循應用程式本身的設定，且必須遵守相同的擁有權原則。

非擁有模式（non-owning mode）僅適用於本機應用程式配置，不適用於控制器的遠端／叢集堆疊。這些模式會拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略屬於其他堆疊的生態系預設值；請明確提供應用程式連線設定。當僅有部分相依項目為外部服務時，擁有型堆疊仍可使用各服務的外部覆寫設定。擁有權診斷會將這些情況與 Docker 守護程式無法使用的情形區分開來。在透過適當檢查驗證端點可達性、憑證與結構描述之前，外部服務的就緒狀態仍為 **unknown**；跳過佈建並不代表資料庫已準備就緒。

當堆疊轉為非擁有模式時，擁有權重新整理會釋放過時且位於同行程內的監視器（in-process monitor），但不會停止或移除容器、變更磁碟區或執行遷移。具有 `managedOrigin` 但缺少明確擁有權模式的舊版配置會採取安全關閉（fail closed）策略，直到完成遷移為止。較舊且未繫結的已產生設定無法僅透過名稱識別；它需要經過稽核的來源繫結與相容的執行時期。新的產生器不會追溯修復執行中的節點。

使用 `--keep-infrastructure` 進行的維護停止也會保留持久化的保存原則（preservation policy）。經過審查的保存啟動會重新檢查現有的原生資源，而不進行佈建或重新執行設定與遷移。一般啟動與自動啟動皆無法繞過該原則。在恢復保留的發行版本時，請遵循[保存啟動審查](./cli.md#restart-with-preserved-infrastructure)；僅在確實有意套用這些變更時，才選擇另外審查的協調作業（reconciliation）。

## 就緒狀態包含必要的服務設定 {#readiness-includes-required-service-setup}

執行中的容器、成功的原生健康狀態探測，以及已完成的服務設定，這三者是各自獨立的事實。Omnitron 會同時保留這三項紀錄。帶有 `postProvision` 的預設集必須成功完成，基礎設施才會進入就緒狀態。建立 PostgreSQL 資料庫與所需擴充功能，以及建立 MinIO 儲存貯體（bucket）並停用匿名存取，皆屬於必要設定。部分成功不允許堆疊回報就緒；診斷資訊會指出失敗的宣告項目。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 來檢視設定狀態與原因。Console 會在「Containers」與堆疊基礎設施頁面顯示相同的佐證資料。Docker 健康狀態欄位仍反映原生探測結果；因此即使設定失敗，該欄位仍可能顯示 `healthy`。`pending` 表示設定尚未完成，`ready` 確認所觀測到的容器世代已完成設定，而 `failed` 則會包含失敗原因。缺少設定觀測紀錄代表**未驗證（not verified）**；較舊的守護程式或僅包含原生資訊的清單無法證明設定已成功。當本機守護程式無法使用時，未指定範圍的 `infra status` 會標記僅為原生層級的資料。

若未指定 `--stack`，清查範圍涵蓋目前這台機器。若指定 `--stack example/dev`，控制器會先解析公開專案與堆疊，再依據已登錄的擁有權標籤選取本機容器。對於遠端或叢集堆疊，結果會來自其所屬節點。回報零個服務的節點會與未回報清查清單的節點分開識別。若各節點覆蓋不完整，指令會傳回非零結束碼，並保留已回應節點的資料列。若控制器無法解析所請求的堆疊，該指令會回報失敗。

當原生健康狀態允許時，失敗的設定會以有界退避（bounded backoff）方式重試。這不會重新啟動原本健康的容器。新的容器識別碼、重新啟動時間或變更後的設定宣告都會使先前的確認失效。後端交接（handoff）會保留觀測紀錄；原生輪詢無法抹除失敗的設定紀錄。復原至較舊的後端後，舊版不會強制執行這些新的設定診斷。

自訂預設集掛鉤必須具備冪等性（idempotent），且在任何必要步驟失敗時擲出錯誤。PostgreSQL 擴充功能必須存在於所選的映像檔中。MinIO 設定重試會恢復 `anonymous=none`，即使該儲存貯體是由較舊設定所建立亦然。設定錯誤會使用 Titan 診斷機制，並在截斷文字長度之前先遮罩已知的服務憑證。基礎設施就緒結果並不代表應用程式結構描述遷移、外部服務或端對端應用程式健康狀態已通過驗證；這些項目各有獨立的檢查機制。

原生迴歸檢查 `node test/runtime/preset-readiness.mjs dist`（建置後於 `apps/omnitron` 目錄執行）需要已快取的 PostgreSQL 與 MinIO 預設集映像檔。該檢查僅會建立無網路、無對外公開連接埠、CPU／記憶體受限且資料存放於記憶體的私有容器，並在結束後精確移除這些容器。

## 生態系層 — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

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

- **預設集簡寫（Preset shorthand）** — `{ preset: 'postgres', config?: {...} }`。預設集登錄表會將其展開為完整的 `IServiceRequirement`。
- **完整需求（Full requirement）** — 直接撰寫 `IServiceRequirement` 物件以用於自訂服務。

### 內建預設集 {#built-in-presets}

| 預設集 | 類型 | 預設連接埠 | 備註 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可設定擴充功能、資料庫、版本 |
| `redis` | cache | `6379` | 可設定 maxmemory 原則 |
| `minio` | storage | `9000` (API)、`9001` (console) | 儲存貯體、配額、公開／私有 |
| `openresty` | gateway | `8080` | 掛載 `configDir`，支援熱重載 Lua |
| `tor` | daemon | 可設定 | 支援隱藏服務（Hidden service） |

預設集具有版本控制：升級 omnitron 版本可能會變更預設集的預設值，但每個專案都會各自鎖定其生態系設定。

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

為了維持向下相容性目前仍可運作，但未來將以統一的 `services: { ... }` 對應表作為標準格式。

## 應用程式層 — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

在各應用程式的 `config/default.json` 中：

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

解析器會將此設定與生態系層級的宣告合併，並產生各應用程式專屬的環境變數注入。

### 簡寫布林值 {#shorthand-booleans}

| 宣告方式 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共用的 Postgres 中為此應用程式自動建立一個資料庫；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（預設集架構支援替代方案；目前僅內建 `postgres`） |
| `"redis": true` | 在共用的 Redis 容器中自動指派一個 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 在共用的 MinIO 上使用預設儲存貯體（除非透過 `image` / `docker.image` 指定，否則會從隨附的 MinIO Dockerfile 建置） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 具備配額的具名儲存貯體 |

TypeScript 介面上的 `database.dedicated` 與 `redis.dedicated` 是為了未來相容性而保留，目前解析器**不會讀取**這些欄位 — 同一個堆疊中的所有應用程式會共用一個 PostgreSQL 容器（各自獨立的資料庫）與一個 Redis 容器（各自獨立的 DB 索引）。當應用程式需要隔離的伺服器時，請使用獨立的堆疊或明確指定 `serviceOverrides.external` 主機。

### 自訂基礎設施 {#custom-infrastructure}

若應用程式需要預設集以外的基礎設施，請在 `infrastructure: { <name>: {...} }` 下宣告完整的 `IServiceRequirement`。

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
| `${host}` | 由佈建器解析的主機名稱／IP |
| `${port:<name>}` | 指定連接埠名稱解析後的連接埠號 |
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

應用程式在啟動時會收到實際的值 `SEARCH_URL=http://localhost:9200` 與 `SEARCH_API_KEY=<decrypted value>`。

### 網路模式 {#network-modes}

`networkMode` 讓單一宣告能依據不同環境進行差異化佈建：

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

在堆疊層級或透過環境變數設定 `networkMode` 後，解析器會挑選相符的變體。當堆疊覆寫針對已宣告預設 `networkMode` 的服務切換 `networkMode` 時，必須具備針對目前佈建器（`docker` 或 `bareMetal`）所宣告的變體，且基礎區塊中出現的每個指令或範本欄位（Docker 為 `command`/`entrypoint`；裸機為 `unitTemplate`/`configTemplate`/`installCommand`）都必須由該變體或覆寫設定明確提供，而不會靜默繼承原本網路的指令。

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

**基礎設施閘門（infrastructure gate）**（`infrastructure-gate.ts`）會阻擋應用程式啟動，直到所有 `critical: true` 的服務皆處於健康狀態為止。非關鍵服務則採盡力而為（best-effort）原則。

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
- `bareMetal: { ... }` — 覆寫裸機（bare-metal）設定。
- `startupTimeout?: number` — 覆寫啟動就緒期限（毫秒）。
- `critical?: true` — 將選用服務提升為此堆疊的必要服務；應用程式範圍的覆寫（`app/service`）無法放寬共用的 `critical: true`。
- `internalProbeAuth?: 'basic' | 'digest'` — 強制使用[受限的 JSON-RPC 健康探測](#bounded-jsonrpc-probes)，並搭配掛載於 `/run/probe/health.netrc` 的專用唯讀 `probe-netrc` 磁碟區（`boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`，且無行內 `jsonrpc.auth`）。應用程式範圍的覆寫無法變更共用的 `internalProbeAuth`。
- `disabled: true` — 為此堆疊完全略過此服務。

覆寫也可以使用 `<appName>/<serviceName>` 鍵來設定為應用程式範圍：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供者 {#docker-provider}

Docker 是 `dev` / `test` 堆疊的預設選項。此提供者會：

1. 拉取映像檔（若本機尚無）。
2. 若容器網路不存在，則建立該網路。
3. 使用宣告的連接埠 / 磁碟區 / 環境變數啟動容器。
4. 輪詢 Docker 的健康檢查，直到變為健康狀態（或達到 `startupTimeout`）。
5. 向解析器（resolver）回報 `ContainerState`。

容器生命週期會進行協調（reconciled）— 提供者會定期驗證宣告的服務是否與執行中的容器相符。發生偏移（drifted）的容器會被重新啟動；孤立（orphaned）的容器則會被移除。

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

請注意 `volumes` 是一個**映射（map）**（`name → path | spec`）而非陣列，且容器環境變數為 `environment`（而非 `env`）。此處沒有 `privileged` / `capabilities` 欄位。

#### 隔離的內部服務群組 {#isolated-internal-service-groups}

設定 `docker.network: { name: '<group>', internal: true }` 會將服務加入名為 `omni-internal-<sha256([project, stack, group])>` 的堆疊本機隔離 Docker 橋接網路，並帶有擁有權標籤（`omnitron.network-group`、`omnitron.network-id`）。一般網路與縮寫的 Docker 網路 ID 會被拒絕加入內部群組。內部服務強制執行嚴格的強化（hardening）措施：

- **禁止無人值守重新啟動或權限提升：** `restart` 預設為並要求 `'no'`（且保留的 exit-255 無人值守重新啟動會被停用），`critical` 不可為 `false`，禁止使用 `extraHosts`、`docker.sock` 掛載、主機命名空間與權限提升，且發布的接聽器僅限回環位址（`127.0.0.1`）。
- **明確的連接埠發布（`publishPorts`）：** 將回環接聽器限制為非空且不重複的具名連接埠清單。應用程式環境變數範本 `${port:<name>}` 僅能參照已發布的連接埠，容器健康檢查繼續使用內部容器連接埠，且應用程式範圍的覆寫無法移除或擴充共用的 `publishPorts` 清單。
- **無根（Rootless）私有磁碟區釘選：** 新的具名磁碟區僅能從空的 `_data` 目錄配置於本機無根 Docker 引擎（`name=rootless`）上，並記錄 `omnitron.volume-owner`、全新的 UUIDv4 `omnitron.volume-creation`，以及僅在經過驗證的前代重建之間延續傳遞的 SHA-256 `omnitron.internal-volumes` 收據。
- **背景工作觀測：** 控制器會將 `managedServiceGroups` 傳播至節點配置、在啟動前釘選容器、處理程序與端點身分、強制該應用程式中受監管的處理程序使用 `critical: true`，並公開 `RUNTIME_CONTEXT.observeInternalGroup(group)`（僅當所有背景工作及其啟動版本皆確認上線時才回傳 `workersReady: true`）。請參閱[Orchestrator — 內部服務觀測](./orchestrator.md#internal-service-group-observation)。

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

記憶體大小使用 Docker 的二進位單位。正數的 RAM 限制或保留量必須至少為 6 MiB；保留量不可超過非零的硬性限制。保留量為軟性目標，而非硬性上限。記憶體或 CPU 設為零會移除該限制，但不會設定 swap。CPU 值必須為有限的非負數，且可精確表示為奈秒級 CPU（nano CPUs）。共用記憶體大小設為零會選擇 Docker 的預設值。若存在頂層 `docker.shmSize`，則會覆寫 `docker.resources.shmSize`。

驗證會在建立網路、磁碟區或容器之前執行。建立之後，Omnitron 會檢查實際的 Docker `HostConfig`，包含 CPU 配額覆寫；僅憑期望規格標籤並不足以證明限制已強制執行。相同的觀測結果也會參與基礎設施協調與交接接管（handoff adoption）。

**現有部署：** 較早的版本可能會保留資源宣告而未將其傳遞給 Docker。協調程序現在會將這些容器（包含有狀態服務）回報為需要重建。在進入維護時段前，請檢查計畫、具名磁碟區、映像檔釘選與實際限制。後端交接必須拒絕不相符的基礎設施而非靜默接受；當需要重建時，預期會產生替換的容器 ID。現有的具名磁碟區會被重複使用，但容器替換會中斷服務。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

具名磁碟區會依需求建立，並在容器重新啟動後保留。繫結掛載（Bind mounts）則會逐字讀取主機路徑。

## 裸機提供者 {#bare-metal-provider}

對於 `prod` 堆疊（或任何不想使用 Docker 的情境），請宣告裸機（bare-metal）佈建提示。這些設定會告知 Omnitron 如何在目標主機上安裝 / 定位 / 驗證該服務：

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

此處沒有服務探索層（無 `consul` / `k8s` 提供者）— 裸機設定僅描述安裝與磁碟上的配置。即時的外部端點則是透過 `serviceOverrides.external` 進行接線。

### 追蹤主機套件 {#tracking-host-packages}

在取用主機相依項目的裸機變體下宣告這些相依項目。例如，使用系統 Tor 代理伺服器的服務可以追蹤主機發行版的穩定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

選用的 HTTPS 套件庫會選取其 `<VERSION_CODENAME>/main` 二進位頻道。請在節點上使用限定範圍的 `Signed-By` 金鑰進行設定。若未指定套件庫，則由主機的 APT 原則選取候選版本。像 `Requires=tor@default.service` 這樣的 systemd 相依性僅用於排序服務，並不帶有任何套件版本限制。

`omnitron infra inspect <project>/<stack>` 會讀取本機索引，並回報已安裝與候選版本、套件保留（holds）及來源不相符的情況。管理員可在 Console 中的 **Stacks → Diagnose → Inspect hosts** 下檢視相同的證據。堆疊佈建會在解析版本前，於非特權的私有 `0700` APT 狀態目錄中重新整理套件清單。預覽會列出任何新的遞移相依項目。佈建會再次檢查選取結果，並拒絕移除、降級、變更其他已安裝套件或變更相依性集合的操作。套件維護者指令碼可能會重新啟動服務，因此請在維護時段內檢視線上升級。套件檢查會在檢視與佈建時執行。當您需要在部署之間進行更新時，請在主機上設定排程修補維護。

對於以已驗證封存檔而非發行版套件形式發布的裸機服務，請宣告 `binaryRelease`（`name`、`version`、`executables`，以及每個架構對應的 `archives[arch]`，其中包含 `url`、`sha256` 與選用的 `directory`）。佈建程序會使用主機的 Python 3.9+ 驗證器驗證封存檔摘要，並將可執行檔解壓縮至 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker 的 `tor` 預設設定具有獨立的套件生命週期。其 Alpine 3.24 進入點會在啟動時從穩定分支解析 Tor，即使容器中已安裝該套件亦然。執行中的處理程序在重新啟動前會維持使用目前的二進位檔。請分別檢視系統代理伺服器與洋蔥閘道（onion gateway）。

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

健康狀態僅在容器為 `running` 時才是目前的 Docker 探測結果。已停止、暫停或正在重新啟動的容器會回報其生命週期狀態與 `health: none`；Docker 先前執行時儲存的探測結果不會被重複用作目前的判定。只有當容器處於 `running`、`exitCode` 為安全整數，且奈秒級精確度比較確認 `completedAt >= startedAt` 時，才會將 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）填入 `IStackInfraStatus['services'][name]` — 來自較早容器實例的探測結果即使在同一毫秒內也會被捨棄。`healthCheck` 是最後一次已完成原生探測的診斷中繼資料（與彙總的 `health` 不同，且在沒有更新的探測完成前，它可能會在多次輪詢中重複出現）。保留准許（Preservation admission）與 `doctor`（`infra.health-probe`）會強制要求最新的原生探測：若目前 `(containerId, startedAt)` 的最新已完成探測遺失、過時（預設超過 60 秒或 `interval + timeout`）或失敗（`exitCode !== 0` 或 `failingStreak > 0`），僅憑 Docker 的彙總 `healthy` 字串已不足以通過；當過時或失敗的探測出現在其他方面皆健康且未變更的容器世代上時，保留預檢（preservation preflight）會回報 `probe-pending`（允許啟動後驗收在其觀測期限內等待），並在無法建立探測證據時以 `probe-unverified` 封鎖。結束失敗、OOM 終止及其原因仍保留於 `error` 中。相同的讀數會同步提供給 CLI、Console（**Not ready**）與拓撲（topology）。

在本機 Docker 守護程式重新啟動後，若同層容器在兩分鐘內重新啟動，則以代碼 `255` 結束的保留 `always`/`unless-stopped` 容器會自動復原，且重新載入的 checkout 閘道會針對替換的背景工作驗證其掛載的目錄樹與 Lua 位元組（請使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 來橋接較舊的後端）。

## 協調迴圈 {#reconcile-loop}

常駐程式內部會定期執行協調器（reconciler）：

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

協調器每 30 秒執行一次，並支援隨需執行（`omnitron infra up` / `infra down`）。

### 套用變更後的宣告 {#applying-changed-declarations}

重新讀取專案組態後，啟動已停止或失敗的堆疊時會再次解析目前的基礎設施宣告。本機管理員與接收節點會透過相同的佈建路徑套用此計畫。現有的觀察器（observer）會被重複使用；其首次宣告並非永久快取。啟動已經在執行中的堆疊仍維持冪等性，不會部署組態變更。

當映像檔、環境變數、掛載、指令或原生健康檢查發生變更時，會進入正常的規格協調流程。只有受影響的容器會被重新建立；未變更的服務會保留其原生識別碼，具名磁碟區也會維持在原位。即使容器規格未變更，更改資料庫或儲存桶（bucket）設定仍會使先前的就緒狀態結果失效，且必要的設定必須再次執行並成功。替換容器可能會導致受影響的服務中斷：套用變更後的宣告前，請先規劃該中斷時間並驗證資料／結構描述相容性。

在替換先前的定義前，系統會先完整解析候選宣告。先前的健康掃描、原生協調與端點清理會優先排空（drain）。針對同一個堆疊，並行佈建、停止、擁有權重新整理或後端交接無法靜默確認衝突的操作。重試失敗時會保留觀察器與已接受的預期狀態，以便進行診斷與重試。無效的解析結果會保持先前的定義不變。

移除宣告會釋放其觀察器，但**不會**刪除該容器或其資料。明確移除堆疊所擁有的資源時，仍需透過一般的審查停止路徑處理。僅限監控的擁有權重新整理也維持獨立：它無法變更保留中容器的規格。

建置完成後，從 `apps/omnitron` 執行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可演練原生重新組態、冪等重試，以及搭配保留磁碟區哨兵值（sentinel）的審查停止／啟動流程。此測試裝置會使用來自快取 `alpine:3.24` 的兩個隔離容器，不公開任何連接埠，並在驗證後僅移除其自身的容器與暫存磁碟區。

### 你停止的容器又重新啟動了 {#a-container-you-stopped-comes-back}

這是維運人員最常遇到的狀況，而且很容易被誤認為其他問題。**任何已宣告但未在執行中的服務，都會在一個週期內重新啟動**——在你停止它後的最多 30 秒內，`docker stop` 看起來就像是白費工夫一樣。常駐程式會記錄 `Service not running — auto-restarting`。

在嘗試對基礎設施重現服務中斷情境前，有幾點值得注意：`docker stop sample-dev-redis` 的效果只會維持到下一個協調週期，並不會讓服務持續保持停止。容器本身的 `RestartCount` 會維持為 `0`——這不是 Docker 做的——而 `StartedAt` 會更新，這正是將此行為與 Docker 重啟原則區分開來的依據。若要讓服務持續保持停止，請透過 `omnitron infra down` 來停止它（這屬於明確宣告的意圖，而非協調器需要修正的狀態偏移），或是執行一個不受常駐程式管理的一次性容器。

### 何時停止重試 {#when-it-stops-trying}

重啟失敗會進入指數退避（exponential backoff）：從 30 秒開始，每次加倍，上限為 15 分鐘。針對執行中但處於 **unhealthy** 狀態容器的復原流程會使用相同的延遲機制，並計入每一次重新建立的嘗試，包括建立成功但新容器尚未轉為健康狀態的情況。`starting`、未知的健康狀態以及成功的建立呼叫都不算完成復原。唯有當執行中的容器被觀測為 `healthy`（或未宣告原生探測），且沒有任何必要的設定失敗時，才會清除延遲計數。退避狀態在常駐程式的診斷日誌中皆可檢視。

健康異常（unhealthy）的復原必須同時滿足以下所有條件：

- 針對相同的完整容器 ID 與 `StartedAt`，有多次已完成且失敗的 Docker 探測；重複讀取同一筆快取結果不會計為另一次失敗。
- 距離首次有效觀測到該異常執行個體起至少經過 60 秒，且在該期限或之後仍有新的失敗紀錄。
- 最後一次探測時間不超過 60 秒前，且時間戳記不得為未來時間或早於目前容器的啟動時間。若缺少或有無效的原生證據，系統會保留原容器並記錄復原正在等待的原因。
- 重試延遲已到期，且在移除前立即執行過一次新的原生檢查。若容器已復原、重新啟動或被替換，則會取消該移除決定。

Docker 本身的 `restarting` 狀態交由其原生重啟原則處理。自動健康復原與一般佈建會共用同一個單一容器變更鎖定（per-container mutation lock），且兩者都會在交接監控擁有權之前完成排空。唯有完全符合原生 ID 且具備相符 Omnitron 配置標籤的容器才能被移除。探測指令的輸出會從 `healthCheck` 中排除；其中繼資料僅包含完成時間與結束代碼，因此指令輸出不會透過此診斷欄位外洩。

後端交接會保留原生失敗證據與重試延遲。匯入較舊的快照會開啟新的確認視窗：歷史輪詢次數無法用來證明不同的失敗事件。回復（rollback）至較舊的後端版本會還原該版本的復原原則，而不會保留較新版本的安全保證。

若要驗證 Docker 的真實探測時間戳記與經過的寬限期，請在建置完成後從 `apps/omnitron` 執行 `node test/runtime/native-health-recovery.mjs dist`。該測試會在單一拋棄式容器中使用快取的 `alpine:3.24` 映像檔，配置 0.25 CPU、32 MiB 記憶體，且不啟用網路、連接埠或磁碟區。它會實際觀測失敗與復原過程至少 60 秒，最後僅移除其自身的容器。

## 幽靈端點清理器 {#phantom-endpoint-janitor}

當機或已被移除的應用程式會在狀態儲存庫中留下過時的環境變數注入紀錄。幽靈清理器（phantom janitor）會負責掃除這些項目：

- 僅被已移除應用程式參照的端點 → 標記為幽靈（phantom）。
- 超過保留期限的幽靈端點會從狀態儲存庫中移除。
- 底層的 Docker 容器不會被移除，除非明確要求（維運人員可能會想保留資料）。

## 基礎設施中的密鑰 {#secrets-in-infrastructure}

可針對每個服務透過 `secrets` 宣告：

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

`:` 前方的字串是範本中使用的邏輯名稱；`{ secret: 'X' }` 則是指向常駐程式加密密鑰儲存庫中的鍵值（`omnitron secret set X ...`）。密鑰會在**注入當下**解析——絕不會寫入磁碟。

## 個別服務的健康檢查 {#health-checks-per-service}

健康檢查是一組單一的判別式 `{ type, target }` 配對，而非巢狀探測區塊的集合：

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

共有四種探測類型——`http`、`tcp`、`command` 與 `jsonrpc`（用於 JSON-RPC 2.0 常駐程式與 RPC 節點）。基礎設施閘門會依據這些檢查結果，決定何時放行相依應用程式的啟動閘門。

### 受限的 JSON-RPC 探測與私人探測帳號 {#bounded-jsonrpc-probes}

除非你主動啟用 `boundedProbe: true`，否則 JSON-RPC 健康檢查會保留原有的 `CMD-SHELL` 指令與 `containerSpecHash`（明確指定的 `docker.healthCheck` 永遠優先）。切換 `boundedProbe` 會變更不可變的 Docker 健康檢查設定，且在雙向切換時都需要經過審查的容器替換流程（`--infrastructure preserve` 會拒絕規格不相符的變更）：

- **受控的逾時預算與安全的 `curl` 旗標：** 需要外層 Docker 的 `timeout >= 2ms`（預設為 `'10s'`）。Omnitron 會將總傳輸時間預算設為 Docker 逾時的 80%，並將連線逾時設為該值的一半且上限為 `2s`（下限 `1ms`；例如 `10s` → 連線 `2s`、`--max-time` `8s`），並執行 `curl -q -sf --globoff --noproxy '*'`（停用 `.curlrc`、Proxy 與 URL 萬用字元展開）。若未設定 `requireResult`，則會以 `exec curl ... --output /dev/null` 取代外層 shell。
- **嚴格的 JSON-RPC 2.0 驗證（`requireResult: true`）：** 需要啟用 `boundedProbe: true`，且容器內具備 `curl` 8.4+ 與 `jq`。系統會透過 `--max-filesize 65536`（64 KiB）限制回應大小，並驗證 curl 結束代碼為 `0`、HTTP 狀態為 `200`，以及單一的 JSON-RPC 2.0 物件（`jsonrpc == "2.0"`、`id == "health"`、無 `error` 欄位、`has("result")`、`.result != null` — `false` 與 `0` 皆為有效值 — 且為有限數值）。若缺少 `jq` 則探測會失敗；回應主體與剖析錯誤都會被捨棄，以防止探測輸出外洩。
- **嚴格串流設定檔（`resultProfile: 'strict-v1'`）：** 此為選用的強化防護機制，需要 `boundedProbe: true`、`requireResult: true`、外層 Docker `timeout >= 1s`、POSIX `/bin/sh`、`curl` 8.4+、`jq` 1.7+（`--stream`）、GNU coreutils `timeout`（不使用 `--foreground` 的程序群組訊號傳遞），以及能夠回收已結束子程序的容器 init 程序。`curl` 會獲得 Docker 逾時的 70%（`--max-filesize 65536`），而獨立的 `LC_ALL=C timeout --signal=KILL` 監看程序會在 80% 時終止整個程序群組（包含停滯的 `jq` 剖析器），且 `jq -ne --stream` 會在 `jq` 合併資料之前，先行拒絕重複的頂層封套欄位（包含跳脫拼寫與不相交物件值）、超過 `64` 層的巢狀深度，以及非有限／NaN 數值。省略 `resultProfile` 則會逐位元組保留現有產生的指令。
- **由 Vault 佈建的探測憑證（`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`）：** 請使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 佈建或輪替憑證，此指令會寫入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（於 `0700` 目錄中的 `0600` 檔案）。在 `docker.volumes` 中將**父目錄**以唯讀方式掛載（`readonly: true`，切勿直接綁定單一檔案，以免在原子輪替過程中鎖死舊的 inode），接著設定 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，並省略內嵌的 `auth`。在隔離的服務群組上，設定堆疊覆寫 `internalProbeAuth: 'basic' | 'digest'` 會自動強制啟用 `boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`，並於 `/run/probe/health.netrc` 掛載專用的唯讀 `probe-netrc` 磁碟區（在容器建立後從鎖定的本機 `health.netrc` inode 填入內容，不會將憑證寫入摘要或收據中；且禁止使用內嵌的 `jsonrpc.auth`）。採用 Cookie 驗證的常駐程式則需使用自訂的 `command` 或 `docker.healthCheck`。

## API 閘道器整合 {#api-gateway-integration}

當設定了 `gateway`（無論是預設組態或自訂組態）時，Omnitron 會結合你的 `configDir` 與自動產生的上游對應表（由 `gateway-render.ts` 與 `presets/gateway-openresty.ts` 產生），具體化為 OpenResty 組態。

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

這代表你的應用程式程序可以更換連接埠，而維運人員撰寫的 nginx 組態無需更改——自動產生的上游對應表會始終指向目前的位置。當路由至本機 Unix 網域通訊端（Unix domain sockets）時，請設定 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 只會在 TCP 上游有需要時，才開啟條件式的主機 TCP 防火牆規則。

## 主機擁有的公開入口 {#host-owned-public-ingress}

對於多租戶正式環境 Linux 主機，`OmnitronInfra` 會獨立於應用程式堆疊與背景服務重新啟動之外，擁有並管理單一公開的 OpenResty 容器。該容器帶有專用的 `omnitron.host-ingress.*` 標籤，並刻意省略 `omnitron.managed`、專案與堆疊標籤，因此堆疊拆解與一般的 `infra down` 永遠不會選取到它。狀態與私密不可變憑證快照存放於 `~/.omnitron/host-ingress`（請以嚴格的權限進行備份）；發佈時會針對以 `@sha256:...` 摘要鎖定的映像檔使用 `--pull never`、Linux `flock` 鎖定，以及受限的容器資源上限（`1` 個工作程序、`1` 個 CPU、`256 MiB` 記憶體、`64` 個 PID、`64 MiB` tmpfs）。

主機只需設定一次（設定完成後即不可變；控制監聽器僅繫結至 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 以及 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主機與未知的 TLS SNI 都會被拒絕。

應用程式會透過以完整 `(project, stack, app)` 擁有者元組為索引鍵的比較並交換（compare-and-swap）世代來發佈路由（僅在首次發佈時使用 `expectedGeneration: null`；上游限制為常值 `127.0.0.1` 或 `::1`；`maxBodyBytes` 預設為 `16 MiB`，上下限為 `1–128 MiB`）：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 唯讀狀態：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 唯讀准入檢查（擁有權、保留連接埠、結構描述、憑證 SAN/金鑰相符性；回報 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可變暫存區加上實際的 `nginx -t` 驗證，不更動 `current`（`nativeConfigValidated: true`，並回傳 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 不可分割符號連結發佈加上迴路世代確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除單一 `(project, stack, app)` 擁有者，同時保持其他租戶完整無損 |
| `omnitron --json infra ingress restore <manifest>` | 在 `expectedGeneration` + `expectedOwnerRevision` 的保護下，將單一擁有者復原至 `fromGeneration`，而不影響其他租戶 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二個租戶加入之前，復原初始順序 1（sequence-1）的舊版來源交接 |
| `omnitron --json infra ingress recover` | 在當機後完成或復原中斷的發佈或接管日誌 |

若要在部署期間將單一租戶置於維護模式而不干擾其他租戶，請保留其網域、TLS 與 `reservedPorts`，並將其 `locations` 替換為 `[{ "path": "/", "deny": 503 }]`（會回應 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要從應用程式擁有的主機網路來源進行初始遷移，請在首次執行 `validate`/`apply` 時提供 `takeover` 描述元（包含 `containerId`、`containerName`、`expectedLabels`，以及固定的分葉 DER `certificateSha256` 探測）；`stack start --infrastructure preserve --dry-run` 會在 `retainedIngress` 下追蹤已驗證的前置容器。在原始專案的路由撤回後，完整的 `stack stop` 現在可以完成移除該原始專案，並在過程中驗證較新的服務世代、作用中的主機代理與已退役的前置容器身分，同時在未完成的停止過程中阻止自動重建。請參閱 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md)。

## 儲存空間根目錄與批次保留 {#storage-roots-and-batch-reservations}

會持續擴大本機磁碟區或 MinIO 物件儲存空間的長時間執行作業，可以透過控制器擁有的 SQLite 保留機制來協調容量，而不必彼此競搶可用磁碟空間。請使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 儲存 VM 映像檔、後端儲存空間與暫存目錄的執行個體本機檔案系統識別資訊（`device` + `inode`）（初始值可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，並永久保存於 `SavedDaemonConfig.storageRoots` 下，且永遠不會在 RPC 背景服務設定中公開）。在已設定虛擬儲存根目錄的受管主背景服務上，這些相同的根目錄也會啟用[控制器指標保留區保護](./observability.md#metric-persistence-and-confirmation)。

三個公開子路徑公開了共用的准入、預算與受信任工作程序附加輔助函式：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`readStorageHeadroom`、`storageTopology`、`storageSuccessor`、`storageRecoveryDigest`、`StorageJournalFullError`，以及型別 `StorageHeadroom`、`StoragePeak`、`StoragePeakHeadroom`、`StorageDeclineGuard`、`StorageDeclineGuardRequest`、`StorageDeclineRelease`、`StorageUnapprovedDecline`、`StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageRecoveryPermit`、`StorageRecoveryReceipt`、`StorageRecoveryGuardRequest`、`StorageCommitReceipt`、`StorageCommitReadOptions`、`StorageJobKey`、`StorageRecovery`、`StorageObligation`）— 跨共用裝置、個別掛載點上限與 VM/backing/scratch 根目錄保留峰值成長空間（並計入 `minio-data` 的 `2x` 成長），依據最新觀測結果提交每個批次（`OmnitronInfra.observeStorage`、`storageStatus`、`guardStorageDecline`、`guardStorageRecovery`、`readStorageRecovery`、`reserveStorage`、`submitStorage`、`settleStorage`、`acknowledgeStorageCommit`），並在控制器重新啟動期間保留未結算的票證。在 `StorageBatch` 上傳入 `observedSettlement: true`，即可要求在執行 `submitStorage`/`settleStorage` 時驗證嚴格的深層票證相等性（`isDeepStrictEqual`）、在分派前完整重新檢查**每一個**作用中的保留鎖（若在執行最新觀測期間有任何保留鎖發生變更即失敗），並在釋放容量前取得與目前擁有者及拓撲相符的寫入後最新觀測（`settleStorage({ ticket, outcome, snapshot })`）（若舊版控制器在回傳的租約中省略了 `observedSettlement: true`，`runStorageBatch` 會取消未提交的保留並回傳 `{ state: 'reconcile', batch }`，而不會退回執行無保護的寫入）。呼叫 `readStorageHeadroom(authority, policy, observation)`（可選擇傳入第 4 個 `peak: StoragePeak` 引數），即可使用與准入檢查完全相同的集區預算模型，在不重新整理盤點或保留空間的情況下計算被動的擁有者已驗證基準餘裕（`StorageHeadroom`）或合併的規劃峰值餘裕（`StoragePeakHeadroom`，包含 `requiredBytes`、`deficitBytes` 與 `fitsPeak`）（`storageStatus({ ...scope, headroom: snapshotId })` 會將 `StorageStatus.headroom` 繫結至擁有者保留的快照與即時保留鎖基準）。使用 `storageTopology(snapshot)` 與 `storageSuccessor(previous, successor)` 來檢查拓撲索引鍵，並跨執行個體切換驗證較新的執行紀元。具版本控制的批次會在 `reserveStorage` 時傳送 64 字元十六進位（64-hex）的 `jobVersion` 與 `withdrawalDigest`（當設定 `withdrawalDigest` 時要求 `snapshot.readyDecline === true`），並在執行 `reserveStorage` 與 `submitStorage` 兩者之後、於認領/執行或結算之前，透過 `storageStatus` 驗證 `outstandingVersionDigest`、`withdrawalDigest` 與 `outstandingTopology`；當設定了 `withdrawalDigest` 時，若發生容量拒絕（`paused_capacity`，包含 `insufficient` / `expired`）、回傳的租約缺少 `observedSettlement: true`，或分派前票證過期，系統會保留該保留項目並回傳 `{ state: 'reconcile', batch }`，直到 `declineReady` 驗證撤回並推進修訂版本為止。在進行執行時期重新啟動準備、復原保留或後端交接之前，`OmnitronDaemon` 會呼叫 `StorageAdmission.assertDrained()`，且只要仍有任何儲存保留鎖、作用中的拒絕或復原防護，或未確認的 `retainCommit` 結算（`commits.pending`）尚未結清，就會拒絕交接。在遺失回覆後，請先透過 `OmnitronInfra.storageStatus` 進行對帳，再重新結算或提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`、`RuntimeCopyRefused`）— 計算每個檔案系統的保留空間（總容量的 1/64，限制在 1–8 GiB 之間）與 MinIO 寫入餘裕（針對未知大小的組件為 1% 下限加上 1 GiB，針對已知大小的組件則為 `2x`），並公開 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`），該錯誤會在保留空間檢查於建立複本前拒絕時由 `omnitron --json backend install` 發出。Console 中的 **Containers → Check space** 與 `omnitron doctor --volumes-only` 都會讀取這些相同的邊際值。
- **`@omnitron-dev/omnitron/storage-bootstrap`**（`startStorageBootstrap`、`StorageBootstrapOptions<Approval>`、`StorageExecutor<Approval>`）— 在受信任的擁有者程序內部產生一個**全新**專用的單一執行個體已安裝 `BootstrapProcess`，並將單一認領的 `StorageExecutor` 附加到已安裝的 Titan 執行個體，而不會加入現有的工作程序，也不會從工作程序匯出或設定中探索執行器。該函式會驗證一個嚴格的 9 鍵選項物件（作為原始作用中進入點的 `bootstrapPath`、`processName`、當發行別名與 `defineSystem().name` 不同時使用的選用 `definitionName`、精確的 `root` 建構函式、具備 `entry.mode === 'bootstrap'` 且經過即時驗證的 `InstalledRuntimeContext`、單一認領的 `executor`、非空值（non-nullish）的 `approval`、選用的 `recoveryId`，以及在每個啟動邊界呼叫的 `current()` 存活性/租約檢查）。它會拒絕待命模式、`requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、多執行個體集區，或缺少 `afterCreate` 勾點的情況。它會在 `afterCreate(app, ModuleClass)` 之前執行 `executor.prepareAttachment(app, root, approval, recoveryId)`，一律在 `finally` 中呼叫 `cancel()`，並在回傳 `{ staged: true }` 時等待 `attached`，僅在確認 `attached === true` 時保持執行器開啟，並保證在遭拒絕、失敗或執行 `shutdown()` 時進行冪等的單次關閉拆解。

### 受信任的儲存作業與有界本機日誌 {#trusted-storage-jobs}

對於必須在工作者當機後存活且不重複執行或過早釋放保留容量的受信任排程器，請將 `openStorageJournal` 與 `bindStorageJob` 搭配使用（請參閱
[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)）：

- **原則釘選（`StorageJobPolicy`）與涵蓋範圍預檢（`doctor --storage-job`）**：
  釘選 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 個唯一的
  `(service, role)` 目的地（`role` 為 `'postgres-data' | 'postgres-wal' |
  'minio-data'`、64 位十六進位 `containerId`、`startedAt`、絕對路徑 `mount`、正值
  `maxBytes`），以及選用的 `maxScratchBytes`。任何 `'postgres-data'` 釘選都需要
  在相同 `service` 上具有相符的 `'postgres-wal'` 釘選（反之亦然）。執行
  `omnitron --json doctor --storage-job <policy.json>`（`<= 128 KiB`，由呼叫端擁有，
  無連結或群組/全域寫入權限；與 `--compare-volumes` 互斥），即可針對單次
  `OmnitronInfra.observeStorage()` 呼叫驗證原則涵蓋範圍，而不需保留空間或傳送寫入
  （`data.jobCoverage` 包含以 1 為基底的目的地序號、`'scratch'`、
  `writeVerified: false`，以及在涵蓋不完整時回報 `infra.storage-job` 問題）。
- **執行時期與檔案系統不變量（`openStorageJournal`）**：延遲載入
  `node:sqlite`，並要求 **POSIX + 具備 `enableDefensive` 與 `StatementSync.prototype.iterate` 的 `node:sqlite`**
  （已測試基準：**Node.js 24.13.0**）。日誌路徑必須是位於 `process.getuid()` 所擁有之
  `0700` 目錄內、無符號連結的標準路徑，且為 `0600` 單一連結檔案（建議使用
  `umask 077`），並搭配儲存於 SQLite 外部的穩定 32 位元組 `integrityKey`（於
  `close()` 時歸零）。僅在佈建期間傳入一次 `create: true`，一般啟動時請省略。
  所有中繼資料與每個插槽（slot）的記錄皆採用固定寬度填補並以 HMAC-SHA256 密封，
  因此終止狀態更新絕不會在滿載時讓資料庫膨脹，且磁碟上不會出現任何明文業務 ID、
  擁有者、掛載路徑或雜湊值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 預設為
  `1024` 個生命週期 ID（包含已結算與已復原的項目）。
  `store.capacity()` 會回報 `{ limit, used, remaining, maxDatabaseBytes,
  settlementReserveBytes, quotaBytes }`——在 `maxEntries = 1024` 時，
  `maxDatabaseBytes` 為 `8.25 MiB`（`(maxEntries + 32) * 8192`）、
  `settlementReserveBytes` 為 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），而
  `quotaBytes` 為 `25.75 MiB`。耗盡 ID 預算或檔案系統配額時，會擲出
  `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`、
  `reason: 'limit' | 'storage'`）。
- **執行、撤回與柵欄式復原（fenced recovery）**：僅針對先前未曾見過且已獲授權的操作呼叫
  `store.approve(approval)`，保存傳回的 `StorageJobKey`，然後執行 `jobs.run(key.id)`。
  `run(id)` 使用 `observedSettlement: true`，在執行前驗證目前的擁有者、已保存的作業版本、
  撤回證明與儲存拓撲，並在發生任何不確定結果時傳回
  `{ state: 'reconcile', batch }`。重新啟動後，請在不帶入 `create: true` 的情況下
  重新開啟日誌，驗證 `store.matchesApproval(reconstructed, savedKey)`，並呼叫
  `jobs.reconcile(savedKey.id)`——`reconcile` 絕不會保留、提交或執行新工作，
  也絕不會呼叫 `approve()`。
  - **`StorageApproval.evidence` 與唯讀義務/宣告查詢**：附加選用的
    `evidence: { proofSha256, review }`（兩者皆為小寫 64 位十六進位 SHA-256），
    以將核准繫結至結構描述 `'storage-job/2'`（額外保留 `+192` 位元組插槽空間，
    於 `matchesApproval` 中必須完全相符；舊版核准仍為 `'storage-job/1'`）。使用
    `store.readObligation(id, authority)`（`authority`：`storageStatus` +
    `observeStorage`）來檢查尚未解決且具佐證的 `StorageObligation`（包含已過期但仍未清償的保留），
    而不需簽發、宣告、提交或結算；並使用 `store.readClaim(key,
    approval)` 取得本機 `{ deadlineMs, dispatched }` 快照，即使擁有者已關閉票證亦然
    （過期絕不會清除宣告，且這兩個值均不證明應用程式已提交）。
  - **核准前拒絕防護（`OmnitronInfra.guardStorageDecline` 與 `TrustedJournal.declineUnapproved`）：**
    在 `approve()` 提交前拒絕候選項目時，透過 `guardStorageDecline` 取得持久性命名空間排除
    （`StorageDeclineGuard`，繫結至 `attemptId`、`guardId`、`owner`、`revision`、
    `versionDigest`、`topology` 與 SHA-256 `guardBinding`），阻擋 `reserve`、`submit`、
    `declineReady` 及擁有者交接，直到以 `result: 'declined-unapproved' | 'approval-won'`
    和 `receiptDigest` 釋放（或在 `recovery: { successor, fenceDigest }` 下收回）。在本機日誌中，
    `store.unapprovedKey(input)`、`store.declineUnapproved(input)`（在同一日誌插槽中寫入終止狀態
    `'storage-job/declined-unapproved/1'` 以與 `approve()` 進行不可分割的競爭）以及
    `store.readUnapprovedDecline(input)` 會跨遺失的回覆記錄並確認核准前拒絕。
  - **`store.declineReady(options: StorageDeclineOptions)`**：不可分割地將未宣告的
    `'ready'` 項目轉換為 `'withdrawn'`（`StorageJobEntry['state']`），檢查
    `storageStatus({ ...scope, declineId })`（`declineCheck: { id, released, sampledAfterMs }`），
    要求撤回觀測的 `measuredAt` 嚴格大於 `sampledAfterMs`（擁有者時鐘），透過
    `release?: Readonly<StorageDeclineRelease>` 繫結任何先前的 `approval-won` 防護，提交
    `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`，
    且僅在確認控制器已於 `revision + 1` 記錄 `declined` 且無應用程式收據時才傳回 `true`
    （`StorageJobJournal.withdrawalDigest?` 提供證明摘要）。若遺失確認訊息，該義務將保持開啟狀態。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` 與專屬復原工作階段指派（`guardStorageRecovery` / `readStorageRecovery`）**：
    針對發生非預期擁有者遺失後，在嚴格較新的 `successor` 執行授與（較高 epoch 且相同的根原則摘要）下，
    對已證明提交、已過期、已提交且已版本化的作業進行緊急單次結算嘗試。要求
    `readFence(key)` 傳回 `StorageRecovery`（`outcome: 'committed'`、`successor`、
    64 位十六進位 `fenceDigest`，以及在已指派復原工作階段時附加 `permitDigest`）、
    在 `successor` 下於票證過期後取得兩次新鮮觀測、儲存拓撲維持不變，並在帳本中記錄持久性的
    `minimumEpoch` 下限。於復原期間建立接收端工作階段時，請在呼叫
    `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })` 之前先保存全新的 UUIDv4 與
    完整的 `StorageRecoveryPermit`（包含小寫 SHA-256 `effectDigest` 與全精度 `sessionDigest`），
    透過 `readStorageRecovery(permit)` 確認 `state: 'assigned'` 與 `storageRecoveryDigest(permit)`，
    將 `permitDigest` 繫結至 `readFence(key)` 並將 `permit` 傳遞至 `store.recoverCommitted`
    （要求觀測時間嚴格晚於 `recoveryAcquiredMs`），確認 `state: 'settled'` 後於接收端保存，
    接著使用結算後的新鮮觀測以 `{ action: 'release', permit, recovery, snapshot }` 進行釋放，
    直到 `readStorageRecovery(permit)` 回報 `state: 'released'`。在復原防護作用期間，
    准入、拒絕防護、`declineReady`（`declineCheck` 會被保留不發）與擁有者交接皆維持阻擋狀態，
    且並行復原讀取器維持被動狀態。
  - **保留的提交收據（`retainCommit: true`、`store.readCommitted`、`acknowledgeStorageCommit`）**：
    在**新**日誌上，同時於 `StorageJobPolicy` 與 `openStorageJournal` 設定 `retainCommit: true`
    即可啟用（這會變更原則密封與作業版本；要求 `snapshot.commitReceipts === true` 且
    `StorageApproval.evidence` 具備 `proofSha256` + `review`）。控制器會在進行中的保留持有與
    未確認的結算之間保留 **256** 個共用提交插槽中的 1 個（滿載時回報 `paused_capacity`，
    `reason: 'busy'`、`resource: 'commit limit'`，且不進行驅逐；復原或取消會釋放插槽，
    而一般提交則會不可分割地將其替換為結算摘要，並在獲得確認前阻擋 `assertDrained()`）。
    即使在後續批次啟動或擁有者當機後（搭配明確的 `successor` 授與），
    `store.readCommitted({ key, approval, authority, successor? })` 仍會執行兩次被動的精確金鑰
    `storageStatus` 檢查（不改變最新的容量樣本）以及兩次獨立的 `readReceipt` 檢查，
    並傳回 `{ key, outcome: 'committed', settledRevision, successor?, proofSha256, review }`。
    請先提交本機應用程式交易，再依序呼叫 `authority.acknowledgeStorageCommit(receipt)`
    （若回覆遺失，僅針對每個範圍重複傳送最後一筆精確的 ACK）。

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

將堆疊從舊版主機擁有的基礎架構（`postgres`、`minio`、`nominatim`）遷移出來時，
`OmnitronRetainedBindings`（`omnitron retained-bindings`）會作為明確的託管人通訊協定
透過本機 Unix Socket 執行，並使用雙邊 Ed25519 + X25519 ECDH-ES/A256GCM 密封：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 印出用於雙邊密封的託管人公開金鑰身分 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 依據確切的宣告摘要核准已檢閱的舊版繫結票證 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 將已核准的繫結膠囊密封或套用至新的輸出檔案 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤銷先前已核准的繫結票證 |

## CLI 介面 {#cli-surface}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建所有基礎架構 |
| `omnitron infra down` | 依據觀測到的 Docker ID 停止並移除所擁有的獨立容器。其磁碟區會被保留。舊版 `--volumes` 旗標會傳回錯誤。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本機主機清冊，或所選堆疊的已觀測容器與設定 |
| `omnitron infra logs [service] [-f] [-n N]` | 即時追蹤容器日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機堆疊的 PostgreSQL Shell 或執行單次 SQL。此指令會傳回用戶端結束狀態。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機堆疊的 Redis Shell 或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 檢閱、執行或檢查已註冊堆疊的遷移（包含使用 `--release --ledger` 準備的本機發行版本遷移），或依相依順序執行獨立的工作區遷移指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重新建立所擁有的獨立容器並重複使用其現有磁碟區。 |

當同一台主機上有多個堆疊擁有相同的服務時，請明確選取擁有該服務的堆疊。CLI 會比對專案與堆疊標籤，並依 ID 開啟所檢查的容器。缺少限定範圍的應用程式資料庫會導致指令以錯誤結束。對於遠端堆疊，請在其節點上開啟終端機並於該處執行指令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整參考：[CLI / 基礎架構](./cli.md#infrastructure)。

## 失敗模式 {#failure-modes}

| 症狀 | 原因 | 修正方式 |
| ---- | ---- | -------- |
| 應用程式卡在 "waiting for infrastructure" | 關鍵服務不健康或逾時 | 執行 `omnitron infra status` 檢查；調高 `startupTimeout` |
| `omnitron infra up` 回報連接埠衝突 | 兩個堆疊競爭同一個連接埠 | 在堆疊設定中使用 `portOffsets` |
| 協調器（Reconciler）持續重新建立容器 | 映像檔已變更但快取過時 | 執行 `docker pull` 或 `omnitron infra reset` |
| 應用程式中出現殘留（Phantom）環境變數 | 舊的服務宣告未清除 | Phantom janitor 會自動處理；請於保留期間結束後重新執行 |
| 健康檢查通過但應用程式無法連線 | 網路防火牆或 Docker 網路不符 | 確認容器位於正確的網路上；檢查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在應用程式程式碼中寫死 `DATABASE_URL`。** 整個子系統的目的就是自動注入該變數，請直接讀取 `process.env.DATABASE_URL`。
- **在重要服務上省略 `critical: true`。** 若缺少此設定，應用程式會在資料庫就緒前啟動並嚴重崩潰。預設值即為 `true`，請保持預設。
- **在 dev 與 staging 之間共用同一個 `redis` 執行個體卻未設定資料庫偏移量。** 這會導致鍵空間（keyspace）衝突，請使用 `portOffsets` 與 `redisDbOffset`。
- **使用容器重設來清空資料庫。** 重設會保留具名磁碟區（named volume）。請使用資料庫本身經審查的維護程序來變更其內容。
- **在環境變數範本中以常值嵌入機密資訊。** 請使用 `${secret:X}` 範本；背景程式（daemon）會在注入時進行解密。
- **繞過解析器（resolver）手動撰寫 Docker Compose。** 與 `omnitron.config.ts` 產生的組態漂移會導致協調器反覆震盪（thrashing）。

## 佈建前的就緒檢查 {#readiness-before-provisioning}

在啟動環境之前，請先使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。這是一項觀測作業，而非對應用程式勾點（hook）的模擬執行（dry-run）。它會使用與佈建階段相同的解析器來解析本地基礎架構計畫，但不會保留連接埠或註冊新的擁有者。

即使明確覆寫了連接埠或憑證，系統自動推斷的資料庫與儲存貯體（bucket）需求仍會保留。若對同一容器存在相互衝突的宣告，計畫將會被拒絕，而不會默默採用第一個應用程式的規格。無效的服務預設集（preset）會直接導致解析失敗，而非退回採用其他舊版計畫。涵蓋範圍請參閱 [Console 就緒報告](./console.md#stacks)，自動化相關說明請參閱 [CLI 結束代碼](./cli.md#stack-management)。

## 延伸閱讀 {#see-also}

- [組態設定](./configuration.md) — `infrastructure: { ... }` 所在位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服務參考](./services-reference.md) — `OmnitronInfra` 方法
- [架構](./architecture.md#infrastructure-subsystem) — 本子系統在整體架構中的定位
