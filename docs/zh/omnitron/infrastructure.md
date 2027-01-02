---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "Postgres / Redis / S3 / 自定义容器的声明式置备。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "c25c763c21affd96"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用声明自身所需（Postgres 数据库、Redis 实例、自定义区块链守护进程，或任何其他服务）。所属栈（stack）会置备缺失的服务、解析连接参数，并在应用启动时注入这些参数。节点分配（node allocation）或外部托管栈则直接使用显式连接配置，而不会再置备一份服务副本。

使用[拓扑工作区](./topology.md)来检查部署位置与绑定关系。跨节点修复、资源感知调度以及数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅靠置备一个容器本身并不能提供这些保障。

已对照 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排器服务
- `service-resolver.ts` — 为每个栈选择合适的提供程序
- `container-runtime.ts` — Docker 提供程序
- `stack-infra-manager.ts` — 按栈管理生命周期
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — 模式校验
- `host-ingress.service.ts` — 共享主机入口生命周期
- `host-ingress-config.ts` — 主机网关配置
- `infrastructure-gate.ts` — 就绪屏障（在依赖健康前阻塞应用启动）
- `phantom-endpoint-janitor.ts` — 清理失效的解析结果
- `presets/` — 内置预设（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供程序运行时契约
- `types.ts` — 公共类型
:::

## 两层声明 {#two-layers-of-declaration}

| 层级 | 声明内容 | 位置 |
| ---- | -------- | ---- |
| **生态层（Ecosystem）** | 整个项目存在哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用层（App）** | 当前特定应用需要什么 | `config/default.json` → `omnitron: { ... }` |

生态层定义“我们在 5432 端口运行包含这些数据库的 Postgres”；应用层定义“我需要通过这些环境变量访问 `main` 数据库”。解析器会将这两层连接在一起。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现回答的是“应用需要什么”，但并不会授予每个节点置备该依赖或运行其迁移的权限。栈的 `infrastructureOwnership` 用于声明该职责归属：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 栈将发现的需求与基础设施声明合并，置备服务并负责其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接配置来启动应用；其 `managedOrigin` 标识源项目/栈 |
| `external` | 栈针对显式配置的现有服务启动应用；由外部运维人员负责置备和迁移 |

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

控制器仍对源栈的基础设施负责。重启其节点分配不得将应用需求重新解释为新的 `sample/deployed` 容器、替换为默认的数据库/Redis 端点或重新运行迁移。生成的分配保留了已解析的应用配置及其显式源绑定。这约束的是 Omnitron 的置备和迁移阶段；应用自有的启动钩子仍遵循应用自身的配置，并且必须遵守相同的所有权策略。

非所有权模式仅适用于本地应用分配，而不适用于控制器的远程/集群栈。它们会拒绝栈级基础设施声明和 `serviceOverrides`，并忽略属于其他栈的生态默认值；请显式提供应用连接信息。当仅部分依赖为外部服务时，拥有所有权的栈仍可使用单服务级别的外部覆盖配置。所有权诊断信息会将这些情况与 Docker 守护进程不可用的情况区分开来。在通过适当检查验证端点可达性、凭据和数据库模式之前，外部服务的就绪状态仍为 **unknown**（未知）；跳过置备并不能证明数据库已就绪。

当栈变为非所有权模式时，所有权刷新可以释放过时的进程内监视器。它不会停止或移除容器、更改数据卷或运行迁移。包含 `managedOrigin` 但缺少显式所有权模式的旧版分配会采用故障关闭（fail-closed）策略，直到完成迁移。较旧的未绑定生成配置无法仅凭名称识别；它需要经过审计的源绑定和兼容的运行时。新生成器不会追溯修复正在运行的节点。

使用 `--keep-infrastructure` 执行维护停止也会保留持久化的保护策略。经过审查的保留启动会重新检查现有的原生资源，而不会执行置备或重新运行初始化配置与迁移。普通启动和自动启动无法绕过该策略。在恢复保留的发布版本时，请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅在确实需要相关变更时，才选择单独审查的对账流程。

## 就绪状态包含必需的服务初始化配置 {#readiness-includes-required-service-setup}

运行中的容器、成功的原生健康探测，以及已完成的服务初始化配置是三件独立的事情。Omnitron 会保留这三项状态。带有 `postProvision` 的预设必须成功完成，基础设施才能进入就绪状态。PostgreSQL 数据库创建及所需扩展安装，以及关闭匿名访问的 MinIO 存储桶创建，均属于必需的初始化配置。部分成功不允许栈报告就绪；诊断信息会指出失败的声明。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 查看初始化配置状态及原因。Console 会在 Containers 和栈基础设施页面展示相同的依据。Docker 健康列仍显示原生探测结果；即使初始化配置失败，该列也可能显示为 `healthy`。`pending` 表示初始化配置尚未完成，`ready` 确认当前观察到的容器代次已完成配置，而 `failed` 则附带具体原因。缺少初始化配置观测记录代表**未验证**；较旧的守护进程或仅包含原生状态的列表无法证明配置已成功。当本地守护进程不可用时，未指定范围的 `infra status` 会标注仅含原生状态的数据。

不带 `--stack` 时，资产清单覆盖当前机器。带上 `--stack example/dev` 时，控制器会解析公共项目和栈，随后按已注册的所有权标签筛选本地容器。对于远程或集群栈，结果来自其各个节点。报告零个服务的节点会与未报告资产清单的节点区分标识。节点覆盖不完整时，命令将返回非零退出码，并保留已响应节点返回的行数据。如果控制器无法解析请求的栈，命令会报告失败。

只要原生健康状况允许，失败的初始化配置会以有界退避策略进行重试。这不会重启原本健康的容器。新的容器标识、重启时间或变更后的初始化声明会使先前的确认失效。后端交接会保留观测记录；原生轮询无法抹除失败的初始化记录。较旧的后端在回滚后不会强制执行这些新的初始化诊断检查。

