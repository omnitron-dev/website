---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群与舰队"
description: "多节点 Omnitron —— 领导者选举、状态复制与舰队操作。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "1fd88246587d1191"
---

# 集群与舰队 {#cluster-fleet}

当你在多个节点上运行 Omnitron 时，由两个子系统负责协调它们：**集群（cluster）**（领导者选举、控制平面一致性）和**舰队（fleet）**（节点清单、跨节点查询）。

本页介绍这两个子系统。单节点运维人员可以跳过——如果未设置 `cluster.enabled: true` 且未注册舰队节点，这些功能均不会运行。

已对照 `apps/omnitron/src/cluster/` 与
`apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 验证。

如需直观了解 owner、guardian、节点拓扑以及 Console 术语，请先阅读[架构指南](./architecture.md)。

## 两种角色，两个层级 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群（Cluster） | 少量守护进程之间的领导者 / 跟随者（Leader / Follower） | `OmnitronCluster` |
| 舰队（Fleet） | 节点清单、跨节点舰队操作 | `OmnitronFleet`, `OmnitronNodes` |
| 状态同步（State sync） | 守护进程之间的批量复制 | `OmnitronSync` |

处于 `role: master` 的守护进程即控制平面。处于 `role: slave` 的守护进程独立运行，并通过 `OmnitronSync` 将状态同步回主节点（master）。可选的集群协调功能会通过 `OmnitronCluster` 观测当前的数据库租约持有者；它不会自动转移应用所有权。

## 何时使用哪种方案 {#when-to-use-what}

| 部署场景 | 适用方案 |
| ----- | --- |
| 单机部署，无需高可用 | 两者均不需要——默认 `role: master`，无集群 |
| 多机部署，无需领导者概念（各守护进程独立） | 舰队（Fleet）——注册节点并跨节点查询 |
| 需要共享权威观测的多个控制器 | 可选的 PostgreSQL 租约协调；外部副作用仍需接收端隔离（recipient fencing） |
| 多区域部署，边缘节点独立运行并同步至中心主节点 | 舰队 + 主从（master-slave）角色模式（无需集群） |

## 基于 PostgreSQL 权威源的协调 {#postgresql-authoritative-coordination}

`LeaderElection` 现使用可选的 `@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 中的一行记录包含控制器身份、每次进程生命周期的新实例标识（incarnation）、持久化的十进制纪元（epoch）以及由 PostgreSQL 测算的过期时间。迁移 `016_cluster_lease` 会通过 Omnitron 的迁移门面创建该表。该提供程序不会在启动期间创建表。

这替代了此前的对等选举（peer-election）实现。`requestVote` 和 `leaderHeartbeat` 不再作为 RPC 方法存在。远程调用方无法自行宣布成为领导者、更改任期（term）或抑制选举。其余所有集群 RPC 方法均需要经过身份认证的权限。

