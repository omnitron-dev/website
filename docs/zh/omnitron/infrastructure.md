---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "Postgres / Redis / S3 / 自定义容器的声明式置备。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fa36922b8881d3ad"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用声明自身所需（例如 Postgres 数据库、Redis 实例、自定义区块链守护进程等任意服务），所属栈负责置备缺失的服务、解析连接参数，并在应用启动时注入这些参数。节点分配或外部托管栈则使用显式连接配置，而不会额外置备这些服务的副本。

使用[拓扑工作区](./topology.md)检查部署位置与绑定关系。跨节点修复、资源感知调度以及数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅靠置备单个容器本身无法实现这些保障。

已对照 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排器服务
- `service-resolver.ts` — 为每个栈选择合适的提供方
- `container-runtime.ts` — Docker 提供方
- `stack-infra-manager.ts` — 按栈划分的生命周期管理
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — 模式校验
- `host-ingress.service.ts` — 共享主机入口生命周期
- `host-ingress-config.ts` — 主机网关配置
- `infrastructure-gate.ts` — 就绪屏障（在依赖健康前阻塞应用启动）
- `phantom-endpoint-janitor.ts` — 清理失效解析记录
- `presets/` — 内置预设（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供方运行时契约
- `types.ts` — 公共类型定义
:::

## 两层声明 {#two-layers-of-declaration}

| 层级 | 声明内容 | 位置 |
| ----- | ---------------- | ----- |
| **生态层** | 整个项目存在哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用层** | 当前特定应用需要哪些服务 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在 5432 端口运行 Postgres 并包含这些数据库”；应用层则声明“我需要通过这些环境变量访问 `main` 数据库”。解析器负责将两者关联起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现解决的是“应用需要什么”的问题，但并不意味着允许每个节点都去置备该依赖或运行其迁移。栈的 `infrastructureOwnership` 字段用于声明该职责归属：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 由栈将发现的需求与基础设施声明合并，置备服务并负责其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接配置启动应用；其 `managedOrigin` 标识源项目/栈 |
| `external` | 栈针对显式配置的现有服务启动应用；由外部运维方负责置备与迁移 |

生成的分配会同时包含这两个字段：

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

控制器仍然负责源栈的基础设施。重启其节点分配时，不得将应用需求重新解释为新的 `sample/deployed` 容器、替换默认的数据库/Redis 端点或重新运行迁移。生成的分配会保留已解析的应用配置及其显式源绑定。该机制约束 Omnitron 的置备与迁移阶段；由应用自身拥有的启动钩子仍遵循应用自身的配置，且必须遵守相同的所有权策略。

非持有模式仅适用于本地应用分配，而不适用于控制器的远程/集群栈。此类模式会拒绝栈级基础设施声明与 `serviceOverrides`，并忽略属于其他栈的生态默认配置；请显式提供应用连接配置。当仅有部分依赖为外部服务时，持有型栈仍可使用按服务粒度的外部覆盖配置。所有权诊断会将此类情况与 Docker 守护进程不可用区分开来。在通过相应检查验证端点可达性、凭据和模式（schema）之前，外部服务的就绪状态始终为**未知**；跳过置备并不能证明数据库已就绪。

当栈变为非持有模式时，所有权刷新可以释放过时的进程内监视器，但不会停止或移除容器、修改数据卷或运行迁移。具有 `managedOrigin` 但未显式指定所有权模式的旧版分配会按故障关闭（fail closed）策略处理，直至完成迁移。较早的未绑定生成配置无法仅凭名称识别，它需要经过审计的源绑定及兼容的运行时。新的生成器不会回溯修复已在运行中的节点。

使用 `--keep-infrastructure` 执行维护停止时，同样会保留持久化的保留策略。经过审查的保留启动会重新检查现有的原生资源，而不会执行置备或重新运行初始化与迁移。普通启动和自启动均无法绕过该策略。恢复已保留的发布版本时，请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅当确实有意应用相应变更时，才应选择单独审查的协调流程。

