---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "Postgres / Redis / S3 / 自定义容器的声明式置备。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "fec84a35bf44ed9e"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用只需声明自身所需资源（Postgres 数据库、Redis 实例、自定义区块链守护进程等任何服务），所属堆栈即会置备缺失的服务、解析连接参数，并在应用启动时将其注入。节点分配或由外部管理的堆栈则会直接使用显式连接配置，而不会重复置备这些服务。

使用[拓扑工作区](./topology.md)检查部署位置与绑定关系。跨节点修复、资源感知调度与数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅置备容器本身并不提供这些保障。

对照 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排服务
- `service-resolver.ts` — 为各堆栈选择合适的提供程序
- `container-runtime.ts` — Docker 提供程序
- `stack-infra-manager.ts` — 单堆栈生命周期管理
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — 模式验证
- `host-ingress.service.ts` — 共享主机入口生命周期
- `host-ingress-config.ts` — 主机网关配置
- `infrastructure-gate.ts` — 就绪屏障（在依赖健康前阻塞应用启动）
- `phantom-endpoint-janitor.ts` — 清理失效解析结果
- `presets/` — 内置预设（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供程序运行时契约
- `types.ts` — 公共类型
:::

## 两层声明 {#two-layers-of-declaration}

| 层级 | 声明内容 | 位置 |
| ----- | ---------------- | ----- |
| **生态（Ecosystem）** | 整个项目存在哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用（App）** | 当前特定应用需要什么 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在端口 5432 上运行包含这些数据库的 Postgres”；应用层声明“我需要通过这些环境变量访问 `main` 数据库”。解析器负责将两者连接起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现回答的是“应用需要什么”，但它并不授予每个节点置备该依赖或运行其迁移的权限。堆栈的 `infrastructureOwnership` 用于声明这项职责：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 堆栈将发现的需求与基础设施声明合并，负责置备服务并管理其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接配置启动应用；其 `managedOrigin` 标识源项目/堆栈 |
| `external` | 堆栈针对显式配置的现有服务启动应用；由外部运维方负责置备与迁移 |

生成的分配配置同时包含这两个字段：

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

控制器仍对源堆栈的基础设施负责。重启其节点分配不得将应用需求重新解释为新的 `sample/deployed` 容器、替换默认的数据库/Redis 端点或重新运行迁移。生成的分配保留已解析的应用配置及其显式源绑定。该机制管辖 Omnitron 的置备与迁移阶段；由应用自身持有的启动钩子仍遵循应用自己的配置，且必须遵守相同的所有权策略。

非持有模式仅适用于本地应用分配，不适用于控制器的远程/集群堆栈。它们拒绝堆栈级基础设施声明与 `serviceOverrides`，并忽略属于其他堆栈的生态默认值；请显式提供应用连接信息。当仅部分依赖为外部服务时，持有所有权的堆栈仍可使用单服务的外部覆盖配置。所有权诊断会将这些情况与 Docker 守护进程不可用区分开来。在通过适当检查验证端点可达性、凭据和模式之前，外部服务的就绪状态保持为 **unknown（未知）**；跳过置备并不能证明数据库已就绪。

当堆栈变为非持有状态时，所有权刷新可以释放过时的进程内监视器。它不会停止或移除容器、更改卷或运行迁移。具有 `managedOrigin` 但缺少显式所有权模式的旧版分配将按故障关闭（fail closed）处理，直至完成迁移。较早的未绑定生成配置无法通过名称识别，它需要经过审计的源绑定及兼容的运行时。新的生成器不会追溯修复正在运行的节点。

使用 `--keep-infrastructure` 执行的维护停止还会保留持久化的保留策略。经过审查的保留启动会重新检查现有原生资源，而不会置备或重新运行初始化与迁移。普通启动和自动启动无法绕过该策略。恢复保留的发布版本时，请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅当明确需要这些变更时，才选择单独审查的对账操作。

## 就绪状态包含必需的服务初始化 {#readiness-includes-required-service-setup}

运行中的容器、成功的原生健康探测以及完成的服务初始化是三个独立的事实。Omnitron 会保留这三项状态。带有 `postProvision` 的预设必须成功完成，基础设施才能变为就绪状态。PostgreSQL 数据库创建及所需扩展、以及禁用匿名访问的 MinIO 存储桶创建均属于必需的初始化步骤。部分成功不允许堆栈报告为就绪；诊断信息会指出失败的声明。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 查看初始化状态和原因。Console 在 Containers 和堆栈基础设施界面中展示相同的证据。Docker 健康列仍显示原生探测结果；它可能在初始化失败旁边显示 `healthy`。`pending` 表示初始化尚未完成，`ready` 确认当前观察到的容器代次已完成初始化，`failed` 则包含失败原因。缺少初始化观察记录属于**未验证**状态；较旧的守护进程或仅包含原生信息的列表无法证明初始化成功。当本地守护进程不可用时，未指定范围的 `infra status` 会标出仅原生（native-only）数据。

不带 `--stack` 时，资产清单覆盖当前机器。指定 `--stack example/dev` 时，控制器会解析公共项目和堆栈，然后按其注册的所有权标签筛选本地容器。对于远程或集群堆栈，结果来自其各个节点。报告零个服务的节点会与未报告资产清单的节点分开标识。如果各节点覆盖不完整，命令将返回非零退出码并保留已响应节点的行记录。如果控制器无法解析请求的堆栈，命令会报告失败。

只要原生健康状况允许，失败的初始化会按有界退避策略进行重试。这不会重启原本健康的容器。新的容器标识、重启时间或变更后的初始化声明都会使之前的确认失效。后端交接会保留观察记录；原生轮询无法擦除已失败的初始化状态。回滚后，较旧的后端不会强制执行这些新的初始化诊断。

自定义预设钩子必须具备幂等性，并在任何必需步骤失败时抛出异常。所选镜像中必须存在所需的 PostgreSQL 扩展。MinIO 初始化重试甚至会为旧配置创建的存储桶恢复 `anonymous=none`。初始化错误使用 Titan 诊断，并在限制文本长度前对已知服务凭据进行脱敏处理。基础设施就绪结果并不证明应用模式迁移、外部服务或端到端应用健康状况；这些方面各有独立的检查机制。

