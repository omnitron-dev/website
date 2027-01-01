---
sidebar_position: 7
id: "zh/omnitron/configuration"
slug: "/zh/docs/omnitron/configuration"
title: "配置"
description: "omnitron.config.ts、defineEcosystem() 与 defineSystem() 的全部字段说明。"
locale: "zh"
canonicalId: "omnitron/configuration"
canonicalSha256: "b3bc8daee1cce9d6"
---

# 配置 {#configuration}

一个代码仓库对应一个[多栈项目](./projects.md)。根配置用于存放共享的应用定义；其他配置文件可以提供命名栈，而无需创建额外的项目。

Omnitron 由两个文件驱动：

| 文件 | 用途 | 导入 |
| ---- | ---- | ---- |
| `omnitron.config.ts`（仓库根目录） | **生态（Ecosystem）** — 包含哪些应用、栈与基础设施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（各应用目录） | **系统（System）** — 应用运行哪些进程 | `defineSystem({ ... })` |

生态配置通过 `default` 导出数据对象或工厂函数；引导文件（bootstrap）则导出其系统定义。生态加载器会按顺序在所选项目目录中查找 `omnitron.config.ts`，然后是 `.js`，最后是 `.mjs`。也可以通过 `loadEcosystemConfigFile` 显式指定文件。守护进程会在启动时读取每个应用的 bootstrap。

基于 `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）核验。

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

当省略监督器（supervisor）、监控或日志配置节时，将分别使用各自的默认值。

### 工厂函数与全新配置读取 {#factories-and-fresh-configuration-reads}

异步工厂函数可以将构建输入与运行时密钥分离开来：

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` 为默认阶段。常规发布构建器会传入 `release`；它无需读取示例中的令牌。示例中所选的应用仍必须声明 bootstrap、script 或精确的发布引用。构建输入及导入的注册项都会参与[源码准入](./releases.md)。

每次读取都会在一个全新的短生命周期进程中执行实际文件及其完整的原生导入图。修改传递导入（transitive import）会在下一次重载时生效；不会保留先前选择产生的 ESM 或 CommonJS 缓存。TypeScript、`import.meta.url`、`createRequire`、调用时的工作目录以及当前环境变量均保持其常规语义。相对应用路径随后会锚定到配置所在目录；显式指定的绝对 `cwd` 则予以保留。

工厂函数返回纯声明式对象、数组以及有限的原始值。可选的 `undefined` 值会被保留。结果中的函数、访问器（accessor）、类实例、循环引用、symbol 与 bigint 值会被直接拒绝，而不会静默移除或强制转换。请将可执行的生命周期钩子放在 `defineSystem` 中，而不是生态配置结果中。工厂函数不得启动服务，也不得依赖修改控制器的 `process.env`：其进程在读取完成后即会退出。配置本身仍属于拥有文件系统和网络访问权限的可信可执行代码；此隔离机制控制的是新鲜度与生命周期，而非权限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 默认为 60 秒，并接受最大不超过 10 分钟的正值。定义读取与生态读取使用相同的子进程生命周期：调用方等待结果和进程退出，超时会终止读取进程，父进程断开连接则会结束挂起的异步读取。输出为私有且上限为 1 MiB；返回数据的上限为 16 MiB。失败时会保留长度受限且已脱敏凭据的原因与根因。导入过程中的输出不会污染 CLI JSON。

