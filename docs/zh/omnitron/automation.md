---
id: "zh/omnitron/automation"
slug: "/zh/docs/omnitron/automation"
title: "Xec 自动化"
description: "通过控制台和 CLI 编写、审查、执行并检查有界 Xec 流水线。"
locale: "zh"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Xec 自动化 {#xec-automation}

在控制台中使用 **Pipelines** 创建自动化任务、审查其源码与目标、带参数运行任务并检查每个步骤。任务定义归守护进程所有。自 0.4.13 起，选择某个项目或栈时，会显示发布或部署步骤以该项目或栈为目标的任务定义。运行过程使用在准入阶段捕获的目标。Omnitron 工作区包含仅限 shell 的定义以及未记录目标的早期运行记录。后端会在每次操作时检查操作员权限。CLI 调用相同的 `OmnitronPipelines` 服务。Omnitron 负责权限控制、持久化运行状态与界面展示；`@xec-sh/ops` 负责执行图、重试与取消；`@xec-sh/core` 负责本地及 SSH 进程执行。

该执行器面向受信任的管理员。独立子进程可防止脚本阻塞守护进程的 JavaScript 事件循环，但**不会**对其文件系统、网络或操作系统权限进行沙箱隔离。请勿将本地守护进程套接字或此执行器提供给不受信任的智能体。请参阅[智能体集成设计](./agents.md)。

在 Omnitron 0.4.15 中，控制台的依赖关系编辑器允许你连接流水线步骤，并通过键盘审查其前置步骤。它会保存与 CLI 所读取格式相同的 `dependsOn` 边，且服务端会在保存前校验该执行图。关于更多工作流操作与持久化等待的验收标准，请参阅[工作流运行时契约](./workflow-runtime.md)。

如需处理磁盘空间事件、阈值、本地通知以及将任务交接给 Studio 成员，请打开 **Flows**。流程可以请求审查，或启动已获批准的仅限发布的流水线。[事件流](./flows.md)

## 第一个自动化 {#first-automation}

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
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

其他专用流水线命令包括用于备份验证与迁移恢复资质认证的 `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 和 `omnitron pipeline qualify-recovery <verifier> <input>`。

`parameters.json` 包含一个 JSON 对象，例如 `{"label":"candidate"}`。请将私有参数文件排除在版本控制之外。参数值以数据形式传输，并在运行历史中显示为 `[provided]`。这并不能保证蓄意打印或复制密钥的行为是安全的。

所有流水线命令均支持全局 `--json` 标志或 `OMNITRON_OUTPUT=json`。成功的请求会在 stdout 输出一个 `{ok: true, data: ...}` 对象；请求失败则会在 stderr 输出 `{ok: false, error: ...}`。对已失败、已取消或已中断运行的状态查询仍会返回其记录，并以退出码 1 结束。

若要更新现有自动化任务而不替换其标识或运行历史，请先在 `omnitron --json pipeline list` 中查看其定义与 `revision`，然后运行：

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

该更新会在数据库事务内部比对上述修订版本号。如果其他编辑者已修改该定义，保存将会失败，而不会覆盖对方的修改。控制台会发送编辑器打开时加载的修订版本号，并在发生冲突时保留你的草稿。请重新打开当前定义，协调双方的修改后再重新保存。当名称存在歧义时，请优先使用 ID。

## 持久化请求 {#durable-requests}

**自 Omnitron 0.4.13 起可用。**
使用这些命令前，请同步更新控制器及其客户端。新客户端依赖 `prepareRun` 和 `startRun`，不会静默回退到旧版守护进程的非幂等执行端点。

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

使用 `omnitron pipeline start` 准入已保存的请求。请在派发前生成并保留该 UUID。准备阶段会将一条请求保存为 `awaiting-review` 状态，并与定义修订版本以及参数的私有密钥承诺（keyed commitment）绑定。该阶段不会执行任何命令，也不会占用工作进程。从该记录中读取 `review.digest`，审查任务定义，然后使用该摘要和相同参数启动同一 ID。参数值需要再次提供，它们不会被复制到准入记录中。另一位管理员可以批准该请求；回执中会区分 `triggeredBy` 与 `startedBy`。

控制台采用相同的流程：**Run → Prepare request → Run automation**。关闭对话框会在历史记录中保留待处理的请求。可通过 **Review request** 重新打开它，或在未开始执行前将其取消。MCP 暴露了相同的 `pipeline.prepare`、`pipeline.start` 和 `pipeline.status` 操作。这些依然属于管理工具，而非针对不受信任智能体的沙箱。

条件数据库更新仅会认领一次请求。如果响应丢失，请查询其 ID 或使用相同的摘要和参数重试 `start`。已完成的回执在守护进程重启后仍可恢复。使用其他流水线、修订版本或参数集重复提交请求会被拒绝。修改定义会使尚未启动的审查失效；请为新定义重新准备请求。

在守护进程总共 8 个并发运行的上限内，已注册的发布项目拥有 2 个并发运行的配额。未限定作用域的 shell 和 TypeScript 流水线共享另一个 2 个并发运行的预算。等待审查的请求不占用槽位，因此其他项目可以独立完成。因容量不足被拒绝时，原请求仍保持等待审查状态；系统不会创建替代命令，也不会静默将无界任务加入队列。

## 继续已中断的执行图 {#continue-an-interrupted-graph}

Omnitron 会私密保留准入时的精确定义。修改可编辑的自动化任务不会改变已存在的运行。发生中断后：

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` 用于检查接收端证据；`omnitron pipeline resume` 用于继续已审查的检查点。`recovery` 会列出 `completed`、`pending` 和 `blocked` 步骤。请在恢复前读取其当前的 `digest`。已确认完成的步骤绝不会再次运行。没有持久化派发记录的步骤会在现有 Xec 执行图中继续执行。已启动但产生未知副作用的 shell、TypeScript 及编译入口操作会阻塞后续执行；系统不提供不安全的“强制成功”操作。协调操作在接收端为只读操作，仅更新本地证据。请提供原始参数；已保存的私有承诺会拒绝不同的参数值。重复执行相同的恢复操作将返回其已有回执。过期的检查点将被拒绝。

控制台在运行详情中提供了 **Inspect remote receipts** 和 **Continue remaining steps** 操作。MCP 使用 `pipeline.reconcile` 和 `pipeline.resume`，并执行相同的审查与权限校验。这是步骤边界级别的恢复，而非从中间恢复 JavaScript 调用栈或任意脚本。定义历史不会冻结任意工作目录。已封装的发布步骤保留其独立的负载校验。当终态历史记录被删除时，去重机制随之结束。

## 协调远程部署 {#reconcile-a-remote-deployment}

部署步骤会调用常规的 ProjectService 栈生命周期，包括其发布检查、锁以及节点传输。请在保存此步骤前，通过正常的栈工作流获取发布清单摘要和保留审查：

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

将两个摘要占位符替换为已审查的值。目标必须是远程栈或集群栈。禁止覆盖 shell、环境变量、工作目录和重试设置：原生部署负责管理这些机制。请使用高级 JSON 编辑器或 `pipeline save`；可视化编辑器会保留该目标配置。

派发之前，本次运行会持久化其预期的节点/应用/制品集合。如果响应丢失，协调操作会从每个预期副本读取最新的 **verified-launch** 回执。它会校验生产者与消费者发布版本、清单、制品、已安装目录树证据以及实时应用状态。缺失副本、部署位置变更、负载被修改或节点不可达的情况将保持未确认状态。仅凭所选发布版本和磁盘上的文件无法确认运行中的部署。

匹配的观测结果具有 `observed-target` 依据：目标发布版本当前正在运行，但这并不能证明是由哪个请求触发了启动，也不能证明任意业务副作用已成功完成。协调操作绝不会重新部署。一旦所有回执均匹配，请审查新的恢复摘要并继续执行后续依赖步骤。取消操作会停止后续步骤，并等待已派发的原生操作稳定完成；它不会回滚已执行的部署。跨控制器的发件箱派发、任意连接器协调以及精确一次的业务副作用仍不在支持范围内。

## 步骤与目标 {#steps-and-targets}

| 字段 | 含义 |
| --- | --- |
| `name` | 唯一图键，1–80 个字符，包含字母、数字、`_`、`.` 或 `-` |
| `kind` | 默认为 `shell`；`xec` 表示 TypeScript；`release` 表示固定版本的编译入口；`deploy` 表示经审查的远程栈；`build-issuer` 作为固定构建工作流的第 0 步（其后接不重试的本地 `xec` 依赖步骤） |
| `run` | Shell 源码或 TypeScript 脚本；`release`/`deploy` 步骤不包含此字段 |
| `target` | Release：项目、栈、应用、制品与入口；Deploy：项目、栈、发布 ID、清单与保留审查 |
| `args` | 仅限 `release` 步骤：字面量参数字符串 |
| `cwd` | 现存的工作目录；模块导入会相对于该目录解析 |
| `nodeId` | 已注册的节点 ID；省略或设为 `local` 表示选择本机 |
| `dependsOn` | 必须先完成的步骤名称 |
| `timeout` | 步骤超时时间（毫秒）；默认 5 分钟，最长 24 小时 |
| `retries` | 额外重试次数，0–5；仅用于可重复执行的操作 |
| `env` | 显式环境变量条目 |
| `condition` | 简短的参数表达式，例如 `params.enabled` 或 `params.stage == 'test'` |

Xec 脚本会接收 `params`、用于本地命令的 `$` 以及用于所选目标的 `$target`。TypeScript 在本地子进程中运行；选择远程节点并不会将该解释器迁移到节点上。请使用 `$target` 执行远程命令。服务端会从节点注册表和密钥库解析 SSH 凭据，并要求受信任的主机密钥。浏览器永远不会接收到凭据。

Shell 步骤会以 `OMNITRON_PARAMS` JSON 的形式接收参数。`{{parameter}}` 源码替换会被拒绝。不受支持的条件以及 cron/webhook 触发器会被拒绝，而不会静默忽略；当前版本支持手动触发。Xec 会在任何步骤执行前校验完整的依赖图。

自搭配 Xec Ops 0.11.4 的 Omnitron 0.3.5 起，SSH shell 步骤会接收其声明的环境变量和 `OMNITRON_PARAMS`。本地回调仍可读取控制器环境。请在所属节点上配置凭据和路径。

## 执行固定发布版本 {#execute-a-pinned-release}

当操作必须运行已安装应用发布版本中的已编译成员时，请使用 `kind: 'release'`。该定义会固定一个生产者产物以及一个相对于包的入口。Omnitron 会校验所选安装，并通过现有的 Xec 执行器使用常驻执行属主的 Node 来运行。该定义中不包含物理安装路径或解释器路径。

在已注册的已编译启动入口处运行的调用方，可以通过公开的运行时 API 获取生产者标识：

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

`artifact` 记录了 `releaseId`、`manifestSha256`、`artifactSha256`、`producerApp`、`projectCommit` 和 `frameworkCommit`。导入的产物会保留其生产者信息；运行记录则会单独记录所选的消费者发布版本。该入口必须是同一经校验闭包中的物理已编译 JavaScript 成员。参数为字面量数组元素；参数配置则以 JSON 形式保存在 `OMNITRON_PARAMS` 中。

在准入流水线之前，应先通过常规堆栈生命周期准备并选择发布版本。准入阶段会在每次尝试前再次检查安装、源标识、所选发布版本、声明、环境以及原生属主绑定。它不会安装或准备缺失的产物、置备基础设施、更改发布版本选择或启动应用。该契约支持独立拥有的本地堆栈；远程发布目标会被拒绝。在运行期间，它会一直保留已准入的属主。对于大型闭包，重复进行完整校验可能会带来较高开销。

可使用常规的流水线保存/运行命令，或 Console 的高级 JSON 编辑器。保存操作会保留目标和参数。更改属主可能会在不改变逻辑定义、ID 或历史记录的情况下更换经校验的物理安装；选择不同的生产者则需要进行显式的已审核更新。运行详情会显示每次尝试的产物、已安装目录树、可执行文件、目标、原生属主生命周期、进程 ID 和环境指纹。环境变量值不会被复制到该证据记录中。

发布步骤不能设置 `PATH`、`NODE_OPTIONS` 或 `NODE_PATH`。经校验的应用会自行提供仅限资源的 Node 选项。继承或声明的 `LD_*` 和 `DYLD_*` 加载器控制变量会被拒绝；Linux 库路径仅从经校验的闭包中派生。`cwd` 必须是绝对物理目录，且应用输出应存放在不可变安装目录之外。

## 审核与权限 {#review-and-authority}

每个公开的流水线方法都需要 `admin` 权限。调用时会重新校验人工会话，包括其当前的账户角色。敏感变更在生效前必须先写入审计意图；若审计写入失败，则会拒绝该操作。仅限属主访问的 Unix 套接字仍然作为操作系统授权的管理接口保留。

运行审核视图会展示源码、目标名称与 ID、工作目录、依赖关系、重试次数、条件和环境变量。准入前请先展开每个步骤进行检查。

定义带有 SHA-256 `revision`。Console 会提交界面中展示用于审核的修订版本；CLI 则会在准入前立即获取所选定义。直接调用 RPC 和 MCP 的调用方在执行和更新时都必须提供 `expectedRevision`。如果源码、目标、环境或其他已存储的定义字段发生变更，准入会在插入运行记录前失败。这属于乐观并发控制，而非单独的多人审批工作流。

按步骤记录的历史包含已准入定义的摘要、目标 ID、操作者、尝试次数、耗时、结果以及有界限的 stdout/stderr。新准入的运行会私密保留序列化后的定义，以便在步骤边界处进行恢复。它们不会归档任意工作目录，也不会解决未知的外部影响。

## 升级现有集成 {#upgrading-existing-integrations}

升级流水线契约时，请审核已保存的定义及其调用方：

- 步骤名称是包含 1–80 个字母、数字、下划线、点或连字符的稳定标识符。重命名步骤时，请同步更新依赖引用。
- 直接 RPC 调用方应先获取定义，并将其 `revision` 作为 `expectedRevision` 提交。在更新前，需检查该响应中是否包含 `conditionalUpdates: true`；较旧的守护进程会忽略额外的请求字段，无法强制执行更新前置条件。定期调度操作方应固定已审核的修订版本，并在发生冲突后停止派发，直至操作人员审核变更；绝不能自动接受更新后的定义。
- 将源码插值替换为数据参数，并移除不受支持的触发器描述符。现有的外部调度器仍可继续派发手动运行。
- 新建的绑定发布版本的集成应使用 `kind: 'release'` 与生产者产物标识。属主会解析对应的物理可执行文件。若现有 shell 定义会比较绝对路径或生成的 `PATH` 值，则需要单独经过审核的调用方以及显式的条件定义更新；此框架契约不会自动重写这些定义。

在启用定期派发之前，请先验证更新后的定义。重新注册定义与执行其部署或发布步骤相互独立。

固定版本的定期运行应用不会自动固定由 shell 步骤启动的程序。请将一次性入口点与该应用打包在一起，并为这些已编译成员使用发布目标。保持可变数据目录相互独立。派发器必须要求使用经过审核的目标、参数、环境和修订版本。切换至另一生产者必须通过显式的条件定义更新完成；绝不能在生产运行期间静默接受已更改的流水线，或从开发检出目录编译辅助程序。

## 进度与失败处理 {#progress-and-failure}

Console 会显示各个步骤的状态、耗时、尝试次数、退出码和输出。打开某次运行即可查看详情；历史记录表仅获取摘要，而不会下载每次运行的全部输出。刷新失败的数据会以陈旧数据状态显示。在窄窗口中，详情会占据整个视口，而长代码或长输出会保留在其滚动区域内。

`omnitron pipeline cancel <run-id>` 会先记录 `cancelling`，向活动工作发送信号，并在返回 `{ success, status?, unconfirmed? }` 之前等待执行器终止。取消操作不会撤销远程写入，也不能证明已分离的远程进程已停止；取消后，后续依赖步骤不会再启动。如果取消 RPC 的响应丢失或失败，CLI 和 Console 会通过 `getRunStatus` 读取原运行状态进行对账，而不会自动重试（`pipeline cancel` 会输出 `{ runId, outcome: 'unconfirmed', observedStatus }` 并以状态码 `1` 退出）。对于 `cancelling`、`cancelled` 和 `interrupted` 状态的运行，`pipeline status` 以及 Console 的运行历史/详情都会提示操作人员核实远程工作状态。守护进程重启会将未完成的运行标记为 `interrupted`；它绝不会自动重放操作。在重试被中断的运行之前，请先检查外部影响。

每个远程步骤在派发前都会持久化记录 `remoteOutcome: 'unconfirmed'`，在出现不确定性或失败时中止重试，并且仅在确认退出（`exitCode >= 0`，对于 `xec` 需满足 `exitCode === 0`，且未被中止也未收到终止信号）时才会转换为 `remoteOutcome: 'completed'`。`pipeline status` 会为每个步骤输出 `· remote command <unconfirmed|completed>`。包含任何 `remoteOutcome === 'unconfirmed'` 步骤的运行会在签发方构建时强制设为 `interrupted` 状态，阻止步骤继续执行与恢复（`completedStep`/`recoverableStep`），并在 CLI、Console（部署活动中的 `Unconfirmed`）、`preparationFromRun` 和 `deploymentConfirmed` 中扣留 `releaseBuild` 及部署确认回执。

发布尝试会保留 `prepared`、`started`、`completed` 或 `unconfirmed` 执行证据。如果执行已经开始，但其绑定或持久化完成状态无法确认，则该次尝试会被标记为 `unconfirmed` 并拒绝自动重试。恢复过程会将未完成的 prepared/started 尝试标记为 unconfirmed，同时保留已完成的尝试。缺少派发确认并不代表没有产生任何影响。在显式重新运行之前，请先检查实际影响。属主证明仅是一种观测结果，既不是操作系统级进程租约，也不是恰好一次执行的保证。

本地进程组和 Xec SSH 通道都会参与取消过程。刻意分离远程进程的命令可能会在其 SSH 通道关闭后继续运行；通道关闭并不能证明所有远程副作用都已停止。对于长期运行的服务，请使用受管的 Omnitron 作业或显式可逆的 playbook。

## SSH 归属与不确定影响 {#ssh-ownership-and-uncertain-effects}

Omnitron 负责授权、受信任的节点标识、持久化操作状态、审计与展示。Xec 负责 SSH 认证、主机校验、连接复用、通道、SFTP、端口转发与取消。应用必须使用 Xec API 和公开类型，而不能直接导入其传输库或添加并行的连接池。

Xec 0.12 将 `outcome-unknown` 与已知命令失败区分开来：在派发后丢失响应并不代表操作未运行。执行边界会拒绝自动重放并暴露 `recoverable: false`。在显式重试之前，请检查远程影响或对账操作回执。SFTP 中断可能会留下不完整的目标文件；上传/下载辅助工具并非原子化的部署事务。Omnitron 的持久化操作模型必须在 CLI 和 Console 中同时保留这一区分。

[发布检查清单](./release-readiness.md)将这一经验证的源码候选版本与已安装集群的行为区分开来。依赖发布与协同激活仍然是独立的步骤。现有应用无需直接依赖 SSH 传输库。

## 资源限制 {#resource-bounds}

| 资源 | 限制 |
| --- | --- |
| 每个定义的步骤数 | 32 |
| 每个守护进程的活动运行数 | 8 |
| 每次运行的并发步骤数 | 4 |
| 每个步骤的源码大小 | 128 KiB |
| 参数 | 64 个标量 JSON 值，总计 16 KiB |
| 保留的 stdout/stderr | 每个流及每个步骤 32 KiB |
| 历史记录请求 | 最多 200 条摘要 |

输出持久化采用节流并等待写入完成的机制，通过施加背压来避免发起无界限的数据库写入。Xec 的 SSH 流遵循可写背压机制，避免了第二次无界限捕获。历史记录会明确报告截断情况。已知的参数/凭据值及私钥块会被脱敏处理；脱敏属于尽力而为的措施，不能替代密钥隔离。

守护进程通过现有的 Titan 指标路径暴露带有界限标签的运行计数器和持续时间直方图。代码、用户参数和运行 ID 均不会作为指标标签。有关查询信号，请参阅[可观测性](./observability.md)；有关有效授权，请参阅[Console 访问](./access.md)。
