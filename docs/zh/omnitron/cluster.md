---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群与节点编队"
description: "多节点 Omnitron —— 主节点选举、状态复制与节点编队操作。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "0362ccdfa3733a05"
---

# 集群与节点编队 {#cluster-fleet}

当你在多个节点上运行 Omnitron 时，由两个子系统负责协调它们：**集群（cluster）**（主节点选举、控制平面一致性）与 **节点编队（fleet）**（节点清单、跨节点查询）。

本页将同时介绍这两部分。单节点运维人员可以跳过——除非启用 `cluster.enabled: true` 或已注册节点编队中的节点，否则这些机制均不会运行。

已对照 `apps/omnitron/src/cluster/` 及 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 验证。

如需直观了解 owner、guardian、节点拓扑以及 Console 相关术语，请先阅读[架构指南](./architecture.md)。

## 两种角色，两个层级 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群（Cluster） | 少量守护进程之间的主/从（leader / follower）关系 | `OmnitronCluster` |
| 节点编队（Fleet） | 节点清单、跨节点编队操作 | `OmnitronFleet`、`OmnitronNodes` |
| 状态同步（State sync） | 守护进程之间的批量复制 | `OmnitronSync` |

处于 `role: master` 的守护进程即控制平面。处于 `role: slave` 的守护进程独立运行，并通过 `OmnitronSync` 将状态同步回主节点。可选的集群协调机制通过 `OmnitronCluster` 观测当前的数据库租约持有者，但不会自动转移应用所有权。

## 适用场景 {#when-to-use-what}

| 部署架构 | 选用方案 |
| ----- | --- |
| 单机部署，无需高可用 | 两者均不需要 —— 使用默认的 `role: master`，不启用集群 |
| 多机部署，无主节点概念（各守护进程独立运行） | 节点编队（Fleet）—— 注册节点并跨节点查询 |
| 多个控制器需要共享同一权威状态观测 | 可选的 PostgreSQL 租约协调；外部效应仍需要接收端隔离（fencing）机制 |
| 多区域部署，自主边缘节点向中心主节点同步 | 节点编队（Fleet）+ 主从角色模式（无需启用集群） |

## 基于 PostgreSQL 的权威协调 {#postgresql-authoritative-coordination}

