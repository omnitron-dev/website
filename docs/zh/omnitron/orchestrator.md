---
sidebar_position: 5
id: "zh/omnitron/orchestrator"
slug: "/zh/docs/omnitron/orchestrator"
title: "编排器"
description: "单应用启动流水线——引导、派生、监听与移交。"
locale: "zh"
canonicalId: "omnitron/orchestrator"
canonicalSha256: "663ff1f555d764bb"
---

# 编排器 {#orchestrator}

编排器是守护进程的单应用启动流水线。守护进程决定**何时**启动应用；编排器负责**如何**启动——定位引导文件、按需编译 TypeScript、解析依赖关系、派生合适的子进程、连接 DI、在开发模式下挂载文件监听器、监控崩溃以及干净地关闭。

已对照 `src/orchestrator/` 验证：

:::filetree{title="orchestrator/"}
- `orchestrator.service.ts` — 顶层服务
- `app-handle.ts` — 单应用监控器状态
- `bootstrap-loader.ts` — 定位并加载 bootstrap.{js,ts}
- `bootstrap-process.ts` — 单应用引导入口（经典模式）
- `module-worker-process.ts` — 单进程入口（worker 模式）
- `classic-launcher.ts` — 派生经典模式引导进程
- `ts-compiler.ts` — 即时（JIT）TypeScript 编译
- `file-watcher.ts` — 开发模式热重载
- `dependency-resolver.ts` — 按拓扑确定启动顺序
- `service-router.ts` — 到应用的 RPC 路由
- `process-janitor.ts` — 孤儿进程与僵尸进程回收
- `build-service.ts` — 生产构建包 / 压缩归档
:::

## 两种启动模式 {#two-launch-modes}

编排器支持两种不同的应用启动形态。具体模式由应用的 `defineSystem(...)` 形态以及 `bootstrap.{js,ts}` 的导出内容决定。

### 经典模式 {#classic-mode}

单个子进程端到端地运行应用的 `bootstrap.{js,ts}`。引导文件负责创建每一个 `Application`、每一个 `@Module` 以及所有内部子进程管理。

| 特性                           | 行为                                               |
| ------------------------------ | -------------------------------------------------- |
| 派生数                         | 每个应用 1 个                                      |
| 内存                           | 所有 Titan 模块位于同一进程中                      |
| 启动时间                       | 较长——需要加载全部内容                             |
| 适用场景                       | 遗留应用、单体风格服务                             |
| 崩溃语义                       | 应用级；整个引导进程终止，守护进程会重启它         |

### Module-worker 模式（新应用默认） {#module-worker-mode-default-for-new-apps}

为 `defineSystem({processes: [...]})` 中声明的每个 `IProcessEntry` 派生一个子进程。每个子进程**仅**导入该进程的模块文件，并直接运行 `Application.create(module)`。

| 特性                           | 行为                                                            |
| ------------------------------ | --------------------------------------------------------------- |
| 派生数                         | N 个——每个 `IProcessEntry` 一个（× `instances`）                |
| 内存                           | 单进程最小化——仅包含该模块使用的部分                            |
| 启动时间                       | 单进程更短；总耗时可能相近但可并行化                            |
| 适用场景                       | 现代多进程应用、工作池、隔离需求                                |
| 崩溃语义                       | 进程级；守护进程仅重启失败的进程                                |

编排器会根据引导文件导出的是带有 `processes: [...]` 的 `defineSystem()` 结果（module-worker 模式），还是经典的单应用模块（经典模式），来自动选择启动模式。

## 应用句柄 {#app-handle}

`AppHandle` 是保存在编排器内部的单应用监控记录。它包含：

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
    Orch->>CL: fork bootstrap-process.js
    CL-->>Child: spawn
    Child->>Child: import(bootstrap)
    Child->>Child: run app
    Child-->>Orch: ready
  end
  Orch-->>D: ProcessInfoDto
