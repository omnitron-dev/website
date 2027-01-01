---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "Postgres / Redis / S3 / 自定义容器的声明式置备。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "34ff68b3955845f2"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用声明其所需资源（Postgres 数据库、Redis 实例、自定义区块链守护进程等任何组件），所属栈负责置备缺失的服务、解析连接参数，并在应用启动时注入这些参数。节点分配或外部托管的栈则直接使用显式连接设置，而不会再置备一份这些服务的副本。

使用[拓扑工作区](./topology.md)检查部署位置与绑定关系。跨节点修复、资源感知调度和数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅置备容器本身并不能实现这些保障。

对照 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排器服务
- `service-resolver.ts` — 为每个栈选择合适提供程序
- `container-runtime.ts` — Docker 提供程序
- `stack-infra-manager.ts` — 单栈生命周期管理
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — Schema 校验
- `host-ingress.service.ts` — 共享主机入口生命周期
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
| **生态（Ecosystem）** | 整个项目存在哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用（App）** | 当前特定应用需要什么 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在 5432 端口运行包含这些数据库的 Postgres”；应用层声明“我需要通过这些环境变量访问 `main` 数据库”。解析器将两者关联起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现解决的是“应用需要什么”的问题，但并不授予每个节点置备该依赖或运行其迁移的权限。栈的 `infrastructureOwnership` 用于声明这项职责：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 栈将发现的需求与基础设施声明合并，置备服务并负责其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接设置启动应用；其 `managedOrigin` 标识源项目/栈 |
| `external` | 栈针对显式配置的现有服务启动应用；由外部运维方负责置备和迁移 |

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

控制器仍然负责源栈的基础设施。重启其节点分配不得将应用需求重新解释为新的 `sample/deployed` 容器、替换默认的数据库/Redis 端点或重新运行迁移。生成的分配会保留已解析的应用配置及其显式源绑定。这约束 Omnitron 的置备和迁移阶段；应用自有的启动钩子仍遵循应用自身的配置，且必须遵守相同的所有权策略。

非拥有模式仅适用于本地应用分配，不适用于控制器的远程/集群栈。它们会拒绝栈级基础设施声明和 `serviceOverrides`，并忽略属于其他栈的生态默认值；请显式提供应用连接配置。当仅有部分依赖为外部服务时，拥有型栈仍可使用按服务粒度的外部覆盖。所有权诊断会将这些情况与 Docker 守护进程不可用区分开来。在通过适当检查验证端点可达性、凭据和 Schema 之前，外部就绪状态保持为**未知（unknown）**；跳过置备并不能证明数据库已就绪。

当栈变为非拥有模式时，所有权刷新可以释放过时的进程内监视器，但不会停止或移除容器、更改卷或运行迁移。包含 `managedOrigin` 但没有显式所有权模式的旧版分配会按故障关闭（fail closed）处理，直至完成迁移。较早的未绑定生成配置无法通过名称识别，它需要经过审计的源绑定和兼容的运行时。新的生成器不会回溯修复正在运行的节点。

使用 `--keep-infrastructure` 进行维护停止时也会保留持久化的保留策略。经过审查的保留启动会重新检查现有原生资源，而不会置备资源或重新运行初始化设置与迁移。普通启动和自动启动无法绕过该策略。恢复保留的发布版本时，请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅当明确需要这些变更时，才选择单独审查的对账（reconciliation）。

## 就绪状态包含必需的服务初始化设置 {#readiness-includes-required-service-setup}

运行中的容器、成功的原生健康探测以及已完成的服务初始化设置是三个独立的事实，Omnitron 会同时保留这三项状态。带有 `postProvision` 的预设必须成功完成，基础设施才会进入就绪状态。PostgreSQL 数据库创建及必需扩展的安装，以及禁用匿名访问的 MinIO 存储桶创建，均属于必需的初始化设置。部分成功不允许栈报告就绪；诊断信息会指出失败的声明。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 查看初始化设置状态和原因。Console 在容器（Containers）和栈基础设施页面中展示相同依据。Docker 健康列保留原生探测结果；它可能在初始化设置失败的同时显示 `healthy`。`pending` 表示初始化设置尚未完成，`ready` 确认所观测到的容器代次已完成初始化，而 `failed` 会包含失败原因。缺失的初始化观测记录属于**未验证**；较旧的守护进程或仅原生列表无法证明初始化设置成功。当本地守护进程不可用时，未指定作用域的 `infra status` 会标记仅原生数据。

