---
id: "zh/omnitron/diagnostics"
slug: "/zh/docs/omnitron/diagnostics"
title: "运维诊断"
description: "解读诊断发现、追踪其证据，并在 CLI 或 Console 中验证恢复情况。"
locale: "zh"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3512aef3388b9cb2"
---

# 运维诊断 {#operational-diagnostics}

诊断必须说明故障原因、观测到的现象以及能够恢复服务的措施。Omnitron 在命令、运行时健康状态和通知适配器中均采用同一套诊断发现契约。捕获错误并不意味着恢复，代理（broker）接收消息也不代表人员已实际收到。

`doctor` 会检查完整的内部数据库模式，包括 Titan 的 `metrics_samples` 表。常规测试类型检查会验证必需的表清单是否同时涵盖继承的模块表和 Omnitron 自身的表。缺失指标表属于数据库诊断发现，而非正常的空白图表。

## 排查故障 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron --json doctor --volumes-only
omnitron --json doctor --compare-volumes baseline-volumes.json
omnitron --json doctor --storage-job policy.json
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

`doctor --volumes-only` 会按需检查已挂载的主机卷（按套接字指纹、设备和文件系统 ID 分组，并标记 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 和 `infra.health-probe`）；`--compare-volumes <file>` 用于对比已保存的卷快照（`infra.volume-comparison`）；`--storage-job <file>`（与 `--compare-volumes` 互斥）则根据单次 `OmnitronInfra.observeStorage()` 读数校验本地 `StorageJobPolicy` JSON，而不预留空间或验证写入（`data.jobCoverage`、`writeVerified: false`，覆盖不完整时会产生 `infra.storage-job` 发现；`data.complete` 仍仅反映内置检查结果）。

Console 的节点诊断会显示与 CLI 相同的健康指标。`runtime-diagnostics` 指标会保留未解决的运行时故障。展开 **Evidence and recovery**（证据与恢复）可查看原因、发生次数及后续步骤；日志链接会保留所选节点。切换节点会立即清除上一个节点的读数。在所选节点响应之前，对话框会显示加载状态，且较旧的请求不会覆盖较新的检查结果。

| 故障边界 | 证据与响应 |
| --- | --- |
| 应用程序进程 | Titan 对运行错误进行分类并控制关停；Omnitron 监控进程状态并捕获日志 |
| 守护进程 | 未处理的 rejection、未捕获的异常及启动失败会生成经过脱敏的结构化诊断信息 |
| 定时任务 | 会话清理、指标采集、告警评估、集群心跳、日志轮转及复制任务会保留失败状态，直至下一次成功运行 |
| 启动依赖 | 失败的迁移、缺失的调度器注册、遥测、链路追踪及主节点选举状态在健康状态中保持可见 |
| 数据库 | 查询拒绝、嵌套原因、驱动错误码、事务/回滚失败及迁移完整性仍可明确区分 |
| 事件观察器 | 异步常规与通配符观察器故障会传递至调用方；通知生命周期观察器故障会降低健康度，但不会重发已投递的消息 |
| 告警投递 | 现有告警发件箱会保留待处理的状态转换并记录投递失败，包括消费者缺失的情况 |
| 通知传输 | 诊断适配器可区分已入队、重复、消费者不可用及发布失败等状态 |

运行时健康状态是当前守护进程的有界投影，而非第二个持久化事件存储。它最多保留 100 个活跃诊断代码并统计重复次数。守护进程日志才是持久化记录。被淘汰的记录会报告为投影覆盖丢失；重启只会清除进程本地状态，不会清除日志。未处理的故障不会自动标记为已恢复。周期性任务仅在下次成功执行后才会清除自身的诊断发现。

