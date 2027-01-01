---
sidebar_position: 7
id: "zh/omnitron/configuration"
slug: "/zh/docs/omnitron/configuration"
title: "配置"
description: "omnitron.config.ts、defineEcosystem() 与 defineSystem() 的完整字段说明。"
locale: "zh"
canonicalId: "omnitron/configuration"
canonicalSha256: "231866d03fd7c92c"
---

# 配置 {#configuration}

一个代码仓库对应一个[包含多个栈的项目](./projects.md)。根配置用于定义共享的应用；额外的配置文件可以提供命名栈，而无需创建额外的项目。

Omnitron 由两个文件驱动：

| 文件 | 用途 | 导入 |
| ---- | ------- | ------- |
| `omnitron.config.ts`（仓库根目录） | **Ecosystem** —— 包含哪些应用、栈与基础设施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（各应用独立） | **System** —— 应用运行哪些进程 | `defineSystem({ ... })` |

ecosystem 文件通过 `default` 导出数据或工厂函数；bootstrap 文件导出其系统定义。ecosystem 加载器会按 `omnitron.config.ts`、`.js`、`.mjs` 的顺序检查选定的项目目录。也可以使用 `loadEcosystemConfigFile` 显式指定文件。守护进程会在启动时读取每个应用的 bootstrap 文件。

已根据 `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）核对验证。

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

当省略 supervisor、monitoring 和 logging 配置节时，它们将使用各自的默认值。

### 工厂函数与全新配置读取 {#factories-and-fresh-configuration-reads}

异步工厂函数可以将构建输入与运行时密钥分离：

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

`runtime` 是默认阶段。常规发布构建器会传入 `release`，因此无需读取示例中的令牌。示例中所选的应用仍须声明 `bootstrap`、`script` 或精确的发布引用。构建输入以及导入的注册信息均会参与[源码准入](./releases.md)。

每次读取都会在一个新的短生命周期进程中对实际文件及其完整的原生导入图进行求值。更改传递导入会在下次重载时生效；不会保留先前选择遗留的 ESM 或 CommonJS 缓存。TypeScript、`import.meta.url`、`createRequire`、调用时的工作目录以及当前环境变量均保持其常规语义。相对应用路径随后会锚定到配置所在目录；显式指定的绝对 `cwd` 则予以保留。

工厂函数返回纯声明式对象、数组和有限原始值。可选的 `undefined` 值会被保留。返回值中的函数、访问器、类实例、循环引用、symbol 以及 bigint 值都会被拒绝，而不会静默移除或强制转换。请将可执行的生命周期钩子放在 `defineSystem` 中，而不是 ecosystem 的返回结果中。工厂函数不得启动服务，也不得依赖修改控制器的 `process.env`：其进程在读取完成后即会退出。配置本质上仍是拥有文件系统和网络访问权限的可信可执行代码；这种隔离机制控制的是配置新鲜度和生命周期，而非权限边界。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 默认为 60 秒，并接受最大不超过 10 分钟的正值。定义读取与 ecosystem 读取采用相同的子进程生命周期管理：调用方等待结果返回和进程退出，超时会终止读取进程，父进程断开连接则会结束挂起的异步读取。输出为私有输出且上限为 1 MiB；返回数据上限为 16 MiB。失败时会保留长度受限且已脱敏凭证信息的原因（reason）与根因（cause）。导入过程中的输出不会污染 CLI JSON。

### 顶层字段 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 字段 | 类型 | 必填 | 默认值 |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | 端口 `8080`，镜像 `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | | one_for_one / 5 / 60 000 ms / expo（在 `defineEcosystem` 中可选，在解析后的 `IEcosystemConfig` 中填充） |
| `monitoring` | `{ healthCheck, metrics }` | | 15 s / 5 s（在 `defineEcosystem` 中可选，在解析后的 `IEcosystemConfig` 中填充） |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | | info / 50 MB / 10 / true / 14 天（在 `defineEcosystem` 中可选，在解析后的 `IEcosystemConfig` 中填充） |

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
| --------------- | ------------------------------------------------------------------------- |
| `name` | 唯一应用 ID —— 由每个 CLI 命令使用 |
| `bootstrap` | 源码或编译后的 bootstrap 路径，相对于 `cwd` 或绝对路径 |
| `script` | 经典 `main.ts` 的路径（传统单进程应用） |
| `enabled` | 设为 `false` 时在 `startAll` 期间跳过 |
| `critical` | 崩溃次数超过 `maxRestarts` 时会导致**守护进程**关闭 |
| `dependsOn` | 等待这些应用报告健康后再启动当前应用 |
| `env` | 应用级环境变量，覆盖合并到进程环境变量之上 |
| `cwd` | 相对路径的基准目录；自动标记为配置文件所在目录 |
| `restartPolicy` | 按应用覆盖 ecosystem 的 `supervision` 配置（包括 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom` | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用于导入经验证的生产方发布产物 |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 基于发布产物运行的应用的编译入口点、仅请求验证入口点以及已安装边界根目录 |
| `startupTimeout` | 就绪握手的最长毫秒数，超时则视为失败（默认值：bootstrap 子进程为 `60_000` ms，经典 `script` 应用为 `30_000` ms） |
| `watch` | 开发模式文件监听：字符串表示目录；完整配置对象；或 `false` |
| `staticCheckoutFiles` | 经典 `watch: false` 应用中精确的相对于 `cwd` 的受跟踪静态浏览器资产（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`），具备仅检出模式 `omnitron sdk reattest` 的资格 |

