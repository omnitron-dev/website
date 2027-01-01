---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪与健康状态如何在 Omnitron 中流转。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# 可观测性 {#observability}

受托管的应用可以通过 Titan 和 Omnitron 输出日志、指标、链路追踪以及健康状态信号。可用信号取决于应用模块、埋点插桩以及所配置的存储。守护进程处于运行状态并不意味着已完成全面埋点。基准配置无需额外单独部署 Prometheus、Loki 或 Tempo。

本文端到端介绍这些数据管道，以便你在出现问题时明确应该调整哪项参数、检查哪类存储。

本文内容已依据 `apps/omnitron/src/{observability,monitoring,services}/` 核验。

## 四条核心管道 {#the-four-pipelines}

| 信号 | 负责组件 | 存储位置 | 暴露方式 |
| ------ | ----- | ------- | -------- |
| **日志** | Titan PM 采集 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志；按应用划分的文件；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制端上的 PostgreSQL；工作节点上的 SQLite 历史记录与发件箱 | CLI 与 Console 查询 `OmnitronMetrics` |
| **链路追踪** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），带写缓冲 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康状态** | `OmnitronHealth`（应用/基础设施探针）+ `OmnitronNodes` 健康监控（节点集群） | 状态存储 / 节点历史中的滚动窗口 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 会在就绪前安装输出采集器，包括被进程池替换的工作进程。每个管道从进程生成到 EOF 均由一个 UTF-8 读取器负责处理。即使初始化失败，也无需等待 `WorkerHandle` 创建完成即可将输出送达存储。来自不同进程实例的 stdout 与 stderr 会分别进行组装。同一份规范记录会同时供给文件、数据库以及复制同步使用。

本地投递文件位于已配置的 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们采用启用 `synchronous=FULL` 的 SQLite WAL 模式，并配有私有访问权限。待投递消息和已定稿记录在进程替换后依然保留。未确认的日志不会应用“最旧优先”淘汰策略。恢复流程会校验写入方的主机启动标识与进程启动身份，而不仅仅是其 PID，并会周期性地重新检查未完成的记录，从而避免上一个后端在交接后退出时将这些记录滞留到下一次重启。如果无法验证原始写入方的生命周期，这些字节会保持待处理状态并附带明确诊断信息；在写入方仍有可能正在组装数据时不会将其定稿。在 macOS 上，所有进程读取器均使用启动会话 UUID 以及明确以 UTC 采集的进程创建时间戳。历史遗留的时间戳未保留时区信息：仅凭显示格式变化或遗留/UTC 身份混用并不足以证明写入方已退出，其未完成字节会持续保持待处理状态，直至观测到原生进程退出或经过验证的主机启动变更。如果采集器无法写入日志，管道会被暂停并重试同一数据帧。请监控存储空间可用性：背压最终可能会阻塞持续向已满管道写入数据的应用。

