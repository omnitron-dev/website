---
sidebar_position: 2
id: "zh/omnitron/architecture"
slug: "/zh/docs/omnitron/architecture"
title: "架构"
description: "图文指南：了解 Omnitron 节点、owner 与 guardian 进程、私有节点群管理、数据流向以及更新边界。"
locale: "zh"
canonicalId: "omnitron/architecture"
canonicalSha256: "ec1dffaf3c549fa7"
---

# 深入单个节点，覆盖整个节点群 {#inside-a-node-across-your-fleet}

**节点（node）**是指运行 Omnitron 实例的机器。**技术栈（stack）**是指为某个项目选定的一组应用和基础设施。您的工作站可以管理本地技术栈以及远程节点；专用的管理服务器也可以完成同样的工作，而无需依赖处于开机状态的笔记本电脑。

控制平面完全归您的部署实例所有。在您与这些机器之间，不需要任何由 Omnitron 运营的云服务。有关运维数据的去向，请参阅[隐私与所有权](../foundations/privacy.md)；有关 Titan、Netron、Prism 和 Lumen 如何围绕监督器协同工作，请参阅[全栈架构图](../foundations/architecture.md)。

## 单个节点，三项独立职责 {#component-map}

在**常驻模式（resident mode）**下，backend 负责接收管理请求，owner 负责监督应用程序，guardian 则负责监督 backend。将这些职责分离后，在执行兼容的 backend 更新时就能保留正在运行的应用进程。

```mermaid
flowchart TB
  Human["CLI / Console / agent"]
  subgraph Node["One machine under your control"]
    OS["OS service manager"]
    Guardian["Guardian"]
    Backend["Management backend"]
    Owner["Execution owner"]
    Apps["Services and workers"]
    State[("Control state and journals")]
    Infra[("Databases and storage")]
    OS -->|Independent service| Guardian
    OS -->|Independent service| Owner
    Guardian -->|Start and recover| Backend
    Backend -->|Fenced Netron RPC| Owner
    Owner -->|Start, observe and stop| Apps
    Backend --> State
    Owner --> State
    Backend -.->|Provision| Infra
    Apps -->|Application data| Infra
  end
  Human -->|Management API| Backend
```

图中的状态柱体归拢了多个存储引擎，它并非单一的共享事务。每个组件都拥有各自的持久化记录。Docker、PostgreSQL 以及应用数据各自拥有独立的生命周期。

| 组件 | 通俗职责说明 | 并不意味着 |
| --- | --- | --- |
| **Backend** | 接收命令、校验权限，并管理项目、发布版本与诊断信息 | 必须作为所有应用父进程的进程 |
| **Owner** | 承载应用进程、工作进程（worker）、进程池及开发文件监听 | 管理员账户或项目负责人 |
| **Guardian** | 持续监督所选的 backend 代际并协调其替换过程 | 第二台机器或高可用集群 |
| **操作系统服务管理器** | 在宿主机上分别独立监督 owner 与 guardian | 能够防止宿主机或其磁盘丢失 |
| **Console** | 展示 backend 的观测状态并发送经过授权的请求 | 独立的应用状态数据源 |

默认的**耦合模式（coupled mode）**会将执行过程保留在 backend 进程内，因此不具备常驻模式下替换 backend 时保留应用进程的能力。首次启用常驻模式需要重启一次应用。托管式常驻监督当前支持 macOS 与 Linux。在选择更新路径之前，请先阅读[交接契约](./backend-handoff.md)。

## 探索故障边界 {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="zh" />

以上展示的是原理演示场景，并非连接到您机器的实时状态。控制连接中断意味着状态**未知**，而非已停止。替换 owner 与仅替换 backend 是相互独立的两个操作，前者需要预留应用维护窗口。

## 解读 Console 中的执行卡片 {#console-execution-card}

对于类似 `Owner PID 12871 · epoch 134 · active` 这样的卡片：

| 字段 | 含义 | 使用方式 |
| --- | --- | --- |
| **Owner PID** | 该机器上 owner 进程的 ID | 用于排查该进程；仅凭 PID 本身并不能作为持久身份标识 |
| **Epoch** | 本地 owner/控制器权限授予的代际编号 | 用于区分旧授权与当前已接受的授权；它不是软件包版本号，也不是应用重启计数器 |
| **Active** | 该执行控制授权所处的阶段 | 它并不能证明所有应用都处于健康状态 |
| **独立操作系统监督** | owner 和 guardian 分别由宿主机服务独立监督 | 重启 backend 无需连带销毁应用进程树 |
| **Guardian PID** | 在本地负责监督各个 backend 代际的进程 | 用于将 backend 监督问题与应用监督问题分开排查 |
| **Last owner observation** | backend 最近一次获取 owner 观测状态的时间 | 用于判断数据时效性；过期的观测结果不能作为进程已停止的依据 |

