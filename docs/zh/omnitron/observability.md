---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪和健康状态如何在 Omnitron 中流转。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# 可观测性 {#observability}

受管应用可以通过 Titan 和 Omnitron 输出日志、指标、链路追踪和健康状态信号。实际可用的信号取决于应用模块、埋点配置以及已配置的存储。守护进程处于运行状态并不意味着埋点已经完整。基线环境不需要单独部署 Prometheus、Loki 或 Tempo。

本页从端到端介绍这些管道，以便你在出现问题时知道该调整哪个配置开关以及检查哪个存储。

已对照 `apps/omnitron/src/{observability,monitoring,services}/` 验证。

## 四条管道 {#the-four-pipelines}

| 信号 | 负责组件 | 存储 | 暴露方式 |
| ------ | ----- | ------- | -------- |
| **日志** | Titan PM 捕获 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志；按应用划分的文件；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制节点上的 PostgreSQL，工作节点上的 SQLite 历史与发件箱 | CLI 与控制台查询 `OmnitronMetrics` |
| **链路追踪** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），带写入缓冲 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康状态** | `OmnitronHealth`（应用/基础设施探针）+ `OmnitronNodes` 健康监控器（集群） | 状态存储 / 节点历史中的滚动窗口 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 在就绪前便会安装输出采集器，包括被进程池替换的 Worker 进程。每个管道从进程派生（spawn）到 EOF 全程由单个 UTF-8 读取器处理。即使初始化失败，也无需等待 `WorkerHandle` 存在即可将输出写入存储。来自不同进程实例的 stdout 与 stderr 会分别组装。同一份规范记录同时供给文件、数据库和复制链路。

本地投递文件位于已配置 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们采用 SQLite WAL 模式，配置 `synchronous=FULL` 与私有权限。待处理消息和已定稿记录在进程替换后依然保留。未确认的日志不会应用“最旧优先”淘汰策略。恢复流程会检查写入方的主机启动标识与进程启动身份，而不仅仅是其 PID。它会周期性地重新检查未完成的记录，因此即使前一个后端在交接（handoff）后退出，也不会让这些记录一直滞留到下一次重启。如果无法验证原始写入方的生命周期，这些字节会保持待处理状态并附带明确的诊断信息；在写入方仍可能继续组装它们期间，不会将其标记为已定稿。在 macOS 上，所有进程读取器均使用启动会话 UUID（boot-session UUID）以及明确以 UTC 捕获的进程创建时间戳（birth timestamp）。旧版时间戳未保留时区信息：呈现方式的变化或旧版/UTC 身份混用并不能证明写入方已退出。在观测到其原生退出或经过验证的主机重启之前，这些未完成字节将保持待处理状态。如果采集器无法写入其日志（journal），管道会被暂停并重试同一帧。请监控存储可用性：背压最终可能会阻塞持续向已满管道写入数据的应用。

