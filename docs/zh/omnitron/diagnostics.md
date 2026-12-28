---
id: "zh/omnitron/diagnostics"
slug: "/zh/docs/omnitron/diagnostics"
title: "运维诊断"
description: "解读诊断结果、追踪其证据并在 CLI 或 Console 中验证恢复情况。"
locale: "zh"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "c04f0109ec46f076"
---

# 运维诊断 {#operational-diagnostics}

诊断结果必须明确说明发生了什么故障、观测到了什么现象，以及如何恢复服务。Omnitron 在命令、运行时健康状态和通知适配器中均使用相同的诊断结论契约。捕获到异常并不意味着系统已恢复，消息代理接收了请求也并不意味着人员已实际收到消息。

`doctor` 会检查完整的内部数据库模式，包括 Titan 的 `metrics_samples` 表。常规测试的类型检查会验证必需的表列表是否同时覆盖了继承的模块表以及 Omnitron 自身的表。缺失指标表属于数据库诊断异常，而非表示健康的空图表。

## 排查故障 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Console 的节点诊断页面展示了与 CLI 相同的健康指示器。`runtime-diagnostics` 指示器会保留尚未解决的运行时故障。展开**证据与恢复**可查看原因、发生次数和后续步骤；日志链接会保留当前所选节点。切换节点会立即清除上一个节点的读数。在所选节点响应之前，对话框会显示加载状态，且较旧的请求不会覆盖较新的检查结果。

| 故障边界 | 证据与响应 |
| --- | --- |
| 应用进程 | Titan 对运行期错误进行分类并控制关停；Omnitron 负责监管进程状态并捕获日志 |
| 守护进程 | 未处理的 Rejection、未捕获的异常以及启动失败会生成结构化、经过脱敏的诊断信息 |
| 定时任务 | 会话清理、指标采集、告警评估、集群心跳、日志轮转以及数据复制在成功执行前都会保留失败状态 |
| 启动依赖 | 失败的迁移、缺失的调度器注册、遥测、链路追踪以及主节点选举问题在健康状态中保持可见 |
| 数据库 | 查询拒绝、嵌套原因、驱动错误码、事务/回滚失败以及迁移完整性问题均保持可区分 |
| 事件观察器 | 异步普通事件和通配符事件观察器的失败会传递给调用方；通知生命周期观察器的失败会降低健康评级，但不会重发已投递的消息 |
| 告警投递 | 现有的告警发件箱（alert outbox）会保留待处理的状态转换并记录投递失败（包括消费者缺失的情况） |
| 通知传输 | 诊断适配器可区分已入队、重复、消费者不可用以及发布失败等状态 |

运行时健康状态只是当前守护进程的一个有界投影，而不是第二个持久化事件存储。它最多保留 100 个活跃的诊断代码并统计重复次数。守护进程日志才是持久化记录。被淘汰的记录会被报告为投影覆盖丢失；重启会清除进程本地状态，而不会清除日志。未处理的故障不会被自动判定为已恢复。周期性任务仅在下次成功执行后才会清除其自身的诊断结论。

紧急 stderr 边界使用原生同步写入。当磁盘已满、管道已关闭或文件描述符不可写时，正在报告其他故障的守护进程宿主不会因此抛出未处理的流错误而终止。即使原始诊断问题已经解决，写入失败的次数、最近一次错误及时间戳仍会保留在 `runtime-diagnostics` 健康状态中。这些记录保存在有界内存中；存储不可用意味着它们无法被持久化记录。下一次成功的输出尝试会清除当前的输出错误，但失败计数仍会保留。Titan 日志接收器健康状态和持久化日志流水（log journal）会各自报告异步失败与提交确认；接受日志写入调用并不代表已完成持久化。

进程监控器仅观测异常，不会取代 Titan 的关停策略。致命异常并不会因为被记录到日志中就变得安全。健康状态同样不能证明应用逻辑正确：请注册领域健康检查并监控其覆盖情况。不含运行时指示器的旧版守护进程在 `doctor` 中会显示为未检查覆盖范围。

## 磁盘故障但仍在运行的主机 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

