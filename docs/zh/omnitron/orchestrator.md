---
sidebar_position: 5
id: "zh/omnitron/orchestrator"
slug: "/zh/docs/omnitron/orchestrator"
title: "编排器"
description: "单应用启动流水线——引导、派生、监听与移交。"
locale: "zh"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "9d558d7902eb47d5"
---

# 编排器 {#orchestrator}

编排器是守护进程针对单个应用的启动流水线。守护进程决定**何时**启动应用；编排器负责**如何**启动——定位引导文件、按需编译 TypeScript、解析依赖关系、派生合适的子进程、装配 DI、在开发模式下挂载文件监听器、监管崩溃并完成干净清理。

对照 `src/orchestrator/` 核验：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 顶层服务
- `app-handle.ts` — 单应用监管状态
- `bootstrap-loader.ts` — 定位并加载 bootstrap.{js,ts}
- `bootstrap-process.ts` — 单应用引导入口（经典模式）
- `module-worker-process.ts` — 单进程入口（工作进程模式）
- `classic-launcher.ts` — 派生经典模式引导进程
- `ts-compiler.ts` — 即时（JIT）TypeScript 编译
- `file-watcher.ts` — 开发模式热重载
- `dependency-resolver.ts` — 基于拓扑的启动顺序解析
- `service-router.ts` — 面向应用的 RPC 路由
- `process-janitor.ts` — 孤儿进程与僵尸进程回收
- `build-service.ts` — 生产构建包 / tarball 打包
:::

## 两种启动模式 {#two-launch-modes}

编排器支持两种截然不同的应用启动形态。模式严格依据 `IEcosystemAppEntry` 声明来选择：设置了 `bootstrap` 的条目以**引导（模块工作进程）模式**运行，而设置了 `script` 的条目以**经典模式**运行。

### 经典模式 {#classic-mode}

单个子进程在独立进程组（detached process group）中直接运行条目的 `script` 文件。该入口点负责创建每一个 `Application`、每一个 `@Module` 以及所有内部子进程管理。

| 特性 | 行为 |
| --- | --- |
| 派生数 | 每个应用 1 个 |
| 内存 | 所有 Titan 模块位于同一进程中 |
| 启动耗时 | 较高——需加载全部内容 |
| 适用场景 | 遗留应用、单体风格服务 |
| 崩溃语义 | 应用级；整个进程终止，由守护进程重启 |

### 模块工作进程模式（新应用默认） {#module-worker-mode-default-for-new-apps}

针对 `defineSystem({processes: [...]})` 中声明的每个 `IProcessEntry` 启动一个子进程。每个子进程**仅**导入该进程对应的模块文件，并直接运行 `Application.create(module)`。

| 特性 | 行为 |
| --- | --- |
| 派生数 | N ——每个 `IProcessEntry` 对应一个（× `instances`） |
| 内存 | 单进程最小化——仅包含该模块使用的内容 |
| 启动耗时 | 单进程更低；总耗时可能相近但可并行化 |
| 适用场景 | 现代多进程应用、工作进程池、隔离需求场景 |
| 崩溃语义 | 进程级；守护进程仅重启失败的进程 |

在 `IEcosystemAppEntry` 上设置 `bootstrap` 可启用模块工作进程模式（配合 `defineSystem` 与 `processes: [...]`），设置 `script` 则启用经典单进程模式。

## 应用句柄 {#app-handle}

`AppHandle` 是编排器内部维护的单应用监管记录，包含以下字段：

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

就绪握手是强制性的——在至少有一个子进程上报就绪之前，守护进程不会将应用视为“运行中”（running）。

## 引导加载器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

加载 `IEcosystemAppEntry.bootstrap` 上明确声明的 `bootstrapPath`。在生产环境中，当 `bootstrapPath` 指向 `/src/<rel>.ts` 且存在对应的 `/dist/<rel>.js` 构建产物时，`bootstrap-loader.ts` 会自动映射到该已编译文件（`toCompiledPath()`）；它不会自动发现未声明的 `<cwd>/dist/bootstrap.js` 或 `<cwd>/src/bootstrap.ts` 文件。

