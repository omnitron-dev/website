---
sidebar_position: 4
id: "zh/omnitron/daemon"
slug: "/zh/docs/omnitron/daemon"
title: "守护进程"
description: "长期运行的监管进程 —— 其生命周期、状态与 RPC 接口。"
locale: "zh"
canonicalId: "omnitron/daemon"
canonicalSha256: "760cb12c992f2e35"
---

# 守护进程 {#daemon}

后端为 CLI、Console 和网状网络（mesh）提供服务。在默认的耦合（coupled）模式下，它同时拥有应用进程的所有权。按需启用的常驻（resident）执行模式会将这些进程保留在独立的宿主（owner）中，从而可以在不重启应用进程的情况下替换后端。有关初始维护窗口、受支持的环境、构建产物校验与恢复机制，请参阅[后端替换](./backend-handoff.md)。

下文所述的生命周期针对耦合模式。在常驻模式下，后端退出会保留宿主；但显式关闭仍会停止所有应用。

基于 `src/daemon/` 核验：

:::filetree{title="daemon/"}
- `daemon.ts` — 主守护进程类
- `daemon.rpc-service.ts` — 面向 Netron 的服务
- `daemon.module.ts` — Titan 模块装配
- `daemon-client.ts` — 类型化 RPC 客户端（供 CLI 使用）
- `daemon-entry.ts` — 独立入口文件
- `daemon-scheduler.ts` — 周期性任务调度器
- `pid-manager.ts` — PID 文件锁与存活状态巡检
- `daemon-state-store.service.ts` — 事务型 SQLite 状态存储
- `state-store.ts` — 应用快照与执行意图
- `execution-owner.ts` — 独立的应用宿主
- `backend-supervisor.ts` — 后端守护程序（guardian）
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

主节点（master）会在 Titan 急切初始化各提供者（provider）之前准备好控制面数据库。前台 CLI、后台分离式（detached）CLI 以及原生监管均共用这一路径。若配置了 `OMNITRON_DATABASE_URL`，则会直接使用所提供的数据库，而不会创建本地 PostgreSQL 容器。`--no-infra` 会跳过 Docker 资源置备，但仍会通过共享的 Kysera 迁移运行器初始化主节点数据库模式（schema）。从节点（slave）保持其 SQLite 生命周期，不会连接 PostgreSQL。

在后端交接期间，此阶段仅验证数据库模式兼容性，不会执行置备或迁移。数据库或迁移失败会在认领常驻宿主或发布监听器之前中止启动，并在启动诊断信息中保留具体原因。请在替换后端之前提前准备好数据库模式变更。

`omnitron up` 会启动一个后台分离的守护进程，并释放子进程和 IPC 事件循环引用。CLI 在完成就绪检查后退出，而守护进程继续在后台运行。启动期间的标准错误输出（stderr）会被追加到该命令报告的启动日志中，包括在 RPC 就绪前发生的失败信息。

Nodes API 为每个已注册节点公开了 `getNodeDaemonStatus`、`getNodeDaemonHealth` 和 `getNodeDaemonMetrics`。本地请求使用与 CLI 相同的实时守护进程读取器；远程请求则通过经过身份认证的网状网络进行通信。`reachable: false` 包含失败原因且不返回结果数据。它并非健康状况判定，且远程请求失败时绝不会回退使用本地节点的数据。

### 启动期间的关闭处理 {#shutdown-during-startup}

守护进程会在 Titan 安装其信号处理器之前先注册清理逻辑。如果在启动期间收到 `SIGTERM` 或 `SIGINT`，它会停止启动新的启动阶段和已启用的技术栈。Titan 的首个关闭任务会等待当前启动操作以及任何正在进行中的健康监控拉起或重启完成，然后才由清理流程关闭相关资源。现有的 Titan 关闭超时限制依然生效：无法在限期内完成的操作将被报告为关闭失败，而非清理成功。

被中断的启动过程不会广播 `daemon.started`，也不会宣告替换后端已就绪。如果在等待关闭期间有实际操作发生错误，启动诊断信息仍会保持为错误状态。当仅后端终止时，常驻宿主下的应用会继续运行；而显式执行 `omnitron down` 仍会请求关闭应用。事件循环监控和重载信号处理器会随后端一同销毁。

