---
id: "zh/omnitron/diagnostics"
slug: "/zh/docs/omnitron/diagnostics"
title: "运维诊断"
description: "解读诊断发现、追踪其证据并在 CLI 或 Console 中验证恢复情况。"
locale: "zh"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "2a04a832d9f9ddf6"
---

# 运维诊断 {#operational-diagnostics}

诊断必须说明出了什么故障、观察到了什么现象以及如何恢复服务。Omnitron 在命令、运行时健康状态和通知适配器中均采用相同的发现契约。捕获到故障并不意味着恢复，代理已接收也不意味着有人收到了消息。

`doctor` 会检查完整的内部数据库模式，包括 Titan 的 `metrics_samples` 表。常规测试类型检查会验证所需表列表是否涵盖了继承的模块表以及 Omnitron 自身的表。缺失指标表属于数据库诊断发现，而非健康的空图表。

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

`doctor --volumes-only` 会按需检查已挂载的主机卷（按套接字指纹、设备和文件系统 ID 分组，并标记 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 和 `infra.health-probe`），而 `--compare-volumes <file>` 则会对比已保存的卷快照（`infra.volume-comparison`）。

Console 的节点诊断页面显示与 CLI 相同的健康指标。`runtime-diagnostics` 指标会保留未解决的运行时故障。展开**证据与恢复**可查看原因、发生次数及后续步骤；日志链接会保留所选节点。切换节点会立即清除上一个节点的读数。对话框在所选节点响应前会显示加载状态，且较旧的请求不会覆盖较新的检查结果。

| 故障边界 | 证据与响应 |
| --- | --- |
| 应用程序进程 | Titan 对运行错误进行分类并控制关停；Omnitron 监管进程状态并捕获日志 |
| 守护进程 | 未处理的 rejection、未捕获的异常以及启动失败会生成经过脱敏的结构化诊断信息 |
| 定时任务 | 会话清理、指标、告警评估、集群心跳、日志轮转和复制会保留失败状态，直到有一次成功运行为止 |
| 启动依赖项 | 失败的迁移、缺失的调度器注册、遥测、链路追踪和领导者选举在健康状态中保持可见 |
| 数据库 | 查询拒绝、嵌套原因、驱动错误码、事务/回滚失败以及迁移完整性保持可区分状态 |
| 事件观察者 | 异步常规观察者和通配符观察者的失败会传递给调用方；通知生命周期观察者的失败会降低健康度，但不会重新发送已投递的消息 |
| 告警投递 | 现有的告警发件箱会保留待处理的状态转换，并记录投递失败（包括消费者缺失的情况） |
| 通知传输 | 诊断适配器会区分已入队、重复、消费者不可用以及发布失败 |

运行时健康状态是该守护进程的有界投影，而非第二个持久化事件存储。它最多保留 100 个活跃诊断代码并统计重复次数。守护进程日志才是持久化记录。被淘汰的记录会报告为投影覆盖丢失；重启会清除进程本地状态，但不会清除日志。未处理的故障不会自动声明为已恢复。周期性任务仅在下一次成功执行后才会清除其自身的诊断发现。

紧急 stderr 边界使用原生同步写入。磁盘已满、管道关闭或描述符不可写都不会在报告其他故障时触发未处理的流错误而导致所有者进程终止。即使在原始诊断发现解决后，写入失败的次数、最后一次错误和时间戳仍会保留在 `runtime-diagnostics` 健康状态中。这些记录保存在有界内存中；存储不可用意味着它们无法持久化记录。下一次成功的输出尝试会清除当前的输出错误，而失败计数保持不变。Titan 日志接收器健康状态和持久化日志流水会各自报告其异步失败和提交确认；接受日志调用并不证明其已持久化。

进程监控器会观察异常，但不会取代 Titan 的关停策略。记录致命异常并不会使其变得安全。同样，健康状态也不能证明应用程序逻辑正确：请注册领域健康检查并监控其覆盖范围。没有运行时指标的旧版守护进程在 `doctor` 中会显示为未检查的覆盖范围。

## 磁盘故障但仍在运行的主机 {#host-storage-health}

*自 Omnitron 0.4.15 起可用。*

服务器在双盘镜像失去一侧磁盘后仍可继续响应请求。剩余的磁盘可以处理读写操作，但若再发生一次故障，整个阵列就会离线。可用空间图表或成功的应用程序健康检查都无法告诉你还剩下多少份数据副本。

