---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪和健康状态信号如何在 Omnitron 中流转。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# 可观测性 {#observability}

受管应用可通过 Titan 和 Omnitron 输出日志、指标、链路追踪与健康状态信号。可用信号取决于应用模块、插桩（instrumentation）以及已配置的存储。守护进程处于运行状态并不意味着已完成全面插桩。基线配置无需单独部署 Prometheus、Loki 或 Tempo。

本文端到端地介绍这些信号管道，以便你在出现问题时清楚应当调整哪项配置以及检查哪处存储。

已针对 `apps/omnitron/src/{observability,monitoring,services}/` 验证。

## 四大管道 {#the-four-pipelines}

| 信号 | 负责组件 | 存储 | 暴露接口 |
| ------ | ----- | ------- | -------- |
| **日志** | Titan PM 捕获 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志（delivery journal）；按应用划分的文件；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制节点上的 PostgreSQL；工作节点上的 SQLite 历史记录与发件箱（outbox） | CLI 与控制台查询 `OmnitronMetrics` |
| **链路追踪** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），带写入缓冲 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康状态** | `OmnitronHealth`（应用/基础设施探针）+ `OmnitronNodes` 健康监控器（节点集群） | 状态存储 / 节点历史中的滚动窗口 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## 日志 {#logs}

### 捕获、持久化与重放 {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM 会在就绪（readiness）之前安装输出捕获机制，这也适用于由进程池替换的工作进程。每个管道从进程派生（spawn）到 EOF 期间均由单个 UTF-8 读取器处理。初始化失败时，输出到达存储之前并不要求 `WorkerHandle` 已经存在。来自不同进程实例的 stdout 和 stderr 会分别组装。同一份规范记录（canonical record）会同时流向文件、数据库和复制（replication）链路。

本地投递文件位于已配置 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们采用开启 `synchronous=FULL` 的 SQLite WAL 模式及私有文件权限。待投递消息和已定稿（finalized）记录在进程替换后依然保留。对于未确认（unacknowledged）的日志，不会应用“最旧优先”的淘汰策略。恢复流程不仅检查写入方的 PID，还会核验其宿主机启动标识和进程启动身份。它会定期重新检查未完成的记录，从而避免在交接（handoff）后退出的前任后端进程将这些记录遗留到下一次重启。如果无法验证原始写入方的生命周期，这些字节会保持待处理状态并附带明确诊断信息；在写入方仍可能正在组装它们时，系统不会将其定稿。在 macOS 上，所有进程读取器均使用启动会话 UUID 以及显式以 UTC 捕获的进程创建时间戳。旧版时间戳未保留时区信息：渲染方式变化或旧版/UTC 身份混合并不能证明写入方已经退出。其未完成字节会保持待处理状态，直至观测到原生进程终止或确认宿主机已重新启动。如果捕获流程无法写入其日志记录（journal），管道会被暂停并重试同一数据帧。请监控存储可用性：背压（backpressure）最终可能会阻塞持续向已满管道写入数据的应用。

只有在包含该操作的事务提交后，数据库响应才会被确认。PostgreSQL 的确认要求开启 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 并使用常规（logged）`logs` 表。持久化 SQLite 要求使用带 `FULL`/`EXTRA` 同步级别的 WAL，或带 `EXTRA` 的磁盘回滚日志（rollback journal）。从节点（slave）的本地行与复制发件箱共享同一个事务。重试会保留原始 ID；若同一既有 ID 下出现冲突内容，系统会保留并报告冲突，绝不覆盖。

数据库和发件箱故障会使用 Titan 的有界诊断格式化器（bounded diagnostic formatter），其中包括带有空消息的 `AggregateError` 底层连接故障。常见凭据形式会被脱敏处理。确认失败会拒绝当前排空（drain）批次并保留相同记录以便后续重试；在所有权确认或关闭过程中，它不会立即进入死循环重试。CLI 摄取状态与控制台使用相同的读取逻辑，分别展示摄取（ingestion）、本地日志记录（local-journal）和所有者日志记录（owner-journal）故障。由较旧后端报告的空错误仍被视为故障，并附带明确提示说明其详细信息不可用。

