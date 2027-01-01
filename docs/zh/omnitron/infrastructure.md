---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "声明式供给 Postgres / Redis / S3 及自定义容器。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e0cf3009a85e6383"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用只需声明所需资源（例如 Postgres 数据库、Redis 实例、自定义区块链守护进程等），所属技术栈便会负责供给缺失的服务、解析连接参数，并在应用启动时注入这些参数。节点分配（node allocation）或外部托管的技术栈则直接使用显式指定的连接配置，而不会重复供给这些服务的新副本。

使用[拓扑工作区](./topology.md)查看部署位置与绑定关系。跨节点修复、资源感知调度及数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅供给容器本身并不具备这些保障能力。

已对照 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排器服务
- `service-resolver.ts` — 为每个技术栈选择合适的提供方（provider）
- `container-runtime.ts` — Docker 提供方
- `stack-infra-manager.ts` — 单栈生命周期管理
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — Schema 校验
- `host-ingress.service.ts` — 共享宿主机入口（Host Ingress）生命周期
- `host-ingress-config.ts` — 宿主机网关配置
- `infrastructure-gate.ts` — 就绪门禁（在依赖健康前阻塞应用启动）
- `phantom-endpoint-janitor.ts` — 清理失效的解析记录
- `presets/` — 内置预设（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供方运行时契约
- `types.ts` — 公共类型定义
:::

## 两层声明体系 {#two-layers-of-declaration}

| 层级 | 声明内容 | 位置 |
| ----- | ---------------- | ----- |
| **生态层（Ecosystem）** | 整个项目存在哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用层（App）** | 当前具体应用需要哪些服务 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在 5432 端口运行包含这些数据库的 Postgres”；应用层声明“我需要访问 `main` 数据库以及这些环境变量”。解析器（resolver）会将两者连接起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现回答的是应用需要什么，但它并不授予每个节点供给该依赖或运行其数据库迁移的权限。技术栈的 `infrastructureOwnership` 用于声明这一职责归属：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 技术栈将发现的需求与基础设施声明合并，负责供给服务并全权管理其迁移 |
| `controller` | 生成的本地节点分配使用控制端（controller）提供的连接配置启动应用；其 `managedOrigin` 标识来源项目/技术栈 |
| `external` | 技术栈基于显式配置的现有服务启动应用；由外部运维方负责服务供给与迁移 |

生成的节点分配会同时包含这两个字段：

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

控制端仍然对来源技术栈的基础设施负责。重启其节点分配不得将应用需求重新解释为新的 `sample/deployed` 容器、替换为默认的数据库/Redis 端点或重新执行迁移。生成的节点分配会保留已解析的应用配置及其显式来源绑定。这规范了 Omnitron 的供给与迁移阶段；应用自有的启动钩子仍遵循应用自身配置，并且必须遵守相同的所有权策略。

非所有权模式仅适用于本地应用分配，不适用于控制端的远程/集群技术栈。它们会拒绝技术栈级的基础设施声明和 `serviceOverrides`，并忽略属于其他技术栈的生态层默认配置；请显式提供应用连接信息。当仅部分依赖为外部服务时，拥有所有权的技术栈仍可使用按服务粒度的外部覆盖配置（external override）。所有权诊断信息会将这些情况与 Docker 守护进程不可用的情况区分开来。在通过适当检查验证端点可达性、凭据及 Schema 之前，外部服务的就绪状态始终为**未知（unknown）**；跳过供给并不代表数据库已准备就绪。

当技术栈变为非所有权模式时，所有权刷新可以释放过时的进程内监视器。它不会停止或移除容器、修改数据卷或执行迁移。带有 `managedOrigin` 但未显式指定所有权模式的旧版分配将按 fail-closed 原则失败，直到完成迁移。较旧的未绑定生成配置无法仅凭名称识别；它需要经过审计的来源绑定以及兼容的运行时。新生成器不会追溯修复正在运行的节点。

使用 `--keep-infrastructure` 执行的维护停止同样会保留持久化的保护策略。经过审查的保留启动会重新检查现有的原生资源，而不会重新供给或重新执行初始化配置与迁移。普通启动和自动启动无法绕过该策略。恢复保留的发布版本时，请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅在确需这些变更时，才选择单独审查的对账（reconciliation）流程。

