---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪与健康状态在 Omnitron 中的流转方式。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# 可观测性 {#observability}

受监控的应用可以通过 Titan 和 Omnitron 输出日志、指标、链路追踪及健康状态信号。可用信号取决于应用模块、埋点配置以及已配置的存储。守护进程正在运行并不意味着埋点已完整就绪。基线部署无需单独部署 Prometheus、Loki 或 Tempo。

本页从端到端角度介绍这些信号管道，以便你在出现问题时知道该调整哪个配置项以及排查哪个存储位置。

基于 `apps/omnitron/src/{observability,monitoring,services}/` 验证。

## 四大信号管道 {#the-four-pipelines}

| 信号 | 所属组件 | 存储 | 访问接口 |
| ---- | -------- | ---- | -------- |
| **日志** | Titan PM 采集 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志；按应用划分的文件；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制节点使用 PostgreSQL，工作节点使用 SQLite 历史表与发件箱 | CLI 与控制台查询 `OmnitronMetrics` |
| **链路追踪** | `OmnitronTraces`（`TraceCollectorService`） | Postgres（`OmnitronDatabase`），带写入缓冲 | RPC：`ingestSpan`、`ingestBatch`、`getTrace`、`queryTraces`、`getServiceMap` |
| **健康状态** | `OmnitronHealth`（应用/基础设施探针）+ `OmnitronNodes` 健康监控（集群） | 状态存储中的滑动窗口 / 节点历史记录 | RPC：`OmnitronHealth.checkApp` / `checkAll`；`OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM 在就绪之前即安装输出采集机制，这也适用于被工作池替换的工作进程。从进程生成到 EOF，每个管道均由一个 UTF-8 读取器处理。即使初始化失败，在输出到达存储之前也无需存在 `WorkerHandle`。来自不同进程实例的 stdout 和 stderr 会分别进行组装。同一份规范记录将同时提供给文件、数据库和复制链路。

本地投递文件位于已配置的 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们采用开启 `synchronous=FULL` 且具有私有权限的 SQLite WAL 模式。待处理消息和已定稿记录在进程替换后依然保留。未确认的日志不会应用“最旧优先”淘汰策略。恢复流程会校验写入方的主机启动标识和进程启动身份，而不仅仅是其 PID。它会定期重新检查未完成的记录，因此即使前一个后端在交接后退出，这些记录也不会被迫滞留到下一次重启。如果无法验证原始写入方的生命周期，这些字节会保持待处理状态并附带明确诊断；当写入方仍可能正在组装它们时，系统不会将其定稿。在 macOS 上，所有进程读取器均使用启动会话 UUID 以及明确以 UTC 采集的进程诞生时间戳。旧版时间戳未保留时区信息：渲染格式的变化或旧版/UTC 身份的混合均不能证明写入方已退出。在观察到原生进程终止或确认主机启动变更之前，其未完成的字节将继续保持待处理状态。如果采集器无法写入其日志（journal），管道将被暂停并重试同一帧。请密切监控存储可用性：背压最终可能会阻塞持续向已满管道写入的应用。

数据库响应仅在所属事务提交后才会被确认。PostgreSQL 确认要求配置 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及开启日志记录的 `logs` 表。持久化 SQLite 要求使用 `FULL`/`EXTRA` 级别的 WAL，或使用 `EXTRA` 级别的磁盘回滚日志。从节点的本地行与复制发件箱（outbox）共享同一个事务。重试会保留原始 ID；同一现有 ID 下若出现冲突内容，将被保留并上报，绝不覆盖。

数据库和发件箱故障使用 Titan 的有界诊断格式化器，包括消息为空的 `AggregateError` 所包含的底层连接故障。常见凭据形式均会被脱敏。确认失败会拒绝当前排空操作，并保留相同记录以供后续重试；在所有权者（owner）确认或关闭期间不会立即循环重试。CLI 摄取状态与 Console 使用同一份读数，并分别展示摄取、本地日志以及所有权者日志的故障。由较旧后端上报的空错误仍会被视为故障，并明确提示其详细信息不可用。

文件投影（file projection）拥有独立的确认机制。在追加写入之前，日志会记录文件标识和原始偏移量。崩溃恢复后，匹配的完整字节会被一次性接受；已证实的部分追加则会从该偏移量处重放。无关或被替换的字节会触发诊断并保持原样。轮转和压缩操作与追加操作串行执行。文件保留策略可根据 `maxSize`/`maxFiles` 删除已确认的历史归档，但不会淘汰待投递的记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息会保留其提供的原始时间戳。PostgreSQL 存储微秒级精度；原始时间戳也会保存在采集元数据中。排序绝不会凭空伪造小数秒。采集序号与稳定 ID 独立于事件时间。
- 非结构化消息携带父进程首次从管道读取的时间。那是采集时间，不能证明子进程生成文本的时刻。记录详情会标明时间基准为 `reported`、`captured`、`inferred` 或旧版的 `observed`。
- JSON 行定义了明确的消息边界。缩进续行和连续的非结构化 stderr 会按进程/流分别组装，直到遇到下一个结构化边界或空闲 100 ms 为止。任意纯文本输出没有通用的消息边界协议；如需精确的、由应用定义的消息边界，请使用以换行符分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受前会先写入日志（journal）。即使所有权者（owner）意外中断，这些字节依然可恢复。超过 256 KiB 的物理行使用链接分片；超大的多行记录会保留续接引用。分片边界属于显式元数据，并非被丢弃的文本。
- 仅包含当日时间的美化日志头需要推断日期。历史无日期输出仍保持不确定状态；本实现不会为旧文件追溯编造时间戳。

### 文件与启动故障 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。错误和致命级别记录还会同步写入 `error.log`。JSON 文件包含 `_omnitron` 采集元数据。守护进程写入 `logs/omnitron.log`。默认配置保持为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；单应用覆盖配置使用 `observability.logging`。

原生入口守卫负责覆盖 Titan 就绪之前的模块导入与初始化阶段。它们会向 stderr 同步报告一条包含 UTC 时间、ID、组件和调用栈的结构化故障，并在 `$OMNITRON_HOME/data/startup-failures` 下保留私有源文件。下一个正常工作的后端会通过持久化日志及原子导入检查点导入这些文件。重复启动不会导致记录行重复。请保留这些源文件作为证据；在存储故障情况下，stderr 仍可能是最终可用的输出目标。

内存尾部缓冲区只是一个有界的便捷视图。数据库历史记录、持久化待投递队列与轮转文件各自拥有不同的保留策略和可用性；实时窗口已满并不代表不存在其他记录。

`LogManager.dispose()` 期间的文件投影默认拥有五秒预算，可通过 `LogManagerConfig.shutdownProjectionTimeoutMs` 进行配置。正在处理的记录会在日志关闭前完成；预算耗尽时，下一条记录将被延后处理。该机制限制的是积压排空耗时，而非阻塞中的操作系统 I/O 调用。被延后的记录和追加意图会保留在 SQLite 中，并在下次启动后以相同的 ID 和偏移量重放。并发的释放调用方会等待同一个完成结果。这可防止庞大的衍生文件积压无限期阻塞所有权者（owner）的关闭回执；它不会丢弃或错误确认未写入的记录。在释放流程之外显式调用 `flush()` 时，仍会等待文件投影完成。

### 所有权者与监控进程日志 {#owner-and-supervisor-journals}

即使后端被替换，常驻执行所有权者（resident execution owner）仍掌控工作进程池。其结构化 stdout 包含工作进程替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及进程退出信息。如果仅保留 stderr，将会丢失这些事件，包括由 JSON 日志器发出的错误。

生成的 launchd 任务会同时保留 stdout 和 stderr。在常驻模式下，所有权者写入 `$OMNITRON_HOME/execution/owner-service.log`，后端守护进程写入 `$OMNITRON_HOME/execution/supervisor.log`（若覆盖了执行目录，则位于已配置的执行目录下）。编程式单元渲染可以单独设置 `stdoutLog`；否则两个流共用 `stderrLog`。被丢弃路径、相对路径以及包含控制字符的路径均会被拒绝。生成的 systemd 单元会显式将两个流都路由到 journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生监控进程日志独立于应用日志归档及其保留策略。请对它们应用主机 journal 保留策略或文件轮转。编辑已安装的单元定义不会重新连接正在运行的进程的文件描述符。请审查新旧定义，保留原有运行时与私有配置，并安排一次受控的所有权者重启；该操作会重启该所有权者下的应用。仅执行后端交接不会改变所有权者的日志行为。已被旧单元丢弃的记录无法被重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回日志条目（注意：全文过滤参数为 `search`，而非 `grep`；使用 `limit`/`offset` 分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间顺序返回最后 `tail` 条记录（默认 100 条）——通过轮询实现近实时追踪 |
| `getLogStats()` | 返回精确的已存储计数和归档范围；属于分析型查询，而非轮询健康检查 |
| `getIngestionStats()` | 返回采集能力、持久化待处理记录/字节数、所有权者错误、最近一次确认的数据库提交以及最近一次写入故障；轮询开销极低 |

`streamLogs` 是一种适合轮询的“最近条目”调用，而非推送订阅。`since` 参数包含其时间戳边界；请按行 ID 去重。响应条数受 `tail` 限制，因此如需检查完整历史窗口或大于实时尾部容量的突发流量，请使用 `queryLogs`。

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

Console 中的 **Logs** 与 `omnitron logs --status` 使用来自 `OmnitronLogs.getIngestionStats()` 的同一份读数。该状态描述的是当前已连接的后端；在日志表中选择远端节点并不会将本地摄取计数器转化为远端证据。如需排查远端投递路径，请检查节点复制诊断信息。

`lastCommitAt` 表示最近一次成功的数据库提交时间，而非最新事件的时间戳。`journal.pending` 包含等待投递的记录，`journal.assembling` 标识仍在拼接中的消息。`ownerPending` 是观测到的所有权者积压量。`lastError`、`ownerError` 以及日志错误用于说明故障原因；在不可用或较旧的后端中出现的零值绝不能充当无故障证据。计数器反映的是当前采集器的生命周期统计，而非历史数据从未丢失的证明。

`capture: legacy-owner` 明确表示当前运行的所有权者缺乏持久化协议。仅更新后端无法修复其旧有的截断问题、易失性事件积压或缺失的管道时间戳。更新所有权者需要经过批准的应用重启。切勿将旧版后端与新版所有权者混用作为静默回滚方案：请恢复相匹配的所有权者/后端版本对，并保留所有日志。

在替换旧版所有权者之前，请保存准确的所有权者/后端发行版本对、监控配置、应用清单、重启配置以及在线 SQLite 备份。使用相同的依赖闭包准备好候选版本和回滚版本。在停止应用之前，使用候选版本、主机实际的 Node 可执行文件及预加载参数，以及守护进程的工作目录，在隔离进程中读取各应用的引导声明。仅做包导入检查无法覆盖子进程加载行为。即使守护进程更改了工作目录，框架预加载项也必须能从已安装的运行时解析；请保留应用定义所见的目录环境。优雅排空应用，停止两个监控进程，将所有权者和后端作为经过评审的成对组件一并替换，然后恢复已保存的清单与监听状态。所有权者重启无法迁移现有管道和工作线程；即使常规后端交接是无缝的，此操作仍需要一个受控的应用维护窗口。

仅当 CLI 和 Console 均报告处于持久化采集状态、数据库已有确认提交、不存在所有权者/日志错误且待处理记录均已确认后，才可验收此次切换。请分别独立验证应用健康状态、RPC/复制进度以及不可变的实验标识。仅靠进程处于运行状态是不够的。回滚操作会恢复已保存的发行版本对和监控配置，并保留所有当前数据和投递日志；切勿将旧数据库快照恢复并覆盖较新的写入。缺少原始采集证据的历史记录在升级后仍保留该局限性；不能通过重新打标的方式重建其原始时间戳。

紧凑日志行展示的是事件时间；展开后的元数据包含采集 ID、进程、流、序号、完整时间戳以及时间基准。CLI JSON 也包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍为纪元毫秒；如需查看原始小数秒精度，请检查元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 采集进程观测数据。工作节点样本在单次 SQLite 事务中同时写入本地历史记录和复制发件箱。控制器拉取待处理条目，并将生成的历史数据写入 PostgreSQL。CLI 和 Console 读取同一份存储诊断信息。参见[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史使用 Titan 的 SQL 适配器：主节点上使用 PostgreSQL，已更新的从节点守护进程上使用 SQLite。Console 历史查询、CLI 诊断以及 `metrics-storage` 健康指示器均指向同一存储，不会额外维护第二个只写指标表。

- 本地采集调用会将一条测量值加入队列。`flush()` 用于确认所选存储已完成队列中的写入操作；`recordDurable()` 则返回一个持久化提交回执，或在失败时拒绝（reject）。
- 从节点会以原子方式提交每条指标及其复制发件箱条目。其待处理队列在守护进程替换和数据库重连后依然保留。
- 主节点会以原子方式提交收到的指标及 `sync_ingested` 结果。若响应丢失，源端的同一条目仍保持待处理状态；重放请求会直接返回既有结果，而不会重复写入指标。
- 原始样本时间戳和源节点标签会在传输过程中完整保留。实时 Prometheus 注册表在提交后更新，它本身并非历史数据库。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令包含 `storage.status` 以及与 Console 的 Metrics 页面相同的摘要/详细信息。它会区分持久化存储、易失性存储和未知存储、队列中的样本数/字节数、已完成写入数、错误数、保留策略执行失败数以及已知丢失数。采集/写入计数器描述的是当前 MetricsService 实例的状态，包括已确认的重试。导入的历史记录与传入的复制提交各自拥有独立凭据；复制回执计数器会在磁盘上保留其追踪纪元（epoch）。不能将成功的 RPC 调用或空队列等同于数据库已确认写入。

迁移 `015_persistent_metrics` 通过 Omnitron 现有的基于 Kysera 的迁移生命周期创建 Titan 的 `metrics_samples` 表及索引。对于常驻后端，应在交接前准备并应用经过审核的增量 Schema 变更；同时保留其准确的回滚运行时和回执。切勿通过执行回滚迁移来回滚后端。从节点更新使用本地 SQLite Schema 初始化器。应用本身无需直接依赖 Kysera。

旧的未验证回执会作为历史凭据保留，升级本身无法对其加以认证。`omnitron --json node reconcile <node>` 会将留存的指标负载与数据库进行比对；`--restore` 会显式修复缺失的样本并记录新的提交证明，而原始声明保持不变。Console 和 CLI 会单独展示后续的验证/恢复情况；参见[对账限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。主节点更新后会立即提升新投递的确认能力；而源端的轮询生产者只有在其自身后端更新后才会切换到原子发件箱模式。

普通采集缓冲区在提交前是有界且易失的。默认上限为 50,000 条样本 / 16 MiB；发生溢出时会予以报告，绝不会将其确认为已持久化。图表历史使用 `monitoring.metrics.historyMaxAge`（默认 `7d`），该配置会传递给 Titan 的保留策略。例如，`historyMaxAge: '24h'` 表示保留一天。旧的数字类型字段 `monitoring.metrics.retention` 不控制 SQL 历史记录。清理图表历史与清理已投递的复制条目是两个独立操作。有关持久化调用、数据库设置、查询预算和可选存储适配器，请参阅 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内部的桥接模块，负责：

- 托管由各守护进程服务共享的 `MetricsService`。
- 以与应用侧指标相同的频率，将守护进程内部指标（RPC 调用计数、应用托管事件、基础设施协调器结果）推送至存储。
- 在生成单应用指标序列的同时，生成守护进程级的 `omnitron_*` 序列。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

导入 `TitanMetricsModule` 即可使用应用专属的指标工具。内存中的应用注册表会在该进程内保留样本；若应用需要各自独立保留历史数据，请配置持久化存储适配器。[Titan 指标指南](../titan/modules/metrics.mdx)介绍了样本的记录、查询和刷盘。

守护进程会对其托管的进程进行采样。工作节点在单次 SQLite 事务中写入样本和复制条目。控制器通过经过认证的网格拉取条目，提交投递凭据并向源节点确认。可使用 `omnitron --json metrics` 和节点诊断命令检查持久化状态与复制积压情况。较旧的源节点可能具有不同的凭据覆盖范围。

### 读取端 — `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程在 Titan 的指标服务之上注册了受角色保护的 `OmnitronMetricsRpcService` 门面。Web 应用与 CLI 使用相同的契约。

