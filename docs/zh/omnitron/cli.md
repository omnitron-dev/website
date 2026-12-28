---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、查看审查所授权的操作并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一二进制可执行文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移无需运行中的守护进程即可执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的可用选项。本页面对应 [API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布包更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的内容 | 查看位置 |
| --- | --- |
| 是哪份代码发起了请求？ | CLI 版本属于运行该命令的机器，即使是远程请求也是如此。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包与 Git 提交。后端交接后，其他角色可能仍停留在较早的构建版本。 |
| 观测数据是否最新？ | 在解读进程状态之前，先检查 **Owner RPC**、观测数据的存在时长以及 owner epoch。 |
| 为什么运行中的应用没有 PID？ | 一个组可以包含多个进程。展宽终端并查看缩进的进程行，以读取其名称、状态和 PID。短横线表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 确认健康状态和发布版本。处于在线状态的进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失证据。对于自动化场景，请调用 `omnitron --json remote status edge` 并检查返回的角色与应用代次。

## 检查单个栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令，输入的名称会保留在您的浏览器本地。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取一次快照，然后等待同一组进程连续两次达到健康观测状态。请将 `reports` 和 `dev` 替换为您的项目与栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能会有替换进程上线。CLI 会检查每个进程的代次、PID 和重启次数，以及发布版本、启动和基础设施证据。一旦身份发生变化，就会重新开始一轮成对观测。超时不会对栈做任何改动。

如果缺少前置条件，请在决定启动前先[查看计划中的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。您也可以[在 Console 中检查相同范围](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量                          | 效果                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 机器可读的 JSON 输出；禁用加载动画和样式               |
| `--version`                               | 打印 CLI 版本                                          |
| `--help`                                  | 查看各命令的帮助信息                                   |

支持 `--json` 的命令会在 stdout 上返回一条 `{ "ok": true, "data": ... }` 结果；错误则通过 stderr 输出 `{ "ok": false, "error": ... }`。机器输出是一项显式操作契约。不支持该标志的命令会**在加载或执行其操作之前**拒绝该标志，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 及 `outcome: "not-started"` 退出；它们不会在执行完操作后再抱怨输出格式不受支持。这同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

声明支持 JSON 的命令如果返回时未附带结果，将报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：请在重试前先检查状态。有限执行命令会在退出前校验其输出并排空 stdout 和 stderr，以确保通过管道传给其他进程的大型日志导出保持完整。请同时检查 JSON 结果与退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **后端安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **操作系统监管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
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
| **数据库 Schema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **节点编队** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存准备](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问控制与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，将引导依赖声明显式捕获到私有 SQLite 中。该操作需要管理员权限，会使用受限的独立读取进程，并在保留上次成功元数据的同时按应用返回失败信息。视图角色仍可读取拓扑图。请在重新构建应用或依赖项后执行刷新；使用 `project topology` 或 `topology show` 检查源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 读取独立归属本地栈的已就绪候选版本的声明信息。管理员可以在上一个发布版本运行期间进行捕获。参见[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 读取已配置、期望和实际观测到的部署位置。`export` 会写入可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行校验；`apply <project> <stack> <plan-id>` 接受该目标配置。接受目标配置不会更改可执行配置，也不会执行迁移。参见[拓扑审查、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择前缀迁移，`down --steps N` 回滚后缀迁移。当完整性未知或不匹配时，`verify` 会以 2 退出。直接执行 `up` 和 `down` 需要独立安装环境。对于集群控制器的 Schema 变更，请使用经审查的后端 Schema 工作流。参见[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行（resident execution）。`backend upgrade <sealed-dist> --check` 用于校验候选产物和回滚产物。不带 `--check` 时，它仅替换常驻模式（resident-mode）的后端。`backend abort <checkpoint>` 用于在旧后端退役前取消准备；`backend recover <checkpoint>` 会拒绝抢占无关的存活后端，当启动选择发布过程被中断时，它可以对已验证的后继版本执行协调恢复。当公共后端 API 不可用时，可传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）对中断的激活进行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。对于受管 macOS 用户安装，若恢复后的已准备源发布了就绪证书，随后在 `unconfirmed` 暂挂状态下退出，可运行 `omnitron --json backend recover --certified-source --check` 检查已认证记录，并运行 `omnitron --json backend recover --certified-source --review <sha256>` 授权同版本继续运行，且不要将其与检查点参数或其他恢复标志组合使用。将 `--review` 与位置检查点参数一起传入会被拒绝，以防检查操作意外执行恢复。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中而不立即激活。`omnitron backend installation --json` 用于报告其启动选择及未完成的激活。`omnitron backend select <sha256>` 仅可在后端和执行所有者均已停止时选择已安装的发行版。正在运行的安装实例应使用 `backend upgrade`；它会在就绪后提交选择并保留回滚版本。稳定的启动器位于 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随当前选定的 CLI，同时保留独立的管理引导程序用于恢复。如果先前的更新使启动器停留在旧版本，请使用当前 CLI 运行 `omnitron backend launcher --json`。该命令会验证已选定的安装运行时，并在安装锁保护下原子性地刷新启动器。它不会选择不同的后端，也不会重启服务或应用，且会拒绝未完成的激活。常规的帮助和版本查询会直接读取私有选择记录，而不会重复完整的后端产物准入校验；后端的启动与切换仍会校验完整的封装运行时。

在调度所有者重启之前，请先安装候选版本，然后使用该候选版本的 CLI 对实例运行检查。

```sh
omnitron --json backend select <installed-sha256> --check
```

检查结果会标明当前版本、目标版本以及迁移范围。你可以在应用在线时运行此检查。待后端与所有者停止后，冷选择（selection）会在安装锁下重复执行这些检查。对于禁用集群协调的独立受管工作节点，它会对比两个发行版中完整的 SQLite 迁移注册表。控制器、已注册的工作节点以及尚未确定受管角色的安装实例则会同时对比两个注册表。若工作节点迁移发生变更，则需要单独执行数据过渡。冷选择检查通过并不能证明在线所有者兼容性；该判定请使用 `backend upgrade --check`。

热后端审查要求控制器和 guardian 启用 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审查的控制器、配置摘要以及精确的备份尝试记录。应用升级时仅能通过对应的日志修订号（journal revisions）取消这些归属明确的尝试。在旧后端退役前，候选版本仍会验证已冻结的检查点；审查本身不会发布恢复证书。未知的结果以及新出现的备份尝试会阻塞此次过渡。独立的升级命令会在该命令执行时重新进行准入校验；单独的 `--check` 仅用于检查，而非持久性的批准。Fleet 和 local-sync 计划则会在多次调用之间保留其已审查的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime>` 会记录一条私有过渡计划。`omnitron backend guardian apply <plan>` 会在保留执行所有者和应用程序进程的同时应用或恢复执行该计划，并在更新后的 guardian 下恢复现有的后端发行版。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过明确审查的兼容新增项保存计划。`omnitron backend schema apply <plan>` 会在共享迁移锁下应用或恢复执行该计划。回滚之后，`prepare <sealed-runtime> --from-plan <applied-plan>` 可将同一项已应用的扩展绑定到修正后的候选版本，并校验原始运行时与精确的数据库历史。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 要求使用该确切的已应用计划，才能在其关联的两个封装发行版之间执行升级或回滚。旧版桥接、已变更的定义、外部数据库以及本地节点 schema 过渡均会被拒绝。

**自 Omnitron 0.4.13 起：**`backend select <installed-sha256> --schema-plan <applied-plan>` 允许在主库扩展已经应用之后执行冷选择准入。它会校验私有发布的回执、原始封装发行版、实际数据库以及完整的迁移历史。后续候选版本必须拥有与该计划目标完全一致的主库及节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际执行选择仍需后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审查，并在仍有其他未决操作时予以拒绝。

请使用候选版本的 CLI 运行 `backend upgrade --check`。它会在排空（drain）或委派之前检查所有者声明的生命周期契约；不兼容的所有者需要进行有计划的所有者过渡。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 执行所有者崩溃后的恢复 {#recover-after-an-execution-owner-crash}

所有者的非正常退出可能会留下仍在存活的应用程序进程。新的所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一次引导中的非正常退出回执。在停止存活的应用程序之前，请先保留崩溃现场证据，并准备特定于节点的排空与回滚计划。

在使用 launchd 的 macOS 或使用 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请将崩溃前记录的所有应用程序、工作进程及后代进程的 PID（包括非 Node 进程）以逗号分隔列表的形式提供。该计划会绑定进程生命周期、主机引导会话、已配置的服务、控制器日志以及非正常退出所有者回执。Linux 还会记录已配置的 cgroups；macOS 则会记录 launchd 域、原生引导会话、观测到的后代进程及其保留的进程组。该命令仅写入私有的计划/封装记录；它不会打开 SQLite、停止服务或向应用程序发送信号。已变更的计划或旧版未封装的计划需要重新准备。

在经过单独批准的排空操作之后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧的所有者身份已终止、两个已配置的服务均已停止、观测到的归属进程组为空、所有已记录的进程生命周期均已结束，且内核中已不存在执行套接字。未知或不完整的观测结果，以及配置、日志、引导会话或计划发生变更时，恢复将被拒绝。仅允许移除经证实已陈旧的所有者套接字。原始的非正常退出回执会被归档；绝不会修改它以声称正常关闭。

在 macOS 上，该证明涵盖所提供的进程身份、观测到的后代进程以及保留的进程组。普通 launchd 用户没有等效于 cgroup 的隔离机制：对于此前从未在该进程组群中记录、且已脱离并重新挂靠父进程（reparented）的进程，无法可靠地将其发现。请纳入独立记录的后代进程并对排空过程进行审计；切勿将空的进程名搜索结果当作证据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导围栏（boot fence）使用 `kern.bootsessionuuid`，并与进程生命周期检查共享该值。同一内核持续运行时，历史 `kern.boottime` 文本可能会发生漂移；时间戳变化绝不能证明发生过重启。即使文本不同，脏的旧版回执仍需显式协调处理。新计划会绑定当前的 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新准备。真正干净的旧版回执仍然具备正常启动资格。当旧版或格式错误的日志写入器身份对应的 PID 仍存活时，其状态会保持未确认；诊断信息会说明该不确定性，且只有在确认其原生进程终止后才会继续恢复。

兼容的替代所有者会在启动应用程序之前，在内核锁保护下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已锁定的文件描述符；进程终止时锁会自动释放，无需删除锁文件或信任陈旧的 PID。持久化的消费记录还可在最终确认发布失败时防止重放。这些私有记录用于防止意外竞态和中断的恢复过程；它们并非针对具有相同文件系统 UID 的其他进程的防篡改证明。

启动失败后需要准备新计划并重新采集原生证据。未包含此恢复契约的旧版运行时，只有在替代版本完成一次真正干净的关闭之后才能恢复。切勿在发生另一次所有者崩溃后承诺无条件回滚到旧二进制版本。目前尚未实现孤儿进程的自动接管。

请参阅[要求、首次过渡与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生构件校验。`omnitron runtime update` 负责对本地监管、Console 以及已记录的栈执行经审阅的迁移过渡。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下，校验已封装的文件、链接、可执行权限位及宿主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已校验的候选版本，并记录当前安装、栈选择、基础设施及恢复计划 |
| `omnitron runtime update apply <digest>` | 重新检查并一次性应用该精确 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。若提供摘要，还会同时检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 接收一个已被完整观测到正在提供服务的候选版本，而无需停止、启动或重放任何操作 |
| `omnitron runtime update recover <digest>` | 在停机前释放中断的准入状态，或在进程切换后恢复并检查先前的安装 |
| `omnitron runtime update reserve <directory>` | 在构建前将临时构建工作区注册到本地清理锁下 |
| `omnitron runtime update discard <directory>` | 当不再需要时，释放并移除已注册的临时构建工作区 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update` 期间向 stderr 输出换行分隔的进度事件。对于干净 Omnitron 检出目录中未变更的开发范围，`pnpm exec xec update local-auto --status` 用于检查当前回执，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 则通过 `local-sync` 预览或应用下一个符合条件的提交。

要在本地更新期间查看进度，请运行 `omnitron runtime update status`。即使守护进程已停止或候选版本不可用，代理仍可使用 `omnitron --json runtime update status --journal` 读取回执。`receipt.phaseEnteredAt` 记录更新器首次进入各个阶段的时间。如需获取已校验的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录中运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用之前，请先审阅返回的范围、就绪条件及恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行切换，并可能重启所列出的应用。若响应中断，请执行 `pnpm exec xec update local-sync --status` 进行检查；切勿重复执行状态不确定的操作。如果候选版本已经在提供所审阅的状态服务，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。恢复操作使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须仅对当前用户私有。对于同一提交和原生 Node 产物提供方，Xec 会复用已校验的运行时；如果检出目录发生变更，则需要重新准备。在开发检出目录中，它还会自动发现与该精确提交、平台、架构和 Node 版本匹配的已完成本地发布构建。相关字节会在使用前于本地完成校验，无需再次构建、复制归档或发起 CI 请求。若所选构件无效，校验将直接失败，而不会静默回退到其他构建。准备阶段不会激活运行时。

**自 Omnitron 0.4.13 起：** 宿主机准备阶段会保留其已校验目标的进程本地文件系统证明。复用时会检查每个条目的标识、权限、所有权及变更时间，而无需重新读取相同的内容。文件、链接或清单一旦发生变更，该证明即告失效；即便恢复原有字节也无法使其重新生效。新进程或独立副本会各自独立执行校验。序列化的路径和 SHA-256 绝不构成跳过校验的授权依据。

打包阶段最多同时复制四个独立包。安装阶段最多同时刷盘 16 个常规文件，随后在其后代条目完成刷盘后再刷盘目录。每个阶段都会在返回失败前等待其已准入的 I/O 完成，且安装仅在校验与持久化均成功后才对外发布。这些并发上限可在不改变备份、运行态或回滚准入逻辑的前提下减少串行开销。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage` 会在已封装运行时安装完成后立即返回安装回执。`local-sync` 会返回已准备好的计划以供审阅。临时构建目录由一个单独的进程负责回收。检查清理状态时请保持使用相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其上次移除尝试及任何错误信息。中断后，运行 `pnpm exec xec update local-cleanup` 即可恢复清理。工作进程会在移除前检查目录标识和构建锁。在整个清理过程中，已安装的运行时与更新回执始终保持可用。

准备阶段对正在运行的工作而言是只读的。其计划会明确列出应用更新时可能取消的、由本地持有的具体备份尝试。恢复操作、结果未知的操作以及未确认本地所有权的操作仍会阻塞准入；它们绝不会被视为已成功取消。

在最终校验完成之前，已准备应用的健康状态始终作为验收下限。执行 `apply` 时，若健康状况恶化，系统会在准入或任何进程变更发生之前直接拒绝；已审阅的计划不会被替换为标准更低的基线。仅健康状况改善不会改变摘要。其他变更（包括应用代数、配置、角色和基础设施）仍需通过现有检查。这并不意味着工作进程轮换可与早期计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照保留其完整的完整性摘要。比较重启意图时仅排除项目的 `loadedAt` 时间戳，因此重新加载完全相同的定义不会使计划失效。配置、启动顺序、环境变量、发布选择以及所有者/清单标识仍保持绑定。

最终验收会在统一的 15 分钟截止期限内观测角色、应用、健康状况、源码监听、保留的启动定义、Console 及原生容器。明确处于挂起状态的启动或就绪观测可在该时间预算内完成收敛。若意图发生变更或出现外部所有权，则会立即拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选版本。请检查回执并协调完整的服务状态，或请求恢复；这两种操作均不会重复执行不确定的启动。

包含 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的时间预算。当子系统提供了挂起的观测结果时，`details.lastObservation` 会标识其所处阶段、原因及报告的任何 PID。在离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可标识处于挂起状态的 Console 发布，而 `applications` 观测则可指出正在等待新进程代的应用名称。

应用已审阅的摘要时，首先会记录 `draining` 状态。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务的同时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建产物必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和结束的时间。一旦旧 Console 释放其地址，控制器便会启动该同一容器并通过 HTTP 读取其构建戳。丢失的 Docker 响应会根据已记录的 ID 进行协调确认。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在服务停止完成时，其原有的 nginx 容器仍占用着 Console 名称和端口。在此情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂缓应用启动。在此构建上，同样的错误也可能阻塞恢复操作。在安排运维人员辅助恢复之前，请检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供的构建产物。在确认提供服务的实体身份之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监管停机后校验哪个容器持有公共名称。它会在启动所选控制器之前，按完整的 Docker ID 释放经审阅的前任容器。如果 Docker 丢失了响应，恢复流程会使用同一份退役回执观测该 ID。如果公共名称处存在不同的容器，则会阻塞该操作。重新检查已就绪的分配时，会保留其首次就绪的时间。

在准入时，控制器会暂停新的备份，并可取消计划中列出的未完成备份尝试。对于已经完成的尝试，系统仅进行观测而不会重放。随后，控制器在停止任何进程之前，会要求提供新的恢复证书以及未变更的重启意图。如果出现新的备份尝试或活跃修订版发生变更，则需要重新审阅。正在提供服务的控制器会通过通告 `runtimeRestartAdmissionProtocol: 1` 来声明此准入契约。

该暂停状态在后端替换期间依然有效：新控制器在恢复调度和准入备份副作用之前，会读取同一份原生更新回执。在 `accepted`、`rolled-back` 或 `aborted` 状态持久化之后，即使 CLI 响应丢失，已保存的调度也会恢复。在保持暂停期间，单个作用域观测器会在一秒后重新检查回执。它绝不会清除未知的备份声明，也不会改写运维人员的调度配置。`omnitron backup schedules` 会报告该暂停状态；其 JSON 中的 `admission` 字段包含更新摘要/阶段，若证据缺失或无效，则会包含 `unconfirmed` 原因。

如果准入在停机前失败，更新会释放自身设置的暂停状态并记录 `aborted`；应用会继续运行，而不会触发回滚重启。若释放确认丢失，回执中会保留 `draining` 状态。对该阶段执行恢复操作仅会释放同一计划的准入状态，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动及恢复阻塞项。

除非每个栈都已经具备完全匹配、已保存的基础设施保留审阅记录，否则回滚后端也必须支持经审阅的栈启动。安装新的候选版本并不会为先前的运行时增加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的切换。在审阅并激活该切换后，再次准备 `local-sync`。仅限后端的步骤会保留所有者和应用；随后的本地计划会涵盖它们的重启，并保留已升级的后端以供所有者回滚使用。有关其范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式校验器可从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会针对已校验的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数。快照发生变更会使该证明失效；它并非用于执行或激活的持久化授权。

## 追踪部署 {#trace-a-deployment}

打开 **Projects → Deployments** 并选择目标栈。将发布版本 ID（release ID）和接收方与你正在追踪的操作进行匹配。传输完成仅代表交付确认。在关闭窗口前，请检查每个运行代（generation）的启动状态和健康状况。

| 阶段 | 命令与凭据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 为选定的签发方（issuer）以及锁定的项目和框架提交编写 Pipeline 定义。保存前请先审阅其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包括环境变量值。请妥善保管输出内容，切勿泄露。使用 `omnitron pipeline status <runId>` 查看某次执行的详情。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 在已注册节点上验证已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用该物理验证运行记录。随后 `omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行经过审阅的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退版本、探针提交和 QA 节点的定义。其 QA 步骤会使用锁定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该发布版本。在停止任何服务之前，请先查看其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行记录。对账会读取回执。仅凭缺失的响应无法判断接收方是否已经执行操作。

- 对于选定的发布版本，使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的代次**。请提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。该命令仅检查正在运行的应用，而不会启动新副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与经过审阅的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览在前置条件失败后被跳过的应用。在提供 `--review` 之前，请先核实建议列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请配合合格的检查器使用 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令为 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测记录并核实主机和重启凭据。

`omnitron service recover-installation` 用于检查已失效的安装程序及其租约。仅在已纳管实例上注销经过审阅的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流的一部分。请将其回执与该次运行记录一并保存。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。会自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项 | 作用 |
| --- | --- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动检测） |
| `-f, --foreground` | 将守护进程附加到终端或监控进程在前台运行 |
| `--no-infra` | 跳过 Docker 基础设施配置 |
| `--no-watch` | 全局禁用守护进程的文件监听 |
| `--master` | 首次运行：配置为集群中的主节点（master） |
| `--slave [host:port]` | 首次运行：配置为从节点（slave）；可选填主节点地址 |
| `--webapp` / `--no-webapp` | 切换控制台 UI 的自动启动 |

前台启动会将控制权交还给守护进程生命周期，而不是 CLI 退出处理程序。进程在初始化后会继续提供 RPC 服务；由 Titan 负责其关闭。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并直接返回，不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅地停止此独立安装所拥有的每个托管项目、栈以及基础设施容器。支持全局 `--json` 选项；如果关闭失败或无法连接到守护进程，则以非零状态码退出。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具可用性、已配置的构建器容量、活动和排队中的任务，以及对共享存储发布的支持情况。支持 `--json` 以便用于 CI 或流水线卡点。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建任务，可选限制为某个已注册的 `[project]`。支持 `--json` 以便供代理或 CI 客户端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建任务，包括其卡点、进度和最近一次错误。传入 `--follow` 可持续观察阶段转换直至任务结束；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个排队中或正在执行的构建任务，而不影响其他项目占用的槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与控制台部署对话框相同的只读方法，读取本地或远程栈的部署准入决策。支持 `--json`，被拒绝时以非零状态码退出。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：在保留同一所属方和现有容器的情况下审阅应用重启 |
| `--prepared <digest>` | 重新检查精确的已准备替换源 |
| `--recovery-release <id>` | 审阅已获准在迁移后 Schema 上执行写入的回退版本 |
| `--recovery-run <uuid>` | 恢复版本的原生资格验证运行 ID |
| `--recovery-probe <commit>` | 已验证的应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 在增量迁移期间检查受监管的应用以及首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json`。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。不会执行优雅的应用排空；事后请检查正在运行的进程和 owner 回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻模式下，owner 负责保持应用运行，而独立的 guardian 负责监控后端。在耦合模式下，守护进程同时持有应用进程，因此其故障可能会中断这些应用。操作系统监控与应用监控职责分离。

| 命令 | 作用 |
| --- | --- |
| `omnitron service install` | 注册操作系统监控；常驻模式要求后端和 owner 已停止 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的 owner/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 独立于选定的 guardian/后端，准备一个已安装的 owner 版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用的 Linux 服务账号发布其经过检查的监控记录，并保留前序记录。 |
| `omnitron service system-pair <action>` | 主机管理员审阅、安装或启动专用的 systemd 服务对。安装和启动需要经过精确的审阅。 |
| `omnitron service uninstall` | 停止受监控的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在监控以及其报告的状态 |

准备阶段默认将两个角色都设置为选定的封装运行时。`--owner-runtime` 通过完整的 SHA-256 哈希值选择另一个已安装且经过验证的 owner。其原生可执行文件和声明的能力必须满足选定的后端要求。在经过审阅的停机之后，使用相同的 owner 哈希、选定的后端哈希和服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可审阅不同的已安装角色。保存的计划必须仍属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境会被精确保留，包括当前 shell 中不存在的密钥。无效的保存记录会拒绝准备操作。安装过程在运行时操作锁下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺失 PID 是不够的。它不会自动停止服务、选择回退方案或升级旧 owner 的能力。仅更新后端时使用 `backend upgrade` 并保留当前的 owner。

| 平台 | 作用域（`--scope user\|system`） | 写入的文件 |
| --- | --- | --- |
| macOS | `user`（master 默认） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下另加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下另加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下另加 `omnitron-owner.service`） |
| Linux | `system`（slave 默认） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下另加 `omnitron-owner.service`） |

**仅在崩溃时重启**，因此 `up` 和 `down` 保持其原有含义。优雅执行 `omnitron down` 会以状态码 0 退出并保持停止状态；崩溃或 `SIGKILL` 属于异常退出，会被重新拉起（在 launchd 上为 `KeepAlive={SuccessfulExit:false}`，在 systemd 上为 `Restart=on-failure`）。安装服务并不会剥夺你使用 `down` 的能力。

在耦合模式下，监控器运行与 `omnitron up` 所派生的相同的 `daemon-entry.js`——同一套守护进程代码路径配有两种启动器——并且该入口点持有单实例 PID 锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 开始，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源文件未发生更改，修复后的包安装也会被重新解析。CLI 和 RPC 仅在确认应用已上线后才报告成功；在重试之前，请检查失败或仍在进行中的启动状态。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费方工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并进行监听；`--stack <name>` 启用对受监听本地应用的刷新；`--reuse-only <digest>` 复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经审核的基础设施上启动已停止的本地工作树并继续监听。添加 `--no-watch` 可仅执行单次运行。 |
| `omnitron sdk status [--stack <name>]` | 验证导入并显示当前活动的源码来源。对于技术栈，会将其 SDK 输出及当前所属代次与已记录的刷新回执进行对比。支持全局 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一个开发选择是否需要恢复快照。省略 `--check` 可在消费方提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 对照所有者检查已记录的 SDK 启动。省略 `--check` 以确认已获认可的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费方停止的状态下，审核当前文件。`--review <digest>` 会接受已审核的状态，并将先前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚产物恢复或准备经审核的冻结注册表 SDK 转换 |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节和依赖绑定，不执行重新构建或安装 |

每个命令都接受 `--project-dir <path>`。开发者选择仅作用于本机。
监听器在 `sdk dev` 的前台运行；保存选择并不会创建后台监听器。请保持该命令持续运行，或在退出后重新恢复运行。

`recover` 要求存在具有已验证文件所有权的保留转换，且源码应用处于停止状态。配合 `--stack` 时，它还会检查指定的本地技术栈。它会拒绝覆盖不相关的编辑内容，或是在构建或安装中断前未记录所有权的输出文件。恢复操作仅还原字节与绑定，不会重启应用或认证其就绪状态。恢复工作前，请先检查 `sdk status` 和经审核的技术栈状态。

从 Omnitron 0.4.9 开始，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器以及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前最新构建。源码或依赖项发生变更、构建不完整或检查点较旧时，都需要通过 `sdk dev` 重新构建；检查操作本身绝不会安装、构建或重启应用。

SDK 监听使用 Xec Loader 进行文件系统监测。从 Omnitron 0.4.9 开始，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不支持或无边界的监听根目录会生成明确的错误。系统能够检测原子保存、合并多次变更，并在构建完成后处理构建期间所做的编辑。生成的输出和已安装的依赖项不会触发重建循环。取消操作会关闭监听器并等待当前正在进行的构建完成。
请参阅[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*是指包含多个命名技术栈的单个代码仓库。只需注册一次该仓库；子目录配置会将技术栈贡献给该所有者。有关组合与安全合并的详情，请参阅[项目与技术栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一次仓库 |
| `omnitron project configuration list <project>` | 列出拥有的配置来源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入每个源技术栈；可选参数 `--registration` 用于保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 将已导入的来源恢复为独立注册项，且不重启应用 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖关系与覆盖范围警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导程序并报告其基础设施需求 |

别名：`omnitron proj` 的用法与 `omnitron project` 相同。

## 堆栈管理 {#stack-management}

*堆栈*（stack）是项目中的命名环境（典型值：`dev`、`staging`、`prod`）。堆栈将部署与基础设施的作用域限定为项目应用的一个子集。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的所有堆栈（可使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新堆栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除堆栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看堆栈内每个应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 每个堆栈、节点和应用的最新远程传输观测记录，包括其操作 ID 及任何发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前执行的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理员预览或确认[保留容器的观测结果](#revalidate-local)。保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在带有保留容器、正在运行的本地工作树堆栈上预览或确认[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [冷启动后，无需启动应用即可检查本地网关的变更。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储中获取缺失的发布版本，检查目标准入并在本地或远程堆栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动堆栈。显式指定的发布版本将成为持久化的本地选择，后续启动将复用该版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地堆栈并清除其发布版本选择。仅限发布版本的堆栈将拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止后，恢复节点上保留的发布版本。部分成功或未确认的结果将以非零状态码退出。请在 `--json` 输出中检查每个节点的状态。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器，并保留数据卷。添加 `--keep-infrastructure` 可在仅停止应用的同时保留容器和所有权。执行时需使用相同的模式和摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅限应用的维护性停止还会禁用自动应用恢复，并保留已选定的发布版本。后端或所有者重启不会再次启动它；请显式使用 `stack start`。两种停止模式共享相同的权限、审核、执行围栏以及每节点回执。无法确认保留状态的旧版远程节点会阻塞准备阶段，而不会触发破坏性的回退操作。参见[已确认的堆栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启之后 {#revalidate-local}

如果相同的容器已恢复健康，但其观测到的代次发生了变化，管理员可以在正在运行的后端上审核相关证据。这要求本地堆栈已注册并拥有其基础设施、存在保留的分配，以及已有现存的保留启动审批。

```bash
omnitron --json stack revalidate sample dev
```

对比预览中的项目、堆栈、容器 ID 及变更内容。在决定是否确认之前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 审批仍然匹配 | `unchanged` | 已保存的启动审批保持当前状态。 |
| 仅原生观测结果有所不同 | `renew` | Omnitron 使用该观测结果续期审批。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统接收新的观测结果。已保存的启动审批保持不变。 |

如果启动本身需要单独审核，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要进行确认，请将精确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。该操作会再次检查容器。容器被替换，或所有者、配置、入口绑定发生变更，均会阻止确认。这两个步骤都不会启动应用、预配容器、选择发布版本或运行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在带有保留网关容器、独立拥有且正在运行的本地工作树堆栈上，管理员无需停止应用或替换容器，即可审核并重载在两个不同的 40 位 Git 提交之间发生变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`）。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览操作会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件是否与 `--to` 匹配，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（如果先前已确认的重载仅在等待监控协调，则返回 `"adopt"`）以及一个 64 位 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一条私有意图回执，发送一次 `HUP` 信号，等待同一主进程下的替换工作进程就绪，并仅在 `launch` 为 `renew` 时续期已保存的启动审批。如果在确认期间丢失 RPC 确认，CLI 将返回 `outcome: "unknown"` 并以非零状态码退出，且不会自动重试；请在采取其他操作前检查堆栈并重新预览。

对于已禁用的本地堆栈，请在 `--retained-stop <uuid>` 中指定已通过 `--keep-infrastructure` 完成且仍有效的停止操作 UUID。不能同时使用 `--revalidate`。核对所有保留容器的 ID 和启动时间以及 Lua 哈希值。确认时保持提交和停止操作 UUID 不变，并添加 `--review <digest>`。应用仍处于停止状态。网关回执不授予迁移 SDK 或数据库的权限。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留启动计划：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审核的停止操作之后，使用返回的摘要来执行该次精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入以及原生基础设施证据。它会跳过预配、安装配置、迁移、静态资源上传和环境预配；若出现不匹配，则会拒绝启动。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审核。

`stack stop --keep-infrastructure` 会持久化地选定保留策略。普通的启动或自动启动无法静默地将其替换为协调模式。显式的 `--infrastructure reconcile` 是一项需单独审核的预配、安装配置和迁移操作。有关职责边界，请参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告也会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查已通过（可能包含计划的创建或下载）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查通过并不保证数据库迁移或应用启动一定成功。该操作不会执行任何预配或迁移。

本地 Docker 检查包括声明的容器所有权、规格变更、健康状态、镜像与命名卷的可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查目前仍明确处于不完整状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置指的是守护进程当前已加载的配置；编辑项目配置文件后请重新加载它。

### 将已停止的堆栈迁移至已审核节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合条件的构建机器上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取发布版本和接收方的公共主机配置及单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 对已安装的私有配置进行证明，并授权在 Linux 接收方上执行短期有效的被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的凭据安装已审核的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审核已停止堆栈的发布版本与接收方。将返回的摘要传递给 `--review` 会记录该放置决策（确认启动请使用 `stack confirm-start --journal-run <ids...>`）。 |

放置决策用于确定目标位置。启动后请验证运行时健康状况与应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码观测。使用 `omnitron watch status <app>` 检查其注册状态，使用 `omnitron watch suspend <app>` 在进程运行期间暂停观测，并使用 `omnitron watch resume <app> <receipt>` 恢复该注册以响应后续变更。

这些命令接受 `[app]` 参数。未指定应用时，它们将对**所有**受管应用生效。

`start`、`stop` 和 `restart` 仅输出文本，并在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。请使用 `omnitron list --json` 获取操作后应用状态的结构化观测结果。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定应用。全局范围的启动还可以拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止选定的应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止后启动 |
| `omnitron reload [app]` | 逐个子进程地重载指定的受管应用。经典应用会执行重启。当前的批量命令会触发全量重启。 |

请使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）将请求限定到单个进程组。已存在的应用会使用其已注册的启动定义，即使在项目重载之后也是如此。若两个堆栈共享同一个短名称，操作员必须选择完整名称。当缺少已注册句柄时，`start` 和 `restart` 会从其匹配的项目和堆栈中接受声明。如果指定名称的启动操作无法连接到守护进程，它将报错并退出。使用 `omnitron up` 启动守护进程时，也可以同时启动其配置的堆栈。使用 `omnitron stop all` 可操作所有受管应用。这些操作要求守护进程处于可响应状态。在遇到守护进程不可用提示或连接断开后，请务必使用 `omnitron list --json` 确认实际观测到的应用状态，切勿盲目重试。如需显式关闭守护进程，请使用 `omnitron down`。

按名称执行的 `stop` 仅控制当前进程组；它**不会**在已启用的堆栈中持久化保留应用排除状态。随后的堆栈启动或开机恢复仍可能再次启动该应用。请勿将成功的停止回执视为端口或工作负载标识会为替换进程保持可用的保证。`stack stop` 记录的是针对**整个堆栈**的持久化意图；它不能用于在同级应用保持活动时排除单个应用。[作用域所有者契约](./backend-handoff.md#owner-compatibility)提供了更底层的围栏机制，但公开的单应用生命周期尚未暴露该保证。

## 信息查询 {#information}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron list`（别名 `ls`） | 每个应用占一行，随后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时间、Leader、基础设施） |
| `omnitron config [--json]` | 输出解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录写入起步配置。覆盖已有配置需要确认或显式指定 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要指定 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 和 `--service` 可为新的[项目起步模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请参考[注册指南](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中两列传递了单个数字无法表达的信息。

进程池条目（声明了 `instances > 1` 的条目）会运行多个进程，该行仅打印其中一个进程的 PID，因此还会同时显示当前存活的工作进程数：`transform (worker) ×2`。当该数量与拓扑声明发生偏差时，会以黄色显示为 `×1/2`；`doctor` 也会将同样的偏差报告为诊断发现。

当某行没有统计重启次数时，`RST` 显示为 `-` 而非 `0`。监督器按子进程维护重启计数，而进程池并非监督器的单个子进程，因此对进程池行而言，如实的表示是“未跟踪”。若显示 `0`，会使“从未重启”和“未统计”看起来毫无区别。

`UPTIME` 表示该行所打印 PID 对应进程的运行时间，而非整个应用的运行时间。即使应用已持续运行一周，一小时前刚重启过的子进程显示的运行时间仍为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与控制台 **System** 视图相同的有界采集器。具名节点会通过经过身份认证的网格进行查询。JSON 输出包含目标、采集耗时、完整性及完整快照。可检查 `snapshot.unanswered` 获取各采集器的失败详情。退出码 `1` 表示读数不可用、已过期、不完整，或主机时钟超前过多。即便如此，JSON 中仍会包含所有采集成功的指标。

栈启动操作同样会在 JSON 中暴露执行结果。`outcome: "confirmed"` 要求栈处于运行中、所有上报的应用均在线，且不存在缺失的基础设施或节点。部分成功响应会包含受影响的资源并设置退出码 `1`。传输超时则会使结果处于未确认状态；在重新发起请求前，请先检查栈状态与部署历史。

## 监控 {#monitoring}

常驻模式使用独立的 owner 与 backend guardian 服务。有关准备工作、崩溃恢复、系统作用域以及 owner 故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时查看日志。省略 `[app]` 时读取守护进程自身的日志。

| 选项 | 作用 |
| ---- | ---- |
| `-f, --follow` | 持续流式输出新增日志 |
| `-n, --lines <N>` | 显示最近 N 条记录（默认 `50`） |
| `-l, --level <lvl>` | 对 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 指定最低严重级别；使用 `unknown` 或应用自定义级别进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--node <name-or-id>` | 从某个已注册的远程节点读取复制记录；绝不会回退到本地文件 |

生产环境排查时请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与控制台相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 则针对本地机器。JSON 输出会记录日志来源与节点；结果为空并不代表未发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端监控面板，实时展示各进程状态、CPU、RSS 内存及重启次数。按 `q` 退出；不支持 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成的守护进程与应用综合健康报告。省略 `[app]` 时输出完整的守护进程摘要；支持 `--json`，当整体状态为降级（degraded）或不健康（unhealthy）时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器以及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 作用 |
| ---- | ---- |
| `--local-postgres-waits` | 使用本地控制平面 PostgreSQL 配置文件检查聚合等待与表计数器 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可通过 CLI 或 Console 分别清除指标和运行日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可使用默认选项 `--dry-run` 查看所选历史记录的大小。`--scope` 可设为 `metrics`、`logs` 或 `both`。重置会永久删除控制器 PostgreSQL 数据库中所有应用的所选历史记录，包括同步副本。审计记录、文件和远程数据库保持不变。重置后仍可能出现队列中的记录和新记录。

请在两分钟内使用同一会话和范围，通过 `--review <uuid>` 确认一次。如果未收到响应，请使用相同范围和 `--receipt <uuid>` 查询回执。请勿重复重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状态、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应无法覆盖失败的应用级检查。不指定应用名时，将涵盖所有本地应用及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级或不健康状态时，人类可读模式与 JSON 模式均以状态码 `1` 退出；JSON 输出会保留各项独立检查及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器与已注册的 SSH 主机，发现尚未纳入注册表跟踪的 Omnitron 托管进程和容器。在接管现有节点集群时非常实用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整运行中引导式（bootstrap）应用内某个已声明进程池的规模。必须指定进程名称；经典应用与单例进程无法调整规模。数量必须为正安全整数。固定进程池接受 `1` 到配置的 `maxInstances`（未配置上限时为声明的规模）之间的值。自动进程池保留声明的初始规模作为下限，并使用配置的上限；若未配置上限，则默认为初始规模的四倍。

此操作会更改运行时成员数量直至下次重启，不会改写应用配置文件；重启后会恢复为声明的规模，且自动扩缩容仍保持启用。结果会报告所选进程池的实测数量。针对代理程序，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果及 `lifetime: "until-restart"`。如果已派发的请求超时或结果未知，请先检查该进程池状态再重试。

owner 必须通告支持 `processPoolResize@1`。旧版本 owner 会直接拒绝该请求而不会改动应用。仅更新后端不会为正在运行的 owner 增加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面扫描，报告发现的问题、定位问题所需的证据以及相应的修复命令。

该命令直接读取数据库而非经由守护进程，因为即便模式（schema）已缺失，守护进程依然能正常响应 RPC 请求。

**检查范围。** 每条诊断发现的 `id` 都以其所属区域开头，因此下表与实际输出使用的分类列表一致：

| 区域 | 检查内容 |
| ---- | -------- |
| `daemon` | 是否响应、响应速度、近期是否重启过，以及是否正在聚合指标 |
| `app` | 托管应用及其子进程，以及它们声明的端口与实际监听响应的端口是否一致 |
| `disk` | 实例文件系统剩余空间，以及 Linux RAID 或 NVMe 健康状况。[查看存储告警排查](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、健康状态、公开端口，以及脱离栈管理的容器 |
| `db` | 数据库可达性、守护进程所需的表、待执行的迁移，以及出现膨胀而非单纯数据量大的表 |
| `build` | 源码新于构建产物、从未构建过的源码，以及守护进程版本旧于其当前运行的构建版本 |
| `webapp` | 控制台是否正在提供服务，以及其代理能否连通守护进程 |
| `logs` | 当日错误被单一消息主导；大量重复但非单一消息主导；日志行重复存储；某个操作被无限制重试 |
| `alerts` | 已启用但表达式永远无法触发的告警规则 |
| `metrics` | 是否确实有 CPU 或内存读数持续上报 |
| `project` | 每个已注册项目的配置（直接从文件读取而非向守护进程查询） |
| `auth` | 哪些 RPC 方法无需凭证即可响应，以及守护进程是否可从本机之外访问 |
| `doctor` | 自身执行失败的检查项，确保检查盲区绝不会被静默忽略 |

| 选项 | 作用 |
| ---- | ---- |
| `--json` | 机器可读输出（见下文） |

当任何诊断发现的严重级别为 `error` 时，退出码为 `1`，因此可用作 CI 门禁。

**“未发现问题”的含义。** 无法运行的检查项会与已运行且无异常的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

不可达的数据库会导致五项检查无法执行，而无响应的守护进程会导致七项检查受阻。若没有该部分，静默跳过的检查盲区与干净无误的检查结果在输出上会完全相同，从而把运维人员引向截然相反的判断方向。

在 `--json` 输出中，同样的区分体现为两个字段：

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

`ok` 表示“未发现问题”；`complete` 表示“所有检查项均已执行”。只读取 `ok` 字段的门禁检查无法区分真正健康的安装环境与未经完整检查的环境。

每条诊断发现都带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会标明该检查本应报告的 ID，若某项检查涉及多个结果则标注为 `prefix.*`。

`project.config-unloadable` 值得提前了解：当遇到无法加载的配置时，守护进程会拒绝启动，而不是以空应用列表启动；因此该发现相当于提前指出了在对应项目目录执行 `omnitron up` 时会出现的启动失败原因。该检查直接读取文件而非询问守护进程，因为持有数小时前已加载配置的守护进程无法告知你文件此后是否已被修改。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存分布以及挂起中的请求。

| 选项 | 作用 |
| ---- | ---- |
| `--graph` | 渲染实时 DI 依赖图，而非内存/服务信息 |
| `--format <mermaid|dot|json>` | 图输出格式（默认 `mermaid`） |
| `--focus <token>` | 将依赖图限定为指定 token 及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包遍历方向（默认 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在托管应用上调用指定的 RPC 方法：

```bash
omnitron exec api users findById u_42
```

当参数形式类似 JSON 时会按 JSON 解析，否则作为字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（合并项目、栈及单应用级覆盖配置之后），默认会对敏感密钥值进行脱敏。支持 `--json`。

| 选项 | 作用 |
| ---- | ---- |
| `--reveal` | 以明文显示密钥值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计追踪中记录一条日志） |

## 远程守护进程 {#remote-daemons}

对本地与远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 注销远程节点 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias>` | 检查运行中的角色、owner 观测状态及应用进程 |

## 机群操作 {#fleet-operations}

在所有远程节点（以及本地守护进程）之间进行聚合。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个机群的状态 |
| `omnitron fleet health` | 查看整个机群的健康状况 |
| `omnitron fleet metrics` | 查看整个机群的聚合指标 |

对于已注册的 Linux 系统，请参阅[交付与切换](./cluster.md#linux-system-delivery)。
对于应用资产，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（Leader 选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 查看已确认的权威节点、原因、租约新鲜度、epoch 以及按接收方隔离的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作要求在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过无回显终端输入或标准输入存储密钥 |
| `omnitron secret set <key> --stdin` | 显式使用标准输入，适用于自动化场景 |
| `omnitron secret get <key>` | 读取已解密的密钥 |
| `omnitron secret list` | 列出所有键名（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除密钥 |

守护进程在其 SQLite 状态存储中保存加密信封；此前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程独占对密钥库的写入权。被拒绝的 RPC 写入绝不会回退为修改其文件。

省略密钥值即可在终端中无回显输入，或通过标准输入从安全来源传入。输入大小上限为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及位置参数与 `--stdin` 冲突的来源均会被拒绝。位置参数传值仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会暴露密钥。`secret get` 会刻意打印密钥值；仅在确实需要该输出时使用。

请在项目配置中保留引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用限制了哪个应用可以接收该密钥值。切勿将凭据写入源文件、前端构建产物或命令行参数中。静态加密并不能免除保护密钥库口令、状态备份和主机账户的责任。

远程部署会通过 Xec 的 SSH 标准输入通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令行参数中。现有的部署租约仍会对这些操作进行隔离防护。节点配置会物化为私有文件（0600），以便应用能够独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用自身仍必须避免打印密钥值。失败或中断的迁移不会自动重试：在决定是否重新运行之前，请先检查其账本记录。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（依据 `OMNITRON_DEPLOYMENT_TARGET` 进行检查——请参阅[验证部署回执](./releases.md#deployment-target)），或执行原生的经过审核的不可变发布包替换：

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

您也可以通过 `omnitron stack start <project> <stack> --release <id>` 直接部署或回滚已构建的发布包。恢复到先前的发布包时，只需使用先前的 ID 执行相同的审核工作流。对于本地栈，请参阅[固定本地栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 为保留的拒绝命令：它们会以非零状态码退出且不更改任何应用，因为其原有的单应用路径既无法安装指定版本，也无法恢复更早的构件。相应的 RPC 变更请求同样会在修改数据库或进程之前予以拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用构件而不进行分发或启动。要构建包含源码提交、清单和门禁检查的发布包，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示此机器上每个 Tor 容器的 Tor 隐藏服务 onion 地址，或限定查看单个 `[project]` 和 `[stack]`。支持全局 `--json`。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理根据每个应用的 `omnitronConfig.infrastructure` 置备的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 置备并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的栈并显示其本地容器或远程单节点观测结果。[读取清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看单个或全部基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL Shell 或单次执行 SQL。该命令返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis Shell 或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的栈所有者（`OmnitronProject`）预览（`--dry-run`）、执行（使用 `--keep-infrastructure` 停止应用后配合 `--review` + `--request-id`）或检查（`--status`）迁移。在独立生态系统中未指定 `--stack` 时，按依赖顺序运行工作区 `pnpm run migrate` 脚本。请参阅[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重建所拥有的容器。 |

直接对基础设施执行变更操作需要独立安装环境。对于声明了命名栈的项目，请使用项目与栈生命周期来置备或移除容器。已纳管的节点需要通过集群生命周期协议完成准入。直接容器操作在移除前会校验所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 检查单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在不覆盖并发编辑的情况下替换其已审核的修订版本 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化一个稳定的已审核请求而不执行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并单次启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从已审核的检查点继续执行，且不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执而不派发新工作 |
| `omnitron pipeline run <id> [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 检查步骤、尝试次数、状态、保留的输出以及可选的 Shell 回执校验 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所属执行完成 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据，而非源码替换。失败、已取消及中断的运行都会使状态命令返回非零退出码。有关定义、限制和恢复行为，请参阅[Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不带参数时备份本地所有已预配的堆栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获指定存储桶的当前对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获指定堆栈的 onion 身份密钥 |
| `omnitron backup full` | 遍历本机上的堆栈数据库、已声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、堆栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（全部）数据库或 `full`（完整）轮次配置定时备份 |
| `omnitron backup schedules` | 显示已配置的定时计划、最近一次结果及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时计划 |

若要从周期性的 `all` 或 `full` 轮次中省略某个本地数据库，请在拥有该定时计划的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每个轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

进行资源备份时请显式指定项目和堆栈。在应用写入器停止期间保留的基础设施仍然可寻址。守护进程会验证容器所有权并使用其不可变 ID。归档索引会记录项目、堆栈和存储桶；当原始位置不可用时，恢复操作会直接拒绝执行，而不会选择其他堆栈。不含来源元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建备份和恢复操作需要管理员权限。CLI 与 Console 客户端共用 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标的状态，包括未声明的存储桶清单和失败情况。它覆盖接收请求的守护进程上已预配的资源；不会自动联系远程守护进程。MinIO 存储桶清单来自堆栈中声明的 `buckets`。显式产物捕获则可以指定同一已预配服务上的其他存储桶。

对象内容会以受限并发度流式传输通过共享备份管线。每次操作都拥有独立的私有凭证目录；凭证不会出现在宿主机命令参数中。仅在传输与归档验证均完成后才会发布快照。复制期间若发生清单变更、出现不支持的对象名称或在可移植文件系统上发生名称冲突，都会导致显式失败。

这些对象归档仅保留当前字节内容，不保留 S3 版本历史、策略、对象元数据或标签。完整轮次并非跨服务的原子快照。若需要应用级一致性，请先暂停写入器。恢复操作会覆盖已归档的键，保留其他键不变，且要求目标存储桶已存在。如果恢复过程被中断，请先协调目标端状态，再恢复写入器运行。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一的截止时间。每次转储或恢复的默认数据库传输时间预算为 30 分钟。请按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在各个守护进程上进行配置。目标文件以独占方式创建；绝不会覆盖已有文件。在确认发布成功之前，文件内容及其所在目录都会执行同步刷盘。如果无法确认发布或索引是否成功，完整的目标文件将被保留，且错误信息中会指出该文件路径及不确定状态。重复执行操作前，请先检查该路径和备份索引。

历史 `.meta.json` 记录仅在 SQLite 索引持久确认相同的身份和元数据后才会被移除。若出现数据库错误、记录冲突或文件移除失败，源文件将被保留以便后续重试。这能保护索引的完整性，但并不验证归档是否能够成功恢复其应用数据。

失败的请求、部分捕获以及空捕获轮次都会返回非零的 CLI 退出状态码。恢复和定时计划变更操作需要明确的确认响应。读取类命令能够区分诊断数据缺失与索引为空的情况，且在没有任何备份或定时计划时仍会显示未覆盖的堆栈。此前失败的定时轮次在原本成功的 status 查询中仍会作为警告保留显示。

`omnitron backup schedules` 会在定时计划及其上次结果旁报告生效的数据库传输时间预算；`--json` 会返回相同的诊断数据。超时即视为操作失败，绝不会被视为成功的部分备份。PostgreSQL 恢复会忽略个人的 `psql` 启动文件，并在遇到第一个 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已应用到目标库的语句：恢复操作并非单个事务。在决定重新恢复或采用其他方式恢复之前，请保持写入器处于停止状态并检查目标数据库。

本地 Docker 客户端退出并不证明其容器内命令已经停止。管线会报告未解决的清理状态，而不会声称进程已终止。数据库预算适用于该守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档有各自独立的限制。目前尚未实现按数据库覆盖配置以及经过验证的容器内 exec 终止机制。

### 检查与协调单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们与控制器使用相同的回执；不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 列出未完成的备份与恢复尝试。传入完整 UUID 时，它会读取该次尝试的详情，包括其终态历史。检查操作为只读。取消和协调操作需要管理员权限以及此前检查时获取的精确修订号。陈旧的修订号会直接失败，而不会拉取新修订号并重试操作。

`reconcile` 会观察同一次执行，绝不会重复执行转储或恢复。`cancel` 会请求执行所有者停止该次尝试，并等待有时限的确认。一次成功的协调可能会返回 **failed**（已失败）的备份：这意味着已确认其执行停止，而非已创建归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审查的尝试会保留其资源占用声明。当容器创建未得到确认时，这两个命令都不会提升不完整的归档，也不会虚构容器 ID。

在基于 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已经结束；`unknown` 回执表示已超过截止时间，且执行状态仍需协调。操作 UUID 会将回执关联到包含传输阶段和归档字节数的守护进程诊断信息。在更早的构建版本中，若回执仅报告 `BACKUP_FAILED`，请查找对应的定时轮次或守护进程错误。

### 审查未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 来允许发起新的备份，同时不对旧备份是否成功、失败或停止做出断言：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录已认证的操作者、原因、时间戳以及被审查的修订号。其状态仍保持为 `unknown`；不存在完成证据或经认证的归档。现有归档与未决定的暂存文件会保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以申请占用该数据库，但在原生协调确认旧执行已停止或已不存在之前，针对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍拥有该次尝试的所有权或正在准备运行时移交时，会拒绝审查请求。`backup operations` 会继续显示已审查的未知状态尝试。

零退出状态码仅确认审查决策已提交。如果响应被中断，请检查原始回执，而不要使用更新的修订号重复提交决策。取消和协调操作仍保留各自的结果检查机制。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求通过正常生命周期停止所有托管服务、具备已记录所有者的干净关闭状态与原生进程证据，并且所选运行时支持备份审查。该命令本身**不会**停止服务。走此路径前请准备好维护窗口和回滚方案；在支持该功能的控制器上，常规在线命令无需停机。

一旦记录了审查，运行时选择、后端替换和恢复操作都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用发布版本或执行所有者回退到先前版本，回滚也必须保留兼容的后端。这是一项准入决策，而不是对缺失执行回执的修复。

定时计划在守护进程重启后会持久保留；在守护进程停机期间不会运行。正在进行的捕获、恢复以及定时保留操作会阻塞后端移交。准备阶段会暂停定时计划准入，若移交中止，则会重新启用已持久化的定时计划。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离保护。归档删除是异步执行的，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复和删除操作是串行化的；相互独立的归档之间则保持独立。只有在相关文件和索引条目均被移除后，删除操作才会返回确认。若删除失败，重试前请先检查报告的 ID：文件可能已被删除，而索引中仍保留着未完成的清理状态。列表查询操作绝不会隐式完成该删除。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩 Deployment 副本数 |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册用于集群运维和远程部署的物理机或虚拟机。与 `remote daemons` 不同——节点是 SSH 目标主机，其上可能运行也可能未运行守护进程。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron node list`（别名 `ls`） | 列出已注册节点及最近一次观测到的连通状态。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（见下文选项） |
| `omnitron node update <id> ...` | 更新节点配置 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（若省略则检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中的可用 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未校验指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从一个已纳管的工作节点入队并验证一条[标记测试事件](./observability.md#alert-drill)。需要管理员权限。 |

在集群自动化场景中使用 `omnitron --json node list`。每个节点包含其完整 ID、端点、运行时、标签以及最近状态。状态为 null 表示控制器尚未获取到观测结果。该命令同样适用于旧版控制器。

解析原始节点检查结果的浏览器端和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每条观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。查看或编辑节点时，内联密钥会显示为 **保留已存储的密钥**（Keep stored key）。更改节点的主机、端口或 SSH 账号时必须显式选择凭据。现有的内联密钥会在启动期间迁入密钥库（vault）。如果密钥库不可用，系统会保留原始凭据以便恢复，同时控制器会上报待迁移状态。

除非指定 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、数值和归一化标签，将源端保留的采样数据与 PostgreSQL 进行比对。匹配的样本会被复用；缺失的样本会通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才认可回执凭证。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，可接受范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含统计计数、未解决的源端行以及一个 `continuation` 对象。可使用 `--after`、`--through` 和 `--epoch` 从其 `after`、`through` 和 `epoch` 处继续。确认失败后，可使用相同的游标重试。重复执行已完成的修复不会产生新样本。

源端必须支持对账协议。没有未校验条目的旧版节点会以空操作（no-op）响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经过审核的维护工作进程；该命令不会静默执行 SSH 代码。请参阅[历史指标对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 选项 {#omnitron-node-add-flags}

| 选项 | 必填 | 默认值 |
| ---- | ---- | ------ |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隐藏终端输入提示，或从管道读取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码输入提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不更改节点。从管道读取时会持续读到 EOF；末尾的一个 LF/CRLF 会被移除，而空格会保留。输入上限为 64 KiB。机密信息绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式更改，否则提供的机密信息将归属于节点已注册的认证方式。因此，已采用密钥认证的节点可直接接收密钥口令，无需重复指定 `--ssh-auth key`。

## Webapp（控制台 UI） {#webapp-console-ui}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动控制台并启用自启动；`-f, --force` 会显式替换属于当前实例的容器 |
| `omnitron webapp stop` | 停止当前实例的控制台并禁用自启动 |
| `omnitron webapp status` | 读取容器状态与发布地址 |
| `omnitron webapp open` | 打开控制台，如有需要会临时启动它而不改变自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供统一的控制台生命周期管理。启动操作会使用提供服务的守护进程的本地管理员套接字，及其已配置的端口和发布策略。状态检查和停止操作会独立检查 Docker，因此后端故障不会妨碍停止其控制台。正在进行的已审核运行时更新会保留对控制台的更改权限，直到其回执达到终止状态。这些本地生命周期操作使用原生 macOS/Linux 文件锁。

这五个命令均支持全局 `--json` 选项。构建输出包含 `distPath` 和 `durationMs`；构建器子进程的输出会被捕获。启动命令会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止命令会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。打开命令会等待系统浏览器启动器，并报告 `browserOpened` 以及是否先行启动了控制台。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败且可能已造成部分变更）以及 `"applied"`（控制台操作已完成，但后续步骤失败，例如打开系统浏览器失败）。`applied` 结果不会回滚。请在重试前执行 `omnitron --json webapp status` 检查状态。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 查看知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ------ | ---- |
| `0`  | 成功 |
| `1`  | 一般性失败（RPC 错误、配置错误、门禁检查失败或阻塞项） |
| `2`  | 守护进程不可达、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配，或 `stack diagnose` / `release status` 证据不完整 |
| `3`  | 鉴权失败 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这些退出码足以驱动任何 CI 或智能体流水线。

## 使用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 配合管道接入 `jq` 实现任意脚本化检查。
- **`omnitron logs my-app -f --grep error`** — 在高频匹配模式下收窄实时日志跟踪范围。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数需使用带引号的 JSON 字符串。
- 在执行 `up` 之前先运行 **`omnitron status`** — 检查当前已在运行的服务，避免意外重复启动。
- 在智能体工作流中使用 **`omnitron --json`** — 切勿解析带样式的终端输出，其格式并不稳定。

## 发布版本 {#releases}

`omnitron release` 会基于项目和运行时提交构建并校验产物。有关构建、证明（attestation）、产物库传输及保留策略相关命令，请参阅[发布版本与校验](./releases.md)。

使用 `omnitron release status <project>` 可查看当前的栈状态、节点可达性、应用数量及其最近一次记录的部署信息。`--json` 会携带相同的证据。退出码 `2` 表示结果不完整（包括当前发布版本标识未上报的情况）；绝不能将其视作“未部署任何内容”。`release list` 和 `show` 描述的是控制器中的产物及审计历史，而非断言这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会显式对每个栈保留的归档文件、引导程序（bootstrap）及上报的框架构建版本执行只读检查。它不会重启应用，也不会改变其启动证据。归档文件的 SHA-256 和字节数会标识出每一个匹配的目录发布版本；文件修改、匹配歧义以及不可用的节点后端均会如实呈现。JSON 会将这些结果保存在 `installed` 字段中，与已校验的启动回执和审计历史分开。引导程序匹配仅属于部分校验，不能证明所有已安装或已加载的代码均一致。该操作对只读访客（viewer）角色开放，并受限于节点、归档文件及时间限制。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程技术栈上运行项目的账户工具。`--username` 创建一个账户并将其生成的密码存入密钥库；`--show` 和 `--census` 用于检查。`--remove` 需要提供账户 ID。项目自身提供其角色模型与工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置有时限的锁；`off` 释放锁。 |
| `omnitron remote restart <alias> <app>` | 重启已注册远程守护进程上的指定应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入已密封的 Linux 构建产物。相同的导入会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并启动资格验证。`--stage` 分发匹配的目录构建产物。`--apply` 在所有节点通过资格验证后提交计划。`--wait` 跟踪资格验证或激活过程。使用 `--request-id <uuid>` 进行幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动已审查的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划及每台服务器的结果。使用 `--wait` 进行跟踪。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核查不确定的结果（在针对较新的已密封提交进行协调时使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨版本保留不可变静态资源池。参见[不可变静态资源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用于对遗留基础设施绑定进行双向 Ed25519 + X25519 审批的本地 Unix 套接字托管工作流。参见[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 和适配器就绪状态。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。参见 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数。工作区有未提交修改时需要使用 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成密钥库密钥但不打印其值。`--bytes` 接受 16–1024，默认为 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在密钥库键之间复制值但不打印该值。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 检查远程主机服务而不做任何更改。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。涉及凭据的配置键将被拒绝。 |
| `omnitron audit` | 按时间倒序列出控制面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 继续翻页；不要同时使用两个游标选项。`--limit` 接受 1–500，默认为 50。 |

账户清理模式归属于项目自身的工具：`--leftovers` 执行清查，`--leftovers rehearse` 在会回滚的事务中预览删除效果，而 `--leftovers apply` 请求提交实际的删除操作。在执行清理之前，请先检查清查结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。CLI 和 Console 会在应用计划之前显示它们的 ID、修订版本和资源。已完成的归档仍然可用。已结束的尝试无需取消；发生变更或新启动的活跃尝试需要重新审查。自动回滚不具备取消在规划之后启动的备份的权限。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据其回执恢复套件激活状态。请使用相关操作生成的回执；恢复操作既不是全新发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用技术栈管理主机自有入口。由清单驱动的操作使用 `expectedGeneration` 进行比较并交换（CAS）检查，从而确保过时的计划不会覆盖较新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理设置
- `omnitron --json infra ingress status` — 读取已配置和观测到的代次、`ownerRevisions` 以及 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存加上真实的 `nginx -t` 校验（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布加上回环确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除单个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚单个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入之前，回滚初始序列为 1 的遗留源站接管
- `omnitron --json infra ingress recover` — 协调中断的发布或接管日志

有关清单模式和接管前置条件，请参见[主机自有公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控维护窗口，请保留所有者的域名、TLS 和保留端口，并为每条路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者仍保持各自路由不受影响。请保留先前的代次和维护所有者修订版本，以便后续执行 `infra ingress restore`。仅在私有就绪检查通过后再开放流量。恢复入口只会改变路由，不会影响应用进程或数据。维护状态在守护进程重启后依然保持，直到显式执行新的发布或恢复操作为止。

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

有关密码输入、账户分页和原子角色变更，请参见 [Console 访问](./access.md)。有关独立验证的主机指纹固定、会话所有权及 `Ctrl+]` 断开连接，请参见 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线启用主机上签署已审查的注册请求。提供 `--key-file` 和 `--output` 以写入公开的已签名注册信息。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自正在运行的守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，支持延续游标 |
| `omnitron access create` | 创建账户，从隐藏提示符或标准输入读取密码 |
| `omnitron access role` | 比较并交换（CAS）角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 Shell |
| `omnitron terminal list` | 列出当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭拥有的终端会话 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。子命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择输出为归档文件还是还原目录；`archive-formats --node <source> --to-node <destination>` 用于探测节点对支持的格式。有关参数标志、示例、所有权、限制与恢复说明，请参见[文件工作区](./files.md)。

技术栈的 stop/status JSON 包含一个带有逐节点确认信息的持久化 `stopOperation`。丢失的响应视为未确认，在所有必需节点都确认停止之前，CLI 将以非零状态退出。有关重试、现有分配绑定和升级前置条件，请参见[已确认的技术栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的功能说明
- [守护进程](./daemon.md) — `up` / `down` 的实际执行内容
- [服务参考](./services-reference.md) — 每个 CLI 命令所面向的 RPC 接口
- [Console](./console.md) — 对应的图形界面
