---
id: "zh/omnitron/diagnostics"
slug: "/zh/docs/omnitron/diagnostics"
title: "运维诊断"
description: "解读诊断发现、追踪其证据并在 CLI 或 Console 中验证恢复情况。"
locale: "zh"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "59724bdd14c9901b"
---

# 运维诊断 {#operational-diagnostics}

诊断必须明确说明故障原因、观测到的现象以及恢复服务的措施。Omnitron 在命令、运行时健康状况和通知适配器中使用相同的诊断结果契约。捕获到故障并不意味着已经恢复，消息代理接收了消息也不意味着人员已经收到通知。

`doctor` 会检查完整的内部数据库模式，包括 Titan 的 `metrics_samples` 表。常规测试类型检查会验证必需的表列表是否同时覆盖继承的模块表以及 Omnitron 自身的表。缺失指标表属于数据库诊断发现，而不是健康的空图表。

## 排查故障 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` 会按需检查已挂载的主机卷（按套接字指纹、设备和文件系统 ID 分组，并标记 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 和 `infra.health-probe`），而 `--compare-volumes <file>` 会对比已保存的卷快照（`infra.volume-comparison`）。

Console 的节点诊断会显示与 CLI 相同的健康指标。`runtime-diagnostics` 指标会保留未解决的运行时故障。展开**证据与恢复**可查看原因、出现次数及后续步骤；日志链接会保留所选节点。切换节点会立即清除上一个节点的读数。在所选节点响应之前，对话框会显示加载状态，且较早的请求不会覆盖较新的检查结果。

| 故障边界 | 证据与响应 |
| --- | --- |
| 应用进程 | Titan 对运维错误进行分类并控制关停；Omnitron 监督进程状态并捕获日志 |
| 守护进程 | 未处理的 rejection、未捕获的异常及启动失败会生成经过脱敏的结构化诊断信息 |
| 计划任务 | 会话清理、指标采集、告警评估、集群心跳、日志轮转与复制在成功运行前会保留故障状态 |
| 启动依赖项 | 失败的迁移、缺失的调度器注册、遥测、链路追踪及领导者选举在健康状况中保持可见 |
| 数据库 | 查询拒绝、嵌套原因、驱动错误码、事务/回滚失败及迁移完整性仍可清晰区分 |
| 事件观察者 | 异步常规与通配符故障会传递至调用方；通知生命周期观察者故障会降低健康度，但不会重发已投递的消息 |
| 告警投递 | 现有告警发件箱会保留待处理的状态转换并记录投递失败，包括消费者缺失的情况 |
| 通知传输 | 诊断适配器会区分已入队、重复、消费者不可用以及发布失败 |

运行时健康状况是当前守护进程的有界投影，而非第二个持久化事件存储。它最多保留 100 个活跃诊断代码并统计重复次数。守护进程日志才是持久化记录。被淘汰的记录会报告为投影覆盖丢失；重启会清除进程本地状态，但不会清除日志。未处理的故障不会自动宣告为已恢复。周期性任务仅在下一次成功执行后才会清除自身的诊断发现。

紧急 stderr 边界使用原生同步写入。当所有者正在报告另一项故障时，磁盘已满、管道已关闭或描述符不可写不会触发未处理的流错误而导致所有者终止。即使原始诊断发现已解决，失败的写入仍会在 `runtime-diagnostics` 健康状况中保留其计数、最后一次错误和时间戳。这些记录保留在有界内存中；存储不可用意味着它们不会被持久化记录。下一次成功的输出尝试会清除当前的输出错误，而失败计数仍会保留。Titan 日志接收器健康状况和持久化日志记录会报告各自的异步故障和提交确认；接受日志调用并不证明其已持久化。

进程监控器仅观测异常，而不会替代 Titan 的关停策略。致命异常不会因为被记录到日志就变得安全。健康状态同样不能证明应用的正确性：请注册领域健康检查并监控其覆盖率。没有运行时指标的旧版守护进程在 `doctor` 中会显示为未检查覆盖。

## 存在故障磁盘的运行中主机 {#host-storage-health}

