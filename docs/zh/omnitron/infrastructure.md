---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "Postgres / Redis / S3 / 自定义容器的声明式编排供应。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "541cad14af49de83"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用只需声明自己需要什么（Postgres 数据库、Redis 实例、自定义区块链守护进程，或任何其他服务）。所属堆栈会负责供应缺失的服务、解析连接参数，并在应用启动时注入这些参数。节点分配或由外部托管的堆栈则使用显式的连接设置，而不会额外供应一份这些服务的副本。

使用[拓扑工作区](./topology.md)来检查部署位置与绑定关系。跨节点修复、资源感知调度与数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅靠供应容器本身并不能实现这些保障。

已对照 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排器服务
- `service-resolver.ts` — 为每个堆栈选择合适的提供程序
- `container-runtime.ts` — Docker 提供程序
- `stack-infra-manager.ts` — 单堆栈生命周期管理
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — Schema 校验
- `host-ingress.service.ts` — 共享宿主机入口生命周期
- `host-ingress-config.ts` — 宿主机网关配置
- `infrastructure-gate.ts` — 就绪屏障（在依赖健康之前阻塞应用启动）
- `phantom-endpoint-janitor.ts` — 清理失效的解析记录
- `presets/` — 内置预设（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供程序运行时契约
- `types.ts` — 公共类型
:::

## 两层声明 {#two-layers-of-declaration}

| 层级 | 声明内容 | 位置 |
| ----- | ---------------- | ----- |
| **生态（Ecosystem）** | 整个项目中有哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用（App）** | 当前特定应用需要什么 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在 5432 端口运行 Postgres 并包含这些数据库”；应用层声明“我需要通过这些环境变量访问 `main` 数据库”。解析器负责将两者连接起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现回答了应用需要什么的问题，但这并不赋予每个节点供应相应依赖或运行其迁移的权限。堆栈的 `infrastructureOwnership` 用于声明这一职责归属：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 堆栈将发现的需求与基础设施声明合并，负责供应服务并管理其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接设置启动应用；其 `managedOrigin` 用于标识源项目/堆栈 |
| `external` | 堆栈基于显式配置的现有服务启动应用；由外部运维方负责供应与迁移 |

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

控制器仍然对源堆栈的基础设施负责。重启其节点分配时，绝不能将应用需求重新解释为新的 `sample/deployed` 容器、替换为默认的数据库/Redis 端点，或重新运行迁移。生成的分配会保留已解析的应用配置及其显式的源绑定。这约束着 Omnitron 的供应与迁移阶段；由应用自身管理的启动钩子仍遵循应用自身的配置，并且必须遵守相同的所有权策略。

非持有模式仅适用于本地应用分配，不适用于控制器的远程/集群堆栈。它们会拒绝堆栈级基础设施声明和 `serviceOverrides`，并忽略属于其他堆栈的生态默认值；请显式提供应用连接信息。当仅有部分依赖为外部服务时，持有所有权的堆栈仍可使用单服务的外部覆写（override）。所有权诊断会将这些情况与 Docker 守护进程不可用的情况区分开来。在通过适当检查验证端点可达性、凭据和 schema 之前，外部服务的就绪状态始终为**未知（unknown）**；跳过供应并不能证明数据库已就绪。

当堆栈变为非持有状态时，所有权刷新可以释放过时的进程内监视器。它不会停止或移除容器、更改卷，也不会运行迁移。带有 `managedOrigin` 但未显式指定所有权模式的旧版分配会执行故障关闭（fail closed），直至完成迁移。较早的未绑定生成配置无法通过其名称来识别；它需要经过审计的源绑定和兼容的运行时。新的生成器不会回溯修复正在运行的节点。

带有 `--keep-infrastructure` 的维护性停止同样会保留一份持久的保留策略（preservation policy）。经过审查的保留启动会重新检查现有的原生资源，而不会执行供应或重新运行初始化配置与迁移。普通启动和自动启动无法绕过该策略。恢复保留的发布版本时，请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅在确实打算应用相关变更时，才选择单独审查的对账（reconciliation）。

## 就绪状态包含必需的服务初始化 {#readiness-includes-required-service-setup}

运行中的容器、成功的原生健康探针以及完成的服务初始化配置是三个独立的事实。Omnitron 会保留这三项状态。带有 `postProvision` 的预设必须成功完成，基础设施才会进入就绪状态。PostgreSQL 数据库创建及所需扩展、以及 MinIO 存储桶创建并禁用匿名访问，均属于必需的初始化步骤。部分成功不允许堆栈报告为就绪；诊断信息会指出失败的声明。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 查看初始化状态及原因。Console 在 Containers 和堆栈基础设施视图中展示相同的依据。Docker 的 health 列仍表示原生探针结果；即便初始化失败，该列也可能显示 `healthy`。`pending` 表示初始化尚未完成，`ready` 确认针对当前观测到的容器代际已完成初始化，而 `failed` 会附带具体原因。缺少初始化观测记录表示**未验证（not verified）**；较旧的守护进程或仅原生列表无法证明初始化已成功。当本地守护进程不可用时，未指定作用域的 `infra status` 会标注仅原生数据。