只有在包含该操作的事务提交后，数据库响应才会被确认。PostgreSQL 确认要求开启 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on`，并使用记录 WAL 的 `logs` 表。持久化 SQLite 要求开启 `FULL`/`EXTRA` 模式的 WAL，或使用开启 `EXTRA` 的磁盘回滚日志。从节点的本地数据行与复制发件箱共享同一事务。重试时会保留原始 ID；若同一 ID 下出现冲突内容，系统会予以保留并上报，绝不覆盖。

数据库与发件箱故障会使用 Titan 的有界诊断格式化器进行处理，其中包括消息为空的 `AggregateError` 底层连接失败信息。常见凭据格式会被脱敏处理。确认失败会拒绝本次排空（drain），并保留相同记录供后续重试；在所有权确认或关闭过程中不会立即陷入循环。CLI 摄入状态与 Console 使用相同的读取逻辑，并将摄入失败、本地日志失败与所有者日志失败分开展示。由旧版本后端上报的空错误仍会被视为故障，并附带明确提示说明其详细信息不可用。

文件投影拥有独立的确认机制。在追加写入前，日志会记录文件标识及原始偏移量。崩溃恢复后，与原偏移匹配且完整的字节会被一次性接受；已证实的部分追加则会从该偏移量起重新回放。不相关或已被替换的字节会触发诊断信息并保持原样不动。日志轮转与压缩会与追加操作串行执行。文件保留策略可根据 `maxSize`/`maxFiles` 删除已确认的历史归档，但不会淘汰待投递记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息会保留其自带的时间戳。PostgreSQL 会存储微秒级精度；原始时间戳也会保存在采集元数据中。排序逻辑绝不会凭空构造亚秒级小数。采集序号与稳定 ID 独立于事件时间。
- 非结构化消息会携带父进程首次从管道读取到该数据的时间。这是采集时间，并不能证明子进程实际生成该文本的时刻。记录详情中会标明时间类型为 `reported`、`captured`、`inferred` 或历史遗留的 `observed`。
- JSON 行定义了明确的消息边界。带缩进的续行以及连续的非结构化 stderr 会按进程/流分别组装，直到遇到下一个结构化边界或空闲满 100 毫秒为止。任意纯文本输出不存在通用的消息边界协议；如需精确的应用级自定义边界，请使用按换行分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受之前会先写入日志。即便所有权进程中断，这些字节依然可恢复。超过 256 KiB 的物理行会采用链式分片；超大的多行记录会保留续接引用。分片边界属于显式元数据，并非被丢弃的文本。
- 仅包含当日时间的美化日志头需要结合上下文推断日期。历史上未标注日期的输出仍具不确定性；本实现不会为旧文件事后补造时间戳。

### 文件与启动失败 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。error 和 fatal 级别记录还会同时写入 `error.log`。JSON 文件中包含 `_omnitron` 采集元数据。守护进程写入 `logs/omnitron.log`。默认配置仍为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；各应用可通过 `observability.logging` 进行覆盖配置。

原生入口守卫覆盖 Titan 可用之前的模块导入与初始化阶段。它们会向 stderr 同步输出一条包含 UTC 时间、ID、组件及调用栈的结构化失败记录，并在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有源文件。下一个正常启动的后端会通过自身持久化日志及原子导入检查点导入这些文件。重复启动不会产生重复记录行。请妥善保留这些源文件作为排查证据；当存储发生故障时，stderr 仍可能是最终唯一可用的输出目标。

内存中的尾部日志缓存是一个有界的便捷视图。数据库历史记录、持久化待投递队列以及轮转文件各自拥有不同的保留期与可用性；实时窗口已满并不代表不存在其他记录。

`LogManager.dispose()` 期间的文件投影默认拥有 5 秒预算，可通过 `LogManagerConfig.shutdownProjectionTimeoutMs` 进行配置。正在写入的记录会在日志关闭前完成处理；当预算耗尽时，下一条记录将被推迟处理。这限制的是积压队列的排空时间，而非卡死的操作系统 I/O 调用。被推迟的记录和追加意图仍保存在 SQLite 中，并在下次启动后以相同的 ID 和偏移量重放。并发调用 dispose 的调用方会等待同一完成状态。这可以防止庞大的派生文件积压无限期阻塞所有权关闭回执；但不会丢弃或确认尚未写入的记录。在 dispose 之外显式调用 `flush()` 仍会等待文件投影完成。

### 所有者与监督器日志 {#owner-and-supervisor-journals}

即使后端被替换，常驻执行所有者仍保有工作进程池的控制权。其结构化标准输出（stdout）包含工作进程替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及进程退出信息。如果仅保留标准错误（stderr），就会丢失这些事件，包括 JSON 日志记录器发出的错误。

生成的 launchd 作业同时保留标准输出和标准错误。在常驻模式下，所有者写入 `$OMNITRON_HOME/execution/owner-service.log`，后端守护进程写入 `$OMNITRON_HOME/execution/supervisor.log`（若已覆盖配置，则位于所配置的执行目录下）。编程式单元渲染可以单独设置 `stdoutLog`；否则两个流共享 `stderrLog`。丢弃路径、相对路径和包含控制字符的路径均会被拒绝。生成的 systemd 单元会显式地将两个流都路由到 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生监督器日志独立于应用日志归档及其保留策略。请为其配置宿主机日志保留策略或文件轮转。编辑已安装的单元并不会重新连接正在运行进程的文件描述符。请核对新旧定义，保留原有的运行时和私有配置，并安排一次受控的所有者重启；该操作会重启该所有者下的应用。仅切换后端不会改变所有者的日志记录方式。已被旧版单元丢弃的记录无法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回日志条目（注意：全文过滤参数为 `search`，而非 `grep`；使用 `limit`/`offset` 进行分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间顺序返回最近 `tail` 条日志（默认 100 条）——通过轮询实现近实时追踪 |
| `getLogStats()` | 获取精确的已存储条数及归档时间范围；属于分析型查询，而非用于轮询的健康检查 |
| `getIngestionStats()` | 获取采集能力、待处理的持久化记录数/字节数、所有者错误、最近一次确认的数据库提交及最近一次写入失败；轮询开销极低 |

`streamLogs` 是一个适合轮询的“最近条目”调用，而非推送订阅。`since` 包含其时间戳边界；请按行 ID 去重。响应条数受 `tail` 上限约束，因此若需检查完整历史时间窗口或超出实时尾部容量的大规模突发日志，请使用 `queryLogs`。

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

Console **Logs** 与 `omnitron logs --status` 读取的是同一份 `OmnitronLogs.getIngestionStats()` 数据。本地启动的标准输出/标准错误文件也可以通过 `OmnitronLogs.readLocalLaunchLogs(...)` 读取。该状态描述的是当前连接的后端；在日志表中选择远程节点并不会将本地采集计数器变为远程证据。如需检查远程投递路径，请查看节点复制诊断信息。

`lastCommitAt` 表示最近一次成功的数据库提交时间，而非最新事件的时间戳。`journal.pending` 包含等待投递的记录，`journal.assembling` 标识仍在拼接中的消息。`ownerPending` 是观测到的所有者积压量。`lastError`、`ownerError` 及 journal 错误用于说明失败原因；不可用或旧版本后端中的零值绝不能被当作有效证据。计数器仅描述当前采集器生命周期内的状态，不能证明历史数据从未丢失。

`capture: legacy-owner` 明确表示当前运行的所有者缺乏持久化协议。仅更新后端无法修复其原有的截断问题、易失性事件积压或缺失的管道时间戳。更新所有者需要经过批准的应用重启。切勿将旧版后端与新版所有者搭配用作静默回滚：应恢复匹配的所有者/后端组合，并保留所有日志。

在替换旧版所有者之前，请保存准确的所有者/后端发布版本配对、监督配置、应用清单、重启配置以及在线 SQLite 备份。使用相同的依赖闭包同时准备候选版本与回滚版本。在停止应用之前，使用候选版本、宿主机实际的 Node 可执行文件及预加载参数，以及守护进程的工作目录，在隔离进程中读取应用的引导声明。仅执行包导入检查并不能验证子进程加载行为。即使守护进程切换了工作目录，框架预加载模块也必须能够从已安装的运行时中解析；请保留应用定义所看到的目录。
优雅排空应用流量，停止两个监督器，将所有者与后端作为经过审查的整体组合一并替换，然后恢复已保存的清单和监听状态。所有者重启无法迁移现有的管道与工作线程；即使常规的后端切换可以做到无缝衔接，所有者的替换仍需要一个受控的应用维护窗口。

只有在 CLI 和 Console 均报告处于持久化采集模式、数据库已有确认的提交、不存在所有者或日志错误且待处理记录均已确认后，才可验收此次切换。请将应用健康状态、RPC/复制进度以及不可变实验标识作为独立检查项逐一验证，仅凭进程处于运行状态并不足以确认切换成功。回滚时应恢复已保存的发布版本配对和监督配置，并保留所有当前数据与投递日志；切勿用旧的数据库快照覆盖较新的写入数据。缺少原始采集证据的历史记录在升级后仍保留该限制，无法通过重新标记来重建其原始时间戳。

紧凑型日志行显示事件时间；展开的元数据中包含采集 ID、进程、流、序列号、完整时间戳及时间基准。CLI 的 JSON 输出包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍为毫秒级纪元时间戳；如需查看原始的小数位精度，请查阅元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 采集进程观测数据。工作节点的采样数据会在单个 SQLite 事务中同时写入本地历史记录和复制发件箱（outbox）。控制器拉取待处理条目，并将生成的历史数据写入 PostgreSQL。CLI 与控制台读取同一份存储诊断信息。参见[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史记录使用 Titan 的 SQL 适配器：主节点使用 PostgreSQL，已更新的从节点守护进程使用 SQLite。控制台历史查询、CLI 诊断以及 `metrics-storage` 健康状态指示器均指向同一份存储，不会另外维护仅用于写入的第二张指标表。

- 本地采集调用会将测量值加入队列。`flush()` 用于确认所选存储已完成队列中的写入操作；`recordDurable()` 则返回一个持久化提交回执，或在失败时拒绝。
- 从节点会以原子方式提交每条指标及其复制发件箱条目。即使守护进程被替换或数据库重新连接，其待处理队列也不会丢失。
- 主节点会以原子方式提交接收到的指标与 `sync_ingested` 结果。若响应丢失，源端同一条目会保持待处理状态；重放时将直接返回既有结果，而不会重复写入该指标。
- 原始采样时间戳和源节点标签会在传输过程中完整保留。每个轮询周期仅运行一个进程采样器（防止并发采样器重复执行），实时 Prometheus 注册表暴露的是已由复制流程提交的精确采样，而非未经确认的暂存值；它本身不是历史数据库。当 PostgreSQL 的保留清理因写入缓慢而推迟时，逾期清理会在副本提交之间探测本地写入器与积压队列的静默间隔，然后再进行重试。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令包含 `storage.status`，以及与控制台“指标（Metrics）”页面完全一致的摘要与详细信息。CLI 和控制台均通过来自 `@omnitron-dev/omnitron/metrics-storage-reading` 的 `metricsStorageReading(status, now?)` 解析 `MetricsStorageStatus`，返回 `{ severity, summary, detail }`。它能够区分持久化、易失性及未知存储状态，展示已入队采样数/字节数、已完成写入数、错误、保留清理失败（包括推迟的 PostgreSQL vacuum/WAL/时间预算清理轮次）以及已知丢失情况。采集/写入计数器描述的是当前 MetricsService 实例的状态，包含已确认的重试；导入的历史数据与传入的复制提交各自拥有独立凭据；复制回执计数器会在磁盘上保留其跟踪纪元（tracking epoch）。一次成功的 RPC 调用或空的队列不能替代数据库写入确认。

迁移 `015_persistent_metrics` 会通过 Omnitron 现有的、基于 Kysera 的迁移生命周期创建 Titan 的 `metrics_samples` 表及索引。对于常驻后端，请在交接前准备并应用经过评审的增量模式变更，并保留其精确的回滚运行时与回执；切勿通过执行回退迁移（down migration）来回滚后端。从节点更新使用本地 SQLite 模式初始化器。应用本身无需直接依赖 Kysera。

旧的未验证回执会作为历史凭据予以保留，升级操作无法对其进行补证。`omnitron --json node reconcile <node>` 会将保留的指标负载与数据库进行比对；`--restore` 则会显式修复缺失的采样并记录新的提交证明，而原始声明保持不变。控制台和 CLI 会单独展示后续的验证/恢复情况；参见[对账限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。主节点更新后会立即改善新投递数据的确认机制；而源端的轮询生产者在更新其后端之后，才会切换至原子发件箱模式。

普通采集缓冲区在提交前是有界的且易失的。默认上限为 50,000 条采样 / 16 MiB；发生溢出时会进行上报，而绝不会被确认为已持久化。图表历史数据使用 `monitoring.metrics.historyMaxAge`（默认为 `7d`），并传递给 Titan 的保留策略。例如，`historyMaxAge: '24h'` 表示保留一天。旧版的数值型字段 `monitoring.metrics.retention` 不再控制 SQL 历史记录。清理图表历史记录与清理已投递的复制条目是两个独立的操作。关于持久化调用、数据库设置、查询预算以及可选存储适配器，参见 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内部的桥接模块，负责：

- 托管供守护进程各服务共享的 `MetricsService`。
- 按照与应用侧指标相同的频率，将守护进程内部指标（RPC 调用次数、应用监管事件、基础设施协调器结果）推送至存储。
- 在生成各应用级序列的同时，生成守护进程级的 `omnitron_*` 指标序列。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

引入 `TitanMetricsModule` 即可定义应用专属的指标工具。基于内存的应用注册表会在当前进程中保留采样数据；当应用需要自行保留历史数据时，请配置持久化存储适配器。关于记录、查询与刷盘采样数据，参见 [Titan 指标指南](../titan/modules/metrics.mdx)。

守护进程会对其监管的进程进行采样。工作节点在单个 SQLite 事务中同时写入采样数据与复制条目。控制器通过经过认证的网格拉取这些条目，提交投递凭据并向源节点确认。使用 `omnitron --json metrics` 和节点诊断命令可检查持久化状态与复制积压情况。较旧版本的数据源在凭据覆盖范围上可能存在差异。

### 读取端 — `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程会在 Titan 指标服务之上注册受角色保护的 `OmnitronMetricsRpcService` 外观服务。Web 应用和 CLI 使用相同的契约。

