---
sidebar_position: 4
id: "zh/omnitron/daemon"
slug: "/zh/docs/omnitron/daemon"
title: "守护进程"
description: "长期运行的监管进程——其生命周期、状态与 RPC 接口。"
locale: "zh"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# 守护进程 {#daemon}

后端负责为 CLI、Console 和网格（mesh）提供服务。在默认的耦合模式下，它还持有并管理应用进程。可选的常驻执行（resident execution）模式会将这些应用进程保留在一个独立的所有者中，从而使后端能够在不重启应用的情况下进行替换。有关初始维护窗口、受支持的环境、产物校验与恢复流程，请参阅[后端替换](./backend-handoff.md)。

下方的生命周期描述的是耦合模式。在常驻模式下，后端退出会保留该所有者；而显式执行关闭操作仍会停止所有应用。

已基于 `src/daemon/` 完成核验：

:::filetree{title="daemon/"}
- `daemon.ts` — 主守护进程类
- `daemon.rpc-service.ts` — 面向 Netron 的服务
- `daemon.module.ts` — Titan 模块装配
- `daemon-client.ts` — 类型化 RPC 客户端（供 CLI 使用）
- `daemon-entry.ts` — 独立入口文件
- `daemon-scheduler.ts` — 周期性任务调度器
- `pid-manager.ts` — PID 文件锁与存活状态清理
- `daemon-state-store.service.ts` — 事务型 SQLite 状态存储
- `state-store.ts` — 应用快照与执行意图
- `execution-owner.ts` — 独立应用所有者
- `backend-supervisor.ts` — 后端守护进程（guardian）
- `backend-upgrade.ts` — 经过校验的后端交接
:::

## 生命周期 {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## 启动与节点诊断 {#startup-and-node-diagnostics}

主节点会在 Titan 立即初始化提供者（provider）之前准备其控制面数据库。前台 CLI、后台分离 CLI 以及原生监管方式均共享这一路径。如果配置了 `OMNITRON_DATABASE_URL`，则会直接使用所提供的数据库，而不会创建本地 PostgreSQL 容器。`--no-infra` 会跳过 Docker 资源配置，但仍会通过共享的 Kysera 迁移运行器初始化主节点模式（schema）。从节点则维持其自身的 SQLite 生命周期，不会连接到 PostgreSQL。

在后端交接期间，该阶段仅校验模式兼容性，而不会执行资源配置或迁移。若数据库或迁移发生故障，启动过程会在认领常驻所有者或发布监听器之前终止，并在启动诊断信息中保留具体原因。请务必在替换后端前提前准备好模式变更。

`omnitron up` 会启动一个后台分离的守护进程，并释放子进程与 IPC 事件循环引用。CLI 在完成就绪检查后即退出，而守护进程会继续在后台运行。启动期间的标准错误输出（stderr）会追加写入该命令所报告的启动日志中，包括在 RPC 可用之前发生的故障。

Nodes API 为每个已注册的节点暴露了 `getNodeDaemonStatus`、`getNodeDaemonHealth` 与 `getNodeDaemonMetrics`。本地请求使用与 CLI 相同的实时守护进程读取器；远程请求则通过经过身份认证的网格进行通信。`reachable: false` 会包含失败原因且不包含响应数据。它并非健康状态判定结果，远程请求失败也绝不会回退使用本地节点的数据。

### 启动期间的关闭 {#shutdown-during-startup}

守护进程会在 Titan 安装信号处理器之前注册清理逻辑。如果在启动期间收到 `SIGTERM` 或 `SIGINT`，它会停止开启新的启动阶段和已启用的技术栈（stack）。Titan 的首个关闭任务会等待当前正在进行的启动操作以及任何执行中的健康检查器拉起或重启操作完成后，再由清理逻辑关闭相关资源。原有的 Titan 关闭超时限制依然有效：未能及时完成的操作将被报告为关闭失败，而非成功清理。

