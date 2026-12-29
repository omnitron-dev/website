---
sidebar_position: 4
id: "zh/omnitron/daemon"
slug: "/zh/docs/omnitron/daemon"
title: "守护进程"
description: "长期运行的监控进程——其生命周期、状态及 RPC 接口。"
locale: "zh"
canonicalId: "omnitron/daemon"
canonicalSha256: "1a378c6ff4b6e53f"
---

# 守护进程 {#daemon}

后端为 CLI、Console 和网格提供服务。在默认的耦合模式下，它还持有应用进程。可选的常驻执行模式会将这些进程保存在独立的持有者中，从而无需重启应用即可替换后端。有关初始维护窗口、受支持的环境、产物校验和恢复流程，请参阅[后端替换](./backend-handoff.md)。

下文所述的生命周期适用于耦合模式。在常驻模式下，后端退役时会保留进程持有者；显式关闭仍会停止应用。

已对照 `src/daemon/` 进行验证：

:::filetree{title="daemon/"}
- `daemon.ts` — 主守护进程类
- `daemon.rpc-service.ts` — 面向 Netron 的服务
- `daemon.module.ts` — Titan 模块装配
- `daemon-client.ts` — 类型化 RPC 客户端（供 CLI 使用）
- `daemon-entry.ts` — 独立入口点
- `daemon-scheduler.ts` — 周期性任务调度器
- `pid-manager.ts` — PID 文件锁与存活检查
- `daemon-state-store.service.ts` — 事务性 SQLite 状态存储
- `state-store.ts` — 应用快照与执行意图
- `execution-owner.ts` — 独立应用持有者
- `backend-supervisor.ts` — 后端守护监护进程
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

主节点会在 Titan 急切初始化提供者之前准备其控制平面数据库。前台 CLI、后台分离 CLI 和原生监护共享这一路径。如果配置了 `OMNITRON_DATABASE_URL`，则会直接使用所提供的数据库，而不会创建本地 PostgreSQL 容器。`--no-infra` 会跳过 Docker 资源配置，但仍会通过共享的 Kysera 迁移运行器初始化主节点模式（schema）。从节点保持其 SQLite 生命周期，不会连接到 PostgreSQL。

在后端交接期间，此阶段仅验证模式兼容性；不会执行资源配置或迁移。数据库或迁移失败会在认领常驻持有者或发布监听器之前中止启动，并在启动诊断中保留具体原因。请在替换后端之前先准备好模式变更。

`omnitron up` 会启动一个后台分离的守护进程，并释放子进程和 IPC 事件循环引用。CLI 在完成就绪检查后即退出，而守护进程继续运行。启动时的 stderr 会追加到命令所报告的启动日志中，包括在 RPC 可用之前发生的失败。

Nodes API 为每个已注册节点公开了 `getNodeDaemonStatus`、`getNodeDaemonHealth` 和 `getNodeDaemonMetrics`。本地请求使用与 CLI 相同的实时守护进程读取器；远程请求则通过经过认证的网格进行。`reachable: false` 包含失败原因且不返回响应数据。它并非健康状态判定，且远程失败绝不会回退到本地节点的数据。

### 启动期间关闭 {#shutdown-during-startup}

守护进程会在 Titan 安装信号处理器之前注册清理逻辑。如果 `SIGTERM` 或 `SIGINT` 在启动期间到达，它会停止开始新的启动阶段以及已启用的技术栈。Titan 的首个关闭任务会等待当前启动操作以及任何正在进行的健康监控拉起或重启完成，然后才由清理逻辑关闭其资源。现有的 Titan 关闭超时限制依然适用：无法按时完成的操作将被报告为关闭失败，而非成功清理。

被中断的启动不会播报 `daemon.started` 或替换后端的就绪状态。如果在挂起关闭期间确实有操作失败，启动诊断仍将保持错误状态。当仅后端终止时，常驻持有者管理的应用会继续运行；显式执行 `omnitron down` 仍会请求关闭应用。事件循环监控和重载信号处理器会随后端一并销毁。

