---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群与机群"
description: "多节点 Omnitron —— 领导者选举、状态复制与机群操作。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "c206b30444f4423f"
---

# 集群与机群 {#cluster-fleet}

当你在多个节点上运行 Omnitron 时，会有两个子系统负责协调它们：**集群**（领导者选举、控制平面一致性）和**机群**（节点清单、跨节点查询）。

本文涵盖这两个子系统。单节点运维人员可以跳过此部分 —— 如果没有设置 `cluster.enabled: true` 或未注册机群节点，这些功能都不会运行。

本文内容已对照 `apps/omnitron/src/cluster/` 和 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 验证。

如需直观了解 owner、guardian、节点拓扑和 Console 术语，请先阅读[架构指南](./architecture.md)。

## 两种角色，两个层级 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群 | 一小组守护进程之间的领导者 / 跟随者 | `OmnitronCluster` |
| 机群 | 节点清单、跨节点机群操作 | `OmnitronFleet`、`OmnitronNodes` |
| 状态同步 | 守护进程之间的批量复制 | `OmnitronSync` |

处于 `role: master` 的守护进程即控制平面。处于 `role: slave` 的守护进程则独立运行，并通过 `OmnitronSync` 将状态同步回主节点（master）。可选的集群协调机制通过 `OmnitronCluster` 观测当前的数据库租约持有者；它不会自动转移应用所有权。

## 适用场景 {#when-to-use-what}

| 部署方式 | 选用方案 |
| ----- | --- |
| 单机部署，无需高可用（HA） | 两者皆不需要 —— 使用默认的 `role: master`，不启用集群 |
| 多机部署，无需领导者概念（各守护进程独立运行） | 机群 —— 注册节点，跨节点执行查询 |
| 需要共享权威观测的多个控制器 | 可选的 PostgreSQL 租约协调；外部副作用仍需接收端防护（fencing） |
| 多区域部署，边缘节点独立运行并同步至中心主节点 | 机群 + 主从（master-slave）角色模式（无需集群） |

## 基于 PostgreSQL 权威源的协调机制 {#postgresql-authoritative-coordination}

