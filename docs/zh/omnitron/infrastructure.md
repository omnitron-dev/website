---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "Postgres / Redis / S3 及自定义容器的声明式置备。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "17cb9103432824e6"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用声明自身所需（Postgres 数据库、Redis 实例、自定义区块链守护进程等任意组件），所属堆栈负责置备缺失的服务、解析连接参数并在应用启动时注入。节点分配或外部托管堆栈则直接使用显式连接配置，而不会重复置备这些服务的副本。

可使用[拓扑工作区](./topology.md)查看部署位置与绑定关系。跨节点修复、资源感知调度与数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅置备容器本身并不提供这些保障。

基于 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排服务
- `service-resolver.ts` — 为各堆栈选择匹配的提供方
- `container-runtime.ts` — Docker 提供方
- `stack-infra-manager.ts` — 单堆栈生命周期管理
- `server-registry.ts` — 裸金属连接注册表
- `config-normalizer.ts` — 模式校验
- `host-ingress.service.ts` — 共享主机入口生命周期
- `host-ingress-config.ts` — 主机网关配置
- `infrastructure-gate.ts` — 就绪屏障（在依赖健康前阻塞应用启动）
- `phantom-endpoint-janitor.ts` — 清理无效解析记录
- `presets/` — 内置预设（postgres、redis、minio、openresty、tor）
- `runtime/` — 提供方运行时契约
- `types.ts` — 公共类型
:::

## 两层声明 {#two-layers-of-declaration}

| 层级 | 声明内容 | 位置 |
| ---- | -------- | ---- |
| **生态（Ecosystem）** | 整个项目存在哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用（App）** | 当前特定应用需要什么 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在 5432 端口运行 Postgres 并包含这些数据库”；应用层声明“我需要通过这些环境变量访问 `main` 数据库”。解析器负责将二者关联起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现回答的是“应用需要什么”，但并不会赋予每个节点置备该依赖或运行其迁移的权限。堆栈的 `infrastructureOwnership` 用于声明这项职责：

| 模式 | 职责 |
| ---- | ---- |
| `stack`（默认） | 堆栈将发现的需求与基础设施声明合并，置备服务并负责其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接配置启动应用；其 `managedOrigin` 标识来源项目/堆栈 |
| `external` | 堆栈基于显式配置的现有服务启动应用；由外部运维方负责置备与迁移 |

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

控制器仍对来源堆栈的基础设施负责。重启其节点分配时，不得将应用需求重新解释为新的 `sample/deployed` 容器、替换默认数据库/Redis 端点或重新执行迁移。生成的分配配置会保留已解析的应用配置及其显式来源绑定。这约束的是 Omnitron 的置备与迁移阶段；应用自有启动钩子仍遵循应用自身配置，并必须遵守相同的所有权策略。

非自有模式仅适用于本地应用分配，不适用于控制器的远程/集群堆栈。这些模式会拒绝堆栈级基础设施声明与 `serviceOverrides`，并忽略属于其他堆栈的生态默认值；需显式提供应用连接信息。当仅有部分依赖位于外部时，自有堆栈仍可使用单服务外部覆盖配置。所有权诊断会将此类情况与 Docker 守护进程不可用区分开来。在通过相应检查验证端点可达性、凭据与数据库模式之前，外部服务的就绪状态始终为 **unknown**；跳过置备并不代表数据库已就绪。

当堆栈转为非自有模式时，所有权刷新可以释放已过时的进程内监控器，但不会停止或移除容器、修改卷或执行迁移。带有 `managedOrigin` 但缺少显式所有权模式的旧版分配配置在完成迁移前会安全阻断启动（fail closed）。较早的未绑定生成配置无法通过名称识别，需要经过审计的来源绑定及兼容的运行时；新生成器不会追溯修复正在运行的节点。

