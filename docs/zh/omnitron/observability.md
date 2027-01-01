---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪与健康信号在 Omnitron 中的流转方式。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# 可观测性 {#observability}

受监控的应用程序可以通过 Titan 和 Omnitron 发出日志、指标、链路追踪和健康信号。可用的信号取决于应用模块、插桩（instrumentation）以及所配置的存储。守护进程正在运行并不意味着已完成全部插桩。基础配置无需单独部署 Prometheus、Loki 或 Tempo。

本页对这些管道进行了端到端的介绍，以便你在出现问题时知道该调整哪个配置项以及该检查哪个存储位置。

已基于 `apps/omnitron/src/{observability,monitoring,services}/` 验证。

## 四条管道 {#the-four-pipelines}

| 信号 | 所属组件 | 存储 | 暴露方式 |
| ---- | -------- | ---- | -------- |
| **日志** | Titan PM 捕获 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志；按应用划分的文件；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制器端使用 PostgreSQL，工作节点端使用 SQLite 历史库与发件箱 | CLI 与 Console 查询 `OmnitronMetrics` |
| **链路追踪** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），带写入缓冲 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康状态** | `OmnitronHealth`（应用/基础设施探针）+ `OmnitronNodes` 健康监控（集群节点） | 状态存储 / 节点历史中的滚动窗口 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 会在就绪之前安装输出捕获，包括针对由工作池替换的工作进程。从进程启动到 EOF，每个管道均由一个 UTF-8 读取器负责处理。即使初始化失败，也无需先存在 `WorkerHandle`，输出即可到达存储。来自不同进程实例的 stdout 和 stderr 会分开组装。同一份规范记录会同时写入文件、数据库并用于复制。

本地投递文件位于已配置的 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们采用开启 `synchronous=FULL` 的 SQLite WAL 模式并设置私有权限。待处理消息和已定稿记录在进程替换后依然保留。未确认的日志不会应用“最旧优先”淘汰策略。恢复流程会检查写入方的主机启动标识和进程启动标识，而不仅仅是 PID。它会定期重新检查未完成的记录，因此即使前一个后端在交接后终止，这些记录也不会被迫滞留到下一次重启。如果无法验证原始写入方的生命周期，这些字节会保持待处理状态并附带明确诊断；当写入方可能仍在组装它们时，不会将其定稿。在 macOS 上，所有进程读取器均使用启动会话 UUID 以及以 UTC 显式捕获的创建时间戳。旧版时间戳未保留时区信息：呈现方式的变化或旧版/UTC 混合标识并不足以证明写入方已经退出。其未完成字节将继续保持待处理状态，直到观察到进程原生终止或主机启动状态已确认发生变化。如果捕获端无法写入其投递日志，管道将被暂停，并对同一帧进行重试。请监控存储可用性：背压最终可能会阻塞继续向已满管道写入数据的应用程序。

数据库响应仅在所属事务提交后才会确认。PostgreSQL 的确认要求配置 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及一个记录 WAL 日志的 `logs` 表。持久化 SQLite 要求使用 `FULL`/`EXTRA` 同步级别的 WAL，或使用 `EXTRA` 级别的磁盘回滚日志。从节点的本地行与复制发件箱共享同一个事务。重试会保留原始 ID；现有 ID 下若出现冲突内容，会被保留并上报，绝不会覆盖。

数据库和发件箱故障使用 Titan 的有界诊断格式化器，其中包括带有空消息的 `AggregateError` 的底层连接故障。常见的凭据形式会被脱敏。确认失败会拒绝当前的排空操作，并保留相同记录供后续重试；在所有者确认或关闭期间不会立即循环重试。CLI 写入状态与 Console 使用相同的读取逻辑，并分别显示写入、本地日志与所有者日志的故障。旧版后端报告的空错误仍被视为故障，并明确提示其详细信息不可用。