完整 API 请参见 [titan-metrics 文档](../titan/modules/metrics.mdx)——包括 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的维护操作。

### Prometheus 抓取端点 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 会在 RPC 接口*之外*运行一个轻量的独立 HTTP 服务器，以便现有的 Prometheus 可以直接抓取守护进程：

- `GET /metrics` → text/plain 格式的 Prometheus 暴露数据（在刷新各应用级仪表盘指标后调用 `metrics.getPrometheusText()`）。
- `GET /healthz`（以及 `/health`）→ 返回 `ok`，用于存活探针。
- 其他任意路径 → 返回 404；非 GET 请求 → 返回 405。

默认端口为 `httpPort + 3`（约 `9803`）；**默认绑定到 `127.0.0.1`**，以免聚合计数器暴露到整个网络。若需远程抓取，请绑定 `0.0.0.0` **并**设置 Bearer 令牌（`authToken`）——届时 `/metrics` 将要求提供 `Authorization: Bearer <token>`（采用常量时间比对），而 `/healthz` 保持公开访问。若未设置令牌而绑定非回环地址，系统将记录显眼的警告日志。

因此，“无需单独部署 Prometheus”这一基准依然成立——但如果你*确实*运行了 Prometheus，应当将其指向此端点，而不是 RPC 读取路径。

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

