---
sidebar_position: 7
id: "zh/omnitron/configuration"
slug: "/zh/docs/omnitron/configuration"
title: "配置"
description: "omnitron.config.ts、defineEcosystem() 与 defineSystem() 的完整字段说明。"
locale: "zh"
canonicalId: "omnitron/configuration"
canonicalSha256: "1ccc3c62490236fa"
---

# 配置 {#configuration}

一个仓库对应一个[包含多个栈的项目](./projects.md)。使用根配置来定义共享应用；额外的配置可以提供命名栈，而无需创建额外项目。

Omnitron 由两个文件驱动：

| 文件 | 用途 | 导入 |
| ---- | ---- | ---- |
| `omnitron.config.ts`（仓库根目录） | **生态（Ecosystem）** — 定义存在哪些应用、栈与基础设施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（按应用配置） | **系统（System）** — 定义应用运行的进程 | `defineSystem({ ... })` |

生态配置以 `default` 导出数据对象或工厂函数；bootstrap 文件则导出其系统定义。生态加载器会按顺序检查所选项目目录中的 `omnitron.config.ts`、`.js` 和 `.mjs`。也可以通过 `loadEcosystemConfigFile` 显式指定文件。守护进程会在启动时读取每个应用的 bootstrap。

已对照 `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）核实。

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

当省略监控器（supervisor）、监控（monitoring）和日志（logging）配置节时，它们将使用各自的默认值。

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

`runtime` 是默认阶段。常规发布构建器会传入 `release`；它无需读取示例中的令牌。示例中所选的应用仍须声明 bootstrap、script 或精确的发布引用。构建输入和导入的注册信息都会参与[源准入](./releases.md)。

每次读取都会在一个全新的短生命周期进程中对实际文件及其完整的原生导入图进行求值。更改传递导入项会在下次重载时生效；不会保留先前选择遗留的 ESM 或 CommonJS 缓存。TypeScript、`import.meta.url`、`createRequire`、调用工作目录以及当前环境变量均保持其常规语义。相对应用路径随后会锚定到配置所在目录；显式指定的绝对路径 `cwd` 则会原样保留。

工厂函数返回纯声明式对象、数组和有限的原始值。可选的 `undefined` 值会被保留。结果中的函数、访问器、类实例、循环引用、symbol 和 bigint 值将被拒绝，而不会被静默移除或强制转换。请将可执行的生命周期钩子放在 `defineSystem` 中，而不要放在生态配置返回值中。工厂函数不得启动服务或依赖修改控制器的 `process.env`：其进程在读取完成后即会退出。配置仍然是具备文件系统和网络访问权限的受信任可执行代码；这种隔离机制控制的是新鲜度和生命周期，而非权限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 默认为 60 秒，接受不超过 10 分钟的正数。系统定义与生态配置读取采用相同的子进程生命周期：调用方等待结果和进程退出，超时则会终止读取进程，父进程断开连接会结束挂起的异步读取。输出为私有且上限为 1 MiB；返回数据的上限为 16 MiB。失败信息会保留有界且已脱敏凭据的原因和根因。导入过程中的输出不会污染 CLI 的 JSON 输出。

### 顶层字段 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 字段          | 类型                                                       | 必填 | 默认值                              |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | 端口 `8080`，镜像 `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |          | one_for_one / 5 / 60 000 ms / expo（在 `defineEcosystem` 中可选，在解析后的 `IEcosystemConfig` 中填充） |
| `monitoring`   | `{ healthCheck, metrics }`                                 |          | 15 s / 5 s（在 `defineEcosystem` 中可选，在解析后的 `IEcosystemConfig` 中填充） |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |          | info / 50 MB / 10 / true / 14 天（在 `defineEcosystem` 中可选，在解析后的 `IEcosystemConfig` 中填充） |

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
  internalServices?: InternalServicePlan; // owner-generated internal-group launch pins; forbidden in project input
}
```

| 字段           | 用途                                                                   |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | 唯一应用 ID — 所有 CLI 命令均使用此标识                                 |
| `bootstrap`     | 源码或编译后的 bootstrap 路径，相对于 `cwd` 或绝对路径                |
| `script`        | 传统 `main.ts` 的路径（旧版单进程应用）                 |
| `enabled`       | 为 `false` 时在 `startAll` 期间跳过                                          |
| `critical`      | 崩溃次数超过 `maxRestarts` 时会导致**守护进程**终止                   |
| `dependsOn`     | 在启动当前应用前等待这些应用报告健康状态            |
| `env`           | 应用级环境变量，合并并覆盖进程环境变量                                    |
| `cwd`           | 相对路径的基准目录；会自动标记为配置文件所在目录          |
| `restartPolicy` | 覆盖生态级 `supervision` 的单应用策略（包括 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom`   | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用于导入经过验证的生产方发布产物 |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 由发布产物支持的应用的编译入口点、仅请求验证入口以及已安装边界根目录 |
| `startupTimeout`| 判定为失败前的就绪握手最大毫秒数（默认：bootstrap 子进程为 `60_000` ms，传统 `script` 应用为 `30_000` ms） |
| `watch`         | 开发模式文件监听：字符串表示目录；完整配置对象；或 `false`        |
| `staticCheckoutFiles` | 传统 `watch: false` 应用上相对于 `cwd` 的精确受追踪静态浏览器资源（`.css`、`.png`、`.jpg`/`.jpeg`、`.webp`、`.gif`、`.ico`、`.woff`、`.woff2`），可用于仅检出模式下的 `omnitron sdk reattest` |
| `internalServices` | 由拥有者生成的 `InternalServicePlan`，为已安装的 worker 携带固定的隔离网络容器和端点元数据；若在项目配置中提供则会被拒绝 |