## 就绪状态包含必需的服务初始化 {#readiness-includes-required-service-setup}

运行中的容器、成功的原生健康探测，以及已完成的服务初始化，是三个彼此独立的事实。Omnitron 会同时保留这三项状态。带有 `postProvision` 的预设必须成功完成，基础设施才会进入就绪状态。创建 PostgreSQL 数据库及所需扩展，以及创建 MinIO 存储桶并禁用匿名访问，均属于必需的初始化步骤。部分成功不会使栈报告为就绪；诊断信息会指出失败的声明。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 可查看初始化状态及原因。Console 会在 Containers 和栈基础设施页面展示相同的证据。Docker 健康状态列仍保留原生探测结果；在初始化失败的情况下，该列仍可能显示为 `healthy`。`pending` 表示初始化尚未完成，`ready` 确认当前观测到的容器代次已完成初始化，而 `failed` 会附带具体原因。缺失初始化观测记录意味着**未验证**；旧版守护进程或仅原生列表无法证明初始化已成功。当本地守护进程不可用时，不带作用域的 `infra status` 会将相关数据标记为仅原生数据。

不指定 `--stack` 时，清单范围覆盖当前机器。指定 `--stack example/dev` 时，控制器会解析公开的项目与栈，然后根据已注册的所有权标签筛选本地容器。对于远程或集群栈，结果来自其各个节点。报告零个服务的节点会与未上报清单的节点区分标识。节点覆盖不完整时，命令会返回非零退出码，同时保留已响应节点的记录行。如果控制器无法解析所请求的栈，命令会报告失败。

只要原生健康状态允许，失败的初始化会以有界退避策略重试，这不会重启本身健康的容器。新的容器标识、重启时间或变更后的初始化声明都会使先前的确认失效。后端交接会保留观测记录；原生轮询无法抹除已失败的初始化状态。回滚至旧版后端后，这些新的初始化诊断不会被强制执行。

自定义预设钩子必须具有幂等性，并在任何必需步骤失败时抛出异常。PostgreSQL 扩展必须存在于所选镜像中。MinIO 初始化重试甚至会为旧配置创建的存储桶恢复 `anonymous=none` 设置。初始化错误使用 Titan 诊断机制，并在截断文本长度前对已知的服务凭据进行脱敏。基础设施就绪结果并不代表应用数据库模式迁移、外部服务或端到端应用健康检查也已通过；这些均有各自独立的检查项。

原生回归检查 `node test/runtime/preset-readiness.mjs dist`（构建后从 `apps/omnitron` 目录执行）需要本地已缓存 PostgreSQL 和 MinIO 预设镜像。它只会创建无网络、无发布端口、CPU/内存受限且基于内存存储数据的私有容器，并在测试完成后精确移除这些容器。

## 生态层 — `InfrastructureConfig` {#ecosystem-layer--infrastructureconfig}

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

每个条目支持两种形式：

- **预设简写** — `{ preset: 'postgres', config?: {...} }`。预设注册表会将其展开为完整的 `IServiceRequirement`。
- **完整需求对象** — 直接用于自定义服务的 `IServiceRequirement` 对象。

### 内置预设 {#built-in-presets}

| 预设 | 类型 | 默认端口 | 说明 |
| ------ | ---- | ------------- | ----- |
| `postgres` | 数据库 | `5432` | 可配置扩展、数据库和版本 |
| `redis` | 缓存 | `6379` | 可配置 maxmemory 策略 |
| `minio` | 存储 | `9000`（API）、`9001`（控制台） | 存储桶、配额、公开/私有访问控制 |
| `openresty` | 网关 | `8080` | 挂载 `configDir`，支持热重载 Lua |
| `tor` | 守护进程 | 可配置 | 支持隐匿服务 |

预设具有版本控制：升级 omnitron 版本可能会更改预设的默认值，但每个项目都会固定自身的生态配置。

### 旧版配置格式 {#legacy-shape}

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

为保持向后兼容，旧格式仍可工作，但统一的 `services: { ... }` 映射是后续推荐的标准形式。