租约的获取与续期均为同步提交。竞争者通过同一数据库行实现串行化；释放租约会保留纪元而不是将其删除。新的持有者会获得更高的纪元。已过期的授权无法续期，旧持有者也无法释放其继任者的租约。十进制字符串可保留超出 JavaScript 安全整数范围的纪元值。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[行锁](https://www.postgresql.org/docs/current/explicit-locking.html)以及[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。所有竞争者必须使用同一个可写数据库。其恢复/故障转移策略必须保留已提交的纪元。这是一种基于数据库的协调机制，而非独立的 Raft 法定人数（quorum）或复制的 Omnitron 命令日志。

### 权威校验与副作用隔离 {#authority-and-effect-fencing}

工作节点（worker）只有在验证控制器的 Ed25519 签名并读取可写 PostgreSQL 主库上的当前租约后，才会准入托管技术栈（managed stack）的停止操作。已签名的计划会绑定已注册的集群与节点、源项目与技术栈、owner 修订版本、应用代次（application generations）、不可变容器 ID 以及过期时间。工作节点会在其持久化状态中记住已接受的最高纪元，并在应用关闭、基础设施退役和容器移除之间再次校验权威性。租约丢失可能导致部分停止。继续前请检查各节点的执行结果，并从当前领导者获取新的计划。在领导权转移之前已准入的工作可以完成。不可达的节点将保持未确认状态。

对于同一 PostgreSQL 事务内的副作用，请使用 `PostgresLeaseStore.withLease`。接收端协议支持 `stack.stop` 和 `stack.resume-installed`。恢复操作会将最近一次节点停止、应用代次、保留的发布版本、启动配置及部署位置绑定到一个新的签名操作中。每个节点都会在打开其 owner 之前以及派发每次启动之前检查实时租约。在领导权转移期间，已准入的启动操作可以继续完成；后续的启动则需要当前的权威授权。恢复计划拥有 5 分钟的准入窗口。新部署和基础设施置备需要单独的接收端适配器，参见[恢复已安装的应用](./projects.md#resume-installed-applications)。有状态故障转移还需要由数据服务强制执行的隔离屏障（fence），参见[交付门禁](./release-readiness.md)。

控制器从发起数据库请求**之前**就开始限定本地新鲜度边界，使用单调时钟以及针对主机休眠的挂钟过期保护。延迟到达的响应无法开启新的完整生命周期。数据库故障、续期丢失或确认过期都会使控制器降级为跟随者。在关闭或运维人员请求退位（step-down）之后，待处理的请求无法使其恢复领导地位。

### 注册控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移 `016_cluster_lease` 应用到共享权威数据库。在守护进程服务环境中配置 `OMNITRON_CLUSTER_DATABASE_URL`。授予控制器对 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限；工作节点仅需 `SELECT` 权限。远程连接需要配置 `sslmode=verify-full`。请使用能够保留已确认租约写入的数据库故障转移策略。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。所有参与者应使用相同的集群 ID，每个安装实例则需使用唯一且稳定的接收端 ID。在技术栈拓扑中固定每个目标匹配的 `nodeId`。节点地址可以独立于已接受分配的身份而发生变更。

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

这两个时间字段是可选的。每次租约必须至少覆盖三个心跳间隔。控制器还需要一个本地舰队身份用于选举。工作节点的持久化注册会在重启时拒绝缺失的配置或不同的身份。普通的单控制器舰队可以使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服务 | 协调模式、权威原因、纪元、观测到的领导者及租约新鲜度 |
| `stepDown()` | administrator | 本地降级、释放当前纪元，并等待一个租约间隔后再重新参与竞争 |
| `isLeader()` | viewer/operator/admin 或控制平面服务 | 该控制器当前是否持有已确认且未过期的授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态信息包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及 `fencedOperations` 中该后端支持的接收端操作。在自动化脚本中请使用 `omnitron --json cluster status`。`participant` 用于区分控制器、已注册的工作节点与独立守护进程。工作节点会报告其已注册的身份。没有诊断服务的旧版对等节点会返回未知参与状态和非零 CLI 退出码。恢复预检（recovery preflight）会单独检查进程 owner 的能力以及保留的证据。`term` 为十进制纪元字符串；若未观测到任何权威，则为 `null`。已过期的观测结果不包含 `leaderId`。原有的 `votedFor` 字段已被移除。CLI 报告的权威状态与原因与返回给 Console 节点诊断的内容一致。

如果无法确认租约释放，退位操作将报告失败；本地控制器保持降级状态，数据库租约会正常过期。它绝不会声称已有其他控制器接管。进程关闭也会在释放权威之前使待处理的获取/续期结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请先准备好增量式数据库模式扩展，并保留经过验证的回滚产物。现有的主/从进程无需启用集群协调。切勿在已启用的控制平面中混用旧版对等选举控制器与租约控制器：在启用新的协调模式之前，请先在所有参与者上禁用旧版选举。仅此变更既不会转移运行中的工作负载，也不能证明有状态故障转移是安全的。

## 配置同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希追踪器。该追踪器提供了比对与同步辅助方法。控制器之间自动分发 ecosystem 文件的功能并未接入守护进程启动流程。请在每个控制器上分别置备经过审核的声明文件。

## `OmnitronFleet` RPC 服务 —— 节点清单 {#omnitronfleet-rpc-service--node-inventory}

与集群不同，舰队是任意一组已注册的节点，它们不需要进行领导者选举。

| 方法 | 权限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 列出所有已注册的舰队节点 |
| `getNode({nodeId})` | viewer | 按 ID 获取单个节点 |
| `getSummary()` | viewer | 汇总健康状态与数量统计 |
| `registerNode(registration)` | operator | 向舰队添加一个节点 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级角色 |
| `drainNode({nodeId})` | operator | 排空该节点上的工作负载 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:            string;
  hostname:      string;
  address:       string;
  port:          number;
  role:          'leader' | 'follower' | 'candidate' | 'database' | 'cache' | 'gateway' | 'worker';
  status:        'online' | 'offline' | 'draining' | 'joining';
  lastHeartbeat: string | null;
  metadata:      Record<string, unknown> | null;
  apps?:         string[];
  createdAt:     string;
}
```

### 舰队存活性 {#fleet-liveness}

主节点调度器会按配置的健康检查间隔更新其自身的已注册行。远程节点的健康状态与连通性来自对已注册节点的检查以及经过认证的网格（mesh）观测结果。调用方无法仅通过提供节点 ID 来更新任意节点的存活性。

舰队的离线检测阈值由
`DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（默认为
`90_000 ms`）。

## `OmnitronNodes` —— 扩展节点管理 {#omnitronnodes--extended-node-management}

舰队服务维护实时注册表；`OmnitronNodes` 则维护**已注册清单**（声明的节点、SSH 凭据、健康历史）。两者有所重叠，但服务于不同的目的。

核心方法分类：

- **清单（Inventory）**：`listNodes`、`getNode`、`addNode`、
  `updateNode`、`removeNode`。
- **连通性（Connectivity）**：`checkNodeStatus`、`checkAllNodes`、
  `triggerNodeCheck`。
- **历史记录（History）**：`getCheckHistory`、`getUptimeBar`、
  `getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置（Check config）**：`getCheckConfig`、`setCheckConfig`
  （ping / SSH / omnitron 超时时间）。

### 可用性状态条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 按时间段分桶返回历史健康状态。Web 应用使用该数据渲染绿/黄/红可用性状态条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每桶 5 分钟） |

每个时间桶以 `0.0–1.0` 的百分比形式报告 ping / omnitron 的正常运行时间。（守护进程的健康监控工作线程会保留更长的窗口——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但这些配置用于控制检查结果的存储，而非此方法的默认分桶窗口。）

## 状态同步 —— `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

主从复制机制。从节点在本地收集指标、日志、链路追踪和告警事件。主节点每隔 15 秒通过经过身份验证的 Netron 连接拉取批次数据，将其摄取入库，然后确认已接受、重复或显式丢弃的 ID。失败的条目保持待处理状态。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?})` | 从节点端：拉取待处理数据，无需等待周期性同步 |
| `ackDrained({ids, receipt?})` | 原子性地释放 ID，并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 实测的队列字节数/留存时长、持久化回执历史、连续进度以及已记录的丢失情况 |

对于保留的历史数据，可通过[控制器对账](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅限机器调用的方法 `issueAlertDrill` 和 `inspectAlertDrill` 提供[告警投递演练](./observability.md#alert-drill)的工作节点侧能力。

### 连接凭据 {#connection-credentials}

对于已注册的节点，控制器始终会向守护进程打开一条 Xec SSH 隧道，并仅向数字 IP 回环监听器出示其持有者令牌（Bearer Token）。仅凭可达的公共 TCP 端口只能执行存活探测。内置的网格拨号器（mesh dialer）会为每个节点签发有效期为 5 分钟的 `service_role` 凭据，并在过期前 30 秒通过同一个 Netron 对等节点续期该凭据，同时合并并发调用与心跳读取。SSH 隧道和正在运行的操作均保持原位不变。节点会在每次调用时独立校验签名身份及其过期时间。

凭据续期设有 10 秒的截止时间。若续期失败，系统会阻止分发等待中的操作，并使用新凭据重新连接；但不会重放应用变更操作。签名被拒绝会清除缓存的节点签名密钥，而传输超时不会将密钥判定为错误。网格状态会暴露 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，但不包含凭据材料本身。CLI 与 Console 会将已过期的身份与健康的已认证连接区分开来。

引入按次调用的令牌过期机制时，请先更新主节点再更新从节点：旧版本的主节点无法为已准入的对等节点续期身份。自定义拨号器可提供 `refreshCredential` 和 `expiresAt`；不可续期的凭据在过期后需要建立新连接。普通的未认证连接可以探测存活性，但无法执行数据复制。

网格身份验证要求远程守护进程确认一个具有有限过期时间的 `service_role` 主体。ping 只能证明网络可达性。读取用于准入的发行版本号、轮询发件箱以及下发命令都需要经过身份验证的对等节点。若多个已注册的节点 ID 指向同一个守护进程地址，则该地址将无法用于控制操作，直到注册信息消除歧义为止。

技术栈（Stack）部署使用与网格相同的已注册守护进程主机、端口和可选节点 ID。注册表或信任库故障会在 SSH 分发之前中止部署。

对于 SSH 引导，在批准前请将观测到的主机指纹与独立受信任的副本进行比对。自动化流程会针对精确的主机、SSH 端口和用户使用已注册的固定指纹（pin）。若未设置固定指纹，Xec 会要求控制器账户的 `known_hosts` 中存在匹配的现有条目。新机器必须先经过明确的信任决策，才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

### 同步配置 —— `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:      number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?:     number;     // 1_000 entries when a drain request omits its limit
  categories?:    Array<'metrics' | 'logs' | 'events' | 'alerts' | 'traces' | 'state'>;
  maxBufferSize?: number;     // max local SQLite WAL buffer bytes (default 500 MB)
}
```

专为**最终一致性**复制而设计：
- 从节点使用启用了 `synchronous=FULL` 的本地 SQLite WAL 来缓冲已启用的数据类别。配置的字节预算可能会淘汰最早的未投递条目；这些丢失会被记录下来。
- 经过身份验证的重连完成后，主节点拉取会恢复；失败的条目仍保留在缓冲区中。
- 连接重试采用指数退避；应用进程继续独立运行。
- 幂等批次 —— 可安全重试。
- 冲突解决：配置以主节点时间戳为准；从节点数据为仅追加（append-only）模式。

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

如果主节点离线，从节点应用会继续独立运行。复制机制最多会保留不超过配置缓冲预算的数据。当主节点恢复后，待处理数据会在后续轮次中逐步清空；同步状态同时会保留任何数据丢失的证据。

### 分别解读连接、积压与投递状态 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 与 Console 节点详情页通过浏览器安全的 `@omnitron-dev/omnitron/sync-reading` 入口使用相同的解读逻辑：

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

已连接的 RPC 通道仅证明网络可达性，并不代表复制正在进行。主节点必须先获取最新状态，才能报告同步进度。空队列表示“已清空（drained）”；有近期确认且队列留存时间短表示“保持同步（keeping up）”。较早的待处理数据表示“正在追赶（catching up）”，而没有近期确认的队列则表示“滞后（behind）”。时长在源节点上测量，因此主机时钟偏差不会制造虚假的延迟。

新节点会上报精确的 UTF-8 载荷字节数。`bufferSize` 涵盖待处理的载荷；`retainedBufferSize` 还包括等待保留期结束的已释放条目。两者都不是 SQLite 及其索引或 WAL 在文件系统上的大小。由事务触发器维护的单例行加上索引查找，可在每次轮询时无需扫描整个队列即可提供状态。旧版表结构则使用实测回退方案。

可选的 `evidence` 对象在守护进程替换和正常保留期清理后依然存在：

| 字段 | 含义 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 所记录历史的范围；不针对更早的数据推断任何保证 |
| `producedThrough` | 此缓冲区中生成的最高本地序号 |
| `releasedThrough` | 不再处于待处理状态的连续序号；可能包含被丢弃或被淘汰的条目 |
| `committedThrough` | 从 `firstTrackedId` 开始的连续持久化载荷回执序号；在遇到待处理、未验证或丢失条目时停止 |
| `committedRows` | 通过初始数据库提交或后续绑定载荷的对账所确认的条目数 |
| `discardedRows` | 记录拒绝原因后被释放的永久拒绝条目数 |
| `unverifiedRows` | 缺少持久化载荷证明的已释放条目数 |
| `evictedRows` | 因本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`, `lastLossAt` | 已确认提交和已知丢失的持久化时间戳 |
| `reconciliation` | 后续的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 以及证明范围（`master` 或 `source`） |

