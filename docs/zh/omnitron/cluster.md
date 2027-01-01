---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群与机群"
description: "多节点 Omnitron —— 主节点选举、状态复制与机群操作。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "f98991fae5b2aa71"
---

# 集群 + 机群 {#cluster-fleet}

当你在多个节点上运行 Omnitron 时，会有两个子系统负责协调它们：**集群**（主节点选举、控制平面一致性）和**机群**（节点清单、跨节点查询）。

本文档涵盖这两个部分。单节点运维人员可以跳过 —— 在未设置 `cluster.enabled: true` 且未注册机群节点的情况下，这些功能均不会运行。

已对照 `apps/omnitron/src/cluster/` 与 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 验证。

如需直观了解 owner、guardian、节点拓扑和 Console 术语，请先阅读[架构指南](./architecture.md)。

## 两种角色，两个层级 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群 | 一小组守护进程之间的主节点 / 从节点 | `OmnitronCluster` |
| 机群 | 节点清单、跨节点机群操作 | `OmnitronFleet`、`OmnitronNodes` |
| 状态同步 | 守护进程之间的批量复制 | `OmnitronSync` |

处于 `role: master` 的守护进程充当控制平面。处于 `role: slave` 的守护进程自主运行，并通过 `OmnitronSync` 将状态同步回主节点。可选的集群协调通过 `OmnitronCluster` 观察当前的数据库租约持有者；它不会自动转移应用所有权。

## 何时使用哪种模式 {#when-to-use-what}

| 部署场景 | 适用方案 |
| ----- | --- |
| 单机部署，无需高可用 | 两者均不需要 —— 默认 `role: master`，不启用集群 |
| 多机部署，无主节点概念（各守护进程相互独立） | 机群 —— 注册节点并在各节点间进行查询 |
| 多个控制器需要共享权威状态观测 | 可选的 PostgreSQL 租约协调；外部副作用仍需接收端栅栏校验 |
| 多地域部署，自治边缘节点向中心主节点同步 | 机群 + master-slave 角色模式（无需集群） |

## 基于 PostgreSQL 权威状态的协调 {#postgresql-authoritative-coordination}