自定义预设钩子必须是幂等的，并在任何必需步骤失败时抛出异常。所选镜像中必须包含所需的 PostgreSQL 扩展。即使存储桶是由旧配置创建的，MinIO 初始化重试也会将其恢复为 `anonymous=none`。初始化错误使用 Titan 诊断信息，并在截断文本前脱敏已知的服务凭据。基础设施就绪结果并不证明应用模式迁移、外部服务或端到端应用健康状态已就绪；这些都有独立的检查机制。

原生回归测试 `node test/runtime/preset-readiness.mjs dist`（在构建后于 `apps/omnitron` 目录运行）需要本地已缓存 PostgreSQL 和 MinIO 预设镜像。它只会创建无网络、无发布端口、CPU/内存受限且使用内存数据卷的私有容器，并在测试完成后精确移除这些容器。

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
| ---- | ---- | -------- | ---- |
| `postgres` | database | `5432` | 可配置扩展、数据库和版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 策略 |
| `minio` | storage | `9000`（API）、`9001`（控制台） | 存储桶、配额、公开/私有权限 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持热重载 Lua |
| `tor` | daemon | 可配置 | 支持隐匿服务（Hidden Service） |

预设具有版本化特性：升级 omnitron 版本可能会改变预设默认值，但每个项目都会固定自身的生态配置。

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

为保持向后兼容仍可工作，但统一的 `services: { ... }` 映射是今后的规范形式。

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
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持多种替代方言；目前仅内置支持 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 在共享 MinIO 上创建默认存储桶（除非通过 `image` / `docker.image` 固定镜像，否则基于内置 MinIO Dockerfile 构建） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的命名存储桶 |

`database.dedicated` 和 `redis.dedicated` 为未来兼容性而保留在 TypeScript 接口中，但解析器**不会读取**它们——同一栈中的每个应用都会共享同一个 PostgreSQL 容器（各自独立的数据库）和同一个 Redis 容器（各自独立的 DB 索引）。当某个应用需要隔离的服务器时，请使用独立的栈或显式配置 `serviceOverrides.external` 主机。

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
| ---- | -------- |
| `${host}` | 置备器解析的主机名 / IP |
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

`networkMode` 允许同一份声明在不同环境下采用不同的置备方式：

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

在栈级别或通过环境变量设置 `networkMode`；解析器会选择匹配的变体。当栈级覆盖在已经声明默认 `networkMode` 的服务上切换 `networkMode` 时，必须为当前活动的置备器（`docker` 或 `bareMetal`）声明对应的变体，并且基础配置块中存在的所有命令或模板字段（Docker 对应 `command`/`entrypoint`；裸金属对应 `unitTemplate`/`configTemplate`/`installCommand`）都必须由该变体或覆盖配置显式提供，而不能静默继承原网络模式下的命令。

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

**基础设施屏障**（`infrastructure-gate.ts`）会阻塞应用启动，直到每个 `critical: true` 的服务都处于健康状态。非关键服务则按尽力而为（best-effort）方式处理。