## PID 管理器 — `pid-manager.ts` {#pid-manager--pid-managerts}

负责管理守护进程锁文件 `~/.omnitron/daemon.pid`。职责包括：

- **启动时获取（Acquire）**：以独占方式打开文件并写入 `process.pid`。如果文件已存在且其中的 PID 仍处于存活状态，则中止。
- **签名校验**：该文件携带进程启动签名（PID + 启动时间指纹）。如果过时的 PID 数值恰好与被复用的新进程相同，系统会检测到并将其视作已终止。
- **存活检查（Liveness sweep）**：周期性检查确保锁持有者仍处于存活状态；如果持有者崩溃且未释放锁，则予以回收。
- **释放（Release）**：在收到 `SIGTERM` / `SIGINT` 或正常退出时释放。

当 `omnitron up` 报告 "daemon already running" 时，触发的正是这项检查。

## 状态存储 — `state-store.ts` {#state-store--state-storets}

将守护进程意图持久化到基于 **SQLite** 的键值行（`DaemonStateStore`，`state_kv` 中的键 `orchestrator:persisted-state`），与守护进程的其他状态存储面（PID 锁、项目注册表、节点注册表、备份索引）位于同一位置。SQLite 的 WAL 模式事务消除了传统 `fsync` + 原子重命名 JSON 方案所防范的部分写入（torn-write）风险。写入操作通过内部 Promise 链串行化，因此连续调用 `save()` 绝不会交错；调用方使用同步 API，而实际写入在后台异步等待完成。

每个持久化的应用条目都会记录 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 和 `port`：

| 模式 | 适用场景 | 布局 |
| --- | --- | --- |
| `classic` | 应用通过经典启动器启动（单次 fork） | 每个应用对应一个 PID + 状态 |
| `bootstrap` | 应用通过 PM 监护进程启动（按进程管理） | 每个进程独立的 PID + 状态，由父级应用聚合 |

**旧版迁移。** 在启用 SQLite 存储的代码首次启动时，如果存在旧的 `~/.omnitron/state.json`，系统会读取一次并迁移至 SQLite 行中，随后删除该文件。此后该 JSON 文件不会再出现。

每次状态转换（启动、停止、崩溃、重启）时都会持久化状态。即使守护进程本身崩溃，该数据行也会保持一致状态——下次启动时，守护进程会重新水合（rehydrate）状态并重新启动此前正在运行的应用。

### 文件权限与 SQLite 锁 {#file-permissions-and-sqlite-locks}