`LeaderElection` 现已采用可选的 `@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 表中的每一行记录控制器标识、每个进程生命周期的新实例代数、持久化十进制纪元以及由 PostgreSQL 计算的过期时间。迁移 `016_cluster_lease` 会通过 Omnitron 的迁移门面创建该表。提供程序不会在启动期间创建表。

这取代了此前的对等选举实现。`requestVote` 和 `leaderHeartbeat` 不再作为 RPC 方法提供。远程调用方无法自行声明为主节点、更改任期或抑制选举。所有保留的集群 RPC 方法都需要经过身份认证的权限校验。

租约获取与续约均以同步方式提交。竞争方通过同一数据库行实现串行化；释放租约会保留当前纪元而非删除该行。新任持有者会获得更高的纪元。已过期的授权无法续约，旧任持有者也无法释放继任者的租约。十进制字符串可保留超出 JavaScript 安全整数范围的纪元值。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[行锁](https://www.postgresql.org/docs/current/explicit-locking.html)以及[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。所有竞争方必须使用同一个可写数据库。该数据库的恢复与故障转移策略必须保留已提交的纪元。这是一种基于数据库的协调机制，并非独立的 Raft 法定人数或复制式的 Omnitron 命令日志。

### 权威性与副作用栅栏 {#authority-and-effect-fencing}

工作节点仅在验证控制器的 Ed25519 签名，并在可写 PostgreSQL 主库上读取到当前租约后，才会准入托管技术栈的停止操作。经签名的计划会绑定已注册的集群与节点、源项目与技术栈、owner 修订版本、应用代次、不可变容器 ID 以及过期时间。工作节点会在其持久化状态中记录所接受的最高纪元。在应用关闭、基础设施下线以及容器移除之间，工作节点会再次校验权威性。租约丢失可能导致部分停止。请在继续操作前检查各节点的执行结果，并从当前主节点获取新的计划。在所有权转移前已准入的工作可以继续完成。不可达的节点将保持未确认状态。

对于同一 PostgreSQL 事务内的副作用，请使用 `PostgresLeaseStore.withLease`。接收端协议支持 `stack.stop` 和 `stack.resume-installed`。恢复流程会将上一次节点停止记录、应用代次、保留的发布版本、启动配置以及部署位置绑定到一个新的已签名操作中。每个节点都会在打开其 owner 之前以及派发每次启动之前检查实时租约。已准入的启动操作可以在主节点切换期间完成。后续的启动操作则需要当前有效的权威性。恢复计划具有五分钟的准入窗口。新的部署与基础设施置备需要单独的接收端适配器。请参阅[恢复已安装的应用](./projects.md#resume-installed-applications)。有状态故障转移还需要由数据服务强制执行栅栏机制。请参阅[交付门禁](./release-readiness.md)。

控制器会在发起数据库请求**之前**就开始界定本地新鲜度，使用单调时钟并结合墙上时钟过期保护来应对主机休眠挂起。延迟到达的响应无法开启新的完整生命周期。数据库故障、续约丢失或确认超时都会使控制器降级为从节点。在进程关闭或运维人员主动请求让位之后，待处理的请求无法重新恢复其主节点身份。

### 注册控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移 `016_cluster_lease` 应用到共享的权威数据库。在守护进程服务环境中配置 `OMNITRON_CLUSTER_DATABASE_URL`。为控制器授予 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限。工作节点仅需 `SELECT` 权限。远程连接必须配置 `sslmode=verify-full`。请使用能够保留已确认租约写入的数据库故障转移策略。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。所有参与者应使用相同的集群 ID，并为每个安装实例配置唯一且稳定的接收端 ID。在其技术栈拓扑中固定每个目标匹配的 `nodeId`。节点的网络地址可以独立于当初接受资源分配的节点标识进行变更。

```json
{
  "cluster": {
    "enabled": true,
    "clusterId": "west",
    "recipientId": "edge-01",
    "discovery": "postgres",
    "leaseTtlMs": 15000,
    "heartbeatInterval": 2000
  }
}
```

这两个时间参数字段是可选的。每次租约时长必须至少覆盖三个心跳间隔。控制器还需要本地机群标识以参与选举。工作节点的持久化注册信息会在重启时拒绝缺失的配置或不一致的身份标识。普通的单控制器机群可使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服务 | 协调状态、权威原因、纪元、观测到的主节点及租约新鲜度 |
| `stepDown()` | administrator | 在本地降级、释放当前纪元，并等待一个租约周期后再重新参与竞争 |
| `isLeader()` | viewer/operator/admin 或控制平面服务 | 当前控制器是否持有已确认的新鲜授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态中包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及该后端在 `fencedOperations` 中支持的接收端操作。在自动化脚本中可使用 `omnitron --json cluster status`。`participant` 用于区分控制器、已注册工作节点与独立守护进程。工作节点会报告其注册的身份标识。不具备诊断服务的旧版对等节点会返回未知参与状态以及非零 CLI 退出码。恢复预检会单独校验进程 owner 的能力以及保留的凭证证据。
`term` 为十进制纪元字符串；当未观测到任何权威节点时为 `null`。过期的观测结果不包含 `leaderId`。原有的 `votedFor` 字段已被移除。
CLI 报告的权威状态和原因与返回给 Console 节点诊断界面的信息完全一致。

如果无法确认租约释放，让位操作会报错；本地控制器保持降级状态，数据库租约将正常过期。它绝不会声称已有其他控制器接管。进程关闭也会在释放权威性之前使待处理的获取/续约结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请先准备好增量 schema 扩展并保留经过验证的回滚制品。现有的 master/slave 进程无需启用集群协调。切勿在已启用的控制平面中混用旧版对等选举控制器与租约控制器：在引入新协调模式之前，请先在所有参与者上禁用旧版选举。仅此变更本身既不会迁移运行中的工作负载，也不能证明有状态故障转移是安全的。

## 配置同步 — `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希追踪器。该追踪器提供比对与同步辅助方法。守护进程启动流程尚未内置在控制器之间自动分发 ecosystem 文件的功能。请分别在每个控制器上独立部署经审核的声明文件。

## `OmnitronFleet` RPC 服务 — 节点清单 {#omnitronfleet-rpc-service--node-inventory}

与集群不同，机群是任意一组已注册的节点；它们不需要主节点选举。

