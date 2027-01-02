---
id: "zh/omnitron/projects"
slug: "/zh/docs/omnitron/projects"
title: "项目与栈"
description: "创建或注册 Xec 与 Kysera 项目，运行一次性命令，并在命名环境中监督管理应用。"
locale: "zh"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# 项目与栈 {#projects-and-stacks}

只需注册一次仓库。项目拥有其应用和内部库；栈则为单个命名环境选择应用、基础设施及部署位置。`local`、`test`、`stage` 和 `prod` 都是普通的栈名称，而不是彼此独立的项目。一个栈可以运行在单台机器上，也可以跨越多个节点，混合使用进程、容器以及显式配置的外部服务。

| 边界 | 所属范围 | 不意味着 |
| --- | --- | --- |
| 项目 | 仓库、应用定义、内部库、栈配置 | 单台服务器或单一环境 |
| 栈 | 应用选择、服务覆盖配置、节点、部署策略 | 新建项目或复制源代码 |
| 部署位置 | 物理节点上的特定应用/服务 | 对整个栈的所有权 |
| 服务连接 | 使用方的显式目标地址与凭据 | 部署或停止提供方的权限 |

将共享的内部代码保留在工作区包中。从 [Omnitron 软件包注册表](../getting-started/package-registry.md) 获取独立版本化的库并锁定其版本。开发检出路径是一种显式的本地覆盖配置，而非生产环境对另一个仓库文件系统的依赖。

## 根据工作负载选择项目 {#choose-a-project}

Omnitron 0.4.15 在 **项目 → 创建项目** 中为自动化、存储和进程监督提供了独立选项。选择下方的任务类型以查看对应的 CLI 命令。请在各自独立的空目录中运行每个示例。

:::tabs{label="选择独立项目"}
:::tab{label="Xec" value="xec"}
使用 Xec 进行按需仓库检查。该起始模板仅包含一个运行时依赖项 `@xec-sh/core`。

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

该命令会使用 Node 检查生成的程序，打印文件名后退出。你可以将检查所需执行的工作扩展到 `starter-task.js` 中。
:::
:::tab{label="Kysera" value="kysera"}
当脚本需要存储和检索数据时，使用 Kysera。SQLite 可以让你在本地机器上完整体验整条链路。

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

该命令会在 `starter.sqlite` 中创建 `starter_events`，通过 Kysera 执行器插入一条事件，并按其 ID 读取回来。对于现有的 PostgreSQL 或 MySQL 数据库，请在创建时选择 `--database postgresql` 或 `--database mysql`，并在运行命令时提供 `PROJECT_OBSERVATIONS_DATABASE_URL`。请使用允许该示例创建表并写入行的数据库。
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
对于必须留下持久化结果的任务（例如记录本地检查结果），可将两者结合使用。

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec 会检查程序并调用数据命令。输出中包含已保存的事件 ID。每次重新调用都会写入一行数据。清单中包含 Xec、Kysera 执行器、Kysely 以及 SQLite 驱动。当工作负载有相应需求时，可自行添加报告查询和调度计划。
:::
:::

每个示例都会运行至完成，且不声明任何栈。如果进程需要保持在线，可选择 `--service node` 以使用普通工作进程，或选择 `--service titan` 以使用 Titan 的应用生命周期。Omnitron 随后会声明一个 `dev` 栈并观测工作进程的就绪状态。你可以将这两种服务选项与相同的自动化及存储选项组合使用。

要通过控制器运行该任务，请使用 `npm run --silent pipeline` 在项目目录中生成其定义。生成的 README 会引导你完成对该定义的检查、保存、审核和启动。其运行记录和输出会显示在系统工作区的 **流水线（Pipelines）** 下。审核会固定执行图和工作目录。实际执行时会使用运行开始时该目录中存在的源码和依赖项。

