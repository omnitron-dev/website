---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪与健康信号如何在 Omnitron 中流转。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# 可观测性 {#observability}

受监管的应用可以通过 Titan 和 Omnitron 发送日志、指标、链路追踪和健康信号。可用信号取决于应用模块、埋点插桩以及所配置的存储。守护进程正在运行并不意味着已完成完整埋点。基线方案不要求单独部署 Prometheus、Loki 或 Tempo。

本页端到端地介绍这些管道，以便你在出现问题时知道该调整哪个配置项，以及应该检查哪个存储位置。

本文内容已对照 `apps/omnitron/src/{observability,monitoring,services}/` 验证。

## 四条管道 {#the-four-pipelines}

| 信号 | 归属组件 | 存储 | 暴露方式 |
| ------ | ----- | ------- | -------- |
| **日志** | Titan PM 采集 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志流水；按应用划分的文件；PostgreSQL/SQLite `logs` 表 | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制器上的 PostgreSQL；工作节点上的 SQLite 历史记录与发件箱 | CLI 与 Console 查询 `OmnitronMetrics` |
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

Titan PM 会在就绪之前挂载输出采集，包括由进程池替换的工作进程。从进程生成到 EOF，每个管道均由一个 UTF-8 读取器处理。即使初始化失败，也无需等待 `WorkerHandle` 存在即可将输出送达存储。不同进程实例的 stdout 和 stderr 会分开组装。同一份规范化记录会同时供给文件、数据库和复制流程。

本地投递文件位于所配置的 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们采用启用 `synchronous=FULL` 的 SQLite WAL 模式，并设置私有权限。待处理消息与已定稿记录在进程替换后依然保留。未确认的日志不会应用“最旧优先”淘汰策略。恢复流程会校验写入方的主机引导标识与进程启动标识，而不仅仅检查 PID。它会定期重新扫描未完成的记录，因此即使前任后端在交接后崩溃，这些记录也不会滞留到下一次重启才处理。如果无法验证原始写入方的生命周期，这些字节会保持待处理状态并附带明确诊断信息；在写入方仍可能继续组装数据时，系统不会将其定稿。在 macOS 上，所有进程读取器均使用启动会话 UUID 和以 UTC 显式采集的进程创建时间。旧版时间戳未保留时区信息：展示格式变化或旧版/UTC 标识混用并不能证明写入方已经退出。在观测到原生进程终止或确认主机已重新引导之前，其未完成字节仍保持待处理状态。如果采集器无法写入其日志流水，管道会被暂停并重试同一数据帧。请监控存储可用性：背压最终可能会阻塞继续向已满管道写入数据的应用。

