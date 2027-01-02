---
sidebar_position: 2
id: "zh/omnitron/architecture"
slug: "/zh/docs/omnitron/architecture"
title: "架构"
description: "Omnitron 节点、Owner 与 Guardian、私有机群管理、数据流向以及更新边界的图解指南。"
locale: "zh"
canonicalId: "omnitron/architecture"
canonicalSha256: "66d8a820409a23ab"
---

# 深入节点，纵览机群。 {#inside-a-node-across-your-fleet}

**节点**（node）是运行 Omnitron 实例的机器。**栈**（stack）是为某个项目选定的一组应用与基础设施。你的工作站可以管理自身的栈和远程节点；专用管理服务器同样可以做到这一点，而无需依赖处于开启状态的笔记本电脑。

控制平面归属于你的部署环境。你与这些机器之间无需经过任何由 Omnitron 运营的云服务。有关运维数据的去向，请参阅[隐私与所有权](../foundations/privacy.md)；有关 Titan、Netron、Prism 和 Lumen 如何围绕监督器协同工作，请参阅[全栈架构图](../foundations/architecture.md)。

## 单一节点，三项独立职责 {#component-map}

在**常驻模式（resident mode）**下，backend 负责接收管理请求，owner 负责监督应用，guardian 负责监督 backend。将这三项职责分离，使得兼容的 backend 更新能够在不中断的情况下保留正在运行的应用进程。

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

状态圆柱将多个存储归为一组，但它并非单个共享事务。每个组件都拥有各自的持久化记录。Docker、PostgreSQL 和应用数据各自拥有独立的生命周期。

| 组件 | 通俗职责说明 | 并不意味着 |
| --- | --- | --- |
| **Backend** | 接收命令、校验权限、管理项目、发布版本与诊断信息 | 必须作为每个应用父进程的进程 |
| **Owner** | 持有应用进程、工作进程、进程池和开发监听任务 | 管理员账户或项目所有者 |
| **Guardian** | 持续监督所选的 backend 代际并协调其替换 | 第二台机器或高可用集群 |
| **OS 服务管理器** | 在宿主机上独立监督 owner 和 guardian | 能够抵御宿主机或其磁盘丢失的保护机制 |
| **Console** | 展示 backend 观测结果并发送已授权请求 | 应用状态的独立数据源 |

默认的**耦合模式（coupled mode）**将执行保留在 backend 进程内，它不具备常驻模式下保留应用进程的 backend 替换能力。初次启用常驻模式需要重启应用。受管的常驻监督目前面向 macOS 和 Linux。在选择更新路径之前，请先阅读[交接契约](./backend-handoff.md)。

## 探索故障边界 {#failure-boundaries}

<RuntimeArchitecture hydrate="visible" locale="zh" />

这些是说明性场景，并非与你机器之间的实时连接。控制连接丢失意味着状态**未知**，而非已停止。替换 owner 是与仅替换 backend 不同的独立操作，需要安排应用维护窗口。

## 解读 Console 中的执行卡片 {#console-execution-card}

对于诸如 `Owner PID 12871 · epoch 134 · active` 这样的卡片：

| 字段 | 含义 | 使用方式 |
| --- | --- | --- |
| **Owner PID** | 该机器上的 owner 进程 ID | 用于诊断该进程；仅凭 PID 本身并不构成持久身份标识 |
| **Epoch** | 本地 owner/控制器权限授予的代际 | 用于区分旧权限与当前已接受的授予；它既不是包版本，也不是应用重启计数器 |
| **Active** | 该执行控制权授予所处的阶段 | 它并不能证明每个应用都处于健康状态 |
| **独立 OS 监督** | owner 和 guardian 各自拥有独立的宿主机服务监督 | 重启 backend 无需拆毁应用进程树 |
| **Guardian PID** | 负责监督 backend 代际的本地进程 | 用于将 backend 监督与应用监督分开诊断 |
| **最近一次 owner 观测** | backend 上一次获取 owner 观测结果的时间 | 用于判断时效性；过时的观测结果并不能证明进程已经停止 |

