---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "Postgres / Redis / S3 及自定义容器的声明式编排。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "91d608ed3c01e882"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用声明自身所需资源（Postgres 数据库、Redis 实例、自定义区块链守护进程等任意服务），所属堆栈负责编排缺失的服务、解析连接参数，并在应用启动时注入这些参数。节点分配或外部托管堆栈则直接使用显式连接配置，而不会重复编排这些服务。

请使用[拓扑工作区](./topology.md)查看服务放置位置与绑定关系。跨节点修复、资源感知放置及数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅编排容器本身并不具备这些保障能力。

已对照 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排器服务
- `service-resolver.ts` — 按堆栈选择对应的提供程序
- `container-runtime.ts` — Docker 提供程序
- `stack-infra-manager.ts` — 按堆栈管理的生命周期
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — Schema 校验
- `host-ingress.service.ts` — 共享宿主机入口生命周期
- `host-ingress-config.ts` — 宿主机网关配置
- `infrastructure-gate.ts` — 就绪屏障（在依赖健康前阻塞应用启动）
- `phantom-endpoint-janitor.ts` — 清理失效的解析记录
- `presets/` — 内置预设（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供程序运行时契约
- `types.ts` — 公共类型
:::

## 两层声明 {#two-layers-of-declaration}

| 层级 | 声明内容 | 位置 |
| ----- | ---------------- | ----- |
| **生态（Ecosystem）** | 整个项目存在哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用（App）** | 当前特定应用需要什么服务 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在 5432 端口运行 Postgres 并包含这些数据库”；应用层声明“我需要通过这些环境变量访问 `main` 数据库”。解析器负责将这两层关联起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现回答了“应用需要什么”，但并不会授予每个节点编排该依赖或运行其迁移的权限。堆栈的 `infrastructureOwnership` 用于声明这一职责归属：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 堆栈将发现的需求与基础设施声明合并，编排服务并负责执行其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接配置启动应用；其 `managedOrigin` 用于标识源项目/堆栈 |
| `external` | 堆栈基于显式配置的现有服务启动应用；由外部运维人员负责服务编排与迁移 |

生成的节点分配同时包含这两个字段：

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

控制器仍负责源堆栈的基础设施。重启其节点分配时，不得将应用需求重新解释为新的 `sample/deployed` 容器、替换默认数据库/Redis 端点或重新执行迁移。生成的节点分配会保留已解析的应用配置及其显式源绑定。该规则约束 Omnitron 的编排与迁移阶段；应用自有的启动钩子仍遵循应用自身配置，且必须遵守相同的所有权策略。

非所有权模式仅适用于本地应用分配，不适用于控制器的远程/集群堆栈。这些模式会拒绝堆栈级基础设施声明与 `serviceOverrides`，并忽略属于其他堆栈的生态默认配置；请显式提供应用连接信息。当仅部分依赖为外部服务时，拥有所有权的堆栈仍可使用单服务级别的外部覆盖配置。所有权诊断能够将此类情况与 Docker 守护进程不可用区分开来。在通过适当检查验证端点可达性、凭据与 Schema 之前，外部服务的就绪状态仍为**未知**；跳过编排并不能证明数据库已就绪。

当堆栈变为非所有权模式时，所有权刷新可以释放不再需要的进程内监控器，但不会停止或移除容器、更改卷或运行迁移。包含 `managedOrigin` 但缺少显式所有权模式的旧版分配会执行失败关闭，直至完成迁移。较早的未绑定生成配置无法仅凭名称识别；它需要经过审计的源绑定及兼容的运行时。新的生成器不会追溯修复已在运行的节点。

使用 `--keep-infrastructure` 执行维护停止时，同样会保留持久的保留策略。经审查的保留启动会重新检查现有的原生资源，而不会重新编排或重新运行初始化与迁移。普通启动和自启动无法绕过该策略。恢复保留的发布版本时，请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅当明确需要这些变更时，才选择单独审查的对账流程。

## 就绪状态包含必需的服务初始化 {#readiness-includes-required-service-setup}

