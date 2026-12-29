---
sidebar_position: 5
id: "zh/omnitron/orchestrator"
slug: "/zh/docs/omnitron/orchestrator"
title: "编排器"
description: "单应用启动管线——引导加载、派生进程、文件监听与控制权移交。"
locale: "zh"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "e9d493c3a569ace8"
---

# 编排器 {#orchestrator}

编排器是守护进程的单应用启动管线。守护进程决定**何时**启动应用；编排器负责**如何**启动——定位引导文件、按需编译 TypeScript、解析依赖关系、派生合适的子进程、完成依赖注入接线、在开发模式下挂载文件监听器、监控崩溃并在退出时干净地清理资源。

对照 `src/orchestrator/` 验证：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 顶层服务
- `app-handle.ts` — 单应用监控状态
- `bootstrap-loader.ts` — 定位并加载 `bootstrap.{js,ts}`
- `bootstrap-process.ts` — 单应用引导入口（经典模式）
- `module-worker-process.ts` — 单进程入口（工作进程模式）
- `classic-launcher.ts` — 派生经典模式引导进程
- `ts-compiler.ts` — TypeScript 即时编译
- `file-watcher.ts` — 开发模式热重载
- `dependency-resolver.ts` — 按拓扑计算启动顺序
- `service-router.ts` — 面向应用的 RPC 路由
- `process-janitor.ts` — 孤儿进程与僵尸进程清理
- `build-service.ts` — 生产环境打包 / 归档包生成
:::

## 两种启动模式 {#two-launch-modes}

编排器支持两种截然不同的应用启动形态。模式严格依据 `IEcosystemAppEntry` 声明选择：配置了 `bootstrap` 的条目以**引导（模块工作进程）模式**运行，而配置了 `script` 的条目以**经典模式**运行。

### 经典模式 {#classic-mode}

单个子进程直接在独立进程组中运行条目的 `script` 文件。该入口负责创建每一个 `Application`、每一个 `@Module` 以及内部的所有子进程管理逻辑。

| 特性 | 行为 |
| --- | --- |
| 派生进程数 | 每个应用 1 个 |
| 内存占用 | 所有 Titan 模块共处同一进程 |
| 启动耗时 | 较高——加载全部内容 |
| 适用场景 | 遗留应用、单体风格服务 |
| 崩溃语义 | 应用级；整个进程终止，由守护进程整体重启 |

### 模块工作进程模式（新应用默认） {#module-worker-mode-default-for-new-apps}

`defineSystem({processes: [...]})` 中声明的每个 `IProcessEntry` 对应一个子进程。每个子进程**仅**导入该进程的模块文件，并直接运行 `Application.create(module)`。

| 特性 | 行为 |
| --- | --- |
| 派生进程数 | N 个——每个 `IProcessEntry` 对应一个（× `instances`） |
| 内存占用 | 单进程最小化——仅包含该模块使用的内容 |
| 启动耗时 | 单进程更低；总耗时相近但可并行启动 |
| 适用场景 | 现代多进程应用、工作进程池、有隔离需求的场景 |
| 崩溃语义 | 进程级；守护进程仅重启发生故障的进程 |

在 `IEcosystemAppEntry` 上设置 `bootstrap` 即启用模块工作进程模式（`defineSystem` 配合 `processes: [...]`），设置 `script` 则启用经典单进程模式。

## 应用句柄 {#app-handle}

`AppHandle` 是编排器内部为每个应用维护的监控记录，包含以下字段：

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

每个应用对应一个 `AppHandle`。该句柄在应用重启期间保持不变；每次重新启动时仅替换其中的 `childProcess` / `supervisor` 引用。

## 启动管线 {#launch-pipeline}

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

就绪握手是强制要求——在至少有一个子进程上报就绪之前，守护进程不会将该应用视为“运行中”。

## 引导加载器——`bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

加载 `IEcosystemAppEntry.bootstrap` 上显式声明的 `bootstrapPath`。在生产环境中，当 `bootstrapPath` 指向 `/src/<rel>.ts` 且对应的 `/dist/<rel>.js` 构建产物存在时，`bootstrap-loader.ts` 会自动映射到该已编译文件（`toCompiledPath()`）；它不会自动发现未声明的 `<cwd>/dist/bootstrap.js` 或 `<cwd>/src/bootstrap.ts` 文件。

当解析出的文件为 TypeScript 时，加载器会将其路由到内置 TS 编译器；当文件已是编译后的 JS 时，则直接执行 `import`。

## TS 编译器——`ts-compiler.ts` {#ts-compiler--ts-compilerts}

声明读取器使用 esbuild 编译 TypeScript 引导定义，使原生 Node 能在启动工作进程之前检查最新的拓扑结构。声明读取、工作进程构建以及监听重建共用 `runtime-package-resolution.ts`：