数据库响应仅在包含该操作的事务提交后才会被确认。PostgreSQL 确认要求开启 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on`，并使用记录 WAL 的 `logs` 表。持久化 SQLite 要求使用搭配 `FULL`/`EXTRA` 的 WAL 模式，或搭配 `EXTRA` 的磁盘回滚日志（rollback journal）。从节点的本地行与复制发件箱（replication outbox）共享同一个事务。重试会保留原始 ID；若已有 ID 下出现冲突内容，系统会保留原记录并上报，绝不会覆盖。

数据库与发件箱故障使用 Titan 的有界诊断格式化器，包括消息为空的 `AggregateError` 底层连接故障。常见凭据格式会被脱敏处理。确认失败会拒绝当前排空（drain）批次，并保留相同记录供后续重试；在 Owner 确认或关停期间不会立即死循环重试。CLI 摄取状态与 Console 使用相同的读取接口，并分别显示摄取故障、本地日志故障和 Owner 日志故障。旧版后端上报的空错误仍会被视为故障，并附带明确提示说明其详细信息不可用。

文件投影（file projection）拥有独立的确认机制。追加写入前，日志（journal）会记录文件标识与原始偏移量。崩溃恢复后，匹配的完整字节会被一次性接受；已确认的部分追加则会从该偏移量开始重放。不相关或已被替换的字节会触发诊断信息并保持原样不被修改。日志轮转与压缩会与追加操作串行化执行。文件保留策略可能会根据 `maxSize`/`maxFiles` 清理已确认的历史归档，但不会淘汰待投递记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息保留其自身提供的时间戳。PostgreSQL 存储微秒级精度；原始时间戳也会保存在采集元数据中。排序绝不会凭空构造小数秒。采集序列与稳定 ID 独立于事件时间。
- 非结构化消息携带父进程首次从管道读取的时间。这是采集时间，并非子进程生成该文本的时间凭证。记录详情会标明时间类型为 `reported`、`captured`、`inferred` 或旧版 `observed`。
- JSON 行定义了明确的消息边界。带缩进的续行以及连续的非结构化 stderr 会按进程/流进行组装，直到遇到下一个结构化边界或空闲 100 毫秒。任意纯文本输出没有通用的消息边界协议；如需由应用精确界定消息边界，请使用换行分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受之前会先写入日志（journal）。Owner 中断时，这些字节仍可恢复。超过 256 KiB 的物理行使用链接分片（linked fragments）；超大的多行记录会保留续接引用。分片边界作为显式元数据记录，不会丢弃文本。
- 仅包含当天时刻（time-of-day-only）的美化格式头部需要推断日期。历史上未标注日期的输出仍存在不确定性；本实现不会为旧文件追溯性地凭空编造时间戳。

### 文件与启动失败 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。错误（error）与致命（fatal）记录还会同时写入 `error.log`。JSON 文件包含 `_omnitron` 采集元数据。守护进程写入 `logs/omnitron.log`。默认配置仍为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；针对单个应用的覆盖配置使用 `observability.logging`。

原生入口守卫（native entry guards）覆盖 Titan 尚不可用之前的导入与初始化阶段。它们会同步地向 stderr 输出一条包含 UTC 时间、ID、组件和堆栈信息的结构化故障记录，并在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有源文件。下一个正常运行的后端会通过其持久化日志及原子导入检查点导入这些文件。重复启动不会产生重复行。请保留这些源文件作为证据；发生存储故障时，stderr 仍可能是最终可用的输出去向。

内存尾窗（in-memory tail）是一个有界的便捷视图。数据库历史记录、持久化待投递队列以及轮转文件各自拥有不同的保留策略与可用性；实时窗口已满并不代表没有其他记录存在。

`LogManager.dispose()` 期间的文件投影默认有 5 秒预算，可通过 `LogManagerConfig.shutdownProjectionTimeoutMs` 配置。在途记录（in-flight record）会在日志关闭前完成写入；预算耗尽时，下一条记录将被推迟处理。该机制限制的是积压排空耗时，而非卡住的操作系统 I/O 调用。被推迟的记录与追加意图仍保留在 SQLite 中，并在下次启动后以相同的 ID 与偏移量重放。并发的销毁（disposal）调用方会等待同一个完成过程。这可以防止庞大的派生文件积压无限期阻塞 Owner 的关停回执，同时不会丢弃或错误确认未写入的记录。在销毁之外显式调用 `flush()` 时，仍会等待文件投影完成。

### Owner 与监督进程日志 {#owner-and-supervisor-journals}

即使后端被替换，常驻执行所有者（resident execution owner）仍掌控着 Worker 进程池。其结构化 stdout 包含 Worker 替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及进程退出事件。若仅保留 stderr，将会丢失这些事件，包括 JSON 日志器输出的错误。

生成的 launchd 作业同时保留 stdout 和 stderr。在常驻模式下，Owner 写入 `$OMNITRON_HOME/execution/owner-service.log`，后端守护进程（guardian）写入 `$OMNITRON_HOME/execution/supervisor.log`（若覆盖了执行目录，则位于已配置的执行目录下）。以编程方式渲染服务单元时可单独指定 `stdoutLog`；否则两个流共用 `stderrLog`。路径中不允许使用丢弃目标、相对路径或控制字符。生成的 systemd 单元会显式将两个流路由至 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生监督进程日志独立于应用日志归档及其保留策略。请对它们应用宿主机 journal 保留策略或文件轮转。编辑已安装的服务单元定义不会重新连接正在运行进程的文件描述符。请核对新旧定义，保留原有的运行时及私有配置，并安排一次受控的 Owner 重启；该操作会重启 Owner 下的应用。仅执行后端交接不会改变 Owner 的日志记录行为。已被旧版单元丢弃的记录无法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回日志条目（注意：全文检索参数是 `search`，而非 `grep`；使用 `limit`/`offset` 分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间正序返回最后 `tail` 条记录（默认 100 条）——通过轮询实现准实时追踪 |
| `getLogStats()` | 精确的已存储计数及归档范围；属于分析型查询，而非轮询健康检查 |
| `getIngestionStats()` | 采集能力、持久化待处理记录数/字节数、Owner 错误、最后确认的数据库提交以及最后一次写入失败；轮询开销低 |

`streamLogs` 是一个适合轮询的“最近条目”调用，而非推送订阅。`since` 包含其时间戳边界本身；请按行 ID 去重。响应受限于 `tail`，因此检查完整历史窗口或大于实时尾窗的突发流量时，请使用 `queryLogs`。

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

Console 中的 **Logs** 与 `omnitron logs --status` 使用相同的 `OmnitronLogs.getIngestionStats()` 读取结果。该状态描述的是当前已连接的后端；在日志表中选择远程节点并不会将本地摄取计数器变为远程节点的证据。如需了解远程投递路径，请检查节点复制诊断信息。

`lastCommitAt` 表示一次成功的数据库提交时间，而非最新事件的时间戳。`journal.pending` 包含等待投递的记录，`journal.assembling` 标识仍在拼接中的消息。`ownerPending` 为观测到的 Owner 积压量。`lastError`、`ownerError` 以及日志错误用于解释故障原因；在不可用或较旧的后端中，绝不会用零值替代真实证据。计数器描述的是当前采集器的生命周期统计，不能证明历史数据从未丢失。

`capture: legacy-owner` 明确表示正在运行的 Owner 缺少持久化协议。仅更新后端无法修复其旧有的截断问题、易失性事件积压或缺失的管道时间戳。更新 Owner 需要经过批准的应用重启。切勿将旧版后端与新版 Owner 搭配作为静默回滚手段：应恢复匹配的 Owner/后端版本对，并保留所有日志（journals）。

在替换旧版 Owner 之前，请先保存确切的 Owner/后端发行版本对、监督配置、应用清单、重启配置以及在线 SQLite 备份。使用相同的依赖闭包准备候选版本与回滚版本。在停止应用之前，使用候选版本、宿主机实际的 Node 可执行文件与预加载参数，以及守护进程的工作目录，在隔离进程中读取各应用的引导声明。仅执行包导入检查并不能验证子进程加载。即使守护进程切换了工作目录，框架预加载模块也必须能从已安装的运行时解析；请保留应用定义所看到的工作目录。
优雅排空（drain）应用，停止两个监督进程，作为经评审的单一组合同时替换 Owner 与后端，然后恢复已保存的清单与监视状态。Owner 重启无法转移现有的管道与工作线程；即使普通的后端交接可以无缝进行，Owner 重启仍然需要一个受控的应用维护窗口。

仅当 CLI 和 Console 均报告处于持久化采集（durable capture）状态、数据库已有确认提交、不存在 Owner/日志错误且待处理记录均已确认后，才可验收此次切换。请将应用健康度、RPC/复制进度以及不可变实验身份作为独立检查项逐一验证。仅进程处于运行状态并不足以说明成功。回滚操作应恢复已保存的发行版本对和监督配置，同时保留所有当前数据与投递日志；切勿用旧的数据库快照覆盖较新的写入内容。在升级前缺乏原始采集证据的历史记录在升级后仍带有该局限性；无法通过重新标注来重建其原始时间戳。


紧凑日志行显示的是事件时间；展开后的元数据包含采集 ID、进程、流、序列号、完整时间戳及时间基准。CLI JSON 输出包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍采用纪元毫秒值；如需查看原始小数精度，请使用元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 收集进程观测数据。工作节点的采样数据会在同一个 SQLite 事务中同时写入本地历史记录和复制发件箱。控制器拉取待处理条目，并将生成的历史记录写入 PostgreSQL。CLI 与 Console 读取同一份存储诊断信息。参见[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史记录使用 Titan 的 SQL 适配器：主节点使用 PostgreSQL，已更新的从节点守护进程使用 SQLite。Console 历史查询、CLI 诊断信息以及 `metrics-storage` 健康指示器均指向这同一个存储，不再额外维护只写的第二张指标表。

- 本地收集调用会将一条测量记录加入队列。`flush()` 用于确认所选存储已完成队列中的写入操作；`recordDurable()` 返回持久化提交回执，或者拒绝执行。
- 从节点会以原子方式提交每条指标及其复制发件箱条目。即使守护进程重启替换或数据库重新连接，其待处理队列也不会丢失。
- 主节点会以原子方式提交接收到的指标与 `sync_ingested` 结果。若响应丢失，源端的同一条目仍保持待处理状态；重放时将直接返回已有结果，不会重复写入指标。
- 原始采样时间戳和源节点标签会在传输过程中完整保留。实时 Prometheus 注册表在提交后更新，但它本身不是历史数据库。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令包含 `storage.status` 以及与 Console 的 Metrics 页面相同的摘要/详情。CLI 和 Console 都会通过 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 来解析 `MetricsStorageStatus`，返回 `{ severity, summary, detail }`。
它能够区分持久存储、易失性存储和未知存储，以及队列中的采样数/字节数、已完成写入数、错误数、保留策略执行失败（包括延迟的 PostgreSQL vacuum/WAL/时间预算清理周期）和已知丢失数。收集/写入计数器描述的是当前 MetricsService 实例的状况，包括已确认的重试。导入的历史记录与传入的复制提交各自拥有独立的凭证；复制回执计数器会在磁盘上保留其追踪纪元（epoch）。不能将成功的 RPC 调用或空队列等同于数据库确认。

迁移 `015_persistent_metrics` 通过 Omnitron 现有的基于 Kysera 的迁移生命周期创建 Titan 的 `metrics_samples` 表和索引。对于常驻后端，请在切换前准备并应用经过审查的增量式 Schema 变更，并保留其准确的回滚运行时与回执；切勿通过运行向下迁移（down migration）来回滚后端。从节点更新使用本地 SQLite Schema 初始化器。应用本身无需直接依赖 Kysera。

旧的未验证回执会作为历史凭证保留，升级无法对其进行补证。`omnitron --json node reconcile <node>` 会将保留的指标负载与数据库进行比对；`--restore` 会显式修复缺失的采样数据并记录新的提交证明，同时原始声明保持不变。Console 和 CLI 会将后续的验证/恢复状态单独展示；参见[对账限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。
主节点更新会立即提升新投递数据的确认能力；而源端的轮询生产者只有在其后端完成更新后，才会切换为原子发件箱模式。

常规的收集缓冲区在提交前是有界且易失的。默认上限为 50,000 条采样数据 / 16 MiB；发生溢出时会如实报告，绝不会将其确认为已持久化。
图表历史记录使用 `monitoring.metrics.historyMaxAge`（默认 `7d`），该配置会传递给 Titan 的保留策略。例如，设置 `historyMaxAge: '24h'` 可保留一天的数据。旧的数值型配置字段 `monitoring.metrics.retention` 不控制 SQL 历史记录。
清理图表历史记录与清理已投递的复制条目是两个独立的操作。有关持久化调用、数据库设置、查询预算及可选存储适配器，请参阅 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内部的桥接模块，负责：

- 托管由各个守护进程服务共享的 `MetricsService`。
- 按与应用侧指标相同的节奏，将守护进程内部指标（RPC 调用计数、应用监控事件、基础设施协调器结果）推送至存储。
- 在生成各应用专属时间序列的同时，生成守护进程级别的 `omnitron_*` 时间序列。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

导入 `TitanMetricsModule` 可使用应用专属指标工具。内存中的应用注册表会在该进程内保留采样数据。当应用需要保留自身的历史记录时，请配置持久化存储适配器。关于采样数据的记录、查询和刷新，请参阅 [Titan 指标指南](../titan/modules/metrics.mdx)。

守护进程会对其托管的进程进行采样。工作节点在同一个 SQLite 事务中写入采样数据和复制条目。控制器通过经过认证的网格拉取条目、提交投递凭证并向源端发送确认。使用 `omnitron --json metrics` 及节点诊断信息可检查持久化状态与复制积压情况。较旧的源端可能具有不同的凭证覆盖范围。

### 读取端 — `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程在 Titan 指标服务之上注册了受角色保护的 `OmnitronMetricsRpcService` 外观（facade）。Web 应用和 CLI 使用相同的契约。

