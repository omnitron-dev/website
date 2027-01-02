---
sidebar_position: 8
id: "zh-tw/omnitron/infrastructure"
slug: "/zh-tw/docs/omnitron/infrastructure"
title: "基礎設施"
description: "Postgres / Redis / S3 / 自訂容器的宣告式佈建。"
locale: "zh-tw"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# 基礎設施 {#infrastructure}

Omnitron 將基礎設施視為**應用程式的宣告式相依項目**。應用程式宣告其所需資源（Postgres 資料庫、Redis 執行個體、自訂區塊鏈背景服務，任何項目皆可）。所屬的堆疊會佈建缺少的服務、解析連線參數，並在應用程式啟動時注入這些參數。節點配置或由外部管理的堆疊則會使用明確的連線設定，而不會另外佈建一份相同的服務。

請使用[拓撲工作區](./topology.md)來檢視配置位置與繫結關係。跨節點修復、資源感知配置與資料復原遵循[控制平面設計](./resilient-control-plane.md)；僅佈建容器本身並無法實現這些保證。

已依據 `apps/omnitron/src/infrastructure/` 驗證：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 協調器服務
- `service-resolver.ts` — 為每個堆疊挑選合適的提供者
- `container-runtime.ts` — Docker 提供者
- `stack-infra-manager.ts` — 個別堆疊的生命週期管理
- `server-registry.ts` — 裸機連線登錄檔
- `config-normalizer.ts` — 結構描述驗證
- `host-ingress.service.ts` — 共用主機連入生命週期
- `host-ingress-config.ts` — 主機閘道設定
- `infrastructure-gate.ts` — 就緒閘門（阻擋應用程式啟動直到相依服務健康）
- `phantom-endpoint-janitor.ts` — 清理無效的解析結果
- `presets/` — 內建預設集（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供者執行時期合約
- `types.ts` — 公開型別
:::

## 兩層宣告 {#two-layers-of-declaration}

| 層級 | 宣告內容 | 位置 |
| ----- | ---------------- | ----- |
| **生態系** | 整個專案存在哪些服務 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **應用程式** | 此特定應用程式需要什麼 | `config/default.json` → `omnitron: { ... }` |

生態系層級說明「我們在連接埠 5432 上執行 Postgres 並包含這些資料庫」；應用程式層級則說明「我需要透過這些環境變數存取 `main` 資料庫」。解析器會將兩者串接在一起。

## 基礎設施擁有權 {#infrastructure-ownership}

相依性探索回答了應用程式需要什麼，但它不會賦予每個節點佈建該相依項目或執行其遷移的權限。堆疊的 `infrastructureOwnership` 用於宣告該項責任：

| 模式 | 責任歸屬 |
| --- | --- |
| `stack`（預設） | 堆疊會合併探索到的需求與基礎設施宣告，負責佈建服務並擁有其遷移權 |
| `controller` | 產生的本機節點配置會使用控制器提供的連線設定來啟動應用程式；其 `managedOrigin` 會識別來源專案/堆疊 |
| `external` | 堆疊會針對明確設定的現有服務啟動應用程式；由外部維運人員負責佈建與遷移 |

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

控制器仍負責來源堆疊的基礎設施。重新啟動其節點配置時，不得將應用程式需求重新解讀為新的 `sample/deployed` 容器、替換為預設的資料庫/Redis 端點，或重新執行遷移。產生的配置會保留已解析的應用程式設定及其明確的來源繫結。這適用於 Omnitron 的佈建與遷移階段；應用程式自身擁有的啟動掛鉤仍遵循應用程式本身的設定，且必須遵守相同的擁有權原則。

非擁有權模式僅適用於本機應用程式配置，不適用於控制器的遠端/叢集堆疊。這些模式會拒絕堆疊層級的基礎設施宣告與 `serviceOverrides`，並忽略屬於其他堆疊的生態系預設值；請明確提供應用程式連線設定。當僅有部分相依項目位於外部時，擁有權堆疊仍可使用個別服務的外部覆寫設定。擁有權診斷資訊能區分這些情況與 Docker 背景服務無法使用的狀況。在透過適當檢查驗證端點可連線性、憑證與結構描述之前，外部服務的就緒狀態仍為 **unknown**；跳過佈建並不足以證明資料庫已就緒。

當堆疊轉為非擁有權模式時，擁有權重新整理可能會釋放過時的行程內監視器。它不會停止或移除容器、變更磁碟區或執行遷移。具有 `managedOrigin` 但沒有明確擁有權模式的舊版配置在遷移前會採取失敗關閉策略。較舊且未繫結的產生設定無法從名稱識別；它需要經過稽核的來源繫結與相容的執行時期。新的產生器不會回溯修復執行中的節點。