应用和栈的名称由各自的项目选定，它们在此图中并非额外角色。应用健康状况、发布确认以及控制器连通性属于彼此独立的观测项。

## 从工作站扩展到私有机群 {#cluster-subsystem}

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

这些是部署位置选项，而不是要求创建两个相互竞争的控制器。请选择一种控制器拓扑与权限策略。位于 DMZ 中的控制器需要为其纳管的节点配置显式的防火墙路由；将主机放入 DMZ 本身并不会形成安全边界。

**机群（Fleet）**提供清单管理与远程操作。**集群协调（Cluster coordination）**可选地提供基于 PostgreSQL 的权限租约。两者都不会自动迁移数据库、将运行中的进程迁移到另一台宿主机，或在网络分区期间使所有操作都保持安全。每项操作都需要接收端进行权限校验并产生可观测的结果。[集群指南](./cluster.md)描述了已实现的契约。

关闭浏览器或断开工作站连接本身并不会停止远程节点上的常驻应用。实时管理与观测需要等待连接恢复。同时，应用仍受制于其自身的数据与网络依赖。

## 跟踪一次启动请求 {#orchestrator-subsystem}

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

编排器会解析所选的应用图并启动其进程。开发模式可以构建源码并监听变更；已选定的发布版本则运行其保留的构建产物。进程 fork 成功、健康探针通过与发布确认属于不同的判断依据。请以产生的观测结果为准，而不要将已提交的命令等同于操作成功。

## 与节点的连接 {#the-three-planes}

Netron 提供 RPC 契约。传输方式和调用方身份决定了客户端如何触达这些契约；应用 RPC 服务与管理 API 拥有各自独立的权限边界。

### 本地管理套接字 {#1-management-plane--unixomnitrondaemonsock}

本地管理路径通常为 `~/.omnitron/daemon.sock`。其文件系统权限将访问限制为该实例所属账户。本地套接字访问具有高特权；切勿仅仅因为某个进程位于本地就将其共享给不受信任的进程。

### 远程 RPC {#2-public-tcp-plane--tcp00009700}

配置好的 TCP 监听器为经过认证的远程客户端提供服务。当省略 `host` 时，`effectiveBindHost()` 对于 `master`（默认角色）默认绑定 `127.0.0.1`，对于 `slave` 默认绑定 `0.0.0.0`；一个可用的远程部署需要有意识地规划监听器与网络策略。RPC 认证并不等同于传输加密：请根据部署环境配置适当的安全网络或加密传输。

### 浏览器 RPC {#3-http--ws-plane--http00009800}

在标准的托管 Console 配置中，nginx 负责提供 Web 资源包并将 Netron HTTP 和 WebSocket 请求代理到 backend。当配置 `httpPort: 9800` 时，公开的 Console 位于 `9800` 端口，而 backend 桥接端口为 `9801` 和 `9802`。请参考[配置指南](./configuration.md)设置所选的主机和端口；这些端口号并不代表建议直接暴露到公网。

### 认证与角色 {#auth-model--three-roles}

守护进程的 `viewer`、`operator` 和 `admin` 角色用于控制管理方法。认证端点拥有各自独立的策略。无论请求源自 CLI、Console 还是代理适配器，都会执行相同的 backend 校验。请参阅[认证与 RBAC](./auth-rbac.md)。

## 启动、替换与恢复 {#daemon-lifecycle}

常驻模式启动会建立 owner、guardian 和所选的 backend，协调持久化的项目意图并观测应用状态。兼容的 backend 交接会检查候选版本、记录检查点、转移控制权，并在 owner 保持存活的同时验证恢复情况。

**owner 更新**会停止并重建应用执行宿主。其计划必须指明要重启的栈、保持停止的栈、需保留的基础设施以及恢复所需的旧版产物。backend 回滚无法撤销应用数据库迁移。整机故障需要恢复宿主机及其持久化数据，而不仅仅是重新连接 Console。

### 进程身份 {#pid-manager}

PID 文件和私有运行时记录用于标识本地进程。各项操作还会绑定到 owner 身份、权限代际以及运行时证据。切勿将复用的 PID 视为前一个进程仍然存活的证明。

### 持久化状态 {#state-store--statejson}