## 应用层 — `OmnitronAppConfig` {#app-layer--omnitronappconfig}

在每个应用的 `config/default.json` 中：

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

解析器会将其与生态层声明合并，并生成面向单个应用的环境变量注入配置。

### 布尔值简写 {#shorthand-booleans}

| 声明 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共享 Postgres 中为该应用自动创建一个数据库；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持其他方言，但目前仅内置了 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis 数据库索引；注入 `REDIS_URL` |
| `"s3": true` | 在共享 MinIO 上创建默认存储桶（除非通过 `image` / `docker.image` 固定镜像，否则基于随附的 MinIO Dockerfile 构建） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的指定名称存储桶 |

`database.dedicated` 和 `redis.dedicated` 存在于 TypeScript 接口中以备未来兼容，但解析器**不会读取**它们——同一栈中的每个应用共享同一个 PostgreSQL 容器（各自独立的数据库）和同一个 Redis 容器（各自独立的数据库索引）。当某个应用需要隔离的服务器时，请使用单独的栈或显式配置 `serviceOverrides.external` 主机。

### 自定义基础设施 {#custom-infrastructure}

对于需要内置预设之外基础设施的应用，请在 `infrastructure: { <name>: {...} }` 下声明完整的 `IServiceRequirement`。

## `IServiceRequirement` — 通用结构 {#iservicerequirement--the-universal-shape}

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

### 环境变量模板 {#env-variable-templating}

`env` 值支持三种模板占位符：

| 模板 | 解析结果 |
| -------- | ----------- |
| `${host}` | 由置备器解析的主机名 / IP |
| `${port:<name>}` | 指定名称端口解析后的端口号 |
| `${secret:<name>}` | 运行时解密后的密钥值 |

示例：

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

应用在启动时会收到字面量 `SEARCH_URL=http://localhost:9200` 和 `SEARCH_API_KEY=<decrypted value>`。

### 网络模式 {#network-modes}

`networkMode` 允许同一份声明针对不同环境采用不同的置备方式：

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

可以在栈级别或通过环境变量设置 `networkMode`；解析器会选择与之匹配的变体。

## 置备流程 {#provisioning-flow}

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

**基础设施门控**（`infrastructure-gate.ts`）会阻塞应用启动，直至所有 `critical: true` 的服务均处于健康状态。非关键服务则按尽力而为方式处理。

## 栈级覆盖配置 {#stack-level-overrides}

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

`IServiceOverride` 结构：

- `external: { host, ports }` — 禁用置备，指向现有服务器。
- `docker: { ... }` — 覆盖 Docker 配置。
- `bareMetal: { ... }` — 覆盖裸金属配置。
- `disabled: true` — 在该栈中完全跳过此服务。

覆盖配置也可以使用 `<appName>/<serviceName>` 键按应用作用域指定：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 栈的默认选项。该提供程序会：

1. 拉取镜像（如果本地不存在）。
2. 在容器网络缺失时创建网络。
3. 使用声明的端口、卷和环境变量启动容器。
4. 轮询 Docker 的健康检查，直至就绪（或达到 `startupTimeout`）。
5. 向解析器上报 `ContainerState`。

容器生命周期会持续进行协调——提供程序会定期校验已声明的服务是否与正在运行的容器一致。发生漂移的容器会被重启；孤立容器会被移除。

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

请注意，`volumes` 是一个**映射**（`name → path | spec`），而不是数组；容器环境变量字段为 `environment`（而非 `env`）。这里不提供 `privileged` / `capabilities` 字段。

### 容器资源限制 {#container-resource-limits}

`docker.resources` 通过同一个分配器同时应用于服务容器和 Docker 应用：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

内存大小采用 Docker 的二进制单位。正的内存限制或预留值必须至少为 6 MiB；预留值不能超过非零的硬性限制。预留值为软性目标，而非硬性上限。将内存或 CPU 设为零会移除对应限制，而不会配置交换空间（swap）。CPU 值必须是有限的非负数，且能够以纳秒级 CPU 单位（nano CPU）精确表示。共享内存大小为零时，将使用 Docker 默认值。如果顶层存在 `docker.shmSize`，则会覆盖 `docker.resources.shmSize`。