## 栈级别覆盖 {#stack-level-overrides}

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` —— 禁用置备，直接指向现有服务器。
- `docker: { ... }` —— 覆盖 Docker 配置。
- `bareMetal: { ... }` —— 覆盖裸机配置。
- `startupTimeout?: number` —— 覆盖启动就绪超时期限（毫秒）。
- `critical?: true` —— 将可选服务提升为该栈的必需服务；应用作用域的覆盖（`app/service`）无法放宽共享的 `critical: true` 约束。
- `internalProbeAuth?: 'basic' | 'digest'` —— 强制使用[有界 JSON-RPC 健康探测](#bounded-jsonrpc-probes)，并将专用的只读 `probe-netrc` 卷挂载到 `/run/probe/health.netrc`（`boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`，且不使用内联 `jsonrpc.auth`）。应用作用域的覆盖无法更改共享的 `internalProbeAuth`。
- `disabled: true` —— 为该栈完全跳过此服务。

覆盖配置也可以使用 `<appName>/<serviceName>` 键限定在应用作用域内：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 栈的默认提供程序。该提供程序会执行以下操作：

1. 拉取镜像（如果本地不存在）。
2. 如果容器网络不存在，则创建该网络。
3. 使用声明的端口 / 卷 / 环境变量启动容器。
4. 轮询 Docker 的健康检查，直到健康（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期会持续进行协调——提供程序会定期验证声明的服务是否与正在运行的容器一致。发生漂移的容器将被重启；孤立的容器将被移除。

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

请注意，`volumes` 是一个**映射**（`name → path | spec`），而不是数组；容器环境变量字段为 `environment`（而非 `env`）。此外，不存在 `privileged` / `capabilities` 字段。

#### 隔离的内部服务组 {#isolated-internal-service-groups}

设置 `docker.network: { name: '<group>', internal: true }` 会将服务接入一个仅限当前栈的隔离 Docker 网桥，该网桥名为 `omni-internal-<sha256([project, stack, group])>`，并带有所有权标签（`omnitron.network-group`、`omnitron.network-id`）。普通网络和缩写的 Docker 网络 ID 均会被拒绝加入内部组。内部服务会强制执行严格的加固策略：

- **禁止无人值守重启或权限提升：**`restart` 默认且必须为 `'no'`（同时禁用保留的退出码 255 无人值守重启），`critical` 不能为 `false`，禁止使用 `extraHosts`、`docker.sock` 挂载、宿主机命名空间和权限提升，且已发布的监听端口仅限回环地址（`127.0.0.1`）。
- **显式端口发布（`publishPorts`）：**将回环监听端口限制为一组非空且互不相同的命名端口列表。应用环境变量模板 `${port:<name>}` 只能引用已发布的端口，容器健康检查仍继续使用容器内部端口，且应用作用域的覆盖无法删减或扩展共享的 `publishPorts` 列表。
- **无根（Rootless）私有卷固定：**新的命名卷仅在本地无根 Docker 引擎（`name=rootless`）上从空 `_data` 目录分配，并记录 `omnitron.volume-owner`、新生成的 UUIDv4 `omnitron.volume-creation` 以及 SHA-256 `omnitron.internal-volumes` 凭据（该凭据仅在经过验证的前序重建之间继承传递）。
- **工作进程观测：**控制器会将 `managedServiceGroups` 传播至节点分配，在启动前固定容器、进程和端点标识，将该应用中的受管进程强制设为 `critical: true`，并暴露 `RUNTIME_CONTEXT.observeInternalGroup(group)`（仅当所有工作进程及其启动版本确认在线时才返回 `workersReady: true`）。请参阅[编排器 —— 内部服务观测](./orchestrator.md#internal-service-group-observation)。

### 容器资源限制 {#container-resource-limits}

`docker.resources` 通过相同的分配器同时作用于服务容器和 Docker 应用：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

内存大小使用 Docker 的二进制单位。正数的内存限制或预留量必须至少为 6 MiB；预留量不能超过非零的硬限制。预留量是一个软目标，而非硬上限。将内存或 CPU 设为零会移除该项限制，而不会配置交换空间（swap）。CPU 值必须是有限的、非负的，且能够精确表示为纳核（nano CPU）。共享内存大小为零时将使用 Docker 的默认设置。如果存在顶层 `docker.shmSize`，则会覆盖 `docker.resources.shmSize`。

校验会在创建网络、卷或容器之前运行。创建完成后，Omnitron 会检查实际的 Docker `HostConfig`（包括 CPU 配额覆盖）；仅凭期望规格标签不足以证明限制已生效。同样的观测结果也会参与基础设施协调与交接接管过程。

**现有部署：**早期版本可能会保留资源声明而未将其传递给 Docker。现在的协调流程会将这些容器（包括有状态服务）报告为需要重建。请在维护窗口之前检查变更计划、命名卷、镜像固定版本及实际限制。后端交接必须拒绝不匹配的基础设施，而不是静默接受；当需要重建时，出现替换后的容器 ID 属于预期行为。现有的命名卷会被复用，但替换容器会导致服务中断。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷按需创建，并在容器重启后保持保留。绑定挂载则直接按原样从宿主机路径读取数据。

## 裸机提供程序 {#bare-metal-provider}

对于 `prod` 栈（或任何不希望使用 Docker 的场景），可声明裸机置备提示。这些配置会告知 Omnitron 如何在目标宿主机上安装 / 定位 / 验证该服务：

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

对于不由您管理的外部宿主机，建议优先使用带有 `external: { host, ports }` 的栈级 `serviceOverride`（见下文）——这会禁用置备流程，仅建立连接配置。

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

这里没有服务发现层（没有 `consul` / `k8s` 提供程序）——裸机配置仅描述安装方式和磁盘上的目录布局。实时外部端点通过 `serviceOverrides.external` 进行连接配置。

### 追踪宿主机软件包 {#tracking-host-packages}

在使用宿主机依赖的裸机变体下声明这些依赖项。例如，使用系统级 Tor 代理的服务可以追踪宿主机发行版的稳定版软件源。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 软件源会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上使用限定作用域的 `Signed-By` 密钥对其进行配置。如果未指定软件源，则会由宿主机的 APT 策略选择候选版本。诸如 `Requires=tor@default.service` 之类的 systemd 依赖项仅用于确定服务启动顺序，不包含软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引并报告已安装版本、候选版本、软件包锁定（hold）状态以及软件源不匹配情况。管理员可以在 Console 的 **Stacks → Diagnose → Inspect hosts**（栈 → 诊断 → 检查主机）下查看相同的证据信息。栈置备会在解析版本之前，于非特权的私有 `0700` APT 状态目录中刷新软件包列表。预览输出会列出所有新增的传递依赖项。置备过程中会再次检查选定的软件包集合，并拒绝任何卸载、降级、对其他已安装软件包的更改或依赖集变更。软件包维护者脚本可能会重启服务，因此请在维护窗口内审核在线升级。软件包检查会在巡检和置备时执行。如果您需要在部署间隔期间获取更新，请在宿主机上配置计划内的补丁维护任务。

对于以经过校验的压缩包（而非发行版软件包）形式交付的裸机服务，请声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构划分的 `archives[arch]`，其中包含 `url`、`sha256` 和可选的 `directory`）。置备过程会使用宿主机上的 Python 3.9+ 校验器验证压缩包摘要，并将可执行文件解压至 `/opt/omnitron/binaries/<name>/<version>`。

Docker `tor` 预设拥有独立的软件包生命周期。其 Alpine 3.24 入口脚本会在启动时从稳定分支解析 Tor，即使容器中已经安装了软件包也是如此。正在运行的进程会继续使用当前的二进制文件，直到重启为止。请分别独立检查系统代理和洋葱网关。

## 容器状态 {#container-state}

`OmnitronInfra` RPC 服务暴露以下状态结构：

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

`omnitron infra status` / `omnitron infra ps` 会输出这些信息。

仅当容器处于 `running` 状态时，`health` 才反映当前的 Docker 探测结果。处于已停止、已暂停或正在重启状态的容器会报告其生命周期状态及 `health: none`；Docker 上一次运行保存的探测结果不会被复用为当前判定。仅当容器处于 `running` 状态、`exitCode` 为安全整数且纳秒级精度比较确认 `completedAt >= startedAt` 时，`IStackInfraStatus['services'][name]` 上才会填充 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）——即使在同一毫秒内，来自早期容器实例的探测结果也会被丢弃。`healthCheck` 是最近一次已完成的原生探测的诊断元数据（区别于聚合的 `health` 状态；在没有更新的探测完成前，它在多次轮询之间可能会重复出现）。保留准入（Preservation admission）和 `doctor`（`infra.health-probe`）会强制要求最新的原生探测结果：如果当前 `(containerId, startedAt)` 最近一次已完成的探测缺失、已过期（默认超过 60 秒或超过 `interval + timeout`）或失败（`exitCode !== 0` 或 `failingStreak > 0`），仅靠 Docker 的聚合 `healthy` 字符串已不再足够；当过期或失败的探测出现在其他方面均健康且未变更的容器代次上时，保留预检会报告 `probe-pending`（允许启动后验收在其观测期限内继续等待），而当无法建立探测证据时则会以 `probe-unverified` 阻止通过。退出失败、OOM 终止及其原因仍可在 `error` 中查看。相同的读数会同步提供给 CLI、Console（**未就绪**（Not ready））和拓扑视图。

在本地 Docker 守护进程重启后，如果同组中的其他容器在两分钟内重启过，则以退出码 `255` 退出的保留 `always`/`unless-stopped` 容器会被自动恢复；同时，重新加载的签出网关（checkout gateway）会针对替换后的工作进程验证其挂载目录树和 Lua 字节码（可使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 来兼容桥接较旧的后端）。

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

协调器每 30 秒运行一次，也支持按需触发（`omnitron infra up` / `infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