## 就绪状态包含必需的服务初始化 {#readiness-includes-required-service-setup}

运行中的容器、成功的原生健康探测，以及已完成的服务初始化是三件不同的事实。Omnitron 会分别保留这三项状态。带有 `postProvision` 的预设必须成功完成，基础设施才能变为就绪状态。PostgreSQL 数据库创建及所需扩展安装，以及关闭匿名访问的 MinIO 存储桶创建，均属于必需的初始化操作。部分成功不允许技术栈报告为就绪；诊断信息会指出失败的声明项。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 查看初始化状态与原因。Console 在“容器”和技术栈基础设施视图中也会展示相同的证据。Docker 健康状态列仍反映原生探测结果；即使初始化失败，该列仍可能显示 `healthy`。`pending` 表示初始化尚未完成，`ready` 确认当前观测到的容器代次已完成初始化，而 `failed` 会附带失败原因。缺少初始化观测记录意味着**未验证（not verified）**；较旧的守护进程或仅包含原生状态的列表无法证明初始化成功。当本地守护进程不可用时，未限定作用域的 `infra status` 会标注仅原生（native-only）数据。

不带 `--stack` 时，资产清单仅覆盖本机。使用 `--stack example/dev` 时，控制端会先解析公开的项目与技术栈，然后根据已注册的所有权标签筛选本地容器。对于远程或集群技术栈，结果来自其各个节点。报告零个服务的节点会与未上报清单的节点分开标识。节点覆盖不完整时，命令会返回非零退出码，同时保留已响应节点的行记录。如果控制端无法解析请求的技术栈，命令将报告失败。

只要原生健康状态允许，失败的初始化会按有界退避策略进行重试。这不会重启原本健康的容器。新的容器标识、重启时间或变更后的初始化声明都会使之前的确认失效。后端交接（handoff）会保留观测记录；原生轮询无法擦除已失败的初始化状态。较旧版本的后端在回滚后不会强制执行这些新的初始化诊断。

自定义预设钩子必须具备幂等性，并在任何必需步骤失败时抛出异常。所选镜像中必须存在所需的 PostgreSQL 扩展。MinIO 初始化重试会恢复 `anonymous=none`，即使该存储桶是由旧版配置创建的也是如此。初始化错误会使用 Titan 诊断信息，并在截断文本前对已知的服务凭据进行脱敏处理。基础设施就绪结果并不证明应用 Schema 迁移、外部服务或端到端应用健康状态已通过；这些另有独立的检查机制。

原生回归检查 `node test/runtime/preset-readiness.mjs dist`（构建后在 `apps/omnitron` 目录下运行）需要本地已缓存 PostgreSQL 和 MinIO 预设镜像。它仅创建无网络、无端口映射、CPU/内存受限且使用内存存储数据的私有容器，并在完成后精确移除这些容器。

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
- **完整声明** — 直接传入 `IServiceRequirement` 对象，用于自定义服务。

### 内置预设 {#built-in-presets}

| 预设 | 类型 | 默认端口 | 说明 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可配置扩展、数据库和版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 淘汰策略 |
| `minio` | storage | `9000` (API)、`9001` (控制台) | 存储桶、配额、公开/私有访问控制 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持 Lua 热重载 |
| `tor` | daemon | 可配置 | 支持隐蔽服务（Hidden Service） |

预设是版本化的：升级 omnitron 版本可能会更改预设默认值，但每个项目都会固定各自的生态层配置。

### 旧版结构 {#legacy-shape}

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

目前仍支持该格式以保持向后兼容，但统一的 `services: { ... }` 映射才是今后推荐的标准写法。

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

解析器会将其与生态层声明合并，并生成按应用区分的环境变量注入配置。

### 简写布尔值 {#shorthand-booleans}

| 声明 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共享 Postgres 中为该应用自动创建一个数据库，并注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持多种替代实现，但目前仅内置提供 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis DB 索引，并注入 `REDIS_URL` |
| `"s3": true` | 在共享 MinIO 上使用默认存储桶（除非通过 `image` / `docker.image` 固定镜像，否则基于内置 MinIO Dockerfile 构建） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的命名存储桶 |