被中断的启动流程不会广播 `daemon.started` 或替换后端的就绪状态。如果在等待关闭期间有实际操作失败，启动诊断结果仍会保留为错误。当仅后端终止时，常驻所有者所管理的应用会继续运行；而显式执行 `omnitron down` 仍会请求关闭应用。事件循环监控与重载信号处理器会随后端一并销毁。

## PID 管理器 — `pid-manager.ts` {#pid-manager--pid-managerts}

负责管理守护进程锁文件 `~/.omnitron/daemon.pid`。其职责包括：

- **启动时获取**：以独占方式打开文件并写入 `process.pid`。如果该文件已存在且其中记录的 PID 仍处于存活状态，则中止启动。
- **签名校验**：PID 文件记录了 `${process.pid}\n${process.argv[1]}\n`（即 PID 加上入口脚本路径，`PidManager.currentSignature()`）。在向运行中的进程发送信号（`SIGTERM`/`SIGKILL`）之前，`PidManager` 会校验其操作系统的实时进程生命周期（`readProcessLifetime(pid)`），以确保绝不会误向被系统复用的 PID 发送信号。
- **按需清理残留**：`cleanupStale(socketPath)` 会按需（例如在执行 `omnitron up` 和 `awaitExit` 期间）检查进程存活状态和套接字可达性，并在前一个持有者未释放锁即崩溃时回收该锁。
- **释放锁**：在收到 `SIGTERM` / `SIGINT` 或正常退出时释放锁。

当 `omnitron up` 报告 "daemon already running" 时，触发的正是此项检查。

## 状态存储 — `state-store.ts` {#state-store--state-storets}

将守护进程意图持久化到由 **SQLite 支持**的键值表行（`DaemonStateStore`，`state_kv` 表中的键 `orchestrator:persisted-state`），并与守护进程的其他状态表面（PID 锁、项目注册表、节点注册表、备份索引）存放在同一位置。SQLite 的 WAL 模式事务消除了传统 `fsync` 加原子重命名 JSON 方案所防范的半写（torn-write）风险。写入操作通过内部 Promise 链进行串行化，因此连续的 `save()` 调用绝不会交叉执行；调用方使用同步 API，而实际写入则在后台异步等待完成。

每个持久化的应用条目都会记录 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 以及 `port`：

| 模式        | 适用时机                                                 | 结构布局                                               |
| ----------- | -------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | 应用通过经典启动器启动（单进程 fork）                    | 每个应用对应一个 PID 与状态                            |
| `bootstrap` | 应用通过 PM 监管器启动（按进程）                         | 按进程记录 PID 与状态，由父应用进行聚合                |

**历史数据迁移。** 在支持 SQLite 的代码首次启动时，如果存在旧的 `~/.omnitron/state.json`，系统会读取该文件一次，将其迁移至 SQLite 表行中，随后取消链接并删除该文件。此后该 JSON 文件不会再次出现。

每次状态转换（启动、停止、崩溃、重启）都会触发状态持久化。即使守护进程自身发生崩溃，数据库行仍会保持一致状态——在下次启动时，守护进程会重新水合（rehydrate）状态并重新拉起此前正在运行的所有应用。

### 文件权限与 SQLite 锁 {#file-permissions-and-sqlite-locks}

