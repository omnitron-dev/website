---
sidebar_position: 5
id: "zh/omnitron/orchestrator"
slug: "/zh/docs/omnitron/orchestrator"
title: "编排器"
description: "单个应用的启动流水线——引导加载、派生进程、监听与移交。"
locale: "zh"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "616b8d8d033c30ca"
---

# 编排器 {#orchestrator}

编排器是守护进程中负责单个应用启动的流水线。守护进程决定**何时**启动应用，而编排器负责**如何**启动——定位引导文件、按需编译 TypeScript、解析依赖关系、派生合适的子进程、连接 DI、在开发模式下挂载文件监听器、监控崩溃以及干净地关闭。

已对照 `src/orchestrator/` 源码验证：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 顶层服务
- `app-handle.ts` — 单个应用的监控状态
- `bootstrap-loader.ts` — 定位并加载 bootstrap.{js,ts}
- `bootstrap-process.ts` — 单个应用的引导入口（经典模式）
- `module-worker-process.ts` — 单个进程的入口（Worker 模式）
- `classic-launcher.ts` — 派生经典模式引导进程
- `ts-compiler.ts` — 即时（JIT）TypeScript 编译
- `file-watcher.ts` — 开发模式热重载
- `dependency-resolver.ts` — 按拓扑排序启动顺序
- `service-router.ts` — 路由到应用的 RPC 调用
- `process-janitor.ts` — 孤儿与僵尸进程回收
- `build-service.ts` — 生产构建产物包 / 压缩包
:::

## 两种启动模式 {#two-launch-modes}

编排器支持两种不同的应用启动形态。模式严格依据 `IEcosystemAppEntry` 声明来选择：设置了 `bootstrap` 的条目以**引导（module-worker）模式**运行，而设置了 `script` 的条目以**经典模式**运行。

### 经典模式 {#classic-mode}

单个子进程在独立的进程组中直接运行条目的 `script` 文件。该入口文件负责创建每一个 `Application`、每一个 `@Module` 以及所有内部子进程管理。

| 特性 | 行为 |
| --- | --- |
| 派生进程数 | 每个应用 1 个 |
| 内存 | 所有 Titan 模块共处同一进程 |
| 启动时间 | 较长 — 一次性加载全部内容 |
| 适用场景 | 遗留应用、单体架构风格的服务 |
| 崩溃语义 | 应用级；整个进程终止后由守护进程重启 |

### Module-worker 模式（新应用默认） {#module-worker-mode-default-for-new-apps}

为 `defineSystem({processes: [...]})` 中声明的每个 `IProcessEntry` 分别启动一个子进程。每个子进程**仅**导入该进程对应的模块文件，并直接运行 `Application.create(module)`。

| 特性 | 行为 |
| --- | --- |
| 派生进程数 | N 个 — 每个 `IProcessEntry` 一个（× `instances`） |
| 内存 | 单进程最小占用 — 仅包含该模块使用的内容 |
| 启动时间 | 单进程更短；总耗时可能相近，但支持并行启动 |
| 适用场景 | 现代多进程应用、Worker 池、有隔离需求的场景 |
| 崩溃语义 | 进程级；守护进程仅重启发生故障的单个进程 |

在 `IEcosystemAppEntry` 上设置 `bootstrap` 可启用 module-worker 模式（配合 `defineSystem` 的 `processes: [...]`），或设置 `script` 以使用经典单进程模式。

## 应用句柄 {#app-handle}

`AppHandle` 是编排器内部维护的单个应用监控记录，包含以下信息：

```typescript
class AppHandle {
  get entry():         IEcosystemAppEntry; // updated via redefine()
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;             // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Restart accounting (classic crash-restart cooldown timers live on OrchestratorService.coolDownTimers)
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

每个应用对应一个 `AppHandle`。该句柄在重启期间保持存活；每次重新启动时仅替换其中的 `childProcess` / `supervisor` 引用。

## 启动流水线 {#launch-pipeline}

```mermaid
sequenceDiagram
  participant D as Daemon
  participant Orch as Orchestrator
  participant BL as BootstrapLoader
  participant TSC as TS compiler
  participant DR as DepResolver
  participant CL as Launcher
  participant Child as Child process

  D->>Orch: launch(name)
  Orch->>BL: locate bootstrap path
  alt bootstrap is TypeScript (dev)
    BL->>TSC: compile to ESM
    TSC-->>BL: compiled artefact path
  end
  BL->>BL: import(bootstrap)
  BL-->>Orch: { mode, definition }
  alt mode = bootstrap (module-worker)
    Orch->>DR: resolve startup order
    DR-->>Orch: ordered processes
    loop per process
      Orch->>CL: fork module-worker-process.js
      CL-->>Child: spawn
      Child->>Child: init({bootstrapPath, processName})
      Child->>Child: Application.create(module)
      Child->>Child: onInit → onStart
      Child-->>Orch: ready handshake
    end
  else mode = classic
    Orch->>CL: fork entry.script (detached group)
    CL-->>Child: spawn
    Child->>Child: run script
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

