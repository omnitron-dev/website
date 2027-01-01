---
sidebar_position: 5
id: "zh/omnitron/orchestrator"
slug: "/zh/docs/omnitron/orchestrator"
title: "编排器"
description: "按应用执行的启动流水线——引导加载、派生进程、文件监听与状态移交。"
locale: "zh"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "08c870760fea48af"
---

# 编排器 {#orchestrator}

编排器是守护进程中负责按应用执行启动的流水线。守护进程决定**何时**启动应用，而编排器负责**如何**启动——定位引导文件、按需编译 TypeScript、解析依赖、派生合适的子进程、连接依赖注入（DI）、在开发模式下挂载文件监听器、监管崩溃并在退出时干净地清理资源。

基于 `src/orchestrator/` 验证：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 顶层服务
- `app-handle.ts` — 按应用维护的监管状态
- `bootstrap-loader.ts` — 定位并加载 bootstrap.{js,ts}
- `bootstrap-process.ts` — 按应用运行的引导入口（经典模式）
- `module-worker-process.ts` — 按进程运行的入口（工作进程模式）
- `classic-launcher.ts` — 派生经典模式的引导进程
- `ts-compiler.ts` — 即时（JIT）TypeScript 编译
- `file-watcher.ts` — 开发模式下的热重载
- `dependency-resolver.ts` — 按拓扑计算启动顺序
- `service-router.ts` — 路由至应用的 RPC 请求
- `process-janitor.ts` — 孤儿进程与僵尸进程回收
- `build-service.ts` — 生产环境打包 / tarball 归档
:::

## 两种启动模式 {#two-launch-modes}

编排器支持两种截然不同的应用启动形态。模式严格依据 `IEcosystemAppEntry` 声明来选择：配置了 `bootstrap` 的条目以**引导（模块工作进程）模式**运行，而配置了 `script` 的条目以**经典模式**运行。

### 经典模式 {#classic-mode}

单个子进程会在独立的分离进程组中直接运行条目的 `script` 文件。该入口文件负责创建所有 `Application`、所有 `@Module` 以及任何内部子进程管理逻辑。

| 特性 | 行为 |
| --- | --- |
| 派生进程数 | 每个应用 1 个 |
| 内存占用 | 所有 Titan 模块共处同一进程 |
| 启动耗时 | 较高——需一次性加载全部内容 |
| 适用场景 | 遗留应用、单体式服务 |
| 崩溃语义 | 应用级；整个进程退出，由守护进程重启 |

### 模块工作进程模式（新应用默认） {#module-worker-mode-default-for-new-apps}

为 `defineSystem({processes: [...]})` 中声明的每个 `IProcessEntry` 分别启动一个子进程。每个子进程**仅**导入该进程对应的模块文件，并直接运行 `Application.create(module)`。

| 特性 | 行为 |
| --- | --- |
| 派生进程数 | N——每个 `IProcessEntry` 对应一个（× `instances`） |
| 内存占用 | 单进程最小化——仅加载该模块所需部分 |
| 启动耗时 | 单进程更低；总耗时相近但可并行启动 |
| 适用场景 | 现代多进程应用、工作进程池、有隔离需求的场景 |
| 崩溃语义 | 进程级；守护进程仅重启失败的单个进程 |

在 `IEcosystemAppEntry` 上设置 `bootstrap` 即启用模块工作进程模式（搭配带有 `processes: [...]` 的 `defineSystem`），设置 `script` 则启用经典单进程模式。

## 应用句柄 {#app-handle}

`AppHandle` 是编排器内部按应用维护的监管记录，包含以下内容：

```typescript
class AppHandle {
  readonly entry:      IEcosystemAppEntry;
  readonly mode:       'classic' | 'bootstrap';
  get name():          string;        // entry.name
  // Classic mode only — raw ChildProcess
  childProcess:        ChildProcess | null;
  // Bootstrap mode — PM ProcessSupervisor + per-process workers
  supervisor:          ProcessSupervisor | null;
  // Timer for classic-mode crash restart backoff (cleared on explicit stop)
  crashRestartTimer:   ReturnType<typeof setTimeout> | null;
  // Restart accounting
  restarts:            number;
  // Persisted to the daemon state store
  status: 'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
}
```