在 POSIX 系统上，状态数据、恢复证书以及日志流水账（log journal）均使用仅限所有者访问的目录（`0700`）和文件（`0600`）。针对已打开的 SQLite 数据库执行权限检查时，仅检查文件元数据而不打开或关闭其他文件描述符。关闭指向同一 inode 的任何描述符都可能导致进程持有的 SQLite 锁失效，即使该描述符仅仅是为了收紧权限而打开的（参阅 [SQLite 锁指南](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

如果现有权限需要修复，Omnitron 会在一个单独的短生命周期 Node 进程中执行不跟随符号链接（no-follow）且校验所有者的修复操作，并验证最终结果。本身已设为私有的数据库无需启动子进程。系统会拒绝符号链接以及额外的硬链接。Windows 下的等效保护依赖于操作系统 ACL；POSIX 权限模式不会建立 Windows 访问控制。

对于运行中的数据库，请使用 SQLite 的在线备份 API。切勿复制、替换或删除实时数据库的 WAL/SHM 文件。仅保存在内存中的恢复状态不足以作为激活依据：模式转换需要一份当前有效且可持久读取的证书，用于标识正在运行的后端与所有者。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 会针对已编译的运行时校验跨进程写入互斥、重复读取、已提交数据的可见性以及文件权限；CI 构建会在接收变更前运行该测试。

## 守护进程调度器 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

一组在 `titan-scheduler` 中注册并与守护进程生命周期绑定的轻量级周期性任务。`registerDaemonJobs()` 会装配以下任务：

| 任务                 | 执行周期                                         | 说明                                         |
| -------------------- | ------------------------------------------------ | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（默认 5 秒）       | 轮询应用状态，通过 `titan-metrics` 记录      |
| `log-rotation`       | 60 秒                                            | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 分钟                                           | 仅主节点（需要认证服务 / PG）                |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（默认 15 秒）  | 主节点与从节点（在准入时立即运行，随后按 `healthCheckInterval` 周期运行） |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（默认 15 秒）  | 仅主节点（需要 PG）                          |

在未装配认证 / 告警 / 集群（fleet）服务的独立单节点部署中，仅限主节点执行的任务会被跳过。

## 守护进程配置 {#daemon-configuration}

守护进程自身的配置（而非项目或生态配置）位于 `DEFAULT_DAEMON_CONFIG` 对象中——大多数运维人员无需修改它。配置项如下：

| 字段 | 默认值 |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath` | `~/.omnitron/daemon.sock` |
| `port` (TCP) | `9700` |
| `host` (TCP) | `127.0.0.1` |
| `httpPort` | `9800` |
| `pidFile` | `~/.omnitron/daemon.pid` |
| `stateFile` | `~/.omnitron/state.json` |
| `logDir` | `~/.omnitron/logs` |
| `role` | `master` |
| `cluster.enabled` | `false` |
| `cluster.discovery` | `postgres` |
| `cluster.clusterId` | `'default'` |
| `cluster.leaseTtlMs` | `15 000 ms` |
| `cluster.heartbeatInterval` | `2 000 ms` |
| `secrets.provider` | `file`（SQLite `daemon-state.db` 中的实时密钥库） |
| `secrets.path` | `~/.omnitron/secrets.enc`（旧版导入路径） |
| `healthMonitor.intervalMs` | `60 000`（每分钟 1 次） |
| `healthMonitor.concurrency` | `20` |
| `healthMonitor.offlineTimeoutMs` | `90 000` |
| `healthMonitor.startupTimeoutMs` | `120 000` |
| `healthMonitor.pingEnabled` | `true`（`pingTimeout` `5 000`，`sshTimeout` `10 000`，`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays` | `90`（在线时长历史） |
| `healthMonitor.uptimeIntervalMs` | `86 400 000`（每个柱状分段 24 小时） |

可通过 `omnitron up` 的 CLI 标志或守护进程配置文件覆盖（高级用法——不属于项目生态配置的一部分）。

### Console 请求限制 {#console-request-limits}

守护进程在 HTTP 和 WebSocket 之间共享同一个 Netron 限流器。请在守护进程设置中配置 `requestRateLimit`。其默认值为每个 60 秒时间窗口内单客户端 3,000 次请求、总计 6,000 次请求。切换传输方式或打开新标签页都会消耗同一配额。旧版 `httpRateLimit` 设置同样作用于这两个监听器；若两者同时存在，则优先使用 `requestRateLimit`。

Console 网关会覆盖 HTTP 和 WebSocket 上的 `X-Forwarded-For` 与 `X-Real-IP` 请求头。在默认的 `trustProxy: false` 设置下，位于同一代理后的客户端将共享该代理套接字地址的请求配额。仅当上游监听器的访问权限已严格限制为该受信任代理时，才应设置 `trustProxy: true`。本地管理用 Unix 套接字拥有独立的操作系统访问边界。参见 [Netron 请求预算](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)。

## RPC 接口——`OmnitronDaemon` 服务 {#rpc-surface--omnitrondaemon-service}

守护进程在 Netron 总线上注册了 `@Service({ name: 'OmnitronDaemon' })`。已对照 [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts) 核验。

守护进程会对每个请求校验以下角色。

| 角色 | 成员 | 方法 |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制面只读 | `viewer`、`operator`、`admin`、已认证的 `service_role` | `list`、`getApp`、`status`、`getMetrics`、`getHealth`、`getLogs`、`inspect`、`inspectInstalledArtifacts`、`getDependencyGraph`、`getWatchStatus`、`inspectSourceWatch` |
| 控制面操作 | `operator`、`admin`、已认证的 `service_role` | `getEnv`（脱敏后的值）、`attestApplicationOwner` |
| `operator` | `operator`、`admin` | `startApp`、`startAll`、`stopApp`、`stopAll`、`restartApp`、`restartAfterChange`、`restartAll`、`reloadApp`、`scale`、`enableWatch`、`disableWatch`、`suspendSourceWatch`、`resumeSourceWatch` |
| `admin` | 仅 `admin` | `shutdown`、`reloadConfig`、`setMetricsEnabled`、`exec`、`revealEnv` |
| 匿名 | 任何具有套接字访问权限的调用方 | `ping`（allowAnonymous） |

### 按用途分类的方法 {#methods-by-intent}

#### 应用生命周期（`operator`） {#app-lifecycle-operator}

| 方法 | 返回值 |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })` | `ProcessInfoDto` |
| `startAll()` | `ProcessInfoDto[]` |
| `stopApp({ name, force?, timeout? })` | `{ success: boolean }` |
| `stopAll({ force? })` | `{ count: number }` |
| `restartApp({ name })` | `ProcessInfoDto` |
| `restartAfterChange({ name, generation, definitionRevision })` | `SourceRefreshReceipt` |
| `restartAll()` | `ProcessInfoDto[]` |
| `reloadApp({ name })` | `ProcessInfoDto` |
| `scale({ name, process, instances })` | `ProcessInfoDto` |

`scale` 需要显式指定已声明的进程池进程以及一个正安全整数。该方法返回现有的 `ProcessInfoDto`；可读取 `processes` 以获取所选进程池的观测 `instances` 以及保持不变的 `declaredInstances`。扩缩容效果持续至下次重启，并保持自动扩缩容处于启用状态。进程拥有者会强制执行进程池配置的上下限，且必须声明支持 `processPoolResize@1`；旧版拥有者会在变更前拒绝该操作。当拥有者保持不变时，这项可选能力不会阻碍后端更新。

`restartAfterChange` 是供 SDK 监听模式使用的自动源码刷新操作。调用时需传入在 `getWatchStatus()` 中观测到的规范应用名称、代次（generation）和声明修订版本。执行拥有者必须声明支持 `sourceRefresh@1`；它会在重启前拒绝过期绑定、已禁用监听的应用以及固定版本（pinned release）应用。响应结果为拥有者返回的精确 `SourceRefreshReceipt`：`{ process, source }`。其中 `process` 确认已上线的新代次，`source` 则携带同一代次及其 `name`、`directory` 和 `definitionRevision`。不得用后续的清单读取来替代此确认回执；仅构建成功并不足以证明应用已加载新构建。应用健康探测仍独立于刷新回执之外。

#### 检查与诊断（`viewer`） {#inspection-viewer}

| 方法 | 返回值 |
| --------------------------------------------------------------- | -------------------------------- |
| `list()` | `ProcessInfoDto[]` |
| `getApp({ name })` | `ProcessInfoDto` |
| `status()` | `DaemonStatusDto` |
| `getMetrics({ name? })` | `AggregatedMetricsDto` |
| `getHealth({ name? })` | `AggregatedHealthDto` |
| `getLogs({ name?, lines? })` | `LogEntryDto[]` |
| `inspect({ name })` | `AppDiagnosticsDto` |
| `inspectInstalledArtifacts({ names })` | 每个应用的已安装产物凭据 |
| `getDependencyGraph({ name })` | 依赖图对象 |
| `inspectSourceWatch({ name })` | 应用当前的源码观测状态及最近一次拥有者回执 |
| `getWatchStatus()` | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 拥有者与环境检查 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 返回所观测拥有者的干净构建戳（clean build stamp）。节点会检查其活跃控制器租约；对于旧版拥有者，节点会先校验受管进程与封装运行时，然后再重新检查租约。常规状态轮询不会执行磁盘扫描。参见[应用发布准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 返回脱敏后的环境变量值。`revealEnv({ name })` 需要管理员权限，且仅在审计数据库确认写入完成后才会释放明文值。没有审计存储的节点仍可返回脱敏值。

#### 监听控制（`operator`） {#watch-control-operator}

| 方法 | 返回值 |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })` | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 暂停单个应用的源码观测并返回其回执 |
| `resumeSourceWatch` | 恢复由该回执标识的监听注册 |
| `disableWatch()` | `{ success: boolean }` |

#### 管理员操作（`admin`） {#admin-admin}

| 方法 | 返回值 |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })` | `{ success: boolean }` |
| `reloadConfig()` | `{ success: boolean }` |
| `setMetricsEnabled({ name?, enabled })` | `{ success: boolean }` |