校验会在创建网络、卷或容器之前执行。创建完成后，Omnitron 会检查实际的 Docker `HostConfig`（包括 CPU 配额覆盖项）；仅凭期望规格标签本身并不足以证明限制已生效。同样的观测结果也会参与基础设施协调以及接管交接（handoff adoption）流程。

**现有部署：**早期版本可能会保留资源声明而未将其传递给 Docker。现在，协调机制会将这类容器（包括有状态服务）标记为需要重建。请在进入维护窗口前检查执行计划、命名卷、镜像固定版本以及实际资源限制。后端交接必须拒绝不匹配的基础设施，而不能静默接受；当需要重建时，容器 ID 发生变更属于预期行为。现有的命名卷会被复用，但替换容器会导致服务中断。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷会按需创建，并在容器重启后保持持久化。绑定挂载（bind mount）则直接按字面路径读取宿主机路径。

## 裸机提供程序 {#bare-metal-provider}

对于 `prod` 栈（或任何不希望使用 Docker 的场景），可以声明裸机预配提示（provisioning hints）。这些提示会告诉 Omnitron 如何在目标主机上安装、定位和验证服务：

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

对于不由你管理的外部主机，建议在栈中使用带有 `external: { host, ports }` 的 `serviceOverride`（见下文）——这会禁用预配，仅将连接接入服务。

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

这里没有服务发现层（没有 `consul` / `k8s` 提供程序）——裸机配置只描述安装方式与磁盘上的目录布局。线上的外部端点通过 `serviceOverrides.external` 进行连接。

### 跟踪宿主机软件包 {#tracking-host-packages}

在使用宿主机依赖的裸机变体下声明这些依赖。例如，使用系统 Tor 代理的服务可以跟踪宿主机发行版的稳定版软件源。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 软件源会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上为其配置限定作用域的 `Signed-By` 密钥。若未指定软件源，则由宿主机的 APT 策略选择候选版本。诸如 `Requires=tor@default.service` 的 systemd 依赖仅用于编排服务启动顺序，不包含任何软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引并报告已安装版本、候选版本、软件包锁定（hold）以及源不匹配情况。管理员也可以在 Console 的 **Stacks → Diagnose → Inspect hosts** 下查看同样的依据。栈预配在解析版本前，会在一个非特权的私有 `0700` APT 状态目录中刷新软件包列表。预览结果会列出所有新增的传递依赖。预配过程会再次校验选择结果，并拒绝卸载、降级、更改其他已安装软件包或变更依赖集的操作。软件包维护者脚本可能会重启服务，因此请在维护窗口内评估在线升级影响。软件包检查会在巡检（inspection）和预配期间运行。如果需要在两次部署之间更新软件包，请在宿主机上配置定时补丁维护任务。

对于以经校验的归档包（而非发行版软件包）形式交付的裸机服务，请声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构区分的 `archives[arch]`，其中含 `url`、`sha256` 和可选的 `directory`）。预配过程会使用宿主机上的 Python 3.9+ 校验器验证归档摘要，并将可执行文件解压到 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker 的 `tor` 预设拥有独立的软件包生命周期。其 Alpine 3.24 入口脚本会在启动时从稳定分支解析 Tor，即使容器中已安装该软件包也是如此。正在运行的进程在重启前会继续使用当前的二进制文件。请分别检查系统代理和 Onion 网关。

## 容器状态 {#container-state}

`OmnitronInfra` RPC 服务暴露了以下接口：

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

`omnitron infra status` / `omnitron infra ps` 会输出这些状态信息。