*自 Omnitron 0.4.15 起可用。*

服务器在双盘镜像失去其中一侧后仍可继续响应请求。剩余磁盘可以提供读写服务，但若再次发生故障则可能导致阵列离线。可用空间图表或成功的应用健康检查无法告知您数据还剩多少份副本。

每个 Linux 守护进程都会在监控周期内读取自身的内核存储清单。内置的 **Linux 存储降级**规则会在首次确认故障时触发一条严重告警。对于 RAID1 镜像，同一次事件中可能会出现以下三种观测结果。

| 内核观测结果 | 运维解读 |
| --- | --- |
| `md0` 报告 `degraded=1` 且两个成员中仅有一个处于同步状态 | 镜像已失去冗余。 |
| `nvme1` 报告 `state=dead` | Linux 已无法再使用该控制器。 |
| `nvme1n1` 报告 `sectors=0` | 该命名空间当前未暴露可用容量。 |

打开**告警**以确定上报节点。拥有系统读取权限时，**检查存储**可直接跳转至该主机的**存储**选项卡。通过经过身份验证的网格网络运行 `omnitron --json system --node <node-id>` 可获取相同数据。内核故障会指明受影响的设备，硬件技术人员可利用这些观测结果区分故障硬盘与插槽、控制器或电源问题。

重复采样会更新同一个事件。节点断开连接、设备不可读或镜像仍在重建均无法确认恢复。一旦守护进程观测到受影响设备或其关联镜像恢复正常，便会记录已解决的状态转换。发起事件的守护进程会通过其配置的告警接收器投递严重状态转换。当节点同步时，控制器会显示该事件。请先更新控制器，然后再更新受监控节点。旧版守护进程可能只报告可用空间而不报告硬件健康状况。

## 进程、健康状况与启动前置条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 和 Console 会将进程生命周期与应用健康状况分开展示。**运行中**表示观测到预期进程在线，但并不证明其领域检查已通过。**健康**、**健康警告**、**不健康**和**健康状态未知**用于描述这些检查结果。刻意停止的应用其健康状态为**未运行**，而非虚构一个探测失败。

堆栈详情会保留应用、物理节点以及失败或警告的检查项。健康的副本不会掩盖另一个节点上未观测到的副本。缺失的测量值以及失败的所有者/节点读取仍保持未知状态。并发的本地堆栈读取器共享同一次所有者观测，在读取期间被替换的进程不能继承前一个进程的健康状态。CLI 和 Console 通过 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 和 `healthLabel` 使用相同的读数。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**启动前置条件**（`stack diagnose`）是一项独立的只读预检：它说明启动需要什么或会变更什么。它不会启动应用，也无法确立未来启动时的健康状况。

## 堆栈基础设施所有权 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 和 Console 的堆栈诊断会在检查推断服务之前先检查置备权限。对于 `controller` 和 `external` 基础设施所有权，**基础设施所有权**会说明由谁负责置备/迁移，而在实际检查端点可达性、凭据和数据库模式之前，**应用连接**会保持**未知**状态。节点不会为了使读数变绿而创建替代数据库或容器。冲突的基础设施声明或缺失的控制器源绑定会因配置原因阻断诊断。参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

## RPC 连接与复制 {#rpc-connection-and-replication}

运行 `omnitron node check <id>` 或打开 **Nodes → Diagnostics**（节点 → 诊断）。两者使用相同的连接读数。正在运行的应用、可通过 SSH 访问的机器以及正常工作的已认证 RPC 会话，三者是相互独立的观测结果。

堆栈和发布视图会报告 **Inventory observed**（已观测到清单）或 **Inventory unavailable**（清单不可用）。后者表示控制器无法读取应用归属关系，并不证明主机或传输链路离线。拓扑会将该节点保留为 **unknown**（未知），而 `stack status` 会将其清单报告为 **unobserved**（未观测）。请使用节点诊断来区分连接失败与进程所有者不可用；即使应用清单不可用，复制仍可能处于活跃状态。

