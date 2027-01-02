---
id: "zh/omnitron/backend-handoff"
slug: "/zh/docs/omnitron/backend-handoff"
title: "后端替换"
description: "在常驻所有者保留应用进程的同时替换控制面。"
locale: "zh"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# 后端替换 {#backend-replacement}

常驻执行将后端与拥有应用进程的进程分离。`omnitron backend upgrade` 会在常驻所有者保留应用 PID、进程池、本地拓扑路由、监听器以及磁盘日志采集的同时替换后端。替换期间 CLI 和 Console 请求会暂停，并在之后重新连接；这并非无中断的控制面可用性。

常驻执行在 POSIX 上为可选启用模式。它支持非托管运行，也支持为执行所有者和后端守护进程（guardian）配置独立的操作系统服务。旧版单服务布局会被拒绝：分离出一个子进程并不能建立独立的服务所有权。替换所有者或其 Node 运行时仍然需要应用维护窗口。

有关所有者、守护进程、节点拓扑和 Console 术语的直观介绍，请先参阅[架构指南](./architecture.md)。

## 选择更新机制 {#choose-the-update-mechanism}

| 用途 | 入口点 | 边界 |
| --- | --- | --- |
| 更新本地监管、Console 和已记录的栈 | `runtime update prepare` / `apply` | 审查完整的本地计划，并可能重启其列出的应用；参阅[本地运行时更新](./cli.md#local-runtime-updates)。 |
| 替换本地常驻后端 | 通过本地监管器执行 `backend upgrade <sealed-dist>` | 保留所有者和应用进程。机群（fleet）无法更新发起该操作的控制器。 |
| 替换远程托管后端 | `fleet rollout` 或 Console 的 **节点 → 托管后端更新（Nodes → Managed backend updates）** | 使用封装构建以及在 CLI 和 Console 之间共享的单一持久回执。 |
| 引导较旧的独立守护进程 | 原生 `backend guardian prepare` 与经审查的 `apply` | 在使用 `kernelHandoff@1` 之前的独立合格窗口。保留所选的后端和所有者。 |
| 替换耦合主机的工作区包 | `fleet upgrade` 或 Console 的 **高级 · 工作区源码包升级（Advanced · workspace source bundle upgrades）** | 使用旧版主机/应用契约，且可能重启应用。独立监管的主机需要走托管后端路径。 |

从耦合守护进程首次过渡到独立所有者时，仍然需要应用维护窗口。无论是机群计划还是守护进程更新，都不会将应用所有权转移给新的所有者进程。

对于本地运行时更新，由 `prepare` 记录的每个应用的健康状态在 `apply` 和最终验收期间始终作为验收下限；回滚运行时产物校验会与消费者 SDK 和源码监听审查并行执行，从而在不串行化检查的情况下确保保留产物持续通过校验。复检发现健康状况恶化会在准入或进程变更之前拒绝此次更新，并保持已审查的计划不变。仅健康状况改善不会改变审查摘要。代次（generation）、配置、运行时角色和基础设施检查仍然适用；工作进程轮换仍可能使已审查的代次或清单失效。

最终验收在单一观察期限内涵盖所有角色、应用就绪状态、源码监听、保留的启动项、Console 以及原生基础设施。瞬态启动就绪状态与所有权冲突及未知结果不同。超时或丢失的观察会保留未确认的回执；使用 `runtime update reconcile <digest>` 可在不再次重启的情况下接收已完整观察到的服务候选版本。有关恢复决策和命令，请参阅[本地运行时更新](./cli.md#local-runtime-updates)。

原生服务安装会在后端 RPC 就绪之前返回。在经审查的启动观察期间，JSON 格式的 `status` 会报告 `DAEMON_UNAVAILABLE` 以及结构化的缺失状态（`stopped`、`stale`、`silent` 或 `unknown`）。前三种状态在共享期限内保持待定；未知的传输故障和身份冲突会中止验收。RPC 缺失绝不会被视为成功，也不构成启动另一个所有者的许可。

在当前的 `main` 分支上，冷启动通过与显式 CLI 命令相同的生命周期服务来负责创建 Console。经审查的计划会为更新选择目标 Console，并为恢复选择精确的上一版本 Console，即使临时恢复后端具有不同版本也是如此。此前已禁用的 Console 会保持禁用状态。运行时更新会观察这一结果，而不是发起一个相互竞争的 `webapp start`。热后端交接会保留正在提供服务的 Console。当恢复需要来自不同发行版的 Console 资源时，冷启动器必须声明 `coldConsoleProtocol: 1`。恢复流程会在停止候选版本之前验证该能力和保留的 Console 产物；较旧的不受支持的启动器会保留回执和进程以供排查。

当后端从未就绪时，恢复也必须能够正常工作。`xec update local-stage` 会构建并安装一个封装修复 CLI，而无需选中它或依赖正在提供服务的后端。该 CLI 可以在不激活自身运行时的情况下恢复更早的精确回执。在 macOS 上，一条受限的恢复路径会独立验证一个空置、空闲、无人认领的候选所有者、其守护进程、所选产物以及原生进程证据。它会在停止服务之前记录该即将退役的所有者，随后使用原计划的恢复方案。如果存在存活的后端、应用、工作进程、待处理操作或未知进程身份，该路径将被拒绝。回执绝不手动编辑，且常规的服务中后端恢复检查仍然有效。

在后端替换与恢复期间，本地更新的备份准入遵循持久化的原生回执。在终态回执持久化之后，调度任务会自动恢复，无需单独的释放通知。未知的备份操作会保留其资源占用声明；已完成的运行时更新不会解除这些声明。

请验证正在执行的更新工具是否实现了该契约，并检查独立观察到的运行时角色；仅准备或安装产物并不会激活它。

## 所有者兼容性 {#owner-compatibility}

兼容的 RPC 信封并不意味着兼容的生命周期行为。封装后端会声明其所需的所有者契约；所有者则会通告其实现的契约。当前的 `stackControl@1` 契约包含持久化的栈意图（stack intent）、准入屏障（admission fence）以及已确认的进程终止。栈停止与启动准入覆盖相同的完整栈前缀，包括具有旧版嵌套名称的保留应用。当父栈处于屏障保护状态时，监听和恢复机制无法重启此类应用。

可选的 `executionScopes@1` 所有者契约将该持久化机制复用于 `{ project, stack, application? }`。私有 Netron 操作 `inspectExecution`、`stopExecution` 和 `enableExecution` 会将应用停止绑定到其启动代次与父栈修订号。子级屏障在所有者重启后仍然有效；启用父级无法清除它。恢复子级需要其观察到的意图修订号。已安装栈的恢复会在启动任何进程之前拒绝被单独加设屏障的子级。较旧的所有者会在 RPC 或恢复状态变更之前被拒绝。

该契约是一个所有者原语。公开的具名 `stop` 操作仍可在不提交此持久化子级屏障的情况下控制当前执行；不得将其用于承诺启动恢复后的互斥性。此外，目前也没有用于在工作树与发行版之间切换单个应用的 Console 或 CLI 选择器。激活该能力需要一次独立于后端更新的所有者过渡。在降级所有者之前，请显式协调子级屏障：旧版所有者无法理解它们。

可选的 `stoppedStackReconciliation@1` 契约允许显式的本地栈启动去协调已停止栈的完整应用图，无论其来源是所选发行版还是已注册的开发配置。所有者会校验当前父级修订号、每个保留的代次以及不存在存活的进程句柄。它会撤销过时的源码监听，并仅退役不在所选图中的注册项。日志、发行版归档、基础设施以及其他栈均保持完整。停止与协调共享同一个执行中（in-flight）边界；并行启动无法重新打开该栈。

控制器会在持久化停止屏障之后提交其现有的 SQLite 发行版选择。写入失败、回复丢失或监听器故障会使栈保持在屏障状态，以便进行检查并显式重试或回滚。自动启动/恢复绝不会退役保留的注册项。该契约对于后端交接是可选的；较旧的所有者会继续支持未变更的栈成员关系，并在控制器更改选择之前拒绝图变更。更新所有者本身仍然需要应用维护窗口。参阅[更改本地栈的应用](./releases.md#changing-a-local-stacks-applications)。

在规划激活之前，请运行**候选版本的 CLI**，执行 `backend upgrade <sealed-dist> --check`。它会在委托给守护进程或排空后端之前，校验所选实例的所有者身份和契约。该检查在准备交接之前会再次运行，且候选版本在获取控制权之前也会独立验证其所有者。没有能力声明的较旧所有者无法满足新要求。版本不匹配同样会被拒绝；不会假定更大的版本号具有向后兼容性。

`backend status --json` 会公开 `execution.ownerCapabilities`。字段缺失表示后端未报告这些契约；空对象表示其所有者未通告任何契约。`handoffSupported: true` 描述的是移交机制，而非与所有未来后端的兼容性。如果缺少所需契约，请保持当前后端运行，并准备包含应用清单、就绪预算和回滚方案的受控所有者过渡。切勿通过替换活动文件或更改已通告的能力来绕过拒绝。

候选版本预检的超时时间为 30 秒。失败时会保留结构化的 `BACKEND_PREFLIGHT_*` 错误码，其中包含运行时哈希、子进程 PID、已耗时、最后报告的加载阶段、退出状态以及截断后的 stderr。CLI JSON 会保留通过 Netron 传输的相同错误详情。加载进度消息仅用于诊断：准入仍然需要成功的协议响应。阶段为 `not-reported` 的超时意味着未收到有效进度；这并不能确定具体原因，也不构成激活候选版本的理由。

热更新要求正在提供服务的后端及其守护进程支持 `backendHandoffReviewProtocol: 1`。`--check --json` 会返回一个只读准入结果，其中包含控制器身份、生效配置摘要以及精确的备份尝试记录。当恢复处于 `pending` 状态时，它可以检查已知的归属备份；但它不会发布就绪凭证、取消任务或授权退役。未知结果、恢复操作以及外部操作仍然会阻塞审查。

独立的 `backend upgrade` 是一个即时操作：它会在该次调用中获取新的准入结果。单独的 `--check` 仅作检查之用，并非已保存的批准。机群和 local-sync 计划则会在多次调用之间保留其经审查的准入结果。

应用准入时会使用备份操作日志的比较并交换（compare-and-set）修订号检查。已完成审查的尝试会直接被观察到而不会重放。新的尝试或变更的活动修订号需要重新生成计划。在排空之后，控制器会冻结其检查点，并将注册表、生效定义、已解析的基础设施声明与原生 ID、执行环境、所有者授权以及应用清单与审查结果进行比对。候选版本会在退役之前对照该精确冻结的检查点检查原生基础设施。丢失的 prepare 确认不会重试：继续之前请先检查原始票据和检查点。

## 首次切换 {#first-transition}

在规划更新之前，请先运行 `omnitron backend status --json`。`mode: coupled` 表示后端直接持有其工作进程。这些运行中的派生进程（fork）和线程无法在不改变其生命周期的情况下转移到另一个父进程。**首次切换需要一次受控的应用重启。** 在排空或停止任何进程之前，升级命令会拒绝旧版守护进程。

在获批的维护窗口期间，请保留当前配置、项目注册信息、运行中实例清单以及先前的构建产物。将以下内容合并到现有守护进程配置中，切勿替换其身份验证或访问控制设置：

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

该目录必须归守护进程用户所有，权限模式为 `0700`，且路径长度需足够短以容纳 Unix 套接字路径（生成的最长套接字路径不得超过 100 字节）。检查点和套接字均使用 `0600` 权限。配置必须可序列化；可执行钩子应放在应用引导模块中。

从已封装的后端产物启动，并验证应用健康状态、就绪状态、子进程 PID、进程池成员关系以及已注册运行时的完整性。应用引导工作进程会使用应用自身安装的 Omnitron 适配器与 Titan 实例，从而独立于后端依赖树保留依赖注入（DI）标识（类模块入口还会在 `afterCreate(app, RootModule)` 中接收到精确加载的 `RootModule` 构造函数，且受信任的宿主进程会通过 `@omnitron-dev/omnitron/storage-bootstrap` 挂载专用的单次认领存储执行器）。如果适配器不兼容或缺失，系统将拒绝启动并抛出明确错误。

## 构建与封装 {#build-and-seal}

请在独立的检出目录或暂存目录中执行构建与测试。切勿在运行中的应用下方重新构建依赖。源码树必须保持干净，且后端必须包含有效的 `BUILD.json`。

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

封装器（freezer）会将已安装的运行时依赖闭包及当前 Node 可执行文件复制到归实例账户所有的新目录树中（以 4 路并发复制编号包，同时保留 Node 22 二进制文件并拒绝合并到已存在的根目录），重写产物内部的包链接，并在 `RUNTIME.json` 中记录文件哈希。它不会执行任何安装脚本、包升级或网络操作。可选的 `package=compiled-package-directory` 参数用于指定显式构建的工作区包；其版本必须与已安装的依赖图匹配。请保留当前已封装的产物用于回滚。如果包内包含 Console，则 `webapp/dist/index.html` 处必须存在完整构建输出；不完整的 `webapp` 目录会被拒绝。无头（Headless）包则省略该目录。请在封装之前包含前端产物，而不要在安装后修改产物。

启动该发行版本时，请使用产物自带的 Node 可执行文件与 CLI：

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## 永久安装与冷启动 {#permanent-installation-and-cold-start}

`backend upgrade` 会在排空后端之前，将候选版本和回滚版本同时安装到实例的永久存储中。每个目录都以其完整的 SHA-256 值作为路径，存放在 `$OMNITRON_HOME/runtime/releases/` 下。复制操作绝不会移动或重写正在运行的发行版本。在发布与执行之前，系统会重新校验已复制的 Node 可执行文件、后端以及依赖闭包；若目标目录已存在且内容不一致，则予以拒绝。

启动选择器以事务方式存储在 `runtime/state.db` 中，复用现有的守护进程状态存储并具备完整的 SQLite 持久性。它记录了当前版本、上一版本、选择器修订版本以及一个单独固定的启动器版本。排他性安装租约可防止多个升级器或选择器并发操作；已终止安装器的租约支持恢复。冷启动在守护进程完成初始化之前也会共享该租约，从而消除版本选择与 PID 文件之间的竞态条件。

首次成功升级后，请使用稳定的入口点：

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

对于不同的 `OMNITRON_HOME`，启动器位于对应实例的 `runtime/bin` 目录中并保留该实例路径。它会遵循所选定的发行版本，并使用该版本自带的 Node。常规的后台（detached）与前台启动路径同样会遵循该选择器。如果所选定的产物缺失、被篡改或不兼容，系统将直接报错，绝不会隐式回退到源码检出目录。

前台启动会在完成初始化后释放安装租约，同时保持守护进程继续运行。将请求转发至所选运行时的启动器会等待该进程结束并保留其退出状态码。原生 CLI 验证涵盖了后台启动、已安装环境下的前台启动以及从另一运行时进行转发，包括 RPC 关闭以及对已在运行的守护进程重复调用的场景。

若要在后端与执行宿主进程停止期间准备安装：

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` 仅执行复制与校验。`select` 会拒绝正在运行的后端或宿主进程、未完成的激活操作以及不兼容的迁移过渡。对于正在运行的常驻安装，请使用 `upgrade`。选择发行版本不会重放旧的移交检查点：正常的冷启动会读取当前的项目注册表和配置。对于仍带有现有应用的存活宿主进程，依然需要经过校验的恢复流程，而非启动时对账。

激活意图在旧进程退出前即已持久化；选择器仅在通过公开就绪检查与应用身份校验后才会提交。如果协调器意外终止或发布失败，未完成的激活状态将阻塞冷启动。`backend recover` 可以在不启动第二个控制器的情况下，验证并确认已就绪的后继实例；否则，它会在确认后端已不存在且宿主进程清单未发生变化后，恢复经过验证的回滚版本。在此状态下，管理诊断与恢复操作仍可通过稳定的启动器访问。激活成功后，经过验证的管理版本将成为恢复引导程序；失败的候选版本无法将其替换。后续若回滚至旧版本，仍会保留该具备完整能力的管理版本。

`execution/active-backend.json` 仍作为诊断凭据保留，安装数据库才是启动选择器。系统不会自动删除发行版本：请保留当前选定版本、回滚版本、启动器版本，以及仍被宿主进程或应用使用的所有产物。特别是，安装永久后端并不会将已在运行的宿主进程从其原始产物中迁移出来。

## 替换后端 {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` 在不排空请求的情况下同时验证候选制品和回滚制品。只要存在保留的基础设施（包括保留的项目检出网关代次），替换操作就会在委托给现有 guardian 之前验证**候选和回滚两方**的接管情况，并在旧实例退役前再次对照冻结的检查点进行验证，通过类型化的问题代码（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）区分容器级拒绝与对等节点（peer）拒绝。在启动后对未变更且完全匹配的运行中分配实例进行验收时，`probe-pending`（仍健康的代次上出现过期或失败的原生探针）会在观察期限内推迟验收，而不是立即失败。`omnitron backend select <sha256> --check` 还额外支持 `--check-return <selected-sha256>`（与 `--schema-plan` 不兼容），用于在单次只读检查（`returnCheck`）中验证部署与回退运行时、双向迁移以及实时冷启动基础设施预览；并在支持直接冷 A→C 替换时报告 `directPairRestartProtocol: 1`，为需要在切换 owner 前重新投递或检查回执的用户服务控制器托管应用报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。`omnitron --json backend install` 在管理型接收端安装时报告 `receiverRetentionProtocol: 1`，并在复制前预留空间检查拒绝时发出 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）。激活阶段会在旧实例退役前重复执行验证。默认情况下会拒绝发生变更的数据库迁移文件。兼容的主库模式（schema）扩展需要下文所述的独立且精确的计划。替换操作还会在开放公共入口（ingress）之前，通过 Omnitron 共享的 Kysera 运行器检查现有的迁移日志。存在待执行、已变更或未经批准的未知迁移时将拒绝就绪；此检查绝不会创建迁移历史记录或应用迁移。没有校验和的遗留记录仍由 `omnitron migrate verify --daemon` 明确标记为未验证。单独应用迁移并不能绕过制品兼容性检查。

替换流程按以下阶段边界推进：

1. 拒绝活动的 SSH 会话、文件传输、流水线和发布构建。将已受理的 RPC 调用、属性操作、Netron 任务和基础设施协调排空直至返回响应。
2. 验证并安装候选/回滚制品；校验原生容器身份和规格。在私有检查点中捕获项目所有权、重试退避、监控配置和应用身份。
3. 暂停指标轮询和告警评估。完成所有已请求的子样本采集，并持久化已接受的批次。等待正在执行中的告警工作处理完成。这些步骤成功后，先记录新的控制器授权，再允许其执行第一次变更。owner 会在写入和确认时检查 epoch。
4. 仅退役后端服务。owner 继续运行应用并捕获日志。
5. 启动候选后端并接管现有基础设施。候选后端就绪后，开放公共 RPC 并恢复指标轮询。
6. 验证公共就绪状态、owner 身份、epoch、应用 PID、启动时间和重启次数。只有全部通过后，才完成退役。

**如果交接在退役前超时。** 正在提供服务的后端会恢复轮询。检查 `omnitron --json backend installation` 以确认是否存在未完成的激活，并检查 `omnitron --json status` 以查看 owner 和应用代次。`omnitron --json metrics` 会显示最后一次提交的写入、排队中的样本以及此进程中丢弃的计数。

基于 `0f4b697b` 或其后续提交构建的服务端后端会报告在 30 秒截止时间点正在等待的具体操作。例如，`child metric sampling` 表示存在未完成的拉取，`metric storage flush` 表示正在持久化，而 `writing the firing delivery receipt` 表示告警发送后的数据库写入操作。`pendingSamples` 和 `writing` 显示该时刻的指标队列状态。在通知仍在投递期间，指标持久化可能已经完成。较早的构建版本对所有这些等待情况仅报告单一的指标超时。

工作池可以在交接之后按照其正常的回收策略替换工作进程（worker）。请先比对在交接时刻捕获的清单。如果后续发生 PID 变化，请在 owner 日志中将该工作进程 ID 与其回收原因（例如 `max_lifetime`）及退出码进行匹配。

失败的候选后端会被停止，先前的制品将在新的 epoch 下启动。回滚不会复用旧的授权。如果无法证明身份或清单得以保留，系统会停止自动恢复，而不会去猜测应当终止或重新启动哪些进程。

在创建容器之前就已失败的服务，当原生 Docker 检查确认该容器不存在时，可以转移其失败状态。检查点会将这种不存在状态与目标服务及其错误分开绑定；候选后端会再次验证该状态并保留该失败记录。Docker 守护进程不可用不能作为容器不存在的证据。如果此前观测到的容器缺失、容器身份/规格发生变化，或遗留检查点缺乏此项证据，交接仍会被拒绝。交接不会修复基础设施，也不会将失败的服务变为健康状态。

### 验证早期挂载回执 {#historical-mounts}

部分较早版本的后端按 Docker 返回的顺序记录挂载信息。在交接期间，候选后端会对每个保留的容器检查一次。如果规范化比对结果存在差异，候选后端可以按原始顺序将完整的早期回执与相同的观测结果进行比对。它不能在不同服务之间混用比对格式，也不能尝试其他排列顺序。

匹配成功后，监控器会改用规范化比对。它会保留原始批准记录用于恢复，并在回退时再次检查这些资源。如果缺少必要的证据，交接将会中止。发生变更的网关文件需要单独执行[已审核的配置更新](./releases.md#prepare-gateway)。仅凭运行中的容器本身无法证明其工作进程加载了哪份配置。

## 后端崩溃后的恢复 {#recovery-after-a-backend-crash}

封装的常驻后端会在 owner 套接字旁的 `execution/recovery.db` 中维护一份私有恢复日志。它复用守护进程的 SQLite 存储并启用 `synchronous=FULL`。在更改所有权账簿记录之前，它会持久化地使上一份证书失效；如果写入失败，则拒绝该变更。最后一份快照仍会私下保留以供诊断，但绝不会被接受为当前有效的恢复证书。

每隔五秒，处于静默状态的后端会读取其 owner、项目注册表和基础设施账簿记录，而无需排空入口流量、置备容器或暂停应用。它仅发布不存在未完成执行变更或生命周期操作的稳定代次。活动的 SSH 会话、传输、流水线和构建都会阻止认证。未发生变化的快照不会重复写入。`execution.recovery` 会报告 `pending`、`ready` 或 `unavailable` 及对应原因；处于 `pending` 状态的操作并非应用健康故障。

在不指定检查点的情况下运行 `omnitron backend recover`，即可从当前证书恢复已崩溃的后端。如果存在仍在运行的控制器、未完成的激活、未验证或不一致的已选制品、被外部修改的项目注册表、已变更的 owner/控制器授权，或者已记录的应用清单存在任何差异，该操作都会拒绝执行。基础设施接管会在公共就绪之前检查实际的容器规格。恢复流程会获取新的带屏障授权（fenced grant），并采用与计划内更新相同的经验证替换路径；它绝不会重放应用启动或数据库迁移。

在变更过程中发生的崩溃可能会使恢复处于未认证状态。进程清单发生变更（包括生成证书后应用发生了重启）同样需要人工核对协调，而不能直接自动接管。请结合报告的原因和私有日志进行排查；切勿为了使检查通过而停止仍在运行的 owner。如果恢复过程本身在准备好授权后被中断，运行时安装状态会记录显式的交接检查点，供 `omnitron backend recover /absolute/private/handoff-ID.json` 使用。

其他定向恢复与升级控制项：

- **已认证候选回滚：** 如果候选后端在最终清单检查失败前已经发布了自己的恢复证书，请使用 `omnitron backend recover <checkpoint> --certified-candidate --check` 和 `--review <sha256>` 预览并应用回滚。
- **冷当前状态恢复：** 在经过审核的写入器于 `unconfirmed` 挂起状态下退出后，检查 `omnitron backend installation --recovery`（`userServiceBinding`），并使用 `omnitron backend recover --current-state --check` 审核恢复方案，随后执行 `--review <digest>`。
- **Guardian 检查点与预检查升级：** 使用 `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` 从现有的恢复检查点准备 guardian 替换，或使用 `omnitron backend upgrade <dist> --from-check <file>` 执行绑定到已保存检查文件的升级。
- **进度报告、重新验证与自动本地同步：** 在执行 `omnitron --json runtime update` 期间设置 `OMNITRON_UPDATE_PROGRESS=1`，可通过 stderr 流式输出以换行符分隔的进度事件。对于未发生变更的本地开发范围，可使用 `pnpm exec xec update local-auto --status` 和 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`（在关闭/启动阶段会为带有 `code: 'execution-busy'` 的瞬态 `pending` 恢复证书在两侧各最多等待 60 秒；复用前序 `--dry-run` 中已验证的已安装运行时及匹配的预备计划；在准备前和激活前分别通过 `omnitron --json sdk status --project-dir <root> --stack <stack>` 验证针对已变更的干净使用方提交所单独接受的 `stack-reattest`（`scopedReview`）交接；通过 Turbo 增量构建控制器并从其所属包中解析控制器校验器；遵循 `OMNITRON_DEV_BUILD_ENV` 中显式列入允许列表的编译器环境变量；在验收完成后将清理工作移交给记录在 `runtime/accepted-cleanup.json` 中的分离式后台工作进程，同时仅在连续未中断的已验收 owner 交接链上释放 `runtime/local-updates/` 中的过时角色引用，并在 `policy` / `reasons` 下报告结构化的保留原因，在验证后退役被替代的 Console 引用）；在桥接早于检出网关重启恢复能力的旧版本地后端时，使用 `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`（`stack revalidate --checkout-restart`）；或使用 `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` 进行主机升级（包括通过 `xec host-operator --user-pair` 暂存的 Linux 用户管理器 `kind: 'user'` 常驻交接，其中 `verifyManagedBoot` 会在常驻进程重启期间重新校验已安装的回执、可执行文件、基础设施和发布目录树；在确认 Linux 系统级或用户级冷更新后，控制器会在验证全部四个本地 SQLite 存储并审计 `node.runtime.retention` 后自动下发单独的保留租约以退役被替代的运行时）。
- **Studio 与 Flows 回滚兼容性：** 在将控制器回滚到较早的封装版本之前，请检查 `shared/controller-journal-formats.json`（`studioProviders: 1`），并排空或隔离活动的 Studio 团队轮次、并发适配器会话以及对等节点流（flow）传输；早于某日志格式的旧版控制器无法安全地重新打开更新的房间或流传输记录。

该日志本身不会安装操作系统监控守护程序，也不保证能从 owner 或主机故障中恢复。在非托管模式下，仍然需要运维人员或外部控制器在证实后端已死亡后调用恢复流程。

## 独立操作系统监管 {#independent-os-supervision}

启用 `executionHost.enabled` 后，`omnitron service install --prepare` 会在 `runtime/supervision-plan` 下写入一份可供审阅的计划，而不会停止进程或加载操作系统服务。该计划包含私有运行时配置以及两项服务定义。对于正在运行的后端，准备阶段需要其当前的恢复证书，并从该进程获取环境变量。它会为待就绪的证书最多等待 15 秒，并在重试间隙释放安装租约，以便发布方能够继续推进。每次尝试都会重新执行准入检查；证书必须同时匹配当前后端 PID 与选定的运行时。等待超时后会报告具体的拒绝原因，且不会发布任何残缺计划。此等待过程绝不会停止进程或绕过恢复校验。安装过程会在暂停期间保留已准备的环境，而不会将其替换为执行安装所在 shell 的环境变量值。处于活动状态的非托管所有者无法就地更改操作系统服务所有权：请在执行 `omnitron service install` 之前完成一次受控的初始停机。如果后端或所有者仍在运行，安装操作会直接拒绝，而不会隐式停止它们。

默认计划会将两个角色都固定到所选运行时。如需准备不同的已安装所有者，请使用 `omnitron service install --prepare --owner-runtime <sha256>`。常规制品校验器会对照所选后端检查其封装字节、原生兼容性以及执行能力。计划会记录两者的哈希值，并从各自的可执行文件渲染对应角色；安装时要求所有者哈希、所选后端哈希以及服务作用域均保持一致。这使得无需编辑已生成的服务文件即可使用经过显式验证的恢复组合。但这并不代表应用或数据模式兼容：这些兼容性（包括任何源码监听限制）均需单独验证。

停止实例后，可重复执行 `omnitron service install --prepare` 以审阅不同的已安装所有者或新选择的后端。准备阶段会校验已保存计划的结构、实例、执行目录、服务作用域以及原生角色标识。它会精确复制已保存的私有环境（包括其中的密钥），即使执行准备操作的 shell 中没有对应变量也是如此。无效的已保存记录会被拒绝；准备阶段不会用 shell 默认值替换它。请在安装前审阅新计划。在显式准备操作记录下变更后的所有者或后端绑定之前，安装操作仍会拒绝此类变更。

准备与安装共享运行时操作锁。安装还要求 launchd 作业处于未加载状态，或 systemd 单元处于非活动状态且无排队作业，并在写入活动文件前重新检查进程证据。如果操作系统查询结果未知，安装操作将被拒绝。对于计划内的所有者维护窗口，应首先确认恢复证书已就绪、监护进程已就绪且无待处理操作、以及运行时选择已稳定；证书可能在交接完成前即已就绪。

进入所有者维护窗口时，先使用 `stack stop <project> <stack> --keep-infrastructure --dry-run` 审阅并停止各个应用栈，随后携带其审阅摘要以相同模式执行。此举会在持久禁用应用恢复并隔离监听/恢复启动的同时，保留数据库、缓存、其他栈容器、所有权及已选定发布版本。在关闭原生所有者服务之前，请确认进程已退出并核对每一份单节点回执。当计划要求基础设施保持可用时，切勿用完整停栈替代该模式。仅凭保留的容器本身并不足以证明应用或数据模式的恢复安全性；请单独验证确切的发布版本及领域层恢复能力。新所有者验证通过后，请显式启动经审阅的发布版本并检查其健康状态。后端或所有者的重启不得静默撤销此次维护性停止。

所有者在 macOS 上运行于 `dev.omnitron.owner`，在 Linux 上运行于 `omnitron-owner.service`。现有的守护进程服务运行一个监护进程（guardian），由其掌管所有后端代次。它使用与 CLI 相同的替换与认证恢复功能。CLI 升级与恢复操作会通过其私有 Unix 套接字进行委派，因此从 shell 启动的继任进程无法脱离操作系统监管。在查找监管器之前，所选后端的私有控制标识会先确定其实例主目录；自定义公共套接字绝不会被重定向到调用方 shell 的默认实例。恢复流程会从经过校验的检查点或经认证的日志中获取实例，并检查其执行目录。监护进程会拒绝其他实例的升级或恢复请求。没有任何公共 HTTP 端点会暴露此套接字。

定期的监护进程健康检查并不代表操作员发起的运维操作。在该只读检查完成期间，可有一条命令预留准入资格，最长持续十秒。第二条命令、主动恢复或停机请求将被拒绝。准入阶段会在开始执行工作前重复执行隔离检查。超时的命令绝不会在事后补执行，且 `operationPending` 会包含已预留的命令。此项修正位于监护进程中：仅替换后端无法更新旧版监护进程的准入行为。

在接受托管所有者之前，后端会校验原生的 launchd/systemd 主 PID、其监护父进程，以及在 Linux 上相互独立的所有者与后端 cgroup。仅靠配置或环境变量标志无法确立隔离性。服务入口点会在导入运行时之前校验其固定的制品。后端候选进程保留在监护进程的进程组中；所有者和应用程序进程则保留在各自独立的服务中。

如果后端意外终止，监护进程仅会从经认证的检查点或已记录的中断激活状态中对其进行恢复。如果监护进程意外终止，操作系统会将其重启，并适用同样的所有权检查。恢复重试采用有界退避策略，并在无法证明状态时保留原因。即使在后端不可用期间，`omnitron service status` 仍可读取监护进程诊断信息；私有的 `execution/supervisor.log`、`supervisor-state.json` 与 `backend-startup.log` 提供了底层证据。对于存活但未经验证的后端，绝不会自动创建副本或将其终止。

在同一次主机启动周期内，所有者服务在崩溃后特意不会自动重启。某些经典应用会使用独立的进程组，因此新启动的所有者无法假定其前任的所有进程均已消失。持久化回执用于区分正常停机、新的主机启动以及不确定的所有权。在执行所有者恢复之前，请先核对并处置残留进程；仅修改回执本身并不构成核对处置。正常的 `omnitron down` 会同时停止服务与应用，而 `omnitron up` 会将其重新启动。当存在经认证的检查点时，仅针对后端的操作系统重启会保留正在运行的应用。

对于系统级作用域，请以非 root 实例所有者的身份执行 `omnitron service install --scope system --prepare` 进行准备，然后由管理员将审阅后的单元文件安装到报告的路径下。系统单元会显式指定该账户。切勿以 root 身份准备应用运行时，也不要将密钥复制到单元的环境变量指令中。私有监管记录会保留所需的运行时环境变量值；单元定义中仅携带实例路径。

### 迁移现有 Linux 节点 {#migrating-an-existing-linux-node}

耦合式守护进程直接拥有其应用程序进程。其首次迁移至独立系统服务时，需要进行一次受控的应用重启。后续的**后端**替换会保留所有者、应用 PID 以及运行时依赖绑定。但替换所有者本身仍需要维护窗口。

使用该节点的 Node 可执行文件及已安装依赖项准备一份封装副本。在停止任何组件之前，校验其应用引导读取器、运行健康状况、私有套接字权限、原生监管器标识以及已保存的环境变量。保存旧配置、单元定义、项目注册信息及在线 SQLite 备份；在运行中的安装实例旁准备好新的所有者/后端单元及具体的回滚方案。

所有者替换还需要双向的冷态应用恢复检查。请针对候选版本与回滚版本的实际项目注册信息、配置输入及选定归档运行常规发布准入检查。运行中应用保留的启动句柄，并不足以证明在输入发生变化后新的所有者仍能加载其发布版本。仅凭成功的后端交接检查无法验证该恢复能力。请在维护窗口前解决声明漂移问题；切勿在恢复期间绕过摘要校验。

引导子进程与进程池会使用应用声明的 `cwd`，未声明时则回退至其项目目录。持久化文件应存放在该目录或显式配置的数据目录中，绝不能存放在封装后的所有者运行时内。请使用真实子进程验证此边界；包哈希未发生改变并不能成为向已安装运行时目录树发生意外写入的借口。

保留现有的实例账户、主目录及应用依赖绑定。将 root 所有的旧版安装实例更改为其他账户属于另一项独立迁移：这可能会影响应用文件、凭据及容器访问权限。自动化的 `service install --prepare` 流程对新的系统级安装仍要求使用非 root 账户。由管理员审阅的现有 root 所有实例迁移必须显式保留该身份及私有控制路径；它并不授权启动第二个守护进程或共享套接字。

在已批准的维护窗口期间，禁用文件监听、优雅停止应用、确认其进程已退出，然后停用旧守护进程。启用常驻执行，选择封装运行时，并安装两项独立监管的服务。先启动所有者，再启动后端。在继续迁移下一个节点之前，请确认原有应用清单、运行健康状况、已就绪的恢复证书、相互独立的原生 cgroup 以及持久日志投递均正常。

请将进程启动与领域就绪状态分开规划。流处理器在重建完整观测窗口期间可能已处于在线状态；健康的连接或正在运行的 PID 并不足以证明其输出已经可用。请根据工作负载的实际数据需求、启动延迟和采样节奏来设定验收预算。例如，一个五分钟的输入窗口在边界处可能还需要额外一整分钟。通用的四分钟健康超时会迫使系统进行不必要的回滚，并在该输入流中制造第二个空缺。

记录最新的待决检查项、原因以及已等待时间。后续成功的连接应在诊断结果中覆盖早期的套接字错误；当实际阻塞因素是领域健康状态时，切勿再报告该陈旧错误。保留原始健康检查结果，并在其通过之前暂缓依赖输出。切勿伪造数据完整性、重放错过的预测，或为了清除数据窗口警告而反复重启健康的采集器。回滚验证中也应包含相同的就绪要求。如果运行时恢复已成功但数据就绪仍在等待中，请分别报告这两项状态，并在验证恢复完成后再关闭维护记录。

回滚会恢复服务所有权、配置以及保留的运行时。回滚必须首先证明新所有者及其应用进程均已停止。请保留新写入的日志、复制确认记录及应用数据：切勿用迁移前的 SQLite 快照将其覆盖。保留失败迁移的运行时与执行日志以供诊断。

远程应用部署通过所选运行时、原生监护父进程以及独立的所有者/后端 cgroup 来识别已稳定且封装的托管后端。过时的选择或不匹配的进程将被拒绝。耦合式的 `fleet upgrade` 工作流会在停止或重新绑定任何应用之前拒绝独立监管节点。对于已注册的远程托管后端请使用 `fleet rollout`，对于本地监管器请使用 `backend upgrade <sealed-runtime>/packages/0/dist`。请保留仍被应用引用的框架捆绑包。

## 现有迁移上的校验和元数据 {#checksum-metadata-on-existing-migrations}

为现有的过程式迁移添加声明式校验和不会改变其 Schema 操作。冷选择和后端替换共用的兼容性检查仅在满足以下条件时才允许此变更：所有迁移文件和文件夹均未更改，且在移除这些字面量校验和属性后，注册表的可执行语法完全一致。名称、顺序、导入的 `up`/`down` 绑定以及 SQL 迁移引用必须保持不变。动态条目、变更的函数体、钩子（hook）、额外语句以及替换已声明的校验和均会被拒绝。检查过程会直接解析注册表，而不会导入它们或执行迁移代码。

较旧的守护进程仍会逐字节比对完整注册表。候选 CLI 会在排空任何流量前说明此限制。请使用[现有的守护进程过渡流程](#updating-the-guardian)安装带有 `migrationChecksumMetadata: 1` 的守护进程，同时保留所选后端、执行所有者和应用进程。然后重复执行 `backend upgrade --check` 及经过审核的后端过渡操作。此步骤无需替换所有者；其他所有者能力变更仍属于独立的维护操作。

此兼容性检查不会重写或接管任何迁移历史记录行。历史的 null 校验和（包括其原始执行时间）仍保持未知状态。回滚到较旧的注册表可能会移除校验和声明，但绝不会从数据库中删除已记录的校验和。该较旧运行时可能无法验证这些声明；绝不能将其报告为新的完整性证明。变更 SQL/Schema 仍需执行下述独立的 Schema 计划。

## 兼容的 Schema 扩展 {#compatible-schema-expansion}

Schema 变更和后端替换是相互独立的操作。`omnitron backend schema prepare` 会读取运行中主节点的数据库并保存一份私有计划；`omnitron backend schema apply` 则在与常规 Omnitron 迁移相同的 Kysera 咨询锁下应用或恢复该计划。

如果当前活动的启动器版本早于这些命令，请直接调用已验证的候选版本：`<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`。仅安装构建产物本身既不会选中该版本，也不会更新正在运行的启动器。后端成功激活后，稳定版启动器将使用所选发行版。

在执行准备步骤前，请先激活支持 Schema 扩展协议 1 的兼容桥接版本，同时保留现有的迁移注册表。对于独立服务，请将守护进程更新至能够识别 Schema 计划的发行版。这两个步骤都会保留执行所有者和应用进程。不支持兼容协议的旧版后端将被拒绝。

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

准备阶段会安装已封装的候选版本，但不会将其选中或作为后端运行。自 Omnitron 0.4.13 起，该阶段采用与后端交接相同的最新所有权审查机制：在检查数据库期间，已知且由本地持有的备份可以继续运行。此审查既不会取消备份，也不构成恢复认证。应用 Schema 仍然需要当前的空闲恢复凭证；仅凭准备阶段本身不授权执行任何 DDL。该计划会记录两个完整的运行时哈希、实例、实际的 PostgreSQL 数据库及 Schema 标识、未变更的迁移主体、有序注册表、精确的新校验和、当前历史记录以及保留的所有者。计划中不包含任何数据库密码。只有满足候选版本经审核策略中明确声明为向后兼容扩展的迁移才符合条件，仅新增文件名是不够的。已发布的 0.4.13 策略涵盖复制回执结果、指标历史、集群租约以及可空流水线准入记录。每个候选版本都在 `schema-expansion-policy.ts` 中声明其支持的扩展。运行时回滚会保留新增列及其数据，绝不能执行破坏性的向下迁移（down migration）来擦除已审核的请求或恢复历史。请针对扩展后的 Schema 及其公共 DTO 投影对保留的回滚运行时进行验证。

应用阶段会再次验证实时实例和当前选中版本。它会在执行 DDL **之前**持久化发布精确的兼容性回执，随后在 Kysera 加锁的连接上再次检查历史记录。每次获取数据库锁的超时上限为 5 秒，单条语句的超时上限为 60 秒；若数据库被阻塞则会返回错误，而不会无限期等待 Schema 变更。协调器中断可能会留下已批准但未完成的计划：此时只需重新运行相同的 `apply` 命令。已提交的增量变更会通过其记录的校验和被识别，不会重复执行。若出现无关的历史变更、状态漂移、定义缺失或数据库不匹配，操作将立即中止。

守护进程日志现通过 Kysera 的可空校验和列存储新的内容校验和。现有的名称、时间戳和未知的旧版校验和均保持不变；此机制不会追溯认证旧版源码。只读检查绝不会创建该列。在迁移初始化期间，Kysera 会在持有现有锁的同时添加该列。已部署的日志和锁标识将保持不变。

兼容运行时仅在私有回执与其自身的不可变构建产物、原始迁移主体、数据库标识以及观察到的每一个未来校验和全部匹配时，才会接受未来的迁移历史。这也支持在迁移已提交但协调器在标记计划完成前终止后的冷重启场景。未知或缺少校验和的未来记录行将被拒绝。兼容运行时无法回滚其自身不拥有的迁移。

在包含 `d52ccdde` 的构建版本中，**Linux 存储降级**告警会在主节点上新增 PostgreSQL 迁移 `018_host_storage_alert`，并在 SQLite 节点上新增迁移 `002_host_storage_alert`。在扩展之前，请运行能够区分本地生成的告警与来自已认证节点事件的兼容后端。Omnitron 会验证保留的写入方及精确的迁移主体。此前无法确定来源的事件将以未验证状态保留在历史记录中。主节点会在其本地回执中将新 Schema 绑定至两个已封装的运行时。SQLite 节点会在启动时应用其迁移，并可在保留完整本地历史记录的情况下回退至该兼容后端。[主机存储诊断](./diagnostics.md#host-storage-health)

如需回退至保留的桥接版本，请使用 `backend upgrade <bridge-dist> --schema-plan <same-plan>`。Schema 会保持扩展状态。升级和回滚都会重新验证已应用的计划和数据库；`--schema-plan` 并非通用的兼容性覆盖选项。只要仍保留回滚需求，就必须保存该计划、回执、回执索引以及两个已封装的发行版。

自 Omnitron 0.4.13 起，已停止的托管实例可以使用相同的已应用凭据来选择已安装的运行时：

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

数据库会通过私有托管环境进行检查。原始回滚二进制文件保持固定；修正后的候选版本必须保留目标完整的主节点和节点迁移树。已发布的批准记录、数据库标识、注册表顺序、校验和以及历史记录均会重新验证。检查过程使用只读 PostgreSQL 会话，不会执行 DDL 或隐含新的批准。常规的停止服务要求和基础设施审查依然适用。其他持久化格式（例如经过审查的未知备份）即使在 SQL Schema 兼容的情况下，也可能独立地禁止回退到较旧后端。

在应用级回滚之后，增量 Schema 可能已经提交。对于具有**完全相同迁移定义**的修正后候选版本，请基于保留的已应用计划准备新的绑定：

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

准备阶段会验证原始已封装运行时、数据库标识、注册表顺序、迁移主体、校验和以及完整的执行历史。它会保留原始基线；旧版的未知校验和仍保持未知状态。应用新绑定时会获取相同的迁移锁，且在经审核的扩展已完成后不会执行任何 DDL。未完成的计划必须先恢复完成；新增迁移、历史记录变更或外部回滚运行时均会被拒绝。原始计划和回执仍可用于审计和回滚。

此工作流目前仅涵盖主节点的 PostgreSQL 扩展。本地节点的 SQLite 过渡、破坏性 Schema 变更、顺序变更以及对已部署迁移主体的修改需要单独上线部署。任何公共 Console 端点均无法执行 Schema 计划或本地构建产物。

## 更新 guardian {#updating-the-guardian}

`omnitron backend guardian` 独立于 backend 选择和执行 owner 来管理 guardian。对于受支持的用户服务以及符合条件的 root 所属 Linux 系统服务，`omnitron backend guardian prepare` 会保存一个计划，而 `omnitron backend guardian apply` 会应用或恢复该计划：

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

请将密封的运行时根目录传递给 `guardian prepare`，而不是其 `packages/0/dist` 子目录。该编译目录是 `backend upgrade` 的输入；guardian 安装程序会从运行时清单中解析其自身的文件。当这些发布版本不同时，经过审查的回滚会使用每个角色各自记录的构件。

请使用提供 `--check` 的管理运行时。它会读取已准备的计划，并在不启动转换的情况下重新检查选定的 backend、owner、清单、挂起操作、原生单元以及 Linux 停止边界。请在批准前审查 `phase: prepared` 和 `checked: true`。已完成的计划会返回其先前的回执并带有 `checked: false`，这并非一次全新的就绪检查。Apply 会在安装租约下再次执行这些检查。

在审查当前证据后，请单独应用同一个计划。

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

如果已安装的启动器早于这些命令，请直接调用候选版本的 `node` 可执行文件和 `packages/0/dist/cli/omnitron.js`。准备阶段会验证并安装密封的管理运行时，记录已加载的单元文件以及当前的 owner/应用身份，并保存一个私有计划。它不会停止服务。该记录包含用于恢复的原始监管配置和单元；切勿公开其内容。

正在提供服务的 backend 会通过其经过身份验证的私有控制服务提供其公共套接字路径。读取此配置不需要恢复证书。在启用 `backupHandoffProtocol: 1` 时，该计划还会记录转换过程中允许取消的确切本地所属备份尝试。准备阶段和 `--check` 仅检查这些操作。恢复操作、结果未知的操作以及未确认本地所有权的操作仍会作为阻塞项。

Apply 会将已审查的引用传递给常规的 backend 交接流程。在准备之前，以及在退役旧 guardian 之前对照冻结检查点时，转换过程都会再次重新验证选定的 backend 构件和接管契约。已经完成的尝试会被直接观测而不会重放；新增或发生变更的活动尝试则需要重新制定计划。在排空已批准的备份后，backend 会获取其严格检查点并记录激活意图。只有在此之后，Omnitron 才会停止 guardian 的原生操作系统作业，替换其单元和私有配置，并启动新的 guardian。现有的 backend 发布版本会以新的控制器纪元恢复。owner 和应用进程仍保留在各自独立的作业中。在 backend 控制权恢复期间，CLI 和 Console 请求会暂停。

如果准备响应丢失，计划将保持在 `preparing` 状态，并带有持久化的 SHA-256 `prepareBinding`，用以锁定计划 ID、运行时哈希、PID、选择修订版本、控制器授权以及配置摘要（中止时会清除）。继续执行同一个计划时，必须观测到其原始控制器票据和匹配的绑定；它绝不会重复执行未确认的准备操作，也不会根据缺失的响应推断成功。

在计划等待审查期间，进程池可能会回收工作进程。如果只读检查在退役前因清单变更而拒绝继续，请准备一个新计划并审查其新的 PID 和清单证据。请保留旧的回执。如果在转换启动后发生变更，则需要检查其原始阶段和检查点。

该计划支持断点续作：在协调器中断后运行相同的 `apply` 命令即可。它会拒绝已变更的单元、不同的 owner、已变更的应用清单或存在冲突的激活。已完成的计划会返回其原始回执，而不会启动另一个进程；请使用 `omnitron backend status` 查看当前状态。要回退到先前的 guardian，请为其保留的密封运行时准备一个新计划。此过程不执行数据库迁移，且 backend 候选版本兼容性检查依然有效。

Guardian 替换支持用户级的 launchd/systemd 服务，以及具有已加载且可独立停止单元的 root 所属 Linux 系统服务。对于系统作用域，准备阶段会检查已安装的单元、其可执行文件、停止传播行为、钩子以及 drop-in 覆盖配置。Apply 会重新检查这些属性，并保留该单元的账户、环境变量和工作目录。对于早于带栅栏集群交接机制的安装，请单独准备并审查一份 guardian 计划。更新执行 owner 的运行时仍然需要应用维护窗口。

在 Linux 上，完整的 guardian cgroup 必须仅包含记录在案的 guardian 和 backend，且不得有被占用的后代组。拒绝操作会将相对组以及预期/实际观测到的 PID 与冻结或存在歧义的组状态分开报告。健康检查可能会在根组中短暂启动另一个进程。在准备阶段以及 `applySupervisorTransition` 中排空后的停止边界检查时，Omnitron 可在两次完整检查之间等待最多 1.5 秒（通过带有 `revalidate` 回调的 `observeServiceFence`）。它会在该瞬态子进程退出后、停止 guardian 单元前验证相同的进程生命周期，并重新验证 owner 清单、启动记录、转换计划、选择状态和激活状态（绝不重复执行准备、激活或退役）。如果拒绝持续发生，请检查报告的 PID。缺少进程、存在被占用的后代组或组状态存在歧义均会导致检查失败。审查和 apply 都会立即检查当前作用域，包括停止单元前的检查。

内核将 `cgroup.procs` 定义为一个无序进程集合，且在读取过程中可能会重复列出某个 PID。读取器会对排序和重复条目进行规范化处理，同时仍严格拒绝多余或缺失的进程。进程生命周期、可执行文件身份以及 cgroup 成员身份都会独立检查两次；规范化处理不会豁免这些检查。请参阅 [Linux cgroup v2 接口](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files)。

恢复检查点监视器会在 250 ms 后对处于繁忙状态的快照重试一次。这样可以避免在共享的五秒周期的同一相位上反复采样短暂的指标排空过程。处于繁忙状态的 owner 绝不会被认证：控制器代次、进行中的操作以及所有权修订版本仍必须保持一致。持续繁忙的状态会保持为 `pending`，且停止监视器会取消已调度的重试。

## Owner 关闭边界 {#owner-shutdown-boundaries}

Owner 更新是与 backend 交接分开的独立维护操作。请通过私有 owner 控制服务排空应用，验证其 PID 已退出，请求 owner 优雅关闭，并在卸载或替换原生服务之前等待其持久化的干净回执。超时即视为转换失败；切勿启动第二个 owner 或继续操作下一台主机。

新的 systemd owner 单元使用 `SendSIGKILL=no`，同时保留其 cgroup 和 `Restart=no`。停止超时会保留未解决的进程以供显式恢复；它并不授权强制终止。已安装的现有单元会保留其旧设置，直到执行经过审查的单元更新为止。launchd 保留其有限的操作系统超时时间：请在卸载其作业前完成私有优雅关闭，而不是设置无限长的系统关闭超时。

Owner 会记录关闭阶段（`watchers`、`applications`、`processes`、`state`、`logs`、`rpc`、`storage`、`complete`）。应用停止错误不会跳过最终的进程管理器终止尝试。任何应用停止、管理器排空、终止或持久化步骤的失败都会阻止生成干净回执；重复调用关闭操作会保留该失败结果。原生 PID 生命周期和空进程组仍必须独立验证。公共应用方法 `stopAll` 会使管理器保持可用状态；只有 owner/lifecycle 会执行其终结性关闭。请保留非干净回执和原生日志。恢复需要关于已记录的 owner 生命周期、已停止应用清单以及空操作系统进程组的证明；仅修改回执本身绝不构成证明。在记录显式核对时，请保留该证据和原始回执。

显式崩溃核对支持 macOS 上的 launchd 以及 Linux 上的 systemd 系统服务。CLI 会在单独批准的排空之前密封原生观测结果，然后在签发一次性确认前再次进行验证。准备阶段要求证明所有记录在案的先前 owner 身份均已消失，且不存在活动的 owner 套接字。仍然存活的 backend/guardian 及其套接字会保留在密封清单中；它们不会妨碍准备一份可审查的计划。在确认之前，必须将它们连同所有记录在案的应用进程和套接字一并停止。准备阶段绝不会授权排空或启动新的 owner。替换后的 owner 会在继承描述符内核锁（macOS 上为 `lockf`，Linux 上为 `flock`）的保护下检查相同的证据。辅助进程退出后，该锁仍由 Node 持有；进程死亡会自动释放该锁，无需删除陈旧的锁文件。原始的非干净回执会保持完整，且持久化的消费记录可防止在确认发布中断时发生重放。

macOS 证据会绑定 launchd 域和引导会话 UUID、PID 诞生身份、观测到的后代进程、保留的进程组以及执行目录中的 Unix 套接字。其中包含非 Node 工作进程。主机与进程生命周期栅栏共享稳定的 `kern.bootsessionuuid`；旧版 `kern.boottime` 文本的变化绝不能作为重启证据。脏的旧版回执会被保留，并且只能通过显式的密封核对才能绑定到当前 UUID。干净的旧版关闭回执在常规启动中依然有效；日志组装会保留无法比较的活动旧版写入器。进程诞生时间通过同一套共享身份契约以 UTC 采集，用于日志恢复、原生 owner 证据以及发布协调。当其 PID 仍然存活时，旧版本地时间身份仍具有歧义；更改观测者时区无法证明进程死亡或解除更新栅栏。新的 macOS 恢复计划使用协议 2，因此较早的恢复工具会拒绝这些计划，而不会误解 UTC 身份。请对此类计划使用当前的恢复工具和 owner；旧版 owner 则需要单独审查的兼容恢复流程。发布日志会在规范生命周期旁保留一个为 null 的旧版诞生字段，以便较旧的 backend 在回滚期间保守地保留活动写入器。与 Linux cgroup 不同，进程组无法揭示在观测前已脱离并重新挂载父进程的未记录进程。请提供完整记录的进程群体并独立审计排空过程；不完整的原生观测结果会拒绝恢复。恢复过程绝不会向进程发送信号或接管其句柄。请参阅 [CLI 恢复流程](./cli.md#recover-after-an-execution-owner-crash)。

## 更改 owner 日志路由 {#changing-owner-log-routing}

当前版本的 Omnitron 生成的 launchd 单元会同时保留结构化 stdout 和 stderr；systemd 则使用原生日志（journal）。有关路径和保留边界，请参阅 [owner 与监管器日志](./observability.md#owner-and-supervisor-journals)。先前生成的 launchd 单元中可能仍包含 `StandardOutPath=/dev/null`。

对于仅涉及日志的修正，请保留完全相同的 owner 运行时、Node 可执行文件、参数、环境变量和重启策略。备份已安装的单元，并且仅更改其 stdout 目标。在卸载作业前准备好回滚方案：仅更改磁盘上的 plist 文件无法修复正在运行的 owner 的 stdout。优雅地停止 backend 和 owner，验证干净的 owner 关闭回执，重新加载修正后的作业，然后恢复 backend 和确切的应用清单。确认新的 JSON 记录和 stderr 已到达目标位置。如果启动或应用健康检查失败，请优雅地停止候选作业，并使用相同的固定运行时重新加载已保存的单元。保留数据库和实验数据；切勿用陈旧的数据库快照覆盖新的写入内容。状态不确定的 owner 关闭需要执行核对，而不是自动启动第二个 owner。

## 长连接 RPC 客户端 {#long-lived-rpc-clients}

私有套接字断开后，后端也会重新连接到常驻执行所有者。每次连接都会重新检查套接字的所有权和权限，然后验证所有者身份，之后再发送保留的事件游标、确认或变更操作。系统绝不会自动接管另一个不同的所有者。观测轮询使用独立的传输通道，并设有 4 秒的请求截止时间；缓慢的监控请求不会累积已放弃的轮询，也不会中断长时间运行的应用操作。确认失败会触发与观测失败分开的诊断信息。两者均会在对应操作成功后自动解除。

并发的观测请求会共享同一个待处理操作。激活重放会等待该操作（包括持久化与确认）完成，而不会因为周期性轮询已在运行而提前返回。写入或确认失败仍会在所有者日志（journal）中保留记录并触发投递诊断；仅完成一次观测并不等同于证明数据已持久化投递。

由 `createDaemonClient()` 返回的客户端以及集群 TCP 客户端会在后端断开连接后的下一次调用时重新连接。通过 `client.service(name)` 获取的服务句柄仍然可用：每次调用都会基于当前连接解析该服务。Netron 依然负责服务发现、序列化、远程属性以及流传输。

重复或并发调用 `Netron.connect(address)` 时，会在该实例上共享同一个持久对等端。显式替换会取消已过时的计划重连。不同的主体或独立持有的连接需要使用具有唯一 ID 的独立 Netron 实例。

二进制传输握手具有有限的生命周期。断开连接会立即拒绝未完成的连接；停止 Netron 会取消待处理的握手和重连定时器。先前连接的延迟断开不会移除具有相同身份的替换对等端。

连接失效时已发出的调用会立即以 `TransportLostError` 被拒绝，其中包含其 `pendingPacketId`。这表示结果未知，而非请求超时。**系统绝不会自动重放该调用：**未收到响应并不证明变更操作未提交。在决定是否重新派发之前，请先检查操作 ID 或当前状态。由旧连接持有的实时流和引用必须由其消费方重新打开。

在有序交接期间，在已接纳的工作逐步排空的同时，新请求和新任务会收到明确的 `SHUTTING_DOWN` 拒绝响应。强制断开连接仍可能导致响应无法获取。持久化日志与指标投递采用独立协议：日志（journal）/发件箱（outbox）会保留原始 ID，直到确认数据库提交为止，因此丢失的确认可以安全地重放。请参阅[捕获、持久化与重放](./observability.md#capture-persistence-and-replay)。通用 RPC 调用、实时流和任意事件处理程序不会因传输重连而获得持久化投递保障。

在依赖后端替换机制之前，请先将长生命周期的消费方更新到此客户端。更新后端无法替换已加载到其他进程中的客户端代码；仍持有原始服务代理的旧版消费方需要使用更新后的依赖项单独执行受控重启。请独立于后端固定该依赖版本，尤其是对于注册了运行时完整性检查的应用。

## 短生命周期套接字探测 {#short-lived-socket-probes}

Titan PM 在考虑移除旧的 Unix 套接字文件之前会先进行检查。活动连接会一直保持打开，直到收到首个服务端问候、遇到 EOF 或达到 250 毫秒的限定截止时间；只有当旧的、无主路径明确返回 `ECONNREFUSED` 时才允许移除。这可以避免在后端启动期间，保留的应用尚未发送问候信息就被立即关闭。

当连接关闭时，Netron 还会取消尚未发送的问候并观察写入结果。预期的握手前关闭属于调试事件；而在已打开连接上的写入失败则是一个包含 `connectionId`、传输方式以及 `phase: handshake` 的错误。切勿屏蔽所有传输写入错误：失败的应用 RPC 需要单独进行投递评估。

## 操作中断 {#interrupted-operation}

采取任何措施之前，请先检查原命令的报错信息以及私有执行目录。切勿打印或公开检查点内容：其中包含已解析的配置与环境变量。

| 状态 | 操作 |
| --- | --- |
| 需要在公共 RPC 不可用时获取只读状态 | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` 会在不改变状态的情况下报告阶段、`previousAdoptionChecked` 以及 `preparationOutcome`（`original-prepared`、`source-active`、`replacement-prepared` 或 `unconfirmed`） |
| 已准备就绪，且原后端尚未退役 | 运行 `omnitron backend abort /absolute/private/handoff-ID.json` 恢复原后端 |
| 后端已退役或候选后端失败；当前无存活后端 | 运行 `omnitron backend recover /absolute/private/handoff-ID.json` 使用新的纪元（epoch）恢复先前的制品 |
| 后继后端已就绪，但选择发布过程被中断 | `backend recover` 会校验其制品、所有者、纪元与清单，然后确认该现有进程 |
| 受管 macOS 用户在已恢复的源后端发布 `ready` 并退出后处于 `prepared` 挂起状态 | 先运行 `omnitron --json backend recover --certified-source --check`，再使用 `--review <sha256>` 归档未确认的挂起状态并授权同版本继续 |
| 后端标记属于无关的活动进程或原活动后端 | 恢复流程拒绝接管；请检查该进程或中止尚未退役的准备流程 |
| 所有者已终止、清单已变更或检查点已过期 | 系统拒绝自动恢复；请先核对实际的应用状态，再规划维护操作 |
| 日志（journal）提交状态不确定 | 恢复流程会先读取持久化授权（durable grant），然后再准备下一个纪元 |

恢复检查点描述的是某一次特定的替换操作，而非持续更新的项目状态备份。在发生无关的配置或应用变更后，绝不能重放这些检查点。

对于受管的 macOS 用户级安装，若先前的后端已退出而所有者仍处于 `prepared` 状态，则预备源（prepared-source）恢复需要一个声明支持 `preparedSourceRecoveryProtocol: 1` 的替换守护进程（guardian）。守护进程替换会在 `bootout` 与 `bootstrap` 之间同时验证已退出的 PID 以及已卸载的 launchd 监管状态，并在执行 `bootstrap` 之前记录 `started`，从而确保恢复被中断的步骤时绝不会重复发出 `bootout` 或 `bootstrap` 调用。在持久化挂起状态下，守护进程仅取消精确匹配的原始未提交凭据（ticket），并使用其持久化的 `controllerId` 请求一个新的替换凭据，而不会重试丢失的确认。

在验证 `preparedSource` 交接中已恢复的基础设施时，冻结的超时 Docker 健康探测（`exitCode: -1`）仅在容器 ID、`startedAt`、运行/健康状态完全一致且时间戳严格递增的情况下，才可被后续通过的探测（`exitCode: 0`）取代。`omnitron backend installation --recovery` 将环境检查与写入器检查分开，并报告精确的 `stateMismatch` 类别（`readiness`、`probe-identity`、`probe-time`、`state` 或 `missing`）。在 `--certified-source` 继续执行期间，仅当应用成员列表、代次（generation）、监听（watch）与工作进程数量均匹配，且原生基础设施接管重新校验通过时，才允许执行工作进程池轮换。

## 诊断与访问控制 {#diagnostics-and-access}

`omnitron status --json` 包含 `execution` 字段；`omnitron backend status --json` 会报告所有者 PID/身份、控制器纪元、阶段、观测时长以及阻塞项。缺少所有者连接会导致应用状态变为未知。后端不会仅凭控制通道故障就推断应用已停止。`execution.connection` 会报告 `connected`、`unavailable` 或 `owner-changed`、最近一次成功观测的时间戳以及具体的错误信息。超过 5 秒未更新的观测结果即便在失败请求返回之前也视为不可用。如果无法读取应用清单，`omnitron backend status` 会改用独立的控制状态端点。Console 的“设置 → 常规”（Settings → General）页面会显示相同的连接信息以及独立监管守护进程 PID；其状态栏会将保留的应用计数标记为过期（stale），并独立检查后端的可达性。

当所有者和后端均包含 `df0cf685` 时，常规状态轮询与交接检查会交换进程身份、健康状况及事件游标。请求应用的近期输出时会按需读取其尾部日志。在滚动升级期间，较旧的对等端将继续使用完整清单。常规的 `omnitron logs` 命令仍可读取已捕获的记录，包括保留的历史数据。

所有者的有界实时观测缓冲区最多保留 10,000 条事件，它并非持久化日志归档。已更新的所有者/后端组合会将完整的应用记录捕获到私有 SQLite 日志（journal）中，仅在完成数据库提交与文件投影后才确认精确的 ID 与内容。`capture: legacy-owner` 标识旧版易失性路径，其实时日志消息可能会被截断为 4,096 个字符；仅更新后端无法修复该问题。未确认的实时观测在替换后可能会重放，且缓冲区溢出仍会作为可见诊断信息保留。请使用[摄取状态](./observability.md#interpreting-diagnostics)和复制回执来独立于实时缓冲区评估持久化投递情况。

人员角色中的查看者（viewer）、操作员（operator）与管理员（administrator），以及显式指定的网格观测者（mesh observer）身份，均可读取后端状态。激活制品需要使用本地管理员 Unix 套接字。HTTP 管理员无法获取该私有控制地址。Netron 会针对调用方身份强制执行方法策略。本地 CLI 在 Unix 套接字上使用经操作系统授权的管理员身份；Console 在 HTTP 与 WebSocket 上使用已登录账号。可执行制品路径仅通过本地管理接口接收。

本地应用拓扑保留在所有者中。公共后端传输通道会在更新后自动重新连接。原本直接连接在守护进程原 Netron 传输通道上暴露的应用服务的外部消费方，不会自动转发至所有者；在启用常驻执行前，请务必验证这些集成。

`OMNITRON_HOME=/absolute/instance` 用于为测试或单独配置的实例选择隔离的守护进程状态目录。Console 容器具有特定于实例的名称和所有权标签；默认实例保留 `omnitron-nginx`。旧版容器必须先通过其配置挂载证明所有权，然后才能被替换或停止。关闭未启用 Console 的实例绝不会移除 Console 容器。应用路径与技术栈基础设施不会被重新映射；仍需配置独立的监听端口和基础设施配置。切勿通过修改 shell 的 `HOME` 来隔离守护进程。

## 升级托管后端集群 {#upgrade-a-fleet-of-managed-backends}

独立控制器可以将 Omnitron 后端分发并激活到最多 128 台具有独立 systemd 监管的已注册远程 Linux 服务器上。所有目标节点都必须配置固定的 SSH 主机密钥、处于健康状态的执行所有者（execution owner），以及声明支持 `kernelHandoff@1` 的 guardian。控制器会按照请求的顺序更新服务器，并在联系下一台服务器进行激活之前验证每次交接。应用进程仍保留在其现有的执行所有者下运行。

集群规划会在每个节点上运行候选版本的常规 `backend upgrade --check` 命令。因此，CLI、Console 和本地升级均使用相同的所有者契约、经过认证的数据库作用域以及迁移兼容性规则。独立工作节点会检查其 SQLite 注册表；控制器或已加入集群的工作节点还会检查 PostgreSQL 注册表。兼容的校验和元数据需要具备验证能力的 guardian 支持。实际的 Schema 变更仍然需要单独执行数据库过渡；集群升级不会应用迁移，也不会绕过 guardian 的拒绝决策。在应用经过审核的计划时，监管器会重新验证候选身份与当前运行中的在线身份。

对于旧版本的 guardian，请在维护窗口之前于原生 Linux 环境上完成其过渡资格验证。可在隔离的原生主机上运行仓库测试夹具（fixture），或使用 **Qualify a managed backend handoff** 工作流，并传入完整的当前服务提交、候选提交以及精确的目标 Node 版本。基于已验证本地源码进行的资格验证不需要发布到 GitHub 和 npm。验证结果必须标明所测试的确切产物和运行时角色；仅在容器内进行的测试无法验证原生服务监管的资格。该测试会启动一个应用、替换 guardian、验证所有者身份，并在检查应用请求和日志的同时演练后端更新与回滚。
完整的原生测试场景会先升级 guardian，然后验证在该 guardian 下的后端替换与回滚、崩溃恢复，以及协调器中断情况下的 guardian 回滚。独立的 `--backend-only` 场景则会刻意保留原有 guardian，仅针对该范围更窄的操作进行资格验证。

同一个原生测试夹具还支持通过 `--owner-roundtrip` 对执行所有者替换进行资格验证。它会验证经过审核的资源占用（footprint）中仅包含其专用的计数器应用且没有归属容器，随后使用常规的基于摘要绑定的技术栈停止流程（digest-bound stack stop）。相同的操作同时适用于保留的旧后端和候选后端；此测试夹具不用于验证独立的基础设施保留扩展功能。它会确认旧所有者的正常干净关闭，通过公开 CLI 选择候选版本，并重启唯一的测试操作系统服务。在显式启动之前，技术栈必须保持停止状态。测试夹具随后会重复这一序列以执行回滚，精确比对现有的迁移日志，并检查所有记录在案的测试进程均已退出。在两次所有者变更期间，还会将生产者日志与持久化的 SQLite 日志行进行比对：时间戳和多行文本必须完全一致，不得出现丢失或重复。每个专用的 Linux 所有者/guardian 服务（含其子孙进程）均受限于 2 GiB 内存、1 个 CPU 核心和 128 个任务数。
在真实安装环境中，此场景需要暂停应用；后端交接成功并不代表执行所有者替换也已通过资格验证。

执行所有者、guardian 和当前提供服务的后端可以使用三种不同的运行时。请独立观察每个角色，并通过 `--initial-guardian` 和 `--initial-backend` 对精确组合进行资格验证；如果省略这两个参数，则默认使用所有者产物。回滚操作会恢复各自的原始角色。例如，在仓库根目录下执行：

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

若要通过同一所有者替换流程来演练开发技术栈和固定版本的应用发布包，请在命令中添加 `--application-sdk <installed-package>` 和 `--application-sdk-commit <full-sha>`。其中的 SHA 请取自经过审核的应用发布版本。在创建服务之前，测试夹具会验证已安装的包名、干净的构建标记以及提交哈希。测试结果会将应用框架提交与执行所有者的提交及产物哈希一并记录下来。这能够支持独立于控制器发布的应用 SDK。

请使用专为该主机及其精确 Node 版本构建的封装一次性产物。测试夹具会使用专用的应用数据以及唯一的 launchd/systemd 作业。在 Linux 上，需要具备创建其隔离系统服务的权限。原生的 GitHub 资格验证涵盖了使用选定上一版本和候选版本进行的所有者替换与回滚；对于单独指定版本的服务所有者，在激活前仍需验证其精确的角色组合。

对于需要 MASTER 控制器的项目，请使用同一测试夹具并附带 `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`。这是独立于 `--owner-roundtrip` 和 `--backend-only` 的模式。该 JSON 文件必须归当前用户所有、为常规文件、权限为 0600，并包含显式的 `port` 和 `httpPort` 值。请准备一个单独的本地回环（loopback）PostgreSQL 数据库，并将其 URL 作为 `OMNITRON_DATABASE_URL` 传入。该场景会导出 `managedMasterScenario(context)`，使用 `context.createClient()` 访问公共服务，通过 `context.track(...)` 注册其子进程 PID，并且仅在所有断言通过后返回 `{ success: true }`。公共测试夹具负责管理原生所有者/guardian 的生命周期和清理工作；测试场景不得启动另一个匿名守护进程或重复执行迁移。外部数据库/存储测试夹具仍由调用方自行负责。显式指定的 Unix `DOCKER_HOST` 会被转发给原生运行时，同时会清除相互冲突的 Docker context/TLS 选择器。

测试夹具的操作系统单元文件采用独占方式创建，并按身份、内容和权限进行跟踪。经过检查的 guardian 计划仅授权其精确的替换操作；清理逻辑会拒绝处理被掉包的文件。这可以在设置或过渡过程被中断时，依然保护不相关的服务。这些工具仅用于隔离环境下的资格验证，并非生产环境中的替代激活路径。

失败的可用性探测会记录其所处的过渡阶段、分别独立的 HTTP 与 owner-RPC 结果及耗时、返回的进程身份，以及观察器的事件循环延迟。可在运行输出中查看 `availability-probe-failed`，并在保留的测试夹具目录中查看 `probe-failures.jsonl`。应用还会报告测试夹具预期日志证据的写入过慢情况。即使后续阶段失败，`availability-final` 和保留的 `availability-summary.json` 仍会保留探测计数。被中断的协调器会将其 stdout、stderr 和终止错误保存在 `coordinator-result.json` 中；其 180 秒的检查点预算包含完整的产物验证。子进程失败会立即上报，而不会作为就绪状态进行重试。HTTP 和 RPC 探测的截止时间保持不变。即使生命周期过渡成功，可用性检查失败仍会导致资格验证被拒绝；完整日志保留则属于另一项独立检查。
请使用[guardian 过渡流程](#updating-the-guardian)完成一次性安装。仅在 guardian 支持该协议之后，才可启动集群交接。首个管理运行时必须通过单独验证过的原生路径进行安装，而不能要求旧版 guardian 执行其不支持的集群交接操作。

### 将批次发布到控制器 {#publish-the-batch-to-the-controller}

为集群中每一种不同的 Linux 架构和精确的 Node 版本构建并验证同一个干净的 Git 提交。在控制器的守护进程账户下导入已封装的目录。发布流水线可以对每个变体执行一次此步骤，多台服务器可以复用同一个构建产物。

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

私有目录会记录源提交、目标平台和 Node 版本、运行时 SHA-256、压缩归档 SHA-256 以及字节数。重复导入同一个构建是安全的。如果相同提交和目标对应了不同的运行时，则必须先解决构建差异。发布器可以在不执行其中包含的 Node 二进制文件的情况下准入异构架构。只有本地发布器可以提供文件系统路径。

接收节点会在解包前校验归档条目，并在验证已封装运行时哈希之前恢复每个已校验常规文件的权限。即使服务使用 `umask 077`，可执行权限位也会保持完全一致；接收端不会更改进程级掩码。特殊模式位、组/其他用户可写条目、指向已校验归档结构之外的链接以及所有权变更均会被拒绝。分发操作既不会更改当前选定的运行时，也不会启动后端。

### 分发、审查并激活 {#distribute-review-and-activate}

对于先金丝雀（canary）后生产的发布流程，请替换为实际的 40 位提交哈希和已注册节点名称。如果不提供节点参数，控制器会按名称顺序选择所有已注册的远程节点。本地控制器有其独立的交接流程。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

对于处于计划维护窗口内的已验证批次，可以通过单条命令一次性请求分发、验证和激活。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

使用 `--stage` 时，控制器会将每个提供服务的运行时精确匹配到目录中的对应变体，通过已登记的 SSH 连接传输该变体，并要求接收端安装验证后存储它。暂存操作会保留当前激活的选择。省略 `--stage` 则会检查已通过 `omnitron backend install <runtime>` 安装的构建。只要有一个目标被阻塞，就会阻止整个计划的激活。成功的计划会记录精确的回滚制品、候选版本、当前选择修订号（`preflightSelectionRevision`，由 `fleet rollout status` 输出并在 Console 的**所有者与回滚详情**中显示）、后端 PID、所有者以及应用清单。它还会绑定生效的配置摘要以及精确的备份操作 ID 和修订号。CLI 和 Console 会在应用前显示这些取消权限；已完成的备份归档会被保留。如果某个尚未尝试的 schema-5 Linux 系统过渡已通过直接安装独立完成，请使用 `fleet rollout system-transition observe-external <inboxId> --review <sha256>` 对其进行对账，并使用 `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` 淘汰过期的 `pending: 'prepare'` 日志条目。

在 Console 中，打开 **Nodes → 托管后端更新 → 规划更新**。选择一个目录提交，并按金丝雀顺序选择服务器，或显式选择**所有已注册远程节点**。空选择不会授权整个集群。如果需要分发，请启用**从控制器目录暂存**。审查每台服务器的结果，然后选择**应用已审查计划**。Nodes 页面 URL 中的 `?rollout=<plan-id>` 与 `fleet rollout status <plan-id>` 指向同一个持久化操作。CLI 和 Console 会显示整体批次状态以及每个目标的结果。如果准备阶段受阻，请在 Console 中检查受影响的目标，或在 `omnitron --json fleet rollout status <plan-id>` 中查看其 `data.targets[].reason`。该原因字段描述了未通过的检查项。例如，如果守护进程（guardian）报告有操作正在进行中，请在准备新计划前先检查该操作。原始回执仍可通过其 ID 查询。

高级工作区源码包面板报告的是一个独立的旧版操作。每次成功交接后，控制器会检查应用就绪状态和所有者身份，然后继续处理下一台服务器。如果您的验收流程还要求复制水位线（replication watermark）推进、公开事务成功或需要运维人员检查结果，请为金丝雀节点单独使用一个计划。完成该检查后，再为其余服务器提交第二个计划。管理员会话可以准备、启动和对账滚动更新。只读权限允许运维人员和查看者跟踪进度。每台服务器上的操作都会重新核验发起该操作的管理员权限。

健康的进程池轮换可能会在验证完成后更改 PID 或清单摘要。如果尚未开始派发，请创建一个新计划并审查其最新身份标识，同时保留原始回执以备审计。因状态过期导致的拒绝并不能证明已经发生了激活或执行了回滚。派发开始后，请检查原始 ID。对于仍在运行的操作，请持续跟进，并在创建另一个计划前先对不确定的结果完成对账。

自动恢复会遵循继任者已验证的控制器授权，并保留经过审查的配置。其取消列表为空：回滚无法取消在原始审查之后启动的备份。必须等待新的活跃尝试完成后，回滚才能排空。不包含已审查备份准入信息的历史计划仍然可读，但无法激活；请针对当前协议准备一个新计划。

### 回退已接受的节点 {#reverse-an-accepted-node}

使用新的计划 ID 回退一个已成功接受且处于健康状态的目标。仅指定一个节点名称，并使用其先前的完整源提交哈希。由于其保留的运行时已经安装，请省略 `--stage`。

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

在应用前检查 JSON 输出。确认恰好有一个就绪目标，且所有者身份和 PID 未发生变化。其中的 `previous` 必须与已接受的运行时匹配，而 `candidate` 必须与正向回执中为该节点保存的完整 SHA-256 一致。JSON 输出会暴露完整的哈希值。

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

如果就绪状态已经降级，请停止后续更新，并检查当前选择、所有者和清单。对于不确定的回执，请先进行对账。对账仅用于观测结果，而不会执行回退。被拒绝的回退计划需要采用单独审查的隔离（fenced）恢复流程。

### 跟踪批次或恢复中断的交接 {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

规划操作会立即返回一个 ID，同时验证在后台继续进行。使用 `--apply` 时，CLI 会等待验证完成后再提交经过审查的身份标识。对于自动化场景请使用 `--json`，当调用方需要幂等规划时请使用 `--request-id <uuid>`。同一个 ID 会绑定所请求的提交、节点选择和暂存选项。提交后关闭客户端不会中断已由控制器接收的任务。

激活失败时，控制器会停止向后续节点派发任务，并记录观测到的结果。派发前发生的拒绝会使现有版本保持原样。状态为 `failed` 的目标可能表示原始运行时、PID 和选择修订号均未发生变化。状态为 `rolled-back` 的目标则需要有证据表明先发生了激活，随后又回退到了锁定的先前运行时。仅仅看到先前的制品并不足以证明发生过回滚。

当守护进程（guardian）仍能验证所有权时，就绪检查失败的已确认候选版本可以被交还。此前已成功的节点会保留其已接受的版本。因此，整个批次可能处于 `failed` 状态，同时早先的目标为 `succeeded`，而后续目标则从未被派发。CLI 和 Console 会保留这些逐目标结果，包括在后续读取不可用时的权威对账结果。

派发后产生的 `uncertain` 回执会阻塞新的滚动更新，直到对账检查完实时证据为止。对账会观测节点状态，但不会重放交接过程，也不会修复不健康的应用。如果无法证明身份标识，该操作会保持 `uncertain` 状态。在审查完终态结果后，请为任何剩余节点创建新计划。

启用选举机制的多控制器集群需要在各主节点（leader）之间实施接收端隔离（fencing）；在此配置下，该工作流会拒绝派发。升级执行所有者、更改 Node 版本或应用 schema 变更各自都需要单独经过验证的过渡流程。本地 Console 容器遵循其所属控制器的发布流程。

### 服务单元文件保留 {#service-unit-file-preservation}

Systemd 恢复流程会保留已审查服务文件的所有者和权限位，包括在严格的进程 umask 环境下也是如此。它会先写入一个独占的临时常规文件，将其刷盘，重新核对原始身份标识和内容，然后再原子性地替换该文件并刷新其所在目录。如果任一路径存在符号链接或发生并发修改，则会拒绝替换，而不会跟随链接。