每个应用对应一个 `AppHandle`。该句柄在重启后依然保留；每次重新启动时仅替换其中的 `childProcess` / `supervisor` 引用。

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

就绪握手是强制性的——在至少有一个子进程上报就绪之前，守护进程不会将应用视为“运行中（running）”。

## 引导加载器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

加载在 `IEcosystemAppEntry.bootstrap` 上显式声明的 `bootstrapPath`。在生产环境中，当 `bootstrapPath` 指向 `/src/<rel>.ts` 且对应的构建产物 `/dist/<rel>.js` 存在时，`bootstrap-loader.ts` 会自动映射到该已编译文件（`toCompiledPath()`）；它不会自动发现未声明的 `<cwd>/dist/bootstrap.js` 或 `<cwd>/src/bootstrap.ts` 文件。

当解析出的文件是 TypeScript 时，会交由内置 TS 编译器处理；当文件已经是编译后的 JS 时，则直接执行 `import`。

## TS 编译器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

声明读取器使用 esbuild 编译 TypeScript 引导定义，从而让普通 Node 进程在启动工作进程之前即可检查最新的拓扑结构。声明读取、工作进程构建以及监听触发的重建共用 `runtime-package-resolution.ts`：

- TypeScript 工作区依赖会连同其相对路径导入、装饰器以及构造函数参数属性一并编译。仅支持 ESM 的包导出均可正常工作。
- 已编译的 SDK 和仓库包保持外部引用（external），以保留其已安装模块和依赖注入（DI）的身份标识。每次导入都会保留原包所解析选定的依赖，包括某个库自身的私有依赖版本。
- 外部路径均相对于**物理输出目录**计算。已注册的项目可能是一个目录符号链接；Node 在导入产物时会解析该符号链接。如果使用词法路径深度，会导致生成无效的依赖路径。ESM 路径还会通过 URL 编码保留空格、`#` 和 `%`。

验证开发栈时，请通过其已注册路径（包括任何符号链接）进行，而不要仅通过物理检出目录验证。需验证首次启动、修改共享库后触发监听重建，以及禁用监听后的全新手动重启。这样可以确保验证常驻所有者所使用的同一套编译策略。

> 该模块已标记为 `@deprecated`——由预先打包每个入口点的 `BuildService` 取代。保留该模块仅用于引导加载器的回退路径以及经典启动器的兼容性。

| 行为 | 触发时机 |
| --- | --- |
| 全新编译 | 冷启动；缓存未命中（按源文件 `mtime` 判断） |
| 复用缓存产物 | 自上次编译以来源文件 `mtime` 未发生变化 |
| 编译错误 | 直接抛出——暴露给调用方 |
| Source map | 不生成（`sourcemap: false`） |
| 输出位置 | 紧邻源文件生成 `<name>.omnitron-compiled.mjs`（已被 gitignore 忽略），在守护进程路径中导入后会立即解除链接（unlink）——不使用全局缓存目录 |

## 依赖解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

读取各进程 `topology` 声明（`expose` / `access`）所隐含的拓扑图，并计算启动顺序，使**服务提供方**先于**消费方**启动：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

声明了 `topology: { access: ['SomeService'] }` 的进程，会等待在 `SomeService` 上声明了 `topology: { expose: true }` 的进程进入就绪状态。若存在循环依赖，会在启动时被检测并作为配置错误上报。

## 服务路由器 — `service-router.ts` {#service-router--service-routerts}

负责在编排器与各个应用进程之间路由 RPC 调用。当守护进程收到 `exec({name, service, method, args})` 请求时，路由器会执行以下操作：

1. 按应用名称查找 `AppHandle`。
2. 在应用内查找托管所请求服务的进程（通过已发现的服务映射表）。
3. 通过该进程的 Netron 传输通道代理此调用。
4. 返回调用结果。

对于进程池模式（`instances > 1`），路由器会通过进程管理器（PM）进程池的 `execute()` 进行分发，后者采用“二选一随机负载均衡（power-of-two-choices, P2C）”策略在各实例间均衡负载。

