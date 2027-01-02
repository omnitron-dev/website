---
sidebar_position: 10
id: "zh/omnitron/observability"
slug: "/zh/docs/omnitron/observability"
title: "可观测性"
description: "日志、指标、链路追踪和健康信号如何在 Omnitron 中流转。"
locale: "zh"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# 可观测性 {#observability}

受托管的应用可以通过 Titan 和 Omnitron 发出日志、指标、链路追踪和健康信号。可用的信号取决于应用模块、埋点插桩以及已配置的存储。守护进程处于运行状态并不意味着埋点插桩已完备。基线配置不要求单独部署 Prometheus、Loki 或 Tempo。

本页端到端地介绍这些管道，以便你在出现问题时清楚应该调整哪个配置项，以及应当检查哪一处存储。

已对照 `apps/omnitron/src/{observability,monitoring,services}/` 验证。

## 四条管道 {#the-four-pipelines}

| 信号 | 负责人 | 存储 | 暴露方式 |
| ------ | ----- | ------- | -------- |
| **日志** | Titan PM 采集 + `LogManager` + `LogCollectorService` | 私有 SQLite 投递日志；按应用独立存放的文件；PostgreSQL/SQLite `logs` | RPC：`OmnitronLogs.queryLogs` / `streamLogs` |
| **指标** | `MetricsBridge`、Titan 存储与 `OmnitronSync` | 控制节点上的 PostgreSQL，工作节点上的 SQLite 历史与发件箱（outbox） | CLI 和 Console 查询 `OmnitronMetrics` |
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

Titan PM 会在就绪之前安装输出采集，包括由进程池替换的工作进程。从进程生成直到 EOF，每个管道均由一个 UTF-8 读取器处理。即使初始化失败，在输出到达存储之前也不需要已存在 `WorkerHandle`。来自不同进程实例的 stdout 和 stderr 会分别进行组装。同一份规范记录（canonical record）会同时送往文件、数据库和复制管道。

本地投递文件位于已配置的 Omnitron 存储目录下的 `data/application-logs.sqlite` 和 `data/backend-logs.sqlite`。它们采用开启 `synchronous=FULL` 的 SQLite WAL 模式，并设置私有权限。待处理消息和已定稿记录在进程替换后依然保留。未确认的日志不会应用“最旧优先”淘汰策略。恢复流程不仅检查写入方的 PID，还会检查其宿主机启动标识和进程启动标识。它会定期重新检查未完成的记录，因此即使前一个后端在交接后退出，也不会让这些记录一直滞留到下一次重启。如果无法验证原写入方的生命周期，这些字节会保持待处理状态并附带明确的诊断信息；在写入方可能仍在组装它们期间，这些字节不会被定稿。在 macOS 上，所有进程读取器都会使用启动会话 UUID 以及显式以 UTC 捕获的创建时间戳。旧版时间戳未保留时区信息：渲染方式变化或旧版与 UTC 标识混用，都不足以证明写入方已退出。在观察到原生进程终止或可验证的宿主机启动变化之前，其未完成字节将保持待处理状态。如果采集器无法写入其日志（journal），管道会暂停并重试同一帧。请监控存储可用性：背压最终可能会阻塞继续向已满管道写入数据的应用。

数据库响应仅在所属事务提交后才会予以确认。PostgreSQL 的确认要求 `synchronous_commit=on`、`fsync=on`、`full_page_writes=on` 以及一个记录日志（logged）的 `logs` 表。持久化 SQLite 要求使用带有 `FULL`/`EXTRA` 的 WAL，或带有 `EXTRA` 的磁盘回滚日志（rollback journal）。从节点的本地行与复制发件箱共享同一个事务。重试会保留原始 ID；同一现有 ID 下若出现内容冲突，会被保留并上报，绝不会覆盖。

数据库和发件箱失败会使用 Titan 的有界诊断格式化器，包括消息为空的 `AggregateError` 中包含的底层连接故障。常见凭据格式会被脱敏。确认失败会拒绝当前排空（drain）批次，并保留相同记录供后续重试；在所有权确认或关闭期间不会立即死循环。CLI 摄入状态和 Console 使用相同的读取数据，并分别显示摄入失败、本地日志（local-journal）失败和所有者日志（owner-journal）失败。旧版后端报告的空错误仍会被视为失败，并附带明确提示说明其详细信息不可用。

文件投影（file projection）拥有独立的确认机制。在追加写入之前，日志会记录文件标识与原始偏移量。崩溃恢复后，匹配的完整字节会被一次性接受；已证实的部分追加会从该偏移量处重放。无关或已被替换的字节会触发诊断信息并保持原样。轮转和压缩会与追加操作串行执行。文件保留策略可能会根据 `maxSize`/`maxFiles` 删除已确认的历史归档，但不会淘汰待投递的记录。

### 时间与多行消息 {#time-and-multiline-messages}

