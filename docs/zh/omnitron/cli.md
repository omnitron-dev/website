---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、检查审核所授权的内容，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一二进制命令。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移可以在没有运行中守护进程的情况下执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页内容遵循 [API 索引中的源码修订版](../reference/api-index.mdx)。部分命令需要比已发布包中更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的节点名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 你想了解什么 | 查看位置 |
| --- | --- |
| 请求是由哪个版本的代码发出的？ | CLI 版本属于运行命令的机器，即使是远程请求也是如此。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包和 Git 提交。backend 交接后，其他角色可能仍停留在较早的构建版本上。 |
| 观测数据是否是最新的？ | 在解读进程状态之前，先检查 **Owner RPC**、观测数据的存在时间以及 owner 纪元（epoch）。 |
| 为什么运行中的应用没有 PID？ | 一个组可以包含多个进程。展宽终端并查看缩进的进程行，以获取其名称、状态和 PID。破折号表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 进行健康状态和发布版本确认。在线进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失证据。对于自动化场景，请请求 `omnitron --json remote status edge` 并检查返回的角色和应用代次（generation）。

## 检查单个技术栈 {#inspect-one-stack}

选择一个问题，并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令，名称会保留在你的浏览器本地。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取快照，然后等待同一批进程连续两次通过健康观测。将 `reports` 和 `dev` 替换为你的项目和栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能有替换实例上线。CLI 会检查每个进程的代次、PID 和重启次数，以及发布、启动和基础设施证据。身份发生任何变化都会重新开始一对新的观测。超时不会对技术栈产生任何修改。

