---
id: "zh/omnitron/topology"
slug: "/zh/docs/omnitron/topology"
title: "拓扑工作区"
description: "检查物理部署位置与已配置连接，审阅目标变更，并将目标意图与运行时执行保持隔离。"
locale: "zh"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# 拓扑工作区 {#topology-workspace}

使用 **Topology**（拓扑）回答三个问题：声明了什么、它在何处运行，以及每个连接有哪些证据支撑。使用 **Workspace**（工作区）为项目和栈设计并审阅目标部署位置。

:::note{title="执行边界"}
工作区保存的是目标意图。**Accept target**（接受目标）和 `omnitron topology apply` 不会更改可执行的项目配置、启动或停止应用程序、迁移数据，也不会影响自动恢复。常规栈部署将继续使用项目已配置的栈。目标并非已准入的运行时迁移。

自动节点替换、资源感知集群调度以及数据库故障转移在[弹性控制面设计](./resilient-control-plane.md)中进行了规范说明。仅保存目标并不会启用这些能力。
:::

## 查看基础设施图谱 {#read-the-infrastructure-map}

全局图谱将当前守护进程的实际进程/容器清单与已注册项目上的远程栈观测结果结合在一起。选择特定项目或栈可缩小该视图范围。副本卡片具有物理节点标识：运行同一应用程序的两个节点仍保持为各自独立的部署位置。

| 证据 | 含义 |
| --- | --- |
| 进程观测 | 所属守护进程返回了该进程及其状态 |
| 容器观测 | 所属运行时返回了该容器的状态与健康状况 |
| 已配置端点 | 应用程序启动配置中指定了该目标地址 |
| 已声明依赖 | 应用程序声明了启动依赖 |
| 未知观测 | 无法读取该数据源；尚未证实其缺失或故障 |

基于配置推导出的连接并不代表存在实时流量。回环端点仅连接到同一物理节点上的服务。存在歧义的端点不会被武断地关联到第一个匹配的数据库。已停止的容器不会仅因上次健康检查成功而被视为健康。

远程观测会保留按节点划分的错误信息和观测时间。无法访问的副本不会抹除健康副本、不会变成空清单，也不会被计为已确认停止的应用程序。当逻辑应用摘要处于降级状态时，节点检查器会说明具体是哪一个部署位置无法读取。

