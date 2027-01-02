---
id: "zh/omnitron/backend-handoff"
slug: "/zh/docs/omnitron/backend-handoff"
title: "后端替换"
description: "在常驻所有者保留应用进程的同时替换控制平面。"
locale: "zh"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# 后端替换 {#backend-replacement}

常驻执行将后端与持有应用的进程分离。`omnitron backend upgrade` 在替换后端的同时，由常驻所有者继续保留应用的 PID、进程池、本地拓扑路由、监听器（watcher）以及磁盘日志采集。替换期间 CLI 和 Console 请求会暂时中断，并在替换完成后重新连接；这并不意味着控制平面在替换过程中不间断可用。

在 POSIX 系统上，常驻执行为可选开启。它支持非托管运行模式，以及分别为执行所有者和后端守护进程（guardian）配置独立的操作系统服务。旧版单服务布局会被拒绝：单纯脱离一个子进程并不能建立独立的服务所有权。替换所有者或其 Node 运行时仍然需要应用维护窗口。

有关所有者、守护进程、节点拓扑和 Console 术语的可视化介绍，请先参阅[架构指南](./architecture.md)。

## 选择更新机制 {#choose-the-update-mechanism}

| 用途 | 入口 | 边界 |
| --- | --- | --- |
| 更新本地监管、Console 和已记录的栈 | `runtime update prepare` / `apply` | 审查完整的本地计划，并可能重启其中列出的应用；参阅[本地运行时更新](./cli.md#local-runtime-updates)。 |
| 替换本地常驻后端 | 通过本地监管器执行 `backend upgrade <sealed-dist>` | 保留所有者和应用进程。Fleet 无法更新发起操作的控制器自身。 |
| 替换远程托管后端 | `fleet rollout` 或 Console **节点 → 托管后端更新（Nodes → Managed backend updates）** | 使用封装构建（sealed build）以及在 CLI 和 Console 间共享的单一持久化回执。 |
| 引导升级较旧的独立守护进程 | 原生 `backend guardian prepare` 及经过审查的 `apply` | 在使用 `kernelHandoff@1` 之前的独立、经验证维护窗口。保留所选后端与所有者。 |
| 替换耦合主机的工作区包 | `fleet upgrade` 或 Console **高级 · 工作区源码包升级（Advanced · workspace source bundle upgrades）** | 使用旧版主机/应用契约，且可能重启应用。独立监管的主机需要使用托管后端路径。 |

从耦合守护进程首次过渡到独立所有者，仍然需要应用维护窗口。Fleet 计划和守护进程更新都不会将应用所有权转移给新的所有者进程。

对于本地运行时更新，`prepare` 所记录的各个应用健康状态会在整个 `apply` 与最终验收阶段作为验收底线。如果在准入或进程变更前的重新检查中发现健康状态恶化，更新将被拒绝，并保持已审查的计划不变。仅健康状态好转不会改变审查摘要。代数（generation）、配置、运行时角色和基础设施检查仍然适用；工作进程轮换仍然可能使已审查的代数或资产清单失效。

最终验收在单一观测截止时间内涵盖所有角色、应用就绪状态、源码监听、保留的启动项、Console 以及原生基础设施。启动过程中的瞬时就绪等待不同于所有权冲突或未知结果。超时或丢失的观测会保留未确认的回执；此时请使用 `runtime update reconcile <digest>` 来直接验收已完整观测到的在服候选项，而无需再次重启。有关恢复决策和相关命令，请参阅[本地运行时更新](./cli.md#local-runtime-updates)。

原生服务安装会在后端 RPC 就绪之前返回。在经过审查的启动观测期间，JSON `status` 会报告 `DAEMON_UNAVAILABLE` 以及结构化的缺失状态（`stopped`、`stale`、`silent` 或 `unknown`）。前三种状态在共享截止时间内保持待定；未知的传输故障和身份冲突则会中止验收。缺失 RPC 绝不会被视为成功，也不构成启动另一个所有者的许可。

在当前的 `main` 分支上，冷启动通过与显式 CLI 命令相同的生命周期服务来负责创建 Console。经过审查的计划会为更新选择目标 Console，并为回退恢复精确选择先前的 Console，即使临时恢复后端处于另一版本时也是如此。此前已禁用的 Console 会保持禁用状态。运行时更新会观测该结果，而不会启动一个相互竞争的 `webapp start`。热后端交接则会保留当前正在提供服务的 Console。当恢复需要来自不同发布版本的 Console 资产时，冷启动器必须声明支持 `coldConsoleProtocol: 1`。恢复流程会在停止候选项之前验证该能力及保留的 Console 产物；不支持该能力的较旧启动器会保留回执和相关进程以供排查。

即使在后端从未就绪的情况下，恢复流程也必须能够正常运作。`xec update local-stage` 会构建并安装一个封装的修复 CLI，而不会将其选定为当前版本或要求存在正在提供服务的后端。该 CLI 可以在不激活自身运行时的情况下恢复较旧的精确回执。在 macOS 上，一条受限的恢复路径会独立验证空置、空闲且未被认领的候选所有者、其守护进程、所选产物以及原生进程证据。它会在停止对应服务前记录该即将退出的所有者，随后使用原计划中的恢复方案。如果存在存活的后端、应用、工作进程、待处理操作或未知进程身份，该路径将被拒绝。回执绝不会被手动编辑，且常规在服后端的恢复检查仍然有效。

本地更新的备份准入会在后端替换与恢复过程中跟随持久化的原生回执。一旦终态回执持久化完成，调度计划即自动恢复，无需单独发出释放通知。状态未知的备份操作会保留其资源占用；已完成的运行时更新不会代为解决这些操作。

请验证正在执行的更新工具实现了此契约，并检查独立观测到的运行时角色；仅准备或安装产物本身并不会将其激活。

## 所有者兼容性 {#owner-compatibility}

兼容的 RPC 封装格式并不意味着生命周期行为也兼容。封装后端会声明其所需的所有者契约；所有者则会通告其已实现的契约。当前的 `stackControl@1` 契约包含持久化的栈意图（stack intent）、准入围栏（admission fence）以及经确认的进程终止。栈停止与启动准入覆盖相同的完整栈前缀，包括带有旧版嵌套名称的保留应用。当其父栈处于围栏隔离状态时，监听与恢复机制无法重启此类应用。

可选的 `executionScopes@1` 所有者契约针对 `{ project, stack, application? }` 复用了这一持久化机制。私有的 Netron 操作 `inspectExecution`、`stopExecution` 和 `enableExecution` 将应用停止绑定到其启动代数和父栈修订版本。子围栏在所有者重启后依然保留；启用父栈无法清除子围栏。恢复子项需要提供其观测到的意图修订版本。在启动任何进程之前，已安装栈的恢复流程会拒绝单独处于围栏状态的子项。较旧的所有者在发生 RPC 或恢复状态变更之前就会被拒绝。

该契约是一个所有者原语。公开的具名 `stop` 操作仍然用于控制当前执行，但不会提交这种持久化的子围栏；因此不得用它来承诺启动恢复后的互斥性。Console 或 CLI 中也不存在将单个应用在其工作树与发布版本之间切换的选择器。启用该契约需要独立于后端更新之外进行一次所有者过渡。在降级所有者之前，请先显式协调子围栏：旧版所有者无法识别它们。

可选的 `stoppedStackReconciliation@1` 契约允许显式的本地栈启动来协调已停止栈的完整应用图，无论其来源是选定的发布版本还是已注册的开发配置。所有者会验证当前父修订版本、所有保留的代数以及是否不存在活跃进程句柄。它会撤销过时的源码监听，并仅注销不在所选应用图中的注册项。日志、发布归档、基础设施及其他栈均保持不变。停止操作与协调操作共享同一个在途执行边界；并行启动无法重新打开该栈。

控制器会在持久化停止围栏之后提交其现有的 SQLite 发布版本选择。写入失败、回复丢失或监听器故障都会使栈保持在围栏状态，以便检查以及显式重试或回滚。自动启动/恢复绝不会注销保留的注册项。该契约对于后端交接而言是可选的；较旧的所有者会继续支持未变更的栈成员关系，并在控制器更改选择之前拒绝应用图变更。更新所有者本身仍然需要应用维护窗口。参阅[更改本地栈的应用](./releases.md#changing-a-local-stacks-applications)。

在规划激活之前，请使用**候选项的 CLI** 运行 `backend upgrade <sealed-dist> --check`。它会在委派给守护进程或排空后端之前，验证所选实例的所有者身份及契约。在准备交接前会再次执行该检查，并且候选项在接管控制权之前也会独立验证其所有者。没有能力声明的较旧所有者无法满足新要求。版本不匹配同样会被拒绝；较大的版本号并不会被假定为向后兼容。

`backend status --json` 会暴露 `execution.ownerCapabilities`。缺失该字段表示后端未上报这些契约；空对象则表示其所有者未通告任何契约。`handoffSupported: true` 描述的是交接机制，而非与所有未来后端的兼容性。如果缺少所需契约，请保持当前后端继续运行，并准备包含应用资产清单、就绪预算与回滚方案的受控所有者过渡。切勿通过替换正在使用的文件或修改通告的能力来绕过拒绝检查。

候选项预检（preflight）具有 30 秒的截止时间。失败时会保留结构化的 `BACKEND_PREFLIGHT_*` 错误码，其中包含运行时哈希、子进程 PID、已耗时、最后上报的加载阶段、退出状态以及受限的 stderr 输出。CLI JSON 会保留通过 Netron 传回的相同错误详情。加载进度消息仅用于诊断：准入仍然需要成功的协议响应。阶段为 `not-reported` 的超时意味着未收到任何有效进度；它既不能确定具体原因，也不能作为激活候选项的理由。

热更新要求在服后端及其守护进程均支持 `backendHandoffReviewProtocol: 1`。`--check --json` 会返回一个只读的准入信息，其中包含控制器身份、有效配置摘要以及精确的备份尝试记录。在恢复处于 `pending` 状态时，它可以检查已知且归属当前所有者的备份；但它不会发布就绪证书、取消任务或授权退出旧进程。结果未知的备份、恢复操作以及外部操作仍然会阻塞审查。

单独执行的 `backend upgrade` 属于即时操作：它会在该次调用中获取新的准入。单独运行的 `--check` 仅作检查之用，而非保存下来的批准凭证。Fleet 与 local-sync 计划则会在多次调用之间保留其经过审查的准入。

应用该准入时会使用备份操作日志的比较并交换（compare-and-set）修订版本检查。已完成审查的尝试会被直接观测，而不会重放。新的尝试或变更的活跃修订版本需要制定新计划。排空（drain）完成后，控制器会冻结其检查点，并将注册表、有效定义、已解析的基础设施声明及原生 ID、执行环境、所有者授权以及应用资产清单与审查结果进行比对。候选项会在旧进程退出前依据该精确冻结的检查点检查原生基础设施。丢失的 prepare 确认不会自动重试：请先检查原始凭据（ticket）和检查点，然后再继续操作。

## 首次切换 {#first-transition}

在规划更新前，请先运行 `omnitron backend status --json`。`mode: coupled` 表示后端直接持有其工作进程。这些正在运行的 fork 进程与线程在不改变其生命周期的情况下，无法转移给另一个父进程。**首次切换需要执行一次受控的应用重启。**升级命令在排空或停止任何进程之前，会直接拒绝旧版守护进程。

在经批准的维护窗口期间，保留当前配置、项目注册信息、运行中实例清单以及之前的构建产物。将以下内容合并到现有守护进程配置中；切勿替换其认证或访问控制设置：

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

该目录必须属于守护进程用户，权限模式为 `0700`，且路径长度须足够短以满足 Unix 套接字路径限制（生成的最长套接字路径不得超过 100 字节）。检查点与套接字文件使用 `0600` 权限。配置必须可序列化；可执行钩子应放置在应用引导模块中。

从已封装的后端构建产物启动，并验证应用健康状态、就绪状态、子进程 PID、池成员关系以及已注册运行时的完整性。应用引导工作进程使用其应用自身安装的 Omnitron 适配器与 Titan 实例，独立于后端依赖树保留依赖注入（DI）标识（类模块入口还会在 `afterCreate(app, RootModule)` 中接收到确切加载的 `RootModule` 构造函数，而受信任的执行宿主会通过 `@omnitron-dev/omnitron/storage-bootstrap` 挂载专用的单次申领存储执行器）。若适配器不兼容或缺失，则会返回明确错误并拒绝启动。

## 构建与封装 {#build-and-seal}

在独立的检出目录或暂存目录中执行构建与测试。切勿在运行中的应用底层重新构建依赖。源码树必须保持干净，且后端必须包含有效的 `BUILD.json`。

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

封装工具（freezer）会将已安装的运行时依赖闭包及当前 Node 可执行文件复制到由实例账号所有的新目录树中（以 4 路并发复制带编号的包，同时保留 Node 22 二进制文件并拒绝合并到已存在的根目录中），重写产物内部的包链接，并将文件哈希记录在 `RUNTIME.json` 中。它不会执行任何安装脚本、包升级或网络操作。可选的 `package=compiled-package-directory` 参数用于显式选择已构建的工作区包；其版本必须与已安装的依赖图匹配。请保留当前已封装的产物以便回滚。若该包包含 Console，其完整构建输出必须位于 `webapp/dist/index.html`；不完整的 `webapp` 目录将被拒绝。无头（Headless）包则省略该目录。请在封装前包含前端产物，而不要在安装后修改已有产物。

启动该发行版时，请使用该产物自带的 Node 可执行文件与 CLI：

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## 永久安装与冷启动 {#permanent-installation-and-cold-start}

`backend upgrade` 在排空后端之前，会先将候选版本与回滚版本同时安装到实例的永久存储中。每个目录均在 `$OMNITRON_HOME/runtime/releases/` 下按其完整 SHA-256 寻址。复制过程绝不会移动或重写正在运行的发行版。在发布与执行之前，系统会对复制后的 Node 可执行文件、后端及依赖闭包进行重新校验；若目标目录已存在且内容不一致，则会拒绝操作。

启动选择器以事务方式存储在 `runtime/state.db` 中，复用现有的守护进程状态存储并提供完整的 SQLite 持久化保障。它记录当前发行版、上一发行版、选择器修订版本以及单独固定的启动器（launcher）发行版。排他性的安装租约可防止并发升级器或选择器同时操作；已中止安装程序的租约可被恢复。冷启动过程会共享该租约直至守护进程初始化完成，从而消除版本选择与 PID 文件之间的竞态条件。

首次升级成功后，请使用稳定的入口点：

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

对于不同的 `OMNITRON_HOME`，启动器位于对应实例的 `runtime/bin` 目录中并保留该实例路径。它会跟随所选发行版并使用该发行版自带的 Node。常规的后台分离（detached）与前台启动路径同样遵循该选择器。若所选产物缺失、被修改或不兼容，将直接报错，绝不会隐式回退到源码检出目录。

前台启动会在初始化完成后释放安装租约，同时保持守护进程继续运行。将请求转发至所选运行时的启动器会等待该进程结束并保留其退出状态码。原生 CLI 验证覆盖了后台分离启动、已安装环境下的前台启动以及从其他运行时转发，包括 RPC 关闭以及对已在运行的守护进程执行重复调用的场景。

若要在后端与执行宿主均已停止时准备安装：

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` 仅执行复制与校验。若存在运行中的后端或执行宿主、未完成的激活状态或不兼容的迁移切换，`select` 会拒绝执行。对于正在运行的常驻安装实例，请使用 `upgrade`。选择某个发行版不会重放旧的交接检查点：常规冷启动会读取当前的项目注册表与配置。若存在仍处于存活状态且运行着已有应用的执行宿主，则仍需执行经校验的恢复流程，而非启动对账。

激活意图在旧进程退出前即已持久化；只有在完成对外就绪检查与应用标识校验后，选择器才会提交。如果协调器意外终止或发布失败，未完成的激活状态会阻止冷启动。`backend recover` 可以在不启动第二个控制器的情况下验证并确认已就绪的后继实例；否则，它会在确认原后端已不存在且执行宿主清单未发生变化后，恢复至经过验证的回滚版本。在此状态下，仍可通过稳定启动器使用管理诊断与恢复功能。激活成功后，经过验证的管理发行版将成为恢复引导版本；失败的候选版本无法替换它。后续向旧版本的回滚也会保留该具备管理能力的发行版。

`execution/active-backend.json` 仍作为诊断回执保留。安装数据库则充当启动选择器。系统不会自动删除发行版：请保留当前选定版本、回滚版本、启动器版本，以及仍被执行宿主或应用使用的所有构建产物。特别需要注意的是，安装永久后端并不会将已在运行的执行宿主从其原始产物路径迁移走。

## 替换后端 {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` 会在不排空请求的情况下同时验证候选构件与回滚构件。每当存在保留的基础设施（包括保留的项目检出网关代际）时，替换过程会在委托给现有 guardian 之前以及在退役前针对冻结的检查点再次验证**候选者与回滚者双方**的接管情况，并通过类型化的问题代码（`inspection-unavailable`、`ownership-unverified`、`unhealthy`、`probe-unverified`、`probe-pending`、`peer-unverified`、`peer-unhealthy`）区分容器拒绝与对等方拒绝。在未发生变更且完全匹配的运行中分配实例上执行启动后验收时，`probe-pending`（仍然健康的代际上出现陈旧或失败的原生探针）会在观测截止期限内推迟验收，而不是立即判定失败。`omnitron backend select <sha256> --check` 还支持 `--check-return <selected-sha256>`（与 `--schema-plan` 不兼容），用于在单次只读检查（`returnCheck`）中验证部署与回退运行时、双向迁移以及实时冷启动基础设施预览，并在支持直接冷启动 A→C 替换时报告 `directPairRestartProtocol: 1`，同时为在所有者切换前需要重新投递或检查回执的用户服务控制器托管应用报告 `infrastructure.ownerActions`（`redeliver` / `inspect-receipt`）。`omnitron --json backend install` 会在管理接收端安装时报告 `receiverRetentionProtocol: 1`，并在复制前预检查拒绝时发出 `RuntimeCopyRefused`（`kind: 'runtime-copy-refused'`）。激活阶段会在退役前重复执行验证。默认拒绝发生变更的数据库迁移文件。兼容的主数据库模式扩展需要下文所述的独立、精确的计划。替换过程在开放公共入口之前，还会通过 Omnitron 共享的 Kysera 运行器检查现有的迁移日志。待处理、已变更或未经批准的未知迁移会拒绝就绪；此检查绝不会创建历史记录或应用迁移。没有校验和的旧记录仍会被 `omnitron migrate verify --daemon` 明确标记为未验证。单独应用迁移无法绕过构件兼容性检查。

替换过程按以下边界逐步推进：

1. 拒绝活动的 SSH 会话、文件传输、流水线和发布构建。将已准入的 RPC 调用、属性操作、Netron 任务和基础设施协调排空，直至其返回响应。
2. 验证并安装候选/回滚构件；校验原生容器标识与规格。将项目所有权、重试退避、监控配置和应用标识捕获到私有检查点中。
3. 暂停指标轮询和告警评估。完成所有已请求的子样本采集并持久化已接收的批次。等待已在处理中的告警任务完成。上述步骤全部成功后，在允许新控制器的首次变更之前记录新的控制器授权。所有者会在写入和确认时检查 epoch。
4. 仅退役后端服务。所有者继续运行应用程序并捕获日志。
5. 启动候选后端并接管现有基础设施。候选后端就绪后开放公共 RPC 并恢复指标轮询。
6. 验证公共就绪状态、所有者标识、epoch、应用 PID、启动时间和重启次数。仅在全部验证通过后才完成退役。

**如果交接在退役前超时。** 当前提供服务的后端会恢复轮询。请检查 `omnitron --json backend installation` 以确认是否存在未完成的激活，并检查 `omnitron --json status` 以查看所有者和应用的代际。`omnitron --json metrics` 会显示最后一次提交的写入、排队中的样本以及此进程中丢弃的计数。

基于 `0f4b697b` 或其后续提交构建的服务端后端，会在 30 秒截止时间到达时报告其正在等待的操作。例如，`child metric sampling` 表示存在未完成的拉取，`metric storage flush` 表示持久化操作，`writing the firing delivery receipt` 表示告警发送后的数据库写入操作。`pendingSamples` 和 `writing` 会显示该时刻指标队列的状态。指标持久化可能在通知仍在投递过程中就已经完成。较旧的构建版本会对所有这些等待统一报告单个指标超时。

工作池可以在交接后按照其常规回收策略替换工作进程。请先比对在移交时捕获的清单。对于后续发生的 PID 变更，可将所有者日志中的工作进程 ID 与其回收原因（例如 `max_lifetime`）及退出码进行对照。

失败的候选后端会被停止，先前的构件会在新的 epoch 下重新启动。回滚不会复用旧授权。如果无法证明标识或清单得到了完整保留，系统会停止自动恢复，而不会盲目猜测要终止或重新拉起哪些进程。

在创建容器之前就已失败的服务，当原生 Docker 检查确认该容器确实不存在时，可以移交其失败状态。检查点会将这种不存在的证据与期望服务及其错误信息分开绑定；候选后端会再次验证该证据并保留失败状态。Docker 守护进程不可用不能作为容器不存在的证据。如果此前观测到的容器丢失、容器标识/规格发生变化，或是缺少该证据的旧版检查点，仍然会拒绝移交。交接过程不会修复基础设施，也不会将失败的服务转为健康状态。

### 验证早期的挂载回执 {#historical-mounts}

部分较旧的后端会按照 Docker 返回的顺序记录挂载信息。在交接期间，候选后端会对每个保留的容器检查一次。如果规范化比对结果存在差异，候选后端可以将完整的早期回执与按原始顺序排列的相同观测结果进行比对。但不能跨服务混用比对格式，也不能尝试其他替代排序。

匹配成功后，监控器会改用规范化比对。它会保留原始批准记录用于恢复，并在回退时再次检查相关资源。如果缺少所需证据，交接就会停止。变更过的网关文件需要单独执行[经过审查的配置更新](./releases.md#prepare-gateway)。仅凭运行中的容器本身，无法证明其工作进程加载的是哪份配置。

## 后端崩溃后的恢复 {#recovery-after-a-backend-crash}

封装的常驻后端会在所有者套接字旁边的 `execution/recovery.db` 中维护一份私有恢复日志。它复用了启用 `synchronous=FULL` 的守护进程 SQLite 存储。在更改所有权账簿记录之前，它会先持久地使上一份证书失效；如果写入失败，则会拒绝此次变更。最后一份快照仍会私下保留以供诊断，但绝不会被接受为当前的恢复证书。

每隔五秒，处于空闲状态的后端会在不排空入口流量、不置备容器也不暂停应用的情况下，读取其所有者、项目注册表和基础设施账簿记录。它只发布不存在未完成执行变更或生命周期操作的稳定代际。活动的 SSH 会话、文件传输、流水线和构建会阻止证书签发。未发生变化的快照不会重复写入。`execution.recovery` 会报告 `pending`、`ready` 或 `unavailable` 及对应原因；处于待处理状态的操作并不代表应用健康故障。

不带检查点参数运行 `omnitron backend recover`，即可从当前证书恢复已崩溃的后端。如果存在存活的控制器、未完成的激活、未经验证或不一致的已选构件、被外部修改的项目注册表、发生变更的所有者/控制器授权，或已记录应用清单中的任何差异，恢复操作都会拒绝执行。基础设施接管会在公共就绪之前检查实际容器规格。恢复过程会获取一份新的带防护栅栏的授权，并沿用与计划内更新相同的经验证替换路径；它绝不会重放应用启动或迁移。

在变更期间发生的崩溃可能会导致恢复处于未认证状态。发生变更的进程清单（包括签发证书后的应用重启）同样需要核对协调，而不能自动接管。请根据报告的原因和私有日志进行排查；切勿为了通过检查而停止仍在运行的所有者。如果恢复过程本身在准备好授权后被中断，运行时安装目录会记录供 `omnitron backend recover /absolute/private/handoff-ID.json` 使用的显式交接检查点。

其他定向恢复与升级控制项：

- **已认证候选者回滚：** 如果候选后端在最终清单检查失败之前就已经发布了自己的恢复证书，可使用 `omnitron backend recover <checkpoint> --certified-candidate --check` 和 `--review <sha256>` 预览并执行回滚。
- **冷态当前状态恢复：** 当经过审查的写入器在 `unconfirmed` 挂起状态下退出后，检查 `omnitron backend installation --recovery`（`userServiceBinding`），并使用 `omnitron backend recover --current-state --check` 审查恢复方案，随后使用 `--review <digest>` 执行。
- **Guardian 检查点与预检升级：** 使用 `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` 从现有恢复检查点准备 guardian 替换，或使用 `omnitron backend upgrade <dist> --from-check <file>` 执行绑定到已保存检查文件的升级。
- **进度报告、重新验证与自动本地同步：** 设置 `OMNITRON_UPDATE_PROGRESS=1` 可在执行 `omnitron --json runtime update` 期间向 stderr 流式输出以换行符分隔的进度事件。对于未变更的本地开发范围，可使用 `pnpm exec xec update local-auto --status` 和 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`（在关闭/启动期间，两侧各最多等待 60 秒以处理带有 `code: 'execution-busy'` 的瞬态 `pending` 恢复证书；复用此前 `--dry-run` 阶段已验证的已安装运行时及匹配的预备计划，通过 Turbo 增量构建控制器并从其所属包解析控制器验证器，遵循 `OMNITRON_DEV_BUILD_ENV` 中明确列入允许列表的编译器环境变量，并在验收后将清理工作移交给记录在 `runtime/accepted-cleanup.json` 中的分离式后台工作进程，同时仅在连续无间断的已验收所有者交接链上释放 `runtime/local-updates/` 中的过时角色引用）；在桥接早于检出网关重启恢复能力的旧版本地后端时，可使用 `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`（`stack revalidate --checkout-restart`）；或使用 `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` 进行主机升级（包括通过 `xec host-operator --user-pair` 暂存的 Linux 用户管理器 `kind: 'user'` 常驻交接，其中 `verifyManagedBoot` 会在常驻重启过程中重新校验已安装的回执、可执行文件、基础设施和发布目录树）。
- **Studio 与 Flows 回滚兼容性：** 在将控制器回滚到较旧的封装发布版本之前，请检查 `shared/controller-journal-formats.json`（`studioProviders: 1`），并排空或隔离活动的 Studio 团队轮次、并发适配器会话以及对等流传输；早于某日志格式的旧版控制器无法安全地重新打开较新的房间或流传输记录。

该日志本身并不会安装操作系统监督程序，也不保证能够从所有者或主机故障中恢复。在非托管模式下，仍然需要运维人员或外部控制器在确认后端已停止运行后调用恢复流程。

## 独立的操作系统监管 {#independent-os-supervision}

启用 `executionHost.enabled` 后，`omnitron service install --prepare` 会在 `runtime/supervision-plan` 下写入一份可供审查的计划，而不会停止进程或加载操作系统服务。该计划包含私有运行时配置和两个服务的定义。对于正在运行的后端，准备阶段需要其当前的恢复证书，并从该进程获取环境变量。对于待处理的证书，它最多等待 15 秒，并在两次尝试之间释放安装租约以便发布方继续推进。每次尝试都会重复准入检查；证书必须同时匹配当前的后端 PID 和所选运行时。等待超时会报告具体的拒绝原因，且不会发布部分计划。该等待过程绝不会停止进程或绕过恢复校验。安装过程会在暂停期间保留已准备的环境变量，而不会用执行安装命令的 shell 中的值去替换它们。活动状态的非托管所有者无法就地更改操作系统服务所有权：请在执行 `omnitron service install` 之前完成受控的初始停机。安装过程会拒绝正在运行的后端或所有者，而不会隐式地将其停止。

默认计划会将两个角色都固定到所选运行时。若要准备一个不同的已安装所有者，请使用 `omnitron service install --prepare --owner-runtime <sha256>`。常规制品校验器会根据所选后端检查其封装字节、原生兼容性以及执行能力。计划会记录两个哈希值，并从各自的可执行文件生成每个角色的配置；安装时要求所有者哈希、所选后端哈希以及服务作用域保持一致。这允许在不编辑已生成服务文件的情况下使用经过显式验证的恢复组合。但这并不代表应用或数据模式兼容：请单独对它们进行验证，包括任何源码监听方面的限制。

停止实例后，可重复运行 `omnitron service install --prepare` 以审查不同的已安装所有者或新选择的后端。准备阶段会校验已保存计划的结构、实例、执行目录、服务作用域以及原生角色标识。它会原封不动地复制已保存的私有环境变量（包括其中的密钥），即使执行准备命令的 shell 中没有对应变量也是如此。无效的已保存记录将被拒绝；准备阶段不会用 shell 默认值将其替换。请在安装前审查新计划。在显式执行准备操作并记录下对应绑定关系之前，安装过程仍会拒绝发生变更的所有者或后端选择。

准备阶段与安装阶段共享运行时操作锁。安装还要求 launchd 作业处于未加载（unloaded）状态，或 systemd 单元处于非活动（inactive）状态且没有排队中的作业，并在写入活动文件前重新检查进程证据。若操作系统查询结果未知，则拒绝安装。对于计划内的所有者维护窗口，首先要求具备就绪的恢复证书、没有待处理操作的就绪 guardian，以及已落定的运行时选择；证书可能会在交接完成前就达到就绪状态。

对于所有者维护窗口，请先使用 `stack stop <project> <stack> --keep-infrastructure --dry-run` 审查并停止每个应用栈，然后使用其审查摘要执行同一模式。此操作会保留数据库、缓存、其他栈容器、所有权及已选发布版本，同时持久禁用应用恢复并隔离监听器和恢复启动。在关闭原生所有者服务之前，请确认进程已退出并核对每个节点的回执。当计划要求基础设施保持可用时，切勿用完整停栈替代该操作。仅保留容器本身并不能证明应用或数据模式恢复的安全性；请单独验证确切的发布版本和领域恢复逻辑。在新的所有者通过验证后，显式启动经过审查的发布版本并检查其健康状态。后端或所有者的重启不得静默撤销此次维护性停止。

所有者在 macOS 上运行于 `dev.omnitron.owner`，在 Linux 上运行于 `omnitron-owner.service`。现有的守护进程服务运行一个 guardian，由其持有所有后端代际。它使用与 CLI 相同的替换和经认证的恢复函数。CLI 的升级与恢复操作会通过其私有 Unix 套接字进行委托，因此从 shell 启动的后继进程无法脱离操作系统监管。在查找监管器之前，所选后端的私有控制标识会决定其所属的实例主目录；自定义公共套接字绝不会被重定向到调用 shell 的默认实例。恢复操作从经过校验的检查点或经认证的日志中获取实例，并检查其执行目录。guardian 会拒绝其他实例的升级或恢复请求。没有任何公共 HTTP 端点会暴露该套接字。

定期的 guardian 健康检查并不代表一次运维操作。在该只读检查完成期间，最多允许一条命令预留准入资格，最长等待十秒。第二条命令、主动恢复或关闭操作将被拒绝。准入阶段会在开始工作前重复执行隔离检查。超时的命令绝不会在之后被执行，且 `operationPending` 包含已预留的命令。该修复位于 guardian 中：仅替换后端无法更新旧版 guardian 的准入行为。

在接受托管所有者之前，后端会校验原生 launchd/systemd 主 PID、其 guardian 父进程，以及在 Linux 上校验分离的所有者/后端 cgroup。仅靠配置或环境变量标志无法确立隔离性。服务入口点会在导入运行时之前校验其固定的制品。后端候选进程保留在 guardian 的进程组中；所有者与应用进程则保留在各自独立的服务中。

如果后端进程终止，guardian 仅会从经认证的检查点或已记录的中断激活状态中对其进行恢复。如果 guardian 进程终止，操作系统会重启它，并应用相同的所有权检查。恢复重试使用有界退避策略，并在无法证明状态时保留原因。即使在后端不可用时，`omnitron service status` 也能读取 guardian 诊断信息；私有的 `execution/supervisor.log`、`supervisor-state.json` 和 `backend-startup.log` 提供了底层证据。对于正在运行但未经校验的后端，系统绝不会自动复制或终止它。

所有者服务在同一次主机启动期间崩溃后特意不会自动重启。某些经典应用使用独立的进程组，因此新启动的所有者无法假定其前任的所有进程都已消失。一份持久化回执用于区分干净关闭、主机重新启动以及不确定的所有权状态。在进行所有者恢复之前，请先协调处理仍在存活的进程；仅修改回执本身并不构成协调。常规的 `omnitron down` 会同时停止服务和应用，而 `omnitron up` 会重新启动它们。当存在经认证的检查点时，仅针对后端的操作系统重启会保留正在运行的应用。

对于系统作用域，请以非 root 实例所有者的身份运行 `omnitron service install --scope system --prepare` 进行准备，然后由管理员将经过审查的单元文件安装到报告的路径中。系统单元会显式指定该账户。切勿以 root 身份准备应用运行时，也不要将密钥复制到单元的环境变量指令中。私有监管记录会保留所需的运行时环境变量值；单元定义仅携带实例路径。

### 迁移现有 Linux 节点 {#migrating-an-existing-linux-node}

耦合式守护进程持有其自身的应用进程。首次向独立系统服务过渡时，需要一次受控的应用重启。后续的**后端**替换将保留所有者、应用 PID 以及运行时依赖绑定。替换所有者本身仍然需要维护窗口。

使用该节点的 Node 可执行文件和已安装依赖准备一份封装副本。在停止任何组件之前，校验其应用引导读取器、运行健康状态、私有套接字权限、原生监管器标识以及已保存的环境变量。保存旧配置、单元定义、项目注册信息以及在线 SQLite 备份；在正在运行的安装环境旁准备好新的所有者/后端单元以及具体的回滚流程。

替换所有者还需要执行双向的冷应用恢复检查。针对候选版本和回滚版本，结合实际的项目注册信息、配置输入以及所选归档文件运行常规发布准入检查。正在运行的应用所保留的启动句柄，并不能证明在这些输入发生变化后，新启动的所有者仍能加载其发布版本。仅靠后端交接检查通过并不足以证明该恢复能力合格。请在维护窗口之前解决声明漂移问题；切勿在恢复期间绕过摘要校验。

引导子进程和进程池使用应用声明的 `cwd`，若未声明则回退到其项目目录。持久化文件应存放在该处或显式配置的数据目录中，绝不能存放在封装的所有者运行时内。请使用真实的子进程验证这一边界；包哈希未发生变化并不能成为向已安装运行时目录树执行意外写入的理由。

保留现有的实例账户、主目录以及应用依赖绑定。将由 root 持有的遗留安装迁移至另一个账户属于单独的迁移任务：这可能会影响应用文件、凭据以及容器访问权限。对于新的系统级安装，自动化的 `service install --prepare` 流程仍要求使用非 root 账户。对现有由 root 持有的实例进行经管理员审查的迁移时，必须显式保留该身份和私有控制路径；这并不允许运行第二个守护进程或共享套接字。

在批准的维护窗口期间，禁用文件监听，优雅停止应用，确认其进程已退出，然后停用旧的守护进程。启用常驻执行模式，选择封装运行时，并安装这两个独立监管的服务。先启动所有者，再启动后端。在继续处理下一个节点之前，确认原有的应用清单、运行健康状态、就绪的恢复证书、独立的原生 cgroup 以及持久化的日志投递均正常。

分别规划进程启动与领域就绪状态。流处理器可能在重建完整观测窗口的同时已经上线；健康的连接或运行中的 PID 并不能证明其输出已经可用。请根据工作负载的真实数据需求、启动延迟和采样周期来设定验收预算。例如，一个五分钟的输入窗口在边界处可能还需要额外一整分钟。通用的四分钟健康超时会迫使系统执行不必要的回滚，并在该输入中造成第二次数据缺口。

记录最新的待处理检查、其原因以及已等待时间。在诊断中，后续成功的连接会取代早期的套接字错误；当领域健康状态才是真正的阻塞因素时，切勿报告那个过时的错误。保留原始健康检查结果，并在其通过前暂缓依赖该结果的下游输出。绝不要伪造完整性、重放错过的预测，或为了清除数据窗口告警而反复重启健康的采集器。在回滚验证中也应包含相同的就绪要求。如果运行时已成功恢复但数据尚未就绪，请分别报告这些状态，并在关闭维护记录前核实恢复情况。

回滚操作会恢复服务所有权、配置以及保留的运行时。它必须先证明新所有者及其应用进程已经停止。保留新写入的日志、复制确认以及应用数据：切勿用迁移前的 SQLite 快照覆盖它们。保留失败迁移的运行时和执行日志以便诊断。

远程应用部署通过所选运行时、原生 guardian 父进程以及分离的所有者/后端 cgroup 来识别已落定且经过封装的托管后端。陈旧的选择或不匹配的进程将被拒绝。耦合式的 `fleet upgrade` 工作流会在停止或重新绑定任何应用之前拒绝独立监管的节点。对于已注册的远程托管后端，请使用 `fleet rollout`；对于本地监管器，请使用 `backend upgrade <sealed-runtime>/packages/0/dist`。保留仍被应用引用的框架包。

## 现有迁移中的校验和元数据 {#checksum-metadata-on-existing-migrations}

向现有过程式迁移添加声明式校验和不会改变其 Schema 操作。冷选择与后端替换共用的兼容性检查仅在以下情况下允许此变更：所有迁移文件和目录保持不变，且在移除这些字面量校验和属性后，注册表的可执行语法完全一致。名称、顺序、导入的 `up`/`down` 绑定以及 SQL 迁移引用必须保持不变。动态条目、变更的函数体、钩子、额外语句以及替换已声明的校验和均会被拒绝。检查过程仅解析注册表，不会导入它们或执行迁移代码。

较旧的 guardian 仍会逐字节比对完整注册表。候选版本 CLI 会在排空任何进程之前说明此限制。请使用[现有 guardian 切换流程](#updating-the-guardian)安装带有 `migrationChecksumMetadata: 1` 的 guardian，同时保留所选后端、执行所有者和应用进程。随后重新执行 `backend upgrade --check` 以及经审查的后端切换。此操作无需替换所有者；其他所有者能力变更仍属于独立的维护操作。

此兼容性检查不会重写或接管任何迁移历史记录行。历史上的空校验和及其原始执行时间均保持未知状态。回滚到较旧的注册表可能会移除校验和声明，但绝不会从数据库中删除已记录的校验和。该较旧运行时可能无法验证这些声明；不得将其报告为新的完整性证明。变更的 SQL/Schema 仍需要下述独立的 Schema 计划。

## 兼容性 Schema 扩展 {#compatible-schema-expansion}

Schema 变更与后端替换是相互独立的操作。`omnitron backend schema prepare` 会读取运行中主节点的数据库并保存一份私有计划；`omnitron backend schema apply` 则在与常规 Omnitron 迁移相同的 Kysera 咨询锁下应用或恢复该计划。

如果当前活动的启动器版本早于这些命令，请直接调用已验证的候选版本：`<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`。仅安装构建产物不会选中它或更新运行中的启动器。在后端成功激活后，稳定启动器将使用所选发行版。

在准备之前，请先激活一个支持 Schema 扩展协议 1 同时保留现有迁移注册表的兼容桥接版本。对于独立服务，请将 guardian 更新至能够识别 Schema 计划的发行版。这两个步骤都会保留执行所有者和应用进程。不支持兼容协议的旧版后端将被拒绝。

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

准备阶段会安装已封装的候选版本，但不会将其选中或作为后端运行。自 Omnitron 0.4.13 起，它采用与后端交接相同的最新所有权审查机制：在检查数据库期间，已知的本地所有备份可以继续执行。该审查既不会取消备份，也不会认证恢复状态。应用 Schema 仍需要有效的空闲恢复凭证；仅靠准备阶段本身不授权任何 DDL 操作。该计划会标识双方的完整运行时哈希值、实例、实际的 PostgreSQL 数据库和 Schema 标识、未变更的迁移体、有序注册表、精确的新校验和、当前历史记录以及保留的所有者。计划中不包含任何数据库密码。只有候选版本经审查策略中明确声明为向后兼容扩展的迁移才符合条件。仅凭新文件名并不足以通过。已发布的 0.4.13 策略涵盖复制回执结果、指标历史、集群租约以及可为空的流水线准入记录。每个候选版本都在 `schema-expansion-policy.ts` 中声明其支持的扩展。运行时回滚会保留新增列及其数据，不得执行破坏性的降级迁移来擦除已审查的请求或恢复历史。请针对扩展后的 Schema 及其公共 DTO 投影对保留的回滚运行时进行资格验证。

应用阶段会再次验证在线实例与当前选择。它会在执行 DDL **之前**持久化发布精确的兼容性回执，随后在 Kysera 的锁定连接上再次检查历史记录。每次数据库锁获取的超时上限为五秒，单条语句的执行超时上限为六十秒；数据库阻塞会直接报错，而不会导致无限期的 Schema 等待。协调器中断可能会遗留已批准的计划：此时只需重新运行相同的 `apply` 命令即可。已提交的增量变更会通过其记录的校验和被识别，不会重复执行。若出现无关的历史变更、配置漂移、定义缺失或数据库不一致，操作将立即中止。

守护进程日志表现在通过 Kysera 的可空校验和列来存储新的内容校验和。现有名称、时间戳和未知的旧版校验和保持不变；这不会追溯证明旧版源码。只读检查绝不会创建该列。在迁移初始化期间，Kysera 会在持有其现有锁的同时添加该列。已部署的日志表与锁标识均会保留。

仅当私有回执与其自身的不可变构建产物、原始迁移体、数据库标识以及观察到的每一个未来校验和全部匹配时，兼容运行时才会接受未来的迁移历史记录。这也支持在迁移已提交但协调器在将计划标记为完成前退出的情况下进行冷重启。未知或缺少校验和的未来记录行将被拒绝。兼容运行时无法回滚并非由其拥有的迁移。

在包含 `d52ccdde` 的构建版本中，**Linux 存储降级**告警会在主节点上添加 PostgreSQL 迁移 `018_host_storage_alert`，并在 SQLite 节点上添加迁移 `002_host_storage_alert`。在扩展之前，请先运行一个能够区分本地生成告警与来自已认证节点事件的兼容后端。Omnitron 会验证保留的写入方以及精确的迁移体。此前无法确定来源的事件将以未验证状态保留在历史记录中。主节点会在其本地回执中将新 Schema 绑定到两个已封装的运行时。SQLite 节点会在启动时应用其迁移，并且能够在保留完整本地历史记录的前提下回退到该兼容后端。
[主机存储诊断](./diagnostics.md#host-storage-health)

若要回退到保留的桥接版本，请使用 `backend upgrade <bridge-dist> --schema-plan <same-plan>`。Schema 会保持扩展状态。升级与回滚都会重新验证已应用的计划和数据库；`--schema-plan` 并非通用的兼容性覆盖开关。只要仍保留回滚需求，就必须妥善保存该计划、回执、回执索引以及两个已封装的发行版。

自 Omnitron 0.4.13 起，已停止的托管实例可以使用相同的已应用凭据来选择已安装的运行时：

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

数据库会通过私有托管环境进行检查。原始回滚二进制文件会保持固定；修正后的候选版本必须保留目标完整的主节点与工作节点迁移树。已发布的批准记录、数据库标识、注册表顺序、校验和及历史记录都会重新验证。检查过程使用只读 PostgreSQL 会话，不会隐含任何 DDL 或新的批准操作。常规的停止服务要求和基础设施审查依然适用。其他持久化格式（例如经审查的未知备份）即使在 SQL Schema 兼容的情况下，也可能独立禁止切换到较旧的后端。

在发生应用级回滚后，增量 Schema 可能已经提交。对于具有**完全相同迁移定义**的修正后候选版本，可基于保留的已应用计划准备新的绑定：

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

准备阶段会验证原始已封装运行时、数据库标识、注册表顺序、迁移体、校验和以及完整的执行历史。它会保留原始基线；旧版未知校验和仍保持未知。当经审查的扩展已经完成时，应用新绑定会获取相同的迁移锁且不执行任何 DDL。未完成的计划必须先恢复执行；新增迁移、变更的历史记录或外部回滚运行时均会被拒绝。原始计划和回执仍可供审计和回滚使用。

此工作流目前涵盖主节点的 PostgreSQL 扩展。本地节点 SQLite 切换、破坏性 Schema 变更、顺序变更以及对已部署迁移体的修改需要单独上线发布。任何公共 Console 端点均无法执行 Schema 计划或本地构建产物。

## 更新 guardian {#updating-the-guardian}

`omnitron backend guardian` 独立于 backend 选择与执行所有者（execution owner）来管理 guardian。对于受支持的用户服务以及符合条件的 root 所属 Linux 系统服务，`omnitron backend guardian prepare` 会保存一个计划，而 `omnitron backend guardian apply` 会应用或恢复该计划：

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

请将已封装的运行时根目录（sealed runtime root）传给 `guardian prepare`，而不是其 `packages/0/dist` 子目录。该编译目录是 `backend upgrade` 的输入；guardian 安装程序会从运行时清单中解析其自身文件。当这些发行版本不同时，经审查的回滚会使用各个角色所记录的产物。

请使用提供 `--check` 的管理运行时。它会读取已准备的计划，并在不启动切换的情况下重新检查选定的 backend、owner、清单、待处理操作、原生单元以及 Linux 停止边界。请在批准前审查 `phase: prepared` 与 `checked: true`。已完成的计划会返回其先前的回执且 `checked: false`，这并非全新的就绪检查。应用（apply）操作会在安装租约下再次执行这些检查。

在审查当前证据后，单独应用同一份计划。

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

如果已安装的启动器早于这些命令的版本，请直接调用候选版本的 `node` 可执行文件与 `packages/0/dist/cli/omnitron.js`。准备阶段会验证并安装已封装的管理运行时，记录已加载的单元文件及当前的 owner/应用标识，并保存一份私有计划。该操作不会停止服务。此记录包含用于恢复的原始监管配置与单元；切勿公开其内容。

正在提供服务的 backend 通过其经过身份验证的私有控制服务提供公共套接字路径。读取此配置不需要恢复证书。启用 `backupHandoffProtocol: 1` 时，计划还会记录切换过程中可取消的精确本地所属备份尝试。准备阶段和 `--check` 仅检查这些操作。恢复操作、结果未知的操作以及未确认本地所有权的操作仍将构成阻塞项。

应用阶段会将经审查的引用传递给常规的 backend 交接流程。在准备之前，以及在淘汰旧 guardian 之前对照冻结检查点时，切换流程都会重新校验所选 backend 产物及接管契约（adoption contract）。已经完成的尝试仅会被观察而不会重放；新增或发生变更的活动尝试则需要重新制定计划。在排空已批准的备份后，backend 会获取其严格检查点并记录激活意图。只有在此之后，Omnitron 才会停止 guardian 的原生操作系统作业、替换其单元和私有配置，并启动新的 guardian。现有的 backend 发行版会以全新的控制器纪元（controller epoch）恢复运行。owner 和应用进程仍保留在各自独立的作业中。在恢复 backend 控制权期间，CLI 和 Console 请求会暂停。

如果准备响应丢失，计划将保持 `preparing` 状态，并带有持久化的 SHA-256 `prepareBinding`，用于锁定计划 ID、运行时哈希、PID、选择修订版本、控制器授权以及配置摘要（中止时会清除）。继续执行同一计划必须观测到其原始控制器票据和匹配的绑定关系；它绝不会重复执行未确认的准备操作，也不会根据缺失的响应推断操作成功。

在计划等待审查期间，进程池可能会回收工作进程。如果只读检查在淘汰前拒绝了已变更的清单，请准备一份新计划并审查其新的 PID 和清单证据。请保留旧回执。若变更发生在切换启动之后，则需要检查其原始阶段与检查点。

该计划支持断点恢复：在协调器中断后运行相同的 `apply` 命令即可。它会拒绝已更改的单元、不同的 owner、已变更的应用清单或冲突的激活。已完成的计划会直接返回其原始回执，而不会启动另一个进程；请使用 `omnitron backend status` 查看当前状态。如需退回到先前的 guardian，请为其保留的已封装运行时准备一份新计划。此过程不执行数据库迁移，且 backend 候选版本兼容性检查依然有效。

guardian 替换支持用户级 launchd/systemd 服务，以及具有已加载且可独立停止单元的 root 所属 Linux 系统服务。对于系统级作用域，准备阶段会检查已安装的单元、其可执行文件、停止传播（stop propagation）、钩子（hooks）和 drop-in 配置。应用阶段会再次检查这些属性，并保留该单元的账户、环境和工作目录。对于早于带隔离护栏的集群交接（fenced fleet handoff）版本的安装实例，请单独准备并审查 guardian 计划。更新执行所有者的运行时仍然需要应用维护窗口。

在 Linux 上，完整的 guardian cgroup 必须仅包含记录在案的 guardian 和 backend，且不得有被占用的后代组。拒绝结果会将相对组以及预期/观测到的 PID 与冻结或模糊的组状态分开报告。健康检查可能会在根组中短暂启动另一个进程。在准备阶段以及 `applySupervisorTransition` 中的排空后停止边界检查期间，当两个原始进程均存在时，Omnitron 最多可在两次完整检查之间等待 1.5 秒（通过带有 `revalidate` 回调的 `observeServiceFence`）。在停止 guardian 单元之前，它会在短暂子进程退出后验证相同的进程生命周期，并重新校验 owner 清单、启动记录、切换计划、选择项和激活状态（绝不重复执行准备、激活或淘汰）。如果拒绝依然存在，请检查所报告的 PID。缺少进程、存在被占用的后代组或处于模糊的组状态都会导致检查失败。审查和应用阶段都会立即检查当前作用域，包括停止单元前的检查。

内核将 `cgroup.procs` 定义为无序进程集合，且在读取过程中可能重复出现同一 PID。读取器会对排序和重复条目进行归一化处理，同时保持对多余或缺失进程的严格拒绝。进程生命周期、可执行文件标识及 cgroup 成员关系会分别独立检查两次；归一化处理不会免除这些检查。请参阅 [Linux cgroup v2 接口](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files)。

恢复检查点监视器会在 250 ms 后对处于繁忙状态的快照重试一次。这可以避免在共享五秒周期的同一相位上反复采样到短暂的指标排空过程。繁忙的 owner 绝不会被认证：控制器代际（controller generation）、进行中的操作以及所有权修订版本仍必须保持一致。持续繁忙的状态将保持为 `pending`，且停止监视器会取消已调度的重试。

## Owner 关停边界 {#owner-shutdown-boundaries}

owner 更新是独立于 backend 交接的维护操作。在卸载或替换原生服务之前，请通过私有 owner 控制服务排空应用，验证其 PID 已退出，请求优雅关闭 owner，并等待其持久化的正常关停回执（clean receipt）。超时即视为切换失败；切勿启动第二个 owner 或继续处理下一台主机。

新的 systemd owner 单元使用 `SendSIGKILL=no`，同时保留其 cgroup 和 `Restart=no`。停止超时会将未解决的进程留待显式恢复处理，而不会授权强制终止（forced kill）。已安装的现有单元在经过审查的单元更新之前将保留其旧设置。launchd 保留其有限的操作系统超时：请在卸载其作业之前完成私有优雅关停，而不是设置无限的系统关停超时。

owner 会记录各个关停阶段（`watchers`、`applications`、`processes`、`state`、`logs`、`rpc`、`storage`、`complete`）。停止应用时发生的错误不会跳过最终的进程管理器终止尝试。任何失败的应用停止、管理器排空、终止或持久化步骤都会阻止生成正常关停回执；重复调用关停会保留该失败结果。原生 PID 生命周期和空进程组仍必须独立验证。公共应用接口 `stopAll` 会使管理器保持可用状态；只有 owner/生命周期（owner/lifecycle）才会执行其终结关停。请保留非正常关停回执和原生日志（native journal）。恢复操作需要关于已记录 owner 生命周期、已停止应用清单以及空操作系统进程组的证明；仅修改回执本身绝不能作为证明。在记录显式对账（reconciliation）时，请保留该证据和原始回执。

显式崩溃对账支持 macOS 上的 launchd 和 Linux 上的 systemd 系统服务。CLI 会在单独批准的排空操作之前封装原生观测结果，然后在签发一次性确认前再次进行验证。准备阶段要求证明所有已记录的先前 owner 标识均已消失，且不存在存活的 owner 套接字。存活的 backend/guardian 及其套接字会保留在已封装的清单中；它们不会妨碍准备可供审查的计划。但在确认之前，必须连同所有已记录的应用进程和套接字一并停止它们。准备阶段绝不会授权排空或启动新的 owner。替代 owner 会在继承描述符内核锁（macOS 上为 `lockf`，Linux 上为 `flock`）下检查相同的证据。辅助进程退出后，该锁仍由 Node 持有；进程死亡会自动释放该锁，无需删除陈旧的锁文件。原始的非正常关停回执保持不变，且持久化的消费记录可防止在确认发布中断时发生重放。

macOS 证据会绑定 launchd 域与启动会话 UUID（boot-session UUID）、PID 诞生标识、观测到的后代进程、保留的进程组以及执行目录 Unix 套接字。其中包含非 Node 工作进程。主机和进程生命周期隔离护栏共享稳定的 `kern.bootsessionuuid`；旧版 `kern.boottime` 文本的变化绝不能作为重启的证据。脏旧版回执会被保留，并且只能通过显式封装对账绑定到当前 UUID。正常的旧版关停回执对于常规启动依然有效；日志组装会保留不可比较的存活旧版写入器。进程诞生时间通过统一的共享标识契约以 UTC 采集，供日志恢复、原生 owner 证据和发布协调共同使用。当其 PID 仍然存活时，旧版本地时间标识将始终处于模糊状态；更改观测者时区无法证明进程已死亡或解除更新护栏。新的 macOS 恢复计划使用协议 2，因此较早的恢复工具会拒绝此类计划，而不会误解 UTC 标识。请针对此类计划使用当前的恢复工具和 owner；旧版 owner 则需要单独审查的兼容恢复流程。发布日志会在规范生命周期旁保留一个空的旧版诞生字段，以便旧版 backend 在回滚期间保守地保留存活写入器。与 Linux cgroup 不同，进程组无法揭示在观测前已脱离并重新挂靠父进程（reparented）的未记录进程。请提供完整的已记录进程队列并独立审计排空情况；不完整的原生观测结果将拒绝恢复。恢复操作绝不会向进程发送信号或接管其句柄。请参阅 [CLI 恢复流程](./cli.md#recover-after-an-execution-owner-crash)。

## 更改 owner 日志路由 {#changing-owner-log-routing}

当前版本的 Omnitron 所生成的 launchd 单元会同时保留结构化 stdout 与 stderr；systemd 则使用原生日志（native journal）。有关路径与保留边界，请参阅 [owner 与监管器日志](./observability.md#owner-and-supervisor-journals)。先前生成的 launchd 单元可能仍包含 `StandardOutPath=/dev/null`。

对于仅涉及日志的修正，请保留完全相同的 owner 运行时、Node 可执行文件、参数、环境变量及重启策略。备份已安装的单元，并仅更改其 stdout 目标位置。在卸载作业前请先准备好回滚方案：仅修改磁盘上的 plist 并不会修复正在运行的 owner 的 stdout。优雅停止 backend 与 owner，验证正常的 owner 关停回执，重新加载已修正的作业，然后恢复 backend 与完全相同的应用清单。确认新的 JSON 记录和 stderr 已抵达目标位置。如果启动或应用健康检查失败，请优雅停止候选作业，并使用同一锁定的运行时重新加载已保存的单元。请保留数据库与实验数据；切勿用陈旧的数据库快照覆盖新写入的数据。不确定的 owner 关停需要对账处理，而绝非自动启动第二个 owner。

## 长生命周期 RPC 客户端 {#long-lived-rpc-clients}

私有套接字断开后，后端也会重新连接到常驻执行所有者。每次连接都会重新检查套接字的所有权和权限，然后先验证所有者身份，再发送保留的事件游标、确认消息或变更操作。系统绝不会自动接管不同的所有者。观测轮询使用独立的传输通道，请求超时时间为 4 秒；缓慢的监控请求不会累积被放弃的轮询，也不会中断长时间运行的应用操作。确认失败会触发与观测失败相互独立的诊断信息，两者均在各自对应的操作成功后解除。

并发的观测请求会共享同一个待处理操作。激活重放会等待该操作（包括持久化和确认）完成，而不会因为周期性轮询已在运行就提前返回。写入或确认失败仍会在所有者日志中保留记录并触发投递诊断；仅完成一次观测并不能证明已实现持久化投递。

`createDaemonClient()` 返回的客户端以及集群 TCP 客户端会在后端断开后的下一次调用时自动重连。通过 `client.service(name)` 获取的服务句柄仍然可用：每次调用都会针对当前连接解析该服务。Netron 依然负责服务发现、序列化、远程属性和流传输。

对同一实例重复或并发调用 `Netron.connect(address)` 会共享该实例上的同一个持久对等端。显式替换会取消已过时的计划重连。不同的主体或独立拥有的连接需要各自使用具有唯一 ID 的独立 Netron 实例。

二进制传输握手具有有限的生命周期。断开连接会立即拒绝未完成的连接；停止 Netron 会取消待处理的握手和重连定时器。来自先前连接的延迟断开事件无法移除具有相同身份的替换对等端。

连接失败时已经发出的调用会立即以 `TransportLostError` 被拒绝，其中包含其 `pendingPacketId`。这表示结果未知，而非请求超时。**它绝不会被自动重放：** 缺少响应并不代表变更操作未提交。在决定是否重新派发之前，请先检查操作 ID 或当前状态。旧连接所拥有的实时流和引用必须由其消费方重新打开。

在有序交接期间，在已接纳的工作逐步排空的同时，新的请求和任务会收到明确的 `SHUTTING_DOWN` 拒绝响应。强制断开连接仍可能导致无法获取回复。持久化日志和指标的投递采用独立协议：日志/发件箱会保留原始 ID，直到数据库提交得到确认为止，因此丢失的确认可以安全重放。请参阅[采集、持久化与重放](./observability.md#capture-persistence-and-replay)。通用 RPC 调用、实时流以及任意事件处理器不会因为传输重连而获得持久化投递保证。

在依赖后端替换机制之前，请先将长生命周期消费方更新为此客户端。更新后端无法替换已加载到其他进程中的客户端代码；保留了原始服务代理的旧版消费方需要使用更新后的依赖项单独执行受控重启。请独立于后端固定该依赖项版本，对于注册了运行时完整性检查的应用尤其如此。

## 短生命周期套接字探测 {#short-lived-socket-probes}

Titan PM 在考虑删除旧的 Unix 套接字文件之前会先进行检查。活动连接会一直保持打开，直到收到首个服务端问候语、EOF 或达到 250 ms 的限定超时为止；只有在无归属的旧路径上明确返回 `ECONNREFUSED` 时才允许删除。这可以避免在后端启动期间、保留的应用尚未发送问候语之前就立即关闭连接。

Netron 在连接关闭时也会取消未发送的问候语，并观测写入结果。预期的握手前关闭属于调试事件；而在已打开的连接上发生写入失败则是一个包含 `connectionId`、传输方式和 `phase: handshake` 的错误。切勿屏蔽所有传输写入错误：失败的应用 RPC 需要单独评估其投递状态。

## 中断的操作 {#interrupted-operation}

采取操作前，请先检查原命令的错误信息及私有执行目录。切勿打印或公开检查点内容：其中包含已解析的配置和环境变量。

| 状态 | 操作 |
| --- | --- |
| 公共 RPC 不可用时需要只读状态 | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` 在不改变状态的情况下报告阶段、`previousAdoptionChecked` 和 `preparationOutcome`（`original-prepared`、`source-active`、`replacement-prepared` 或 `unconfirmed`） |
| 已准备就绪，原后端尚未退场 | `omnitron backend abort /absolute/private/handoff-ID.json` 将其恢复运行 |
| 后端已退场或候选实例失败；当前无存活后端 | `omnitron backend recover /absolute/private/handoff-ID.json` 使用新的纪元（epoch）恢复先前的产物 |
| 接替实例已就绪，但选择发布被中断 | `backend recover` 会校验其产物、所有者、纪元和清单，然后确认该现有进程 |
| 恢复的源实例发布 `ready` 并退出后，受管 macOS 用户处于 `prepared` 挂起状态 | 先运行 `omnitron --json backend recover --certified-source --check`，再运行 `--review <sha256>` 将未确认的挂起记录归档并授权同版本继续执行 |
| 后端标记属于无关的活动进程或原活动后端 | 恢复流程拒绝接管；请检查该进程，或中止尚未退场的准备过程 |
| 所有者已终止、清单已变更或检查点已过期 | 自动恢复被拒绝；请先核对并协调实际应用状态，再规划维护操作 |
| 日志提交状态不确定 | 恢复流程会在准备下一个纪元之前读取持久化授权记录 |

恢复检查点描述的是某一次特定的替换操作，而非持续更新的项目状态备份。在发生无关的配置或应用变更后，绝不能重放这些检查点。

对于受管的 macOS 用户安装，如果前一个后端已退出而所有者仍处于 `prepared` 状态，则预备源恢复（prepared-source recovery）需要一个声明了 `preparedSourceRecoveryProtocol: 1` 的替换守护进程（guardian）。替换守护进程会在 `bootout` 与 `bootstrap` 之间同时验证已退出的 PID 和已卸载的 launchd 托管状态，并在执行 `bootstrap` 之前记录 `started`，从而确保在恢复中断的步骤时绝不会重复发出 `bootout` 或 `bootstrap` 调用。在持久化挂起状态下，守护进程仅取消精确匹配的原未提交票据，并使用其持久化的 `controllerId` 请求一张替换票据，而不是重试丢失的确认。

在 `preparedSource` 交接过程中验证已恢复的基础设施时，冻结的超时的 Docker 健康探针（`exitCode: -1`）只有在容器 ID、`startedAt`、运行/健康状态完全一致且时间戳严格递增的情况下，才可被后续通过的探针（`exitCode: 0`）取代。`omnitron backend installation --recovery` 将环境检查与写入器检查分离开来，并报告精确的 `stateMismatch` 类别（`readiness`、`probe-identity`、`probe-time`、`state` 或 `missing`）。在 `--certified-source` 继续执行期间，仅当应用成员关系、代次（generation）、监视项（watch）和工作进程数量全部匹配，且原生基础设施接管重新验证通过时，才允许进行工作进程池轮换。

## 诊断与访问控制 {#diagnostics-and-access}

`omnitron status --json` 包含 `execution` 字段；`omnitron backend status --json` 会报告所有者 PID/身份、控制器纪元、阶段、观测时长和阻塞项。缺少所有者连接会导致应用状态变为未知。后端不会因为控制通道故障而推断应用已经停止。`execution.connection` 会报告 `connected`、`unavailable` 或 `owner-changed`、最近一次成功观测的时间戳以及具体的错误信息。即使失败的请求尚未返回，超过 5 秒的观测结果也会被视为不可用。如果无法读取应用清单，`omnitron backend status` 会使用独立的控制状态端点。Console 的 Settings → General 页面会显示相同的连接信息以及独立托管守护进程的 PID；其状态栏会将保留的应用计数标记为过期（stale），并独立检查后端可达性。

当所有者和后端都包含 `df0cf685` 时，常规状态轮询和交接检查会交换进程身份、健康状态和事件游标。请求应用的最近输出时，会按需读取其尾部日志。在滚动升级期间，较旧的对等端将继续使用完整清单。常规的 `omnitron logs` 命令仍然会读取已采集的记录，包括保留的历史记录。

所有者的有界实时观测缓冲区最多保留 10,000 条事件，它并非持久化日志归档。更新后的所有者/后端组合会将完整的应用记录采集到私有 SQLite 日志中，并且仅在数据库提交和文件投影完成后才确认精确的 ID 和内容。`capture: legacy-owner` 用于标识较旧的易失性路径，其实时日志消息可能会被截断为 4,096 个字符；仅更新后端无法修复此问题。未确认的实时观测可能会在替换后重放，且缓冲区溢出仍会作为可见的诊断信息保留。请使用[采集状态](./observability.md#interpreting-diagnostics)和复制回执来独立于实时缓冲区评估持久化投递情况。

人类查看者、操作员和管理员角色，以及显式的网格观测者（mesh observer）身份，都可以读取后端状态。产物激活必须通过本地管理员 Unix 套接字进行。HTTP 管理员无法获取该私有控制地址。Netron 会针对调用方身份强制执行方法策略。本地 CLI 在 Unix 套接字上使用操作系统授权的管理员身份。Console 在 HTTP 和 WebSocket 上使用已登录的账户。可执行产物路径仅通过本地管理接口接收。

本地应用拓扑保留在所有者中。公共后端传输通道会在更新期间自动重连。对于此前通过守护进程原有 Netron 传输通道暴露的应用服务，其直接外部消费方不会自动转发到所有者；请在启用常驻执行之前验证这些集成。

`OMNITRON_HOME=/absolute/instance` 可为测试或独立配置的实例选择隔离的守护进程状态目录。Console 容器具有特定于实例的名称和所有权标签；默认实例保留 `omnitron-nginx`。旧版容器必须先通过其配置挂载证明所有权，然后才能被替换或停止。关闭未启用 Console 的实例绝不会删除 Console 容器。应用路径和堆栈基础设施不会被重新映射；因此仍然需要独立的监听器和基础设施配置。切勿通过修改 shell 的 `HOME` 来隔离守护进程。

## 升级受管后端集群 {#upgrade-a-fleet-of-managed-backends}

独立控制器可将 Omnitron 后端分发并激活到最多 128 台已注册且由独立 systemd 监管的远程 Linux 服务器上。所有目标节点都必须具备固定的 SSH 主机密钥、健康运行的执行属主以及通告支持 `kernelHandoff@1` 的守护进程。控制器会按请求的顺序更新服务器，并在验证完当前移交后，再联系下一台服务器执行激活。应用进程会继续保留在其现有属主下。

集群规划会在每个节点上运行候选版本的常规 `backend upgrade --check` 命令。因此，CLI、Console 与本地升级使用相同的属主契约、已证明的数据库作用域以及迁移兼容性规则。独立工作节点会检查其 SQLite 注册表；控制器或已加入集群的工作节点还会检查 PostgreSQL 注册表。兼容的校验和元数据需要由能够验证它的守护进程来配合。实际的模式变更仍需通过单独的数据库过渡流程完成；集群升级不会应用迁移，也不会绕过守护进程的拒绝决定。在应用经审查的计划时，监管进程会重新验证候选身份与实时运行身份。

对于较旧版本的守护进程，请在维护窗口之前先在原生 Linux 上完成其过渡验证。在隔离的原生主机上运行仓库测试夹具，或使用 **Qualify a managed backend handoff** 工作流，并传入完整的当前服务提交、候选提交以及精确的目标 Node 版本。基于已验证的本地源码进行验证时，无需发布到 GitHub 和 npm。验证结果必须明确标识所测试的具体制品与运行时角色；仅在容器中进行的测试不能证明原生服务监管的合规性。该测试会启动一个应用、替换守护进程、验证属主身份，并演练后端更新与回滚，同时检查应用请求与日志。
完整的原生场景会先升级守护进程，然后验证在该守护进程下的后端替换与回滚、崩溃恢复以及协调器中断时的守护进程回滚。单独的 `--backend-only` 场景则有意保留原始守护进程，仅针对这一更窄范围的操作进行验证。

同一个原生测试夹具还可通过 `--owner-roundtrip` 验证执行属主替换。它会先核实经审查的资源占用范围中仅包含其私有的计数器应用且没有任何属主托管的容器，随后执行常规的摘要绑定栈停止操作。该操作同时适用于保留的旧后端和候选后端；此测试夹具并不验证单独的基础设施保留扩展。它会确认旧属主干净关闭，通过公共 CLI 选定候选版本，并重启唯一的测试系统服务。在显式启动之前，该服务栈必须保持停止状态。接着，测试夹具会重复上述流程以验证回滚，精确比对现有的迁移日志，并检查所有记录在案的测试进程均已退出。在两次属主变更期间，会将生产者日志与持久化的 SQLite 日志行进行比对：时间戳和多行文本必须完全一致，不得出现丢失或重复。每个私有 Linux 属主/守护进程服务（含其派生子进程）均受限于 2 GiB 内存、1 个 CPU 和 128 个任务。
在实际安装环境中，该场景需要暂停应用；成功的后端移交并不能代表属主替换已通过验证。

执行属主、守护进程和当前服务的后端可以使用三种不同的运行时。请独立观察每个角色，并使用 `--initial-guardian` 和 `--initial-backend` 对精确的组合进行验证；若省略这两项参数，则默认均使用属主制品。回滚时会恢复每个原始角色。例如，在仓库根目录下运行：

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

若要通过同一属主替换流程来演练开发栈与固定版本的应用发布包，请在命令中添加 `--application-sdk <installed-package>` 和 `--application-sdk-commit <full-sha>`。请从经审查的应用发布版本中获取该 SHA。在创建服务之前，测试夹具会校验已安装的包名、纯净构建标记和提交哈希。验证结果会同时记录应用框架的提交哈希以及执行属主的提交哈希和制品哈希。这支持应用 SDK 独立于控制器进行发布。

请使用专为目标主机及其精确 Node 版本构建的封装一次性制品。测试夹具会使用私有应用数据以及唯一的 launchd/systemd 作业。Linux 环境需要具备创建其隔离系统服务的权限。原生 GitHub 验证包含使用所选旧版本和候选版本进行的属主替换与回滚；若当前服务的属主采用独立版本，在激活前仍需检查其精确的角色组合。

对于需要 MASTER 控制器的项目，请使用同一测试夹具并传入 `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`。这是独立于 `--owner-roundtrip` 和 `--backend-only` 的模式。该 JSON 文件必须归属当前用户、为常规文件、权限为 0600，且显式包含 `port` 和 `httpPort` 值。请准备一个独立的环回 PostgreSQL 数据库，并将其 URL 作为 `OMNITRON_DATABASE_URL` 传入。该场景需导出 `managedMasterScenario(context)`，使用 `context.createClient()` 访问公共服务，通过 `context.track(...)` 注册其子进程 PID，并仅在所有断言通过后返回 `{ success: true }`。公共测试夹具负责管理原生属主/守护进程的生命周期与清理工作；该场景不得另行启动匿名守护进程或重复执行迁移。外部数据库/存储测试夹具仍由调用方自行负责。显式指定的 Unix `DOCKER_HOST` 会被转发至原生运行时，同时会清除与之冲突的 Docker 上下文和 TLS 选择器。

测试夹具的系统单元文件以独占方式创建，并按身份、内容和权限进行追踪。经检查的守护进程计划仅授权替换其精确对应的目标；清理流程会拒绝处理被掉包的文件。即使配置或过渡过程被中断，这也能保护无关服务不受影响。这些都是隔离的验证工具，而非替代性的生产环境激活路径。

失败的可用性探测会记录其所属的过渡阶段、分开的 HTTP 与属主 RPC 结果及耗时、返回的进程身份以及观测器的事件循环延迟。请检查运行输出中的 `availability-probe-failed` 以及保留的测试夹具目录中的 `probe-failures.jsonl`。应用还会上报测试夹具预期日志证据的慢写入情况。即使后续阶段失败，`availability-final` 和保留的 `availability-summary.json` 仍会保留探测计数。被中断的协调器会将其 stdout、stderr 和终止错误保存在 `coordinator-result.json` 中；其 180 秒的检查点预算包含了完整的制品校验。子进程失败会立即上报，而不会作为就绪检查进行重试。HTTP 和 RPC 探测超时期限保持不变。即便生命周期过渡本身成功，可用性失败仍会导致验证不通过；完整的日志留存则是一项单独的检查。
请使用[守护进程过渡流程](#updating-the-guardian)完成一次性安装。只有在守护进程支持该协议后，集群移交才会启动。首个管理运行时必须通过单独验证的原生路径进行安装，而不能让较旧的守护进程执行其不支持的集群移交。

### 将批次发布到控制器 {#publish-the-batch-to-the-controller}

为集群中每种不同的 Linux 架构和精确的 Node 版本构建并验证同一干净的 Git 提交。在控制器的守护进程账号下导入这些已封装的目录。发布流水线可以为每个变体执行一次此步骤。多台服务器可以复用同一个构建。

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

私有目录会记录源提交、目标平台和 Node 版本、运行时 SHA-256、压缩归档 SHA-256 以及字节数。重复导入同一构建是安全的。若同一提交和目标对应了不同的运行时，则需要先解决构建差异。发布器可以在不执行其中包含的 Node 二进制文件的情况下准入异构架构。只有本地发布器可以提供文件系统路径。

接收节点会在解压前校验归档条目，并在验证已封装的运行时哈希之前恢复每个已校验常规文件的权限。即使服务使用 `umask 077`，可执行位也保持完全一致；接收端不会更改进程级掩码。特殊模式位、组或其他用户可写的条目、指向已校验归档结构之外的链接以及所有权变更都会被拒绝。分发既不会更改当前选定的运行时，也不会启动后端。

### 分发、审核与激活 {#distribute-review-and-activate}

对于先金丝雀（灰度）再生产环境的发布流程，请替换为实际的 40 位提交哈希和已注册的节点名称。如果不传入节点参数，控制器会按名称顺序选择所有已注册的远程节点。本地控制器拥有其自身的交接流程。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

对于处于计划维护窗口内的已验证批次，可以通过单条命令同时请求分发、验证和激活。

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

使用 `--stage` 时，控制器会将每个正在提供服务的运行时与精确的目录变体进行匹配，通过已注册的 SSH 连接传输该变体，并要求接收端安装环境进行验证与存储。暂存（staging）会保留当前激活的选择。若要检查已通过 `omnitron backend install <runtime>` 安装的构建，请省略 `--stage`。只要有单个目标受阻，整个计划就不会被激活。成功的计划会记录精确的回滚制品、候选版本、当前选择修订号（`preflightSelectionRevision`，由 `fleet rollout status` 打印并在 Console 的 **Owner and rollback details** 中显示）、后端 PID、所有者及应用清单。它还会绑定生效的配置摘要以及精确的备份操作 ID 和修订号。CLI 和 Console 会在应用前显示这些取消权限；已完成的备份归档将被保留。如果某个尚未尝试的 schema-5 Linux 系统过渡已通过直接安装独立完成，请使用 `fleet rollout system-transition observe-external <inboxId> --review <sha256>` 进行核对协调，并使用 `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` 清理过时的 `pending: 'prepare'` 日志条目。

在 Console 中，打开 **Nodes → Managed backend updates → Plan update**。选择一个目录提交并按金丝雀顺序选择服务器，或显式选择 **All registered remote nodes**。空选择不会授权整个集群。如果需要分发，请启用 **Stage from controller catalog**。审核每台服务器的结果并选择 **Apply reviewed plan**。Nodes URL 中的 `?rollout=<plan-id>` 与 `fleet rollout status <plan-id>` 指向同一个持久化操作。CLI 和 Console 会显示整体批次状态以及每个目标的结果。如果准备阶段受阻，请在 Console 中检查受影响的目标，或在 `omnitron --json fleet rollout status <plan-id>` 中查看其 `data.targets[].reason`。该原因字段描述了失败的检查项。例如，如果 guardian 报告有操作正在进行中，请在准备新计划之前先检查该操作。原始回执仍可通过其 ID 进行查询。

高级工作区源码包面板报告的是另一个单独的旧版操作。在每次成功交接之后，控制器会检查应用就绪状态和所有者身份，然后继续处理下一台服务器。如果您的验收流程还要求推进复制水位线（replication watermark）、确认公共事务成功或由操作员检查结果，请为金丝雀节点单独使用一个计划。在为其余服务器提交第二个计划之前先完成该检查。管理员会话可以准备、启动和核对发布。只读访问权限允许操作员和查看者跟踪进度。每项服务器操作都会重新检查发起管理员的权限。

在验证通过后，健康的工作池轮换可能会改变 PID 或清单摘要。如果尚未开始派发，请创建一个新计划并审核其新的身份信息。保留原始回执以供审计。因过期而触发的拒绝既不能证明激活已发生，也不能证明回滚已执行。派发开始后，请检查原始 ID。在创建另一个计划之前，请持续跟踪仍在运行中的操作并核对不确定的结果。

自动恢复会遵循后继者经证实的控制器授权，并保留经过审核的配置。其取消列表为空：回滚无法取消在原始审核之后启动的备份。新的活跃尝试必须先完成，回滚才能执行排空（drain）。未包含经审核备份准入的历史计划仍可读取，但无法激活；请按当前协议重新准备新计划。

### 回退已接受的节点 {#reverse-an-accepted-node}

使用新的计划 ID 回退已成功接受且状态健康的目标。请精确指定一个节点并使用其先前的完整源提交哈希。其保留的运行时已经安装，因此请省略 `--stage`。

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

在应用前检查返回的 JSON。确认只有一个就绪目标，且所有者身份和 PID 未发生变化。其 `previous` 必须与当前已接受的运行时一致。其 `candidate` 必须与正向回执中为该节点保存的完整 SHA-256 一致。JSON 会输出完整的哈希值。

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

如果就绪状态已经降级，请停止后续更新，并检查运行时选择、所有者和清单。请先核对不确定的回执。核对操作仅观察结果，不会将其回退。被拒绝的回退计划需要采用单独审核的隔离（fenced）恢复流程。

### 跟踪批次或恢复中断的交接 {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

在验证继续进行的同时，规划阶段会先返回一个 ID。使用 `--apply` 时，CLI 会在提交经审核的身份之前等待验证完成。在自动化场景中请使用 `--json`，当调用方需要幂等规划时请使用 `--request-id <uuid>`。同一个 ID 会绑定所请求的提交、节点选择和暂存选项。提交后关闭客户端不会中断控制器上已接受的任务。

当激活失败时，控制器会停止向后续节点派发任务，并记录观察到的结果。在派发之前发生的拒绝会使原运行实例保持不变。`failed` 状态的目标可能对应未发生变化的原始运行时、PID 和选择修订号。`rolled-back` 状态的目标则要求具备“先激活、后退回至已固定的先前运行时”的证据。仅仅看到先前的制品并不足以证明发生过回滚。

当 guardian 仍能验证所有权时，就绪检查失败的已确认候选版本可以被交还（handed back）。此前成功的节点会保留其已接受的版本。因此，即使整个批次的状态为 `failed`，较早的目标仍可能是 `succeeded`，而较晚的目标从未被派发。CLI 和 Console 会保留这些逐目标结果，包括在后续读取不可用期间的权威核对结果。

派发后出现的 `uncertain` 回执会阻塞新的发布，直到核对流程检查实时证据为止。核对操作仅观察节点状态，不会重放交接过程或修复不健康的应用。如果无法证明身份，该操作会保持不确定状态。在审核终态结果后，请为其余节点创建新计划。

经过选举的多控制器集群需要在各 leader 之间实行接收端隔离（fencing）；在此配置下，该工作流会拒绝派发。升级执行所有者、变更 Node 版本或应用 schema 变更均各自需要经过单独验证的过渡流程。本地 Console 容器遵循其所属控制器的发布流程。

### 服务单元文件保留 {#service-unit-file-preservation}

Systemd 恢复会保留经过审核的服务文件的所有者和权限位，包括在受限的进程 umask 下也是如此。它会写入一个独占的临时常规文件，将其刷盘，重新检查原始身份和内容，然后原子替换该文件并刷新其所在目录。如果任一路径存在符号链接或发生并发更改，替换将被拒绝，而不会跟随符号链接。
