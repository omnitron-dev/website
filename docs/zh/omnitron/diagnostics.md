---
id: "zh/omnitron/diagnostics"
slug: "/zh/docs/omnitron/diagnostics"
title: "运维诊断"
description: "解读诊断发现、追踪其证据并在 CLI 或 Console 中验证恢复情况。"
locale: "zh"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "761f281fdd0d671c"
---

# 运维诊断 {#operational-diagnostics}

诊断结果必须说明故障内容、观测到的现象以及能够恢复服务的措施。Omnitron 在命令、运行时健康状况和通知适配器中使用同一套诊断发现契约。捕获到故障并不意味着已经恢复，消息代理接收消息也不意味着人员已收到该消息。

`doctor` 会检查完整的内部数据库 Schema，包括 Titan 的 `metrics_samples` 表。常规测试的 typecheck 会验证所需表列表是否涵盖继承的模块表以及 Omnitron 自身的表。缺少指标表属于数据库诊断发现，而非正常的空图表。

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

`doctor --volumes-only` 会按需检查已挂载的主机卷（按套接字指纹、设备和文件系统 ID 分组，并标记 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 和 `infra.health-probe`），而 `--compare-volumes <file>` 会将当前状态与已保存的卷快照进行差异对比（`infra.volume-comparison`）。

Console 中的节点诊断显示与 CLI 相同的健康指标。`runtime-diagnostics` 指标会保留未解决的运行时故障。展开 **Evidence and recovery** 可查看原因、出现次数和后续步骤；日志链接会保留当前所选的节点。切换节点会立即清除上一个节点的读数。在所选节点返回响应之前，对话框会显示加载状态，且较旧的请求不会覆盖较新的检查结果。

| 故障边界 | 证据与响应 |
| --- | --- |
| 应用进程 | Titan 对运行错误进行分类并控制关停；Omnitron 监管进程状态并捕获日志 |
| 守护进程 | 未处理的 rejection、未捕获的异常以及启动失败会生成结构化且已脱敏的诊断信息 |
| 计划任务 | 会话清理、指标采集、告警评估、集群心跳、日志轮转与复制在成功运行之前会保留故障状态 |
| 启动依赖 | 失败的迁移、缺失的调度器注册、遥测、链路追踪和 Leader 选举会在健康状况中保持可见 |
| 数据库 | 查询拒绝、嵌套原因、驱动错误码、事务/回滚失败及迁移完整性均可清晰区分 |
| 事件观察者 | 异步常规及通配符观察者的故障会传递给调用方；通知生命周期观察者故障会降低健康状态，但不会重发已投递的消息 |
| 告警投递 | 现有的告警发件箱会保留待处理的变更并记录投递失败，包括无可用消费者的情况 |
| 通知传输 | 诊断适配器会区分已入队、重复、消费者不可用以及发布失败 |

运行时健康状态是当前守护进程的一个有界投影，而不是第二个持久化事件存储。它最多保留 100 个活跃诊断码并统计重复次数。守护进程日志才是持久化记录。被淘汰的记录会作为丢失的投影覆盖范围进行报告；重启会清除进程本地状态，但不会清除日志。未处理的故障不会自动宣告恢复。周期性任务仅在下一次成功执行后才会清除自身的诊断发现。

紧急 stderr 边界采用原生同步写入。磁盘已满、管道已关闭或不可写的文件描述符不会在报告其他故障时抛出未处理的流错误并导致属主进程终止。即使原始诊断发现已解决，写入失败的次数、最近一次错误和时间戳仍会保留在 `runtime-diagnostics` 健康状态中。这些记录保留在有界内存中；存储不可用意味着它们无法被持久化记录。下一次成功输出尝试会清除当前的输出错误，但失败计数会保留。Titan 日志接收器健康状态和持久化日志流水会各自报告其异步故障及提交确认；接受一次日志调用并不证明其已完成持久化。

进程监控器仅观测异常，不会替代 Titan 的关停策略。致命异常不会因为被记录到日志中就变得安全。健康状态同样不能证明应用的业务正确性：请注册领域健康检查并监控其覆盖率。不含运行时指标的旧版守护进程在 `doctor` 中会显示为未检查覆盖范围。

## 磁盘故障但仍在运行的主机 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