重新读取项目配置后，启动其已停止或失败的栈会重新解析当前的基础设施声明。本地管理器和接收节点通过同一套编排路径应用该计划。现有的观察器会被复用；其首次声明并不是永久缓存。启动已在运行中的栈仍保持幂等，不会部署配置变更。

镜像、环境变量、挂载卷、命令或原生健康检查的变更都会经过标准的规格协调流程。仅受影响的容器会被重建；未变更的服务会保留其原生标识。命名卷会保持原位。即使容器规格未发生变化，更改数据库或存储桶初始化设置也会使之前的就绪结果失效，且必需的初始化操作必须重新成功执行。容器替换可能会中断受影响的服务：在应用变更后的声明之前，请规划好中断窗口并验证数据与架构的兼容性。

在替换之前的定义之前，会先完整解析候选配置。此前的健康扫描、原生协调与端点清理会先排空。并发执行的编排、停止、所有权刷新或后端移交不能静默确认针对同一栈的冲突操作。失败的重试会保留观察器和已接受的期望状态，以便于诊断和重试。无效的解析结果会保持之前的定义不变。

移除某项声明会释放其观察器；但**不会**删除该容器及其数据。显式移除仍然需要针对该栈所拥有的资源走标准的审查停止路径。仅限监控的所有权刷新也保持独立：它无法更改被保留容器的规格。

构建完成后，在 `apps/omnitron` 下运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可演练原生重配置、幂等重试以及带有保留卷哨兵的审查启停流程。该测试夹具使用缓存的 `alpine:3.24` 启动两个隔离容器，不发布任何端口，并在验证完成后仅清理其自身的容器和临时卷。

### 被停止的容器会重新启动 {#a-container-you-stopped-comes-back}

这是运维人员最先遇到的分支情况，而且很容易被误认为是其他问题。**任何已声明但未运行的服务都会在下一个周期内被重新启动**——在你停止它之后最多 30 秒内，`docker stop` 看起来就会被撤销。守护进程会记录日志：`Service not running — auto-restarting`。

在尝试针对基础设施复现故障之前，了解这一点很有帮助：`docker stop sample-dev-redis` 的效果只会持续到下一个协调周期，而不会让服务保持停止状态。容器自身的 `RestartCount` 仍为 `0`（说明不是 Docker 触发的），但 `StartedAt` 会向前推进——借此即可将其与 Docker 重启策略区分开。要让服务保持停止状态，请通过 `omnitron infra down` 停止它（这属于已声明的意图，而非协调器需要纠正的漂移），或者运行一个不受守护进程管理的临时容器。

### 何时停止重试 {#when-it-stops-trying}

重启失败会进入指数退避：从 30 秒开始，翻倍增长直至 15 分钟上限。针对正在运行但处于 **unhealthy** 状态的容器进行恢复时，会使用相同的延迟策略并计入每一次重建尝试——包括虽然成功创建但新容器尚未变为健康的尝试。`starting`、未知健康状态以及一次成功的创建调用都不代表已完成恢复。只有当运行中的容器被观测为 `healthy`（或未声明原生探针），且没有失败的必需初始化操作时，才会清除该延迟。退避状态会持续显示在守护进程的诊断日志中。

不健康恢复必须同时满足以下全部条件：

- 针对同一完整容器 ID 与 `StartedAt` 的不同已完成且失败的 Docker 探针；重复读取一次缓存结果不会计为另一次失败。
- 自首次有效观测到该不健康实例起已过去至少 60 秒，且在截止时间点或之后出现了新的失败。
- 最近一次探针距今不超过 60 秒，且时间戳既不在未来，也不早于当前容器的启动时间。若缺失原生证据或证据无效，容器将保持原位，并记录等待恢复的原因。
- 重试延迟已到期，且在移除前立即执行了一次新的原生检查。已恢复、已重启或已被替换的容器会取消该移除决定。

Docker 自身的 `restarting` 状态交由其原生重启策略处理。自动健康恢复与常规编排共用同一个单容器变更锁，且两者均会在移交监控所有权之前排空。只有精确匹配的原生 ID 且带有对应 Omnitron 分配标签的容器才会被移除。探针命令的输出不会包含在 `healthCheck` 中；该元数据仅保留完成时间与退出码，因此命令输出不会通过此诊断字段泄露。

后端移交会保留原生失败证据与重试延迟。导入较旧的快照会启动一个新的确认窗口：历史轮询计数无法证明存在不同的失败事件。回滚到较旧的后端版本会恢复该版本的恢复策略，不会保留新版本的安全保障机制。

要验证 Docker 真实的探针时间戳与经过的宽限期，可在构建完成后于 `apps/omnitron` 下运行 `node test/runtime/native-health-recovery.mjs dist`。它会在单个临时容器中使用缓存的 `alpine:3.24` 镜像（0.25 CPU、32 MiB 内存，无网络、端口或卷），持续观测实际的失败与恢复过程至少 60 秒，然后在结束后仅清理其自身的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中遗留过期的环境变量注入。幽灵清理器（phantom janitor）会定期清扫这些残留项：

