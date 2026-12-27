---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、检查审批授权内容并找到对应的操作指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一二进制可执行文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移无需运行中的守护进程即可执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页内容遵循[API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令可能需要比已发布软件包更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 您想了解的内容 | 查看位置 |
| --- | --- |
| 是哪份代码发出的请求？ | 即使对于远程请求，CLI 版本也属于运行该命令的机器。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包和 Git 提交。backend 交接可能会使其他角色仍停留在早期构建版本。 |
| 观测结果是否为最新？ | 在解读进程状态之前，先检查 **Owner RPC**、观测结果的耗时（age）以及 owner epoch。 |
| 为什么运行中的应用没有 PID？ | 一个分组可以包含多个进程。展开终端并查看缩进的进程行，以获取其名称、状态和 PID。短横线表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 进行健康状态与发布确认。处于 online 状态的进程仍可能在等待依赖项就绪。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失证据。用于自动化时，请请求 `omnitron --json remote status edge` 并检查返回的角色及应用代次（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题，并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令，名称会保留在您的浏览器中。请针对目标控制器自行运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先从快照开始，然后等待同一组进程出现两次健康的观测结果。请将 `reports` 和 `dev` 替换为您自己的项目和栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能会有替换进程上线。CLI 会检查每个进程的代次（generation）、PID 和重启次数，以及发布、启动和基础设施证据。身份标识的变更会重新开始一对新的观测；超时则会保持栈原封不动。

如果缺少前提条件，请在决定启动之前[检查计划变更](#stack-management)。对于远程传输，请将操作与[部署记录](#trace-a-deployment)进行对比。您也可以[在 Console 中查看相同的范围](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量 | 作用 |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | 机器可读的 JSON 输出；禁用旋转加载动画和样式 |
| `--version` | 打印 CLI 版本 |
| `--help` | 按命令显示帮助信息 |

支持 `--json` 的命令会在标准输出（stdout）上返回一个 `{ "ok": true, "data": ... }` 结果；错误则会通过标准错误（stderr）以 `{ "ok": false, "error": ... }` 输出。机器输出是一项显式的操作契约。不支持该标志的命令会**在加载或执行其操作之前**拒绝该标志，返回退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 以及 `outcome: "not-started"`；它们不会先执行操作再报错输出格式不受支持。这也适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

已声明支持 JSON 的命令如果未返回结果就退出，会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：请在重试前检查状态。有限命令（finite commands）会在退出前校验其输出并排空 stdout 和 stderr，从而确保大型日志导出在通过管道传递给其他进程时保持完整。请同时检查 JSON 结果和退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **Backend 安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **控制器构建** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **拓扑** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **应用生命周期** | `start`, `stop`, `restart`, `reload` |
| **信息查询** | `list`（别名 `ls`）, `status`, `config`, `init` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **扩缩容** | `scale` |
| **诊断** | `doctor`, `inspect`, `exec`, `env` |
| **数据库模式** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程节点** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **节点群（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **部署** | `deploy app`, `deploy build`, `rollback` |
| **基础设施** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **流水线** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **备份** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问控制** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 无需启动应用即可显式地在私有 SQLite 中捕获引导依赖声明。该命令需要管理员（admin）权限，使用受限的独立读取进程，并在保留上次成功元数据的同时返回单个应用的失败信息。图读取操作仍对查看者（viewer）保持可用。请在重建应用或依赖后执行刷新；使用 `project topology` 或 `topology show` 查看源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 读取独立托管本地栈中已准备候选版本的声明。管理员可以在上一版本仍在运行时捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 读取已配置、期望和观测到的部署分布。`export` 输出可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行验证；`apply <project> <stack> <plan-id>` 接受该目标配置。接受目标配置不会更改可执行配置或运行迁移。请参阅[拓扑评审、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择前缀迁移范围，`down --steps N` 则回滚后缀步数。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装（standalone）环境。对于集群化的控制器模式变更，请使用经过评审的 backend 模式工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行（resident execution）。`backend upgrade <sealed-dist> --check` 用于验证候选产物和回滚产物。不带 `--check` 时，它仅替换常驻模式下的后端。`backend abort <checkpoint>` 用于在退役前取消准备工作；`backend recover <checkpoint>` 会拒绝抢占无关的活跃后端，但在启动选择发布被中断时，它可以协调并恢复经过验证的后继版本。

`omnitron backend install <sealed-runtime>` 将经过验证的发布版本复制到永久存储中而不立即激活。`omnitron backend installation --json` 用于报告其启动选择以及未完成的激活状态。`omnitron backend select <sha256>` 仅在后端和执行所有者（execution owner）均已停止时才可选择已安装的发布版本。运行中的安装应使用 `backend upgrade`；它会在就绪后提交选择并保留回滚产物。稳定的启动器路径为 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随当前选定的 CLI，同时保留独立的管理引导程序用于恢复。如果先前的更新使启动器仍停留在较旧的发布版本，请使用当前 CLI 运行 `omnitron backend launcher --json`。该命令会验证选定的已安装运行时，并在安装锁的保护下以原子方式刷新启动器。它不会选择不同的后端，也不会重启服务或应用，且会在存在未完成的激活时拒绝执行。常规的帮助和版本调用只读取私有选择记录，而不会重复执行完整的后端产物准入检查；但在后端启动和切换期间，仍会验证完整的封装运行时（sealed runtime）。

在调度执行所有者重启之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

检查结果会标明当前版本、拟切换的发布版本以及迁移范围。你可以在应用在线时运行此检查。在实际选择时，系统会在后端和执行所有者停止后，在安装锁下再次重复这些检查。对于禁用集群协调的独立托管工作节点（worker），系统会对比两个发布版本中完整的 SQLite 迁移注册表。控制器、已加入集群的工作节点以及尚未确定托管角色的实例则会同时对比两份注册表。如果工作节点迁移发生变更，则需要进行单独的数据过渡。冷选择检查通过并不代表在线执行所有者兼容；请使用 `backend upgrade --check` 来做此判断。

温切换（warm backend）审查要求控制器与守护监控（guardian）均启用 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经审查的控制器、配置摘要以及确切的备份尝试记录。应用升级时，只能通过日志修订版本号来取消那些归属自身的尝试。候选版本在旧版本退役前仍会验证冻结的检查点；审查本身并不会发布恢复凭证。未知结果或新的备份尝试都会阻塞此次切换。独立的升级命令会在当次执行中重新进行准入检查；单独的 `--check` 仅用于检查，而非持久性的批准。Fleet 和 local-sync 计划则会在多次调用之间保留其经过审查的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime>` 会记录一份私有的切换计划。`omnitron backend guardian apply <plan>` 会在保留执行所有者和应用程序进程的同时应用或恢复该计划，并在更新后的 guardian 下恢复原有的后端发布版本。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为明确审查过的兼容新增变更保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁的保护下应用或恢复该计划。回滚之后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将同一套已应用的扩展绑定到修正后的候选版本，同时校验原始运行时及确切的数据库历史记录。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其两个封装发布版本之间执行升级或回滚时，要求必须使用该确切的已应用计划。旧版桥接、已修改的定义、外部数据库以及本地节点模式切换均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在主库扩展已应用之后执行冷选择。它会检查私有发布的回执、原始封装发布版本、实际数据库以及完整的迁移历史。后续候选版本必须拥有与该计划目标完全一致的主库和节点迁移树。该命令仅检查数据库；它既不会应用迁移，也不会批准新的扩展。实际执行选择仍要求后端和执行所有者处于停止状态。`--check` 还会执行常规的基础设施审查，并在仍有其他操作未解决时拒绝执行。

请使用候选版本的 CLI 执行 `backend upgrade --check`。它会在排空（draining）或委派之前检查执行所有者声明的生命周期契约；不兼容的执行所有者需要进行有计划的所有者切换。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 在执行所有者崩溃后恢复 {#recover-after-an-execution-owner-crash}

执行所有者的异常退出可能会使应用程序进程继续存活。新的执行所有者无法接管这些进程的原生进程句柄，且常规启动流程会拒绝同一次系统引导期内的异常退出回执。在停止存活的应用程序之前，请先保留崩溃现场证据，并准备针对特定节点的排空与回滚计划。

在运行 launchd 的 macOS 或运行 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请将所有已记录的崩溃前应用程序、工作进程及子孙进程 PID（包括非 Node 进程）以逗号分隔列表的形式提供。该计划会绑定进程生命周期、主机引导实例、已配置的服务、控制器日志以及异常所有者回执。Linux 还会记录配置的 cgroup；macOS 则会记录 launchd 域、原生引导会话、观测到的子孙进程及其保留的进程组。该命令仅写入私有计划与封装记录；它不会打开 SQLite、停止服务或向应用程序发送信号。已变更或未封装的旧版计划需要重新准备。

在另行批准的排空操作完成后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧的执行所有者身份已终止、两个已配置的服务均已停止、观测到的归属组为空、所有已记录的进程生命周期均已结束，且内核中不再存在执行套接字（execution sockets）。未知或不完整的观测结果，以及配置、日志、引导会话或计划发生变更，都会导致恢复被拒绝。只有经证实为陈旧的所有者套接字才允许被移除。原始的异常退出回执会被归档保存；绝不会将其篡改并伪称为正常关闭。

在 macOS 上，这项证明覆盖所提供的进程身份、观测到的子孙进程以及保留的进程组。普通 launchd 用户没有等效于 cgroup 的隔离机制：对于那些已经脱离并重新挂载父进程、且从未在该进程群组中记录过的进程，系统无法可靠地发现它们。请务必纳入独立记录的子孙进程并对排空过程进行审计；不要将空的进程名搜索结果当作证明依据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功执行。

macOS 的引导栅栏（boot fence）使用 `kern.bootsessionuuid`，并与进程生命周期检查共享该标识。历史上的 `kern.boottime` 文本在同一内核持续运行期间可能会发生漂移；时间戳变化绝不能证明发生过重启。即使旧版异常回执的文本有所不同，也仍需进行显式协调。新计划会绑定当前 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新准备。真正干净的旧版回执仍符合正常启动条件。在对应的 PID 仍存活期间，旧版或格式错误的日志写入器身份将保持未确认状态；诊断信息会说明这种不确定性，只有在确认原生进程已终止后，恢复流程才会继续。

兼容的替代执行所有者在启动应用程序之前，会在内核锁的保护下一次性消费该确认凭证。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已锁定的文件描述符；进程终止时会自动释放该锁，而无需删除锁文件或信任陈旧的 PID。持久化的消费记录还能在最终确认发布失败时防止重放。这些私有记录用于防范意外的竞态条件与中断的恢复操作；它们并非针对同一文件系统 UID 下其他进程的防篡改证明。

如果启动失败，则必须重新准备新计划并采集新的原生证据。不包含此恢复契约的较旧运行时，只有在替代版本完成了真正意义上的正常关闭后才能恢复。在再次发生执行所有者崩溃后，切勿承诺无条件的旧二进制回滚。系统尚未实现孤儿进程的自动接管。

请参阅[前置要求、首次切换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生制品校验。`omnitron runtime update` 负责对本地守护监控、Console 以及已记录的栈执行经过审核的过渡切换。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下，校验密封文件、链接、可执行权限位及主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已校验的候选版本，并记录当前安装、栈选择、基础设施及恢复计划 |
| `omnitron runtime update apply <digest>` | 复核并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。若提供摘要，还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、不启动且不重放操作的情况下，接受已完整观测到正在提供服务的候选版本 |
| `omnitron runtime update recover <digest>` | 在关闭前释放被中断的准入许可，或在进程切换后恢复并检查先前的安装 |

要在本地更新期间查看进度，请运行 `omnitron runtime update status`。即使守护进程已停止或候选版本不可用，代理程序仍可使用 `omnitron --json runtime update status --journal` 读取回执。`receipt.phaseEnteredAt` 记录了更新器首次进入各个阶段的时间。要获取已校验的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用之前，请先审核返回的变更范围、就绪条件与恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行此次过渡切换，并可能重启所列出的应用。若响应意外中断，请先执行 `pnpm exec xec update local-sync --status` 进行检查，切勿重复执行状态不确定的操作。如果候选版本已经在按所审核的状态提供服务，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。恢复操作请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须仅对当前用户私有。对于同一提交与原生 Node 构建器，Xec 会复用已校验的运行时；如果检出内容发生变化，则需要重新准备。在开发检出目录中，它还会发现与该精确提交、平台、架构和 Node 版本匹配的已完成本地发布构建。这些字节会在使用前于本地完成校验，无需重新构建、复制归档或发起 CI 请求。若所选制品无效，校验将直接失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：**主机准备阶段会保留其已校验目标的进程本地文件系统证明。复用时会在不重新读取相同内容的情况下，检查每个条目的标识、权限、所有权和状态变更时间（ctime）。任何文件、链接或清单的变动都会使该证明失效；即使恢复旧字节也无法使其重新生效。新进程或独立副本会各自独立执行校验。序列化的路径与 SHA-256 绝不足以授权跳过校验。

打包阶段最多可同时复制 4 个独立的包。安装阶段最多可同时刷盘 16 个常规文件，并在其后代条目完成后再刷盘目录。每个阶段都会等待其已准入的 I/O 完成后再返回失败结果，且安装仅在校验与持久化均成功后才会发布。这些并发上限在不改变备份、实时状态或回滚准入机制的前提下减少了串行工作。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage` 会在密封运行时安装完成后立即返回安装回执。`local-sync` 会返回已准备好的计划以供审核。临时构建目录将由独立进程回收。检查清理状态时请保持使用相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其最近一次移除尝试及任何错误信息。如果发生中断，请运行 `pnpm exec xec update local-cleanup` 恢复执行。工作进程在移除前会检查目录标识与构建锁。在整个清理过程中，已安装的运行时与更新回执始终保持可用。

准备阶段对于正在运行的工作是只读的。其计划会明确列出在应用更新时可能取消的、由本地拥有的确切备份尝试。恢复操作、结果未知的操作以及未确认本地所有权的操作仍会阻塞准入；它们绝不会被视为已成功取消。

已准备应用的健康状态在整个最终校验过程中始终作为验收基线。在执行 `apply` 时，若健康状态更差，会在准入或进程变更之前被拒绝；已审核的计划不会被替换为更弱的基线。仅健康状态改善会保留原有摘要。其他变更（包括应用代次、配置、角色与基础设施）仍需要通过既有检查。这并不会使工作进程轮换与更早的计划兼容。参见[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留其完整的完整性摘要。比较其重启意图时仅排除项目的 `loadedAt` 时间戳，因此重新加载完全相同的定义不会使计划失效。配置、启动顺序、环境变量、发布版本选择以及所有者/清单标识仍然保持绑定。

最终验收会在统一的 15 分钟截止时间内观测角色、应用、健康状态、源码监听、保留的启动定义、Console 与原生容器。显式处于等待状态的启动或就绪观测可以在该时间预算内稳定下来。意图发生变更或出现外部所有权时会立即拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选版本。请检查回执并协调完整的服务状态，或请求恢复；这两种操作都不会重复执行状态不确定的启动流程。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的预算时间。当某个子系统提供了等待中的观测状态时，`details.lastObservation` 会标明其阶段、原因以及任何已报告的 PID。当你离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可以标明正在等待的 Console 发布。`applications` 观测可以指出正在等待新进程代次的应用名称。

应用已审核的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 与应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建产物必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和完成的时间。一旦旧 Console 释放其地址，控制器便会启动该容器并通过 HTTP 读取其构建戳。丢失的 Docker 响应会根据已记录的 ID 进行核对协调。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能会在原 nginx 容器仍占用 Console 名称和端口时即完成服务停止。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用启动。相同的错误也可能在此构建上阻塞恢复流程。在安排运维人员辅助恢复之前，请检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供服务的构建版本。在确立提供服务的实例身份之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监控关闭后验证哪个容器持有公共名称。在启动所选控制器之前，它会按完整的 Docker ID 释放经过审核的前任容器。如果 Docker 丢失了响应，恢复流程会使用同一份退役回执观测该 ID。若公共名称处存在其他容器，则会阻塞该操作。重新检查已就绪的分配时，会保留其首次就绪的时间。

在准入阶段，控制器会暂停新的备份，并可取消计划中列出的未完成尝试。对于已经完成的尝试，系统仅进行观测而不会重放。随后，控制器在停止任何进程之前，需要一份新的恢复凭证以及未发生变化的重启意图。若出现新的备份尝试或活跃修订版本发生变更，则需要重新审核。正在提供服务的控制器会为此准入契约声明 `runtimeRestartAdmissionProtocol: 1`。

该暂停状态在后端替换后依然有效：新控制器会在恢复调度计划及准入备份副作用之前读取同一份原生更新回执。即使 CLI 响应丢失，已保存的调度计划也会在 `accepted`、`rolled-back` 或 `aborted` 状态持久化后恢复。在暂停维持期间，单个作用域观测器会在一秒后重新检查该回执。它绝不会清除未知的备份声明，也不会改写运维人员的调度计划。`omnitron backup schedules` 会报告此暂停状态；其 JSON `admission` 字段包含更新摘要/阶段，若证据缺失或无效，则包含 `unconfirmed` 原因。

如果准入在关闭前失败，更新会释放其自身的暂停状态并记录 `aborted`；应用会继续运行而不会触发回滚重启。若释放确认丢失，回执中将保留 `draining` 状态。恢复该阶段仅会释放同一计划的准入许可，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动及恢复阻塞项。

回滚后端也必须支持经过审核的栈启动，除非每个栈都已经具备完全匹配的已保存基础设施保留审核记录。安装新的候选版本并不会为先前的运行时增加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅后端的过渡切换。在该过渡切换经过审核并激活后，再次准备 `local-sync`。仅后端步骤会保留所有者进程与应用；随后的本地计划会涵盖它们的重启，并保留已升级的后端以供所有者回滚使用。参见[后端交接](./backend-handoff.md)了解其适用范围与恢复契约。

编程式校验器会从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact` 或 `inspectRuntimeArtifact`。后者会针对已校验的文件系统快照返回一项 `assertUnchanged()` 检查。快照发生变化会使证明失效；它并非用于执行或激活的持久化授权。

## 追踪部署 {#trace-a-deployment}

打开 **Projects → Deployments**（项目 → 部署）并选择目标栈。将发布 ID 和接收方与你正在跟踪的操作进行匹配。传输完成仅代表已送达。关闭窗口前，请检查每个运行代的启动情况和健康状态。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 为所选签发方以及锁定的项目和框架提交编写 Pipeline 定义。保存前请先检查其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包括环境变量值。请妥善保密输出内容。如需查看执行状态，请使用 `omnitron pipeline status <runId>`。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 在已注册节点上验证已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用物理验证运行。随后，`omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行经过审查的应用注册表。 |
| 测试写入后回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退发布版本、探测提交和 QA 节点的定义。其 QA 步骤会使用锁定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受此发布版本。在停止任何服务之前，请先查看其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。对账（reconciliation）会读取回执。仅凭丢失响应无法判断接收方是否已经执行操作。

- 对于选定的发布版本，使用 `omnitron stack confirm-start <project> <stack>` **确认运行中的代次**。传入原始的 `--release`、`--manifest` 摘要和 `--node-id`。该命令会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 和 `--source-host` 与已审查的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 会预览在前置条件失败后跳过的应用程序。请在提供 `--review` 之前核实建议列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请使用具备资质的检查器执行 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令是 `omnitron service inspect-stage-fence`。请保留观察结果并核实主机与重启证据，然后再使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence`。

`omnitron service recover-installation` 用于审查已失效的安装程序及其租约。仅在已纳管实例上注销经过审查的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流。请将其回执与该次运行一并保留。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项 | 作用 |
| --- | --- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动检测） |
| `-f, --foreground` | 附着在终端或监管器前台运行守护进程 |
| `--no-infra` | 跳过 Docker 基础设施置备 |
| `--no-watch` | 全局禁用守护进程的文件监听 |
| `--master` | 首次运行：配置为集群中的主节点（master） |
| `--slave [host:port]` | 首次运行：配置为从节点（slave）；可选主节点地址 |
| `--webapp` / `--no-webapp` | 切换是否自动启动控制台 UI |

前台启动会将控制权交还给守护进程生命周期，而非 CLI 退出处理程序。初始化完成后进程会继续提供 RPC 服务；由 Titan 负责其关闭。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并直接返回，不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅停止所有项目、栈和基础设施容器。

### `omnitron release preflight` {#omnitron-release-preflight}

检查工具可用性、已配置的构建器容量、活动和排队中的作业，以及共享存储发布支持情况。在流水线中使用 `--json`。

### `omnitron release builds` {#omnitron-release-builds}

列出控制器作业，可选限定到单个项目。在代理或 CI 客户端中使用 `--json`。

### `omnitron release job` {#omnitron-release-job}

按 ID 读取单个作业。使用 `--follow` 观察各个阶段直到作业完成。

### `omnitron release stop-build` {#omnitron-release-stop-build}

取消指定的排队中或正在执行的作业。其他项目会保留各自的槽位。

### `omnitron stack check-release` {#omnitron-stack-check-release}

检查指定项目、栈和发布 ID 的准入情况。这与 Console 部署对话框使用相同的只读方法。如果被拒绝，退出状态码为非零。

### `omnitron ping` {#omnitron-ping}

探测守护进程是否存活。退出码 `0` 表示运行中，非零表示未运行。

### `omnitron kill` {#omnitron-kill}

强制终止守护进程。仅在 `down` 无响应时使用。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻模式下，所有者进程（owner）保持应用程序运行，而独立的监护进程（guardian）负责监管后端。在耦合模式下，守护进程同时持有应用程序进程，因此其故障可能会导致应用中断。操作系统监管与应用监管各自承担不同的职责。

| 命令 | 作用 |
| --- | --- |
| `omnitron service install` | 注册操作系统监管；常驻模式要求后端和 owner 均已停止 |
| `omnitron service install --prepare` | 准备独立的 owner/后端服务定义，且不停止正在运行的进程 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 独立于所选 guardian/后端准备一个已安装的 owner 版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用的 Linux 服务账户发布其经校验的监管记录，并保留前一条记录。 |
| `omnitron service system-pair <action>` | 主机管理员审查、安装或启动专用的 systemd 服务对。安装和启动需要精确匹配的审查。 |
| `omnitron service uninstall` | 停止受监管的守护进程并移除服务 |
| `omnitron service status` | 查看操作系统是否正在进行监管及其报告的状态 |

准备阶段默认将两个角色都设为所选的密封运行时。`--owner-runtime` 通过完整 SHA-256 选择另一个已安装且经过验证的 owner。其原生可执行文件和声明的能力必须满足所选后端的要求。在经过审查的停机之后，使用相同的 owner 哈希、所选后端哈希和服务作用域进行安装。在停止状态下重复执行 `service install --prepare`，可审查不同的已安装角色。保存的计划必须仍然属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境会被完整保留，包括当前 Shell 中不存在的密钥。无效的已保存记录会拒绝准备操作。安装过程在运行时操作锁下保持严格的角色匹配，并要求进程已停止且原生服务处于静默状态；仅缺少 PID 并不足够。它不会自动停止服务、选择回退方案或升级旧 owner 的能力。仅更新后端时使用 `backend upgrade` 并保留当前 owner。

| 平台 | 写入内容 |
| --- | --- |
| macOS | 位于 `~/Library/LaunchAgents/dev.omnitron.daemon.plist` 的 LaunchAgent |
| Linux | 位于 `~/.config/systemd/user/omnitron-daemon.service` 的 systemd 用户单元 |

**仅在崩溃时重启**，因此 `up` 和 `down` 仍保持原有语义。优雅执行的 `omnitron down` 会以 0 退出并保持停止状态；发生崩溃或收到 `SIGKILL` 时会异常退出并被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装系统服务不会剥夺 `down` 的作用。

在耦合模式下，监管器运行与 `omnitron up` 派生相同的 `daemon-entry.js`——即同一套守护进程代码路径配合两种启动方式——并且该入口点持有一个单实例 PID 防护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 起，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源文件未发生变更，修复后的包安装也会被重新解析。CLI 和 RPC 仅在确认应用已上线后才报告成功；在重试之前，请检查失败或仍在进行中的启动操作。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费者工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并监视其变更；`--stack <name>` 可启用对所监视本地应用的刷新 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经审查的基础设施上启动已停止的本地工作树并继续监视。添加 `--no-watch` 可仅执行单次运行。 |
| `omnitron sdk status [--stack <name>]` | 验证导入并显示当前活动源。对于堆栈，将其 SDK 输出和当前所有者代次与已记录的刷新回执进行比较。支持全局 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一次开发选择是否需要恢复快照。省略 `--check` 可在消费者提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 根据所有者检查已记录的 SDK 启动。省略 `--check` 可确认已受理的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费者已停止的情况下审查当前文件。`--review <digest>` 接受经审查的状态，并将较早的不确定尝试保留在历史记录中。 |
| `omnitron sdk registry` | 恢复冻结的注册表（registry）安装 |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 在不重新构建或安装的情况下恢复保留的 SDK 字节内容和依赖绑定 |

每个命令都接受 `--project-dir <path>`。开发者所做的选择仅限本机生效。监视器在 `sdk dev` 的前台运行；保存选择并不会创建后台监视器。请保持该命令运行，或在退出后重新恢复运行。

`recover` 要求存在已验证文件所有权的保留过渡状态，且源码应用处于停止状态。指定 `--stack` 时，它还会检查所命名的本地堆栈。如果构建或安装中断前未记录某些输出的所有权，或存在无关的编辑内容，该命令会拒绝覆盖它们。恢复操作仅还原字节内容和绑定关系；它不会重启应用或证明其已就绪。在恢复工作前，请先检查 `sdk status` 和经审查的堆栈状态。

从 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器以及输出摘要。只有当它们与保存的构建检查点匹配时，才会报告为当前构建。源码或依赖变更、未完成的构建或较旧的检查点都需要通过 `sdk dev` 重新构建；状态检查绝不会安装、构建或重启应用。

SDK 监视使用 Xec Loader 进行文件系统监听。从 Omnitron 0.4.9 起，受监视的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要触发构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不受支持或无边界的监视根目录会产生明确错误。系统会检测原子保存、合并变更，并在当前构建完成后再处理构建期间进行的编辑。生成的输出和已安装的依赖不会触发重建循环。取消操作会关闭监视器并等待当前活动构建完成收尾。
请参阅[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*（project）是一个包含多个命名堆栈的仓库。只需注册一次仓库；子目录配置会将其堆栈贡献给该所有者。有关组合与安全整合的信息，请参阅[项目与堆栈](./projects.md)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一次仓库 |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源堆栈；可选的 `--registration` 可保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 在不重启应用的情况下将已导入的配置源恢复为独立注册 |
| `omnitron project topology`（可选项目参数，`--stack <name>`） | 已配置的依赖关系和覆盖范围警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导配置并报告其基础设施要求 |

别名：`omnitron proj` 与 `omnitron project` 用法相同。

## 堆栈管理 {#stack-management}

*堆栈*（stack）是项目中的一个命名环境（典型值为 `dev`、`staging`、`prod`）。堆栈将部署和基础设施的作用域限定为项目应用的一个子集。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目下的全部堆栈（使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新堆栈（`-t, --type local\|remote\|cluster`，默认 `local`；`-a, --apps` 为逗号分隔的应用名称或 `all`，默认 `all`） |
| `omnitron stack delete <project> <stack>` | 删除堆栈 |
| `omnitron stack status <project> <stack>` | 查看堆栈内每个应用的状态 |
| `omnitron stack progress <project> [stack]` | 按堆栈、节点和应用显示最新的远程传输观测情况，包括其操作 ID 和任何发布 ID |
| `omnitron stack diagnose <project> <stack>` | 在启动前执行只读前置条件检查并输出计划变更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理员预览或确认[已保留的容器观测结果](#revalidate-local)。保持应用原有的停止或运行状态不变。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 从已配置的存储中获取缺失的发布版本，检查目标准入条件并在本地堆栈上暂存归档 |
| `omnitron stack start <project> <stack> [--release <id>]` | 启动堆栈。显式指定的发布版本将成为持久化的本地选择。后续启动会复用该选择。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地堆栈，并清除其发布版本选择。仅限发布版本的堆栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止操作后，恢复节点上保留的发布版本。部分成功或未确认的结果会以非零状态码退出。请在 `--json` 输出中检查每个节点。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认行为会停止应用和容器并保留卷。添加 `--keep-infrastructure` 可仅停止应用而保留容器及所有权。执行时请使用相同的模式和摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停机还会禁用自动应用恢复，并保留所选的发布版本。后端或所有者重启不会再次将其启动；请显式使用 `stack start`。两种停止模式共享相同的权限、审查、执行屏障以及按节点记录的回执。无法确认保留状态的旧版远程节点会阻塞准备阶段，而不会收到破坏性的回退操作。请参阅[已确认的堆栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启之后 {#revalidate-local}

如果相同的容器已恢复健康，但其观测到的代次发生了变化，管理员可以在运行中的后端上审查相关证据。这要求目标是一个拥有自身基础设施的已注册本地堆栈、存在保留的资源分配，以及已有的保留式启动批准记录。

```bash
omnitron --json stack revalidate sample dev
```

在预览中比对项目、堆栈、容器 ID 及其变更内容。在决定是否确认之前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 批准记录仍然匹配 | `unchanged` | 已保存的启动批准仍为最新。 |
| 仅原生观测结果不同 | `renew` | Omnitron 使用该观测结果续期此批准。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统接收新的观测结果。已保存的启动记录保持不变。 |

如果启动本身需要单独审查，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要确认，请将精确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。此操作会再次检查容器。替换后的容器，或发生变更的所有者、配置或入站绑定都会阻塞确认。这两个步骤均不会启动应用、置备容器、选择发布版本或运行迁移。

### 在保留基础设施的情况下重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留式启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审查的停止操作之后，使用返回的摘要来执行该精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留式启动会重新检查发布准入条件和原生基础设施证据。它会跳过置备、初始化设置、迁移、静态资源上传和环境置备；若存在不匹配项，则会拒绝启动。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审查。

`stack stop --keep-infrastructure` 会持久化地选定保留策略。普通启动或自动启动无法静默地将其替换为协调模式。显式的 `--infrastructure reconcile` 是一项需单独审查的置备、初始化设置和迁移操作。有关职责边界，请参阅[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

同一份报告也会显示在 Console 的 **Stacks → Diagnose** 页面下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查已通过（可能伴随计划中的创建/下载操作）；`1` 表示发现了阻塞项；`2` 表示证据不完整或请求失败。前置条件检查成功并不保证数据库迁移或应用启动一定成功。该操作不会执行任何置备或迁移。

本地 Docker 检查包括已声明的容器所有权、规格变更、健康状态、镜像与命名卷可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查仍明确处于不完整状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置指的是守护进程已加载的配置；编辑项目配置文件后请重新加载。

### 将已停止的堆栈迁移至经审查的节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合条件的构建机上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取该发布版本和接收方的公开主机配置及单元摘要。 |
| `omnitron host-config attest <profile>` 与 `omnitron host-config receive <ticket>` | 证明已安装的私有配置，并授权在 Linux 接收方上进行短时被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的凭据安装经审查的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack>` | 审查已停止堆栈的发布版本和接收方。将返回的摘要传递给 `--review` 即可记录该放置决策。 |

放置决策用于确定目标位置。启动后请验证运行时健康状况和应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态，使用 `omnitron watch suspend <app>` 在进程运行期间暂挂监听，并使用 `omnitron watch resume <app> <receipt>` 恢复该注册以响应后续变更。

这些命令接受 `[app]` 参数。若不指定应用，它们将对**所有**受管应用执行操作。

在 0.4.9 中，`start`、`stop` 和 `restart` 使用文本输出。它们会在开始执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需以结构化方式观察操作后的应用状态，请使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定名称的应用。全量启动也可以启动已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止选定的应用。传入 `--force` 以请求强制停止。 |
| `omnitron restart [app]` | 停止 + 启动 |
| `omnitron reload [app]` | 逐个子进程地重载指定名称的受监督应用。经典应用会执行重启。当前的批量命令会触发完全重启。 |

使用完整应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限定到单个进程组。已存在的应用会使用其已注册的启动定义，在项目重载之后也是如此。若两个堆栈共享同一个短名称，操作员必须选择完整名称。当已注册的句柄缺失时，start 和 restart 会从匹配的项目和堆栈中读取声明。如果按名称执行的启动操作无法连接到守护进程，则会报错退出。通过 `omnitron up` 启动守护进程时，也可以一并启动其配置的堆栈。使用 `omnitron stop all` 可针对所有受管应用执行停止。这些操作均要求守护进程处于可响应状态。start 和 stop 在连接失败时会返回非零退出码。在 0.4.9 中，restart 在报告守护进程不可用后仍可能返回退出码 0；请确认实际观察到的应用状态，而不要仅依赖该退出码。如果发送请求后连接断开，请在重试前先通过 `omnitron list` 检查状态。如需显式关闭守护进程，请使用 `omnitron down`。

按名称执行的 `stop` 仅控制当前进程组；它**不会**在已启用的堆栈中持久化排除该应用。随后的堆栈启动或开机恢复仍可能再次启动该应用。不要将成功的停止回执当作端口或工作负载身份会持续保留给替代进程的保证。`stack stop` 为**整个堆栈**记录持久化意图；当同级应用保持活动状态时，它不能用于替代排除单个应用的操作。[作用域所有权契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离护栏，但公开的单应用生命周期接口尚未暴露该保证。

## 信息查询 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 先按每个应用显示一行，再为每个拓扑进程显示一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、主节点、基础设施） |
| `omnitron config [--json]` | 输出解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录写入初始模板。覆盖现有配置需要确认或显式指定 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与堆栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要传入 `--force`。从 Omnitron 0.4.15 开始，`--automation`、`--database` 和 `--service` 可为新建[项目模板](./projects.md#choose-a-project)选择独立能力。对于已有工作区，请遵循[注册指南](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中有两列所表达的信息无法用单一数字概括。

声明了 `instances > 1` 的进程池条目会运行多个进程，该行会打印其中某个进程的 PID，并同时显示实时的工作进程数量：`transform (worker) ×2`。当该数量与拓扑声明发生偏离时，会以黄色显示为 `×1/2`；`doctor` 也会将同样的偏离报告为一条诊断发现。

当没有任何组件统计该行的重启次数时，`RST` 会显示 `-` 而不是 `0`。监督器按子进程维护重启计数，而进程池并非监督器的单个子进程，因此对于进程池行而言，如实的表示就是未追踪该项。如果显示 `0`，会使“从未重启”和“未计数”看起来毫无区别。

`UPTIME` 显示的是该行所打印 PID 对应进程的运行时长——而非整个应用的运行时长。如果某个应用已运行一周，但其下的某个子进程在一小时前重启过，该子行显示的将是 1 小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与 Console **System** 相同的有界采集器。指定名称的节点会通过经过认证的网格进行查询。JSON 输出包含目标节点、采集耗时、完整性状态以及完整快照。可检查 `snapshot.unanswered` 来排查单个采集器的失败情况。退出码 1 表示读数不可用、已过期、不完整，或者主机时钟超前过多。此时 JSON 中仍会包含所有成功采集的指标。

堆栈启动同样会在 JSON 中输出其结果。`outcome: "confirmed"` 要求堆栈处于运行状态、所有报告的应用均在线，且不存在缺失的基础设施或节点。部分响应会包含受影响的资源并设置退出码 1。传输超时会使结果保持未确认状态。在重复发送请求前，请先检查堆栈和部署历史。

## 监控 {#monitoring}

常驻模式使用独立的所有者服务和后端守护服务。关于准备工作、崩溃恢复、系统作用域以及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时跟踪日志。省略 `[app]` 可读取守护进程自身的日志。

| 选项 | 效果 |
| ------ | ------ |
| `-f, --follow` | 流式输出新增日志条目 |
| `-n, --lines <N>` | 显示最近 N 条日志（默认 `50`） |
| `-l, --level <lvl>` | 为 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 设置最低严重级别。使用 `unknown` 或应用自定义级别时将进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退至此方式） |
| `--node <name-or-id>` | 从一个已注册的远程节点读取复制的日志记录；绝不会回退到本地文件 |

在生产环境诊断中，请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与 Console 相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。针对本机执行时请省略 `--node`。JSON 输出会记录日志来源与节点；结果为空并不代表未发生过请求。

### `omnitron monit` {#omnitron-monit}

实时 TUI 仪表盘——在终端界面中实时展示每个进程的 CPU / RSS / 重启次数。按 `q` 退出。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成的综合健康报告。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU / 内存 / 延迟 / RPC 计数器的快照。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用报告的健康状态、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应不能覆盖失败的应用检查。若不指定应用名称，则包含所有本地应用及已声明的堆栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级（degraded）或不健康（unhealthy）状态时，人类可读模式和 JSON 模式都会以状态码 1 退出；JSON 输出会保留各个检查项及其原因。

### `omnitron discover` {#omnitron-discover}

扫描已知主机上的 Docker + SSH，查找尚未纳入注册表的 Omnitron 托管进程。在迁入现有集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整运行中的引导（bootstrap）应用中某个已声明进程池的大小。进程名称为必填项；经典应用和单例进程无法调整大小。数量必须为正安全整数。固定进程池接受从 1 到其配置的 `maxInstances` 之间的值（未配置最大值时则为声明的大小）。自动扩缩进程池保留其声明的初始大小作为最小值，并使用其配置的最大值；若未配置最大值，则使用初始大小的四倍。

该操作仅在重启前变更运行时的成员数量。它不会改写应用配置；重启后会恢复为声明的大小，且自动扩缩容仍保持启用。结果会报告所选进程池的实际观测数量。对于智能体，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请在重试前先检查该进程池的状态。

所有者必须通告支持 `processPoolResize@1`。较旧的所有者会拒绝该请求且不会变更应用。仅更新后端并不会为正在运行的所有者添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行一次全面检查，报告发现的问题以及定位这些问题的证据和修复命令。

它直接读取数据库而非通过守护进程读取，因为即使守护进程的模式（schema）丢失，它依然能正常响应 RPC 请求。

**检查范围。** 每条检查结果的 `id` 都以其所属领域开头，因此下表与输出所使用的列表完全一致：

| 领域 | 检查内容 |
| ---- | ---------------- |
| `daemon` | 是否响应、响应速度、近期是否重启过、是否正在聚合指标 |
| `app` | 托管应用及其子进程，以及它们声明的端口与实际响应端口的比对 |
| `disk` | 实例文件系统的可用空间以及 Linux RAID 或 NVMe 健康状态。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其健康状态、已发布端口以及与栈脱离的容器 |
| `db` | 可达性、守护进程所需的表、待执行的迁移，以及出现膨胀而非仅仅体积较大的表 |
| `build` | 源码新于构建产物、从未构建的源码，以及守护进程版本早于当前正在运行的构建版本 |
| `webapp` | 控制台是否正在提供服务，以及其代理是否能连通守护进程 |
| `logs` | 某条消息主导当日错误；重复日志占主导但并非单条消息所致；日志行被重复存储；某项操作被无限制地重试 |
| `alerts` | 已启用但表达式永远不会触发的告警规则 |
| `metrics` | 是否有任何 CPU 或内存读数上报 |
| `project` | 每个已注册项目的配置，直接从文件读取而非从守护进程获取 |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机之外访问 |
| `doctor` | 自身执行失败的检查项，确保任何检查盲区都不会被静默忽略 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读的输出（见下文） |

当任一检查结果的严重级别为 `error` 时，退出码为 `1`，因此可用作 CI 门禁。

**“未发现问题”意味着什么。** 无法运行的检查项会与已运行且未发现问题的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

数据库不可达会导致五项检查无法执行，守护进程无响应则会导致七项检查无法执行。如果没有该部分内容，静默遗漏与干净无误的检查结果在输出上将完全一致，从而把运维人员引向截然相反的方向。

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

`ok` 表示“未发现任何问题”；`complete` 表示“所有项目均已检查”。仅读取 `ok` 的门禁无法区分健康的安装环境与未经检查的安装环境。

检查结果带有稳定的 `id`——如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会列出其检查本应报告的 ID，或在某项检查报告多个结果时以 `prefix.*` 表示。

`project.config-unloadable` 值得提前了解：守护进程在遇到无法加载的配置时会拒绝启动，而不是以空应用状态启动，因此该结果所反映的正是你在该项目目录中运行 `omnitron up` 失败时会看到的报错。该检查直接读取文件而非询问守护进程，因为守护进程持有的可能是数小时前加载的配置，无法感知文件此后是否已被修改。

### `omnitron inspect <app>` {#omnitron-inspect-app}

针对应用的深度诊断——包括暴露的服务、内存占用分布以及待处理的请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖图，而非内存/服务信息 |
| `--format <mermaid|dot|json>` | 依赖图格式（默认为 `mermaid`） |
| `--focus <token>` | 将依赖图限定为单个令牌及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包方向（默认为 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在托管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

当参数看起来像 JSON 时按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（在合并项目 / 栈 / 单应用覆盖配置之后）。

## 远程守护进程 {#remote-daemons}

对本地和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 取消注册 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias>` | 检查运行中的角色、所属权观测状态以及应用进程 |

## 机群操作 {#fleet-operations}

在所有远程节点（以及本地守护进程）之间聚合。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 整个机群的状态 |
| `omnitron fleet health` | 整个机群的健康状况 |
| `omnitron fleet metrics` | 跨整个机群聚合的指标 |

对于已注册的 Linux 系统，请参阅[交付与切换](./cluster.md#linux-system-delivery)。
关于应用资产，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（主节点选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 已确认的权威主节点、原因、租约新鲜度、纪元（epoch）以及受接收者隔离保护的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份主动释放当前租约 |

集群操作需要在守护进程配置中启用 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过隐藏回显的终端输入或标准输入保存密钥 |
| `omnitron secret set <key> --stdin` | 显式从标准输入读取，用于自动化流程 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键名（隐藏键值） |
| `omnitron secret delete <key>` | 删除密钥 |

守护进程在其 SQLite 状态存储中保存加密信封；此前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程独占密钥库的写入权限。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略密钥值即可在终端中无回显输入，或通过标准输入从安全来源传入。输入上限为 64 KiB；末尾的单个 LF 或 CRLF 会被移除。空输入以及位置参数与 `--stdin` 来源冲突的情况都会被拒绝。位置参数传值目前仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会暴露这些值。`secret get` 会刻意打印密钥值；仅在确实需要该输出时使用。

请在项目配置中保留密钥引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制限制了只有指定应用才能接收该值。切勿将凭据放入源码文件、前端打包产物或命令行参数中。静态加密并不能免除保护密钥库口令、状态备份以及主机账户安全的责任。

远程部署通过 Xec 的 SSH 标准输入通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令行参数中。现有的部署租约仍会对这些操作进行隔离保护。节点配置会以私有文件（0600）的形式物化落地，使应用能够独立于控制器重启；该主机上的管理员可以读取该文件。迁移输出使用通用的诊断脱敏器，但应用自身仍必须避免直接打印密钥值。失败或中断的迁移不会自动重试：在决定是否重新运行之前，请先检查其账本记录。

## 部署 {#deployment}

### 栈部署与回滚 {#stack-deployment-and-rollback}

使用 `omnitron stack start <project> <stack> --release <id>` 部署已构建的发布版本。回退到之前的发布版本同样使用该工作流，并传入经过评审的先前 ID。准入校验、适用的传输检查以及就绪检查依然适用。对于本地栈，请参阅[固定本地栈](./releases.md#pin-a-local-stack)了解准备流程、受控切换和回滚操作。

`omnitron deploy app` 和 `omnitron rollback` 作为保留的拒绝命令存在：它们会以非零状态退出，且不会修改任何应用。它们原先的单应用路径只能重启当前代码，无法安装指定版本或恢复早期构件。对应的 RPC 变更也会在修改数据库或进程之前拒绝执行。在历史记录中接受策略标签并不意味着支持滚动发布、蓝绿部署或金丝雀发布。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

在不发布或启动应用的情况下构建应用构件。如需构建包含源码提交记录、清单和门禁校验的发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

显示正在运行的栈所对应的 Tor 隐藏服务 onion 地址。顶级命令；无标志参数。

## 基础设施 {#infrastructure}

管理根据每个应用的 `omnitronConfig.infrastructure` 置备的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 置备并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项将被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的栈并显示其本地容器或远程逐节点观测状态。[查看资产清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看一个或所有基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互式终端或执行一次 SQL。该命令返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互式终端或在所选数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--dry-run]` | 在独立生态环境中，将所选应用解析为包迁移脚本，并按依赖顺序为每个包运行一次。使用 `--dry-run` 可预览待执行的包。若某脚本失败，序列会中止并指明所属应用。 |
| `omnitron infra reset --yes` | 使用现有数据卷重建所拥有的容器。 |

直接执行基础设施变更操作需要独立安装环境。对于声明了命名栈的项目，请使用项目和栈生命周期来置备或移除容器。已加入的节点需要通过集群生命周期协议获得准入许可。直接容器操作在移除前会验证所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图。 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在未覆盖并发编辑的前提下替换经评审的修订版本 |
| `omnitron pipeline run <id> [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output]` | 检查步骤、尝试次数、状态以及可选的保留输出 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行完成 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据传递，而非源码替换。失败、已取消和被中断的运行会产生非零的状态命令退出码。有关定义、限制和恢复行为，请参阅[Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron backup create [database]` | 备份单个数据库；不传参数时备份本地置备的所有栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的 Onion 身份标识 |
| `omnitron backup full` | 遍历此主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始来源 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（全部数据库）或 `full`（全量任务）配置调度计划 |
| `omnitron backup schedules` | 显示已配置的调度计划、最近一次执行结果和下次运行时间 |
| `omnitron backup unschedule <target>` | 移除调度计划 |

要将某个本地数据库从周期性的 `all` 或 `full` 任务中排除，请在拥有该调度计划的守护进程上配置[计划任务数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每次任务的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

资源备份需显式指定项目和栈。即使应用写入端已停止，保留的基础设施仍可寻址。守护进程会校验容器归属并使用其不可变 ID。归档索引会记录项目、栈和存储桶；当原始来源不可用时，恢复操作会直接拒绝，而不会改选其他栈。没有来源元数据的旧版归档要求本地恰好存在一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复操作需要管理员权限。CLI 与 Console 客户端共用 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 任务会独立报告每个目标的状态，包括未声明的存储桶清单及失败情况。它涵盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈中声明的 `buckets`。显式产物捕获可以指定同一已置备服务上的其他存储桶。

对象内容通过受控并发的共享备份流水线进行流式传输。每次操作都拥有独立的私有凭据目录；凭据不会出现在主机命令参数中。快照仅在传输完成并通过归档校验后才会发布。如果复制期间清单发生变化、出现不支持的对象名称，或在可移植文件系统上发生名称冲突，都会明确报错失败。

这些对象归档仅保留当前字节内容，不包含 S3 版本历史、策略、对象元数据或标签。全量任务不是跨服务的原子快照。需要应用层一致性时，请先暂停写入端（静默写入）。恢复操作会覆盖已归档的键，保持其他键不变，并要求目标存储桶已存在。如果恢复过程被中断，请先协调检查目标位置，再恢复写入端运行。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一的截止时间。每次数据库转储或恢复的默认传输预算时间为 30 分钟。可在各个守护进程上进行配置，详见[数据库备份策略](./configuration.md#database-backup-policy)。目标文件以独占方式创建，绝不会覆盖已有文件。在确认发布成功之前，文件内容及其所在目录都会执行同步刷盘。如果无法确认发布或索引是否完成，完整的目标文件会被保留，且错误信息会指明该文件名及不确定状态。重复执行操作前，请先检查该路径和备份索引。

历史 `.meta.json` 记录仅在 SQLite 索引持久化确认了相同的标识和元数据后才会被移除。如果发生数据库错误、记录冲突或文件删除失败，源文件将被保留以便后续重试。此机制用于保护索引一致性，但并不验证归档本身是否能够成功恢复其应用数据。

请求失败、部分捕获以及空捕获任务均会返回非零的 CLI 退出状态码。恢复操作和调度计划变更都需要明确的正向确认。读取命令能够区分诊断数据缺失与索引为空的情况，且在没有任何备份或调度计划时仍会显示未覆盖的栈。此前失败过的计划任务即使在状态查询本身成功的情况下，仍会以警告形式保留显示。

`omnitron backup schedules` 会在调度计划及其最近执行结果旁报告当前生效的数据库传输预算时间；`--json` 会返回相同的诊断数据。超出预算时间即视为操作失败，绝不会算作成功的部分备份。PostgreSQL 恢复操作会忽略个人 `psql` 启动文件，并在遇到第一条 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已经应用到目标库的语句：恢复过程并不是单一事务。请保持写入端处于停止状态，并在检查目标库后再决定是重新恢复还是采用其他方式恢复。

本地 Docker 客户端退出并不代表容器内的命令已停止执行。流水线会报告未解决的清理状态，而不会擅自声称进程已终止。数据库传输预算适用于该守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档则有各自独立的限制。目前尚未实现按单个数据库覆盖配置，以及经过验证的容器内 exec 进程终止机制。

### 检查并协调单次操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们与控制器使用相同的操作凭据（receipt），不存在单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 用于列出尚未完成的备份和恢复尝试。传入完整 UUID 时，可读取该次尝试的详细信息，包括其终止历史。检查操作为只读操作。取消和协调操作需要管理员权限，并且必须提供所检查到的精确修订版本号（revision）。使用过时的修订版本号会直接失败，而不会自动获取新版本号并重试该操作。

`reconcile` 仅观察同一次执行，绝不会重复执行转储或恢复。`cancel` 会请求所属执行方停止该次尝试，并等待有限时间的确认。一次成功的协调可能会返回**失败（failed）**的备份状态：这表示已确认其执行停止，并不代表已生成归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整凭据。未经审查的尝试会保留其资源占用声明。当容器创建未获确认时，这两个命令都不会将不完整的归档提升为有效归档，也不会凭空编造容器 ID。

在包含 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取后续操作前请先查看其 `state`：`failed` 凭据确认执行已结束；`unknown` 凭据则表示已过截止时间且执行状态仍需协调。操作 UUID 会将该凭据与守护进程诊断信息（包含传输阶段和归档字节数）关联起来。在较早的构建版本中，若凭据仅报告 `BACKUP_FAILED`，请查阅对应的计划任务或守护进程错误日志。

### 审查未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 允许发起新的备份，同时无需断定旧备份已成功、失败或已停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始凭据中记录已认证的操作者、原因、时间戳以及已审查的修订版本号。其状态仍保持为 `unknown`，不存在完成证据或经认证的归档。现有归档和未处理的暂存文件保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以接管该数据库的备份占用声明，但在原生协调确认旧执行已停止或不存在之前，针对该资源的恢复及其他影响操作仍会被阻塞。当控制器仍持有该次尝试的所有权或正在准备运行时交接时，会拒绝执行审查。`backup operations` 会继续显示已审查的未知状态尝试。

退出状态码为零仅确认审查记录已提交。如果响应过程中断，请检查原始凭据，而不要使用更新的修订版本号重复提交同一决定。取消和协调操作仍保留各自的结果检查机制。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求所有受管服务都已通过正常生命周期停止、记录的所属方已干净关闭并具备原生进程退出证据，且所选运行时支持备份审查。该命令本身**不会**停止服务。采用此路径前请提前准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦审查记录落盘，运行时选择、后端替换和恢复流程都会拒绝无法保留其历史记录及恢复限制的控制器。即使应用发布版本或执行持有方回退到之前的版本，回滚也必须保留兼容的后端。这是一项准入决策，而不是对缺失执行凭据的修复。

调度计划在守护进程重启后依然保留；在守护进程停机期间不会运行。正在进行的捕获、恢复以及计划内保留清理操作会阻塞后端交接。准备阶段会暂停调度准入，而中止的交接会重新启用已持久化的调度计划。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离防护。归档移除是异步执行的，因此大文件删除不会阻塞 RPC 或心跳。同一归档的恢复和删除操作会串行化执行，而彼此独立的归档之间互不影响。仅当文件及其索引条目均被移除后，删除操作才会返回确认。若删除失败，请在重试前检查报告的 ID：此时文件可能已被移除，而索引中仍保留着未完成的清理状态。列表查询绝不会隐式完成此类删除。

## Kubernetes {#kubernetes}

| 命令 | 效果 |
| ---- | ---- |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册用于集群编排与远程部署的物理机 / 虚拟机。与 `remote daemons` 不同——节点是可能运行也可能未运行守护进程的 SSH 目标主机。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron node list`（别名 `ls`） | 列出已注册的节点及最近一次观测到的连通性。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（见下方参数） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（省略时检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证的指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从一个已注册的 worker 入队并验证一次[标记的测试告警事件](./observability.md#alert-drill)。需要管理员权限。 |

使用 `omnitron --json node list` 进行集群自动化。每个节点都包含其完整 ID、端点、运行时、标签以及最近的状态。状态为 null 表示控制器尚未获取到观测结果。该命令同样适用于旧版控制器。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。读取或编辑带有内联密钥的节点时，会显示 **保留已存储的密钥（Keep stored key）**。更改节点的主机、端口或 SSH 账号时，需要显式选择凭据。现有的内联密钥会在启动期间迁移到保险库（vault）中。如果保险库不可用，系统会保留原始凭据以便恢复，且控制器会报告存在待迁移项。

除非提供 `--restore`，否则 `node reconcile` 仅执行只读操作。它会使用原始时间戳、指标值和规范化标签，将保留的源端采样与 PostgreSQL 进行比对。匹配的采样会被复用；缺失的采样会通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才接受凭证。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，可接受 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源端行以及一个 `continuation` 对象。使用 `--after`、`--through` 和 `--epoch` 分别续传其中的 `after`、`through` 和 `epoch`。确认失败后，使用相同的游标重试即可。重复执行已完成的修复不会产生新的采样。

源端必须支持对账协议。没有未验证条目的旧版节点会作为空操作（no-op）响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经过评审的维护 worker；该命令不会静默执行 SSH 代码。参见[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 参数 {#omnitron-node-add-flags}

| 参数 | 必填 | 默认值 |
| ---- | ---- | ------- |
| `--name <name>` | 是 | — |
| `--host <host>` | 是 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key`（或 `password`） |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 隐藏终端提示，或从管道读取 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

使用 `--ssh-secret-stdin` 时，交互式终端会显示遮罩提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不修改节点。通过管道读取时会一直读到 EOF；末尾的一个 LF/CRLF 会被移除，同时保留空格。输入上限为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式更改，否则传入的密钥归属于节点当前注册的认证方式。因此，已使用密钥认证的节点无需重复指定 `--ssh-auth key` 即可接收密钥口令。

## Webapp（Console 界面） {#webapp-console-ui}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自动启动；`-f, --force` 会显式替换该实例所拥有的容器 |
| `omnitron webapp stop` | 停止该实例的 Console 并禁用自动启动 |
| `omnitron webapp status` | 读取容器状态和已发布的访问地址 |
| `omnitron webapp open` | 打开 Console，必要时临时启动而不改变自动启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的 Console 生命周期管理。`start` 使用当前提供服务的守护进程的本地管理员套接字及其配置的端口和发布策略。`status` 和 `stop` 独立检查 Docker，因此后端故障不会妨碍停止其 Console。如果存在正在进行的已评审运行时更新，则会锁定 Console 变更，直到其回执到达终态。这些本地生命周期操作使用原生 macOS/Linux 文件锁。

所有五个命令均支持全局 `--json` 参数。`build` 输出包含 `distPath` 和 `durationMs`，且会捕获构建器子进程的输出。`start` 会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；`stop` 会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。`open` 会等待系统浏览器启动器，并报告 `browserOpened` 以及是否先行启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败且可能已产生部分变更）以及 `"applied"`（Console 操作已完成，但后续步骤失败，例如打开系统浏览器失败）。`"applied"` 结果不会触发回滚。重试前请先检查 `omnitron --json webapp status`。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron kb mcp` | 启动供 AI 助手使用的 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 查看知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 对知识库执行测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 常规失败（RPC 错误、配置错误等） |
| `2`  | 守护进程不可达 |
| `3`  | 授权失败 |

结合 `--json` 输出，这足以驱动任何 CI 或智能体流水线。

## 使用技巧 {#tips}

- **`omnitron --json status | jq ...`** —— 通过管道传给 jq，实现任意可脚本化检查。
- **`omnitron logs my-app -f --grep error`** —— 针对高频关键字缩窄实时日志跟踪范围。
- **`omnitron exec my-app users findById '"u_42"'`** —— 注意参数需要用引号包裹为 JSON 字符串。
- **在执行 `up` 之前先运行 `omnitron status`** —— 检查当前已在运行的内容，避免意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** —— 切勿解析带样式的终端输出，它并不稳定。

## 版本发布 {#releases}

`omnitron release` 会从项目提交与运行时提交构建并验证产物。关于构建、证明（attestation）、产物库传输与保留策略命令，请参见[版本发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可在最近一次记录的部署旁查看当前的栈状态、节点可达性以及应用数量。`--json` 携带相同的证据。退出码 `2` 表示结果不完整，包括未上报当前发布标识的情况；切勿将其视为“未部署任何版本”。`release list` 和 `show` 描述的是控制器产物与审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个栈保留的归档、引导程序以及上报的框架构建执行显式的只读检查。它不会重启应用或更改其启动证据。归档的 SHA-256 与字节数用于标识每个匹配的目录版本；发生的修改、歧义匹配以及不可用的节点后端都会保持可见。JSON 输出将这些结果保留在 `installed` 中，与已验证的启动回执和审计历史分开。匹配的引导程序仅属于部分检查，不能证明所有已安装或已加载的代码都一致。该操作对只读访客（viewer）开放，并受节点、归档和时间限制约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程栈上运行项目的账号工具。`--username` 会创建一个账号并将其生成的密码存入保险库；`--show` 和 `--census` 用于查看与普查。`--remove` 需要指定账号 ID。具体角色模型和工具实现由项目提供。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置一个有期限的维护锁；`off` 释放该锁。 |
| `omnitron remote restart <alias> <app>` | 重启已注册远程守护进程上的指定应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账号下接纳封装好的 Linux 构建。完全相同的导入会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本与摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并启动准入验证（qualification）。`--stage` 会分发匹配的目录构建。`--apply` 会在所有节点通过准入验证后提交计划。`--wait` 会持续跟踪准入验证或激活过程。使用 `--request-id <uuid>` 可实现幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动已评审的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划及每台服务器的结果。使用 `--wait` 持续跟踪。 |
| `omnitron fleet rollout reconcile <id>` | 根据当前节点证据核对不确定的结果。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。工作树存在未提交更改时需要使用 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成保险库密钥但不打印其值。`--bytes` 支持 16–1024，默认为 32；`--encoding` 支持 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在保险库键之间复制值，且不打印其内容。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成成对的 RPC 密码和 bitcoind 认证值。需要 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不修改目标的前提下检查远程主机服务。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。会拒绝读取凭据配置键。 |
| `omnitron audit` | 按最新优先顺序列出控制面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 翻页；切勿同时使用两个游标选项。`--limit` 支持 1–500，默认为 50。 |

账号清理模式归属于项目自身的工具：`--leftovers` 执行残留普查，`--leftovers rehearse` 在可回滚的事务中预演移除操作，而 `--leftovers apply` 请求提交实际的移除操作。执行清理前，请先检查普查结果和项目策略。

集群计划回执会暴露每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示其 ID、修订版本和资源。已完成的归档仍会保留可用。已结束的尝试无需取消；发生变更或新启动的活动尝试需要重新评审。自动回滚无权取消在规划之后启动的备份。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据其回执恢复捆绑包激活。请使用相应操作生成的回执；恢复并非发布新版本，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机拥有的入口（ingress）。`status` 读取已配置和观测到的代次（generation）；`recover` 恢复中断的发布操作。清单驱动的操作使用期望代次进行先比较后交换（compare-and-swap）检查，因此过期的计划不会覆盖更新的所有者状态。请查阅 `omnitron infra ingress --help` 以了解可用操作，并提供属于目标主机和所有者的 JSON 清单。

对于受控维护窗口，请保留所有者的域名、TLS 和预留端口，并为每条路由的 location 使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前进行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者保留其路由。保留上一代次和维护所有者修订版本，以供 `infra ingress restore` 使用。仅在私有就绪检查通过后再开放流量。恢复入口仅更改路由，而不影响应用进程或数据。维护状态会在守护进程重启后持续存在，直到显式执行发布或恢复操作。

## 控制台访问与交互式 SSH {#console-access-and-interactive-ssh}

`omnitron access` 和 `omnitron terminal` 使用与控制台相同的服务和策略。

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

有关密码输入、账号分页以及原子角色变更的信息，请参阅[控制台访问](./access.md)。有关独立验证的主机指纹固定、会话归属权和 `Ctrl+]` 断开连接的信息，请参阅[SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对已审阅的注册请求进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名注册文件。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自运行中守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账号目录，带延续游标 |
| `omnitron access create` | 创建账号，从隐藏提示或标准输入读取密码 |
| `omnitron access role` | 先比较后交换的角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账号的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动交互式 Shell |
| `omnitron terminal list` | 列出当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭已拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共享经过审计的控制台文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择归档文件或还原文件夹；`archive-formats --node <source> --to-node <destination>` 可探测该节点对。有关标志、示例、所有权、限制和恢复的信息，请参阅[文件工作区](./files.md)。

栈停止/状态 JSON 包含一个带有逐节点确认信息的持久化 `stopOperation`。丢失的回复视为未确认，在每个必需节点确认停止之前，CLI 将以失败状态退出。有关重试、现有分配绑定以及升级先决条件的信息，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的功能说明
- [守护进程](./daemon.md) — `up` / `down` 的实际行为
- [服务参考](./services-reference.md) — 每个 CLI 命令所指向的 RPC 接口
- [控制台](./console.md) — 对应的 GUI 界面
