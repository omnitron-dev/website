---
id: "zh/omnitron/flows"
slug: "/zh/docs/omnitron/flows"
title: "事件流"
description: "观测主机状态、建模决策逻辑，并分派通知、经审核的维护任务或 Studio 成员工作项。"
locale: "zh"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# 事件流 {#event-flows}

流程会在拥有对应工作区的控制器上将观测结果转化为决策。管理员可以在 **Flows** 中绘制流程图；Studio 负责人也可以在团队房间中提议相同的图。两者在同一个编辑器中打开，使用相同的组件目录、校验器和示例事件预览。

:::info{title="交互式预览"}
在主机上激活流程之前，先使用示例事件测试下方的磁盘监控器。
:::

公开入口 `@omnitron-dev/omnitron/flows` 暴露了编辑器所使用的图类型、校验逻辑、注册表和预览求值器。预览会计算已访问节点和拟议产生的影响，而激活则会授权控制器实际执行这些操作。[API 索引](../reference/api-index.mdx)

## 构建磁盘空间监控器 {#disk-space}

从磁盘空间模板开始。选择控制器上的一个卷，设置采样间隔，并输入低阈值与更高的恢复阈值。默认输出会在空间不足时记录一条本地通知，并在空间恢复时记录另一条通知。

下方的记录示例会在可用空间低于 10 GiB 时进入低空间状态，并在达到 12 GiB 时恢复。逐步查看各个观测点，即可了解何时应当触发操作。这些样本均由 Omnitron 的流程引擎求值生成。

<DiskFlowTrace hydrate="visible" locale="zh" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

选择事件源，输入示例事件并检查高亮显示的连接线。预览会列出将到达各个目标的数据与影响。保存草稿，确认目标工作区，并激活经过审核的修订版本。控制器会在其本地历史记录中记下后续的观测结果与交付记录。项目运维人员可以预览团队提案，并使用 **Submit for administrator review** 将其定义分享给该控制器的管理员。所属项目和栈决定了草稿出现在何处以及它可以指向哪些操作。运维人员会收到该修订版本的回执，而私有房间、提供商会话以及连接器仍保留在团队内部。管理员会在目标工作区中打开提交的草稿，并在激活前完成审核。

## 选择操作 {#actions}

| 组件 | 结果 |
| --- | --- |
| Local notification | 在流程工作区中记录一条对运维人员可见的通知。 |
| Assign a Studio task | 将配置好的任务分配发送给指定的团队与成员。交付回执会标识所生成的回合。 |
| Request pipeline review | 准备所选的流水线修订版本，供管理员审查。 |
| Run approved release pipeline | 使用有界的本地发布步骤启动已固定的项目维护流水线。磁盘读数和传入消息绝不会成为命令参数。 |

如需实现自动清理，请先发布并验证一个明确知晓自身所管理数据的项目维护任务，然后将其本地发布流水线和修订版本绑定到低空间分支。在同一次低空间区间内收到的第二个信号会保持该事件处于打开状态；只有当空间恢复并再次下降后，才具备触发下一次清理的条件。管理员可以暂停流程并检查各次交付详情。[流水线执行与恢复](./automation.md)

## 连接事件源 {#sources}

手动事件源接收测试输入。传入事件源则用于选择特定事件类型。经过身份验证的 Netron 客户端可向特定激活实例提交事件，控制器也能在其工作区中观测实时的栈生命周期事件。离线控制器会错过本地广播。准入前的背压情况由控制器报告。磁盘事件源会以控制器操作系统账户的权限读取可用文件系统字节数。

事件会标明其源节点、类型和命名值。使用 **Select fields** 可限制传递到输出端的数据。各个分支可以独立执行。控制器会将已处理的事件、条件状态和交付 ID 一并提交。重复提交同一事件会返回原始回执；而在同一标识下修改事件内容则会引发冲突。

## 从单个控制器监控网格 {#mesh}

