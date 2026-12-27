---
sidebar_position: 4
id: "zh/omnitron/daemon"
slug: "/zh/docs/omnitron/daemon"
title: "守护进程"
description: "长期运行的监控器——其生命周期、状态与 RPC 接口。"
locale: "zh"
canonicalId: "omnitron/daemon"
canonicalSha256: "b30f0cebbd1a4b26"
---

# 守护进程 {#daemon}

后端为 CLI、Console 和网格（mesh）提供服务。在默认的耦合模式下，它同时管理应用进程。若选择启用常驻执行（resident execution），则会将这些进程交由独立的持有者管理，从而使后端能够在不重启应用进程的情况下完成替换。有关初始维护窗口、支持的环境、产物校验与恢复流程，请参阅[后端替换](./backend-handoff.md)。

下文描述的是耦合模式下的生命周期。在常驻模式下，后端下线会保留持有者；而显式关闭操作仍会停止应用。

以下内容基于 `src/daemon/` 验证：

:::filetree{title="daemon/"}
- `daemon.ts` — 主守护进程类
- `daemon.rpc-service.ts` — 面向 Netron 的服务
- `daemon.module.ts` — Titan 模块装配
- `daemon-client.ts` — 带类型的 RPC 客户端（供 CLI 使用）
- `daemon-entry.ts` — 独立入口文件
- `daemon-scheduler.ts` — 周期性任务调度器
- `pid-manager.ts` — PID 文件锁与存活性巡检
- `daemon-state-store.service.ts` — 事务性 SQLite 状态存储
- `state-store.ts` — 应用快照与执行意图
- `execution-owner.ts` — 独立的应用持有者
- `backend-supervisor.ts` — 后端守护监护器
- `backend-upgrade.ts` — 经校验的后端交接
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

主节点（master）会在 Titan 急切初始化提供程序之前准备其控制面数据库。前台 CLI、后台分离式 CLI 以及原生进程监护共用这一路径。若配置了 `OMNITRON_DATABASE_URL`，则会直接使用所提供的数据库，而不会创建本地 PostgreSQL 容器。`--no-infra` 会跳过 Docker 置备，但仍会通过共享的 Kysera 迁移运行器初始化主节点 schema。从节点（slave）保持其 SQLite 生命周期，不会连接到 PostgreSQL。

在后端交接期间，此阶段仅验证 schema 兼容性，不执行置备或迁移。若发生数据库或迁移失败，启动会在认领常驻持有者或发布监听器之前终止，并在启动诊断信息中保留具体原因。请在替换后端之前预先准备好 schema 变更。

`omnitron up` 会启动一个后台分离的守护进程，并释放子进程和 IPC 事件循环引用。CLI 在完成就绪检查后退出，而守护进程继续运行。启动期间的标准错误输出（stderr）会追加到该命令报告的启动日志中，包括在 RPC 可用之前发生的失败信息。

Nodes API 为每个已注册节点公开了 `getNodeDaemonStatus`、`getNodeDaemonHealth` 和 `getNodeDaemonMetrics`。本地请求使用与 CLI 相同的实时守护进程读取器；远程请求则通过经过身份认证的网格转发。`reachable: false` 会包含失败原因且不返回结果。它并不是健康状况判定，且远程请求失败时绝不会回退使用本地节点的数据。

### 启动期间关闭 {#shutdown-during-startup}

守护进程会在 Titan 安装其信号处理器之前注册清理逻辑。如果在启动期间收到 `SIGTERM` 或 `SIGINT`，它将停止开启新的启动阶段和已启用的栈（stack）。Titan 的首个关闭任务会等待当前启动操作以及任何正在进行中的健康监控器拉起或重启完成，然后再由清理逻辑关闭相关资源。既有的 Titan 关闭超时限制仍然适用：无法完成的操作会被报告为关闭失败，而非成功清理。