在双盘镜像失去其中一侧磁盘后，服务器仍可继续响应请求。剩余的磁盘可以处理读写操作，但若再发生一次故障就会导致整个阵列离线。可用空间图表或成功的应用健康检查无法告诉您数据还剩下几份副本。

每个 Linux 守护进程都会在监控周期内读取自身的内核存储清单。内置的 **Linux storage degraded** 规则会在首次确认故障时触发一条严重告警。对于 RAID1 镜像，以下三条观测信息可能出现在同一事件中。

| 内核观测信息 | 运维人员解读 |
| --- | --- |
| `md0` 报告 `degraded=1` 且两个成员中仅有一个处于同步状态 | 该镜像已失去冗余能力。 |
| `nvme1` 报告 `state=dead` | Linux 已无法再使用该控制器。 |
| `nvme1n1` 报告 `sectors=0` | 该命名空间当前没有暴露出可用容量。 |

打开 **Alerts** 以识别报告该告警的节点。若具备系统读取权限，点击 **Inspect storage** 可直接跳转到该主机的 **Storage** 标签页。也可以通过已认证的 mesh 网络运行 `omnitron --json system --node <node-id>` 获取相同的数据。内核故障会指明受影响的设备。硬件技术人员可以利用这些观测信息将硬盘故障与插槽、控制器或电源问题区分开来。

重复采样会更新同一个事件。节点断开连接、设备不可读或镜像仍在重建均无法确认恢复。一旦守护进程观测到受影响设备或其关联镜像恢复正常，便会记录一条已解决的状态变更。源守护进程会通过其配置的告警接收器投递严重状态变更。节点完成同步后，控制器会显示该事件。请先更新控制器，再更新受监控的节点。旧版守护进程可能仅报告可用空间，而不报告硬件健康状况。

## 进程、健康状态与启动前置条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 和 Console 会将进程生命周期与应用健康状态分开显示。**Running** 表示观测到预期进程已在线；但这并不证明其领域健康检查已通过。**Healthy**、**Health warning**、**Unhealthy** 和 **Health unknown** 用于描述这些检查的结果。刻意停止的应用会显示为 **Not running** 健康状态，而不是凭空捏造一个探测失败。

栈详情会保留所属应用、物理节点以及失败或告警状态的检查项。一个健康的副本无法掩盖另一节点上未被观测到的副本。缺失的指标读数以及失败的属主/节点读取结果会保持未知状态。并发的本地栈读取器会共享同一次属主观测结果，且在读取期间被替换的进程不能继承前一个进程的健康状态。CLI 和 Console 均通过来自 `@omnitron-dev/omnitron/stack-reading` 的 `stackHealthReading` 和 `healthLabel` 使用相同的读数逻辑。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（`stack diagnose`）是一项独立的只读预检：它说明启动操作需要什么条件或会带来什么变更。它不会启动应用，也无法确定未来启动后的健康状态。

## 栈基础设施归属 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 和 Console 的栈诊断会在检查推断出的服务之前先检查置备权限。对于 `controller` 和 `external` 基础设施归属模式，**Infrastructure ownership** 会说明由谁负责置备与迁移，而在实际验证端点可达性、凭据和 Schema 之前，**Application connections** 会保持为 **unknown**。节点不会为了使该读数变为绿色而创建替代数据库或容器。冲突的基础设施声明或缺失的控制器源绑定会以配置原因阻塞诊断。请参阅[基础设施归属](./infrastructure.md#infrastructure-ownership)。

## RPC 连接与复制 {#rpc-connection-and-replication}

运行 `omnitron node check <id>` 或打开 **Nodes → Diagnostics**。两者使用相同的连接读数。正在运行的应用、SSH 可达的机器以及正常工作的已认证 RPC 会话是彼此独立的观测项。

栈视图与发布视图会上报 **已观测到清单** 或 **清单不可用**。后者表示控制器无法读取应用归属关系，并不证明主机或传输链路已离线。拓扑结构会将该节点保留为 **未知**，且 `stack status` 会将其清单报告为 **未观测**。请使用节点诊断功能来区分连接故障与进程所有者不可用的情况；在应用清单不可用时，复制仍可能保持活跃。