运行中的容器、成功的原生健康探测以及已完成的服务初始化是三个独立的事实，Omnitron 会分别保留这三项状态。带有 `postProvision` 的预设必须成功完成初始化，基础设施才能进入就绪状态。PostgreSQL 数据库创建与必需扩展安装，以及关闭匿名访问的 MinIO 存储桶创建，均属于必需的初始化步骤。部分成功不允许堆栈报告为就绪；诊断信息会指出失败的声明项。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 查看初始化状态与原因。Console 会在 Containers 和堆栈基础设施视图中展示相同证据。Docker 健康状态列仍显示原生探测结果；即使初始化失败，该列也可能显示为 `healthy`。`pending` 表示初始化尚未完成，`ready` 确认当前观测到的容器代次已完成初始化，`failed` 则会附带失败原因。缺少初始化观测记录视为**未验证**；较旧的守护进程或仅原生列表无法证明初始化已成功。当本地守护进程不可用时，不带作用域的 `infra status` 会标明仅包含原生数据。

不带 `--stack` 时，资产清单覆盖当前机器。指定 `--stack example/dev` 时，控制器会解析公开的项目与堆栈，随后按已注册的所有权标签筛选本地容器。对于远程或集群堆栈，结果来自其各个节点。报告零个服务的节点会与未报告资产清单的节点区分标识。各节点覆盖不完整时命令将返回非零退出码，并保留已响应节点的记录行。若控制器无法解析所请求的堆栈，命令将报告失败。

失败的初始化会在原生健康状态允许的情况下，以有界退避策略进行重试。该操作不会重启原本健康的容器。新的容器标识、重启时间或变更后的初始化声明会使先前的确认失效。后端交接会保留观测记录；原生轮询无法抹除失败的初始化状态。回滚后，较早版本的后端不会强制执行这些新的初始化诊断。

自定义预设钩子必须具有幂等性，并在任何必需步骤失败时抛出异常。所选镜像中必须包含所需的 PostgreSQL 扩展。MinIO 初始化重试甚至会为旧版配置创建的存储桶恢复 `anonymous=none` 设置。初始化错误使用 Titan 诊断机制，并在截断文本前脱敏已知的服务凭据。基础设施就绪结果并不保证应用 Schema 迁移、外部服务或端到端应用健康状态已通过；这些均有各自的独立检查。

原生回归测试 `node test/runtime/preset-readiness.mjs dist`（构建后在 `apps/omnitron` 目录下运行）需要本地已缓存 PostgreSQL 和 MinIO 预设镜像。该测试仅创建无网络、无公开端口、受 CPU/内存限制且使用内存存储数据的私有容器，并在测试结束后精确清理这些容器。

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
- **完整需求** — 直接为自定义服务提供 `IServiceRequirement` 对象。

### 内置预设 {#built-in-presets}

| 预设 | 类型 | 默认端口 | 说明 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可配置扩展、数据库和版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 策略 |
| `minio` | storage | `9000` (API)、`9001` (控制台) | 存储桶、配额、公开/私有权限 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持 Lua 热重载 |
| `tor` | daemon | 可配置 | 支持隐藏服务 |

预设带有版本控制：升级 omnitron 版本可能会改变预设默认值，但每个项目都会固定自身的生态配置。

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

旧版结构仍可用于向后兼容，但今后统一使用 `services: { ... }` 映射作为标准形式。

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

解析器会将其与生态级声明合并，并生成每个应用所需的环境变量注入配置。

### 布尔简写 {#shorthand-booleans}

| 声明 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共享 Postgres 中为该应用自动创建一个数据库；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持其他方言，但目前仅内置 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 在共享 MinIO 上使用默认存储桶（由随附的 MinIO Dockerfile 构建，除非通过 `image` / `docker.image` 指定版本） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的命名存储桶 |

TypeScript 接口中保留了 `database.dedicated` 和 `redis.dedicated` 以实现未来兼容，但解析器**不会读取**它们——同一堆栈中的每个应用共享一个 PostgreSQL 容器（各自拥有独立数据库）和一个 Redis 容器（各自拥有独立 DB 索引）。当应用需要完全隔离的服务器时，请使用独立堆栈或显式配置 `serviceOverrides.external` 主机。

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

### 环境变量模板化 {#env-variable-templating}

`env` 值支持三种模板占位符：

| 模板 | 解析结果 |
| -------- | ----------- |
| `${host}` | 编排器解析出的主机名 / IP |
| `${port:<name>}` | 指定名称端口对应的已解析端口 |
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

`networkMode` 允许同一份声明在不同环境下采用不同的编排方式：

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

在堆栈级别或通过环境变量设置 `networkMode`；解析器会选择对应的变体。

## 编排流程 {#provisioning-flow}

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

**基础设施屏障**（`infrastructure-gate.ts`）会阻塞应用启动，直至所有 `critical: true` 的服务均处于健康状态。非关键服务则采用尽力而为策略。

