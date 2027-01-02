---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、检查审查所授权的内容，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一二进制程序。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移可以在没有守护进程运行的情况下执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页遵循[API 索引中的源代码修订版本](../reference/api-index.mdx)。部分命令需要比已发布包中更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解什么 | 查看位置 |
| --- | --- |
| 发出请求的是哪套代码？ | CLI 版本归属于运行该命令的机器，即使对于远程请求也是如此。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包与 Git 提交。backend 交接可能会使其他角色仍停留在更早的构建版本。 |
| 观测结果是否是最新的？ | 在解读进程状态之前，先检查 **Owner RPC**、观测耗时以及 owner 纪元（epoch）。 |
| 为什么正在运行的应用没有 PID？ | 一个组可以包含多个进程。展开终端并查看缩进的进程行，以了解其名称、状态和 PID。破折号表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 进行健康状态和发布版本确认。在线进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失证据。用于自动化时，可请求 `omnitron --json remote status edge` 并检查返回的角色和应用程序代次。

## 检查单个堆栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令，名称会保留在您的浏览器本地。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取一次快照，然后等待同一组进程的两次健康观测。将 `reports` 和 `dev` 替换为您自己的项目和堆栈。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么等待两次？** 两次观测之间可能会有替换进程上线。CLI 会检查每个进程的代次、PID 和重启次数，以及发布、启动和基础设施证据。身份发生任何变化都会重新开始一对观测。超时不会对堆栈做任何更改。

