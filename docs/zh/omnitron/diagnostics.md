---
id: "zh/omnitron/diagnostics"
slug: "/zh/docs/omnitron/diagnostics"
title: "运维诊断"
description: "解读诊断发现、追踪其证据并在 CLI 或 Console 中验证恢复情况。"
locale: "zh"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "b73d3253f089d60e"
---

# 运维诊断 {#operational-diagnostics}

诊断结果必须说明发生了什么故障、观测到了什么现象，以及如何恢复服务。Omnitron 在命令、运行时健康检查和通知适配器中使用同一套发现契约（finding contract）。捕获故障并不意味着已经恢复，消息代理（broker）接收消息也不意味着相关人员已经收到通知。

`doctor` 会检查完整的内部数据库模式（schema），包括 Titan 的 `metrics_samples` 表。常规测试类型检查会验证必需表列表是否同时覆盖继承的模块表和 Omnitron 自有表。缺失指标表属于数据库异常发现，而非健康的空图表。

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

`doctor --volumes-only` 会按需检查已挂载的主机卷（按套接字指纹、设备和文件系统 ID 分组，标记 `capacityVaries`、`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity` 和 `infra.health-probe`）；`--compare-volumes <file>` 用于对比已保存的卷快照（`infra.volume-comparison`）；而 `--storage-job <file>`（与 `--compare-volumes` 互斥）则会根据单次 `OmnitronInfra.observeStorage()` 读数检查本地 `StorageJobPolicy` JSON，而不预留空间或验证写入（`data.jobCoverage`、`writeVerified: false`，覆盖不完整时会产生 `infra.storage-job` 发现；`data.complete` 仍仅反映内置检查结果）。

Console 的节点诊断会显示与 CLI 相同的健康指标。`runtime-diagnostics` 指标会保留未解决的运行时故障。展开 **Evidence and recovery**（证据与恢复）可查看原因、发生次数和后续步骤；日志链接会保留当前所选的节点。切换节点会立即清除上一个节点的读数。在所选节点响应之前，对话框会显示加载状态，且较旧的请求不会覆盖较新的检查结果。

| 故障边界 | 证据与响应 |
| --- | --- |
| 应用进程 | Titan 负责对运维错误进行分类并控制关停；Omnitron 负责监督进程状态并捕获日志 |
| 守护进程（Daemon） | 未处理的 Promise 拒绝、未捕获的异常和启动失败会生成结构化、经脱敏处理的诊断信息 |
| 定时任务 | 会话清理、指标采集、告警评估、集群心跳、日志轮转与复制会保留失败状态，直至下一次成功运行 |
| 启动依赖 | 失败的迁移、缺失的调度器注册、遥测、链路追踪和 Leader 选举问题会持续在健康状态中可见 |
| 数据库 | 查询拒绝、嵌套原因、驱动错误码、事务/回滚失败以及迁移完整性问题均保持可区分 |
| 事件观察器 | 异步常规与通配符故障会传递给调用方；通知生命周期观察器故障会降级健康状态，但不会重发已投递的消息 |
| 告警投递 | 现有告警发件箱（outbox）会保留待处理的转换，并记录投递失败（包括消费者缺失的情况） |
| 通知传输 | 诊断适配器会区分已入队、重复、消费者不可用以及发布失败 |

运行时健康状态是当前守护进程的有界投影，而非第二个持久化事件存储。它最多保留 100 个活跃诊断代码并统计重复次数。守护进程日志才是持久化记录。被淘汰的记录会报告为投影覆盖丢失；重启会清除进程本地状态，但不会清除日志。未处理的故障不会自动声明为已恢复。周期性任务仅在下一次成功执行后才会清除自身的异常发现。

紧急 stderr 边界使用原生同步写入。磁盘已满、管道关闭或描述符不可写都不会触发未处理的流错误，从而避免在报告其他故障时导致所有者进程终止。即使在原始异常发现解决后，写入失败仍会在 `runtime-diagnostics` 健康状态中保留其次数、最后一次错误和时间戳。这些记录保存在有界内存中；存储不可用意味着它们不会被持久化记录。下一次成功的输出尝试会清除当前的输出错误，但失败次数仍会保留。Titan 日志接收器（logger sink）健康状态与持久化日志（durable log journal）会各自报告其异步失败和提交确认；接受日志调用并不证明已完成持久化。