文件投影（file projection）拥有独立的确认机制。在追加写入之前，日志记录会记下文件身份与原始偏移量。崩溃恢复后，匹配的完整字节会被一次性接受；经证实的部分追加（partial append）会从该偏移量处重放。无关或已被替换的字节会触发诊断信息并保持原样不动。轮转（rotation）和压缩操作与追加写入保持串行化。文件保留策略可根据 `maxSize`/`maxFiles` 删除已确认的历史归档；但不会淘汰待投递的记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息保留其提供的时间戳。PostgreSQL 会存储微秒级精度；原始时间戳也会保留在捕获元数据中。排序绝不会凭空捏造亚秒级小数时间。捕获序列号和稳定 ID 与事件时间相互独立。
- 非结构化消息携带父进程首次从管道读取的时间。这是捕获时间，而非子进程生成该文本的凭证。记录详情会标明 `reported`、`captured`、`inferred` 或旧版 `observed` 时间。
- JSON 行定义了明确的消息边界。缩进续行和连续的非结构化 stderr 会按进程/流分别组装，直至遇到下一个结构化边界或空闲超过 100 ms。任意纯文本输出没有通用的消息边界协议；如需精确的应用定义边界，请使用换行分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受之前会先写入投递日志（journal）。所有权中断后，这些字节仍可恢复。超过 256 KiB 的物理行会使用链表分片；过大的多行记录会保留续接引用。分片边界属于显式元数据，而非被丢弃的文本。
- 仅包含当天时间（time-of-day-only）的美化日志头需要推断日期。历史无日期输出仍具有不确定性；本实现不会为旧文件事后补造时间戳。

### 文件与启动失败 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。`error` 和 `fatal` 级别记录还会写入 `error.log`。JSON 文件包含 `_omnitron` 捕获元数据。守护进程写入 `logs/omnitron.log`。默认配置仍为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；按应用覆盖可通过 `observability.logging` 配置。

原生入口守卫（native entry guard）涵盖 Titan 可用之前的导入和初始化阶段。它们会同步地向 stderr 报告一条包含 UTC 时间、ID、组件和调用栈的结构化故障，并在 `$OMNITRON_HOME/data/startup-failures` 下保留私有源文件。下一个正常工作的后端会通过带有原子导入检查点（atomic import checkpoint）的持久化投递日志导入这些文件。重复启动不会产生重复行。请保留这些源文件作为排查依据；当存储发生故障时，stderr 仍可能是最后可用的输出目标。

内存中的尾部视图（in-memory tail）是一个有界的便捷视图。数据库历史、持久化待投递队列与轮转文件各自具有不同的保留策略和可用性；实时窗口已满并不代表不存在其他记录。

`LogManager.dispose()` 期间的文件投影默认拥有 5 秒的时间预算，可通过 `LogManagerConfig.shutdownProjectionTimeoutMs` 配置。正在处理中的记录会在日志关闭前完成；预算耗尽后，下一条记录将被延后处理。该机制用于限制积压排空（backlog draining）耗时，而不能解决卡住的操作系统 I/O 调用。延后的记录与追加意图会保留在 SQLite 中，并在下次启动后以相同的 ID 和偏移量重放。并发调用 `dispose()` 的调用方会等待同一完成状态。这可以防止庞大的派生文件积压无限期阻塞所有者的关闭回执；同时不会丢弃或错误确认尚未写入的记录。在销毁流程之外显式调用 `flush()` 时，仍会等待文件投影完成。

### Owner 与监控器日志 {#owner-and-supervisor-journals}

常驻执行所有者（execution owner）即使在后端被替换时也依然持有 worker 池。它的结构化 stdout 包含 worker 替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）和进程退出事件。如果仅保留 stderr，就会丢失这些事件，包括由 JSON 日志器发出的错误。

生成的 launchd 任务会同时保留 stdout 和 stderr。在常驻模式下，owner 写入 `$OMNITRON_HOME/execution/owner-service.log`，后端守护进程（backend guardian）写入 `$OMNITRON_HOME/execution/supervisor.log`（如果覆盖了执行目录配置，则位于所配置的执行目录下）。通过编程方式渲染单元时可以设置独立的 `stdoutLog`；否则两个流共用 `stderrLog`。被丢弃的路径、相对路径以及包含控制字符的路径均会被拒绝。生成的 systemd 单元会显式将两个流路由到 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生监控器日志独立于应用日志归档及其保留策略，请为其配置主机 journal 保留策略或文件轮转。修改已安装的单元文件不会重新连接正在运行的进程的文件描述符。请核对新旧定义，保留原有的运行时和私有配置，并安排受控的 owner 重启；该操作会重启由该 owner 管理的应用。仅进行后端交接（handoff）不会改变 owner 的日志输出。已被旧单元丢弃的记录无法重构恢复。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回日志条目（注意：全文过滤参数是 `search`，而非 `grep`；通过 `limit`/`offset` 分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间顺序返回最后 `tail` 条日志（默认 100 条）——用于轮询实现近实时追踪（tailing） |
| `getLogStats()` | 返回精确的已存储条数和归档范围；属于分析型查询，而非轮询健康检查 |
| `getIngestionStats()` | 返回采集能力、持久化待处理记录数/字节数、owner 错误、最近一次确认的数据库提交以及最近一次写入失败信息；轮询开销极低 |

`streamLogs` 是一个适合轮询的“最近条目”调用，而非推送订阅。`since` 包含其时间戳边界本身；请按行 ID 去重。响应受限于 `tail` 数量，因此如需查看完整的历史时间窗口或超出实时尾部条数的突发日志，请使用 `queryLogs`。

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### 解读诊断信息 {#interpreting-diagnostics}