仅当容器处于 `running` 状态时，`health` 才反映当前的 Docker 探针结果。处于已停止、已暂停或正在重启状态的容器会上报其生命周期状态以及 `health: none`；Docker 在上一次运行中保存的探针结果不会被复用为当前判定。只有当容器处于 `running` 状态、`exitCode` 为安全整数且纳秒级精度比较确认 `completedAt >= startedAt` 时，`IStackInfraStatus['services'][name]` 上的 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）才会被填充——即使在同一毫秒内，来自早期容器实例的探针结果也会被丢弃。`healthCheck` 是最近一次已完成的原生探针的诊断元数据（区别于聚合后的 `health`，在没有更新的探针完成前，该字段在多次轮询间可能会重复出现）。退出失败、OOM 终止及其原因仍可在 `error` 中查看。相同的读数会同时提供给 CLI、Console 和拓扑视图。

## 协调循环 {#reconcile-loop}

守护进程内部运行着一个周期性协调器：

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

协调器每 30 秒运行一次，并会在按需操作（`omnitron infra up` / `infra down`）时触发。

### 应用变更后的声明 {#applying-changed-declarations}

在重新读取项目配置后，启动已停止或失败的栈会再次解析当前的基础设施声明。本地管理器和接收节点会通过同一条预配路径应用该计划。现有的观察器（observer）会被复用；其首次声明并非永久缓存。启动一个已经在运行的栈仍保持幂等性，不会部署配置变更。

镜像、环境变量、挂载、命令或原生健康检查的变更都会进入常规的规格协调流程。只有受影响的容器会被重建；未变更的服务会保留其原生标识，命名卷也会保持原位。即使容器规格未发生变化，修改数据库或存储桶的初始化设置（setup）也会使先前的就绪结果失效，必须重新成功执行所需的初始化设置。替换容器可能会中断受影响的服务：请在应用变更后的声明之前规划好服务中断时间，并验证数据与 Schema 的兼容性。

在替换原有定义之前，会先解析完整的候选配置。早前的健康检查扫描、原生协调以及端点清理会先排空完成。并发的预配、停止、所有权刷新或后端交接操作无法针对同一个栈静默确认冲突操作。失败的重试会保留观察器及已接受的期望状态，以便于诊断和重试。无效的解析结果会保持原有定义不变。

移除声明只会释放对应的观察器，**不会**删除该容器或其数据。显式移除仍需对栈所拥有的资源走常规的经评审停止流程。仅用于监控的所有权刷新也保持独立：它不能更改已保留容器的规格。

构建完成后，在 `apps/omnitron` 目录下运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可演练原生重配置、幂等重试，以及在保留卷哨兵文件情况下的经评审启停流程。该测试夹具使用两个基于缓存镜像 `alpine:3.24` 的隔离容器，不对外暴露任何端口，并在验证结束后仅移除其自身创建的容器和临时卷。

### 手动停止的容器会自动恢复 {#a-container-you-stopped-comes-back}

这是运维人员最先遇到的分支情况，而且很容易被误判为其他问题。**任何未处于运行状态的已声明服务都会在一个周期内被重新启动**——在你停止容器后最多 30 秒内，`docker stop` 的效果就会看起来像是被撤销了一样。守护进程会记录日志 `Service not running — auto-restarting`。

在尝试针对基础设施复现故障之前，这一点尤其值得了解：`docker stop sample-dev-redis` 的效果只会持续到下一个协调周期，而不会让服务保持停止状态。容器自身的 `RestartCount` 会保持为 `0`——说明不是 Docker 触发的重启——而 `StartedAt` 会向前更新，这正是将其与 Docker 重启策略区分开来的方式。若要让服务保持停止状态，请通过 `omnitron infra down` 停止它（这属于已声明的意图，而非协调器需要纠正的漂移），或者运行一个不受守护进程管理的临时容器。

### 何时停止重试 {#when-it-stops-trying}

