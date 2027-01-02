---
id: "zh/omnitron/studio"
slug: "/zh/docs/omnitron/studio"
title: "Agent Studio 与自动化"
description: "使用主控模型创建团队、连接本地适配器、共享任务并在流程编辑器中审核实时自动化方案。"
locale: "zh"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio 与自动化 {#agent-studio-and-automation}

:::info{title="可用性"}
Omnitron 0.4.15 包含团队房间、本地订阅连接器、可视化流程编辑器以及可在创建前审核的项目启动模板。跨控制器 Agent 委派、原生移动端客户端和设备操作为后续设计目标。[发行说明](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` 入口暴露了 `openStudioMcp`，用于提供轮次作用域的本地工具端点。连接器负责提供调用函数和中止信号，房间及其委派轮次共同决定哪些请求获得授权。[API 索引](../reference/api-index.mdx)

## 团队协作 {#team-room}

在项目工作区中打开 **Agent Studio → New team**（新建团队），为房间命名。选择一个支持房间工具的主控（lead），并选择允许参与的其他提供商。设置最大成员数、委派次数上限和成本等级。在发送第一条消息之前，您可以先检查空团队的配置。

使用 `omnitron studio connect <project> --account <id> --provider <name>` 连接已安装的适配器。Studio 会为所选账号和工作区显示对应命令。在控制器上运行 `omnitron studio doctor` 可检查其可用性。Codex 以及受支持且已登录的 Claude Code 安装实例可作为房间主控；Antigravity 可通过其严格无头适配器完成任务指派；内置的 Kimi 检查会报告该安装实例是否可用，而在房间中运行 Kimi 需要针对该安装实例完成认证的连接器。

要连接自有推理服务，请在控制器上以管理员权限运行连接器。该连接器会调用 `OmnitronStudio.connectAdapter`，并以诸如 `example.org/research` 的名称为单个 Console 账号和项目通告其模型。当该连接器提供房间工具时，可将其选为主控；或在为其分配工作前，于 **Team limits → Allowed adapters**（团队限制 → 允许的适配器）中启用它。新连接器接入时，现有团队会保留其已批准的提供商列表。

| 您的需求 | 操作位置 | 可验证内容 |
| --- | --- | --- |
| 向单个成员提问 | 在 **Chat**（对话）中选择接收者 | 日志会标明发送者、接收者及提供商返回结果 |
| 在两个模型之间拆分任务 | **Members → Add member**（成员 → 添加成员），然后进入 **Tasks**（任务），或让主控进行委派 | 独立的任务指派、状态及返回结果 |
| 保留已达成的约束条件 | **Memory → Add note**（记忆 → 添加笔记） | 作者和修订版本，包括他人先行编辑该笔记时产生的冲突信息 |
| 将建议转化为自动化流程 | **Flows → Open in flow editor**（流程 → 在流程编辑器中打开） | 原始工作区、可编辑流程图、示例事件及拟议的投递目标 |

主控可以检查已连接的模型目录，并请求控制器征召符合条件的专家模型。模型选择遵循房间的提供商与价格限制。仅凭连接器通告的模型名称无法判断其成本或能力。当被指派的协作模型完成任务后，其结果会提供给主控，以便主控在原始提供商会话中进行汇总。

团队成员可以读取显式共享的轮次和笔记；本地订阅、提供商会话及操作员会话仍保持私密。要将方案移交给其他管理员，请在房间中选择 **Submit for administrator review**（提交管理员审核）并复制审核链接。该链接会在项目工作区中打开共享流程图，管理员可在启用前检查其参数与示例效果。[构建磁盘空间监控流程](./flows.md)

### 本地连接器 CLI、模型策略与自定义适配器 {#studio-cli-and-model-policy}

从控制器主机检查已安装的提供商 CLI 并连接本地订阅适配器：

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **并发与负载上限：** `--jobs` 接受 `1–8` 个并发轮次（默认为 `1` 个活跃轮次；每个连接器总计最多 `16` 个待处理轮次，包括运行中和排队中的轮次）。单条消息与附加文本片段的上限均为 `32 KiB`。被中断的轮次会提供明确的操作控件：**Stop turn**（停止轮次）、**Retry same request**（重试同一请求）和 **Withdraw request**（撤回请求）。
- **职责与模型选择策略：** 每次 Studio 任务指派都会声明一项职责——`analyst`（`general`/`reasoning`）、`engineer`（`code`）、`reviewer`（`reasoning`/`code`）或 `operator`（`general`/`reasoning`）。这些职责决定预期的交付物类型（`analysis`、`patch`、`review`、`runbook`），但绝不替代 Omnitron RBAC。`@omnitron-dev/omnitron/dto/services` 导出的共享浏览器安全辅助函数（`assertStudioAssignment`、`selectStudioModel`、`studioRoleRequirements`、`studioCatalogFromListing`、`createStudioProviderInput`、`studioUsageReport`）在自动选择时要求显式提供 `maxPrice` 或 `maxCostTier` 上限，在平局时按模型 ID 的码点顺序决定，将缺失的 token 或计费计数器保留为 `null`（绝不设为 `0`），并在重试时拒绝静默回退。
- **自定义提供商适配器：** 本地管理员进程通过 `UnixSocketTransport` 建立连接，在每个 Studio 工作区（按账号、项目和目录划分作用域）下以带命名空间的提供商 ID（例如 `example.org/research`）注册最多 `32` 个已连接提供商，并在 `OmnitronStudio` 上运行 `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` 循环，同时通过 `openStudioMcp` → `OmnitronStudio.teamTool` 提供轮次作用域工具。

## 体验 Agent Studio {#try-agent-studio}

1. 以操作员或管理员身份打开 **Workspace → Agent Studio**（工作区 → Agent Studio）。选择 Codex 或 Antigravity。在 **Connection details**（连接详情）下复制连接命令，并以拥有该订阅的操作系统用户在守护进程主机上运行该命令，保持该进程持续运行。
2. 在系统工作区中选择 **Plan a project**（规划项目）。描述工作内容及一项可观察的结果，例如：“记录一次本地检查的结果，以便我明天查看。”分析师（analyst）会追问缺失的细节，例如该检查是按需运行还是需要常驻服务。
3. 推荐方案就绪后，打开 **Review project starter**（审核项目启动模板）。表单会显示目标工作区路径、精确依赖项、命令、副作用及源文件。您可以修改任意选项；当方案变更时，服务端会派生出新的审核视图。
4. 管理员可以选择 **Create project**（创建项目）来写入并注册经过审核的文件。生成的 README 会提供安装与首次运行命令。同一表单也可直接在 **Projects**（项目）中使用。

对于已注册的现有项目，请选择其工作区并在其中发起会话。连接器会从已安装的提供商 CLI 中发现模型。您可以显式指定模型，也可以提供符合条件的策略，按任务和预算自动路由。每个完成的轮次都会记录提供商上报的 token 计数。私密的临时工作目录会将该会话与项目文件隔离开来。**Attach text**（附加文本）可将选中的文本添加到可编辑提示词中，提供商将通过订阅者的账号接收提交的文本。

[选择 Xec、Kysera 与服务](./projects.md#choose-a-project) 详细说明了每个启动模板具体运行的内容。

## 将流程发送给另一台控制器审核 {#peer-flow-review}

Omnitron 0.4.15 已包含此工作流。两台控制器都必须托管 **Flows**（流程），且发送方控制器必须已登记接收方并批准其 SSH 主机密钥。

该传输支持最高 64 KiB 的已保存流程图，其中包含 **Manual input**（手动输入）和 **Local notification**（本地通知）节点。传输会共享流程名称、节点、通知文本及连接关系；Studio 消息、记忆和提供商凭据则保留在源控制器上。对于私密的 Studio 方案，请先使用 **Submit for administrator review**（提交管理员审核），以便本地管理员打开已保存的修订版本。

1. **发送方管理员。** 在所属项目中打开已保存的流程，选择 **Share with a controller**（与控制器共享）。选择接收节点，审核流程图，然后选择 **Prepare public offer**（准备公开邀约）。通过你们既定的沟通渠道将公开邀约交给接收方管理员。
2. **接收方管理员。** 在同名项目中打开 **Flows**（流程），如果源端使用了技术栈（stack），则选择相同的技术栈。选择 **Receive a flow**（接收流程），粘贴邀约并与发送方核对传输 ID、源端注册信息及流程图摘要。选择 **Issue invitation**（签发邀请）并返回公开邀请。该邀请有效期为 10 分钟，在草稿到达前可通过 **Revoke invitation**（撤回邀请）取消。
3. **发送方管理员。** 粘贴邀请，核对接收方注册信息，然后选择 **Send reviewed graph**（发送已审核的流程图）。发送方会在已认证的 Netron 连接上验证签发该邀请的安装实例，然后再发送加密后的流程图。双方各自检查自身的项目注册信息。
4. **接收方管理员。** 使用原始邀约执行 **Check incoming transfer**（检查传入传输），然后点击 **Open received draft**（打开收到的草稿）。目标端会同时记录一份未激活草稿及其接收回执。在本地会话下预览流程图并单独批准启用。此后，每台控制器都可以独立编辑和运行各自的副本。

如果回复丢失，请重新打开原始已保存流程，选择同一节点，粘贴原始邀请并选择 **Check receipt**（检查回执）。一旦传输被接受，即使经历重启、邀请过期或后续编辑，该传输仍会返回其首个目标草稿 ID 和修订版本号。如果投递仍未确认，请保留原始邀请以便下次检查。已撤回或已过期的未使用邀请则需要重新生成邀约。

## 工作流与当前限制 {#the-everyday-experience}

| 工作流 | 0.4.15 已提供 | 仍待实现 |
| --- | --- | --- |
| 启动项目 | 讨论需求、检查启动模板的文件与依赖项，并在 Projects（项目）中批准创建 | 在隔离检出目录中由 Agent 执行编辑并独立验收 |
| 修改现有项目 | 打开其 Studio 房间、附加选中文本、指派审核人并记录结果 | 将 Agent 提议的补丁直接应用到工作树 |
| 自动化运维操作 | 绘制流程图、预览示例、审核修订版本并跟踪投递回执 | 在同一编辑器中直接编辑并启用另一台控制器的流程图 |
| 观测网格节点 | 选择已登记节点与挂载点、观测可用空间并在重连后检查数据缺口 | 重放监控控制器从未收到的采样数据 |
| 通过手机办公 | 使用响应式 Console 跟踪任务并审核方案 | 原生移动端客户端及经授权的设备操作 |

## 基础能力与遗留工作 {#implementation-baseline}

本文于 2026 年 11 月 16 日对照 [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
与 [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
进行了审查。下表描述了该历史实现。上文的演练则描述了随后发布的团队房间（team rooms）、轮次作用域 MCP（turn-scoped MCP）与持久化流程收件箱（persistent flow inbox）。

| 现有实现 | 可复用能力 | 本设计可交付前的差距 |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) 与 Xec Pipeline | 图校验、执行、取消、修订版本检查与运行记录 | 仅支持手动触发；重启会将未完成的工作标记为中断；尚非持久化的通用工作流引擎 |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | 数据传递、依赖排序与受控命令作用域 | 任务状态保存在内存中；JavaScript 回调无法自动重放 |
| Omnitron 发布与备份操作 | 作用域计划、制品标识、选定操作日志与对账 | 对于任意外部副作用尚无通用的精确一次（exactly-once）契约 |
| Netron、Titan 与 Access | 通信、生命周期、主体与策略原语 | 每个工具边界处运行作用域的 Agent 委托与强制执行 |
| [MCP 桥接](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | 现有的本地操作员工具 | 作为受限 Agent 代理使用前，需要对其协议生命周期、校验、取消和有界并发能力进行验证 |
| Prism 与 Lumen | 共享 UI、交互式文档、本地搜索与静态发布 | 原生移动端渲染器以及针对更多工作流操作的可视化编排 |

该修订版本中的 MCP 桥接对外宣告固定的旧版协议与版本，自行发送初始化通知并忽略取消通知。现有的本地操作员访问权限绝不能被表示为沙箱化的 Agent 身份。[Agent 安全设计](./agents.md) 依然是委托与隔离方面的权威规范；本文档在此基础上补充创建、联邦（federation）与工作流语义，而不另行定义第二套权限系统。

## 协同与自动化参考系统 {#reference-systems}

| 参考系统 | 有价值的设计输入 | Omnitron 决策 |
| --- | --- | --- |
| [T3 Code 架构](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | 服务端拥有的工作区、共享客户端状态、事务性意图与副作用处理 | 保留这些边界；使用 Netron/Titan 及现有操作模型 |
| [T3 连接运行时](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | 每个环境一个连接生命周期；将传输健康度与数据新鲜度分离 | 将共享同步逻辑放在 Netron 客户端层，而非各个视图中 |
| [Impeccable](https://impeccable.style/docs/) | 产品上下文、设计系统上下文、聚焦评审与确定性设计检查 | 内置版本化质量指南与独立检查；主观评审仍保留明确标注的判断标识 |
| [Claude Code 团队](https://code.claude.com/docs/en/agent-teams) | 单一主导者（lead）、具名协作成员、任务列表与定向消息 | 每个房间成员可使用不同的本地适配器与提供商会话 |
| [OpenAI Agent 编排](https://openai.github.io/openai-agents-python/multi_agent/) | 管理者可在专家成员工作期间继续承担职责 | 将同一指派组的结果汇总为面向同一主导者的一次后续跟进 |
| [AutoGen 选择器团队](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) 与 [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | 角色选择与显式终止 | 将参与权限绑定至已验证的目录，并针对每次操作员请求限制子任务边界 |
| [Node-RED 概念](https://nodered.org/docs/user-guide/concepts) | 消息驱动的流程、可复用的子流程与易于理解的组合方式 | 采用类型化端口以及显式的持久化、背压与副作用策略 |
| [n8n 队列模式](https://docs.n8n.io/hosting/scaling/queue-mode/) | 分离入口接入、排队任务与工作节点 | 采用有界项目队列与显式准入控制；执行仍保留在 Xec 中 |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | 显式的 Agent 步骤、流程状态与人工决策 | Agent 步骤与其他入口使用相同的任务契约和验证器 |
| [Temporal 执行](https://docs.temporal.io/workflow-execution) 与 [Restate 动作](https://docs.restate.dev/foundations/actions) | 持久化状态转换与已记录的外部结果 | 采纳显式的持久化语义，而不暗中引入另一套执行服务 |

T3 Code 拥有完整的 [Expo/React Native 移动客户端](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
与 [Electron 桌面外壳](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)。
其[产品分析](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
和[服务器账号文件系统边界](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
并非本设计所采用的默认方案。Omnitron 的 Agent 工作区必须与控制器账号及其他项目相隔离。本设计不依赖任何第三方分析服务。

以上均为参考研究对象，而非选定用于直接复制的依赖项。T3 Code 采用 [MIT 许可证](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE)。
Impeccable 的 [Apache-2.0 许可证](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
及声明条款适用于其被复用的材料。[n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
与 [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) 拥有因组件而异的许可边界。任何代码复用都必须经过逐文件的许可证审查并保留相应声明。

## 单一执行路径 {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| 层级 | 单一职责 |
| --- | --- |
| Netron | 类型化传输、经过认证的请求、订阅与背压；外部协议在边缘层进行适配 |
| Titan 与 Access | 服务生命周期、主体传播与共享策略评估 |
| Xec Core/Ops | 执行作用域、取消、目标节点、图校验以及可复用的工作流执行原语 |
| Omnitron | 项目、放置（placement）、任务准入、持久化编排、操作回执与特定领域对账 |
| Prism | 一致的工作台控件、图编辑、评审界面、无障碍支持与共享设计令牌（design tokens） |
| Lumen | 版本化的人类与 Agent 文档、示例及工程指南 |
| Kysera/Titan Database | 事务性仓储与模式演进；不引入临时性的第二持久化层 |

将确定性的图操作与可移植的任务语义保留在 Xec 中。Omnitron 为该引擎提供持久化、主体与资源适配器。切勿为画布实现一套重试调度器、为 Agent 实现第二套、再为 CLI 实现第三套。也切勿将任意 Xec 脚本解释为可安全重放的工作流：它本质上是一个带有声明式副作用的显式活动。

## 任务、运行、尝试与副作用 {#task-run-attempt-and-effect}

**任务（task）**拥有预期结果与验收契约。**运行（run）**固定绑定一个计划、源码快照、策略与预算。**尝试（attempt）**是某一步骤的单次执行。**副作用（effect）**跨多次重试唯一标识一项预期的外部变更。提供商会话附加于某次运行之上，它本身并非权威的运行状态。

在同一个事务中持久化命令去重记录、预期修订版本检查、状态转换与发件箱意图（outbox intent）。工作节点在租约（lease）与隔离代次（fencing generation）的约束下认领发件箱条目。具有相同执行者作用域和载荷摘要的重复命令将返回其原始回执；相同 ID 但载荷不同的命令则会被拒绝。绝不要在该事务内部执行外部 I/O。

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

请求取消并不等于取消完成。补偿（compensation）是一项经过授权的新操作，拥有其自身的结果，不会抹除原有历史记录。恢复源码无法回滚一封已发送的邮件、一笔付款或一次数据库迁移。恢复流程在重试未确认的副作用之前，必须先检查接收方的回执。若缺乏幂等性或对账支持，应暂停等待决策，而非承诺精确一次执行。

## 持久化记录与协议边界 {#durable-records}

以下为拟议的语义记录，目前尚未作为 SDK 类型导出。运行时模式（schema）只需定义一次，并由此派生出 TypeScript DTO、CLI 表单、Console 表单以及外部协议适配器。

| 记录 | 必需的身份与绑定信息 |
| --- | --- |
| 任务契约（Task contract） | 任务 ID、责任主体、需求修订版本、验收修订版本、工作区与数据策略 |
| 运行计划（Run plan） | 运行 ID、任务修订版本、源码/制品摘要、类型化步骤、目标、策略修订版本与预算预留 |
| 授权（Grant） | 签发者、主体、受众、父级委托、允许的操作/资源、过期时间与吊销代次 |
| 决策（Decision） | 计划摘要、执行者、决策结论、过期时间、一次性随机数（nonce）与所需的职责分离要求 |
| 副作用意图（Effect intent） | 运行/步骤/尝试 ID、稳定副作用 ID、接收方、输入摘要与重放类别 |
| 回执（Receipt） | 副作用 ID、接收方身份、权威代次、观测结果与证据引用 |
| 事件（Event） | 流 ID、有序序号、模式版本、因果/关联 ID 与有界载荷引用 |
| 证据（Evidence） | 准则 ID、验证器身份/版本、制品/环境摘要、结果、完整性与保留的制品引用 |

回执所能证明的范围不会超出接收方实际观测到的内容。应针对已接受（accepted）、已启动（started）、已成功（succeeded）、已失败（failed）、已取消（cancelled）以及未确认（unconfirmed）使用相互独立的结果状态。绝不要将超时或回复丢失归并为“失败且无副作用”。序列化整数、时间单位以及缺失/未知字段均应具备显式模式定义。在保留结构化错误和有界诊断信息的同时，绝不向客户端发送密钥等机密信息。

初始协议需要包含检查（inspect）、校验（validate）、准备（prepare）、准入（admit）、观测（observe）、取消（cancel）、对账（reconcile）和补偿（compensate）操作。只读方法不会启动实际工作。prepare 返回确切的副作用及未解决的前置要求。admit 原子性地将经审查的摘要与当前相关修订版本进行比对。reconcile 查询现有操作，而不会暗中创建另一次运行。

通过现有的数据库抽象层持久化任务/运行状态、决策、命令回执与待处理副作用。资源租约与唯一性约束用于保护并发准入。避免将大型日志、媒体和制品存入热状态行中；应存储带有保留策略和访问元数据的受控引用。预算预留在整个任务树范围内以事务方式进行，并在确认完成时按实际结算返还，而非依赖 Agent 的估算。为恢复与诊断预留专用容量，防止过载的工作节点阻塞自身的取消操作。

订阅从每个流各自的序号处恢复，并配有有界缓冲区。当历史记录已被压缩时，应返回显式的快照边界；客户端绝不能将不完整的重放合并到更新的投影状态中。数据库备份、恢复及历史压缩必须在所声明的保留期限内保留有效授权、未决副作用以及命令去重记录。

## 可视化程序与源码是同一产物 {#visual-programs-and-source}

为可移植的工作流子集使用单一的、经过版本化且通过模式（schema）校验的中间表示。它包含稳定的节点 ID、强类型的输入/输出端口、依赖边、效应类别（effect class）、目标引用、超时时间、重试与补偿策略、产物版本以及有界资源需求。画布坐标属于展示元数据，不具备可执行语义。

该子集生成的 TypeScript 声明与可视化编辑器必须能够通过同一套中间表示进行无损语义的双向往返转换。任意 TypeScript 代码仍作为具有显式输入和输出的固定代码活动（pinned code activity）保留，而不会被静默反编译为可编辑的图。不受支持的构造会如实标识，绝不会进行近似转换。

初始节点类型包括：输入（input）、强类型转换（typed transform）、分支（branch）、有界并行映射（bounded parallel map）、Xec 任务、Netron 操作、智能体任务（agent task）、验证（verification）、人工决策（human decision）、定时器（timer）和输出（output）。循环必须设置迭代次数或时间预算。汇聚（join）语义明确区分全部完成、首个成功以及法定数量（quorum）结果。失败边和取消边均为显式定义。密钥使用由服务端解析的引用，绝不使用画布文本字段存储。

流程修订版一经准入即不可变，编辑会创建新的修订版。正在活跃运行中的实例保留其锁定的定义。对等待中运行的升级或迁移属于需要审核的操作，且必须经过状态模式兼容性检查。未来的 cron、webhook 和事件触发器在发布前必须具备持久化游标、去重、失火（misfire）策略、时区/夏令时（DST）行为以及过载处理机制。

编辑器提供与画布等价且支持键盘无障碍访问的步骤列表、强类型连接错误提示、撤销/重做、可读差异对比以及逐步骤证据。大型图会按需加载详情。移动端初期专注于查看和控制运行；不会强行在小屏幕上复刻桌面端画布。

[自动化运行时设计](./workflow-runtime.md) 为这套共享表示规范了数据与控制语义、连接器契约、调度、调试以及对比验收场景。

## 智能体联邦遵循人类权限 {#agent-federation}

每个任务都有一名负责的自然人或受明确管理的服务主体。智能体只能在可委托的授权范围内创建子任务。子任务所获得的权限是当前父任务权限、项目策略、允许的目标端、运行作用域、有效期和剩余预算的交集。委托不能提升权限、重置预算或隐藏谱系。

每个信任域各自校验其准入资格。签名消息绑定发送方、接收方、任务/运行 ID、载荷摘要、随机数（nonce）和有效期。远程节点的能力通告仅用于描述兼容性，而非访问授权。已注册节点会固定身份并维护重放保护。撤销与网络分区下的行为具有明确规范：新的变更请求需要当前有效的权限；已准入的效应（effect）则需要有界遏制（bounded containment）。

并发控制按工作区、栈或其他受影响资源划分。相互独立的项目可并发推进。两个智能体不能同时提升（promote）同一项目的冲突修订版。锁的获取顺序必须保持一致，并在提交时使用比较并交换（compare-and-set）；队列竞争情况必须可见。挂起的项目不得持有集群全局范围的发布锁。

MCP 用于暴露工具，[ACP](https://agentclientprotocol.com/get-started/introduction) 用于适配编程智能体，而 [A2A](https://a2a-protocol.org/latest/specification/) 可提供外部任务互操作能力。这些协议均终结于具备策略感知能力的适配器。内部通信仍使用 Netron。提供商令牌、传输会话和 Omnitron 能力属于彼此独立的凭证，任何一种都不得透传并替代另一种使用。

## 隐私保护贯穿每条边界 {#privacy-on-each-edge}

源码、日志、截图、模型上下文和生成的产物均携带所有者、密级分类以及允许的目标端信息。相同的策略适用于模型调用、智能体委托、产物上传、预览以及技术支持导出。派生摘要会继承原始数据的限制条件，除非经过授权的脱敏/解密操作确立了新的允许形式。

本地模型与私有托管推理是一等目标。云端模型是一种明确的外发（egress）选择，必须展示提供商、端点及内容范围。本地模型失败时绝不会静默将其任务导出到云端提供商。即便推理在本地执行，模型输出仍被视为不可信。

智能体工作节点只获得受限作用域的工作区和经代理的工具，而不能访问守护进程的 Unix 套接字、Docker 套接字、宿主机主目录或继承的凭证存储。以控制器账号身份提供无限制的 Shell 访问会架空逻辑上的项目权限。必须在实际的工作节点环境中禁止宿主机挂载和未声明的外发流量，并对符号链接、子进程及网络逃逸路径进行测试。操作系统与容器隔离支持情况必须按平台分别报告。

## Web、桌面端与移动端 {#clients-and-devices}

共享协议模式、同步机制、归一化领域状态、命令 ID 以及错误语义。为每个环境分配唯一的连接所有者，并配备有界重试和重放/快照恢复能力。客户端分别展示连接健康状况与数据新鲜度。切换环境时绝不会静默回退到其他节点。

Web 端和桌面端使用 Prism/MUI。原生移动端渲染器必须共享 Prism 的设计令牌与交互契约，同时使用平台原生控件；MUI 的 DOM 组件并非 React Native 组件。在创建独立渲染器之前应先抽离共享行为。评估桌面外壳时应依据实测的启动速度、内存占用、更新机制及沙箱要求，而非出于品牌外观因素去选型。

服务端运行在客户端关闭或休眠后仍会继续。离线客户端可以读取带有标识的缓存状态并编辑草稿。破坏性命令不会被静默排队等待后续执行。通过手机发起的审批会在服务端重新校验精确的计划摘要、目标修订版、调用方权限以及有效期。

通知仅包含不透明的事件引用，绝不包含源码或密钥。通过 APNs/FCM 进行原生推送会引入平台服务依赖及元数据暴露；因此应将其设为可选项并明确说明该边界。私有部署可以使用前台订阅或显式配置的私有通知路由。

**管理移动设备**与**使用移动端客户端**是截然不同的两回事。设备注册流程和设备能力清单定义了允许执行的操作。必须尊重操作系统权限与用户授权；iOS、Android、桌面端与托管设备 API 所提供的控制能力并不一致。不被支持的设备操作应保持不可用状态。

## 通过复用证据实现提速 {#speed-through-evidence-reuse}

验证资格证据仅在其所测试的精确产物、依赖闭包、验证器版本及相关执行环境完全一致时才可复用。将这些标识信息随结果一并存储，并仅使受影响的依赖子图失效。可变工作树绝不能与已封装的产物混同互换。对当前目标权限、所选发布版本及不可逆效应的检查在准入阶段仍须保持实时有效。

一次构建；传输内容寻址产物；复用经验证的已安装闭包；避免重复扫描和依赖拷贝。根据实际数据变更与所需恢复点来规划备份工作。保留其新鲜度与一致性策略；切勿为满足延迟目标而关闭备份。在发生任何服务中断之前先完成候选版本的暂存（stage）。

拟定的基准测试配置画像：1 个本地控制器、10 个独立项目、100 个等待中的运行、10 个活跃工作节点、10,000 条保留的操作记录、本地 SSD，以及分别测量的 LAN/WAN 路径。以下为初始目标，而非当前承诺指标：

| 测量项 | 验收目标 |
| --- | --- |
| 本地缓存的 `--help` / `--version` | p95 低于 100 ms；不触发控制器或包树扫描 |
| 准入已准备好的本地操作 | p95 低于 250 ms（不含明确要求的人工输入耗时） |
| UI 对本地输入的响应 | p95 低于 100 ms；流处理不得阻塞交互 |
| LAN 上重连并建立新鲜度 | p95 低于 2 s，且快照大小有界 |
| 独立项目间干扰 | 阻塞的运行不会对无关准入引入全局串行化 |
| 合格的小型发布（从已安装候选版本到节点验收） | 目标 1–5 分钟，并分别统计备份、传输与重启耗时 |

必须如实报告冷启动与热启动测量结果、载荷大小、硬件规格、失败及超时情况。不得剔除失败的运行或将前置工作移出计时路径来制造性能提升的假象。

## 故障与兼容性规则 {#failure-and-compatibility}

| 场景 | 规定行为 |
| --- | --- |
| 工作节点在认领前失联 | 其他符合条件的工作节点可认领该未变更的意图 |
| 工作节点在派发后失联 | 隔离（fence）其租约；在重新派发前先核对稳定的效应 ID |
| 控制器无法提交准入 | 不得从该未提交请求启动任何效应 |
| 工作期间数据库不可用 | 不准入新的变更；保留已观测到的结果以便对账，不得伪造成功状态 |
| 节点发生网络分区 | 对已准入的工作进行有界限制；在未隔离原接收方的情况下，不得将同一非幂等效应转移到其他节点 |
| 客户端或模型断开连接 | 服务端托管的工作及其预算按策略继续执行；传输层重连不会创建新任务 |
| 两个修订版竞争同一工作区 | 对其中一个修订版执行比较并交换；另一个收到冲突提示及新的审核要求 |
| 运行时或模式发生变化 | 激活前检查受支持的契约与迁移；保留兼容的恢复产物 |
| 运行期间预言机（oracle）发生变化 | 保留锁定的运行标准；新的验收策略需要显式发起新的评估 |
| 回调无法安全恢复 | 将其效应标记为未确认或已中断，并执行其声明的对账流程；不得重放任意代码 |

故障注入门禁必须覆盖持久化意图、派发、外部效应以及回执提交之间的每一道边界。必须在真实的接收方和工作节点上运行这些测试，包含延迟/乱序响应与重复消息场景。跨项目隔离、取消、撤销及预算测试也必须在并发条件下执行。仅在 mock 环境中通过测试是不够的。

## 实施顺序与发布门禁 {#implementation-order}

1. **共享操作基础：** 完成 MCP 生命周期与受限身份的资质验证，集中管理模式与回执，新增持久化效应对账与作用域调度。故障注入测试必须先于智能体写权限上线。
2. **项目工作室：** 支持现有项目检查与一个新建项目模板；本地/私有模型适配器；隔离编辑、预览与独立验收。以[验证框架](./agent-harness.md)作为执行契约。
3. **可视化自动化：** 通过 Prism 暴露同一套可移植 Xec 图；CLI 与画布生成完全一致的规范修订版和执行结果。
4. **联邦：** 在独立 Omnitron 节点之间增加接收方准入、预算预留、撤销和重连测试。不允许存在无限制的远程智能体。
5. **客户端：** 优先实现共享的 Web/桌面端状态，随后推进原生移动端巡检、决策与通知；设备控制按经验证的能力逐项交付。

每个阶段都应交付包含诊断和恢复能力的完整垂直路径。切勿发布未完成的按钮，或用纯客户端校验来掩盖缺失的服务端契约。在开发上述能力期间，现有应用操作保持可用。

## 有待验证的理念，而非交付的口号 {#ideas-to-prove}

- **按后果审查：**在拟议变更之前，展示受影响的资源、数据去向、停机时间及不可逆影响；在执行之后，将该模型与实际操作回执进行比对。
- **选择性重新验证：**维护从需求到产物和证据的依赖图，使发生变更的不变量能够精确地使依赖于它的证明失效。通过刻意遗漏依赖边来测试失效判定器。
- **内容私密的可移植证据：**其他节点无需接收原始源码或日志，即可验证产物标识与验收来源。对证据主体的访问需要单独授权；签名仅证明来源，而不能证明恶意验证者所作声明的真实性。
- **边界内赢得的自治：**多次成功评估后，系统可以推荐范围更窄、预先批准的操作手册。但它绝不会自行授予新权限、更改判定基准或增加预算。

这些都是将成熟技术加以组合的建议方案。它们的价值必须与更简单的实现进行对比衡量，而不应假定其具备新颖性或普遍优越性。