| 观测结果 | 含义与后续步骤 |
| --- | --- |
| 直接连接 / 通过 SSH 连接（Connected directly / through SSH） | 近期存在 RPC 心跳且服务凭证已通过验证；请单独检查复制状态 |
| 正在打开 / 正在认证（Opening / authenticating） | 正在建立连接 |
| 已断开 / 正在重试（Disconnected / retrying） | 查看传输错误、清理错误、下次重试时间和重试次数 |
| 心跳过期（Stale heartbeat） | 当前可达性未知；较早之前的成功 ping 不能代表当前健康状态 |
| 正在追赶（Catching up） | 投递处于活跃状态，但最旧待处理条目的存留时间至少已达 60 秒 |
| 投递活跃，队列年龄不可用（Delivery active, age unavailable） | 旧版本节点会上报确认回执，但无法证明队列年龄；请升级该节点以验证延迟 |
| 复制落后（Replication behind） | 仍有条目在等待处理，且已连续 60 秒未收到确认回执 |
| 复制失败（Replication failing） | 检查上报的读取、摄取或确认错误；队列中的条目仍处于待处理状态 |
| 复制状态未知（Replication unknown） | 没有近期的已认证连接或最新的复制读数可用 |

主节点通常每 15 秒拉取一次。**已同步（In sync）** 表示队列为空。**保持同步（Keeping up）** 需要同时满足两个条件：近期有确认回执，且最旧待处理条目的存留时间低于 60 秒。仅凭新的确认回执无法证明这一点：大量积压的旧数据仍可能处于追赶状态。缺乏队列年龄证据的旧版本节点会显示为**投递活跃，队列年龄不可用（delivery active, queue age unavailable）**，而不会显示为绿色的已同步状态。诊断详情包含 `oldestPendingAgeMs`、节点本地的 `lastSyncAgeMs`（用于避免时钟偏移影响），以及包含空闲时间在内的 60 秒滚动窗口上的 `deliveryRatePerSecond`。只有新确认的行才会计入统计；重复确认不会刷新进度。数据库读取失败会向上传播为不可用，而绝不会报告为空队列。从节点的旧版 `connected` 字段代表其可选的推送通道，并不能作为主节点驱动复制的依据。失败的状态请求会显示为 **不可用（unavailable）**，并附带原因。

可选的遥测中继拥有各自明确的观测结果，CLI 和 Console 均通过 `@omnitron-dev/omnitron/relay-reading` 中的 `relayReading(data)` 以相同方式进行解析。使用本地数据库聚合器的控制器会报告 **local database**（本地数据库），而无需远程传输。已停止的中继、缺失的目标端、传输失败或丢弃的条目均保持可见。工作节点会报告 **not applicable**（不适用），因为它们的日志和指标使用持久化的复制发件箱；请检查上文所述的确认回执证据。这是节点返回的显式答复，绝非根据缺失服务错误做出的推断。不包含此契约的旧版本节点、认证失败以及读取失败均保持为 **unavailable**（不可用）并附带原因，不会伪造零丢失计数器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 断开连接事件和心跳失败会触发重连，退避时间从 5 秒到 2 分钟不等。对等端与 SSH 隧道的清理操作独立运行，并共享 5 秒的总截止时间，因此卡住的关闭流程不会导致重试机制失效。替换连接会重新进行身份验证。只有在该对等端接受服务凭证后，`authenticated` 才会变为 true，并在断开连接时重置。来自旧对等端的响应无法覆盖其状态或确认新工作。RPC 操作不会隐式重放；只有明确标记为可重试且幂等的操作才会启用重试。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 和 `lastPullAt`。这些时间戳描述的是观测到的情况，而非轮询间隔内的状态保证。Console 每 5 秒刷新一次打开的诊断对话框，并在对话框处于隐藏或繁忙状态时暂停请求。

## 经典服务与已完成工作 {#classic-services-and-completed-work}

通过 `script` 启动的应用需要在其 ecosystem 配置项中声明 `readiness`。若未声明，它们将保持 `degraded` 状态并附带 `readiness_not_configured`：仅 `online` 并不足以表明已就绪。原生引导应用使用 `hooks.onHealthCheck`；可选的 HTTP 探针可作为该判定结果的补充。

