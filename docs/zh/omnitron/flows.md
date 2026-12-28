---
id: "zh/omnitron/flows"
slug: "/zh/docs/omnitron/flows"
title: "事件流"
description: "观测主机状态、对决策建模，并分派通知、经审核的维护任务或 Studio 成员的工作任务。"
locale: "zh"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# 事件流 {#event-flows}

流程会将工作区所属控制器上的观测结果转化为决策。管理员可以在 **Flows** 中绘制流程，Studio 负责人也可以在团队房间中提议相同的流程图。两者都在同一个编辑器中打开，使用相同的组件目录、验证器和示例事件预览。

:::info{title="交互式预览"}
在主机上激活流程之前，先用示例事件试用下方的磁盘监控器。
:::

公开入口点 `@omnitron-dev/omnitron/flows` 导出了编辑器使用的图类型、验证、注册表和预览求值器。预览会计算访问的节点和拟议的效果，激活则会授权控制器执行这些效果。[API 索引](../reference/api-index.mdx)

## 构建磁盘空间监控器 {#disk-space}

从磁盘空间模板开始。在控制器上选择一个卷，设置采样间隔，并输入低阈值以及更高的恢复阈值。默认输出会在空间不足时记录一条本地通知，并在恢复时再记录一条通知。

下方记录的示例在低于 10 GiB 时进入低空间状态，并在达到 12 GiB 时恢复。逐步查看各个观测样本，了解何时应触发操作。这些样本均由 Omnitron 流程引擎求值。

<DiskFlowTrace hydrate="visible" locale="zh" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

选择事件源，输入示例事件并检查高亮显示的连线。预览会列出将到达每个目标节点的数据和效果。保存草稿，检查目标工作区并激活经过审核的修订版本。控制器会在其本地历史记录中保存后续的观测结果和投递记录。项目操作员可以预览团队提案，并使用**提交管理员审核**将其定义共享给该控制器的管理员。项目和栈决定了草稿显示的位置以及它可以针对的操作。操作员会收到该修订版本的回执。私密房间、提供商对话和连接器仍保留在团队中。管理员在目标工作区中打开提交的草稿，并在激活前进行审核。

## 选择操作 {#actions}

| 组件 | 结果 |
| --- | --- |
| 本地通知 | 在流程工作区中记录一条对操作员可见的通知。 |
| 指派 Studio 任务 | 将配置好的任务指派发送给指定的团队和成员。投递记录会标识由此产生的会话轮次。 |
| 请求流水线审核 | 准备所选的流水线修订版本，以供管理员检查。 |
| 运行已批准的发布流水线 | 使用有界的本地发布步骤启动已锁定的项目维护流水线。磁盘读数和传入消息绝不会成为命令参数。 |

要实现自动清理，请先发布并验证一个明确知晓其所拥有数据的项目维护任务，然后将其本地发布流水线和修订版本绑定到低空间分支。在同一次低空间区间内收到的第二个信号会保持该事件处于打开状态。只有在空间恢复并再次下降后，才具备触发下一次清理的条件。管理员可以暂停流程并检查单次投递记录。[流水线执行与恢复](./automation.md)

## 连接事件源 {#sources}

手动源接受测试输入；传入事件源用于选择事件类型。经过身份验证的 Netron 客户端可将事件提交到特定的激活实例，而控制器可以观测其工作区中的实时栈生命周期事件。离线控制器会错过本地广播。准入前的背压由控制器上报。磁盘源则以控制器所在的操作系统账户权限读取可用的文件系统字节数。

事件会标识其源节点、类型和具名值。使用**选择字段**可限制传递到输出端的数据。各个分支可以独立执行操作。控制器会将已处理的事件、条件和投递 ID 一并提交。重复提交同一事件会返回原始回执；如果在同一标识下更改事件内容，则会引发冲突。

## 从单个控制器监控网格 {#mesh}