不带 `--stack` 时，清单覆盖当前机器。指定 `--stack example/dev` 时，控制器会解析公共项目和栈，然后按其已注册的所有权标签筛选本地容器。对于远程或集群栈，结果来自其各个节点。报告零个服务的节点会与未报告清单的节点区分标识。不完整的按节点覆盖率会返回非零退出码，并保留已响应节点的数据行。如果控制器无法解析所请求的栈，该命令会报告失败。

在原生健康状况允许的情况下，失败的初始化设置会以有界退避策略进行重试，这不会重启其他方面健康的容器。新的容器标识、重启时间或变更后的初始化设置声明都会使先前的确认失效。后端交接会保留观测记录；原生轮询无法擦除已失败的初始化设置。回滚后的旧版后端不会强制执行这些新的初始化诊断。

自定义预设钩子必须具备幂等性，并在任何必需步骤失败时抛出异常。PostgreSQL 扩展必须存在于所选镜像中。即使存储桶是由较旧配置创建的，MinIO 初始化重试也会恢复 `anonymous=none`。初始化设置错误使用 Titan 诊断，并在截断文本前脱敏已知的服务凭据。基础设施就绪结果并不证明应用 Schema 迁移、外部服务或端到端应用健康状况；这些由单独的检查负责。

原生回归检查 `node test/runtime/preset-readiness.mjs dist`（构建后在 `apps/omnitron` 目录下运行）需要已缓存的 PostgreSQL 和 MinIO 预设镜像。它仅创建无网络且无发布端口的私有容器，限制 CPU/内存并使用内存后备数据，并在结束后精确清理这些容器。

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
| `postgres` | database | `5432` | 可配置扩展、数据库、版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 策略 |
| `minio` | storage | `9000`（API）、`9001`（控制台） | 存储桶、配额、公开/私有访问 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持热重载 Lua |
| `tor` | daemon | 可配置 | 支持隐藏服务（Hidden service） |

预设带有版本：升级 omnitron 版本可能会改变预设默认值，但每个项目会固定自己的生态配置。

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

出于向后兼容考虑仍然有效，但统一的 `services: { ... }` 映射是今后推荐的标准形式。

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

解析器会将其与生态级声明合并，并生成每个应用的环境变量注入。

### 布尔值简写 {#shorthand-booleans}

| 声明 | 效果 |
| ---- | ---- |
| `"database": true` | 在共享 Postgres 中为该应用自动创建一个数据库；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持其他替代方案；目前仅内置 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 共享 MinIO 上的默认存储桶（除非通过 `image` / `docker.image` 固定镜像，否则基于随附的 MinIO Dockerfile 构建） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的命名存储桶 |

`database.dedicated` 和 `redis.dedicated` 存在于 TypeScript 接口中以备将来兼容，但解析器**不会读取**它们——同一栈中的每个应用共享一个 PostgreSQL 容器（各自独立的数据库）和一个 Redis 容器（各自独立的 DB 索引）。当应用需要隔离的服务器时，请使用单独的栈或显式的 `serviceOverrides.external` 主机。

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

`env` 值支持三种模板占位符：

| 模板 | 解析结果 |
| ---- | -------- |
| `${host}` | 置备器解析的主机名 / IP |
| `${port:<name>}` | 命名端口的解析后端口 |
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

在栈级别或通过环境变量设置 `networkMode`；解析器会选择匹配的变体。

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

**基础设施屏障**（`infrastructure-gate.ts`）会阻塞应用启动，直到每个 `critical: true` 的服务都处于健康状态。非关键服务按尽力而为（best-effort）原则处理。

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — 禁用置备，指向现有服务器。
- `docker: { ... }` — 覆盖 Docker 配置。
- `bareMetal: { ... }` — 覆盖裸金属配置。
- `startupTimeout?: number` — 覆盖启动就绪超时期限（毫秒）。
- `disabled: true` — 在此栈中完全跳过该服务。

覆盖也可以通过 `<appName>/<serviceName>` 键限定到应用作用域：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 技术栈的默认提供程序。该提供程序会执行以下操作：