## PID 管理器 —— `pid-manager.ts` {#pid-manager--pid-managerts}

负责管理守护进程锁文件 `~/.omnitron/daemon.pid`。核心职责包括：

- **启动时获取**：以独占打开（exclusive open）方式将 `process.pid` 写入该文件。如果文件已存在且其中的 PID 仍处于存活状态，则中止启动。
- **签名校验**：PID 文件记录了 `${process.pid}\n${process.argv[1]}\n`（PID 加上入口脚本路径，即 `PidManager.currentSignature()`）。在向运行中的进程发送信号（`SIGTERM`/`SIGKILL`）之前，`PidManager` 会校验其当前的操作系统进程生命周期（`readProcessLifetime(pid)`），从而确保绝不会误向被系统复用的 PID 发送信号。
- **按需清理过期锁**：`cleanupStale(socketPath)` 会按需（例如在执行 `omnitron up` 和 `awaitExit` 期间）检查进程存活状态与套接字可达性，若此前的锁持有者崩溃而未释放锁，则予以回收。
- **退出时释放**：在收到 `SIGTERM` / `SIGINT` 或正常退出时释放锁文件。

当 `omnitron up` 报告“daemon already running”时，正是此处触发了检查。

## 状态存储 —— `state-store.ts` {#state-store--state-storets}

将守护进程的执行意图持久化至**基于 SQLite 的**键值行中（`DaemonStateStore`，`state_kv` 键为 `orchestrator:persisted-state`），与守护进程的其他状态存储（PID 锁、项目注册表、节点注册表、备份索引）同处一地。SQLite 的 WAL 模式事务消除了传统 `fsync` + 原子重命名 JSON 方案所防范的写入撕裂（torn-write）风险。所有写入均通过内部的 Promise 链串行化，因此连续调用 `save()` 绝不会交错冲突；调用方使用同步风格的 API，而实际写入操作则在后台异步等待完成。

每个持久化的应用条目均记录了 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 和 `port`：

| 模式        | 适用场景                                            | 结构布局                                           |
| ----------- | --------------------------------------------------- | -------------------------------------------------- |
| `classic`   | 应用通过经典启动器启动（单次 fork）                 | 每个应用对应一个 PID 与状态                        |
| `bootstrap` | 应用通过 PM 监管器启动（按进程管理）                | 按进程记录 PID 与状态，由父级应用聚合              |

**旧版迁移。** 在启用基于 SQLite 实现的首次启动时，如果存在旧的 `~/.omnitron/state.json` 文件，系统会读取它一次，将其迁移到 SQLite 数据行中，然后删除该文件。此后该 JSON 文件不会再重新生成。

每次发生状态转换（启动、停止、崩溃、重启）时都会持久化状态。即使守护进程自身发生崩溃，该数据行仍会保持在一致状态——下次启动时，守护进程会重新水合（rehydrate）状态，并重新拉起此前正在运行的应用。

### 文件权限与 SQLite 锁 {#file-permissions-and-sqlite-locks}