紧急 stderr 边界使用原生同步写入。磁盘已满、管道已关闭或描述符不可写不会触发未处理的流错误，从而避免在报告另一项故障时导致所有者进程终止。写入失败会在 `runtime-diagnostics` 健康状态中保留其失败次数、最后一次错误及时间戳，即使原始诊断发现已解决也是如此。这些记录保存在有界内存中；存储不可用意味着它们无法被持久化记录。下一次成功的输出尝试会清除当前输出错误，但失败次数仍会保留。Titan 日志接收器（logger sink）健康状态及持久化日志（durable log journal）会各自报告异步故障和提交确认；接受一次日志调用并不代表已持久化。

进程监控器只负责观测异常，而不会替代 Titan 的关停策略。致命异常并不会因为被记录到日志就变得安全。健康状态也不等同于应用程序逻辑正确：请注册领域健康检查并监控其覆盖情况。不包含运行时指标的旧版守护进程在 `doctor` 中会显示为未检查的覆盖范围。

## 磁盘故障但仍在运行的主机 {#host-storage-health}

*自 Omnitron 0.4.15 起可用。*

在双盘镜像失去一侧磁盘后，服务器仍可继续响应请求。剩余的磁盘负责提供读写服务，但一旦再发生故障，整个阵列就会离线。可用空间图表或成功的应用健康检查都无法告诉您数据还剩几份副本。

每个 Linux 守护进程都会在监控间隔内读取自身的内核存储清单。内置的 **Linux storage degraded**（Linux 存储降级）规则会在首次确认故障时触发严重（critical）告警。对于 RAID1 镜像，以下三项观测现象可能出现在同一次事件中。

| 内核观测 | 运维解读 |
| --- | --- |
| `md0` 报告 `degraded=1`，且两个成员中仅有一个处于同步状态 | 镜像已失去冗余。 |
| `nvme1` 报告 `state=dead` | Linux 已无法再使用该控制器。 |
| `nvme1n1` 报告 `sectors=0` | 该命名空间当前未暴露任何可用容量。 |

打开 **Alerts**（告警）以识别上报节点。拥有系统读取权限时，点击 **Inspect storage**（检查存储）可直接跳转至该主机的 **Storage**（存储）选项卡。您也可以通过经过身份验证的网格网络运行 `omnitron --json system --node <node-id>` 获取相同数据。内核故障会标明受影响的设备，硬件技术人员可利用这些观测结果区分硬盘故障与插槽、控制器或电源问题。

重复采样会更新同一次事件。节点断开连接、设备不可读或镜像仍在重建均无法确认恢复。一旦守护进程观测到受影响设备或其关联镜像已恢复正常，便会记录一次已解决（resolved）状态转换。发起节点上的守护进程会通过其配置的告警接收器投递严重状态转换。当节点同步时，控制器会显示该事件。升级时请先更新控制器，再更新受监控节点。旧版守护进程可能仅上报可用空间而不上报硬件健康状态。

## 进程、健康状态与启动前提条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 和 Console 会将进程生命周期与应用健康状态分开展示。**Running**（运行中）表示观测到预期进程在线，但这并不证明其领域检查已通过。**Healthy**（健康）、**Health warning**（健康警告）、**Unhealthy**（不健康）和 **Health unknown**（健康未知）用于描述这些检查结果。有意停止的应用会显示为 **Not running**（未运行）健康状态，而不会伪造探测失败。

技术栈详情（Stack detail）会保留应用程序、物理节点以及失败或警告的检查项。健康的副本不会掩盖另一节点上未被观测到的副本。缺失的度量数据及失败的所有者/节点读取仍保持未知状态。并发的本地技术栈读取器会共享同一次所有者观测结果，且在读取期间被替换的进程不会继承上一个进程的健康状态。CLI 和 Console 均通过 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 和 `healthLabel` 使用同一套读数。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（启动前提条件，即 `stack diagnose`）是一项独立的只读预检：它会说明启动需要什么条件或会带来哪些变更。它不会启动应用程序，也无法确定未来启动后的健康状态。