1. 拉取镜像（如果本地不存在）。
2. 如果容器网络缺失，则创建该网络。
3. 使用声明的端口、卷和环境变量启动容器。
4. 轮询 Docker 的健康检查，直到容器状态变为健康（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期会持续进行状态协调（reconcile）——提供程序会定期验证声明的服务是否与正在运行的容器一致。发生漂移的容器将被重启；孤立容器将被移除。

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

请注意，`volumes` 是一个**映射**（`name → path | spec`）而非数组，容器环境变量字段为 `environment`（而非 `env`）。此外，不存在 `privileged` / `capabilities` 字段。

### 容器资源限制 {#container-resource-limits}

`docker.resources` 通过同一个分配器作用于服务容器和 Docker 应用：

```typescript
resources: {
  memory: '512m',
  memoryReservation: '256m',
  cpus: 0.5,
  shmSize: '64m',
}
```

内存大小使用 Docker 的二进制单位。正数的内存限制（limit）或预留（reservation）必须至少为 6 MiB；预留值不能超过非零的硬限制。预留值为软性目标，而非硬性上限。内存或 CPU 设为 0 会移除该项限制，而不会配置 swap。CPU 值必须为有限的非负数，且能够以纳秒级 CPU（nano CPU）精确表示。共享内存大小设为 0 时将采用 Docker 的默认值。如果存在顶层 `docker.shmSize`，则会覆盖 `docker.resources.shmSize`。

校验会在创建网络、卷或容器之前运行。创建完成后，Omnitron 会检查实际的 Docker `HostConfig`（包括 CPU 配额覆盖）；仅凭期望规格标签不足以证明限制已生效。同样的观测结果也会参与基础设施协调与交接接管（handoff adoption）。

**现有部署：**早期版本可能会保留资源声明而未将其传递给 Docker。现在，状态协调会将这些容器（包括有状态服务）报告为需要重建。请在维护窗口之前检查变更计划、命名卷、镜像固定版本（image pin）和实际限制。后端交接必须拒绝不匹配的基础设施，而不是静默接受；当需要重建时，容器 ID 预期会替换为新 ID。现有的命名卷会被复用，但替换容器会中断服务。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷会按需创建，并在容器重启后保持持久化。绑定挂载（bind mount）则直接按原样读取宿主机路径。

## 裸金属提供程序 {#bare-metal-provider}

对于 `prod` 技术栈（或任何不希望使用 Docker 的环境），请声明裸金属置备（provisioning）提示信息。这些配置会告知 Omnitron 如何在目标主机上安装、定位和验证服务：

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

对于不由您管理的外部主机，建议在技术栈中使用带有 `external: { host, ports }` 的 `serviceOverride`（见下文）——这会禁用置备流程，仅负责连接配置。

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

此处不包含服务发现层（没有 `consul` / `k8s` 提供程序）——裸金属配置仅描述安装方式与磁盘目录布局。运行中的外部端点通过 `serviceOverrides.external` 进行接入。

### 追踪宿主机软件包 {#tracking-host-packages}

在使用宿主机依赖的裸金属变体下声明这些依赖。例如，使用系统 Tor 代理的服务可以追踪宿主机发行版的稳定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 软件源会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上使用限定作用域的 `Signed-By` 密钥对其进行配置。如果未指定软件源，则会由宿主机的 APT 策略选择候选版本。诸如 `Requires=tor@default.service` 的 systemd 依赖仅用于控制服务启动顺序，不包含软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引，并报告已安装版本、候选版本、软件包锁定（hold）状态以及来源不匹配情况。管理员可以在 Console 的 **Stacks → Diagnose → Inspect hosts** 下查看相同的证据。技术栈置备在解析版本之前，会在一个无特权的私有 `0700` APT 状态目录中刷新软件包列表。预览输出会列出所有新增的传递依赖。置备过程会再次检查所选版本，并拒绝卸载、降级、更改其他已安装软件包或变更依赖集合的操作。软件包维护者脚本可能会重启服务，因此请在维护窗口内评估在线升级。软件包检查会在巡检和置备期间运行。如果您需要在两次部署之间获取更新，请在宿主机上配置定期补丁维护任务。

对于以已校验归档包（而非发行版软件包）形式分发的裸金属服务，请声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构划分的 `archives[arch]`，其中包含 `url`、`sha256` 和可选的 `directory`）。置备过程会校验归档包摘要，并使用宿主机的 Python 3.9+ 校验器将可执行文件解压到 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker 的 `tor` 预设具有独立的软件包生命周期。其 Alpine 3.24 入口脚本会在启动时从稳定分支解析 Tor（即使容器内已安装了相应软件包也是如此）。正在运行的进程在重启前会保留当前正在使用的二进制文件。请分别检查系统代理和洋葱网关（onion gateway）。