在 POSIX 系统上，状态数据、恢复凭证以及日志流水（log journal）均使用仅限所有者访问的目录（`0700`）和文件（`0600`）。对已打开的 SQLite 数据库进行权限检查时，只会读取元数据，而不会打开或关闭其他文件描述符。关闭同一 inode 的任何描述符都可能取消该进程持有的 SQLite 锁，即便该描述符只是为了收紧权限而打开的也是如此（参见 [SQLite 锁机制指南](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

如果现有权限需要修复，Omnitron 会在一个独立的短生命周期 Node 进程中执行不跟随符号链接（no-follow）且校验所有者的操作，并验证结果。已处于私有权限状态的数据库无需启动子进程。符号链接和额外的硬链接均会被拒绝。Windows 下的等效保护依赖于操作系统的 ACL；POSIX 权限模式不会在 Windows 上建立访问控制。

对于运行中的数据库，请使用 SQLite 的在线备份 API。切勿复制、替换或删除运行中数据库的 WAL/SHM 文件。仅保存在内存中的恢复状态不足以作为激活依据：数据库模式转换需要一份当前有效的、可持久读取的凭证，用于标识正在运行的后端与宿主。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 会针对已编译的运行时校验跨进程写入互斥、重复读取、已提交数据的可见性及文件权限；CI 构建会在合入变更前执行该测试。使用 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 的受信任批处理调度器会应用相同的 `0700`/`0600` 单链接不变量，并启用 SQLite 防御模式（`enableDefensive`）。

## 守护进程调度器 —— `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

这是一组注册到 `titan-scheduler` 并与守护进程生命周期绑定的轻量级周期性任务。`registerDaemonJobs()` 会装配以下任务：

| 任务                 | 调度周期                                         | 说明                                         |
| -------------------- | ------------------------------------------------ | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（默认 5 秒）       | 轮询应用状态并通过 `titan-metrics` 记录（在带有虚拟 `storageRoots` 的受管主节点上，受 [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection) 门控约束） |
| `log-rotation`       | 60 秒                                            | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 分钟                                           | 仅限主节点（依赖认证服务 / PG）              |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（默认 15 秒）  | 主节点和从节点均运行（准入时立即执行一次，随后按 `healthCheckInterval` 周期运行） |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（默认 15 秒）  | 仅限主节点（依赖 PG）                        |

在未装配认证 / 告警 / 集群（fleet）服务的独立单节点部署环境中，仅限主节点的任务会被跳过。

## 守护进程配置 {#daemon-configuration}

守护进程自身的配置（非项目或生态配置）位于 `DEFAULT_DAEMON_CONFIG` 对象中——大多数运维人员无需修改这些配置。各项默认值如下：

| 字段                                 | 默认值                                          |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                      |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file`（实时密钥库位于 SQLite `daemon-state.db` 中） |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（旧版导入路径）       |
| `healthMonitor.intervalMs`           | `60 000`（每分钟 1 次）                         |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` `5 000`、`sshTimeout` `10 000`、`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays`        | `90`（在线时长历史记录）                        |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（每个进度条分段 24 小时）          |

可通过 `omnitron up` 的 CLI 标志或守护进程配置文件覆盖（高级选项——不属于项目生态配置）。

### 控制台请求限制 {#console-request-limits}

守护进程在 HTTP 和 WebSocket 之间共享同一个 Netron 限流器。请在守护进程设置中配置 `requestRateLimit`。其默认值为每 60 秒窗口内每个客户端 3,000 次请求，总计 6,000 次请求。切换传输方式或打开另一个标签页会消耗同一配额。旧版 `httpRateLimit` 设置同样覆盖这两个监听器。如果两者同时存在，则优先使用 `requestRateLimit`。

控制台网关会在 HTTP 和 WebSocket 上覆写 `X-Forwarded-For` 和 `X-Real-IP`。在默认的 `trustProxy: false` 配置下，位于同一代理后的客户端共享该代理的套接字地址配额。仅当对上游监听器的访问被限制为仅限该受信任代理时，才应设置 `trustProxy: true`。本地管理用 Unix 套接字拥有独立的操作系统访问边界。[Netron 请求预算](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 接口 —— `OmnitronDaemon` 服务 {#rpc-surface--omnitrondaemon-service}

守护进程在 Netron 总线上注册了 `@Service({ name: 'OmnitronDaemon' })`。已根据 [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/src/daemon/daemon.rpc-service.ts) 核验。

守护进程会为每个请求检查以下角色权限。

| 角色         | 成员                                 | 方法                                                                    |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制平面只读 | `viewer`、`operator`、`admin`、已认证的 `service_role` | `list`、`getApp`、`status`、`getMetrics`、`getHealth`、`getLogs`、`inspect`、`inspectInstalledArtifacts`、`getDependencyGraph`、`getWatchStatus`、`inspectSourceWatch` |
| 控制平面操作 | `operator`、`admin`、已认证的 `service_role` | `getEnv`（脱敏值）、`attestApplicationOwner` |
| `operator`   | `operator`、`admin`                  | `startApp`、`startAll`、`stopApp`、`stopAll`、`restartApp`、`restartAfterChange`、`restartAll`、`reloadApp`、`scale`、`enableWatch`、`disableWatch`、`suspendSourceWatch`、`resumeSourceWatch` |
| `admin`      | 仅限 `admin`                         | `shutdown`、`reloadConfig`、`setMetricsEnabled`、`exec`、`revealEnv` |
| 匿名         | 任何拥有套接字访问权限的调用方       | `ping`（allowAnonymous） |

### 按意图分类的方法 {#methods-by-intent}

#### 应用生命周期（`operator`） {#app-lifecycle-operator}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` 需要显式指定已声明的进程池进程以及一个正安全整数。它会返回现有的 `ProcessInfoDto`；请读取 `processes` 以获取所选进程池观测到的 `instances` 和保持不变的 `declaredInstances`。扩缩容调整会持续到下次重启，并保持自动扩缩容处于启用状态。属主会强制执行进程池配置的上下限，且必须声明 `processPoolResize@1`；较旧版本的属主会在发生变更前拒绝该操作。当属主保持不变时，此可选能力不会阻碍后端更新。

`restartAfterChange` 是 SDK 监听模式使用的自动源码刷新操作。请提供规范的应用名称，以及在 `getWatchStatus()` 中观测到的代次（generation）和声明修订版（declaration revision）。执行属主必须声明 `sourceRefresh@1`；它会在重启前拒绝过期绑定、已禁用监听的应用以及固定版本（pinned release）应用。响应为属主返回的精确 `SourceRefreshReceipt`：`{ process, source }`。`process` 确认了新的在线代次；`source` 则携带着同一代次及其 `name`、`directory` 和 `definitionRevision`。不得使用后续的清单读取来替代此确认回执。仅凭构建成功并不足以证明应用已加载该构建。应用健康探针仍独立于此刷新回执之外。

#### 状态检查（`viewer`） {#inspection-viewer}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`（每个应用的条目均包含可选的 `observedAt`） |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 每个应用的已安装产物证据         |
| `getDependencyGraph({ name })`                                  | 依赖图对象                       |
| `inspectSourceWatch({ name })`                                  | 应用当前的源码观测状态及最近一次属主回执 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 属主与环境检查 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 返回所观测属主的纯净构建戳（clean build stamp）。节点会检查其活跃的控制器租约。对于旧版属主，它会先验证受监管进程和密封运行时，然后再重新检查租约。常规状态轮询不执行磁盘扫描。参见[应用发布准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 返回脱敏后的环境变量值。`revealEnv({ name })` 需要管理员权限，且仅在审计数据库确认写入后才会释放明文值。没有审计存储的节点仍可返回脱敏值。

#### 监听控制（`operator`） {#watch-control-operator}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | 暂停单个应用的源码观测并返回其回执 |
| `resumeSourceWatch`                                             | 恢复由该回执标识的监听注册       |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理操作（`admin`） {#admin-admin}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 心跳检测（匿名） {#heartbeat-anonymous}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 底层通道（`admin`） {#rpc-plumbing-admin}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（所调用方法返回的任意值） |

`omnitron exec api users findById u_42` 即通过 `exec` 路由执行。该操作受 **admin 权限限制**——在托管应用上调用任意方法属于特权操作。

## 鉴权流程 {#auth-flow}

不同传输方式刻意采用了差异化的鉴权机制：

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

Unix 套接字跳过鉴权是**刻意设计的**：`0o600` 文件权限意味着只有运行守护进程的 UID 才能打开它。只要操作系统允许你向该套接字写入，守护进程就信任该请求。而 TCP 和 HTTP 始终需要 JWT 认证。

## 守护进程客户端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

运维 API 通过 `@omnitron-dev/omnitron/operations` 暴露强类型本地客户端。它连接到守护进程属主的 Unix 套接字，并拥有与本地 CLI 相同的权限。请将其保留在运维主机上，切勿放入浏览器代码中。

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

本地客户端与集群 TCP 客户端共享连接生命周期管理。并发调用会共享同一次连接尝试；保留的服务句柄会在后端替换后重新连接。连接建立、可达性检测和连接拆除各自设有独立的超时上限。正在传输中的响应若发生丢失，该调用将被拒绝且不会自动重放。`@omnitron-dev/omnitron/operations` 还导出了 `LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning`、`compileCustomRoutes` 以及 `verifyLocalAssets`（`LocalAssetProof`），用于主机自动化、静态资源验证和能力检查。在升级跨后端替换仍保留客户端的应用程序之前，请参阅[长生命周期 RPC 客户端](./backend-handoff.md#long-lived-rpc-clients)。

## 自动重启与退避 {#auto-restart-and-backoff}

应用程序会继承生态配置中的 `supervision` 设置，也可通过 `apps[].restartPolicy` 为单个应用覆盖这些设置。默认情况下，在一个 60 秒的滚动时间窗口内最多可发起 5 次自动重启。首次重试等待 1 秒，同一窗口内的后续重试采用指数退避策略，最长等待 30 秒。在应用的重启策略中设置 `maxRestarts: 0` 或 `enabled: false` 即可禁用自动重试。

如果传统脚本用尽重试次数后再次失败，属主会将其标记为 `crashed`，触发 `app:escalated` 事件，并等待十分钟后重置配额再次尝试。对于由 Titan 托管的子进程，配额耗尽将终止该子进程的自动恢复流程；关键子进程的故障则会向上升级给其监管器处理。

在退避或冷却期间，可使用 `omnitron stop <app>` 取消待执行的启动。在收到新的启动请求之前，该应用将保持停止状态。准备就绪后，运行 `omnitron start <app>` 即可。对于已停止的堆栈，请使用 `omnitron stack start <project> <stack>` 统一恢复其下的所有应用。

## 故障场景 {#failure-scenarios}

| 场景                                      | 守护进程的行为                                                    |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 传统应用在执行停止请求期间退出            | 将应用标记为已停止                                                |
| 传统应用意外退出                          | 记录退出事件并应用已配置的重启策略                                |
| 子进程挂起（无心跳）                      | 健康探测失败；在宽限期后重启                                      |
| 守护进程自身崩溃                          | systemd / launchd 将其重新拉起；从持久化的 SQLite 状态恢复现场    |
| 锁文件中的 PID 仍存活但守护进程已挂起     | `omnitron kill` 强制移除锁文件                                    |
| 两个 `omnitron up` 发生竞态               | 后者获取 PID 锁失败；报错退出                                     |
| 持久化状态时存储发生故障                  | 记录 error 级别日志；内存状态继续运行；在下次刷盘时重试           |
| 磁盘已满                                  | 状态持久化与日志写入将显式报错失败                                |
| 集群分区（cluster.enabled）               | 被分区的控制器失去其 PostgreSQL 租约权限并降级为从节点；工作节点拒绝无隔离保护或旧纪元的操作（请参阅[集群故障转移](./cluster.md#connectivity-loss-and-database-failover)） |

## 运维手册 {#operating-runbook}

| 目标                                  | 命令                                                               |
| ------------------------------------- | ------------------------------------------------------------------ |
| 守护进程是否在运行？                  | `omnitron ping`                                                    |
| 当前正在运行哪些任务？                | `omnitron status` / `omnitron --json status`                       |
| 强制关闭                              | `omnitron down`（优雅关闭）或 `omnitron kill`（强制终止）          |
| 应用已更改的守护进程启动策略          | 准备并审查[后端替换](./backend-handoff.md)，或安排一次重启         |
| 查看锁持有者                          | `cat ~/.omnitron/daemon.pid`                                       |
| 检查替换/恢复状态                     | `omnitron backend status`                                          |

切勿通过删除 `daemon-state.db` 来重置进程：该数据库保存了项目与节点注册信息、加密密钥库（`state_kv`）、执行意图以及备份索引（任何遗留的 `secrets.enc` 文件都会在首次加载时导入 `daemon-state.db` 并被移除）。仅可在制定并审查完数据丢失与回滚方案后，从经过验证的备份中恢复这些存储。如需变更进程状态，请使用常规的应用及堆栈生命周期命令。

## 反模式 {#anti-patterns}

- **手动编辑守护进程状态数据库。** 持久化状态存储在 SQLite
  数据库（`~/.omnitron/data/daemon-state.db`）中，而非可手动编辑的
  JSON 文件。数据库模式可能会演进；直接修改它可能会导致下次重启失败。
  请优先使用 CLI 来驱动状态变更。
- **针对同一个 `~/.omnitron/` 运行两个守护进程。** 它们会争抢锁文件。
  运行多个守护进程需要分别指定不同的主目录。
- **在未配置 JWT 密钥的情况下暴露 TCP 端口。** 任何能够访问该端口的人
  至少可以进行检查操作，并在使用默认角色时获得操作/管理员权限。
  在开放 `9700` 端口之前，请务必先配置身份认证。
- **将 `kill` 当作常规操作。** 强制终止会跳过优雅关闭流程——未落盘的
  日志可能会丢失，子进程也可能会被重新托管给 init 进程。请先使用 `down`。
- **在守护进程运行期间删除锁文件。** 这会导致状态不一致，进而可能使
  两个守护进程随后同时启动。

## 更新源码运行时 {#updating-a-source-runtime}

在耦合模式下，守护进程直接监管应用进程，因此替换它需要一个受控的维护窗口。常驻属主则可以在跨后端更新期间保留正在运行的应用。在选择[交接流程](./backend-handoff.md)之前，请先检查系统报告的执行模式。

1. 记录当前的活跃构建版本、已启用的堆栈、应用状态以及远程节点进程 ID。保存回滚所需的守护进程配置、账户数据库、项目注册表、运行时依赖及构建产物。保留持久化数据卷以及现有的实验注册记录。
2. 单独构建并验证目标版本。使用仓库指定的精确 `packageManager` 版本，并使用已安装服务所用的 Node 可执行文件测试原生依赖。确保包管理器位于该服务可访问的永久路径中。
3. 在替换受监控的检出目录之前卸载 OS 监管器，并等待由其托管的应用进程停止运行。对干净的工作副本执行快进更新，并依据经过验证的锁文件安装依赖；保留其他分支和本地配置。
4. 从冻结锁文件中为每个源码应用安装适配器和 Titan。它们必须解析为同一个物理 Titan 包。守护进程可以使用其自身的 SDK。在升级旧版本安装时，请检查当前活跃属主的能力。已发布的部署环境则使用其固定的框架构建产物。
5. 基于同一代码修订版本构建守护进程和 Console，然后恢复 OS 监管。对照先前保存的基线逐一核对每个已启用的堆栈及其子进程。守护进程响应正常并不意味着其下的应用已全部启动完成。
6. 重新加载 Console，并验证[访问控制](./access.md)、[SSH 主机身份与会话](./terminal.md)、应用健康状况以及审计记录。确认本地升级未对远程节点进程造成影响。

当所记录的包目录树不可用时，请保持不可变实验清单原封不动。请恢复原始环境或创建一个单独注册的新实验；修改旧的哈希值会破坏其可复现性。


### 执行交接：架构边界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制守护进程拥有 Titan PM 监管器、fork IPC 通道、工作线程以及应用路由。当父进程断开连接时，fork 工作进程会随之终止；父进程死亡看门狗与冷启动清理器会强制执行这种所有权约束。单纯禁用 `stopAll` 或复用 PID，要么会丢失进程内工作线程，要么会产生不受管理的孤立进程。

在常驻模式下，一个独立托管的执行属主会在后端替换期间使用 Titan PM 来管理应用进程、线程、重启策略、日志采集、指标以及子进程注册表。Omnitron 保留项目编排与 RBAC 权限控制，并通过经过身份认证的本地 Netron RPC 进行通信。控制器在接入之前必须经过私有套接字与持久化主机身份的验证；仅凭 PID 存在本身不能作为身份凭证。

所有权移交需要单调递增的隔离纪元以及唯一的活跃写入者。先准备新控制器，将其期望配置与主机的实际注册表进行协调，随后原子性地移交写入者租约。命令中会携带纪元与操作标识；主机会拒绝旧写入者并对重试请求进行去重。当控制器发生故障时，现有工作负载仍处于托管状态，而新的变更操作会暂停，直至授权与所有权重新通过验证。遥测数据具备有界且可观测的缓冲区，并在恢复时通过确认机制续传，而不会静默丢失。

请使用[后端交接流程](./backend-handoff.md)检查能力、准备候选实例、切换控制器并验证回滚。迁移现有的耦合工作进程需要一次受控重启；只有已经归属于执行主机的工作进程才能在后续的控制守护进程更新中继续存活。不可变的应用运行时与实验注册信息必须与控制器升级保持隔离。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 守护进程在整体架构中的定位
- [编排器](./orchestrator.md) — 守护进程将应用交接给谁进行管理
- [服务参考](./services-reference.md) — 全部 35 个守护进程 RPC 服务（包含引入的 `Health` 为 36 个，另加主机本地的 `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — 与该守护进程交互的所有命令