| 方法 | 权限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 所有已注册的机群节点 |
| `getNode({nodeId})` | viewer | 按 ID 获取单个节点 |
| `getSummary()` | viewer | 汇总健康状态与计数 |
| `registerNode(registration)` | operator | 向机群中添加节点 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级节点角色 |
| `drainNode({nodeId})` | operator | 设置端点调度暂停标记（`{ success, drainRevision }`）；运行中的进程保持运行 |
| `resumeNode({nodeId, drainRevision})` | operator | 当节点心跳新鲜（`<= 30s`）且 `drainRevision` 匹配时清除调度暂停标记 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除离线节点的调度暂停标记并将其标记为离线 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:             string;
  hostname:       string;
  address:        string;
  port:           number;
  role:           'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:         'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat:  string | null;
  heartbeatFresh: boolean;
  drainRevision:  string | null;
  metadata:       Record<string, unknown> | null;
  apps?:          string[];
  createdAt:      string;
}
```

`FleetSummary` 还会在在线/离线计数之外报告 `drainingNodes`。排空会对该精确端点（不区分大小写的 `host` + `port`）施加准入暂停，从而使新的调度跳过该端点，同时运行中的工作负载保持在线，直至被显式迁移或停止。

### 机群存活性 {#fleet-liveness}

主节点调度器会按配置的健康检查间隔更新其自身的注册记录。远程节点的健康状况与连通性来自对已注册节点的探测以及经过认证的网格观测结果。调用方无法仅通过传入节点 ID 来更新任意节点的存活状态。

机群的离线判定阈值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（默认为 `90_000 ms`）。

## `OmnitronNodes` — 扩展节点管理 {#omnitronnodes--extended-node-management}

机群服务维护实时注册表；`OmnitronNodes` 则保存**已注册清单**（声明的节点、SSH 凭据、健康历史）。两者有所重叠，但服务于不同目的。

核心方法分类：

- **清单管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **连通性检查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **历史记录**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置**：`getCheckConfig`、`setCheckConfig`（ping/SSH/omnitron 超时时间）。

### 在线时长条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 返回按时间分段聚合的历史健康数据。Web 应用使用该数据渲染绿/黄/红可用性状态条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每个分桶 5 分钟） |

每个分桶以 `0.0–1.0` 的百分比报告 ping / omnitron 的在线率。（守护进程的 health-monitor 工作器会保留更长的窗口 —— `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` —— 但这些参数控制的是检查结果的存储周期，而非该方法的默认窗口设置。）

## 状态同步 — `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

主从复制机制。从节点在本地收集指标、日志、链路追踪和告警事件。主节点每隔 15 秒通过已认证的 Netron 连接拉取批次数据，完成摄取后，对已接受、重复或明确丢弃的 ID 进行确认。失败的条目将继续保持待处理状态。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?})` | 从节点侧：无需等待定期同步，直接拉取待处理数据 |
| `ackDrained({ids, receipt?})` | 原子性地释放 ID，并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 实测队列字节数/留存时长、持久化回执历史、连续进度以及已记录的丢失情况 |

对于保留的历史数据，可通过[控制器对账](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅限机器调用的方法 `issueAlertDrill` 和 `inspectAlertDrill` 则提供[告警投递演练](./observability.md#alert-drill)的 Worker 侧能力。

### 连接凭据 {#connection-credentials}

对于已注册的节点，控制器始终会向守护进程打开一条 Xec SSH 隧道，并仅向数字回环监听地址提交其 Bearer 令牌。仅有一个可达的公共 TCP 端口只允许执行存活探测。内置网格拨号器会为每个节点签发一个有效期为五分钟的 `service_role` 凭据，并在过期前 30 秒通过同一个 Netron 对等端续期该凭据，同时合并并发调用与心跳读取。在此期间，SSH 隧道和正在运行的操作保持不变。节点会在每次调用时独立校验签名身份及其过期时间。

凭据续期的超时上限为十秒。续期失败会阻止等待中的操作派发，并使用新凭据重新建立连接，而不会重放应用变更操作。签名被拒绝时会清除缓存的节点签名密钥，而传输超时则不会判定密钥有误。网格状态会公开 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，且不包含任何凭据内容。CLI 和 Console 会区分已过期的身份与健康的已认证连接。

在引入按调用令牌过期机制时，请先更新主节点再更新从节点：旧版主节点无法为已准入的对等端续期身份。自定义拨号器可以提供 `refreshCredential` 和 `expiresAt`；不可续期的凭据在过期后需要重新建立连接。普通的未认证连接可以探测存活性，但无法执行复制。

网格认证要求远程守护进程确认一个具有有限过期时间的 `service_role` 主体。Ping 仅能证明可达性；而读取用于准入的发行版本号、轮询发件箱以及下发命令均需要已认证的对等端。如果多个已注册的节点 ID 指向同一个守护进程地址，则在该注册关系明确消除歧义之前，该地址将无法用于控制。

栈部署使用与网格相同的已注册守护进程主机、端口以及可选的节点 ID。注册表或信任库故障会在 SSH 派发之前终止部署。

在 SSH 引导阶段，批准之前应将观察到的主机指纹与独立受信任的副本进行比对。自动化流程会使用针对确切主机、SSH 端口和用户注册的固定指纹。在没有固定指纹的情况下，Xec 要求控制器账号的 `known_hosts` 中存在匹配的现有条目。新机器必须经过显式的信任决策后才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

### 同步配置 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

专为**最终一致性**复制而设计：
- 从节点在本地 SQLite WAL 中以 `synchronous=FULL` 模式缓存已启用的数据类别。所配置的字节预算可能会驱逐最旧的未投递条目；这些丢失会被记录下来。
- 通过认证重连后，主节点拉取会继续恢复；失败的条目仍保留在缓冲区中。
- 连接重试采用指数退避；应用进程则独立继续运行。
- 幂等批次——可安全重试。
- 冲突解决：对于配置，以主节点时间戳为准；从节点数据采用仅追加模式。

### 同步流程 {#sync-flow}

```mermaid
sequenceDiagram
  participant Slave
  participant Buffer as Slave buffer
  participant Master

  loop continuously
    Slave->>Buffer: append metric/log/trace/alert
  end
  loop master heartbeat (15s default)
    Master->>Slave: drainBuffer({limit: 1000})
    Slave->>Buffer: read pending entries
    Slave-->>Master: batch (entries remain pending)
    Master->>Master: ingest with deduplication
    alt confirmed outcome
      Master->>Slave: ackDrained({ids, receipt})
      Slave->>Buffer: acknowledge confirmed IDs
    else failure
      Master->>Master: retain diagnostic cause<br/>retry later
    end
  end
