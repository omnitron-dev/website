---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪与健康检查信号如何在 Omnitron 中流转。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "ceb9b6c089655e9e"
---

# 可观测性 {#observability}

受管应用可以通过 Titan 和 Omnitron 输出日志、指标、链路追踪及健康信号。实际可用的信号取决于应用模块、埋点插桩以及所配置的存储。守护进程正在运行并不代表已完成全部埋点插桩。基线环境无需单独部署 Prometheus、Loki 或 Tempo。

本文端到端地介绍这些管道，以便你在出现问题时清楚应该调整哪项配置、排查哪个存储。

基于 `apps/omnitron/src/{observability,monitoring,services}/` 验证。

## 四大管道 {#the-four-pipelines}

| 信号 | 负责组件 | 存储 | 暴露方式 |
| ------ | ----- | ------- | -------- |
| **日志** | Titan PM 采集 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志；按应用划分的文件；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制节点使用 PostgreSQL，工作节点使用 SQLite 历史记录与发件箱 | CLI 与控制台查询 `OmnitronMetrics` |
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

Titan PM 会在就绪之前安装输出采集，包括由工作池替换的工作进程。从进程派生（spawn）到 EOF，每个管道均由一个 UTF-8 读取器处理。即使初始化失败，也无需先存在 `WorkerHandle`，输出即可到达存储层。来自不同进程实例的 stdout 和 stderr 会分别进行拼装。同一条规范记录会同时提供给文件、数据库和复制链路。

本地投递文件位于所配置的 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们使用启用 `synchronous=FULL` 的 SQLite WAL 模式并设置私有权限。待处理消息和已定稿记录在进程替换后依然保留。未确认的日志不会执行按最旧优先的淘汰策略。恢复流程会检查写入方的主机启动标识与进程启动标识，而不仅仅是其 PID。恢复流程还会定期重新检查未完成记录，因此前一个后端即使在交接后终止，也不会让这些记录搁浅至下一次重启。如果无法验证原始写入方的生命周期，这些字节会保持待处理状态并附带明确诊断信息；在写入方仍可能正在拼装期间，它们不会被定稿。在 macOS 上，所有进程读取器均使用启动会话 UUID 以及明确按 UTC 采集的进程创建时间戳。旧版时间戳未保留时区信息：呈现方式变化或混用旧版/UTC 标识并不能证明写入方已退出。在观察到原生进程终止或主机启动变更之前，其未完成字节将保持待处理状态。如果采集器无法写入日志（journal），管道会暂停并对同一帧进行重试。请监控存储可用性：背压最终可能会阻塞持续向已满管道写入数据的应用。

