---
id: "zh/omnitron/projects"
slug: "/zh/docs/omnitron/projects"
title: "项目与栈"
description: "创建或注册 Xec 与 Kysera 项目，运行一次性命令，并在命名环境中监督管理应用程序。"
locale: "zh"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# 项目与栈 {#projects-and-stacks}

只需注册一次代码仓库。项目拥有其应用程序和内部库；栈则为某个命名环境选择应用程序、基础设施与部署位置。`local`、`test`、`stage` 和 `prod` 都是普通的栈名称，而不是单独的项目。一个栈可以运行在单台机器上，也可以跨越多个节点，混合使用进程、容器以及显式配置的外部服务。

| 边界 | 拥有 | 不意味着 |
| --- | --- | --- |
| 项目 | 代码仓库、应用程序定义、内部库、栈配置 | 单一服务器或单一环境 |
| 栈 | 应用程序选择、服务覆盖配置、节点、部署策略 | 新项目或源代码副本 |
| 部署位置 | 特定物理节点上的某个应用程序或服务 | 对整个栈的所有权 |
| 服务连接 | 消费方的显式目标地址与凭据 | 部署或停止提供方的权限 |

将共享内部代码保留在工作区包中。从 [Omnitron 包注册表](../getting-started/package-registry.md) 获取独立版本化的库并锁定其版本。开发检出路径是一种显式的本地覆盖，而不是对另一个仓库文件系统的生产依赖。

## 根据工作负载选择项目 {#choose-a-project}

Omnitron 0.4.15 在 **Projects → Create project** 中为自动化、存储和监督管理提供了独立选项。选择下方的任务即可查看对应的 CLI 命令。请在各自的空目录中运行每个示例。

:::tabs{label="选择独立项目"}
:::tab{label="Xec" value="xec"}
使用 Xec 进行按需代码仓库检查。该起始模板仅包含一个运行时依赖 `@xec-sh/core`。

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

该命令会使用 Node 检查生成的程序，打印文件名并退出。请扩展 `starter-task.js`，加入你的检查所需执行的工作。
:::
:::tab{label="Kysera" value="kysera"}
当脚本需要存储和检索数据时，请使用 Kysera。SQLite 可让你在本地机器上完整体验整个路径。

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

该命令会在 `starter.sqlite` 中创建 `starter_events`，通过 Kysera 执行器插入一条事件，并按其 ID 读回该事件。对于现有的 PostgreSQL 或 MySQL 数据库，请在创建时选择 `--database postgresql` 或 `--database mysql`，并在运行命令时提供 `PROJECT_OBSERVATIONS_DATABASE_URL`。请使用允许示例创建表并写入行数据的数据库。
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
将两者结合，用于需要留下持久化结果的任务，例如记录本地检查的结果。

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec 会检查程序并调用数据命令。输出中包含已保存的事件 ID。每次全新调用都会写入一行记录。清单中包含 Xec、Kysera 执行器、Kysely 以及 SQLite 驱动。当工作负载需要时，可添加你的报告查询与调度计划。
:::
:::

每个示例都会运行至完成且不声明任何栈。如果某个进程需要持续在线，请为普通工作进程选择 `--service node`，或为 Titan 的应用程序生命周期选择 `--service titan`。Omnitron 随后会声明一个 `dev` 栈并观测该工作进程的就绪状态。你可以将任一服务与相同的自动化和存储选项组合使用。

若要通过控制器操作该任务，请使用 `npm run --silent pipeline` 在项目目录中生成其定义。生成的 README 会引导你完成对该确切定义的检查、保存、审查和启动。其运行情况和输出会显示在系统工作区的 **Pipelines** 下。审查操作会固定编排图与工作目录。执行时会使用运行开始时该目录中存在的源代码和依赖项。