当解析出的文件为 TypeScript 时，它会通过内嵌的 TS 编译器进行处理；当它已经是编译后的 JS 时，则直接执行 `import`。

## TS 编译器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

声明读取器使用 esbuild 编译 TypeScript 引导定义，以便普通 Node 在启动工作进程之前检查最新的拓扑结构。声明读取、工作进程构建和监听重编译共用 `runtime-package-resolution.ts`：

- TypeScript 工作区依赖会连同其相对路径导入、装饰器以及构造函数参数属性一起编译。仅支持 ESM 的包导出（ESM-only package exports）均可正常工作。
- 已编译的 SDK 和注册表包保持外部引用（external），以保留其已安装的模块与 DI 身份标识。每次导入都会保留从其原始包中解析出的依赖，包括某库私有的依赖版本。
- 外部路径相对于**物理输出目录**计算。已注册的项目可能是一个目录符号链接（symlink）；Node 在导入输出文件时会解析该符号链接。如果使用其词法深度（lexical depth），将会生成无效的依赖路径。ESM 路径还会通过 URL 编码保留空格、`#` 和 `%`。

请务必通过已注册路径（包括任何符号链接）而不仅是通过物理检出目录来验证开发技术栈。请验证初次启动、编辑共享库触发监听重编译，以及禁用监听后的全新手动重启。这会检验常驻所有者所使用的相同编译策略。

| 行为 | 触发时机 |
| --- | --- |
| 全新编译 | 每次调用 `compileBootstrap`（跨启动无 mtime 缓存或复用） |
| 编译错误 | 抛出异常——直接暴露给调用方 |
| Source map | 当提供 `onInputs` 时生成外部映射（`sourcemap: 'external'`）；否则为 `false` |
| 输出位置 | 紧邻源文件存放为独占权限 `0o600` 的点文件 `.${name}.<uuid>.omnitron-compiled.mjs`（已被 gitignore），在释放 / 进程退出时取消链接删除——不使用全局缓存目录 |

## 依赖解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

读取各进程的 `topology` 声明（`expose` / `access`）所隐含的拓扑图，并计算出使**提供方（providers）**先于**消费方（consumers）**启动的启动顺序：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

声明了 `topology: { access: ['SomeService'] }` 的进程会等待在 `SomeService` 上声明了 `topology: { expose: true }` 的进程进入就绪状态。系统会在启动时检测循环依赖并作为配置错误进行报告。

## 服务路由器 — `service-router.ts` {#service-router--service-routerts}

在编排器与各个应用进程之间路由 RPC 调用。当守护进程的 `exec({name, service, method, args})` 请求到达时，路由器会：

1. 按应用名称查找 `AppHandle`。
2. 在应用内找到托管所请求服务的进程（通过已发现的服务映射表）。
3. 通过该进程的 Netron 传输通道代理此调用。
4. 返回调用结果。

对于进程池模式（`instances > 1`），路由器通过 PM 进程池的 `execute()` 进行分发，该接口采用二选一幂次方（power-of-two-choices，P2C）策略在实例之间实现负载均衡。

## 文件监听器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在开发模式下（或启用了应用的 `watch` 时），编排器会为每个应用运行一个基于 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）构建的 `FileWatcher`。当文件发生变更时：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

启发式规则：