## 技术栈基础设施归属 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 以及 Console 的技术栈诊断在检查推断出的服务之前，会先检查资源置备（provisioning）权限。对于 `controller` 和 `external` 基础设施归属，**Infrastructure ownership**（基础设施归属）会说明谁负责资源置备与迁移，且在实际完成端点可达性、凭据和数据库模式检查之前，**Application connections**（应用连接）会保持 **unknown**（未知）状态。节点不会为了使该读数变为绿色而创建替代数据库或容器。冲突的基础设施声明或缺失的控制器源绑定会以配置原因阻塞诊断。请参阅[基础设施归属](./infrastructure.md#infrastructure-ownership)。

## RPC 连接与复制 {#rpc-connection-and-replication}

运行 `omnitron node check <id>` 或打开 **Nodes → Diagnostics**。两者使用相同的连接读数。正在运行的应用、SSH 可达的主机以及正常工作的已认证 RPC 会话是彼此独立的观测项。

栈和发布视图会报告 **Inventory observed**（已观测到清单）或 **Inventory unavailable**（清单不可用）。后者表示控制器无法读取应用归属；它并不能证明主机或传输处于离线状态。拓扑会将该节点保留为 **unknown**（未知），且 `stack status` 会将其清单报告为 **unobserved**（未观测）。请使用节点诊断来区分连接失败与进程属主不可用的情况；在应用清单不可用时，复制仍可能保持活跃。

| 观测结果 | 含义与后续步骤 |
| --- | --- |
| 直接连接 / 通过 SSH 连接 | 存在近期 RPC 心跳且服务凭证已验证；请单独检查复制状态 |
| 正在建立连接 / 正在认证 | 正在建立连接 |
| 已断开 / 正在重试 | 查看传输错误、清理错误、下次重试时间及尝试次数 |
| 心跳过期 | 当前可达性未知；之前的 ping 成功不代表当前健康 |
| 追赶中 | 投递处于活跃状态，但最旧的待处理条目已积压至少 60 秒 |
| 投递活跃，队列时长不可用 | 较旧的节点报告了确认信息但无法证明队列时长；请升级该节点以验证延迟 |
| 复制滞后 | 存在等待中的条目，且已有 60 秒未收到确认 |
| 复制失败 | 检查报告的读取、摄取或确认错误；已入队的条目仍处于待处理状态 |
| 复制状态未知 | 没有近期已认证的连接或最新的复制读数 |

主节点通常每 15 秒拉取一次。**已同步（In sync）**表示队列为空。**保持同步中（Keeping up）**需要同时满足两项条件：近期收到确认，且最旧的待处理条目积压时间低于 60 秒。仅凭一次新的确认无法证明这一点：大量历史积压仍可能处于追赶状态。缺乏队列时长依据的较旧节点会显示**投递活跃，队列时长不可用（delivery active, queue age unavailable）**，而不是绿色的已同步状态。诊断详情包含 `oldestPendingAgeMs`、节点本地的 `lastSyncAgeMs`（以避免时钟偏移）以及过去 60 秒滚动窗口内（含空闲时间）的 `deliveryRatePerSecond`。只有新确认的行才计入进度；重复的确认不会刷新进度。数据库读取失败会向上传播为不可用状态，绝不会视为空队列。从节点遗留的 `connected` 字段代表其可选的推送通道，不能作为主节点驱动复制的依据。失败的状态请求会显示为**不可用（unavailable）**并附带原因。

可选的遥测中继拥有独立的显式观测项，CLI 与 Console 均通过 `@omnitron-dev/omnitron/relay-reading` 中的 `relayReading(data)` 对其进行一致解析。使用本地数据库聚合器的控制器会报告**本地数据库（local database）**，无需远程传输。已停止的中继、缺失的目标、传输失败或丢弃的条目都会保持可见。工作节点会报告**不适用（not applicable）**，因为它们的日志和指标使用持久化复制发件箱；请查看上文中的相关确认依据。这是一项显式的节点回复，绝非根据缺失服务错误推断的结果。不支持此契约的较旧节点、认证失败以及读取失败均会保持**不可用（unavailable）**并附带原因，不会伪造零丢失计数器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 断开连接事件和心跳失败会触发重连，退避时间从 5 秒到 2 分钟不等。对端与 SSH 隧道的清理工作独立运行，且总截止时间为 5 秒，因此阻塞的关闭操作不会导致重试失效。替换连接会重新进行认证。只有在该对端接受服务凭证后，`authenticated` 才会变为 true，并在断开连接时重置。来自旧对端的响应无法覆盖其状态或确认新工作。RPC 操作不会隐式重放；只有显式标记为可重试且幂等的操作才会启用重试。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 和 `lastPullAt`。这些时间戳描述的是观测时刻，并非两次轮询之间的保证。Console 会每 5 秒刷新一次打开的诊断对话框，并在对话框隐藏或繁忙时暂停请求。