[Studio 访谈](./studio.md#try-agent-studio) 提供了一种引导式方式，让你在创建文件之前选择相同的能力并检查其效果。

## 引入现有的 Xec 或 Kysera 项目 {#bring-an-existing-project}

在你要管理的代码仓库或工作区成员目录中，检查检测到的包声明，生成配置，然后注册该目录。

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

预览操作会读取包清单以及声明的 npm、Yarn 或 pnpm 工作区成员。写入操作仅会添加包含空 `apps` 和 `stacks` 的 `omnitron.config.ts`。你现有的脚本、依赖项、锁文件和数据库都会保留其当前生命周期。如果代码仓库中已存在配置，请进行审查后直接进入注册步骤。

## 从单一配置起步 {#start-with-one-configuration}

在根目录的 `omnitron.config.ts` 中定义一次应用程序，并在其 `stacks` 映射中描述各个环境。注册根目录，然后在各处使用相同的项目标识：

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

请参阅[配置](./configuration.md)、[基础设施覆盖](./infrastructure.md#stack-level-overrides)和[发布准入](./releases.md)。提升发布版本并不会创建另一个项目。

## 在大型仓库中组合配置 {#compose-configurations-in-a-large-repository}

同一代码仓库内独立维护的配置目录可以向其所属项目贡献栈。它仍然是一个配置来源，而不会成为项目菜单中的另一个工作区。每个源栈在所属项目中都会获得一个显式且唯一的名称：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console 通过 **Projects → Import stacks** 提供相同操作。该目录必须解析到已注册的代码仓库内部；符号链接不能突破该边界。请映射所有已配置及用户创建的源栈。存在名称冲突时操作将被拒绝。配置属于可执行的项目代码：导入配置是一项管理员操作。

对于已被某个已注册项目拥有的目录，再次执行 `project add` 将被拒绝，并提示你改用导入其栈的方式。项目设置会展示配置来源；导航结构仍保持为 **project → stack**。

## 在不中断应用的情况下合并旧的注册记录 {#consolidate-an-older-registration-without-interrupting-applications}

如果某个代码仓库子目录此前被注册为 `sample-research`，请显式关联其现有的运行时标识：

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

这会以原子方式移除单独的目录项项目，并将其配置分配给 `sample`。它不会停止、重启或重命名进程。自动启动设置、密钥、检查点、日志/指标标识以及现有的实验注册记录均保留其原有的命名空间。CLI 栈操作会将公开名称解析为这些命名空间。`omnitron logs sample/research/api` 会解析到与其先前名称相同的应用程序。底层进程诊断信息仍可能显示保留的运行时名称。

项目级的日志和指标包含所拥有的配置来源；选择单个栈则会将其范围缩小到该来源。Console 会在所属项目内恢复此前已保存的旧注册选择。基础设施视图同样使用这一所有权关系。

该 RPC 需要传入 `expectedRevision`；CLI 和 Console 会提供它们所读取的目录修订版本号。若存在并发修改，操作将被拒绝而不会覆盖。配置所有权以及旧项目行的移除会在 SQLite 中以 FULL 同步持久性一并提交。恢复与数据库备份枚举均包含所有配置来源。

若要仅撤销所有权变更而不回退更新的历史记录：

```bash
omnitron project configuration detach sample research
```

这会恢复此前的独立注册并保留其运行时状态。请勿为了撤销导入而用旧的完整守护进程数据库覆盖更新的遥测数据。拥有已导入配置的所有者项目在分离这些配置之前无法被移除。

## 跨项目边界复用服务 {#reuse-a-service-across-project-boundaries}

消费方项目不会导入提供方的配置，也不会共享其生命周期。请使用栈的 `serviceOverrides.external` 声明外部目标地址；并通过项目的密钥设施绑定消费方凭据。提供方仍对其部署、数据和可用性负责。停止消费方不得停止该提供方或删除其数据。请为每个消费方栈使用独立且最小权限的凭据，并附带显式的 API/协议版本与兼容性策略。

目前这些连接均为显式端点。外部覆盖会禁用该服务的本地置备；拓扑仅报告配置证据，而非实时流量或健康状态的证明。跨项目契约发现、自动提供方选择以及感知消费方的发布属于未来的控制平面能力，而不是由端点或共享显示名称所隐含的权限。

关于期望部署位置、观测状态与准入执行之间的区别，请参阅[拓扑工作区](./topology.md)和[弹性控制平面契约](./resilient-control-plane.md)。

## 验证独立栈的启动 {#verify-a-standalone-stack-start}

若要在开发者检出内容变化的同时，让本地栈保持运行经过审查的代码，请[准备并选择本地发布版本](./releases.md#pin-a-local-stack)。为每个栈记录所选版本。其工作目录与持久化数据仍附加在已注册的项目上。检出路径并不能证明处于开发模式：请检查正在运行的应用程序的发布标识。关于当前栈级的选择边界和 HMR 行为，请参阅[开发模式与已选发布版本](./releases.md#development-mode-and-a-selected-release)。

在启动本地栈之前，请打开 **Stacks → Diagnose** 或运行 `omnitron stack diagnose sample local`。这项只读检查会显示每个服务的管理方，以及在应用程序停止时可以验证的前置条件。

当你打算启动该栈时，请运行 `omnitron --json stack start sample local`。检查退出码、`data.outcome` 以及 `data.online` 和 `data.total` 计数。部分启动会返回退出码 1。如果连接断开，请在再次提交启动请求前先读取当前状态。

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

打开 Console 中该栈的 **Applications** 部分，或查看 CLI 状态中的 **Apps** 行。**Process** 和 **Health** 是两个独立的列：在线的进程可能未能通过领域检查。栈健康摘要会标出警告、故障和缺失的观测数据；详细信息中保留了对应的应用程序和节点。**Start prerequisites** 会在不启动任何服务的情况下检查配置与置备情况。请参阅[进程与健康读数](./diagnostics.md#process-health-and-start-prerequisites)。

独立部署使用常规的启动工作流。在已纳管的 HA 集群上，正在恢复此前已停止安装的运维人员可以[恢复其已验证的发布版本](#resume-installed-applications)。

## 经确认的栈停止 {#confirmed-stack-stops}

在 Console 中，在栈卡片或其详情页上选择 **Review stop…**。具有只读权限的查看者也可以通过 `omnitron --json stack stop <project> <stack> --dry-run` 获取相同的只读清单。每一行都会标明节点、运行时注册信息、应用以及容器。不可用的所有者或缺失的源绑定会连同原因一并显示，并阻止确认操作。打开或关闭审查页面不会改变自动恢复设置，也不会创建停止操作。

你可以选择停止**应用和基础设施**（默认方式），或选择**仅停止应用**并保留该栈的容器。若采用后者，请在审查和执行阶段均使用 `--keep-infrastructure`：

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

操作员可以在 Console 中确认审查后的清单。对于自动化流程，请将返回的 `data.digest` 通过 `--review <digest>` 传递给同一命令。该摘要会绑定所选模式以及应用/资源清单。如果更改模式、进程代次、分配或资源列表，都需要重新审查。非零退出状态码和空摘要（null digest）意味着无法验证完整的影响范围。

`omnitron stack stop <project> <stack>` 会在**发送任何停止指令之前，先在每个参与节点上**准备一份经过所有权校验的计划。每个节点都会在其私有 SQLite 日志中记录一个操作标识、当前应用代次以及不可变的 Docker 容器 ID。计划在执行前若超过十分钟未执行将过期。准备阶段不会停止应用或移除容器。

一旦准入通过，控制器会持久化禁用自动栈恢复。进程所有者在终止任何进程之前，会先持久化一个独立的执行屏障（execution fence）。该屏障还会拒绝监视器（watcher）重启、扩缩容以及自动恢复启动。只有在先前的停止操作获得确认后，显式发起的新栈启动才能清除该屏障。

在默认模式下，应用会在其基础设施之前终止。在优雅移除容器之前，系统会排空基础设施协调操作以及已准入的置备任务。Docker 卷会被保留。如果进程退出失败，则会阻止在该节点上移除基础设施。

使用 `--keep-infrastructure` 时，应用终止流程及其执行屏障与默认模式相同，但现有容器、基础设施所有权和远程目标清单均会保留。所选发布版本保持不变。两种模式下都会禁用自动应用恢复：保留容器并不会在后端或所有者重启后重新启用应用。维护完成后，请使用显式的栈启动操作。因此，已停止应用的栈仍可能带有正在运行的基础设施；请分别检查 `stack runtime` 和基础设施诊断信息。其他栈以及节点 RPC 连接仍保持可用。

节点仅在确认进程已终止、RPC 服务已撤回以及所请求的基础设施结果达成后，才会返回持久化回执：完整停止时确认容器已不存在，或仅停止应用时确认保留的容器 ID 保持不变。如果保留的容器清单发生变化，操作将处于未确认状态。使用同一操作标识进行重试会核对其回执；旧回执无法用于确认后续的应用代次。超时或连接丢失时，状态仍为**未确认（unconfirmed）**。这并不意味着应用已经停止，也不会触发按裸应用名、端口或目录强制终止进程的回退操作。

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

响应中包含 `stopOperation`：其标识、阶段、已提交意图、各节点结果以及诊断原因。Console 使用相同的持久化状态，包括在页面或后端重新加载之后。失败的停止操作会保留用于协调所需的资源；请在开始新的部署前先完成该停止操作。每次用户发起的停止都会在审计跟踪中记录成功或失败状态。

### 恢复已安装的应用 {#resume-installed-applications}

在操作员确认已签名的停止操作后，当选的控制器可以在原节点上恢复同一批已安装的应用。请在 Console 中使用 **Resume installed apps**，或运行：

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

每个节点仍须绑定到源栈，并保留已停止的进程代次以及经过验证的发布产物。该停止操作必须明确标识每个节点的确切操作，且未移除任何容器。如果部署位置发生变更、缺失所有者能力、使用不含节点操作 ID 的旧版回执或缺失安装记录，都会阻止恢复。请重新审查并执行一次新的停止操作以替换旧回执。当应用需要不同的发布版本或配置时，请使用部署流程。

进程所有者在通过验证的启动过程中会绑定应用代次、启动配置、清单、归档文件以及已安装目录树。仅升级后端无法为旧版所有者重建这些凭证。经典 Node 应用必须在 30 秒内通过 IPC 确认就绪状态（例如 `process.send?.("ready")`）。

准备阶段会在首次启动之前检查每个节点。每个所有者会按依赖顺序恢复其应用。节点只有在观测到所有应用均已上线后才会确认成功。返回结果会标明操作标识、各个节点、观测到的应用、时间以及失败原因。若确认消息丢失，则会触发读取该节点的持久化回执。控制器在遇到第一个状态不确定的目标时会停止继续下发。对于部分成功或未确认的结果，CLI 会返回非零退出码。

断开连接后，可使用栈状态检查持久化的 `resumeOperation`。某次观测结果仅反映应用在该瞬间的状态。如需了解当前健康状况，请检查栈的实时部署位置及应用诊断信息。发生部分启动后，请先检查受影响的节点，然后审查并完成一次新的停止操作，再进行下一次恢复尝试。恢复操作会保持先前禁用的自动启动策略不变。

### 现有分配与上线推进 {#existing-allocations-and-rollout}

生成的节点配置会携带 `managedOrigin: { project, stack }` 和 `infrastructureOwnership: 'controller'`。源栈负责置备与迁移；生成的本地分配会使用显式解析后的连接并启动应用，而不会凭空创建另一个基础设施栈。请参阅[基础设施所有权](./infrastructure.md#infrastructure-ownership)。无论是远程控制器停止，还是直接停止该生成的本地栈，均使用相同的源绑定协议（包括其基础设施）。发布过程会保留该绑定关系，并拒绝覆盖归属于其他栈的分配。现有的未绑定分配需要经过显式且经过凭证校验的迁移；新的控制器绝不会根据项目名称去猜测所有权。缺少此协议的旧版所有者和节点必须先完成升级，才能使用经确认的远程停止功能。对于仅停止应用的操作，接收方必须在其清单/计划和回执中显式确认 `keepInfrastructure: true`。忽略该字段的旧版接收方会在准备阶段（即任何节点被停止之前）遭到拒绝；控制器绝不会静默将其替换为完整停止。这是一项启用前提条件，而非自动兼容模式。

旧版 `project/deployed/app` 命名空间在单个节点上仍然支持每个项目对应一个源栈。同一节点上的并发源栈需要使用 [G09](./release-readiness.md) 中的规范分配模型；在此期间发生冲突将被拒绝。部署目标会在远程操作开始之前被持久化记录。停止操作会将该日志与当前声明合并，并在控制器重启后保留已移除的目标；只有在收到所有回执且日志修订版本匹配后，相关职责才会被清除。即使从远程声明更改为本地声明，也不会抹除远程职责。在此日志机制出现之前完成的部署需要经过审计的初始清单；不可用的历史来源仍会作为明确缺口保留。每个参与节点上的 Docker 清单都必须可读；不可用的 Docker 守护进程不会被解释为空清单。在分配迁移与集群验收通过之前，这些边界条件会使完整生命周期门禁保持未关闭状态。
