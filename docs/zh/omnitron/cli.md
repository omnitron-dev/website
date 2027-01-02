---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、检查审核授权的内容，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一可执行文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移无需运行守护进程即可执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本支持的选项。本页面对应 [API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布软件包更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

先从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 需要了解的信息 | 查看位置 |
| --- | --- |
| 是哪份代码发出的请求？ | 即使对于远程请求，CLI 版本也属于正在执行该命令的机器。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包与 Git 提交。backend 交接可能会使其他角色仍停留在较早的构建版本上。 |
| 观测数据是否是最新的？ | 在解读进程状态之前，先检查 **Owner RPC**、观测数据的时效以及 owner epoch。 |
| 为什么运行中的应用没有 PID？ | 一个进程组可以包含多个进程。加宽终端窗口并查看缩进的进程行，以获取其名称、状态和 PID。破折号表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 确认健康状态和发布版本。在线进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本号或子进程信息。请将 `not reported` 视为缺失的证据。用于自动化场景时，可请求 `omnitron --json remote status edge` 并检查返回的角色与应用代数（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令，名称会保留在您的浏览器本地。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，可以先获取一次快照，然后等待同一组进程连续出现两次健康观测结果。请将 `reports` 和 `dev` 替换为您的项目和栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能会有替换进程上线。CLI 会检查每个进程的代数（generation）、PID 和重启次数，以及发布版本、启动和基础设施证据。一旦身份标识发生变化，就会重新开始一轮成对观测。超时不会对栈做任何修改。

如果缺少前置条件，请在决定启动前先[检查计划的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。您也可以[在 Console 中检查相同范围](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量                           | 作用                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 输出机器可读的 JSON；禁用加载动画和样式                |
| `--version`                               | 打印 CLI 版本                                          |
| `--help`                                  | 显示各命令的帮助信息                                   |

支持 `--json` 的命令会在 stdout 上返回一个 `{ "ok": true, "data": ... }` 结果；错误则在 stderr 上返回 `{ "ok": false, "error": ... }`。机器输出是一项显式的动作契约。不支持该标志的命令会**在加载或执行其动作之前**拒绝该标志，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 及 `outcome: "not-started"` 退出；它们不会先执行操作然后再报错。此规则同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

已声明支持 JSON 但返回时未产生结果的命令会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：请在重试前先检查状态。有限执行命令会在退出前校验输出并排空 stdout 和 stderr，从而确保在通过管道传递给其他进程时，大型日志导出也能保持完整。请同时检查 JSON 结果和退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **后端安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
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
| **舰队（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问控制与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式将引导依赖声明捕获到私有 SQLite 中。该操作需要管理员（admin）权限，使用有界且独立的读取进程，并在保留最近一次成功元数据的同时返回每个应用的失败信息。图数据读取仍对查看者（viewer）开放。请在重建应用或依赖项后执行刷新；使用 `project topology` 或 `topology show` 检查源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可读取独立托管的本地栈所准备候选版本的声明。管理员可以在上一发布版本仍在运行时捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 会将栈声明的 `capacity` 策略与已配置、就绪及计划中的副本数进行比较，并可选择将符合条件的新增副本暂存到拓扑草稿中。

`omnitron topology show <project> <stack>` 用于读取已配置、期望及实际观测到的分布（placement）。`export` 会写入可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行校验；`apply <project> <stack> <plan-id>` 接受该目标配置。接受目标配置不会更改可执行配置或执行迁移。请参阅[拓扑审核、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 用于选择前缀，`down --steps N` 用于回滚后缀。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装（standalone）环境。对于集群控制器的 Schema 变更，请使用经审核的后端 Schema 工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 报告正在运行的守护进程是否支持常驻执行（resident execution）。`backend upgrade <sealed-dist> [--from-check <file>] --check` 用于校验候选产物和回滚产物。不带 `--check` 时，它仅替换处于常驻模式（resident-mode）的后端。`backend abort <checkpoint>` 在旧后端退役前取消准备过程；`backend recover <checkpoint>` 拒绝抢占无关的存活后端，但当启动选择（startup-selection）发布被中断时，它可以协调并接管一个经过验证的后继版本。当公共后端 API 不可用时，可传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）对中断的激活过程执行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。执行经过审核的恢复（`--review <sha256>`）需要指定明确的模式：`--certified-source`（无检查点；用于受管的 macOS 用户级安装，其还原后的已准备源端发布了就绪证书，随后在 `unconfirmed` 暂挂状态下退出）、`--current-state`（无检查点），或 `--certified-candidate`（需要同时提供位置参数 `<checkpoint>` 以及 `--check` 或 `--review <sha256>` 之一）。如果仅传入 `--review` 和裸位置参数 `<checkpoint>` 而未指定 `--certified-candidate`，命令将被拒绝，以防止只读检查误执行恢复操作。

`omnitron backend install <sealed-runtime>` 将已验证的发行版复制到永久存储中而不激活（对于管理端接收器安装会输出 `receiverRetentionProtocol: 1`，而在复制前预留空间检查拒绝复制时，则会输出包含 `kind: 'runtime-copy-refused'` 的 `RuntimeCopyRefused` JSON）。`omnitron backend installation [--recovery] --json` 报告其启动选择、未完成的激活以及（配合 `--recovery` 时）恢复记录。`omnitron backend select <sha256>` 仅在后端与执行所有者均已停止时才选择已安装的发行版。运行中的安装实例请使用 `backend upgrade`；它会在就绪后提交该选择并保留回滚产物。稳定版启动器位于 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随当前选定的 CLI 版本，同时保留用于恢复的独立管理引导程序。如果先前的更新使启动器停留在旧发行版上，请使用当前 CLI 运行 `omnitron backend launcher --json`。这会验证选定的已安装运行时，并在安装锁的保护下以原子方式刷新启动器。该命令不会选择其他后端，也不会重启服务或应用，且当存在未完成的激活时会予以拒绝。常规的帮助和版本调用仅读取私有选择信息，不会重复执行完整的后端产物准入校验；后端启动与切换过程仍会验证完整的封装运行时。

在安排执行所有者重启之前，先安装候选版本，然后针对该实例运行候选版本的 CLI。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

结果会标识当前发行版、拟议发行版及迁移范围；传入 `--check-return <selected-sha256>`（与 `--schema-plan` 不兼容）可在单次只读检查（`returnCheck`）中同时验证部署运行时与回退运行时、双向迁移以及实时的冷启动基础设施预览。当支持直接冷态 A→C 替换时，其 JSON 还会报告 `directPairRestartProtocol: 1`，并针对在执行所有者切换前需要重新投递或校验回执的用户服务控制器托管应用报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在应用在线期间运行此检查。在后端和执行所有者停止后，执行选择操作会在安装锁下重复这些检查。未启用集群协调的独立托管工作节点会比对两个发行版中完整的 SQLite 迁移注册表。控制器、已注册工作节点以及未明确受管角色的安装实例则会同时比对两个注册表。发生变更的工作节点迁移需要单独执行数据过渡。冷选择检查成功并不代表实时执行所有者兼容性成立；如需判断该兼容性，请使用 `backend upgrade --check`。

热态后端审核要求控制器和守护进程均支持 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审核的控制器、配置摘要以及精确的备份尝试。执行应用时只能通过其日志修订版本取消这些归属该控制器的备份尝试。候选版本在旧后端退役前仍会验证冻结的检查点；审核本身不会发布恢复证书。未知结果和新的备份尝试会阻塞此次切换。独立的升级命令会在该命令执行时重新获取一次准入许可；单独执行的 `--check` 仅作检查之用，并非持久性批准。Fleet 和 local-sync 计划会在跨调用期间保留其经审核的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 会记录一份私有的过渡计划。`omnitron backend guardian apply <plan> [--check]` 会在保留执行所有者和应用进程的同时验证、应用或恢复执行该计划。现有的后端发行版将在更新后的守护进程下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 读取主数据库，并为明确审核过的兼容性新增项保存一份计划。`omnitron backend schema apply <plan>` 在共享迁移锁的保护下应用或恢复执行该计划。回滚之后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会检查原始运行时与精确的数据库历史，并将同一份已应用的扩展绑定到修正后的候选版本。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在这两个封装发行版之间进行升级或回滚时，必须使用该精确的已应用计划。旧版桥接、已变更的定义、外部数据库以及本地节点 Schema 迁移均会被拒绝。

**自 Omnitron 0.4.13 起：**`backend select <installed-sha256> --schema-plan <applied-plan>` 允许在已应用主库扩展后执行冷选择准入。它会检查已发布的私有回执、原始封装发行版、实际数据库以及完整的迁移历史。后续的候选版本必须具有与计划目标完全相同的主库及节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际的选择操作仍然需要停止后端和执行所有者。`--check` 还会执行常规的基础设施审核，当仍有其他未决操作时可能会拒绝执行。

请使用候选版本的 CLI 执行 `backend upgrade --check`。它会在排空或委派之前检查执行所有者声明的生命周期契约；不兼容的执行所有者需要进行计划内的执行所有者切换。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 执行所有者崩溃后的恢复 {#recover-after-an-execution-owner-crash}

执行所有者的非正常退出可能会遗留仍在运行的应用进程。新的执行所有者无法接管它们的原生进程句柄，而常规启动会拒绝同一引导周期内的非正常退出回执。在停止存活的应用之前，请保留崩溃证据并准备针对该节点的排空与回滚方案。

在配备 launchd 的 macOS 或配备 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有的恢复计划。请以逗号分隔的列表提供崩溃前记录的所有应用、工作进程及派生子进程的 PID，包括非 Node 进程。该计划将绑定进程生命周期、主机引导实例、已配置的服务、控制器日志以及非正常退出执行所有者回执。Linux 还会记录已配置的 cgroup；macOS 则记录 launchd 域、原生引导会话、观测到的派生进程及其保留的进程组。该命令仅写入私有的计划与封装记录；不会打开 SQLite、停止服务或向应用发送信号。已变更或旧版未封装的计划需要重新准备。

在经过单独批准的排空操作之后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧的执行所有者身份已终止、两个已配置的服务均已停止、观测到的归属进程组为空、所有记录的生命周期均已结束，且内核中不再存在执行套接字。未知或不完整的观测结果，或者已发生变更的配置、日志、引导会话或计划均会拒绝恢复。仅可移除已被证实为陈旧的执行所有者套接字。原始的非正常退出回执会被归档保存，绝不会被篡改为正常关闭状态。

在 macOS 上，此项证明涵盖所提供的进程身份、观测到的派生进程以及保留的进程组。普通 launchd 用户不具备等效于 cgroup 的隔离容器：对于从未记录在该分组中、且已脱离并重新挂靠父进程的进程，无法可靠地将其发现。请纳入独立记录的派生进程并对排空过程进行审计；切勿将空的进程名搜索结果当作证明依据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导栅栏使用与进程生命周期检查共享的 `kern.bootsessionuuid`。历史 `kern.boottime` 文本在同一内核持续运行期间可能会发生漂移；时间戳变化绝不能证明发生过重启。即使旧版异常回执的文本有所不同，也仍需进行显式协调。新计划会绑定当前的 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新准备。真正正常退出的旧版回执仍符合正常启动条件。当对应的 PID 仍然存活时，旧版或格式错误的日志写入器身份将保持未确认状态；诊断信息会说明该不确定性，且仅在原生进程死亡得到确认后才会继续执行恢复。

兼容的替换执行所有者会在启动应用之前，在内核锁的保护下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已锁定的文件描述符；进程终止时会自动释放该锁，而无需删除锁文件或信任陈旧的 PID。持久化的消费记录还能在最终确认发布失败时防止重放。这些私有记录用于防范意外的竞态条件与中断的恢复过程；它们并非针对具有相同文件系统 UID 的其他进程的安全证明。

启动失败需要重新制定计划并采集新的原生证据。不具备此恢复契约的旧版运行时，只有在替换版本完成一次真正的正常关闭之后才能还原。在再次发生执行所有者崩溃后，切勿承诺无条件的旧二进制回滚。目前尚未实现孤儿进程的自动接管。

请参阅[前置要求、首次切换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生构建产物验证。`omnitron runtime update` 负责对本地监管进程、Console 以及已记录的栈进行经过审查的过渡更新。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下验证已封装的文件、链接、可执行权限位和主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已验证的候选版本，并记录当前安装、栈选择、基础设施及恢复计划 |
| `omnitron runtime update apply <digest>` | 重新检查并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要时还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完整观测到正在提供服务的候选版本，无需停止、启动或重放操作 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入状态，或在进程切换后恢复并检查先前的安装 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 根据运行时更新记录的计划摘要，预览或恢复在该更新后延期的应用 |
| `omnitron runtime update reserve` | 在不停止正在运行的服务的情况下预分配候选 Console 容器 |
| `omnitron runtime update discard` | 释放此实例记录的未使用的 Console 容器预留 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update` 期间向 stderr 输出以换行符分隔的进度事件。在干净的 Omnitron 检出目录中，若开发范围未发生变化，`pnpm exec xec update local-auto --status` 会检查当前回执，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 会通过 `local-sync` 预览或应用下一个符合条件的提交（在未发生任何变更时，复用前一次 `--dry-run` 中已验证的已安装运行时及匹配的预备计划）。设置 `OMNITRON_DEV_BUILD_ENV` 可将额外的编译器环境变量加入可复用本地构建的允许列表。

如需在本地更新期间查看进度，请运行 `omnitron runtime update status`。即使守护进程已停止或候选版本不可用，代理仍可使用 `omnitron --json runtime update status --journal` 读取回执。`receipt.phaseEnteredAt` 记录更新器首次进入各个阶段的时间。如需获取已验证的可执行文件路径，请运行 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新前，请先审查返回的影响范围、就绪条件和恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行切换，并可能会重启列出的应用。若响应被中断，请先检查 `pnpm exec xec update local-sync --status`，切勿重复执行结果不确定的操作。如果候选版本已经在提供所审查的状态服务，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。回退恢复请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须仅对当前用户私有。对于相同的提交和原生 Node 构建器（producer），Xec 会复用已验证的运行时；若检出目录发生变更，则需要重新准备。在开发检出目录中，它还会发现对应精确提交、平台、架构和 Node 版本的已完成本地发布构建。相关字节在使用前会在本地进行验证，无需再次构建、复制归档或向 CI 发起请求。如果选中的构建产物无效，验证将直接失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：**主机准备阶段会保留其已验证目标的进程本地文件系统证明。复用时会检查每个条目的标识、权限、所有权和变更时间（ctime），而无需重新读取相同的内容。文件、链接或清单的变更会使该证明失效；即使恢复旧字节也无法使其重新生效。新进程或独立副本会各自独立进行验证。序列化的路径和 SHA-256 绝不构成跳过验证的依据。

打包操作最多会同时复制四个独立的包。安装操作最多会同时刷盘 16 个常规文件，并在其后代条目完成刷盘后再对目录刷盘。每个阶段都会等待其已准入的 I/O 完成后再返回失败结果，且安装仅在验证和持久化均成功后才会发布。这些并发上限在不改变备份、实时状态或回滚准入逻辑的前提下减少了串行工作。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage` 会在已封装运行时安装完成后立即返回安装回执。`local-sync` 会返回预备计划以供审查。临时构建目录由独立进程负责回收。检查清理状态时请保持相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其最近一次移除尝试、任何错误以及来自 `$OMNITRON_HOME/runtime/accepted-cleanup.json` 的 `automatic` 验收后清理工作进程状态（`queued | started | deferred | complete`，也会在 `xec update local-sync --status` 和 `xec update local-auto --status` 中以 `cleanup` 字段呈现；自动退役仅在经过连续完整链路已验收的所有者交接后，才会释放 `runtime/local-updates/` 中过时的角色引用），或运行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` 以检查并退役 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时（同时保护最新的 5 个版本、最近访问过的目录树以及处于活动/回滚/Docker 引用中的版本）。发生中断后，请运行 `pnpm exec xec update local-cleanup` 以恢复清理。干净的本地提交会复用 `.runtime-build.lock` 下已验证的冻结 `node_modules` 目录树（可在独立的 `pnpm exec` 检出目录间工作，在严格的嵌套 `verifyDepsBeforeRun=error` 条件下为单个新增子路径导出复用已封装的工作区链接，在遇到缺失链接或外部硬链接时于读取载荷前快速失败，并在 macOS 上按存储写入顺序读取 APFS 克隆），且构建空间检查会自动检测 macOS 磁盘映像底层卷（可通过 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量下限，限制在 1–8 GiB 之间）。辅助的 Xec 更新子命令还包括：`xec update revalidate`、`xec update reattest`、`xec update deploy`（同时支持 Linux systemd 和用户管理器 `kind: 'user'` 策略）、`xec update host-auto`、`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`（通过独立且已验证的操作器封装未确认的直接准备）、`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`（在已验收的直接安装或已验证的历史迁移后退役陈旧的 `pending: 'prepare'` 日志条目；绝不用于结果不确定的 apply 操作）、`xec update fetch <commit> ... --baseline-catalog <file>`（将归档下载与读取锁分离）、`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`（生成用于测量已分配 Linux 磁盘使用量的只读流水线）、`xec host-operator <commit> ... --user-pair`（在 `$OMNITRON_HOME/user-pair-operators/<review>` 下注册已验证的用户管理器归档），以及 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`（通过有限范围下载恢复中断的 GitHub 发布准备）。工作进程会在移除前检查目录标识和构建锁。在整个清理过程中，已安装的运行时和更新回执始终保持可用。

准备阶段对正在运行的工作而言是只读的。其计划会明确列出应用更新时可能会取消的、归属本地的精确备份尝试。恢复操作、未知结果以及未确认本地所有权的操作仍会阻塞准入；它们绝不会被视为成功取消。

在整个最终验证期间，已准备应用的健康状态始终作为验收基线。在执行 `apply` 时，若健康状况恶化，系统会在准入或进程变更之前拒绝更新；已审查的计划不会被替换为更弱的基线。仅健康状况改善会保留原摘要。其他变更（包括应用代次、配置、角色和基础设施）仍需要通过现有检查。冷启动基础设施预览会验证保留的项目检出网关代次，并使用带类型的 `issue` 错误码标记拒绝原因（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`），从而将不健康或未验证的对等服务与网关本身区分报告（且未变更的实时分配上的 `probe-pending` 可在启动后观察期限内稳定下来）。这并不会使工作进程轮换与先前的计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留其完整的完整性摘要。比较其重启意图时仅排除项目的 `loadedAt` 时间戳，因此重新加载相同的定义不会使计划失效。配置、启动顺序、环境、发布选择以及所有者/清单标识仍保持绑定。

最终验收会在统一的 15 分钟期限内观察角色、应用、健康状态、源码监听、保留的启动定义、Console 以及原生容器。明确处于待定状态的启动或就绪观察可以在该时间预算内完成收敛。意图变更或外部所有权会立即触发拒绝。读取丢失或观察超时会记录 `recovery-required`，而不会自动退役可能健康的候选版本。请检查回执并协调完整的服务状态，或请求恢复；这两种操作都不会重复执行结果不确定的启动。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告已超时的预算。当子系统提供了待处理观测信息时，`details.lastObservation` 会标识其阶段、原因以及任何已报告的 PID。当你离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测信息可以标识待处理的 Console 发布。`applications` 观测信息可以指明正在等待新进程代次的应用。

应用经审阅的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和结束的时间。一旦旧 Console 释放其地址，控制器就会启动该同一容器并通过 HTTP 读取其构建戳。丢失的 Docker 响应会依据已记录的 ID 进行对账。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在服务已停止完成时，其原有的 nginx 容器仍占用着 Console 名称和端口。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用启动。相同的错误也可能在此构建上阻塞恢复操作。在安排运维人员协助恢复之前，请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供服务的构建版本。在确立服务身份之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监管关闭之后验证是哪个容器持有公共名称。在启动所选控制器之前，它会通过完整的 Docker ID 释放经审阅的前任容器。如果 Docker 丢失了响应，恢复流程会使用同一份退役回执来观测该 ID。如果公共名称处存在不同的容器，操作将被阻塞。重新检查就绪状态的分配会保留其首次就绪的时间。

在准入阶段，控制器会暂停新的备份，并可取消计划中列出的未完成尝试。已完成的尝试会被直接观测而不会重放。随后，在停止任何进程之前，控制器会要求具备最新的恢复证书以及未变更的重启意图。如果出现新的备份尝试或活跃修订版本发生变更，则需要重新审阅。正在提供服务的控制器会为此准入契约宣告 `runtimeRestartAdmissionProtocol: 1`。

该暂停状态在后端替换后依然保留：新控制器在恢复调度和允许备份副作用之前，会读取同一份原生更新回执。在 `accepted`、`rolled-back` 或 `aborted` 持久化之后，即使 CLI 响应丢失，已保存的调度也会恢复运行。在挂起期间，单个限定作用域的观测器会在一秒后重新检查该回执。它绝不会清除未知的备份声明或重写运维人员的调度。`omnitron backup schedules` 会报告该暂停状态；其 JSON 中的 `admission` 字段包含更新摘要/阶段，如果证据缺失或无效，则包含 `unconfirmed` 原因。

如果准入在关闭前失败，更新会释放其自身的暂停并记录 `aborted`；应用会继续运行，不会触发回滚重启。若释放确认丢失，回执中会保留 `draining` 状态。恢复该阶段只会释放同一计划的准入锁，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动及恢复阻塞项。

回滚后端也必须支持经审阅的堆栈引导，除非每个堆栈都已经具备完全匹配的已保存基础设施保留审阅记录。安装新的候选版本并不会为先前的运行时添加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的转换。在该转换经过审阅并激活后，再次准备 `local-sync`。仅限后端的步骤会保留所有者和各个应用；随后的本地计划则涵盖它们的重启，并保留已升级的后端以供所有者回滚。有关其适用范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式验证器会从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会针对已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数，并接受一个可选的 `readDetails` 回调，该回调会在摘要验证与最终单次新鲜度检查之间执行。发生变更的快照会使该证明失效；它并非用于执行或激活的持久授权。

## 追踪部署 {#trace-a-deployment}

打开 **Projects → Deployments** 并选择目标堆栈。将发布 ID 与接收方同你正在跟踪的操作进行匹配。已完成的传输仅确认送达。在关闭窗口之前，请检查每个代次的启动情况和健康状态。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 会为选定的签发者以及固定的项目和框架提交编写一个 Pipeline 定义。在保存之前请先审阅其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包括环境变量值。请妥善保密输出内容。使用 `omnitron pipeline status <runId>` 查看执行状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 在已注册节点上验证已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用物理验证运行结果。随后 `omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行经审阅的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退发布版、探针提交和 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受此发布版。在停止任何内容之前，请先审阅其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。对账会读取回执。仅凭丢失的响应无法判断接收方是否已经采取行动。

- 对于选定的发布版，使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的代次**。提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完整停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与经过审阅的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览因前置条件失败而跳过的应用。在提供 `--review` 之前，请先核实拟定的列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请通过具备资质的检查器使用 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令为 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测记录并核实主机与重启证据。

`omnitron service recover-installation` 用于审阅已失效的安装程序及其租约。仅在已纳管实例上退役经过审阅的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流的一部分。请将其回执随该次运行一同保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项 | 作用 |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动检测） |
| `-f, --foreground` | 在前台运行守护进程，附着到终端或监管程序 |
| `--no-infra` | 跳过 Docker 基础设施置备 |
| `--no-watch` | 在整个守护进程范围内禁用文件监听 |
| `--master` | 首次运行：配置为集群中的主节点（master） |
| `--slave [host:port]` | 首次运行：配置为从节点（slave）；可选主节点地址 |
| `--webapp` / `--no-webapp` | 切换是否自动启动控制台 UI |

前台启动会将控制权交还给守护进程生命周期，而不是 CLI 退出处理器。进程在初始化后会继续提供 RPC 服务；由 Titan 负责处理其关闭。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅停止由此独立安装实例所管理的每个项目、栈和基础设施容器。支持全局 `--json` 选项；如果关闭失败或无法连接到守护进程，则以非零状态码退出。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具可用性、已配置的构建器容量、活动和排队中的任务，以及对共享存储发布的支持情况。支持 `--json` 选项，适用于 CI 或流水线门禁检查。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建任务，可选择仅限定为某个已注册的 `[project]`。支持 `--json` 选项，适用于智能体或 CI 客户端。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建任务，包括其门禁状态、进度和最后一次错误。传入 `--follow` 可持续观察阶段转换直至任务结束；支持 `--json` 选项。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个排队中或正在执行的构建任务，不会干扰其他项目占用的槽位。支持 `--json` 选项。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与 Console 部署对话框相同的只读方法，读取本地或远程栈的部署准入决策。支持 `--json` 选项，并在被拒绝时以非零状态码退出。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：审查在同一 owner 和保留的容器上重启应用 |
| `--add-application <name>` | 与 `--infrastructure preserve` 配合使用，审查在支持 `stoppedStackReconciliation` 的接收端上添加一个独立应用（无启动依赖或迁移） |
| `--return-expansion <digest>` | 与 `--infrastructure preserve` 配合使用，审查从单应用扩展回退（将生成的审查结果传递给 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新检查精确的已准备替换源 |
| `--recovery-release <id>` | 审查已具备在迁移后模式上执行写入资格的回退发布版本 |
| `--recovery-run <uuid>` | 恢复发布版本的原生验证运行 ID |
| `--recovery-probe <commit>` | 已验证的应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查受监管的应用以及加性迁移的首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json` 选项。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。该操作不会执行优雅的应用排空；事后请检查正在运行的进程及 owner 回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻模式下，owner 会保持应用持续运行，而独立的 guardian 负责监管后端。在耦合模式下，守护进程同时拥有应用进程的所有权，因此其故障可能会中断这些应用。操作系统监管与应用监管各自承担不同的职责。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron service install` | 注册操作系统监管；常驻模式要求后端和 owner 均已停止 |
| `omnitron service install --prepare` | 准备独立的 owner/后端服务定义，而不停止正在运行的进程 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 独立于所选 guardian/后端单独准备一个已安装的 owner 版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用的 Linux 服务账户发布其经检查的监管记录并保留前驱记录。 |
| `omnitron service system-pair <action>` | 主机管理员审查、安装或启动专用的 systemd 配对。安装和启动都需要精确匹配的审查记录。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在专用 Linux 服务身份下读取两个保留的运行时预览。 |
| `omnitron service system-transition <operation>` | 监管经过审查的 systemd 配对转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）；在替换不兼容且被拒绝的直接操作器时，`--recovery-review` 也接受前一个 `prepared.json` 的 SHA-256（隐藏命令 `omnitron service system-seal` 用于封装未确认的直接准备）。 |
| `omnitron service receiver-completion --request <base64url>` | 通过独立检查器从其保留的已验证源完成未解决的被动接收端安装，而无需重放上传。 |
| `omnitron service receiver-retention --request <base64url>` | 在常规后继版本安装之后，仅退役先前被动接收端暂存区中已验证的重复 `source/` 和 `runtime.tgz`。 |
| `omnitron service user-enrollment --request <input>` | 只读的 Linux 用户管理器注册检查（必须传入 `--json`；不会签发租约质询或执行变更）。 |
| `omnitron service user-operator <operation> --review <digest>` | 在活动的 Fleet 租约下接收或检查已验证但未激活的 Linux 用户管理器操作器（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在活动的 Fleet 租约下准备 Linux 用户管理器提案，而不执行任何变更。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已注册的主机上绑定已验证的操作器与 Fleet 用户计划（或检查保留的批准记录）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在活动的 Fleet 租约下执行一次（`execute`）或观察（`observe`）精确批准的用户管理器命令（隐藏的 `omnitron service user-pair-maintenance --selector <hex>` 工作进程负责处理经审查的网关暂留）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系统交付转换期间检查或恢复旧版被动暂存围栏 |
| `omnitron service recover-installation` | 检查或恢复中断的操作系统服务安装 |
| `omnitron service uninstall` | 停止受监管的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在进行监管及其报告的状态 |

准备阶段默认将两个角色都设置为所选的已封装运行时。`--owner-runtime` 通过完整 SHA-256 选择另一个已安装且经验证的 owner。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审查的停机之后，使用相同的 owner 哈希、所选后端哈希和服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可审查不同的已安装角色。保存的计划仍必须属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境会被完整保留，包括当前 Shell 中不存在的机密。无效的已保存记录会拒绝准备操作。安装过程在运行时操作锁下保留严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺失 PID 是不够的。它不会自动停止服务、选择回退方案或升级旧版 owner 的能力。仅更新后端时请使用 `backend upgrade`，并保留当前 owner。

| 平台 | 作用域（`--scope user\|system`） | 写入的文件 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（master 默认） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下另包含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下另包含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下另包含 `omnitron-owner.service`） |
| Linux | `system`（slave 默认） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下另包含 `omnitron-owner.service`） |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 仍保持原有语义。优雅执行的 `omnitron down` 会以状态码 0 退出并保持停止状态；而发生崩溃或收到 `SIGKILL` 时会异常退出并被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装该服务并不会剥夺你使用 `down` 的能力。

在耦合模式下，监管程序运行的正是 `omnitron up` 所派生的同一个 `daemon-entry.js`——同一条守护进程代码路径对应两种启动器——并且该入口点持有单实例 PID 保护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 开始，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源文件未发生变化，修复后的包安装也会重新解析。CLI 和 RPC 仅针对已确认在线的应用报告成功；在重试之前，请检查失败或正在进行中的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备使用方工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并进行监听；`--stack <name>` 启用对所监听本地应用的刷新；`--reuse-only <digest>` 直接复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经审核的基础设施上启动已停止的本地工作树并继续监听。添加 `--no-watch` 可仅执行单次运行。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 验证导入并显示当前活跃来源。对于栈，将其 SDK 输出和当前所有者代次与已记录的刷新回执进行比对。`--explain` 会对本地 registry 元数据、检出修订版本/树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新版 macOS 回执会绑定 APFS 卷 UUID + inode）运行离线诊断，且不会联系所有者（`admission: "not-checked"`）。支持全局 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未变更的已接受 registry SDK 上确认一次新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），而不影响其他栈。接受与仓库对象格式匹配的完整小写 SHA-1（40 位十六进制）或 SHA-256（64 位十六进制）使用方提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在使用方仍在提供服务时保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 针对所有者检查已记录的 SDK 启动。省略 `--check` 可确认已获认可的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在使用方停止后审核当前文件。`--review <digest>` 接受经审核的状态，并将先前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚产物恢复或准备经审核的冻结 registry SDK 迁移（验证完整的 SHA-1/SHA-256 使用方对象 ID；在没有先前 SDK 回执的首次迁移中，可在 `plan.before.rollbackPatch` 下保留一个已提交的精确 `@omnitron-dev/prism` 补丁用于回滚；当检查固定了不同 pnpm 版本的对等本地项目时，将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 二进制文件的绝对路径） |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 在不重新构建或重新安装的情况下恢复保留的 SDK 字节和依赖绑定 |

每个命令都接受 `--project-dir <path>`。开发者选择仅在当前机器本地生效。监听器在 `sdk dev` 的前台运行；保存选择不会创建后台监听器。请保持该命令持续运行，或在退出后恢复运行。

`recover` 要求存在已验证文件所有权且源码应用已停止的保留迁移。指定 `--stack` 时，它还会检查所命名的本地栈。它会拒绝覆盖无关的编辑内容，或在构建或安装中断前未记录所有权的输出。恢复操作会还原字节和绑定，但不会重启应用或认证其就绪状态。恢复工作前，请检查 `sdk status` 以及经审核的栈状态。

从 Omnitron 0.4.9 开始，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 产物生成器和输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前有效构建。若源码或依赖项发生变更、构建未完成或检查点较旧，则需要通过 `sdk dev` 重新构建；检查操作绝不会安装、构建或重启应用。

对于运行已确认 registry SDK 安装的栈，`sdk status --stack` 还会验证由一系列已接受的 `local-sync` 运行时更新所产生的新应用代次（当链接的 `registeredPath` 解析到其物理 `root`，且服务中的代次、所有者 ID、保留的停止 ID 及清单在 prepare、admit、restore 和 accept 各阶段均一致时，使用由 `runtime update prepare` 附加的只读 `registrySdk` 基线）。`registrySdk` 仅作为 `sdk status --stack` 的基线凭证——它绝不会修改安装回执，也不会授权 SDK 选择、恢复、对账或迁移，且无法由中止的计划、回滚、普通停止/启动、`preservationRenewal` 或已变更的检出签发。在 SDK 保留期间，进度行最多每 2 秒报告一次（并在 `verify` 时报告一次）已完成的常规文件数、符号链接数和逻辑 MiB 数。

SDK 监听使用 Xec Loader 进行文件系统监测。从 Omnitron 0.4.9 开始，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要触发构建。请在 Turbo 中声明构建输入，包括代码生成器和共享配置。不受支持或无边界的监听根目录会产生显式错误。系统会检测原子保存，合并变更，并在构建完成后处理构建期间进行的编辑。生成的输出和已安装的依赖项不会触发重复构建循环。取消操作会关闭监听器并等待当前活跃构建完成。
请参阅[本地 SDK 开发与 registry 部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

一个*项目*是指包含多个命名栈的单个仓库。只需注册该仓库一次；子目录配置会向该所有者贡献栈。有关组合与安全整合的说明，请参阅[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册仓库（仅需一次） |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源栈；可选的 `--registration` 可保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 在不重启应用的情况下将已导入的配置源恢复为独立注册 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖关系和覆盖率警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导程序并报告其基础设施需求 |

别名：`omnitron proj` 的作用与 `omnitron project` 相同。

## 栈管理 {#stack-management}

*栈*（stack）是项目中的命名环境（典型值包括 `dev`、`staging`、`prod`）。栈将部署与基础设施的作用域限定在项目应用的一个子集内。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的全部栈（使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看栈内各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 查看每个栈、节点及应用的最新远程传输观测结果，包括其操作 ID 和发布 ID（如有） |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理员预览或确认[已保留容器的观测状态](#revalidate-local)（`--checkout-restart` 用于兼容早于检出网关重启恢复功能的旧版本地后端）。保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员针对使用已保留容器、处于运行状态的本地工作树栈预览或确认[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后审查本地网关变更（不启动应用）。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从配置的存储中获取缺失的发布版本，检查目标准入条件，并在本地或远程栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动栈。显式指定的发布版本会成为持久化的本地选择，后续启动将复用该版本。配合 `--infrastructure preserve` 使用时，`--add-application` / `--return-expansion` 可应用或回退单应用扩展。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地栈，并清除其发布版本选择。仅发布（release-only）栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止中，恢复节点上保留的发布版本。部分完成及未确认的结果将以非零状态码退出。请在 `--json` 输出中逐个检查各节点。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器，同时保留卷。添加 `--keep-infrastructure` 可仅停止应用而保留容器和所有权。执行时请使用相同的模式与摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停止同时会禁用应用自动恢复，并保留已选定的发布版本。后端或所有者重启时不会再次自动启动该栈；请显式执行 `stack start`。两种停止模式共用相同的权限、审查、执行栅栏及逐节点回执。无法确认保留状态的旧版远程节点会阻塞准备工作，而不会触发破坏性的回退操作。参见[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启后 {#revalidate-local}

如果原有容器重新恢复健康，但其观测代次（generation）发生变化，管理员可以在运行中的后端上审查相关证据。这要求目标栈为拥有自身基础设施的已注册本地栈、具备保留的分配记录，且存在有效的保留模式（preserve）启动审批。

```bash
omnitron --json stack revalidate sample dev
```

对比预览中的项目、栈、容器 ID 及变更内容。在决定是否确认之前，请先检查 `data.launch`。

| 变更内容 | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 审批仍然匹配 | `unchanged` | 已保存的启动审批保持当前有效状态。 |
| 仅原生观测结果存在差异 | `renew` | Omnitron 使用该观测结果续期审批。 |
| 无法根据新证据复现先前的启动 | `separate-review-required` | 监控系统接收新的观测结果；已保存的启动状态保持不变。 |

如果启动本身需要单独审查，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要执行确认，请将准确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。该命令会重新检查容器；若出现替换容器，或所有者、配置、入口绑定发生变化，均会阻塞确认。以上两个步骤都不会启动应用、置备容器、选择发布版本或运行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

对于拥有独立所有权、使用已保留网关容器且处于运行状态的本地工作树栈，管理员可以在不停止应用或替换容器的情况下，审查并重载在两个不同的 40 位 Git 提交之间发生变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`）。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览操作会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件是否与 `--to` 一致，校验四个只读网关挂载（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（当先前已确认的重载仅在等待监控协调时返回 `"adopt"`）以及一个 64 位 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一条私有意图回执，发送一次 `HUP` 信号，等待同一主进程（master）下的替换工作进程（worker）就绪，并且仅当 `launch` 为 `renew` 时才续期已保存的启动审批。如果在确认期间丢失 RPC 确认回执，CLI 将以非零状态码退出并报告 `outcome: "unknown"`，且不会自动重试；在采取下一步操作前，请先检查栈状态并重新预览。

对于已禁用的本地栈，请结合当前已完成的 `--keep-infrastructure` 停止操作使用 `--retained-stop <uuid>`（当没有活跃的基础设施监控器运行时，冷网关停止会在 `stack stop --keep-infrastructure --dry-run` 中设置 `coldGateway: true`，此时需要独立的资产清单确认以及显式的 `--review <digest>`，并记录 `retainedGatewaySha256`）。`--revalidate` 与 `--retained-stop` 互斥，且 `--retained-stop` 必须为小写的 v4 UUID。请核对每一个保留容器的 ID、启动时间和 Lua 哈希。添加 `--review <digest>` 时请保持相同的提交和停止 UUID。预览和确认均会报告 `savedStart: null` 与 `launch: "separate-review-required"`。应用将继续保持停止状态。网关回执不会授权 SDK、备份或数据库迁移操作。

### 保留基础设施重启 {#restart-with-preserved-infrastructure}

对于已保留的发布版本，在执行前先检查保留启动（preservation start）：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在完成已审查的停止操作后，将返回的摘要用于对应的确切启动命令：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入条件和原生基础设施证据，并跳过置备、初始化配置、迁移、静态资源上传以及环境置备；若出现不匹配，则会拒绝启动。运行时或安装路径的变更可能会使早前的摘要失效，从而需要重新审查。

`stack stop --keep-infrastructure` 会持久化选定保留策略。普通的启动或自动启动无法静默将其替换为协调（reconciliation）模式。显式的 `--infrastructure reconcile` 是一项需单独审查的置备、初始化配置与迁移操作。职责边界请参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境配置后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同一份报告也会显示在 Console 的 **Stacks → Diagnose** 页面中。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能伴随计划中的创建或下载操作）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查通过并不证明数据库迁移或应用启动必定成功。此操作不会执行任何置备或迁移。

本地 Docker 检查包括已声明的容器所有权、规范变更、健康状态、镜像与命名卷的可用性、绑定挂载（bind mounts）以及宿主机端口冲突。远程目标主机的检查保持显式不完整状态；`infra inspect` 与 `node check` 可提供补充证据。项目配置即守护进程当前加载的配置；编辑项目配置文件后请重新加载它。

### 将已停止的栈迁移至已审核节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的构建机器上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取该发布版本与接收方的公共主机配置及单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 对已安装的私有配置进行证明，并授权在 Linux 接收方上执行短期被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的票据安装已审查的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审查已停止栈的发布版本与接收方。将返回的摘要传递给 `--review` 即可记录该放置决策（通过 `stack confirm-start --journal-run <ids...>` 确认启动）。 |

放置决策确定目标位置。启动后请验证运行时健康状态及应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态（存在时输出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，并使用 `omnitron watch resume <app> <receipt>` 恢复该注册以响应后续变更。

以下命令接受一个 `[app]` 参数。若未指定应用，则对**所有**托管应用执行操作。

`start`、`stop` 和 `restart` 仅输出文本格式，并会在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需以结构化方式查看操作后的应用状态，请使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定应用。全局范围的启动还可以拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止所选应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止并重新启动 |
| `omnitron reload [app]` | 对指定引导式应用按顺序重载受监管的子进程，遇到首个子进程失败、身份变更或 30 秒健康检查超时即停止。经典应用则会重启。当前的批量命令会触发完整重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限定为单个进程组。已注册的应用会沿用其已注册的启动定义，即使在项目重载后也是如此。若两个堆栈共用同一个简短名称，操作员必须选择完整名称。当缺少已注册的句柄时，start 和 restart 会接受来自其匹配项目和堆栈的声明。如果指定应用的启动命令无法连接到守护进程，则会报错退出。使用 `omnitron up` 启动守护进程时，也可以一并启动其配置的堆栈。使用 `omnitron stop all` 可操作所有托管应用。这些操作要求守护进程处于可响应状态。在遇到守护进程不可用提示或连接断开后，请务必通过 `omnitron list --json` 确认实际观测到的应用状态，切勿盲目重试。如需显式关闭守护进程，请使用 `omnitron down`。

按名称执行的 `stop` 仅控制当前进程组；它**不会**在已启用的堆栈中持久化应用排除状态。之后的堆栈启动或开机恢复仍可能重新启动该应用。请勿将成功的停止回执视为端口或工作负载身份可供替代实例占用的保证。`stack stop` 记录的是针对**整个堆栈**的持久意图，不能用于在同组其他应用保持活跃时单独排除某个应用。[作用域 owner 契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离边界，但公开的逐应用生命周期接口尚未暴露该保证。

## 信息查询 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 每个应用占一行，其后为每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时间、leader、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态系统配置 |
| `omnitron init [--force]` | 在当前目录写入初始化模板。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明和配置。 |
| `omnitron init --existing` | 写入用于注册的空应用和堆栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要传入 `--force`。从 Omnitron 0.4.15 开始，`--automation`、`--database` 和 `--service` 可用于为新的[项目初始化模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请参阅[注册指引](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中有两列所表达的信息无法仅靠单个数字体现。

进程池条目（即声明了 `instances > 1` 的条目）会运行多个进程，该行仅打印其中一个进程的 PID，因此同时还会显示其在线工作进程数量：`transform (worker) ×2`。当该数量与拓扑声明发生偏差时，会以黄色显示为 `×1/2`；`doctor` 也会将同样的偏差作为发现项报告。

当没有任何机制统计该行的重启次数时，`RST` 显示为 `-`，而不是 `0`。监管器按子进程维护重启计数，而进程池并非监管器子进程，因此对于进程池行，如实反映的结果是“未跟踪”。若显示为 `0`，就会让“从未重启”和“未统计”看起来毫无区别。

`UPTIME` 是该行所打印 PID 对应进程的运行时间，而非整个应用的运行时间。在一个已运行一周的应用下，如果某个子进程在一小时前重启过，其显示值就是一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与控制台 **System** 相同的有界采集器。指定节点会通过已认证的网格网络进行查询。JSON 输出包含目标、采集耗时、完整性以及完整快照。可检查 `snapshot.unanswered` 以查看各个采集器的失败情况。退出码 `1` 表示读数不可用、已过期、不完整，或主机时钟超前过多。JSON 中仍会包含所有成功采集的测量数据。

堆栈启动也会在 JSON 中暴露其结果。`outcome: "confirmed"` 要求堆栈正在运行、所有报告的应用均在线，且没有缺失的基础设施或节点。部分响应会包含受影响的资源并将退出码设为 `1`。传输超时会使结果保持未确认状态。请先检查堆栈和部署历史，再决定是否重新发送请求。

## 监控 {#monitoring}

常驻模式使用相互独立的 owner 和后端 guardian 服务。有关准备工作、崩溃恢复、系统作用域及 owner 故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

持续查看日志。省略 `[app]` 时读取守护进程自身的日志。

| 选项 | 效果 |
| ------ | ------ |
| `-f, --follow` | 实时流式输出新日志条目 |
| `-n, --lines <N>` | 显示最后 N 条日志（默认 `50`） |
| `-l, --level <lvl>` | 指定最低严重级别，可选 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal`。使用 `unknown` 或应用自定义的级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（当守护进程离线时自动回退） |
| `--status` | 显示本地采集、持久队列和数据库提交状态 |
| `--node <name-or-id>` | 从一个已注册的远程节点读取同步复制的记录；绝不会回退到本地文件 |

在生产环境排查问题时请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与控制台相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 则针对本机查询。JSON 输出会记录日志来源和节点；空结果并不意味着没有发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表盘，实时显示各进程的状态、CPU、RSS 内存及重启次数。按 `q` 退出；不支持 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

汇总来自 `titan-health` 指标的守护进程及应用综合健康报告。省略 `[app]` 时输出完整的守护进程摘要；支持 `--json`，且当整体状态为降级或不健康时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置检查聚合等待情况、表计数器、全库 `databaseBytes`、表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 的索引大小与扫描次数 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或控制台中分别重置指标和运维日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可以使用 `--dry-run`（默认行为）预览所选历史数据的规模。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要小写 v4 UUID，且彼此之间不能同时使用，也不能与 `--dry-run` 组合使用；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数都会被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库（`public.metrics_samples` 和/或 `public.logs`）中所有应用的对应历史数据，包括已同步的副本。审计记录、同步回执、日志文件、备份以及远程数据库均保持完好。队列中或新产生的条目仍可能在重置后写入。

请在两分钟内于同一会话和相同作用域下使用 `--review <uuid>` 确认一次。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 将以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时应使用相同作用域通过 `--receipt <uuid>` 进行检查，切勿重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状态、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应不能覆盖失败的应用检查结果。未指定应用名称时，会检查所有本地应用以及已声明的堆栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级或不健康状态时，人类可读模式和 JSON 模式都会以状态码 `1` 退出；JSON 输出会保留各项检查及其具体原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，以发现尚未纳入注册表跟踪的 Omnitron 托管进程和容器。在接管现有节点群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整正在运行的引导式应用中某个已声明进程池的规模。必须指定进程名称；经典应用和单例进程无法调整规模。数量必须为正安全整数。固定进程池接受从 `1` 到其配置的 `maxInstances`（若未配置最大值，则为声明的规模）之间的值。自动进程池保留其声明的初始规模作为最小值，并使用其配置的最大值；若未配置最大值，则使用初始规模的四倍。

该操作仅在重启前变更运行时的成员数量，不会改写应用配置；重启后会恢复为声明的规模，且自动扩缩容仍保持启用状态。返回结果会报告所选进程池的实测数量。对于智能体，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果已下发的请求超时或结果未知，请在重试前先检查该进程池的状态。

owner 必须声明支持 `processPoolResize@1`。较旧版本的 owner 会拒绝该请求且不会更改应用状态。仅更新后端并不会为正在运行的 owner 添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面检查，报告问题及其诊断依据和修复命令。

它会直接读取数据库而非通过守护进程访问，因为即使数据库模式（schema）丢失，守护进程仍然可以正常响应 RPC 请求。

**检查范围。**每条检查结果（finding）的 `id` 都以其所属领域开头，因此下表与输出中使用的列表一致：

| 领域 | 检查内容 |
| ---- | -------- |
| `daemon` | 是否正常响应、响应速度、是否近期重启过、是否正在聚合指标 |
| `app` | 受管应用及其子进程，以及它们声明的端口与实际监听响应的端口 |
| `disk` | 实例文件系统上的可用空间以及 Linux RAID 或 NVMe 健康状况。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其原生探针新鲜度（`infra.health-probe`）、存储/MinIO 容量余量及作业策略覆盖率（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、已发布端口，以及脱离技术栈的独立容器 |
| `db` | 可达性、守护进程所需的表、待执行的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小/膨胀情况（包括最早行记录的留存时间，以及使用 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 进行预览的提示） |
| `build` | 比构建产物更新的源码、从未构建过的源码，以及比当前运行构建版本更旧的守护进程 |
| `webapp` | 控制台是否正在提供服务，以及其代理是否能连通守护进程 |
| `logs` | 某条消息主导当日错误日志；整体存在大量重复但无单条消息占主导；日志行被重复存储；某项操作无限制地重试 |
| `alerts` | 表达式永远无法触发的已启用告警规则 |
| `metrics` | 是否接收到任何 CPU 或内存读数 |
| `project` | 每个已注册项目的配置（直接从文件读取而非从守护进程获取） |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机之外访问 |
| `doctor` | 自身执行失败的检查项，确保检查盲区绝不会被静默忽略 |

| 选项 | 作用 |
| ------ | ---- |
| `--json` | 机器可读的 JSON 输出（见下文） |
| `--volumes-only` | 按需检查已挂载卷（按套接字指纹、设备和文件系统 ID 分组，并检测 `capacityVaries`） |
| `--compare-volumes <file>` | 将当前已挂载卷的观测结果与已保存的 `--volumes-only` JSON 快照进行对比 |
| `--storage-job <file>` | 针对 `OmnitronInfra.observeStorage()` 检查本地 `StorageJobPolicy` JSON（`<= 128 KiB`、由调用方所有、无链接/组/全局写权限；与 `--compare-volumes` 互斥），且不预留空间或验证写入（覆盖不完整时返回 `data.jobCoverage`、`writeVerified: false` 以及检查结果 `infra.storage-job`） |

当任意检查结果的严重级别为 `error` 时，退出码为 `1`，因此可直接用作 CI 门禁。

**“未发现问题”的含义。**无法执行的检查会与已执行且未发现异常的检查分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

不可达的数据库会导致五项检查无法执行，无响应的守护进程会导致七项检查受阻。如果没有这一部分，静默的检查空白与完全正常的结果输出将毫无二致，而这两者对运维人员的指导方向完全相反。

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

`ok` 表示“未发现任何问题”；`complete` 表示“所有项目均已检查”。仅读取 `ok` 的门禁无法区分健康的安装环境与未经完整检查的环境。

每条检查结果都带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会标明该检查原本要报告的结果 `id`，或在涉及多项报告时标明 `prefix.*`。

`project.config-unloadable` 值得提前了解：当配置文件无法加载时，守护进程会直接拒绝启动，而不是以无应用状态启动，因此该检查结果与在该项目目录下执行 `omnitron up` 失败时的提示相同。该检查直接读取文件而非询问守护进程，因为持有数小时前已加载配置的守护进程无法得知文件此后是否被修改过。

### `omnitron storage roots` {#omnitron-storage-roots}

预览或保存用于可选控制器存储批量预留的实例本地文件系统标识（`device` + `inode`）（可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

添加 `--native` 可直接以原生本地主机为目标。在已配置虚拟根目录的受管主守护进程上，这些根目录还会激活[控制器指标预留保护](./observability.md#virtual-host-reserve-protection)。另请参阅[存储根目录与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存占用明细以及待处理请求。

| 选项 | 作用 |
| ------ | ---- |
| `--graph` | 渲染实时 DI 依赖关系图，而非内存与服务信息 |
| `--format <mermaid|dot|json>` | 图形输出格式（默认为 `mermaid`） |
| `--focus <token>` | 将图形范围限定为单个令牌（token）及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认为 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

参数在符合 JSON 格式时会按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（合并项目、技术栈及单应用级覆盖配置后），默认对机密值进行脱敏处理。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示机密值（仅限 `admin`；调用 `OmnitronDaemon.revealEnv` 并在审计日志中记录条目） |

## 远程守护进程 {#remote-daemons}

本地节点与远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 注销远程节点 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias\|uuid> [--health]` | 按别名或精确的已注册节点 UUID 检查运行中的角色、所属方观测状态及应用进程（传入 `--health` 可包含带有有界故障码的当前守护进程/应用健康状态） |

## 舰队操作 {#fleet-operations}

跨所有远程节点（及本地守护进程）进行聚合操作。

| 命令 | 作用 |
| ------- | ---- |
| `omnitron fleet status` | 查看整个舰队的状态 |
| `omnitron fleet health` | 查看整个舰队的健康状况 |
| `omnitron fleet metrics` | 获取跨舰队的聚合指标 |
| `omnitron fleet list` | 列出舰队成员及其心跳新鲜度和处于激活状态的调度暂停（placement-hold）修订版本 |
| `omnitron fleet drain <member-id> [--apply]` | 预览（默认）或针对精确端点设置调度暂停；正在运行的进程保持运行 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 当成员具有新鲜心跳（`<= 30s`）且修订版本匹配时，预览或清除调度暂停 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 预览或清除离线成员的调度暂停，并将其标记为离线（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 根据固定的请求和回执字节摘要，验证此前发布的本地静态资源池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作负载的情况下，观测直接 Linux 系统转换及已保存的回滚启动预览 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驱动或检查 Linux 系统转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要来自主机已接受的 `runtime update status --journal` 回执摘要的 `--review <sha256>`，以便在未尝试过的 schema-5 计划上协调独立完成的直接安装 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 在不启动替换的情况下，通过独立验证的操作员对未确认的直接 Linux 准备阶段进行封存（seal） |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 使用独立安装的检查器完成或检查未决的被动接收端安装 |
| `omnitron fleet rollout user-enrollment <file>` | 在构建 `userDeploymentPolicy` 之前，以只读方式检查已登记的 Linux 用户管理器 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或检查经过审核的 Linux 用户管理器操作员归档包，但不执行激活 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 观测已注册的 Linux 用户管理器并返回供单独审批的计划 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 将经过审核的用户管理器计划交付给其已注册的接收端，但不执行应用 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 单次执行（`execute`）或观测（`observe`）确切获批的用户管理器命令 |

对于已注册的 Linux 系统，请遵循[交付与转换](./cluster.md#linux-system-delivery)。
有关应用资源，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（主节点选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ---- |
| `omnitron cluster status` | 查看已确认的权威节点、原因、租约新鲜度、纪元（epoch）以及受接收端围栏保护（recipient-fenced）的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作需要在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隐藏终端输入或 stdin 存储密钥 |
| `omnitron secret set <key> --stdin` | 用于自动化的显式 stdin 输入 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从单个密钥库 JSON 密钥 `{ "user", "password" }` 原子化地生成或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（`0700` 目录内的 `0600` 文件），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到选定的活动本地控制器，执行一次密钥库读取，校验 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）以及可打印 ASCII 凭据令牌（拒绝 `user` 中的 `"`、`#`、`\` 和 `:`），通过 `0700` 权限的 `.{name}.pending` 暂存目录串行化并发写入，对文件和父目录执行 `fsync`，并将 `health.netrc` 原子重命名到位。它会拒绝符号链接、硬链接、非托管文件、错误的权限模式/UID 或大于 4096 字节的文件；如果写入中断，残留的 `.{name}.pending` 会阻止新的同步操作，直到运维人员确认写入进程已退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不是直接绑定挂载该文件。

守护进程在其 SQLite 状态存储中保存加密信封；先前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移源。运行中的守护进程拥有对密钥库的写入权。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略密钥值即可在终端中以无回显方式输入，也可以通过 stdin 从安全来源传入。输入大小限制为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及相互冲突的位置参数/`--stdin` 来源会被拒绝。位置参数传值仍保持兼容，但会发出警告，因为 shell 历史记录和进程参数可能会暴露密钥值。`secret get` 会刻意输出密钥值；请仅在确实需要该输出时使用。

请在项目配置中保留引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制可以限制哪些应用能够接收该密钥值。切勿将凭据放入源文件、前端构建产物或命令参数中。静态加密并不能免除对密钥库口令、状态备份和宿主机账户的保护责任。

远程部署会通过 Xec 的 SSH stdin 通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令参数中。现有的部署租约仍会对这些操作进行隔离防护。节点配置会生成在私有文件（0600）中，以便应用能够独立于控制器重启；该宿主机的管理员可以读取这些文件。迁移输出会经过通用的诊断脱敏器处理，但应用自身仍必须避免打印密钥值。失败或中断的迁移不会自动重试：请在决定是否重新运行之前检查其账本。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（对照 `OMNITRON_DEPLOYMENT_TARGET` 进行检查——请参阅[验证部署回执](./releases.md#deployment-target)），或执行原生的经审查不可变发布版替换：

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

你也可以通过 `omnitron stack start <project> <stack> --release <id>` 直接部署或回滚已构建的发布版。回退到先前的发布版会使用相同的经审查工作流并传入先前的 ID。对于本地堆栈，请参阅[固定本地堆栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 是保留的拒绝命令：它们会以非零状态码退出而不更改任何应用，因为它们原先的按应用路径既无法安装指定版本，也无法恢复更早的构建产物。对应的 RPC 变更也会在修改数据库或进程之前予以拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用产物而不进行分发或启动。要构建包含源码提交、清单和门禁的发布版，请使用 `omnitron release build`。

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

| 命令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 预配并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项会被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前宿主机，或解析已注册的堆栈并显示其本地容器或远程逐节点观测状态。[查看资产清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看单个或全部基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地堆栈的 PostgreSQL 交互式终端或单次执行 SQL。该命令会返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地堆栈的 Redis 交互式终端或在选定数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的堆栈所有者（`OmnitronProject`）审查（`--dry-run`）、执行（在使用 `--keep-infrastructure` 停止应用后配合 `--review` + `--request-id`）或检查（`--status`）迁移；添加 `--release <id> --ledger <file>` 可用于带逐程序账本的已准备本地发布版迁移。在独立生态中不指定 `--stack` 时，按依赖顺序运行工作区 `pnpm run migrate` 脚本。请参阅[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重新创建所拥有的容器。 |

直接基础设施变更需要独立安装环境。对于声明了命名堆栈的项目，请使用项目和堆栈生命周期来预配或移除容器。已纳管节点需要通过集群生命周期协议完成准入。直接容器操作会校验所有权，并在移除前使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线验证 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 查看单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或替换其经审查的修订版本而不覆盖并发修改 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化稳定的经审查请求而不立即执行 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并单次启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从经审查的检查点继续执行而不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执而不分派新任务 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 检查步骤、尝试次数、状态、保留输出以及可选的 shell 回执验证 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据传递，而非源码替换。失败、已取消和已中断的运行都会使状态命令产生非零退出码。有关定义、限制和恢复行为，请参阅[Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不传参数时备份所有本地已置备的栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的洋葱身份密钥 |
| `omnitron backup full` | 遍历此主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥及守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始来源 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（全部）数据库或 `full`（全量）轮次配置定时计划 |
| `omnitron backup schedules` | 显示已配置的定时计划、最近一次结果及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时计划 |

如需将某个本地数据库排除在定期 `all` 或 `full` 轮次之外，请在拥有该定时计划的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每个轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍可捕获所选数据库。

进行资源备份时请显式指定项目和栈。在应用写入方停止期间保留的基础设施仍可寻址。守护进程会校验容器归属并使用其不可变 ID。归档索引会记录项目、栈与存储桶；若原始来源不可用，恢复操作会拒绝执行，而不会转而选择其他栈。不含来源元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复备份需要管理员权限。CLI 与控制台客户端共享 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标的状态，包括未声明存储桶的清单及失败情况。它覆盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈所声明的 `buckets`。显式产物捕获则可以指定同一已置备服务上的其他存储桶。

对象内容通过受控并发度的共享备份流水线进行流式传输。每次操作拥有私有的凭据目录；凭据不会出现在主机命令参数中。仅在传输和归档校验完成后才会发布快照。复制过程中清单发生变化、不支持的对象名称以及在可移植文件系统上发生冲突的名称都会导致显式失败。

此类对象归档仅保留当前字节内容，不保留 S3 版本历史、策略、对象元数据或标签。全量轮次并非跨服务的原子快照。需要应用级一致性时，请先静默写入方。恢复操作会覆盖已归档的键，保持其他键不变，且要求目标存储桶已存在。如果恢复过程被中断，请在恢复写入方之前先对目标位置进行核对修复。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设定统一的截止时间。默认的数据库传输预算为每次转储或恢复 30 分钟。请按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在各个守护进程上进行配置。目标文件以独占方式创建；绝不会覆盖已有文件。在确认发布成功之前，会先同步文件内容及所在目录。如果无法确认发布或索引结果，完整的目标文件会被保留，错误信息中会指明该文件路径及不确定状态。请先检查该路径和备份索引，然后再重新执行操作。

仅当 SQLite 索引持久化确认了相同的身份标识与元数据后，历史 `.meta.json` 记录才会被删除。数据库错误、记录冲突或文件删除失败都会保留源文件以便后续重试。这用于保护索引完整性，但并不验证归档是否能够成功恢复其应用数据。

请求失败、部分捕获以及空捕获轮次都会返回非零的 CLI 退出状态码。恢复及定时计划变更操作需要明确的肯定确认。读取类命令能够区分诊断数据缺失与空索引，并在没有任何备份或定时计划时仍显示未被覆盖的栈。此前失败的定时轮次在原本成功的状态查询中仍会作为警告保留。

`omnitron backup schedules` 会在定时计划及其最近一次结果旁报告实际生效的数据库传输预算以及 `databaseFreshness`（`source: 'postgres-index'`，将已盘点的本地 PostgreSQL 数据库划分为 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 与 `inventoryIncomplete`，这些信息同样包含在 `omnitron backup list` 中）；`--json` 会返回相同的诊断数据。超时超出预算即视为操作失败，绝不会算作成功的部分备份。PostgreSQL 恢复操作会忽略个人 `psql` 启动文件，并在遇到第一个 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已应用到目标库的语句：恢复过程并非单个事务。在决定重新恢复还是改用其他恢复方式之前，请保持写入方处于停止状态并检查目标数据库。

本地 Docker 客户端退出并不代表容器内的命令已经停止。流水线会报告未解决的清理状态，而不会声称进程已终止。数据库预算适用于此守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档各有单独的限制。目前尚未实现按数据库覆盖配置以及经过验证的容器内 exec 终止机制。

### 检查与核对单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们使用与控制器相同的回执，不存在独立的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 用于列出尚未完成的备份和恢复尝试。传入完整 UUID 时，它会读取该次尝试的详情，包括其终态历史记录。检查操作是只读的。取消与核对操作需要管理员权限，并必须提供所检查到的精确修订版本。过期的修订版本会直接失败，而不会拉取更新的版本并重试操作。

`reconcile` 观测同一次执行过程，绝不会重复执行转储或恢复。`cancel` 会请求持有者停止该次尝试，并等待有时限的确认结果。一次成功的核对操作可能会返回状态为 **failed** 的备份：这表示已确认其执行停止，而非已创建归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审阅的尝试会保留其资源占用声明。这两个命令都不会将不完整的归档提升为有效归档，也不会在容器创建未获确认时凭空构造容器 ID。

在包含 `982499fb` 的后端构建中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已经结束；`unknown` 回执表示已超出截止时间，执行状态仍需核对。操作 UUID 将该回执与守护进程诊断信息（包含传输阶段与归档字节数）关联起来。在更早的构建版本中，当回执仅报告 `BACKUP_FAILED` 时，请查找对应的定时轮次或守护进程错误日志。

### 审阅未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器核对无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 来允许发起新的备份，而无需声明旧备份是成功、失败还是已停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份认证的操作者、原因、时间戳以及已审阅的修订版本。其状态仍保持为 `unknown`；既没有完成凭证，也没有经过认证的归档。现有归档及未清理的暂存文件会保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以申领该数据库，而在原生核对确认旧执行已停止或不存在之前，针对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍持有该次尝试或正在准备运行时移交时，会拒绝审阅请求。`backup operations` 会继续显示已审阅的未知状态尝试。

退出状态码为零仅表示审阅决定已提交。若响应被中断，请检查原始回执，而不要使用更新的修订版本重复提交审阅决定。取消和核对操作各自保留独立的结果检查机制。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求所有托管服务已通过正常生命周期停止、所记录的持有者已完成干净关闭且具备原生进程证据，并且所选运行时支持备份审阅。该命令本身**不会**停止服务。采用此路径前请提前准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦审阅记录落盘，运行时选择、后端替换和恢复流程都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用发行版或执行持有者回退到了先前版本，回滚也必须保留兼容的后端。这是一项准入决策，而非对缺失执行回执的修复。

定时计划在守护进程重启后依然保留；但在守护进程停机期间不会运行。活跃的捕获、恢复以及定时保留策略执行会阻塞后端移交。移交准备阶段会暂停定时计划准入，而中止的移交会重新激活已持久化的定时计划。

Omnitron 0.4.9 还对显式 `OmnitronBackups.deleteBackup` 操作进行了隔离保护。归档删除是异步执行的，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复与删除操作会串行执行；彼此独立的归档之间互不影响。仅当文件及其索引条目均被移除后，删除操作才会返回确认。若发生失败，请在重试前检查所报告的 ID：文件可能已被删除，而索引中仍保留着未完成的清理状态。列表查询操作绝不会隐式完成该删除。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册用于集群运维和远程部署的物理机或虚拟机。与 `remote daemons` 不同，节点是 SSH 目标主机，其上可能运行也可能未运行守护进程。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron node list`（别名 `ls`） | 已注册的节点及最近一次观测到的连通性。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（参见下方标志） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（省略时检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从一个已纳管的工作节点入队并验证一次[带标记的测试告警事件](./observability.md#alert-drill)。需要管理员权限。 |

在集群自动化中使用 `omnitron --json node list`。每个节点均包含其完整 ID、端点、运行时、标签以及最近一次状态。状态为 null 表示控制器尚未获取到观测结果。该命令同样适用于旧版控制器。

需要解析原始节点检查结果的浏览器端和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每次观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。读取或编辑节点时，内联密钥会显示为 **Keep stored key**。更改节点的主机、端口或 SSH 账户时，需要显式选择凭据。现有的内联密钥会在启动期间迁移至密钥库（vault）。如果密钥库不可用，则会保留原始凭据以便恢复，且控制器会报告该待处理的迁移任务。

除非提供 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、指标值和规范化后的标签，将保留的源端样本与 PostgreSQL 中的数据进行比对。匹配的样本会被复用；缺失的样本则通过 Titan 的持久存储事务进行恢复。源端仅在该事务提交后才会接受确认凭据。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认值为 `1`，有效范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源端行以及一个 `continuation` 对象。使用 `--after`、`--through` 和 `--epoch` 可从其中的 `after`、`through` 和 `epoch` 字段继续执行。若确认回执失败，请使用相同的游标重试。重复执行已完成的修复不会产生新样本。

源端必须支持对账协议。没有未验证条目的旧版节点会作为空操作（no-op）响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经过评审的维护工作进程；该命令不会静默执行 SSH 代码。请参阅[历史指标对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 标志 {#omnitron-node-add-flags}

| 标志 | 必填 | 默认值 |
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

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码输入提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 则取消且不修改节点。管道输入会一直读取到 EOF；末尾的单个 LF/CRLF 会被移除，空格则会保留。输入大小上限为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式更改，否则提供的密钥属于该节点已注册的认证方式。因此，现有的密钥认证节点在接收密钥口令时无需重复指定 `--ssh-auth key`。

## Webapp（控制台界面） {#webapp-console-ui}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自启动；`-f, --force` 会显式替换归属当前实例的容器 |
| `omnitron webapp stop` | 停止当前实例的 Console 并禁用自启动 |
| `omnitron webapp status` | 读取容器状态及已发布的访问地址 |
| `omnitron webapp open` | 打开 Console；如有需要会临时启动它，但不会更改自启动配置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的 Console 生命周期管理。启动操作会使用正在提供服务的守护进程的本地管理员套接字及其配置的端口和发布策略。状态查询和停止操作会独立检查 Docker，因此后端故障不会妨碍停止其 Console。处于活动状态的已评审运行时更新会锁定 Console 变更，直到其回执进入终态。这些本地生命周期操作使用 macOS/Linux 原生文件锁。

这五个命令均支持全局 `--json` 参数。构建输出包含 `distPath` 和 `durationMs`；构建器子进程的输出会被捕获。启动会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。打开操作会等待系统浏览器启动器完成，并报告 `browserOpened` 以及是否先启动了 Console。

生命周期错误会区分以下状态：`outcome: "not-started"`（例如守护进程未运行）、`"unknown"`（容器操作失败，且可能已产生部分变更）以及 `"applied"`（Console 操作已完成，但后续步骤（例如打开系统浏览器）失败）。`applied` 结果不会触发回滚。请在重试前先执行 `omnitron --json webapp status` 检查状态。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron kb mcp` | 启动面向 AI 助手的 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ------ | ---- |
| `0`  | 成功 |
| `1`  | 常规失败（守护进程不可达、鉴权/RPC 错误、配置错误、门禁检查失败或存在阻塞项） |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配、`cluster status` 上 `OmnitronCluster` 不可用，或 `stack diagnose` / `release status` 证据不完整 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这些退出码足以驱动任意 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 通过管道传给 jq，用于编写各类检查脚本。
- **`omnitron logs my-app -f --grep error`** — 仅针对高频匹配模式进行实时日志追踪。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数需使用带引号的 JSON 字符串。
- **在执行 `up` 之前先运行 `omnitron status`** — 检查当前正在运行的服务，可避免意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** — 切勿解析带样式的终端输出，其格式并不稳定。

## 发布版本 {#releases}

`omnitron release` 用于根据项目和运行时提交构建并验证构建产物。有关构建、认证证明、产物仓库传输及保留策略等命令，请参阅[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可以查看当前技术栈状态、节点可达性、应用数量及其最近一次记录的部署信息。`--json` 会携带相同的证据。退出码 `2` 表示返回结果不完整（包括未上报当前发布版本标识的情况），切勿将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器中的产物与审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会增加一次显式的只读检查，用于核验每个技术栈保留的归档文件、引导程序以及上报的框架构建版本。该操作不会重启应用，也不会更改其启动凭据。归档文件的 SHA-256 与字节数用于标识每个匹配的目录发布版本；任何修改、歧义匹配以及不可用的节点后端都会保持可见。JSON 输出会将这些结果保存在 `installed` 字段中，与已验证的启动回执和审计历史区分开来。引导程序匹配仅属于部分校验，不能作为所有已安装或已加载代码的完整证明。该操作面向只读查看者（viewer）开放，并受限于节点、归档数量及超时限制。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程栈上运行项目的账户工具。`--username` 创建一个账户并将生成的密码存入保险库；`--show` 和 `--census` 用于检查账户。`--remove` 需要指定账户 ID。项目负责提供其角色模型与工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认直接查询网关维护锁（无需读取容器环境变量即可区分传输、数据通道、命令和 JSON 错误）。`on --minutes 15` 设置有时限的锁，`off` 释放锁（区分已停止的网关与失败的容器检查）。传入 `--user-hold <hex>` 与 `--json`（禁止使用 `--minutes`，严格绑定到该栈选定的远程发布版本和已注册接收方）可执行经审查的用户配对维护操作 `review`、`hold`、`verify` 和 `release`。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定应用程序。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入已封装的 Linux 构建。相同的导入会复用不可变目录条目。 |
| `omnitron fleet rollout builds` | 列出目录提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存一个批次并开始资格验证。`--stage` 分发匹配的目录构建。`--apply` 在所有节点通过资格验证后提交计划。`--wait` 跟踪资格验证或激活过程。使用 `--request-id <uuid>` 进行幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动经审查的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划（包括 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每台服务器的结果。使用 `--wait` 持续跟踪。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核查不确定的结果（对照较新的已封装提交进行对账时使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | 已注册 Linux 系统的交付、接收方准入/完成、准备封装及被动阶段栅栏恢复命令。参见 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 用户管理器只读注册、配对交付、计划绑定及一次性驻留交接命令。参见 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨发布版本保留不可变静态资源池。参见[不可变静态资源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用于对遗留基础设施绑定进行双向 Ed25519 + X25519 审批的本地 Unix 套接字托管人工作流。参见[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供程序 CLI 与适配器就绪状态。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。参见 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数。存在未提交更改的工作树需要 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保险库密钥但不打印其值。`--bytes` 接受 16–1024，默认为 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保险库键之间复制值但不打印其内容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要指定 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 检查远程主机服务而不对其进行更改。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。凭据配置键将被拒绝。 |
| `omnitron audit` | 按最新优先顺序列出控制平面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 过滤。使用 `--before-id <entry-id>` 继续翻页；不要同时组合两个游标选项。`--limit` 接受 1–500，默认为 50。 |

账户清理模式由项目自身的工具负责：`--leftovers` 执行清查，`--leftovers rehearse` 在会回滚的事务中预览移除效果，`--leftovers apply` 请求提交移除操作。在应用清理之前，请检查清查结果与项目策略。

集群计划回执会公开每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示它们的 ID、修订版本和资源。已完成的归档仍然可用。已结束的尝试无需取消；发生变更或新增的活跃尝试需要重新审查。自动回滚无权取消在制定计划之后启动的备份。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求选定节点根据其回执恢复捆绑包激活。请使用相关操作生成的回执；恢复并非一次新的发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机拥有的入口。清单驱动的操作使用 `expectedGeneration` 进行比较并交换（CAS）检查，因此过时的计划无法覆盖较新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理设置
- `omnitron --json infra ingress status` — 读取已配置代次和观察到的代次、`ownerRevisions` 以及 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存 + 真实 `nginx -t` 验证（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布 + 回环确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚一个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入之前回滚初始序列号为 1 的遗留源站接管
- `omnitron --json infra ingress recover` — 对账被中断的发布或接管日志

有关清单架构和接管前提条件，请参见[主机拥有的公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控维护窗口，请保留所有者的域名、TLS 和预留端口，并对每条路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者会保留各自的路由。保留之前的代次和维护所有者修订版本以便用于 `infra ingress restore`。仅在私有就绪检查通过后再开放流量。恢复入口仅更改路由，不会影响应用进程或数据。在显式发布或恢复之前，维护状态会在守护进程重启后持续保留。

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

有关密码输入、账户分页和原子角色变更，请参见 [Console 访问](./access.md)。有关独立验证的主机指纹固定、会话所有权和 `Ctrl+]` 断开连接，请参见 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线启用主机上对经过审查的注册信息进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名注册文件。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自运行中守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，带有续页游标 |
| `omnitron access create` | 创建一个账户，密码从隐藏提示或标准输入读取 |
| `omnitron access role` | 比较并交换角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 建立交互式 Shell |
| `omnitron terminal list` | 列出当前调用者拥有的会话 |
| `omnitron terminal close` | 关闭已拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检的变更操作使用观察到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择归档文件或恢复的文件夹；`archive-formats --node <source> --to-node <destination>` 用于探测节点对。有关标志、示例、所有权、限制和恢复的信息，请参见[文件工作区](./files.md)。

栈的 stop/status JSON 包含一个带有逐节点确认的持久 `stopOperation`。丢失的回复视为未确认，CLI 将以失败状态退出，直到每个必需节点都确认停止为止。有关重试、现有分配绑定和升级前提条件，请参见[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 每个组件的作用
- [守护进程](./daemon.md) — `up` / `down` 的实际作用
- [服务参考](./services-reference.md) — 每个 CLI 命令所针对的 RPC 接口
- [Console](./console.md) — 对应的 GUI 界面