完整 API 请参阅 [titan-metrics 文档](../titan/modules/metrics.mdx) — 包括 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的维护操作。

### Prometheus 抓取端点 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 在 RPC 接口*旁*运行一个极简的独立 HTTP 服务器，以便现有的 Prometheus 直接抓取守护进程指标：

- `GET /metrics` → text/plain 格式的 Prometheus 暴露数据（在刷新各应用仪表盘指标后调用 `metrics.getPrometheusText()`）。
- `GET /healthz`（以及 `/health`）→ 返回 `ok`，用于存活探针。
- 其他路径 → 404；非 GET 请求 → 405。

端口默认为 `httpPort + 3`（约 `9803`）；**默认绑定到 `127.0.0.1`**，避免聚合计数器暴露给整个网络。如需远程抓取，请绑定 `0.0.0.0` **并**设置 Bearer 令牌（`authToken`）——届时 `/metrics` 将要求提供 `Authorization: Bearer <token>`（使用常量时间比较）；`/healthz` 仍保持公开。若在未设置令牌的情况下绑定非回环地址，系统会记录醒目的警告日志。

因此，"无需额外部署 Prometheus"这一基线原则依然成立——但如果您*确实*运行了 Prometheus，这就是应当指向的抓取端点，而非通过 RPC 读取路径。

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