如果缺少前置条件，请在决定启动前先[检查计划的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。你也可以[在 Console 中查看同一作用域](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量 | 作用 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 机器可读的 JSON 输出；禁用加载动画和样式 |
| `--version` | 打印 CLI 版本 |
| `--help` | 按命令显示帮助 |

支持 `--json` 的命令会在标准输出上返回一条 `{ "ok": true, "data": ... }` 结果；错误则会通过标准错误以 `{ "ok": false, "error": ... }` 返回。机器输出是一种显式的操作契约。不支持该选项的命令会在**加载或执行操作之前**拒绝该标志，返回退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 以及 `outcome: "not-started"`；它们不会在执行操作之后才报告输出格式错误。这同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

已声明支持 JSON 的命令如果未返回结果即结束，则会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：重试前请先检查状态。有限命令（finite command）会在退出前校验其输出并排空标准输出和标准错误，以确保在通过管道传输到其他进程时大型日志导出仍然完整。请同时检查 JSON 结果和退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **Backend 安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **操作系统托管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制器构建与发布** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓扑** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **技术栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **应用生命周期与监听** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **信息与系统** | `list`（别名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **扩缩容** | `scale` |
| **诊断与存储** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **数据库 Schema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程节点** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **节点集群（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群（Cluster）** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`（`--prepare`）, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式捕获私有 SQLite 中的引导依赖声明。该命令需要管理员权限，使用受限的独立读取进程，并在保留上次成功元数据的同时返回每个应用的失败信息。图读取权限仍对查看者开放。请在重建应用或依赖后执行刷新；使用 `project topology` 或 `topology show` 查看源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 为独立管理的本地技术栈读取已准备候选版本的声明。管理员可以在上一发布版本仍在运行时捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 会将技术栈声明的 `capacity` 策略与已配置、就绪和计划中的副本数进行对比，并可选地将符合条件的扩增项暂存到拓扑草稿中。

`omnitron topology show <project> <stack>` 读取已配置、期望和观测到的放置位置。`export` 会写入可移植的 JSON；`draft <project> <stack> <file>` 保存受修订保护的草稿；`plan` 对其进行校验；`apply <project> <stack> <plan-id>` 接受该目标。接受操作不会修改可执行配置或运行迁移。请参阅[拓扑审核、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择前缀，`down --steps N` 回滚后缀。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立部署的安装环境。对于集群化控制器的 Schema 变更，请使用经过审核的 backend schema 工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻（resident）执行模式。`backend upgrade <sealed-dist> [--from-check <file>] --check` 用于校验候选发布包和回滚产物；如果不加 `--check`，它仅会替换处于常驻模式的后端。`backend abort <checkpoint>` 用于在旧后端退役前取消准备工作；`backend recover <checkpoint>` 会拒绝抢占无关的活跃后端，并可在启动选择发布中断时协调已验证的后继版本。当公共后端 API 不可用时，传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）可对中断的激活过程执行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。执行经过审核的恢复（`--review <sha256>`）需要显式指定模式：`--certified-source`（无检查点；适用于托管的 macOS 用户级安装，其已恢复的预处理源发布了就绪证书，随后在 `unconfirmed` 暂挂状态下退出）、`--current-state`（无检查点），或 `--certified-candidate`（同时需要位置参数 `<checkpoint>` 以及 `--check` 或 `--review <sha256>` 之一）。在未指定 `--certified-candidate` 的情况下将 `--review` 与裸位置参数 `<checkpoint>` 一起传入将被拒绝，以防止本意为检查的操作意外执行恢复。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中而不立即激活。`omnitron backend installation [--recovery] --json` 用于报告其启动选择、未完成的激活，以及（配合 `--recovery` 时）恢复记录。`omnitron backend select <sha256>` 仅可在后端和执行所有者（execution owner）均已停止时选择已安装的发行版。正在运行的安装实例应使用 `backend upgrade`；它会在就绪后提交选择并保留回滚信息。稳定的启动器路径为 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随当前选定的 CLI，同时保留用于恢复的独立管理引导程序。如果此前的更新导致启动器停留在较旧的发行版上，请使用当前 CLI 运行 `omnitron backend launcher --json`。这会校验已选定的已安装运行时，并在安装锁的保护下以原子方式刷新启动器。该操作不会选择其他后端，也不会重启服务或应用，且会拒绝未完成的激活。日常的帮助和版本查询调用会读取私有选择状态，而不会重复执行完整的后端产物准入检查；后端的启动与切换仍会校验完整的封装运行时（sealed runtime）。

在计划执行所有者重启之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

检查结果会标识当前发行版、拟议发行版以及迁移范围；当支持直接冷替换（A→C）时，其 JSON 输出还会报告 `directPairRestartProtocol: 1`，并针对在所有者切换前需要重新投递或检查回执的用户服务控制器托管应用报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在应用在线时运行此检查。实际执行选择时，会在后端和所有者停止后在安装锁下重复执行这些检查。禁用集群协调的独立托管工作节点（worker）会对比两个发行版中完整的 SQLite 迁移注册表。控制器、已注册的工作节点以及尚未确定托管角色的安装实例则会对比两套注册表。工作节点迁移发生变更时，需要执行单独的数据过渡流程。冷选择检查成功并不代表与在线执行所有者兼容；该判定需使用 `backend upgrade --check`。

热后端（warm backend）审核要求控制器与守护进程（guardian）均支持 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审核的控制器、配置摘要以及精确的备份尝试记录。执行应用时仅能通过其日志修订版本取消这些归属的备份尝试。候选版本在旧后端退役前仍会校验冻结的检查点；审核本身不会发布恢复证书。未知的结果及新增的备份尝试会阻塞此次切换。独立升级会在该命令执行期间重新获取一次准入许可；单独运行的 `--check` 仅用于检查，而非持久授权。Fleet 与 local-sync 计划则会在多次调用之间保留其经审核的授权状态。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 会记录一份私有切换计划。`omnitron backend guardian apply <plan> [--check]` 可在保留执行所有者和应用进程的同时验证、应用或恢复执行该计划。现有的后端发行版会在更新后的守护进程（guardian）下恢复。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过显式审核的兼容新增项保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁的保护下应用或恢复执行该计划。回滚后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将同一套已应用的扩展绑定到修正后的候选版本，同时校验原始运行时与精确的数据库历史记录。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在这两个封装发行版之间进行升级或回滚时，严格要求提供该已应用的计划。旧版桥接、已变更的定义、外部数据库以及本地节点模式（schema）切换均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在已应用主数据库扩展之后执行冷选择。它会校验私有发布的回执、原始封装发行版、实际数据库以及完整的迁移历史记录。后续候选版本必须拥有与计划目标完全一致的主数据库与节点迁移树。该命令仅检查数据库，既不应用迁移，也不批准新的扩展。实际执行选择仍要求后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审核，当存在未解决的其他操作时可能会予以拒绝。

请使用候选版本的 CLI 运行 `backend upgrade --check`。它会在排空（drain）或委派之前检查执行所有者声明的生命周期契约；若所有者不兼容，则需要执行有计划的所有者切换。当后端上报相关信息时，`backend status --json` 的输出会包含 `execution.ownerCapabilities`。

### 执行所有者崩溃后的恢复 {#recover-after-an-execution-owner-crash}

执行所有者的异常退出可能会使应用进程继续存活。新的所有者无法接管这些原生进程句柄，且常规启动流程会拒绝同一次引导周期内的异常退出回执。在停止存活的应用之前，请保留崩溃现场证据，并准备针对该节点的排空与回滚计划。

在采用 launchd 的 macOS 或采用 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔的列表提供所有已记录的崩溃前应用、工作进程及后代进程 PID，包括非 Node 进程。该计划会绑定进程生命周期、主机引导标识、已配置的服务、控制器日志以及异常所有者回执。Linux 还会记录配置的 cgroup；macOS 则会记录 launchd 域、原生引导会话、已观测到的后代进程及其保留的进程组。该命令仅写入私有的计划/封装记录，不会打开 SQLite、停止服务或向应用发送信号。已发生变更或旧版未封装的计划需要重新生成。

在完成另行批准的排空操作后，运行 `omnitron backend owner-reconcile acknowledge <absolute-plan>` 时，要求旧所有者身份进程均已终止、两个已配置的服务均已停止、观测到的归属进程组为空、所有已记录的进程生命周期均已结束，且内核中不再存在执行套接字（execution socket）。若存在未知或不完整的观测信息，或者配置、日志、引导会话或计划发生变更，恢复将被拒绝。只有经证实为陈旧的所有者套接字才允许移除。原始异常回执会被归档保存，绝不会被篡改为正常关闭状态。

在 macOS 上，该证明涵盖所提供的身份进程、观测到的后代进程以及保留的进程组。普通的 launchd 用户态环境没有等效于 cgroup 的隔离容器：对于从未记录在该进程群体中的已脱离并被重新托管（reparented）的进程，无法可靠地加以发现。请将独立记录的后代进程纳入其中并对排空过程进行审计；切勿将按进程名搜索为空的结果视为有效证据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测调用必须全部成功。

macOS 的引导隔离边界（boot fence）使用 `kern.bootsessionuuid`，并与进程生命周期检查共享该标识。历史上的 `kern.boottime` 文本在同一内核持续运行期间可能会发生漂移；时间戳变化绝不能证明发生过重启。即使旧版脏回执（dirty legacy receipt）的文本有所不同，仍需执行显式协调。新计划会绑定当前的 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新生成。真正干净的旧版回执仍可用于正常启动。旧版或格式错误的日志写入器身份在其 PID 存活期间会保持未确认状态；诊断信息会说明该不确定性，且只有在原生进程确认终止后才会继续执行恢复。

兼容的替代所有者会在启动应用之前，在内核锁保护下一次性消费该确认记录。Linux 使用 `flock`，macOS 使用原生的 `lockf`。辅助进程退出后，Node 会保留该已加锁的文件描述符；进程终止时锁会自动释放，无需删除锁文件或依赖陈旧的 PID。持久化的消费记录还可在最终确认发布失败时防止重放。这些私有记录用于防范意外的竞态条件与中断的恢复过程，并非针对同一文件系统 UID 下其他进程的防篡改证明。

启动失败需要重新生成计划并采集新的原生证据。不具备此恢复契约的旧版运行时，只有在替代版本完成真正意义上的正常关闭后才能恢复。切勿在发生另一次所有者崩溃后承诺无条件的旧二进制回滚。目前未实现孤儿进程的自动接管。

请参阅[前置要求、首次切换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生构建产物的校验。`omnitron runtime update`
负责对本地守护监控、Console 以及已记录的栈执行经过审查的过渡切换。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 校验已封装的文件、链接、可执行权限位及主机兼容性，且不执行候选版本 |
| `omnitron runtime update prepare <runtime>` | 安装已校验的候选版本，并记录当前安装状态、栈选择、基础设施与恢复计划 |
| `omnitron runtime update apply <digest>` | 复核并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。若提供摘要，还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整观测到的在线服务候选版本，而无需停止、启动或重放任何操作 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入状态，或在进程切换后恢复并检查先前的安装版本 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 对照已记录的计划摘要，预览或恢复在运行时更新后推迟启动的应用 |
| `omnitron runtime update reserve` | 在不停止运行中服务的情况下预分配候选 Console 容器 |
| `omnitron runtime update discard` | 释放由此实例记录的未使用 Console 容器预留 |

设置 `OMNITRON_UPDATE_PROGRESS=1`，即可在运行 `omnitron --json runtime update`
期间向标准错误输出（stderr）发送以换行符分隔的进度事件。对于干净 Omnitron
检出目录中未变更的开发范围，`pnpm exec xec update local-auto --status`
可检查当前回执，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
则通过 `local-sync` 预览或应用下一个通过资格验证的提交（在没有任何变更时，复用前一次
`--dry-run` 生成的已校验已安装运行时及匹配的预备计划）。设置
`OMNITRON_DEV_BUILD_ENV` 可将额外的编译器环境变量加入可复用本地构建的白名单。

如需在本地更新期间查看进度，请运行 `omnitron runtime update status`。
即使在守护进程已停止或候选版本不可用时，代理（Agent）仍可使用
`omnitron --json runtime update status --journal` 读取回执。
`receipt.phaseEnteredAt` 记录了更新器首次进入各个阶段的时间。
如需获取已校验的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

请从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新前，请先审查返回的影响范围、就绪条件与恢复限制。
`pnpm exec xec update local-sync --review <digest>` 将执行此次切换，并可能重启所列出的应用。
若响应发生中断，请执行 `pnpm exec xec update local-sync --status` 进行检查；
切勿重复执行状态不确定的操作。如果候选版本已经在提供与审查状态一致的服务，请使用
`pnpm exec xec update local-sync --review <digest> --reconcile`。
回退恢复请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
缓存目录必须仅对当前用户私有。对于相同的提交与原生 Node 生成器，Xec
会复用已校验的运行时；若检出目录发生变更，则需要重新准备。在开发检出目录中，
它还会自动发现与该精确提交、平台、架构及 Node 版本匹配的已完成本地发布构建。
相关字节会在使用前于本地完成校验，无需再次构建、复制归档或发起 CI 请求。
若所选构件无效，校验将直接失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：** 主机准备阶段会为其已校验的目标保留进程本地的文件系统证明。
复用时会检查每个条目的身份标识、权限、所有权和变更时间，而无需重复读取相同内容。
任何文件、链接或清单的变更都会使该证明失效；即使恢复旧字节内容也无法使其重新生效。
新进程或独立副本均会独立执行校验。仅凭序列化路径与 SHA-256 绝不构成跳过校验的授权。

打包阶段最多会同时复制四个独立的包。安装阶段最多同时刷盘 16 个常规文件，
随后在所有子项完成后再刷新目录。每个阶段在返回失败前都会等待已准入的 I/O 完成，
且仅当校验与持久化均成功后才会发布安装结果。这些并发上限可在不改变备份、
运行中状态或回滚准入条件的前提下减少串行耗时。

在包含 `1ffcb13c` 的 Omnitron 仓库构建版本中，只要封装好的运行时完成安装，
`local-stage` 便会立即返回安装回执。`local-sync` 会返回预备计划以供审查。
临时构建目录将由独立进程回收。检查清理状态时，请保持使用相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、
最近一次移除尝试及任何错误信息；运行 `pnpm exec xec update local-cleanup --installed --status`
或 `--review <sha256>` 则可检查并清理 `$OMNITRON_HOME/runtime/releases/`
下未被引用的已安装运行时（会保留最新的 5 个版本、近期访问过的目录树，以及活动/回滚/Docker
所引用的版本）。发生中断后，可运行 `pnpm exec xec update local-cleanup` 恢复清理。
干净的本地提交会复用 `.runtime-build.lock` 下已校验的冻结 `node_modules` 目录树，
构建空间检查也会自动识别 macOS 磁盘映像底层卷（可通过 `OMNITRON_DEV_CACHE_RESERVE_MIB`
提高限制在 1–8 GiB 范围内的 1/64 容量下限）。
辅助性的 Xec 更新子命令还包括 `xec update revalidate`、
`xec update reattest`、`xec update deploy`（同时支持 Linux systemd 与用户管理器
`kind: 'user'` 策略）、`xec update host-auto`、
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`
（用于在直接安装被接受后退役过期的 `pending: 'prepare'` 日志条目；切勿用于状态不确定的应用操作）、
`xec update fetch <commit> ... --baseline-catalog <file>`（将归档下载与读取锁分离）以及
`xec host-operator <commit> ... --user-pair`（将已校验的用户管理器归档注册至
`$OMNITRON_HOME/user-pair-operators/<review>`）。
工作进程在移除前会校验目录身份与构建锁。在整个清理过程中，已安装的运行时与更新回执均保持可用。

准备阶段对于运行中的任务是只读的。其计划会明确列出在应用更新时可能被取消的、
由本地持有的备份尝试。恢复操作、结果未知的操作以及未确认本地所有权的操作仍会阻塞准入；
这些操作绝不会被视为已成功取消。

在最终校验完成前，预备应用的健康状态始终作为验收底线。执行 `apply` 时，
若健康状态恶化，会在准入或进程变更前直接遭到拒绝；已审查的计划不会被替换为更弱的基线。
仅健康状态改善时仍保留原摘要。其他变更（包括应用代数、配置、角色与基础设施）
依然需要通过现有检查。冷启动基础设施预览会校验保留的项目检出网关代数，
并使用带类型的 `issue` 代码（`inspection-unavailable`、`ownership-unverified`、
`unhealthy`、`peer-unverified`、`peer-unhealthy`）标注拒绝原因，
从而将不健康或未校验的对等服务与网关自身区分报告。
这并不意味着工作进程轮换可与早期计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照保留其完整的完整性摘要。比较其重启意图时仅排除项目的 `loadedAt`
时间戳，因此重新加载相同的定义不会使计划失效。配置、启动顺序、环境变量、
发布版本选择以及所有者/清单身份仍保持绑定。

最终验收会在统一的 15 分钟截止期限内观测角色、应用、健康状态、源码监听、
保留的启动定义、Console 及原生容器。明确处于挂起状态的启动或就绪观测可以在该时间预算内完成收敛。
若意图发生变更或出现外部所有权，系统会立即拒绝。读取丢失或观测超时会记录
`recovery-required`，而不会自动退役可能健康的候选版本。请检查回执并核对协调完整的在线服务状态，
或请求恢复；这两种操作都不会重复执行不确定的启动。

包含 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告已超时的时间预算。
当子系统提供了挂起状态的观测结果时，`details.lastObservation` 会标明其阶段、
原因以及任何已报告的 PID。离线检查更新时，相同的原因也会出现在 `receipt.error` 中。
`console` 观测结果可识别处于挂起状态的 Console 发布。`applications`
观测结果可指明正在等待新进程代数的应用名称。

应用经审查的摘要时，首先会记录 `draining` 状态。在包含 `d52ccdde` 的构建版本中，
带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。
其原生 ID、端口、配置和挂载的构建产物必须与计划一致。回执会在
`consoleAllocation.target` 中记录分配开始和结束的时间。一旦旧 Console 释放其地址，
控制器便会启动该容器并通过 HTTP 读取其构建戳。若 Docker 响应丢失，则会依据已记录的 ID 进行核对协调。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在原 nginx 容器仍占用 Console
名称和端口时就已完成服务停止。在这种情况下，更新流程会报告
`The canonical Console belongs to another allocation` 并暂停应用启动。
同一错误也可能在此构建版本上阻塞恢复操作。在安排运维人员辅助恢复之前，请先检查
`plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP
提供的构建版本。在确认实际提供服务的身份之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监管关闭后验证哪个容器持有公共名称。它会在启动选定控制器之前，按完整的 Docker ID 释放经过审核的前任容器。如果 Docker 丢失了响应，恢复过程会使用同一份退场回执观测该 ID。如果公共名称处是另一个不同的容器，则会阻塞该操作。重新检查已就绪的分配时，会保留其首次就绪的时间。

在准入阶段，控制器会暂停新备份，并可以取消计划中列出的未完成尝试。已完成的操作会被直接观测而不会重放。随后，控制器在停止任何进程之前，需要一份新的恢复证书以及未变更的重启意图。如果出现新的备份尝试或活跃修订版本发生变更，则需要重新审核。提供服务的控制器会为此准入契约通告 `runtimeRestartAdmissionProtocol: 1`。

该暂停状态在后端替换后依然有效：新控制器在恢复调度计划和允许备份生效之前，会读取同一份原生更新回执。在 `accepted`、`rolled-back` 或 `aborted` 状态持久化之后，即使 CLI 响应丢失，已保存的调度计划也会恢复。在保持暂停期间，单个作用域内的观测器会在一秒后重新检查该回执，它绝不会清除未知的备份声明或改写运维人员的调度计划。`omnitron backup schedules` 会报告该暂停状态；如果证据缺失或无效，其 JSON 的 `admission` 字段会包含更新摘要/阶段，或给出 `unconfirmed` 原因。

如果准入在关闭之前失败，更新会释放自身的暂停状态并记录 `aborted`；应用将继续运行而无需回滚重启。若释放确认丢失，回执中会保留 `draining` 状态。恢复该阶段只会释放同一计划的准入控制，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动和恢复阻塞项。

回滚后端也必须支持经过审核的栈启动，除非每个栈都已经拥有完全匹配的已保存基础设施保留审核。安装新的候选项并不会为先前的运行时增加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的过渡。审核并激活该过渡后，再次准备 `local-sync`。仅限后端的步骤会保留所有者和各个应用；随后的本地计划会涵盖它们的重启，并保留已升级的后端用于所有者回滚。有关其范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式验证器会从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会针对已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查。快照一旦发生变化，该证明即告失效；它并非用于执行或激活的持久授权。

## 追踪部署 {#trace-a-deployment}

打开 **项目 → 部署**（Projects → Deployments）并选择目标栈。将发布 ID 和接收方与你正在追踪的操作进行匹配。传输完成仅确认已送达，请在关闭窗口前检查每个代次的启动情况和健康状态。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 会为所选签发方以及固定的项目和框架提交写入一条 Pipeline 定义。保存前请审核其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，其中包括环境变量值。请妥善保管输出内容，切勿外泄。使用 `omnitron pipeline status <runId>` 查看某次执行的状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 用于验证已注册节点上已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用上述物理验证运行。然后由 `omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行经过审核的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成一条绑定到回退发布版、探针提交和 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该发布版。在停止任何内容之前，请先查看其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。对账会读取回执——仅凭丢失响应本身无法判断接收方是否已经采取了行动。

- 对于选定的发布版，请使用 `omnitron stack confirm-start <project> <stack>` **确认运行中的代次**。请提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止操作，请使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与已审核的停止操作匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览在前置条件失败后被跳过的应用。请在提供 `--review` 之前核实建议的列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请由具备资质的检查员使用 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令是 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测结果并核实主机与重启证据。

`omnitron service recover-installation` 会审核已失效的安装程序及其租约。仅在已注册的实例上退役经过审核的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流的一部分。请将其回执随本次运行一并保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。自动在当前工作目录或任意上级目录中检测 `omnitron.config.ts`。

| 选项                         | 作用                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | 显式指定 `omnitron.config.ts` 的路径                  |
| `-p, --project <name>`       | 初始项目名称（默认值：根据当前工作目录自动检测）      |
| `-f, --foreground`           | 在终端或进程管理器中以前台方式运行守护进程            |
| `--no-infra`                 | 跳过 Docker 基础设施配置                              |
| `--no-watch`                 | 在整个守护进程范围内禁用文件监听                      |
| `--master`                   | 首次运行：配置为集群中的主节点（master）              |
| `--slave [host:port]`        | 首次运行：配置为从节点（slave）；可指定主节点地址     |
| `--webapp` / `--no-webapp`   | 切换是否自动启动控制台 UI                             |

前台启动会将控制权交还给守护进程生命周期，而不是 CLI 退出处理程序。进程在初始化后会继续提供 RPC 服务；由 Titan 负责其关闭流程。如果守护进程已经在运行，再次执行 `up --foreground` 会报告该状态并直接返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅停止由此独立安装实例所管理的每个项目、技术栈及基础设施容器。支持全局 `--json` 选项，若关闭失败或无法连接到守护进程，则返回非零退出码。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具的可用性、已配置的构建器容量、活动和排队中的任务，以及对共享存储发布的支持情况。支持用于 CI 或流水线卡点的 `--json` 选项。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建任务，可选限定为某个已注册的 `[project]`。支持供代理或 CI 客户端使用的 `--json` 选项。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建任务，包括其卡点、进度和最近一次错误信息。传入 `--follow` 可持续观察阶段转换直至任务结束；支持 `--json` 选项。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个正在排队或执行中的构建任务，而不影响其他项目占用的槽位。支持 `--json` 选项。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与控制台部署对话框相同的只读方法，读取本地或远程技术栈的部署准入决策。支持 `--json` 选项，若被拒绝则返回非零退出码。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：在同一个属主和保留的容器上审查应用重启 |
| `--add-application <name>` | 配合 `--infrastructure preserve`，在支持 `stoppedStackReconciliation` 的接收端上审查添加一个独立应用（无启动依赖或迁移） |
| `--return-expansion <digest>` | 配合 `--infrastructure preserve`，审查从单应用扩展回退（将生成的审查结果传给 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新检查精确的已就绪替换源 |
| `--recovery-release <id>` | 审查经验证可在已迁移架构上执行写入的回退版本 |
| `--recovery-run <uuid>` | 恢复版本的原生验证运行 ID |
| `--recovery-probe <commit>` | 经验证的应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查受管应用以及增量迁移的首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生已关闭的物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字上响应。退出码为 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json` 选项。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时强制终止本地守护进程。此操作不会执行优雅的应用排空；事后请检查仍在运行的进程及属主回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻（resident）模式下，属主（owner）负责保持应用运行，而独立的守护者（guardian）负责监管后端。在耦合（coupled）模式下，守护进程同时拥有应用进程，因此其故障可能会中断应用。操作系统监管与应用监管各自承担独立的职责。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron service install` | 注册操作系统监管；常驻模式要求后端和属主均已停止 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的属主/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 单独准备一个与所选守护者/后端不同的已安装属主版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用 Linux 服务账户发布其经过校验的监管记录，并保留前一条记录。 |
| `omnitron service system-pair <action>` | 主机管理员审查、安装或启动专用的 systemd 服务对。安装和启动均需要精确匹配的审查摘要。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 以专用 Linux 服务身份读取两个保留的运行时预览。 |
| `omnitron service system-transition <operation>` | 监管经过审查的 systemd 服务对过渡操作（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）；当替换不兼容且被拒绝的直接操作器时，`--recovery-review` 也接受前序 `prepared.json` 的 SHA-256 哈希。 |
| `omnitron service user-operator <operation> --review <digest>` | 在当前活跃的 Fleet 租约下，接收或检查合格但未激活的 Linux 用户管理器操作器（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在当前活跃的 Fleet 租约下准备 Linux 用户管理器提案，而不执行任何变更。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已纳管主机上绑定经过验证的操作器和 Fleet 用户计划（或检查保留的批准记录）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在当前活跃的 Fleet 租约下执行一次（`execute`）或观察（`observe`）精确批准的用户管理器命令（隐藏的 `omnitron service user-pair-maintenance --selector <hex>` 工作进程负责处理经审查的网关暂挂）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系统交付过渡期间检查或恢复遗留的被动暂存栅栏（staging fence） |
| `omnitron service recover-installation` | 检查或恢复被中断的操作系统服务安装 |
| `omnitron service uninstall` | 停止受监管的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在监管该服务及其报告的状态 |

准备阶段默认将两个角色都指向所选的封装运行时。`--owner-runtime` 通过完整的 SHA-256 哈希选择另一个已安装且经过验证的属主。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审查的停机之后，使用相同的属主哈希、所选后端哈希和服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可以审查不同的已安装角色。保存的计划必须仍然属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境会被完整保留，包括当前 Shell 中不存在的密钥。无效的保存记录会拒绝准备操作。安装过程在运行时操作锁的保护下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺少 PID 并不足以认定为已停止。它不会自动停止服务、选择回退版本或升级旧属主的能力。仅更新后端时请使用 `backend upgrade` 并保留当前属主。

| 平台 | 作用域（`--scope user\|system`） | 写入的文件 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（master 节点的默认值） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下另加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下另加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下另加 `omnitron-owner.service`） |
| Linux | `system`（slave 节点的默认值） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下另加 `omnitron-owner.service`） |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 仍然保持原有的语义。优雅的 `omnitron down` 会以退出码 0 退出并保持停止状态；而发生崩溃或收到 `SIGKILL` 时会异常退出并被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装系统服务并不会剥夺你使用 `down` 的控制权。

在耦合模式下，进程管理器运行的是与 `omnitron up` 所派生的相同的 `daemon-entry.js`——即同一套守护进程代码路径对应两个启动器——并且该入口点持有单实例 PID 保护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 开始，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源码文件未发生更改，修复后的包安装也会重新解析。CLI 和 RPC 仅对已确认在线的应用报告成功；在重试之前，请检查失败或正在进行中的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备使用方工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并监听其变化；`--stack <name>` 启用对受监听本地应用的刷新；`--reuse-only <digest>` 复用已验证的构建而无需重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经审查的基础设施上启动已停止的本地工作树，并继续监听。添加 `--no-watch` 可仅执行单次运行。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 验证导入并显示当前活动的源码源。对于指定栈，会将其 SDK 输出和当前所有者代次与已记录的刷新回执进行比较。`--explain` 会对本地注册表元数据、检出修订版本/目录树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新版 macOS 回执会绑定 APFS 卷 UUID + inode）运行离线诊断，且无需联系所有者（`admission: "not-checked"`）。支持全局 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未更改的已接受注册表 SDK 上确认一次全新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的更改），而不影响其他栈。接受与仓库对象格式匹配的完整小写 SHA-1（40 位十六进制）或 SHA-256（64 位十六进制）使用方提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在使用方提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 与所有者核对已记录的 SDK 启动。省略 `--check` 可确认已获认可的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在使用方停止运行的情况下审查当前文件。`--review <digest>` 接受经审查的状态，并将此前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚产物恢复或准备经审查的冻结注册表 SDK 切换（验证完整的 SHA-1/SHA-256 使用方对象 ID；在没有先前 SDK 回执的首次切换中，可在 `plan.before.rollbackPatch` 下保留一个已提交的精确 `@omnitron-dev/prism` 补丁用于回滚；当检查固定了不同 pnpm 版本的同级本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 二进制文件的绝对路径） |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节内容和依赖绑定，无需重新构建或安装 |

每个命令都接受 `--project-dir <path>`。开发者选择仅在当前机器本地有效。监听器在 `sdk dev` 的前台运行；保存选择并不会创建后台监听器。请保持该命令运行，或在退出后恢复运行。

`recover` 要求存在已验证文件所有权的保留切换状态，且源码应用处于停止状态。指定 `--stack` 时，它还会检查所命名的本地栈。它会拒绝覆盖不相关的编辑，或在中断的构建或安装之前未记录所有权的输出。恢复操作仅还原字节内容和绑定；它不会重启应用，也不证明应用已准备就绪。在恢复工作之前，请先检查 `sdk status` 和经审查的栈状态。

从 Omnitron 0.4.9 开始，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器以及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前构建。源码或依赖项发生更改、构建不完整或检查点较旧时，都需要使用 `sdk dev` 重新构建；检查操作绝不会安装、构建或重启应用。

对于运行已确认注册表 SDK 安装的栈，`sdk status --stack` 还会验证由一系列已接受的 `local-sync` 运行时更新所产生的新应用代次（当已链接的 `registeredPath` 解析到其物理 `root`，且服务代次、所有者 ID、保留的停止 ID 和清单在 prepare、admit、restore 和 accept 阶段均匹配时，会使用 `runtime update prepare` 附加的只读 `registrySdk` 基线）。`registrySdk` 仅作为 `sdk status --stack` 的基线证据——它绝不会修改安装回执，也不会授权 SDK 选择、恢复、核对或迁移，且不能由已中止的计划、回滚、普通启停、`preservationRenewal` 或已更改的检出生成。在 SDK 保留期间，进度行最多每 2 秒（以及在 `verify` 阶段执行一次）报告一次已完成的常规文件数、符号链接数和逻辑 MiB 数。

SDK 监听使用 Xec Loader 进行文件系统监测。从 Omnitron 0.4.9 开始，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项更改是否需要构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不受支持或无边界的监听根目录会产生明确的错误。系统能够检测原子保存、合并变更，并在构建完成后处理构建期间所做的编辑。生成的输出和已安装的依赖项不会触发重建循环。取消操作会关闭监听器并等待当前活动的构建完成。
请参阅[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*是指包含多个命名栈的单个代码仓库。只需注册一次仓库；子目录配置会将栈贡献给该所有者。有关组合与安全合并的详细信息，请参阅[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一次仓库 |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源栈；可选参数 `--registration` 用于保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 将已导入的配置源恢复为独立注册项，而不重启应用 |
| `omnitron project topology`（可选项目、`--stack <name>`） | 已配置的依赖项和覆盖范围警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导程序并报告其基础设施要求 |

别名：`omnitron proj` 的功能与 `omnitron project` 相同。

## 栈管理 {#stack-management}

*栈*（stack）是项目中的命名环境（典型值：`dev`、`staging`、`prod`）。栈将部署与基础设施的作用域限定在项目应用的一个子集内。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的全部栈（可使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的应用名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看栈内各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 按栈、节点和应用显示最新的远程传输观测结果，包括其操作 ID 及任何发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前执行只读前置条件检查并列出计划变更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理员预览或确认[保留容器的观测状态](#revalidate-local)（`--checkout-restart` 用于兼容早于检出网关重启恢复功能的旧版本地后端）。应用会维持其原有的停止或运行状态。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在带有保留容器的运行中本地工作树栈上预览或确认[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后审查本地网关变更而不启动应用。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储拉取缺失的发布版本，检查目标准入条件并在本地或远程栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动栈。显式指定的发布版本将成为持久化的本地选择，后续启动将复用该版本。配合 `--infrastructure preserve` 使用时，`--add-application` / `--return-expansion` 可应用或撤销单应用扩展。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地栈并清除其发布版本选择。仅限发布版本的栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认停止的集群中的各节点上恢复保留的发布版本。部分成功或未确认的结果将以非零状态码退出。请在 `--json` 输出中检查每个节点。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器，同时保留卷。添加 `--keep-infrastructure` 可仅停止应用并保留容器及所有权。执行时请使用相同的模式与摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停机还会禁用自动应用恢复，并保留已选定的发布版本。后端或所有者重启时不会再次自动启动它；请显式使用 `stack start`。两种停止模式共享相同的权限、审查、执行屏障与逐节点回执。无法确认保留状态的旧版远程节点会阻塞准备阶段，而不会执行破坏性的回退操作。参见[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启后 {#revalidate-local}

如果相同的容器恢复健康但观测到的代际发生变化，管理员可以在运行中的后端上审查相关证据。这需要一个拥有自身基础设施的已注册本地栈、一个保留的分配记录以及现有的保留基础设施启动审批。

```bash
omnitron --json stack revalidate sample dev
```

请对比预览中的项目、栈、容器 ID 以及变更内容。在决定是否确认之前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 审批仍然匹配 | `unchanged` | 已保存的启动审批保持当前有效。 |
| 仅原生观测结果存在差异 | `renew` | Omnitron 使用该观测结果续期审批。 |
| 无法根据新证据复现先前的启动 | `separate-review-required` | 监控系统接收新的观测结果。已保存的启动审批保持不变。 |

如果启动本身需要单独审查，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要进行确认，请将准确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。这会再次检查容器。如果存在替换容器或所有者、配置、入口绑定发生变更，确认将被阻止。这两个步骤均不会启动应用、置备容器、选择发布版本或运行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在拥有独立所有权、处于运行状态且带有保留网关容器的本地工作树栈上，管理员可以审查并重载在两个不同的 40 位字符 Git 提交之间变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`），而无需停止应用或替换容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件均与 `--to` 匹配，校验四个只读网关挂载（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（当先前已确认的重载仅在等待监控对账时则为 `"adopt"`）以及一个 64 位字符的 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一条私有意图回执，发送一次 `HUP` 信号，等待同一主进程下的替代工作进程就绪，并且仅当 `launch` 为 `renew` 时才续期已保存的启动审批。如果在确认期间丢失 RPC 确认响应，CLI 将以非零状态码退出并报告 `outcome: "unknown"`，且不会自动重试；在采取进一步操作前，请再次检查栈状态并重新预览。

对于已停用的本地栈，请将 `--retained-stop <uuid>` 与当前已完成的 `--keep-infrastructure` 停止记录配合使用（在没有运行活跃基础设施监控器的冷网关停止场景下，`stack stop --keep-infrastructure --dry-run` 会设置 `coldGateway: true`，此时需要独立清点确认以及显式的 `--review <digest>`，并会记录 `retainedGatewaySha256`）。`--revalidate` 与 `--retained-stop` 互斥，且 `--retained-stop` 必须为小写 v4 UUID。请核对每一个保留容器的 ID、启动时间以及 Lua 哈希值。添加 `--review <digest>` 时须保持相同的提交与停止 UUID。预览与确认均会报告 `savedStart: null` 与 `launch: "separate-review-required"`。应用将继续保持停止状态。网关回执并不授权执行 SDK、备份或数据库迁移操作。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留启动计划：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审查的停止操作之后，使用返回的摘要执行该次精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入条件与原生基础设施证据。它会跳过置备、初始化设置、迁移、静态资源上传和环境置备；若存在不匹配，启动将被拒绝。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审查。

`stack stop --keep-infrastructure` 会持久化地选择保留策略。普通的启动或自动启动无法静默将其替换为对账操作。显式指定 `--infrastructure reconcile` 是一项需单独审查的置备、初始化设置与迁移操作。职责边界请参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告也会显示在 Console 的 **Stacks → Diagnose**（栈 → 诊断）中。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能包含计划中的创建/下载操作）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查成功并不保证数据库迁移或应用启动一定成功。该检查不会执行任何置备或迁移操作。

本地 Docker 检查包括声明的容器所有权、规格变更、健康状态、镜像与命名卷的可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查仍会显式标记为不完整；`infra inspect` 与 `node check` 可提供补充证据。项目配置采用守护进程已加载的配置；编辑项目配置文件后请重新加载配置。

### 将已停止的栈迁移到已审查的节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的构建机器上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取针对该发布版本和接收节点的公共主机配置与单元摘要。 |
| `omnitron host-config attest <profile>` 与 `omnitron host-config receive <ticket>` | 对已安装的私有配置进行鉴证，并授权在 Linux 接收节点上进行短时效的被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收节点的凭据安装经过审查的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审查已停止栈的发布版本与接收节点。将返回的摘要传递给 `--review` 即可记录该放置方案（确认后使用 `stack confirm-start --journal-run <ids...>` 启动）。 |

放置决策用于确定目标位置。启动后请验证运行时健康状态与应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用程序的源码监听。使用 `omnitron watch status <app>` 检查其注册状态（存在时会打印 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，使用 `omnitron watch resume <app> <receipt>` 恢复该注册以监听后续变更。

这些命令接受 `[app]` 参数。如果未指定应用，它们将作用于**所有**受管应用。

`start`、`stop` 和 `restart` 仅输出文本格式，并在启动操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需以结构化方式查看操作后的应用状态，请使用 `omnitron list --json`。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定应用。集群范围的启动还可以启动已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止所选应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止后启动 |
| `omnitron reload [app]` | 按顺序重载指定 bootstrap 应用的受监管子进程，在首次子进程失败、标识变更或 30 秒健康检查超时时停止。经典应用则会重启。当前的批量命令会触发完整重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限制在单个进程组内。已存在的应用会使用其已注册的启动定义，即使在项目重载之后也是如此。如果两个堆栈共用了同一个短名称，操作员必须选择完整名称。当缺少已注册的句柄时，start 和 restart 会接受来自匹配项目和堆栈的声明。如果指定应用的启动无法连接到守护进程，命令将报错退出。使用 `omnitron up` 启动守护进程时也可以同时启动其配置的堆栈。使用 `omnitron stop all` 可针对所有受管应用执行操作。这些操作都需要守护进程处于可响应状态。在收到守护进程不可用消息或连接断开后，请务必使用 `omnitron list --json` 确认实际观察到的应用状态，而不要盲目重试。使用 `omnitron down` 可显式关闭守护进程。

指定名称的 `stop` 仅控制当前进程组；它**不会**在已启用的堆栈中持久化应用排除项。后续的堆栈启动或开机恢复仍可能再次启动该应用。不要将停止成功的回执当作端口或工作负载标识可供替换实例使用的保证。`stack stop` 记录的是针对**整个堆栈**的持久意图；当同堆栈的其他应用保持活动状态时，它不能用来替代单独排除某一个应用。[作用域所有者契约](./backend-handoff.md#owner-compatibility)提供了底层的隔离防护，但公开的单应用生命周期尚未暴露该保障。

## 信息查询 {#information}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 每个应用占一行，随后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、主节点、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态系统配置 |
| `omnitron init [--force]` | 在当前目录写入入门配置。覆盖现有配置需要确认或显式指定 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用和堆栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要指定 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 和 `--service` 可为新的[项目入门模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请参阅[注册指南](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中两列传递了单一数字无法表达的信息。

进程池条目（即声明了 `instances > 1` 的条目）会运行多个进程，而该行仅打印其中一个进程的 PID，因此它同时还会打印当前的活跃工作进程数：`transform (worker) ×2`。当该数量与拓扑声明发生偏差时，会以黄色显示为 `×1/2`；`doctor` 也会将同样的偏差报告为一项检查发现。

当没有任何组件统计该行的重启次数时，`RST` 显示为 `-` 而非 `0`。监管器（supervisor）会为每个子进程维护重启计数，而进程池本身并不是监管器的子进程，因此对于进程池行而言，如实体现就是未追踪该数据。如果显示 `0`，会让“从未重启”和“未统计”看起来毫无区别。

`UPTIME` 显示的是该行所打印 PID 对应进程的运行时长，而不是整个应用的运行时长。在一个已运行一周的应用下，一小时前重启过的子进程会显示为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与控制台 **System** 相同的有界采集器。指定节点会通过经过身份验证的网格网络进行查询。JSON 输出包含目标、采集耗时、完整性以及完整快照。可通过 `snapshot.unanswered` 检查各个采集器的失败情况。退出码 1 表示读数不可用、已过期或仅部分可用，或者主机时钟超前过多。JSON 中仍会包含所有成功的测量结果。

堆栈启动同样会在 JSON 中暴露其结果。`outcome: "confirmed"` 要求堆栈处于运行状态、所有报告的应用均在线，且没有缺失的基础设施或节点。部分响应会包含受影响的资源并设置退出码 1。传输超时会使结果处于未确认状态。在重复请求前，请先检查堆栈和部署历史记录。

## 监控 {#monitoring}

常驻模式使用独立的所有者（owner）和后端守护者（guardian）服务。有关准备步骤、崩溃恢复、系统作用域以及所有者故障边界的详情，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时查看日志末尾输出。省略 `[app]` 则读取守护进程自身的日志。

| 选项 | 作用 |
| ------ | ------ |
| `-f, --follow` | 流式输出新日志条目 |
| `-n, --lines <N>` | 显示最近 N 条记录（默认 `50`） |
| `-l, --level <lvl>` | 指定 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低严重级别。使用 `unknown` 或应用自定义级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--status` | 显示本地采集、持久化队列和数据库提交状态 |
| `--node <name-or-id>` | 从指定的已注册远程节点读取复制记录；绝不会回退到本地文件 |

在生产环境诊断中，请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 通过注册表解析节点名称或唯一 ID 前缀，并使用与控制台相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 表示针对本机查询。JSON 输出会记录日志来源和节点信息；空结果并不能证明没有发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表板，实时显示每个进程的状态、CPU、RSS 内存以及重启次数。按 `q` 退出；不接受 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成的守护进程与应用综合健康报告。省略 `[app]` 可获取完整的守护进程摘要；支持 `--json`，当整体状态为降级（degraded）或不健康（unhealthy）时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器以及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置文件检查聚合等待事件、表计数器、全库 `databaseBytes`、关系表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小/扫描次数 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或控制台中分别重置指标和运行日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可以使用 `--dry-run`（默认行为）预览所选历史数据的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要小写 v4 UUID，且不能相互组合使用，也不能与 `--dry-run` 同时使用；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数都会被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库（`public.metrics_samples` 和/或 `public.logs`）中所有应用的对应历史数据，包括已同步的副本。审计记录、同步回执、日志文件、备份以及远程数据库将保持完好。重置后仍可能会出现已入队或新产生的条目。

请在两分钟内于同一会话和相同作用域下使用 `--review <uuid>` 进行一次确认。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时应使用相同作用域通过 `--receipt <uuid>` 检查结果，而不要重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状况、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应不能覆盖失败的应用检查项。未指定应用名称时，将包含所有本地应用及已声明的堆栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查项处于降级或不健康状态时，人类可读模式和 JSON 模式都会以状态码 1 退出；JSON 输出会保留各个检查项及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，以发现尚未纳入注册表追踪的 Omnitron 受管进程和容器。在纳管现有集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整正在运行的 bootstrap 应用中某个已声明进程池的大小。进程名称为必填项；经典应用和单例进程无法调整大小。实例数量必须为正安全整数。固定进程池接受从 1 到其配置的 `maxInstances`（未配置最大值时为声明的实例数）。自动进程池保留其声明的初始大小作为最小值，并使用其配置的最大值（未配置时为初始大小的四倍）。

此操作仅在重启前改变运行时成员数量，不会重写应用配置；重启后会恢复为声明的大小，且自动扩缩容仍保持启用状态。结果会报告所选进程池的实际观察数量。对于代理程序，`omnitron --json scale <app> <count> --process <name>` 会返回请求详情、观察结果以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请在重试前先检查该进程池的状态。

所有者必须通告支持 `processPoolResize@1`。旧版本的所有者会拒绝该请求且不会更改应用。仅更新后端并不会为正在运行的所有者添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境进行一次全面扫描，报告发现的问题、用于识别问题的证据以及修复命令。

它直接读取数据库，而不是通过守护进程读取，因为即便守护进程的 schema 已经缺失，它仍然可以正常响应 RPC。

**检查范围。** 每条诊断结果的 `id` 都以其所属区域开头，因此下表与输出中使用的列表一致：

| 区域 | 检查内容 |
| ---- | ---------------- |
| `daemon` | 是否响应、响应速度、是否近期重启过，以及是否正在聚合指标 |
| `app` | 托管应用及其子进程，以及它们声明的端口与实际响应端口是否一致 |
| `disk` | 实例文件系统上的可用空间以及 Linux RAID 或 NVMe 健康状况。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其原生探针新鲜度（`infra.health-probe`）、存储/MinIO 容量余量（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、已发布端口，以及脱离技术栈的容器 |
| `db` | 可达性、守护进程所需的表、待执行的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小/膨胀情况（包括最早行留存时间以及预览 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的指引） |
| `build` | 源码新于其构建输出、从未构建过的源码，以及守护进程版本旧于其正在运行的构建 |
| `webapp` | 控制台是否正在提供服务，以及其代理能否连通守护进程 |
| `logs` | 某条消息主导当日错误；虽无单条消息主导但重复消息占主导；日志行被重复存储；某个操作被无限制重试 |
| `alerts` | 表达式永远无法触发的已启用告警规则 |
| `metrics` | 是否有任何 CPU 或内存读数到达 |
| `project` | 每个已注册项目的配置，直接从文件而非守护进程读取 |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本主机外部访问 |
| `doctor` | 自身执行失败的检查项，确保任何检查盲区都不会被静默忽略 |

| 选项 | 效果 |
| ------ | ------ |
| `--json` | 机器可读输出（见下文） |
| `--volumes-only` | 按需检查已挂载卷（按套接字指纹、设备和文件系统 ID 分组，检测 `capacityVaries`） |
| `--compare-volumes <file>` | 将当前已挂载卷的观测结果与已保存的 `--volumes-only` JSON 快照进行比较 |

当任何诊断结果的严重级别为 `error` 时，退出码为 `1`，因此它可用作 CI 门禁。

**“未发现问题”的含义。** 无法运行的检查项会与已运行且未发现问题的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

无法访问的数据库会导致五项检查无法运行，而无响应的守护进程会导致七项检查无法运行。如果没有这一部分，静默遗漏与一切正常的输出结果看起来将完全相同，从而把运维人员引向截然相反的判断方向。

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

`ok` 表示“未发现任何问题”；`complete` 表示“所有检查项都已执行”。只读取 `ok` 的门禁无法区分健康的安装环境与未经检查的安装环境。

每条诊断结果都带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会标明该检查原本会报告的 id；如果某项检查会报告多个 id，则以 `prefix.*` 表示。

`project.config-unloadable` 值得在遇到之前就有所了解：当配置无法加载时，守护进程会拒绝启动，而不是以空应用列表启动；因此这项诊断结果等价于你在该项目目录中执行 `omnitron up` 失败时会看到的提示。该检查直接读取文件而不是询问守护进程，因为持有数小时前已加载配置的守护进程，无法得知文件此后是否被修改过。

### `omnitron storage roots` {#omnitron-storage-roots}

预览或保存实例本地文件系统标识（`device` + `inode`），用于可选的控制器存储批量预留（可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设初始值）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

添加 `--native` 可直接针对原生本地主机执行。在配置了虚拟根路径的托管主守护进程上，这些根路径还会激活[控制器指标预留保护](./observability.md#virtual-host-reserve-protection)。参见[存储根路径与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存分布和待处理请求。

| 选项 | 效果 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖图，而非内存/服务信息 |
| `--format <mermaid|dot|json>` | 图形格式（默认为 `mermaid`） |
| `--focus <token>` | 将依赖图限定为单个令牌及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认为 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在托管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

参数如果看起来像 JSON 则按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用的解析后环境变量（已合并项目、技术栈及单应用覆写配置），默认会对密钥值进行脱敏。支持 `--json`。

| 选项 | 效果 |
| --- | --- |
| `--reveal` | 以明文显示密钥值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计日志中记录条目） |

## 远程守护进程 {#remote-daemons}

对本地节点和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 取消注册 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias\|uuid> [--health]` | 按别名或精确的已注册节点 UUID 检查正在运行的角色、所有者观测状态及应用进程（传入 `--health` 可包含带有边界化失败代码的当前守护进程/应用健康状态） |

## 节点群操作 {#fleet-operations}

跨所有远程节点（及本地守护进程）进行聚合操作。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个节点群的状态 |
| `omnitron fleet health` | 查看整个节点群的健康状况 |
| `omnitron fleet metrics` | 查看整个节点群的聚合指标 |
| `omnitron fleet list` | 列出节点群成员及其心跳新鲜度和活跃的放置冻结修订版本 |
| `omnitron fleet drain <member-id> [--apply]` | 预览（默认）或对精确端点放置冻结；正在运行的进程保持运行 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 当成员具有新鲜心跳（`<= 30s`）且修订版本匹配时，预览或清除放置冻结 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 预览或清除离线成员上的放置冻结，并将其标记为离线（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 根据固定的请求字节和回执字节验证先前发布的本地静态资源池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作负载的情况下观测直接 Linux 系统转换 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驱动或检查 Linux 系统转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要来自主机已接受的 `runtime update status --journal` 回执摘要的 `--review <sha256>`，以在未尝试的 schema-5 计划上核对独立完成的直接安装 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或检查经过审阅的 Linux 用户管理器操作归档，但不激活它 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 观测已注册的 Linux 用户管理器并返回供单独审批的计划 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 将经过审阅的用户管理器计划投递给其已注册的接收方，但不应用它 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 仅执行一次（`execute`）或观测（`observe`）确切的已审批用户管理器命令 |

对于已注册的 Linux 系统，请遵循[投递与转换](./cluster.md#linux-system-delivery)。关于应用资源，请参见[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（主节点选举） {#cluster-leader-election}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron cluster status` | 已确认的权威状态、原因、租约新鲜度、纪元以及按接收方隔离的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份主动释放当前租约 |

集群操作要求在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过隐藏终端输入或标准输入存储密钥 |
| `omnitron secret set <key> --stdin` | 供自动化使用的显式标准输入方式 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从单个密钥库 JSON 密钥 `{ "user", "password" }` 原子性地物化或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` 目录内的 `0600` 文件），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到所选的活跃本地控制器，执行一次密钥库读取，校验 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）和可打印 ASCII 凭据令牌（拒绝 `user` 中包含 `"`、`#`、`\` 和 `:`），通过权限为 `0700` 的 `.{name}.pending` 暂存目录对并发写入进行串行化，对文件及其父目录执行 `fsync`，再以原子重命名的方式将 `health.netrc` 替换到位。它会拒绝符号链接、硬链接、未受管文件、错误的权限模式/UID 或大小 > 4096 字节的文件；如果写入过程中断，残留的 `.{name}.pending` 会阻止新的同步，直到运维人员确认进程已退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不要直接绑定该文件。

守护进程在其 SQLite 状态存储中保存加密信封；先前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程独占密钥库的写入权。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略值参数即可在终端中进行无回显输入，或通过标准输入从安全来源传入。输入上限为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及位置参数与 `--stdin` 来源冲突的情况都会被拒绝。位置参数传值目前仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会暴露这些值。`secret get` 会按设计意图打印明文值；仅在确实需要该输出时才使用它。

请在项目配置中保留引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制可以限制哪些应用能够接收该密钥值。切勿将凭据放入源文件、前端构建包或命令参数中。静态加密并不能免除保护密钥库口令、状态备份以及主机账户的必要。

远程部署会通过 Xec 的 SSH 标准输入通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令参数中。现有的部署租约仍会对这些操作进行隔离防护。节点配置会物化到私有文件（0600）中，以便应用能够独立于控制器进行重启；该主机的管理员可以读取这些文件。迁移输出会经过通用诊断脱敏器处理，但应用自身仍必须避免直接打印密钥值。失败或中断的迁移不会自动重试：请在决定是否重新运行之前先检查其台账。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（对照 `OMNITRON_DEPLOYMENT_TARGET` 进行校验——参见[校验部署回执](./releases.md#deployment-target)），或执行原生的经审阅不可变发布替换：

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

你也可以直接通过 `omnitron stack start <project> <stack> --release <id>` 部署或回滚已构建的发布版本。回退到之前的发布版本同样使用该经审阅工作流并指定之前的 ID。对于本地技术栈，参见[固定本地技术栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 为保留的拒绝命令：它们会以非零状态码退出且不更改任何应用，因为其原有的按应用路径既无法安装指定版本，也无法恢复早期的构建产物。对应的 RPC 变更同样会在修改数据库或进程之前拒绝请求。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

仅构建应用产物，不进行分发或启动。如需构建包含源码提交、清单和门禁的发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示本机上所有 Tor 容器的 Tor 隐藏服务 onion 地址，或按单个 `[project]` 和 `[stack]` 进行筛选。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理按各应用的 `omnitronConfig.infrastructure` 配置预置的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 效果 |
| ---- | ---- |
| `omnitron infra up` | 预置并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的技术栈并显示其本地容器或远程各节点的观测状态。[读取清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看单个或所有基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地技术栈的 PostgreSQL Shell 或单次执行 SQL。该命令会返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地技术栈的 Redis Shell 或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的技术栈所有者（`OmnitronProject`）审阅（`--dry-run`）、执行（使用 `--keep-infrastructure` 停止应用后通过 `--review` + `--request-id` 执行）或检查（`--status`）迁移；对于带有按程序账本的已准备本地发布版本迁移，可添加 `--release <id> --ledger <file>`。在独立生态中未指定 `--stack` 时，按依赖顺序运行工作区 `pnpm run migrate` 脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重建所拥有的容器。 |

直接的基础设施变更操作需要独立安装环境。对于声明了命名技术栈的项目，请使用项目与技术栈生命周期来预置或移除容器。已纳管节点需要通过集群生命周期协议获得准入许可。直接容器操作在移除前会校验所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron pipeline check <file>` | 离线验证 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 检查单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在不覆盖并发编辑的情况下替换其经审阅修订版本 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化稳定的经审阅请求但不执行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并单次启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从经审阅的检查点继续执行，不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执但不分派新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 检查步骤、尝试次数、状态、保留的输出以及可选的 Shell 回执校验 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据传递，而非源码替换。失败、已取消和被中断的运行会产生非零的状态命令退出码。有关定义、限制及恢复行为，请参见[Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库，或者在未指定参数时备份本地置备的所有栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的 Onion 身份密钥 |
| `omnitron backup full` | 遍历此主机上的栈数据库、声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的源位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（全部）数据库或 `full`（完整）轮次配置定时备份 |
| `omnitron backup schedules` | 显示已配置的调度计划、其最近一次结果以及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除调度计划 |

要将某个本地数据库从定期的 `all` 或 `full` 轮次中排除，请在拥有其调度计划的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标识仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每个轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

对资源执行备份时，请显式指定项目和栈。在应用写入方停止期间保留的基础设施仍可寻址。守护进程会验证容器归属权并使用其不可变 ID。归档索引会记录项目、栈和存储桶；当源位置不可用时，恢复操作会直接拒绝执行，而不会选择其他栈。不含源元数据的旧版归档要求本地必须恰好存在一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复备份需要管理员权限。CLI 与 Console 客户端共用 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标，包括未声明的存储桶清单以及失败情况。它涵盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈所声明的 `buckets`。显式的制品捕获可以指定同一已置备服务上的其他存储桶。

对象内容通过共享备份流水线以有界并发方式进行流式传输。每次操作都拥有私有的凭据目录；凭据不会出现在主机命令参数中。只有在传输和归档校验完成后，快照才会发布。复制期间清单发生变化、存在不受支持的对象名称，或在可移植文件系统上发生名称冲突，都会导致显式失败。

这些对象归档仅保留当前字节内容，不保留 S3 版本历史、策略、对象元数据或标签。`full` 轮次并非跨服务的原子快照；当需要应用层一致性时，请先静默写入方。恢复操作会覆盖已归档的键，保持其他键不变，并要求目标存储桶已存在。如果恢复过程被中断，请先协调目标位置，再恢复写入方运行。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一的截止时间。默认的数据库传输预算为每次转储或恢复 30 分钟。请按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在每个守护进程上进行配置。目标文件采用独占方式创建，绝不会覆盖已有文件。在确认发布成功之前，文件内容及其所在目录都会完成同步。如果无法确认发布或索引是否成功，完整的目标文件将被保留，且错误信息会指明该文件名及不确定状态。在重试操作之前，请先检查该路径和备份索引。

仅当 SQLite 索引持久确认了相同的身份标识与元数据后，历史 `.meta.json` 记录才会被移除。如果发生数据库错误、记录冲突或文件移除失败，源文件将被保留以便后续重试。这仅用于保护索引本身，并不验证归档能否成功恢复其应用数据。

请求失败、部分捕获以及空的捕获轮次均会返回非零的 CLI 退出状态码。恢复和调度变更操作需要明确确认。读取类命令能够区分诊断数据缺失与索引为空的情况，并且即使不存在任何备份或调度计划，仍会显示未被覆盖的栈。此前失败的定时轮次在原本成功的状态查询中仍会保留为一条警告。

`omnitron backup schedules` 除了报告调度计划及上次运行结果外，还会报告生效的数据库传输预算和 `databaseFreshness`（`source: 'postgres-index'`，将已盘点的本地 PostgreSQL 数据库划分为 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 和 `inventoryIncomplete`，这些信息也同样包含在 `omnitron backup list` 中）；`--json` 会返回相同的诊断数据。超时用尽预算属于操作失败，绝不会算作成功的部分备份。PostgreSQL 恢复会忽略个人 `psql` 启动文件，并在遇到第一条 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已经应用到目标上的语句：恢复过程并非单个事务。请保持写入方处于停止状态，并检查目标位置，然后再决定是重新恢复还是采用其他方式还原。

本地 Docker 客户端退出并不代表容器内的命令已经停止。流水线会报告未完成的清理工作，而不是宣称进程已终止。数据库预算适用于该守护进程上的每一次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档各自拥有独立的限制。目前尚未实现按数据库覆盖配置以及经过验证的容器内 exec 终止机制。

### 检查并协调单次操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们与控制器使用相同的回执，不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份与恢复尝试。传入完整的 UUID 时，它会读取该次尝试的详细信息，包括其终态历史记录。检查操作为只读。取消和协调操作需要管理员权限，并必须提供所检查到的精确修订版本。过时的修订版本会直接失败，而不会自动获取新版本并重试该操作。

`reconcile` 会观察同一次执行，绝不会重复执行转储或恢复。`cancel` 会请求执行所有者停止该次尝试，并等待其在有限时间内的确认。成功的协调可能会返回一个**失败**的备份结果：这意味着已确认其执行停止，而非创建了归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用声明。这两个命令都不会提升不完整的归档，也不会在容器创建未被确认时捏造容器 ID。

在使用 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已经结束；`unknown` 回执表示截止时间已过，执行仍需协调。操作 UUID 会将该回执与守护进程诊断信息（包含传输阶段和归档字节数）关联起来。在更早的构建版本中，若回执仅报告 `BACKUP_FAILED`，请查找对应的定时轮次或守护进程错误日志。

### 审核未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 在不断言旧备份已成功、失败或停止的情况下允许执行新的备份：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份验证的操作者、原因、时间戳以及已审核的修订版本。其状态仍保持为 `unknown`，不存在完成证据或经认证的归档。现有归档及未清理的暂存文件保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以认领该数据库，但在原生协调确认旧的执行已停止或不存在之前，针对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍持有该次尝试的所有权或正在准备运行时交接时，它会拒绝审核。`backup operations` 会继续显示已审核的未知状态尝试。

退出状态码为零仅确认审核已提交。若响应被中断，请检查原始回执，而不要使用更新的修订版本重复提交该决定。取消与协调操作仍各自保留其独立的结果检查。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求通过正常生命周期停止所有托管服务、提供所记录所有者的干净关闭与原生进程证据，以及选用支持备份审核的运行时。该命令本身**不会**停止服务。走此路径前请提前准备好维护窗口与回滚方案；在支持该能力的控制器上，常规的在线命令无需停机。

一旦记录了审核，运行时选择、后端替换和恢复操作都会拒绝无法保留其历史记录与恢复限制的控制器。即使应用发布版本或执行所有者回退到先前版本，回滚也必须保留兼容的后端。这是一项准入决策，而不是对缺失执行回执的修复。

调度计划会在守护进程重启后保留；在守护进程停机期间它们不会运行。正在进行的捕获、恢复和定时保留操作会阻塞后端交接。交接准备阶段会暂停调度准入，而中止的交接会重新启用已持久化的调度计划。

Omnitron 0.4.9 还会对显式的 `OmnitronBackups.deleteBackup` 操作进行隔离保护。归档移除是异步进行的，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复和删除操作会串行执行；彼此独立的归档之间仍保持独立。只有在相关文件和索引条目均已移除后，删除操作才会被确认完成。如果失败，请在重试前先检查报告的 ID：文件可能已经不存在，而索引中仍保留着未完成的清理状态。列出操作绝不会隐式完成此类删除。

## Kubernetes {#kubernetes}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册用于集群运维和远程部署的物理机 / 虚拟机。与 `remote daemons` 不同——节点是 SSH 目标，其上可能运行也可能未运行守护进程。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron node list`（别名 `ls`） | 已注册的节点及最近一次观测到的连通状态。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（参见下方参数标志） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（若省略则检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从一个已注册的 worker 排队并验证[标记的测试事件](./observability.md#alert-drill)。需要管理员权限。 |

使用 `omnitron --json node list` 进行集群自动化。每个节点都包含其完整 ID、端点、运行时、标签以及最近一次状态。状态为 null 表示控制器尚无观测记录。该命令同样适用于旧版控制器。

解析原始节点检查结果的浏览器和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每次观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密的私钥。读取或编辑节点时，内联密钥会显示 **保留已存储的密钥**。更改节点的主机、端口或 SSH 账户时，需要显式选择凭据。现有的内联密钥会在启动期间迁移至保管库。如果保管库不可用，系统会保留原始凭据以便恢复，且控制器会上报待迁移状态。

除非提供 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、数值和标准化标签，将源端保留的样本与 PostgreSQL 进行比对。匹配的样本会被复用；缺失的样本会通过 Titan 的持久存储事务进行恢复。源端仅在该事务提交后才接受凭证。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，可接受 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源行以及一个 `continuation` 对象。可使用 `--after`、`--through` 和 `--epoch` 从其中的 `after`、`through` 和 `epoch` 继续。确认失败后，使用相同的游标重试即可。重复执行已完成的修复不会产生新样本。

源端必须支持对账协议。没有未验证条目的旧版节点会以空操作响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经过审核的维护 worker；该命令不会静默执行 SSH 代码。参见[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 参数标志 {#omnitron-node-add-flags}

| 参数标志 | 必填 | 默认值 |
| -------- | ---- | ------ |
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

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码提示符：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不更改节点。管道输入会读取至 EOF；末尾的一个 LF/CRLF 会被移除，同时保留空格。输入上限为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在 `node update` 中，除非通过 `--ssh-auth` 显式更改，否则密钥归属于节点已注册的认证方式。因此，现有的密钥认证节点在接收密钥口令时无需重复指定 `--ssh-auth key`。

## Webapp（控制台 UI） {#webapp-console-ui}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自启动；`-f, --force` 显式替换归属当前实例的容器 |
| `omnitron webapp stop` | 停止当前实例的 Console 并禁用自启动 |
| `omnitron webapp status` | 读取容器状态及公开访问地址 |
| `omnitron webapp open` | 打开 Console，必要时临时启动而不改变自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供统一的 Console 生命周期。`start` 使用当前提供服务的守护进程的本地管理员套接字及其配置的端口和发布策略。`status` 和 `stop` 独立检查 Docker，因此后端故障不会阻止停止其 Console。处于活动状态且已审核的运行时更新会锁定 Console 变更，直到其回执达到终态。这些本地生命周期操作使用原生的 macOS/Linux 锁机制。

这五个命令均支持全局 `--json` 参数。构建输出包含 `distPath` 和 `durationMs`；构建器的子进程输出会被捕获。`start` 会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；`stop` 会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。`open` 会等待系统浏览器启动器，并报告 `browserOpened` 以及是否先行启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败，可能已造成部分变更）以及 `"applied"`（Console 操作已完成，但后续步骤如打开系统浏览器失败）。`applied` 结果不会回滚。重试前请先检查 `omnitron --json webapp status`。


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
| `1`  | 一般性失败（守护进程不可达、授权/RPC 错误、配置错误、门禁检查失败或阻塞项） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配、`cluster status` 中 `OmnitronCluster` 不可用，或 `stack diagnose` / `release status` 证据不完整 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这足以驱动任何 CI 或智能体流水线。

## 使用技巧 {#tips}

- **`omnitron --json status | jq ...`** —— 通过管道传给 jq 进行任意可脚本化的检查。
- **`omnitron logs my-app -f --grep error`** —— 针对高频关键字模式缩小实时日志跟踪范围。
- **`omnitron exec my-app users findById '"u_42"'`** —— 注意参数需要用引号包裹的 JSON 字符串。
- **在 `up` 之前先执行 `omnitron status`** —— 检查当前已运行的服务可防止意外重复启动。
- **`omnitron --json`** 用于智能体工作流 —— 切勿解析带样式的输出；该输出格式并不稳定。

## 发布 {#releases}

`omnitron release` 基于项目和运行时提交构建并验证产物。有关构建、认证、产物库传输及保留命令，请参见[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 查看当前技术栈状态、节点可达性、应用数量及其最近一次记录的部署。`--json` 包含相同的证据信息。退出码 `2` 表示结果不完整，包括未上报当前发布标识；不得将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器产物及审计历史，而非声称这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个技术栈保留的归档文件、引导程序及上报的框架构建进行显式的只读检查。它不会重启应用，也不会更改其启动证据。归档文件的 SHA-256 和字节数用于标识每个匹配的目录发布版本；任何修改、模糊匹配以及不可用的节点后端均会保持可见。JSON 输出将这些结果保存在 `installed` 字段中，与已验证的启动回执和审计历史分开存放。匹配的引导程序仅代表部分检查，不能证明所有已安装或已加载的代码均一致。该操作对查看者角色开放，并受节点、归档文件及时间上限的约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程堆栈上运行项目的账户工具。`--username` 用于创建账户并将生成的密码存储在保险库中；`--show` 和 `--census` 用于检查账户。`--remove` 需要指定账户 ID。项目负责提供其角色模型和工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置有时限的锁；`off` 释放锁。针对经过审阅的用户对维护操作 `review`、`hold`、`verify` 和 `release`，需结合 `--json` 传入 `--user-hold <hex>`（此时禁止使用 `--minutes`）。 |
| `omnitron remote restart <alias> <app>` | 重启已注册远程守护进程上的指定应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入已封装的 Linux 构建。相同的导入会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并启动资格验证。`--stage` 分发匹配的目录构建。`--apply` 在每个节点通过资格验证后提交计划。`--wait` 跟踪资格验证或激活过程。使用 `--request-id <uuid>` 实现幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动经过审阅的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划（包括 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每台服务器的结果。使用 `--wait` 进行持续跟踪。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核对不确定的结果（针对更新的已封装提交进行核对时使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | 已登记的 Linux 系统交付、接收端准入及被动阶段栅栏恢复命令。请参阅 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 用户管理器对交付、计划绑定与一次性常驻交接命令。请参阅 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨发布版本保留不可变静态资产池。请参阅[不可变静态资产池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用于对遗留基础设施绑定进行双向 Ed25519 + X25519 审批的本地 Unix 套接字托管人工作流。请参阅[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 与适配器就绪状态。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。请参阅 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。存在未提交更改的工作树需要传入 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保险库密钥且不打印其值。`--bytes` 接受 16–1024，默认为 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保险库键之间复制值且不打印它。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成成对的 RPC 密码和 bitcoind 认证值。需要指定 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 检查远程主机服务而不做任何更改。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。凭据配置键会被拒绝。 |
| `omnitron audit` | 按最新优先的顺序列出控制平面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行筛选。使用 `--before-id <entry-id>` 继续分页；切勿同时组合这两个游标选项。`--limit` 接受 1–500，默认为 50。 |

账户清理模式由项目的工具提供：`--leftovers` 执行清查，`--leftovers rehearse` 在回滚事务中预览移除操作，而 `--leftovers apply` 请求提交移除操作。在应用清理前，请先检查清查结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示它们的 ID、修订版本和资源。已完成的归档仍然可用。已结束的尝试无需取消；变更后的或新的活跃尝试需要重新审阅。自动回滚无权取消在规划之后启动的备份。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据回执恢复捆绑包激活。请使用相关操作生成的回执；恢复既不是全新发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用堆栈管理主机所有的入口。由清单驱动的操作使用 `expectedGeneration` 进行比较并交换（compare-and-swap）检查，因此过时的计划无法覆盖更新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理设置
- `omnitron --json infra ingress status` — 读取已配置代次与已观测代次、`ownerRevisions` 及 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存与真实 `nginx -t` 校验（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布与回环确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚一个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入之前，回滚序列为 1 的初始遗留源站接管交接
- `omnitron --json infra ingress recover` — 协调中断的发布或接管日志

有关清单架构和接管前提条件，请参阅[主机所有的公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控维护窗口，请保留所有者的域名、TLS 和预留端口，并为每条路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证并应用。HTTPS 会返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者保持其路由不变。请保留上一代次和维护所有者修订版本，以便后续执行 `infra ingress restore`。仅在私有就绪检查通过后再开放流量。恢复入口仅更改路由，不会影响应用进程或数据。维护状态在守护进程重启后仍会持续，直到显式执行发布或恢复操作为止。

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

有关密码输入、账户分页和原子角色变更，请参阅 [Console 访问](./access.md)。有关独立验证的主机指纹固定（host pins）、会话所有权和 `Ctrl+]` 断开连接，请参阅 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对经过审阅的登记信息进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名登记文件。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自正在运行的守护进程的有效 RPC 权限 |
| `omnitron access users` | 带继续游标的安全账户目录 |
| `omnitron access create` | 创建一个账户，密码从隐藏提示符或标准输入读取 |
| `omnitron access role` | 比较并交换角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 shell |
| `omnitron terminal list` | 列出此调用方拥有的会话 |
| `omnitron terminal close` | 关闭所拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检变更使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 显式选择归档文件或恢复后的文件夹；`archive-formats --node <source> --to-node <destination>` 用于探测节点对。有关标志、示例、所有权、限制和恢复，请参阅[文件工作区](./files.md)。

堆栈停止/状态的 JSON 输出包含带有逐节点确认信息的持久化 `stopOperation`。丢失的回复视为未确认，CLI 将以失败状态退出，直到每个必需节点都确认停止为止。有关重试、现有分配绑定和升级前提条件，请参阅[已确认的堆栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的职责说明
- [守护进程](./daemon.md) — `up` / `down` 的实际行为
- [服务参考](./services-reference.md) — 每个 CLI 命令所面向的 RPC 接口
- [Console](./console.md) — 对应的图形界面
