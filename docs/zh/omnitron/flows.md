---
id: "zh/omnitron/flows"
slug: "/zh/docs/omnitron/flows"
title: "事件流"
description: "观测主机状态，对决策进行建模，并分派通知、经审核的维护任务或 Studio 成员的工作任务。"
locale: "zh"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# 事件流 {#event-flows}

流（flow）会在拥有工作区的控制器上将观测结果转化为决策。管理员可以在**流（Flows）**中绘制流图。Studio 负责人也可以在团队房间中提议相同的流图。两者都在同一个编辑器中打开，使用相同的组件目录、校验器和示例事件预览功能。

:::info{title="交互式预览"}
在主机上激活流之前，可以先使用示例事件试用下方的磁盘监控器。
:::

公共入口点 `@omnitron-dev/omnitron/flows` 公开了编辑器所使用的流图类型、校验器、注册表和预览求值器。预览会计算已访问节点和预期效果，激活则授权控制器实际执行这些分发操作。[API 索引](../reference/api-index.mdx)

## 构建磁盘空间监控器 {#disk-space}

从磁盘空间模板开始。在控制器上选择一个卷，设置采样间隔，并输入低水位阈值和更高的恢复阈值。默认输出会在空间不足时记录一条本地通知，并在空间恢复时记录另一条通知。

下方记录的示例在可用空间低于 10 GiB 时进入低空间状态，并在达到 12 GiB 时恢复。逐步查看各次观测结果，了解何时应触发操作。这些样本均由 Omnitron 的流引擎求值。

<DiskFlowTrace hydrate="visible" locale="zh" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

选择事件源，输入示例事件，并检查高亮显示的连线。预览会列出将到达各个目标端的数据与效果。保存草稿，检查目标工作区并激活其经审核的修订版本。控制器会在其本地历史记录中记下后续的观测结果与分发记录。项目运维人员可以预览团队提案，并使用**提交给管理员审核**将其定义分享给该控制器的管理员。项目和栈决定了草稿显示的位置以及它可以指向的操作。运维人员会收到该修订版本的回执。私密房间、提供商会话和连接器仍保留在团队内。管理员在目标工作区中打开已提交的草稿，并在激活前进行审核。

## 选择操作 {#actions}

| 组件 | 结果 |
| --- | --- |
| 本地通知 | 在流工作区中记录一条对运维人员可见的通知。 |
| 分配 Studio 任务 | 将已配置的指派任务发送给指定的团队和成员。分发记录会标识由此产生的轮次。 |
| 请求流水线审核 | 准备所选流水线修订版本，以供管理员检查。 |
| 运行已批准的发布流水线 | 使用受限的本地发布步骤启动已固定的项目维护流水线。磁盘读数和传入消息绝不会成为命令参数。 |

要实现自动清理，请先发布并验证一个明确知晓自身所管理数据的项目维护任务，然后将其本地发布流水线和修订版本绑定到低空间分支。在同一次低空间持续期间收到的第二次信号会使事件保持开启状态；只有在恢复并再次出现空间下降后，才能触发下一次清理。管理员可以暂停该流并检查单条分发记录。[流水线执行与恢复](./automation.md)

## 连接事件源 {#sources}

手动源接受测试输入。传入事件源则用于选择事件类型。经过身份验证的 Netron 客户端向特定激活实例提交事件，控制器也可以在其工作区中观测实时的栈生命周期事件。离线控制器会错过本地广播。准入前的背压情况由控制器报告。磁盘源会在控制器所属的操作系统账户下读取可用的文件系统字节数。

每个事件都会标识其源节点、类型和命名值。使用**选择字段**可限制到达输出端的数据。各分支可以独立执行操作。控制器会将已处理的事件、条件和分发 ID 一并提交。重复提交同一事件会返回原始回执；而在同一标识下更改其内容则会引发冲突。

## 从单个控制器监控网格 {#mesh}

选择**已注册节点**作为磁盘源。从集群注册表中挑选节点，并选择其守护进程报告的确切挂载点。修订版本会绑定节点标识符、管理端点以及已批准的 SSH 主机密钥。每次经过身份验证的新鲜读数都会将节点 ID、挂载点和可用字节数传入流图。激活该流的控制器拥有其阈值、通知和分发回执。

对等节点断开连接、挂载点缺失或主机密钥变更都会显示为源错误。在收到有效样本之前，先前的阈值状态将保持不变。替换注册信息或更改其受信任身份需要重新进行审核。在同一轮采样过程中，同一控制器上的多个流会共享同一份对等节点快照。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

打开已保存流上的**近期事件**，即可查看**采样中断**和**采样恢复**。首次观测失败会打开一个采样缺口；持续失败会使该缺口保持开启。当控制器在跳过某个采样间隔后重启时，历史记录还会标出错过的截止时间。下一次有效测量值将驱动后续决策。缺口期间的历史数值为未知状态。

如果必须在网络分区期间持续执行清理，请将磁盘监控器及其经过验证的清理流水线部署在该卷所属的控制器上。若需集中监管，请选择已注册的对等节点作为事件源，并将通知保留在运维人员的控制器上。集群部署和恢复各自拥有特定于目标的回执。每个 Studio 房间和流日志都只有一个归属控制器。[节点与集群架构](./architecture.md)

要让第二个控制器拥有手动通知流，请向其发送一份未激活的草稿以供本地审核。目标控制器的管理员可决定是否将其激活。[将流发送到另一个控制器](./studio.md#peer-flow-review)

## 扩展控制器 {#components}

每个组件都会声明其版本、字段和输出端口。开发者可以在 `$OMNITRON_HOME/flow-components.json` 安装受限的 JSON 组件包，并在控制器启动时加载。通过组合内置字段转换和可选的最终决策来构建组件。生成的组件会出现在人工编辑器以及负责人的 MCP 目录中，其指纹也会纳入经审核的流修订版本。

例如，**磁盘预留**组件可以选择 `freeBytes`，并应用带有运维人员定义的下限和恢复值的阈值。它在每个项目中都暴露相同的 **low** 和 **recovered** 端口。格式错误的组件包会产生诊断信息，但内置组件仍可正常使用。自定义主机也可以通过 `@omnitron-dev/omnitron/flows` 访问带版本控制的注册表。[与 Studio 团队协作](./studio.md#team-room)

## 编程式流 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

无需启动守护进程，即可使用 `@omnitron-dev/omnitron/flows` 离线校验、编译和预览流（流图最多支持 `maxFlowNodes` = `64` 个无环节点和 `128` 条边）：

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 构建标准的四节点磁盘监控流（`host.disk@1` → `logic.threshold@1` → 两个 `output.notify@1` 分支） |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 校验结构、节点数量上限（`maxFlowNodes = 64`）、无环性以及各组件的字段模式（schema） |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 一次性编译邻接索引，或运行单次预览并返回 `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 校验事件标识与标量数据上限（最多 32 个键、16 KiB），并检查保留的守护进程事件类型（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`） |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 注册带版本控制的自定义组件（`name@version`）并检查可用的节点描述符（`FlowNodeDescriptor`） |