不带 `--stack` 时，清单覆盖当前机器。带有 `--stack example/dev` 时，控制器会解析公开的项目和堆栈，然后根据已注册的所有权标签筛选本地容器。对于远程或集群堆栈，结果来自其各个节点。报告零个服务的节点会与未上报清单的节点分开标识。节点覆盖不完整时，命令会返回非零退出码，并保留来自已响应节点的数据行。如果控制器无法解析所请求的堆栈，命令会报告失败。

只要原生健康状况允许，失败的初始化会以有界退避策略进行重试。这不会重启原本健康的容器。新的容器标识、重启时间或变更后的初始化声明都会使先前的确认失效。后端交接会保留观测记录；原生轮询不会抹除已失败的初始化状态。较旧的后端在回滚后不会强制执行这些新的初始化诊断。

自定义预设钩子必须具有幂等性，并且在任何必需步骤失败时抛出异常。PostgreSQL 扩展必须存在于所选镜像中。即便存储桶是由较旧配置创建的，MinIO 初始化重试也会将其恢复为 `anonymous=none`。初始化错误使用 Titan 诊断机制，并在截断文本前脱敏已知的服务凭据。基础设施就绪结果并不证明应用 schema 迁移、外部服务或端到端应用健康状况已就绪；这些都有各自独立的检查。

原生回归检查 `node test/runtime/preset-readiness.mjs dist`（构建后从 `apps/omnitron` 目录运行）需要本地缓存的 PostgreSQL 和 MinIO 预设镜像。它仅创建无网络且无发布端口的私有容器，使用受限的 CPU/内存以及基于内存的数据存储，并在运行结束后移除这些精确创建的容器。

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

- **预设简写（Preset shorthand）** — `{ preset: 'postgres', config?: {...} }`。预设注册表会将其展开为完整的 `IServiceRequirement`。
- **完整需求（Full requirement）** — 直接使用 `IServiceRequirement` 对象来定义自定义服务。

### 内置预设 {#built-in-presets}

| 预设 | 类型 | 默认端口 | 说明 |
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可配置扩展、数据库、版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 策略 |
| `minio` | storage | `9000`（API）、`9001`（控制台） | 存储桶、配额、公开/私有权限 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持热重载的 Lua |
| `tor` | daemon | 可配置 | 支持隐蔽服务（Hidden service） |

预设具有版本控制：升级 Omnitron 版本可能会更改预设默认值，但每个项目都会固定自身的生态配置。

### 旧版格式 {#legacy-shape}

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

为了向后兼容仍可工作，但统一的 `services: { ... }` 映射是今后的规范格式。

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

解析器会将此配置与生态层声明合并，并生成每个应用的环境变量注入。

### 简写布尔值 {#shorthand-booleans}

| 声明 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共享 Postgres 中为该应用自动创建一个数据库；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持其他替代方案；目前仅内置了 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 共享 MinIO 上的默认存储桶（除非通过 `image` / `docker.image` 固定，否则基于随附的 MinIO Dockerfile 构建） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的具名存储桶 |

`database.dedicated` 和 `redis.dedicated` 存在于 TypeScript 接口中以备将来兼容，但解析器**不会读取**它们——同一个堆栈中的每个应用共享一个 PostgreSQL 容器（各自独立的数据库）和一个 Redis 容器（各自独立的 DB 索引）。当应用需要隔离的服务器时，请使用独立的堆栈或显式的 `serviceOverrides.external` 主机配置。

### 自定义基础设施 {#custom-infrastructure}

对于需要内置预设之外基础设施的应用，可在 `infrastructure: { <name>: {...} }` 下声明完整的 `IServiceRequirement`。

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

### 环境变量模板 {#env-variable-templating}

`env` 值支持三种模板占位符：

| 模板 | 解析结果 |
| -------- | ----------- |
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

应用在启动时会收到字面量 `SEARCH_URL=http://localhost:9200` 和 `SEARCH_API_KEY=<decrypted value>`。

### 网络模式 {#network-modes}

`networkMode` 允许同一份声明根据不同环境以不同方式供应：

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

在堆栈级或通过环境变量设置 `networkMode`；解析器会选择匹配的变体。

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

**基础设施屏障（infrastructure gate）**（`infrastructure-gate.ts`）会阻塞应用启动，直到所有 `critical: true` 的服务都处于健康状态。非关键服务则采用尽力而为（best-effort）策略。

## 堆栈级覆写 {#stack-level-overrides}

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — 禁用供应，指向现有服务器。
- `docker: { ... }` — 覆写 Docker 配置。
- `bareMetal: { ... }` — 覆写裸金属配置。
- `startupTimeout?: number` — 覆写启动就绪超时时间（毫秒）。
- `disabled: true` — 为当前堆栈完全跳过该服务。

覆写也可以通过 `<appName>/<serviceName>` 键名限定到单个应用作用域：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 技术栈的默认选项。该提供程序会执行以下操作：

1. 拉取镜像（如果本地不存在）。
2. 如果容器网络缺失，则创建该网络。
3. 使用声明的端口、卷和环境变量启动容器。
4. 轮询 Docker 的健康检查，直到健康（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期会持续进行状态调谐——提供程序会定期验证已声明的服务是否与正在运行的容器匹配。发生漂移的容器会被重启；孤立容器会被移除。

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

注意，`volumes` 是一个**映射**（`name → path | spec`），而非数组，并且容器环境变量字段为 `environment`（而非 `env`）。此处没有 `privileged` / `capabilities` 字段。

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