## 堆栈级覆盖配置 {#stack-level-overrides}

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

- `external: { host, ports }` — 禁用编排，直接指向现有服务器。
- `docker: { ... }` — 覆盖 Docker 配置。
- `bareMetal: { ... }` — 覆盖裸金属配置。
- `disabled: true` — 在当前堆栈中完全跳过此服务。

也可以使用 `<appName>/<serviceName>` 键名将覆盖配置限定到单个应用作用域：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 栈的默认选项。该提供程序会：

1. 拉取镜像（如果本地不存在）。
2. 如果容器网络缺失，则创建该网络。
3. 使用声明的端口、卷和环境变量启动容器。
4. 轮询 Docker 的健康检查，直到状态健康（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期会自动协调——提供程序会定期验证声明的服务是否与正在运行的容器匹配。发生偏离的容器会被重启，孤立容器则会被移除。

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

注意，`volumes` 是一个**映射**（`name → path | spec`），而不是数组；容器环境变量字段为 `environment`（而非 `env`）。这里没有 `privileged` / `capabilities` 字段。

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

内存大小使用 Docker 的二进制单位。正的内存限制（limit）或预留（reservation）必须至少为 6 MiB；预留值不能超过非零的硬限制。预留值是一个软目标，而非硬上限。将内存或 CPU 设为零会移除该限制，而不会配置 swap。CPU 值必须是有限的、非负的，且能够以纳核（nano CPU）精确表示。将共享内存大小设为零会选用 Docker 的默认值。当存在顶层 `docker.shmSize` 时，它会覆盖 `docker.resources.shmSize`。

校验会在创建网络、卷或容器之前执行。创建完成后，Omnitron 会检查实际的 Docker `HostConfig`（包括 CPU 配额覆盖）；仅凭期望规格标签本身并不足以证明限制已生效。同样的观测结果也会参与基础设施协调和交接接管（handoff adoption）。

**现有部署：**早期版本可能会保留资源声明但未将其传递给 Docker。现在协调过程会将这些容器（包括有状态服务）报告为需要重建。请在维护窗口之前检查变更计划、命名卷、镜像固定（image pin）和实际限制。后端交接必须拒绝不匹配的基础设施，而不是静默接受；当需要重建时，出现新的替换容器 ID 属于预期行为。现有的命名卷会被复用，但替换容器会中断服务。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷会按需创建，并在容器重启后保持保留。绑定挂载（bind mount）会按原样直接读取主机路径。

## 裸金属提供程序 {#bare-metal-provider}

对于 `prod` 栈（或任何不希望使用 Docker 的场景），可以声明裸金属置备提示。这些配置会告诉 Omnitron 如何在目标主机上安装、定位和校验服务：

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

对于不由你管理的外部主机，建议在栈配置中使用带有 `external: { host, ports }` 的 `serviceOverride`（见下文）——这会禁用置备流程，仅负责连接配置。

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

这里没有服务发现层（没有 `consul` / `k8s` 提供程序）——裸金属配置仅描述安装方式和磁盘目录布局。实时的外部端点则通过 `serviceOverrides.external` 进行连接。

### 跟踪主机软件包 {#tracking-host-packages}

在依赖主机软件包的具体裸金属变体下声明这些依赖。例如，使用系统 Tor 代理的服务可以跟踪主机发行版的稳定版软件源。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 仓库会选择其 `<VERSION_CODENAME>/main` 二进制软件源通道。请在节点上使用限定作用域的 `Signed-By` 密钥对其进行配置。如果未指定仓库，则会由主机的 APT 策略选择候选版本。像 `Requires=tor@default.service` 这样的 systemd 依赖仅用于控制服务启动顺序，不包含任何软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引并报告已安装版本、候选版本、软件包锁定（hold）状态以及源不匹配情况。管理员可以在 Console 的 **Stacks → Diagnose → Inspect hosts** 下查看相同的诊断依据。栈置备在解析版本之前，会在一个非特权的私有 `0700` APT 状态目录中刷新软件包列表。预览输出会列出所有新增的传递依赖。置备过程会再次检查所选软件包，并拒绝执行卸载、降级、修改其他已安装软件包或变更依赖集合的操作。软件包维护者脚本可能会重启服务，因此请在维护窗口内评估线上升级。软件包检查会在巡检和置备时运行。如果需要在部署间隔期间获取更新，请在主机上配置定时补丁维护任务。