状态数据、恢复证书和日志日记在 POSIX 系统上使用仅限所有者访问的目录（`0700`）和文件（`0600`）。对已打开的 SQLite 数据库进行权限检查时，会直接检查元数据，而不会打开或关闭另一个文件描述符。关闭同一 inode 的任何描述符都可能取消该进程的 SQLite 锁，即便打开该描述符只是为了收紧权限（参见 [SQLite 锁机制指南](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

如果现有权限需要修复，Omnitron 会在一个独立的短生命周期 Node 进程中执行不跟随符号链接且校验所有者的操作，并验证结果。已经是私密权限的数据库无需启动子进程。符号链接和额外的硬链接会被拒绝。等效的 Windows 保护依赖于操作系统 ACL；POSIX 模式不会建立 Windows 访问控制。

对于实时数据库，请使用 SQLite 的在线备份 API。切勿复制、替换或删除实时数据库的 WAL/SHM 文件。仅保存在内存中的恢复状态不足以作为激活依据：模式转换需要一份当前有效的、可持久读取的证书，用于标识正在运行的后端和持有者。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 会针对已编译的运行时检查跨进程写入互斥、重复读取、已提交数据的可见性以及文件权限；CI 构建会在接受变更前运行该测试。

## 守护进程调度器 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

一组向 `titan-scheduler` 注册并与守护进程生命周期绑定的小型周期性任务。`registerDaemonJobs()` 负责装配以下任务：

| 任务 | 执行频率 | 说明 |
| --- | --- | --- |
| `metrics-collection` | `monitoring.metrics.interval`（默认 5 秒） | 轮询应用状态，通过 `titan-metrics` 记录 |
| `log-rotation` | 60 秒 | 调用 `LogManager.checkRotation` |
| `session-cleanup` | 5 分钟 | 仅主节点（需要认证服务 / PG） |
| `alert-evaluation` | `monitoring.healthCheck.interval`（默认 15 秒） | 仅主节点（需要 PG） |
| `fleet-heartbeat` | `monitoring.healthCheck.interval`（默认 15 秒） | 仅主节点（需要 PG） |

在未接入认证 / 告警 / 集群（fleet）服务的独立单节点部署中，仅限主节点的任务会被跳过。

## 守护进程配置 {#daemon-configuration}

守护进程自身的配置（非项目 / ecosystem 配置）位于 `DEFAULT_DAEMON_CONFIG` 对象中——大多数运维人员无需修改它。配置项默认值如下：

| 字段 | 默认值 |
| --- | --- |
| `socketPath` | `~/.omnitron/daemon.sock` |
| `port`（TCP） | `9700` |
| `host`（TCP） | `127.0.0.1` |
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
| `secrets.provider` | `file`（实时密钥库位于 SQLite `daemon-state.db` 中） |
| `secrets.path` | `~/.omnitron/secrets.enc`（旧版导入路径） |
| `healthMonitor.intervalMs` | `60 000`（每分钟 1 次） |
| `healthMonitor.concurrency` | `20` |
| `healthMonitor.offlineTimeoutMs` | `90 000` |
| `healthMonitor.startupTimeoutMs` | `120 000` |
| `healthMonitor.pingEnabled` | `true`（`pingTimeout` `5 000`，`sshTimeout` `10 000`，`omnitronCheckTimeout` `15 000`） |
| `healthMonitor.retentionDays` | `90`（在线时长历史） |
| `healthMonitor.uptimeIntervalMs` | `86 400 000`（每段状态条代表 24 小时） |

可通过 `omnitron up` 的 CLI 标志或守护进程配置文件覆盖这些值（高级用法——不属于项目 ecosystem 配置）。

### Console 请求限制 {#console-request-limits}

守护进程在 HTTP 和 WebSocket 之间共享同一个 Netron 限流器。可在守护进程设置中配置 `requestRateLimit`。其默认值为每个 60 秒窗口期内每个客户端 3,000 次请求、总计 6,000 次请求。切换传输方式或打开另一个标签页会消耗同一份配额。旧版 `httpRateLimit` 设置同时覆盖两个监听器。如果两个设置同时存在，`requestRateLimit` 优先。

Console 网关会覆写 HTTP 和 WebSocket 上的 `X-Forwarded-For` 和 `X-Real-IP`。在默认的 `trustProxy: false` 设置下，位于同一代理后的客户端将共享该代理的套接字地址配额。仅当上游监听器的访问被限制为仅来自该受信任代理时，才应设置 `trustProxy: true`。本地管理用 Unix 套接字拥有独立的操作系统访问边界。参见 [Netron 请求预算](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)。

## RPC 接口面 — `OmnitronDaemon` 服务 {#rpc-surface--omnitrondaemon-service}

守护进程在 Netron 总线上注册 `@Service({ name: 'OmnitronDaemon' })`。内容已对照
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts) 核实。

守护进程会针对每个请求检查以下角色权限。

| 角色 | 成员 | 方法 |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制平面读取 | `viewer`、`operator`、`admin`、经过身份验证的 `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| 控制平面操作 | `operator`、`admin`、经过身份验证的 `service_role` | `getEnv`（脱敏后的值）, `attestApplicationOwner` |
| `operator`   | `operator`、`admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | 仅 `admin`                           | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| 匿名         | 任何拥有套接字访问权限的调用方       | `ping` (allowAnonymous) |

### 按用途分类的方法 {#methods-by-intent}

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