内存大小使用 Docker 的二进制单位。正数 RAM 限制或预留值必须至少为 6 MiB；预留值不能超过非零硬限制。预留值是软目标，而非硬上限。内存或 CPU 为零时会移除相应限制，而不会配置 swap。CPU 值必须是有限的非负数，且能够精确表示为纳核（nano CPU）。共享内存大小为零时使用 Docker 默认值。如果存在顶层 `docker.shmSize`，则会覆盖 `docker.resources.shmSize`。

校验会在创建网络、卷或容器之前运行。创建完成后，Omnitron 会检查实际的 Docker `HostConfig`，包括 CPU 配额覆盖；仅凭期望规格标签不足以证明限制已生效。同样的观测结果也会参与基础设施调谐和交接纳管。

**现有部署：** 早期版本可能会保留资源声明而未将其传递给 Docker。现在，调谐过程会将这些容器报告为需要重建，包括有状态服务。请在维护窗口之前检查计划、命名卷、镜像固定版本以及实际限制。后端交接必须拒绝不匹配的基础设施，而不是静默接受；当需要重建时，预期会产生替换后的容器 ID。现有命名卷会被复用，但替换容器会导致服务中断。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷按需创建，并在容器重启后依然保留。绑定挂载（bind mount）会原样从宿主机路径读取数据。

## 裸机提供程序 {#bare-metal-provider}

对于 `prod` 技术栈（或任何不希望使用 Docker 的场景），请声明裸机置备提示。这些提示会告诉 Omnitron 如何在目标主机上安装、定位和校验该服务：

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

对于不由你管理的外部主机，建议优先使用带有 `external: { host, ports }` 的技术栈 `serviceOverride`（见下文）——这会禁用置备并仅建立连接配置。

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

此处没有服务发现层（没有 `consul` / `k8s` 提供程序）——裸机配置用于描述安装方式与磁盘目录布局。实时外部端点通过 `serviceOverrides.external` 进行连接配置。

### 跟踪主机软件包 {#tracking-host-packages}

在使用主机依赖项的裸机变体下声明这些依赖。例如，使用系统 Tor 代理的服务可以跟踪宿主发行版的稳定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 软件源会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上使用限定作用域的 `Signed-By` 密钥对其进行配置。如果未指定软件源，主机的 APT 策略将选择候选版本。诸如 `Requires=tor@default.service` 之类的 systemd 依赖仅决定服务启动顺序，不包含软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引并报告已安装版本与候选版本、软件包保留状态（hold）以及软件源不匹配情况。管理员可以在 Console 中的 **Stacks → Diagnose → Inspect hosts** 下查看相同的证据。技术栈置备会在解析版本之前，于非特权私有 `0700` APT 状态目录中刷新软件包列表。预览会列出所有新增的传递依赖。置备过程会再次检查所选结果，并拒绝移除、降级、更改其他已安装软件包或变更依赖集合的操作。软件包维护者脚本可能会重启服务，因此请在维护窗口内评审在线升级。软件包检查会在检查和置备时运行。如果需要在两次部署之间进行更新，请在主机上配置定期补丁维护。

对于以经过校验的归档包（而非发行版软件包）形式交付的裸机服务，请声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构划分的 `archives[arch]`，其中包含 `url`、`sha256` 和可选的 `directory`）。置备过程会校验归档摘要，并使用主机上的 Python 3.9+ 校验器将可执行文件解压到 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker `tor` 预设具有独立的软件包生命周期。其 Alpine 3.24 入口脚本会在启动时从稳定分支解析 Tor，即使容器内已安装软件包也是如此。正在运行的进程会继续使用当前二进制文件，直到重启。请分别检查系统代理和洋葱网关。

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

`omnitron infra status` / `omnitron infra ps` 会输出此信息。

仅当容器处于 `running` 状态时，健康状态才反映当前的 Docker 探针结果。已停止、已暂停或正在重启的容器会报告其生命周期状态以及 `health: none`；Docker 在上一次运行中保存的探针结果不会被复用为当前判定。仅当容器处于 `running` 状态、`exitCode` 为安全整数，且纳秒级精度比较确认 `completedAt >= startedAt` 时，`IStackInfraStatus['services'][name]` 上的 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）才会被填充——即使在同一毫秒内，来自早期容器实例的探针也会被丢弃。`healthCheck` 是最近一次已完成的原生探针的诊断元数据（区别于聚合的 `health` 状态，并且在没有更新的探针完成前，它在多次轮询之间可能会重复出现）。保留准入与 `doctor`（`infra.health-probe`）会强制要求新鲜的原生探针：如果当前 `(containerId, startedAt)` 的最近一次已完成探针缺失、过期（默认超过 60 秒或超过 `interval + timeout`）或失败（`exitCode !== 0` 或 `failingStreak > 0`），仅凭 Docker 聚合的 `healthy` 字符串已不再足够；当一个在其他方面均健康且未变更的容器代次上存在过期或失败探针时，保留预检会报告 `probe-pending`（允许启动后验收在其观测截止时间内等待），而当无法确立探针证据时，则会以 `probe-unverified` 阻断。退出失败、OOM 终止及其原因仍可在 `error` 中查看。相同的读数会提供给 CLI、Console（**Not ready**）和拓扑视图。

本地 Docker 守护进程重启后，如果同组容器在两分钟内重启过，则以退出码 `255` 退出的保留 `always`/`unless-stopped` 容器会被自动恢复；重新加载的签出网关会对照替换后的工作进程验证其挂载目录树与 Lua 字节（对于较旧的后端，可使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 进行桥接）。