- 结构化消息会保留其传入的时间戳。PostgreSQL 以微秒精度存储；原始时间戳也会保留在采集元数据中。排序绝不会凭空捏造小数秒。采集序号与稳定 ID 独立于事件时间。
- 非结构化消息携带的是父进程首次从管道读取的时间。那是采集时间，并不证明子进程何时生成了该文本。记录详情会标识该时间为 `reported`、`captured`、`inferred` 或旧版 `observed`。
- JSON 行定义了明确的消息边界。带缩进的续行以及连续的非结构化 stderr 会按进程/流进行组装，直到遇到下一个结构化边界或空闲 100 ms 为止。任意纯文本输出没有通用的消息边界协议；如需应用定义的精确边界，请使用按换行符分隔的结构化 JSON。
- 待处理的多行记录在被视为已接受之前会先写入日志（journal）。所有权中断时，这些字节依然可恢复。超过 256 KiB 的物理行会使用链式分片；超大的多行记录会保留续接引用。分片边界是显式元数据，而非被丢弃的文本。
- 仅包含当日时刻的美化标头需要进行日期推断。历史上无日期的输出仍处于不确定状态；当前实现不会事后为旧文件编造时间戳。

### 文件与启动失败 {#files-and-startup-failures}

独立应用写入 `logs/{app}/app.log`；项目应用写入 `projects/{project}/{stack}/logs/{app}/app.log`。error 和 fatal 级别记录还会同时写入 `error.log`。JSON 文件包含 `_omnitron` 采集元数据。守护进程写入 `logs/omnitron.log`。默认值仍为 `level: info`、`maxSize: 50mb`、`maxFiles: 10`、`compress: true`；按应用覆盖配置请使用 `observability.logging`。

原生入口守卫覆盖在 Titan 可用之前的导入与初始化阶段。它们会同步向 stderr 报告一条包含 UTC 时间、ID、组件和堆栈的结构化失败记录，并在 `$OMNITRON_HOME/data/startup-failures` 下保留一份私有源文件。下一个正常运行的后端会通过带有原子导入检查点的持久化日志导入这些文件。重复启动不会重复写入该行记录。请保留这些源文件作为凭证；当存储发生故障时，stderr 仍可能是最终唯一可用的输出目标。

内存中的尾部视图（in-memory tail）只是一个容量有限的便捷视图。数据库历史、持久化待投递队列以及轮转文件各自具有不同的保留策略与可用性；实时窗口已满并不代表不存在其他记录。

`LogManager.dispose()` 期间的文件投影默认拥有 5 秒的时间预算，可通过 `LogManagerConfig.shutdownProjectionTimeoutMs` 配置。正在处理中的记录会在日志关闭前完成；预算耗尽时，下一条记录将被推迟。这限制的是积压排空过程，而不是卡住的操作系统 I/O 调用。被推迟的记录和追加意图会保留在 SQLite 中，并在下次启动后以相同的 ID 和偏移量重放。并发调用 dispose 的调用方会等待同一个完成事件。这样可以防止大量派生文件积压无限期阻塞所有者的关闭回执，同时既不会丢弃也不会确认尚未写入的记录。在处置流程之外显式调用 `flush()` 时，仍会等待文件投影完成。

### 所有者与监控器日志 {#owner-and-supervisor-journals}

即使在后端被替换期间，常驻执行所有者也依然持有工作进程池。其结构化的 stdout 包含工作进程替换原因（`max_lifetime`、`request_count`、`memory_limit`、`memory_warning`）以及进程退出事件。若仅保留 stderr，将会丢失这些事件，包括由 JSON 日志记录器发出的错误。

生成的 launchd 任务会同时保留 stdout 和 stderr。在常驻模式下，所有者将日志写入 `$OMNITRON_HOME/execution/owner-service.log`，而后端守护进程写入 `$OMNITRON_HOME/execution/supervisor.log`（当覆盖配置了执行目录时，则位于该配置的执行目录下）。通过编程方式渲染单元时可以单独设置 `stdoutLog`；否则两个输出流将共用 `stderrLog`。指向丢弃设备（discarded）、相对路径以及包含控制字符的路径均会被拒绝。生成的 systemd 单元会显式将两个输出流路由至系统日志（journal）：

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

这些原生的监控器日志与应用程序日志归档及其保留策略相互独立。请为其配置宿主机日志保留策略或文件轮转。编辑已安装的单元并不会重新连接正在运行进程的文件描述符。请核对新旧定义，保留原有的运行时及私有配置，并安排一次受控的所有者重启；该操作会重启由该所有者管理的所有应用。仅执行后端交接不会改变所有者的日志行为。已被旧版单元丢弃的记录无法重建。

### `OmnitronLogs` RPC {#omnitronlogs-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | 过滤并返回日志条目（注意：全文检索字段为 `search`，而非 `grep`；使用 `limit`/`offset` 分页） |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | 按时间顺序返回最后 `tail` 条日志（默认 100 条）——通过轮询实现近实时追踪 |
| `getLogStats()` | 返回精确的已存储条数及归档时间范围；属于分析型查询，不宜用作轮询健康检查 |
| `getIngestionStats()` | 返回采集能力、持久化待处理记录数/字节数、所有者错误、最近一次确认的数据库提交以及最近一次写入失败信息；轮询开销低 |

`streamLogs` 是一个适合轮询的“最近条目”调用，而非推送订阅。`since` 参数包含其时间戳边界；请按行 ID 去重。响应条数受 `tail` 上限限制，因此如需检查完整的历史时间窗口或超出实时尾部容量的大规模突发日志，请使用 `queryLogs`。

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