- **引导模式应用完全跳过 `fs.watch`。** 它们的导入图由 `BuildService`（esbuild `context.watch`）精确监听，后者确切知道哪些文件参与了打包构建——在此之上再对同一目录树运行 `fs.watch` 会产生重复且错峰的重启触发（这是开发模式重启风暴的主要原因）。
- **经典 / 非引导模式应用**使用 `fs.watch` 监听器，在发生变更时经过防抖后调用 `restartApp`。
- 监听目录缺失会以 **error** 级别记录日志（否则热重载会静默失效），而非 warn。
- **先编译后停止与监听事件记录：** 在停止当前服务代次（serving generation）之前，执行所有者会先准备所有进程构建包（或编译经典模式 TypeScript / 对经典模式 JavaScript 执行 Node 语法检查）。构建失败时将保留当前服务的 PID 和监听注册不变，记录结构化的 `SourceWatchReading`（包括 `build.state`、`attempt`、`accepted` 以及经脱敏处理后展示在 `omnitron watch status` 和 Console 中的 `issue`），并在子进程退出时移除其持有的临时编译入口点。

默认防抖时间为 **300 ms**，可通过应用的 `watch` 配置按应用覆盖；编辑器保存操作通常会产生多次事件，因此监听器会将一次突发变更折叠为每个窗口内的单次重启。

## 经典模式启动器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

在独立进程组中直接派生 `entry.script`（通过 esbuild 编译 `.ts`，并以 `tsx` 作为回退方案）并等待其就绪。负责管理：

- 用于日志收集的 stdio 管道。
- 信号转发（`SIGTERM` → 子进程）。
- 通过观察退出码检测崩溃，并在子进程退出时清理其持有的临时编译入口点（文件监听器会忽略这些文件；经典模式的崩溃重启冷却退避定时器由 `OrchestratorService.coolDownTimers` 管理）。

## 模块工作进程入口 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM 工作进程运行时为每个基于模块的拓扑条目（每个 `IProcessEntry` 对应一个）实例化的通用 `@Process` 兼容类。编排器通过 PM 的 `ProcessSupervisor` 来装配这些实例，而不是直接派生此文件。每个工作进程会：