`LeaderElection` 现已使用可选的 `@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 表中的一行记录包含控制器标识、每次进程生命周期新生成的实例代数（incarnation）、持久化的十进制纪元（epoch）以及由 PostgreSQL 测定的过期时间。迁移 `016_cluster_lease` 会通过 Omnitron 的迁移门面创建此表；该提供程序不会在启动期间自动建表。

这取代了原先的对等节点选举实现。`requestVote` 和 `leaderHeartbeat` 不再作为 RPC 方法提供。远程调用方无法自称为主节点、更改任期（term）或抑制选举。其余所有集群 RPC 方法均需经过身份认证的权限校验。

租约的获取与续期均以同步方式提交。竞争者通过同一数据库行实现串行化；释放租约时会保留纪元值而非删除该行。新持有者会获得更高的纪元。已过期的授权无法续期，旧持有者也无法释放继任者的租约。十进制字符串可完整保留超出 JavaScript 安全整数范围的纪元值。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[行级锁](https://www.postgresql.org/docs/current/explicit-locking.html)以及[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。所有竞争者必须连接同一可写数据库，且其恢复与故障转移策略必须保留已提交的纪元。这是基于数据库的协调机制，而非独立的 Raft 法定人数（quorum）或复制式的 Omnitron 命令日志。

### 权威校验与效应隔离 {#authority-and-effect-fencing}

工作节点仅在验证控制器的 Ed25519 签名并从可写的 PostgreSQL 主库读取当前租约后，才会准入托管技术栈的停止操作。经签名的执行计划绑定了已接入的集群与节点、源项目与技术栈、owner 修订版本、应用世代（generation）、不可变容器 ID 以及过期时间。工作节点会在其持久化状态中记录已接受的最高纪元，并在应用关闭、基础设施退役以及容器移除之间再次检查权威状态。租约丢失可能导致部分停止；继续操作前，请检查各节点的执行结果，并从当前主节点获取新的计划。所有权转移前已准入的工作可以完成，不可达的节点则会保持未确认状态。

对于同一 PostgreSQL 事务内的效应，请使用 `PostgresLeaseStore.withLease`。接收端协议支持 `stack.stop` 和 `stack.resume-installed`。恢复流程会将上一次节点停止记录、应用世代、保留的发布版本、启动配置与调度位置绑定到一个新的签名操作中。每个节点在打开其 owner 之前以及每次分派启动前都会检查实时租约。已准入的启动可在主节点切换期间完成，后续启动则需要当前的有效权威。恢复计划具有 5 分钟的准入窗口。全新部署和基础设施置备需要单独的接收端适配器，参见[恢复已安装的应用](./projects.md#resume-installed-applications)。有状态故障转移还需要由数据服务强制执行的隔离机制（fence），参见[交付门禁](./release-readiness.md)。

控制器从发起数据库请求**之前**即开始计算本地新鲜度边界，利用单调时钟（monotonic time）以及防主机休眠的挂钟过期保护（并在延长租约前检查 `NodeLease.authorizeRenewal`）。延迟到达的响应无法开启一个新的完整租期。数据库故障、续期丢失或确认过期都会使控制器降级为从节点。在进程关闭或运维人员请求退位（step-down）之后，待处理的请求无法重新激活其主节点身份。

### 接入控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移 `016_cluster_lease` 应用到共享权威数据库。为守护进程服务环境配置 `OMNITRON_CLUSTER_DATABASE_URL`。授予控制器对 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限；工作节点仅需 `SELECT` 权限。远程连接必须使用 `sslmode=verify-full`。请采用能够保留已确认租约写入的数据库故障转移策略。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。所有参与者使用相同的集群 ID，每个安装实例使用唯一且稳定的接收端 ID，并在技术栈拓扑中固定每个目标匹配的 `nodeId`。节点地址可以独立于已接受分配的节点标识发生变化。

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

上述两个时间字段为可选项。每次租约必须至少覆盖三个心跳间隔。控制器还需要用于选举的本地编队标识。如果缺少配置或在重启时身份不一致，工作节点的持久化接入机制将拒绝启动。普通的单控制器编队可以使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 效果 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制平面服务 | 返回协调模式、权威状态原因、纪元、观测到的主节点以及租约新鲜度 |
| `stepDown()` | administrator | 在本地降级，释放当前纪元，并等待一个租约间隔后再重新参与竞争 |
| `isLeader()` | viewer/operator/admin 或控制平面服务 | 返回该控制器当前是否持有已确认的有效新鲜授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态信息包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及在 `fencedOperations` 中列出的该后端支持的接收端操作。在自动化脚本中请使用 `omnitron --json cluster status`。`participant` 用于区分控制器、已接入的工作节点和独立守护进程；工作节点会上报其已接入的标识。不含诊断服务的旧版对等节点将返回未知参与状态，并使 CLI 以非零退出码退出。恢复预检会单独检查进程属主的能力与保留的凭据。
`term` 为十进制纪元字符串，若未观测到任何权威状态则为 `null`。已过期的观测结果不包含 `leaderId`。原先的 `votedFor` 字段已被移除。CLI 报告的权威状态与原因和返回给 Console 节点诊断界面的信息完全一致。

如果无法确认租约释放，退位操作会报告失败；本地控制器仍保持降级状态，数据库租约则按正常周期过期，且绝不会声称已有其他控制器接管。进程关闭时也会在释放权威之前使待处理的获取或续期结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请先完成增量架构扩展并保留经过验证的回滚制品。现有的主从进程无需启用集群协调。切勿在已启用的控制平面中混用旧版对等选举控制器与租约控制器：在启用新的协调模式前，应先在所有参与者上禁用旧版选举。仅凭此变更本身既不会转移正在运行的工作负载，也不意味着有状态故障转移已安全就绪。

## 配置同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希跟踪器。该跟踪器对外暴露了比对与同步辅助方法。控制器之间生态配置文件的自动分发尚未接入守护进程启动流程，请在每个控制器上独立部署经过审核的声明文件。

## `OmnitronFleet` RPC 服务 —— 节点清单 {#omnitronfleet-rpc-service--node-inventory}

与集群不同，节点编队（fleet）是任意一组已注册节点的集合，无需进行主节点选举。

| 方法 | 权限 | 效果 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 列出所有已注册的编队节点 |
| `getNode({nodeId})` | viewer | 按 ID 获取单个节点 |
| `getSummary()` | viewer | 汇总健康状态与数量统计 |
| `registerNode(registration)` | operator | 向编队中添加节点 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级节点角色 |
| `drainNode({nodeId})` | operator | 对端点施加调度保留（`{ success, drainRevision }`）；运行中的进程保持在线 |
| `resumeNode({nodeId, drainRevision})` | operator | 当节点心跳新鲜（`<= 30s`）且 `drainRevision` 匹配时清除调度保留 |
| `releaseOfflineNode({nodeId, drainRevision})` | admin | 清除离线节点上的调度保留并将其标记为离线 |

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

`FleetSummary` 除在线/离线数量外，还会上报 `drainingNodes`。排空（Draining）会对该精确端点（`host` 不区分大小写 + `port`）施加准入保留，使新调度跳过该节点，而正在运行的工作负载则保持在线，直至被显式迁移或停止。

### 节点编队存活检测 {#fleet-liveness}

主调度器会按配置的健康检查间隔更新其自身的已注册记录。远程节点的健康状况与连通性来自对已注册节点的检查以及经过身份认证的网格（mesh）观测。调用方无法仅通过提供节点 ID 来更新任意节点的存活状态。

节点编队的离线检测阈值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（默认为 `90_000 ms`）。

## `OmnitronNodes` —— 扩展节点管理 {#omnitronnodes--extended-node-management}

Fleet 服务维护实时注册表；`OmnitronNodes` 则维护**已注册清单**（已声明的节点、SSH 凭据、健康历史记录）。两者有所重叠，但服务于不同目的。

核心方法分类：

- **清单管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **连通性检查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **历史记录**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置**：`getCheckConfig`、`setCheckConfig`（ping/SSH/omnitron 超时配置）。
- **Linux 部署与接入（管理员）**：`inspectUserEnrollment`、`completeSystemReceiver`、`sealSystemPreparation`，以及交付、预览、迁移和用户配对等操作（共 56 个公开方法）。

### 可用性状态条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 会返回按时间段分桶的历史健康数据。Web 应用使用该接口渲染绿/黄/红三色可用性状态条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每个时间桶 5 分钟） |

每个时间桶以 `0.0–1.0` 的百分比报告 ping / omnitron 的在线率。（守护进程的健康监控工作线程保留了更长的存储窗口——`retentionDays: 90`、`uptimeIntervalMs: 86_400_000`——但这些参数仅控制检查记录的存储，不影响此方法的默认窗口划分。）

## 状态同步 — `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

主从复制机制。从节点在本地收集指标、日志、链路追踪和告警事件。主节点每隔 15 秒通过已认证的 Netron 连接拉取批次数据，在摄取后确认已接受、重复或明确丢弃的 ID。失败的条目保持待处理状态。

| 方法 | 作用 |
| ---- | ---- |
| `drainBuffer({limit?})` | 从节点侧：无需等待周期性同步即可拉取待处理数据 |
| `ackDrained({ids, receipt?})` | 原子性地释放 ID 并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 测得的队列字节数/留存时长、持久化回执历史、连续进度以及已记录的丢失量 |