## 文件监听器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在开发模式下（或启用了应用的 `watch` 时），编排器会为每个应用运行一个基于 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）构建的 `FileWatcher`。当文件发生变更时：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

策略规则：

- **引导模式应用完全跳过 `fs.watch`。** 它们的导入依赖图由 `BuildService`（esbuild `context.watch`）精确监听，后者确切知道哪些文件会进入打包产物——如果在此之上再对同一目录树运行 `fs.watch`，会产生重复且错峰的重启触发（这是导致开发模式下重启风暴的主要原因）。
- **经典模式 / 非引导模式应用**会挂载 `fs.watch` 监听器，在文件变更后经防抖处理再调用 `restartApp`。
- 若监听目录缺失，会以 **error** 级别（而非 warn）记录日志（否则热重载会静默失效）。
- **先编译后停止与监听异常记录：** 在停止当前提供服务的代际（generation）之前，执行所有者会先准备所有进程包（或编译经典模式 TypeScript / 对经典模式 JavaScript 执行 Node 语法检查）。构建失败时会保持当前服务 PID 与监听注册不变，记录结构化的 `SourceWatchReading`（包含 `build.state`、`attempt`、`accepted` 以及经脱敏处理的 `issue`，可通过 `omnitron watch status` 和控制台查看），并在子进程退出时清理其持有的临时编译入口文件。

默认防抖时间为 **300 ms**，可通过各应用的 `watch` 配置进行覆盖；由于编辑器保存操作常常会触发多个文件系统事件，监听器会将短时间内的突发事件合并为每个时间窗口内的单次重启。

## 经典启动器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

在独立的分离进程组中直接派生 `entry.script`（通过 esbuild 编译 `.ts`，并以 `tsx` 作为回退方案）并等待其就绪。它负责管理：

- 用于日志收集的标准输入输出（stdio）管道。
- 信号转发（`SIGTERM` → 子进程）。
- 通过监听退出码进行崩溃检测，并在子进程退出时清理其持有的临时编译入口文件（该清理操作会被文件监听器忽略）。
- 按应用维护的崩溃重启退避定时器。

## 模块工作进程入口 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM 工作进程运行时为每个基于模块的拓扑条目（每个 `IProcessEntry` 对应一个）实例化的通用 `@Process` 兼容类。编排器通过 PM 的 `ProcessSupervisor` 来连接这些工作进程，而非直接派生该文件。每个工作进程执行以下步骤：

1. 通过 `init(bootstrapPath, processName)` 接收自身的 `bootstrapPath` 和 `processName`。
2. 加载引导定义，查找匹配的 `IProcessEntry`。
3. 导入该进程的 `module` 文件。
4. 在模块元数据中发现带有 `@Service` 装饰器的提供者。
5. 使用该条目的模块创建 Titan `Application`。
6. 运行生命周期（`onInit` → `onStart`；当声明了 `activation: 'after-ready'` 时，`hooks.prepare(app, signal)` 会返回一个 `PreparedOperation`，所有者在调用 `claim` 之前以及再次在 `activate` 之前都会验证所有工作进程与探针，并在销毁提供者之前排空已准备好的工作）。
7. 通过 Netron RPC 暴露服务方法并上报就绪。

一个关键不变量：子进程仅导入 `IProcessEntry.module` 中声明的**单个模块文件**，而不是整个引导文件——因此拥有 10 个进程的应用会各自加载 10 个互不相交的代码子集。

## Titan 身份与已安装应用路径 {#titan-identity-and-installed-application-paths}

应用及其引导适配器必须解析到同一个物理 Titan 安装目录。同一版本的两份副本会导出不同的 `Container` 类。如果依赖注入报告身份不匹配，请检查启动诊断中的两个路径并恢复应用的冻结安装。

耦合模式和常驻模式的守护进程都会从应用当前的依赖中解析适配器。每代应用都会运行一次全新的读取器，因此单进程和进程池工作进程会共享所选的适配器。损坏的适配器或不同的 Titan 安装会阻止启动。当仅安装了 Titan 时，应用可以使用能够解析同一 Titan 的所有者（owner）适配器。