在双盘镜像阵列失去其中一侧磁盘后，服务器仍可继续响应请求。余下的磁盘会继续承担读写操作，但若再发生一次故障，整个阵列就会离线。可用空间图表或通过的应用健康检查都无法告诉你数据目前还剩几份副本。

每个 Linux 守护进程都会按照监控周期读取自身的内核存储清单。内置的 **Linux 存储降级**规则会在首次确认故障时触发一条严重告警。对于 RAID1 镜像，以下三种观测现象可能会在同一事件中同时出现。

| 内核观测项 | 运维解读 |
| --- | --- |
| `md0` 报告 `degraded=1` 且两个成员中仅有一个处于同步状态 | 该镜像阵列已失去冗余能力。 |
| `nvme1` 报告 `state=dead` | Linux 已无法继续使用该控制器。 |
| `nvme1n1` 报告 `sectors=0` | 该命名空间当前未暴露任何可用容量。 |

打开**告警**以定位上报节点。具备系统读取权限时，点击**检查存储**可直接跳转至该主机的**存储**选项卡。你也可以通过已认证的网格网络运行 `omnitron --json system --node <node-id>` 获取相同数据。内核故障信息会指明受影响的设备，硬件技术人员可据此区分究竟是硬盘损坏，还是插槽、控制器或供电问题。

重复的采样会持续更新同一事件。节点断开连接、设备不可读或镜像仍在重建时，均无法确认已恢复。一旦守护进程观测到受影响设备或其关联镜像恢复正常，便会记录一条“已解决”的状态转换。发起该事件的守护进程会通过其配置的告警接收器投递严重状态转换。节点同步后，控制器即可显示该事件。请先更新控制器，再更新受监控的节点。旧版守护进程可能只会上报可用空间而不上报硬件健康状态。

## 进程、健康状态与启动前提条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 和 Console 会将进程生命周期与应用健康状态分开展示。**运行中**表示预期进程已被观测到在线，但这并不证明其领域健康检查已通过。**健康**、**健康警告**、**不健康**和**健康状态未知**用于描述这些检查结果。被主动停止的应用其健康状态为**未运行**，而不会伪造一个探针失败状态。

技术栈详情会保留应用、物理节点以及失败或警告级别的检查项。健康的副本无法掩盖另一节点上未被观测到的副本。缺失的指标以及失败的宿主/节点读取结果会保持为未知状态。并发的本地技术栈读取操作会共享同一次宿主观测结果，并且在读取期间被替换的进程无法继承上一个进程的健康状态。CLI 和 Console 通过 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 和 `healthLabel` 使用相同的读取逻辑。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**启动前提条件**（`stack diagnose`）是一项独立的只读预检操作：它会说明启动需要什么条件或会带来哪些变更。它不会启动应用，也无法确立未来启动后的健康状态。

## 技术栈基础设施归属权 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 与 Console 的技术栈诊断在检查推断出的服务之前，会先检查资源编排权限。对于 `controller` 和 `external` 类型的基础设施归属权，**基础设施归属权**会说明由谁负责资源编排与数据库迁移，而**应用连接**在实际检查端点可达性、凭据和数据库模式之前将保持为**未知**。节点不会为了使该读数变为绿色而创建替代数据库或容器。相互冲突的基础设施声明或缺失的控制器源绑定会以配置原因阻塞诊断。请参阅[基础设施归属权](./infrastructure.md#infrastructure-ownership)。

## RPC 连接与数据复制 {#rpc-connection-and-replication}

运行 `omnitron node check <id>` 或打开**节点 → 诊断**。两者使用相同的连接状态读数。正在运行的应用、可通过 SSH 连通的机器，以及正常工作的已认证 RPC 会话，属于彼此独立的观测维度。

技术栈和发布视图会报告**已观测到清单**或**清单不可用**。后者表示控制器无法读取应用归属关系，但并不证明主机或传输链路已离线。拓扑视图会将该节点保留为**未知**，且 `stack status` 会将其清单报告为**未观测**。请使用节点诊断来区分连接故障与进程宿主不可用的情况；即使应用清单不可用，数据复制仍可能保持活跃。

