---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、检查评审授权范围，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一二进制可执行文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移无需守护进程处于运行状态即可执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本支持的选项。本页对应 [API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布软件包更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

先从只读检查开始。将 `edge` 替换为列表中的节点名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的内容 | 查看位置 |
| --- | --- |
| 是哪份代码发起了请求？ | 即使对于远程请求，CLI 版本也属于运行该命令的机器。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包和 Git 提交。backend 交接后，其他角色可能仍停留在较早的构建版本。 |
| 观测数据是否最新？ | 在解读进程状态之前，先检查 **Owner RPC**、观测数据的生成时间（age）以及 owner 纪元（epoch）。 |
| 为什么运行中的应用没有 PID？ | 一个分组可以包含多个进程。展开终端窗口，查看缩进的进程行以了解其名称、状态和 PID。短横线表示该行未提供 PID。 |
| 应用是否已准备好接收请求？ | 使用 `omnitron stack status <project> <stack>` 确认健康状态与发布版本。在线进程仍可能在等待依赖项就绪。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失证据。如需自动化处理，请请求 `omnitron --json remote status edge`，并检查返回的角色及应用代次（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题，并输入来自 `omnitron stack list` 的名称。此构造器仅用于格式化只读命令，所输入名称仅保留在浏览器本地。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，可以先获取一次快照，然后等待同一批进程连续两次通过健康观测。请将 `reports` 和 `dev` 替换为您的项目和栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能有替换进程上线。CLI 会检查每个进程的代次、PID 和重启次数，以及发布、启动和基础设施证据。若进程身份发生变化，则会重新开始一对新的观测；若超时，则栈保持原状不变。

如果缺少前提条件，请先[检查计划的变更](#stack-management)，再决定是否启动。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。您也可以[在 Console 中查看相同的作用域](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量 | 作用 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | 机器可读的 JSON 输出；抑制进度旋转指示器和样式 |
| `--version` | 打印 CLI 版本 |
| `--help` | 按命令显示帮助信息 |

支持 `--json` 的命令会在 stdout 上返回一条 `{ "ok": true, "data": ... }` 结果；错误则通过 stderr 输出 `{ "ok": false, "error": ... }`。机器输出是一项显式的操作契约。不支持该标志的命令会**在加载或执行其操作之前**拒绝该标志，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 和 `outcome: "not-started"` 退出；它们不会先执行操作再抱怨输出格式不支持。此规则同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令以及别名。

声明支持 JSON 的命令如果未返回结果即结束，则会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成，请在重试前先检查状态。有限命令（finite commands）会在退出前校验输出并排空 stdout 与 stderr，因此大型日志导出在通过管道传递给其他进程时也能保持完整。请同时检查 JSON 结果与退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **Backend 安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **操作系统监管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **数据库 Schema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程节点** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **机群（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`（`--prepare`）, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 无需启动应用即可显式采集私有 SQLite 中的引导依赖声明。该命令需要管理员权限，使用受控的独立读取进程，并在保留上次成功元数据的同时返回单个应用的失败信息。图谱读取仍对查看者保持可用。在应用或依赖重建后请执行刷新；使用 `project topology` 或 `topology show` 查看源码/采集时间及覆盖范围警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可读取独立归属的本地栈上已准备候选版本的声明。管理员可以在上一发布版本运行期间采集这些声明。详见[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 将栈声明的 `capacity` 策略与已配置、就绪和计划中的副本数进行对比，并可选择将符合条件的新增副本暂存到拓扑草稿中。

`omnitron topology show <project> <stack>` 读取已配置、期望和观测到的部署位置（placement）。`export` 写出可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行校验；`apply <project> <stack> <plan-id>` 接受该目标方案。接受操作不会修改可执行配置或运行迁移。详见[拓扑评审、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择前缀范围，`down --steps N` 回滚后缀步数。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装环境。对于集群化控制器的 schema 变更，请使用经过评审的 backend schema 工作流。详见[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行（resident execution）。`backend upgrade <sealed-dist> [--from-check <file>] --check` 用于校验候选项与回滚产物；如果不带 `--check`，它仅替换常驻模式的后端。`backend abort <checkpoint>` 在旧实例退役前取消准备工作；`backend recover <checkpoint>` 会拒绝抢占无关的存活后端，但在启动选择（startup-selection）发布被中断时，它可以协调并接管已验证的后继版本。当公共后端 API 不可用时，可传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）对中断的激活进行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。执行经过审核的恢复（`--review <sha256>`）需要指定显式模式：`--certified-source`（无检查点；用于受管理的 macOS 用户安装，其恢复的已准备源已发布就绪证书，随后在 `unconfirmed` 挂起状态下退出）、`--current-state`（无检查点），或 `--certified-candidate`（同时需要位置参数 `<checkpoint>`，以及 `--check` 或 `--review <sha256>` 之一）。在不带 `--certified-candidate` 的情况下将 `--review` 与裸位置参数 `<checkpoint>` 一起传入将被拒绝，以防检查操作意外执行恢复。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中而不激活（对于管理端接收器安装会输出 `receiverRetentionProtocol: 1`，当复制前预留空间检查拒绝复制时会输出带有 `kind: 'runtime-copy-refused'` 的 `RuntimeCopyRefused` JSON）。`omnitron backend installation [--recovery] --json` 用于报告其启动选择、未完成的激活，以及（配合 `--recovery` 时）恢复记录。`omnitron backend select <sha256>` 仅在后端和执行所有者均已停止时选择一个已安装的发行版。正在运行的安装应使用 `backend upgrade`；它会在就绪后提交选择并保留回滚。稳定的启动器位于 `$OMNITRON_HOME/runtime/bin/omnitron`。

该启动器会跟随所选的 CLI，同时保留用于恢复的独立管理引导程序。如果先前的更新使启动器停留在旧发行版上，请使用当前 CLI 运行 `omnitron backend launcher --json`。此命令会验证所选的已安装运行时，并在安装锁下原子性地刷新启动器。它不会选择不同的后端或重启服务与应用，并且会拒绝存在未完成激活的情况。常规的帮助和版本调用会读取私有选择记录，而不会重复完整的后端产物准入检查；后端的启动与切换仍会验证完整的封装运行时。

在调度所有者重启之前，请先安装候选项，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

结果会标识当前发行版、拟议发行版以及迁移范围；传入 `--check-return <selected-sha256>`（与 `--schema-plan` 不兼容）可在单次只读检查（`returnCheck`）中同时验证部署与回退运行时、双向迁移以及实时冷启动基础设施预览。当支持直接冷态 A→C 替换时，其 JSON 还会报告 `directPairRestartProtocol: 1`，并针对在所有者切换前需要重新投递或检查回执的用户服务控制器托管应用报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在应用在线期间运行此检查。执行选择时，会在后端和所有者停止后于安装锁下重复这些检查。禁用了集群协调的独立受监控工作节点会比较两个发行版中完整的 SQLite 迁移注册表。控制器、已注册工作节点以及未证明受管角色的安装则会比较两个注册表。变更的工作节点迁移需要单独的数据迁移过渡。冷选择检查成功并不代表满足在线所有者兼容性；请使用 `backend upgrade --check` 来做该项判定。

热后端审核要求控制器与守护进程（guardian）均支持 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审核的控制器、配置摘要以及确切的备份尝试记录。应用升级时仅能通过其日志修订版本取消那些归属自身的尝试。在旧实例退役前，候选项仍会校验冻结的检查点；审核本身不会发布恢复证书。未知的结果以及新的备份尝试都会阻塞此次切换。独立升级会在该命令中执行一次全新的准入检查；单独运行的 `--check` 仅用于检查，并非持久性批准。Fleet 与 local-sync 计划则会在多次调用间保留其经过审核的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 会记录一份私有切换计划。`omnitron backend guardian apply <plan> [--check]` 会在保留执行所有者和应用进程的同时，对该计划进行校验或应用/恢复。现有的后端发行版会在更新后的 guardian 下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过明确审核的兼容新增内容保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁下应用或恢复该计划。回滚后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将同一已应用的扩展绑定到修正后的候选项，同时校验原始运行时和确切的数据库历史记录。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 要求在其两个封装发行版之间进行升级或回滚时提供该确切的已应用计划。旧版桥接、变更的定义、外部数据库以及本地节点模式（schema）切换均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在已应用主库扩展后执行冷选择。它会检查私有发布的回执、原始封装发行版、实际数据库以及完整的迁移历史记录。后续候选项必须具有与计划目标完全相同的主节点和子节点迁移树。该命令仅检查数据库，既不应用迁移，也不批准新的扩展。实际执行选择仍要求后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审核，并在仍有其他未解决操作时拒绝执行。

请使用候选项的 CLI 来执行 `backend upgrade --check`。它会在排空（draining）或委派之前检查所有者声明的生命周期契约；不兼容的所有者需要进行有计划的所有者切换。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 在执行所有者崩溃后恢复 {#recover-after-an-execution-owner-crash}

所有者的非正常退出可能会留下仍在运行的应用进程。新所有者无法接管其原生进程句柄，且常规启动会拒绝同一次引导（same-boot）内的非正常退出回执。在停止存活的应用之前，请保留崩溃证据并准备针对具体节点的排空与回滚方案。

在启用 launchd 的 macOS 或启用 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔的列表提供崩溃前记录的每一个应用、工作进程及后代进程的 PID（包括非 Node 进程）。该计划会绑定进程生命周期、主机引导、已配置的服务、控制器日志以及非正常所有者回执。Linux 还会记录已配置的 cgroups；macOS 则会记录 launchd 域、原生引导会话、观测到的后代进程及其保留的进程组。该命令仅写入私有的计划/封装记录；它不会打开 SQLite、停止服务或向应用发送信号。已变更或旧版未封装的计划需要重新准备。

在经过单独批准的排空操作之后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧所有者身份均已终止、两个已配置服务均已停止、观测到的所有权组为空、所有已记录的进程生命周期均已结束，且内核中不存在执行套接字（execution sockets）。未知或不完整的观测结果、已变更的配置、日志、引导会话或计划均会拒绝恢复。仅可移除已证实失效的旧所有者套接字。原始的非正常回执会被归档，绝不会被修改以宣称这是一次正常关闭。

在 macOS 上，此证明涵盖所提供的身份、观测到的后代进程以及保留的进程组。普通 launchd 用户没有与 cgroup 等效的隔离机制：对于从未记录在该队列中、且已脱离并重新挂靠父进程的进程，无法可靠地被发现。请包含独立记录的后代进程并审计排空过程；切勿将进程名称搜索结果为空视为证据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导栅栏（boot fence）使用与进程生命周期检查共享的 `kern.bootsessionuuid`。历史上的 `kern.boottime` 文本在同一内核持续运行期间可能会发生漂移；时间戳变化绝不能证明发生过重启。即使脏的旧版回执文本有所不同，也需要进行显式协调。新计划会绑定当前 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新准备。真正干净的旧版回执仍符合正常启动条件。当旧版或格式错误的日志写入器身份对应的 PID 仍存活时，其状态会保持未确认；诊断信息会说明这种不确定性，只有在确认原生进程终止后才会继续恢复。

兼容的替换所有者会在启动应用之前，在内核锁的保护下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已锁定的文件描述符；进程终止会自动释放该锁，而无需删除锁文件或信任失效的 PID。持久化的消费记录还能在最终确认发布失败时防止重放。这些私有记录用于防范意外的竞态条件与中断的恢复；它们并非针对具有相同文件系统 UID 的其他进程的认证凭据。

启动失败需要重新制定计划并收集新的原生证据。不含此恢复契约的旧版运行时，只有在替换版本完成了真正干净的关闭之后才能恢复。切勿在发生另一次所有者崩溃后承诺无条件回滚旧二进制文件。孤儿进程的自动接管尚未实现。

请参阅[要求、首次切换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生制品验证。`omnitron runtime update`
负责本地监管、Console 和已记录栈的受审查切换。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选项的情况下，验证封装文件、链接、可执行权限位及主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已验证的候选项，并记录当前安装、栈选择、基础设施及恢复计划 |
| `omnitron runtime update apply <digest>` | 重新检查并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要时还会检查已安装的候选项。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整观测到正在提供服务的候选项，而不停止、启动或重放操作 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入，或在进程切换后恢复并检查先前的安装 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 根据记录的计划摘要预览或恢复在运行时更新后推迟的应用 |
| `omnitron runtime update reserve <directory>` | 在不停止运行中服务的情况下预分配候选 Console 容器 |
| `omnitron runtime update discard <directory>` | 释放此实例记录的未使用的 Console 容器预留 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update`
期间向 stderr 输出以换行符分隔的进度事件。对于处于干净 Omnitron
检出目录中且开发范围未变的场景，`pnpm exec xec update local-auto --status`
可查看当前回执，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
则通过 `local-sync` 预览或应用下一个合格提交（在无任何更改时，会复用先前
`--dry-run` 已验证的已安装运行时及匹配的已准备计划）。设置
`OMNITRON_DEV_BUILD_ENV` 可在可复用的本地构建中添加额外允许的编译器环境变量白名单。

要查看本地更新期间的进度，请运行 `omnitron runtime update status`。
即使守护进程已停止或候选项不可用，Agent 也可以使用
`omnitron --json runtime update status --journal` 读取回执。
`receipt.phaseEnteredAt` 会记录更新器首次进入每个阶段的时间。
如需获取已验证的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

应用之前，请先审查返回的范围、就绪条件以及恢复限制。
`pnpm exec xec update local-sync --review <digest>` 会执行切换，
并可能重启列出的应用。若收到中断的响应，请通过
`pnpm exec xec update local-sync --status` 进行检查；切勿重复执行状态不确定的操作。
如果候选项已经在提供所审查的状态，请使用
`pnpm exec xec update local-sync --review <digest> --reconcile`。
回退恢复请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
缓存目录必须仅对当前用户私有。对于相同的提交与原生 Node 生成器，Xec
会复用已验证的运行时；若检出目录发生变更，则需要重新准备。在开发检出目录中，
它还会发现对应于该精确提交、平台、架构和 Node 版本的已完成本地发布构建。
字节会在使用前于本地完成验证，无需再次构建、复制归档或发起 CI 请求。
若所选制品无效，验证将直接失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：** 主机准备阶段会保留其已验证目标的进程本地文件系统证明。
复用时会检查每个条目的标识、权限、所有权和更改时间，而无需重新读取相同内容。
文件、链接或清单一旦发生变更，该证明即告失效；恢复旧字节也无法使其重新生效。
新进程或独立副本会独立执行验证。仅凭序列化的路径和 SHA-256 绝不足以授权跳过验证。

打包过程最多会同时复制 4 个独立包。安装过程最多同时刷盘 16 个常规文件，
随后在后代条目完成后再刷新目录。每个阶段都会等待其已准入的 I/O 完成后再返回失败，
并且安装仅在验证和持久化均成功后才会发布。这些并发上限在不改变备份、实时状态或回滚准入机制的前提下减少了串行工作量。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage`
会在封装运行时安装完成后立即返回安装回执。`local-sync`
会返回已准备的计划供审查。临时构建目录由独立进程回收。检查清理状态时请保持相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、
其上次移除尝试、所有错误信息，以及来自 `$OMNITRON_HOME/runtime/accepted-cleanup.json`
的 `automatic` 验收后清理工作器状态（`queued | started | deferred | complete`，该状态在
`xec update local-sync --status` 和 `xec update local-auto --status` 中也会以
`cleanup` 字段呈现；自动退役仅在连续且未中断的已接受所有者交接链条中释放
`runtime/local-updates/` 下过时的角色引用）；也可以运行
`pnpm exec xec update local-cleanup --installed --status` 或 `--review <sha256>`，
以检查并退役 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时（会保护最新的
5 个版本、近期访问过的目录树以及活动/回滚/Docker 引用）。发生中断后，请运行
`pnpm exec xec update local-cleanup` 以继续执行。干净的本地提交会在 `.runtime-build.lock`
下复用已验证的冻结 `node_modules` 目录树（可跨独立的 `pnpm exec` 检出目录工作；在严格的嵌套
`verifyDepsBeforeRun=error` 下，可为单个新增子路径导出复用已封装的工作区链接；在读取负载之前若发现缺失链接或外部硬链接会快速失败；并在 macOS 上按存储写入顺序读取 APFS 克隆），且构建空间检查会自动检测 macOS 磁盘映像底层卷（可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量下限，限制在 1–8 GiB 范围内）。
辅助 Xec 更新子命令还包括 `xec update revalidate`、`xec update reattest`、
`xec update deploy`（同时支持 Linux systemd 与用户管理器 `kind: 'user'` 策略）、
`xec update host-auto`、
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
（通过独立的已验证操作器封装未确认的直接准备）、
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
（在已接受的直接安装或已验证的历史迁移之后，退役过时的 `pending: 'prepare'` 日志条目；绝不用于不确定的应用操作）、
`xec update fetch <commit> ... --baseline-catalog <file>`
（将归档下载与读取锁分离）、
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
（生成只读流水线以测量已分配的 Linux 磁盘使用量）、
`xec host-operator <commit> ... --user-pair`
（在 `$OMNITRON_HOME/user-pair-operators/<review>` 下注册已验证的用户管理器归档），
以及 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
（使用有界范围下载恢复中断的 GitHub 发布准备）。
该工作器会在移除前检查目录标识与构建锁。在整个清理过程中，已安装的运行时和更新回执始终保持可用。

准备阶段相对于正在运行的工作是只读的。其计划会明确列出应用更新时可能会取消的由本地持有的精确备份尝试。
恢复操作、未知结果以及未确认本地所有权的操作仍会阻塞准入；它们绝不会被视为成功取消。

在最终验证期间，已准备应用的健康状态始终作为验收下限。执行 `apply` 时，
更差的健康状态会在准入或进程变更前被拒绝；已审查的计划不会被替换为更弱的基线。
仅健康状态改善时仍保留原摘要。包括应用代次、配置、角色和基础设施在内的其他变更，依然需要通过现有检查。
冷启动基础设施预览会验证保留的项目检出网关代次，并使用类型化的 `issue` 代码标记拒绝原因
（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、
`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`），
从而将不健康或未验证的对等服务与网关自身区分报告（且未变更的实时分配上的 `probe-pending`
可在启动后观测截止时间内稳定下来）。
这并不会使工作器轮换与先前的计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照保留其完整的完整性摘要。比较其重启意图时仅排除项目的 `loadedAt`
时间戳，因此重新加载相同的定义不会使计划失效。配置、启动顺序、环境、发布选择以及所有者/清单标识均保持绑定。

最终验收会在统一的 15 分钟截止时间内观测角色、应用、健康状态、源码监视、保留的启动定义、Console 以及原生容器。
显式处于待定状态的启动或就绪观测可以在该预算时间内稳定完成。若意图发生变更或出现外部所有权，则会立即拒绝。
读取丢失或观测超时会记录 `recovery-required`，而不会自动退役可能处于健康状态的候选项。
请检查回执并调和完整的服务状态，或请求恢复；这两种操作都不会重复执行不确定的启动。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告已超时的预算。当某个子系统提供了挂起观测时，`details.lastObservation` 会标识其阶段、原因以及任何已报告的 PID。当你离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可以标识挂起的 Console 发布。`applications` 观测可以指明正在等待新进程代的应用程序。

应用已审查的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建版本中，带有 `consolePublication` 的计划会在当前 Console 和应用程序提供服务期间分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建产物必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和完成的时间。一旦旧 Console 释放其地址，控制器就会启动同一个容器，并通过 HTTP 读取其构建戳。丢失的 Docker 响应会根据已记录的 ID 进行核对协调。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能会完成服务停止，而其原始 nginx 容器仍然占用 Console 名称和端口。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用程序启动。在同一构建版本上，同样的错误也可能阻塞恢复操作。在安排运维人员协助恢复之前，请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供的构建产物。在确认提供服务的身份之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监控的停机之后验证哪个容器持有公共名称。它会在启动选定的控制器之前，按完整的 Docker ID 释放已审查的前任容器。如果 Docker 丢失响应，恢复流程会使用相同的退役回执来观测该 ID。如果公共名称处存在不同的容器，则会阻塞该操作。重新检查已就绪的分配时，会保留其首次就绪的时间。

在准入阶段，控制器会暂停新的备份，并可以取消计划中列出的未完成尝试。已经完成的尝试只会被观测记录，而不会重放。随后，控制器要求在停止任何进程之前必须具备全新的恢复证书且重启意图未发生变更。新的备份尝试或变更后的活动修订版本需要重新审查。正在提供服务的控制器会针对此准入契约通告 `runtimeRestartAdmissionProtocol: 1`。

该暂停状态在后端替换期间仍然有效：新控制器会在恢复调度计划并允许备份效果之前读取同一个原生更新回执。在 `accepted`、`rolled-back` 或 `aborted` 持久化之后，已保存的调度计划会恢复执行，即使 CLI 响应丢失也是如此。在暂停保持期间，单个限定作用域的观测器会在一秒后重新检查该回执。它绝不会清除未知的备份声明，也不会重写运维人员的调度计划。`omnitron backup schedules` 会报告此暂停状态；如果证据缺失或无效，其 JSON 的 `admission` 字段会包含更新摘要/阶段或 `unconfirmed` 原因。

如果准入在停机之前失败，更新会释放自身的暂停状态并记录 `aborted`；应用程序会继续运行，而不会执行回滚重启。释放确认丢失会导致回执中保留 `draining` 状态。恢复该阶段只会释放同一计划的准入，而不会停止或恢复应用程序。`omnitron backend status` 会继续报告所有活动和恢复阻塞项。

回滚后端也必须支持经过审查的栈启动，除非每个栈都已经拥有完全匹配的已保存基础设施保留审查。安装新的候选版本并不会为之前的运行时添加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅后端过渡。在审查并激活该过渡后，再次准备 `local-sync`。仅后端步骤会保留所有者和应用程序；随后的本地计划会涵盖它们的重启，并保留已升级的后端以供所有者回滚。有关其范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程验证器会从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会针对已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数，并接受一个可选的 `readDetails` 回调，该回调会在摘要验证与最终单次新鲜度检查之间执行。发生变更的快照会使该证明失效；它并非用于执行或激活的持久授权。

## 跟踪部署 {#trace-a-deployment}

打开 **Projects → Deployments** 并选择目标栈。将发布 ID 和接收方与你正在跟踪的操作进行匹配。已完成的传输仅确认交付成功。在关闭窗口前，请检查每一代的启动状态和健康状况。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 为选定的发布方以及固定的项目和框架提交编写 Pipeline 定义。保存前请先审查其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包括环境变量值。请妥善保密输出内容。使用 `omnitron pipeline status <runId>` 查看某次执行的状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 在已注册节点上验证已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用物理验证运行。随后 `omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行已审查的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退发布版、探测提交和 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该发布版。在停止任何服务之前请先审查其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。核对协调会读取回执。仅凭缺失的响应无法判断接收方是否已经采取了行动。

- 对于选定的发布版，使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的代**。提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用程序，而不会启动另一份副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与已审查的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览在前置条件失败后被跳过的应用程序。在提供 `--review` 之前请先验证建议的列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请使用合格的检查器执行 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令是 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测结果并验证主机和重启证据。

`omnitron service recover-installation` 会审查已失效的安装程序及其租约。仅在已注册的实例上退役已审查的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流。请将其回执随该次运行一同保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。自动在当前工作目录或其任意父目录中检测 `omnitron.config.ts`。

| 选项                         | 作用                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | 显式指定 `omnitron.config.ts` 的路径                  |
| `-p, --project <name>`       | 初始项目名称（默认：从当前工作目录自动检测）          |
| `-f, --foreground`           | 在前台运行守护进程，附加到当前终端或进程管理器        |
| `--no-infra`                 | 跳过 Docker 基础设施配置                              |
| `--no-watch`                 | 在全局范围内禁用守护进程的文件监听                    |
| `--master`                   | 首次运行：配置为集群中的主节点                        |
| `--slave [host:port]`        | 首次运行：配置为从节点；可选指定主节点地址            |
| `--webapp` / `--no-webapp`   | 切换是否自动启动 Console UI                           |

前台启动会将控制权交还给守护进程生命周期，而非 CLI 退出处理程序。初始化完成后，进程会继续提供 RPC 服务；由 Titan 负责其关闭流程。如果守护进程已在运行，再次执行 `up --foreground` 会报告当前状态并返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅停止此独立安装所拥有的每一个受管项目、技术栈及基础设施容器。仅输出文本内容（在启动前若检测到 `--json` 或 `OMNITRON_OUTPUT=json`，将以退出码 `2` 拒绝执行），并在关闭失败或无法连接到守护进程时以非零退出码退出。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具可用性、已配置的构建器容量、活动和排队中的作业，以及对共享存储发布的支持情况。支持 `--json`，便于集成到 CI 或流水线卡点中。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建作业，可选择限定为某一个已注册的 `[project]`。支持 `--json`，适用于代理或 CI 客户端。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建作业的详情，包括其卡点、进度和最近一次错误。传入 `--follow` 可持续观察阶段状态转换，直至作业结束；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消单个正在排队或执行中的构建作业，而不影响其他项目占用的构建槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与 Console 部署对话框相同的只读方法，读取本地或远程技术栈的部署准入决策。支持 `--json`，并在被拒绝时以非零退出码退出。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：审核在同一持有者及保留容器上的应用重启 |
| `--add-application <name>` | 配合 `--infrastructure preserve` 使用，审核在支持 `stoppedStackReconciliation` 的接收方上添加一个独立应用（无启动依赖或迁移） |
| `--return-expansion <digest>` | 配合 `--infrastructure preserve` 使用，审核从单应用扩展回退（将生成的审核摘要传入 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新核验精确的已准备替换源 |
| `--recovery-release <id>` | 审核已通过迁移后架构写入验证的回退版本 |
| `--recovery-run <uuid>` | 恢复版本的原生验证运行 ID |
| `--recovery-probe <commit>` | 已验证的应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查受监督的应用及增量迁移的首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生已关闭的物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。仅输出文本内容（遇到 `--json` 和 `OMNITRON_OUTPUT=json` 时将以退出码 `2` 拒绝执行；如需结构化的存活检查，请使用 `omnitron --json status` 或 `omnitron --json health`）。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时强制终止本地守护进程。此操作不会执行应用的优雅排空；事后请检查运行中的进程和持有者回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻模式（resident mode）下，持有者（owner）负责维持应用运行，而独立的守护监督进程（guardian）负责监督后端。在耦合模式（coupled mode）下，守护进程同时持有应用进程，因此其故障可能会中断应用运行。操作系统级监督与应用监督各司其职。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron service install` | 注册操作系统监督；常驻模式要求后端和持有者均处于停止状态 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的持有者/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 独立于所选的守护监督进程/后端，准备一个已安装的持有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用的 Linux 服务账户发布其经校验的监督记录并保留前驱记录。 |
| `omnitron service system-pair <action>` | 主机管理员审核、安装或启动专用的 systemd 服务对。安装和启动均要求精确的审核匹配。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在专用的 Linux 服务身份下读取两个保留的运行时预览。 |
| `omnitron service system-transition <operation>` | 监督经审核的 systemd 服务对转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）；在替换不兼容且被拒绝的直接操作器时，`--recovery-review` 也接受前一个 `prepared.json` 的 SHA-256（隐藏命令 `omnitron service system-seal` 用于封装未确认的直接准备）。 |
| `omnitron service receiver-completion --request <base64url>` | 通过独立检查器从其保留的已验证源完成未解决的被动接收方安装，无需重放上传。 |
| `omnitron service receiver-retention --request <base64url>` | 在常规后继版本安装完成后，仅淘汰此前被动接收方暂存目录中已验证的重复 `source/` 和 `runtime.tgz`。 |
| `omnitron service user-enrollment --request <input>` | 只读的 Linux 用户管理器注册检查（必须指定 `--json`；不会发起租约质询或变更操作）。 |
| `omnitron service user-operator <operation> --review <digest>` | 在当前有效的 Fleet 租约下接收或检查已验证但未激活的 Linux 用户管理器操作器（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在当前有效的 Fleet 租约下准备 Linux 用户管理器提案，不执行任何变更操作。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已注册主机上绑定已验证的操作器与 Fleet 用户计划（或检查保留的批准记录）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在当前有效的 Fleet 租约下执行一次（`execute`）或观察（`observe`）精确批准的用户管理器命令（隐藏的 `omnitron service user-pair-maintenance --selector <hex>` 工作器用于处理经审核的网关保持状态）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系统交付转换期间检查或恢复遗留的被动暂存隔离栅栏 |
| `omnitron service recover-installation` | 检查或恢复被中断的操作系统服务安装 |
| `omnitron service uninstall` | 停止受监督的守护进程并移除该服务 |
| `omnitron service status` | 查看操作系统是否正在执行监督以及它报告的状态 |

准备阶段默认将两个角色都指向所选的已封装运行时。`--owner-runtime` 可通过完整的 SHA-256 哈希值选择另一个已安装且经过验证的持有者。其原生可执行文件及声明的能力必须满足所选后端的要求。在经过审核的停止流程后，请使用相同的持有者哈希、所选后端哈希和服务作用域进行安装。可在停止状态下重复执行 `service install --prepare` 以审核不同的已安装角色。保存的计划必须仍归属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境变量会精确保留，包括当前 Shell 中不存在的密钥。无效的已保存记录会拒绝准备操作。安装过程在运行时操作锁的保护下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺少 PID 是不够的。安装不会自动停止服务、选择回退版本或升级旧持有者的能力。仅更新后端时请使用 `backend upgrade` 并保留当前持有者。

| 平台 | 作用域（`--scope user\|system`） | 写入的文件 |
| ---- | -------------------------------- | ---------- |
| macOS | `user`（主节点默认） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（在常驻模式下另附 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（在常驻模式下另附 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（在常驻模式下另附 `omnitron-owner.service`） |
| Linux | `system`（从节点默认） | `/etc/systemd/system/omnitron-daemon.service`（在常驻模式下另附 `omnitron-owner.service`） |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 仍保持其原有语义。优雅执行的 `omnitron down` 会以退出码 0 退出并保持停止状态；而程序崩溃或收到 `SIGKILL` 导致异常退出时，进程管理器会自动重新拉起服务（在 launchd 上为 `KeepAlive={SuccessfulExit:false}`，在 systemd 上为 `Restart=on-failure`）。安装系统服务不会剥夺 `down` 命令的停机控制权。

在耦合模式下，进程管理器运行的是与 `omnitron up` 派生时相同的 `daemon-entry.js`——即同一个守护进程代码路径配合两种启动方式——并且该入口点持有单实例 PID 保护锁，因此两者永远不会同时绑定启动。

## 开发 SDK {#development-sdk}

自 Omnitron 0.4.9 起，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源码文件未发生更改，已修复的包安装也会被重新解析。CLI 和 RPC 仅对已确认在线的应用报告成功；在重试之前，请检查失败或正在进行中的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备使用方工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择一个本地 SDK 并监听其变更；`--stack <name>` 启用对所监听本地应用的刷新；`--reuse-only <digest>` 复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经审核的基础设施上启动已停止的本地工作树并继续监听。添加 `--no-watch` 可执行单次运行。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 验证导入并显示当前活动源。对于堆栈，将其 SDK 输出和当前属主代际（owner generations）与已记录的刷新回执进行比较。`--explain` 会对本地注册表元数据、检出修订版本/目录树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新的 macOS 回执会绑定 APFS 卷 UUID + inode）执行离线诊断，无需联系属主（`admission: "not-checked"`）。支持全局 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未更改的已接受注册表 SDK 上确认一次全新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的更改），而不影响其他堆栈。接受与仓库对象格式匹配的完整小写 SHA-1（40 位十六进制）或 SHA-256（64 位十六进制）使用方提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 查看下一次开发选择是否需要恢复快照。省略 `--check` 可在使用方提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 针对属主检查已记录的 SDK 启动。省略 `--check` 可确认已签收的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在使用方停止的情况下，审核当前文件。`--review <digest>` 会接受经过审核的状态，并将先前的未确定尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 恢复或准备经过审核的冻结注册表 SDK 切换，并附带显式回滚产物（验证完整的 SHA-1/SHA-256 使用方对象 ID；在没有先前 SDK 回执的首次切换中，可在 `plan.before.rollbackPatch` 下保留一个精确的已提交 `@omnitron-dev/prism` 补丁用于回滚；检查固定了不同 pnpm 版本的对等本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 二进制文件的绝对路径） |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节内容和依赖绑定，无需重新构建或安装 |

每个命令都接受 `--project-dir <path>`。开发者选择仅在当前机器本地生效。监听器在 `sdk dev` 的前台运行；保存选择不会创建后台监听器。请保持该命令运行，或在退出后恢复运行。

`recover` 需要一个已验证文件所有权且源码应用已停止的保留切换记录。指定 `--stack` 时，它还会检查所命名的本地堆栈。如果某些无关编辑或输出的所有权未在构建或安装中断前记录，它会拒绝覆盖。恢复操作会还原字节内容和绑定关系，但不会重启应用或证明其就绪状态。请在恢复工作前检查 `sdk status` 及经过审核的堆栈状态。

自 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器（producer）以及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前最新构建。源码或依赖项变更、未完成的构建或较旧的检查点都需要通过 `sdk dev` 重新构建；状态检查绝不会执行安装、构建或重启应用。

对于运行已确认注册表 SDK 安装的堆栈，`sdk status --stack` 还会验证由一系列已接受的 `local-sync` 运行时更新所产生的新应用代际（当已链接的 `registeredPath` 解析到其物理 `root`，且服务代际、属主 ID、保留停止 ID 及清单在 prepare、admit、restore 和 accept 各阶段均匹配时，使用由 `runtime update prepare` 附加的只读 `registrySdk` 基线）。`registrySdk` 仅作为 `sdk status --stack` 的基线依据——它绝不会修改安装回执，也不会授权 SDK 选择、恢复、对账或迁移，且不能由中止的计划、回滚、普通的停止/启动、`preservationRenewal` 或已更改的检出生成。在 SDK 保留期间，进度行最多每 2 秒报告一次（并在 `verify` 时报告一次）已完成的常规文件数、符号链接数和逻辑 MiB 数。

SDK 监听使用 Xec Loader 进行文件系统观测。自 Omnitron 0.4.9 起，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定更改是否需要构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不受支持或无边界的监听根目录会产生显式错误。原子保存会被检测到，多次更改会被合并，而在构建期间所做的编辑会在构建完成后处理。生成的输出和已安装的依赖项不会触发重建循环。取消操作会关闭监听器并等待当前活动构建完成。
参阅[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目（project）*是指包含多个命名堆栈的单个仓库。只需注册仓库一次；子目录配置会向该属主贡献堆栈。有关组合与安全合并的说明，请参阅[项目与堆栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册仓库（仅一次） |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源堆栈；可选的 `--registration` 可保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 将已导入的配置源恢复为独立注册项，而不重启应用 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖关系与覆盖范围警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导配置并报告其基础设施需求 |

别名：`omnitron proj` 的作用与 `omnitron project` 相同。

## 栈管理 {#stack-management}

*栈（stack）*是项目中的命名环境（典型值为 `dev`、`staging`、`prod`）。栈将部署和基础设施的作用域限定为项目应用的一个子集。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 所有项目中的全部栈（使用 `-p, --project` 筛选） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除一个栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 栈中各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 每个栈、节点和应用的最新远程传输观测信息，包括其操作 ID 及任何发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理员预览或确认[已保留容器的观测结果](#revalidate-local)（`--checkout-restart` 用于衔接早于检出网关重启恢复功能的旧版本地后端）。保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员预览或确认在带有已保留容器的运行中本地工作树栈上执行[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后审核本地网关变更，且不启动应用。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储中获取缺失的发布版本，检查目标准入条件并在本地或远程栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动栈。显式指定的发布版本将成为持久化的本地选择。后续启动会复用该选择。配合 `--infrastructure preserve` 时，`--add-application` / `--return-expansion` 用于应用或回退单应用扩展。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动处于停止状态的本地栈，并清除其发布版本选择。仅限发布版本的栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止中恢复节点上保留的发布版本。部分恢复或未确认的结果会以非零状态码退出。请在 `--json` 输出中检查每个节点的状态。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认操作会停止应用和容器，同时保留卷。添加 `--keep-infrastructure` 可仅停止应用，同时保留容器及所有权。执行时请使用相同的模式与摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停止还会禁用自动应用恢复并保留所选的发布版本。后端或所有者重启时不会再次启动它；请显式使用 `stack start`。两种停止模式共享相同的权限、审核流程、执行围栏和逐节点回执。无法确认保留状态的旧版远程节点会阻止准备工作，而不会采用破坏性回退方案。参见[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启之后 {#revalidate-local}

如果相同的容器重新恢复健康状态，但其观测代次发生了变化，管理员可以在运行中的后端上审核相关证据。这需要一个拥有自身基础设施的已注册本地栈、一个保留分配以及一项现有的保留模式启动批准。

```bash
omnitron --json stack revalidate sample dev
```

比对预览中的项目、栈、容器 ID 及变更内容。在决定是否确认之前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认效果 |
| --- | --- | --- |
| 批准记录仍然匹配 | `unchanged` | 已保存的启动批准保持有效。 |
| 仅原生观测结果不同 | `renew` | Omnitron 使用该观测结果续期批准。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统接收新的观测结果。已保存的启动记录保持不变。 |

如果启动需要单独审核，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要确认，请将准确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。这会再次检查容器。容器被替换，或所有者、配置、入口绑定发生变更时，确认将被阻止。这两个步骤均不会启动应用、预配容器、选择发布版本或运行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在带有已保留网关容器、独立拥有且运行中的本地工作树栈上，管理员可以在两个不同的 40 位字符 Git 提交之间，审核并重载单个在两者间发生变更的现有 `lua/*.lua` 文件（权限模式 `0644`），而无需停止应用或替换容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件是否与 `--to` 一致，校验四个只读网关挂载（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（当先前已确认的重载仅在等待监控器协调时则返回 `"adopt"`）以及一个 64 位字符的 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一份私有意图回执，发送一次 `HUP` 信号，等待同一 master 进程下的替换 worker 进程就绪，并且仅当 `launch` 为 `renew` 时才续期已保存的启动批准。如果确认期间 RPC 确认回执丢失，CLI 会以非零状态码退出并显示 `outcome: "unknown"`，且不会自动重试；在采取其他操作前，请再次检查栈并重新预览。

对于已停用的本地栈，请将 `--retained-stop <uuid>` 与当前已完成的 `--keep-infrastructure` 停止配合使用（在没有运行中基础设施监控器时执行的冷网关停止，会在 `stack stop --keep-infrastructure --dry-run` 中设置 `coldGateway: true`，并且需要独立的清单确认以及显式的 `--review <digest>`，同时记录 `retainedGatewaySha256`）。`--revalidate` 与 `--retained-stop` 互斥，且 `--retained-stop` 必须是小写 v4 UUID。请核对每一个保留的容器 ID、启动时间和 Lua 哈希值。添加 `--review <digest>` 时，请保持相同的提交与停止 UUID。预览与确认均会报告 `savedStart: null` 和 `launch: "separate-review-required"`。应用将保持停止状态。网关回执并不授权执行 SDK、备份或数据库迁移操作。

### 使用已保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审核的停止之后，使用返回的摘要执行该确切启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入条件及原生基础设施证据。它会跳过预配、初始化设置、迁移、静态资源上传和环境预配；若出现不匹配，则会拒绝启动。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审核。

`stack stop --keep-infrastructure` 会持久选定保留策略。普通启动或自动启动无法静默将其替换为协调操作。显式的 `--infrastructure reconcile` 是一项需要单独审核的预配、初始化设置与迁移操作。责任边界请参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告也会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能伴随计划的创建/下载操作）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查成功并不保证数据库迁移或应用启动一定成功。该操作不会执行任何预配或迁移。

本地 Docker 检查包括已声明容器的所有权、规格变更、健康状态、镜像与命名卷的可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查仍明确处于不完整状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置即守护进程已加载的配置；编辑项目配置文件后请重新加载它。

### 将已停止的栈迁移至已审核节点 {#move-a-stopped-stack}

| 命令 | 确立内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合条件的构建机上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取该发布版本及接收方的公开主机配置与单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 验证已安装的私有配置，并授权在 Linux 接收方上执行短期被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的凭据安装已审核的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包核验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审核已停止栈的发布版本与接收方。将返回的摘要传递给 `--review` 会记录该放置决策（确认启动请使用 `stack confirm-start --journal-run <ids...>`）。 |

放置决策确定了目标位置。请在启动后验证运行时健康状态及应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态（存在时会打印 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，并使用 `omnitron watch resume <app> <receipt>` 恢复该注册以响应后续变更。

这些命令接受 `[app]` 参数。未指定应用时，它们将对**所有**受管应用执行操作。

`start`、`stop` 和 `restart` 仅产生文本输出，并会在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。若要以结构化方式查看操作后的应用状态，请使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 通过运行中的守护进程启动指定应用。全局启动也可以同时拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止所选应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止并重新启动 |
| `omnitron reload [app]` | 为指定的 bootstrap 应用按顺序重载受监督的子进程，并在首个子进程失败、身份变更或 30 秒健康检查超时时中止。Classic 应用会执行重启。当前的批量命令会触发完整重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限定为单个进程组。已存在的应用会使用其已注册的启动定义（项目重载后亦然）。如果两个栈共用了同一个短名称，操作员必须选择完整名称。当缺少已注册的句柄时，start 和 restart 会接受来自匹配项目与栈的声明。如果指定应用的启动命令无法连接守护进程，则会报错退出。使用 `omnitron up` 启动守护进程时，也可以一并启动其配置的栈。使用 `omnitron stop all` 可对所有受管应用执行停止操作。这些操作均要求守护进程处于可响应状态。遇到守护进程不可用提示或连接断开时，切勿盲目重试，请务必先通过 `omnitron list --json` 确认实际观测到的应用状态。如需显式关闭守护进程，请使用 `omnitron down`。

指定名称的 `stop` 仅控制当前进程组，而**不会**在已启用的栈中持久化排除该应用。随后的栈启动或开机恢复仍可能再次启动该应用。请勿将停止成功的回执视为端口或工作负载身份会一直保留给替代实例的承诺。`stack stop` 为**整个栈**记录持久意图；它不能用于在同级应用保持活跃的同时排除单个应用。[作用域所有者契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离边界，但公开的单应用生命周期命令尚未暴露这一保证。

## 信息查询 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 每个应用一行，随后每个拓扑进程占一行 |
| `omnitron status` | 守护进程级全局概览（应用、运行时长、Leader、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态系统配置 |
| `omnitron init [--force]` | 在当前目录写入初始模板。覆盖现有配置需要确认或显式指定 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换必须传入 `--force`。从 Omnitron 0.4.15 开始，`--automation`、`--database` 和 `--service` 可为新的[项目初始模板](./projects.md#choose-a-project)分别选择独立能力。对于已有工作区，请参考[注册指南](./projects.md#bring-an-existing-project)。

**理解 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中有两列所表达的含义无法仅靠单个数字体现。

进程池条目（即声明了 `instances > 1` 的条目）会运行多个进程，列表行中只打印其中一个 PID，因此同时会打印其实时工作进程数：`transform (worker) ×2`。当该数量与拓扑声明发生偏差时，会以黄色显示为 `×1/2`；`doctor` 也会将同样的偏差报告为一条诊断发现。

当没有任何组件统计该行的重启次数时，`RST` 会显示为 `-` 而非 `0`。监督器按子进程维护重启计数，而进程池并非监督器子进程，因此对进程池行而言，如实反映其状态就是未进行追踪。若显示 `0`，则会让“从未重启”和“未统计”看起来毫无区别。

`UPTIME` 显示的是该行所打印 PID 对应进程的运行时长，而不是整个应用的运行时长。如果某个应用已运行一周，而其下某个子进程在一小时前重启过，则该子进程行显示为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与 Console **System** 页面相同的有界采集器。指定名称的节点会通过经过身份认证的网格进行查询。JSON 输出包含目标、采集耗时、完整性以及完整快照。可通过 `snapshot.unanswered` 查看各个采集器的失败详情。退出码 1 表示读数不可用、已过期、不完整，或主机时钟超前过多。即便如此，JSON 中仍会包含所有采集成功的指标。

栈启动操作同样会在 JSON 中公开其执行结果。只有当栈处于运行状态、所有报告的应用均在线且没有缺失的基础设施或节点时，才会返回 `outcome: "confirmed"`。部分响应会包含受影响的资源并设置退出码 1。传输超时会使结果处于未确认状态。在重复发起请求前，请先检查栈与部署历史。

## 监控 {#monitoring}

常驻模式使用独立的所有者服务和后端守护（guardian）服务。有关准备工作、崩溃恢复、系统作用域以及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时跟踪日志。省略 `[app]` 时将读取守护进程自身的日志。

| 选项 | 效果 |
| ------ | ------ |
| `-f, --follow` | 流式输出新产生的日志条目 |
| `-n, --lines <N>` | 显示最近 N 条记录（默认为 `50`） |
| `-l, --level <lvl>` | 指定最低日志级别，可选 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal`。使用 `unknown` 或应用自定义级别则执行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（当守护进程离线时自动回退） |
| `--status` | 显示本地采集、持久队列和数据库提交状态 |
| `--node <name-or-id>` | 从单个已注册的远程节点读取复制的记录；绝不会回退到本地文件 |

在生产环境排查问题时，请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与 Console 相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。查询本机时请省略 `--node`。JSON 输出会记录日志来源与节点；结果为空并不代表未发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表盘，实时展示每个进程的状态、CPU、RSS 内存以及重启次数。按 `q` 退出；拒绝 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

汇总自 `titan-health` 指标的守护进程与应用健康报告。省略 `[app]` 时输出完整的守护进程摘要；支持 `--json`，且当整体状态为降级或不健康时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器以及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置文件检查聚合等待、表计数器、整库大小 `databaseBytes`、关系大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小与扫描次数 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或 Console 中分别重置指标和运行日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可以使用 `--dry-run`（默认行为）预览所选历史记录的数据量。`--scope` 支持 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要小写 v4 UUID，且不能相互组合或与 `--dry-run` 同时使用；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数都会被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库（`public.metrics_samples` 和/或 `public.logs`）中所有应用的对应历史记录（包括已同步副本）。审计记录、同步回执、日志文件、备份以及远程数据库均保持不变。重置完成后，队列中或新产生的条目仍可能继续写入。

在两分钟内使用同一会话和相同作用域下的 `--review <uuid>` 确认一次即可。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时请使用相同作用域配合 `--receipt <uuid>` 检查结果，而不要重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用自行上报的健康状况、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应不能覆盖失败的应用检查项。未指定应用名称时，检查范围包括所有本地应用以及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取同样的结构化报告。当任意检查项处于降级或不健康状态时，人工可读模式和 JSON 模式均会以状态码 1 退出；JSON 输出中会保留各个检查项及其具体原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，以发现尚未纳入注册表追踪的 Omnitron 受管进程与容器。在纳管现有集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整运行中的 bootstrap 应用里某个已声明进程池的规模。进程名称为必填项；classic 应用和单例进程无法调整规模。数量必须为正安全整数。固定进程池接受从 1 到其配置的 `maxInstances`（未配置最大值时则为声明大小）之间的数值。自动扩缩容进程池会保留其声明的初始大小作为最小值，并使用其配置的最大值（若省略，则为初始大小的四倍）。

该操作仅在重启前变更运行时的成员数量，不会重写应用配置；重启后会恢复为声明的大小，且自动扩缩容仍保持启用状态。结果会报告所选进程池的实测数量。面向代理调用时，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请先检查该进程池的状态，然后再决定是否重试。

所有者必须宣告支持 `processPoolResize@1`。旧版本的所有者会拒绝该请求且不会改动应用。仅更新后端并不会为正在运行的所有者添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面检查，报告发现的问题、用于识别问题的证据以及修复问题的命令。

它直接读取数据库而不是通过守护进程访问，因为即使模式（schema）已丢失，守护进程仍然能正常响应 RPC 请求。

**检查范围。**每条发现项的 `id` 都以其所属区域开头，因此下表与输出中使用的列表一致：

| 区域 | 检查内容 |
| ---- | ---------------- |
| `daemon` | 是否响应、响应速度、是否最近重启过，以及是否在聚合指标 |
| `app` | 受管应用及其子进程，以及它们声明的端口与实际响应的端口是否一致 |
| `disk` | 实例文件系统上的可用空间，以及 Linux RAID 或 NVMe 健康状况。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其原生探针新鲜度（`infra.health-probe`）、存储/MinIO 容量余量与作业策略覆盖率（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、已发布端口，以及脱离技术栈的容器 |
| `db` | 可达性、守护进程所需的表、待处理的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小/膨胀情况（包括最旧行的存活时间，以及预览 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的指引） |
| `build` | 比其构建产物更新的源码、从未构建过的源码，以及早于当前所运行构建版本的守护进程 |
| `webapp` | 控制台是否正在提供服务，以及其代理是否能连上守护进程 |
| `logs` | 某条消息主导当天的错误；在无单条消息占主导时出现大量重复；日志行被重复存储两次；某个操作在无限制地重试 |
| `alerts` | 其表达式永远无法触发的已启用告警规则 |
| `metrics` | 是否有任何 CPU 或内存读数传入 |
| `project` | 每个已注册项目的配置，直接从文件读取而非向守护进程查询 |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机外部访问 |
| `doctor` | 自身执行失败的检查项，从而确保任何检查缺口都不会被静默忽略 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读输出（见下文） |
| `--volumes-only` | 按需检查已挂载卷（按 socket 指纹、设备和文件系统 ID 分组，检测 `capacityVaries`） |
| `--compare-volumes <file>` | 将当前已挂载卷的观测结果与已保存的 `--volumes-only` JSON 快照进行对比 |
| `--storage-job <file>` | 对照 `OmnitronInfra.observeStorage()` 检查本地 `StorageJobPolicy` JSON（`<= 128 KiB`，调用方所有，无链接/组/全局写权限；与 `--compare-volumes` 互斥），不预留空间也不验证写入（`data.jobCoverage`、`writeVerified: false`，覆盖不完整时产生 `infra.storage-job` 发现项） |

当任何发现项的严重级别为 `error` 时，退出码为 `1`，因此可用作 CI 门禁。

**“未发现问题”的含义。**无法运行的检查会与已运行且未发现问题的检查分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

不可达的数据库会导致五项检查无法执行，而无响应的守护进程会导致七项检查无法执行。如果没有这一部分，静默缺口与完全正常的结果在输出上将毫无二致，从而把运维人员引向截然相反的判断方向。

在 `--json` 中，同样的区分体现为两个字段：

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

`ok` 表示“未发现异常”；`complete` 表示“已检查所有项目”。只读取 `ok` 的门禁无法区分健康的安装环境和未经检查的环境。

发现项带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会列出该检查原本会报告的 `id`，或在检查涉及多个项目时记为 `prefix.*`。

`project.config-unloadable` 值得提前了解：面对无法加载的配置时，守护进程会拒绝启动，而不是以无应用状态启动，因此这项发现所指出的问题，与你在该项目目录中执行 `omnitron up` 失败时看到的结果一致。该检查直接读取文件而不是询问守护进程，因为持有数小时前所加载配置的守护进程，无法告诉你文件此后是否已被修改。

### `omnitron storage roots` {#omnitron-storage-roots}

预览或保存实例本地文件系统标识（`device` + `inode`），用于可选的控制器存储批量预留（可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设种子）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

添加 `--native` 可直接面向原生本地主机执行。在配置了虚拟根目录的受管主守护进程上，这些根目录还会激活[控制器指标预留保护](./observability.md#virtual-host-reserve-protection)。参见[存储根目录与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存分布和待处理请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖图，而非输出内存与服务信息 |
| `--format <mermaid|dot|json>` | 图表格式（默认 `mermaid`） |
| `--focus <token>` | 将依赖图限制为单个 token 及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

参数看起来像 JSON 时会被解析为 JSON，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用经解析后的环境变量（合并项目、技术栈及单个应用覆盖项之后），默认会对密钥值进行脱敏隐藏。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示密钥值（仅限 `admin`；调用 `OmnitronDaemon.revealEnv` 并在审计追踪中记录一条条目） |

## 远程守护进程 {#remote-daemons}

对本地和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 取消注册 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias\|uuid> [--health]` | 按别名或精确的已注册节点 UUID 检查运行中的角色、所有者观测状态及应用进程（传入 `--health` 可包含带有界失败码的当前守护进程/应用健康状态） |

## 节点群操作 {#fleet-operations}

跨所有远程节点（以及本地守护进程）进行聚合操作。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个节点群的状态 |
| `omnitron fleet health` | 查看整个节点群的健康状况 |
| `omnitron fleet metrics` | 查看整个节点群的聚合指标 |
| `omnitron fleet list` | 列出节点群成员，包含心跳新鲜度和当前生效的调度暂停（placement-hold）修订版本 |
| `omnitron fleet drain <member-id> [--apply]` | 预览（默认）或对精确端点设置调度暂停；正在运行的进程保持启动状态 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 当成员拥有新鲜心跳（`<= 30s`）且修订版本匹配时，预览或清除调度暂停 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 预览或清除离线成员上的调度暂停并将其标记为离线（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 根据固定的请求与回执字节校验先前发布的本地静态资源池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作负载的情况下观测直接 Linux 系统切换及已保存的回滚启动预览 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驱动或检查 Linux 系统切换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要来自主机已接受 `runtime update status --journal` 回执摘要的 `--review <sha256>`，以便在未尝试的 schema-5 计划上核对独立完成的直接安装 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 在不启动替换的情况下，通过独立验证的操作员对未确认的直接 Linux 准备状态进行封存 |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 使用已安装的独立检查器完成或检查未解决的被动接收端安装 |
| `omnitron fleet rollout user-enrollment <file>` | 在构建 `userDeploymentPolicy` 之前，以只读方式检查已注册的 Linux 用户管理器 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或检查经过审核的 Linux 用户管理器操作员归档，但不激活 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 观测已注册的 Linux 用户管理器并返回一个供单独审批的计划 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 将经过审核的用户管理器计划交付给其已注册接收端，但不应用 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 单次执行（`execute`）或观测（`observe`）完全经批准的用户管理器命令 |

对于已注册的 Linux 系统，请遵循[交付与切换](./cluster.md#linux-system-delivery)。
有关应用资源，参见[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（领导者选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 查看已确认的权威节点、原因、租约新鲜度、epoch 以及受接收端隔离（recipient-fenced）的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作需要在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过无回显的终端输入或标准输入存储密钥 |
| `omnitron secret set <key> --stdin` | 显式使用标准输入，适用于自动化场景 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键（隐藏值） |
| `omnitron secret delete <key>` | 删除密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从保险库中的单个 JSON 密钥 `{ "user", "password" }` 原子化地物化或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位于 `0700` 目录内的 `0600` 文件），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到所选的活跃本地控制器，执行一次保险库读取，校验 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）及可打印 ASCII 凭据令牌（拒绝 `user` 中包含 `"`、`#`、`\` 和 `:`），通过 `0700` 权限的 `.{name}.pending` 暂存目录对并发写入进行串行化，对文件和父目录执行 `fsync`，并将 `health.netrc` 原子化重命名就位。它会拒绝符号链接、硬链接、非托管文件、错误的文件模式/UID 或大于 4096 字节的文件；若写入过程被中断，遗留的 `.{name}.pending` 会阻塞后续同步，直到运维人员确认进程退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不要直接绑定挂载该文件。

守护进程会将加密信封存储在其 SQLite 状态存储中；此前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程独占保险库的写入权限。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略密钥值即可在终端中无回显地输入，或通过标准输入从安全来源传入。输入大小上限为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及同时提供位置参数与 `--stdin` 的冲突来源将被拒绝。位置参数传值目前仍保持兼容，但会发出警告，因为 shell 历史记录和进程参数可能会泄露密钥。`secret get` 会刻意输出密钥值，请仅在确需该输出时使用。

请将密钥引用保留在项目配置中，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制可限制哪个应用能够接收该值。切勿将凭据写入源文件、前端打包产物或命令参数中。静态加密并不能免除保护保险库密码短语、状态备份以及主机账户的责任。

远程部署通过 Xec 的 SSH 标准输入通道发送已解析的配置和迁移环境，而不是将凭据嵌入命令参数中。现有的部署租约仍会对这些操作进行隔离防护。节点配置会物化为私有文件（0600），以便应用能够在独立于控制器的情况下重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用自身仍应避免打印密钥值。失败或中断的迁移不会自动重试：在决定是否重新运行之前，请先检查其账本。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 要么执行已注册的单步部署流水线（对照 `OMNITRON_DEPLOYMENT_TARGET` 进行检查 — 参见[验证部署回执](./releases.md#deployment-target)），要么执行原生的经审阅不可变版本替换：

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

你也可以通过 `omnitron stack start <project> <stack> --release <id>` 直接部署或回滚已构建的发行版。回退到先前版本时，使用前一个 ID 执行相同的经审阅工作流即可。对于本地栈，请参见[固定本地栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 为保留的拒绝命令：它们会在不改动任何应用的前提下以非零状态码退出，因为其原先的按应用路径既无法安装指定版本，也无法恢复早期构件。对应的 RPC 变更同样会在修改数据库或进程前予以拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

在不分发或启动应用的情况下构建应用构件。如需构建包含源提交、清单和门禁检查的发行版，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示此机器上所有 Tor 容器的 Tor 隐藏服务洋葱地址，或限定为单个 `[project]` 和 `[stack]`。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理根据各应用的 `omnitronConfig.infrastructure` 配置调配的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 调配并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的栈并显示其本地容器或远程各节点观测状态。[查看清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看一个或全部基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端或单次执行 SQL。该命令会返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的栈所有者（`OmnitronProject`）预览（`--dry-run`）、执行（在使用 `--keep-infrastructure` 停止应用后，传入 `--review` + `--request-id`）或检查（`--status`）迁移；对于已准备好的本地发行版迁移，可附加 `--release <id> --ledger <file>` 以使用按程序划分的账本。在独立生态系统中不指定 `--stack` 时，则按依赖顺序运行工作区的 `pnpm run migrate` 脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重建所拥有的容器。 |

直接的基础设施变更操作需要独立安装环境。对于声明了命名栈的项目，请使用项目和栈生命周期来调配或移除容器。已纳管的节点需要通过集群生命周期协议完成准入。直接容器操作在移除前会校验所有权并使用实际观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 检查单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或替换其经审阅的修订版本而不覆盖并发编辑 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化稳定的经审阅请求但不执行 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并单次启动已准备好的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从经审阅的检查点继续执行，不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执而不派发新任务 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 检查步骤、尝试次数、状态、保留的输出以及可选的 shell 回执校验 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据传递，而非源码替换。失败、已取消或被中断的运行会使状态命令返回非零退出码。有关定义、限制和恢复行为，请参见 [Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不带参数时备份所有本地置备的栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的洋葱身份 |
| `omnitron backup full` | 遍历本主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（全部）数据库或 `full`（完整）轮次配置定时备份 |
| `omnitron backup schedules` | 显示已配置的定时任务、最近一次执行结果和下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时任务 |

若要将某个本地数据库从周期性的 `all` 或 `full` 轮次中排除，请在拥有该定时任务的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标识出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每个轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍可捕获所选数据库。

执行资源备份时请显式指定项目和栈。在应用写入方停止期间保留的基础设施仍可被寻址。守护进程会验证容器所有权并使用其不可变 ID。归档索引会记录项目、栈和存储桶；当原始位置不可用时，恢复操作会直接拒绝执行，而不会选择其他栈。不含原始位置元数据的旧版归档要求本地恰好存在唯一符合条件的目标。旧版对象归档指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复备份需要管理员权限。CLI 和 Console 客户端共用 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标的状态，包括未声明的存储桶清单和失败信息。它覆盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈中声明的 `buckets`。显式制品捕获可以指定同一已置备服务上的其他存储桶。

对象内容通过共享备份流水线以有界并发流式传输。每次操作都拥有私有的凭据目录；凭据不会出现在主机命令参数中。快照仅在传输和归档校验完成后才会发布。复制期间清单发生变化、存在不支持的对象名称，或在可移植文件系统上发生名称冲突，都会导致显式失败。

这些对象归档仅保留当前的字节数据，不保留 S3 版本历史、策略、对象元数据或标签。完整轮次并非跨服务的原子快照。当需要应用级一致性时，请先使写入方进入静默状态。恢复操作会覆盖归档中包含的键，保持其他键不变，且要求目标存储桶已存在。如果恢复过程被中断，请在恢复写入方运行前先协调目标状态。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一的截止时间。默认的数据库传输时间预算为每次转储或恢复 30 分钟。请按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在每个守护进程上进行配置。目标文件以独占方式创建，绝不会覆盖已有文件。在确认发布成功之前，文件内容及其所在目录都会同步落盘。如果无法确认发布或索引建立成功，系统会保留完整的目标文件，并在错误中指明该文件路径及不确定状态。再次执行操作前，请先检查该路径和备份索引。

只有在 SQLite 索引持久确认相同的标识和元数据之后，历史 `.meta.json` 记录才会被移除。如果遇到数据库错误、记录冲突或文件删除失败，源文件将被保留以便后续重试。这一机制用于保护索引本身，并不验证归档是否能够成功恢复其应用数据。

失败的请求、部分捕获以及空捕获轮次都会返回非零的 CLI 退出状态码。恢复和定时任务变更操作需要明确的正向确认。读取命令能够区分缺失诊断数据与空索引，并在不存在备份或定时任务时仍显示未覆盖的栈。先前失败的定时轮次在原本成功的状态查询中仍会保留为警告。

`omnitron backup schedules` 会在定时任务及其最近结果旁报告生效的数据库传输时间预算和 `databaseFreshness`（`source: 'postgres-index'`，将已编目的本地 PostgreSQL 数据库划分为 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加同样包含在 `omnitron backup list` 中的 `unreachableStacks` 和 `inventoryIncomplete`）；`--json` 返回相同的诊断数据。超时（预算耗尽）的操作属于失败操作，绝不会视为成功的部分备份。PostgreSQL 恢复操作会忽略个人 `psql` 启动文件，并在遇到第一条 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已应用到目标库的语句：恢复过程并非单个事务。请保持写入方停止并检查目标状态，然后再决定是重新恢复还是采用其他方式恢复。

本地 Docker 客户端退出并不能证明容器内的命令已经停止。流水线会报告未解决的清理状态，而不会声称进程已终止。数据库预算适用于该守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档则有各自的限制。目前尚未实现按数据库覆盖配置以及经过验证的容器内 exec 进程终止。

### 检查并协调单次操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们使用与控制器相同的回执，不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份和恢复尝试。传入完整的 UUID 时，它会读取该次尝试的详细信息，包括其终态历史。检查操作是只读的。取消和协调操作需要管理员权限以及所检查时的精确修订版本号。过期的修订版本号会直接失败，而不会获取新修订版本号并重试该操作。

`reconcile` 用于观测同一次执行过程；它绝不会重复执行转储或恢复。`cancel` 会请求所属方停止该次尝试，并等待其有限时间内的确认。成功的协调操作可能会返回一个 **failed**（已失败）的备份：这表示已确认其执行停止，而非创建了归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用声明。在创建未获确认时，两个命令都不会提升不完整的归档，也不会虚构容器 ID。

在基于 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已结束。`unknown` 回执表示已超过截止时间，执行状态仍需协调确认。操作 UUID 将该回执与守护进程诊断信息（包含传输阶段和归档字节数）关联起来。在早期构建版本中，当回执仅报告 `BACKUP_FAILED` 时，请查找对应的定时轮次或守护进程错误。

### 审核未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 在不声称旧备份已成功、已失败或已停止的前提下，允许发起新的备份：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过认证的操作者、原因、时间戳和已审核的修订版本号。其状态仍保持为 `unknown`；不存在完成证据或经认证的归档。现有归档和未处理的暂存文件保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以占用该数据库，而在原生协调确认旧执行已停止或不存在之前，对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍持有该次尝试的所有权或正在准备运行时交接时，会拒绝审核。`backup operations` 仍会继续显示已审核的未知状态尝试。

零退出状态码仅确认审核已提交。如果响应被中断，请检查原始回执，而不要使用较新的修订版本号重复提交决策。取消和协调操作仍保留各自的结果检查。

对于早于此 RPC 版本的控制器，`--offline` 使用相同的操作日志。它要求所有受管服务均通过正常生命周期停止、所记录的所属方已干净关闭并提供原生进程证据，且所选运行时支持备份审核。该命令本身**不会**停止服务。采用此路径前请提前准备维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦记录了审核，运行时选择、后端替换和恢复操作都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用发布版本或执行所属方回退到先前版本，回滚也必须保留兼容的后端。这是一项准入决策，而不是对缺失执行回执的修复。

定时任务在守护进程重启后仍会持久保留，但守护进程宕机期间不会运行。活跃的捕获、恢复和定时保留操作会阻塞后端交接。准备阶段会暂停定时调度准入，而中止的交接会重新启用持久化的定时任务。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离防护。归档删除是异步进行的，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复与删除操作会串行化执行，而彼此独立的归档仍保持独立。只有在归档文件及其索引条目均被移除后，删除操作才会返回确认。如果失败，请在重试前检查报告的 ID：文件可能已被删除，而索引仍保留着未完成的清理状态。列表查询绝不会隐式完成此类删除操作。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册物理机或虚拟机，用于集群运维和远程部署。与 `remote daemons` 不同，节点是 SSH 目标主机，其上可能运行也可能未运行守护进程。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron node list`（别名 `ls`） | 列出已注册节点及最近一次观测到的连通状态。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（参数见下文） |
| `omnitron node update <id> ...` | 更新节点信息 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 检查连通性（省略参数时检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未校验指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从单个已纳管工作节点排队并验证[标记的测试事件](./observability.md#alert-drill)。需要管理员权限。 |

使用 `omnitron --json node list` 进行集群自动化操作。每个节点包含其完整 ID、端点、运行时、标签以及最近状态。状态为 null 表示控制器尚未获取到观测记录。该命令同样适用于旧版控制器。

需要解析原始节点检查结果的浏览器和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每次观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式错误的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。读取或编辑节点时，内联密钥会显示 **Keep stored key**（保留已存储密钥）。更改节点的主机、端口或 SSH 账户时，需要显式选择凭据。现有的内联密钥会在启动期间迁移到保险库中。如果保险库不可用，系统会保留原始凭据以便恢复，且控制器会报告待处理的迁移。

除非指定了 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、数值和规范化标签，将源端保留的采样与 PostgreSQL 中的数据进行比对。匹配的采样会被复用；缺失的采样会通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才接受确认凭证。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，可接受范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含统计计数、未解决的源端行以及一个 `continuation` 对象。可以使用 `--after`、`--through` 和 `--epoch` 来续传其中的 `after`、`through` 和 `epoch`。确认失败后，使用相同的游标重试即可。重复执行已完成的修复不会产生新的采样。

源端必须支持对账协议。没有未校验条目的旧版节点会返回空操作响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经过审查的维护工作进程；该命令不会静默执行 SSH 代码。请参阅[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 参数 {#omnitron-node-add-flags}

| 参数 | 必填 | 默认值 |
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

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码输入提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消操作且不修改节点。管道输入会持续读取直到 EOF；末尾的一个 LF/CRLF 会被移除，而空格会被保留。输入上限为 64 KiB。密钥与密码绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式更改，否则提供的密钥或密码默认属于该节点已注册的认证方式。因此，现有使用密钥认证的节点在接收密钥口令时无需重复指定 `--ssh-auth key`。

## Web 应用（控制台界面） {#webapp-console-ui}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自启动；`-f, --force` 会显式替换属于此实例的容器 |
| `omnitron webapp stop` | 停止此实例的 Console 并禁用自启动 |
| `omnitron webapp status` | 读取容器状态和已发布地址 |
| `omnitron webapp open` | 打开 Console，必要时临时启动而不更改自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供统一的 Console 生命周期管理。启动操作会使用正在运行的守护进程的本地管理员套接字及其配置的端口和发布策略。状态查询和停止操作会独立检查 Docker，因此后端故障不会妨碍停止对应的 Console。正在进行且经过审查的运行时更新会锁定 Console 变更，直到其回执到达终态。这些本地生命周期操作使用原生的 macOS/Linux 锁机制。

这五个命令均支持全局 `--json` 参数。构建输出包含 `distPath` 和 `durationMs`；构建器子进程的输出也会被捕获。启动命令会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止命令会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可供更新的已保存守护进程配置。打开命令会等待系统浏览器启动器，并报告 `browserOpened` 以及是否事先启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败且可能已造成部分更改）以及 `"applied"`（Console 操作已完成，但后续步骤如打开系统浏览器失败）。`applied` 结果不会触发回滚。请在重试前通过 `omnitron --json webapp status` 检查当前状态。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full]` | 重建知识库索引（在 `v0.4.48` 中解析器接受 `--watch`，但只执行一次索引重建后即退出） |
| `omnitron kb status` | 查看知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ---- | ---- |
| `0`  | 成功 |
| `1`  | 一般性失败（守护进程不可达、授权/RPC 错误、配置错误、门控失败或阻塞项） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配、`cluster status` 中 `OmnitronCluster` 不可用，或 `stack diagnose` / `release status` 证据不完整 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这些退出码足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 通过管道传给 jq，用于任何可脚本化的检查。
- **`omnitron logs my-app -f --grep error`** — 针对高频匹配的模式精简实时日志追踪。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数使用了带引号的 JSON 字符串。
- **在执行 `up` 之前先运行 `omnitron status`** — 检查当前已运行的服务可防止意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** — 切勿解析带样式的终端输出，其格式并不稳定。

## 发布 {#releases}

`omnitron release` 会根据项目和运行时提交构建并验证产物。有关构建、证明、产物库传输及保留策略等命令，请参阅[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可查看当前栈状态、节点可达性、应用数量以及最近一次记录的部署信息。`--json` 会携带相同的证据信息。退出码 `2` 表示结果不完整（包括当前发布标识未上报），绝不应将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器产物和审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会增加一项显式的只读检查，用于核验每个栈保留的归档文件、引导程序以及上报的框架构建信息。该操作不会重启应用，也不会更改其启动证据。归档 SHA-256 校验值与字节数用于识别每个匹配的目录发布版本；任何修改、歧义匹配以及不可用的节点后端都会保持可见。JSON 输出将这些结果保存在 `installed` 字段中，与已验证的启动回执和审计历史分开存放。引导程序匹配仅属于部分检查，不能证明所有已安装或已加载的代码均一致。该操作对只读查看者开放，并受节点、归档数量及时间限制的约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程栈上运行项目的账户工具。`--username` 用于创建账户并将其生成的密码存入保险库；`--show` 和 `--census` 用于检查账户信息；`--remove` 需要提供账户 ID。项目负责提供其角色模型和工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认直接查询网关维护锁（在不读取容器环境变量的情况下区分传输、数据通道、命令和 JSON 错误）。`on --minutes 15` 设置有时限的锁，`off` 释放锁（区分已停止的网关和失败的容器检查）。配合 `--json` 传入 `--user-hold <hex>`（禁止使用 `--minutes`，且严格固定到栈所选的远程发布版本和已注册接收者），以执行经过审核的用户对维护操作 `review`、`hold`、`verify` 和 `release`。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定应用程序。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入密封的 Linux 构建。相同的导入会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并开始验证。`--stage` 分发匹配的目录构建。`--apply` 在所有节点通过验证后提交计划。`--wait` 跟踪验证或激活进度。使用 `--request-id <uuid>` 进行幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动经过审核的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划（包括 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每台服务器的结果。使用 `--wait` 跟踪其进度。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核查不确定的结果（当针对更新的密封提交进行核对时，请使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | 已注册 Linux 系统交付、接收者准入/完成、准备密封和被动阶段栅栏恢复命令。请参阅[Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 用户管理器只读注册、配对交付、计划绑定和一次性常驻交接命令。请参阅[Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨发布版本保留不可变静态资源池。请参阅[不可变静态资源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用于对传统基础设施绑定进行双边 Ed25519 + X25519 批准的本地 Unix 套接字托管人工作流。请参阅[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 和适配器就绪状态。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。请参阅[Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。如果工作区包含未提交更改，需要传入 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保险库密钥而不打印其值。`--bytes` 接受 16–1024，默认 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保险库键之间复制值而不打印它。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 检查远程主机服务而不更改它们。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。凭据配置键将被拒绝。 |
| `omnitron audit` | 按最新优先顺序列出控制平面变更。使用 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 继续分页；不要同时组合使用这两个游标选项。`--limit` 接受 1–500，默认 50。 |

账户清理模式属于项目自带工具：`--leftovers` 执行普查，`--leftovers rehearse` 在已回滚的事务中预览移除操作，而 `--leftovers apply` 请求已提交的移除操作。在执行清理前，请先检查普查结果与项目策略。

集群计划回执会公开每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示它们的 ID、修订版本和资源。已完成的归档仍保持可用。已结束的尝试无需取消；发生变更或新增的活动尝试需要重新审核。自动回滚不具备取消规划之后才启动的备份的权限。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 会请求所选节点根据其回执恢复套件激活状态。请使用相关操作生成的回执；恢复操作不是一次全新的发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机拥有的入口。由清单驱动的操作使用 `expectedGeneration` 进行比较并交换检查，因此过时的计划无法覆盖较新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理设置
- `omnitron --json infra ingress status` — 读取已配置和已观测的代次、`ownerRevisions` 和 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存 + 真实 `nginx -t`（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布 + 回环确认（支持 `preparedOwnerRevision` 和初始传统 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚一个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入前，回滚初始序列号为 1 的传统源站接管
- `omnitron --json infra ingress recover` — 核对并修复中断的发布或接管日志

有关清单模式和接管前置条件，请参阅[主机拥有的公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控的维护窗口，请保留所有者的域名、TLS 和预留端口，并为每条路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者将保留各自的路由。请保留之前的代次和维护所有者修订版本，以便后续执行 `infra ingress restore`。仅在私有就绪检查通过后再开放流量。恢复入口只会更改路由，不会更改应用进程或数据。维护状态在守护进程重启后依然持续，直到执行显式的发布或恢复操作为止。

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

有关密码输入、账户分页和原子角色变更，请参阅[Console 访问](./access.md)。有关独立验证的主机指纹固定、会话所有权和 `Ctrl+]` 断开连接，请参阅[SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对经过审核的注册信息进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名注册文件。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自运行中守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，支持延续游标 |
| `omnitron access create` | 创建账户，从隐藏提示符或标准输入读取密码 |
| `omnitron access role` | 比较并交换角色变更与会话吊销 |
| `omnitron access revoke` | 吊销指定账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 Shell |
| `omnitron terminal list` | 列出当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭一个已拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；带检查的变更操作会使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择归档文件或恢复文件夹；`archive-formats --node <source> --to-node <destination>` 用于探测节点对支持的格式。有关标志、示例、所有权、限制和恢复方法，请参阅[文件工作区](./files.md)。

栈停止/状态的 JSON 输出包含带有逐节点确认信息的持久化 `stopOperation`。丢失的响应会被视为未确认，在所有必需节点都确认停止之前，CLI 将以失败状态退出。有关重试、现有分配绑定及升级前置条件，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 每个组件的功能说明
- [守护进程](./daemon.md) — `up` / `down` 的实际执行内容
- [服务参考](./services-reference.md) — 每条 CLI 命令所针对的 RPC 接口
- [Console](./console.md) — 对应的图形界面（GUI）版本