值为零的 `unverifiedRows` 计数覆盖从 `firstTrackedId` 开始的这一已记录纪元（epoch）。较早的缓冲行可能具有 `syncOutcome = NULL`，因为当时的接收端早于回执记账机制。该字段缺失既不能证明其已持久化，也不能证明其已丢失；它们处于此对账边界之外，不会被静默认证。

这些序号字段均为字符串，以保留整数精度。位于首个被追踪条目之前的边界意味着尚未证明任何连续回执。计数器适用于所声明的追踪纪元。即使队列变空，丢失记录也依然可见；进程重启或保留期清理绝不能抹除它们。

主节点会在与其数据相同的事务中持久化每条回执的结果。丢失的响应和重复的批次都会保留该结果：先前被丢弃的条目绝不会变成已提交的重复项。如果记录丢弃状态失败，源节点会保持该条目为待处理状态。从迁移 `015_persistent_metrics` 开始，指标会通过 Titan 的 PostgreSQL 适配器在同一个事务中写入。因此，成功的回执既能证明载荷已提交，也能证明其账本条目已提交。原始测量时间戳和经过身份验证的源节点均会被保留。

在已更新的从节点守护进程上，Titan 的 SQLite 适配器会在同一个事务中写入图表历史和复制发件箱。发件箱写入失败会回滚两者；使用相同样本 ID 的重试不会导致重复入队。这取代了可能会跳过延迟样本的轮询水位线（polling watermark）机制。图表保留期清理绝不会移除未投递的发件箱条目。