进程监视器会观测异常，但不会替代 Titan 的关停策略。记录致命异常并不会使其变得安全。健康状态正常也不能证明应用程序完全正确：请注册领域健康检查并监控其覆盖情况。不包含运行时指标的旧版守护进程在 `doctor` 中会显示为未检查的覆盖范围。

## 运行中主机的磁盘故障 {#host-storage-health}

*自 Omnitron 0.4.15 起可用。*

当双盘镜像中的一侧发生故障时，服务器仍可继续响应请求。剩余磁盘可继续提供读写服务，但若再发生一次故障，整个阵列就会离线。空闲空间图表或成功的应用程序健康检查都无法告诉您数据还剩多少份副本。

每个 Linux 守护进程都会按监控间隔读取自身的内核存储清单。内置的 **Linux storage degraded** 规则会在首次确认故障时触发严重（critical）告警。对于 RAID1 镜像，同一次事件中可能会出现以下三项观测结果。

| 内核观测结果 | 运维人员解读 |
| --- | --- |
| `md0` 报告 `degraded=1` 且两个成员中仅一个处于同步状态 | 镜像已失去冗余能力。 |
| `nvme1` 报告 `state=dead` | Linux 无法再使用该控制器。 |
| `nvme1n1` 报告 `sectors=0` | 该命名空间当前未暴露任何可用容量。 |

打开 **Alerts**（告警）以识别上报故障的节点。拥有系统读取权限时，点击 **Inspect storage**（检查存储）可直接进入该主机的 **Storage**（存储）选项卡。通过经过身份验证的 Mesh 网络，可使用 `omnitron --json system --node <node-id>` 获取相同数据。内核故障会指明受影响的设备。硬件技术人员可根据这些观测结果区分是驱动器故障，还是插槽、控制器或电源问题。

重复采样会更新同一事件。节点断开连接、设备不可读或仍在重建中的镜像均无法确认恢复。一旦守护进程观测到受影响设备或其关联镜像已恢复，就会记录一条已解决（resolved）的状态转换。发起该事件的守护进程会通过其配置的告警接收器投递严重状态转换。当节点同步后，控制器会显示该事件。请先更新控制器，再更新受监控节点。旧版守护进程可能仅报告空闲空间，而不报告硬件健康状态。

## 进程、健康状态与启动前提条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 和 Console 会将进程生命周期与应用健康状态分开显示。**Running**（运行中）表示观测到预期进程在线，但并不证明其领域检查已通过。**Healthy**（健康）、**Health warning**（健康警告）、**Unhealthy**（不健康）和 **Health unknown**（健康未知）用于描述这些检查结果。刻意停止的应用程序其健康状态为 **Not running**（未运行），而不会伪造探测失败。

栈详情会保留应用、物理节点以及失败或警告的检查项。健康的副本无法掩盖另一节点上未被观测到的副本。缺失的测量数据以及失败的所有者/节点读取操作仍保持未知状态。并发的本地栈读取器会共享同一次所有者观测结果，且在读取过程中被替换的进程无法继承上一个进程的健康状态。CLI 和 Console 通过 `@omnitron-dev/omnitron/stack-reading` 中的 `stackHealthReading` 和 `healthLabel` 使用相同的读数。

```typescript
import { stackHealthReading, healthLabel } from '@omnitron-dev/omnitron/stack-reading';

type StackHealthInput = Parameters<typeof stackHealthReading>[0];

export function formatStackHealth(observation?: StackHealthInput) {
  const reading = stackHealthReading(observation);
  return `${healthLabel(reading.status)}: ${reading.detail}`;
}
```

**Start prerequisites**（启动前提条件，即 `stack diagnose`）是一项独立的只读预检：它会说明启动需要什么条件或会带来什么变更。它不会启动应用程序，也无法确定未来启动后的健康状态。