- TypeScript 工作区依赖会连同其相对导入、装饰器及构造函数参数属性一起编译，且兼容仅提供 ESM 导出的包。
- 已编译的 SDK 和注册表包保持 external（不打入产物），以保留其已安装模块与 DI 身份。每个导入都会保留其从原包中解析出的依赖，包括库自身的私有依赖版本。
- 外部路径相对于**物理输出目录**计算。已注册的项目可能是一个目录符号链接，Node 在导入输出文件时会解析该符号链接；若使用逻辑路径深度，将会生成无效的依赖路径。ESM 路径还会通过 URL 编码保留空格、`#` 和 `%`。

验证开发栈时，请通过其已注册路径（包括任何符号链接）进行验证，而不仅限于物理检出目录。应验证初始启动、修改共享库后触发的监听重建，以及关闭监听后的全新手动重启——这会检验与常驻宿主相同的编译策略。

> 该模块已标记为 `@deprecated`——由预打包所有入口点的 `BuildService` 取代。保留它是为了向 `bootstrap-loader` 提供回退能力并兼容 `classic-launcher`。

| 行为 | 触发条件 |
| --- | --- |
| 重新编译 | 冷启动；缓存未命中（按源文件 mtime 判断） |
| 复用缓存输出 | 自上次编译以来源文件 `mtime` 未发生变化 |
| 编译错误 | 直接抛出——向上层调用方暴露 |
| Source map | 不生成（`sourcemap: false`） |
| 输出位置 | 紧邻源文件生成为 `<name>.omnitron-compiled.mjs`（已加入 gitignore），在守护进程路径导入后立即取消链接——不使用全局缓存目录 |

## 依赖解析器——`dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

读取每个进程的 `topology` 声明（`expose` / `access`）所隐含的拓扑图，并计算出保证**提供方**先于**消费方**启动的顺序：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

声明了 `topology: { access: ['SomeService'] }` 的进程，会等待在 `SomeService` 上声明 `topology: { expose: true }` 的进程进入就绪状态。若存在循环依赖，将在启动时被检测到并作为配置错误上报。

## 服务路由器——`service-router.ts` {#service-router--service-routerts}

负责在编排器与各个应用进程之间路由 RPC 调用。当守护进程的 `exec({name, service, method, args})` 请求到达时，路由器会：

1. 按应用名称查找 `AppHandle`。
2. 在该应用内查找托管目标服务的进程（通过已发现的服务映射表）。
3. 通过该进程的 Netron 传输通道代理此次调用。
4. 返回执行结果。

在进程池模式（`instances > 1`）下，路由器通过 PM 进程池的 `execute()` 分发请求，该进程池采用二选一（power-of-two-choices，P2C）策略在多个实例间进行负载均衡。

## 文件监听器——`file-watcher.ts` {#file-watcher--file-watcherts}

在开发模式（或应用启用了 `watch`）下，编排器会为每个应用运行一个基于 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）构建的 `FileWatcher`。当文件发生变更时：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

启发式策略如下：

- **引导模式应用完全跳过 `fs.watch`。** 它们的导入图由 `BuildService`（esbuild `context.watch`）精确监听，后者确切知道哪些文件参与了打包；在此之上再对同一目录树运行 `fs.watch` 会产生重复且错峰的重启触发（这是开发模式重启风暴的主要原因）。
- **经典 / 非引导模式应用** 使用 `fs.watch` 监听器，在发生变更后经过防抖延迟调用 `restartApp`。
- 缺失监听目录会以 **error** 级别记录日志（否则热重载会静默失效），而非 warn 级别。

默认防抖时间为 **300 ms**，可通过应用的 `watch` 配置按应用覆盖；编辑器保存操作常会产生多次事件，因此监听器会将同一时间窗口内的突发事件合并为单次重启。

## 经典启动器——`classic-launcher.ts` {#classic-launcher--classic-launcherts}

在独立进程组中直接派生 `entry.script`（通过 esbuild 编译 `.ts`，失败时回退到 `tsx`），并等待进程就绪。它负责管理：

- 用于日志收集的标准输入输出（stdio）管道转发。
- 信号转发（`SIGTERM` → 子进程）。
- 通过观测退出码进行崩溃检测。
- 单应用崩溃重启退避计时器。

## 模块工作进程入口——`module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM 工作进程运行时为每个基于模块的拓扑条目（每个 `IProcessEntry` 对应一个）实例化的通用 `@Process` 兼容类。编排器通过 PM 的 `ProcessSupervisor` 编排这些实例，而非直接派生此文件。每个工作进程会：