重启失败后会进入指数退避：从 30 秒开始，每次翻倍，上限为 15 分钟。对正在运行但处于 **unhealthy** 状态的容器进行恢复时，会采用相同的退避延迟，并计入每一次重建尝试——包括创建调用成功但新容器尚未恢复健康的尝试。`starting` 状态、未知健康状态以及成功的创建调用都不代表已恢复。只有当运行中的容器被观测为 `healthy`（或未声明原生探针）且不存在失败的必需初始化设置时，退避延迟才会被清除。退避状态会在守护进程的诊断日志中保持可见。

触发不健康容器恢复需要同时满足以下所有条件：

- 针对同一完整容器 ID 和 `StartedAt`，存在多次不同且已完成并失败的 Docker 探针检测；重复读取同一份缓存结果不计为一次新的失败。
- 自首次有效观测到该不健康容器实例起已过去至少 60 秒，且在该时间点或之后出现了一次新的失败。
- 最近一次探针的时间距今不超过 60 秒，且时间戳既不晚于当前时间，也不早于当前容器启动时间。如果原生证据缺失或无效，容器将被保留在原地，并记录恢复处于等待状态的原因。
- 重试延迟已到期，并且在移除前立即执行了一次最新的原生状态检查。如果容器已恢复健康、已重启或已被替换，则会取消该移除决策。

Docker 自身的 `restarting` 状态交由其原生重启策略处理。自动健康恢复和常规预配使用相同的单容器变更锁，且在监控所有权交接前两者都会排空完成。只有精确匹配原生 ID 且带有对应 Omnitron 分配标签的容器才会被移除。探针命令的输出不会包含在 `healthCheck` 中；该元数据仅包含完成时间和退出码，因此命令输出不会通过此诊断字段泄漏。

后端交接会保留原生失败证据和重试延迟。导入较早的快照会开启一个新的确认窗口：历史轮询次数无法证明发生过多次独立的失败。回滚到较旧的后端版本会恢复该版本的恢复策略，而不会保留新版的安全保障机制。

要验证 Docker 真实的探针时间戳与宽限期经过时间，请在构建完成后于 `apps/omnitron` 目录下运行 `node test/runtime/native-health-recovery.mjs dist`。该测试使用缓存镜像 `alpine:3.24` 启动一个配有 0.25 CPU、32 MiB 内存且不带网络、端口或卷的一次性容器，持续观测至少 60 秒的实际失败与恢复过程，最后仅移除其自身创建的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下过时的环境变量注入。幽灵清理器负责清扫这些残留：

- 仅被已移除应用引用的端点 → 标记为幽灵（phantom）。
- 超过保留时间窗口的幽灵端点将从状态存储中删除。
- 除非明确要求，否则不会移除底层的 Docker 容器（运维人员可能希望保留数据）。

## 基础设施中的密钥 {#secrets-in-infrastructure}

在每个服务中通过 `secrets` 声明：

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

`:` 之前的字符串是模板中使用的逻辑名称；`{ secret: 'X' }` 指向守护进程加密密钥存储（`omnitron secret set X ...`）中的一个键。密钥**在注入时**解析——绝不会写入磁盘。

## 每个服务的健康检查 {#health-checks-per-service}

健康检查是一个单一的判别式 `{ type, target }` 配对，而不是一组嵌套的探测块：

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

共有四种探测类型——`http`、`tcp`、`command` 和 `jsonrpc`（用于 JSON-RPC 2.0 守护进程和 RPC 节点）。基础设施门控（gate）使用这些检查来决定何时放行依赖应用的启动门控。

### 有界 JSON-RPC 探测与私有探测账户 {#bounded-jsonrpc-probes}

除非你选择启用 `boundedProbe: true`（显式的 `docker.healthCheck` 始终具有最高优先级），否则 JSON-RPC 健康检查会保留其现有的 `CMD-SHELL` 命令和 `containerSpecHash`。切换 `boundedProbe` 会更改不可变的 Docker 健康检查，且无论启用还是禁用都需要经过审核的容器替换（`--infrastructure preserve` 会拒绝规格不匹配）：