原生回归检查 `node test/runtime/preset-readiness.mjs dist`（构建后在 `apps/omnitron` 目录中运行）需要缓存的 PostgreSQL 和 MinIO 预设镜像。它仅创建无网络、无发布端口、CPU/内存受限且使用内存数据卷的私有容器，并在之后精确移除这些容器。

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
- **完整需求** — 用于自定义服务的直接 `IServiceRequirement` 对象。

### 内置预设 {#built-in-presets}

| 预设 | 类型 | 默认端口 | 说明 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可配置扩展、数据库、版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 策略 |
| `minio` | storage | `9000` (API)、`9001` (控制台) | 存储桶、配额、公开/私有访问 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持热重载 Lua |
| `tor` | daemon | 可配置 | 支持隐藏服务（Hidden service） |

预设具有版本控制：升级 omnitron 版本可能会改变预设默认值，但每个项目都会固定自身的生态配置。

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

为保持向后兼容仍可正常使用，但统一的 `services: { ... }` 映射是今后的规范形式。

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

解析器会将其与生态层声明合并，并生成每个应用的环境变量注入配置。

### 简写布尔配置 {#shorthand-booleans}

| 声明 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共享 Postgres 中为该应用自动创建一个数据库；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持其他替代方案；目前仅内置提供 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 共享 MinIO 上的默认存储桶（除非通过 `image` / `docker.image` 固定版本，否则由随附的 MinIO Dockerfile 构建） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的命名存储桶 |

`database.dedicated` 和 `redis.dedicated` 存在于 TypeScript 接口中以备未来兼容，但**不会被解析器读取**——同一个堆栈中的每个应用共享一个 PostgreSQL 容器（各自独立的数据库）和一个 Redis 容器（各自独立的 DB 索引）。当应用需要隔离的服务器时，请使用单独的堆栈或显式配置 `serviceOverrides.external` 主机。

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

`env` 的值支持三种模板占位符：

| 模板 | 解析结果 |
| -------- | ----------- |
| `${host}` | 置备程序解析出的主机名 / IP |
| `${port:<name>}` | 指定名称端口的已解析端口号 |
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

应用在启动时会收到字面量 `SEARCH_URL=http://localhost:9200` 和 `SEARCH_API_KEY=<解密后的值>`。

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

可在堆栈级别或通过环境变量设置 `networkMode`；解析器会选择匹配的变体。当堆栈覆盖配置在已声明默认 `networkMode` 的服务上切换 `networkMode` 时，必须为当前活跃的置备程序（`docker` 或 `bareMetal`）声明对应变体，并且基础配置块中存在的所有命令或模板字段（Docker 的 `command`/`entrypoint`；裸金属的 `unitTemplate`/`configTemplate`/`installCommand`）都必须由该变体或覆盖配置显式提供，而不能静默继承原网络模式下的命令。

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

