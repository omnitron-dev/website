---
id: "zh/omnitron/flows"
slug: "/zh/docs/omnitron/flows"
title: "事件流"
description: "观测主机、构建决策模型，并分派通知、经审核的维护任务或 Studio 成员的工作任务。"
locale: "zh"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# 事件流 {#event-flows}

流（Flow）在拥有工作区的控制器上将观测结果转化为决策。管理员可以在 **Flows** 中绘制流；Studio 负责人也可以在团队房间中提议相同的图。两者均在同一编辑器中打开，并使用相同的组件目录、校验器和示例事件预览。

:::info{title="交互式预览"}
在主机上激活流之前，可以先使用示例事件试用下方的磁盘监控器。
:::

公开的 `@omnitron-dev/omnitron/flows` 入口点暴露了编辑器所使用的图类型、校验逻辑、注册表和预览求值器。预览会计算访问的节点以及拟执行的效果；激活则授权控制器将其下发执行。[API 索引](../reference/api-index.mdx)

## 构建磁盘空间监控器 {#disk-space}

从磁盘空间模板开始。在控制器上选择一个卷，设置采样间隔，并输入一个低阈值以及一个更高的恢复阈值。默认输出会在空间不足时记录一条本地通知，并在恢复时再记录一条通知。

下方录制的示例会在可用空间低于 10 GiB 时进入低空间状态，并在达到 12 GiB 时恢复。逐步查看各条观测记录，了解何时需要触发操作。这些样本均由 Omnitron 的流引擎求值计算。

<DiskFlowTrace hydrate="visible" locale="zh" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

选择事件源、输入示例事件，并检查高亮显示的连接。预览会列出将到达各个目标的数据与效果。保存草稿、检查目标工作区，并激活其经审核的修订版本。控制器会在其本地历史记录中记录后续的观测结果与下发记录。项目操作员可以预览团队提案，并使用 **Submit for administrator review**（提交供管理员审核）将其定义分享给该控制器的管理员。项目与栈决定了草稿出现的位置以及它可以针对哪些操作。操作员会收到该修订版本的回执，而私有房间、提供方对话和连接器仍保留在团队中。管理员随后在目标工作区中打开提交的草稿，并在激活前完成审核。

## 选择操作 {#actions}

| 组件 | 结果 |
| --- | --- |
| 本地通知 | 在流所在的工作区中记录一条对操作员可见的通知。 |
| 分配 Studio 任务 | 将配置好的指派任务发送给指定的团队和成员。下发记录会标识由此产生的轮次（turn）。 |
| 请求流水线审核 | 准备所选流水线修订版本，以供管理员检查。 |
| 运行已批准的发布流水线 | 使用受限的本地发布步骤启动固定的项目维护流水线。磁盘读数和传入消息绝不会成为命令参数。 |

要实现自动清理，请先发布并验证一个明确知晓自身所拥有数据的项目维护任务，然后将其本地发布流水线和修订版本绑定到低空间分支。在同一次低空间持续期间内收到的第二个信号会保持事件处于开启状态；只有经历恢复并再次下降后，才具备触发下一次清理的条件。管理员可以暂停流并检查单次下发详情。[流水线执行与恢复](./automation.md)

## 连接事件源 {#sources}

手动事件源接收测试输入；传入事件源用于选择特定事件类型。经过身份验证的 Netron 客户端可向特定的激活实例提交事件，且控制器可以在其工作区中观测实时的栈生命周期事件。离线的控制器会错过本地广播。准入前的背压情况由控制器上报。磁盘事件源则在控制器的操作系统账户权限下读取可用的文件系统字节数。

事件会标识其源节点、类型和命名值。使用 **Select fields**（选择字段）来限制到达输出的数据，各个分支可以独立执行操作。控制器会将已处理的事件、条件和下发 ID 一并提交。重复提交相同的事件会返回原始回执；而在相同标识下修改其内容则会引发冲突。

## 从单个控制器监控网格 {#mesh}