`database.dedicated` 和 `redis.dedicated` 出现在 TypeScript 接口中是为了将来兼容，但解析器**不会读取**它们——同一技术栈中的所有应用共享一个 PostgreSQL 容器（各自独立数据库）和一个 Redis 容器（各自独立 DB 索引）。当某个应用需要完全隔离的服务器时，请使用单独的技术栈或显式配置 `serviceOverrides.external` 主机。

### 自定义基础设施 {#custom-infrastructure}

对于需要预设之外基础设施的应用，可在 `infrastructure: { <name>: {...} }` 下声明完整的 `IServiceRequirement`。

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

`env` 的值支持三种模板占位符：

| 模板 | 解析结果 |
| -------- | ----------- |
| `${host}` | 供给器解析出的主机名 / IP |
| `${port:<name>}` | 具名端口解析后的端口号 |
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

应用在启动时会收到字面值 `SEARCH_URL=http://localhost:9200` 和 `SEARCH_API_KEY=<decrypted value>`。

### 网络模式 {#network-modes}

`networkMode` 允许同一份声明针对不同环境采用不同的供给方式：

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

可在技术栈级别或通过环境变量设置 `networkMode`；解析器会选择匹配的变体。

## 供给流程 {#provisioning-flow}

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

**基础设施门禁（infrastructure gate）**（`infrastructure-gate.ts`）会阻塞应用启动，直到所有 `critical: true` 的服务均处于健康状态。非关键服务则按尽力而为（best-effort）方式处理。

## 技术栈级覆盖配置 {#stack-level-overrides}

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

- `external: { host, ports }` — 禁用供给，直接指向现有服务器。
- `docker: { ... }` — 覆盖 Docker 配置。
- `bareMetal: { ... }` — 覆盖裸金属配置。
- `disabled: true` — 在当前技术栈中完全跳过该服务。

覆盖配置也可以使用 `<appName>/<serviceName>` 键名按应用作用域指定：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 栈的默认选项。该提供程序会：

1. 拉取镜像（如果本地不存在）。
2. 如果容器网络不存在，则创建该网络。
3. 使用声明的端口、卷和环境变量启动容器。
4. 轮询 Docker 的健康检查，直到容器就绪（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期采用调谐机制——提供程序会定期验证已声明的服务是否与正在运行的容器一致。发生漂移的容器会被重启；孤立容器会被移除。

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

请注意，`volumes` 是一个**映射**（`name → path | spec`），而不是数组，且容器环境变量字段为 `environment`（而非 `env`）。此外，不存在 `privileged` / `capabilities` 字段。

### 容器资源限制 {#container-resource-limits}

`docker.resources` 通过同一分配器应用于服务容器和 Docker 应用：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

内存大小采用 Docker 的二进制单位。正数的内存（RAM）上限或预留值必须至少为 6 MiB；预留值不能超过非零硬性上限。预留值属于软性目标，而非硬性限制。将内存或 CPU 设为零会移除对应限制；它不会配置交换空间（swap）。CPU 值必须是有限的非负数，且能够以 nano CPU 精确表示。将共享内存大小设为零会采用 Docker 的默认值。当存在顶层 `docker.shmSize` 时，它会覆盖 `docker.resources.shmSize`。

校验会在创建网络、卷或容器之前执行。创建完成后，Omnitron 会检查实际的 Docker `HostConfig`（包括 CPU 配额覆盖值）；仅凭期望规格标签不足以证明限制已生效。同样的观测结果也会参与基础设施调谐和交接接管（handoff adoption）。

**现有部署：** 早期版本可能会保留资源声明但未将其传递给 Docker。现在，调谐机制会将这些容器（包括有状态服务）报告为需要重建。请在维护窗口之前检查变更计划、命名卷、镜像固定版本（image pin）和实际限制。后端交接必须拒绝不匹配的基础设施，而不能静默接受；当需要重建时，预期会产生替换后的容器 ID。现有的命名卷会被复用，但替换容器会导致服务中断。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷按需创建，并在容器重启后依然保留。绑定挂载（bind mount）会原封不动地读取宿主机路径。

## 裸金属提供程序 {#bare-metal-provider}

对于 `prod` 栈（或任何不希望使用 Docker 的环境），可以声明裸金属置备（provisioning）提示。这些提示会告诉 Omnitron 如何在目标主机上安装、定位和验证服务：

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

