---
id: "zh/omnitron/topology"
slug: "/zh/docs/omnitron/topology"
title: "拓扑工作区"
description: "检查物理部署位置与已配置连接，审阅目标变更，并将目标意图与运行时执行保持分离。"
locale: "zh"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# 拓扑工作区 {#topology-workspace}

使用**拓扑**可回答三个问题：声明了什么、它在何处运行，以及每条连接有哪些证据支撑。使用**工作区**可为项目和栈设计并审阅目标部署位置。

:::note{title="执行边界"}
工作区保存的是目标意图。**接受目标**与 `omnitron topology apply` 不会更改可执行项目配置、启动或停止应用、迁移数据，也不会影响自动恢复。常规栈部署仍继续使用项目已配置的栈。目标并不等同于已准入的运行时迁移。

自动节点替换、资源感知型集群调度和数据库故障转移在[弹性控制平面设计](./resilient-control-plane.md)中定义，并不会因保存目标而自动启用。
:::

## 读取基础设施拓扑图 {#read-the-infrastructure-map}

全局拓扑图将该守护进程的实际进程/容器清单与已注册项目上的远程栈观测结果结合在一起。选择特定项目或栈可缩小该视图的范围。副本卡片带有物理节点标识：运行同一应用的两个节点仍会作为独立的部署位置呈现。

| 证据 | 含义 |
| --- | --- |
| 进程观测 | 所属守护进程返回了该进程及其状态 |
| 容器观测 | 所属运行时返回了该容器的状态与健康状况 |
| 已配置端点 | 应用启动配置中指定了该目标地址 |
| 已声明依赖 | 应用声明了启动依赖 |
| 未知观测 | 无法读取该来源；既未证实缺失，也未证实失败 |

从配置派生出的连接并不代表存在实时流量。回环端点仅连接到同一物理节点上的服务。存在歧义的端点不会被任意关联到第一个匹配的数据库。已停止的容器也不会仅因上一次健康检查成功而被视为健康。

远程观测会保留按节点记录的错误和观测时间。不可达的副本不会抹除健康副本、变成空清单，也不会被算作已确认停止的应用。逻辑应用摘要可以处于降级状态，而节点检查器会说明具体是哪个部署位置无法读取。

