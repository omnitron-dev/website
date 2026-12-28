---
sidebar_position: 3
id: "zh/omnitron/cli"
slug: "/zh/docs/omnitron/cli"
title: "CLI 参考"
description: "按任务查找命令、检查评审所授权的内容并找到对应的运维指南。"
locale: "zh"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# CLI 参考 {#cli-reference}

`omnitron <command>` 是单一可执行二进制文件。管理命令通过 `~/.omnitron/daemon.sock` 使用 Netron RPC。本地构建、配置和迁移命令在 CLI 进程中执行；应用迁移可以在没有守护进程运行的情况下执行。

使用 `omnitron <group> <command> --help` 查看当前安装版本中的选项。本页内容遵循 [API 索引中的源码修订版本](../reference/api-index.mdx)。部分命令需要比已发布软件包更新的控制器版本。

## 检查运行中的节点 {#check-a-running-node}

从只读检查开始。将 `edge` 替换为列表中的节点名称。

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 你想了解什么 | 查看位置 |
| --- | --- |
| 是哪份代码发出的请求？ | 即使对于远程请求，CLI 版本也属于运行该命令的机器。 |
| 整个节点是否都已更新？ | 比较每个 backend、owner 和 guardian 行中的软件包与 Git 提交。backend 交接可能会使其他角色仍停留在较早的构建版本上。 |
| 观测数据是否最新？ | 在解读进程状态之前，先检查 **Owner RPC**、观测数据的存在时长以及 owner epoch。 |
| 为什么运行中的应用没有 PID？ | 一个分组可以包含多个进程。加宽终端并阅读缩进的进程行，以查看它们的名称、状态和 PID。破折号表示该行未提供 PID。 |
| 应用是否已准备好处理请求？ | 使用 `omnitron stack status <project> <stack>` 确认健康状态和发布版本。处于在线状态的进程仍可能正在等待某个依赖项。 |

较旧的对等节点可能会省略版本号或子进程信息。请将 `not reported` 视为缺失证据。对于自动化场景，请请求 `omnitron --json remote status edge` 并检查返回的角色及应用代次（generation）。

## 检查单个堆栈 {#inspect-one-stack}

选择一个问题并输入来自 `omnitron stack list` 的名称。此构建器仅用于格式化只读命令，名称仅保留在你的浏览器中。请自行针对目标控制器运行生成的命令。

<StackInspection hydrate="visible" locale="zh" />

例如，先获取一次快照，然后等待同一组进程连续两次健康的观测结果。请将 `reports` 和 `dev` 替换为你的项目和堆栈名称。

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**为什么要等待两次？** 两次观测之间可能会有替代进程上线。CLI 会检查每个进程的代次（generation）、PID 和重启次数，以及发布版本、启动和基础设施证据。一旦进程身份发生变化，就会重新开始一轮双次观测。超时不会对堆栈做任何修改。

