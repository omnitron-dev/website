---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、查看审核授权的内容，并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单个二进制可执行文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；即使没有正在运行的守护进程，也可以运行应用迁移。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页遵循 [API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布包中更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 你想了解什么 | 查看位置 |
| --- | --- |
| 是哪份代码发出的请求？ | 即使对于远程请求，CLI 版本也属于运行该命令的机器。 |
| 整个节点是否都已更新？ | 对比每个 backend、owner 和 guardian 行中的软件包和 Git 提交。后端交接可能会使其他角色仍停留在较早的构建版本上。 |
| 观测结果是否是最新的？ | 在解读进程状态之前，先检查 **Owner RPC**、观测结果的时效（age）以及 owner 纪元（epoch）。 |
| 为什么正在运行的应用没有 PID？ | 一个组可以包含多个进程。展宽终端并查看缩进的进程行，以获取它们的名称、状态和 PID。短横线表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 确认健康状态和发布版本。在线进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本或子进程信息。请将 `not reported` 视为缺失证据。对于自动化场景，请请求 `omnitron --json remote status edge` 并检查返回的角色和应用代次（generation）。

## 检查单个栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令，所填名称会保留在你的浏览器本地。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取一个快照，然后等待同一组进程连续出现两次健康观测结果。请将 `reports` 和 `dev` 替换为你的项目和栈。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能会有替换进程上线。CLI 会检查每个进程的代次、PID 和重启次数，以及发布版本、启动和基础设施证据。一旦身份发生变更，就会重新开始一对观测。超时不会对栈做任何改动。

如果缺少先决条件，请先[检查计划变更](#stack-management)，再决定是否启动。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行对比。你也可以[在 Console 中检查同一作用域](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量                           | 作用                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 机器可读的 JSON 输出；抑制加载动画和样式               |
| `--version`                               | 打印 CLI 版本                                          |
| `--help`                                  | 查看各命令的帮助信息                                   |

支持 `--json` 的命令会在 stdout 上返回一个 `{ "ok": true, "data": ... }` 结果；错误则在 stderr 上返回 `{ "ok": false, "error": ... }`。机器输出是一项显式操作契约。不支持该标志的命令会在**加载或执行其操作之前**拒绝该标志，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 和 `outcome: "not-started"` 退出；它们不会先执行操作然后再报错不支持输出格式。这也适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

如果已声明支持 JSON 的命令在返回时没有产生结果，则会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：请在重试前检查状态。有限输出命令会在退出前校验其输出并排空 stdout 和 stderr，因此通过管道传递给其他进程时，大型日志导出也能保持完整。请同时检查 JSON 结果和退出状态。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ----- | -------- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **后端安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **控制器构建** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **拓扑** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **应用生命周期** | `start`, `stop`, `restart`, `reload` |
| **信息查询** | `list`（别名 `ls`）, `status`, `config`, `init` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **扩缩容** | `scale` |
| **诊断** | `doctor`, `inspect`, `exec`, `env` |
| **数据库模式** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **机群** | `fleet status`, `fleet health`, `fleet metrics`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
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

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式捕获引导依赖声明并将其存入私有 SQLite。该命令需要管理员权限，使用有界的独立读取进程，并在保留上次成功元数据的同时返回单个应用的失败信息。图读取操作仍对查看者开放。请在应用或依赖项重新构建后执行刷新；使用 `project topology` 或 `topology show` 检查源码/捕获时间和覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 读取独立拥有的本地栈中已准备候选版本的声明。管理员可以在上一个发布版本运行期间捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 读取已配置、期望以及观测到的放置状态。`export` 写入可移植的 JSON；`draft <project> <stack> <file>` 保存受修订版本保护的草稿；`plan` 对其进行校验；`apply <project> <stack> <plan-id>` 接受该目标。接受操作不会更改可执行配置，也不会运行迁移。请参阅[拓扑审核、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置；`--daemon` 显式选择守护进程数据库。`up --dry-run` 用于预览，`up --to NAME` 选择前缀，`down --steps N` 回滚后缀。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立安装。对于集群控制器的模式变更，请使用经过审核的后端模式工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行（resident execution）。`backend upgrade <sealed-dist> --check` 用于校验候选制品和回滚制品。在不带 `--check` 时，它仅替换常驻模式的后端。`backend abort <checkpoint>` 会在旧后端退役前取消准备；`backend recover <checkpoint>` 会拒绝抢占无关的运行中后端，并在启动选择发布中断时协调已验证的后继版本。当公共后端 API 不可用时，传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）可对中断的激活进行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。对于托管的 macOS 用户安装，如果其恢复的已准备源发布了就绪证书并随后在 `unconfirmed` 挂起状态下退出，请运行 `omnitron --json backend recover --certified-source --check` 检查已认证记录，并运行 `omnitron --json backend recover --certified-source --review <sha256>` 授权同版本继续执行，且不要将其与检查点参数或其他恢复标志组合使用。同时传入 `--review` 和位置检查点参数会被拒绝，从而避免检查操作意外触发恢复执行。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到持久存储中而不激活。`omnitron backend installation --json` 用于报告其启动选择及未完成的激活。`omnitron backend select <sha256>` 仅在后端和执行所有者均已停止时选择已安装的发行版。正在运行的安装应使用 `backend upgrade`；它会在就绪后提交该选择并保留回滚。稳定的启动器路径为 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随所选的 CLI，同时保留独立的管理引导程序用于恢复。如果之前的更新使启动器停留在旧版本，请使用当前 CLI 运行 `omnitron backend launcher --json`。该命令会验证所选的已安装运行时，并在安装锁下原子化刷新启动器。它不会选择其他后端，也不会重启服务或应用程序，且会拒绝未完成的激活。常规的帮助和版本调用会读取私有选择记录，而无需重复完整的后端制品准入校验；但后端启动和过渡仍会验证完整的封装运行时。

在调度所有者重启之前，请先安装候选版本，然后使用其 CLI 对该实例执行检查。

```sh
omnitron --json backend select <installed-sha256> --check
```

结果会指明当前发行版、拟议发行版以及迁移范围。您可以在应用程序在线时运行此检查。执行选择操作时，会在后端和所有者停止后于安装锁下重复这些检查。禁用了集群协调的独立受管工作节点会对比两个发行版中完整的 SQLite 迁移注册表。控制器、已注册工作节点以及没有经证实的托管角色的安装会同时对比两个注册表。工作节点迁移发生变更时，需要单独执行数据过渡。冷选择检查通过并不代表与实时所有者兼容；请使用 `backend upgrade --check` 进行该项判定。

热后端审查要求控制器和守护服务（guardian）均启用 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告经审查的控制器、配置摘要以及精确的备份尝试。应用升级时，只能通过各自的日志修订号取消这些归属的尝试。候选版本在旧后端退役前仍会验证冻结的检查点；审查不会发布恢复证书。未知结果和新的备份尝试会阻塞过渡。独立的升级会在该命令中重新进行一次准入校验；单独执行的 `--check` 仅用于检查，而非持久化批准。Fleet 和 local-sync 计划会在跨调用期间保留其经审查的授权。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime>` 会记录一份私有过渡计划。`omnitron backend guardian apply <plan>` 会在保留执行所有者和应用程序进程的同时应用或恢复该计划。现有的后端发行版会在更新后的守护服务下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过明确审查的兼容新增项保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁下应用或恢复该计划。回滚后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将相同的已应用扩展绑定到修正后的候选版本，同时检查原始运行时和精确的数据库历史记录。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 要求在其两个封装发行版之间进行升级或回滚时使用该精确的已应用计划。旧版桥接、已变更的定义、外部数据库以及本地节点模式过渡均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在主数据库扩展已应用之后进行冷选择。它会检查私有已发布回执、原始封装发行版、实际数据库以及完整的迁移历史。后续的候选版本必须具有与计划目标完全相同的主迁移树和节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际执行选择仍要求后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审查，并在仍有其他操作未解决时拒绝执行。

请使用候选版本的 CLI 运行 `backend upgrade --check`。它会在排空（drain）或委派之前检查所有者声明的生命周期契约；若所有者不兼容，则需要进行计划内的所有者过渡。当后端上报相关信息时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 在执行所有者崩溃后恢复 {#recover-after-an-execution-owner-crash}

所有者的异常退出可能会使应用程序进程继续存活。新的所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一次引导中的异常退出回执。在停止存续的应用程序之前，请保留崩溃证据并准备针对节点的排空与回滚计划。

在搭配 launchd 的 macOS 或搭配 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封装一份私有恢复计划。请以逗号分隔的列表形式提供所有记录在案的崩溃前应用程序、工作进程及后代进程的 PID（包括非 Node 进程）。该计划会绑定进程生命周期、主机引导记录、已配置的服务、控制器日志以及异常所有者回执。Linux 还会记录已配置的 cgroup；macOS 则会记录 launchd 域、原生引导会话、观测到的后代进程及其保留的进程组。该命令仅写入私有的计划/封装记录；它不会打开 SQLite、停止服务或向应用程序发送信号。已变更或未封装的旧版计划需要重新准备。

在经过单独批准的排空操作之后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧的所有者身份均已终止、两个已配置的服务均已停止、观测到的所有权组为空、所有记录的生命周期均已结束，且内核中不存在执行套接字。未知或不完整的观测结果，以及发生变更的配置、日志、引导会话或计划都会拒绝恢复。仅可移除已证实过期的所有者套接字。原始的异常退出回执会被归档，绝不会被修改为声称正常关闭。

在 macOS 上，此项证明涵盖提供的进程身份、观测到的后代进程以及保留的进程组。普通的 launchd 用户没有与 cgroup 等效的隔离机制：从未在该群组中记录、且已脱离并重新挂靠父进程的进程无法被可靠发现。请包含独立记录的后代进程并对排空过程进行审计；不要将空的进程名搜索结果视为证据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导隔离边界使用 `kern.bootsessionuuid`，并与进程生命周期检查共享该标识。在同一内核持续运行期间，旧有的 `kern.boottime` 文本可能会发生漂移；时间戳的变化绝不代表系统已重启。即使文本有所不同，脏旧回执（dirty legacy receipt）也需要进行显式协调。新计划会绑定当前的 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新准备。真正干净的旧回执仍符合正常启动条件。当旧版或格式错误的日志写入器身份对应的 PID 仍存活时，其状态将保持未确认；诊断信息会说明该不确定性，且仅在原生层面确认进程终止后才会继续恢复。

兼容的替代所有者会在启动应用程序之前，在内核锁的保护下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用原生的 `lockf`。在辅助程序退出后，Node 会保留已锁定的文件描述符；进程终止时会自动释放该描述符，而无需删除锁文件或信任过期的 PID。持久化的消费记录还可以在最终确认发布失败时防止重放。这些私有记录用于防范意外的竞态条件和中断的恢复；它们并非针对具有相同文件系统 UID 的其他进程的防伪证明。

启动失败后需要重新准备计划并获取新的原生证据。不含此恢复契约的旧版运行时，只有在替代版本完成一次真正干净的关闭之后才能恢复。在再次发生所有者崩溃后，不要承诺无条件回滚到旧版二进制文件。目前尚未实现孤儿进程的自动接管。

请参阅[要求、首次过渡与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生构建产物验证。`omnitron runtime update` 负责本地监管、Console 和已记录堆栈的受审过渡。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下验证已封装的文件、链接、可执行权限位和主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装经过验证的候选版本，并记录当前安装、堆栈选择、基础设施和恢复计划 |
| `omnitron runtime update apply <digest>` | 复核并一次性应用该精确的 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要时还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 接受已完全观测到正在提供服务的候选版本，而不停止、启动或重放任何操作 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入，或在进程切换后恢复并检查先前的安装 |

要在本地更新期间查看进度，请运行 `omnitron runtime update status`。即使守护进程已停止或候选版本不可用，代理也可以使用 `omnitron --json runtime update status --journal` 读取回执。`receipt.phaseEnteredAt` 记录了更新器首次进入每个阶段的时间。如需获取经过验证的可执行文件路径，请请求 `omnitron --json runtime update status <digest>`。

在干净的 Omnitron 检出目录中运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用更新前，请检查返回的作用域、就绪条件和恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行过渡，并可能重启列出的应用。响应中断后请检查 `pnpm exec xec update local-sync --status`；切勿重复不确定的操作。如果候选版本已提供受审状态的服务，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。恢复操作使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须为当前用户私有。对于相同的提交和原生 Node 生成器，Xec 会复用经过验证的运行时；检出内容变更后需要重新准备。在开发检出目录中，它还会发现对应精确提交、平台、架构和 Node 版本的已完成本地发布构建。字节会在使用前于本地完成验证，无需再次构建、复制归档或向 CI 发起请求。所选产物无效时验证将直接失败，而不会静默回退到其他构建。准备阶段不会激活运行时。

**从 Omnitron 0.4.13 起：**主机准备会保留已验证目标的进程本地文件系统证明。复用时会检查每个条目的标识、权限、所有权和变更时间，而无需重新读取相同内容。文件、链接或清单发生变更会使该证明失效；恢复旧字节也无法使其重新生效。新进程或独立副本会独立进行验证。序列化的路径和 SHA-256 绝不构成跳过验证的授权。

打包阶段最多同时复制四个独立的包。安装阶段最多同时刷盘 16 个常规文件，然后在其子项完成后再刷新目录。每个阶段都会等待已接纳的 I/O 完成后再返回失败，并且安装仅在验证和持久化成功后才会发布。这些上限在不改变备份、实时状态或回滚准入的前提下减少了串行工作量。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage` 会在安装完已封装的运行时后立即返回安装回执。`local-sync` 会返回已准备的计划供审查。临时构建目录由一个单独的进程负责回收。检查清理情况时请保持使用相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其上次移除尝试及任何错误。中断后运行 `pnpm exec xec update local-cleanup` 即可恢复清理。工作进程在移除前会检查目录标识和构建锁。在整个清理过程中，已安装的运行时和更新回执仍保持可用。

准备阶段对正在运行的工作而言是只读的。其计划中会明确列出应用更新时可能会取消的本地所有备份尝试。还原操作、未知结果以及未确认本地所有权的操作仍会阻塞准入；它们绝不会被视为成功取消。

在最终验证完成前，已准备应用的健康状态始终作为验收基线。在执行 `apply` 时，若健康状态变差，会在准入或进程变更前被拒绝；已审查的计划不会被替换为更弱的基线。仅健康状态改善会保留原摘要。其他变更（包括应用代数、配置、角色和基础设施）仍需执行现有检查。这并不会使工作进程轮换与先前的计划兼容。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留其完整的完整性摘要。比较其重启意图时仅排除项目 `loadedAt` 时间戳，因此重新加载完全相同的定义不会使计划失效。配置、启动顺序、环境、发布选择以及所有者/清单标识仍保持绑定。

最终验收会在统一的 15 分钟截止期限内观测角色、应用、健康状态、源码监听、保留的启动定义、Console 以及原生容器。明确处于挂起状态的启动或就绪观测可以在该预算时间内完成稳定。意图变更或外部所有权会立即被拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选版本。请检查回执并协调完整的服务状态，或请求恢复；这两种操作都不会重复执行不确定的启动。

使用 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的预算时间。当子系统提供了挂起观测时，`details.lastObservation` 会标识其阶段、原因及任何已报告的 PID。离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可标识挂起的 Console 发布。`applications` 观测可指明正在等待新进程代的应用。

应用已审查的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和完成的时间。一旦旧 Console 释放其地址，控制器就会启动该同一容器并通过 HTTP 读取其构建戳。丢失的 Docker 响应会根据已记录的 ID 进行核对协调。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在完成停止服务时，其原始 nginx 容器仍占用着 Console 名称和端口。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用启动。相同的错误也可能在此构建上阻塞恢复。在安排运维人员协助恢复之前，请检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供的构建。在服务身份确立之前，请保留现有容器及其配置。

使用 `d1068168` 构建的协调器会在受监管关闭后验证是哪个容器持有公共名称。在启动所选控制器之前，它会通过完整的 Docker ID 释放已审查的前任容器。如果 Docker 丢失了响应，恢复流程会使用相同的淘汰回执来观测该 ID。公共名称处若存在不同的容器，则会阻塞该操作。重新检查已就绪的分配会保留其首次就绪的时间。

在准入阶段，控制器会暂停新备份，并可取消计划中列出的未完成尝试。已完成的尝试只会被观测而不会重放。随后，控制器在停止任何进程前会要求提供新的恢复证书以及未变更的重启意图。出现新的备份尝试或活动修订版本变更时，必须重新进行审查。提供服务的控制器会通过 `runtimeRestartAdmissionProtocol: 1` 宣告此准入契约。

该暂停状态会在后端替换期间保持生效：新控制器在恢复调度和接纳备份副作用之前会读取相同的原生更新回执。在 `accepted`、`rolled-back` 或 `aborted` 持久化后，即使 CLI 响应丢失，已保存的调度也会恢复。在保持暂停期间，单个作用域内的观测器会在一秒后重新检查回执。它绝不会清除未知的备份声明，也不会改写运维人员的调度配置。`omnitron backup schedules` 会报告暂停状态；其 JSON 中的 `admission` 字段包含更新摘要/阶段，或者在证据缺失或无效时包含 `unconfirmed` 原因。

如果准入在关闭前失败，更新会释放其自身的暂停状态并记录 `aborted`；应用会继续运行而无需执行回滚重启。若释放确认丢失，回执中会保留 `draining`。恢复该阶段仅会释放同一计划的准入，而不会停止或还原应用。`omnitron backend status` 会继续报告所有活动和恢复阻塞项。

回滚后端也必须支持受审堆栈启动，除非每个堆栈都已经具备完全匹配的已保存基础设施保留审查记录。安装新的候选版本不会为先前的运行时添加此能力。对于较旧的安装，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的过渡。在该过渡完成审查并激活后，再次准备 `local-sync`。仅限后端的步骤会保留所有者和各个应用；随后的本地计划会涵盖它们的重启，并保留已升级的后端用于所有者回滚。有关其作用域和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程验证器可从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会针对已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数。快照变更会使该证明失效；它并非可持久化用于执行或激活的授权。

## 追踪部署 {#trace-a-deployment}

打开 **Projects → Deployments** 并选择目标栈。将发布 ID 与接收方匹配到你正在跟踪的操作。传输完成仅确认已送达。关闭窗口前，请检查每一代的启动状态和健康状态。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 为所选签发者以及固定的项目和框架提交生成 Pipeline 定义。保存前请先审查其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包括环境变量值。请妥善保管输出结果勿对外公开。使用 `omnitron pipeline status <runId>` 查看某次执行的状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 验证已注册节点上已停止的 PostgreSQL 和 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用该物理验证运行记录。随后 `omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行经过审查的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退发布版、探针提交和 QA 节点的定义。其 QA 步骤会使用固定的验证器和输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该发布版。在停止任何服务前，请先审查其中的阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行。对账会读取回执。仅凭响应丢失本身，无法判断接收方是否已经执行了操作。

- 对于选定的发布版，使用 `omnitron stack confirm-start <project> <stack>` **确认运行中的代次**。请提供原始的 `--release`、`--manifest` 摘要和 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。请将 `--operation`、`--source-node` 和 `--source-host` 与经过审查的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 可预览因前置条件失败而跳过的应用。在提供 `--review` 之前，请先核实拟议列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请使用合格的检查员身份运行 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令是 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测结果并核实主机与重启证据。

`omnitron service recover-installation` 用于审查已失效的安装程序及其租约。仅在已注册实例上注销经过审查的租约。内部步骤 `omnitron fleet retain-bundles` 属于托管工作流的一部分。请将其回执与该次运行记录一并保存。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。自动检测当前工作目录或任意上级目录中的 `omnitron.config.ts`。

| 选项 | 作用 |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动检测） |
| `-f, --foreground` | 在前台运行守护进程，附加到终端或监督器 |
| `--no-infra` | 跳过 Docker 基础设施置备 |
| `--no-watch` | 在整个守护进程范围内禁用文件监听 |
| `--master` | 首次运行：配置为集群中的主节点 |
| `--slave [host:port]` | 首次运行：配置为从节点；可选主节点地址 |
| `--webapp` / `--no-webapp` | 切换是否自动启动控制台 UI |

前台启动会将控制权交还给守护进程生命周期，而不是 CLI 退出处理程序。进程在初始化后会继续提供 RPC 服务；由 Titan 处理其关闭过程。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并直接返回，不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅停止由此独立安装实例拥有的所有受管项目、栈和基础设施容器。支持全局 `--json` 选项；如果关闭失败或无法连接到守护进程，则以非零状态码退出。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具可用性、已配置的构建器容量、活动和排队中的作业，以及对共享存储发布的支持情况。支持 `--json`，便于集成到 CI 或流水线门控中。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建作业，可选限定为某个已注册的 `[project]`。支持 `--json`，供代理或 CI 客户端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建作业，包括其门控条件、进度和最后一次错误。传入 `--follow` 可持续观察阶段转换直至作业完成；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个排队中或正在执行的构建作业，且不会干扰其他项目占用的构建槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与控制台部署对话框相同的只读方法，读取本地或远程栈的部署准入决策。支持 `--json`，并在被拒绝时以非零状态码退出。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：在保留同一所有者与已保留容器的情况下，审查应用重启 |
| `--prepared <digest>` | 重新检查确切的已就绪替换源 |
| `--recovery-release <id>` | 审查经资格认证、可在已迁移模式上执行写入的回退发布版 |
| `--recovery-run <uuid>` | 回退发布版的原生资格认证运行 ID |
| `--recovery-probe <commit>` | 经资格认证的应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查受监督的应用以及针对增量迁移的首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在其套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json`。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。不会执行优雅的应用排空；事后请检查运行中的进程和所有者回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

将平台进程注册到操作系统中。在常驻模式下，所有者保持应用运行，而独立的守护监督器负责监督后端。在耦合模式下，守护进程同时拥有应用进程，因此其故障可能会中断这些应用。操作系统监督与应用监督各自承担独立的职责。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron service install` | 注册操作系统监督；常驻模式要求后端和所有者处于已停止状态 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的所有者/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 与所选守护监督器/后端分开，准备一个已安装的所有者版本 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用 Linux 服务账户发布其经检查的监督记录，并保留前驱记录。 |
| `omnitron service system-pair <action>` | 主机管理员审查、安装或启动专用的 systemd 服务对。安装和启动均需严格通过审查。 |
| `omnitron service uninstall` | 停止受监督的守护进程并移除该服务 |
| `omnitron service status` | 查看操作系统是否正在监督及其报告的状态 |

准备阶段默认将两个角色都设为所选的封装运行时。`--owner-runtime` 可通过完整 SHA-256 选择另一个已安装且经过验证的所有者。其原生可执行文件和声明的能力必须满足所选后端的要求。在完成经过审查的关闭操作后，使用相同的所有者哈希、所选后端哈希和服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可审查不同的已安装角色。保存的计划仍必须属于同一实例、执行目录、作用域和原生服务；其经过验证的私有环境会被完整保留，包括当前 Shell 中不存在的密钥。无效的已保存记录将拒绝执行准备。安装过程会在运行时操作锁的保护下保持严格的角色匹配，并要求相关进程已停止且原生服务处于静默状态；仅缺少 PID 并不充分。它不会自动停止服务、选择回退版本或升级旧所有者的能力。仅更新后端时请使用 `backend upgrade`，并保留当前所有者。

| 平台 | 写入内容 |
| -------- | --------------- |
| macOS | 位于 `~/Library/LaunchAgents/dev.omnitron.daemon.plist` 的 LaunchAgent |
| Linux | 位于 `~/.config/systemd/user/omnitron-daemon.service` 的 systemd 用户单元 |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 仍保持其原有含义。优雅执行的 `omnitron down` 会以 0 退出并保持停止状态；崩溃或 `SIGKILL` 则属于异常退出，会被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装该服务并不会剥夺你使用 `down` 的能力。

在耦合模式下，监督器运行的是与 `omnitron up` 所派生的相同的 `daemon-entry.js`——同一条守护进程代码路径配备两个启动器——且该入口点持有单实例 PID 保护锁，因此两者绝不会同时绑定。

## 开发 SDK {#development-sdk}

从 Omnitron 0.4.9 起，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源文件未发生变更，修复后的包安装也会重新解析。CLI 和 RPC 仅针对已确认上线的应用报告成功；在重试之前，请检查失败或正在进行中的启动状态。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备消费端工作区的 pnpm 钩子和分发锁文件（lockfile） |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并监听其变更；`--stack <name>` 支持刷新受监听的本地应用 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在经过审查的基础设施上启动已停止的本地工作树，并持续监听变更。添加 `--no-watch` 可仅执行单次运行。 |
| `omnitron sdk status [--stack <name>]` | 验证导入并显示当前活跃的来源。对于堆栈，将其 SDK 输出和当前所有者代次（generation）与记录的刷新回执进行比较。支持全局 `--json` 参数。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一个开发选择是否需要恢复快照。省略 `--check` 可在消费端提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 对照所有者检查已记录的 SDK 启动。省略 `--check` 以确认已获认可的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在消费端停止的情况下审查当前文件。`--review <digest>` 用于接受已审查的状态，并将此前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry` | 恢复冻结的包仓库（registry）安装 |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 在不重新构建或安装的情况下，恢复保留的 SDK 字节和依赖绑定 |

每个命令均接受 `--project-dir <path>` 参数。开发者的选择仅保存在本地机器上。监听器在 `sdk dev` 的前台运行；保存选择并不会创建后台监听器。请保持该命令运行，或在退出后重新恢复运行。

`recover` 要求存在已验证文件所有权且源码应用已停止的保留过渡状态。使用 `--stack` 时，它还会检查指定的本地堆栈。它会拒绝覆盖在中断的构建或安装之前未记录所有权的无关编辑或输出。恢复操作仅还原字节和依赖绑定；它不会重启应用或证明其就绪状态。在恢复工作前，请检查 `sdk status` 以及经审查的堆栈状态。

从 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器以及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前最新构建。源码或依赖变更、未完成的构建或较旧的检查点都需要通过 `sdk dev` 重新构建；检查操作绝不会安装、构建或重启应用。

SDK 监听使用 Xec Loader 进行文件系统观测。从 Omnitron 0.4.9 起，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要重新构建。请在 Turbo 中声明构建输入，包括代码生成器和共享配置。不受支持或无边界的监听根目录会报错提示。系统会检测原子保存，合并变更，并在构建完成后处理构建期间进行的编辑。生成的输出和已安装的依赖不会触发重新构建循环。取消操作会关闭监听器，并等待当前活跃的构建完成收尾。
请参阅[本地 SDK 开发与包仓库部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*（project）是指包含多个命名堆栈的单个代码仓库。只需注册一次该仓库；子目录配置会向该所有者提供堆栈。有关组合与安全整合的信息，请参阅[项目与堆栈](./projects.md)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 注册一次代码仓库 |
| `omnitron project configuration list <project>` | 列出所属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源堆栈；可选参数 `--registration` 可保留较早的命名空间 |
| `omnitron project configuration detach <project> <name>` | 在不重启应用的情况下，将已导入的配置源恢复为独立注册 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖项和覆盖范围警告；支持全局 `--json` 参数 |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导程序并报告其基础设施需求 |

别名：`omnitron proj` 的作用与 `omnitron project` 相同。

## 栈管理 {#stack-management}

项目中的*栈*（stack）是一个具名环境（典型值：`dev`、`staging`、`prod`）。栈将部署与基础设施的作用域限定为项目内应用的一个子集。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的所有栈（可通过 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack>` | 查看栈内各应用的状态 |
| `omnitron stack progress <project> [stack]` | 查看按栈、节点和应用区分的最新远程传输观测结果，包含操作 ID 及关联的发布 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查及计划变更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理员对[已保留容器观测结果](#revalidate-local)进行预览或确认。保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | 管理员在带有已保留容器且处于运行状态的本地工作树栈上，对[本地网关 Lua 重载](#reload-local-gateway)进行预览或确认。 |
| `omnitron stack prepare-release <project> <stack> <release>` | 从已配置的存储中拉取缺失的发布版本，检查目标准入并在本地栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>]` | 启动栈。显式指定的发布版本将成为持久化的本地选择，后续启动将复用该选择。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动处于停止状态的本地栈，并清除其发布版本选择。仅限发布版本的栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止中，在各节点上恢复所保留的发布版本。部分成功或未确认的结果将以非零状态码退出。可在 `--json` 输出中查看各个节点的详情。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查所有目标。默认停止应用和容器，并保留数据卷。添加 `--keep-infrastructure` 可仅停止应用，同时保留容器及其归属关系。执行时需使用相同的模式和摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停机还会禁用应用自动恢复，并保留当前选定的发布版本。后端或所有者重启不会再次启动该栈；请显式执行 `stack start`。两种停止模式共用相同的权限、审核机制、执行隔离栏（execution fence）以及按节点记录的回执。无法确认保留状态的旧版远程节点会阻断准备阶段，而不会回退为破坏性操作。请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启后 {#revalidate-local}

如果相同的容器已恢复健康，但其观测到的代次（generation）发生了变化，管理员可以在运行中的后端上审核相关证据。这要求目标是一个拥有自身基础设施的已注册本地栈、具备保留的资源分配，以及现有的保留启动审批。

```bash
omnitron --json stack revalidate sample dev
```

在预览中核对项目、栈、容器 ID 及变更内容。在决定是否确认前，请检查 `data.launch`。

| 变更内容 | `data.launch` | 确认后的影响 |
| --- | --- | --- |
| 审批仍然匹配 | `unchanged` | 已保存的启动审批继续保持有效。 |
| 仅原生观测结果不同 | `renew` | Omnitron 将使用该观测结果续期审批。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统将接收新观测结果，已保存的启动审批保持不变。 |

如果启动本身需要单独审核，请使用
`omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

如需确认，请将精确的 `data.digest` 传递给
`omnitron stack revalidate sample dev --review <digest>`。该操作会重新检查容器。若发生容器替换，或所有者、配置、入口绑定发生变更，确认将被阻断。这两个步骤均不会启动应用、置备容器、选择发布版本或运行迁移。

### 重新加载本地网关 Lua 模块 {#reload-local-gateway}

在运行中、独立拥有且带有已保留网关容器的本地工作树栈上，管理员可以在两个不同的 40 位 Git 提交之间，对单个已变更的现有 `lua/*.lua` 文件（权限模式 `0644`）进行审核与重载，而无需停止应用或替换容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引以及实时挂载的文件与 `--to` 一致，校验四个只读网关挂载项（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（或当先前已确认的重载仅在等待监控协调时返回 `"adopt"`）以及一个 64 位 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一份私有意图回执，发送一次 `HUP` 信号，等待同一主进程（master）下的替换工作进程就绪，并仅在 `launch` 为 `renew` 时续期已保存的启动审批。如果在确认期间丢失了 RPC 确认应答，CLI 将以非零状态码退出并输出 `outcome: "unknown"`，且不会自动重试；在采取下一步操作前，请重新检查栈状态并再次预览。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，在执行前先检查保留启动状态：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审核的停止操作之后，使用返回的摘要来执行该次精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新校验发布版本准入以及原生基础设施证据。它会跳过资源置备、初始化配置、数据库迁移、静态资源上传和环境置备；若出现不匹配，则会拒绝启动。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审核。

`stack stop --keep-infrastructure` 会持久选定保留策略。普通的启动或自动启动无法静默将其替换为协调（reconciliation）模式。显式指定 `--infrastructure reconcile` 是一项需单独审核的置备、初始化与迁移操作。有关职责边界，请参阅[基础设施归属](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告也会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查已通过（可能伴随计划中的创建或下载操作）；`1` 表示发现了阻断项；`2` 表示证据不完整或请求失败。前置条件检查通过并不代表数据库迁移或应用启动一定能成功，且此操作不会执行任何置备或迁移。

本地 Docker 检查包括已声明的容器归属、规格变更、健康状态、镜像与命名卷可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查仍明确处于不完整状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置指的是守护进程当前已加载的配置；在编辑项目配置文件后，请重新加载该配置。

### 将已停止的栈迁移至已审核节点 {#move-a-stopped-stack}

| 命令 | 建立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在符合条件的构建机上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取发布版本和接收方的公开主机配置与单元摘要。 |
| `omnitron host-config attest <profile>` 与 `omnitron host-config receive <ticket>` | 验证已安装的私有配置，并授权在 Linux 接收方上执行短期有效的被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的票据安装已审核的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包校验已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack>` | 审核已停止栈的发布版本和接收方。将返回的摘要传递给 `--review` 即可记录该放置决策。 |

放置决策用于确定目标位置。启动后请验证运行时健康状况与应用数据。[发布生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码观测。使用 `omnitron watch status <app>` 查看其注册状态，使用 `omnitron watch suspend <app>` 在进程运行期间暂停观测，使用 `omnitron watch resume <app> <receipt>` 恢复该注册以监听后续变更。

以下命令均接受一个 `[app]` 参数。若未指定应用，则会作用于**所有**受管应用。

在 0.4.9 版本中，`start`、`stop` 和 `restart` 使用文本输出。它们会在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需以结构化格式查看操作后的应用状态，请使用 `omnitron list --json`。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron start [app]` | 通过正在运行的守护进程启动指定名称的应用。全局启动还可以拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止选定的应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止 + 启动 |
| `omnitron reload [app]` | 逐个子进程重新加载指定名称的受管（supervised）应用。传统应用会执行重启。当前的批量命令会触发完全重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限定为单个进程组。已存在的应用会使用其已注册的启动定义，即使在项目重新加载之后也是如此。若两个栈共享同一个短名称，操作员必须选择完整名称。当缺少已注册句柄时，start 和 restart 会接受来自匹配项目和栈的声明。如果具名启动无法连接到守护进程，它将报错退出。使用 `omnitron up` 启动守护进程时，也可以一并启动其配置的栈。使用 `omnitron stop all` 可操作所有受管应用。这些操作均需要守护进程处于可响应状态。连接失败时，start 和 stop 会返回非零退出码。在 0.4.9 版本中，restart 在报告守护进程不可用后仍可能返回退出码 0；请核实实际观测到的应用状态，而不要仅依赖该退出码。如果发送请求后连接断开，请在重试前先通过 `omnitron list` 检查状态。如需显式关闭守护进程，请使用 `omnitron down`。

具名 `stop` 仅控制当前进程组；它**不会**在已启用的栈中持久化排除该应用。后续的栈启动或开机恢复仍可能再次启动该应用。请勿将成功的停止回执视为端口或工作负载身份会持续保留给替代进程的保证。`stack stop` 会为**整个栈**记录持久化意图；当同级应用仍保持活动状态时，不能用它来替代排除单个应用的操作。[作用域所有者契约](./backend-handoff.md#owner-compatibility)提供了底层的隔离保障，但公开的单应用生命周期接口尚未暴露该保证。

## 信息查询 {#information}

| 命令 | 作用 |
| ---- | ---- |
| `omnitron list`（别名 `ls`） | 每个应用占一行，其后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、leader、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态配置 |
| `omnitron init [--force]` | 在当前目录写入入门配置。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用与栈配置。 |

使用 `Ctrl+C` 取消覆盖提示会保留现有配置并以状态码 `130` 退出。非交互式替换需要传入 `--force`。从 Omnitron 0.4.15 开始，`--automation`、`--database` 和 `--service` 可用于为新的[项目入门模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请遵循[注册指南](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中有两列所表达的信息无法用单一数字概括。

进程池条目（声明了 `instances > 1` 的条目）会运行多个进程，该行会打印其中一个进程的 PID，因此也会一并打印其存活的 worker 数量：`transform (worker) ×2`。当该数量偏离拓扑声明的数量时，会以黄色显示为 `×1/2`；`doctor` 也会将同样的偏离报告为一项诊断发现。

`RST` 在没有任何计数器统计该行重启次数时显示为 `-`，而不是 `0`。监督器按子进程维护重启计数，而进程池本身不是监督器的子进程，因此对于进程池行，如实反映其未被跟踪才是准确的做法。若显示 `0`，则会让“从未重启”和“未统计”看起来毫无区别。

`UPTIME` 表示该行所打印 PID 对应进程的运行时长，而不是整个应用的运行时长。在一个已运行一周的应用下，一小时前刚重启过的子进程会显示为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与 Console **System** 相同的有界采集器。指定名称的节点会通过已认证的 mesh 进行查询。JSON 输出包含目标节点、采集耗时、完整性以及完整快照。检查 `snapshot.unanswered` 可了解各采集器的失败情况。退出码 1 表示读数不可用、已过期、不完整，或主机时钟超前过多。即使如此，JSON 中仍会包含所有成功采集的测量数据。

栈启动操作同样会在 JSON 中暴露其结果。`outcome: "confirmed"` 要求栈处于运行状态、所有已报告的应用均在线，且不存在缺失的基础设施或节点。部分成功响应会包含受影响的资源并设置退出码 1。传输超时会使结果处于未确认状态；再次发起请求前，请先检查栈与部署历史。

## 监控 {#monitoring}

常驻模式使用独立的所有者（owner）服务与后端守护（guardian）服务。有关准备阶段、崩溃恢复、系统作用域及所有者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

实时查看或追踪日志末尾内容。省略 `[app]` 时读取守护进程自身的日志。

| 选项 | 作用 |
| ---- | ---- |
| `-f, --follow` | 持续流式输出新日志条目 |
| `-n, --lines <N>` | 显示最后 N 条日志（默认为 `50`） |
| `-l, --level <lvl>` | 按最低严重级别过滤，支持 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal`。使用 `unknown` 或应用自定义的级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--node <name-or-id>` | 从单个已注册远程节点读取复制的日志记录；绝不回退至本地文件 |

生产环境诊断时请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 会通过注册表解析节点名称或唯一 ID 前缀，并使用与 Console 相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 表示查询本机。JSON 输出会记录日志来源与节点；结果为空并不代表未发生过请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表盘，实时显示各进程的状态、CPU、RSS 内存以及重启次数。按 `q` 退出；不支持 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成守护进程与应用的综合健康报告。省略 `[app]` 时输出完整的守护进程摘要；支持 `--json`，当整体状态为降级（degraded）或不健康（unhealthy）时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器以及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置文件检查聚合等待事件与表级计数器 |

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状态、声明的就绪状态以及 HTTP/TCP 可达性。存活的进程或 HTTP 200 响应无法覆盖失败的应用级检查。不指定应用名称时，将包含所有本地应用以及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级或不健康状态时，人类可读模式和 JSON 模式均会以状态码 1 退出；JSON 输出会保留各项检查的独立结果及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器与已注册的 SSH 主机，以发现尚未纳入注册表跟踪的 Omnitron 托管进程与容器。在纳管现有集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整正在运行的 bootstrap 应用中某个已声明进程池的大小。必须指定进程名称；classic 应用与单例进程无法扩缩容。数量必须是正的安全整数。固定大小进程池允许从 1 到其配置的 `maxInstances`（未配置上限时则为声明的初始大小）。自动扩缩容进程池会保留其声明的初始大小作为下限，并使用其配置的最大值（若省略，则为初始大小的四倍）。

此操作仅变更运行时成员数量，有效期至重启为止，不会重写应用配置；重启后会恢复为声明的大小，且自动扩缩容仍保持启用。结果会报告所选进程池的观测数量。对于代理程序，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果已派发的请求超时或结果未知，请先检查该进程池的状态再重试。

所有者必须通告支持 `processPoolResize@1`。旧版所有者会拒绝该请求，且不会更改应用状态。仅更新后端并不会为正在运行的所有者新增此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

对整个安装环境执行单次全面巡检，报告发现的问题、用于定位的证据以及修复命令。

它直接读取数据库而不经过守护进程，因为即使数据库 schema 缺失，守护进程本身仍可能正常响应 RPC。

**检查范围。** 每条诊断发现的 `id` 都以其所属的检查域开头，因此下表与实际输出所使用的分类完全一致：

| 检查域 | 检查内容 |
| ------ | -------- |
| `daemon` | 是否响应、响应速度、近期是否发生过重启，以及是否正在聚合指标 |
| `app` | 托管应用及其子进程，以及它们声称监听的端口与实际响应端口是否一致 |
| `disk` | 实例所在文件系统的可用空间，以及 Linux RAID 或 NVMe 健康状态。[排查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其健康状态、对外发布端口，以及脱离栈管理的容器 |
| `db` | 可达性、守护进程所需的表、待执行的迁移，以及存在膨胀而非单纯数据量大的表 |
| `build` | 源码更新时间晚于构建产物、从未构建过的源码，以及版本旧于当前构建产物的运行中守护进程 |
| `webapp` | 控制台是否正在提供服务，以及其代理是否能连通守护进程 |
| `logs` | 某条错误消息是否主导了当天错误；是否在无单一主导消息的情况下出现大量重复日志；日志行是否被重复存储；某项操作是否正在无限制地重试 |
| `alerts` | 已启用但表达式永远不可能触发的告警规则 |
| `metrics` | 是否能接收到任何 CPU 或内存读数 |
| `project` | 每个已注册项目的配置，直接从文件读取而非向守护进程查询 |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机之外访问 |
| `doctor` | 自身执行失败的检查项，确保任何检查缺口都不会被静默忽略 |

| 选项 | 作用 |
| ---- | ---- |
| `--json` | 机器可读输出（见下文） |

当存在任何严重级别为 `error` 的诊断发现时，退出码为 `1`，因此可直接用作 CI 门禁。

**“未发现问题”的含义。** 无法运行的检查会与已运行且未发现问题的检查分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

不可达的数据库会导致五个检查无法执行，而未响应的守护进程会导致七个检查无法执行。如果没有这一分段，静默跳过与检查通过的输出看起来将毫无区别，从而把运维人员引向完全相反的排查方向。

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

`ok` 表示“未发现异常”；`complete` 表示“所有检查项均已执行”。只读取 `ok` 的门禁无法区分健康的安装环境与未被全面检查的环境。

诊断发现会带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会列出对应检查原本会报告的 `id`；若某项检查可能报告多个 `id`，则会以 `prefix.*` 形式表示。

`project.config-unloadable` 值得提前了解：守护进程在面对无法加载的配置时会拒绝启动，而不是在没有任何应用的情况下空跑，因此这一诊断发现正是你在该项目目录中执行 `omnitron up` 失败时会看到的报错。该检查直接读取文件而非询问守护进程，因为守护进程持有的可能是几小时前加载的配置，无法感知文件此后是否已被修改。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存分布以及挂起的请求。

| 选项 | 作用 |
| ---- | ---- |
| `--graph` | 渲染实时 DI 依赖图，而非输出内存与服务信息 |
| `--format <mermaid|dot|json>` | 图表格式（默认为 `mermaid`） |
| `--focus <token>` | 将依赖图限制为单个 token 及其闭包 |
| `--direction <ancestors|descendants|both>` | 闭包遍历方向（默认为 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

在托管应用上调用 RPC 方法：

```bash
omnitron exec api users findById u_42
```

参数若看起来像 JSON 则按 JSON 解析，否则按字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（合并项目、栈与单应用覆盖配置后），默认对机密值进行脱敏处理。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示机密值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计追踪中记录一条审计条目） |

## 远程守护进程 {#remote-daemons}

对本地节点和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ---- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口 `9700`） |
| `omnitron remote remove <alias>` | 取消注册 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias>` | 检查运行中的角色、所有者观测状态以及应用进程 |

## 机群操作 {#fleet-operations}

汇总所有远程主机（及本地守护进程）的数据。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个机群的状态 |
| `omnitron fleet health` | 查看整个机群的健康状况 |
| `omnitron fleet metrics` | 查看整个机群的聚合指标 |

对于已注册的 Linux 系统，请参阅[交付与切换](./cluster.md#linux-system-delivery)。
对于应用资源，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（领导者选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 查看已确认的领导权、原因、租约新鲜度、纪元（epoch）以及按接收方隔离的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份主动释放当前租约 |

集群操作需要在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过终端隐藏输入或标准输入（stdin）存储密钥 |
| `omnitron secret set <key> --stdin` | 显式通过标准输入传入，适用于自动化场景 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有键名（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除密钥 |

守护进程在其 SQLite 状态存储中保存加密信封；之前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移源。正在运行的守护进程独占密钥库的写入权。被拒绝的 RPC 写入绝不会回退为直接修改其文件。

省略密钥值即可在终端中无回显输入，或通过标准输入从安全来源传入。输入上限为 64 KiB；末尾的单个 LF 或 CRLF 换行符会被移除。空输入以及位置参数与 `--stdin` 来源冲突的用法将被拒绝。位置参数传值目前仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会暴露密钥。`secret get` 会刻意打印密钥值；请仅在确实需要该输出时使用。

请在项目配置中保留密钥引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。通过引用可以限制接收该密钥值的应用范围。切勿将凭据放入源文件、前端打包产物或命令行参数中。静态加密并不能免除对密钥库口令、状态备份以及主机账户的保护责任。

远程部署通过 Xec 的 SSH stdin 通道发送解析后的配置和迁移环境，而不是将凭据嵌入命令行参数。现有的部署租约仍会对这些操作进行隔离保护。节点配置会实体化保存在私有文件（0600）中，以便应用能够独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会使用通用的诊断脱敏器，但应用自身仍必须避免打印密钥值。失败或中断的迁移不会自动重试：请先检查其账本记录，再决定是否重新运行。

## 部署 {#deployment}

### 栈部署与回滚 {#stack-deployment-and-rollback}

使用 `omnitron stack start <project> <stack> --release <id>` 部署已构建的发布版本。回退到之前的发布版本同样使用此工作流，只需传入经过审核的旧版本 ID。准入控制、适用的传输检查以及就绪状态检查依然适用。对于本地栈，请参阅[固定本地栈](./releases.md#pin-a-local-stack)了解准备步骤、受控切换和回滚操作。

`omnitron deploy app` 和 `omnitron rollback` 保留为拒绝命令：它们会以非零状态码退出，且不会更改任何应用。它们早期的单应用路径虽能重启当前代码，但无法安装指定版本或恢复早期构建产物。相应的 RPC 变更请求也会在修改数据库或进程之前予以拒绝。历史记录中接受策略标签并不意味着支持滚动、蓝绿或金丝雀发布。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

构建应用产物，但不进行分发或启动。如需构建包含源码提交、清单和门禁检查的发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示本机上每个 Tor 容器的 Tor 隐藏服务洋葱（onion）地址，或缩小范围至单个 `[project]` 和 `[stack]`。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理根据各应用的 `omnitronConfig.infrastructure` 配置预置的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 预置并启动所有基础设施服务 |
| `omnitron infra down` | 移除当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项会被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的栈并显示其本地容器或远程各节点的观测状态。[读取资产清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看单个或所有基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地栈的 PostgreSQL 交互终端，或执行单条 SQL 语句。该命令返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地栈的 Redis 交互终端，或在选定数据库中执行 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的栈所有者（`OmnitronProject`）审核（`--dry-run`）、执行（在使用 `--keep-infrastructure` 停止应用后配合 `--review` + `--request-id`）或查看（`--status`）迁移。在独立生态系统中未指定 `--stack` 时，按依赖顺序运行工作区的 `pnpm run migrate` 脚本。请参阅[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重新创建所拥有的容器。 |

直接变更基础设施需要独立安装环境。对于声明了命名栈的项目，请使用项目和栈的生命周期操作来预置或移除容器。已加入的节点需要通过集群生命周期协议获得准入。直接容器操作会在移除前验证所有权并使用观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线验证 JSON 定义及其依赖图。 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在不覆盖并发编辑的情况下替换其经过审核的修订版本 |
| `omnitron pipeline run <id> [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output]` | 查看步骤、尝试次数、状态以及可选的保留输出 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待所拥有的执行完成 |

所有流水线 RPC 方法均需要 `admin` 权限。参数仅作为数据传递，而非源码替换。失败、已取消和中断的运行会使状态命令返回非零退出码。有关定义、限制和恢复行为，请参阅[Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不带参数时备份本地已置备的所有堆栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶当前的对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个堆栈的洋葱身份密钥 |
| `omnitron backup full` | 遍历此主机上的堆栈数据库、声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、堆栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（所有）数据库或 `full`（全量）轮次配置定时任务 |
| `omnitron backup schedules` | 显示已配置的定时任务、最近一次执行结果以及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时任务 |

如需从定期执行的 `all` 或 `full` 备份轮次中排除某个本地数据库，请在拥有该定时任务的守护进程上配置[定时数据库排除项](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每个轮次的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

资源备份需显式指定项目和堆栈。当应用写入方停止时保留的基础设施仍可被寻址。守护进程会验证容器归属权并使用其不可变 ID。归档索引会记录项目、堆栈和存储桶；如果原始位置不可用，恢复操作将拒绝执行，而不会选择其他堆栈。缺少源站元数据的旧版归档要求本地有且仅有一个符合条件的目标。旧版对象归档指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复备份需要管理员权限。CLI 和 Console 客户端共用 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 轮次会独立报告每个目标的状态，包括未声明的存储桶清单和失败情况。它涵盖接收请求的守护进程上已置备的资源；不会自动联系远程守护进程。MinIO 存储桶清单来自堆栈声明的 `buckets`。显式制品捕获可以指定同一已置备服务上的其他存储桶。

对象内容通过具有有界并发度的共享备份流水线进行流式传输。每次操作都拥有独立的私有凭据目录；凭据不会出现在主机命令参数中。只有在传输和归档校验完成后，快照才会被发布。复制期间清单发生变化、存在不受支持的对象名称，或名称在可移植文件系统上发生冲突，都会导致显式失败。

这些对象归档仅保留当前的字节内容，不保留 S3 版本历史、策略、对象元数据或标签。全量备份轮次并非跨服务的原子快照。需要应用级一致性时，请先静默写入方。恢复操作会覆盖已归档的键，保留其他键不变，且要求目标存储桶已存在。如果恢复过程被中断，请先协调目标状态，然后再恢复写入方。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布共用同一截止时间。每次数据库转储或恢复的默认传输时间预算为 30 分钟。请按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在每个守护进程上进行配置。目标文件以独占方式创建；绝不会覆盖现有文件。在确认发布成功之前，文件内容及其所在目录都会先完成同步。如果无法确认发布或索引是否成功，系统会保留已完整的目标文件，并在错误中指出该文件路径及不确定状态。重复操作前，请先检查该路径和备份索引。

历史 `.meta.json` 记录仅在 SQLite 索引持久确认了相同的标识和元数据后才会被移除。如果发生数据库错误、记录冲突或文件移除失败，系统会保留源文件以便后续重试。这用于保护索引，但并不验证归档是否能够恢复其应用数据。

失败的请求、部分捕获以及空的捕获轮次都会返回非零的 CLI 退出状态码。恢复和定时任务变更操作需要明确的正向确认。读取类命令能够区分诊断数据缺失与空索引，并在没有备份或定时任务时仍显示未覆盖的堆栈。即使某次状态查询本身成功，之前失败的定时轮次仍会作为警告保留在结果中。

`omnitron backup schedules` 会在定时任务及其最近结果旁报告生效的数据库传输时间预算；`--json` 返回相同的诊断数据。超出时间预算视为操作失败，绝不会算作成功的部分备份。PostgreSQL 恢复会忽略个人 `psql` 启动文件，并在遇到第一个 SQL 错误时停止。无论是 SQL 错误还是超时，都不会回滚已经应用到目标数据库的语句：恢复操作并非单个事务。在决定重新恢复还是采用其他恢复方式之前，请保持写入方处于停止状态并检查目标数据库。

本地 Docker 客户端退出并不代表其容器内命令已经停止。流水线会报告未解决的清理状态，而不会声称进程已终止。数据库时间预算适用于此守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档有单独的限制。目前尚未实现按数据库覆盖预算以及经过验证的容器内 exec 进程终止。

### 检查并协调单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们使用与控制器相同的回执，没有单独的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份和恢复尝试。传入完整 UUID 时，它会读取该次尝试的信息，包括其终态历史。检查操作为只读操作。取消和协调操作需要管理员权限，并且必须提供所检查到的精确修订版本。过时的修订版本会直接失败，而不会获取新版本后重复执行操作。

`reconcile` 仅观察同一次执行，绝不会重复执行转储或恢复。`cancel` 会请求归属方停止该次尝试，并等待有界的停止确认。一次成功的协调可能会返回 **failed**（已失败）状态的备份：这意味着已确认其执行停止，而非创建了归档。未完成或未知的结果会返回非零退出码以及 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审核的尝试会保留其资源占用声明。在归档创建未得到确认时，两个命令都不会将不完整的归档提升为有效归档，也不会虚构容器 ID。

在基于 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取行动前请先读取其 `state`。`failed` 回执确认执行已结束；`unknown` 回执则表示已超过截止时间，且执行状态仍需协调。操作 UUID 会将该回执关联到包含传输阶段和归档字节数的守护进程诊断信息。在较早的构建版本中，如果回执仅报告 `BACKUP_FAILED`，请查找对应的定时轮次或守护进程错误。

### 审核未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器协调无法确定某次数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 来允许发起新的备份，同时不对旧备份是否成功、失败或停止作出声明：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份验证的操作者、原因、时间戳以及已审核的修订版本。其状态仍保持为 `unknown`；没有完成证据，也没有经过认证的归档。现有归档和未解决的暂存文件均保持原样。旧的操作 ID 无法再次运行。**新的**备份 ID 可以声明占用该数据库，但在原生协调确认旧执行已停止或不存在之前，对该资源的恢复及其他影响性操作仍会被阻塞。当控制器仍拥有该次尝试或正在准备运行时交接时，会拒绝审核。`backup operations` 会继续显示已审核的未知状态尝试。

退出状态码为零仅确认审核已提交。如果在等待响应时发生中断，请检查原始回执，而不要使用较新的修订版本重复提交决定。取消和协调操作仍各自保留其结果检查。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求通过正常生命周期停止所有托管服务、具备记录归属方的干净关闭记录及原生进程证据，并且所选运行时支持备份审核。该命令本身**不会**停止服务。执行此路径前请准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦记录了审核，运行时选择、后端替换和恢复操作都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用发布版本或执行归属方回退到先前版本，回滚也必须保留兼容的后端。这是一项准入决策，而不是对缺失执行回执的修复。

定时任务在守护进程重启后依然保留；在守护进程停机期间不会运行。正在进行的捕获、恢复以及定时保留策略会阻塞后端交接。交接准备阶段会暂停定时任务的准入，而中止交接则会重新启用已持久化的定时任务。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离保护。归档移除是异步执行的，因此大文件删除不会阻塞 RPC 或心跳。同一归档的恢复和删除操作会串行执行；互不相关的归档之间仍保持独立。只有在文件及其索引条目都移除后，删除操作才会得到确认。如果失败，请在重试前检查报告的 ID：文件可能已被删除，而索引中仍保留着未完成的清理状态。列表查询绝不会隐式完成该删除操作。

## Kubernetes {#kubernetes}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩容 Deployment |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册物理机或虚拟机，用于机群操作与远程部署。与 `remote daemons` 不同，节点是可能运行也可能未运行守护进程的 SSH 目标主机。

| 命令 | 作用 |
| --- | --- |
| `omnitron node list`（别名 `ls`） | 已注册的节点以及最近一次观测到的连通状态。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（参见下方参数说明） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（省略时检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证指标；仅限管理员 |
| `omnitron node alert-drill <node> [--reconnect]` | 从某个已注册的工作节点排队并验证[已标记的测试事件](./observability.md#alert-drill)。需要管理员权限。 |

在机群自动化中使用 `omnitron --json node list`。每个节点都包含完整 ID、端点、运行时、标签以及最近一次状态。状态为 null 表示控制器尚未获取到观测结果。该命令同样适用于较旧版本的控制器。

用于解析原始节点检查结果的浏览器和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每条观测结果归类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。查看或编辑节点时，内联密钥会显示为 **Keep stored key**。修改节点的主机、端口或 SSH 账号时，需要显式选择凭据。现有的内联密钥会在启动期间迁移至密钥库（vault）。如果密钥库不可用，系统会保留原始凭据以便恢复，且控制器会上报待迁移状态。

除非传入 `--restore`，否则 `node reconcile` 为只读操作。它会使用原始时间戳、指标值和归一化后的标签，将源端保留的样本与 PostgreSQL 中的数据进行比对。匹配的样本会被复用；缺失的样本会通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才会接收确认凭证。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，取值范围为 `1..2000`；每页最多包含 256 条记录且不超过 2 MiB。JSON 输出包含计数、未解决的源端行以及 `continuation` 对象。可使用 `--after`、`--through` 和 `--epoch` 分别恢复其中的 `after`、`through` 和 `epoch`。确认失败后，请使用相同的游标重试。重复执行已完成的修复不会产生新样本。

源端必须支持对账协议。没有未验证记录的旧版节点会以空操作（no-op）响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经过审核的维护工作进程；该命令不会静默执行 SSH 代码。参见[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 参数 {#omnitron-node-add-flags}

| 参数 | 必填 | 默认值 |
| --- | --- | --- |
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

使用 `--ssh-secret-stdin` 时，交互式终端会显示隐藏输入的提示符：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不修改节点。通过管道传入时会读取至 EOF；末尾的单个 LF/CRLF 会被移除，空格则会保留。输入上限为 64 KiB。密钥绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在执行 `node update` 时，除非通过 `--ssh-auth` 显式更改认证方式，否则传入的密钥归属于节点已注册的认证方式。因此，已采用密钥认证的节点在接收密钥口令时无需重复指定 `--ssh-auth key`。

## Webapp（控制台界面） {#webapp-console-ui}

| 命令 | 作用 |
| --- | --- |
| `omnitron webapp build` | 构建 React + Vite 产物包 |
| `omnitron webapp start [-f]` | 启动 Console 并启用自启动；`-f, --force` 会显式替换此实例所拥有的容器 |
| `omnitron webapp stop` | 停止此实例的 Console 并禁用自启动 |
| `omnitron webapp status` | 读取容器状态与已发布的访问地址 |
| `omnitron webapp open` | 打开 Console，如有需要会临时启动它而不改变自启动设置 |

Omnitron 0.4.13 为 CLI 与守护进程提供了统一的 Console 生命周期管理。启动操作会使用当前提供服务的守护进程的本地管理员套接字，以及其配置的端口和发布策略。状态查询与停止操作会独立检查 Docker，因此后端故障不会妨碍停止对应的 Console。正在进行的已审核运行时更新会保留 Console 变更权限，直到其回执进入终态。这些本地生命周期操作使用原生 macOS/Linux 文件锁。

这五个命令均支持全局 `--json` 参数。构建输出包含 `distPath` 和 `durationMs`，同时会捕获构建器子进程的输出。启动命令会上报观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；停止命令会上报 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可供更新的已保存守护进程配置。打开命令会等待系统浏览器启动器，并上报 `browserOpened` 以及此前是否先启动了 Console。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程未运行）、`"unknown"`（容器操作失败，且可能已产生部分更改）以及 `"applied"`（Console 操作已完成，但诸如打开系统浏览器等后续步骤失败）。`applied` 结果不会触发回滚。重试前请先检查 `omnitron --json webapp status`。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| --- | --- |
| `omnitron kb mcp` | 启动供 AI 助手使用的 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 查看知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 针对知识库测试查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| --- | --- |
| `0` | 成功 |
| `1` | 常规失败（RPC 错误、配置错误等） |
| `2` | 守护进程不可达 |
| `3` | 鉴权失败 |

结合 `--json` 输出，这足以驱动任何 CI 或智能体（agent）流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 管道传给 jq，用于任何可脚本化的检查。
- **`omnitron logs my-app -f --grep error`** — 聚焦持续跟踪高频匹配模式。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数需使用带引号的 JSON 字符串。
- **在 `up` 之前先执行 `omnitron status`** — 检查当前已在运行的服务，避免意外重复启动。
- **`omnitron --json`** 在智能体工作流中 — 切勿解析带样式的输出；其格式并不稳定。

## 发布版本 {#releases}

`omnitron release` 会基于项目与运行时提交构建并验证构建产物。有关构建、证明（attestation）、产物库传输与保留命令，请参见[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可以查看当前技术栈状态、节点可达性、应用数量以及最近一次记录的部署情况。`--json` 会携带相同的凭证信息。退出码 `2` 表示返回结果不完整（包括尚未上报当前发布标识的情况），不应将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器中的产物与审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个技术栈保留的归档文件、引导程序（bootstrap）及上报的框架构建进行显式只读检查。它不会重启应用或更改其启动凭证。每个匹配的目录发布版本均通过归档文件的 SHA-256 和字节数进行识别；任何修改、模糊匹配以及不可用的节点后端都会保持可见。JSON 输出将这些结果保存在 `installed` 字段中，与已验证的启动回执和审计历史分开存放。引导程序匹配仅属于部分校验，不能证明所有已安装或已加载的代码均一致。该操作对只读观察者（viewer）开放，并受节点数、归档数量与时间限制约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程技术栈上运行项目的账号工具。`--username` 会创建账号并将生成的密码存入密钥库；`--show` 和 `--census` 用于查看账号信息。`--remove` 需要指定账号 ID。角色模型与工具实现由项目自行提供。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁状态。`on --minutes 15` 设置有时限的锁；`off` 释放锁。 |
| `omnitron remote restart <alias> <app>` | 在已注册的远程守护进程上重启指定应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账号下准入已封装的 Linux 构建。完全相同的导入会复用不可变的目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本与摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存发布批次并开始资格验证。`--stage` 分发匹配的目录构建。`--apply` 在所有节点通过资格验证后提交方案。`--wait` 跟踪资格验证或激活进度。使用 `--request-id <uuid>` 可实现幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动经过审核的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的方案及每台服务器的执行结果。使用 `--wait` 可持续跟踪进度。 |
| `omnitron fleet rollout reconcile <id>` | 根据当前节点凭证核查不确定的执行结果。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先执行 `--dry-run`；`--keep` 控制保留的版本数量。工作区存在未提交改动时需使用 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 生成密钥库密钥且不打印其明文值。`--bytes` 接受 16–1024，默认为 32；`--encoding` 接受 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在密钥库键之间复制值且不打印明文。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成成对的 RPC 密码和 bitcoind 认证值。需要指定 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 在不做任何更改的情况下检查远程主机服务。可选的可重复选择器：`--unit`、`--path`、`--snap`、`--config`。涉及凭据的配置键将被拒绝访问。 |
| `omnitron audit` | 按时间倒序列出控制平面变更记录。可通过 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 继续翻页；请勿同时使用两个游标选项。`--limit` 接受 1–500，默认为 50。 |

账号清理模式由项目工具提供：`--leftovers` 执行普查统计，`--leftovers rehearse` 在回滚事务中预览删除效果，`--leftovers apply` 则请求提交删除操作。在执行清理前，请先核查普查结果与项目策略。

机群方案回执会暴露每个目标的 `backupOperations`。在应用方案之前，CLI 和 Console 会显示它们的 ID、修订版本及资源信息。已完成的归档将保持可用。已结束的备份尝试无需取消；发生变更或新发起的活动备份尝试则需要重新审核。自动回滚不具备取消规划之后才启动的备份的权限。

## 机群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据其回执恢复一次捆绑包激活。请使用相关操作生成的回执；恢复操作既不是一次全新的发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机所属的入口（ingress）。`status` 读取已配置代次与观测代次；`recover` 恢复被中断的发布。由清单驱动的操作会使用预期代次进行比较并交换（compare-and-swap）校验，因此过时的计划无法覆盖更新的所有者状态。请查阅 `omnitron infra ingress --help` 了解可用操作，并提供属于目标主机与所有者的 JSON 清单。

若要进入受控维护窗口，请保留该所有者的域名、TLS 配置和预留端口，并为每条路由的 locations 设置 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前先进行验证并应用。此时 HTTPS 会返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者则继续保留各自的路由。请保留先前的代次和维护所有者修订号，以供 `infra ingress restore` 使用。仅在私有就绪检查通过后再开放流量。恢复入口仅更改路由规则，不会更改应用进程或数据。维护状态在守护进程重启后依然保持，直到执行显式的发布或恢复操作为止。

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

有关密码输入、账户分页和原子角色变更，请参阅 [Console 访问](./access.md)。有关独立验证的主机指纹固定、会话所有权及使用 `Ctrl+]` 断开连接，请参阅 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对已审核的注册申请进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名注册信息。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自正在运行的守护进程的有效 RPC 权限 |
| `omnitron access users` | 带续传游标的安全账户目录 |
| `omnitron access create` | 创建一个账户，其密码从隐藏提示符或标准输入（stdin）读取 |
| `omnitron access role` | 比较并交换角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 启动的交互式 Shell |
| `omnitron terminal list` | 列出由当前调用方持有的会话 |
| `omnitron terminal close` | 关闭所拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共用经审计的 Console 文件服务。子命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；受检查的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择归档文件或还原后的文件夹；`archive-formats --node <source> --to-node <destination>` 用于探测节点对支持的格式。有关参数标志、示例、所有权、限制和恢复说明，请参阅 [文件工作区](./files.md)。

应用栈停止/状态 JSON 中包含带有逐节点确认信息的持久化 `stopOperation`。丢失的回复视为未确认，在每个必需节点确认停止之前，CLI 将以失败状态退出。有关重试、现有分配绑定及升级前置条件，请参阅 [已确认的应用栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的功能职责
- [守护进程](./daemon.md) — `up` / `down` 实际执行的操作
- [服务参考](./services-reference.md) — 每条 CLI 命令所指向的 RPC 接口
- [Console](./console.md) — 对应的图形界面