`LeaderElection` 现已改用可选的 `@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 表中的每一行记录控制器身份、每次进程生命周期全新生成的实例标识（incarnation）、持久化的十进制纪元（epoch）以及由 PostgreSQL 测定的过期时间。迁移文件 `016_cluster_lease` 会通过 Omnitron 的迁移门面创建此表。该提供程序不会在启动期间创建表。

这取代了早期的对等选举（peer-election）实现。`requestVote` 和 `leaderHeartbeat` 不再是 RPC 方法。远程调用方无法自荐为领导者、更改任期或抑制选举。其余所有集群 RPC 方法均需要经过身份验证的权限。

租约获取与续约均同步提交。竞争者通过同一数据库行串行化；释放租约时会保留纪元而不是将其删除。新的持有者会获得更高的纪元。已过期的授权无法续约，旧的持有者也无法释放其继任者的租约。十进制字符串可保存超出 JavaScript 安全整数范围的纪元值。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[行锁定](https://www.postgresql.org/docs/current/explicit-locking.html)和[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。所有竞争者必须使用同一个可写数据库。数据库的恢复/故障转移策略必须保留已提交的纪元。这是一种基于数据库的协调机制，而非独立的 Raft 法定人数（quorum）或复制的 Omnitron 命令日志。

### 权威性与副作用防护 {#authority-and-effect-fencing}

工作节点（worker）只有在验证了控制器的 Ed25519 签名并在可写 PostgreSQL 主库上读取到当前租约后，才会准入托管技术栈的停止操作。经过签名的计划绑定了已注册的集群和节点、源项目与技术栈、owner 修订版、应用代次（generation）、不可变容器 ID 以及过期时间。工作节点会在其持久化状态中记住曾接受过的最高纪元。它还会在应用关闭、基础设施退役和容器移除之间再次检查权威性。丢失租约可能会导致部分停止。继续之前，请检查各节点的执行结果，并从当前领导者获取新的计划。在所有权转移前已准入的工作可以继续完成；不可达的节点将保持未确认状态。

对于同一 PostgreSQL 事务内的操作，请使用 `PostgresLeaseStore.withLease`。接收端协议支持 `stack.stop` 和 `stack.resume-installed`。恢复操作会将上次节点停止、应用代次、保留的版本、启动配置和放置位置绑定到一个新的签名操作上。每个节点在打开其 owner 之前以及每次分派启动之前都会检查实时租约。在领导权转移期间，已准入的启动操作可以完成，而后续的启动操作则需要当前有效的权威性。恢复计划拥有五分钟的准入窗口。新建部署和基础设施置备需要单独的接收端适配器。参见[恢复已安装的应用](./projects.md#resume-installed-applications)。有状态故障转移还需要数据服务强制实施的防护（fence）。参见[交付门禁](./release-readiness.md)。

控制器会从发起数据库请求**之前**开始界定本地新鲜度，使用单调时钟以及针对主机挂起的挂钟过期保护（并在延长租约前检查 `NodeLease.authorizeRenewal`）。延迟到达的响应无法开启一个新的完整生命周期。数据库故障、续约丢失或确认过期都会使控制器降级为跟随者。在进程关闭或运维人员请求主动退位后，挂起的请求无法使其重新恢复领导地位。

### 注册控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移 `016_cluster_lease` 应用到共享的权威数据库。在守护进程服务环境中配置 `OMNITRON_CLUSTER_DATABASE_URL`。授予控制器对 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限。工作节点仅需 `SELECT` 权限。远程连接必须使用 `sslmode=verify-full`。请采用能够保留已确认租约写入的数据库故障转移策略。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。所有参与者应使用相同的集群 ID，并为每个安装实例分配唯一且稳定的接收端 ID。在技术栈拓扑中固定每个目标匹配的 `nodeId`。节点地址可以独立于接受分配的身份标识而发生变化。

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

两个时间字段均为可选。每次租约时长必须至少覆盖三个心跳间隔。控制器还需要一个本地机群标识用于选举。在重启时，如果缺少配置或身份标识不一致，工作节点的持久化注册会拒绝启动。普通的单控制器机群可以使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服务 | 协调方式、权威性原因、纪元、观测到的领导者及租约新鲜度 |
| `stepDown()` | administrator | 本地降级、释放当前纪元，并等待一个租约间隔后再重新参与竞争 |
| `isLeader()` | viewer/operator/admin 或控制平面服务 | 此控制器当前是否持有已确认的新鲜授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态信息包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及在 `fencedOperations` 中列出的此后端支持的接收端操作。在自动化脚本中可使用 `omnitron --json cluster status`。`participant` 用于区分控制器、已注册工作节点和独立守护进程。工作节点会报告其已注册的身份标识。不具备诊断服务的旧版对等节点会产生未知参与状态和非零 CLI 退出状态码。恢复预检会单独检查进程 owner 的能力以及保留的凭证。`term` 为十进制纪元字符串；当未观测到任何权威性时为 `null`。过期的观测结果不包含 `leaderId`。旧版的 `votedFor` 字段已被移除。CLI 报告的权威性与原因和返回给 Console 节点诊断的信息完全一致。

如果无法确认租约释放，主动退位操作会报告失败；本地控制器将保持降级状态，数据库租约随后会正常过期。它绝不会声称另一个控制器已经接管。在释放权威性之前，进程关闭还会使挂起的获取/续约结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请先准备好增量模式扩展并保留经过验证的回滚产物。现有的主/从（master/slave）进程无需启用集群协调。切勿在已启用的控制平面中混用旧版对等选举控制器与租约控制器：在准入新的协调模式之前，请先在所有参与者上禁用旧版选举。单独此项变更既不会迁移正在运行的工作负载，也不能证明有状态故障转移是安全的。

## 配置同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希跟踪器。该跟踪器提供比较与同步辅助方法。守护进程启动流程并未自动接入控制器之间的 ecosystem 文件分发逻辑。请在每个控制器上独立置备经过审核的声明配置。

## `OmnitronFleet` RPC 服务 —— 节点清单 {#omnitronfleet-rpc-service--node-inventory}

机群与集群不同。机群是任意一组已注册的节点，它们不需要进行领导者选举。

| 方法 | 权限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 所有已注册的机群节点 |
| `getNode({nodeId})` | viewer | 按 ID 获取单个节点 |
| `getSummary()` | viewer | 汇总的健康状况与计数 |
| `registerNode(registration)` | operator | 向机群中添加一个节点 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级角色 |
| `drainNode({nodeId})` | operator | 设置端点放置挂起（`{ success, drainRevision }`）；正在运行的进程保持运行 |
| `resumeNode({nodeId, drainRevision})` | operator | 当节点心跳新鲜（`<= 30s`）且 `drainRevision` 匹配时清除放置挂起 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除离线节点上的放置挂起并将其标记为离线 |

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

`FleetSummary` 还会与在线/离线计数一同报告 `drainingNodes`。排空（draining）会对该精确端点（不区分大小写的 `host` 加上 `port`）设置准入挂起，使新的放置调度跳过该节点，同时正在运行的工作负载仍保持在线，直到被显式迁移或停止。

### 机群存活状态 {#fleet-liveness}

主节点调度器会按配置的健康检查间隔更新其自身的已注册行。远程健康状况与连通性来自对已注册节点的检查以及经过身份验证的网格（mesh）观测结果。调用方无法仅通过提供节点 ID 来更新任意节点的存活状态。

机群的离线检测阈值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（默认为 `90_000 ms`）。

## `OmnitronNodes` —— 扩展节点管理 {#omnitronnodes--extended-node-management}

机群服务维护的是实时注册表；而 `OmnitronNodes` 维护的是**已注册清单**（声明的节点、SSH 凭据、健康历史记录）。两者有所重叠，但服务于不同的用途。

核心方法分类：

- **清单管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **连通性检查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **历史记录**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置**：`getCheckConfig`、`setCheckConfig`（ping/SSH/omnitron 超时设置）。

### 正常运行时间条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 会返回按时间段分桶的历史健康数据。Web 应用使用该数据来渲染绿/黄/红三色可用性状态条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每个时间桶 5 分钟） |

每个时间桶以 `0.0–1.0` 的百分比形式报告 ping / omnitron 的正常运行时间。（守护进程的健康监控工作器会保留更长的保留窗口 —— `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` —— 但这些参数控制的是检查结果的存储，而非此方法的默认时间窗口。）

## 状态同步 — `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