就绪握手是强制性的——在至少一个子进程上报就绪之前，守护进程不会将应用视为“运行中”。

## 引导加载器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

加载 `IEcosystemAppEntry.bootstrap` 上显式声明的 `bootstrapPath`。在生产环境中，当 `bootstrapPath` 指向 `/src/<rel>.ts` 且对应的 `/dist/<rel>.js` 构建产物存在时，`bootstrap-loader.ts` 会自动映射到该编译后的文件（`toCompiledPath()`）；它不会自动发现未声明的 `<cwd>/dist/bootstrap.js` 或 `<cwd>/src/bootstrap.ts` 文件。

当解析出的文件为 TypeScript 时，会路由到内置 TS 编译器处理；当文件已是编译好的 JS 时，则直接执行 `import`。

## TS 编译器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

声明读取器使用 esbuild 编译 TypeScript 引导定义，使纯 Node 环境能在启动 Worker 前检视最新的拓扑结构。声明读取、Worker 构建以及监听模式下的重新构建共享 `runtime-package-resolution.ts`：

- TypeScript 工作区依赖会连同其相对导入、装饰器及构造函数参数属性一并编译。纯 ESM 包导出可正常使用。
- 已编译的 SDK 和注册表包保持外部化，保留其已安装模块和 DI 身份。每次导入都会保留其原始包中所选定的依赖，包括库自身的私有依赖版本。
- 外部路径相对于**物理输出目录**计算。已注册的项目可能是一个目录符号链接；Node 在导入输出文件时会解析该符号链接。如果按词法深度计算，将生成无效的依赖路径。ESM 路径还会通过 URL 编码保留空格、`#` 和 `%`。

请通过已注册路径（包括任何符号链接）对开发栈进行验证，而不要仅通过物理检出目录验证。需验证初始启动、修改共享库后触发监听重编译，以及关闭监听后执行全新的手动重启。这样可以检验与常驻宿主进程一致的编译策略。

| 行为 | 触发时机 |
| --- | --- |
| 全新编译 | 每次调用 `compileBootstrap` 时（不使用 mtime 缓存或跨启动复用） |
| 编译错误 | 直接抛出 — 向上暴露给调用方 |
| Source map | 当提供 `onInputs` 时生成外部 source map（`sourcemap: 'external'`）；否则为 `false` |
| 输出位置 | 紧邻源文件存放，作为独占 `0o600` 权限的点文件 `.${name}.<uuid>.omnitron-compiled.mjs`（已加入 gitignore），在释放或进程退出时自动取消链接删除 — 不使用全局缓存目录 |

## 依赖解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

读取每个进程的 `topology` 声明（`expose` / `access`）所隐含的拓扑图，计算出使**提供方**先于**消费方**启动的顺序：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

声明了 `topology: { access: ['SomeService'] }` 的进程会等待对 `SomeService` 声明了 `topology: { expose: true }` 的进程进入就绪状态。启动时若检测到循环依赖，会作为配置错误上报。

## 服务路由器 — `service-router.ts` {#service-router--service-routerts}

在编排器与各个应用进程之间路由 RPC 调用。当守护进程收到 `exec({name, service, method, args})` 请求时，路由器会执行以下步骤：

1. 按应用名称查找 `AppHandle`。
2. 在应用内查找承载所请求服务的进程（通过已发现的服务映射表）。
3. 通过该进程的 Netron 传输通道代理调用。
4. 返回调用结果。

对于进程池模式（`instances > 1`），路由器通过 PM 进程池的 `execute()` 进行分发，采用二选一幂次（P2C）策略在各实例间进行负载均衡。

## 文件监听器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在开发模式下（或当应用启用了 `watch` 时），编排器会为每个应用运行一个基于 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）构建的 `FileWatcher`。当文件发生变更时：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

启发式规则：

