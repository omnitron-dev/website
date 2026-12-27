---
id: "zh/omnitron/diagnostics"
slug: "/zh/docs/omnitron/diagnostics"
title: "运维诊断"
description: "解读诊断结果、追溯其证据，并在 CLI 或 Console 中验证恢复情况。"
locale: "zh"
canonicalId: "omnitron/diagnostics"
canonicalSha256: "3325f5d51a32fb31"
---

# 运维诊断 {#operational-diagnostics}

一条诊断信息必须说明发生了什么故障、观测到了什么现象，以及如何恢复服务。Omnitron 在命令、运行时健康状态和通知适配器中使用同一套诊断结论（finding）契约。捕获到故障并不意味着已经恢复，消息代理接收了消息也并不意味着人员已经收到通知。

`doctor` 会检查完整的内部数据库模式，包括 Titan 的 `metrics_samples` 表。常规的测试类型检查会验证必需的表清单是否同时涵盖继承的模块表以及 Omnitron 自身的表。缺失指标表属于数据库诊断异常，而不是一个“健康但无数据的空图表”。

## 排查故障 {#investigate-a-failure}

```bash
omnitron --json health
omnitron --json doctor
omnitron logs omnitron -n 100
omnitron inspect project/stack/application
omnitron migrate status --daemon
```

Console 的节点诊断页面展示与 CLI 相同的健康指标。`runtime-diagnostics` 指标会保留尚未解决的运行时故障。展开 **Evidence and recovery**（证据与恢复）即可查看故障原因、发生次数和后续操作步骤；日志链接会保留当前选中的节点。切换节点会立即清除上一个节点的读数。在所选节点响应之前，对话框会显示加载状态，且较旧的请求不会覆盖较新的检查结果。

| 故障边界 | 证据与响应机制 |
| --- | --- |
| 应用程序进程 | Titan 负责对运维错误进行分类并控制关停；Omnitron 负责监管进程状态并捕获日志 |
| 守护进程 | 未处理的 rejection、未捕获异常以及启动失败会生成结构化且经过脱敏处理的诊断信息 |
| 定时任务 | 会话清理、指标采集、告警评估、集群心跳、日志轮转与数据复制会一直保留故障状态，直到下一次成功执行 |
| 启动依赖项 | 失败的迁移、缺失的调度器注册、遥测、链路追踪和主节点选举状态会持续在健康状态中保持可见 |
| 数据库 | 查询拒绝、嵌套原因、驱动错误码、事务/回滚失败以及迁移完整性问题均可明确区分 |
| 事件观察器 | 异步常规事件与通配符事件故障会传递至调用方；通知生命周期观察器故障会降低健康度，但不会重发已投递的消息 |
| 告警投递 | 现有的告警发件箱（outbox）会保留待处理的状态转换并记录投递失败，包括消费端缺失的情况 |
| 通知传输 | 诊断适配器会区分已入队、重复、消费端不可用和发布失败等状态 |

运行时健康状态是当前守护进程的一个有界投影（bounded projection），而非第二个持久化事件存储。它最多保留 100 个活跃的诊断代码并统计重复次数。守护进程日志才是持久化记录。被淘汰的记录会被报告为投影覆盖丢失；重启只会清除进程本地状态，而不会清除日志。未处理的故障不会自动被判定为已恢复。周期性任务仅在下一次成功执行后才会清除其自身的诊断结论。

紧急 stderr 边界使用原生的同步写入。磁盘已满、管道关闭或不可写的文件描述符不会触发未处理的流错误，从而避免进程所有者在报告另一项故障时自身终止。即使原始诊断结论已经解决，写入失败的次数、最后一次错误和时间戳仍会保留在 `runtime-diagnostics` 健康状态中。这些记录保存在有界内存中；存储不可用意味着它们无法被持久化记录。下一次成功的输出尝试会清除当前的输出错误，但失败次数仍会保留。Titan 日志接收器（logger sink）健康状态与持久化日志流水（log journal）会分别报告各自的异步故障和提交确认；接受一次日志调用并不代表已经持久化落盘。

