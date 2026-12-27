---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、查看审查所授权的内容，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单个可执行文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移无需运行守护进程即可执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本支持的选项。本页内容对应 [API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布包中版本更新的控制器。

## 检查正在运行的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的节点名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的内容 | 查看位置 |
| --- | --- |
| 是哪份代码发出的请求？ | 即使是远程请求，CLI 版本也属于正在执行该命令的机器。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包与 Git 提交。后端交接可能会使其他角色停留在较早的构建版本上。 |
| 观测数据是否最新？ | 在解读进程状态之前，请检查 **Owner RPC**、观测数据的时效以及所有者纪元（owner epoch）。 |
| 为什么正在运行的应用没有 PID？ | 一个组可以包含多个进程。请调宽终端并查看缩进的进程行，以获取其名称、状态和 PID。短横线表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 确认健康状态与发布版本。在线进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本号或子进程信息。请将 `not reported` 视为缺失依据。如需自动化处理，请执行 `omnitron --json remote status edge` 并检查返回的角色及应用代次（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此生成器仅用于拼接只读命令。输入的名称仅保留在您的浏览器中。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取快照，然后等待同一组进程出现两次健康的观测结果。请将 `reports` 和 `dev` 替换为您的项目和栈。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能有替换进程上线。CLI 会检查每个进程的代次（generation）、PID 和重启次数，以及发布、启动和基础设施依据。若进程身份发生变化，则会重新开始一对新的观测；超时不会对栈产生任何改动。

如果缺少前置条件，请在决定启动前先[检查计划变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。您也可以[在 Console 中查看同一作用域](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量 | 效果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 输出机器可读的 JSON；禁用加载动画和样式 |
| `--version` | 打印 CLI 版本 |
| `--help` | 查看各命令帮助 |

支持 `--json` 的命令会在标准输出（stdout）返回一条 `{ "ok": true, "data": ... }` 结果；错误则会通过标准错误（stderr）输出 `{ "ok": false, "error": ... }`。机器输出是一种显式的动作契约。不支持该标志的命令会**在加载或执行动作之前**拒绝它，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 和 `outcome: "not-started"` 退出；它们不会先执行操作再对输出格式报错。这同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

若已声明支持 JSON 的命令在返回时未输出结果，则会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：请在重试前检查状态。有限命令（finite commands）会在退出前校验其输出并排空 stdout 和 stderr，从而确保大型日志导出在通过管道传递给其他进程时保持完整。请同时检查 JSON 结果和退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| --- | --- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **后端安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **控制器构建** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **拓扑** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **应用生命周期** | `start`, `stop`, `restart`, `reload` |
| **信息查询** | `list`（别名 `ls`）, `status`, `config`, `init` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **扩缩容** | `scale` |
| **诊断** | `doctor`, `inspect`, `exec`, `env` |
| **数据库模式** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程节点** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **机群** | `fleet status`, `fleet health`, `fleet metrics`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **部署** | `deploy app`, `deploy build`, `rollback` |
| **基础设施** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **流水线** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **备份** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问控制** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式将引导依赖声明捕获到私有 SQLite 中。该操作需要管理员（admin）权限，使用受限的独立读取进程，并在保留上一次成功元数据的同时返回每个应用的失败信息。图读取权限对查看者（viewer）保持可用。请在重新构建应用或依赖项后执行刷新；使用 `project topology` 或 `topology show` 检查源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 读取独立所属本地栈的已就绪候选版本的声明。管理员可以在上一发布版本运行期间捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 读取已配置、期望和实际观测到的部署分布。`export` 写入可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行校验；`apply <project> <stack> <plan-id>` 接受该目标配置。接受操作不会更改可执行配置或运行迁移。请参阅[拓扑审查、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择前缀，`down --steps N` 回滚后缀。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装（standalone installation）。对于集群控制器的模式变更，请使用经过审查的后端模式工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行。`backend upgrade <sealed-dist> --check` 会验证候选制品和回滚制品；不带 `--check` 时，它仅替换常驻模式下的后端。`backend abort <checkpoint>` 用于在退役前取消准备操作；`backend recover <checkpoint>` 会拒绝抢占无关的活跃后端，在启动选择发布被中断时，它可以协调已验证的继任后端。当公共后端 API 不可用时，传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）可对中断的激活进行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。对于托管的 macOS 用户安装，如果其恢复的准备源发布了就绪证书后因 `unconfirmed` 挂起而退出，请运行 `omnitron --json backend recover --certified-source --check` 检查已认证记录，并运行 `omnitron --json backend recover --certified-source --review <sha256>` 授权同版本继续执行，且不要将其与检查点参数或其他恢复标志组合使用。将 `--review` 与位置检查点参数同时传入会被拒绝，以防止检查操作意外触发恢复执行。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中而不激活它。`omnitron backend installation --json` 用于报告其启动选择和未完成的激活状态。`omnitron backend select <sha256>` 仅在后端和执行所有者均已停止时才可选择已安装的发行版。正在运行的安装实例应使用 `backend upgrade`；它会在就绪后提交选择并保留回滚制品。稳定的启动器路径为 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随所选定的 CLI，同时保留独立的管理引导程序用于恢复。如果先前的更新导致启动器停留在旧版本，请使用当前 CLI 运行 `omnitron backend launcher --json`。这会验证选定的已安装运行时，并在安装锁保护下以原子方式刷新启动器。该操作不会选择不同的后端，也不会重启服务或应用，并且会拒绝存在未完成激活的情况。常规的帮助和版本查询调用会读取私有选择记录，而无需重复完整的后端制品准入校验；后端的启动与切换仍会验证完整的封装运行时。

在计划所有者重启之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

该结果会指明当前版本、拟选版本以及迁移范围。您可以在应用在线时运行此检查。在后端和所有者停止后，选择操作会在安装锁下重复执行这些检查。禁用集群协调的独立受管工作节点会在两个发行版中比较其完整的 SQLite 迁移注册表。控制器、已注册工作节点以及没有明确受管角色的安装实例则会同时比较两个注册表。工作节点迁移发生变化时，需要单独进行数据转换。冷选择检查通过并不代表具备实时所有者兼容性；请使用 `backend upgrade --check` 来做此判断。

热后端审查要求控制器和守护进程启用 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审查的控制器、配置摘要以及精确的备份尝试记录。应用阶段仅能通过其日志修订版本取消这些归属的备份尝试。候选版本在旧版本退役前仍会验证冻结的检查点；审查本身不会发布恢复证书。未知的结果以及新的备份尝试会阻塞切换过程。独立的升级命令会在该次执行中重新进行准入校验；单独的 `--check` 仅用于检查，而非持久性的批准。集群（Fleet）与 `local-sync` 计划则会在多次调用之间保留其已审查的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime>` 会记录一份私有的切换计划。`omnitron backend guardian apply <plan>` 会应用或恢复执行该计划，同时保留执行所有者和应用进程。原有的后端发行版将在更新后的守护进程下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过明确审查的兼容新增项保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁下应用或恢复执行该计划。回滚之后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将同一套已应用的扩展绑定到修正后的候选版本，并核对原始运行时与精确的数据库历史。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 要求在其两个封装发行版之间执行升级或回滚时必须使用该精确的已应用计划。旧版桥接、已变更的定义、外部数据库以及本地节点模式转换均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在主库扩展已应用后执行冷选择。它会检查已发布的私有回执、原始封装发行版、实际数据库以及完整的迁移历史。后续的候选版本必须具备与计划目标完全一致的主库和节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际选择仍然需要后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审查，当存在其他未解决的操作时可能会拒绝执行。

执行 `backend upgrade --check` 时请使用候选版本的 CLI。它会在排空（drain）或委派前检查所有者声明的生命周期契约；若所有者不兼容，则需要执行有计划的所有者切换。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 执行所有者崩溃后的恢复 {#recover-after-an-execution-owner-crash}

所有者非正常退出可能会使应用进程继续存活。新的所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一次系统启动周期内的非正常退出回执。在停止存活的应用之前，请保留崩溃证据并准备针对具体节点的排空与回滚方案。

在使用 launchd 的 macOS 或使用 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔的列表形式提供所有记录在案的崩溃前应用、工作节点及后代进程 PID，包括非 Node 进程。该计划会绑定进程生命周期、主机启动记录、已配置的服务、控制器日志以及非正常所有者退出回执。Linux 还会记录配置的 cgroup；macOS 则会记录 launchd 域、原生启动会话、观测到的后代进程及其保留的进程组。该命令仅写入私有的计划/封装记录；它不会打开 SQLite、停止服务或向应用发送信号。已变更或旧版的未封装计划都需要重新准备。

在经过单独批准的排空操作之后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧所有者身份均已终止、两个已配置的服务均已停止、观测到的所有权组为空、所有记录的生命周期均已结束，并且内核中不再存在执行套接字。未知或不完整的观测结果，或者发生变更的配置、日志、启动会话或计划都会拒绝恢复。只有经证实陈旧的所有者套接字才可以被移除。原始的非正常退出回执会被归档保存；绝不会将其篡改为声称正常关闭。

在 macOS 上，此项证明涵盖所提供的身份、观测到的后代进程以及保留的进程组。普通 launchd 用户环境没有与 cgroup 等效的隔离容器机制：对于已经脱离并重新挂载父进程、且从未记录在该队列中的进程，无法可靠地将其发现。请将独立记录的后代进程也纳入其中并审计排空过程；切勿将进程名搜索结果为空当作证明依据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 启动屏障使用 `kern.bootsessionuuid`，并与进程生命周期检查共用。在同一内核持续运行期间，历史上的 `kern.boottime` 文本可能会发生漂移；时间戳变化绝不能证明发生过重启。即使文本内容不同，脏的旧版回执仍需要显式协调。新计划会绑定当前的 UUID，同时保留完整的原始回执及其哈希值。基于启动时间文本的旧计划必须重新准备。真正干净的旧版回执仍具备正常启动的资格。在对应 PID 仍存活期间，旧版或格式错误的日志写入器身份会保持未确认状态；诊断信息会说明该不确定性，只有在确认原生进程已终止后才能继续恢复。

兼容的替代所有者会在启动应用前，在内核锁保护下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助程序退出后，Node 会继续持有该已加锁的文件描述符；进程终止时会自动释放该锁，而无需删除锁文件或信任陈旧的 PID。持久化的消费记录还会在最终确认发布失败时防止重放。这些私有记录用于防止意外竞态和恢复中断；它们并非针对具有相同文件系统 UID 的其他进程的防篡改认证。

启动失败后需要准备新的计划并收集新的原生证据。不具备此恢复契约的旧版运行时，只有在替代版本完成一次真正正常的关闭后才能恢复。在再次发生所有者崩溃后，切勿承诺无条件的旧二进制回滚。目前未实现孤儿进程的自动接管。

请参阅[前置要求、首次切换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生制品校验。`omnitron runtime update` 负责对本地监管、Console 以及已记录的栈进行经审核的切换。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下校验封装文件、链接、可执行权限位与主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装经过校验的候选版本，并记录当前安装、栈选择、基础设施和恢复计划 |
| `omnitron runtime update apply <digest>` | 复检并一次性应用该精确 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要时还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、启动或重放操作的情况下接受已完整观测到的提供服务的候选版本 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入，或在进程切换后恢复并检查先前的安装 |

要在本地更新期间查看进度，请运行 `omnitron runtime update status`。即使守护进程已停止或候选版本不可用，Agent 也可以使用 `omnitron --json runtime update status --journal` 读取回执。`receipt.phaseEnteredAt` 会记录更新器首次进入每个阶段的时间。如需获取经过校验的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录中运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新前，请先审核返回的作用域、就绪条件与恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行切换，并可能重启所列出的应用。响应中断后，请检查 `pnpm exec xec update local-sync --status`，切勿重复执行结果不确定的操作。如果候选版本已经在提供经审核状态的服务，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。恢复操作使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须仅限当前用户私有。对于相同的提交和原生 Node 构建器，Xec 会复用已校验的运行时；检出目录发生变化时则需要重新准备。在开发检出目录中，它还会发现对应精确提交、平台、架构和 Node 版本的已完成本地发布构建。相关字节会在使用前于本地完成校验，无需再次构建、复制归档或发起 CI 请求。若所选制品无效，校验将直接失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：**主机准备阶段会保留已校验目标的进程本地文件系统证明。复用时会检查每个条目的标识、权限、所有权和变更时间，而无需重新读取相同内容。文件、链接或清单的变更会使该证明失效；即使恢复旧字节也无法使其重新生效。新进程或独立副本会各自独立执行校验。序列化路径和 SHA-256 绝不构成跳过校验的授权。

打包时最多可同时复制四个独立包。安装时最多可同时刷盘 16 个常规文件，随后在子项完成后再刷盘目录。每个阶段都会等待已准入的 I/O 完成后再返回失败，且安装仅在校验与持久化均成功后才会发布。这些并发上限可减少串行工作，同时不会改变备份、运行状态或回滚准入。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，封装运行时安装完成后，`local-stage` 会立即返回安装回执。`local-sync` 则返回准备好的计划以供审核。临时构建目录会由独立进程回收。检查清理状态时，请保持使用相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其最近一次移除尝试以及任何错误。中断后，运行 `pnpm exec xec update local-cleanup` 以继续执行。工作进程会在移除前检查目录标识与构建锁。在整个清理过程中，已安装的运行时与更新回执始终保持可用。

相对于正在运行的工作而言，准备阶段是只读的。其计划会明确列出应用更新时可能取消的本地归属备份尝试。恢复操作、结果未知的操作以及未确认本地归属的操作仍会阻塞准入，绝不会被视为已成功取消。

在最终校验完成之前，已准备应用的健康状态始终作为验收底线。执行 `apply` 时，若健康状态恶化，会在准入或进程变更前被拒绝；经审核的计划不会被替换为更弱的基线。仅健康状态改善不会改变摘要。其他变更（包括应用代次、配置、角色和基础设施）仍需通过现有检查。这并不会使工作进程轮换与较早的计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留完整的完整性摘要。比较其重启意图时仅排除项目的 `loadedAt` 时间戳，因此重新加载相同的定义不会使计划失效。配置、启动顺序、环境、发布版本选择以及所有者/清单标识仍保持绑定。

最终验收会在统一的 15 分钟期限内观测角色、应用、健康状态、源码监听、保留的启动定义、Console 及原生容器。明确处于挂起状态的启动或就绪观测可在该预算时间内趋于稳定。若意图发生变更或出现外部归属，则会立即拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选版本。此时请检查回执并协调完整的服务状态，或请求恢复；这两种操作都不会重复执行结果不确定的启动。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的预算时间。当子系统提供了挂起观测时，`details.lastObservation` 会标明其阶段、原因以及任何已报告的 PID。离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可标明挂起的 Console 发布。`applications` 观测则可指出正在等待新进程代次的应用。

应用经审核的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建必须与计划匹配。回执会在 `consoleAllocation.target` 中记录分配的开始与完成时间。一旦旧 Console 释放其地址，控制器便会启动同一个容器并通过 HTTP 读取其构建标记。丢失的 Docker 响应会根据已记录的 ID 进行协调。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在原 nginx 容器仍占用 Console 名称与端口时就已完成停止服务。此时更新会报告 `The canonical Console belongs to another allocation`，并暂停应用启动。同一错误在此构建上也可能阻塞恢复操作。在安排操作员辅助恢复前，请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供服务的构建版本。在确立服务身份之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监管关闭后校验是哪个容器持有公共名称。它会在启动所选控制器之前，按完整的 Docker ID 释放经审核的前任容器。如果 Docker 丢失了响应，恢复流程会使用同一淘汰回执观测该 ID。若公共名称处存在不同的容器，则会阻塞该操作。重新检查已就绪的分配会保留其首次就绪的时间。

在准入时，控制器会暂停新备份，并可取消计划中列出的未完成尝试。对于已经完成的尝试，仅作观测而不重放。随后，控制器要求在停止任何进程前先获取新的恢复证书并确认重启意图未发生变化。新的备份尝试或变更的活动修订版本都需要重新审核。提供服务的控制器会为此准入契约通告 `runtimeRestartAdmissionProtocol: 1`。

该暂停状态在后端替换后依然保留：新控制器会在恢复调度和准入备份生效之前读取同一原生更新回执。在持久化 `accepted`、`rolled-back` 或 `aborted` 之后，即使 CLI 响应丢失，已保存的调度也会恢复。在保持暂停期间，单个作用域观测器会在一秒后重新检查回执。它绝不会清除未知的备份声明，也不会重写操作员的调度。`omnitron backup schedules` 会报告该暂停状态；若证据缺失或无效，其 JSON 的 `admission` 字段会包含更新摘要/阶段，或给出 `unconfirmed` 原因。

如果准入在关闭前失败，更新会自行释放暂停并记录 `aborted`；应用会继续运行而不会触发回滚重启。若释放确认丢失，回执中将保留 `draining`。恢复该阶段只会释放同一计划的准入，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动与恢复阻塞项。

回滚后端也必须支持经审核的栈启动，除非每个栈都已具备完全匹配的已保存基础设施保留审核。安装新候选版本并不会为先前的运行时增加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的切换。在该切换完成审核并激活后，再重新准备 `local-sync`。仅限后端的步骤会保留所有者和各应用；随后的本地计划则涵盖它们的重启，并保留已升级的后端用于所有者回滚。有关其作用域和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式校验器可从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact` 或 `inspectRuntimeArtifact`。后者会为已校验的文件系统快照返回一个 `assertUnchanged()` 检查。快照发生变更会使该证明失效；它并非用于执行或激活的持久化授权。

## 追踪部署 {#trace-a-deployment}

打开 **项目 → 部署** 并选择目标栈。将发布 ID 和接收方与你正在跟踪的操作进行匹配。传输完成仅代表已送达，在关闭窗口前请先检查各代次的启动状态和健康状况。

| 阶段 | 命令与凭证 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 会为所选签发方以及固定的项目和框架提交生成一条流水线定义。保存前请先检查其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 用于读取已保存的定义（包含环境变量值），请妥善保管输出结果。使用 `omnitron pipeline status <runId>` 查看某次执行的详情。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 用于验证已注册节点上已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 会使用该物理验证运行记录。随后，`omnitron stack rehearse-migrations <project> <stack> <release>` 会在该私有副本上运行经过审核的应用注册表。 |
| 测试写入后回退 | `omnitron stack plan-recovery <project> <stack> <release>` 会生成绑定到回退版本、探测提交和 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 用于报告目标是否接受该发布版本。在停止任何服务前，请先检查其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行记录。对账机制会读取回执——仅凭响应丢失本身，无法判断接收方是否已经执行了操作。

- 对于已选定的发布版本，使用 `omnitron stack confirm-start <project> <stack>` **确认运行中的代次**。请提供原始的 `--release`、`--manifest` 摘要以及 `--node-id`。这会检查运行中的应用，而不会额外启动另一个副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与已审核的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览因前置条件失败而跳过的应用。在提供 `--review` 之前，请先核实建议列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段（passive stage），请由具备资质的检查员使用 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令是 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观察记录并核实主机及重启证据。

`omnitron service recover-installation` 用于审查已失效的安装器及其租约。仅在已纳管实例上回收经过审查的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流的一部分，请将其回执随运行记录一并保存。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。会自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项 | 作用 |
| --- | --- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动检测） |
| `-f, --foreground` | 将守护进程附加到终端或监控进程上运行 |
| `--no-infra` | 跳过 Docker 基础设施配置 |
| `--no-watch` | 在整个守护进程范围内禁用文件监听 |
| `--master` | 首次运行：在集群中配置为 master |
| `--slave [host:port]` | 首次运行：配置为 slave；可选指定 master 地址 |
| `--webapp` / `--no-webapp` | 开关控制台 UI 的自动启动 |

前台启动会将控制权交还给守护进程生命周期，而非 CLI 退出处理程序。初始化完成后，进程会继续提供 RPC 服务；Titan 负责其关闭流程。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅地停止所有项目、栈和基础设施容器。

### `omnitron release preflight` {#omnitron-release-preflight}

检查工具可用性、已配置的构建器容量、活动和排队中的任务，以及对共享存储发布的支持情况。在流水线中请使用 `--json`。

### `omnitron release builds` {#omnitron-release-builds}

列出控制器任务，可选择仅限于单个项目。在智能体（agent）或 CI 客户端中请使用 `--json`。

### `omnitron release job` {#omnitron-release-job}

按 ID 读取单个任务。使用 `--follow` 持续观察各个阶段，直到任务进入稳定状态。

### `omnitron release stop-build` {#omnitron-release-stop-build}

取消指定的排队中或执行中的任务。其他项目仍会保留各自的槽位。

### `omnitron stack check-release` {#omnitron-stack-check-release}

检查指定项目、栈和发布 ID 的准入情况。这与控制台部署对话框使用相同的只读方法。被拒绝时退出状态码为非零。

### `omnitron ping` {#omnitron-ping}

探测守护进程是否存活。退出码 `0` 表示正在运行，非零表示已停止。

### `omnitron kill` {#omnitron-kill}

强制终止守护进程。仅在 `down` 无响应时使用。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻模式下，owner 负责保持应用运行，而独立的 guardian 负责监控后端。在耦合模式下，守护进程同时持有应用进程，因此其故障可能会中断应用。操作系统级监控与应用级监控职责分离。

| 命令 | 作用 |
| --- | --- |
| `omnitron service install` | 注册操作系统级监控；常驻模式要求后端和 owner 已处于停止状态 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的 owner/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 独立于所选的 guardian/后端，准备一个已安装的 owner 版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用的 Linux 服务账户发布其经核验的监控记录并保留前序记录。 |
| `omnitron service system-pair <action>` | 主机管理员审查、安装或启动专用的 systemd 服务对。安装和启动需要精确匹配审查记录。 |
| `omnitron service uninstall` | 停止受监控的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在进行监控，以及其报告的状态 |

准备阶段默认将两个角色都设为所选的密封运行时。`--owner-runtime` 通过完整的 SHA-256 选择另一个已安装且经过验证的 owner。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审查的停机之后，使用相同的 owner 哈希、所选后端哈希和服务作用域进行安装。可在停止状态下重复执行 `service install --prepare` 以审查不同的已安装角色。保存的方案必须仍属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境变量会被原样保留，包括当前 shell 中不存在的密钥。无效的保存记录会拒绝准备操作。安装过程会在运行时操作锁下保留严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺失 PID 是不够的。它不会自动停止服务、选择回退版本或升级旧 owner 的能力。仅更新后端时请使用 `backend upgrade`，并保留当前 owner。

| 平台 | 写入内容 |
| --- | --- |
| macOS | 位于 `~/Library/LaunchAgents/dev.omnitron.daemon.plist` 的 LaunchAgent |
| Linux | 位于 `~/.config/systemd/user/omnitron-daemon.service` 的 systemd 用户单元 |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 依然保持原有的语义。优雅的 `omnitron down` 会以状态码 0 退出并保持停止状态；而崩溃或 `SIGKILL` 属于异常退出，将会被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装该服务并不会剥夺你使用 `down` 的能力。

在耦合模式下，监控程序运行的是与 `omnitron up` 所 fork 相同的 `daemon-entry.js`——同一套守护进程代码路径配以两种启动器——并且该入口点持有一个单实例 PID 守卫，因此两者永远不会同时绑定端口。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 起，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源文件未发生变化，修复后的包安装也会重新进行解析。CLI 和 RPC 仅对确认已上线的应用报告成功；在重试之前，请检查失败或正在进行中的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费方工作区 pnpm 钩子与分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并监听其变化；`--stack <name>` 可启用对受监听本地应用的刷新 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经过审查的基础设施上启动已停止的本地工作树并继续监听。添加 `--no-watch` 可仅执行单次运行。 |
| `omnitron sdk status [--stack <name>]` | 验证导入并显示当前激活的源。对于栈，将其 SDK 输出及当前所有者代次与已记录的刷新回执进行比对。支持全局 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在消费方正在提供服务时保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 对照所有者检查已记录的 SDK 启动。省略 `--check` 可确认已获确认的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费方停止的情况下审查当前文件。`--review <digest>` 会接受经过审查的状态，并将较早的不确定尝试保留在历史记录中。 |
| `omnitron sdk registry` | 恢复冻结的仓库源安装 |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节内容和依赖绑定，而不执行重新构建或安装 |

每个命令均接受 `--project-dir <path>`。开发者选择仅作用于本机。
监听器在 `sdk dev` 的前台运行；保存选择不会创建后台监听器。请保持该命令运行，或在退出后恢复运行。

`recover` 要求存在具有已验证文件所有权的保留过渡状态，且源码应用处于停止状态。使用 `--stack` 时，它还会检查指定的本地栈。它会拒绝覆盖在构建或安装中断前未记录所有权的无关修改或输出。恢复操作仅恢复字节内容和绑定；它不会重启应用或认证其就绪状态。在恢复工作前，请检查 `sdk status` 以及经过审查的栈状态。

从 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 产物生成方以及输出摘要。仅当它们与保存的构建检查点匹配时，才会报告为当前有效构建。若源码或依赖发生变更、构建不完整或检查点较旧，则需要运行 `sdk dev` 重新构建；状态检查绝不会安装、构建或重启应用。

SDK 监听使用 Xec Loader 进行文件系统观测。从 Omnitron 0.4.9 起，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要构建。请在 Turbo 中声明构建输入，包括代码生成器和共享配置。不支持或无边界的监听根目录会产生明确的错误。系统能够检测原子保存、合并变更，并在构建完成后处理构建期间所做的编辑。生成的输出和已安装的依赖不会触发重新构建循环。取消操作会关闭监听器并等待当前正在进行的构建稳定结束。
参阅[本地 SDK 开发与仓库源部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*是指包含多个命名栈的单个代码仓库。只需注册一次该仓库；子目录配置会将栈贡献给该所有者。有关组合与安全合并的说明，请参阅[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一次代码仓库 |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源栈；可选的 `--registration` 可保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 在不重启应用的情况下将已导入的源还原为独立注册项 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖与覆盖率警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导配置并报告其基础设施需求 |

别名：`omnitron proj` 的作用与 `omnitron project` 相同。

## 栈管理 {#stack-management}

*栈*（stack）是项目中的命名环境（典型值为 `dev`、`staging`、`prod`）。栈将部署和基础设施限定在项目应用的一个子集内。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的所有栈（可使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack>` | 栈内各个应用的状态 |
| `omnitron stack progress <project> [stack]` | 每个栈、节点和应用的最新远程传输观测结果，包括其操作 ID 和任何发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理员预览或确认[保留容器的观测结果](#revalidate-local)。使应用保持检测时的停止或运行状态。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | 管理员在带有保留容器、处于运行状态的本地工作树栈上，预览或确认[本地网关 Lua 重载](#reload-local-gateway)。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 从已配置的存储中获取缺失的发布版本，检查目标准入并在本地栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>]` | 启动栈。显式指定的发布版本将成为持久化的本地选择，后续启动将复用该版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地栈，并清除其发布版本选择。仅发布版本的栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止中，在各个节点上恢复保留的发布版本。部分完成或未确认的结果将以非零状态码退出。请在 `--json` 输出中查看每个节点的状态。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器并保留卷。添加 `--keep-infrastructure` 可仅停止应用，同时保留容器和所有权。执行时请使用相同的模式和摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停止还会禁用应用自动恢复，并保留所选的发布版本。后端或所有者重启不会再次启动它；请显式使用 `stack start`。两种停止模式共享相同的权限、审核机制、执行围栏和逐节点回执。无法确认保留状态的旧版远程节点会阻止准备阶段，而不会收到破坏性的回退操作。请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 在本地 Docker 重启之后 {#revalidate-local}

如果同一批容器再次恢复健康，但其观测到的代次发生了变化，管理员可以在运行中的后端上审核该证据。这需要一个已注册且拥有自身基础设施的本地栈、保留的分配记录以及现有的保留启动批准。

```bash
omnitron --json stack revalidate sample dev
```

在预览中比对项目、栈、容器 ID 和变更内容。在决定是否确认之前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 批准记录仍然匹配 | `unchanged` | 已保存的启动批准保持为当前有效状态。 |
| 仅原生观测结果不同 | `renew` | Omnitron 使用该观测结果续期批准记录。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统将收到新的观测结果。已保存的启动记录保持不变。 |

如果启动本身需要单独审核，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要进行确认，请将准确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。这会再次检查容器。如果出现替换容器，或所有者、配置、入口绑定发生变更，确认将被阻止。这两个步骤都不会启动应用、预配容器、选择发布版本或运行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在带有保留网关容器、由独立所有者持有且处于运行状态的本地工作树栈上，管理员可以在不停止应用或替换容器的情况下，审核并重载在两个不同的 40 位 Git 提交之间发生变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`）。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件是否与 `--to` 匹配，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（当先前确认的重载仅在等待监控协调时，则返回 `"adopt"`）以及一个 64 位 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一份私有意图回执，发送一次 `HUP` 信号，等待同一主进程下的替换工作进程就绪，并且仅在 `launch` 为 `renew` 时续期已保存的启动批准。如果确认期间 RPC 确认丢失，CLI 将以非零状态码退出并返回 `outcome: "unknown"`，且不会自动重试；在采取下一步操作前，请先检查栈并重新预览。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，在执行前请先检查保留启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审核的停止操作之后，使用返回的摘要来执行该次精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入和原生基础设施证据。它会跳过资源预配、初始化配置、迁移、静态文件上传和环境配置；若出现不匹配，则会拒绝启动。运行时或安装路径的变更可能会使之前的摘要失效，从而需要重新审核。

`stack stop --keep-infrastructure` 会持久化地选择保留策略。普通的启动或自动启动无法在静默状态下将其替换为协调模式。显式的 `--infrastructure reconcile` 是一项单独审核的资源预配、初始化配置和迁移操作。有关职责边界，请参阅[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动之前或更改环境之后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能伴随计划中的创建/下载）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查通过并不证明数据库迁移或应用启动一定成功。该操作不会执行任何预配或迁移。

本地 Docker 检查包括已声明的容器所有权、规格变更、健康状态、镜像与命名卷可用性、绑定挂载以及宿主机端口冲突。远程目标主机的检查仍明确标记为不完整；`infra inspect` 和 `node check` 可提供补充证据。项目配置指的是守护进程当前加载的配置；编辑项目配置文件后请重新加载。

### 将已停止的栈迁移到已审核的节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的构建机器上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取该发布版本和接收方的公共主机配置及单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 证明已安装的私有配置，并在 Linux 接收方上授权短期被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的票据安装已审核的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack>` | 审核已停止栈的发布版本和接收方。将返回的摘要传递给 `--review` 即可记录该放置决策。 |

放置决策用于确定目标位置。启动后请验证运行时健康状况和应用数据。[发布版本生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 控制单个应用的源码观测。使用 `omnitron watch status <app>` 查看其注册状态，使用 `omnitron watch suspend <app>` 在进程运行时暂停观测，并使用 `omnitron watch resume <app> <receipt>` 恢复该注册以响应后续变更。

这些命令接受 `[app]` 参数。如果未指定应用，它们将对**所有**受管应用执行操作。

在 0.4.9 版本中，`start`、`stop` 和 `restart` 使用文本输出。在开始执行操作前，它们会拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。请使用 `omnitron list --json` 获取操作后应用状态的结构化观测结果。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron start [app]` | 通过运行中的守护进程启动指定应用。全局范围的启动还可以拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止所选应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止 + 启动 |
| `omnitron reload [app]` | 逐个子进程地重载指定的受监管应用。经典应用会执行重启。当前的批量命令会触发完整重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限制在单个进程组内。现有应用会使用其已注册的启动定义，即使在项目重载之后也是如此。如果两个栈共享同一个短名称，操作员必须选择完整名称。当缺少已注册句柄时，start 和 restart 会接受来自对应项目和栈的声明。如果指定名称的启动命令无法连接到守护进程，它将报错并退出。使用 `omnitron up` 启动守护进程时，也可以一并启动其配置的栈。使用 `omnitron stop all` 可针对所有受管应用执行停止操作。这些操作需要守护进程处于可响应状态。start 和 stop 在遇到连接失败时会以非零退出码报错。在 0.4.9 版本中，restart 在报告守护进程不可用后仍可能返回退出码 0；请通过实际观测确认应用状态，而不要仅依赖该退出码。如果发送请求后连接断开，请在重试前先查看 `omnitron list`。使用 `omnitron down` 可显式关闭守护进程。

指定名称的 `stop` 仅控制当前进程组；它**不会**在已启用的栈中持久化排除该应用。随后的栈启动或开机恢复可能会再次启动该应用。不要将成功的停止回执视为端口或工作负载标识会为替换实例保持可用的保证。`stack stop` 会为**整个栈**记录持久化的停止意图；当同级应用仍保持活跃时，它不能替代排除单个应用的操作。[作用域所有者契约](./backend-handoff.md#owner-compatibility)提供了底层的围栏机制，但公开的逐应用生命周期接口尚未暴露该保障。

## 信息 {#information}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron list`（别名 `ls`） | 每个应用占一行，随后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时间、Leader、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录写入初始化模板。覆盖现有配置需要确认或显式指定 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与栈配置。 |

使用 Ctrl+C 取消覆盖提示将保留现有配置并以状态码 `130` 退出。非交互式替换需要指定 `--force`。从 Omnitron 0.4.15 开始，`--automation`、`--database` 和 `--service` 可为新的[项目模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请参考[注册指南](./projects.md#bring-an-existing-project)。

**读取 `omnitron list` 的子行。** 每个缩进行都是应用进程拓扑中的一个条目，其中有两列表达了单个数字无法说明的信息。

进程池条目（即声明了 `instances > 1` 的条目）会运行多个进程，该行会打印其中某个进程的 PID，因此它还会打印当前活跃的 worker 数量：`transform (worker) ×2`。当该数量与拓扑声明不一致时，会以黄色显示为 `×1/2`；`doctor` 也会将同一偏差报告为一条诊断发现。

当没有任何机制统计该行的重启次数时，`RST` 会显示为 `-`，而不是 `0`。监督器会为每个子进程维护重启次数，而进程池本身不是监督器子进程，因此对于进程池行来说，如实反映未进行统计才是准确的。如果显示 `0`，会让“从未重启”和“未统计”看起来毫无区别。

`UPTIME` 是该行所打印 PID 对应进程的运行时间，而不是整个应用的运行时间。在一个已运行一周的应用下，如果某个子进程在一小时前重启过，其 `UPTIME` 将显示为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与 Console **System** 相同的有界采集器。命名节点会通过经过认证的网格进行查询。JSON 输出包含目标、采集耗时、完整性以及完整快照。可检查 `snapshot.unanswered` 以了解各个采集器的失败情况。退出码 1 表示读数不可用、已过期或部分缺失，或者主机时钟超前过多。即使如此，JSON 中仍会包含所有成功的测量结果。

栈启动同样会在 JSON 中返回结果。`outcome: "confirmed"` 要求栈处于运行状态、所有报告的应用均在线，且没有缺失的基础设施或节点。部分响应会包含受影响的资源并设置退出码 1。传输超时会导致结果处于未确认状态。在重试请求之前，请先检查栈与部署历史。

## 监控 {#monitoring}

常驻模式使用独立的所有者服务和后端守护服务。关于准备工作、崩溃恢复、系统作用域以及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时跟踪日志。省略 `[app]` 时将读取守护进程自身的日志。

| 选项 | 作用 |
| ---- | ---- |
| `-f, --follow` | 流式输出新增日志条目 |
| `-n, --lines <N>` | 显示最后 N 条日志（默认 `50`） |
| `-l, --level <lvl>` | `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低严重级别。使用 `unknown` 或应用自定义级别进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--node <name-or-id>` | 从一个已注册的远程节点读取复制的记录；从不回退到本地文件 |

在生产环境诊断中请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 通过注册表解析节点名称或唯一 ID 前缀，并使用与 Console 相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 则针对本地机器。JSON 输出会记录来源和节点；空结果并不证明未曾发生过请求。

### `omnitron monit` {#omnitron-monit}

实时 TUI 仪表盘 —— 终端应用，实时显示每个进程的 CPU / RSS / 重启次数。按 `q` 退出。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成复合健康报告。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU / 内存 / 延迟 / RPC 计数器的快照。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用报告的健康状态、声明的就绪状态以及 HTTP/TCP 可用性。进程存活或返回 HTTP 200 均无法覆盖失败的应用检查。不指定应用名称时，将包含所有本地应用以及声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级或不健康状态时，人类可读模式和 JSON 模式都会以状态码 1 退出；JSON 输出会保留各项独立检查及其原因。

### `omnitron discover` {#omnitron-discover}

在已知主机上扫描 Docker + SSH，查找尚未纳入注册表的 Omnitron 托管进程。在将现有节点群迁入时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整正在运行的引导应用中某个已声明进程池的规模。必须提供进程名称；经典应用和单例进程无法调整规模。数量必须是正安全整数。固定进程池接受 1 到其配置的 `maxInstances`（未配置最大值时则为声明的大小）。自动进程池保留其声明的初始大小作为最小值，并使用其配置的最大值；若未配置，则为初始大小的四倍。

此操作仅在重启前更改运行时成员数量，不会重写应用配置；重启后会恢复声明的大小，且自动扩缩容仍保持启用。结果会报告所选进程池的观测数量。对于智能体，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果发出的请求超时或结果未知，请先检查该进程池再重试。

所有者必须声明 `processPoolResize@1`。较旧的所有者会拒绝该请求，且不会更改应用状态。仅更新后端并不会为正在运行的所有者添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面检查，报告问题及其识别证据和修复命令。

它直接读取数据库，而不是通过守护进程查询，因为即使模式（schema）已丢失，守护进程依然可以正常响应 RPC。

**检查范围。** 每条诊断发现的 `id` 都以其所属区域开头，因此下表与输出使用的分类列表完全一致：

| 区域 | 检查内容 |
| ---- | -------- |
| `daemon` | 是否响应、响应速度、近期是否重启，以及是否在聚合指标 |
| `app` | 托管应用及其子进程，以及它们声明的端口与实际响应端口是否一致 |
| `disk` | 实例文件系统上的可用空间，以及 Linux RAID 或 NVMe 健康状态。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其健康状态、公开端口，以及脱离栈的容器 |
| `db` | 可达性、守护进程所需的表、待执行的迁移，以及存在膨胀而非单纯数据量大的表 |
| `build` | 源码新于构建产物、从未构建过的源码，以及版本旧于其当前运行构建的守护进程 |
| `webapp` | 控制台是否正在提供服务，以及其代理是否能连接到守护进程 |
| `logs` | 某条消息主导当日错误、在无单一主导消息的情况下重复刷屏主导错误、日志行被重复存储，以及无限制重试的操作 |
| `alerts` | 已启用但表达式永远不会触发的告警规则 |
| `metrics` | 是否有任何 CPU 或内存读数到达 |
| `project` | 每个已注册项目的配置（直接从文件读取，而非通过守护进程） |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机之外访问 |
| `doctor` | 自身执行失败的检查项，确保任何检查盲区都不会被静默忽略 |

| 选项 | 作用 |
| ---- | ---- |
| `--json` | 机器可读输出（见下文） |

当任意诊断发现的严重级别为 `error` 时，退出码为 `1`，因此它可用作 CI 门禁。

**“未发现问题”的含义。** 无法运行的检查会与已运行且未发现问题的检查分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

不可达的数据库会导致五项检查失效，而无响应的守护进程会导致七项检查失效。如果没有该部分，存在静默检查盲区的结果和完全健康的结果打印出来就会一模一样，从而给运维人员发出完全相反的信号。

在 `--json` 输出中，这一区分体现为两个字段：

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` 表示“未发现任何问题”；`complete` 表示“所有检查项都已执行”。仅读取 `ok` 的门禁无法区分健康的安装环境与未经检查的安装环境。

诊断发现都带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会指明其检查原本可能报告的 `id`，或在检查涉及多个问题时使用 `prefix.*`。

`project.config-unloadable` 值得提前了解：当守护进程遇到无法加载的配置时，会直接拒绝启动，而不是以空应用状态启动，因此这条诊断发现相当于在该项目目录中运行失败的 `omnitron up` 会给出的提示。该检查直接读取文件而不向守护进程查询，因为数小时前加载过配置的守护进程无法得知文件此后是否被编辑过。

### `omnitron inspect <app>` {#omnitron-inspect-app}

针对应用的深度诊断——暴露的服务、内存明细、待处理请求。

| 选项 | 作用 |
| ---- | ---- |
| `--graph` | 渲染实时 DI 依赖图，而非内存/服务信息 |
| `--format <mermaid|dot|json>` | 图形格式（默认 `mermaid`） |
| `--focus <token>` | 将依赖图限制为单个 token 及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在托管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

参数若看起来像 JSON 则按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（合并项目 / 栈 / 单应用覆盖配置之后）。

## 远程守护进程 {#remote-daemons}

对本地节点和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 取消注册 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias>` | 检查运行中的角色、所有者观测状态以及应用进程 |

## 节点群操作 {#fleet-operations}

跨所有远程节点（以及本地守护进程）进行聚合。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron fleet status` | 整个节点群的状态 |
| `omnitron fleet health` | 整个节点群的健康状况 |
| `omnitron fleet metrics` | 整个节点群的聚合指标 |

对于已注册的 Linux 系统，请遵循[交付与切换](./cluster.md#linux-system-delivery)。
关于应用资产，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（Leader 选举） {#cluster-leader-election}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron cluster status` | 已确认的权威状态、原因、租约新鲜度、任期（epoch）以及按接收方隔离的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份主动释放当前租约 |

集群操作要求在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过隐藏回显的终端输入或标准输入（stdin）存储密钥 |
| `omnitron secret set <key> --stdin` | 显式从标准输入读取，适用于自动化场景 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有密钥名称（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除密钥 |

守护进程会将加密信封存储在它的 SQLite 状态存储中；先前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程拥有对密钥库的写入权限。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略密钥值即可在终端中以无回显方式输入，也可以通过标准输入从安全来源传入。输入大小上限为 64 KiB，末尾的单个 LF 或 CRLF 换行符会被移除。空输入以及位置参数与 `--stdin` 来源冲突的情况都会被拒绝。出于兼容性考虑仍保留位置参数传值，但会发出警告，因为 Shell 历史记录和进程参数可能会暴露该值。`secret get` 会直接输出明文密钥值，请仅在确需输出时使用。

请在项目配置中保留密钥引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制会限制哪个应用可以接收该密钥值。切勿将凭据放入源文件、前端打包产物或命令参数中。静态加密并不能免除保护密钥库口令、状态备份及宿主机账号的必要。

远程部署会通过 Xec 的 SSH 标准输入通道发送已解析的配置和迁移环境变量，而不是将凭据嵌入命令参数中。现有的部署租约仍会对这些操作进行围栏隔离（fencing）。节点配置会以私有文件（0600）形式落盘，以便应用能够独立于控制器重启；该宿主机的管理员可以读取这些文件。迁移输出会经过通用的诊断脱敏器处理，但应用自身仍必须避免直接打印密钥值。失败或中断的迁移不会自动重试：请在决定是否重新运行之前先检查其台账。

## 部署 {#deployment}

### 技术栈部署与回滚 {#stack-deployment-and-rollback}

使用 `omnitron stack start <project> <stack> --release <id>` 部署已构建的发布版本。回退到之前的发布版本同样使用该流程，只需传入经过审核的先前版本 ID。准入控制、适用的传输检查和就绪状态检查依然适用。对于本地技术栈，请参阅[固定本地技术栈](./releases.md#pin-a-local-stack)了解准备、受控切换与回滚流程。

`omnitron deploy app` 和 `omnitron rollback` 为保留的拒绝命令：它们会以非零状态码退出，且不会变更任何应用。它们原先的按应用部署路径只能重启当前代码，无法安装指定版本或恢复早期构建产物。相应的 RPC 变更请求也会在修改数据库或进程之前直接拒绝。历史记录中接受策略标签并不意味着支持滚动、蓝绿或金丝雀发布。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用产物，但不进行分发或启动。若要构建包含源码提交、清单和门禁的发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

显示运行中技术栈的 Tor 隐藏服务 onion 地址。这是一个顶级命令，不接受任何选项标志。

## 基础设施 {#infrastructure}

管理根据各个应用的 `omnitronConfig.infrastructure` 配置所创建的容器化基础设施（Postgres / Redis / MinIO / 自定义服务）。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 置备并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前宿主机，或解析已注册的技术栈并显示其本地容器或远程逐节点观测状态。[读取资产清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看单个或全部基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地技术栈的 PostgreSQL 交互式终端，或单次执行 SQL 语句。该命令将返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地技术栈的 Redis 交互式终端，或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--dry-run]` | 在独立生态系统中，将选定的应用解析为包迁移脚本，并按依赖顺序为每个包运行一次迁移。使用 `--dry-run` 可预览将执行的包。若有脚本失败，执行序列将中止并指出对应的应用。 |
| `omnitron infra reset --yes` | 使用现有数据卷重新创建所拥有的容器。 |

直接变更基础设施需要独立（standalone）安装模式。对于声明了具名技术栈的项目，请使用项目和技术栈生命周期来置备或移除容器。已纳管的节点需要通过集群生命周期协议完成准入。直接操作容器时，会在移除前验证所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图。 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或替换其经过审核的修订版本而不覆盖并发编辑 |
| `omnitron pipeline run <id> [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output]` | 查看步骤、重试次数、状态以及可选的保留输出 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据传递，而非源码替换。失败、已取消或中断的运行会使状态查询命令返回非零退出码。有关定义、限制和恢复行为，请参阅 [Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不带参数时备份本地置备的所有堆栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个堆栈的洋葱（onion）身份 |
| `omnitron backup full` | 遍历此主机上的堆栈数据库、已声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、堆栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的来源位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all` 数据库或 `full` 轮次设置定时任务 |
| `omnitron backup schedules` | 显示已配置的定时任务、最新结果和下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时任务 |

要从周期性的 `all` 或 `full` 轮次中省略某个本地数据库，请在拥有其定时任务的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标识仅可用于手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每次轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

资源备份请使用显式的项目和堆栈名称。在应用写入方停止期间保留的基础设施仍然可寻址。守护进程会验证容器所有权并使用其不可变 ID。归档索引会记录项目、堆栈和存储桶；恢复操作会拒绝不可用的来源，而不会转而选择其他堆栈。缺少来源元数据的旧版归档要求本地必须有且仅有一个符合条件的目标。旧版对象归档指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复操作需要管理员权限。CLI 与 Console 客户端共享 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标，包括未声明的存储桶清单以及失败项。它覆盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自堆栈中声明的 `buckets`。显式制品捕获可以指定同一已置备服务上的其他存储桶。

对象内容通过共享备份流水线以有界并发方式进行流式传输。每次操作都拥有私有的凭据目录；凭据不会出现在主机命令参数中。仅在传输与归档校验完成后才会发布快照。复制期间发生的清单变更、不受支持的对象名称以及在可移植文件系统上发生冲突的名称都会导致显式失败。

这些对象归档仅保留当前的字节内容，不保留 S3 版本历史、策略、对象元数据或标签。完整轮次并非跨服务的原子快照。当需要应用级一致性时，请先静默写入方。恢复操作会覆盖已归档的键，保持其他键不变，且要求目标存储桶已存在。如果恢复过程被中断，请先协调目标状态再恢复写入方。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一的截止时间。默认的数据库传输预算为每次转储或恢复 30 分钟。请在各个守护进程上进行配置，详见[数据库备份策略](./configuration.md#database-backup-policy)。目标文件采用独占方式创建，绝不会覆盖已有文件。在确认发布成功之前，文件内容及其所在目录都会先进行同步。如果无法确认发布或索引是否完成，系统会保留完整的目标文件，并在错误中指明该文件及不确定状态。在重复该操作之前，请先检查该路径及备份索引。

仅在 SQLite 索引持久确认相同的身份标识与元数据之后，才会删除历史 `.meta.json` 记录。出现数据库错误、记录冲突或文件删除失败时，会保留源文件以便后续重试。这用于保护索引，但并不验证归档是否能够恢复其应用数据。

请求失败、部分捕获以及空捕获轮次都会返回非零的 CLI 退出状态码。恢复和定时任务变更操作需要明确的成功确认。读取命令能够区分缺失诊断数据与空索引的情况，并且在没有任何备份或定时任务时仍会显示未覆盖的堆栈。此前失败的定时轮次在原本成功的状态查询中仍会以警告形式保留显示。

`omnitron backup schedules` 会在定时任务及其最近结果旁报告生效的数据库传输预算；`--json` 会返回相同的诊断数据。预算超时属于失败操作，绝不会视为成功的部分备份。PostgreSQL 恢复会忽略个人 `psql` 启动文件，并在遇到第一个 SQL 错误时停止。SQL 错误和超时都不会回滚已应用到目标库的语句：恢复操作并非单个事务。在决定重新恢复或采用其他恢复方式之前，请保持写入方处于停止状态并检查目标库。

本地 Docker 客户端退出并不能证明其容器内命令已经停止。流水线会报告未解决的清理状态，而不会声称进程已终止。数据库预算适用于该守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档有各自独立的限制。目前尚未实现按数据库单独覆盖预算以及已验证的容器内 exec 终止机制。

### 检查并协调单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。**这些命令公开了现有的 `OmnitronBackups` 操作契约。它们与控制器使用相同的回执，不存在独立的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份和恢复尝试。传入完整 UUID 时，它会读取该次尝试的信息，包括其终态历史记录。检查操作为只读操作。取消和协调操作需要管理员权限，并且必须提供所检查到的确切修订版本。过时的修订版本会直接失败，而不会自动获取新版本并重试该操作。

`reconcile` 会观察同一执行过程，绝不会重复执行转储或恢复。`cancel` 会请求所有者停止该次尝试并等待其有界确认。成功的协调可能返回一个 **failed**（失败）状态的备份：这表示已确认其执行停止，而非已创建归档。未完成或未知结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用声明。这两个命令都不会提升不完整的归档，也不会在容器创建未获确认时凭空生成容器 ID。

在使用 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已结束；`unknown` 回执则表示已超过截止时间，且执行状态仍需协调。操作 UUID 会将该回执关联到包含传输阶段和归档字节数的守护进程诊断信息。在更早的构建版本中，如果回执仅报告 `BACKUP_FAILED`，请查找对应的定时轮次或守护进程错误日志。

### 审核未知状态备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。**当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 允许发起新的备份，而无需声明旧备份已成功、失败或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份验证的操作者、原因、时间戳以及审核的修订版本。其状态仍保持为 `unknown`；既不存在完成证明，也不存在经认证的归档。现有归档及未解决的暂存文件保持不变。旧的操作 ID 无法再次运行。**新的**备份 ID 可以声明占用该数据库，但在原生协调确认旧执行已停止或不存在之前，对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍拥有该次尝试或正在准备运行时交接时，会拒绝审核请求。`backup operations` 会继续显示已审核的未知状态尝试。

零退出状态码仅确认该审核已提交。若响应被中断，请检查原始回执，而不要使用较新的修订版本重复提交决策。取消和协调操作仍保留各自的结果检查。

对于早于此 RPC 版本的控制器，`--offline` 使用相同的操作日志。它要求所有托管服务都已通过正常生命周期停止，具备所记录所有者的正常关闭状态与原生进程证据，并且所选运行时支持备份审核。该命令本身**不会**停止服务。执行此路径前请提前准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦记录了审核，运行时选择、后端替换和恢复操作都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用发布版本或执行所有者退回到先前的版本，回滚也必须保留兼容的后端。这是一项准入决策，而非对缺失执行回执的修复。

定时任务会在守护进程重启后继续保留；守护进程停机期间不会运行。正在进行的捕获、恢复和定时保留操作会阻塞后端交接。准备阶段会暂停定时任务准入，而中止的交接会重新启用已持久化的定时任务。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作实施了隔离控制。归档删除是异步执行的，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复与删除操作会串行执行；彼此独立的归档则互不影响。仅当文件及其索引条目都已被移除后，删除操作才会返回确认。如果失败，请在重试前检查报告的 ID：文件可能已被删除，而索引仍保留着未完成的清理状态。列出操作绝不会隐式完成该删除。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩部署（Deployment）副本数 |

## 节点（基础设施机器） {#nodes-infrastructure-machines}

注册物理机或虚拟机以进行集群操作和远程部署。与 `remote daemons` 不同，节点是可能运行也可能未运行守护进程的 SSH 目标。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron node list`（别名 `ls`） | 列出已注册节点及最近一次观测到的连通性。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（见下文参数选项） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（若省略参数则检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证的指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从单个已注册的 Worker 排队并验证一次[标记测试事件](./observability.md#alert-drill)。需要管理员权限。 |

在集群自动化中使用 `omnitron --json node list`。每个节点包含完整 ID、端点、运行时、标签以及最近一次状态。状态为 null 表示控制器尚未获取到观测结果。同一命令也适用于旧版控制器。

对于 SSH 密钥认证，节点注册表会保存文件路径引用或加密后的私钥。读取或编辑节点时，内联密钥会显示为 **Keep stored key**（保留已存储密钥）。更改节点的主机、端口或 SSH 账户时，需要显式选择凭据。现有的内联密钥会在启动期间迁移至保管库（vault）。如果保管库不可用，系统会保留原始凭据以便恢复，控制器也会报告待处理的迁移任务。

除非指定了 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、指标值和规范化标签，将保留的源端样本与 PostgreSQL 进行比对。匹配的样本会被复用；缺失的样本则通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才会接受确认凭证。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，可接受范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源端行以及一个 `continuation` 对象。使用 `--after`、`--through` 和 `--epoch` 分别恢复其中的 `after`、`through` 和 `epoch` 字段。确认失败后，请使用相同游标重试。重复执行已完成的修复操作不会产生新的样本。

源端必须支持对账协议。没有未验证条目的旧版节点会作为空操作（no-op）响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经过审核的维护 Worker；该命令不会静默执行 SSH 代码。参见[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 参数选项 {#omnitron-node-add-flags}

| 参数选项 | 必填 | 默认值 |
| ---- | ---- | ------- |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隐藏的终端提示符，或从管道读取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码提示符：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消操作且不修改节点。管道输入会读取至 EOF；末尾的一个 LF/CRLF 会被移除，而空格会被保留。输入上限为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式更改，否则提供的密钥属于节点已注册的认证方式。因此，现有基于密钥认证的节点在接收密钥口令时，无需重复指定 `--ssh-auth key`。

## Webapp（控制台 UI） {#webapp-console-ui}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自启动；`-f, --force` 显式替换属于当前实例的容器 |
| `omnitron webapp stop` | 停止当前实例的 Console 并禁用自启动 |
| `omnitron webapp status` | 读取容器状态及已发布的访问地址 |
| `omnitron webapp open` | 打开 Console，必要时临时启动它而不改变自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供统一的 Console 生命周期管理。启动操作会使用正在提供服务的守护进程的本地管理员套接字及其配置的端口和发布策略。状态查询与停止操作会独立检查 Docker，因此后端故障不会妨碍停止其 Console。处于活动状态且已审核的运行时更新会保留 Console 变更权限，直到其回执到达终态。这些本地生命周期操作使用原生 macOS/Linux 文件锁。

以上五个命令均支持全局 `--json` 选项。构建输出包含 `distPath` 和 `durationMs`；构建器的子进程输出会被捕获。启动命令会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止命令会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可供更新的已保存守护进程配置。打开命令会等待系统浏览器启动器，并报告 `browserOpened` 以及是否先启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败且可能已产生部分变更）和 `"applied"`（Console 操作已完成，但后续步骤如打开系统浏览器失败）。`"applied"` 结果不会触发回滚。重试前请先执行 `omnitron --json webapp status` 检查状态。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 查看知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 测试针对知识库的查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般性失败（RPC 错误、配置错误等） |
| `2`  | 无法连接守护进程 |
| `3`  | 鉴权失败 |

结合 `--json` 输出，这足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 通过管道传给 jq，用于任何可脚本化的检查。
- **`omnitron logs my-app -f --grep error`** — 针对高频匹配模式进行窄范围实时跟踪。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数使用了带引号的 JSON 字符串。
- **`up` 之前先执行 `omnitron status`** — 检查当前已在运行的服务，可避免意外重复启动。
- 在智能体工作流中使用 **`omnitron --json`** — 切勿解析带样式的终端输出；其格式并不稳定。

## 发布 {#releases}

`omnitron release` 根据项目和运行时提交构建并验证制品。有关构建、认证（attestation）、制品库传输和保留策略命令，参见[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可查看当前协议栈状态、节点可达性以及应用数量及其最近记录的部署情况。`--json` 会携带相同的证据信息。退出码 `2` 表示返回结果不完整，包括未上报当前发布版本标识的情况；切勿将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器制品与审计历史，并不代表这些制品当前正在运行。

`omnitron release status <project> --inspect-installed` 会增加对每个协议栈保留的归档文件、引导程序（bootstrap）以及上报的框架构建版本的显式只读检查。它不会重启应用或更改其启动证据。归档文件的 SHA-256 和字节数用于识别每个匹配的目录发布版本；任何修改、歧义匹配以及不可用的节点后端都会保持可见。JSON 输出将这些结果保存在 `installed` 字段中，与已验证的启动回执和审计历史分开。引导程序匹配仅是部分校验，不能证明所有已安装或已加载的代码都一致。该操作对只读查看者（viewer）开放，并受节点、归档数量和时间上限约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程协议栈上运行项目的账户工具。`--username` 会创建账户并将生成的密码存入保管库；`--show` 和 `--census` 用于检查账户。`--remove` 需要提供账户 ID。项目负责提供其角色模型和工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置有时限的锁；`off` 释放锁。 |
| `omnitron remote restart <alias> <app>` | 重启已注册远程守护进程上的指定应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入封装好的 Linux 构建版本。完全相同的导入会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批处理计划并启动准入验证（qualification）。`--stage` 分发匹配的目录构建版本。`--apply` 在所有节点通过验证后提交计划。`--wait` 跟踪等待验证或激活完成。使用 `--request-id <uuid>` 实现幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动已审核的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划及每台服务器的执行结果。使用 `--wait` 持续跟踪。 |
| `omnitron fleet rollout reconcile <id>` | 核对当前节点证据以检查不确定的执行结果。 |
| `omnitron fleet upgrade [nodes...]` | 构建 Omnitron 并将其安装到已注册节点上。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。工作区存在未提交改动时需要使用 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保管库密钥且不打印其值。`--bytes` 支持 16–1024，默认为 32；`--encoding` 支持 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保管库键之间复制值且不打印该值。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要指定 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不做修改的前提下检查远程主机服务。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。拒绝访问凭据配置键。 |
| `omnitron audit` | 按最新优先顺序列出控制平面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 过滤。使用 `--before-id <entry-id>` 继续翻页；切勿同时组合这两个游标选项。`--limit` 支持 1–500，默认为 50。 |

账户清理模式由项目自身的工具实现：`--leftovers` 执行盘点（census），`--leftovers rehearse` 在会回滚的事务中预览清理效果，而 `--leftovers apply` 则请求提交清理操作。在执行清理前，请先检查盘点结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示它们的 ID、修订版本和资源。已完成的归档仍然可用。已结束的尝试无需取消；发生变更或新增的活动尝试需要重新审核。自动回滚无权取消在规划之后启动的备份。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 会请求所选节点根据其回执恢复 bundle 激活。请使用由相关操作生成的回执；恢复操作既不是全新发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈来管理主机自有的入口（ingress）。`status` 读取已配置和观测到的代次（generation）；`recover` 恢复中断的发布。由清单驱动的操作会使用预期代次进行“比较并交换”（compare-and-swap）检查，因此陈旧的计划无法覆盖更新的所有者状态。请参阅 `omnitron infra ingress --help` 了解可用操作，并提供属于目标主机和所有者的 JSON 清单。

在受控的维护窗口期间，请保留所有者的域名、TLS 和预留端口，并为每条路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者将保留各自的路由。请保留先前的代次和维护所有者修订版本，以供 `infra ingress restore` 使用。仅在私有就绪检查通过后再开放流量。恢复入口仅更改路由，不会影响应用进程或数据。维护状态在守护进程重启后依然保持，直到执行显式的发布或恢复操作为止。

## Console 访问与交互式 SSH {#console-access-and-interactive-ssh}

`omnitron access` 和 `omnitron terminal` 使用与 Console 相同的服务和策略。

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

有关密码输入、账户分页和原子角色变更的详细信息，请参阅[Console 访问](./access.md)。有关独立验证的主机指纹固定、会话所有权及使用 `Ctrl+]` 断开连接，请参阅[SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对已审核的注册信息进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名注册信息。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自运行中守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，附带延续游标 |
| `omnitron access create` | 创建账户，其密码从隐藏提示符或标准输入读取 |
| `omnitron access role` | 基于比较并交换的角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动的交互式 Shell |
| `omnitron terminal list` | 列出当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭已拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。子命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择归档文件或还原文件夹；`archive-formats --node <source> --to-node <destination>` 用于探测节点对支持的格式。有关参数标志、示例、所有权、限制和恢复方法，请参阅[文件工作区](./files.md)。

栈的 stop/status JSON 输出包含带有逐节点确认状态的持久化 `stopOperation`。丢失的回复视为未确认，CLI 将以失败状态退出，直到每个必需节点都确认停止为止。有关重试、现有分配绑定以及升级先决条件的信息，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的职责
- [守护进程](./daemon.md) — `up` / `down` 的实际作用
- [服务参考](./services-reference.md) — 每条 CLI 命令所针对的 RPC 接口
- [Console](./console.md) — 对应的图形界面（GUI）