每个生态条目描述一个应用。请在各个 `defineSystem` 进程条目上通过 `processes[].instances` 声明副本数量；传统的 `script` 条目只启动一个进程。不存在应用级别的 `instances` 覆盖项。现有配置中非 1 的倍数会在生命周期变更前被拒绝，而不会静默启动少于请求数量的进程。运行时进程池扩缩容使用 `omnitron scale <app> <count> --process <pool>`，且不会重写已声明的拓扑结构。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 个唯一命名的检查项。`intervalMs`（1–300 秒，默认 5 秒）限制结果复用时间；`timeoutMs`（100 毫秒–10 秒，默认 3 秒）限制每次 HTTP 检查的超时时间。HTTP 探针声明 `url`、可选的成功状态码 `expectedStatus`，以及可选的包含 1–16 个精确 JSON 标量字段的 `expect`。每个经典应用可声明一个心跳探针，包含相对于 `cwd` 的 `file` 以及 `maxAgeMs`（1 秒–24 小时）。请在该报告中合并多个业务域检查。引导式（Bootstrap）应用通过 `hooks.onHealthCheck` 上报已完成的工作。参见[就绪度与心跳示例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

文件系统监听器会比较完整的路径段：`['test']` 会排除测试目录；`['test/**']` 不是 glob 模式，不会匹配任何路径段。默认排除项包括 `node_modules`、`dist`、`.git` 和测试目录。引导式应用的源码变更检测使用编译器的导入图，包括工作区库。关于这两种监听模式，请参见[开发指南](./recipes.md)。

监听是共享归属者（owner）内部的应用级策略。已安装版本（installed release）会被排除在监听器和源码编译之外，即使其他应用正在使用开发模式也是如此。其 `releaseRoot` 标记了已安装版本的执行边界；启动回执和完整性校验仍会验证其文件。请勿为了绕过版本准入而向源码条目添加 `releaseRoot`。

`watch: false` 会抑制源码条目的自动重新构建和重启；显式重启仍会编译其当前的 TypeScript 源码。禁用监听会等待监听器销毁并取消排队中的自动重启。重新启用监听会协调在禁用期间发生的变更，无需再次编辑文件。

如果在重启过程正在停止某应用时显式重定义了该应用（包括完全相同的重定义），先前的重启请求将被取消。该应用会保持停止状态并保留当前定义；请检查后显式启动它。当应用定义未变更时，仅禁用全局监听仍允许已准入的重启完成。

停止并恢复已安装的栈会独立于此监听策略保留其已验证版本。这些保证需要更新执行归属者（execution owner）；仅更新控制器无法改变已在旧版归属者中加载的监听器。

### `IStackConfig` {#istackconfig}

栈（stack）用于限定项目内的一个环境范围。引导启动和自动恢复会独立准入已启用的栈：本地 Docker 是否可用不会阻塞远程接入或使用外部基础设施的栈。编排（provisioning）失败仅会附着在受影响的栈上，该栈会使用其自身的指数退避策略（1 到 15 分钟）进行重试。运行中和降级状态的栈仍处于应用监督之下；恢复流程不会将它们整体重启。

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  managedServiceGroups?: ReadonlyArray<{ app: string; service: string; group: string }>; // controller-generated allocation metadata for isolated internal groups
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
| `infrastructureOwnership` | `stack`（默认）负责编排与迁移；`controller` 是生成的非自有节点分配；`external` 使用显式配置的现有服务 |
| `managedOrigin` | `controller` 分配所需的源项目/栈绑定；绝不会从项目基名推断 |
| `managedServiceGroups` | 控制器生成的 `{ app, service, group }` 绑定，传播到节点分配以用于[隔离的内部服务组](./infrastructure.md#isolated-internal-service-groups) |
| `watch` | 托管源码应用默认为 `true`；需要时可显式禁用 |
| `nodes` | 用于 `remote`/`cluster`：`IStackNode` 参与者列表 |
| `infrastructure` | 按栈覆盖生态系统的 `infrastructure` |
| `settings` | 容器前缀、端口偏移、环境变量、日志级别 |
| `apps` | `'all'` 或显式列表 — 在此栈中运行哪些生态系统应用 |
| `portRange` | 在此窗口内为栈服务自动分配端口 |
| `serviceOverrides` | 按服务覆盖已声明的基础设施（`external`、`docker`、`bareMetal`、`startupTimeout`、`critical: true`、`internalProbeAuth: 'basic' \| 'digest'`、`disabled`） |
| `capacity` | 可选启用的 `StackCapacity`（`apps`、`peakConnections`、`peakRequestsPerSecond`、`connectionsPerNode`、`requestsPerSecondPerNode`、`headroomPercent`、`reserveNodes`，以及可选的 `monthlyCostPerHost`），供 `omnitron topology capacity` 和滚动部署暂停准入使用 |
| `release` | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 接收方本地的已验证版本安装指针（绝不通过交接 RPC 传递） |

非自有模式仅适用于本地应用分配。它们会保留显式的应用连接设置，拒绝栈级基础设施声明和 `serviceOverrides`，并忽略可能属于其他栈的生态系统基础设施默认值。需求发现不会授权节点创建替代服务或运行其迁移。参见[基础设施归属权](./infrastructure.md#infrastructure-ownership)。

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

每个远程节点运行各自的 omnitron 守护进程（通常作为 **slave**）。主（master）守护进程通过 `OmnitronSync` 服务协调状态复制。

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

端口偏移量允许你在同一台主机上并排运行 `dev` 和 `staging` 栈：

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
| `one_for_all` | 当一个应用崩溃时重启所有应用（原子级栈重启） |
| `rest_for_one` | 重启崩溃的应用以及在其之后启动的每一个应用（级联修复） |

默认值：`one_for_one` / `5` 次重启 / `60 000` ms 时间窗口 / 指数退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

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
| `healthCheck.interval` | 探针运行频率（默认 15 s） |
| `healthCheck.timeout` | 单次探针超时期限（默认 5 s） |
| `metrics.interval` | 采样频率（默认 5 s） |
| `metrics.historyMaxAge` | 持久化历史保留时长（默认为 `7d`）；Titan 会校验该时长。在具有虚拟 `storageRoots` 的托管主节点上，`ControllerMetricsStorage` 会保护主机预留空间并自适应调整归档频率（[可观测性](./observability.md#virtual-host-reserve-protection)） |
| `metrics.retention` | 遗留的数值设置；不控制持久化存储 |
| `alertSink` | 可选的 Netron 投递目标 `{ app, service, method, host? }`，用于守护进程告警 |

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

`maxSize` 和 `maxFiles` 限制磁盘上轮转**文件**的大小与数量。`databaseRetentionDays` 则限制数据库**表**——这是一个具有不同故障模式的不同存储，在它出现之前该表没有任何限制：开发主机上的 `logs` 曾膨胀到 13 GB。两周的时间足够调查周末发生的故障，也足够短以使该表不再成为磁盘上占用空间最大的对象。

保留策略会删除行，但不会缩减文件体积。Postgres 会将释放的页面保留在表内并加以复用，因此曾经很大的表在磁盘上依然很大——`doctor` 会将其单独报告为 `db.bloated`，并提示你使用 `VACUUM FULL` 或 `pg_repack` 回收空间。`logs` 表的磁盘占用远大于其存活行数，说明保留策略正在生效，只是空间尚未归还给操作系统。

当守护进程接收到的配置中缺少该键时，它会**关闭**保留策略——收集器内部若采用错误的默认值，可能会删除无人要求删除的历史记录。按正常方式加载的配置会携带上述默认值；手动组装的配置则不会。

按应用的覆盖配置位于 `IAppDefinition.observability.logging`（参见下文 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

配置后，Omnitron 会为每个栈编排一个 OpenResty/Lua 网关容器——提供反向代理、维护模式（由 Redis 驱动）、限流以及未来的 PoW 验证码功能。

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
| `processes`      | `IProcessEntry[]` — 必须包含 ≥ 1 个                                                                                                 |  ✓   |
| `requires`       | `IAppRequirements` *（已弃用；请改用 `config/default.json` 中的 `omnitronConfig.infrastructure`）*                                  |      |
| `auth`           | 应用级鉴权管理器 / JWT 配置                                                                                                         |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |      |
| `hooks`          | `beforeCreate`、`afterCreate`、`beforeStart`、`afterStart`、`beforeStop`、`afterStop`、`onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 声明式基础设施（database、redis、s3、自定义服务）                                                             |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每个条目都会对应一个独立的派生进程（或在 `instances > 1` 时对应由 N 个派生进程组成的进程池）。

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

- `expose: true` — Omnitron 会自动从该进程发现 `@Service` 元数据，并在应用的私有 Netron 上下文中注册代理。进程池采用负载均衡分发；单例进程则跟踪其当前的子进程。
- `access: [...]` — 该进程所需的 Netron 服务名称列表。引导程序会通过 `createToken('topology:{ServiceName}')` 将代理注入到 DI 容器中。

服务名称在单次应用启动内解析。其他项目或栈中的同名服务彼此独立；同一个应用内若存在重复的服务提供者，则会导致启动失败。参见[应用服务隔离](./topology.md#application-service-isolation)。

`access` 声明的是所注入的同级进程代理。同一应用中的各个进程共享其私有服务命名空间。它不会在这些同级进程之间创建操作系统级隔离或逐方法的授权控制。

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

#### 扩缩容（池模式，`instances > 1`） {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,         // default: instances * 4
  targetCPU:       70,         // default: 70 (% per instance)
  targetMemory:    80,         // default: 80 (% heap)
  queueThreshold:  100,        // default: 10 pending RPC calls before scale-up
  cooldownPeriod:  60_000,     // default: 30_000 ms
}
```

`auto` 策略使用 `titan-pm` 自动扩缩容组件——编排器会根据目标指标增减工作进程（省略时默认值为 `maxInstances: instances * 4`、`targetCPU: 70`、`targetMemory: 80`、`queueThreshold: 10` 以及 `cooldownPeriod: 30_000`）。`fixed` 则无论负载如何，始终保持所声明的 `instances` 数量。

#### 单进程鉴权 {#per-process-auth}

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

`auth: false` 显式禁用鉴权；省略时则继承应用级鉴权配置。

### `OmnitronAppConfig` — 声明式基础设施（每个应用的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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

| 字段             | 类型                                                          |
| ---------------- | ------------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不会读取 `dedicated`；每个应用都会在栈的共享 PostgreSQL 容器中获得自己的数据库） |
| `redis`          | `boolean \| { prefix?, dedicated? }`（不会读取 `dedicated`；每个应用都会共享栈的 Redis 容器，并获分配一个独立的 DB 索引） |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — 自定义容器            |

`services` 用于开启由守护进程为你自动装配的共享能力，而非由守护进程新置备的基础设施：

| 标志 | 装配内容 |
| ---- | -------- |
| `discovery` | 将应用注册到服务发现 |
| `notifications` | 将应用连接到通知 Redis 数据库 |
| `pricing` | 注入 `pricingRedis` — 主机、端口、密码以及 **pricing 应用自身的 Redis 数据库索引** — 以便当前应用可直接从源头读取价格数据，而无需通过 RPC 请求 |

其中值得重点了解的是 `pricing`：它在设计上即面向跨应用使用，其数据库索引由守护进程分配而非由你手动编写，并且除此之外没有其他方式能让应用连接到另一个应用的 Redis。

Omnitron 会读取这些配置，置备缺失的基础设施，并在启动时将解析后的环境变量（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入应用。应用无需硬编码基础设施地址。

→ 完整参考：[基础设施](./infrastructure.md)。

### 生命周期钩子 {#lifecycle-hooks}

应用级与进程级 `hooks` 具有相同的结构：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any, RootModule?: ModuleConstructor) => Promise<void>;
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

进程级钩子会覆盖应用级钩子。对于类模块入口（包括具名导出），`afterCreate(app, RootModule)` 会接收到传递给 `Application.create` 的同一个已加载 `ModuleConstructor`，从而确保工作进程本地绑定与 [`@omnitron-dev/omnitron/storage-bootstrap`](./infrastructure.md#storage-roots-and-batch-reservations) 共享类标识，不会因双份打包而产生不匹配（对于工厂函数或命名空间回退模式则不传该参数；现有的单参数 `afterCreate(app)` 钩子仍然兼容）。使用 `beforeStart` 执行模式健全性检查；在单实例进程上可使用 `prepare`（配合 `activation: 'after-ready'`，替代 `afterStart`），以在确认工作进程和探针就绪后再放行激活（当任意进程声明了 `activation` 时，默认的 `shutdown.timeout` 会变为 `15_000` ms / `PREPARED_SHUTDOWN_MS`）；使用 `afterStart` 进行缓存预热；使用 `onHealthCheck` 向健康探针暴露自定义检查项。分配到隔离服务组的已安装引导工作进程还会在经过验证的 `InstalledRuntimeContext`（来自 `@omnitron-dev/omnitron/runtime` 的 `RUNTIME_CONTEXT`）上收到 `observeInternalGroup?: (group: string) => Promise<RuntimeInternalGroupObservation>`，用于返回已固定的服务状态和 `workersReady: boolean`，从而让后台任务能够等待同级工作进程确认就绪后再执行。请返回具名的 `checks` 及可操作的 `message` 值：诸如 `details` 之类的任意字段并不属于进程健康检查契约。守护进程会为 CLI 和 Console 保留检查项名称与消息。参见[域就绪状态](./diagnostics.md#domain-readiness)。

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

自定义路由会与 Netron 暴露的服务一同挂载在同一个 HTTP 传输层上。

## 守护进程配置 — `IDaemonConfig`（非项目配置） {#daemon-config--idaemonconfig-not-project-config}

守护进程自身的配置——路径、端口、角色、集群、密钥、健康监控器——**不在** `omnitron.config.ts` 中。其默认值已内置于代码中（参见[守护进程 / 配置默认值](./daemon.md#daemon-configuration)）。请将受支持的实例策略持久化保存在 `~/.omnitron/config.json`（或选定的 `OMNITRON_HOME`）中。CLI 标志与环境变量仅覆盖它们显式暴露的设置。这些均为启动时配置，而非运行时动态变更。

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
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean; protectedPaths?: string[] }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? }; // intervalMs defaults to 60 000 ms in DEFAULT_DAEMON_CONFIG
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

另外还有三项实例级设置保存在 `SavedDaemonConfig`（`~/.omnitron/config.json`）中，而非 `IDaemonConfig` 本身：`webapp?: boolean`（是否自动启动 Console 服务器）、`releaseStore?: ReleaseStoreConfig`（兼容 S3 的制品存储 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`），以及 `storageRoots?: StorageRootPolicy`（由 `omnitron storage roots` 保存的实例本地文件系统标识；初始可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预置；绝不会合并到 RPC 可见的守护进程设置中；在以虚拟模式配置时，还会在受管主节点上启用 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)）。

### 数据库备份策略 {#database-backup-policy}

将该字段合并到守护进程现有的 `config.json` 中，同时保留其他配置与私密文件权限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

该值为以毫秒为单位的正整数，最大为 `86400000`（24 小时）。若省略，则默认选择 30 分钟。同一时间预算适用于每次本地或 Docker PostgreSQL 转储与恢复，包括流传输、压缩以及持久化文件落盘。无效值会在备份 RPC 和定时任务可用之前直接拒绝启动。S3 对象传输与 Tor 归档不使用此设置。

请通过有计划的重启或经过评审的[后端替换](./backend-handoff.md)来加载变更后的策略。使用 `omnitron backup schedules --json` 可读取生效的 `databaseTimeoutMs` 与最近一次定时执行记录。该截止时间包含写入持续增长的归档文件所耗费的时间。超时发生时，诊断信息会报告所处阶段以及已处理的归档字节数。对于 gzip 转储，该计数为压缩后的字节数；PostgreSQL 则单独报告未压缩的传输进度。调高预算时，请确认存储空间足以容纳整个归档。在恢复超时前已执行的 SQL 可能会保留在数据库中。参见[备份与恢复](./cli.md#backups)。

#### 从定时转储中排除本地数据库 {#scheduled-database-exclusions}

0.4.13 源码在守护进程的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。将其设为精确的 `project/stack/database` 目标列表。名称为 `project/stack` 的条目会覆盖该宿主机上该栈内的所有 PostgreSQL 数据库。例如，开发者可以排除可重建的缓存数据库以及临时测试环境，同时让现有的每小时定时任务继续保护其余数据库。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

若省略或为空列表，则会包含所有符合条件的数据库。守护进程会在启动时将该策略应用于定时的 `all`、`full` 以及单数据库任务。控制面、守护进程状态及其他资源备份保持其原有范围。经过一次评审重启或后端替换后，`omnitron backup schedules --json` 会显示已加载的排除项、它们覆盖的可达数据库，以及每次定时执行所记录的排除情况。手动备份与恢复仍会使用所记录的数据库来源。定时轮转会保留属于已排除数据库的归档；当旧归档所记录的来源可能匹配某项排除规则时，也会将其保留。其他数据库则维持正常的轮转策略。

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

这些类型定义在 `src/config/types.ts` 中——具体字段结构请参见该文件（`AggregatedHealthDto.apps[name]` 还包含可选字段 `observedAt`）。CLI 和 Web 应用会通过强类型的 `DaemonClient` 直接消费它们。

## 校验 {#validation}

`defineSystem()` 会在模块加载时使用 `validateProcessTopology`（同样由 `@omnitron-dev/omnitron` 和 `@omnitron-dev/omnitron/config` 导出）进行同步校验：

| 检查项 | 抛出异常 |
| --------------------------------------------- | ----------------------------------------------- |
| 缺少 `name` 或非字符串 | `DefineSystemError` |
| `processes` 为空 | `DefineSystemError('At least one process must be defined')` |
| 非普通对象或不可枚举的进程描述符 | `DefineSystemError` (`validateProcessTopology`) |
| 进程缺少 `name` | `DefineSystemError('Every process must have a name')` |
| 进程缺少 `module` | `DefineSystemError('Process X must have a module path')` |
| 进程名称重复 | `DefineSystemError('Duplicate process name X')` |
| HTTP 端口不是 1–65535 范围内的整数 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 端口不是 1–65535 范围内的整数 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| 在 `instances > 1` 时使用固定 HTTP/WS 端口，或绑定地址存在重叠（`0.0.0.0`、`[::]`、规范化 IPv6） | `DefineSystemError` (`validateProcessTopology`) |
| 自动扩缩边界无效（必须满足 `2 <= instances <= maxInstances`） | `DefineSystemError` (`validateProcessTopology`) |
| `activation: 'after-ready'` 与 `instances > 1` 同用、缺少 `hooks.prepare` 或与 `afterStart` 组合使用 | `DefineSystemError` (`validateProcessTopology`) |
| 在没有 HTTP/WS 端口的进程上配置 `rateLimit`，或策略不可序列化 | `DefineSystemError` (`validateRateLimits`) |

无效配置会在执行 `import('bootstrap.js')` 时失败——守护进程会上报该错误，并将应用标记为 `errored`。

## 加载器行为 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 会**直接在 `cwd` 目录内**检查 `omnitron.config.ts`、`omnitron.config.js` 和 `omnitron.config.mjs`——它不会向上遍历父目录。运行 `omnitron up` 时，解析顺序如下：

1. 显式指定的 `--config <path>`。
2. 项目注册表中显式指定的 `--project <name>`。
3. 与 `cwd` 匹配的已注册项目（`omnitron.config.ts` 直接位于 `cwd` 中）。
4. 第一个已注册项目，然后回退到 `loadEcosystemConfig(cwd)`。

保存在项目目录 `omnitron.stacks.json` 中的用户自定义栈会合并到 `omnitron.config.ts` 的声明之下（名称冲突时以 `config.stacks` 优先）。`@omnitron-dev/omnitron/config` 还导出了 `createOmnitronConfigSchema(z)`（用于校验 `config/default.json` 中 `omnitron` 配置块的 Zod 校验器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 和 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 会自动标记为声明该应用的配置文件所在目录——应用条目内的相对路径会相对于项目根目录解析，而非守护进程的工作目录。通常很少需要手动覆盖。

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

- **将密钥写入 `omnitron.config.ts`。** 该文件会提交到版本库。请改用 `omnitron secret set`，并在应用内部通过 `process.env` 读取。
- **在同一个应用中混用 `bootstrap` 和 `script`。** 请二选一：新代码使用 `bootstrap`，仅传统经典应用使用 `script`。
- **在多个栈中硬编码端口号。** 请使用 `portOffsets`，以便开发环境与预发布环境能在同一主机上共存。
- **配置了 `instances > 1` 却未配置 `topology.expose`。** 若不配置 `expose`，池中的工作进程对同级进程不可见。请添加该配置，或取消进程池配置。
- **到处设置 `critical: true`。** 这会导致任何重启次数耗尽的循环都会将应用标记为 `crashed` 并上报给其监督器（在 `one_for_all` / `rest_for_one` 策略下终止同级子进程，而不会终止守护进程或无关应用）。请仅对缺失后确实会导致整个栈失效的进程或应用保留 `critical`。
- **手动编辑 `config/default.json` 来添加基础设施配置**，而不是使用 `OmnitronAppConfig`。该结构具有校验机制——声明式配置才是正途。

## 交互式 SSH 策略 {#interactive-ssh-policy}

在以编程方式构造或启动守护进程（`DaemonStartOptions`）时，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 和 `disconnectTimeoutMs`。该配置不会从 `omnitron.config.ts` 中读取。参见 [SSH 策略表与默认值](./terminal.md#session-lifetime-and-limits)。

## 文件工作区导出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用于按节点配置管理员文件访问权限；它不是项目生态配置项。若省略该配置，将在守护进程操作系统权限范围内暴露 `/` 文件系统。设置 `enabled: false` 或 `roots: []` 可禁用导出。显式指定 `roots` 数组会以 `{ id, label, path, readOnly?, protectedPaths? }` 条目替换默认行为（每个根目录最多支持 128 条相对于根目录的受保护路径）。有关配置示例与边界说明，参见[文件工作区](./files.md#configure-access-per-node)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 这些配置驱动的机制
- [守护进程](./daemon.md) — 自身配置与生命周期
- [编排器](./orchestrator.md) — `defineSystem` 在启动时的运行形态
- [基础设施](./infrastructure.md) — 深入了解 `OmnitronAppConfig`
- [CLI](./cli.md) — 读取此配置的命令