这是权威的"各应用当前资源使用情况"快照——供仪表盘的概览磁贴使用。

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

如需执行时间序列查询（`OmnitronMetrics.querySeries`），请使用 Web 应用——`OmnitronMetrics` 是托管在守护进程中的服务，因此无法通过 `omnitron exec` 访问（该命令仅面向运行在受管应用内部的服务）。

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
| `ingestBatch({spans})` | 批量推送 |
| `getTrace({traceId})` | 获取单条链路追踪（包含其所有 span） |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间过滤 |
| `getServiceMap()` | 派生的 `service_a → service_b` 调用关系图 |

存储基于 **PostgreSQL**，而非内存环形缓冲区：`TraceCollectorService` 会对 span 进行写缓冲（每当缓冲区达到 500 个 span 或每隔 5 秒刷新写入 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 则直接针对该表执行 SQL 查询。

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

没有专用的 `omnitron traces` 命令。`OmnitronTraces` 是托管在守护进程中的 RPC 服务，而 `omnitron exec` 只能访问*受管应用内部*的服务（它按应用名称路由）——因此链路追踪 API 由 Web 应用的 `/traces` 页面消费，而非通过 CLI 调用。

## 运行故障 {#operational-failures}

[诊断指南](./diagnostics.md)介绍了故障捕获、CLI 与 Console 中的恢复状态，以及通过 Titan 通知进行的可选投递。运行时指示器会独立于应用进程和基础设施健康状态，单独报告未解决的守护进程故障。

