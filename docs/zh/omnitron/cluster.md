---
sidebar_position: 9
id: "zh/omnitron/cluster"
slug: "/zh/docs/omnitron/cluster"
title: "集群与机群"
description: "多节点 Omnitron —— 主节点选举、状态复制与机群操作。"
locale: "zh"
canonicalId: "omnitron/cluster"
canonicalSha256: "9cab86cc1b6deed2"
---

# 集群与机群 {#cluster-fleet}

当你在多个节点上运行 Omnitron 时，会由两个子系统进行协调：**集群**（cluster，负责主节点选举与控制面一致性）和**机群**（fleet，负责节点清单与跨节点查询）。

本页涵盖这两个部分。单节点运维人员可以跳过 —— 在未配置 `cluster.enabled: true` 或未注册机群节点时，这些功能均不会运行。

已基于 `apps/omnitron/src/cluster/` 与 `apps/omnitron/src/services/{fleet,sync,node-manager}.rpc-service.ts` 验证。

如需通过图示了解 owner、guardian、节点拓扑以及 Console 术语，请先参阅[架构指南](./architecture.md)。

## 两种角色，两个层级 {#two-roles-two-layers}

| 层级 | 概念 | 服务 ID |
| ----- | ------- | ---------- |
| 集群（Cluster） | 一小组守护进程之间的主节点（leader）/ 从节点（follower） | `OmnitronCluster` |
| 机群（Fleet） | 节点清单、跨节点机群操作 | `OmnitronFleet`、`OmnitronNodes` |
| 状态同步（State sync） | 守护进程之间的批量复制 | `OmnitronSync` |

处于 `role: master` 的守护进程即控制面。处于 `role: slave` 的守护进程独立运行，并通过 `OmnitronSync` 同步回 master。可选的集群协调机制通过 `OmnitronCluster` 观测当前的数据库租约持有者；它不会自动转移应用所有权。

## 选型指南 {#when-to-use-what}

| 部署场景 | 适用方案 |
| ----- | --- |
| 单机部署，无需高可用 | 两者均无需使用 —— 默认为 `role: master`，无集群 |
| 多机部署，无主节点概念（各守护进程相互独立） | 机群（Fleet）—— 注册节点并跨节点查询 |
| 多个控制器需要共享权威状态观测 | 可选的 PostgreSQL 租约协调；外部副作用仍需接收端防护（fencing） |
| 多区域部署，自主边缘节点同步至中心主节点 | 机群 + master-slave 角色模式（无需集群） |

## 基于 PostgreSQL 权威源的协调机制 {#postgresql-authoritative-coordination}

`LeaderElection` 现已使用可选的 `@omnitron-dev/titan-database/coordination` 提供程序。`titan_database_leases` 中的一行记录会保存控制器标识、每次进程生命周期全新生成的实例代数（incarnation）、持久化的十进制 epoch，以及由 PostgreSQL 测算的过期时间。迁移脚本 `016_cluster_lease` 会通过 Omnitron 的迁移外观层（migration facade）创建该表。提供程序本身不会在启动时建表。

这替代了原有的对等节点选举（peer-election）实现。`requestVote` 和 `leaderHeartbeat` 不再作为 RPC 方法存在。远程调用方无法自行宣布成为主节点、更改任期（term）或抑制选举。其余所有集群 RPC 方法均要求经过身份认证的权限。

租约的获取与续期均以同步方式提交。竞争者通过同一条数据库行实现串行化；释放租约时会保留该 epoch 而不将其删除。新的持有者会获得更高的 epoch。已过期的授权无法续期，旧持有者也无法释放继任者的租约。采用十进制字符串可在超出 JavaScript 安全整数范围时仍完整保留 epoch。