选择 **Enrolled node**（已注册节点）作为磁盘事件源。从集群注册表中挑选节点，并选择其守护进程上报的精确挂载点。该修订版本会绑定节点标识符、管理端点以及经批准的 SSH 主机密钥。一条新鲜且经过身份验证的读数会将节点 ID、挂载点和可用字节数带入流图中。激活该流的控制器拥有其阈值配置、通知和下发回执。

对等节点断开连接、挂载点缺失或主机密钥变更都会表现为事件源错误。在有效样本到达之前，先前的阈值状态将保持不变。替换节点注册信息或更改其受信任身份需要重新进行审核。在同一次采样轮次中，同一控制器上的多个流会共享同一个对等节点快照。在 Linux 对等节点上，`mesh.disk@1` 通过固定的 `OmnitronInfra.inspectHostServices` 测量 `/`（验证锚定到 `/` 挂载点的 `/etc/os-release`），并通过轻量级的 `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` 读取非根挂载点。

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

在已保存的流中打开 **Recent events**（近期事件），即可看到 **Sampling interrupted**（采样中断）和 **Sampling resumed**（采样恢复）。首次失败的观测会开启一个观测缺口，连续失败则使该缺口保持开启状态。当控制器在跳过一个采样间隔后重启时，历史记录还会标明错过的截止时间。下一个有效测量值将驱动后续决策，缺口期间的历史数值为未知状态。

当清理工作必须在网络分区期间继续执行时，请将磁盘监控器及其经验证的清理流水线部署在卷所属的控制器本机上。若需集中监管，则选择已注册的对等节点作为事件源，并将通知保留在操作员的控制器上。集群部署与恢复各自拥有特定于目标的回执；每个 Studio 房间和流日志都仅有一个所属控制器。[节点与集群架构](./architecture.md)

若要让第二个控制器拥有一个手动通知流，请向其发送一份未激活的草稿以供本地审核。目标控制器的管理员可自行决定是否激活它。[向另一个控制器发送流](./studio.md#peer-flow-review)

## 扩展控制器 {#components}

每个组件都会声明其版本、字段和输出端口。开发者可以在 `$OMNITRON_HOME/flow-components.json` 安装一个受限的 JSON 组件包（归属守护进程账户，且不赋予组或全局写入权限；最多包含 `64` 个组件），并在控制器启动时加载：

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

通过组合内置字段转换以及可选的最终决策来构建组件。生成的组件会出现在可视化编辑器以及负责人的 MCP 目录中，其指纹也会计入经审核的流修订版本。

例如，上方的 **Disk reserve** 组件会选择 `freeBytes`，并应用带有操作员自定义下限和恢复值的阈值逻辑。它在每个项目中都暴露相同的 **low** 和 **recovered** 端口。格式错误的组件包会生成诊断信息，同时内置组件仍保持可用。自定义宿主还可通过 `@omnitron-dev/omnitron/flows` 访问带版本的注册表。

通过 RPC，`OmnitronFlows` 暴露了用于将 Studio 提案转交给项目管理员的 `submitProposal({ project, threadId, proposalId })`、支持游标分页的 `list`，以及配合 `OmnitronAlerts` 同步按用户划分已读回执的 `markNotificationsRead`（在 `notifications` 上使用 `inboxFor`）。将控制器回滚到较早的封装发行版时，请先确保活动的流传输以及较新的日志记录与目标运行时兼容。[与 Studio 团队协作](./studio.md#team-room)

## 编程式流 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

使用 `@omnitron-dev/omnitron/flows` 无需启动守护进程即可离线校验、编译和预览流（流图最多支持 `maxFlowNodes` = `64` 个无环节点和 `128` 条边）：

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
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 校验结构、节点上限（`maxFlowNodes = 64`）、无环性以及各组件的字段模式 |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 一次性编译邻接索引，或运行单次预览并返回 `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 校验事件标识与标量数据边界（最多 32 个键、16 KiB），并检查保留的守护进程事件类型（`host.disk.sample`、`mesh.disk.sample`、`stack.started`、`stack.stopped`、`flow.source.unavailable`、`flow.source.resumed`） |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 注册自定义带版本组件（`name@version`）并检查可用的节点描述符（`FlowNodeDescriptor`） |