主从复制机制。从节点在本地收集指标、日志、链路追踪和告警事件。主节点每 15 秒通过经过身份验证的 Netron 连接拉取一次批次，完成摄取后对已接受、重复或显式丢弃的 ID 进行确认。失败的条目会保持待处理状态。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?})` | 从节点侧：拉取待处理数据，无需等待周期性同步 |
| `ackDrained({ids, receipt?})` | 原子性地释放 ID 并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 测量的队列字节数/留存时长、持久化回执历史、连续进度以及已记录的丢失 |

对于留存的历史数据，请通过[控制器核对](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅限机器调用的方法 `issueAlertDrill` 和 `inspectAlertDrill` 为[告警投递演练](./observability.md#alert-drill)提供工作节点侧支持。

### 连接凭据 {#connection-credentials}

对于已注册节点，控制器始终会向守护进程打开一个 Xec SSH 隧道，并仅向数字环回监听地址出示其持有者令牌。仅靠可访问的公网 TCP 端口只允许进行存活性探测。内置网状网络拨号器会为每个节点签发一个有效期为五分钟的 `service_role` 凭据，并在到期前 30 秒通过同一 Netron 对等连接续期该凭据，同时合并并发调用与心跳读取。SSH 隧道和正在运行的操作会保持原位不中断。节点会在每次调用时独立校验签名身份及其有效期。

凭据续期有十秒的超时限制。失败会阻止分派等待中的操作，并使用新凭据重新连接；它不会重放应用变更。被拒绝的签名会清除缓存的节点签名密钥，而传输超时不会认定密钥错误。网状网络状态会暴露 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，但不包含凭据材料。CLI 和 Console 会区分已过期身份与健康的已认证连接。

在引入按调用计的令牌过期机制时，应先于节点更新主节点：旧版主节点无法为已准入对等节点的身份续期。自定义拨号器可提供 `refreshCredential` 和 `expiresAt`；不可续期的凭据在过期后需要建立新连接。纯未认证连接可以探测存活性，但无法执行复制。

网状网络认证要求远程守护进程确认具有有限有效期的 `service_role` 主体。Ping 可证明可达性；而读取用于准入的发行版本、轮询发件箱以及下发命令均需要已认证的对等节点。当多个已注册节点 ID 指向同一个守护进程地址时，在该注册关系消除歧义之前，该地址将不可用于控制操作。

栈部署使用与网状网络相同的已注册守护进程主机、端口和可选节点 ID。注册表或信任库故障会在 SSH 分派之前中止部署。

在 SSH 引导阶段，批准前应将观察到的主机指纹与独立受信任的副本进行比对。自动化流程会针对精确的主机、SSH 端口和用户使用已注册的固定指纹（pin）。若未配置固定指纹，Xec 要求控制器账户的 `known_hosts` 中已存在匹配条目。新机器必须经过显式信任决策后才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

### 同步配置 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

面向**最终一致性**复制而设计：
- 从节点在本地开启 `synchronous=FULL` 的 SQLite WAL 中缓冲已启用的数据类别。所配置的字节预算可能会淘汰最早的未投递条目；这些丢失会被记录下来。
- 在通过认证重新连接后，主节点拉取会恢复；失败的条目仍保留在缓冲区中。
- 连接重试采用指数退避；应用进程会独立继续运行。
- 幂等批次——可安全重试。
- 冲突解决：配置方面以主节点时间戳为准；从节点数据为仅追加写入。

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

如果主节点离线，从节点应用会继续独立运行。复制机制会在所配置的缓冲区预算范围内保留数据。当主节点恢复在线时，待处理数据会在后续扫描中排空；同步状态也会保留任何丢失的证据。

### 分别读取连接、积压与投递状态 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 与 Console 节点详情通过浏览器安全的 `@omnitron-dev/omnitron/sync-reading` 入口使用相同的解释逻辑：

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

已连接的 RPC 通道仅证明可达性，并不证明复制已完成。主节点在报告进度前需要获取到新鲜的状态。空队列表示已排空（drained）；若近期有确认且队列数据较新，则处于同步跟进中（keeping up）。较旧的待处理数据处于追赶中（catching up），而长期没有近期确认的队列则处于落后状态（behind）。时长在源节点上测量，因此主机时钟偏差不会凭空制造延迟假象。

新版节点报告精确的 UTF-8 负载字节数。`bufferSize` 涵盖待处理负载；`retainedBufferSize` 还包含等待留存清理的已释放条目。两者均不代表 SQLite 及其索引或 WAL 的文件系统大小。由事务性触发器维护的单例记录加上索引查找，可在每次轮询时无需扫描整个队列即可提供状态。旧版模式则使用实测回退值。

可选的 `evidence` 对象在守护进程替换和常规留存清理后依然保留：

| 字段 | 含义 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已记录历史的范围；对更早的数据不作任何保证推断 |
| `producedThrough` | 在此缓冲区中生成的最高本地序列号 |
| `releasedThrough` | 不再处于待处理状态的连续序列号；可能包含丢弃或淘汰条目 |
| `committedThrough` | 从 `firstTrackedId` 起连续的持久化负载回执；遇到待处理、未验证或丢失条目时停止 |
| `committedRows` | 通过初始数据库提交或后续基于负载的核对得到确认的条目数 |
| `discardedRows` | 在记录拒绝原因后释放的永久被拒条目数 |
| `unverifiedRows` | 缺少持久化负载证明的已释放条目数 |
| `evictedRows` | 因本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`, `lastLossAt` | 已确认提交和已知丢失的持久化时间戳 |
| `reconciliation` | 后续的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 以及证明作用域（`master` 或 `source`） |