| 观测状态 | 含义与后续步骤 |
| --- | --- |
| 直接连接 / 通过 SSH 连接 | 近期存在 RPC 心跳且服务凭据已通过验证；请单独检查复制状态 |
| 正在建立连接 / 正在认证 | 连接建立流程正在进行中 |
| 已断开连接 / 正在重试 | 查看传输错误、清理错误、下次重试时间及重试次数 |
| 心跳过期 | 当前可达性未知；过去的成功 ping 不能代表当前健康 |
| 正在追赶 | 投递处于活跃状态，但最早的待处理条目已滞留至少 60 秒 |
| 投递活跃，队列时长不可用 | 旧版节点会上报确认回执，但无法证明队列滞留时长；请升级节点以验证延迟 |
| 复制落后 | 有条目正在等待处理，且已连续 60 秒未收到确认回执 |
| 复制失败 | 检查上报的读取、写入或确认错误；已入队的条目仍保持待处理状态 |
| 复制状态未知 | 没有近期已认证的连接或最新的复制状态读数可用 |

主节点通常每 15 秒拉取一次。**已同步**表示队列为空。**同步跟进中**要求同时满足近期有确认回执且最早的待处理条目滞留时间低于 60 秒。仅有最新的确认回执并不足以证明这一点：大量积压的旧数据仍可能处于正在追赶状态。缺乏队列时长证据的旧版节点会显示为**投递活跃，队列时长不可用**，而不会显示为绿色的已同步状态。诊断详情包含 `oldestPendingAgeMs`、节点本地的 `lastSyncAgeMs`（用于避免时钟偏移影响），以及包含空闲时间在内的 60 秒滚动窗口上的 `deliveryRatePerSecond`。只有新确认的行才会计入进度；重复的确认回执不会刷新进度。数据库读取失败会向上传播为不可用，绝不会误报为空队列。从节点的旧版 `connected` 字段代表其可选的推送通道，不能作为主节点驱动复制的依据。失败的状态请求会显示为**不可用**并附带原因。

可选的遥测中继拥有其自身的显式观测状态，CLI 和 Console 通过 `@omnitron-dev/omnitron/relay-reading` 中的 `relayReading(data)` 以完全一致的方式对其进行解析。使用本地数据库聚合器的控制器会报告**本地数据库**，无需远程传输。已停止的中继、缺失的目标地址、传输失败或丢弃的条目均保持可见。工作节点会报告**不适用**，因为它们的日志和指标使用持久化复制发件箱（replication outbox）；请查看前文所述的确认回执证据。这是节点的显式响应，绝非根据缺失服务错误做出的推断。不支持该契约的旧版节点、认证失败以及读取失败的情况均会保持为**不可用**并附带原因，绝不会伪造零丢失计数器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 断开连接事件和心跳失败会触发重连，退避时间从 5 秒到 2 分钟不等。对等端（Peer）清理与 SSH 隧道清理独立运行，并共享 5 秒的总截止时间，因此卡住的关闭操作不会导致重试失效。替代连接会重新进行认证。只有当该对等端接受服务凭据后，`authenticated` 才会变为 true，并在断开连接时重置。来自旧对等端的响应无法覆盖其状态或确认新任务。RPC 操作不会隐式重放；只有明确标记为可重试的幂等操作才会选择启用重试。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 和 `lastPullAt`。这些时间戳描述的是轮询时的观测结果，并不对两次轮询之间的状态做出保证。Console 会每隔 5 秒刷新一次打开的诊断对话框，并在对话框处于隐藏或繁忙状态时暂停请求。

## 经典服务与已完成工作 {#classic-services-and-completed-work}

通过 `script` 启动的应用程序需在其 ecosystem 条目中声明 `readiness`。若未声明，应用将保持 `degraded` 状态并附带 `readiness_not_configured`：仅凭 `online` 无法确认就绪状态。原生引导应用程序使用 `hooks.onHealthCheck`；可选的 HTTP 探针可作为该判定结果的补充。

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

HTTP 探针要求返回预期状态码（默认为 200），拒绝重定向，并可选择精确匹配顶层 JSON 字段。这检查的是声明的契约，而非全部业务操作。前端应用请使用不带 `expect` 的 `/`；服务请使用业务域字段。响应大小上限为 64 KiB；诊断信息绝不包含响应体或 URL 查询字符串。URL 中的凭据将被拒绝。

对于经典后台工作进程，请声明一个 `heartbeat` 探针：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