对于不由你管理的外部主机，建议优先在栈中使用带有 `external: { host, ports }` 的 `serviceOverride`（见下文）——这会禁用置备流程，仅建立连接配置。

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

这里没有服务发现层（不存在 `consul` / `k8s` 提供程序）——裸金属配置仅描述安装方式和磁盘上的目录结构。实时外部端点通过 `serviceOverrides.external` 进行连接配置。

### 跟踪宿主机软件包 {#tracking-host-packages}

在使用宿主机依赖的裸金属变体下声明这些依赖。例如，使用系统级 Tor 代理的服务可以跟踪宿主机发行版的稳定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 软件源会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上使用限定作用域的 `Signed-By` 密钥对其进行配置。如果未指定软件源，则由宿主机的 APT 策略选择候选版本。诸如 `Requires=tor@default.service` 之类的 systemd 依赖仅用于控制服务启动顺序，不包含软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引并报告已安装版本、候选版本、软件包锁定（hold）状态以及软件源不匹配情况。管理员可以在 Console 中的 **栈 → 诊断 → 检查主机**（Stacks → Diagnose → Inspect hosts）下查看相同的诊断依据。栈置备在解析版本之前，会在一个权限为 `0700` 的非特权私有 APT 状态目录中刷新软件包列表。预览输出会列出所有新增的传递依赖。置备过程会再次检查所选结果，并拒绝卸载、降级、更改其他已安装软件包或变更依赖集的操作。软件包维护者脚本可能会重启服务，因此请在维护窗口内评估在线升级的影响。软件包检查会在检查（inspection）和置备（provisioning）时运行。如果你需要在两次部署之间获取更新，请在宿主机上配置定期补丁维护。

对于以已校验归档包（而非发行版软件包）形式交付的裸金属服务，可以声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构区分的 `archives[arch]`，其中包含 `url`、`sha256` 和可选的 `directory`）。置备过程会使用宿主机上的 Python 3.9+ 校验器验证归档摘要，并将可执行文件解压到 `/opt/omnitron/binaries/<name>/<version>` 目录下。

Docker `tor` 预设具有独立的软件包生命周期。它的 Alpine 3.24 入口脚本会在启动时从稳定分支解析 Tor（即使容器中已安装软件包也是如此）。正在运行的进程会继续使用当前二进制文件，直到被重启为止。请分别检查系统代理和洋葱网关（onion gateway）。

## 容器状态 {#container-state}

`OmnitronInfra` RPC 服务对外暴露以下状态结构：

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

`omnitron infra status` / `omnitron infra ps` 会输出这些信息。

健康状态仅在容器处于 `running` 状态时才代表当前的 Docker 探针结果。处于停止、暂停或重启中的容器会报告其生命周期状态以及 `health: none`；Docker 上一次运行所保存的探针结果不会被复用为当前判定结论。仅当容器处于 `running` 状态、`exitCode` 为安全整数，且纳秒级精度比较确认 `completedAt >= startedAt` 时，`IStackInfraStatus['services'][name]` 上才会填充 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）——来自早期容器实例的探针结果即使在同一毫秒内也会被丢弃。`healthCheck` 是最近一次完成的原生探针的诊断元数据（与聚合字段 `health` 不同，在没有更新的探针完成前，它在多次轮询之间可能会重复出现）。保留准入（preservation admission）和 `doctor`（`infra.health-probe`）会强制要求最新的原生探针结果：如果当前 `(containerId, startedAt)` 最近一次完成的探针结果缺失、过期（默认超过 60 秒或超过 `interval + timeout`）或失败（`exitCode !== 0` 或 `failingStreak > 0`），仅凭 Docker 的聚合 `healthy` 字符串已不再足够；保留预检（preservation preflight）会以 `probe-unverified` 阻塞。退出失败、OOM 终止（OOM kill）及其原因仍可通过 `error` 获取。同一份状态读数会同步提供给 CLI、Console（**未就绪**）和拓扑视图。

在本地 Docker 守护进程重启后，如果某个同级容器在两分钟内发生过重启，则以退出码 `255` 退出的保留型 `always`/`unless-stopped` 容器会自动恢复；重载后的检出网关（checkout gateway）也会针对替换后的工作进程校验其挂载目录树和 Lua 字节码（对于较旧的后端，可使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 进行桥接）。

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