```typescript
{
  name: 'service',
  script: './service.mjs',
  readiness: {
    intervalMs: 5_000,
    timeoutMs: 3_000,
    probes: [{
      name: 'service HTTP', type: 'http',
      url: 'http://127.0.0.1:4720/health',
      expect: { status: 'ok', revision: expectedRevision },
    }],
  },
}
```

HTTP 探针要求返回预期状态码（默认为 200），拒绝重定向，并可选择精确匹配顶层 JSON 字段。这用于检查已声明的契约，而非覆盖所有业务操作。对于前端应用，请使用 `/` 且不配置 `expect`；对于服务端应用，请使用业务域字段。响应大小限制为 64 KiB；诊断信息绝不包含响应体或 URL 查询字符串。URL 中的凭证会被拒绝。

对于经典后台工作进程，请声明一个 `heartbeat` 探针：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

请在**实际完成工作之后**进行上报，而不要依赖独立于该工作的定时器：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失败时应发布 `unhealthy` 状态，并附带具名的失败检查项和恢复提示。初始的 `degraded` 报告可以说明首个周期仍在等待中。请 await 每次写入；该辅助函数会以原子方式替换一个权限为 0600 的文件。在监管器外部未配置报告路径时，该操作为空操作（no-op）。系统不会自动生成健康心跳。设置新鲜度上限时应覆盖实际工作耗时及其正常空闲间隔；缺失、过期、格式错误或时间戳超前于当前时间的报告都会导致就绪检查失败。

Omnitron 会在每次经典启动时向进程传入 `OMNITRON_HEALTH_FILE`（基于应用的 `cwd` 解析）和全新的 `OMNITRON_RUN_ID`。包装脚本必须继承这些环境变量。来自更早一次启动的报告将被拒绝。其他语言也可以原子方式发布相同的 UTF-8 JSON 契约：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 为完成时的毫秒级 Unix 时间戳；请使用实际时间，不要使用此示例值。报告接受 1–32 个具名检查项，且大小不超过 64 KiB。符号链接和特殊文件会被拒绝。通过的检查项无法掩盖整体失败结果。引导式工作进程使用 Titan 的健康钩子，而不使用心跳文件。

度量检查由健康状态读取方按需驱动。并发读取会共享同一探针；结果会缓存 `intervalMs` 时长（默认为 5 秒）。配置变更或重新启动会使该缓存失效。状态转换会产生 `application.readiness.changed` 守护进程日志事件。CLI 的 `health` 命令、声明的 `health-check` 探针以及 Console 均使用这些相同的度量结果。添加心跳声明后，请重启对应的工作进程以接收通道环境变量。

### 不可变发布版 {#immutable-releases}

运维人员无需修改已安装的发布版即可添加 HTTP 就绪检查。在节点的 `~/.omnitron/config.json` 中，`applicationReadiness` 将精确的限定应用名称映射到相同的探针契约。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

请将该字段合并到现有的守护进程配置中，不要覆盖其他设置。受控重启守护进程后即可生效。通配符和心跳注入均会被拒绝。这是应用未声明就绪检查时的回退方案；应用自身声明的契约优先级更高。原生业务域健康检查始终会被保留。新的应用发布版应当声明自身的契约，从而在正常发布流程中移除此运维回退配置。

## 容器状态与堆栈意图 {#container-state-and-stack-intent}

Docker 指示器会读取 Docker 状态与本地堆栈注册表。已启用或正在运行的本地堆栈所属的容器为必需容器：若缺失或已停止，则健康检查失败。处于 unhealthy 或 starting 状态的健康检查仍会保持可见。已知已禁用本地堆栈中正常停止的容器会被报告为有意处于非活跃状态；其遗留的失败健康检查不会被视为当前故障。该机制绝不会启动、删除或重建容器。若某个已停止的容器未包含在其活跃堆栈的**当前协调器清单（current reconciler inventory）**中，它将被报告为已退役（retired）。仅凭匹配的堆栈名称无法证明其已退役。仍在运行的已退役容器仍会作为警告处理，而缺失的必需容器仍会导致检查失败。