### 顶层字段 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 字段 | 类型 | 必填 | 默认值 |
| ---- | ---- | :--: | ------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | 端口 `8080`，镜像 `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | one_for_one / 5 / 60 000 ms / expo |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | 15 s / 5 s |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | info / 50 MB / 10 / true / 14 天 |

`StackName` 为 `'dev' | 'test' | 'staging' | 'prod' | string`。

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` 中的每一项：

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| 字段 | 用途 |
| ---- | ---- |
| `name` | 唯一的应用标识 — 所有 CLI 命令均使用该名称 |
| `bootstrap` | 源码或已编译的 bootstrap 路径，相对于 `cwd` 或为绝对路径 |
| `script` | 传统 `main.ts` 的路径（旧版单进程应用） |
| `enabled` | 设为 `false` 时在 `startAll` 期间跳过 |
| `critical` | 崩溃次数超过 `maxRestarts` 时会导致**守护进程（daemon）**退出 |
| `dependsOn` | 等待这些应用报告健康状态后再启动当前应用 |
| `env` | 应用级环境变量，会覆盖合并到进程环境变量之上 |
| `cwd` | 相对路径的基准目录；自动设为配置文件所在目录 |
| `restartPolicy` | 覆盖生态级 `supervision` 的应用级策略（包含 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom` | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用于导入经过验证的生产方发布产物 |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 基于发布产物运行的应用的已编译入口点、仅请求验证入口及已安装边界根目录 |
| `startupTimeout` | 就绪握手的最长等待毫秒数，超时则视为失败（默认值：bootstrap 子进程为 `60_000` ms，传统 `script` 应用为 `30_000` ms） |
| `watch` | 开发模式文件监听：字符串表示目录；或完整配置对象；或 `false` |
| `staticCheckoutFiles` | 传统 `watch: false` 应用上相对于 `cwd` 的精确受跟踪静态浏览器资源（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`），有资格参与仅检出式的 `omnitron sdk reattest` |

