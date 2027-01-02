---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、查看审查所授权的内容，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一二进制可执行文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移可以在没有运行守护进程的情况下执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页遵循 [API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布软件包中更新版本的控制器。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解什么 | 查看位置 |
| --- | --- |
| 是哪份代码发出的请求？ | CLI 版本属于运行该命令的机器，即使是远程请求也是如此。 |
| 整个节点是否都已更新？ | 对比每一行 backend、owner 和 guardian 中的软件包与 Git 提交。backend 交接可能会使其他角色仍停留在较早的构建版本上。 |
| 观测数据是否是最新状态？ | 在解读进程状态之前，先检查 **Owner RPC**、观测数据的时长以及 owner epoch。 |
| 为什么正在运行的应用没有 PID？ | 一个组可以包含多个进程。展开终端宽度并查看缩进的进程行，以了解其名称、状态和 PID。短横线表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 进行健康状态和发布版本确认。在线进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失的证据。如需自动化处理，请请求 `omnitron --json remote status edge`，并检查返回的角色和应用代次（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令。名称仅保留在您的浏览器本地。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取一次快照，然后等待对同一批进程的两次健康观测。将 `reports` 和 `dev` 更改为您的项目和栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 在两次观测之间可能有替换实例上线。CLI 会检查每个进程的代次、PID 和重启次数，以及发布版本、启动和基础设施证据。一旦身份发生变化，就会重新开始新的一对观测。超时不会对栈产生任何更改。

如果缺少前置条件，请在决定启动之前先[检查计划中的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。您也可以在 [Console 中检查相同范围](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量 | 作用 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 机器可读的 JSON 输出；禁用旋转指示器和终端样式 |
| `--version`                               | 打印 CLI 版本 |
| `--help`                                  | 按命令显示帮助信息 |

支持 `--json` 的命令会在 stdout 上返回一条 `{ "ok": true, "data": ... }` 结果；错误则在 stderr 上返回 `{ "ok": false, "error": ... }`。机器输出是一项显式的动作契约。不支持该标志的命令会在**加载或执行其动作之前**拒绝该标志，退出码为 `2`，错误码为 `JSON_OUTPUT_UNSUPPORTED`，且 `outcome: "not-started"`；它们不会先执行操作再对其输出报错。这同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

已声明支持 JSON 的命令如果返回时未提供结果，会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：请在重试前检查状态。有限命令会在退出前校验其输出并排空 stdout 和 stderr，从而确保大型日志导出在通过管道传递给其他进程时保持完整。请同时检查 JSON 结果和退出状态。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **Backend 安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS 监管** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **控制器构建与发布** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓扑** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **应用生命周期与监听** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **信息与系统** | `list` (别名 `ls`), `status`, `config`, `init`, `system`, `audit` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **扩缩容** | `scale` |
| **诊断与存储** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **数据库模式** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **集群编队（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式地将引导依赖声明捕获到私有 SQLite 中。该操作需要管理员（admin）权限，使用受限的独立读取器进程，在返回逐个应用失败信息的同时保留上一次成功的元数据。只读用户（viewer）仍可读取拓扑图。请在应用或依赖重新构建后执行刷新；并使用 `project topology` 或 `topology show` 检查源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可以读取独立拥有的本地栈的已就绪候选版本的声明。管理员可以在上一发布版本运行期间捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 会将栈所声明的 `capacity` 策略与已配置、就绪和计划中的副本数进行对比，并可选择将符合条件的新增项暂存到拓扑草稿中。

`omnitron topology show <project> <stack>` 读取已配置、期望和观测到的部署位置。`export` 会写入可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行验证；`apply <project> <stack> <plan-id>` 接受该目标配置。接受目标配置不会更改可执行配置，也不会运行迁移。请参阅[拓扑审查、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置；`--daemon` 显式选择守护进程数据库。`up --dry-run` 进行预览，`up --to NAME` 选择前缀，`down --steps N` 回滚后缀。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装（standalone installation）。对于集群控制器的模式变更，请使用经过审查的 backend 模式工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行。`backend upgrade <sealed-dist> [--from-check <file>] --check` 用于验证候选产物和回滚产物。不带 `--check` 时，它仅替换常驻模式下的后端。`backend abort <checkpoint>` 在退役前取消准备；`backend recover <checkpoint>` 会拒绝抢占无关的存活后端；当启动选择发布被中断时，它可以协调已验证的后继版本。当公共后端 API 不可用时，可传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）对中断的激活进行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。执行经过审核的恢复（`--review <sha256>`）需要显式指定模式：`--certified-source`（无检查点；用于受管的 macOS 用户安装，其恢复的已准备源已发布就绪证书，随后在 `unconfirmed` 暂挂状态下退出）、`--current-state`（无检查点），或 `--certified-candidate`（需要同时提供位置参数 `<checkpoint>` 以及 `--check` 或 `--review <sha256>` 之一）。在没有 `--certified-candidate` 的情况下将 `--review` 与裸位置参数 `<checkpoint>` 一起传入将被拒绝，以防止检查操作意外执行恢复。

`omnitron backend install <sealed-runtime>` 将已验证的发行版复制到永久存储中而不激活（在管理员接收端安装时会输出 `receiverRetentionProtocol: 1`，当复制前预留检查在复制前拒绝时会输出包含 `kind: 'runtime-copy-refused'` 的 `RuntimeCopyRefused` JSON）。`omnitron backend installation [--recovery] --json` 报告其启动选择、未完成的激活，以及（配合 `--recovery` 时）恢复记录。`omnitron backend select <sha256>` 仅在后端和执行所有者均已停止时才选择已安装的发行版。正在运行的安装应使用 `backend upgrade`；它会在就绪后提交该选择并保留回滚版本。稳定的启动器路径为 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随所选的 CLI，同时保留用于恢复的独立管理引导程序。如果之前的更新使启动器停留在旧发行版上，请使用当前 CLI 运行 `omnitron backend launcher --json`。这会验证所选的已安装运行时，并在安装锁下原子化刷新启动器。它不会选择其他后端，也不会重启服务或应用，且会拒绝未完成的激活。常规的帮助（help）和版本（version）调用会读取私有选择，而不会重复完整的后端产物准入验证；后端启动和状态转换仍会验证完整的封装运行时。

在计划执行所有者重启之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

结果会标识当前发行版、拟议发行版以及迁移范围；传入 `--check-return <selected-sha256>`（与 `--schema-plan` 不兼容）可在一次只读检查（`returnCheck`）中同时验证部署与回退运行时、双向迁移以及实时冷启动基础设施预览。当支持直接冷替换 A→C 时，其 JSON 还会报告 `directPairRestartProtocol: 1`，并为在所有者切换前需要重新投递或回执检查的用户服务控制器受管应用报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。你可以在应用在线时运行此检查。执行选择时，会在后端和所有者停止后在安装锁下重复这些检查。禁用了集群协调的独立受监督工作节点会比较两个发行版中完整的 SQLite 迁移注册表。控制器、已加入集群的工作节点以及没有经证实受管角色的安装会同时比较两个注册表。工作节点迁移发生变更需要单独的数据转换。冷选择检查成功并不代表确立了实时所有者兼容性，该判断请使用 `backend upgrade --check`。

热后端审核要求控制器和守护进程（guardian）支持 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审核的控制器、配置摘要以及确切的备份尝试。执行应用操作时，只能通过其日志修订版本取消这些归属于自身的尝试。候选版本在退役前仍会验证冻结的检查点；审核本身不会发布恢复证书。未知结果和新的备份尝试会阻塞此次转换。独立升级会在该命令中重新进行准入验证；单独的 `--check` 仅用于检查，而非持久化批准。Fleet 和 local-sync 计划会在跨调用期间保留其经审核的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 会记录一份私有转换计划。`omnitron backend guardian apply <plan> [--check]` 会在保留执行所有者和应用程序进程的同时验证或应用/恢复该计划。现有的后端发行版会在更新后的守护进程下得到恢复。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过显式审核的兼容新增项保存计划。`omnitron backend schema apply <plan>` 会在共享迁移锁下应用或恢复该计划。回滚后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将同一已应用的扩展绑定到修正后的候选版本，并检查原始运行时和精确的数据库历史记录。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其两个封装发行版之间执行升级或回滚时，要求使用该精确的已应用计划。旧版桥接、已修改的定义、外部数据库以及本地节点模式转换都会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在已应用主数据库扩展之后进行冷选择。它会检查已发布的私有回执、原始封装发行版、实际数据库以及完整的迁移历史记录。后续候选版本必须具有与计划目标完全相同的主迁移树和节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际执行选择仍要求后端和所有者处于停止状态。`--check` 还会执行常规基础设施审核，并且当仍有其他操作未解决时可能会拒绝执行。

请使用候选版本的 CLI 运行 `backend upgrade --check`。它会在排空或委派之前检查所有者声明的生命周期契约；不兼容的所有者需要进行有计划的所有者转换。当后端报告相关能力时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 在执行所有者崩溃后恢复 {#recover-after-an-execution-owner-crash}

所有者的异常退出可能会使应用程序进程继续存活。新所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一次引导周期内的异常退出回执。在停止存活的应用程序之前，请保留崩溃证据并准备特定于节点的排空与回滚方案。

在使用 launchd 的 macOS 或使用 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔的列表提供所有记录在案的崩溃前应用程序、工作进程及后代进程的 PID，包括非 Node 进程。该计划会绑定进程生命周期、主机引导、已配置的服务、控制器日志以及异常所有者回执。Linux 还会记录已配置的 cgroup；macOS 会记录 launchd 域、原生引导会话、观测到的后代进程及其保留的进程组。该命令仅写入私有计划/封装记录；它不会打开 SQLite、停止服务或向应用程序发送信号。已更改或旧版未封装的计划需要重新准备。

在经过单独批准的排空操作之后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧所有者标识均已终止、两个已配置的服务均已停止、观测到的所有权组为空、所有记录的生命周期均已结束，且内核中不存在执行套接字。未知或不完整的观测结果、发生变更的配置、日志、引导会话或计划都会拒绝恢复。仅可移除已证实失效的旧所有者套接字。原始异常回执会被归档；绝不会修改它来声称发生了正常关机。

在 macOS 上，此项证明涵盖所提供的标识、观测到的后代进程以及保留的进程组。普通 launchd 用户没有与 cgroup 等效的隔离机制：如果一个进程已经脱离并被重新托管给其他父进程，且从未在该队列中被记录过，就无法被可靠地发现。请将独立记录的后代进程纳入其中并审计排空过程；不要将进程名称搜索结果为空当作证明依据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导屏障使用 `kern.bootsessionuuid`，并与进程生命周期检查共享该标识。历史 `kern.boottime` 文本在同一内核持续运行期间可能会发生漂移；时间戳变化绝不能证明发生过重启。即使旧版异常回执的文本有所不同，也需要进行显式协调。新计划会绑定当前的 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新准备。真正正常退出的旧版回执仍然符合常规启动条件。当旧版或格式错误的日志写入器标识对应的 PID 仍然存活时，这些标识会保持未确认状态；诊断信息会说明这种不确定性，只有在确认原生进程已终止后才能继续恢复。

兼容的替代所有者会在启动应用程序之前，在内核锁保护下一次性消耗该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已锁定的文件描述符；进程终止时会自动释放该锁，而无需删除锁文件或信任失效的 PID。持久化的消耗记录还能在最终确认发布失败时防止重放。这些私有记录用于防止意外的竞态条件和中断的恢复操作；它们并不是针对具有相同文件系统 UID 的其他进程的安全性证明。

启动失败需要重新制定计划并收集新的原生证据。不具备此恢复契约的旧版运行时，只有在替代版本完成一次真正干净的关机后才能恢复。在再次发生所有者崩溃后，切勿承诺无条件的旧二进制回滚。目前未实现孤儿进程的自动接管。

请参阅[要求、首次转换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生制品校验。`omnitron runtime update`
负责对本地监管、Console 和已记录栈执行经过审查的过渡。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下，校验封装文件、链接、可执行权限位和主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装经过校验的候选版本，并记录当前安装、栈选择、基础设施和恢复方案 |
| `omnitron runtime update apply <digest>` | 复检并一次性应用该精确的 SHA-256 方案 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要时还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完全观测到正在提供服务的候选版本，而无需停止、启动或重放操作 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入，或在进程过渡后恢复并检查之前的安装 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 针对记录的方案摘要，预览或恢复在运行时更新后推迟的应用 |
| `omnitron runtime update reserve <directory>` | 在不停止运行中服务的情况下预分配候选 Console 容器 |
| `omnitron runtime update discard <directory>` | 释放由此实例记录的未使用的 Console 容器预留 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在 `omnitron --json runtime update` 期间向
stderr 输出以换行符分隔的进度事件。对于干净 Omnitron 检出目录中未变更的开发范围，
`pnpm exec xec update local-auto --status` 会检查当前回执，而
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 会通过 `local-sync`
预览或应用下一个合格提交（在准备固定本地启动之前等待脏的已注册消费端工作树变为干净状态，
并且在没有任何变更时复用前一次 `--dry-run` 中已校验的已安装运行时和匹配的已准备方案）。
设置 `OMNITRON_DEV_BUILD_ENV` 可在可复用的本地构建中将额外的编译器环境变量列入允许列表。

要在本地更新期间查看进度，请运行 `omnitron runtime update status`。
智能体可以使用 `omnitron --json runtime update status --journal`，
即使在守护进程关闭或候选版本不可用时也能读取回执。
`receipt.phaseEnteredAt` 会记录更新器首次进入每个阶段的时间。
如需获取经过校验的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新前，请审查返回的变更范围、就绪条件和恢复限制。
`pnpm exec xec update local-sync --review <digest>` 会执行过渡并可能重启所列应用。
遇到响应中断后，请检查 `pnpm exec xec update local-sync --status`；
切勿重复执行状态不确定的操作。如果候选版本已经在提供所审查的状态，
请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。
恢复使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
缓存目录必须为当前用户私有。对于相同的提交和原生 Node 构建器，Xec 会复用经过校验的
运行时；变更后的检出目录则需要重新准备。在开发检出目录中，它还会发现对应精确提交、
平台、架构和 Node 版本的已完成本地发布构建。
字节会在使用前于本地完成校验，无需再次构建、复制归档或请求 CI。
无效的所选制品会导致校验失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：** 主机准备阶段会保留其已校验目标的进程本地文件系统证明。
复用时会检查每个条目的标识、权限、所有权和变更时间，而无需重新读取相同的内容。
文件、链接或清单发生变更都会使该证明失效；恢复旧字节也无法使其重新生效。
新进程或不同的副本会独立进行校验。序列化的路径和 SHA-256 绝不会成为跳过校验的依据。

打包过程会同时复制最多四个独立包。安装过程会同时刷新最多 16 个常规文件，
随后在后代条目之后刷新目录。每个阶段都会等待其已准入的 I/O 完成后再返回失败，
并且安装仅在校验和持久化均成功后才进行发布。这些上限在减少串行工作量的同时，
不会改变备份、实时状态或回滚准入行为。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage` 会在封装运行时安装完成后
立即返回安装回执。`local-sync` 会返回准备好的方案以供审查。另一个独立进程会回收
临时构建目录。检查清理状态时请保持相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册工作区、
其上次移除尝试、任何错误，以及来自 `$OMNITRON_HOME/runtime/accepted-cleanup.json` 的
`automatic` 验收后清理工作器状态（`queued | started | deferred | complete`，也会作为 `cleanup`
出现在 `xec update local-sync --status` 和 `xec update local-auto --status` 中；
自动退役仅在连续未中断的已验收所有权交接链上释放 `runtime/local-updates/` 中过时的角色引用），
或者运行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
来检查并退役 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时（保护最新的 5 个版本、
最近触及的目录树以及活动/回滚/Docker 引用，在 `policy` / `reasons` 下报告结构化保留原因，
并在校验后退役被替代的 Console 引用）。中断后，请运行
`pnpm exec xec update local-cleanup` 以恢复。干净的本地提交会在 `.runtime-build.lock` 下
复用经过校验的冻结 `node_modules` 目录树（跨独立的 `pnpm exec` 检出目录工作，无需完整
重新安装即可刷新已校验工作区依赖的补丁版本，与校验分开报告安装耗时和变更的缓存输入组，
在严格的嵌套 `verifyDepsBeforeRun=error` 下为单个增量式子路径导出复用封装的工作区链接，
在缺失链接或外部硬链接时于负载读取前快速失败，并在 macOS 上按存储写入顺序读取 APFS 克隆），
构建空间检查会自动检测 macOS 磁盘映像后备卷（使用 `OMNITRON_DEV_CACHE_RESERVE_MIB`
提高 1/64 容量下限，并限制在 1–8 GiB 之间）。支持的 Xec 更新子命令还包括
`xec update revalidate`、`xec update reattest`、`xec update deploy`
（同时支持 Linux systemd 和用户管理器 `kind: 'user'` 策略）、
`xec update host-auto`、
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
（通过独立的已校验操作员封装未确认的直接准备）、
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
（通过独立的续期操作员一次性续期已封装的保留栈启动选择）、
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
（在已验收的直接安装或已校验的历史重定位之后退役过时的 `pending: 'prepare'` 日志条目；绝不用于不确定的应用操作）、
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
（将归档下载与读取锁分离，并在传输失败后复用私有已校验的 GitHub Actions ZIP）、
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
（生成测量已分配 Linux 磁盘使用情况的只读 Pipeline；`capacity` 在不扫描文件树的情况下
为 `/` 和 `/home` 输出只读的 `df` 容量与 inode 报告）、
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
（在 `$OMNITRON_HOME/user-pair-operators/<review>` 下注册经过校验的用户管理器归档，
并支持可选的本地 ZIP 复用），
以及 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
（通过有界范围下载恢复中断的 GitHub 发布准备）。工作器会在移除前检查目录的标识和构建锁。
在整个清理过程中，已安装的运行时和更新回执始终保持可用。

对于运行中的工作，准备阶段是只读的。其方案会列出应用该更新时可能会取消的
由本地拥有的确切备份尝试。恢复操作、未知结果以及未确认本地所有权的操作仍会阻止准入；
它们绝不会被视为成功取消。

在最终校验完成之前，已准备应用的健康状态始终作为验收基线。在执行 `apply` 时，
更差的健康状态会在准入或进程变更之前被拒绝；已审查的方案不会被替换为更弱的基线。
仅健康状态改善会保留原摘要。其他变更（包括应用代次、配置、角色和基础设施）仍需要通过现有检查。
冷启动基础设施预览会校验保留的项目检出网关代次，并使用类型化的 `issue` 代码标记拒绝原因
（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、
`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`），
从而将不健康或未校验的对等服务与网关本身区分开来报告（并且未变更实时分配上的 `probe-pending`
可以在启动后观测期限内稳定下来）。
这并不会使工作器轮换与早期的方案兼容。请参阅
[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留其完整的完整性摘要。在比较其重启意图时，仅排除项目的 `loadedAt` 时间戳，因此重新加载相同的定义不会使计划失效。配置、启动顺序、环境、发布版本选择以及所有者/清单身份均保持绑定。

最终验收会在统一的 15 分钟期限内观测角色、应用、健康状态、源码监听、保留的启动定义、Console 以及原生容器。明确处于挂起状态的启动或就绪观测可以在该时间预算内完成收敛。如果意图发生变更或出现外部所有权，系统会立即拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选实例。请检查回执并协调完整的服务状态，或请求恢复；这两种操作都不会重复执行不确定的启动。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的时间预算。当子系统提供了挂起的观测结果时，`details.lastObservation` 会标明其阶段、原因以及已报告的 PID。当你离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可以标明挂起的 Console 发布。`applications` 观测可以指明正在等待新进程代际的应用。

应用经过审查的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建版本中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建产物必须与计划匹配。回执会在 `consoleAllocation.target` 中记录分配开始和结束的时间。一旦旧的 Console 释放其地址，控制器便会启动同一个容器，并通过 HTTP 读取其构建戳。丢失的 Docker 响应会根据已记录的 ID 进行协调对账。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在服务停止完成时，其原有的 nginx 容器仍然占用着 Console 名称和端口。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用启动。相同的错误也可能会阻塞该构建版本上的恢复操作。在安排运维人员协助恢复之前，请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供服务的构建版本。在服务身份确立之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监管关闭后验证是哪个容器持有公共名称。在启动所选控制器之前，它会通过完整的 Docker ID 释放经过审查的前任容器。如果 Docker 丢失了响应，恢复流程会使用同一份退役回执观测该 ID。如果公共名称处存在不同的容器，则会阻塞该操作。重新检查已就绪的分配会保留其首次就绪的时间。

在准入阶段，控制器会暂停新的备份，并可取消计划中列出的未完成尝试。已经完成的尝试会被直接观测而不会重放。随后，在停止任何进程之前，控制器要求提供全新的恢复证书以及未变更的重启意图。如果出现新的备份尝试或活动修订版本发生变化，则需要重新审查。当前提供服务的控制器会为此准入契约通告 `runtimeRestartAdmissionProtocol: 1`。

这种暂停状态在后端替换后依然有效：新控制器会在恢复调度计划和允许备份生效之前读取同一份原生更新回执。在 `accepted`、`rolled-back` 或 `aborted` 持久化后，即使 CLI 响应丢失，已保存的调度计划也会恢复。在保持暂停期间，单个作用域观测器会在一秒后重新检查回执。它绝不会清除未知的备份声明，也不会改写运维人员的调度计划。`omnitron backup schedules` 会报告该暂停状态；其 JSON 中的 `admission` 字段包含更新摘要/阶段，或者在证据缺失或无效时包含 `unconfirmed` 原因。

如果准入在关闭前失败，更新会释放其自身的暂停并记录 `aborted`；应用会继续运行而无需回滚重启。释放确认丢失会在回执中保留 `draining` 状态。恢复该阶段只会释放同一计划的准入控制，而不会停止或还原应用。`omnitron backend status` 会继续报告所有活动和恢复阻塞项。

回滚后端也必须支持经过审查的栈启动，除非每个栈都已经具备完全匹配的已保存基础设施保留审查。安装新的候选版本并不会将此能力添加到先前的运行时中。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的过渡。在审查并激活该过渡之后，再重新准备 `local-sync`。仅限后端的步骤会保留所有者和各个应用；随后的本地计划会涵盖它们的重启，并保留已升级的后端用于所有者回滚。有关其范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式验证器会从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会针对已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数，并接受一个可选的 `readDetails` 回调，该回调会在摘要验证与最终的单次新鲜度检查之间执行。发生变更的快照会使证明失效；它并非用于执行或激活的持久授权。

## 追踪部署 {#trace-a-deployment}

打开 **Projects → Deployments**（项目 → 部署）并选择目标栈。将发布 ID 和接收方与你正在跟踪的操作进行匹配。传输完成仅确认已送达。在关闭窗口前，请检查每个代际的启动情况和健康状态。

| 阶段 | 命令与凭证 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 会为所选发行者以及固定的项目和框架提交生成一个流水线（Pipeline）定义。请在保存前审查其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义（包括环境变量值）。请妥善保管输出结果，避免泄露。使用 `omnitron pipeline status <runId>` 查看某次执行的状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 用于验证已注册节点上已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 会使用该物理验证运行。随后 `omnitron stack rehearse-migrations <project> <stack> <release>` 会在该私有副本上运行经过审查的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 会生成一个绑定到回退发布版本、探测提交以及 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 会报告目标环境是否接受该发布版本。请在停止任何服务前审查其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。协调对账会读取回执。仅凭响应丢失本身，无法判断接收方是否已经采取了行动。

- 对于选定的发布版本，请使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的代际**。请提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止操作，请使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与已审查的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览在前置条件失败后被跳过的应用。请在提供 `--review` 之前验证建议的应用列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请通过具备资质的检查器使用 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令为 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测结果并核实主机与重启证据。

`omnitron service recover-installation` 会审查已失效的安装程序及其租约。仅在已注册的实例上退役经过审查的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流的一部分。请将其回执与该次运行一并保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。会自动在当前工作目录或任意上级目录中探测
`omnitron.config.ts`。

| 选项 | 作用 |
| --- | --- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动探测） |
| `-f, --foreground` | 在前台运行守护进程，附加到终端或进程管理器 |
| `--no-infra` | 跳过 Docker 基础设施配置与启动 |
| `--no-watch` | 在整个守护进程范围内禁用文件监听 |
| `--master` | 首次运行：配置为集群中的 master 节点 |
| `--slave [host:port]` | 首次运行：配置为 slave 节点；可选指定 master 地址 |
| `--webapp` / `--no-webapp` | 切换是否自动启动控制台界面 |

前台启动会将控制权交还给守护进程生命周期，而不是 CLI 退出处理程序。初始化完成后，该进程会继续提供 RPC 服务，由 Titan 负责其关闭流程。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅停止由此独立安装实例拥有的所有托管项目、栈以及基础设施容器。仅输出文本内容（在启动前若指定 `--json` 或 `OMNITRON_OUTPUT=json`，会直接拒绝并以退出码 `2` 退出），若关闭失败或无法连接到守护进程，则以非零状态码退出。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具可用性、已配置的构建器容量、活动和排队中的任务，以及对共享存储发布的支持情况。支持 `--json` 选项，可用于 CI 或流水线卡点检查。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建任务，可选择仅限某个已注册的 `[project]`。支持 `--json` 选项，适用于智能体或 CI 客户端。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建任务，包括其检查门禁、进度以及最近一次错误。传入 `--follow` 可持续观察阶段转换直至任务结束；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个正在排队或执行中的构建任务，不会干扰其他项目占用的槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与控制台部署对话框相同的只读方法，读取本地或远程栈的部署准入决策。支持 `--json`，若被拒绝则以非零状态码退出。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：在同一个属主和保留的容器上审核应用重启 |
| `--add-application <name>` | 配合 `--infrastructure preserve`，在支持 `stoppedStackReconciliation` 的接收端上审核添加一个独立应用（无启动依赖或迁移） |
| `--return-expansion <digest>` | 配合 `--infrastructure preserve`，审核从单应用扩展状态回退（将生成的审核摘要传给 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新校验精确的已准备替换源 |
| `--recovery-release <id>` | 审核已通过资格验证、可在迁移后结构上执行写入的回退版本 |
| `--recovery-run <uuid>` | 恢复版本的原生资格验证运行 ID |
| `--recovery-probe <commit>` | 已通过资格验证的应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查受监督的应用以及增量迁移的首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。仅输出文本内容（拒绝 `--json` 和 `OMNITRON_OUTPUT=json` 并返回退出码 `2`；如需结构化的存活性检查，请使用 `omnitron --json status` 或 `omnitron --json health`）。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。该命令不会执行优雅的应用排空；操作后请检查正在运行的进程及属主回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台的进程服务。在常驻模式下，属主负责保持应用持续运行，而独立的 guardian 负责监督后端。在耦合模式下，守护进程同时拥有应用进程，因此其故障可能会中断应用运行。操作系统级监督与应用级监督各自承担独立职责。

| 命令 | 作用 |
| --- | --- |
| `omnitron service install` | 注册操作系统监督服务；常驻模式下要求后端与属主均已停止 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的属主/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 独立于所选 guardian/后端，准备一个已安装的属主版本 |
| `omnitron service initialize-system-slave [review] [--check]` | 当系统和用户级 systemd 管理器均报告两个角色均不存在时，检查（`--check`）或仅初始化空 Linux 安装实例的常驻 slave 策略（含 `executionHost.enabled: true` 的 `config.json`） |
| `omnitron service publish-initial-system-plan [review] [--check]` | 在执行 `service install --scope system --prepare` 后，检查（`--check`）或在空 Linux 安装实例上发布首个私有常驻监督记录（`supervision.json` 与 `execution/`） |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Root 运维命令（在不含 `OMNITRON_HOME`、`NODE_OPTIONS` 或 `NODE_PATH` 的洁净环境中运行），用于审核、安装或观察首个已停止的 `/etc/systemd/system` 单元对；处于 `partial` 状态时以 `1` 退出 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 由专用 Linux 服务账户发布其已校验的监督记录并保留前序记录。 |
| `omnitron service system-pair <action>` | 由主机管理员审核、安装或启动专用的 systemd 单元对。安装与启动操作必须提供精确匹配的审核摘要。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在专用 Linux 服务身份下读取两个保留的运行时预览。 |
| `omnitron service system-transition <operation>` | 监督已审核的 systemd 单元对转换过程（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`、`retire`）；当替换不兼容且被拒绝的直接运维程序时，`--recovery-review` 接收前序 `prepared.json` 的 SHA-256，而 `--retention <hex>` 驱动 `retire` 在确认冷更新后移除被取代的运行时（隐藏命令 `omnitron service system-seal` 用于封存未确认的直接准备状态；隐藏命令 `omnitron service system-revalidate` 用于单次续期或观察已封存的保留栈启动选择）。 |
| `omnitron service receiver-completion --request <base64url>` | 通过独立检查器从保留的已验证源完成未解决的被动接收端安装，无需重放上传。 |
| `omnitron service receiver-retention --request <base64url>` | 在常规后继版本安装完成后，仅清理先前的被动接收端暂存目录中已验证的重复 `source/` 和 `runtime.tgz`。 |
| `omnitron service user-enrollment --request <input>` | 只读的 Linux 用户级管理器注册状态检查（必须指定 `--json`；不会签发租约质询或执行变更）。 |
| `omnitron service user-operator <operation> --review <digest>` | 在有效的 Fleet 租约下接收或检查已通过资格验证但尚未激活的 Linux 用户级管理器运维程序（`inbox`、`place`、`inspect`）。 |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 在有效的 Fleet 租约下准备 Linux 用户级管理器提案，不执行任何变更。 |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 在已注册主机上绑定已验证的运维程序和 Fleet 用户计划（或检查保留的审批记录）。 |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 在有效的 Fleet 租约下执行一次（`execute`）或观察（`observe`）精确获批的用户级管理器命令（隐藏命令 `omnitron service user-pair-maintenance --selector <hex>` 用于处理已审核的网关暂停状态；隐藏命令 `omnitron service user-pair-retention --request <hex>` 用于在确认冷更新后退役被取代的 Linux 用户作用域运行时）。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系统级交付转换期间检查或恢复旧版被动暂存屏障 |
| `omnitron service recover-installation` | 检查或恢复中断的操作系统服务安装 |
| `omnitron service uninstall` | 停止受监督的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在进行监督及其报告的状态 |

准备阶段默认将两个角色都指向所选的已封存运行时。`--owner-runtime`
可通过完整的 SHA-256 选择另一个已安装且经过验证的属主。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审核的停机之后，使用相同的属主哈希、所选后端哈希以及服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可以审核不同的已安装角色组合。保存的计划必须仍然属于同一实例、执行目录、作用域以及原生服务；其经过验证的私有环境变量会被完整保留，包括当前 shell 中缺失的密钥。无效的已保存记录会拒绝准备操作。安装过程在运行时操作锁下保持严格的角色匹配，并要求进程已停止且原生服务处于静止状态；仅缺少 PID 文件并不足以判定停止。它不会自动停止服务、选择回退版本或升级旧属主的能力。仅更新后端时请使用 `backend upgrade` 并保留当前属主。

| 平台 | 作用域（`--scope user\|system`） | 写入内容 |
| --- | --- | --- |
| macOS | `user`（master 默认） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下另加 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下另加 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下另加 `omnitron-owner.service`） |
| Linux | `system`（slave 默认） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下另加 `omnitron-owner.service`） |

**重启遵循仅崩溃重启策略（crash-only）**，因此 `up` 和 `down` 仍保持原有语义。优雅执行的 `omnitron down` 会以状态码 0 退出并保持停止状态；发生崩溃或收到 `SIGKILL` 而异常退出时，进程会被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装系统服务并不会剥夺你使用 `down` 停止服务的能力。

在耦合模式下，系统监督器运行的是与 `omnitron up` 所派生的相同的 `daemon-entry.js`——即同一条守护进程代码路径配合两种启动器——并且该入口点持有一个单实例 PID 防护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 开始，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源码文件未发生变更，修复后的包安装也会重新解析。CLI 和 RPC 仅在应用确认上线时才报告成功；在重试之前，请先检查失败或正在进行中的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费方工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并进行监听；`--stack <name>` 启用对所监听本地应用的刷新；`--reuse-only <digest>` 复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经过审阅的基础设施上启动已停止的本地工作树并继续监听。添加 `--no-watch` 可执行单次运行。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 验证导入并显示当前活跃的来源。对于栈，将其 SDK 输出和当前所有者代次与已记录的刷新回执进行比对。`--explain` 会对本地注册表元数据、检出修订版本/目录树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新的 macOS 回执会绑定 APFS 卷 UUID 与 inode）运行离线诊断，且不联系所有者（`admission: "not-checked"`）。支持全局 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未变更的已接受注册表 SDK 上确认一次全新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），而不影响其他栈。接受与仓库对象格式匹配的完整小写 SHA-1（40 位十六进制）或 SHA-256（64 位十六进制）消费方提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在消费方提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 核对所有者检查已记录的 SDK 启动。省略 `--check` 以确认已获认可的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费方停止的情况下审阅当前文件。`--review <digest>` 接受已审阅的状态，并将早期不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 恢复或准备经过审阅的冻结注册表 SDK 切换，并附带显式的回滚产物（验证完整的 SHA-1/SHA-256 消费方对象 ID；在没有先前 SDK 回执的首次切换中，可在 `plan.before.rollbackPatch` 下保留一个已提交的精确 `@omnitron-dev/prism` 补丁用于回滚；当检查固定了不同 pnpm 版本的对等本地项目时，请将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 二进制文件的绝对路径） |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节内容和依赖绑定，而不进行重新构建或安装 |

每个命令均接受 `--project-dir <path>` 参数。开发者选择仅作用于本机。
监听器在 `sdk dev` 的前台运行；保存选择并不会创建后台监听器。
请保持该命令运行，或在退出后恢复运行。

`recover` 要求存在具有已验证文件所有权的保留切换记录，且源码应用已停止。
指定 `--stack` 时，它还会检查所指定的本地栈。如果某项构建或安装中断前
未记录某些编辑或输出的所有权，它将拒绝覆盖这些无关修改或输出。恢复操作
仅还原字节内容和绑定关系，不会重启应用或证明其已就绪。在恢复工作前，
请先检查 `sdk status` 及已审阅的栈状态。

从 Omnitron 0.4.9 开始，`sdk status` 还会验证当前的 Turbo 构建输入、
原生 Node 生产器以及输出摘要。仅当它们与已保存的构建检查点匹配时，
才会报告为当前构建。源码或依赖项发生变更、构建未完成或检查点较旧时，
均需要运行 `sdk dev` 重新构建；检查操作永远不会安装、构建或重启应用。

对于正在运行已确认注册表 SDK 安装的栈，`sdk status --stack` 还会验证
由一系列已接受的 `local-sync` 运行时更新所产生的新应用代次（当链接的
`registeredPath` 解析为其物理 `root`，且服务代次、所有者 ID、保留的停止 ID
以及清单在准备、准入、恢复和接受各阶段均匹配时，使用 `runtime update prepare`
附加的只读 `registrySdk` 基线）。`registrySdk` 仅作为 `sdk status --stack` 的
基线依据——它绝不会修改安装回执，也不会授权 SDK 选择、恢复、对账或迁移，
且不能由中止的计划、回滚、普通停止/启动、`preservationRenewal` 或已变更的检出签发。
在 SDK 保留期间，进度行最多每 2 秒（以及在 `verify` 阶段一次）
报告一次已完成的常规文件数、符号链接数和逻辑 MiB 数。

SDK 监听使用 Xec Loader 进行文件系统监控。从 Omnitron 0.4.9 开始，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要构建。请在 Turbo 中声明构建输入，包括生成器与共享配置。不受支持或无边界的监听根目录会生成明确的错误。系统会检测原子保存、合并变更，并在构建完成后处理构建期间所做的编辑。生成的输出和已安装的依赖项不会触发重建循环。取消操作会关闭监听器并等待当前活跃构建完成收尾。
另请参阅[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

一个*项目*是指包含多个命名栈的单个仓库。只需注册仓库一次；
子目录配置会向该所有者贡献栈。有关组合与安全合并的详情，
请参阅[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一个仓库（仅需一次） |
| `omnitron project configuration list <project>` | 列出所拥有的配置来源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入每个源栈；可选参数 `--registration` 可保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 将已导入的来源恢复为独立注册项，而不重启应用 |
| `omnitron project topology`（可选项目名，`--stack <name>`） | 已配置的依赖关系与覆盖范围警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导配置并报告其基础设施需求 |

别名：`omnitron proj` 与 `omnitron project` 用法相同。

## 堆栈管理 {#stack-management}

*堆栈*是项目中的命名环境（典型值：`dev`、`staging`、`prod`）。堆栈将部署和基础设施的作用域限定为项目应用的一个子集。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 所有项目中的全部堆栈（可使用 `-p, --project` 筛选） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新堆栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除堆栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 堆栈内各个应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 每个堆栈、节点和应用的最新远程传输观测记录，包括其操作 ID 和所有发行版 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理员预览或确认[已保留的容器观测记录](#revalidate-local)（`--checkout-restart` 用于桥接早于检出网关重启恢复机制的旧版本地后端）。保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在带有已保留容器的运行中本地工作树堆栈上，预览或确认[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后审查本地网关变更（不启动应用）。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储中获取缺失的发行版、检查目标准入，并在本地或远程堆栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动堆栈。显式指定的发行版将成为持久化的本地选择，后续启动会复用该选择。搭配 `--infrastructure preserve` 时，`--add-application` / `--return-expansion` 用于应用或回退单应用扩展。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地堆栈并清除其发行版选择。仅限发行版的堆栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认集群停止的节点上恢复保留的发行版。部分成功或未确认的结果将以非零状态码退出。可在 `--json` 输出中查看各个节点的状态。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器，同时保留数据卷。添加 `--keep-infrastructure` 可仅停止应用而保留容器和归属权。执行时请使用相同的模式与摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停止还会禁用自动恢复应用，并保留所选的发行版。后端或所有者重启不会再次启动它；请使用显式的 `stack start`。两种停止模式共享相同的权限、审查、执行栅栏（execution fence）以及逐节点回执。无法确认保留状态的旧版远程节点会阻塞准备阶段，而不会收到破坏性的回退操作。请参阅[已确认的堆栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启之后 {#revalidate-local}

如果同一批容器再次恢复健康，但观测到的代次（generation）发生了变化，管理员可以在运行中的后端上审查相关证据。这要求本地堆栈已注册且拥有其基础设施、具有保留的分配记录，以及存在有效的保留启动批准。

```bash
omnitron --json stack revalidate sample dev
```

对比预览中的项目、堆栈、容器 ID 及变更内容。在决定是否确认之前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 批准仍然匹配 | `unchanged` | 已保存的启动批准保持当前有效。 |
| 仅原生观测记录存在差异 | `renew` | Omnitron 使用该观测记录续期批准。 |
| 无法从新证据中复现先前的启动 | `separate-review-required` | 监控系统接收新的观测记录。已保存的启动保持不变。 |

如果启动本身需要单独审查，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要进行确认，请将精确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。这会再次检查容器。如果出现替换容器，或所有者、配置、入口绑定发生变化，则会阻止确认。这两个步骤都不会启动应用、置备容器、选择发行版或运行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在独立拥有基础设施、带有已保留网关容器且正在运行的本地工作树堆栈上，管理员可以审查并重载两个不同的 40 字符 Git 提交之间变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`），无需停止应用或替换容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览命令会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件是否与 `--to` 匹配，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（当此前已确认的重载仅等待监控协调时为 `"adopt"`）以及一个 64 字符的 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一份私有的意图回执，发送一次 `HUP` 信号，等待同一 master 进程下的替代 worker 进程就绪，并且仅当 `launch` 为 `renew` 时才续期已保存的启动批准。如果在确认期间丢失了 RPC 确认响应，CLI 将以非零状态码退出并输出 `outcome: "unknown"`，且不会自动重试；在采取下一步操作前，请先检查堆栈并重新执行预览。

对于已禁用的本地堆栈，请结合当前已完成的 `--keep-infrastructure` 停止操作使用 `--retained-stop <uuid>`（在没有活动基础设施监控器运行时进行的冷网关停止，会在 `stack stop --keep-infrastructure --dry-run` 中设置 `coldGateway: true`，并要求独立的清单确认以及显式的 `--review <digest>`，同时记录 `retainedGatewaySha256`）。`--revalidate` 与 `--retained-stop` 互斥，且 `--retained-stop` 必须为小写 v4 UUID。请核对每一个保留的容器 ID、启动时间和 Lua 哈希值。添加 `--review <digest>` 时须保持相同的提交与停止 UUID。预览和确认均会报告 `savedStart: null` 和 `launch: "separate-review-required"`。应用将保持停止状态。网关回执并不授权执行 SDK、备份或数据库迁移操作。

### 保留基础设施重启 {#restart-with-preserved-infrastructure}

对于已保留的发行版，请在执行前检查保留启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审查的停止操作之后，使用返回的摘要执行该次精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发行版准入和原生基础设施证据。它会跳过置备、初始化配置、迁移、静态资源上传和环境置备；若存在不匹配，则会拒绝启动。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审查。

`stack stop --keep-infrastructure` 会持久化选择保留策略。普通的启动或自动启动无法静默将其替换为协调（reconciliation）。显式的 `--infrastructure reconcile` 是一项需要单独审查的置备、初始化配置与迁移操作。有关职责边界，请参阅[基础设施归属权](./infrastructure.md#infrastructure-ownership)。

在首次启动之前或更改环境之后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同样的报告也会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能伴随计划中的创建/下载）；`1` 表示发现阻塞项；`2` 表示证据不完整或请求失败。前置条件检查通过并不代表数据库迁移或应用启动必然成功。该操作不会执行任何置备或迁移。

本地 Docker 检查包括已声明的容器归属权、规格变更、健康状态、镜像与命名卷可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查仍明确处于未完全覆盖状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置采用守护进程当前加载的配置；编辑项目配置文件后请重新加载配置。

### 将已停止的堆栈迁移至已审查的节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合条件的构建机器上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取该发行版与接收方的公开宿主机配置及单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 对已安装的私有配置进行鉴证，并在 Linux 接收方上授权一次短时效的被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的凭据安装已审查的宿主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审查已停止堆栈的发行版与接收方。将返回的摘要传递给 `--review` 即可记录该部署位置（使用 `stack confirm-start --journal-run <ids...>` 确认启动）。 |

部署位置决策用于确定目标位置。启动后请验证运行时健康状态与应用数据。[发行版生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态（存在时会输出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，使用 `omnitron watch resume <app> <receipt>` 恢复该注册以监听后续变更。

这些命令接受 `[app]` 参数。未指定应用时，它们将作用于**所有**受管应用。

`start`、`stop` 和 `restart` 仅输出文本，并在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需以结构化形式查看执行后的应用状态，请使用 `omnitron list --json`。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定名称的应用。全量启动还可以启动已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止所选应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止并重新启动 |
| `omnitron reload [app]` | 对指定名称的 bootstrap 应用按顺序重载受监督的子进程，在首个子进程失败、身份变更或 30 秒健康检查超时时中止。传统应用会执行重启。当前的批量命令会触发完整重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限定到单个进程组。已存在的应用会使用其已注册的启动定义，即使在项目重载之后也是如此。如果两个栈共用了同一个短名称，操作员必须选择完整名称。当缺失已注册句柄时，start 和 restart 会接受来自匹配项目与栈的声明。如果指定名称的启动操作无法连接到守护进程，则会报错退出。使用 `omnitron up` 启动守护进程时，也会同时启动其已配置的栈。使用 `omnitron stop all` 可作用于所有受管应用。这些操作需要守护进程处于可响应状态。在收到守护进程不可用的提示或连接断开后，切勿盲目重试，请务必使用 `omnitron list --json` 确认实际观测到的应用状态。使用 `omnitron down` 可显式关闭守护进程。

指定名称的 `stop` 仅控制当前进程组，**不会**在已启用的栈中持久化排除该应用。后续的栈启动或开机恢复仍可能再次启动该应用。不要将成功的停止回执视为端口或工作负载身份会一直保留给替代进程的保证。`stack stop` 记录的是**整个栈**的持久化意图，不能替代在同级应用保持活跃时单独排除某个应用的操作。[作用域所有权契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离护栏，但公共的单应用生命周期目前尚未对外暴露该保证。

## 信息查询 {#information}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 每个应用占一行，随后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、主节点、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录写入初始化模板。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式覆盖需要传入 `--force`。自 Omnitron 0.4.15 起，`--automation`、`--database` 和 `--service` 可为新建的[项目启动模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请遵循[注册指南](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每一条缩进行对应应用进程拓扑中的一个条目，其中有两列传达了单个数字无法表达的信息。

进程池条目（声明了 `instances > 1` 的条目）会运行多个进程，而该行仅显示其中一个 PID，因此还会同时显示实时工作进程数量：`transform (worker) ×2`。当该数量偏离拓扑声明时，会以黄色显示为 `×1/2`；`doctor` 也会将该偏差报告为一项诊断发现。

当没有任何机制统计该行的重启次数时，`RST` 会显示为 `-` 而不是 `0`。监督器按子进程维护重启计数，而进程池本身并不是监督器的单个子进程，因此对于进程池行，如实反映的结果就是“未追踪”。如果显示 `0`，则会让“从未重启”和“未纳入统计”看起来毫无区别。

`UPTIME` 表示该行所打印 PID 对应进程的运行时长，而非整个应用的运行时长。在一个已运行一周的应用下，如果某个子进程在一小时前刚重启过，其显示值仍为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与 Console **System** 相同的有界采集器。指定名称的节点会通过已认证的网格进行查询。JSON 输出包含目标节点、采集耗时、完整性以及完整快照。可检查 `snapshot.unanswered` 以了解各个采集器的失败情况。退出码 1 表示读数不可用、已过期或仅部分完成，或者主机时钟超前过多。即使如此，JSON 中仍会包含所有已成功采集的测量数据。

栈启动也会通过 JSON 暴露其执行结果。`outcome: "confirmed"` 要求栈处于运行状态、每个已上报的应用均在线，且不存在缺失的基础设施或节点。部分成功的响应会包含受影响的资源并设置退出码 1。传输超时会使结果处于未确认状态。在重复发起请求前，请先检查栈与部署历史。

## 监控 {#monitoring}

常驻模式使用独立的所有者服务和后端守护服务（guardian）。有关准备工作、崩溃恢复、系统作用域以及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

追踪日志。省略 `[app]` 时将读取守护进程自身的日志。

| 选项 | 作用 |
| ------ | ------ |
| `-f, --follow` | 实时流式输出新增日志条目 |
| `-n, --lines <N>` | 显示最近 N 条日志（默认 `50`） |
| `-l, --level <lvl>` | 针对 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低严重级别。使用 `unknown` 或应用自定义级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--status` | 显示本地采集、持久化队列及数据库提交状态 |
| `--node <name-or-id>` | 从单个已注册远程节点读取同步复制的记录；绝不会回退到本地文件 |

在生产环境排障时请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与 Console 相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 则表示查询本机。JSON 输出会记录日志来源和节点；结果为空并不能说明没有发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表盘，实时显示各进程的状态、CPU、RSS 内存以及重启次数。按 `q` 退出；拒绝 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成的守护进程与应用综合健康报告。省略 `[app]` 可查看完整的守护进程摘要；支持 `--json`，当整体状态为降级或不健康时返回非零退出码。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器以及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置文件检查聚合等待事件、表计数器、整库 `databaseBytes`、关系表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小与扫描次数 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或 Console 中分别重置指标和运行日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可以使用 `--dry-run`（默认行为）预览所选历史记录的数据量。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要传入小写 v4 UUID，且彼此之间或与 `--dry-run` 均不能同时使用；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数都会被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库（`public.metrics_samples` 和/或 `public.logs`）中所有应用的对应历史记录，包括同步副本。审计记录、同步回执、日志文件、备份以及远程数据库会保持不变。重置完成后，队列中或新产生的条目仍可能继续出现。

请在两分钟内，于同一会话及相同作用域下使用 `--review <uuid>` 进行一次确认。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时请使用相同作用域配合 `--receipt <uuid>` 进行查询，而不要重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状况、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应无法覆盖失败的应用级检查。未指定应用名称时，检查范围涵盖所有本地应用以及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取同样的结构化报告。当任意一项检查处于降级或不健康状态时，人类可读模式和 JSON 模式都会以状态码 1 退出；JSON 输出会保留各项检查结果及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，以发现尚未纳入注册表追踪的 Omnitron 受管进程与容器。这在接管现有节点集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整正在运行的 bootstrap 应用中某个已声明进程池的规模。进程名称为必填项；传统应用和单例进程无法调整规模。数量必须为正的安全整数。固定规模进程池接受从 1 到其配置的 `maxInstances`（若未配置最大值，则为声明规模）之间的数值。自动扩缩进程池则保留其声明的初始规模作为最小值，并使用其配置的最大值（若省略，则为初始规模的四倍）。

该操作会在应用重启前改变运行时的成员数量，但不会重写应用配置；重启后将恢复为声明的规模，且自动扩缩容仍保持启用。结果会报告所选进程池的实测数量。面向智能体时，`omnitron --json scale <app> <count> --process <name>` 会返回请求信息、实测结果以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请先检查该进程池的状态再进行重试。

所有者进程必须声明支持 `processPoolResize@1`。较旧版本的所有者会在不改动应用的情况下拒绝该请求。仅更新后端并不会为正在运行的所有者进程添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面检查，报告发现的问题、定位问题的依据以及修复这些问题的命令。

它会直接读取数据库，而不是通过守护进程查询——因为即使模式（schema）已经丢失，守护进程仍然可以正常响应 RPC 请求。

**检查范围。** 每条诊断结果的 `id` 均以其所属区域作为前缀，下表所列即与命令输出中的区域列表一致：

| 区域 | 检查内容 |
| ---- | ---------------- |
| `daemon` | 是否响应、响应速度、近期是否发生过重启，以及是否正在聚合指标 |
| `app` | 托管应用及其子进程，以及它们声明的端口与实际响应端口是否一致 |
| `disk` | 实例文件系统的可用空间以及 Linux RAID 或 NVMe 健康状况。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其原生探针的新鲜度（`infra.health-probe`）、存储/MinIO 容量余量与作业策略覆盖情况（`infra.minio-capacity`、`infra.storage-reserve`、`infra.storage-job`、`infra.volume-capacity`、`infra.volume-comparison`）、其发布端口，以及已脱离技术栈的容器 |
| `db` | 可达性、守护进程所需的表、待执行的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小与膨胀情况（包含最早数据行的存留时间，以及用于预览清理的 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 提示） |
| `build` | 源码比构建产物更新、从未构建过的源码，以及版本早于当前所运行构建产物的守护进程 |
| `webapp` | 控制台是否正在提供服务，以及其代理是否能够连通守护进程 |
| `logs` | 某一条消息在当天错误中占主导地位；虽无单条主导消息但重复日志占比过高；日志行被重复存储；某项操作正在被无限制重试 |
| `alerts` | 已启用但表达式永远不会触发的告警规则 |
| `metrics` | 是否能接收到任何 CPU 或内存读数 |
| `project` | 每个已注册项目的配置（直接从文件读取，而非通过守护进程） |
| `auth` | 哪些 RPC 方法在无凭据的情况下仍会响应，以及守护进程是否可从本机之外访问 |
| `doctor` | 自身执行失败的检查项，确保任何检查盲区都不会被静默忽略 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读的 JSON 输出（见下文） |
| `--volumes-only` | 按需检查已挂载的卷（按套接字指纹、设备和文件系统 ID 分组，并检测 `capacityVaries`） |
| `--compare-volumes <file>` | 将当前已挂载卷的观测结果与已保存的 `--volumes-only` JSON 快照进行对比 |
| `--storage-job <file>` | 针对 `OmnitronInfra.observeStorage()` 检查本地 `StorageJobPolicy` JSON 文件（`<= 128 KiB`，归调用方所有，无符号链接且无组/其他用户写权限；与 `--compare-volumes` 互斥），且不预留空间或验证写入（`data.jobCoverage`、`writeVerified: false`，覆盖不完整时报告 `infra.storage-job`） |

当任意诊断结果的严重级别为 `error` 时，退出码为 `1`，因此它可直接用作 CI 门禁。

**“未发现问题”的含义。** 无法运行的检查项会与已运行且未发现问题的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

数据库不可达会导致五项检查无法执行，守护进程无响应则会导致七项检查无法执行。如果没有这一部分，静默漏检和干净通过的输出将完全相同，从而把运维人员引向截然相反的判断方向。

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

`ok` 表示“未发现问题”；`complete` 表示“所有项目均已检查”。仅读取 `ok` 的门禁无法区分健康的安装环境与未经检查的环境。

每条诊断结果都带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会列出该检查项原本会使用的诊断结果 ID；若某项检查可能报告多个结果，则记为 `prefix.*`。

`project.config-unloadable` 值得提前了解：当配置无法加载时，守护进程会拒绝启动，而不是在没有任何应用的情况下空跑，因此该诊断结果所提示的正是你在该项目目录中执行 `omnitron up` 失败时会看到的问题。该检查会直接读取配置文件，而非向守护进程查询，因为数小时前已加载配置的守护进程无法得知文件此后是否被修改过。

### `omnitron storage roots` {#omnitron-storage-roots}

预览或保存实例本地的文件系统标识（`device` + `inode`），用于可选的控制器存储批量预留（可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

添加 `--native` 可直接以原生本地主机为目标。在已配置虚拟根目录的托管主守护进程上，这些根目录还会激活[控制器指标预留保护](./observability.md#virtual-host-reserve-protection)。另请参阅[存储根目录与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存占用明细以及挂起的请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖关系图，而非内存与服务信息 |
| `--format <mermaid|dot|json>` | 图形输出格式（默认 `mermaid`） |
| `--focus <token>` | 将依赖图限定为单个令牌及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包遍历方向（默认 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在托管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

参数如果形似 JSON，则会按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（已合并项目、技术栈及单应用级覆盖配置），默认对敏感密钥值进行脱敏隐藏。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示敏感密钥值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计日志中记录一条条目） |

## 远程守护进程 {#remote-daemons}

对本地和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 注销远程节点 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias\|uuid> [--health]` | 按别名或精确的已注册节点 UUID 检查运行中的角色、所有者观测状态及应用进程（传入 `--health` 可包含带有界失败码的当前守护进程/应用健康状态） |

## 舰队操作 {#fleet-operations}

跨所有远程节点（以及本地守护进程）执行聚合操作。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个舰队的状态 |
| `omnitron fleet health` | 查看整个舰队的健康状况 |
| `omnitron fleet metrics` | 查看整个舰队的聚合指标 |
| `omnitron fleet list` | 列出舰队成员及其心跳新鲜度和当前生效的调度暂停（placement-hold）修订版本 |
| `omnitron fleet drain <member-id> [--apply]` | 预览（默认）或对精确端点设置调度暂停；运行中的进程保持运行 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 当成员心跳新鲜（`<= 30s`）且修订版本匹配时，预览或清除调度暂停 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 预览或清除离线成员的调度暂停并将其标记为离线（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 根据固定的请求字节和回执字节，验证先前发布的本地静态资源池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作负载的情况下，观测直接 Linux 系统切换以及已保存的回滚启动预览 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驱动或检查 Linux 系统切换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`observe-external`、`status`）；`observe-external` 需要传入来自主机已接受的 `runtime update status --journal` 回执摘要的 `--review <sha256>`，以对未尝试的 schema-5 计划上独立完成的直接安装进行状态对账 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 通过独立的已验证操作者对未确认的直接 Linux 准备工作进行封装确认（seal），且不启动替换实例 |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | 通过独立的续期操作者，审查、单次应用或观测已封装的保留技术栈启动选择的一次性续期 |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 使用独立的已安装检查器完成或检查未决的被动接收端安装 |
| `omnitron fleet rollout user-enrollment <file>` | 在构建 `userDeploymentPolicy` 之前，以只读方式检查已登记的 Linux 用户管理器 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 放置或检查经过审查的 Linux 用户管理器操作者归档，且不激活它 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 观测已注册的 Linux 用户管理器并返回一个供单独批准的计划 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 将经过审查的用户管理器计划投递至其已注册的接收端，且不应用该计划 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 单次执行（`execute`）或观测（`observe`）精确匹配且已获批准的用户管理器命令 |

对于已注册的 Linux 系统，请遵循[交付与切换](./cluster.md#linux-system-delivery)。
有关应用静态资源，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（Leader 选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 查看已确认的权限归属、原因、租约新鲜度、纪元（epoch）及受接收端隔离保护的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作需要在守护进程配置中启用 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron secret set <key>` | 使用隐藏的终端输入或标准输入存储密钥 |
| `omnitron secret set <key> --stdin` | 显式使用标准输入，适用于自动化场景 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键（隐藏值） |
| `omnitron secret delete <key>` | 删除密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从单个保管库 JSON 密钥 `{ "user", "password" }` 原子化地生成或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（在 `0700` 目录内权限为 `0600`），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到所选的活动本地控制器，执行一次保管库读取，校验 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）及可打印 ASCII 凭据令牌（拒绝 `user` 中包含 `"`、`#`、`\` 和 `:`），通过权限为 `0700` 的 `.{name}.pending` 暂存目录对并发写入进行串行化，对文件及父目录执行 `fsync`，并将 `health.netrc` 原子重命名到位。它会拒绝符号链接、硬链接、非托管文件、错误的权限模式/UID 或大于 4096 字节的文件；中断的写入会留下 `.{name}.pending` 阻塞新的同步，直到运维人员确认退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不要直接绑定该文件。

守护进程在其 SQLite 状态存储中保存加密信封；此前的 `~/.omnitron/secrets.enc` 是旧版迁移来源。运行中的守护进程拥有对保管库的写入所有权。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略值即可在终端中无回显地输入，或从标准输入上的安全来源传入。输入大小限制为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及位置参数与 `--stdin` 冲突的来源均会被拒绝。位置参数传值仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会暴露这些值。`secret get` 会刻意输出密钥值；请仅在确实需要该输出时使用。

请在项目配置中保留引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制限制了哪些应用可以接收该密钥值。切勿将凭据放入源文件、前端打包产物或命令参数中。静态加密并不能免除保护保管库口令、状态备份和主机账户的责任。

远程部署会通过 Xec 的 SSH 标准输入通道发送已解析的配置和迁移环境，而不是将凭据嵌入命令参数中。现有的部署租约仍会对这些操作进行隔离保护。节点配置会实体化为私有文件（0600），使应用能够独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用自身仍须避免打印密钥值。失败或中断的迁移不会自动重试：请先检查其账本，再决定是否重新运行。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（依据 `OMNITRON_DEPLOYMENT_TARGET` 进行校验——参见[验证部署回执](./releases.md#deployment-target)），或执行原生的经审阅的不可变发布替换：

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

你也可以直接通过 `omnitron stack start <project> <stack> --release <id>` 部署或回滚已构建的发布。回退到之前的发布时，使用相同的审阅工作流并传入之前的 ID 即可。对于本地栈，参见[固定本地栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 是保留的拒绝命令：它们会以非零状态码退出且不更改应用，因为它们原先的按应用路径既无法安装指定版本，也无法恢复早期构件。对应的 RPC 变更也会在修改数据库或进程之前直接拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用构件，但不分发或启动它。如需构建包含源码提交、清单和门禁的发布，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示本机上所有 Tor 容器的 Tor 隐藏服务洋葱地址，或限定为单个 `[project]` 和 `[stack]`。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理按每个应用的 `omnitronConfig.infrastructure` 置备的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron infra up` | 置备并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项会被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查本机，或解析已注册的栈并显示其本地容器或远程按节点观测结果。[读取清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看一个或所有基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端或执行一次 SQL。该命令返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的栈所有者（`OmnitronProject`）进行预览（`--dry-run`）、执行（在使用 `--keep-infrastructure` 停止应用后配合 `--review` + `--request-id`）或检查（`--status`）迁移；添加 `--release <id> --ledger <file>` 可用于带按程序账本的已准备本地发布迁移。在独立生态中未指定 `--stack` 时，按依赖顺序运行工作区 `pnpm run migrate` 脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重建所拥有的容器。 |

直接的基础设施变更需要独立安装环境。对于声明了命名栈的项目，请使用项目与栈生命周期来置备或移除容器。已纳管节点需要通过集群生命周期协议获得准入。直接容器操作会在移除前校验所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 查看单个定义及其当前修订版 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或替换其经审阅的修订版而不覆盖并发编辑 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化稳定的经审阅请求但不执行 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并单次启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从经审阅的检查点继续执行，不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执但不分派新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 读取当前修订版并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 查看步骤、尝试次数、状态、各步骤 `· remote command <unconfirmed\|completed>` 结果、`cancelling`/`cancelled`/`interrupted` 运行中的远程工作警告、保留的输出以及可选的 Shell 回执校验 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行结束（警告在重试前需核实远程工作；打印 `status` 并警告 `unconfirmed` 步骤；当 RPC 响应丢失或失败时，读取 `getRunStatus` 并输出 `{ runId, outcome: 'unconfirmed', observedStatus }`，退出码为 `1`） |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据，而非源码替换。失败、已取消和已中断的运行都会使状态命令返回非零退出码。有关定义、限制和恢复行为，请参见[Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不带参数时备份本地已置备的所有栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的 Onion 身份 |
| `omnitron backup full` | 遍历此主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到所记录的源位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（全部数据库）或 `full`（完整轮次）设置定时任务 |
| `omnitron backup schedules` | 显示已配置的定时任务、最近一次执行结果及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时任务 |

要从周期性的 `all` 或 `full` 轮次中省略某个本地数据库，请在拥有该定时任务的守护进程上配置[定时数据库排除](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标识出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每个轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选的数据库。

进行资源备份时请显式指定项目和栈。在应用写入方停止期间保留的基础设施仍然可寻址。守护进程会验证容器所有权并使用其不可变 ID。归档索引会记录项目、栈和存储桶；如果源位置不可用，恢复操作会直接拒绝执行，而不会转而选择其他栈。不含源元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复备份均需要管理员权限。CLI 与 Console 客户端共享 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标的状态，包括未声明的存储桶清单以及失败情况。它涵盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈所声明的 `buckets`。显式产物捕获可以指定同一已置备服务上的其他存储桶。

对象内容会以受限并发的方式通过共享备份流水线进行流式传输。每次操作都拥有独立的私有凭据目录；凭据不会出现在主机命令参数中。快照仅在传输和归档校验完成后才会发布。在复制期间清单发生变更、遇到不支持的对象名称，或在可移植文件系统上发生名称冲突，都会导致明确的失败。

这些对象归档仅保留当前字节内容，不保留 S3 版本历史、策略、对象元数据或标签。完整轮次并非跨服务的原子快照。需要应用级一致性时，请先静默写入方。恢复操作会覆盖已归档的键，保留其他键不变，且要求目标存储桶已存在。如果恢复过程被中断，请先协调目标端状态，再恢复写入方。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布共用同一截止期限。每次转储或恢复的默认数据库传输预算时间为 30 分钟。请按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在各个守护进程上进行配置。目标文件采用独占方式创建，绝不会覆盖已有文件。在确认发布成功之前，会同步文件内容及其所在目录。如果无法确认发布或索引状态，完整生成的目标文件将被保留，并且错误信息会指明该文件名及不确定原因。请先检查该路径和备份索引，然后再重新执行操作。

历史 `.meta.json` 记录仅在 SQLite 索引持久确认相同的身份和元数据后才会被移除。如果发生数据库错误、记录冲突或文件删除失败，源文件将被保留以便后续重试。这一机制用于保护索引本身，并不验证归档是否能够正常恢复其应用数据。

请求失败、部分捕获以及空捕获轮次都会返回非零的 CLI 退出状态码。恢复操作与定时任务变更需要明确的正向确认。读取命令能够区分诊断数据缺失与索引为空的情况，即使在没有任何备份或定时任务时，仍会显示未覆盖的栈。对于本身执行成功的状态查询，此前失败的定时轮次仍会作为警告保留在结果中。

`omnitron backup schedules` 除了显示定时任务及其最近一次执行结果外，还会报告生效的数据库传输预算时间以及 `databaseFreshness`（`source: 'postgres-index'`，将已盘点的本地 PostgreSQL 数据库划分为 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加同样包含在 `omnitron backup list` 中的 `unreachableStacks` 和 `inventoryIncomplete`）；`--json` 会返回相同的诊断数据。超时用尽属于操作失败，绝不会被视为成功的局部备份。PostgreSQL 恢复操作会忽略个人 `psql` 启动文件，并在遇到第一个 SQL 错误时立即停止。无论是 SQL 错误还是超时，都不会回滚已应用到目标库的语句：恢复操作并非单个事务。在决定重新恢复或采用其他方式修复之前，请保持写入方处于停止状态并检查目标数据库。

本地 Docker 客户端退出并不代表容器内的命令已经停止。流水线会报告未解决的清理状态，而不会声称进程已终止。数据库预算时间适用于此守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档有各自的限制。目前尚未实现按单个数据库覆写配置以及经验证的容器内 exec 终止机制。

### 检查与协调单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们使用与控制器相同的回执，不存在独立的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份和恢复尝试。传入完整 UUID 时，它会读取该次尝试的详情，包括其终态历史。检查操作为只读操作。取消和协调操作需要管理员权限，并且必须提供所检查到的精确修订版本。使用过期的修订版本会直接失败，而不会拉取新版本后重复执行该操作。

`reconcile` 会观测同一执行过程，绝不会重复执行转储或恢复。`cancel` 会请求所属方停止该次尝试并等待其有界确认。成功的协调操作可能会返回一个**失败**的备份：这表示已确认其执行停止，而非已创建归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审阅的尝试会保留其资源占用声明。在未确认容器创建完成的情况下，这两个命令都不会提升不完整的归档，也不会虚构容器 ID。

在基于 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已经结束；`unknown` 回执表示已超出截止时间，且执行状态仍需协调。操作 UUID 会将该回执与包含传输阶段和归档字节数的守护进程诊断信息关联起来。在早期构建版本中，如果回执仅报告 `BACKUP_FAILED`，请查阅对应的定时轮次或守护进程错误日志。

### 审阅未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 允许发起新的备份，而无需声称旧备份已成功、失败或停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份验证的操作者、原因、时间戳以及已审阅的修订版本。其状态仍保持为 `unknown`；既没有完成凭证，也没有经过认证的归档。现有的归档与未清理的暂存文件会保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以占用该数据库，但在原生协调确认旧的执行已经停止或不存在之前，对该资源的恢复操作及其他变更仍会被阻塞。当控制器仍持有该次尝试的所有权或正在准备运行时交接时，会拒绝执行审阅。`backup operations` 会继续显示已审阅的未知尝试。

退出状态码为零仅确认审阅已提交。如果在响应过程中发生中断，请先检查原始回执，而不要使用较新的修订版本重复提交该决定。取消和协调操作仍各自保留其独立的结果检查。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求所有受管服务均已通过正常生命周期停止、提供所记录所属方的正常关闭及原生进程证据，并且所选运行时支持备份审阅。该命令本身**不会**停止服务。采用此路径前请预先准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦审阅被记录，运行时选择、后端替换和恢复操作都会拒绝无法保留其历史记录及恢复限制的控制器。即使应用发布版本或执行所属方回退到先前的版本，回滚也必须保留兼容的后端。这是一项准入决策，并非对缺失执行回执的修复。

定时任务在守护进程重启后依然保留；在守护进程停机期间不会运行。正在进行的捕获、恢复以及定时保留操作会阻塞后端交接。准备阶段会暂停定时任务准入，而中止的交接会重新激活持久化的定时任务。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离保护。归档移除是异步执行的，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复和删除操作是串行化的，而相互独立的归档之间仍保持独立。仅当归档文件及其索引条目均被移除后，删除操作才会返回确认。如果失败，请在重试前检查所报告的 ID：文件可能已被删除，而索引中仍保留着未完成的清理状态。列表查询操作绝不会隐式完成此类删除。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩部署（Deployment）的副本数 |

## 节点（基础设施机器） {#nodes-infrastructure-machines}

注册用于集群编排与远程部署的物理机或虚拟机。与 `remote daemons` 不同，节点是通过 SSH 访问的目标机器，可能运行也可能未运行守护进程。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron node list`（别名 `ls`） | 列出已注册节点及其最近一次观测到的连通状态。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（标志详见下文） |
| `omnitron node update <id> ...` | 更新节点信息 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 执行连通性检查（省略时检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史上未校验的指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从单个已纳管工作节点排队并验证一次[已标记的测试事件](./observability.md#alert-drill)。需要管理员权限。 |

对于集群自动化，请使用 `omnitron --json node list`。每个节点均包含其完整 ID、端点、运行时、标签以及最近状态。状态为 null 表示控制器尚未获取到观测数据。该命令同样适用于旧版控制器。

用于解析原始节点检查结果的浏览器和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每条观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密的私钥。读取或编辑节点时，内联密钥会显示为 **Keep stored key**（保留已存储密钥）。更改节点的主机、端口或 SSH 账号需要显式选择凭据。现有的内联密钥会在启动期间迁移至凭证库（vault）。如果凭证库不可用，系统会保留原始凭据以便恢复，并由控制器报告待处理的迁移任务。

除非指定了 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、数值和规范化后的标签，将源端保留的采样与 PostgreSQL 进行比对。匹配的采样会被复用；缺失的采样则通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才接受回执确认。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认值为 `1`，允许范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源端行以及一个 `continuation` 对象。可使用 `--after`、`--through` 和 `--epoch` 传入其中的 `after`、`through` 和 `epoch` 来恢复执行。如果确认回执失败，请使用相同的游标重试。重复执行已完成的修复不会产生新的采样。

源端必须支持对账协议。没有未校验条目的旧版节点会作为空操作（no-op）响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经审核的维护工作节点；该命令不会静默执行 SSH 代码。参见[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 标志 {#omnitron-node-add-flags}

| 标志 | 是否必填 | 默认值 |
| ---- | -------- | ------- |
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

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码提示符：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不更改节点配置。从管道读取时会持续读至 EOF；末尾的一个 LF/CRLF 会被移除，而空格会被保留。输入上限为 64 KiB。密钥和口令绝不能作为命令行参数传入。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式更改认证方式，否则传入的密钥/口令将归属于该节点已注册的认证方式。因此，已采用密钥认证的节点在接收密钥口令时无需重复指定 `--ssh-auth key`。

## Webapp（控制台 UI） {#webapp-console-ui}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自动启动；`-f, --force` 会显式替换当前实例拥有的容器 |
| `omnitron webapp stop` | 停止当前实例的 Console 并禁用自动启动 |
| `omnitron webapp status` | 读取容器状态与发布地址 |
| `omnitron webapp open` | 打开 Console，必要时临时启动但不改变自动启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的 Console 生命周期管理。`start` 会使用正在提供服务的守护进程的本地管理员套接字及其配置的端口和发布策略。`status` 和 `stop` 会独立检查 Docker，因此后端故障不会妨碍停止其 Console。如果存在正在进行的经审核的运行时更新，则会锁定 Console 变更，直至其回执达到终态。这些本地生命周期操作使用原生的 macOS/Linux 锁机制。

上述五个命令均支持全局 `--json` 选项。`build` 输出包含 `distPath` 和 `durationMs`，且会捕获构建器子进程的输出。`start` 会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；`stop` 会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。`open` 会等待系统浏览器启动器完成，并报告 `browserOpened` 以及是否先行启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败且可能已产生部分变更）以及 `"applied"`（Console 操作已完成，但后续步骤（例如打开系统浏览器）失败）。`applied` 结果并非回滚。重试前请先执行 `omnitron --json webapp status` 进行检查。

## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full]` | 重建知识库索引（在 `v0.4.49` 中解析器接受 `--watch`，但实际会执行一次单次重建并退出） |
| `omnitron kb status` | 查看知识库索引的健康状况与统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ---- | ------- |
| `0` | 成功 |
| `1` | 常规失败（守护进程不可达、授权/RPC 错误、配置错误、门禁检查失败或存在阻塞项） |
| `2` | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配、`cluster status` 中 `OmnitronCluster` 不可用，或 `stack diagnose` / `release status` 证据不完整 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这些退出码足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** —— 通过管道传给 jq，实现任意可脚本化的检查。
- **`omnitron logs my-app -f --grep error`** —— 针对高频关键字模式缩小实时日志跟踪范围。
- **`omnitron exec my-app users findById '"u_42"'`** —— 注意参数中带引号的 JSON 字符串写法。
- **在执行 `up` 之前先运行 `omnitron status`** —— 检查当前已运行的服务可防止意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** —— 切勿解析带样式的终端输出，其格式并不稳定。

## 发布 {#releases}

`omnitron release` 用于从项目和运行时提交中构建并验证产物。调用 `omnitron release build <project> --issuer <node> --run-id <id>` 时，系统会在解析测试基线之前先校验 `--run-id`（无效或空的 ID 会立即失败，返回 `outcome: 'not-started'` 且退出码为 `1`）。有关构建、证明（attestation）、产物库传输与保留策略命令，请参阅[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可查看当前应用栈状态、节点可达性、应用数量及其最近记录的部署信息。`--json` 输出包含相同的证据。退出码 `2` 表示结果不完整，包括当前发布标识未上报的情况；绝不能将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器中的产物和审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个应用栈保留的归档文件、引导程序（bootstrap）以及上报的框架构建执行显式的只读检查。它不会重启应用或更改其启动证据。归档 SHA-256 与字节数用于标识每个匹配的目录发布版本；修改情况、歧义匹配以及不可用的节点后端均会保持可见。JSON 输出将这些结果保存在 `installed` 中，与已验证的启动回执和审计历史分开存放。匹配的引导程序仅属于部分检查，不能证明所有已安装或已加载的代码均一致。该操作对查看者（viewer）角色开放，并受节点、归档和超时限制的约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程栈上运行项目的账户工具。`--username` 用于创建账户并将生成的密码存入保管库；`--show` 和 `--census` 用于检查账户状态。`--remove` 需要传入账户 ID。项目负责提供其角色模型及工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认直接查询网关维护锁（无需读取容器环境变量即可区分传输、数据通道、命令和 JSON 错误）。`on --minutes 15` 设置有时限的锁，`off` 释放锁（区分已停止的网关与失败的容器检查）。将 `--user-hold <hex>` 与 `--json` 搭配使用（禁止使用 `--minutes`，严格固定到栈所选的远程发布版本和已登记接收方），可执行经过审查的用户对维护操作 `review`、`hold`、`verify` 和 `release`。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入已密封的 Linux 构建。完全相同的导入会复用不可变目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并启动资格验证。`--stage` 分发匹配的目录构建。`--apply` 在每个节点通过资格验证后提交计划。`--wait` 跟踪资格验证或激活过程。使用 `--request-id <uuid>` 进行幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动经过审查的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划（包括 `Selection revision at preflight <N>` / `preflightSelectionRevision`）以及每台服务器的结果。使用 `--wait` 进行跟踪。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核查不确定的结果（在针对更新的密封提交进行对账时使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | 已登记的 Linux 系统交付、接收方准入/完成、准备密封、一次性启动选择重验证以及被动暂存栅栏（stage-fence）恢复命令。请参阅 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 用户管理器的只读登记、对偶交付、计划绑定以及一次性驻留交接命令。请参阅 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨发布版本保留不可变静态资源池。请参阅[不可变静态资源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 本地 Unix 套接字托管工作流，用于对遗留基础设施绑定进行双边 Ed25519 + X25519 审批。请参阅[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 及适配器就绪状态。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。请参阅 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。脏工作树需要传入 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保管库密钥值而不打印其内容。`--bytes` 接受 16–1024，默认 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保管库键之间复制值而不打印其内容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不修改远程主机服务的前提下对其进行检查。可选的可重复选择器包括：`--unit`、`--path`、`--snap`、`--config`。凭据配置键将被拒绝。 |
| `omnitron audit` | 按最新优先顺序列出控制平面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 过滤。使用 `--before-id <entry-id>` 继续分页；请勿同时使用两个游标选项。`--limit` 接受 1–500，默认 50。 |

账户清理模式由项目工具提供：`--leftovers` 执行普查，`--leftovers rehearse` 在回滚事务中预览移除操作，而 `--leftovers apply` 请求提交移除操作。在应用清理之前，请先检查普查结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。在应用计划之前，CLI 和 Console 会显示它们的 ID、修订版本和资源。已完成的归档仍保持可用。已结束的尝试无需取消；已更改或新增的活动尝试需要重新审查。自动回滚无权取消在计划之后启动的备份。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据其回执恢复捆绑包激活。请使用相关操作生成的回执；恢复并非新发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机自管入口（ingress）。基于清单的操作使用 `expectedGeneration` 进行比较并交换（compare-and-swap）检查，因此陈旧的计划无法覆盖更新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理设置
- `omnitron --json infra ingress status` — 读取已配置和观测到的代次、`ownerRevisions` 和 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存 + 实际执行 `nginx -t`（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布 + 回环确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除单个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚单个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入前，回滚初始序列为 1 的遗留源站接管
- `omnitron --json infra ingress recover` — 协调中断的发布或接管日志

有关清单模式和接管先决条件，请参阅[主机自管公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控维护窗口，请保留所有者的域名、TLS 和预留端口，并在每条路由的 location 中使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前，先执行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者将保留各自的路由。请保留上一代次和维护所有者修订版本，以供 `infra ingress restore` 使用。仅在私有就绪检查通过后才重新开放流量。恢复入口仅更改路由，不会更改应用进程或数据。维护状态在守护进程重启后仍会保持，直至显式执行发布或恢复操作。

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

有关密码输入、账户分页和原子角色变更，请参阅 [Console 访问](./access.md)。有关独立验证的主机指纹固定（pin）、会话所有权和 `Ctrl+]` 断开连接，请参阅 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对已审查的登记信息进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名登记信息。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 正在运行的守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，带有延续游标 |
| `omnitron access create` | 创建账户，从隐藏提示符或标准输入读取密码 |
| `omnitron access role` | 比较并交换角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 建立交互式 Shell |
| `omnitron terminal list` | 列出当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭所拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共用经过审计的 Console 文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择归档文件或还原文件夹；`archive-formats --node <source> --to-node <destination>` 用于探测节点对。有关标志、示例、所有权、限制和恢复方法，请参阅[文件工作区](./files.md)。

栈停止/状态 JSON 包含带有逐节点确认信息的持久 `stopOperation`。丢失的回复视为未确认，在每个必需节点确认停止之前，CLI 将以失败状态退出。有关重试、现有分配绑定以及升级先决条件，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 每个组件的职责
- [守护进程](./daemon.md) — `up` / `down` 实际执行的操作
- [服务参考](./services-reference.md) — 每个 CLI 命令所面向的 RPC 接口面
- [Console](./console.md) — 对应的 GUI 界面