未知归属关系属于警告信息，并不代表该容器是多余的。未加载的配置、未注册的堆栈以及失败的期望状态读取均会明确呈现。在更改意图之前，请先检查项目配置、堆栈启动过程以及容器日志。即使缓存的协调器状态声称已就绪，只要 Docker 不可用，该指示器仍会判定为失败。所有同时发生的失败原因都会被保留。

## 业务域就绪状态 {#domain-readiness}

进程状态与就绪状态回答的是不同的问题。`online` 表示受监管的进程正在运行。即使工作进程的事件循环运转正常，它仍可能无法提交数据或完成其业务操作。

在引导逻辑中实现 `hooks.onHealthCheck(app)` 并返回公开的 `AppHealthAnswer` 契约：

```typescript
import type { AppHealthAnswer } from '@omnitron-dev/omnitron';

const report: AppHealthAnswer = {
  status: 'unhealthy',
  checks: [{
    name: 'ingestion',
    status: 'fail',
    message: 'source_stale: no committed observations in the required window. Check collector errors and queue write capacity.',
  }],
};
```

请指明失败的依赖项或数据流。包含稳定的错误码、观测到的状况、对服务的影响以及下一步有效的排查操作。将这些信息通过 `checks[].message` 返回；私有的 `details` 对象不会作为诊断检查项进行转发。守护进程会为其加上应用/进程名称前缀，并将相同消息传递到 `omnitron health <app>` 和 Console 的应用健康视图中。

- 探测实际完成的工作和新鲜度，而不仅仅是连通性。Redis 可能在响应 `PING` 的同时因 OOM 拒绝写入；采集器也可能接收了事件却未提交任何一条。
- 覆盖每一个必需的数据流。缺失的结果、过期的周期以及无法解析的答复绝不能通过空列表或默认状态被判定为健康。
- 在适配旧版健康状态格式时，应保留工作进程的失败判定。不要因为适配器无法识别原因而将其提升为健康状态。
- 使用 Titan 的结构化日志记录器记录失败与恢复转换。包含资源标识与证据信息，抑制未发生变化的健康轮询日志，并避免输出密钥和原始请求载荷。
- 仅在所需工作成功后才恢复健康状态。重新连接数据源可能会使数据窗口在数分钟内处于不完整状态；在窗口可用之前，请保留该说明。不要抹除失败证据或编造缺失数据。

如需将已完成的业务域检查汇总为单个 `AppHealthAnswer` 且不重复执行探针（同时保留可容忍的非关键失败），请使用从 `@omnitron-dev/omnitron/health` 导出的 `aggregateAppHealth(checks, { running, nonCritical })`。

如需在启动期间验证必需的 PostgreSQL 表、列和外键，同时避免引入 Omnitron 守护进程运行时，请从 `@omnitron-dev/omnitron/readiness`（重新导出自 `@omnitron-dev/titan-database/readiness`）导入独立的模式检查器：

```typescript
import {
  requirePostgresSchema,
  requiredColumn,
  nullableColumn,
  SchemaReadinessError,
  type PostgresSchemaRequirement,
} from '@omnitron-dev/omnitron/readiness';

type Pool = Parameters<typeof requirePostgresSchema>[0];

const schema: PostgresSchemaRequirement = {
  name: 'orders-service',
  tables: {
    orders: {
      columns: {
        id: requiredColumn('uuid'),
        settled_at: nullableColumn('timestamptz'),
      },
    },
  },
};

export async function assertSchema(pool: Pool) {
  try {
    await requirePostgresSchema(pool, schema);
  } catch (err) {
    if (err instanceof SchemaReadinessError) throw err;
    throw err;
  }
}
```

对于已注册的实验，请将诊断适配器放置在不可变的工作进程制品之外。在激活前后验证已固定的制品，并仅重启受影响的工作进程。运维恢复操作绝不能在现有实验标识下静默创建新的实现。

## 使用相同的健康契约监管维护任务 {#supervise-maintenance-with-the-same-health-contract}