- 仅被已移除应用引用的端点 → 标记为幽灵（phantom）。
- 超过保留窗口期的幽灵端点会从状态存储中丢弃。
- 除非显式要求，否则底层的 Docker 容器不会被移除（运维人员可能希望保留数据）。

## 基础设施中的密钥 {#secrets-in-infrastructure}

在每个服务下通过 `secrets` 声明：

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

`:` 之前的字符串是在模板中使用的逻辑名称；`{ secret: 'X' }` 指向守护进程加密密钥存储中的一个键（`omnitron secret set X ...`）。密钥会在**注入时**解析——绝不会写入磁盘。

## 按服务配置健康检查 {#health-checks-per-service}

健康检查是一个由 `{ type, target }` 构成的单一判别联合对，而不是一组嵌套的探针块：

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

支持四种探针类型——`http`、`tcp`、`command` 以及 `jsonrpc`（用于 JSON-RPC 2.0 守护进程和 RPC 节点）。基础设施门控器利用这些检查来决定何时放行依赖应用的启动门控。

### 有界 JSON-RPC 探针与专用探针凭据 {#bounded-jsonrpc-probes}

除非你显式启用 `boundedProbe: true`（显式配置 `docker.healthCheck` 始终具有更高优先级），否则 JSON-RPC 健康检查会沿用现有的 `CMD-SHELL` 命令及 `containerSpecHash`。切换 `boundedProbe` 的开关会改变不可变的 Docker 健康检查，在两个方向上都需要经过审查的容器替换（`--infrastructure preserve` 会拒绝规格不匹配的情况）：

- **预算超时与安全 `curl` 参数：** 要求外层 Docker `timeout >= 2ms`（默认 `'10s'`）。Omnitron 将总传输时间预算设为 Docker 超时的 80%，并将连接超时设为前者的一半且上限为 `2s`（下限 `1ms`；例如 `10s` → 连接超时 `2s`、`--max-time` `8s`），并执行 `curl -q -sf --globoff --noproxy '*'`（禁用 `.curlrc`、代理以及 URL 通配符展开）。未开启 `requireResult` 时，它会用 `exec curl ... --output /dev/null` 替换外层 shell。
- **严格的 JSON-RPC 2.0 校验（`requireResult: true`）：** 需要启用 `boundedProbe: true`，且容器内具备 `curl` 8.4+ 和 `jq`。通过 `--max-filesize 65536`（64 KiB）限制响应体积，并验证 curl 退出码为 `0`、HTTP 状态码为 `200`，且返回单个 JSON-RPC 2.0 对象（`jsonrpc == "2.0"`、`id == "health"`、无 `error` 字段、`has("result")`、`.result != null`——`false` 和 `0` 均为有效值——且数值有限）。缺少 `jq` 会导致探针失败；响应体和解析错误均会被丢弃，以确保探针输出不会泄露。
- **严格流式配置文件（`resultProfile: 'strict-v1'`）：** 可选加固模式，要求同时满足 `boundedProbe: true`、`requireResult: true`、外层 Docker `timeout >= 1s`、POSIX `/bin/sh`、`curl` 8.4+、`jq` 1.7+（`--stream`）、GNU coreutils `timeout`（不使用 `--foreground` 的进程组信号机制），以及能够回收已退出子进程的容器 init 进程。`curl` 会分配到 Docker 超时的 70%（`--max-filesize 65536`），一个独立的 `LC_ALL=C timeout --signal=KILL` 看门狗会在 80% 处终止整个进程组（包括卡住的 `jq` 解析器），同时 `jq -ne --stream` 会在 `jq` 折叠结构之前拒绝重复的顶层信封字段（包括转义拼写与互不相交的对象值）、嵌套深度 `> 64` 以及非有限/NaN 数值。省略 `resultProfile` 会逐字节保留现有生成的命令。
- **由保险库预置的探针凭据（`probeNetrcFile` / `probeNetrcAuth` / `internalProbeAuth`）：** 通过 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 预置或轮换凭据，该命令会将文件写入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位于 `0700` 目录下的 `0600` 权限文件）。请在 `docker.volumes` 中以只读方式挂载其**父目录**（`readonly: true`，切勿直接绑定挂载单个文件，否则在原子轮换后会固定指向旧的 inode），随后设置 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，并省略内联 `auth`。在隔离的服务组上，设置栈覆盖配置 `internalProbeAuth: 'basic' | 'digest'` 会自动强制启用 `boundedProbe: true`、`requireResult: true`、`resultProfile: 'strict-v1'`，并创建一个挂载在 `/run/probe/health.netrc` 的专用只读 `probe-netrc` 卷（在容器创建后从本地固定的 `health.netrc` inode 填充，而不会将凭据写入摘要或回执中；此时禁止内联 `jsonrpc.auth`）。基于 Cookie 认证的守护进程需要使用自定义的 `command` 或 `docker.healthCheck`。

## API 网关集成 {#api-gateway-integration}

当配置了 `gateway`（预设或自定义）时，Omnitron 会根据你的 `configDir` 以及自动生成的上游映射（由 `gateway-render.ts` 与 `presets/gateway-openresty.ts` 渲染）具象化一份 OpenResty 配置。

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

这意味着即使你的应用进程更换了端口，由运维人员编写的 nginx 配置也无需修改——生成的上游映射始终指向当前位置。当路由到本地 Unix 域套接字时，请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 仅在 TCP 上游有需要时才会开启条件性的宿主机 TCP 防火墙规则。