每个 Linux 守护进程都会在监控间隔内读取自身的内核存储清单。内置的 **Linux 存储降级**规则会在首次确认故障时触发严重告警。对于 RAID1 镜像，同一次事件中可能会出现以下三种观测现象。

| 内核观测现象 | 运维人员解读 |
| --- | --- |
| `md0` 报告 `degraded=1`，且两个成员中仅有一个处于同步状态 | 该镜像已失去冗余。 |
| `nvme1` 报告 `state=dead` | Linux 已无法再使用该控制器。 |
| `nvme1n1` 报告 `sectors=0` | 该命名空间当前未暴露任何可用容量。 |

打开**告警**以识别报告故障的节点。拥有系统读取权限时，点击**检查存储**可直接跳转到该主机的**存储**选项卡。使用 `omnitron --json system --node <node-id>` 可以通过已认证的网格网络获取相同数据。内核故障会指明受影响的设备。硬件技术人员可以利用这些观测信息将磁盘故障与插槽、控制器或电源问题区分开来。

重复采样会更新同一次事件。节点断开连接、设备不可读或镜像仍在重建时，无法确认已恢复。一旦守护进程观察到受影响的设备或其关联镜像已恢复，便会记录一次已解决的状态转换。发起该事件的守护进程会通过其配置的告警接收器投递严重状态转换。当节点同步时，控制器会显示该事件。请先更新控制器，再更新受监控节点。旧版守护进程可能只报告可用空间，而不报告硬件健康状态。

## 进程、健康状态与启动前置条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 和 Console 会将进程生命周期与应用程序健康状态分开展示。**运行中**表示观察到预期进程处于在线状态；但这并不能证明其领域检查已通过。**健康**、**健康警告**、**不健康**和**健康状态未知**用于描述这些检查结果。刻意停止的应用程序显示为**未运行**状态，而非虚构的探针失败。

堆栈详情会保留应用程序、物理节点以及失败或警告的检查项。健康的副本不能掩盖另一节点上未被观测到的副本。缺失的测量值和失败的所有者/节点读取仍保持未知状态。并发的本地堆栈读取器共享同一次所有者观测，且在读取期间被替换的进程不会继承上一个进程的健康状态。CLI 和 Console 通过 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 和 `healthLabel` 使用相同的读数。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**启动前置条件**（`stack diagnose`）是一项独立的只读预检：它会说明启动需要什么条件或会带来什么变更。它不会启动应用程序，也无法确定未来启动后的健康状态。

## 堆栈基础设施归属 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 和 Console 的堆栈诊断会在检查推断的服务之前先检查置备权限。对于 `controller` 和 `external` 基础设施归属，**基础设施归属**会说明谁负责置备/迁移，而在实际检查端点可达性、凭据和数据库模式之前，**应用连接**会保持**未知**状态。节点不会为了使该读数变为绿色而创建替代数据库或容器。相互冲突的基础设施声明或缺失的控制器源绑定会以配置原因为由阻塞诊断。请参阅[基础设施归属](./infrastructure.md#infrastructure-ownership)。

## RPC 连接与复制 {#rpc-connection-and-replication}

运行 `omnitron node check <id>` 或打开 **节点 → 诊断（Nodes → Diagnostics）**。两者使用相同的连接读数。正在运行的应用、可通过 SSH 访问的机器以及已通过认证且正常工作的 RPC 会话，是彼此独立的观测维度。

栈与发布视图会报告 **清单已观测（Inventory observed）** 或 **清单不可用（Inventory unavailable）**。后者表示控制器无法读取应用归属信息，并不代表主机或传输通道已离线。拓扑会将该节点保留为 **unknown**，且 `stack status` 会将其清单报告为 **unobserved**。请使用节点诊断来区分连接失败与进程所有者不可用；在应用清单不可用期间，复制仍可能保持活跃。

| 观测状态 | 含义与后续步骤 |
| --- | --- |
| 直接连接 / 通过 SSH 连接 | 近期有 RPC 心跳且服务端凭证已验证；请单独检查复制状态 |
| 正在打开 / 正在认证 | 正在建立连接 |
| 已断开 / 正在重试 | 查看传输错误、清理错误、下次重试时间及重试次数 |
| 心跳已过期 | 当前可达性未知；较早的成功 ping 不代表当前健康 |
| 正在追赶 | 投递处于活跃状态，但最旧待处理条目的存留时间至少已达 60 秒 |
| 投递活跃，队列时长不可用 | 旧版节点会报告确认回执，但无法证明队列时长；请升级节点以验证延迟 |
| 复制落后 | 存在等待中的条目，且已连续 60 秒未收到确认回执 |
| 复制失败 | 检查报告的读取、摄取或确认错误；已入队的条目仍处于待处理状态 |
| 复制状态未知 | 无近期已认证连接或最新的复制读数 |