完整的 API 请参阅 [titan-metrics 文档](../titan/modules/metrics.mdx) —— 包括 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的维护操作。

### Prometheus 抓取端点 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 在 RPC 接口*旁*运行一个极简的独立 HTTP 服务器，以便现有的 Prometheus 可以直接抓取守护进程：

- `GET /metrics` → text/plain 格式的 Prometheus 暴露数据（在刷新各应用的 gauge 后调用 `metrics.getPrometheusText()`）。
- `GET /healthz`（及 `/health`）→ 返回 `ok`，用于存活探针（liveness probe）。
- 其他任意路径 → 404；非 GET 请求 → 405。

端口默认为 `httpPort + 3`（约为 `9803`）；**默认绑定到 `127.0.0.1`**，避免聚合计数器暴露在全网中。如需远程抓取，请绑定 `0.0.0.0` **并**设置 Bearer 令牌（`authToken`）—— 此时 `/metrics` 要求携带 `Authorization: Bearer <token>`（采用常量时间比较）；`/healthz` 保持公开。若在未设置令牌的情况下绑定非回环地址，系统会输出醒目的警告日志。

因此，"无需部署独立 Prometheus"的基准架构依然成立 —— 但如果你*确实*运行了 Prometheus，这就是应该指向的抓取端点，而不是走 RPC 读取路径。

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