```

如果主节点离线，从节点应用仍会独立继续运行。复制机制会在配置的缓冲区预算范围内保留数据。当主节点恢复上线后，待处理数据会在后续的轮询扫描中逐步排空；状态中也会保留任何数据丢失的证据。

### 分别读取连接、积压与投递状态 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 和 Console 节点详情页通过浏览器安全的 `@omnitron-dev/omnitron/sync-reading` 入口点采用同一套状态解析逻辑：

```typescript
import {
  PULL_OVERDUE_MS,
  syncFinding,
  inSync,
  syncSeverity,
  syncWords,
  syncProgressWords,
  historyWords,
  meshReading,
} from '@omnitron-dev/omnitron/sync-reading';
import type { IMeshNodeStatus } from '@omnitron-dev/omnitron/dto/services';

export function summarizeNodeSync(mesh: IMeshNodeStatus) {
  const reading = meshReading(mesh);
  const finding = mesh.syncStatus ? syncFinding(mesh.syncStatus) : null;
  return {
    overdueMs: PULL_OVERDUE_MS, // 60_000 ms (four missed default 15s sweeps)
    connection: reading.connection,
    replication: reading.replication,
    healthy: finding ? inSync(finding) : false,
    severity: finding ? syncSeverity(finding) : 'warning',
    summary: finding ? syncWords(finding) : reading.replication,
    frontier: finding?.evidence ? syncProgressWords(finding.evidence) : null,
    history: finding?.history?.map(historyWords) ?? [],
  };
}
```

已连接的 RPC 通道只能证明可达性，而不能证明复制正在进行。主节点必须获取新鲜状态后才会报告进度。空队列表示已排空；近期有过确认且队列留存时间较短表示同步正常跟进；存在较早的待处理数据表示正在追赶；而长期没有近期确认的队列则表示滞后。时长均在源节点上测量，因此主机时钟偏差不会虚构出延迟。

新节点会报告精确的 UTF-8 负载字节数。`bufferSize` 涵盖待处理负载；`retainedBufferSize` 还包括等待保留期满的已释放条目。两者均不代表 SQLite 及其索引或 WAL 在文件系统中的大小。由事务性触发器维护的单例记录加上索引查找，可在无需每次轮询扫描整个队列的情况下提供状态信息。旧版模式则使用实测回退方案。

可选的 `evidence` 对象在守护进程替换和常规数据保留期间依然持久存在：

| 字段 | 含义 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已记录历史的范围；对更早的数据不作任何保证推断 |
| `producedThrough` | 此缓冲区中生成的最高本地序号 |
| `releasedThrough` | 不再处于待处理状态的连续序号；可能包含丢弃或驱逐的条目 |
| `committedThrough` | 自 `firstTrackedId` 起的连续持久化负载回执；遇到待处理、未验证或丢失条目时停止 |
| `committedRows` | 通过初始数据库提交或后续绑定负载的对账所确认的条目数 |
| `discardedRows` | 记录拒绝原因后被永久拒绝并释放的条目数 |
| `unverifiedRows` | 没有持久化负载证明的已释放条目数 |
| `evictedRows` | 因本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`, `lastLossAt` | 已确认提交和已知丢失的持久化时间戳 |
| `reconciliation` | 后续的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 及证明范围（`master` 或 `source`） |

为零的 `unverifiedRows` 计数仅覆盖自 `firstTrackedId` 起的当前记录纪元。较早缓冲的行可能具有 `syncOutcome = NULL`，因为其接收端早于回执记账机制上线。该字段的缺失既不能证明其已持久化，也不能证明其已丢失；这些条目位于此对账边界之外，不会被静默认证。

这些序号字段均为字符串，以保留整数精度。位于首个受追踪条目之前的边界意味着尚未证明任何连续回执。计数器适用于所声明的追踪纪元。即使队列变空，丢失记录也保持可见；重启或保留期清理流程不得将其抹除。