控制状态基于 SQLite 存储。backend 的 `data/daemon-state.db` 存储注册表与意图；常驻执行拥有独立的 `execution/state.db`；运行时选择器则拥有单独的 `runtime/state.db`；日志投递使用独立的日志文件（journal）。旧版的 `state.json` 配置仅作为遗留状态的导入路径，而非当前的权威存储模型。

持久化的意图说明了“应当运行什么”，而进程观测说明了“实际看到了什么”。已保存的观测记录不能证明进程当前仍然存活。切勿为了解决未知状态而抹除控制状态。

### 定时任务 {#daemon-scheduler}

定时诊断、备份与协调各自都有执行和资源开销。更新准入检查会在退休旧控制器之前核查尚未完成的操作。长耗时任务需要有界的执行时间和明确记录的结果；仅靠周期性定时器本身并不构成持久化调度。

## 基础设施保持独立的生命周期 {#infrastructure-subsystem}

backend 会解析已声明的资源并调用对应的基础设施提供方。Docker 管理容器与卷；数据库管理自身的持久化记录；应用 owner 则管理应用执行。

经过评审的应用重启可以保留现有容器与数据。基础设施声明的变更可能需要单独更新容器。请在计划中核查原生资源身份、卷保留策略以及备份恢复，而不要假定所有重启都具有相同效果。请参阅[基础设施](./infrastructure.md)和[发布就绪检查](./release-readiness.md)。

## 运维服务与 Console {#built-in-rpc-services}

项目、发布、备份、文件、终端与监控服务暴露了作用域受限的 backend 操作。[服务参考](./services-reference.md)列出了它们的方法契约；具体可用性取决于守护进程的角色和配置。

### Console 托管 {#webapp-host}

Console 是一个 Prism/React 客户端。其前端可以独立于应用发布进行替换，但前后端契约必须保持兼容。其中的表格和健康卡片展示的是 backend 观测结果，包括这些观测结果是否新鲜。

## 跟踪运维数据 {#data-flow--log-shipping}

```mermaid
flowchart LR
  App["Application output"] --> Journal[("Local delivery journal")]
  Journal --> Files["Rotated log files"]
  Journal --> Backend["Backend collector"]
  Backend --> Store[("Configured log storage")]
  Store -.->|Optional fleet replication| Controller[("Your controller database")]
```

投递消费方会自行确认其消费进度。在所需消费方确认投递之前，记录必须保留。因此，断开连接的采集器可能会造成积压并占用磁盘空间。这是受你存储策略约束的运维数据，而非必需的厂商遥测上报流。

### 指标 {#data-flow--metrics-aggregation}

进程观测结果会进入本地历史记录和复制发件箱（replication outbox）。控制器会拉取待处理的记录并持久化生成的历史数据。图表应当区分缺失样本与健康的零值。[可观测性指南](./observability.md)涵盖了采集、保留与存储诊断。

### 集群权限 {#data-flow--leader-election-cluster-mode}

启用后，PostgreSQL 会串行化控制器租约的获取与续期。其 epoch 属于集群权限，与 Console 中显示的本地 owner epoch 不同。受支持的接收方在执行受保护的副作用之前会校验权限。这既不是独立的共识法定人数机制，也不构成自动故障转移的通用保证。请参阅[权限与副作用隔离](./cluster.md#authority-and-effect-fencing)。

### 控制存储与应用存储 {#database-and-diagnostics-boundaries}

控制平面数据库存储操作记录与观测结果；应用数据库存储该应用的业务记录。诊断数据库时请先选择对应的项目与栈；控制器数据库显示正常，并不能证明项目数据库是可达、健康或已备份的。

## 串连各部分 {#putting-it-together}

建议从[配置](./configuration.md)和[项目/栈模型](./projects.md)入手，然后选择一种[发布工作流](./releases.md)。对于控制器更新请使用 [backend 替换](./backend-handoff.md)，而在必须变更执行宿主时则使用其单独的 owner 迁移流程。[弹性控制平面设计](./resilient-control-plane.md)明确标出了方案构想与能力差距，它并非每套部署环境都已具备的保证清单。
