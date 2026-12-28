---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪与健康状态信号如何在 Omnitron 中流转。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# 可观测性 {#observability}

受托管的应用程序可以通过 Titan 和 Omnitron 发出日志、指标、链路追踪和健康状态信号。具体可用的信号取决于应用模块、埋点配置以及所配置的存储。正在运行的守护进程并不意味着已完成完整的埋点配置。基准配置不需要单独部署 Prometheus、Loki 或 Tempo。

本文端到端地介绍这些管道，以便你在出现问题时知道该调整哪个参数以及检查哪处存储。

已依据 `apps/omnitron/src/{observability,monitoring,services}/` 完成核验。

## 四条管道 {#the-four-pipelines}

| 信号 | 所属组件 | 存储 | 暴露方式 |
| ------ | ----- | ------- | -------- |
| **日志** | Titan PM 采集 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志；按应用划分的文件；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制节点上使用 PostgreSQL，工作节点上使用 SQLite 历史记录与发件箱 | CLI 和 Console 查询 `OmnitronMetrics` |
| **链路追踪** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），带写缓冲 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康状态** | `OmnitronHealth`（应用/基础设施探针）+ `OmnitronNodes` 健康监控器（节点集群） | 状态存储 / 节点历史中的滚动窗口 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## 日志 {#logs}

### 采集、持久化与重放 {#capture-persistence-and-replay}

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

Titan PM 会在就绪之前安装输出采集器，包括被进程池替换的工作进程。每个管道从进程启动到 EOF 均由一个 UTF-8 读取器负责处理。即使初始化失败，也无需先存在 `WorkerHandle`，输出即可到达存储。来自不同进程实例的 stdout 和 stderr 会分开组装。同一份规范记录会同时供给文件、数据库和复制管道。

本地投递文件位于已配置的 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们采用开启 `synchronous=FULL` 且具有私有权限的 SQLite WAL 模式。待处理消息和已定稿记录在进程替换后仍会保留。对于未确认的日志，不会应用最旧优先淘汰策略。恢复流程会检查写入方的主机启动标识和进程启动身份，而不仅仅是其 PID。它会周期性地重新检查未完成的记录，因此前一个后端在交接后若发生崩溃，不会使这些记录一直滞留到下一次重启。如果无法验证原始写入方的生命周期，这些字节会保持待处理状态并附带明确诊断信息；在写入方仍可能正在组装它们时，不会将其定稿。在 macOS 上，所有进程读取器都使用启动会话 UUID（boot-session UUID）以及明确以 UTC 捕获的进程诞生时间戳。旧版时间戳未保留时区信息：展示形式变化或旧版/UTC 身份混用并不能证明写入方已退出。在观察到原生进程终止或主机启动标识确已变更之前，其未完成的字节会一直保持待处理状态。如果采集器无法写入其投递日志，管道会被暂停并重试同一帧。请监控存储可用性：背压最终可能会阻塞继续向已满管道写入数据的应用程序。

只有在包含该操作的事务提交后，数据库响应才会被确认。PostgreSQL 的确认要求开启 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 并使用启用日志记录的（logged）`logs` 表。持久化 SQLite 要求使用带 `FULL`/`EXTRA` 的 WAL 模式，或带 `EXTRA` 的磁盘回滚日志。从节点的本地数据行与复制发件箱共享同一个事务。重试会保留原始 ID；若现有 ID 下出现冲突内容，系统会保留并报告该冲突，绝不覆盖。

数据库和发件箱故障使用 Titan 的有界诊断格式化器，其中包括带有空消息的 `AggregateError` 的底层连接错误。常见的凭据形式会被脱敏处理。确认失败会拒绝当前排空操作，并保留相同记录供后续重试；在所有权确认或关闭期间不会立即进入循环重试。CLI 摄入状态和 Console 使用相同的读取逻辑，并分别显示摄入故障、本地投递日志故障和所有者投递日志故障。由较旧版本后端报告的空错误仍被视为失败，并附带明确提示说明其详细信息不可用。