**基础设施屏障（infrastructure gate）**（`infrastructure-gate.ts`）会阻塞应用启动，直到所有 `critical: true` 的服务都处于健康状态。非关键服务则按尽力而为（best-effort）原则处理。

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` —— 禁用资源置备，指向现有的服务器。
- `docker: { ... }` —— 覆盖 Docker 配置。
- `bareMetal: { ... }` —— 覆盖裸金属配置。
- `startupTimeout?: number` —— 覆盖启动就绪超时时间（毫秒）。
- `critical?: true` —— 将可选服务提升为该栈的必需服务；应用作用域的覆盖（`app/service`）无法放宽共享的 `critical: true`。
- `internalProbeAuth?: 'basic' | 'digest'` —— 强制使用[有界 JSON-RPC 健康探针](#bounded-jsonrpc-probes)，并将专用的只读 `probe-netrc` 卷挂载到 `/run/probe/health.netrc`（`boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`，且不含内联 `jsonrpc.auth`）。应用作用域的覆盖无法修改共享的 `internalProbeAuth`。
- `disabled: true` —— 为该栈完全跳过此服务。

也可以通过 `<appName>/<serviceName>` 键定义应用作用域的覆盖：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 栈的默认提供程序。该提供程序会执行以下操作：

1. 拉取镜像（如果本地不存在）。
2. 如果容器网络缺失，则创建容器网络。
3. 使用声明的端口 / 卷 / 环境变量启动容器。
4. 轮询 Docker 的健康检查，直到健康（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期会持续进行协调——提供程序会定期验证声明的服务是否与正在运行的容器一致。发生漂移的容器会被重启；孤立的容器会被移除。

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

注意，`volumes` 是一个**映射**（`name → path | spec`），而不是数组，且容器环境变量字段为 `environment`（而非 `env`）。这里没有 `privileged` / `capabilities` 字段。

#### 隔离的内部服务组 {#isolated-internal-service-groups}

设置 `docker.network: { name: '<group>', internal: true }` 会将服务加入名为 `omni-internal-<sha256([project, stack, group])>` 的栈本地隔离 Docker 网桥，并附带所有权标签（`omnitron.network-group`、`omnitron.network-id`）。普通网络和缩写的 Docker 网络 ID 均会被拒绝加入内部组。内部服务强制执行严格的安全加固：

- **禁止无人值守重启或权限提升：** `restart` 默认且要求为 `'no'`（同时禁用保留的退出码 255 无人值守重启），`critical` 不能为 `false`，禁止使用 `extraHosts`、`docker.sock` 挂载、宿主机命名空间和权限提升，且发布的监听器仅限回环地址（`127.0.0.1`）。
- **显式端口发布（`publishPorts`）：** 将回环监听器限制为非空的不同命名端口列表。应用环境变量模板 `${port:<name>}` 仅可引用已发布的端口，容器健康检查继续使用容器内部端口，且应用作用域的覆盖无法删除或扩展共享的 `publishPorts` 列表。
- **无根私有卷固定：** 新的命名卷仅在本地无根 Docker 引擎（`name=rootless`）上从空的 `_data` 目录分配，记录 `omnitron.volume-owner`、全新的 UUIDv4 `omnitron.volume-creation`，以及仅在经过验证的前任重建之间延续的 SHA-256 `omnitron.internal-volumes` 凭据。
- **工作进程观测：** 控制器会将 `managedServiceGroups` 传播到节点分配中，在启动前固定容器、进程和端点标识，强制该应用中的受监控进程使用 `critical: true`，并暴露 `RUNTIME_CONTEXT.observeInternalGroup(group)`（仅当所有工作进程及其启动版本都确认在线时才返回 `workersReady: true`）。请参阅[编排器 —— 内部服务观测](./orchestrator.md#internal-service-group-observation)。

### 容器资源限制 {#container-resource-limits}

`docker.resources` 通过同一分配器同时应用于服务容器和 Docker 应用：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

内存大小使用 Docker 的二进制单位。正数的 RAM 限制或预留必须至少为 6 MiB；预留值不能超过非零硬限制。预留是一个软目标，而非硬上限。将内存或 CPU 设为零会移除该限制；它不会配置交换空间（swap）。CPU 值必须是有限的非负数，且必须能够以纳核（nano CPU）精确表示。将共享内存大小设为零会选用 Docker 的默认值。存在顶层 `docker.shmSize` 时，它会覆盖 `docker.resources.shmSize`。

验证会在创建网络、卷或容器之前运行。创建完成后，Omnitron 会检查实际的 Docker `HostConfig`（包括 CPU 配额覆盖）；仅凭期望规格标签不足以证明限制已生效。同样的观测结果也会参与基础设施协调和交接接管。

**现有部署：** 早期版本可能会保留资源声明而未将其传递给 Docker。现在，协调过程会将这些容器（包括有状态服务）报告为需要重建。请在维护窗口之前检查计划、命名卷、镜像固定版本以及实际限制。后端交接必须拒绝不匹配的基础设施，而不能静默接受；当需要重建时，出现替换后的容器 ID 属于预期行为。现有的命名卷会被复用，但替换容器会中断服务。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷按需创建，并在容器重启后保持保留。绑定挂载（bind mount）会原封不动地读取宿主机路径。

## 裸金属提供程序 {#bare-metal-provider}

对于 `prod` 栈（或任何不希望使用 Docker 的场景），请声明裸金属置备提示。这些提示会告知 Omnitron 如何在目标宿主机上安装 / 定位 / 验证该服务：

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

对于不由你管理的外部宿主机，建议在栈的 `serviceOverride` 中使用 `external: { host, ports }`（见下文）——这会禁用置备并仅建立连接。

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

此处没有服务发现层（没有 `consul` / `k8s` 提供程序）——裸金属配置仅描述安装方式与磁盘布局。运行中的外部端点通过 `serviceOverrides.external` 进行接入。

### 跟踪宿主机软件包 {#tracking-host-packages}

在使用宿主机依赖的裸金属变体下声明这些依赖。例如，使用系统 Tor 代理的服务可以跟踪宿主机发行版的稳定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 仓库会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上使用限定作用域的 `Signed-By` 密钥对其进行配置。如果未指定仓库，则由宿主机的 APT 策略选择候选版本。像 `Requires=tor@default.service` 这样的 systemd 依赖仅用于指定服务启动顺序，不携带软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引并报告已安装版本、候选版本、软件包锁定（hold）以及软件源不匹配情况。管理员可以在 Console 的 **Stacks → Diagnose → Inspect hosts** 中查看相同的证据。在解析版本之前，栈置备会在一个无特权的私有 `0700` APT 状态目录中刷新软件包列表。预览结果会列出所有新增的传递依赖。置备过程会再次检查所选版本，并拒绝执行卸载、降级、更改其他已安装软件包或变更依赖集合的操作。软件包维护者脚本可能会重启服务，因此请在维护窗口内评估在线升级。软件包检查会在检查（inspection）和置备（provisioning）时运行。如果需要在两次部署之间进行更新，请在宿主机上配置定时补丁维护任务。

对于以经验证的压缩包而非发行版软件包形式交付的裸金属服务，请声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构划分的 `archives[arch]`，其中包含 `url`、`sha256` 和可选的 `directory`）。置备过程会使用宿主机的 Python 3.9+ 验证器校验压缩包摘要，并将可执行文件解压到 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker `tor` 预设具有独立的软件包生命周期。其 Alpine 3.24 入口点会在启动时从稳定分支解析 Tor，即使容器内已安装了该软件包也是如此。正在运行的进程在重启前会继续使用当前的二进制文件。请分别检查系统代理和洋葱网关。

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
  internalNetwork?: { group: string; id: string };
  error?:      string;
}

interface InfrastructureState {
  services:        Record<string, ContainerState>;
  ready:           boolean;
  lastReconciled?: string;
}
```

`omnitron infra status` / `omnitron infra ps` 会输出此状态信息。

仅当容器处于 `running` 状态时，健康状态才反映当前的 Docker 探针结果。处于已停止、已暂停或正在重启状态的容器会报告其生命周期状态以及 `health: none`；Docker 上一次运行保存的探针结果不会被复用作当前判定。仅当容器处于 `running` 状态、`exitCode` 为安全整数，且纳秒级精度比较确认 `completedAt >= startedAt` 时，`IStackInfraStatus['services'][name]` 上才会填充 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）——即使在同一毫秒内，来自早期容器实例的探针结果也会被丢弃。`healthCheck` 是最近一次已完成的原生探针的诊断元数据（与聚合的 `health` 不同，且在没有更新的探针完成期间，它可能在多次轮询中保持重复）。保留准入（preservation admission）和 `doctor`（`infra.health-probe`）会强制要求最新的原生探针结果：如果当前 `(containerId, startedAt)` 的最近一次已完成探针缺失、已过期（默认超过 60 秒或超过 `interval + timeout`）或已失败（`exitCode !== 0` 或 `failingStreak > 0`），仅凭 Docker 聚合的 `healthy` 字符串已不再足够；当未发生变更的容器代际整体健康但存在过期或失败的探针时，保留预检会报告 `probe-pending`（允许启动后验收在其观测截止时间内等待），并在无法建立探针证据时以 `probe-unverified` 阻塞。退出失败、OOM 终止及其原因仍可通过 `error` 获取。相同的读数会提供给 CLI、Console（**Not ready**）和拓扑视图。

本地 Docker 守护进程重启后，如果同组中存在两分钟内重启的容器，以退出码 `255` 退出的保留 `always`/`unless-stopped` 容器会自动恢复；重新加载的检出网关（checkout gateway）会针对替换的工作进程校验其挂载目录树和 Lua 字节码（使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 来桥接较旧的后端）。

## 协调循环 {#reconcile-loop}

守护进程内部运行着一个周期性的协调器：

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