## 经典服务与已完成工作 {#classic-services-and-completed-work}

通过 `script` 启动的应用需要在其 ecosystem 条目中声明 `readiness`。若未声明，它们将保持为 `degraded` 状态并附带 `readiness_not_configured`：仅凭 `online` 并不能确立就绪状态。原生引导应用使用 `hooks.onHealthCheck`；可选的 HTTP 探针可以补充该判定。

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

HTTP 探针要求返回预期的状态码（默认为 200），拒绝重定向，并可选择性地精确匹配顶层 JSON 字段。这检查的是已声明的契约，而非所有业务操作。对于前端，请使用不带 `expect` 的 `/`；对于服务，请使用领域字段。响应大小限制为 64 KiB；诊断信息绝不包含响应体或 URL 查询字符串。URL 中的凭证会被拒绝。

对于经典后台工作进程，请声明一个 `heartbeat` 探针：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

请**在实际完成工作后**上报，而不是在独立于该工作的定时器中上报：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

失败时应发布 `unhealthy`，并附上具名的失败检查项与恢复提示。初始的 `degraded` 报告可以说明首个周期仍在等待中。请等待（await）每次写入完成；该辅助函数会以原子方式替换一个权限为 0600 的文件。在监管器之外且未配置报告路径时，该操作为空操作。系统不会自动发送健康心跳。请将新鲜度时限设置为足以覆盖实际工作时间加上正常的空闲间隔；缺失、过期、格式错误或时间戳超前于未来的报告都会导致就绪检查失败。

Omnitron 会向每次经典启动传入 `OMNITRON_HEALTH_FILE`（相对于应用的 `cwd` 解析）和全新的 `OMNITRON_RUN_ID`。包装脚本必须继承这些环境变量。来自更早一次启动的报告将被拒绝。其他语言也可以按原子方式发布相同的 UTF-8 JSON 契约：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 为完成时的毫秒级 Unix 时间戳；请使用实际时间，而非此示例值。报告支持 1–32 个具名检查项，且大小不超过 64 KiB。符号链接和特殊文件会被拒绝。整体失败无法通过部分通过的检查项来掩盖。引导式工作进程使用 Titan 的健康钩子，而非心跳文件。

测量由健康状态读取方按需驱动。并发读取会共享同一次探测；结果会缓存 `intervalMs` 时长（默认 5 秒）。配置变更或重新启动会使该缓存失效。状态转换会产生 `application.readiness.changed` 守护进程日志事件。CLI `health`、已声明的 `health-check` 探针以及 Console 都使用相同的测量结果。添加心跳声明后，请重启其工作进程以接收通道环境变量。

### 不可变发布 {#immutable-releases}

运维人员无需编辑已安装的发布版本即可添加 HTTP 就绪检查。在节点的 `~/.omnitron/config.json` 中，`applicationReadiness` 将精确的限定应用名称映射到相同的探针契约。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

请将该字段合并到现有的守护进程配置中，不要覆盖其他设置。受控的守护进程重启会使其生效。通配符和心跳注入将被拒绝。这仅作为应用未声明就绪检查时的兜底方案；应用自身声明的配置优先级更高。原生领域健康检查始终会被保留。新的应用发布版本应声明其自身的契约，以便在正常发布过程中移除此运维兜底配置。

## 容器状态与栈意图 {#container-state-and-stack-intent}

