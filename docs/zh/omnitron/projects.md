---
id: "zh/omnitron/projects"
slug: "/zh/docs/omnitron/projects"
title: "项目与栈"
description: "创建或注册 Xec 和 Kysera 项目，执行一次性命令，并在命名环境中监管应用。"
locale: "zh"
canonicalId: "omnitron/projects"
canonicalSha256: "c4dade65c1ca4ebd"
---

# 项目与栈 {#projects-and-stacks}

只需注册一次仓库。项目（project）拥有其应用和内部库；
栈（stack）则为单个命名环境选择应用、基础设施和放置位置（placement）。
`local`、`test`、`stage` 和 `prod` 只是普通的栈名称，而不是独立的项目。
一个栈可以在单台机器上运行，也可以跨越多个节点，混合使用进程、容器
以及显式配置的外部服务。

| 边界 | 拥有 | 不意味着 |
| --- | --- | --- |
| 项目（Project） | 仓库、应用定义、内部库、栈配置 | 单台服务器或单个环境 |
| 栈（Stack） | 应用选择、服务覆盖配置、节点、部署策略 | 新项目或源代码副本 |
| 放置（Placement） | 物理节点上的特定应用/服务 | 整个栈的所有权 |
| 服务连接（Service connection） | 消费方的显式目标地址与凭据 | 部署或停止提供方的权限 |

将共享的内部代码保留在工作区包中。从 [Omnitron 软件包注册表](../getting-started/package-registry.md)
获取独立版本化的库并锁定其版本。开发检出（development checkout）是显式的
本地覆盖，而不是对另一个仓库文件系统的生产依赖。

## 根据工作负载选择项目 {#choose-a-project}

Omnitron 0.4.15 在 **项目 → 创建项目**（Projects → Create project）中为自动化、存储和监管提供了独立选项。选择下方的任务类型以查看对应的 CLI 命令。请在各自的空目录中运行每个示例。

:::tabs{label="选择独立项目"}
:::tab{label="Xec" value="xec"}
使用 Xec 执行按需仓库检查。该起始模板仅有一个运行时依赖 `@xec-sh/core`。

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

该命令会使用 Node 检查生成的程序、打印文件名并退出。请在 `starter-task.js` 中扩展你的检查任务需要执行的工作。
:::
:::tab{label="Kysera" value="kysera"}
当脚本需要存储和检索数据时，请使用 Kysera。SQLite 让你可以在本机上体验完整链路。

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

该命令会在 `starter.sqlite` 中创建 `starter_events`，通过 Kysera 执行器插入一条事件，并按其 ID 读回该事件。对于现有的 PostgreSQL 或 MySQL 数据库，请在创建时选择 `--database postgresql` 或 `--database mysql`，并在运行命令时提供 `PROJECT_OBSERVATIONS_DATABASE_URL`。请使用允许该示例创建表并写入一行数据的数据库。
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
将两者结合用于必须留下持久化结果的任务，例如记录本地检查的结果。

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec 会检查程序并调用数据命令。输出中会包含已保存的事件 ID。每次重新调用都会写入一行数据。清单（manifest）包含 Xec、Kysera 执行器、Kysely 以及 SQLite 驱动。当工作负载需要时，可添加你自己的报告查询和定时计划。
:::
:::

每个示例都会运行直至结束，且不声明任何栈。如果进程需要持续在线，请选择 `--service node` 以使用普通工作进程，或选择 `--service titan` 以使用 Titan 的应用生命周期管理。随后 Omnitron 会声明一个 `dev` 栈并观测该工作进程的就绪状态。你可以将这两种服务选项与相同的自动化和存储选项自由组合。

如需通过控制器操作该任务，请在项目目录中使用 `npm run --silent pipeline` 生成其定义。生成的 README 会引导你完成对该定义的检查、保存、审核和启动。其运行记录和输出会显示在系统工作区的 **流水线（Pipelines）** 下。审核步骤会锁定图（graph）和工作目录。实际执行时会使用运行开始时该目录中存在的源码和依赖项。