| 观测状态 | 含义与后续步骤 |
| --- | --- |
| 直接连接 / 通过 SSH 连接 | 近期存在 RPC 心跳且服务凭据已验证；请单独检查复制状态 |
| 正在打开 / 正在认证 | 正在建立连接 |
| 已断开 / 正在重试 | 查看传输错误、清理错误、下次重试时间及尝试次数 |
| 心跳过期 | 当前可达性未知；早先成功的 ping 不代表当前健康状态 |
| 追赶中 | 投递处于活跃状态，但最旧待处理条目的存在时长已达至少 60 秒 |
| 投递活跃，队列时长不可用 | 较旧的节点会上报确认回执，但无法证明队列时长；请升级该节点以验证延迟 |
| 复制落后 | 存在等待中的条目，且已有 60 秒未收到确认回执 |
| 复制失败 | 检查上报的读取、写入或确认错误；已入队的条目仍处于待处理状态 |
| 复制未知 | 尚无近期的已认证连接或最新复制读数 |

主节点通常每 15 秒拉取一次。**已同步** 表示队列为空。**保持同步** 需要同时满足近期有确认回执且最旧待处理条目小于 60 秒。仅凭近期的确认回执本身无法证明这一点：积压了大量旧数据时仍可能处于追赶中。缺乏队列时长证据的较旧节点会显示 **投递活跃，队列时长不可用**，而不是绿色的同步状态。诊断详情包含 `oldestPendingAgeMs`、节点本地的 `lastSyncAgeMs`（以避免时钟偏移）以及 60 秒滚动窗口内（包含空闲时间）的 `deliveryRatePerSecond`。仅新确认的行计入统计；重复确认不会刷新进度。数据库读取失败会传播为不可用，绝不会表现为队列为空。从节点的旧版 `connected` 字段代表其可选的推送通道，不能作为主节点驱动复制的依据。失败的状态请求会显示为 **不可用**，并附带原因。

可选的遥测中继拥有其自身的显式观测项，CLI 与控制台均通过 `@omnitron-dev/omnitron/relay-reading` 中的 `relayReading(data)` 对其进行一致解析。使用本地数据库聚合器的控制器无需远程传输即可报告 **本地数据库**。已停止的中继、缺失的目标、传输故障或丢弃的条目均会保持可见。工作节点会报告 **不适用**，因为其日志和指标使用持久化复制发件箱；请检查上文所述的确认回执证据。这是显式的节点响应，绝非根据缺失服务错误做出的推断。不支持该契约的较旧节点、认证失败以及读取失败均保持为 **不可用** 并附带原因，而不会伪造零丢失计数器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 断开连接事件和心跳失败会触发带有退避策略的重连，间隔从 5 秒到 2 分钟不等。对等节点与 SSH 隧道的清理各自独立运行，并共享 5 秒的总截止时间，因此卡住的关闭操作不会导致重试失效。替换连接会重新进行认证。只有在该对等节点接受服务凭据后，`authenticated` 才会变为 true，并在断开连接时重置。来自旧对等节点的响应无法覆盖其状态或确认新工作。RPC 操作不会隐式重放；只有显式标记为可重试的幂等操作才会启用重试。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 和 `lastPullAt`。这些时间戳描述的是观测结果，而非轮询间隔内的状态保证。控制台每五秒刷新一次已打开的诊断对话框，并在对话框处于隐藏或繁忙状态时暂停请求。

## 经典服务与已完成工作 {#classic-services-and-completed-work}

通过 `script` 启动的应用需在其 ecosystem 配置条目中声明 `readiness`。若未声明，它们将保持在 `degraded` 状态并附带 `readiness_not_configured`：仅靠 `online` 并不能证明就绪。原生引导应用使用 `hooks.onHealthCheck`；可选的 HTTP 探针可以补充该判定结果。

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

HTTP 探针要求返回预期状态码（默认为 200），拒绝重定向，并可选择精确匹配顶层 JSON 字段。这用于检查已声明的契约，而非覆盖所有业务操作。对于前端应用，请使用不带 `expect` 的 `/`；对于服务，请使用领域字段。响应大小限制为 64 KiB；诊断信息绝不会包含响应正文或 URL 查询字符串。URL 中的凭据会被拒绝。

对于经典后台工作进程，请声明一个 `heartbeat` 探针：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