```

就绪握手是强制性的——在至少有一个子进程上报就绪之前，守护进程不会将应用视为“运行中”。

## 引导加载器 — `bootstrap-loader.ts` {#bootstrap-loader--bootstrap-loaderts}

定位并加载应用的引导模块。解析顺序如下：

1. 来自 `IEcosystemAppEntry.bootstrap` 的显式路径。
2. `<cwd>/dist/bootstrap.js`（生产构建）。
3. `<cwd>/src/bootstrap.ts`（开发模式——需要 TS 编译器）。

当源码为 TypeScript 时，会经由嵌入式 TS 编译器处理；当源码已是编译后的 JS 时，则直接执行 `import`。

## TS 编译器 — `ts-compiler.ts` {#ts-compiler--ts-compilerts}

声明读取器使用 esbuild 编译 TypeScript 引导定义，以便普通 Node 在启动工作进程之前检查最新的拓扑结构。声明读取、工作进程构建和监听重建共享 `runtime-package-resolution.ts`：

- TypeScript 工作区依赖会连同其相对导入、装饰器和构造函数参数属性一起编译。纯 ESM 包导出可正常工作。
- 已编译的 SDK 和注册表包保持外部化（external），从而保留其已安装模块及 DI 的唯一标识。每次导入都会保留从其原始包中选定的依赖，包括库自身的私有依赖版本。
- 外部路径相对于**物理输出目录**计算。已注册的项目可能是一个目录符号链接；Node 在导入输出时会解析该符号链接。若使用其词法深度，将会生成无效的依赖路径。ESM 路径还会通过 URL 编码保留空格、`#` 和 `%`。

验证开发栈时应通过其已注册路径（包括任何符号链接）进行，而不仅限于通过物理检出目录。应验证初次启动、修改共享库触发的监听重建，以及禁用监听后的全新手动重启。这会检验常驻拥有者（resident owner）所使用的同一套编译策略。

> 该模块已标记为 `@deprecated` —— 已被预先打包所有入口点的 `BuildService` 取代。保留它是为了作为 `bootstrap-loader` 的回退方案以及维持与 `classic-launcher` 的兼容性。

| 行为                               | 触发时机                                      |
| ---------------------------------- | --------------------------------------------- |
| 全新编译                           | 冷启动；缓存未命中（按源文件 mtime 判断）     |
| 复用缓存输出                       | 自上次编译以来源文件 `mtime` 未发生变化       |
| 编译错误                           | 抛出异常——直接暴露给调用方                    |
| Source map                         | 不生成（`sourcemap: false`）                  |
| 输出位置                           | 位于源文件同级的 `<name>.omnitron-compiled.mjs`（已加入 gitignore），在守护进程路径中导入后会解除链接——无全局缓存目录 |

## 依赖解析器 — `dependency-resolver.ts` {#dependency-resolver--dependency-resolverts}

读取每个进程的 `topology` 声明（`expose` / `access`）所隐含的拓扑图，计算启动顺序，使**提供方**先于**消费方**启动：

```mermaid
flowchart LR
  Bootstrap[defineSystem processes]
  Bootstrap --> Build[Build topology graph]
  Build --> Sort[Topological sort]
  Sort --> Order[Startup order: providers → consumers]
```

声明了 `topology: { access: ['SomeService'] }` 的进程会等待在 `SomeService` 上声明了 `topology: { expose: true }` 的进程就绪。启动时会检测循环依赖，并将其作为配置错误上报。

## 服务路由器 — `service-router.ts` {#service-router--service-routerts}

在编排器与各个应用进程之间路由 RPC 调用。当守护进程的 `exec({name, service, method, args})` 到达时，路由器会：

1. 按应用名称查找 `AppHandle`。
2. 在应用内查找托管所请求服务的进程（通过已发现的服务映射表）。
3. 通过该进程的 Netron 传输通道代理此调用。
4. 返回调用结果。

对于进程池模式（`instances > 1`），路由器会通过 PM 进程池的 `execute()` 分发请求，该函数采用二选一幂次（power-of-two-choices，P2C）策略在各实例间进行负载均衡。