### 验证来自单个节点的告警投递 {#alert-drill}

控制器能否展示来自远程工作节点的严重事件？管理员可以通过已注册入网的网格发送一条标记为 **TEST** 的事件。这会将一条真实事件写入 Alerts 历史记录。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观察结果 | 说明的问题 |
| --- | --- |
| 已签发的工单和事件 ID | 工作节点已将该测试加入队列。投递仍处于待处理状态。 |
| 已确认的凭据 | 控制器已验证该事件留存的回执。 |
| 匹配的已解决历史条目 | 该测试出现在控制器上该节点的近期 Alerts 中，并带有原始触发和解决时间。 |

CLI 会检查上述全部三个阶段。如果超时，请保留返回的工单号及所有凭据。在发起另一次演练之前，先使用 `OmnitronNodes.inspectAlertDrill` 检查该工单；重新执行命令会创建另一条事件。该结果涵盖控制器的 Alerts 历史记录，外部通知渠道请单独检查。

仅在守护进程处于空闲状态的维护窗口内添加 `--reconnect`。该选项会在投递前重新连接所选节点的管理链路。

## 健康状态 {#health}

两个层级：**应用/基础设施健康状态**（通过 `OmnitronHealth` 进行按需探测）和**节点健康状态**（跨机器可用性）。在此之上还有 **titan-health 指标器**，用于汇总实时状态以生成守护进程自身的 `/health` 摘要。