## 栈基础设施归属 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 和 Console 的栈诊断会在检查推断出的服务之前先检查置备（provisioning）权限。对于 `controller` 和 `external` 基础设施归属，**Infrastructure ownership**（基础设施归属）会说明谁负责置备/迁移，且在实际检查过端点可达性、凭据和模式（schema）之前，**Application connections**（应用连接）会保持为 **unknown**。节点不会为了使该读数变绿而创建替代数据库或容器。冲突的基础设施声明或缺失的控制器源绑定会因配置原因而阻塞诊断。请参阅[基础设施归属](./infrastructure.md#infrastructure-ownership)。

## RPC 连接与复制 {#rpc-connection-and-replication}

运行 `omnitron node check <id>` 或打开 **Nodes → Diagnostics**。两者使用相同的连接读数。正在运行的应用程序、可通过 SSH 访问的机器以及可用的已认证 RPC 会话是相互独立的观测维度。

栈（stack）和发布（release）视图会报告 **已观测到清单（Inventory observed）** 或 **清单不可用（Inventory unavailable）**。后者表示控制器无法读取应用程序的所有权信息；它并不证明主机或传输层已离线。拓扑会将该节点保留为 **unknown**，且 `stack status` 会将其清单报告为 **unobserved**。请使用节点诊断来区分连接故障与进程所有者不可用；当应用程序清单不可用时，复制仍可能处于活动状态。

| 观测状态 | 含义与后续步骤 |
| --- | --- |
| 直接连接 / 通过 SSH 连接 | 存在近期的 RPC 心跳且服务凭据已验证；请单独检查复制状态 |
| 正在建立连接 / 正在认证 | 连接建立正在进行中 |
| 已断开连接 / 正在重试 | 查看传输错误、清理错误、下次重试时间及重试次数 |
| 心跳过期 | 当前可达性未知；过去成功的 ping 不代表当前健康 |
| 正在追赶（Catching up） | 投递处于活动状态，但最早的待处理条目已滞留至少 60 秒 |
| 投递活动，队列时长不可用 | 较旧版本的节点报告了确认（acknowledgement），但无法证明队列时长；请升级该节点以验证延迟 |
| 复制落后 | 有条目正在等待处理，且已连续 60 秒未收到确认 |
| 复制失败 | 检查报告的读取、摄取或确认错误；已入队的条目仍处于待处理状态 |
| 复制未知 | 没有近期的已认证连接或最新的复制读数可用 |

主节点（master）通常每 15 秒拉取一次。**已同步（In sync）** 表示队列为空。**保持同步（Keeping up）** 需要同时满足：存在近期的确认，且最早的待处理条目滞留时间低于 60 秒。仅凭最新的确认无法证明这一点：积压了大量旧数据的队列仍可能处于追赶状态。没有队列时长证据的旧版本节点会显示为 **投递活动，队列时长不可用（delivery active, queue age unavailable）**，而不是绿色的同步状态。诊断详情包含 `oldestPendingAgeMs`、节点本地的 `lastSyncAgeMs`（用于避免时钟偏移），以及包含空闲时间在内的 60 秒滚动窗口上的 `deliveryRatePerSecond`。仅新确认的行会计入进度；重复的确认不会刷新进度。数据库读取失败会传播为不可用，而绝不会表现为空队列。从节点（slave）的旧版 `connected` 字段代表其可选的推送通道，不能作为主节点驱动复制的证据。失败的状态请求会显示为 **不可用（unavailable）** 并附带原因。

可选的遥测中继（telemetry relay）具有独立的显式观测结果，CLI 和 Console 通过来自 `@omnitron-dev/omnitron/relay-reading` 的 `relayReading(data)` 以相同方式进行解析。使用本地数据库聚合器的控制器无需远程传输即可报告 **local database**。已停止的中继、缺失的目标、传输失败或被丢弃的条目均保持可见。工作进程（worker）会报告 **not applicable**，因为它们的日志和指标使用持久化复制发件箱（outbox）；请检查上文所述的确认证据。这是显式的节点回复，绝不会根据缺少服务错误来反向推断。不包含此契约的旧版本节点、认证失败和读取失败仍会保持为 **unavailable** 并附带原因，不会伪造零丢失计数器。