[Studio 访谈](./studio.md#try-agent-studio)提供了一种引导式途径，让你在创建文件之前选择相同的能力并预览其效果。

## 引入现有的 Xec 或 Kysera 项目 {#bring-an-existing-project}

在你要管理的仓库或工作区成员目录中，检查检测到的包声明，生成配置，然后注册该目录。

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

预览步骤会读取包清单以及声明的 npm、Yarn 或 pnpm 工作区成员。写入步骤仅会添加包含空 `apps` 和 `stacks` 的 `omnitron.config.ts`。你现有的脚本、依赖项、lockfile 和数据库都会保留其当前生命周期。如果仓库中已经存在配置文件，请对其进行审阅并直接进行注册。

## 从单一配置开始 {#start-with-one-configuration}

在根目录的 `omnitron.config.ts` 中定义一次应用，并在其中的 `stacks` 映射中描述各个环境。注册根目录后，即可在所有地方使用同一个项目标识：

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

参见[配置](./configuration.md)、[基础设施覆盖配置](./infrastructure.md#stack-level-overrides)和[发布准入](./releases.md)。提升发布版本不会创建另一个项目。

## 在大型仓库中组合配置 {#compose-configurations-in-a-large-repository}

同一仓库内独立维护的配置目录可以向其所属项目贡献栈定义。它仍然只作为配置来源，而不会在项目菜单中成为另一个工作区。每个来源栈都会在所属项目中获得一个显式且唯一的名称：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console 通过 **项目 → 导入栈** 提供相同的操作。该目录必须解析到已注册仓库内部；符号链接不能越过该边界。所有已配置及用户创建的来源栈都必须进行映射，若发生名称冲突则会被拒绝。由于配置属于可执行的项目代码，导入配置是一项管理员操作。

如果对已被某个已注册项目拥有的目录再次执行 `project add`，操作将被拒绝，并提示你改用导入其栈的方式。项目设置中会展示配置来源；导航结构仍保持为 **项目 → 栈**。

## 在不中断应用的情况下合并旧注册 {#consolidate-an-older-registration-without-interrupting-applications}

如果某个仓库子目录之前曾以 `sample-research` 注册，请显式关联其现有的运行时标识：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

这会以原子方式移除独立的目录项目，并将其配置分配给 `sample`。该操作不会停止、重启或重命名进程。自动启动设置、密钥、检查点、日志/指标标识以及现有的实验注册信息都会保留其原有命名空间。CLI 栈操作会将公开名称解析到这些命名空间。`omnitron logs sample/research/api` 解析到的应用与原名称所指代的是同一个应用。底层进程诊断信息中仍可能显示保留下来的运行时名称。

项目级的日志和指标会包含所属的配置来源；选择单个栈则会将其范围缩小到对应来源。Console 会在所属项目内恢复之前对原注册项保存的选择状态。基础设施映射也采用相同的归属关系。

该 RPC 要求提供 `expectedRevision`；CLI 和 Console 会传入它们读取到的目录修订版本号。若发生并发变更，操作会被拒绝而非直接覆盖。配置归属变更与原项目记录的删除会在 SQLite 中以 FULL 同步持久性在同一事务中提交。恢复操作和数据库备份枚举会包含每一个配置来源。

若只想撤销归属权变更，而不回退较新的历史记录：

```bash
omnitron project configuration detach sample research
```

这会恢复原有的独立注册状态并保留其运行时状态。切勿通过将旧的完整守护进程数据库覆盖到较新遥测数据之上的方式来撤销导入。在分离所有已导入的配置之前，不能移除其所属项目。

## 跨项目边界复用服务 {#reuse-a-service-across-project-boundaries}

消费方项目不会导入提供方的配置，也不共享其生命周期。请使用栈的 `serviceOverrides.external` 声明外部目标地址，并通过项目的密钥机制绑定消费方凭据。提供方仍需对自身的部署、数据和可用性负责。停止消费方绝不能停止提供方或删除其数据。请为每个消费方栈使用独立且遵循最小权限原则的凭据，并明确规定 API/协议版本与兼容性策略。

目前这些连接都是显式端点。外部覆盖配置会禁用该服务的本地制备；拓扑视图呈现的是配置依据，而不是实时流量或健康状态的证明。跨项目契约发现、自动选择提供方以及感知消费方的发布策略属于未来的控制平面能力，并非由端点配置或共享显示名称隐含授予的权限。

有关期望部署位置、观测状态与准入执行之间的区别，请参见[拓扑工作区](./topology.md)和[弹性控制平面契约](./resilient-control-plane.md)。


## 验证独立栈的启动 {#verify-a-standalone-stack-start}

要在开发检出代码发生变化的同时让本地栈继续运行经过审核的代码，请[准备并选择本地发布版本](./releases.md#pin-a-local-stack)。为每个栈记录所选版本。其工作目录和持久化数据仍会关联到已注册的项目。
检出路径本身并不代表处于开发模式：请检查正在运行的应用的发布版本标识。有关当前栈级选择边界和 HMR 行为，请参见[开发模式与选定发布版本](./releases.md#development-mode-and-a-selected-release)。

在启动本地栈之前，请打开 **栈 → 诊断** 或运行 `omnitron stack diagnose sample local`。这项只读检查会显示每个服务的管理方，以及在应用停止时可验证哪些先决条件。

当你准备启动该栈时，请运行 `omnitron --json stack start sample local`。检查退出码、`data.outcome`，以及 `data.online` 和 `data.total` 计数。部分启动会返回退出码 1。如果连接中断，请先读取当前状态，然后再提交另一次启动。

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

在 Console 中打开该栈的 **Applications** 部分，或在 CLI 状态输出中查看 **Apps** 行。**Process** 和 **Health** 是相互独立的列：处于在线状态的进程可能未能通过领域健康检查。栈健康摘要会指出警告、故障及缺失的观测结果；详情中则会保留对应的应用与节点信息。**Start prerequisites** 会在不启动任何组件的情况下检查配置与制备状态。参见[进程与健康状态读数](./diagnostics.md#process-health-and-start-prerequisites)。

独立部署使用常规的启动工作流。在已纳管的高可用（HA）集群上，运维人员在恢复之前停止的安装实例时，可以[恢复其已验证的发布版本](#resume-installed-applications)。

## 确认的堆栈停止 {#confirmed-stack-stops}

在 Console 中，可在堆栈卡片或其详情页上选择 **Review stop…**（审查停止）。查看者也可以通过 `omnitron --json stack stop <project> <stack> --dry-run` 获取相同的只读清单。每一行都会标识节点、运行时注册信息、应用以及容器。不可用的所属者或缺失的源绑定会连同原因一并显示，并阻止确认操作。打开或关闭审查页面不会改变自动恢复策略，也不会创建停止操作。

选择停止 **应用与基础设施**（默认），还是 **仅停止应用** 并保留堆栈的容器。对于后者，请在审查和执行阶段均加上 `--keep-infrastructure`：

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

运维人员可以在 Console 中确认已审查的清单。对于自动化流程，可将返回的 `data.digest` 通过 `--review <digest>` 传递给同一条命令。准备冷态运行时切换的本地管理员还可以传入 `--for-runtime <artifact>`（保留冷态基础设施并保持备份）以及 `--backup-window-minutes <1-60>`（默认为 `15`）。摘要会同时绑定所选模式以及应用/资源清单。更改模式、进程代次（generation）、分配或资源列表都需要重新进行审查。非零退出状态码和空摘要意味着无法验证完整影响。在遇到不确定的网络中断后，可使用 `omnitron stack status <project> <stack>` 检查通用、本地或 `--keep-infrastructure` 停止状态（查看 `stopOperation`）。对于远程**完全**停止（未指定 `--keep-infrastructure`），请使用 `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>` 确认状态；对于已注册接收端上选定的不可变发布版本，请使用 `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` 确认启动（参见 [CLI](./cli.md#recover-a-lost-reply)）。

`omnitron stack stop <project> <stack>` 会**在发送任何停止指令之前，在每个参与节点上**准备一份经过所有权校验的计划。每个节点都会在其私有 SQLite 日志中记录操作标识、当前应用代次以及不可变的 Docker 容器 ID。计划在执行前十分钟过期。准备阶段不会停止应用，也不会移除容器。

一旦准入通过，控制器会持久化禁用堆栈的自动恢复。进程所属者在终止任何进程之前会持久化一个独立的执行隔离栅栏（execution fence）。该隔离栅栏还会拒绝监听器重启、扩缩容以及自动恢复启动。只有在前一次停止得到确认后，显式执行新的堆栈启动才可以清除该栅栏。

在默认模式下，应用会在其所属基础设施之前终止。在优雅移除容器之前，系统会排空基础设施协调任务以及已准入的置备任务。Docker 卷会被保留。若进程退出失败，则会阻止该节点上的基础设施移除操作。

使用 `--keep-infrastructure` 时，应用终止及其执行隔离栅栏的行为保持一致，但现有容器、基础设施所有权和远程目标清单均会保留，所选发布版本也保持不变。两种模式下都会禁用应用的自动恢复：保留容器并不会让应用在后端或所属者重启后重新启用。维护完成后，请显式执行堆栈启动。因此，已停止的应用堆栈仍可能拥有正在运行的基础设施；请分别检查 `stack runtime` 和基础设施诊断信息。其他堆栈与节点 RPC 连接仍保持可用。

节点只有在确认进程终止、RPC 服务已撤回以及所请求的基础设施结果达成后，才会返回持久化回执：完全停止对应容器已不存在，而仅停止应用则对应相同的已保留容器 ID。如果保留容器清单发生变化，该操作将保持未确认状态。使用同一操作标识重试会协调其回执；旧回执无法确认后续的应用代次。超时或连接丢失均保持**未确认**状态。这并不代表应用已经停止，也不会触发按裸应用名、端口或目录强制终止进程的回退逻辑。

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

响应中包含 `stopOperation`：其标识、阶段、已提交意图、各节点结果及诊断原因。Console 使用相同的持久化状态，包括在页面或后端重新加载之后。失败的停止操作会保留协调所需的资源；在开始新的部署前请先将其完成。每次用户发起的停止操作都会在审计日志中记录成功或失败状态。

### 恢复已安装的应用 {#resume-installed-applications}

在运维人员确认签名停止后，当选控制器可以在原节点上恢复相同的已安装应用。在 Console 中选择 **Resume installed apps**（恢复已安装的应用），或运行：

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

每个节点仍必须绑定到源堆栈，并保留已停止的进程代次与经过校验的发布产物。该停止操作必须能够识别每个节点的精确操作且未移除任何容器。放置位置变更、缺失所属者能力、缺少节点操作 ID 的旧回执或安装缺失都会阻止恢复。请审查一次新的停止操作以替换旧回执。当应用需要不同的发布版本或配置时，请使用部署流程。

进程所属者会在经过校验的启动时绑定应用代次、启动配置、清单、归档文件以及安装目录树。仅凭后端升级无法为旧所属者重建这些凭据。经典 Node 应用必须在 30 秒内通过 IPC 确认就绪状态（例如 `process.send?.("ready")`）。

准备阶段会在首次启动前检查每个节点。每个所属者按依赖顺序恢复其应用。节点只有在观察到所有应用均已在线后才会确认成功。结果中会标识操作、各个节点、观测到的应用、时间以及失败原因。若确认应答丢失，则会触发读取节点的持久化回执。控制器会在遇到第一个不确定目标时停止下发。对于部分成功或未确认的结果，CLI 会返回非零退出码。

断开连接后，可使用堆栈状态查询查看持久化的 `resumeOperation`。单次观测结果描述的是该时刻的应用状态。如需了解当前健康状况，请检查堆栈的实时放置状态与应用诊断信息。部分启动后，请检查受影响的节点，随后在下次尝试恢复前审查并完成一次新的停止操作。恢复操作会保留此前已禁用的自动启动策略。

### 现有分配与上线推进 {#existing-allocations-and-rollout}

生成的节点配置带有 `managedOrigin: { project, stack }` 和 `infrastructureOwnership: 'controller'`。源堆栈负责基础设施的置备与迁移；生成的本地分配使用显式解析后的连接，并在不额外创建另一套基础设施堆栈的情况下启动应用。参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。远程控制器停止以及对该生成本地堆栈的直接停止均使用同一套源绑定协议（包括其基础设施）。发布操作会保留该绑定关系，并拒绝覆盖属于其他堆栈的分配。现有的未绑定分配需要经过显式且基于凭据校验的迁移；新控制器绝不会仅凭项目名称猜测所有权。缺少此协议的旧所属者和节点必须先完成升级，才能使用确认式远程停止。对于仅停止应用的操作，接收端必须在其清单/计划和回执中显式确认 `keepInfrastructure: true`。忽略该字段的旧版接收端会在准备阶段（即在任何节点停止之前）被拒绝；控制器绝不会静默替换为完全停止。这是一项启用前提条件，而非自动兼容模式。

旧版 `project/deployed/app` 命名空间仍支持在单个节点上为每个项目运行一个源堆栈。同一节点上的并发源堆栈需要使用 [G09](./release-readiness.md) 中的规范分配模型；在此期间发生冲突的请求会被拒绝。部署目标会在远程任务开始前被持久化记录。停止操作会将该日志与当前声明合并，并在控制器重启后保留已移除的目标；只有在收到全部回执且日志修订版本匹配后，相关履约义务才会被清除。即使声明从远程变更为本地，也不会抹除远程义务。在该日志机制存在之前完成的部署需要经过审计的初始清单；不可用的历史来源仍会作为明确缺口保留。每个参与节点上的 Docker 清单都必须可读；不可用的 Docker 守护进程不会被视为空清单。对于 Linux 用户管理器主机上的远程堆栈，`omnitron stack maintenance --user-hold` 会严格锁定到该堆栈所选的远程发布版本及已注册接收端（参见 [Linux 系统交付](./cluster.md#linux-system-delivery)）；而在控制器默认私有存储中已确认的远程部署，会在两次替换均确认后自动淘汰未被引用的过时应用归档文件，同时保留回滚能力（参见[确认后归档淘汰](./releases.md#post-confirmation-archive-retirement)）。在分配迁移和集群验收通过之前，这些边界将持续保持完整生命周期门禁的开启状态。
