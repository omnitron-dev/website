---
sidebar_position: 7
id: "zh/omnitron/configuration"
slug: "/zh/docs/omnitron/configuration"
title: "配置"
description: "omnitron.config.ts、defineEcosystem() 与 defineSystem() 的全部字段说明。"
locale: "zh"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# 配置 {#configuration}

一个仓库对应一个[包含多个栈的项目](./projects.md)。使用根配置定义共享的应用；其他配置可以贡献命名栈，而无需创建额外项目。

Omnitron 由两个文件驱动：

| 文件 | 用途 | 导入 |
| ---- | ---- | ---- |
| `omnitron.config.ts`（仓库根目录） | **Ecosystem（生态）** — 包含哪些应用、栈与基础设施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（按应用划分） | **System（系统）** — 应用运行哪些进程 | `defineSystem({ ... })` |

生态配置通过 `default` 导出数据或工厂函数；引导文件则导出其系统定义。生态配置加载器会在所选项目目录中依次查找 `omnitron.config.ts`、`.js` 和 `.mjs`。也可以通过 `loadEcosystemConfigFile` 显式指定文件。守护进程会在启动时读取每个应用的引导文件。

内容已对照 `apps/omnitron/src/config/`（`types.ts`、`define-ecosystem.ts`、`define-system.ts`、`defaults.ts`）校验。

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

当省略监督、监控或日志配置段时，将使用各自的默认值。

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

`runtime` 为默认阶段。常规发布构建器会传入 `release`；在此阶段中无需读取示例中的令牌。所选示例应用仍须声明引导文件、脚本或精确的发布版本引用。构建输入以及导入的注册信息都会参与[源码准入](./releases.md)。

每次读取都会在一个全新的短生命周期进程中求值实际文件及其完整的原生导入图。修改传递导入（transitive import）会在下一次重载时生效；不会保留先前选择留下的 ESM 或 CommonJS 缓存。TypeScript、`import.meta.url`、`createRequire`、调用时的工作目录以及当前环境变量均保持其正常语义。相对应用路径随后会锚定到配置所在目录；显式指定的绝对路径 `cwd` 则会保留。

工厂函数返回纯声明式对象、数组以及有限原始值。可选的 `undefined` 值会被保留。结果中的函数、访问器、类实例、循环引用、symbol 和 bigint 值会被直接拒绝，而不会静默移除或强制转换。可执行生命周期钩子应放在 `defineSystem` 中，而不是放在生态配置结果里。工厂函数不得启动服务，也不得依赖修改控制器的 `process.env`：其进程在读取完成后即退出。配置依然属于拥有文件系统和网络访问权限的可信可执行代码；这种隔离控制的是新鲜度与生命周期，而非权限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 默认为 60 秒，可接受最多 10 分钟的正值。系统定义与生态配置读取使用相同的子进程生命周期：调用方等待结果返回和进程退出，超时会终止读取进程，父进程断开连接也会中止挂起的异步读取。输出为私有的且限制为 1 MiB；返回的数据限制为 16 MiB。失败时会保留经过长度限制且已对凭据脱敏的原因（reason）与根因（cause）。导入过程中的输出不会污染 CLI JSON。

### 顶层字段 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 字段 | 类型 | 必填 | 默认值 |
| ---- | ---- | :--: | ------ |
| `project` | `string` | | — |
| `apps` | `IEcosystemAppEntry[]` | ✓ | — |
| `stacks` | `Record<StackName, IStackConfig>` | | — |
| `infrastructure` | `InfrastructureConfig` | | — |
| `gateway` | `{ port?, configDir?, image? }` | | 端口 `8080`，镜像 `openresty/openresty:alpine` |
| `supervision` | `{ strategy, maxRestarts, window, backoff }` | ✓ | `one_for_one` / `5` / `60 000 ms` / `expo` |
| `monitoring` | `{ healthCheck, metrics }` | ✓ | `15 s` / `5 s` |
| `logging` | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` | ✓ | `info` / `50 MB` / `10` / `true` / `14 days` |

`StackName` 的类型为 `'dev' | 'test' | 'staging' | 'prod' | string`。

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
  readiness?:     AppReadinessConfig;
}
```