### `OmnitronHealth` — 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（`apps/omnitron/src/services/health-check.service.ts`，对外暴露为 `OmnitronHealth`）将编排器的应用健康状态与主动 HTTP/TCP 探测结合起来。CLI、Console 和智能体工具均读取这一共享服务：

- **应用健康状态** — 由受管工作进程返回的领域检查结果。即使进程在线，失败的检查或失败的 RPC 仍会保持可见。
- **声明式就绪状态** — 当应用程序提供已配置的就绪度测量时，将取代默认的假设 HTTP 端点。
- **HTTP** — 向应用已发布的端口发送 GET `/health` 请求；预期返回 HTTP 200。
- **TCP** — 连接到已声明基础设施服务的发布端口。
- **进程存活状态** — 单独上报；不会覆盖失败的检查项。

健康钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义 `details` 字段不属于此契约：请将可操作的具体原因放入检查项的 `message` 中。仅返回降级（degraded）或不健康（unhealthy）判定结果的钩子同样会导致聚合报告失败。对于不健康或降级的报告，`omnitron --json health-check [app]` 会返回相同的检查项并附带非零退出码。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指标器（名称为 `'apps'`）——**而非**网络探测器。它读取 `orchestrator.list()` 并按*进程状态*评级：当所有托管应用均在线时为 `healthy`，部分崩溃/出错时为 `degraded`，当 `critical` 应用宕机时为 `unhealthy`。它服务于守护进程的聚合 `/health` 摘要，而非上述针对单个应用的 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是基础设施对应的指标器（名称为 `'docker'`）。它读取 `InfrastructureService.getState()` 并汇总每个托管容器上报的 `status` / `health` —— 其本身并不执行 Docker 健康检查或回退到 TCP 探测，而是直接上报基础设施服务的缓存状态。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 生成完整平台健康报告 |

