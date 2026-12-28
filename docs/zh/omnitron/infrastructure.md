---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "Postgres / Redis / S3 及自定义容器的声明式供应。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "e480dc93dd20f4b7"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用声明自身所需的资源（例如 Postgres 数据库、Redis 实例、自定义区块链守护进程等任意服务）。所属栈会自动供应缺失的服务，解析连接参数，并在应用启动时注入这些参数。节点分配（node allocation）或外部托管栈则直接使用显式连接配置，而不会重复供应这些服务。

可通过[拓扑工作区](./topology.md)查看服务部署位置与绑定关系。跨节点修复、资源感知调度与数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅供应容器本身并不提供这些保障。

以下内容基于 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排器服务
- `service-resolver.ts` — 为每个栈选择合适的提供程序（provider）
- `container-runtime.ts` — Docker 提供程序
- `stack-infra-manager.ts` — 单栈生命周期管理
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — 模式校验
- `host-ingress.service.ts` — 共享主机入口生命周期管理
- `host-ingress-config.ts` — 主机网关配置
- `infrastructure-gate.ts` — 就绪屏障（在依赖健康前阻塞应用启动）
- `phantom-endpoint-janitor.ts` — 清理失效解析记录
- `presets/` — 内置预设（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供程序运行时契约
- `types.ts` — 公共类型
:::

## 两层声明 {#two-layers-of-declaration}

| 层级 | 声明内容 | 位置 |
| ---- | -------- | ---- |
| **生态层（Ecosystem）** | 整个项目中有哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用层（App）** | 当前特定应用需要什么 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在 5432 端口运行 Postgres，并包含这些数据库”；应用层声明“我需要通过这些环境变量访问 `main` 数据库”。解析器（resolver）负责将两者关联起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现回答的是应用需要什么，但并不意味着每个节点都有权限供应这些依赖或执行其迁移。栈的 `infrastructureOwnership` 字段用于声明这一职责归属：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 栈将发现的需求与基础设施声明合并，负责供应服务并管理其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接配置启动应用；其 `managedOrigin` 用于标识源项目与源栈 |
| `external` | 栈针对显式配置的现有服务启动应用；由外部运维方负责供应与迁移 |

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

控制器仍对源栈的基础设施负责。重启其节点分配时，绝不能将应用需求重新解释为新的 `sample/deployed` 容器、替换为默认的数据库/Redis 端点，或重新执行迁移。生成的分配会保留已解析的应用配置及其显式源绑定。该机制约束 Omnitron 的供应与迁移阶段；由应用自身管理的启动钩子仍遵循应用自己的配置，且必须遵守相同的所有权策略。

非自有模式（non-owning modes）仅适用于本地应用分配，不适用于控制器的远程/集群栈。此类模式会拒绝栈级基础设施声明和 `serviceOverrides`，并忽略属于其他栈的生态默认配置；请显式提供应用连接信息。当仅部分依赖为外部服务时，拥有所有权的栈仍可使用按服务粒度的外部覆盖（per-service external overrides）。所有权诊断信息会将此类情况与 Docker 守护进程不可用区分开来。在通过适当检查验证端点可达性、凭据和模式（schema）之前，外部服务的就绪状态始终为**未知（unknown）**；跳过供应并不代表数据库已就绪。

当栈变为非自有模式时，所有权刷新可以释放已过时的进程内监控器。它不会停止或移除容器、修改数据卷或执行迁移。带有 `managedOrigin` 但缺少显式所有权模式的旧版分配会执行失败关闭（fail closed），直到完成迁移。较早的未绑定生成配置无法仅凭名称识别，它需要经过审计的源绑定与兼容的运行时。新的生成器不会追溯修复已在运行的节点。

使用 `--keep-infrastructure` 执行维护性停止时，还会保留一份持久化的保留策略（preservation policy）。经过审查的保留启动会重新检查现有的原生资源，而不会重新供应或重新执行初始化与迁移。普通启动和自启动无法绕过该策略。在恢复保留的发布版本时，请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅在确实需要相应变更时，才选择单独审查的对账（reconciliation）流程。