## 协调循环 {#reconcile-loop}

守护进程内部运行着一个周期性协调器（reconciler）：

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

该协调器每 30 秒运行一次，此外也可按需触发（`omnitron infra up` / `infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

重新读取项目配置后，启动处于已停止或失败状态的技术栈会再次解析当前的基础设施声明。本地管理器和接收节点会通过同一套置备（provisioning）路径应用该计划。现有观察器（observer）会被复用，其首次声明不会作为永久缓存。启动已在运行的技术栈仍保持幂等性，不会部署配置变更。

镜像、环境变量、挂载、命令或原生健康检查的变更都会经过常规的规范协调流程。只有受影响的容器会被重建，未变更的服务则保留其原生标识；具名卷也会保留在原位。即使容器规范未发生变化，修改数据库或存储桶初始化配置（setup）也会使先前的就绪结果失效，且必需的初始化步骤必须重新执行并成功。替换容器可能会导致受影响的服务中断：请在应用变更后的声明之前提前规划服务中断并验证数据/架构兼容性。

在替换原有定义之前，系统会先完整解析候选配置；此前的健康检查扫描、原生协调以及端点清理工作会先排空完成。针对同一技术栈的并发置备、停止、所有权刷新或后端交接操作，不能静默确认互相冲突的请求。如果重试失败，系统会保留观察器及已接受的期望状态，以便后续排查诊断与重试。若解析无效，原有定义将保持不变。

移除声明会释放其观察器，但**不会**删除对应的容器或其数据。若要显式移除技术栈所拥有的资源，仍需走常规的受审停止流程。仅用于监控的所有权刷新同样独立存在，它无法修改保留容器的规范。

构建完成后，可在 `apps/omnitron` 目录下运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，以测试原生重新配置、幂等重试以及带保留卷哨兵（volume sentinel）的受审停止/启动流程。该测试夹具使用基于本地缓存 `alpine:3.24` 镜像的两个隔离容器，不发布任何端口，并在验证完成后仅移除其自身创建的容器和临时卷。

### 手动停止的容器会重新启动 {#a-container-you-stopped-comes-back}

这是运维人员最先会遇到的分支行为，而且很容易被误认为是其他问题。**任何已声明但未处于运行状态的服务，都会在一个协调周期内重新启动**——在你执行 `docker stop` 后的最多 30 秒内，停止操作看起来就像被撤销了一样。守护进程会记录日志 `Service not running — auto-restarting`。

在尝试针对基础设施复现故障之前，这一点尤其值得注意：`docker stop sample-dev-redis` 的效果只会持续到下一个协调周期，而不会让服务一直保持停止状态。容器自身的 `RestartCount` 仍为 `0`——说明这并不是 Docker 触发的重启——而 `StartedAt` 时间戳会更新，借此可以将其与 Docker 的重启策略区分开来。如果想让服务持续保持停止，请通过 `omnitron infra down` 停止它（这属于已声明的意图，而不是协调器需要纠正的状态漂移），或者运行一个不受守护进程管理的临时容器。

### 何时停止重试 {#when-it-stops-trying}

重启失败后会进入指数退避：从 30 秒开始，每次翻倍，上限为 15 分钟。对运行中但处于 **unhealthy** 状态容器的恢复也会使用相同的退避延迟，并计入每一次重建尝试——即使新容器创建成功但尚未变为健康状态也不例外。`starting`、未知健康状态以及创建调用成功本身，都不代表恢复完成。只有当运行中的容器被观测为 `healthy`（或未声明原生探针）且不存在失败的必需初始化步骤时，退避延迟才会被清除。退避状态会持续显示在守护进程的诊断日志中。

触发不健康状态恢复需同时满足以下全部条件：

- 针对同一个完整容器 ID 和 `StartedAt`，存在多次不同且已完成并失败的 Docker 探针检测；重复读取同一条缓存结果不会计为新的失败。
- 自首次有效观测到该不健康容器实例起已过去至少 60 秒，且在该期限届满时或之后出现了新的失败。
- 最近一次探针时间距今不超过 60 秒，且时间戳既不在未来，也不早于当前容器的启动时间。如果缺失原生探针证据或证据无效，系统将保留容器原状，并在日志中记录恢复正在等待的原因。
- 重试退避延迟已到期，且在移除容器前立即执行了一次新的原生检查。如果此时容器已恢复、已重启或已被替换，则会取消该移除决策。

Docker 自身的 `restarting` 状态交由其原生重启策略处理。自动健康恢复与常规置备共用同一把按容器粒度的变更锁，且在交接监控所有权之前，两者都会先排空完成。只有当原生容器 ID 精确匹配且带有对应的 Omnitron 分配标签时，才允许将其移除。探针命令的输出不会包含在 `healthCheck` 中；该元数据仅包含完成时间和退出码，因此命令输出不会通过此诊断字段泄露。

后端交接会保留原生失败证据和重试延迟。导入较旧的快照会开启一个新的确认窗口：历史轮询次数不能用于证明发生了不同的失败事件。回滚到较旧版本的后端会恢复该版本的恢复策略，而不会保留新版本的安全保障机制。

如需验证 Docker 的真实探针时间戳及宽限期经过时间，可在构建完成后从 `apps/omnitron` 目录运行 `node test/runtime/native-health-recovery.mjs dist`。该测试使用缓存的 `alpine:3.24` 镜像启动一个一次性容器，配置为 0.25 CPU、32 MiB 内存，无网络、无端口也无卷。它会观测至少 60 秒的实际失败与恢复过程，随后仅移除自身创建的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下过期的环境变量注入记录。幽灵清理器（phantom janitor）负责清扫这些残留项：

- 仅被已移除应用引用的端点 → 标记为幽灵（phantom）。
- 超过保留窗口期的幽灵端点会从状态存储中删除。
- 除非显式要求，否则不会移除底层的 Docker 容器（运维人员可能希望保留其中的数据）。

## 基础设施中的密钥 {#secrets-in-infrastructure}

按服务通过 `secrets` 声明：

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

冒号 `:` 前面的字符串是在模板中使用的逻辑名称；`{ secret: 'X' }` 则指向守护进程加密密钥存储（`omnitron secret set X ...`）中的键。密钥**在注入时**解析——绝不会写入磁盘。

## 每个服务的健康检查 {#health-checks-per-service}

健康检查是一个带判别字段的 `{ type, target }` 键值对，而不是一组嵌套的探针配置块：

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

共有四种探针类型——`http`、`tcp`、`command` 以及 `jsonrpc`（用于 JSON-RPC 2.0 守护进程和 RPC 节点）。基础设施门控（infrastructure gate）利用它们来决定何时放行依赖该基础设施的应用启动。

### 有界 JSON-RPC 探针与私有探针账号 {#bounded-jsonrpc-probes}

除非显式启用 `boundedProbe: true`，否则 JSON-RPC 健康检查会继续沿用现有的 `CMD-SHELL` 命令和 `containerSpecHash`（显式配置的 `docker.healthCheck` 始终具有最高优先级）。无论是开启还是关闭 `boundedProbe`，都会改变不可变的 Docker 健康检查配置，因此两个方向的变更都需要经过受审的容器替换（`--infrastructure preserve` 会拒绝规范不匹配的变更）：

- **预算超时与安全的 `curl` 参数：** 要求外层 Docker `timeout >= 2ms`（默认 `'10s'`）。Omnitron 将总传输时间预算设为 Docker 超时的 80%，并将连接超时设为总传输时间预算的一半且上限为 `2s`（最小 `1ms`；例如 `10s` 对应 `2s` 连接超时和 `8s` 的 `--max-time`），同时执行 `curl -q -sf --globoff --noproxy '*'`（禁用 `.curlrc`、代理和 URL 通配符展开）。在未启用 `requireResult` 时，它会使用 `exec curl ... --output /dev/null` 替换外层 shell。
- **严格的 JSON-RPC 2.0 校验（`requireResult: true`）：** 要求启用 `boundedProbe: true`，且容器内安装有 `curl` 8.4+ 和 `jq`。通过 `--max-filesize 65536`（64 KiB）限制响应体大小，并校验 curl 退出码为 `0`、HTTP 状态码为 `200`，且响应为单个 JSON-RPC 2.0 对象（`jsonrpc == "2.0"`、`id == "health"`、无 `error` 字段、`has("result")`、`.result != null`——`false` 和 `0` 均为有效值——且数值为有限数）。如果缺少 `jq`，探针将判定失败；响应体和解析错误会被丢弃，以确保探针输出不会泄露。
- **严格流式配置（`resultProfile: 'strict-v1'`）：** 可选的安全加固配置，要求启用 `boundedProbe: true` 和 `requireResult: true`，外层 Docker `timeout >= 1s`，并且容器内具备 POSIX `/bin/sh`、`curl` 8.4+、`jq` 1.7+（支持 `--stream`）、GNU coreutils `timeout`（不使用 `--foreground` 的进程组信号机制），以及能够回收已退出子孙进程的容器 init 进程。`curl` 获得 Docker 超时时间的 70%（`--max-filesize 65536`），另一个独立的 `LC_ALL=C timeout --signal=KILL` 看门狗会在 80% 超时时终止整个进程组（包括卡住的 `jq` 解析器），而 `jq -ne --stream` 会在 `jq` 将其合并折叠之前，拒绝重复的顶层信封字段（包括转义拼写形式以及互不相交的对象值）、超过 `64` 层的嵌套深度，以及非有限数/NaN 数值。省略 `resultProfile` 时，生成的命令会逐字节保持原样。
- **由密钥库置备的探针凭据（`probeNetrcFile` / `probeNetrcAuth`）：** 可使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 置备或轮换凭据，该命令会写入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位于 `0700` 目录下的 `0600` 权限文件）。请在 `docker.volumes` 中以只读方式挂载其**父目录**（`readonly: true`，切勿直接绑定挂载单个文件，否则在原子轮换后会固定指向旧的 inode），然后设置 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，并省略内联的 `auth`。采用 Cookie 认证的守护进程则需要自定义 `command` 或 `docker.healthCheck`。

## API 网关集成 {#api-gateway-integration}

配置了 `gateway`（预设或自定义）后，Omnitron 会根据你的 `configDir` 以及自动生成的上游映射表（由 `gateway-render.ts` 和 `presets/gateway-openresty.ts` 渲染）实体化生成一份 OpenResty 配置。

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

这意味着即使你的应用进程更换了端口，运维人员编写的 nginx 配置也无需改动——生成的上游映射表始终指向当前地址。路由到本地 Unix 域套接字时，请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 仅在 TCP 上游有需要时才会开启条件性的宿主机 TCP 防火墙规则。

## 宿主机自管的公网入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 宿主机，`OmnitronInfra` 独立于应用栈和守护进程重启，单独管理一个公网 OpenResty 容器。它带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略 `omnitron.managed`、项目和栈标签，以确保栈拆解和常规 `infra down` 永远不会选中它。状态信息与不可变的私有证书快照保存在 `~/.omnitron/host-ingress` 中（备份时应设置严格权限）；发布时会对通过 `@sha256:...` 摘要固定的镜像使用 `--pull never`，并结合 Linux `flock` 文件锁以及有界容器资源限制（`1` 个工作进程、`1` 个 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

只需在宿主机上配置一次（配置完成后设置不可变；控制监听器仅绑定到 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 以及 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主机名和未知的 TLS SNI 均会被拒绝。

应用通过以完整 `(project, stack, app)` 所有者元组为键的比较并交换（CAS）代次来发布路由（仅在首次发布时 `expectedGeneration: null`；上游地址限定为字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，允许范围为 `1–128 MiB`）：

| 命令 | 作用 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（所有权、保留端口、Schema、证书 SAN/密钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可变暂存 + 真实 `nginx -t` 校验，不修改 `current`（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布 + 回环代次确认（支持 `preparedOwnerRevision` 以及初始遗留系统的 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除单个 `(project, stack, app)` 所有者，同时保持其他租户不受影响 |
| `omnitron --json infra ingress restore <manifest>` | 在 `expectedGeneration` + `expectedOwnerRevision` 保护下，将单个所有者回滚至 `fromGeneration`，且不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二个租户加入之前，回滚初始序列号为 1 的遗留源站接管 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚中断的发布或接管日志 |

若要在部署期间将单个租户置于维护状态而不干扰其他租户，请保留其域名、TLS 和 `reservedPorts`，并将其 locations 替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要从应用自管的宿主机网络源站进行初始迁移，请在首次执行 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶证书 DER `certificateSha256` 探测值）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下跟踪已验证的前驱实例。现在，在撤回原项目的路由后，完整的 `stack stop` 可以完成对原项目的移除，同时校验后续的服务代次、活跃的宿主机代理以及已退役的前驱身份，并在停止未完成期间阻止自动重建。请参阅 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/HOST-INGRESS.md)。

## 存储根目录与批量预留 {#storage-roots-and-batch-reservations}

需要持续扩展本地卷或 MinIO 对象存储的长时间运行作业，可以通过控制器持有的 SQLite 预留机制来协调容量，而无需争抢可用磁盘空间。使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 保存虚拟机镜像、后备存储（backing storage）和暂存目录的实例本地文件系统标识（`device` + `inode`）（初始值可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设，持久化保存在 `SavedDaemonConfig.storageRoots` 下，且绝不会暴露在 RPC 守护进程设置中）。在配置了虚拟存储根目录的托管主守护进程上，这些根目录还会同时启用[控制器指标预留保护](./observability.md#metric-persistence-and-confirmation)。

三个公共子路径对外暴露了共享的准入、预算及受信任工作进程挂载辅助接口：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`，以及类型 `StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageJobKey`、`StorageRecovery`、`StorageObligation`）——跨共享设备、单挂载点限额以及虚拟机/后备/暂存根目录预留峰值增长空间（对 `minio-data` 按 `2x` 增长计入），基于最新观测结果提交每个批次（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`），并在控制器重启期间保留未完结的票据（ticket）。在 `StorageBatch` 上传入 `observedSettlement: true`，可要求 `submitStorage`/`settleStorage` 具有严格一致的票据，并在释放容量前要求提供与当前所有者及拓扑匹配的最新写入后观测结果（`settleStorage({ ticket, outcome, snapshot })`）（若旧版控制器在返回的租约中省略了 `observedSettlement: true`，`runStorageBatch` 会取消未提交的预留并返回 `{ state: 'reconcile', batch }`，而不会回退到无保护写入）。带版本的批次会在 `reserveStorage` 时发送 64 位十六进制的 `jobVersion` 和 `withdrawalDigest`（当设置了 `withdrawalDigest` 时要求 `snapshot.readyDecline === true`），并在 `reserveStorage` 与 `submitStorage` 之后分别通过 `storageStatus` 验证 `outstandingVersionDigest`、`withdrawalDigest` 和 `outstandingTopology`，然后才执行认领/运行或结算；当设置了 `withdrawalDigest` 时，如果出现容量拒绝（`paused_capacity`，包括 `insufficient` / `expired`）、返回的租约缺少 `observedSettlement: true`，或派发前票据过期，都会保留该预留并返回 `{ state: 'reconcile', batch }`，直到 `declineReady` 验证撤回并推进修订号（revision）。在准备运行时重启、回滚挂起或后端移交之前，`OmnitronDaemon` 会调用 `StorageAdmission.assertDrained()`，并在仍有任何未结算的存储占用时拒绝移交。若出现响应丢失，请先通过 `OmnitronInfra.storageStatus` 进行对账，再重新结算或提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`、`RuntimeCopyRefused`）——计算单个文件系统的预留空间（容量的 1/64，限定在 1–8 GiB 之间）和 MinIO 写入余量（对于未知大小的分片为 1% 保底加 1 GiB，对于已知大小的分片为 `2x`），并导出在预留检查于创建副本前拒绝操作时由 `omnitron --json backend install` 发出的 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）。控制台中的 **Containers → Check space**（容器 → 检查空间）和 `omnitron doctor --volumes-only` 读取的也是这些相同的余量。
- **`@omnitron-dev/omnitron/storage-bootstrap`**（`startStorageBootstrap`、`StorageBootstrapOptions<Approval>`、`StorageExecutor<Approval>`）——在受信任的所有者进程内生成一个**新的**专用单实例已安装 `BootstrapProcess`，并将一个单次认领的 `StorageExecutor` 挂载到已安装的 Titan 实例上，而不加入现有工作进程，也不从工作进程导出或配置中发现执行器。它会严格校验一个包含 9 个键的选项对象（作为原始活动入口的 `bootstrapPath`、`processName`、当发布别名与 `defineSystem().name` 不同时使用的可选 `definitionName`、精确的 `root` 构造函数、经过实时校验且 `entry.mode === 'bootstrap'` 的 `InstalledRuntimeContext`、单次认领的 `executor`、非空的 `approval`、可选的 `recoveryId`，以及在每个启动边界调用的 `current()` 存活/租约检查）。它会拒绝备用模式（standby）、`requestOnly`、`activation: 'after-ready'`、`portOffset`、`bundledModulePath`、多实例池或缺失 `afterCreate` 钩子的情况。在执行 `afterCreate(app, ModuleClass)` 之前先运行 `executor.prepareAttachment(app, root, approval, recoveryId)`，始终在 `finally` 中调用 `cancel()`，并在 `{ staged: true }` 时等待 `attached`，仅在确认 `attached === true` 时保持执行器开启，并保证在拒绝、失败或 `shutdown()` 时进行幂等的单次关闭清理。