**在实际工作完成后**上报，而非依赖独立于该工作的定时器：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

发生故障时应发布 `unhealthy`，附带具名的失败检查项及恢复提示。初始的 `degraded` 报告可说明首个周期尚在等待中。请 await 每次写入；该辅助函数会以原子方式替换权限模式为 0600 的文件。在未配置报告路径的监管器外部，该操作为空操作（no-op）。系统不会自动生成健康心跳。设置新鲜度限制时应涵盖实际工作时间加上正常空闲间隔；缺失、过期、格式错误或时间戳在未来的报告均会导致就绪检查失败。

Omnitron 会向每次经典启动传入 `OMNITRON_HEALTH_FILE`（基于应用的 `cwd` 解析）以及全新的 `OMNITRON_RUN_ID`。包装脚本必须继承这些变量。来自先前启动实例的报告将被拒绝。其他语言可通过原子方式发布相同的 UTF-8 JSON 契约：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 为完成时的毫秒级 Unix 时间戳；请使用实际时间，切勿直接照搬此示例。报告接受 1–32 个具名检查项，大小上限为 64 KiB。符号链接和特殊文件将被拒绝。通过的检查项无法掩盖整体失败。引导式工作进程应使用 Titan 的健康钩子，而非心跳文件。

测量由健康读取方按需驱动。并发读取共享同一次探测；结果会缓存 `intervalMs`（默认 5 秒）。配置变更或重新启动会使该缓存失效。状态转换会生成 `application.readiness.changed` 守护进程日志事件。CLI `health`、已声明的 `health-check` 探针和 Console 均使用这些相同的测量结果。添加心跳声明后，请重启对应工作进程以接收通道环境变量。

### 不可变发布版本 {#immutable-releases}

运维人员无需修改已安装的发布版本即可添加 HTTP 就绪检查。在节点的 `~/.omnitron/config.json` 中，`applicationReadiness` 将精确的限定应用名称映射到同一探针契约。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

请将此字段合并到现有守护进程配置中；切勿覆盖其他设置。受控重启守护进程后即可生效。通配符与心跳注入均会被拒绝。此配置仅在应用未声明就绪检查时作为兜底方案；应用自身声明的契约优先。原生域健康检查始终予以保留。新的应用发布版本应声明自身的契约，以便在正常发布过程中移除该运维兜底配置。

## 容器状态与栈意图 {#container-state-and-stack-intent}

Docker 指示器读取 Docker 与本地栈注册表。已启用或正在运行的本地栈所包含的容器为必需项：缺失或已停止的容器将导致健康检查失败。处于不健康（unhealthy）或启动中（starting）的健康检查状态仍保持可见。已知已禁用本地栈中正常停止的容器将被报告为有意停用（intentionally inactive）；其遗留的失败健康检查不会被视为当前故障。此检查绝不会启动、删除或重建容器。未包含在活动栈**当前协调器清单**中的已停止容器将被报告为已退役（retired）。仅凭栈名称匹配无法证明容器已退役。仍在运行的已退役容器仍会触发告警，而缺失必需容器依然会导致失败。

归属未知属于告警，并不证明该容器多余。未加载的配置、未注册的栈以及读取期望状态失败的情况均会显式呈现。在更改意图之前，请先检查项目配置、栈启动情况与容器日志。即使缓存的协调器状态声称已就绪，Docker 不可用仍会导致该指示器检查失败。所有同时存在的失败原因均会被保留。

## 域就绪状态 {#domain-readiness}

进程状态与就绪状态回答的是不同问题。`online` 仅表示受监管的进程正在运行。即使事件循环正常运转，工作进程仍可能无法提交数据或完成其业务操作。

请在引导程序中实现 `hooks.onHealthCheck(app)` 并返回公共的 `AppHealthAnswer` 契约：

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

请指明失败的依赖项或数据流名称。包含稳定的错误码、观测到的状况、对服务的影响以及下一步有效的排查方向。将这些信息通过 `checks[].message` 返回；私有的 `details` 对象不会作为诊断检查项转发。守护进程会为其加上应用/进程名称前缀，并将相同消息传递至 `omnitron health <app>` 与 Console 的应用健康视图。