使用 `--keep-infrastructure` 進行維護停止時，也會保留持久性的保存原則。經過審查的保存啟動會重新檢查現有的原生資源，而不會重新佈建或重新執行設定與遷移。一般啟動與自動啟動無法繞過該原則。恢復保留的發行版本時，請遵循[保存啟動審查](./cli.md#restart-with-preserved-infrastructure)；僅在確實打算進行變更時，才選擇另外審查的協調流程。

## 就緒狀態包含必要的服務設定 {#readiness-includes-required-service-setup}

執行中的容器、成功的原生健康探測，以及已完成的服務設定，這三者是各自獨立的事實。Omnitron 會保留這三項狀態。帶有 `postProvision` 的預設集必須成功完成後，基礎設施才會進入就緒狀態。PostgreSQL 資料庫建立與必要擴充套件，以及停用匿名存取的 MinIO 儲存貯體建立，皆屬於必要設定。部分成功不允許堆疊回報為就緒；診斷資訊會指出失敗的宣告項目。

請使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 來查看設定狀態與原因。Console 會在 Containers 與堆疊基礎設施中顯示相同的證據。Docker 健康狀態欄仍為原生探測結果；在設定失敗的情況下，該欄位仍可能顯示為 `healthy`。`pending` 表示設定尚未完成，`ready` 確認已針對觀測到的容器世代完成設定，而 `failed` 則會包含其失敗原因。缺少設定觀測紀錄代表**尚未驗證**；較舊的背景服務或僅限原生的清單無法證明設定已成功。當本機背景服務無法使用時，未指定範圍的 `infra status` 會標記僅限原生的資料。

若未指定 `--stack`，清查範圍為此機器。若指定 `--stack example/dev`，控制器會解析公開的專案與堆疊，接著依已註冊的擁有權標籤選取本機容器。對於遠端或叢集堆疊，結果會來自其所屬節點。回報零個服務的節點會與未回報清查結果的節點分開識別。不完整的個別節點涵蓋率會回傳非零結束代碼，並保留來自有回應節點的資料列。若控制器無法解析所請求的堆疊，指令會回報失敗。

當原生健康狀態允許時，失敗的設定會以受限的退避時間重試。這不會重新啟動原本健康的容器。新的容器身分、重新啟動時間或變更過的設定宣告都會使先前的確認失效。後端交接會保留觀測紀錄；原生輪詢無法抹除失敗的設定狀態。降版至較舊的後端後，舊後端不會強制執行這些新的設定診斷。

自訂預設集掛鉤必須具備冪等性，且在任何必要步驟失敗時擲出例外。PostgreSQL 擴充套件必須存在於所選的映像檔中。MinIO 設定重試時，即使面對由較舊設定建立的儲存貯體，也會將其還原為 `anonymous=none`。設定錯誤會使用 Titan 診斷資訊，並在截斷文字長度前遮罩已知的服務憑證。基礎設施就緒結果並不證明應用程式結構描述遷移、外部服務或端對端應用程式健康狀態；這些項目各有獨立的檢查機制。

原生迴歸檢查 `node test/runtime/preset-readiness.mjs dist`（於建置後在 `apps/omnitron` 目錄執行）需要已快取的 PostgreSQL 與 MinIO 預設集映像檔。它只會建立沒有網路或公開連接埠、具備受限 CPU/記憶體與記憶體支援資料的私人容器，並在完成後移除這些確切的容器。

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
| `minio` | 儲存空間 | `9000`（API）、`9001`（主控台） | 儲存貯體、配額、公開/私人存取 |
| `openresty` | 閘道 | `8080` | 掛載 `configDir`，支援熱重載 Lua |
| `tor` | 背景服務 | 可設定 | 支援隱藏服務 |

預設集具有版本控制：升級 omnitron 版本可能會變更預設集的預設值，但每個專案會固定各自的生態系設定。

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

為了維持向下相容性仍可運作，但統一的 `services: { ... }` 對應表將是未來的標準形式。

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

解析器會將此設定與生態系層級的宣告合併，並產生個別應用程式的環境變數注入內容。

### 布林簡寫 {#shorthand-booleans}

| 宣告 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共用的 Postgres 中為此應用程式自動建立一個資料庫；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（預設集架構支援其他替代方案；目前僅內建 `postgres`） |
| `"redis": true` | 在共用的 Redis 容器中自動指派一個 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 在共用的 MinIO 上建立預設儲存貯體（除非透過 `image` / `docker.image` 指定版本，否則由隨附的 MinIO Dockerfile 建置） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 具名儲存貯體與配額 |

`database.dedicated` 與 `redis.dedicated` 存在於 TypeScript 介面中以供未來相容，但解析器**不會讀取**這些欄位——堆疊中的每個應用程式皆共用同一個 PostgreSQL 容器（各自獨立的資料庫）與同一個 Redis 容器（各自獨立的 DB 索引）。當應用程式需要隔離的伺服器時，請使用獨立的堆疊或明確的 `serviceOverrides.external` 主機設定。

### 自訂基礎設施 {#custom-infrastructure}

對於需要預設集以外基礎設施的應用程式，請在 `infrastructure: { <name>: {...} }` 下宣告完整的 `IServiceRequirement`。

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

`env` 的值支援三種範本預留位置：

| 範本 | 解析結果 |
| -------- | ----------- |
| `${host}` | 佈建器解析出的主機名稱 / IP |
| `${port:<name>}` | 具名連接埠的已解析連接埠號 |
| `${secret:<name>}` | 在執行時期解密的密鑰值 |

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

應用程式在啟動時會收到字面上的 `SEARCH_URL=http://localhost:9200` 與 `SEARCH_API_KEY=<decrypted value>`。

### 網路模式 {#network-modes}

`networkMode` 讓單一宣告能依不同環境進行差異化佈建：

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

可在堆疊層級或透過環境變數設定 `networkMode`；解析器會挑選符合的變體。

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

**基礎設施閘門**（`infrastructure-gate.ts`）會阻擋應用程式啟動，直到每一個 `critical: true` 的服務皆處於健康狀態。非關鍵服務則採盡力而為模式。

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
- `disabled: true` — 為此堆疊完全跳過此服務。

覆寫設定也可以透過 `<appName>/<serviceName>` 鍵值來限定特定應用程式範圍：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供者 {#docker-provider}

Docker 是 `dev` / `test` 堆疊的預設選擇。該提供者會執行以下步驟：

1. 拉取映像檔（若本機尚無該映像檔）。
2. 若容器網路不存在，則建立容器網路。
3. 使用宣告的連接埠 / 磁碟區 / 環境變數啟動容器。
4. 輪詢 Docker 的健康檢查，直到狀態變為健康（或達到 `startupTimeout`）。
5. 向解析器回報 `ContainerState`。

容器生命週期會進行協調（reconciled）——提供者會定期驗證所宣告的服務是否與執行中的容器相符。發生偏移（drifted）的容器會被重新啟動；孤立（orphaned）的容器則會被移除。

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

請注意，`volumes` 是一個**對應表（map）**（`name → path | spec`），而非陣列，而容器環境變數為 `environment`（而非 `env`）。此處沒有 `privileged` / `capabilities` 欄位。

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

記憶體大小使用 Docker 的二進位單位。正數的 RAM 限制或保留量（reservation）至少須為 6 MiB；保留量不可超過非零的硬性限制。保留量為軟性目標，而非硬性上限。將記憶體或 CPU 設為零會移除該項限制；這並不會設定交換空間（swap）。CPU 值必須為有限、非負數，且能以奈秒 CPU（nano CPUs）精確表示。將共用記憶體大小設為零會選用 Docker 的預設值。頂層的 `docker.shmSize` 若存在，將會覆寫 `docker.resources.shmSize`。

驗證會在建立網路、磁碟區或容器之前執行。建立完成後，Omnitron 會檢查實際的 Docker `HostConfig`，包括 CPU 配額（CPU-quota）覆寫；僅有期望規格標籤（desired-spec label）並不足以證明限制已強制生效。相同的觀察結果也會參與基礎設施協調（reconciliation）與交接納管（handoff adoption）。

**現有部署：**較早的版本可能會保留資源宣告而未將其傳遞給 Docker。現在協調機制會將這些容器回報為需要重新建立，包括有狀態服務。請在維護時段前檢查計畫、具名磁碟區（named volumes）、映像檔鎖定（image pins）與實際限制。後端交接必須拒絕不相符的基礎設施，而非靜默接受；當需要重新建立時，預期會產生替換後的容器 ID。現有的具名磁碟區會被重複使用，但容器替換會中斷服務。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

具名磁碟區會依需求建立，並在容器重新啟動後持續保留。繫結掛載（Bind mounts）則會原封不動地從主機路徑讀取。

## 裸機提供者 {#bare-metal-provider}

對於 `prod` 堆疊（或任何不希望使用 Docker 的環境），請宣告裸機佈建提示（bare-metal provisioning hints）。這些提示會告訴 Omnitron 如何在目標主機上安裝 / 定位 / 驗證服務：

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

若為您未管理的外部主機，建議使用搭配 `external: { host, ports }` 的堆疊 `serviceOverride`（見下文）——這會停用佈建並僅接線連線。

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

此處沒有服務探索層（沒有 `consul` / `k8s` 提供者）——裸機設定僅描述安裝與磁碟上的配置。即時的外部端點會透過 `serviceOverrides.external` 進行接線。

### 追蹤主機套件 {#tracking-host-packages}

在取用主機相依性的裸機變體（variant）下宣告該相依性。例如，使用系統 Tor 代理的服務可以追蹤主機發行版的穩定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

選用的 HTTPS 套件庫會選取其 `<VERSION_CODENAME>/main` 二進位檔通道。請在節點上使用限定範圍的 `Signed-By` 金鑰進行設定。若未指定套件庫，則由主機的 APT 原則選取候選版本。諸如 `Requires=tor@default.service` 的 systemd 相依性僅用於排序服務，並不帶有任何套件版本限制。

`omnitron infra inspect <project>/<stack>` 會讀取本機索引並回報已安裝版本與候選版本、套件保留（package holds）與來源不相符的情況。管理員可在 Console 的 **Stacks → Diagnose → Inspect hosts** 下讀取相同的證據。堆疊佈建在解析版本前，會於未受特權保護的私人 `0700` APT 狀態目錄中重新整理套件清單。預覽會列出所有新增的遞移相依性（transitive dependencies）。佈建會再次檢查選取結果，並拒絕移除、降級、變更其他已安裝套件或改變相依性集合的操作。套件維護者指令碼可能會重新啟動服務，因此請在維護時段內檢視即時升級。套件檢查會在檢視與佈建時執行。當您需要在部署之間進行更新時，請在主機上設定排程修補維護。

對於以經過驗證的封存檔而非發行版套件形式發行的裸機服務，請宣告 `binaryRelease`（包含 `name`、`version`、`executables`，以及針對各架構的 `archives[arch]`，其中含 `url`、`sha256` 與選用的 `directory`）。佈建會使用主機的 Python 3.9+ 驗證器驗證封存檔摘要，並將執行檔解壓縮至 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker 的 `tor` 預設設定具有獨立的套件生命週期。其 Alpine 3.24 進入點（entrypoint）會在啟動時從穩定分支解析 Tor，即使容器內已安裝套件亦然。執行中的處理程序會保留其目前的二進位檔，直到重新啟動為止。請分別檢視系統代理與洋蔥閘道（onion gateway）。

## 容器狀態 {#container-state}

`OmnitronInfra` RPC 服務會公開以下內容：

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

僅當容器處於 `running` 狀態時，健康狀態才是目前的 Docker 探測結果。已停止、已暫停或正在重新啟動的容器會回報其生命週期狀態與 `health: none`；不會重複使用 Docker 在前一次執行所儲存的探測結果作為目前的判定。僅當容器處於 `running` 狀態、`exitCode` 為安全整數，且奈秒級精確度比較確認 `completedAt >= startedAt` 時，才會在 `IStackInfraStatus['services'][name]` 上填入 `startedAt` 與 `healthCheck`（`{ completedAt, exitCode }`）——即使在同一毫秒內，來自較早容器實例（incarnation）的探測結果也會被捨棄。`healthCheck` 是最近一次已完成之原生探測的診斷中繼資料（與彙總的 `health` 不同，且在沒有更新的探測完成時，它可能會在多次輪詢間重複出現）。保留准許（Preservation admission）與 `doctor` (`infra.health-probe`) 會強制要求全新的原生探測：若目前 `(containerId, startedAt)` 的最新已完成探測缺失、過期（預設超過 60 秒或超過 `interval + timeout`）或失敗（`exitCode !== 0` 或 `failingStreak > 0`），則僅有 Docker 的彙總 `healthy` 字串已不再足夠；當過期或失敗的探測出現在原本健康且未變更的容器世代上時，保留預檢（preservation preflight）會回報 `probe-pending`（允許啟動後驗收在其觀察期限內等待），而當無法建立探測證據時，則會以 `probe-unverified` 阻擋。結束失敗、OOM 終止（OOM kills）及其原因仍會保留在 `error` 中。相同的讀取結果會同步提供給 CLI、Console（**Not ready**）與拓撲（topology）。

在本機 Docker 守護程序重新啟動後，若相鄰容器在兩分鐘內重新啟動，則以結束代碼 `255` 結束並保留的 `always`/`unless-stopped` 容器會自動復原；而重新載入的 checkout gateway 會根據替換後的 worker 驗證其掛載的目錄樹與 Lua 位元組（請使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 來橋接較舊的後端）。

## 協調迴圈 {#reconcile-loop}

幕後程式內部會執行定期協調器：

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

重新讀取專案的組態後，啟動已停止或失敗的堆疊時會再次解析目前的基礎設施宣告。本機管理員與接收節點會透過相同的佈建路徑套用此計畫。現有的觀察者（observer）會被重複使用；其首次宣告並非永久快取。啟動已經在執行中的堆疊仍保持冪等性，且不會部署組態變更。

映像檔、環境變數、掛載、命令或原生健康檢查的變更，都會經過正常的規格協調流程。只有受影響的容器會被重新建立；未變更的服務則保留其原生識別碼。具名磁碟區會維持原位。即使容器規格未變更，變更資料庫或儲存桶設定仍會使先前的就緒結果失效，且必要設定必須再次成功。容器替換可能會中斷受影響的服務：請在套用變更後的宣告之前，規劃該中斷並驗證資料／結構描述的相容性。

在替換先前的定義之前，會先解析完整的候選定義。先前的健康掃描、原生協調與端點清理會先排空。針對同一個堆疊，並行佈建、停止、擁有權重新整理或後端交接無法靜默確認相互衝突的操作。失敗的重試會保留觀察者與已接受的預期狀態，以便進行診斷與重試。無效的解析會使先前的定義保持完整不動。

移除宣告會釋放其觀察者；這並**不會**刪除該容器或其資料。明確移除仍需要針對堆疊所擁有的資源走一般的審核停止路徑。僅限監控的擁有權重新整理也維持獨立：它無法變更保留容器的規格。

建置完成後，從 `apps/omnitron` 執行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可測試原生重新組態、冪等重試以及搭配保留磁碟區哨兵的審核停止／啟動流程。此測試裝置會使用來自快取 `alpine:3.24` 的兩個隔離容器，不發布任何連接埠，並在驗證後僅移除其自身的容器與暫存磁碟區。

### 你停止的容器又自動回來了 {#a-container-you-stopped-comes-back}

這是維運人員最常最先遇到的分支行為，而且很容易誤判成其他問題。**未在執行中的已宣告服務會在一個週期內再次啟動** — 在你停止它之後最多 30 秒，`docker stop` 看起來就像是沒有生效一樣。幕後程式會記錄 `Service not running — auto-restarting`。

在嘗試針對基礎設施重現中斷情境之前，值得先了解這一點：`docker stop sample-dev-redis` 只會持續到下一個協調週期，而不會讓服務保持停止狀態。該容器本身的 `RestartCount` 會維持在 `0` — 這不是 Docker 做的 — 而 `StartedAt` 會改變，這正是你將它與 Docker 重啟原則區分開來的方法。若要讓服務保持停止，請透過 `omnitron infra down` 停止它（這是明確宣告的意圖，而非協調器需要修正的偏移），或是執行一個不受幕後程式管理的拋棄式容器。

### 何時會停止嘗試 {#when-it-stops-trying}

失敗的重啟會進入指數退避：從 30 秒開始，每次加倍直到上限 15 分鐘。對執行中但**不健康**的容器進行復原時使用相同的延遲，並計算每一次重新建立的嘗試，包括已成功建立但新容器尚未變成健康的狀況。`starting`、未知的健康狀態以及成功的建立呼叫都不算完成復原。執行中的容器若被觀察到為 `healthy`（或未宣告原生探測），且沒有失敗的必要設定，就會清除該延遲。退避狀態仍可在幕後程式的診斷日誌中看見。

不健康復原必須同時滿足以下所有條件：

- 針對同一個完整容器 ID 與 `StartedAt`，有多次不同且已完成的失敗 Docker 探測；重複讀取同一次快取結果不計為另一次失敗。
- 自首次有效觀察到該不健康執行個體起算至少已過 60 秒，且在期限當下或之後有新的失敗。
- 最近一次探測距今不超過 60 秒，且時間戳記不位於未來或早於目前容器啟動時間。缺少或無效的原生存證會讓容器維持原狀，並記錄復原正在等待的原因。
- 在移除前立即檢查，重試延遲已到期且取得最新的原生檢查結果。已復原、已重啟或已被替換的容器會取消該決定。

Docker 本身的 `restarting` 狀態會交由其原生重啟原則處理。自動健康復原與一般佈建使用同一個依容器區分的變更鎖，且兩者都會在監控擁有權交接前排空。只有具備相符 Omnitron 配置標籤的精確原生 ID 才能被移除。探測命令的輸出會從 `healthCheck` 中排除；中繼資料僅包含完成時間與結束代碼，因此命令輸出不會透過此診斷欄位外洩。

後端交接會保留原生失敗存證與重試延遲。匯入較舊的快照會啟動新的確認視窗：歷史輪詢次數無法證明不同的失敗事件。回滾至較舊的後端會還原該版本的復原原則；不會保留較新版本的安全保證。

建置完成後，從 `apps/omnitron` 執行 `node test/runtime/native-health-recovery.mjs dist`，即可驗證 Docker 真實的探測時間戳記與經過的寬限期。它會在一個拋棄式容器中使用快取的 `alpine:3.24` 映像檔，配置 0.25 CPU、32 MiB 記憶體，無網路、無連接埠且無磁碟區。它會觀察實際的失敗與復原至少 60 秒，然後僅移除其自身的容器。

## 幽靈端點清理器 {#phantom-endpoint-janitor}

當應用程式當機或被移除時，會在狀態儲存區留下過時的環境變數注入項目。幽靈清理器會掃描並清理這些項目：

- 僅由已移除應用程式參照的端點 → 標記為幽靈（phantom）。
- 超過保留時間視窗的幽靈端點會從狀態儲存區中捨棄。
- 除非明確要求，否則底層的 Docker 容器不會被移除（維運人員可能希望保留資料）。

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

`:` 之前的字串是範本中使用的邏輯名稱；`{ secret: 'X' }` 則參照幕後程式加密密鑰儲存區中的索引鍵（`omnitron secret set X ...`）。密鑰會**在注入時**解析 — 永遠不會寫入磁碟。

## 每個服務的健康檢查 {#health-checks-per-service}

健康檢查是一個單一的判別式 `{ type, target }` 配對，而非一組巢狀的探測區塊：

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

提供四種探測類型 — `http`、`tcp`、`command` 與 `jsonrpc`（適用於 JSON-RPC 2.0 幕後程式與 RPC 節點）。基礎設施閘門會使用這些探測結果來決定何時為相依應用程式放行啟動閘門。

### 有界 JSON-RPC 探測與私人探測帳號 {#bounded-jsonrpc-probes}

除非你選擇啟用 `boundedProbe: true`（明確設定的 `docker.healthCheck` 永遠優先），否則 JSON-RPC 健康檢查會保留其既有的 `CMD-SHELL` 命令與 `containerSpecHash`。切換 `boundedProbe` 會變更不可變的 Docker 健康檢查，且無論朝哪個方向切換都需要經過審核的容器替換（`--infrastructure preserve` 會拒絕規格不相符的情況）：

- **預算逾時與安全的 `curl` 旗標：** 需要外層 Docker `timeout >= 2ms`（預設為 `'10s'`）。Omnitron 會將總傳輸時間預算設為 Docker 逾時的 80%，連線逾時設為該值的一半且上限為 `2s`（最小 `1ms`；例如 `10s` → `2s` 連線、`8s` `--max-time`），並執行 `curl -q -sf --globoff --noproxy '*'`（停用 `.curlrc`、Proxy 與 URL 萬用字元展開）。在未設定 `requireResult` 時，它會以 `exec curl ... --output /dev/null` 取代外層 Shell。
- **嚴格 JSON-RPC 2.0 驗證（`requireResult: true`）：** 需要 `boundedProbe: true`，且容器內具備 `curl` 8.4+ 與 `jq`。它會將回應大小限制為 `--max-filesize 65536`（64 KiB），並驗證 curl 結束代碼為 `0`、HTTP 狀態為 `200`，以及回應為單一 JSON-RPC 2.0 物件（`jsonrpc == "2.0"`、`id == "health"`、無 `error` 欄位、`has("result")`、`.result != null` — `false` 與 `0` 皆為有效值 — 且數值為有限值）。缺少 `jq` 會使探測失敗；回應主體與剖析錯誤會被捨棄，以免探測輸出外洩。
- **嚴格串流設定檔（`resultProfile: 'strict-v1'`）：** 可選的強化模式，需要 `boundedProbe: true`、`requireResult: true`、外層 Docker `timeout >= 1s`、POSIX `/bin/sh`、`curl` 8.4+、`jq` 1.7+（`--stream`）、GNU coreutils `timeout`（不使用 `--foreground` 的程序群組訊號傳遞），以及會回收已結束子程序的容器 init。`curl` 會獲得 Docker 逾時的 70%（`--max-filesize 65536`），獨立的 `LC_ALL=C timeout --signal=KILL` 監看器會在 80% 時終止整個程序群組（包括停滯的 `jq` 剖析器），且 `jq -ne --stream` 會在 `jq` 將物件摺疊之前，拒絕重複的頂層信封欄位（包括跳脫字元拼寫與不相連的物件值）、巢狀深度 `> 64`，以及非有限／NaN 數值。省略 `resultProfile` 則會逐位元組保留既有的產生命令。
- **由 Vault 佈建的探測憑證（`probeNetrcFile` / `probeNetrcAuth`）：**
  使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 佈建或輪替憑證，此命令會寫入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（在權限為 `0700` 的目錄中以權限 `0600` 建立）。請在 `docker.volumes` 中以唯讀方式掛載其**父目錄**（`readonly: true`，切勿直接繫結掛載檔案，因為這會在原子性輪替時固定住舊的 inode），然後設定 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，並省略行內 `auth`。採用 Cookie 驗證的幕後程式則需要自訂 `command` 或 `docker.healthCheck`。

## API 閘道整合 {#api-gateway-integration}

當設定了 `gateway`（預設集或自訂）時，Omnitron 會根據你的 `configDir` 加上自動產生的上游對應表（由 `gateway-render.ts` 與 `presets/gateway-openresty.ts` 呈現）來具體化 OpenResty 組態。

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

這表示即使你的應用程式程序變更了連接埠，維運人員撰寫的 nginx 組態也不需要更動 — 產生的上游對應表永遠會指向目前的位置。路由至本機 Unix 網域通訊端時，請設定 `GATEWAY_UPSTREAM_TRANSPORT=unix`；只有在 TCP 上游需要時，Omnitron 才會開啟條件式主機 TCP 防火牆規則。

## 主機擁有的公開 Ingress {#host-owned-public-ingress}

針對多租戶正式環境 Linux 主機，`OmnitronInfra` 會獨立於應用程式堆疊與背景服務（daemon）重新啟動之外，單獨管理一個公開的 OpenResty 容器。它帶有專用的 `omnitron.host-ingress.*` 標籤，並刻意省略 `omnitron.managed`、專案與堆疊標籤，確保堆疊拆解與一般的 `infra down` 永遠不會選中它。狀態與私密且不可變的憑證快照儲存於 `~/.omnitron/host-ingress`（備份時請套用嚴格的存取權限）；發布作業會使用 `--pull never` 搭配透過 `@sha256:...` 摘要固定的映像檔、Linux `flock` 鎖定機制，以及受限的容器資源配額（`1` 個 worker、`1` 顆 CPU、`256 MiB` 記憶體、`64` 個 PID、`64 MiB` tmpfs）。

主機僅需設定一次（設定完成後即不可變更；控制監聽器僅會繫結至 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 會指定 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 以及 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主機與未知的 TLS SNI 都會被拒絕。

應用程式會透過以完整 `(project, stack, app)` 擁有者元組為鍵值的比較並交換（compare-and-swap）世代機制發布路由（僅在首次發布時 `expectedGeneration: null`；上游位址僅限使用字面值 `127.0.0.1` 或 `::1`；`maxBodyBytes` 預設為 `16 MiB`，允許範圍為 `1–128 MiB`）：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 唯讀狀態：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 唯讀準入檢查（擁有權、保留連接埠、結構描述、憑證 SAN／金鑰比對；回報 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 在不變更 `current` 的情況下進行不可變暫存並執行真實的 `nginx -t`（`nativeConfigValidated: true`，回傳 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 不可分割的符號連結發布加上迴圈（loopback）世代確認（支援 `preparedOwnerRevision` 與初始舊版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除單一 `(project, stack, app)` 擁有者，同時保持其他租戶不受影響 |
| `omnitron --json infra ingress restore <manifest>` | 在受 `expectedGeneration` + `expectedOwnerRevision` 保護的情況下，將單一擁有者復原至 `fromGeneration`，且不影響其他租戶 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二個租戶加入之前，復原初始序號為 1 的舊版來源端接管（handoff） |
| `omnitron --json infra ingress recover` | 在發生當機後，完成或復原中斷的發布或接管日誌 |

若要在部署期間將單一租戶置於維護模式而不干擾其他租戶，請保留其網域、TLS 與 `reservedPorts`，並將其位置規則替換為 `[{ "path": "/", "deny": 503 }]`（會回應 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要從應用程式自行管理的主機網路來源端進行初始遷移，請在首次執行 `validate`/`apply` 時提供 `takeover` 描述元（包含 `containerId`、`containerName`、`expectedLabels`，以及固定的分葉 DER `certificateSha256` 探測值）；`stack start --infrastructure preserve --dry-run` 會在 `retainedIngress` 下追蹤已驗證的前置執行個體。在撤回原專案的路由後，完整的 `stack stop` 現在可以完成移除該原專案，同時驗證較新的服務世代、作用中的主機 Proxy 與已退役的前置執行個體身分，並在停止作業未完成期間封鎖自動重建。請參閱 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md)。

## 儲存根目錄與批次保留 {#storage-roots-and-batch-reservations}

會增長本機磁碟區或 MinIO 物件儲存空間的長時間執行作業，可以透過控制器擁有的 SQLite 保留機制來協調容量，而不必競相爭搶可用的磁碟空間。請使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 來儲存 VM 映像檔、後備儲存與暫存目錄的執行個體本機檔案系統識別資訊（`device` + `inode`）（初始值可透過 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 與 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，並持久化於 `SavedDaemonConfig.storageRoots` 下，且永遠不會在 RPC daemon 設定中公開）。在已設定虛擬儲存根目錄的受管主 daemon 上，這些相同的根目錄也會啟用[控制器指標保留保護](./observability.md#metric-persistence-and-confirmation)。

三個公開子路徑公開了共用的准入、預算與受信任工作程序附加輔助函式：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`，以及型別 `StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageJobKey`、`StorageRecovery`、`StorageObligation`）— 在共用裝置、每個掛載限制與 VM／後備／暫存根目錄之間保留峰值增長空間（針對 `minio-data` 計入 `2x` 增長），針對全新觀測（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`）提交每個批次，並在控制器重新啟動期間保留未結清的憑證。在 `StorageBatch` 上傳入 `observedSettlement: true`，要求在 `submitStorage`/`settleStorage` 時達成精確的憑證相等性，並在釋放容量前取得與目前擁有者及拓撲相符的全新寫入後觀測（`settleStorage({ ticket, outcome, snapshot })`）（若舊版控制器在傳回的租約上省略了 `observedSettlement: true`，`runStorageBatch` 會取消未提交的保留並傳回 `{ state: 'reconcile', batch }`，而不會退回使用未受保護的寫入）。已設定版本的批次會在 `reserveStorage` 上傳送 64 位元十六進位 `jobVersion` 與 `withdrawalDigest`（當設定 `withdrawalDigest` 時要求 `snapshot.readyDecline === true`），並在 `reserveStorage` 與 `submitStorage` 兩者之後透過 `storageStatus` 驗證 `outstandingVersionDigest`、`withdrawalDigest` 與 `outstandingTopology`，然後才進行認領／執行或結算；當設定 `withdrawalDigest` 時，容量拒絕（`paused_capacity`，包含 `insufficient` / `expired`）、傳回的租約上缺少 `observedSettlement: true`，或分派前憑證過期，都會保留該次保留並傳回 `{ state: 'reconcile', batch }`，直到 `declineReady` 驗證撤回並推進修訂版本。
  在執行時期重新啟動準備、回復保留或後端交接之前，`OmnitronDaemon` 會呼叫 `StorageAdmission.assertDrained()`，並在仍有任何未結清的儲存保留時拒絕交接。若回覆遺失，請在再次結算或提交前透過 `OmnitronInfra.storageStatus` 進行調節。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`、`RuntimeCopyRefused`）— 計算每個檔案系統的保留空間（總容量的 1/64，限制在 1–8 GiB 之間）與 MinIO 寫入餘裕（對於未知大小的組件為 1% 下限加上 1 GiB，對於已知大小的組件則為 `2x`），並公開在保留空間檢查於建立複本前拒絕時由 `omnitron --json backend install` 發出的 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）。Console **Containers → Check space** 與 `omnitron doctor --volumes-only` 皆讀取這些相同的邊際值。
- **`@omnitron-dev/omnitron/storage-bootstrap`**（`startStorageBootstrap`、`StorageBootstrapOptions<Approval>`、`StorageExecutor<Approval>`）— 在受信任的擁有者行程內部啟動一個**新的**專用單一執行個體已安裝 `BootstrapProcess`，並將一個單一認領的 `StorageExecutor` 附加至已安裝的 Titan 執行個體，而不會加入現有的工作程序，也不會從工作程序匯出項目或組態中探索執行器。驗證嚴格的 9 個索引鍵選項物件（作為原始作用中進入點的 `bootstrapPath`、`processName`、當發行版別名與 `defineSystem().name` 不同時的選用 `definitionName`、精確的 `root` 建構函式、具備 `entry.mode === 'bootstrap'` 的即時驗證 `InstalledRuntimeContext`、單一認領的 `executor`、非 nullish 的 `approval`、選用的 `recoveryId`，以及在每個啟動邊界呼叫的 `current()` 存活性／租約檢查）。拒絕待命模式、`requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、多執行個體集區或缺少 `afterCreate` 掛勾的設定。在 `afterCreate(app, ModuleClass)` 之前執行 `executor.prepareAttachment(app, root, approval, recoveryId)`，始終在 `finally` 中呼叫 `cancel()`，並在 `{ staged: true }` 時等待 `attached`，僅在確認 `attached === true` 時維持執行器開啟，並保證在拒絕、失敗或 `shutdown()` 時執行冪等的單次關閉拆解。

### 受信任的儲存作業與有界本機日誌 {#trusted-storage-jobs}

對於必須在工作程序當機時存活且不重複執行或過早釋放已保留容量的受信任排程器，請將 `openStorageJournal` 與 `bindStorageJob` 配對使用（參閱 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)）：

- **原則固定（`StorageJobPolicy`）與涵蓋範圍預檢（`doctor --storage-job`）**：
  固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 個不重複的 `(service, role)` 目的地（`role` 為 `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 位元十六進位 `containerId`、`startedAt`、絕對路徑 `mount`、正數 `maxBytes`），以及選用的 `maxScratchBytes`。任何 `'postgres-data'` 固定設定皆需要針對同一 `service` 搭配對應的 `'postgres-wal'` 固定設定（反之亦然）。執行 `omnitron --json doctor --storage-job <policy.json>`（`<= 128 KiB`，由呼叫端擁有，不可有連結或群組／全域寫入權限；與 `--compare-volumes` 互斥），即可透過單次 `OmnitronInfra.observeStorage()` 呼叫來驗證原則涵蓋範圍，而無需保留空間或傳送寫入（`data.jobCoverage` 包含從 1 開始的目的地序號、`'scratch'`、`writeVerified: false`，以及涵蓋不完整時的 `infra.storage-job` 發現項目）。
- **執行時期與檔案系統不變量（`openStorageJournal`）**：
  延遲載入 `node:sqlite`，並要求 **POSIX + 具備 `enableDefensive` 與 `StatementSync.prototype.iterate` 的 `node:sqlite`**（已測試基準：**Node.js 24.13.0**）。日誌路徑必須位於由 `process.getuid()` 擁有的 `0700` 目錄內且不含符號連結的正規路徑，並搭配 `0600` 單一連結檔案（建議使用 `umask 077`）以及儲存於 SQLite 外部的穩定 32 位元組 `integrityKey`（於 `close()` 時歸零）。僅在佈建期間傳入 `create: true` **一次**，並在一般啟動時省略。所有中繼資料與每個插槽記錄皆採用固定寬度填補並以 HMAC-SHA256 密封，因此終端更新永遠不會在達到容量上限時使資料庫膨脹，且磁碟上不會出現任何純文字的業務 ID、擁有者、掛載路徑或雜湊值。
- **有界容量（`StorageJournalFullError`）**：
  `maxEntries` 預設為 `1024` 個生命週期 ID（包含已結算與已回復的項目）。`store.capacity()` 會回報 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` — 當 `maxEntries = 1024` 時，`maxDatabaseBytes` 為 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 為 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），而 `quotaBytes` 為 `25.75 MiB`。耗盡 ID 預算或檔案系統配額會擲出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`，`reason: 'limit' | 'storage'`）。
- **執行、撤回與柵欄式復原**：
  僅針對先前未見過的已授權操作呼叫 `store.approve(approval)`，持久化傳回的 `StorageJobKey`，然後執行 `jobs.run(key.id)`。`run(id)` 使用 `observedSettlement: true`，在執行前驗證目前的擁有者、已持久化的作業版本、撤回證明與儲存拓撲，並在任何不確定結果時傳回 `{ state: 'reconcile', batch }`。重新啟動後，在不使用 `create: true` 的情況下重新開啟日誌，驗證 `store.matchesApproval(reconstructed, savedKey)`，並呼叫 `jobs.reconcile(savedKey.id)` — `reconcile` 永遠不會保留、提交或執行新工作，也永遠不會呼叫 `approve()`。
  - **`StorageApproval.evidence` 與唯讀義務／認領查詢**：
    附加選用的 `evidence: { proofSha256, review }`（兩者皆為小寫 64 位元十六進位 SHA-256），以將核准項目繫結至結構描述 `'storage-job/2'`（`+192` 個保留插槽位元組，在 `matchesApproval` 中必須完全相符；舊版核准項目仍為 `'storage-job/1'`）。使用 `store.readObligation(id, authority)`（`authority`：`storageStatus` + `observeStorage`）來檢查未解決的附證據 `StorageObligation`（包含已過期但尚未結清的保留），而不會核發、認領、提交或結算；並使用 `store.readClaim(key, approval)` 取得本機 `{ deadlineMs, dispatched }` 快照，即使在擁有者關閉憑證後亦然（過期永遠不會抹除認領記錄，且兩個值皆無法證明應用程式已完成認可）。
  - **`store.declineReady(options: StorageDeclineOptions)`**：
    以不可分割方式將未認領的 `'ready'` 項目轉換為 `'withdrawn'`（`StorageJobEntry['state']`），提交 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`，並僅在確認控制器已於 `revision + 1` 記錄 `declined` 且無應用程式收據時才傳回 `true`（`StorageJobJournal.withdrawalDigest?` 會提供證明摘要）。若缺少確認訊息，該項義務將保持開啟狀態。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**：
    針對已證明認可、已過期、已提交且已設定版本的作業，在預期之外的擁有者遺失後，於嚴格較新的 `successor` 執行授權（較高世代且相同的根原則摘要）下進行緊急單次嘗試結算。要求 `readFence(key)` 傳回 `StorageRecovery`（`outcome: 'committed'`、`successor`、64 位元十六進位 `fenceDigest`）、在 `successor` 下於憑證過期後取得兩次全新觀測、儲存拓撲維持不變，並在帳本中記錄持久的 `minimumEpoch` 下限。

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

## 保留的基礎設施繫結 {#retained-infrastructure-bindings}

當將堆疊從舊版主機擁有的基礎設施（`postgres`、`minio`、`nominatim`）遷移出來時，`OmnitronRetainedBindings`（`omnitron retained-bindings`）會作為明確的託管人通訊協定透過本機 Unix Socket 執行，並使用雙邊 Ed25519 + X25519 ECDH-ES/A256GCM 密封機制：

| 指令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 列印用於雙邊密封的託管人公開金鑰身分識別 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 針對精確的宣告摘要核准經過審查的舊版繫結憑證 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 將已核准的繫結膠囊密封或套用至新的輸出檔案 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤銷先前已核准的繫結憑證 |

## CLI 介面 {#cli-surface}

| 指令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 佈建所有基礎設施 |
| `omnitron infra down` | 依據觀測到的 Docker ID 停止並移除所屬的獨立容器。其磁碟區會被保留。舊版 `--volumes` 旗標會回傳錯誤。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本機主機清冊或所選 stack 的已觀測容器與設定 |
| `omnitron infra logs [service] [-f] [-n N]` | 追蹤容器日誌 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 開啟本機 stack 的 PostgreSQL shell 或執行單次 SQL。此指令會回傳用戶端結束狀態。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 開啟本機 stack 的 Redis shell 或在所選資料庫中執行 Redis 指令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 檢視、執行或檢查已註冊 stack 的遷移（包含使用 `--release --ledger` 的已備妥本機發行版本遷移），或依相依性順序執行獨立的工作區遷移指令碼。請參閱[資料庫遷移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重新建立所屬的獨立容器並重複使用其現有磁碟區。 |

當同一部主機上有多個 stack 擁有相同的服務時，請明確選擇所屬的 stack。CLI 會比對專案與 stack 標籤，並依據 ID 開啟受檢視的容器。若缺少限定範圍的應用程式資料庫，該指令將以錯誤結束。對於遠端 stack，請在其節點上開啟終端機並於該處執行指令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整參考：[CLI / 基礎設施](./cli.md#infrastructure)。

## 失敗模式 {#failure-modes}

| 徵狀 | 原因 | 修正方式 |
| ------- | ----- | --- |
| 應用程式卡在「waiting for infrastructure」 | 關鍵服務狀態不健康或逾時 | 執行 `omnitron infra status` 檢查；調高 `startupTimeout` |
| `omnitron infra up` 回報連接埠衝突 | 兩個 stack 競爭同一個連接埠 | 在 stack 設定中使用 `portOffsets` |
| 協調器持續重新建立容器 | 映像檔已變更但快取過時 | 執行 `docker pull` 或 `omnitron infra reset` |
| 應用程式中出現幽靈環境變數 | 舊的服務宣告未清除 | 幽靈清理程序會自動處理；請於保留期間過後重新執行 |
| 健康檢查通過但應用程式無法連線 | 網路防火牆或 Docker 網路不符 | 確認容器位於正確的網路上；檢查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在應用程式程式碼中寫死 `DATABASE_URL`。** 此子系統的核心目的就是注入該變數，請直接讀取 `process.env.DATABASE_URL`。
- **在必要服務上省略 `critical: true`。** 沒有此設定時，應用程式會在資料庫就緒前啟動並嚴重當機。預設值即為 `true`，請保持預設設定。
- **在開發與預備環境之間共用 `redis` 執行個體卻未設定 DB 偏移量。** 這會導致鍵空間衝突。請使用 `portOffsets` 與 `redisDbOffset`。
- **使用容器重設來清空資料庫。** 重設會保留具名磁碟區。請使用資料庫自身經過審核的維護程序來變更其內容。
- **將密鑰以字面值嵌入環境變數範本中。** 請使用 `${secret:X}` 範本；背景服務會在注入時進行解密。
- **繞過解析器而手動撰寫 Docker Compose 設定。** 與 `omnitron.config.ts` 之間的設定偏移會導致協調器反覆震盪重建。

## 佈建前的就緒檢查 {#readiness-before-provisioning}

在啟動環境前，請使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。這是一項觀測作業，而非應用程式掛鉤的模擬執行（dry-run）。它會使用與佈建相同的解析器來解析本機基礎設施計畫，且不會保留連接埠或註冊新的擁有者。

自動推斷的資料庫與儲存貯體需求在明確覆寫連接埠或憑證後依然有效。對同一容器產生衝突的宣告會直接拒絕該計畫，而非靜默選擇第一個應用程式的規格。無效的服務預設集會導致解析失敗，而不是退回至不同的舊版計畫。涵蓋範圍請參閱 [Console 就緒報告](./console.md#stacks)，自動化整合請參閱 [CLI 結束代碼](./cli.md#stack-management)。

## 延伸閱讀 {#see-also}

- [設定](./configuration.md) — `infrastructure: { ... }` 的設定位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服務參考](./services-reference.md) — `OmnitronInfra` 方法
- [架構](./architecture.md#infrastructure-subsystem) — 此元件在整體架構中的定位