```typescript
import { relayReading } from '@omnitron-dev/omnitron/relay-reading';

type NodeRelayStats = Parameters<typeof relayReading>[0];

export function summarizeRelay(stats: NodeRelayStats) {
  const view = relayReading(stats);
  return `[${view.state}] ${view.label} — ${view.detail}`;
}
```

Netron 断开连接事件和心跳失败会触发带有退避机制的重连（退避时间从 5 秒到 2 分钟不等）。对等端和 SSH 隧道的清理工作独立运行，且具有总计 5 秒的超时截止时间，因此卡住的关闭操作不会导致重试失效。替代连接会重新进行认证。仅当对等端接受服务凭据后，`authenticated` 才会变为 true，并在断开连接时重置。来自旧对等端的响应无法覆盖其状态或确认新工作。RPC 操作不会隐式重放；只有显式标记为可重试的幂等操作才会启用重试。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 和 `lastPullAt`。这些时间戳描述的是轮询时的观测结果，而非轮询间隔期间的保证状态。Console 每 5 秒刷新一次打开的诊断对话框，并在对话框处于隐藏或忙碌状态时暂停请求。

## 经典服务与已完成的工作 {#classic-services-and-completed-work}

通过 `script` 启动的应用程序会在其 ecosystem 配置项中声明 `readiness`。若未声明，它们将保持 `degraded` 状态并带有 `readiness_not_configured`：仅凭 `online` 并不能确立就绪状态。原生引导（bootstrap）应用程序使用 `hooks.onHealthCheck`；可选的 HTTP 探针可以对该判定结果进行补充。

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

HTTP 探针要求返回预期状态码（默认为 200），拒绝重定向，并可选择性地精确匹配顶层 JSON 字段。这检查的是已声明的契约，而非全部业务操作。对于前端，请使用不带 `expect` 的 `/`；对于服务，请使用领域字段。响应大小上限为 64 KiB；诊断信息绝不会包含响应体或 URL 查询字符串。URL 中的凭据会被拒绝。

对于经典的后台工作进程（worker），请声明一个 `heartbeat` 探针：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

应在**真正完成工作之后**报告，而不是在与该工作无关的定时器中报告：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

发生故障时应发布带有具名失败检查项及恢复提示的 `unhealthy` 状态。初始的 `degraded` 报告可以说明首个周期仍在等待中。请 await 每次写入；该辅助函数会原子性地替换权限为 mode-0600 的文件。在监控器（supervisor）外部未配置报告路径时，它是一个空操作（no-op）。系统不存在自动的健康心跳。请将新鲜度（freshness）限制设置为足以覆盖实际工作时长及其正常空闲间隔；缺失、过期、格式错误或时间戳位于未来的报告都会导致就绪检查失败。

Omnitron 会向每个经典启动项传递 `OMNITRON_HEALTH_FILE`（相对于应用程序的 `cwd` 解析）以及一个全新的 `OMNITRON_RUN_ID`。包装脚本（wrapper）必须继承这些变量。来自先前启动实例的报告将被拒绝。其他语言也可以原子性地发布相同的 UTF-8 JSON 契约：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 是任务完成时的 Unix 毫秒时间戳；请使用实际时间，切勿直接使用此示例值。报告支持 1–32 个具名检查项，且最大不超过 64 KiB。符号链接和特殊文件会被拒绝。整体失败不能通过某些通过的检查项来掩盖。引导工作进程使用 Titan 的健康钩子，而非心跳文件。

测量由健康检查读取方按需触发。并发读取会共享同一次探测；结果会缓存 `intervalMs`（默认为 5 秒）。配置更改或重新启动会使该缓存失效。状态转换会生成 `application.readiness.changed` 守护进程日志事件。CLI `health`、已声明的 `health-check` 探针以及 Console 均使用这些相同的测量结果。添加心跳声明后，请重启其工作进程以接收通道环境变量。

### 不可变发布 {#immutable-releases}

运维人员无需编辑已安装的发布版本即可添加 HTTP 就绪检查。在节点的 `~/.omnitron/config.json` 中，`applicationReadiness` 将精确的限定应用程序名称映射到相同的探针契约。例如：