Docker 指示器会读取 Docker 与本地栈注册表。已启用或正在运行的本地栈中的容器是必需的：缺失或已停止的容器会导致健康检查失败。处于 unhealthy 或 starting 状态的健康检查会保持可见。属于已知已禁用本地栈且正常停止的容器会被报告为刻意处于非活动状态；其之前的失败健康检查不会被视为当前故障。此过程绝不会启动、删除或重建容器。未包含在其活跃栈的**当前协调器清单（current reconciler inventory）**中的已停止容器会被报告为已退役。仅凭栈名称匹配无法证明容器已退役。仍在运行的已退役容器仍会显示为警告，而缺失的必需容器仍会导致失败。

未知归属是一项警告，并不证明容器是多余的。未加载的配置、未注册的栈以及失败的期望状态读取都会保持显式可见。在更改意图之前，请检查项目配置、栈启动状态和容器日志。即使缓存的协调器状态声称已就绪，Docker 不可用也会导致该指示器失败。所有同时发生的失败原因都会被保留。

## 领域就绪性 {#domain-readiness}

进程状态和就绪性回答的是不同的问题。`online` 表示受监管的进程正在运行。即使工作进程的事件循环正常，它仍可能无法提交数据或完成业务操作。

在引导程序中实现 `hooks.onHealthCheck(app)` 并返回公开的 `AppHealthAnswer` 契约：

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

请明确指出失败的依赖或数据流名称。包含稳定的错误码、观测到的状况、对服务的影响以及下一步有效的排查方向。将这些信息放在 `checks[].message` 中返回；私有的 `details` 对象不会作为诊断检查项进行转发。守护进程会为这些消息添加应用/进程名称前缀，并将其同步传递至 `omnitron health <app>` 和 Console 的应用健康视图。

- 探测成功完成的工作与数据新鲜度，而非仅探测连通性。Redis 可能在因 OOM 拒绝写入的同时仍能响应 `PING`；收集器也可能接收了事件却未提交其中任何一条。
- 覆盖每一个必需的数据流。绝不能因为空列表或默认状态，而让缺失结果、过期周期或不可读的响应被判定为健康。
- 在适配旧版健康数据结构时，保留工作进程的失败判定。切勿因为适配器无法识别原因而将其提升为健康状态。
- 使用 Titan 的结构化日志记录器记录故障和恢复状态转换。包含资源标识与依据，抑制未发生变化的健康轮询日志，并避免记录密钥和原始请求载荷。
- 仅在所需工作成功后才恢复健康状态。重新连接数据源可能会使数据窗口在数分钟内处于不完整状态；在窗口可用之前请保留该说明。不要抹除故障依据或捏造缺失数据。

若要在不重复探测的情况下将已完成的领域检查汇总为单个 `AppHealthAnswer`（同时保留可容忍的非关键失败），请使用从 `@omnitron-dev/omnitron/health` 导出的 `aggregateAppHealth(checks, { running, nonCritical })`。

若要在启动期间验证所需的 PostgreSQL 表、列和外键而不引入 Omnitron 守护进程运行时，请从 `@omnitron-dev/omnitron/readiness` 导入独立的架构检查器（由 `@omnitron-dev/titan-database/readiness` 重新导出）：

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

对于已注册的实验，请将诊断适配器放置在不可变的工作进程制品之外。在激活前后验证所固定的制品，并且仅重启受影响的工作进程。运维恢复操作绝不能在现有实验标识下静默创建新的实现。

## 使用相同的健康契约监督维护任务 {#supervise-maintenance-with-the-same-health-contract}

当基础设施维护需要独立生命周期时，请将其声明为生态应用。使用 Titan Scheduler 管理执行间隔、防重叠和停机。通过 `onHealthCheck` 返回具名检查项，从而使 CLI 与 Console 报告相同的策略、上次已完成的尝试、依赖容量及恢复操作。仅凭调度器触发（tick）本身并不能证明其操作已经成功。

