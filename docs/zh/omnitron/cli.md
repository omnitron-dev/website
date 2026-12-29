---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令，查看审核所授权的操作，并定位对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一二进制文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移可在守护进程未运行时执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页遵循[API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布软件包中更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 你想了解的内容 | 查看位置 |
| --- | --- |
| 是哪份代码发出的请求？ | 即使对于远程请求，CLI 版本也属于运行该命令的机器。 |
| 整个节点是否都已更新？ | 比较每个 backend、owner 和 guardian 行中的软件包与 Git 提交。后端交接可能会使其他角色停留在较早的构建版本上。 |
| 观测数据是最新的吗？ | 在解读进程状态之前，先检查 **Owner RPC**、观测数据的时长以及 owner epoch。 |
| 为什么运行中的应用没有 PID？ | 一个分组可以包含多个进程。加宽终端并查看缩进的进程行以获取它们的名称、状态和 PID。短横线表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 进行健康状态和发布版本确认。在线进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失的证据。如需自动化处理，请运行 `omnitron --json remote status edge` 并检查返回的角色和应用程序代次（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题，并输入来自 `omnitron stack list` 的名称。此构建器仅格式化只读命令，名称会保留在你的浏览器本地。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取一个快照，然后等待对同一组进程的两次健康观测。请将 `reports` 和 `dev` 替换为你的项目和栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能会有替换进程上线。CLI 会检查每个进程的代次（generation）、PID 和重启次数，以及发布版本、启动和基础设施证据。一旦身份标识发生变化，就会重新开始一对新的观测。超时不会对该栈做任何改动。

如果缺少前置条件，请在决定启动前先[查看计划中的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。你也可以[在 Console 中查看相同范围](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量 | 作用 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 输出机器可读的 JSON；禁用旋转指示器和样式 |
| `--version` | 打印 CLI 版本 |
| `--help` | 查看各命令的帮助信息 |

支持 `--json` 的命令会在 stdout 上返回一个 `{ "ok": true, "data": ... }` 结果；错误则通过 stderr 返回 `{ "ok": false, "error": ... }`。机器输出是一种显式的操作契约。不支持的命令会在**加载或执行其操作之前**拒绝该标志，退出码为 `2`，错误码为 `JSON_OUTPUT_UNSUPPORTED`，且 `outcome: "not-started"`；它们不会先执行操作再对输出格式报错。此规则同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令以及别名。

声明支持 JSON 的命令如果在返回时未产生结果，将报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：重试前请先检查状态。有限执行（Finite）命令会在退出前校验其输出并排空 stdout 和 stderr，从而确保大型日志导出在通过管道传递给其他进程时保持完整。请同时检查 JSON 结果和退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **后端安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **操作系统监督** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **控制器构建与发布** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓扑** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **应用生命周期与监听** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **信息与系统** | `list`（别名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **扩缩容** | `scale` |
| **诊断** | `doctor`, `inspect`, `exec`, `env` |
| **数据库架构** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **节点群（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口（Ingress）** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问权限与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式地将引导依赖声明捕获到私有 SQLite 中。该操作需要管理员权限，使用受限的独立读取进程，并在返回单个应用失败信息的同时保留上一次成功的元数据。只读查看者（viewer）仍可读取拓扑图。请在重新构建应用或依赖后执行刷新；使用 `project topology` 或 `topology show` 查看源码/捕获时间及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可为独立管理的本地栈读取已准备好的候选发布版本的声明。管理员可以在上一版本运行期间捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 会读取已配置、期望和实际观测到的部署分布（placement）。`export` 用于写入可移植的 JSON；`draft <project> <stack> <file>` 用于保存受修订版本保护的草稿；`plan` 用于校验草稿；`apply <project> <stack> <plan-id>` 用于采纳该目标方案。采纳操作不会修改可执行配置，也不会运行迁移。请参阅[拓扑审核、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览变更，`up --to NAME` 选择前缀范围执行，`down --steps N` 则按后缀步数回滚。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立部署环境（standalone installation）。如需对集群控制器的数据库架构进行变更，请使用经过审核的后端架构工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行。`backend upgrade <sealed-dist> --check` 用于验证候选版本与回滚制品；不带 `--check` 时，它仅替换常驻模式的后端。`backend abort <checkpoint>` 用于在退役前取消准备；`backend recover <checkpoint>` 拒绝抢占无关的在线后端，但当启动选择发布过程被中断时，它可以协调已验证的后继版本。当公共后端 API 不可用时，可传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）对中断的激活状态执行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。对于受管 macOS 用户安装环境，如果已恢复的预处理源发布了就绪证书后在 `unconfirmed` 挂起状态下退出，请运行 `omnitron --json backend recover --certified-source --check` 检查已认证记录，并运行 `omnitron --json backend recover --certified-source --review <sha256>` 授权同版本继续执行，且不要将其与检查点参数或其他恢复标志组合使用。系统会拒绝将 `--review` 与位置检查点参数同时传入，从而防止检查操作意外触发恢复。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中而不激活它。`omnitron backend installation --json` 用于报告其启动选择及未完成的激活状态。`omnitron backend select <sha256>` 仅可在后端和执行所有者均已停止时选择已安装的发行版。运行中的安装环境应使用 `backend upgrade`；它会在就绪后提交选择并保留回滚版本。稳定的启动器路径为 `$OMNITRON_HOME/runtime/bin/omnitron`。

该启动器会跟随所选的 CLI，同时保留独立的管理引导程序用于恢复操作。如果之前的更新使启动器停留在旧版本上，请使用当前 CLI 运行 `omnitron backend launcher --json`。此命令会验证已选定的已安装运行时，并在安装锁的保护下以原子方式刷新启动器。它不会选择其他后端，也不会重启服务或应用，且当存在未完成的激活时会拒绝执行。常规的帮助和版本调用会读取私有选择记录，而无需重复完整的后端制品准入检查；后端的启动与过渡切换仍会验证完整的封装运行时。

在计划重启所有者之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

检查结果会标明当前发行版、拟议发行版以及迁移范围。你可以在应用在线时运行此检查。后端和所有者停止后，选择操作会在安装锁的保护下重复这些检查。对于已禁用集群协调的独立受管工作节点，系统会比较两个发行版中完整的 SQLite 迁移注册表；控制器、已注册工作节点以及尚未证明受管角色的安装环境则会同时比较双方的注册表。变更的工作节点迁移需要执行单独的数据过渡。冷选择检查通过并不代表在线所有者兼容，请使用 `backend upgrade --check` 来做该项判定。

热后端审查要求控制器和守护服务上均具备 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审查的控制器、配置摘要以及精确的备份尝试记录。应用升级时仅可通过日志修订号取消这些归属的备份尝试。候选版本在旧版本退役前仍会验证冻结的检查点；审查本身不会发布恢复证书。未知状态的结果和新增的备份尝试会阻塞过渡切换。独立升级命令会在执行该命令时重新进行准入校验；单独的 `--check` 仅作检查之用，并非持久性批准。集群与本地同步计划则会在多次调用之间保留其经审查的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime>` 会记录一份私有过渡计划。`omnitron backend guardian apply <plan>` 会在保留执行所有者和应用程序进程的同时应用或恢复执行该计划。现有的后端发行版将在更新后的守护服务下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过明确审查的兼容新增项保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁的保护下应用或恢复执行该计划。回滚后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将同一套已应用的扩展绑定到修正后的候选版本，同时校验原始运行时和精确的数据库历史记录。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 要求在其两个封装发行版之间执行升级或回滚时必须使用该精确的已应用计划。旧版桥接、已修改的定义、外部数据库以及本地节点模式过渡均会被拒绝。

**自 Omnitron 0.4.13 起：**`backend select <installed-sha256> --schema-plan <applied-plan>` 允许在主库扩展已应用后执行冷选择。它会检查已发布的私有回执、原始封装发行版、实际数据库以及完整的迁移历史记录。后续候选版本必须拥有与该计划目标完全相同的主库和节点迁移树。此命令仅检查数据库，既不会应用迁移，也不会批准新的扩展；实际的选择操作仍需要后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审查，并在仍有其他操作未解决时拒绝执行。

请使用候选版本的 CLI 执行 `backend upgrade --check`。它会在排空或委派之前检查所有者声明的生命周期契约；如果所有者不兼容，则需要制定计划中的所有者过渡。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 执行所有者崩溃后的恢复 {#recover-after-an-execution-owner-crash}

所有者的异常退出可能会使应用程序进程继续存活。新的所有者无法接管它们的原生进程句柄，而常规启动也会拒绝同一启动周期内的异常退出回执。在停止存活的应用程序之前，请先保留崩溃证据，并准备特定于节点的排空与回滚方案。

在使用 launchd 的 macOS 或使用 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔列表的形式提供所有已记录的崩溃前应用程序、工作进程及后代进程的 PID（包括非 Node 进程）。该计划会绑定进程生命周期、主机启动周期、已配置的服务、控制器日志以及异常所有者回执。Linux 还会记录已配置的 cgroup；macOS 则会记录 launchd 域、原生启动会话、观测到的后代进程及其保留的进程组。该命令仅写入私有计划与封装记录；它不会打开 SQLite、停止服务或向应用程序发送信号。已变更或旧版未封装的计划需要重新准备。

在另行批准的排空操作完成后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧所有者身份已终止、两个已配置的服务均已停止、观测到的所有权组为空、所有已记录的进程生命周期均已结束，且内核中不再存在执行套接字。观测结果未知或不完整，或配置、日志、启动会话或计划发生变更时，均会拒绝恢复。仅可移除经证实已过时的所有者套接字。原始的异常退出回执会被归档保存，绝不会被篡改为声称正常关闭。

在 macOS 上，该证明涵盖所提供的进程身份、观测到的后代进程以及保留的进程组。普通 launchd 用户不具备等效于 cgroup 的隔离约束：对于早已脱离并被重新托管、且从未记录在该进程组群中的进程，系统无法可靠地发现它们。请将独立记录的后代进程纳入列表并对排空过程进行审计；不要将空的进程名搜索结果当作证据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测命令必须全部执行成功。

macOS 的启动隔离屏障使用 `kern.bootsessionuuid`，并与进程生命周期检查共用。当同一内核持续运行时，历史 `kern.boottime` 文本可能会发生漂移；时间戳发生变化绝不能证明系统已重启。即使文本不同，脏的旧版回执仍需执行显式协调。新计划会绑定当前的 UUID，同时保留完整的原始回执及其哈希值。基于启动时间文本的旧计划必须重新准备。真正干净的旧版回执仍然符合正常启动条件。当旧版或格式错误的日志写入器身份对应的 PID 仍然存活时，其状态会保持未确认；诊断信息会说明该不确定性，且仅在原生进程终止得到确认后恢复流程才会继续。

兼容的替换所有者会在启动应用程序之前，在内核锁的保护下一次性消费该确认记录。Linux 使用 `flock`，macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已锁定的文件描述符；当进程终止时系统会自动释放该锁，而无需删除锁文件或依赖过时的 PID。当最终确认发布失败时，持久化的消费记录还会防止重放。这些私有记录用于防范意外的竞态条件以及中断的恢复过程，而非针对具有相同文件系统 UID 的其他进程的防篡改证明。

启动失败需要重新制定计划并收集新的原生证据。不含此恢复契约的旧版运行时，仅可在替换版本完成真正正常的关闭后方可恢复。请勿承诺在再次发生所有者崩溃后可以无条件回滚到旧版二进制文件。系统未实现孤儿进程的自动接管。

请参阅[要求、首次过渡与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生构建产物的校验。`omnitron runtime update` 负责本地监督进程、Console 以及已记录栈的经审核过渡。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下，校验已封装文件、链接、可执行权限位及主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已校验的候选版本，并记录当前安装、栈选择、基础设施及恢复计划 |
| `omnitron runtime update apply <digest>` | 重新检查并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要时还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完全观测到正在提供服务的候选版本，而不停止、启动或重放任何操作 |
| `omnitron runtime update recover <digest>` | 在关闭前释放被中断的准入，或在进程切换后恢复并检查先前的安装 |
| `omnitron runtime update reserve <directory>` | 在构建前于本地清理锁下注册临时构建工作区 |
| `omnitron runtime update discard <directory>` | 在不再需要时释放并移除已注册的临时构建工作区 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update` 期间向 stderr 输出以换行符分隔的进度事件。对于干净的 Omnitron 检出中未发生变更的开发范围，`pnpm exec xec update local-auto --status` 可检查当前回执，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 可通过 `local-sync` 预览或应用下一个符合条件的提交。

如需在本地更新期间查看进度，请运行 `omnitron runtime update status`。即使守护进程已停止或候选版本不可用，代理仍可使用 `omnitron --json runtime update status --journal` 读取回执。`receipt.phaseEnteredAt` 记录了更新器首次进入各个阶段的时间。如需获取已校验的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用之前，请先审核返回的范围、就绪条件与恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行此次切换，并可能重启所列出的应用。若响应被中断，请先检查 `pnpm exec xec update local-sync --status`；切勿重复执行状态不确定的操作。如果候选版本已在提供经审核的状态，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。如需回滚恢复，请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须仅对当前用户私有。对于相同的提交与原生 Node 生成器，Xec 会复用已校验的运行时；如果检出内容发生变化，则需要重新准备。在开发检出中，它还会发现该精确提交、平台、架构和 Node 版本下已完成的本地发布构建。字节内容在使用前会在本地完成校验，无需再次构建、复制归档或发起 CI 请求。若所选构建产物无效，校验将直接失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：**主机准备阶段会保留其已校验目标的进程本地文件系统证明。复用时会检查每个条目的标识、权限、所有权和更改时间，而无需重新读取相同内容。文件、链接或清单的任何变更都会使该证明失效；即使恢复旧字节也无法使其重新生效。新进程或独立副本会各自独立进行校验。仅凭序列化的路径和 SHA-256 绝不构成跳过校验的授权。

打包阶段最多同时复制四个独立包。安装阶段最多同时刷盘 16 个常规文件，随后在其子项之后刷盘目录。每个阶段在返回失败前都会等待其已准入的 I/O 完成，且安装仅在校验与持久化均成功后才会发布。这些上限可在不改变备份、运行态或回滚准入的前提下减少串行工作量。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage` 会在封装后的运行时安装完成后立即返回安装回执。`local-sync` 则返回已准备好的计划以供审核。一个独立进程会回收临时构建目录。检查清理状态时，请保持使用相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其最近一次移除尝试以及所有错误。中断之后，运行 `pnpm exec xec update local-cleanup` 即可恢复清理。工作进程在移除前会检查目录标识和构建锁。在整个清理过程中，已安装的运行时和更新回执始终保持可用。

对于正在运行的任务而言，准备阶段是只读的。其计划会明确列出应用更新时可能取消的本地归属备份尝试。恢复操作、未知结果以及未确认本地归属的操作仍会阻塞准入；它们绝不会被视为成功取消。

已准备应用的健康状态在最终校验之前始终作为验收底线。在执行 `apply` 时，若健康状态变差，会在准入或进程变更前遭到拒绝；已审核的计划不会被替换为更弱的基线。仅健康状态改善会保留原摘要。其他变更（包括应用代次、配置、角色和基础设施）仍需通过现有检查。冷启动基础设施预览会验证保留的项目检出网关代次，并使用带类型的 `issue` 代码（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）标记拒绝原因，从而将不健康或未验证的对等服务与网关本身区分报告。这并不会使工作进程轮换与早期计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照保留其完整的完整性摘要。比较其重启意图时仅排除项目的 `loadedAt` 时间戳，因此重新加载相同的定义不会使计划失效。配置、启动顺序、环境、发布版本选择以及所有者/清单标识仍保持绑定。

最终验收会在统一的 15 分钟截止时间内观测角色、应用、健康状态、源码监听、保留的启动定义、Console 以及原生容器。明确处于等待状态的启动或就绪观测可以在该时间预算内稳定下来。意图变更或外部归属会立即触发拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选版本。请检查回执并协调完整的服务状态，或请求恢复；这两种操作都不会重复执行状态不确定的启动。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告已超时的时间预算。当子系统提供了等待中的观测时，`details.lastObservation` 会标明其阶段、原因及任何已报告的 PID。离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可以标明正在等待中的 Console 发布。`applications` 观测可以指出正在等待新进程代次的应用名称。

应用经审核的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建必须与计划相匹配。回执会在 `consoleAllocation.target` 中记录分配开始和完成的时间。一旦旧 Console 释放其地址，控制器便会启动该同一容器并通过 HTTP 读取其构建戳。丢失的 Docker 响应会根据已记录的 ID 进行对账协调。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在原 nginx 容器仍占用 Console 名称和端口时就已完成服务停止。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用启动。相同的错误也可能在该构建上阻塞恢复流程。在安排运维人员辅助恢复之前，请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供的构建版本。在确立服务身份之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监督的关闭完成后验证哪个容器持有公共名称。在启动选定的控制器之前，它会按完整的 Docker ID 释放经审核的前代容器。如果 Docker 丢失了响应，恢复流程会使用同一淘汰回执来观测该 ID。若公共名称处存在不同的容器，则会阻塞该操作。重新检查已就绪的分配会保留其首次就绪的时间。

在准入时，控制器会暂停新的备份，并可取消计划中列出的未完成尝试。对已经完成的尝试仅进行观测而不会重放。随后，控制器在停止任何进程之前，需要一份新的恢复证书以及未变更的重启意图。新的备份尝试或变更的活动修订版本需要重新审核。正在提供服务的控制器会为此准入契约通告 `runtimeRestartAdmissionProtocol: 1`。

该暂停状态在后端替换期间保持有效：新控制器在恢复调度和准入备份副作用之前，会读取同一份原生更新回执。即使 CLI 响应丢失，已保存的调度也会在 `accepted`、`rolled-back` 或 `aborted` 持久化后恢复。在暂停持有期间，单个作用域内的观测器会在一秒后重新检查回执。它绝不会清除未知的备份声明或改写运维人员的调度。`omnitron backup schedules` 会报告该暂停状态；其 JSON 中的 `admission` 字段包含更新摘要/阶段，若证据缺失或无效，则包含 `unconfirmed` 原因。

如果在关闭前准入失败，更新会释放自身的暂停状态并记录 `aborted`；应用将继续运行，而不会进行回滚重启。释放确认丢失会导致回执中保留 `draining`。恢复该阶段只会释放同一计划的准入，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动和恢复阻塞项。

回滚后端也必须支持经审核的栈启动，除非每个栈都已拥有完全一致的已保存基础设施保留审核。安装新的候选版本并不会为先前的运行时增加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅后端的过渡。在该过渡经过审核并激活后，再重新准备 `local-sync`。仅后端步骤会保留所有者和各个应用；随后的本地计划会涵盖它们的重启，并保留已升级的后端以用于所有者回滚。有关其范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式校验器可从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会为已校验的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数。快照发生变更会使该证明失效；它并非用于执行或激活的持久化授权。

## 追踪部署 {#trace-a-deployment}

打开 **项目 → 部署**（Projects → Deployments）并选择目标技术栈。将发布 ID 与接收方对应到你正在跟进的操作。传输完成仅确认已送达。在关闭窗口前，请检查启动情况以及各代实例的健康状态。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 为选定的签发方以及固定的项目和框架提交生成 Pipeline 定义。保存前请先审阅其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包含环境变量值。请妥善保密该输出。使用 `omnitron pipeline status <runId>` 查看某次执行的状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 验证已注册节点上已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用该物理验证运行。随后，`omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行经过审阅的应用注册表。 |
| 测试写入后回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退发布版、探测提交和 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该发布版。在停止任何服务之前，请先检查其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。对账（reconciliation）会读取回执。仅凭响应缺失，无法判断接收方是否已经执行了操作。

- 对于选定的发布版，使用 `omnitron stack confirm-start <project> <stack>` **确认运行中的代实例**。请提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。请将 `--operation`、`--source-node` 和 `--source-host` 与经过审阅的停止操作匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览在前置条件失败后被跳过的应用程序。请在提供 `--review` 之前核实建议的列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段（passive stage），请配合具备资质的检查器使用 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令为 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观察记录并核实主机及重启证据。

`omnitron service recover-installation` 用于审阅已终止的安装程序及其租约。仅在已注册的实例上退役经过审阅的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流的一部分。请将其回执与该次运行一并保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。会自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项 | 作用 |
| --- | --- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动检测） |
| `-f, --foreground` | 在前台运行守护进程，附加到终端或监控进程 |
| `--no-infra` | 跳过 Docker 基础设施配置 |
| `--no-watch` | 在整个守护进程范围内禁用文件监听 |
| `--master` | 首次运行：配置为集群中的主节点（master） |
| `--slave [host:port]` | 首次运行：配置为从节点（slave）；可选指定主节点地址 |
| `--webapp` / `--no-webapp` | 切换是否自动启动控制台 UI |

前台启动会将控制权交还给守护进程生命周期，而不是 CLI 退出处理程序。进程在初始化后会继续提供 RPC 服务；由 Titan 负责其关闭流程。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并直接返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅停止归属于当前独立安装的每个托管项目、技术栈和基础设施容器。支持全局 `--json` 选项，如果关闭失败或无法连接到守护进程，则返回非零退出码。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具的可用性、已配置的构建器容量、活动和排队中的任务，以及对共享存储发布的支持情况。支持 `--json` 以便用于 CI 或流水线卡点检查。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器的构建任务，可选限定为某个已注册的 `[project]`。支持 `--json` 以便用于代理或 CI 客户端。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建任务，包括其卡点检查、进度和最近一次错误。传入 `--follow` 可持续观察阶段转换直至任务完成或终止；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消单个排队中或正在执行的构建任务，而不会干扰其他项目占用的槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与控制台（Console）部署对话框相同的只读方法，读取本地或远程技术栈的部署准入决策。支持 `--json`，若被拒绝则返回非零退出码。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：审阅在同一所有者（owner）和保留容器上的应用重启 |
| `--prepared <digest>` | 重新检查精确的已准备替换源 |
| `--recovery-release <id>` | 审阅已获准在迁移后模式（schema）上进行写入的回退发布版 |
| `--recovery-run <uuid>` | 该恢复发布版的原生资质验证运行 ID |
| `--recovery-probe <commit>` | 已通过验证的应用恢复探测器的完整 Git 提交哈希 |
| `--first-write` | 检查增补式迁移（additive migration）的受监控应用及首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字（socket）上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json`。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。此操作不会执行优雅的应用流量排空（draining）；操作后请检查正在运行的进程及所有者（owner）回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

将平台进程注册到操作系统中。在常驻模式（resident mode）下，owner 负责保持应用运行，而独立的 guardian 负责监控后端。在耦合模式（coupled mode）下，守护进程同时持有应用进程，因此其故障可能会中断这些应用。操作系统级监控与应用级监控各自承担不同的职责。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron service install` | 注册操作系统监控；常驻模式要求后端和 owner 均已停止 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的 owner/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 与所选 guardian/后端分开，单独准备一个已安装的 owner 版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用的 Linux 服务账户发布其经过校验的监控记录，并保留前序记录。 |
| `omnitron service system-pair <action>` | 主机管理员审阅、安装或启动专用的 systemd 服务对。安装和启动需要与审阅记录完全一致。 |
| `omnitron service uninstall` | 停止受监控的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在进行监控，及其报告的状态 |

准备阶段默认将两个角色都设为所选的封装运行时（sealed runtime）。`--owner-runtime` 通过完整的 SHA-256 哈希值选择另一个已安装且经过验证的 owner。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审阅的关闭操作之后，使用相同的 owner 哈希、所选后端哈希和服务作用域（scope）进行安装。若要在停止状态下审阅不同的已安装角色，可重复执行 `service install --prepare`。保存的计划必须仍然属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境会被完整保留，包括当前 shell 中缺失的密钥。无效的保存记录会导致拒绝准备。安装过程在运行时操作锁下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅凭 PID 缺失不足以证明满足条件。它不会自动停止服务、选择回退版本或升级旧版 owner 的能力。仅更新后端时请使用 `backend upgrade`，该操作会保留当前 owner。

| 平台 | 作用域（`--scope user\|system`） | 写入的文件 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（master 节点默认） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下另含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下另含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下另含 `omnitron-owner.service`） |
| Linux | `system`（slave 节点默认） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下另含 `omnitron-owner.service`） |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 仍保持原有语义。优雅执行的 `omnitron down` 会以退出码 0 退出并保持停止状态；而发生崩溃或收到 `SIGKILL` 时则会异常退出并被自动拉起（在 launchd 上为 `KeepAlive={SuccessfulExit:false}`，在 systemd 上为 `Restart=on-failure`）。安装系统服务并不会剥夺你使用 `down` 停止服务的能力。

在耦合模式下，监控进程运行的是与 `omnitron up` 派生（fork）相同的 `daemon-entry.js`——即一套守护进程代码路径搭配两种启动器——并且该入口点持有单实例 PID 保护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 起，启动或重启源码应用时会在启动前刷新其现有的 esbuild 上下文。即使应用源码文件未发生变化，也会重新解析已修复的包安装。CLI 和 RPC 仅针对已确认在线的应用报告成功；在重试前，请先检查失败或正在进行的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备工作区使用方的 pnpm 钩子与分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并监听变更；`--stack <name>` 支持刷新受监听的本地应用；`--reuse-only <digest>` 直接复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在已审核的基础设施上启动已停止的本地工作树，并继续保持监听。添加 `--no-watch` 可仅运行单次。 |
| `omnitron sdk status [--stack <name>]` | 验证导入并显示当前活动源。对于栈，将其 SDK 输出和当前所有者代际与已记录的刷新回执进行比对。支持全局 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在使用方提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 针对所有者核查已记录的 SDK 启动。省略 `--check` 可确认已获认可的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在使用方停止的情况下审核当前文件。`--review <digest>` 会接受已审核的状态，并将早前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚制品恢复或准备已审核的冻结制品库 SDK 过渡 |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节内容和依赖绑定，不执行重新构建或安装 |

每个命令均接受 `--project-dir <path>`。开发选择仅保存在本机。监听器在 `sdk dev` 的前台运行；保存选择不会创建后台监听器。请保持该命令运行，或在退出后恢复运行。

`recover` 要求存在具有已验证文件所有权且源码应用已停止的保留过渡。配合 `--stack` 使用时，它还会检查指定的本地栈。如果构建或安装中断前未记录某些输出的所有权，或存在无关编辑，该命令将拒绝覆盖。恢复操作仅还原字节内容与绑定关系；它不会重启应用，也不会证明其就绪状态。恢复工作前，请先检查 `sdk status` 及已审核的栈状态。

从 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为最新构建。若源码或依赖发生变更、构建不完整或检查点较旧，则需运行 `sdk dev` 重新构建；状态检查绝不会执行安装、构建或重启应用的操作。

对于运行已确认制品库 SDK 安装的栈，`sdk status --stack` 还会验证由一系列已接受的 `local-sync` 运行时更新所产生的新应用代际（当链接的 `registeredPath` 解析为其物理 `root`，且服务代际、所有者 ID、保留的停止 ID 与清单在 prepare、admit、restore 和 accept 阶段保持一致时，将使用 `runtime update prepare` 附加的只读 `registrySdk` 基线）。`registrySdk` 仅作为 `sdk status --stack` 的基线凭据——它绝不会变更安装回执，也不会授权 SDK 选择、恢复、对账或迁移，且不能由已中止的计划、回滚、普通停止/启动、`preservationRenewal` 或已变更的检出签发。在保留 SDK 期间，进度行最多每 2 秒报告一次已完成的常规文件、符号链接及逻辑 MiB（并在 `verify` 阶段报告一次）。

SDK 监听使用 Xec Loader 观测文件系统。从 Omnitron 0.4.9 起，受监听的目录与共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要构建。请在 Turbo 中声明构建输入，包括代码生成器和共享配置。不受支持或无界的监听根目录将产生显式错误。系统会检测原子保存、合并变更，并在构建完成后处理构建期间所做的编辑。生成的输出与已安装的依赖不会触发重复构建循环。取消操作会关闭监听器，并等待正在进行的构建完成收尾。
参见[本地 SDK 开发与制品库部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*是指包含多个命名栈的单个仓库。只需注册一次该仓库；子目录配置会将栈归并到该所有者下。关于组合与安全合并，请参见[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一次仓库 |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源栈；可选参数 `--registration` 可保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 将已导入的源还原为独立注册，而不重启应用 |
| `omnitron project topology`（可选项目参数，`--stack <name>`） | 已配置的依赖关系与覆盖范围告警；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导配置并报告其基础设施需求 |

别名：`omnitron proj` 与 `omnitron project` 功能相同。

## 栈管理 {#stack-management}

栈（*stack*）是项目中的一个命名环境（典型值：`dev`、`staging`、`prod`）。栈将部署与基础设施的作用域限定为项目应用的一个子集。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的所有栈（使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认 `local`；`-a, --apps` 逗号分隔的应用名称或 `all`，默认 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看栈内各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 查看每个栈、节点和应用的最新远程传输观测结果，包括其操作 ID 及任何发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 在启动前执行只读前置条件检查并显示计划的变更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理员预览或确认[保留容器的观测结果](#revalidate-local)。保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在保留容器、正在运行的本地工作树栈上预览或确认[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后不启动应用的情况下审查本地网关变更。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储中获取缺失的发布版本，检查目标准入条件并在本地或远程栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动栈。显式指定的发布版本将成为持久的本地选择，后续启动将复用该版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地栈并清除其发布版本选择。仅限发布版本的栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止中，在各节点上恢复保留的发布版本。部分成功和未确认的结果会以非零状态码退出。可在 `--json` 输出中查看每个节点的情况。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为是停止应用和容器，同时保留卷。添加 `--keep-infrastructure` 可在停止应用的同时保留容器和所有权。执行时请使用相同的模式和摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护模式停止还会禁用应用自动恢复，并保留所选的发布版本。后端或所有者进程重启不会再次启动该栈；请显式使用 `stack start`。两种停止模式共用相同的权限、审查、执行栅栏及逐节点回执。无法确认保留状态的旧版远程节点会阻止准备工作继续，而不会回退为破坏性操作。请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 在本地 Docker 重启之后 {#revalidate-local}

如果同一批容器已恢复健康状态，但其观测到的代次（generation）发生了变化，管理员可以在运行中的后端上审查相关证据。这需要一个拥有自身基础设施的已注册本地栈、一个保留的分配记录以及现有的保留启动批准。

```bash
omnitron --json stack revalidate sample dev
```

对比预览中的项目、栈、容器 ID 和变更内容。在决定是否确认之前，请先检查 `data.launch`。

| 发生了什么变化？ | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 批准仍然匹配 | `unchanged` | 已保存的启动批准仍然有效。 |
| 仅原生观测结果不同 | `renew` | Omnitron 使用该观测结果续期批准。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统会收到新的观测结果。已保存的启动保持不变。 |

如果启动本身需要单独审查，请使用
`omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要确认，请将准确的 `data.digest` 传递给
`omnitron stack revalidate sample dev --review <digest>`。此操作会再次检查容器。如果存在替换容器，或者所有者、配置或入口绑定发生变更，则会阻止确认。这两个步骤均不会启动应用、置备容器、选择发布版本或执行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在拥有独立所有权、保留了网关容器且正在运行的本地工作树栈上，管理员可以审查并重载在两个不同的 40 位 Git 提交之间发生变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`），而无需停止应用或替换容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览操作会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件是否与 `--to` 匹配，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（或者当先前已确认的重载仅在等待监控协调时返回 `"adopt"`）以及一个 64 位 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一份私有意图回执，发送一次 `HUP` 信号，等待同一主进程下的替换工作进程就绪，并仅在 `launch` 为 `renew` 时续期已保存的启动批准。如果确认期间 RPC 确认响应丢失，CLI 会以非零状态码退出并返回 `outcome: "unknown"`，且不会自动重试；请先检查栈并重新预览，然后再采取其他操作。

对于已禁用的本地栈，请将 `--retained-stop <uuid>` 与当前已完成的 `--keep-infrastructure` 停止操作配合使用（在没有运行中的基础设施监控器时执行的冷网关停止会在 `stack stop --keep-infrastructure --dry-run` 中设置 `coldGateway: true`，并且需要独立的清单确认以及显式的 `--review <digest>`，同时记录 `retainedGatewaySha256`）。`--revalidate` 和 `--retained-stop` 互斥，且 `--retained-stop` 必须是小写的 v4 UUID。请核对每一个保留的容器 ID、启动时间和 Lua 哈希值。添加 `--review <digest>` 时，请保持相同的提交和停止 UUID。预览和确认都会报告 `savedStart: null` 和 `launch: "separate-review-required"`。应用将继续保持停止状态。网关回执并不授权执行 SDK、备份或数据库迁移操作。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留启动计划：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审查的停止操作之后，使用返回的摘要执行该次确切的启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入条件和原生基础设施证据。它会跳过置备、初始化设置、迁移、静态资源上传和环境置备；若出现不匹配，则会拒绝启动。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审查。

`stack stop --keep-infrastructure` 会持久化选择保留策略。普通的启动或自动启动无法静默地将其替换为协调（reconciliation）模式。显式的 `--infrastructure reconcile` 是一项需要单独审查的置备、初始化设置和迁移操作。有关职责边界，请参阅[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动之前或更改环境之后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同一份报告也会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能包含计划中的创建或下载操作）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查通过并不保证数据库迁移或应用启动一定成功。此命令不会执行任何置备或迁移操作。

本地 Docker 检查包括已声明容器的所有权、规格变更、健康状态、镜像与命名卷的可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查目前明确处于不完整状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置指的是守护进程当前加载的配置；在编辑项目配置文件后，请重新加载该配置。

### 将已停止的栈迁移至经过审查的节点 {#move-a-stopped-stack}

| 命令 | 作用说明 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合条件的构建机上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取发布版本和接收方节点的公开主机配置与单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 对已安装的私有配置进行证明，并授权在 Linux 接收方上执行短期被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的凭据安装经过审查的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审查已停止栈的发布版本和接收方。将返回的摘要传递给 `--review` 会记录该放置决策（确认后可通过 `stack confirm-start --journal-run <ids...>` 启动）。 |

放置决策用于确定目标位置。启动后请验证运行时健康状况和应用数据。[发布版本生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态，使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，并使用 `omnitron watch resume <app> <receipt>` 恢复该注册以继续响应后续变更。

这些命令接受一个 `[app]` 参数。如果未指定应用，它们将对**所有**受管应用生效。

`start`、`stop` 和 `restart` 仅输出纯文本，并会在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。请使用 `omnitron list --json` 来结构化查看操作后的应用状态。

| 命令 | 效果 |
| ---- | ---- |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定应用。全局启动也可以拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止选定的应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止后重新启动 |
| `omnitron reload [app]` | 逐个子进程地重载指定的受管应用。经典应用会执行重启。当前的批量命令会触发完整重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限定为单个进程组。已存在的应用会使用其已注册的启动定义，即使在项目重载之后也是如此。如果两个栈共享同一个短名称，操作员必须选择完整名称。当缺少已注册的句柄时，`start` 和 `restart` 会从匹配的项目和栈中读取声明。如果按名称启动时无法连接到守护进程，命令将报错退出。使用 `omnitron up` 启动守护进程时，也可以一并启动其配置的栈。使用 `omnitron stop all` 可操作所有受管应用。这些操作均需要守护进程处于可响应状态。在收到守护进程不可用的提示或连接断开后，切勿盲目重试，务必先使用 `omnitron list --json` 确认实际的应用状态。如需显式关闭守护进程，请使用 `omnitron down`。

按名称执行 `stop` 仅控制当前进程组；它**不会**在已启用的栈中持久化排除该应用。后续的栈启动或开机恢复仍可能再次启动该应用。不要将成功的停止回执视为端口或工作负载标识可供替代实例使用的保证。`stack stop` 为**整个栈**记录持久意图；当同级应用保持活跃时，它不能用于替代排除单个应用的操作。[作用域所有权契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离栅栏，但公开的逐应用生命周期接口尚未暴露该保证。

## 信息查询 {#information}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron list`（别名 `ls`） | 每个应用占一行，随后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、Leader、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态系统配置 |
| `omnitron init [--force]` | 在当前目录写入初始配置。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置，并以状态码 `130` 退出。非交互式替换需要指定 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 和 `--service` 可为新的[项目模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请参阅[注册指南](./projects.md#bring-an-existing-project)。

**理解 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中有两列传达了单个数字无法表达的信息。

进程池条目（即声明了 `instances > 1` 的条目）会运行多个进程，该行会打印其中一个进程的 PID，因此同时也会打印其实时工作进程数：`transform (worker) ×2`。当实际数量偏离拓扑声明时，该数值会以黄色显示为 `×1/2`；`doctor` 也会将同样的偏差报告为一条诊断发现。

当没有任何组件统计该行的重启次数时，`RST` 会显示 `-` 而非 `0`。监管器只为每个子进程维护重启计数，而进程池并非监管器子进程，因此对于进程池行而言，如实反馈就是未进行跟踪。若显示 `0`，则会让“从未重启”和“未计数”看起来毫无区别。

`UPTIME` 是该行所打印 PID 对应进程的运行时长，而不是整个应用的运行时长。如果某个应用已经运行了一周，而其下的一个子进程在一小时前刚重启过，那么该子进程行显示的运行时长就是一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与控制台 **System** 视图相同的有界采集器。指定节点会通过已认证的网格网络进行查询。JSON 输出包含目标节点、采集耗时、完整性以及完整快照。可检查 `snapshot.unanswered` 以了解各个采集器的失败情况。退出码 `1` 表示读数不可用、已过期、不完整，或主机时钟超前过多。即使如此，JSON 中仍会保留所有成功采集到的测量数据。

栈启动操作同样会在 JSON 中暴露其结果。`outcome: "confirmed"` 要求栈正在运行、所有报告的应用均已在线，且没有缺失的基础设施或节点。部分响应会包含受影响的资源并将退出码设为 `1`。传输超时则会使结果处于未确认状态。在重新发起请求前，请先检查栈状态与部署历史。

## 监控 {#monitoring}

常驻模式使用独立的所有者与后端守护服务。有关准备步骤、崩溃恢复、系统作用域以及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时跟踪日志。省略 `[app]` 时将读取守护进程自身的日志。

| 选项 | 效果 |
| ---- | ---- |
| `-f, --follow` | 持续输出新增日志条目 |
| `-n, --lines <N>` | 显示最后 N 条日志（默认为 `50`） |
| `-l, --level <lvl>` | 设置 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低日志级别。使用 `unknown` 或应用自定义级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--node <name-or-id>` | 从单个已注册的远程节点读取复制记录；绝不会回退到本地文件 |

在生产环境诊断时，请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与控制台相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 时默认查询本机。JSON 输出会记录日志来源和节点；空结果并不代表未发生任何请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表盘，实时显示各进程的状态、CPU、RSS 内存以及重启次数。按 `q` 退出；不支持 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成的守护进程与应用综合健康报告。省略 `[app]` 时将输出完整的守护进程摘要；支持 `--json`，当整体状态为降级或不健康时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器以及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 效果 |
| ---- | ---- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置文件检查聚合等待事件与表计数器 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或控制台中分别重置指标与运行日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可以使用 `--dry-run`（默认行为）预览所选历史记录的数据量。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要小写 v4 UUID，且二者之间以及与 `--dry-run` 之间均不能组合使用；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数都会被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库（`public.metrics_samples` 和/或 `public.logs`）中所有应用的对应历史记录，包括已同步的副本。审计记录、同步回执、日志文件、备份以及远程数据库会保持完好。重置后，队列中尚未写入的条目或新产生的条目仍可能会出现。

请在两分钟内于同一会话和作用域中使用 `--review <uuid>` 确认一次。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时请使用相同的 `--scope` 检查 `--receipt <uuid>`，切勿重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用自行报告的健康状态、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应无法覆盖失败的应用级检查。如果未指定应用名称，则会检查所有本地应用以及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查结果为降级或不健康时，人工可读模式与 JSON 模式均会以状态码 `1` 退出；JSON 输出中会保留各项检查的明细及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，以发现尚未纳入注册表追踪的 Omnitron 受管进程与容器。在纳管现有集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整运行中的引导应用里某个已声明进程池的规模。必须指定进程名称；经典应用和单例进程无法调整规模。目标数量必须为正的安全整数。固定规模进程池接受从 1 到其配置的 `maxInstances` 之间的值（未配置上限时则为声明的规模）。自动扩缩进程池会保留其声明的初始规模作为下限，并使用其配置的上限；若未配置上限，则取初始规模的四倍。

该操作仅更改重启前的运行时成员数量，不会改写应用配置；重启后将恢复为声明的规模，且自动扩缩容仍保持启用状态。结果会报告所选进程池的实测数量。针对代理，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、实测状态以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请先检查该进程池的状态再重试。

所有者必须宣告支持 `processPoolResize@1`。旧版本的所有者会拒绝该请求，且不会更改应用状态。仅更新后端并不会为正在运行的所有者添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面扫描，报告发现的问题，并附上用于定位问题的依据以及修复命令。

它直接读取数据库而不通过守护进程，因为即使数据库模式（schema）丢失，守护进程仍然能正常响应 RPC 请求。

**检查范围。** 每条诊断结果的 `id` 都以其所属区域作为前缀，因此下表与命令输出所使用的列表一致：

| 区域 | 检查内容 |
| ---- | -------- |
| `daemon` | 是否响应、响应速度、近期是否重启过，以及是否正在聚合指标 |
| `app` | 受管应用及其子进程，以及它们声明的端口与实际响应端口是否一致 |
| `disk` | 实例文件系统上的可用空间，以及 Linux RAID 或 NVMe 健康状态。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其健康状态、对外发布的端口，以及脱离栈管理的容器 |
| `db` | 可达性、守护进程所需的表、待执行的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小/膨胀情况（包含最早一行数据的存在时间，以及用于预览 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的引导提示） |
| `build` | 比构建产物更新的源码、从未构建过的源码，以及早于其所运行构建产物的守护进程 |
| `webapp` | 控制台是否处于提供服务的状态，以及其代理是否能够连通守护进程 |
| `logs` | 某条消息主导当日错误；虽然没有单条消息占主导但出现大量重复日志；日志行被重复存储两次；某项操作被无限重试 |
| `alerts` | 已启用但表达式永远不会触发的告警规则 |
| `metrics` | 是否完全没有收到任何 CPU 或内存读数 |
| `project` | 每个已注册项目的配置，直接从文件读取而非从守护进程获取 |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机之外访问 |
| `doctor` | 因自身原因未能成功执行的检查项，确保不会出现静默遗漏 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读输出（见下文） |

当任意一条诊断结果的严重级别为 `error` 时，退出码为 `1`，因此适合用作 CI 门禁。

**“未发现问题”的含义。** 无法运行的检查项会与已运行且未发现问题的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

无法访问的数据库会导致五项检查失效，而无响应的守护进程会导致七项检查失效。如果没有这一部分，静默遗漏与完全正常的检查结果在输出上将别无二致，而这两者对运维人员的指示方向恰恰相反。

在 `--json` 输出中，这种区分体现为两个字段：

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

`ok` 表示“未发现异常”；`complete` 表示“所有检查项均已执行”。只读取 `ok` 的门禁无法区分健康的安装环境与未经检查的安装环境。

诊断结果带有稳定的 `id` —— 例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会列出对应检查在正常报告时应使用的 id；当某项检查可能报告多个结果时，则记为 `prefix.*`。

`project.config-unloadable` 值得提前了解：当守护进程遇到无法加载的配置时，它会拒绝启动，而不是在没有任何应用的情况下空跑，因此该结果等同于在该项目目录下执行 `omnitron up` 失败时会提示的信息。此检查直接读取配置文件而非询问守护进程，因为持有数小时前已加载配置的守护进程，无法得知文件此后是否被修改过。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断 —— 包括暴露的服务、内存明细以及待处理请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖图，而非内存与服务信息 |
| `--format <mermaid|dot|json>` | 图表格式（默认 `mermaid`） |
| `--focus <token>` | 将依赖图限定为单个令牌及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

当参数格式类似 JSON 时按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（合并项目、栈及单应用级覆盖配置之后），默认会对密钥值进行脱敏处理。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示密钥值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计日志中记录一条目） |

## 远程守护进程 {#remote-daemons}

对本地节点和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 注销远程节点 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias>` | 检查运行中的角色、所有者观测信息以及应用进程 |

## 机群操作 {#fleet-operations}

跨所有远程节点（以及本地守护进程）进行聚合操作。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个机群的状态 |
| `omnitron fleet health` | 查看整个机群的健康状况 |
| `omnitron fleet metrics` | 查看整个机群的聚合指标 |

对于已注册的 Linux 系统，请参阅[交付与切换](./cluster.md#linux-system-delivery)。
有关应用资产，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（Leader 选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 查看已确认的权限、原因、租约新鲜度、epoch 及受接收方隔离保护的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作需要在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过隐藏的终端输入或 stdin 存储密钥 |
| `omnitron secret set <key> --stdin` | 显式从 stdin 读取输入，适用于自动化场景 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键名（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从单个密钥库 JSON 密钥 `{ "user", "password" }` 原子化地物化或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（权限为 `0700` 目录下的 `0600`），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到当前选定的活跃本地控制器，执行一次密钥库读取，校验 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）以及可打印 ASCII 凭据令牌（拒绝包含 `"`、`#`、`\`，以及 `user` 中的 `:`），通过权限为 `0700` 的 `.{name}.pending` 暂存目录对并发写入进行串行化，对文件及父目录执行 `fsync`，并将 `health.netrc` 原子重命名到位。它会拒绝符号链接、硬链接、非受管文件、错误的权限模式/UID 或大于 4096 字节的文件；写入过程中断会留下 `.{name}.pending` 以阻塞新的同步操作，直至运维人员确认进程已退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不要直接绑定挂载该文件。

守护进程在其 SQLite 状态存储中保存加密信封；之前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移源。正在运行的守护进程独占密钥库的写入权限。被拒绝的 RPC 写入永远不会回退为直接修改文件。

省略密钥值即可在终端中无回显地输入，或通过 stdin 从安全来源传入。输入大小上限为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及位置参数与 `--stdin` 冲突的输入来源都会被拒绝。位置参数传值仍保持兼容，但会发出警告，因为 shell 历史记录和进程参数可能会泄露密钥。`secret get` 会刻意打印密钥值；请仅在确实需要该输出时使用。

请在项目配置中保留密钥引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制可以限制哪些应用能够接收该值。切勿将凭据放入源文件、前端打包产物或命令参数中。静态加密并不能免除保护密钥库口令、状态备份以及主机账号的必要。

远程部署通过 Xec 的 SSH stdin 通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令参数中。现有的部署租约仍会对这些操作进行隔离保护。节点配置会物化为私有文件（0600），以便应用能够独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用自身仍须避免打印密钥值。失败或中断的迁移不会自动重试：请先检查其账本（ledger），再决定是否重新运行。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（依据 `OMNITRON_DEPLOYMENT_TARGET` 进行校验 —— 参阅[验证部署回执](./releases.md#deployment-target)），或执行原生的经审阅不可变版本替换：

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

你也可以直接通过 `omnitron stack start <project> <stack> --release <id>` 部署或回滚已构建的发布版本。回退到先前的发布版本只需使用原发布 ID 并走同一套审阅工作流即可。有关本地栈的操作，请参阅[固定本地栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 作为保留的拒绝命令存在：它们不会更改应用并以非零状态码退出，因为其原先的单应用路径既无法安装指定版本，也无法恢复早期构建产物。对应的 RPC 变更操作同样会在修改数据库或进程之前予以拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

仅构建应用产物，而不进行分发或启动。若要构建包含源码提交记录、清单和门禁的完整发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示本机上所有 Tor 容器的 Tor 隐藏服务洋葱地址，或缩小范围至指定的 `[project]` 和 `[stack]`。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理按应用的 `omnitronConfig.infrastructure` 配置所供应的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 供应并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的栈并显示其本地容器或远程各节点的观测状态。[查看清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看一个或所有基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端或执行一次 SQL。该命令返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 使用 `--stack` 时，通过已注册的栈所有者（`OmnitronProject`）审核（`--dry-run`）、执行（在使用 `--keep-infrastructure` 停止应用后配合 `--review` + `--request-id`）或检查（`--status`）迁移。在独立生态系统中不使用 `--stack` 时，按依赖顺序运行工作区 `pnpm run migrate` 脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重新创建所拥有的容器。 |

直接变更基础设施需要独立安装环境。对于声明了命名栈的项目，请使用项目和栈生命周期来供应或移除容器。已纳管节点需要通过集群生命周期协议获得准入。直接容器操作会在移除前验证所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 查看单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在不覆盖并发编辑的情况下替换已审核的修订版本 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化一个稳定的已审核请求而不执行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并一次性启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从已审核的检查点继续执行，不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执而不分发新任务 |
| `omnitron pipeline run <id> [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 查看步骤、尝试次数、状态、保留的输出以及可选的 Shell 回执校验 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据，而非源码替换。失败、已取消及中断的运行都会使状态命令返回非零退出码。有关定义、限制和恢复行为，参见 [Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不带参数时，备份所有本地已置备的栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的洋葱服务身份 |
| `omnitron backup full` | 遍历此主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥以及守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的源位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all` 数据库或 `full` 轮次设置定时计划 |
| `omnitron backup schedules` | 显示已配置的定时计划、其最近一次结果以及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时计划 |

要在定期执行的 `all` 或 `full` 轮次中省略某个本地数据库，请在拥有该定时计划的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标明仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每个轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

执行资源备份时请显式指定项目和栈。在应用写入方停止期间保留的基础设施仍然可寻址。守护进程会验证容器所有权并使用其不可变 ID。归档索引会记录项目、栈和存储桶；当源位置不可用时，恢复操作会直接拒绝执行，而不会改选其他栈。不含源元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复操作需要管理员权限。CLI 与 Console 客户端共享 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标，包括未声明的存储桶清单以及失败情况。它涵盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈中声明的 `buckets`。显式制品捕获可以指定同一已置备服务上的其他存储桶。

对象内容通过共享备份流水线以有界并发方式进行流式传输。每次操作都拥有独立的私有凭据目录；凭据不会出现在主机命令参数中。快照仅在传输和归档验证完成后才会发布。复制期间清单发生变化、出现不受支持的对象名称，或在可移植文件系统上发生名称冲突，都会导致显式失败。

这些对象归档只保留当前字节数据，不保留 S3 版本历史、策略、对象元数据或标签。`full` 轮次并非跨服务的原子快照。需要应用级一致性时，请先暂停写入方。恢复操作会覆盖已归档的键、保持其他键不变，并要求目标存储桶已存在。如果恢复过程被中断，请先协调目标状态再恢复写入方。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一的截止时间。默认的数据库传输时间预算为每次转储或恢复 30 分钟。可在每个守护进程上进行配置，详见[数据库备份策略](./configuration.md#database-backup-policy)。目标文件以独占方式创建，绝不会覆盖已有文件。在确认发布成功之前，文件内容及其所在目录均会完成同步。如果无法确认发布或索引是否成功，完整的目标文件会被保留，且错误信息会指明该文件路径及不确定状态。请先检查该路径和备份索引，然后再重试操作。

只有在 SQLite 索引持久化确认了相同的标识和元数据之后，历史 `.meta.json` 记录才会被移除。如果发生数据库错误、记录冲突或文件移除失败，源文件会被保留以便后续重试。这一机制用于保护索引本身，并不验证归档是否能够恢复其应用数据。

请求失败、部分捕获以及空捕获轮次都会返回非零的 CLI 退出状态码。恢复和定时计划变更操作需要正向确认。读取类命令能够区分缺失的诊断数据与空索引，并在没有备份或定时计划时仍显示未被覆盖的栈。先前失败的定时执行轮次在原本成功的状态查询中仍会作为警告保留显示。

`omnitron backup schedules` 会在定时计划及其最近一次结果旁边报告生效的数据库传输时间预算；`--json` 会返回相同的诊断数据。预算超时属于操作失败，绝不会被视为成功的部分备份。PostgreSQL 恢复操作会忽略个人的 `psql` 启动文件，并在遇到第一个 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已经应用到目标库的语句：恢复过程并非单个事务。在决定重新恢复或采用其他恢复方式之前，请保持写入方处于停止状态并检查目标数据库。

本地 Docker 客户端退出并不证明其容器内命令已经停止。流水线会报告未解决的清理状态，而不会声称其已终止。数据库预算适用于该守护进程上的每一次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档有各自独立的限制。按数据库覆盖配置以及经过验证的容器内 exec 终止功能尚未实现。

### 检查并协调单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们使用与控制器相同的回执，不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 用于列出未完成的备份和恢复尝试。传入完整 UUID 时，它会读取该次尝试的详细信息，包括其终态历史记录。检查操作是只读的。取消和协调操作需要管理员权限以及所检查到的确切版本号。如果版本号已过期，操作会直接失败，而不会拉取更新的版本号并重试该操作。

`reconcile` 会观察同一次执行，绝不会重复执行转储或恢复。`cancel` 会请求所属方停止该次尝试并等待其有界确认。成功的协调可能会返回一个 **failed** 备份：这表示已确认其执行停止，而非已创建归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用声明。当容器创建未获确认时，这两个命令都不会提升未完成的归档，也不会虚构容器 ID。

在基于 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已经结束；`unknown` 回执则表示截止时间已过，且执行仍需协调。操作 UUID 会将该回执关联到包含传输阶段和归档字节数的守护进程诊断信息。在更早的构建版本中，当回执仅报告 `BACKUP_FAILED` 时，请查找对应的定时轮次或守护进程错误日志。

### 审核未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器协调无法确定数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 来允许发起新的备份，同时并不声称旧备份已成功、失败或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份验证的操作者、原因、时间戳以及被审核的版本号。其状态仍保持为 `unknown`；不存在完成证明或经过认证的归档。现有的归档以及未解决的暂存文件均保持原样。旧的操作 ID 不能再次运行。**新的**备份 ID 可以申请占用该数据库，而在原生协调确认旧执行已经停止或不存在之前，对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍然拥有该次尝试或正在准备运行时交接时，会拒绝审核。`backup operations` 会继续显示已审核的未知状态尝试。

退出状态码为零仅确认该审核已被提交。如果响应被中断，请检查原始回执，而不要使用更新的版本号重复提交决策。取消和协调操作仍保留各自的结果检查。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求所有受管服务通过正常生命周期停止、所记录的所属方已干净关闭并提供原生进程证据，且所选运行时支持备份审核。该命令本身**不会**停止服务。采用此路径前请提前准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的联机命令无需停机。

一旦审核被记录，运行时选择、后端替换和恢复流程都会拒绝无法保留其历史记录及恢复限制的控制器。即使应用发布版本或执行所属方回退到先前的版本，回滚也必须保留兼容的后端。这是一项准入决策，而非对缺失执行回执的修复。

定时计划在守护进程重启后依然持久保留，但在守护进程停机期间不会运行。正在进行的捕获、恢复和定时保留任务会阻塞后端交接。交接准备阶段会暂停定时计划的准入，而中止的交接会重新启用已持久化的定时计划。

Omnitron 0.4.9 还为显式的 `OmnitronBackups.deleteBackup` 操作添加了隔离保护。归档移除是异步执行的，因此删除大文件不会阻塞 RPC 或心跳。同一个归档的恢复和删除操作会串行化执行，相互独立的归档之间则保持独立。只有在其文件和索引条目都被移除之后，删除操作才会返回确认。如果发生失败，请在重试前检查所报告的 ID：文件可能已经被删除，而索引中仍保留着未完成的清理状态。列表查询操作绝不会隐式完成该删除。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册用于集群运维和远程部署的物理机或虚拟机。与 `remote daemons` 不同，节点是指可能运行也可能不运行守护进程的 SSH 目标主机。

| 命令 | 效果 |
| ---- | ---- |
| `omnitron node list`（别名 `ls`） | 已注册节点及最近一次观测到的连通状态。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（参见下方标志） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（省略时检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从一个已纳管的工作节点入队并验证一个[标记的测试事件](./observability.md#alert-drill)。需要管理员权限。 |

使用 `omnitron --json node list` 实现集群自动化。每个节点均包含其完整 ID、端点、运行时、标签以及最近一次状态。状态为 null 表示控制器尚未获取到观测结果。该命令同样适用于旧版控制器。

用于解析原始节点检查结果的浏览器和 CLI 工具，可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每条观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。查看或编辑节点时，内联密钥会显示为 **保留已存储密钥**。更改节点的主机、端口或 SSH 账号需要显式选择凭据。现有的内联密钥会在启动期间迁移至密钥库（vault）。如果密钥库不可用，系统会保留原始凭据以便恢复，并由控制器报告待迁移状态。

除非传入 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、数值和归一化标签，将保留的源端样本与 PostgreSQL 中的数据进行比对。匹配的样本会被复用；缺失的样本会通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交之后才会接受确认回执。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，可接受范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源端行以及一个 `continuation` 对象。使用 `--after`、`--through` 和 `--epoch` 传入其中的 `after`、`through` 和 `epoch` 即可断点续传。在确认失败后，使用相同的游标重试即可。重复执行已完成的修复不会产生新样本。

源端必须支持对账协议。没有未验证条目的旧节点会以空操作（no-op）响应。对于存在数据缺口的旧节点，请准备兼容的更新或经过评审的维护工作节点；该命令不会静默执行 SSH 代码。参见[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 标志 {#omnitron-node-add-flags}

| 标志 | 必填 | 默认值 |
| ---- | ---- | ------ |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隐藏终端提示符，或从管道读取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码提示符：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不修改节点。管道输入会持续读取直至 EOF；末尾的一个 LF/CRLF 会被移除，而空格会被保留。输入大小上限为 64 KiB。密钥与口令绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式更改，否则密钥归属于该节点已注册的认证方式。因此，已采用密钥认证的节点在更新密钥口令时无需重复指定 `--ssh-auth key`。

## Webapp（控制台 UI） {#webapp-console-ui}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron webapp build` | 构建 React + Vite 打包产物 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自启动；`-f, --force` 显式替换由此实例拥有的容器 |
| `omnitron webapp stop` | 停止此实例的 Console 并禁用自启动 |
| `omnitron webapp status` | 读取容器状态及已发布的地址 |
| `omnitron webapp open` | 打开 Console，如有需要则临时启动而不更改自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的 Console 生命周期管理。`start` 会使用正在提供服务的守护进程的本地管理员套接字，以及其配置的端口和发布策略。`status` 和 `stop` 会独立检查 Docker，因此即使后端故障也不会阻碍停止其 Console。正在进行的已评审运行时更新会锁定 Console 变更，直至其回执达到终态。这些本地生命周期操作使用原生 macOS/Linux 锁机制。

这五个命令均支持全局 `--json` 选项。`build` 输出包含 `distPath` 和 `durationMs`，并会捕获构建器子进程的输出。`start` 会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；`stop` 会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。`open` 会等待系统浏览器启动器，并报告 `browserOpened` 以及是否先行启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败且可能已造成部分变更）以及 `"applied"`（Console 操作已完成，但后续步骤如打开系统浏览器失败）。`applied` 结果不会触发回滚。重试前请先检查 `omnitron --json webapp status`。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ------ | ---- |
| `0` | 成功 |
| `1` | 一般错误（RPC 错误、配置错误、门禁或阻塞项未通过） |
| `2` | 守护进程不可达、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配，或 `stack diagnose` / `release status` 证据不完整 |
| `3` | 鉴权失败 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 通过管道传给 jq，实现任意可脚本化检查。
- **`omnitron logs my-app -f --grep error`** — 在热点匹配模式上窄化实时跟踪日志。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数需使用带引号的 JSON 字符串。
- **在 `up` 之前先执行 `omnitron status`** — 检查当前正在运行的内容可避免意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** — 切勿解析带样式的终端输出；其格式并不稳定。

## 发布 {#releases}

`omnitron release` 会基于项目和运行时提交构建并验证产物。关于构建、证明、产物存储传输及保留命令，请参见[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可查看当前协议栈状态、节点可达性、应用数量以及最近一次记录的部署。`--json` 携带相同的证据信息。退出码 `2` 表示结果不完整，包括未上报当前发布标识；切勿将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器产物与审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个协议栈保留的归档、引导程序以及上报的框架构建执行一次显式只读检查。它不会重启应用或更改其启动证据。归档的 SHA-256 与字节数会标识出每一个匹配的目录发布版本；任何修改、歧义匹配以及不可用的节点后端都会清晰呈现。JSON 输出会将这些结果保存在 `installed` 中，与经过验证的启动回执和审计历史分开存放。引导程序匹配仅属于部分校验，不能作为所有已安装或已加载代码的证明。该操作对查看者（viewer）开放，并受节点、归档及时间上限限制。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程栈上运行项目的账户工具。`--username` 创建账户并将生成的密码存储在保管库中；`--show` 和 `--census` 用于检查账户。`--remove` 需要提供账户 ID。项目负责提供其角色模型和工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置限时维护锁；`off` 释放该锁。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定名称的应用程序。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下接纳已封装的 Linux 构建产物。相同的导入会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本及摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存一个批次并开始资格验证。`--stage` 分发匹配的目录构建产物。`--apply` 在所有节点通过资格验证后提交计划。`--wait` 持续跟踪资格验证或激活过程。使用 `--request-id <uuid>` 进行幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动已审核的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划及每台服务器的结果。使用 `--wait` 持续跟踪。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核对不确定的结果（针对较新的已封装提交进行核对时使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨发布版本保留不可变的静态资源池。请参阅[不可变静态资源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用于对遗留基础设施绑定进行双向 Ed25519 + X25519 审批的本地 Unix 套接字托管工作流。请参阅[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 及适配器就绪状态。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。请参阅 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。如果工作区存在未提交更改，则需要传入 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保管库密钥但不打印其值。`--bytes` 接受 16–1024，默认为 32；`--encoding` 支持 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保管库键之间复制值但不打印其内容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不修改远程主机服务的前提下对其进行检查。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。涉及凭据的配置键将被拒绝。 |
| `omnitron audit` | 按时间倒序列出控制平面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 继续翻页；请勿同时组合使用这两个游标选项。`--limit` 接受 1–500，默认为 50。 |

账户清理模式由项目的工具提供：`--leftovers` 执行清查，`--leftovers rehearse` 在回滚事务中预览删除操作，`--leftovers apply` 请求提交并执行删除。在应用清理前，请先检查清查结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。在应用计划之前，CLI 和 Console 会显示它们的 ID、修订版和资源。已完成的归档仍然可用。已结束的尝试无需取消；发生变更或新发起的活动尝试需要重新审核。自动回滚不具备取消规划之后启动的备份的权限。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据其回执恢复捆绑包（bundle）激活。请使用相关操作生成的回执；恢复操作不是全新的发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机托管的入口（ingress）。基于清单的操作使用 `expectedGeneration` 进行比较并交换（CAS）检查，从而防止过时的计划覆盖较新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理设置
- `omnitron --json infra ingress status` — 读取已配置和观测到的代次（generation）、`ownerRevisions` 与 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存与真实 `nginx -t` 校验（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布与回环确认（支持 `preparedOwnerRevision` 和初始遗留接管 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除单个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚单个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入前，回滚初始序列 1（sequence-1）的遗留源站接管
- `omnitron --json infra ingress recover` — 协调中断的发布或接管日志

有关清单模式和接管前提条件，请参阅[主机托管的公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控的维护窗口，请保留所有者的域名、TLS 和预留端口，并为每条路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者的路由保持不变。保留上一代次和维护所有者修订版，以便用于 `infra ingress restore`。仅在私有就绪检查通过后再开放流量。恢复入口仅变更路由，不会影响应用进程或数据。维护状态会在守护进程重启后持续保留，直至显式执行发布或恢复操作。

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

有关密码输入、账户分页和原子角色变更的信息，请参阅 [Console 访问](./access.md)。有关独立验证的主机指纹固定（pin）、会话所有权及 `Ctrl+]` 断开连接的信息，请参阅 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线启用（commissioning）主机上签署已审核的注册信息。提供 `--key-file` 和 `--output` 以写入公开的已签名注册文件。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 运行中的守护进程返回的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，附带延续游标 |
| `omnitron access create` | 创建账户，从隐藏提示或标准输入（stdin）读取密码 |
| `omnitron access role` | 比较并交换（CAS）角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 Shell |
| `omnitron terminal list` | 列出当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭所拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择输出归档文件或恢复后的文件夹；`archive-formats --node <source> --to-node <destination>` 用于探测节点对支持的格式。有关标志、示例、所有权、限制和恢复机制，请参阅[文件工作区](./files.md)。

栈停止/状态的 JSON 输出包含持久化的 `stopOperation` 以及逐节点的确认状态。丢失的回复视为未确认，CLI 将以失败状态退出，直到每个必需节点均确认停止为止。有关重试、现有分配绑定以及升级前提条件，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各个组件的职责说明
- [守护进程](./daemon.md) — `up` / `down` 实际执行的操作
- [服务参考](./services-reference.md) — 每个 CLI 命令对应的 RPC 接口
- [Console](./console.md) — 对应的图形界面（GUI）