这是标准的"全局资源使用概览"快照 —— 仪表盘的概览卡片正是使用该数据。

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

对于时间序列查询（`OmnitronMetrics.querySeries`），请使用 Web 应用 —— `OmnitronMetrics` 是由守护进程托管的服务，因此无法通过 `omnitron exec` 访问（该命令仅面向托管应用内部运行的服务）。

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
| `ingestSpan(span)` | 推送单个 span |
| `ingestBatch({spans})` | 批量推送多个 span |
| `getTrace({traceId})` | 获取单条链路（包含其全部 span） |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间过滤 |
| `getServiceMap()` | 派生的 `service_a → service_b` 调用关系图 |

存储**基于 Postgres**，而非内存环形缓冲区：`TraceCollectorService` 会对 span 进行写缓冲（每当缓冲区达到 500 个 span 或每隔 5 秒刷新写入 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 则直接针对该表执行 SQL 查询。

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

没有专门的 `omnitron traces` 命令。`OmnitronTraces` 是由守护进程托管的 RPC 服务，而 `omnitron exec` 只能访问*托管应用内部*的服务（它按应用名称路由）—— 因此链路追踪 API 由 Web 应用的 `/traces` 页面消费，而非通过 CLI 调用。

## 运行故障 {#operational-failures}

[诊断指南](./diagnostics.md)介绍了故障捕获、CLI 与 Console 中的恢复状态，以及通过 Titan 通知进行的可选投递。运行时指示器会独立于应用进程与基础设施健康状况，单独报告未解决的守护进程故障。