## 就绪状态包含必需的服务初始化 {#readiness-includes-required-service-setup}

运行中的容器、成功的原生健康检查探针，以及已完成的服务初始化是三件不同的事实。Omnitron 会分别保留这三项状态。带有 `postProvision` 的预设必须成功完成初始化，基础设施才会进入就绪状态。例如 PostgreSQL 数据库创建及所需扩展安装，以及 MinIO 存储桶创建并禁用匿名访问，均属于必需的初始化步骤。部分成功不会使栈报告为就绪；诊断信息会指出失败的声明。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 可查看初始化状态及原因。Console 在“容器（Containers）”和栈基础设施视图中也会显示相同的证据信息。Docker 健康状态列仍显示原生探针结果，因此在初始化失败的情况下，该列仍可能显示 `healthy`。`pending` 表示初始化尚未完成，`ready` 确认当前观测到的容器世代已完成初始化，而 `failed` 则附带失败原因。缺少初始化观测记录意味着**未经验证（not verified）**；较旧的守护进程或仅原生列表无法证明初始化成功。当本地守护进程不可用时，未指定范围的 `infra status` 会标注仅来自原生层的数据。

不带 `--stack` 时，资产清单覆盖当前机器。指定 `--stack example/dev` 时，控制器会解析公开的项目和栈，然后根据已注册的所有权标签筛选本地容器。对于远程或集群栈，结果来自其各个节点。报告零个服务的节点会与未上报清单的节点区分标识。若各节点覆盖不完整，命令将返回非零退出码，并保留已响应节点的记录。如果控制器无法解析请求的栈，命令会报告失败。

只要原生健康状态允许，失败的初始化会在有界退避（bounded backoff）下进行重试。这不会重启原本健康的容器。新的容器标识、重启时间或变更后的初始化声明都会使此前的确认失效。后端交接会保留观测记录；原生轮询不会抹除失败的初始化状态。回滚到较旧的后端后，旧后端不会强制执行这些新的初始化诊断检查。

自定义预设钩子必须具备幂等性，并在任何必需步骤失败时抛出异常。所选镜像中必须包含所需的 PostgreSQL 扩展。即使存储桶是由旧版配置创建的，MinIO 初始化重试也会将其权限恢复为 `anonymous=none`。初始化错误使用 Titan 诊断，并在截断文本前对已知服务凭据进行脱敏。基础设施就绪结果并不代表应用模式迁移、外部服务或端到端应用健康检查已通过；这些均有各自独立的检查机制。

原生回归测试 `node test/runtime/preset-readiness.mjs dist`（在构建后于 `apps/omnitron` 目录执行）需要本地已缓存的 PostgreSQL 和 MinIO 预设镜像。它只会创建无网络、无发布端口、CPU/内存受限且基于内存存储数据的私有容器，并在测试结束后精确清理这些容器。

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
- **完整需求** — 直接提供 `IServiceRequirement` 对象，用于自定义服务。

### 内置预设 {#built-in-presets}

| 预设 | 类型 | 默认端口 | 说明 |
| ---- | ---- | -------- | ---- |
| `postgres` | database | `5432` | 可配置扩展、数据库、版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 策略 |
| `minio` | storage | `9000` (API)、`9001` (控制台) | 存储桶、配额、公开/私有访问控制 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持热重载 Lua |
| `tor` | daemon | 可配置 | 支持隐藏服务（Hidden Service） |

预设带有版本控制：升级 omnitron 版本可能会变更预设默认值，但每个项目都会固定自身的生态配置。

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

为保持向后兼容，旧版结构仍然可用，但统一的 `services: { ... }` 映射才是今后标准的规范形式。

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

解析器会将其与生态层声明合并，并生成按应用划分的环境变量注入配置。

### 布尔值简写 {#shorthand-booleans}