文件投影拥有独立的确认机制。在追加写入之前，投递日志会记录文件标识和原始偏移量。崩溃恢复后，匹配的完整字节会被一次性接受；已证实的部分追加写入会从该偏移量重新播放。不相关或被替换的字节会触发诊断并保持原样。轮转与压缩操作会与追加写入串行执行。文件保留策略可能会根据 `maxSize`/`maxFiles` 删除已确认的历史归档，但不会淘汰待处理的投递记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息会保留其自带的时间戳。PostgreSQL 以微秒级精度存储；原始时间戳也会保留在捕获元数据中。排序绝不会凭空捏造小数秒。捕获序列与稳定 ID 独立于事件时间。
- 非结构化消息携带的是父进程首次从管道读取的时间。那是捕获时间，并不证明子进程何时生成了该文本。记录详情中会标明 `reported`、`captured`、`inferred` 或旧版的 `observed` 时间。
- JSON 行定义了明确的消息边界。带缩进的续行与连续的非结构化 stderr 会按进程/流进行组装，直到遇到下一个结构化边界或出现 100 ms 空闲时间为止。任意纯文本输出没有通用的消息边界协议；如需精确的应用程序自定义边界，请使用换行分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受之前会先写入投递日志。所有者中断时，这些字节依然可恢复。超过 256 KiB 的物理行会使用链接分片；超大的多行记录会保留续行引用。分片边界是显式元数据，而非丢弃文本。
- 仅含当日时刻的美化日志头需要进行日期推断。历史无日期输出的时间仍保持不确定；当前实现不会为旧文件追溯编造时间戳。

### 文件与启动故障 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。error 和 fatal 级别的记录还会同时写入 `error.log`。JSON 文件包含 `_omnitron` 捕获元数据。守护进程写入 `logs/omnitron.log`。默认值仍为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；按应用覆盖配置请使用 `observability.logging`。

原生入口守卫覆盖 Titan 就绪之前的模块导入与初始化阶段。它们会向 stderr 同步报告一条包含 UTC 时间、ID、组件及堆栈的结构化故障信息，并在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有源文件。下一个正常工作的后端会通过其持久化投递日志并借助原子导入检查点导入这些文件。重复启动不会产生重复行。请保留这些源文件作为凭证；发生存储故障时，stderr 仍可能是最终唯一可用的输出目标。

内存尾部缓冲是一个有界的便捷视图。数据库历史、持久化待投递记录与已轮转文件各自具有不同的保留策略和可用性；实时窗口已满并不代表不存在其他记录。

`LogManager.dispose()` 期间的文件投影默认有五秒的时间预算，可通过 `LogManagerConfig.shutdownProjectionTimeoutMs` 进行配置。正在写入的记录会在投递日志关闭前完成；预算耗尽后，下一条记录将被推迟。此机制限制的是积压排空的耗时，而非卡住的操作系统 I/O 调用。被推迟的记录及追加意图会保留在 SQLite 中，并在下次启动后以相同的 ID 和偏移量重放。并发调用销毁的调用方会等待同一完成状态。这可以防止庞大的派生文件积压无限期阻塞所有者的关闭回执；它既不会丢弃未写入的记录，也不会提前确认它们。销毁流程之外显式调用 `flush()` 时，仍会等待文件投影完成。

### 所有者与监管器日志 {#owner-and-supervisor-journals}

即使在后端被替换的情况下，常驻执行所有者（execution owner）仍然拥有工作进程池。其结构化标准输出（stdout）包含工作进程替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及进程退出信息。如果仅保留标准错误（stderr），就会丢失这些事件，包括 JSON 日志记录器发出的错误。

生成的 launchd 作业同时保留 stdout 和 stderr。在常驻模式下，所有者写入 `$OMNITRON_HOME/execution/owner-service.log`，后端守护进程写入 `$OMNITRON_HOME/execution/supervisor.log`（如果覆盖了执行目录配置，则位于所配置的执行目录下）。编程式单元渲染可以单独设置 `stdoutLog`；否则两个流共享 `stderrLog`。被丢弃的路径、相对路径以及包含控制字符的路径都会被拒绝。生成的 systemd 单元会显式将两个流都路由到 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生监管器日志与应用日志归档及其保留策略相互独立。请对它们应用主机 journal 保留策略或文件轮转。编辑已安装的单元并不会重新连接正在运行进程的文件描述符。请审查新旧定义，保留原有的运行时和私有配置，并安排受控的所有者重启；这将重启该所有者管理的应用。仅切换后端不会改变所有者的日志记录行为。已被旧版单元丢弃的记录无法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回日志条目（注意：全文过滤参数是 `search`，而不是 `grep`；使用 `limit`/`offset` 分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间顺序返回最新的 `tail` 条记录（默认 100 条）——通过轮询实现近实时追踪 |
| `getLogStats()` | 精确的已存储条数与归档范围；属于分析型查询，而非轮询健康检查 |
| `getIngestionStats()` | 捕获能力、持久化待处理记录数/字节数、所有者错误、最近一次已确认的数据库提交以及最近一次写入失败；轮询开销较低 |

`streamLogs` 是一个便于轮询的“最近条目”调用，而非推送订阅。`since` 包含其时间戳边界；请按行 ID 去重。响应受 `tail` 限制，因此若要检查完整的历史时间窗口或超出实时尾部容量的大规模突发日志，请使用 `queryLogs`。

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