耦合模式也接受既未安装也未声明任何框架包的纯引导（plain bootstrap）。在这种情况下，守护进程会提供其自身的适配器。

此行为通过所有者能力 `applicationRuntimeResolution: 1` 声明，由 `omnitron status --json` 和共享守护进程状态 API 中的 `execution.ownerCapabilities` 字段报告。较旧的所有者可能会在应用重启之间保留 Node 包解析缓存。此时若在同一绝对引导路径下替换 `node_modules`，可能会用旧适配器启动新应用。仅更新后端不会更新所有者的解析器。请恢复先前一致的应用 SDK，或准备好带有应用暂停和回滚机制的合格所有者迁移方案。

对于开发环境的 SDK 更新，请仅暂停受影响的源码监听器（source watcher）和应用，执行正常的冻结依赖安装，然后通过 Omnitron 重启这些应用以重新构建其入口点。保留其他项目的监听器选择配置。在恢复原有选择之前，请先验证就绪状态。验证测试必须在同一个常驻所有者下演练升级与回滚；在新 shell 中成功导入并不能覆盖其缓存的解析历史。

对于已安装的应用，请将每个代码修订版本及其依赖保留在独立的物理目录中。保留项目的注册路径和状态路径。通过现有所有者验证新版本的启动，重复执行常规应用启动，并测试切回上一个安装版本。当定时任务启动其自身解释器时，请单独检查任务命令。常规本地开发栈直接运行其工作树。

## 进程清理器 — `process-janitor.ts` {#process-janitor--process-janitorts}

在后台定期扫描并回收以下进程：

- **孤儿进程（Orphans）** — 对应的 `AppHandle` 已不再存在的子进程（例如，守护进程在派生子进程中途被终止）。
- **僵尸进程（Zombies）** — 已退出但退出状态尚未被回收的子进程。

该清理器会定期运行；其策略足够克制，绝不会误杀合法的子进程。进程清理器的存在确保了守护进程重启后不会遗留泄漏的孤儿子进程 PID。

## 构建服务 — `build-service.ts` {#build-service--build-servicets}

通过 esbuild 将每个进程入口点预打包到应用的 `.omnitron-build/` 目录中，使守护进程在每次启动时直接导入单个已编译的 `bootstrap.js`，而无需重新编译源码。这是运行时的打包路径；它同时驱动着用于引导模式热重载的 esbuild 导入图监听器。

> `omnitron deploy build <app>` 使用的部署 **tarball** 走的是另一条路径：它通过 `ArtifactBuilder`（`src/project/artifact-builder.ts`）运行应用的 `pnpm build`，解析工作区依赖，并写入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 会输出产物的路径、版本、大小和校验和。

## 重载语义 {#reload-semantics}

在支持的模式下，`omnitron reload <app>` 会触发滚动重载：

- 在 **module-worker 模式**下：`ProcessSupervisor.restartChild()` 会按顺序重启每个已声明的子进程，**一旦遇到首个子进程失败、身份变更或 30 秒健康检查超时即停止**，而不会继续重启后续子进程。多实例进程池（`instances > 1`）会在准备就绪替换进程的同时排空现有工作进程；单实例子进程则会先停止再重启，期间存在短暂间隔。
- 在 **classic 模式**（或任何没有监督器的应用）下：直接回退到 `restartApp(name)`（先停止再启动——不执行并行派生）。

（在 `omnitron reload` 中省略 `<app>` 将调用 `restartAll()`。）

## 监听控制（运维 API） {#watch-control-operator-api}

`OmnitronDaemon` 服务暴露以下方法：