请在 **真实完成工作之后** 上报，而不是在独立于该工作的定时器中上报：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失败时应发布 `unhealthy`，并附带具名的失败检查项与恢复提示。初始的 `degraded` 报告可用于说明首个周期仍在等待中。请对每次写入执行 await；该辅助函数会原子替换一个权限模式为 0600 的文件。在未配置报告路径的监管器外部调用时，它是一个空操作。不存在自动的健康心跳。请将新鲜度限制设置为覆盖实际工作耗时及其正常空闲间隔；缺失、过期、格式错误或时间戳超前的报告均会导致就绪检查失败。

Omnitron 会向每次经典启动传递 `OMNITRON_HEALTH_FILE`（相对于应用的 `cwd` 解析）以及一个新的 `OMNITRON_RUN_ID`。包装脚本必须继承这些变量。来自早期启动实例的报告会被拒绝。其他语言也可以原子发布相同的 UTF-8 JSON 契约：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 是完成时的 Unix 毫秒时间戳；请使用实际时间，不要使用此示例值。报告支持 1–32 个具名检查项，且最大不超过 64 KiB。符号链接和特殊文件会被拒绝。不能通过包含通过的检查项来掩盖整体的失败结果。引导式工作进程应使用 Titan 的健康钩子，而不是心跳文件。

健康状态的测量由读取方按需驱动。并发读取会共享同一次探针探测；结果会缓存 `intervalMs` 时长（默认为 5 秒）。配置变更或重新启动会使该缓存失效。状态转换会生成 `application.readiness.changed` 守护进程日志事件。CLI `health`、已声明的 `health-check` 探针以及控制台均使用这些相同的测量结果。添加心跳声明后，请重启对应工作进程以接收通道环境变量。

### 不可变发布版 {#immutable-releases}

运维人员无需编辑已安装的发布版即可为其添加 HTTP 就绪检查。在节点的 `~/.omnitron/config.json` 中，`applicationReadiness` 将精确的限定应用名称映射到相同的探针契约。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

请将该字段合并到现有的守护进程配置中；不要替换其他设置。通过受控的守护进程重启即可使其生效。通配符和心跳注入均会被拒绝。这是当应用未包含就绪声明时的回退方案；应用自身拥有的声明优先于此配置。原生领域健康检查始终会被保留。新的应用发布版应当声明其自身的契约，以便在常规发布期间移除此运维回退配置。

## 容器状态与栈意图 {#container-state-and-stack-intent}

Docker 指示器会读取 Docker 与本地栈注册表。已启用或正在运行的本地栈中的容器是必需的：缺失或已停止的容器会导致健康检查失败。处于 unhealthy/starting 状态的健康检查会保持可见。已知已禁用的本地栈中正常停止的容器会被报告为刻意停用；其旧的失败健康检查不会被视为当前故障。此过程绝不会启动、删除或重建容器。如果某个已停止的容器被其活动栈的 **当前协调器清单** 省略，则会被报告为已退役。仅凭栈名称匹配不足以证明其已退役。仍在运行的已退役容器仍会显示为警告，而缺失的必需容器仍会导致失败。

归属关系未知属于警告，并不证明容器是不必要的。未加载的配置、未注册的栈以及失败的期望状态读取均会保持显式状态。在更改意图前，请检查项目配置、栈启动过程及容器日志。即使缓存的协调器状态曾声称就绪，Docker 不可用仍会导致指示器失败。所有同时存在的失败原因都会被保留。

## 领域就绪状态 {#domain-readiness}

进程状态与就绪状态回答的是不同的问题。`online` 仅表示受监管的进程正在运行。事件循环正常的工作进程仍可能无法提交数据或完成其业务操作。

请在引导阶段实现 `hooks.onHealthCheck(app)` 并返回公开的 `AppHealthAnswer` 契约：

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

请明确指出失败的依赖项或数据流名称。在消息中包含稳定的错误代码、观测到的状况、对服务的影响以及下一步有用的检查操作。请将这些内容返回在 `checks[].message` 中；私有的 `details` 对象不会作为诊断检查项转发。守护进程会添加应用/进程名称前缀，并将相同的消息传递至 `omnitron health <app>` 和控制台的应用健康视图。