主节点通常每 15 秒拉取一次。**已同步（In sync）** 表示队列为空。**保持同步（Keeping up）** 需要同时满足两个条件：近期有确认回执，且最旧待处理条目的存留时间小于 60 秒。仅凭一次新的确认回执无法证明这一点：大量积压的旧条目仍可能处于追赶状态。缺乏队列时长证据的旧版节点会显示 **投递活跃，队列时长不可用**，而不会显示绿色的同步状态。诊断详情包含 `oldestPendingAgeMs`、节点本地的 `lastSyncAgeMs`（用于避免时钟偏移影响）以及滚动 60 秒窗口（含空闲时间）内的 `deliveryRatePerSecond`。只有新确认的行才会纳入统计；重复确认不会刷新进度。数据库读取失败会向上传播为不可用状态，绝不会表现为空队列。从节点的旧版 `connected` 字段代表其可选的推送通道，并不能作为主节点驱动复制的依据。失败的状态请求会显示为 **不可用（unavailable）**，并附带原因。

可选的遥测中继拥有各自独立的显式观测结果，CLI 和 Console 均通过 `@omnitron-dev/omnitron/relay-reading` 中的 `relayReading(data)` 对其进行一致解析。使用本地数据库聚合器的控制器会报告 **本地数据库（local database）**，无需远程传输通道。已停止的中继、缺失的目标端、传输失败或丢弃的条目均保持可见。工作节点会报告 **不适用（not applicable）**，因为其日志和指标使用的是持久化复制发件箱；请检查上文提到的确认回执证据。这是节点返回的显式应答，绝非根据服务缺失错误进行的推断。不支持此契约的旧版节点、认证失败和读取失败仍保持为 **不可用（unavailable）** 并附带原因，不会伪造零丢失计数器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 断连事件和心跳失败会触发重连，退避时间从 5 秒到 2 分钟不等。对端与 SSH 隧道的清理工作独立运行，且两者合计有 5 秒的超时期限，因此关闭过程卡住不会阻断重试。新建的替代连接会重新进行认证。只有当该对端接受服务端凭证后，`authenticated` 才会变为 true，并在断开连接时重置。来自旧对端的响应无法覆盖其状态或确认新任务。RPC 操作不会隐式重放；仅明确标记为可重试的幂等操作才会启用重试。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 和 `lastPullAt`。这些时间戳描述的是观测瞬间，并不保证两次轮询之间的状态。Console 每五秒刷新一次打开的诊断对话框，并在对话框隐藏或处于忙碌状态时暂停请求。

## 经典服务与已完成工作 {#classic-services-and-completed-work}

通过 `script` 启动的应用需在其 ecosystem 配置条目中声明 `readiness`。若未声明，它们将保持 `degraded` 状态并附带 `readiness_not_configured`：仅凭 `online` 并不能确立就绪状态。原生引导应用使用 `hooks.onHealthCheck`；可选的 HTTP 探针可作为该判定的补充。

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

HTTP 探针要求返回预期状态码（默认为 200），拒绝重定向，并可选择精确匹配顶层 JSON 字段。这检查的是所声明的契约，而非全部业务操作。对于前端应用，请使用不带 `expect` 的 `/`；对于后端服务，请使用业务域字段。响应大小限制为 64 KiB；诊断信息绝不包含响应体或 URL 查询字符串。URL 中的凭证信息会被拒绝。

对于经典后台工作进程，请声明一个 `heartbeat` 探针：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

请**在真正完成工作之后**再进行报告，而不是使用独立于该工作的定时器：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失败时应发布 `unhealthy`，并附上具名的失败检查项与恢复提示。初始的 `degraded` 报告可用于说明首个周期仍在等待中。请 await 每次写入；该辅助函数会以原子方式替换权限为 mode-0600 的文件。在监控器外部未配置报告路径时，该操作为空操作。系统不存在自动的健康心跳。请将新鲜度限制设置为能够覆盖实际工作时间加上正常空闲间隔；缺失、过期、格式错误或时间戳位于未来的报告都会导致就绪检查失败。