主节点在与数据相同的事务中持久化每条回执的结果。响应丢失以及重复拉取的批次都会保留该结果：先前已丢弃的条目绝不会变成已提交的重复条目。如果记录丢弃结果失败，源节点会将该条目保持为待处理状态。从迁移 `015_persistent_metrics` 开始，指标也在同一事务中通过 Titan 的 PostgreSQL 适配器写入。因此，成功的回执能够同时证明负载及其账本条目均已提交。原始测量时间戳和经过认证的源节点信息都会被保留。

在更新后的从节点守护进程上，Titan 的 SQLite 适配器会在单个事务中同时写入图表历史和复制发件箱。发件箱写入失败会导致两者一起回滚；使用相同样本 ID 重试时不会重复入队。这取代了可能会跳过延迟样本的轮询水位线机制。图表保留策略绝不会移除尚未投递的发件箱条目。

历史 `unverifiedRows` 不会在升级后自动提升为已验证。旧版基于内存的目标端可能接收了指标值却未持久化其原始样本。旧节点可以立即接收新的持久化回执，但仍需更新自身的后端才能获得原子化的本地发件箱能力。缓冲区限制和已知丢失计数器将继续适用；参见[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 对账历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 检查仍保留在本地的已释放指标条目。当需要修复所识别的历史数据时，可添加 `--restore`。分页受条目数和字节数限制，会固定源纪元/边界，并返回一个键集游标。正常的采集和复制会独立继续运行。

仅当样本的指标名称、应用、源节点、标签、原始时间戳和数值全部一致时才视为匹配。重采样的图表数据不属于精确的源样本。使用相同标识但内容不同会导致事务失败。缺失的历史数据会使用与常规摄取相同的稳定样本标识和 Titan PostgreSQL 适配器进行恢复。恢复旧数据点不会替换最新的仪表盘值。

主节点的 `sync_reconciliations` 日志会记录一条新的 `present` 或 `restored` 证明、负载哈希、样本标识、源纪元、原始账本结果、回执 ID 和验证时间。恢复的样本、证明以及汇总计数器会一起提交。原有的 `sync_ingested` 声明会被保留：今天执行的修复并不能证明旧版接收端在最初投递时就提交了该数据。

在源节点上，证明必须与仍保留的不可变负载及纪元相匹配。其日志、`unverifiedRows` 的减少以及 `committedRows` 的增加会在同一个 SQLite WAL/FULL 事务中提交。确认操作会在读取源快照之前预先锁定 SQLite 写入器，因此并发的实时摄取不会使延迟的读转写升级失效。原始的 `syncOutcome` 和 `syncedAt` 保持不变。重复分页和响应丢失都不会导致同一条目被重复计数或重复恢复。失败后使用相同游标重试即可；无需重置队列或恢复数据库。其他数据类别、已被清理的负载、被拒绝的条目、存在内容冲突的数据以及来自其他纪元的数据均无法通过此指标恢复路径获得认证。

该可选日志拥有独立的带校验和的 `sync_reconciliation_migrations` 迁移历史，通过 Titan/Kysera 使用公开的 Omnitron 迁移运行器执行。它会新增两张表，并保持核心注册表不变。使用相同代码构建并经过审核的 Worker 可以与旧节点上正在运行的守护进程并行执行对账，而无需更改应用所有权或服务单元。请固定并验证该 Worker，使用节点现有的原生依赖，并先测试使用旧版运行时重新打开其数据库。常规 CLI 使用 RPC，绝不会隐式安装 Worker。

恢复操作遵循 `monitoring.metrics.historyMaxAge`；在保留期过后缺失的已提交数据不会被静默复活。证明仅记录过去发生过一次提交，而不代表负载会无限期保留或存在可用的副本/备份。证明日志独立于图表和队列的保留策略单独保存哈希和标识，而不保存完整负载。只要仍存在任何未解决的历史缺口或已记录的丢失，连续边界就会保持保守策略，停留在原来的边界处。只有当所有缺口都已解决且不再存在已知丢失时，边界才会跨过该不确定区间向前推进。CLI 和 Console 会区分已验证/已恢复计数与未解决的历史数据；无法读取的证明日志仍会作为显式的诊断错误呈报。

### 送达回执前的历史记录 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始的持久化送达证明。常规的 `node reconcile` 命令会刻意停留在已追踪边界之内。独立的留存历史审计可以在不改写原始声明或回退该边界的情况下，核实当前存在的数据。

恢复历史遗留记录时，请按以下顺序操作：

1. 在队列保留策略清除更多证据之前，先在源节点上保留一致的 SQLite 快照。清点较早的快照和 PostgreSQL 备份；排除验证数据库和合成冒烟测试记录。
2. 根据完整内容核验重叠的源标识。按原始缓冲区序列或日志 UUID 合并重复快照。记录源文件哈希值、精确时间边界、行数以及任何缺失的序列范围。
3. 将有界分页与目标端逐一比对检查。指标必须与其原始名称、数值、时间戳及归一化标签一致；重采样的仪表盘数值（gauge）并非原始测量值。旧版 SQLite 日志保留的是毫秒精度，而非传输时的微秒序列：请按保留精度进行比对，包括所有结构化字段以及相同记录的数量。
4. 仅恢复缺失且符合条件的记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；负载数据、分页证明与进度计数器会在持久化 PostgreSQL 配置下共同提交。请在经过审查的维护工作器中显式声明已认证传输、原生运行时以及内存/分页预算。守护进程绝不会隐式安装或执行此类工作器。
5. 恢复完成后，再次执行只读内容比对。保留快照和审计报告，包括任何尚未解决的范围或精度限制。

原始文件可以提供数据库快照中缺失的额外事件。请在宿主机上保留原始文件，包括活动文件的固定字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。插入前请同时核对完整的结构化内容以及现有事件的时间和消息：元数据不匹配属于明确标记的未解决情况，而非允许添加重复记录或覆盖旧行的依据。将无日期行和不完整的多行记录归档保存；物理行数并不等同于丢失的事件数。

时间或消息冲突只能借助额外的身份证据来解决。例如，两条相邻的生命周期记录可能在同一毫秒内指向不同的 `workerId` 值。在将其视为两个独立事件之前，请先比对原始行、哈希值以及所有已存储字段。仅凭元数据值不同，不足以断定该事件是缺失记录还是同一事件经过了转换。

将经过审查的恢复记录为带有 `resolvesGap` 的新 `HistoryManifest`，包含 `sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简明的 `explanation`。该引用必须匹配同一节点和同一类别下已验证的源，且其已知正缺口数量必须等于新源的预期数量。原始清单和分页证明保持不变。未知数量、已变更的指纹、相互冲突的恢复操作以及已过期记录均无法关闭缺口。只有包含全部预期行且哈希链正确的最终事务，才会生成独立的恢复证明。这些都是经过审查的维护操作，而非接受任意解决标志的新 RPC。

`sync_history_sources` 存储不可变清单与进度；`sync_history_pages` 存储有序分页哈希与提交结果。它们独立的带校验和迁移历史由 Omnitron/Titan/Kysera 运行器管理。分页构成一条哈希链，其最终摘要和总行数必须与源清单匹配。响应丢失时可重放同一分页；若数据被修改、哈希链断裂或标识冲突，则事务失败。部分导入会明确保持部分状态。正常写入、实时仪表盘数值、源计数器以及应用所有权均不受影响。

可通过 `omnitron node check <node>` 检查覆盖情况，或在 Console 节点诊断中展开 **回执前的历史记录 · 覆盖范围与缺口**（History before receipts · coverage and gaps）。两者读取相同的 `history` DTO：源时间边界、已检查/预期行数、现有/已恢复计数、验证时间、保留的时间戳精度以及显式缺口。已恢复的缺口会在 `resolved` 下显示其说明、验证时间及独立源 ID；未解决的缺口仍保持可见。已验证的源范围并不能证明更早期的历史完整无缺。数量未知的缺失行仍将保持未知状态；空队列无法将其变为零。

修复期间应遵守已配置的保留策略。指标恢复会拒绝超出其历史保留期限的数据点。超出所选日志保留期限的缺失日志会计入 `expiredRows`，并保留在受保护的源归档中，而不会被重新插入后再遭清理。提交证明仅描述某一特定时间点的审计结果，并不意味着永久保留每份负载数据。数据库备份可以独立证明现有日志 UUID 及其完整内容，而无需在在线表中创建第二份副本。

### 可复现的原生节点分发包 {#reproducible-native-node-bundles}

在正在运行的版本旁准备原生守护进程更新。包含 `package-lock.json` 的分发包会使用 `npm ci --omit=dev` 安装；安装器在发布候选目录之前会拒绝任何对该锁文件的更改。不含锁文件的旧版分发包会沿用原有安装路径，但其传递依赖版本并未冻结。准备可重复的集群滚动发布时，请务必包含并验证锁文件。

安装与激活相互分离。安装阶段会验证归档哈希、将文件安装到全新的同级目录、执行其 CLI 并记录生成的依赖树。复用该版本时会核验其完整的安装回执，而不会就地修补正在运行的版本。原生依赖必须针对目标操作系统、架构及 Node 运行时进行构建与测试；macOS 冻结运行时不能作为 Linux 分发包使用。

仍持有应用进程的守护进程在进行完整节点更新时需要受控重启。请先采集准确的运行中和已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态以及复制队列。每个应用都必须声明其依赖是否独立，或提供可逆的框架绑定契约。维护前请在隔离副本上同时验证候选绑定以及先前绑定的恢复过程。回滚期间务必保留应用版本、凭据与数据；切勿用旧的复制数据库覆盖备份之后收集到的条目。

在激活之前，Omnitron 会使用候选版本的隔离读取器，结合提供服务的 Node 可执行文件、预加载参数、工作目录及私有环境，读取此前在线应用的磁盘引导声明。若读取失败，则会在停止任何进程或重新绑定依赖之前拒绝切换；CLI 与 Console 会收到相同的升级失败信息。环境变量保留在节点本地，不会写入清单或恢复回执。相同的引导路径仅检查一次，离线应用不会被导入，经典应用仍受其绑定与健康契约的覆盖。整个读取过程设有两分钟的总超时限制。这一步用于基于当前应用绑定验证加载器，但不能替代在隔离副本上测试候选绑定。

读取声明并不会导入所有工作器模块。在切换隔离或固定版本的应用运行时之前，请验证其完整的物理 npm 依赖图、包哈希值及原生插件。声明为 `process`、`buffer` 或 `events` 的依赖属于 npm 包，即便 Node 存在同名内置模块也是如此；若清单将其替换为内置模块，虽能通过哈希校验，但在导入如 `process/` 时仍会失败。请将每个注册项的验证器与依赖快照随其构建产物一并保存，并在停止应用之前拒绝不完整的快照。

每次仅更新一个节点。在继续更新下一个节点之前，请逐一核验此前运行的每个应用的健康状态、RPC 认证以及复制进度。仅有守护进程处于运行状态并不足以通过此项检查。[后端交接工作流](./backend-handoff.md)仅在单独准备了常驻所有者转换后才会可用；常规的分发包升级不会静默更改进程所有权或系统账户。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

主节点与工作节点可独立升级。新版主节点会附加包含 `committedIds` 和 `discardedIds` 的版本化回执；旧版节点会忽略该额外字段。新版节点仍兼容旧版确认响应，并将其记录为未验证状态。若某工作器仅向自定义接收端推送数据，则需在升级其控制器前先使其支持已认证拉取。在推进滚动发布前，请检查最新的网格状态与新回执。

在 SQLite 迁移期间，现有的待处理 ID 保持不变。新追加的条目在传输层会使用持久化的随机缓冲区纪元（epoch）和序列号。因此，新的本地数据库在主节点账本中不会与旧数据库的 ID 发生冲突。来自其他纪元的回执会被拒绝。恢复数据库快照并不等同于创建新数据库：请整体恢复其全部状态，并与主节点协调重放流程。切勿手动复制表或重置序列。

SQLite 证据存储使用由 Titan 和 Kysera 支持的公开 Omnitron 迁移运行器。架构变更与迁移历史会一同提交。该迁移为增量式变更，不包含破坏性的自动回滚。旧版主节点可以确认新版节点的批次，但其回执将保持未验证状态。一旦节点开始发送带纪元限定的 ID，降级其二进制文件就需要制定明确的兼容性方案：旧版生产者会退回到纯数字 ID，并可能以不同的账本键重新发送待处理条目。后端兼容性检查涵盖主节点与本地节点的迁移注册表。主节点迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为此前的丢弃记录无法被可靠推断。去重账本设有保留窗口，并非无限期的精确一次（exactly-once）归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在当前服务持续运行的情况下接收经过验证的 Operator 和主机计划。请将交付与激活视为两个独立的审批流程。请使用管理员账号，并为每台主机保留原始的收件箱 ID、清单摘要（manifest digest）以及评审记录。

| 阶段 | 命令 | 需保留的凭据 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 固定的管理注册信息。该命令仅读取控制器记录，不会联系节点。 |
| 准入接收端归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档的本地目录评审记录以及独立的准入验证证明。 |
| 绑定接收端 | `omnitron fleet rollout import-receiver <binding>` | 所选接收端的本地收件箱 ID 与清单。 |
| 安装接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回一个摘要。`install` 和 `inspect` 需要该摘要及原始清单。安装不会改变当前的运行时选择。 |
| 导入 Operator 或计划 | `omnitron fleet rollout delivery-import <binding>` | 每次交付各自对应的独立本地收件箱和清单。 |
| 交付输入内容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留来自 `review` 的接收端摘要，并将其用于 `operator` 或 `plan` 以及后续的 `inbox-status` 或 `inspect`。 |
| 评审切换 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件箱、其清单、接收端评审记录以及原生选择修订版本。批准前请核对返回的栈（stack）、应用以及容器数量。 |
| 观察直接切换 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|status` | 检查保留的运行时预览，或在 SSH/控制器连接中断后恢复观察，而无需停止工作负载或重放 `apply`。 |

以上均为命令名称。有关所需输入参数，请使用固定 CLI 的 `--help` 查看。只有转换流程中的 `apply` 才能请求执行经过评审的切换。`apply` 和 `recover` 除了需要在 `--recipient-review` 中传入接收端摘要外，还必须在 `--review` 中传入原始的准备阶段摘要。

在 Linux systemd 上（包括使用字面 `systemd-run` 参数的 systemd 249）对全部三个角色执行无人值守的直接冷替换 A→C 时，如果候选版本 C 声明了 `directPairRestartProtocol: 1`（已在 Node `22.23.4` 或 `24.10.0` 上通过连续两次原生构建回执 `[A, C]` 完成验证，并演练了在至少 30s 内连续 3 次健康检查失败后的自动回滚），可使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。使用 `xec host-client` 为服务账号所选的 CLI 生成一个权限为 `0700` 的启动器，该启动器会通过 `runuser` 降权放弃 root 权限。

**如果响应丢失**，请保留同一个收件箱。对于接收端安装，请使用 `receiver inspect`。对于被动交付，请将 `delivery inbox-status` 与 `delivery inspect` 进行比对。对于系统转换，在考虑执行恢复前，请先检查 `system-transition status` / `observe` 以及原始实例和 Operator 回执。再次发送 apply 请求可能会中断正在进行中的切换。

### 主机接管流程 {#linux-host-operations}

在接收端，执行文件接收前，`omnitron service system-delivery` 会先核验已登记的端点、账号以及物理实例。`omnitron service system-preview` 会在服务账号下读取两份保留的运行时预览，而 `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`）则负责监管经过评审的 systemd 双实例（pair）转换。主机侧协调（reconciliation）可以检查被中断的操作。在外部替换之后进行前向引导需要单独的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由转换机制启动的隐藏工作进程，请勿手动调用。

有关准入输入、准入条件、副本容量策略以及恢复步骤，请参阅 [0.4.46 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/DEPLOYMENT.md)以及[集群容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/CLUSTER-CAPACITY.md)。

### 集群容量与滚动准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中为栈声明可选的 `capacity`（`StackCapacity`），即可根据峰值连接数、峰值每秒请求数及余量（headroom）计算所需副本数（`serving + reserveNodes`）以及可选的最低主机成本。若剩余其他就绪主机（观测时间距今 `<= 30s`）少于 `required - 1` 台，滚动集群部署会自动暂停；它会优先选择迁移所有者，其次选择已确认的空槽位或已停止槽位，并在按节点选择之前锁定全栈范围的 Redis 数据库分配。使用 `omnitron topology capacity <project> <stack> [--draft]` 查看并暂存新增配置。

## 多区域模式 {#multi-region-patterns}

每个独立区域应使用不同的集群 ID 和权威数据库（authority database）。单个跨区域控制平面要求每个参与者都能在其租约预算时间内访问到同一个可写主库。独立管理的节点可以使用机群（fleet）清单与复制功能，而无需加入集群。

## 连接中断与数据库故障转移 {#connectivity-loss-and-database-failover}

当续租失败或本地截止时间到期时，发生网络分区的控制器会失去可用的权威资格。无法读取权威主库的工作节点会拒绝执行新的停止效果；只读备库无法授权停止操作。在数据库恢复后，请将已恢复的租约历史与接收端已接受的 epoch 进行比对。若出现更早的 epoch 或同一 epoch 下发生冲突的实例化身（incarnation），则需要执行协调。在重试部分完成的操作之前，请保留现有的应用所有者并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 检查集群状态 | `omnitron cluster status` |
| 释放当前领导权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 列出机群成员与放置保留（hold） | `omnitron fleet list` |
| 设置放置保留（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢复已排空的成员 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 释放离线且已排空的成员（管理员） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 单节点连通性检查 | `omnitron node check <id>` |
| 告警投递演练 | `omnitron node alert-drill <node> [--reconnect]` |
| 协调工作节点指标 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 机群状态 | `omnitron fleet status` |
| 机群健康状况 | `omnitron fleet health` |
| 机群指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将观测到的领导者视为后续操作效果的授权凭据。** 必须在数据库事务或远程接收端校验当前 epoch。
- **在同一协调命名空间中为控制器使用独立的数据库。** 所有竞争者必须共用同一个可写权威数据库，且该数据库在恢复后能够保留 epoch。
- **将旧版对等节点投票与 PostgreSQL 租约混用。** 在准入协同任务前，必须通过经过评审的计划迁移所有已启用的参与者。
- **删除过期的租约行。** 这会重置隔离防护（fencing）epoch；释放所有权时不应删除其历史记录。
- **无限制的连接池/锁等待。** 请配置有限的连接池获取截止时间；租约操作本身已对 SQL 语句和锁等待设置了边界。
- **将 `OmnitronSync` 当作低延迟 RPC 使用。** 它是以标称 15 秒间隔从主节点拉取的批量复制机制。如需跨守护进程的实时协同，请直接向相关服务发起 RPC。
- **编辑从节点的 `data/daemon-state.db` 并期望其向外传播。** 从节点位于主节点配置的下游，此类修改会在下次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