当基础设施维护任务需要独立生命周期时，将其声明为生态应用。使用 Titan Scheduler 管理执行间隔、重叠防护与关闭流程。通过 `onHealthCheck` 返回具名检查，使 CLI 与 Console 报告一致的策略、上次完成的尝试、依赖容量及恢复操作。仅调度器触发（tick）本身并不能证明其操作已成功。

对于持久化流管道，安全的清理策略需要同时满足时间边界以及所有消费者组的确认。将消费者组位置与待处理条目的检查和删除操作以原子方式执行；由先前观测计算出的边界可能已经过期。当所需的日志消费者缺失时拒绝执行清理。限制每个周期的工作量，并在响应丢失后通过重新计算边界来重试。将可复用的维护组件默认设置为观测模式；将主动删除作为显式的部署策略。

当正常写入被拒绝时，容量恢复必须仍然可行。例如，当 Redis 因 OOM 拒绝整个写入请求时，附带在 `XADD` 上的内联流裁剪无法释放内存。应在该实际故障场景下测试独立清理逻辑，同时覆盖待处理条目、未读积压、多个消费者，以及观测与执行之间新创建消费者的情形。容量指示器必须读取写入预算，并在有效工作恢复之前保留该故障状态。

记录状态转换和有界工作摘要，而不是每一次成功的轮询。将仅观测模式和受阻的清理显示为就绪降级，并附带数据被保留的原因。当变更运维策略不得改变实验已注册的实现时，应将维护逻辑与不可变应用制品分开。同时记录生产者自身的保留限制；维护保护机制无法提供比整条管道更强的保证。

## 统一的传输无关契约 {#one-transport-independent-contract}

从 `@omnitron-dev/omnitron/diagnostics` 导入，或在独立的 Titan 应用中从 `@omnitron-dev/titan/diagnostics` 导入。

- `DiagnosticFinding`：稳定的 `id`、严重级别、标题、证据和可选的补救措施。
- `DiagnosticEvent`：包含诊断发现以及 `eventId`、时间戳、来源、触发/已解决状态，以及可选的关联或资源标识符。
- `DiagnosticSink.deliver(event)`：返回已入队/重复回执，或拒绝。
- `describeError`：有界且防循环引用的嵌套原因格式化工具，支持 `AggregateError` 和数据库驱动错误码。`describeError(error, 0, sensitiveValues)` 还会在截断消息或嵌套原因之前对传入的凭据值进行脱敏；当子进程错误可能将凭据作为位置参数包含在内时，请使用该方法。
- `sanitizeDiagnostic`：在投递前校验契约、按白名单过滤字段、对常见凭据格式进行脱敏并限制文本与证据的大小。

仅发送运维事实。凭据脱敏是一道防线，而不是允许包含请求体、个人数据、SQL 字面量或任意元数据的理由。适配器不会转发原始堆栈、请求头和载荷对象。

## 可选的 Titan 通知适配器 {#optional-titan-notification-adapter}

针对特定消息工具的集成被有意分离。通用桥接器使用已配置的 `titan-notifications` 传输及其队列、重试策略和死信队列（DLQ）。它不会创建相互竞争的投递引擎，在显式接入并调用之前也不会发送任何内容。

```typescript
import { NotificationsModule } from '@omnitron-dev/titan-notifications';
import {
  DiagnosticNotificationsModule, DIAGNOSTIC_NOTIFICATION_SINK,
} from '@omnitron-dev/titan-notifications/diagnostics';

const diagnosticsModule = DiagnosticNotificationsModule.forRoot({
  notifications: NotificationsModule.forRoot({ redis: process.env.REDIS_URL! }),
  channel: 'diagnostics.operational',
});
// Import diagnosticsModule in your Titan module and inject
// DIAGNOSTIC_NOTIFICATION_SINK where diagnostics are published.
```

在发布之前先注册消费者。消息使用 `operational.diagnostic` 类型和 `schemaVersion: 1` 元数据。默认通道为 `diagnostics.operational`；critical/error 事件会请求 urgent/high 优先级。去重机制使用事件标识和状态转换，传输去重窗口为 24 小时。跨重试时应复用相同的标识。超出该窗口的投递可能会重复，接收方必须保持幂等。已入队回执仅确认消息代理已接收。后续投递取决于消费者确认、重试以及 DLQ 处理；本机制不承诺端到端的精确一次保证。