- **引导模式应用完全跳过 `fs.watch`。** 它们的导入图由 `BuildService`（esbuild `context.watch`）精确监听，后者确切知道哪些文件参与了构建包——如果在此之上对同一目录树再运行 `fs.watch`，会产生重复、错峰的重启触发（这是导致开发模式重启风暴的主要原因）。
- **经典模式 / 非引导模式应用**使用 `fs.watch` 监听器，在发生变更时经过防抖后调用 `restartApp`。
- 若监听目录缺失，会以 **error** 级别记录日志（否则热重载会静默失效），而非 warn 级别。
- **先编译后停止与监听事件记录：** 在停止当前提供服务的代次之前，执行宿主会先准备所有进程构建包（或编译经典模式 TypeScript / 对经典模式 JavaScript 运行 Node 语法检查）。构建失败会完整保留正在服务的 PID 及监听注册，记录结构化的 `SourceWatchReading`（包含 `build.state`、`attempt`、`accepted` 以及经脱敏处理的 `issue`，并通过 `omnitron watch status` 和 Console 展示），并在子进程退出时清理其拥有的临时编译入口文件。

默认防抖时间为 **300 ms**，可通过单个应用的 `watch` 配置覆盖；编辑器保存操作通常会触发多个事件，因此监听器会将同一时间窗口内的突发事件合并为单次重启。

## 经典启动器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

在独立进程组中直接派生 `entry.script`（通过 esbuild 编译 `.ts`，并以 `tsx` 作为回退方案）并等待其就绪。负责管理：

- 用于日志收集的 stdio 管道重定向。
- 信号转发（`SIGTERM` → 子进程）。
- 通过观察退出码检测崩溃，并在子进程退出时清理其拥有的临时编译入口文件（文件监听器会忽略这些文件；经典模式崩溃重启的冷却退避定时器由 `OrchestratorService.coolDownTimers` 管理）。

## Module-worker 入口 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM worker 运行时为每个基于模块的拓扑条目（每个 `IProcessEntry` 对应一个）实例化的通用 `@Process` 兼容类。编排器通过 PM `ProcessSupervisor` 连接这些实例，而不是直接派生该文件。每个 Worker 会：

