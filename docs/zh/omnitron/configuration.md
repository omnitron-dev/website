---
sidebar_position: 7
id: "zh/omnitron/configuration"
slug: "/zh/docs/omnitron/configuration"
title: "配置"
description: "omnitron.config.ts、defineEcosystem() 与 defineSystem() 的全部字段说明。"
locale: "zh"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# 配置 {#configuration}

一个仓库就是一个[包含多个栈的项目](./projects.md)。使用根配置来提供共享的应用定义；附加配置可以贡献命名栈，而无需创建额外的项目。

Omnitron 由两个文件驱动：

| 文件 | 用途 | 导入 |
| ---- | ------- | ------- |
| `omnitron.config.ts`（仓库根目录） | **生态（Ecosystem）** —— 存在哪些应用、栈和基础设施 | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts`（每个应用） | **系统（System）** —— 应用运行哪些进程 | `defineSystem({ ... })` |

生态配置以 `default` 导出数据或工厂函数；引导文件（bootstrap）导出其系统定义。生态加载器会在所选项目目录中依次查找 `omnitron.config.ts`、`.js` 和 `.mjs`。也可以使用 `loadEcosystemConfigFile` 显式指定文件。守护进程会在启动时读取每个应用的引导文件。

已对照 `apps/omnitron/src/config/`（types.ts、define-ecosystem.ts、define-system.ts、defaults.ts）验证。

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

省略监管器（supervisor）、监控（monitoring）和日志（logging）配置节时，将使用各自的默认值。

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

`runtime` 是默认阶段。常规发布构建器会传入 `release`；它无需读取示例中的令牌。示例中选定的应用仍必须声明引导文件、脚本或精确的发布版本引用。构建输入和导入的注册项都会参与[源码准入](./releases.md)。

每次读取都会在一个新的短生命周期进程中对实际文件及其完整的原生导入图进行求值。修改传递导入（transitive import）会在下一次重载时生效；不会保留先前选择时留下的 ESM 或 CommonJS 缓存。TypeScript、`import.meta.url`、`createRequire`、调用时的工作目录以及当前环境变量均保持其常规语义。相对应用路径随后会锚定到配置所在目录；显式指定的绝对路径 `cwd` 则会保留。

工厂函数返回纯声明式对象、数组以及有限原始值。可选的 `undefined` 值会被保留。返回值中的函数、访问器（accessor）、类实例、循环引用、symbol 和 bigint 值会被拒绝，而不会被静默移除或强制转换。请将可执行生命周期钩子放在 `defineSystem` 中，而不是放在生态配置返回值中。工厂函数不得启动服务或依赖修改控制器的 `process.env`：其进程会在读取完成后退出。配置仍然是具备文件系统和网络访问权限的可信可执行代码；这种隔离控制的是新鲜度与生命周期，而非权限。

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` 默认为 60 秒，接受不超过 10 分钟的正值。定义读取与生态读取使用相同的子进程生命周期：调用方等待结果及进程退出，超时会终止读取进程，父进程断开连接会结束挂起的异步读取。输出为私有且限制在 1 MiB 以内；返回数据限制在 16 MiB 以内。失败时会保留长度受限且已对凭据脱敏的原因和根因。导入过程中的输出不会污染 CLI JSON。

### 顶层字段 — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| 字段 | 类型 | 必填 | 默认值 |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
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
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| 字段 | 用途 |
| --------------- | ------------------------------------------------------------------------- |
| `name` | 唯一应用 ID —— 由所有 CLI 命令使用 |
| `bootstrap` | 源码或编译后的引导文件路径，相对于 `cwd` 或为绝对路径 |
| `script` | 传统 `main.ts` 的路径（旧版单进程应用） |
| `enabled` | `false` 表示在 `startAll` 期间跳过 |
| `critical` | 崩溃次数超过 `maxRestarts` 时会导致**守护进程**关闭 |
| `dependsOn` | 等待这些应用报告健康后再启动当前应用 |
| `env` | 应用级环境变量，会覆盖合并到进程环境变量之上 |
| `cwd` | 相对路径的基准目录；会自动标记为配置文件所在目录 |
| `restartPolicy` | 针对单个应用覆盖生态级 `supervision` 配置 |
| `startupTimeout` | 等待就绪握手的最大毫秒数，超时则视为启动失败 |
| `watch` | 开发模式文件监听：字符串表示目录；完整配置对象；或 `false` |