| 字段 | 用途 |
| ---- | ---- |
| `name` | 唯一的应用标识 — 所有 CLI 命令均使用该名称 |
| `bootstrap` | 源码或编译后的引导文件路径，相对于 `cwd` 或为绝对路径 |
| `script` | 传统 `main.ts` 的路径（旧版单进程应用） |
| `enabled` | 为 `false` 时在 `startAll` 期间跳过 |
| `critical` | 崩溃次数超过 `maxRestarts` 时会连带关闭**守护进程** |
| `dependsOn` | 等待这些应用报告健康后再启动当前应用 |
| `env` | 应用级环境变量，会覆盖合并到进程环境变量之上 |
| `cwd` | 相对路径的基准目录；会自动标记为配置文件所在目录 |
| `restartPolicy` | 按应用覆盖生态级的 `supervision`（包括 `afterExhaustion: 'manual' \| 'retry'`） |
| `releaseFrom` | `ReleaseArtifactReference`（`{ release, manifestSha256, app }`），用于导入已验证的生产者发布构件 |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | 基于发布版本的应用所使用的编译后入口点、仅请求校验入口以及已安装边界根目录 |
| `startupTimeout` | 就绪握手的最长毫秒数，超时则判定为失败（默认值：bootstrap 子进程为 `60_000` ms，传统 `script` 应用为 `30_000` ms） |
| `watch` | 开发模式文件监听：字符串表示目录；完整配置对象；或 `false` |