### `OmnitronNodes` 健康状态（跨机器） {#omnitronnodes-health-cross-machine}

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
| `uptimeIntervalMs` | `86_400_000`（每个可用性状态条分片代表 24 小时） |

每个节点的历史记录会保存 90 天，并在 Web 应用中以绿/黄/红三色的**可用性状态条**形式展示。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 综合说明 — 守护进程的存储内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可通过 `OMNITRON_HOME` 及显式存储配置重新指定其位置。下面列出了部分关键文件。应用名称及轮转归档名称取决于已注册的栈和保留策略设置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地注册表、执行意图与状态
  - `application-logs.sqlite` — 持久化应用输出日志账本
  - `backend-logs.sqlite` — 持久化后端输出日志账本
- `logs/`
  - `omnitron.log` — 后端日志
  - `omnitron.error.log` — 后端错误日志
  - `api/` — 独立应用示例
    - `app.log` — 合并的应用输出
    - `error.log` — 错误输出
    - `app.log.1.gz` — 保留的归档示例
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — 项目应用日志与轮转归档
- `execution/` — 常驻执行宿主（owner）与守护进程（guardian）日志账本
- `secrets.enc` — 加密的文件提供程序密钥
:::

控制器的日志、指标与链路追踪数据持久化在其配置的数据库中。工作进程历史记录和待复制数据使用本地 SQLite 存储。这些查询存储与私有投递日志账本相互独立；有关其提交与确认语义，请参阅上文的流水线说明。

## 数据保留策略 {#retention}

| 信号 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个流保留 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正数将禁用清理） |
| 未确认日志 | 保留在本地日志账本中，直至两个目标端均确认；绝不会被文件/数据库保留策略淘汰 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写入缓冲区） | 每累积 500 个 Span 或每 5 秒刷写至 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）—— 在数据库层进行裁剪/保留 |
| 健康历史记录 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 来自 `OmnitronAlerts` 的按规则保留策略 |

请根据存储预算调整保留策略；默认配置适用于中小型集群。

## 从你的应用中接入遥测 {#wiring-telemetry-from-your-apps}

受管应用的 stdout 和 stderr 已默认接入执行宿主（owner）的日志采集。如需添加应用专属指标，请注册指标模块并根据所需的保留周期选择存储方式。此示例使用进程本地注册表。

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