对于保留的历史数据，可通过[控制器对账](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅供机器调用的方法 `issueAlertDrill` 和 `inspectAlertDrill` 提供了[告警投递演练](./observability.md#alert-drill)的 Worker 侧能力。

### 连接凭据 {#connection-credentials}

对于已注册的节点，控制器始终会向守护进程建立一条 Xec SSH 隧道，并且仅向数字环回监听地址出示其 Bearer 令牌。仅靠可达的公网 TCP 端口只允许执行存活探测。内置的网状网络拨号器会为每个节点签发有效期为五分钟的 `service_role` 凭据，并在到期前 30 秒通过同一 Netron 对等连接续期该凭据，同时合并并发调用与心跳读取。在此期间，SSH 隧道和正在运行的操作均保持不断开。节点会在每次调用时独立校验签名身份及其过期时间。

凭据续期的截止时间为十秒。续期失败会阻止派发等待中的操作，并使用新凭据重新连接，但不会重放应用变更。签名被拒绝会清除缓存的节点签名密钥，而传输超时则不会认定密钥有误。网状网络状态会公开 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，但不包含凭据材料。CLI 和 Console 会区分已过期的身份与健康的已认证连接。

在引入按次调用令牌过期机制时，应先于节点更新主节点：旧版主节点无法为已接入的对等节点续期身份。自定义拨号器可提供 `refreshCredential` 和 `expiresAt`；不可续期的凭据在过期后需要建立新连接。未认证的普通连接仅能探测存活性，无法进行复制。

网状网络认证要求远程守护进程确认具有有限有效期的 `service_role` 主体。ping 仅能证明可达性；读取准入所需的发布版本、轮询发件箱以及下发命令均需要已认证的对等节点。当多个已注册的节点 ID 指向同一个守护进程地址时，该地址将处于不可控状态，直到注册关系消除歧义为止。

技术栈部署使用与网状网络相同的已注册守护进程主机、端口和可选节点 ID。注册表或信任库故障会在 SSH 派发之前终止部署。

在 SSH 引导阶段，批准主机指纹前请先将观察到的指纹与独立的可信副本进行比对。自动化流程会使用针对精确主机、SSH 端口和用户注册的固定指纹（pin）。若未配置固定指纹，Xec 则要求控制器账号的 `known_hosts` 中已存在匹配的条目。新机器必须先经过显式的信任决策，然后才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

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
- 从节点将已启用的数据类别缓冲在启用了 `synchronous=FULL` 的本地 SQLite WAL 中。所配置的字节预算可能会驱逐最早的未投递条目；这些丢失会被记录下来。
- 认证重连后主节点拉取会恢复；失败的条目仍保留在缓冲区中。
- 连接重试采用指数退避；应用进程继续独立运行。
- 幂等批次 — 可安全重试。
- 冲突解决：配置方面以主节点时间戳为准；从节点数据仅追加写入。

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

如果主节点离线，从节点应用仍可独立继续运行。复制机制最多按配置的缓冲区预算保留数据。当主节点恢复在线后，待处理数据会在后续扫描中排出；状态信息中也会保留任何数据丢失的证据。

### 分别解读连接、积压与投递状态 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 和 Console 节点详情页面通过浏览器安全的 `@omnitron-dev/omnitron/sync-reading` 入口采用相同的解析逻辑：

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

已连接的 RPC 通道仅证明可达性，并不代表复制正在进行。主节点必须先获取最新状态，然后才会报告进度。空队列表示已排空；有近期确认且队列留存时间较短表示同步跟得上。存在较早的待处理数据表示正在追赶，而缺少近期确认的队列则表示落后。持续时间均在源节点上测量，因此主机时钟偏差不会凭空制造出延迟。

新节点会报告精确的 UTF-8 负载字节数。`bufferSize` 涵盖待处理负载；`retainedBufferSize` 还包括已释放但尚处于保留期内的条目。两者均不是 SQLite 文件、其索引或 WAL 在文件系统上的大小。由事务触发器维护的单例记录加上索引定位可直接提供状态，无需在每次轮询时扫描整个队列。旧版模式则会采用实测回退方案。

可选的 `evidence` 对象在守护进程替换和常规数据保留清理后依然保留：

| 字段 | 含义 |
| ---- | ---- |
| `epoch`、`since`、`firstTrackedId` | 已记录历史的范围；对更早的数据不作任何保证推断 |
| `producedThrough` | 此缓冲区中生成的最高本地序号 |
| `releasedThrough` | 不再处于待处理状态的连续序号；可能包含丢弃或驱逐的条目 |
| `committedThrough` | 从 `firstTrackedId` 起连续的持久化负载回执；遇到待处理、未验证或丢失条目时停止 |
| `committedRows` | 通过初始数据库提交或后续绑定负载的对账确认的条目数 |
| `discardedRows` | 在记录拒绝原因后释放的永久拒绝条目数 |
| `unverifiedRows` | 缺乏持久化负载证明的已释放条目数 |
| `evictedRows` | 因本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`、`lastLossAt` | 已确认提交与已知丢失的持久化时间戳 |
| `reconciliation` | 后续的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 以及证明作用域（`master` 或 `source`） |

`unverifiedRows` 计数为零覆盖自 `firstTrackedId` 起的当前已记录纪元（epoch）。较旧的缓冲行可能带有 `syncOutcome = NULL`，因为其接收端早于回执记账机制。该缺失既不能证明其已持久化，也不能证明其已丢失；它们处于此对账边界之外，不会被静默认证。

这些序号字段均为字符串，以保留整数精度。边界位于首个受跟踪条目之前时，表示尚未证实任何连续回执。计数器仅适用于所声明的跟踪纪元。即使队列变空，丢失记录也依然可见；重启或数据保留清理过程不得将其抹除。

主节点在同一事务中将每条回执的结果与其数据一并持久化。丢失的响应和重复发送的批次都会保留该结果：先前被丢弃的条目绝不会变成重复提交。如果记录丢弃结果失败，源节点会让该条目保持待处理状态。自迁移 `015_persistent_metrics` 起，指标通过 Titan 的 PostgreSQL 适配器在同一事务中写入。因此，成功的回执既证明了负载已提交，也证明了其账本条目已提交。原始测量时间戳和已认证的源节点信息均会保留。

在已更新的从节点守护进程上，Titan 的 SQLite 适配器会在同一个事务中写入图表历史和复制发件箱。发件箱写入失败会同时回滚两者；使用相同样本 ID 重试不会将重复项入队。这取代了可能会跳过延迟样本的轮询水位线机制。图表保留清理绝不会删除尚未投递的发件箱条目。

历史 `unverifiedRows` 不会在升级后自动提升状态。旧版内存目标端可能已接收数值，但并未持久化其原始样本。旧节点可以立即接收新的持久化回执，但仍需更新自身的后端以获得原子本地发件箱能力。缓冲区限制和已知丢失计数器继续生效；参见[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 对账历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 可检查保留的已释放指标条目。当旨在修复所识别的历史数据时，请添加 `--restore`。分页受条目数和字节数限制，会固定源纪元/边界，并返回键集游标。正常的采集与复制继续独立运行。

仅当样本的指标名称、应用、源节点、标签、原始时间戳和数值完全一致时，才视为匹配。重采样后的图表数据并非精确的源样本。使用不同内容复用同一身份标识会导致事务失败。缺失的历史数据会使用与正常摄取相同的稳定样本身份标识和 Titan PostgreSQL 适配器进行恢复。恢复旧数据点不会替换最新的仪表盘（gauge）当前值。

主节点的 `sync_reconciliations` 日志会记录一条新的 `present` 或 `restored` 证明、负载哈希、样本身份标识、源纪元、原始账本结果、回执 ID 和验证时间。已恢复的样本、证明以及汇总计数器会一并提交。原始 `sync_ingested` 声明保持不变：今日执行的修复并不能证明旧版接收端在最初投递时就已提交了数据。

在源节点侧，证明必须与仍保留的不可变负载和纪元相匹配。其日志、`unverifiedRows` 的减少以及 `committedRows` 的增加会在同一个 SQLite WAL/FULL 事务中提交。确认流程会在读取源快照之前先预留 SQLite 写入锁，因此并发的实时摄取不会使延迟的读转写升级失效。原始 `syncOutcome` 和 `syncedAt` 保持不变。重复分页和丢失的响应不会导致条目被重复计数或重复恢复。失败后只需使用同一游标重试即可；无需重置队列或恢复数据库。其他数据类别、已被裁剪的负载、已拒绝的条目、存在冲突的内容以及其他纪元均无法通过此指标恢复路径获得认证。

可选日志拥有独立且带校验和的 `sync_reconciliation_migrations` 迁移历史，通过 Titan/Kysera 使用公开的 Omnitron 迁移运行器执行。它会新增两张表，并保持核心注册表不变。使用相同代码构建并经审查的 Worker 可在旧节点正在运行的守护进程旁执行对账，无需更改应用归属或服务单元。请固定并验证该 Worker，使用节点现有的原生依赖，并先测试能否使用旧版运行时重新打开其数据库。常规 CLI 使用 RPC，绝不会隐式安装 Worker。

恢复操作遵循 `monitoring.metrics.historyMaxAge`；在保留期过后因清理而缺失的已提交数据不会被静默复活。证明记录的是过去的提交事实，而非无限期的负载保留或副本/备份可用性。证明日志独立于图表和队列保留策略之外，仅保留哈希与身份标识，而不保留完整负载。只要仍存在任何未解决的历史缺口或已记录的数据丢失，连续边界就会保持保守，停留在先前的边界处。只有当所有缺口都已结清且不再存在已知丢失时，边界才会越过该不确定区间向前推进。CLI 和 Console 会区分已验证/已恢复计数与未解决的历史数据；不可读的证明日志仍会作为显式诊断错误呈现。

### 交付回执之前的历史数据 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始的持久化交付证明。常规的 `node reconcile` 命令刻意停留在已跟踪边界之内。独立的保留历史审计可以在不重写原始声明或将该边界回退的情况下，确定当前存在哪些数据。

恢复遗留历史数据时，请按以下顺序操作：

1. 在队列保留策略清除更多证据之前，在其源节点上保留一致的 SQLite 快照。盘点较旧的快照和 PostgreSQL 备份；排除验证数据库和合成的冒烟测试记录。
2. 依据完整内容验证重叠的源标识。按原始缓冲区序列或日志 UUID 合并重复的快照。记录源文件哈希、精确时间范围、行数以及任何缺失的序列范围。
3. 将有界分页与目标端进行比对检查。指标必须与其原始名称、值、时间戳和规范化标签匹配。重采样后的仪表指标（gauge）不是原始测量值。旧的 SQLite 日志保留的是毫秒级精度，而非其传输时的微秒序列：请按保留的精度进行比较，包括所有结构化字段和相等记录的数量。
4. 仅恢复缺失且符合条件的记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；载荷、分页证明和进度计数器会随持久化的 PostgreSQL 设置一并提交。在经过审查的维护工作器中，保持经过身份验证的传输、原生运行时以及内存/分页预算的显式配置。守护进程绝不会隐式安装或执行此类工作器。
5. 在恢复完成后重复执行一次只读内容比对。保留快照和审计报告，包括任何未解决的范围或精度限制。

原始文件可以提供数据库快照中缺失的额外事件。在其宿主机上保留原始文件，包括活动文件的固定字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。在插入前，同时检查完整结构化内容以及现有事件的时间和消息：元数据不匹配属于明确未解决的情况，而不是添加重复项或覆盖旧行的许可。将无日期的行和不完整的多行记录保持归档状态；物理行数不等于丢失的事件数。

时间/消息冲突只能借助额外的标识证据来解决。例如，两条相邻的生命周期记录可能在同一毫秒内命名了不同的 `workerId` 值。在将它们视为两条独立事件之前，请比较原始行、它们的哈希以及所有已存储的字段。仅凭不同的元数据值本身，不足以确定是事件缺失还是同一事件被转换。

将经过审查的恢复记录为一个带有 `resolvesGap` 的新 `HistoryManifest`：包含 `sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简明的 `explanation`。该引用必须匹配同一节点和类别上已经验证的源，且具有已知的正缺口计数，并与新源的预期计数相等。原始清单和分页证明保持不变。未知计数、已变更的指纹、竞争性恢复以及已过期记录均无法关闭缺口。只有包含每一行预期数据且哈希链正确的最终事务，才会公开独立的恢复证明。这些属于经过审查的维护操作，而非接受任意解决标志的新 RPC。

`sync_history_sources` 存储不可变的清单和进度；`sync_history_pages` 存储有序的分页哈希和提交结果。它们独立的带校验和迁移历史使用 Omnitron/Titan/Kysera 运行器。各个分页构成一条哈希链，其最终摘要和总行数必须与源清单匹配。响应丢失时可以重放同一分页；数据变更、链条断裂或标识冲突会导致事务失败。部分导入会保持显式的部分完成状态。正常摄取、实时仪表指标、源计数器和应用所有权不受影响。

使用 `omnitron node check <node>` 检查覆盖率，或在 Console 节点诊断中展开 **回执之前的历史数据 · 覆盖范围与缺口（History before receipts · coverage and gaps）**。两者读取相同的 `history` DTO：源时间范围、已检查/预期行数、已存在/已恢复计数、验证时间、保留的时间戳精度以及显式缺口。已恢复的缺口会在 `resolved` 下显示其说明、验证时间和独立的源 ID；未解决的缺口保持可见。已验证的源范围并不能证明更早的历史数据。未知的缺失行数仍然保持未知；空队列无法将其变为零。

在修复期间遵循已配置的保留策略。指标恢复会拒绝超出其历史时间跨度的数据点。所选日志时间跨度之外的缺失日志会被计为 `expiredRows`，并保留在受保护的源归档中；不会为了再次被清理而重新插入它们。提交证明描述的是特定时间点的一次审计，而非对每一份载荷的永久保留。数据库备份可以独立证明现有的日志 UUID 及其完整内容，而无需在实时表中创建第二份副本。

### 可重现的原生节点包 {#reproducible-native-node-bundles}

在运行版本旁边准备原生守护进程更新。包含 `package-lock.json` 的包会使用 `npm ci --omit=dev` 安装；安装器在发布候选目录之前会拒绝任何对该锁文件的更改。不含锁文件的旧包会保留其安装路径，但其传递依赖版本并未冻结。准备可重复的集群滚动发布时，请包含并验证锁文件。

安装与激活相互分离。安装阶段会验证归档哈希、安装到一个全新的同级目录、执行其 CLI，并记录生成的依赖树。复用该版本时会验证其完整的安装回执，而不会原地修补正在运行的发行版。原生依赖必须针对目标的操作系统、架构和 Node 运行时进行构建与测试；macOS 冻结运行时不是 Linux 包。

对于仍然持有应用进程的守护进程，完整节点更新需要一次受控重启。请先采集精确的运行中及已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态以及复制队列。每个应用都必须声明其依赖是否独立，或者提供可逆的框架绑定契约。在维护前，于隔离副本上同时验证候选绑定以及上一版绑定的恢复。回滚期间保留应用发行版、凭据和数据；切勿用旧的复制数据库覆盖备份之后采集的条目。

在激活之前，Omnitron 会使用候选版本的隔离读取器读取此前在线应用的磁盘引导声明、服务所用的 Node 可执行文件、预加载参数、工作目录以及私有环境。若读取失败，会在停止任何进程或重新绑定依赖之前拒绝此次切换；CLI 和 Console 会收到相同的升级失败信息。该环境保留在节点上，不会写入清单或恢复回执。相同的引导路径仅检查一次，离线应用不会被导入，传统应用仍受其绑定与健康契约的覆盖。该读取操作具有两分钟的总超时限制。这会针对当前应用绑定验证加载器，但不能替代在隔离副本上测试候选绑定。

读取声明并不会导入每一个工作器模块。在切换隔离或固定版本的应用运行时之前，请验证其完整的物理 npm 依赖图以及包哈希和原生插件。即使 Node 存在同名的内置模块，声明为 `process`、`buffer` 或 `events` 的依赖仍然是一个 npm 包；使用内置模块替换它的清单虽然能通过哈希检查，但在执行诸如 `process/` 的导入时会失败。将每个注册项的验证器和依赖快照随其产物一并保存，并在停止应用前拒绝不完整的快照。

每次仅更新一个节点。在推进到下一个节点之前，验证每一个此前运行中的应用的健康状态、RPC 身份验证和复制进度。仅守护进程处于运行状态并不足以满足此检查。[后端交接工作流](./backend-handoff.md)仅在单独准备的常驻所有者切换之后才可用；普通的节点包升级不会静默更改进程所有权或系统账户。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

主节点与工作节点可独立升级。新主节点会附加一个包含 `committedIds` 和 `discardedIds` 的版本化回执；旧节点会忽略该额外字段。新节点仍然接受旧确认信息，并将其记录为未验证状态。仅向自定义接收器推送的工作器在升级其控制器之前，需要支持经过身份验证的拉取模式。在推进滚动发布之前，请检查新鲜的网状状态以及新回执。

在 SQLite 迁移期间，现有待处理 ID 保持不变。新追加的条目在线路上使用持久化的随机缓冲区纪元（epoch）和序列号。因此，新的本地数据库不可能与先前数据库在主节点账本中的 ID 发生冲突。来自另一个纪元的回执会被拒绝。恢复数据库快照并不等同于创建新数据库：请将整个状态一并恢复，并与主节点协调重放。切勿手动复制表或重置序列。

SQLite 证据使用由 Titan 和 Kysera 支持的公开 Omnitron 迁移运行器。Schema 变更与迁移历史会一并提交。该迁移是增量式的，没有破坏性的自动回滚。较旧的主节点可以确认新的节点批次，但其回执仍保持未验证状态。在节点开始发出带纪元限定的 ID 之后，降级其二进制文件需要一份显式的兼容性方案：较旧的生产者会退回到数字 ID，从而可能在不同的账本键下重新发送待处理条目。后端兼容性检查同时涵盖主节点与本地节点的迁移注册表。主节点迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为无法可靠地推断先前的丢弃记录。去重账本具有保留窗口，而非无限期的精确一次（exactly-once）归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在当前服务保持运行的同时接收经认证的算子（operator）和主机计划（host plan）。请将交付与激活视为两次独立的审批。使用管理员账户操作，并为每台主机保留原始收件箱 ID、清单摘要（manifest digest）以及评审记录（review）。

| 阶段 | 命令 | 需保留的凭证 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 已固定的管理员注册信息。此操作仅读取控制器记录，不会联系节点。 |
| 准入接收器归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档的本地目录评审记录及独立认证证明。 |
| 绑定接收器 | `omnitron fleet rollout import-receiver <binding>` | 所选接收方的本地收件箱 ID 和清单。 |
| 安装接收器 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回一个摘要；`install` 和 `inspect` 需要该摘要以及原始清单。传输前与解包后的卷容量预算会在 `/root` 和 `/root/.omnitron-maintenance/runtime/releases` 上预留 `runtimeReserveBytes`（容量的 1/64，范围 1–8 GiB）以及归档、校验器、源文件、副本和取整余量（当存在完整卷读数时，空间不足拒绝对每个角色会附带精确的字节差额）。已确认的复制前预留不足拒绝会记录 `runtime-copy-refused`（`copy-refused.json`，审计事件 `refused-before-copy`）；结果未知的空槽位会记录 `passive-receiver-vacancy`（`replayAuthorized: false`）。请配合独立的已安装检查器使用 `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> ...` 来完成未决的被动接收器，而无需重放原始安装。淘汰被动接收器上传时，系统会记录持久化的 `upload-retired.json` 回执，从而使后续目录暂存仅在已淘汰槽位上运行 `verify-tree`，然后再回退到常规目录传输。安装操作不会改变当前的运行时选择。 |
| 导入算子或计划 | `omnitron fleet rollout delivery-import <binding>` | 每次交付各自对应的本地收件箱和清单。 |
| 交付输入 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留来自 `review` 的接收方摘要，将其用于 `operator` 或 `plan` 以及后续的 `inbox-status` 或 `inspect`。内核目录暂存（`stageCatalogRuntime`）会通过 stdin 复用已验证被动接收器保留的 `runtime.tgz`，无需重新上传相同字节。 |
| 评审切换 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件箱、其清单、接收方评审记录以及原生选择修订版本。批准前请核对返回的技术栈（stack）以及应用和容器计数。 |
| 观察、封存或重新验证直接切换 | `omnitron fleet rollout system-preview <inboxId>` / `system-transition observe-prepare\|observe\|observe-external\|status` / `system-seal <review\|seal\|observe> <inboxId>` / `system-revalidate <review\|apply\|observe> <inboxId>` | `system-preview` 验证保留的运行时预览及已保存的回滚启动配置（`coldStackAdmissionProtocol: 1`、`runtimeRestartProtocol: 1`）；`observe-prepare` 在失败时仅暴露一个有界的 `refusal-<hostReview>-<uuid>.json` 诊断文件，而不会重复执行 prepare；`observe-external --review <sha256>` 使用主机已接受的 `runtime update status --journal` 回执摘要，在尚未尝试的 schema-5 计划上对账独立完成的直接安装；`system-seal`（或 `xec update seal-deploy`）通过独立的已验证算子封存未确认的直接准备，而无需启动替换；`system-revalidate`（或 `xec update revalidate-deploy`）通过独立的续期算子一次性更新已封存的保留栈启动选择，并记录持久化的尝试/确认/验证条目（`node.system-transition.revalidate.<op>`）。 |
| Linux 用户管理器配对 | `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | 只读注册登记（`user-enrollment`、`schema: 1`、`activationAuthorized: false`）、放置经认证的用户管理器算子归档（`xec host-operator --user-pair`）、观察并交付 `userDeploymentPolicy` schema-1 计划，以及执行或观察已批准的常驻 user-pair 命令（带 `kind: 'user'` 的 `xec update deploy <policy>`）。 |

以上均为命令名称，具体所需输入请使用已固定 CLI 的 `--help` 查看。只有转换命令的 `apply` 子命令可以请求执行已评审的切换。`apply` 和 `recover` 除了在 `--recipient-review` 中传入接收方摘要外，还必须在 `--review` 中传入原始准备摘要。

### 将空白 Linux 主机配置为常驻从节点 {#commission-empty-linux-slave}

对于安装了 systemd 的干净 **Debian 或 Ubuntu x86-64** 主机，只要其已注册 `root` SSH 端点（已固定主机密钥且具备基础租约工具 `flock`、`timeout`、`sync`——无需 Node、全局 npm 或项目检出），即可在控制器上一次性发布经验证的 Linux x64 `v24.10.0` 分发版，并通过 [Console → Nodes](./console.md#nodes) 进行安装：

1. 在控制器上（运行于 `$OMNITRON_HOME/runtime/releases/<readerArtifact>` 处经独立验证的原生 SDK 所对应的 Node 版本下，并带有已固定的 `@xec-sh/linux-fs` `0.13.10` tarball），将确切版本认证并发布到 `$OMNITRON_HOME/initial-node-catalog/<artifact>`（在 `0700` 目录中包含权限为 `0600` 的 `inventory.json` 和 `verify-tree`；返回 `activationAuthorized: false` 且绝不会联系目标主机）：

   ```sh
   # Qualify via CI, download (resumable with the same private 0700 --work dir), and publish:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --previous "$PREVIOUS_COMMIT" --work "$PRIVATE_WORK_DIR" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"

   # Or publish an already-qualified sealed Linux x64 runtime directory:
   pnpm exec xec publish-initial-runtime "$COMMIT" \
     --source "$SEALED_LINUX_DIR" --artifact "$LINUX_ARTIFACT_SHA256" \
     --reader-artifact "$READER_SHA256" --linux-fs "$LINUX_FS_TGZ"
   ```

2. 在已注册节点上打开 **Console → Nodes → Install Omnitron** 并确认。在同一个可续期的 Xec 部署租约下，控制器会校验操作系统/架构/systemd/磁盘预留空间及无历史 Omnitron 单元，通过 `apt-get` 安装缺失的基础软件包，创建主目录为 `/var/lib/omnitron-node`（权限 `0700`）并启用 systemd linger 的锁定 `omnitron` 账户，通过 `bootstrapReceiver` 传输并验证运行时，执行下述 3 步初始 system-pair 序列，确认全部三个角色 PID（`ownerPid`、`guardianPid`、`backendPid`）及守护进程健康状态，注册 `/root/.omnitron/bin/node` 与 `config.json` 以支持托管更新，启用 `omnitron-owner.service` 和 `omnitron-daemon.service` 以便重启自启，并在保留校验器的同时清理临时暂存文件。

如果服务账户已在运行无根（rootless）Docker（`/run/user/<uid>/docker.sock`），首次系统准备会将经验证的 `DOCKER_HOST` 固定在私有监管记录中；如果在尚无任何工作负载的全新初始从节点上完全未安装 Docker，则 [`DockerHealthIndicator`](./observability.md#dockerhealthindicator) 会报告 `healthy`（`source: 'not-required'`），直到引入 Docker 或工作负载为止。

当手动配置空白 Linux 主机时（系统级与用户级 systemd 管理器均报告不存在 `omnitron-owner.service` 和 `omnitron-daemon.service`），请直接运行以下三个独立步骤：

1. 在专用非 root 服务账户下（使 `OMNITRON_HOME` 等于其 `~/.omnitron`），检查并仅写入常驻从节点策略（含 `executionHost.enabled: true` 的 `config.json`，由 `runtime/initial-slave.json` 跟踪）：依次运行 `omnitron --json service initialize-system-slave --check` 和 `omnitron --json service initialize-system-slave <review>`。
2. 在同一专用账户下，使用 `omnitron service install --scope system --prepare` 准备系统单元，然后发布首份私有监管记录（`supervision.json` 和 `execution/`，由 `runtime/initial-supervision.json` 跟踪）：依次运行 `omnitron --json service publish-initial-system-plan --check` 和 `omnitron --json service publish-initial-system-plan <review>`。
3. 以主机管理员身份（`root`，在 `HOME=/root` 且不设置 `OMNITRON_HOME`、`NODE_OPTIONS` 或 `NODE_PATH` 的干净环境中使用独立的已验证运行时），评审、安装或观察处于停止状态的 `/etc/systemd/system` 单元对（会在 `/var/lib/omnitron-system-pair` 下写入标记，并在状态为 `partial` 时以退出码 `1` 退出）：`omnitron --json service system-pair-initial <review|install|observe> --publication <base64url> [--review <digest>]`。

对于 Linux systemd 上全部三个角色的无人值守直接冷替换 A→C（包括使用字面量 `systemd-run` 参数的 systemd 249），当候选版本 C 声明了 `directPairRestartProtocol: 1` 时（在 Node `22.23.4` 或 `24.10.0` 上通过两份连续原生构建回执 `[A, C]` 完成认证，并在至少 30 秒内连续 3 次不健康检查后演练自动回滚），请使用 `xec update deploy <policy>` 或 `xec update host-auto <policy>`。`xec update deploy` 会将 `acceptedUnits`（owner/guardian 单元的 SHA-256 指纹）持久化到 `operation.json` 中供下次策略注册使用，支持在策略中配置 `releaseTrees` 以便在暂存前、验收时和回滚时验证已批准的应用目录树迁移，并在持久化验收后仅清理已验证的重复收件箱 `runtime.tgz` 文件（而具有 `receiverRetentionProtocol: 1` 的常规后继接收器安装仅在租约下且剩余 RPC 预算充足时淘汰前一次上传的重复 `source/` 和 `runtime.tgz`，绝不在 `inspect` 时执行；在确认 Linux 系统级或用户级冷更新后，控制器会自动推导连续的已验收发布边，并下发独立的保留租约——`service system-transition retire --retention <hex>` 或 `service user-pair-retention --request <hex>`——在分离并移除被取代的运行时以及审计 `node.runtime.retention` 之前，验证全部四个本地 SQLite 存储、活动进程以及当前/回滚/引导制品）。在传输大型制品前，可使用 `pnpm exec xec host-usage --node-id <uuid> --fingerprint <pin> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]` 检查已分配的主机磁盘使用情况（该命令会生成一个只读 Pipeline，先校验 SSH 指纹固定，再运行有界空闲优先级的 GNU `du`，或在指定 `--tree capacity` 时使用 `df` 查看 `/` 和 `/home` 的容量/inode）。对于 Linux 用户管理器主机（`kind: 'user'`），请使用 `omnitron --json fleet rollout user-enrollment <file>` 对已注册主机进行只读检查，使用 `xec host-operator <commit> ... --user-pair [--native-archive <file>]` 将已验证的算子归档注册到 `$OMNITRON_HOME/user-pair-operators/<review>`，并运行 `xec update deploy <policy>` 完成单次评审后端暂存、基于版本/接收方固定的网关暂停/验证/释放（`omnitron stack maintenance --user-hold <hex>`）、常驻 user-pair 交接（`verifyManagedBoot`），以及在验收后淘汰至多一个先前已淘汰失效安装器的未发布 `.install-<token>` 副本。可使用 `xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]` 将归档下载与针对已评审 `NATIVE.json` 的读取器锁分离或复用私有已验证的 GitHub Actions ZIP；使用 `xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run | --review <digest> [--observe]]` 在不重放的情况下封存未确认的直接准备；使用 `xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run | --review <digest> [--observe]]` 通过独立的续期算子一次性更新已封存的保留栈启动选择；使用 `xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>]` 在已验收的直接安装或已验证的历史迁移后淘汰本地日志中陈旧的 `pending: 'prepare'` 条目（绝不可用于不确定的 apply）；以及使用 `xec host-client` 生成一个权限为 `0700` 的启动器，通过 `runuser` 放弃 root 权限并运行服务账户所选定的 CLI。

**如果响应丢失**，请保留同一个收件箱。对于接收器安装，请使用 `receiver inspect`。对于被动交付，请将 `delivery inbox-status` 与 `delivery inspect` 进行对比。对于系统转换，在考虑恢复操作前请先检查 `system-transition status` / `observe` 以及原始实例和算子回执。再次发送 apply 请求可能会中断正在进行的切换。

### 主机接管环节 {#linux-host-operations}

在接收端，`omnitron service system-delivery` 会在接收文件前检查已登记的端点、账户和物理实例；`omnitron service receiver-completion` 和 `omnitron service receiver-retention` 负责被动接收完成确认以及先前上传文件的清理；`omnitron service system-preview` 在服务账户下读取保留的运行时预览和已保存的回滚启动检查结果；而 `omnitron service system-transition`（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`，以及带 `--retention <hex>` 的 `retire`）负责监管经审核的 systemd pair 切换（其中隐藏命令 `omnitron service system-seal` 用于封装未确认的直接准备结果，隐藏命令 `omnitron service system-revalidate` 用于单次续订已封装的保留技术栈启动选项）。对于空主机投产，专用账户运行 `initialize-system-slave` 和 `publish-initial-system-plan`，root 管理员运行 `system-pair-initial`。对于 Linux user-manager 主机，`omnitron service user-enrollment`（只读）、`omnitron service user-operator`、`user-pair-prepare`、`user-pair-import`、`user-pair`（`execute`、`observe`）、隐藏的 `omnitron service user-pair-maintenance` 工作进程以及隐藏的 `omnitron service user-pair-retention` 工作进程负责只读登记、基于租约的操作器放置、计划绑定、网关挂起、一次性执行以及废弃运行时的退役清理。主机侧对账可以检查中断的操作。外部替换后的前向启动需要单独的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由切换机制启动的隐藏工作进程，请勿手动调用。