对于持久流管道，安全的清理策略必须同时具备时间边界以及所有消费者组的确认。将消费者组位置和待处理条目的检查与删除操作原子化执行；由前一次观测计算出的边界可能已经过期。当所需的日志消费者缺失时拒绝执行清理。限制每个周期的工作量，并在丢失响应后通过重新计算边界来进行重试。可复用的维护组件应默认处于观测模式；将主动删除设为显式的部署策略。

当正常写入被拒绝时，必须依然能够执行容量恢复。例如，当 Redis 因 OOM 拒绝整个写入请求时，附加在 `XADD` 上的内联流裁剪（inline stream trimming）无法释放内存。请在该真实故障场景下测试独立清理逻辑，同时也应测试待处理条目、未读积压、多消费者以及在观测与执行之间创建消费者的场景。容量指示器必须读取写入预算，并在有效工作恢复之前保留该故障状态。

记录状态转换和有界的工作摘要，而非每一次成功的轮询。将仅观测模式和被阻塞的清理展示为降级就绪状态（degraded readiness），并附带保留数据的原因。当变更运维策略不得改变实验已注册的实现时，应将维护组件与不可变的应用制品分离。同时记录生产者自身的保留限制；维护保护机制无法提供比整个管道更强的保证。

## 统一的传输无关契约 {#one-transport-independent-contract}

从 `@omnitron-dev/omnitron/diagnostics` 导入，或在独立的 Titan 应用中从 `@omnitron-dev/titan/diagnostics` 导入。

- `DiagnosticFinding`：稳定的 `id`、严重级别、标题、证据以及可选的修复建议。
- `DiagnosticEvent`：在诊断发现（finding）的基础上包含 `eventId`、时间戳、来源、触发/已解决（raised/resolved）状态以及可选的关联/资源标识符。
- `DiagnosticSink.deliver(event)`：返回已入队（queued）/重复（duplicate）回执，或拒绝（reject）。
- `describeError`：有界且防循环引用的嵌套原因格式化工具，支持 `AggregateError` 和数据库驱动错误码。`describeError(error, 0, sensitiveValues)` 还会先对传入的凭据值进行脱敏，然后再截断消息或嵌套原因；当子进程错误可能将凭据作为位置参数包含在内时，请使用该方法。
- `sanitizeDiagnostic`：在投递前校验契约、按白名单过滤字段、对常见凭据格式进行脱敏并限制文本与证据的大小。

仅发送运维事实。凭据脱敏是一种防御措施，并不意味着允许包含请求体、个人数据、SQL 字面量或任意元数据。适配器不会转发原始堆栈、请求头和负载对象。

## 可选的 Titan 通知适配器 {#optional-titan-notification-adapter}

特定即时通讯工具的集成被有意分离。通用桥接器使用已配置的 `titan-notifications` 传输层及其队列、重试策略和死信队列（DLQ）。它不会创建相互竞争的投递引擎，并且在被显式连接和调用之前不会发送任何内容。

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

在发布之前先注册消费者。消息使用 `operational.diagnostic` 类型和 `schemaVersion: 1` 元数据。默认通道为 `diagnostics.operational`；critical/error 事件会请求 urgent/high 优先级。去重机制基于事件标识与状态转换，并采用 24 小时的传输窗口。在重试时请复用相同的标识。超过该窗口的投递可能会重复，因此接收方必须保持幂等性。已入队回执仅表示消息代理（broker）已接收。后续投递取决于消费者确认、重试和 DLQ 处理；该机制不承诺端到端的精确一次（exactly-once）保证。

`DiagnosticDeliveryError` 表示没有消费者或发布未得到确认。只要有一个流失败，整个扇出（fan-out）就会被拒绝，即使其他流已接收该消息。请使用相同的事件标识进行重试：已确认的流会对重试进行去重，而失败的流则可以接收该消息。Redis 故障和无效确认绝不会被计为重复。传输层原因会在脱敏凭据后保留下来，包括发布过程中同时发生的错误观测器故障。这使得现有的持久生产者能够保留其待处理记录，直到所有匹配的流都确认该事件为止。