#### 心跳检测（匿名） {#heartbeat-anonymous}

| 方法 | 返回值 |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()` | `{ uptime, version, pid }` |

#### RPC 底层通道（`admin`） {#rpc-plumbing-admin}

| 方法 | 返回值 |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })` | `unknown`（被调用方法返回的任意值） |

`omnitron exec api users findById u_42` 正是通过 `exec` 进行路由的。该操作**受管理员权限限制**——在受管应用上调用任意方法属于特权操作。

## 认证流程 {#auth-flow}

认证机制在设计上按传输方式进行了拆分：

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Unix 套接字跳过认证是**刻意为之**的设计：文件权限 `0o600` 意味着只有守护进程的 UID 才能打开它。只要操作系统允许你向该套接字写入数据，守护进程就会信任该请求。而 TCP 和 HTTP 始终需要 JWT 认证。

## 守护进程客户端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

运维 API 通过 `@omnitron-dev/omnitron/operations` 公开了类型化的本地客户端。它连接到守护进程所有者（daemon owner）的 Unix 套接字，并具有与本地 CLI 相同的权限。请将其保留在运维宿主机上，切勿用于浏览器代码中。

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

本地客户端和集群 TCP 客户端共享连接生命周期管理。并发调用共享同一次连接尝试；保留的服务句柄在后端替换后会自动重连。连接、可达性检查与拆连各自具有独立的超时边界。如果传输中的响应丢失，调用会直接拒绝而不会重放。`@omnitron-dev/omnitron/operations` 还导出了 `LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning` 和 `compileCustomRoutes`，用于宿主机自动化和能力检查。在升级跨后端替换保留客户端的应用之前，请参阅[长连接 RPC 客户端](./backend-handoff.md#long-lived-rpc-clients)。

## 自动重启与退避 {#auto-restart-and-backoff}

应用默认继承生态系统的 `supervision` 设置，也可以通过 `apps[].restartPolicy` 为单个应用覆盖这些设置。默认情况下，在 60 秒的滚动窗口内最多可发起五次自动重启。首次重试等待 1 秒，同一窗口内的后续重试采用指数退避，最长可达 30 秒。在应用的重启策略中设置 `maxRestarts: 0` 或 `enabled: false` 可禁用自动重试。

如果经典脚本用尽了重试次数后再次失败，所有者会将其标记为 `crashed`，触发 `app:escalated` 事件，并等待十分钟后使用新的重试配额再次尝试。对于 Titan 托管的子进程，配额耗尽后将终止对该子进程的自动恢复。关键子进程的故障会升级上报给其监管器。

在退避或冷却期间，使用 `omnitron stop <app>` 可取消待处理的启动。应用将保持停止状态，直到收到新的启动请求。准备好后，可运行 `omnitron start <app>`。对于已停止的栈，可使用 `omnitron stack start <project> <stack>` 一同恢复其下属应用。

## 故障场景 {#failure-scenarios}

| 场景 | 守护进程的行为 |
| --- | --- |
| 经典应用在请求停止期间退出 | 将应用标记为已停止 |
| 经典应用意外退出 | 记录退出事件并应用已配置的重启策略 |
| 子进程挂起（无心跳） | 健康探针失败；在宽限期过后重启 |
| 守护进程自身崩溃 | systemd / launchd 重新拉起进程；从持久化的 SQLite 状态重建 |
| 锁文件中的 PID 仍存活但守护进程已挂起 | `omnitron kill` 强制移除锁文件 |
| 两个 `omnitron up` 发生竞争 | 后启动者未能获取 PID 锁；报错退出 |
| 持久化状态时存储故障 | 记录错误级别日志；内存状态继续运行；下次刷盘时重试 |
| 磁盘已满 | 状态持久化与日志均明确报错失败 |
| 集群分区（cluster.enabled） | 被分区的控制器失去其 PostgreSQL 租约权限并降级为跟随者；工作节点拒绝未隔离或旧纪元的操作（请参阅[集群故障转移](./cluster.md#connectivity-loss-and-database-failover)） |

## 运维手册 {#operating-runbook}

| 目标 | 命令 |
| --- | --- |
| 守护进程是否正在运行？ | `omnitron ping` |
| 当前正在运行哪些进程？ | `omnitron status` / `omnitron --json status` |
| 强制关闭 | `omnitron down`（优雅停止）或 `omnitron kill`（强制终止） |
| 应用已更改的守护进程启动策略 | 准备并审核[后端替换](./backend-handoff.md)，或安排重启 |
| 查看锁持有者 | `cat ~/.omnitron/daemon.pid` |
| 检查替换/恢复状态 | `omnitron backend status` |

请勿通过删除 `daemon-state.db` 来重置进程：该数据库保存着项目和节点注册信息、加密密钥库（`state_kv`）、执行意图以及备份索引（任何遗留的 `secrets.enc` 文件都会在首次加载时导入 `daemon-state.db` 并被移除）。仅可在制定并审核了数据丢失与回滚方案后，从经过验证的备份恢复这些存储。对于进程变更，请使用常规的应用和栈生命周期命令。

## 反模式 {#anti-patterns}

- **手动编辑守护进程状态数据库。** 持久化状态存储在 SQLite 数据库（`~/.omnitron/data/daemon-state.db`）中，而非可手动编辑的 JSON 文件。数据库结构可能会随版本演进；直接修改数据可能导致下次重启失败。请优先通过 CLI 驱动状态变更。
- **针对同一个 `~/.omnitron/` 目录运行两个守护进程。** 它们会争夺文件锁。运行多个守护进程需要使用不同的主目录。
- **在未配置 JWT 密钥的情况下暴露 TCP 端口。** 任何能够访问该端口的人至少可以进行检查操作，并在默认角色下执行运维或管理操作。在开放 `9700` 端口之前，请务必先配置身份认证。
- **将 `kill` 当作常规操作。** 强制终止会跳过优雅关闭流程——尚未刷盘的日志可能丢失，子进程也可能被重新托管给 init。请始终先使用 `down`。
- **在守护进程运行时删除锁文件。** 这会导致状态不一致，进而使两个守护进程得以同时启动。

## 更新源码运行时 {#updating-a-source-runtime}

在耦合模式下，守护进程直接监管应用进程。替换守护进程需要一个受控的维护窗口。而常驻所有者可以在后端更新期间保留正在运行的应用。在选择[交接流程](./backend-handoff.md)之前，请先检查报告的执行模式。

1. 记录当前活跃的构建版本、已启用的栈、应用状态以及远程节点进程 ID。保存回滚所需的守护进程配置、账户数据库、项目注册表、运行时依赖及构建产物。保留持久化数据卷和现有的实验注册信息。
2. 单独构建并验证目标修订版本。使用仓库指定的精确 `packageManager` 版本，并使用已安装服务所用的 Node 可执行文件测试原生依赖。确保包管理器位于该服务可访问的永久路径中。
3. 在替换受监控的检出目录之前，先卸载操作系统监管器。等待所有托管的应用进程停止。快进干净的工作副本，并从经过验证的锁文件安装依赖；保留其他分支和本地配置。
4. 从各自的冻结锁文件安装每个源码应用的适配器和 Titan。它们必须解析到同一个物理 Titan 包。守护进程可以使用其自身的 SDK。在升级较旧的安装时，请检查当前活跃所有者的能力。已发布的部署使用其固定的框架产物。
5. 基于同一修订版本构建守护进程和 Console，然后恢复操作系统监管。对照已保存的基线逐一检查每个已启用的栈及其子进程。守护进程开始响应并不意味着其下属应用已全部启动完成。
6. 重新加载 Console，并验证[访问控制](./access.md)、[SSH 主机身份与会话](./terminal.md)、应用健康状况以及审计记录。确认本地升级未影响远程节点进程。

当已记录的包树不可用时，请保持不可变实验清单的完整。应恢复原始环境或创建一个单独注册的实验；修改旧哈希值会破坏其可复现性。

### 执行交接：架构边界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制守护进程拥有 Titan PM 监管器、fork IPC 通道、工作线程和应用路由。fork 工作进程在父进程断开连接时会终止；父进程死亡看门狗和冷启动清理器会强制执行这种所有权约束。简单地禁用 `stopAll` 或复用 PID，要么会丢失进程内工作线程，要么会产生不受管理的孤立进程。

在常驻模式下，一个独立监管的执行所有者使用 Titan PM 在后端替换期间管理应用进程、线程、重启策略、日志捕获、指标以及子进程注册表。Omnitron 保留项目编排和 RBAC，并通过经过身份验证的本地 Netron RPC 进行通信。在控制器附着之前，必须验证私有套接字和持久化的宿主机身份；仅凭 PID 存在并不能作为身份凭证。

所有权转移需要单调递增的隔离纪元（fencing epoch）以及单一的活跃写入者。先准备新控制器，将其期望配置与宿主机的实际注册表进行协调，然后原子性地转移写入者租约。命令均携带纪元和操作标识；宿主机会拒绝旧写入者并对重试请求去重。控制器中断期间，现有工作任务仍会继续受监管，而在完成授权和所有权验证之前，新的变更操作将暂停。遥测数据拥有有界、可观测的缓冲区，并通过确认机制恢复传输，而不会静默丢弃。

使用[后端交接流程](./backend-handoff.md)来检查能力、准备候选实例、切换控制器并验证回滚。迁移现有的耦合工作进程需要一次受控重启；只有已经由执行宿主机接管的工作进程，才能在后续的控制守护进程更新中保持存活。不可变的应用运行时和实验注册信息必须与控制器升级保持隔离。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 守护进程在整体架构中的位置
- [编排器](./orchestrator.md) — 守护进程将应用交由何处托管
- [服务参考](./services-reference.md) — 全部 35 个守护进程 RPC 服务（含导入的 `Health` 共 36 个，外加宿主机本地的 `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — 与该守护进程通信的所有命令