| 声明 | 效果 |
| ---- | ---- |
| `"database": true` | 在共享 Postgres 中为该应用自动创建一个数据库；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持多种替代方言；目前仅内置提供 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 使用共享 MinIO 上的默认存储桶（除非通过 `image` / `docker.image` 固定镜像，否则基于内置 MinIO Dockerfile 构建） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 创建带配额的命名存储桶 |

TypeScript 接口中保留了 `database.dedicated` 和 `redis.dedicated` 以备未来兼容，但解析器**不会读取**这两个字段——同一栈中的所有应用共享一个 PostgreSQL 容器（各自独立的数据库）和一个 Redis 容器（各自独立的 DB 索引）。当某个应用需要完全隔离的服务器时，请使用独立的栈或显式配置 `serviceOverrides.external` 主机。

### 自定义基础设施 {#custom-infrastructure}

对于需要超出内置预设范围的基础设施的应用，可在 `infrastructure: { <name>: {...} }` 下声明完整的 `IServiceRequirement`。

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

### 环境变量模板化 {#env-variable-templating}

`env` 的值支持三种模板占位符：

| 模板 | 解析结果 |
| ---- | -------- |
| `${host}` | 供应器解析出的主机名 / IP |
| `${port:<name>}` | 指定名称端口解析出的端口号 |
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

应用在启动时会收到字面量环境变量 `SEARCH_URL=http://localhost:9200` 和 `SEARCH_API_KEY=<decrypted value>`。

### 网络模式 {#network-modes}

`networkMode` 允许同一份声明在不同环境下采用不同的供应方式：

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

在栈级或通过环境变量设置 `networkMode`，解析器会选择匹配的变体配置。

## 供应流程 {#provisioning-flow}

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

**基础设施门控**（`infrastructure-gate.ts`）会阻塞应用启动，直到所有 `critical: true` 的服务均处于健康状态。非关键服务则采用尽力而为（best-effort）策略。

## 栈级覆盖 {#stack-level-overrides}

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

- `external: { host, ports }` — 禁用自动供应，改为指向现有服务器。
- `docker: { ... }` — 覆盖 Docker 配置。
- `bareMetal: { ... }` — 覆盖裸金属配置。
- `disabled: true` — 为该栈完全跳过此服务。

覆盖配置也可以按应用作用域指定，使用 `<appName>/<serviceName>` 键名即可：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 堆栈的默认选择。该提供程序会执行以下操作：

1. 拉取镜像（如果本地不存在）。
2. 如果容器网络缺失，则创建该网络。
3. 使用声明的端口 / 卷 / 环境变量启动容器。
4. 轮询 Docker 的健康检查，直到健康（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期受到持续调谐——提供程序会定期验证已声明的服务是否与正在运行的容器一致。发生漂移的容器会被重启；孤立的容器会被移除。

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

请注意，`volumes` 是一个**映射表**（`name → path | spec`），而不是数组，并且容器环境变量字段是 `environment`（而非 `env`）。这里没有 `privileged` / `capabilities` 字段。

### 容器资源限制 {#container-resource-limits}

`docker.resources` 通过同一个分配器应用于服务容器和 Docker 应用：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

内存大小使用 Docker 的二进制单位。正数 RAM 限制或预留值必须至少为 6 MiB；预留值不能超过非零的硬限制。预留值是一个软目标，而非硬上限。内存或 CPU 为零时会移除相应限制；它不会配置交换空间（swap）。CPU 值必须是有限的非负数，且能够以纳核（nano CPU）精确表示。共享内存大小为零时会选用 Docker 的默认值。当存在顶层 `docker.shmSize` 时，它会覆盖 `docker.resources.shmSize`。

验证会在创建网络、卷或容器之前运行。创建之后，Omnitron 会检查实际的 Docker `HostConfig`，包括 CPU 配额覆盖设置；仅凭期望规格标签并不足以证明限制已生效。同样的观测结果也会参与基础设施调谐和交接（handoff）接管过程。

