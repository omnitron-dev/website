---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、检查审批授权的内容，并找到对应的操作指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "5b274b0a0ab6cc68"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一可执行二进制文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC 进行通信。本地构建、配置与迁移命令在 CLI 进程中执行；即使守护进程未运行，也可以执行应用迁移。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的可用选项。本页面对应 [API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令可能需要比已发布包中更新版本的控制器。

## 检查运行中的节点 {#check-a-running-node}

先从只读检查开始。请将 `edge` 替换为列表中的节点名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的内容 | 查看位置 |
| --- | --- |
| 是哪份代码发起了请求？ | CLI 版本归属于执行该命令的机器，即使对于远程请求也是如此。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包和 Git 提交。backend 交接可能会使其他角色仍停留在较早的构建版本。 |
| 观测结果是否为最新？ | 在解读进程状态之前，请先检查 **Owner RPC**、观测时长（age）以及 owner 纪元（epoch）。 |
| 为什么运行中的应用没有 PID？ | 一个组中可以包含多个进程。请加宽终端窗口并查看缩进的进程行，以获取其名称、状态和 PID。短横线（`-`）表示该行未提供 PID。 |
| 应用是否已准备好提供请求服务？ | 使用 `omnitron stack status <project> <stack>` 进行健康状况与发布版本确认。处于在线状态的进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺少证据。如需自动化处理，请请求 `omnitron --json remote status edge`，并检查返回的各角色及应用代次（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题，并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令，名称会保留在您的浏览器中。请您自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取一份快照，然后等待对同一组进程连续两次健康的观测结果。请将 `reports` 和 `dev` 替换为您的项目和栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能会有替换进程上线。CLI 会检查每个进程的代次（generation）、PID 和重启次数，以及发布版本、启动和基础设施证据。一旦进程身份发生变化，就会重新开始新一轮的两次观测。超时会保持栈状态不变。

如果缺少某个前置条件，请先[检查计划的变更](#stack-management)，再决定是否启动。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。您也可以[在 Console 中查看相同的作用域](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量 | 效果 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 机器可读的 JSON 输出；抑制加载动画和样式输出 |
| `--version` | 打印 CLI 版本 |
| `--help` | 查看各命令的帮助信息 |

支持 `--json` 的命令会在标准输出（stdout）上返回一条 `{ "ok": true, "data": ... }` 结果；错误则会通过标准错误（stderr）返回 `{ "ok": false, "error": ... }`。机器输出是一种显式的操作契约。不支持该标志的命令会在**加载或执行其操作之前**就拒绝该标志，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 和 `outcome: "not-started"` 退出；它们不会先执行操作然后再对输出报错。此行为同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令以及别名。

若声明支持 JSON 的命令在返回时未输出结果，则会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：重试前请先检查状态。有限命令会在退出前校验其输出并排空 stdout 和 stderr，因此在将大型日志导出内容通过管道传输给其他进程时仍能保持完整。请同时检查 JSON 结果与退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| --- | --- |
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
| **应用生命周期与监控** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **信息与系统** | `list`（别名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **监控与观测** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **扩缩容** | `scale` |
| **诊断与存储** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **数据库模式（Schema）** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **集群编队（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式捕获私有 SQLite 中的引导依赖声明。该命令需要 admin 权限，使用受限的独立读取器进程，并在保留上一次成功元数据的同时返回每个应用的失败信息。图谱读取对 viewer 仍保持可用。在应用或依赖项重新构建后应执行刷新；可使用 `project topology` 或 `topology show` 检查源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可读取针对独立拥有的本地栈所准备的候选版本的声明。管理员可以在上一版本仍在运行时捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology capacity <project> <stack> [--draft]` 会将栈所声明的 `capacity` 策略与已配置、就绪及计划中的副本数进行比较，并可选择将符合条件的增量暂存到拓扑草稿中。

`omnitron topology show <project> <stack>` 用于读取已配置、期望和观测到的部署位置（placement）。`export` 写出可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行验证；`apply <project> <stack> <plan-id>` 接受该目标方案。接受操作不会修改可执行配置，也不会运行迁移。请参阅[拓扑审查、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择要执行的前缀迁移，`down --steps N` 则回滚后缀迁移。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装环境。对于集群化的控制器数据库模式变更，请使用经过审查的 backend 模式工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 会报告正在运行的守护进程是否支持常驻执行。`backend upgrade <sealed-dist> --check` 会验证候选制品和回滚制品；不带 `--check` 时，它仅替换常驻模式的后端。`backend abort <checkpoint>` 用于在退役前取消准备工作；`backend recover <checkpoint>` 会拒绝抢占不相关的活跃后端，但在启动选择发布被中断时，它可以协调已验证的后继版本。当公共后端 API 不可用时，可传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）对中断的激活进行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。对于托管的 macOS 用户安装，如果其恢复的已准备源发布了就绪证书随后在 `unconfirmed` 挂起状态下退出，请运行 `omnitron --json backend recover --certified-source --check` 检查已认证记录，并运行 `omnitron --json backend recover --certified-source --review <sha256>` 授权同版本继续执行，且不要将其与检查点参数或其他恢复标志组合使用。如果同时传入 `--review` 和位置检查点参数，命令会予以拒绝，以防检查操作意外触发恢复。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中而不激活它。`omnitron backend installation --json` 会报告其启动选择和未完成的激活。`omnitron backend select <sha256>` 仅在后端和执行所有者均已停止时选择一个已安装的发行版。正在运行的安装应使用 `backend upgrade`；它会在就绪后提交该选择并保留回滚。稳定的启动器位于 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随所选的 CLI，同时保留独立的管理引导程序用于恢复。如果之前的更新使启动器停留在旧版本上，请使用当前 CLI 运行 `omnitron backend launcher --json`。这会在安装锁的保护下验证所选的已安装运行时并原子化刷新启动器。它不会选择其他后端，也不会重启服务或应用程序，并且会拒绝存在未完成激活的情况。常规的帮助和版本调用会读取私有选择状态，而不会重复执行完整的后端制品准入检查；后端的启动与切换仍会验证完整的封装运行时。

在计划重启所有者之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

结果会标明当前版本、拟用版本以及迁移范围；当支持直接冷替换 A→C 时，其 JSON 还会报告 `directPairRestartProtocol: 1`，并为在所有者切换前需要重新投递或检查回执的用户服务控制器托管应用报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。您可以在应用程序在线时运行此检查。执行选择操作时，会在后端和所有者停止后在安装锁下重复这些检查。禁用了集群协调的独立受管工作节点会比较两个版本中完整的 SQLite 迁移注册表。控制器、已注册工作节点以及没有经证实托管角色的安装则会比较两个注册表。工作节点迁移发生变更时，需要单独执行数据迁移。冷选择检查成功并不代表满足在线所有者兼容性，请使用 `backend upgrade --check` 来进行该判断。

热后端审查要求控制器和守护进程均支持 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经过审查的控制器、配置摘要和精确的备份尝试。应用升级时，只能通过其日志修订版本取消这些归属的尝试。候选版本在退役前仍会验证冻结的检查点；审查本身不会发布恢复证书。未知结果和新的备份尝试会阻塞切换。独立升级会在该命令中执行一次新的准入检查；单独的 `--check` 仅用于检查，而非持久批准。Fleet 和 local-sync 计划会在多次调用之间保留其经过审查的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime>` 会记录一个私有的切换计划。`omnitron backend guardian apply <plan>` 会在保留执行所有者和应用程序进程的同时应用或恢复该计划。现有的后端发行版会在更新后的守护进程下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过明确审查的兼容新增项保存计划。`omnitron backend schema apply <plan>` 会在共享迁移锁下应用或恢复该计划。回滚后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会检查原始运行时和精确的数据库历史记录，并将相同的已应用扩展绑定到修正后的候选版本。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其两个封装发行版之间进行升级或回滚时，要求提供该精确的已应用计划。旧版桥接、已修改的定义、外部数据库以及本地节点模式切换均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在主库扩展已应用后执行冷选择。它会检查私有发布的回执、原始封装发行版、实际数据库以及完整的迁移历史。后续的候选版本必须具有与计划目标完全相同的主库和节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际执行选择仍要求后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审查，并在仍有其他未解决操作时拒绝执行。

请使用候选版本的 CLI 运行 `backend upgrade --check`。它会在排空或委派之前检查所有者声明的生命周期契约；不兼容的所有者需要进行有计划的所有者切换。当后端上报所有者能力时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 在执行所有者崩溃后恢复 {#recover-after-an-execution-owner-crash}

所有者的异常退出可能会使应用程序进程继续存活。新的所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一次引导中的异常回执。在停止存活的应用程序之前，请保留崩溃证据并准备好针对该节点的排空与回滚方案。

在使用 launchd 的 macOS 或使用 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔的列表提供所有已记录的崩溃前应用程序、工作进程及后代 PID，包括非 Node 进程。该计划会绑定进程生命周期、主机引导会话、已配置服务、控制器日志以及异常所有者回执。Linux 还会记录已配置的 cgroup；macOS 则会记录 launchd 域、原生引导会话、观察到的后代进程及其保留的进程组。该命令仅写入私有的计划/封装记录；它不会打开 SQLite、停止服务或向应用程序发送信号。已变更或旧版未封装的计划需要重新准备。

在单独批准的排空操作完成后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧所有者身份已终止、两个已配置服务均已停止、观察到的归属组为空、所有已记录的生命周期均已结束，且内核中不再存在执行套接字。未知或不完整的观测结果，以及配置、日志、引导会话或计划发生变更，都会导致恢复被拒绝。仅当确认所有者套接字已陈旧时才可将其移除。原始异常回执会被归档，绝不会被修改为声称正常关闭。

在 macOS 上，此证明涵盖所提供的身份、观察到的后代进程以及保留的进程组。普通 launchd 用户没有等效于 cgroup 的隔离机制：如果某个进程已经分离并被重新收养（reparented），且从未在该队列中被记录过，则无法可靠地发现它。请包含独立记录的后代进程并审计排空过程；切勿将空的进程名搜索结果当作证据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导隔离（boot fence）使用与进程生命周期检查共用的 `kern.bootsessionuuid`。历史上的 `kern.boottime` 文本在同一内核持续运行期间可能会发生漂移；时间戳变化绝不能证明发生过重启。即使旧版脏回执的文本有所不同，也需要进行显式协调。新计划会绑定当前 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新准备。真正干净的旧版回执仍符合正常启动的条件。当其 PID 仍然存活时，旧版或格式错误的日志写入器身份将保持未确认状态；诊断信息会说明这种不确定性，只有在确认原生进程已终止后才能继续恢复。

兼容的替代所有者会在启动应用程序之前，在内核锁的保护下一次性消费该确认信息。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。在辅助进程退出后，Node 会保留该已加锁的文件描述符；进程终止时会自动释放该锁，而无需删除锁文件或信任陈旧的 PID。持久化的消费记录还可以在最终确认发布失败时防止重放。这些私有记录用于防止意外竞态条件和中断的恢复操作；它们并非针对具有相同文件系统 UID 的其他进程的防伪证明。

启动失败需要重新制定计划并收集新的原生证据。不具备此恢复契约的旧版运行时，只有在替代版本完成一次真正干净的关闭后才能恢复。在发生另一次所有者崩溃后，切勿承诺无条件的旧二进制回滚。目前尚未实现孤儿进程的自动接管。

请参阅[要求、首次切换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生产物验证。`omnitron runtime update` 负责本地监管、Console 与已记录技术栈的经审阅切换。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下，验证封装文件、链接、可执行权限位与主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已验证的候选版本，并记录当前安装、技术栈选择、基础设施与恢复计划 |
| `omnitron runtime update apply <digest>` | 重新检查并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要时还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、启动或重放操作的情况下，接受已完整观测到正在提供服务的候选版本 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入锁定，或在进程切换后恢复并检查先前的安装 |
| `omnitron runtime update reserve <directory>` | 在构建前将临时构建工作区注册到本地清理锁下 |
| `omnitron runtime update discard <directory>` | 在不再需要时释放并移除已注册的临时构建工作区 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update` 期间向 stderr 输出以换行符分隔的进度事件。对于干净的 Omnitron 检出目录中未发生变更的开发范围，`pnpm exec xec update local-auto --status` 用于检查当前回执，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 则通过 `local-sync` 预览或应用下一个符合条件的提交。

如需查看本地更新期间的进度，请运行 `omnitron runtime update status`。即使在守护进程已停止或候选版本不可用时，代理也可以使用 `omnitron --json runtime update status --journal` 读取回执。`receipt.phaseEnteredAt` 记录更新器首次进入每个阶段的时间。如需获取已验证的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新前，请审阅返回的范围、就绪条件与恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行切换，并可能重启所列的应用程序。若响应意外中断，请检查 `pnpm exec xec update local-sync --status`；切勿重复执行结果不确定的操作。如果候选版本已经在提供经审阅的状态，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。回退恢复请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须仅对当前用户私有。对于相同的提交与原生 Node 构建方，Xec 会复用已验证的运行时；若检出内容发生变更，则需要重新准备。在开发检出目录中，它还会自动发现与该精确提交、平台、架构和 Node 版本匹配的已完成本地发布构建。相关字节在使用前会在本地完成验证，无需再次构建、复制归档或发起 CI 请求。若所选产物无效，验证会直接失败，而不会静默回退到其他构建。准备阶段不会激活运行时。

**自 Omnitron 0.4.13 起：** 主机准备阶段会保留其已验证目标的进程本地文件系统证明。复用时会检查每个条目的标识、权限、所有权与状态变更时间，而无需重新读取相同的内容。文件、链接或清单发生任何变更都会使该证明失效；即使恢复旧字节也无法使其重新生效。新进程或独立副本会各自独立执行验证。仅凭序列化后的路径与 SHA-256 绝不足以授权跳过验证。

打包阶段最多同时复制四个独立的包。安装阶段最多同时刷盘 16 个常规文件，并在其后代条目完成刷盘后再刷盘目录。每个阶段都会等待已准入的 I/O 完成后再返回失败，且仅在验证与持久化均成功后才会发布安装。这些并发上限在不改变备份、在线状态或回滚准入逻辑的前提下减少了串行工作量。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，一旦封装运行时安装完成，`local-stage` 就会立即返回安装回执。`local-sync` 会返回准备好的计划供审阅。临时构建目录由单独的进程负责回收。检查清理状态时请保持相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其上次移除尝试及任何错误信息；或运行 `pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` 以检查并淘汰 `$OMNITRON_HOME/runtime/releases/` 下未被引用的已安装运行时（系统会保留最新的 5 个版本、近期访问过的目录树，以及活跃/回滚/Docker 引用）。若清理过程中断，可运行 `pnpm exec xec update local-cleanup` 恢复执行。干净的本地提交会复用 `.runtime-build.lock` 下已验证的冻结 `node_modules` 目录树，且构建空间检查会自动检测 macOS 磁盘映像底层卷（可通过 `OMNITRON_DEV_CACHE_RESERVE_MIB` 提高 1/64 容量下限，限制在 1–8 GiB 之间）。辅助性的 Xec 更新子命令还包括 `xec update revalidate`、`xec update reattest`、`xec update deploy` 与 `xec update host-auto`。工作进程在移除前会检查目录标识与构建锁。在整个清理过程中，已安装的运行时与更新回执始终保持可用。

准备阶段对正在运行的工作而言是只读的。其计划会明确列出应用更新时可能取消的、归属本地的备份尝试。恢复操作、结果未知的操作以及未确认本地归属的操作仍会阻塞准入；它们绝不会被视为已成功取消。

已准备应用的健康状态在整个最终验证过程中始终作为验收基线。在执行 `apply` 时，若健康状态恶化，系统会在准入或变更进程之前直接拒绝；经审阅的计划不会被替换为更弱的基线。仅健康状态改善会保留原摘要。其他变更（包括应用代际、配置、角色与基础设施）仍需通过现有检查。冷启动基础设施预览会验证保留的项目检出网关代际，并使用类型化的 `issue` 代码（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`peer-unverified`、`peer-unhealthy`）标注拒绝原因，从而将不健康或未验证的对等服务与网关本身区分报告。这并不会使工作进程轮换与更早的计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留其完整的完整性摘要。比较重启意图时仅排除项目的 `loadedAt` 时间戳，因此重新加载完全相同的定义不会使计划失效。配置、启动顺序、环境变量、发布版本选择以及所有者/清单标识仍保持绑定。

最终验收会在统一的 15 分钟截止期限内观测角色、应用、健康状态、源码监听、保留的启动定义、Console 以及原生容器。处于显式挂起状态的启动或就绪观测可以在该时间预算内完成收敛。若意图发生变更或出现外部所有权，系统会立即拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选版本。请检查回执并协调完整的服务状态，或请求恢复；这两种操作都不会重复执行不确定的启动。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的预算时间。当某个子系统提供了挂起中的观测时，`details.lastObservation` 会标明其阶段、原因以及任何已报告的 PID。离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可标识挂起中的 Console 发布。`applications` 观测可指明正在等待新进程代际的应用。

应用经审阅的摘要会首先记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建产物必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始与完成的时间。一旦旧 Console 释放其地址，控制器便会启动该容器并通过 HTTP 读取其构建戳。丢失的 Docker 响应会根据已记录的 ID 进行协调对账。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在完成停止服务时，其原有的 nginx 容器仍占用着 Console 名称和端口。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂缓应用启动。同样的错误也可能阻塞该构建上的恢复流程。在安排运维人员协助恢复之前，请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供的构建版本。在服务身份尚未确立之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监管关闭之后验证当前持有公共名称的容器。在启动选定的控制器之前，它会按完整的 Docker ID 释放经审阅的前驱容器。如果 Docker 丢失了响应，恢复流程会使用同一份退役回执观测该 ID。若公共名称下存在不同的容器，操作将被阻塞。重新检查已就绪的分配会保留其首次就绪的时间。

在准入阶段，控制器会暂停新的备份，并可取消计划中列出的未完成尝试。对于已经完成的尝试，系统仅做观测而不会重放。在停止任何进程之前，控制器随后还要求提供一份新的恢复凭证以及未发生变更的重启意图。出现新的备份尝试或活跃修订版本变更都需要重新审阅。提供服务的控制器会通过声明 `runtimeRestartAdmissionProtocol: 1` 来对外通告此准入契约。

该暂停状态在后端替换期间依然保持有效：新控制器在恢复定时任务并准入备份操作之前，会读取同一份原生更新回执。在持久化 `accepted`、`rolled-back` 或 `aborted` 状态后，即使 CLI 响应已丢失，已保存的定时任务也会恢复运行。在暂停期间，单个限定作用域的观测器会在一秒后重新检查该回执。它绝不会清除未知的备份声明，也不会改写运维人员的定时任务。`omnitron backup schedules` 会报告该暂停状态；其 JSON 中的 `admission` 字段包含更新摘要/阶段，若证据缺失或无效，则会包含 `unconfirmed` 原因。

如果在关闭前准入失败，更新会自行释放其暂停状态并记录 `aborted`；应用将继续运行，无需进行回滚重启。若释放确认丢失，回执中会保留 `draining` 状态。恢复该阶段仅会释放同一计划的准入，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动及恢复阻塞项。

回滚后端也必须支持经审阅的技术栈引导，除非每个技术栈都已经具备完全匹配的已保存基础设施保留审阅记录。安装新的候选版本并不会为先前的运行时增加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的切换。在该切换经过审阅并激活之后，再重新准备 `local-sync`。仅限后端的步骤会保留所有者和应用程序；随后的本地计划会覆盖它们的重启，并保留已升级的后端用于所有者回滚。有关其范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式验证器可从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会为已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数。快照发生变更会使该证明失效；它并非用于执行或激活的持久化授权。

## 追踪部署 {#trace-a-deployment}

打开 **Projects → Deployments** 并选择目标栈。将发行版 ID 和接收方与您正在跟踪的操作进行匹配。传输完成仅确认已送达。请在关闭窗口前检查启动状态及各代实例的健康状况。

| 阶段 | 命令与凭据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 为选定的发布方以及固定的项目和框架提交写入 Pipeline 定义。保存前请先审查其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包括环境变量值。请妥善保密该输出。使用 `omnitron pipeline status <runId>` 查看执行状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 验证已注册节点上已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用该物理验证运行。随后 `omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行经过审查的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退发行版、探针提交和 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该发行版。在停止任何组件之前，请先查看其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。对账会读取回执。仅凭缺失的响应无法判断接收方是否已经执行操作。

- 对于选定的发行版，使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的代次**。请提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与经过审查的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览因前置条件失败而跳过的应用。在提供 `--review` 之前，请先核实建议列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请使用带有合格检查器的 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令为 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测记录并核实主机及重启凭据。

`omnitron service recover-installation` 用于审查已失效的安装程序及其租约。仅在已注册的实例上注销经过审查的租约。内部的 `omnitron fleet retain-bundles` 步骤属于受管工作流，请将其回执随运行记录一并保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项 | 作用 |
| --- | --- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动检测） |
| `-f, --foreground` | 将守护进程附加到终端或监控器（supervisor）在前台运行 |
| `--no-infra` | 跳过 Docker 基础设施置备 |
| `--no-watch` | 在守护进程全局范围内禁用文件监听 |
| `--master` | 首次运行：配置为集群中的主节点（master） |
| `--slave [host:port]` | 首次运行：配置为从节点（slave）；可选主节点地址 |
| `--webapp` / `--no-webapp` | 切换是否自动启动控制台 UI |

前台启动会将控制权移交给守护进程生命周期，而非 CLI 退出处理程序。初始化完成后，该进程将继续提供 RPC 服务；由 Titan 负责其关闭。如果守护进程已经在运行，再次执行 `up --foreground` 会报告该状态并直接返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅地停止此独立安装所拥有的每一个受管项目、栈和基础设施容器。支持全局 `--json` 选项，如果关闭失败或无法连接到守护进程，则以非零状态码退出。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具可用性、已配置的构建器容量、活动和排队中的作业，以及对共享存储发布的支持情况。支持 `--json` 以用于 CI 或流水线门禁。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建作业，可选限定为单个已注册的 `[project]`。支持 `--json` 以供代理或 CI 客户端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建作业，包括其门禁状态、进度和最近一次错误。传入 `--follow` 可持续观测阶段转换直至作业完成；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个排队中或正在执行的构建作业，而不影响其他项目占用的槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与 Console 部署对话框相同的只读方法，读取本地或远程栈的部署准入决策。支持 `--json`，并在被拒绝时以非零状态码退出。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：审查在同一所有者（owner）和保留容器上的应用重启 |
| `--add-application <name>` | 配合 `--infrastructure preserve`，在支持 `stoppedStackReconciliation` 的接收方上审查添加一个独立应用（无启动依赖或迁移） |
| `--return-expansion <digest>` | 配合 `--infrastructure preserve` 和 `--deployment-review`，审查从单应用扩展回退 |
| `--prepared <digest>` | 重新检查确切的已就绪替换源 |
| `--recovery-release <id>` | 审查已具备在迁移后模式（schema）上执行写入资格的回退发行版 |
| `--recovery-run <uuid>` | 恢复发行版的原生资格认证运行 ID |
| `--recovery-probe <commit>` | 已认证应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查增量迁移（additive migration）的受监控应用及首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json`。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。该操作不会执行优雅的应用排空（draining）；事后请检查正在运行的进程和所有者回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

将平台进程注册到操作系统中。在常驻模式（resident mode）下，所有者（owner）保持应用运行，而独立的守护者（guardian）监控后端。在耦合模式（coupled mode）下，守护进程同时持有应用进程，因此其故障可能会中断这些应用。操作系统监控与应用监控各有独立的职责。

| 命令 | 作用 |
| --- | --- |
| `omnitron service install` | 注册操作系统监控；常驻模式要求后端和所有者处于已停止状态 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的所有者/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 与选定的守护者/后端分开，准备一个已安装的所有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用 Linux 服务账户发布其经过检查的监控记录，并保留前序记录。 |
| `omnitron service system-pair <action>` | 主机管理员审查、安装或启动专用的 systemd 服务对。安装和启动需要精确匹配的审查记录。 |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 在专用 Linux 服务身份下读取两个保留的运行时预览。 |
| `omnitron service system-transition <operation>` | 监控经过审查的 systemd 服务对转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`）；在替换不兼容的被拒绝直接执行器（direct operator）时，`--recovery-review` 也接受前序 `prepared.json` 的 SHA-256。 |
| `omnitron service uninstall` | 停止受监控的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在监控以及其报告的状态 |

准备阶段默认将两个角色都设为选定的封装运行时（sealed runtime）。`--owner-runtime` 可通过完整的 SHA-256 选择另一个已安装且经过验证的所有者。其原生可执行文件和声明的能力必须满足选定后端的要求。在经过审查的停机之后，请使用相同的所有者哈希、选定后端哈希和服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可审查不同的已安装角色。保存的计划必须仍属于相同的实例、执行目录、作用域和原生服务；其经过验证的私有环境（包括当前 Shell 中不存在的密钥）会被原样保留。无效的保存记录将拒绝准备操作。安装过程在运行时操作锁的保护下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅凭 PID 缺失不足以作为依据。它不会自动停止服务、选择回退版本或升级旧所有者的能力。仅更新后端时请使用 `backend upgrade` 并保留当前所有者。

| 平台 | 作用域（`--scope user\|system`） | 写入的文件 |
| --- | --- | --- |
| macOS | `user`（主节点默认值） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下附带 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下附带 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下附带 `omnitron-owner.service`） |
| Linux | `system`（从节点默认值） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下附带 `omnitron-owner.service`） |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 依然保持原有的语义。优雅执行的 `omnitron down` 会以 0 退出并保持停止状态；而发生崩溃或收到 `SIGKILL` 时会异常退出并被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装系统服务并不会剥夺您使用 `down` 的能力。

在耦合模式下，监控器运行的是与 `omnitron up` 所派生相同的 `daemon-entry.js`——即一套守护进程代码路径配合两个启动器——并且该入口点持有一个单实例 PID 保护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 起，启动或重启源码应用时会在启动前刷新其现有的 esbuild 上下文。即使应用源码文件未发生变化，修复后的包安装也会被重新解析。CLI 和 RPC 仅在确认应用已上线后才报告成功；在重试之前，请先检查失败或正在进行的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费端工作区 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并监听其变化；`--stack <name>` 启用对受监听本地应用的刷新；`--reuse-only <digest>` 复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经审查的基础设施上启动已停止的本地工作树并继续监听。添加 `--no-watch` 可仅运行一次。 |
| `omnitron sdk status [--stack <name>] [--explain]` | 验证导入并显示当前活动源。对于栈，将其 SDK 输出和当前所有者代次与已记录的刷新回执进行比较。`--explain` 会对本地注册表元数据、检出修订/目录树、锁文件/输入、已解析的 SDK 版本以及 `previous.identity`（`device-changed-without-uuid`；新的 macOS 回执会绑定 APFS 卷 UUID + inode）执行离线诊断，而无需联系所有者（`admission: "not-checked"`）。支持全局 `--json`。 |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 在未更改的已接受注册表 SDK 上确认一次全新的 `preserve` 启动（或仅限于已声明 `staticCheckoutFiles` 的变更），而不影响其他栈。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在消费端提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 对照所有者检查已记录的 SDK 启动。省略 `--check` 可确认已确认应答的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费端停止的情况下审查当前文件。`--review <digest>` 接受经审查的状态，并将此前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚产物恢复或准备经审查的冻结注册表 SDK 过渡（当检查固定了不同 pnpm 版本的对等本地项目时，将 `OMNITRON_SDK_INSPECTION_PNPM` 设置为 pnpm 二进制文件的绝对路径） |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节内容和依赖绑定，而无需重新构建或安装 |

每个命令都接受 `--project-dir <path>`。开发者选择仅在本地机器生效。监听器在 `sdk dev` 的前台运行；保存选择不会创建后台监听器。请保持该命令持续运行，或在退出后恢复运行。

`recover` 要求存在已验证文件所有权且源码应用已停止的保留过渡。传入 `--stack` 时，它还会检查指定的本地栈。它会拒绝覆盖无关的修改，或是在中断的构建或安装之前未记录所有权的输出。恢复操作会还原字节内容和绑定；它不会重启应用或认证其就绪状态。恢复工作前，请检查 `sdk status` 以及经审查的栈状态。

从 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器以及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前构建。源码或依赖发生变更、构建不完整或检查点较旧时，都需要通过 `sdk dev` 重新构建；状态检查绝不会安装、构建或重启应用。

对于运行已确认注册表 SDK 安装的栈，`sdk status --stack` 还会验证由一系列已接受的 `local-sync` 运行时更新产生的新应用代次（当链接的 `registeredPath` 解析为其物理 `root`，且服务代次、所有者 ID、保留的停止 ID 及清单在 prepare、admit、restore 和 accept 各阶段均一致时，使用 `runtime update prepare` 附加的只读 `registrySdk` 基线）。`registrySdk` 仅作为 `sdk status --stack` 的基线依据——它绝不会修改安装回执或授权 SDK 选择、恢复、对账或迁移，也不能由已中止的计划、回滚、普通停止/启动、`preservationRenewal` 或已变更的检出签发。在 SDK 保留期间，进度行最多每 2 秒报告一次已完成的常规文件、符号链接及逻辑 MiB 数（并在 `verify` 时报告一次）。

SDK 监听使用 Xec Loader 进行文件系统观察。从 Omnitron 0.4.9 起，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不受支持或无边界的监听根目录会产生显式错误。原子保存会被检测到，变更会被合并，在构建期间进行的编辑会在构建完成后处理。生成的输出和已安装的依赖不会触发重建循环。取消操作会关闭监听器并等待当前活动构建完成。
另见[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*是一个包含多个命名栈的代码仓库。只需注册该仓库一次；子目录配置会向该所有者提供栈。关于组合与安全合并，请参阅[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 一次性注册仓库 |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源栈；可选的 `--registration` 会保留旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 在不重启应用的情况下将已导入的配置源恢复为独立注册 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖关系和覆盖率警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导程序并报告其基础设施需求 |

别名：`omnitron proj` 与 `omnitron project` 用法相同。

## 栈管理 {#stack-management}

*栈*（stack）是项目内的具名环境（典型值：`dev`、`staging`、`prod`）。栈将部署和基础设施限定在项目应用的子集范围内。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的全部栈（可通过 `-p, --project` 筛选） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看栈内各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 查看每个栈、节点及应用的最新远程传输观测记录，包括其操作 ID 及关联的发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更预览 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | 管理员对[已保留容器观测结果](#revalidate-local)进行预览或确认（`--checkout-restart` 用于兼容早于检出网关重启恢复功能的旧版本地后端）。操作会保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在带有已保留容器且正在运行的本地工作树栈上预览或确认[本地网关 Lua 重载](#reload-local-gateway)（`--revalidate` 用于在 Docker 重启后执行校验）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后不启动应用的情况下审阅本地网关变更。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储中获取缺失的发布版本，检查目标准入条件，并在本地或远程栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动栈。显式指定的发布版本会成为持久化的本地选择，后续启动将复用该版本。配合 `--infrastructure preserve` 时，`--add-application` / `--return-expansion` 用于应用或回退单应用扩展。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地栈并清除其发布版本选择。仅限发布版本的栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止状态下，于各节点上恢复保留的发布版本。部分成功或未确认的结果会以非零状态码退出。请在 `--json` 输出中检查每个节点的状态。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认模式会停止应用和容器并保留数据卷。添加 `--keep-infrastructure` 则仅停止应用，同时保留容器及所有权。执行时请使用相同的模式与摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停止还会禁用自动应用恢复，并保留已选定的发布版本。后端或所有者重启时不会再次将其启动；请显式使用 `stack start`。两种停止模式共用相同的权限、审阅流程、执行屏障（execution fence）以及逐节点回执。无法确认保留状态的旧版远程节点会阻断准备阶段，而不会回退到破坏性操作。参见[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启后 {#revalidate-local}

如果相同的容器已恢复健康但观测到的代际（generation）发生变化，管理员可以在运行中的后端上审阅相关证据。这要求目标是一个拥有自身基础设施的已注册本地栈、具备保留的分配记录以及现有的保留启动批准。

```bash
omnitron --json stack revalidate sample dev
```

比对预览输出中的项目、栈、容器 ID 及变更内容。在决定是否确认之前，请检查 `data.launch`。

| 变更情况 | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 批准记录仍然匹配 | `unchanged` | 已保存的启动批准保持为当前有效状态。 |
| 仅原生观测结果存在差异 | `renew` | Omnitron 会使用该观测结果续期批准。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统会接收新观测结果，已保存的启动记录保持不变。 |

如果启动需要单独审阅，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

若要确认，请将精确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。该操作会再次检查容器。若容器已被替换，或所有者、配置、入口绑定（ingress binding）发生变更，确认将被阻断。上述两步均不会启动应用、置备容器、选择发布版本或运行数据库迁移。

### 重载本地网关 Lua 模块 {#reload-local-gateway}

在带有已保留网关容器且独立拥有所有权的运行中本地工作树栈上，管理员可以在不停止应用或替换容器的情况下，审阅并重载在两个不同的 40 位 Git 提交之间发生变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`）。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览阶段会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件是否均与 `--to` 一致，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（若先前已确认的重载仅在等待监控协调，则返回 `"adopt"`）以及一个 64 位 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一份私有意图回执，发送一次 `HUP` 信号，等待同一主进程下的替换工作进程就绪，并且仅在 `launch` 为 `renew` 时才续期已保存的启动批准。如果确认期间 RPC 应答丢失，CLI 会以非零状态码退出并输出 `outcome: "unknown"`，且不会自动重试；在采取进一步操作前，请先检查栈状态并重新预览。

对于已停用的本地栈，请结合当前已完成的 `--keep-infrastructure` 停止操作使用 `--retained-stop <uuid>`（在没有运行中的基础设施监控器时进行的冷网关停止，会在 `stack stop --keep-infrastructure --dry-run` 中设置 `coldGateway: true`，需要独立清单确认及显式的 `--review <digest>`，并会记录 `retainedGatewaySha256`）。`--revalidate` 与 `--retained-stop` 互斥，且 `--retained-stop` 必须是小写的 v4 UUID。请核对每一个已保留的容器 ID、启动时间以及 Lua 哈希值。添加 `--review <digest>` 时需保持相同的提交与停止 UUID。预览和确认均会报告 `savedStart: null` 及 `launch: "separate-review-required"`。应用将保持停止状态。网关回执并不授权执行 SDK、备份或数据库迁移操作。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于已保留的发布版本，请在执行前检查保留启动详情：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在完成审阅的停止操作后，使用返回的摘要执行该精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布准入条件与原生基础设施证据，跳过置备、初始化设置、迁移、静态资源上传以及环境置备；若存在不匹配，启动将被拒绝。运行时或安装路径的变更可能会使此前的摘要失效，从而需要重新审阅。

`stack stop --keep-infrastructure` 会持久化选择保留策略。普通的启动或自动启动无法在静默状态下将其替换为协调（reconciliation）模式。显式的 `--infrastructure reconcile` 是一项需单独审阅的置备、初始化设置与迁移操作。职责边界请参见[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能包含计划中的创建/下载）；`1` 表示发现了阻断项；`2` 表示证据不完整或请求失败。前置条件检查通过并不代表数据库迁移或应用启动一定成功。此命令不会执行任何置备或迁移操作。

本地 Docker 检查涵盖已声明的容器所有权、规格变更、健康状态、镜像与命名卷可用性、绑定挂载（bind mounts）以及宿主机端口冲突。远程目标主机检查仍明确处于不完整状态；`infra inspect` 与 `node check` 可提供补充证据。项目配置采用守护进程当前已加载的配置；编辑项目配置文件后请重新加载。

### 将已停止的栈迁移至已审阅的节点 {#move-a-stopped-stack}

| 命令 | 作用说明 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的构建机上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取发布版本与接收方对应的公开主机配置及单元摘要。 |
| `omnitron host-config attest <profile>` 与 `omnitron host-config receive <ticket>` | 对已安装的私有配置进行证明（attest），并授权在 Linux 接收方上进行短时效的被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的票据安装已审阅的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审阅已停止栈的发布版本与接收方。将返回的摘要传递给 `--review` 即可记录该部署位置（使用 `stack confirm-start --journal-run <ids...>` 确认启动）。 |

部署位置决策用于确定目标位置。启动后请验证运行时健康状况与应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态（存在时会输出 `Source build <state> · attempt <N> · accepted <N|none>`），使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，使用 `omnitron watch resume <app> <receipt>` 恢复该注册以监听后续变更。

以下命令接受 `[app]` 参数。若不指定应用，则对**所有**受管应用执行操作。

`start`、`stop` 和 `restart` 仅产生文本输出，并在开始操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需获取操作后应用状态的结构化结果，请使用 `omnitron list --json`。

| 命令 | 效果 |
| ---- | ---- |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定应用。全局启动操作也可以同时拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止所选应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 先停止再启动 |
| `omnitron reload [app]` | 按顺序重载指定 bootstrap 应用的受监管子进程，遇到首个子进程失败、身份变更或 30 秒健康检查超时即停止。经典应用将执行重启。当前的批量命令会触发完整重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限定为单个进程组。已存在的应用会沿用其已注册的启动定义，即使在项目重载后也是如此。如果两个栈共享同一个短名称，运维人员必须选择完整名称。当缺少已注册句柄时，`start` 和 `restart` 会接受来自对应项目与栈的声明。如果指定名称的启动操作无法连接到守护进程，它将报错退出。使用 `omnitron up` 启动守护进程时，也可同时启动其已配置的栈。使用 `omnitron stop all` 可操作所有受管应用。这些操作均需要守护进程处于可响应状态。在遇到守护进程不可用提示或连接断开后，请务必先通过 `omnitron list --json` 确认实际观测到的应用状态，切勿盲目重试。如需显式关闭守护进程，请使用 `omnitron down`。

按名称执行的 `stop` 仅控制当前进程组，**不会**在已启用的栈中持久化排除该应用。后续的栈启动或开机恢复仍可能再次启动该应用。请勿将停止成功的回执视为端口或工作负载身份可供替换实例使用的保证。`stack stop` 为**整个栈**记录持久化意图，不能用于在同级应用保持运行的情况下单独排除某个应用。[作用域 owner 契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离护栏，但面向单应用的公开生命周期接口尚未暴露该保证。

## 信息查询 {#information}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron list`（别名 `ls`） | 每个应用占一行，随后每个拓扑进程各占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、主节点、基础设施） |
| `omnitron config [--json]` | 输出解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录生成起步配置。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要传入 `--force`。从 Omnitron 0.4.15 开始，`--automation`、`--database` 和 `--service` 可为新的[项目起步模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请遵循[注册指南](./projects.md#bring-an-existing-project)。

**理解 `omnitron list` 的子行。** 每个缩进行对应应用进程拓扑中的一个条目，其中有两列所表达的信息无法用单一数字概括。

进程池条目（即声明了 `instances > 1` 的条目）会运行多个进程，列表行会输出其中一个进程的 PID，因此还会同时显示其实时工作进程数量：`transform (worker) ×2`。当该数量偏离拓扑声明时，会以黄色显示为 `×1/2`；`doctor` 也会将该偏差报告为一项诊断发现。

当该行的重启次数未被统计时，`RST` 显示为 `-` 而非 `0`。监管器按子进程维护重启计数，而进程池本身并不是监管器子进程，因此对于进程池行而言，如实表示未跟踪才准确。如果显示 `0`，会使“从未重启”和“未统计”看起来毫无区别。

`UPTIME` 显示的是该行所打印 PID 对应进程的运行时长，而不是整个应用的运行时长。在一个已运行一周的应用下，如果某个子进程在一小时前刚重启过，其显示值仍为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与控制台 **System** 相同的有界采集器。指定名称的节点会通过已认证的网状网络进行查询。JSON 输出包含目标信息、采集耗时、完整性以及完整快照。可通过 `snapshot.unanswered` 查看各个采集器的失败详情。退出码 1 表示读数不可用、已过期、不完整，或主机时钟超前过多。此时 JSON 中仍会包含所有已成功采集的测量数据。

栈启动操作同样会在 JSON 中暴露其结果。`outcome: "confirmed"` 要求栈处于运行状态、所有已上报的应用均在线，且不存在缺失的基础设施或节点。部分响应会包含受影响的资源并设置退出码 1。传输超时会使结果处于未确认状态。在重复发起请求前，请先检查栈状态与部署历史。

## 监控 {#monitoring}

常驻模式使用独立的 owner 和后端守护服务。关于准备步骤、崩溃恢复、系统作用域以及 owner 故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时跟踪或查看日志。省略 `[app]` 时读取守护进程自身的日志。

| 选项 | 效果 |
| ---- | ---- |
| `-f, --follow` | 持续流式输出新增日志条目 |
| `-n, --lines <N>` | 显示最近 N 条日志（默认 `50`） |
| `-l, --level <lvl>` | 针对 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低日志级别。使用 `unknown` 或应用自定义级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--node <name-or-id>` | 从单个已注册远程节点读取副本记录；绝不会回退到本地文件 |

进行生产环境诊断时，请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 通过注册表解析节点名称或唯一 ID 前缀，并使用与控制台相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 时针对本机查询。JSON 输出会记录日志来源和节点；结果为空并不代表未发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表板，实时显示各进程的状态、CPU、RSS 内存及重启次数。按 `q` 退出；不支持 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成的守护进程与应用综合健康报告。省略 `[app]` 时输出完整的守护进程摘要；支持 `--json`，当整体状态为降级或不健康时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置检查聚合等待、表级计数器、整库 `databaseBytes`、关系表大小（`metrics_samples`、`logs`、`sync_ingested`）以及 `metrics_samples` 索引大小与扫描次数 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或控制台中分别重置指标与运维日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可使用 `--dry-run`（默认选项）预览所选历史数据的规模。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要传入小写的 v4 UUID，且两者不能同时使用，也不能与 `--dry-run` 组合使用；重复传入 `--scope`、`--review`、`--receipt` 标志以及多余的位置参数都会被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库（`public.metrics_samples` 和/或 `public.logs`）中所有应用的对应历史数据，包括已同步的副本。审计记录、同步回执、日志文件、备份以及远程数据库均保持不变。重置完成后，队列中或新产生的条目仍可能会继续写入。

请在两分钟内在同一会话和作用域下使用 `--review <uuid>` 完成一次确认。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时应使用相同作用域查询 `--receipt <uuid>`，切勿重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状态、声明的就绪状态以及 HTTP/TCP 可用性。即使进程存活或返回 HTTP 200，也无法覆盖已失败的应用级检查。不指定应用名称时，会包含所有本地应用及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级或不健康状态时，人类可读模式和 JSON 模式均会以状态码 1 退出；JSON 输出会保留各项检查及其失败原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，发现尚未纳入注册表跟踪的 Omnitron 托管进程与容器。这在纳管现有集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整运行中的 bootstrap 应用内指定已声明进程池的规模。必须指定进程名称；经典应用和单例进程无法调整规模。数量必须为正安全整数。固定进程池接受从 1 到其配置的 `maxInstances`（未配置最大值时为声明的大小）之间的值。自动进程池保留其声明的初始大小作为最小值，并使用其配置的最大值，若未配置最大值，则使用初始大小的四倍。

此操作仅在重启前变更运行时的成员数量，不会重写应用配置；重启后将恢复为声明的大小，且自动扩缩容仍保持启用。结果会报告所选进程池的观测数量。对于智能体，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请先检查该进程池的状态，再决定是否重试。

owner 必须声明支持 `processPoolResize@1`。较旧版本的 owner 会拒绝该请求且不会更改应用状态。仅更新后端并不会为正在运行的 owner 添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境进行一次全面扫描，报告发现的问题、定位问题的依据以及相应的修复命令。

该命令直接读取数据库而非通过守护进程，因为即使架构（schema）已丢失，守护进程仍然可以正常响应 RPC 请求。

**检查内容。** 每条诊断结果的 `id` 都以其所属检查领域开头，因此下表与命令输出所使用的列表一致：

| 领域 | 检查内容 |
| ---- | ---------------- |
| `daemon` | 守护进程是否响应、响应速度如何、近期是否发生过重启，以及是否正在聚合指标 |
| `app` | 受管应用及其子进程，以及它们声明的端口与实际响应端口是否一致 |
| `disk` | 实例文件系统上的可用空间，以及 Linux RAID 或 NVMe 健康状态。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其原生探针新鲜度（`infra.health-probe`）、存储/MinIO 容量余量（`infra.minio-capacity`、`infra.storage-reserve`、`infra.volume-capacity`、`infra.volume-comparison`）、已发布端口，以及与栈脱离的容器 |
| `db` | 数据库可达性、守护进程所需的表、待执行的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小与膨胀情况（包括最早记录的时间跨度，以及运行 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 进行预览的提示） |
| `build` | 源码比其构建产物更新的情况、从未构建过的源码，以及守护进程运行版本早于当前构建产物的情况 |
| `webapp` | 控制台是否正在提供服务，以及其代理能否到达守护进程 |
| `logs` | 某条消息主导当日错误的情况；没有单一消息占主导但出现大量重复的情况；日志行被重复存储的情况；某项操作被无限重试的情况 |
| `alerts` | 已启用但表达式永远不会触发的告警规则 |
| `metrics` | 是否接收到任何 CPU 或内存读数 |
| `project` | 每个已注册项目的配置，直接从文件读取而非通过守护进程获取 |
| `auth` | 哪些 RPC 方法无需凭证即可响应，以及守护进程是否可从当前主机外部访问 |
| `doctor` | 检查项自身运行失败的情况，确保任何检查盲区都不会被静默忽略 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读的 JSON 输出（见下文） |
| `--volumes-only` | 按需检查已挂载卷（按 socket 指纹、设备和文件系统 ID 分组，并检测 `capacityVaries`） |
| `--compare-volumes <file>` | 将当前已挂载卷的观测结果与已保存的 `--volumes-only` JSON 快照进行比对 |

当任何诊断结果的严重级别为 `error` 时，退出码为 `1`，因此它非常适合用作 CI 门禁检查。

**“未发现问题”意味着什么。** 无法运行的检查项会与已运行且未发现问题的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

不可达的数据库会导致五项检查无法执行，而无响应的守护进程会导致七项检查无法执行。如果没有该分段，静默的检查缺口和完全正常的检查结果在输出上会毫无区别，从而给运维人员带来截然相反的误导。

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

`ok` 表示“未发现异常”；`complete` 表示“所有检查项均已执行”。仅读取 `ok` 的门禁检查无法区分健康的安装环境和未经过完整检查的环境。

每条诊断结果都带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会标明其所属检查本应报告的 `id`；当某项检查会报告多个问题时，则记为 `prefix.*`。

`project.config-unloadable` 尤其值得提前了解：守护进程在遇到无法加载的配置时会拒绝启动，而不是在没有任何应用的情况下空跑，因此该诊断项所提示的问题与在该项目目录中执行 `omnitron up` 失败时给出的提示一致。这项检查直接读取配置文件而非询问守护进程，因为守护进程持有的可能是数小时前加载的配置，无法感知文件在此之后是否已被编辑。

### `omnitron storage roots` {#omnitron-storage-roots}

预览或保存实例本地文件系统标识（`device` + `inode`），用于可选的控制器存储批量预留（可通过 `OMNITRON_STORAGE_VM_ROOT`、`OMNITRON_STORAGE_BACKING_ROOT` 和 `OMNITRON_STORAGE_SCRATCH_ROOT` 预设）：

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

添加 `--native` 可直接针对原生本地主机操作。参见[存储根路径与批量预留](./infrastructure.md#storage-roots-and-batch-reservations)。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存分布以及挂起的请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖关系图，而非输出内存/服务信息 |
| `--format <mermaid|dot|json>` | 图输出格式（默认为 `mermaid`） |
| `--focus <token>` | 将依赖图限定为单个 token 及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认为 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在受管应用上调用一个 RPC 方法：

```bash
omnitron exec api users findById u_42
```

当参数看起来像 JSON 时按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（合并项目、栈以及单应用覆盖配置之后），默认会对密钥值进行脱敏处理。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示密钥值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计日志中记录一条审计记录） |

## 远程守护进程 {#remote-daemons}

对本地和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 取消注册远程节点 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias\|uuid> [--health]` | 按别名或精确的已注册节点 UUID 检查运行中的角色、所有者观测状态以及应用进程（传入 `--health` 可包含当前守护进程/应用健康状态及有界失败代码） |

## 舰队操作 {#fleet-operations}

在所有远程节点（以及本地守护进程）之间聚合执行操作。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个舰队的状态 |
| `omnitron fleet health` | 查看整个舰队的健康状况 |
| `omnitron fleet metrics` | 查看整个舰队的聚合指标 |
| `omnitron fleet list` | 列出舰队成员及其心跳新鲜度和活动的调度暂停（placement-hold）修订版本 |
| `omnitron fleet drain <member-id> [--apply]` | 预览（默认）或对精确端点设置调度暂停；运行中的进程保持启动状态 |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 当成员具有新鲜心跳（`<= 30s`）且修订版本匹配时，预览或清除调度暂停 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 预览或清除离线成员上的调度暂停并将其标记为离线（`admin`） |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 根据固定的请求字节和回执字节验证先前发布的本地静态资源池 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 在不停止工作负载的情况下观测直接 Linux 系统转换 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | 驱动或检查 Linux 系统转换（`prepare`、`apply`、`recover`、`observe-prepare`、`observe`、`status`） |

对于已注册的 Linux 系统，请遵循[交付与转换](./cluster.md#linux-system-delivery)。
对于应用资源，参见[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（领导者选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 查看已确认的权威节点、原因、租约新鲜度、任期（epoch）以及受接收者隔离保护的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份主动释放当前租约 |

集群操作需要在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过隐藏回显的终端输入或标准输入存储密钥 |
| `omnitron secret set <key> --stdin` | 显式从标准输入读取，适用于自动化场景 |
| `omnitron secret get <key>` | 读取已解密的密钥 |
| `omnitron secret list` | 列出所有密钥键名（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除指定密钥 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | 从单个密钥库 JSON 密钥 `{ "user", "password" }` 原子性地物化或轮换 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`（权限为 `0600`，位于 `0700` 目录内），用于[有界 JSON-RPC 健康检查](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` 会连接到选定的活跃本地控制器，执行一次密钥库读取，校验 `<name>`（`^[a-z0-9][a-z0-9_-]{0,62}$`）及可打印 ASCII 凭证标记（拒绝 `user` 中包含 `"`、`#`、`\` 和 `:`），通过权限为 `0700` 的 `.{name}.pending` 暂存目录串行化并发写入操作，对文件及其父目录执行 `fsync`，再将 `health.netrc` 原子重命名到位。它会拒绝符号链接、硬链接、未受管文件、错误的权限模式/UID 或大小超过 4096 字节的文件；若写入过程意外中断，遗留的 `.{name}.pending` 目录会阻止新的同步操作，直到运维人员确认进程已退出并清理暂存目录。请将父目录以只读方式挂载到容器中，而不要直接绑定挂载该文件本身。

守护进程将加密信封存储在其 SQLite 状态存储中；此前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程拥有对密钥库的写入权限。被拒绝的 RPC 写入绝不会回退到修改本地文件。

省略密钥值参数可在终端中无回显输入，或通过标准输入从安全来源传入。输入大小限制为 64 KiB；末尾的单个 LF 或 CRLF 会被自动移除。空输入以及同时提供位置参数与 `--stdin` 的冲突来源都会被拒绝。位置参数方式仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会泄露密钥。`secret get` 会刻意直接打印密钥值，请仅在确实需要该输出时使用。

请在项目配置中保留密钥引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。通过引用可以限定哪个应用能够接收该密钥值。切勿将凭证放入源码文件、前端打包产物或命令行参数中。静态加密并不能免除保护密钥库密码短语、状态备份和主机账户的责任。

远程部署通过 Xec 的 SSH 标准输入通道发送解析后的配置和迁移环境，而不是将凭证嵌入命令行参数中。现有的部署租约仍会对这些操作进行隔离保护。节点配置会物化为私有文件（0600），以便应用能够独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用自身仍必须避免打印密钥值。失败或中断的迁移不会自动重试：在决定是否重新运行之前，请先检查其账本（ledger）。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（对照 `OMNITRON_DEPLOYMENT_TARGET` 进行检查 — 参见[验证部署回执](./releases.md#deployment-target)），或执行原生的经审查不可变发布版本替换：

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

你也可以直接通过 `omnitron stack start <project> <stack> --release <id>` 部署或回滚已构建的发布版本。回退到先前的发布版本时，使用旧版本 ID 执行相同的审查工作流即可。有关本地堆栈的操作，请参阅[固定本地堆栈](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 为保留的拒绝命令：它们会以非零状态退出而不更改应用，因为它们原先的逐应用路径既无法安装指定的版本，也无法恢复先前的构建产物。对应的 RPC 变更操作同样会在修改数据库或进程之前予以拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用产物而不分发或启动它。若要构建包含源码提交、清单和门禁的发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示此机器上所有 Tor 容器的 Tor 隐藏服务洋葱地址，或限定为单个 `[project]` 和 `[stack]`。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理根据各应用的 `omnitronConfig.infrastructure` 配置所供应的基础设施容器（Postgres / Redis / MinIO / 自定义服务）。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron infra up` | 供应并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的堆栈并显示其本地容器或远程各节点的观测状态。[读取清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看单个或全部基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地堆栈的 PostgreSQL 交互式终端或单次执行 SQL。该命令返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地堆栈的 Redis 交互式终端或在指定数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的堆栈所有者（`OmnitronProject`）执行迁移审查（`--dry-run`）、执行迁移（在使用 `--keep-infrastructure` 停止应用后配合 `--review` + `--request-id`）或检查迁移状态（`--status`）；针对已准备的本地发布版本迁移，可附加 `--release <id> --ledger <file>` 以使用逐程序账本。在独立生态中未指定 `--stack` 时，将按依赖顺序运行工作区中的 `pnpm run migrate` 脚本。参见[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重新创建所拥有的容器。 |

直接的基础设施变更操作需要独立安装环境。对于声明了命名堆栈的项目，请使用项目和堆栈生命周期来供应或移除容器。已纳管节点需要通过集群生命周期协议获得准入许可。直接容器操作会在移除前验证所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 检查单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或替换其经审查的修订版本而不覆盖并发编辑 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化一个稳定的经审查请求而不立即执行 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并单次启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从经审查的检查点继续执行，不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 检查远程启动回执而不派发新任务 |
| `omnitron pipeline run <id> [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 检查步骤、尝试次数、状态、保留的输出以及可选的 shell 回执验证 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数作为数据传递，而非源码替换。失败、已取消及中断的运行会使状态命令返回非零退出码。有关定义、限制和恢复行为，请参阅[Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不带参数时备份本地已置备的每个栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 采集单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 采集单个栈的洋葱服务身份密钥 |
| `omnitron backup full` | 遍历此主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥以及守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all` 数据库或 `full` 全量轮次配置定时任务 |
| `omnitron backup schedules` | 显示已配置的定时任务、其最新执行结果及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时任务 |

要从周期性的 `all` 或 `full` 轮次中省略某个本地数据库，请在拥有其定时任务的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每个轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会采集所选数据库。

执行资源备份时请显式指定项目和栈。在应用写入端停止期间保留的基础设施仍可被寻址。守护进程会校验容器归属并使用其不可变 ID。归档索引会记录项目、栈和存储桶；恢复操作在原始位置不可用时会直接拒绝执行，而不会转而选择其他栈。不含来源元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建备份和执行恢复都需要管理员权限。CLI 与 Console 客户端共用 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标的状态，包括未声明的存储桶清单及失败情况。它仅覆盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈中声明的 `buckets`。显式制品采集则可以指定同一已置备服务上的其他存储桶。

对象内容会以受限并发方式通过共享备份流水线进行流式传输。每次操作都拥有独立的私有凭据目录；凭据不会出现在主机命令参数中。只有在传输和归档校验全部完成后，快照才会发布。复制期间清单发生变化、存在不受支持的对象名称，或名称在可移植文件系统上发生冲突，都会导致操作显式失败。

这些对象归档仅保留当前字节内容，不保留 S3 版本历史、策略、对象元数据或标签。全量轮次并非跨服务的原子快照。若需要应用级一致性，请先静默写入端。恢复操作会覆盖归档中包含的键、保持其他键不变，且要求目标存储桶已存在。如果恢复过程被中断，请在恢复写入端之前先对目标端进行对账检查。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一的截止期限。每次转储或恢复的默认数据库传输时间预算为 30 分钟。请按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在各个守护进程上进行配置。目标文件以独占方式创建，绝不会覆盖已存在的文件。在确认发布成功之前，文件内容及其所在目录都会先完成同步。如果无法确认发布或索引状态，完整的目标文件会被保留，且错误信息会指明该文件名及不确定的状态。在重复执行该操作之前，请先检查该路径和备份索引。

只有在 SQLite 索引持久化确认了相同的标识和元数据之后，历史 `.meta.json` 记录才会被移除。如果发生数据库错误、记录冲突或文件移除失败，源文件会被保留以便后续重试。此机制用于保护索引本身，并不验证归档是否能够成功恢复其应用数据。

请求失败、部分采集以及空采集轮次均会返回非零的 CLI 退出状态码。恢复操作与定时任务变更要求获得明确的正向确认。读取类命令能够区分诊断数据缺失与空索引，并在不存在任何备份或定时任务时仍显示未被覆盖的栈。此前失败的定时轮次在原本成功的状态查询中仍会作为警告保留。

`omnitron backup schedules` 会在定时任务及其最近一次执行结果旁报告生效的数据库传输时间预算和 `databaseFreshness`（`source: 'postgres-index'`，将已盘点的本地 PostgreSQL 数据库划分为 `withinSchedule`、`overdue`、`missing`、`unscheduled`、`excluded`、`unconfirmed`，外加 `unreachableStacks` 和 `inventoryIncomplete`，这些字段也包含在 `omnitron backup list` 中）；`--json` 会返回相同的诊断数据。预算超时属于操作失败，绝不会被视为成功的部分备份。PostgreSQL 恢复操作会忽略个人 `psql` 启动文件，并在遇到第一条 SQL 错误时立即停止。无论是 SQL 错误还是超时，都不会回滚已应用到目标库的语句：恢复操作并非单个事务。请保持写入端处于停止状态并检查目标端，再决定是重新恢复还是采用其他恢复方式。

本地 Docker 客户端退出并不代表容器内的命令已经停止。流水线会报告未解决的清理状态，而不会假定进程已终止。数据库时间预算适用于此守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档则有各自独立的限制。按数据库单独覆盖预算以及已验证的容器内 exec 终止机制尚未实现。

### 检查并对账单次操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们与控制器使用同一套回执；不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份和恢复尝试。传入完整 UUID 时，它会读取该次尝试的详情，包括其终态历史记录。检查操作是只读的。取消和对账操作需要管理员权限以及所检查时的精确修订版本号（revision）。使用过时的修订版本号会直接失败，而不会自动获取新版本并重试操作。

`reconcile` 用于观测同一执行过程，绝不会重复执行转储或恢复。`cancel` 会请求所属执行方停止该次尝试，并等待其有限时间内的确认。成功的对账操作可能会返回一个**失败**的备份结果：这意味着已确认其执行停止，而非已创建了归档。未完成或结果未知的操作会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用声明。在容器创建未获确认时，两个命令都不会将不完整的归档提升为有效归档，也不会虚构容器 ID。

在基于 `982499fb` 构建的后端中，超时的数据库传输会携带错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取进一步行动前，请先读取其 `state`。`failed` 回执确认执行已结束；`unknown` 回执则意味着已超过截止期限，且执行状态仍需对账确认。操作 UUID 会将该回执关联到包含传输阶段和归档字节数的守护进程诊断信息。在更早的构建版本中，如果回执仅报告 `BACKUP_FAILED`，请查找对应的定时轮次记录或守护进程错误日志。

### 审核未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器对账无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 来允许发起新的备份，同时不对旧备份是否成功、失败或停止做出断言：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份认证的操作者、原因、时间戳以及已审核的修订版本号。其状态仍保持为 `unknown`；不会生成完成证据或经认证的归档。现有归档以及未清理的暂存文件均保持原样。旧的操作 ID 不能再次运行。**新的**备份 ID 可以申领该数据库，但在原生对账确认旧的执行已停止或已不存在之前，针对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍拥有该次尝试或正在准备运行时交接时，它会拒绝执行审核。`backup operations` 会继续显示已审核的未知状态尝试。

退出状态码为零仅确认审核决定已提交。如果响应被中断，请检查原始回执，而不要使用更新的修订版本号重复提交审核决定。取消与对账操作仍各自保留其结果检查逻辑。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求通过正常生命周期停止所有受管服务、提供所记录执行方的正常关闭及原生进程证据，且所选运行时必须支持备份审核。该命令本身**不会**停止服务。采用此路径前请准备好维护窗口和回滚方案；在支持该能力的控制器上，正常的在线命令无需停机。

一旦审核被记录，运行时选择、后端替换和恢复流程都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用版本或执行器归属回退到先前的版本，回滚也必须保留兼容的后端。这是一项准入决策，而不是对缺失执行回执的修复。

定时任务在守护进程重启后依然保留；在守护进程停机期间不会运行。正在进行的采集、恢复和定时保留任务会阻塞后端交接。交接准备阶段会暂停定时任务的准入，而交接中止则会重新启用已持久化的定时任务。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离（fencing）。归档移除是异步执行的，因此删除大文件不会阻塞 RPC 或心跳。同一归档的恢复与删除操作会串行执行；相互独立的归档之间则互不影响。只有在文件及其索引条目全部移除后，删除操作才会被确认完成。如果发生失败，请在重试前检查报告的 ID：文件可能已被删除，而索引仍保留着未完成的清理状态。列表查询绝不会隐式完成该删除操作。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册用于集群编排和远程部署的物理机或虚拟机。与 `remote daemons` 不同——节点是 SSH 目标主机，可能运行也可能未运行守护进程。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron node list`（别名 `ls`） | 列出已注册节点及最近一次观测到的连通性。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册一个节点（参见下方标志） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（若省略则检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从单个已纳管工作节点排队并验证一个[标记的测试事件](./observability.md#alert-drill)。需要管理员权限。 |

在集群自动化场景中请使用 `omnitron --json node list`。每个节点都包含其完整 ID、端点、运行时、标签以及最新状态。状态为 null 表示控制器尚未获取到观测数据。该命令同样兼容旧版控制器。

用于解析原始节点检查结果的浏览器和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每条观测结果分类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而确保 SSH 超时或格式错误的输出不会被误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件路径引用或加密后的私钥。读取或编辑节点时，内联密钥会显示为 **Keep stored key**。更改节点的主机、端口或 SSH 账户时，必须显式选择凭据。现有的内联密钥会在启动期间迁移至保管库（vault）。如果保管库不可用，则会保留原始凭据以便恢复，且控制器会上报待迁移状态。

除非传入 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、数值和规范化标签，将保留的源端采样与 PostgreSQL 进行比对。匹配的采样会被复用；缺失的采样则通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才接受确认凭据。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，可接受 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解析的源端行以及一个 `continuation` 对象。可使用 `--after`、`--through` 和 `--epoch` 分别恢复其中的 `after`、`through` 和 `epoch`。在确认失败后，请使用相同的游标重试。重复执行已完成的修复不会产生新的采样。

源端必须支持对账协议。没有未验证条目的旧版节点会作为无操作（no-op）响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经过评审的维护工作节点；该命令不会静默执行 SSH 代码。请参阅[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 标志 {#omnitron-node-add-flags}

| 标志 | 必填 | 默认值 |
| ---- | ---- | ------ |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隐藏终端提示输入，或从管道读取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不修改节点。通过管道读取时将持续读取直至 EOF；末尾的单个 LF/CRLF 会被移除，而空格会被保留。输入限制为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

执行 `node update` 时，除非 `--ssh-auth` 显式变更认证方式，否则所提供的密钥将归属于节点已注册的认证方式。因此，现有的密钥认证节点在接收密钥口令时无需重复指定 `--ssh-auth key`。

## Webapp（控制台 UI） {#webapp-console-ui}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动控制台并启用自启动；`-f, --force` 会显式替换归属于当前实例的容器 |
| `omnitron webapp stop` | 停止当前实例的控制台并禁用自启动 |
| `omnitron webapp status` | 读取容器状态和已发布的访问地址 |
| `omnitron webapp open` | 打开控制台，如有需要会临时启动它，且不改变自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的控制台生命周期管理。启动操作会使用正在提供服务的守护进程的本地管理员套接字及其配置的端口和发布策略。状态查询和停止操作会独立检查 Docker，因此后端故障不会妨碍停止其控制台。正在进行的经过评审的运行时更新会锁定控制台变更，直到其回执到达终态。这些本地生命周期操作采用 macOS/Linux 原生文件锁。

这五个命令均支持全局 `--json` 参数。构建输出包含 `distPath` 和 `durationMs`；构建器子进程的输出会被捕获。启动操作会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止操作会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。打开操作会等待系统浏览器启动器，并报告 `browserOpened` 以及此前是否先启动了控制台。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败，且可能已产生部分变更）以及 `"applied"`（控制台操作已完成，但后续步骤（例如打开系统浏览器）失败）。`applied` 结果不属于回滚。重试前请先检查 `omnitron --json webapp status`。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 查看知识库索引健康状态和统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ------ | ---- |
| `0` | 成功 |
| `1` | 一般性失败（RPC 错误、配置错误、门控失败或阻塞项） |
| `2` | 守护进程不可达、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配，或 `stack diagnose` / `release status` 证据不完整 |
| `3` | 鉴权失败 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** —— 通过管道传给 jq，实现任意可脚本化的检查。
- **`omnitron logs my-app -f --grep error`** —— 按高频特征过滤并实时跟踪日志。
- **`omnitron exec my-app users findById '"u_42"'`** —— 注意参数需要用引号包裹为 JSON 字符串。
- **在执行 `up` 之前先运行 `omnitron status`** —— 检查当前已在运行的服务，避免意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** —— 切勿解析带样式的终端输出，其格式并不稳定。

## 发布版本 {#releases}

`omnitron release` 会基于项目和运行时提交构建并验证产物。有关构建、证明（attestation）、产物存储传输及保留命令，请参阅[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可查看当前应用栈状态、节点可达性以及应用数量，并与最近一次记录的部署信息并列显示。`--json` 会携带相同的证据。退出码 `2` 表示结果不完整，包括未上报当前发布版本标识的情况；绝不应将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器产物和审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个应用栈保留的归档文件、引导程序（bootstrap）以及上报的框架构建执行显式的只读检查。它不会重启应用或更改其启动证据。归档 SHA-256 与字节数会标识每一个匹配的目录发布版本；任何修改、存在歧义的匹配以及不可用的节点后端都会保持可见。JSON 会将这些结果保存在 `installed` 字段中，与已验证的启动回执和审计历史分开存放。引导程序匹配仅是一项部分校验，不能证明所有已安装或已加载的代码都一致。该操作对只读查看者（viewer）开放，并受节点、归档数量和时间上限的约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程栈上运行项目的账户工具。`--username` 创建账户并将生成的密码存储在保险库中；`--show` 和 `--census` 用于检查账户。`--remove` 需要指定账户 ID。项目负责提供其角色模型和工具实现。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置限时维护锁；`off` 释放该锁。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定名称的应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入已封装的 Linux 构建产物。重复导入相同内容会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并启动资格验证。`--stage` 分发匹配的目录构建产物。`--apply` 在所有节点均通过资格验证后提交计划。`--wait` 跟踪资格验证或激活进度。使用 `--request-id <uuid>` 进行幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动经过审阅的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划及每台服务器的结果。使用 `--wait` 持续跟踪进度。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核对不确定结果（在依据更新的已封装提交进行对账时使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨发布版本保留不可变静态资源池。请参阅[不可变静态资源池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 基于本地 Unix 套接字的托管方工作流，用于对旧版基础设施绑定进行双向 Ed25519 + X25519 审批。请参阅[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 与适配器就绪状态。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。请参阅 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。如果工作区有未提交更改，需要加上 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保险库密钥且不打印其值。`--bytes` 接受 16–1024，默认为 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保险库键之间复制值且不打印该值。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成成对的 RPC 密码和 bitcoind 认证值。需要指定 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不做更改的情况下检查远程主机服务。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。凭据类配置键将被拒绝读取。 |
| `omnitron audit` | 按最新优先顺序列出控制平面变更记录。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 继续分页；请勿同时使用这两个游标选项。`--limit` 接受 1–500，默认为 50。 |

账户清理模式由项目自身工具提供：`--leftovers` 执行清查，`--leftovers rehearse` 在会回滚的事务中预览清理效果，`--leftovers apply` 则请求提交清理操作。执行清理前，请先检查清查结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示其 ID、修订版本和资源。已完成的归档仍会保持可用。已结束的备份尝试无需取消；发生变化或新发起的活动备份尝试则需要重新审阅。自动回滚不具备取消规划之后才启动的备份的权限。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据回执恢复一次束包激活。请使用对应操作生成的回执；恢复既不是一次全新的发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机所属入口。基于清单的操作使用 `expectedGeneration` 执行比较并交换（CAS）检查，从而防止过时计划覆盖更新的所有者状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性的不可变主机代理配置
- `omnitron --json infra ingress status` — 读取已配置代次与实际观测代次、`ownerRevisions` 和 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存加上真实的 `nginx -t` 校验（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布加上回环确认（支持 `preparedOwnerRevision` 和初始旧版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚一个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入之前，回滚序号为 1 的初始旧版源站接管
- `omnitron --json infra ingress recover` — 对账中断的发布或接管日志

请参阅[主机所属公共入口](./infrastructure.md#host-owned-public-ingress)了解清单模式和接管前置条件。

在受控维护窗口期间，请保留该所有者的域名、TLS 与保留端口，并为每条路由的 locations 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前完成校验并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者的路由保持不变。请保留之前的代次和维护所有者修订版本，以供 `infra ingress restore` 使用。仅在私有就绪检查通过后再开放流量。恢复入口仅更改路由，不会改变应用进程或数据。维护状态在守护进程重启后仍会持续，直到显式执行新的发布或恢复操作为止。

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

请参阅 [Console 访问](./access.md)了解密码输入、账户分页和原子角色变更；参阅 [SSH 工作区](./terminal.md)了解独立验证的主机指纹固定、会话所有权以及 `Ctrl+]` 断开连接。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对已审阅的注册请求进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名注册文件。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自运行中守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，支持延续游标 |
| `omnitron access create` | 创建账户，密码从隐藏提示符或 stdin 读取 |
| `omnitron access role` | 比较并交换（CAS）角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 shell |
| `omnitron terminal list` | 列出由当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭所拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共用经过审计的 Console 文件服务。支持命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；带校验的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择生成归档文件或恢复为目录；`archive-formats --node <source> --to-node <destination>` 用于探测节点对支持的格式。请参阅[文件工作区](./files.md)了解标志、示例、所有权、限制和恢复方法。

栈停止/状态 JSON 包含持久化的 `stopOperation`，其中带有逐节点确认状态。丢失响应会被视为未确认，在所有必需节点都确认停止之前，CLI 将以非零状态退出。有关重试、现有分配绑定以及升级前置条件，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的职责
- [守护进程](./daemon.md) — `up` / `down` 的实际执行内容
- [服务参考](./services-reference.md) — 每条 CLI 命令所调用的 RPC 接口
- [Console](./console.md) — 对应的图形界面