对于以经过校验的归档包（而非发行版软件包）形式分发的裸金属服务，请声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构区分的 `archives[arch]`，其中含有 `url`、`sha256` 和可选的 `directory`）。置备过程会使用主机上的 Python 3.9+ 校验器验证归档包摘要，并将可执行文件解压到 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker `tor` 预设拥有独立的软件包生命周期。它的 Alpine 3.24 入口脚本会在启动时从稳定分支解析 Tor（即使容器中已经安装了软件包也是如此）。正在运行的进程在重启前会继续使用当前的二进制文件。请分别独立检查系统代理和 Onion 网关。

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

`omnitron infra status` / `omnitron infra ps` 会输出该信息。

仅当容器处于 `running` 状态时，健康状态才反映当前的 Docker 探针结果。已停止、已暂停或正在重启的容器会报告其生命周期状态以及 `health: none`；Docker 在上一次运行中保存的探针结果不会被复用为当前判定依据。只有当容器处于 `running` 状态、`exitCode` 为安全整数且纳秒级精度比较确认 `completedAt >= startedAt` 时，`IStackInfraStatus['services'][name]` 上才会填充 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）——来自先前容器实例的探针结果即使在同一毫秒内也会被丢弃。`healthCheck` 是最近一次已完成的原生探针的诊断元数据（区别于聚合的 `health` 状态，在没有更新的探针完成期间，它在多次轮询中可能会重复出现）。保留准入（preservation admission）和 `doctor`（`infra.health-probe`）会强制要求新鲜的原生探针结果：如果当前 `(containerId, startedAt)` 对应的最近一次已完成探针缺失、过期（默认超过 60 秒或超过 `interval + timeout`）或失败（`exitCode !== 0` 或 `failingStreak > 0`），仅凭 Docker 的聚合 `healthy` 字符串将不再足够；保留预检（preservation preflight）会以 `probe-unverified` 阻塞操作。退出失败、OOM 终止及其原因仍可通过 `error` 获取。同一套状态读取逻辑会同时提供给 CLI、Console（**Not ready**）和拓扑视图。

在本地 Docker 守护进程重启后，当同组（sibling）容器在两分钟内完成重启时，以退出码 `255` 退出的保留 `always`/`unless-stopped` 容器会被自动恢复；重新加载的检出网关（checkout gateway）会针对替换的工作进程校验其挂载目录树和 Lua 字节码（使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 来桥接旧版后端）。

## 协调循环 {#reconcile-loop}

守护进程内部运行着一个定期协调器：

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

