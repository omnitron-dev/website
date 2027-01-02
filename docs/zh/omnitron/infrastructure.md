---
sidebar_position: 8
id: "zh/omnitron/infrastructure"
slug: "/zh/docs/omnitron/infrastructure"
title: "基础设施"
description: "声明式置备 Postgres / Redis / S3 及自定义容器。"
locale: "zh"
canonicalId: "omnitron/infrastructure"
canonicalSha256: "57c167dc2c131654"
---

# 基础设施 {#infrastructure}

Omnitron 将基础设施视为**应用的声明式依赖**。应用声明自身所需的资源（Postgres 数据库、Redis 实例、自定义区块链守护进程或任何其他服务）。所属堆栈会置备缺失的服务、解析连接参数，并在应用启动时注入这些参数。节点分配或外部托管堆栈则直接使用显式连接配置，而不会再额外置备这些服务的副本。

请使用[拓扑工作区](./topology.md)检查部署分布与绑定关系。跨节点修复、资源感知调度以及数据恢复遵循[控制平面设计](./resilient-control-plane.md)；仅置备容器本身并不能实现这些保障。

已对照 `apps/omnitron/src/infrastructure/` 验证：

:::filetree{title="infrastructure/"}
- `infrastructure.service.ts` — 编排器服务
- `service-resolver.ts` — 为每个堆栈选择正确的提供程序
- `container-runtime.ts` — Docker 提供程序
- `stack-infra-manager.ts` — 单堆栈生命周期管理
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
| ----- | ---------------- | ----- |
| **生态层** | 整个项目存在哪些服务 | `omnitron.config.ts` → `infrastructure: { ... }` |
| **应用层** | 当前特定应用需要什么 | `config/default.json` → `omnitron: { ... }` |

生态层声明“我们在 5432 端口运行 Postgres，并包含这些数据库”；应用层声明“我需要访问 `main` 数据库，并使用这些环境变量”。解析器会将两者关联起来。

## 基础设施所有权 {#infrastructure-ownership}

依赖发现回答的是应用需要什么，但并不会授予每个节点置备该依赖或运行其迁移的权限。堆栈的 `infrastructureOwnership` 用于声明这项职责：

| 模式 | 职责 |
| --- | --- |
| `stack`（默认） | 堆栈将发现的需求与基础设施声明合并，置备服务并负责其迁移 |
| `controller` | 生成的本地节点分配使用控制器提供的连接配置来启动应用；其 `managedOrigin` 用于标识源项目/堆栈 |
| `external` | 堆栈针对显式配置的现有服务启动应用；由外部运维方负责置备与迁移 |

生成的分配配置会同时包含这两个字段：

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

控制器仍对源堆栈的基础设施负责。重启其节点分配时，绝不能将应用需求重新解释为新的 `sample/deployed` 容器、替换为默认的数据库/Redis 端点或重新运行迁移。生成的分配配置会保留已解析的应用配置及其显式源绑定。这一规则约束 Omnitron 的置备与迁移阶段；由应用自身持有的启动钩子仍遵循应用各自的配置，并且必须遵守相同的所有权策略。

非所有权模式仅适用于本地应用分配，而不适用于控制器的远程/集群堆栈。它们会拒绝堆栈级基础设施声明和 `serviceOverrides`，并忽略属于其他堆栈的生态层默认值；请显式提供应用连接配置。当仅有部分依赖为外部服务时，拥有所有权的堆栈仍可使用单服务的外部覆盖配置。所有权诊断能够将这些情况与 Docker 守护进程不可用区分开来。在通过适当检查验证端点可达性、凭据和 schema 之前，外部服务的就绪状态始终为 **unknown**；跳过置备并不等于数据库已准备就绪。

当堆栈转为非所有权模式时，所有权刷新会释放不再需要的进程内监视器。它不会停止或移除容器、修改卷或运行迁移。包含 `managedOrigin` 但缺少显式所有权模式的旧版分配配置会在迁移前以 fail-closed 方式拒绝启动。较早的未绑定生成配置无法仅凭名称识别；它需要经过审计的源绑定及兼容的运行时。新的生成器不会追溯修复已在运行中的节点。