一个生态配置条目描述一个应用。请在各个 `defineSystem` 进程条目中通过 `processes[].instances` 声明副本数；传统 `script` 条目只启动一个进程。不存在应用级别的 `instances` 覆盖项。现有配置中的非单位乘数（non-unit multiplier）会在生命周期变更前被拒绝，而不会静默启动少于请求数量的进程。运行时进程池扩缩容使用 `omnitron scale <app> <count> --process <pool>`，且不会重写已声明的拓扑结构。

### `AppReadinessConfig` {#appreadinessconfig}

`probes` 包含 1–16 个名称唯一的检查项。`intervalMs`（1–300 秒，默认 5 秒）限定结果复用的时间范围；`timeoutMs`（100 毫秒–10 秒，默认 3 秒）限定每次 HTTP 检查的超时时间。HTTP 探针需声明 `url`、可选的成功状态码 `expectedStatus`，以及可选的包含 1–16 个精确 JSON 标量字段的 `expect`。每个传统应用最多可配置一个心跳探针，需声明相对于 `cwd` 的 `file` 和 `maxAgeMs`（1 秒–24 小时）。可将多个业务域检查合并到该报告中。引导式应用则通过 `hooks.onHealthCheck` 上报已完成的工作。参见[就绪检查与心跳示例](./diagnostics.md#classic-services-and-completed-work)。

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

文件系统监听器按完整路径段进行比对：`['test']` 会排除测试目录；`['test/**']` 不是 glob 模式，不会匹配任何路径段。默认排除项包括 `node_modules`、`dist`、`.git` 以及测试目录。引导文件源码变更会使用编译器的导入图，其中包括工作区库。两种监听模式的使用方式参见[开发实践指南](./recipes.md)。

监听（watch）是共享执行归属者（owner）内的应用级策略。即使其他应用处于开发模式，已安装的发布版本也会同时被排除在监听器和源码编译之外。它们的 `releaseRoot` 标记了已安装版本的执行边界；启动回执和完整性校验仍会对其文件进行认证。切勿向源码条目添加 `releaseRoot` 来绕过发布准入。

`watch: false` 会抑制源码条目的自动重建与重启；显式重启仍会编译其当前的 TypeScript 源码。禁用监听会等待监听器释放并取消排队的自动重启。重新启用时会自动协调在禁用期间发生的变更，无需再次编辑文件。

如果在重启流程已经开始停止应用时显式重新定义了该应用（包括完全相同的重定义），先前的重启请求将被取消。应用会保持以当前定义停止的状态；请检查后再显式启动它。当应用定义未发生变化时，仅禁用全局监听仍允许已经准入的重启流程完成。

停止并恢复已安装的栈时，无论此监听策略如何配置，都会保留其已验证的发布版本。这些保证要求同步更新执行归属者；仅更新控制器无法更改已加载在旧版执行归属者中的监听器。

### `IStackConfig` {#istackconfig}

栈（stack）用于在项目内限定一个环境范围。启动与自动恢复会独立准入各个已启用的栈：本地 Docker 是否可用不会阻断远程接入或使用外部基础设施的栈。配置准备（provisioning）失败仅作用于受影响的栈，该栈会按自身 1 到 15 分钟的指数退避策略进行重试。运行中及降级状态的栈会继续处于应用监管之下；恢复流程不会将它们整体重启。

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| 字段 | 效果 |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type` | `local` —— 单机；`remote` —— 单台远程主机；`cluster` —— 多节点 |
| `infrastructureOwnership` | `stack`（默认）拥有基础设施配置准备/迁移权；`controller` 为生成的非归属节点分配；`external` 使用显式配置的现有服务 |
| `managedOrigin` | `controller` 分配所需的源项目/栈绑定；绝不会从项目基名（basename）推断 |
| `watch` | 对受管源码应用默认为 `true`；需要时请显式禁用 |
| `nodes` | 用于 `remote`/`cluster`：`IStackNode` 参与节点列表 |
| `infrastructure` | 按栈覆盖生态级 `infrastructure` 配置 |
| `settings` | 容器前缀、端口偏移、环境变量、日志级别 |
| `apps` | `'all'` 或显式列表 —— 指定在此栈中运行哪些生态应用 |
| `portRange` | 在此端口窗口内为栈服务自动分配端口 |
| `serviceOverrides` | 按服务覆盖已声明的基础设施（例如指向外部主机等） |

非归属（non-owning）模式仅适用于本地应用分配。它们会保留显式的应用连接设置，拒绝栈级基础设施声明和 `serviceOverrides`，并忽略可能属于其他栈的生态基础设施默认值。依赖发现不会授权节点创建替代服务或运行其迁移。参见[基础设施归属权](./infrastructure.md#infrastructure-ownership)。

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

每个远程节点运行各自的 omnitron 守护进程（通常作为**slave**）。主节点守护进程通过 `OmnitronSync` 服务协调状态复制。

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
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
| --- | --- |
| `one_for_one` | 仅重启崩溃的应用；其他应用继续运行 |
| `one_for_all` | 当某个应用崩溃时重启所有应用（原子栈重启） |
| `rest_for_one` | 重启崩溃的应用及在其之后启动的所有应用（级联修复） |

默认值：`one_for_one` / `5` 次重启 / `60 000` 毫秒时间窗口 / 指数退避 `{ initial: 1 000, max: 30 000, factor: 2 }`。

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| 字段 | 作用 |
| --- | --- |
| `healthCheck.interval` | 探针运行频率（默认 15 s） |
| `healthCheck.timeout` | 单次探针超时期限（默认 5 s） |
| `metrics.interval` | 采样周期（默认 5 s） |
| `metrics.historyMaxAge` | 持久化历史保留时长（默认 `7d`）；Titan 会校验该时长 |
| `metrics.retention` | 遗留数值设置；不控制持久化存储 |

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

`maxSize` 和 `maxFiles` 限制磁盘上轮转**文件**的大小和数量。`databaseRetentionDays` 则限制**数据库表**——它是另一种具有不同故障模式的存储，在引入该配置之前，该表完全没有上限：开发主机上的 `logs` 表曾达到 13 GB。两周的时间足够排查周末发生的故障，同时也足够短，不至于让该表一直成为磁盘上占用空间最大的部分。

数据保留机制会删除行，但不会缩减文件大小。Postgres 会将释放的页面保留在表内并加以重用，因此曾经很大的表在磁盘上仍会保持较大体积——`doctor` 会将其单独报告为 `db.bloated`，并提示你使用 `VACUUM FULL` 或 `pg_repack` 来回收空间。如果 `logs` 表的体积远大于其实际存活行数，说明保留策略正在生效，只是空间尚未归还给操作系统。

当收到的配置中缺少该键时，守护进程会**关闭**保留策略——在收集器内部自行选择默认阈值会导致误删无人要求删除的历史记录。按常规方式加载的配置会包含上述默认值；手动组装的配置则不会。

每个应用的覆盖配置位于 `IAppDefinition.observability.logging` 中（参见下文的 `defineSystem`）。

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

配置后，Omnitron 会为每个栈置备一个 OpenResty/Lua 网关容器——提供反向代理、维护模式（由 Redis 驱动）、限流以及未来的 PoW 验证码等功能。

## `defineSystem(definition)` — 单应用 `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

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

| 字段 | 类型 | 必填 |
| --- | --- | :---: |
| `name` | `string` | ✓ |
| `version` | `string` | ✓ |
| `processes` | `IProcessEntry[]` — 必须包含 ≥ 1 项 | ✓ |
| `requires` | `IAppRequirements` *(已弃用；请在 `config/default.json` 中使用 `omnitronConfig.infrastructure`)* | |
| `auth` | 应用级认证管理器 / JWT 配置 | |
| `config` | `{ sources?, envPrefix? }` | |
| `shutdown` | `{ timeout?, priority?, drainConnections? }` | |
| `hooks` | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck` | |
| `omnitronConfig` | `OmnitronAppConfig` — 声明式基础设施（database、redis、s3、自定义服务） | |
| `env` | `Record<string, string>` | |
| `cwd` | `string` | |
| `observability` | `{ metrics?, tracing?, logging? }` | |

### `IProcessEntry` — `defineSystem` 的核心 {#iprocessentry--the-heart-of-definesystem}

每个条目对应一个独立的 fork 进程（当 `instances > 1` 时则对应由 N 个 fork 组成的进程池）。

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 30_000
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  hooks?:          /* same shape as IAppDefinition.hooks */;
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

- `expose: true` — Omnitron 会自动从该进程发现 `@Service` 元数据，并在应用的私有 Netron 上下文中注册代理。进程池使用负载均衡分发；单例进程则跟随其当前的子进程。
- `access: [...]` — 该进程所需的 Netron 服务名称列表。Bootstrap 会通过 `createToken('topology:{ServiceName}')` 将代理注入到 DI 中。

服务名称在单次应用启动内解析。其他项目或栈中的相同名称相互独立；同一应用内存在重复的提供者会导致启动失败。参见[应用服务隔离](./topology.md#application-service-isolation)。

`access` 声明需要注入的同级代理。同一应用内的进程共享其私有服务命名空间。这并不会在这些同级进程之间创建操作系统级隔离或按方法粒度的授权。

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

`auto` 策略使用 `titan-pm` 自动扩缩器——编排器会根据目标指标增减工作进程。`fixed` 策略则无论负载如何，始终保持声明的 `instances` 数量。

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

`auth: false` 表示显式禁用；省略则继承应用级的认证配置。

### `OmnitronAppConfig` — 声明式基础设施（单应用 `config/default.json`） {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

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
| --- | --- |
| `database` | `boolean \| { dialect?, pool?, extensions?, dedicated? }` |
| `redis` | `boolean \| { prefix?, dedicated? }` |
| `s3` | `boolean \| { bucket?, quota? }` |
| `services` | `{ discovery?, notifications?, quotes? }` |
| `infrastructure` | `Record<string, IServiceRequirement>` — 自定义容器 |

`services` 用于开启由守护进程为你接线的共享能力，而非由其置备的基础设施：

| 标志 | 接线内容 |
| --- | --- |
| `discovery` | 将应用注册到服务发现 |
| `notifications` | 将应用连接到通知系统的 Redis 数据库 |
| `quotes` | 注入 `quotesRedis`——包含主机、端口、密码以及 **quotes 应用自身的 Redis 数据库索引**——使该应用可以直接从数据源读取价格数据，而无需通过 RPC 向 quotes 请求 |

`quotes` 是一个值得了解的特性：它在设计上就是跨应用的，数据库索引由守护进程分配而不是由你手动指定，而且没有其他机制能让一个应用直接连接到另一个应用的 Redis。

Omnitron 会读取这些配置，置备缺失的基础设施，并在应用启动时注入解析后的环境变量（`DATABASE_URL`、`REDIS_URL`、`SEARCH_URL`）。应用无需硬编码任何基础设施地址。

→ 完整参考：[基础设施](./infrastructure.md)。

### 生命周期钩子 {#lifecycle-hooks}

应用级和进程级的 `hooks` 具有相同的结构：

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

进程级钩子会覆盖应用级钩子。使用 `beforeStart` 进行模式（schema）健全性检查，使用 `afterStart` 进行缓存预热，使用 `onHealthCheck` 向健康探针暴露自定义检查。请返回带有可操作 `message` 值的命名 `checks`：`details` 等任意字段不属于进程健康契约的一部分。守护进程会为 CLI 和 Console 保留检查名称与消息。参见[领域就绪状态](./diagnostics.md#domain-readiness)。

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

自定义路由与通过 Netron 暴露的服务共同运行在同一个 HTTP 传输通道上。

## 守护进程配置 —— `IDaemonConfig`（非项目配置） {#daemon-config--idaemonconfig-not-project-config}

守护进程自身的配置（路径、端口、角色、集群、密钥、健康监控）**不**位于 `omnitron.config.ts` 中。默认值已内置（参见[守护进程 / 配置默认值](./daemon.md#daemon-configuration)）。将支持的实例策略持久化存储在 `~/.omnitron/config.json`（或所选的 `OMNITRON_HOME`）中。CLI 标志和环境变量仅覆盖其显式暴露的设置。这些属于启动时配置，而非运行时动态变更。

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### 数据库备份策略 {#database-backup-policy}

将此字段合并到守护进程现有的 `config.json` 中，同时保留其他设置以及私有文件权限：

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

该值为正整数，单位为毫秒，最大为 `86400000`（24 小时）。若省略，则默认使用 30 分钟。同一超时预算适用于每次本地或 Docker PostgreSQL 的转储和恢复，包括流式传输、压缩以及持久化文件发布。无效值将在备份 RPC 和调度任务可用之前阻止启动。S3 对象传输和 Tor 归档不使用此设置。

通过计划内重启或经过评审的[后端替换](./backend-handoff.md)来加载变更后的策略。使用 `omnitron backup schedules --json` 读取生效的 `databaseTimeoutMs` 以及最近一次计划执行结果。该期限包含写入不断增长的归档文件所花费的时间。超时时，诊断信息会报告所处阶段以及已处理的归档字节数。对于 gzip 转储，该计数为压缩后的字节数；PostgreSQL 会单独报告未压缩的传输进度。增加超时预算时，请确认存储空间足以容纳整个归档文件。在恢复超时之前已应用的 SQL 可能会保留在数据库中。参见[备份与恢复](./cli.md#backups)。

#### 在定期转储中排除本地数据库 {#scheduled-database-exclusions}

0.4.13 版本源码在守护进程的 `config.json` 中新增了 `backups.scheduledDatabaseExclusions`。将其设置为精确的 `project/stack/database` 目标列表。指定 `project/stack` 的条目将覆盖该主机上对应技术栈中的每一个 PostgreSQL 数据库。例如，开发者可以排除可重新生成的缓存和临时测试环境，同时现有的每小时调度仍会继续保护其他数据库。

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

省略或设置为空列表时，将包含所有符合条件的数据库。守护进程会在启动时将该策略应用于定期执行的 `all`、`full` 以及单数据库任务。控制平面、守护进程状态和其他资源备份保持其正常作用域。在经过评审的重启或后端替换后，`omnitron backup schedules --json` 会显示已加载的排除项、其覆盖的可达数据库，以及每次任务执行记录的排除情况。手动备份和恢复仍使用记录的数据库来源。定期轮转会保留属于被排除数据库的归档文件；当较旧归档文件所记录的来源可能匹配某个排除项时，同样会予以保留。其他数据库则保持正常轮转。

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
}
```

### `AggregatedMetricsDto`、`AggregatedHealthDto`、`LogEntryDto`、`AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

定义于 `src/config/types.ts` —— 精确字段结构请参阅该文件。CLI 和 Web 应用均通过类型化的 `DaemonClient` 直接使用它们。

## 校验 {#validation}

`defineSystem()` 在模块加载时进行同步校验：

| 检查项                                         | 抛出异常                                          |
| --------------------------------------------- | ----------------------------------------------- |
| `name` 缺失或非字符串                          | `DefineSystemError`                             |
| `processes` 为空                               | `DefineSystemError('At least one process must be defined')` |
| 进程缺少 `name`                                | `DefineSystemError('Every process must have a name')` |
| 进程缺少 `module`                              | `DefineSystemError('Process X must have a module path')` |
| 进程名称重复                                   | `DefineSystemError('Duplicate process name X')` |
| HTTP 端口不是 1–65535 之间的整数               | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket 端口不是 1–65535 之间的整数          | `DefineSystemError('Process X has invalid WebSocket port N')` |

无效配置会在 `import('bootstrap.js')` 时失败 —— 守护进程会上报该错误并将应用标记为 `errored`。

## 加载器行为 {#loader-behaviour}

当 CLI 运行时，`loader.ts` 会从当前工作目录（CWD）向上自动检测 `omnitron.config.ts`。解析顺序如下：

1. 在 `omnitron up` 中显式指定的 `--config <path>`。
2. 当前工作目录（CWD）中的 `omnitron.config.ts`。
3. 沿着父级目录向上查找直至文件系统根目录的 `omnitron.config.ts`。

`IEcosystemAppEntry` 上的 `cwd` 会自动标记为声明该应用的配置所在目录 —— 应用条目内的相对路径将相对于项目根目录解析，而非守护进程的工作目录。极少需要手动覆盖。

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

- **将密钥放入 `omnitron.config.ts` 中。** 该文件会提交到代码库。请使用 `omnitron secret set` 并在应用内通过 `process.env` 读取。
- **在同一个应用中混用 `bootstrap` 和 `script`。** 请二选一：新代码使用 `bootstrap`，仅在遗留的传统应用中使用 `script`。
- **在多个技术栈中硬编码端口号。** 请使用 `portOffsets`，以便 dev / staging 环境能够在同一台主机上共存。
- **设置 `instances > 1` 却未配置 `topology.expose`。** 没有 `expose` 时，工作进程池中的实例对同级组件不可见。要么添加该配置，要么取消工作进程池。
- **到处设置 `critical: true`。** 这会导致任何崩溃都拖垮守护进程。请仅将 `critical` 保留给缺失后确实会导致整个部署失效的那一个应用。
- **手动编辑 `config/default.json` 来添加基础设施**，而不是使用 `OmnitronAppConfig`。该架构经过严格校验 —— 声明式配置才是正途。

## 交互式 SSH 策略 {#interactive-ssh-policy}

`daemon.terminal` 接受 `enabled`、`maxSessions`、`maxSessionsPerOwner`、`idleTimeoutMs`、`absoluteTimeoutMs` 和 `disconnectTimeoutMs`。参见 [SSH 策略表与示例](./terminal.md#session-lifetime-and-limits)。这是由守护进程强制执行的启动策略，独立于浏览器设置。


## 文件工作区导出 {#file-workspace-exports}

`~/.omnitron/config.json` 中的 `files` 用于配置每个节点的管理员文件访问权限；它不属于项目生态配置。省略时，将在守护进程操作系统权限范围内暴露 `/` 文件系统。设置 `enabled: false` 或 `roots: []` 可禁用导出。显式的 `roots` 数组会以 `{ id, label, path, readOnly? }` 条目替换默认设置。配置示例与边界说明参见[文件工作区](./files.md#configure-access-per-node)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) —— 这些配置所驱动的整体架构
- [守护进程](./daemon.md) —— 守护进程自身的配置与生命周期
- [编排器](./orchestrator.md) —— `defineSystem` 在启动时的运行形态
- [基础设施](./infrastructure.md) —— 深入了解 `OmnitronAppConfig`
- [CLI](./cli.md) —— 读取此配置的命令行工具