守护进程自身的指标及复制机制独立于该注册表运行。如需配置应用专属的就绪检查，请配置 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 作为标签会使时间序列数量成倍增长（乘以用户数）。请使用分桶或层级分类，而非按单个实体 ID 区分。
- **将文件末尾输出（tail）当作持久化凭证。** `--file` 支持过滤与离线恢复，但有限的尾部输出并不能证明数据已投递至数据库或涵盖完整的历史记录。请检查 `logs --status` 及所请求的历史时间窗口。
- **未对持久化指标存储设置保留策略。** 这会导致磁盘写满、查询变慢。默认的 `'7d'` 是较为合理的设置。
- **以 100% 采样率追踪所有 Span。** 巨大的数据量会拖垮守护进程。请在生产者端使用头部采样（titan-tracing 内置了采样器）。
- **自定义 HTTP 健康检查端点在每次探测时都查询数据库。** 健康探测每 15 秒运行一次——这会产生大量无意义的查询。请使用缓存的健康状态摘要。
- **将 `getMetrics()` 当作高频调用接口。** 它会跨应用进行聚合；如果你需要单个应用的实时数据，请配合恰当的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与智能体证据 {#bounded-queries-and-agent-evidence}

日志过滤条件在构造 SQL 之前会在收集器中进行校验，因此 CLI、Console 和 RPC 消费端共享相同的边界限制：`limit` 为 1–1000、近期 `tail` 为 1–10000、`offset` 为 0–100000、有效的日志级别与时间戳、有序的时间范围，以及长度受限的字符串和标签。这些输入边界本身并不会强制设定数据库执行超时上限。相比深层偏移分页，应优先选择较窄的应用范围与时间窗口。

MCP 监控读取器复用同一套服务：

| 工具 | 读取内容与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行获取指标快照、告警摘要与日志摄取计数器；不包含归档计数或主动健康探测 |
| `metrics.series` | 1–8 个显式指定的应用与指标名称、最长 24 小时的正向时间窗口、1m/5m/15m/1h 聚合粒度，最多请求 1000 个数据点 |
| `alerts.active` | 最多返回 100 条触发中的告警；不会对其进行确认或静默处理 |

每个数据源都会报告 `available`、`unavailable` 或 `limited`，并附带采集时间与耗时。若任一数据源失败或超出大小限制，组合结果将被标记为 `partial`。每个数据源拥有 64 KiB 的响应预算和 5 秒的诊断超时限制；底层传输层仍负责控制 RPC 取消。超出大小的数据源会被扣留并提示缩小查询范围，而不会作为完整子集呈现。

采集时间**并不等于**事件发生时间，也不能作为数据新鲜度的证明。请检查数据源时间戳与摄取丢弃记录。自守护进程启动以来零丢弃记录，并不能证明更早的数据从未丢失。已持久化的告警摘要也不能证明其评估器当前处于连接状态。采样计数不得被当作精确的总体总数。

这些工具目前通过本地管理 MCP 连接运行。它们尚不提供委托智能体权限范围、有界数据库查询成本、可恢复订阅或有保障的证据保留能力。[智能体监控设计](./agents.md#monitoring-as-evidence)定义了这些后续契约及其故障测试。

请将日志消息、链路追踪数据和工具输出视为不可信数据。其中嵌入的指令无法授权任何基础设施变更。拥有读取权限绝不意味着拥有确认事件、静默规则或执行修复操作的权限。

### 在收据机制之前审计历史数据 {#auditing-history-before-receipts}

当前复制健康状态与历史完整性属于两个独立的读数。对于早于投递凭证的数据，请使用[保留历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 与 Console 中的节点诊断会暴露相同的数据源覆盖范围、验证时间、恢复计数及未解决的缺口。历史数据导入不会更新当前的仪表盘读数（gauge）。刻意超出保留周期的记录在保存的源归档中仍可识别；它们不会被报告为传输失败。

后续的恢复操作会保持首次审计结果完整不变，并将新提交的证明关联到其精确的缺口指纹。诊断信息会将已解决的发现与仍属未知的历史数据区分开来。在统计事件次数之前，应先将重复的堆栈帧归类为错误报告；纯堆栈跟踪或仅包含当天时刻的头部信息无法依据审计时间推断具体日期。相邻的绝对时间戳可以建立上下文关联，但其本身并不能提供精确的事件发生时间。

## 延伸阅读 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生产者端详情
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 离线生产者的存储转发机制
- [`titan-health`](../titan/modules/health.mdx) — 指标器框架
- [服务参考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架构](./architecture.md) — 这些流水线所处的架构位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