### 告警规则语法与校验 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守护进程评估器、Console 规则表单与 `omnitron doctor` 共用同一个无外部依赖的模块 `@omnitron-dev/omnitron/alerts`，从而确保评估器无法解析的规则在创建前就会被拒绝，而不会静默地一直显示为正常。

五种可接受的表达式形式（`ALERT_EXPRESSION_FORMS`，概述见 `ALERT_EXPRESSION_HELP`）如下：

| 表达式形式 | 规则类型 (`alertRuleTypeOf`) | 含义 |
| --- | --- | --- |
| `app.<name\|*>.status != <status>`（或 `==`） | `'health'` | 应用进程状态检查 |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | CPU 或内存阈值（`>`、`<`、`>=`、`<=`） |
| `infra.<name\|*>.health != <status>`（或 `==`） | `'health'` | 基础设施容器健康检查 |
| `host.disk.free <op> <bytes>` | `'metric'` | 主机文件系统可用字节数（`>`、`<`、`>=`、`<=`） |
| `host.storage.health == degraded` | `'health'` | Linux RAID / NVMe 存储降级状态 |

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

校验局部更新（`OmnitronAlerts.updateRule`）时，请向 `readAlertRuleFields(input, true)` 传入 `partial = true`，使省略的字段保持缺失状态。