1. 通过 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` + `processName`。
2. 加载引导定义以查找匹配的 `IProcessEntry`。
3. 导入该进程的 `module` 文件。
4. 在模块元数据中发现使用 `@Service` 装饰的提供方。
5. 使用该条目的模块创建 Titan `Application`。
6. 执行生命周期（`onInit` → `onStart`；当声明了 `activation: 'after-ready'` 时，`hooks.prepare(app, signal)` 会返回一个 `PreparedOperation`，所有者会在调用 `claim` 之前以及调用 `activate` 之前再次校验所有工作进程和探针，并在销毁提供方之前排空已准备的工作）。
7. 通过 Netron RPC 暴露服务的方法并上报就绪。

一项关键不变量是：子进程仅导入 `IProcessEntry.module` 中声明的**单个模块文件**——而非整个引导文件——因此拥有 10 个进程的应用会加载 10 个互不重叠的代码子集。

## Titan 身份标识与已安装应用路径 {#titan-identity-and-installed-application-paths}

应用及其引导适配器必须解析到同一个物理 Titan 安装。同一版本的两份副本会导出不同的 `Container` 类。如果依赖注入报告身份标识不匹配，请在启动诊断中检查这两个路径，并恢复应用的冻结安装。

耦合（coupled）模式和常驻（resident）模式的守护进程都会从应用当前的依赖中解析适配器。每个应用代次（generation）都会运行一次全新的读取器，因此单进程和池工作进程会共享所选的适配器。损坏的适配器或不同的 Titan 安装会阻止启动。当仅安装了 Titan 时，应用可以使用解析到同一个 Titan 的所有者适配器。

耦合模式也接受既未安装也未声明任何框架包的纯引导（plain bootstrap）文件。在这种情况下，守护进程会提供其自身的适配器。

该行为通过所有者能力 `applicationRuntimeResolution: 1` 对外声明，并在 `omnitron status --json` 及共享守护进程状态 API 的 `execution.ownerCapabilities` 中报告。较旧的所有者可能会在应用重启期间保留 Node 包的解析缓存。此时在相同的绝对引导路径下替换 `node_modules`，可能会用旧版适配器来启动新应用。仅更新后端并不会更新所有者的解析器。请恢复之前一致的应用 SDK，或准备好经过验证的所有者过渡方案，包含应用暂停与回滚措施。

对于开发环境的 SDK 更新，仅暂停受影响的源码监听器和应用，执行常规的冻结依赖安装，然后通过 Omnitron 重启这些应用以重新构建其入口点。请保留其他项目的监听器选择状态，并在恢复原有选择之前验证就绪状态。验证测试必须在同一个常驻所有者下演练升级与回滚；在新 Shell 中成功导入并不能覆盖其缓存的解析历史。

对于已安装的应用，请将每个代码修订版及其依赖保存在独立的物理目录中。保留项目的注册路径和状态路径。通过现有所有者验证新版本的启动，重复执行常规应用启动，并测试回退到之前的安装。当定时任务自行启动解释器时，需单独检查任务命令。常规的本地开发栈直接运行其工作树。

## 进程清理器 — `process-janitor.ts` {#process-janitor--process-janitorts}

后台扫描程序，用于回收：

- **孤儿进程（Orphans）** —— 其 `AppHandle` 已不再存在的子进程（例如，守护进程在派生中途被终止）。
- **僵尸进程（Zombies）** —— 已退出但尚未回收退出状态的子进程。

它会定期运行，且策略足够温和，绝不会误杀合法的子进程。清理器的存在意味着守护进程重启后不会遗留孤儿子进程 PID 泄漏。

## 构建服务 — `build-service.ts` {#build-service--build-servicets}

通过 esbuild 将每个进程入口点预打包到应用的 `.omnitron-build/` 目录中，使守护进程在每次启动时只需导入单个已编译的 `bootstrap.js`，而无需重新编译源码。这是运行时打包路径；它同时也驱动用于引导模式（bootstrap-mode）热重载的 esbuild 导入图监听器。

> 用于 `omnitron deploy build <app>` 的部署 **压缩包（tarball）** 走的是另一条路径：它通过 `ArtifactBuilder`（`src/project/artifact-builder.ts`）运行应用的 `pnpm build`、解析工作区依赖，并写入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 会报告产物的路径、版本、大小和校验和。

## 重载语义 {#reload-semantics}

`omnitron reload <app>` 会在支持的模式下触发滚动重载：

- 在 **module-worker 模式**下：`ProcessSupervisor.restartChild()` 会按顺序重启每个声明的子进程，**一旦遇到首个子进程失败、身份变更或 30 秒健康检查超时即会停止**，而不会继续重启后续子进程。多实例池（`instances > 1`）会在准备就绪替换实例的同时排空现有工作进程；单实例子进程则会先停止再重启，期间存在短暂中断。
- 在 **classic 模式**（或任何没有监督器的应用）下：直接回退到 `restartApp(name)`（先停止后启动 —— 不进行并行派生）。

（在 `omnitron reload` 中省略 `<app>` 会调用 `restartAll()`。）

## 监听控制（运维 API） {#watch-control-operator-api}

`OmnitronDaemon` 服务暴露以下方法：

| 方法 | 作用 |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})` | 开始监听列出的应用（若省略则监听全部） → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | 停止所有文件监听器 |
| `getWatchStatus()` | `{ enabled, watching, reason?, apps: WatchedApplication[] }`，其中每条记录包含 `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 检查、暂停或恢复单个应用的源码监听，并返回回执 |

CLI 通过 `omnitron up` 上的 `--no-watch` 标志隐式暴露了这些能力 —— 在运行时，你无需重启即可切换开关。

## 单应用可观测性 {#per-app-observability}

每个已启动的应用都会上报：

- **stdio 日志** → 由守护进程的日志收集器服务摄取。
- **进程指标**由守护进程采样。工作节点的样本通过经过身份验证的复制发件箱（replication outbox）送达控制器。
- **健康探针** → 由守护进程的健康调度器拉取。
- **就绪 / 关闭** → 通过派生（fork）通道进行的 IPC 握手。

编排器会对每次派生进程进行插桩，因此这些信号都是自动采集的 —— 除了加载 `titan-health` / `titan-metrics` 模块之外，应用无需显式接入任何逻辑。

## 故障恢复 {#failure-recovery}

| 现象 | 编排器响应 |
| ---------------------------------- | -------------------------------------------------------------- |
| 子进程以非零状态退出 | 应用重启策略；退避等待；持久化 `restarts++` |
| 子进程就绪握手超时 | 视为启动失败；退避等待；最多重试 `maxRestarts` 次 |
| 容器身份标识不匹配 | 向上抛出错误；将应用标记为 `crashed`；不自动重试 |
| TS 编译错误 | 向上抛出错误；若为开发模式，监听器会在下次保存时重新尝试 |
| 未找到引导模块 | 标记为 `crashed`；向上抛出加载器的错误 |
| 清理器发现孤儿进程 | 向孤儿进程发送 `SIGKILL`；记录日志 |

## 反模式 {#anti-patterns}

- **在 classic 模式下使用包含大量 `@Module` 的单一巨型引导文件。**
  这会在单个进程中加载所有内容。建议优先使用 module-worker 模式，按关注点拆分进程。
- **直接篡改守护进程状态数据库来移除崩溃的应用。** 请使用 `omnitron stop project/stack/app` 来处理受影响的应用。
- **在生产环境启用文件监听器。** 这会浪费 CPU，并存在在推送配置时意外触发生产环境热重载的风险。生产环境的生态系统配置应在栈或应用条目上设置 `watch: false`（或使用 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` 启动守护进程）。
- **循环拓扑声明。** 依赖解析器会检测到环路并拒绝启动。请重构以打破循环（通常做法是引入一个供双方共同导入的共享接口模块）。
- **在同一个应用中混用 classic 模式和 worker 模式。** 请二选一。编排器可以并行运行这两种模式，但仅限于跨应用层面 —— 在单个应用内部，模式是全局统一的。