每个生态条目描述一个应用。请在各个 `defineSystem` 进程条目上通过 `processes[].instances` 声明副本数量；传统的 `script` 条目只启动一个进程。不存在应用级别的 `instances` 覆盖配置。若现有配置中出现非 1 的倍数值，系统会在生命周期变更前直接拒绝，而不会静默启动少于请求数量的进程。运行时池扩缩容使用 `omnitron scale <app> <count> --process <pool>`，且不会重写已声明的拓扑结构。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 个名称唯一的检查项。`intervalMs`（1–300 秒，默认 5 秒）限制结果复用的有效期；`timeoutMs`（100 ms–10 秒，默认 3 秒）限制每次 HTTP 检查的超时时间。HTTP 探针需声明 `url`、可选的成功状态码 `expectedStatus`，以及可选的包含 1–16 个精确 JSON 标量字段的 `expect`。每个传统应用可配置一个心跳探针，声明相对于 `cwd` 的 `file` 以及 `maxAgeMs`（1 秒–24 小时），并在该报告中合并多项业务域检查。Bootstrap 应用则通过 `hooks.onHealthCheck` 上报已完成的工作。参见[就绪与心跳示例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

文件系统监视器按完整路径段进行比较：`['test']` 会排除测试目录；`['test/**']` 不是 glob 模式，因此不会匹配任何路径段。默认排除目录包括 `node_modules`、`dist`、`.git` 以及测试目录。引导源码变更会使用编译器的导入图，包括工作区库。关于这两种监视器模式，请参阅[开发指南](./recipes.md)。

监视（watch）是共享所有者内部的应用策略。即使其他应用处于开发模式，已安装的发布版本也会被排除在监视器和源码编译之外。它们的 `releaseRoot` 标明了已安装版本的执行边界；启动回执和完整性检查仍会验证其文件。请勿为了绕过发布准入而向源码条目添加 `releaseRoot`。

`watch: false` 会抑制源码条目的自动重建与重启；显式重启仍会编译其当前的 TypeScript 源码。禁用监视会等待监视器释放，并取消已排队的自动重启。重新启用时，系统会协调在禁用期间产生的变更，无需再次编辑文件。

如果应用在重启过程中正处于停止阶段时被显式重新定义，先前的重启请求将被取消（即使新旧定义完全相同也是如此）。该应用将保持停止状态并采用当前定义；请检查后显式启动它。在应用定义未变更的情况下，仅禁用全局监视仍会允许已获准入的重启完成。

停止并恢复已安装的栈会独立于该监视策略保留其已验证的发布版本。这些保证要求同步更新执行所有者；仅更新控制器无法更改已加载在旧版所有者中的监视器。

### `IStackConfig` {#istackconfig}

栈用于限定项目中的特定环境范围。启动和自动恢复会独立准入已启用的栈：本地 Docker 的可用性不会限制远程挂载或使用外部基础设施的栈。置备失败仅关联到受影响的栈，该栈会按自身的指数退避策略（1 至 15 分钟）进行重试。运行中和降级状态的栈仍处于应用监督之下；恢复流程不会将它们整体重启。

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| 字段 | 作用 |
| --- | --- |
| `type` | `local` — 单主机；`remote` — 单远程主机；`cluster` — 多节点 |
| `infrastructureOwnership` | `stack`（默认）拥有置备/迁移权限；`controller` 是生成的非拥有型节点分配；`external` 使用显式配置的现有服务 |
| `managedOrigin` | `controller` 分配所需的源项目/栈绑定；绝不从项目基名推断 |
| `watch` | 托管源码应用默认为 `true`；需要时可显式禁用 |
| `nodes` | 用于 `remote`/`cluster`：`IStackNode` 参与者列表 |
| `infrastructure` | 按栈覆盖生态系统的 `infrastructure` 配置 |
| `settings` | 容器前缀、端口偏移、环境变量、日志级别 |
| `apps` | `'all'` 或显式列表 —— 指定哪些生态系统应用在此栈中运行 |
| `portRange` | 在此端口窗口内为栈服务自动分配端口 |
| `serviceOverrides` | 按服务覆盖声明的基础设施（例如指向外部主机等） |
| `capacity` | 可选启用的 `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`，可选 `monthlyCostPerHost`），供 `omnitron topology capacity` 和滚动部署暂停准入使用 |
| `release` | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 接收方本地的已验证发布版安装指针（绝不通过交接 RPC 传递） |

非拥有模式仅适用于本地应用分配。它们会保留显式的应用连接设置，拒绝栈级基础设施声明和 `serviceOverrides`，并忽略可能属于其他栈的生态系统基础设施默认值。需求发现并不会授权节点创建替代服务或运行其迁移。请参阅[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

每个远程节点都运行自己的 omnitron 守护进程（通常作为 **slave**）。master 守护进程通过 `OmnitronSync` 服务协调状态复制。

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

端口偏移允许你在同一台主机上并行运行 `dev` 和 `staging` 栈：

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — 重启策略 {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| 策略 | 行为 |
| --- | --- |
| `one_for_one` | 仅重启崩溃的应用；其他应用继续运行 |
| `one_for_all` | 当一个应用崩溃时重启所有应用（原子栈重启） |
| `rest_for_one` | 重启崩溃的应用以及在其之后启动的每一个应用（级联修复） |

默认值：`one_for_one` / `5` 次重启 / `60 000` 毫秒时间窗口 / 指数退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| 字段 | 作用 |
| --- | --- |
| `healthCheck.interval` | 探针运行频率（默认 15 秒） |
| `healthCheck.timeout` | 单次探针超时时间（默认 5 秒） |
| `metrics.interval` | 采样周期（默认 5 秒） |
| `metrics.historyMaxAge` | 持久化历史保留时长（默认为 `7d`）；Titan 会校验该时长。在配置了虚拟 `storageRoots` 的托管 master 上，`ControllerMetricsStorage` 会保护主机预留空间并自适应调整归档频率（[可观测性](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention` | 遗留数值设置；不控制持久化存储 |
| `alertSink` | 用于守护进程告警的可选 Netron 投递目标 `{ app, service, method, host? }` |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` 和 `maxFiles` 限制磁盘上轮转**文件**的大小与数量。`databaseRetentionDays` 则限制数据库**表**的保留期限——这是一种具有不同故障模式的存储介质，在该配置出现之前，该表完全没有上限：开发主机上的 `logs` 表曾达到 13 GB。两周的时间足够用于排查周末发生的故障，同时又足够短，从而避免该表继续成为磁盘上占用空间最大的对象。

保留策略会删除数据行，但不会缩减磁盘文件大小。Postgres 会将释放的页面保留在表内并复用它们，因此曾经体积庞大的表在磁盘上仍会保持较大占用——`doctor` 会将其单独报告为 `db.bloated`，并提示你使用 `VACUUM FULL` 或 `pg_repack` 回收空间。如果 `logs` 表的磁盘占用远大于其活跃行数，说明保留策略正在生效，只是释放的空间尚未归还给操作系统。

当守护进程收到的配置中缺少该键时，它会**关闭**保留策略——在收集器内部随意设定默认值可能会导致无人要求删除的历史记录被误删。按常规方式加载的配置会携带上述默认值；手动组装的配置则不会。

按应用覆盖的配置位于 `IAppDefinition.observability.logging`（参见下文的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

配置后，Omnitron 会为每个栈置备一个 OpenResty/Lua 网关容器——提供反向代理、维护模式（由 Redis 驱动）、限流以及未来的 PoW 验证码功能。

## `defineSystem(definition)` —— 单应用 `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### 顶层字段 —— `IAppDefinition` {#top-level-fields--iappdefinition}

| 字段 | 类型 | 必填 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :------: |
| `name` | `string` | ✓ |
| `version` | `string` | ✓ |
| `processes` | `IProcessEntry[]` —— 必须包含 ≥ 1 个条目 | ✓ |
| `requires` | `IAppRequirements` *（已弃用；请改用 `config/default.json` 中的 `omnitronConfig.infrastructure`）* | |
| `auth` | 应用级认证管理器 / JWT 配置 | |
| `config` | `{ sources?, envPrefix? }` | |
| `shutdown` | `{ timeout?, priority?, drainConnections? }` | |
| `hooks` | `beforeCreate`、`afterCreate`、`beforeStart`、`afterStart`、`beforeStop`、`afterStop`、`onHealthCheck` | |
| `omnitronConfig` | `OmnitronAppConfig` —— 声明式基础设施（database、redis、s3、自定义服务） | |
| `env` | `Record<string, string>` | |
| `cwd` | `string` | |
| `observability` | `{ metrics?, tracing?, logging? }` | |

### `IProcessEntry` —— `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每个条目恰好对应一个派生进程（当 `instances > 1` 时，则对应由 N 个派生进程组成的进程池）。

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### 拓扑 —— 跨进程服务网格 {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` —— Omnitron 会自动从该进程发现 `@Service` 元数据，并在应用的私有 Netron 上下文中注册代理。进程池使用负载均衡分发；单例进程则会跟随其当前的子进程。
- `access: [...]` —— 该进程所需的 Netron 服务名称列表。引导程序会通过 `createToken('topology:{ServiceName}')` 将代理注入到 DI 中。

服务名称在单次应用启动内进行解析。其他项目或栈中的相同名称相互独立；同一应用内存在重复提供者会导致启动失败。参见[应用服务隔离](./topology.md#application-service-isolation)。

`access` 用于声明注入的同级进程代理。同一应用中的进程共享其私有服务命名空间。它不会在这些同级进程之间建立操作系统级隔离或按方法粒度的授权控制。

#### 传输层 {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

设置 `transports.http.port` 或 `.websocket.port`，即可从该特定进程通过对应协议暴露 Netron。

#### 扩缩容（进程池模式，`instances > 1`） {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

`auto` 策略使用 `titan-pm` 自动扩缩器——编排器会根据目标指标增减工作进程。`fixed` 策略则无论负载如何，始终保持所声明的 `instances` 数量。

#### 单进程认证 {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` 显式禁用认证；省略则继承应用的认证配置。

### `OmnitronAppConfig` —— 声明式基础设施（单应用 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

位于 `config/default.json` 的 `omnitron` 键下（而非 `bootstrap.ts` 中）：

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

| 字段 | 类型 |
| ----------------- | ------------------------------------------------------------- |
| `database` | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不会读取 `dedicated`；每个应用都会在栈的共享 PostgreSQL 容器中获得自己的数据库） |
| `redis` | `boolean \| { prefix?, dedicated? }`（不会读取 `dedicated`；每个应用共享栈的 Redis 容器并分配独立的 DB 索引） |
| `s3` | `boolean \| { bucket?, quota? }` |
| `services` | `{ discovery?, notifications?, pricing? }` |
| `infrastructure` | `Record<string, IServiceRequirement>` —— 自定义容器 |

`services` 用于开启由守护进程为你接入的共享能力，而非由其置备的基础设施：

| 标志 | 接入的能力 |
| ---- | ------------- |
| `discovery` | 将应用注册到服务发现 |
| `notifications` | 将应用连接到通知 Redis 数据库 |
| `pricing` | 注入 `pricingRedis` —— 包含主机、端口、密码以及 **pricing 应用自身的 Redis 数据库索引** —— 使该应用能够直接从源头读取价格数据，而无需通过 RPC 请求 |

`pricing` 是值得特别了解的一个标志：它在设计上就是跨应用的，其数据库索引由守护进程分配而非由你手动编写，并且没有其他机制能为应用提供连接至另一个应用 Redis 的入口。

Omnitron 会读取这些配置，置备缺失的基础设施，并在应用启动时注入解析后的环境变量（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）。应用永远无需硬编码基础设施地址。

→ 完整参考：[基础设施](./infrastructure.md)。

### 生命周期钩子 {#lifecycle-hooks}

应用级和进程级 `hooks` 具有相同的结构：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

进程级钩子会覆盖应用级钩子。使用 `beforeStart` 进行模式合理性检查；在单实例进程上使用 `prepare`（配合 `activation: 'after-ready'`，替代 `afterStart`）以在工作进程和探针均已验证就绪后再放行激活（当任意进程声明了 `activation` 时，默认的 `shutdown.timeout` 会变为 `15_000` 毫秒 / `PREPARED_SHUTDOWN_MS`）；使用 `afterStart` 进行缓存预热；使用 `onHealthCheck` 向健康探针暴露自定义检查项。返回带有可操作 `message` 值的具名 `checks`：诸如 `details` 之类的任意字段不属于进程健康契约的一部分。守护进程会为 CLI 和 Console 保留检查项名称和消息。参见[领域就绪性](./diagnostics.md#domain-readiness)。

### 自定义路由 {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

自定义路由与通过 Netron 暴露的服务并存于同一 HTTP 传输层上。

## 守护进程配置 —— `IDaemonConfig`（非项目配置） {#daemon-config--idaemonconfig-not-project-config}

守护进程自身的配置 —— 路径、端口、角色、集群、密钥、健康监控器 —— **不在** `omnitron.config.ts` 中。默认值已内置于代码中（参见[守护进程 / 配置默认值](./daemon.md#daemon-configuration)）。请将受支持的实例策略持久化到 `~/.omnitron/config.json`（或所选的 `OMNITRON_HOME`）中。CLI 标志和环境变量仅覆盖其显式暴露的设置。这些均为启动时配置，而非运行时热变更。

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

另有三项实例级设置存储在 `SavedDaemonConfig`（`~/.omnitron/config.json`）中，而非 `IDaemonConfig` 本身：`webapp?: boolean`（是否自动启动 Console 服务器）、`releaseStore?: ReleaseStoreConfig`（S3 兼容制品库 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`），以及 `storageRoots?: StorageRootPolicy`（由 `omnitron storage roots` 保存的实例本地文件系统标识，最初可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设，绝不会合并到 RPC 可见的守护进程设置中，并且在以虚拟模式配置时，还会在托管主节点上激活 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)）。

### 数据库备份策略 {#database-backup-policy}

将该字段合并到守护进程现有的 `config.json` 中，同时保留其其他设置及私有文件权限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

该值为正整数（单位为毫秒），最大为 `86400000`（24 小时）。省略时默认选择 30 分钟。同一时间预算涵盖每次本地或 Docker PostgreSQL 的转储与恢复，包括流传输、压缩以及持久化文件发布。无效值会在备份 RPC 和调度器可用前拒绝启动。S3 对象传输和 Tor 归档不使用此设置。

请通过计划内重启或经过评审的[后端替换](./backend-handoff.md)加载变更后的策略。使用 `omnitron backup schedules --json` 读取当前生效的 `databaseTimeoutMs` 以及上一次定时轮次的执行情况。该截止时间包含写入不断增长的归档文件所花费的时间。超时到期时，诊断信息会报告所处阶段及已处理的归档字节数。对于 gzip 转储，该计数为压缩后的字节数。PostgreSQL 会单独报告未压缩的传输进度。增加时间预算时，请确认存储空间足以容纳整个归档文件。在恢复操作超时前已应用的 SQL 可能会保留在数据库中。参见[备份与恢复](./cli.md#backups)。

#### 从定时转储中排除本地数据库 {#scheduled-database-exclusions}

0.4.13 源码在守护进程的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。可将其设置为精确的 `project/stack/database` 目标列表。名为 `project/stack` 的条目会覆盖该主机上该栈中的所有 PostgreSQL 数据库。例如，开发者可以排除可重新生成的缓存和临时测试环境，同时让现有的每小时定时任务继续保护其他数据库。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略该配置或设为空列表时，将包含所有符合条件的数据库。守护进程会在启动时将该策略应用于定时的 `all`、`full` 以及单数据库轮次。控制面、守护进程状态及其他资源备份保持其正常范围。在经过评审的重启或后端替换之后，`omnitron backup schedules --json` 会显示已加载的排除项、它们所覆盖的可达数据库，以及每次轮次记录的排除情况。手动备份与恢复仍使用记录的数据库来源。定时轮转会保留属于被排除数据库的归档文件；当旧归档文件所记录的来源可能匹配某条排除规则时，同样会予以保留。其他数据库则保持正常的轮转策略。

## 运行时 DTO（由 RPC 返回） {#runtime-dtos-returned-by-rpc}

这些数据结构会出现在 `omnitron status` 的 JSON 输出以及 Web 应用数据中。

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: string;
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`、`AggregatedHealthDto`、`LogEntryDto`、`AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

定义在 `src/config/types.ts` 中 —— 精确的字段结构请查阅该文件（`AggregatedHealthDto.apps[name]` 还包含可选的 `observedAt`）。CLI 和 Web 应用会通过强类型的 `DaemonClient` 直接使用它们。

## 校验 {#validation}

`defineSystem()` 会在模块加载时使用 `validateProcessTopology`（同样从 `@omnitron-dev/omnitron` 和 `@omnitron-dev/omnitron/config` 导出）同步执行校验：

| 检查项 | 抛出异常 |
| --- | --- |
| `name` 缺失或非字符串 | `DefineSystemError` |
| `processes` 为空 | `DefineSystemError('At least one process must be defined')` |
| 非普通对象或不可枚举的进程描述符 | `DefineSystemError` (`validateProcessTopology`) |
| 进程缺少 `name` | `DefineSystemError('Every process must have a name')` |
| 进程缺少 `module` | `DefineSystemError('Process X must have a module path')` |
| 进程名称重复 | `DefineSystemError('Duplicate process name X')` |
| HTTP 端口不是 1–65535 的整数 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 端口不是 1–65535 的整数 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| 在 `instances > 1` 时使用固定 HTTP/WS 端口，或绑定地址重叠（`0.0.0.0`、`[::]`、规范化后的 IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 自动扩缩容边界无效（必须满足 `2 <= instances <= maxInstances`） | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` 与 `instances > 1` 同用、缺少 `hooks.prepare` 或与 `afterStart` 组合使用 | `DefineSystemError` (`validateProcessTopology`) |
| 在没有 HTTP/WS 端口的进程上配置 `rateLimit`，或策略不可序列化 | `DefineSystemError` (`validateRateLimits`) |

无效配置会在 `import('bootstrap.js')` 时失败——守护进程会将该错误呈现出来，并将应用标记为 `errored`。

## 加载器行为 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 会**直接在 `cwd` 内**查找 `omnitron.config.ts`、`omnitron.config.js` 和 `omnitron.config.mjs`——它不会向上遍历父目录。运行 `omnitron up` 时，解析顺序依次检查：

1. 显式指定的 `--config <path>`。
2. 项目注册表中显式指定的 `--project <name>`。
3. 与 `cwd` 匹配的已注册项目（`omnitron.config.ts` 直接位于 `cwd` 中）。
4. 第一个已注册项目，然后回退到 `loadEcosystemConfig(cwd)`。

保存在项目目录中 `omnitron.stacks.json` 内的用户自定义栈，会合并在 `omnitron.config.ts` 的声明之下（名称冲突时以 `config.stacks` 优先）。`@omnitron-dev/omnitron/config` 还导出了 `createOmnitronConfigSchema(z)`（用于 `config/default.json` 中 `omnitron` 代码块的 Zod 校验器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 和 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 会自动标记为声明该应用的配置文件所在目录——应用条目内的相对路径将基于项目根目录而非守护进程的工作目录解析。通常很少需要手动覆盖。

## 推荐目录结构 {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — 编译产物
  - `ingest/`
- `infra/`
  - `nginx/` — 网关配置（由 ecosystem.gateway 引用）
- `package.json`
:::

## 反模式 {#anti-patterns}

- **在 `omnitron.config.ts` 中存放密钥。** 该文件会提交到代码库中。请使用 `omnitron secret set` 并在应用内通过 `process.env` 读取。
- **在同一个应用中混用 `bootstrap` 和 `script`。** 二选一：新代码使用 `bootstrap`，仅在遗留的传统应用中使用 `script`。
- **跨栈硬编码端口号。** 请使用 `portOffsets`，以便开发环境与预发布环境能在同一台主机上共存。
- **配置 `instances > 1` 却未配置 `topology.expose`。** 没有 `expose` 时，进程池工作进程对同级进程是不可见的。请添加该配置，或取消进程池。
- **到处设置 `critical: true`。** 这会导致任何崩溃都拖垮整个守护进程。请将 `critical` 保留给唯一那个缺席即导致部署真正失效的应用。
- **手动编辑 `config/default.json` 来添加基础设施**，而不是使用 `OmnitronAppConfig`。其模式会经过校验——声明式配置才是正确的做法。

## 交互式 SSH 策略 {#interactive-ssh-policy}

以编程方式构建或启动守护进程（`DaemonStartOptions`）时，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 和 `disconnectTimeoutMs`。它不会从 `omnitron.config.ts` 中读取。请参阅 [SSH 策略表与默认值](./terminal.md#session-lifetime-and-limits)。

## 文件工作区导出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用于按节点配置管理员文件访问权限；它不是项目生态配置。省略该项时，将在守护进程的操作系统权限范围内暴露 `/` 文件系统。设置 `enabled: false` 或 `roots: []` 可禁用导出。显式指定 `roots` 数组会用 `{ id, label, path, readOnly? }` 条目替换默认设置。有关配置示例与边界限制，请参阅[文件工作区](./files.md#configure-access-per-node)。

## 延伸阅读 {#see-also}

- [架构](./architecture.md) — 这些配置所驱动的组件
- [守护进程](./daemon.md) — 自身配置与生命周期
- [编排器](./orchestrator.md) — `defineSystem` 在启动时的转换形态
- [基础设施](./infrastructure.md) — 深入了解 `OmnitronAppConfig`
- [CLI](./cli.md) — 读取此配置的命令