- **预算超时与安全的 `curl` 参数：** 要求外部 Docker `timeout >= 2ms`（默认为 `'10s'`）。Omnitron 将总传输时间预算设为 Docker 超时的 80%，并将连接超时设为其中一半且最高不超过 `2s`（最小 `1ms`；例如 `10s` → 连接 `2s`、`--max-time` 为 `8s`），并运行 `curl -q -sf --globoff --noproxy '*'`（禁用 `.curlrc`、代理和 URL 通配符）。若未启用 `requireResult`，它会使用 `exec curl ... --output /dev/null` 替换外部 shell。
- **严格的 JSON-RPC 2.0 校验（`requireResult: true`）：** 需要 `boundedProbe: true` 以及容器内的 `curl` 8.4+ 和 `jq`。将响应大小上限设为 `--max-filesize 65536`（64 KiB），并验证 curl 退出码为 `0`、HTTP 状态码为 `200`，且返回单个 JSON-RPC 2.0 对象（`jsonrpc == "2.0"`、`id == "health"`、无 `error` 字段、`has("result")`、`.result != null`——`false` 和 `0` 均为有效值——且数字为有限数值）。缺少 `jq` 会导致探测失败；响应体和解析错误会被丢弃，以确保探测输出不会泄露。
- **由 Vault 提供的探测凭据（`probeNetrcFile` / `probeNetrcAuth`）：**
  使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 置备或轮换凭据，该命令会在 `0700` 权限目录中写入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（权限 `0600`）。在 `docker.volumes` 中以只读方式挂载其**父目录**（`readonly: true`，切勿直接绑定挂载单个文件，否则会在原子轮换期间锁定旧的 inode），然后设置 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，并省略内联 `auth`。使用 Cookie 认证的守护进程需要自定义的 `command` 或 `docker.healthCheck`。

## API 网关集成 {#api-gateway-integration}

当配置了 `gateway`（预设或自定义）时，Omnitron 会根据你的 `configDir` 以及自动生成的上游映射（upstream maps）物化生成一份 OpenResty 配置。该工作由 `gateway-generator.ts` 完成。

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

这意味着你的应用进程可以更换端口，而运维人员编写的 nginx 配置无需改动——生成的上游映射始终指向当前位置。路由到本地 Unix 域套接字时，请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 仅在 TCP 上游需要时才开启条件性的宿主机 TCP 防火墙规则。

## 宿主机托管的公共入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 宿主机，`OmnitronInfra` 独立于应用栈和守护进程重启之外，独占托管一个公共 OpenResty 容器。它带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略 `omnitron.managed`、项目和栈标签，因此栈拆卸和常规 `infra down` 绝不会选中它。状态与私有的不可变证书快照存放在 `~/.omnitron/host-ingress` 中（备份时请使用受限权限）；发布过程针对由 `@sha256:...` 摘要固定的镜像使用 `--pull never`、Linux `flock` 锁以及有界容器限制（`1` 个 worker、`1` 个 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

对宿主机进行一次配置（配置完成后设置不可变；控制监听器仅绑定到 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 和 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主机和未知的 TLS SNI 均会被拒绝。

应用通过以完整 `(project, stack, app)` 拥有者元组为键的比较并交换（compare-and-swap）代次（generations）发布路由（仅在首次发布时允许 `expectedGeneration: null`；上游限制为字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，允许范围为 `1–128 MiB`）：

| 命令 | 效果 |
| ---- | ---- |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（所有权、保留端口、schema、证书 SAN/密钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可变暂存 + 真实 `nginx -t` 验证，不修改 `current`（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布 + 回环代次确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除一个 `(project, stack, app)` 拥有者，同时保持其他租户完好无损 |
| `omnitron --json infra ingress restore <manifest>` | 在受 `expectedGeneration` + `expectedOwnerRevision` 保护的情况下将单个拥有者回滚到 `fromGeneration`，而不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二个租户加入之前，回滚初始 sequence-1 遗留源站移交 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚中断的发布或接管日志 |