被中断的启动不会广播 `daemon.started` 或替换后端的就绪状态。如果在关闭挂起期间有实际操作失败，启动诊断信息仍会保持为错误状态。当仅后端终止时，常驻持有者下的应用会继续运行；显式执行 `omnitron down` 仍会请求关闭应用。事件循环监控与重载信号处理器会随后端一同销毁。

## PID 管理器 — `pid-manager.ts` {#pid-manager--pid-managerts}

负责管理守护进程锁文件 `~/.omnitron/daemon.pid`。职责包括：

- 启动时**获取**：以独占打开方式将 `process.pid` 写入该文件。如果文件已存在且其中的 PID 仍处于存活状态，则中止启动。
- **签名校验**：文件包含进程启动签名（PID + 启动时间指纹）。若发现与被系统复用的新进程具有相同数值的陈旧 PID，会将其识别并视为已终止进程。
- **存活性巡检**：定期检查以确保锁持有者仍然存活；如果持有者在未释放锁的情况下崩溃，则回收该锁。
- 在收到 `SIGTERM` / `SIGINT` 或正常退出时**释放**锁。

当 `omnitron up` 报告 "daemon already running" 时，触发的正是这项检查。

## 状态存储 — `state-store.ts` {#state-store--state-storets}

将守护进程意图持久化到**基于 SQLite 的**键值行（`DaemonStateStore`，`state_kv` 键名为 `orchestrator:persisted-state`），该存储与守护进程的其他状态表面（PID 锁、项目注册表、节点注册表、备份索引）位于同一位置。SQLite WAL 模式事务消除了过去通过 `fsync` + 原子重命名 JSON 方案来防范的部分写入（torn-write）风险。写入操作通过内部 Promise 链串行化，因此连续的 `save()` 调用绝不会交错执行；调用方使用同步 API，实际写入则在后台异步等待完成。

每个持久化的应用条目都会记录 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 和 `port`：

| 模式        | 触发时机                                                | 布局                                                   |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | 应用通过经典启动器启动（单次 fork）                     | 每个应用对应一个 PID + 状态                            |
| `bootstrap` | 应用通过 PM 监控器启动（按进程）                        | 每个进程对应一个 PID + 状态，父应用负责聚合            |

**旧版迁移。** 在基于 SQLite 的代码首次启动时，如果存在旧的 `~/.omnitron/state.json`，系统会读取一次该文件、将其迁移到 SQLite 行中，随后删除该文件。此后该 JSON 文件不会再出现。

每次状态转换（启动、停止、崩溃、重启）都会持久化状态。即使守护进程自身发生崩溃，数据库行仍会保持一致状态——在下次启动时，守护进程会重新水合（rehydrate）状态并重新启动此前正在运行的应用。

### 文件权限与 SQLite 锁 {#file-permissions-and-sqlite-locks}