文件投影有其自身的确认机制。在追加写入之前，投递日志会先记录文件身份和原始偏移量。崩溃后，匹配的完整字节会被接受一次；若证实为部分追加，则会从该偏移量重新播放。无关或已被替换的字节会触发诊断信息并保持原样不动。日志轮转和压缩会与追加写入串行执行。文件保留策略可以根据 `maxSize`/`maxFiles` 清理已确认的历史归档；但它不会淘汰待投递的记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息保留其提供的时间戳。PostgreSQL 存储微秒级精度；原始时间戳也会保存在采集元数据中。排序绝不会凭空构造小数秒。采集序号与稳定 ID 独立于事件时间。
- 非结构化消息携带父进程首次从管道读取的时间。那是采集时间，并不能证明子进程何时生成了该文本。记录详情会标识 `reported`、`captured`、`inferred` 或旧版 `observed` 时间。
- JSON 行定义明确的边界。缩进的续行以及连续的非结构化 stderr 会按进程/流进行组装，直到遇到下一个结构化边界或空闲满 100 ms。任意纯文本输出没有通用的消息边界协议；若需要由应用精确定义边界，请使用按换行分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受之前会先写入投递日志。所有者中断时，这些字节仍可恢复。超过 256 KiB 的物理行使用链接分片；超大的多行记录保留续行引用。分片边界属于显式元数据，而非丢弃文本。
- 仅包含当天时间（time-of-day-only）的格式化标头需要进行日期推断。历史未标注日期的输出仍具有不确定性；当前实现不会为旧文件事后补造时间戳。

### 文件与启动失败 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。错误（error）与致命（fatal）级别记录还会写入 `error.log`。JSON 文件包含 `_omnitron` 采集元数据。守护进程写入 `logs/omnitron.log`。默认配置仍为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；按应用覆盖可通过 `observability.logging` 进行配置。

原生入口守卫覆盖 Titan 可用之前的模块导入与初始化阶段。它们会同步向 stderr 报告一条包含 UTC 时间、ID、组件和调用栈的结构化失败记录，并在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有源文件。下一个正常运行的后端会通过其持久化投递日志，以原子导入检查点导入这些文件。重复启动不会导致该记录重复写入。请保留这些源文件作为凭证；存储故障仍可能使 stderr 成为唯一可用的最终输出目标。

内存中的尾部缓存（in-memory tail）是一个有界的便捷视图。数据库历史记录、持久化待投递队列以及轮转文件各自拥有不同的保留策略与可用性；实时窗口已满并不代表没有其他记录存在。

`LogManager.dispose()` 期间的文件投影默认拥有五秒预算，可通过 `LogManagerConfig.shutdownProjectionTimeoutMs` 进行配置。正在处理中的记录会在日志关闭前完成；当预算耗尽时，下一条记录将被延后处理。该机制限制的是积压队列的排空时间，而非卡死的操作系统 I/O 调用。被延后的记录及追加意图会保留在 SQLite 中，并在下次启动后以相同的 ID 和偏移量重放。并发调用销毁流程的调用方会等待同一个完成结果。这可以防止庞大的派生文件积压无限期阻塞所有者的关闭回执；它不会丢弃或错误确认未写入的记录。在销毁流程之外显式调用 `flush()` 时，仍会等待文件投影完成。

### 所有者与监督器日志 {#owner-and-supervisor-journals}

即使后端被替换，常驻执行所有者仍继续持有工作进程池。其结构化 stdout 包含工作进程替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及进程退出记录。仅保留 stderr 会丢失这些事件，包括 JSON 日志记录器发出的错误。

生成的 launchd 任务会同时保留 stdout 和 stderr。在常驻模式下，所有者写入 `$OMNITRON_HOME/execution/owner-service.log`，后端守护进程写入 `$OMNITRON_HOME/execution/supervisor.log`（当覆盖执行目录配置时，位于所配置的执行目录下）。通过编程方式渲染单元时可单独设置 `stdoutLog`；否则两个流共用 `stderrLog`。丢弃路径、相对路径以及包含控制字符的路径均会被拒绝。生成的 systemd 单元会显式将两个流都路由到 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生监督器日志独立于应用日志归档及其保留策略，请对其应用宿主机日志保留策略或文件轮转。编辑已安装的单元不会重新连接运行中进程的文件描述符。请对比新旧定义，保留原有的运行时与私有配置，并安排一次受控的所有者重启；该操作会重启所有者下的应用。仅切换后端不会改变所有者的日志行为。旧单元已经丢弃的记录无法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回条目（注意：全文过滤参数为 `search`，而非 `grep`；使用 `limit`/`offset` 分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间顺序返回最近 `tail` 条目（默认 100 条）——通过轮询实现近实时尾随查看 |
| `getLogStats()` | 精确的已存储计数及归档范围；属于分析型查询，而非健康检查轮询 |
| `getIngestionStats()` | 采集能力、持久化待处理记录数/字节数、所有者错误、最近确认的数据库提交及最近写入失败信息；轮询开销极低 |