- 探测实际完成的工作与数据新鲜度，而非仅探测连通性。Redis 可能在因 OOM 拒绝写入的同时仍能响应 `PING`；采集器也可能在接收事件却未提交任何事件。
- 统计每一个必需的数据流。缺失结果、过期周期与不可读的响应绝不能因为空列表或默认状态而变为健康。
- 在适配旧版健康状态结构时，保留工作进程的失败判定。切勿因适配器无法识别原因而将其提升为健康状态。
- 使用 Titan 的结构化日志记录器记录故障与恢复状态转换。包含资源标识与证据，抑制未发生变化的健康轮询日志，并避免记录密钥和原始请求载荷。
- 仅在所需工作成功后才恢复健康状态。重新连接数据源可能会使数据窗口在数分钟内处于不完整状态；在窗口可用之前请保留该说明。切勿抹除故障证据或伪造缺失数据。

若要在启动期间验证必需的 PostgreSQL 表、列和外键而无需引入 Omnitron 守护进程运行时，请从 `@omnitron-dev/omnitron/readiness`（重新导出自 `@omnitron-dev/titan-database/readiness`）导入独立的模式检查器：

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

对于已注册的实验，请将诊断适配器放置在不可变工作进程产物之外。在激活前后验证固定的产物，并仅重启受影响的工作进程。运维恢复绝不能在现有实验标识下静默创建新的实现。

## 使用同一健康契约监管维护任务 {#supervise-maintenance-with-the-same-health-contract}

当基础设施维护任务需要独立生命周期时，请将其声明为 ecosystem 应用程序。使用 Titan Scheduler 控制执行间隔、防止重叠执行并处理优雅关闭。通过 `onHealthCheck` 返回具名检查项，使 CLI 与 Console 上报相同的策略、上次完成尝试、依赖容量及恢复操作。仅凭调度器触发（tick）本身不足以证明其操作已成功。

对于持久化流管道，安全的清理策略需要同时满足时间边界以及所有消费者组的确认。将检查组位点、待处理条目与删除操作设为原子执行；由先前观测计算出的边界可能已经过期。当缺少必需的日志（journal）消费者时拒绝执行清理。限制每个周期的工作量，并在响应丢失后重新计算边界以进行重试。将可复用的维护组件默认设为观测模式；将主动删除设为显式的部署策略。

当正常写入被拒绝时，容量恢复仍必须保持可用。例如，当 Redis 因 OOM 拒绝整个写入请求时，附带在 `XADD` 上的内联流裁剪无法释放内存。请在该真实故障下测试独立清理机制，同时覆盖待处理条目、未读积压、多消费者以及在观测与执行之间创建消费者等场景。容量指示器必须读取写入预算，并在有效工作恢复之前保留该故障状态。

记录状态转换和受限的工作摘要，而非每次成功的轮询。将仅观测模式和受阻的清理显示为降级就绪状态，并附上保留数据的原因。当变更运维策略绝不能改变实验已注册的实现时，请将维护逻辑与不可变应用产物分离。同时记录生产者自身的保留限制；维护保护机制无法承诺比整个管道更强的保障。

## 统一的传输无关契约 {#one-transport-independent-contract}

从 `@omnitron-dev/omnitron/diagnostics` 导入，或在独立 Titan 应用中从 `@omnitron-dev/titan/diagnostics` 导入。

- `DiagnosticFinding`：稳定的 `id`、严重级别、标题、证据以及可选的修复建议。
- `DiagnosticEvent`：在发现项基础上增加 `eventId`、时间戳、来源、触发/恢复状态以及可选的关联/资源标识符。
- `DiagnosticSink.deliver(event)`：返回已入队或重复回执，或拒绝接收。
- `describeError`：受限且循环安全的嵌套原因格式化工具，支持 `AggregateError` 与数据库驱动错误码。`describeError(error, 0, sensitiveValues)` 还会在截断消息或嵌套原因之前对传入的凭据值进行脱敏；当子进程错误可能将凭据作为位置参数包含在内时，请使用此函数。
- `sanitizeDiagnostic`：在投递前校验契约、按白名单过滤字段、对常见凭据格式进行脱敏并限制文本与证据大小。

