---
sidebar_position: 4
id: "zh/omnitron/daemon"
slug: "/zh/docs/omnitron/daemon"
title: "守护进程"
description: "长期运行的监管器 —— 生命周期、状态存储与 RPC 接口。"
locale: "zh"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# 守护进程 {#daemon}

后端服务于 CLI、Console 与 Mesh 网络。在默认的耦合模式下，它同时负责托管应用进程。若启用可选的常驻执行模式，这些进程将由独立的持有者托管，从而在替换后端时无需重启应用进程。关于初始维护窗口、受支持的环境、制品校验以及恢复机制，请参阅[后端替换](./backend-handoff.md)。

下文所述的生命周期以耦合模式为准。在常驻模式下，后端退出时会保留进程持有者；但显式执行的关闭操作仍会停止所有应用。

已对照 `src/daemon/` 源码验证：

:::filetree{title="daemon/"}
- `daemon.ts` —— 守护进程主类
- `daemon.rpc-service.ts` —— 面向 Netron 的服务实现
- `daemon.module.ts` —— Titan 模块装配
- `daemon-client.ts` —— 强类型 RPC 客户端（供 CLI 使用）
- `daemon-entry.ts` —— 独立入口文件
- `daemon-scheduler.ts` —— 周期性任务调度器
- `pid-manager.ts` —— PID 文件锁与存活状态清理
- `daemon-state-store.service.ts` —— 事务型 SQLite 状态存储
- `state-store.ts` —— 应用快照与执行意图
- `execution-owner.ts` —— 独立的应用持有者
- `backend-supervisor.ts` —— 后端守护器
- `backend-upgrade.ts` —— 经过校验的后端交接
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

主节点会在 Titan 立即初始化各类 Provider 之前先准备好控制平面数据库。前台 CLI、后台分离式 CLI 以及原生监管进程共用这一路径。若配置了 `OMNITRON_DATABASE_URL`，则会直接使用指定的数据库，而不会创建本地 PostgreSQL 容器。`--no-infra` 会跳过 Docker 基础设施配置，但仍会通过共享的 Kysera 迁移运行器初始化主节点 Schema。从节点保持其 SQLite 生命周期，不会连接至 PostgreSQL。

在后端交接期间，此阶段仅验证 Schema 兼容性，不会执行基础设施配置或数据库迁移。若数据库或迁移发生故障，启动流程会在认领常驻持有者或发布监听器之前中止，并将具体原因保留在启动诊断信息中。因此，请在替换后端之前先准备好 Schema 变更。

`omnitron up` 会启动一个分离的守护进程，并释放子进程与 IPC 事件循环引用。CLI 在完成就绪检查后即退出，而守护进程继续在后台运行。启动阶段的 stderr 输出会追加到该命令所报告的启动日志中，包括在 RPC 就绪之前发生的失败信息。

Nodes API 为每个已注册节点公开了 `getNodeDaemonStatus`、`getNodeDaemonHealth` 与 `getNodeDaemonMetrics`。本地请求使用与 CLI 相同的实时守护进程读取器；远程请求则通过经过身份认证的 Mesh 网络进行通信。`reachable: false` 会包含失败原因且不返回结果数据；它并非健康状态判定结果，且远程请求失败时绝不会回退使用本地节点的数据。

### 启动期间关闭 {#shutdown-during-startup}

守护进程会在 Titan 安装信号处理器之前先注册清理逻辑。如果在启动过程中收到 `SIGTERM` 或 `SIGINT`，它将停止启动新的启动阶段以及已启用的栈。Titan 的首个关闭任务会等待当前启动操作以及任何正在进行中的健康监控器派生或重启操作完成后，再由清理逻辑关闭其资源。现有的 Titan 关闭超时限制依然有效：无法按时完成的操作将被报告为关闭失败，而非成功清理。

被中断的启动过程不会广播 `daemon.started` 事件或声明替换后端已就绪。如果在等待关闭期间实际操作发生了失败，启动诊断信息仍会保留为错误状态。当仅后端终止时，常驻持有者下的应用仍会继续运行；而显式执行 `omnitron down` 仍会请求关闭应用。事件循环监控器与重载信号处理器会随后端一并释放。

## PID 管理器 — `pid-manager.ts` {#pid-manager--pid-managerts}

负责管理守护进程锁文件 `~/.omnitron/daemon.pid`。主要职责包括：