## 文件监听器 — `file-watcher.ts` {#file-watcher--file-watcherts}

在开发模式下（或当应用启用了 `watch` 时），编排器会为每个应用运行一个基于 Node 原生 `fs.watch({ recursive: true })`（而非 chokidar）构建的 `FileWatcher`。当文件发生变更时：

```mermaid
flowchart LR
  FS[fs.watch event]
  FS --> Debounce[debounce ~300 ms]
  Debounce --> Restart[orchestrator.restartApp]
```

启发式规则：

- **Bootstrap 模式应用完全跳过 `fs.watch`。** 它们的导入图由 `BuildService`（esbuild `context.watch`）精确监听，后者确切知道哪些文件参与了打包——如果在此之上再对同一目录树运行 `fs.watch`，会产生重复且错峰的重启触发（这是开发模式重启风暴的主要原因）。
- **经典 / 非 bootstrap 模式应用**会挂载 `fs.watch` 监听器，在变更时先进行防抖，然后调用 `restartApp`。
- 缺失监听目录会以 **error** 级别记录日志（否则热重载会静默失效），而非 warn 级别。

默认防抖时间为 **300 ms**，可通过每个应用的 `watch` 配置覆盖；编辑器保存操作通常会产生多次事件，因此监听器会将短时间内的突发事件合并为每个时间窗口内的单次重启。

## 经典启动器 — `classic-launcher.ts` {#classic-launcher--classic-launcherts}

派生 `bootstrap-process.js`（一个轻量级包装器）并等待就绪握手。负责管理：

- 用于日志收集的 stdio 管道。
- 信号转发（`SIGTERM` → 子进程）。
- 通过观察退出码进行崩溃检测。
- 单应用崩溃重启退避定时器。

## Module-worker 入口 — `module-worker-process.ts` {#module-worker-entrypoint--module-worker-processts}

PM worker 运行时为每个基于模块的拓扑条目（每个 `IProcessEntry` 对应一个）实例化的通用 `@Process` 兼容类。编排器通过 PM `ProcessSupervisor` 连接这些实例，而非直接派生此文件。每个 worker 会：

1. 通过 `init(bootstrapPath, processName)` 接收其 `bootstrapPath` 与 `processName`。
2. 加载引导定义以找到匹配的 `IProcessEntry`。
3. 导入该进程的 `module` 文件。
4. 在模块元数据中发现带有 `@Service` 装饰器的提供者。
5. 使用该条目的模块创建一个 Titan `Application`。
6. 运行生命周期（`onInit` → `onStart`）。
7. 通过 Netron RPC 暴露服务方法并上报就绪。

一个关键的不变式是：子进程仅导入 `IProcessEntry.module` 中声明的**单个模块文件**，而不是整个引导文件——因此一个包含 10 个进程的应用会加载 10 个互不相交的代码子集。

## Titan 标识与已安装应用路径 {#titan-identity-and-installed-application-paths}

应用及其引导适配器必须解析到同一份物理 Titan 安装。同一版本的两份独立副本会导出不同的 `Container` 类。如果依赖注入报告标识不匹配，请检查启动诊断中的两个路径并恢复应用冻结的依赖安装。

耦合模式和常驻守护进程都会从应用当前的依赖中解析适配器。每次应用生成（generation）只会运行一次全新的读取器，因此单进程与进程池 worker 会共享所选定的适配器。损坏的适配器或不同的 Titan 安装会阻止应用启动。当仅安装了 Titan 时，应用可以使用能解析到同一份 Titan 的拥有者适配器（owner adapter）。

耦合模式也接受既未安装也未声明任何框架包的纯引导文件。在这种情况下，守护进程会提供其自身的适配器。

