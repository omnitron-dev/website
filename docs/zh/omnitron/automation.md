---
id: "zh/omnitron/automation"
slug: "/zh/docs/omnitron/automation"
title: "Xec 自动化"
description: "通过 Console 和 CLI 编写、审查、执行和检查有界 Xec 流水线。"
locale: "zh"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Xec 自动化 {#xec-automation}

在 Console 中使用 **Pipelines** 创建自动化任务、审查其源码与目标、带参数运行任务，并检查每一步的执行情况。自动化定义归属于守护进程（daemon）。自 0.4.13 起，选择一个项目或技术栈（stack）会显示发布或部署步骤指向该目标的定义。运行时使用准入（admission）时捕获的目标。Omnitron 工作区包含仅含 shell 的定义以及未记录目标的较早运行记录。后端会在每次操作时检查操作者权限。CLI 调用同一 `OmnitronPipelines` 服务。Omnitron 负责权限控制、持久化运行状态和界面呈现；`@xec-sh/ops` 负责执行图、重试与取消；`@xec-sh/core` 负责本地与 SSH 进程执行。

该执行器面向受信任的管理员。单独的子进程可防止脚本阻塞守护进程的 JavaScript 事件循环，但**不会**对其文件系统、网络或操作系统权限进行沙箱隔离。切勿将本地守护进程套接字或此执行器提供给不受信任的智能体（agent）。请参阅[智能体集成设计](./agents.md)。

在 Omnitron 0.4.15 中，Console 依赖关系编辑器支持连接流水线步骤，并使用键盘查看其前置步骤。它保存与 CLI 所读取一致的 `dependsOn` 边，服务端会在保存前校验执行图。其他工作流操作与持久等待（durable wait）的验收标准请参阅[工作流运行时契约](./workflow-runtime.md)。

如需处理磁盘空间事件、阈值、本地通知以及将任务移交给 Studio 成员，请打开 **Flows**。Flow 可以请求审查，或启动已批准的仅限发布（release-only）的流水线。[事件流](./flows.md)

## 首个自动化任务 {#first-automation}

将其保存为 `inspect.json`，并将工作目录替换为已存在的项目目录：

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

其他专用流水线命令包括用于备份验证和迁移恢复资格验证的
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 与
`omnitron pipeline qualify-recovery <verifier> <input>`。

`parameters.json` 包含一个 JSON 对象，例如 `{"label":"candidate"}`。请将私有参数文件保留在版本控制之外。参数值作为数据传输，并在运行历史中显示为 `[provided]`。这并不能确保刻意打印或复制密钥的行为是安全的。

每条流水线命令都支持全局 `--json` 标志或 `OMNITRON_OUTPUT=json`。请求成功时会在 stdout 输出一个 `{ok: true, data: ...}` 对象；请求失败时会在 stderr 输出 `{ok: false, error: ...}`。对已失败、已取消或已中断运行的状态查询仍会返回其记录，同时退出码为 1。

要在不替换现有自动化任务标识或运行历史的前提下更新它，请先在 `omnitron --json pipeline list` 中查看其定义与 `revision`，然后运行：

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

该更新会在数据库事务中比对 `revision`。如果其他编辑者已修改该定义，保存将会失败而不会覆盖对方的工作。Console 会发送打开编辑器时加载的 `revision`，并在发生冲突时保留你的草稿。请重新打开当前定义并协调双方的修改后再重新保存。当名称存在歧义时，请优先使用 ID。

## 持久请求 {#durable-requests}

**自 Omnitron 0.4.13 起可用。**
使用这些命令前，请将控制器及其客户端一并更新。
新版客户端依赖 `prepareRun` 和 `startRun`；它们不会静默回退到旧版守护进程的非幂等执行端点。

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

使用 `omnitron pipeline start` 准入已保存的请求。请在派发前生成并保留该 UUID。准备阶段（preparation）会保存一条处于 `awaiting-review` 状态的请求，该请求绑定至定义修订版本（revision）及对应参数的私有密钥承诺（keyed commitment）。该阶段不执行任何命令，也不占用任何工作线程。从该记录中读取 `review.digest`，审查定义内容，然后使用同一 ID、该摘要及相同参数启动运行。参数值需重新提供；它们不会被复制到准入记录中。也可由另一位管理员批准该请求；回执中会区分 `triggeredBy` 与 `startedBy`。

Console 采用相同的流程：**Run → Prepare request → Run automation**。关闭对话框会将待处理请求保留在历史记录中。你可以通过 **Review request** 重新打开它，或在不启动任务的情况下取消它。MCP 对外暴露了相同的 `pipeline.prepare`、`pipeline.start` 和 `pipeline.status` 操作。这些操作仍是管理工具，而非面向不受信任智能体的沙箱。

条件数据库更新仅会认领一次请求。如果响应丢失，可查询其 ID 或使用相同的摘要与参数重复执行 `start`。已完成的回执在守护进程重启后仍可恢复。使用其他流水线、修订版本或参数集重复请求将被拒绝。修改定义会使未启动的审查失效；请为新定义准备新的请求。

在守护进程的 8 个运行并发上限内，已注册的发布项目拥有 2 个运行上限。未限定作用域的 shell 和 TypeScript 流水线共享另一个单独的 2 个运行配额。等待审查的请求不占用槽位，因此其他项目可以独立完成运行。因容量限制被拒绝时，原请求仍保持等待审查状态；系统不会创建替代命令，也不会静默将任务排入无界队列。

## 继续已中断的执行图 {#continue-an-interrupted-graph}

Omnitron 会私有保留准入时的精确定义。修改可编辑的自动化定义不会改变已在运行的实例。发生中断后：

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` 用于检查接收端证据；`omnitron pipeline resume` 用于从已审查的检查点（checkpoint）继续执行。`recovery` 会列出 `completed`、`pending` 和 `blocked` 步骤。继续前请先读取其当前的 `digest`。已确认完成的步骤绝不会再次运行。没有持久化派发记录的步骤会在现有的 Xec 图中继续执行。已启动但执行效果未知的 shell、TypeScript 和已编译入口操作会阻塞继续执行；系统不提供不安全的“强制成功”操作。核对（reconciliation）操作在接收端为只读，仅更新本地证据。请提供原始参数；已保存的私有承诺会拒绝不一致的值。重复执行相同的恢复操作会返回其现有回执。过期的检查点将被拒绝。

Console 在运行详情中提供了 **Inspect remote receipts** 和 **Continue remaining steps** 操作。MCP 使用 `pipeline.reconcile` 和 `pipeline.resume`，并执行相同的审查与权限校验。这是基于步骤边界的恢复，而不是从 JavaScript 调用栈或任意脚本中途恢复执行。定义历史不会冻结任意工作目录。密封（sealed）发布步骤保留其独立的负载校验。当终态历史记录被删除时，去重机制随之结束。

## 核对远程部署 {#reconcile-a-remote-deployment}

部署步骤会调用常规的 ProjectService 技术栈生命周期，包括发布校验、锁以及节点传输。在保存该步骤前，请先通过常规技术栈工作流获取发布清单摘要和保留审查（preservation review）：

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

将两个摘要占位符替换为经过审查的值。目标必须是远程或集群技术栈。禁止覆盖 shell、环境变量、工作目录和重试设置：原生部署机制完全接管这些行为。请使用高级 JSON 编辑器或 `pipeline save`；可视化编辑器会保留该目标配置。

在派发之前，运行实例会持久化其预期的节点/应用/产物集合。发生响应丢失后，核对流程会从每个预期副本读取最新的 **verified-launch** 回执，检查生产者和消费者发布版本、清单、产物、已安装目录树证据以及实时应用状态。缺失副本、部署位置变更、负载被修改或节点不可达的情况均保持未确认状态。仅凭选定的发布版本和磁盘上的文件无法确认部署正在运行。

匹配的观测结果具有 `observed-target` 依据：所需的发布版本当前正在运行，但这无法证明是由哪一次请求触发了启动，也无法证明任意业务副作用已经成功。核对操作绝不会重新部署。当所有回执均匹配后，请审查新的恢复摘要并继续执行后续依赖步骤。取消操作会停止后续步骤，并等待已派发的原生操作落定；它不会回滚已执行的部署。跨控制器发件箱（outbox）派发、任意连接器核对以及精确一次（exactly-once）业务副作用均不在支持范围内。

## 步骤与目标 {#steps-and-targets}

| 字段 | 含义 |
| --- | --- |
| `name` | 唯一图键，1–80 个字符，支持字母、数字、`_`、`.` 或 `-` |
| `kind` | 默认为 `shell`；`xec` 表示 TypeScript；`release` 表示固定版本的已编译入口；`deploy` 表示经审查的远程技术栈；`build-issuer` 作为固定构建工作流的第 0 步（后续为无重试的本地依赖 `xec` 步骤） |
| `run` | Shell 源码或 TypeScript 脚本；`release`/`deploy` 步骤中不填 |
| `target` | Release：项目、技术栈、应用、产物及入口；deploy：项目、技术栈、发布 ID、清单及保留审查 |
| `args` | 仅限 release 步骤：字面量参数字符串 |
| `cwd` | 已存在的工作目录；模块导入相对于该目录解析 |
| `nodeId` | 已注册的节点 ID；省略或设为 `local` 表示选择本机 |
| `dependsOn` | 必须先完成的步骤名称 |
| `timeout` | 步骤超时时间（毫秒）；默认 5 分钟，最长 24 小时 |
| `retries` | 额外重试次数，0–5；仅用于可重复执行的操作 |
| `env` | 显式环境变量条目 |
| `condition` | 简短的参数表达式，例如 `params.enabled` 或 `params.stage == 'test'` |

Xec 脚本会接收 `params`、用于本地命令的 `$` 以及用于所选目标的 `$target`。TypeScript 在本地子进程中运行；选择远程节点并不会将该解释器迁移到节点上。请使用 `$target` 执行远程命令。服务端会从节点注册表和密钥库（vault）中解析 SSH 凭据，且要求可信的主机密钥。浏览器绝不会接收到凭据。

Shell 步骤以 `OMNITRON_PARAMS` JSON 的形式接收参数。系统会拒绝 `{{parameter}}` 形式的源码替换。不受支持的条件以及 cron/webhook 触发器会被拒绝，而不会静默忽略；当前版本仅支持手动触发。Xec 会在任何步骤执行前校验完整的依赖图。

自搭配 Xec Ops 0.11.4 的 Omnitron 0.3.5 起，SSH shell 步骤会接收其声明的环境变量和 `OMNITRON_PARAMS`。本地回调仍可读取控制器环境变量。请在拥有对应凭据和路径的节点上配置它们。

## 执行固定发布版本 {#execute-a-pinned-release}

当操作必须运行已安装应用发布版本中的已编译成员时，请使用 `kind: 'release'`。该定义会固定一个生产者制品（producer artifact）以及相对于包的入口。Omnitron 会校验所选安装，并通过现有的 Xec 执行器使用常驻执行所有者（execution owner）的 Node。该定义不包含任何物理安装路径或解释器路径。

在其已注册的已编译启动入口处运行的调用方可以通过公共运行时 API 获取生产者标识：

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact` 记录了 `releaseId`、`manifestSha256`、`artifactSha256`、`producerApp`、`projectCommit` 和 `frameworkCommit`。导入的制品会保留其生产者；而本次运行会单独记录所选的消费者发布版本。该入口必须是同一已校验闭包中的物理已编译 JavaScript 成员。参数（arguments）为字面量数组元素；动态参数（parameters）则仍以 JSON 形式保存在 `OMNITRON_PARAMS` 中。

在准入流水线之前，请先通过常规技术栈生命周期准备并选择该发布版本。准入阶段会在每次尝试前再次检查安装、源标识、所选发布版本、声明、环境以及原生所有者绑定。它不会安装或准备缺失的制品、预配基础设施、更改发布版本选择或启动应用。此契约支持独立拥有所有权的本地技术栈；远程发布目标将被拒绝。它在运行期间会保留已准入的所有者。对于大型闭包而言，重复执行完整校验可能会带来较高开销。

使用常规的流水线保存/运行命令或 Console 的高级 JSON 编辑器即可。保存操作会保留目标与参数。更改所有者可能会在不改变逻辑定义、ID 或历史记录的情况下更改已校验的物理安装；选择不同的生产者则需要一次经过审核的显式更新。运行详情会显示每次尝试的制品、已安装目录树、可执行文件、目标、原生所有者生命周期、进程 ID 以及环境指纹。环境变量的值不会被复制到该证据中。

发布步骤不能设置 `PATH`、`NODE_OPTIONS` 或 `NODE_PATH`。经过校验的应用会自行提供仅限资源的 Node 选项。继承或声明的 `LD_*` 和 `DYLD_*` 加载器控制参数会被拒绝；Linux 库路径仅从已校验的闭包推导而来。`cwd` 必须是绝对物理目录，且应用输出应存放在不可变安装目录之外。

## 审核与权限 {#review-and-authority}

每个公共流水线方法都需要 `admin` 权限。调用时会重新验证人工会话，包括其当前的账号角色。敏感变更必须在生效前写入一条审计意图；如果审计写入失败，则拒绝该操作。仅限所有者访问的 Unix 套接字仍作为由操作系统授权的管理接口保留。

运行审核视图会显示源码、目标名称与 ID、工作目录、依赖项、重试次数、执行条件和环境变量。请在准入前展开查看每一步。

定义携带一个 SHA-256 `revision`。Console 会提交界面上展示用于审核的修订版本；CLI 则会在准入前立即拉取所选定义。直接调用 RPC 和 MCP 的调用方在执行和更新时都必须提供 `expectedRevision`。如果源码、目标、环境或其他已存储的定义字段发生了变化，准入将在插入运行记录之前失败。这是一种乐观并发控制机制，而非独立的多人审批工作流。

分步历史记录会保存已准入定义的摘要、目标 ID、操作者、尝试次数、时间信息、结果以及受限的标准输出/标准错误（stdout/stderr）。新的准入会在内部保留序列化后的定义，用于步骤边界恢复。它们不会归档任意工作目录，也不会解决未知的外部副作用。

## 升级现有集成 {#upgrading-existing-integrations}

升级流水线契约时，请审核已保存的定义及其调用方：

- 步骤名称是由 1–80 个字母、数字、下划线、点或连字符组成的稳定标识符。重命名步骤时请同步更新依赖引用。
- 直接 RPC 调用方应先获取定义，并将其 `revision` 作为 `expectedRevision` 提交。在更新之前，要求该响应中包含 `conditionalUpdates: true`；较旧的守护进程会忽略额外的请求字段，无法强制执行更新前置条件。定期调度操作方应固定已审核的修订版本，并在发生冲突后停止分发，直到操作员审核该变更；绝不能自动接受较新的定义。
- 将源码插值替换为数据参数，并移除不受支持的触发器描述符。现有的外部调度器可以继续分发手动运行。
- 新的发布绑定集成使用 `kind: 'release'` 和生产者制品标识。所有者负责解析物理可执行文件。比较绝对路径或生成的 `PATH` 值的现有 Shell 定义需要单独经过审核的调用方以及显式的条件定义更新；本框架契约不会自动改写它们。

在启用定期分发之前，请先验证更新后的定义。重新注册定义与执行其部署或发布步骤是相互独立的。

固定的定期应用不会自动固定由 Shell 步骤启动的程序。请将一次性入口点随应用一起打包，并为这些已编译成员使用发布目标（release target）。将可变数据目录分开存放。分发器必须要求提供经过审核的目标、参数、环境和修订版本。切换到另一个生产者需要一次显式的条件定义更新；在生产运行期间，绝不能静默接受已更改的流水线，也不能从开发检出目录中编译辅助程序。

## 进度与失败处理 {#progress-and-failure}

Console 会展示各个步骤的状态、耗时、尝试次数、退出码及输出。打开某次运行即可查看详情；历史记录表仅获取摘要，而不会下载每次运行的完整输出。刷新失败的数据会以陈旧（stale）数据标识显示。在窄窗口下，详情页会占满整个视口，而较长的代码或输出则保留在各自的滚动区域内。

`omnitron pipeline cancel <run-id>` 会先记录 `cancelling` 状态，向活跃任务发送信号，并等待执行器终止后再返回终态。取消后，下游依赖步骤不会启动。守护进程重启会将未完成的运行标记为 `interrupted`；它绝不会自动重放操作。在重试处于 `interrupted` 状态的运行前，请先检查其外部影响。

发布尝试会保留 `prepared`、`started`、`completed` 或 `unconfirmed` 执行证据。如果执行已经开始，但无法确认其绑定关系或持久化完成状态，该次尝试将被标记为 `unconfirmed` 并拒绝自动重试。恢复过程会将未完成的 prepared/started 尝试标记为 `unconfirmed`，同时保留已完成的尝试。缺少派生确认（spawn acknowledgement）并不证明没有产生副作用。在显式重新运行前，请先检查实际影响。所有者证明（owner proof）只是一种观测结果，而不是操作系统进程租约，也不构成恰好一次（exactly-once）执行的保证。

本地进程组和 Xec SSH 通道均会参与取消流程。故意分离远程进程的命令可能会在其 SSH 通道关闭后继续存活；通道关闭并不能证明所有远程副作用都已停止。对于长生命周期服务，请使用受管的 Omnitron 作业或可显式回滚的 playbook。

## SSH 所有权与不确定影响 {#ssh-ownership-and-uncertain-effects}

Omnitron 负责授权、受信任的节点标识、持久化操作状态、审计及界面呈现。Xec 负责 SSH 认证、主机校验、连接复用、通道、SFTP、端口转发及取消操作。应用必须使用 Xec API 和公共类型，而不能直接导入其传输库或添加并行的连接池。

Xec 0.12 将 `outcome-unknown` 与已知命令失败区分开来：在分发后丢失响应并不能证明操作是否已执行。执行边界会拒绝自动重放，并暴露 `recoverable: false`。在显式重试之前，请检查远程影响或核对操作回执。SFTP 中断可能会在目标位置留下部分写入的文件；上传/下载辅助函数并非原子部署事务。Omnitron 的持久化操作模型必须通过 CLI 和 Console 完整保留这一区分。

[发布检查清单](./release-readiness.md)区分了此已校验源码候选与已安装节点群（fleet）的行为。依赖发布和协同激活仍是独立步骤。现有应用无需直接依赖 SSH 传输库。

## 资源上限 {#resource-bounds}

| 资源 | 上限 |
| --- | --- |
| 每个定义的步骤数 | 32 |
| 每个守护进程的活跃运行数 | 8 |
| 每次运行的并发步骤数 | 4 |
| 每个步骤的源码大小 | 128 KiB |
| 参数 | 64 个标量 JSON 值，总计 16 KiB |
| 保留的 stdout/stderr | 每个流及每个步骤 32 KiB |
| 历史记录请求 | 最多 200 条摘要 |

输出持久化会进行节流并等待完成，从而施加背压，避免发起无界的数据库写入。Xec 的 SSH 流遵循可写背压机制，并避免产生第二份无界捕获缓冲。历史记录会显式报告截断情况。已知的参数/凭据值以及私钥块会被脱敏；脱敏属于尽力而为的措施，不能替代密钥隔离。

守护进程会通过现有的 Titan 指标路径暴露标签受限的运行计数器和耗时直方图。代码、用户参数和运行 ID 均不会作为指标标签。有关查询信号请参阅[可观测性](./observability.md)，有关生效权限请参阅 [Console 访问权限](./access.md)。