PostgreSQL 提供了[冲突感知插入](https://www.postgresql.org/docs/current/sql-insert.html)、[行级锁](https://www.postgresql.org/docs/current/explicit-locking.html)和[数据库时钟](https://www.postgresql.org/docs/current/functions-datetime.html)。所有竞争者必须使用同一个可写数据库，且其恢复/故障转移策略必须保留已提交的 epoch。这是一种基于数据库的协调机制，而非独立的 Raft 法定人数（quorum）或可复制的 Omnitron 命令日志。

### 权威性校验与副作用防护 {#authority-and-effect-fencing}

工作节点仅在校验控制器的 Ed25519 签名并从可写的 PostgreSQL 主库读取当前租约后，才会准入托管技术栈停止（stack stop）操作。已签名计划会绑定已注册的集群与节点、源项目与技术栈、owner 修订版本、应用代数（application generation）、不可变容器 ID 以及过期时间。工作节点会在其持久化状态中记录已接受的最高 epoch，并在应用关闭、基础设施退役与容器移除之间再次校验权威性。租约丢失可能导致部分停止；继续操作前，请检查各节点结果并从当前主节点获取新计划。在主节点切换前已准入的工作可以完成，不可达的节点则会保持未确认状态。

对于处于同一 PostgreSQL 事务内的副作用操作，请使用 `PostgresLeaseStore.withLease`。接收端协议支持 `stack.stop` 和 `stack.resume-installed`。恢复流程会将最近一次节点停止状态、应用代数、保留的发布版本、启动配置以及部署位置绑定到一个新的已签名操作中。每个节点在打开其 owner 之前以及派发每次启动之前都会检查当前活跃租约。已经准入的启动操作可以在主节点切换过程中完成，后续启动则需要当前的有效权威性。恢复计划具有 5 分钟的准入时间窗口。新部署与基础设施置备需要单独的接收端适配器，参见[恢复已安装应用](./projects.md#resume-installed-applications)。有状态故障转移还需要由数据服务强制执行防护（fence），参见[交付门禁](./release-readiness.md)。

控制器会从发出数据库请求**之前**开始计算本地新鲜度边界，同时使用单调时间与用于防范主机休眠的挂钟过期保护。延迟抵达的响应无法开启一个新的完整生命周期。数据库故障、续期丢失或确认过期都会使控制器降级为从节点。在进程关闭或运维人员主动请求降级（step-down）之后，待处理的请求无法重新激活其主节点身份。

### 注册控制器或工作节点 {#enroll-a-controller-or-worker}

将 Omnitron 迁移脚本 `016_cluster_lease` 应用到共享权威数据库。为守护进程服务环境配置 `OMNITRON_CLUSTER_DATABASE_URL`。授予控制器对 `titan_database_leases` 表的 `SELECT`、`INSERT` 和 `UPDATE` 权限；工作节点仅需 `SELECT` 权限。远程连接必须启用 `sslmode=verify-full`。请采用能够保留已确认租约写入的数据库故障转移策略。

在实例私有的 `$OMNITRON_HOME/config.json` 中设置以下字段。各参与者应使用相同的集群 ID，并为每个安装实例配置唯一且稳定的接收端 ID。在技术栈拓扑中固定每个目标匹配的 `nodeId`。节点地址可以独立于已接受分配的节点标识而变化。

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

上述两个时间字段为可选项。每次租约时长必须至少覆盖三个心跳间隔。控制器还需要本地机群标识以参与选举。工作节点的持久化注册信息会在重启时拒绝缺失的配置或不同的标识。普通的单控制器机群可使用默认的禁用模式。

## `OmnitronCluster` RPC 服务 {#omnitroncluster-rpc-service}

| 方法 | 权限 | 作用 |
| --- | --- | --- |
| `getClusterState()` | viewer/operator/admin 或控制面服务 | 返回协调模式、权威状态原因、epoch、观测到的主节点及租约新鲜度 |
| `stepDown()` | administrator | 在本地主动降级、释放当前 epoch，并等待一个租约周期后再重新参与竞争 |
| `isLeader()` | viewer/operator/admin 或控制面服务 | 当前控制器是否持有已确认的新鲜租约授权 |

```bash
omnitron cluster status
omnitron cluster step-down
```

状态信息包含 `coordination: 'postgres-lease'`、`authority`、`reason`、`leaseExpiresAt`、`leaseRemainingMs`、`effectFencing: 'recipient-required'`，以及该后端支持的接收端操作列表 `fencedOperations`。在自动化脚本中请使用 `omnitron --json cluster status`。`participant` 字段用于区分控制器、已注册工作节点与独立守护进程。工作节点会上报其已注册的标识。未提供诊断服务的旧版对等节点会返回未知参与状态以及非零的 CLI 退出码。恢复预检会分别检查进程 owner 的能力与保留的证据。`term` 为十进制 epoch 字符串；若尚未观测到任何权威主节点，则为 `null`。过期的观测结果不包含 `leaderId`。原有的 `votedFor` 字段已被移除。CLI 上报的权威状态与原因与返回给 Console 节点诊断视图的信息一致。

如果无法确认租约释放成功，主动降级操作会报错；本地控制器仍保持降级状态，数据库租约则按正常流程过期。它绝不会声明已有其他控制器接管。进程关闭也会在释放权威性之前使待处理的获取/续期结果失效。

### 升级边界 {#upgrade-boundary}

在替换后端之前，请先准备好增量式数据库模式扩展，并保留经过验证的回滚制品。现有的 master/slave 进程无需启用集群协调。切勿在已启用的控制面中混用旧版对等选举控制器与租约控制器：在启用新的协调模式前，请先在所有参与者上禁用旧版选举。仅此项变更本身既不会迁移正在运行的工作负载，也不能证明有状态故障转移是安全的。

## 配置同步 —— `ConfigSyncService` {#config-sync--configsyncservice}

当控制器上的集群启动成功时，守护进程会创建一个配置哈希追踪器。该追踪器提供了比对与同步辅助接口。控制器之间生态配置文件（ecosystem files）的自动分发并未接入守护进程启动流程；请在每个控制器上分别下发经过评审的声明配置。

## `OmnitronFleet` RPC 服务 —— 节点清单 {#omnitronfleet-rpc-service--node-inventory}

机群与集群不同。机群是由任意已注册节点组成的集合，它们不需要进行主节点选举。

| 方法 | 权限 | 作用 |
| ------ | ---- | ------ |
| `listNodes()` | viewer | 列出所有已注册的机群节点 |
| `getNode({nodeId})` | viewer | 按 ID 获取单个节点 |
| `getSummary()` | viewer | 获取聚合健康状态与节点计数 |
| `registerNode(registration)` | operator | 向机群添加节点 |
| `removeNode({nodeId})` | operator | 移除节点 |
| `setRole({nodeId, role})` | operator | 提升 / 降级节点角色 |
| `drainNode({nodeId})` | operator | 排空该节点上的工作负载 |

### `FleetNode` {#fleetnode}

```typescript
interface FleetNode {
  id:       string;
  hostname: string;
  address:  string;
  role:     'master' | 'slave';
  status:   'online' | 'offline' | 'draining';
  lastSeen: number;
  // ... metadata (CPU/RAM snapshots, app counts)
}
```

### 机群活性检测 {#fleet-liveness}

master 调度器会按配置的健康检查间隔更新其自身的已注册记录。远程节点的健康状态与连通性来自针对已注册节点的检查以及经过身份认证的网格（mesh）观测结果。调用方无法仅通过传入节点 ID 来更新任意节点的活性状态。

机群的离线检测阈值由 `DEFAULT_DAEMON_CONFIG.healthMonitor.offlineTimeoutMs` 控制（默认值为 `90_000 ms`）。

## `OmnitronNodes` —— 扩展节点管理 {#omnitronnodes--extended-node-management}

机群服务维护的是实时注册表，而 `OmnitronNodes` 维护的是**已注册清单**（声明的节点、SSH 凭据、健康历史）。两者有所重叠，但服务于不同目的。

主要方法类别如下：

- **清单管理**：`listNodes`、`getNode`、`addNode`、`updateNode`、`removeNode`。
- **连通性检查**：`checkNodeStatus`、`checkAllNodes`、`triggerNodeCheck`。
- **历史记录**：`getCheckHistory`、`getUptimeBar`、`getNodeHealthSummaries`。
- **SSH**：`listSshKeys`。
- **检查配置**：`getCheckConfig`、`setCheckConfig`（ping / SSH / omnitron 超时设置）。

### 可用性时间条 {#uptime-bars}

`getUptimeBar({nodeId, bucketCount?, intervalMs?})` 会返回按时间段分桶的历史健康状态。Web 应用使用该数据绘制绿/黄/红可用性状态条。

| 参数 | 默认值（RPC 方法） |
| ----- | -------------------- |
| `bucketCount` | `60` |
| `intervalMs` | `300_000`（每个时间桶 5 分钟） |

每个时间桶都会以 `0.0–1.0` 的百分比形式报告 ping / omnitron 的可用率。（守护进程的健康监控工作线程会保留更长的数据窗口 —— `retentionDays: 90`、`uptimeIntervalMs: 86_400_000` —— 但这些配置控制的是检查记录的存储，而非本方法的默认分窗参数。）

## 状态同步 — `OmnitronSync` 服务 {#state-sync--omnitronsync-service}

即主从复制机制。从节点在本地收集指标、日志、链路追踪和告警事件。主节点每 15 秒通过经过身份验证的 Netron 连接拉取批次数据，完成摄取后，对已接收、重复或显式丢弃的 ID 进行确认。失败的条目仍保持待处理状态。

| 方法 | 作用 |
| ------ | ------ |
| `drainBuffer({limit?})` | 从节点侧：无需等待定期同步即可拉取待处理数据 |
| `ackDrained({ids, receipt?})` | 原子地释放 ID 并记录其已提交、已丢弃或未验证的结果 |
| `getSyncStatus()` | 已测量的队列字节数/存留时长、持久化回执历史、连续进度以及已记录的丢失情况 |

对于保留的历史数据，请通过[控制器对账](#reconcile-historical-metric-receipts)使用 `readUnverifiedMetrics` 和 `acknowledgeReconciliation`。仅限机器调用的方法 `issueAlertDrill` 和 `inspectAlertDrill` 提供[告警投递演练](./observability.md#alert-drill)的 Worker 端能力。

### 连接凭据 {#connection-credentials}

对于已注册的节点，控制器始终会向守护进程打开一个 Xec SSH 隧道，并且仅向数字环回监听地址出示其持有者令牌。仅靠可达的公网 TCP 端口只允许执行存活探针。内置网格拨号器会为每个节点签发一个有效期为五分钟的 `service_role` 凭据。它会在过期前 30 秒通过同一 Netron 对等端续期该凭据，同时合并并发调用与心跳读取。SSH 隧道和正在运行的操作均保持不变。节点会在每次调用时独立校验已签名的身份及其过期时间。

凭据续期设有 10 秒的超时期限。续期失败会阻止等待中的操作下发，并使用新凭据重新连接，而不会重放应用变更操作。签名被拒绝会清除缓存的节点签名密钥，而传输超时则不会判定密钥错误。网格状态会暴露 `credentialExpiresAt`、`credentialRefreshedAt` 和 `lastCredentialError`，但不包含凭据材料本身。CLI 和 Console 会区分已过期的身份与健康的已认证连接。

在引入逐次调用令牌过期机制时，应先于节点更新主节点：旧版主节点无法为已准入的对等端续期身份。自定义拨号器可以提供 `refreshCredential` 和 `expiresAt`；不可续期的凭据在过期后需要建立新连接。普通的未认证连接可以探测存活状态，但无法进行复制。

网格认证要求远程守护进程确认一个具有有限过期时间的 `service_role` 主体。Ping 仅证明可达性。读取用于准入的发行版本号、轮询发件箱以及下发命令均需要经过认证的对等端。若多个已注册的节点 ID 指向同一个守护进程地址，该地址将无法用于控制，直到注册关系明确无歧义为止。

栈部署使用与网格相同的已注册守护进程主机、端口以及可选的节点 ID。注册表或信任库故障会在 SSH 下发之前中止部署。

在 SSH 引导阶段，批准主机前请将观测到的主机指纹与独立的可信副本进行比对。自动化流程会针对精确的主机、SSH 端口和用户使用已注册的固定指纹（pin）。若未设置固定指纹，Xec 要求控制器账户的 `known_hosts` 中已存在匹配条目。新机器必须先经过显式信任决策，才能接收凭据。[检查并批准主机密钥。](./terminal.md#verify-the-host-before-connecting)

### 同步配置 — `ISyncConfig` {#sync-config--isyncconfig}

```typescript
interface ISyncConfig {
  interval?:  number;     // 30_000 ms between worker outbox maintenance runs
  batchSize?: number;     // 1_000 entries when a drain request omits its limit
}
```

专为**最终一致性**复制而设计：
- 从节点在启用 `synchronous=FULL` 的本地 SQLite WAL 中缓冲已启用的数据类别。配置的字节预算可能会驱逐最旧的未投递条目；这些丢失会被记录下来。
- 在通过身份验证的重新连接之后，主节点拉取会恢复；失败的条目仍留在缓冲区中。
- 连接重试采用指数退避策略；应用进程继续独立运行。
- 幂等批次——可安全重试。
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

如果主节点离线，从节点应用仍会继续独立运行。复制机制会在配置的缓冲区预算上限内保留数据。当主节点恢复上线后，待处理数据会在后续轮询中排空；状态信息中也会保留任何数据丢失的证据。

### 分别读取连接、积压与投递状态 {#reading-connection-backlog-and-delivery-separately}

`omnitron node check <id>` 与 Console 节点详情使用相同的判断逻辑。已连接的 RPC 通道仅证明可达性，并不代表复制正在进行。主节点报告进度之前必须先获取最新状态。空队列表示已排空（drained）；近期有确认且队列较新表示同步正常（keeping up）；存在较早的待处理数据表示正在追赶（catching up）；而队列近期未收到确认则表示落后（behind）。持续时间均在源节点上测量，因此主机时钟偏差不会制造虚假延迟。

新节点会上报精确的 UTF-8 载荷字节数。`bufferSize` 涵盖待处理的载荷；`retainedBufferSize` 还包括等待保留期满的已释放条目。两者均不是 SQLite 文件、索引或 WAL 在文件系统中的占用大小。由事务触发器维护的单例状态结合索引查找，无需在每次轮询时扫描整个队列即可提供状态信息。旧版 Schema 则采用实测回退机制。

可选的 `evidence` 对象在守护进程替换和正常保留清理后仍会留存：

| 字段 | 含义 |
| ----- | ------- |
| `epoch`, `since`, `firstTrackedId` | 已记录历史的范围；不对其之前的数据作任何保证推断 |
| `producedThrough` | 此缓冲区中生成的最大本地序列号 |
| `releasedThrough` | 不再处于待处理状态的连续序列号；可能包含丢弃或驱逐的条目 |
| `committedThrough` | 从 `firstTrackedId` 起的连续持久化载荷回执位置；遇到待处理、未验证或丢失的条目时会停止推进 |
| `committedRows` | 通过初始数据库提交或后续载荷绑定对账确认的条目数 |
| `discardedRows` | 在记录拒绝原因后被永久拒绝并释放的条目数 |
| `unverifiedRows` | 缺少持久化载荷证明的已释放条目数 |
| `evictedRows` | 因本地缓冲区限制而被移除的未投递条目数 |
| `lastCommittedAt`, `lastLossAt` | 已确认提交和已知丢失的持久化时间戳 |
| `reconciliation` | 后续对账产生的 `verifiedRows`、`restoredRows`、`lastReconciledAt` 以及证明范围（`master` 或 `source`） |

当 `unverifiedRows` 计数为零时，表示从 `firstTrackedId` 起的这一已记录纪元（epoch）已全部核验。较旧的缓冲行可能出现 `syncOutcome = NULL`，因为当时的接收端早于回执记账机制上线。这一缺失既不能证明已持久化，也不能证明已丢失；它们位于本次对账前沿之外，不会被静默认证。

这些序列号字段均为字符串，以保留整数精度。位于首个被追踪条目之前的前沿位置意味着尚未证明存在连续回执。计数器适用于指定的追踪纪元。即使队列变空，丢失记录依然保持可见；重启或保留清理过程不得将其抹除。

主节点会在与其数据相同的事务中持久化每条回执的结果。丢失响应和重复发送的批次都会保留该结果：先前被丢弃的条目绝不会变成已提交的重复项。如果记录丢弃失败，源节点会让该条目继续保持待处理状态。从迁移 `015_persistent_metrics` 开始，指标会在同一事务中通过 Titan 的 PostgreSQL 适配器写入。因此，成功的回执既能证明载荷已提交，也能证明其账本条目已提交。原始测量时间戳和经过身份验证的源节点信息都会被保留。

在已更新的从节点守护进程上，Titan 的 SQLite 适配器会在同一个事务中写入图表历史记录与复制发件箱。发件箱写入失败会同时回滚两者；使用相同样本 ID 的重试不会导致重复入队。这取代了可能会跳过延迟样本的轮询水位线机制。图表保留策略绝不会移除尚未投递的发件箱条目。

升级不会自动提升历史 `unverifiedRows` 的状态。较旧的内存目标端可能已经接收了数值，但并未持久化其原始样本。旧节点可以立即接收新的持久化回执，但需要自身完成后端更新才能获得原子化的本地发件箱能力。缓冲区限制和已知丢失计数器将继续适用；参见[指标持久化诊断](./observability.md#metric-persistence-and-confirmation)。

### 对账历史指标回执 {#reconcile-historical-metric-receipts}

使用 `omnitron --json node reconcile <node>` 检查保留的、已释放的指标条目。如果意图修复已识别的历史缺失数据，请添加 `--restore`。分页受条目数和字节数限制，会固定源纪元/前沿位置，并返回键集游标（keyset cursor）。正常的采集与复制会继续独立运行。

仅当指标名称、应用、源节点、标签、原始时间戳和数值全部一致时，样本才算匹配。重采样后的图表数据并非精确的源样本。若以不同内容复用同一身份标识，会导致事务失败。缺失的历史数据会使用与常规摄取相同的稳定样本身份和 Titan PostgreSQL 适配器进行恢复。恢复旧数据点不会覆盖最新的仪表盘（gauge）当前值。

主节点的 `sync_reconciliations` 日志会记录一条新的 `present` 或 `restored` 证明、载荷哈希、样本身份、源纪元、原始账本结果、回执 ID 以及验证时间。恢复的样本、证明与汇总计数器会一起提交。原始的 `sync_ingested` 声明会被保留：今天完成的修复并不证明旧版接收端在最初投递时就提交了数据。

在源节点侧，证明必须与仍然保留的不可变载荷及纪元相匹配。其日志、`unverifiedRows` 的递减以及 `committedRows` 的递增会在同一个 SQLite WAL/FULL 事务中提交。确认操作会在读取源快照之前预先锁定 SQLite 写入器，因此并发的实时摄取不会使延迟的读转写升级失效。原始的 `syncOutcome` 和 `syncedAt` 保持不变。重复的分页和丢失的响应不会对同一条目重复计数或重复恢复。失败后使用同一游标重试即可；无需重置队列或恢复数据库。其他数据类别、已清理的载荷、被拒绝的条目、存在冲突的内容以及其他纪元均无法通过此指标恢复路径获得认证。

可选的日志功能拥有自带校验和的 `sync_reconciliation_migrations` 迁移历史，通过 Titan/Kysera 调用公开的 Omnitron 迁移运行器。它会新增两张表，并保持核心注册表不变。使用相同代码构建且经过审查的 Worker 可以在不更改应用所有权或服务单元的情况下，与正在运行的守护进程并行对旧节点执行对账。请固定并校验该 Worker，使用节点现有的原生依赖，并先测试用旧版运行时重新打开其数据库。常规 CLI 通过 RPC 运行，绝不会隐式安装 Worker。

恢复操作遵循 `monitoring.metrics.historyMaxAge`；此前已提交但在保留期过后被清理的数据不会被静默复活。证明记录的是过去的一次提交，并不意味着载荷无限期保留，也不代表副本或备份可用。证明日志会独立于图表和队列保留策略之外保存哈希和身份标识，而不保留完整载荷。只要仍存在任何未解决的历史缺口或已记录的丢失，连续前沿位置就会保持保守策略，停留在原来的边界。只有当所有缺口都已解决且不再有已知丢失时，前沿位置才会越过该不确定区间向前推进。CLI 和 Console 会将已验证/已恢复的计数与未解决的历史区分开来；不可读的证明日志仍会作为显式诊断错误呈现。

### 投递回执之前的历史数据 {#history-before-delivery-receipts}

`firstTrackedId` 之前的数据没有原始的持久化投递证明。常规的 `node reconcile` 命令会有意仅在已追踪边界内运行。一项独立的保留历史审计可以在不重写原始声明或向后移动该边界的情况下，核实当前存在的数据。

恢复历史遗留数据时，请按以下顺序操作：

1. 在队列保留策略移除更多证据之前，先在源节点上保存一致的 SQLite 快照。清点较早的快照和 PostgreSQL 备份；排除验证数据库和合成冒烟测试记录。
2. 根据完整内容核验重叠的源标识。按原始缓冲区序列或日志 UUID 合并重复快照。记录源文件哈希、精确时间范围、行数以及任何缺失的序列范围。
3. 针对目标端检查受限分页。指标必须与其原始名称、值、时间戳和规范化标签相匹配。重采样后的仪表盘指标（gauge）并非原始测量值。旧版 SQLite 日志保留的是毫秒精度，而非传输时的微秒序列：请按保留精度进行比较，包括所有结构化字段以及相同记录的数量。
4. 仅恢复缺失且符合条件的记录。`reconcileHistoryPage` 使用 Titan 的 PostgreSQL 事务适配器；载荷、分页证明与进度计数器会连同持久化 PostgreSQL 配置一起提交。请在经过审查的维护工作进程中显式指定经过身份验证的传输通道、原生运行时以及内存/分页预算。守护进程绝不会隐式安装或执行该工作进程。
5. 恢复完成后重复执行一次只读内容比对。保存快照与审计报告，包括任何未解决的范围或精度限制。

原始文件可以补充数据库快照中缺失的额外事件。请在其宿主机上保留原始文件，对于活跃文件还需保留固定的字节范围。仅导入具有可信绝对时间戳和明确事件标识的记录。在插入之前，请同时检查完整的结构化内容以及现有事件的时间和消息：元数据不匹配属于显式的未解决情况，并不允许添加重复项或覆盖旧行。将无日期行和不完整的多行记录归档保存；物理行数并不等同于丢失的事件数量。

时间/消息冲突只能借助额外的标识证据来解决。例如，两条相邻的生命周期记录可能在同一毫秒内包含不同的 `workerId` 值。在将它们视为两条独立事件之前，请比较原始行、其哈希值以及所有已存储字段。仅凭不同的元数据值无法判定事件是确实缺失，还是同一事件经过了转换。

将经过审查的恢复记录为带有 `resolvesGap` 的新 `HistoryManifest`：包含 `sourceId`、`gapIndex`、`gapDigest`（来自 `historyGapDigest`）、`evidenceDigest` 以及简明的 `explanation`。该引用必须与同一节点和类别下已验证的源相匹配，且已知的正数缺口计数需等于新源的预期计数。原始清单和分页证明保持不变。未知计数、已变更的指纹、相互冲突的恢复操作以及已过期的记录均无法关闭缺口。只有包含全部预期行且哈希链正确的最终事务才会暴露独立的恢复证明。这些都是经过审查的维护操作，而不是接受任意解决标志的新 RPC。

`sync_history_sources` 存储不可变的清单和进度；`sync_history_pages` 存储有序的分页哈希与提交结果。它们独立的带校验和的迁移历史使用 Omnitron/Titan/Kysera 运行器。分页构成一条哈希链，其最终摘要和总行数必须与源清单一致。响应丢失时可以重放同一分页；若数据变更、链条断裂或标识冲突，则事务失败。部分导入会明确保持部分完成状态。正常的数据摄取、实时仪表盘指标（gauge）、源计数器以及应用归属权均不受影响。

使用 `omnitron node check <node>` 检查覆盖情况，或在 Console 节点诊断中展开 **回执之前的历史 · 覆盖范围与缺口**。两者读取相同的 `history` DTO：源时间范围、已检查/预期行数、现有/已恢复计数、验证时间、保留时间戳精度以及显式缺口。已恢复的缺口会在 `resolved` 下显示其说明、验证时间和独立的源 ID；未解决的缺口仍然可见。已验证的源范围并不能证明更早的历史记录。数量未知的缺失行仍保持未知状态；空队列无法将其变为零。

在修复期间请遵守已配置的保留策略。指标恢复会拒绝超出其历史保留期限的数据点。超出所选日志保留期限的缺失日志会计入 `expiredRows` 并留在已保存的源归档中；它们不会被重新插入，以免随后又被清理。提交证明描述的是某一特定时间点的审计结果，而非对每条载荷的永久保留。数据库备份可以独立证明现有的日志 UUID 及其完整内容，而无需在实时表中创建第二份副本。

### 可复现的原生节点构建包 {#reproducible-native-node-bundles}

在正在运行的版本旁准备原生守护进程更新。包含 `package-lock.json` 的构建包会使用 `npm ci --omit=dev` 安装；安装器在发布候选目录之前会拒绝任何对该锁文件的修改。不含锁文件的旧构建包会保留其安装路径，但其传递依赖版本未被冻结。在准备可重复的集群（fleet）发布时，请务必包含并验证锁文件。

安装与激活是彼此独立的步骤。安装阶段会校验归档哈希、将文件安装到全新的同级目录中、执行其 CLI 并记录生成的依赖树。复用该版本时会校验其完整的安装回执。它不会原地修复正在运行的发布版本。原生依赖项必须针对目标系统的操作系统、架构和 Node 运行时进行构建与测试；macOS 冻结运行时不是 Linux 构建包。

仍然持有应用进程的守护进程在进行完整节点更新时需要受控重启。请先采集准确的运行中及已停止应用清单、项目启动策略、当前框架版本、服务单元、私有状态和复制队列。每个应用都必须声明其依赖项是否独立，或者提供可逆的框架绑定契约。在维护开始前，先在隔离副本上验证候选绑定以及旧绑定的恢复过程。在回滚期间保留应用发布版本、凭据与数据；切勿用旧的复制数据库覆盖备份之后收集到的条目。

在激活之前，Omnitron 会使用候选版本的隔离读取器、提供服务的 Node 可执行文件、预加载参数、工作目录和私有环境，读取先前在线应用的磁盘引导声明。如果读取失败，系统会在停止任何进程或重新绑定任何依赖项之前拒绝此次切换；CLI 和 Console 会收到相同的升级失败信息。环境变量保留在节点本地，不会写入清单或恢复回执中。相同的引导路径仅检查一次，离线应用不会被导入，而经典应用仍受其绑定与健康契约的保护。读取操作有两分钟的总超时限制。这一步用于对照当前应用绑定验证加载器；它不能替代在隔离副本上测试候选绑定。

读取声明并不会导入每一个工作进程模块。在切换隔离或固定版本的应用运行时之前，请校验其完整的物理 npm 依赖图以及包哈希和原生插件。声明为 `process`、`buffer` 或 `events` 的依赖项是 npm 包，尽管 Node 拥有同名的内置模块；用内置模块替换该依赖的清单虽然能通过哈希检查，但在执行诸如 `process/` 之类的导入时会失败。请将每次注册的校验器和依赖快照随其产物一并保存，并在停止应用之前拒绝不完整的快照。

每次仅更新一个节点。在继续更新下一个节点之前，请验证每一个先前运行中的应用的健康状况、RPC 认证与复制进度。仅守护进程处于运行状态并不足以通过此项检查。[后端移交工作流](./backend-handoff.md)仅在单独准备的常驻所有者切换完成后才可用；普通的构建包升级不会静默更改进程归属权或系统账户。

### 滚动升级与数据库替换 {#rolling-upgrades-and-database-replacement}

请独立升级主控端和节点。新版主控端会附带一个包含 `committedIds` 和 `discardedIds` 的版本化回执；旧版节点会忽略这些额外字段。新版节点仍然接受旧版确认响应，并将其记录为未验证状态。仅向自定义接收端推送数据的工作进程，必须在升级其控制器之前先支持经过身份验证的拉取（pull）。在推进发布前，请检查最新的网格状态和新回执。

在 SQLite 迁移期间，现有的待处理 ID 保持不变。新追加的条目在线路传输中会使用持久化的随机缓冲区纪元（epoch）和序列号。因此，新的本地数据库在主控端账本中不会与上一个数据库的 ID 发生冲突。来自其他纪元的回执将被拒绝。恢复数据库快照并不等同于创建新数据库：请整体恢复其全部状态，并与主控端协调重放。切勿手动复制表或重置序列。

SQLite 证据使用由 Titan 和 Kysera 驱动的公共 Omnitron 迁移运行器。模式变更与迁移历史会一同提交。该迁移是增量式的，没有破坏性的自动回滚。旧版主控端可以确认新版节点的批次，但其回执仍保持未验证状态。一旦节点开始发出带纪元限定的 ID，降级其二进制文件就需要显式的兼容性方案：旧版生产者会退回使用纯数字 ID，并可能使用不同的账本键重发待处理条目。后端兼容性检查同时涵盖主控端和本地节点的迁移注册表。主控端迁移 `014_replication_receipts` 会将历史结果标记为未验证，因为先前的丢弃操作无法被可靠地推断出来。去重账本设有保留窗口，它并非无限期的精确一次（exactly-once）归档。

## 交付 Linux 系统更新 {#linux-system-delivery}

已注册的 Linux 主机可以在当前服务保持运行的情况下，接收经过验证的 operator 和主机计划（host plan）。请将交付与激活视为两次独立的审批流程。请使用管理员账户，并为每台主机保留原始的收件箱（inbox）ID、清单（manifest）摘要及评审记录。

| 阶段 | 命令 | 需保留的凭证 |
| --- | --- | --- |
| 识别主机 | `omnitron fleet rollout delivery-recipient <node>` | 固定（pinned）的管理注册信息。该命令仅读取控制器记录，不会联系节点。 |
| 准入接收端归档 | `omnitron fleet rollout import-receiver-catalog <directory>` | 原始归档的本地目录评审记录以及独立的资格验证证明。 |
| 绑定接收端 | `omnitron fleet rollout import-receiver <binding>` | 所选接收端的本地收件箱 ID 与清单。 |
| 安装接收端 | `omnitron fleet rollout receiver <operation> <inboxId>` | `review` 会返回一个摘要。`install` 和 `inspect` 需要该摘要及原始清单。安装过程不会更改当前的运行时选择。 |
| 导入 operator 或计划 | `omnitron fleet rollout delivery-import <binding>` | 每次交付各自对应的独立本地收件箱与清单。 |
| 交付输入文件 | `omnitron fleet rollout delivery <operation> <inboxId>` | 保留 `review` 返回的接收端摘要。将其用于 `operator` 或 `plan`，以及后续的 `inbox-status` 或 `inspect` 操作。 |
| 评审切换方案 | `omnitron fleet rollout system-transition prepare <inboxId>` | 使用 **plan** 收件箱、其清单、接收端评审摘要以及原生选择修订版本（native selection revision）。在批准之前，请核对返回的堆栈（stacks）以及应用和容器数量。 |

以上为命令名称，具体所需输入参数请查看所固定版本 CLI 的 `--help`。只有转换（transition）流程中的 `apply` 可以请求执行已评审的切换。`apply` 和 `recover` 均需在 `--review` 中提供原始的准备阶段摘要，并在 `--recipient-review` 中提供接收端摘要。

**如果响应丢失**，请继续使用同一收件箱。对于接收端安装，请使用 `receiver inspect`。对于被动交付，请对比 `delivery inbox-status` 与 `delivery inspect`。对于系统转换，请在考虑恢复操作前先检查原始实例与 operator 的回执。再次发送 apply 请求可能会中断正在进行中的切换。

### 主机侧接管流程 {#linux-host-operations}

在接收端上，`omnitron service system-delivery` 会在接收文件之前检查已注册的端点、账户以及物理实例。`omnitron service system-transition` 负责监管已评审的 systemd 成对切换过程。主机侧对账（reconciliation）机制可以检查被中断的操作。在外部替换后执行前向引导（forward boot）需要单独的 `review-forward` 摘要。`omnitron service system-transition-worker` 是由转换机制启动的隐藏工作进程，请勿手动调用。

关于资格验证输入、准入条件和恢复步骤，请参阅 [0.4.39 主机升级指南](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md)。

## 多区域模式 {#multi-region-patterns}

请为每个独立区域使用不同的集群 ID 和权威数据库。单一跨区域控制平面要求每个参与节点都能在租约预算时间内访问同一个可写主库。独立管理的节点无需加入集群即可使用集群清单（fleet inventory）和同步复制功能。

## 连接中断与数据库故障转移 {#connectivity-loss-and-database-failover}

发生网络分区的控制器在续约失败或本地截止时间到达后，将失去可用的控制权限。无法读取权威主库的工作节点会拒绝新的停止操作效果；仅可读的备库也无法授权停止操作。数据库恢复后，请将恢复的租约历史记录与接收端已接受的纪元（epoch）进行比对。若出现更早的纪元或同一纪元下存在冲突的实例代次（incarnation），则需要进行对账修复。在重试部分完成的操作之前，请保留现有的应用所有者（application owners）并检查节点回执。

## 运维操作 {#operations}

| 目标 | 命令 |
| ---- | ------- |
| 查看集群状态 | `omnitron cluster status` |
| 主动让出当前领导权（管理员） | `omnitron cluster step-down` |
| 注册节点 | `omnitron node add --name N --host H ...` |
| 检查所有节点 | `omnitron node check` |
| 排空节点（Drain） | 先执行 `omnitron --json`，再调用 `OmnitronFleet.drainNode`（暂无 CLI 快捷命令） |
| 检查单节点连通性 | `omnitron node check <id>` |
| 查看 Fleet 状态 | `omnitron fleet status` |
| 查看 Fleet 健康状况 | `omnitron fleet health` |
| 查看 Fleet 指标 | `omnitron fleet metrics` |

## 反模式 {#anti-patterns}

- **将观察到的 Leader 状态当作后续操作效果的授权依据。** 必须在数据库事务或远程接收端验证当前纪元（epoch）。
- **在同一个协调命名空间内为控制器配置独立数据库。** 所有竞争节点必须使用同一个可在故障恢复后保留纪元记录的可写权威数据库。
- **将旧版对等节点投票与 PostgreSQL 租约混用。** 在准入协同工作负载之前，请通过经过评审的计划将所有已启用的参与节点完成切换。
- **删除已过期的租约行。** 这会重置隔离纪元（fencing epochs）；请仅释放所有权而不要删除其历史记录。
- **无上限的连接池或锁等待。** 请为连接池获取配置有限的超时截止时间；租约操作本身已对 SQL 语句和锁等待设置了时间上限。
- **将 `OmnitronSync` 当作低延迟 RPC 使用。** 它属于批量复制机制，标称主节点拉取周期为 15 秒。如需跨守护进程的实时协调，请直接向相应服务发起 RPC 调用。
- **修改从节点（slave）的 `state.json` 并期望其向集群传播。** 从节点处于主节点配置的下游，手动修改会在下一次同步时被覆盖。

## 另请参阅 {#see-also}

- [架构](./architecture.md#cluster-subsystem) — 集群子系统在整体架构中的位置
- [CLI](./cli.md#cluster-leader-election) — `omnitron cluster ...`
- [服务参考](./services-reference.md) — `OmnitronFleet`、`OmnitronSync`、`OmnitronNodes`、`OmnitronCluster`
- [守护进程](./daemon.md#daemon-configuration) — 集群配置字段