- **启动时获取锁**：以独占打开方式将 `process.pid` 写入该文件。若文件已存在且其中的 PID 仍在运行，则中止启动。
- **签名校验**：PID 文件记录格式为 `${process.pid}\n${process.argv[1]}\n`（即 PID 加上入口脚本路径，`PidManager.currentSignature()`）。在向运行中的进程发送信号（`SIGTERM`/`SIGKILL`）之前，`PidManager` 会校验其操作系统层面的实时进程生命周期（`readProcessLifetime(pid)`），从而避免误向已被复用的 PID 发送信号。
- **按需清理残留锁**：`cleanupStale(socketPath)` 会按需检查进程存活性与 Socket 可达性（例如在 `omnitron up` 与 `awaitExit` 期间），若前任持有者异常崩溃而未释放锁，则回收该锁。
- **释放锁**：在收到 `SIGTERM` / `SIGINT` 或正常退出时释放锁。

当 `omnitron up` 报告“daemon already running”（守护进程已在运行）时，触发的正是此项检查。

## 状态存储 — `state-store.ts` {#state-store--state-storets}

将守护进程意图持久化到由 **SQLite 支持**的键值行中（`DaemonStateStore`，`state_kv` 表中的键 `orchestrator:persisted-state`），与守护进程的其他状态存储面（PID 锁、项目注册表、节点注册表、备份索引）位于同一位置。SQLite 的 WAL 模式事务消除了传统 `fsync` + 原子重命名 JSON 方案所要防范的半写（torn-write）风险。所有写入操作均通过内部 Promise 链串行化，确保连续调用 `save()` 不会相互交错；调用方使用同步 API，实际写入则在后台异步完成。

每条持久化应用记录均包含 `name`、`pid`、`status`、`mode`（`classic` | `bootstrap`）、`startedAt`、`restarts` 与 `port`：

| 模式 | 适用场景 | 布局 |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic` | 应用通过经典启动器启动（单次 fork） | 每个应用对应一个 PID 与状态 |
| `bootstrap` | 应用通过 PM 监管器启动（按进程管理） | 按进程记录 PID 与状态，由父级应用聚合 |

**历史数据迁移：** 在基于 SQLite 的代码首次启动时，若检测到旧版 `~/.omnitron/state.json` 文件，系统会读取一次并迁移至 SQLite 行中，随后删除该 JSON 文件。此后该 JSON 文件不会再重新生成。

每次状态转换（启动、停止、崩溃、重启）都会持久化状态。即使守护进程自身发生崩溃，数据库行仍能保持一致状态 —— 下次启动时，守护进程会重新恢复状态并重新拉起此前正在运行的应用。

### 文件权限与 SQLite 锁 {#file-permissions-and-sqlite-locks}

在 POSIX 系统上，状态文件、恢复证书及日志归档均采用仅所有者可访问的目录（`0700`）与文件（`0600`）权限。对已打开的 SQLite 数据库执行权限检查时，仅检查元数据，而不会打开或关闭额外的描述符。关闭同一 inode 的任何描述符都可能取消当前进程的 SQLite 锁，即便打开该描述符仅仅是为了收紧权限（参见 [SQLite 锁机制指南](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)）。

如果现有权限需要修复，Omnitron 会在一个独立的短生命周期 Node 进程中执行不跟随符号链接且校验所有者的修复操作，并验证结果。已符合私有权限要求的数据库无需启动子进程。系统会拒绝符号链接及额外的硬链接。Windows 平台上的等效保护依赖操作系统 ACL；POSIX 权限位并不构成 Windows 访问控制。

对于运行中的数据库，请使用 SQLite 的在线备份 API。切勿复制、替换或删除正在运行的数据库的 WAL/SHM 文件。仅保存在内存中的恢复状态不足以作为激活依据：Schema 转换要求具备一份当前有效且可持久读取的证书，用以标识正在运行的后端与持有者。`pnpm --filter @omnitron-dev/omnitron test:private-storage` 会针对编译后的运行时校验跨进程写入互斥、重复读取、已提交数据的可见性以及文件权限；CI 构建会在接收变更前运行该测试。

## 守护进程调度器 — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

向 `titan-scheduler` 注册的一小组周期性任务，与守护进程的生命周期绑定。`registerDaemonJobs()` 装配了以下任务：

| 任务 | 周期 | 说明 |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval`（默认 5 秒） | 轮询应用状态，通过 `titan-metrics` 记录指标 |
| `log-rotation` | 60 秒 | 调用 `LogManager.checkRotation` |
| `session-cleanup` | 5 分钟 | 仅限主节点（依赖认证服务 / PG） |
| `alert-evaluation` | `monitoring.healthCheck.interval`（默认 15 秒） | 主节点与从节点均执行（准入时立即运行，随后按 `healthCheckInterval` 周期运行） |
| `fleet-heartbeat` | `monitoring.healthCheck.interval`（默认 15 秒） | 仅限主节点（依赖 PG） |