### 受信任的存储作业与有界本地日志 {#trusted-storage-jobs}

对于必须在工作进程崩溃后仍能继续运行、且不会重复执行或过早释放已预留容量的受信任调度器，请将 `openStorageJournal` 与 `bindStorageJob` 配合使用（参见 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.48/apps/omnitron/docs/storage-jobs.md)）：

- **策略固定（`StorageJobPolicy`）与覆盖范围预检（`doctor --storage-job`）**：固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 个唯一的 `(service, role)` 目标（`role` 取值为 `'postgres-data' | 'postgres-wal' | 'minio-data'`，包含 64 位十六进制 `containerId`、`startedAt`、绝对路径 `mount`、正数 `maxBytes`）以及可选的 `maxScratchBytes`。任何 `'postgres-data'` 固定项都要求同一 `service` 具有匹配的 `'postgres-wal'` 固定项（反之亦然）。运行 `omnitron --json doctor --storage-job <policy.json>`（文件 `<= 128 KiB`，归调用者所有，无链接且无组/其他用户写权限；与 `--compare-volumes` 互斥），可在不预留空间或发送写入请求的情况下，对照单次 `OmnitronInfra.observeStorage()` 调用验证策略覆盖情况（输出包含从 1 开始的目标序号的 `data.jobCoverage`、`'scratch'`、`writeVerified: false`，以及覆盖不完整时的发现项 `infra.storage-job`）。
- **运行时与文件系统不变量（`openStorageJournal`）**：延迟加载 `node:sqlite`，并要求 **POSIX + 支持 `enableDefensive` 和 `StatementSync.prototype.iterate` 的 `node:sqlite`**（已测试基线：**Node.js 24.13.0**）。日志路径必须位于归 `process.getuid()` 所有的 `0700` 目录内，且为不含符号链接的规范路径，对应一个 `0600` 单硬链接文件（建议使用 `umask 077`），并在 SQLite 外部保存一个稳定的 32 字节 `integrityKey`（在 `close()` 时清零）。在初始化配置时仅传入**一次** `create: true`，普通启动时请省略该参数。所有元数据和每个槽位记录均采用定宽填充和 HMAC-SHA256 封装，以确保终态更新在达到容量上限时不会使数据库体积膨胀，且磁盘上不会出现明文业务 ID、所有者、挂载点或哈希值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 默认为 `1024` 个生命周期 ID（包括已结算和已回滚的条目）。`store.capacity()` 会报告 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`——在 `maxEntries = 1024` 时，`maxDatabaseBytes` 为 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 为 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），`quotaBytes` 为 `25.75 MiB`。耗尽 ID 预算或文件系统配额将抛出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`，`reason: 'limit' | 'storage'`）。
- **执行、撤回与栅栏隔离恢复（fenced recovery）**：仅针对此前未出现过的已授权操作调用 `store.approve(approval)`，持久化返回的 `StorageJobKey`，并运行 `jobs.run(key.id)`。`run(id)` 使用 `observedSettlement: true`，在执行前验证当前所有者、已持久化的作业版本、撤回证明和存储拓扑，并在出现任何不确定结果时返回 `{ state: 'reconcile', batch }`。重启后，在不带 `create: true` 的情况下重新打开日志，验证 `store.matchesApproval(reconstructed, savedKey)`，并调用 `jobs.reconcile(savedKey.id)`——`reconcile` 绝不会预留、提交或执行新任务，也绝不会调用 `approve()`。
  - **`StorageApproval.evidence` 与只读义务/认领查询**：附加可选的 `evidence: { proofSha256, review }`（两者均为小写 64 位十六进制 SHA-256），可将审批绑定到 `'storage-job/2'` 模式（需要额外 `+192` 字节的预留槽位，并在 `matchesApproval` 中严格按原样匹配；旧版审批仍为 `'storage-job/1'`）。使用 `store.readObligation(id, authority)`（`authority`：`storageStatus` + `observeStorage`）可在不签发、不认领、不提交且不结算的情况下检查未解决的带证据 `StorageObligation`（包括已过期但尚未完结的预留）；即使在所有者关闭票据之后，也可使用 `store.readClaim(key, approval)` 获取本地 `{ deadlineMs, dispatched }` 快照（过期绝不会擦除认领记录，且这两个值均不证明应用已提交）。
  - **`store.declineReady(options: StorageDeclineOptions)`**：原子地将未认领的 `'ready'` 条目转换到 `'withdrawn'`（`StorageJobEntry['state']`），提交 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`，并仅在确认控制器已在 `revision + 1` 处记录 `declined` 且无应用回执后返回 `true`（由 `StorageJobJournal.withdrawalDigest?` 提供证明摘要）。若缺少确认应答，该义务将保持未决状态。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**：针对在所有者意外丢失后、在严格更新的 `successor` 执行授权（更高的 epoch 且根策略摘要完全相同）下，已证明提交、已过期、已提交且带版本的作业进行的紧急单次尝试结算。要求 `readFence(key)` 返回 `StorageRecovery`（`outcome: 'committed'`、`successor`、64 位十六进制 `fenceDigest`）、在 `successor` 下票据过期后的两次最新观测、未发生变化的存储拓扑，并在账本中记录一个持久化的 `minimumEpoch` 下限。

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

当将技术栈从旧版宿主机持有的基础设施（`postgres`、`minio`、`nominatim`）迁出时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会通过本地 Unix 套接字作为显式托管方协议运行，并使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 密封机制：

| 命令 | 作用 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 打印用于双向密封的托管方公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 根据精确的声明摘要批准已审核的旧版绑定票据 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定封装包密封或应用到新的输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销此前已批准的绑定票据 |

## CLI 接口 {#cli-surface}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron infra up` | 置备所有基础设施 |
| `omnitron infra down` | 按观测到的 Docker ID 停止并移除归属的独立容器。其卷会保留。旧版 `--volumes` 标志会返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 查看本地主机清单，或所选堆栈的观测容器及配置 |
| `omnitron infra logs [service] [-f] [-n N]` | 跟踪输出容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地堆栈的 PostgreSQL Shell 或执行一次 SQL。该命令会返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地堆栈的 Redis Shell 或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 为已注册堆栈审查、执行或检查迁移（包括使用 `--release --ledger` 准备的本地发布迁移），或按依赖顺序运行独立的工作区迁移脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重新创建归属的独立容器并复用其现有卷。 |

