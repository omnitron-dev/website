---
id: "zh/omnitron/automation"
slug: "/zh/docs/omnitron/automation"
title: "Xec 自动化"
description: "通过 Console 和 CLI 编写、审核、执行并检查有界 Xec 流水线。"
locale: "zh"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Xec 自动化 {#xec-automation}

在 Console 中使用 **Pipelines** 创建自动化任务、查看其源码和目标、传入参数运行并检查每个步骤。定义归属于守护进程。自 0.4.13 起，选择项目或栈时会显示其发布或部署步骤指向该目标的定义。运行将使用准入时捕获的目标。Omnitron 工作区中包含仅限 Shell 的定义以及未记录目标的旧运行记录。后端会在每次操作时检查操作员权限。CLI 调用相同的 `OmnitronPipelines` 服务。Omnitron 负责权限控制、持久化运行状态与界面呈现；`@xec-sh/ops` 负责执行图、重试与取消；`@xec-sh/core` 负责本地与 SSH 进程执行。

此执行器面向受信任的管理员。单独的子进程可防止脚本阻塞守护进程的 JavaScript 事件循环，但**不会**对其文件系统、网络或操作系统权限进行沙箱隔离。请勿将本地守护进程套接字或此执行器提供给不受信任的智能体。请参阅[智能体集成设计](./agents.md)。

在 Omnitron 0.4.15 中，Console 依赖编辑器允许你通过键盘连接流水线步骤并查看其前置步骤。它保存的 `dependsOn` 边与 CLI 读取的格式相同，并且服务器会在保存前校验该图。有关更多工作流操作与持久化等待的验收标准，请参阅[工作流运行时契约](./workflow-runtime.md)。

对于磁盘空间事件、阈值、本地通知以及将任务移交给 Studio 成员，请打开 **Flows**。Flow 可以请求审核，或启动已获批准的仅限发布的流水线。[事件流](./flows.md)

## 首个自动化任务 {#first-automation}

将以下内容保存为 `inspect.json`，并将其中的工作目录替换为现有的项目目录：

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
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` 包含一个 JSON 对象，例如 `{"label":"candidate"}`。请将私有参数文件保存在版本控制之外。参数值作为数据传递，并在运行历史中显示为 `[provided]`。但这并不意味着可以安全地刻意打印或复制密钥。

每个流水线命令都支持全局 `--json` 标志或 `OMNITRON_OUTPUT=json`。成功的请求会在标准输出（stdout）上输出一个 `{ok: true, data: ...}` 对象；失败的请求会在标准错误（stderr）上输出 `{ok: false, error: ...}`。对已失败、已取消或已中断运行的状态查询仍会返回其记录，并以退出码 1 结束。

若要在不替换现有自动化任务标识或运行历史的情况下更新它，请先通过 `omnitron --json pipeline list` 查看其定义和 `revision`，然后运行：

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

该更新会在数据库事务中比对这一 revision。如果其他编辑者已修改了该定义，保存将会失败，而不会覆盖对方的更改。Console 会发送编辑器打开时加载的 revision，并在发生冲突时保留你的草稿。请重新打开当前定义并协调双方的修改，然后再尝试保存。当名称存在歧义时，请优先使用 ID。

## 持久化请求 {#durable-requests}

**自 Omnitron 0.4.13 起可用。**
在使用这些命令之前，请同时更新控制器及其客户端。新客户端需要 `prepareRun` 和 `startRun`；它们不会静默回退到旧版守护进程的非幂等执行端点。

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

使用 `omnitron pipeline start` 准入已保存的请求。请在分发前生成并保留 UUID。准备阶段会以 `awaiting-review` 状态保存一条请求，该请求绑定到定义 revision 以及对其参数的私有带密钥承诺（commitment）。此阶段不执行任何命令，也不占用工作线程。从该记录中读取 `review.digest`，审核定义后，再使用该摘要和相同的参数启动同一 ID。参数值需要再次提供，它们不会被复制到准入记录中。另一位管理员也可以批准该请求；回执会区分 `triggeredBy` 与 `startedBy`。

Console 采用相同的流程：**Run → Prepare request → Run automation**。关闭对话框后，待处理的请求仍会保留在历史记录中。你可以通过 **Review request** 重新打开它，或在未开始执行工作前取消它。MCP 公开了相同的 `pipeline.prepare`、`pipeline.start` 和 `pipeline.status` 操作。这些依然属于管理工具，而非面向不受信任智能体的沙箱。

条件数据库更新只会认领请求一次。如果响应丢失，请查询其 ID，或使用相同的摘要和参数重复执行 `start`。已完成的回执在守护进程重启后仍然可恢复。使用不同的流水线、revision 或参数集重复提交请求将被拒绝。修改定义会使尚未启动的审核失效；请为新定义准备新的请求。

已注册的发布项目在守护进程的 8 个并发运行上限内享有 2 个运行的配额。未限定作用域的 Shell 和 TypeScript 流水线共享另一个 2 个运行的预算。等待审核的请求不占用槽位，因此其他项目可以独立完成运行。容量拒绝会使原请求保持等待审核状态，而不会创建替代命令或静默将无界任务入队。

## 继续已中断的执行图 {#continue-an-interrupted-graph}

开发分支 `main` 会私下保留准入时的精确定义。修改可编辑的自动化任务不会影响已有的运行。发生中断后：

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` 用于检查接收端凭证；`omnitron pipeline resume` 用于继续已审核的检查点。`recovery` 会列出 `completed`、`pending` 和 `blocked` 步骤。继续执行前请先读取其当前的 `digest`。已确认的步骤绝不会再次运行。没有持久化分发记录的步骤会在现有的 Xec 图中继续执行。已启动但效果未知的 Shell、TypeScript 及编译入口操作会阻塞继续执行；系统不提供不安全的“强制成功”操作。对账（reconciliation）在接收端是只读的，仅更新本地凭证。请提供原始参数；已保存的私有承诺会拒绝不同的参数值。重复执行相同的恢复操作会返回其现有的回执。过期的检查点将被拒绝。

Console 在运行详情中提供了 **Inspect remote receipts** 和 **Continue remaining steps** 操作。MCP 使用 `pipeline.reconcile` 和 `pipeline.resume` 并执行相同的审核与权限检查。这属于步骤边界恢复，而非从 JavaScript 调用栈或任意脚本的中途恢复执行。定义历史记录不会冻结任意工作目录。封装（sealed）发布步骤保留其独立的负载校验。当终止态的历史记录被删除后，去重即随之结束。

## 对账远程部署 {#reconcile-a-remote-deployment}

部署步骤会调用常规的 ProjectService 栈生命周期，包括其发布检查、锁和节点传输。在保存此步骤之前，请先从常规栈工作流中获取发布清单摘要和保留审核（preservation review）：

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

将两个摘要占位符替换为经过审核的值。目标必须是远程栈或集群栈。禁止覆盖 Shell、环境、工作目录和重试配置：原生部署控制这些机制。请使用高级 JSON 编辑器或 `pipeline save`；可视化编辑器会保留该目标配置。

在分发前，该运行会持久化其预期的节点/应用/产物集合。在响应丢失后，对账会从每个预期副本读取最新的 **verified-launch** 回执。它会检查生产者和消费者发布版本、清单、产物、安装目录树凭证以及实时应用状态。缺失的副本、变更的部署位置、被修改的负载以及不可达节点均保持未确认状态。仅凭所选发布版本和磁盘上的文件本身无法确认运行中的部署。

匹配的观测结果具有 `observed-target` 依据：期望的发布版本当前正在运行，但这并不能证明是哪次请求触发了它的启动，也不能证明任意业务副作用已成功执行。对账永远不会重新部署。一旦所有回执匹配，请审核新的恢复摘要并继续执行后续依赖步骤。取消操作会停止后续步骤，并等待已分发的原生操作完成结算；它不会回滚部署。跨控制器的发件箱（outbox）分发、任意连接器对账以及精确一次（exactly-once）业务副作用均不在本范围内。

## 步骤与目标 {#steps-and-targets}

| 字段 | 含义 |
| --- | --- |
| `name` | 唯一图键，1–80 个字符，包含字母、数字、`_`、`.` 或 `-` |
| `kind` | 默认为 `shell`；`xec` 表示 TypeScript；`release` 表示固定的已编译入口；`deploy` 表示经过审核的远程栈 |
| `run` | Shell 源码或 TypeScript 脚本；release/deploy 步骤中无此字段 |
| `target` | Release：项目、栈、应用、产物与入口；deploy：项目、栈、发布 ID、清单与保留审核 |
| `args` | 仅限 release 步骤：字面量参数字符串 |
| `cwd` | 现有工作目录；模块导入相对于此目录解析 |
| `nodeId` | 已注册的节点 ID；省略或设为 `local` 表示选择本机 |
| `dependsOn` | 必须先完成的步骤名称 |
| `timeout` | 步骤超时时间（毫秒）；默认为 5 分钟，最长 24 小时 |
| `retries` | 额外尝试次数，0–5；仅用于可重复执行的操作 |
| `env` | 显式环境变量条目 |
| `condition` | 简短的参数表达式，例如 `params.enabled` 或 `params.stage == 'test'` |

Xec 脚本会接收 `params`、用于本地命令的 `$` 以及用于所选目标的 `$target`。TypeScript 在本地子进程中运行；选择远程节点并不会将该解释器移至该节点上。请使用 `$target` 执行远程命令。服务器会从节点注册表和密钥库（vault）中解析 SSH 凭据，并要求受信任的主机密钥。浏览器永远不会收到凭据。

Shell 步骤以 `OMNITRON_PARAMS` JSON 的形式接收参数。系统会拒绝 `{{parameter}}` 源码替换语法。不受支持的条件以及 cron/webhook 触发器会被直接拒绝，而不是静默忽略；当前版本仅支持手动触发器。Xec 会在任何步骤执行前校验完整的依赖图。

从搭配 Xec Ops 0.11.4 的 Omnitron 0.3.5 开始，SSH Shell 步骤会接收其声明的环境变量和 `OMNITRON_PARAMS`。本地回调仍可读取控制器环境。请在持有凭据和路径的节点上对其进行配置。

## 执行固定发布版本 {#execute-a-pinned-release}

当操作必须运行已安装应用发布版本中的已编译成员时，请使用 `kind: 'release'`。该定义会固定一个生成方制品和相对于包的入口。Omnitron 会验证所选安装，并通过现有的 Xec 执行器使用常驻执行所属方的 Node。定义中不包含任何物理安装路径或解释器路径。

在其已注册的已编译启动入口处运行的调用方可以通过公共运行时 API 获取生成方身份：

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

`artifact` 会记录 `releaseId`、`manifestSha256`、`artifactSha256`、`producerApp`、`projectCommit` 和 `frameworkCommit`。导入的制品会保留其生成方；运行记录则会单独记录所选的消费方发布版本。入口必须是同一已验证闭包中的物理已编译 JavaScript 成员。参数为字面量数组元素；参数配置则以 JSON 形式保存在 `OMNITRON_PARAMS` 中。

在准入流水线之前，先通过常规堆栈生命周期准备并选择发布版本。准入机制会在每次尝试前再次检查安装、源身份、所选发布版本、声明、环境以及原生所属方绑定。它不会安装或准备缺失的制品、预置基础设施、更改发布版本选择或启动应用。此契约支持独立拥有的本地堆栈；远程发布版本目标将被拒绝。在运行期间，它会保留已准入的所属方。对于大型闭包，重复执行完整验证的开销可能会比较高。

使用常规的流水线保存/运行命令或 Console 的高级 JSON 编辑器。保存时会保留目标和参数。更改所属方可以在不更改逻辑定义、ID 或历史记录的情况下更改已验证的物理安装；选择不同的生成方则需要显式执行经过审阅的更新。运行详情会显示每次尝试的制品、安装目录树、可执行文件、目标、原生所属方生命周期、进程 ID 和环境指纹。环境变量值不会被复制到该证据中。

发布版本步骤不能设置 `PATH`、`NODE_OPTIONS` 或 `NODE_PATH`。经过验证的应用会提供其仅限资源的 Node 选项。继承或声明的 `LD_*` 与 `DYLD_*` 加载器控制项会被拒绝；Linux 库路径仅从已验证的闭包派生。`cwd` 必须是绝对物理目录，且应用输出应保存在不可变安装目录之外。

## 审阅与权限 {#review-and-authority}

每个公共流水线方法都需要 `admin` 权限。调用时会重新验证人类会话，包括其当前的账户角色。敏感变更必须在生效前写入审计意图；审计写入失败将拒绝该操作。仅限所属方访问的 Unix 套接字仍作为受操作系统授权的管理接口。

运行审阅界面会显示源码、目标名称与 ID、工作目录、依赖关系、重试配置、执行条件和环境。请在准入前展开查看每个步骤。

定义中携带了一个 SHA-256 `revision`。Console 会提交用于审阅所展示的修订版本；CLI 会在准入前立即获取所选定义。直接调用 RPC 和 MCP 的调用方在执行和更新时都必须提供 `expectedRevision`。如果源码、目标、环境或其他已存储的定义字段发生了变化，准入将在插入运行记录之前失败。这是一种乐观并发控制机制，而非独立的多人审批工作流。

分步历史记录会保存已准入定义的摘要、目标 ID、操作者、尝试次数、时间信息、结果以及受限大小的 stdout/stderr。新的准入请求会私有保留序列化后的定义，用于步骤边界恢复。它们不会归档任意工作目录，也不会解决未知的外部副作用。

## 升级现有集成 {#upgrading-existing-integrations}

升级流水线契约时，请检查已保存的定义及其调用方：

- 步骤名称是长度为 1–80 个字符的稳定标识符，可包含字母、数字、下划线、点或连字符。重命名步骤时，请同步更新依赖引用。
- 直接调用 RPC 的调用方应先获取定义，并将其 `revision` 作为 `expectedRevision` 提交。在更新前，需确认该响应中包含 `conditionalUpdates: true`；旧版守护进程会忽略额外的请求字段，无法强制执行更新前置条件。周期性调度操作方应固定经过审阅的修订版本，并在发生冲突后停止派发，直到操作人员审阅变更；决不能自动接受较新的定义。
- 将源码插值替换为数据参数，并移除不受支持的触发器描述符。现有的外部调度器仍可继续派发手动运行。
- 新的发布版本绑定集成应使用 `kind: 'release'` 和生成方制品身份。所属方负责解析物理可执行文件。对于比较绝对路径或生成的 `PATH` 值的现有 shell 定义，需要由经过单独审阅的调用方进行显式的条件定义更新；此框架契约不会自动重写它们。

在启用周期性派发前，请先校验更新后的定义。重新注册定义与执行其部署或发布步骤是相互独立的。

固定版本的周期性应用不会自动固定由 shell 步骤启动的程序。请将一次性入口点随应用一起打包，并为这些已编译成员使用发布版本目标。将可变数据目录单独存放。派发器必须要求使用经过审阅的目标、参数、环境和修订版本。切换到另一个生成方需要显式执行条件定义更新；在生产运行期间，绝不能静默接受变更后的流水线，或从开发检出目录编译辅助程序。

## 进度与故障处理 {#progress-and-failure}

Console 会展示各个步骤的状态、耗时、尝试次数、退出码和输出。打开某次运行即可查看详情；历史记录表仅获取摘要信息，而不会下载每次运行的全部输出。刷新失败的数据会以过期数据形式显示。在窄窗口下，详情页会占用整个视口，且较长的代码/输出会保留在各自的滚动区域内。

`omnitron pipeline cancel <run-id>` 会先记录 `cancelling` 状态，向活跃任务发送信号并等待执行器终止，然后再返回终态。取消之后，后续依赖步骤不会启动。守护进程重启会将未完成的运行标记为 `interrupted`；它绝不会自动重放操作。重试被中断的运行之前，请先检查外部副作用。

发布版本尝试会保留 `prepared`、`started`、`completed` 或 `unconfirmed` 执行证据。如果执行已经开始，但无法确认其绑定或持久化完成状态，则该次尝试会被标记为 `unconfirmed`，并拒绝自动重试。恢复流程会将未完成的 prepared/started 尝试标记为 unconfirmed，同时保留已完成的尝试。缺少进程启动确认并不代表没有产生任何副作用。在显式重新运行前，请先检查实际影响。所属方证明只是一种观测结果，既不是操作系统进程租约，也不是恰好一次执行的保证。

本地进程组和 Xec SSH 通道均会参与取消流程。刻意分离远程进程的命令可能会在其 SSH 通道关闭后继续运行；通道关闭并不证明所有远程副作用都已停止。对于长期运行的服务，请使用托管的 Omnitron 作业或显式可逆的 playbook。

## SSH 归属权与不确定副作用 {#ssh-ownership-and-uncertain-effects}

Omnitron 负责授权、受信任节点身份、持久化操作状态、审计与界面呈现。Xec 负责 SSH 认证、主机校验、连接复用、通道、SFTP、端口转发与取消。应用必须使用 Xec API 和公共类型，而不能直接导入其传输库或额外添加并行连接池。

Xec 0.12 将 `outcome-unknown` 与已知命令失败区分开来：在派发后丢失响应并不证明操作是否已经执行。执行边界会拒绝自动重放，并暴露 `recoverable: false`。在显式重试前，请检查远程副作用或核对操作回执。SFTP 中断可能会在目标位置留下部分写入的文件；上传/下载辅助函数并非原子部署事务。Omnitron 的持久化操作模型必须通过 CLI 和 Console 共同保留这一区分。

[发布检查清单](./release-readiness.md)将此已验证的源码候选版本与已安装集群的行为区分开来。依赖发布与协同激活仍是各自独立的步骤。现有应用不需要直接引入 SSH 传输依赖。

## 资源限制 {#resource-bounds}

| 资源 | 限制 |
| --- | --- |
| 每个定义的步骤数 | 32 |
| 每个守护进程的活跃运行数 | 8 |
| 每次运行的并发步骤数 | 4 |
| 每个步骤的源码大小 | 128 KiB |
| 参数 | 64 个标量 JSON 值，总计 16 KiB |
| 保留的 stdout/stderr | 每个流和每个步骤 32 KiB |
| 历史记录请求 | 最多 200 条摘要 |

输出持久化会进行节流并等待完成，从而施加背压，避免触发无界的数据库写入。Xec 的 SSH 流遵循可写背压机制，并避免产生第二份无界的输出捕获。历史记录会显式报告截断情况。已知的参数/凭据值及私钥块会被脱敏处理；脱敏属于尽力而为的机制，不能替代密钥隔离。

守护进程通过现有的 Titan 指标路径暴露标签受限的运行计数器和耗时直方图。代码、用户参数和运行 ID 均不会作为指标标签。有关查询信号的信息，请参阅[可观测性](./observability.md)；有关生效权限的信息，请参阅[Console 访问控制](./access.md)。