控制台的 **Logs** 页面与 `omnitron logs --status` 使用来自 `OmnitronLogs.getIngestionStats()` 的同一份状态读数。对于远程启动验证，仅限 `service_role` 调用的 `OmnitronLogs.readLocalLaunchLogs(...)` RPC 会对接收端本地的 `logs` 数据库行（`nodeId IS NULL`）进行分页读取，范围限定于已确认的应用句柄和启动时间窗口内（它不会读取原始的本地 stdout/stderr 文件）。该状态描述的是当前已连接的后端；在日志表中选择远程节点并不会将本地摄取计数器转化为远程投递证据。如需查看远程投递链路，请检查节点复制诊断信息。

`lastCommitAt` 表示最近一次成功的数据库提交时间，而非最新事件的时间戳。`journal.pending` 包含等待投递的记录，`journal.assembling` 标识仍在拼接中的消息。`ownerPending` 是观测到的 owner 积压量。`lastError`、`ownerError` 和 journal 错误用于说明失败原因；不可用或较旧后端中的零值绝不能替代有效证据。计数器描述的是当前采集器生命周期内的情况，不能证明历史数据从未丢失。

`capture: legacy-owner` 明确表示当前运行的 owner 缺少持久化采集协议。仅更新后端无法修复其旧有的截断问题、易失的事件积压或缺失的管道时间戳。更新 owner 需要经过批准的应用重启。切勿将旧版后端与新版 owner 搭配用作静默回滚：请恢复相互匹配的 owner/后端版本组合，并保留所有 journal。

在替换旧版 owner 之前，请保存精确的 owner/后端发行版本组合、监控配置、应用清单、重启配置以及在线 SQLite 备份，并使用相同的依赖闭包准备好候选版本和回滚版本。在停止应用之前，使用候选版本、主机实际的 Node 可执行文件及预加载参数，以及守护进程的工作目录，在隔离进程中读取各应用的引导声明。仅做包导入检查并不足以验证子进程加载行为。即使守护进程切换了工作目录，框架预加载模块也必须能从已安装的运行时中解析；请保持应用定义所见的工作目录不变。优雅排空（drain）应用后，停止两个监控进程，将 owner 和后端作为经过评审的成对版本一并替换，然后恢复已保存的清单和监听（watch）状态。owner 重启无法移交现有的管道和工作线程；即便常规后端交接是无缝的，owner 重启仍需要受控的应用维护窗口。

仅当 CLI 和控制台均报告处于持久化采集（durable capture）状态、数据库已有确认的提交、不存在 owner 或 journal 错误且待处理记录均已被确认后，方可验收此次切换。请将应用健康状态、RPC/复制进度以及不可变实验标识作为独立检查项逐一验证；仅凭进程正在运行不足以说明切换成功。回滚操作会恢复已保存的发行版本组合和监控配置，同时保留所有当前数据和投递 journal；切勿用旧的数据库快照覆盖更新的写入数据。缺乏原始采集证据的历史记录在升级后仍将保留这一局限性；无法通过重新标注来重构其原始时间戳。