`unverifiedRows` 计数为零仅覆盖从 `firstTrackedId` 开始的当前已记录纪元（epoch）。更早的缓冲行可能带有 `syncOutcome = NULL`，因为其接收器早于回执记账机制。这种缺失既不证明数据已持久化，也不证明其已丢失；它们位于当前核对前沿之外，不会被静默认证。

这些序列字段均为字符串，以保留整数精度。位于首个被追踪条目之前的前沿表示尚未证明任何连续回执。计数器适用于所声明的追踪纪元。即使队列变空，丢失记录依然可见；重启或留存清理过程不得擦除这些记录。

主节点会在写入数据的同一事务中持久化每条回执的结果。丢失的响应和重复的批次会保留该结果：此前被丢弃的条目绝不会变成已提交的重复项。如果记录丢弃结果失败，源节点会让该条目保持待处理状态。从迁移 `015_persistent_metrics` 开始，指标在同一事务中通过 Titan 的 PostgreSQL 适配器写入。因此，成功的回执可同时证明负载及其账本条目均已提交。原始测量时间戳和已认证的源节点信息都会被保留。

在已更新的从节点守护进程上，Titan 的 SQLite 适配器会在同一个事务中写入图表历史记录和复制发件箱。失败的发件箱写入会回滚两者；使用相同样本 ID 进行重试不会将重复项入队。这取代了可能会跳过延迟样本的轮询水位线机制。图表留存清理绝不会移除未投递的发件箱条目。