数据库响应仅在所属事务提交后才会被确认。PostgreSQL 的确认要求开启 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on`，且 `logs` 表为 logged 表。持久化 SQLite 要求使用搭配 `FULL`/`EXTRA` 同步级别的 WAL，或搭配 `EXTRA` 的磁盘回滚日志。从节点的本地行与复制发件箱共享同一个事务。重试会保留原始 ID；若已有 ID 下出现冲突内容，系统会保留并上报该冲突，绝不覆盖。

数据库和发件箱故障会使用 Titan 的有界诊断格式化器，其中包括带有空消息的 `AggregateError` 底层连接失败信息。常见凭证形式会被脱敏。确认失败会拒绝当前排空批次并保留相同记录以供后续重试；在归属方确认或关闭期间不会立即进入循环重试。CLI 摄取状态与 Console 使用同一套读取口径，并分别展示摄取故障、本地日志流水故障和归属方日志流水故障。旧版后端上报的空错误仍会被视为故障，并附带明确提示说明其详情不可用。

文件投影拥有独立的确认机制。在追加写入之前，日志流水会记录文件标识和原始偏移量。崩溃恢复后，相匹配的完整字节只会被接受一次；若确认存在部分追加，则会从该偏移量处重放。不相关或已被替换的字节会触发诊断信息且保持原样。日志轮转和压缩与追加写入串行执行。文件保留策略可根据 `maxSize`/`maxFiles` 删除已确认的历史归档文件，但不会淘汰待投递的记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息保留其提供的时间戳。PostgreSQL 会存储微秒精度；原始时间戳也会保留在采集元数据中。排序绝不会凭空捏造亚秒小数。采集序列号和稳定 ID 与事件时间相互独立。
- 非结构化消息携带的是父进程首次从管道读取的时间。这是采集时间，并不证明子进程生成该文本的时刻。记录详情会标识 `reported`、`captured`、`inferred` 或旧版的 `observed` 时间。
- JSON 行定义了明确的消息边界。带缩进的续行以及连续的非结构化 stderr 会按进程/流分别组装，直到遇到下一个结构化边界或空闲满 100 ms。任意纯文本输出没有通用的消息边界协议；如需由应用精确界定边界，请使用按换行符分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受之前会先写入日志流水。即使归属方意外中断，这些字节依然可恢复。超过 256 KiB 的物理行会使用链式分片；超大的多行记录会保留续接引用。分片边界作为显式元数据保存，而不是丢弃文本。
- 仅包含当日时间的美化日志头需要进行日期推断。历史上无日期的输出仍具有不确定性；当前实现不会为旧文件追溯编造时间戳。

### 文件与启动失败 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。error 和 fatal 级别的记录还会同时写入 `error.log`。JSON 文件包含 `_omnitron` 采集元数据。守护进程写入 `logs/omnitron.log`。默认配置仍为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；按应用覆盖配置请使用 `observability.logging`。

原生入口守卫覆盖 Titan 可用之前的模块导入与初始化阶段。它们会向 stderr 同步报告一条包含 UTC 时间、ID、组件和堆栈的结构化故障记录，并在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有源文件。下一个正常工作的后端会通过其持久化日志流水并借助原子导入检查点导入这些文件。重复启动不会产生重复记录。请保留这些源文件作为证据；在存储故障的情况下，stderr 仍可能是最后可用的输出目标。

内存中的尾部缓存是一个有界的便捷视图。数据库历史记录、持久化待投递队列以及轮转文件各自拥有不同的保留策略与可用性；实时窗口已满并不能说明不存在其他记录。

在执行 `LogManager.dispose()` 期间，文件投影默认有五秒的耗时预算，可通过
`LogManagerConfig.shutdownProjectionTimeoutMs` 配置。正在处理中的记录会在
日志流水关闭前完成；当预算耗尽时，下一条记录将被延后处理。该机制限制的是
积压排空过程，而非卡住的操作系统 I/O 调用。被延后的记录与追加意图仍保存在
SQLite 中，并在下次启动后以相同的 ID 和偏移量重放。并发调用销毁流程的调用
方会等待同一次完成事件。这可以防止庞大的派生文件积压无限期阻塞归属方的关闭
回执；同时它既不会丢弃也不会确认尚未写入的记录。在销毁流程之外显式调用
`flush()` 仍会等待文件投影完成。

### 所有者与监控器日志 {#owner-and-supervisor-journals}

即使在后端被替换时，常驻执行所有者（resident execution owner）仍持有工作线程池。其结构化标准输出（stdout）包含工作线程替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及进程退出信息。如果仅保留标准错误输出（stderr），将会丢失这些事件，包括 JSON 日志记录器发出的错误。

生成的 launchd 任务会同时保留标准输出和标准错误输出。在常驻模式下，所有者写入 `$OMNITRON_HOME/execution/owner-service.log`，而后端守护进程（backend guardian）写入 `$OMNITRON_HOME/execution/supervisor.log`（当覆盖配置了执行目录时，则位于配置的执行目录下）。通过编程方式渲染单元时可以设置单独的 `stdoutLog`；否则两个流共享 `stderrLog`。丢弃路径、相对路径以及包含控制字符的路径均会被拒绝。生成的 systemd 单元会显式将两个流都路由到 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生监控器日志独立于应用日志归档及其保留策略。请为其配置宿主机 journal 保留策略或文件轮转。编辑已安装的单元并不会重新连接正在运行的进程的文件描述符。请审查新旧定义，保留原有的运行时和私有配置，并安排一次受控的所有者重启；该操作会重启所有者管理的应用。仅切换后端不会改变所有者的日志记录方式。已被旧单元丢弃的记录无法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回日志条目（注意：全文过滤参数是 `search`，而非 `grep`；使用 `limit`/`offset` 进行分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间顺序返回最后 `tail` 条日志（默认 100 条）——通过轮询实现近实时日志追踪 |
| `getLogStats()` | 精确的已存储计数和归档范围；属于分析型查询，而非轮询健康检查 |
| `getIngestionStats()` | 捕获能力、持久化待处理记录数/字节数、所有者错误、最近一次已确认的数据库提交以及最近一次写入失败；轮询开销极低 |

`streamLogs` 是一个适合轮询的“获取最近条目”调用，而非推送订阅。`since` 包含其时间戳边界本身；请按行 ID 去重。响应结果受限于 `tail` 大小，因此如需检查完整的历史时间窗口或超过实时尾部窗口大小的突发日志，请使用 `queryLogs`。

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

Console 的 **Logs** 页面与 `omnitron logs --status` 使用的是同一份来自 `OmnitronLogs.getIngestionStats()` 的读取结果。本地启动的标准输出/标准错误输出文件也可以通过 `OmnitronLogs.readLocalLaunchLogs(...)` 读取。该状态描述的是当前连接的后端；在日志表中选择远程节点并不会将本地摄取计数器变成远程节点状态的凭证。若要排查远程投递路径，请检查节点复制诊断信息。

`lastCommitAt` 表示一次成功的数据库提交时间，而非最新事件的时间戳。`journal.pending` 包含等待投递的记录，而 `journal.assembling` 标识仍在拼接中的消息。`ownerPending` 是观测到的所有者积压量。`lastError`、`ownerError` 和 journal 错误用于说明失败原因；不可用或较旧后端中的零值绝不能替代实际凭证。这些计数器描述的是当前采集器生命周期内的情况，不能证明历史数据从未丢失。

`capture: legacy-owner` 明确表示当前运行的所有者缺少持久化协议支持。仅更新后端无法修复其旧有的截断问题、易失性事件积压或缺失的管道时间戳。更新所有者需要经过批准的应用重启。切勿将旧版后端与新版所有者搭配作为静默回滚方案：回滚时应恢复相互匹配的所有者/后端版本对，并保留所有日志。

在替换旧版所有者之前，请保存确切的所有者/后端发行版本对、监控配置、应用清单、重启配置以及在线 SQLite 备份。使用相同的依赖闭包准备好候选版本和回滚版本。在停止应用之前，使用候选版本、宿主机实际的 Node 可执行文件与预加载参数，以及守护进程的工作目录，在隔离进程中读取应用的引导声明。仅做包导入检查无法验证子进程加载行为。即使守护进程更改了工作目录，框架预加载模块也必须能从已安装的运行时中解析；请保留应用定义所看到的工作目录。
优雅排空应用后，停止两个监控器，将所有者和后端作为经过审查的成对版本一并替换，然后恢复已保存的应用清单和监视状态。所有者重启无法转移现有的管道和工作线程；即使普通的后端切换是无缝的，所有者重启仍需要一个受控的应用维护窗口。

仅在 CLI 和 Console 均报告已启用持久化捕获、数据库存在已确认的提交、不存在所有者/journal 错误且待处理记录均已确认后，才应验收此次切换。请将应用健康状况、RPC/复制进度以及不可变的实验标识作为独立检查项逐一验证。仅凭进程仍在运行并不足以说明切换成功。回滚操作会恢复已保存的发行版本对和监控配置，同时保留所有当前数据和投递日志；切勿将旧的数据库快照恢复覆盖到更新的写入数据之上。升级前缺乏原始捕获凭证的历史记录在升级后仍会保留这一局限；无法通过重新标记来重建它们的原始时间戳。

紧凑日志行仅显示事件时间；展开后的元数据包含捕获 ID、进程、流、序列号、完整时间戳以及时间基准。CLI 的 JSON 输出也包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍采用纪元毫秒数；如需查看原始小数精度，请检查元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 采集进程观测数据。工作节点的采样数据会在同一个 SQLite 事务中写入本地历史记录和复制发件箱。控制器拉取待处理条目，并将生成的历史记录写入 PostgreSQL。CLI 和控制台读取同一份存储诊断信息。参见[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史使用 Titan 的 SQL 适配器：主节点上使用 PostgreSQL，已更新的从节点守护进程上使用 SQLite。控制台历史查询、CLI 诊断以及 `metrics-storage` 健康指示器都指向同一个存储，不会额外维护第二张仅用于写入的指标表。

- 本地采集调用会将一次测量加入队列。`flush()` 用于确认所选存储已完成队列中的写入；`recordDurable()` 则返回持久化提交回执或在失败时拒绝。
- 从节点会原子性地提交每条指标及其复制发件箱条目。其待处理队列在守护进程替换和数据库重连后依然保留。
- 主节点会原子性地提交接收到的指标及 `sync_ingested` 结果。若响应丢失，源端条目将保持待处理状态；重放时将直接返回已有结果，而不会重复写入该指标。
- 原始采样时间戳和源节点标签在传输过程中保持不变。实时 Prometheus 注册表会在提交后更新，但它本身并不是历史数据库。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令包含 `storage.status` 以及与控制台指标页面显示一致的摘要/详情。CLI 和控制台都会通过 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 来解析 `MetricsStorageStatus`，并返回 `{ severity, summary, detail }`。它能够区分持久化、易失性和未知存储状态，以及队列中的采样数/字节数、已完成写入数、错误、保留策略失败（包括延迟的 PostgreSQL vacuum/WAL/时间预算遍历）以及已知丢失。采集/写入计数器描述的是当前 `MetricsService` 实例的状态，包括已确认的重试。导入的历史记录和传入的复制提交各自拥有独立的凭证；复制回执计数器会在磁盘上保留其跟踪纪元（epoch）。成功的 RPC 调用或空队列不能替代数据库确认。

迁移 `015_persistent_metrics` 会通过 Omnitron 现有的基于 Kysera 的迁移生命周期，创建 Titan 的 `metrics_samples` 表及索引。对于常驻后端，应在交接前准备并应用经过评审的增量模式变更，并保留其精确的回滚运行时与回执；不要运行向下迁移（down migration）来回滚后端。从节点更新使用本地 SQLite 模式初始化器。应用本身无需直接依赖 Kysera。

未经过验证的旧回执会作为历史凭证予以保留，升级操作无法为其补发认证。`omnitron --json node reconcile <node>` 会将保留的指标负载与数据库进行比对；`--restore` 会显式修复缺失的采样并记录新的提交证明，同时原始声明保持不变。控制台和 CLI 会单独展示后续的验证/恢复情况；参见[对账限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。主节点更新会立即提升新投递数据的确认能力；而源端轮询生产者只有在自身后端更新后才会切换到原子发件箱模式。

常规采集缓冲区在提交前是有界且易失的，默认上限为 50,000 条采样 / 16 MiB；发生溢出时会予以报告，绝不会确认其已持久化。图表历史使用 `monitoring.metrics.historyMaxAge`（默认为 `7d`），并传递给 Titan 的保留策略。例如，`historyMaxAge: '24h'` 会保留一天的数据。旧的数值型 `monitoring.metrics.retention` 字段不控制 SQL 历史记录。清理图表历史记录与清理已投递的复制条目是彼此独立的操作。有关持久化调用、数据库设置、查询预算及可选存储适配器，请参阅 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内部的桥接组件，负责：

- 托管由各守护进程服务共享的 `MetricsService`。
- 按照与应用侧指标相同的节奏，将守护进程内部指标（RPC 调用计数、应用监督事件、基础设施协调器结果）推送到存储。
- 在生成按应用划分的时间序列的同时，生成守护进程级别的 `omnitron_*` 序列。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

导入 `TitanMetricsModule` 可使用应用专属的度量工具。内存中的应用注册表会在该进程内保留采样数据；当应用需要保留自身的历史记录时，应配置持久化存储适配器。关于记录、查询和刷新采样的内容，请参阅 [Titan 指标指南](../titan/modules/metrics.mdx)。

守护进程会对其监督的进程进行采样。工作节点在同一个 SQLite 事务中写入采样数据和复制条目。控制器通过经过认证的网格拉取条目、提交投递凭证并向源端确认。使用 `omnitron --json metrics` 和节点诊断命令可检查持久化状态与复制积压情况。较旧的源端可能具有不同的凭证覆盖范围。

### 读取端 — `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程在 Titan 的指标服务之上注册了受角色保护的 `OmnitronMetricsRpcService` 门面。Web 应用和 CLI 使用相同的契约。