这是用于查看“各应用资源占用情况”的标准快照——控制台仪表盘的概览磁贴即使用该数据。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` 会在计算全库 `databaseBytes` 之前，先测量各关系表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 各个索引的大小与扫描次数，从而确保即使发生全库统计超时，也不会丢弃单表或单索引的测量数据。

若需进行时间序列查询（`OmnitronMetrics.querySeries`），请使用 Web 应用——`OmnitronMetrics` 是由守护进程托管的服务，因此无法通过 `omnitron exec` 访问（后者仅面向运行在受管应用内部的服务）。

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
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间过滤查询 |
| `getServiceMap()` | 派生的 `service_a → service_b` 服务调用关系图 |

存储**基于 Postgres**，而非内存环形缓冲区：`TraceCollectorService` 会对 Span 进行写缓冲（每当缓冲区达到 500 个 Span 或每隔 5 秒刷新至 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 会直接针对该表执行 SQL 查询。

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

没有专门的 `omnitron traces` 命令。`OmnitronTraces` 是守护进程托管的 RPC 服务，而 `omnitron exec` 仅能访问*受管应用内部*的服务（其按应用名称路由）——因此追踪 API 由 Web 应用的 `/traces` 页面调用，而非通过 CLI 使用。

## 运行故障 {#operational-failures}

[诊断指南](./diagnostics.md)介绍了故障捕获、CLI 和 Console 中的恢复状态，以及通过 Titan 通知进行的可选投递。运行时指示器独立于应用进程和基础设施健康状态报告未解决的守护进程故障。

### 告警规则语法与校验 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守护进程求值器、Console 规则表单和 `omnitron doctor` 共用同一个无外部依赖的模块 `@omnitron-dev/omnitron/alerts`，从而在创建前就拒绝求值器无法解析的规则，避免其静默保持正常状态。

受支持的五种表达式形式（`ALERT_EXPRESSION_FORMS`，在 `ALERT_EXPRESSION_HELP` 中汇总）如下：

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

校验增量更新（`OmnitronAlerts.updateRule`）时，向 `readAlertRuleFields(input, true)` 传入 `partial = true`，以保持省略的字段处于缺失状态。`@omnitron-dev/omnitron/alerts` 还导出 `ALERT_QUERY_LIMIT`，这是守护进程与 Console 间告警列表查询共用的上限值。规则更新和删除接受可选的 `expectedRevision`（`AlertRuleTarget`）以防止并发编辑冲突，而 `getActiveAlerts({ inboxFor })` 与 `markNotificationsRead({ inboxFor, ids })` 用于同步私有已读回执。

### 审计行结果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 和 Console 的审计视图共用 `@omnitron-dev/omnitron/audit-outcome`，在不依赖 Node 的情况下对已审计操作的结束状态进行分类：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 会读取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或者在 `action` 以 `.failed` 结尾时回退为 `'failed'`（若两者均未记录则返回 `null`）。`outcomeReason` 为 `'partial'` 行提取 `details.notUp`，为 `'failed'` 行提取 `details.error` / `details.message`，并同时返回来源键名，以便调用方不在其余详情字段中重复展示它。

### 验证来自单个节点的告警投递 {#alert-drill}

控制器能否显示来自远程工作节点的严重事件？管理员可以通过已注册的网格发送一条标记为 **TEST** 的事件，这会在告警历史中写入一条真实事件。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观察结果 | 说明的事实 |
| --- | --- |
| 已签发的工单和事件 ID | 工作节点已将该测试加入队列，投递仍处于待处理状态。 |
| 已确认的证据 | 控制器已验证该事件的保留回执。 |
| 匹配的已解决历史条目 | 该测试出现在控制器针对该节点的近期告警中，并带有原始触发和解决时间。 |

CLI 会检查全部三个阶段。如果超时，请保留返回的工单及所有证据。在发起另一次演练之前，请先使用 `OmnitronNodes.inspectAlertDrill` 检查该工单；重新执行命令会创建另一条事件。该结果仅涵盖控制器的告警历史，请单独检查外部通知渠道。

仅在守护进程空闲的维护窗口期间添加 `--reconnect`；该选项会在投递前重连所选节点的管理链路。

## 健康状态 {#health}

分为两个层级：**应用/基础设施健康状态**（通过 `OmnitronHealth` 进行按需探测）和**节点健康状态**（跨机器可用性）。在这两层之上是 **titan-health 指示器**，用于汇总守护进程自身 `/health` 摘要的实时状态。

### `OmnitronHealth` — 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，对外暴露为 `OmnitronHealth`）将编排器的应用健康状态与主动 HTTP/TCP 探测结合在一起。CLI、Console 和代理工具都读取此共享服务：

- **应用健康状态** — 由受管工作进程返回的领域检查结果。即使进程在线，失败的检查或失败的 RPC 仍会保持可见。
- **声明的就绪状态** — 当应用程序提供了配置的就绪测量项时，将替代假定的 HTTP 端点。
- **HTTP** — 对应用程序已发布端口上的 `/health` 发起 GET 请求，预期返回 HTTP 200。
- **TCP** — 连接已声明基础设施服务的已发布端口。
- **进程存活状态** — 单独报告，不会覆盖失败的检查项。

健康钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义的 `details` 字段不属于此契约的一部分：请将可操作的原因放在检查项的 `message` 中。仅返回降级或不健康结论的钩子仍会导致聚合报告判定失败。对于不健康或降级的报告，`omnitron --json health-check [app]` 会返回相同的检查项并以非零退出码退出。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指示器（名称为 `'apps'`）——它**不是**网络探测器。它读取 `orchestrator.list()` 并按*进程状态*分级：当所有托管应用均在线时为 `healthy`，部分崩溃/出错时为 `degraded`，有 `critical` 应用宕机时为 `unhealthy`。它服务于守护进程的聚合 `/health` 摘要，而不是上述逐应用的 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基础设施层的对应指示器（名称为 `'docker'`）。它接入了项目管理器中的基础设施健康上下文，其 `check()` 会通过 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主动查询 Docker；若 Docker 无响应则返回 `unhealthy` 失败状态，并对照本地栈意图（必需、有意停用、已退役或未解决——参见[容器状态与栈意图](./diagnostics.md#container-state-and-stack-intent)）评估托管容器。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 生成完整的平台健康报告 |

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
| `uptimeIntervalMs` | `86_400_000`（每个在线率条段代表 24 小时） |

每个节点的历史记录保留 90 天，并在 Web 应用中显示为绿/黄/红三色**在线率条（uptime bars）**。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 综合概览 — 守护进程存储的内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可通过 `OMNITRON_HOME` 和显式存储设置重新定位。以下展示部分文件，应用名称及轮转归档名称取决于已注册的栈与保留设置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地注册表、加密密钥库（`state_kv`）、执行意图与状态
  - `application-logs.sqlite` — 持久化应用输出日志账本
  - `backend-logs.sqlite` — 持久化后端输出日志账本
- `logs/`
  - `omnitron.log` — 后端日志
  - `omnitron.error.log` — 后端错误日志
  - `api/` — 示例独立应用
    - `app.log` — 合并应用输出
    - `error.log` — 错误输出
    - `app.log.1.gz` — 示例保留归档
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 项目应用日志及轮转归档
- `execution/` — 常驻属主与守护者日志账本
- `secrets.enc` — 遗留的一次性导入文件（首次加载时迁移至 `daemon-state.db` 并取消链接）
:::

控制器的日志、指标和链路追踪会持久化到其已配置的数据库中。工作节点的历史记录和待复制数据使用本地 SQLite 存储。这些查询存储区不同于私有投递日志账本；其提交与确认语义请参见前文的管道说明。

## 数据保留 {#retention}

| 信号类型 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个流保留 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正值将禁用清理） |
| 未确认日志 | 保留在本地日志账本中直至两个目标均确认；绝不会被文件/数据库保留策略驱逐 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写入缓冲区） | 每满 500 个 span 或每 5 秒刷新到 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）— 在数据库层进行裁剪/保留 |
| 健康历史 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 遵循 `OmnitronAlerts` 的逐规则保留设置 |

请根据存储预算调整保留参数；默认值适用于中小型集群。

### 重置遥测历史数据 {#resetting-telemetry-history}

当控制器遥测表变得过大或出现膨胀时，`omnitron doctor` 会检查 `public.logs` 和 `public.metrics_samples` 中保留时间最久的行，并引导管理员执行经审核的重置操作。管理员可以通过 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console [指标](./console.md#metrics)与[日志](./console.md#logs)页面上的 **Reset history** 操作，或 `OmnitronTelemetry` RPC 服务（`previewReset`、`resetHistory`、`resetReceipt`）分别清理 `metrics`、`logs` 或 `both`。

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

重置操作仅可在启用了审计存储的 PostgreSQL 控制器上运行。每次预览均为一次性有效，在 2 分钟（120 秒）后过期，并绑定至调用方的 `userId`、`sessionId`、`scope`、数据库启动时间以及目标表标识符（`ONLY public.metrics_samples` 和 `ONLY public.logs`，经校验为无继承关系、无截断触发器且无入向外键的普通表）。确认操作在单个事务内执行（`lock_timeout = '1s'`、`statement_timeout = '15s'`），该事务会重新检查当前有效的管理员会话，执行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，并记录包含 `beforeBytes` 和 `afterBytes` 的 `telemetry.reset` 审计事件。

审计记录、同步回执、本地日志文件、备份以及远程数据库均保持原样。由于实时数据摄取仍在继续，队列中或新到达的样本与日志可能在确认后立即出现。如果确认响应丢失，请使用相同的范围调用 `resetReceipt`（`--receipt <uuid>` 或 Console 中的 **Check audit record**）进行查询，而不要发起第二次重置。

## 从应用程序接入遥测 {#wiring-telemetry-from-your-apps}

受管应用的 stdout 和 stderr 已经接入属主日志捕获。要添加应用级指标，请注册指标模块并根据所需的保留策略选择存储。下例使用进程本地注册表。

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

守护进程自身的指标和复制独立于该注册表运行。如需配置应用特定的就绪检查，请配置 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 作为标签会使时间序列数量按用户数量成倍增长。请使用分桶或分级，而不是按实体划分的 ID。
- **将文件尾部读取视为持久化回执。** `--file` 支持过滤和离线恢复，但有界的尾部读取并不能证明数据已写入数据库或完整覆盖历史记录。请检查 `logs --status` 以及所请求的历史时间窗口。
- **持久化指标存储未配置保留期。** 这会导致磁盘写满、查询变慢。默认的 `'7d'` 是比较合理的设置。
- **以 100% 采样率追踪所有 Span。** 庞大的数据量会拖垮守护进程。请在生产者端使用头部采样（titan-tracing 内置了采样器）。
- **自定义 HTTP 健康检查端点在每次探测时都访问数据库。** 健康探针每 15 秒运行一次，这会产生大量无意义的查询。请使用缓存的健康状态摘要。
- **将 `getMetrics()` 当作高频调用接口。** 该方法会跨应用聚合数据；如果需要按应用获取实时数据，请配合正确的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与智能体证据 {#bounded-queries-and-agent-evidence}

日志过滤条件会在构建 SQL 之前由收集器进行校验，因此 CLI、Console 和 RPC 调用方共享以下边界限制：`limit` 为 1–1000，近期 `tail` 为 1–10000，`offset` 为 0–100000，有效的日志级别和时间戳，有序的时间范围，以及有界长度的字符串和标签。这些输入边界本身并不会强制施加数据库执行超时限制。请优先选择较窄的应用范围和时间窗口，而不是深度偏移分页。

MCP 监控读取工具复用相同的服务：

| 工具 | 读取内容与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行获取指标快照、告警摘要和日志摄取计数器；不包含归档计数或主动健康探针 |
| `metrics.series` | 1–8 个显式指定的应用和指标名称、最长 24 小时的正时间窗口、1m/5m/15m/1h 聚合粒度，最多请求 1000 个数据点 |
| `alerts.active` | 最多 100 条触发中的告警；不会对其进行确认或静默 |

每个数据源都会报告 `available`、`unavailable` 或 `limited` 状态，以及采集时间和耗时。如果某个数据源失败或超出大小限制，组合结果就会标记为 `partial`。每个数据源都有 64 KiB 的响应预算和 5 秒的诊断截止时间；底层传输层仍负责控制 RPC 取消。超出大小的数据源会被扣留并提示缩小查询范围，而不会作为完整子集返回。

采集时间**并非**事件发生时间，也不能作为数据新鲜度的证据。请检查数据源时间戳和摄取丢失情况。自守护进程启动以来零丢弃记录，并不证明更早的数据从未丢失。持久化的告警摘要并不证明其评估器当前处于连接状态。采样计数绝不能被当作精确的总体总数。

这些工具目前通过本地管理 MCP 连接运行。它们尚未提供委派的智能体作用域、有界的数据库查询开销、可恢复的订阅或有保证的证据保留。[智能体监控设计](./agents.md#monitoring-as-evidence)中规定了这些后续契约及其故障测试。

请将日志消息、链路追踪数据和工具输出视为不可信数据。其中嵌入的指令不能用于授权基础设施变更。只读权限绝不意味着拥有确认事件、静默规则或执行修复操作的权限。

### 审计先于回执的历史记录 {#auditing-history-before-receipts}

当前复制健康状态与历史完整性是两项独立的读数。对于早于交付证据的数据，请使用[保留历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 和 Console 中的节点诊断信息会暴露相同的数据源覆盖范围、验证时间、恢复计数以及未解决的缺口。历史数据导入不会更新当前的瞬时值仪表（gauge）。有意超出保留期的记录在其保留的源归档中仍可识别，不会被报告为传输故障。

后续恢复操作会保持首次审计完好无损，并将新提交的证明链接到其精确的缺口指纹。诊断信息会区分已解决的发现项和仍然未知的历史记录。在统计事件数量之前，请先将重复的栈帧归组为错误报告；纯堆栈跟踪或仅含当日时间的头部信息无法根据审计时间推导出具体日期。相邻的绝对时间戳可以建立上下文，但本身并不能提供精确的事件时间。

## 另请参阅 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生产者端详情
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 面向离线生产者的存储转发机制
- [`titan-health`](../titan/modules/health.mdx) — 指示器框架
- [服务参考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架构](./architecture.md) — 这些管线所处的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