## 容器状态 {#container-state}

`OmnitronInfra` RPC 服务暴露以下状态信息：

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

只有当容器处于 `running` 状态时，健康状态才代表当前的 Docker 探针结果。处于已停止、已暂停或正在重启状态的容器会报告其生命周期状态以及 `health: none`；Docker 上一次运行所保存的探针结果不会被复用作为当前判定。仅当容器处于 `running` 状态、`exitCode` 为安全整数，且纳秒级精度比较确认 `completedAt >= startedAt` 时，`IStackInfraStatus['services'][name]` 上才会填充 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）——即使在同一毫秒内，来自早期容器实例的探针结果也会被丢弃。`healthCheck` 是最后一次已完成原生探针的诊断元数据（与聚合的 `health` 不同，在没有更新的探针完成期间，它在多次轮询中可能会重复出现）。状态保留准入（preservation admission）和 `doctor`（`infra.health-probe`）会强制要求最新的原生探针结果：如果当前 `(containerId, startedAt)` 的最新已完成探针缺失、已过期（默认超过 60 秒，或超过 `interval + timeout`）或失败（`exitCode !== 0` 或 `failingStreak > 0`），仅凭 Docker 聚合的 `healthy` 字符串已不再有效；状态保留预检会以 `probe-unverified` 阻塞。退出失败、OOM 终止及其原因仍可在 `error` 中查看。同样的读取结果也会提供给 CLI、Console（**Not ready**）和拓扑视图。

本地 Docker 守护进程重启后，如果同级容器在两分钟内重启过，则以退出码 `255` 退出的保留型 `always`/`unless-stopped` 容器会被自动恢复；重载后的检出网关（checkout gateway）会针对替换的工作进程校验其挂载目录树和 Lua 字节码（对于较旧的后端，可使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 进行桥接）。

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