协调器每 30 秒运行一次，此外也可以按需触发（`omnitron infra up` /
`infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

在重新读取项目配置后，启动处于已停止或失败状态的栈会重新解析当前的基础设施声明。本地管理器和接收节点会通过相同的置备路径应用该计划。现有的观察器会被复用；其首次声明并不是永久缓存。启动已在运行的栈仍然保持幂等，不会部署配置变更。

镜像、环境变量、挂载、命令或原生健康检查的变更都会经过常规的规格协调流程。只有受影响的容器会被重新创建；未变更的服务会保留其原生身份标识。命名卷会保持原位。即使容器规格未变，修改数据库或存储桶设置也会使之前的就绪结果失效，且必需的初始化设置必须再次成功执行。容器替换可能会中断受影响的服务：请在应用变更后的声明之前规划好该中断，并验证数据与模式（schema）的兼容性。

在替换之前的定义之前，系统会先完整解析候选配置。此前的健康检查轮询、原生协调以及端点清理工作会先排空完成。并发进行的置备、停止、所有权刷新或后端交接，无法针对同一个栈静默确认相互冲突的操作。重试失败时，系统会保留观察器以及已接受的期望状态，以便于诊断和后续重试。无效的解析结果则会完整保留先前的定义。

移除某项声明会释放其观察器，但**不会**删除对应的容器或其数据。显式移除仍然需要针对该栈所拥有的资源走常规的审阅停止流程。仅用于监控的所有权刷新也保持独立：它无法更改保留容器的规格。

在构建完成后，从 `apps/omnitron` 目录运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可使用保留的卷哨兵（volume sentinel）来测试原生重配置、幂等重试以及经过审阅的停止/启动流程。该测试夹具使用来自本地缓存 `alpine:3.24` 的两个隔离容器，不对外发布任何端口，并在验证完成后仅清理其自身的容器和临时卷。

### 手动停止的容器会重新恢复运行 {#a-container-you-stopped-comes-back}

这是运维人员最先遇到的行为分支，且很容易被误认为是其他问题。**任何已声明但未在运行的服务都会在一个调度周期内被重新启动**——在你停止它之后最多 30 秒，`docker stop` 看起来就像被撤销了一样。守护进程会记录日志 `Service not running — auto-restarting`。

在尝试针对基础设施复现故障之前，这一点尤其值得了解：`docker stop sample-dev-redis` 的效果只会持续到下一个协调周期，而不会让服务一直保持停止状态。容器自身的 `RestartCount` 会保持为 `0`（这并非 Docker 所为），而 `StartedAt` 会更新，借此你可以将其与 Docker 重启策略区分开来。若要使服务持续保持停止，请通过 `omnitron infra down` 停止它（这属于显式声明的意图，而非协调器需要纠正的状态漂移），或者运行一个不受守护进程管理的临时容器。

### 何时停止重试 {#when-it-stops-trying}

重启失败会进入指数退避阶段：从 30 秒开始，每次翻倍，上限为 15 分钟。针对处于运行中但状态为 **unhealthy**（不健康）的容器进行恢复时，也会采用相同的退避延迟，并累计每一次重建尝试（包括创建调用成功但新容器尚未达到健康状态的情况）。`starting`、未知健康状态以及一次成功的创建调用均不能视为已恢复。只有当运行中的容器被观测为 `healthy`（或未声明原生探针）且不存在失败的必需初始化设置时，才会清除该延迟。退避状态会持续显示在守护进程的诊断日志中。

针对不健康容器的恢复需要同时满足以下所有条件：

- 针对同一个完整容器 ID 和 `StartedAt` 的不同已完成且失败的 Docker 探针结果；重复读取同一次缓存结果不会计为另一次失败。
- 自首次有效观测到该不健康容器实例起至少已过去 60 秒，且在该期限之后（含）又出现了一次新的失败。
- 最近一次探针的时间距今不超过 60 秒，且其时间戳既不在未来，也不早于当前容器的启动时间。如果原生证据缺失或无效，容器将保持原状，并记录恢复操作处于等待状态的原因。
- 重试延迟已到期，且在移除之前立即执行过一次全新的原生检查。如果容器在此期间已恢复、被重启或被替换，则会取消该移除决策。

Docker 自身的 `restarting` 状态会交由其原生重启策略处理。自动健康恢复与常规置备共享同一个单容器变更锁，且两者都会在监控所有权交接前排空完成。只有精确匹配原生 ID 且带有相应 Omnitron 分配标签的容器才能被移除。探针命令的输出不会包含在 `healthCheck` 中；该元数据仅包含完成时间和退出码，因此命令输出不会通过此诊断字段泄漏。

后端交接会保留原生失败证据和重试延迟。导入较早的快照会开启一个新的确认窗口：历史轮询次数无法证明发生过多次独立的失败。回滚到较早版本的后端会恢复该版本的恢复策略，而不会保留较新版本的安全保障。

若要验证 Docker 的真实探针时间戳和宽限期经过时间，请在构建完成后从 `apps/omnitron` 目录运行 `node test/runtime/native-health-recovery.mjs dist`。该测试会在单个一次性容器中使用缓存的 `alpine:3.24` 镜像，配置为 0.25 CPU、32 MiB 内存、无网络、无端口且无卷。它会持续观测至少 60 秒的实际失败与恢复过程，随后仅清理其自身的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下过时的环境变量注入信息。幽灵端点清理器（phantom janitor）会清扫这些残留：

- 仅被已移除应用引用的端点 → 标记为幽灵（phantom）状态。
- 超过保留窗口期的幽灵端点会从状态存储中删除。
- 除非明确要求，否则不会删除底层的 Docker 容器（运维人员可能希望保留数据）。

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

`:` 前面的字符串是在模板中使用的逻辑名称；`{ secret: 'X' }` 引用守护进程加密密钥存储（`omnitron secret set X ...`）中的一个键。密钥会在**注入时**解析——绝不会写入磁盘。

## 按服务配置的健康检查 {#health-checks-per-service}

健康检查是一个简单的带判别字段的 `{ type, target }` 配对，而不是一组嵌套的探针块：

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

支持四种探针类型——`http`、`tcp`、`command` 以及 `jsonrpc`（用于 JSON-RPC 2.0 守护进程和 RPC 节点）。基础设施门控（gate）会依据这些探针来决定何时为依赖该基础设施的应用放行启动门控。

### 有界 JSON-RPC 探针与私有探针账号 {#bounded-jsonrpc-probes}

除非你显式启用 `boundedProbe: true`，否则 JSON-RPC 健康检查会保留其现有的 `CMD-SHELL` 命令和 `containerSpecHash`（显式配置的 `docker.healthCheck` 始终具有最高优先级）。开启或关闭 `boundedProbe` 会改变不可变的 Docker 健康检查配置，因此无论朝哪个方向切换，都需要执行经过审阅的容器替换（`--infrastructure preserve` 会拒绝规格不匹配的情况）：

- **预算超时与安全的 `curl` 标志：** 要求外层 Docker `timeout >= 2ms`（默认 `'10s'`）。Omnitron 将总传输时间预算设为 Docker 超时的 80%，并将连接超时设为总传输预算的一半且上限为 `2s`（最小 `1ms`；例如，`10s` 对应 `2s` 连接超时和 `8s` 的 `--max-time`），同时运行 `curl -q -sf --globoff --noproxy '*'`（禁用 `.curlrc`、代理和 URL 通配符展开）。在未启用 `requireResult` 时，它会使用 `exec curl ... --output /dev/null` 替换外层 shell。
- **严格的 JSON-RPC 2.0 校验（`requireResult: true`）：** 需要启用 `boundedProbe: true`，且容器内具备 `curl` 8.4+ 和 `jq`。它会通过 `--max-filesize 65536` 将响应大小限制为 64 KiB，并验证 curl 退出码为 `0`、HTTP 状态码为 `200`，以及响应为单个 JSON-RPC 2.0 对象（`jsonrpc == "2.0"`、`id == "health"`、无 `error` 字段、`has("result")`、`.result != null`——`false` 和 `0` 均为有效值——且仅含有限数值）。缺少 `jq` 会导致探针失败；响应体和解析错误会被丢弃，以确保探针输出不会泄漏。
- **严格流式配置文件（`resultProfile: 'strict-v1'`）：** 可选的安全加固模式，要求启用 `boundedProbe: true` 和 `requireResult: true`，外层 Docker `timeout >= 1s`，并且容器内具备 POSIX `/bin/sh`、`curl` 8.4+、`jq` 1.7+（支持 `--stream`）、GNU coreutils `timeout`（支持不带 `--foreground` 的进程组信号发送）以及能够回收已退出子进程的容器 init 进程。`curl` 会分得 Docker 超时的 70%（`--max-filesize 65536`），一个设在 80% 超时阈值处的独立 `LC_ALL=C timeout --signal=KILL` 看门狗会终止整个进程组（包括卡住的 `jq` 解析器），同时 `jq -ne --stream` 会在 `jq` 将其合并之前拒绝重复的顶层信封字段（包括转义拼写形式以及互不相交的对象值）、嵌套深度 `> 64` 以及非有限/NaN 数值。省略 `resultProfile` 则会逐字节保留现有生成的命令。
- **由保管库置备的探针凭据（`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`）：**
  使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 来置备或轮换凭据，该命令会写入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（权限为 `0600`，位于 `0700` 目录中）。在 `docker.volumes` 中以只读方式挂载其**父目录**（`readonly: true`，切勿直接绑定文件本身，否则在原子轮换后会固定指向旧 inode），然后设置 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，并省略内联 `auth`。在隔离的服务组上，设置栈覆盖配置 `internalProbeAuth: 'basic' | 'digest'` 会自动强制启用 `boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`，并在 `/run/probe/health.netrc` 挂载一个专用的只读 `probe-netrc` 卷（在容器创建后从固定引用的本地 `health.netrc` inode 填充，而不会将凭据写入摘要或回执中；同时禁止使用内联 `jsonrpc.auth`）。基于 Cookie 认证的守护进程需要使用自定义的 `command` 或 `docker.healthCheck`。

## API 网关集成 {#api-gateway-integration}

配置了 `gateway`（预设或自定义）后，Omnitron 会根据你的 `configDir` 加上自动生成的上游映射表（由 `gateway-render.ts` 和 `presets/gateway-openresty.ts` 渲染）具体化生成一份 OpenResty 配置。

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

这意味着即使你的应用进程更换了端口，运维人员编写的 nginx 配置也无需修改——生成的上游映射表始终会指向当前位置。当路由到本地 Unix 域套接字时，请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 仅在 TCP 上游需要时才会开启有条件的主机 TCP 防火墙规则。

## 宿主机持有的公共入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 宿主机，`OmnitronInfra` 独立于应用栈与守护进程重启，单独持有一个公共 OpenResty 容器。该容器带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略了 `omnitron.managed`、项目（project）及栈（stack）标签，因此栈拆卸操作与常规 `infra down` 绝不会选中它。状态数据与私有不可变证书快照存放在 `~/.omnitron/host-ingress` 中（备份时请使用严格限制的权限）；发布流程会基于通过 `@sha256:...` 摘要固定的镜像使用 `--pull never`、Linux `flock` 锁以及受限的容器配额（`1` 个工作进程、`1` 个 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

在宿主机上执行一次配置（配置完成后设置不可变；控制监听器仅绑定到 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 以及 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主机名与未知的 TLS SNI 均会被拒绝。

应用通过以完整 `(project, stack, app)` 所有者元组为键的比较并交换（CAS）代次来发布路由（仅在首次发布时 `expectedGeneration: null`；上游地址限定为字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，允许范围为 `1–128 MiB`）：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（所有权、保留端口、schema、证书 SAN/密钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可变暂存 + 实际执行 `nginx -t`，而不变更 `current`（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布 + 回环代次确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除单个 `(project, stack, app)` 所有者，同时保持其他租户完整无损 |
| `omnitron --json infra ingress restore <manifest>` | 在 `expectedGeneration` + `expectedOwnerRevision` 保护下将单个所有者回滚至 `fromGeneration`，而不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二个租户加入之前，回滚初始序列 1 的遗留源站移交 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚被中断的发布或接管日志 |

要在部署期间将单个租户置入维护状态而不干扰其他租户，请保留其域名、TLS 和 `reservedPorts`，并将其 locations 替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要从应用持有的宿主机网络源站进行初始迁移，请在首次 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶证书 DER `certificateSha256` 探测值）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下追踪已验证的前任实例。在原项目的路由撤回之后，完整的 `stack stop` 现在可以完成原项目的移除，同时校验更新后的服务代次、活动宿主机代理以及已退役的前任实例身份，并在停止未完成期间阻止自动重建。请参阅 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-INGRESS.md)。

## 存储根目录与批次预留 {#storage-roots-and-batch-reservations}

会使本地卷或 MinIO 对象存储增长的长时间运行作业，可以通过控制器持有的 SQLite 预留机制来协调容量，而不是相互竞争可用磁盘空间。使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 保存虚拟机镜像、后备存储和临时目录的实例本地文件系统标识（`device` + `inode`）（初始值可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设，持久化保存在 `SavedDaemonConfig.storageRoots` 下，且绝不会暴露在 RPC 守护进程设置中）。在配置了虚拟存储根目录的托管主守护进程上，这些相同的根目录还会激活[控制器指标预留保护](./observability.md#metric-persistence-and-confirmation)。

三个公共子路径导出了共享的准入、预算和受信任工作进程挂载辅助接口：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、
  `bindStorageJob`、`openStorageJournal`、`readStorageHeadroom`、
  `storageTopology`、`storageSuccessor`、`storageRecoveryDigest`、
  `StorageJournalFullError`，以及类型
  `StorageHeadroom`、`StoragePeak`、`StoragePeakHeadroom`、
  `StorageDeclineGuard`、`StorageDeclineGuardRequest`、`StorageDeclineRelease`、
  `StorageUnapprovedDecline`、`StorageDeclineOptions`、`StorageRecoveryOptions`、
  `StorageRecoveryPermit`、`StorageRecoveryReceipt`、`StorageRecoveryGuardRequest`、
  `StorageCommitReceipt`、`StorageCommitReadOptions`、
  `StorageJobKey`、`StorageRecovery`、`StorageObligation`）— 跨共享设备、
  每挂载点限制以及 VM/后备/临时根目录预留峰值增长（针对 `minio-data` 按 `2x` 增长计算），
  基于全新观测提交每个批次（`OmnitronInfra.observeStorage`、`storageStatus`、
  `guardStorageDecline`、`guardStorageRecovery`、`readStorageRecovery`、
  `reserveStorage`、`submitStorage`、`settleStorage`、
  `acknowledgeStorageCommit`），并在控制器重启期间保留未完成的票据。
  在 `StorageBatch` 上传入 `observedSettlement: true`，可要求在 `submitStorage`/`settleStorage`
  时进行精确的深度票据相等性校验（`isDeepStrictEqual`）、在分派前对**每一个**活动占用
  进行完整重检（若在执行全新观测期间有任何占用发生变化则失败），并在释放容量前执行匹配当前所有者与拓扑的全新写入后观测
  （`settleStorage({ ticket, outcome, snapshot })`）（若遗留控制器在返回的租约中省略了
  `observedSettlement: true`，`runStorageBatch` 会取消未提交的预留并返回 `{ state: 'reconcile', batch }`，
  而不会回退到无保护的写入）。调用 `readStorageHeadroom(authority, policy, observation)`
  （可选传入第 4 个 `peak: StoragePeak` 参数），可以使用与准入完全相同的存储池预算模型计算被动的所有者校验基线余量
  （`StorageHeadroom`）或组合的计划峰值余量（`StoragePeakHeadroom`，包括 `requiredBytes`、`deficitBytes` 和
  `fitsPeak`），而无需刷新清单或预留空间（`storageStatus({ ...scope, headroom: snapshotId })`
  会将 `StorageStatus.headroom` 绑定到所有者保留的快照和实时占用基线）。使用
  `storageTopology(snapshot)` 和 `storageSuccessor(previous, successor)`
  检查拓扑键并跨实例切换验证更新的执行纪元。带版本的批次会在 `reserveStorage` 上发送 64 位十六进制的
  `jobVersion` 和 `withdrawalDigest`（当设置了 `withdrawalDigest` 时要求
  `snapshot.readyDecline === true`），并在 `reserveStorage` 和 `submitStorage` 之后、
  认领/执行或结算之前，通过 `storageStatus` 校验 `outstandingVersionDigest`、`withdrawalDigest`
  和 `outstandingTopology`；当设置了 `withdrawalDigest` 时，容量拒绝（`paused_capacity`，
  包括 `insufficient` / `expired`）、返回的租约缺少 `observedSettlement: true` 或分派前票据过期都会保留该预留并返回
  `{ state: 'reconcile', batch }`，直到 `declineReady` 验证撤回并推进修订版本。
  在准备运行时重启、回滚保留或后端移交之前，`OmnitronDaemon` 会调用 `StorageAdmission.assertDrained()`，
  只要仍有任何存储占用、活动拒绝或恢复防护，或未确认的 `retainCommit` 结算（`commits.pending`）处于未结清状态，
  就会拒绝移交。在响应丢失后，请先通过 `OmnitronInfra.storageStatus` 进行对账，然后再结算或重新提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、
  `minioHeadroom`、`storageMargin`、`RuntimeCopyRefused`）— 计算每个文件系统的预留空间
  （容量的 1/64，限制在 1–8 GiB 之间）以及 MinIO 写入余量（未知大小分片为 1% 下限加 1 GiB，
  已知大小分片为 `2x`），并导出在预留检查于创建副本前拒绝操作时由
  `omnitron --json backend install` 发出的 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）。
  Console 中的 **Containers → Check space** 以及 `omnitron doctor --volumes-only` 读取的也是这些相同的余量。
- **`@omnitron-dev/omnitron/storage-bootstrap`**（`startStorageBootstrap`、
  `StorageBootstrapOptions<Approval>`、`StorageExecutor<Approval>`）— 在受信任的所有者进程内部生成一个**新的**专用单实例已安装
  `BootstrapProcess`，并将一个单次认领的 `StorageExecutor` 挂载到已安装的 Titan 实例，
  而不加入现有工作进程，也不从工作进程导出或配置中发现执行器。它校验一个严格的 9 键选项对象
  （作为原始活动入口的 `bootstrapPath`、`processName`、当发布别名与 `defineSystem().name`
  不同时使用的可选 `definitionName`、精确的 `root` 构造函数、包含 `entry.mode === 'bootstrap'`
  的实时已验证 `InstalledRuntimeContext`、单次认领的 `executor`、非空的 `approval`、
  可选的 `recoveryId`，以及在每个启动边界都会调用的 `current()` 活性/租约检查）。它会拒绝备用模式（standby）、
  `requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、多实例池或缺少
  `afterCreate` 钩子的情况。它在 `afterCreate(app, ModuleClass)` 之前运行
  `executor.prepareAttachment(app, root, approval, recoveryId)`，始终在 `finally` 中调用
  `cancel()` 并在返回 `{ staged: true }` 时等待 `attached`，仅在确认 `attached === true`
  时保持执行器开启，并确保在拒绝、失败或 `shutdown()` 时执行幂等的单次关闭拆卸。

