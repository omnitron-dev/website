---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、查看审查所授权的内容，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一二进制文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移无需运行中的守护进程即可执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页内容对应[API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布包中更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

先从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 你想了解什么 | 查看哪里 |
| --- | --- |
| 请求是由哪份代码发出的？ | 即使是远程请求，CLI 版本也属于正在运行该命令的机器。 |
| 整个节点是否都已完成更新？ | 对比每个 backend、owner 和 guardian 行中的包版本与 Git 提交。backend 交接可能会使其他角色仍停留在早期的构建版本上。 |
| 观测数据是否是最新的？ | 在解读进程状态之前，请先检查 **Owner RPC**、观测数据的耗时以及 owner epoch。 |
| 为什么正在运行的应用没有 PID？ | 一个进程组可以包含多个进程。请加宽终端，查看缩进的进程行以了解其名称、状态和 PID。短横线表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 确认健康状态和发布版本。在线进程仍可能正在等待某个依赖项就绪。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺少证据。对于自动化场景，请请求 `omnitron --json remote status edge` 并检查返回的角色和应用代次。

## 检查单个栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此构建器仅格式化只读命令，名称仅保留在你的浏览器中。请针对目标控制器自行运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取快照，然后等待同一组进程连续两次处于健康观测状态。请将 `reports` 和 `dev` 替换为你的项目和栈。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能有替换进程上线。CLI 会检查每个进程的代次、PID 和重启次数，以及发布、启动和基础设施证据。一旦进程身份发生变化，就会重新开始一轮连续两次的观测。超时则会保持栈原封不动。

如果缺少前置条件，请在决定启动前先[检查计划的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。你也可以[在 Console 中查看同一作用域](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量                           | 作用                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 输出机器可读的 JSON；抑制加载动画和样式                |
| `--version`                               | 打印 CLI 版本                                          |
| `--help`                                  | 查看各命令帮助                                         |

支持 `--json` 的命令会在 stdout 上返回一个 `{ "ok": true, "data": ... }` 结果；出错时则在 stderr 上返回 `{ "ok": false, "error": ... }`。机器输出是一种显式的操作契约。不支持该标志的命令会在**加载或执行其操作之前**就拒绝该标志，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 和 `outcome: "not-started"` 退出；它们不会先执行操作然后再报错。这同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令以及别名。

声明支持 JSON 的命令如果返回时未产生结果，会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：重试前请先检查状态。有限命令会在退出前校验输出并排空 stdout 和 stderr，因此大型日志导出在通过管道传给其他进程时也能保持完整。请同时检查 JSON 结果与退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **Backend 安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **操作系统监管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **数据库模式** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **集群编排** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`（`--prepare`）, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问控制与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Webapp** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式地将引导依赖声明捕获到私有 SQLite 中。该命令需要管理员权限，使用有界的独立读取进程，并在保留上一次成功元数据的同时返回单个应用的失败信息。图谱读取仍对查看者保持可用。请在应用或依赖重新构建后执行刷新；使用 `project topology` 或 `topology show` 查看源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 读取独立托管本地栈的已准备候选版本的声明。管理员可以在上一版本仍在运行时捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 会将栈声明的 `capacity` 策略与已配置、就绪和计划中的副本数进行比较，并可选地将符合条件的增补项暂存到拓扑草稿中。

`omnitron topology show <project> <stack>` 读取已配置、期望和观测到的放置状态。`export` 写入可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行校验；`apply <project> <stack> <plan-id>` 接受该目标。接受草稿不会更改可执行配置，也不会运行迁移。请参阅[拓扑审查、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择前缀迁移，而 `down --steps N` 回滚后缀迁移。当完整性未知或不匹配时，`verify` 会以状态码 2 退出。直接执行 `up` 和 `down` 需要独立安装环境。对于集群控制器的数据库模式变更，请使用经过审查的 backend 模式工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 报告正在运行的守护进程是否支持常驻执行（resident execution）。`backend upgrade <sealed-dist> [--from-check <file>] --check` 验证候选版本和回滚制品；不带 `--check` 时，它仅替换处于常驻模式的后端。`backend abort <checkpoint>` 在退出前取消准备流程；`backend recover <checkpoint>` 拒绝抢占无关的在线后端，但当启动选择发布过程被中断时，它可以协调并完成已验证后继版本的接管。
当公共后端 API 不可用时，传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）可对中断的激活过程执行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。执行已审查的恢复（`--review <sha256>`）需要显式指定模式：`--certified-source`（无检查点；用于已恢复的准备源发布就绪证书并在 `unconfirmed` 挂起状态下退出的受管 macOS 用户安装）、`--current-state`（无检查点）或 `--certified-candidate`（同时需要位置参数 `<checkpoint>` 以及 `--check` 或 `--review <sha256>`）。如果在未指定 `--certified-candidate` 的情况下将 `--review` 与裸位置参数 `<checkpoint>` 一起传入，请求会被拒绝，从而防止本意为检查的操作意外执行恢复。

`omnitron backend install <sealed-runtime>` 将已验证的发行版复制到永久存储中而不激活。`omnitron backend installation [--recovery] --json` 报告其启动选择、未完成的激活，以及（带上 `--recovery` 时）恢复记录。`omnitron backend select <sha256>` 仅在后端和执行所有者均已停止时才可选择已安装的发行版。正在运行的安装应使用 `backend upgrade`；它会在就绪后提交选择并保留回滚。稳定的启动器位于 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随所选的 CLI，同时保留用于恢复的独立管理引导程序。如果此前的更新使启动器停留在较旧的发行版上，请使用当前 CLI 运行 `omnitron backend launcher --json`。这会在安装锁的保护下验证已选定的已安装运行时并原子性地刷新启动器。它不会选择其他后端，也不会重启服务或应用程序，并且在存在未完成的激活时会拒绝执行。常规的帮助和版本调用会读取私有选择状态，而无需重复完整的后端制品准入校验；后端启动与状态切换仍会校验完整的密封运行时。

在安排所有者重启之前，先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

结果会标明当前发行版、拟议发行版以及迁移范围；当支持直接冷态 A→C 替换时，其 JSON 还会报告 `directPairRestartProtocol: 1`，并在用户服务控制器管理的应用程序需要于所有者切换前执行重新投递或回执检查时报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。你可以在应用程序在线期间运行此检查。当后端与所有者停止后，选择操作会在安装锁下重复执行这些检查。禁用集群协调的独立受管工作节点会比对两个发行版中完整的 SQLite 迁移注册表。控制器、已加入集群的工作节点以及尚未确立受管角色的安装则会同时比对两个注册表。工作节点迁移若发生变化，需要单独的数据迁移过渡。冷态选择检查成功并不代表线上所有者兼容；该项判定请使用 `backend upgrade --check`。

热态后端审查要求控制器和监护进程均支持 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告已审查的控制器、配置摘要以及确切的备份尝试。应用阶段仅能通过这些自有尝试的日志修订号将其取消。在旧后端退出前，候选版本仍会校验冻结的检查点；审查本身不会发布恢复证书。未知结果和新的备份尝试会阻塞切换。独立执行的升级会在该命令中重新获取准入资格；单独的 `--check` 只是检查，而非持久化批准。Fleet 和 local-sync 计划则会在多次调用之间保留其已审查的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` 会记录一份私有过渡计划。`omnitron backend guardian apply <plan> [--check]` 会在保留执行所有者和应用程序进程的同时校验或应用/恢复该计划。现有的后端发行版会在更新后的监护进程下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过显式审查的兼容增量变更保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁的保护下应用或恢复该计划。回滚之后，`prepare <sealed-runtime> --from-plan <applied-plan>` 可将同一项已应用的扩展绑定到修正后的候选版本，并校验原始运行时与确切的数据库历史。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其两个密封发行版之间执行升级或回滚时，要求提供该确切的已应用计划。遗留桥接、定义变更、外部数据库以及本地节点模式切换均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在主数据库已应用扩展后执行冷态选择。它会检查私有发布的回执、原始密封发行版、实际数据库以及完整的迁移历史。后续候选版本必须具有与计划目标完全一致的主节点与节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际的选择仍要求后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审查，并在仍有其他操作未解决时拒绝执行。

请使用候选版本的 CLI 执行 `backend upgrade --check`。它会在排空或委派之前检查所有者声明的生命周期契约；不兼容的所有者需要先进行计划内的所有者过渡。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 在执行所有者崩溃后恢复 {#recover-after-an-execution-owner-crash}

非正常的所有者退出可能会使应用程序进程继续存活。新的所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一次引导周期内的异常退出回执。在停止存活的应用程序之前，请保留崩溃证据并准备针对具体节点的排空与回滚方案。

在配合 launchd 的 macOS 或配合 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会密封一份私有恢复计划。请以逗号分隔列表的形式提供记录在案的崩溃前所有应用程序、工作进程及后代进程的 PID（包括非 Node 进程）。该计划会绑定进程生命周期、主机引导会话、已配置的服务、控制器日志以及异常的所有者回执。Linux 还会记录已配置的 cgroup；macOS 则会记录 launchd 域、原生引导会话、观测到的后代进程及其保留的进程组。该命令仅写入私有计划/密封记录；它不会打开 SQLite、停止服务或向应用程序发送信号。已变更或旧版未密封的计划需要重新准备。

在完成单独批准的排空操作后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧的所有者标识均已终止、两个已配置的服务均已停止、观测到的所有权组为空、所有记录的进程生命周期均已结束，且内核中不再存在执行套接字。未知或不完整的观测结果，以及配置、日志、引导会话或计划发生变更时，都会拒绝恢复。仅允许移除已证实陈旧的所有者套接字。原始异常回执会被归档，绝不会被修改为声称正常关闭。

在 macOS 上，该证明涵盖所提供的进程标识、观测到的后代进程以及保留的进程组。普通 launchd 用户环境没有等效于 cgroup 的隔离机制：如果某个进程此前已脱离并被重新收养（reparented），且从未记录在该队列中，则无法可靠地发现它。请纳入独立记录的后代进程并审计排空过程；切勿将空的进程名搜索结果当作证据。原生 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导围栏使用 `kern.bootsessionuuid`，并与进程生命周期检查共享该值。历史上 `kern.boottime` 的文本在同一内核持续运行期间也可能发生漂移；时间戳变化绝不能证明发生过重启。脏状态的遗留回执即使文本不同，也必须进行显式协调。新计划会绑定当前的 UUID，同时保留完整的原始回执及其哈希值。基于 boot-time 文本的旧计划必须重新准备。真正干净的遗留回执仍具备正常启动的资格。遗留或格式错误的日志写入器标识在其 PID 存活期间会保持未确认状态；诊断信息会解释这种不确定性，只有在确认其原生进程已死亡后才会继续恢复。

兼容的替代所有者在启动应用程序之前，会在内核锁下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。在辅助进程退出后，Node 会继续持有该已加锁的文件描述符；进程死亡会自动释放该锁，而无需删除锁文件或信任陈旧的 PID。持久化的消费记录还可以在最终确认发布失败时防止重放。这些私有记录用于防范意外竞态条件和恢复中断；它们不是针对具有相同文件系统 UID 的其他进程的防篡改证明。

启动失败需要重新生成新计划并采集新的原生证据。只有在替代版本完成一次真正干净的关闭之后，才能恢复不包含此恢复契约的旧版运行时。切勿承诺在再次发生所有者崩溃后可以无条件回滚到旧二进制版本。系统未实现孤儿进程的自动接管。

请参阅[前提条件、首次切换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生制品（native artifact）校验。`omnitron runtime update`
负责对本地监管、Console 以及已记录的栈（stack）执行经过审查的过渡更新。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 校验已封装的文件、链接、可执行权限位及主机兼容性，而不执行候选版本 |
| `omnitron runtime update prepare <runtime>` | 安装已校验的候选版本，并记录当前安装、栈选择、基础设施和恢复计划 |
| `omnitron runtime update apply <digest>` | 复核并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要时还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完全观测到正在提供服务的候选版本，而不停止、启动或重放操作 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入，或在进程切换后恢复并检查先前安装 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 针对记录的计划摘要，预览或恢复在运行时更新后推迟的应用 |
| `omnitron runtime update reserve` | 预分配候选 Console 容器，而不停止正在运行的服务 |
| `omnitron runtime update discard` | 释放由此实例记录的未使用 Console 容器预留 |

设置 `OMNITRON_UPDATE_PROGRESS=1`，可在执行 `omnitron --json runtime update` 期间向
stderr 输出以换行符分隔的进度事件。对于处于干净 Omnitron 检出（checkout）中且未变更的开发范围，
`pnpm exec xec update local-auto --status` 用于检查当前回执，而
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 则通过 `local-sync`
预览或应用下一个合格提交。

要在本地更新期间查看进度，请运行 `omnitron runtime update status`。
即使守护进程已停止或候选版本不可用，代理（Agent）也可以使用
`omnitron --json runtime update status --journal` 读取回执。
`receipt.phaseEnteredAt` 记录更新器首次进入各个阶段的时间。
如需获取已校验的可执行路径，请调用 `omnitron --json runtime update status <digest>`。

在干净的 Omnitron 检出目录中运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新之前，请审查返回的作用范围、就绪条件和恢复限制。
`pnpm exec xec update local-sync --review <digest>` 会执行过渡，
并可能重启列出的应用。若响应中断，请先执行
`pnpm exec xec update local-sync --status` 进行检查；切勿重复执行结果不确定的操作。
如果候选版本已处于所审查的运行状态并正在提供服务，请使用
`pnpm exec xec update local-sync --review <digest> --reconcile`。
回滚恢复请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。
缓存目录必须仅限当前用户私有。对于同一提交和原生 Node 构建器（native Node producer），
Xec 会复用已校验的运行时；如果检出目录发生变化，则需要重新准备。
在开发检出目录中，它还会自动发现针对该精确提交、平台、架构和 Node 版本已完成的本地发布构建。
字节内容会在使用前于本地完成校验，无需再次构建、复制归档或向 CI 发起请求。
所选制品若无效，校验将直接失败，而不会静默回退到其他构建。准备阶段不会激活运行时。

**自 Omnitron 0.4.13 起：**主机准备阶段会保留其已校验目标的进程本地文件系统证明。
复用时会检查每个条目的标识、权限、所有权和更改时间，而无需重新读取相同内容。
任何被修改的文件、链接或清单（manifest）都会使该证明失效；即使恢复旧字节内容也无法使其重新生效。
新进程或独立副本会分别执行独立校验。序列化的路径和 SHA-256 绝不足以作为跳过校验的依据。

打包阶段最多同时复制 4 个独立包。安装阶段最多同时刷盘 16 个常规文件，
随后在子项之后刷新目录。每个阶段在返回失败前都会等待已准入的 I/O 完成，
且安装仅在校验和持久化均成功后才发布。这些并发上限可在不改变备份、实时状态或回滚准入机制的前提下减少串行操作。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，只要已封装的运行时完成安装，
`local-stage` 就会立即返回安装回执。`local-sync` 则返回准备好的计划供审查。
另一个独立进程会回收临时构建目录。检查清理状态时请保持相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、
其上次移除尝试及任何错误信息；或运行
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
来检查并退役 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时（会受保护地保留最新的
5 个版本、最近访问过的目录树，以及当前活跃/回滚/Docker 引用的版本）。发生中断后，
运行 `pnpm exec xec update local-cleanup` 即可恢复清理。干净的本地提交会在
`.runtime-build.lock` 锁保护下复用已校验的冻结 `node_modules` 目录树，
且构建空间检查会自动检测 macOS 磁盘映像底层卷（可通过
`OMNITRON_DEV_CACHE_RESERVE_MIB` 提高限制在 1–8 GiB 范围内的 1/64 容量下限）。
辅助的 Xec 更新子命令还包括 `xec update revalidate`、
`xec update reattest`、`xec update deploy` 和 `xec update host-auto`。
工作进程在移除前会检查目录标识和构建锁。在整个清理过程中，已安装的运行时和更新回执始终保持可用。

准备阶段对正在运行的任务而言是只读的。其计划会明确列出应用更新时可能会取消的、
属于本地拥有的备份尝试。恢复操作、未知结果的操作以及未确认本地所有权的操作仍会阻塞准入；
它们绝不会被视为已成功取消。

已准备应用的健康状态在整个最终校验过程中始终作为验收基线。在执行 `apply` 时，
若健康状态出现恶化，将在准入或进程变更之前被拒绝；已审查的计划不会被替换为更弱的基线。
仅健康状态改善会保留原摘要。其他变更（包括应用代次、配置、角色和基础设施）仍须通过现有检查。
冷启动基础设施预览会校验保留的项目检出网关代次，并使用带类型的 `issue` 代码
（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、
`peer-unverified`、`peer-unhealthy`）标记拒绝原因，从而将不健康或未校验的对等服务（peer service）与网关自身区分报告。
这并不会使工作进程轮换与更早的计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留其完整的完整性摘要。在比较其重启意图时，仅排除项目的 `loadedAt` 时间戳，
因此重新加载完全相同的定义不会使计划失效。配置、启动顺序、环境变量、发布版本选择以及所有者/清单（owner/inventory）标识均保持绑定。

最终验收会在统一的 15 分钟截止期限内观测角色、应用、健康状态、源码监听、保留的启动定义、
Console 以及原生容器。明确处于挂起状态的启动或就绪观测可在该预算时间内完成收敛。
意图变更或外部所有权会立即触发拒绝。读取丢失或观测超时会记录 `recovery-required`，
而不会自动退役可能健康的候选版本。请检查回执并协调一致（reconcile）完整的服务状态，
或请求恢复；这两种操作都不会重复执行结果不确定的启动。

基于 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的预算时间。
当子系统提供了挂起的观测信息时，`details.lastObservation` 会标明其阶段、原因以及任何已报告的 PID。
当您离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可标识挂起的 Console 发布。
`applications` 观测可指明正在等待新进程代次的应用。

应用经过审查的摘要首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication`
的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、
配置和挂载的构建产物必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和结束的时间。
一旦旧 Console 释放其地址，控制器就会启动该同一容器并通过 HTTP 读取其构建戳。丢失的 Docker 响应会根据已记录的 ID 进行协调对账。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在完成服务停止的同时，其原有的 nginx 容器仍然占用着
Console 名称和端口。在这种情况下，更新会报告 `The canonical Console belongs to another allocation`
并暂停应用启动。相同的错误也可能阻塞此构建版本上的恢复操作。在安排运维人员辅助恢复之前，
请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供的构建版本。
在确定正在提供服务的实例标识之前，请保留现有容器及其配置。

基于 `d1068168` 构建的协调器会在受监管关闭后验证哪个容器持有公共名称。
在启动选定的控制器之前，它会通过完整的 Docker ID 释放经过审查的前驱容器。
如果 Docker 丢失了响应，恢复流程会使用同一退役回执观测该 ID。
如果公共名称处存在另一个不同的容器，则会阻塞该操作。重新检查已就绪的分配会保留其首次就绪的时间。

在准入时，控制器会暂停新的备份，并可取消计划中列出的未完成尝试。
已经完成的尝试只会被观测而不会重放。随后，控制器在停止任何进程之前，
都要求提供全新的恢复证书以及未变更的重启意图。出现新的备份尝试或活跃修订版本发生变更时，
需要重新进行审查。正在提供服务的控制器会通过声明 `runtimeRestartAdmissionProtocol: 1` 来指示此准入契约。

该暂停状态在后端替换期间依然有效：新控制器在恢复调度和准入备份生效之前，
会读取同一份原生更新回执。在 `accepted`、`rolled-back` 或 `aborted` 持久化之后，
即使 CLI 响应丢失，已保存的调度也会恢复运行。在暂停保持期间，单个作用域限定的观测器会在一秒后重新检查回执。
它绝不会清除未知的备份声明，也不会改写运维人员的调度计划。`omnitron backup schedules`
会报告该暂停状态；其 JSON 中的 `admission` 字段包含更新摘要/阶段，或者在证据缺失或无效时包含 `unconfirmed` 原因。

如果准入在关闭前失败，更新会自行释放其暂停状态并记录 `aborted`；应用会继续运行，
而不会触发回滚重启。释放确认丢失会导致回执中保留 `draining` 状态。
对该阶段执行恢复只会释放同一计划的准入，而不会停止或恢复应用。
`omnitron backend status` 会继续报告所有活动和恢复阻塞项。

除非每个栈都已经具备完全匹配的已保存基础设施保留审查，否则回滚后端也必须支持经过审查的栈启动。
安装新候选版本并不会为先前的运行时添加此能力。对于较旧的安装，请先使用
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的过渡。
在该过渡经过审查并激活后，再重新准备 `local-sync`。仅限后端的步骤会保留所有者和各个应用；
随后的本地计划则涵盖它们的重启，并保留已升级的后端以用于所有者回滚。
有关其范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式校验器会从 `@omnitron-dev/omnitron/runtime-artifact` 导入
`verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、
`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。
`inspectRuntimeArtifact` 会针对已校验的文件系统快照（`RuntimeArtifact`）返回一个
`assertUnchanged()` 检查函数。快照发生变更会使该证明失效；它并非用于执行或激活的持久化授权。

## 跟踪部署 {#trace-a-deployment}

打开 **Projects → Deployments** 并选择目标栈。将发布 ID 和接收方与您正在跟踪的操作进行匹配。传输完成仅确认已送达。在关闭窗口前，请检查每个代次的启动情况和健康状态。

| 阶段 | 命令与凭据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 会为所选发行者以及固定的项目和框架提交编写一份 Pipeline 定义。保存前请先审阅其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义（包含环境变量值）。请妥善保管输出内容，切勿外泄。使用 `omnitron pipeline status <runId>` 查看某次执行的状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 验证已注册节点上已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用物理验证运行。随后，`omnitron stack rehearse-migrations <project> <stack> <release>` 会在这份私有副本上运行已审阅的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退版本、探测提交和 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该版本。在停止任何服务之前，请先查看其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。对账（reconciliation）会读取回执。仅凭缺失的响应无法判断接收方是否已经执行操作。

- 对于已选择的发布版本，使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的代次**。请提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与已审阅的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览因前置条件失败而跳过的应用程序。在提供 `--review` 之前，请先核实建议的列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请使用具备资质的检查员运行 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令为 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观察记录并核实主机及重启凭据。

`omnitron service recover-installation` 用于审查失效的安装器及其租约。仅在已注册实例上退役经过审查的租约。内部的 `omnitron fleet retain-bundles` 步骤属于受管工作流，请将其回执与该次运行一并保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项                         | 效果                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | 显式指定 `omnitron.config.ts` 的路径                  |
| `-p, --project <name>`       | 初始项目名称（默认：从当前工作目录自动检测）          |
| `-f, --foreground`           | 将守护进程附加到终端或监督进程以在前台运行            |
| `--no-infra`                 | 跳过 Docker 基础设施置备                              |
| `--no-watch`                 | 在整个守护进程范围内禁用文件监听                      |
| `--master`                   | 首次运行：配置为集群中的主节点                        |
| `--slave [host:port]`        | 首次运行：配置为从节点；可选指定主节点地址            |
| `--webapp` / `--no-webapp`   | 切换是否自动启动 Console UI                           |

前台启动会将控制权交还给守护进程生命周期，而不是交还给 CLI 退出处理程序。初始化完成后，该进程将继续提供 RPC 服务；由 Titan 负责其关闭。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并直接返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程 — 优雅地停止属于此独立安装实例的所有受管项目、栈和基础设施容器。支持全局 `--json` 选项；如果关闭失败或无法连接到守护进程，则以非零退出码退出。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具的可用性、已配置的构建器容量、活动和排队中的作业，以及对共享存储发布的支持情况。支持 `--json` 以便用于 CI 或流水线门禁。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建作业，可通过可选的 `[project]` 参数限定为单个已注册项目。支持 `--json` 以便供智能体或 CI 客户端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建作业，包括其门禁、进度和最后一次错误。传入 `--follow` 可持续观察阶段转换直至作业结束；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个正在排队或正在执行的构建作业，而不影响其他项目占用的槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与 Console 部署对话框相同的只读方法，读取本地或远程栈的部署准入决策。支持 `--json`，并在拒绝时以非零退出码退出。

| 选项 | 效果 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：审阅在同一所有者及保留的容器上重启应用的操作 |
| `--add-application <name>` | 配合 `--infrastructure preserve` 使用，在支持 `stoppedStackReconciliation` 的接收方上审阅添加一个独立应用（无启动依赖或迁移） |
| `--return-expansion <digest>` | 配合 `--infrastructure preserve` 使用，审阅从单应用扩展回退的操作（将生成的审阅结果传给 `stack start --deployment-review <digest>`） |
| `--prepared <digest>` | 重新检查精确的已准备替换源 |
| `--recovery-release <id>` | 审阅已获准在迁移后架构上进行写入的回退版本 |
| `--recovery-run <uuid>` | 用于回退版本的原生资格验证运行 ID |
| `--recovery-probe <commit>` | 已通过资格验证的应用恢复探测的完整 Git 提交哈希 |
| `--first-write` | 检查受监督的应用以及针对增量迁移的首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json`。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。该操作不会执行优雅的应用排空；事后请检查正在运行的进程和所有者回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻模式（resident mode）下，所有者（owner）负责保持应用运行，而独立的守护者（guardian）负责监督后端。在耦合模式（coupled mode）下，守护进程同时也拥有应用进程，因此守护进程故障可能会中断应用运行。操作系统监督与应用监督各自承担不同的职责。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron service install` | 注册操作系统监督；常驻模式要求后端和所有者均已停止 |
| `omnitron service install --prepare` | 准备独立的所有者/后端服务定义，而不停止进程 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 独立于所选的守护者/后端，准备一个已安装的所有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用的 Linux 服务账号发布其经过检查的监督记录，并保留前序记录。 |
| `omnitron service system-pair <action>` | 主机管理员审阅、安装或启动专用的 systemd 服务对。安装和启动需要精确的审阅记录。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在专用 Linux 服务身份下读取两份保留的运行时预览。 |
| `omnitron service system-transition <operation>` | 监督已审阅的 systemd 服务对转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`reconcile`、`review-forward`、`resume-forward`、`verify-forward`）；当替换不兼容且被拒绝的直接操作器时，`--recovery-review` 也接受前一个 `prepared.json` 的 SHA-256。 |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | 在 Linux 系统交付转换期间检查或恢复遗留的被动暂存栅栏（stage fence） |
| `omnitron service recover-installation` | 检查或恢复中断的操作系统服务安装 |
| `omnitron service uninstall` | 停止受监督的守护进程并移除该服务 |
| `omnitron service status` | 查看操作系统是否正在进行监督及其报告的状态 |

准备阶段默认将两个角色都设为所选的已封装运行时（sealed runtime）。`--owner-runtime` 通过完整的 SHA-256 选择另一个已安装且经过验证的所有者。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审阅的停机之后，使用相同的所有者哈希、所选后端哈希和服务作用域进行安装。可在停止状态下重复执行 `service install --prepare` 以审阅不同的已安装角色。保存的计划必须仍然属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境会被完整保留，包括当前 shell 中不存在的密钥。无效的保存记录会拒绝准备操作。安装过程在运行时操作锁的保护下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺失 PID 并不足够。它不会自动停止服务、选择回退方案或升级旧所有者的能力。仅更新后端时使用 `backend upgrade`，并保留当前所有者。

| 平台 | 作用域（`--scope user\|system`） | 写入的文件 |
| -------- | ------------------------------ | --------------- |
| macOS | `user`（主节点默认值） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下另包含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下另包含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下另包含 `omnitron-owner.service`） |
| Linux | `system`（从节点默认值） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下另包含 `omnitron-owner.service`） |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 仍然保持原有的语义。优雅执行的 `omnitron down` 会以 0 退出并保持停止状态；而崩溃或 `SIGKILL` 导致的异常退出则会重新拉起进程（在 launchd 上为 `KeepAlive={SuccessfulExit:false}`，在 systemd 上为 `Restart=on-failure`）。安装系统服务并不会剥夺您使用 `down` 的能力。

在耦合模式下，监督器运行与 `omnitron up` 所派生的相同的 `daemon-entry.js`——即一套守护进程代码路径配合两个启动器——并且该入口点持有一个单实例 PID 防护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

自 Omnitron 0.4.9 起，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源文件未发生变化，修复后的包安装也会被重新解析。CLI 和 RPC 仅在确认应用已上线时报告成功；在重试之前，请检查失败或仍在进行中的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费端工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并监视其变化；`--stack <name>` 启用对受监视本地应用的刷新；`--reuse-only <digest>` 复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在已审核的基础设施上启动已停止的本地工作树并继续监视。添加 `--no-watch` 可仅运行一次。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 验证导入并显示当前活动来源。对于栈，将其 SDK 输出和当前所有者代数与记录的刷新回执进行比较。`--explain` 在不联系所有者的情况下（`admission: "not-checked"`），对本地注册表元数据、检出修订/树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新版 macOS 回执绑定 APFS 卷 UUID + inode）运行离线诊断。支持全局 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未更改且已接受的注册表 SDK 上确认一次全新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），而不影响其他栈。接受与仓库对象格式匹配的完整小写 SHA-1（40 位十六进制）或 SHA-256（64 位十六进制）消费端提交 ID。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在消费端提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 对照所有者检查已记录的 SDK 启动。省略 `--check` 以确认已获认可的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费端停止的情况下审核当前文件。`--review <digest>` 接受已审核的状态，并将先前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚产物恢复或准备已审核的冻结注册表 SDK 转换（验证完整的 SHA-1/SHA-256 消费端对象 ID；在没有先前 SDK 回执的首次转换中，可在 `plan.before.rollbackPatch` 下保留一个精确的已提交 `@omnitron-dev/prism` 补丁用于回滚；当检查固定了不同 pnpm 版本的对等本地项目时，将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 二进制文件的绝对路径） |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 在不重新构建或重新安装的情况下恢复保留的 SDK 字节和依赖绑定 |

每个命令都接受 `--project-dir <path>`。开发者选择仅针对本机有效。监视器在 `sdk dev` 的前台运行；保存选择并不会创建后台监视器。请保持该命令运行，或在退出后重新启动它。

`recover` 要求存在已验证文件所有权的保留转换，且源码应用处于停止状态。使用 `--stack` 时，它还会检查指定的本地栈。它会拒绝覆盖无关的编辑，或是在中断的构建或安装之前未记录所有权的输出。恢复操作会还原字节和绑定，但不会重启应用或证明其已就绪。恢复工作前，请先检查 `sdk status` 及已审核的栈状态。

自 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器以及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前构建。源码或依赖变更、未完成的构建或较旧的检查点都需要使用 `sdk dev` 重新构建；检查命令从不执行安装、构建或重启应用。

对于运行已确认注册表 SDK 安装的栈，`sdk status --stack` 还会验证由一系列已接受的 `local-sync` 运行时更新所产生的新应用代数（当已链接的 `registeredPath` 解析到其物理 `root`，且服务代数、所有者 ID、保留的停止 ID 与清单在 prepare、admit、restore 和 accept 阶段均匹配时，使用由 `runtime update prepare` 附加的只读 `registrySdk` 基线）。`registrySdk` 仅作为 `sdk status --stack` 的基线证据——它从不修改安装回执，也不授权 SDK 选择、恢复、对账或迁移，且不能由已中止的计划、回滚、普通停止/启动、`preservationRenewal` 或已更改的检出生成。在 SDK 保留期间，进度行最多每 2 秒（以及在 `verify` 阶段一次）报告一次已完成的常规文件数、符号链接数和逻辑 MiB。

SDK 监视使用 Xec Loader 进行文件系统监听。自 Omnitron 0.4.9 起，受监视的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项更改是否需要构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不受支持或无边界的监视根目录会产生明确错误。原子保存会被检测到，变更会被合并，构建期间所做的编辑会在构建完成后处理。生成的输出和已安装的依赖项不会触发重建循环。取消操作会关闭监视器并等待当前活动构建完成。
参见[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*（project）是一个包含多个命名栈的仓库。只需注册该仓库一次；子目录配置会向该所有者提供栈。关于组合与安全合并，参见[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一次仓库 |
| `omnitron project configuration list <project>` | 列出拥有的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源栈；可选的 `--registration` 会保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 在不重启应用的情况下将已导入的源恢复为独立注册 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖项与覆盖范围警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导程序并报告其基础设施要求 |

别名：`omnitron proj` 与 `omnitron project` 用法相同。

## 栈管理 {#stack-management}

*栈*（stack）是项目中的命名环境（典型值：`dev`、`staging`、`prod`）。栈将部署和基础设施的作用域限定为项目应用的一个子集。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 所有项目中的所有栈（使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认 `local`；`-a, --apps` 为逗号分隔的应用名称或 `all`，默认 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看栈内各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 按栈、节点和应用显示最新的远程传输观测结果，包括其操作 ID 和任何发布 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理员对[保留的容器观测信息](#revalidate-local)进行预览或确认（`--checkout-restart` 用于衔接早于检出网关重启恢复功能的旧版本地后端）。保持应用处于原本的停止或运行状态。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在运行中的本地工作树栈上对带有保留容器的[本地网关 Lua 重载](#reload-local-gateway)进行预览或确认（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后审查本地网关变更，而不启动应用。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储中获取缺失的发布版本，检查目标准入并在本地或远程栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动栈。显式指定的发布版本将成为持久化的本地选择，后续启动将复用该版本。配合 `--infrastructure preserve` 使用时，`--add-application` / `--return-expansion` 用于应用或回退单应用扩展。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地栈，并清除其发布选择。仅支持发布版本的栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止所涉及的节点上恢复保留的发布版本。部分成功和未确认的结果将以非零退出码退出。请在 `--json` 输出中检查每个节点。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器，同时保留卷。添加 `--keep-infrastructure` 可在停止应用的同时保留容器和所有权。执行时请使用相同的模式和摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详细信息（容器、端口） |

仅停止应用的维护性停止还会禁用自动应用恢复，并保留所选的发布版本。后端或所有者重启不会再次启动它；请显式使用 `stack start`。两种停止模式共享相同的权限、审查、执行屏障和逐节点回执。无法确认保留状态的旧版远程节点会阻止准备阶段，而不会接收破坏性的回退操作。参见[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 在本地 Docker 重启后 {#revalidate-local}

如果同一批容器重新恢复健康，但观测到的代次发生了变化，管理员可以在运行中的后端上审查相关证据。这需要一个拥有自身基础设施、具备保留分配且已有保留启动批准的已注册本地栈。

```bash
omnitron --json stack revalidate sample dev
```

对比预览中的项目、栈、容器 ID 和变更。在决定是否确认之前，请先检查 `data.launch`。

| 发生了什么变更？ | `data.launch` | 确认效果 |
| --- | --- | --- |
| 批准仍然匹配 | `unchanged` | 已保存的启动批准保持当前有效。 |
| 仅原生观测结果不同 | `renew` | Omnitron 使用该观测结果续期批准。 |
| 无法从新证据中重现先前的启动 | `separate-review-required` | 监控系统会收到新的观测结果。已保存的启动保持不变。 |

如果启动本身需要单独审查，请使用
`omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要进行确认，请将精确的 `data.digest` 传递给
`omnitron stack revalidate sample dev --review <digest>`。该操作会再次检查容器。若存在替换容器，或所有者、配置或入口绑定发生变更，则会阻止确认。这两个步骤均不会启动应用、置备容器、选择发布版本或运行迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在运行中、独立拥有所有权且带有保留网关容器的本地工作树栈上，管理员可以在两个不同的 40 字符 Git 提交之间审查并重载单个已存在的 `lua/*.lua` 文件（权限模式 `0644`），而无需停止应用或替换容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引和实时挂载文件是否与 `--to` 一致，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（或当先前已确认的重载仅等待监控对账时返回 `"adopt"`）以及一个 64 字符的 SHA-256 `digest`。使用 `--review <digest>` 确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一份私有的意图回执，发送一次 `HUP` 信号，等待同一 master 进程下的替换 worker 进程就绪，并仅在 `launch` 为 `renew` 时续期已保存的启动批准。如果确认期间 RPC 确认响应丢失，CLI 会以非零退出码退出并返回 `outcome: "unknown"`，且不会自动重试；在采取下一步操作前，请再次检查栈并重新预览。

对于已停用的本地栈，请将 `--retained-stop <uuid>` 与当前已完成的 `--keep-infrastructure` 停止配合使用（在没有活跃基础设施监控器运行的情况下执行冷网关停止时，`stack stop --keep-infrastructure --dry-run` 会设置 `coldGateway: true`，并且需要独立的清单确认以及显式的 `--review <digest>`，同时记录 `retainedGatewaySha256`）。`--revalidate` 和 `--retained-stop` 互斥，且 `--retained-stop` 必须是小写 v4 UUID。请核对每一个保留的容器 ID、启动时间和 Lua 哈希值。在添加 `--review <digest>` 时，请保持相同的提交和停止 UUID。预览和确认均会报告 `savedStart: null` 和 `launch: "separate-review-required"`。应用会保持停止状态。网关回执不会授权 SDK、备份或数据库迁移。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审查的停止操作之后，使用返回的摘要执行该精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布准入和原生基础设施证据。它会跳过置备、初始化配置、迁移、静态资源上传和环境置备；若存在不匹配则会拒绝启动。运行时或安装路径变更可能会使先前的摘要失效，从而需要重新审查。

`stack stop --keep-infrastructure` 会持久化地选择保留策略。普通的启动或自动启动无法静默将其替换为对账操作。显式的 `--infrastructure reconcile` 是一项需要单独审查的置备、初始化配置和迁移操作。有关职责边界，请参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告也会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过，可能包含计划中的创建或下载操作；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查通过并不证明数据库迁移或应用启动一定成功。该操作不会执行置备或迁移。

本地 Docker 检查包括已声明的容器所有权、规格变更、健康状态、镜像和命名卷的可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查仍保持显式不完整状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置是守护进程当前加载的配置；编辑项目配置文件后请重新加载它。

### 将已停止的栈迁移至已审查的节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的构建机器上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取该发布版本和接收方节点的公开主机配置及单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 对已安装的私有配置进行证明，并在 Linux 接收方上授权一次短时效的被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的票据安装已审查的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，核对针对钱包签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审查已停止栈的发布版本和接收方节点。将返回的摘要传递给 `--review` 会记录该放置决策（确认启动请使用 `stack confirm-start --journal-run <ids...>`）。 |

放置决策确定了目标节点。请在启动后验证运行时健康状态和应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态（存在时会输出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，使用 `omnitron watch resume <app> <receipt>` 恢复该注册以继续监听后续变更。

以下命令均接受 `[app]` 参数。未指定应用时，它们将作用于**所有**受管应用。

`start`、`stop` 和 `restart` 仅输出文本，并在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需以结构化方式查看操作后的应用状态，请使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定应用。全局启动也可以同时启动处于停止状态的守护进程。 |
| `omnitron stop [app] [-f]` | 停止所选应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止并重新启动 |
| `omnitron reload [app]` | 为指定的 bootstrap 应用按顺序重载受监督的子进程，在遇到首个子进程失败、身份变更或 30 秒健康检查超时时停止。经典应用将执行重启。当前批量命令会触发完整重启。 |

使用完整应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限制在单个进程组内。现有应用会沿用其已注册的启动定义，即使在项目重载之后也是如此。若两个栈共享同一个短名称，操作员必须选择完整名称。当缺少已注册句柄时，`start` 和 `restart` 会接受来自其匹配项目和栈的声明。如果指定名称的 `start` 无法连接到守护进程，它将报错退出。使用 `omnitron up` 启动守护进程时，也可同时启动其配置的栈。使用 `omnitron stop all` 可操作所有受管应用。这些操作均要求守护进程处于可响应状态。收到守护进程不可用消息或连接中断后，请务必使用 `omnitron list --json` 确认实际观察到的应用状态，切勿盲目重试。如需显式关闭守护进程，请使用 `omnitron down`。

按名称执行 `stop` 仅控制当前进程组；它**不会**在已启用的栈中持久化排除该应用。后续的栈启动或开机恢复仍可能重新启动该应用。请勿将成功的停止回执视为端口或工作负载身份会一直保留给替代进程的保证。`stack stop` 记录的是针对**整个栈**的持久化意图；它不能用于在同级应用保持活跃的情况下排除单个应用。[作用域所有者契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离边界，但面向外部的单应用生命周期接口尚未暴露该保证。

## 信息查询 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 每个应用占一行，其后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、Leader、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录生成初始模板。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 生成用于注册的空应用与栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要指定 `--force`。从 Omnitron 0.4.15 起，`--automation`、`--database` 和 `--service` 可为新的[项目初始模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请参阅[注册指南](./projects.md#bring-an-existing-project)。

**如何解读 `omnitron list` 的子行。** 每个缩进行对应应用进程拓扑中的一个条目，其中有两列所表达的信息无法用单一数字概括。

进程池条目（声明了 `instances > 1` 的条目）会运行多个进程，而该行仅显示其中某个进程的 PID，因此还会同时显示其实时工作进程数：`transform (worker) ×2`。当该数量与拓扑声明发生偏差时，会以黄色显示为 `×1/2`；`doctor` 也会将该偏差作为检查结果上报。

当没有统计该行的重启次数时，`RST` 显示为 `-` 而非 `0`。监督器按子进程维护重启计数，而进程池并非单个监督子进程，因此对进程池行而言，准确的表示是“未跟踪”。若显示为 `0`，会使“从未重启”与“未统计”看上去毫无区别。

`UPTIME` 表示该行所打印 PID 对应进程的运行时长，而非整个应用的运行时长。如果某个应用已运行一周，而其下的某个子进程在一小时前重启，则该子行显示为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与控制台 **System** 页面相同的有界采集器。指定节点时，会通过经过身份验证的网格网络进行查询。JSON 输出包含目标、采集耗时、完整性以及完整快照。可查看 `snapshot.unanswered` 以了解单个采集器的失败情况。退出码为 1 表示读数不可用、已过期、不完整，或主机时钟超前过多。此时 JSON 输出中仍会包含所有成功采集的指标。

栈启动同样会在 JSON 中暴露其结果。只有当栈正在运行、所有上报的应用均在线且没有缺失的基础设施或节点时，才会返回 `outcome: "confirmed"`。部分响应会包含受影响的资源并将退出码设为 1。传输超时会使结果处于未确认状态；请在重新发起请求前先检查栈状态与部署历史。

## 监控 {#monitoring}

常驻模式使用相互独立的所有者（owner）服务与后端守护（guardian）服务。有关准备工作、崩溃恢复、系统作用域以及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时追踪或查看日志。省略 `[app]` 时读取守护进程自身的日志。

| 选项 | 效果 |
| ------ | ------ |
| `-f, --follow` | 持续流式输出新增日志 |
| `-n, --lines <N>` | 显示最近 N 条日志（默认 `50`） |
| `-l, --level <lvl>` | 指定最低日志级别，支持 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal`。使用 `unknown` 或应用自定义级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--status` | 显示本地采集、持久化队列及数据库提交状态 |
| `--node <name-or-id>` | 从单个已注册远程节点读取复制记录；绝不会回退到本地文件 |

生产环境排查问题时请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与控制台相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 表示查询本机。JSON 输出会记录日志来源和节点；结果为空并不代表未发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表盘，实时显示各进程的状态、CPU、RSS 内存及重启次数。按 `q` 退出；不支持 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标汇总的守护进程与应用健康报告。省略 `[app]` 时输出完整的守护进程摘要；支持 `--json`，且当整体状态为降级（degraded）或不健康（unhealthy）时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置文件检查聚合等待事件、表计数器、整库大小 `databaseBytes`、关系表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小与扫描次数 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或控制台中分别重置指标数据和运行日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可使用 `--dry-run`（默认行为）预览所选历史记录的大小。`--scope` 支持 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 均要求传入小写 v4 UUID，且两者之间以及与 `--dry-run` 之间均不能组合使用；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数都会被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库中所有应用的对应历史记录（`public.metrics_samples` 和/或 `public.logs`），包括已同步的副本。审计记录、同步回执、日志文件、备份以及远程数据库均保持不变。重置后仍可能出现队列中待写入或新产生的条目。

请在两分钟内在同一会话和同一作用域下使用 `--review <uuid>` 进行一次确认。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时请使用相同的作用域通过 `--receipt <uuid>` 查询结果，而不要重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状态、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应无法覆盖失败的应用级检查。未指定应用名称时，会包含所有本地应用及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级或不健康状态时，人类可读模式与 JSON 模式都会以状态码 1 退出；JSON 输出会保留各项独立检查及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，以发现尚未纳入注册表跟踪的 Omnitron 托管进程和容器。在接管现有节点群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整正在运行的 bootstrap 应用中某个已声明进程池的大小。进程名称为必填项；经典应用和单例进程无法调整大小。数量必须为正的安全整数。固定进程池接受从 1 到其配置的 `maxInstances`（未配置上限时则为声明的大小）之间的值。自动进程池会保留其声明的初始大小作为下限，并使用其配置的上限；若未配置上限，则使用初始大小的四倍。

此操作会在重启前临时更改运行时成员数量，但不会重写应用配置；重启后将恢复为声明的大小，且自动扩缩容仍保持启用。返回结果会报告所选进程池的观测数量。对于智能体调用，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请先检查该进程池的状态再决定是否重试。

所有者（owner）必须宣告支持 `processPoolResize@1`。较旧版本的所有者会拒绝该请求且不会更改应用状态。仅更新后端并不会为正在运行的所有者新增此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境进行一次全面检查，报告发现的问题以及用于定位问题的依据和修复命令。

该命令直接读取数据库，而不通过守护进程，因为即使守护进程的数据库模式（schema）丢失，它仍然可以正常响应 RPC 请求。

**检查内容。** 每条检查结果的 `id` 都以所属领域开头，因此下表与输出中使用的列表一致：

| 领域 | 检查内容 |
| ---- | ---------------- |
| `daemon` | 是否响应、响应速度、是否近期重启过，以及是否正在聚合指标 |
| `app` | 托管应用及其子进程，以及它们声明的端口与实际响应的端口是否一致 |
| `disk` | 实例文件系统上的可用空间以及 Linux RAID 或 NVMe 健康状态。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其原生探针新鲜度（`infra.health-probe`）、存储/MinIO 容量余量（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、其发布的端口，以及脱离堆栈的容器 |
| `db` | 可达性、守护进程所需的表、待执行的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小/膨胀情况（包括最早一行数据的存留时间以及引导预览 `omnitron telemetry reset --scope <metrics\|logs> --dry-run`） |
| `build` | 比构建产物更新的源码、从未构建过的源码，以及运行着旧于当前构建的守护进程 |
| `webapp` | 控制台是否正在提供服务，以及其代理是否能连接到守护进程 |
| `logs` | 某条消息主导当天的错误；重复日志占主导但没有单一消息占主导；日志行被重复存储；某项操作正在被无限制地重试 |
| `alerts` | 表达式永远无法触发的已启用告警规则 |
| `metrics` | 是否完全没有收到任何 CPU 或内存读数 |
| `project` | 每个已注册项目的配置，直接从文件读取而非从守护进程获取 |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从当前主机外部访问 |
| `doctor` | 因自身原因而失败的检查，从而确保检查缺口永远不会被静默忽略 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读的输出（见下文） |
| `--volumes-only` | 按需检查已挂载卷（按套接字指纹、设备和文件系统 ID 分组，检测 `capacityVaries`） |
| `--compare-volumes <file>` | 将当前已挂载卷的观测结果与已保存的 `--volumes-only` JSON 快照进行比较 |

当任何检查结果的严重级别为 `error` 时，退出码为 `1`，因此它可用作 CI 门禁。

**“no problems found”的含义。** 无法运行的检查会与已运行且未发现问题的检查分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

数据库不可达会导致五项检查无法执行，守护进程无响应则会导致七项检查无法执行。如果没有该部分内容，静默跳过的检查缺口与完全正常的结果在输出上会完全一致，从而将运维人员引向相反的判断方向。

在 `--json` 输出中，同样的区分由两个字段表示：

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

`ok` 表示“未发现问题”；`complete` 表示“所有项均已检查”。仅读取 `ok` 的门禁无法区分健康的安装环境与未经完整检查的环境。

检查结果带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会列出其检查原本应报告的 id，当某项检查对应多个结果时则以 `prefix.*` 表示。

`project.config-unloadable` 值得在遇到问题前提前了解：当守护进程遇到无法加载的配置时，它会拒绝启动，而不是以空应用列表启动；因此该检查结果正是您在该项目目录下执行 `omnitron up` 失败时会看到的提示。该检查直接读取配置文件，而非向守护进程查询，因为几小时前加载过配置的守护进程无法告知您该文件此后是否被编辑过。

### `omnitron storage roots` {#omnitron-storage-roots}

预览或保存用于可选控制器存储批量预留的实例本地文件系统标识（`device` + `inode`）（可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

添加 `--native` 可直接针对原生本地主机。在配置了虚拟根路径的托管主守护进程上，这些根路径还会激活[控制器指标预留保护](./observability.md#virtual-host-reserve-protection)。参见[存储根与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

针对应用的深度诊断——包括暴露的服务、内存分布和待处理请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖关系图，而不是内存/服务信息 |
| `--format <mermaid|dot|json>` | 图表格式（默认 `mermaid`） |
| `--focus <token>` | 将图表限制为单个令牌（token）及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在托管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

当参数看起来像 JSON 时会按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（在合并项目、堆栈和单应用覆盖配置之后），默认对敏感值进行脱敏处理。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示敏感值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计跟踪中记录一条条目） |

## 远程守护进程 {#remote-daemons}

对本地节点和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 取消注册 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias\|uuid> [--health]` | 按别名或精确的已注册节点 UUID 检查运行中的角色、所有者观测状态和应用进程（传入 `--health` 可包含带有界失败代码的当前守护进程/应用健康状态） |

## 舰队操作 {#fleet-operations}

在所有远程节点（以及本地守护进程）上进行聚合操作。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 整个舰队的状态 |
| `omnitron fleet health` | 整个舰队的健康状态 |
| `omnitron fleet metrics` | 整个舰队的聚合指标 |
| `omnitron fleet list` | 列出舰队成员，包括心跳新鲜度和活动的放置保持（placement-hold）修订版本 |
| `omnitron fleet drain <member-id> [--apply]` | 预览（默认）或施加精确端点的放置保持；正在运行的进程保持运行 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 当成员具有新鲜心跳（`<= 30s`）且修订版本匹配时，预览或清除放置保持 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 预览或清除离线成员上的放置保持，并将其标记为离线（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 依据固定的请求和回执字节验证先前发布的本地静态资源池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作负载的情况下观察直接的 Linux 系统转换 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驱动或检查 Linux 系统转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`status`） |

对于已注册的 Linux 系统，请遵循[交付与转换](./cluster.md#linux-system-delivery)。
对于应用资源，请参见[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（领导者选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 已确认的权威状态、原因、租约新鲜度、纪元（epoch）以及基于接收端隔离（recipient-fenced）的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作需要在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 使用隐藏终端输入或标准输入（stdin）存储密钥 |
| `omnitron secret set <key> --stdin` | 用于自动化的显式标准输入模式 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键（值隐藏） |
| `omnitron secret delete <key>` | 删除密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从单个密钥库 JSON 密钥 `{ "user", "password" }` 原子化地物化或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（位于 `0700` 目录内的 `0600` 文件），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到所选的活跃本地控制器，执行一次密钥库读取，验证 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）和可打印 ASCII 凭据令牌（拒绝 `user` 中包含 `"`、`#`、`\` 和 `:`），通过权限为 `0700` 的 `.{name}.pending` 暂存目录对并发写入进行串行化，对文件及父目录执行 `fsync`，并将 `health.netrc` 原子重命名到位。它会拒绝符号链接、硬链接、未托管文件、错误的权限模式/UID 或大小超过 4096 字节的文件；中断的写入进程会留下 `.{name}.pending`，阻塞新的同步操作，直到运维人员确认退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不要直接绑定挂载该文件。

守护进程将加密信封（encrypted envelope）存储在其 SQLite 状态存储中；早期的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程拥有对密钥库的写入权。被拒绝的 RPC 写入永远不会回退为直接修改其文件。

省略值即可在终端中无回显地输入，或通过安全来源从 stdin 传入。输入大小限制为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及位置参数与 `--stdin` 冲突的输入来源均会被拒绝。位置参数值仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会暴露它们。`secret get` 会刻意打印密钥值；请仅在确实需要该输出时使用。

请在项目配置中保留引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用限制了哪个应用可以接收该值。不要将凭据放在源码文件、前端打包产物或命令行参数中。静态加密并不能免除保护密钥库口令、状态备份和主机账户的责任。

远程部署通过 Xec 的 SSH stdin 通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令行参数中。现有的部署租约仍然会对这些操作进行隔离保护。节点配置会物化为私有文件（0600），以便应用可以独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用自身仍必须避免打印密钥值。失败或中断的迁移不会自动重试：请在决定是否再次运行前先检查其账本（ledger）。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 执行已注册的单步部署流水线（根据 `OMNITRON_DEPLOYMENT_TARGET` 进行检查——请参阅[验证部署回执](./releases.md#deployment-target)），或执行原生的经审核不可变发布替换：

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

你也可以直接通过 `omnitron stack start <project> <stack> --release <id>` 部署或回滚已构建的发布版本。恢复到先前版本时，使用前一个 ID 执行相同的经审核工作流。对于本地栈，请参阅[固定本地栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 为保留的拒绝命令：它们会以非零状态退出且不更改应用程序，因为其原有的单应用路径既无法安装指定版本，也无法恢复更早的制品。对应的 RPC 变更同样会在数据库或进程发生更改之前拒绝请求。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用程序制品，但不发布或启动它。要构建包含源提交、清单和门禁的发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示此主机上所有 Tor 容器的 Tor 隐藏服务洋葱地址，或按单个 `[project]` 与 `[stack]` 筛选。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理按每个应用的 `omnitronConfig.infrastructure` 配置预置的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 效果 |
| ---- | ---- |
| `omnitron infra up` | 预置并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其卷。旧版 `--volumes` 选项会被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查此主机，或解析已注册的栈并显示其本地容器或远程各节点的观测状态。[读取清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看单个或全部基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL Shell 或执行一次 SQL。该命令返回客户端退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis Shell 或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 搭配 `--stack` 时，通过已注册的栈所有者（`OmnitronProject`）审核（`--dry-run`）、执行（在使用 `--keep-infrastructure` 停止应用后，配合 `--review` + `--request-id`）或检查（`--status`）迁移；对于带有按程序分类账本的已准备本地发布版本迁移，请附加 `--release <id> --ledger <file>`。在独立生态系统中不带 `--stack` 时，按依赖顺序运行工作区的 `pnpm run migrate` 脚本。请参阅[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有卷重建所拥有的容器。 |

直接基础设施变更需要独立安装环境。对于声明了命名栈的项目，请使用项目与栈生命周期来预置或移除容器。已注册的节点需要通过集群生命周期协议完成准入。直接容器操作会在移除前验证所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 检查单个定义及其当前修订版 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在不覆盖并发编辑的前提下替换其经审核的修订版 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 持久化一个稳定的经审核请求但不执行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并一次性启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从经审核的检查点继续执行，不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执但不分派新工作 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 读取当前修订版并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 检查步骤、尝试次数、状态、保留的输出以及可选的 Shell 回执校验 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据传递，而非源代码替换。失败、已取消和已中断的运行都会使状态命令返回非零退出码。有关定义、限制和恢复行为，请参阅 [Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；未指定参数时，备份本地已预置的所有堆栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获指定存储桶当前的全部对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获指定堆栈的 onion 身份标识 |
| `omnitron backup full` | 遍历此主机上的堆栈数据库、已声明的 MinIO 存储桶、Tor 密钥及守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、堆栈、目标与存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（所有）数据库或 `full`（全量）备份配置定时任务 |
| `omnitron backup schedules` | 显示已配置的定时任务、最近一次执行结果与下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时任务 |

要从周期性 `all` 或 `full` 备份中排除某个本地数据库，请在拥有该定时任务的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标识出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每次执行的 `excludedDatabases`。手动运行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

资源备份请显式指定项目和堆栈。在应用写入器停止期间保留的基础设施仍可寻址。守护进程会校验容器归属并使用其不可变 ID。归档索引会记录项目、堆栈和存储桶；恢复操作在原始位置不可用时会直接拒绝执行，而不会转而选择其他堆栈。缺少原始位置元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建与恢复均需要管理员权限。CLI 与 Console 客户端共享 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 备份会独立报告每个目标，包括未声明的存储桶清单及失败项。它覆盖接收请求守护进程上已预置的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自堆栈中声明的 `buckets`。显式制品捕获可以指定同一已预置服务上的其他存储桶。

对象内容通过共享备份流水线以有界并发方式流式传输。每次操作拥有私有的凭据目录；凭据不会出现在主机命令行参数中。只有在传输和归档校验均完成后，快照才会发布。复制期间清单发生变化、存在不支持的对象名称，或在可移植文件系统上发生名称冲突时，均会触发显式失败。

此类对象归档仅保留当前字节内容，不包含 S3 版本历史、策略、对象元数据或标签。全量备份并非跨服务的原子快照。需要应用级一致性时，请先静默写入器。恢复操作会覆盖归档中包含的键，保留其他键不变，且要求目标存储桶已存在。若恢复中断，请先核对并修复目标端，再恢复写入器运行。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一超时期限。单次转储或恢复的默认数据库传输预算时间为 30 分钟。可在各守护进程上按[数据库备份策略](./configuration.md#database-backup-policy)中的说明进行配置。目标文件以独占方式创建，绝不会覆盖已有文件。在确认发布成功前，系统会同步文件内容及其所在目录。若无法确认发布或索引写入成功，完整的目标文件将被保留，且错误信息会明确指出该文件路径及不确定状态。再次执行操作前，请检查该路径及备份索引。

只有当 SQLite 索引持久化确认了相同的标识和元数据后，历史的 `.meta.json` 记录才会被删除。遇到数据库错误、记录冲突或文件删除失败时，源记录会保留以便后续重试。此机制用于保护索引，但并不验证归档是否能够成功恢复其应用数据。

请求失败、部分捕获或空捕获均会返回非零 CLI 退出状态码。恢复和定时任务变更操作需要获得正向确认。读取类命令能够区分诊断数据缺失与索引为空这两种情况，且在没有任何备份或定时任务时仍会展示未覆盖的堆栈。之前失败的定时任务会在原本成功的状态查询中继续作为警告呈现。

`omnitron backup schedules` 会在定时任务及其最近结果旁报告有效的数据库传输预算时间与 `databaseFreshness`（`source: 'postgres-index'`，将已编目的本地 PostgreSQL 数据库划分为 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 和 `inventoryIncomplete`；`omnitron backup list` 同样包含这些字段）；`--json` 返回相同的诊断数据。预算时间耗尽属于操作失败，绝不会被视为成功的部分备份。PostgreSQL 恢复会忽略个人 `psql` 启动文件，并在遇到第一个 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已应用到目标库的语句：恢复过程并非单个事务。在决定再次恢复或采用其他方式挽救前，请保持写入器停止并检查目标库。

本地 Docker 客户端退出并不证明其容器内命令已停止运行。流水线会报告未解决的清理状态，而不会声称进程已终止。数据库传输预算适用于此守护进程上的每次 PostgreSQL 转储或恢复；S3 传输与 Tor 归档有各自独立的限制。目前尚未实现按数据库覆盖配置以及经过验证的容器内 exec 终止机制。

### 检查并协调单次操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们使用与控制器相同的回执；不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 列出未完成的备份与恢复尝试。传入完整 UUID 可读取该次尝试的详情，包括其终态历史记录。检查操作为只读操作。取消与协调均需要管理员权限，且必须提供检查时获取的精确修订版本号（revision）。使用过期的修订版本号会直接失败，不会自动重新获取新版本号并重试操作。

`reconcile` 观察同一次执行的当前状态，绝不会重复执行转储或恢复。`cancel` 请求执行属主停止该次尝试并等待其有界确认。成功的协调可能返回 **failed**（已失败）的备份：这表示已确认其执行停止，而非已创建归档。未完成或未知状态的结果会返回非零退出码及 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用锁。两个命令均不会提升未完成的归档，也不会在容器创建未获确认时凭空编造容器 ID。

在包含 `982499fb` 构建的后端中，超时的数据库传输会带有 `BACKUP_DEADLINE_EXCEEDED` 错误码。操作前请先读取其 `state`。`failed` 回执确认执行已结束；`unknown` 回执意味着期限已到且执行仍需协调确认。操作 UUID 将该回执与包含传输阶段及归档字节数的守护进程诊断信息关联起来。在更早期的构建版本中，当回执仅报告 `BACKUP_FAILED` 时，请查阅对应的定时任务执行记录或守护进程错误日志。

### 审核未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器协调无法确定某次数据库备份的结果时，管理员可使用 `omnitron backup acknowledge` 在不断言旧备份已成功、失败或停止的情况下，允许发起新的备份：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录已认证的操作者、原因、时间戳以及已审核的修订版本号。其状态仍保持为 `unknown`，没有任何完成证据或经认证的归档。现有归档及未处理的暂存文件保持原样。旧操作 ID 无法再次运行。**新的**备份 ID 可以认领该数据库，而在原生协调确认旧执行已停止或不存在之前，针对该资源的恢复及其他影响性操作仍处于阻塞状态。当控制器仍拥有该次尝试或正在准备运行时交接时，会拒绝审核请求。`backup operations` 会继续显示已审核的未知状态尝试。

零退出状态码仅确认审核决策已提交。若响应过程发生中断，请检查原始回执，切勿使用更新的修订版本号重复提交决策。取消与协调操作仍各自保留其结果检查逻辑。

对于早于此 RPC 版本的控制器，`--offline` 使用相同的操作日志。它要求所有托管服务已通过正常生命周期停止、已记录属主实现干净关闭并提供原生进程证据，且所选运行时支持备份审核。该命令本身**不会**停止服务。走此路径前请提前准备维护窗口与回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦记录了审核，运行时选择、后端替换与恢复流程都会拒绝无法保留该审核历史与恢复限制的控制器。即使应用发布版本或执行属主回退至先前版本，回滚也必须保留兼容的后端。这是一项准入决策，并非对缺失执行回执的修复。

定时任务在守护进程重启后依然保留；守护进程停机期间定时任务不会运行。活跃的捕获、恢复以及定时保留任务会阻塞后端交接。准备阶段会暂停定时任务准入，若交接中止，则会重新启用已持久化的定时任务。

Omnitron 0.4.9 还对显式 `OmnitronBackups.deleteBackup` 操作增加了防护屏障。归档删除为异步操作，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复与删除操作会串行执行；互不相关的归档之间仍保持独立。只有在归档文件及其索引条目均被移除后，删除才会获得确认。若删除失败，请在重试前检查报错中报告的 ID：文件可能已被删除，而索引仍保留未完成的清理记录。列表查询操作绝不会隐式完成此类删除。

## Kubernetes {#kubernetes}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

为集群运维和远程部署注册物理机或虚拟机。与 `remote daemons` 不同——节点是 SSH 目标主机，其上可能运行也可能未运行守护进程。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron node list`（别名 `ls`） | 列出已注册节点及最近观测到的连通性。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（见下文参数选项） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（若省略则检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未校验指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从一个已纳管的工作节点入队并验证一次[标记测试事件](./observability.md#alert-drill)。需要管理员权限。 |

在集群自动化场景中请使用 `omnitron --json node list`。每个节点都包含完整 ID、端点、运行时、标签以及最近一次状态。状态为 null 表示控制器尚未获取到观测结果。该命令同样适用于较旧版本的控制器。

需要解析原始节点检查结果的浏览器端和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。该模块会将每条观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。读取或编辑节点时，内联密钥会显示为 **Keep stored key**（保留已存储密钥）。更改节点的主机、端口或 SSH 账户需要显式选择凭据。现有的内联密钥会在启动期间迁入密钥库（vault）。如果密钥库不可用，控制器会保留原始凭据以便恢复，并报告待处理的迁移任务。

除非指定了 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、数值和规范化后的标签，将源端保留的样本与 PostgreSQL 中的数据进行比对。匹配的样本会被复用；缺失的样本会通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才接受确认凭证（proof）。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认值为 `1`，可接受范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解析的源数据行以及一个 `continuation` 对象。可使用 `--after`、`--through` 和 `--epoch` 分别续传其中的 `after`、`through` 和 `epoch`。如果确认失败，请使用相同的游标重试。重复执行已完成的修复不会产生新的样本。

源端必须支持对账协议。没有未校验条目的旧版本节点会以空操作（no-op）响应。对于存在数据缺口的旧版本节点，请准备兼容更新或经审核的维护工作节点；该命令不会静默执行 SSH 代码。请参阅[历史数据对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 参数选项 {#omnitron-node-add-flags}

| 参数选项 | 是否必填 | 默认值 |
| -------- | -------- | ------ |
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

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码输入提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不修改节点。管道输入会持续读取直到 EOF；末尾的一个 LF/CRLF 会被移除，空格则予以保留。输入上限为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式变更，否则传入的密钥归属于节点当前已注册的认证方式。因此，对于已使用密钥认证的节点，接收密钥口令时无需重复指定 `--ssh-auth key`。

## Webapp（控制台 UI） {#webapp-console-ui}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自启动；`-f, --force` 显式替换归属当前实例的容器 |
| `omnitron webapp stop` | 停止当前实例的 Console 并禁用自启动 |
| `omnitron webapp status` | 读取容器状态和已发布的访问地址 |
| `omnitron webapp open` | 打开 Console，必要时临时启动而不更改自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的 Console 生命周期管理。启动操作会使用正在提供服务的守护进程的本地管理员套接字，以及其配置的端口和发布策略。状态查询和停止操作会独立检查 Docker，因此后端故障不会阻碍停止其对应的 Console。正在进行的已审核运行时更新会锁定 Console 的变更，直到其回执达到终态。这些本地生命周期操作使用原生 macOS/Linux 文件锁。

这五个命令均支持全局 `--json` 参数。构建输出包含 `distPath` 和 `durationMs`，且构建器子进程的输出会被捕获。启动命令会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止命令会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在已保存的可更新守护进程配置。打开命令会等待系统浏览器启动器，并报告 `browserOpened` 以及此前是否先启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败，且可能已产生部分变更）以及 `"applied"`（Console 操作已完成，但后续步骤如打开系统浏览器失败）。`applied` 结果并不会触发回滚。重试前请先执行 `omnitron --json webapp status` 检查状态。

## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 查看知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 测试知识库查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ------ | ---- |
| `0` | 成功 |
| `1` | 一般性失败（守护进程不可达、授权/RPC 错误、配置错误、门控失败或阻塞项） |
| `2` | `JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配、`cluster status` 中 `OmnitronCluster` 不可用，或 `stack diagnose` / `release status` 证据不完整 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这些退出码足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** —— 通过管道传给 jq 进行各类脚本化检查。
- **`omnitron logs my-app -f --grep error`** —— 按高频模式过滤并实时跟踪日志。
- **`omnitron exec my-app users findById '"u_42"'`** —— 注意参数需要用引号括起的 JSON 字符串。
- **在执行 `up` 之前先运行 `omnitron status`** —— 先检查已在运行的服务，可避免意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** —— 切勿解析带样式的终端输出，其格式并不稳定。

## 发布版本 {#releases}

`omnitron release` 用于从项目和运行时提交构建并校验产物。有关构建、证明（attestation）、产物存储传输及保留策略等命令，请参阅[发布与校验](./releases.md)。

使用 `omnitron release status <project>` 可以查看当前的栈状态、节点可达性和应用数量，以及它们最近一次记录的部署信息。`--json` 会携带相同的证据信息。退出码 `2` 表示返回结果不完整（包括未上报当前发布版本标识的情况），绝不应将其视作“未部署任何内容”。`release list` 和 `show` 描述的是控制器产物和审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会增加对每个栈所保留的归档文件、引导程序以及上报的框架构建版本的显式只读检查。它不会重启应用，也不会改变其启动证据。归档文件的 SHA-256 和字节数用于标识每个匹配的目录发布版本；任何修改、存在歧义的匹配以及不可用的节点后端都会保持可见。JSON 输出会将这些结果保存在 `installed` 字段中，与已校验的启动回执和审计历史分开存放。引导程序匹配只是一项部分检查，不能作为所有已安装或已加载代码的完整证明。该操作对只读查看者（viewer）开放，并受限于节点、归档数量及超时限制。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程栈上运行项目的账户工具。`--username` 创建账户并将生成的密码存入密钥库；`--show` 和 `--census` 用于检查；`--remove` 需要提供账户 ID。项目负责提供其角色模型和工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置限时锁；`off` 释放该锁。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定名称的应用程序。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入已封装的 Linux 构建产物。相同的导入会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并启动资格验证。`--stage` 分发匹配的目录构建。`--apply` 在每个节点通过资格验证后提交计划。`--wait` 跟踪资格验证或激活过程。使用 `--request-id <uuid>` 实现幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动经过审核的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划及每台服务器的结果。使用 `--wait` 进行跟踪。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核对不确定的结果（针对更新的已封装提交进行核对时，请使用 `--superseded-by`）。 |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | 已注册的 Linux 系统交付、接收器准入和被动阶段隔离恢复命令。参见 [Linux 系统交付](./cluster.md#linux-system-delivery)。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨版本保留不可变静态资产池。参见 [不可变静态资产池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用于对遗留基础设施绑定进行双向 Ed25519 + X25519 审批的本地 Unix 套接字托管工作流。参见 [保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地已安装的 Agent Studio 提供商 CLI 和适配器就绪状态。 |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。参见 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。如果工作树存在未提交更改，则需要 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成密钥库密钥而不打印其值。`--bytes` 接受 16–1024，默认 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在密钥库键之间复制值而不打印该值。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不做修改的情况下检查远程主机服务。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。凭据配置键会被拒绝。 |
| `omnitron audit` | 按最新优先顺序列出控制面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 继续翻页；请勿同时使用这两个游标选项。`--limit` 接受 1–500，默认 50。 |

账户清理模式由项目工具自身提供：`--leftovers` 执行普查，`--leftovers rehearse` 在会回滚的事务中预览删除操作，而 `--leftovers apply` 请求提交删除。在应用清理前，请先检查普查结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示其 ID、修订版本和资源。已完成的归档仍然可用。已结束的尝试无需取消；变更后的或新的活动尝试则需要重新审核。自动回滚无权取消在规划之后启动的备份。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 要求选定节点根据其回执恢复捆绑包激活。请使用相关操作生成的回执；恢复并非全新发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机拥有的入口。基于清单的操作使用 `expectedGeneration` 进行 CAS（比较并交换）检查，从而防止过时计划覆盖更新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理设置
- `omnitron --json infra ingress status` — 读取已配置和观察到的代次（generation）、`ownerRevisions` 以及 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存加上真实的 `nginx -t`（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布加上回环确认（支持 `preparedOwnerRevision` 和初始遗留 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚一个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入之前，回滚初始序列号为 1 的遗留源站接管
- `omnitron --json infra ingress recover` — 协调中断的发布或接管日志

清单架构和接管前提条件参见 [主机拥有的公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控维护窗口，请保留所有者的域名、TLS 和保留端口，并为每个路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者保留其路由。请保留上一代次和维护所有者修订版本以供 `infra ingress restore` 使用。仅在私有就绪检查通过后再开放流量。恢复入口仅更改路由，不会影响应用进程或数据。维护状态在守护进程重启后依然持续，直至执行显式发布或恢复操作。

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
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上签署经过审核的注册。提供 `--key-file` 和 `--output` 以写入公开的已签名注册。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自正在运行的守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，带续传游标 |
| `omnitron access create` | 创建账户，密码从隐藏提示或标准输入读取 |
| `omnitron access role` | CAS（比较并交换）角色变更和会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 Shell |
| `omnitron terminal list` | 列出此调用方拥有的会话 |
| `omnitron terminal close` | 关闭拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的 Console 文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检变更使用观察到的 `--version`。针对单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择归档文件或还原文件夹；`archive-formats --node <source> --to-node <destination>` 可探测节点对。标志、示例、所有权、限制和恢复参见 [文件工作区](./files.md)。

栈停止/状态 JSON 包含一个带有逐节点确认信息的持久 `stopOperation`。丢失的回复属于未确认状态，在所有必需节点确认停止之前，CLI 将以失败状态退出。重试、现有分配绑定及升级前提条件参见 [已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的作用
- [守护进程](./daemon.md) — `up` / `down` 实际执行的操作
- [服务参考](./services-reference.md) — 每个 CLI 命令所针对的 RPC 接口
- [Console](./console.md) — 等效的图形界面