进程监控器只负责观测异常，而不会替代 Titan 的关停策略。致命异常不会因为被记录了日志就变得安全。同样，健康状态正常也不能证明应用程序正确：请注册领域健康检查并监控其覆盖范围。缺少运行时指标的旧版本守护进程会在 `doctor` 中显示为未检查覆盖（unexamined coverage）。

## 磁盘故障后仍在运行的主机 {#host-storage-health}

*自 Omnitron 0.4.15 起提供。*

当双盘镜像中的一侧磁盘发生故障时，服务器仍可能继续响应请求。剩余的磁盘可以继续提供读写服务，但一旦再发生一次故障，整个阵列就会离线。空闲空间图表或成功的应用程序健康检查都无法告诉你数据还剩几份副本。

每个 Linux 守护进程都会按监控周期读取自身的内核存储清单。内置的 **Linux storage degraded** 规则会在首次确认故障时触发严重（critical）告警。对于 RAID1 镜像，同一次事件中可能会出现以下三种观测结果。

| 内核观测结果 | 运维解读 |
| --- | --- |
| `md0` 报告 `degraded=1` 且两个成员中仅有一个处于同步状态 | 镜像已失去冗余。 |
| `nvme1` 报告 `state=dead` | Linux 已无法继续使用该控制器。 |
| `nvme1n1` 报告 `sectors=0` | 该命名空间当前未暴露任何可用容量。 |

打开 **Alerts**（告警）即可识别上报故障的节点。拥有系统读取权限时，点击 **Inspect storage**（检查存储）可直接跳转到该主机的 **Storage**（存储）标签页。也可以通过经过认证的 mesh 网络运行 `omnitron --json system --node <node-id>` 获取相同数据。内核故障会标明受影响的设备。硬件技术人员可以根据这些观测结果，区分是驱动器本身故障，还是插槽、控制器或供电问题。

重复采样会更新同一次事件。节点断连、设备不可读或仍在重建中的镜像均无法确认恢复。一旦守护进程观测到受影响设备或其关联镜像已恢复，便会记录一条已解决（resolved）的状态转换。发起该事件的守护进程会通过其配置的告警接收器投递严重级别的状态转换。节点完成同步后，控制器即可显示该事件。请先更新控制器，再更新受监控节点。旧版本守护进程可能只上报空闲空间，而不上报硬件健康状态。

## 进程、健康状态与启动前提条件 {#process-health-and-start-prerequisites}

`stack list`、`stack status` 和 Console 会将进程生命周期与应用程序健康状态分开展示。**Running**（运行中）表示观测到预期的进程已在线运行，但并不证明其领域健康检查已通过。**Healthy**（健康）、**Health warning**（健康警告）、**Unhealthy**（不健康）和 **Health unknown**（健康状态未知）用于描述这些检查的结果。有意停止的应用程序其健康状态为 **Not running**（未运行），而不是伪造一个探测失败的状态。

Stack 详情会保留应用程序、物理节点以及失败或警告状态的检查项。一个健康的副本无法掩盖另一个节点上未观测到的副本。缺失的测量数据以及失败的所有者/节点读取操作都会保持为 unknown 状态。并发的本地 Stack 读取请求会共享同一次进程所有者观测结果，在读取期间被替换的进程无法继承上一个进程的健康状态。CLI 和 Console 使用相同的读数。

**Start prerequisites**（启动前提条件，即 `stack diagnose`）是一项独立的只读预检：它用于说明启动操作需要什么条件或会带来什么变更。它不会启动应用程序，也无法判断未来某次启动后的健康状况。

## Stack 基础设施归属权 {#stack-infrastructure-ownership}