### 受信任的存储作业与有界本地日志 {#trusted-storage-jobs}

对于必须在工作进程崩溃后恢复且不能重复执行或过早释放预留容量的受信任调度器，请将 `openStorageJournal` 与 `bindStorageJob` 配对使用（参见[storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/storage-jobs.md)）：

- **策略固定（`StorageJobPolicy`）与覆盖范围预检（`doctor --storage-job`）**：固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 个唯一的 `(service, role)` 目标（`role` 取值为 `'postgres-data' | 'postgres-wal' | 'minio-data'`，64 位十六进制 `containerId`、`startedAt`、绝对路径 `mount`、正数 `maxBytes`）以及可选的 `maxScratchBytes`。任何 `'postgres-data'` 固定项都需要同一 `service` 具有匹配的 `'postgres-wal'` 固定项（反之亦然）。运行 `omnitron --json doctor --storage-job <policy.json>`（大小 `<= 128 KiB`，归调用方所有，无符号链接且无组/全局写入权限；与 `--compare-volumes` 互斥），可在不预留空间或发送写入的情况下，通过单次 `OmnitronInfra.observeStorage()` 调用验证策略覆盖范围（返回带基于 1 的目标序号、`'scratch'`、`writeVerified: false` 的 `data.jobCoverage`，并在覆盖不完整时报告 `infra.storage-job` 诊断项）。
- **运行时与文件系统不变量（`openStorageJournal`）**：延迟加载 `node:sqlite`，并要求 **POSIX + 支持 `enableDefensive` 和 `StatementSync.prototype.iterate` 的 `node:sqlite`**（已测试基线：**Node.js 24.13.0**）。日志路径必须是位于由 `process.getuid()` 拥有的 `0700` 目录内的无符号链接规范路径，且为单链接 `0600` 文件（建议使用 `umask 077`），同时在 SQLite 外部存储稳定的 32 字节 `integrityKey`（在 `close()` 时清零）。在置备期间传递**一次** `create: true`，在常规启动时省略该参数。所有元数据和每槽位记录均采用定宽填充并经 HMAC-SHA256 封装，因此终态更新在达到容量上限时绝不会扩大数据库，且磁盘上不会出现任何明文业务 ID、所有者、挂载点或哈希值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 默认为 `1024` 个生命周期 ID（包括已结算和已回滚的条目）。`store.capacity()` 返回 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`——当 `maxEntries = 1024` 时，`maxDatabaseBytes` 为 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 为 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），`quotaBytes` 为 `25.75 MiB`。耗尽 ID 预算或文件系统配额将抛出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`，`reason: 'limit' | 'storage'`）。
- **执行、撤回与隔离恢复**：仅针对此前未出现过的已授权操作调用 `store.approve(approval)`，持久化返回的 `StorageJobKey`，并运行 `jobs.run(key.id)`。`run(id)` 使用 `observedSettlement: true`，在执行前验证当前所有者、已持久化的作业版本、撤回证明和存储拓扑，并在遇到任何不确定结果时返回 `{ state: 'reconcile', batch }`。重启后，在不带 `create: true` 的情况下重新打开日志，验证 `store.matchesApproval(reconstructed, savedKey)`，然后调用 `jobs.reconcile(savedKey.id)`——`reconcile` 绝不会预留、提交或执行新工作，也绝不会调用 `approve()`。
  - **`StorageApproval.evidence` 与只读义务/声明查询**：附加可选的 `evidence: { proofSha256, review }`（两者均为小写 64 位十六进制 SHA-256），以将批准绑定到 `'storage-job/2'` 模式（预留槽位字节 `+192`，在 `matchesApproval` 中要求原样匹配；旧版批准仍为 `'storage-job/1'`）。使用 `store.readObligation(id, authority)`（`authority`：`storageStatus` + `observeStorage`）检查未解决且附带证据的 `StorageObligation`（包括已过期但尚未结算的预留），而无需签发、声明、提交或结算；即使在所有者关闭工单后，仍可使用 `store.readClaim(key, approval)` 获取本地 `{ deadlineMs, dispatched }` 快照（过期绝不会擦除声明，且这两个值均不证明应用层已提交）。
  - **批准前拒绝保护（`OmnitronInfra.guardStorageDecline` 与 `TrustedJournal.declineUnapproved`）：**在提交 `approve()` 之前拒绝候选请求时，通过 `guardStorageDecline` 获取持久化的命名空间互斥锁（`StorageDeclineGuard`，绑定至 `attemptId`、`guardId`、`owner`、`revision`、`versionDigest`、`topology` 和 SHA-256 `guardBinding`），阻塞 `reserve`、`submit`、`declineReady` 和所有者移交，直到以 `result: 'declined-unapproved' | 'approval-won'` 及 `receiptDigest` 释放（或在 `recovery: { successor, fenceDigest }` 下回收）。在本地日志中，`store.unapprovedKey(input)`、`store.declineUnapproved(input)`（在同一日志槽位中写入终态 `'storage-job/declined-unapproved/1'`，以与 `approve()` 原子竞争）以及 `store.readUnapprovedDecline(input)` 用于在响应丢失时记录并确认批准前拒绝。
  - **`store.declineReady(options: StorageDeclineOptions)`**：原子地将未声明的 `'ready'` 条目转换为 `'withdrawn'`（`StorageJobEntry['state']`），检查 `storageStatus({ ...scope, declineId })`（`declineCheck: { id, released, sampledAfterMs }`），要求撤回观测的 `measuredAt` 严格大于 `sampledAfterMs`（所有者时钟），通过 `release?: Readonly<StorageDeclineRelease>` 绑定任何先前的 `approval-won` 保护，提交 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`，并仅在确认控制器已在 `revision + 1` 记录 `declined` 且无应用回执后返回 `true`（`StorageJobJournal.withdrawalDigest?` 提供证明摘要）。缺少确认将使该义务保持未决状态。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)` 与独占恢复会话分配（`guardStorageRecovery` / `readStorageRecovery`）**：在所有者意外丢失后，在严格更新的 `successor` 执行授权（更高的 epoch 且具有相同的根策略摘要）下，针对已证明已提交、已过期、已提交执行（submitted）且已版本化的作业进行的紧急单次结算尝试。需要 `readFence(key)` 返回 `StorageRecovery`（`outcome: 'committed'`、`successor`、64 位十六进制 `fenceDigest`，以及在已分配恢复会话时的 `permitDigest`）、在 `successor` 下于工单过期后的两次新观测以及未变更的存储拓扑，并在账本中记录持久化的 `minimumEpoch` 下限。在恢复期间创建接收会话时，先持久化一个新的 UUIDv4 和完整的 `StorageRecoveryPermit`（包括小写 SHA-256 `effectDigest` 和全精度 `sessionDigest`），再调用 `OmnitronInfra.guardStorageRecovery({ action: 'acquire', permit })`，通过 `readStorageRecovery(permit)` 确认 `state: 'assigned'` 和 `storageRecoveryDigest(permit)`，在 `readFence(key)` 中绑定 `permitDigest` 并将 `permit` 传递给 `store.recoverCommitted`（要求观测时间严格晚于 `recoveryAcquiredMs`），确认 `state: 'settled'`，在接收端持久化，然后使用结算后的新观测以 `{ action: 'release', permit, recovery, snapshot }` 释放，直到 `readStorageRecovery(permit)` 报告 `state: 'released'`。当恢复保护处于激活状态时，准入、拒绝保护、`declineReady`（`declineCheck` 将被扣留）和所有者移交均保持阻塞，且并发恢复读取器保持被动状态。
  - **保留的提交回执（`retainCommit: true`、`store.readCommitted`、`acknowledgeStorageCommit`）**：通过在 `StorageJobPolicy` 和 `openStorageJournal` 中同时设置 `retainCommit: true` 来在**新建**日志上启用（会更改策略封装和作业版本；需要 `snapshot.commitReceipts === true` 以及带有 `proofSha256` + `review` 的 `StorageApproval.evidence`）。控制器在所有正在进行的保留持有和未确认结算之间预留 **256** 个共享提交槽位中的 1 个（满载时返回带 `reason: 'busy'`、`resource: 'commit limit'` 的 `paused_capacity`，不进行驱逐；回滚或取消会释放该槽位，而普通提交会原子地将其替换为结算摘要，并在收到确认前阻塞 `assertDrained()`）。即使在后续批次启动后或所有者崩溃后（带有显式 `successor` 授权），`store.readCommitted({ key, approval, authority, successor? })` 也会执行两次被动的精确键 `storageStatus` 检查（不改变最新容量采样）以及两次独立的 `readReceipt` 检查，并返回 `{ key, outcome: 'committed', settledRevision, successor?, proofSha256, review }`。请先提交本地应用事务，然后串行调用 `authority.acknowledgeStorageCommit(receipt)`（若响应丢失，每个作用域仅重复发送最后一次精确的 ACK）。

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