1. 通过 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` 与 `processName`。
2. 加载引导定义以找到匹配的 `IProcessEntry`。
3. 导入该进程的 `module` 文件。
4. 在模块元数据中发现带有 `@Service` 装饰器的提供者。
5. 使用该条目的模块创建 Titan `Application`。
6. 运行生命周期（`onInit` → `onStart`；当声明了 `activation: 'after-ready'` 时，`hooks.prepare(app, signal)` 返回一个 `PreparedOperation`，宿主进程会在调用 `claim` 之前以及在调用 `activate` 之前再次验证所有 Worker 和探针，并在释放提供者之前排空已准备的工作）。
7. 通过 Netron RPC 暴露该服务的方法并上报就绪。

一项关键不变量：子进程仅导入 `IProcessEntry.module` 中声明的**单个模块文件**——而非整个引导文件——因此拥有 10 个进程的应用会加载 10 份互不相交的代码子集。

## 内部服务组观测 {#internal-service-group-observation}

当已安装的引导应用程序依赖于[隔离内部服务组](./infrastructure.md#isolated-internal-service-groups)（`docker.network: { name, internal: true }`）时，控制器会将 `managedServiceGroups` 传播到节点分配中，而执行所有者会在派生工作进程之前附加一个由所有者生成的 `internalServices`（`InternalServicePlan`）（如果在项目输入中直接声明，则会被拒绝）：

- **固定与强制关键性：** 在启动工作进程之前，所有者会固定每个内部组的容器、无根卷（rootless volumes）、探测命令和回环端点，并强制将该应用程序中的每个受监管进程设置为 `critical: true`。在 `activation: 'after-ready'` 的 `claim` 和 `activate` 之前，会重新检查相同的固定状态。
- **所有者作用域的工作进程 IPC（`RUNTIME_CONTEXT.observeInternalGroup`）：** 已验证的已安装工作进程会在 `InstalledRuntimeContext`（`@omnitron-dev/omnitron/runtime`）上接收 `observeInternalGroup(group): Promise<RuntimeInternalGroupObservation>`，由预留的父子进程 IPC 提供支持（`omnitron:observe-internal-services`，每个工作进程仅允许单个进行中的请求，超时时间为 12 秒，在关闭时中止，严格限定在所属派生的作用域内）。
- **已确认的对等就绪状态（`workersReady`）：** 仅当请求工作进程、所有进程池中的每个同级工作进程以及其已验证的启动版本在检查内部组之前和之后均确认在线时，`workersReady` 才为 `true`，从而允许工作进程在完整代次上线之前控制后台任务的执行。支持此契约的所有者会在 `execution.ownerCapabilities` 中声明 `internalServiceObservation: 1`。

## Titan 标识与已安装应用程序路径 {#titan-identity-and-installed-application-paths}

应用程序及其引导适配器必须解析到同一个物理 Titan 安装。同一版本的两份副本会导出不同的 `Container` 类。如果依赖注入报告标识不匹配，请检查启动诊断中的两个路径并恢复应用程序的冻结安装。

耦合守护进程和常驻守护进程都会从应用程序的当前依赖中解析适配器。每个应用程序代次会运行一次全新的读取器，因此单进程和池工作进程共享所选的适配器。损坏的适配器或不同的 Titan 安装会阻止启动。当仅安装了 Titan 时，应用程序可以使用能够解析同一 Titan 的所有者适配器。

耦合模式也接受既未安装也未声明任何框架包的普通引导。在这种情况下，守护进程会提供其自身的适配器。

此行为作为所有者能力 `applicationRuntimeResolution: 1` 对外声明，由 `omnitron status --json` 和共享守护进程状态 API 在 `execution.ownerCapabilities` 中报告。较旧的所有者可能会在应用程序重启期间保留 Node 包解析缓存。在相同的绝对引导路径下替换 `node_modules`，可能会使用先前的适配器启动新应用程序。仅更新后端不会更新所有者的解析器。请恢复先前一致的应用程序 SDK，或准备包含应用程序暂停和回滚的合格所有者过渡流程。

对于开发 SDK 更新，请仅暂停受影响的源码监听器和应用程序，执行正常的冻结依赖安装，然后通过 Omnitron 重启这些应用程序以重新构建其入口点。保留其他项目的监听器选择状态。在恢复原始选择之前验证就绪状态。验证测试必须在同一个常驻所有者下演练升级与回滚；在全新 shell 中成功导入并不能覆盖其缓存的解析历史记录。

对于已安装的应用程序，请将每个代码修订版本及其依赖保留在独立的物理目录中。保留项目的注册和状态路径。通过现有所有者验证新启动，重复常规应用程序启动，并测试切回先前的安装。当定时作业启动其自身的解释器时，请单独检查作业命令。常规本地开发栈直接运行其工作树。

## 进程清理器 — `process-janitor.ts` {#process-janitor--process-janitorts}

用于回收以下进程的后台清扫器：

- **孤儿进程** — 其 `AppHandle` 已不存在的子进程（例如守护进程在派生中途被终止）。
- **僵尸进程** — 已退出但退出状态尚未被回收的子进程。

定期运行；绝不会过于激进地终止合法子进程。清理器的存在意味着守护进程重启不会遗留孤立的子进程 PID 泄漏。

## 构建服务 — `build-service.ts` {#build-service--build-servicets}

通过 esbuild 将每个进程入口点预打包到应用程序的 `.omnitron-build/` 目录中，以便守护进程在每次启动时导入单个已编译的 `bootstrap.js`，而不是重新编译源码。这是运行时打包路径；它还驱动用于引导模式热重载的 esbuild 导入图监听器。

> 用于 `omnitron deploy build <app>` 的部署 **tarball** 是一条独立路径：它经过 `ArtifactBuilder`（`src/project/artifact-builder.ts`），运行应用程序的 `pnpm build`，解析工作区依赖，并写入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 会报告产物路径、版本、大小和校验和。

## 重载语义 {#reload-semantics}

在支持的模式下，`omnitron reload <app>` 会触发滚动重载：

- 在**模块工作进程模式**下：`ProcessSupervisor.restartChild()` 会按顺序重启每个已声明的子进程，**在遇到首个子进程失败、标识变更或 30 秒健康检查超时时停止**，而不会继续处理后续子进程。多实例池（`instances > 1`）会在准备就绪替换实例的同时排空旧工作进程；单实例子进程则会先停止再重启，期间存在短暂中断。
- 在**经典模式**（或任何没有监管器的应用程序）下：直接回退到 `restartApp(name)`（先停止后启动 — 不进行并行派生）。

（在 `omnitron reload` 中省略 `<app>` 将调用 `restartAll()`。）

## 监听控制（运维 API） {#watch-control-operator-api}

`OmnitronDaemon` 服务公开以下方法：

| 方法                                      | 效果                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | 开始监听列出的应用程序（若省略则监听全部）→ `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | 停止所有文件监听器                                    |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`，其中每条记录包含 `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 检查、暂停或恢复按应用程序的源码监听并返回回执 |