在 POSIX 系统上，状态、恢复证书和日志记录均使用仅限所有者访问的目录（`0700`）和文件（`0600`）。对已打开的 SQLite 数据库进行权限检查时，只会检测元数据，而不会打开或关闭其他文件描述符。关闭指向同一 inode 的任何描述符都可能导致进程的 SQLite 锁失效，哪怕打开该描述符仅是为了收紧权限（参见 [SQLite 锁机制指南](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

如果现有权限需要修复，Omnitron 会在独立的短生命周期 Node 进程中执行不跟随符号链接且校验所有者的操作，并验证结果。已设为私有的数据库无需启动子进程。符号链接和额外的硬链接会被拒绝。Windows 上的等效保护依赖于操作系统 ACL；POSIX 权限模式不会建立 Windows 访问控制。

请使用 SQLite 的在线备份 API 来备份运行中的数据库。切勿复制、替换或删除运行中数据库的 WAL/SHM 文件。仅保存在内存中的恢复状态不足以作为激活依据：schema 转换需要一份当前有效的、可持久读取的证书，用以标识正在运行的后端和持有者。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 会针对编译后的运行时检查跨进程写入互斥、重复读取、已提交可见性以及文件权限；CI 构建会在合入变更前运行该测试。

## 守护进程调度器 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

一组注册在 `titan-scheduler` 上并与守护进程生命周期绑定的小型周期性任务。`registerDaemonJobs()` 会装配以下任务：

| 任务                 | 频率                                           | 说明                                         |
| -------------------- | ---------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（默认 5 s）      | 轮询应用状态，通过 `titan-metrics` 记录      |
| `log-rotation`       | 60 s                                           | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 min                                          | 仅限主节点（需要认证服务 / PG）              |
| `alert-evaluation`   | `monitoring.healthCheck.interval`（默认 15 s） | 仅限主节点（需要 PG）                        |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval`（默认 15 s） | 仅限主节点（需要 PG）                        |

在未装配认证 / 告警 / 集群（fleet）服务的独立单节点部署中，仅限主节点的任务会被跳过。

## 守护进程配置 {#daemon-configuration}

守护进程自身的配置（而非项目 / ecosystem 配置）位于 `DEFAULT_DAEMON_CONFIG` 对象中——大多数运维人员无需修改它。配置值如下：

| 字段                                 | 默认值                                          |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port`（TCP）                        | `9700`                                          |
| `host`（TCP）                        | `127.0.0.1`                                     |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                      |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file`                                          |
| `secrets.path`                       | `~/.omnitron/secrets.enc`                       |
| `healthMonitor.intervalMs`           | `60 000`（每分钟 1 次）                         |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.retentionDays`        | `90`（在线时长历史记录）                        |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（每个柱状分段 24 小时）            |

可通过 `omnitron up` 的 CLI 参数或守护进程配置文件进行覆盖（高级用法——不属于项目 ecosystem 配置）。

### Console 请求限制 {#console-request-limits}

守护进程在 HTTP 和 WebSocket 之间共享同一个 Netron 限流器。请在守护进程设置中配置 `requestRateLimit`。其默认值为每个 60 秒窗口期内单客户端 3,000 次请求、总计 6,000 次请求。切换传输方式或打开另一个标签页都会消耗同一配额。旧版的 `httpRateLimit` 设置同样覆盖这两个监听器。如果两个设置同时存在，则以 `requestRateLimit` 为准。

Console 网关会覆写 HTTP 和 WebSocket 上的 `X-Forwarded-For` 和 `X-Real-IP`。在默认的 `trustProxy: false` 设置下，位于同一代理后的客户端将共享该代理套接字地址的配额。仅当对上游监听器的访问已严格限制为仅允许该受信任代理时，才应设置 `trustProxy: true`。本地管理 Unix 套接字拥有独立的操作系统访问边界。[Netron 请求配额](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 接口 — `OmnitronDaemon` 服务 {#rpc-surface--omnitrondaemon-service}

守护进程在 Netron 总线上注册了 `@Service({ name: 'OmnitronDaemon' })`。已通过 [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/src/daemon/daemon.rpc-service.ts) 验证。

守护进程会针对每个请求检查以下角色权限。

| 角色 | 成员 | 方法 |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制平面读取 | `viewer`、`operator`、`admin`、已认证的 `service_role` | `list`、`getApp`、`status`、`getMetrics`、`getHealth`、`getLogs`、`inspect`、`inspectInstalledArtifacts`、`getDependencyGraph`、`getWatchStatus` |
| 控制平面操作 | `operator`、`admin`、已认证的 `service_role` | `getEnv`（脱敏后的值）、`attestApplicationOwner` |
| `operator` | `operator`、`admin` | `startApp`、`startAll`、`stopApp`、`stopAll`、`restartApp`、`restartAfterChange`、`restartAll`、`reloadApp`、`scale`、`enableWatch`、`disableWatch` |
| `admin` | 仅 `admin` | `shutdown`、`reloadConfig`、`setMetricsEnabled`、`exec`、`revealEnv` |
| 匿名 | 任何拥有套接字访问权限的客户端 | `ping`（allowAnonymous） |

### 按意图分类的方法 {#methods-by-intent}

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

`scale` 需要显式声明进程池中的进程和一个正安全整数。它返回现有的 `ProcessInfoDto`；可读取 `processes` 来查看所选进程池观测到的 `instances` 以及保持不变的 `declaredInstances`。扩缩容效果持续到下次重启，并保持自动扩缩容处于启用状态。所有者会强制执行该进程池配置的上下限，且必须声明支持 `processPoolResize@1`；旧版所有者会在变更前拒绝操作。当所有者保持不变时，这项可选能力不会阻碍后端更新。

`restartAfterChange` 是 SDK 监听模式所使用的自动源码刷新操作。调用时需提供在 `getWatchStatus()` 中观测到的规范应用名称、代次（generation）和声明修订版本（definitionRevision）。执行所有者必须声明支持 `sourceRefresh@1`；它会在重启前拒绝过期的绑定、已禁用监听的应用以及固定版本的应用。响应结果为所有者的精确 `SourceRefreshReceipt`：`{ process, source }`。`process` 确认一个新的在线代次；`source` 携带该同一代次及其 `name`、`directory` 和 `definitionRevision`。不得用后续的清单读取替代此确认回执。仅凭构建成功不足以证明应用已加载新构建。应用健康探测与刷新回执保持相互独立。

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
| `inspectInstalledArtifacts({ names })` | 每个应用的已安装构建产物证据 |
| `getDependencyGraph({ name })` | 依赖图对象 |
| `inspectSourceWatch({ name })` | 应用当前的源码观测状态与最近一次所有者回执 |
| `getWatchStatus()` | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 所有者与环境检查 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 返回所观测所有者的干净构建标记。节点会检查其活跃控制器租约。对于旧版所有者，它会在再次检查租约前验证受管进程和封装运行时。常规状态轮询不会执行磁盘扫描。参见[应用发布准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 返回经过脱敏的环境变量值。`revealEnv({ name })` 需要管理员权限，且仅在审计数据库确认写入后才会释放明文值。没有审计存储的节点仍可返回脱敏后的值。

#### 监听控制（`operator`） {#watch-control-operator}

| 方法 | 返回值 |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })` | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 暂停单个应用的观测并返回其回执 |
| `resumeSourceWatch` | 恢复由该回执标识的注册 |
| `disableWatch()` | `{ success: boolean }` |

#### 管理操作（`admin`） {#admin-admin}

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

`exec` 是 `omnitron exec api users findById u_42` 的底层路由通道。它受 **admin 权限门控** —— 在受管应用上调用任意方法属于特权操作。

## 认证流程 {#auth-flow}

认证机制在不同传输层之间进行了刻意划分：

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

Unix 套接字跳过认证是**刻意设计**：文件权限模式 `0o600` 意味着只有守护进程所属的 UID 才能打开它。如果操作系统信任你向该套接字写入数据，守护进程便会信任该请求。TCP 和 HTTP 传输则始终需要 JWT。

## 守护进程客户端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

操作员 API 通过 `@omnitron-dev/omnitron/operations` 暴露强类型的本地客户端。它连接到守护进程所有者的 Unix 套接字，并具有与本地 CLI 相同的权限。请仅在操作员主机上使用它，切勿放入浏览器代码中。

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

本地客户端和集群 TCP 客户端共享连接生命周期处理。并发调用会共享同一次连接尝试；保留的服务句柄会在后端替换后自动重连。连接、可达性检查和拆除阶段各自拥有独立的超时限制。在途响应丢失时会直接拒绝该调用，而不会重试或重放。在升级会在后端替换期间长期保留客户端的应用之前，请参见[长生命周期 RPC 客户端](./backend-handoff.md#long-lived-rpc-clients)。

## 自动重启与退避策略 {#auto-restart-and-backoff}

应用会继承生态配置中的 `supervision` 设置，也可通过 `apps[].restartPolicy` 为单个应用覆盖这些设置。默认情况下，在滚动的 60 秒窗口内最多可发起五次自动重启。首次重试等待 1 秒，同一窗口内的后续重试采用指数退避策略，最长等待 30 秒。在应用的重启策略中设置 `maxRestarts: 0` 或 `enabled: false` 可禁用自动重试。

如果经典脚本耗尽了重试次数后再次失败，所有者会将其标记为 `crashed`，触发 `app:escalated` 事件，并等待十分钟后使用新的重试额度再次尝试。对于 Titan 监管的子进程，额度耗尽后将终止对该子进程的自动恢复。关键子进程的故障会向上级监管者上报。

在退避或冷却期间，可使用 `omnitron stop <app>` 取消待执行的启动。应用将保持停止状态，直到收到新的启动请求。准备就绪后，运行 `omnitron start <app>`。对于已停止的栈，可使用 `omnitron stack start <project> <stack>` 一次性恢复其全部应用。

## 故障场景 {#failure-scenarios}

| 场景 | 守护进程的处理行为 |
| ----------------------------------------- | ----------------------------------------------------------------- |
| 经典应用在请求停止期间退出 | 将该应用标记为已停止 |
| 经典应用意外退出 | 记录退出事件并应用配置的重启策略 |
| 子进程挂起（无心跳） | 健康探测失败；在宽限期结束后重启 |
| 守护进程自身崩溃 | 由 systemd / launchd 重新拉起；从持久化的 SQLite 状态中恢复 |
| 锁文件中的 PID 仍存活但守护进程已挂起 | `omnitron kill` 强制移除锁文件 |
| 两个 `omnitron up` 发生竞争 | 第二个进程竞争 PID 锁失败；报错退出 |
| 持久化状态时发生存储故障 | 记录错误日志；继续维护内存状态；在下次刷新时重试 |
| 磁盘已满 | 状态持久化与日志记录均明确报错失败 |
| 集群脑裂（cluster.enabled） | 双方可能各自选出 Leader；需手动执行 `step-down` 解决 |

## 运维手册 {#operating-runbook}

| 目标 | 命令 |
| ------------------------------------- | ------------------------------------------------ |
| 检查守护进程是否运行中 | `omnitron ping` |
| 查看当前正在运行的内容 | `omnitron status` / `omnitron --json status` |
| 强制关闭 | `omnitron down`（优雅停止）或 `omnitron kill`（强制终止） |
| 应用已更改的守护进程启动策略 | 准备并审查[后端替换](./backend-handoff.md)，或安排一次重启 |
| 查看锁持有者 | `cat ~/.omnitron/daemon.pid` |
| 检查替换/恢复状态 | `omnitron backend status` |

不要为了重置某个进程而删除 `daemon-state.db`：它还保存着项目和节点注册信息、执行意图以及备份索引。删除 `secrets.enc` 会销毁文件提供程序的密钥库。仅在制定并审查了数据丢失与回滚方案后，才能从已验证的备份中恢复这些存储。如需变更进程状态，请使用常规的应用和栈生命周期命令。

## 反模式 {#anti-patterns}

- **手动编辑守护进程状态数据库。** 持久化状态存储在 SQLite 数据库（`~/.omnitron/data/daemon-state.db`）中，而不是可供手动编辑的 JSON 文件。表结构可能会随版本演进；直接修改它可能会导致下次重启失败。请优先通过 CLI 驱动状态变更。
- **针对同一个 `~/.omnitron/` 目录运行两个守护进程。** 它们会争夺同一个文件锁。运行多个守护进程需要使用不同的主目录。
- **在未配置 JWT 密钥的情况下暴露 TCP 端口。** 任何能够访问该端口的人在默认角色下至少可以执行查看操作，甚至可以执行运维或管理操作。请在开放 `9700` 端口之前先配置好认证。
- **将 `kill` 当作常规操作。** 强制终止会跳过优雅关闭流程——尚未刷盘的日志可能会丢失，子进程可能会被重新托管给 init 进程。请先使用 `down`。
- **在守护进程运行期间删除锁文件。** 这会导致状态不一致，进而允许随后再启动第二个守护进程。

## 更新源码运行时 {#updating-a-source-runtime}

在耦合模式下，守护进程直接监管应用进程，因此替换守护进程需要一个受控的维护窗口。而常驻执行宿主可以在后端更新期间保留正在运行的应用。在选择[交接流程](./backend-handoff.md)之前，请先检查报告的执行模式。

1. 记录当前激活的构建版本、已启用的栈、应用状态以及远程节点进程 ID。保存回滚所需的守护进程配置、账户数据库、项目注册表、运行时依赖及构建产物。保留持久化数据卷和现有的实验注册信息。
2. 单独构建并验证目标修订版本。使用仓库指定的精确 `packageManager` 版本，并使用已安装服务所用的 Node 可执行文件测试原生依赖。确保包管理器位于该服务可访问的持久路径中。
3. 在替换受监控的检出目录之前，先卸载操作系统进程监管器。等待受控的应用进程停止。对干净的工作副本执行快进更新，并基于已验证的锁文件安装依赖；保留其他分支和本地配置。
4. 为每个源码应用从其冻结锁文件安装适配器和 Titan。它们必须解析到同一个物理 Titan 包，而守护进程可以使用其自身的 SDK。在升级较旧的安装环境时，请检查当前激活宿主的兼容能力。已发布的部署版本则使用其固定版本的框架产物。
5. 基于同一修订版本构建守护进程和 Console，然后恢复操作系统监管。对照先前保存的基线检查每个已启用的栈及其子进程。守护进程能够响应并不意味着其应用已完成启动。
6. 重新加载 Console，并验证[访问控制](./access.md)、[SSH 主机身份与会话](./terminal.md)、应用健康状况以及审计记录。对于本地升级，请确认远程节点进程保持不变。

当不可变实验清单中所记录的包依赖树不可用时，请保持这些清单完好无损。应恢复原始环境或创建一个单独注册的新实验；修改旧哈希值会破坏其可复现性。


### 执行交接：架构边界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制守护进程拥有 Titan PM 监管器、fork IPC 通道、工作线程以及应用路由。当父进程断开连接时，fork 工作进程会自动终止；父进程退出看门狗和冷启动清理器共同强制执行这一归属关系。单纯禁用 `stopAll` 或复用 PID 要么会丢失进程内的工作线程，要么会产生不受管理的孤立进程。

在常驻模式下，由外部独立监管的执行宿主通过 Titan PM 在后端替换期间持续管理应用进程、线程、重启策略、日志采集、指标以及子进程注册表。Omnitron 保留项目编排和 RBAC 能力，并通过经过认证的本地 Netron RPC 与之通信。控制器在挂载之前必须先验证私有套接字和持久化的宿主身份；仅凭 PID 存在本身不足以作为身份证明。

所有权移交需要单调递增的隔离纪元（fencing epoch）以及唯一的活跃写入者。先准备新控制器，将其期望配置与宿主的实际注册表进行协调，然后原子性地移交写入租约。所有命令都携带纪元和操作标识；宿主会拒绝旧写入者并对重试请求去重。当控制器发生故障时，现有工作负载仍会继续受到监管，而新的变更操作会暂停，直到完成授权和所有权验证为止。遥测数据拥有一个有界且可观测的缓冲区，恢复时会基于确认机制续传，而不会静默丢失。

请使用[后端交接流程](./backend-handoff.md)来检查兼容能力、准备候选实例、切换控制器并验证回滚。迁移现有的耦合工作进程需要经历一次受控重启；只有已经归属于执行宿主的工作进程，才能在后续的控制守护进程更新中存活下来。不可变应用运行时与实验注册信息必须与控制器升级保持隔离。

## 另请参阅 {#see-also}

- [架构](./architecture.md) —— 守护进程在整体架构中的定位
- [编排器](./orchestrator.md) —— 守护进程将应用交接给谁管理
- [服务参考](./services-reference.md) —— 全部 19 个 RPC 服务
- [CLI](./cli.md) —— 与此守护进程交互的所有命令