`streamLogs` 是一个便于轮询的“最近条目”调用，而非推送订阅。`since` 包含其时间戳边界；请按行 ID 去重。响应受 `tail` 限制，因此如需检查完整历史窗口或大于实时尾随窗口的突发日志，请使用 `queryLogs`。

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

### 诊断信息解读 {#interpreting-diagnostics}

Console 的 **Logs** 与 `omnitron logs --status` 读取的是同一份 `OmnitronLogs.getIngestionStats()` 数据。本地启动的 stdout/stderr 文件也可以通过 `OmnitronLogs.readLocalLaunchLogs(...)` 读取。该状态描述的是所连接的后端；在日志表中选择远程节点，并不会将本地摄取计数器转变为远程证据。如需排查远程投递路径，请检查节点复制诊断信息。

`lastCommitAt` 是一次成功的数据库提交时间，而非最新事件的时间戳。`journal.pending` 包含等待投递的记录，`journal.assembling` 标识仍在拼接中的消息。`ownerPending` 是观测到的所有者积压量。`lastError`、`ownerError` 和日志（journal）错误用于解释失败原因；在不可用或旧版本后端中的零值绝不能替代真实证据。这些计数器描述的是此采集器生命周期内的状态，并不能证明历史数据从未丢失。

`capture: legacy-owner` 明确表示当前运行的所有者缺少持久化协议。仅更新后端无法修复其原有的截断、易失性事件积压或缺失的管道时间戳。更新所有者需要一次经批准的应用重启。切勿将旧版后端与新版所有者搭配作为静默回滚：请恢复相匹配的所有者/后端版本对，并保留所有日志（journal）。

在替换旧版所有者之前，请先保存确切的所有者/后端发布版本对、监督配置、应用清单、重启配置以及在线 SQLite 备份。为候选版本与回滚版本准备相同的依赖闭包。在停止应用之前，使用候选版本、宿主机实际的 Node 可执行文件与预加载参数以及守护进程的工作目录，在隔离进程中读取各应用的引导声明。仅做包导入检查并不足以验证子进程加载行为。即使守护进程更改了工作目录，框架预加载也必须能够从已安装的运行时解析；请保留应用定义所见的目录环境。
优雅排空应用，停止两个监督器，将所有者和后端作为经评审的一体化版本对进行替换，然后恢复已保存的应用清单与监听状态。所有者重启无法移交现有的管道与工作线程；即使常规后端交接可以无缝进行，所有者重启仍需要一个受控的应用维护窗口。

仅在 CLI 和 Console 均报告已启用持久化采集、数据库已有确认提交、不存在所有者/日志错误且待处理记录已被确认后，方可接受此次切换。请将验证应用健康状况、RPC/复制进度以及不可变实验标识作为独立检查项。仅凭进程正在运行是不够的。回滚时应恢复已保存的发布版本对和监督配置，同时保留所有当前数据和投递日志；切勿将旧的数据库快照覆盖到较新的写入之上。升级前缺少原始采集证据的历史记录在升级后仍带有该限制，无法通过重新标记来重建其原始时间戳。