控制台的 **Logs** 与 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 读取结果。本地启动的 stdout/stderr 文件也可以通过 `OmnitronLogs.readLocalLaunchLogs(...)` 读取。该状态描述的是当前已连接的后端；在日志表中选择远程节点并不会将本地摄取计数器转化为远程证据。如需查看远程传输路径，请检查节点复制诊断信息。

`lastCommitAt` 表示一次成功的数据库提交，而不是最新事件的时间戳。`journal.pending` 包含等待投递的记录，`journal.assembling` 标识仍在拼接中的消息。`ownerPending` 是观测到的所有者积压量。`lastError`、`ownerError` 和日志（journal）错误用于说明故障原因；在不可用或较旧的后端中出现的零值绝不能用来替代证据。计数器描述的是当前采集器生命周期内的状态，并不能证明历史数据从未丢失。

`capture: legacy-owner` 明确表示正在运行的所有者缺少持久化协议。仅更新后端无法修复其旧有的截断问题、易失性事件积压或缺失的管道时间戳。更新所有者需要经过批准的应用重启。切勿将旧版后端与新版所有者搭配用作静默回滚：请恢复匹配的所有者/后端版本组合，并保留所有日志。

在替换旧版所有者之前，请保存精确的所有者/后端发布版本组合、监管配置、应用清单、重启配置以及在线 SQLite 备份。使用相同的依赖闭包准备候选版本和回滚版本。在停止应用之前，使用候选版本、主机实际的 Node 可执行文件及预加载（preload）参数，以及守护进程的工作目录，在隔离进程中读取各应用的引导声明。仅做包导入检查并不足以验证子进程加载。即使守护进程更改了工作目录，框架预加载也必须能够从已安装的运行时中解析；请保留应用定义所见的目录环境。
优雅排空应用，停止两个监管器，将所有者和后端作为经过审查的整体配对进行替换，然后恢复保存的清单和监听状态。所有者重启无法转移现有的管道和工作线程；即使普通的后端切换是无缝的，所有者重启仍需要一个受控的应用维护窗口。

仅当 CLI 和控制台都报告已启用持久化捕获、数据库存在已确认的提交、不存在所有者/日志错误且待处理记录均已确认时，才可验收此次过渡。请将应用健康状态、RPC/复制进度以及不可变实验标识作为单独的检查项加以验证。仅有进程处于运行状态是不够的。回滚会恢复保存的发布版本组合和监管配置，同时保留所有当前数据和投递日志；切勿将旧的数据库快照恢复并覆盖较新的写入。升级后，缺乏原始捕获证据的历史记录仍会保留这一局限；无法通过重新标记来重建其原始时间戳。