### 审计记录结果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 与 Console 的 Audit 视图共用 `@omnitron-dev/omnitron/audit-outcome`，在不依赖 Node 的情况下对已审计操作的结束状态进行分类：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 读取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或者在 `action` 以 `.failed` 结尾时回退为 `'failed'`（若均未记录则返回 `null`）。`outcomeReason` 为 `'partial'` 记录提取 `details.notUp`，为 `'failed'` 记录提取 `details.error` / `details.message`，并同时返回源键名，以便调用方在展示其余详情字段时不重复输出该字段。

### 验证单个节点的告警投递 {#alert-drill}

控制器能否正常展示来自远程工作节点的严重事件？管理员可以通过已加入的网格发送一条标记为 **TEST** 的事件。这会在 Alerts 历史记录中写入一条真实事件。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观察结果 | 说明的问题 |
| --- | --- |
| 签发了工单和事件 ID | 工作节点已将测试加入队列，投递仍在进行中。 |
| 凭证已确认 | 控制器已核验该事件所保留的回执。 |
| 存在匹配的已解决历史条目 | 该测试出现在控制器针对该节点的近期 Alerts 列表中，并带有原始触发时间和解决时间。 |

CLI 会检查上述全部三个阶段。如果超时，请保留返回的工单及所有凭证信息。在发起另一次演练之前，请先使用 `OmnitronNodes.inspectAlertDrill` 检查该工单。每次重新执行命令都会创建一条新的事件。该结果仅覆盖控制器的 Alerts 历史记录，外部通知渠道请单独检查。

仅在守护进程处于空闲状态的维护窗口期内添加 `--reconnect`。该选项会在投递前重新连接所选节点的管理链路。

## 健康检查 {#health}

分为两个层级：**应用/基础设施健康状态**（通过 `OmnitronHealth` 按需探测）和**节点健康状态**（跨主机可用性）。在此之上还有 **titan-health 指标器**，负责汇总实时状态以生成守护进程自身的 `/health` 摘要。

### `OmnitronHealth` — 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（位于 `apps/omnitron/src/services/health-check.service.ts`，对外暴露为 `OmnitronHealth`）将编排器的应用健康状态与主动 HTTP/TCP 探测结合在一起。CLI、Console 和代理工具均读取这一共享服务：

- **应用健康状态** — 由受管工作进程返回的领域检查结果。即使进程在线，失败的检查或失败的 RPC 仍然保持可见。
- **声明的就绪状态** — 当应用提供了配置好的就绪度指标时，将取代假定的 HTTP 端点。
- **HTTP** — 对应用公开端口的 `/health` 发起 GET 请求；期望返回 HTTP 200。
- **TCP** — 连接到已声明的基础设施服务的公开端口。
- **进程存活状态** — 单独上报；不会覆盖已失败的检查。