应用名称与技术栈名称由各自的项目决定，它们并非此架构图中的额外角色。应用健康状况、发布确认状态以及控制器连通性各自是独立的观测指标。

## 从单机工作站到私有节点群 {#cluster-subsystem}

```mermaid
flowchart TB
  Engineer["Engineer: browser, CLI or mobile browser"]
  subgraph Control["Choose where management runs"]
    Workstation["Workstation controller"]
    Server["Always-on controller in management network"]
  end
  subgraph Fleet["Your enrolled nodes"]
    A["Node A: backend, owner, applications"]
    B["Node B: backend, owner, applications"]
    C["Node C: backend, owner, applications"]
  end
  Engineer -->|Option A| Workstation
  Engineer -->|Option B| Server
  Workstation -->|Configured authenticated connections| A
  Server -->|Configured authenticated connections| B
  Server -->|Configured authenticated connections| C
  A -.->|Configured operational data path| Storage
  B -.->|Configured operational data path| Storage
  C -.->|Configured operational data path| Storage
  Storage[("Your controller database and release storage")]
```

这些只是部署位置的可选项，并非要求同时创建两个相互竞争的控制器。请明确选择一种控制器拓扑与权限策略。位于非军事区（DMZ）的控制器需要配置通往已纳管节点的显式防火墙路由；仅仅将主机放入 DMZ 本身并不会形成安全边界。

**节点群（Fleet）**提供节点清单与远程操作能力。**集群协调（Cluster coordination）**可选提供基于 PostgreSQL 的权限租约。两者都不会自动迁移数据库、将运行中的进程迁移至另一台宿主机，也不会保证所有操作在网络分区情况下天然安全。每次操作都需要接收端的权限校验以及可观测的执行结果。有关已实现的契约，请参阅[集群指南](./cluster.md)。

关闭浏览器或工作站断开连接本身并不会停止远程节点上处于常驻状态的应用。实时管理与状态观测需要等连接恢复后才能继续。同时，应用程序仍受其自身数据与网络依赖项的约束。

## 追踪一次启动请求 {#orchestrator-subsystem}

```mermaid
sequenceDiagram
  participant User as CLI / Console / agent
  participant Backend as Backend
  participant Owner as Resident owner
  participant App as Application
  User->>Backend: Start the selected project and stack
  Backend->>Backend: Check authority, configuration and release selection
  Backend->>Owner: Scoped launch request with current authority
  Owner->>Owner: Validate intent and launch generation
  Owner->>App: Start the selected runtime
  App-->>Owner: Process and declared readiness observations
  Owner-->>Backend: Observed execution result
  Backend-->>User: Result and release evidence
```

编排器（orchestrator）会解析选定的应用依赖图并启动其进程。开发模式下可编译源码并监听变更；而选定的发布版本则会运行其保留的构建产物。进程成功 fork、健康探针通过与发布确认完成属于不同维度的状态认定。请以最终观测结果为准，切勿将已提交命令直接等同于操作成功。

## 连接到节点 {#the-three-planes}

Netron 提供 RPC 契约。传输方式与调用方身份决定了客户端如何访问这些契约；应用 RPC 服务与管理 API 拥有各自独立的权限边界。

### 本地管理套接字 {#1-management-plane--unixomnitrondaemonsock}

本地管理路径通常为 `~/.omnitron/daemon.sock`。其文件系统权限将访问限制为当前实例所属账户。本地套接字访问属于特权访问；切勿仅因某个进程运行在本地，就将其共享给不受信任的进程。

### 远程 RPC {#2-public-tcp-plane--tcp00009700}

配置的 TCP 监听器用于向经过身份认证的远程客户端提供服务。默认主机地址设置为 `127.0.0.1`；可用的远程部署需要明确配置监听地址与网络策略。RPC 身份认证并不等同于传输加密：请根据部署环境配置相应的安全网络或安全传输层。

### 浏览器 RPC {#3-http--ws-plane--http00009800}

在标准的托管 Console 部署中，nginx 负责提供 Web 前端资源包，并将 Netron 的 HTTP 与 WebSocket 请求代理至 backend。当配置 `httpPort: 9800` 时，面向外部的 Console 端口为 `9800`，backend 桥接端口为 `9801` 和 `9802`。有关选定主机与端口的配置方法，请参阅[配置指南](./configuration.md)；这些默认端口号并不代表建议直接暴露到公共互联网。

### 身份认证与角色 {#auth-model--three-roles}

守护进程中的 `viewer`、`operator` 与 `admin` 角色负责控制管理接口的访问权限。认证端点自身拥有独立的策略。无论请求来自 CLI、Console 还是代理适配器（agent adapter），backend 都会执行相同的校验逻辑。请参阅[身份认证与 RBAC](./auth-rbac.md)。

## 启动、替换与恢复 {#daemon-lifecycle}