将 **Enrolled node** 选为磁盘事件源，然后从集群注册表中选择目标节点及其守护进程报告的确切挂载点。该修订版本会绑定节点标识符、管理端点以及经批准的 SSH 主机密钥。每条经过验证的最新读数都会将节点 ID、挂载点和可用字节数传入流程图。激活该流程的控制器拥有其阈值配置、通知以及交付回执。

断开连接的对等节点、缺失的挂载点或发生变更的主机密钥都会显示为事件源错误。在有效样本到达之前，先前的阈值状态将保持不变。更换注册信息或更改其受信任身份均需要重新审核。同一控制器上的多个流程会在单次采样周期内共享对等节点快照。在 Linux 对等节点上，`mesh.disk@1` 通过已固定的 `OmnitronInfra.inspectHostServices` 测量 `/`（验证锚定到 `/` 挂载点的 `/etc/os-release`），并通过轻量级的 `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` 读取非根挂载点。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

在已保存的流程中打开 **Recent events**，即可查看 **Sampling interrupted** 和 **Sampling resumed**。首次观测失败会开启一个采样缺口，持续失败则使该缺口保持打开。当控制器在跳过某个采样周期后重启时，历史记录还会标出错过的截止时间。下一个有效测量值将驱动后续决策，而缺口期间的历史数值则视为未知。

当清理工作必须在网络分区期间持续进行时，请将磁盘监控器及其经过验证的清理流水线部署在磁盘卷所在的控制器上。若需集中监管，则将已注册的对等节点设为事件源，并将通知保留在运维人员的控制器上。集群部署与恢复各自拥有面向目标节点的专用回执。每个 Studio 房间与流程日志都只归属于一个控制器。[节点与集群架构](./architecture.md)

如需让第二个控制器拥有一个手动通知流程，可向其发送一份未激活的草稿供本地审核。目标管理员可自行决定是否激活该流程。[将流程发送至另一个控制器](./studio.md#peer-flow-review)

## 扩展控制器 {#components}

每个组件都声明了其版本、字段和输出端口。开发者可以在 `$OMNITRON_HOME/flow-components.json` 安装一个有界的 JSON 组件包（归守护进程账户所有，且无组写入或全局写入权限；最多包含 `64` 个组件），并在控制器启动时加载：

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

组合内置的字段转换以及可选的最终决策逻辑后，生成的组件就会出现在人工编辑器以及团队负责人的 MCP 目录中。其指纹也会计入经审核的流程修订版本。

例如，上方的 **Disk reserve** 组件会选择 `freeBytes`，并应用带有运维人员所定义下限和恢复值的阈值逻辑。它在每个项目中都会暴露相同的 **low** 和 **recovered** 端口。格式错误的组件包会生成一条诊断信息，而内置组件仍可正常使用。开发者还可通过 `@omnitron-dev/omnitron/flows` 在自定义宿主环境中使用该版本化注册表。

通过 RPC 接口，`OmnitronFlows` 暴露了用于将 Studio 提案移交项目管理员的 `submitProposal({ project, threadId, proposalId })`、支持游标分页的 `list`，以及 `markNotificationsRead`（在 `notifications` 上配合 `inboxFor` 使用），用于与 `OmnitronAlerts` 同步每用户的已读回执。将控制器回滚到较早的已封装发布版本时，请先确认活跃的流程转移状态及较新的日志记录与目标运行时兼容。[与 Studio 团队协作](./studio.md#team-room)

## 编程式流程 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

使用 `@omnitron-dev/omnitron/flows`，无需启动守护进程即可离线校验、编译和预览流程（图结构最多支持 `maxFlowNodes` = `64` 个无环节点和 `128` 条边）：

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

| 导出项 | 职责 |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 构建标准的四节点磁盘监控器（`host.disk@1` → `logic.threshold@1` → 两个 `output.notify@1` 分支） |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 校验结构、节点数量上限（`maxFlowNodes = 64`）、无环性以及各组件的字段模式 |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 一次性编译邻接索引，或运行单次预览并返回 `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 校验事件标识与标量数据边界（最多 32 个键、16 KiB），并检查保留的守护进程事件类型（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`） |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 注册自定义版本化组件（`name@version`），并查看可用的节点描述符（`FlowNodeDescriptor`） |