该调谐器每 30 秒运行一次，同时也会按需运行（`omnitron infra up` /
`infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

在重新读取项目配置后，启动其已停止或失败的栈时会重新解析当前的基础设施声明。本地管理器和接收节点会通过相同的置备路径应用此计划。现有观察器会被复用；其首次声明并非永久缓存。启动已在运行的栈仍保持幂等性，不会部署配置变更。

变更镜像、环境变量、挂载、命令或原生健康检查会走常规的规格调谐流程。只有受影响的容器会被重建；未变更的服务保留其原生标识。命名卷保持原位不变。即使容器规格未变，更改数据库或存储桶设置也会使其先前的就绪结果失效，且必需的初始化设置必须再次成功执行。容器替换可能会中断受影响的服务：请在应用变更后的声明之前规划好该中断，并验证数据与模式（schema）的兼容性。

在替换先前的定义之前，会先解析完整的候选方案。更早的健康扫描、原生调谐和端点清理会先排空完成。针对同一栈的并发置备、停止、所有权刷新或后端交接操作，不会静默确认相互冲突的操作。失败的重试会保留观察器和已接受的期望状态，以便于诊断和后续重试。若解析无效，则会保留先前的定义不变。

移除声明会释放其观察器；这**不会**删除对应的容器或其数据。显式移除仍然需要对栈所拥有的资源执行常规的经评审停止路径。仅用于监控的所有权刷新也保持独立：它无法更改保留容器的规格。

构建完成后，可在 `apps/omnitron` 目录下运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，以测试带有保留卷哨兵的原生重新配置、幂等重试以及经评审的停止/启动流程。该测试夹具使用来自缓存镜像 `alpine:3.24` 的两个隔离容器，不发布任何端口，并在验证后仅移除其自身的容器和临时卷。

### 你停止的容器又重新启动了 {#a-container-you-stopped-comes-back}

这是运维人员最先遇到的分支情况，而且很容易被误认为是其他问题。**未在运行的已声明服务会在一个周期（tick）内被重新启动**——在你停止它之后最多 30 秒，`docker stop` 看起来就像被撤销了一样。守护进程会记录日志 `Service not running — auto-restarting`。

在尝试针对基础设施复现故障之前，这一点非常值得了解：`docker stop sample-dev-redis` 的效果只会持续到下一个调谐周期，而不会让服务保持停止状态。容器自身的 `RestartCount` 仍保持为 `0`——这并非 Docker 所为——而 `StartedAt` 会向前推进，借此你可以将其与 Docker 的重启策略区分开来。若要让服务保持停止状态，请通过 `omnitron infra down` 来停止它（这属于已声明的意图，而非调谐器需要纠正的状态漂移），或者运行一个不受守护进程管理的一次性容器。

### 何时停止重试 {#when-it-stops-trying}

失败的重启会进入指数退避：从 30 秒开始，每次翻倍，上限为 15 分钟。恢复一个正在运行但处于 **unhealthy** 状态的容器也使用相同的延迟机制，并会计入每一次重建尝试，包括创建成功但新容器尚未变为健康的尝试。`starting` 状态、未知健康状态以及成功的创建调用均不代表恢复完成。当观察到运行中的容器为 `healthy`（或未声明原生探针），且没有失败的必需初始化设置时，该延迟会被清除。退避状态在守护进程的诊断日志中始终可见。

不健康容器的恢复需要满足以下全部条件：

- 针对同一完整容器 ID 和 `StartedAt` 的不同已完成且失败的 Docker 探针结果；重复读取同一次缓存结果不计为另一次失败。
- 自首次有效观察到该不健康容器实例以来至少经过 60 秒，且在截止时间之时或之后出现了新的失败。
- 最近一次探针距今不超过 60 秒，且时间戳既不在未来，也不早于当前容器的启动时间。若缺少或存在无效的原生证据，则会保留该容器不动，并在日志中记录恢复处于等待状态的原因。
- 重试延迟已到期，且在移除前立即执行了一次新的原生检查。若容器已恢复、已重启或已被替换，则会取消该移除决策。

Docker 自身的 `restarting` 状态交由其原生重启策略处理。自动健康恢复与常规置备使用相同的单容器变更锁，并且两者都会在监控所有权交接前排空完成。只有具有匹配 Omnitron 分配标签的精确原生 ID 才能被移除。探针命令的输出不会包含在 `healthCheck` 中；该元数据仅包含完成时间和退出码，因此命令输出不会通过此诊断字段泄漏。

后端交接会保留原生失败证据和重试延迟。导入较旧的快照会开启一个新的确认窗口：历史轮询计数无法证明发生了不同的失败事件。回滚到较旧的后端会恢复该版本的恢复策略；它不会保留较新版本的安全保障机制。

如需验证 Docker 的真实探针时间戳和已耗费的宽限期，请在构建后于 `apps/omnitron` 目录下运行 `node test/runtime/native-health-recovery.mjs dist`。它会在一个一次性容器中使用缓存的 `alpine:3.24` 镜像，配置 0.25 CPU、32 MiB 内存，无网络、端口或卷。该测试会观察至少 60 秒的实际失败与恢复过程，随后仅移除其自身的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下过时的环境变量注入。幽灵清理器会清扫这些残留：

- 仅被已移除应用引用的端点 → 标记为幽灵。
- 超过保留窗口期的幽灵端点将从状态存储中删除。
- 除非显式要求，否则不会移除底层的 Docker 容器（运维人员可能希望保留其中的数据）。

## 基础设施中的密钥 {#secrets-in-infrastructure}

按服务通过 `secrets` 进行声明：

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

冒号 `:` 之前的字符串是在模板中使用的逻辑名称；`{ secret: 'X' }` 指向守护进程加密密钥存储中的一个键（`omnitron secret set X ...`）。密钥会**在注入时**解析——绝不会写入磁盘。

## 按服务配置健康检查 {#health-checks-per-service}

健康检查是一个单一的可辨识 `{ type, target }` 键值对，而不是一组嵌套的探针块：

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

共支持四种探针类型——`http`、`tcp`、`command` 以及 `jsonrpc`（用于 JSON-RPC 2.0 守护进程和 RPC 节点）。基础设施门控会依据这些探针结果来决定何时为依赖应用放行启动门控。

### 有界 JSON-RPC 探针与私有探针账户 {#bounded-jsonrpc-probes}

除非你选择启用 `boundedProbe: true`（显式指定的 `docker.healthCheck` 始终优先），否则 JSON-RPC 健康检查会保留其现有的 `CMD-SHELL` 命令和 `containerSpecHash`。切换 `boundedProbe` 会更改不可变的 Docker 健康检查配置，并且在启用或禁用两个方向上都需要执行经评审的容器替换（`--infrastructure preserve` 会拒绝规格不匹配）：

- **超时预算与安全的 `curl` 参数：** 要求外层 Docker 的 `timeout >= 2ms`（默认为 `'10s'`）。Omnitron 会将总传输时间预算设为 Docker 超时的 80%，并将连接超时设为总传输预算的一半，上限为 `2s`（最小 `1ms`；例如 `10s` → 连接超时 `2s`，`--max-time` 为 `8s`），并执行 `curl -q -sf --globoff --noproxy '*'`（禁用 `.curlrc`、代理和 URL 通配展开）。若未设置 `requireResult`，它会使用 `exec curl ... --output /dev/null` 替换外层 Shell。
- **严格的 JSON-RPC 2.0 校验（`requireResult: true`）：** 需要在容器内启用 `boundedProbe: true`、安装 `curl` 8.4+ 以及 `jq`。通过 `--max-filesize 65536`（64 KiB）限制响应大小，并验证 curl 退出码为 `0`、HTTP 状态码为 `200`，以及响应为单个 JSON-RPC 2.0 对象（`jsonrpc == "2.0"`、`id == "health"`、无 `error` 字段、`has("result")`、`.result != null`——`false` 和 `0` 均有效——且数值为有限数）。若缺少 `jq` 则探针直接失败；响应体和解析错误会被丢弃，以确保探针输出不会泄漏。
- **通过 Vault 置备的探针凭据（`probeNetrcFile` / `probeNetrcAuth`）：** 使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 置备或轮换凭据，该命令会在权限为 `0700` 的目录中写入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（文件权限 `0600`）。在 `docker.volumes` 中以只读方式挂载其**父目录**（`readonly: true`，切勿直接绑定文件本身，否则会在原子轮换时固定住旧的 inode），然后设置 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，并省略内联的 `auth`。基于 Cookie 认证的守护进程需要自定义 `command` 或 `docker.healthCheck`。

## API 网关集成 {#api-gateway-integration}

当配置了 `gateway`（预设或自定义）时，Omnitron 会根据你的 `configDir` 以及自动生成的上游映射（由 `gateway-render.ts` 和 `presets/gateway-openresty.ts` 渲染）物化生成一份 OpenResty 配置。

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

这意味着即使你的应用进程更换了端口，运维人员编写的 nginx 配置也无需更改——自动生成的上游映射始终指向当前位置。路由到本地 Unix 域套接字时请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；仅当 TCP 上游需要时，Omnitron 才会开启条件性的宿主机 TCP 防火墙规则。

## 主机归属的公共入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 主机，`OmnitronInfra` 独立于应用栈和守护进程重启，单独管理一个公共 OpenResty 容器。该容器带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略了 `omnitron.managed`、项目和栈标签，以确保拆栈和常规 `infra down` 绝不会选中它。状态信息与私有不可变证书快照存储在 `~/.omnitron/host-ingress` 中（备份时请使用受限权限）；发布过程使用 `--pull never`（针对通过 `@sha256:...` 摘要固定的镜像）、Linux `flock` 锁以及受限的容器资源配额（`1` 个 worker、`1` 个 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

只需配置一次主机（配置后设置不可变；控制监听器仅绑定到 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 以及 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主机和未知的 TLS SNI 均会被拒绝。

应用通过以完整 `(project, stack, app)` 归属元组为键的比较并交换（CAS）代次来发布路由（仅在首次发布时使用 `expectedGeneration: null`；上游限制为字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，取值范围为 `1–128 MiB`）：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（归属权、保留端口、Schema、证书 SAN/密钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 不可变暂存与真实 `nginx -t` 校验，且不修改 `current`（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布 + 环回代次确认（支持 `preparedOwnerRevision` 和初始旧版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除一个 `(project, stack, app)` 归属方，同时保持其他租户不受影响 |
| `omnitron --json infra ingress restore <manifest>` | 在 `expectedGeneration` + `expectedOwnerRevision` 保护下将一个归属方回滚至 `fromGeneration`，且不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二个租户加入之前，回滚初始 sequence-1 旧版源站接管 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚中断的发布或接管日志 |

若要在部署期间将单个租户置于维护状态而不干扰其他租户，请保留其域名、TLS 和 `reservedPorts`，并将其 locations 替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。从应用归属的主机网络源站进行初始迁移时，请在首次 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶证书 DER `certificateSha256` 探针）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下追踪已验证的前任实例。在撤回其路由之后，完整的 `stack stop` 现在可以完成原始项目的移除工作，它会验证后续服务代次、活动主机代理以及已退役的前任实例标识，同时在未完成的停止过程中阻止自动重建。请参阅 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-INGRESS.md)。

## 存储根目录与批处理预留 {#storage-roots-and-batch-reservations}

会不断占用本地卷或 MinIO 对象存储的长时间运行作业，可以通过控制器归属的 SQLite 预留机制来协调容量，而无需竞抢可用磁盘空间。使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 保存虚拟机镜像、后端存储和临时目录的实例本地文件系统标识（`device` + `inode`）（初始值可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 植入，持久化保存在 `SavedDaemonConfig.storageRoots` 下，且绝不会在 RPC 守护进程设置中暴露）。在配置了虚拟存储根目录的托管主守护进程上，这些相同的根目录还会激活[控制器指标预留保护](./observability.md#metric-persistence-and-confirmation)。

两个公共子路径暴露了共享的准入和预算辅助函数：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`）— 跨共享设备、各挂载点限制以及 VM/backing/scratch 根目录预留峰值增长空间（针对 `minio-data` 按 `2x` 增长计算），依据最新观测结果提交每个批次（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`），并在控制器重启期间保留未结算的票据。在 `StorageBatch` 上传递 `observedSettlement: true`，可要求 `submitStorage`/`settleStorage` 具有完全一致的票据，并在释放容量前要求一次匹配当前归属方和拓扑的全新写入后观测（`settleStorage({ ticket, outcome, snapshot })`）（如果旧版控制器在返回的租约中省略了 `observedSettlement: true`，`runStorageBatch` 会取消未提交的预留并返回 `{ state: 'reconcile', batch }`，而不会回退到无保护写入）。在响应丢失后，请先通过 `OmnitronInfra.storageStatus` 进行对账，然后再重新结算或提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`）— 计算每个文件系统的预留空间（容量的 1/64，限制在 1–8 GiB 之间）以及 MinIO 写入余量（未知大小分片为 1% 保底加 1 GiB，已知大小分片为 `2x`）。Console 中的 **Containers → Check space** 和 `omnitron doctor --volumes-only` 读取相同的余量值。