如果缺少前置条件，请在决定启动之前[检查计划的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。您也可以[在 Console 中查看同一作用域](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量 | 作用 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 机器可读的 JSON；禁用旋转加载指示器和样式 |
| `--version`                               | 打印 CLI 版本 |
| `--help`                                  | 按命令显示帮助 |

支持 `--json` 的命令会在 stdout 上返回一个 `{ "ok": true, "data": ... }` 结果；错误则通过 stderr 使用 `{ "ok": false, "error": ... }`。机器输出是一种显式的动作契约。不支持该标志的命令会在**加载或执行其动作之前**拒绝它，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 和 `outcome: "not-started"` 退出；它们不会先执行操作然后再报错输出格式不受支持。这也适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

已声明支持 JSON 的命令如果返回时未提供结果，会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：重试前请先检查状态。有限命令在退出前会校验其输出并排空 stdout 和 stderr，因此大型日志导出通过管道传递给其他进程时仍能保持完整。请同时检查 JSON 结果和退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **后端安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **操作系统监管** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制器构建与发布** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓扑** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **应用生命周期与监听** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **信息与系统** | `list`（别名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **扩缩容** | `scale` |
| **诊断与存储** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **数据库架构** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **机群** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关预备](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`（`--prepare`）, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问权限与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式捕获私有 SQLite 中的引导依赖声明。它需要管理员权限，使用受边界限制的独立读取进程，并在保留最近一次成功元数据的同时返回每个应用的失败信息。图谱读取对查看者仍保持可用。在应用或依赖项重新构建后请执行刷新；使用 `project topology` 或 `topology show` 检查源时间/捕获时间以及覆盖率告警。

使用 `omnitron topology refresh <project> <stack> --release <id>` 读取独立拥有的本地堆栈的已准备候选版本的声明。管理员可以在上一发布版本仍在运行的同时捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 会将堆栈声明的 `capacity` 策略与已配置、就绪和计划的副本进行比较，并可选地将符合条件的新增项暂存到拓扑草稿中。

`omnitron topology show <project> <stack>` 读取已配置、期望和观测到的放置状态。`export` 写入可移植 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行校验；`apply <project> <stack> <plan-id>` 接受该目标。接受操作不会更改可执行配置或运行迁移。请参阅[拓扑审查、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 进行预览，`up --to NAME` 选择前缀，`down --steps N` 回滚后缀。当完整性未知或不匹配时，`verify` 以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装。对于集群化的控制器架构变更，请使用经过审查的后端架构工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行（resident execution）。`backend upgrade <sealed-dist> [--from-check <file>] --check` 用于校验候选包和回滚产物。在不带 `--check` 时，它仅替换常驻模式（resident-mode）的后端。`backend abort <checkpoint>` 用于在旧实例退役前取消准备；`backend recover <checkpoint>` 会拒绝抢占无关的活跃后端，当启动选择（startup-selection）发布被中断时，它可以对已验证的后继版本进行状态核对与修复。当公共后端 API 不可用时，传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）可对中断的激活过程执行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。执行经过审核的恢复（`--review <sha256>`）需要显式指定一种模式：`--certified-source`（无检查点；适用于托管的 macOS 用户安装，其中已恢复的准备源发布了就绪证书，随后在 `unconfirmed` 暂挂状态下退出）、`--current-state`（无检查点），或 `--certified-candidate`（同时需要位置参数 `<checkpoint>` 以及 `--check` 或 `--review <sha256>` 之一）。如果在未指定 `--certified-candidate` 的情况下将 `--review` 与裸位置参数 `<checkpoint>` 一起传入，命令会直接拒绝，以防止只读检查误执行恢复操作。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中而不激活（对于管理接收端安装会输出 `receiverRetentionProtocol: 1`，而在复制前预检查因空间或保留策略拒绝复制时，则会输出包含 `kind: 'runtime-copy-refused'` 的 `RuntimeCopyRefused` JSON）。`omnitron backend installation [--recovery] --json` 用于报告当前的启动选择、未完成的激活，以及（传入 `--recovery` 时）恢复记录。`omnitron backend select <sha256>` 仅可在后端和执行所有者均已停止时选择已安装的发行版。运行中的安装请使用 `backend upgrade`；它会在就绪后提交选择并保留回滚点。稳定版启动器位于 `$OMNITRON_HOME/runtime/bin/omnitron`。

该启动器会跟随当前选定的 CLI，同时保留用于恢复的独立管理引导程序。如果之前的更新使启动器停留在旧版本上，请使用当前 CLI 运行 `omnitron backend launcher --json`。此命令会验证当前选定的已安装运行时，并在安装锁保护下以原子方式刷新启动器。它不会切换后端或重启服务与应用，并且如果存在未完成的激活则会拒绝执行。常规的帮助和版本查询会直接读取私有选择记录，而不会重复完整的后端产物准入校验；但后端启动和状态切换仍会校验完整的封装运行时（sealed runtime）。

在安排执行所有者重启之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

该结果会标明当前发行版、拟议发行版以及迁移范围；传入 `--check-return <selected-sha256>`（与 `--schema-plan` 不兼容）可在单次只读检查（`returnCheck`）中同时验证部署运行时与回退运行时、双向迁移以及实时冷启动基础设施预览。当支持直接冷替换 A→C 时，其 JSON 还会报告 `directPairRestartProtocol: 1`，并针对在执行所有者切换前需要重新投递或检查回执的用户服务控制器托管应用报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。你可以在应用在线时运行此检查。执行选择时，在后端和执行所有者停止后，系统会在安装锁下重复这些检查。未启用集群协调的独立受监管工作节点（worker）会对比两个发行版中完整的 SQLite 迁移注册表。控制器、已加入集群的工作节点以及尚未确定托管角色的安装则会同时对比两个注册表。工作节点迁移发生变更时，需要单独执行数据过渡。冷选择检查成功并不代表线上执行所有者兼容；请使用 `backend upgrade --check` 来做该项判断。

热后端升级审核要求控制器和守护进程（guardian）均支持 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审核的控制器、配置摘要以及确切的备份尝试记录。实际应用时仅能通过日志修订号（journal revisions）取消这些归属于本实例的尝试。候选版本在旧实例退役前仍会验证冻结的检查点；审核本身不会发布恢复证书。未知结果和新增的备份尝试会阻塞此次过渡。独立的升级命令会在该命令执行时重新进行准入校验；单独运行的 `--check` 仅用于检查，而非持久性的批准。Fleet 和 local-sync 计划则会在多次调用之间保留其经审核的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 会记录一份私有过渡计划。`omnitron backend guardian apply <plan> [--check]` 可在保留执行所有者和应用进程的同时对其进行校验、应用或恢复继续执行。现有的后端发行版会在更新后的 guardian 下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为明确审核通过的兼容新增项保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁的保护下应用或继续执行该计划。回滚之后，`prepare <sealed-runtime> --from-plan <applied-plan>` 可将同一项已应用的扩展绑定到修正后的候选版本，同时校验原始运行时和确切的数据库历史记录。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其两个封装发行版之间执行升级或回滚时，严格要求使用该已应用的精确计划。旧版桥接、已变更的定义、外部数据库以及本地节点模式（schema）过渡均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在已应用主库扩展后执行冷选择。它会校验已发布的私有回执、原始封装发行版、实际数据库以及完整的迁移历史。后续候选版本必须拥有与该计划目标完全相同的主库和节点迁移树。此命令仅检查数据库，既不会应用迁移，也不会批准新的扩展。实际执行选择仍需要后端和执行所有者处于停止状态。`--check` 还会执行常规的基础设施审核，并且当存在其他未解决的操作时可能会拒绝执行。

执行 `backend upgrade --check` 时请使用候选版本的 CLI。它会在排空（draining）或委派之前检查执行所有者声明的生命周期契约；若执行所有者不兼容，则需要进行有计划的执行所有者过渡。当后端上报执行所有者能力时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 执行所有者崩溃后的恢复 {#recover-after-an-execution-owner-crash}

执行所有者非正常退出可能会遗留仍在运行的应用进程。新的执行所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一次系统引导期间（same-boot）的非正常退出回执。在停止存活的应用进程之前，请先保留崩溃证据，并准备特定于节点的排空与回滚计划。

在基于 launchd 的 macOS 或基于 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔的列表形式提供所有记录在案的崩溃前应用、工作进程及其后代进程 PID，包括非 Node 进程。该计划将绑定进程生命周期、主机引导会话、已配置的服务、控制器日志以及非正常退出的执行所有者回执。Linux 还会记录已配置的 cgroups；macOS 则会记录 launchd 域、原生引导会话、观测到的后代进程及其保留的进程组。该命令仅写入私有的计划/封装记录；它不会打开 SQLite、停止服务或向应用发送信号。已发生变更或旧版未封装的计划需要重新生成。

在完成单独批准的排空操作后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求确认旧执行所有者的所有标识进程已终止、两个已配置的服务均已停止、观测到的归属组为空、所有记录的进程生命周期均已结束，且内核中已不存在执行套接字。若观测结果未知或不完整，或配置、日志、引导会话、计划发生变化，命令将拒绝恢复。仅当能够证明执行所有者套接字确已失效时才可将其移除。原始的非正常退出回执会被归档，绝不会被修改为伪造正常关闭的声明。

在 macOS 上，该证明范围涵盖所提供的进程标识、观测到的后代进程以及保留的进程组。普通的 launchd 用户进程不具备与 cgroup 等价的隔离容器机制：如果某个进程此前已经脱离并重新挂载到其他父进程下，且从未被记录在该队列中，系统便无法可靠地发现它。请务必纳入独立记录的后代进程并对排空过程进行审计，切勿将按进程名搜索结果为空当作证明依据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部执行成功。

macOS 的引导栅栏（boot fence）使用与进程生命周期检查共享的 `kern.bootsessionuuid`。在同一个内核持续运行期间，历史上的 `kern.boottime` 文本可能会发生漂移；时间戳变化绝不能证明发生过重启。即使文本不同，脏的旧版回执仍需要显式进行核对修复。新计划会绑定当前 UUID，同时完整保留原始回执及其哈希值。基于引导时间文本的旧计划必须重新生成。真正正常关闭的旧版回执仍可用于常规启动。当旧版或格式错误的日志写入器标识对应的 PID 仍在存活时，其状态会保持未确认；诊断信息会说明这种不确定性，只有在确认其原生进程确实终止后，恢复流程才会继续推进。

兼容的替代执行所有者会在启动应用前，在内核锁的保护下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已加锁的文件描述符；进程终止时锁会自动释放，而无需删除锁文件或信任可能已失效的 PID。当最终确认发布失败时，持久化的消费记录还会防止重放。这些私有记录用于防止意外的竞态条件和中断的恢复流程，但并非针对同一文件系统 UID 下其他进程的防篡改证明。

如果启动失败，则必须重新准备新计划并采集新的原生证据。不具备此恢复契约的旧版运行时，只能在替代版本完成一次真正干净的关闭后才能恢复。在再次发生执行所有者崩溃后，切勿承诺无条件回滚到旧二进制版本。此外，系统目前尚未实现孤儿进程的自动接管。

请参阅[要求、首次切换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生构建产物验证。`omnitron runtime update`
负责本地监管进程、Console 以及已记录栈的受审核过渡。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选项的情况下，验证封装文件、链接、可执行权限位及主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已验证的候选项，并记录当前安装、栈选择、基础设施及恢复计划 |
| `omnitron runtime update apply <digest>` | 复核并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要（digest）时还会检查已安装的候选项。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、启动或重放操作的情况下，接受已完全观测到的服务中候选项 |
| `omnitron runtime update recover <digest>` | 在关停前释放被中断的准入，或在进程过渡后还原并检查先前安装 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 对照已记录的计划摘要，预览或恢复在运行时更新后推迟的应用 |
| `omnitron runtime update reserve <directory>` | 在不停止运行中服务的情况下预分配候选 Console 容器 |
| `omnitron runtime update discard <directory>` | 释放由当前实例记录的未使用的 Console 容器预留 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update` 时向
stderr 输出以换行符分隔的进度事件。对于干净 Omnitron 检出目录中未变更的开发范围，
`pnpm exec xec update local-auto --status` 用于检查当前回执，而
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 通过 `local-sync`
预览或应用下一个合格的提交（在准备固定本地启动前等待存在未提交更改的已注册消费者工作树变为干净状态；若未发生任何变更，则复用前一次 `--dry-run` 中已验证的已安装运行时及匹配的已准备计划；当已接受的 `scopedReview` 栈推进到新的干净提交时，在准备之前以及激活之前再次通过 `omnitron --json sdk status --project-dir <root> --stack <stack>` 验证针对该精确提交的独立已接受 `stack-reattest` 交接及新的保留启停状态，同时仍会阻止未提交更改或未经批准的重启）。设置
`OMNITRON_DEV_BUILD_ENV` 可在可复用的本地构建中将额外的编译器环境变量加入白名单。

如需查看本地更新期间的进度，请运行 `omnitron runtime update status`。
智能体可以使用 `omnitron --json runtime update status --journal`，
即使在守护进程停止或候选项不可用时也能读取回执。
`receipt.phaseEnteredAt` 记录了更新器首次进入各个阶段的时间。
如需获取已验证的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

在干净的 Omnitron 检出目录中运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新之前，请先审核返回的范围、就绪条件以及恢复限制。
`pnpm exec xec update local-sync --review <digest>` 会执行该过渡操作，
并可能重启所列出的应用。若响应被中断，请通过
`pnpm exec xec update local-sync --status` 进行检查；切勿重复执行状态不确定的操作。
如果候选项已经在提供经审核的状态服务，请使用
`pnpm exec xec update local-sync --review <digest> --reconcile`。
还原操作使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
缓存目录必须为当前用户私有。对于相同的提交和原生 Node 生产者，
Xec 会复用已验证的运行时；检出目录发生变更时则需要重新准备。
在开发检出目录中，它还会发现对应精确提交、平台、架构和 Node 版本的已完成本地发布构建。
相关字节在使用前会在本地完成验证，无需再次构建、复制归档或发起 CI 请求。
若所选构建产物无效，验证将直接失败，而不会静默回退到其他构建。
准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：**主机准备阶段会保留其已验证目标的进程本地文件系统证明。
复用时会检查每个条目的标识、权限、所有权及变更时间，而无需重新读取相同内容。
文件、链接或清单一旦发生变更，该证明即告失效；即使还原旧字节也无法使其重新生效。
新进程或独立副本会各自进行独立验证。序列化的路径和 SHA-256 绝不构成跳过验证的授权依据。

打包过程最多同时复制四个独立包。安装过程最多同时刷盘 16 个常规文件，
随后在所有后代文件完成后再刷新目录。每个阶段在返回失败前都会等待已准入的 I/O 完成，
且安装仅在验证和持久化均成功后才对外发布。这些上限可在不改变备份、
实时状态或回滚准入逻辑的前提下减少串行工作量。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage` 会在封装运行时安装完成后立即返回安装回执。
`local-sync` 会返回已准备的计划以供审核。临时构建目录由独立进程负责回收。
检查清理状态时，请保持使用相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、
其上次移除尝试、任何错误信息，以及来自 `$OMNITRON_HOME/runtime/accepted-cleanup.json`
的 `automatic` 验收后清理工作进程状态（`queued | started | deferred | complete`，
也会在 `xec update local-sync --status` 和 `xec update local-auto --status` 中作为 `cleanup` 显示；
自动退役仅在连续未中断的已接受所有者交接链上释放 `runtime/local-updates/` 中已过时的角色引用），
或者运行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
检查并退役 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时（保留最新的 5 个版本、
近期访问过的目录树以及活动/回滚/Docker 引用，在 `policy` / `reasons` 下报告结构化的保留原因，
并在验证后退役已被取代的 Console 引用）。中断后，可运行
`pnpm exec xec update local-cleanup` 恢复清理。干净的本地提交会在 `.runtime-build.lock`
下复用已验证的冻结 `node_modules` 目录树（可跨独立的 `pnpm exec` 检出目录工作，
无需完整重装即可刷新已验证工作区依赖的补丁版本，将安装耗时与变更的缓存输入组同验证过程分开报告，
在严格的嵌套 `verifyDepsBeforeRun=error` 下为单个增量式子路径导出复用已封装的工作区链接，
在读取载荷前对缺失链接或外部硬链接执行快速失败，并在 macOS 上按存储写入顺序读取 APFS 克隆），
且构建空间检查会自动检测 macOS 磁盘映像底层卷（可使用 `OMNITRON_DEV_CACHE_RESERVE_MIB`
提高 1/64 容量下限，限制在 1–8 GiB 之间）。支持的 Xec 更新子命令还包括
`xec update revalidate`、`xec update reattest`、`xec update deploy`
（同时支持 Linux systemd 与用户管理器 `kind: 'user'` 策略）、
`xec update host-auto`、
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
（通过独立已验证操作员封装未确认的直接准备）、
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
（通过独立续期操作员一次性续期已封装的保留栈启动选择）、
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
（在已接受直接安装或已验证历史重定位后退役过时的 `pending: 'prepare'` 日志条目；绝不用于状态不确定的应用操作）、
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
（将归档下载与读取锁分离，并在传输失败后复用私有的已验证 GitHub Actions ZIP 包）、
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
（生成用于测量已分配 Linux 磁盘用量的只读流水线；`capacity` 会在不扫描文件树的情况下输出
`/` 和 `/home` 的只读 `df` 容量与 inode 报告）、
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
（将已验证的用户管理器归档注册到 `$OMNITRON_HOME/user-pair-operators/<review>` 下并支持可选的本地 ZIP 复用；
将下载进度写入 `stderr`，将 JSON 结果写入 `stdout`）、
`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`
（为 Console 中的 **Install Omnitron** 认证/恢复或导入带有固定 `@xec-sh/linux-fs` `0.13.10`
的已验证 Linux x64 `v24.10.0` 初始安装分发包至 `$OMNITRON_HOME/initial-node-catalog/<artifact>`），
以及 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
（通过有界范围下载恢复被中断的 GitHub 发布准备流程）。
工作进程在移除前会检查目录标识和构建锁。在整个清理过程中，已安装的运行时和更新回执始终保持可用。

准备阶段相对于正在运行的工作而言是只读的。其计划会明确列出应用更新时可能会取消的本地所有备份尝试。
还原操作、未知结果以及未确认本地所有权的操作仍会阻止准入；它们绝不会被视为已成功取消。

已准备应用的健康状态在整个最终验证过程中始终作为验收底线。执行 `apply` 时，若健康状态更差，会在准入或进程变更之前被拒绝；已审阅的计划不会被替换为更弱的基线。仅健康状态改善会保留摘要。其他变更（包括应用代次、配置、角色和基础设施）仍需通过现有检查。冷启动基础设施预览会验证保留的项目检出（project-checkout）网关代次，并使用类型化的 `issue` 代码（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）标注拒绝原因，从而将不健康或未验证的对等服务与网关本身区分报告（且未变更的实时分配上的 `probe-pending` 可在启动后观测截止时间内稳定下来）。这不会使工作进程轮换与较早的计划兼容。参见[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照保留其完整的完整性摘要。比较其重启意图时仅排除项目 `loadedAt` 时间戳，因此重新加载相同的定义不会使计划失效。配置、启动顺序、环境、发布版本选择以及所有者/清单（owner/inventory）身份仍保持绑定。

最终验收会在统一的 15 分钟截止时间内观测角色、应用、健康状态、源码监视、保留的启动定义、Console 及原生容器。明确处于挂起状态的启动或就绪观测可在该预算时间内完成稳定。意图变更或外部所有权会立即被拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选实例。请检查回执并核对完整的服务状态，或请求恢复；这两种操作都不会重复执行不确定的启动。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的预算时间。当子系统提供了挂起的观测时，`details.lastObservation` 会标识其阶段、原因以及任何报告的 PID。当你离线检查更新时，相同的原因会出现在 `receipt.error` 中。`console` 观测可以标识挂起的 Console 发布。`applications` 观测可以指明正在等待新进程代次的应用。

应用已审阅的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建产物必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和完成的时间。一旦旧 Console 释放其地址，控制器就会启动该容器并通过 HTTP 读取其构建标记（build stamp）。丢失的 Docker 响应会根据记录的 ID 进行核对。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在原始 nginx 容器仍占用 Console 名称和端口时就完成了停止服务的操作。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用启动。相同的错误也可能在此构建上阻塞恢复操作。在安排运维人员协助恢复之前，请检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供的构建产物。在确认服务身份之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监管关闭后验证哪个容器持有公共名称。在启动选定的控制器之前，它会通过完整的 Docker ID 释放已审阅的前代容器。如果 Docker 丢失了响应，恢复流程会使用同一份退役回执观测该 ID。若公共名称被其他容器占用，则会阻塞该操作。重新检查已就绪的分配会保留其首次就绪的时间。

在准入阶段，控制器会暂停新的备份，并可取消计划中列出的未完成尝试。已经完成的尝试会被观测而不会重放。随后，控制器在停止任何进程之前需要新的恢复证书以及未变更的重启意图。新的备份尝试或变更的活动修订版本都需要重新审阅。正在提供服务的控制器会为此准入契约宣告 `runtimeRestartAdmissionProtocol: 1`。

该暂停状态会在后端替换后继续保持：新控制器在恢复计划任务和允许备份生效之前，会读取同一份原生更新回执。在 `accepted`、`rolled-back` 或 `aborted` 持久化之后，已保存的计划任务会恢复运行，即使 CLI 响应丢失也是如此。在暂停保持期间，单个作用域内的观测器会在一秒后重新检查回执。它绝不会清除未知的备份声明，也不会重写运维人员的计划任务。`omnitron backup schedules` 会报告该暂停状态；如果证据缺失或无效，其 JSON 的 `admission` 字段会包含更新摘要/阶段或 `unconfirmed` 原因。

如果准入在关闭前失败，更新会自行解除暂停并记录 `aborted`；应用会继续运行而无需回滚重启。若释放确认丢失，回执中会保留 `draining`。恢复该阶段只会释放同一计划的准入状态，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动和恢复阻塞项。

回滚后端还必须支持经审阅的堆栈启动（reviewed stack boot），除非每个堆栈都已经拥有完全一致的已保存基础设施保留审阅。安装新候选版本不会为先前的运行时添加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅后端过渡（backend-only transition）。在该过渡被审阅并激活之后，再次准备 `local-sync`。仅后端步骤会保留所有者和各个应用；随后的本地计划涵盖它们的重启，并保留已升级的后端以供所有者回滚。参见[后端交接](./backend-handoff.md)了解其适用范围与恢复契约。

编程验证器会从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会为已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数，并接受一个可选的 `readDetails` 回调，该回调在摘要验证与最终单次新鲜度检查之间执行。发生变更的快照会使证明失效；它并非用于执行或激活的持久授权。

## 追踪部署 {#trace-a-deployment}

打开 **Projects → Deployments**（项目 → 部署）并选择目标堆栈。将发布版本 ID 和接收方与你正在追踪的操作进行匹配。传输完成仅确认已送达。在关闭窗口前，请检查每个代次的启动情况与健康状态。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 为选定的签发者以及锁定的项目和框架提交编写 Pipeline 定义。保存前请审阅其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包括环境变量值。请保持输出内容私密。使用 `omnitron pipeline status <runId>` 查看某次执行的状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 验证已注册节点上已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用物理验证运行。然后 `omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行已审阅的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退发布版本、探针提交和 QA 节点的定义。其 QA 步骤会使用锁定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该发布版本。在停止任何内容之前请先审阅其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。核对（reconciliation）会读取回执。仅凭丢失的响应无法判断接收方是否已经采取了行动。

- 对于选定的发布版本，使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的代次**。提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与已审阅的停止操作进行匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览在前置条件失败后被跳过的应用。在提供 `--review` 之前请验证建议的列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段（passive stage），请配合合格的检查器使用 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令为 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测结果并验证主机和重启证据。

`omnitron service recover-installation` 会审阅已终止的安装程序及其租约。仅在已注册实例上注销经审阅的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流。请将其回执与该次运行一并保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项 | 作用 |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认值：从当前工作目录自动检测） |
| `-f, --foreground` | 在前台运行守护进程，附加到终端或进程管理器 |
| `--no-infra` | 跳过 Docker 基础设施置备 |
| `--no-watch` | 在全局守护进程范围内禁用文件监听 |
| `--master` | 首次运行：配置为集群中的主节点 |
| `--slave [host:port]` | 首次运行：配置为从节点；可选指定主节点地址 |
| `--webapp` / `--no-webapp` | 切换是否自动启动控制台 UI |

前台启动会将控制权交还给守护进程生命周期，而不是交给 CLI 退出处理程序。初始化完成后，该进程会继续提供 RPC 服务；其关闭由 Titan 负责处理。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅地停止此独立安装所拥有的每个受管项目、堆栈和基础设施容器。仅输出纯文本（在启动前即拒绝 `--json` 和 `OMNITRON_OUTPUT=json` 并返回退出码 `2`），如果关闭失败或无法连接到守护进程，则返回非零退出码。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具的可用性、已配置的构建器容量、活动和排队中的作业，以及对共享存储发布的支持情况。支持 `--json` 以用于 CI 或流水线门禁。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建作业，可选择限定为单个已注册的 `[project]`。支持 `--json` 以供代理或 CI 客户端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建作业，包括其门禁状态、进度和最近一次错误。传入 `--follow` 可持续观察阶段转换直到作业结束；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个正在排队或正在执行的构建作业，而不影响其他项目持有的槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与 Console 部署对话框相同的只读方法，读取本地或远程堆栈的部署准入决策。支持 `--json`，在被拒绝时返回非零退出码。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：审查在同一个所有者及保留的容器上重启应用程序 |
| `--add-application <name>` | 与 `--infrastructure preserve` 配合使用，审查在支持 `stoppedStackReconciliation` 的接收端上添加单个独立应用程序（无启动依赖或迁移） |
| `--return-expansion <digest>` | 与 `--infrastructure preserve` 配合使用，审查从单应用扩展回退（将生成的审查结果传递给 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新检查指定的已准备替换源 |
| `--recovery-release <id>` | 审查已具备在迁移后模式上执行写入资格的回退发布版本 |
| `--recovery-run <uuid>` | 恢复发布版本的原生资格验证运行 ID |
| `--recovery-probe <commit>` | 已验证的应用程序恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查受监管的应用程序以及增量迁移的首次写入准入情况 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。仅输出纯文本（拒绝 `--json` 和 `OMNITRON_OUTPUT=json` 并返回退出码 `2`；请使用 `omnitron --json status` 或 `omnitron --json health` 进行结构化存活检查）。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。该操作不会执行优雅的应用程序排空；事后请检查正在运行的进程和所有者回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

将平台的进程注册到操作系统。在驻留模式下，所有者负责保持应用程序运行，而独立的监护进程负责监管后端。在耦合模式下，守护进程同时持有应用程序进程，因此其故障可能会中断这些进程。操作系统监管与应用程序监管职责相互分离。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron service install` | 注册操作系统监管；驻留模式要求后端和所有者均已停止 |
| `omnitron service install --prepare` | 准备独立的所有者/后端服务定义，而不停止进程 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 与所选监护进程/后端分开，准备一个已安装的所有者版本 |
| `omnitron service initialize-system-slave [review] [--check]` | 当系统级和用户级 systemd 管理器均报告两个角色缺失时，检查（`--check`）或仅初始化空 Linux 安装上的驻留从节点策略（带有 `executionHost.enabled: true` 的 `config.json`） |
| `omnitron service publish-initial-system-plan [review] [--check]` | 在执行 `service install --scope system --prepare` 后，检查（`--check`）或在空 Linux 安装上发布首份私有驻留监管记录（`supervision.json` 和 `execution/`） |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Root 操作员命令（在不含 `OMNITRON_HOME`、`NODE_OPTIONS` 或 `NODE_PATH` 的干净环境中执行），用于审查、安装或观察首个已停止的 `/etc/systemd/system` 单元对；出现 `partial` 状态时以 `1` 退出 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 由专用的 Linux 服务账户发布其经过检查的监管记录并保留前序记录。 |
| `omnitron service system-pair <action>` | 主机管理员审查、安装或启动专用的 systemd 单元对。安装和启动需要提供完全匹配的审查摘要。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在专用 Linux 服务身份下读取两个保留的运行时预览。 |
| `omnitron service system-transition <operation>` | 监管经过审查的 systemd 单元对转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`retire`）；在替换不兼容且被拒绝的直接操作员时，`--recovery-review` 接受前一个 `prepared.json` 的 SHA-256；`--retention <hex>` 驱动 `retire` 在确认冷更新后移除被替代的运行时（隐藏命令 `omnitron service system-seal` 用于密封未确认的直接准备；隐藏命令 `omnitron service system-revalidate` 用于单次续期或观察已密封的保留堆栈启动选择）。 |
| `omnitron service receiver-completion --request <base64url>` | 通过独立检查器从保留的已验证源完成未解决的被动接收端安装，无需重放上传。 |
| `omnitron service receiver-retention --request <base64url>` | 在完成常规后续安装后，仅清理先前被动接收端阶段中经验证重复的 `source/` 和 `runtime.tgz`。 |
| `omnitron service user-enrollment --request <input>` | 只读的 Linux 用户管理器注册检查（需要 `--json`；不签发租约质询或执行变更）。 |
| `omnitron service user-operator <operation> --review <digest>` | 在活动 Fleet 租约下接收或检查已验证但未激活的 Linux 用户管理器操作员（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在活动 Fleet 租约下准备 Linux 用户管理器提案，不执行任何变更。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已注册主机上绑定已验证的操作员和 Fleet 用户计划（或检查保留的批准记录）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在活动 Fleet 租约下执行一次（`execute`）或观察（`observe`）完全匹配的已批准用户管理器命令（隐藏命令 `omnitron service user-pair-maintenance --selector <hex>` 用于处理经过审查的网关保持；隐藏命令 `omnitron service user-pair-retention --request <hex>` 用于在确认冷更新后退役被替代的 Linux 用户作用域运行时）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系统交付转换期间检查或恢复旧版被动暂存围栏 |
| `omnitron service recover-installation` | 检查或恢复中断的操作系统服务安装 |
| `omnitron service uninstall` | 停止受监管的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在监管，以及它报告的状态 |

准备过程默认将两个角色都设为所选的已密封运行时。`--owner-runtime` 通过完整的 SHA-256 选择另一个已安装且经验证的所有者。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审查的关闭流程之后，使用相同的所有者哈希、所选后端哈希和服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可以审查不同的已安装角色。保存的计划必须仍然属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境会被完整保留，包括当前 Shell 中不存在的密钥。无效的已保存记录将拒绝执行准备。安装过程在运行时操作锁下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺失 PID 是不够的。该过程不会自动停止服务、选择回退方案或升级旧所有者的能力。仅更新后端时请使用 `backend upgrade` 并保留当前所有者。

| 平台 | 作用域（`--scope user\|system`） | 写入内容 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（主节点默认） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（在驻留模式下另附 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（在驻留模式下另附 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（在驻留模式下另附 `omnitron-owner.service`） |
| Linux | `system`（从节点默认） | `/etc/systemd/system/omnitron-daemon.service`（在驻留模式下另附 `omnitron-owner.service`） |

**重启仅针对崩溃情况**，因此 `up` 和 `down` 仍然保持原有的语义。优雅执行的 `omnitron down` 会以 0 退出并保持停止状态；而发生崩溃或收到 `SIGKILL` 时会异常退出并被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装服务并不会剥夺你使用 `down` 的控制权。

在耦合模式下，进程管理器运行的是与 `omnitron up` 所派生的相同的 `daemon-entry.js`——同一个守护进程代码路径对应两种启动方式——并且该入口点持有单实例 PID 守卫，因此两者绝不会同时绑定。

## 开发 SDK {#development-sdk}

自 Omnitron 0.4.9 起，启动或重启源码应用程序会在启动前刷新其现有的 esbuild 上下文。即使应用程序源文件未发生更改，也会重新解析已修复的包安装。CLI 和 RPC 仅针对确认已在线的应用程序报告成功；请在重试之前检查失败或正在进行的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费者工作区 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并进行监听；`--stack <name>` 启用受监听本地应用程序的刷新；`--reuse-only <digest>` 复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经审核的基础设施上启动已停止的本地工作树，并继续监听。添加 `--no-watch` 可仅执行单次运行。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 验证导入并显示活动源码。对于堆栈，将其 SDK 输出和当前所有者代次与记录的刷新回执进行比对。`--explain` 会对本地注册表元数据、检出修订版/工作树、锁文件/输入、解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新的 macOS 回执会绑定 APFS 卷 UUID + inode）执行离线诊断，而无需联系所有者（`admission: "not-checked"`）。支持全局 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未更改的已接受注册表 SDK 上确认一次新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的更改），而不影响其他堆栈。接受与仓库对象格式匹配的完整小写 SHA-1（40 位十六进制）或 SHA-256（64 位十六进制）消费者提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在消费者正在提供服务时保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 核对已记录的 SDK 启动与所有者状态。省略 `--check` 可确认已应答的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费者已停止时，审核当前文件。`--review <digest>` 接受经审核的状态，并将先前的未确定尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚构件恢复或准备经审核的冻结注册表 SDK 过渡（验证完整的 SHA-1/SHA-256 消费者对象 ID；在没有先前 SDK 回执的首次过渡时，可在 `plan.before.rollbackPatch` 下保留一个精确的已提交 `@omnitron-dev/prism` 补丁用于回滚；当检查固定了不同 pnpm 版本的同级本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 二进制文件的绝对路径） |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档，并验证其锁文件完整性、已安装文件及传递包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节和依赖项绑定，而不重新构建或安装 |

每个命令都接受 `--project-dir <path>`。开发者选择仅在本地机器生效。监听程序在 `sdk dev` 的前台运行；保存选择不会创建后台监听程序。请保持该命令运行，或在退出后恢复运行。

`recover` 需要一个具有已验证文件所有权且源码应用程序已停止的保留过渡。使用 `--stack` 时，它还会检查指定的本地堆栈。如果某些输出的所有权在构建或安装中断前未被记录，或者存在无关编辑，它会拒绝覆盖这些文件。恢复操作仅还原字节和绑定；不会重启应用程序或认证其就绪状态。请在恢复工作前检查 `sdk status` 和经审核的堆栈状态。

自 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器及输出摘要。只有当它们与保存的构建检查点匹配时，才会报告为当前构建。源或依赖项的更改、不完整的构建或较旧的检查点都需要通过 `sdk dev` 重新构建；检查操作绝不会安装、构建或重启应用程序。

对于运行已确认注册表 SDK 安装的堆栈，`sdk status --stack` 还会验证由一系列已接受的 `local-sync` 运行时更新所产生的新应用程序代次（使用由 `runtime update prepare` 附加的只读 `registrySdk` 基线，前提是已链接的 `registeredPath` 解析为其物理 `root`，且服务代次、所有者 ID、保留停止 ID 和清单在 prepare、admit、restore 和 accept 各个阶段均保持一致）。`registrySdk` 仅作为 `sdk status --stack` 的基线证据——它绝不会改变安装回执，也不会授权 SDK 选择、恢复、协调或迁移，并且不能由已中止的计划、回滚、普通停止/启动、`preservationRenewal` 或更改后的检出签发。在 SDK 保留期间，进度行最多每 2 秒（以及在 `verify` 时一次）报告已完成的常规文件数、符号链接数和逻辑 MiB。启动审核失败会输出结构化的 `[<code>]` 诊断信息（`native-probe-failed`、`infrastructure.preservation-blocked`、`infrastructure-review-changed`、`infrastructure-review-unavailable`、`infrastructure-review-invalid`、`infrastructure-review-required`），而检出验证会指明受影响的 `<project>/<stack>`，同时区分 `SDK consumer` 与 `SDK rollback checkout (--previous)`，以及未提交的更改与不匹配的 `scopedReview` 提交。

SDK 监听使用 Xec Loader 进行文件系统观测。自 Omnitron 0.4.9 起，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项更改是否需要构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不受支持或无界的监听根目录会产生显式错误。系统会检测原子保存，合并更改，并在构建之后处理构建期间所做的编辑。生成的输出和已安装的依赖项不会触发重建循环。取消操作会关闭监听程序，并等待当前活跃的构建完成。
请参阅[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*是一个包含多个命名堆栈的仓库。只需注册一次仓库；子目录配置会向该所有者提供堆栈。有关组合与安全整合，请参阅[项目与堆栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一次仓库 |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源堆栈；可选的 `--registration` 会保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 将已导入的配置源恢复为独立注册，而不重启应用程序 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖项和覆盖率警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导配置并报告其基础设施需求 |

别名：`omnitron proj` 的作用与 `omnitron project` 相同。

## 栈管理 {#stack-management}

*栈*（stack）是项目中的命名环境（典型值：`dev`、`staging`、`prod`）。栈将部署和基础设施的作用范围限定为项目应用的某个子集。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的全部栈（可使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的应用名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看栈内各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 查看每个栈、节点和应用的最新远程传输观测记录，包括其操作 ID 及任何发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理员预览或确认[保留的容器观测记录](#revalidate-local)（`--checkout-restart` 用于桥接早于检出网关重启恢复功能的旧版本地后端）。保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在带有保留容器、正在运行的本地工作树栈上预览或确认[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后审查本地网关变更（不启动应用）。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储中拉取缺失的发布版本、检查目标准入并在本地或远程栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动栈。显式指定的发布版本将成为持久化的本地选定版本，后续启动会复用该版本。配合 `--infrastructure preserve` 使用时，`--add-application` / `--return-expansion` 可应用或回退单应用扩展。 |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | 从已注册的源码启动处于停止状态的本地栈，并清除其发布版本选择。仅发布版本（release-only）栈会拒绝此选项。在已确认的 `--keep-infrastructure` 停止操作后，传入 `--infrastructure preserve --review <digest> --wait-healthy <seconds>` 会等待同一已确认进程代次出现两次不同的健康观测（对应 `--json` 输出中的 `stopOperationId` 和 `infrastructureReview`；与 `--dry-run`、`--release`、`--prepared`、`--reinstall`、`--allow-dirty` 及 `--deployment-review` 不兼容）。若响应丢失或超时，请先检查 `omnitron stack status <project> <stack> --json` 再执行后续操作。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止状态下，于各节点上恢复保留的发布版本。部分成功或未确认的结果将以非零状态码退出。请在 `--json` 输出中逐一检查每个节点。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器，同时保留数据卷。添加 `--keep-infrastructure` 可在停止应用的同时保留容器及其所有权。执行时请使用相同的模式与摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护模式还会禁用应用自动恢复，并保留已选定的发布版本。后端或所有者重启时不会再次自动启动它；请显式使用 `stack start`。两种停止模式共享相同的权限、审查机制、执行屏障（execution fence）以及每节点回执。无法确认保留状态的旧版远程节点会阻止准备阶段继续，而不会收到破坏性的回退操作。请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 在本地 Docker 重启之后 {#revalidate-local}

如果相同的容器重新恢复健康，但其观测代次发生了变化，管理员可以在正在运行的后端上审查相关证据。这要求目标是一个已注册、拥有其基础设施所有权的本地栈，且具有保留的分配记录以及现有的保留启动批准。

```bash
omnitron --json stack revalidate sample dev
```

比对预览中的项目、栈、容器 ID 以及变更内容。在决定是否确认前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 批准记录仍然匹配 | `unchanged` | 已保存的启动批准保持当前有效状态。 |
| 仅原生观测结果不同 | `renew` | Omnitron 会使用该观测结果续期批准记录。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统会接收新的观测结果。已保存的启动记录保持不变。 |

如果启动本身需要单独审查，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

若要确认，请将精确的 `data.digest` 传入 `omnitron stack revalidate sample dev --review <digest>`。该命令会再次检查容器。如果出现容器被替换，或所有者、配置、入口绑定发生变更，确认将被阻止。这两个步骤均不会启动应用、置备容器、选择发布版本或执行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在带有保留网关容器、正在运行且独立拥有所有权的本地工作树栈上，管理员无需停止应用或替换容器，即可审查并重载在两个不同的 40 位字符 Git 提交之间发生变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`）。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件均与 `--to` 一致，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（当先前已确认的重载仅在等待监控协调时，则返回 `"adopt"`）以及一个 64 位十六进制 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一条私有意图回执，发送一次 `HUP` 信号，等待同一 master 进程下的工作进程完成替换，并且仅在 `launch` 为 `renew` 时续期已保存的启动批准。如果确认期间 RPC 确认丢失，CLI 将以非零状态码退出并返回 `outcome: "unknown"`，且不会自动重试；在采取进一步操作前，请先检查栈并重新预览。

对于已停用的本地栈，请将 `--retained-stop <uuid>` 与当前已完成的 `--keep-infrastructure` 停止操作配合使用（在没有运行活跃基础设施监控器的冷网关停止情况下，`stack stop --keep-infrastructure --dry-run` 会设置 `coldGateway: true`，此时需要独立清单确认以及显式的 `--review <digest>`，并记录 `retainedGatewaySha256`）。`--revalidate` 与 `--retained-stop` 互斥，且 `--retained-stop` 必须为小写的 v4 UUID。请核对每一个保留的容器 ID、启动时间和 Lua 哈希值。添加 `--review <digest>` 时，请保持相同的提交和停止 UUID。预览与确认均会报告 `savedStart: null` 和 `launch: "separate-review-required"`。应用保持停止状态。网关回执并不授权 SDK、备份或数据库迁移操作。

### 在保留基础设施的情况下重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审查的停止操作之后，使用返回的摘要执行完全对应的启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入以及原生基础设施证据。它会跳过置备、初始化配置、迁移、静态资源上传和环境置备；若存在不匹配，启动将被拒绝。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审查。

`stack stop --keep-infrastructure` 会持久化地选择保留策略。普通启动或自动启动无法在静默状态下将其替换为协调模式。显式的 `--infrastructure reconcile` 是一项需单独审查的置备、初始化配置和迁移操作。有关职责边界，请参阅[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告也会显示在控制台的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能伴随计划中的创建/下载）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查通过并不代表数据库迁移或应用启动一定成功。该命令不会执行任何置备或迁移操作。

本地 Docker 检查包括已声明的容器所有权、规格变更、健康状况、镜像与命名卷可用性、绑定挂载以及宿主机端口冲突。远程目标主机的检查保持显式未完成状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置指的是守护进程已加载的配置；编辑项目配置文件后请重新加载。

### 将已停止的栈迁移至已审查的节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合条件的构建机上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取发布版本与接收方对应的公开主机配置和单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 证明已安装的私有配置，并授权在 Linux 接收方上进行短期被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的凭据安装已审查的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包核验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审查已停止栈的发布版本与接收方。将返回的摘要传入 `--review` 可记录该放置决策（使用 `stack confirm-start --journal-run <ids...>` 确认启动）。 |

放置决策用于确定目标位置。启动后请验证运行时健康状况与应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态（存在时会打印 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，并使用 `omnitron watch resume <app> <receipt>` 恢复该注册以响应后续变更。

这些命令接受 `[app]` 参数。若未指定应用，则对**所有**受管应用生效。

`start`、`stop` 和 `restart` 仅输出文本格式，并在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需结构化查看操作后的应用状态，请使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定应用。全局启动也可以拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止所选应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止后重新启动 |
| `omnitron reload [app]` | 为指定的 bootstrap 应用按顺序重载受监管的子进程，遇到首个子进程失败、身份变更或 30 秒健康检查超时时停止。经典应用将执行重启。当前的批量命令会触发完整重启。 |

使用完整应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限定于单个进程组。已存在的应用会使用其已注册的启动定义，即使在项目重载后也是如此。若两个堆栈共用了同一短名称，操作员必须指定完整名称。当缺少已注册句柄时，start 和 restart 会接受来自匹配项目和堆栈的声明。如果指定名称的启动操作无法连接守护进程，则会报错退出。使用 `omnitron up` 启动守护进程时，也可一并启动其配置的堆栈。使用 `omnitron stop all` 可操作所有受管应用。这些操作要求守护进程处于可响应状态。在遇到守护进程不可用提示或连接中断后，请务必先通过 `omnitron list --json` 确认实际观测到的应用状态，切勿盲目重试。使用 `omnitron down` 可显式关闭守护进程。

按名称执行的 `stop` 仅控制当前进程组；它**不会**在已启用的堆栈中持久化排除该应用。后续的堆栈启动或开机恢复仍可能重新启动该应用。不要将成功的停止回执视为端口或工作负载身份会持续保留给替代实例的承诺。`stack stop` 记录的是针对**整个堆栈**的持久意图，不能替代在同级应用保持活跃时单独排除某个应用的作用。[作用域所有者契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离边界，但公开的逐应用生命周期接口目前尚未暴露这一保证。

## 信息查询 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 每个应用占一行，其下每个拓扑进程各占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、主节点、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录写入初始模板配置。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与堆栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要传入 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 和 `--service` 可为新的[项目启动模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请遵循[注册指南](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中有两列所表达的信息无法仅靠单个数字体现。

进程池条目（声明了 `instances > 1` 的条目）会运行多个进程，该行会打印其中一个进程的 PID，同时也会打印实时工作进程数量：`transform (worker) ×2`。当该数量与拓扑声明发生偏差时，会以黄色显示为 `×1/2`；`doctor` 也会将该偏差报告为一项发现问题。

当没有统计该行重启次数的机制时，`RST` 会显示为 `-` 而非 `0`。监管器按子进程维护重启计数，而进程池并非监管器子进程，因此对于进程池行而言，如实体现就是未进行跟踪。如果显示 `0`，会让“从未重启”与“未统计”看上去毫无区别。

`UPTIME` 表示该行所打印 PID 对应进程的运行时长——而非整个应用的运行时长。如果一个已运行一周的应用下某个子进程在一小时前重启过，该列会显示为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与 Console **System** 相同的有界采集器。指定节点会通过经过认证的网格进行查询。JSON 输出包含目标、采集耗时、完整性以及完整快照。可检查 `snapshot.unanswered` 以了解各个采集器的失败情况。退出码 1 表示读数不可用、已过期、不完整，或主机时钟超前过多。即便如此，JSON 中仍会保留所有成功采集的指标。

堆栈启动同样会在 JSON 中输出其结果。`outcome: "confirmed"` 要求堆栈处于运行状态、所有报告的应用均在线，且没有缺失的基础设施或节点。部分响应会包含受影响的资源，并将退出码设为 1。传输超时会使结果处于未确认状态。在重新发起请求前，请先检查堆栈和部署历史。

## 监控 {#monitoring}

常驻模式使用独立的所有者服务和后端守护服务。有关准备工作、崩溃恢复、系统作用域以及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时查看日志。省略 `[app]` 时读取守护进程自身的日志。

| 选项 | 效果 |
| ------ | ------ |
| `-f, --follow` | 流式输出新增日志条目 |
| `-n, --lines <N>` | 显示最后 N 条日志（默认 `50`） |
| `-l, --level <lvl>` | 指定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低严重级别。使用 `unknown` 或应用自定义级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--status` | 显示本地采集、持久队列和数据库提交状态 |
| `--node <name-or-id>` | 从单个已注册的远程节点读取复制记录；绝不会回退到本地文件 |

生产环境诊断时请使用完整应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与 Console 相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 表示查询本机。JSON 输出会记录来源和节点；结果为空并不代表未发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表盘，实时显示各进程的状态、CPU、RSS 内存以及重启次数。按 `q` 退出；拒绝 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成的守护进程与应用综合健康报告。省略 `[app]` 可获取完整的守护进程摘要；支持 `--json`，且当整体状态为降级或不健康时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器以及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置，检查聚合等待事件、表计数器、整库 `databaseBytes`、关系大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 的索引大小/扫描次数 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或 Console 中分别重置指标和运行日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可以使用 `--dry-run`（默认行为）预览所选历史数据的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要小写 v4 UUID，且二者之间或与 `--dry-run` 均不可同时使用；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数将被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库中所有应用的对应历史记录（`public.metrics_samples` 和/或 `public.logs`），包括已同步的副本。审计记录、同步回执、日志文件、备份以及远程数据库会保持完好。重置之后，排队中的或新生成的条目仍可能会写入。

请在两分钟内于同一会话和作用域下使用 `--review <uuid>` 进行一次确认。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时请使用相同作用域配合 `--receipt <uuid>` 查询状态，而不要重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状况、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应不能覆盖失败的应用健康检查。若未指定应用名称，则包含所有本地应用及已声明的堆栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查项处于降级或不健康状态时，人类可读模式和 JSON 模式均会以状态码 1 退出；JSON 输出会保留各项独立检查及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器与已注册的 SSH 主机，以发现尚未纳入注册表跟踪的 Omnitron 受管进程和容器。在接管现有节点群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整运行中的 bootstrap 应用内某个已声明进程池的规模。进程名称为必填项；经典应用和单例进程无法调整规模。数量必须为正的安全整数。固定进程池接受从 1 到其配置的 `maxInstances`（未配置上限时则为声明大小）之间的值。自动进程池会保留其声明的初始大小作为下限，并使用其配置的上限；若未配置上限，则取初始大小的四倍。

该操作会在重启前变更运行时成员数量，但不会重写应用配置；重启后会恢复为声明的大小，且自动扩缩容仍保持启用。结果会报告所选进程池的实测数量。对于智能体，执行 `omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请先检查该进程池的状态再行重试。

所有者必须声明支持 `processPoolResize@1`。较旧版本的所有者会拒绝该请求且不会变更应用。仅更新后端并不会为正在运行的所有者添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面检查，报告发现的问题、用于识别问题的证据以及修复命令。

它直接读取数据库，而不是通过守护进程读取，因为即便守护进程的数据库 schema 已经缺失，它依然能够正常响应 RPC。

**检查范围。**每条诊断结果的 `id` 都以其所属领域的名称开头，因此下表与命令输出所使用的列表完全一致：

| 领域 | 检查内容 |
| ---- | ---------------- |
| `daemon` | 是否响应、响应速度、近期是否重启过、是否正在聚合指标 |
| `app` | 受管应用及其子进程，以及它们声明的端口与实际响应端口是否一致 |
| `disk` | 实例文件系统上的可用空间以及 Linux RAID 或 NVMe 健康状态。[排查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其原生探针新鲜度（`infra.health-probe`）、存储/MinIO 容量余量及作业策略覆盖情况（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、其对外发布端口，以及脱离技术栈的容器 |
| `db` | 可达性、守护进程所需的表、待处理的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小/膨胀情况（包含最早数据行存在时长，以及建议先运行 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 进行预览的提示） |
| `build` | 源码新于其构建产物、从未构建过的源码，以及守护进程版本旧于其当前运行的构建版本 |
| `webapp` | 控制台是否正常提供服务，以及其代理能否连接到守护进程 |
| `logs` | 单条消息占当日错误的绝大多数；整体重复度过高但并非由单条消息主导；日志行被重复存储两次；某项操作正在被无限制地重试 |
| `alerts` | 已启用但表达式永远不可能触发的告警规则 |
| `metrics` | 是否能收到任何 CPU 或内存采集读数 |
| `project` | 每个已注册项目的配置（直接从文件读取，而非从守护进程获取） |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机之外的主机访问 |
| `doctor` | 因自身原因执行失败的检查项，从而确保任何检查盲区都不会被静默忽略 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读的输出格式（见下文） |
| `--volumes-only` | 按需检查已挂载的卷（按 socket 指纹、设备和文件系统 ID 分组，并检测 `capacityVaries`） |
| `--compare-volumes <file>` | 将当前已挂载卷的观测结果与已保存的 `--volumes-only` JSON 快照进行比较 |
| `--storage-job <file>` | 针对 `OmnitronInfra.observeStorage()` 检查本地的 `StorageJobPolicy` JSON 文件（`<= 128 KiB`、由调用方所有、无链接、组写或全局写权限；与 `--compare-volumes` 互斥），且不预留空间或验证写入（`data.jobCoverage`、`writeVerified: false`，覆盖不完整时产生 `infra.storage-job` 诊断结果） |

当任一诊断结果的严重级别为 `error` 时，退出码为 `1`，因此它可直接用作 CI 门禁。

**“未发现问题”的含义。**无法运行的检查项会与“已运行且未发现问题”的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

数据库不可达会导致五项检查无法运行，守护进程无响应则会导致七项检查无法运行。如果没有这一部分，静默跳过的检查盲区与完全正常的检查结果会打印出完全相同的输出，而它们会引导运维人员走向截然相反的排查方向。

在 `--json` 输出中，这种区分通过两个字段来体现：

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

`ok` 表示“未发现问题”；`complete` 表示“所有项目均已检查”。仅读取 `ok` 的门禁无法区分健康的安装环境与未经完整检查的安装环境。

每条诊断结果都带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会标明该检查项在正常报告时所使用的 ID；如果某项检查会报告多个 ID，则使用 `prefix.*` 的形式。

`project.config-unloadable` 值得你在真正遇到问题前提前了解：守护进程在遇到无法加载的配置时会直接拒绝启动，而不是以空应用列表启动；因此这项诊断结果等价于你在该项目目录中执行 `omnitron up` 失败时会看到的报错。该检查直接读取配置文件而非询问守护进程，因为守护进程缓存着几小时前加载的配置，无法感知文件此后是否被修改过。

### `omnitron storage roots` {#omnitron-storage-roots}

预览或保存实例本地文件系统标识（`device` + `inode`），用于可选的控制器存储批量预留（可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预置初始值）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

添加 `--native` 可直接以原生本地主机为目标。在已配置虚拟根路径的受管主守护进程上，这些根路径还会激活[控制器指标预留保护](./observability.md#virtual-host-reserve-protection)。参见[存储根路径与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存明细及待处理请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖图，而非内存与服务信息 |
| `--format <mermaid|dot|json>` | 依赖图格式（默认为 `mermaid`） |
| `--focus <token>` | 将依赖图限定为单个 token 及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认为 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

当参数格式类似 JSON 时会按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用经解析后的环境变量（合并项目、技术栈及单应用级覆盖配置后），默认对机密值进行脱敏处理。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示机密值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计追踪中记录一条审计条目） |

## 远程守护进程 {#remote-daemons}

对本地节点和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 取消注册 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias\|uuid> [--health]` | 按别名或精确的已注册节点 UUID 检查正在运行的角色、属主观测结果及应用进程（传入 `--health` 可包含带有限定错误码的当前守护进程/应用健康状态） |

## 舰队操作 {#fleet-operations}

跨所有远程节点（以及本地守护进程）执行聚合操作。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个舰队的状态 |
| `omnitron fleet health` | 查看整个舰队的健康状况 |
| `omnitron fleet metrics` | 查看整个舰队的聚合指标 |
| `omnitron fleet list` | 列出舰队成员，包括心跳新鲜度及生效中的调度保持修订版本 |
| `omnitron fleet drain <member-id> [--apply]` | 预览（默认）或设置精确端点的调度保持；正在运行的进程保持运行 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 当成员具有新鲜心跳（`<= 30s`）且修订版本匹配时，预览或清除调度保持 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 预览或清除离线成员的调度保持，并将其标记为离线（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 根据固定的请求字节和回执字节验证先前发布的本地静态资源池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作负载的情况下观测直接 Linux 系统转换及已保存的回滚引导预览 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驱动或检查 Linux 系统转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要来自主机已接受的 `runtime update status --journal` 回执摘要的 `--review <sha256>`，以便在未曾尝试的 schema-5 计划上核销独立完成的直接安装 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 在不启动替换操作的情况下，通过独立的已验证操作者对未确认的直接 Linux 准备阶段进行封存 |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | 通过独立的续期操作者审阅、一次性应用或观测对已封存的保留技术栈启动选择的单次续期 |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 使用独立的已安装检查器完成或检查未决的被动接收端安装 |
| `omnitron fleet rollout user-enrollment <file>` | 在构造 `userDeploymentPolicy` 之前以只读方式检查已注册的 Linux 用户管理器 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或检查经过审阅的 Linux 用户管理器操作者归档包而不激活它 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 观测已注册的 Linux 用户管理器并返回用于单独审批的计划 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 将经过审阅的用户管理器计划投递至其已注册的接收端，但不立即应用 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 一次性执行（`execute`）或观测（`observe`）精确审批通过的用户管理器命令 |

对于已注册的 Linux 系统，请遵循[投递与转换](./cluster.md#linux-system-delivery)。
关于应用资源，请参见[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（主节点选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 已确认的领导权归属、原因、租约新鲜度、任期（epoch）及基于接收端隔离的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作需要在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隐藏终端输入或 stdin 存储密钥 |
| `omnitron secret set <key> --stdin` | 显式使用 stdin 输入以支持自动化 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键（值隐藏） |
| `omnitron secret delete <key>` | 删除密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从一个保险库 JSON 密钥 `{ "user", "password" }` 原子化地物化或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位于 `0700` 目录内的 `0600` 权限文件），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到所选的活跃本地控制器，执行一次保险库读取，校验 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）和可打印 ASCII 凭据令牌（拒绝 `user` 中的 `"`、`#`、`\` 和 `:`），通过权限为 `0700` 的 `.{name}.pending` 暂存目录对并发写入方进行串行化，对文件和父目录执行 `fsync`，并以原子方式将 `health.netrc` 重命名到位。它会拒绝符号链接、硬链接、非托管文件、错误的权限模式/UID 或大于 4096 字节的文件；写入中断会留下 `.{name}.pending` 并阻塞后续同步，直到运维人员确认进程已退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不是直接绑定挂载该文件。

守护进程会在其 SQLite 状态存储中保存加密信封；之前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移源。正在运行的守护进程独占对保险库的写入权。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略值即可在终端中以无回显方式输入，也可以通过 stdin 从安全来源传入。输入大小限制为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及位置参数与 `--stdin` 来源冲突的情况会被拒绝。位置参数值仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会将其暴露。`secret get` 会刻意输出密钥值，请仅在确实需要该输出时使用。

请在项目配置中保留引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制限制了哪些应用可以接收该值。切勿将凭据放入源文件、前端构建包或命令参数中。静态加密并不能免除保护保险库口令、状态备份和主机账户的责任。

远程部署会通过 Xec 的 SSH stdin 通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令参数中。现有的部署租约仍会对这些操作进行围栏隔离。节点配置会物化为私有文件（0600），以便应用能够独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用本身仍须避免打印密钥值。失败或中断的迁移不会自动重试：请先检查其账本，再决定是否重新运行。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（对照 `OMNITRON_DEPLOYMENT_TARGET` 进行检查 —— 参见[验证部署回执](./releases.md#deployment-target)），或执行原生的经审查不可变发布替换：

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

你也可以直接通过 `omnitron stack start <project> <stack> --release <id>` 部署或回滚已构建的发布版本。回退到先前版本时，使用相同的审查工作流并指定先前的 ID 即可。对于本地栈，请参见[固定本地栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 保留为拒绝命令：它们会以非零状态码退出且不更改任何应用，因为其原有的按应用路径既无法安装指定版本，也无法恢复早期构件。对应的 RPC 变更同样会在修改数据库或进程之前予以拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用构件而不进行分发或启动。要构建包含源码提交、清单和门禁的发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示本机上每个 Tor 容器的 Tor 隐藏服务 onion 地址，或限定到单个 `[project]` 和 `[stack]`。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理根据每个应用的 `omnitronConfig.infrastructure` 配置的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 配置并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的栈并显示其本地容器或远程各节点的观测状态。[读取资产清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看一个或所有基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL Shell 或单次执行 SQL。该命令返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis Shell 或在选定数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 配合 `--stack` 使用时，通过已注册的栈所有者（`OmnitronProject`）预览（`--dry-run`）、执行（在通过 `--keep-infrastructure` 停止应用后使用 `--review` + `--request-id`）或检查（`--status`）迁移；对于带有按程序账本的已准备本地发布迁移，可添加 `--release <id> --ledger <file>`。在独立生态系统中不使用 `--stack` 时，按依赖顺序运行工作区 `pnpm run migrate` 脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重新创建所拥有的容器。 |

直接对基础设施执行变更需要独立安装环境。对于声明了命名栈的项目，请使用项目和栈的生命周期来配置或移除容器。已纳管节点需要通过集群生命周期协议获得准入。直接的容器操作会在移除前验证所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线验证 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 查看单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在未覆盖并发编辑的情况下替换其已审查的修订版本 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化一个稳定的已审查请求但不执行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并单次启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从已审查的检查点继续执行，不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执但不分派新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 检查步骤、尝试次数、状态、按步骤的 `· remote command <unconfirmed\|completed>` 结果、处于 `cancelling`/`cancelled`/`interrupted` 状态运行上的远程工作警告、保留的输出以及可选的 Shell 回执验证 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所属执行完成（警告在重试前需验证远程工作；打印 `status` 并警告 `unconfirmed` 步骤；当 RPC 响应丢失或失败时，读取 `getRunStatus` 并输出 `{ runId, outcome: 'unconfirmed', observedStatus }`，退出码为 `1`） |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据，而非源码替换。失败、已取消和中断的运行会导致状态命令返回非零退出码。有关定义、限制和恢复行为，请参见 [Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；未指定参数时备份本地已置备栈中的所有数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶的当前对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的 onion 身份标识 |
| `omnitron backup full` | 遍历此主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的源位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all` 数据库或 `full` 全量任务设置定时调度 |
| `omnitron backup schedules` | 显示已配置的调度计划、其最新结果及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除调度计划 |

要从周期性的 `all` 或 `full` 执行任务中排除某个本地数据库，请在拥有该调度的守护进程上配置[定时数据库排除](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标明仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每次任务的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

资源备份需明确指定项目和栈。当应用写入端停止而基础设施保持保留时，其仍可被寻址。守护进程会验证容器归属并使用其不可变 ID。归档索引会记录项目、栈和存储桶；当源位置不可用时，恢复操作会拒绝执行，而不会选择其他栈。不含源元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复备份需要管理员权限。CLI 与 Console 客户端共用 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 任务会独立报告每个目标，包括未声明的存储桶清单以及失败情况。它涵盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈所声明的 `buckets`。显式产物捕获可以指定同一已置备服务上的另一个存储桶。

对象内容通过受限并发的共享备份流水线进行流式传输。每次操作都拥有独立的私有凭据目录；凭据不会出现在主机命令参数中。只有在传输和归档校验完成后，快照才会被发布。复制期间清单发生变化、不支持的对象名称以及在可移植文件系统上发生冲突的名称都会导致明确的失败。

这些对象归档仅保留当前的字节内容，不保留 S3 版本历史、策略、对象元数据或标签。`full` 全量任务并非跨服务的原子快照。需要应用级一致性时，请先静默写入端。恢复操作会覆盖已归档的键，保持其他键不变，并要求目标存储桶已存在。如果恢复过程被中断，请先协调目标状态，然后再恢复写入端。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入及发布设置统一的截止时间。默认的数据库传输预算为每次转储或恢复 30 分钟。请按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在每个守护进程上进行配置。目标文件以独占方式创建，绝不会覆盖已有文件。在确认发布成功之前，文件内容及其所在目录都会同步落盘。如果无法确认发布或索引建立成功，完整的目标文件会被保留，错误信息会指出该文件路径及不确定状态。在重复该操作之前，请先检查该路径和备份索引。

只有在 SQLite 索引持久确认相同的身份和元数据后，历史 `.meta.json` 记录才会被移除。如果出现数据库错误、记录冲突或文件删除失败，源文件将被保留以备后续重试。这一机制用于保护索引本身，但并不验证归档能否成功恢复其应用数据。

请求失败、部分捕获以及空捕获任务都会返回非零的 CLI 退出状态码。恢复和调度变更操作需要明确的正向确认。只读命令会区分“缺少诊断数据”和“索引为空”，即使没有任何备份或调度计划，仍会显示未被覆盖的栈。先前失败的定时任务在原本正常的状态查询中仍会保留为警告。

`omnitron backup schedules` 会在调度计划及其上次执行结果旁边报告实际生效的数据库传输预算和 `databaseFreshness`（其中 `source: 'postgres-index'`，将已盘点的本地 PostgreSQL 数据库划分为 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 和 `inventoryIncomplete`，这些信息也包含在 `omnitron backup list` 中）；`--json` 会返回相同的诊断数据。预算超时视为操作失败，绝不会算作成功的部分备份。PostgreSQL 恢复操作会忽略个人的 `psql` 启动文件，并在遇到第一个 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已应用到目标的语句：恢复操作并非单个事务。在决定重新恢复或采用其他方式恢复之前，请保持写入端停止并检查目标状态。

本地 Docker 客户端退出并不代表容器内的命令已经停止。流水线会报告未完成的清理工作，而不是声称执行已终止。数据库传输预算适用于此守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档拥有独立的限制。目前尚未实现按数据库覆盖配置以及经过验证的容器内 exec 终止机制。

### 检查与协调单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。**这些命令公开了现有的 `OmnitronBackups` 操作契约。它们使用与控制器相同的回执，不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份和恢复尝试。传入完整的 UUID 时，它会读取该次尝试的详细信息，包括其终态历史。检查操作是只读的。取消和协调操作需要管理员权限以及所检查到的精确修订版本。过期的修订版本会直接失败，不会自动获取较新版本并重复该操作。

`reconcile` 会观测同一次执行，绝不会重复执行转储或恢复。`cancel` 会请求所属方停止该次尝试并等待其有限时间内的确认。一次成功的协调可能会返回 **failed**（已失败）的备份状态：这意味着已确认其执行停止，而非已创建归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用。当容器创建未获确认时，两个命令均不会提升不完整的归档或虚构容器 ID。

在基于 `982499fb` 构建的后端中，超时的数据库传输会携带错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已经结束。`unknown` 回执则表示已超过截止时间，执行状态仍需协调。操作 UUID 会将该回执关联到包含传输阶段和归档字节数的守护进程诊断信息。在较早的构建版本中，如果回执仅报告 `BACKUP_FAILED`，请查找对应的定时任务或守护进程错误信息。

### 审核未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。**当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 来允许启动新的备份，而无需断言旧备份是成功、失败还是已停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录已认证的操作者、原因、时间戳以及已审核的修订版本。其状态仍保持为 `unknown`；不存在完成证明或经认证的归档。现有归档和未处理的暂存文件将保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以占用该数据库，但在原生协调确认旧执行已停止或不存在之前，针对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍拥有该次尝试或正在准备运行时交接时，会拒绝审核请求。`backup operations` 会继续显示已审核的未知状态尝试。

零退出状态码仅确认该审核已被提交。在响应被中断后，请检查原始回执，而不要使用较新的修订版本重复提交决定。取消和协调操作仍保留各自的结果检查。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求所有托管服务均已通过正常生命周期停止、具备所记录所属方的正常关闭及原生进程证据，且所选运行时支持备份审核。该命令本身**不会**停止服务。在走此路径前请提前准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令不需要停机。

一旦记录了审核，运行时选择、后端替换和恢复操作都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用发布版本或执行所属方回退到先前版本，回滚也必须保留兼容的后端。这是一项准入决策，而非对缺失执行回执的修复。

调度计划在守护进程重启后会保持持久化，但在守护进程停机期间不会运行。正在进行的捕获、恢复以及定时保留策略会阻塞后端交接。交接准备阶段会暂停调度准入，而中止交接则会重新启用已持久化的调度计划。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离保护。归档删除是异步进行的，因此大文件删除不会阻塞 RPC 或心跳。同一归档的恢复和删除操作是串行执行的；彼此独立的归档之间仍保持独立。只有在文件及其索引条目均被移除后，删除操作才会返回确认。如果失败，请在重试前检查所报告的 ID：文件可能已被删除，而索引仍保留着未完成的清理状态。列表查询操作绝不会隐式完成该删除。

## Kubernetes {#kubernetes}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施机器） {#nodes-infrastructure-machines}

注册物理机或虚拟机，用于集群批量操作与远程部署。与 `remote daemons` 不同，节点是 SSH 目标主机，其上可能运行也可能未运行守护进程。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron node list`（别名 `ls`） | 列出已注册节点及最近一次观测到的连通状态。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（参见下方标志） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（若省略参数则检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查未验证的历史指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从单个已加入的 worker 将一次[带标记的测试事件](./observability.md#alert-drill)加入队列并验证。需要管理员权限。 |

在集群批量自动化中可使用 `omnitron --json node list`。每个节点均包含其完整 ID、端点、运行时、标签以及最近一次状态。状态为 null 表示控制器尚未获取到观测记录。该命令同样适用于旧版控制器。

用于解析原始节点检查结果的浏览器和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每条观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式错误的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件路径引用或经过加密的私钥。读取或编辑节点时，内联密钥会显示为 **Keep stored key**。更改节点的主机、端口或 SSH 账户时，需要显式选择凭据。现有的内联密钥会在启动期间迁入凭据库。如果凭据库不可用，系统会保留原始凭据以便恢复，且控制器会报告该待迁移项。

除非指定了 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、指标值以及归一化后的标签，将源端保留的样本与 PostgreSQL 中的数据进行比对。匹配的样本会被直接复用；缺失的样本则通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交之后才会接受确认凭证。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，可接受 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源端行以及一个 `continuation` 对象。可以使用 `--after`、`--through` 和 `--epoch` 分别续传其中的 `after`、`through` 和 `epoch`。在确认失败后，使用同一游标重试即可。重复执行已完成的修复不会生成新的样本。

源端必须支持对账协议。没有未验证记录的旧版节点会以空操作（no-op）响应。对于存在数据缺口的旧版节点，请准备兼容更新或经过审查的维护 worker；该命令不会在后台静默执行 SSH 代码。参见[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 标志 {#omnitron-node-add-flags}

| 标志 | 必填 | 默认值 |
| ---- | ---- | ------ |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隐藏的终端输入提示，或从管道读取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码输入提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 则取消操作且不修改节点。通过管道输入时会一直读取到 EOF；末尾的单个 LF/CRLF 会被移除，而空格会保留。输入上限为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

执行 `node update` 时，除非通过 `--ssh-auth` 显式更改，否则传入的密钥归属于节点已注册的认证方式。因此，对于已使用密钥认证的节点，输入密钥口令时无需重复指定 `--ssh-auth key`。

## Web 应用（控制台 UI） {#webapp-console-ui}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自动启动；`-f, --force` 会显式替换当前实例拥有的容器 |
| `omnitron webapp stop` | 停止当前实例的 Console 并禁用自动启动 |
| `omnitron webapp status` | 读取容器状态及对外发布地址 |
| `omnitron webapp open` | 打开 Console；如有需要会临时启动它，但不更改自动启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的 Console 生命周期管理。启动操作会使用正在提供服务的守护进程的本地管理员套接字，及其配置的端口和发布策略。状态查询与停止操作会独立检查 Docker，因此后端故障不会阻碍停止其对应的 Console。正在进行且经过审查的运行时更新会锁定 Console 变更，直到其回执到达终态。这些本地生命周期操作使用原生的 macOS/Linux 文件锁机制。

这五个命令均支持全局 `--json` 选项。构建输出包含 `distPath` 和 `durationMs`，同时会捕获构建器子进程的输出。启动操作会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止操作会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。打开操作会等待系统浏览器启动器，并报告 `browserOpened` 以及是否先行启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败，且可能已产生部分变更）以及 `"applied"`（Console 操作本身已完成，但后续步骤例如打开系统浏览器失败）。已应用的结果不会触发回滚。重试前请先执行 `omnitron --json webapp status` 检查状态。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron kb mcp` | 启动供 AI 助手使用的 MCP stdio 服务器 |
| `omnitron kb index [--full]` | 重建知识库索引（`--watch` 在 `v0.4.51` 中可被解析器接受，但仅执行一次单次索引重建后即退出） |
| `omnitron kb status` | 查看知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ------ | ---- |
| `0` | 成功 |
| `1` | 常规失败（守护进程不可达、鉴权/RPC 错误、配置错误、门禁检查未通过或存在阻塞项） |
| `2` | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配、`cluster status` 中 `OmnitronCluster` 不可用，或 `stack diagnose` / `release status` 证据不完整 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 通过管道传给 jq，实现任意可脚本化的检查。
- **`omnitron logs my-app -f --grep error`** — 在持续追踪日志时按高频匹配模式过滤。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数使用了带引号的 JSON 字符串。
- **在执行 `up` 之前先运行 `omnitron status`** — 检查当前已在运行的服务，避免意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** — 切勿解析带样式的终端输出，其格式并不稳定。

## 发布版本 {#releases}

`omnitron release` 会基于项目与运行时提交构建并验证产物。调用 `omnitron release build <project> --issuer <node> --run-id <id>` 时，系统会在解析测试基线之前先校验 `--run-id`（无效或为空的 ID 会立即失败，返回 `outcome: 'not-started'` 及退出码 `1`）。关于构建、证明、产物库传输及保留策略等命令，参见[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可以查看当前栈状态、节点可达性、应用数量以及各自最近一次记录的部署信息。`--json` 会携带相同的证据。退出码 `2` 表示结果不完整，包括当前发布版本标识尚未上报的情况；切勿将其视为“未部署任何版本”。`release list` 和 `show` 描述的是控制器上的产物与审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个栈中保留的归档文件、引导程序及上报的框架构建信息执行一次显式的只读检查。它不会重启应用，也不会改变其启动证据。归档文件的 SHA-256 校验和与字节数会用于识别每一个匹配的目录发布版本；任何修改、歧义匹配以及不可用的节点后端都会保持可见。JSON 输出会将这些结果保存在 `installed` 字段中，与已验证的启动回执及审计历史分开存放。引导程序匹配仅是一项部分检查，并不能证明所有已安装或已加载的代码均一致。该操作对查看者角色开放，并受限于节点、归档数量与时间上限。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程技术栈上运行项目的账户工具。`--username` 会创建账户并将生成的密码存入保管库；`--show` 和 `--census` 用于检查账户。`--remove` 需要提供账户 ID。项目负责提供其角色模型和工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认直接查询网关维护锁（在不读取容器环境变量的情况下区分传输、数据通道、命令和 JSON 错误）。`on --minutes 15` 设置有时限的锁，`off` 释放锁（区分已停止的网关和失败的容器检查）。传入 `--user-hold <hex>` 并配合 `--json`（禁止使用 `--minutes`，严格绑定到该技术栈选定的远程发布版本和已登记接收方），可执行经审核的用户对维护操作 `review`、`hold`、`verify` 和 `release`。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定名称的应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入已封装的 Linux 构建。相同的导入会复用不可变目录条目。 |
| `omnitron fleet rollout builds` | 列出目录提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存一个批次并开始资格验证。`--stage` 分发匹配的目录构建。`--apply` 在所有节点通过资格验证后提交计划。`--wait` 跟踪资格验证或激活过程。使用 `--request-id <uuid>` 进行幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动已审核的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划（包括 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每台服务器的结果。使用 `--wait` 进行跟踪。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核对不确定的结果（针对更新的已封装提交进行核对协调时使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | 已登记 Linux 系统交付、接收方准入/完成、准备封装、一次性启动选择重新验证以及被动暂存栅栏（stage-fence）恢复命令。参见 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 用户管理器只读登记、配对交付、计划绑定和一次性常驻交接命令。参见 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨发布版本保留不可变静态资源池。参见 [不可变静态资源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 本地 Unix 套接字托管工作流，用于对旧版基础设施绑定进行双向 Ed25519 + X25519 审批。参见 [保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 及适配器就绪状态。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。参见 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。脏工作树需要传入 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保管库密钥且不打印其值。`--bytes` 接受 16–1024，默认为 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保管库键之间复制值且不打印其内容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不修改的情况下检查远程主机服务。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。凭据配置键将被拒绝。 |
| `omnitron audit` | 按最新优先列出控制平面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 继续翻页；不要同时使用这两个游标选项。`--limit` 接受 1–500，默认为 50。 |

账户清理模式属于项目的工具：`--leftovers` 执行普查，`--leftovers rehearse` 在回滚事务中预览移除操作，而 `--leftovers apply` 请求已提交的移除操作。应用清理前请先检查普查结果与项目策略。

集群计划回执会暴露每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示它们的 ID、修订版本和资源。已完成的归档仍然可用。已结束的尝试无需取消；变更后的或新的活动尝试需要重新审核。自动回滚不具备取消规划后启动的备份的权限。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求选定节点根据回执恢复包激活。请使用相关操作生成的回执；恢复既不是全新的发布，也不是部署任意文件的命令。

`omnitron infra ingress` 独立于应用技术栈管理主机拥有的入口。清单驱动的操作使用 `expectedGeneration` 进行比较并交换（compare-and-swap）检查，因此过时的计划无法覆盖更新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理设置
- `omnitron --json infra ingress status` — 读取已配置和观测到的代次、`ownerRevisions` 和 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存 + 真实 `nginx -t` 验证（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布 + 回环确认（支持 `preparedOwnerRevision` 和初始旧版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚一个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入之前回滚序列为 1 的初始旧版源站交接
- `omnitron --json infra ingress recover` — 协调恢复中断的发布或接管日志

清单模式和接管前提条件参见 [主机拥有的公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控维护窗口，请保留所有者的域名、TLS 和保留端口，并为每个路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证和应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者保持其路由不变。请保留先前的代次和维护所有者修订版本，以供 `infra ingress restore` 使用。仅在私有就绪检查通过后再开放流量。恢复入口仅更改路由，不会更改应用进程或数据。维护状态在守护进程重启后依然持续，直至执行显式的发布或恢复。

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

密码输入、账户分页和原子角色变更参见 [Console 访问](./access.md)。独立验证的主机指纹固定、会话所有权和 `Ctrl+]` 断开连接参见 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对已审核的登记信息签名。提供 `--key-file` 和 `--output` 以写入公开的已签名登记信息。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自运行中守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全账户目录，带续传游标 |
| `omnitron access create` | 创建账户，其密码从隐藏提示符或标准输入读取 |
| `omnitron access role` | 比较并交换角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 shell |
| `omnitron terminal list` | 列出此调用方拥有的会话 |
| `omnitron terminal close` | 关闭拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 显式选择归档文件或恢复的文件夹；`archive-formats --node <source> --to-node <destination>` 探测节点对。标志、示例、所有权、限制和恢复参见 [文件工作区](./files.md)。

技术栈停止/状态 JSON 包含带有按节点确认信息的持久化 `stopOperation`。丢失的回复视为未确认，在每个必需节点确认停止前，CLI 将以失败状态退出。重试、现有分配绑定及升级前提条件参见 [已确认的技术栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的作用
- [守护进程](./daemon.md) — `up` / `down` 的实际操作
- [服务参考](./services-reference.md) — 每个 CLI 命令所针对的 RPC 接口
- [Console](./console.md) — 对应的图形界面