**现有部署：** 早期版本可能会保留资源声明而未将其传递给 Docker。如今调谐过程会将这些容器（包括有状态服务）报告为需要重建。请在维护窗口之前检查执行计划、命名卷、镜像固定版本（pin）以及实际限制。后端交接必须拒绝不匹配的基础设施，而不是静默接受；当需要重建时，预期会产生替换后的容器 ID。现有命名卷会被复用，但替换容器会中断服务。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷按需创建，并在容器重启后继续保留。绑定挂载（bind mount）会原样读取宿主机路径。

## 裸机提供程序 {#bare-metal-provider}

对于 `prod` 堆栈（或任何不希望使用 Docker 的场景），可以声明裸机置备提示（provisioning hints）。这些配置会告诉 Omnitron 如何在目标宿主机上安装 / 定位 / 验证该服务：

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

对于不由您管理的外部宿主机，建议优先在堆栈的 `serviceOverride` 中使用 `external: { host, ports }`（见下文）——这会禁用置备流程，仅建立连接。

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

此处没有服务发现层（没有 `consul` / `k8s` 提供程序）——裸机配置描述的是安装方式和磁盘上的目录结构。实时的外部端点通过 `serviceOverrides.external` 进行连接。

### 跟踪宿主机软件包 {#tracking-host-packages}

在使用宿主机依赖项的裸机变体下声明这些依赖。例如，使用系统 Tor 代理的服务可以跟踪宿主机发行版的稳定版软件源：

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 软件源会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上使用限定作用域的 `Signed-By` 密钥对其进行配置。如果未指定软件源，则会由宿主机的 APT 策略选择候选版本。诸如 `Requires=tor@default.service` 的 systemd 依赖项用于对服务进行排序，不包含软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引，并报告已安装版本、候选版本、软件包锁定（hold）状态以及源不匹配情况。管理员可以在 Console 中的 **Stacks → Diagnose → Inspect hosts** 下查看相同的证据。堆栈置备在解析版本之前，会在一个无特权的私有 `0700` APT 状态目录中刷新软件包列表。预览结果会列出所有新增的传递依赖项。置备过程会再次检查所选结果，并拒绝任何移除、降级、对其他已安装软件包的更改或依赖集合变更。软件包维护者脚本可能会重启服务，因此请在维护窗口内审核在线升级。软件包检查会在检查（inspection）和置备阶段运行。如果您需要在两次部署之间进行更新，请在宿主机上配置计划补丁维护。

对于以经过验证的归档文件（而非发行版软件包）分发的裸机服务，请声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构划分的 `archives[arch]`，其中包含 `url`、`sha256` 和可选的 `directory`）。置备过程会使用宿主机的 Python 3.9+ 验证器校验归档文件摘要，并将可执行文件解压到 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker 的 `tor` 预设具有独立的软件包生命周期。其 Alpine 3.24 入口点会在启动时从稳定分支解析 Tor，即使容器中已经安装了软件包也是如此。正在运行的进程在重启前会保留当前二进制文件。请分别检查系统代理和洋葱网关。

## 容器状态 {#container-state}

`OmnitronInfra` RPC 服务对外暴露：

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

`omnitron infra status` / `omnitron infra ps` 会输出上述信息。

仅当容器处于 `running` 状态时，健康状态才是当前的 Docker 探针结果。已停止、已暂停或正在重启的容器会报告其生命周期状态以及 `health: none`；Docker 在上一次运行中保存的探针结果不会被复用作当前判定。退出失败、OOM 终止及其原因仍会在 `error` 中提供。CLI、Console 和拓扑视图均使用同一份观测读数。

## 调谐循环 {#reconcile-loop}

守护进程内部运行着一个周期性调谐器：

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