## 主机持有的公共入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 主机，`OmnitronInfra` 独立于应用栈和守护进程重启，单独持有一个公共 OpenResty 容器。该容器带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略 `omnitron.managed`、项目和栈标签，以确保栈销毁和常规 `infra down` 永远不会选中它。状态和私有不可变证书快照存储在 `~/.omnitron/host-ingress` 中（备份时请使用受限权限）；发布过程使用 `--pull never` 拉取策略（针对通过 `@sha256:...` 摘要固定的镜像）、Linux `flock` 锁以及有界容器资源限制（`1` 个工作进程、`1` 个 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

只需配置一次主机（配置完成后设置不可变；控制监听器仅绑定到 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 和 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主机和未知的 TLS SNI 均会被拒绝。

应用通过以完整 `(project, stack, app)` 所有者元组为键的比较并交换（CAS）代际机制发布路由（仅在首次发布时使用 `expectedGeneration: null`；上游地址严格限制为字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，允许范围为 `1–128 MiB`）：

| 命令 | 效果 |
| ---- | ---- |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（所有权、保留端口、模式、证书 SAN/密钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可变暂存区检查 + 真实 `nginx -t` 验证，不修改 `current`（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布 + 回环代际确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除单个 `(project, stack, app)` 所有者，同时保持其他租户完好无损 |
| `omnitron --json infra ingress restore <manifest>` | 在 `expectedGeneration` + `expectedOwnerRevision` 保护下将单个所有者回滚至 `fromGeneration`，不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在第二个租户加入前，回滚初始序号为 1 的遗留源站接管 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚中断的发布或接管日志 |

要在部署期间将单个租户置于维护模式而不干扰其他租户，请保留其域名、TLS 和 `reservedPorts`，并将其位置（locations）替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。对于从应用持有的主机网络源站进行初始迁移，请在首次执行 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶证书 DER `certificateSha256` 探针）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下跟踪已验证的前任容器。在撤回原项目的路由后，完整的 `stack stop` 现在可以完成原项目的移除工作，在验证更新的服务代际、活动主机代理和已退役前任容器身份的同时，阻止未完成停止过程中的自动重建。请参阅 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-INGRESS.md)。

## 存储根目录与批次预留 {#storage-roots-and-batch-reservations}

使本地卷或 MinIO 对象存储增长的长时间运行任务，可以通过控制器持有的 SQLite 预留机制来协调容量，而不是竞抢可用磁盘空间。使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 保存虚拟机镜像、后备存储和临时目录的实例本地文件系统标识（`device` + `inode`）（初始值可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设，持久化在 `SavedDaemonConfig.storageRoots` 下，且永远不会暴露在 RPC 守护进程设置中）。在配置了虚拟存储根目录的托管主守护进程上，这些根目录同时也会激活[控制器指标预留保护](./observability.md#metric-persistence-and-confirmation)。

三个公开子路径暴露了共享的准入、预算和受信任工作进程挂载辅助接口：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`readStorageHeadroom`、`storageTopology`、`storageSuccessor`、`StorageJournalFullError`，以及类型 `StorageHeadroom`、`StoragePeak`、`StoragePeakHeadroom`、`StorageDeclineGuard`、`StorageDeclineGuardRequest`、`StorageDeclineRelease`、`StorageUnapprovedDecline`、`StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageJobKey`、`StorageRecovery`、`StorageObligation`）——在共享设备、单挂载点限制以及虚拟机/后备/临时根目录之间预留峰值增长空间（针对 `minio-data` 按 `2x` 增长计算），基于最新观测结果（`OmnitronInfra.observeStorage`、`storageStatus`、`guardStorageDecline`、`reserveStorage`、`submitStorage`、`settleStorage`）提交每个批次，并在控制器重启期间保留未结票据。在 `StorageBatch` 上传入 `observedSettlement: true` 可要求在 `submitStorage`/`settleStorage` 时进行精确深度票据相等性校验（`isDeepStrictEqual`）、在派发前对**所有**活动暂留进行完整复检（若在最新观测运行期间任何暂留发生变化则失败），并在释放容量前要求一次匹配当前所有者和拓扑的最新写入后观测（`settleStorage({ ticket, outcome, snapshot })`）（如果旧版控制器在返回的租约中省略了 `observedSettlement: true`，`runStorageBatch` 会取消未提交的预留并返回 `{ state: 'reconcile', batch }`，而不会回退到无保护的写入）。调用 `readStorageHeadroom(authority, policy, observation)`（可选传入第 4 个参数 `peak: StoragePeak`），即可使用与准入完全相同的池预算模型计算被动所有者校验基线余量（`StorageHeadroom`）或组合计划峰值余量（`StoragePeakHeadroom`，包括 `requiredBytes`、`deficitBytes` 和 `fitsPeak`），无需刷新清单或预留空间（`storageStatus({ ...scope, headroom: snapshotId })` 会将 `StorageStatus.headroom` 绑定至所有者保留的快照和实时暂留基线）。使用 `storageTopology(snapshot)` 和 `storageSuccessor(previous, successor)` 检查拓扑键并跨实例切换验证更新的执行纪元。带版本的批次会在 `reserveStorage` 时发送 64 位十六进制 `jobVersion` 和 `withdrawalDigest`（当设置 `withdrawalDigest` 时要求 `snapshot.readyDecline === true`），并在 `reserveStorage` 和 `submitStorage` 之后、认领/执行或结算之前通过 `storageStatus` 验证 `outstandingVersionDigest`、`withdrawalDigest` 和 `outstandingTopology`；当设置 `withdrawalDigest` 时，容量拒绝（`paused_capacity`，包括 `insufficient` / `expired`）、返回租约中缺少 `observedSettlement: true` 或派发前票据过期都会保留预留并返回 `{ state: 'reconcile', batch }`，直到 `declineReady` 验证撤回并推进修订版。在运行时重启准备、回滚暂留或后端移交之前，`OmnitronDaemon` 会调用 `StorageAdmission.assertDrained()`，若仍有任何未结算的存储暂留或活动拒绝守卫，则拒绝移交。在响应丢失后，请先通过 `OmnitronInfra.storageStatus` 进行对账，然后再重新结算或提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`、`RuntimeCopyRefused`）——计算每个文件系统的预留空间（容量的 1/64，限制在 1–8 GiB 之间）以及 MinIO 写入余量（未知大小分片为 1% 下限加 1 GiB，已知大小分片为 `2x`），并暴露在预留检查于创建副本前拒绝时由 `omnitron --json backend install` 发出的 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）。Console **容器 → 检查空间**与 `omnitron doctor --volumes-only` 读取相同的余量。
- **`@omnitron-dev/omnitron/storage-bootstrap`**（`startStorageBootstrap`、`StorageBootstrapOptions<Approval>`、`StorageExecutor<Approval>`）——在受信任的所有者进程内生成**新的**专用单实例已安装 `BootstrapProcess`，并将单个单次认领 `StorageExecutor` 挂载到已安装的 Titan 实例上，而无需加入现有工作进程或从工作进程导出项或配置中发现执行器。验证严格的 9 键选项对象（作为原始活动入口的 `bootstrapPath`、`processName`、当发布别名与 `defineSystem().name` 不同时使用的可选 `definitionName`、精确的 `root` 构造函数、带有 `entry.mode === 'bootstrap'` 的实时验证 `InstalledRuntimeContext`、单次认领 `executor`、非空 `approval`、可选 `recoveryId`，以及在每个启动边界调用的 `current()` 存活性/租约检查）。拒绝备用实例（standby）、`requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、多实例池或缺失的 `afterCreate` 钩子。在 `afterCreate(app, ModuleClass)` 之前运行 `executor.prepareAttachment(app, root, approval, recoveryId)`，始终在 `finally` 中调用 `cancel()`，并在 `{ staged: true }` 时等待 `attached`，仅在确认 `attached === true` 时保持执行器打开，并在拒绝、失败或 `shutdown()` 时保证幂等的单次关闭拆解。

### 受信任的存储作业与有界本地日志 {#trusted-storage-jobs}

对于必须在工作进程崩溃后仍能避免重复执行或过早释放预留容量的受信任调度器，请将 `openStorageJournal` 与 `bindStorageJob` 配对使用（参见 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/docs/storage-jobs.md)）：