| 方法                                      | 作用                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | 开始监听列出的应用（省略则监听全部）→ `{ watching: WatchedApplication[] }` |
| `disableWatch()`                          | 停止所有文件监听器                                    |
| `getWatchStatus()`                        | `{ enabled, watching, reason?, apps: WatchedApplication[] }`，其中每项包含 `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 检查、暂停或恢复单个应用的源码监听并返回回执          |

CLI 通过 `omnitron up` 的 `--no-watch` 标志隐式暴露这些能力——在运行时无需重启即可切换监听状态。

## 单应用可观测性 {#per-app-observability}

每个已启动的应用都会上报：

- **stdio 日志** → 由守护进程的日志收集服务摄取。
- **进程指标** → 由守护进程采样。工作节点的采样通过经过身份验证的复制发件箱（replication outbox）送达控制器。
- **健康探针** → 由守护进程的健康检查调度器拉取。
- **就绪 / 关闭** → 通过 fork 通道进行 IPC 握手。

编排器会对每次派生进程进行插桩，使这些信号自动采集——除了加载 `titan-health` / `titan-metrics` 模块外，应用无需显式编写任何接入代码。

## 故障恢复 {#failure-recovery}

| 现象                               | 编排器响应                                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| 子进程以非零状态码退出             | 应用重启策略；退避等待；持久化 `restarts++`                    |
| 子进程就绪握手超时                 | 视为启动失败；退避等待；最多重试 `maxRestarts` 次              |
| 容器身份不匹配                     | 抛出错误；将应用标记为 `crashed`；不自动重试                   |
| TS 编译错误                        | 抛出错误；若为开发模式，监听器将在下次保存时重新尝试           |
| 未找到引导模块                     | 标记为 `crashed`；抛出加载器返回的错误                         |
| 清理器发现孤儿进程                 | 向孤儿进程发送 `SIGKILL`；记录日志                             |

## 反模式 {#anti-patterns}

- **在 classic 模式下使用包含大量 `@Module` 的单一庞大引导文件。**
  这会将所有内容加载到单个进程中。建议优先使用 module-worker 模式，按关注点拆分进程。
- **直接篡改守护进程状态数据库来移除崩溃的应用。** 请使用 `omnitron stop project/stack/app` 来处理受影响的应用。
- **在生产环境中启用文件监听器。** 这不仅浪费 CPU，还存在在推送配置时意外触发生产环境热重载的风险。生产环境应在栈或应用条目上设置 `watch: false`（或使用 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` 启动守护进程）。
- **循环拓扑声明。** 依赖解析器会检测到循环并拒绝启动。请重构以打破循环（通常做法是引入一个双方共同导入的共享接口模块）。
- **在同一个应用中混用 classic 模式和 worker 模式。** 请二选一。编排器可以并行运行这两种模式，但仅限于跨应用之间——在单个应用内部，运行模式是全局统一的。

## 停止确认 {#stop-acknowledgements}

只有在其监督器、classic 进程组以及拓扑进程池均确认终止后，应用才会被标记为 `stopped`。失败的进程池会保留其句柄以便恢复。classic 启动器使用 Titan 的进程终止辅助工具；仅仅发送信号或等待超时不能算作成功的停止。

基础设施销毁会报告移除失败的容器，并保留栈所有权和端口预留，直至移除成功。Xec Docker 适配器会将名称解析为不可变的容器 ID，并在移除后验证其是否已不存在。名称被替换、守护进程不可用或请求被拒绝都会被视为明确的失败。

Xec Docker 适配器会保留所请求的停止宽限期（grace period），并为传输确认留出时间。如果超过截止时间，则结果未知。在重试或升级处理之前，请先通过其原始 ID 检查该容器。

RPC 服务注销也是停止确认的一部分。注销失败时会保留其路由器以便重试，同时进程终止仍会继续执行。已销毁的进程池会拒绝迟到的后台派生请求；销毁操作是不可逆的终态。

所有者会为每个项目/栈存储一个 FULL 持久性级别的 SQLite 围栏（fence）。它将停止操作绑定到精确的句柄代次与操作身份上。自动恢复无法清除有意执行的停止操作。有关控制器/节点回执、发布前提条件以及剩余分配限制的详细信息，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — 编排器的调用方
- [架构](./architecture.md) — 编排器在整体架构中的位置
- [titan-pm](../titan/modules/pm.mdx) — 编排器所基于的进程管理器
- [服务参考](./services-reference.md) — `OmnitronDaemon.exec` 通过服务路由器进行路由
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