调谐器每 30 秒运行一次，此外也可按需触发（`omnitron infra up` / `infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

重新读取项目配置后，启动其已停止或失败的堆栈会重新解析当前的基础设施声明。本地管理器和接收节点都会通过同一条置备路径应用此执行计划。现有观察器（observer）会被复用；其首次声明并不是永久缓存。启动一个已经在运行的堆栈仍保持幂等性，不会部署配置变更。

镜像、环境变量、挂载、命令或原生健康检查发生变更时，会走正常的规格调谐流程。只有受影响的容器会被重建；未变更的服务将保留其原生身份标识。命名卷会保留在原地。即使容器规格未发生变化，更改数据库或存储桶设置也会使先前的就绪结果失效，且必需的初始化配置必须再次成功执行。容器替换可能会中断受影响的服务：请在应用变更后的声明之前规划好该中断，并验证数据/模式（schema）兼容性。

在替换先前的定义之前，会先完成完整候选项的解析。早前的健康扫描、原生调谐和端点清理操作会先排空完成。并发进行的置备、停止、所有权刷新或后端交接无法静默确认针对同一堆栈的冲突操作。失败的重试会保留观察器及已接受的期望状态，以便于诊断和重试。无效的解析结果会完整保留先前的定义。

移除声明会释放其观察器；但**不会**删除该容器或其数据。对于堆栈拥有的资源，显式移除仍然需要通过常规的受审停止路径。仅限监控的所有权刷新也保持独立：它不能更改保留容器的规格。

构建完成后，从 `apps/omnitron` 运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可验证原生重新配置、幂等重试以及带保留卷哨兵的受审停止/启动。该测试夹具使用两个基于缓存 `alpine:3.24` 镜像的隔离容器，不发布任何端口，并在验证完成后仅移除其自身的容器和临时卷。

### 被停止的容器会重新启动 {#a-container-you-stopped-comes-back}

这是运维人员最先遇到的分支情况，而且很容易被误认为是其他问题。**已声明的服务只要未处于运行状态，就会在下一个周期内被重新启动**——在您执行停止操作后最多 30 秒内，`docker stop` 看起来就像被撤销了一样。守护进程会记录日志 `Service not running — auto-restarting`。

在您尝试针对基础设施复现故障之前，了解这一点很有帮助：`docker stop sample-dev-redis` 只会持续到下一次调谐周期，而不会让服务保持停止状态。容器自身的 `RestartCount` 会保持为 `0`（说明不是 Docker 重启的），而 `StartedAt` 会发生变化，这正是区分它与 Docker 重启策略的方式。若要让服务保持停止状态，请通过 `omnitron infra down` 停止它（这是已声明的意图，而非调谐器需要纠正的漂移），或者运行一个不由守护进程管理的一次性容器。

### 何时停止重试 {#when-it-stops-trying}

重启失败会进入指数退避：从 30 秒开始，每次翻倍，上限为 15 分钟。针对正在运行的**不健康（unhealthy）**容器的恢复机制使用相同的延迟，并会计入每一次重建尝试，包括创建调用成功但新容器尚未变为健康状态的情况。`starting`、未知健康状态以及成功的创建调用都不代表恢复完成。当正在运行的容器被观测为 `healthy`（或未声明原生探针），且没有失败的必需初始化配置时，该延迟会被清除。退避状态在守护进程的诊断日志中持续可见。

不健康恢复需要同时满足以下所有条件：

- 针对同一完整容器 ID 和 `StartedAt` 出现了不同的已完成且失败的 Docker 探针结果；重复读取一次缓存结果不会计为另一次失败。
- 自首次有效观测到该不健康容器实例起已过去至少 60 秒，且在截止时间点或之后出现了新的失败。
- 最近一次探针距今不超过 60 秒，且时间戳不晚于当前时间、也不早于当前容器的启动时间。缺失或无效的原生证据会让容器保持原状，并记录等待恢复的原因。
- 在移除前紧接着出现已到期的重试延迟以及一次最新的原生检查。已恢复、已重启或已被替换的容器会取消该移除决策。

Docker 自身的 `restarting` 状态交由其原生重启策略处理。自动健康恢复和常规置备使用同一个单容器变更锁，且两者都会在监控所有权交接前排空。只有完全匹配且带有相符 Omnitron 分配标签的原生 ID 才能被移除。`healthCheck` 中不会包含探针命令输出；该元数据仅包含完成时间和退出码，因此命令输出不会通过此诊断字段泄露。

后端交接会保留原生失败证据和重试延迟。导入较旧的快照会开启一个新的确认窗口：历史轮询计数无法证明不同的失败次数。回滚到较旧的后端会恢复该版本的恢复策略，而不会保留新版本的安全保障。

要验证 Docker 的真实探针时间戳和已过宽限期，请在构建后从 `apps/omnitron` 运行 `node test/runtime/native-health-recovery.mjs dist`。它会在一个分配了 0.25 CPU、32 MiB 内存且无网络、无端口、无卷的一次性容器中使用缓存的 `alpine:3.24` 镜像。它会持续观测实际失败和恢复过程至少 60 秒，随后仅移除其自身的容器。

## 幻象端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下陈旧的环境变量注入项。幻象清理器（phantom janitor）会清扫这些残留项：

- 仅被已移除应用引用的端点 → 标记为幻象（phantom）。
- 超过保留窗口的幻象端点会从状态存储中删除。
- 除非显式要求，否则底层的 Docker 容器不会被移除（运维人员可能希望保留数据）。

## 基础设施中的密钥 {#secrets-in-infrastructure}

通过每个服务的 `secrets` 进行声明：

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

`:` 前面的字符串是模板中使用的逻辑名称；`{ secret: 'X' }` 指向守护进程加密密钥存储（`omnitron secret set X ...`）中的键。密钥**在注入时**进行解析——绝不会写入磁盘。

## 按服务配置健康检查 {#health-checks-per-service}

健康检查是一个单一的判别式 `{ type, target }` 键值对，而非一组嵌套的探测块：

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

支持四种探测类型：`http`、`tcp`、`command` 以及 `jsonrpc`（最后一种用于区块链守护进程）。基础设施门控使用这些探测结果来决定何时为依赖该服务的应用程序放行启动门控。

## API 网关集成 {#api-gateway-integration}

当配置了 `gateway`（预设或自定义）时，Omnitron 会根据你的 `configDir` 以及自动生成的上游映射表来生成 OpenResty 配置。这一过程由 `gateway-generator.ts` 完成。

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

这意味着即使你的应用进程更换了端口，运维人员编写的 nginx 配置也无需修改——生成的上游映射表始终指向当前位置。当路由至本地 Unix 域套接字时，请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 仅在 TCP 上游需要时才开启条件性的宿主机 TCP 防火墙规则。

## 宿主机托管的公共入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 宿主机，`OmnitronInfra` 独立于应用栈和守护进程重启，单独管理一个公共 OpenResty 容器。该容器带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略了 `omnitron.managed`、项目和栈标签，以确保栈销毁和常规 `infra down` 操作永远不会选中它。状态信息与私密不可变证书快照存放在 `~/.omnitron/host-ingress`（备份时需采用严格权限限制）；发布操作针对通过 `@sha256:...` 摘要固定的镜像使用 `--pull never`、Linux `flock` 锁以及受限的容器资源配额（`1` 个 worker、`1` 个 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

宿主机只需配置一次（配置完成后设置即不可变；控制监听器仅绑定至 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 和 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主机名和未知的 TLS SNI 均会被拒绝。

应用程序通过以完整 `(project, stack, app)` 所有者元组为键的比较并交换（compare-and-swap）代次来发布路由（仅首次发布时 `expectedGeneration: null`；上游地址限定为字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，允许范围为 `1–128 MiB`）：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（所有权、保留端口、Schema、证书 SAN/密钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可变暂存 + 执行真实的 `nginx -t` 校验，但不修改 `current`（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布 + 环回代次确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除单个 `(project, stack, app)` 所有者，同时保持其他租户不受影响 |
| `omnitron --json infra ingress restore <manifest>` | 在 `expectedGeneration` + `expectedOwnerRevision` 保护下将单个所有者回滚至 `fromGeneration`，且不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在第二个租户加入前，回滚初始序号为 1 的遗留源站交接 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚中断的发布或接管日志 |

如需在部署期间在不干扰其他租户的情况下将单个租户置于维护模式，请保留其域名、TLS 和 `reservedPorts`，并将其 locations 替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要从应用自有的宿主机网络源站进行初始迁移，请在首次 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶子 DER `certificateSha256` 探测）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下跟踪经过验证的前任容器。参见 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-INGRESS.md)。

## 保留的基础设施绑定 {#retained-infrastructure-bindings}

当将栈从遗留的宿主机托管基础设施（`postgres`、`minio`、`nominatim`）迁出时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会通过本地 Unix 套接字作为显式托管协议运行，并使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 封装：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 输出用于双向封装的托管方公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 针对精确的声明摘要批准经审核的遗留绑定凭据 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定封装包密封或应用到新的输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销先前批准的绑定凭据 |

## CLI 接口 {#cli-surface}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 置备所有基础设施 |
| `omnitron infra down` | 根据观察到的 Docker ID 停止并移除自管独立容器。其数据卷会保留。旧版 `--volumes` 标志会返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 查看本地宿主机资源清单或所选栈中观察到的容器及配置 |
| `omnitron infra logs [service] [-f] [-n N]` | 实时跟踪容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端或执行单次 SQL。该命令会返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端或在指定数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--dry-run]` | 按依赖顺序解析并运行工作区包的迁移脚本。使用 `--dry-run` 可预览相关包。 |
| `omnitron infra reset --yes` | 重建自管独立容器并复用其现有数据卷。 |