- **策略固定（`StorageJobPolicy`）与覆盖预检（`doctor --storage-job`）**：
  固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 个唯一的 `(service, role)` 目标（`role` 取值为 `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 位十六进制 `containerId`、`startedAt`、绝对路径 `mount`、正整数 `maxBytes`），以及可选的 `maxScratchBytes`。任意 `'postgres-data'` 固定配置都要求为同一 `service` 配置匹配的 `'postgres-wal'` 固定项（反之亦然）。运行 `omnitron --json doctor --storage-job <policy.json>`（文件大小 `<= 128 KiB`，归调用方所有，无符号链接或组/全局写权限；与 `--compare-volumes` 互斥），可在不预留空间且不发送写入操作的情况下，针对一次 `OmnitronInfra.observeStorage()` 调用验证策略覆盖情况（返回带有从 1 开始的目标序号的 `data.jobCoverage`、`'scratch'`、`writeVerified: false`，以及在覆盖不完整时报告诊断项 `infra.storage-job`）。
- **运行时与文件系统不变量（`openStorageJournal`）**：延迟加载 `node:sqlite`，并要求 **POSIX 环境 + 支持 `enableDefensive` 和 `StatementSync.prototype.iterate` 的 `node:sqlite`**（已测试基线：**Node.js 24.13.0**）。日志路径必须是位于归 `process.getuid()` 所有的 `0700` 目录内的无符号链接规范路径，文件权限为 `0600` 且仅包含单个硬链接（建议使用 `umask 077`），并在 SQLite 外部存储稳定的 32 字节 `integrityKey`（在 `close()` 时清零）。仅在供应初始化期间传入**一次** `create: true`，普通启动时请省略该参数。所有元数据和每个槽位记录均采用定长填充和 HMAC-SHA256 封装，因此终态更新在达到容量上限时绝不会增大数据库体积，且磁盘上不会出现任何明文业务 ID、所有者、挂载点或哈希值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 默认为 `1024` 个生命周期 ID（包括已结算和已回滚的条目）。`store.capacity()` 报告 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }` —— 当 `maxEntries = 1024` 时，`maxDatabaseBytes` 为 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 为 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），`quotaBytes` 为 `25.75 MiB`。耗尽 ID 预算或文件系统配额将抛出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`，`reason: 'limit' | 'storage'`）。
- **执行、撤回与栅栏隔离恢复**：仅对此前未出现过的已授权操作调用 `store.approve(approval)`，持久化返回的 `StorageJobKey`，然后运行 `jobs.run(key.id)`。`run(id)` 使用 `observedSettlement: true`，在执行前校验当前所有者、持久化作业版本、撤回凭证及存储拓扑，并在出现任何不确定结果时返回 `{ state: 'reconcile', batch }`。重启后，在不传入 `create: true` 的情况下重新打开日志，校验 `store.matchesApproval(reconstructed, savedKey)`，然后调用 `jobs.reconcile(savedKey.id)` —— `reconcile` 绝不会预留、提交或执行新工作，也绝不会调用 `approve()`。
  - **`StorageApproval.evidence` 与只读义务/声明查询**：附加可选的 `evidence: { proofSha256, review }`（两者均为小写 64 位十六进制 SHA-256）可将批准绑定到模式 `'storage-job/2'`（额外预留 `+192` 字节槽位，在 `matchesApproval` 中需原样匹配；旧版批准仍为 `'storage-job/1'`）。使用 `store.readObligation(id, authority)`（`authority`：`storageStatus` + `observeStorage`）可在不签发、不认领、不提交且不结算的情况下检查未解决的带凭证 `StorageObligation`（包括已过期但仍未清偿的预留），并使用 `store.readClaim(key, approval)` 获取本地 `{ deadlineMs, dispatched }` 快照——即使在所有者关闭凭单后依然可用（过期绝不会清除声明，且这两个值均不能证明应用层已提交）。
  - **批准前拒绝保护（`OmnitronInfra.guardStorageDecline` 与 `TrustedJournal.declineUnapproved`）**：在 `approve()` 提交之前拒绝候选项时，通过 `guardStorageDecline` 获取持久命名空间互斥锁（`StorageDeclineGuard`，绑定到 `attemptId`、`guardId`、`owner`、`revision`、`versionDigest`、`topology` 和 SHA-256 `guardBinding`），在通过 `result: 'declined-unapproved' | 'approval-won'` 和 `receiptDigest` 释放（或在 `recovery: { successor, fenceDigest }` 下回收）之前阻塞 `reserve`、`submit`、`declineReady` 和所有者交接。在本地日志中，`store.unapprovedKey(input)`、`store.declineUnapproved(input)`（在同一日志槽位中写入终态 `'storage-job/declined-unapproved/1'` 以与 `approve()` 原子竞争）以及 `store.readUnapprovedDecline(input)` 可在应答丢失时记录并确认批准前拒绝状态。
  - **`store.declineReady(options: StorageDeclineOptions)`**：原子地将未认领的 `'ready'` 条目转换至 `'withdrawn'`（`StorageJobEntry['state']`），检查 `storageStatus({ ...scope, declineId })`（`declineCheck: { id, released, sampledAfterMs }`），要求撤回观测的 `measuredAt` 严格大于 `sampledAfterMs`（所有者时钟），通过 `release?: Readonly<StorageDeclineRelease>` 绑定先前的任意 `approval-won` 保护，提交 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })`，并仅在确认控制器已在 `revision + 1` 处记录了 `declined` 且无应用回执（由 `StorageJobJournal.withdrawalDigest?` 提供凭证摘要）后才返回 `true`。若缺少确认应答，则保持该义务处于未结状态。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**：针对在所有者意外丢失后、位于严格更新的 `successor` 执行授权（更高 epoch 且具有相同根策略摘要）下的已证明提交、已过期、已提交且带版本的作业，执行紧急单次尝试结算。要求 `readFence(key)` 返回 `StorageRecovery`（`outcome: 'committed'`、`successor`、64 位十六进制 `fenceDigest`）、凭单在 `successor` 下过期后的两次全新观测、存储拓扑保持不变，并在账本中记录持久的 `minimumEpoch` 下限。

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