`DiagnosticDeliveryError` 表示没有消费者或发布未被确认。即使其他流已接受该消息，只要有一个流失败，整个扇出就会被拒绝。使用相同的事件标识进行重试：已确认的流会对重试进行去重，而失败的流可以接收它。Redis 故障和无效确认绝不会被计为重复。传输层错误原因会连同凭据脱敏一并保留，包括在发布过程中同时失败的错误观测器。这使得现有的持久化生产者能够保留其待处理记录，直到所有匹配的流都确认该事件。

显式去重键通过百分号编码保留标点符号。升级时，此前因下划线替换而被修改的键会开启一个新的消息代理去重窗口。消费者的幂等性必须覆盖跨越该部署边界的重试。

## 连接现有的 Omnitron 告警发件箱 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 将 `monitoring.alertSink` 的载荷转换为共享契约。从配置为告警接收端的暴露方法中调用它。它会在重试间保留稳定的标识，并为触发与已解决状态生成独立的事件标识。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

告警发件箱当前会将严重告警状态转换投递到已配置的接收端。该适配器不会自动转发所有日志行或运行时诊断发现。其时间戳记录的是适配器接收到事件的时间；原始告警标识仍可用于关联。消息路由、凭据、接收人策略及告警升级由消费者自行另行添加。

## 故障注入检查清单 {#failure-injection-checklist}

测试访问被拒绝、数据库不可达、回滚失败、缺少告警消费者、事件处理器被拒绝，以及每次瞬态故障后的恢复情况。检查原始原因、健康状态与退出码，然后验证重试不会重复执行已提交的效果。[迁移保证](migrations.md)描述了所有框架层所使用的事务与校验和边界。


## 存储耗尽与执行所有权 {#storage-exhaustion-and-execution-ownership}

后台状态写入失败会被常驻所有者立即观测到并保留。它不会变成未处理的 Promise 拒绝。所有者快照会报告待处理写入、失败写入计数以及当前的持久化错误；`execution.state-persistence` 会在 CLI 与 Console 健康检查中提供相同的诊断发现。后续成功的**完整**快照或清空操作可以恢复当前状态的持久性。在此之前，所有者的状态刷新操作会拒绝执行，且无法认证为正常关闭。

`log-sinks` 健康指示器报告后端目标故障与字节缺口。`execution.log-sinks` 报告常驻所有者的同等证据。当另一个目标已满时，健康的日志仍会继续接收记录。后续成功的写入不会抹除先前未确认或已丢弃的字节，且健康响应中不包含自定义传输错误文本。在声称历史记录完整之前，请先检查接收端容量和保留的日志。

仅凭零后端退出码不足以证明平台是有意关闭的。当所有者进程终止后，监控器在作为已停止状态退出之前，需要一份与其观测到的所有者 PID 和当前主机启动周期相匹配的 `clean:true` 回执。脏的、缺失的或过期的回执会让守护进程以对账原因保持阻塞状态；它绝不会在仍有存活应用进程的情况下启动另一个所有者。如果监控器自身的状态文件无法写入，其私有状态会在内存中保留该持久化失败。

在带有虚拟 `storageRoots` 的托管主节点上，`ControllerMetricsStorage` 通过在低于 `1/16` 预留水位线时延迟 PostgreSQL 指标写入（同时保持保留清理任务处于活动状态）并对重复的周期性仪表指标进行限流（`sampledOut` 与 `droppedSamples`；参见[虚拟主机预留保护](./observability.md#virtual-host-reserve-protection)），从而保护主机预留空间。由 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 支持的可信批处理调度器会在达到日志配额或槽位上限时抛出 `StorageJournalFullError`（`reason: 'limit' | 'storage'`），在 `TrustedJournal` 上暴露 `declineReady` 和 `recoverCommitted`，并通过 `bindStorageJob(...)` 句柄上的 `reconcile(id)` 对账中断的提交，而不会发起新的预留。