## 停止确认 {#stop-acknowledgements}

只有在其监督器、classic 进程组和拓扑池均确认终止后，应用才会被标记为 `stopped`。失败的池会保留其句柄以便恢复。classic 启动器使用 Titan 的进程终止辅助工具；仅发送信号或等待超时都不能算作成功停止。

基础设施拆解会报告失败的容器，并保留栈所有权和端口预留，直到移除成功为止。Xec Docker 适配器会将名称解析为不可变的容器 ID，并在移除后验证其是否已不存在。名称被替换、守护进程不可用或请求被拒绝都属于明确失败。

Xec Docker 适配器会保留所请求的停止宽限期（grace period），并为传输确认预留时间。如果超过截止时间，则结果处于未知状态。在重试或升级处理之前，请按其原始 ID 检查该容器。

RPC 服务注销也是确认流程的一部分。注销失败时会保留其路由器以供重试，同时进程终止仍会继续执行。已销毁的池会拒绝迟到的后台派生请求；销毁操作是终态且不可逆的。

所有者会为每个 project/stack 存储一个 FULL 持久性级别的 SQLite 围栏（fence）。它将停止操作绑定到精确的句柄代次（handle generations）和操作标识上。自动恢复无法清除刻意执行的停止操作。有关控制器/节点回执、发布前提条件以及剩余分配限制，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) —— 调用编排器的组件
- [架构](./architecture.md) —— 编排器所处的位置
- [titan-pm](../titan/modules/pm.mdx) —— 编排器所基于的进程管理器
- [服务参考](./services-reference.md) —— `OmnitronDaemon.exec` 通过服务路由器进行路由
- [CLI](./cli.md) —— `start`、`stop`、`reload`、`restart`、`scale`