一个 ecosystem 条目描述一个应用。请通过 `processes[].instances` 在各个 `defineSystem` 进程条目上声明副本数；经典 `script` 条目只启动一个进程。不存在应用级别的 `instances` 覆盖项。现有配置中的非单位倍数会在生命周期变更前被拒绝，而不会静默启动少于请求数量的进程。运行时进程池扩缩容使用 `omnitron scale <app> <count> --process <pool>`，且不会改写已声明的拓扑结构。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 个唯一命名的检查项。`intervalMs`（1–300 秒，默认 5 秒）限定结果复用间隔；`timeoutMs`（100 毫秒–10 秒，默认 3 秒）限定每次 HTTP 检查的超时时间。HTTP 探针需声明 `url`、可选的成功状态码 `expectedStatus`，以及可选的包含 1–16 个精确 JSON 标量字段的 `expect`。每个经典应用可配置一个心跳探针，声明相对于 `cwd` 的 `file` 以及 `maxAgeMs`（1 秒–24 小时），并在该报告中组合多项领域检查。bootstrap 应用通过 `hooks.onHealthCheck` 上报已完成的工作。参见[就绪与心跳示例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

文件系统监听器按完整路径段进行匹配：`['test']` 会排除测试目录；`['test/**']` 不是 glob 模式，不会匹配任何路径段。默认排除目录包括 `node_modules`、`dist`、`.git` 以及测试目录。引导源码（bootstrap source）的变更检测会使用编译器的导入图，包括工作区库。关于这两种监听模式，请参见[开发指南](./recipes.md)。

监听（watch）是共享宿主（shared owner）内的应用级策略。即使其他应用处于开发模式，已安装的发布版本也会被同时排除在监听器和源码编译之外。它们的 `releaseRoot` 标记了已安装版本的执行边界；启动回执（launch receipts）和完整性检查仍会验证其文件。切勿为了绕过发布准入而向源码条目添加 `releaseRoot`。

`watch: false` 会禁止对源码条目执行自动重建和自动重启；但显式触发重启时仍会编译其当前的 TypeScript 源码。禁用监听会等待监听器释放并取消排队的自动重启。重新启用监听时，会自动协调在禁用期间发生的变更，无需再次编辑文件。

如果应用在重启过程中正处于停止阶段时被显式重新定义，先前的重启请求将被取消（包括内容完全相同的重新定义）。该应用会保持使用当前定义的停止状态；请检查其状态并显式启动它。如果应用的定义未发生变化，仅禁用全局监听仍允许已准入的重启流程完成。

停止并恢复已安装的栈（stack）会独立于此监听策略保留其经过验证的发布版本。这些保证需要更新执行宿主（execution owner）；仅更新控制器无法改变旧版本宿主中已经加载的监听器。

### `IStackConfig` {#istackconfig}

栈（stack）用于界定项目内的一个运行环境。启动引导与自动恢复会独立准入各个已启用的栈：本地 Docker 是否可用不会阻塞远程节点挂载或使用外部基础设施的栈。置备（provisioning）失败仅影响受波及的栈，该栈会按自身的指数退避策略（1 到 15 分钟）进行重试。正在运行和降级状态的栈仍处于应用监督之下；恢复流程不会将其整体重启。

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

| 字段 | 效果 |
| ---- | ---- |
| `type` | `local` — 单主机；`remote` — 单远程主机；`cluster` — 多节点 |
| `infrastructureOwnership` | `stack`（默认值）负责置备与迁移；`controller` 为生成的非自有节点分配（non-owning node allocation）；`external` 使用显式配置的现有服务 |
| `managedOrigin` | `controller` 分配必需的源项目/栈绑定；绝不从项目基础名称（basename）推断 |
| `watch` | 托管源码应用默认为 `true`；需要时可显式禁用 |
| `nodes` | 用于 `remote`/`cluster`：参与节点 `IStackNode` 列表 |
| `infrastructure` | 按栈覆盖生态系统的 `infrastructure` 配置 |
| `settings` | 容器前缀、端口偏移、环境变量、日志级别 |
| `apps` | `'all'` 或显式列表 — 在此栈中运行的生态系统应用 |
| `portRange` | 在此端口窗口内为栈服务自动分配端口 |
| `serviceOverrides` | 按服务覆盖所声明的基础设施（例如指向外部主机等） |
| `capacity` | 可选启用的 `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`，以及可选的 `monthlyCostPerHost`），供 `omnitron topology capacity` 与滚动部署暂停准入使用 |
| `release` | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 接收方本地已验证的发布版本安装指针（绝不通过交接 RPC 传递） |

非自有（non-owning）模式仅适用于本地应用分配。它们会保留显式的应用连接设置，拒绝栈级基础设施声明和 `serviceOverrides`，并忽略可能属于其他栈的生态系统基础设施默认值。需求发现不会授权节点创建替代服务或运行其迁移。参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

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

每个远程节点都运行各自独立的 omnitron 守护进程（通常作为 **slave**）。主守护进程（master）通过 `OmnitronSync` 服务协调状态复制。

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

端口偏移量允许你在同一台主机上并行运行 `dev` 和 `staging` 栈：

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
| ---- | ---- |
| `one_for_one` | 仅重启崩溃的应用；其余应用继续运行 |
| `one_for_all` | 当一个应用崩溃时重启所有应用（原子级全栈重启） |
| `rest_for_one` | 重启崩溃的应用及在其之后启动的所有应用（级联修复） |

默认值：`one_for_one` / `5` 次重启 / `60 000` ms 时间窗口 / 指数退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| 字段 | 效果 |
| ---- | ---- |
| `healthCheck.interval` | 探针运行频率（默认 15 s） |
| `healthCheck.timeout` | 单次探针超时时间（默认 5 s） |
| `metrics.interval` | 指标采样间隔（默认 5 s） |
| `metrics.historyMaxAge` | 持久化历史保留时长（默认 `7d`）；Titan 会校验该时长。在具有虚拟 `storageRoots` 的托管主节点（managed masters）上，`ControllerMetricsStorage` 会保护主机预留空间并自适应调整归档频率（见[可观测性](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention` | 遗留的数值型设置；不控制持久化存储 |
| `alertSink` | 可选的守护进程告警 Netron 投递目标 `{ app, service, method, host? }` |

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

`maxSize` 和 `maxFiles` 用于限制磁盘上轮转**文件**的大小与数量。`databaseRetentionDays` 则用于限制**数据表**的大小——它是另一种具有不同故障模式的存储介质，在引入该配置之前，数据表完全没有容量上限：开发主机的 `logs` 表曾膨胀到 13 GB。两周的保留期既足够用来排查周末发生的故障，也足够短，从而避免该表成为磁盘上占用空间最大的对象。

保留策略只删除行，不会缩小物理文件体积。Postgres 会将释放的数据页保留在表内以便复用，因此曾经膨胀过的数据表在磁盘上仍会保持较大体积——`doctor` 会将其单独报告为 `db.bloated`，并提示你使用 `VACUUM FULL` 或 `pg_repack` 回收空间。如果 `logs` 表的磁盘占用远大于其实际存活行数所应占用的空间，说明保留策略正在正常工作，只是物理空间尚未归还给操作系统。

当守护进程接收到的配置中缺少该键时，它会**关闭**保留策略——如果收集器内部擅自使用错误的默认值，可能会删除无人要求删除的历史记录。通过常规方式加载的配置会携带上述默认值；而手动组装的配置则不会。

按应用覆盖的日志配置位于 `IAppDefinition.observability.logging`（参见下文的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

配置后，Omnitron 会为每个栈置备一个 OpenResty/Lua 网关容器——提供反向代理、维护模式（由 Redis 驱动）、速率限制以及未来的 PoW 验证码功能。

## `defineSystem(definition)` — 每个应用的 `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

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

### 顶层字段 — `IAppDefinition` {#top-level-fields--iappdefinition}

| 字段             | 类型                                                                                                                                | 必填 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :--: |
| `name`           | `string`                                                                                                                            |  ✓   |
| `version`        | `string`                                                                                                                            |  ✓   |
| `processes`      | `IProcessEntry[]` — 必须包含 ≥ 1 个元素                                                                                             |  ✓   |
| `requires`       | `IAppRequirements` *(已弃用；请改用 `config/default.json` 中的 `omnitronConfig.infrastructure`)*                                    |      |
| `auth`           | 应用级认证管理器 / JWT 配置                                                                                                         |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |      |
| `hooks`          | `beforeCreate`、`afterCreate`、`beforeStart`、`afterStart`、`beforeStop`、`afterStop`、`onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 声明式基础设施（database、redis、s3、自定义服务）                                                             |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每个条目都会对应创建恰好一个 fork 进程（当 `instances > 1` 时则对应一个包含 N 个 fork 的进程池）。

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

#### 拓扑 — 跨进程服务网格 {#topology--cross-process-service-mesh}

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

- `expose: true` — Omnitron 会自动从该进程发现 `@Service` 元数据，并在应用的私有 Netron 上下文中注册代理。进程池使用负载均衡分发；单例则始终跟随其当前子进程。
- `access: [...]` — 该进程所需的 Netron 服务名称列表。引导程序会将代理以 `createToken('topology:{ServiceName}')` 注入到 DI 中。

服务名称在单次应用启动内解析。其他项目或栈中的同名服务相互独立；同一应用内存在重复的提供者会导致启动失败。参见[应用服务隔离](./topology.md#application-service-isolation)。

`access` 声明需要注入的同级进程代理。同一应用中的进程共享其私有服务命名空间。它不会在这些同级进程之间创建操作系统级隔离或按方法粒度的授权。

#### 传输协议 {#transports}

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

`auto` 策略使用 `titan-pm` 自动扩缩器——编排器会根据目标指标增减工作进程。`fixed` 则无论负载如何，始终保持所声明的 `instances` 数量。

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

### `OmnitronAppConfig` — 声明式基础设施（每个应用的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

位于 `config/default.json` 中的 `omnitron` 键下（而非 `bootstrap.ts` 中）：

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

| 字段             | 类型                                                          |
| ---------------- | ------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不会读取 `dedicated`；每个应用都会在栈共享的 PostgreSQL 容器中获得自己的数据库） |
| `redis`          | `boolean \| { prefix?, dedicated? }`（不会读取 `dedicated`；每个应用共享栈的 Redis 容器并分配独立的 DB 索引） |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — 自定义容器            |

`services` 用于启用由守护进程为您连接的共享能力，而非由其置备的基础设施：

| 标志            | 连接的内容                                                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `discovery`     | 将应用注册到服务发现                                                                                                                                                 |
| `notifications` | 将应用连接到通知 Redis 数据库                                                                                                                                        |
| `pricing`       | 注入 `pricingRedis` —— 包含主机、端口、密码以及 **pricing 应用自身的 Redis 数据库索引** —— 使该应用能够直接从数据源读取价格数据，而无需通过 RPC 请求 |

`pricing` 是特别值得了解的一项：它在设计上就是跨应用的，数据库索引由守护进程分配而非由您手动填写，除此之外没有任何其他方式能让一个应用连接到另一个应用的 Redis。

Omnitron 会读取这些配置，置备缺失的基础设施，并在启动时将解析后的环境变量（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入应用。应用无需硬编码任何基础设施地址。

→ 完整参考：[基础设施](./infrastructure.md)。

### 生命周期钩子 {#lifecycle-hooks}

应用级和进程级的 `hooks` 具有相同的结构：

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

进程级钩子会覆盖应用级钩子。使用 `beforeStart` 进行模式健全性检查；使用 `prepare`（在单实例进程上配合 `activation: 'after-ready'`，替代 `afterStart`）将激活门控在已验证的工作进程与探针就绪状态之上（当任意进程声明了 `activation` 时，默认 `shutdown.timeout` 会变为 `15_000` ms / `PREPARED_SHUTDOWN_MS`）；使用 `afterStart` 进行缓存预热；使用 `onHealthCheck` 向健康探针公开自定义检查项。请返回带有可操作 `message` 值的命名 `checks`：诸如 `details` 之类的任意字段不属于进程健康契约的一部分。守护进程会同时为 CLI 和控制台保留检查名称和消息。参见[域就绪性](./diagnostics.md#domain-readiness)。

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

自定义路由与通过 Netron 暴露的服务并存于同一个 HTTP 传输通道上。

## 守护进程配置 — `IDaemonConfig`（非项目配置） {#daemon-config--idaemonconfig-not-project-config}

守护进程自身的配置——路径、端口、角色、集群、密钥、健康监控器——**不**在 `omnitron.config.ts` 中。默认值已内置（参见[守护进程 / 配置默认值](./daemon.md#daemon-configuration)）。受支持的实例策略请持久化在 `~/.omnitron/config.json`（或所选的 `OMNITRON_HOME`）中。CLI 标志和环境变量仅覆盖它们显式暴露的设置。这些均为启动时设置，而非实时热变更。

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
  cluster?:    { enabled, discovery?: 'postgres' | 'redis' | 'static', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled?, whitelist?: string[] }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

另外三项实例级设置存储在 `SavedDaemonConfig`（`~/.omnitron/config.json`）中，而非 `IDaemonConfig` 本身上：`webapp?: boolean`（是否自动启动控制台服务器）、`releaseStore?: ReleaseStoreConfig`（兼容 S3 的产物存储 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`），以及 `storageRoots?: StorageRootPolicy`（由 `omnitron storage roots` 保存的实例本地文件系统标识，最初可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 进行预置，绝不会合并到 RPC 可见的守护进程设置中，并且在虚拟模式下配置时还会在托管主节点上激活 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)）。

### 数据库备份策略 {#database-backup-policy}

将此字段合并到守护进程现有的 `config.json` 中，同时保留其他设置和私有文件权限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

该值为以毫秒为单位的正整数，最大不超过 `86400000`（24 小时）。省略时默认选择 30 分钟。同一时间预算涵盖每次本地或 Docker PostgreSQL 转储和恢复操作，包括流传输、压缩以及持久化文件发布。无效值会在备份 RPC 和调度任务可用之前拒绝启动。S3 对象传输和 Tor 归档不使用此设置。

通过计划内重启或经过评审的[后端替换](./backend-handoff.md)加载变更后的策略。使用 `omnitron backup schedules --json` 读取生效的 `databaseTimeoutMs` 及最近一次调度执行情况。超时截止时间包含写入不断增长的归档文件所耗费的时间。超时发生时，诊断信息会报告所处阶段以及已处理的归档字节数。对于 gzip 转储，该计数为压缩后的字节数。PostgreSQL 会单独报告未压缩的传输进度。调高预算前，请确认存储空间足以容纳整个归档文件。恢复操作超时前已执行的 SQL 可能会保留在数据库中。参见[备份与恢复](./cli.md#backups)。

#### 从定时转储中排除本地数据库 {#scheduled-database-exclusions}

0.4.13 源码在守护进程的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。将其设为精确的 `project/stack/database` 目标列表。命名为 `project/stack` 的条目会覆盖该主机上对应栈中的每一个 PostgreSQL 数据库。例如，开发者可以排除可重建的缓存和临时试验环境，同时让现有的每小时调度继续保护其他数据库。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略该列表或将其设为空列表时，将包含所有符合条件的数据库。守护进程会在启动时将该策略应用于定时的 `all`、`full` 以及单库执行批次。控制面、守护进程状态以及其他资源备份保持其正常范围。经过评审的重启或后端替换完成后，`omnitron backup schedules --json` 会显示已加载的排除项、它们覆盖的可达数据库，以及每个执行批次记录的排除情况。手动备份和恢复仍使用已记录的数据库来源信息。定时轮转会保留属于被排除数据库的归档文件；当旧归档文件所记录的来源可能匹配某个排除项时，也会予以保留。其他数据库则保持正常的轮转策略。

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
  workspace?: RuntimeStackScope | null; // { project: string; stack: string } | null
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

定义于 `src/config/types.ts` —— 确切的字段结构请参阅该文件（`AggregatedHealthDto.apps[name]` 还包含可选字段 `observedAt`）。CLI 和 Web 应用均通过强类型的 `DaemonClient` 直接使用这些结构。

## 校验 {#validation}

`defineSystem()` 会在模块加载时使用 `validateProcessTopology`（同样由 `@omnitron-dev/omnitron` 和 `@omnitron-dev/omnitron/config` 导出）进行同步校验：

| 检查项 | 抛出的错误 |
| --- | --- |
| `name` 缺失或非字符串 | `DefineSystemError` |
| `processes` 为空 | `DefineSystemError('At least one process must be defined')` |
| 非普通对象或不可枚举的进程描述符 | `DefineSystemError` (`validateProcessTopology`) |
| 进程缺少 `name` | `DefineSystemError('Every process must have a name')` |
| 进程缺少 `module` | `DefineSystemError('Process X must have a module path')` |
| 进程名称重复 | `DefineSystemError('Duplicate process name X')` |
| HTTP 端口不是 1–65535 的整数 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 端口不是 1–65535 的整数 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| 当 `instances > 1` 时使用了固定 HTTP/WS 端口，或存在重叠的绑定地址（`0.0.0.0`、`[::]`、规范化后的 IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 自动扩缩容边界无效（必须满足 `2 <= instances <= maxInstances`） | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` 与 `instances > 1` 同用、缺少 `hooks.prepare`，或与 `afterStart` 同时使用 | `DefineSystemError` (`validateProcessTopology`) |
| 在没有 HTTP/WS 端口的进程上配置了 `rateLimit`，或策略不可序列化 | `DefineSystemError` (`validateRateLimits`) |

无效配置会在执行 `import('bootstrap.js')` 时直接失败——守护进程会上报该错误，并将应用标记为 `errored`。

## 加载器行为 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 会**直接在 `cwd` 内**查找 `omnitron.config.ts`、`omnitron.config.js` 和 `omnitron.config.mjs`——不会向上遍历父级目录。运行 `omnitron up` 时，解析顺序如下：

1. 显式指定的 `--config <path>`。
2. 项目注册表中显式指定的 `--project <name>`。
3. 与 `cwd` 匹配的已注册项目（`omnitron.config.ts` 直接位于 `cwd` 中）。
4. 首个已注册项目，其次是 `loadEcosystemConfig(cwd)`。

保存在项目目录中 `omnitron.stacks.json` 里的用户自定义栈，会合并在 `omnitron.config.ts` 的声明之下（名称冲突时以 `config.stacks` 为准）。`@omnitron-dev/omnitron/config` 还导出了 `createOmnitronConfigSchema(z)`（用于校验 `config/default.json` 中 `omnitron` 配置块的 Zod 校验器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 以及 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 会自动标记为声明该应用的配置文件所在目录——因此应用条目中的相对路径会相对于项目根目录而非守护进程的工作目录进行解析。通常极少需要手动覆盖。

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

- **将密钥写入 `omnitron.config.ts`。** 该文件会提交到版本库中。请使用 `omnitron secret set`，并在应用内部通过 `process.env` 读取。
- **在同一个应用中混用 `bootstrap` 和 `script`。** 请二选一：新代码使用 `bootstrap`，仅在遗留传统应用中使用 `script`。
- **在多个栈之间硬编码端口号。** 请使用 `portOffsets`，以便开发环境与预发布环境能在同一台主机上共存。
- **设置 `instances > 1` 却未配置 `topology.expose`。** 若缺少 `expose`，进程池中的工作进程对同级进程而言是不可见的。请补充该配置或取消进程池。
- **到处使用 `critical: true`。** 这样一来，任何进程崩溃都会导致守护进程退出。请仅将 `critical` 保留给那些一旦缺失就会使整个部署失效的核心应用。
- **手动编辑 `config/default.json` 来添加基础设施**，而不是使用 `OmnitronAppConfig`。其配置模式经过严格校验——声明式配置才是正道。

## 交互式 SSH 策略 {#interactive-ssh-policy}

以编程方式构造或启动守护进程（`DaemonStartOptions`）时，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 和 `disconnectTimeoutMs`。这些选项不会从 `omnitron.config.ts` 读取。请参阅 [SSH 策略表与默认值](./terminal.md#session-lifetime-and-limits)。

## 文件工作区导出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用于按节点配置管理员的文件访问权限；它并非项目生态配置。省略该项时，将在守护进程的操作系统权限范围内暴露 `/` 文件系统。设置 `enabled: false` 或 `roots: []` 可禁用导出。显式指定 `roots` 数组则会用 `{ id, label, path, readOnly? }` 条目替换默认设置。请参阅[文件工作区](./files.md#configure-access-per-node)以了解配置示例与边界限制。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 这些配置所驱动的整体设计
- [守护进程](./daemon.md) — 守护进程自身的配置与生命周期
- [编排器](./orchestrator.md) — `defineSystem` 在启动时的实际形态
- [基础设施](./infrastructure.md) — 深入了解 `OmnitronAppConfig`
- [CLI](./cli.md) — 读取此配置的命令