此行为作为拥有者能力 `applicationRuntimeResolution: 1` 对外通告，并在 `omnitron status --json` 及共享守护进程状态 API 的 `execution.ownerCapabilities` 中报告。较旧的拥有者可能会在应用重启期间保留 Node 包解析结果。在相同的绝对引导路径下替换 `node_modules`，随后可能会用旧的适配器启动新的应用。仅更新后端并不会更新拥有者的解析器。请恢复之前一致的应用 SDK，或通过暂停应用与准备回滚来安排一次经过验证的拥有者过渡。

对于开发态 SDK 更新，请仅暂停受影响的源码监听器及应用，执行正常的冻结依赖安装，然后通过 Omnitron 重启这些应用以重新构建其入口点。保留其他项目的监听器选择状态。在恢复原始选择之前先验证就绪状态。验证过程必须在同一个常驻拥有者下演练升级与回滚；从全新 shell 中成功执行一次导入并不能覆盖其已缓存的解析历史。

对于已安装的应用，请将每个代码修订版本及其依赖保存在独立的物理目录中，并保留项目的注册路径与状态路径。通过现有拥有者验证新版本的启动，重复执行常规应用启动，并测试回退到上一安装版本。当定时任务启动其自身的解释器时，需单独检查任务命令。常规的本地开发栈直接运行其工作树。

## 进程清理器 — `process-janitor.ts` {#process-janitor--process-janitorts}

后台定期清扫，用于回收：

- **孤儿进程（Orphans）** — 其 `AppHandle` 已不复存在的子进程（例如守护进程在派生过程中被终止）。
- **僵尸进程（Zombies）** — 已退出但其退出状态尚未被回收的子进程。

该清理器定期运行；其策略足够克制，绝不会误杀合法子进程。清理器的存在意味着守护进程重启不会遗留孤立的子进程 PID 泄漏。

## 构建服务 — `build-service.ts` {#build-service--build-servicets}

通过 esbuild 将每个进程入口预打包至应用的 `.omnitron-build/` 目录，从而使守护进程只需导入单个编译后的 `bootstrap.js`，而无需在每次启动时重新编译源码。这是运行时打包路径；它同时也驱动用于 bootstrap 模式热重载的 esbuild 导入图监听器（import-graph watcher）。

> 用于 `omnitron deploy build <app>` 的部署 **tarball 归档包**走的是另一条路径：它通过 `ArtifactBuilder`（`src/project/artifact-builder.ts`）执行应用的 `pnpm build`、解析工作区（workspace）依赖，并写入 `<projectRoot>/.omnitron/artifacts/<app>-<version>.tar.gz`。CLI 会报告产物路径、版本、大小和校验和。

## 重载语义 {#reload-semantics}

`omnitron reload <app>` 会触发一次**平滑**重启：

- 在 **module-worker 模式**下：工作进程逐个轮换；整个过程中工作池大小保持不变；不会丢失请求。
- 在 **classic 模式**下：会并行 fork 一个新的 bootstrap 进程；向旧进程发送排空信号（`SIGTERM`），一旦新进程报告就绪即由其接管。

重载（reload）与重启（restart）不同：重启会先停止所有实例，从而产生停机窗口；而重载在整个过程中始终保持服务容量在线。

## 监听控制（运维 API） {#watch-control-operator-api}

`OmnitronDaemon` 服务暴露以下方法：

| 方法                                      | 效果                                                  |
| ----------------------------------------- | ----------------------------------------------------- |
| `enableWatch({apps?})`                    | 开始监听所列应用（若省略则监听全部应用）              |
| `disableWatch()`                          | 停止所有文件监听器                                    |
| `getWatchStatus()`                        | `{ enabled, apps: [{name, directory}] }`              |

CLI 通过 `omnitron up` 上的 `--no-watch` 标志隐式暴露这些能力——在运行时，你无需重启即可切换开关。

## 单应用可观测性 {#per-app-observability}

每个启动的应用都会上报：

- **标准输入输出日志（stdio logs）** → 由守护进程的日志采集服务摄入。
- **进程指标**由守护进程采样。工作节点采样数据通过经过认证的复制发件箱（replication outbox）到达控制器。
- **健康探针** → 由守护进程的健康调度器拉取。
- **就绪 / 关闭信号** → 通过 fork 通道上的 IPC 握手完成。