历史 `unverifiedRows` 不会因升级而自动升级为已验证。较旧的内存接收端可能已经接收了数值，但未持久化其原始样本。较旧节点可以立即接收新的持久化回执，但需要更新其自身的后端才能获得原子本地发件箱能力。缓冲区限制和已知丢失计数器仍将继续生效；请参阅[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 核对历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 检查已留存且已释放的指标条目。当有意修复已识别的历史数据时，添加 `--restore`。分页受条目数和字节数限制，固定源纪元/前沿，并返回键集游标。常规采集与复制会独立继续运行。

仅当指标名称、应用、源节点、标签、原始时间戳和数值全部一致时，样本才算匹配。重采样图表并非精确的源样本。使用相同标识但内容不同会导致事务失败。缺失的历史数据会使用与常规摄取相同的稳定样本标识和 Titan PostgreSQL 适配器进行恢复。恢复旧数据点不会覆盖最新的仪表（gauge）值。

主节点的 `sync_reconciliations` 日志会记录一条新的 `present` 或 `restored` 证明、负载哈希、样本标识、源纪元、原始账本结果、回执 ID 以及验证时间。恢复的样本、证明和汇总计数器会一起提交。原始的 `sync_ingested` 声明会被保留：今天进行的修复并不能证明旧版接收器在最初投递时提交了数据。

在源节点上，证明必须与仍然留存的不可变负载和纪元相匹配。其日志、`unverifiedRows` 的扣减以及 `committedRows` 的增加会在同一个 SQLite WAL/FULL 事务中提交。确认操作会在读取源快照之前先保留 SQLite 写入锁，因此并发的实时摄取不会使延迟的读转写升级失效。原始 `syncOutcome` 和 `syncedAt` 保持不变。重复的分页和丢失的响应不会使同一条目被重复计数或重复恢复。失败后可使用同一游标重试；无需重置队列或恢复数据库。其他类别、已被修剪的负载、被拒绝的条目、存在冲突的内容以及另一个纪元均无法通过此指标恢复路径获得认证。

该可选日志拥有自己带校验和的 `sync_reconciliation_migrations` 历史记录，通过 Titan/Kysera 使用公开的 Omnitron 迁移运行器。它会新增两张表，并保持核心注册表不变。使用相同代码构建并经审查的工作进程可以在正在运行的守护进程旁对较旧节点进行核对，而无需更改应用所有权或服务单元。请固定并校验该工作进程的版本，使用节点现有的原生依赖，并先测试使用旧版运行时重新打开其数据库。常规 CLI 使用 RPC，绝不会隐式安装工作进程。

恢复操作遵循 `monitoring.metrics.historyMaxAge`；在留存清理后缺失的已提交数据不会被静默复活。证明记录的是一次过去的提交，而不是无限期的负载留存或副本/备份可用性。证明日志会独立于图表和队列留存之外保留哈希和标识，而不保存完整负载。只要仍存在任何未解决的历史缺口或已记录的丢失，连续前沿就会保持保守状态，并可能停留在其先前的边界处。仅当所有缺口都已解决且不再存在已知丢失时，它才会越过该不确定区向前推进。CLI 和 Console 会区分已验证/已恢复计数与未解决的历史；不可读的证明日志仍会作为显式诊断错误报告。

### 交付回执之前的历史数据 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始的持久化交付证明。常规的 `node reconcile` 命令会有意停留在已追踪边界之内。独立的留存历史审计可以在不重写原始声明或将该边界回退的前提下，确认当前实际存在哪些数据。

恢复历史遗留数据时，请按以下顺序操作：

1. 在队列保留策略清除更多证据之前，先在源节点上保留一致的 SQLite 快照。清点较早的快照与 PostgreSQL 备份；排除验证数据库和合成的冒烟测试记录。
2. 依据完整内容核验重叠的源标识。按原始缓冲区序列或日志 UUID 合并重复快照。记录源文件哈希值、精确时间范围、行数以及任何缺失的序列区间。
3. 针对目标端逐页核查受限分页。指标必须与其原始名称、数值、时间戳以及规范化标签相匹配。重采样的仪表盘数值（gauge）不属于原始测量值。旧版 SQLite 日志保留的是毫秒精度，而非传输时使用的微秒序列：请按所保留的精度进行比对，包括所有结构化字段以及相同记录的数量。
4. 仅恢复缺失且符合条件的记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；有效载荷、分页证明与进度计数器会连同持久化 PostgreSQL 设置一起提交。在经过审查的维护工作进程中，应明确配置经过身份验证的传输通道、原生运行时以及内存与分页预算。守护进程绝不会隐式安装或执行此类维护工作进程。
5. 恢复完成后，再次执行只读内容比对。保留快照和审计报告，包括任何尚未解决的区间或精度限制。

原始文件可以补充数据库快照中缺失的额外事件。请在宿主机上保留原始文件，对于处于写入状态的活跃文件，应保留固定的字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。在插入之前，同时检查完整结构化内容以及已有事件的时间和消息：元数据不匹配属于明确标记的未解决情况，而不代表允许添加重复项或覆盖旧行。将无日期行和不完整的多行记录继续归档保留；物理行数并不等于丢失的事件数。

时间与消息的冲突只能依靠额外的身份证据来解决。例如，两条相邻的生命周期记录可能在同一毫秒内指定了不同的 `workerId` 值。在将它们视为两条独立事件之前，请先比对原始行、哈希值以及所有已存储字段。仅凭某个元数据值的差异，并不足以断定该事件是缺失了，还是同一事件经历了转换。

将经过审查的恢复操作记录为带有 `resolvesGap` 的新 `HistoryManifest`：`sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简明的 `explanation`。该引用必须匹配同一节点与同一类别下已验证的源，且其已知为正数的缺口计数必须等于新源的预期计数。原始清单与分页证明保持不变。未知计数、发生变化的指纹、相互竞争的恢复操作以及已过期记录均无法关闭缺口。只有包含全部预期行且哈希链正确的最终事务，才会公开这份独立的恢复证明。这些属于经过审查的维护操作，而不是一个接受任意解决标志的新 RPC。

`sync_history_sources` 存储不可变清单和进度；`sync_history_pages` 存储有序的分页哈希与提交结果。它们独立且带校验和的迁移历史使用 Omnitron/Titan/Kysera 运行器。各分页构成一条哈希链，其最终摘要和总行数必须与源清单相匹配。响应丢失时可以重放同一分页；而数据变更、哈希链断裂或身份冲突都会导致事务失败。部分导入会保持明确的部分完成状态。正常的摄取流程、实时仪表盘指标（gauge）、源计数器以及应用归属权均不受影响。

使用 `omnitron node check <node>` 检查覆盖情况，或在 Console 节点诊断中展开 **History before receipts · coverage and gaps**（回执前历史 · 覆盖率与缺口）。两者读取的是同一个 `history` DTO：源时间范围、已检查/预期行数、已存在/已恢复计数、验证时间、保留的时间戳精度以及显式缺口。已恢复的缺口会在 `resolved` 下显示其说明、验证时间以及独立的源 ID；未解决的缺口仍保持可见。已验证的源范围并不能证明更早之前的历史数据完整。数量未知的缺失行仍保持未知状态；空队列并不能将其变为零。

修复期间请遵守已配置的保留策略。指标恢复会拒绝超出其历史保留期的数据点。超出所选日志保留期的缺失日志会计入 `expiredRows` 并保留在已保存的源归档中；系统不会为了再次修剪而将其重新插入。提交证明描述的是特定时间点的一次审计，而非对每条有效载荷的永久保留。数据库备份可以独立证明已有日志的 UUID 及其完整内容，而无需在在线表中创建第二份副本。

### 可复现的原生节点包 {#reproducible-native-node-bundles}

在正在运行的版本旁准备原生守护进程更新。包含 `package-lock.json` 的安装包会使用 `npm ci --omit=dev` 进行安装；在发布候选目录之前，安装器会拒绝任何对该锁文件的修改。不含锁文件的旧安装包仍保留其原有的安装路径，但其传递依赖版本并未冻结。在准备可重复执行的集群（fleet）滚动发布时，请务必包含并验证锁文件。

安装与激活是相互分离的。安装过程会验证归档哈希、将其安装到全新的同级目录、执行其 CLI，并记录最终的依赖树。复用该版本时，会核验其完整的安装回执。它不会就地修复正在运行的发布版本。原生依赖必须针对目标主机的操作系统、架构与 Node 运行时进行构建和测试；macOS 冻结运行时并不能作为 Linux 安装包使用。

仍持有应用进程的守护进程若要执行完整的节点更新，必须进行受控重启。请先采集准确的运行中及已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态以及复制队列。每个应用都必须声明其依赖是否独立，或者提供可逆的框架绑定契约。在维护开始前，请在隔离副本上同时验证候选绑定以及旧绑定的恢复过程。回滚期间请保留应用发布版本、凭据与数据；绝不要用旧的复制数据库去覆盖备份之后收集到的条目。

在激活之前，Omnitron 会使用候选版本的隔离读取器，结合提供服务的 Node 可执行文件、预加载参数、工作目录和私有环境，读取此前在线应用的磁盘引导声明。一旦读取失败，就会在停止任何进程或重新绑定任何依赖之前拒绝此次切换；CLI 和 Console 会收到相同的升级失败信息。环境变量保留在节点本地，不会写入清单或恢复回执。相同的引导路径只检查一次，离线应用不会被导入，而经典应用仍受其绑定与健康契约的保护。此读取操作的总超时时间为两分钟。这仅用于针对当前应用绑定验证加载器，并不能替代在隔离副本上对候选绑定的测试。

读取声明并不会导入每一个工作进程模块。在切换隔离或固定版本的应用运行时之前，请验证其完整的物理 npm 依赖图、包哈希值以及原生插件。即便 Node 拥有同名的内置模块，声明为 `process`、`buffer` 或 `events` 的依赖依然是指 npm 包；将内置模块替换上去的清单虽然可能通过哈希检查，但在遇到类似 `process/` 的导入时会失败。请将每次注册的校验器与依赖快照随其构建产物一同保存，并在停止应用之前拒绝不完整的快照。

每次只更新一个节点。在继续更新下一个节点之前，请验证每一个此前运行中应用的健康状态、RPC 身份验证以及复制进度。仅守护进程处于运行状态并不足以满足该检查要求。[后端移交工作流](./backend-handoff.md)仅在单独准备好常驻所有者迁移后才可用；常规的安装包升级不会静默更改进程所有权或系统账号。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

主控节点（master）与工作节点可以独立升级。新版主控节点会附加一个带有 `committedIds` 和 `discardedIds` 的版本化回执；旧版节点会忽略该额外字段。新版节点仍接受旧版确认响应，并将其记录为未验证状态。仅向自定义接收器推送数据的工作进程，必须在升级其控制器之前先支持经过身份验证的拉取模式。在推进滚动发布前，请检查网格状态是否已刷新以及是否收到新的回执。

在 SQLite 迁移期间，现有的待处理 ID 保持不变。新追加的条目在线路传输中会使用持久化的随机缓冲区纪元（epoch）和序列号。因此，新的本地数据库不会与之前数据库在主控账本中的 ID 发生冲突。来自其他纪元的回执会被拒绝。恢复数据库快照并不等同于创建新数据库：请整体恢复其全部状态，并与主控节点协调重放。切勿手动复制表或重置序列。

SQLite 证据存储使用由 Titan 和 Kysera 支撑的公共 Omnitron 迁移运行器。表结构变更与迁移历史会一同提交。该迁移为增量式变更，没有破坏性的自动回滚。旧版主控节点可以确认新版节点的批次，但其回执将保持未验证状态。在节点开始发出带有纪元限定的 ID 之后，降级其二进制文件需要明确的兼容性方案：旧版生产者会回退到纯数字 ID，并可能使用不同的账本键重发待处理条目。后端兼容性检查涵盖主控节点和本地节点双方的迁移注册表。主控迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为此前的丢弃操作无法被可靠推断。去重账本设有保留窗口，而非无限期的精确一次（exactly-once）归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在当前服务持续运行的同时接收经过验证的操作器（operator）和主机计划（host plan）。请将交付与激活视为两次独立的审批。使用管理员账户，并为每台主机保留原始收件箱 ID、清单摘要及审查凭证。

| 阶段 | 命令 | 需保留的凭据 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 固定（pinned）的管理注册信息。此命令直接读取控制器记录，不与节点通信。 |
| 准入接收器归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档的本地目录审查记录与独立验证凭据。 |
| 绑定接收器 | `omnitron fleet rollout import-receiver <binding>` | 所选接收方对应的本地收件箱 ID 与清单。 |
| 安装接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回一个摘要。`install` 和 `inspect` 需要该摘要及原始清单。安装过程不会更改当前的运行时选择。 |
| 导入操作器或计划 | `omnitron fleet rollout delivery-import <binding>` | 为每次交付建立独立的本地收件箱与清单。 |
| 交付输入内容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留来自 `review` 的接收方摘要，用于 `operator` 或 `plan`，以及后续的 `inbox-status` 或 `inspect`。 |
| 审查切换 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件箱、其清单、接收方审查凭证以及原生选择修订版本。在批准前，请核对返回的栈、应用和容器数量。 |
| 观测直接切换 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` | 检查保留的运行时预览、在 SSH 或控制器连接中断后恢复观测，或在未尝试过的 schema-5 计划上协调独立完成的直接安装（使用主机已接受的 `runtime update status --journal` 回执摘要执行 `observe-external --review <sha256>`），整个过程无需停止工作负载或重放 `apply`。 |
| Linux 用户管理器配对 | `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 放置经过验证的用户管理器操作器归档（`xec host-operator --user-pair`），观测并交付 `userDeploymentPolicy` schema-1 计划，然后执行或观测已批准的常驻 user-pair 命令（使用带 `kind: 'user'` 的 `xec update deploy <policy>`）。 |

以上为命令名称，具体所需输入参数请查阅对应固定版本 CLI 的 `--help`。只有转换（transition）阶段的 `apply` 才能发起已审查的切换请求。`apply` 和 `recover` 除了需要通过 `--recipient-review` 传入接收方摘要外，还必须通过 `--review` 传入原始准备阶段（preparation）摘要。

在 Linux systemd（包括 systemd 249，使用字面量 `systemd-run` 参数）上对全部三个角色执行无人值守的直接冷替换（A→C）时，若候选版本 C 宣告支持 `directPairRestartProtocol: 1`（已在 Node `22.23.4` 或 `24.10.0` 上通过验证，具备连续两次原生构建回执 `[A, C]`，并在至少 30 秒内连续 3 次健康检查失败后演练过自动回滚），可使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。对于 Linux 用户管理器主机（`kind: 'user'`），`xec host-operator <commit> ... --user-pair` 会将已验证的用户管理器操作器归档注册到 `$OMNITRON_HOME/user-pair-operators/<review>` 下，随后由 `xec update deploy <policy>` 驱动单次审查的后端暂存（staging）、网关保持/校验/释放（`omnitron stack maintenance --user-hold <hex>`）以及常驻 user-pair 交接（其中 `verifyManagedBoot` 会在跨常驻重启期间重新核验已安装的回执、可执行文件、基础设施和发布目录树）。使用 `xec update fetch <commit> ... --baseline-catalog <file>` 可将归档下载与针对已审查 `NATIVE.json` 的读取器锁分离；使用 `xec update supersede-deploy <node-id> <request-id> --accepted <file>` 可在直接安装被接受后退役本地日志中过期的 `pending: 'prepare'` 条目（切勿用于状态不确定的 apply）；使用 `xec host-client` 可生成一个权限为 `0700` 的启动器，通过 `runuser` 放弃 root 权限以运行服务账户所选定的 CLI。

**如果响应丢失**，请保留原有收件箱。对于接收器安装，使用 `receiver inspect`。对于被动交付，对比 `delivery inbox-status` 与 `delivery inspect`。对于系统转换，在考虑执行恢复前，先检查 `system-transition status` / `observe` 以及原始实例和操作器回执。重复发送 apply 请求可能会中断正在进行的切换。

### 主机侧的接管流程 {#linux-host-operations}

在接收方主机上，`omnitron service system-delivery` 会在接收文件前校验已注册的端点、账户与物理实例。`omnitron service system-preview` 会读取服务账户下保留的两份运行时预览，而 `omnitron service system-transition`（包括 `prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）负责监管经过审查的 systemd 配对转换。对于 Linux 用户管理器主机，`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）以及隐藏的 `omnitron service user-pair-maintenance` 工作进程负责处理租约操作器放置、计划绑定、网关保持与一次性执行。主机侧协调机制可检查被中断的操作。外部替换后的前向引导（forward boot）需要单独的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由转换机制启动的隐藏工作进程，请勿手动调用。

有关验证输入、准入条件、副本容量策略及恢复流程，请参阅 [0.4.47 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/DEPLOYMENT.md) 和 [集群容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/CLUSTER-CAPACITY.md)。

### 集群容量与滚动准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中为栈声明可选的 `capacity`（`StackCapacity`），即可根据峰值连接数、峰值每秒请求数（QPS）及安全余量计算所需副本数（`serving + reserveNodes`）以及可选的最小主机成本。在滚动集群部署过程中，如果剩余其他就绪主机（观测数据距今 `<= 30s`）少于 `required - 1` 台，部署将自动暂停；系统会优先选择迁移所有者，其次选择已确认的空槽位或已停止槽位，并在按节点选择之前锁定整个栈范围内的 Redis 数据库分配。使用 `omnitron topology capacity <project> <stack> [--draft]` 可检查并暂存新增容量配置。

## 多区域模式 {#multi-region-patterns}

请为每个独立区域配置不同的集群 ID 和权威数据库。单一跨区域控制平面要求所有参与节点都能在租约时间预算内访问同一个可写主库。独立管理的节点可以使用节点集群（fleet）清单与数据复制功能，而无需加入集群。

## 连接中断与数据库故障转移 {#connectivity-loss-and-database-failover}

当网络分区发生时，若续约失败或本地截止时间已过，控制器将失去可用的权威地位。无法读取权威主库的工作进程会拒绝新的停止（stop）操作；仅可读的备库也无法授权停止操作。数据库恢复后，请将还原的租约历史与接收方已接受的纪元（epoch）进行比对。若出现更旧的纪元，或同一纪元下存在冲突的实例代次（incarnation），则必须执行协调（reconciliation）。在重试部分失败的操作之前，请保留现有的应用所有者并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 检查集群状态 | `omnitron cluster status` |
| 释放当前领导权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 列出集群成员与保持状态 | `omnitron fleet list` |
| 放置调度保持（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢复已排空的成员 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 释放离线的已排空成员（管理员） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 单节点连通性检查 | `omnitron node check <id>` |
| 告警投递演练 | `omnitron node alert-drill <node> [--reconnect]` |
| 协调工作节点指标 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 查看节点集群状态 | `omnitron fleet status` |
| 查看节点集群健康状态 | `omnitron fleet health` |
| 查看节点集群指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将观测到的领导者直接作为后续操作的授权依据。** 必须在数据库事务或远程接收方处验证当前纪元（epoch）。
- **在同一协调命名空间内为控制器配置独立数据库。** 所有竞争节点必须使用同一个可写权威数据库，且该数据库的恢复过程必须能保留纪元信息。
- **将旧版对等节点投票与 PostgreSQL 租约混用。** 在准入任何协同工作前，先通过经过审查的计划完成所有已启用参与节点的迁移。
- **删除已过期的租约行。** 这会重置防护纪元（fencing epoch）；请在保留历史记录的前提下释放所有权。
- **无上限的连接池或锁等待。** 请配置有限的连接池获取截止时间；租约操作本身已对 SQL 语句和锁等待设置了上限。
- **将 `OmnitronSync` 当作低延迟 RPC 使用。** 它是一种标称 15 秒主节点拉取周期的批量复制机制。如需实时跨守护进程协调，请直接向对应服务发起 RPC。
- **修改从节点（slave）的 `data/daemon-state.db` 并期望其自动传播。** 从节点位于主节点（master）配置的下游，本地修改会在下次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