有关准入资格输入、准入条件、副本容量策略和恢复流程，请参阅 [0.4.51 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md)、[接收端完成指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/docs/receiver-completion.md)、[部署指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/DEPLOYMENT.md) 和 [集群容量指南](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/CLUSTER-CAPACITY.md)。

### 集群容量与滚动准入 {#cluster-capacity-and-rolling-admission}

在 `omnitron.config.ts` 中为技术栈声明可选的 `capacity`（`StackCapacity`），即可根据峰值连接数、峰值每秒请求数和冗余余量计算所需副本数（`serving + reserveNodes`）以及可选的最低主机成本。如果剩余其他就绪主机（观测数据距今 `<= 30s`）少于 `required - 1` 台，滚动集群部署会自动暂停；同时优先选择迁移所有者，其次是已确认空闲或已停止的槽位，并在按节点选择之前锁定整个技术栈范围的 Redis 数据库分配。使用 `omnitron topology capacity <project> <stack> [--draft]` 检查并暂存新增配置。

## 多区域模式 {#multi-region-patterns}

每个独立区域应使用不同的集群 ID 和权威数据库。单个跨区域控制平面要求每个参与者都能在其租约预算时间内连接到同一个可写主库。独立管理的节点无需加入集群，即可使用舰队清单和复制功能。