当一台主机上的多个堆栈包含相同服务时，请显式选择所属堆栈。CLI 会匹配项目标签和堆栈标签，并通过 ID 打开检查到的容器。如果缺少作用域内的应用数据库，命令将以错误结束。对于远程堆栈，请在其节点上打开终端并运行该命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 症状 | 原因 | 修复方式 |
| ---- | ---- | -------- |
| 应用卡在“waiting for infrastructure” | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个堆栈争用同一端口 | 在堆栈设置中使用 `portOffsets` |
| 协调器持续重建容器 | 镜像已更改但缓存过期 | 运行 `docker pull` 或 `omnitron infra reset` |
| 应用中出现幽灵环境变量 | 旧的服务声明未清理 | 幽灵清理器（Phantom janitor）会自动处理；请在保留窗口期后重新运行 |
| 健康检查通过但应用无法连接 | 网络防火墙 / Docker 网络不匹配 | 确认容器位于正确的网络中；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的核心目的就是注入该变量。请直接读取 `process.env.DATABASE_URL`。
- **在关键服务上跳过 `critical: true`。** 若未设置该项，应用会在数据库就绪前启动并直接崩溃退出。默认值为 `true`，请保持默认设置。
- **在开发环境和预发布环境之间共享 `redis` 实例而不设置 DB 偏移。** 键空间会发生冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **使用容器重置来清空数据库。** 重置会保留命名卷。请使用数据库自身经过审查的维护流程来更改其内容。
- **在环境变量模板中以字面量嵌入密钥。** 请使用 `${secret:X}` 模板；守护进程会在注入时解密。
- **绕过解析器手写 Docker Compose 配置。** 与 `omnitron.config.ts` 产生漂移会导致协调器反复震荡重建。

## 置备前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。这是一项观测操作，而非对应用钩子的试运行（dry-run）执行。它会使用与置备过程相同的解析器来解析本地基础设施计划，且不会预留端口或注册新的所有者。

自动推断的数据库和存储桶需求在显式覆盖端口或凭据后依然保留。针对同一容器的冲突声明会直接拒绝该计划，而不是静默采用第一个应用的规范。无效的服务预设会导致解析失败，而不会回退到其他旧版计划。有关覆盖范围和自动化详情，请参阅[Console 就绪报告](./console.md#stacks)和[CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — `infrastructure: { ... }` 的定义位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服务参考](./services-reference.md) — `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) — 在整体架构中的位置