生态条目描述单个应用。请在各个 `defineSystem` 进程条目上通过 `processes[].instances` 声明副本数；传统 `script` 条目仅启动一个进程。不存在应用级别的全局 `instances` 覆盖项。对于现有配置中非 1 的乘数，会在发生生命周期变更前被拒绝，而不是静默启动少于预期的进程。运行时的进程池扩缩容请使用 `omnitron scale <app> <count> --process <pool>`，该命令不会重写所声明的拓扑结构。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 个名称唯一的检查项。`intervalMs`（1–300 秒，默认 5 秒）限定结果的复用周期；`timeoutMs`（100 毫秒–10 秒，默认 3 秒）限定每次 HTTP 检查的超时时间。HTTP 探针需声明 `url`、可选的成功状态码 `expectedStatus`，以及可选的 `expect`（包含 1–16 个精确匹配的 JSON 标量字段）。每个传统应用可声明一个心跳探针，包含相对于 `cwd` 的 `file` 和 `maxAgeMs`（1 秒–24 小时）。可以将多项业务域检查汇总到该报告文件中。Bootstrap 应用则通过 `hooks.onHealthCheck` 报告已完成的工作状态。参见[就绪与心跳示例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

文件系统监听器按完整路径段进行匹配：`['test']` 会排除测试目录；`['test/**']` 并非 glob 模式，不会匹配任何路径段。默认排除目录包括 `node_modules`、`dist`、`.git` 以及测试目录。Bootstrap 源码变更会使用编译器的导入图，包括工作区中的库。关于两种监听模式，请参阅[开发实践指南](./recipes.md)。

监听是共享执行所有者（owner）内部的应用级策略。即使其他应用处于开发模式，已安装的发布版本也会同时被排除在文件监听器和源码编译之外。其 `releaseRoot` 标定了已安装的执行边界；启动回执与完整性校验仍会验证其文件。切勿向源码条目添加 `releaseRoot` 以绕过发布准入。

`watch: false` 会禁止对源码条目执行自动重新构建与重启；但显式触发重启仍会编译其当前 TypeScript 源码。禁用监听会等待监听器销毁并取消已排队的自动重启。重新启用则会调和在禁用期间发生的变更，无需再次编辑文件。

如果在重启操作已经正在停止某个应用时，该应用被显式重新定义，则先前的重启请求会被取消（包括使用相同定义进行的重新定义）。该应用将保持停止状态并采用当前定义；请检查后显式启动它。当应用定义未发生变化时，仅禁用全局监听仍允许已准入的重启继续完成。

停止并恢复一个已安装的栈会保留其已验证的发布版本，这独立于上述监听策略。这些保证需要配合已更新的执行所有者；仅更新控制器无法改变旧版本执行所有者中已加载的监听器。

### `IStackConfig` {#istackconfig}

栈用于在项目内划分环境作用域。启动与自动恢复会独立准入已启用的栈：本地 Docker 是否可用不会阻塞远程附着（remote attachment）或使用外部基础设施的栈。编排制备失败仅归属于受影响的栈，该栈会按照自身从 1 分钟到 15 分钟的指数退避策略重试。运行中及降级状态的栈仍处于应用监督之下；恢复流程不会将其整体重启。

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
  release?:           StackReleaseRequirements;
}
```

| 字段 | 作用 |
| ---- | ---- |
| `type` | `local` — 单机；`remote` — 单个远程主机；`cluster` — 多节点 |
| `infrastructureOwnership` | `stack`（默认）拥有制备/迁移权；`controller` 为生成的非所有权节点分配；`external` 使用显式配置的现有服务 |
| `managedOrigin` | `controller` 分配所需的源项目/栈绑定；绝不会从项目基名推断 |
| `watch` | 对受管源码应用默认为 `true`；需要时可显式禁用 |
| `nodes` | 针对 `remote`/`cluster`：`IStackNode` 参与者列表 |
| `infrastructure` | 按栈覆盖生态级的 `infrastructure` |
| `settings` | 容器前缀、端口偏移量、环境变量、日志级别 |
| `apps` | `'all'` 或显式列表 — 指定该栈中运行哪些生态应用 |
| `portRange` | 在此端口窗口内为栈服务自动分配端口 |
| `serviceOverrides` | 按服务覆盖已声明的基础设施（如指向外部主机等） |
| `release` | `StackReleaseRequirements`：`mode`、`requiredGates`、`requiredProducerGates`、`requireOnRemote`、`verifiedOn`、`attest?: { provision?: boolean }` |
| `installedHandoff` | 接收端本地的已验证发布版安装指针（绝不通过交接 RPC 传递） |

非所有权模式仅适用于本地应用分配。它们会保留显式的应用连接设置，拒绝栈级基础设施声明与 `serviceOverrides`，并忽略可能属于其他栈的生态级基础设施默认配置。需求发现并不会授权节点去创建替代服务或运行其迁移。参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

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

每个远程节点都会运行各自的 omnitron 守护进程（通常作为**从节点（slave）**）。主节点（master）守护进程通过 `OmnitronSync` 服务协调状态复制。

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

端口偏移量使您可以在同一台主机上并行运行 `dev` 和 `staging` 技术栈：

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

| 策略            | 行为                                                   |
| --------------- | ------------------------------------------------------ |
| `one_for_one`   | 仅重启崩溃的应用；其他应用继续运行                     |
| `one_for_all`   | 当任一应用崩溃时重启所有应用（原子级技术栈重启）       |
| `rest_for_one`  | 重启崩溃的应用以及在其之后启动的所有应用（级联修复）   |

默认值：`one_for_one` / `5` 次重启 / `60 000` ms 时间窗口 /
指数退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| 字段                      | 作用                                                                       |
| ------------------------- | -------------------------------------------------------------------------- |
| `healthCheck.interval`    | 探针运行频率（默认 15 s）                                                  |
| `healthCheck.timeout`     | 单次探针超时期限（默认 5 s）                                               |
| `metrics.interval`        | 采样周期（默认 5 s）                                                       |
| `metrics.historyMaxAge`   | 持久化历史保留时长（默认为 `7d`）；Titan 会校验该时长                      |
| `metrics.retention`       | 遗留的数值型设置；不控制持久化存储                                         |
| `alertSink`               | 可选的 Netron 投递目标 `{ app, service, method, host? }`，用于接收守护进程告警 |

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

`maxSize` 和 `maxFiles` 用于限制磁盘上轮转**文件**的大小和数量。
`databaseRetentionDays` 用于限制**数据表**的保留期——这是另一种存储介质，有着不同的故障模式；在引入该配置之前，该表完全没有上限：开发主机上的 `logs` 表曾增长至 13 GB。两周的时间既足以排查周末发生的故障，又足够短，能够避免该表成为磁盘上体积最大的部分。

数据保留策略会删除过期行，但不会缩减文件大小。Postgres 会将释放的页面保留在表内并加以复用，因此曾经体积庞大的表在磁盘上依然会保持较大体积——`doctor` 会将其单独报告为 `db.bloated`，并提示您使用 `VACUUM FULL` 或 `pg_repack` 回收空间。如果 `logs` 表的磁盘占用远大于其实际存活行数，说明保留策略正在生效，只是空间尚未归还给操作系统。

当守护进程收到的配置中缺少该键时，会自动**关闭**保留策略——在收集器内部擅自选择错误的默认值，可能会删除无人要求删除的历史记录。按常规方式加载的配置会带有上述默认值；手工组装的配置则不会。

按应用覆盖的配置位于 `IAppDefinition.observability.logging` 中（参见下文的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

配置完成后，Omnitron 会为每个技术栈配置一个 OpenResty/Lua 网关容器——提供反向代理、维护模式（由 Redis 驱动）、速率限制以及未来的 PoW 验证码功能。

## `defineSystem(definition)` — 按应用的 `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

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
| `processes`      | `IProcessEntry[]` — 必须包含 ≥ 1 项                                                                                                 |  ✓   |
| `requires`       | `IAppRequirements` *（已弃用；请改用 `config/default.json` 中的 `omnitronConfig.infrastructure`）*                                  |      |
| `auth`           | 应用级认证管理器 / JWT 配置                                                                                                         |      |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |      |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |      |
| `hooks`          | `beforeCreate`、`afterCreate`、`beforeStart`、`afterStart`、`beforeStop`、`afterStop`、`onHealthCheck`                              |      |
| `omnitronConfig` | `OmnitronAppConfig` — 声明式基础设施（数据库、Redis、S3、自定义服务）                                                               |      |
| `env`            | `Record<string, string>`                                                                                                            |      |
| `cwd`            | `string`                                                                                                                            |      |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |      |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每个条目都会对应创建一个 fork 进程（当 `instances > 1` 时则对应一个包含 N 个 fork 进程的进程池）。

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
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### Topology — 跨进程服务网格 {#topology--cross-process-service-mesh}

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