## 连接中断与数据库故障转移 {#connectivity-loss-and-database-failover}

当续租失败或本地截止时间到期时，发生网络分区的控制器会失去其可用权限。无法读取权威主库的工作节点会拒绝新的停止操作。只读备库无法授权停止操作。数据库恢复后，需将恢复的租约历史与接收端已接受的纪元进行比对。若出现较旧的纪元或同一纪元存在冲突的实例标识，则需要进行对账。在重试部分完成的操作之前，应保留现有的应用所有者并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 检查集群状态 | `omnitron cluster status` |
| 主动释放当前领导权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 列出舰队成员与挂起状态 | `omnitron fleet list` |
| 设置放置挂起（排空） | `omnitron fleet drain <member-id> [--apply]` |
| 恢复已排空的成员 | `omnitron fleet resume <member-id> --revision <rev> [--apply]` |
| 释放离线且已排空的成员（管理员） | `omnitron fleet release-offline <member-id> --revision <rev> [--apply]` |
| 单节点连通性检查 | `omnitron node check <id>` |
| 告警投递演练 | `omnitron node alert-drill <node> [--reconnect]` |
| 对账工作节点指标 | `omnitron node reconcile <node> [--restore] [--pages] [--after] [--through] [--epoch]` |
| 查看舰队状态 | `omnitron fleet status` |
| 查看舰队健康度 | `omnitron fleet health` |
| 查看舰队指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将观测到的领导者身份作为后续操作的授权依据。** 必须在数据库事务或远程接收端验证当前纪元。
- **在同一协调命名空间内为控制器使用独立数据库。** 所有竞争者必须使用同一个在恢复时保留纪元的可写权威数据库。
- **将旧版对等节点投票与 PostgreSQL 租约混用。** 在准入协调工作之前，通过经审核的计划迁移所有已启用的参与者。
- **删除过期的租约行。** 这会重置隔离纪元；应在保留历史记录的前提下释放所有权。
- **无界连接池/锁等待。** 配置有限的连接池获取截止时间；租约操作本身已限制 SQL 语句和锁等待时间。
- **将 `OmnitronSync` 当作低延迟 RPC 使用。** 它采用批量复制，标称主节点拉取周期为 15 秒。如需跨守护进程实时协调，请直接向相关服务发起 RPC。
- **修改从节点的 `data/daemon-state.db` 并期望其同步传播。** 从节点位于主节点配置的下游，本地修改会在下次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统的定位
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