常驻模式启动时会建立 owner、guardian 及选定的 backend，协调持久化项目意图，并开始观测应用程序。兼容的 backend 交接过程会在保持 owner 存活的同时，检查候选进程、记录检查点、移交控制权并验证恢复状态。

**owner 更新**会停止并重建应用执行宿主。其更新计划必须明确列出需要重启的技术栈、保持停止的技术栈、需要保留的基础设施以及用于恢复的先前构建产物。回滚 backend 并无法撤销应用数据库的迁移变更。若发生整台宿主机故障，则需要恢复宿主机及其持久化数据，而不仅仅是重新连接 Console。

### 进程身份标识 {#pid-manager}

PID 文件与私有运行时记录用于标识本地进程。各项操作还会绑定到 owner 身份、权限代际以及运行时证据。切勿将操作系统复用的 PID 视为原进程依然存活的依据。

### 持久化状态 {#state-store--statejson}

控制状态基于 SQLite 存储。backend 的 `data/daemon-state.db` 存储注册表与配置意图；常驻执行环境拥有自己的 `execution/state.db`；运行时选择器则使用单独的 `runtime/state.db`；日志投递使用独立的日志流水（journal）。旧的 `state.json` 配置仅作为历史状态的导入路径，而非当前的权威存储模型。

持久化意图记录了“应当运行什么”，而进程观测则记录了“实际看到了什么”。已保存的观测记录无法证明进程当前仍然存活。切勿为了消除未知状态而直接清除控制状态。

### 定时任务 {#daemon-scheduler}

定时诊断、备份与状态协调各自具有独立的执行与资源开销。更新准入检查会在停用旧控制器之前核查尚未完成的操作。长耗时任务需要有界的执行控制与明确的结果记录；仅靠周期性定时器并不能构成持久化调度。

## 基础设施保持独立的生命周期 {#infrastructure-subsystem}

backend 负责解析声明的资源并调用对应的基础设施提供程序。Docker 管理容器与数据卷；数据库管理自身的持久化记录；应用 owner 则负责管理应用执行。

经过评审的应用重启可以保留现有的容器与数据。基础设施声明的变更则可能需要单独的容器更新流程。请在计划中检查原生资源标识、数据卷保留策略及备份恢复方案，切勿假定所有重启操作都具有相同的效果。请参阅[基础设施](./infrastructure.md)与[发布就绪检查](./release-readiness.md)。

## 运维服务与 Console {#built-in-rpc-services}

项目、发布、备份、文件、终端与监控服务对外暴露了按作用域划分的 backend 操作。[服务参考](./services-reference.md)列出了它们的方法契约；具体可用性取决于守护进程角色及配置。

### Console 托管 {#webapp-host}

Console 是一个基于 Prism/React 的客户端。其前端可以独立于应用发布进行替换，但前后端契约必须保持兼容。Console 中的表格与健康卡片展示的是 backend 的观测结果，包括这些观测数据是否仍然新鲜。

## 追踪运维数据流 {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

投递消费者会自行确认其消费进度。在必需的消费者确认接收完成之前，记录必须予以保留。因此，断开连接的采集器可能会造成数据积压并占用磁盘空间。这些数据属于受您存储策略管控的运维数据，而非强制性的第三方厂商分析回传。

### 指标 {#data-flow--metrics-aggregation}

进程观测数据会写入本地历史记录与复制发件箱（outbox）。控制器会拉取待处理记录并将生成的结果历史持久化。图表应能够区分“采样缺失”与“正常的零值”。[可观测性指南](./observability.md)涵盖了数据采集、保留策略与存储诊断等内容。

### 集群权限 {#data-flow--leader-election-cluster-mode}

启用后，PostgreSQL 会串行化处理控制器租约的获取与续期。此处的 epoch 属于集群权限，与 Console 中展示的本地 owner epoch 相互独立。受支持的接收端会在执行受保护的副作用操作前校验该权限。这并非独立的共识仲裁集群，也不构成通用的自动故障转移保证。请参阅[权限与副作用隔离](./cluster.md#authority-and-effect-fencing)。

### 控制存储与应用存储 {#database-and-diagnostics-boundaries}

控制平面数据库存储操作记录与观测数据，而应用数据库则存储该应用自身的业务记录。在诊断数据库问题时，请务必先选定对应的项目与技术栈；控制器数据库状态正常（绿色），并不能说明项目数据库处于可达、健康或已备份的状态。

## 综合应用 {#putting-it-together}

建议从[配置](./configuration.md)与[项目/技术栈模型](./projects.md)开始了解，随后选择合适的[发布工作流](./releases.md)。更新控制器时请遵循[backend 替换](./backend-handoff.md)流程；若必须变更执行宿主，请使用其中独立的 owner 切换流程。[弹性控制平面设计](./resilient-control-plane.md)中明确标注了各项设计提案与能力缺口，它并非所有部署实例均已具备的保证清单。