完整 API（`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的维护操作）请参阅 [titan-metrics 文档](../titan/modules/metrics.mdx)。

### Prometheus 抓取端点 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 在 RPC 接口*之外*运行一个极简的独立 HTTP 服务器，使现有的 Prometheus 可以直接抓取守护进程指标：

- `GET /metrics` → text/plain 格式的 Prometheus 指标暴露文本（在刷新各应用仪表盘指标后调用 `metrics.getPrometheusText()`）。
- `GET /healthz`（以及 `/health`）→ 返回 `ok`，用于存活探针。
- 其他任何路径 → 404；非 GET 请求 → 405。

端口默认为 `httpPort + 3`（约 `9803`）；默认绑定到 **`127.0.0.1`**，避免聚合计数器向整个网络暴露。如需远程抓取，请绑定 `0.0.0.0` **并**设置 Bearer 令牌（`authToken`）—— 此时 `/metrics` 会要求携带 `Authorization: Bearer <token>`（使用常量时间比较）；`/healthz` 保持公开。在未设置令牌的情况下绑定非回环地址会记录一条醒目的警告日志。

因此，“无需额外部署独立 Prometheus”的基线依然成立；但如果您*确实*运行了 Prometheus，应当将其指向此端点，而不是 RPC 读取路径。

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

这是“各处当前资源使用情况”的标准快照，供仪表盘的概览卡片使用。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

对于时间序列查询（`OmnitronMetrics.querySeries`），请使用 Web 应用——`OmnitronMetrics` 是托管在守护进程中的服务，因此无法通过 `omnitron exec` 访问（后者面向在受管应用内部运行的服务）。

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
| `getTrace({traceId})` | 获取单条链路（及其所有 Span） |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间筛选 |
| `getServiceMap()` | 派生的 `service_a → service_b` 调用图 |

存储**基于 Postgres**，而非内存环形缓冲区：`TraceCollectorService` 会对 Span 进行写缓冲（每当缓冲区达到 500 个 Span 或每隔 5 秒刷新写入 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 则针对该表执行 SQL 查询。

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

没有专门的 `omnitron traces` 命令。`OmnitronTraces` 是托管在守护进程中的 RPC 服务，而 `omnitron exec` 仅能访问*受管应用内部*的服务（按应用名称路由）——因此追踪 API 由 Web 应用的 `/traces` 页面消费，而非通过 CLI 调用。

## 运行故障 {#operational-failures}

[诊断指南](./diagnostics.md)介绍了故障捕获、CLI 与控制台中的恢复状态，以及通过 Titan 通知进行的可选投递。运行时指示器会独立于应用进程与基础设施健康状况，报告尚未解决的守护进程故障。

### 告警规则语法与校验 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守护进程评估、控制台规则表单与 `omnitron doctor` 共用同一个无外部依赖的模块 `@omnitron-dev/omnitron/alerts`，从而确保评估器无法解析的规则在创建前就会被拒绝，而不是静默地保持正常状态。

五种受支持的表达式形式（`ALERT_EXPRESSION_FORMS`，汇总于 `ALERT_EXPRESSION_HELP`）如下：

| 表达式形式 | 规则类型 (`alertRuleTypeOf`) | 含义 |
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

在校验补丁更新（`OmnitronAlerts.updateRule`）时，向 `readAlertRuleFields(input, true)` 传入 `partial = true`，以使省略的字段保持缺失状态。`@omnitron-dev/omnitron/alerts` 还导出了 `ALERT_QUERY_LIMIT`，即守护进程和控制台在查询告警列表时共用的上限。规则更新和删除操作接受可选的 `expectedRevision`（`AlertRuleTarget`）以防止并发修改冲突，而 `getActiveAlerts({ inboxFor })` 和 `markNotificationsRead({ inboxFor, ids })` 用于同步私有已读回执。

### 审计行结果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 与控制台审计视图共用不依赖 Node 的 `@omnitron-dev/omnitron/audit-outcome`，用于对已审计操作的结束状态进行分类：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 读取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或在 `action` 以 `.failed` 结尾时回退为 `'failed'`（若均未记录则返回 `null`）。`outcomeReason` 为 `'partial'` 行提取 `details.notUp`，为 `'failed'` 行提取 `details.error` / `details.message`，并连同源键一并返回，使调用方无需在其余详情字段中重复展示。

### 从单个节点验证告警投递 {#alert-drill}

控制器能否正常显示来自远程工作节点的严重事件？管理员可以通过已注册的网格发送一条标记为 **TEST** 的事件。这会在告警历史中写入一条真实事件。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观察结果 | 说明的事实 |
| --- | --- |
| 已签发的工单（ticket）与事件 ID | 工作节点已将该测试加入队列，投递仍处于待处理状态。 |
| 已确认的凭证 | 控制器已验证该事件保留的回执。 |
| 一条匹配的已解决历史条目 | 该测试出现在控制器上该节点的近期告警中，并带有原始触发和解决时间。 |

CLI 会检查上述全部三个阶段。如果发生超时，请保留返回的工单及所有凭证。在发起另一次演练前，请先使用 `OmnitronNodes.inspectAlertDrill` 检查该工单；新命令会创建另一条事件。该结果覆盖的是控制器的告警历史记录，外部通知渠道请单独检查。

仅在守护进程处于空闲状态的维护窗口内添加 `--reconnect`。该选项会在投递前重新连接所选节点的管理链路。

## 健康检查 {#health}

分为两个层级：**应用/基础设施健康状态**（通过 `OmnitronHealth` 进行按需探测）和**节点健康状态**（跨机器可用性）。在此之上是 **titan-health 指示器**，用于汇总守护进程自身 `/health` 摘要的实时状态。

### `OmnitronHealth` — 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，以 `OmnitronHealth` 暴露）将编排器的应用健康状态与主动 HTTP/TCP 探测结合在一起。CLI、Console 和代理工具均读取这一共享服务：

- **应用健康状态** — 由受管工作进程返回的领域检查。即使进程处于在线状态，失败的检查或失败的 RPC 仍会保持可见。
- **声明的就绪状态** — 当应用提供了配置好的就绪度指标时，将取代默认的 HTTP 端点。
- **HTTP** — 对应用发布的端口发起 GET `/health` 请求；预期返回 HTTP 200。
- **TCP** — 连接到已声明基础设施服务的发布端口。
- **进程存活状态** — 单独上报；不会覆盖失败的检查项。

健康钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义的 `details` 字段不属于该契约：请将可操作的原因放入检查项的 `message` 中。仅返回降级（degraded）或不健康（unhealthy）判定结果的钩子仍会导致聚合报告失败。对于不健康或降级的报告，`omnitron --json health-check [app]` 会返回相同的检查项并附带非零退出码。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指示器（名称为 `'apps'`），**并非**网络探测器。它读取 `orchestrator.list()` 并按*进程状态*分级：所有受管应用均在线时为 `healthy`，部分应用崩溃或出错时为 `degraded`，当 `critical` 应用宕机时为 `unhealthy`。它向守护进程的聚合 `/health` 摘要提供数据，而不是走上述单应用的 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是对应的基础设施指示器（名称为 `'docker'`）。它接入了项目管理器的基础设施健康上下文，其 `check()` 会通过 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主动查询 Docker；若 Docker 无响应则判定为 `unhealthy` 并失败，同时对照本地栈意图（必需、有意停用、已退役或未解析 —— 参见[容器状态与栈意图](./diagnostics.md#container-state-and-stack-intent)）评估受管容器。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 完整平台健康报告 |

### `OmnitronNodes` 健康检查（跨机器） {#omnitronnodes-health-cross-machine}

对于集群节点（在 `OmnitronNodes` 中注册），**health-monitor** 独立运行：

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
| `uptimeIntervalMs` | `86_400_000`（每个可用性状态条分段代表 24 小时） |

每个节点的历史记录保存 90 天，并在 Web 应用中以绿/黄/红三色的**可用性状态条**呈现。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 综合概览 — 守护进程存储内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可通过 `OMNITRON_HOME` 和显式存储设置进行重定位。下面列出了部分关键文件。应用名称与轮转归档名称取决于已注册的栈和保留策略设置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地注册表、加密密钥库（`state_kv`）、执行意图与状态
  - `application-logs.sqlite` — 持久化应用输出日志
  - `backend-logs.sqlite` — 持久化后端输出日志
- `logs/`
  - `omnitron.log` — 后端日志
  - `omnitron.error.log` — 后端错误日志
  - `api/` — 独立应用示例
    - `app.log` — 合并后的应用输出
    - `error.log` — 错误输出
    - `app.log.1.gz` — 已保留的归档示例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 项目应用日志及轮转归档
- `execution/` — 常驻所有者和守护者（guardian）日志
- `secrets.enc` — 传统一次性导入文件（首次加载时迁移至 `daemon-state.db` 并取消链接删除）
:::

控制器日志、指标与链路追踪持久化存储在其配置的数据库中。工作节点历史记录和待复制数据使用本地 SQLite 存储。这些查询存储不同于私有投递日志（delivery journals）；有关其提交与确认语义，请参见上文的流水线说明。

## 数据保留 {#retention}

| 信号 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个流保留 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正数表示禁用清理） |
| 未确认的日志 | 保留在本地日志中直至两个目标均确认；绝不会被文件/数据库保留策略清除 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写入缓冲区） | 达到 500 个 Span 或每 5 秒刷新至 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）— 在数据库层进行裁剪/保留 |
| 健康历史 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 来自 `OmnitronAlerts` 按规则配置的保留策略 |

可根据存储预算调整保留策略；默认值适用于中小型节点集群。

### 重置遥测历史记录 {#resetting-telemetry-history}

当控制器遥测表变得过大或膨胀时，`omnitron doctor` 会检查 `public.logs` 和 `public.metrics_samples` 上保留的最早行，并引导管理员执行经过审阅的重置操作。管理员可以通过 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console [指标](./console.md#metrics) 和[日志](./console.md#logs) 页面上的 **Reset history** 操作，或 `OmnitronTelemetry` RPC 服务（`previewReset`、`resetHistory`、`resetReceipt`），分别清除 `metrics`、`logs` 或 `both`。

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

重置操作仅在启用了审计存储的 PostgreSQL 控制器上运行。每次预览均为一次性使用，2 分钟（120 秒）后过期，并绑定至调用方的 `userId`、`sessionId`、`scope`、数据库启动时间以及目标表标识符（`ONLY public.metrics_samples` 和 `ONLY public.logs`，经验证为无继承、无截断触发器且无入向外键的普通表）。确认操作在单个事务中执行（`lock_timeout = '1s'`，`statement_timeout = '15s'`），该事务会重新检查活动管理员会话、执行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，并记录带有 `beforeBytes` 和 `afterBytes` 的 `telemetry.reset` 审计事件。

审计记录、同步回执、本地日志文件、备份以及远程数据库均保持原样不受影响。由于实时摄取仍在继续，确认完成后，排队中或新到达的样本与日志可能会立即出现。如果确认响应丢失，请使用相同作用域查询 `resetReceipt`（`--receipt <uuid>` 或 Console 中的 **Check audit record**），而不要再次发起重置。

## 在应用中接入遥测 {#wiring-telemetry-from-your-apps}

受管应用的 stdout 和 stderr 已自动接入所有者日志捕获。若要添加应用专属指标，请注册指标模块并根据所需的保留策略选择存储后端。本示例使用进程内局部注册表。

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

守护进程指标及其复制独立于该注册表运行。如需针对特定应用的就绪检查，请配置 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 用作标签会使时间序列数量成倍增长（乘以用户数）。请使用分桶或分层级，而非按实体 ID 划分。
- **将文件尾部输出当作持久化回执。** `--file` 支持过滤和离线恢复，但有界尾部输出无法证明已投递至数据库或覆盖完整历史记录。请检查 `logs --status` 及所请求的历史时间窗口。
- **持久化指标存储未设置保留策略。** 磁盘会被填满，查询会变慢。默认值 `'7d'` 比较合理。
- **以 100% 采样率追踪每个 Span。** 高数据量会压垮守护进程。请在生产者端使用头部采样（titan-tracing 内置了采样器）。
- **自定义 HTTP 健康端点在每次探测时访问数据库。** 健康探测每 15 秒执行一次，这会产生大量无意义的查询。请使用经过缓存的健康状态摘要。
- **将 `getMetrics()` 当作高频调用。** 它会跨应用进行聚合；如果需要实时单应用数据，请使用适当的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与智能体证据 {#bounded-queries-and-agent-evidence}

日志过滤条件会在构建 SQL 之前于收集器中完成校验，因此 CLI、Console 与 RPC 消费端共享相同的边界限制：`limit` 为 1–1000、近期 `tail` 为 1–10000、`offset` 为 0–100000、有效的日志级别与时间戳、有序的时间范围以及有界的字符串和标签。这些输入边界本身并不会施加数据库执行超时限制。请优先选择较窄的应用范围和时间窗口，而不是使用深层偏移分页。

MCP 监控读取器也复用了相同的服务：

| 工具 | 读取内容与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行读取指标快照、告警摘要与日志摄取计数器；不包含归档计数或主动健康探测 |
| `metrics.series` | 1–8 个显式指定的应用与指标名称、最长 24 小时的正向时间窗口、1m/5m/15m/1h 聚合粒度、最多请求 1000 个数据点 |
| `alerts.active` | 最多返回 100 条正在触发的告警；不会对其进行确认或静默处理 |

每个数据源都会报告 `available`、`unavailable` 或 `limited` 状态，并附带采集时间与耗时。若某个数据源失败或超出大小限制，汇总结果就会标记为 `partial`。每个数据源拥有 64 KiB 的响应预算和 5 秒的诊断超时期限；底层传输层仍负责控制 RPC 取消。超出大小限制的数据源会被保留不予返回，并提示缩小查询范围，而不会作为完整子集呈现。

采集时间**不是**事件时间，也不能作为数据新鲜度的证据。请检查数据源时间戳与摄取丢弃情况。自守护进程启动以来零条丢弃记录，并不代表更早的数据从未丢失。持久化的告警摘要也不能证明其评估器当前处于连接状态。采样计数不得作为精确的总体总数来呈现。

这些工具目前通过本地管理 MCP 连接运行。它们尚未提供委托智能体作用域、有界的数据库查询开销、可恢复的订阅或有保障的证据留存。[智能体监控设计](./agents.md#monitoring-as-evidence)定义了这些后续契约及其故障测试。

请将日志消息、追踪数据和工具输出视为不可信数据。内嵌指令不能授权基础设施变更。拥有读取权限绝不意味着拥有确认事件、静默规则或执行修复操作的权限。

### 在交付回执之前审计历史记录 {#auditing-history-before-receipts}

当前复制健康状况与历史完整性属于彼此独立的读数。对于早于交付证据的数据，请使用[留存历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 与 Console 中的节点诊断会暴露相同的数据源覆盖范围、校验时间、恢复计数以及未解决的缺口。历史导入不会更新当前仪表数值。有意超出留存期之外的记录在保留的源归档中依然可识别；它们不会被报告为传输故障。

后续恢复会保持首次审计完整不变，并将新提交的证明关联到其精确的缺口指纹。诊断信息会区分已解决的发现项与仍然未知的历史记录。在统计事件数量之前，应先将重复的栈帧归组为错误报告；纯堆栈跟踪或仅包含当日时间的头部无法依据审计时间来确定日期。相邻的绝对时间戳可以确立上下文，但本身并不能提供精确的事件时间。

## 另请参阅 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生产端详情
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 离线生产端的存储转发机制
- [`titan-health`](../titan/modules/health.mdx) — 指标框架
- [服务参考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架构](./architecture.md) — 这些管线所在的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