紧凑日志行显示的是事件时间；展开后的元数据包含采集 ID、进程、流、序列号、完整时间戳与时间基准。CLI JSON 包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍为纪元毫秒值；如需查看原始小数精度，请使用元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 收集进程观测数据。工作节点的采样数据会在同一个 SQLite 事务中写入本地历史记录和复制发件箱（replication outbox）。控制节点拉取待处理条目，并将生成的历史记录写入 PostgreSQL。CLI 与 Console 读取相同的存储诊断信息。请参阅[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史记录使用 Titan 的 SQL 适配器：主节点使用 PostgreSQL，已更新的从节点守护进程使用 SQLite。Console 历史查询、CLI 诊断以及 `metrics-storage` 健康指示器均指向同一存储，不会额外维护第二张仅写（write-only）指标表。

- 本地收集调用会将一次度量排入队列。`flush()` 用于确认所选存储已完成队列中的写入操作；`recordDurable()` 则返回持久化提交回执，或拒绝（reject）该操作。
- 从节点会以原子方式提交每条指标及其复制发件箱条目。即使守护进程被替换或数据库重新连接，其待处理队列仍会保留。
- 主节点会以原子方式提交接收到的指标及 `sync_ingested` 结果。若响应丢失，源端同一条目会保持待处理状态；重放（replay）时将直接返回已有结果，而不会重复写入指标。
- 原始采样时间戳和源节点标签会在传输过程中保留。实时 Prometheus 注册表在提交之后更新，它并非历史数据库。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令包含 `storage.status` 以及与 Console“指标”（Metrics）页面相同的摘要与详情。CLI 和 Console 均通过 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 来解析 `MetricsStorageStatus`，返回 `{ severity, summary, detail }`。它可区分持久化存储、易失性存储和未知存储，以及排队中的采样数/字节数、已完成写入数、错误数、保留策略失败（包括延迟的 PostgreSQL vacuum/WAL/时间预算轮次）和已知丢失数。收集/写入计数器描述的是当前 MetricsService 实例的状态，包含已确认的重试。导入的历史记录与入站复制提交各有独立凭证；复制回执计数器会在磁盘上保留其跟踪纪元（tracking epoch）。不能将 RPC 调用成功或队列为空等同于数据库确认。

迁移 `015_persistent_metrics` 通过 Omnitron 现有的基于 Kysera 的迁移生命周期创建 Titan 的 `metrics_samples` 表和索引。对于常驻后端，应在移交前准备并应用经过审查的增量架构变更（additive schema transition），并保留其精确的回滚运行时与回执；请勿通过执行向下迁移（down migration）来回滚后端。从节点更新使用本地 SQLite 架构初始化器。应用程序无需直接依赖 Kysera。

旧的未验证回执会作为历史凭证保留，升级无法直接为其背书认证。`omnitron --json node reconcile <node>` 会将保留的指标负载与数据库进行比对；`--restore` 会显式修复缺失的采样数据并记录新的提交证明，同时保持原始声明不变。Console 和 CLI 会单独展示后续的验证与恢复情况；请参阅[对账限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。主节点更新后会立即改善新投递的确认机制；而源端轮询生产者只有在自身后端更新后，才会切换为原子发件箱模式。

普通收集缓冲区在提交前是有界且易失的，默认上限为 50,000 条采样 / 16 MiB；发生溢出会进行报告，绝不会被确认为已持久化。图表历史使用 `monitoring.metrics.historyMaxAge`（默认 `7d`），并传递给 Titan 的保留策略。例如，`historyMaxAge: '24h'` 表示保留一天。旧版的数值型 `monitoring.metrics.retention` 字段并不控制 SQL 历史记录。清理图表历史与清理已投递的复制条目是相互独立的两个操作。有关持久化调用、数据库设置、查询预算和可选存储适配器，请参阅 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内部的桥接模块，负责：

- 托管供守护进程各服务共享的 `MetricsService`。
- 以与应用侧指标相同的频率，将守护进程内部指标（RPC 调用计数、应用监管事件、基础设施协调器结果）推送到存储。
- 在生成单应用指标序列的同时，生成守护进程级别的 `omnitron_*` 序列。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

导入 `TitanMetricsModule` 即可使用应用专属的度量工具。内存中的应用注册表会在当前进程内保留采样数据。当应用需要保留自身历史记录时，请配置持久化存储适配器。[Titan 指标指南](../titan/modules/metrics.mdx)涵盖了采样的记录、查询与刷新（flush）。

守护进程会对其监管的进程进行采样。工作节点会在同一个 SQLite 事务中写入采样数据与复制条目。控制节点通过经过认证的网格拉取这些条目，提交投递凭证并向源端确认。可使用 `omnitron --json metrics` 和节点诊断命令检查持久化状态及复制积压情况。较旧版本的源端可能具有不同的凭证覆盖范围。

### 读取端 — `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程在 Titan 指标服务之上注册了受角色保护的 `OmnitronMetricsRpcService` 外观（facade）。Web 应用与 CLI 共用同一套契约。

完整的 API 请参阅 [titan-metrics 文档](../titan/modules/metrics.mdx) —— 包括 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的维护操作。

### Prometheus 抓取端点 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 在 RPC 接口*旁*运行一个轻量级独立 HTTP 服务器，使现有的 Prometheus 实例能够直接抓取守护进程指标：

- `GET /metrics` → text/plain 格式的 Prometheus 暴露文本（在刷新单应用仪表盘指标后调用 `metrics.getPrometheusText()`）。
- `GET /healthz`（及 `/health`）→ 返回 `ok`，用于存活探针（liveness probe）。
- 其他路径 → 404；非 GET 请求 → 405。

端口默认为 `httpPort + 3`（≈ `9803`）；**默认绑定到 `127.0.0.1`**，以避免将聚合计数器暴露到整个网络。若需远程抓取，请绑定 `0.0.0.0` **并**设置 Bearer 令牌（`authToken`）—— 此时 `/metrics` 将要求携带 `Authorization: Bearer <token>`（采用常量时间比较）；`/healthz` 保持公开。在未设置令牌的情况下绑定非回环地址会记录一条醒目的警告日志。

因此“无需额外部署 Prometheus”的基本原则依然成立 —— 但如果你*确实*运行了 Prometheus，应当将其指向此端点，而不是 RPC 读取路径。

### 聚合指标 — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` 返回：

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

这是用于查看各应用资源占用的标准快照 —— 供仪表盘概览卡片使用。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

对于时间序列查询（`OmnitronMetrics.querySeries`），请使用 Web 应用 —— `OmnitronMetrics` 是守护进程托管的服务，因此无法通过 `omnitron exec` 访问（后者针对的是运行在受管应用内部的服务）。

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
| `getTrace({traceId})` | 获取单条链路（及其全部 Span） |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间过滤 |
| `getServiceMap()` | 派生的 `service_a → service_b` 调用拓扑图 |

存储**基于 PostgreSQL**，而非内存环形缓冲区：`TraceCollectorService` 会对 Span 进行写缓冲（每当缓冲区达到 500 个 Span 或每隔 5 秒刷新写入 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 则直接针对该表执行 SQL 查询。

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

没有专门的 `omnitron traces` 命令。`OmnitronTraces` 是守护进程托管的 RPC 服务，而 `omnitron exec` 仅能访问*受管应用内部*的服务（按应用名称路由）—— 因此追踪 API 由 Web 应用的 `/traces` 页面调用，而不通过 CLI 调用。

## 运行故障 {#operational-failures}

[诊断指南](./diagnostics.md)介绍了故障捕获、CLI 和 Console 中的恢复状态，以及通过 Titan 通知进行的可选投递。运行时指示器独立于应用进程和基础设施健康状态，单独报告未解决的守护进程故障。

### 告警规则语法与校验 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守护进程求值器、Console 规则表单和 `omnitron doctor` 共用同一无外部依赖模块 `@omnitron-dev/omnitron/alerts`，从而确保求值器无法解析的规则在创建前即被拒绝，而不是静默显示为正常状态。

支持的五种表达式形式（`ALERT_EXPRESSION_FORMS`，在 `ALERT_EXPRESSION_HELP` 中概述）为：

| 表达式形式 | 规则类型（`alertRuleTypeOf`） | 含义 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 应用进程状态检查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或内存阈值（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基础设施容器健康检查 |
| `host.disk.free <op> <bytes>` | `'metric'` | 宿主机文件系统可用字节数（`>`、`<`、`>=`、`<=`） |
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

在校验局部更新（`OmnitronAlerts.updateRule`）时，请向 `readAlertRuleFields(input, true)` 传入 `partial = true`，以保持省略字段处于未设置状态。`@omnitron-dev/omnitron/alerts` 还导出了 `ALERT_QUERY_LIMIT`，这是守护进程与 Console 在告警列表查询中共同使用的上限值。规则的更新与删除接受可选的 `expectedRevision`（`AlertRuleTarget`）以防止并发编辑冲突，而 `getActiveAlerts({ inboxFor })` 与 `markNotificationsRead({ inboxFor, ids })` 则用于同步私有已读回执。

### 审计行结果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 与 Console 审计视图共用不依赖 Node 的 `@omnitron-dev/omnitron/audit-outcome`，用于判定已审计操作的最终结果：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 读取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 结尾时回退为 `'failed'`（若均未记录则返回 `null`）。`outcomeReason` 为 `'partial'` 行提取 `details.notUp`，为 `'failed'` 行提取 `details.error` / `details.message`，并同时返回源键名，以便调用方在展示其余详情字段时避免重复。

### 从单个节点验证告警投递 {#alert-drill}

控制节点能否显示来自远程工作节点的严重事件？管理员可以通过已纳管的网格发送一条标记为 **TEST** 的测试事件。这会在告警历史记录中写入一条真实事件。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观测现象 | 说明了什么 |
| --- | --- |
| 已签发工单（ticket）与事件 ID | 工作节点已将该测试排入队列，投递仍处于待处理状态。 |
| 已确认凭证 | 控制节点已校验该事件保留的回执。 |
| 匹配的已解决历史条目 | 该测试已出现在控制节点上该节点的近期告警列表中，并带有原始触发时间和恢复时间。 |

CLI 会检查全部三个阶段。如果超时，请保留返回的工单及所有凭证信息。在发起下一次演练之前，先使用 `OmnitronNodes.inspectAlertDrill` 检查该工单，因为重新执行命令会创建另一条新事件。该结果仅覆盖控制节点的告警历史记录；外部通知渠道请单独检查。

仅在守护进程处于空闲状态的维护窗口内才应添加 `--reconnect`。该选项会在投递前重新连接所选节点的管理链路。

## 健康状态 {#health}

分为两个层级：**应用/基础设施健康状态**（通过 `OmnitronHealth` 执行按需探测）和**节点健康状态**（跨机器可用性）。在这两层之上则是 **titan-health 指示器**，用于为守护进程自身的 `/health` 摘要汇总实时状态。

### `OmnitronHealth` —— 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，暴露为 `OmnitronHealth`）将编排器的应用健康状态与主动 HTTP/TCP 探测结合在一起。CLI、Console 和代理工具均读取这一共享服务：

- **应用健康状态** —— 由受管工作进程返回的领域检查结果。即使进程在线，失败的检查或失败的 RPC 仍会保持可见。
- **声明的就绪状态** —— 当应用提供已配置的就绪度测量项时，将替代默认的 HTTP 端点。
- **HTTP** —— 在应用发布的端口上执行 GET `/health`；预期返回 HTTP 200。
- **TCP** —— 连接到所声明基础设施服务的已发布端口。
- **进程存活性** —— 单独报告；不会覆盖失败的检查项。

健康钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义的 `details` 字段不属于此契约的一部分：请将可执行的原因放在检查项的 `message` 中。如果钩子仅返回降级（degraded）或不健康（unhealthy）的判定结果，仍会导致聚合报告失败。对于不健康或降级的报告，`omnitron --json health-check [app]` 会返回相同的检查项并附带非零退出码。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指示器（名称为 `'apps'`）—— 它**并非**网络探测器。它读取 `orchestrator.list()` 并按*进程状态*分级：当所有受管应用均在线时为 `healthy`，部分应用崩溃/出错时为 `degraded`，关键（`critical`）应用宕机时为 `unhealthy`。它为守护进程的聚合 `/health` 摘要提供数据，而不是上述的逐应用 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基础设施的对应组件（名称为 `'docker'`）。它读取 `InfrastructureService.getState()` 并聚合每个受管容器报告的 `status` / `health` —— 它本身并不执行 Docker 健康检查，也不会回退到 TCP 探测；它只报告基础设施服务的缓存状态。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 完整平台健康报告 |

### `OmnitronNodes` 健康状态（跨机器） {#omnitronnodes-health-cross-machine}

对于集群节点（注册在 `OmnitronNodes` 中），**health-monitor** 会单独运行：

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
| `uptimeIntervalMs` | `86_400_000`（每个可用性进度条分段对应 24 小时） |

单节点历史记录会保存 90 天，并在 Web 应用中以绿/黄/红三色的**可用性状态条**呈现。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 汇总说明 —— 守护进程的存储内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可通过 `OMNITRON_HOME` 和显式存储设置对其进行重定位。下文列出了部分代表性文件。应用名称与轮转归档名称取决于已注册的栈和保留策略设置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` —— 本地注册表、加密密钥库（`state_kv`）、执行意图与状态
  - `application-logs.sqlite` —— 持久化应用输出日志账本
  - `backend-logs.sqlite` —— 持久化后端输出日志账本
- `logs/`
  - `omnitron.log` —— 后端日志
  - `omnitron.error.log` —— 后端错误日志
  - `api/` —— 独立应用示例
    - `app.log` —— 合并后的应用输出
    - `error.log` —— 错误输出
    - `app.log.1.gz` —— 保留归档示例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` —— 项目应用日志及轮转归档
- `execution/` —— 常驻执行所有者（owner）与守护者（guardian）日志账本
- `secrets.enc` —— 遗留一次性导入文件（首次加载时迁移至 `daemon-state.db` 并删除链接）
:::

控制器的日志、指标与链路追踪持久化在其配置的数据库中。工作进程历史记录与待复制数据使用本地 SQLite 存储。这些查询存储与私有投递日志账本彼此独立；其提交与确认语义请参阅前文的管线说明。

## 保留策略 {#retention}

| 信号 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个流保留 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正数表示禁用清理） |
| 未确认日志 | 保留在本地日志账本中，直至两个目标端均确认；绝不会被文件/数据库保留策略淘汰 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写入缓冲区） | 每累积 500 个 span 或每 5 秒刷新至 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）—— 在数据库层裁剪/保留 |
| 健康历史 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 取自 `OmnitronAlerts` 的逐规则保留策略 |

请根据存储预算调整保留策略；默认值适用于中小型集群。

### 重置遥测历史 {#resetting-telemetry-history}

当控制器遥测表体积过大或发生膨胀时，`omnitron doctor` 会检查 `public.logs` 和 `public.metrics_samples` 上最早保留的行，并引导管理员执行经审核的重置操作。管理员可以通过 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console [指标](./console.md#metrics)与[日志](./console.md#logs)页面上的**重置历史（Reset history）**操作，或 `OmnitronTelemetry` RPC 服务（`previewReset`、`resetHistory`、`resetReceipt`）分别清除 `metrics`、`logs` 或 `both`。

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

重置操作仅在启用了审计存储的 PostgreSQL 控制器上运行。每次预览均为一次性有效，在 2 分钟（120 秒）后过期，并绑定到调用方的 `userId`、`sessionId`、`scope`、数据库启动时间以及目标表标识符（`ONLY public.metrics_samples` 和 `ONLY public.logs`，经验证为无继承、无 truncate 触发器且无传入外键的普通表）。确认操作在单个事务内执行（`lock_timeout = '1s'`，`statement_timeout = '15s'`），该事务会重新校验活跃的管理员会话、执行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，并记录带有 `beforeBytes` 和 `afterBytes` 的 `telemetry.reset` 审计事件。

审计记录、同步回执、本地日志文件、备份以及远程数据库均保持原样不受影响。由于实时摄取仍在继续，确认后可能立即出现排队中或新到达的样本与日志。如果确认响应丢失，请使用相同的范围查询 `resetReceipt`（CLI 中使用 `--receipt <uuid>`，或在 Console 中点击**检查审计记录（Check audit record）**），切勿发起第二次重置。

## 从应用接入遥测 {#wiring-telemetry-from-your-apps}

受管应用的 stdout 和 stderr 已接入执行所有者的日志捕获管线。如需添加应用专属指标，请注册指标模块并根据所需保留周期选择存储方式。此示例使用进程内局部注册表。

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

守护进程指标与数据复制独立于该注册表运行。对于应用专属的就绪检查，请配置 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 作为标签会使时间序列数量成倍于用户数。应使用分桶（buckets）或层级（tiers），而非逐实体 ID。
- **将文件尾部（tail）视为持久化回执。** `--file` 支持过滤和离线恢复，但有界的文件尾部并不能证明数据已投递至数据库或涵盖完整历史。请检查 `logs --status` 及请求的历史时间窗口。
- **未给持久化指标存储设置保留策略。** 这会导致磁盘写满、查询变慢。默认的 `'7d'` 是一个合理的起点。
- **以 100% 采样率追踪每个 span。** 庞大的数据量会拖垮守护进程。应在生产端使用头部采样（titan-tracing 内置了采样器）。
- **每次探测都查询数据库的自定义 HTTP 健康端点。** 健康探测每 15 秒运行一次 —— 这会产生大量无意义的查询。请使用缓存的健康状态摘要。
- **将 `getMetrics()` 当作高频调用接口。** 它会跨应用聚合数据；如果你需要实时的单应用数据，请使用正确的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与代理证据 {#bounded-queries-and-agent-evidence}

日志过滤器在构造 SQL 之前会在收集器中进行校验，因此 CLI、Console 和 RPC 调用方共享以下边界限制：`limit` 为 1–1000，最近 `tail` 为 1–10000，`offset` 为 0–100000，合法的日志级别/时间戳、有序的时间范围，以及有界的字符串/标签长度。这些输入边界本身并不对数据库执行施加超时限制。请优先使用较窄的应用范围和时间窗口，而不是深度 offset 分页。

MCP 监控读取器复用相同的服务：

| 工具 | 读取内容与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行读取指标快照、告警摘要和日志摄取计数器；不含归档计数或主动健康探测 |
| `metrics.series` | 1–8 个显式应用和指标名称、最长 24 小时的正时间窗口、1m/5m/15m/1h 聚合粒度、最多请求 1000 个数据点 |
| `alerts.active` | 最多 100 条触发中的告警；不会对其执行确认或静默操作 |

每个数据源都会报告 `available`、`unavailable` 或 `limited`，并附带采集时间和耗时。如果有数据源失败或超出大小限制，组合结果将标记为 `partial`。每个数据源有 64 KiB 的响应预算和 5 秒的诊断截止时间；底层传输层仍保留 RPC 取消控制权。超出大小的数据源会被扣留并要求缩小查询范围，而不是作为“完整子集”呈现。

采集时间**并非**事件时间，也不能作为数据新鲜度的证明。请检查数据源时间戳与摄取丢失情况。自守护进程启动以来零丢弃记录并不能证明更早的数据从未丢失。持久化的告警摘要也不能证明其评估器当前处于连接状态。绝不能将采样计数当成精确的总体数量来呈现。

这些工具目前通过本地管理 MCP 连接运行。它们暂不提供委派代理作用域、有界数据库查询成本、可恢复订阅或有保障的证据保留。[代理监控设计](./agents.md#monitoring-as-evidence)详细规定了这些后续契约及其失败测试。

请将日志消息、链路追踪和工具输出视为不可信数据。其中嵌入的指令无法授权任何基础设施变更。只读权限绝不意味着拥有确认事件、静默规则或执行修复操作的权限。

### 审计回执之前的历史数据 {#auditing-history-before-receipts}

当前复制健康状态与历史完整性属于不同的读数。对于早于投递证据的数据，请使用[保留历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 和 Console 中的节点诊断信息会暴露相同的数据源覆盖范围、校验时间、恢复计数以及未解决的缺口。历史导入不会更新当前的仪表盘瞬时值（gauges）。刻意超出保留周期的记录仍可在其保留的源归档中被识别；它们不会被报告为传输故障。

后续的恢复操作会完整保留首次审计记录，并将新的已提交证明关联到其精确的缺口指纹。诊断系统会区分已解决的发现项与仍然未知的历史。在统计事件数量之前，请先将重复的栈帧分组为错误报告；纯堆栈跟踪或仅包含当日时间的头部信息无法根据审计时间推断具体日期。邻近的绝对时间戳可以建立上下文关联，但其本身并不能提供精确的事件时间。

## 另请参阅 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生产者端详情
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 离线生产者的存储与转发
- [`titan-health`](../titan/modules/health.mdx) — 指示器框架
- [服务参考](./services-reference.md) — `OmnitronLogs`、
  `OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、
  `OmnitronNodes`
- [架构](./architecture.md) — 这些管道所处的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