控制台的 **Logs** 页面与 `omnitron logs --status` 读取自同一份 `OmnitronLogs.getIngestionStats()` 数据。在远程启动验证场景下，仅限 `service_role` 调用的 `OmnitronLogs.readLocalLaunchLogs(...)` RPC 会按已确认的应用句柄（handle）与启动时间窗口，对接收端本地 `logs` 数据库行（`nodeId IS NULL`）进行分页读取（它不会读取本地原始 stdout/stderr 文件）。该状态仅描述当前连接的后端；在日志表中选择远程节点并不会将本地摄取计数器变成远程状态的依据。如需排查远程投递路径，请检查节点复制诊断信息。

`lastCommitAt` 表示一次成功的数据库提交时间，而非最新事件的时间戳。`journal.pending` 包含等待投递的记录，而 `journal.assembling` 标识仍在拼接中的消息。`ownerPending` 是观测到的所有者积压量。`lastError`、`ownerError` 以及日志错误用于说明失败原因；在不可用或旧版后端中出现的零值绝不能被当作正常凭证。计数器反映的是当前收集器生命周期内的状态，并不能证明历史数据从未丢失。

`capture: legacy-owner` 明确表示当前运行的所有者缺少持久化协议支持。仅更新后端无法修复其原有的截断问题、易失的事件积压或缺失的管道时间戳。更新所有者需要执行一次经过批准的应用重启。切勿将旧版后端与新版所有者搭配作为静默回滚方案：请恢复相互匹配的所有者/后端版本对，并保留所有日志。

在替换旧版所有者之前，请先保存确切的所有者/后端发布版本对、监控配置、应用清单、重启配置以及在线 SQLite 备份。使用相同的依赖闭包同时准备好候选版本与回滚版本。在停止应用之前，使用候选版本、宿主机实际的 Node 可执行文件及预加载参数以及守护进程的工作目录，在隔离进程中读取各应用的引导声明。仅执行包导入检查无法实际验证子进程加载行为。即使守护进程更改了工作目录，框架预加载模块也必须能够从已安装的运行时中正确解析；请保留应用定义所看到的工作目录。
优雅排空（drain）应用请求后，停止两个监控器，将所有者和后端作为经过审核的整体版本对一并替换，随后恢复已保存的应用清单和监听（watch）状态。重启所有者无法迁移现有的管道与工作线程；即便常规的后端交接可以无缝进行，所有者替换仍需要一个受控的应用维护窗口。

仅当 CLI 与控制台均报告已启用持久化采集、数据库已有确认的提交记录、不存在所有者/日志错误且待处理记录均已被确认后，方可验收此次切换。请分别检查应用健康状况、RPC/复制进度以及不可变的实验标识。仅靠进程处于运行状态并不足以证明切换成功。回滚操作会恢复已保存的发布版本对与监控配置，同时保留当前所有数据与投递日志；切勿将旧的数据库快照覆盖写入较新的数据之上。缺乏原始采集凭证的历史记录在升级后仍会保留这一局限；无法通过重新标注来重建其原始时间戳。

紧凑格式的日志行展示事件时间；展开后的元数据包含采集 ID、进程、输出流、序号、完整时间戳以及时间基准（time basis）。CLI 的 JSON 输出包含相同的元数据。为保持兼容性，`LogEntryDto.timestamp` 仍采用纪元毫秒数（epoch milliseconds）；如需查看原始的小数毫秒精度，请检查元数据。

## 指标 {#metrics}

### 数据流 {#flow}