CLI 通过 `omnitron up` 上的 `--no-watch` 标志隐式提供这些控制能力 — 在运行时，您可以无需重启直接切换。

## 按应用程序的可观测性 {#per-app-observability}

每个已启动的应用程序都会上报以下信号：

- **stdio 日志** → 由守护进程的日志收集服务摄取。
- **进程指标**由守护进程采样。工作进程样本通过经认证的复制发件箱传达到控制器。
- **健康探测** → 由守护进程的健康调度器拉取。
- **就绪 / 关闭** → 派生通道上的 IPC 握手。

编排器会对每个派生进程进行插桩，因此这些信号都是自动采集的 — 除加载 `titan-health` / `titan-metrics` 模块外，应用程序无需显式连接任何逻辑。

## 故障恢复 {#failure-recovery}

| 现象                               | 编排器响应                                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| 子进程以非零状态退出               | 应用重启策略；退避等待；持久化 `restarts++`                   |
| 子进程在就绪握手阶段超时           | 视为启动失败；退避等待；最多重试 `maxRestarts` 次             |
| 容器标识不匹配                     | 暴露错误；将应用程序标记为 `crashed`；不自动重试              |
| TS 编译错误                        | 暴露错误；若处于开发模式，监听器将在下次保存时重新尝试         |
| 未找到引导模块                     | 标记为 `crashed`；暴露来自加载器的错误                         |
| 清理器发现孤儿进程                 | 向孤儿进程发送 `SIGKILL`；记录日志                             |

## 反模式 {#anti-patterns}

- **在经典模式下使用包含大量 `@Module` 的单一庞大引导入口。** 会将所有内容加载到单个进程中。建议改用模块工作进程模式，按关注点拆分为独立进程。
- **直接修改守护进程状态数据库来移除崩溃的应用程序。** 请使用 `omnitron stop project/stack/app` 来处理受影响的应用程序。
- **在生产环境中启用文件监听器。** 这会浪费 CPU，并带来在配置推送时意外触发生产环境热重载的风险。生产生态系统应在栈或应用程序条目上设置 `watch: false`（或使用 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` 启动守护进程）。
- **循环拓扑声明。** 依赖解析器会检测循环并拒绝启动。请重构以打破循环（通常做法是：引入一个双方共同导入的共享接口模块）。
- **在同一个应用程序中混用经典模式和工作进程模式。** 请选择其中一种。编排器可以并行运行这两种模式，但仅限于不同应用程序之间 — 在单个应用程序内部，模式是全局统一的。

## 停止确认 {#stop-acknowledgements}

只有在应用程序的监管器、经典进程组和拓扑池均确认终止后，该应用程序才会被标记为 `stopped`。失败的池会保留其句柄以便恢复。经典启动器使用 Titan 的进程终止辅助工具；仅发送信号或等待超时并不能视为成功停止。

基础设施拆解会报告失败的容器，并保留栈所有权和端口预留，直到移除成功为止。Xec Docker 适配器会将名称解析为不可变的容器 ID，并在移除后验证其是否已不存在。名称被替换、守护进程不可用或请求被拒绝均属于显式失败。

Xec Docker 适配器会保留所请求的停止宽限期，并为传输确认留出时间。如果截止期限届满，则结果未知。在重试或升级处理之前，请按其原始 ID 检查容器。

RPC 服务撤回也是确认的一部分。撤回失败会保留其路由器以供重试，同时进程终止仍继续执行。已销毁的池会拒绝延迟到达的后台派生请求；销毁是终态操作。

所有者会为每个项目/栈存储一个 FULL 持久性级别的 SQLite 栅栏（fence）。它将停止操作绑定到精确的句柄代次和操作标识。自动恢复无法清除刻意执行的停止操作。有关控制器/节点回执、发布前提条件以及剩余分配限制，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — 调用编排器的组件
- [架构](./architecture.md) — 编排器在整体中的位置
- [titan-pm](../titan/modules/pm.mdx) — 编排器所依赖构建的进程管理器
- [服务参考](./services-reference.md) — `OmnitronDaemon.exec` 通过服务路由器路由
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