在未装配认证、告警或集群（fleet）服务的独立单节点部署中，上述仅限主节点的任务将被跳过。

## 守护进程配置 {#daemon-configuration}

守护进程自身的配置（而非项目或生态配置）位于 `DEFAULT_DAEMON_CONFIG` 对象中——大多数运维人员通常无需改动。默认值如下：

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
| `secrets.provider`                   | `file`（位于 SQLite `daemon-state.db` 中的实时密钥库） |
| `secrets.path`                       | `~/.omnitron/secrets.enc`（旧版导入路径）       |
| `healthMonitor.intervalMs`           | `60 000`（每分钟 1 次）                         |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true`（`pingTimeout` 为 `5 000`，`sshTimeout` 为 `10 000`，`omnitronCheckTimeout` 为 `15 000`） |
| `healthMonitor.retentionDays`        | `90`（在线时长历史）                            |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000`（每个柱状分段代表 24 小时）        |

可通过 `omnitron up` 的 CLI 标志或守护进程配置文件覆盖这些值（高级用法——不属于项目生态配置）。

### Console 请求限制 {#console-request-limits}

守护进程在 HTTP 和 WebSocket 之间共享同一个 Netron 限流器。请在守护进程设置中配置 `requestRateLimit`。其默认值为每个 60 秒窗口期每客户端 3,000 次请求、总计 6,000 次请求。切换传输方式或打开另一个标签页会消耗同一额度。旧版 `httpRateLimit` 设置同样涵盖这两个监听器。若两者同时存在，则优先采用 `requestRateLimit`。