编排器会对每次 fork 进行插桩（instrument），因此这些信号均会自动采集——除了加载 `titan-health` / `titan-metrics` 模块之外，应用无需显式接入任何逻辑。

## 故障恢复 {#failure-recovery}

| 故障表现                           | 编排器响应                                                     |
| ---------------------------------- | -------------------------------------------------------------- |
| 子进程以非零状态码退出             | 应用重启策略；执行退避；持久化 `restarts++`                    |
| 子进程在就绪握手阶段超时           | 视为启动失败；执行退避；在 `maxRestarts` 上限内重试            |
| 容器标识不匹配                     | 上报错误；将应用标记为 `crashed`；不自动重试                   |
| TypeScript 编译错误                | 上报错误；若处于开发模式，监听器会在下次保存时重新尝试         |
| 未找到引导模块（Bootstrap module） | 标记为 `crashed`；上报来自加载器的错误                         |
| 清理器发现孤儿进程                 | 向孤儿进程发送 `SIGKILL`；记录日志                             |

## 反模式 {#anti-patterns}

- **在 classic 模式下使用包含大量 `@Module` 的单一巨型 bootstrap。** 这会将所有内容加载到同一个进程中。建议改用按职责划分进程的 module-worker 模式。
- **直接修改守护进程状态数据库来移除已崩溃的应用。** 请使用 `omnitron stop project/stack/app` 处理受影响的应用。
- **在生产环境启用文件监听器。** 这不仅浪费 CPU，还可能在推送配置时意外触发生产环境热重载。生产环境生态应设置 `watch.enabled: false`。
- **循环拓扑声明。** 依赖解析器会检测到环路并拒绝启动。请重构以打破循环依赖（常见做法是引入一个双方共同导入的共享接口模块）。
- **在同一个应用中混用 classic 模式和 worker 模式。** 请二选一。编排器可以并行运行这两种模式，但仅限于跨应用层面——在单个应用内部，运行模式是全局统一的。

## 停止确认 {#stop-acknowledgements}

仅当应用的监管器（supervisor）、classic 进程组以及拓扑工作池均确认终止后，该应用才会被标记为 `stopped`。失败的工作池会保留其句柄以便恢复。classic 启动器使用 Titan 的进程终止辅助工具；仅发送了信号或等待超时并不能算作一次成功的停止。

基础设施拆除会报告失败的容器，并保留栈（stack）的所有权及端口预留，直至移除成功为止。Xec Docker 适配器会将名称解析为不可变的容器 ID，并在移除后校验其已不存在。名称被替换、守护进程不可用或请求被拒绝都会被视为明确的失败。

Xec Docker 适配器会保留所请求的停止宽限期，并为传输层确认留出时间。若截止时间到期，则结果状态未知。在重试或升级处理前，请先按原始容器 ID 检查该容器。

RPC 服务注销（withdrawal）也是停止确认的一部分。若注销失败，路由器将被保留以供重试，同时进程终止仍会继续执行。已销毁的工作池会拒绝延迟到达的后台派生请求；销毁操作是不可逆的终态。

所有者（owner）会为每个项目/栈存储一个 FULL 持久性级别的 SQLite 围栏（fence）。它将停止操作绑定到精确的句柄代次（handle generations）与操作标识上。自动恢复无法清除刻意执行的停止操作。有关控制器/节点回执、发布前置条件及剩余分配限额，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [守护进程](./daemon.md) — 调用编排器的组件
- [架构](./architecture.md) — 编排器在系统中的位置
- [titan-pm](../titan/modules/pm.mdx) — 编排器所依赖的底层进程管理器
- [服务参考](./services-reference.md) — `OmnitronDaemon.exec` 通过服务路由器进行路由
- [CLI](./cli.md) — `start`、`stop`、`reload`、`restart`、`scale`