数据库响应仅在外层事务提交后才会被确认。PostgreSQL 确认要求开启 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on`，并使用记录 WAL 日志的 `logs` 表。持久化 SQLite 要求使用 `FULL`/`EXTRA` 级别的 WAL，或使用 `EXTRA` 级别的磁盘回滚日志。从节点（slave）的本地行与复制发件箱（outbox）共享同一个事务。重试会保留原始 ID；同一已有 ID 下若出现冲突内容，会被保留并上报，绝不覆盖。

数据库与发件箱故障使用 Titan 的有界诊断格式化器，包括消息为空的 `AggregateError` 中的底层连接故障。常见凭据形式会被脱敏。确认失败会拒绝当前排空操作，并保留相同记录供后续重试；在 owner 确认或关闭过程中不会立即循环重试。CLI 摄取状态与 Console 使用同一份读取结果，并分别展示摄取、本地日志（local-journal）与 owner 日志（owner-journal）故障。旧版后端上报的空错误仍会被视为故障，并明确提示其详细信息不可用。

文件投影拥有独立的确认机制。在追加写入之前，日志（journal）会记录文件标识与原始偏移量。崩溃恢复后，匹配的完整字节会被一次性接受；经证实的部分追加写入会从该偏移量处重放。无关或已被替换的字节会触发诊断信息并保持原样。轮转和压缩操作与追加写入串行执行。文件保留策略可根据 `maxSize`/`maxFiles` 删除已确认的历史归档，但不会淘汰待投递记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息会保留其提供的原始时间戳。PostgreSQL 存储微秒级精度；原始时间戳也会保存在采集元数据中。排序绝不会伪造小数秒。采集序号与稳定 ID 独立于事件时间。
- 非结构化消息携带父进程首次从管道读取的时间。这是采集时间，并不代表子进程实际生成文本的时间。记录详情会标明时间基准为 `reported`、`captured`、`inferred` 或旧版 `observed`。
- JSON 行定义了明确的消息边界。缩进续行与连续的非结构化 stderr 会按进程和流分别拼装，直至遇到下一个结构化边界或空闲超过 100 ms。任意纯文本输出没有通用的消息边界协议；如需精确的应用程序级边界，请使用按换行符分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受之前会先写入日志（journal）。如果 owner 中断，这些字节仍可恢复。超过 256 KiB 的物理行会使用链式分片；超大的多行记录会保留续接引用。分片边界作为显式元数据保存，而不会丢弃文本。
- 仅包含当天时刻的美化日志头需要进行日期推断。历史上无日期的输出仍保持不确定状态；当前实现不会为旧文件追溯编造时间戳。

### 文件与启动故障 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。error 和 fatal 级别记录同时会写入 `error.log`。JSON 文件包含 `_omnitron` 采集元数据。守护进程写入 `logs/omnitron.log`。默认配置仍为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；单个应用可通过 `observability.logging` 覆盖。

原生入口守卫覆盖 Titan 就绪前的导入与初始化阶段。它们会向 stderr 同步输出一条包含 UTC 时间、ID、组件和堆栈的结构化故障信息，并在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有源文件。下一个正常运行的后端会通过持久化日志（journal）并借助原子导入检查点导入这些文件。重复启动不会造成记录重复。请保留这些源文件作为证据；在发生存储故障时，stderr 仍可能是最后可用的输出目标。

内存尾部缓冲区是一个有界便捷视图。数据库历史记录、持久化待投递记录与轮转文件各自拥有不同的保留策略与可用性；实时窗口已满并不代表不存在其他记录。

`LogManager.dispose()` 期间的文件投影默认拥有 5 秒的时间预算，可通过 `LogManagerConfig.shutdownProjectionTimeoutMs` 配置。正在处理的记录会在日志（journal）关闭前完成；预算到期后，下一条记录将被推迟处理。该限制约束的是积压排空过程，而非卡住的操作系统 I/O 调用。被推迟的记录与追加意图仍保留在 SQLite 中，并在下次启动后以相同的 ID 和偏移量重放。并发调用方会等待同一完成结果。这可以防止庞大的派生文件积压无限期阻塞 owner 关闭回执；它不会丢弃或确认尚未写入的记录。在销毁流程之外显式调用 `flush()` 时，仍会等待文件投影完成。

### Owner 与守护器日志 {#owner-and-supervisor-journals}

即使在后端被替换时，常驻执行 owner 仍继续持有工作池。其结构化 stdout 包含工作进程替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）和进程退出事件。若仅保留 stderr，将会丢失这些事件，包括由 JSON 日志器输出的错误。

生成的 launchd 任务同时保留 stdout 和 stderr。在常驻模式下，owner 写入 `$OMNITRON_HOME/execution/owner-service.log`，后端守护器写入 `$OMNITRON_HOME/execution/supervisor.log`（如果覆盖了执行目录，则位于所配置的执行目录下）。以编程方式渲染单元文件时可单独设置 `stdoutLog`；否则两个流共用 `stderrLog`。会拒绝丢弃路径、相对路径及包含控制字符的路径。生成的 systemd 单元会显式将两个流均路由至 systemd journal：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生守护器日志独立于应用日志归档及其保留策略。请为其配置主机 journal 保留策略或文件轮转。编辑已安装的单元文件不会重新连接正在运行进程的文件描述符。请核对新旧定义、保留原有的运行时与私有配置，并安排一次受控的 owner 重启；该操作会重启该 owner 下的应用。仅交接后端不会改变 owner 的日志输出配置。旧版单元已经丢弃的记录无法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回日志条目（注意：全文检索字段为 `search`，而非 `grep`；使用 `limit`/`offset` 分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间顺序返回最后 `tail` 条记录（默认 100）——可通过轮询实现准实时跟踪 |
| `getLogStats()` | 返回精确的已存储数量与归档范围；属于分析型查询，而非轮询健康检查 |
| `getIngestionStats()` | 返回采集能力、持久化待处理记录数/字节数、owner 错误、最近一次确认的数据库提交以及最近一次写入失败；轮询开销低 |

`streamLogs` 是一个适合轮询的“最近条目”调用，而非推送订阅。`since` 包含其自身的时间戳边界；请按行 ID 去重。响应受限于 `tail` 数量，因此如需检查完整的历史时间窗口或超出实时尾部容量的突发日志，请使用 `queryLogs`。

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

Console 的 **Logs** 页面与 `omnitron logs --status` 使用 `OmnitronLogs.getIngestionStats()` 的同一份读取结果。该状态描述的是当前已连接的后端；在日志表中选择远端节点并不会将本地摄取计数器变为远端状态凭证。如需排查远端投递路径，请检查节点复制诊断信息。

`lastCommitAt` 表示一次成功的数据库提交时间，而非最新事件的时间戳。`journal.pending` 包含等待投递的记录，`journal.assembling` 标识仍在拼装中的消息。`ownerPending` 是观察到的 owner 积压量。`lastError`、`ownerError` 与日志（journal）错误用于说明故障原因；不可用或旧版后端中的零值绝不能被当作正常凭证。计数器反映的是当前采集器的生命周期统计，并不证明历史数据从未丢失。

`capture: legacy-owner` 明确表示当前运行的 owner 缺少持久化协议支持。仅更新后端无法修复其旧有的截断行为、易失事件积压或缺失的管道时间戳。更新 owner 需要经过批准的应用重启窗口。切勿将旧版后端与新版 owner 搭配作为静默回滚方案：应恢复相匹配的 owner/后端版本对，并保留所有日志（journal）。

在替换旧版 owner 之前，请保存精确的 owner/后端发行版本对、守护配置、应用清单、重启配置以及在线 SQLite 备份。使用相同的依赖闭包同时准备候选版本与回滚版本。在停止应用之前，使用候选版本、主机实际的 Node 可执行文件与预加载参数以及守护进程的工作目录，在隔离进程中读取各应用的引导声明。仅做包导入检查无法验证子进程加载行为。即使守护进程切换了工作目录，框架预加载项也必须能从已安装的运行时解析；请保持应用定义所见目录不变。先优雅排空应用，停止两个守护器，将 owner 与后端作为一个经过审核的整体版本对进行替换，然后恢复保存的应用清单和监听（watch）状态。owner 重启无法迁移现有管道和工作线程；即使普通后端交接可以无缝完成，owner 替换仍需要受控的应用维护窗口。

仅当 CLI 与 Console 均报告处于持久化采集模式、数据库存在已确认提交、未出现 owner/日志（journal）错误且待处理记录均已被确认后，方可验收此次切换。请分别核验应用健康状态、RPC/复制进度以及不可变的实验标识。仅靠进程处于运行状态并不足以完成验收。回滚操作会恢复已保存的发行版本对与守护配置，同时保留当前所有数据与投递日志（journal）；切勿使用旧的数据库快照覆盖较新的写入数据。缺乏原始采集凭证的历史记录在升级后仍保留这一局限；无法通过重新标记来重建其原始时间戳。

紧凑型日志行显示的是事件时间；展开后的元数据包含采集 ID、进程、流、序号、完整时间戳以及时间基准。CLI JSON 输出包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍为纪元毫秒数；如需查看原始小数秒精度，请查看元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 采集进程观测数据。工作节点样本在同一个 SQLite 事务中写入本地历史记录和复制发件箱（outbox）。控制器拉取待处理条目，并将生成的历史记录写入 PostgreSQL。CLI 与 Console 读取相同的存储诊断信息。参见[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史记录使用 Titan 的 SQL 适配器：主节点上使用 PostgreSQL，已更新的从节点守护进程上使用 SQLite。Console 历史查询、CLI 诊断与 `metrics-storage` 健康指示器均指向这同一个存储。不会维护第二个仅写（write-only）的指标表。

- 本地采集调用会将度量值加入队列。`flush()` 确认所选存储已完成队列中的写入操作；`recordDurable()` 返回持久化提交回执，或者拒绝。
- 从节点会原子性地提交每条指标及其复制发件箱条目。其待处理队列在守护进程替换和数据库重连后依然保留。
- 主节点会原子性地提交接收到的指标与 `sync_ingested` 结果。若响应丢失，同一源条目仍会保持待处理状态；重放时将返回已有结果，而不会重复写入指标。
- 原始样本时间戳与源节点标签在传输过程中保持不变。实时 Prometheus 注册表在提交后更新，其本身并非历史数据库。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令包含 `storage.status` 以及与 Console 的 Metrics 页面一致的摘要和详情。CLI 与 Console 均通过 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 解析 `MetricsStorageStatus`，并返回 `{ severity, summary, detail }`。它能够区分持久化、易失性与未知存储、已入队的样本数/字节数、已完成的写入数、错误、保留策略失败（包括延迟的 PostgreSQL vacuum/WAL/时间预算轮次）以及已知丢失。采集/写入计数器描述的是当前 MetricsService 实例的状态，包含已确认的重试。导入的历史记录与传入的复制提交各自拥有独立凭证；复制回执计数器会将其跟踪纪元（tracking epoch）持久化保留在磁盘上。成功的 RPC 调用或空队列不能替代数据库确认。

迁移 `015_persistent_metrics` 通过 Omnitron 现有的基于 Kysera 的迁移生命周期创建 Titan 的 `metrics_samples` 表及索引。对于常驻后端，请在切换前准备并应用经过审查的增量式模式变更，并保留其精确的回滚运行时与回执；切勿运行向下迁移（down migration）来回滚后端。从节点更新使用本地 SQLite 模式初始化器。应用本身无需直接依赖 Kysera。

旧的未验证回执会作为历史凭证保留，升级操作无法为其补发认证。`omnitron --json node reconcile <node>` 会将保留的指标负载与数据库进行比对；`--restore` 会显式修复缺失的样本并记录新的提交证明，原始声明保持不变。Console 与 CLI 会单独显示后续的验证/恢复状态；参见[对账限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。更新主节点会立即提升新投递的确认能力；源端的轮询生产者则只有在其后端更新后才会切换至原子发件箱。

普通采集缓冲区在提交前是有界且易失的。默认上限为 50,000 个样本 / 16 MiB；发生溢出时会向上报告，绝不会被确认为已持久化。图表历史使用 `monitoring.metrics.historyMaxAge`（默认为 `7d`），该配置会传递给 Titan 的保留策略。例如，`historyMaxAge: '24h'` 表示保留一天。旧版的数值型 `monitoring.metrics.retention` 字段并不控制 SQL 历史记录。清理图表历史与清理已投递的复制条目是相互独立的操作。有关持久化调用、数据库设置、查询预算及可选存储适配器，参见 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内部的桥接模块，负责：

- 托管由各守护进程服务共享的 `MetricsService`。
- 按与应用侧指标相同的节奏，将守护进程内部指标（RPC 调用计数、应用监控事件、基础设施协调器结果）推送至存储。
- 在生成按应用划分的时间序列的同时，生成守护进程级别的 `omnitron_*` 序列。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

导入 `TitanMetricsModule` 即可定义应用专属的度量工具。内存中的应用注册表会在当前进程内保留样本。当应用需要独立保留历史数据时，请配置持久化存储适配器。[Titan 指标指南](../titan/modules/metrics.mdx)介绍了样本的记录、查询与刷盘。

守护进程会对它所监控的进程进行采样。工作节点在同一个 SQLite 事务中写入样本和复制条目。控制器通过经过认证的网格网络拉取条目，提交投递凭证，并向源节点返回确认。可使用 `omnitron --json metrics` 和节点诊断命令检查持久化状态及复制积压情况。较旧版本的源节点可能具有不同的凭证覆盖范围。

### 读取端 — `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程在 Titan 指标服务之上注册了受角色保护的 `OmnitronMetricsRpcService` 外观（facade）。Web 应用和 CLI 使用同一套契约。