当同一台宿主机上的多个栈拥有相同服务时，请显式指定所属栈。CLI 会匹配项目和栈标签，并按 ID 打开检视的容器。若缺少限定作用域的应用数据库，命令将以错误终止。对于远程栈，请在其所在节点上打开终端并执行该命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 症状 | 原因 | 解决方法 |
| ------- | ----- | --- |
| 应用卡在 "waiting for infrastructure" | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个栈竞争同一端口 | 在栈设置中使用 `portOffsets` |
| 协调器不断重建容器 | 镜像已变更但缓存过时 | 运行 `docker pull` 或 `omnitron infra reset` |
| 应用中存在幽灵环境变量 | 旧服务声明未清理 | 幽灵清理器会自动处理；在保留窗口期结束后重试 |
| 健康检查通过但应用无法连接 | 网络防火墙 / Docker 网络不匹配 | 验证容器处于正确的网络中；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的核心目的就是注入该变量。请读取 `process.env.DATABASE_URL`。
- **在关键服务上省略 `critical: true`。** 若没有该配置，应用会在数据库就绪前启动并直接崩溃。默认值为 `true`，请保持不变。
- **在开发环境与预发布环境之间共享 `redis` 实例却不设置数据库偏移量。** 键空间会发生冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **使用容器重置来清空数据库。** 重置操作会保留命名卷。请使用数据库自身经过审核的维护流程来更改其内容。
- **将密钥作为字面量嵌入环境变量模板中。** 请使用 `${secret:X}` 模板；守护进程会在注入时解密。
- **绕过解析器手动编写 Docker Compose。** 与 `omnitron.config.ts` 产生配置漂移会导致协调器反复震荡。

## 置备前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。这仅是一项观测检查，并非应用钩子的试运行。它使用与置备相同的解析器来解析本地基础设施计划，但不会预留端口或注册新的所有者。

自动推断的数据库和存储桶需求在显式端口或凭据覆盖下依然保留。同一容器若存在冲突声明，解析器会直接拒绝该计划，而不会静默采用第一个应用的规范。无效的服务预设会导致解析失败，而不会回退到其他遗留计划。覆盖范围详见[控制台就绪报告](./console.md#stacks)，自动化相关内容详见 [CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) —— `infrastructure: { ... }` 所在位置
- [CLI](./cli.md#infrastructure) —— `omnitron infra ...`
- [服务参考](./services-reference.md) —— `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) —— 该子系统在整体架构中的位置