将栈从旧版宿主机所有的基础设施（`postgres`、`minio`、`nominatim`）迁移出去时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会作为显式托管协议在本地 Unix 套接字上运行，并使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 密封：

| 命令 | 作用 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 打印用于双向密封的托管方公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 根据精确的声明摘要批准已审查的旧版绑定凭单 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定封装胶囊密封或应用到新的输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销此前已批准的绑定凭单 |

## CLI 接口 {#cli-surface}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 供应所有基础设施 |
| `omnitron infra down` | 按观测到的 Docker ID 停止并移除自有独立容器。其卷会保留。旧版 `--volumes` 标志会返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本地宿主机资产清单，或所选栈的观测容器与配置状态 |
| `omnitron infra logs [service] [-f] [-n N]` | 实时跟踪容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 终端或执行单次 SQL。该命令返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 为已注册的栈审查、执行或检查迁移（包括使用 `--release --ledger` 准备的本地发布迁移），或按依赖顺序运行独立工作区迁移脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重建自有独立容器并复用其现有卷。 |

当同一台宿主机上的多个栈包含相同服务时，请显式选择所属栈。CLI 会匹配项目与栈标签，并按 ID 打开所检查的容器。如果缺少作用域内的应用数据库，命令将报错退出。对于远程栈，请在其所在节点上打开终端并运行该命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 现象 | 原因 | 解决方法 |
| ------- | ----- | --- |
| 应用卡在“waiting for infrastructure” | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个栈竞争同一端口 | 在栈设置中使用 `portOffsets` |
| 协调器不断重建容器 | 镜像已变更但缓存过期 | 运行 `docker pull` 或 `omnitron infra reset` |
| 应用中出现幽灵环境变量 | 旧服务声明未清理 | 幽灵清理程序（phantom janitor）会自动处理；请在保留窗口期过后重新运行 |
| 健康检查通过但应用无法连接 | 网络防火墙 / Docker 网络不匹配 | 确认容器位于正确的网络上；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的核心目的就是注入该变量。请读取 `process.env.DATABASE_URL`。
- **在核心服务上省略 `critical: true`。** 缺少该设置时，应用会在数据库就绪前启动并直接崩溃。默认值为 `true`，请保持默认。
- **在 dev 和 staging 之间共享 `redis` 实例却不设置数据库偏移量。** 这会导致键空间冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **使用容器重置来清空数据库。** 重置会保留命名卷。请使用数据库自身经过审查的维护流程来修改其内容。
- **在环境变量模板中以字面量嵌入密钥。** 请使用 `${secret:X}` 模板；守护进程会在注入时解密。
- **绕过解析器手写 Docker Compose 配置。** 与 `omnitron.config.ts` 产生偏差会导致协调器反复抖动。

## 供应前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。这只是一次观测检查，而非应用钩子的试运行执行。它会使用与供应阶段相同的解析器来解析本地基础设施计划，且不会预留端口或注册新的所有者。

自动推断的数据库和存储桶需求在显式覆盖端口或凭据后依然保留。针对同一容器的冲突声明会直接拒绝该计划，而不会静默选择第一个应用的规格。无效的服务预设会直接导致解析失败，而不会回退到其他旧版计划。覆盖范围请参见[控制台就绪报告](./console.md#stacks)，自动化相关内容请参见 [CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) —— `infrastructure: { ... }` 所在位置
- [CLI](./cli.md#infrastructure) —— `omnitron infra ...`
- [服务参考](./services-reference.md) —— `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) —— 该部分在架构中的位置