拖拽图谱只会更改视图布局。搜索、图谱/列表视图、连接检查器以及[键盘导航](./console.md#topology)均可在不编辑部署意图的情况下使用。

## 应用服务隔离 {#application-service-isolation}

进程拓扑是单次应用启动内部的本地 RPC 图。每个声明了 `topology.expose` 或 `topology.access` 的应用都会获得由常驻进程所有者持有的专属原生 Netron 上下文和私有 Unix 监听器。后端的管理命名空间是相互隔离的。

两个项目、栈或实例可以暴露相同的服务名称和版本，而无需共享提供方。例如，`sample/dev/quotes` 和 `sample/test/quotes` 都可以暴露 `CollectorWorker`；每个消费方都通过 `createToken('topology:CollectorWorker')` 解析各自应用内的工作进程。无需重命名服务或配置额外的命名空间。

在单个应用内部，每个服务名称/版本只有一个已声明的提供方。出现第二个提供方属于启动错误；Omnitron 绝不会静默替换另一个提供方。进程池代理会保留 PM 负载均衡，而单例代理在重启后会解析到当前子进程，且无需替换消费方的服务定义。

进程池和单进程适用相同的有界发现检查。在已声明的子进程启动完成且提供方发布结束之前，应用会保持 `starting` 状态；单个子进程就绪本身不能将未完成启动的应用宣告为在线。缺少可调用服务、无效元数据以及 RPC 失败都会在启动错误中保留应用名称和提供方名称。CLI 检查和控制台应用详情读取的是同一条记录在案的失败信息。启动失败会释放该次启动的资源；未清理完全的状态仍保持受管且可重试，而不会被报告为成功停止。

停止或重建一个应用只会关闭其自身的监听器与提供方。后端交接会保留这些由所有者持有的上下文。现有的已封装应用 SDK 继续使用其引导契约和 `topology.access` API。较旧的所有者必须升级才能获得此隔离能力；该能力报告为 `applicationTopology@1`，升级所有者需要执行计划内应用重启。

若要刻意连接到另一个应用的公共服务，应使用显式的 Netron 端点。单纯的同级查找绝不会回退到另一个应用或管理套接字。Unix 目录使用 `0700` 权限，套接字使用 `0600` 权限；这用于分隔路由命名空间，而互不信任的工作负载之间的隔离则由操作系统账户和容器提供。

## 声明覆盖范围 {#declaration-coverage}

为所选项目打开**声明**，以刷新拓扑图使用的引导元数据。这项管理操作会在单独的进程中读取每个唯一的引导入口，并将其 `requires` 和 `omnitronConfig` 声明提交到守护进程的 SQLite 存储中。它不会调用应用生命周期钩子，也不会启动栈。导入可能会执行受信任的项目代码：刷新是一项显式管理操作，而普通查看者的读取操作绝不会导入引导代码。

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

读取时间窗口限制为每个引导入口 30 秒、整个项目 90 秒。读取失败或未读取的声明会保留其先前的快照，并显示可见的覆盖范围警告；对于部分结果，CLI 会以非零状态码退出。在重建应用或更改其依赖后请执行刷新。HTTP 超时并不等同于取消操作：请先重新加载拓扑图以检查已提交的覆盖情况，然后再重试。

展开工具栏下方的**可用声明**可查看每个应用的来源和捕获时间。JSON 图谱和 `topology show` 会暴露相同的覆盖范围信息：

| 来源 | 含义 |
| --- | --- |
| `entry` | 无引导入口；依赖来自已配置的应用入口 |
| `launch` | 加载该应用时由执行所有者捕获的声明 |
| `snapshot` | 来自显式刷新或栈准备阶段的持久化声明 |
| `memory` | 仅在先前的进程缓存/检查点中可用的兼容性元数据 |
| `missing` | 引导声明不可用；仅靠显式配置不足以实现完整覆盖 |

新的所有者会在后端交接期间保留启动声明。持久化快照也能在后端冷重启后继续保留。当捕获的引导文件发生变更或缺失时，图谱会在不执行该文件的情况下直接报告。其哈希仅覆盖所选的源码/编译后引导文件，**不覆盖整个导入依赖树**。快照既不是持续代码监听器，也不是实时连接的证明。失败状态、来源和捕获时间会保持可见，而不会把未知依赖当作不存在。私有声明记录保存在守护进程存储中；查看者响应只包含经过脱敏的端点标识、依赖证据和覆盖范围，绝不包含环境变量值或凭据。

## 设计目标 {#design-a-target}

1. 选择一个项目和栈，然后打开**工作区**。
2. 在**部署位置**中，选择已启用的项目应用，并将它们分配到已注册的集群节点。本地目标不包含远程节点；远程目标包含一个；集群目标包含一个或多个。
3. 检查**连接**。服务运行时源自与资源置备相同的基础设施规范化和绑定规则。未知的有状态属性仍保持未验证状态；拓扑图并不授予迁移数据库的权限。
4. 点击**保存草稿**或按 Ctrl/Command+S。保存操作受并发编辑保护，可防止与另一个控制台或 CLI 会话产生冲突。
5. **审阅计划**以检查新增项、移除项、变更前后的节点元数据以及阻塞问题。计划绑定到当前配置和草稿修订版本，并在十分钟后过期。
6. **接受目标**会存储该精确的计划 ID，但不会更改部署和重启配置。使用**导出 JSON**可导出可移植的目标文档。

查看者和操作员可以查看工作区，但其变更操作目前需要管理员角色。服务端会对控制台和 CLI 强制执行相同的权限校验。应用定义、环境变量值和 SSH 凭据不会出现在可移植文档或查看者的栈配置中。

遇到并发编辑或项目配置变更时，请重新加载已保存的目标，或选择**变基编辑**。变基会加载最新基线，同时在本地保留您的编辑；随后请重新保存并审阅。它不会静默合并或应用存在冲突的计划。关闭有未保存更改的编辑器前，系统会先询问再丢弃本地编辑。窄窗口会使用全高对话框，内容包含在其滚动区域内。

## CLI 对等能力 {#cli-parity}

| 命令 | 结果 |
| --- | --- |
| `omnitron topology refresh` | 无需重启工作负载即可显式执行管理员声明捕获（搭配精确栈传入 `--release <id>` 可检查已准备的本地发布版本） |
| `omnitron topology show` | 查看已配置目标、已接受目标及观测缺口 |
| `omnitron topology export` | 导出可移植 JSON 文档 |
| `omnitron topology draft` | 带修订版本保护的草稿保存 |
| `omnitron topology plan` | 校验并生成带过期时间的审阅计划 |
| `omnitron topology apply` | 接受显式的目标计划 ID；不执行运行时操作 |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

常规的 `topology export` 会直接写入可移植文档。使用 `--json` 时，标准 CLI 封装结构会在 `data` 中包含该文档；导入前请先提取它。

JSON 工作区包含 `configured`、`desired`、`draft`、`plans`、`observed`、服务/依赖证据以及已注册节点选项。`configured` 是当前可执行的项目配置。`desired` 是已接受的目标；若尚未接受任何目标，则为已配置的部署位置。请在自动化流程中利用这一区分。

可移植的 v1 文档刻意保持精简：

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

名称必须对应已启用的应用。未知字段、内嵌在文档中的凭据、重复的节点/应用、未分配的应用以及无效依赖都会被拒绝。启动级 `dependsOn` 仍仅在本地生效：仅将其目标部署到其他位置并不能使其变成跨主机就绪依赖。节点的 `port` 是守护进程的 RPC 端口，而非数据库、Redis 或网关端口。

## 持久性与限制 {#durability-and-limits}

草稿、已接受目标以及对应的接受记录均使用本地守护进程的 SQLite 存储。修订版本比对和接受操作共用一个带有 FULL WAL 持久性保障的立即事务。这是本地持久性保障，而非多控制器共识，也不能保证在机器及其磁盘损坏时不丢失数据。请将守护进程状态作为控制平面恢复的一部分进行备份。

近期计划窗口最多保留二十个计划。重复提交窗口内仍保留的已接受计划会返回其先前的结果；已被淘汰的计划 ID 会被拒绝，绝不会重新执行。过期、失效或无效的未接受计划无法更改目标。PostgreSQL 审计日志是额外提供的可搜索记录，并不是判定本地接受是否已提交的权威依据。

当前执行器通过现有的栈配置支持按节点划分应用子集。显式的 `nodes[].apps` 列表优先于角色标签；空列表表示不分配任何应用进程。省略该字段时，角色为 `database` 或 `cache` 的集群节点会保留其“仅基础设施”默认值；其他部署位置则保留“全部应用”默认值。规划器、观测器和执行器共用这些规则。基础设施声明仍会按所声明的节点进行置备。这**并非**选择性服务编排、现有数据库的复制，或其数据卷的自动迁移。

更改节点的角色标签不会创建数据库集群。在目标中替换主机也不代表授权接管写入者身份。这些操作需要控制平面设计中所定义的资源、执行、隔离保护（fencing）以及数据恢复契约。