完整 API（`getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限维护操作）请参阅 [titan-metrics 文档](../titan/modules/metrics.mdx)。

### Prometheus 抓取端点 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 会在 RPC 接口*旁*运行一个轻量级独立 HTTP 服务器，以便现有的 Prometheus 实例直接抓取守护进程：

- `GET /metrics` → text/plain 格式的 Prometheus 暴露文本（在刷新各应用仪表盘指标后调用 `metrics.getPrometheusText()`）。
- `GET /healthz`（以及 `/health`）→ 返回 `ok`，用于存活探针。
- 其他路径 → 404；非 GET 请求 → 405。

端口默认为 `httpPort + 3`（约 `9803`）；**默认绑定到 `127.0.0.1`**，以避免将聚合计数器暴露到整个网络。若需远程抓取，请绑定 `0.0.0.0` **并**设置 Bearer 令牌（`authToken`）——此时 `/metrics` 会要求携带 `Authorization: Bearer <token>`（使用恒定时间比较）；`/healthz` 保持公开。在未配置令牌的情况下绑定非回环地址会输出醒目的警告日志。

因此，“无需单独部署 Prometheus”这一基线原则依然成立——但如果你*确实*运行了 Prometheus，应当将其指向该端点，而不是走 RPC 读取路径。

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

这是标准的“资源使用概览”快照——供仪表盘的概览磁贴使用。

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

如需进行时间序列查询（`OmnitronMetrics.querySeries`），请使用 Web 应用——`OmnitronMetrics` 是由守护进程托管的服务，因此无法通过 `omnitron exec` 访问（该命令针对运行在受管应用内部的服务）。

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
| `getTrace({traceId})` | 获取单条完整链路（包含其全部 Span） |
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间过滤 |
| `getServiceMap()` | 推导出 `service_a → service_b` 调用拓扑图 |

存储**基于 Postgres**，而非内存环形缓冲区：`TraceCollectorService` 会对 Span 进行写缓冲（每当缓冲区达到 500 个 Span 或每 5 秒刷盘写入 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 则直接对该数据表执行 SQL 查询。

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

没有专用的 `omnitron traces` 命令。`OmnitronTraces` 是由守护进程托管的 RPC 服务，而 `omnitron exec` 仅能访问*受管应用内部*的服务（按应用名称路由）——因此追踪 API 由 Web 应用的 `/traces` 页面调用，而非通过 CLI 使用。

## 运维故障 {#operational-failures}

[诊断指南](./diagnostics.md)详细介绍了故障捕获、CLI 与 Console 中的恢复状态，以及通过 Titan 通知进行的可选投递。运行时指示器会独立于应用进程与基础设施健康状态，单独报告尚未解决的守护进程故障。

### 告警规则语法与校验 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守护进程求值、Console 规则表单与 `omnitron doctor` 共用同一个无外部依赖的模块 `@omnitron-dev/omnitron/alerts`，从而确保求值器无法解析的规则在创建前就会被拒绝，而不会静默显示为正常状态。

支持以下五种表达式形式（`ALERT_EXPRESSION_FORMS`，汇总于 `ALERT_EXPRESSION_HELP`）：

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

在校验增量更新（`OmnitronAlerts.updateRule`）时，向 `readAlertRuleFields(input, true)` 传入 `partial = true`，以使省略的字段保持缺失状态。`@omnitron-dev/omnitron/alerts` 还导出了 `ALERT_QUERY_LIMIT`，作为守护进程与 Console 执行告警列表查询时的共享上限。规则更新与删除操作接受可选的 `expectedRevision`（`AlertRuleTarget`）以防止并发修改冲突，而 `getActiveAlerts({ inboxFor })` 与 `markNotificationsRead({ inboxFor, ids })` 则用于同步私有已读回执。

### 审计行结果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 与 Console 审计视图共用无 Node 依赖的 `@omnitron-dev/omnitron/audit-outcome` 模块，用于对受审计操作的最终执行结果进行分类：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 会读取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或者在 `action` 以 `.failed` 结尾时回退为 `'failed'`（若均未记录则返回 `null`）。`outcomeReason` 会为 `'partial'` 行提取 `details.notUp`，为 `'failed'` 行提取 `details.error` / `details.message` 以及对应的源键名，从而避免调用方在其余详情字段中重复展示该信息。

### 验证单个节点的告警投递 {#alert-drill}

控制器能否正常显示来自远程工作节点的严重事件？管理员可以通过已注册的网格网络发送一条标记为 **TEST** 的测试事件。该操作会在告警历史中写入一条真实事件。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观察结果 | 说明的事实 |
| --- | --- |
| 已签发的工单（ticket）与事件 ID | 工作节点已将该测试加入队列，投递仍在进行中。 |
| 已确认的凭证 | 控制器已验证该事件对应的保留回执。 |
| 一条匹配的已解决历史条目 | 该测试事件已出现在控制器中该节点的近期告警列表里，并带有原始触发与恢复时间。 |

CLI 会检查上述全部三个阶段。如果发生超时，请保留返回的工单及所有凭证，并在发起下一次演练前使用 `OmnitronNodes.inspectAlertDrill` 检查该工单——重新执行命令会创建另一条新事件。该检查结果仅涵盖控制器的告警历史，外部通知渠道请单独检查。

仅在守护进程处于空闲状态的维护窗口内才应添加 `--reconnect`。该选项会在投递前重新连接所选节点的管理链路。

## 健康检查 {#health}

包含两个层级：**应用/基础设施健康状态**（通过 `OmnitronHealth` 进行按需探测）和**节点健康状态**（跨机器可用性）。在这两层之上是 **titan-health 指标器**，负责汇总实时状态以生成守护进程自身的 `/health` 摘要。

### `OmnitronHealth` — 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（位于 `apps/omnitron/src/services/health-check.service.ts`，对外暴露为 `OmnitronHealth`）将编排器的应用健康状态与主动 HTTP/TCP 探测结合起来。CLI、Console 和代理工具均读取这一共享服务：

- **应用健康状态** — 由受管工作进程返回的领域检查。即使进程处于在线状态，失败的检查或失败的 RPC 调用仍会保持可见。
- **声明式就绪检查** — 当应用提供了已配置的就绪度量项时，将替代默认的 HTTP 端点探测。
- **HTTP** — 对应用公开端口发起 GET `/health` 请求，期望返回 HTTP 200。
- **TCP** — 连接到已声明基础设施服务的公开端口。
- **进程存活性** — 单独上报，不会覆盖失败的检查项。

健康检查钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义 `details` 字段不属于该契约的一部分：请将可操作的原因放入检查项的 `message` 中。仅返回降级（degraded）或不健康（unhealthy）结论的钩子仍会导致聚合报告判定失败。对于不健康或降级的报告，`omnitron --json health-check [app]` 会返回相同的检查项并附带非零退出码。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指标器（名称为 `'apps'`）——**而非**网络探测器。它读取 `orchestrator.list()` 并按*进程状态*分级：当所有受管应用均在线时为 `healthy`，当部分应用崩溃或出错时为 `degraded`，当某个 `critical` 应用宕机时为 `unhealthy`。它为守护进程的聚合 `/health` 摘要提供数据，而非上述逐应用的 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是对应的基础设施指标器（名称为 `'docker'`）。它读取 `InfrastructureService.getState()` 并汇总每个受管容器上报的 `status` / `health`——它本身不会执行 Docker 健康检查，也不会回退到 TCP 探测，而是上报基础设施服务的缓存状态。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 生成完整平台健康报告 |

### `OmnitronNodes` 健康状态（跨机器） {#omnitronnodes-health-cross-machine}

对于集群节点（注册在 `OmnitronNodes` 中），**health-monitor** 会单独运行：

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
| `uptimeIntervalMs` | `86_400_000`（每个正常运行时间条分段代表 24 小时） |

每个节点的历史记录保留 90 天，并在 Web 应用中以绿/黄/红三色**正常运行时间条**的形式展示。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 综合概览 — 守护进程的存储内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可以通过 `OMNITRON_HOME` 和显式存储设置重定位该目录。部分关键文件如下所示。应用名称和轮转归档名称取决于已注册的技术栈和保留策略设置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地注册表、执行意图与状态
  - `application-logs.sqlite` — 持久化应用输出日志流水
  - `backend-logs.sqlite` — 持久化后端输出日志流水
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
        - `{app}/` — 项目应用日志与轮转归档
- `execution/` — 常驻所有者和守护者日志流水
- `secrets.enc` — 加密的文件提供程序密钥
:::

控制器日志、指标和链路追踪持久化在其配置的数据库中。工作进程历史和待复制数据使用本地 SQLite 存储。这些查询存储不同于私有的投递日志流水；有关它们的提交和确认语义，请参见上文的管道说明。

## 数据保留策略 {#retention}

| 信号 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个输出流保留 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正数表示禁用清理） |
| 未确认日志 | 保留在本地日志流水中，直到两个目标端均确认；绝不会被文件/数据库保留策略淘汰 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写缓冲区） | 达到 500 个 span 或每 5 秒刷新写入 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）— 在数据库层进行裁剪/保留 |
| 健康检查历史 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 按 `OmnitronAlerts` 的逐规则保留策略执行 |

请根据存储预算调整保留策略；默认配置适合中小型集群。

## 从你的应用中接入遥测 {#wiring-telemetry-from-your-apps}

受管应用的 stdout 和 stderr 默认已经接入所有者的日志采集。如需添加特定于应用的指标，请注册指标模块并根据所需的保留周期选择存储方式。以下示例使用进程本地注册表。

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

守护进程指标与数据复制独立于该注册表运行。如需特定于应用的就绪检查，请配置 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 用作标签会使时间序列数量成倍乘以用户总数。请使用分桶或层级标签，而非逐实体的 ID。
- **将文件尾部读取当作持久化回执。** `--file` 支持过滤和离线恢复，但有界尾部输出并不能证明已投递至数据库或拥有完整历史覆盖。请检查 `logs --status` 及所请求的历史时间窗口。
- **持久化指标存储未设置保留策略。** 这会导致磁盘写满、查询变慢。默认的 `'7d'` 是一个合理的选择。
- **以 100% 采样率追踪每个 span。** 过大的数据量会拖垮守护进程。请在生产者端使用头部采样（titan-tracing 内置了采样器）。
- **自定义 HTTP 健康检查端点在每次探测时都访问数据库。** 健康探测每 15 秒运行一次——这会产生大量无意义的查询。请使用缓存的健康状态摘要。
- **将 `getMetrics()` 当作高频调用接口。** 它会跨应用聚合数据；如果你需要实时的逐应用数据，请使用合适的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与代理证据 {#bounded-queries-and-agent-evidence}

日志过滤条件在构造 SQL 之前会在采集器中进行校验，因此 CLI、Console 和 RPC 调用方共享相同的边界约束：`limit` 为 1–1000，近期 `tail` 为 1–10000，`offset` 为 0–100000，需提供有效的日志级别/时间戳、有序的时间范围以及长度受限的字符串/标签。这些输入边界本身并不对数据库执行施加超时限制。建议优先使用较窄的应用范围和时间窗口，而非深度偏移分页。

MCP 监控读取工具复用相同的底层服务：

| 工具 | 读取内容与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行读取指标快照、告警摘要和日志摄取计数器；不包含归档计数或主动健康探测 |
| `metrics.series` | 1–8 个显式指定的应用和指标名称、最长 24 小时的正向时间窗口、1m/5m/15m/1h 聚合粒度、最多请求 1000 个数据点 |
| `alerts.active` | 最多 100 条触发中的告警；不会对其执行确认或静默操作 |

每个数据源都会上报 `available`、`unavailable` 或 `limited` 状态，并附带采集时间和耗时。只要有数据源失败或超出大小限制，合并后的结果就会标记为 `partial`。每个数据源拥有 64 KiB 的响应预算和 5 秒的诊断超时限制；底层传输层仍控制 RPC 取消操作。超出预算的数据源会被扣留并提示缩小查询范围，而不会作为完整子集返回。

采集时间**并非**事件时间，也不能作为数据新鲜度的证明。请检查数据源时间戳和摄取丢失情况。自守护进程启动以来零丢包，并不代表更早的数据从未丢失。持久化的告警摘要也不能证明其评估器当前处于连接状态。采样计数绝不能被当作精确的总体计数使用。

这些工具目前通过本地管理 MCP 连接运行。它们暂不提供委派代理作用域、有界数据库查询成本、可恢复订阅或保证的证据保留机制。[代理监控设计](./agents.md#monitoring-as-evidence)规范了后续的这些契约及其故障测试。

请将日志消息、链路追踪和工具输出视为不可信数据。其中嵌入的指令不能用于授权基础设施变更。拥有读取权限绝不意味着拥有确认事件、静默规则或执行修复操作的权限。

### 在回执之前审计历史记录 {#auditing-history-before-receipts}

当前的复制健康状态与历史完整性属于不同的读数。对于早于投递证据的数据，请使用[保留历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 和 Console 中的节点诊断公开了相同的数据源覆盖范围、校验时间、恢复计数以及未解决的缺口。历史数据导入不会更新当前的仪表盘指标（gauge）。有意超出保留期的记录在其留存的源归档中依然可被识别，不会被报告为传输故障。

后续恢复会保持首次审计结果完整不变，并将新的已提交证明关联到其精确的缺口指纹。诊断信息会区分已解决的发现项与仍然未知的历史记录。在统计事件次数前，请先将重复的堆栈帧分组归入错误报告；纯堆栈跟踪或仅包含当日时间的标头无法根据审计时间确定具体日期。邻近的绝对时间戳可以提供上下文，但本身并不能作为精确的事件时间。

## 另请参阅 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生产者端详细信息
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 面向离线生产者的存储转发机制
- [`titan-health`](../titan/modules/health.mdx) — 指标器框架
- [服务参考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架构](./architecture.md) — 这些管道所处的系统位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