历史遗留的 `unverifiedRows` 不会在升级后被自动提升为已验证状态。旧版基于内存的接收端可能接收了数值但未持久化其原始样本。旧节点可以立即接收新的持久化回执，但仍需更新其自身后端以获得原子性的本地发件箱能力。缓冲区限制和已知丢失计数器将继续适用；参见[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 对账历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 检查已保留且已释放的指标条目。若打算修复识别出的历史记录，请添加 `--restore`。分页受条目数和字节数限制，会固定源纪元/边界，并返回一个键集游标（keyset cursor）。正常的指标采集与复制会继续独立运行。

只有当指标名称、应用、源节点、标签、原始时间戳和数值全部一致时，样本才算匹配。重采样的图表数据并非精确的源样本。若使用相同身份但内容不同，事务将会失败。缺失的历史数据会使用与正常摄取相同的稳定样本身份和 Titan PostgreSQL 适配器进行恢复。恢复旧数据点不会替换最新的瞬时值（gauge）。

主节点的 `sync_reconciliations` 日志会记录新的 `present` 或 `restored` 证明、载荷哈希、样本身份、源纪元、原始账本结果、回执 ID 和验证时间。已恢复的样本、证明和汇总计数器会一起提交。原始的 `sync_ingested` 声明会被保留：今天执行的修复并不能证明旧版接收端在最初投递时就已提交数据。

在源节点上，证明必须与仍保留的不可变载荷及纪元相匹配。其日志、`unverifiedRows` 的减少以及 `committedRows` 的增加会在同一个 SQLite WAL/FULL 事务中提交。确认操作会在读取源快照之前先预留 SQLite 写入锁，因此并发的实时摄取不会使延迟的读转写升级失效。原始的 `syncOutcome` 和 `syncedAt` 保持不变。重复的分页和丢失的响应不会导致条目被重复计数或重复恢复。失败后使用相同游标重试即可；无需重置队列或恢复数据库。其他类别、已裁剪的载荷、被拒绝的条目、存在内容冲突的数据以及属于其他纪元的条目，均无法通过此指标恢复路径获得认证。

可选的日志表拥有自身带校验和的 `sync_reconciliation_migrations` 迁移历史，通过 Titan/Kysera 使用公开的 Omnitron 迁移运行器。它会新增两张表，并保持核心注册表不变。使用相同代码构建并经过审核的辅助工作进程（worker）可以在旧节点正在运行的守护进程旁并行执行对账，无需更改应用归属权或服务单元。请固定并验证该工作进程、使用节点现有的原生依赖项，并先测试使用旧版运行时重新打开其数据库。常规 CLI 使用 RPC，绝不会隐式安装工作进程。

恢复操作会遵循 `monitoring.metrics.historyMaxAge`；因超过保留期而缺失的已提交数据不会被静默复活。证明记录的是过去的提交事实，而非无限期的载荷保留或副本/备份的可用性。证明日志独立于图表和队列保留策略之外，仅保留哈希值和身份标识，而不保留完整载荷。只要仍存在任何未解决的历史缺口或已记录的丢失，连续边界就会保持保守，并停留在其原先的边界位置。只有当所有缺口均已结清且不存在任何已知丢失时，边界才会跨越该不确定区间向前推进。CLI 与 Console 会将已验证/已恢复计数与未解决的历史记录区分开来；无法读取的证明日志仍会作为显式诊断错误呈现。

### 投递回执之前的历史记录 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始的持久化投递证明。常规的 `node reconcile` 命令会刻意停留在已追踪边界之内。独立的保留历史审计可以在不重写原始声明或不将该边界向后移动的情况下，确立当前实际存在的数据。

恢复历史遗留数据时，请按以下顺序操作：

1. 在队列保留策略清除更多证据之前，先在源节点上保存一致的 SQLite 快照。清点较早的快照和 PostgreSQL 备份；排除验证用数据库以及合成的冒烟测试记录。
2. 根据完整内容核验重叠的源标识。按原始缓冲区序列或日志 UUID 对重复快照取并集。记录源文件哈希值、精确时间边界、行数以及任何缺失的序列范围。
3. 对照目标端检查有界分页。指标必须与其原始名称、数值、时间戳和规范化标签相匹配；重采样的仪表盘数值（gauge）并非原始测量值。旧版 SQLite 日志保留的是毫秒精度而非发送时的微秒序列：请按保留精度进行比较，包括所有结构化字段以及相等记录的数量。
4. 仅恢复符合条件的缺失记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；负载数据、分页证明和进度计数器会与持久化 PostgreSQL 设置一起提交。在经过审查的维护工作进程中，应明确配置经过认证的传输层、原生运行时以及内存/分页预算。守护进程绝不会隐式安装或执行此类维护工作进程。
5. 恢复完成后，再次执行只读内容比对。保留快照和审计报告，包括任何尚未解决的范围或精度限制。

原始文件可以补充数据库快照中缺失的事件。请在其宿主节点上保留原始文件，对于活跃文件还应固定字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。插入前，同时检查完整的结构化内容以及现有事件的时间和消息：元数据不匹配属于显式的未解决情况，并不意味着可以添加重复项或覆盖旧行。将无日期行和不完整的多行记录继续归档保留；物理行数并不等于丢失事件的数量。

时间/消息冲突只能借助额外的标识证据来解决。例如，两条相邻的生命周期记录可能在同一毫秒内指定了不同的 `workerId` 值。在将它们视为两条独立事件之前，请比较原始文本行、哈希值以及所有已存储字段。仅凭某个元数据值不同，并不能确定该事件是缺失了，还是同一事件经过了转换。

将经过审查的恢复操作记录为带有 `resolvesGap` 的新 `HistoryManifest`：包含 `sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简洁的 `explanation`。该引用必须匹配同一节点和同一类别下已验证的源，且其已知正缺口数量必须等于新源的预期数量。原始清单和分页证明保持不变。未知数量、发生变化的指纹、相互竞争的恢复操作以及已过期记录均无法关闭缺口。只有包含全部预期行且哈希链正确的最终事务才会公开独立的恢复证明。这些属于经过审查的维护操作，而非接受任意解决标志的新 RPC。

`sync_history_sources` 存储不可变清单与进度；`sync_history_pages` 存储有序分页哈希与提交结果。它们独立的带校验和迁移历史使用 Omnitron/Titan/Kysera 运行器执行。分页构成一条哈希链，其最终摘要和总行数必须与源清单匹配。响应丢失时可以重放同一分页；而数据变更、哈希链断裂或标识冲突都会导致事务失败。部分导入会明确保持为部分完成状态。正常的数据摄取、实时指标（gauge）、源计数器以及应用归属权均不受影响。

使用 `omnitron node check <node>` 检查覆盖情况，或在 Console 节点诊断中展开**回执前的历史 · 覆盖情况与缺口**。两者读取的是同一个 `history` DTO：源时间边界、已检查/预期行数、现有/已恢复数量、验证时间、保留的时间戳精度以及显式缺口。已恢复的缺口会在 `resolved` 下显示其说明、验证时间和独立的源 ID；未解决的缺口仍会保持可见。已验证的源范围并不能证明更早的历史记录完整无缺。未知数量的缺失行仍保持未知状态；空队列并不能将其变为零。

修复期间请遵守已配置的保留策略。指标恢复会拒绝超出其历史保留期限的数据点。超出所选日志保留期限的缺失日志会计入 `expiredRows` 并保留在源归档中，不会为了再次被清理而重新插入。提交证明描述的是某一特定时刻的审计结果，而非对每份负载数据的永久保留。数据库备份可以独立证明现有日志 UUID 及其完整内容，而无需在活跃表中创建第二份副本。

### 可复现的原生节点包 {#reproducible-native-node-bundles}

在正在运行的版本旁准备原生守护进程更新。包含 `package-lock.json` 的包会使用 `npm ci --omit=dev` 安装；安装程序在发布候选目录之前会拒绝任何对该锁文件的更改。不含锁文件的旧包会沿用原有安装路径，但其传递依赖版本并未冻结。准备可重复的集群（fleet）滚动发布时，请包含并校验锁文件。

安装与激活相互分离。安装阶段会校验归档哈希值、安装到全新的同级目录中、执行其 CLI 并记录生成的依赖树。复用该版本时会校验其完整的安装回执。它不会就地修复正在运行的发行版。原生依赖必须针对目标操作系统、架构和 Node 运行时进行构建与测试；macOS 冻结运行时不是 Linux 包。

仍持有应用进程的守护进程在进行完整节点更新时需要受控重启。首先采集精确的运行中和已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态以及复制队列。每个应用必须声明其依赖是否独立，或提供可逆的框架绑定契约。维护前，请在隔离副本上同时验证候选绑定以及恢复先前绑定的过程。回滚期间务必保留应用发行版、凭据和数据；切勿用旧的复制数据库覆盖备份之后采集的新条目。

在激活之前，Omnitron 会使用候选版本的隔离读取器、提供服务的 Node 可执行文件、预加载参数、工作目录以及私有环境变量，读取先前在线应用的磁盘引导声明。读取失败会在停止任何进程或重新绑定依赖之前拒绝切换；CLI 和 Console 会收到相同的升级失败信息。环境变量保留在节点本地，不会写入清单或恢复回执。相同的引导路径只检查一次，离线应用不会被导入，而经典应用仍受其绑定与健康契约的覆盖。整个读取过程设有两分钟的总超时限制。这一步用于对照当前应用绑定验证加载器，但不能替代在隔离副本上测试候选绑定。

读取声明并不会导入每一个工作进程模块。在切换隔离或固定版本的应用运行时之前，请校验其完整的物理 npm 依赖图，以及包哈希值和原生插件。声明为 `process`、`buffer` 或 `events` 的依赖属于 npm 包，尽管 Node 拥有同名的内置模块；用内置模块替代的清单可能通过哈希检查，但在执行诸如 `process/` 这样的导入时会失败。请将每次注册的校验器和依赖快照与其构建产物保存在一起，并在停止应用之前拒绝不完整的快照。

每次只更新一个节点。在继续更新下一个节点之前，请验证每个先前运行中应用的健康状况、RPC 认证以及复制进度。仅守护进程处于运行状态并不足以通过此项检查。[后端交接工作流](./backend-handoff.md)仅在另行准备的常驻所有者切换完成之后才会启用；常规的节点包升级不会静默更改进程所有权或系统账户。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

主控端与节点可独立升级。新版主控端会附加包含 `committedIds` 和 `discardedIds` 的带版本回执；旧版节点会忽略这些额外字段。新版节点仍接受旧版确认信息，并将其记录为未验证。仅向自定义接收端推送数据的工作进程，在升级其控制器之前需要先支持经过认证的拉取。在推进滚动升级之前，请检查最新的网格状态和新的回执。

在 SQLite 迁移期间，现有的待处理 ID 保持不变。新追加的条目在传输线路上会使用持久化的随机缓冲区纪元（epoch）和序列号。因此，新的本地数据库不会与主控端账本中先前数据库的 ID 发生冲突。来自其他纪元的回执将被拒绝。恢复数据库快照不等同于创建新数据库：必须将整个状态一并恢复，并与主控端协调重放。切勿手动复制数据表或重置序列。

SQLite 证据存储使用由 Titan 和 Kysera 支持的公开 Omnitron 迁移运行器。模式变更与迁移历史会一并提交。该迁移属于增量式变更，不包含破坏性的自动回滚。旧版主控端可以确认新版节点的批次，但其回执仍保持未验证状态。一旦节点开始发出带纪元限定的 ID，降级其二进制文件就需要制定明确的兼容性方案：旧版生产者会退回到纯数字 ID，并可能使用不同的账本键重新发送待处理条目。后端兼容性检查同时覆盖主控端与本地节点的迁移注册表。主控端迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为先前的丢弃记录无法被可靠地推断出来。去重账本设有保留窗口，它并非无限期的精确一次（exactly-once）归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在当前服务保持运行的同时接收经过资格验证的 operator 与主机方案。请将交付与激活视为两次独立的审批。使用管理员账户，并为每台主机保留原始的收件箱 ID、清单摘要（manifest digest）以及审查记录（review）。

| 阶段 | 命令 | 需保留的凭据 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 固定的管理注册信息。该命令仅读取控制器记录，不会联系节点。 |
| 准入接收器归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档的本地目录审查及独立的资格验证证明。 |
| 绑定接收器 | `omnitron fleet rollout import-receiver <binding>` | 所选接收端的本地收件箱 ID 与清单。 |
| 安装接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回一个摘要。`install` 和 `inspect` 需要该摘要与原始清单。安装操作不会改变当前的运行时选择。 |
| 导入 operator 或方案 | `omnitron fleet rollout delivery-import <binding>` | 每次交付各自独立的本地收件箱与清单。 |
| 交付输入内容 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留来自 `review` 的接收端摘要，并将其用于 `operator` 或 `plan`，以及后续的 `inbox-status` 或 `inspect`。 |
| 审查切换 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件箱、其清单、接收端审查记录以及原生选择修订版本。在批准前，请核对返回的栈、应用与容器数量。 |

以上均为命令名称，所需输入参数请查阅固定版本 CLI 的 `--help`。只有过渡流程的 `apply` 才能请求执行经过审查的切换。`apply` 和 `recover` 除了需要在 `--recipient-review` 中传入接收端摘要外，还必须在 `--review` 中提供原始准备阶段摘要。

**如果响应丢失**，请保留同一个收件箱。对于接收器安装，请使用 `receiver inspect`。对于被动交付，请对比 `delivery inbox-status` 与 `delivery inspect` 的结果。对于系统过渡，在考虑恢复操作前，请先检查原始实例与 operator 回执。再次发送 apply 请求可能会中断正在进行的切换。

### 主机接管位置 {#linux-host-operations}

在接收端，`omnitron service system-delivery` 会在接收文件前校验已登记的端点、账户与物理实例。`omnitron service system-transition` 负责监管经过审查的 systemd 成对过渡。主机侧对账可检查被中断的操作。外部替换后的前向引导（forward boot）需要单独的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由过渡机制启动的隐藏工作进程，请勿手动调用。

有关资格验证输入、准入条件与恢复步骤，请参阅 [0.4.43 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md)。

## 多区域模式 {#multi-region-patterns}

请为每个独立区域配置不同的集群 ID 和权威数据库。单个跨区域控制平面要求所有参与节点均能在其租约预算时间内访问同一个可写主库。独立管理的节点无需加入集群，即可使用车队（fleet）清单与复制功能。

## 连接中断与数据库故障转移 {#connectivity-loss-and-database-failover}

发生网络分区时，一旦租约续期失败或本地截止时间到期，控制器便会失去可用权限。无法读取权威主库的工作节点会拒绝新的停止操作。只读备库无法授权停止操作。数据库恢复后，请将恢复的租约历史记录与接收端已接受的 epoch 进行比对。若出现更早的 epoch，或同一 epoch 下存在冲突的实例代次（incarnation），则必须执行对账。在重试未完全成功的操作之前，请保留现有的应用所有者并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 检查集群状态 | `omnitron cluster status` |
| 释放当前领导权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 排空节点 | 先执行 `omnitron --json`，再调用 `OmnitronFleet.drainNode`（暂无 CLI 快捷命令） |
| 单节点连通性检查 | `omnitron node check <id>` |
| 告警投递演练 | `omnitron node alert-drill <node> [--reconnect]` |
| 对账工作节点指标 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 车队状态 | `omnitron fleet status` |
| 车队健康状况 | `omnitron fleet health` |
| 车队指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将曾观测到的领导者视为后续操作的授权凭证。** 必须在数据库事务或远程接收端校验当前 epoch。
- **同一协调命名空间内的控制器使用各自独立的数据库。** 所有竞争者必须使用同一个可写权威数据库，且该数据库在恢复时必须能够保留 epoch。
- **混用传统对等投票与 PostgreSQL 租约。** 在准入协调工作之前，请通过经过审查的方案将所有已启用的参与节点完成过渡。
- **删除已过期的租约行。** 这会重置隔离防护（fencing）epoch；释放所有权时不应删除其历史记录。
- **无限制的连接池或锁等待。** 请配置有限的连接池获取截止时间；租约操作本身已对 SQL 语句和锁等待时间进行了限制。
- **将 `OmnitronSync` 当作低延迟 RPC 使用。** 它属于批量复制机制，主节点拉取周期名义上为 15 秒。如需实时跨守护进程协调，请直接向对应服务发起 RPC 调用。
- **修改从节点的 `data/daemon-state.db` 并期望其向上同步。** 从节点处于主节点配置的下游，任何本地修改都会在下次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