选择**已注册节点**作为磁盘源。从节点群注册表中选取节点以及其守护进程上报的精确挂载点。该修订版本会绑定节点标识符、管理端点和已批准的 SSH 主机密钥。每次经过身份验证的最新读数都会将节点 ID、挂载点和可用字节数带入流程图中。激活该流程的控制器拥有其阈值、通知和投递回执。

对等节点断开连接、挂载点缺失或主机密钥变更都会显示为源错误。在收到有效样本之前，先前的阈值状态将保持不变。替换注册信息或更改其受信任身份需要重新进行审核。同一控制器上的多个流程在同一次采样过程中会共享对等节点快照。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

在已保存的流程中打开**最近事件**，即可查看**采样中断**和**采样恢复**。首次观测失败会开启一个采样缺口，持续失败会保持该缺口处于打开状态。当控制器在跳过一个采样周期后重启时，历史记录还会标出错过的截止时间。下一个有效测量值将驱动后续决策，而缺口期间的历史数值则标记为未知。

如果必须在网络分区期间持续执行清理操作，请将磁盘监控器及其经过验证的清理流水线部署在卷所属的控制器上。若需集中监管，请选择已注册的对等节点作为数据源，并将通知保留在操作员的控制器上。节点群部署和恢复拥有各自针对目标的回执。每个 Studio 房间和流程日志都只有一个所属控制器。[节点与节点群架构](./architecture.md)

若要让另一个控制器拥有手动通知流程，可向其发送一份未激活的草稿以供本地审核。目标管理员可以决定是否激活该流程。[向另一个控制器发送流程](./studio.md#peer-flow-review)

## 扩展控制器 {#components}

每个组件都会声明其版本、字段和输出端口。开发者可以在 `$OMNITRON_HOME/flow-components.json` 安装一个有界 JSON 组件包（归守护进程账户所有，且不授予组写入或其他用户写入权限；最多包含 `64` 个组件），并在控制器启动时加载：

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

通过组合内置字段转换和可选的最终决策来构建组件。生成的组件会同时出现在人工编辑器和负责人的 MCP 目录中，其指纹也会纳入已审核流程修订版本的计算范围。

例如，上方的**磁盘保留**组件会选取 `freeBytes`，并应用由操作员定义下限值和恢复值的阈值。它在每个项目中都暴露相同的 **low** 和 **recovered** 端口。格式错误的组件包会生成诊断信息，而内置组件仍可正常使用。自定义宿主也可以通过 `@omnitron-dev/omnitron/flows` 访问带版本控制的注册表。

通过 RPC，`OmnitronFlows` 暴露了用于将 Studio 提案移交给项目管理员的 `submitProposal({ project, threadId, proposalId })`、支持游标分页的 `list`，以及配合 `OmnitronAlerts` 同步按用户维度已读回执的 `markNotificationsRead`（在 `notifications` 上配合 `inboxFor` 使用）。将控制器回滚到较旧的已封装版本时，请先确保活跃的流程传输和较新的日志记录与目标运行时兼容。[与 Studio 团队协作](./studio.md#team-room)

## 编程式流程 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

无需启动守护进程，即可使用 `@omnitron-dev/omnitron/flows` 离线验证、编译和预览流程（流程图最多支持 `maxFlowNodes` = `64` 个无环节点和 `128` 条边）：

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| 导出项 | 作用 |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 构建标准的四节点磁盘监控流程（`host.disk@1` → `logic.threshold@1` → 两个 `output.notify@1` 分支） |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 验证流程结构、节点上限（`maxFlowNodes = 64`）、无环性以及各组件的字段模式 |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 一次性编译邻接索引，或运行单次预览并返回 `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 验证事件标识及标量数据上限（最多 32 个键，16 KiB），并检查保留的守护进程事件类型（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`） |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 注册带版本的自定义组件（`name@version`）并查看可用节点描述符（`FlowNodeDescriptor`） |