要在部署期间将单个租户置于维护模式而不干扰其他租户，请保留其域名、TLS 和 `reservedPorts`，并将其 locations 替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。对于从应用自有的宿主机网络源站进行初始迁移，请在首次 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶证书 DER `certificateSha256` 探测）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下跟踪已验证的前任实例。请参阅 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-INGRESS.md)。

## 保留的基础设施绑定 {#retained-infrastructure-bindings}

将栈从宿主机托管的遗留基础设施（`postgres`、`minio`、`nominatim`）迁出时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会通过本地 Unix 套接字运行，作为使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 密封的显式托管协议：

| 命令 | 效果 |
| ---- | ---- |
| `omnitron retained-bindings identity` | 打印用于双向密封的托管方公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 根据精确的声明摘要批准经过审核的遗留绑定工单 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定封装（capsule）密封或应用到新的输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销先前已批准的绑定工单 |

## CLI 接口 {#cli-surface}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron infra up` | 置备所有基础设施 |
| `omnitron infra down` | 按观测到的 Docker ID 停止并移除托管的独立容器。其卷会被保留。旧版 `--volumes` 标志会返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本地宿主机清单或所选栈的观测容器与设置 |
| `omnitron infra logs [service] [-f] [-n N]` | 跟踪容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端或执行一次 SQL。命令返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端或在所选数据库中执行一条 Redis 命令。 |
| `omnitron infra migrate [app] [--dry-run]` | 按依赖顺序解析并运行工作区包的迁移脚本。使用 `--dry-run` 可预览涉及的包。 |
| `omnitron infra reset --yes` | 重新创建托管的独立容器并复用其现有卷。 |

当一台宿主机上的多个栈拥有同名服务时，请显式指定所属栈。CLI 会匹配项目和栈标签，并按 ID 打开检视到的容器。若指定作用域的应用数据库缺失，命令将以错误结束。对于远程栈，请在其节点上打开终端并在当地运行命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 症状 | 原因 | 修复方式 |
| ---- | ---- | -------- |
| 应用卡在“waiting for infrastructure” | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个栈争用同一端口 | 在栈设置中使用 `portOffsets` |
| 协调器不断重新创建容器 | 镜像已更改但缓存过期 | 运行 `docker pull` 或 `omnitron infra reset` |
| 应用中出现幽灵环境变量 | 旧的服务声明未被清理 | 幽灵清理器会自动处理；在保留时间窗口结束后重试 |
| 健康检查通过但应用无法连接 | 网络防火墙 / Docker 网络不匹配 | 确认容器位于正确的网络中；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的全部意义就在于自动注入它。请读取 `process.env.DATABASE_URL`。
- **在关键服务上跳过 `critical: true`。** 若缺少它，应用会在数据库就绪前启动并直接崩溃。默认值为 `true`，请保留它。
- **在开发和预发布环境之间共享 `redis` 实例而不设置数据库偏移量。** 这会导致键空间冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **使用容器重置来清空数据库。** 重置会保留命名卷。请使用数据库自身经过审核的维护流程来更改其内容。
- **在环境变量模板中以字面量嵌入密钥。** 请使用 `${secret:X}` 模板；守护进程会在注入时解密。
- **绕过解析器手写 Docker compose。** 与 `omnitron.config.ts` 产生偏差会导致协调器反复颠簸重建。

## 置备前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **堆栈（Stacks）→ 诊断（Diagnose）**。这是一项观测操作，而不是对应用钩子的空运行（dry-run）执行。它使用与置备过程相同的解析器来解析本地基础设施方案，但不会预留端口或注册新的所有者。

即使存在显式的端口或凭据覆盖，自动推断出的数据库和存储桶需求依然会保留。如果同一容器存在冲突的声明，该方案将被拒绝，而不会静默采用第一个应用的规格配置。无效的服务预设会导致解析失败，而不会回退到其他旧版方案。有关覆盖范围的说明，请参阅[控制台就绪状态报告](./console.md#stacks)；有关自动化的说明，请参阅 [CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — `infrastructure: { ... }` 所在的位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服务参考](./services-reference.md) — `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) — 该子系统在整体架构中的位置