协调器每 30 秒运行一次，此外还会按需运行（`omnitron infra up` /
`infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

重新读取项目配置后，启动已停止或已失败的栈会再次解析当前的基础设施声明。本地管理器和接收节点都会通过同一套置备（provisioning）路径应用该计划。现有观察器会被复用，其首次声明并非永久缓存。启动已在运行的栈仍保持幂等，不会部署配置变更。

镜像、环境变量、挂载、命令或原生健康检查的变更会经过常规的规范协调流程。只有受影响的容器会被重建；未变更的服务会保留其原生标识。命名卷会保持原位。即使容器规范未发生变化，更改数据库或存储桶设置也会使此前的就绪结果失效，必需的初始化配置必须再次成功完成。容器替换可能会中断受影响的服务：请在应用变更后的声明之前规划好该中断，并验证数据及架构（schema）的兼容性。

在替换先前的定义之前，系统会先解析完整的候选方案。早前的健康扫描、原生协调以及端点清理操作会先排空（drain）。对于同一个栈，并发的置备、停止、所有权刷新或后端移交操作无法静默确认相互冲突的操作。失败的重试会保留观察器以及已接受的期望状态，以便后续诊断和重试。无效的解析结果则会使先前的定义保持不变。

移除声明会释放其观察器，但**不会**删除该容器或其数据。若要显式移除栈所拥有的资源，仍需经过常规且经过审查的停止路径。仅用于监控的所有权刷新也保持独立：它无法更改所保留容器的规范。

构建完成后，在 `apps/omnitron` 目录下运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可测试原生重配置、幂等重试以及带保留卷哨兵（sentinel）的经审查启停流程。该测试固件使用来自本地缓存 `alpine:3.24` 的两个隔离容器，不发布任何端口，并在验证完成后仅移除其自身的容器和临时卷。

### 你停止的容器又会自动恢复运行 {#a-container-you-stopped-comes-back}

这是运维人员最先遇到的行为分支，也很容易被误认为是其他问题。**任何未处于运行状态的已声明服务都会在一个时钟周期（tick）内被重新启动**——在你执行停止操作后的最多 30 秒内，`docker stop` 看起来就像被撤销了一样。守护进程会记录日志 `Service not running — auto-restarting`。

在针对基础设施复现故障之前，了解这一点很有必要：`docker stop sample-dev-redis` 的效果只会持续到下一个协调周期，而不会让服务一直处于停机状态。容器自身的 `RestartCount` 仍保持为 `0`（说明这并非 Docker 所为），但 `StartedAt` 会向前更新——这正是你将其与 Docker 重启策略区分开来的依据。若要让服务保持停止状态，请通过 `omnitron infra down` 来停止它（这属于已声明的意图，而不是协调器需要纠正的状态漂移），或者运行一个不受守护进程管理的一次性容器。

### 何时停止重试 {#when-it-stops-trying}

重启失败后会进入指数退避（exponential backoff）：初始为 30 秒，每次翻倍，上限为 15 分钟。针对正在运行但处于**不健康（unhealthy）**状态的容器进行恢复时，也会采用相同的延迟策略，并统计每一次重建尝试——包括创建调用成功但新容器尚未恢复健康的尝试。`starting` 状态、未知健康状态以及成功的创建调用，均不视为已完成恢复。当运行中的容器被观测为 `healthy`（或未声明原生探针），且不存在失败的必需初始化配置时，系统才会清除该退避延迟。退避状态在守护进程的诊断日志中始终可见。

不健康恢复必须同时满足以下所有条件：

- 针对同一完整容器 ID 与同一 `StartedAt` 的、多次已完成且失败的 Docker 探针结果；重复读取同一条缓存结果不会计为另一次失败。
- 自首次有效观测到该不健康容器实例起已过去至少 60 秒，且在该期限到达或之后出现了新的失败。
- 最近一次探针距今不超过 60 秒，且时间戳既不在未来，也不早于当前容器的启动时间。如果原生证据缺失或无效，系统会将容器保留在原位，并记录恢复操作处于等待状态的原因。
- 重试延迟已到期，且在移除前立即执行了一次全新的原生检查。如果容器已恢复健康、已重启或已被替换，则会取消本次移除决策。

Docker 自身的 `restarting` 状态交由其原生重启策略处理。自动健康恢复与常规置备使用同一把按容器粒度加锁的变更锁，且两者都会在移交监控所有权之前先排空。只有同时匹配精确原生 ID 与 Omnitron 分配标签的容器才会被移除。探针命令的输出不会包含在 `healthCheck` 中；该元数据仅包含完成时间和退出码，因此命令输出不会通过这一诊断字段泄露。

后端移交会保留原生失败证据和重试延迟。导入较旧的快照会开启一个新的确认窗口：历史轮询计数无法证明发生了彼此独立的失败。回滚到较旧的后端版本会恢复该版本的恢复策略，而不会保留较新版本的安全保障机制。

若要验证 Docker 的真实探针时间戳和宽限期耗时，请在构建后于 `apps/omnitron` 目录下运行 `node test/runtime/native-health-recovery.mjs dist`。该测试使用缓存的 `alpine:3.24` 镜像启动一个一次性容器，配置为 0.25 CPU、32 MiB 内存，无网络、无端口也无卷。它会观测至少 60 秒的真实失败与恢复过程，随后仅移除其自身的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下过时的环境变量注入。幽灵端点清理器会清理这些残留：

- 仅被已移除应用引用的端点 → 标记为幽灵端点。
- 超过保留窗口期的幽灵端点会从状态存储中删除。
- 除非明确要求，否则不会移除底层的 Docker 容器（运维人员可能希望保留其中的数据）。

## 基础设施中的密钥 {#secrets-in-infrastructure}

通过每个服务的 `secrets` 字段进行声明：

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

冒号前的字符串是模板中使用的逻辑名称；`{ secret: 'X' }` 则指向守护进程加密密钥存储（`omnitron secret set X ...`）中的一个键。密钥**在注入时**解析——绝不会写入磁盘。

## 每个服务的健康检查 {#health-checks-per-service}

健康检查采用单个可辨识的 `{ type, target }` 键值对，而不是一组嵌套的探针块：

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

共有四种探针类型——`http`、`tcp`、`command` 以及 `jsonrpc`（用于 JSON-RPC 2.0 守护进程和 RPC 节点）。基础设施门控利用这些探针来决定何时为依赖应用放行启动门控。

### 有界 JSON-RPC 探针与私有探针账户 {#bounded-jsonrpc-probes}

除非你显式启用 `boundedProbe: true`（显式配置的 `docker.healthCheck` 始终具有最高优先级），否则 JSON-RPC 健康检查会沿用现有的 `CMD-SHELL` 命令与 `containerSpecHash`。切换 `boundedProbe` 会改变不可变的 Docker 健康检查配置，无论开启还是关闭，都需要执行经审查的容器替换（`--infrastructure preserve` 会拒绝规范不匹配的情况）：

- **预算超时与安全的 `curl` 参数：** 要求外层 Docker 的 `timeout >= 2ms`（默认为 `'10s'`）。Omnitron 将总传输时间预算设为 Docker 超时时间的 80%，将连接超时设为其一半且上限为 `2s`（下限为 `1ms`；例如 `10s` → 连接超时 `2s`，`--max-time` 为 `8s`），并运行 `curl -q -sf --globoff --noproxy '*'`（禁用 `.curlrc`、代理以及 URL 通配符展开）。未启用 `requireResult` 时，它会使用 `exec curl ... --output /dev/null` 替换外层 shell。
- **严格的 JSON-RPC 2.0 校验（`requireResult: true`）：** 要求启用 `boundedProbe: true`，且容器内安装有 `curl` 8.4+ 与 `jq`。它会通过 `--max-filesize 65536` 将响应大小限制为 64 KiB，并校验 curl 退出码为 `0`、HTTP 状态码为 `200`，以及响应为单个 JSON-RPC 2.0 对象（`jsonrpc == "2.0"`、`id == "health"`、不含 `error` 字段、`has("result")`、`.result != null`——`false` 和 `0` 均有效——且数值为有限值）。如果缺少 `jq`，探针将判定失败；响应体及解析错误都会被丢弃，以防探针输出泄露。
- **由密钥库置备的探针凭据（`probeNetrcFile` / `probeNetrcAuth`）：** 使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 置备或轮换凭据，该命令会在权限为 `0700` 的目录中写入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（文件权限 `0600`）。在 `docker.volumes` 中以只读方式挂载其**父目录**（`readonly: true`，切勿直接绑定挂载单个文件，因为这会在原子轮换后继续锁定旧的 inode），然后设置 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，并省略内联 `auth`。基于 Cookie 认证的守护进程需要自定义 `command` 或 `docker.healthCheck`。

## API 网关集成 {#api-gateway-integration}

当配置了 `gateway`（预设或自定义）时，Omnitron 会根据你的 `configDir` 以及自动生成的上游映射表实体化生成 OpenResty 配置。这一过程由 `gateway-generator.ts` 完成。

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

这意味着你的应用进程可以更换端口，而运维人员编写的 nginx 配置无需修改——自动生成的上游映射表始终指向当前位置。当路由到本地 Unix 域套接字时，请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 仅在 TCP 上游需要时才会开启条件性的宿主机 TCP 防火墙规则。

## 宿主机持有的公共入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 宿主机，`OmnitronInfra` 会独立于应用栈和守护进程重启，专门持有一个公共 OpenResty 容器。该容器带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略 `omnitron.managed`、项目和栈标签，以确保栈销毁和常规 `infra down` 永远不会选中它。状态和私有的不可变证书快照存储在 `~/.omnitron/host-ingress` 中（备份时应设置严格权限）；发布时使用 `--pull never` 拉取策略（针对由 `@sha256:...` 摘要固定的镜像）、Linux `flock` 锁以及受限的容器资源配额（`1` 个 worker、`1` 核 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

对宿主机执行一次配置（配置完成后设置不可变；控制监听器仅绑定到 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 和 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主机和未知的 TLS SNI 均会被拒绝。

应用通过基于完整 `(project, stack, app)` 所有者元组的比较并交换（CAS）代次发布路由（仅首次发布时 `expectedGeneration: null`；上游地址限定为字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，允许范围为 `1–128 MiB`）：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（所有权、保留端口、Schema、证书 SAN/私钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可变暂存 + 真实执行 `nginx -t`，且不修改 `current`（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布 + 回环代次确认（支持 `preparedOwnerRevision` 和初始旧版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除单个 `(project, stack, app)` 所有者，同时保持其他租户完整不受影响 |
| `omnitron --json infra ingress restore <manifest>` | 在 `expectedGeneration` + `expectedOwnerRevision` 的保护下将单个所有者回滚至 `fromGeneration`，而不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二个租户加入之前，回滚初始序列 1 的旧版源站移交 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚中断的发布或接管日志 |

要在部署期间将单个租户置于维护模式而不干扰其他租户，请保留其域名、TLS 和 `reservedPorts`，并将其 locations 替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。对于从应用自有的宿主机网络源站进行的首次迁移，请在首次 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶证书 DER `certificateSha256` 探针）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下跟踪已验证的前任实例。在撤销原项目的路由后，完整的 `stack stop` 现在可以完成原项目的移除工作：它会验证后续服务代次、活动宿主机代理以及已退役的前任实例身份，同时在未完成的停止过程中阻止自动重建。请参阅 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-INGRESS.md)。

## 存储根目录与批量预留 {#storage-roots-and-batch-reservations}

会不断占用更多本地卷或 MinIO 对象存储的长时间运行作业，可以通过控制器自有的 SQLite 预留机制来协调容量，而无需争抢剩余磁盘空间。使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 保存虚拟机镜像、后端存储和临时（scratch）目录的实例本地文件系统标识（`device` + `inode`）（初始值可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预先设定，持久化存储在 `SavedDaemonConfig.storageRoots` 下，且绝不会在 RPC 守护进程设置中暴露）。

有两个公共子路径暴露了共享的准入和预算辅助工具：

- **`@omnitron-dev/omnitron/storage-batch`** (`runStorageBatch`) — 跨共享设备、单挂载点限制以及 VM/后端/临时根目录预留峰值增长空间（对 `minio-data` 按 `2x` 增长计算），基于最新的观测结果（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`）提交每个批次，并在控制器重启期间保留未完结的凭据。若发生应答丢失，在重新结算或提交之前，请先通过 `OmnitronInfra.storageStatus` 进行对账协调。
- **`@omnitron-dev/omnitron/runtime-space`** (`runtimeReserveBytes`, `minioHeadroom`, `storageMargin`) — 计算每个文件系统的保留空间（容量的 1/64，钳位在 1–8 GiB 之间）以及 MinIO 写入余量（1% 下限加上未知大小分片的 1 GiB 或已知大小分片的 `2x`）。Console 的 **容器 → 检查空间** 和 `omnitron doctor --volumes-only` 读取的正是这些相同的余量。