协调器每 30 秒运行一次，此外也会按需触发（`omnitron infra up` / `infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

重新读取项目配置后，启动其已停止或失败的栈会再次解析当前的基础设施声明。本地管理器与接收节点会通过同一置备路径应用此计划。已有的观察器会被复用；其首次声明并不是永久缓存。启动已经在运行的栈保持幂等，不会部署配置变更。

镜像、环境变量、挂载、命令或原生健康检查的变更会经过正常的规约协调流程。只有受影响的容器会被重建；未变更的服务保留其原生标识。命名卷保持原位。即使容器规约未发生变化，修改数据库或存储桶的初始化设置也会使其先前的就绪结果失效，且必需的初始化步骤必须再次成功。替换容器可能会中断受影响的服务：在应用变更后的声明之前，请规划好中断窗口并验证数据与模式兼容性。

在替换先前的定义之前，系统会先完整解析候选配置。先前的健康扫描、原生协调和端点清理工作会先排空完成。针对同一栈的并发置备、停止、所有权刷新或后端交接操作，无法静默确认相互冲突的操作。重试失败时会保留观察器以及已接受的期望状态，以便诊断和再次重试。如果解析无效，先前的定义将保持不变。

移除声明会释放其观察器，但**不会**删除该容器或其数据。显式移除仍需针对栈所拥有的资源走常规的审核停止路径。仅限监控的所有权刷新也保持独立：它不能更改已保留容器的规约。

构建完成后，在 `apps/omnitron` 目录下运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可测试原生重配置、幂等重试以及带有保留卷哨兵的审核启停流程。该测试装置使用来自本地缓存 `alpine:3.24` 的两个隔离容器，不发布任何端口，并在验证完成后仅移除其自身的容器与临时卷。

### 你停止的容器会自动恢复 {#a-container-you-stopped-comes-back}

这是运维人员最先遇到、也最容易误判为其他问题的一条分支逻辑。**任何处于非运行状态的已声明服务都会在一个周期内被重新启动**——在你停止容器后最多 30 秒内，`docker stop` 看起来就会被“撤销”。守护进程会记录日志 `Service not running — auto-restarting`。

在尝试针对基础设施复现故障之前，这一点尤其值得了解：`docker stop sample-dev-redis` 的效果只会持续到下一个协调周期，而不会让服务保持停止状态。容器自身的 `RestartCount` 仍为 `0`（并非 Docker 重启策略所为），而 `StartedAt` 会向前推进——这正是区分它与 Docker 重启策略的关键依据。若要让服务保持停止，请通过 `omnitron infra down` 停止它（这属于显式声明的意图，而非协调器需要纠正的状态漂移），或者运行一个不受守护进程管理的临时容器。

### 何时停止重试 {#when-it-stops-trying}

重启失败会进入指数退避：从 30 秒开始，每次翻倍，上限为 15 分钟。对处于运行中但状态为 **unhealthy** 的容器执行恢复时，同样采用该延迟并计入每一次重建尝试——包括创建成功但新容器尚未转为健康的尝试。`starting`、未知健康状态以及成功的创建调用均不视为恢复成功。只有当运行中的容器被观测为 `healthy`（或未声明原生探针），且没有失败的必需初始化步骤时，才会清除退避延迟。退避状态在守护进程的诊断日志中始终可见。

触发不健康状态恢复必须同时满足以下全部条件：

- 针对同一完整容器 ID 与 `StartedAt` 的多次不同且已完成并失败的 Docker 探针检测；重复读取同一个缓存结果不计为一次新的失败。
- 自首次有效观测到该不健康容器实例起已过去至少 60 秒，且在该时间点或之后出现了一次新的失败。
- 最近一次探针距离当前不超过 60 秒，且其时间戳既不在未来，也不早于当前容器的启动时间。若原生证据缺失或无效，容器将保持原状，并记录恢复处于等待状态的原因。
- 在移除之前，重试延迟已过期且刚执行过一次最新的原生检查。若容器已恢复、已重启或已被替换，则会取消该移除决策。

Docker 自身的 `restarting` 状态交由其原生重启策略处理。自动健康恢复与常规置备使用同一个单容器变更锁，且两者都会在监控所有权交接前排空完成。只有精确匹配原生 ID 且带有对应 Omnitron 分配标签的容器才可被移除。探针命令输出不会写入 `healthCheck`；该元数据仅包含完成时间与退出码，因此命令输出不会通过此诊断字段泄露。

后端交接会保留原生失败证据与重试延迟。导入较早的快照则会开启新的确认窗口：历史轮询计数不能用于证明发生了多次不同的失败。回滚到较早版本的后端会恢复该版本的恢复策略，而不会保留较新版本的安全保障。

若要验证 Docker 的真实探针时间戳与宽限期计时，请在构建完成后于 `apps/omnitron` 目录下运行 `node test/runtime/native-health-recovery.mjs dist`。该测试使用缓存的 `alpine:3.24` 镜像启动一个一次性容器，分配 0.25 CPU、32 MiB 内存，且不配置网络、端口或卷。它会观测至少 60 秒的实际失败与恢复过程，随后仅移除其自身的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下过时的环境变量注入项。幽灵端点清理器会清扫这些残留项：

- 仅被已移除应用引用的端点 → 标记为幽灵端点（phantom）。
- 超过保留窗口期的幽灵端点将从状态存储中删除。
- 除非显式请求，否则不会移除底层 Docker 容器（运维人员可能需要保留数据）。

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

`:` 之前的字符串是在模板中使用的逻辑名称；`{ secret: 'X' }` 引用守护进程加密密钥存储中的一个键（`omnitron secret set X ...`）。密钥**在注入时**解析，永远不会写入磁盘。

## 服务的健康检查 {#health-checks-per-service}

健康检查是一个单独的可辨识 `{ type, target }` 键值对，而不是一组嵌套的探针块：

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

共有四种探针类型：`http`、`tcp`、`command` 以及 `jsonrpc`（用于 JSON-RPC 2.0 守护进程与 RPC 节点）。基础设施门控会依据这些检查来决定何时放行依赖应用的启动门控。

### 有界 JSON-RPC 探针与私有探针账号 {#bounded-jsonrpc-probes}

除非你显式启用 `boundedProbe: true`（显式配置的 `docker.healthCheck` 始终具有最高优先级），否则 JSON-RPC 健康检查会沿用现有的 `CMD-SHELL` 命令与 `containerSpecHash`。无论开启还是关闭 `boundedProbe`，都会改变不可变的 Docker 健康检查配置，因此都需要经过审核的容器替换（`--infrastructure preserve` 会拒绝规约不匹配的情况）：

- **预算化超时与安全的 `curl` 参数：** 要求外层 Docker `timeout >= 2ms`（默认为 `'10s'`）。Omnitron 将总传输时间预算为 Docker 超时的 80%，并将连接超时预算为该值的一半、上限为 `2s`（最小 `1ms`；例如 `10s` 对应 `2s` 连接超时与 `8s` `--max-time`），并执行 `curl -q -sf --globoff --noproxy '*'`（禁用 `.curlrc`、代理与 URL 通配符展开）。未开启 `requireResult` 时，它会用 `exec curl ... --output /dev/null` 直接替换外层 Shell。
- **严格的 JSON-RPC 2.0 校验（`requireResult: true`）：** 要求开启 `boundedProbe: true`，且容器内提供 `curl` 8.4+ 与 `jq`。通过 `--max-filesize 65536`（64 KiB）限制响应大小，并校验 curl 退出码为 `0`、HTTP 状态码为 `200`，以及响应体为单个 JSON-RPC 2.0 对象（`jsonrpc == "2.0"`、`id == "health"`、无 `error` 字段、`has("result")`、`.result != null`——`false` 与 `0` 均为有效值——且数字为有限数）。若缺少 `jq` 则探针直接失败；响应体与解析错误会被丢弃，以确保探针输出不会泄露。
- **由保险库置备的探针凭据（`probeNetrcFile` / `probeNetrcAuth`）：** 使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 置备或轮换凭据，该命令会将凭据写入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位于 `0700` 目录中的 `0600` 文件）。在 `docker.volumes` 中以只读方式挂载其**父目录**（`readonly: true`，切勿直接绑定文件本身，否则在原子轮换后会固定指向旧的 inode），随后设置 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，并省略内联的 `auth`。采用 Cookie 认证的守护进程则需要使用自定义 `command` 或 `docker.healthCheck`。

## API 网关集成 {#api-gateway-integration}

配置了 `gateway`（预设或自定义）后，Omnitron 会结合你的 `configDir` 与自动生成的上游映射表，具象化生成一份 OpenResty 配置。这一过程由 `gateway-generator.ts` 完成。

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

这意味着即便应用进程的端口发生变更，运维人员编写的 nginx 配置也无需修改——生成的上游映射表始终指向当前位置。当路由到本地 Unix 域套接字时，请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 仅在 TCP 上游需要时才会开启条件式宿主机 TCP 防火墙规则。

## 宿主机持有的公共入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 宿主机，`OmnitronInfra` 独立于应用栈和守护进程重启，持有一个公共 OpenResty 容器。该容器带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略了 `omnitron.managed`、项目和栈标签，因此栈销毁和常规 `infra down` 永远不会选中它。状态与私有不可变证书快照保存在 `~/.omnitron/host-ingress` 中（请使用严格权限进行备份）；发布时针对通过 `@sha256:...` 摘要固定的镜像使用 `--pull never`，并采用 Linux `flock` 锁和有界容器限制（`1` 个工作进程、`1` 个 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

只需配置一次宿主机（配置后设置即不可变；控制监听器仅绑定到 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 以及 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知 HTTP 主机和未知 TLS SNI 将被拒绝。

应用通过以完整 `(project, stack, app)` 所有者元组为键的比较并交换（compare-and-swap）代际来发布路由（`expectedGeneration: null` 仅用于首次发布；上游仅限于字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，范围为 `1–128 MiB`）：

| 命令 | 作用 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（所有权、保留端口、Schema、证书 SAN/密钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可变暂存加上真实的 `nginx -t` 校验，且不改变 `current`（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布加上回环代际确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除一个 `(project, stack, app)` 所有者，同时保持其他租户完整不受影响 |
| `omnitron --json infra ingress restore <manifest>` | 将一个所有者回滚到 `fromGeneration`，受 `expectedGeneration` + `expectedOwnerRevision` 保护，且不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二个租户加入之前，回滚初始序列 1 的遗留源站接管 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚中断的发布或接管日志 |

要在部署期间将单个租户置于维护状态而不干扰其他租户，请保留其域名、TLS 和 `reservedPorts`，并将其 locations 替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。对于从应用持有的宿主机网络源站进行的初始迁移，请在首次 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶证书 DER `certificateSha256` 探针）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下跟踪已验证的前任实例。如今，在原有项目的路由撤回后，完整的 `stack stop` 可以完成原有项目的移除：它会验证后续服务代际、活跃宿主机代理以及已退役的前任实例身份，同时在未完成的停止操作期间阻止自动重建。参见 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md)。

## 存储根目录与批量预留 {#storage-roots-and-batch-reservations}

使本地卷或 MinIO 对象存储增长的长时间运行作业，可以通过控制器持有的 SQLite 预留来协调容量，而不是竞态争抢可用磁盘空间。使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 保存虚拟机镜像、后端存储和暂存目录的实例本地文件系统标识（`device` + `inode`）（初始值可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 提供种子，持久化在 `SavedDaemonConfig.storageRoots` 下，且从不暴露在 RPC 守护进程设置中）。在配置了虚拟存储根目录的受管主守护进程上，这些根目录同时会激活[控制器指标预留保护](./observability.md#metric-persistence-and-confirmation)。

两个公共子路径暴露了共享的准入和预算辅助函数：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`）——跨共享设备、按挂载点限制以及 VM/后端/暂存根目录预留峰值增长空间（针对 `minio-data` 按 `2x` 增长计算），基于最新的观测结果提交每个批次（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`），并在控制器重启后保留未结清的凭证（ticket）。在 `StorageBatch` 上传递 `observedSettlement: true`，可要求在 `submitStorage`/`settleStorage` 时进行精确的凭证匹配校验，并在释放容量前要求提供与当前所有者和拓扑相匹配的最新写入后观测结果（`settleStorage({ ticket, outcome, snapshot })`）（如果遗留控制器在返回的租约中省略了 `observedSettlement: true`，`runStorageBatch` 会取消未提交的预留并返回 `{ state: 'reconcile', batch }`，而不会回退到无保护写入）。在响应丢失后，请先通过 `OmnitronInfra.storageStatus` 进行对账，然后再进行结算或重新提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`）——计算每个文件系统的预留空间（容量的 1/64，限制在 1–8 GiB 之间）以及 MinIO 写入余量（对于未知大小的分片为 1% 下限加 1 GiB，对于已知大小的分片为 `2x`）。Console 中的 **Containers → Check space** 和 `omnitron doctor --volumes-only` 读取的正是这些相同的余量。