Console 网关会覆盖 HTTP 和 WebSocket 上的 `X-Forwarded-For` 和 `X-Real-IP`。在默认的 `trustProxy: false` 下，位于同一代理后的客户端将共享该代理套接字地址的请求额度。仅当上游监听器的访问权限已严格限制为仅限该受信任代理时，才应设置 `trustProxy: true`。本地管理用 Unix 套接字拥有独立的操作系统访问边界。[Netron 请求预算](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## RPC 接口 — `OmnitronDaemon` 服务 {#rpc-surface--omnitrondaemon-service}

守护进程在 Netron 总线上注册了 `@Service({ name: 'OmnitronDaemon' })`。已通过 [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts) 核验。

守护进程会针对每个请求检查以下角色权限。

| 角色         | 成员                                 | 方法                                                                    |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| 控制面只读 | `viewer`、`operator`、`admin`、已认证的 `service_role` | `list`、`getApp`、`status`、`getMetrics`、`getHealth`、`getLogs`、`inspect`、`inspectInstalledArtifacts`、`getDependencyGraph`、`getWatchStatus`、`inspectSourceWatch` |
| 控制面操作 | `operator`、`admin`、已认证的 `service_role` | `getEnv`（脱敏后的值）、`attestApplicationOwner` |
| `operator`   | `operator`、`admin`                  | `startApp`、`startAll`、`stopApp`、`stopAll`、`restartApp`、`restartAfterChange`、`restartAll`、`reloadApp`、`scale`、`enableWatch`、`disableWatch`、`suspendSourceWatch`、`resumeSourceWatch` |
| `admin`      | 仅 `admin`                           | `shutdown`、`reloadConfig`、`setMetricsEnabled`、`exec`、`revealEnv` |
| 匿名         | 任何具有套接字访问权限的用户         | `ping` (allowAnonymous) |

### 按用途分类的方法 {#methods-by-intent}

#### 应用生命周期 (`operator`) {#app-lifecycle-operator}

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

`scale` 需要显式指定已声明的进程池进程及一个正安全整数。它返回现有的 `ProcessInfoDto`；可读取 `processes` 以查看所选进程池观测到的 `instances` 以及保持不变的 `declaredInstances`。扩缩容效果持续至重启前，且不会关闭自动扩缩容。执行所有者会强制执行该进程池配置的边界，且必须声明支持 `processPoolResize@1`；旧版执行所有者会在变更发生前拒绝该请求。当执行所有者保持不变时，这项可选能力不会阻碍后端更新。

`restartAfterChange` 是 SDK 监听模式使用的自动源码刷新操作。请传入在 `getWatchStatus()` 中观测到的规范应用名称、代次（generation）和声明修订版本。执行所有者必须声明支持 `sourceRefresh@1`；它会在重启前拒绝过期绑定、已禁用监听的应用以及固定版本（pinned release）应用。响应为执行所有者返回的精确 `SourceRefreshReceipt`：`{ process, source }`。其中 `process` 确认已上线的新代次；`source` 携带相同的代次及其 `name`、`directory` 和 `definitionRevision`。不得用后续的资源清单读取来替代此回执确认。仅构建成功并不足以证明应用已将其加载。应用健康探针仍与刷新回执相互独立。

#### 检查与观测 (`viewer`) {#inspection-viewer}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`（各应用条目包含可选字段 `observedAt`） |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | 各应用的已安装产物证据           |
| `getDependencyGraph({ name })`                                  | 依赖图对象                       |
| `inspectSourceWatch({ name })` | 该应用当前的源码观测状态及最近一次执行所有者回执 |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### 所有者与环境检查 {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` 返回所观测执行所有者的干净构建戳。节点会检查其活动控制器租约。对于旧版执行所有者，节点会在再次检查租约前验证受监管进程和密封运行时。常规状态轮询不会执行磁盘扫描。参见[应用发布准入](./releases.md#build-and-inspect)。

`getEnv({ name })` 返回脱敏后的环境变量值。`revealEnv({ name })` 需要管理员权限，且仅在审计数据库确认写入后才会释放明文值。没有审计存储的节点仍可返回脱敏值。

#### 监听控制 (`operator`) {#watch-control-operator}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | 暂停单个应用的源码观测并返回其回执 |
| `resumeSourceWatch` | 恢复由该回执标识的监听注册 |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### 管理操作 (`admin`) {#admin-admin}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### 心跳检测（匿名） {#heartbeat-anonymous}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### RPC 底层通道 (`admin`) {#rpc-plumbing-admin}

| 方法                                                            | 返回值                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown`（所调用方法的任意返回值） |

`omnitron exec api users findById u_42` 即通过 `exec` 进行路由。该操作**受管理员权限管控**——在受管应用上调用任意方法属于特权操作。

## 认证流程 {#auth-flow}

认证机制有意按传输通道进行了区分：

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

Unix 套接字跳过认证是**刻意为之**的设计：文件权限 `0o600` 意味着只有守护进程所属 UID 才能打开它。只要操作系统信任你向该套接字写入数据，守护进程就信任该请求。TCP 和 HTTP 则始终要求提供 JWT。

## 守护进程客户端 — `daemon-client.ts` {#daemon-client--daemon-clientts}

运维操作 API 通过 `@omnitron-dev/omnitron/operations` 暴露类型化的本地客户端。它连接到守护进程所有者的 Unix 套接字，并拥有与本地 CLI 相同的权限。请仅在运维主机上使用，不要将其放入浏览器代码中。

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

本地和集群 TCP 客户端共享连接生命周期处理逻辑。并发调用共享同一次连接尝试；保留的服务句柄会在后端替换后重新连接。连接建立、可达性检查与连接拆除各自设有独立的超时上限。正在传输中的响应若丢失，会直接拒绝该调用而不会重放请求。`@omnitron-dev/omnitron/operations` 还导出了 `LONG_REQUEST_TIMEOUT`、`assertExecutionCapabilities`、`PLATFORM_PROBE`、`parsePlatformProbe`、`planProvisioning`、`summariseProvisioning`、`compileCustomRoutes` 和 `verifyLocalAssets`（`LocalAssetProof`），用于主机自动化、静态资源校验和能力检查。在升级跨后端替换保持客户端连接的应用之前，请参阅[长生命周期 RPC 客户端](./backend-handoff.md#long-lived-rpc-clients)。

## 自动重启与退避策略 {#auto-restart-and-backoff}

应用会继承生态配置中的 `supervision` 设置。如需为单个应用覆盖该设置，可使用 `apps[].restartPolicy`。默认情况下，在 60 秒的滚动时间窗口内最多可触发 5 次自动重启。第一次重试等待 1 秒，同一窗口内的后续重试采用指数退避策略，最长等待时间可达 30 秒。在应用的重启策略中设置 `maxRestarts: 0` 或 `enabled: false` 即可禁用自动重试。

如果经典脚本耗尽重试次数后再次失败，所有者会将其标记为 `crashed`、触发 `app:escalated` 事件，并等待 10 分钟后使用全新的重试配额再次尝试。对于由 Titan 托管的子进程，配额耗尽将终止该子进程的自动恢复；关键子进程的故障会向上升级报告给其监督器。

在退避或冷却期间，可以使用 `omnitron stop <app>` 取消待执行的启动计划。该应用将保持停止状态，直到再次收到启动请求。准备就绪后，可运行 `omnitron start <app>`。对于已停止的栈，请使用 `omnitron stack start <project> <stack>` 一并恢复其包含的所有应用。

## 故障场景 {#failure-scenarios}

| 场景 | 守护进程的行为 |
| --- | --- |
| 经典应用在请求停止期间退出 | 将应用标记为已停止 |
| 经典应用意外退出 | 记录退出事件并应用已配置的重启策略 |
| 子进程挂起（无心跳） | 健康探针失败；在宽限期结束后重启 |
| 守护进程自身崩溃 | systemd / launchd 将其拉起；从持久化的 SQLite 状态恢复 |
| 锁文件中的 PID 仍存活但守护进程已挂起 | `omnitron kill` 会强制移除该锁文件 |
| 两个 `omnitron up` 发生竞态 | 后者获取 PID 锁失败；报错退出 |
| 持久化状态时发生存储故障 | 记录 error 级别日志；内存中状态继续运行；下次刷盘时重试 |
| 磁盘已满 | 状态持久化与日志写入显式报错失败 |
| 集群分区（cluster.enabled） | 被分区的控制器失去其 PostgreSQL 租约权威并降级为从节点；工作节点拒绝未受栅栏保护或租期过期的操作（参见[集群故障转移](./cluster.md#connectivity-loss-and-database-failover)） |

## 运维手册 {#operating-runbook}

| 目标 | 命令 |
| --- | --- |
| 检查守护进程是否在运行 | `omnitron ping` |
| 查看当前正在运行的项目 | `omnitron status` / `omnitron --json status` |
| 强制关闭 | `omnitron down`（优雅关闭）或 `omnitron kill`（强制终止） |
| 应用已修改的守护进程启动策略 | 准备并审查[后端替换](./backend-handoff.md)，或安排一次重启 |
| 查看锁文件的持有者 | `cat ~/.omnitron/daemon.pid` |
| 检查替换/恢复状态 | `omnitron backend status` |

切勿通过删除 `daemon-state.db` 来重置进程：该数据库保存了项目与节点注册信息、加密密钥库（`state_kv`）、执行意图以及备份索引（所有旧版 `secrets.enc` 文件都会在首次加载时导入 `daemon-state.db` 并被移除）。仅应在制定了经过审查的数据丢失评估与回滚方案的前提下，从经过校验的备份中恢复这些存储。如需变更进程状态，请使用常规的应用与栈生命周期管理命令。

## 反模式 {#anti-patterns}

- **手动编辑守护进程状态数据库。** 持久化状态存储在 SQLite 数据库（`~/.omnitron/data/daemon-state.db`）中，而非可手动编辑的 JSON 文件。数据库模式可能会随版本演进；直接修改数据可能导致下次重启失败。请优先使用 CLI 来驱动状态变更。
- **针对同一个 `~/.omnitron/` 运行两个守护进程。** 它们会争抢同一个锁文件。运行多个守护进程需要为各自指定不同的主目录。
- **在未配置 JWT 密钥的情况下暴露 TCP 端口。** 任何能够访问该端口的人至少都可以进行状态查看，且在默认角色下甚至可以执行运维或管理操作。在开放 `9700` 端口之前，请务必先配置身份认证。
- **将 `kill` 当作常规操作。** 强制终止会跳过优雅关闭流程——尚未刷盘的日志可能丢失，子进程也可能被重新托管给 init 进程。请优先使用 `down`。
- **在守护进程仍在运行时删除锁文件。** 这会导致状态不一致，进而使第二个守护进程能够随后启动。

## 更新源码运行时 {#updating-a-source-runtime}

在耦合模式下，守护进程直接监督应用进程，因此替换守护进程需要安排受控的维护窗口。而常驻所有者可以在后端更新期间保留正在运行的应用。在选择[交接流程](./backend-handoff.md)之前，请先检查系统报告的执行模式。

1. 记录当前活动的构建版本、已启用的栈、应用状态以及远程节点进程 ID。保存回滚所需的守护进程配置、账户数据库、项目注册表、运行时依赖项和构建产物。保留持久化数据卷以及现有的实验注册记录。
2. 单独构建并验证目标修订版本。使用仓库指定的精确 `packageManager` 版本，并使用已安装服务所用的 Node 可执行文件测试原生依赖。确保包管理器位于该服务可访问的固定路径中。
3. 在替换受监控的检出目录之前，先卸载操作系统的进程监督器，并等待其托管的应用进程停止。将干净的工作副本快进更新并依据已校验的锁文件执行安装；保留其他分支和本地配置。
4. 根据各自冻结的锁文件为每个源码应用安装其适配器和 Titan。它们必须解析到同一个物理 Titan 包，而守护进程本身可以使用自己的 SDK。在升级较旧的安装环境时，请检查当前活动所有者的能力集。已发布的部署则使用其固定版本的框架产物。
5. 基于同一修订版本构建守护进程和 Console，然后恢复操作系统进程监督。对照已保存的基线逐一核查每个已启用的栈及其子进程。守护进程能够响应请求并不意味着其下的所有应用都已启动完成。
6. 重新加载 Console 并验证[访问控制](./access.md)、[SSH 主机身份与会话](./terminal.md)、应用健康状况以及审计记录。对于本地升级，请确认远程节点进程保持不变。

当不可变实验清单中所记录的包依赖树无法获取时，请保持原有清单完整无损。应当恢复原始环境或创建一个独立注册的新实验；修改旧的哈希值会破坏其可复现性。


### 执行交接：架构边界 {#execution-handoff-architecture-boundary}

在耦合模式下，控制守护进程拥有 Titan PM 监督器、fork IPC 通道、工作线程以及应用路由。fork 工作进程会在父进程断开连接时终止；父进程死亡看门狗与冷启动清理器共同强制执行这一所有权约束。单纯禁用 `stopAll` 或复用 PID 要么会导致进程内工作线程丢失，要么会产生不受管理的孤立进程。

在常驻模式下，由独立监督的执行所有者使用 Titan PM 在跨后端替换期间管理应用进程、线程、重启策略、日志采集、指标以及子进程注册表。Omnitron 保留项目编排与 RBAC 职责，并通过经过身份认证的本地 Netron RPC 与之通信。控制器在接入之前必须验证私有套接字和持久化的主机身份；仅凭 PID 存在并不能作为身份凭证。

所有权转移需要单调递增的栅栏纪元以及唯一的活动写入者。首先准备新控制器，将其期望配置与主机的实际注册表进行协调一致，然后原子性地转移写入租约。所有命令都携带纪元编号与操作标识；主机会拒绝旧写入者并对重试请求进行去重。当控制器发生故障时，现有工作负载仍将继续受监督运行，而新的变更操作会暂停，直到重新完成授权与所有权验证。遥测数据具备有界且可观测的缓冲区，在恢复后会通过确认机制续传，而不会静默丢失。

请使用[后端交接流程](./backend-handoff.md)来检查能力集、准备候选控制器、切换控制器并验证回滚。迁移现有的耦合工作进程需要一次受控重启；只有已经归属于执行主机的工作进程，才能在后续控制守护进程更新期间存活。不可变的应用运行时和实验注册信息必须与控制器升级保持隔离。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 守护进程在整体架构中的定位
- [编排器](./orchestrator.md) — 守护进程将应用交接给谁进行管理
- [服务参考](./services-reference.md) — 全部 35 个守护进程 RPC 服务（含导入的 `Health` 共 36 个，另加主机本地的 `OmnitronPreservedDataOwner`）
- [CLI](./cli.md) — 与该守护进程交互的所有命令