`scale` 需要明确指定已声明的进程池进程和一个正安全整数。它返回现有的
`ProcessInfoDto`；可通过读取 `processes` 获取所选进程池观测到的
`instances` 以及保持不变的 `declaredInstances`。调整后的规模会持续到重启为止，
且仍保持自动扩缩容启用状态。持有者会强制执行进程池配置的上下限，并且必须声明支持
`processPoolResize@1`；旧版持有者会在发生变更前拒绝该操作。当持有者保持不变时，
这项可选能力不会阻碍后端更新。

`restartAfterChange` 是 SDK 监听模式使用的自动源码刷新操作。调用时需提供在
`getWatchStatus()` 中观测到的规范应用名称、代次（generation）和声明修订版本。
执行持有者必须声明支持 `sourceRefresh@1`；在重启前，它会拒绝过期绑定、已禁用监听
以及固定版本（pinned release）的应用。响应为持有者返回的精确
`SourceRefreshReceipt`：`{ process, source }`。`process` 确认了新的在线代次；
`source` 则携带同一代次及其 `name`、`directory` 和 `definitionRevision`。
不得用后续的清单读取来替代此确认回执。仅凭构建成功并不足以证明应用已加载新产物。
应用健康探针仍独立于刷新回执之外。

#### 检查（`viewer`） {#inspection-viewer}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 每个应用已安装产物的证据         |
| `getDependencyGraph({ name })`                                  | 依赖图对象                       |
| `inspectSourceWatch({ name })`                                  | 应用当前的源码观测状态与最后一次持有者回执 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 持有者与环境检查 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 返回观测到的
持有者的干净构建标记。节点会检查其活跃控制器租约。对于旧版持有者，它会先验证
受监管进程和密封运行时，然后再重新检查租约。常规状态轮询不会执行磁盘扫描。
参见[应用发布准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 返回脱敏后的环境变量值。`revealEnv({ name })` 需要管理员权限，
且仅在审计数据库确认写入后才释放明文值。没有审计存储的节点仍然可以返回脱敏后的值。

#### 监听控制（`operator`） {#watch-control-operator}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch`                                            | 挂起单个应用的观测并返回其回执   |
| `resumeSourceWatch`                                             | 恢复由该回执标识的注册           |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理操作（`admin`） {#admin-admin}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 心跳（匿名） {#heartbeat-anonymous}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 底层通道（`admin`） {#rpc-plumbing-admin}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（被调用方法返回的任何值） |

`omnitron exec api users findById u_42` 正是通过 `exec` 进行路由的。
该接口**受管理员权限控制**——在受管应用上调用任意方法属于特权操作。

## 鉴权流程 {#auth-flow}

不同传输方式刻意采用了不同的身份验证策略：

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

Unix 套接字跳过身份验证是**刻意设计**：文件权限模式 `0o600` 意味着只有守护进程所在的
UID 才能打开它。只要操作系统信任你向该套接字写入，守护进程就会信任该请求。TCP 和 HTTP
始终需要 JWT。

## 守护进程客户端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

运维 API 通过 `@omnitron-dev/omnitron/operations` 暴露强类型的本地客户端。
它连接到守护进程持有者的 Unix 套接字，并拥有与本地 CLI 相同的权限。
请仅在运维主机上使用它，切勿放入浏览器代码中。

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

本地客户端与集群（fleet）TCP 客户端共享同一套连接生命周期处理机制。并发调用共享
同一次连接尝试；保留的服务句柄会在后端替换后自动重连。连接、可达性检查与拆连分别设有
独立的超时上限。若在途响应丢失，调用将直接失败（reject）而不会重放。在升级会跨后端
替换保留客户端的应用之前，请参见[长生命周期 RPC 客户端](./backend-handoff.md#long-lived-rpc-clients)。

## 自动重启与退避 {#auto-restart-and-backoff}

应用默认继承生态系统的 `supervision` 设置，也可通过 `apps[].restartPolicy` 为单个
应用覆盖这些设置。默认情况下，在一个 60 秒滚动窗口内最多允许发起五次自动重启。首次重试
等待 1 秒，同一窗口内的后续重试采用指数退避，上限为 30 秒。若要禁用自动重试，可在应用的
重启策略中设置 `maxRestarts: 0` 或 `enabled: false`。

如果经典脚本耗尽重试次数后再次失败，持有者会将其标记为 `crashed`，触发
`app:escalated` 事件，并等待十分钟后使用新的重试配额重新尝试。对于 Titan 监管的
子进程，配额耗尽会终止该子进程的自动恢复；关键子进程故障则会向上级监管器上报。

在退避或冷却期间，可使用 `omnitron stop <app>` 取消待执行的启动。应用将保持
停止状态，直到收到新的启动请求。准备就绪后，运行 `omnitron start <app>` 即可。
对于已停止的堆栈，使用 `omnitron stack start <project> <stack>` 可一并恢复其中的所有应用。

## 故障场景 {#failure-scenarios}

| 场景                                  | 守护进程行为                                                      |
| ------------------------------------- | ----------------------------------------------------------------- |
| 经典应用在主动请求的停止过程中退出    | 将应用标记为已停止                                                |
| 经典应用意外退出                      | 记录退出事件并应用配置的重启策略                                  |
| 子进程挂起（无心跳）                  | 健康探针失败；在宽限期后重启                                      |
| 守护进程自身崩溃                      | 由 systemd / launchd 重新拉起；从持久化 SQLite 状态恢复           |
| 锁文件 PID 仍存活但守护进程已挂起     | `omnitron kill` 强制移除锁文件                                    |
| 两个 `omnitron up` 发生竞态           | 第二个未能获取 PID 锁，报错退出                                   |
| 状态持久化存储失败                    | 记录 error 级别日志；内存状态继续运行；下次刷盘时重试             |
| 磁盘已满                              | 状态持久化与日志均明确报错失败                                    |
| 集群脑裂（cluster.enabled）           | 两侧都可能选出主节点；通过手动执行 `step-down` 解决               |

## 运维手册 {#operating-runbook}

| 目标 | 命令 |
| ------------------------------------- | ------------------------------------------------ |
| 守护进程是否在运行？ | `omnitron ping` |
| 当前正在运行什么？ | `omnitron status` / `omnitron --json status` |
| 强制关闭 | `omnitron down`（优雅关闭）或 `omnitron kill`（强制终止） |
| 应用变更后的守护进程启动策略 | 准备并审查[后端替换](./backend-handoff.md)，或安排重启 |
| 查看锁持有者 | `cat ~/.omnitron/daemon.pid` |
| 检查替换/恢复状态 | `omnitron backend status` |

请勿通过删除 `daemon-state.db` 来重置进程：其中保存了项目与节点注册信息、加密密钥库（`state_kv`）、执行意图以及备份索引（任何旧版 `secrets.enc` 文件都会在首次加载时导入到 `daemon-state.db` 并被移除）。仅在拥有经过验证的备份以及经过审查的数据丢失和回滚计划时才恢复这些存储。请使用常规的应用与栈生命周期命令来变更进程。

## 反模式 {#anti-patterns}

- **手动编辑守护进程状态数据库。** 持久化状态存储在 SQLite 数据库（`~/.omnitron/data/daemon-state.db`）中，而非可手动编辑的 JSON 文件。其模式（schema）可能会演进；直接修改它可能导致下次重启失败。建议通过 CLI 驱动状态变更。
- **针对同一 `~/.omnitron/` 目录运行两个守护进程。** 它们会争抢锁。多个守护进程需要各自使用不同的主目录。
- **在未配置 JWT 密钥的情况下暴露 TCP 端口。** 任何能访问该端口的人至少可以进行检查操作，且在默认角色下可以执行操作（operate）和管理（admin）权限。在开放 `9700` 端口前请先配置认证。
- **将 `kill` 当作常规操作。** 强制终止会跳过优雅关闭——待处理的日志可能会丢失，子进程可能会被重新托管给 init。请优先使用 `down`。
- **在守护进程运行时删除锁文件。** 这会导致状态不一致，进而使两个守护进程随后能够同时启动。

## 更新源码运行时 {#updating-a-source-runtime}

在耦合模式下，守护进程直接监管应用进程。替换守护进程需要受控的维护窗口。常驻所有者（resident owner）可以在后端更新期间保留正在运行的应用。在选择[交接流程](./backend-handoff.md)之前，请先检查报告的执行模式。

1. 记录当前活跃构建、已启用的栈、应用状态以及远程节点进程 ID。保存守护进程配置、账户数据库、项目注册表、运行时依赖以及回滚所需的构建产物。保留持久数据卷和现有的实验注册信息。
2. 单独构建并验证目标修订版本。使用仓库精确指定的 `packageManager` 版本，并使用已安装服务所使用的 Node 可执行文件测试原生依赖。将该包管理器保留在服务可访问的永久路径中。
3. 在替换受监控的检出目录（checkout）之前，先卸载操作系统监管器（OS supervisor）。等待其拥有的应用进程停止。对干净的工作副本执行快进更新（fast-forward），并依据经验证的锁文件（lockfile）进行安装；保留其他分支和本地配置。
4. 依据各自冻结的锁文件安装每个源码应用的适配器和 Titan。它们必须解析为同一个物理 Titan 包。守护进程可以使用自己的 SDK。在升级较旧的安装时，请检查当前活跃所有者的能力。已发布的部署使用其固定（pinned）的框架构件。
5. 从同一修订版本构建守护进程和 Console，然后恢复操作系统监管。对照保存的基线检查每个已启用的栈及其子进程。守护进程响应请求并不代表其应用已完成启动。
6. 重新加载 Console 并验证[访问控制](./access.md)、[SSH 主机身份与会话](./terminal.md)、应用健康状态以及审计记录。对于本地升级，确认远程节点进程保持未变更。

当所记录的包树不可用时，请保持不可变实验清单（manifest）完整无损。请恢复原始环境或创建一个单独注册的实验；修改旧哈希会破坏其可复现性。


### 执行交接：架构边界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制守护进程拥有 Titan PM 监管器、fork IPC 通道、工作线程以及应用路由。Fork 工作进程会在父进程断开连接时终止；父进程死亡看门狗（parent-death watchdog）和冷启动清理器（cold-start janitor）会强制维护这种所有权。仅仅禁用 `stopAll` 或复用 PID，要么会丢失进程内工作线程，要么会产生不受管理的进程。

在常驻模式下，一个独立监管的执行所有者会在后端替换期间使用 Titan PM 来管理应用进程、线程、重启策略、日志捕获、指标以及子进程注册表。Omnitron 保留项目编排和 RBAC，并通过经过认证的本地 Netron RPC 进行通信。在控制器附加（attach）之前，必须验证私有套接字和持久化主机身份；仅凭 PID 存在并不能作为身份凭证。

所有权转移需要单调递增的防护纪元（fencing epoch）以及唯一的活跃写入者。准备新控制器，将其期望配置与主机的实际注册表进行协调一致（reconcile），然后以原子方式转移写入租约。命令会携带纪元与操作标识；主机会拒绝旧写入者并对重试进行去重。控制器中断不会影响现有工作负载的监管，同时在授权与所有权得到验证之前会暂停新的变更操作。遥测数据具备有界、可观测的缓冲区，并通过确认机制（acknowledgement）恢复传输，而非静默丢失。

请使用[后端交接流程](./backend-handoff.md)来检查能力、准备候选者、切换控制器并验证回滚。现有耦合工作进程的迁移需要一次受控重启；只有已经由执行主机拥有的工作进程才能在后续控制守护进程更新中存活下来。不可变应用运行时和实验注册信息必须与控制器升级保持分离。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 守护进程在整体架构中的位置
- [编排器](./orchestrator.md) — 守护进程将应用交接给谁
- [服务参考](./services-reference.md) — 全部 35 个守护进程 RPC 服务（包含导入的 `Health` 共 36 个，另加主机本地的 `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — 与此守护进程交互的所有命令