`omnitron stack diagnose <project> <stack>` 与 Console 的 Stack 诊断会在检查推断出的服务之前，先检查配置供给权限（provisioning authority）。对于 `controller` 和 `external` 类型的基础设施归属，**Infrastructure ownership**（基础设施归属）会说明由谁负责供给与迁移，而在实际验证端点可达性、凭据和数据库模式之前，**Application connections**（应用连接）会保持为 **unknown**。节点不会为了使该读数变绿而创建替代数据库或容器。相互冲突的基础设施声明或缺失的控制器源绑定会因配置原因而阻塞诊断。请参阅[基础设施归属权](./infrastructure.md#infrastructure-ownership)。

## RPC 连接与复制 {#rpc-connection-and-replication}

运行 `omnitron node check <id>` 或打开 **Nodes → Diagnostics**。两者使用相同的连接读数。运行中的应用程序、SSH 可达的主机以及正常工作的已认证 RPC 会话属于彼此独立的观测维度。

Stack 与发布视图会报告 **Inventory observed**（清单已观测）或 **Inventory unavailable**（清单不可用）。后者表示控制器无法读取应用程序归属信息，但并不证明主机或传输链路已离线。拓扑视图会将该节点保留为 **unknown**，而 `stack status` 会将其清单报告为 **unobserved**。请使用节点诊断来区分连接故障与进程所有者不可用的情况；在应用程序清单不可用时，数据复制仍可能保持活跃。

| 观测结果 | 含义与后续步骤 |
| --- | --- |
| Connected directly / through SSH（直连 / 通过 SSH 连接） | 近期有 RPC 心跳且服务凭据已通过验证；请单独检查复制状态 |
| Opening / authenticating（正在建立连接 / 认证中） | 正在建立连接 |
| Disconnected / retrying（已断开 / 重试中） | 查看传输错误、清理错误、下次重试时间及重试次数 |
| Stale heartbeat（心跳陈旧） | 当前可达性未知；过去成功的 ping 并不代表当前健康 |
| Catching up（追赶中） | 投递处于活跃状态，但最旧的待处理条目已滞留至少 60 秒 |
| Delivery active, age unavailable（投递活跃，积压时长不可用） | 旧版本节点上报了确认消息，但无法证明队列积压时长；请升级该节点以验证延迟 |
| Replication behind（复制滞后） | 存在等待处理的条目，且已有 60 秒未收到确认 |
| Replication failing（复制失败） | 检查上报的读取、写入或确认错误；已入队的条目仍处于待处理状态 |
| Replication unknown（复制状态未知） | 没有近期已认证的连接或最新的复制读数可用 |

主节点通常每 15 秒拉取一次。**In sync**（已同步）表示队列为空。**Keeping up**（保持同步）要求同时满足近期有确认消息且最旧待处理条目的滞留时间低于 60 秒。仅凭一次新的确认无法证明这一点：庞大的历史积压数据仍可能处于追赶中。缺乏队列时长证据的旧版本节点会显示 **delivery active, queue age unavailable**，而不是绿色的同步状态。诊断详情包含 `oldestPendingAgeMs`、节点本地的 `lastSyncAgeMs`（用于避免时钟偏移影响），以及包含空闲时间在内的 60 秒滚动窗口下的 `deliveryRatePerSecond`。只有新确认的数据行会计入速率；重复确认不会刷新进度。数据库读取失败会向上传播为不可用（unavailable），绝不会伪装成空队列。从节点遗留的 `connected` 字段仅代表其可选的推送通道，不能作为主节点驱动复制的依据。失败的状态请求会显示为 **unavailable**，并附带原因。

可选的遥测中继（telemetry relay）有其自身明确的观测状态。使用本地数据库聚合器的控制器无需远程传输即可报告 **local database**。停止的中继、缺失的目标地址、传输失败或丢弃的条目都会保持可见。工作节点会报告 **not applicable**，因为它们的日志和指标使用的是持久化复制发件箱；请检查上文所述的确认证据。这是由节点显式返回的响应，绝不是根据缺失服务错误推断得出的结果。不支持该契约的旧版本节点、认证失败或读取失败均会保持为 **unavailable** 并附带原因，而不会伪造零丢失计数器。

Netron 断开事件和心跳失败会触发指数退避重连，退避时间从 5 秒到 2 分钟不等。对等端（peer）清理与 SSH 隧道清理独立运行，并共享总计 5 秒的截止时间，因此卡住的关闭操作不会导致重试失效。替代连接会重新进行认证。只有当该对等端接受服务凭据后，`authenticated` 才会变为 true，并在断开连接时重置。来自旧对等端的响应既不能覆盖其状态，也不能确认新任务。RPC 操作不会隐式重放；只有显式声明可重试且幂等的操作才会选择启用重试。

`OmnitronNodes.getMeshStatus()` 包含 `lastHeartbeat`、`lastError`、`reconnectAt`、`reconnectAttempt`、`cleanupError`、`syncStatus`、`syncStatusAt`、`lastSyncStatusError`、`lastPullError` 和 `lastPullAt`。这些时间戳描述的是轮询时刻的观测状态，而非两次轮询之间的保证。Console 每五秒刷新一次打开的诊断对话框，并在对话框处于隐藏或忙碌状态时暂停请求。

## 经典服务与已完成的工作 {#classic-services-and-completed-work}

通过 `script` 启动的应用程序需要在其 ecosystem 条目中声明 `readiness`。若未声明，它们将保持 `degraded` 状态并附带 `readiness_not_configured`：仅凭 `online` 并不能证明其已就绪。原生引导（bootstrap）应用程序使用 `hooks.onHealthCheck`；可选的 HTTP 探针可以补充该判定结果。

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

HTTP 探针要求返回预期状态码（默认为 200），拒绝重定向，并可选择性地精确匹配顶层 JSON 字段。这检查的是已声明的契约，而非全部业务操作。前端可使用不带 `expect` 的 `/`；服务则应使用领域字段。响应大小上限为 64 KiB；诊断信息绝不包含响应体或 URL 查询字符串。URL 中的凭据会被拒绝。

对于经典后台工作进程，应声明一个 `heartbeat` 探针：

```typescript
readiness: {
  probes: [{ name: 'delivery', type: 'heartbeat',
    file: '.local/health/delivery.json', maxAgeMs: 60_000 }],
}
```

请在**实际完成工作之后**上报，而不是使用独立于该工作的定时器：

```typescript
import { writeHealthHeartbeat } from '@omnitron-dev/omnitron/health';

await writeHealthHeartbeat({
  status: 'healthy',
  checks: [{ name: 'delivery', status: 'pass', message: 'Batch committed.' }],
});
```

发生故障时应发布 `unhealthy`，并附上具名的失败检查项与恢复提示。初始的 `degraded` 报告可以说明首个周期仍在等待中。请 await 每次写入；该辅助函数会以原子方式替换权限为 0600 的文件。在监管器之外未配置报告路径时，该操作为空操作（no-op）。系统不会自动发送健康心跳。请将新鲜度时限设置为覆盖实际工作耗时及其正常空闲间隔；缺失、过期、格式错误或时间戳位于未来的报告都会导致就绪检查失败。

Omnitron 会向每次经典启动传入 `OMNITRON_HEALTH_FILE`（相对于应用程序的 `cwd` 解析）以及一个全新的 `OMNITRON_RUN_ID`。包装脚本必须继承这些环境变量。来自更早启动实例的报告将被拒绝。其他语言也可以原子方式发布相同的 UTF-8 JSON 契约：

```json
{"schemaVersion":1,"timestamp":1793320000000,"runId":"supervisor-provided-id","status":"healthy","checks":[{"name":"delivery","status":"pass","message":"Batch committed."}]}
```

`timestamp` 是完成时的 Unix 毫秒时间戳；请使用实际时间，而非此示例值。报告接受 1–32 个具名检查项，且大小不得超过 64 KiB。符号链接和特殊文件会被拒绝。通过的检查项不能掩盖整体的失败状态。引导式工作进程使用 Titan 的健康钩子，而不是心跳文件。

指标测量由健康状态读取方按需触发。并发读取会共享同一次探测；结果会缓存 `intervalMs` 时长（默认 5 秒）。配置变更或重新启动会使该缓存失效。状态转换会生成 `application.readiness.changed` 守护进程日志事件。CLI `health`、已声明的 `health-check` 探针以及 Console 均使用这些相同的测量结果。添加心跳声明后，请重启对应的工作进程以接收通道环境变量。

### 不可变发布版本 {#immutable-releases}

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

请将该字段合并到现有的守护进程配置中，不要替换其他设置。通过受控重启守护进程即可使其生效。系统拒绝通配符和心跳注入。该配置仅在应用程序没有就绪声明时作为后备方案；应用程序自身拥有的声明具有更高优先级。原生领域健康状态始终会被保留。新的应用发布版本应当声明自己的契约，以便在正常发布过程中移除该运维后备配置。

## 容器状态与栈意图 {#container-state-and-stack-intent}

Docker 指示器会读取 Docker 与本地栈注册表。已启用或正在运行的本地栈所包含的容器为必需容器：缺失或已停止的容器会导致健康检查失败。处于 `unhealthy`/`starting` 状态的健康检查仍会保持可见。已知已禁用本地栈中正常停止的容器会被报告为有意处于非活动状态；其过往的失败健康检查不会被视为当前故障。该检查绝不会启动、删除或重建容器。如果某个已停止的容器未出现在其活动栈的**当前协调器清单**中，它将被报告为已退役。仅凭栈名称匹配并不足以证明其已退役。仍在运行的已退役容器仍会触发警告，而缺失必需容器依然会导致失败。

未知归属权属于警告，而非容器不必要的证明。未加载的配置、未注册的栈以及失败的期望状态读取均会保持显式可见。在更改意图之前，请先检查项目配置、栈启动情况和容器日志。即使缓存的协调器状态声称已就绪，Docker 不可用也会使该指示器判定为失败。所有同时存在的失败原因都会被保留。

## 领域就绪性 {#domain-readiness}

进程状态与就绪性回答的是不同的问题。`online` 仅表示受监管的进程正在运行。一个事件循环正常运行的工作进程，仍可能无法提交数据或完成其业务操作。

请在引导代码中实现 `hooks.onHealthCheck(app)` 并返回公开的 `AppHealthAnswer` 契约：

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

请明确指出失败的依赖项或数据流。包含稳定的错误码、观测到的状况、对服务的影响以及下一步有效的排查操作。将这些信息返回在 `checks[].message` 中；私有的 `details` 对象不会作为诊断检查项被转发。守护进程会为其加上应用程序/进程名称前缀，并将相同的消息传递至 `omnitron health <app>` 以及 Console 的应用健康视图。

- 探测成功完成的工作与数据时效性，而不仅仅是连通性。Redis 可能在返回 `PING` 响应的同时因 OOM 拒绝写入；采集器也可能接收了事件却未提交任何一条。
- 涵盖每一个必需的数据流。缺失结果、过期周期以及无法读取的响应，绝不能因为空列表或默认状态而被判定为健康。
- 在适配旧版健康数据结构时，保留工作进程的失败判定。切勿因为适配器无法识别原因而将其状态提升为健康。
- 使用 Titan 的结构化日志记录器记录故障与恢复转换。包含资源标识与证据，抑制未发生变化的健康轮询日志，并避免记录密钥和原始请求载荷。
- 仅在所需工作成功完成后才恢复健康状态。重新连接数据源可能会使数据窗口在数分钟内处于不完整状态；在该窗口恢复可用前应保留相关说明。切勿抹除失败证据或编造缺失数据。

对于已注册的实验，请将诊断适配器放置在不可变工作进程构建产物之外。在激活前后校验已固定的构建产物，并仅重启受影响的工作进程。运维恢复操作绝不能在现有实验标识下静默创建新的实现。

## 使用相同的健康契约监管维护任务 {#supervise-maintenance-with-the-same-health-contract}

当基础设施维护任务需要独立生命周期时，请将其声明为 ecosystem 应用程序。使用 Titan Scheduler 控制执行间隔、防止重叠执行并处理关闭流程。通过 `onHealthCheck` 返回具名检查项，使 CLI 与 Console 报告一致的策略、上次完成的尝试、依赖容量及恢复操作。仅凭调度器的一次触发，并不足以证明其操作已成功。

对于持久化流管道，安全的清理策略必须同时满足保留时长边界以及所有消费者组的确认条件。请将检查消费者组位点、待处理条目与删除操作以原子方式结合执行；由上一次观测计算出的边界可能已经过期。当缺少必需的日志消费者时应拒绝清理。限制每个周期的工作量，并在响应丢失后通过重新计算边界来重试。可复用的维护组件应默认处于观测模式；将主动删除设为显式部署策略。

当正常写入被拒绝时，容量恢复必须仍然可行。例如，当 Redis 因 OOM 拒绝整个写入请求时，附带在 `XADD` 上的内联流裁剪无法释放内存。请在真实故障场景下测试独立清理逻辑，同时覆盖待处理条目、未读积压、多个消费者，以及在观测与执行之间新建消费者的情况。容量指示器必须读取写入预算，并在有效工作恢复之前保留故障状态。

请记录状态转换和有界的工作摘要，而不是每次成功的轮询。将仅观测模式和受阻的清理显示为降级就绪状态，并说明数据被保留的原因。当更改运维策略不得改变实验已注册的实现时，请将维护逻辑与不可变应用程序构建产物分开存放。同时也要记录生产者自身的保留限制；维护保护机制无法做出比整条管道更强的保证。

## 统一的传输无关契约 {#one-transport-independent-contract}

请从 `@omnitron-dev/omnitron/diagnostics` 导入，或在独立的 Titan 应用程序中从 `@omnitron-dev/titan/diagnostics` 导入。

- `DiagnosticFinding`：包含稳定的 `id`、严重级别、标题、证据以及可选的修复建议。
- `DiagnosticEvent`：在诊断发现的基础上，增加 `eventId`、时间戳、来源、触发/已解决状态以及可选的关联/资源标识符。
- `DiagnosticSink.deliver(event)`：返回已入队/重复回执，或拒绝。
- `describeError`：有界且防循环引用的嵌套原因格式化工具，支持 `AggregateError` 和数据库驱动错误码。`describeError(error, 0, sensitiveValues)` 还会在截断消息或嵌套原因之前对传入的凭据值进行脱敏；当子进程错误可能将凭据作为位置参数包含在内时，请使用此函数。
- `sanitizeDiagnostic`：在投递前校验契约、按白名单过滤字段、对常见凭据形式进行脱敏，并限制文本和证据的大小。

仅发送运维事实信息。凭据脱敏是一道防线，并不意味着可以包含请求体、个人数据、SQL 字面量或任意元数据。原始堆栈、请求头和载荷对象不会被适配器转发。

## 可选的 Titan 通知适配器 {#optional-titan-notification-adapter}

针对特定即时通讯工具的集成被刻意保持独立。通用桥接层使用已配置的 `titan-notifications` 传输通道及其队列、重试策略和死信队列（DLQ）。它不会创建相互竞争的投递引擎，在被显式接入和调用之前也不会发送任何消息。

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

发布前请先注册消费者。消息使用类型 `operational.diagnostic` 以及元数据 `schemaVersion: 1`。默认通道为 `diagnostics.operational`；严重/错误事件会请求紧急/高优先级。去重机制基于事件标识与状态转换，采用 24 小时的传输窗口。重试时请复用相同的事件标识。超出该窗口的投递可能会产生重复，接收方必须保持幂等性。已入队回执仅代表消息代理已确认接收。后续投递取决于消费者确认、重试和 DLQ 处理机制；系统不承诺端到端的精确一次投递保证。

`DiagnosticDeliveryError` 表示没有消费者或发布未得到确认。即使其他流已接受消息，只要有一个流失败，整个扇出就会被拒绝。请使用相同的事件标识进行重试：已确认的流会对重试进行去重，而失败的流则可以接收该重试。Redis 故障和无效确认绝不会被计为重复。传输层错误原因会在凭据脱敏后予以保留，包括在发布同时发生故障的错误观测器。这使现有的持久化生产者能够一直保留其待处理记录，直到所有匹配的流都确认接收该事件。

显式去重键通过百分号编码保留标点符号。升级时，此前因下划线替换而被修改的键将开启新的消息代理去重窗口。消费者幂等性必须能够覆盖跨越该部署边界的重试。

## 连接现有的 Omnitron 告警发件箱 {#connect-the-existing-omnitron-alert-outbox}

`createAlertDiagnosticHandler(sink)` 会将 `monitoring.alertSink` 的载荷转换为共享契约。请从配置为告警接收器的公开方法中调用它。它会在重试过程中保留稳定的标识，并为触发中和已解决状态分别生成独立的事件标识。

```typescript
import { createAlertDiagnosticHandler } from '@omnitron-dev/omnitron/diagnostics';
import { DiagnosticNotificationSink } from '@omnitron-dev/titan-notifications/diagnostics';

const handleAlert = createAlertDiagnosticHandler(
  new DiagnosticNotificationSink(configuredTransport),
);
// Your exposed alert method returns handleAlert(payload).
```

告警发件箱目前会将严重告警的状态转换投递至已配置的接收器。该适配器不会自动转发所有日志行或运行时诊断发现。其时间戳记录的是适配器接收到事件的时间；原始告警标识仍可用于关联追踪。消息路由、凭据、接收人策略及升级通知属于消费方的职责，需另行添加。

## 故障注入检查清单 {#failure-injection-checklist}

测试拒绝访问、数据库不可达、回滚失败、告警消费者缺失、事件处理器被拒绝以及每次瞬时故障后的恢复情况。检查原始原因、健康状态和退出码，然后验证重试不会重复执行已提交的副作用。[迁移保障](migrations.md)描述了所有框架层使用的事务和校验和边界。


## 存储耗尽与执行所有权 {#storage-exhaustion-and-execution-ownership}

失败的后台状态写入会被驻留所有者立即观测并保留，而不会变成未处理的 Promise 拒绝。所有者快照会报告待处理的写入、失败写入计数以及当前的持久化错误；`execution.state-persistence` 会在 CLI 和 Console 健康状态中提供相同的诊断结果。后续一次成功的**全量**快照或清除操作可以恢复当前状态的持久性。在此之前，所有者的状态刷写会拒绝执行，并且无法认证干净停机。

`log-sinks` 健康指标报告后端目标故障和字节缺口。`execution.log-sinks` 报告驻留所有者的等效证据。当另一个目标已满时，健康的日志仍会继续接收记录。后续成功的写入不会抹除早先未确认或已丢弃的字节，且健康响应中不包含自定义传输错误文本。在声称历史记录完整之前，请检查接收端容量和保留的日志。

仅凭后端退出码为零并不足以证明是一次有意的平台停机。当所有者消失时，监管器需要一份与其观测到的所有者 PID 以及当前主机启动实例相匹配的 `clean:true` 回执，才会作为已停止状态退出。脏回执、缺失回执或过期回执会使守护进程保持阻塞并附带对账原因；它绝不会在仍存活的应用进程之上启动另一个所有者。如果监管器自身的状态文件无法写入，其私有状态会在内存中保留该持久化失败信息。