守护进程通过 Titan 采集进程观测数据。工作节点样本在同一个 SQLite 事务中写入本地历史记录和复制发件箱。控制器拉取待处理条目，并将生成的历史记录写入 PostgreSQL。CLI 和 Console 读取相同的存储诊断信息。参见[指标数据流](./architecture.md#data-flow--metrics-aggregation)。

### 指标持久化与确认 {#metric-persistence-and-confirmation}

守护进程的指标历史记录使用 Titan 的 SQL 适配器：主节点使用 PostgreSQL，已更新的从节点守护进程使用 SQLite。Console 历史查询、CLI 诊断和 `metrics-storage` 健康指示器均指向同一存储，不会维护第二个只写指标表。

- 本地采集调用会将一条测量值加入队列。`flush()` 确认所选存储已完成队列中的写入；`recordDurable()` 返回持久化提交回执或在失败时 reject。
- 从节点会以原子方式提交每条指标及其复制发件箱条目。其待处理队列在守护进程替换和数据库重连后依然保留。
- 主节点会以原子方式提交收到的指标及 `sync_ingested` 结果。若响应丢失，同一源条目会保持待处理状态；重放时将返回已有结果，而不会重复写入该指标。
- 原始样本时间戳和源节点标签会在传输过程中保留。每个轮询周期仅运行一个进程采样器（防止并发重复采样），实时 Prometheus 注册表暴露的是已由复制提交的确切样本，而非未确认的暂存值；它本身不是历史数据库。当 PostgreSQL 的过期清理因写入缓慢而被推迟时，逾期清理会在重试之前探测副本提交之间本地写入器/积压队列的静默间隔。

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

第一条命令包含 `storage.status` 以及与 Console“指标”页面上相同的摘要和详情。CLI 和 Console 均通过 `@omnitron-dev/omnitron/metrics-storage-reading` 中的 `metricsStorageReading(status, now?)` 来解析 `MetricsStorageStatus`，返回 `{ severity, summary, detail }`。它会区分持久化、易失性和未知存储，报告排队中的样本数/字节数、已完成写入数、错误数、保留清理失败（包括推迟的 PostgreSQL vacuum/WAL/时间预算轮次）、有意的归档采样（`sampledOut` 会在 `detail` 中追加 `"<N> periodic readings kept live only by archive policy"`，且不会在 `issues` 中引发警告）以及已知丢失（`droppedSamples`）。采集/写入计数器描述的是当前 MetricsService 实例的状态，包括已确认的重试。导入的历史记录和传入的复制提交各自拥有独立凭证；复制回执计数器会在磁盘上保留其追踪纪元（tracking epoch）。成功的 RPC 调用或空队列均不能替代数据库确认。

#### 虚拟主机预留保护与自适应归档节奏 {#virtual-host-reserve-protection}

在配置了虚拟 `storageRoots` 的托管主节点守护进程上（参见[存储根与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)），DI 容器会装配 `ControllerMetricsStorage`，而非普通的 `PostgresMetricsStorage`：

- **写入前主机预留保护**：在开启 PostgreSQL 指标写入或回执事务之前，控制器会重新检查 `vm` 和 `backing` 两个存储根（要求策略摘要未发生变化且观测数据新鲜，`< 30_000 ms`），减去未结算的批量存储预留（`reservedHostBytes`），并要求两个卷上的剩余可用空间均高于**各卷预留空间的 `1/16`**。如果任一卷低于该水位线，或者其读数缺失或已过期，则会推迟此次写入而不开启 PostgreSQL 事务；自动阈值刷新会退避至按计划执行的 `flushInterval`，同时保留清理扫描（`cleanup`）继续运行。缓冲区溢出会使 `droppedSamples` 递增。
- **带滞回的自适应归档节奏**：初始以保守的压力模式启动（针对重复的守护进程、应用、状态及 Prometheus 抓取仪表指标采用 `60_000 ms` 归档节奏），一旦 `vm` 和 `backing` 上的最小剩余可用空间达到 **`3×` 预留空间**，则切换至全频模式（守护进程/应用/状态仪表指标为 `0 ms`，Prometheus 抓取仪表指标为 `5_000 ms`），当低于 **`2×` 预留空间**时再回落至压力模式。
- **始终归档的信号与实时新鲜度**：状态变更（`app_status`、`app_restarts`、`app_instances`、请求/错误计数器）、运行时间重置、带有调用方 ID 的样本、`recordTyped` 以及 `recordDurable` 始终绕过采样。被省略的周期性观测值会递增 `sampledOut`（绝不计入 `droppedSamples`），同时仍会刷新内存实时缓存（上限为 `10_000` 条，在 `evictApp` 时清除），因此即使写入缓冲区已满，`getLatest()` 和 `getSnapshot()` 也能保持最新。

迁移 `015_persistent_metrics` 通过 Omnitron 现有的基于 Kysera 的迁移生命周期创建 Titan 的 `metrics_samples` 表及索引。对于常驻后端，应在交接前准备并应用经过审核的增量 Schema 变更，同时保留其确切的回滚运行时与回执。切勿执行向下迁移（down migration）来回滚后端。从节点更新使用本地 SQLite Schema 初始化器。应用程序无需直接依赖 Kysera。

旧的未验证回执将作为历史凭证保留，升级无法对其进行认证。`omnitron --json node reconcile <node>` 会将保留的指标负载与数据库进行比对；`--restore` 会显式修复缺失的样本并记录新的提交证明，原始声明保持不变。Console 和 CLI 会单独展示后续的核验/恢复结果；参见[对账限制与恢复](./cluster.md#reconcile-historical-metric-receipts)。更新主节点会立即改进新投递的确认机制；而源端轮询生产者只有在其自身后端更新后，才会切换至原子发件箱。

普通采集缓冲区容量有限，且在提交前属于易失性存储，默认上限为 50,000 个样本 / 16 MiB；发生溢出时会上报，绝不会被确认为已持久化。图表历史记录使用 `monitoring.metrics.historyMaxAge`（默认 `7d`），并传递给 Titan 的保留策略。例如，`historyMaxAge: '24h'` 表示保留一天。旧版的数值型 `monitoring.metrics.retention` 字段不控制 SQL 历史记录。清理图表历史记录与清理已投递的复制条目是相互独立的操作。有关持久化调用、数据库设置、查询预算以及可选存储适配器，参见 [Titan 指标契约](../titan/modules/metrics.mdx)。

### 生产端 — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` 是守护进程内部的桥接模块，负责：

- 托管由各守护进程服务共享的 `MetricsService`。
- 按与应用侧指标相同的节奏，将守护进程内部指标（RPC 调用计数、应用监管事件、基础设施对账器结果）推送至存储。
- 在生成单应用指标序列的同时生成守护进程级的 `omnitron_*` 序列，并在 `refreshAppGauges()` 中通过单次带时间戳的 `recordBatch()` 调用发布各应用的 Prometheus 抓取仪表指标，从而在保持实时仪表最新的同时，使归档写入受限于存储策略。

### 应用指标与工作节点复制 {#application-metrics-and-worker-replication}

导入 `TitanMetricsModule` 即可定义应用专属的监控指标。进程内的内存应用注册表会在该进程中保留样本。当应用需要独立保留历史记录时，请配置持久化存储适配器。关于样本的记录、查询与刷新，参见 [Titan 指标指南](../titan/modules/metrics.mdx)。

守护进程会对其监管的进程进行采样。工作节点在同一个 SQLite 事务中写入样本和复制条目。控制器通过已认证的网格网络拉取条目、提交投递凭证并向源节点确认。使用 `omnitron --json metrics` 和节点诊断命令可检查持久化状态与复制积压情况。较旧版本的源节点可能具有不同的凭证覆盖范围。

### 读取端 — `OmnitronMetrics`（来自 `titan-metrics`） {#read-side--omnitronmetrics-from-titan-metrics}

守护进程会在 Titan 指标服务之上注册受角色保护的 `OmnitronMetricsRpcService` 外观服务。Web 应用和 CLI 使用相同的契约。

完整 API 参见 [titan-metrics 文档](../titan/modules/metrics.mdx) — 包含 `getSnapshot`、`querySeries`、`getPrometheusText`、`getStorageStatus` 以及受限的维护操作。

### Prometheus 抓取端点 — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` 在 RPC 接口*旁*运行一个轻量级的独立 HTTP 服务器，以便现有的 Prometheus 可以直接抓取守护进程：

- `GET /metrics` → text/plain 格式的 Prometheus 暴露数据（在单次批量刷新各应用仪表指标后调用 `metrics.getPrometheusText()`）。在 `ControllerMetricsStorage` 下，并发的 `/metrics` 抓取可以保持实时暴露数据新鲜，同时将 `omnitron_app_*` 仪表指标的归档持久化限制为：空间充足时最多每 `5 s` 一次，磁盘承压时最多每 `60 s` 一次（状态转换、重启次数变化和运行时间重置会立即记录）。这些导出器序列也被排除在 `acceptsSnapshotMetric` 之外，因此抓取 `/metrics` 不会在 `getLatest()` / `getSnapshot()` 中伪造或刷新进程存活性。
- `GET /healthz`（以及 `/health`）→ 返回 `ok`，用于存活探针。
- 其他路径 → 404；非 GET 请求 → 405。

Omnitron 守护进程将 `MetricsServer` 绑定到 **`127.0.0.1`** 的 `httpPort + 3` 端口（约为 `9803`），且不在守护进程的 `config.json` 中暴露 `host` 或 `authToken` 字段 — 若需远程抓取守护进程，请通过反向代理或 SSH 隧道转发至 `127.0.0.1:<httpPort + 3>`。当以编程方式实例化 `MetricsServer`（`MetricsServerOptions`）时，可以设置 `host`（例如 `0.0.0.0`）并配置 Bearer Token（`authToken`，在 `/metrics` 上以常量时间比较进行校验，而 `/healthz` 保持公开；在非回环地址上未配置 Token 会记录醒目的警告日志）。

因此，“无需部署独立 Prometheus”的基线依然成立 — 但如果你*确实*运行了 Prometheus，应将其指向该端点，而不是 RPC 读取路径。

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

这是标准的“当前整体资源使用概况”快照 — 用于仪表盘的概览磁贴。

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` 会在计算整库 `databaseBytes` 之前测量各关系表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 各个索引的大小和扫描次数，从而确保整库超时不会丢弃单表或单索引的测量结果。

对于时序查询（`OmnitronMetrics.querySeries`），请使用 Web 应用 — `OmnitronMetrics` 是由守护进程托管的服务，因此无法通过 `omnitron exec` 访问（该命令仅面向托管应用内部运行的服务）。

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
| `queryTraces(filter)` | 按服务 / 操作 / 耗时 / 标签 / 时间过滤 |
| `getServiceMap()` | 推导出的 `service_a → service_b` 调用关系图 |

存储**基于 PostgreSQL**，而非内存环形缓冲区：`TraceCollectorService` 会对 Span 进行写缓冲（每当缓冲区达到 500 个 Span 或每隔 5 s 刷新至 `OmnitronDatabase`），而 `getTrace` / `queryTraces` / `getServiceMap` 则针对该表执行 SQL 查询。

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

目前没有专用的 `omnitron traces` 命令。`OmnitronTraces` 是由守护进程托管的 RPC 服务，而 `omnitron exec` 仅能访问*托管应用内部*的服务（它按应用名称路由）— 因此链路追踪 API 由 Web 应用的 `/traces` 页面消费，而非通过 CLI 调用。

## 运行故障 {#operational-failures}

[诊断指南](./diagnostics.md)介绍了故障捕获、CLI 与 Console 中的恢复状态，以及通过 Titan 通知进行的可选投递机制。运行时指示器会独立于应用进程与基础设施健康状态，单独报告尚未解决的守护进程故障。

### 告警规则语法与校验 — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

守护进程评估、Console 规则表单与 `omnitron doctor` 共用同一个无外部依赖的模块 `@omnitron-dev/omnitron/alerts`，因此评估器无法解析的规则会在创建前即被拒绝，而不会静默地保持正常状态。

系统接受五种表达式形式（`ALERT_EXPRESSION_FORMS`，汇总于 `ALERT_EXPRESSION_HELP`）：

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

校验局部更新（`OmnitronAlerts.updateRule`）时，向 `readAlertRuleFields(input, true)` 传入 `partial = true`，即可使未提供的字段保持缺失状态。`@omnitron-dev/omnitron/alerts` 还导出了 `ALERT_QUERY_LIMIT`，这是守护进程与 Console 在告警列表查询中共用的上限值。规则更新和删除操作接受可选的 `expectedRevision`（`AlertRuleTarget`）以防止并发修改冲突，而 `getActiveAlerts({ inboxFor })` 与 `markNotificationsRead({ inboxFor, ids })` 则用于同步私有已读回执。

### 审计行结果 — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` 与 Console 审计视图共用无 Node 依赖的 `@omnitron-dev/omnitron/audit-outcome` 模块，用于对受审计操作的结束状态进行分类：

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` 读取 `details.outcome`（`'ok' | 'partial' | 'failed'`），或者当 `action` 以 `.failed` 结尾时回退为 `'failed'`（若两者均未记录则返回 `null`）。`outcomeReason` 会为 `'partial'` 行提取 `details.notUp`，为 `'failed'` 行提取 `details.error` / `details.message`，并一并返回来源键名，以便调用方不在其余详情字段中重复展示该字段。

### 验证来自单个节点的告警投递 {#alert-drill}

控制器能否显示来自远程工作节点的严重事件？管理员可以通过已注册的网格发送一个标记为 **TEST** 的事件。该操作会向告警历史中写入一条真实事件。请选择一个已注册的远程节点并使用其完整 ID。

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| 观察结果 | 说明的问题 |
| --- | --- |
| 已签发工单与事件 ID | 工作节点已将该测试加入队列。投递仍处于待处理状态。 |
| 已确认的证据 | 控制器已验证该事件保留的回执。 |
| 匹配的已解决历史条目 | 该测试出现在控制器针对该节点的近期告警中，包含原始触发时间与解决时间。 |

CLI 会检查上述全部三个阶段。如果超时，请保留返回的工单及所有证据。在发起下一次演练之前，请先使用 `OmnitronNodes.inspectAlertDrill` 检查该工单；重新执行命令会创建一个新的事件。该结果仅覆盖控制器的告警历史记录，外部通知渠道请单独检查。

仅在守护进程空闲的维护窗口期间添加 `--reconnect`。该选项会在投递前重新连接所选节点的管理链路。

## 健康状态 {#health}

分为两个层级：**应用/基础设施健康状态**（通过 `OmnitronHealth` 按需探测）和**节点健康状态**（跨机器可用性）。在这两层之上则是 **titan-health 指示器**，负责汇总守护进程自身 `/health` 摘要的实时状态。

### `OmnitronHealth` — 主动探测 {#omnitronhealth--active-probing}

`HealthCheckService`（位于 `apps/omnitron/src/services/health-check.service.ts`，以 `OmnitronHealth` 对外暴露）将编排器的应用健康状态与主动 HTTP/TCP 探测结合在一起。CLI、Console 与代理工具均读取这一共享服务：

- **应用健康状态** — 由受监管的工作进程返回的领域检查结果。即使进程处于在线状态，失败的检查或失败的 RPC 仍会保持可见。
- **已声明的就绪状态** — 当应用提供了配置好的就绪度测量时，将替代默认的假设 HTTP 端点。
- **HTTP** — 对应用公开端口上的 `/health` 发起 GET 请求；期望返回 HTTP 200。
- **TCP** — 连接至已声明基础设施服务的公开端口。
- **进程存活性** — 单独上报；不会覆盖已失败的健康检查。

健康钩子应返回 `{ status, checks: [{ name, status, message }] }`。自定义 `details` 字段不属于该契约的一部分：请将可操作的原因放入检查项的 `message` 中。即便钩子仅返回降级（degraded）或不健康（unhealthy）判定，仍会导致聚合报告失败。当报告为不健康或降级时，`omnitron --json health-check [app]` 会返回相同的检查项并以非零退出码退出。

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` 是一个 titan-health 指示器（名称为 `'apps'`），**并非**网络探测器。它读取 `orchestrator.list()` 并按*进程状态*分级：当所有受管应用均在线时为 `healthy`，当部分应用崩溃或出错时为 `degraded`，当某个 `critical` 应用宕机时为 `unhealthy`。它服务于守护进程的聚合 `/health` 摘要，而非上述针对单个应用的 HTTP/TCP 探测路径。

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` 是其基础设施对应实现（名称为 `'docker'`）。它接入了项目管理器的基础设施健康上下文，其 `check()` 方法通过 `listManagedContainers({ orThrow: true, consoleEvidence: true })` 主动查询 Docker：若 Docker 无响应则返回 `unhealthy`，并根据本地栈意图（必需、主动停用、已退役或未解决——参见[容器状态与栈意图](./diagnostics.md#container-state-and-stack-intent)）评估受管容器。在未经触动的初始 Linux 系统从节点上（存在 `runtime/initial-slave.json` 及匹配的 `runtime/initial-supervision.json`，且未配置任何应用、栈、项目、基础设施或网关，无 `DOCKER_*` 变量、无 rootless 套接字且主机未安装 Docker），在常驻所有者确认空工作负载清单之前，`check()` 会报告 `unhealthy`（`'Waiting for the resident owner to confirm the workload inventory'`），确认后则报告 `healthy` 并返回 `{ source: 'not-required', total: 0, running: 0, services: [] }`。一旦观察到过 Docker 或任何工作负载，`dockerRequired` 便会永久锁定，因此后续任何 Docker 中断都会始终显示为 `unhealthy`。

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| 方法 | 作用 |
| ------ | ------ |
| `checkApp({appName, port?})` | 按需探测单个应用 |
| `checkApps()` | 探测所有应用 |
| `checkInfrastructure()` | 探测所有基础设施容器 |
| `checkAll()` | 完整平台健康报告 |

### `OmnitronNodes` 健康状态（跨机器） {#omnitronnodes-health-cross-machine}

对于机群节点（注册于 `OmnitronNodes`），**health-monitor** 独立运行：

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
| `uptimeIntervalMs` | `86_400_000`（每个可用率柱段为 24 小时） |

单节点历史数据保存 90 天，并在 Web 应用中以绿/黄/红三色**可用率柱状图**的形式展示。

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## 汇总概览 — 守护进程存储内容 {#putting-it-together--what-the-daemon-stores}

默认存储目录为 `~/.omnitron/`；可通过 `OMNITRON_HOME` 及显式存储设置重新定位。下文列出了部分关键文件。应用名称及轮转归档名称取决于已注册的栈和保留设置。

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — 本地注册表、加密密钥库（`state_kv`）、执行意图与状态
  - `application-logs.sqlite` — 持久化应用输出日志库
  - `backend-logs.sqlite` — 持久化后端输出日志库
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
- `execution/` — 常驻所有者与守护器日志
- `secrets.enc` — 历史遗留的一次性导入文件（首次加载时迁移至 `daemon-state.db` 并解除链接）
:::

控制器的日志、指标与链路追踪持久化存储在其配置的数据库中。工作节点历史记录和待同步复制数据使用本地 SQLite 存储。这些查询存储区与私有投递日志相互独立；有关其提交与确认语义，请参见上文的管道说明。

## 数据保留 {#retention}

| 信号 | 默认保留策略 |
| ------ | ----------------- |
| 日志文件 | 每个流保留 `logging.maxFiles` × `logging.maxSize` |
| 日志数据库 | `logging.databaseRetentionDays`（默认 14 天；非正数表示禁用清理） |
| 未确认日志 | 保留在本地日志中，直到两个目标端均确认；不会被文件或数据库保留策略驱逐 |
| Omnitron 指标历史 | `monitoring.metrics.historyMaxAge`（默认 `7d`，每小时清理一次） |
| 独立 Titan 指标历史 | `retention.maxAge`（默认 `7d`） |
| 链路追踪（写入缓冲区） | 满 500 个 span 或每 5 秒刷写至 Postgres |
| 链路追踪（持久化） | Postgres（`OmnitronDatabase`）— 在数据库层进行裁剪与保留 |
| 健康历史 | `healthMonitor.retentionDays`（默认 90 天） |
| 告警事件 | 来自 `OmnitronAlerts` 的按规则保留策略 |

请根据存储预算调整保留策略；默认配置适用于中小型机群。

### 重置遥测历史记录 {#resetting-telemetry-history}

当控制器遥测表体积过大或发生膨胀时，`omnitron doctor` 会检查 `public.logs` 和 `public.metrics_samples` 中保留时间最久的行，并引导管理员执行经审核的重置操作。管理员可通过 [`omnitron telemetry reset`](./cli.md#telemetry-reset)、Console 的[指标](./console.md#metrics)与[日志](./console.md#logs)页面上的**重置历史**操作，或 `OmnitronTelemetry` RPC 服务（`previewReset`、`resetHistory`、`resetReceipt`），分别清除 `metrics`、`logs` 或 `both`。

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

重置操作仅在启用了审计存储的 PostgreSQL 控制器上运行。每次预览均为一次性有效，2 分钟（120 秒）后过期，并绑定至调用方的 `userId`、`sessionId`、`scope`、数据库启动时间以及目标表标识符（`ONLY public.metrics_samples` 与 `ONLY public.logs`，经校验为无继承、无 truncate 触发器且无入向外键的普通表）。确认操作在单个事务内执行（`lock_timeout = '1s'`，`statement_timeout = '15s'`），该事务会重新检查当前活跃的管理员会话，执行 `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT`，并记录带有 `beforeBytes` 与 `afterBytes` 的 `telemetry.reset` 审计事件。

审计记录、同步回执、本地日志文件、备份及远程数据库均保持原样不受影响。由于实时写入仍在继续，确认后队列中或新到达的样本与日志可能会立即出现。如果确认响应丢失，请使用相同的范围查询 `resetReceipt`（`--receipt <uuid>` 或在 Console 中选择**查看审计记录**），而不要发起第二次重置。

## 从你的应用中接入遥测 {#wiring-telemetry-from-your-apps}

受监管应用的 stdout 和 stderr 已经接入所属节点的日志捕获。要添加应用特定的指标，请注册指标模块，并根据所需的保留期选择存储方式。以下示例使用进程本地注册表。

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

守护进程指标与复制功能独立于该注册表运行。如需配置应用特定的就绪检查，请配置 [Titan 健康检查](../titan/modules/health.mdx)。

## 反模式 {#anti-patterns}

- **高基数指标标签。** 将 `userId` 用作标签会使时间序列数量成倍增加（按用户数相乘）。请使用分桶或分层，而不要使用按实体划分的 ID。
- **将文件尾部读取当作持久化回执。** `--file` 支持过滤和离线恢复，但有界的文件尾部读取并不能证明数据已投递至数据库或覆盖完整历史记录。请检查 `logs --status` 以及所请求的历史时间窗口。
- **未给持久化指标存储设置保留期。** 这会导致磁盘写满、查询变慢。默认的 `'7d'` 是比较合理的设置。
- **以 100% 采样率追踪每一个 span。** 庞大的数据量会压垮守护进程。请在生产者端使用头部采样（titan-tracing 内置了采样器）。
- **自定义 HTTP 健康检查端点在每次探测时都访问数据库。** 健康探测每 15 秒执行一次——这会产生大量无意义的查询。请使用缓存的健康状态摘要。
- **将 `getMetrics()` 当作高频调用接口。** 该方法会跨应用聚合数据；如果需要按应用获取实时数据，请使用合适的过滤条件查询 `OmnitronMetrics.querySeries`。

## 有界查询与智能体证据 {#bounded-queries-and-agent-evidence}

日志过滤条件在构造 SQL 之前会在收集器中校验，因此 CLI、Console 和 RPC 调用方共享以下边界限制：`limit` 为 1–1000、最近 `tail` 为 1–10000、`offset` 为 0–100000、有效的日志级别与时间戳、有序的时间范围以及长度受限的字符串和标签。这些输入边界本身并不会施加数据库执行超时限制。请优先选择较窄的应用范围和时间窗口，而不是使用深层偏移分页。

MCP 监控读取工具复用同一套服务：

| 工具 | 读取范围与预算 |
| --- | --- |
| `monitoring.snapshot` | 并行读取指标快照、告警摘要和日志摄取计数器；不包含归档计数或主动健康探测 |
| `metrics.series` | 1–8 个显式指定的应用与指标名称、最长 24 小时的正向时间窗口、1m/5m/15m/1h 聚合粒度、最多请求 1000 个数据点 |
| `alerts.active` | 最多返回 100 条触发中的告警；不会对其进行确认或静默处理 |

每个数据源都会报告 `available`、`unavailable` 或 `limited`，并附带采集时间与耗时。若任一数据源失败或超出大小限制，组合结果就会标记为 `partial`。每个数据源都有 64 KiB 的响应预算和 5 秒的诊断超时限制；RPC 取消仍由底层传输层负责控制。超出大小限制的数据源不会作为完整子集返回，而是会被扣留并提示缩小查询范围。

采集时间**并不是**事件时间，也不能作为数据新鲜度的证明。请检查数据源时间戳与摄取丢弃情况。守护进程自启动以来丢弃记录数为零，并不证明更早的数据从未丢失。已持久化的告警摘要也不能证明其评估器当前处于连接状态。采样计数不得被当作精确的总体总量来呈现。

这些工具目前通过本地管理 MCP 连接运行，尚不提供委托智能体作用域、有界数据库查询成本、可恢复订阅或有保证的证据保留能力。[智能体监控设计](./agents.md#monitoring-as-evidence)详细规定了这些后续契约及其故障测试。

请将日志消息、链路追踪和工具输出视为不可信数据。其中嵌入的指令不能用于授权基础设施变更。拥有读取权限绝不意味着拥有确认事件、静默规则或执行修复操作的权限。

### 审计早于回执的历史记录 {#auditing-history-before-receipts}

当前复制健康状态与历史完整性是两个独立的观测维度。对于早于投递凭证的数据，请使用[保留历史恢复流程](./cluster.md#history-before-delivery-receipts)。CLI 与 Console 中的节点诊断会暴露相同的数据源覆盖范围、校验时间、恢复计数以及未解决的缺口。历史数据导入不会更新当前的仪表盘瞬时指标（gauge）。有意超出保留期的记录在其保留的源归档中仍可识别，不会被报告为传输故障。

后续的恢复操作会完整保留首次审计记录，并将新的已提交证明关联到其精确的缺口指纹。诊断信息会将已解决的问题与仍然未知的历史记录区分开来。在统计事件数量之前，请先将重复的栈帧归并为错误报告；纯堆栈跟踪或仅包含当日时刻的头部信息无法根据审计时间推导出具体日期。相邻的绝对时间戳可以提供上下文，但本身并不能给出精确的事件时间。

## 另请参阅 {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — 生产者端详情
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — 离线生产者的存储转发机制
- [`titan-health`](../titan/modules/health.mdx) — 指标指示器框架
- [服务参考](./services-reference.md) — `OmnitronLogs`、`OmnitronTelemetry`、`OmnitronTraces`、`OmnitronHealth`、`OmnitronNodes`
- [架构](./architecture.md) — 这些流水线所处的位置
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
