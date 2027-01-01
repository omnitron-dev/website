---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、查看审核授权的内容，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单个可执行程序。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移可以在没有守护进程运行的情况下执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页对应[API 索引中的源代码修订版本](../reference/api-index.mdx)。部分命令需要比已发布包中版本更新的控制器。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 你想了解什么 | 查看位置 |
| --- | --- |
| 是哪份代码发起了请求？ | CLI 版本归属于运行该命令的机器，即使是远程请求也是如此。 |
| 整个节点是否都已完成更新？ | 对比每个 backend、owner 和 guardian 行中的包和 Git 提交。backend 交接后，其他角色可能仍停留在较早的构建版本。 |
| 观测结果是否是最新的？ | 在解读进程状态之前，先检查 **Owner RPC**、观测结果的时长以及 owner 纪元（epoch）。 |
| 为什么正在运行的应用没有 PID？ | 一个组可以包含多个进程。展开终端宽度并查看缩进的进程行，了解其名称、状态和 PID。破折号表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 确认健康状态和发布版本。处于在线状态的进程仍可能在等待依赖项就绪。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失证据。若用于自动化脚本，请请求 `omnitron --json remote status edge` 并检查返回的角色和应用代次（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此构建器仅生成只读命令，名称仅保留在您的浏览器中。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取快照，然后等待同一组进程出现两次健康观测结果。请将 `reports` 和 `dev` 替换为您的项目和栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能会有替换进程上线。CLI 会检查每个进程的代次、PID 和重启次数，以及发布版本、启动和基础设施证据。一旦身份发生变化，就会重新开始一轮成对观测。超时不会对栈进行任何修改。