Omnitron 会向每次经典启动传入 `OMNITRON_HEALTH_FILE`（相对于应用的 `cwd` 解析）以及一个全新的 `OMNITRON_RUN_ID`。包装脚本必须继承这些环境变量。来自更早启动实例的报告会被拒绝。其他语言也可以原子方式发布相同的 UTF-8 JSON 契约：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 为完成时的 Unix 毫秒时间戳；请使用实际时间，而非此示例值。报告支持 1–32 个具名检查项，且大小不超过 64 KiB。符号链接与特殊文件均会被拒绝。总体失败无法被通过的检查项所掩盖。引导式工作进程使用 Titan 的健康检查钩子，而非心跳文件。

测量由健康读取方按需驱动。并发读取会共享同一次探测；结果会缓存 `intervalMs`（默认 5 秒）。配置变更或重新启动会使该缓存失效。状态转换会生成 `application.readiness.changed` 守护进程日志事件。CLI `health`、已声明的 `health-check` 探针以及 Console 均使用这些相同的测量结果。添加心跳声明后，请重启对应的工作进程以接收通道环境变量。

### 不可变发布 {#immutable-releases}

运维人员无需修改已安装的发布版本，即可添加 HTTP 就绪检查。在节点的 `~/.omnitron/config.json` 中，`applicationReadiness` 将精确的完全限定应用名称映射到相同的探针契约。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

请将该字段合并到现有的守护进程配置中，不要替换其他设置。通过受控重启守护进程即可使其生效。系统拒绝通配符与心跳注入。这是当应用自身未声明就绪检查时的回退方案；应用自有的声明始终优先。原生领域健康检查始终会被保留。新的应用发布版本应当声明自己的契约，以便在正常发布流程中移除此运维回退配置。

## 容器状态与栈意图 {#container-state-and-stack-intent}

Docker 指示器会读取 Docker 与本地栈注册表。已启用或正在运行的本地栈中的容器属于必需容器：容器缺失或已停止将导致健康检查失败。不健康或正在启动的健康检查仍会保持可见。已知已禁用本地栈中正常停止的容器会被报告为有意处于非活跃状态；其过往失败的健康检查不会被视为当前故障。此过程绝不会启动、删除或重建容器。对于处于活跃状态的栈，若某个已停止的容器未出现在其**当前调谐器清单**中，则会被报告为已退役。仅凭匹配的栈名称无法证明其已退役。仍在运行的已退役容器仍会触发告警，而缺失的必需容器依然会导致检查失败。

归属未知仅作为告警，并不证明容器是多余的。未加载的配置、未注册的栈以及失败的期望状态读取均会保持显式状态。在更改栈意图之前，请先检查项目配置、栈启动状态及容器日志。即使缓存的调谐器状态声称已就绪，Docker 不可用仍会导致该指示器判定失败。所有同时存在的失败原因都会被保留。

## 领域就绪状态 {#domain-readiness}

进程状态与就绪状态回答的是不同的问题。`online` 仅表示受监控的进程正在运行。即使工作进程的事件循环正常运转，它仍可能无法提交数据或完成其业务操作。

在引导代码中实现 `hooks.onHealthCheck(app)` 并返回公共的 `AppHealthAnswer` 契约：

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

请明确指出失败的依赖项或数据流，并包含稳定的错误码、观测到的状况、对服务的影响以及下一步有效的排查方向。将这些信息通过 `checks[].message` 返回；私有的 `details` 对象不会作为诊断检查项转发。守护进程会自动加上应用/进程名称前缀，并将相同的消息传递至 `omnitron health <app>` 与 Console 的应用健康视图。

- 探测成功完成的工作与新鲜度，而非仅仅探测连通性。Redis 可能响应 `PING` 的同时因 OOM 拒绝写入；采集器也可能接收了事件却未提交其中任何一条。
- 将每一个必需的数据流都纳入考量。缺失的结果、过期的周期以及不可读的应答绝不能因为空列表或默认状态而被判定为健康。
- 在适配旧版健康状态结构时，保留工作进程的失败判定。不要因为适配器无法识别原因就将其状态提升为正常。
- 使用 Titan 的结构化日志记录器记录失败与恢复状态转换。包含资源标识与证据，抑制未发生变化的健康轮询日志，并避免输出密钥及原始请求载荷。
- 仅在必需的工作成功后才恢复健康状态。重新连接数据源可能会使数据窗口在数分钟内处于不完整状态；请保留该说明直至数据窗口可用。不要抹除失败证据或编造缺失数据。