### 受信任存储作业与有界本地日志 {#trusted-storage-jobs}

对于必须在工作进程崩溃后恢复、同时避免重复执行或过早释放预留容量的受信任调度器，请将 `openStorageJournal` 与 `bindStorageJob` 配对使用（参见 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)）：

- **策略固定（`StorageJobPolicy`）**：固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 个唯一的 `(service, role)` 目标（`role` 取值为 `'postgres-data' | 'postgres-wal' | 'minio-data'`，64 位十六进制 `containerId`、`startedAt`、绝对路径 `mount`、正数 `maxBytes`）以及可选的 `maxScratchBytes`。任何 `'postgres-data'` 固定项都要求同一 `service` 存在匹配的 `'postgres-wal'` 固定项（反之亦然）。
- **运行时与文件系统不变量（`openStorageJournal`）**：延迟加载 `node:sqlite`，并要求 **POSIX 环境以及支持 `enableDefensive` 和 `StatementSync.prototype.iterate` 的 `node:sqlite`**（经过测试的基线版本：**Node.js 24.13.0**）。日志路径必须是位于 `process.getuid()` 所有的 `0700` 目录内的无符号链接规范路径，且为 `0600` 权限的单硬链接文件（建议使用 `umask 077`），并配备保存在 SQLite 之外的稳定 32 字节 `integrityKey`（在 `close()` 时清零）。仅在配置初始化期间传递**一次** `create: true`，在常规启动时省略该参数。所有元数据和按槽位存储的记录均采用定长填充和 HMAC-SHA256 封装，因此终态更新绝不会在达到容量上限时导致数据库膨胀，且磁盘上不会出现任何明文业务 ID、所有者、挂载点或哈希值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 默认为 `1024` 个生命周期 ID（包括已结算和已回滚的条目）。`store.capacity()` 返回 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`——当 `maxEntries = 1024` 时，`maxDatabaseBytes` 为 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 为 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），`quotaBytes` 为 `25.75 MiB`。耗尽 ID 预算或文件系统配额将抛出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`，`reason: 'limit' | 'storage'`）。
- **执行与恢复**：仅针对此前未曾见过且已授权的操作调用 `store.approve(approval)`，持久化返回的 `StorageJobKey`，然后运行 `jobs.run(key.id)`。`run(id)` 使用 `observedSettlement: true`，在消耗单一持久化结算声明之前验证当前所有者和回执（如果在最终读取回执期间访问权限过期，则保留结算资格），并在遇到任何不确定结果时返回 `{ state: 'reconcile', batch }`。重启后，在不带 `create: true` 的情况下重新打开日志，验证 `store.matchesApproval(reconstructed, savedKey)`，然后调用 `jobs.reconcile(savedKey.id)`——`reconcile` 绝不会预留、提交或执行新工作，也绝不会调用 `approve()`。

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