```json
{
  "applicationReadiness": {
    "project/production/service": {
      "probes": [{ "name": "service HTTP", "type": "http", "url": "http://127.0.0.1:4720/health", "expect": { "status": "ok" } }]
    }
  }
}
```

请将该字段合并到现有的守护进程配置中；不要替换其他设置。受控的守护进程重启会使其生效。通配符和心跳注入均会被拒绝。这是当应用程序没有就绪声明时的回退方案；应用程序自身拥有的声明具有更高优先级。原生领域健康检查始终会被保留。新的应用程序发布版本应当声明其自身的契约，以便在常规发布流程中移除此运维回退配置。

## 容器状态与栈意图 {#container-state-and-stack-intent}

Docker 指示器会读取 Docker 与本地栈注册表。已启用或正在运行的本地栈的容器是必需的：缺失或已停止的容器会导致健康检查失败。unhealthy 或 starting 状态的健康检查仍保持可见。属于已知已禁用本地栈的干净停止容器会被报告为有意处于非活动状态；其先前失败的健康检查不会被视为当前故障。此机制绝不会启动、删除或重建容器。未包含在其活动栈的**当前协调器清单（current reconciler inventory）**中的已停止容器会被报告为已退役（retired）。仅凭匹配的栈名称不能证明其已退役。仍在运行的已退役容器仍会作为警告处理，而缺失的必需容器仍会导致检查失败。

未知的所有权会作为警告处理，而非证明该容器是不必要的。未加载的配置、未注册的栈以及失败的期望状态读取均会保持显式状态。在更改意图之前，请先检查项目配置、栈启动过程和容器日志。即使缓存的协调器状态声称已就绪，Docker 不可用也会导致该指示器失败。所有同时发生的失败原因都会被保留。

## 领域就绪性 {#domain-readiness}

进程状态和就绪性回答的是不同的问题。`online` 表示受监控的进程正在运行。一个事件循环正常工作的工作进程仍然可能无法提交数据或完成其业务操作。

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

指出失败的依赖项或数据流。包含稳定的错误码、观测到的状况、对服务的影响以及下一步有用的排查动作。将这些信息返回在 `checks[].message` 中；私有的 `details` 对象不会作为诊断检查项进行转发。守护进程会为其加上应用程序/进程名称前缀，并将相同的信息传递到 `omnitron health <app>` 和 Console 的应用程序健康视图。

- 探测成功的工作成果与数据新鲜度，而不仅仅是连通性。Redis 可以在回答 `PING` 的同时因 OOM 拒绝写入；采集器可以在未提交任何事件的情况下持续接收事件。
- 涵盖每一个必需的数据流。缺失的结果、过期的周期以及不可读的响应绝不能通过空列表或默认状态变为健康。
- 在适配较旧的健康检查结构时，保留工作进程的失败判定。切勿因为适配器无法识别原因而将其提升为健康状态。
- 使用 Titan 的结构化日志记录器记录故障和恢复转换。包含资源标识和证据，抑制未发生变化的健康轮询日志，并避免记录凭据和原始请求负载。
- 仅在必需的工作成功完成后再恢复健康状态。重新连接数据源可能会使数据窗口在数分钟内处于不完整状态；在窗口可用之前，请保留该说明。切勿抹除失败证据或编造缺失数据。

要在不重复执行探测的情况下将已完成的领域检查汇总为单个 `AppHealthAnswer`（同时保留可容忍的非关键故障），请使用从 `@omnitron-dev/omnitron/health` 导出的 `aggregateAppHealth(checks, { running, nonCritical })`。

要在启动期间验证所需的 PostgreSQL 表、列和外键，而不引入 Omnitron 守护进程运行时，请从 `@omnitron-dev/omnitron/readiness`（重新导出自 `@omnitron-dev/titan-database/readiness`）导入独立的模式检查器：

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

对于已注册的实验（experiment），请将诊断适配器放置在不可变工作进程产物（artifact）之外。在激活前后验证已固定的产物，并仅重启受影响的工作进程。运维恢复绝不能在现有实验标识下静默创建新的实现。