如需在不重复执行探测的前提下，将已完成的领域检查项汇总为单个 `AppHealthAnswer`（同时保留可容忍的非关键失败），请使用从 `@omnitron-dev/omnitron/health` 导出的 `aggregateAppHealth(checks, { running, nonCritical })`。

如需在启动期间验证所需的 PostgreSQL 表、列及外键而不引入 Omnitron 守护进程运行时，请从 `@omnitron-dev/omnitron/readiness`（重新导出自 `@omnitron-dev/titan-database/readiness`）导入独立的架构检查器：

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

对于已注册的实验，请将诊断适配器置于不可变工作进程构件之外。在激活前后校验固定构件，且仅重启受影响的工作进程。运维恢复操作绝不能在现有实验标识下静默创建新的实现。

## 使用相同的健康契约监督维护任务 {#supervise-maintenance-with-the-same-health-contract}

当基础设施维护任务需要独立生命周期时，将其声明为生态应用。使用 Titan Scheduler 管理执行间隔、防止重入以及处理关闭流程。通过 `onHealthCheck` 返回具名检查，使 CLI 与 Console 能够报告一致的策略、最近一次已完成的尝试、依赖容量及恢复操作。仅凭调度器触发（tick）本身并不足以证明操作已成功执行。

对于持久化流（durable stream）流水线，安全的清理策略需要同时满足时间边界以及所有消费者组的确认。在执行删除时，应原子性地检查各消费者组的位置与待处理条目；由先前观测计算出的边界可能已经过时。当缺少必需的日志消费者时，应拒绝清理。限制每个周期的工作量，并在响应丢失后通过重新计算边界来重试。可复用的维护组件应默认处于观测模式；将主动删除设为显式部署策略。

当正常写入被拒绝时，容量恢复必须仍然可行。例如，当 Redis 因 OOM 拒绝整次写入时，附着在 `XADD` 上的内联流裁剪（inline stream trimming）无法释放内存。应在实际触发该故障的条件下测试独立清理，同时覆盖待处理条目、未读积压、多消费者以及在观测与执行之间新建消费者的场景。容量指示器必须读取写入预算，并保留该故障状态直至有效工作恢复。

记录状态转换和受限的工作摘要，而不是每次成功的轮询。将仅观测模式和受阻的清理显示为就绪度降级（degraded readiness），并附带保留数据的原因。当变更运维策略不得改变实验已注册的实现时，应将维护逻辑与不可变的应用产物分开。同时记录生产者自身的保留限制；维护保护机制无法提供比整条流水线更强的保证。

## 统一的传输无关契约 {#one-transport-independent-contract}

从 `@omnitron-dev/omnitron/diagnostics` 导入，或在独立的 Titan 应用中从 `@omnitron-dev/titan/diagnostics` 导入。

- `DiagnosticFinding`: 稳定的 `id`、严重程度、标题、证据以及可选的补救措施。
- `DiagnosticEvent`: 在诊断发现（finding）的基础上包含 `eventId`、时间戳、来源、触发/已解决（raised/resolved）状态以及可选的关联/资源标识符。
- `DiagnosticSink.deliver(event)`: 返回已入队/重复回执或拒绝（reject）。
- `describeError`: 有界且防循环引用的嵌套原因格式化工具，支持 `AggregateError` 及数据库驱动错误码。`describeError(error, 0, sensitiveValues)` 还会在截断消息或嵌套原因之前对传入的凭据值进行脱敏；当子进程错误可能将凭据作为位置参数包含在内时，请使用此方法。
- `sanitizeDiagnostic`: 在投递前校验契约、按白名单过滤字段、对常见凭据形式进行脱敏，并限制文本与证据的大小。

仅发送运维事实。凭据脱敏是一道防线，并不意味着可以包含请求体、个人数据、SQL 字面量或任意元数据。适配器不会转发原始堆栈、请求头及负载对象。

## 可选的 Titan 通知适配器 {#optional-titan-notification-adapter}

特定消息传递平台的集成是有意分离的。通用桥接器使用已配置的 `titan-notifications` 传输层及其队列、重试策略与死信队列（DLQ）。它不会创建相互竞争的投递引擎，在被显式接入并调用之前也不会发送任何内容。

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