- 请探测成功完成的工作与数据新鲜度，而不仅仅是连通性。Redis 可能在响应 `PING` 的同时因 OOM 拒绝写入；采集器可能在接收事件的同时未提交其中任何一条。
- 必须覆盖每一个必需的数据流。缺失的结果、过期的周期以及不可读的响应不能通过空列表或默认状态被判定为健康。
- 在适配旧版健康检查数据结构时，应保留工作进程的失败判定。不要因为适配器无法识别原因就将其提升为健康状态。
- 使用 Titan 的结构化日志记录器记录失败与恢复转换。包含资源标识与证据，抑制未发生变化的健康轮询日志，并避免记录凭据和原始请求载荷。
- 仅在所需工作成功完成后才恢复健康状态。重新连接数据源可能会使数据窗口在几分钟内处于不完整状态；在窗口可用之前请保留该说明。不要抹除失败证据或凭空捏造缺失数据。

若要将已完成的领域检查汇总为单个 `AppHealthAnswer` 而无需重复探测（同时保留可容忍的非关键故障），请使用从 `@omnitron-dev/omnitron/health` 导出的 `aggregateAppHealth(checks, { running, nonCritical })`。

若要在启动期间验证所需的 PostgreSQL 表、列和外键而无需引入 Omnitron 守护进程运行时，请从 `@omnitron-dev/omnitron/readiness` 导入独立的 schema 检查器（重新导出自 `@omnitron-dev/titan-database/readiness`）：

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

对于已注册的实验，请将诊断适配器置于不可变的工作进程构建产物之外。在激活前后验证固定的构建产物，并仅重启受影响的工作进程。运维恢复操作绝不能在现有实验标识下静默创建新的实现。

## 使用相同的健康契约监管维护任务 {#supervise-maintenance-with-the-same-health-contract}

当基础设施维护需要独立的生命周期时，将其声明为生态系统应用。使用 Titan Scheduler 处理执行间隔、防重叠和停机。通过 `onHealthCheck` 返回命名检查项，使 CLI 和 Console 能够报告相同的策略、上次完成尝试、依赖容量及恢复操作。仅靠调度器的一次触发（tick）并不足以证明其操作已成功。

对于持久流管道，安全的清理策略需要同时满足保留时间边界以及所有消费者组的确认。将组消费位点和待处理条目检查与删除操作置于同一原子操作中；由先前观测计算出的边界可能已经过期。当缺少必需的日志消费者时，应拒绝执行清理。限制每个周期的工作量，并在响应丢失后通过重新计算边界来重试。默认情况下，将可复用的维护组件设为观测模式；将主动删除作为显式的部署策略。

当正常写入被拒绝时，容量恢复必须仍然可行。例如，当 Redis 因 OOM 拒绝整个写入请求时，附加在 `XADD` 上的内联流裁剪无法释放内存。应在该真实故障场景下测试独立清理机制，同时覆盖待处理条目、未读积压、多消费者以及观测与执行之间新创建消费者的情况。容量指标必须读取写入预算，并在有效工作恢复之前保留该故障状态。

记录状态转换和受限的工作摘要，而非每次成功的轮询。将仅观测模式和受阻的清理显示为就绪状态降级，并附带数据保留的原因。当更改运维策略不得影响实验已注册的实现时，将维护逻辑与不可变的应用产物分离开来。同时为生产者自身的保留限制编写文档；维护防护机制无法承诺比整条管道更强的保证。

## 统一的传输无关契约 {#one-transport-independent-contract}

从 `@omnitron-dev/omnitron/diagnostics` 导入，或在独立的 Titan 应用中从 `@omnitron-dev/titan/diagnostics` 导入。

- `DiagnosticFinding`：稳定的 `id`、严重级别、标题、证据以及可选的修复建议。
- `DiagnosticEvent`：在诊断发现（finding）的基础上附加 `eventId`、时间戳、来源、触发/已解决状态以及可选的关联/资源标识符。
- `DiagnosticSink.deliver(event)`：返回已入队/重复回执，或拒绝（reject）。
- `describeError`：有界且防循环引用的嵌套原因格式化工具，支持 `AggregateError` 和数据库驱动错误码。`describeError(error, 0, sensitiveValues)` 还会在截断消息或嵌套原因之前对传入的凭据值进行脱敏；当子进程错误可能以位置参数形式包含凭据时应使用此方法。
- `sanitizeDiagnostic`：在投递前校验契约、按白名单过滤字段、对常见凭据格式进行脱敏并限制文本与证据的大小。