## 保留的基础设施绑定 {#retained-infrastructure-bindings}

将栈从旧版宿主机自有的基础设施（`postgres`、`minio`、`nominatim`）迁出时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会作为显式托管协议在本地 Unix 套接字上运行，并使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 封装：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 打印用于双向封装的托管方公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 根据精确的声明摘要批准已审核的旧版绑定凭据 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定封装包封装或应用到新的输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销先前已批准的绑定凭据 |

## CLI 接口 {#cli-surface}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 置备所有基础设施 |
| `omnitron infra down` | 按观测到的 Docker ID 停止并移除自有的独立容器。其卷会被保留。旧版 `--volumes` 标志会返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 查看本地宿主机清单或所选栈的已观测容器与配置 |
| `omnitron infra logs [service] [-f] [-n N]` | 跟踪容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端或执行一次 SQL。该命令返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端或在所选数据库中执行一条 Redis 命令。 |
| `omnitron infra migrate [app] [--dry-run]` | 按依赖顺序解析并运行工作区包迁移脚本。使用 `--dry-run` 可检查涉及的包。 |
| `omnitron infra reset --yes` | 重建自有的独立容器并复用其现有卷。 |

当同一台宿主机上有多个栈拥有相同服务时，请显式选择所属栈。CLI 会匹配项目和栈标签，并按 ID 打开检视到的容器。如果缺少作用域内的应用数据库，命令将以错误结束。对于远程栈，请在其所在节点上打开终端并在那里运行命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 症状 | 原因 | 修复方法 |
| ------- | ----- | --- |
| 应用卡在“waiting for infrastructure” | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个栈竞争同一端口 | 在栈设置中使用 `portOffsets` |
| 协调器不断重建容器 | 镜像已变更但缓存过期 | 运行 `docker pull` 或 `omnitron infra reset` |
| 应用中出现幽灵环境变量 | 旧的服务声明未清理 | 幽灵清理器会自动处理；在保留窗口期过后重新运行 |
| 健康检查通过但应用无法连接 | 网络防火墙或 Docker 网络不匹配 | 验证容器是否处于正确的网络中；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的核心目的就是注入该变量。请直接读取 `process.env.DATABASE_URL`。
- **在核心服务上跳过 `critical: true`。** 如果不设置，应用会在数据库就绪前启动并严重崩溃。默认值为 `true`，请保持该默认值。
- **在开发和预发布环境之间共享 `redis` 实例却不设置数据库偏移量。** 键空间会发生冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **使用容器重置来清空数据库。** 重置会保留命名卷。请使用数据库自身经过审核的维护流程来更改其内容。
- **将密钥作为字面量嵌入环境变量模板。** 请使用 `${secret:X}` 模板；守护进程会在注入时解密。
- **绕过解析器手写 Docker compose。** 与 `omnitron.config.ts` 产生漂移会导致协调器反复震荡。

## 置备前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **栈 → 诊断**。这是一项观测操作，而不是应用钩子的试运行（dry-run）。它使用与置备相同的解析器来解析本地基础设施计划，且不会预留端口或注册新的所有者。

即使显式覆盖了端口或凭据，自动推断出的数据库和存储桶需求仍会保留。针对同一容器的冲突声明会直接拒绝该计划，而不是静默采用第一个应用的规范。无效的服务预设会导致解析失败，而不会回退到其他旧版计划。有关覆盖范围请参阅 [Console 就绪报告](./console.md#stacks)，有关自动化用法请参阅 [CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — `infrastructure: { ... }` 的所在位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服务参考](./services-reference.md) — `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) — 本部分在整体架构中的位置