## 使用同一健康契约监督维护任务 {#supervise-maintenance-with-the-same-health-contract}

当基础设施维护需要独立生命周期时，请将其声明为生态应用。使用 Titan Scheduler 处理执行间隔、防重叠和关闭流程。通过 `onHealthCheck` 返回具名检查，使 CLI 和 Console 报告相同的策略、上次完成尝试、依赖容量以及恢复操作。仅凭调度器触发一次并不足以证明其操作已成功。

对于持久化流管道，安全的清理策略需要同时具备存活时间边界以及所有消费者组的确认。将消费组位置和待处理条目的检查与删除操作置于同一原子操作中；由先前观测计算出的边界可能已经过时。当缺少必需的日志消费者时，应拒绝执行清理。限制每个周期的工作量，并在响应丢失后通过重新计算边界来重试。可复用的维护组件默认应处于观测模式；将主动删除设为显式的部署策略。

当正常写入被拒绝时，必须仍然能够进行容量恢复。例如，当 Redis 因 OOM 拒绝整个写入请求时，附加在 `XADD` 上的内联流裁剪无法释放内存。请在上述真实故障场景下测试独立清理逻辑，同时覆盖待处理条目、未读积压、多消费者以及观测与执行之间新创建消费者的情况。容量指标必须读取写入预算，并在有效工作恢复之前持续保留该故障状态。

记录状态转换和受限的工作摘要，而不是记录每一次成功的轮询。将仅观测模式和受阻的清理显示为就绪状态降级，并附带保留数据的原因。当更改运维策略不应改变实验已注册的实现时，请将维护逻辑与不可变的应用产物分离开来。同时还要记录生产者自身的保留限制；维护防护机制无法提供比整个管道更强的保证。

## 传输无关的统一契约 {#one-transport-independent-contract}

从 `@omnitron-dev/omnitron/diagnostics` 导入，或在独立的 Titan 应用中从 `@omnitron-dev/titan/diagnostics` 导入。

- `DiagnosticFinding`：包含稳定的 `id`、严重级别、标题、证据以及可选的补救措施。
- `DiagnosticEvent`：在诊断发现的基础上增加 `eventId`、时间戳、来源、触发/恢复状态，以及可选的关联标识符或资源标识符。
- `DiagnosticSink.deliver(event)`：返回已入队或重复的回执，或拒绝。
- `describeError`：受限且循环安全的嵌套原因格式化工具，支持 `AggregateError` 和数据库驱动错误码。`describeError(error, 0, sensitiveValues)` 还会在截断消息或嵌套原因之前对传入的凭据值进行脱敏；当子进程错误可能以位置参数的形式包含凭据时，请使用该方法。
- `sanitizeDiagnostic`：在投递之前校验契约、按白名单过滤字段、对常见凭据形式进行脱敏并限制文本和证据的大小。

仅发送运维事实。凭据脱敏是一道防线，并不意味着允许包含请求体、个人数据、SQL 字面量或任意元数据。适配器不会转发原始堆栈、请求头和载荷对象。

## 可选的 Titan 通知适配器 {#optional-titan-notification-adapter}

特定即时通讯工具的集成被有意分离。通用桥接器使用已配置的 `titan-notifications` 传输及其队列、重试策略和 DLQ。它不会创建相互竞争的投递引擎，在被显式连接和调用之前也不会发送任何内容。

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

发布之前请先注册消费者。消息使用 `operational.diagnostic` 类型和 `schemaVersion: 1` 元数据。默认通道为 `diagnostics.operational`；严重/错误事件会请求紧急/高优先级。去重基于事件标识与状态转换，采用 24 小时传输窗口。重试时请复用同一标识。超出该窗口的投递可能会重复，因此接收方必须保持幂等性。已入队回执仅代表消息代理已确认接收。后续投递由消费者确认、重试和 DLQ 处理决定；不承诺端到端的精确一次保证。