使用 `--keep-infrastructure` 执行维护性停止时，也会保留一份持久的保留策略。经过审查的保留启动会重新检查现有原生资源，而不会执行置备或重新运行初始化与迁移。普通启动和自动启动均无法绕过该策略。恢复保留的版本时请遵循[保留启动审查](./cli.md#restart-with-preserved-infrastructure)；仅在确有意图变更时，才选择单独审查的对账操作。

## 就绪状态包含必需的服务初始化 {#readiness-includes-required-service-setup}

容器处于运行状态、原生健康探针成功以及服务初始化完成是三件相互独立的事实，Omnitron 会分别保留这三项状态。带有 `postProvision` 的预设必须先成功完成，基础设施才算就绪。PostgreSQL 数据库创建与必需扩展安装，以及 MinIO 存储桶创建与禁用匿名访问，均属于必需的初始化步骤。部分成功不允许堆栈报告就绪；诊断信息会指出失败的声明项。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 查看初始化状态与原因。Console 在“Containers”和堆栈基础设施视图中展示相同的依据。Docker 健康列仍反映原生探针结果；它可能在显示 `healthy` 的同时伴随失败的初始化。`pending` 表示初始化尚未完成，`ready` 确认当前观测到的容器代次已完成初始化，`failed` 则包含具体原因。缺少初始化观测记录属于**未验证（not verified）**；较早的守护进程或仅原生列表无法证明初始化成功。当本地守护进程不可用时，未指定范围的 `infra status` 会标注仅原生数据。

不带 `--stack` 时，清单覆盖当前主机。指定 `--stack example/dev` 时，控制器会解析公开项目与堆栈，然后按已注册的所有权标签筛选本地容器。对于远程或集群堆栈，结果来自其各个节点。报告零个服务的节点会与未上报清单的节点分开标识。各节点覆盖不完整会返回非零退出码，并保留已响应节点的记录。若控制器无法解析请求的堆栈，命令将报告失败。

只要原生健康状况允许，失败的初始化会以有界退避进行重试，这不会重启原本健康的容器。新的容器标识、重启时间或变更后的初始化声明会使先前的确认失效。后端交接会保留观测记录；原生轮询不会擦除已失败的初始化状态。回滚到较早的后端版本后，旧版本不会强制执行这些新的初始化诊断。

自定义预设钩子必须具有幂等性，并在任何必需步骤失败时抛出异常。所选镜像中必须存在所需的 PostgreSQL 扩展。即使存储桶由较早配置创建，MinIO 初始化重试也会将其恢复为 `anonymous=none`。初始化错误使用 Titan 诊断，并在截断文本前脱敏已知的服务凭据。基础设施就绪结果并不代表应用数据库模式迁移、外部服务或端到端应用健康已通过验证；这些项目有各自独立的检查。

原生回归检查 `node test/runtime/preset-readiness.mjs dist`（在构建后于 `apps/omnitron` 目录下执行）需要本地已缓存 PostgreSQL 与 MinIO 预设镜像。它仅创建无网络且无发布端口的私有容器，并限制 CPU/内存及使用内存支持的存储，完成后会精准清理这些容器。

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
- **完整需求** — 直接提供用于自定义服务的 `IServiceRequirement` 对象。

### 内置预设 {#built-in-presets}

| 预设 | 类型 | 默认端口 | 说明 |
| ---- | ---- | -------- | ---- |
| `postgres` | database | `5432` | 可配置扩展、数据库和版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 策略 |
| `minio` | storage | `9000`（API）、`9001`（控制台） | 存储桶、配额、公开/私有权限 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持热重载 Lua |
| `tor` | daemon | 可配置 | 支持洋葱服务（Hidden service） |

预设具有版本化特性：升级 Omnitron 版本可能会变更预设默认值，但每个项目都会固定自身的生态配置。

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

为保持向后兼容目前仍可使用，但统一的 `services: { ... }` 映射是今后的规范格式。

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
| `"database": { "dedicated": true }` | 置备独立的 Postgres 容器 |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持多种替代方案；目前仅内置提供 `postgres`） |
| `"redis": true` | 自动分配一个 Redis 数据库索引；注入 `REDIS_URL` |
| `"redis": { "dedicated": true }` | 置备独立的 Redis 容器 |
| `"s3": true` | 共享 MinIO 上的默认存储桶 |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的命名存储桶 |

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
| `${port:<name>}` | 指定命名端口的已解析端口 |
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

可在堆栈级或通过环境变量设置 `networkMode`；解析器会选取匹配的变体。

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

**基础设施屏障**（`infrastructure-gate.ts`）会阻塞应用启动，直到所有 `critical: true` 的服务均处于健康状态。非关键服务则按尽力而为（best-effort）方式处理。

## 堆栈级覆盖 {#stack-level-overrides}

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
- `disabled: true` — 在当前堆栈中完全跳过此服务。

也可以使用 `<appName>/<serviceName>` 键将覆盖限制在应用作用域内：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

对于 `dev` / `test` 技术栈，默认使用 Docker。该提供程序会执行以下操作：

1. 拉取镜像（如果本地不存在）。
2. 如果容器网络缺失，则创建容器网络。
3. 使用声明的端口 / 卷 / 环境变量启动容器。
4. 轮询 Docker 的健康检查，直到容器健康（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期受到协调管理——提供程序会定期验证已声明的服务是否与正在运行的容器匹配。发生漂移的容器会被重启；孤立的容器会被移除。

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

请注意，`volumes` 是一个**映射**（`name → path | spec`），而不是数组，且容器环境变量字段为 `environment`（而非 `env`）。这里没有 `privileged` / `capabilities` 字段。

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

内存大小使用 Docker 的二进制单位。正的内存限制或预留必须至少为 6 MiB；预留值不能超过非零的硬限制。预留是软目标，而非硬上限。内存或 CPU 设为零会移除该限制；它不会配置交换空间。CPU 值必须为有限的非负数，且能够以纳秒级 CPU 精确表示。共享内存大小设为零时选择 Docker 默认值。如果存在顶层 `docker.shmSize`，则会覆盖 `docker.resources.shmSize`。

校验会在创建网络、卷或容器之前运行。创建之后，Omnitron 会检查实际的 Docker `HostConfig`，包括 CPU 配额覆盖设置；仅凭期望规范标签不足以证明限制已生效。相同的观测结果也会参与基础设施协调和交接接管。

**现有部署：**早期版本可能会保留资源声明而未将其传递给 Docker。如今协调过程会将这些容器（包括有状态服务）报告为需要重建。请在维护窗口之前检查变更计划、命名卷、镜像固定版本以及实际限制。后端交接必须拒绝不匹配的基础设施，而不是静默接受；当需要重建时，容器 ID 发生替换属于预期行为。现有的命名卷会被复用，但容器替换会导致服务中断。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷按需创建，并在容器重启后保留。绑定挂载按原样从宿主机路径读取数据。

## 裸金属提供程序 {#bare-metal-provider}

对于 `prod` 技术栈（或任何不希望使用 Docker 的场景），请声明裸金属置备提示。这些提示会告诉 Omnitron 如何在目标宿主机上安装 / 定位 / 校验服务：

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

对于不由您管理的外部主机，建议使用带有 `external: { host, ports }` 的技术栈 `serviceOverride`（见下文）——这会禁用置备流程，仅直接连接外部端点。

### `IBareMetalServiceConfig` {#ibaremetalserviceconfig}

```typescript
interface IBareMetalServiceConfig {
  apt?:             { latest: string[]; repository?: string };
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

此处没有服务发现层（没有 `consul` / `k8s` 提供程序）——裸金属配置仅描述安装方式与磁盘布局。实时外部端点通过 `serviceOverrides.external` 进行连接。

### 跟踪宿主机软件包 {#tracking-host-packages}

在使用宿主机依赖项的裸金属变体下声明这些依赖。例如，使用系统 Tor 代理的服务可以跟踪宿主机发行版的稳定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 软件源会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上使用作用域限定的 `Signed-By` 密钥进行配置。如果不指定软件源，则由宿主机的 APT 策略选择候选版本。像 `Requires=tor@default.service` 这样的 systemd 依赖仅用于指定服务启动顺序，不包含软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引，并报告已安装版本、候选版本、软件包锁定状态以及源不匹配情况。管理员可以在 Console 的 **Stacks → Diagnose → Inspect hosts** 下查看相同的依据。技术栈置备会在解析版本之前刷新索引。预览界面会列出所有新增的传递依赖项。置备过程会再次检查所选方案，并拒绝任何移除、降级、修改其他已安装软件包或更改依赖集合的操作。软件包维护者脚本可能会重启服务，因此请在维护窗口内审阅在线升级。软件包检查会在巡检和置备时运行。如果您需要在两次部署之间进行更新，请在宿主机上配置定时补丁维护任务。

Docker 的 `tor` 预设具有独立的软件包生命周期。其 Alpine 3.24 入口点会在启动时从稳定分支解析 Tor，即使容器中已经安装了软件包也是如此。正在运行的进程会继续使用当前二进制文件，直到被重启。请分别检查系统代理和洋葱网关。

## 容器状态 {#container-state}

`OmnitronInfra` RPC 服务暴露了以下状态结构：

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

`omnitron infra status` / `omnitron infra ps` 会输出这些信息。

仅当容器处于 `running` 状态时，健康状态才是当前的 Docker 探测结果。已停止、已暂停或正在重启的容器会报告其生命周期状态以及 `health: none`；Docker 在上一次运行中保存的探测结果不会被复用为当前判定结果。退出失败、OOM 终止及其原因仍保留在 `error` 中。同一观测结果会同时提供给 CLI、Console 和拓扑视图使用。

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

协调器每 30 秒运行一次，也会按需运行（`omnitron infra up` / `infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

重新读取项目配置后，启动已停止或失败的技术栈会再次解析当前的基础设施声明。本地管理器和接收节点会通过同一置备路径应用此计划。现有的观察器会被复用；其首次声明并非永久缓存。启动已经运行中的技术栈仍保持幂等性，不会部署配置变更。

镜像、环境变量、挂载、命令或原生健康检查的变更都会经过正常的规范协调流程。只有受影响的容器会被重建；未变更的服务会保留其原生身份标识。命名卷保持原位。即使容器规范未变，更改数据库或存储桶设置也会使先前的就绪结果失效，且必需的初始化配置必须再次成功执行。容器替换可能会中断受影响的服务：请在应用变更后的声明之前规划好服务中断窗口，并验证数据及架构兼容性。

在替换先前定义之前，会先解析完整的候选方案。早前的健康扫描、原生协调和端点清理会先排空完成。并发的置备、停止、所有权刷新或后端交接操作，无法静默确认针对同一技术栈的冲突操作。失败的重试会保留观察器及已接受的期望状态，以便诊断和重试。无效的解析结果会保持原有定义完整无损。

移除声明会释放其观察器；它**不会**删除该容器或其数据。显式移除仍需对技术栈所拥有的资源执行常规的受审阅停止路径。仅限监控的所有权刷新也保持独立：它不能更改已保留容器的规范。

构建完成后，从 `apps/omnitron` 运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，以验证带有保留卷标记的原生重配置、幂等重试以及受审阅的停止/启动流程。该测试夹具使用缓存的 `alpine:3.24` 启动两个隔离容器，不发布任何端口，并在验证完成后仅移除其自身的容器和临时卷。

### 已停止的容器会重新启动 {#a-container-you-stopped-comes-back}

这是运维人员最常遇到的分支情况，而且很容易被误认为是其他问题。**任何已声明但未运行的服务都会在一个周期内被重新启动**——在您执行 `docker stop` 后的最多 30 秒内，停止操作看起来就像被撤销了一样。守护进程会记录日志 `Service not running — auto-restarting`。

在尝试针对基础设施复现故障之前，了解这一点很有帮助：`docker stop sample-dev-redis` 只会持续到下一个协调周期，而不会让服务保持停止状态。容器自身的 `RestartCount` 仍保持为 `0`——说明不是 Docker 重启的——而 `StartedAt` 会发生变化，借此可以将其与 Docker 重启策略区分开来。要让服务保持停止状态，请通过 `omnitron infra down` 停止它（这属于已声明的意图，而不是协调器要纠正的漂移），或者运行一个不受守护进程管理的临时容器。

### 何时停止重试 {#when-it-stops-trying}

失败的重启会进入指数退避阶段：从 30 秒开始，每次翻倍，上限为 15 分钟。恢复处于运行中但**不健康**的容器也使用相同的延迟，并统计每一次重建尝试，包括创建成功但新容器尚未变为健康的尝试。`starting` 状态、未知健康状态以及成功的创建调用都不能证明恢复成功。当运行中的容器被观测为 `healthy`（或未声明原生探测），且没有失败的必需初始化配置时，该延迟会被清除。退避状态在守护进程的诊断日志中保持可见。

不健康恢复必须同时满足以下所有条件：

- 针对同一完整容器 ID 和 `StartedAt` 出现了不同的已完成且失败的 Docker 探测；重复读取一次缓存结果不计为另一次失败。
- 自首次有效观测到该不健康实例起至少已过去 60 秒，且在截止时间或之后发生了新的失败。
- 最近一次探测距今不超过 60 秒，且时间戳不在未来或早于当前容器启动时间。如果原生证据缺失或无效，则会保留容器并记录等待恢复的原因。
- 重试延迟已到期，且在移除前立即执行了一次新的原生检查。已恢复、已重启或已替换的容器会取消该移除决策。

Docker 自身的 `restarting` 状态会交由其原生重启策略处理。自动健康恢复和常规置备使用同一个逐容器变更锁，并且两者都会在移交监控所有权之前排空。只有精确匹配的原生 ID 且带有相符 Omnitron 分配标签的容器才能被移除。探测命令输出会从 `healthCheck` 中排除；该元数据仅包含完成时间和退出码，因此命令输出不会通过该诊断字段泄露。

后端交接会保留原生失败证据和重试延迟。导入较旧的快照会开启一个新的确认窗口：历史轮询计数无法证明存在不同的失败。回滚到较旧的后端会恢复该版本的恢复策略；它不会保留较新的安全保障。

要验证 Docker 真实的探测时间戳与经过的宽限期，请在构建完成后从 `apps/omnitron` 运行 `node test/runtime/native-health-recovery.mjs dist`。它会在一个一次性容器中使用缓存的 `alpine:3.24` 镜像，分配 0.25 CPU、32 MiB 内存，不配置网络、端口或卷。它会观测实际的失败和恢复过程至少 60 秒，随后仅移除其自身的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下过时的环境变量注入。幽灵清理器会清扫这些残留：

- 仅被已移除应用引用的端点 → 标记为幽灵。
- 超过保留窗口的幽灵端点会从状态存储中删除。
- 除非显式要求，否则不会移除底层的 Docker 容器（运维人员可能希望保留数据）。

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

`:` 之前的字符串是在模板中使用的逻辑名称；`{ secret: 'X' }` 引用守护进程加密密钥存储中的一个键（`omnitron secret set X ...`）。密钥**在注入时**解析——绝不会写入磁盘。

## 按服务配置健康检查 {#health-checks-per-service}

健康检查是一个单一的带判别式的 `{ type, target }` 对，而不是一组嵌套的探测块：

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

共有四种探测类型——`http`、`tcp`、`command` 以及 `jsonrpc`（最后一种用于区块链守护进程）。基础设施门控使用这些检查来决定何时为依赖应用放行启动门控。

## API 网关集成 {#api-gateway-integration}

当配置了 `gateway`（预设或自定义）时，Omnitron 会根据你的 `configDir` 以及自动生成的上游映射表生成 OpenResty 配置。该过程由 `gateway-generator.ts` 完成。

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

这意味着即使你的应用进程更换了端口，运维人员编写的 nginx 配置也无需修改——生成的上游映射表始终指向当前位置。

## CLI 接口 {#cli-surface}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 供应所有基础设施 |
| `omnitron infra down` | 根据观测到的 Docker ID 停止并移除所属的独立容器。其卷会予以保留。旧版 `--volumes` 标志将返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 查看本地主机资产清单，或所选堆栈观测到的容器及配置情况 |
| `omnitron infra logs [service] [-f] [-n N]` | 跟踪查看容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地堆栈的 PostgreSQL Shell 或执行单次 SQL。该命令会返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地堆栈的 Redis Shell 或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--dry-run]` | 按依赖顺序解析并运行工作区包的迁移脚本。使用 `--dry-run` 可检查涉及的包。 |
| `omnitron infra reset --yes` | 重新创建所属的独立容器并复用其现有卷。 |

当同一台主机上的多个堆栈包含相同的服务时，请显式选择所属堆栈。CLI 会匹配项目和堆栈标签，并按 ID 打开检测到的容器。如果缺少作用域内的应用数据库，命令将以错误结束。对于远程堆栈，请在其所在节点上打开终端并运行该命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 现象 | 原因 | 解决方法 |
| ------- | ----- | --- |
| 应用卡在“waiting for infrastructure” | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查状态；调大 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个堆栈争用同一端口 | 在堆栈设置中使用 `portOffsets` |
| 协调器持续重建容器 | 镜像已变更但缓存过期 | 运行 `docker pull` 或 `omnitron infra reset` |
| 应用中出现幽灵环境变量 | 旧的服务声明未清理 | 幽灵清理器（Phantom janitor）会自动处理；请在保留窗口期过后重新运行 |
| 健康检查通过但应用无法连接 | 网络防火墙限制 / Docker 网络不匹配 | 验证容器是否处于正确的网络中；检查 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的核心目的就是自动注入该变量。请读取 `process.env.DATABASE_URL`。
- **在关键服务上忽略 `critical: true`。** 缺少该配置时，应用会在数据库就绪前启动并直接崩溃。默认值为 `true`，请保持默认即可。
- **在开发环境和预发布环境之间共享 `redis` 实例却不配置 DB 偏移量。** 这会导致键空间冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **试图通过重置容器来清空数据库。** 重置操作会保留命名卷。请使用数据库自身经过审核的维护流程来更改其内容。
- **以字面量形式将密钥硬编码在环境变量模板中。** 请使用 `${secret:X}` 模板；守护进程会在注入时进行解密。
- **绕过解析器手写 Docker compose。** 与 `omnitron.config.ts` 产生的配置漂移会导致协调器反复震荡（thrashing）。

## 供应前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请使用 `omnitron stack diagnose <project> <stack>` 或 **Stacks → Diagnose**。这是一项只读观测操作，而非对应用钩子的空运行（dry-run）执行。它会使用与实际供应相同的解析器来解析本地基础设施计划，且不会预留端口或注册新的所有者。

自动推断的数据库与存储桶需求在显式覆盖端口或凭证后依然有效。针对同一容器的冲突声明会直接拒绝该计划，而不是静默采用第一个应用的规范。无效的服务预设会导致解析失败，而不会回退到其他旧版计划。覆盖范围详情请参阅[控制台就绪报告](./console.md#stacks)，自动化相关内容请参阅 [CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — `infrastructure: { ... }` 所在位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服务参考](./services-reference.md) — `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) — 该子系统在整体中的定位