健康检查钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义的 `details` 字段不属于此契约：请将可操作的原因放入检查项的 `message` 中。如果钩子仅返回降级或非健康结论，仍会导致汇总报告失败。对于非健康或降级报告，`omnitron --json health-check [app]` 会返回相同的检查项并附带非零退出码。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指标器（名称为 `'apps'`），**并非**网络探测器。它会读取 `orchestrator.list()` 并按*进程状态*分级：当所有受管应用均在线时为 `healthy`，部分应用崩溃或出错时为 `degraded`，当某个 `critical` 应用宕机时为 `unhealthy`。它为守护进程的汇总 `/health` 摘要提供数据，而不是走上文所述的单应用 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基础设施侧的对应实现（名称为 `'docker'`）。它会读取 `InfrastructureService.getState()` 并汇总每个受管容器上报的 `status` / `health`——它本身不执行 Docker 健康检查，也不会回退到 TCP 探测，而是上报基础设施服务的缓存状态。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 完整的平台健康报告 |

### `OmnitronNodes` 健康状态（跨主机） {#omnitronnodes-health-cross-machine}

对于集群节点（在 `OmnitronNodes` 中注册），**health-monitor** 会单独运行：

| 参数 | 默认值 |
| --------- | ------- |
| `intervalMs` | `60_000`（每分钟 1 次） |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true`（ICMP） |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000`（每个在线时长柱状分段对应 24 小时） |

每个节点的历史记录会保存 90 天，并在 Web 应用中展示为绿/黄/红三色的**在线时长柱状图**。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 整体汇总 — 守护进程存储的内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可通过 `OMNITRON_HOME` 和显式存储设置重新定位。下方列出了部分文件，具体应用名称和轮转归档名称取决于已注册的栈和保留策略设置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地注册表、执行意图与状态
  - `application-logs.sqlite` — 持久化应用输出日志账本
  - `backend-logs.sqlite` — 持久化后端输出日志账本
- `logs/`
  - `omnitron.log` — 后端日志
  - `omnitron.error.log` — 后端错误日志
  - `api/` — 独立应用示例
    - `app.log` — 合并后的应用输出
    - `error.log` — 错误输出
    - `app.log.1.gz` — 保留归档示例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 项目应用日志与轮转归档
- `execution/` — 常驻属主与守护者日志账本
- `secrets.enc` — 加密的文件提供方密钥
:::

控制器日志、指标与链路追踪持久化存储在其配置的数据库中。工作节点历史记录和待复制数据使用本地 SQLite 存储。这些查询存储区与私有的投递日志账本彼此独立；有关其提交与确认语义，请参阅上文的管道说明。

## 数据保留策略 {#retention}

| 信号 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个流保留 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正数表示禁用清理） |
| 未确认的日志 | 保留在本地日志账本中，直至两个目标端均确认；绝不会被文件/数据库保留策略淘汰 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写入缓冲区） | 每累积 500 个 span 或每隔 5 秒刷新写入 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）— 在数据库层进行裁剪/保留 |
| 健康检查历史 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 来自 `OmnitronAlerts` 的按规则保留策略 |

请根据存储预算调整保留策略；默认配置适用于中小型集群。

## 从应用接入遥测数据 {#wiring-telemetry-from-your-apps}

受管应用的 stdout 和 stderr 已自动接入属主日志采集。若要添加应用专属指标，请注册指标模块并根据所需保留时长选择存储后端。以下示例使用了进程本地注册表。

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