`DiagnosticDeliveryError` 表示没有消费者或发布未获确认。即使其他流已接受该消息，只要有一个流失败，整个扇出就会被拒绝。请使用相同的事件标识重试：已确认的流会对重试进行去重，而失败的流则可以接受它。Redis 故障和无效确认绝不会被视作重复。传输失败原因会在凭据脱敏后保留下来，包括与发布同时发生故障的错误观测器原因。这使得现有的持久化生产者能够保留其待处理记录，直到所有匹配的流都确认该事件为止。

显式去重键通过百分号编码保留标点符号。升级时，先前通过下划线替换修改过的键会开启一个新的消息代理去重窗口。消费者幂等性必须覆盖跨越该部署边界的重试。

## 连接现有的 Omnitron 告警发件箱 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 会将 `monitoring.alertSink` 的载荷转换为共享契约。请在配置为告警接收器的公开方法中调用它。它会在重试过程中保持稳定的标识，并为触发和恢复事件生成各自独立的事件标识。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

告警发件箱当前会将严重告警的状态转换投递到已配置的接收器。此适配器不会自动转发所有日志行或运行时诊断发现。其时间戳记录的是适配器接收到事件的时间；原始告警标识仍可用于关联追踪。消息路由、凭据、接收人策略以及升级机制均属于消费方职责，需另行添加。

## 故障注入检查清单 {#failure-injection-checklist}

测试访问被拒绝、数据库不可达、回滚失败、告警消费者缺失、事件处理器被拒绝以及每次瞬时故障后的恢复情况。检查原始原因、健康状态和退出码，然后验证重试不会重复已提交的副作用。[迁移保障](migrations.md)描述了所有框架层使用的事务和校验和边界。

## 存储耗尽与执行所有权 {#storage-exhaustion-and-execution-ownership}

失败的后台状态写入会被立即观测到并由常驻所有者保留，不会变成未处理的 Promise 拒绝。所有者快照会报告待处理写入、失败写入次数以及当前的持久化错误；`execution.state-persistence` 会在 CLI 和 Console 健康检查中提供相同的诊断发现。后续一次成功的**全量**快照或清除操作可以恢复当前状态的持久性。在此之前，所有者的状态刷新操作都会被拒绝，也无法证明其已完成正常关闭。

`log-sinks` 健康指标用于报告后端目标故障和字节缺口。`execution.log-sinks` 则报告常驻所有者的等效证据。当另一个目标已满时，健康的日志仍会继续接收记录。后续成功的写入不会抹除先前未确认或已丢弃的字节，且健康响应中不包含自定义传输错误文本。在声称历史记录完整之前，请先检查接收器容量及保留的日志。

仅凭后端退出码为零并不足以证明平台是有意关闭的。当所有者进程消失时，监督器在以已停止状态退出之前，必须要求存在与所观测到的所有者 PID 及当前主机启动周期匹配的 `clean:true` 回执。脏回执、缺失或过时的回执会使守护进程保持阻塞并附带对账原因；它绝不会在仍有存活应用进程的情况下启动另一个所有者。如果监督器自身的状态文件无法写入，其私有状态会在内存中保留该持久化失败信息。

在配置了虚拟 `storageRoots` 的托管主节点上，`ControllerMetricsStorage` 会在低于 `1/16` 预留水位线时推迟 PostgreSQL 指标写入（同时保持保留清理任务活跃）并对重复的周期性仪表指标进行限流（`sampledOut` 与 `droppedSamples`；参见[虚拟主机预留保护](./observability.md#virtual-host-reserve-protection)），以此保护主机预留空间。由 [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) 支持的可信批处理调度器在达到日志配额或槽位上限时会抛出 `StorageJournalFullError`（`reason: 'limit' | 'storage'`），在容量拒绝期间保留就绪的带版本预留直至通过 `declineReady` 完成已验证的撤回，在 `TrustedJournal` 上暴露 `recoverCommitted` 以及只读的 `readObligation` 和 `readClaim`（用于有凭据的 `storage-job/2` 审批），在 `bindStorageJob(...)` 句柄上通过 `reconcile(id)` 对账中断的提交而不签发新的预留，并通过 `@omnitron-dev/omnitron/storage-bootstrap` 挂载专用的可信工作进程。