使用 `--keep-infrastructure` 执行的维护停止还会保留一份持久化的保留策略。经过评审的保留启动会重新检查现有的原生资源，而不会重新置备或重新执行初始化配置与迁移。普通启动和自动启动无法绕过该策略。在恢复所保留的发布版本时，请遵循[保留启动评审](./cli.md#restart-with-preserved-infrastructure)；仅当确实需要变更时，才选择单独评审的协调操作。

## 就绪状态包含必需的服务初始化配置 {#readiness-includes-required-service-setup}

正在运行的容器、成功的原生健康探针以及已完成的服务初始化配置是三个独立的事实。Omnitron 会保留这三项状态。带有 `postProvision` 的预设必须成功完成，基础设施才会进入就绪状态。PostgreSQL 数据库创建及所需扩展安装，以及关闭匿名访问的 MinIO 存储桶创建，均属于必需的初始化配置。部分成功不允许堆栈报告为就绪；诊断信息会指出失败的声明项。

使用 `omnitron infra status --stack <project>/<stack>` 或 `omnitron stack status <project> <stack>` 查看初始化状态和原因。Console 会在 Containers 和堆栈基础设施中展示相同的证据。Docker 健康状态列仍显示原生探针结果；即使初始化失败，该列也可能显示为 `healthy`。`pending` 表示初始化尚未完成，`ready` 确认所观测容器代次已完成初始化，而 `failed` 则附带失败原因。缺少初始化观测记录意味着**未验证**；较旧的守护进程或仅原生列表无法证明初始化已成功。当本地守护进程不可用时，未指定作用域的 `infra status` 会对仅原生数据加以标注。

不带 `--stack` 时，清单覆盖当前机器。带 `--stack example/dev` 时，控制器会解析公共项目与堆栈，然后按已注册的所有权标签筛选本地容器。对于远程或集群堆栈，结果来自其各个节点。报告零个服务的节点会与未上报清单的节点区分标识。不完整的按节点覆盖会返回非零退出码，并保留已响应节点的行记录。如果控制器无法解析所请求的堆栈，命令会报告失败。

失败的初始化会在原生健康状态允许的情况下，采用有界退避策略进行重试。这不会重启本来健康的容器。新的容器标识、重启时间或变更后的初始化声明都会使先前的确认失效。后端交接会保留观测记录；原生轮询无法抹除失败的初始化状态。回滚后，较旧的后端不会强制执行这些新的初始化诊断。

自定义预设钩子必须具有幂等性，并在任何必需步骤失败时抛出异常。所选镜像中必须包含所需的 PostgreSQL 扩展。即使存储桶是由较旧配置创建的，MinIO 初始化重试也会恢复 `anonymous=none`。初始化错误使用 Titan 诊断，并在截断文本前对已知服务凭据进行脱敏。基础设施就绪结果并不代表应用 schema 迁移、外部服务或端到端应用健康状态已通过验证；这些项目有各自的独立检查。

原生回归检查 `node test/runtime/preset-readiness.mjs dist`（构建后在 `apps/omnitron` 目录下运行）需要本地已缓存 PostgreSQL 和 MinIO 预设镜像。它仅创建无网络、无发布端口、CPU/内存受限且使用内存数据卷的私有容器，并在结束后精确移除这些容器。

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
| ------ | ---- | ------------- | ----- |
| `postgres` | database | `5432` | 可配置扩展、数据库和版本 |
| `redis` | cache | `6379` | 可配置 maxmemory 策略 |
| `minio` | storage | `9000` (API)、`9001` (控制台) | 存储桶、配额、公开/私有访问 |
| `openresty` | gateway | `8080` | 挂载 `configDir`，支持热重载 Lua |
| `tor` | daemon | 可配置 | 支持隐藏服务 |

预设具有版本控制：升级 omnitron 版本可能会更改预设默认值，但每个项目都会固定其自身的生态层配置。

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

仍可为向后兼容而继续工作，但统一的 `services: { ... }` 映射是今后的规范形式。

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

解析器会将其与生态层声明合并，并生成单应用的环境变量注入。

### 布尔简写 {#shorthand-booleans}

| 声明 | 效果 |
| ----------- | ------ |
| `"database": true` | 在共享 Postgres 中为该应用自动创建一个数据库；注入 `DATABASE_URL` |
| `"database": { "dialect": "mysql" }` | 方言提示（预设架构支持其他替代方案；目前仅内置支持 `postgres`） |
| `"redis": true` | 在共享 Redis 容器中自动分配一个 Redis DB 索引；注入 `REDIS_URL` |
| `"s3": true` | 共享 MinIO 上的默认存储桶（由随附的 MinIO Dockerfile 构建，除非通过 `image` / `docker.image` 固定） |
| `"s3": { "bucket": "X", "quota": "10gb" }` | 带配额的具名存储桶 |

`database.dedicated` 和 `redis.dedicated` 存在于 TypeScript 接口中以实现未来兼容性，但解析器**不会读取**它们——堆栈中的每个应用共享同一个 PostgreSQL 容器（各自独立的数据库）和同一个 Redis 容器（各自独立的 DB 索引）。当应用需要隔离的服务器时，请使用单独的堆栈或显式的 `serviceOverrides.external` 主机。

### 自定义基础设施 {#custom-infrastructure}

对于需要超出预设范围的基础设施的应用，请在 `infrastructure: { <name>: {...} }` 下声明完整的 `IServiceRequirement`。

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
| `${host}` | 置备程序解析的主机名 / IP |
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

`networkMode` 允许同一个声明根据不同环境按不同方式置备：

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

可在堆栈级别或通过环境变量设置 `networkMode`；解析器会选择匹配的变体。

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

**基础设施门控**（`infrastructure-gate.ts`）会阻塞应用启动，直到所有 `critical: true` 的服务均处于健康状态。非关键服务则尽最大努力置备。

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

- `external: { host, ports, secrets?: Record<string, string | SecretRef> }` — 禁用置备，直接指向现有服务器。
- `docker: { ... }` — 覆盖 Docker 配置。
- `bareMetal: { ... }` — 覆盖裸金属配置。
- `startupTimeout?: number` — 覆盖启动就绪超时时间（毫秒）。
- `disabled: true` — 在此堆栈中完全跳过该服务。

覆盖配置也可以使用 `<appName>/<serviceName>` 键按应用作用域指定：

```typescript
serviceOverrides: {
  // Only the analytics app's search uses a custom image:
  'analytics/search': { docker: { image: 'opensearch:2.x' } },
}
```

## Docker 提供程序 {#docker-provider}

Docker 是 `dev` / `test` 技术栈的默认选项。该提供程序会执行以下步骤：

1. 拉取镜像（若本地不存在）。
2. 若容器网络缺失，则创建容器网络。
3. 使用声明的端口 / 卷 / 环境变量启动容器。
4. 轮询 Docker 的健康检查，直到健康（或达到 `startupTimeout`）。
5. 向解析器报告 `ContainerState`。

容器生命周期会被持续协调——提供程序会定期验证声明的服务是否与正在运行的容器匹配。发生漂移的容器会被重启；孤立的容器会被移除。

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

请注意，`volumes` 是一个**映射**（`name → path | spec`），而不是数组，并且容器环境变量字段为 `environment`（而非 `env`）。这里没有 `privileged` / `capabilities` 字段。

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

内存大小使用 Docker 的二进制单位。正数的 RAM 限制或预留值必须至少为 6 MiB；预留值不能超过非零的硬限制。预留值是软目标，而非硬上限。将内存或 CPU 设为零会移除该限制；这不会配置交换空间（swap）。CPU 值必须是有限的非负数，且能够以纳核（nano CPU）精确表示。将共享内存大小设为零会选择 Docker 的默认值。当存在顶层 `docker.shmSize` 时，它会覆盖 `docker.resources.shmSize`。

校验会在创建网络、卷或容器之前运行。创建完成后，Omnitron 会检查实际的 Docker `HostConfig`，包括 CPU 配额覆盖设置；仅凭期望规格标签并不能证明限制已生效。同样的观测结果也会参与基础设施协调和交接接管流程。

**现有部署：** 早期版本可能会保留资源声明但并未将其传递给 Docker。如今协调过程会将这些容器报告为需要重建，包括有状态服务。请在维护窗口之前检查变更计划、命名卷、镜像固定版本以及实际限制。后端交接必须拒绝不匹配的基础设施，而不是静默接受；当需要重建时，出现替换后的容器 ID 属于预期行为。现有的命名卷会被复用，但容器替换会中断服务。

### `IVolumeMount` {#ivolumemount}

```typescript
interface IVolumeMount {
  source:    string;     // host path (bind mount) or named volume
  target:    string;     // path inside the container
  readonly?: boolean;
}
```

命名卷会按需创建，并在容器重启后继续保留。绑定挂载则会按原样从宿主机路径读取数据。

## 裸金属提供程序 {#bare-metal-provider}

对于 `prod` 技术栈（或任何不希望使用 Docker 的场景），可声明裸金属置备提示。这些提示会告诉 Omnitron 如何在目标宿主机上安装 / 定位 / 验证该服务：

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

对于不由你管理的外部宿主机，建议优先在技术栈中使用带有 `external: { host, ports }` 的 `serviceOverride`（见下文）——这会禁用置备流程，仅负责连接配置。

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

此处不存在服务发现层（没有 `consul` / `k8s` 提供程序）——裸金属配置仅描述安装方式与磁盘布局。实时的外部端点则通过 `serviceOverrides.external` 进行连接。

### 跟踪宿主机软件包 {#tracking-host-packages}

在使用宿主机依赖项的裸金属变体下声明这些依赖项。例如，使用系统 Tor 代理的服务可以跟踪宿主机发行版的稳定版本。

```json
{
  "apt": {
    "latest": ["tor", "tor-geoipdb"],
    "repository": "https://deb.torproject.org/torproject.org"
  }
}
```

可选的 HTTPS 软件源会选择其 `<VERSION_CODENAME>/main` 二进制通道。请在节点上使用作用域限定的 `Signed-By` 密钥进行配置。若未指定软件源，则由宿主机的 APT 策略选择候选版本。诸如 `Requires=tor@default.service` 的 systemd 依赖项用于编排服务顺序，不包含软件包版本约束。

`omnitron infra inspect <project>/<stack>` 会读取本地索引并报告已安装版本、候选版本、软件包锁定（hold）状态以及源不匹配情况。管理员也可以在 Console 的 **Stacks → Diagnose → Inspect hosts** 下查看相同的证据。技术栈置备在解析版本之前，会在一个非特权的私有 `0700` APT 状态目录中刷新软件包列表。预览输出会列出所有新增的传递依赖项。置备过程会再次检查选择结果，并拒绝卸载、降级、更改其他已安装软件包或变更依赖集的操作。软件包维护者脚本可能会重启服务，因此请在维护窗口内审核在线升级。软件包检查会在巡检和置备时运行。若需要在两次部署之间进行更新，请在宿主机上配置计划补丁维护。

对于以已验证归档文件而非发行版软件包分发的裸金属服务，请声明 `binaryRelease`（包含 `name`、`version`、`executables`，以及按架构划分的 `archives[arch]`，其中包含 `url`、`sha256` 和可选的 `directory`）。置备过程会使用宿主机的 Python 3.9+ 验证器校验归档文件摘要，并将可执行文件解压到 `/opt/omnitron/binaries/<name>/<version>` 下。

Docker `tor` 预设具有独立的软件包生命周期。其 Alpine 3.24 入口脚本会在启动时从稳定分支解析 Tor，即使容器中已经安装了软件包也是如此。正在运行的进程会继续使用当前二进制文件，直到容器重启。请分别检查系统代理和洋葱网关。

## 容器状态 {#container-state}

`OmnitronInfra` RPC 服务暴露了以下类型：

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

`omnitron infra status` / `omnitron infra ps` 会输出上述信息。

仅当容器处于 `running` 状态时，`health` 才是当前的 Docker 探测结果。处于停止、暂停或重启中的容器会报告其生命周期状态，且 `health` 为 `none`；Docker 保存的上一次运行的探测结果不会被复用作当前判定。仅当容器处于 `running` 状态、`exitCode` 为安全整数且纳秒级精度比较确认 `completedAt >= startedAt` 时，`IStackInfraStatus['services'][name]` 上才会填充 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）——来自更早容器实例的探测结果即使在同一毫秒内也会被丢弃。`healthCheck` 是最近一次完成的原生探测的诊断元数据（区别于聚合的 `health`，且在没有更新的探测完成前，它在多次轮询之间可能会重复出现）。保留准入（preservation admission）和 `doctor`（`infra.health-probe`）会强制要求新鲜的原生探测：如果当前 `(containerId, startedAt)` 对应的最新已完成探测缺失、过期（默认超过 60 秒或超过 `interval + timeout`）或失败（`exitCode !== 0` 或 `failingStreak > 0`），仅靠 Docker 的聚合 `healthy` 字符串已不再足够；保留预检（preservation preflight）会以 `probe-unverified` 阻塞。退出失败、OOM 终止及其原因仍保留在 `error` 中。同一读取结果会同步提供给 CLI、Console（**Not ready**）以及拓扑视图。

在本地 Docker 守护进程重启后，如果同组容器在两分钟内重启，以退出码 `255` 退出的已保留 `always`/`unless-stopped` 容器会自动恢复；重载后的检出网关（checkout gateway）会针对替换的工作进程校验其挂载目录树和 Lua 字节码（使用 `omnitron stack revalidate --checkout-restart` 或 `xec update revalidate` 以桥接较旧的后端）。

## 调谐循环 {#reconcile-loop}

守护进程内部运行着一个定期调谐器：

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

调谐器每 30 秒运行一次，也支持按需触发（`omnitron infra up` /
`infra down`）。

### 应用变更后的声明 {#applying-changed-declarations}

重新读取项目配置后，启动处于已停止或失败状态的栈会重新解析当前的基础设施声明。本地管理器和接收节点会通过同一套置备路径应用该方案。现有观察器会被复用；其首次声明不会成为永久缓存。启动已在运行中的栈仍保持幂等，不会部署配置变更。

镜像、环境变量、挂载、命令或原生健康检查的变更都会走常规规格调谐流程。只有受影响的容器会被重建；未变更的服务保留其原生标识。命名卷保持原位不变。即使容器规格未变，更改数据库或存储桶配置也会使其先前的就绪结果失效，且必需的配置步骤必须再次成功完成。容器替换可能会中断受影响的服务：请在应用变更后的声明之前规划好该中断窗口，并验证数据与模式（schema）的兼容性。

在替换先前定义之前，会先完整解析候选配置。早前的健康检查扫描、原生调谐和端点清理会先排空（drain）。并发的置备、停止、所有权刷新或后端交接不能静默确认同一栈上的冲突操作。失败的重试会保留观察器和已接受的期望状态，以便诊断与重试。无效的解析结果会使先前定义保持不变。

移除声明会释放其观察器，但**不会**删除该容器或其数据。显式移除仍需对栈所拥有的资源执行常规的经审核停止路径。仅用于监控的所有权刷新也保持独立：它不能更改保留容器的规格。

构建完成后，在 `apps/omnitron` 目录下运行 `node test/runtime/stack-infrastructure-reconfiguration.mjs dist receipt.json`，即可演练原生重新配置、幂等重试以及带保留卷哨兵（sentinel）的经审核启停流程。该测试夹具使用来自缓存 `alpine:3.24` 的两个隔离容器，不发布任何端口，并在验证后仅删除其自身的容器和临时卷。

### 你停止的容器又自动重启了 {#a-container-you-stopped-comes-back}

这是运维人员最先遇到的分支情况，很容易被误认为是其他问题。**未运行的已声明服务会在一个周期内再次被启动**——在执行 `docker stop` 停止容器后的最多 30 秒内，停止操作看起来就像被撤销了一样。守护进程会记录日志 `Service not running — auto-restarting`。

在尝试针对基础设施复现故障之前，了解这一点很有帮助：`docker stop sample-dev-redis` 只会持续到下一个调谐周期，而不会让服务保持停止状态。容器自身的 `RestartCount` 仍为 `0`——说明不是 Docker 重启的——但 `StartedAt` 会推进，借此即可将其与 Docker 重启策略区分开来。若要让服务保持停止状态，请通过 `omnitron infra down` 停止它（这属于显式声明的意图，而非调谐器需要纠正的漂移），或者运行一个不受守护进程管理的临时容器。

### 何时停止重试 {#when-it-stops-trying}

失败的重启会进入指数退避：从 30 秒开始，每次翻倍，上限为 15 分钟。针对处于运行中但状态为 **unhealthy（不健康）** 的容器执行恢复时也采用相同的延迟，并会计入每一次重建尝试——包括创建成功但新容器尚未变为健康状态的情况。`starting`、未知健康状态以及成功的创建调用均不构成已恢复。只有当运行中的容器被观测为 `healthy`（或未声明原生探针），且没有失败的必需配置时，才会清除该延迟。退避状态会持续显示在守护进程的诊断日志中。

不健康恢复必须同时满足以下全部条件：

- 针对同一完整容器 ID 与 `StartedAt` 的不同已完成且失败的 Docker 探针结果；重复读取同一次缓存结果不计为新的失败。
- 自首次有效观测到该不健康容器实例起已至少经过 60 秒，且在达到或超过该截止时间后发生了新的失败。
- 最近一次探针时间距今不超过 60 秒，且时间戳既不在未来也不早于当前容器启动时间。若缺失原生证据或证据无效，容器将保持原状，并记录等待恢复的原因。
- 重试延迟已过期，且在移除前立即执行了一次最新的原生检查。若容器已恢复、已重启或已被替换，则会取消该移除决策。

Docker 自身的 `restarting` 状态交由其原生重启策略处理。自动健康恢复与常规置备使用同一把单容器变更锁，并且在交接监控所有权之前两者都会先排空。只有精确匹配的原生 ID 且带有对应 Omnitron 分配标签的容器才能被移除。探针命令输出不会包含在 `healthCheck` 中；该元数据仅包含完成时间和退出码，因此命令输出不会通过此诊断字段泄露。

后端交接会保留原生失败证据和重试延迟。导入较旧的快照会开启新的确认窗口：历史轮询计数无法证明是不同的失败事件。回滚到较旧的后端会恢复该版本的恢复策略，但不会保留较新的安全保障。

如需验证 Docker 真实的探针时间戳与经过的宽限期，可在构建完成后于 `apps/omnitron` 目录下运行 `node test/runtime/native-health-recovery.mjs dist`。它会在一个一次性容器中使用缓存的 `alpine:3.24` 镜像（0.25 CPU、32 MiB 内存，无网络、端口或卷），持续观测实际失败与恢复至少 60 秒，随后仅删除其自身的容器。

## 幽灵端点清理器 {#phantom-endpoint-janitor}

崩溃或被移除的应用会在状态存储中留下陈旧的环境变量注入。幽灵清理器负责清扫这些条目：

- 仅被已移除应用引用的端点 → 标记为幽灵（phantom）。
- 超过保留窗口的幽灵端点会从状态存储中删除。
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

冒号 `:` 前的字符串是模板中使用的逻辑名称；`{ secret: 'X' }` 引用守护进程加密密钥存储中的键（`omnitron secret set X ...`）。密钥**在注入时**动态解析——绝不会写入磁盘。

## 每个服务的健康检查 {#health-checks-per-service}

健康检查是一个扁平的 `{ type, target }` 判别联合对象，而不是一组嵌套的探针代码块：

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

共有四种探针类型——`http`、`tcp`、`command` 以及 `jsonrpc`（用于 JSON-RPC 2.0 守护进程和 RPC 节点）。基础设施门控（gate）依据这些探针来决定何时为依赖应用放行启动门控。

### 有界 JSON-RPC 探针与私有探针凭据 {#bounded-jsonrpc-probes}

除非你选择启用 `boundedProbe: true`，否则 JSON-RPC 健康检查会保留现有的 `CMD-SHELL` 命令和 `containerSpecHash`（显式指定的 `docker.healthCheck` 始终优先）。切换 `boundedProbe` 会更改不可变的 Docker 健康检查配置，无论开启还是关闭都需要经审核的容器替换（`--infrastructure preserve` 会拒绝规格不匹配的情况）：

- **预算超时与安全的 `curl` 标志：** 要求外层 Docker `timeout >= 2ms`（默认 `'10s'`）。Omnitron 会将总传输时间预算设为 Docker 超时的 80%，将连接超时设为该传输时间的一半（最高 `2s`，最低 `1ms`；例如 `10s` → `2s` 连接超时、`8s` `--max-time`），并运行 `curl -q -sf --globoff --noproxy '*'`（禁用 `.curlrc`、代理以及 URL 通配符展开）。未启用 `requireResult` 时，它会用 `exec curl ... --output /dev/null` 替换外层 shell。
- **严格 JSON-RPC 2.0 校验（`requireResult: true`）：** 需要启用 `boundedProbe: true`，且容器内具备 `curl` 8.4+ 和 `jq`。响应大小上限通过 `--max-filesize 65536` 限制为 64 KiB，并校验 curl 退出码为 `0`、HTTP 状态码为 `200`，以及响应体为单个 JSON-RPC 2.0 对象（`jsonrpc == "2.0"`、`id == "health"`、无 `error` 字段、`has("result")`、`.result != null`——`false` 和 `0` 均为有效值——且数值为有限数）。缺少 `jq` 会导致探针失败；响应体和解析错误都会被丢弃，以免探针输出泄露。
- **由 Vault 置备的探针凭据（`probeNetrcFile` / `probeNetrcAuth`）：**
  使用 [`omnitron secret sync-probe-netrc <name> --key <key>`](./cli.md#secrets-encrypted-at-rest) 置备或轮换凭据，该命令会将文件写入 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（文件权限 `0600`，所在目录权限 `0700`）。在 `docker.volumes` 中以只读方式挂载**父目录**（`readonly: true`，切勿直接绑定挂载单个文件，否则在原子轮换后会固定指向旧的 inode），然后设置 `probeNetrcFile: "<mountTarget>/health.netrc"`、`probeNetrcAuth: "basic" | "digest"`、`boundedProbe: true`，并省略内联 `auth`。使用 Cookie 认证的守护进程则需要自定义 `command` 或 `docker.healthCheck`。

## API 网关集成 {#api-gateway-integration}

当配置了 `gateway`（预设或自定义）时，Omnitron 会结合你的 `configDir` 与自动生成的上游映射表（由 `gateway-render.ts` 和 `presets/gateway-openresty.ts` 渲染）物化生成一份 OpenResty 配置。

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

这意味着即使你的应用进程更换了端口，运维人员编写的 nginx 配置也无需改动——自动生成的上游映射表始终指向当前位置。路由到本地 Unix 域套接字时请设置 `GATEWAY_UPSTREAM_TRANSPORT=unix`；Omnitron 仅在 TCP 上游需要时才会开启条件化的宿主机 TCP 防火墙规则。

## 宿主机持有的公共入口 {#host-owned-public-ingress}

对于多租户生产环境 Linux 宿主机，`OmnitronInfra` 独立于应用栈和守护进程重启而持有一个公共 OpenResty 容器。它带有专用的 `omnitron.host-ingress.*` 标签，并刻意省略 `omnitron.managed`、项目及应用栈标签，以确保应用栈拆解和常规 `infra down` 永远不会选中它。状态与私有的不可变证书快照存放在 `~/.omnitron/host-ingress` 中（备份时请使用受限权限）；发布过程针对通过 `@sha256:...` 摘要固定的镜像使用 `--pull never`、Linux `flock` 锁，以及受限的容器资源配额（`1` 个 worker、`1` 个 CPU、`256 MiB` 内存、`64` 个 PID、`64 MiB` tmpfs）。

只需对宿主机配置一次（配置后设置即不可变；控制监听器仅绑定到 `127.0.0.1`）：

```bash
omnitron --json infra ingress configure host.json
```

`host.json` 指定了 `image`（`openresty/openresty@sha256:...`）、`httpPort`、`httpsPort`、`controlPort`、`certificateRoot` 以及 `proxyPolicy`（`{ "mode": "cloudflare-only", "trustedCidrs": [...], "allowLoopbackProbes": false }` 或 `{ "mode": "direct", "trustedCidrs": [] }`）。未知的 HTTP 主机和未知的 TLS SNI 均会被拒绝。

应用通过以完整 `(project, stack, app)` 所有者元组为键的比较并交换（CAS）代次来发布路由（仅首次发布时 `expectedGeneration: null`；上游限制为字面量 `127.0.0.1` 或 `::1`；`maxBodyBytes` 默认为 `16 MiB`，允许范围为 `1–128 MiB`）：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron --json infra ingress status` | 只读状态：`generation`、`observedGeneration`、`applications`、`ownerRevisions`、`recoveryPending` |
| `omnitron --json infra ingress check <manifest>` | 只读准入检查（所有权、保留端口、Schema、证书 SAN/密钥匹配；报告 `nativeConfigValidated: false`） |
| `omnitron --json infra ingress validate <manifest>` | 在不改变 `current` 的情况下进行不可变暂存与真实 `nginx -t` 校验（`nativeConfigValidated: true`，返回 `ownerRevision`） |
| `omnitron --json infra ingress apply <manifest>` | 原子符号链接发布 + 回环代次确认（支持 `preparedOwnerRevision` 和初始旧版 `takeover`） |
| `omnitron --json infra ingress remove <manifest>` | 移除一个 `(project, stack, app)` 所有者，同时保持其他租户完好无损 |
| `omnitron --json infra ingress restore <manifest>` | 在受 `expectedGeneration` + `expectedOwnerRevision` 保护的情况下将某个所有者回滚到 `fromGeneration`，而不影响其他租户 |
| `omnitron --json infra ingress rollback-takeover <manifest>` | 在任何第二个租户加入之前，回滚初始序列 1 的旧版源站交接 |
| `omnitron --json infra ingress recover` | 在崩溃后完成或回滚中断的发布或接管日志 |

要在部署期间将单个租户置于维护状态而不干扰其他租户，请保留其域名、TLS 和 `reservedPorts`，并将其位置替换为 `[{ "path": "/", "deny": 503 }]`（返回 `503`、`Retry-After: 60`、`Cache-Control: no-store`）。若要从应用持有的宿主机网络源站进行初始迁移，请在首次执行 `validate`/`apply` 时提供 `takeover` 描述符（`containerId`、`containerName`、`expectedLabels` 以及固定的叶证书 DER `certificateSha256` 探测）；`stack start --infrastructure preserve --dry-run` 会在 `retainedIngress` 下跟踪已验证的前驱实例。现在，在撤销原始项目的路由后，完整的 `stack stop` 可以完成原始项目的移除操作，验证后续的服务代次、活跃的宿主机代理以及已退役的前驱身份，同时在未完成的停止操作期间阻止自动重建。请参阅 [HOST-INGRESS.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-INGRESS.md)。

## 存储根目录与批量预留 {#storage-roots-and-batch-reservations}

会增长本地卷或 MinIO 对象存储的长时间运行作业可以通过控制器持有的 SQLite 预留来协调容量，而无需竞抢可用磁盘空间。使用 `omnitron storage roots [--vm <path>] [--backing <path>] [--scratch <path>] [--native] (--check | --review <digest>)` 保存虚拟机镜像、后备存储和暂存目录的实例本地文件系统标识（`device` + `inode`）（初始值可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设，持久化在 `SavedDaemonConfig.storageRoots` 下，且从不在 RPC 守护进程设置中暴露）。在配置了虚拟存储根目录的托管主守护进程上，这些相同的根目录还会激活[控制器指标预留保护](./observability.md#metric-persistence-and-confirmation)。

两个公共子路径暴露了共享的准入和预算辅助工具：

- **`@omnitron-dev/omnitron/storage-batch`**（`runStorageBatch`、`bindStorageJob`、`openStorageJournal`、`StorageJournalFullError`，以及类型 `StorageDeclineOptions`、`StorageRecoveryOptions`、`StorageJobKey`、`StorageRecovery`）——跨共享设备、每挂载点限制以及虚拟机/后备/暂存根目录预留峰值增长（针对 `minio-data` 按 `2x` 增长计算），基于最新的观测结果提交每个批次（`OmnitronInfra.observeStorage`、`reserveStorage`、`submitStorage`、`settleStorage`），并在控制器重启期间保留未结算的凭据。在 `StorageBatch` 上传入 `observedSettlement: true`，可要求在 `submitStorage`/`settleStorage` 上进行精确的凭据相等性校验，并在释放容量前要求与当前所有者和拓扑相匹配的全新写入后观测结果（`settleStorage({ ticket, outcome, snapshot })`）（如果旧版控制器在返回的租约上省略了 `observedSettlement: true`，`runStorageBatch` 会取消未提交的预留并返回 `{ state: 'reconcile', batch }`，而不会回退到未受保护的写入）。版本化批次在 `reserveStorage` 时发送 64 位十六进制 `jobVersion` 和 `withdrawalDigest`（当设置了 `withdrawalDigest` 时要求 `snapshot.readyDecline === true`），并在认领/执行或结算前，在 `reserveStorage` 和 `submitStorage` 之后均通过 `storageStatus` 验证 `outstandingVersionDigest`、`withdrawalDigest` 和 `outstandingTopology`。在准备运行时重启、回滚保持或后端交接之前，`OmnitronDaemon` 会调用 `StorageAdmission.assertDrained()`，只要仍有任何未结算的存储保留，就会拒绝交接。在丢失响应后，请先通过 `OmnitronInfra.storageStatus` 对账，然后再重新结算或提交。
- **`@omnitron-dev/omnitron/runtime-space`**（`runtimeReserveBytes`、`minioHeadroom`、`storageMargin`）——计算每文件系统预留空间（容量的 1/64，限制在 1–8 GiB 之间）以及 MinIO 写入余量（对于未知大小的分片为 1% 保底加上 1 GiB，对于已知大小的分片为 `2x`）。Console 的 **Containers → Check space** 与 `omnitron doctor --volumes-only` 读取相同的余量参数。

### 受信任的存储作业与有界本地日志 {#trusted-storage-jobs}

对于必须在工作进程崩溃后幸存而不致重复执行或过早释放预留容量的受信任调度器，请将 `openStorageJournal` 与 `bindStorageJob` 配对使用（请参阅 [storage-jobs.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/docs/storage-jobs.md)）：

- **策略固定（`StorageJobPolicy`）**：固定 `project`、`stack`、`job`、`expectedOwner`、最多 `32` 个唯一的 `(service, role)` 目标（`role` 取值为 `'postgres-data' | 'postgres-wal' | 'minio-data'`、64 位十六进制 `containerId`、`startedAt`、绝对路径 `mount`、正数 `maxBytes`），以及可选的 `maxScratchBytes`。任何 `'postgres-data'` 固定项都需要为同一 `service` 配置匹配的 `'postgres-wal'` 固定项（反之亦然）。
- **运行时与文件系统不变量（`openStorageJournal`）**：延迟加载 `node:sqlite`，并要求 **POSIX + 带有 `enableDefensive` 和 `StatementSync.prototype.iterate` 的 `node:sqlite`**（已测试基线：**Node.js 24.13.0**）。日志路径必须是位于由 `process.getuid()` 拥有的 `0700` 目录内的无符号链接规范路径，文件本身需为 `0600` 单硬链接文件（建议使用 `umask 077`），并配备一个存储在 SQLite 外部的稳定 32 字节 `integrityKey`（在 `close()` 时清零）。仅在初始化置备期间传入**一次** `create: true`，在常规启动时则省略它。所有元数据和每槽位记录均采用定宽填充和 HMAC-SHA256 封装，以便终态更新在达到容量上限时绝不会扩大数据库，且磁盘上不会出现任何明文业务 ID、所有者、挂载点或哈希值。
- **有界容量（`StorageJournalFullError`）**：`maxEntries` 默认为 `1024` 个生命周期 ID（包括已结算和已回滚的条目）。`store.capacity()` 报告 `{ limit, used, remaining, maxDatabaseBytes, settlementReserveBytes, quotaBytes }`——当 `maxEntries = 1024` 时，`maxDatabaseBytes` 为 `8.25 MiB`（`(maxEntries + 32) * 8192`），`settlementReserveBytes` 为 `17.5 MiB`（`2 * maxDatabaseBytes + 1 MiB`），`quotaBytes` 为 `25.75 MiB`。耗尽 ID 预算或文件系统配额将抛出 `StorageJournalFullError`（`code: 'STORAGE_JOURNAL_FULL'`，`reason: 'limit' | 'storage'`）。
- **执行、撤回与栅栏恢复**：仅针对此前未曾见过的已授权操作调用 `store.approve(approval)`，持久化返回的 `StorageJobKey`，并运行 `jobs.run(key.id)`。`run(id)` 使用 `observedSettlement: true`，在执行前验证当前所有者、持久化的作业版本、撤回证明和存储拓扑，并在出现任何不确定结果时返回 `{ state: 'reconcile', batch }`。重启后，在不带 `create: true` 的情况下重新打开日志，验证 `store.matchesApproval(reconstructed, savedKey)`，然后调用 `jobs.reconcile(savedKey.id)`——`reconcile` 绝不会预留、提交或执行新工作，也绝不会调用 `approve()`。
  - **`store.declineReady(options: StorageDeclineOptions)`**：原子地将未认领的 `'ready'` 条目转换到 `'withdrawn'`（`StorageJobEntry['state']`），提交 `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })`，并仅在确认控制器已在 `revision + 1` 处记录了 `declined` 且无应用回执后才返回 `true`（`StorageJobJournal.withdrawalDigest?` 提供证明摘要）。缺少确认将使该义务保持未结状态。
  - **`store.recoverCommitted(options: StorageRecoveryOptions)`**：针对在意外丢失所有者后、位于严格更新的 `successor` 执行授予（更高 epoch 且根策略摘要相同）下的已证明已提交、已过期、已提交执行、版本化的作业，进行紧急单次尝试结算。要求 `readFence(key)` 返回 `StorageRecovery`（`outcome: 'committed'`、`successor`、64 位十六进制 `fenceDigest`）、在 `successor` 下于凭据过期后获取两次全新观测、保持未变的存储拓扑，并在账本中记录持久的 `minimumEpoch` 下限。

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

当将应用栈从传统的宿主机持有基础设施（`postgres`、`minio`、`nominatim`）迁移走时，`OmnitronRetainedBindings`（`omnitron retained-bindings`）会通过本地 Unix 套接字以显式托管人协议运行，并使用双向 Ed25519 + X25519 ECDH-ES/A256GCM 封装：

| 命令 | 效果 |
| ------- | ------ |
| `omnitron retained-bindings identity` | 打印用于双向封装的托管人公钥身份 |
| `omnitron retained-bindings approve <ticket> --expect <sha> --declaration <file> [--comparison <file>] [--options <file>]` | 针对精确的声明摘要批准已审查的旧版绑定凭据 |
| `omnitron retained-bindings apply <id> --expect <sha> (--source-approval <file> \| --capsule <file>) --out <new-file>` | 将已批准的绑定封装包密封或应用到新的输出文件 |
| `omnitron retained-bindings revoke <id> --expect <sha>` | 撤销先前批准的绑定凭据 |

## CLI 接口 {#cli-surface}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 制备所有基础设施 |
| `omnitron infra down` | 根据观测到的 Docker ID 停止并移除所属的独立容器。其卷会被保留。旧版 `--volumes` 标志会返回错误。 |
| `omnitron infra status [--stack <project>/<stack>]` (`ps`) | 本地主机清单或所选栈观测到的容器与配置状态 |
| `omnitron infra logs [service] [-f] [-n N]` | 实时跟踪容器日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互式终端或单次执行 SQL。该命令会返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互式终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 审查、执行或检查已注册栈的迁移（包括使用 `--release --ledger` 处理已准备的本地发布迁移），或按依赖顺序运行独立的工作区迁移脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 重建所属的独立容器并复用其现有卷。 |

当同一主机上的多个栈包含相同服务时，请显式选择所属的栈。CLI 会匹配项目和栈标签，并按 ID 打开所检查的容器。如果缺少作用域内的应用数据库，命令将以错误结束。对于远程栈，请在其节点上打开终端并在该节点上运行命令。

```bash
omnitron infra psql payments --stack sample/dev -c 'SELECT current_database()'
omnitron infra redis-cli --stack sample/dev --db 3 XLEN orders
```

→ 完整参考：[CLI / 基础设施](./cli.md#infrastructure)。

## 故障模式 {#failure-modes}

| 现象 | 原因 | 解决方法 |
| ------- | ----- | --- |
| 应用卡在“等待基础设施”状态 | 关键服务不健康或超时 | 运行 `omnitron infra status` 检查；调高 `startupTimeout` |
| `omnitron infra up` 报告端口冲突 | 两个栈争用同一端口 | 在栈设置中使用 `portOffsets` |
| 协调器不断重建容器 | 镜像已变更但缓存过期 | 执行 `docker pull` 或 `omnitron infra reset` |
| 应用中存在幽灵环境变量 | 旧的服务声明未清理 | 幽灵清理器（Phantom janitor）会自动处理；请在保留窗口期过后重新运行 |
| 健康检查通过但应用无法连接 | 网络防火墙或 Docker 网络不匹配 | 确认容器位于正确的网络中；查看 `omnitron infra logs <service>` |

## 反模式 {#anti-patterns}

- **在应用代码中硬编码 `DATABASE_URL`。** 该子系统的核心作用就是注入该变量。请直接读取 `process.env.DATABASE_URL`。
- **在核心服务上省略 `critical: true`。** 如果没有该配置，应用会在数据库就绪前启动并直接崩溃。其默认值为 `true`，请保持默认即可。
- **在开发环境与预发布环境之间共享 `redis` 实例却不设置数据库偏移量。** 这会导致键空间冲突。请使用 `portOffsets` 和 `redisDbOffset`。
- **试图通过重置容器来清空数据库。** 重置会保留命名卷。请使用数据库自身经过审查的维护流程来更改其内容。
- **在环境变量模板中以字面量形式嵌入密钥。** 请使用 `${secret:X}` 模板；守护进程会在注入时进行解密。
- **绕过解析器手动编写 Docker Compose 文件。** 与 `omnitron.config.ts` 产生的配置漂移会导致协调器反复震荡。

## 制备前的就绪检查 {#readiness-before-provisioning}

在启动环境之前，请先运行 `omnitron stack diagnose <project> <stack>` 或使用 **Stacks → Diagnose**。这是一项只读观测操作，而非应用钩子的试运行（dry-run）。它会使用与制备过程相同的解析器来解析本地基础设施计划，且不会预留端口或注册新的所有者。

自动推断出的数据库与存储桶需求在显式覆盖端口或凭据后仍然有效。同一容器若存在相互冲突的声明，系统会拒绝该计划，而不是静默采用第一个应用的规格。无效的服务预设会导致解析失败，而不会回退到其他旧版计划。有关覆盖范围请参见[控制台就绪报告](./console.md#stacks)，有关自动化集成请参见[CLI 退出码](./cli.md#stack-management)。

## 另请参阅 {#see-also}

- [配置](./configuration.md) — `infrastructure: { ... }` 的所在位置
- [CLI](./cli.md#infrastructure) — `omnitron infra ...`
- [服务参考](./services-reference.md) — `OmnitronInfra` 方法
- [架构](./architecture.md#infrastructure-subsystem) — 该子系统在整体架构中的位置