### 受信任存储作业与有界本地日志 {#trusted-storage-jobs}

对于必须在工作进程崩溃后恢复且不重复执行或过早释放预留容量的受信任调度器，请将 `openStorageJournal` 与 `bindStorageJob` 配对使用（请参阅 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/docs/storage-jobs.md)）：

- **策略固定（`StorageJobPolicy`）**：固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 个唯一的 `(service, role)` 目标（`role` 取值为 `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 位十六进制 `containerId`、`startedAt`、绝对路径 `mount`、正数 `maxBytes`）以及可选的 `maxScratchBytes`。任何 `'postgres-data'` 固定项都需要为同一 `service` 配备对应的 `'postgres-wal'` 固定项（反之亦然）。
- **运行时与文件系统不变量（`openStorageJournal`）**：延迟加载 `node:sqlite`，并且需要 **POSIX + 支持 `enableDefensive` 和 `StatementSync.prototype.iterate` 的 `node:sqlite`**（已测试基线：**Node.js 24.13.0**）。日志路径必须是不含符号链接的规范路径，位于归 `process.getuid()` 所有的 `0700` 目录内，并具有 `0600` 权限的单硬链接文件（建议使用 `umask 077`）以及存储在 SQLite 外部的稳定 32 字节 `integrityKey`（在 `close()` 时清零）。在配置初始化期间传递**一次** `create: true`，并在常规启动时省略它。所有元数据和每槽位记录均采用定宽填充和 HMAC-SHA256 封装，因此终态更新绝不会在满容量时使数据库膨胀，且磁盘上不会出现任何明文业务 ID、归属方、挂载点或哈希值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 默认为 `1024` 个生命周期 ID（包括已结算和已回滚的条目）。`store.capacity()` 报告 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`——在 `maxEntries = 1024` 时，`maxDatabaseBytes` 为 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 为 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），`quotaBytes` 为 `25.75 MiB`。耗尽 ID 预算或文件系统配额会抛出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`，`reason: 'limit' | 'storage'`）。
- **执行与恢复**：仅针对此前未见过的已授权操作调用 `store.approve(approval)`，持久化返回的 `StorageJobKey`，并运行 `jobs.run(key.id)`。`run(id)` 使用 `observedSettlement: true`，在消耗单次持久化结算凭据之前验证当前归属方和回执（如果访问权限在最终回执读取期间过期，则保留结算资格），并在出现任何不确定结果时返回 `{ state: 'reconcile', batch }`。重启后，在不带 `create: true` 的情况下重新打开日志，验证 `store.matchesApproval(reconstructed, savedKey)`，并调用 `jobs.reconcile(savedKey.id)`——`reconcile` 绝不会预留、提交或执行新工作，也绝不会调用 `approve()`。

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

## 保留基础设施绑定 {#retained-infrastructure-bindings}

当将栈从旧版主机归属基础设施（`postgres`、`minio`、`nominatim`）迁出时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会通过本地 Unix 套接字作为显式托管方协议运行，并使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 封装：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 打印用于双向封装的托管方公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 根据确切的声明摘要批准已审核的旧版绑定票据 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定胶囊封装或应用到新输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销先前已批准的绑定票据 |

## CLI 接口 {#cli-surface}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 配置并启动所有基础设施 |
| `omnitron infra down` | 按观测到的 Docker ID 停止并移除归属的独立容器。其卷会被保留。旧版 `--volumes` 标志会返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本地主机清单或所选栈的已观测容器与配置 |
| `omnitron infra logs [service] [-f] [-n N]` | 追踪容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端或执行一次 SQL。该命令返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 为已注册的栈审核、执行或检查迁移（包括使用 `--release --ledger` 的已准备本地发布迁移），或按依赖顺序运行独立的工作区迁移脚本。请参阅[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重建归属的独立容器并复用其现有卷。 |

当同一台主机上的多个栈拥有相同服务时，请显式选择归属栈。CLI 会匹配项目和栈标签，并按 ID 打开检视到的容器。如果缺少作用域内的应用数据库，命令将以错误终止。对于远程栈，请在其节点上打开终端并在该节点上运行命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 症状 | 原因 | 修复方法 |
| ------- | ----- | --- |
| 应用卡在 "waiting for infrastructure" | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个栈争用同一个端口 | 在栈设置中使用 `portOffsets` |
| 协调器不断重建容器 | 镜像已变更但缓存过期 | 运行 `docker pull` 或 `omnitron infra reset` |
| 应用中出现幽灵环境变量 | 旧的服务声明未清理 | 幽灵清理器会自动处理；在保留窗口期结束后重新运行 |
| 健康检查通过但应用无法连接 | 网络防火墙 / Docker 网络不匹配 | 确认容器处于正确的网络中；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的全部意义就在于自动注入它。请读取 `process.env.DATABASE_URL`。
- **在关键服务上省略 `critical: true`。** 如果没有它，应用会在数据库就绪前启动并直接崩溃。默认值为 `true`，保持默认即可。
- **在开发环境和预发布环境之间共享 `redis` 实例而不设置 DB 偏移量。** 键空间会发生冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **使用容器重置来清空数据库。** 重置会保留命名卷。请使用数据库自身经过审核的维护流程来更改其内容。
- **在环境变量模板中以字面量形式嵌入密钥。** 请使用 `${secret:X}` 模板；守护进程会在注入时解密。
- **绕过解析器手写 Docker Compose 配置。** 与 `omnitron.config.ts` 产生配置漂移会导致协调器反复震荡。

## 配置前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。这是一项观察操作，而非应用钩子的试运行。它使用与实际配置相同的解析器来解析本地基础设施计划，但不会预留端口或注册新的所有者。

自动推断的数据库和存储桶需求在显式覆盖端口或凭据后仍然有效。针对同一容器的冲突声明会直接拒绝该计划，而不是静默采用第一个应用的规范。无效的服务预设会导致解析失败，而不会回退到另一个旧版计划。有关覆盖范围请参阅[控制台就绪报告](./console.md#stacks)，有关自动化用法请参阅[CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — `infrastructure: { ... }` 的所在位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服务参考](./services-reference.md) — `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) — 该子系统的定位