拖拽图谱仅会更改视图布局。搜索、图谱/列表视图、连接检查器以及[键盘导航](./console.md#topology)均可在不编辑部署意图的情况下继续使用。

## 应用程序服务隔离 {#application-service-isolation}

进程拓扑是单次应用程序启动内部的本地 RPC 图。每个声明了 `topology.expose` 或 `topology.access` 的应用程序都会获得由常驻进程所有者持有的专属原生 Netron 上下文和私有 Unix 监听器。后端的管理命名空间与之相互独立。

两个项目、栈或实例可以暴露相同的服务名称和版本，而无需共享提供方。例如，`sample/dev/quotes` 和 `sample/test/quotes` 都可以暴露 `CollectorWorker`；各自的消费方通过 `createToken('topology:CollectorWorker')` 解析本应用程序的工作进程。无需重命名服务或配置额外的命名空间。

在单个应用程序内，每个服务名称/版本只有一个已声明的提供方。出现第二个提供方将引发启动错误；Omnitron 绝不会静默替换另一个提供方。进程池代理会保留 PM 负载均衡，而单例代理会在重启后解析当前子进程，且不会替换消费方的服务定义。

相同的有界发现检查同时适用于进程池和单进程。在已声明的子进程全部启动且提供方发布完成之前，应用程序将保持在 `starting` 状态；仅单个子进程就绪并不能宣告未完成的应用程序已上线。缺少可调用服务、元数据无效以及 RPC 失败均会在启动错误中保留应用程序和提供方名称。CLI 检查与 Console 应用程序详情读取的是同一份已记录的失败信息。启动失败会释放该次启动的资源；未完成的清理工作仍归属于该所有者并可重试，而不会被报告为成功停止。

停止或重建某个应用程序仅会关闭其自身的监听器和提供方。后端移交（handoff）会保留这些由所有者持有的上下文。现有的封装版应用程序 SDK 会继续使用其引导契约与 `topology.access` API。较旧的所有者必须升级才能获得此隔离能力；该能力报告为 `applicationTopology@1`，且所有者升级需要有计划地重启应用程序。

如需主动连接到另一个应用程序的公共服务，请使用显式 Netron 端点。裸同级查找绝不会回退到另一个应用程序或管理套接字。Unix 目录使用 `0700` 权限，套接字使用 `0600` 权限；这用于隔离路由命名空间，而互不信任的工作负载之间的隔离则由操作系统账户和容器提供。

## 声明覆盖度 {#declaration-coverage}

为所选项目打开 **Declarations**（声明），以刷新图谱所使用的引导元数据。这项管理操作会在独立进程中读取每个唯一的引导文件，并将其 `requires` 与 `omnitronConfig` 声明提交到守护进程的 SQLite 存储中。该操作不会调用应用程序生命周期钩子，也不会启动栈。由于导入可能会执行受信任的项目代码，因此刷新属于显式管理员操作，而普通查看者的读取操作绝不会导入引导代码。

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

读取时间窗口限制为每个引导文件最多 30 秒，整个项目最多 90 秒。读取失败或未读取的声明会保留其先前的快照并显示可见的覆盖度警告；对于部分结果，CLI 会以非零状态码退出。重建应用程序或更改其依赖后请执行刷新。HTTP 超时并非取消操作：请先重新加载图谱以检查已提交的覆盖度，然后再重试。

展开工具栏下方的 **declarations available**（可用声明），即可检查每个应用程序的来源和捕获时间。JSON 图谱与 `topology show` 会暴露相同的覆盖度信息：

| 来源 | 含义 |
| --- | --- |
| `entry` | 无引导文件；依赖来自已配置的应用程序入口 |
| `launch` | 执行所有者在加载此应用程序时捕获的声明 |
| `snapshot` | 来自显式刷新或栈准备阶段的持久化声明 |
| `memory` | 仅存在于先前进程缓存/检查点中的兼容性元数据 |
| `missing` | 引导声明不可用；仅靠显式配置不足以实现完整覆盖 |

新的所有者会在后端移交期间延续启动声明。持久化快照也能在后端冷重启后保留。图谱会在不执行引导文件的情况下报告已更改或缺失的已捕获引导文件。其哈希值涵盖所选的源码/已编译引导文件，**而非整个导入的依赖树**。快照不是持续的代码监听器，也不是实时连接的证明。失败状态、来源和捕获时间会保持可见，而不会将未知依赖转换为不存在的依赖。私有声明记录保留在守护进程存储中；查看者响应仅包含脱敏后的端点标识、依赖证据和覆盖度信息，绝不包含环境变量值或凭据。

## 设计目标 {#design-a-target}

1. 选择一个项目和栈，然后打开 **Workspace**（工作区）。
2. 在 **Placement**（部署位置）中，选择已启用的项目应用程序并将其分配给已注册的集群节点（`availableNodes[].draining` 标记处于 Fleet 部署暂停状态的节点）。当栈声明了 `capacity` 时，**Replica capacity**（副本容量）面板会将已配置、已就绪和计划中的副本数与流量预算进行比较，并为符合条件的节点提供 **Add replicas to draft**（将副本添加到草稿）操作。本地目标没有远程节点；远程目标有一个远程节点；集群目标有一个或多个远程节点。
3. 检查 **Connections**（连接）。服务运行时遵循与置备相同的基础设施规范化与绑定规则。未知的有状态属性仍保持未验证状态；拓扑图并不授予迁移数据库的权限。
4. 点击 **Save draft**（保存草稿）或按 Ctrl/Command+S。保存操作受并发保护，可防止来自其他 Console 或 CLI 会话的并发编辑冲突。
5. 点击 **Review plan**（审阅计划）以检查新增项、移除项、变更前后的节点元数据以及阻塞问题。计划绑定于当前配置与草稿修订版本，并在十分钟后过期。
6. 点击 **Accept target**（接受目标）以存储该确切的计划 ID。它不会更改部署与重启配置。可使用 **Export JSON**（导出 JSON）导出可移植目标文档。

查看者和操作员均可检查工作区。其变更操作目前需要管理员角色。服务器对 Console 和 CLI 强制执行相同的权限门控。应用程序定义、环境变量值和 SSH 凭据不会随可移植文档或查看者栈配置一起传输。

遇到并发编辑或项目配置已变更时，请重新加载已保存的目标或选择 **Rebase edits**（变基编辑）。变基会加载最新基础版本，同时在本地保留您的编辑内容；随后请再次保存并审阅。它不会静默合并或应用存在冲突的计划。关闭带有未保存更改的编辑器前，系统会先询问是否丢弃本地编辑。窄窗口会使用全高对话框，并将内容限制在其滚动区域内。

## CLI 对等能力 {#cli-parity}

| 命令 | 结果 |
| --- | --- |
| `omnitron topology refresh` | 无需重启工作负载即可执行显式管理员声明捕获（结合精确栈传入 `--release <id>` 可检查已准备好的本地发布版本） |
| `omnitron topology capacity` | 将已声明的栈 `capacity` 策略与已配置/已就绪/计划中的副本进行比较（传入 `--draft` 可暂存符合条件的追加副本） |
| `omnitron topology show` | 查看已配置目标、已接受目标及观测缺口 |
| `omnitron topology export` | 导出可移植 JSON 文档 |
| `omnitron topology draft` | 受修订版本保护的草稿保存 |
| `omnitron topology plan` | 执行校验并生成有时效限制的审阅计划 |
| `omnitron topology apply` | 接受显式目标计划 ID；不执行运行时操作 |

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

常规 `topology export` 会直接输出可移植文档。使用 `--json` 时，标准 CLI 信封会在 `data` 字段中包含该文档；请在导入前将其提取出来。

JSON 工作区包含 `configured`、`desired`、`draft`、`plans`、`observed`、可选的 `capacity`（`CapacityReport`）、服务/依赖证据以及已注册节点选项（`availableNodes[]`，包括 `draining`）。`configured` 是当前可执行的项目配置。`desired` 是已接受的目标；若尚未接受任何目标，则为已配置的部署位置。请在自动化流程中利用这一区分。

可移植 v1 文档被有意设计得十分精简：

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

名称必须对应已启用的应用程序。未知字段、文档中嵌入的凭据、重复的节点/应用、未分配的应用程序以及无效依赖均会被拒绝。启动时的 `dependsOn` 仍保持本地作用域：不会仅因将其目标部署到别处而变成跨主机就绪依赖。节点 `port` 是守护进程的 RPC 端口，而非数据库、Redis 或网关端口。

## 持久性与限制 {#durability-and-limits}

草稿、已接受的目标以及对应的接受记录均存储在本地守护进程的 SQLite 数据库中。修订版本比对与接受操作共用一个具有 FULL WAL 持久性保障的即时事务。这属于本地持久性，而非多控制器共识，也不能保证在机器及其磁盘丢失的情况下数据不丢失。请将守护进程状态备份作为控制面恢复的一部分。

近期计划窗口保留二十条计划。重复执行仍在窗口中保留的已接受计划会返回其先前的结果；已被淘汰的计划 ID 则会被拒绝，绝不会重新执行。过期、失效或无效的未接受计划无法更改目标。PostgreSQL 审计日志仅作为可搜索的补充记录，而非判断本地接受操作是否已提交的权威依据。

当前执行器通过现有的栈配置支持按节点指定应用子集。显式指定的 `nodes[].apps` 列表优先于角色标签；空列表表示不分配任何应用进程。若省略该字段，角色为 `database` 或 `cache` 的集群节点会保留其仅运行基础设施的默认行为；其他布置位置则保留运行全部应用的默认行为。规划器、观察器和执行器共用这些规则。基础设施声明仍按声明的节点逐一置备。这**并非**选择性服务调度、现有数据库的复制或其存储卷的自动迁移。

更改节点的角色标签并不会创建数据库集群。在目标中替换主机也不会授权接管写入者身份。这些操作需要控制面设计中的资源、执行、隔离（fencing）以及数据恢复契约来保障。
