---
id: "zh/omnitron/projects"
slug: "/zh/docs/omnitron/projects"
title: "项目与栈"
description: "创建或注册 Xec 和 Kysera 项目、运行一次性命令，并在命名环境中监管应用程序。"
locale: "zh"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# 项目与栈 {#projects-and-stacks}

只需注册一次代码仓库。项目拥有其应用程序和内部库；栈则为单个命名环境选择所需的应用程序、基础设施和部署位置。`local`、`test`、`stage` 和 `prod` 只是普通的栈名称，而非独立项目。一个栈可以运行在单台机器上，也可以跨越多个节点，并可混合使用进程、容器以及显式配置的外部服务。

| 边界 | 拥有内容 | 并不意味着 |
| --- | --- | --- |
| 项目 | 代码仓库、应用程序定义、内部库、栈配置 | 单台服务器或单个环境 |
| 栈 | 应用程序选择、服务覆盖配置、节点、部署策略 | 新建项目或源代码副本 |
| 部署位置 | 物理节点上的特定应用程序/服务 | 对整个栈的所有权 |
| 服务连接 | 消费方的显式目标地址与凭据 | 部署或停止提供方的权限 |

将共享的内部代码保留在工作区包中。从 [Omnitron 包注册表](../getting-started/package-registry.md)拉取独立版本化的库并锁定其版本。开发检出是一种显式的本地覆盖，而不是对另一个代码仓库文件系统的生产级依赖。

## 根据工作负载选择项目 {#choose-a-project}

Omnitron 0.4.15 在 **项目 → 创建项目** 中为自动化、存储和进程监管提供了相互独立的选项。在下方选择一个任务以查看对应的 CLI 命令。请在各自独立的空目录中运行每个示例。

:::tabs{label="选择独立项目"}
:::tab{label="Xec" value="xec"}
使用 Xec 进行按需代码仓库检查。该起始模板仅包含一个运行时依赖项：`@xec-sh/core`。

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

该命令会使用 Node 检查生成的程序，打印文件名后退出。你可以扩展 `starter-task.js` 以实现检查所需执行的工作。
:::
:::tab{label="Kysera" value="kysera"}
当脚本需要存储和检索数据时，请使用 Kysera。借助 SQLite，你可以在本机直接体验完整流程。

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

该命令会在 `starter.sqlite` 中创建 `starter_events` 表，通过 Kysera 执行器插入一条事件，并按其 ID 读回。对于现有的 PostgreSQL 或 MySQL 数据库，请在创建时选择 `--database postgresql` 或 `--database mysql`，并在运行命令时提供 `PROJECT_OBSERVATIONS_DATABASE_URL`。请使用允许该示例创建表并写入一行数据的数据库。
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
当任务需要留下持久化结果（例如记录本地检查的结果）时，可将两者结合使用。

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec 会检查程序并调用数据命令。输出中包含已保存的事件 ID，每次新调用都会写入一行数据。清单中包含 Xec、Kysera 执行器、Kysely 以及 SQLite 驱动。当工作负载需要时，可按需添加报告查询和定时调度。
:::
:::

每个示例都会运行至结束，且不声明任何栈。如果进程需要保持长期在线，请选择 `--service node` 以使用普通工作进程，或选择 `--service titan` 以接入 Titan 的应用生命周期管理。随后 Omnitron 会声明一个 `dev` 栈并观测工作进程的就绪状态。你可以将任意一种服务与上述相同的自动化和存储选项组合使用。

若要通过控制器操作该任务，请在项目目录中使用 `npm run --silent pipeline` 生成其定义。生成的 README 会引导你完成对该定义的检查、保存、审核和启动。其运行记录和输出会显示在系统工作区的 **流水线（Pipelines）** 下。审核步骤会固定流水线拓扑图和工作目录；实际执行时则会使用运行开始时该目录中存在的源码和依赖项。