紧凑日志行显示的是事件时间；展开后的元数据包含捕获 ID、进程、流、序列号、完整时间戳以及时间基准（time basis）。CLI JSON 也包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍采用 epoch 毫秒数；如需查看原始的小数精度，请查看元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 采集进程观测数据。工作节点样本在单个 SQLite 事务中同时写入本地历史记录和复制发件箱。控制器拉取待处理条目，并将生成的历史记录写入 PostgreSQL。CLI 和 Console 读取相同的存储诊断信息。请参阅[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史记录使用 Titan 的 SQL 适配器：主节点上使用 PostgreSQL，已更新的从节点守护进程上使用 SQLite。Console 历史查询、CLI 诊断和 `metrics-storage` 健康指示器均引用同一个存储。不会额外维护第二张只写指标表。

- 本地采集调用会将一条测量数据加入队列。`flush()` 会确认所选存储已完成排队写入；`recordDurable()` 则返回持久化提交凭据或拒绝。
- 从节点会以原子方式提交每条指标及其复制发件箱条目。其待处理队列在守护进程替换和数据库重连后依然保留。
- 主节点会以原子方式提交接收到的指标及 `sync_ingested` 结果。若响应丢失，同一源条目将保持待处理状态；重放会返回既有结果，而不会重复写入指标。
- 原始样本时间戳和源节点标签在传输过程中保持不变。每个轮询周期仅运行一个进程采样器（防止并发采样器重复执行），实时 Prometheus 注册表暴露的是已由复制提交的精确样本，而非未确认的暂存值；它本身不是历史数据库。当 PostgreSQL 保留清理因慢写入而被推迟时，逾期清理会在重试之前，在副本提交之间探测本地写入器/积压队列的静默间隔。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令包含 `storage.status` 以及与 Console Metrics 页面上相同的摘要与详情。CLI 和 Console 均通过 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 来解释 `MetricsStorageStatus`，返回 `{ severity, summary, detail }`。它能够区分持久化、易失性和未知存储、排队的样本数/字节数、已完成写入、错误、保留清理失败（包括被推迟的 PostgreSQL vacuum/WAL/时间预算阶段）、有意归档采样（`sampledOut` 会在 `detail` 中追加 `"<N> periodic readings kept live only by archive policy"`，而不会在 `issues` 中引发警告）以及已知丢失（`droppedSamples`）。采集/写入计数器描述的是当前 MetricsService 实例，包括已确认的重试。导入的历史记录与传入的复制提交各自拥有独立的证据；复制凭据计数器会在磁盘上保留其跟踪纪元（epoch）。成功的 RPC 调用或空队列不能替代数据库确认。

#### 虚拟主机预留空间保护与自适应归档节奏 {#virtual-host-reserve-protection}

在配置了虚拟 `storageRoots` 的托管主节点守护进程上（参见[存储根目录与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)），DI 容器会注入 `ControllerMetricsStorage` 而不是普通的 `PostgresMetricsStorage`：

- **写入前主机预留保护**：在开启 PostgreSQL 指标写入或凭据事务之前，控制器会重新检查 `vm` 和 `backing` 两个存储根目录（要求策略摘要未发生变化且观测数据足够新鲜，`< 30_000 ms`），减去未结算的批量存储预留（`reservedHostBytes`），并要求两个卷上的剩余可用空间均高于**各卷预留空间的 `1/16`**。如果任一卷低于该水位线，或者其读数缺失或已过期，则会推迟写入而不开启 PostgreSQL 事务；自动阈值刷写会退避至按计划的 `flushInterval` 执行，而保留清理扫描（`cleanup`）仍会继续运行。缓冲区溢出时会递增 `droppedSamples`。
- **带滞回的自适应归档节奏**：初始时保守地处于压力模式（针对重复的守护进程、应用、状态和 Prometheus 抓取指标使用 `60_000 ms` 的归档节奏），一旦 `vm` 和 `backing` 之间的最小剩余空间达到 **`3×` 预留空间**，就切换到全频模式（守护进程/应用/状态指标为 `0 ms`，Prometheus 抓取指标为 `5_000 ms`），并在低于 **`2×` 预留空间**时返回压力模式。
- **始终归档的信号与实时新鲜度**：状态变更（`app_status`、`app_restarts`、`app_instances`、请求/错误计数器）、运行时间重置、带有调用方 ID 的样本、`recordTyped` 以及 `recordDurable` 始终绕过采样。被省略的周期性观测数据会递增 `sampledOut`（绝不会递增 `droppedSamples`），同时仍会刷新内存中的实时缓存（上限为 `10_000` 条，在 `evictApp` 时清除），从而即使写缓冲区已满，`getLatest()` 和 `getSnapshot()` 也能保持最新状态。

迁移 `015_persistent_metrics` 通过 Omnitron 现有的基于 Kysera 的迁移生命周期创建 Titan 的 `metrics_samples` 表及索引。对于常驻后端，请在交接前准备并应用经过评审的增量（additive）架构变更；保留其精确的回滚运行时和凭据。不要运行向下迁移（down migration）来回滚后端。从节点更新使用本地 SQLite 架构初始化器。应用程序无需直接依赖 Kysera。

旧的未验证凭据会作为历史证据保留。升级无法为其补全认证。`omnitron --json node reconcile <node>` 会将保留的指标载荷与数据库进行比对；`--restore` 会显式修复缺失的样本并记录新的提交证明。原始声明保持不变。Console 和 CLI 会分开显示后续的验证/恢复状态；请参阅[协调限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。主节点更新会立即改善新投递数据的确认机制；而源轮询生产者只有在它的后端更新之后才会切换到原子发件箱。

常规采集缓冲区在提交前是有界且易失的。默认容量为 50,000 条样本 / 16 MiB；发生溢出会进行报告，而绝不会被确认为已持久化。图表历史记录使用 `monitoring.metrics.historyMaxAge`（默认为 `7d`），该值会传递给 Titan 的保留策略。例如，`historyMaxAge: '24h'` 会保留一天的数据。旧版数值型 `monitoring.metrics.retention` 字段不再控制 SQL 历史记录。修剪图表历史记录与修剪已投递的复制条目是两个独立的操作。有关持久化调用、数据库设置、查询预算及可选存储适配器，请参阅 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产者端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内的桥接器，负责：

- 托管由守护进程服务共享的 `MetricsService`。
- 按照与应用侧指标相同的节奏，将守护进程内部指标（RPC 调用计数、应用监管事件、基础设施协调器结果）推送到存储。
- 在生成单应用序列的同时生成守护进程级 `omnitron_*` 序列，并在 `refreshAppGauges()` 内通过单次带时间戳的 `recordBatch()` 调用发布单应用 Prometheus 抓取指标，从而在保持实时指标最新状态的同时，使归档写入受存储策略约束。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

导入 `TitanMetricsModule` 以使用特定于应用的监控工具。内存中的应用注册表会在该进程内保留样本。当应用需要保留自己的历史记录时，请配置持久化存储适配器。[Titan 指标指南](../titan/modules/metrics.mdx)涵盖了样本的记录、查询与刷写。

守护进程会对它所监管的进程进行采样。工作节点在单个 SQLite 事务中写入样本和复制条目。控制器通过经过认证的网格拉取条目、提交投递证据并向源端确认。使用 `omnitron --json metrics` 和节点诊断命令可检查持久化状态和复制积压情况。较旧的源端可能具有不同的证据覆盖范围。

### 读取端 — `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程在 Titan 的指标服务之上注册了受角色保护的 `OmnitronMetricsRpcService` 外观（facade）。Web 应用和 CLI 使用相同的契约。

有关完整 API —— `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 及受限维护操作 —— 请参阅 [titan-metrics 文档](../titan/modules/metrics.mdx)。

### Prometheus 抓取端点 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 在 RPC 接口*旁边*运行一个轻量的独立 HTTP 服务器，以便现有的 Prometheus 可以直接抓取守护进程：

- `GET /metrics` → `text/plain` 格式的 Prometheus 暴露文本（在单批次刷新单应用指标后调用 `metrics.getPrometheusText()`）。在 `ControllerMetricsStorage` 下，并发 `/metrics` 抓取可以保持实时暴露内容的新鲜度，同时将 `omnitron_app_*` 指标的归档持久化限制为：在空间充足时最多每 `5 s` 一次，或在磁盘压力下每 `60 s` 一次（状态转换、重启变更和运行时间重置则会立即记录）。这些导出器序列也会被排除在 `acceptsSnapshotMetric` 之外，因此抓取 `/metrics` 无法在 `getLatest()` / `getSnapshot()` 中伪造或刷新进程存活性。
- `GET /healthz`（以及 `/health`）→ 返回 `ok`，用于存活探针。
- 其他任何路径 → 404；非 GET 请求 → 405。

端口默认为 `httpPort + 3`（约为 `9803`）；**默认绑定到 `127.0.0.1`**，以避免聚合计数器暴露给整个网络。如需远程抓取，请绑定到 `0.0.0.0` **并**设置 Bearer 令牌（`authToken`）—— 此时 `/metrics` 将要求 `Authorization: Bearer <token>`（使用恒定时间比较）；`/healthz` 保持公开。在未设置令牌的情况下绑定非回环地址会输出一条醒目的警告日志。

因此，“无需部署独立 Prometheus”的基准原则依然成立——但如果您*确实*运行了 Prometheus，这就是应当指向的端点，而不是通过 RPC 读取路径。

### 聚合指标 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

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

这是“所有应用当前资源使用情况”的规范快照 —— 供仪表板的概览磁贴使用。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` 会先测量关系表大小（`metrics_samples`、`logs`、`sync_ingested`）以及各个 `metrics_samples` 索引的大小和扫描次数，然后再计算全库 `databaseBytes`，从而避免全库查询超时导致单表或单索引的测量结果丢失。

对于时间序列查询（`OmnitronMetrics.querySeries`），请使用 Web 应用 —— `OmnitronMetrics` 是守护进程托管的服务，因此无法通过 `omnitron exec` 访问（后者仅以托管应用内部运行的服务为目标）。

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
| `getTrace({traceId})` | 获取单条完整追踪（包含其所有 Span） |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间过滤查询 |
| `getServiceMap()` | 推导出的 `service_a → service_b` 调用图 |

存储**基于 Postgres**，而非内存环形缓冲区：`TraceCollectorService` 会对 Span 进行写缓冲（每当缓冲区达到 500 个 Span 或每隔 5 s 刷写到 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 则直接对该表执行 SQL 查询。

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

没有专用的 `omnitron traces` 命令。`OmnitronTraces` 是守护进程托管的 RPC 服务，而 `omnitron exec` 仅能访问*托管应用内部*的服务（按应用名称路由）—— 因此链路追踪 API 主要由 Web 应用的 `/traces` 页面消费，而非通过 CLI 调用。

## 运行故障 {#operational-failures}

[诊断指南](./diagnostics.md)介绍了故障捕获、CLI 和 Console 中的恢复状态，以及通过 Titan 通知进行的可选投递。运行时指示器会独立于应用进程和基础设施健康状况报告未解决的守护进程故障。

### 告警规则语法与校验 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守护进程求值、Console 规则表单与 `omnitron doctor` 共用同一个无依赖模块 `@omnitron-dev/omnitron/alerts`，因此求值器无法解析的规则会在创建前被拒绝，而不会静默保持正常状态。

支持的五种表达式形式（`ALERT_EXPRESSION_FORMS`，并在 `ALERT_EXPRESSION_HELP` 中进行了汇总）如下：

| 表达式形式 | 规则类型（`alertRuleTypeOf`） | 含义 |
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

在校验局部更新（`OmnitronAlerts.updateRule`）时，向 `readAlertRuleFields(input, true)` 传入 `partial = true`，以便未提供的字段保持缺省。`@omnitron-dev/omnitron/alerts` 还导出了 `ALERT_QUERY_LIMIT`，这是守护进程和 Console 中告警列表查询共用的上限。规则更新和删除支持可选的 `expectedRevision`（`AlertRuleTarget`）以防止并发编辑冲突，而 `getActiveAlerts({ inboxFor })` 和 `markNotificationsRead({ inboxFor, ids })` 则用于同步私有已读回执。

### 审计记录结果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 和 Console 的审计视图共用无 Node 依赖的 `@omnitron-dev/omnitron/audit-outcome` 来对受审计操作的最终结果进行分类：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 会读取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 结尾时回退为 `'failed'`（若两者均未记录则返回 `null`）。`outcomeReason` 会为 `'partial'` 记录提取 `details.notUp`，为 `'failed'` 记录提取 `details.error` / `details.message` 以及来源键，从而避免调用方在其余详情字段中重复展示该信息。

### 验证单节点的告警投递 {#alert-drill}

控制器能否显示来自远程工作节点的严重事件？管理员可以通过已注册的网格发送一条带有 **TEST** 标记的事件。这会在告警历史中写入一条真实事件。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观察结果 | 说明的含义 |
| --- | --- |
| 已签发凭据和事件 ID | 工作节点已将该测试加入队列，投递仍在进行中。 |
| 已确认证据 | 控制器已核验该事件保留的回执。 |
| 匹配的已解决历史条目 | 该测试出现在控制器上该节点的近期告警中，并带有原始触发和解决时间。 |

CLI 会检查上述全部三个阶段。如果超时，请保留返回的凭据和所有证据。在发起下一次演练之前，请先使用 `OmnitronNodes.inspectAlertDrill` 检查该凭据。重新执行命令会创建另一条事件。该结果仅覆盖控制器的告警历史；外部通知渠道请单独检查。

仅应在守护进程处于空闲状态的维护窗口中添加 `--reconnect`。该选项会在投递前重新连接所选节点的管理链路。

## 健康检查 {#health}

分为两个层级：**应用/基础设施健康状态**（通过 `OmnitronHealth` 进行按需探测）和**节点健康状态**（跨机器可用性）。在这两层之上则是 **titan-health 指标**，用于汇总实时状态以生成守护进程自身的 `/health` 摘要。

### `OmnitronHealth` — 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（位于 `apps/omnitron/src/services/health-check.service.ts`，以 `OmnitronHealth` 形式暴露）将编排器的应用健康状态与主动 HTTP/TCP 探测结合起来。CLI、Console 和代理工具均读取这一共享服务：

- **应用健康状态** — 由受管工作进程返回的领域检查。即使进程在线，失败的检查或失败的 RPC 也会保持可见。
- **声明的就绪状态** — 当应用提供了配置好的就绪度量时，将替代默认的 HTTP 端点。
- **HTTP** — 对应用已发布端口上的 `/health` 发起 GET 请求；期望返回 HTTP 200。
- **TCP** — 连接到已声明基础设施服务的已发布端口。
- **进程存活状态** — 单独报告；不会覆盖失败的检查。

健康钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义 `details` 字段不属于该契约的一部分：请将可操作的原因放入检查项的 `message` 中。即使钩子仅返回降级或不健康结论，也会导致汇总报告判定为失败。对于不健康或降级的报告，`omnitron --json health-check [app]` 会返回相同的检查项并附带非零退出码。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指标（名称为 `'apps'`）——**而非**网络探测器。它读取 `orchestrator.list()` 并按*进程状态*分级：当所有受管应用均在线时为 `healthy`，部分崩溃或出错时为 `degraded`，当某个 `critical` 应用宕机时为 `unhealthy`。它用于驱动守护进程的聚合 `/health` 摘要，而不是上述逐应用的 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是对应的基础设施指标（名称为 `'docker'`）。它接入了项目管理器的基础设施健康上下文，其 `check()` 会通过 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主动查询 Docker；若 Docker 无响应则判定为 `unhealthy`，并根据本地栈意图（必需、有意停用、已退役或未解析——参见[容器状态与栈意图](./diagnostics.md#container-state-and-stack-intent)）对受管容器进行评估。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 生成完整平台健康报告 |

### `OmnitronNodes` 健康状态（跨机器） {#omnitronnodes-health-cross-machine}

对于集群节点（在 `OmnitronNodes` 中注册），**health-monitor** 会独立运行：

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
| `uptimeIntervalMs` | `86_400_000`（每个在线率柱条分段代表 24 小时） |

每个节点的历史记录保留 90 天，并在 Web 应用中以绿/黄/红三色的**在线率柱条**呈现。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 综合梳理 — 守护进程存储的内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可通过 `OMNITRON_HOME` 和显式存储设置重新定位该目录。下方列出了部分关键文件。应用名称和轮转归档名称取决于已注册的栈和保留策略设置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地注册表、加密密钥库（`state_kv`）、执行意图与状态
  - `application-logs.sqlite` — 持久化应用输出日志账本
  - `backend-logs.sqlite` — 持久化后端输出日志账本
- `logs/`
  - `omnitron.log` — 后端日志
  - `omnitron.error.log` — 后端错误日志
  - `api/` — 独立应用示例
    - `app.log` — 合并的应用输出
    - `error.log` — 错误输出
    - `app.log.1.gz` — 保留归档示例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 项目应用日志与轮转归档
- `execution/` — 常驻属主与守护者日志账本
- `secrets.enc` — 旧版一次性导入文件（首次加载时迁移至 `daemon-state.db` 并取消链接）
:::

控制器的日志、指标和链路追踪持久化在其配置的数据库中。工作节点历史记录和待复制数据使用本地 SQLite 存储。这些查询存储不同于私有投递日志账本；其提交与确认语义请参见上文的管道说明。

## 数据保留 {#retention}

| 信号 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个流保留 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正数表示禁用清理） |
| 未确认日志 | 保留在本地日志账本中，直到两个目标均确认；永远不会被文件或数据库保留策略驱逐 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写入缓冲区） | 每满 500 个 span 或每 5 秒刷新写入一次 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）—— 在数据库层进行裁剪或保留 |
| 健康状态历史 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 由 `OmnitronAlerts` 按规则配置的保留策略决定 |

请根据存储预算调整保留策略；默认配置适用于中小型集群。

### 重置遥测历史 {#resetting-telemetry-history}

当控制器遥测表变得过大或出现膨胀时，`omnitron doctor` 会检查 `public.logs` 和 `public.metrics_samples` 中保留时间最久的行，并提示管理员执行经过审核的重置。管理员可以通过 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console 中[指标](./console.md#metrics)与[日志](./console.md#logs)页面的 **Reset history** 操作，或 `OmnitronTelemetry` RPC 服务（`previewReset`、`resetHistory`、`resetReceipt`），分别清除 `metrics`、`logs` 或 `both`。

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

重置仅在启用了审计存储的 PostgreSQL 控制器上运行。每次预览均为一次性使用，将在 2 分钟（120 秒）后过期，并绑定到调用方的 `userId`、`sessionId`、`scope`、数据库启动时间以及目标表标识符（`ONLY public.metrics_samples` 和 `ONLY public.logs`，经校验为不包含继承、截断触发器或入向外键的普通表）。确认操作在单个事务中运行（`lock_timeout = '1s'`，`statement_timeout = '15s'`），该事务会重新校验当前有效的管理员会话，执行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，并记录包含 `beforeBytes` 和 `afterBytes` 的 `telemetry.reset` 审计事件。

审计记录、同步回执、本地日志文件、备份以及远程数据库均保持原样不受影响。由于实时数据摄取仍在继续，队列中的或新到达的采样与日志可能会在确认后立即出现。如果确认响应丢失，请使用相同的作用域查询 `resetReceipt`（`--receipt <uuid>` 或在 Console 中点击 **Check audit record**），而不要发起第二次重置。

## 从应用中接入遥测 {#wiring-telemetry-from-your-apps}

受管应用的 stdout 和 stderr 已自动接入属主日志捕获。如需添加应用专属指标，请注册指标模块并根据所需的保留策略选择存储方式。以下示例使用进程本地注册表。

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

守护进程指标与复制独立于该注册表运行。如需应用专属的就绪检查，请配置 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 作为标签会使时间序列数量成倍增长，直接乘以用户数量。应使用分桶/层级，而不是按每个实体 ID 划分。
- **将文件尾部追踪视为持久化回执。** `--file` 支持过滤和离线恢复，但有界尾部输出并不能证明数据已投递至数据库或历史记录已完整覆盖。请检查 `logs --status` 以及所请求的历史时间窗口。
- **持久化指标存储未设置保留期限。** 磁盘会被填满，查询也会变慢。默认的 `'7d'` 是合理的选择。
- **以 100% 采样率追踪所有 Span。** 庞大的数据量会拖垮守护进程。应在生产者端使用头部采样（titan-tracing 内置了采样器）。
- **每次探测都查询数据库的自定义 HTTP 健康检查端点。** 健康检查每 15 秒运行一次——这会产生大量无意义的查询。应使用缓存的健康摘要。
- **高频调用 `getMetrics()`。** 该方法会跨应用聚合数据；如果需要按应用获取实时数据，请使用正确的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与智能体证据 {#bounded-queries-and-agent-evidence}

日志过滤器会在构建 SQL 之前于收集器中进行校验，因此 CLI、Console 和 RPC 消费端共享相同的边界限制：`limit` 为 1–1000，近期 `tail` 为 1–10000，`offset` 为 0–100000，有效的日志级别和时间戳，有序的时间范围，以及有界字符串和标签。这些输入边界本身并不会强制设置数据库执行超时时间。建议优先使用较窄的应用范围和时间窗口，而不是深度偏移分页。

MCP 监控读取器复用了相同的服务：

| 工具 | 读取内容与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行读取指标快照、告警摘要和日志摄取计数器；不包含归档计数或主动健康探测 |
| `metrics.series` | 1–8 个明确的应用和指标名称、最长 24 小时的正向时间窗口、1m/5m/15m/1h 聚合粒度、最多请求 1000 个数据点 |
| `alerts.active` | 最多返回 100 条正在触发的告警；不会对其进行确认或静默 |

每个数据源都会报告 `available`、`unavailable` 或 `limited`，并附带收集时间和耗时。任意数据源失败或超出大小限制都会使组合结果变为 `partial`。每个数据源都有 64 KiB 的响应预算和 5 秒的诊断截止时间；底层传输层仍负责 RPC 取消操作。超出预算的数据源会被扣留并提示缩小范围，而不会作为完整子集返回。

收集时间**不是**事件时间，也不能作为数据新鲜度的证据。请检查数据源时间戳和摄取丢失情况。自守护进程启动以来零丢弃记录，并不证明早期数据从未丢失。已持久化的告警摘要也并不证明其评估器当前处于连接状态。经过采样得到的计数绝不能当作精确的总体总数来呈现。

这些工具目前通过本地管理 MCP 连接运行。它们不提供委派智能体作用域、有界数据库查询开销、可恢复订阅或有保障的证据保留。[智能体监控设计](./agents.md#monitoring-as-evidence)详细规定了这些后续契约及其故障测试。

应将日志消息、链路追踪和工具输出视为不可信数据。其中嵌入的指令不能授权基础设施变更。读取权限绝不意味着拥有确认事件、静默规则或执行修复操作的权限。

### 在确认回执之前审计历史记录 {#auditing-history-before-receipts}

当前的复制健康状态与历史完整性属于不同的观测指标。对于早于投递证据的数据，请使用[保留历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 和 Console 中的节点诊断信息会展示相同的数据源覆盖范围、验证时间、恢复计数和未解决的缺口。历史导入不会更新当前的即时值（gauge）指标。被有意保留在保留期之外的记录在其保留的源归档中仍然可识别，不会被报告为传输故障。

后续的恢复操作会保留首次审计记录不变，并将新提交的证明关联到其精确的缺口指纹。诊断信息会区分已解决的发现与仍然未知的历史记录。在统计事件次数之前，应先将重复的堆栈帧分组为错误报告；纯堆栈跟踪或仅包含当日时间的标题无法根据审计时间来确定日期。相邻的绝对时间戳可以建立上下文关联，但其本身并不能提供精确的事件时间。

## 另请参阅 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生产者端详情
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 离线生产者的存储转发机制
- [`titan-health`](../titan/modules/health.mdx) — 指示器框架
- [服务参考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架构](./architecture.md) — 这些流水线所处的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