守护进程指标与数据复制独立于该注册表运行。如需配置应用专属的就绪检查，请参阅 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 用作标签会使时间序列数量成倍增长（与用户数成正比）。请改用分桶或分级标签，而不要使用单个实体的 ID。
- **将文件尾部输出视为持久化凭据。** `--file` 支持过滤和离线恢复，但有界的文件尾部读取并不能证明数据已投递至数据库或覆盖完整历史记录。请检查 `logs --status` 以及所请求的历史时间窗口。
- **未给持久化指标存储设置保留策略。** 这会导致磁盘写满、查询变慢。默认的 `'7d'` 是一个合理的起点。
- **对所有 span 采用 100% 采样率进行链路追踪。** 庞大的数据量会拖垮守护进程。请在生产端使用头部采样（titan-tracing 内置了采样器）。
- **每次探测都访问数据库的自定义 HTTP 健康检查端点。** 健康探测每 15 秒运行一次——这会产生大量无谓的数据库查询。请使用缓存的健康状态摘要。
- **将 `getMetrics()` 当作高频接口调用。** 该方法会跨应用聚合数据；如果需要实时的单应用数据，请搭配合适的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与代理证据 {#bounded-queries-and-agent-evidence}

日志过滤条件会在构造 SQL 之前由采集器统一校验，因此 CLI、Console 和 RPC 调用方共享相同的边界约束：`limit` 为 1–1000，最近 `tail` 为 1–10000，`offset` 为 0–100000，同时要求日志级别/时间戳有效、时间范围有序以及字符串/标签长度有界。这些输入边界本身不会施加数据库执行超时限制。相比深度偏移分页，建议优先使用较窄的应用范围和时间窗口。

MCP 监控读取工具复用了相同的服务：

| 工具 | 读取范围与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行读取指标快照、告警摘要和日志摄取计数器；不包含归档计数或主动健康探测 |
| `metrics.series` | 1–8 个显式指定的应用与指标名称，最长 24 小时的正时间窗口，支持 1m/5m/15m/1h 聚合粒度，单次最多请求 1000 个数据点 |
| `alerts.active` | 最多返回 100 条触发中的告警；不会对其进行确认或静默操作 |

每个数据源都会报告 `available`、`unavailable` 或 `limited`，并附带采集时间和耗时。如果某个数据源失败或超出预算，合并结果将标记为 `partial`。每个数据源拥有 64 KiB 的响应预算和 5 秒的诊断截止时间；底层传输层仍保有 RPC 取消控制权。超出预算的数据源会被拦截并提示缩小查询范围，而不会作为完整子集返回。

采集时间**并不等同于**事件时间或数据时效性的证明。请检查数据源时间戳和摄取丢失量。守护进程启动后未出现丢弃记录，并不能证明更早的数据从未丢失。已持久化的告警摘要也并不证明其评估器当前处于连接状态。采样计数不得被当作精确的全量总数。

这些工具目前通过本地管理用 MCP 连接运行。它们尚未提供代理委托作用域、有界数据库查询开销、可恢复订阅或有保障的证据留存机制。[代理监控设计](./agents.md#monitoring-as-evidence)规范定义了后续的契约及对应失败测试。

请将日志消息、链路追踪和工具输出视为不可信数据。其中嵌入的指令无法授权基础设施变更。拥有读取权限绝不意味着拥有确认事件、静默规则或执行修复操作的权限。

### 审计回执之前的历史数据 {#auditing-history-before-receipts}

当前的复制健康状态与历史完整性属于不同的观测维度。对于早于投递凭据的数据，请使用[保留历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 和 Console 中的节点诊断信息会暴露相同的数据源覆盖范围、验证时间、恢复计数以及未解决的缺口。历史数据导入不会更新当前的实时仪表盘指标（gauge）。有意超出保留期的记录在其保留的源归档中仍可识别；它们不会被报告为传输失败。

后续恢复操作会完整保留首次审计记录，并将新的已提交证明关联到其精确的缺口指纹。诊断信息会区分已解决的发现与仍属未知的历史区间。在统计事件次数之前，应先将重复的堆栈帧分组归并为错误报告；单纯的堆栈跟踪或仅包含当天时刻的日志头无法仅凭审计时间确定日期。相邻的绝对时间戳可以提供上下文线索，但其本身不能直接充当精确的事件时间。

## 另请参阅 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生产端详情
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 离线生产端的存储转发机制
- [`titan-health`](../titan/modules/health.mdx) — 指标器框架
- [服务参考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架构](./architecture.md) — 这些管道在系统中的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