[Studio 访谈](./studio.md#try-agent-studio) 提供了一种引导式方式，用于在创建文件前选择相同的功能并预览其效果。

## 引入现有的 Xec 或 Kysera 项目 {#bring-an-existing-project}

在你要管理的仓库或工作区成员目录中，检查检测到的包声明、生成配置，然后注册该目录。

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

预览会读取包清单以及已声明的 npm、Yarn 或 pnpm 工作区成员。写入操作仅添加带有空的 `apps` 和 `stacks` 的 `omnitron.config.ts`。你现有的脚本、依赖项、锁文件和数据库会保持其当前的生命周期不变。如果仓库中已存在配置，请检查该配置并直接进行注册。

## 从单一配置开始 {#start-with-one-configuration}

在根目录的 `omnitron.config.ts` 中定义一次应用，并在其 `stacks` 映射中描述各个环境。
注册根目录，随后在各处使用相同的项目标识：

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

参见[配置](./configuration.md)、[基础设施覆盖](./infrastructure.md#stack-level-overrides)
与[发布准入](./releases.md)。升级（promote）一个发布版本不会创建新的项目。

## 在大型仓库中组合配置 {#compose-configurations-in-a-large-repository}

同一仓库内独立维护的配置目录可以向其所属项目贡献栈。
它仍作为配置源存在，而不是项目菜单中的另一个工作区。
每个源栈在所属项目中都会获得一个显式且唯一的名称：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console 通过 **项目 → 导入栈**（Projects → Import stacks）提供相同的操作。
该目录必须解析到已注册仓库内部；符号链接不能突破此边界。
必须映射所有已配置及用户创建的源栈，出现名称冲突时操作将被拒绝。
该配置属于可执行的项目代码：导入操作属于管理员权限操作。

对已归属于某个已注册项目的目录再次执行 `project add` 将被拒绝，
并提示你改用导入其栈的方式。项目设置中会显示配置源；
导航结构仍保持为 **项目 → 栈**（project → stack）。

## 在不中断应用的情况下合并旧的注册记录 {#consolidate-an-older-registration-without-interrupting-applications}

如果仓库中的某个子目录此前曾注册为 `sample-research`，请显式关联
其现有的运行时标识：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

该操作会原子性地移除独立的目录（catalogue）项目，并将其配置分配给
`sample`。它不会停止、重启或重命名任何进程。自启动设置、密钥（secrets）、
检查点、日志/指标标识以及现有的实验注册记录均会保留其
原有命名空间。CLI 栈操作会将公开名称解析到这些命名空间。
`omnitron logs sample/research/api` 解析到的应用与使用其旧名称时相同。
底层进程诊断信息中仍可能显示保留的运行时名称。

项目级日志和指标包含其拥有的配置源；选择单个栈
则会将范围缩小到该配置源。Console 会在所属项目内部恢复此前已保存的原注册选择。
基础设施映射图同样使用相同的归属关系。

该 RPC 需要 `expectedRevision`；CLI 和 Console 会提供它们读取到的目录版本号（catalogue revision）。
遇到并发变更时，操作会被拒绝而不会覆盖已有变更。配置归属变更
与旧项目记录的移除会在 SQLite 中以 FULL 同步持久性一起提交。
恢复与数据库备份枚举均会包含所有配置源。

若仅需撤销归属变更而不回退较新的历史记录：

```bash
omnitron project configuration detach sample research
```

这会恢复原先的独立注册记录并保留其运行时状态。
切勿为了撤销导入而用旧的完整守护进程数据库覆盖较新的遥测数据。
拥有已导入配置的项目在将其分离（detach）之前无法被移除。

## 跨项目边界复用服务 {#reuse-a-service-across-project-boundaries}

消费方项目不会导入提供方的配置，也不会共享其生命周期。
请使用栈的 `serviceOverrides.external` 声明外部目标地址；通过项目的密钥机制
绑定消费方凭据。提供方仍负责其自身的部署、数据与可用性。停止消费方不得
停止该提供方或删除其数据。请为每个消费方栈使用独立的最小权限凭据，
并明确指定 API/协议版本与兼容性策略。

目前这些连接均为显式端点。外部覆盖配置会禁用该服务的本地
供应（provisioning）；拓扑报告的是配置证据，而非实时流量或健康状态的证明。
跨项目契约发现、自动提供方选择以及感知消费方的发布是未来的控制平面能力，
端点或共享的显示名称并不隐含这些权限。

关于期望放置状态、观测状态与已准入执行之间的区别，
参见[拓扑工作区](./topology.md)和[弹性控制平面契约](./resilient-control-plane.md)。

## 验证独立栈的启动 {#verify-a-standalone-stack-start}

若要在开发检出目录不断变化的同时让本地栈运行在已审核的代码上，
请[准备并选择本地发布版本](./releases.md#pin-a-local-stack)。为每个栈记录
所选版本。其工作目录和持久化数据仍会关联到已注册的项目。
检出路径本身并不能证明处于开发模式：请检查正在运行的应用的
发布标识。关于当前栈级选择边界和 HMR 行为，参见[开发模式与选定发布版本](./releases.md#development-mode-and-a-selected-release)。

在启动本地栈之前，请打开 **栈 → 诊断**（Stacks → Diagnose）或运行
`omnitron stack diagnose sample local`。这项只读检查会显示每个服务的管理方，
以及在应用停止状态下可以验证的前置条件。

准备启动该栈时，运行 `omnitron --json stack start sample local`。
检查退出码、`data.outcome` 以及 `data.online` 和 `data.total` 计数。
部分启动成功会返回退出码 1。如果连接断开，请先读取当前
状态，再提交下一次启动请求。

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

在 Console 中打开该栈的 **应用（Applications）** 部分，或在 CLI 状态输出中查看 **Apps** 行。
**进程（Process）** 和 **健康状态（Health）** 是两列独立指标：在线的进程
可能未通过领域检查。栈健康摘要会标出警告、故障与缺失的观测项；详情中保留了应用和节点信息。
**启动前置条件（Start prerequisites）** 会在不启动任何组件的情况下检查配置和供应状态。
参见[进程与健康状态读数](./diagnostics.md#process-health-and-start-prerequisites)。

独立部署使用常规的启动工作流。在已纳管的高可用（HA）
集群上，运维人员在恢复先前停止的安装实例时，可以
[恢复其已验证的发布版本](#resume-installed-applications)。

## 确认堆栈停止 {#confirmed-stack-stops}

在 Console 中，在堆栈卡片或其详情页上选择 **Review stop…**（审核停止…）。具有查看权限的用户也可以通过 `omnitron --json stack stop <project> <stack> --dry-run` 获取相同的只读清单。每一行都会标识节点、运行时注册信息、应用和容器。不可用的所有者或缺失的源绑定会附带原因显示，并阻止确认操作。打开或关闭审核界面不会更改自动恢复设置，也不会创建停止操作。

您可以选择停止**应用和基础设施**（默认）或**仅停止应用**并保留堆栈的容器。对于后者，请在审核和执行时同时使用 `--keep-infrastructure`：

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

运维人员可以在 Console 中确认已审核的清单。在自动化场景下，可通过 `--review <digest>` 将返回的 `data.digest` 传递给同一命令。准备冷运行时切换的本地管理员还可以传入 `--for-runtime <artifact>`（保留冷基础设施并保留备份）和 `--backup-window-minutes <1-60>`（默认为 `15`）。摘要（digest）会同时绑定所选模式以及应用/资源清单。更改模式、进程代次、分配或资源列表都需要重新审核。非零退出状态码和空摘要意味着无法验证完整影响。在发生不确定的网络中断后，请使用 `omnitron stack confirm-stop` / `stack confirm-start` 检查已确认状态（参见 [CLI](./cli.md#recover-a-lost-reply)）。

`omnitron stack stop <project> <stack>` 会**在发送任何停止指令前，在每个参与节点上**准备一份经过所有权校验的计划。每个节点都会在其私有 SQLite 日志中记录操作标识、当前应用代次以及不可变的 Docker 容器 ID。计划在执行前十分钟过期。准备阶段不会停止应用或移除容器。

准入后，控制器会持久化禁用堆栈自动恢复。进程所有者会在终止任何进程之前持久化一个独立的执行围栏。该围栏还会拒绝监控器（watcher）重启、扩缩容以及自动恢复启动。只有在前一次停止得到确认后，显式执行新的堆栈启动才可以清除该围栏。

在默认模式下，应用会在其基础设施之前终止。在优雅移除容器之前，系统会排空基础设施协调和已准入的置备任务。Docker 卷会被保留。如果进程退出失败，则会阻止在该节点上移除基础设施。

使用 `--keep-infrastructure` 时，应用终止及其执行围栏行为与默认模式相同，但现有容器、基础设施所有权以及远程目标清单将保持不变。所选发布版本不会更改。两种模式下都会禁用应用自动恢复：保留容器并不会在后端或所有者重启后重新启用应用。维护完成后，请显式执行堆栈启动。因此，已停止的应用堆栈可能仍具有正在运行的基础设施；请分别检查 `stack runtime` 和基础设施诊断信息。其他堆栈和节点 RPC 连接仍保持可用。

节点只有在确认进程已终止、RPC 服务已撤回以及所请求的基础设施结果达成后，才会返回持久化回执：完全停止时表现为容器已不存在，仅停止应用时表现为保留的容器 ID 保持不变。如果保留的容器清单发生变化，该操作将保持未确认状态。重试同一个操作标识会协调其回执；旧回执无法确认后续的应用代次。超时或连接丢失会保持为**未确认**状态。这并不意味着应用已经停止，也不会触发按裸应用名称、端口或目录强制终止进程的回退机制。

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

响应中包含 `stopOperation`：其标识、阶段、已提交意图、逐节点结果及诊断原因。Console 使用相同的持久化状态，在页面或后端重新加载后亦是如此。失败的停止操作会保留协调所需的资源；请在开始新部署前完成该停止操作。每次用户发起的停止操作都会在审计跟踪中记录成功或失败。

### 恢复已安装的应用 {#resume-installed-applications}

在运维人员确认已签名的停止操作后，当选的控制器可以在原节点上恢复相同的已安装应用。在 Console 中使用 **Resume installed apps**（恢复已安装的应用），或运行：

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

每个节点必须仍绑定到源堆栈，并保留已停止的进程代次及经过验证的发布产物。该停止操作必须标识每个节点的确切操作，且未移除任何容器。部署位置变更、缺少所有者能力、缺少节点操作 ID 的旧版回执或安装缺失都会阻止恢复。请审核一次新的停止操作以替换旧回执。当应用需要不同的发布版本或配置时，请使用部署流程。

进程所有者在经过验证的启动时会绑定应用代次、启动配置、清单、归档文件以及已安装的目录树。仅升级后端无法为旧版所有者重建此凭证。经典 Node 应用必须在 30 秒内通过 IPC 确认就绪状态（例如 `process.send?.("ready")`）。

准备阶段会在首次启动之前检查每个节点。每个所有者会按依赖顺序恢复其应用。节点只有在观察到所有应用均已上线后才会确认成功。结果会标识操作、各个节点、观察到的应用、时间以及失败原因。确认应答丢失时会触发读取节点的持久化回执。控制器在遇到第一个不确定的目标时会停止分发。对于部分成功或未确认的结果，CLI 会返回非零退出码。

断开连接后，可使用堆栈状态查看持久化的 `resumeOperation`。单次观察描述的是应用在那一时刻的状态。如需了解当前健康状况，请检查堆栈的实时部署位置及应用诊断信息。发生部分启动后，请检查受影响的节点，然后审核并完成一次新的停止操作，再进行下一次恢复尝试。恢复操作会保持先前已禁用的自动启动策略不变。

### 现有分配与推行 {#existing-allocations-and-rollout}

生成的节点配置带有 `managedOrigin: { project, stack }` 和 `infrastructureOwnership: 'controller'`。源堆栈负责置备和迁移；生成的本地分配使用显式解析后的连接来启动应用，而不会凭空创建另一个基础设施堆栈。参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。远程控制器停止以及对该生成本地堆栈的直接停止均使用相同的源绑定协议，包括其基础设施。发布过程会保留该绑定，并拒绝覆盖属于另一个堆栈的分配。现有的未绑定分配需要经过显式的、基于凭证校验的迁移；新控制器绝不会根据项目名称猜测所有权。在启用确认式远程停止之前，必须先升级缺少此协议的旧版所有者和节点。对于仅停止应用的操作，接收方必须在其清单/计划以及回执中显式确认 `keepInfrastructure: true`。忽略该字段的旧版接收方会在准备阶段（任何节点被停止之前）被拒绝；控制器绝不会静默替换为完全停止。这是一项启用前置条件，而非自动兼容模式。

旧版 `project/deployed/app` 命名空间在单个节点上仍仅支持每个项目对应一个源堆栈。在同一节点上并发运行多个源堆栈需要使用 [G09](./release-readiness.md) 中的规范分配模型；在此期间冲突将被拒绝。在远程工作开始前，部署目标会被持久化记录。停止操作会将该日志与当前声明合并，并在控制器重启后保留已移除的目标；只有在收到所有回执且日志修订版本匹配后，才会清除相关义务。即使从远程声明变更为本地声明，也不会抹除远程义务。在此日志机制出现之前进行的部署需要一份经审计的初始清单；不可用的历史源仍会作为显式缺口保留。每个参与节点上的 Docker 清单都必须可读；不可用的 Docker 守护进程不会被解释为空清单。在分配迁移与集群验收通过之前，这些边界将使完整生命周期门禁保持开启状态。