仅发送运维事实。凭据脱敏是一道防线，而非允许包含请求体、个人数据、SQL 字面量或任意元数据的理由。适配器不会转发原始堆栈、请求头和载荷对象。

## 可选的 Titan 通知适配器 {#optional-titan-notification-adapter}

特定即时通讯工具的集成被有意分离。通用桥接器使用已配置的 `titan-notifications` 传输层及其队列、重试策略与死信队列（DLQ）。它不会创建相互竞争的投递引擎，在显式接入并调用前也不会发送任何内容。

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

请在发布前注册消费者。消息使用 `operational.diagnostic` 类型及 `schemaVersion: 1` 元数据。默认通道为 `diagnostics.operational`；严重/错误（critical/error）事件会请求紧急/高优先级。去重基于事件标识与状态转换，采用 24 小时传输窗口。重试时请复用相同的标识。超出该窗口的投递可能会产生重复消息，接收方必须保持幂等性。已入队回执仅代表代理（broker）已确认接收。后续投递取决于消费者确认、重试及 DLQ 处理机制；系统不承诺端到端的精确一次（exactly-once）投递保障。

`DiagnosticDeliveryError` 表示没有消费者或发布未得到确认。即使其他流已接受消息，单个失败的流也会拒绝整个扇出（fan-out）操作。请使用相同的事件标识重试：已确认的流会对重试进行去重，而失败的流则可重新接收。Redis 故障和无效确认绝不会被计为重复消息。传输原因会在对凭据脱敏后予以保留，包括在发布同时发生故障的错误观察器。这使现有的持久化生产者能够保留其待处理记录，直到所有匹配的流都确认该事件。

显式去重键通过百分号编码保留标点符号。升级时，此前通过下划线替换修改过的键将开启一个新的代理去重窗口。消费者幂等性必须覆盖跨越该部署边界的重试。

## 连接现有的 Omnitron 告警发件箱 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 将 `monitoring.alertSink` 的载荷转换为共享契约。请在配置为告警接收端（alert sink）的公开方法中调用它。它在重试期间保留稳定的标识，并为触发（firing）和恢复（resolved）事件生成各自独立的事件标识。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

告警发件箱当前将严重告警的状态转换投递至已配置的接收端。此适配器不会自动转发所有日志行或运行时发现项。其时间戳记录的是适配器接收到事件的时间；原始告警标识仍可供关联使用。通讯工具路由、凭据、接收人策略及升级机制需由消费方另行添加。

## 故障注入检查清单 {#failure-injection-checklist}

测试访问被拒绝、数据库不可达、回滚失败、告警消费者缺失、事件处理器被拒绝，以及每次瞬时故障后的恢复情况。检查原始原因、健康状态和退出码，然后验证重试不会重复执行已提交的效果。[迁移保障](migrations.md)说明了所有框架层使用的事务与校验和边界。


## 存储耗尽与执行所有权 {#storage-exhaustion-and-execution-ownership}

后台状态写入失败会立即被驻留所有者观测并保留，不会变成未处理的 Promise 拒绝。所有者快照会报告待写入操作、写入失败计数以及当前的持久化错误；`execution.state-persistence` 会在 CLI 和控制台健康状态中提供相同的诊断结果。后续成功的**完整**快照或清除操作可以恢复当前状态的持久性。在此之前，所有者的状态刷新会拒绝执行，且无法认证干净关闭。

`log-sinks` 健康指标报告后端目标失败及字节缺口。`execution.log-sinks` 则报告驻留所有者的对应证据。当某个目标已满时，健康的日志仍会继续接收记录。后续成功的写入不会消除先前未确认或丢弃的字节，且健康响应中不包含自定义传输错误文本。在断言历史记录完整性之前，请先检查接收端容量和保留的日志。

仅凭后端退出码为零并不能证明这是一次有意的平台关闭。当所有者退出后，监控进程必须收到与其观测到的所有者 PID 及当前主机启动周期相匹配的 `clean:true` 回执，才能以已停止状态退出。脏回执、缺失回执或过期回执会使守护进程因对账原因保持阻塞；它绝不会在仍有存活应用进程的情况下启动另一个所有者。如果监控进程自身的状态文件无法写入，其私有状态会在内存中保留该持久化失败信息。