显式去重键会通过百分号编码保留标点符号。在升级时，先前通过下划线替换修改过的键将开启一个新的代理去重窗口。消费者幂等性必须能够覆盖跨越该部署边界的重试。

## 连接现有的 Omnitron 告警发件箱 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 将 `monitoring.alertSink` 的负载转换为共享契约。请在配置为告警接收端（alert sink）的暴露方法中调用它。它会在重试间保持稳定的标识，并为触发（firing）和已解决（resolved）状态生成各自独立的事件标识。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

告警发件箱目前将关键告警状态转换投递到已配置的接收端。该适配器不会自动转发所有日志行或运行时诊断发现。其时间戳记录的是适配器接收到消息的时刻；原始告警标识仍可用于关联分析。消息路由、凭据、接收者策略和告警升级属于消费端职责，需要单独添加。

## 故障注入检查清单 {#failure-injection-checklist}

测试拒绝访问、数据库不可达、回滚失败、告警消费者缺失、事件处理器拒绝以及每次瞬态故障后的恢复。检查原始原因、健康状态和退出码，然后验证重试不会重复执行已提交的效果。[迁移保证](migrations.md)说明了所有框架层所使用的事务与校验和边界。


## 存储耗尽与执行所有权 {#storage-exhaustion-and-execution-ownership}

后台状态写入失败会被立即观测到并由常驻所有者（resident owner）保留，而不会变成未处理的 Promise 拒绝。所有者快照会报告待处理写入、失败写入计数以及当前的持久化错误；`execution.state-persistence` 会在 CLI 和 Console 健康检查中提供相同的诊断发现。后续一次成功的**完整**快照或清除操作可以恢复当前状态的持久性。在此之前，所有者的状态刷写（flush）会拒绝执行，且无法认证干净停机。

`log-sinks` 健康指示器报告后端目标故障与字节缺口。`execution.log-sinks` 则报告常驻所有者的同等证据。当另一个目标已满时，健康的日志仍会继续接收记录。后续成功的写入不会消除先前未确认或被丢弃的字节，且健康响应中不包含自定义传输错误文本。在断言历史记录完整性之前，请先检查接收端容量和保留的日志。

仅凭后端退出码为零并不能证明平台是有意停机的。当所有者进程消失时，监督器要求先获得与其观测到的所有者 PID 及当前主机启动周期相匹配的 `clean:true` 回执，然后才能以已停止状态退出。脏回执、缺失或过期的回执会使守护进程（guardian）保持阻塞状态并附带对账原因；它绝不会在仍有存活应用进程的情况下启动另一个所有者。如果监督器自身的状态文件无法写入，其私有状态会在内存中保留该持久化失败信息。

在配置了虚拟 `storageRoots` 的托管主节点上，`ControllerMetricsStorage` 通过在低于 `1/16` 预留水位线时推迟 PostgreSQL 指标写入（同时保持保留期清理持续运行）并对重复的周期性仪表指标进行节流（`sampledOut` 与 `droppedSamples`；参见[虚拟主机预留保护](./observability.md#virtual-host-reserve-protection)）来保护主机预留空间。由 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 支持的受信任批处理调度器在达到日志配额或槽位上限时会抛出 `StorageJournalFullError`（`reason: 'limit' | 'storage'`）；在容量拒绝期间保留已就绪的带版本预留，直到通过 `declineReady` 验证撤回；暴露 `recoverCommitted`（可选通过 `guardStorageRecovery` / `readStorageRecovery` 和 `storageRecoveryDigest` 分配独占接收端会话）；在 `TrustedJournal` 上提供可选启用的 `retainCommit: true` 提交回执（`readCommitted` 与 `acknowledgeStorageCommit` 共享 256 个控制器槽位）以及只读的 `readObligation` 和 `readClaim`（用于有凭据的 `storage-job/2` 审批）；通过 `bindStorageJob(...)` 句柄上的 `reconcile(id)` 对账中断的提交而不签发新预留；并通过 `@omnitron-dev/omnitron/storage-bootstrap` 挂载专用的受信任工作器。