- `expose: true` — Omnitron 会从该进程自动发现 `@Service` 元数据，并在应用的私有 Netron 上下文中注册代理。进程池采用负载均衡调度；单例进程则始终跟随其当前的子进程。
- `access: [...]` — 该进程所需的 Netron 服务名称列表。引导程序（Bootstrap）会将代理注入到 DI 中，对应的令牌为 `createToken('topology:{ServiceName}')`。

服务名称在单次应用启动范围内解析。其他项目或技术栈中的同名服务相互独立；单个应用内存在重复的提供者会导致启动失败。请参阅[应用服务隔离](./topology.md#application-service-isolation)。

`access` 声明的是注入的同级进程代理。同一个应用内的进程共享其私有服务命名空间。这并不会在这些同级进程之间创建操作系统级隔离或按方法粒度的授权控制。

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

`auto` 策略使用 `titan-pm` 自动扩缩容器——编排器会根据目标指标增减工作进程。`fixed` 则无论负载如何都保持所声明的 `instances` 数量。

#### 按进程认证 {#per-process-auth}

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

`auth: false` 会显式禁用认证；省略该项则继承应用的认证配置。

### `OmnitronAppConfig` — 声明式基础设施（按应用的 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }`（不会读取 `dedicated`；每个应用都会在技术栈共享的 PostgreSQL 容器中获得各自独立的数据库） |
| `redis`          | `boolean \| { prefix?, dedicated? }`（不会读取 `dedicated`；每个应用共享技术栈的 Redis 容器，并分配独立的 DB 索引） |
| `s3`             | `boolean \| { bucket?, quota? }`                              |
| `services`       | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure` | `Record<string, IServiceRequirement>` — 自定义容器            |

`services` 用于启用由守护进程为您装配的共享能力，而非由其置备的基础设施：

| 标志            | 装配内容                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `discovery`     | 将应用注册到服务发现                                                                                                                   |
| `notifications` | 将应用连接到通知 Redis 数据库                                                                                                          |
| `pricing`       | 注入 `pricingRedis`——包含主机、端口、密码以及**定价应用自身的 Redis 数据库索引**——使该应用可以直接从源头读取价格数据，而无需通过 RPC 请求 |

`pricing` 值得特别留意：它在设计上就是跨应用的，其数据库索引由守护进程分配而非由您手动填写，且没有其他机制能让应用直接连接到另一个应用的 Redis。

Omnitron 会读取这些配置，置备缺失的基础设施，并在启动时将解析后的环境变量（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）注入应用。应用无需硬编码任何基础设施地址。

→ 完整参考：[基础设施](./infrastructure.md)。

### 生命周期钩子 {#lifecycle-hooks}

应用级和进程级 `hooks` 具有相同的结构：

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

进程级钩子会覆盖应用级钩子。可使用 `beforeStart` 进行模式（schema）健全性检查，使用 `afterStart` 进行缓存预热，使用 `onHealthCheck` 向健康探针暴露自定义检查项。请返回具名的 `checks` 以及可操作的 `message` 值：诸如 `details` 等任意字段不属于进程健康检查契约的一部分。守护进程会为 CLI 和 Console 保留检查项名称和消息。请参阅[领域就绪性](./diagnostics.md#domain-readiness)。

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

## 守护进程配置 — `IDaemonConfig`（非项目配置） {#daemon-config--idaemonconfig-not-project-config}

守护进程自身的配置——路径、端口、角色、集群、密钥与健康监控器——**不**在 `omnitron.config.ts` 中。默认值已内置（请参阅[守护进程 / 配置默认值](./daemon.md#daemon-configuration)）。受支持的实例策略持久化存储在 `~/.omnitron/config.json`（或选定的 `OMNITRON_HOME`）中。CLI 标志和环境变量仅会覆盖其显式暴露的设置。这些均为启动设置，而非运行时动态变更。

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

另外两项实例级设置存储在 `SavedDaemonConfig`（`~/.omnitron/config.json`）中，而非 `IDaemonConfig` 本身：`webapp?: boolean`（是否自动启动控制台服务器）以及 `releaseStore?: ReleaseStoreConfig`（兼容 S3 的产物存储 `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`）。

### 数据库备份策略 {#database-backup-policy}

将此字段合并到守护进程现有的 `config.json` 中，同时保留其他设置及私有文件权限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

该值为以毫秒为单位的正整数，最大为 `86400000`（24 小时）。若省略，则默认选择 30 分钟。同一时间预算适用于每次本地或 Docker PostgreSQL 的转储和恢复，包括流传输、压缩以及持久化文件发布。无效值会在备份 RPC 和调度任务可用之前拒绝启动。S3 对象传输和 Tor 归档不使用此设置。

通过计划内重启或经过审核的[后端替换](./backend-handoff.md)来加载变更后的策略。使用 `omnitron backup schedules --json` 读取生效的 `databaseTimeoutMs` 以及最近一次定时执行记录。该超时时限包含写入不断增长的归档文件所花费的时间。超时发生时，诊断信息会报告所处阶段和已处理的归档字节数。对于 gzip 转储，该计数为压缩后的字节数。PostgreSQL 会单独报告未压缩的传输进度。调大时间预算时，请确认存储空间足以容纳整个归档文件。恢复超时前已执行的 SQL 可能会保留在数据库中。请参阅[备份与恢复](./cli.md#backups)。

#### 从定时转储中排除本地数据库 {#scheduled-database-exclusions}

0.4.13 源码在守护进程的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。将其设置为精确的 `project/stack/database` 目标列表。名称为 `project/stack` 的条目会涵盖该主机上对应栈中的所有 PostgreSQL 数据库。例如，开发人员可以排除可重现的缓存数据库和临时测试环境，而现有的每小时调度仍会继续保护其他数据库。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略或置空该列表将包含所有符合条件的数据库。守护进程在启动时会将此策略应用于定时的 `all`、`full` 以及单库备份任务。控制面、守护进程状态及其他资源备份保持其正常范围。在经过审核的重启或后端替换后，`omnitron backup schedules --json` 会显示已加载的排除项、它们所涵盖的可达数据库以及每次执行所记录的排除情况。手动备份和恢复仍使用所记录的数据库来源。定时轮转会保留属于已排除数据库的归档文件；当较旧归档文件所记录的来源可能匹配某个排除项时，也会予以保留。其他数据库则维持正常的轮转策略。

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

定义于 `src/config/types.ts` — 精确的字段结构请参阅该文件。CLI 和 Web 应用会通过强类型的 `DaemonClient` 直接使用这些结构。

## 校验 {#validation}

`defineSystem()` 会在模块加载时进行同步校验：

| 校验项 | 抛出异常 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` 缺失或非字符串 | `DefineSystemError` |
| `processes` 为空 | `DefineSystemError('At least one process must be defined')` |
| 进程缺少 `name` | `DefineSystemError('Every process must have a name')` |
| 进程缺少 `module` | `DefineSystemError('Process X must have a module path')` |
| 进程名称重复 | `DefineSystemError('Duplicate process name X')` |
| HTTP 端口不是 1–65535 的整数 | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 端口不是 1–65535 的整数 | `DefineSystemError('Process X has invalid WebSocket port N')` |
| 未配置 HTTP/WS 端口的进程上设置了 `rateLimit`，或策略不可序列化 | `DefineSystemError`（`validateRateLimits`） |

无效配置会在 `import('bootstrap.js')` 时失败 — 守护进程会暴露该错误并将应用标记为 `errored`。

## 加载器行为 {#loader-behaviour}

`loader.ts` 中的 `loadEcosystemConfig(cwd)` 会**直接在 `cwd` 内**查找 `omnitron.config.ts`、`omnitron.config.js` 和 `omnitron.config.mjs` — 它不会向上遍历父目录。运行 `omnitron up` 时，解析逻辑会按以下顺序检查：

1. 显式指定的 `--config <path>`。
2. 项目注册表中显式指定的 `--project <name>`。
3. 与 `cwd` 匹配的已注册项目（直接在 `cwd` 中的 `omnitron.config.ts`）。
4. 第一个已注册项目，然后是 `loadEcosystemConfig(cwd)`。

保存在项目目录 `omnitron.stacks.json` 中的用户自定义栈会合并到 `omnitron.config.ts` 的声明之下（名称冲突时以 `config.stacks` 优先）。`@omnitron-dev/omnitron/config` 还导出了 `createOmnitronConfigSchema(z)`（用于 `config/default.json` 中 `omnitron` 配置块的 Zod 校验器）、`loadEcosystemConfigSafe`、`ECOSYSTEM_CONFIG_NOT_FOUND`、`DEFAULT_ECOSYSTEM`、`DEFAULT_PORTS`、`CLI_VERSION` 和 `DAEMON_SERVICE_ID`。

`IEcosystemAppEntry` 上的 `cwd` 会自动标记为声明该应用的配置文件所在目录 — 应用条目中的相对路径是相对于项目根目录而非守护进程的工作目录进行解析的。通常很少需要手动覆盖。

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

- **将密钥放在 `omnitron.config.ts` 中。** 该文件会提交到版本库。请使用 `omnitron secret set`，并在应用内部通过 `process.env` 读取。
- **在同一个应用中混用 `bootstrap` 和 `script`。** 请二选一：新代码使用 `bootstrap`，仅传统经典应用使用 `script`。
- **在多个栈之间硬编码端口号。** 请使用 `portOffsets`，以便开发环境与预发布环境可以在同一台主机上共存。
- **设置 `instances > 1` 却未配置 `topology.expose`。** 若没有 `expose`，工作池中的工作进程对同级进程是不可见的。要么添加该配置，要么取消工作池。
- **到处设置 `critical: true`。** 这会导致任意崩溃都会拖垮守护进程。请仅将 `critical` 保留给那些一旦缺失就会使整个部署真正失效的关键应用。
- **手动编辑 `config/default.json` 来添加基础设施**，而不是使用 `OmnitronAppConfig`。其架构受严格校验 — 声明式配置才是正确的方式。

## 交互式 SSH 策略 {#interactive-ssh-policy}

在以编程方式构建或启动守护进程（`DaemonStartOptions`）时，`IDaemonConfig.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 和 `disconnectTimeoutMs`。该配置不会从 `omnitron.config.ts` 读取。请参阅 [SSH 策略表与默认值](./terminal.md#session-lifetime-and-limits)。

## 文件工作区导出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用于按节点配置管理员的文件访问权限；它并非项目生态系统的设置。若省略，则会在守护进程操作系统权限范围内暴露 `/` 文件系统。设置 `enabled: false` 或 `roots: []` 可禁用导出。显式指定 `roots` 数组则会使用 `{ id, label, path, readOnly? }` 条目替代默认行为。有关配置示例及边界说明，请参阅[文件工作区](./files.md#configure-access-per-node)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 这些配置驱动的核心内容
- [守护进程](./daemon.md) — 自身配置与生命周期
- [编排器](./orchestrator.md) — `defineSystem` 在启动时的运行形态
- [基础设施](./infrastructure.md) — `OmnitronAppConfig` 深度解析
- [CLI](./cli.md) — 读取此配置的命令