1. 通过 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` 与 `processName`。
2. 加载引导定义以找到匹配的 `IProcessEntry`。
3. 导入该进程的 `module` 文件。
4. 从模块元数据中发现使用 `@Service` 装饰的提供者。
5. 使用该条目的模块创建 Titan `Application`。
6. 运行生命周期（`onInit` → `onStart`）。
7. 通过 Netron RPC 暴露服务的方法并上报就绪。

一项关键不变量：子进程仅导入 `IProcessEntry.module` 中声明的**单个模块文件**，而不是整个引导文件——因此拥有 10 个进程的应用会加载 10 份互不重叠的代码子集。

## Titan 标识与已安装应用路径 {#titan-identity-and-installed-application-paths}

应用及其引导适配器必须解析到同一份物理 Titan 安装实例。即使是同一版本的两份副本，导出的 `Container` 类也是不同的。如果依赖注入报告标识不匹配，请在启动诊断中检查这两个路径，并恢复应用的冻结安装。

耦合模式和常驻模式的守护进程都会从应用当前的依赖项中解析适配器。每个应用代次都会运行一次全新的读取器，因此单进程与工作池中的工作进程会共享所选的适配器。适配器损坏或解析到不同的 Titan 安装实例将阻止启动。当仅安装了 Titan 时，应用可以使用解析到同一个 Titan 的宿主适配器。

耦合模式也接受既未安装也未声明任何框架包的普通引导文件。在此情况下，守护进程会提供其自身的适配器。

此行为作为宿主能力 `applicationRuntimeResolution: 1` 对外通告，并在 `omnitron status --json` 及共享守护进程状态 API 的 `execution.ownerCapabilities` 中报告。较旧的宿主可能会在应用重启之间保留 Node 包解析缓存。在相同的绝对引导路径下替换 `node_modules`，随后可能会将旧版适配器用于启动新版应用。仅更新后端并不会更新宿主的解析器。请恢复之前一致的应用 SDK，或准备好应用暂停与回滚方案以进行受控的宿主过渡。

对于开发环境的 SDK 更新，仅暂停受影响的源码监视器和应用，执行常规的冻结依赖安装，然后通过 Omnitron 重启这些应用以重新构建其入口点。保留其他项目的监视器选择状态。在恢复原有选择之前，需先验证其就绪状态。验证测试必须在同一个常驻宿主下演练升级和回滚流程；在全新 Shell 中导入成功并不能涵盖宿主的缓存解析历史。

对于已安装的应用，请将每个代码版本及其依赖项保存在不同的物理目录中，并保留项目的注册信息和状态路径。通过现有宿主验证新版本的启动，重复常规的应用启动流程，并测试回退至之前的安装版本。当定时任务启动其独立的解释器时，需单独检查任务命令。常规的本地开发栈则直接运行其工作树。

## 进程清理器 — `process-janitor.ts` {#process-janitor--process-janitorts}

在后台执行周期性扫描并回收以下进程：

- **孤儿进程（Orphans）** — 对应的 `AppHandle` 已不存在的子进程（例如守护进程在派生中途被终止）。
- **僵尸进程（Zombies）** — 已退出但退出状态尚未被回收的子进程。

该清理器定期运行，且策略足够审慎，不会误杀合法的子进程。清理器的存在确保了守护进程重启后不会残留泄露的孤儿子进程 PID。

## 构建服务 — `build-service.ts` {#build-service--build-servicets}

通过 esbuild 将每个进程入口点预打包到应用的 `.omnitron-build/` 目录中，使守护进程可以直接导入单个已编译的 `bootstrap.js`，而无需在每次启动时重新编译源码。这是运行时的打包路径；它同时驱动用于引导模式热重载的 esbuild 导入图监视器。

> `omnitron deploy build <app>` 生成的部署**归档包（tarball）**走的是另一条独立路径：它由 `ArtifactBuilder`（`src/project/artifact-builder.ts`）处理，运行应用的 `pnpm build`、解析工作区依赖，并写入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 会报告产物的路径、版本、大小及校验和。

## 重载语义 {#reload-semantics}

`omnitron reload <app>` 会在支持的情况下触发滚动重载：

- 在**模块工作进程模式（module-worker mode）**下：`ProcessSupervisor.restartChild()` 会按顺序重启每个声明的子进程。多实例工作池（`instances > 1`）会在新实例就绪的同时排空旧工作进程；单实例子进程则会先停止再重启，期间存在短暂间隔。
- 在**经典模式（classic mode）**下（或任何没有监督器的应用）：直接回退到 `restartApp(name)`（先停止后启动，不进行并行派生）。

（在 `omnitron reload` 中省略 `<app>` 将调用 `restartAll()`。）

## 监视控制（运维 API） {#watch-control-operator-api}

`OmnitronDaemon` 服务对外暴露以下方法：

| 方法 | 作用 |
| --- | --- |
| `enableWatch({apps?})` | 开始监视列表中的应用（省略则监视全部） → `{ watching: WatchedApplication[] }` |
| `disableWatch()` | 停止所有文件监视器 |
| `getWatchStatus()` | 返回 `{ enabled, watching, reason?, apps: WatchedApplication[] }`，其中每条记录包含 `{ name, directory, generation, definitionRevision }` |
| `inspectSourceWatch` / `suspendSourceWatch` / `resumeSourceWatch` | 检查、暂停或恢复单个应用的源码监视，并返回操作回执 |

CLI 通过 `omnitron up` 上的 `--no-watch` 标志隐式暴露这些控制能力——在运行时无需重启即可切换监视状态。

## 单应用可观测性 {#per-app-observability}

每个已启动的应用都会上报以下信号：

- **stdio 日志** → 由守护进程的日志收集服务摄取。
- **进程指标** → 由守护进程采样。工作节点采样数据通过经过认证的复制发件箱（replication outbox）送达控制器。
- **健康探针** → 由守护进程的健康调度器拉取。
- **就绪 / 关闭信号** → 通过 fork 通道上的 IPC 握手完成。

编排器会对每个派生的进程进行插桩，因此这些信号均会自动采集——除了加载 `titan-health` / `titan-metrics` 模块外，应用无需显式编写任何接入代码。

## 故障恢复 {#failure-recovery}

| 故障表现 | 编排器响应 |
| --- | --- |
| 子进程以非零状态码退出 | 应用重启策略；执行退避；持久化 `restarts++` |
| 子进程就绪握手超时 | 视为启动失败；执行退避；重试直至达到 `maxRestarts` |
| 容器标识不匹配 | 抛出错误；将应用标记为 `crashed`；不进行自动重试 |
| TS 编译错误 | 抛出错误；若处于开发模式，监视器将在下次保存时重新尝试 |
| 未找到引导模块 | 标记为 `crashed`；抛出加载器返回的错误 |
| 清理器发现孤儿进程 | 向孤儿进程发送 `SIGKILL` 并记录日志 |

## 反模式 {#anti-patterns}

- **在经典模式下使用包含大量 `@Module` 的单个庞大引导文件。**
  这会将所有内容加载到同一个进程中。建议改用模块工作进程模式，按关注点拆分为独立进程。
- **直接修改守护进程状态数据库来移除崩溃的应用。** 请使用 `omnitron stop project/stack/app` 来处理受影响的应用。
- **在生产环境中开启文件监视器。** 这不仅浪费 CPU，还存在在推送配置时意外触发生产环境热重载的风险。生产环境生态应在技术栈或应用条目上设置 `watch: false`（或使用 `omnitron up --no-watch` / `OMNITRON_NO_WATCH=1` 启动守护进程）。
- **循环拓扑声明。** 依赖解析器会检测到循环依赖并拒绝启动。请重构以打破循环（常见做法是引入一个供双方共同导入的共享接口模块）。
- **在同一个应用中混用经典模式和工作进程模式。** 请二选一。编排器虽然可以同时运行两种模式，但仅限于不同的应用之间——在单个应用内部，运行模式是全局统一的。

## 停止确认 {#stop-acknowledgements}

只有在监督器、经典进程组及拓扑池全部确认终止后，应用才会被标记为 `stopped`。停止失败的工作池会保留其句柄以便后续恢复。经典启动器使用 Titan 的进程终止辅助工具；仅已发送信号或等待超时不能算作成功的停止。

基础设施拆解会报告移除失败的容器，并保留技术栈所有权及端口预留，直至移除成功。Xec Docker 适配器会将容器名称解析为不可变的容器 ID，并在移除后验证其是否已不存在。名称被替换、守护进程不可用或请求被拒绝均视为显式失败。

Xec Docker 适配器会保留所请求的停止宽限期，并为传输确认预留时间。如果超过截止时间，则停止结果处于未知状态。在重试或升级处理前，请先通过原始 ID 检查该容器。

RPC 服务注销也是停止确认的一部分。若注销失败，系统会保留其路由器以便重试，同时继续执行进程终止流程。已销毁的工作池会拒绝迟到的后台派生请求；销毁操作是不可逆的终态。

宿主会为每个项目/技术栈存储一条 FULL 持久级别的 SQLite 隔离栅栏（fence），将停止操作绑定到精确的句柄代次及操作标识。自动恢复无法清除主动发起的停止状态。有关控制器/节点回执、发布前提条件以及剩余分配限制，请参阅[已确认的技术栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — 编排器的调用方
- [架构](./architecture.md) — 编排器在整体架构中的位置
- [titan-pm](../titan/modules/pm.mdx) — 编排器所基于的进程管理器
- [服务参考](./services-reference.md) — `OmnitronDaemon.exec` 通过服务路由器进行路由
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