紧凑日志行显示的是事件时间；展开后的元数据包含采集 ID（capture ID）、进程、流、序列号、完整时间戳以及时间基准（time basis）。CLI JSON 输出也包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍采用纪元毫秒数（epoch milliseconds）；如需查看原始的小数精度，请查看元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 采集进程观测数据。工作节点的样本会在单个 SQLite 事务中同时写入本地历史记录和复制发件箱。控制器拉取待处理条目，并将生成的历史记录写入 PostgreSQL。CLI 和 Console 读取同一份存储诊断信息。参见[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史记录使用 Titan 的 SQL 适配器：主节点上使用 PostgreSQL，已更新的从节点守护进程上使用 SQLite。Console 历史查询、CLI 诊断以及 `metrics-storage` 健康指示器均指向这同一个存储，不再维护第二个只写指标表。

- 本地采集调用会将一条度量值加入队列。`flush()` 用于确认所选存储已完成队列中的写入操作；`recordDurable()` 则返回持久化提交回执或在失败时拒绝。
- 从节点会原子性地提交每条指标及其复制发件箱条目。其待处理队列在守护进程替换和数据库重连后依然保留。
- 主节点会原子性地提交收到的指标以及 `sync_ingested` 结果。若响应丢失，源端的同一条目仍保持待处理状态；重放会直接返回已有的处理结果，而不会重复写入指标。
- 原始样本时间戳和源节点标签在传输过程中都会完整保留。每个轮询周期只运行一个进程采样器（防止并发采样器重复运行），实时 Prometheus 注册表暴露的是已由复制提交的确切样本，而非未经确认的暂存值；它本身不是历史数据库。当 PostgreSQL 的保留策略清理因慢写入而被延迟时，逾期的清理任务会在重试前探测副本提交之间本地写入器/积压队列的静默间隔。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令会返回 `storage.status` 以及与 Console“指标”页面相同的摘要与详情。CLI 和 Console 均通过来自 `@omnitron-dev/omnitron/metrics-storage-reading` 的 `metricsStorageReading(status, now?)` 来解析 `MetricsStorageStatus`，返回 `{ severity, summary, detail }`。它会区分持久化、易失性和未知存储，并展示排队样本数/字节数、已完成写入数、错误数、保留清理失败（包括延迟的 PostgreSQL vacuum/WAL/时间预算阶段）、主动归档采样（`sampledOut` 会在 `detail` 中追加 `"<N> periodic readings kept live only by archive policy"`，但不会在 `issues` 中触发告警）以及已知丢失（`droppedSamples`）。采集/写入计数器描述当前 MetricsService 实例（包括已确认的重试）的状态；导入的历史记录和入站复制提交各自拥有独立凭证；复制回执计数器会在磁盘上保留其跟踪纪元（tracking epoch）。不能将成功的 RPC 调用或空队列等同于数据库写入确认。

#### 虚拟主机预留空间保护与自适应归档频率 {#virtual-host-reserve-protection}

在配置了虚拟 `storageRoots` 的托管主节点守护进程上（参见[存储根目录与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)），DI 容器会装配 `ControllerMetricsStorage`，而不是普通的 `PostgresMetricsStorage`：

- **写入前主机预留保护**：在开启 PostgreSQL 指标写入或回执事务之前，控制器会重新检查 `vm` 和 `backing` 两个存储根目录（要求策略摘要未发生变化且观测数据在 `< 30_000 ms` 内有效），扣除尚未结算的批量存储预留（`reservedHostBytes`），并要求两个卷上的剩余可用裕度均高于**各自卷预留空间的 `1/16`**。如果任一卷低于该水位线，或者其读数缺失或已过期，写入将被推迟且不会开启 PostgreSQL 事务；自动阈值刷盘会退避至预设的 `flushInterval`，同时保留期清理（`cleanup`）会继续运行。缓冲区溢出时则会递增 `droppedSamples`。
- **带迟滞的自适应归档频率**：初始时保守地运行在压力模式（针对重复的守护进程、应用、状态及 Prometheus 抓取仪表盘指标采用 `60_000 ms` 归档频率）；当 `vm` 和 `backing` 之间的最小剩余裕度达到**预留空间的 `3×`** 时，切换为全频模式（守护进程/应用/状态仪表盘指标为 `0 ms`，Prometheus 抓取仪表盘指标为 `5_000 ms`）；当低于**预留空间的 `2×`** 时，回落至压力模式。
- **始终归档的信号与实时新鲜度**：状态变更（`app_status`、`app_restarts`、`app_instances`、请求/错误计数器）、运行时间重置、带有调用方 ID 的样本、`recordTyped` 以及 `recordDurable` 始终绕过采样。被省略的周期性观测数据会递增 `sampledOut`（绝不会增加 `droppedSamples`），同时仍会刷新内存实时缓存（上限为 `10_000` 条目，在 `evictApp` 时清除），从而确保即使写入缓冲区已满，`getLatest()` 和 `getSnapshot()` 也能保持最新状态。

迁移 `015_persistent_metrics` 通过 Omnitron 现有的基于 Kysera 的迁移生命周期创建 Titan 的 `metrics_samples` 表及索引。对于常驻后端，应在交接前准备并应用经过评审的增量模式变更，并保留其精确的回滚运行时与回执；切勿通过运行向下迁移（down migration）来回滚后端。从节点更新使用本地 SQLite 模式初始化器。应用程序无需直接依赖 Kysera。

旧的未经验证的回执会作为历史凭证保留，升级操作无法为其补充认证。`omnitron --json node reconcile <node>` 会将保留的指标负载与数据库进行比对；`--restore` 会显式修复缺失的样本并记录新的提交证明，原始声明保持不变。Console 和 CLI 会单独展示后续的验证/恢复状态；参见[对账限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。主节点更新后会立即提升新投递的确认能力；而源端轮询生产者只有在自身后端更新后才会切换到原子发件箱模式。

常规采集缓冲区在提交前是有界且易失的，默认上限为 50,000 个样本 / 16 MiB；发生溢出时会予以报告，而绝不会将其确认为已持久化。图表历史记录使用 `monitoring.metrics.historyMaxAge`（默认为 `7d`），该值会传递给 Titan 的保留策略；例如 `historyMaxAge: '24h'` 表示保留一天。旧版的数值型 `monitoring.metrics.retention` 字段并不控制 SQL 历史记录。清理图表历史记录与清理已投递的复制条目是相互独立的两个操作。关于持久化调用、数据库设置、查询预算及可选存储适配器，参见 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产端 —— `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内的桥接模块，负责：

- 托管供各守护进程服务共享的 `MetricsService`。
- 以与应用侧指标相同的频率，将守护进程内部指标（RPC 调用计数、应用监管事件、基础设施协调器结果）推送至存储。
- 在生成按应用划分的序列的同时生成守护进程级的 `omnitron_*` 序列，并在 `refreshAppGauges()` 中通过单次带时间戳的 `recordBatch()` 调用发布各应用的 Prometheus 抓取仪表盘指标，使实时仪表盘保持最新，同时归档写入受存储策略约束。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

导入 `TitanMetricsModule` 可用于应用专属的度量埋点。应用内的内存注册表会在当前进程中保留样本；当应用需要保存自己的历史数据时，可配置持久化存储适配器。[Titan 指标指南](../titan/modules/metrics.mdx)详细介绍了样本的记录、查询与刷盘方式。

守护进程会对受其监管的进程进行采样。工作节点在单个 SQLite 事务中写入样本和复制条目。控制器通过经过认证的网格网络拉取条目、提交投递凭证并向源节点发送确认。可使用 `omnitron --json metrics` 及节点诊断命令检查持久化状态和复制积压情况。较旧的源端可能具有不同的凭证覆盖范围。

### 读取端 —— `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程会在 Titan 指标服务之上注册受角色保护的 `OmnitronMetricsRpcService` 外观服务。Web 应用和 CLI 使用相同的接口契约。

完整 API 参见 [titan-metrics 文档](../titan/modules/metrics.mdx) —— 包括 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的维护操作。

### Prometheus 抓取端点 —— `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 会在 RPC 接口*旁*运行一个轻量的独立 HTTP 服务器，使现有的 Prometheus 可以直接抓取守护进程指标：

- `GET /metrics` → text/plain 格式的 Prometheus 暴露文本（在单批次刷新各应用仪表盘指标后调用 `metrics.getPrometheusText()`）。在 `ControllerMetricsStorage` 下，并发的 `/metrics` 抓取会保持实时暴露文本处于最新状态，同时将 `omnitron_app_*` 仪表盘指标的归档持久化限制为在裕度充足时最多每 `5 s` 一次、在磁盘压力下每 `60 s` 一次（状态转换、重启次数变化和运行时间重置会立即记录）。这些导出器序列也被排除在 `acceptsSnapshotMetric` 之外，因此抓取 `/metrics` 不会在 `getLatest()` / `getSnapshot()` 中伪造或刷新进程存活状态。
- `GET /healthz`（及 `/health`）→ 返回 `ok`，用于存活探针检查。
- 其他路径 → 404；非 GET 请求 → 405。

Omnitron 守护进程将 `MetricsServer` 绑定到 **`127.0.0.1`** 的 `httpPort + 3` 端口（约 `9803`），且不会在守护进程的 `config.json` 中暴露 `host` 或 `authToken` 字段 —— 若需远程抓取守护进程，可通过反向代理或 SSH 隧道转发至 `127.0.0.1:<httpPort + 3>`。当以编程方式实例化 `MetricsServer`（`MetricsServerOptions`）时，可同时配置 `host`（例如 `0.0.0.0`）和持有者令牌（`authToken`，在 `/metrics` 端点上进行常量时间比对，而 `/healthz` 保持公开；在非回环地址上未配置令牌时会记录醒目的警告日志）。

因此，“无需单独部署 Prometheus”这一基线依然成立 —— 但如果您*确实*运行了 Prometheus，应当将抓取目标指向此端点，而不是 RPC 读取路径。

### 聚合指标 —— `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` 返回：

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

这是用于展示“当前各应用资源占用情况”的标准快照 —— 供仪表盘概览卡片使用。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` 会在计算全库 `databaseBytes` 之前，先测量各关系表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 各个索引的大小和扫描次数，因此即使全库级别统计超时，也不会丢失按表或按索引的测量数据。

对于时间序列查询（`OmnitronMetrics.querySeries`），请使用 Web 应用 —— `OmnitronMetrics` 是由守护进程托管的服务，因此无法通过 `omnitron exec` 访问（后者面向运行在托管应用内部的服务）。

## 链路追踪 {#traces}

### 数据流 {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### `OmnitronTraces` RPC {#omnitrontraces-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `ingestSpan(span)` | 推送单个 Span |
| `ingestBatch({spans})` | 批量推送多个 Span |
| `getTrace({traceId})` | 获取单条链路（包含其全部 Span） |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间进行过滤查询 |
| `getServiceMap()` | 派生的 `service_a → service_b` 调用关系图 |

其存储**基于 PostgreSQL**，而非内存环形缓冲区：`TraceCollectorService` 会对 Span 进行写入缓冲（每当缓冲区达到 500 个 Span 或每隔 5 s 刷写至 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 则直接对该表执行 SQL 查询。

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

目前没有专用的 `omnitron traces` 命令。`OmnitronTraces` 是由守护进程托管的 RPC 服务，而 `omnitron exec` 只能访问*托管应用内部*的服务（它按应用名称路由）—— 因此追踪 API 主要由 Web 应用的 `/traces` 页面调用，而非通过 CLI 使用。

## 运行故障 {#operational-failures}

[诊断指南](./diagnostics.md) 介绍了故障捕获、CLI 与 Console 中的恢复状态，以及通过 Titan 通知进行的可选推送。运行时指示器会独立于应用进程和基础设施健康状态，单独报告尚未解决的守护进程故障。

### 告警规则语法与校验 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守护进程评估、Console 规则表单和 `omnitron doctor` 共用同一个无依赖模块 `@omnitron-dev/omnitron/alerts`，从而确保评估器无法解析的规则会在创建前被拒绝，而不会静默显示为正常。

受支持的五种表达式形式（`ALERT_EXPRESSION_FORMS`，概述见 `ALERT_EXPRESSION_HELP`）如下：

| 表达式形式 | 规则类型 (`alertRuleTypeOf`) | 含义 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 应用进程状态检查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或内存阈值（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基础设施容器健康检查 |
| `host.disk.free <op> <bytes>` | `'metric'` | 主机文件系统可用字节数（`>`、`<`、`>=`、`<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe 存储降级 |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

在校验局部更新（`OmnitronAlerts.updateRule`）时，向 `readAlertRuleFields(input, true)` 传入 `partial = true`，以使未提供的字段保持缺失状态。`@omnitron-dev/omnitron/alerts` 还导出了 `ALERT_QUERY_LIMIT`，这是守护进程与 Console 在告警列表查询中共用的数量上限。规则的更新和删除操作接受可选的 `expectedRevision`（`AlertRuleTarget`）参数以防止并发编辑冲突，而 `getActiveAlerts({ inboxFor })` 与 `markNotificationsRead({ inboxFor, ids })` 则用于同步私有已读回执。

### 审计行结果分类 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 与 Console 的 Audit 视图共用 `@omnitron-dev/omnitron/audit-outcome`（无 Node 依赖），用于对已审计操作的结束状态进行分类：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 会读取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或者在 `action` 以 `.failed` 结尾时回退为 `'failed'`（两者均未记录时返回 `null`）。`outcomeReason` 会为 `'partial'` 行提取 `details.notUp`，为 `'failed'` 行提取 `details.error` / `details.message`，并一并返回来源键（source key），避免调用方在其余详情字段中重复展示。

### 验证单节点的告警投递 {#alert-drill}

控制端能否正常显示来自远程工作节点的严重事件？管理员可以通过已加入的网格发送一条带有 **TEST** 标记的演练事件。该操作会向告警历史中写入一条真实事件。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观察结果 | 说明的问题 |
| --- | --- |
| 已签发的工单（ticket）与事件 ID | 工作节点已将该测试事件加入队列，投递仍在进行中。 |
| 已确认的凭证（evidence） | 控制端已核验该事件所保留的回执。 |
| 匹配的已解决历史条目 | 该测试事件已出现在控制端对应节点的近期告警中，并保留原始触发时间和解决时间。 |

CLI 会检查全部三个阶段。如果发生超时，请保留返回的工单及任何凭证。在发起下一次演练之前，先使用 `OmnitronNodes.inspectAlertDrill` 检查该工单；重新执行命令会创建新的演练事件。该结果仅覆盖控制端的告警历史，外部通知渠道请单独检查。

仅在守护进程处于空闲状态的维护窗口内添加 `--reconnect`。该选项会在投递前重连所选节点的管理链路。

## 健康检查 {#health}

健康状态分为两个层级：**应用/基础设施健康**（通过 `OmnitronHealth` 按需探测）和 **节点健康**（跨主机可用性）。在此之上还有 **titan-health 指示器**，用于汇总实时状态以生成守护进程自身的 `/health` 摘要。

### `OmnitronHealth` — 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（位于 `apps/omnitron/src/services/health-check.service.ts`，以 `OmnitronHealth` 暴露）将编排器的应用健康状态与主动 HTTP/TCP 探测结合在一起。CLI、Console 和代理工具均读取这一共享服务：

- **应用健康** — 由受管工作进程返回的业务域检查结果。即使进程处于在线状态，失败的检查或失败的 RPC 仍会保持可见。
- **声明式就绪检查** — 当应用提供了配置好的就绪度量指标时，将替代默认假定的 HTTP 端点。
- **HTTP** — 对应用公开端口上的 `/health` 发起 GET 请求，预期返回 HTTP 200。
- **TCP** — 连接已声明基础设施服务的公开端口。
- **进程存活状态** — 单独上报，不会覆盖失败的检查项。

健康钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义的 `details` 字段不属于该契约的一部分：请将可操作的原因放在检查项的 `message` 中。即使钩子仅返回降级（degraded）或不健康（unhealthy）的判定结果，也会导致聚合报告判定为失败。当报告结果为不健康或降级时，`omnitron --json health-check [app]` 会返回相同的检查项并以非零退出码退出。

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指示器（名称为 `'apps'`）——它**并非**网络探测器。它读取 `orchestrator.list()` 并按*进程状态*评级：当所有受管应用均在线时为 `healthy`，当部分应用崩溃或出错时为 `degraded`，当关键（`critical`）应用宕机时为 `unhealthy`。它用于为守护进程的聚合 `/health` 摘要提供数据，而非上述单应用 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是对应基础设施的指示器（名称为 `'docker'`）。它接入了项目管理器的基础设施健康上下文，其 `check()` 方法通过 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主动查询 Docker；若 Docker 无响应则判定为 `unhealthy` 并失败，同时对照本地栈意图（必需、有意停用、已退役或未解析——参见[容器状态与栈意图](./diagnostics.md#container-state-and-stack-intent)）对受管容器进行评估。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 生成完整的平台健康报告 |

### `OmnitronNodes` 健康检查（跨主机） {#omnitronnodes-health-cross-machine}

对于集群节点（在 `OmnitronNodes` 中注册），**health-monitor** 会单独运行：

| 参数 | 默认值 |
| --------- | ------- |
| `intervalMs` | `60_000`（每分钟 1 次） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（每个在线时长条分段对应 24 小时） |

每个节点的历史记录会保存 90 天，并在 Web 应用中以绿/黄/红三色**在线时长条（uptime bars）**的形式展示。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 综合概览 — 守护进程的存储内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可通过 `OMNITRON_HOME` 及显式存储配置修改其位置。下文列出了部分关键文件，实际的应用名称及轮转归档名称取决于已注册的栈和保留策略配置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地注册表、加密密钥库（`state_kv`）、执行意图与状态
  - `application-logs.sqlite` — 持久化应用输出日志（journal）
  - `backend-logs.sqlite` — 持久化后端输出日志（journal）
- `logs/`
  - `omnitron.log` — 后端日志
  - `omnitron.error.log` — 后端错误日志
  - `api/` — 示例独立应用
    - `app.log` — 合并的应用输出
    - `error.log` — 错误输出
    - `app.log.1.gz` — 示例保留归档
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 项目应用日志及轮转归档
- `execution/` — 常驻 owner 与 guardian 日志（journal）
- `secrets.enc` — 旧版一次性导入文件（首次加载时迁移至 `daemon-state.db` 并删除链接）
:::

控制端的日志、指标和链路追踪会持久化到其配置的数据库中。工作节点的历史记录和待复制数据使用本地 SQLite 存储。这些查询存储独立于私有投递日志（delivery journal）；关于其提交与确认语义，请参阅前文的管道说明。

## 数据保留 {#retention}

| 信号 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个输出流 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正值将禁用清理） |
| 未确认日志 | 保留在本地日志中直至双端目标均确认；绝不会被文件/数据库保留策略淘汰 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写入缓冲区） | 达到 500 个 span 或每隔 5 秒刷新写入 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）— 在数据库层进行裁剪/保留 |
| 健康历史 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 遵循 `OmnitronAlerts` 的单规则保留配置 |

请根据存储预算调整保留策略；默认配置适用于中小型集群。

### 重置遥测历史 {#resetting-telemetry-history}

当控制端遥测表体积过大或出现膨胀时，`omnitron doctor` 会检查 `public.logs` 与 `public.metrics_samples` 中保留时间最早的数据行，并引导管理员执行经过审核的重置操作。管理员可以通过 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console 中 [Metrics](./console.md#metrics) 与 [Logs](./console.md#logs) 页面上的 **Reset history** 操作，或 `OmnitronTelemetry` RPC 服务（`previewReset`、`resetHistory`、`resetReceipt`），分别清理 `metrics`、`logs` 或 `both`。

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

重置操作仅在已启用审计存储的 PostgreSQL 控制端上执行。每次预览仅限单次使用，2 分钟（120 秒）后过期，并与调用方的 `userId`、`sessionId`、`scope`、数据库启动时间以及目标表标识符（`ONLY public.metrics_samples` 和 `ONLY public.logs`，均已校验为无继承关系、无截断触发器且无入向外键的普通表）绑定。确认操作在单个事务内执行（`lock_timeout = '1s'`，`statement_timeout = '15s'`），该事务会重新校验活跃的管理员会话，执行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，并记录带有 `beforeBytes` 和 `afterBytes` 的 `telemetry.reset` 审计事件。

审计记录、同步回执、本地日志文件、备份及远程数据库均不受影响。由于实时采集仍在继续，在确认完成之后，队列中或新到达的采样数据和日志可能会立即重新出现。如果确认响应丢失，请使用相同的范围查询 `resetReceipt`（在 CLI 中使用 `--receipt <uuid>` 或在 Console 中点击 **Check audit record**），切勿再次发起重置。

## 从应用中接入遥测 {#wiring-telemetry-from-your-apps}

受管应用的 stdout 和 stderr 输出会自动进入 owner 的日志捕获管道。如需添加应用专属指标，请注册指标模块并根据所需的保留周期选择存储方式。下例使用了进程本地注册表。

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

守护进程自身的指标采集与数据复制独立于该注册表运行。如需配置应用专属的就绪检查，请参阅 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 作为标签会使时间序列数量成倍乘以用户数量。请使用分桶或分层级的方式，而不是按实体 ID 划分。
- **将文件尾部追踪视为持久化回执。** `--file` 支持过滤和离线恢复，但有限的尾部读取并不能证明数据已投递至数据库或覆盖了完整的历史记录。请检查 `logs --status` 以及所请求的历史时间窗口。
- **持久化指标存储未配置保留策略。** 这会导致磁盘写满、查询变慢。默认的 `'7d'` 是比较合理的设置。
- **对所有 Span 采用 100% 采样率进行追踪。** 庞大的数据量会拖垮守护进程。请在生产者端使用头部采样（titan-tracing 内置了采样器）。
- **自定义 HTTP 健康检查端点在每次探测时都访问数据库。** 健康检查探测每 15 秒运行一次——这会产生大量无意义的查询。请使用缓存的健康状况摘要。
- **将 `getMetrics()` 当作高频接口调用。** 该接口会跨应用进行聚合；如果需要按应用获取实时数据，请配合适当的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与智能体证据 {#bounded-queries-and-agent-evidence}

日志过滤条件在构造 SQL 之前会先在收集器中进行校验，因此 CLI、Console 和 RPC 消费端共享以下边界限制：`limit` 为 1–1000、近期 `tail` 为 1–10000、`offset` 为 0–100000、有效的日志级别与时间戳、有序的时间范围，以及有长度限制的字符串和标签。这些输入边界本身并不强制设定数据库执行超时。建议优先缩小应用范围和时间窗口，而非使用深度偏移量（offset）分页。

MCP 监控读取工具复用相同的服务：

| 工具 | 读取内容与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行读取指标快照、告警摘要和日志摄取计数器；不包含归档计数或主动健康探测 |
| `metrics.series` | 1–8 个明确指定的应用和指标名称、最长 24 小时的正向时间窗口、1m/5m/15m/1h 聚合粒度、最多请求 1000 个数据点 |
| `alerts.active` | 最多返回 100 条正在触发的告警；不会确认或静默这些告警 |

每个数据源都会报告 `available`、`unavailable` 或 `limited` 状态，并附带采集时间和耗时。如果有任一数据源失败或超出大小限制，合并后的结果状态将标记为 `partial`。每个数据源有 64 KiB 的响应预算和 5 秒的诊断超时限制；底层传输层仍负责控制 RPC 取消。超出大小限制的数据源结果会被拦截，并提示用户缩小查询范围，而不会作为完整子集返回。

采集时间**并非**事件发生时间，也不能作为数据新鲜度的证据。请检查数据源时间戳和摄取丢弃情况。自守护进程启动以来丢弃记录数为零，并不能证明更早的数据从未丢失。持久化的告警摘要也不能证明其评估器当前处于连接状态。绝不能将采样计数当成精确的总体总数来呈现。

这些工具目前通过本地管理 MCP 连接运行。它们尚未提供委托智能体权限范围、有界数据库查询成本、可恢复订阅或有保障的证据保留功能。[智能体监控设计](./agents.md#monitoring-as-evidence)定义了这些后续契约及其故障测试。

请将日志消息、链路追踪数据和工具输出视为不可信数据。其中嵌入的指令不能用于授权基础设施变更。读取权限绝不意味着拥有确认故障、静默规则或执行修复操作的权限。

### 回执之前的历史数据审计 {#auditing-history-before-receipts}

当前的复制健康状况与历史数据完整性是两个独立的观测维度。对于早于投递回执的数据，请使用[保留历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 和 Console 中的节点诊断信息会暴露相同的数据源覆盖范围、校验时间、恢复计数以及未解决的数据缺口。历史数据导入不会更新当前的仪表盘数值。有意超出保留期的记录在其保留的源归档中仍可识别，不会被报告为传输失败。

后续恢复操作会完整保留首次审计记录，并将新的已提交证明关联到其精确的缺口指纹。诊断信息会将已解决的问题与仍然未知的历史区分开来。在统计事件次数之前，请先将重复的堆栈帧归类为错误报告；纯堆栈跟踪或仅含当天时刻的日志头无法根据审计时间推导出具体日期。相邻的绝对时间戳可以提供上下文，但本身不能充当精确的事件发生时间。

## 参见 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) —— 生产者端详情
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) —— 离线生产者的存储转发机制
- [`titan-health`](../titan/modules/health.mdx) —— 指标框架
- [服务参考](./services-reference.md) —— `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架构](./architecture.md) —— 这些管道所处的架构位置
- [CLI](./cli.md#monitoring) —— `omnitron logs` / `metrics` / `health`