[Studio 交互向导](./studio.md#try-agent-studio)提供了一种引导式方式，让你在创建文件前选择相同的能力并预览其效果。

## 引入现有的 Xec 或 Kysera 项目 {#bring-an-existing-project}

在你要管理的代码仓库或工作区成员目录中，检查检测到的包声明、生成配置，然后注册该目录。

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

预览会读取包清单以及已声明的 npm、Yarn 或 pnpm 工作区成员。写入操作仅会添加包含空 `apps` 和 `stacks` 的 `omnitron.config.ts`。你现有的脚本、依赖项、锁文件和数据库都会保留各自当前的生命周期。如果仓库中已经存在配置文件，请检查后直接进行注册。

## 从单一配置开始 {#start-with-one-configuration}

在根目录的 `omnitron.config.ts` 中一次性定义好应用程序，并在其 `stacks` 映射中描述各个环境。注册根目录后，即可在所有地方使用同一个项目标识：

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

请参阅[配置](./configuration.md)、[基础设施覆盖](./infrastructure.md#stack-level-overrides)以及[发布准入](./releases.md)。提升发布版本不会创建另一个项目。

## 在大型仓库中组合配置 {#compose-configurations-in-a-large-repository}

同一代码仓库中独立维护的配置目录可以向其所属项目贡献栈。它仍然只是配置来源，而不会在项目菜单中成为另一个工作区。每个源栈在所属项目中都会获得一个显式且唯一的名称：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console 通过 **项目 → 导入栈** 提供相同的操作。该目录必须解析到已注册代码仓库内部；符号链接不能越出该边界。导入时需映射所有已配置及用户创建的源栈，名称冲突将被拒绝。由于配置属于可执行的项目代码，导入配置属于管理员操作。

如果某个目录已归属某个已注册项目，再次对其执行 `project add` 将被拒绝，并提示你改为导入其栈。项目设置中会显示各个配置来源；导航层级仍然保持 **项目 → 栈**。

## 在不中断应用程序的情况下整合旧的注册项 {#consolidate-an-older-registration-without-interrupting-applications}

如果仓库中的某个子目录此前曾注册为 `sample-research`，请显式关联其现有的运行时标识：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

该操作会以原子方式移除原先独立的目录项目，并将其配置分配给 `sample`。它不会停止、重启或重命名任何进程。自启动设置、密钥、检查点、日志/指标标识以及现有的实验注册项都会保留各自原有的命名空间。CLI 栈操作会将公开名称解析到这些命名空间。`omnitron logs sample/research/api` 会解析到与原名称相同的应用程序。底层进程诊断信息仍可能显示保留下来的运行时名称。

项目范围的日志和指标包含其拥有的所有配置来源；选择单个栈时，视图会收敛到该配置来源。Console 会在所属项目内部恢复原先注册项已保存的选择状态。基础设施视图也采用相同的归属关系。

该 RPC 调用需要传入 `expectedRevision`；CLI 和 Console 会提供它们读取到的目录版本号。若发生并发修改，系统会拒绝该操作而非直接覆盖。配置归属变更与旧项目记录的删除会在 SQLite 中以 FULL 同步持久性一并提交。恢复与数据库备份枚举都会涵盖每一个配置来源。

若只想撤销归属变更而不回退更新的历史记录：

```bash
omnitron project configuration detach sample research
```

此操作会恢复原有的独立注册项并保留其运行时状态。请勿为了撤销导入而用旧的完整守护进程数据库覆盖较新的遥测数据。拥有已导入配置的所属项目在解除关联这些配置前无法被移除。

## 跨项目边界复用服务 {#reuse-a-service-across-project-boundaries}

消费方项目不会导入提供方的配置，也不共享其生命周期。请使用栈的 `serviceOverrides.external` 声明外部目标地址，并通过项目的密钥管理功能绑定消费方凭据。提供方仍对其自身的部署、数据和可用性负责。停止消费方绝不能停止提供方或删除其数据。请为每个消费方栈使用独立且遵循最小权限原则的凭据，并明确指定 API/协议版本与兼容性策略。

目前，这些连接都是显式端点。外部覆盖配置会禁用该服务的本地置备；拓扑视图报告的是配置层面的依据，而非实时流量或健康状态的证明。跨项目契约发现、自动提供方选择以及感知消费方的渐进发布属于未来的控制平面能力，并不是由端点或共享显示名称所隐含的权限。

关于期望部署位置、观测状态与已准入执行之间的区别，请参阅[拓扑工作区](./topology.md)和[弹性控制平面契约](./resilient-control-plane.md)。

## 验证独立栈的启动 {#verify-a-standalone-stack-start}

若要在开发者检出代码变动的同时让本地栈继续运行经过审核的代码，请[准备并选择一个本地发布版本](./releases.md#pin-a-local-stack)。为每个栈记录所选版本。其工作目录和持久化数据仍会关联到已注册的项目中。检出路径并不能证明处于开发模式：请检查正在运行的应用程序的发布版本标识。有关当前栈级别的选择边界和 HMR 行为，请参阅[开发模式与所选发布版本](./releases.md#development-mode-and-a-selected-release)。

在启动本地栈之前，请打开 **栈 → 诊断** 或运行 `omnitron stack diagnose sample local`。这项只读检查会显示各项服务由谁管理，以及在应用程序停止时可以验证哪些前置条件。

准备启动栈时，请运行 `omnitron --json stack start sample local`。检查退出码、`data.outcome` 以及 `data.online` 和 `data.total` 计数。部分启动会返回退出码 1。如果连接中断，请先读取当前状态，再决定是否再次提交启动请求。

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

在 Console 中打开该栈的 **应用程序（Applications）** 部分，或在 CLI 状态输出中查看 **Apps** 行。**进程（Process）** 与 **健康状态（Health）** 是两个独立的列：在线的进程仍可能未通过业务域检查。栈健康摘要会标明警告、失败和缺失的观测项；详情中则保留了具体的应用程序和节点信息。**启动前置条件（Start prerequisites）** 会在不启动任何服务的情况下检查配置与置备状态。请参阅[进程与健康状态读数](./diagnostics.md#process-health-and-start-prerequisites)。

独立部署使用常规的启动工作流。在已接入的高可用（HA）集群上，运维人员在恢复此前停止的安装时，可以[恢复其已验证的发布版本](#resume-installed-applications)。

## 确认堆栈停止 {#confirmed-stack-stops}

在 Console 中，在堆栈卡片或其详情页面选择 **Review stop…**。查看者也可以使用 `omnitron --json stack stop <project> <stack> --dry-run` 获取相同的只读清单。每一行都会标明节点、运行时注册信息、应用程序和容器。不可用的所有者或缺失的源绑定会附带原因并阻止确认。打开或关闭审核界面不会改变自动恢复设置，也不会创建停止操作。

选择停止**应用程序和基础设施**（默认）或**仅停止应用程序**以保留该堆栈的容器。对于后者，在审核和执行时都需要使用 `--keep-infrastructure`：

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

运维人员可以在 Console 中确认已审核的清单。若用于自动化，可将返回的 `data.digest` 通过 `--review <digest>` 传递给同一命令。准备冷运行时过渡的本地管理员还可以传递 `--for-runtime <artifact>`（保留冷基础设施并保留备份）和 `--backup-window-minutes <1-60>`（默认为 `15`）。该摘要会绑定所选模式以及应用程序/资源清单。更改模式、进程代次、分配或资源列表都需要重新审核。非零退出状态和空摘要表示无法验证完整影响。在发生不确定的网络中断后，使用 `omnitron stack status <project> <stack>` 检查常规、本地或 `--keep-infrastructure` 的停止状态（查看 `stopOperation`）。对于远程**完整**停止（不使用 `--keep-infrastructure`），请使用 `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>` 确认状态；对于已注册接收端上选定的不可变发布版本，请使用 `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` 确认启动（参见 [CLI](./cli.md#recover-a-lost-reply)）。

`omnitron stack stop <project> <stack>` 会在**发送任何停止指令之前，先在每个参与节点上准备经过所有权检查的计划**。每个节点会在其私有 SQLite 日志中记录操作标识、当前应用程序代次以及不可变的 Docker 容器 ID。计划在执行前十分钟内有效，超时即过期。准备阶段不会停止应用程序或移除容器。

一旦获准执行，控制器会持久化禁用堆栈自动恢复。进程所有者在终止任何进程之前，会先持久化一个独立的执行栅栏（execution fence）。该栅栏还会拒绝监视器（watcher）重启、扩缩容以及自动恢复启动。只有在前一次停止得到确认后，显式执行新的堆栈启动才能清除该栅栏。

在默认模式下，应用程序会先于其基础设施终止。基础设施协调和已获准的置备工作会在优雅移除容器之前排空。Docker 卷会被保留。如果进程退出失败，则会阻止该节点上的基础设施移除操作。

使用 `--keep-infrastructure` 时，应用程序终止及其执行栅栏的行为相同，但现有容器、基础设施所有权和远程目标清单均会保留。所选发布版本保持不变。在两种模式下，应用程序自动恢复都会被禁用：保留容器不会在后端或所有者重启后重新启用应用程序。维护完成后，请使用显式的堆栈启动命令。因此，已停止的应用程序堆栈可能仍具有正在运行的基础设施；请分别检查 `stack runtime` 和基础设施诊断信息。其他堆栈和节点 RPC 连接仍保持可用。

节点仅在确认进程终止、RPC 服务已撤回以及请求的基础设施结果达成后才会返回持久化回执：完整停止对应容器不存在，仅停止应用程序则对应保留的容器 ID 保持不变。如果保留的容器清单发生变化，操作将保持未确认状态。重试同一操作标识会核对其回执；旧回执无法确认后续的应用程序代次。超时或连接丢失会保持**未确认**状态。这并不意味着应用程序已经停止，也不会触发按裸应用名称、端口或目录强制终止的回退行为。

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

响应中包含 `stopOperation`：其标识、阶段、已提交意图、按节点划分的结果以及诊断原因。Console 使用相同的持久化状态，即使在页面或后端重新加载后也是如此。失败的停止会保留核对所需的资源；请在启动新的部署之前将其完成。每次用户发起的停止都会在审计追踪中记录成功或失败。

### 恢复已安装的应用程序 {#resume-installed-applications}

在运维人员确认已签名的停止操作后，当选的控制器可以在原始节点上恢复相同的已安装应用程序。请在 Console 中使用 **Resume installed apps** 或运行以下命令：

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

每个节点必须仍绑定到源堆栈，并保留已停止的进程代次和经过验证的发布产物。该停止操作必须明确标识每个节点的确切操作，且未移除任何容器。放置位置变更、所有者能力缺失、缺少节点操作 ID 的旧版回执或安装缺失都会阻止恢复。请重新审核一次新的停止操作以替换旧回执。当应用程序需要不同的发布版本或配置时，请使用部署流程。

进程所有者会在验证启动时绑定应用程序代次、启动配置、清单（manifest）、归档文件以及已安装目录树。仅升级后端无法为旧的所有者重建此证据。经典 Node 应用程序必须在 30 秒内通过 IPC 确认就绪状态（例如 `process.send?.("ready")`）。

准备阶段会在首次启动之前检查每个节点。每个所有者会按依赖顺序恢复其应用程序。节点仅在观察到所有应用程序均已上线后才确认成功。结果会标明操作、各个节点、观察到的应用程序、时间以及失败原因。如果确认应答丢失，则会触发读取节点的持久化回执。控制器会在遇到第一个不确定目标时停止分发。对于部分成功或未确认的结果，CLI 会返回非零退出码。

断开连接后，请使用堆栈状态检查持久化的 `resumeOperation`。观测结果描述的是该瞬间的应用程序状态。要了解当前健康状况，请检查堆栈的实时放置情况和应用程序诊断信息。在部分启动之后，请检查受影响的节点，然后审核并完成一次新的停止操作，再进行下一次恢复尝试。恢复操作会保留此前禁用的自动启动策略。

### 现有分配与发布推进 {#existing-allocations-and-rollout}

生成的节点配置带有 `managedOrigin: { project, stack }` 和 `infrastructureOwnership: 'controller'`。源堆栈拥有置备和迁移控制权；生成的本地分配使用显式解析的连接来启动应用程序，而不会额外虚构另一个基础设施堆栈。参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。远程控制器停止和对该生成本地堆栈的直接停止都使用相同的源绑定协议，包括其基础设施部分。发布操作会保留该绑定，并拒绝覆盖属于另一个堆栈的分配。现有的未绑定分配需要经过显式且基于证据检查的迁移；新控制器绝不会根据项目名称猜测所有权。缺少此协议的旧所有者和节点必须先升级，然后才能使用已确认的远程停止功能。对于仅停止应用程序的操作，接收端必须在其清单/计划和回执中显式确认 `keepInfrastructure: true`。忽略该字段的旧版接收端会在准备阶段（停止任何节点之前）被拒绝；控制器绝不会静默替换为完整停止。这是一项激活先决条件，而不是自动兼容模式。

旧版 `project/deployed/app` 命名空间在单个节点上仍然只支持每个项目一个源堆栈。在同一节点上并发运行多个源堆栈需要 [G09](./release-readiness.md) 中的规范分配模型；在此期间发生冲突将被拒绝。部署目标会在远程工作开始前持久化记录。停止操作会将该日志与当前声明合并，并在控制器重启后保留已移除的目标；只有在收到所有回执且日志修订版本匹配后，才会清除这些义务。即使从远程声明更改为本地声明，也不会抹除远程义务。在此日志机制出现之前进行的部署需要经过审计的初始清单；不可用的历史源将保持为显式的缺口记录。Docker 清单必须在每个参与节点上可读；不可用的 Docker 守护进程不会被解释为空清单。这些边界条件会使完整生命周期门禁保持开启，直到分配迁移和节点群验收通过为止。