如果缺少前置条件，请在决定启动前[检查计划中的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。您也可以[在 Console 中查看相同的范围](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量                           | 作用                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 机器可读的 JSON；禁用加载动画与样式输出                |
| `--version`                               | 打印 CLI 版本                                          |
| `--help`                                  | 按命令显示帮助信息                                     |

支持 `--json` 的命令会在标准输出（stdout）上返回单个 `{ "ok": true, "data": ... }` 结果；错误则在标准错误（stderr）上返回 `{ "ok": false, "error": ... }`。机器可读输出是一项显式操作契约。不支持该标志的命令会在**加载或执行操作之前**拒绝该标志，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 以及 `outcome: "not-started"` 退出；它们不会在执行完操作后再抱怨输出格式不受支持。这也同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

若声明支持 JSON 的命令返回时未产生结果，则会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：请先检查状态再重试。有限执行命令会在退出前验证输出并排空 stdout 和 stderr，从而确保大型日志导出在通过管道传递给其他进程时保持完整。请同时检查 JSON 结果和退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **Backend 安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **操作系统托管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **控制器构建与发布** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓扑** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **应用生命周期与监听** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **信息与系统** | `list`（别名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **扩缩容** | `scale` |
| **诊断与存储** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **数据库架构（Schema）** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **机群（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关预备](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口（Ingress）** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问控制与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式采集私有 SQLite 中的引导依赖声明。该命令需要 admin 权限，使用受限的独立读取进程，并在保留最近一次成功元数据的同时返回每个应用的失败信息。viewer 角色仍可读取拓扑图。请在重新构建应用或依赖项后执行刷新；使用 `project topology` 或 `topology show` 查看源码/采集时间及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 读取独立拥有的本地栈中已准备候选版本的声明。管理员可以在上一版本运行期间进行采集。参见[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 会将该栈声明的 `capacity` 策略与已配置、已就绪及计划中的副本数进行对比，并可选择将符合条件的新增项暂存到拓扑草稿中。

`omnitron topology show <project> <stack>` 读取已配置、期望和观测到的部署位置。`export` 输出可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行验证；`apply <project> <stack> <plan-id>` 接受该目标方案。接受方案不会更改可执行配置，也不会运行迁移。参见[拓扑审查、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择前缀迁移，`down --steps N` 回滚末尾若干步。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装环境。对于集群控制器的数据库架构变更，请使用经过审核的 backend schema 工作流。参见[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 会报告正在运行的守护进程是否支持常驻执行（resident execution）。`backend upgrade <sealed-dist> --check` 用于验证候选制品与回滚制品。不带 `--check` 时，它仅替换常驻模式（resident-mode）的后端。`backend abort <checkpoint>` 用于在退役（retirement）前取消准备阶段；`backend recover <checkpoint>` 会拒绝抢占无关的在线后端；当启动选择（startup-selection）发布过程被中断时，它可以协调并接管已验证的后继版本。在公共后端 API 不可用时，可传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）对中断的激活进行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。对于托管的 macOS 用户安装，如果其恢复的已准备源（restored prepared source）已发布就绪证书，随后在 `unconfirmed` 挂起状态下退出，请运行 `omnitron --json backend recover --certified-source --check` 检查已认证记录，并运行 `omnitron --json backend recover --certified-source --review <sha256>` 授权同一版本的继续执行；请勿将其与检查点参数或其他恢复标志组合使用。同时传入 `--review` 与位置检查点参数会被拒绝，以防止检查操作意外触发恢复执行。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中而不立即激活。`omnitron backend installation --json` 用于报告其启动选择和未完成的激活状态。`omnitron backend select <sha256>` 仅在后端与执行所有者（execution owner）均已停止时选择一个已安装的发行版。正在运行的安装实例应使用 `backend upgrade`；它会在就绪后提交该选择并保留回滚版本。稳定的启动器路径为 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随所选的 CLI，同时保留用于恢复的独立管理引导程序。如果先前的更新使启动器停留在旧版本上，请使用当前 CLI 运行 `omnitron backend launcher --json`。这会在安装锁下验证所选的已安装运行时并原子性地刷新启动器。它不会选择其他后端，也不会重启服务或应用程序，并且会拒绝存在未完成激活的情况。常规的帮助和版本调用仅读取私有选择记录，而不会重复完整的后端制品准入校验；不过，后端启动和状态转换仍会验证完整的封装运行时（sealed runtime）。

在安排执行所有者重启之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

输出结果会标明当前发行版、拟议发行版以及迁移范围；当支持直接冷 A→C 替换时，其 JSON 还会报告 `directPairRestartProtocol: 1`，并且对于在所有者切换前需要重新投递或检查回执的用户服务控制器托管应用，会报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。你可以在应用程序在线时运行此检查。执行选择操作时，会在后端和所有者停止后于安装锁下重复这些检查。在禁用集群协调的独立受管工作节点上，系统会比较两个发行版中完整的 SQLite 迁移注册表。控制器、已注册工作节点以及没有明确受管角色的安装实例则会同时比较两个注册表。工作节点迁移发生变化时，需要单独执行数据过渡。冷选择检查成功并不代表实时所有者（live owner）兼容；该项判断请使用 `backend upgrade --check`。

热后端审查（warm backend review）要求控制器和守护程序（guardian）均支持 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经审查的控制器、配置摘要以及精确的备份尝试记录。应用升级时，只能通过其日志修订号取消这些归属明确的尝试。候选版本在退役前仍会验证冻结的检查点；审查本身不会发布恢复证书。未知结果和新的备份尝试会阻塞本次转换。独立的升级命令会在该次命令执行中执行全新的准入检查；单独的 `--check` 仅用于检查，并非持久性批准。Fleet 和 local-sync 计划则会在多次调用之间保留其经审查的授权状态。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime>` 会记录一份私有转换计划。`omnitron backend guardian apply <plan>` 会在保留执行所有者和应用程序进程的同时应用或恢复执行该计划。现有的后端发行版会在更新后的 guardian 下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过明确审查的兼容新增项保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁下应用或恢复执行该计划。回滚之后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将同一个已应用的扩展绑定到修正后的候选版本，同时检查原始运行时和精确的数据库历史。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其两个封装发行版之间执行升级或回滚时，要求必须使用该精确的已应用计划。旧版桥接、已变更的定义、外部数据库以及本地节点 schema 转换均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在已完成主数据库扩展后准入冷选择。它会检查私有发布的回执、原始封装发行版、实际数据库以及完整的迁移历史。后续候选版本必须具有与计划目标完全一致的主节点和普通节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际执行选择仍要求后端和执行所有者处于停止状态。`--check` 还会执行常规的基础设施审查，并在存在未解决的其他操作时拒绝通过。

请使用候选版本的 CLI 运行 `backend upgrade --check`。它会在排空（draining）或委派之前检查执行所有者声明的生命周期契约；不兼容的执行所有者需要进行有计划的所有者转换。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 执行所有者崩溃后的恢复 {#recover-after-an-execution-owner-crash}

执行所有者非正常退出可能会留下仍在运行的应用程序进程。新的执行所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一引导周期内的非正常退出回执。在停止存活的应用程序之前，请先保留崩溃证据，并准备特定于节点的排空与回滚计划。

在使用 launchd 的 macOS 或使用 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔的列表提供崩溃前记录的每一个应用程序、工作进程及后代 PID，包括非 Node 进程。该计划会绑定进程生命周期、主机引导记录、已配置服务、控制器日志以及非正常所有者退出回执。Linux 还会记录配置的 cgroups；macOS 会记录 launchd 域、原生引导会话、观测到的后代进程及其保留的进程组。该命令仅写入私有的计划/封装记录；它不会打开 SQLite、停止服务或向应用程序发送信号。已变更或旧版未封装的计划需要重新准备。

在经过单独批准的排空操作之后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧的执行所有者身份已终止、两个已配置服务均已停止、观测到的所有权进程组为空、每个已记录的进程生命周期均已结束，且内核中不存在执行套接字。未知或不完整的观测结果，以及发生变更的配置、日志、引导会话或计划都会拒绝恢复。仅当能够证实为陈旧的所有者套接字时才可将其移除。原始的非正常退出回执会被归档，绝不会被修改以伪称正常关机。

在 macOS 上，该项证明覆盖所提供的进程身份、观测到的后代进程以及保留的进程组。普通 launchd 用户不具备与 cgroup 等价的隔离约束：若某个进程此前已脱离并重新归属于其他父进程，且从未被记录在该进程队列中，则无法可靠地发现它。请纳入独立记录的后代进程并对排空过程进行审计；切勿将进程名称搜索结果为空视为证据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导隔离边界（boot fence）使用 `kern.bootsessionuuid`，并与进程生命周期检查共用该机制。在同一个内核持续运行期间，历史上的 `kern.boottime` 文本可能会发生漂移；时间戳变化绝不能证明发生过重启。即使文本不同，脏的旧版回执也必须进行显式协调。新计划会绑定当前 UUID，同时保留完整的原始回执及其哈希值。基于 boot-time 文本的旧计划必须重新准备。真正干净的旧版回执仍符合正常启动的条件。只要对应 PID 仍然存活，旧版或格式错误的日志写入器（log-writer）身份就会保持未确认状态；诊断信息会说明这种不确定性，且仅在原生层确认进程已终止后才会继续恢复。

兼容的替换执行所有者会在启动应用程序之前，在内核锁的保护下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已锁定的文件描述符；进程终止时会自动释放该锁，而无需删除锁文件或信任陈旧的 PID。持久化的消费记录还可以在最终确认发布失败时防止重放。这些私有记录用于防范意外的竞态条件和中断的恢复流程；它们并非针对具有相同文件系统 UID 的其他进程的防篡改证明。

启动失败后需要准备新的计划并收集新的原生证据。不具备此恢复契约的旧版运行时，只有在替换版本完成一次真正干净的关机后才能恢复。切勿在再次发生执行所有者崩溃后承诺无条件的旧二进制回滚。孤儿进程的自动接管尚未实现。

另请参阅[要求、首次转换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生构建产物的验证。`omnitron runtime update` 负责本地监管服务、Console 以及已记录技术栈的受审切换。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下，验证封装文件、链接、可执行权限位及主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已验证的候选版本，并记录当前安装、技术栈选择、基础设施及恢复计划 |
| `omnitron runtime update apply <digest>` | 重新检查并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。若提供摘要，还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、启动或重放操作的情况下，接受已完整观测到正在提供服务的候选版本 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入，或在进程切换后恢复并检查先前的安装 |
| `omnitron runtime update reserve <directory>` | 在构建前，在本地清理锁下注册临时构建工作区 |
| `omnitron runtime update discard <directory>` | 在不再需要时释放并移除已注册的临时构建工作区 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update` 期间向 stderr 输出以换行符分隔的进度事件。对于干净的 Omnitron 检出目录中未变更的开发范围，`pnpm exec xec update local-auto --status` 用于检查当前回执，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 则通过 `local-sync` 预览或应用下一个符合条件的提交。

要在本地更新期间查看进度，请运行 `omnitron runtime update status`。智能体可以使用 `omnitron --json runtime update status --journal`，即使在守护进程停止或候选版本不可用时也能读取回执。`receipt.phaseEnteredAt` 记录更新程序首次进入每个阶段的时间。如需获取已验证的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新前，请审查返回的作用域、就绪条件及恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行切换，且可能会重启列出的应用。若响应意外中断，请通过 `pnpm exec xec update local-sync --status` 进行检查；切勿重复执行状态不确定的操作。如果候选版本已经在以受审状态提供服务，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。如需回退恢复，请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须仅对当前用户私有。对于同一提交和原生 Node 构建方，Xec 会复用已验证的运行时；若检出内容发生变化，则需要重新准备。在开发检出目录中，它还会自动发现与该精确提交、平台、架构和 Node 版本匹配的已完成本地发布构建。相关字节在使用前会于本地完成验证，无需再次构建、复制归档或发起 CI 请求。若所选构建产物无效，验证将直接失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：** 主机准备阶段会保留其已验证目标的进程本地文件系统证明。复用时会检查每个条目的标识、权限、所有权及变更时间，而无需重新读取相同内容。文件、链接或清单一旦发生变更，该证明即告失效；恢复旧字节也无法使其重新生效。新进程或独立副本均会独立执行验证。序列化路径和 SHA-256 绝不能作为跳过验证的授权依据。

打包过程最多同时复制四个独立包。安装过程最多同时刷盘 16 个常规文件，随后在其后代条目之后再刷新目录。每个阶段在返回失败前都会等待其已准入的 I/O 完成，且仅在验证和持久化均成功后才发布安装。这些并发上限在减少串行工作量的同时，不会改变备份、实时状态或回滚准入逻辑。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，只要封装运行时安装完成，`local-stage` 就会立即返回安装回执。`local-sync` 会返回已准备好的计划以供审查。临时构建目录由独立进程负责回收。检查清理状态时，请保持相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其上次移除尝试及任何错误信息；或者运行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` 来检查并清理 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时（会保留最新的 5 个版本、近期访问过的目录树，以及活跃/回滚/Docker 引用的版本）。中断后可运行 `pnpm exec xec update local-cleanup` 恢复清理。干净的本地提交会复用 `.runtime-build.lock` 下已验证的冻结 `node_modules` 目录树，且构建空间检查会自动检测 macOS 磁盘映像底层卷（可通过 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 的容量下限，限制在 1–8 GiB 之间）。辅助性的 Xec 更新子命令还包括 `xec update revalidate`、`xec update reattest`、`xec update deploy` 和 `xec update host-auto`。工作进程在移除前会检查目录标识和构建锁。在整个清理过程中，已安装的运行时和更新回执始终保持可用。

准备阶段对正在运行的任务而言是只读的。其计划会明确列出应用更新时可能取消的本地所属备份尝试。恢复操作、未知结果以及未确认本地所有权的操作仍会阻塞准入；它们绝不会被视为已成功取消。

已准备应用的健康状态在最终验证完成前始终作为验收底线。执行 `apply` 时，若健康状态恶化，会在准入或进程变更前遭到拒绝；已审查的计划不会被替换为更弱的基线。仅健康状态改善会保留原摘要。其他变更（包括应用代数、配置、角色和基础设施）仍需通过现有检查。冷启动基础设施预览会验证保留的项目检出网关代数，并使用带类型的 `issue` 代码（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）标注拒绝原因，从而将不健康或未验证的对等服务与网关本身区分报告。这并不会使工作进程轮换与早期计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留其完整的完整性摘要。比较其重启意图时仅排除项目的 `loadedAt` 时间戳，因此重新加载完全相同的定义不会使计划失效。配置、启动顺序、环境变量、发布版本选择以及所有者/清单标识仍然保持绑定。

最终验收会在统一的 15 分钟截止期限内观测角色、应用、健康状态、源码监听、保留的启动定义、Console 以及原生容器。明确处于待定状态的启动或就绪观测可在该预算时间内趋于稳定。意图变更或外部所有权会立即触发拒绝。读取丢失或观测超时会记录为 `recovery-required`，而不会自动淘汰可能健康的候选版本。请检查回执并协调完整的服务状态，或请求恢复；这两种操作均不会重复执行状态不确定的启动。

包含 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告已超时的预算。当某个子系统提供了待定观测时，`details.lastObservation` 会标明其阶段、原因以及任何已报告的 PID。离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可标识待定的 Console 发布。`applications` 观测可指出正在等待新进程代数的应用。

应用已审查的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和结束的时间。一旦旧 Console 释放其地址，控制器就会启动该同一容器并通过 HTTP 读取其构建标记。丢失的 Docker 响应会根据已记录的 ID 进行协调。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在原始 nginx 容器仍占用 Console 名称和端口时即已停止服务。在此情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用启动。同一错误也可能在此构建上阻塞恢复流程。在安排运维人员辅助恢复之前，请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供服务的构建版本。在确立服务身份之前，请保留现有容器及其配置。

包含 `d1068168` 构建的协调器会在受监管关闭后验证是哪个容器持有公共名称。它会在启动所选控制器之前，按完整的 Docker ID 释放已审查的前任容器。如果 Docker 丢失响应，恢复流程会使用同一淘汰回执来观测该 ID。公共名称处若存在不同的容器，则会阻塞该操作。重新检查已就绪的分配时，会保留其首次就绪的时间。

准入时，控制器会暂停新备份，并可取消计划中列出的未完成尝试。对于已经完成的尝试，系统会直接观测其状态而不会重放。随后，控制器在停止任何进程之前，需要获取最新的恢复凭证并确认重启意图未发生变化。新的备份尝试或已变更的活跃修订版本均需要重新审查。提供服务的控制器会为此准入契约宣告 `runtimeRestartAdmissionProtocol: 1`。

该暂停状态在后端替换后依然有效：新控制器在恢复调度和允许备份生效之前，会读取同一份原生更新回执。在持久化 `accepted`、`rolled-back` 或 `aborted` 之后，即使 CLI 响应丢失，已保存的调度也会恢复。在保持暂停期间，单个作用域内的观测器会在一秒后重新检查该回执。它绝不会清除未知的备份声明，也不会改写运维人员的调度配置。`omnitron backup schedules` 会报告此暂停状态；其 JSON 中的 `admission` 字段包含更新摘要/阶段，或在证据缺失或无效时包含 `unconfirmed` 原因。

如果在关闭前准入失败，更新会释放自身的暂停状态并记录 `aborted`；应用将继续运行，而不会触发回滚重启。若释放确认丢失，回执中会保留 `draining` 状态。恢复该阶段仅会释放同一计划的准入，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动和恢复阻塞项。

回滚后端也必须支持受审技术栈启动，除非每个技术栈都已经具备完全一致的已保存基础设施保留审查记录。安装新候选版本不会为先前的运行时添加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的切换。在该切换完成审查并激活后，再次准备 `local-sync`。仅限后端的步骤会保留所有者和各个应用；随后的本地计划会涵盖它们的重启，并保留已升级的后端用于所有者回滚。有关其作用域和恢复契约，请参阅[后端交接](./backend-handoff.md)。

程序化验证器可从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会针对已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数。快照一旦发生变更，证明即告失效；它并非用于执行或激活的持久化授权。

## 追踪部署 {#trace-a-deployment}

打开 **项目 → 部署（Projects → Deployments）** 并选择目标技术栈。将发布 ID 与接收端和你正在跟进的操作进行匹配。传输完成仅确认已送达。在关闭窗口前，请检查启动情况以及每个代次的健康状态。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 会为所选发布者以及锁定的项目和框架提交生成一份 Pipeline 定义。保存前请先审阅其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，其中包含环境变量值。请妥善保密输出内容。要查看执行情况，请使用 `omnitron pipeline status <runId>`。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 用于验证已注册节点上已停止的 PostgreSQL 与 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用该物理验证运行记录。随后 `omnitron stack rehearse-migrations <project> <stack> <release>` 会在该私有副本上运行经过审阅的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 会生成一份绑定到回退发布版本、探针提交和 QA 节点的定义。其 QA 步骤会使用锁定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标端是否接受此发布版本。在停止任何服务之前，请先查看其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行记录。对账会读取回执。仅凭缺失响应本身无法判断接收端是否已经执行了操作。

- 对于选定的发布版本，使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的代次**。请提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会再启动另一个副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。请将 `--operation`、`--source-node` 和 `--source-host` 与经过审阅的停止操作匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览因前置条件失败而跳过的应用。在提供 `--review` 之前，请先核实拟议的列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请使用具备资质的检查器执行 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令为 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测结果并核实主机与重启证据。

`omnitron service recover-installation` 用于审查已失效的安装程序及其租约。仅在已注册实例上注销经过审阅的租约。内部的 `omnitron fleet retain-bundles` 步骤属于受管工作流的一部分，请将其回执随该次运行一并保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。会自动检测当前工作目录或其任意父级目录中的 `omnitron.config.ts`。

| 选项                         | 作用                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | 显式指定 `omnitron.config.ts` 的路径                  |
| `-p, --project <name>`       | 初始项目名称（默认：从当前工作目录自动检测）          |
| `-f, --foreground`           | 在前台运行守护进程，附着于终端或监控进程              |
| `--no-infra`                 | 跳过 Docker 基础设施置备                              |
| `--no-watch`                 | 在整个守护进程范围内禁用文件监听                      |
| `--master`                   | 首次运行：在集群中配置为主节点                        |
| `--slave [host:port]`        | 首次运行：配置为从节点；可选主节点地址                |
| `--webapp` / `--no-webapp`   | 切换是否自动启动控制台 UI                             |

前台启动会将控制权交还给守护进程生命周期，而不是 CLI 退出处理程序。进程在初始化后会继续提供 RPC 服务；其关闭由 Titan 负责处理。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅地停止此独立安装所拥有的每个受管项目、技术栈和基础设施容器。支持全局 `--json` 选项；如果停止失败或无法连接到守护进程，则返回非零退出码。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具可用性、已配置的构建器容量、活动和排队中的作业，以及对共享存储发布的支持情况。支持用于 CI 或流水线门禁的 `--json` 选项。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建作业，可选限定为单个已注册的 `[project]`。支持供代理或 CI 客户端使用的 `--json` 选项。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建作业，包括其门禁、进度和最近一次错误。传入 `--follow` 可持续观察阶段转换直到作业完成；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个排队中或正在执行的构建作业，而不影响其他项目占用的槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与控制台（Console）部署对话框相同的只读方法，读取本地或远程技术栈的部署准入决策。支持 `--json`，被拒绝时返回非零退出码。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：审查在同一所属方和保留容器上重启应用 |
| `--add-application <name>` | 配合 `--infrastructure preserve`，审查在支持 `stoppedStackReconciliation` 的接收端上添加一个独立应用（无启动依赖或迁移） |
| `--return-expansion <digest>` | 配合 `--infrastructure preserve` 和 `--deployment-review`，审查从单应用扩展回退的操作 |
| `--prepared <digest>` | 重新检查确切的已准备替换源 |
| `--recovery-release <id>` | 审查已具备在迁移后模式上执行写入资格的回退发布版本 |
| `--recovery-run <uuid>` | 恢复发布版本的原生资质验证运行 ID |
| `--recovery-probe <commit>` | 经过资质验证的应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查受管应用以及增量迁移的首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json`。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。不会执行优雅的应用排空；事后请检查正在运行的进程及所属方回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻模式下，owner 保持应用运行，同时独立的 guardian 监管后端。在耦合模式下，守护进程同时持有应用进程，因此其故障可能会导致应用中断。操作系统监管与应用监管职责相互独立。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron service install` | 注册操作系统监管；常驻模式要求后端和 owner 均已停止 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的 owner/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 与所选 guardian/后端分开准备一个已安装的 owner 版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用 Linux 服务账户发布其经核验的监管记录并保留前序记录。 |
| `omnitron service system-pair <action>` | 主机管理员审查、安装或启动专用的 systemd 服务对。安装和启动需要精确的审查结果。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在专用 Linux 服务身份下读取两个保留的运行时预览。 |
| `omnitron service system-transition <operation>` | 监管经审查的 systemd 服务对转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`）；在替换不兼容且被拒绝的直接操作器时，`--recovery-review` 也接受前序 `prepared.json` 的 SHA-256。 |
| `omnitron service uninstall` | 停止受监管的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在监管及其报告的状态 |

准备阶段默认将两个角色都设为所选的已封装运行时。`--owner-runtime` 可通过完整 SHA-256 选择另一个已安装且经过验证的 owner。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审查的停机之后，使用相同的 owner 哈希、所选后端哈希和服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可审查不同的已安装角色。保存的计划仍必须属于同一实例、执行目录、作用域和原生服务；其经验证的私有环境会被精确保留，包括当前 Shell 中不存在的密钥。无效的保存记录会拒绝准备。安装过程在运行时操作锁下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺失 PID 并不足够。它不会自动停止服务、选择回退方案或升级旧 owner 的能力。仅更新后端时请使用 `backend upgrade` 并保留当前 owner。

| 平台 | 作用域（`--scope user\|system`） | 写入内容 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（master 默认） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下另加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下另加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下另加 `omnitron-owner.service`） |
| Linux | `system`（slave 默认） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下另加 `omnitron-owner.service`） |

**仅在崩溃时重启**，因此 `up` 和 `down` 依然保持原有语义。优雅停止的 `omnitron down` 会以 0 退出并保持停止状态；而崩溃或 `SIGKILL` 会异常退出并被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装系统服务并不会剥夺你使用 `down` 的能力。

在耦合模式下，监控进程运行的是与 `omnitron up` 所 fork 相同的 `daemon-entry.js`——同一条守护进程代码路径配合两个启动器——并且该入口点持有一个单实例 PID 防护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 开始，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源文件没有更改，修复后的包安装也会重新解析。CLI 和 RPC 仅对确认上线的应用报告成功；在重试之前请检查失败或进行中的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费方工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择一个本地 SDK 并监听它；`--stack <name>` 启用对受监听本地应用的刷新；`--reuse-only <digest>` 复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在已审查的基础设施上启动已停止的本地工作树并继续监听。添加 `--no-watch` 可单次运行。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 验证导入并显示当前活动源。对于栈，将其 SDK 输出及当前所有者代次与已记录的刷新回执进行比较。`--explain` 会对本地注册表元数据、检出修订版本/树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新的 macOS 回执绑定 APFS 卷 UUID + inode）运行离线诊断，而不联系所有者（`admission: "not-checked"`）。支持全局 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未变更的已接受注册表 SDK 上确认一次全新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），而不影响其他栈。接受与仓库对象格式匹配的完整小写 SHA-1（40 位十六进制）或 SHA-256（64 位十六进制）消费方提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在消费方提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 针对所有者检查已记录的 SDK 启动。省略 `--check` 以确认已获确认的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费方已停止的情况下审查当前文件。`--review <digest>` 接受已审查的状态，并将之前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚构件恢复或准备已审查的冻结注册表 SDK 过渡（验证完整的 SHA-1/SHA-256 消费方对象 ID；在没有先前 SDK 回执的首次过渡中，可在 `plan.before.rollbackPatch` 下保留一个已提交的精确 `@omnitron-dev/prism` 补丁用于回滚；检查固定了不同 pnpm 版本的对等本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 二进制文件的绝对路径） |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节和依赖绑定，而不进行重新构建或安装 |

每个命令都接受 `--project-dir <path>`。开发者选择仅在本地机器生效。
监听器在 `sdk dev` 的前台运行；保存选择并不会创建后台监听器。请保持该命令运行，或在退出后重新启动它。

`recover` 需要具有已验证文件所有权且源码应用已停止的保留过渡。使用 `--stack` 时，它还会检查指定的本地栈。它会拒绝覆盖不相关的编辑，或在中断的构建或安装之前未记录所有权的输出。恢复操作会还原字节和绑定；它不会重启应用或证明其就绪状态。在恢复工作之前，请检查 `sdk status` 和已审查的栈状态。

从 Omnitron 0.4.9 开始，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器以及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前构建。源码或依赖变更、构建不完整或较旧的检查点都需要使用 `sdk dev` 重新构建；检查操作永远不会安装、构建或重启应用。

对于运行已确认的注册表 SDK 安装的栈，`sdk status --stack` 还会验证由一系列已接受的 `local-sync` 运行时更新产生的新应用代次（当链接的 `registeredPath` 解析到其物理 `root`，且服务代次、所有者 ID、保留的停止 ID 和清单在 prepare、admit、restore 和 accept 阶段均匹配时，使用由 `runtime update prepare` 附加的只读 `registrySdk` 基线）。`registrySdk` 仅用作 `sdk status --stack` 的基线证据——它从不修改安装回执，也不授权 SDK 选择、恢复、对账或迁移，且不能由中止的计划、回滚、普通停止/启动、`preservationRenewal` 或变更的检出签发。在 SDK 保留期间，进度行最多每 2 秒报告一次已完成的常规文件、符号链接和逻辑 MiB（并在 `verify` 时报告一次）。

SDK 监听使用 Xec Loader 进行文件系统观察。从 Omnitron 0.4.9 开始，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不受支持或无边界的监听根目录会产生明确的错误。系统会检测原子保存、合并变更，并在构建完成后再处理构建期间进行的编辑。生成的输出和已安装的依赖不会触发重新构建循环。取消操作会关闭监听器并等待当前构建完成。
参见[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目（project）*是包含多个命名栈的单个仓库。只需注册该仓库一次；子目录配置会向该所有者提供栈。关于组合与安全合并，请参见[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册仓库一次 |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入每个源栈；可选的 `--registration` 会保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 将已导入的源恢复为独立注册，而不重启应用 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖关系与覆盖范围警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导程序并报告其基础设施需求 |

别名：`omnitron proj` 与 `omnitron project` 作用相同。

## 堆栈管理 {#stack-management}

*stack*（堆栈）是项目中的命名环境（典型值为 `dev`、`staging`、`prod`）。堆栈将部署和基础设施的作用域限定为项目应用的一个子集。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的所有堆栈（可使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新堆栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除堆栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看堆栈内各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 按堆栈、节点和应用查看最新的远程传输观测结果，包括其操作 ID 及任何发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理员预览或确认[已保留容器的观测结果](#revalidate-local)（`--checkout-restart` 用于桥接早于检出网关重启恢复机制的旧版本地后端）。保持应用处于原有的停止或运行状态。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在容器已保留且处于运行状态的本地工作树堆栈上预览或确认[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后不启动应用的情况下审核本地网关变更。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从配置的存储中拉取缺失的发布版本，检查目标准入条件并在本地或远程堆栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动堆栈。显式指定的发布版本将成为持久化的本地选择，后续启动将复用该版本。配合 `--infrastructure preserve` 使用时，`--add-application` / `--return-expansion` 可应用或回退单应用扩展。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地堆栈并清除其发布版本选择。仅限发布版本的堆栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止操作后，在各节点上恢复保留的发布版本。部分成功或未确认的结果将以非零状态码退出。可在 `--json` 输出中检查每个节点的状态。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器，同时保留卷。添加 `--keep-infrastructure` 可在停止应用的同时保留容器和所有权。执行时请使用相同的模式和摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停止操作还会禁用自动应用恢复，并保留所选的发布版本。后端或所有者重启不会再次启动该堆栈；请使用显式的 `stack start`。两种停止模式共享相同的权限、审核机制、执行屏障和逐节点回执。无法确认保留状态的旧版远程节点会阻塞准备流程，而不会收到破坏性的回退操作。请参阅[已确认的堆栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启后 {#revalidate-local}

如果同一批容器恢复健康，但其观测到的代次（generation）发生了变化，管理员可以在运行中的后端上审核相关证据。这要求目标为拥有自身基础设施的已注册本地堆栈、具备保留分配且存在既有的保留启动审批。

```bash
omnitron --json stack revalidate sample dev
```

比较预览中的项目、堆栈、容器 ID 和变更内容。在决定是否确认之前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认效果 |
| --- | --- | --- |
| 审批仍然匹配 | `unchanged` | 已保存的启动审批保持有效。 |
| 仅原生观测结果存在差异 | `renew` | Omnitron 使用该观测结果续期审批。 |
| 无法根据新证据重现之前的启动 | `separate-review-required` | 监控系统会接收新的观测结果。已保存的启动审批保持不变。 |

如果启动操作需要单独审核，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要进行确认，请将精确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。该命令会再次检查容器。如果存在替换容器，或所有者、配置、入口绑定发生变更，则会阻止确认。这两个步骤均不会启动应用、置备容器、选择发布版本或运行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在容器已保留网关且独立拥有的运行中本地工作树堆栈上，管理员可以在两个不同的 40 位 Git 提交之间审核并重载单个变更的现有 `lua/*.lua` 文件（权限模式 `0644`），而无需停止应用或替换容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览会从本地 Git 对象中读取两个提交，验证 HEAD、Git 索引以及实时挂载的文件是否与 `--to` 匹配，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（当先前已确认的重载仅在等待监控协调时，则返回 `"adopt"`）以及一个 64 位 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一份私有意图回执，发送一次 `HUP` 信号，等待同一 master 进程下的新 worker 进程替换就绪，并且仅在 `launch` 为 `renew` 时续期已保存的启动审批。如果确认期间丢失了 RPC 确认应答，CLI 会以非零状态码退出并输出 `outcome: "unknown"`，且不会自动重试；在采取下一步操作前，请再次检查堆栈并重新预览。

对于已停用的本地堆栈，请结合当前已完成的 `--keep-infrastructure` 停止操作使用 `--retained-stop <uuid>`（在没有活动基础设施监控器运行的情况下执行的冷网关停止，会在 `stack stop --keep-infrastructure --dry-run` 中设置 `coldGateway: true`，并要求进行独立的清单确认以及显式的 `--review <digest>`，同时记录 `retainedGatewaySha256`）。`--revalidate` 与 `--retained-stop` 互斥，且 `--retained-stop` 必须是小写 v4 UUID。请核对每一个保留容器的 ID、启动时间和 Lua 哈希值。添加 `--review <digest>` 时请保持相同的提交和停止 UUID。预览和确认均会报告 `savedStart: null` 和 `launch: "separate-review-required"`。应用将继续保持停止状态。网关回执不会授权 SDK、备份或数据库迁移操作。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

完成经审核的停止操作后，将返回的摘要用于该次精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入条件和原生基础设施证据。它会跳过置备、初始化设置、迁移、静态资源上传和环境置备；若出现不匹配，则会拒绝启动。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审核。

`stack stop --keep-infrastructure` 会持久化选择保留策略。普通的启动或自动启动无法在静默状态下将其替换为协调模式。显式指定 `--infrastructure reconcile` 属于需要单独审核的置备、初始化设置和迁移操作。有关职责边界，请参阅[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告也会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查已通过（可能伴随计划中的创建/下载操作）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查通过并不证明数据库迁移或应用启动一定能成功。该操作不会执行任何置备或迁移。

本地 Docker 检查包括已声明的容器所有权、规范变更、健康状态、镜像和命名卷可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查仍保持显式不完整状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置采用守护进程当前加载的配置；编辑项目配置文件后请重载配置。

### 将已停止的堆栈迁移至已审核节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合条件的构建机器上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取发布版本和接收端节点的公共主机配置及单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 对已安装的私有配置进行证明，并授权在 Linux 接收端节点上执行短时效的被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收端节点的凭据（ticket）安装已审核的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审核已停止堆栈的发布版本和接收端节点。将返回的摘要传递给 `--review` 会记录该放置决策（确认启动请使用 `stack confirm-start --journal-run <ids...>`）。 |

放置决策用于确定目标位置。启动后请验证运行时健康状态和应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 控制单个应用的源码监听。使用 `omnitron watch status <app>` 检查其注册状态（存在时会输出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，使用 `omnitron watch resume <app> <receipt>` 恢复该注册以响应后续变更。

这些命令接受 `[app]` 参数。如果未指定应用，它们将作用于**所有**受管应用。

`start`、`stop` 和 `restart` 仅输出文本，并在启动操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需以结构化方式观察操作后的应用状态，请使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 通过运行中的守护进程启动指定名称的应用。全量启动还可以拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止选定的应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止并启动 |
| `omnitron reload [app]` | 对指定名称的 bootstrap 应用按顺序重载受监督的子进程，遇到首个子进程失败、身份变更或 30 秒健康检查超时即停止。经典应用将执行重启。当前的批量命令会触发完整重启。 |

使用完整应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限制在单个进程组。已存在的应用会使用其已注册的启动定义，即使在项目重载之后也是如此。如果两个栈共享同一个短名称，操作员必须选择完整名称。当已注册的句柄缺失时，`start` 和 `restart` 会接受来自其匹配项目和栈的声明。如果指定名称的启动无法连接到守护进程，命令将报错退出。使用 `omnitron up` 启动守护进程时，还可以同时启动其配置的栈。使用 `omnitron stop all` 可操作所有受管应用。这些操作需要守护进程处于可响应状态。在收到守护进程不可用消息或连接断开后，请务必使用 `omnitron list --json` 确认观察到的应用状态，而不要盲目重试。如需显式关闭守护进程，请使用 `omnitron down`。

指定名称的 `stop` 控制当前进程组；它**不会**在已启用的栈中持久化排除某个应用。随后的栈启动或开机恢复仍可能再次启动该应用。请勿将成功的停止回执视为端口或工作负载身份会持续保留给替代实例的承诺。`stack stop` 记录的是**整个栈**的持久化意图；它不能用于在保持同级应用运行的同时排除单个应用。[作用域所有者契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离边界，但公开的按应用生命周期目前尚未暴露该保证。

## 信息查询 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 每个应用占一行，其后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、Leader、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录生成初始配置。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 为注册写入空的应用与栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要 `--force`。从 Omnitron 0.4.15 起，`--automation`、`--database` 和 `--service` 可为新建的[项目启动模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请遵循[注册演练](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中有两列所表达的信息无法仅靠单个数字体现。

进程池条目（即声明了 `instances > 1` 的条目）会运行多个进程，该行只打印其中一个进程的 PID，因此同时会打印其当前存活的工作进程数：`transform (worker) ×2`。当该数量与拓扑声明发生偏离时，会以黄色显示为 `×1/2`；`doctor` 也会将同样的偏离报告为一项诊断发现。

当没有任何机制统计该行的重启次数时，`RST` 显示为 `-` 而非 `0`。监督器按子进程维护重启计数，而进程池本身并不是监督器子进程，因此对于进程池行而言，如实的表示就是未进行统计。`0` 会让“从未重启过”和“未统计”看起来毫无区别。

`UPTIME` 显示的是该行所打印 PID 对应进程的运行时长，而不是整个应用的运行时长。如果一个应用已运行一周，而其下的某个子进程在一小时前刚重启过，则该行显示为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与 Console **System** 相同的有界采集器。系统会通过经认证的网格查询指定名称的节点。JSON 包含目标、采集耗时、完整性以及完整快照。可检查 `snapshot.unanswered` 以了解各个采集器的失败情况。退出码 1 表示读数不可用、已过期、部分缺失，或主机时钟超前过多。JSON 中仍包含所有成功采集到的测量数据。

栈启动同样会以 JSON 形式暴露其结果。`outcome: "confirmed"` 要求栈处于运行状态、所有报告的应用均在线，且没有缺失的基础设施或节点。部分回复会包含受影响的资源并设置退出码 1。传输超时会使结果处于未确认状态。请先检查栈状态和部署历史，再重复发起请求。

## 监控 {#monitoring}

常驻模式使用独立的所有者和后端守护服务。关于准备工作、崩溃恢复、系统作用域以及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

追踪日志。省略 `[app]` 时读取守护进程自身的日志。

| 选项 | 效果 |
| ------ | ------ |
| `-f, --follow` | 流式输出新增日志条目 |
| `-n, --lines <N>` | 显示最近 N 条日志（默认为 `50`） |
| `-l, --level <lvl>` | 针对 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 设置最低严重级别。使用 `unknown` 或应用自定义级别时执行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--node <name-or-id>` | 从单个已注册的远程节点读取复制的记录；绝不会回退到本地文件 |

在生产环境诊断中请使用完整应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 通过注册表解析节点名称或唯一 ID 前缀，并使用与 Console 相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。查询本机时请省略 `--node`。JSON 输出会记录日志来源与节点信息；结果为空并不代表没有发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表板，实时显示各进程的状态、CPU、RSS 内存以及重启次数。按 `q` 退出；拒绝 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

来自 `titan-health` 指标的守护进程及应用综合健康报告。省略 `[app]` 时输出完整的守护进程摘要；支持 `--json`，当整体状态为降级或不健康时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器及指标存储确认（`storage.status`）的快照。支持 `--json`。

| 选项 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置检查聚合等待事件、表计数器、全库 `databaseBytes`、关系大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小与扫描次数 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或 Console 中分别重置指标和运维日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可以使用 `--dry-run`（默认行为）预览所选历史数据的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要小写的 v4 UUID，且两者不能同时使用，也不能与 `--dry-run` 组合；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数都会被拒绝。重置会永久删除控制器 PostgreSQL 数据库（`public.metrics_samples` 和/或 `public.logs`）中所有应用的对应历史数据，包括同步副本。审计记录、同步回执、日志文件、备份以及远程数据库会保持完好。重置之后，排队中的或新产生的条目仍可能会出现。

请在两分钟内于同一会话和作用域中使用 `--review <uuid>` 进行一次确认。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；请使用相同作用域配合 `--receipt <uuid>` 检查结果，而不要重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状态、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 无法覆盖失败的应用检查。如果不指定应用名称，将包含所有本地应用以及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级或不健康状态时，人类可读模式和 JSON 模式都会以状态码 1 退出；JSON 输出会保留各个检查项及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，以发现尚未纳入注册表跟踪的 Omnitron 托管进程和容器。在接管现有集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整运行中的 bootstrap 应用中某个已声明进程池的大小。必须指定进程名称；经典应用和单例进程无法调整大小。数量必须为正的安全整数。固定进程池接受 1 到其配置的 `maxInstances` 之间的值（未配置上限时为声明的大小）。自动进程池保留其声明的初始大小作为下限，并使用其配置的上限（若未配置，则为其初始大小的四倍）。

此操作仅在重启前变更运行时成员数量。它不会重写应用配置；重启会恢复为声明的大小，且自动扩缩容仍保持启用状态。结果会报告所选进程池的观察数量。对于 Agent，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观察结果以及 `lifetime: "until-restart"`。如果已发出的请求超时或结果未知，请先检查该进程池再重试。

所有者必须宣告支持 `processPoolResize@1`。旧版本的所有者会拒绝该请求且不会变更应用。仅更新后端并不会为正在运行的所有者添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面检查，报告问题及其识别依据和修复命令。

它会直接读取数据库，而不是通过守护进程查询，因为即使模式（schema）丢失，守护进程仍然可以正常响应 RPC 请求。

**检查范围。** 每条诊断结果的 `id` 都以其所属区域开头，因此下表与输出中使用的列表一致：

| 区域 | 检查内容 |
| ---- | ---------------- |
| `daemon` | 是否响应、响应速度、近期是否重启、是否正在聚合指标 |
| `app` | 受管应用及其子进程，以及它们声明的端口与实际响应端口是否一致 |
| `disk` | 实例文件系统上的可用空间以及 Linux RAID 或 NVMe 健康状态。[查看存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其原生探针新鲜度（`infra.health-probe`）、存储/MinIO 容量余量（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、已发布端口以及脱离技术栈的容器 |
| `db` | 可达性、守护进程所需的表、待处理的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小/膨胀情况（包括最早行数据的留存时长以及预览 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的提示） |
| `build` | 源码新于其构建产物、从未构建过的源码，以及守护进程版本旧于其当前运行的构建版本 |
| `webapp` | 控制台是否正在提供服务，以及其代理能否连接到守护进程 |
| `logs` | 单条消息占当日错误的大多数；虽无单条主导消息但重复内容占主导；日志行被重复存储；某项操作正在被无限制重试 |
| `alerts` | 已启用但表达式永远不会触发的告警规则 |
| `metrics` | 是否完全没有收到任何 CPU 或内存读数 |
| `project` | 每个已注册项目的配置，直接从文件读取而非从守护进程获取 |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机之外访问 |
| `doctor` | 因自身原因执行失败的检查项，从而确保检查盲区绝不会静默遗漏 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读的输出（见下文） |
| `--volumes-only` | 按需检查已挂载的卷（按套接字指纹、设备和文件系统 ID 分组，并检测 `capacityVaries`） |
| `--compare-volumes <file>` | 将当前已挂载卷的观测结果与已保存的 `--volumes-only` JSON 快照进行对比 |

当任何诊断结果的严重级别为 `error` 时，退出码为 `1`，因此它可用作 CI 门禁。

**“未发现问题”的含义。** 无法运行的检查项会与已运行但未发现问题的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

数据库不可达会导致五项检查无法执行，而守护进程无响应则会导致七项检查无法执行。如果没有该分段，静默遗漏和正常的纯净结果在输出上将毫无二致，从而把运维人员引向完全相反的判断。

在 `--json` 输出中，这一区别体现为两个字段：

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

`ok` 表示“未发现问题”；`complete` 表示“所有检查均已执行”。只读取 `ok` 的门禁无法区分健康的安装环境与未经完整检查的环境。

诊断结果带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会标明该检查原本会报告的 id，若某项检查可能报告多个 id，则以 `prefix.*` 表示。

`project.config-unloadable` 值得提前了解：当配置无法加载时，守护进程会拒绝启动，而不是以空应用状态启动，因此该诊断结果正是 `omnitron up` 在该项目目录中失败时会给出的提示。此检查直接读取配置文件而非询问守护进程，因为持有数小时前加载配置的守护进程无法得知文件此后是否被修改过。

### `omnitron storage roots` {#omnitron-storage-roots}

预览或保存实例本地文件系统标识（`device` + `inode`），用于可选的控制器存储批量预留（可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设初始值）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

添加 `--native` 可直接面向原生本地主机操作。在配置了虚拟根路径的受管主守护进程上，这些根路径还会激活[控制器指标预留保护](./observability.md#virtual-host-reserve-protection)。参见[存储根路径与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存分布和待处理请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖图，而非输出内存/服务信息 |
| `--format <mermaid|dot|json>` | 依赖图格式（默认为 `mermaid`） |
| `--focus <token>` | 将依赖图限定为单个 token 及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认为 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

当参数看起来像 JSON 时会按 JSON 解析，否则作为字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（合并项目、技术栈及单应用覆写配置之后的结果），默认对密钥值进行脱敏。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示密钥值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计追踪中记录一条日志） |

## 远程守护进程 {#remote-daemons}

对本地和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 注销远程节点 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias\|uuid> [--health]` | 按别名或精确的已注册节点 UUID 查看运行中的角色、所属者观测状态及应用进程（传入 `--health` 可包含带有界限失败代码的当前守护进程/应用健康状态） |

## 舰队操作 {#fleet-operations}

跨所有远程节点（以及本地守护进程）执行聚合操作。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个舰队的状态 |
| `omnitron fleet health` | 查看整个舰队的健康状态 |
| `omnitron fleet metrics` | 查看整个舰队的聚合指标 |
| `omnitron fleet list` | 列出舰队成员及其心跳新鲜度和活跃的放置暂停（placement-hold）修订版本 |
| `omnitron fleet drain <member-id> [--apply]` | 预览（默认）或施加精确端点的放置暂停；运行中的进程保持启动状态 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 当成员具有新鲜心跳（`<= 30s`）且修订版本匹配时，预览或清除放置暂停 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 预览或清除离线成员上的放置暂停，并将其标记为离线（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 根据固定的请求与回执字节校验先前发布的本地静态资源池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作负载的情况下观测直接 Linux 系统转换 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驱动或检查 Linux 系统转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`status`） |

对于已注册的 Linux 系统，请遵循[交付与转换](./cluster.md#linux-system-delivery)。有关应用资源，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（领导者选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 已确认的权威状态、原因、租约新鲜度、纪元（epoch）以及受接收者隔离约束的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作要求在守护进程配置中设置 `cluster.enabled: true`。

## 密钥管理（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过隐藏回显的终端输入或标准输入存储密钥 |
| `omnitron secret set <key> --stdin` | 显式使用标准输入，适用于自动化场景 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从单个密钥库 JSON 密钥 `{ "user", "password" }` 原子化地生成或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` 目录内的 `0600` 文件），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到选定的活跃本地控制器，执行一次密钥库读取，校验 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）和可打印 ASCII 凭据令牌（拒绝包含 `"`、`#`、`\` 以及 `user` 中的 `:`），通过权限为 `0700` 的 `.{name}.pending` 暂存目录对并发写入进行串行化，对文件及父目录执行 `fsync`，然后通过原子重命名将 `health.netrc` 放置到位。它会拒绝符号链接、硬链接、非受管文件、错误的权限模式/UID 或大小超过 4096 字节的文件；如果写入过程中断，遗留的 `.{name}.pending` 会阻塞后续同步，直到运维人员确认写入进程已退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不要直接绑定挂载该文件。

守护进程会在其 SQLite 状态存储中保存加密信封；以前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程拥有密钥库的写入权。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略密钥值即可在终端中无回显地输入，或通过标准输入从安全来源传入。输入上限为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及位置参数与 `--stdin` 冲突的输入来源都会被拒绝。位置参数传值仍然兼容，但会发出警告，因为 shell 历史记录和进程参数可能会泄露密钥。`secret get` 会刻意打印明文值，请仅在确实需要该输出时使用。

请在项目配置中保留引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制可以限制哪些应用能够接收该密钥值。切勿将凭据放入源码文件、前端构建产物或命令行参数中。静态加密并不能免除保护密钥库口令、状态备份和主机账户的责任。

远程部署会通过 Xec 的 SSH 标准输入通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令行参数。现有的部署租约仍会对这些操作进行隔离约束（fence）。节点配置会固化到私有文件（0600）中，以便应用能够独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用自身仍必须避免打印密钥值。失败或中断的迁移不会自动重试：请先检查其账本记录，再决定是否重新执行。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（依据 `OMNITRON_DEPLOYMENT_TARGET` 进行校验——参见[验证部署回执](./releases.md#deployment-target)），或执行原生经审查的不可变版本替换：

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

你也可以直接通过 `omnitron stack start <project> <stack> --release <id>` 部署或回滚已构建的版本。回退到先前版本时使用相同的经审查工作流并传入先前的 ID。对于本地栈，请参见[固定本地栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 作为保留的拒绝命令处理：它们会以非零状态码退出且不更改任何应用，因为其原有的单应用路径既无法安装指定版本，也无法恢复早期构建产物。相应的 RPC 变更操作同样会在修改数据库或进程前予以拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用产物而不进行分发或启动。如需构建包含源码提交、清单和门禁的发行版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示本机上所有 Tor 容器的 Tor 隐藏服务 onion 地址，或将其范围缩小至单个 `[project]` 和 `[stack]`。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理按各应用的 `omnitronConfig.infrastructure` 置备的基础设施容器（Postgres / Redis / MinIO / 自定义服务）。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 置备并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所属的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查本机，或解析已注册栈并显示其本地容器或远程单节点观测结果。[读取清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看一个或所有基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互式终端或运行单条 SQL。该命令会返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互式终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的栈所有者（`OmnitronProject`）对迁移进行审查（`--dry-run`）、执行（使用 `--keep-infrastructure` 停止应用后配合 `--review` + `--request-id`）或检查（`--status`）；对于使用各程序独立账本的已准备本地版本迁移，请附加 `--release <id> --ledger <file>`。在独立生态系统中未指定 `--stack` 时，按依赖顺序运行工作区的 `pnpm run migrate` 脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重建所属容器。 |

直接的基础设施变更操作需要独立安装环境。对于声明了命名栈的项目，请使用项目和栈生命周期来置备或移除容器。已纳管节点需要通过集群生命周期协议获得准入。直接容器操作会在移除前验证归属关系并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 查看单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在不覆盖并发编辑的前提下替换其经审查的修订版本 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化一个稳定的经审查请求而不执行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并仅启动一次已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从经审查的检查点继续执行，且不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执而不分派新任务 |
| `omnitron pipeline run <id> [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 查看步骤、尝试次数、状态、保留的输出以及可选的 shell 回执验证 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所归属的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据传递，而非源码替换。失败、已取消及已中断的运行会使状态命令返回非零退出码。有关定义、限制和恢复行为，请参见 [Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库，或不带参数时备份每个本地预置栈的数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的 Onion 身份 |
| `omnitron backup full` | 遍历此主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥以及守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始位置 |
| `omnitron backup schedule <target> <cron>` | 调度单个数据库、`all` 数据库或 `full` 全量备份任务 |
| `omnitron backup schedules` | 显示已配置的调度计划、最近一次结果以及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除一个调度计划 |

要从定期执行的 `all` 或 `full` 轮次中省略某个本地数据库，请在拥有其调度计划的守护进程上配置[定时数据库排除规则](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标识出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每次轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

进行资源备份时请显式指定项目和栈。在应用写入器停止期间保留的基础设施仍可寻址。守护进程会验证容器所有权并使用其不可变 ID。归档索引会记录项目、栈和存储桶；如果原始位置不可用，恢复操作会拒绝执行，而不会选择另一个栈。不含原始位置元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复备份需要管理员权限。CLI 与 Console 客户端共享 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标，包括未声明的存储桶清单和失败情况。它涵盖接收请求的守护进程上已预置的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈所声明的 `buckets`。显式产物捕获可以指定同一预置服务上的其他存储桶。

对象内容会以受限并发方式通过共享备份管道流式传输。每次操作都拥有独立的私有凭据目录；凭据不会出现在宿主机命令参数中。快照仅在传输和归档验证完成后才会发布。复制期间发生清单变更、出现不支持的对象名称以及在可移植文件系统上发生名称冲突时，都会导致显式失败。

这些对象归档仅保留当前字节内容，不保留 S3 版本历史、策略、对象元数据或标签。全量轮次并非跨服务的原子快照。当需要应用级一致性时，请先静默写入器。恢复操作会覆盖已归档的键，保留其他键不变，且要求目标存储桶已存在。如果恢复过程被中断，请先协调目标状态再恢复写入器。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布共用同一截止时间。每次转储或恢复的默认数据库传输预算为 30 分钟。请按照[数据库备份策略](./configuration.md#database-backup-policy)中的说明在每个守护进程上进行配置。目标文件以独占方式创建，绝不会覆盖现有文件。在确认发布成功之前，文件内容及其所在目录都会先执行同步。如果无法确认发布或索引是否成功，系统会保留完整的目标文件，并在错误中指明该文件路径及不确定状态。在重复执行该操作之前，请先检查该路径和备份索引。

历史 `.meta.json` 记录只有在 SQLite 索引持久确认相同的标识和元数据后才会被移除。遇到数据库错误、记录冲突或文件删除失败时，系统会保留源文件以便后续重试。这能保护索引的完整性，但并不会验证归档是否能够还原其应用数据。

请求失败、部分捕获以及空捕获轮次都会返回非零的 CLI 退出状态码。恢复和调度变更操作需要明确的正向确认。读取类命令能够区分缺失诊断数据与空索引，并在不存在备份或调度计划时仍显示未被覆盖的栈。此前失败的调度轮次会在原本成功的状态查询中继续保留为一条警告。

`omnitron backup schedules` 会在调度计划及其最近执行结果旁一并报告生效的数据库传输预算与 `databaseFreshness`（`source: 'postgres-index'`，将已盘点的本地 PostgreSQL 数据库划分为 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 和 `inventoryIncomplete`，这些信息同样包含在 `omnitron backup list` 中）；`--json` 会返回相同的诊断数据。超时用尽预算会被判定为操作失败，绝不会视为成功的部分备份。PostgreSQL 恢复操作会忽略个人 `psql` 启动文件，并在遇到第一条 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已应用到目标上的语句：恢复操作并非单个事务。在决定重新恢复或采用其他方式还原之前，请保持写入器处于停止状态并检查目标数据库。

本地 Docker 客户端退出并不代表容器内的命令已经停止。管道会报告未解决的清理状态，而不会声称其已终止。数据库预算适用于此守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档则有各自的独立限制。按数据库粒度的覆盖配置以及经过验证的容器内 exec 终止机制尚未实现。

### 检查并协调单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起提供。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们与控制器使用相同的回执，不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份和恢复尝试。传入完整 UUID 时，它会读取该次尝试的详情，包括其终态历史记录。检查操作是只读的。取消和协调操作需要管理员权限以及所检查到的精确修订版本。使用过时的修订版本会直接失败，而不会自动获取新版本并重复执行操作。

`reconcile` 会观察同一次执行，绝不会重复执行转储或恢复。`cancel` 会请求所有者停止该次尝试并等待其受限时间内的确认。成功的协调操作可能会返回一个 **failed**（已失败）的备份：这表示已确认其执行停止，而非已创建归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用声明。在容器创建未获得确认时，这两个命令都不会将不完整的归档提升为正式归档，也不会虚构容器 ID。

在基于 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已经结束。`unknown` 回执则表示已超过截止时间，执行状态仍需协调。操作 UUID 会将该回执关联到包含传输阶段和归档字节数的守护进程诊断信息。在更早期的构建版本中，当回执仅报告 `BACKUP_FAILED` 时，请查找对应的调度轮次或守护进程错误。

### 审核未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起提供。** 当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 允许发起新的备份，而无需声称旧备份已成功、已失败或已停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份验证的操作者、原因、时间戳以及已审核的修订版本。其状态仍保持为 `unknown`；既不存在完成证据，也不存在经过认证的归档。现有归档和未解决的暂存文件会保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以申领该数据库，而在原生协调确认旧执行已停止或不存在之前，对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍拥有该次尝试或正在准备运行时交接时，会拒绝审核请求。`backup operations` 会继续显示已审核的未知状态尝试。

零退出状态码仅确认审核决定已提交。在响应被中断后，请检查原始回执，而不要使用更新的修订版本重复提交决策。取消和协调操作仍保留各自的结果检查逻辑。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求通过正常生命周期停止所有受管服务、记录在案的所有者已干净关闭且具备原生进程证据，并且所选运行时支持备份审核。该命令本身**不会**停止服务。采用此路径前请提前准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦记录了审核结果，运行时选择、后端替换和恢复流程都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用发布版本或执行所有者回退到先前版本，回滚也必须保留兼容的后端。这是一项准入决策，而非对缺失执行回执的修复。

调度计划会在守护进程重启后继续保留；守护进程停机期间不会运行调度任务。活跃的捕获、恢复以及定时保留操作会阻塞后端交接。交接准备阶段会暂停调度准入，而被中止的交接会重新激活已持久化的调度计划。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离保护。归档删除是异步执行的，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复和删除操作会串行化执行；不同归档之间仍保持独立。只有在归档文件及其索引条目均被移除后，删除操作才会获得确认。失败时请在重试前先检查报告的 ID：文件可能已被删除，而索引仍保留着未完成的清理状态。列表查询绝不会隐式完成该删除操作。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册物理机 / 虚拟机以执行集群运维与远程部署。与 `remote daemons` 不同，节点是 SSH 目标主机，其上可能运行也可能未运行守护进程。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron node list`（别名 `ls`） | 列出已注册节点及最近一次观测到的连通状态。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（参见下方选项） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（省略时检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从单个已纳管工作节点入队并验证一次[标记的测试事件](./observability.md#alert-drill)。需要管理员权限。 |

在集群自动化中使用 `omnitron --json node list`。每个节点包含完整 ID、端点、运行时、标签以及最近状态。状态为 null 表示控制器尚未观测到数据。同一命令同样适用于较旧版本的控制器。

解析原始节点检查结果的浏览器和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每次观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。读取或编辑节点时，内联密钥会显示为 **保留已存储的密钥**。更改节点的主机、端口或 SSH 账户时，需要显式选择凭据。现有的内联密钥会在启动期间迁移至密钥库（vault）。如果密钥库不可用，系统会保留原始凭据以便恢复，并由控制器报告待迁移状态。

除非提供 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、数值和规范化后的标签，将源端保留的采样数据与 PostgreSQL 进行比对。匹配的采样会被复用；缺失的采样则通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才接受确认凭据。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，有效范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源行以及一个 `continuation` 对象。可使用 `--after`、`--through` 和 `--epoch` 分别续传其中的 `after`、`through` 和 `epoch`。确认失败后，使用相同的游标重试即可。重复执行已完成的修复不会生成新的采样。

源端必须支持对账协议。没有未验证条目的较旧节点会以空操作（no-op）响应。对于存在数据缺口的较旧节点，请准备兼容更新或经过审核的维护工作节点；该命令不会静默执行 SSH 代码。参见[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 选项 {#omnitron-node-add-flags}

| 选项 | 必填 | 默认值 |
| ---- | ---- | ------ |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隐藏式终端输入提示，或从管道读取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 时，交互式终端会显示隐藏输入的提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消操作且不修改节点。管道输入会读取至 EOF；末尾的一个 LF/CRLF 会被移除，同时保留空格。输入上限为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

执行 `node update` 时，除非通过 `--ssh-auth` 显式变更，否则提供的密钥归属于节点当前已注册的认证方式。因此，现有使用密钥认证的节点可直接接收密钥口令，无需重复指定 `--ssh-auth key`。

## Web 应用（控制台界面） {#webapp-console-ui}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动控制台并启用自启动；`-f, --force` 显式替换归属当前实例的容器 |
| `omnitron webapp stop` | 停止当前实例的控制台并禁用自启动 |
| `omnitron webapp status` | 读取容器状态和已发布的访问地址 |
| `omnitron webapp open` | 打开控制台，必要时临时启动而不更改自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的控制台生命周期。启动操作会使用正在提供服务的守护进程的本地管理员套接字及其配置的端口和发布策略。状态查询与停止操作会独立检查 Docker，因此后端故障不会妨碍停止其控制台。当存在处于活动状态且经过审核的运行时更新时，控制台变更会被预留锁定，直至该更新回执达到终态。这些本地生命周期操作使用原生 macOS/Linux 锁机制。

上述五个命令均支持全局 `--json` 选项。构建输出包含 `distPath` 和 `durationMs`，同时会捕获构建器子进程的输出。启动会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。打开操作会等待系统浏览器启动器，并报告 `browserOpened` 以及是否先行启动了控制台。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败，可能已造成部分变更）以及 `"applied"`（控制台操作已完成，但诸如打开系统浏览器等后续步骤失败）。`applied` 结果不会触发回滚。重试前请先检查 `omnitron --json webapp status`。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 查看知识库索引健康状况与统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般性失败（RPC 错误、配置错误、门禁检查失败或阻塞项） |
| `2`  | 守护进程不可达、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配，或 `stack diagnose` / `release status` 证据不完整 |
| `3`  | 鉴权失败 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这些退出码足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 通过管道传递给 jq，执行任意脚本化检查。
- **`omnitron logs my-app -f --grep error`** — 针对高频关键字缩窄实时日志跟踪范围。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数使用了带引号的 JSON 字符串。
- **在 `up` 之前先运行 `omnitron status`** — 检查已在运行的服务可避免意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** — 切勿解析带样式的终端输出，其格式并不稳定。

## 发布（Releases） {#releases}

`omnitron release` 会基于项目和运行时提交构建并验证产物。有关构建、证明（attestation）、产物库传输与保留策略命令，参见[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可查看当前栈状态、节点可达性、应用数量及其最近一次记录的部署信息。`--json` 包含相同的证据信息。退出码 `2` 表示返回结果不完整，包括当前发布标识未上报的情况；不得将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器产物与审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个栈保留的归档包、引导程序（bootstrap）及上报的框架构建进行显式的只读检查。它不会重启应用，也不会更改其启动证据。归档 SHA-256 与字节数用于标识每个匹配的目录发布版本；任何修改、歧义匹配及不可用的节点后端都会保持可见。JSON 输出将这些结果保留在 `installed` 字段中，与已验证的启动回执和审计历史分开存放。引导程序匹配仅属于部分校验，不能作为所有已安装或已加载代码的证明。该操作对只读查看者（viewer）可用，并受节点、归档及时间限制约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程堆栈上运行项目的账号工具。`--username` 创建账号并将其生成的密码存入保管库；`--show` 和 `--census` 用于检查账号。`--remove` 需要提供账号 ID。角色模型和工具实现由项目自行提供。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置有时限的维护锁；`off` 释放该锁。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定名称的应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账号下准入已封装的 Linux 构建产物。重复导入相同产物时将复用不可变目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本与摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并启动资格验证。`--stage` 分发匹配的目录构建产物。`--apply` 在所有节点通过资格验证后提交计划。`--wait` 持续跟踪验证或激活进度。使用 `--request-id <uuid>` 实现幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动已审查的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划及每台服务器的执行结果。使用 `--wait` 持续跟踪状态。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核验状态不确定的结果（当与更新的已封装提交进行对账时，使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨发布版本保留不可变静态资源池。参见[不可变静态资源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 基于本地 Unix 套接字的托管方工作流，用于对旧版基础设施绑定进行双向 Ed25519 + X25519 审批。参见[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 及适配器就绪状态。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。参见 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。脏工作树需要指定 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保管库密钥而不输出其值。`--bytes` 接受 16–1024，默认为 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保管库键之间复制值而不输出其内容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成成对的 RPC 密码与 bitcoind 认证值。需要 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不修改的情况下检查远程主机服务。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。涉及凭据的配置键将被拒绝读取。 |
| `omnitron audit` | 按最新优先顺序列出控制平面变更记录。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行筛选。使用 `--before-id <entry-id>` 继续分页；请勿同时使用两个游标选项。`--limit` 接受 1–500，默认为 50。 |

账号清理模式由项目工具提供：`--leftovers` 执行清查统计，`--leftovers rehearse` 在会回滚的事务中预览清理效果，`--leftovers apply` 请求提交实际的清理操作。应用清理前请先检查清查结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。在应用计划之前，CLI 和 Console 会显示它们的 ID、修订号和资源。已完成的归档仍然可用。已结束的尝试无需取消；变更后的或新的活跃尝试需要重新审查。自动回滚不具备取消计划制定之后才启动的备份的权限。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据回执恢复构件包激活状态。请使用相关操作生成的回执；恢复并非一次新的发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用堆栈管理主机所有的入口（ingress）。由清单驱动的操作使用 `expectedGeneration` 进行比较并交换（CAS）检查，从而防止过时计划覆盖更新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理配置
- `omnitron --json infra ingress status` — 读取已配置和观测到的代次（generation）、`ownerRevisions` 与 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存区检查 + 真实 `nginx -t` 验证（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布 + 回环确认（支持 `preparedOwnerRevision` 和初始旧版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除单个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚单个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入之前回滚初始序列为 1 的旧版源站移交
- `omnitron --json infra ingress recover` — 对中断的发布或接管日志进行对账恢复

有关清单结构与接管前置条件，请参见[主机所有的公共入口](./infrastructure.md#host-owned-public-ingress)。

在受控维护窗口期间，请保留所有者的域名、TLS 配置和预留端口，并在每条路由的 locations 中使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先执行验证并应用配置。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者的路由保持不变。请保留先前的代次和维护状态的所有者修订号，以便用于 `infra ingress restore`。仅在私有就绪检查通过后再重新开放流量。恢复入口仅变更路由，不会影响应用进程或数据。维护状态在守护进程重启后仍然保持，直到显式执行发布或恢复操作。

## Console 访问与交互式 SSH {#console-access-and-interactive-ssh}

`omnitron access` 与 `omnitron terminal` 使用与 Console 相同的服务和策略。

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

有关密码输入、账号分页和原子角色变更，请参见 [Console 访问](./access.md)。有关独立验证的主机指纹固定（pin）、会话归属权和 `Ctrl+]` 断开连接，请参见 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对已审查的注册清单进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名注册文件。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自正在运行的守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账号目录，支持续传游标 |
| `omnitron access create` | 创建账号，并从隐藏提示符或标准输入读取密码 |
| `omnitron access role` | 基于比较并交换（CAS）的角色变更及会话吊销 |
| `omnitron access revoke` | 吊销指定账号的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 Shell |
| `omnitron terminal list` | 列出当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭归属自己的终端会话 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。子命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择输出为归档文件或恢复后的文件夹；`archive-formats --node <source> --to-node <destination>` 可探测一对节点间支持的格式。有关参数标志、示例、所有权、限制和恢复方法，请参见[文件工作区](./files.md)。

堆栈的 stop/status JSON 输出包含一个持久化的 `stopOperation`，其中带有逐节点确认状态。丢失响应视为未确认，CLI 将以失败状态退出，直到每个必需节点均确认停止。有关重试、现有分配绑定及升级前置条件，请参见[已确认的堆栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的职责说明
- [守护进程](./daemon.md) — `up` / `down` 的实际执行内容
- [服务参考](./services-reference.md) — 每条 CLI 命令所调用的 RPC 接口
- [Console](./console.md) — 对应的图形界面