仅发送运维事实。凭据脱敏是一道防线，并不意味着允许包含请求体、个人数据、SQL 字面量或任意元数据。适配器不会转发原始堆栈、请求头和载荷对象。

## 可选的 Titan 通知适配器 {#optional-titan-notification-adapter}

特定即时通讯工具的集成特意保持独立。通用桥接层使用已配置的 `titan-notifications` 传输及其队列、重试策略和死信队列（DLQ）。它不会创建相互竞争的投递引擎，并且在显式接线和调用之前不会发送任何内容。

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

发布前请先注册消费者。消息使用 `operational.diagnostic` 类型和 `schemaVersion: 1` 元数据。默认通道为 `diagnostics.operational`；critical/error 级别事件会请求 urgent/high 优先级。去重机制结合事件标识与状态转换，采用 24 小时的传输窗口。重试时请复用相同的事件标识。超出该窗口的投递可能会重复，因此接收方必须保持幂等。已入队回执仅代表消息代理（broker）已接收确认。后续投递取决于消费者确认、重试和 DLQ 处理；本机制不承诺端到端的恰好一次（exactly-once）语义。

`DiagnosticDeliveryError` 表示无可用消费者或发布未获确认。即使其他流已接受该消息，只要有一个流失败，整个扇出（fan-out）就会被拒绝。使用相同的事件标识进行重试：已确认的流会对重试去重，而失败的流可以接收它。Redis 故障和无效确认绝不会被计为重复。传输层错误原因会在经过凭据脱敏后保留，包括与发布同时发生的错误观测器故障。这使得现有的持久生产者能够一直保留其待处理记录，直到所有匹配的流都确认该事件。

显式去重键通过百分号编码保留标点符号。升级时，此前因下划线替换而改变的键将开启一个新的消息代理去重窗口。消费者幂等性必须能够覆盖跨越该部署边界的重试。

## 连接现有的 Omnitron 告警发件箱 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 将 `monitoring.alertSink` 的载荷转换为共享契约格式。请从配置为告警接收器（alert sink）的公开方法中调用它。它在多次重试间保留稳定的标识，并为触发（firing）和已解决（resolved）事件生成不同的事件标识。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

告警发件箱目前将关键告警状态转换投递至已配置的接收器。此适配器不会自动转发所有日志行或运行时诊断发现。其时间戳记录的是适配器接收到事件的时间；原始告警标识仍可用于关联追踪。即时通讯路由、凭据、接收人策略及告警升级需由消费方自行另行配置。

## 故障注入检查清单 {#failure-injection-checklist}

测试访问被拒绝、数据库不可达、回滚失败、告警消费者缺失、事件处理器拒绝以及每次瞬时故障后的恢复情况。检查原始原因、健康状态和退出码，然后验证重试不会重复执行已提交的效果。[迁移保证](migrations.md)描述了所有框架层所使用的事务和校验和边界。


## 存储耗尽与执行所有权 {#storage-exhaustion-and-execution-ownership}

失败的后台状态写入会被常驻所有者立即观测并保留，不会变成未处理的 Promise 拒绝（unhandled promise rejection）。所有者快照会报告待处理写入、失败写入计数以及当前的持久化错误；`execution.state-persistence` 会在 CLI 和 Console 健康检查中提供相同的诊断发现。后续一次成功的**全量**快照或清理操作可以恢复当前状态的持久性。在此之前，所有者的状态刷盘操作将会拒绝，且无法认定为正常停机（clean shutdown）。

`log-sinks` 健康指标报告后端目标的故障和字节缺口。`execution.log-sinks` 报告常驻所有者的等效证据。当另一个目标已满时，健康的日志流仍会继续接收记录。后续的成功写入不会抹除先前未确认或丢弃的字节，且健康响应中不包含自定义传输层的错误文本。在断言历史数据完整性之前，请先检查接收器容量与保留的日志。

仅凭后端退出码为零并不足以证明平台是有意停机的。当所有者退出后，监管器（supervisor）必须收到与其观测到的所有者 PID 及当前主机启动周期匹配的 `clean:true` 回执，才能以已停止状态退出。脏回执、缺失或过期的回执会使守护进程（guardian）保持阻塞并附带对账原因；它绝不会在仍有存活应用进程的情况下启动另一个所有者。如果监管器自身的状态文件无法写入，其私有状态会在内存中保留该持久化失败信息。