## 保留的基础设施绑定 {#retained-infrastructure-bindings}

在将栈从遗留的宿主机持有基础设施（`postgres`、`minio`、`nominatim`）迁移出去时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会通过本地 Unix 套接字作为一个显式托管人协议运行，并使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 封装：

| 命令 | 作用 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 打印用于双向封装的托管人公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 根据精确的声明摘要批准经过审查的遗留绑定凭证 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定封装包加密封装或应用到新的输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销先前批准的绑定凭证 |

## CLI 命令界面 {#cli-surface}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 部署并初始化所有基础设施 |
| `omnitron infra down` | 按观测到的 Docker ID 停止并移除所拥有的独立容器。其卷会被保留。遗留的 `--volumes` 标志将返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本地宿主机清单或所选栈的已观测容器及设置 |
| `omnitron infra logs [service] [-f] [-n N]` | 实时跟踪容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL Shell 或执行一次 SQL。该命令返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis Shell 或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--dry-run]` | 按依赖顺序解析并运行工作区包迁移脚本。使用 `--dry-run` 可检查涉及的包。 |
| `omnitron infra reset --yes` | 重建所拥有的独立容器并复用其现有卷。 |

当同一台宿主机上的多个栈拥有相同的服务时，请显式选择所属栈。CLI 会匹配项目和栈标签，并按 ID 打开检视到的容器。若缺少作用域内的应用数据库，命令将以错误结束。对于远程栈，请在对应节点上打开终端并在那里运行命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 症状 | 原因 | 解决方法 |
| ---- | ---- | -------- |
| 应用卡在“waiting for infrastructure”状态 | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个栈争夺同一个端口 | 在栈设置中使用 `portOffsets` |
| 协调器不断重建容器 | 镜像已更改但缓存过期 | 执行 `docker pull` 或 `omnitron infra reset` |
| 应用中出现幽灵环境变量 | 旧的服务声明未清理 | 幽灵清理器会自动处理；在保留窗口期过后重新运行 |
| 健康检查通过但应用无法连接 | 网络防火墙或 Docker 网络不匹配 | 验证容器是否位于正确的网络中；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的核心意义就在于自动注入它。请读取 `process.env.DATABASE_URL`。
- **在核心服务上省略 `critical: true`。** 如果没有它，应用会在数据库就绪之前启动并直接崩溃。默认值为 `true`，请保持默认。
- **在开发环境和预发布环境之间共享 `redis` 实例却不设置数据库偏移量。** 这会导致键空间冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **使用容器重置来清空数据库。** 重置会保留命名卷。请使用数据库自身经过审核的维护流程来更改其内容。
- **在环境变量模板中以字面量形式嵌入密钥。** 请使用 `${secret:X}` 模板；守护进程会在注入时进行解密。
- **绕过解析器手写 Docker Compose 配置。** 与 `omnitron.config.ts` 产生的配置漂移会导致协调器频繁抖动。

## 置备前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **栈（Stacks）→ 诊断（Diagnose）**。这是一种只读观测操作，而非应用钩子的试运行执行。它使用与置备阶段相同的解析器来解析本地基础设施方案，但不会预留端口或注册新的所有者。

即使显式覆盖了端口或凭据，系统自动推断的数据库和存储桶需求仍会保留。针对同一容器的冲突声明会直接拒绝生成方案，而不是静默采用第一个应用的规格配置。无效的服务预设会导致解析失败，而不会回退到其他旧版方案。有关覆盖范围的说明，请参阅[控制台就绪报告](./console.md#stacks)；有关自动化集成，请参阅 [CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — `infrastructure: { ... }` 所在位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服务参考](./services-reference.md) — `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) — 该子系统在整体架构中的位置