如果缺少先决条件，请在决定启动前[检查计划的变更](#stack-management)。对于远程传输，请将该操作与[部署记录](#trace-a-deployment)进行比对。你也可以[在 Console 中查看相同的作用域](./console.md#workspace-and-stack-scope)。

## 全局选项 {#global-options}

| 选项 / 环境变量                         | 效果                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 机器可读的 JSON；抑制旋转进度指示器和样式输出          |
| `--version`                               | 打印 CLI 版本                                          |
| `--help`                                  | 按命令显示帮助信息                                     |

支持 `--json` 的命令会在 stdout 上返回一个 `{ "ok": true, "data": ... }` 结果；错误则通过 stderr 输出 `{ "ok": false, "error": ... }`。机器输出是一项显式的操作契约。不支持该标志的命令会**在加载或执行其操作之前**拒绝该标志，并以退出码 `2`、错误码 `JSON_OUTPUT_UNSUPPORTED` 和 `outcome: "not-started"` 退出；它们不会先执行操作再报错提示输出格式不支持。这同样适用于 `OMNITRON_OUTPUT=json`、嵌套命令和别名。

如果已声明支持 JSON 的命令在返回时没有产生结果，则会报告 `JSON_OUTPUT_CONTRACT_VIOLATION` 和 `outcome: "unknown"`。其操作可能已经完成：请在重试前检查当前状态。有限命令会在退出前校验其输出并排空 stdout 和 stderr，从而确保大型日志导出在通过管道传递给其他进程时保持完整。请同时检查 JSON 结果和退出状态码。

## 命令索引 {#command-index}

| 分组 | 命令 |
| ---- | ---- |
| **守护进程生命周期** | `up`, `down`, `ping`, `kill` |
| **后端安装与替换** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **本地运行时更新** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **操作系统监管** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **控制器构建与发布** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **发布准入** | `stack check-release <project> <stack> <id>` |
| **开发 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **项目** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **拓扑** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **堆栈** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **应用生命周期与监听** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **信息与系统** | `list`（别名 `ls`）, `status`, `config`, `init`, `system`, `audit` |
| **监控** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **扩缩容** | `scale` |
| **诊断** | `doctor`, `inspect`, `exec`, `env` |
| **数据库 Schema** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **远程** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **编队（Fleet）** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux 系统交付](./cluster.md#linux-system-delivery), [网关暂存](./releases.md#prepare-gateway) |
| **集群** | `cluster status`, `cluster step-down` |
| **密钥** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **部署** | `deploy [project]`, `deploy build` |
| **基础设施与入口（Ingress）** | `infra up`, `infra down`, `infra status`（`ps`）, `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **流水线** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **备份** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **节点** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **访问控制与文件** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 与 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web 应用** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **知识库** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 拓扑工作区 {#topology-workspace}

`omnitron topology refresh <project> [stack]` 会在不启动应用的情况下，显式捕获私有 SQLite 中的引导依赖声明。该命令需要管理员（admin）权限，会使用受限的独立读取进程，并在保留上次成功元数据的同时返回单个应用的失败信息。图谱读取权限对查看者（viewer）仍然可用。在重新构建应用或依赖项后请执行刷新；可使用 `project topology` 或 `topology show` 查看源码/捕获时间以及覆盖率警告。

使用 `omnitron topology refresh <project> <stack> --release <id>` 可读取独立拥有的本地堆栈中已准备候选版本的声明。管理员可以在上一发布版本运行期间捕获这些声明。请参阅[本地发布准备](./releases.md#pin-a-local-stack)。

`omnitron topology show <project> <stack>` 会读取已配置的、期望的以及观测到的部署位置（placement）。`export` 用于写入可移植的 JSON；`draft <project> <stack> <file>` 用于保存受修订版本保护的草稿；`plan` 用于验证该草稿；`apply <project> <stack> <plan-id>` 用于接受该目标配置。接受目标不会更改可执行配置，也不会运行迁移。请参阅[拓扑评审、权限与限制](./topology.md)。

## 数据库迁移 {#database-migrations}

`omnitron migrate [status|verify|up|down]` 默认使用 `omnitron.migrations.ts`。`--config` 用于选择配置文件；`--daemon` 用于显式选择守护进程数据库。`up --dry-run` 用于预览变更，`up --to NAME` 用于选择前缀，而 `down --steps N` 用于回滚后缀。当完整性未知或不匹配时，`verify` 会以退出码 2 退出。直接执行 `up` 和 `down` 需要独立（standalone）安装模式。对于集群控制器的 Schema 变更，请使用经过评审的后端 Schema 工作流。请参阅[迁移配置与恢复](./migrations.md)。

## 后端替换 {#backend-replacement}

`backend status --json` 用于报告正在运行的守护进程是否支持常驻执行。`backend upgrade <sealed-dist> --check` 用于验证候选构件和回滚构件。若不加 `--check`，则仅替换处于常驻模式的后端。`backend abort <checkpoint>` 用于在退役前取消准备操作；`backend recover <checkpoint>` 会拒绝抢占无关的活跃后端；当启动选择发布被中断时，它可以协调已验证的后继版本。当公共后端 API 不可用时，可传入 `--check`（`omnitron --json backend recover <checkpoint> --check`）对中断的激活进行只读检查；`--check` 绝不会授予控制权、写入回执或启动后端。对于受管 macOS 用户安装，如果其恢复的准备源发布了就绪证书，随后在 `unconfirmed` 暂挂状态下退出，请运行 `omnitron --json backend recover --certified-source --check` 检查已认证记录，并运行 `omnitron --json backend recover --certified-source --review <sha256>` 授权继续使用同一发行版，且不要将其与检查点参数或其他恢复标志组合使用。系统会拒绝将 `--review` 与位置检查点参数一起传入，以防止检查操作意外执行恢复。

`omnitron backend install <sealed-runtime>` 会将已验证的发行版复制到永久存储中，但不执行激活。`omnitron backend installation --json` 会报告其启动选择以及未完成的激活。`omnitron backend select <sha256>` 仅在后端和执行所有者均已停止时才选择已安装的发行版。正在运行的安装实例请使用 `backend upgrade`；它会在就绪后提交选择并保留回滚构件。稳定的启动器路径为 `$OMNITRON_HOME/runtime/bin/omnitron`。

启动器会跟随所选的 CLI，同时保留独立的管理引导程序用于恢复。如果先前的更新使启动器停留在旧发行版上，请使用当前 CLI 运行 `omnitron backend launcher --json`。该命令会验证所选的已安装运行时，并在安装锁下原子化刷新启动器。它不会选择其他后端，也不会重启服务或应用，且会拒绝未完成的激活。常规的帮助和版本调用会读取私有选择记录，而不会重复完整的后端构件准入流程；后端启动和转换仍会验证完整的封装运行时。

在计划重启所有者之前，请先安装候选版本，然后针对该实例运行其 CLI。

```sh
omnitron --json backend select <installed-sha256> --check
```

结果会标明当前发行版、拟选发行版以及迁移范围。你可以在应用在线时运行此检查。选择操作会在后端和所有者停止后，在安装锁下重复执行这些检查。禁用集群协调的独立托管工作节点会比对两个发行版中完整的 SQLite 迁移注册表。控制器、已注册工作节点以及没有经证实的受管角色的安装实例则会同时比对两个注册表。变更的工作节点迁移需要单独的数据过渡。冷选择检查成功并不代表与在线所有者兼容；请使用 `backend upgrade --check` 来进行该项判定。

热后端审查要求控制器和守护程序上启用 `backendHandoffReviewProtocol: 1`。`backend upgrade <sealed-dist> --check --json` 会报告已审查的控制器、配置摘要以及确切的备份尝试。应用阶段只能通过其日志修订版本取消这些归属的尝试。候选版本在退役前仍会验证冻结的检查点；审查本身不会发布恢复证书。未知结果和新的备份尝试会阻塞转换。独立升级会在该命令中执行一次全新的准入检查；单独的 `--check` 仅用于检查，并非持久授权。机群（Fleet）和 local-sync 计划会在跨调用期间保留其经审查的权限。

对于受支持的独立服务，`omnitron backend guardian prepare <sealed-runtime>` 会记录一份私有转换计划。`omnitron backend guardian apply <plan>` 会在保留执行所有者和应用程序进程的同时应用或恢复该计划。现有的后端发行版会在更新后的守护程序下恢复运行。

`omnitron backend schema prepare <sealed-runtime>` 会读取主数据库，并为经过明确审查的兼容新增项保存一份计划。`omnitron backend schema apply <plan>` 会在共享迁移锁下应用或恢复该计划。回滚后，`prepare <sealed-runtime> --from-plan <applied-plan>` 会将同一套已应用的扩展绑定到修正后的候选版本，同时检查原始运行时和精确的数据库历史记录。`omnitron backend upgrade <sealed-dist> --schema-plan <plan>` 在其两个封装发行版之间执行升级或回滚时，要求必须使用该确切的已应用计划。旧版桥接、已变更的定义、外部数据库以及本地节点模式转换均会被拒绝。

**自 Omnitron 0.4.13 起：** `backend select <installed-sha256> --schema-plan <applied-plan>` 允许在主数据库扩展已应用后执行冷选择。它会检查私有已发布回执、原始封装发行版、实际数据库以及完整的迁移历史。后续候选版本必须拥有与计划目标完全相同的主迁移树和节点迁移树。该命令仅检查数据库；它既不应用迁移，也不批准新的扩展。实际选择仍要求后端和所有者处于停止状态。`--check` 还会执行常规的基础设施审查，并在仍有其他操作未解决时拒绝执行。

请使用候选版本的 CLI 执行 `backend upgrade --check`。它会在排空或委派之前检查所有者声明的生命周期契约；不兼容的所有者需要进行计划内所有者转换。当后端上报所有者能力时，`backend status --json` 会包含 `execution.ownerCapabilities`。

### 在执行所有者崩溃后恢复 {#recover-after-an-execution-owner-crash}

所有者的非正常退出可能会遗留仍在运行的应用程序进程。新的所有者无法接管它们的原生进程句柄，且常规启动会拒绝同一次引导产生的非正常退出回执。在停止存活的应用程序之前，请保留崩溃证据并准备针对节点的排空与回滚操作。

在配备 launchd 的 macOS 或配备 systemd 系统服务的 Linux 上，`omnitron backend owner-reconcile prepare <worker-pids>` 会封存一份私有恢复计划。请将记录到的每个崩溃前应用程序、工作进程及后代进程的 PID（包括非 Node 进程）以逗号分隔列表的形式提供。该计划会绑定进程生命周期、主机引导、已配置服务、控制器日志以及非正常所有者回执。Linux 还会记录已配置的 cgroups；macOS 则会记录 launchd 域、原生引导会话、观测到的后代进程及其保留的进程组。该命令仅写入私有计划/封存记录；它不会打开 SQLite、停止服务或向应用程序发送信号。发生变更或旧版未封存的计划需要重新准备。

在经过单独批准的排空之后，`omnitron backend owner-reconcile acknowledge <absolute-plan>` 要求旧所有者身份已终止、两个已配置服务均已停止、观测到的所有权组为空、所有记录的生命周期均已消失，且内核中不存在执行套接字。未知或不完整的观测结果、发生变更的配置、日志、引导会话或计划都会拒绝恢复。只有经证实为陈旧的所有者套接字才可被移除。原始非正常退出回执会被归档；绝不会通过修改该回执来声称其为正常关闭。

在 macOS 上，该证明涵盖所提供的身份、观测到的后代进程以及保留的进程组。普通 launchd 用户没有等效于 cgroup 的隔离机制：对于已分离并重新挂靠父进程、且从未记录在该群组中的进程，无法可靠地将其发现。请纳入独立记录的后代进程并审计排空过程；不要将空的进程名搜索结果当作证据。原生的 `ps`、`launchctl`、`sysctl` 和 `lsof` 观测必须全部成功。

macOS 的引导栅栏（boot fence）使用与进程生命周期检查共享的 `kern.bootsessionuuid`。在同一个内核持续运行期间，历史的 `kern.boottime` 文本可能会发生漂移；时间戳变化绝不能证明发生过重启。即使文本不同，脏的旧版回执仍需要显式协调。新计划会绑定当前 UUID，同时保留完整的原始回执及其哈希值。基于引导时间文本的旧计划必须重新准备。真正正常关闭的旧版回执仍符合正常启动条件。当旧版或格式错误的日志写入器身份对应的 PID 仍存活时，其状态会保持未确认；诊断信息会说明该不确定性，且仅在原生层面确认进程已终止后才会继续恢复。

兼容的替换所有者会在启动应用程序之前，在内核锁的保护下一次性消费该确认记录。Linux 使用 `flock`；macOS 使用其原生的 `lockf`。辅助进程退出后，Node 会保留已锁定的文件描述符；进程终止时会自动释放该锁，无需删除锁文件或信任陈旧的 PID。持久化的消费记录还能在最终确认发布失败时防止重放。这些私有记录用于防范意外的竞态条件和中断的恢复；它们并非针对具有相同文件系统 UID 的其他进程的证明凭据。

启动失败需要重新制定计划并收集新的原生证据。不具备此恢复契约的较旧运行时，只有在替换版本完成了真正正常的关闭之后才能恢复。不要在再次发生所有者崩溃后承诺无条件的旧二进制回滚。目前未实现孤儿进程的自动接管。

参见[要求、首次转换与恢复](./backend-handoff.md)。

## 本地运行时更新 {#local-runtime-updates}

`omnitron runtime` 负责原生构建产物的验证。`omnitron runtime update` 负责本地监督进程、Console 以及已记录栈的受审切换过程。

| 命令 | 结果 |
| --- | --- |
| `omnitron runtime verify <directory>` | 在不执行候选版本的情况下验证已封装的文件、符号链接、可执行权限位以及主机兼容性 |
| `omnitron runtime update prepare <runtime>` | 安装已验证的候选版本，并记录当前安装、栈选择、基础设施及恢复计划 |
| `omnitron runtime update apply <digest>` | 重新检查并一次性应用该精确 SHA-256 计划 |
| `omnitron runtime update status [digest]` | 离线读取持久化回执。提供摘要值时还会检查已安装的候选版本。 |
| `omnitron runtime update reconcile <digest>` | 在不停止、不启动且不重放操作的情况下，接受一个已完整观测到处于服务状态的候选版本 |
| `omnitron runtime update recover <digest>` | 在关闭前释放中断的准入状态，或在进程切换后恢复并检查先前的安装 |
| `omnitron runtime update reserve <directory>` | 在构建前将临时构建工作区注册到本地清理锁下 |
| `omnitron runtime update discard <directory>` | 在不再需要时释放并移除已注册的临时构建工作区 |

设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update` 期间向 stderr 输出换行符分隔的进度事件。对于干净 Omnitron 检出目录中未变更的开发范围，`pnpm exec xec update local-auto --status` 可检查当前回执，而 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` 则通过 `local-sync` 预览或应用下一个符合条件的提交。

要在本地更新期间查看进度，请运行 `omnitron runtime update status`。智能体（Agent）可以使用 `omnitron --json runtime update status --journal`，即使在守护进程已停止或候选版本不可用时也能读取回执。`receipt.phaseEnteredAt` 记录了更新器首次进入每个阶段的时间。如需获取经过验证的可执行文件路径，请调用 `omnitron --json runtime update status <digest>`。

从干净的 Omnitron 检出目录运行 Xec 以准备更新。

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

在应用之前，请审查返回的影响范围、就绪条件以及恢复限制。`pnpm exec xec update local-sync --review <digest>` 会执行切换，并可能重启列出的应用。若响应被中断，请检查 `pnpm exec xec update local-sync --status`；切勿重复执行状态不确定的操作。如果候选版本已经按所审查的状态提供服务，请使用 `pnpm exec xec update local-sync --review <digest> --reconcile`。回退恢复请使用 `pnpm exec xec update local-sync --review <digest> --rollback`。缓存目录必须仅对当前用户私有。对于相同的提交和原生 Node 构建方，Xec 会复用已验证的运行时；如果检出目录发生变化，则需要重新准备。在开发检出目录中，它还会查找与该精确提交、平台、架构和 Node 版本匹配的已完成本地发布构建。字节内容会在使用前进行本地校验，无需再次构建、复制归档或向 CI 发起请求。所选的无效构建产物将导致校验失败，而不会静默回退到其他构建。准备阶段不会激活该运行时。

**自 Omnitron 0.4.13 起：**主机准备阶段会保留已验证目标的进程内文件系统证明。复用检查会核验每个条目的标识、权限、所有权以及变更时间，而无需重新读取相同内容。任何文件、链接或清单的变更都会使该证明失效；即使恢复旧的字节内容也无法使其重新生效。新进程或独立副本都会重新进行独立验证。仅凭序列化的路径和 SHA-256 绝不足以授权跳过验证。

打包过程最多同时复制四个独立的包。安装过程最多同时刷盘（flush）16 个常规文件，随后在所有子条目完成后再刷盘目录。每个阶段在返回失败前都会等待其已准入的 I/O 完成，且安装仅在校验与持久化均成功后才会发布。这些上限在不改变备份、实时状态或回滚准入条件的前提下减少了串行工作量。

在包含 `1ffcb13c` 的 Omnitron 仓库构建中，`local-stage` 会在已封装的运行时安装完成后立即返回安装回执。`local-sync` 会返回已准备好的计划以供审查。临时构建目录将由独立进程回收。检查清理状态时请保持相同的 `OMNITRON_DEV_CACHE`。

运行 `pnpm exec xec update local-cleanup --status` 可查看每个已注册的工作区、其上次移除尝试及任何错误。发生中断后，运行 `pnpm exec xec update local-cleanup` 即可恢复清理。工作进程在移除前会检查目录标识和构建锁。在整个清理过程中，已安装的运行时和更新回执始终保持可用。

准备阶段对正在运行的工作而言是只读的。其计划会明确列出在应用更新时可能会被取消的本地归属备份尝试。恢复操作、结果未知的操作以及未经确认本地归属的操作仍会阻塞准入；它们绝不会被视作已成功取消。

已准备应用的健康状态在整个最终验证过程中始终作为验收下限。在执行 `apply` 时，更差的健康状态会在准入或进程变更之前被拒绝；已审查的计划不会被替换为更弱的基线。仅健康状态改善不会改变摘要值。其他变更（包括应用代数、配置、角色和基础设施）仍需要通过现有检查。这并不意味着工作进程轮换能够兼容早期的计划。请参阅[实现与激活边界](./backend-handoff.md#choose-the-update-mechanism)。

私有重启快照会保留其完整的完整性摘要。比较其重启意图时仅排除项目的 `loadedAt` 时间戳，因此重新加载完全相同的定义不会使计划失效。配置、启动顺序、环境变量、发布版本选择以及所有者/清单（inventory）标识仍保持绑定。

最终验收会在统一的 15 分钟截止期限内观测角色、应用、健康状态、源码监视器（source watches）、保留的启动定义、Console 以及原生容器。处于明确挂起状态的启动或就绪观测可以在该时间预算内完成收敛。意图变更或外部所有权会立即触发拒绝。读取丢失或观测超时会记录 `recovery-required`，而不会自动淘汰可能健康的候选版本。此时请检查回执并对完整的服务状态执行调和（reconcile），或请求恢复（recovery）；这两种操作都不会重复执行状态不确定的启动。

基于 `af43c7e3` 构建的 CLI 会在 `details.timeoutMs` 中报告超时的预算时间。当某个子系统提供了挂起的观测信息时，`details.lastObservation` 会标识其阶段、原因及报告的任何 PID。当您离线检查更新时，相同的原因也会出现在 `receipt.error` 中。`console` 观测可标识挂起的 Console 发布；`applications` 观测则可指出正在等待新进程代次的应用名称。

应用已审查的摘要时，首先会记录 `draining`。在包含 `d52ccdde` 的构建中，带有 `consolePublication` 的计划会在当前 Console 和应用仍在提供服务的同时分配新的 nginx 容器。其原生 ID、端口、配置和挂载的构建产物必须与计划一致。回执会在 `consoleAllocation.target` 中记录分配开始和完成的时间。一旦旧的 Console 释放其地址，控制器便会启动同一个容器并通过 HTTP 读取其构建戳。若 Docker 响应丢失，则会根据记录的 ID 进行调和。

在运行 `d52ccdde` 的 macOS 实例上，launchd 可能在原始 nginx 容器仍然占用 Console 名称和端口时完成服务停止。在这种情况下，更新会报告 `The canonical Console belongs to another allocation` 并暂停应用启动。相同的错误也可能会阻塞该构建上的恢复操作。在安排运维人员辅助恢复之前，请先检查 `plan.consolePublication.containerId` 中的原始 ID、分配回执以及通过 HTTP 提供的构建版本。在确认服务身份之前，请保留现有容器及其配置。

基于 `d1068168` 构建的协调器会在受监督关闭后验证哪个容器持有公共名称。在启动所选控制器之前，它会通过完整的 Docker ID 释放已审查的前任容器。如果 Docker 丢失了响应，恢复流程会使用同一份退役回执来观测该 ID。如果公共名称处存在不同的容器，则会阻塞该操作。重新检查已就绪的分配时，会保留其首次就绪的时间。

在准入阶段，控制器会暂停新的备份，并可取消计划中列出的未完成尝试。对于已经完成的尝试，系统仅进行观测而不会重放。随后，控制器在停止任何进程之前，都会要求提供全新的恢复证书以及未变更的重启意图。任何新的备份尝试或活跃修订版本的变更都需要重新审查。正在提供服务的控制器会通过声明 `runtimeRestartAdmissionProtocol: 1` 来表明支持此准入协议。

该暂停状态在后端替换期间依然有效：新控制器在恢复调度计划并准入备份副作用之前，会读取同一份原生更新回执。在持久化 `accepted`、`rolled-back` 或 `aborted` 之后，即使 CLI 响应丢失，已保存的调度计划也会恢复执行。在暂停保持期间，单个作用域限定的观测器会在一秒后重新检查回执。它绝不会清除未知的备份声明，也不会改写运维人员的调度计划。`omnitron backup schedules` 会报告暂停状态；其 JSON 的 `admission` 字段包含更新摘要/阶段，或者在证据缺失或无效时包含 `unconfirmed` 原因。

如果准入在关闭前失败，更新会释放其自身的暂停状态并记录 `aborted`；应用会继续运行，无需执行回滚重启。若释放确认丢失，回执中会保留 `draining` 状态。恢复该阶段仅会释放同一计划的准入状态，而不会停止或恢复应用。`omnitron backend status` 会继续报告所有活动以及恢复阻塞项。

回滚后端还必须支持受审的栈启动，除非每个栈都已具备完全匹配的已保存基础设施保留审查记录。安装新的候选版本并不会将此能力添加到先前的运行时中。对于较旧的安装版本，请先使用 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` 检查仅限后端的切换。在审查并激活该切换后，再次准备 `local-sync`。仅限后端的步骤会保留所有者和各个应用；随后的本地计划将涵盖它们的重启，并保留已升级的后端以供所有者回滚。有关其范围和恢复契约，请参阅[后端交接](./backend-handoff.md)。

编程式验证器可从 `@omnitron-dev/omnitron/runtime-artifact` 导入 `verifyRuntimeArtifact`、`inspectRuntimeArtifact`、`sealRuntimeArtifact`、`readRuntimeManifest`、`runtimeArtifactDigest` 或 `runtimeDigestRecord`。`inspectRuntimeArtifact` 会针对已验证的文件系统快照（`RuntimeArtifact`）返回一个 `assertUnchanged()` 检查函数。快照发生变更会使该证明失效；它并非用于执行或激活的持久化授权。

## 追踪部署 {#trace-a-deployment}

打开 **Projects → Deployments** 并选择目标栈。将发布 ID 与接收方对应到你正在追踪的操作。传输完成仅代表交付确认。在关闭窗口前，请检查启动状态以及各运行代（generation）的健康状态。

| 阶段 | 命令与证据 |
| --- | --- |
| 构建 | `omnitron release plan-build <project> <stack>` 为选定的签发者以及锁定的项目与框架提交写入 Pipeline 定义。请在保存前审阅其输出文件。 |
| 检查 | `omnitron pipeline show <id>` 读取已保存的定义，包括环境变量值。请对输出内容保密。使用 `omnitron pipeline status <runId>` 查看某次执行的状态。 |
| 验证恢复副本 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 验证已注册节点上已停止的 PostgreSQL 与 MinIO 副本。 |
| 演练迁移 | `omnitron stack prepare-rehearsal <project> <stack> <release>` 使用该物理验证运行记录。随后，`omnitron stack rehearse-migrations <project> <stack> <release>` 在该私有副本上运行经过审阅的应用注册表。 |
| 测试写入后的回退 | `omnitron stack plan-recovery <project> <stack> <release>` 生成绑定到回退发布版本、探针提交与 QA 节点的定义。其 QA 步骤会使用锁定的验证器与输入运行 `omnitron pipeline qualify-recovery`。 |
| 检查准入 | `omnitron stack check-release <project> <stack> <release>` 报告目标是否接受该发布版本。在停止任何服务前，请先审阅其阻塞项。 |

### 恢复丢失的响应 {#recover-a-lost-reply}

首先使用 `omnitron pipeline reconcile <runId>` 检查原始运行记录。对账会读取回执。仅凭缺失的响应无法判断接收方是否已经执行了操作。

- 对于选定的发布版本，使用 `omnitron stack confirm-start <project> <stack>` **确认正在运行的运行代**。提供原始的 `--release`、`--manifest` 摘要以及 `--node-id`。这会检查正在运行的应用，而不会启动另一个副本。
- 对于完全停止操作，使用 `omnitron stack confirm-stop <project> <stack>` **确认原始操作**。将 `--operation`、`--source-node` 与 `--source-host` 与经过审阅的停止操作相匹配。
- 对于中断的本地更新，`omnitron runtime update resume-apps <digest> <project> <stack>` 可预览因前置条件失败而跳过的应用。请在提供 `--review` 之前核实建议列表。

### 检查中断的安装 {#inspect-an-interrupted-installation}

对于中断的被动阶段，请使用具备资质的检查器执行 `omnitron fleet rollout inspect-stage-fence <node>`。对应的 Linux 管理员命令是 `omnitron service inspect-stage-fence`。在使用 `omnitron fleet rollout recover-stage-fence` 或其本地对应命令 `omnitron service recover-stage-fence` 之前，请保留观测记录并核实主机与重启证据。

`omnitron service recover-installation` 会审查已失效的安装程序及其租约。仅在已注册实例上注销经过审阅的租约。内部的 `omnitron fleet retain-bundles` 步骤属于托管工作流的一部分。请将其回执与该次运行记录一并保存。

## 守护进程生命周期 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

在后台启动守护进程。会自动在当前工作目录或其任意父级目录中检测 `omnitron.config.ts`。

| 选项 | 作用 |
| --- | --- |
| `-c, --config <path>` | 显式指定 `omnitron.config.ts` 的路径 |
| `-p, --project <name>` | 初始项目名称（默认：从当前工作目录自动检测） |
| `-f, --foreground` | 将守护进程附加到终端或监管程序并在前台运行 |
| `--no-infra` | 跳过 Docker 基础设施置备 |
| `--no-watch` | 在整个守护进程范围内禁用文件监听 |
| `--master` | 首次运行：配置为集群中的主节点（master） |
| `--slave [host:port]` | 首次运行：配置为从节点（slave）；可选填主节点地址 |
| `--webapp` / `--no-webapp` | 切换是否自动启动控制台 UI |

前台启动会将控制权交还给守护进程生命周期，而不是 CLI 退出处理器。初始化完成后，该进程将继续提供 RPC 服务；其关闭由 Titan 负责处理。如果守护进程已在运行，再次执行 `up --foreground` 会报告该状态并直接返回，而不会启动第二个控制器。

### `omnitron down` {#omnitron-down}

停止守护进程——优雅停止由此独立安装实例拥有的所有受管项目、栈以及基础设施容器。支持全局 `--json` 选项，若关闭失败或无法连接到守护进程，则返回非零退出码。

### `omnitron release preflight` {#omnitron-release-preflight}

检查构建工具可用性、已配置的构建器容量、正在运行和排队中的作业，以及对共享存储发布的支持情况。支持 `--json` 以便用于 CI 或流水线卡点（gate）。

### `omnitron release builds [project]` {#omnitron-release-builds}

列出控制器构建作业，可选限定为单个已注册的 `[project]`。支持 `--json` 以便供代理或 CI 客户端使用。

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

按 ID 读取单个构建作业，包括其卡点、进度和最近一次错误。传入 `--follow` 可持续观察阶段转换直至作业完成收敛；支持 `--json`。

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

按 ID 取消一个排队中或执行中的构建作业，且不会干扰其他项目占用的槽位。支持 `--json`。

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

使用与 Console 部署对话框相同的只读方法，读取本地或远程栈的部署准入决策。支持 `--json`，被拒绝时返回非零退出码。

| 选项 | 作用 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`：审查在同一所有者和保留容器上的应用重启 |
| `--prepared <digest>` | 重新检查精确匹配的已准备替换源 |
| `--recovery-release <id>` | 审查已获得迁移后架构写入资质的回退发布版本 |
| `--recovery-run <uuid>` | 该恢复发布版本的原生资质验证运行 ID |
| `--recovery-probe <commit>` | 通过资质验证的应用恢复探针的完整 Git 提交哈希 |
| `--first-write` | 检查受监管的应用以及增量迁移的首次写入准入 |
| `--verify-run <uuid>` | 在首次写入检查期间重新读取原生的已关闭物理副本 |

### `omnitron ping` {#omnitron-ping}

探测守护进程是否在套接字上响应。退出码 `0` 表示可达；非零表示守护进程已停止或不可达。支持 `--json`。

### `omnitron kill` {#omnitron-kill}

当 `omnitron down` 无响应时，强制终止本地守护进程。不会执行优雅的应用排空（draining）；事后请检查正在运行的进程及所有者回执。

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

向操作系统注册平台进程。在常驻模式（resident mode）下，所有者（owner）维持应用运行，同时由独立的守护者（guardian）监管后端。在耦合模式（coupled mode）下，守护进程同时也拥有应用进程，因此守护进程故障可能会中断应用。操作系统监管与应用监管各自承担独立的职责。

| 命令 | 作用 |
| --- | --- |
| `omnitron service install` | 注册操作系统监管；常驻模式下要求后端与所有者均已停止 |
| `omnitron service install --prepare` | 在不停止进程的情况下准备独立的所有者/后端服务定义 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 将已安装的所有者版本与选定的守护者/后端分开进行准备 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 专用的 Linux 服务账号发布其经过检查的监管记录并保留前序记录。 |
| `omnitron service system-pair <action>` | 主机管理员审阅、安装或启动专用的 systemd 服务对。安装和启动需要与审阅内容精确一致。 |
| `omnitron service uninstall` | 停止受监管的守护进程并移除该服务 |
| `omnitron service status` | 查看操作系统是否正在监管及其报告的状态 |

准备阶段默认将两个角色均指向所选的密封运行时（sealed runtime）。`--owner-runtime` 可通过完整 SHA-256 选择另一个已安装且经过验证的所有者。其原生可执行文件及声明的能力必须满足所选后端的要求。在完成经审阅的停机后，使用相同的所有者哈希、所选后端哈希以及服务作用域进行安装。在停止状态下重复执行 `service install --prepare` 可审阅不同的已安装角色。已保存的计划仍必须属于同一实例、执行目录、作用域与原生服务；其经过验证的私有环境会被精确保留，包括当前 Shell 中不存在的机密信息。无效的已保存记录会拒绝准备操作。安装过程在运行时操作锁下保持严格的角色匹配，并要求相关进程已停止且原生服务处于静默状态；仅缺少 PID 并不充分。它不会自动停止服务、选择回退版本或升级旧所有者的能力。仅更新后端时请使用 `backend upgrade` 并保留当前所有者。

| 平台 | 作用域（`--scope user\|system`） | 写入的文件 |
| --- | --- | --- |
| macOS | `user`（master 默认） | `~/Library/LaunchAgents/dev.omnitron.daemon.plist`（常驻模式下另包含 `dev.omnitron.owner.plist`） |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist`（常驻模式下另包含 `dev.omnitron.owner.plist`） |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service`（常驻模式下另包含 `omnitron-owner.service`） |
| Linux | `system`（slave 默认） | `/etc/systemd/system/omnitron-daemon.service`（常驻模式下另包含 `omnitron-owner.service`） |

**重启仅在崩溃时触发**，因此 `up` 和 `down` 仍保持原有的语义。优雅执行 `omnitron down` 会以 0 退出并保持停止状态；崩溃或收到 `SIGKILL` 属于异常退出，将会被重新拉起（launchd 上为 `KeepAlive={SuccessfulExit:false}`，systemd 上为 `Restart=on-failure`）。安装系统服务不会剥夺你使用 `down` 的控制权。

在耦合模式下，监管程序运行与 `omnitron up` 所派生的相同的 `daemon-entry.js`——即一套守护进程代码路径配有两种启动器——并且该入口点持有单实例 PID 保护锁，因此两者永远不会同时绑定。

## 开发 SDK {#development-sdk}

自 Omnitron 0.4.9 起，启动或重启源码应用会在启动前刷新其现有的 esbuild 上下文。即使应用源文件未发生变更，已修复的包安装也会被重新解析。CLI 和 RPC 仅在确认应用已上线后才报告成功；在重试之前，请先检查失败或正在进行的启动。

| 命令 | 结果 |
| --- | --- |
| `omnitron sdk init` | 准备使用方工作区的 pnpm 钩子和分发锁文件 |
| `omnitron sdk dev [checkout]` | 选择本地 SDK 并监听变更；`--stack <name>` 启用对受监听本地应用的刷新；`--reuse-only <digest>` 复用已验证的构建而不重新构建 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | 构建 SDK，在已审核的基础设施上启动处于停止状态的本地工作树，并继续监听。添加 `--no-watch` 可执行单次运行。 |
| `omnitron sdk status [--stack <name>]` | 验证导入并显示当前活动源。对于栈，将其 SDK 输出和当前所有者代次与已记录的刷新回执进行比较。支持全局 `--json`。 |
| `omnitron sdk prepare [checkout] --check` | 检查下一个开发选型是否需要恢复快照。省略 `--check` 可在使用方提供服务期间保留该快照。 |
| `omnitron sdk reconcile --stack <name> --check` | 根据所有者检查已记录的 SDK 启动。省略 `--check` 以确认已响应的启动。 |
| `omnitron sdk adopt --stack <name> --check` | 在使用方停止的情况下，审核当前文件。`--review <digest>` 接受已审核的状态，并将先前不确定的尝试保留在历史记录中。 |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 使用显式回滚产物恢复或准备经审核的冻结注册表 SDK 过渡 |
| `omnitron sdk vendored` | 恢复已提交的 SDK 归档文件，并验证其锁文件完整性、已安装文件及传递依赖包 |
| `omnitron sdk recover [--stack <name>]` | 恢复保留的 SDK 字节内容和依赖绑定，不进行重新构建或安装 |

每个命令均接受 `--project-dir <path>`。开发者选型仅限于本机生效。监听器在 `sdk dev` 的前台运行；保存选型不会创建后台监听器。请保持该命令运行，或在退出后恢复运行。

`recover` 要求存在文件所有权已验证的保留过渡，且源码应用已停止。使用 `--stack` 时，它还会检查指定的本地栈。对于在构建或安装中断前未记录所有权的无关编辑或输出，它会拒绝覆盖。恢复操作仅恢复字节内容和绑定，不会重启应用或证明其就绪状态。恢复工作前，请检查 `sdk status` 及已审核的栈状态。

自 Omnitron 0.4.9 起，`sdk status` 还会验证当前的 Turbo 构建输入、原生 Node 生成器以及输出摘要。仅当它们与已保存的构建检查点匹配时，才会报告为当前构建。源码或依赖变更、未完成的构建或较旧的检查点都需要通过 `sdk dev` 重新构建；状态检查绝不会安装、构建或重启应用。

SDK 监听使用 Xec Loader 进行文件系统观测。自 Omnitron 0.4.9 起，受监听的目录和共享文件遵循 Turbo 任务图；由 Turbo 输入决定某项变更是否需要构建。请在 Turbo 中声明构建输入，包括生成器和共享配置。不受支持或无边界的监听根目录会产生明确的错误。系统能够检测原子保存、合并变更，并在构建完成后处理构建期间所做的编辑。生成的输出和已安装的依赖不会触发重建循环。取消操作会关闭监听器并等待当前正在进行的构建完成。
参见[本地 SDK 开发与注册表部署](./releases.md#local-sdk-development-and-registry-deployments)。

## 项目管理 {#project-management}

*项目*是指包含多个命名栈的单一仓库。只需注册该仓库一次；子目录配置会将栈归属到该所有者。有关组合与安全整合的详细信息，请参见[项目与栈](./projects.md)。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 一次性注册仓库 |
| `omnitron project configuration list <project>` | 列出归属的配置源 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 导入所有源栈；可选的 `--registration` 可保留较旧的命名空间 |
| `omnitron project configuration detach <project> <name>` | 将已导入的源恢复为独立注册项，而不重启应用 |
| `omnitron project topology`（可选项目，`--stack <name>`） | 已配置的依赖关系和覆盖范围警告；支持全局 `--json` |
| `omnitron project list`（别名 `proj list`） | 列出已注册的项目 |
| `omnitron project remove <name>` | 取消注册（不会删除文件） |
| `omnitron project scan` | 扫描应用引导配置并报告其基础设施需求 |

别名：`omnitron proj` 与 `omnitron project` 作用相同。

## 栈管理 {#stack-management}

*栈*（stack）是项目中的命名环境（典型值：`dev`、`staging`、`prod`）。栈将部署和基础设施的作用范围限定为项目应用的子集。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron stack list [-p project]`（别名 `stacks list`） | 列出所有项目中的所有栈（使用 `-p, --project` 过滤） |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 创建新栈（`-t, --type local\|remote\|cluster`，默认为 `local`；`-a, --apps` 为逗号分隔的名称或 `all`，默认为 `all`） |
| `omnitron stack delete <project> <stack>` | 删除栈 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 查看栈内各应用的状态（以及可选的远程部署确认等待） |
| `omnitron stack progress <project> [stack]` | 按栈、节点和应用显示最新的远程传输观测结果，包括其操作 ID 及任何发布版本 ID |
| `omnitron stack diagnose <project> <stack>` | 启动前的只读前置条件检查与计划变更 |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | 管理员对[保留容器观测结果](#revalidate-local)的预览或确认。保持应用原有的停止或运行状态不变。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 管理员在带有保留容器的运行中本地工作树栈上，对[本地网关 Lua 重载](#reload-local-gateway)进行的预览或确认（`--revalidate` 用于在 Docker 重启后进行检查）。 |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [在冷启动后不启动应用的情况下审核本地网关变更。](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 从已配置的存储中获取缺失的发布版本，检查目标准入并在本地或远程栈上暂存归档文件 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 启动栈。显式指定的发布版本将成为持久化的本地选择，后续启动将复用该版本。 |
| `omnitron stack start <project> <stack> --working-tree` | 从已注册的源码启动已停止的本地栈并清除其发布版本选择。仅支持发布版本的栈会拒绝此选项。 |
| `omnitron stack resume <project> <stack>` | 在已确认的集群停止中，在节点上恢复保留的发布版本。部分完成及未确认的结果将以非零状态码退出。请在 `--json` 输出中检查每个节点。 |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | 使用 `--dry-run` 检查每个目标。默认操作会停止应用和容器，同时保留卷。添加 `--keep-infrastructure` 可在停止应用的同时保留容器和所有权。执行时请使用相同的模式和摘要。 |
| `omnitron stack runtime <project> <stack>` | 显示运行时详情（容器、端口） |

仅停止应用的维护性停止还会禁用自动恢复应用功能，并保留所选的发布版本。后端或所有者重启时不会再次启动该栈；请使用显式的 `stack start`。两种停止模式共用相同的权限、审核、执行屏障和逐节点回执。无法确认保留状态的旧版远程节点会阻断准备工作，而不会触发破坏性的回退操作。请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

### 本地 Docker 重启后 {#revalidate-local}

如果相同的容器重新恢复健康，但其观测到的代数发生变化，管理员可以在运行中的后端上审核相关证据。这需要一个拥有自身基础设施的已注册本地栈、一个保留的分配以及现有的保留启动审批。

```bash
omnitron --json stack revalidate sample dev
```

比较预览中的项目、栈、容器 ID 和变更内容。在决定是否确认之前，请检查 `data.launch`。

| 发生了什么变更？ | `data.launch` | 确认后的效果 |
| --- | --- | --- |
| 审批仍然匹配 | `unchanged` | 已保存的启动审批继续保持有效。 |
| 仅原生观测结果存在差异 | `renew` | Omnitron 使用该观测结果续期审批。 |
| 无法根据新证据重现先前的启动 | `separate-review-required` | 监控系统接收新的观测结果。已保存的启动审批保持不变。 |

如果启动本身需要单独审核，请使用 `omnitron stack start sample dev --infrastructure preserve --dry-run` 进行检查。

要进行确认，请将精确的 `data.digest` 传递给 `omnitron stack revalidate sample dev --review <digest>`。该命令会再次检查容器。发生容器替换或所有者、配置、入口绑定变更时，将阻止确认。这两个步骤均不会启动应用、置备容器、选择发布版本或运行迁移。

### 重新加载本地网关 Lua 模块 {#reload-local-gateway}

在由独立所有权管理、运行中且带有保留网关容器的本地工作树栈上，管理员可以审核并重新加载在两个不同的 40 位 Git 提交之间发生变更的单个现有 `lua/*.lua` 文件（权限模式 `0644`），而无需停止应用或替换容器。

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

预览会从本地 Git 对象中读取这两个提交，验证 HEAD、Git 索引与实时挂载的文件是否与 `--to` 匹配，校验四个只读网关挂载（`nginx.conf`、`docker-entrypoint.sh`、`maintenance.html`、`lua`），并返回 `operation: "reload"`（或当先前已确认的重载仅等待监控协调时返回 `"adopt"`）以及一个 64 位 SHA-256 `digest`。使用 `--review <digest>` 进行确认：

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

重载操作会测试 OpenResty 配置，在 `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 下记录一条私有意图回执，发送一次 `HUP` 信号，等待同一 master 进程下的替换 worker 进程就绪，并且仅当 `launch` 为 `renew` 时才续期已保存的启动审批。如果在确认期间丢失了 RPC 确认响应，CLI 会以非零状态码退出并报告 `outcome: "unknown"`，且不会自动重试；在采取进一步操作前，请重新检查栈并再次预览。

对于已停用的本地栈，请将 `--retained-stop <uuid>` 与当前已完成的 `--keep-infrastructure` 停止配合使用（在没有活跃基础设施监控运行时的冷网关停止会在 `stack stop --keep-infrastructure --dry-run` 中设置 `coldGateway: true`，并且需要独立的清单确认和显式的 `--review <digest>`，同时记录 `retainedGatewaySha256`）。`--revalidate` 与 `--retained-stop` 互斥，且 `--retained-stop` 必须是小写的 v4 UUID。请核对每一个保留的容器 ID、启动时间和 Lua 哈希值。添加 `--review <digest>` 时，请保持相同的提交和停止 UUID。预览和确认均会报告 `savedStart: null` 和 `launch: "separate-review-required"`。应用保持停止状态。网关回执不授权执行 SDK、备份或数据库迁移操作。

### 使用保留的基础设施重启 {#restart-with-preserved-infrastructure}

对于保留的发布版本，请在执行前检查保留启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

在经过审核的停止操作之后，使用返回的摘要执行该精确启动：

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

保留启动会重新检查发布版本准入与原生基础设施证据。它会跳过置备、初始化设置、迁移、静态资源上传和环境置备；任何不匹配都会拒绝启动。运行时或安装路径的变更可能会使先前的摘要失效，从而需要重新审核。

`stack stop --keep-infrastructure` 会持久选择保留策略。普通的启动或自动启动无法静默将其替换为协调操作。显式的 `--infrastructure reconcile` 是一项需要单独审核的置备、初始化设置与迁移操作。有关职责边界，请参阅[基础设施所有权](./infrastructure.md#infrastructure-ownership)。

在首次启动前或更改环境后：

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

相同的报告也会显示在 Console 的 **Stacks → Diagnose** 下。JSON 输出包含 `checkedAt`、`durationMs`、`status`、结构化的 `checks` 以及显式的 `deferred` 覆盖范围。退出码 `0` 表示前置条件检查通过（可能伴随计划中的创建或下载）；`1` 表示发现阻断项；`2` 表示证据不完整或请求失败。前置条件检查成功并不保证数据库迁移或应用启动必然成功。该操作不会执行置备或迁移。

本地 Docker 检查包括已声明的容器所有权、规格变更、健康状态、镜像与命名卷可用性、绑定挂载以及宿主机端口冲突。远程目标主机检查仍保持显式不完整状态；`infra inspect` 和 `node check` 可提供补充证据。项目配置即守护进程已加载的配置；编辑项目配置文件后请重新加载该配置。

### 将已停止的栈迁移至已审核节点 {#move-a-stopped-stack}

| 命令 | 确立的内容 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 在合格的构建机器上捕获可移植的部署声明。 |
| `omnitron stack review-host-bindings <project> <stack>` | 读取发布版本和接收方的公开主机配置与单元摘要。 |
| `omnitron host-config attest <profile>` 和 `omnitron host-config receive <ticket>` | 证明已安装的私有配置，并在 Linux 接收方上授权一次短期被动安装。 |
| `omnitron stack install-host-configs <project> <stack>` | 使用接收方的票据安装已审核的主机配置。 |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 使用从标准输入读取的加盐指纹，对照钱包检查已签发的 Monero 主网子地址。 |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 审核已停止栈的发布版本和接收方。将返回的摘要传递给 `--review` 会记录该放置决策（确认启动请使用 `stack confirm-start --journal-run <ids...>`）。 |

放置决策确定了目标位置。请在启动后验证运行时健康状况和应用数据。[发布版本生命周期](./releases.md)

## 应用生命周期 {#app-lifecycle}

`omnitron watch` 用于控制单个应用的源码监听。使用 `omnitron watch status <app>` 查看其注册状态，使用 `omnitron watch suspend <app>` 在进程运行期间暂停监听，并使用 `omnitron watch resume <app> <receipt>` 恢复该注册以监听后续变更。

这些命令接受 `[app]` 参数。如果未指定应用，则会作用于**所有**受管应用。

`start`、`stop` 和 `restart` 仅输出纯文本，并在执行操作前拒绝 `--json` 和 `OMNITRON_OUTPUT=json`。如需获取操作后应用状态的结构化观测结果，请使用 `omnitron list --json`。

| 命令 | 效果 |
| ------- | ------ |
| `omnitron start [app]` | 通过运行中的守护进程启动指定应用。全局启动也可以拉起已停止的守护进程。 |
| `omnitron stop [app] [-f]` | 停止选定的应用。传入 `--force` 可请求强制停止。 |
| `omnitron restart [app]` | 停止后启动 |
| `omnitron reload [app]` | 逐个子进程重载指定的受监督应用。经典应用将执行重启。当前的批量命令会触发完全重启。 |

使用完整的应用名称（例如 `omnitron start project/test/api` 或 `omnitron stop project/test/api`）可将请求限制在单个进程组。已存在的应用会使用其已注册的启动定义，在项目重载之后也是如此。如果两个栈共享同一个短名称，操作员必须选择完整名称。当缺少已注册的句柄时，start 和 restart 会接受来自其匹配项目和栈的声明。如果按名称启动时无法连接到守护进程，命令会报错并退出。使用 `omnitron up` 启动守护进程时，也会一并启动其配置的栈。使用 `omnitron stop all` 可操作所有受管应用。这些操作需要守护进程处于可响应状态。收到守护进程不可用的提示或连接断开后，务必使用 `omnitron list --json` 确认实际观测到的应用状态，切勿盲目重试。如需显式关闭守护进程，请使用 `omnitron down`。

按名称执行的 `stop` 仅控制当前进程组；它**不会**在已启用的栈中持久化排除该应用。后续的栈启动或开机恢复可能会再次启动该应用。请勿将成功的停止回执视为端口或工作负载标识可供替代实例占用的保证。`stack stop` 记录的是**整个栈**的持久化意图；当同级应用仍保持活动状态时，它不能用于替代单个应用的排除。[作用域所属者契约](./backend-handoff.md#owner-compatibility)提供了更底层的隔离边界，但公开的逐应用生命周期暂未暴露该保障。

## 信息查询 {#information}

| 命令 | 效果 |
| ------- | ------ |
| `omnitron list`（别名 `ls`） | 每个应用占一行，其后每个拓扑进程占一行 |
| `omnitron status` | 守护进程全局概览（应用、运行时长、Leader、基础设施） |
| `omnitron config [--json]` | 打印解析后的生态系统配置 |
| `omnitron init [--force]` | 在当前目录写入初始模板配置。覆盖现有配置需要确认或显式传入 `--force`。 |
| `omnitron init --existing --check` | 预览现有包或工作区的框架声明与配置。 |
| `omnitron init --existing` | 写入用于注册的空应用和栈配置。 |

使用 Ctrl+C 取消覆盖提示会保留现有配置，并以状态码 `130` 退出。非交互式替换需要传入 `--force`。从 Omnitron 0.4.15 开始，`--automation`、`--database` 和 `--service` 可为新的[项目初始模板](./projects.md#choose-a-project)选择独立能力。对于现有工作区，请参考[注册指南](./projects.md#bring-an-existing-project)。

**解读 `omnitron list` 的子行。** 每个缩进行代表应用进程拓扑中的一个条目，其中有两列传达了单个数字无法表达的信息。

进程池条目（即声明了 `instances > 1` 的条目）会运行多个进程，该行仅打印其中之一的 PID，因此还会一并显示其活跃工作进程数：`transform (worker) ×2`。当该数量与拓扑声明发生偏离时，会以黄色显示为 `×1/2`；`doctor` 也会将相同的偏离作为诊断发现进行报告。

当没有任何组件统计该行的重启次数时，`RST` 会显示为 `-` 而非 `0`。监督器会为每个子进程维护重启计数，而进程池并非监督器的单个子进程，因此对于进程池行而言，如实的回答是未追踪。如果显示 `0`，则会让“从未重启”和“未统计”看起来毫无区别。

`UPTIME` 是该行所打印 PID 对应进程的运行时长——而非整个应用的运行时长。如果一个已运行一周的应用下的某个子进程在一小时前重启过，该列将显示为一小时。

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

该命令使用与 Console **System** 相同的有界采集器。指定节点通过经过身份验证的 Mesh 网络进行查询。JSON 输出包含目标、采集时间、完整性以及完整快照。可检查 `snapshot.unanswered` 以了解各个采集器的失败情况。退出码 `1` 表示读数不可用、已过期、不完整，或主机时钟超前过多。即便如此，JSON 中仍会保留所有成功的测量结果。

栈启动同样会在 JSON 中暴露其结果。`outcome: "confirmed"` 要求栈处于运行状态、所有报告的应用均在线，且没有缺失的基础设施或节点。部分响应会包含受影响的资源，并将退出码设为 `1`。传输超时会使结果处于未确认状态。在重复发起请求前，请先检查栈与部署历史。

## 监控 {#monitoring}

常驻模式使用独立的所属者（owner）与后端守护服务（backend guardian）。有关准备工作、崩溃恢复、系统作用域及所属者故障边界，请参阅[后端替换](./backend-handoff.md#independent-os-supervision)。

### `omnitron logs [app]` {#omnitron-logs-app}

跟踪查看日志。省略 `[app]` 可读取守护进程自身的日志。

| 选项 | 效果 |
| ------ | ------ |
| `-f, --follow` | 实时流式输出新增日志条目 |
| `-n, --lines <N>` | 显示最近 N 条日志（默认为 `50`） |
| `-l, --level <lvl>` | 设置 `trace`、`debug`、`info`、`warn`、`error` 或 `fatal` 的最低严重级别。使用 `unknown` 或应用自定义级别可进行精确匹配。 |
| `-g, --grep <pattern>` | 按消息正则表达式过滤 |
| `--file` | 从日志文件读取（守护进程离线时自动回退） |
| `--node <name-or-id>` | 从单个已注册的远程节点读取同步副本记录；绝不会回退到本地文件 |

在生产环境诊断中，请使用完整的应用句柄：

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` 通过注册表解析节点名称或唯一 ID 前缀，并使用与 Console 相同的 `OmnitronLogs.streamLogs` 契约。`--node` 与 `--file` 互斥。省略 `--node` 表示查询本机。JSON 输出会记录日志来源和节点；空结果并不代表未发生过任何请求。

### `omnitron monit` {#omnitron-monit}

交互式终端仪表板，实时显示每个进程的状态、CPU、RSS 内存及重启次数。按 `q` 退出；拒绝 `--json`。

### `omnitron health [app]` {#omnitron-health-app}

基于 `titan-health` 指标生成的守护进程与应用综合健康报告。省略 `[app]` 可获取完整的守护进程摘要；支持 `--json`，当整体状态为降级（degraded）或不健康（unhealthy）时以非零状态码退出。

### `omnitron metrics [app]` {#omnitron-metrics-app}

当前 CPU、内存、延迟、RPC 计数器及指标存储确认状态（`storage.status`）的快照。支持 `--json`。

| 选项 | 效果 |
| --- | --- |
| `--local-postgres-waits` | 使用本地控制面 PostgreSQL 配置文件检查聚合等待事件和表计数器 |

### `omnitron telemetry reset` {#telemetry-reset}

管理员可以在 CLI 或 Console 中分别重置指标和运维日志。

```bash
omnitron telemetry reset --scope metrics --dry-run
```

管理员可以使用 `--dry-run`（默认选项）预览所选历史记录的大小。`--scope` 接受 `metrics`、`logs` 或 `both`。`--review` 和 `--receipt` 需要小写 v4 UUID，且不能相互组合或与 `--dry-run` 同时使用；重复的 `--scope`、`--review` 或 `--receipt` 标志以及多余的位置参数均会被拒绝。重置操作会永久删除控制器 PostgreSQL 数据库（`public.metrics_samples` 和/或 `public.logs`）中所有应用的对应历史记录，包括已同步的副本。审计记录、同步回执、日志文件、备份以及远程数据库将保持完整。队列中或新产生的条目可能会在重置后出现。

在同一会话和相同作用域下，两分钟内使用 `--review <uuid>` 确认一次即可。启动前校验失败会报告 `outcome: "not-started"`。如果确认响应丢失，CLI 会以状态码 `1` 退出并返回 `{ scope, outcome: "unknown", receiptCommand }`；此时应使用相同作用域通过 `--receipt <uuid>` 进行检查，而不是重复执行重置。

### `omnitron health-check [app]` {#omnitron-health-check-app}

检查应用上报的健康状况、声明的就绪状态以及 HTTP/TCP 可用性。存活的进程或 HTTP 200 响应不能覆盖失败的应用健康检查。如果不指定应用名称，则会包含所有本地应用及已声明的栈基础设施。

使用 `omnitron --json health-check [app]` 可获取相同的结构化报告。当任意检查处于降级或不健康状态时，人类可读模式和 JSON 模式均会以状态码 `1` 退出；JSON 输出会保留各项检查的详情及其原因。

### `omnitron discover` {#omnitron-discover}

通过 `OmnitronDiscovery.scanAll` 扫描本地 Docker 容器和已注册的 SSH 主机，以发现尚未纳入注册表追踪的 Omnitron 受管进程与容器。在纳管现有集群时非常有用。

## 扩缩容 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

调整运行中的引导（bootstrap）应用中某个已声明进程池的大小。进程名称为必填项；经典应用和单例进程无法调整大小。实例数量必须为正安全整数。固定进程池接受从 1 到其配置的 `maxInstances`（若未配置最大值，则为声明的大小）之间的值。自动进程池会保留其声明的初始大小作为最小值，并使用其配置的最大值（若省略，则为初始大小的四倍）。

此操作仅改变重启前的运行时成员数量，不会重写应用配置；重启后会恢复声明的大小，且自动扩缩容仍保持启用状态。结果会报告所选进程池的实际观测数量。对于智能体，`omnitron --json scale <app> <count> --process <name>` 会返回请求参数、观测结果以及 `lifetime: "until-restart"`。如果已分发的请求超时或结果未知，请先检查该进程池的状态再行重试。

所属者（owner）必须声明支持 `processPoolResize@1`。较旧版本的所属者会拒绝该请求，且不会更改应用状态。仅更新后端并不会为正在运行的所属者添加此能力。

## 诊断 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

单次遍历整个安装环境，报告发现的问题，并附上用于定位问题的证据及修复命令。

它直接读取数据库而不经过守护进程，因为即使守护进程的数据模式（schema）丢失，它依然能够正常响应 RPC 请求。

**检查范围。** 每条诊断结果（finding）的 `id` 都以其所属领域为前缀，因此下表即对应输出中使用的检查项列表：

| 领域 | 检查内容 |
| ---- | -------- |
| `daemon` | 是否响应、响应速度、近期是否重启过，以及是否正在聚合指标 |
| `app` | 托管应用及其子进程，以及它们声明的端口与实际监听响应的端口是否一致 |
| `disk` | 实例文件系统上的可用空间以及 Linux RAID 或 NVMe 健康状况。[检查存储告警](./diagnostics.md#host-storage-health)。 |
| `infra` | 基础设施容器、其健康状态、发布的端口以及脱离技术栈的独立容器 |
| `db` | 可达性、守护进程所需的数据表、待执行的迁移，以及 `public.logs` 和 `public.metrics_samples` 的表大小与膨胀情况（包括最早行数据的留存时长，以及关于预览 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 的指引） |
| `build` | 比构建产物更新的源码、从未构建过的源码，以及比其正在运行的构建产物更旧的守护进程 |
| `webapp` | 控制台（Console）是否正在提供服务，以及其代理是否能连通守护进程 |
| `logs` | 是否存在某一条消息主导了当天的错误；是否存在虽无单一消息占主导但大量重复出现的日志；是否存在日志行被重复存储；是否存在无限重试的操作 |
| `alerts` | 表达式永远无法触发的已启用告警规则 |
| `metrics` | 是否能接收到任何 CPU 或内存读数 |
| `project` | 每个已注册项目的配置（直接从文件而非守护进程读取） |
| `auth` | 哪些 RPC 方法无需凭据即可响应，以及守护进程是否可从本机外部访问 |
| `doctor` | 因自身原因执行失败的检查项，从而确保任何检测缺口都不会被静默忽略 |

| 选项 | 作用 |
| ------ | ------ |
| `--json` | 机器可读的 JSON 输出（见下文） |

当任一诊断结果的严重级别为 `error` 时，退出码为 `1`，因此可直接作为 CI 门禁使用。

**“未发现问题”的含义。** 无法运行的检查项会与“已运行且未发现问题”的检查项分开报告：

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

数据库不可达会导致五项检查无法执行，而守护进程无响应则会导致七项检查受阻。如果没有这一部分，静默漏检与完全正常的检查结果在输出上将别无二致，从而把运维人员引向截然相反的排查方向。

在 `--json` 输出中，同样的区分由两个字段体现：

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

`ok` 表示“未发现任何问题”；`complete` 表示“已检查所有项目”。只检查 `ok` 的门禁无法区分健康的安装环境与未经完整检查的环境。

每条诊断结果都带有稳定的 `id`——例如 `db.unreachable`、`app.port-unreachable`、`infra.detached`、`build.stale-sources`、`auth.anonymous-surface`、`logs.retry-loop`、`project.config-unloadable` 等。`skipped` 条目会标明该检查原本会报告的 id，若某项检查可能报告多条结果，则使用 `prefix.*` 形式表示。

`project.config-unloadable` 值得在遇到故障前提前了解：当配置无法加载时，守护进程会直接拒绝启动，而不是以空应用列表启动；因此该诊断结果实质上等同于在该项目目录下执行 `omnitron up` 失败时会给出的提示。此项检查直接读取磁盘文件而非询问守护进程，因为持有多小时前所加载配置的守护进程，无法感知文件此后是否已被修改。

### `omnitron inspect <app>` {#omnitron-inspect-app}

对应用进行深度诊断——包括暴露的服务、内存明细及待处理请求。

| 选项 | 作用 |
| ------ | ------ |
| `--graph` | 渲染实时 DI 依赖图，而非输出内存与服务信息 |
| `--format <mermaid|dot|json>` | 图表格式（默认为 `mermaid`） |
| `--focus <token>` | 将依赖图限定为单个 token 及其闭包范围 |
| `--direction <ancestors|descendants|both>` | 闭包遍历方向（默认为 `both`） |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

调用托管应用上的 RPC 方法：

```bash
omnitron exec api users findById u_42
```

参数在格式符合 JSON 时会被解析为 JSON，否则作为字符串处理。

### `omnitron env <app>` {#omnitron-env-app}

显示应用解析后的环境变量（已合并项目级、技术栈级及单应用级覆盖配置），默认会对密钥值进行脱敏处理。支持 `--json`。

| 选项 | 作用 |
| --- | --- |
| `--reveal` | 以明文显示密钥值（仅限 `admin`；会调用 `OmnitronDaemon.revealEnv` 并在审计日志中记录一条条目） |

## 远程守护进程 {#remote-daemons}

对本地节点和远程节点使用相同的[角色与进程检查](#check-a-running-node)。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 注册远程节点（默认端口为 `9700`） |
| `omnitron remote remove <alias>` | 取消注册 |
| `omnitron remote list` | 列出已注册的远程节点 |
| `omnitron remote status <alias>` | 检查运行中的角色、所有者观测状态及应用进程 |

## 机群操作 {#fleet-operations}

跨所有远程节点（以及本地守护进程）执行聚合操作。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron fleet status` | 查看整个机群的状态 |
| `omnitron fleet health` | 查看整个机群的健康状况 |
| `omnitron fleet metrics` | 查看整个机群的聚合指标 |

对于已注册的 Linux 系统，请参阅[交付与切换](./cluster.md#linux-system-delivery)。
对于应用资产，请参阅[网关暂存与发布](./releases.md#prepare-gateway)。

## 集群（Leader 选举） {#cluster-leader-election}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron cluster status` | 查看已确认的权威节点、原因、租约新鲜度、epoch 以及受接收方隔离保护（recipient-fenced）的操作。支持 `--json` |
| `omnitron cluster step-down` | 以管理员身份释放当前租约 |

集群操作要求在守护进程配置中设置 `cluster.enabled: true`。

## 密钥（静态加密） {#secrets-encrypted-at-rest}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron secret set <key>` | 通过隐藏终端输入或标准输入（stdin）保存密钥 |
| `omnitron secret set <key> --stdin` | 显式从标准输入读取，适用于自动化场景 |
| `omnitron secret get <key>` | 读取解密后的密钥 |
| `omnitron secret list` | 列出所有密钥名称（隐藏密钥值） |
| `omnitron secret delete <key>` | 删除指定密钥 |

守护进程会将加密信封（encrypted envelope）存储在其 SQLite 状态存储中；此前的 `~/.omnitron/secrets.enc` 仅作为旧版迁移来源。运行中的守护进程独占对密钥库的写入权；被拒绝的 RPC 写入绝不会回退为直接修改文件。

省略密钥值即可在终端中以无回显方式输入，或通过标准输入（stdin）从安全来源传入。输入大小上限为 64 KiB，末尾的单个 LF 或 CRLF 换行符会被移除。空输入以及同时提供位置参数和 `--stdin` 的冲突来源会被拒绝。位置参数传值仍保持兼容，但会发出警告，因为 Shell 历史记录和进程参数可能会泄露密钥。`secret get` 会按设计直接打印密钥明文，请仅在确实需要该输出时使用。

应在项目配置中保留密钥引用，例如 `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`。引用机制可以限制具体由哪个应用接收该密钥值。切勿将凭据写入源码文件、前端构建产物或命令行参数中。静态加密并不能免除对密钥库口令、状态备份以及主机账户本身的保护责任。

远程部署通过 Xec 的 SSH stdin 通道发送解析后的配置和迁移环境，而非将凭据嵌入命令行参数中。现有的部署租约仍会对这些操作进行隔离保护。节点配置会落盘为私有权限文件（0600），使应用能够独立于控制器重启；该主机的管理员可以读取这些文件。迁移输出会经过通用诊断脱敏器处理，但应用本身仍需避免自行打印密钥值。失败或中断的迁移不会自动重试：请先检查其台账记录，再决定是否重新执行。

## 部署 {#deployment}

### 项目部署 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` 会执行已注册的单步部署流水线（依据 `OMNITRON_DEPLOYMENT_TARGET` 进行校验——请参阅[验证部署回执](./releases.md#deployment-target)），或执行原生的经审核不可变发布版本替换：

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

你也可以直接通过 `omnitron stack start <project> <stack> --release <id>` 部署或回滚已构建的发布版本。回退到上一版本只需使用上一个版本的 ID 并走相同的审核工作流即可。对于本地技术栈，请参阅[固定本地技术栈版本](./releases.md#pin-a-local-stack)。

`omnitron deploy app` 和 `omnitron rollback` 作为保留的拒绝命令存在：它们会以非零退出码退出且不会变更任何应用，因为此前的单应用路径既无法安装指定版本，也无法恢复早期构建产物。相应的 RPC 变更操作同样会在修改数据库或进程之前予以拒绝。

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

仅构建应用产物而不进行分发或启动。若需构建包含源码提交、清单（manifest）及门禁检查的完整发布版本，请使用 `omnitron release build`。

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

显示本机上所有 Tor 容器的 Tor 隐藏服务 onion 地址，或限定查询单个 `[project]` 和 `[stack]`。支持全局 `--json` 选项。

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 基础设施 {#infrastructure}

管理根据各应用的 `omnitronConfig.infrastructure` 配置制备的基础设施容器（Postgres / Redis / MinIO / 自定义）。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron infra up` | 制备并启动所有基础设施服务 |
| `omnitron infra down` | 移除由当前独立配置所拥有的容器并保留其数据卷。旧版 `--volumes` 选项已被拒绝。 |
| `omnitron infra status [--stack <project>/<stack>]`（别名 `infra ps`） | 检查当前主机，或解析已注册的技术栈并显示其本地容器或远程各节点的观测状态。[读取资产清单](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 查看单个或所有基础设施服务的日志 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 打开本地技术栈的 PostgreSQL 交互终端或执行单次 SQL。该命令会返回客户端的退出状态码。 |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 打开本地技术栈的 Redis 交互终端，或在指定数据库中执行一条 Redis 命令。 |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | 指定 `--stack` 时，通过已注册的技术栈所有者（`OmnitronProject`）对迁移进行审核（`--dry-run`）、执行（在使用 `--keep-infrastructure` 停止应用后配合 `--review` + `--request-id`）或检查状态（`--status`）。未指定 `--stack` 且处于独立生态环境中时，按依赖顺序运行工作区的 `pnpm run migrate` 脚本。请参阅[数据库迁移](./migrations.md#preview-and-diagnosis)。 |
| `omnitron infra reset --yes` | 使用现有数据卷重建所拥有的容器。 |

直接变更基础设施需要处于独立（standalone）安装模式下。对于声明了命名技术栈的项目，请使用项目与技术栈生命周期来制备或移除容器。已纳管节点需要通过集群生命周期协议完成准入。直接容器操作会在移除前校验所有权并使用实际观测到的 Docker ID。

## 流水线（Xec 自动化） {#pipelines-xec-automation}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron pipeline check <file>` | 离线校验 JSON 定义及其依赖图 |
| `omnitron pipeline list` | 列出所有流水线 |
| `omnitron pipeline show <id>` | 查看单个定义及其当前修订版本 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | 创建 JSON 定义，或在不覆盖并发编辑的情况下替换其已审阅的修订版本 |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | 持久化一个稳定的已审阅请求，但不执行它 |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 认领并一次性启动已准备的请求 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 从已审阅的检查点继续执行，而不重放已完成的工作 |
| `omnitron pipeline reconcile <runId>` | 查看远程启动回执，而不派发新工作 |
| `omnitron pipeline run <id> [--params-file <file>]` | 读取当前修订版本并提交执行 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 查看步骤、尝试记录、状态、保留的输出以及可选的 shell 回执校验结果 |
| `omnitron pipeline cancel <runId>` | 请求取消并等待其所属的执行结束 |

所有流水线 RPC 方法均需要 `admin` 权限。参数作为数据传递，而非源码替换。失败、已取消或已中断的运行都会使状态命令返回非零退出码。有关定义、限制和恢复行为，请参阅 [Xec 自动化](./automation.md)。

## 备份 {#backups}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron backup create [database]` | 备份单个数据库；不带参数时备份本地所有已置备的栈数据库 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 捕获单个存储桶的当前对象内容 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 捕获单个栈的 Onion 身份密钥 |
| `omnitron backup full` | 遍历此主机上的栈数据库、已声明的 MinIO 存储桶、Tor 密钥和守护进程状态 |
| `omnitron backup list` | 列出备份及其 ID、栈、目标和存储桶 |
| `omnitron backup restore <id>` | 恢复到记录的原始位置 |
| `omnitron backup schedule <target> <cron>` | 为单个数据库、`all`（所有数据库）或 `full`（完整遍历）配置定时任务 |
| `omnitron backup schedules` | 显示已配置的定时任务、其最近结果及下次运行时间 |
| `omnitron backup unschedule <target>` | 移除定时任务 |

若要将某个本地数据库从定期 `all` 或 `full` 遍历中排除，请在拥有该定时任务的守护进程上配置[定时数据库排除](./configuration.md#scheduled-database-exclusions)。`omnitron backup schedules` 会标出仅支持手动备份的数据库。其 JSON 输出包含已加载的 `scheduledDatabaseExclusions` 以及每次遍历的 `excludedDatabases`。手动执行 `omnitron backup create catalog/dev/cache` 仍会捕获所选数据库。

进行资源备份时请明确指定项目和栈。在应用写入端停止期间保留的基础设施仍然可寻址。守护进程会验证容器归属并使用其不可变 ID。归档索引会记录项目、栈和存储桶；当原始位置不可用时，恢复操作会直接拒绝，而不会改选其他栈。不含源元数据的旧版归档要求本地有且仅有一个符合条件的目标。旧版对象归档默认指向 `storage` 存储桶。

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

创建和恢复操作均需要管理员权限。CLI 和 Console 客户端共用 `OmnitronBackups` Netron 契约；`createArtifactBackup` 接受 `{ project, stack, kind: 'storage-objects', bucket }` 或 `{ project, stack, kind: 'tor-keys' }`。

`full` 遍历会独立报告每个目标的结果，包括未声明的存储桶清单以及失败情况。它涵盖接收请求的守护进程上已置备的资源，不会自动联系远程守护进程。MinIO 存储桶清单来自栈中声明的 `buckets`。显式产物捕获则可以指定同一已置备服务上的其他存储桶。

对象内容会以受限并发度流式传输通过共享备份流水线。每次操作都拥有私有的凭据目录；凭据不会出现在主机命令参数中。只有在传输和归档校验完成后，快照才会发布。复制期间清单发生变化、存在不受支持的对象名称或在可移植文件系统上发生名称冲突时，都会导致操作显式失败。

这些对象归档仅保留当前字节数据，不包含 S3 版本历史、策略、对象元数据或标签。完整遍历并非跨服务的原子快照；当需要保证应用一致性时，请先暂停写入端。恢复操作会覆盖已归档的键，保留其他键不变，并要求目标存储桶已存在。如果恢复过程被中断，请先对目标端进行核对协调，再恢复写入端运行。

数据库转储使用私有暂存文件，并为本地进程、压缩、文件写入和发布设置统一的截止期限。每次转储或恢复的默认数据库传输时间预算为 30 分钟，可按[数据库备份策略](./configuration.md#database-backup-policy)中的说明在各个守护进程上配置。目标文件以独占方式创建，绝不会覆盖已有文件。在确认发布成功之前，会先同步文件内容及其所在目录。如果无法确认发布或索引状态，系统会保留已完整的目标文件，并在错误中指出该文件及不确定之处。请在重复操作之前先检查该路径和备份索引。

只有在 SQLite 索引持久确认了相同的标识和元数据之后，才会移除历史 `.meta.json` 记录。若发生数据库错误、记录冲突或文件移除失败，系统会保留源文件以便后续重试。这能保护索引的一致性，但并不验证归档是否能够成功恢复其应用数据。

请求失败、部分捕获以及空捕获遍历都会返回非零的 CLI 退出状态码。恢复和定时任务变更需要明确的成功确认。只读命令会区分缺失诊断数据与空索引，并且在没有任何备份或定时任务时仍会显示未覆盖的栈。先前失败的定时遍历在后续成功的状态查询中仍会以警告形式呈现。

`omnitron backup schedules` 会在定时任务及其最近结果旁报告实际生效的数据库传输时间预算；`--json` 会返回相同的诊断数据。超出预算属于操作失败，绝不会被视为成功的部分备份。PostgreSQL 恢复操作会忽略个人 `psql` 启动文件，并在遇到第一个 SQL 错误时停止。SQL 错误和超时都不会回滚已应用到目标库的语句：整个恢复并非单个事务。在决定再次恢复或采取其他方式恢复之前，请保持写入端停止并检查目标端状态。

本地 Docker 客户端退出并不证明其容器内命令已经停止。流水线会报告未解决的清理状态，而不会声称进程已终止。数据库时间预算适用于此守护进程上的每次 PostgreSQL 转储或恢复；S3 传输和 Tor 归档另有独立的限制。按数据库覆盖配置以及经过验证的容器内 exec 终止功能尚未实现。

### 查看并核对协调单个操作 {#backup-operation-recovery}

**自 Omnitron 0.4.13 起可用。** 这些命令暴露了现有的 `OmnitronBackups` 操作契约。它们与控制器使用相同的回执，不存在独立的 CLI 作业注册表。

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` 会列出未完成的备份和恢复尝试。传入完整的 UUID 时，它会读取该次尝试及其终态历史记录。查看操作是只读的。取消和核对协调操作需要管理员权限以及所查看的精确修订版本号。使用过期的修订版本号会直接失败，而不会自动获取新版本并重试该操作。

`reconcile` 会观察同一执行过程，绝不会重复执行转储或恢复。`cancel` 会请求所属方停止该次尝试并等待其有限时长的确认。成功的核对协调可能会返回一个**失败**的备份：这表示已确认其执行已停止，而非创建了归档。未完成或未知的结果会返回非零退出码和 `BACKUP_OUTCOME_UNCONFIRMED`，并在 JSON 错误中包含完整回执。未经审阅的尝试会保留其资源占用声明。在未确认创建完成的情况下，这两个命令都不会将不完整的归档提升为正式归档，也不会凭空生成容器 ID。

在包含 `982499fb` 构建的后端中，超时的数据库传输会带有错误码 `BACKUP_DEADLINE_EXCEEDED`。在采取操作前请先读取其 `state`。`failed` 回执确认执行已经结束；`unknown` 回执则表示已超过截止期限，执行仍需核对协调。操作 UUID 会将回执关联到包含传输阶段和归档字节数的守护进程诊断信息。在更早的构建版本中，当回执仅报告 `BACKUP_FAILED` 时，请查找对应的定时遍历记录或守护进程错误日志。

### 审阅未知状态的备份 {#backup-unknown-review}

**自 Omnitron 0.4.13 起可用。** 当执行器核对协调无法确定数据库备份的结果时，管理员可以使用 `omnitron backup acknowledge` 允许发起新的备份，而无需断言旧备份是成功、失败还是已停止：

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

该命令会在原始回执中记录经过身份认证的操作者、原因、时间戳以及已审阅的修订版本。其状态仍保持为 `unknown`，不会产生完成证明或经过认证的归档。现有归档和未解决的暂存文件均保持原样。旧的操作 ID 不能再次运行。**新的**备份 ID 可以占用该数据库，但在原生核对协调确认旧执行已停止或不存在之前，对该资源的恢复及其他操作仍会被阻塞。当控制器仍拥有该次尝试或正在准备运行时交接时，会拒绝审阅。`backup operations` 会继续显示已审阅的未知状态尝试。

零退出状态码仅确认审阅已提交。如果响应被中断，请查看原始回执，而不要使用更新的修订版本重复提交该决定。取消和核对协调操作仍保留各自的结果检查。

对于早于此 RPC 版本的控制器，`--offline` 会使用相同的操作日志。它要求所有托管服务已通过正常生命周期停止、具备所记录所属方的正常关闭及原生进程证据，且所选运行时支持备份审阅。该命令本身**不会**停止服务。在执行此路径前请准备好维护窗口和回滚方案；在支持该功能的控制器上，正常的在线命令无需停机。

一旦记录了审阅，运行时选择、后端替换和恢复操作都会拒绝无法保留其历史记录和恢复限制的控制器。即使应用发布版本或执行所属方回退到先前版本，回滚也必须保留兼容的后端。这是一项准入决策，而非对缺失执行回执的修复。

定时任务会在守护进程重启后保留；在守护进程停机期间不会运行。正在进行的捕获、恢复和定时保留任务会阻塞后端交接。准备阶段会暂停定时任务准入，而中止交接后会重新启用已持久化的定时任务。

Omnitron 0.4.9 还对显式的 `OmnitronBackups.deleteBackup` 操作进行了隔离保护。归档移除是异步进行的，因此大文件删除不会阻塞 RPC 或心跳。同一归档的恢复和删除会串行执行，而相互独立的归档之间互不影响。只有在文件及其索引条目均被移除后，删除才会被确认。若发生失败，在重试前请先检查报告的 ID：文件可能已经不存在，而索引中仍保留着未完成的清理状态。列出操作绝不会隐式完成该删除。

## Kubernetes {#kubernetes}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | 列出 Kubernetes Pod |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 扩缩 Deployment 副本数 |

## 节点（基础设施主机） {#nodes-infrastructure-machines}

注册物理机或虚拟机用于集群操作和远程部署。与 `remote daemons` 不同——节点是可能运行也可能不运行守护进程的 SSH 目标主机。

| 命令 | 作用 |
| ------- | ------ |
| `omnitron node list`（别名 `ls`） | 已注册的节点及最近观测到的连通性。`--json` 会在 `data.nodes` 中返回完整 ID。 |
| `omnitron node add ...` | 注册节点（参数见下文） |
| `omnitron node update <id> ...` | 更新节点 |
| `omnitron node remove <id>`（别名 `rm`） | 移除节点 |
| `omnitron node check [id]` | 连通性检查（若省略则检查所有节点） |
| `omnitron node ssh-keys` | 列出 `~/.ssh/` 中可用的 SSH 密钥 |
| `omnitron node reconcile <node>` | 检查历史未验证指标；仅限管理员操作 |
| `omnitron node alert-drill <node> [--reconnect]` | 从单个已纳管的 worker 排队并验证一次[标记测试告警事件](./observability.md#alert-drill)。需要管理员权限。 |

使用 `omnitron --json node list` 进行集群自动化。每个节点都包含其完整 ID、端点、运行时、标签以及最近状态。状态为 null 表示控制器尚未观测到状态。该命令同样适用于旧版控制器。

用于解析原始节点检查结果的浏览器和 CLI 工具可以从 `@omnitron-dev/omnitron/node-check` 导入 `omnitronFinding`、`NOT_RUNNING`、`NOT_INSTALLED` 以及 `OmnitronCheck` / `OmnitronFinding` 类型。它会将每项观测结果分类为 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`，从而避免将 SSH 超时或格式异常的输出误判为 `not-installed` 或 `not-running`。

对于 SSH 密钥认证，节点注册表会保存文件引用或加密后的私钥。读取或编辑节点时，内联密钥会显示为 **Keep stored key**（保留已存储密钥）。更改节点的主机、端口或 SSH 账号时，需要显式选择凭据。现有的内联密钥会在启动期间迁移至保管库（vault）。如果保管库不可用，系统会保留原凭据用于恢复，控制器也会报告待处理的迁移。

`node reconcile` 在未指定 `--restore` 时为只读操作。它会使用原始时间戳、数值和归一化标签，将保留的源端样本与 PostgreSQL 进行比对。匹配的样本会被复用；缺失的样本则通过 Titan 的持久化存储事务进行恢复。源端仅在该事务提交后才会接受确认回执。

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` 默认为 `1`，有效范围为 `1..2000`；每页最多包含 256 个条目且不超过 2 MiB。JSON 输出包含计数、未解决的源端行以及 `continuation` 对象。可以使用 `--after`、`--through` 和 `--epoch` 分别续传其中的 `after`、`through` 和 `epoch`。确认失败后，使用相同的游标重试即可。重复执行已完成的修复不会产生新的样本。

源端必须支持对账协议。没有未验证条目的旧版节点会将其作为空操作响应。对于存在数据缺口的旧版节点，请准备兼容的更新或经审核的维护 worker；该命令不会静默执行 SSH 代码。请参阅[历史对账](./cluster.md#reconcile-historical-metric-receipts)。

### `omnitron node add` 参数 {#omnitron-node-add-flags}

| 参数 | 必填 | 默认值 |
| ---- | ---- | ------- |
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

使用 `--ssh-secret-stdin` 时，交互式终端会显示掩码输入提示：按 **Enter** 提交密码或密钥口令，按 **Ctrl+C** 取消且不修改节点。管道输入会持续读取直到 EOF；末尾的单个 LF/CRLF 会被移除，而空格会被保留。输入大小上限为 64 KiB。敏感凭据绝不会作为命令行参数传递。

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

在 `node update` 中，除非通过 `--ssh-auth` 显式变更认证方式，否则传入的凭据归属于节点已注册的认证方式。因此，现有的密钥认证节点无需重复指定 `--ssh-auth key` 即可接收密钥口令。

## Webapp（控制台 UI） {#webapp-console-ui}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron webapp build` | 构建 React + Vite 资源包 |
| `omnitron webapp start [-f]` | 启动控制台并启用自启动；`-f, --force` 会显式替换归属当前实例的容器 |
| `omnitron webapp stop` | 停止当前实例的控制台并禁用自启动 |
| `omnitron webapp status` | 读取容器状态和已发布的访问地址 |
| `omnitron webapp open` | 打开控制台；如有需要会临时启动它，但不会更改自启动设置 |

Omnitron 0.4.13 为 CLI 和守护进程提供了统一的控制台生命周期管理。`start` 使用提供服务的守护进程的本地管理员套接字及其配置的端口和发布策略。`status` 和 `stop` 会独立检查 Docker，因此后端故障不会阻碍停止其控制台。正在进行的已审核运行时更新会保留控制台变更权限，直到其回执进入终态。这些本地生命周期操作使用原生 macOS/Linux 锁机制。

这五个命令均支持全局 `--json` 参数。`build` 输出包含 `distPath` 和 `durationMs`；构建器子进程的输出会被捕获。`start` 会报告观测到的 `running`、`healthy`、`port`、`url` 和 `autoStart`；`stop` 会报告 `stopped` 和 `autoStart`。`autoStart` 为 null 表示不存在可更新的已保存守护进程配置。`open` 会等待系统浏览器启动器，并报告 `browserOpened` 以及此前是否启动了控制台。

生命周期错误会区分 `outcome: "not-started"`（例如守护进程不存在）、`"unknown"`（容器操作失败且可能产生了部分变更）以及 `"applied"`（控制台操作已完成，但后续步骤（如打开系统浏览器）失败）。`applied` 结果不会回滚。重试前请先检查 `omnitron --json webapp status`。


## 知识库（MCP） {#knowledge-base-mcp}

| 命令 | 作用 |
| ------- | ------ |
| `omnitron kb mcp` | 为 AI 助手启动 MCP stdio 服务器 |
| `omnitron kb index [--full] [--watch]` | 重建知识库索引 |
| `omnitron kb status` | 查看知识库索引健康状态与统计信息 |
| `omnitron kb query <question>` | 测试知识库查询 |

## 退出码 {#exit-codes}

| 退出码 | 含义 |
| ---- | ------- |
| `0`  | 成功 |
| `1`  | 一般性失败（RPC 错误、配置错误、未通过检查门禁或存在阻塞项） |
| `2`  | 守护进程不可达、`JSON_OUTPUT_UNSUPPORTED`、`migrate verify` 校验和不匹配，或 `stack diagnose` / `release status` 证据不完整 |
| `3`  | 鉴权失败 |
| `130` | 被 `Ctrl+C`（`SIGINT`）中断 |

结合 `--json` 输出，这些退出码足以驱动任何 CI 或智能体流水线。

## 实用技巧 {#tips}

- **`omnitron --json status | jq ...`** — 通过管道传给 jq，用于任何可脚本化的检查。
- **`omnitron logs my-app -f --grep error`** — 按热点模式缩小实时日志跟踪范围。
- **`omnitron exec my-app users findById '"u_42"'`** — 注意参数使用了带引号的 JSON 字符串。
- **在 `up` 之前先执行 `omnitron status`** — 检查当前正在运行的内容，避免意外重复启动。
- **在智能体工作流中使用 `omnitron --json`** — 切勿解析带样式的终端输出，该格式并不稳定。

## 发布版本 {#releases}

`omnitron release` 会基于项目和运行时提交构建并验证产物。关于构建、证明（attestation）、产物库传输及保留策略命令，请参阅[发布与验证](./releases.md)。

使用 `omnitron release status <project>` 可以查看当前栈状态、节点可达性、应用数量以及最近记录的部署信息。`--json` 携带相同的证据。退出码 `2` 表示结果不完整，包括未报告当前发布版本标识；绝不能将其视为“未部署任何内容”。`release list` 和 `show` 描述的是控制器产物及审计历史，并不代表这些产物当前正在运行。

`omnitron release status <project> --inspect-installed` 会对每个栈保留的归档包、引导程序及上报的框架构建版本执行显式的只读检查。它不会重启应用，也不会更改其启动证据。归档 SHA-256 和字节数会标识每一个匹配的目录发布版本；任何修改、歧义匹配以及不可用的节点后端都会如实呈现。JSON 输出将这些结果保留在 `installed` 字段中，与已验证的启动回执和审计历史分开存放。引导程序匹配仅属于部分校验，不能证明所有已安装或已加载的代码都一致。该操作对只读观察者（viewer）开放，并受节点、归档数量与时间限制约束。

## 其他运维命令 {#additional-operational-commands}

| 命令 | 行为与重要选项 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 在远程栈上运行项目的账户工具。`--username` 创建账户并将生成的密码存储在保险库中；`--show` 和 `--census` 用于检查账户信息。`--remove` 需要提供账户 ID。角色模型和工具实现由项目自行提供。 |
| `omnitron stack maintenance <project> <stack> [action]` | 默认读取网关维护锁。`on --minutes 15` 设置有时限的锁；`off` 释放该锁。 |
| `omnitron remote restart <alias> <app>` | 重启已注册远程守护进程上的指定应用。 |
| `omnitron fleet rollout import <runtimes...>` | 在控制器账户下准入已封装的 Linux 构建产物。重复导入相同产物时将复用不可变目录条目。 |
| `omnitron fleet rollout builds` | 列出目录中的提交、架构、Node 版本和摘要。支持 `--json`。 |
| `omnitron fleet rollout plan <commit> [nodes...]` | 保存批次并开始准入验证。`--stage` 分发匹配的目录构建产物。`--apply` 在所有节点通过验证后提交计划。`--wait` 持续跟踪验证或激活进度。使用 `--request-id <uuid>` 可实现幂等提交。 |
| `omnitron fleet rollout apply <id>` | 按计划顺序启动已审阅的托管后端更新。 |
| `omnitron fleet rollout status [id]` | 读取已保存的计划及每台服务器的执行结果。使用 `--wait` 可持续跟踪进度。 |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 根据当前节点证据核查状态不确定的结果（针对较新的已封装提交进行对账时，请使用 `--superseded-by`）。 |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 在远程节点或本地（`--local`）跨版本保留不可变静态资产池。请参阅[不可变静态资产池](./releases.md#immutable-static-asset-pools)。 |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 用于对旧版基础设施绑定执行双向 Ed25519 + X25519 审批的本地 Unix 套接字托管工作流。请参阅[保留的基础设施绑定](./infrastructure.md#retained-infrastructure-bindings)。 |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 检查本地安装的 Agent Studio 提供商 CLI 及适配器就绪状态。 |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 将本地订阅适配器连接到项目工作区或规划室。请参阅 [Agent Studio](./studio.md)。 |
| `omnitron fleet upgrade [nodes...]` | 在已注册节点上构建并安装 Omnitron。建议先使用 `--dry-run`；`--keep` 控制保留的版本数量。如果工作区存在未提交修改，需要使用 `--allow-dirty`。 |
| `omnitron secret generate <key>` | 在不打印密钥值的情况下生成保险库密钥。`--bytes` 支持 16–1024，默认值为 32；`--encoding` 支持 base64、base64url 或 hex。 |
| `omnitron secret copy <from> <to>` | 在不打印值的情况下在保险库键之间复制值。 |
| `omnitron secret rotate-rpcauth <passwordKey>` | 生成配对的 RPC 密码和 bitcoind 认证值。需要指定 `--user-key` 和 `--auth-key`。 |
| `omnitron infra inspect <project/stack>` | 检查远程主机服务而不做任何更改。支持可重复的可选选择器：`--unit`、`--path`、`--snap`、`--config`。凭据配置键会被拒绝读取。 |
| `omnitron audit` | 按时间倒序列出控制平面变更。可使用 `--action`、`--resource`、`--actor` 和 `--before` 进行过滤。使用 `--before-id <entry-id>` 继续翻页；请勿同时组合这两个游标选项。`--limit` 支持 1–500，默认值为 50。 |

账户清理模式由项目工具提供：`--leftovers` 执行盘点，
`--leftovers rehearse` 在可回滚的事务中预览清理操作，
而 `--leftovers apply` 则请求提交清理。在执行清理前，请先检查盘点结果和项目策略。

集群计划回执会公开每个目标的 `backupOperations`。CLI 和 Console 会在应用计划前显示它们的 ID、修订版本和资源。已完成的归档仍保持可用。已结束的尝试无需取消；发生变更或新增的活跃尝试需要重新审阅。自动回滚无权取消在规划之后启动的备份。

## 集群恢复与主机入口 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` 请求所选节点根据回执恢复一次捆绑包激活。请使用相关操作生成的回执；恢复操作既不是全新发布，也不是用于部署任意文件的命令。

`omnitron infra ingress` 独立于应用栈管理主机自有入口（host-owned ingress）。由清单驱动的操作使用 `expectedGeneration` 进行比较并交换（CAS）检查，因此过时的计划无法覆盖较新的所有权状态：

- `omnitron --json infra ingress configure <host.json>` — 一次性不可变主机代理配置
- `omnitron --json infra ingress status` — 读取已配置和观测到的代次（generation）、`ownerRevisions` 以及 `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — 只读准入检查（`nativeConfigValidated: false`）
- `omnitron --json infra ingress validate <manifest.json>` — 不可变暂存 + 真实 `nginx -t` 验证（`nativeConfigValidated: true`，返回 `ownerRevision`）
- `omnitron --json infra ingress apply <manifest.json>` — 原子符号链接发布 + 回环确认（支持 `preparedOwnerRevision` 和初始旧版 `takeover`）
- `omnitron --json infra ingress remove <manifest.json>` — 移除一个 `(project, stack, app)` 所有者
- `omnitron --json infra ingress restore <manifest.json>` — 使用 `fromGeneration`、`expectedGeneration` 和 `expectedOwnerRevision` 回滚一个所有者
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 在其他租户加入前，回滚初始序列为 1 的旧版源站接管
- `omnitron --json infra ingress recover` — 对中断的发布或接管日志执行对账恢复

有关清单模式和接管前提条件，请参阅[主机自有公共入口](./infrastructure.md#host-owned-public-ingress)。

对于受控维护窗口，请保留所有者的域名、TLS 和保留端口，并在每条路由的 locations 中使用 `[{ "path": "/", "deny": 503 }]`。在更改其服务或静态挂载之前，先执行验证并应用。HTTPS 将返回 `503`、`Retry-After: 60` 和 `Cache-Control: no-store`；其他所有者的路由保持不变。请保留先前的代次和维护所有者修订版本，以便后续执行 `infra ingress restore`。仅在私有就绪检查通过后再开放流量。恢复入口仅变更路由，不会更改应用进程或数据。维护状态在守护进程重启后依然持续生效，直到显式执行发布或恢复操作为止。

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

有关密码输入、账户分页和原子角色变更，请参阅 [Console 访问](./access.md)。有关独立验证的主机指纹固定（host pins）、会话所有权及 `Ctrl+]` 断开连接，请参阅 [SSH 工作区](./terminal.md)。

| 命令 | 结果 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 在离线调试主机上对已审阅的登记信息进行签名。提供 `--key-file` 和 `--output` 以写入公开的已签名登记文件。[所有者恢复](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 来自运行中守护进程的有效 RPC 权限 |
| `omnitron access users` | 安全的账户目录，附带延续游标 |
| `omnitron access create` | 创建一个账户，从隐藏提示符或标准输入（stdin）读取密码 |
| `omnitron access role` | 比较并交换（CAS）角色变更与会话吊销 |
| `omnitron access revoke` | 吊销账户的会话 |
| `omnitron node ssh-key` | 检查或显式信任主机指纹 |
| `omnitron node ssh` | 通过 Xec 建立交互式 Shell |
| `omnitron terminal list` | 列出当前调用方拥有的会话 |
| `omnitron terminal close` | 关闭拥有的终端 |

## 文件工作区 {#file-workspace}

`omnitron files` 共用经过审计的 Console 文件服务。命令包括 `roots`、`archive-formats`、`list`、`stat`、`read`、`save`、`mkdir`、`rename`、`trash`、`trash-list`、`restore`、`copy`、`transfers`、`pause`、`resume`、`cancel`、`upload`、`download`、`upload-status`、`upload-finish` 和 `upload-abort`。所有命令均支持 `--json`；带校验的变更操作使用观测到的 `--version`。对于单个目录，`copy --archive-format <format> --archive-output archive|directory --archive-name <name>` 可显式选择输出为归档文件或恢复后的文件夹；`archive-formats --node <source> --to-node <destination>` 用于探测节点对支持的格式。有关标志、示例、所有权、限制与恢复，请参阅[文件工作区](./files.md)。

栈停止/状态的 JSON 输出包含带有逐节点确认信息的持久化 `stopOperation`。
丢失的响应会被视为未确认，CLI 将以失败状态退出，直到每个必需节点都确认停止为止。
有关重试、现有分配绑定和升级前提条件，请参阅[已确认的栈停止](./projects.md#confirmed-stack-stops)。

## 另请参阅 {#see-also}

- [架构](./architecture.md) — 各组件的职责说明
- [守护进程](./daemon.md) — `up` / `down` 的实际行为
- [服务参考](./services-reference.md) — 每条 CLI 命令所针对的 RPC 接口
- [Console](./console.md) — 对应的图形界面