发布前请先注册消费者。消息使用 `operational.diagnostic` 类型与 `schemaVersion: 1` 元数据。默认通道为 `diagnostics.operational`；严重/错误（critical/error）事件会请求紧急/高优先级。去重基于事件标识与状态转换，传输层去重窗口为 24 小时。在重试时请复用相同的标识。超出该窗口的投递可能会产生重复，接收方必须保持幂等性。已入队回执仅代表消息代理（broker）已确认接收。后续投递结果取决于消费者确认、重试及 DLQ 处理机制；系统不承诺端到端的精确一次（exactly-once）保证。

`DiagnosticDeliveryError` 表示没有消费者或发布未被确认。即使其他流已接收，只要有任一流失败，整个扇出（fan-out）就会被拒绝。使用相同的事件标识进行重试：已确认的流会对重试执行去重，而失败的流则可接收该次重试。Redis 故障和无效确认绝不会被视作重复。传输层原因会在进行凭据脱敏后保留，包括与发布过程同时失败的错误观测器。这使得现有的持久化生产者能够一直保留其待处理记录，直到所有匹配的流都确认该事件。

显式去重键通过百分号编码保留标点符号。升级时，此前因下划线替换而被修改的键将开启新的消息代理去重窗口。消费者的幂等性必须能够覆盖跨越该部署边界的重试。

## 连接现有的 Omnitron 告警发件箱 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 会将 `monitoring.alertSink` 的负载转换为共享契约。请在配置为告警接收端（alert sink）的暴露方法中调用它。它会在重试间保持稳定的标识，并为触发（firing）与已解决（resolved）状态生成各自独立的事件标识。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

告警发件箱（alert outbox）目前会将严重告警的状态转换投递至已配置的接收端。该适配器不会自动转发所有日志行或运行时诊断发现。其时间戳记录的是适配器接收到消息的时间；原始告警标识仍可用于关联追踪。消息路由、凭据、接收者策略及升级通知需由消费方自行另行实现。

## 故障注入检查清单 {#failure-injection-checklist}

测试访问被拒绝、数据库不可达、回滚失败、缺少告警消费者、事件处理器拒绝处理以及每次瞬时故障后的恢复情况。检查原始原因、健康状态与退出码，然后验证重试不会重复已提交的副作用。[迁移保障](migrations.md)说明了所有框架层所使用的事务与校验和边界。


## 存储耗尽与执行所有权 {#storage-exhaustion-and-execution-ownership}

失败的后台状态写入会被立即观测到并由常驻所有者（resident owner）保留，而不会演变为未处理的 Promise 拒绝（unhandled promise rejection）。所有者快照会报告待处理写入、失败写入次数及当前的持久化错误；`execution.state-persistence` 会在 CLI 与 Console 健康检查中提供相同的诊断发现。后续一次成功的**完整**快照或清除操作可以恢复当前状态的持久性。在此之前，所有者的状态刷盘会拒绝执行，且无法认证为干净关闭（clean shutdown）。

`log-sinks` 健康指示器报告后端目标故障与字节缺口（byte gaps）。`execution.log-sinks` 则报告常驻所有者的同等证据。当另一目标已满时，健康的日志仍会继续接收记录。后续成功的写入不会抹除早先未确认或被丢弃的字节，且健康响应中不包含自定义传输错误文本。在声称历史记录完整之前，请先检查接收端容量与保留的日志。

仅凭后端退出码为零并不足以证明是一次有意触发的平台关闭。当所有者进程消失时，监督器要求收到与其所观测到的所有者 PID 及当前主机启动周期匹配的 `clean:true` 回执，才会以已停止状态退出。脏回执、缺失或过时的回执会使守护进程保持阻塞并附带对账原因；它绝不会在仍有存活应用进程的情况下再启动另一个所有者。如果监督器自身的状态文件无法写入，其私有状态会在内存中保留该持久化失败信息。

在配置了虚拟 `storageRoots` 的受管主节点上，`ControllerMetricsStorage` 会在低于 `1/16` 预留水位线时推迟 PostgreSQL 指标写入（同时保持保留清理扫描处于活跃状态），并对重复的周期性仪表盘指标进行节流（`sampledOut` 与 `droppedSamples`；参见[虚拟主机预留保护](./observability.md#virtual-host-reserve-protection)），从而保护主机预留空间。由 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 支撑的受信任批处理调度器在达到日志配额或槽位上限时会抛出 `StorageJournalFullError`（`reason: 'limit' | 'storage'`），并通过 `reconcile(id)` 对账中断的提交，而不会发起新的预留。