当将栈从旧版宿主机所有的基础设施（`postgres`、`minio`、`nominatim`）迁出时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 封装，作为显式托管协议通过本地 Unix 套接字运行：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 打印用于双向封装的托管公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 根据精确的声明摘要批准已审查的旧版绑定工单 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定封装包（capsule）封装或应用到新的输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销先前已批准的绑定工单 |

## CLI 接口 {#cli-surface}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 置备所有基础设施 |
| `omnitron infra down` | 按观测到的 Docker ID 停止并移除所属的独立容器。其卷将被保留。旧版 `--volumes` 标志会返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 查看本地宿主机清单或所选栈的已观测容器与配置 |
| `omnitron infra logs [service] [-f] [-n N]` | 持续跟踪容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端或执行一次 SQL。该命令返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 为已注册的栈审查、执行或检查迁移（包括使用 `--release --ledger` 的已准备本地发布迁移），或按依赖顺序运行独立的工作区迁移脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重新创建所属的独立容器并复用其现有卷。 |

当同一台宿主机上有多个栈运行相同服务时，请显式指定所属栈。CLI 会匹配项目和栈标签，并按 ID 打开所检查的容器。如果缺少限定作用域的应用数据库，命令将以错误结束。对于远程栈，请在其节点上打开终端并运行该命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 症状 | 原因 | 解决方法 |
| ------- | ----- | --- |
| 应用卡在“等待基础设施” | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个栈竞争同一端口 | 在栈设置中使用 `portOffsets` |
| 协调器持续重建容器 | 镜像已变更但缓存过期 | 运行 `docker pull` 或 `omnitron infra reset` |
| 应用中出现幽灵环境变量 | 旧服务声明未清理 | 幽灵清理器会自动处理；在保留窗口期后重新运行 |
| 健康检查通过但应用无法连接 | 网络防火墙 / Docker 网络不匹配 | 验证容器是否位于正确的网络中；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的核心作用正是自动注入该变量。请读取 `process.env.DATABASE_URL`。
- **对关键服务跳过 `critical: true`。** 若无此设置，应用会在数据库就绪前启动并直接崩溃。默认值为 `true`，请保留该设置。
- **在开发环境与预发布环境间共享同一个 `redis` 实例却不设置数据库偏移量。** 这会导致键空间冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **使用容器重置来清空数据库。** 重置操作会保留命名卷。请使用数据库自身经过审查的维护流程来修改其内容。
- **在环境变量模板中以字面量嵌入密钥。** 请使用 `${secret:X}` 模板；守护进程会在注入时解密。
- **绕过解析器而手写 Docker Compose。** 与 `omnitron.config.ts` 产生配置漂移会导致协调器反复震荡。

## 置备前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。这是一项观察操作，而非对应用钩子的试运行（dry-run）执行。它使用与置备阶段相同的解析器来解析本地基础设施计划，但不会预留端口或注册新的所有者。

即使存在显式的端口或凭据覆盖配置，自动推断的数据库与存储桶需求仍会被保留。同一容器若存在冲突声明，解析器将拒绝该计划，而不会静默采纳第一个应用的规范。无效的服务预设会导致解析失败，而不会回退到其他旧版计划。有关覆盖范围请参见[控制台就绪报告](./console.md#stacks)，有关自动化用法请参见 [CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — `infrastructure: { ... }` 所在位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服务参考](./services-reference.md) — `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) — 本子系统在整体架构中的位置
