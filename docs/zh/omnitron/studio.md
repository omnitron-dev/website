---
id: "zh/omnitron/studio"
slug: "/zh/docs/omnitron/studio"
title: "Agent Studio 与自动化"
description: "使用主导模型创建团队、连接本地适配器、共享工作内容，并在流编辑器中审核实时自动化提案。"
locale: "zh"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio 与自动化 {#agent-studio-and-automation}

:::info{title="可用性"}
Omnitron 0.4.15 包含团队协作室、本地订阅连接器、可视化流编辑器，以及可在创建前审核的项目启动模板。跨控制器智能体委派、原生移动客户端和设备操作目前为设计目标。[发行说明](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` 入口点公开了 `openStudioMcp`，用于提供回合作用域的本地工具端点。连接器负责提供调用函数和中止信号，协作室及其委派的回合则决定哪些请求已获授权。[API 索引](../reference/api-index.mdx)

## 团队协作 {#team-room}

在项目工作区中打开 **Agent Studio → 新建团队**。为协作室命名，选择一个支持协作室工具的主导模型，并选择允许参与的其他提供商。设置最大成员数、委派次数和成本等级。在发送第一条消息之前，您可以先检查空团队的配置。

使用 `omnitron studio connect <project> --account <id> --provider <name>` 连接已安装的适配器。Studio 会显示所选账户和工作区对应的命令。在控制器上运行 `omnitron studio doctor` 可检查其可用性。Codex 和受支持的已登录 Claude Code 安装可作为协作室的主导模型。Antigravity 可使用其严格无头适配器完成分配的任务。内置的 Kimi 检查会报告相应安装是否可用；在协作室中运行 Kimi 需要具备该安装资质的连接器。

要连接您自己的推理服务，请在控制器上以其管理员权限运行连接器。该连接器会调用 `OmnitronStudio.connectAdapter`，并以诸如 `example.org/research` 的名称为单个 Console 账户和项目通告其模型。当它提供协作室工具时，可将其选为主导模型；否则在向其分配工作前，需先在 **团队限制 → 允许的适配器** 下启用它。当有新连接器接入时，现有团队仍保留其已批准的提供商。

| 您希望 | 操作位置 | 可验证内容 |
| --- | --- | --- |
| 向单个成员发送问题 | 在 **对话** 中选择接收者 | 日志会记录发送者、接收者及提供商结果 |
| 在两个模型之间分配工作 | **成员 → 添加成员**，然后进入 **任务**，或要求主导模型进行委派 | 独立的任务分配、状态及返回结果 |
| 保留已达成一致的约束 | **记忆 → 添加笔记** | 作者和修订版本，若有人率先编辑该笔记则会显示冲突 |
| 将建议转化为自动化流程 | **工作流 → 在流编辑器中打开** | 原始工作区、可编辑的图、示例事件及拟议的投递目标 |

主导模型可以查看已连接的模型目录，并请求控制器征召符合资质的专家模型。模型选择遵守协作室的提供商和价格限制。仅凭连接器通告的模型名称无法获知其成本或能力。当受派的执行者完成任务后，其结果将提供给主导模型，以便在其原始提供商会话中进行汇总。

团队成员可以读取显式共享的回合与笔记。本地订阅、提供商会话及操作员会话仍保持私密。若要将提案转交其他管理员，请在协作室中选择 **提交以供管理员审核** 并复制审核链接。该链接会在项目工作区中打开共享的图。管理员可以在激活前检查其参数和示例效果。[构建磁盘空间工作流](./flows.md)

### 本地连接器 CLI、模型策略与自定义适配器 {#studio-cli-and-model-policy}

检查已安装的提供商 CLI，并从控制器主机连接本地订阅适配器：

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **并发与载荷限制：**`--jobs` 接受 `1–8` 个并发回合（默认 `1` 个活跃、`16` 个排队）。单条消息和附加文本片段的上限为 `32 KiB`。中断的回合会公开明确的控制操作：**停止回合**、**重试相同请求** 和 **撤回请求**。
- **职责与模型选择策略：**每项 Studio 任务都会声明一种职责——`analyst`（`general`/`reasoning`）、`engineer`（`code`）、`reviewer`（`reasoning`/`code`）或 `operator`（`general`/`reasoning`）。这些职责决定了预期交付物（`analysis`、`patch`、`review`、`runbook`），且绝不替代 Omnitron RBAC。共享的浏览器安全辅助函数（`assertStudioAssignment`、`selectStudioModel`、`studioRoleRequirements`、`studioCatalogFromListing`、`createStudioProviderInput`、`studioUsageReport`）在进行自动选择时要求显式指定 `maxPrice` 或 `maxCostTier` 上限，在得分相同时按模型 ID 的码点顺序决出先后，将缺失的 token 或费用计数器保留为 `null`（绝不设为 `0`），并拒绝在重试时静默回退。
- **自定义提供商适配器：**本地管理员进程通过 `UnixSocketTransport` 建立连接，在带命名空间的提供商 ID（例如 `example.org/research`）下为每个账户通告最多 `32` 个目录，并在 `OmnitronStudio` 上运行 `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` 循环，同时通过 `openStudioMcp` → `OmnitronStudio.teamTool` 提供回合作用域的工具。

## 试用 Agent Studio {#try-agent-studio}

1. 以操作员或管理员身份打开 **工作区 → Agent Studio**。选择 Codex 或 Antigravity。在 **连接详情** 下复制连接命令，并以拥有该订阅的操作系统用户身份在守护进程主机上运行该命令。保持该进程持续运行。
2. 在系统工作区中选择 **规划项目**。描述工作内容以及您希望观察到的一项结果，例如“记录一次本地检查的结果，以便我明天查看”。分析模型会询问缺失的细节，例如该检查是按需运行还是需要常驻服务。
3. 建议就绪后，打开 **审核项目启动模板**。该表单会显示工作区目标路径、确切依赖项、命令、效果和源文件。您可以更改任何选项。当规划变更时，服务器会重新生成一份新的审核方案。
4. 管理员可以选择 **创建项目** 以写入并注册已审核的文件。生成的 README 会提供安装和首次运行命令。在 **项目** 中也可以直接使用相同的表单。

对于已注册的现有项目，请选择其工作区并在其中开启会话。连接器会从已安装的提供商 CLI 中发现模型。您可以显式指定模型，或提供符合条件的策略以便按任务和预算进行自动路由。每个已完成的回合都会记录提供商上报的 token 数量。私密的临时工作目录会将会话与项目文件隔离开来。**附加文本** 会将选定文本添加到可编辑的提示词中。提供商通过订阅者的账户接收提交的文本。

[选择 Xec、Kysera 与服务](./projects.md#choose-a-project) 详细说明了每个启动模板具体运行的内容。

## 将工作流发送到另一台控制器进行审核 {#peer-flow-review}

Omnitron 0.4.15 已包含此工作流。两台控制器都必须托管 **工作流**，且发送方控制器必须已纳管接收方并批准其 SSH 主机密钥。

该传输支持最大 64 KiB、包含 **手动输入** 和 **本地通知** 节点的已保存图。它会共享工作流名称、节点、通知文本和连接关系。Studio 消息、记忆与提供商凭据则保留在源控制器上。对于私密的 Studio 提案，请先使用 **提交以供管理员审核**，以便本地管理员打开已保存的修订版本。

1. **发送方管理员。** 在所属项目中打开已保存的工作流，然后选择 **与控制器共享**。选择接收节点并检查图，接着选择 **准备公开邀约**。通过既定渠道将公开邀约发送给接收方管理员。
2. **接收方管理员。** 在同名项目中打开 **工作流**；如果源端使用了堆栈，则选择相同的堆栈。选择 **接收工作流**，粘贴邀约，并与发送方核对传输 ID、源注册信息及图摘要。选择 **签发邀请** 并返回公开邀请。该邀请有效期为十分钟，在草稿到达之前可通过 **撤回邀请** 将其撤销。
3. **发送方管理员。** 粘贴邀请，核实接收方注册信息，然后选择 **发送已审核的图**。发送方会在已认证的 Netron 连接上验证签发邀请的安装实例，然后再发送加密后的图。双方各自检查自身的项目注册信息。
4. **接收方管理员。** 使用原始邀约执行 **检查传入传输**，然后选择 **打开收到的草稿**。目标端会同时记录一个未激活的草稿及其回执。预览该图并在本地会话下单独批准激活。此后每台控制器都可以独立编辑和运行各自的副本。

如果回复丢失，请重新打开原始已保存的工作流，选择同一节点，粘贴原始邀请并选择 **检查回执**。一旦被接受，即使经历重启、邀请过期和后续编辑，该传输仍会返回其首个目标草稿 ID 和修订版本。如果投递仍未确认，请保留原始邀请以便下次检查。已撤回或已过期且未使用的邀请则需要重新创建邀约。

## 工作流及其当前限制 {#the-everyday-experience}

| 工作流 | 0.4.15 中已可用 | 仍待实现的功能 |
| --- | --- | --- |
| 启动项目 | 讨论需求、检查启动模板的文件和依赖项，并在“项目”中批准创建 | 在独立检出目录中进行智能体编辑并单独验收 |
| 更改现有项目 | 打开项目的 Studio 协作室、附加选定文本、指派审核者并记录结果 | 将智能体提议的补丁直接应用到工作树 |
| 自动化运维操作 | 绘制流图、预览示例、审核修订版本并跟踪投递回执 | 在同一编辑器中编辑并激活另一台控制器的图 |
| 观测网格节点 | 选择已纳管的节点和挂载点、观测可用空间并在重连后检查数据缺口 | 重放监控控制器从未收到的样本 |
| 手机端办公 | 使用响应式 Console 跟踪任务并审核提案 | 原生移动客户端及经授权的设备操作 |

## 基础能力与待完成工作 {#implementation-baseline}

基于 2026 年 11 月 16 日对 [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
和 [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
的评审。下表描述了该历史版本实现；上文的流程演练则描述了随后发布的团队房间、轮次作用域 MCP 以及持久化流收件箱。

| 现有实现 | 可复用能力 | 该设计交付前尚存的缺口 |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) 与 Xec Pipeline | 图校验、执行、取消、修订检查以及运行记录 | 仅支持手动触发；重启会将未完成工作标记为已中断；并非通用的持久化任意工作流引擎 |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | 数据传递、依赖排序以及所属命令作用域 | 任务状态保存在内存中；JavaScript 回调无法自动重放 |
| Omnitron 发布与备份操作 | 限定作用域的计划、制品标识、部分操作日志以及状态对账 | 尚无针对任意外部效应的通用精确一次（exactly-once）契约 |
| Netron、Titan 与 Access | 通信、生命周期、主体（principal）与策略原语 | 尚缺运行作用域的智能体委托机制及在每个工具边界上的策略强制执行 |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | 现有的本地操作员工具 | 在作为受限智能体代理使用前，其协议生命周期、校验、取消及有界并发能力尚需验证合格 |
| Prism 与 Lumen | 共享 UI、交互式文档、本地搜索与静态发布 | 尚缺原生移动端渲染器及针对更多工作流操作的可视化编排能力 |

该修订版本下的 MCP bridge 仅通告固定的旧版协议与版本，会自行发送初始化通知并忽略取消通知。绝不能将现有的本地操作员访问权限当作沙箱化智能体身份来处理。[智能体安全设计](./agents.md) 仍是委托与隔离机制的权威规范；本文档在此基础上补充创建、联邦与工作流语义，而不会另行定义第二套权限系统。

## 协同与自动化参考系统 {#reference-systems}

| 参考系统 | 可借鉴的设计思路 | Omnitron 的架构决策 |
| --- | --- | --- |
| [T3 Code 架构](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | 服务端托管工作区、共享客户端状态、事务性意图与效应处理 | 保留这些边界；底层采用 Netron/Titan 及现有操作模型 |
| [T3 连接运行时](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | 每个环境维护单一连接生命周期；将传输健康度与数据新鲜度解耦 | 将共享同步逻辑放在 Netron 客户端层，而非各个独立视图中 |
| [Impeccable](https://impeccable.style/docs/) | 产品上下文、设计系统上下文、聚焦式评审与确定性设计检查 | 内置版本化质量指南并配合独立检查；主观评审意见仍明确标注为客观判断之外的独立判断 |
| [Claude Code 团队](https://code.claude.com/docs/en/agent-teams) | 单一主导者（lead）、具名协作成员（teammate）、任务列表与定向消息 | 房间中的每位成员均可使用不同的本地适配器与模型提供商对话 |
| [OpenAI 智能体编排](https://openai.github.io/openai-agents-python/multi_agent/) | 管理者（manager）可在专员（specialist）执行工作时保留总体职责 | 将同一分派组（assignment group）的结果汇总为面向同一主导者的单次后续跟进 |
| [AutoGen 选择器团队](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) 与 [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | 角色选择与显式终止条件 | 将成员参与范围绑定至经过验证的目录，并按操作员请求限制子任务规模 |
| [Node-RED 核心概念](https://nodered.org/docs/user-guide/concepts) | 消息驱动流、可复用子流与易于理解的组合方式 | 采用类型化端口以及显式的持久化、背压与效应策略 |
| [n8n 队列模式](https://docs.n8n.io/hosting/scaling/queue-mode/) | 入口、排队任务与工作节点（worker）相分离 | 采用有界项目队列与显式准入控制；实际执行仍保留在 Xec 中 |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | 显式智能体步骤、流状态与人工决策 | 智能体步骤与其他入口共用同一套任务契约与校验器 |
| [Temporal 执行模型](https://docs.temporal.io/workflow-execution) 与 [Restate 动作模型](https://docs.restate.dev/foundations/actions) | 持久化状态流转与已记录的外部结果 | 采纳显式的持久化语义，但不私自引入另一套独立执行服务 |

T3 Code 提供了真实的 [Expo/React Native 移动端客户端](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)与 [Electron 桌面外壳](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)。不过，本方案并不采用其[产品分析](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)和[服务端账户文件系统边界](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)作为默认设计。Omnitron 的智能体工作区必须与控制端账户及其他项目保持隔离，且本设计不依赖任何第三方分析服务。

上述系统仅作为参考研究对象，而非待直接复制的依赖项。T3 Code 采用 [MIT 许可证](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE)；对 Impeccable 材料的任何复用须遵守其 [Apache-2.0 许可证](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)及声明要求；[n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md) 与 [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) 的许可边界则因组件而异。任何代码复用均须进行逐文件的许可证审查，并保留相应声明。

## 统一执行路径 {#one-execution-path}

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
| Netron | 类型化传输、认证请求、订阅与背压控制；外部协议在边缘层进行适配 |
| Titan 与 Access | 服务生命周期、主体传递与共享策略评估 |
| Xec Core/Ops | 执行作用域、取消控制、目标管理、图校验与可复用工作流执行原语 |
| Omnitron | 项目管理、调度放置、任务准入、持久化编排、操作回执与领域特定对账 |
| Prism | 一致的工作台控件、图编辑器、评审界面、无障碍支持与共享设计令牌（design tokens） |
| Lumen | 面向人类与智能体的版本化文档、示例与工程指南 |
| Kysera/Titan Database | 事务型仓储与模式演化；不引入临时性的第二套持久化层 |

将确定性图操作与可移植的任务语义保留在 Xec 中，由 Omnitron 为该引擎提供持久化、主体及资源适配器。切勿为画布、智能体和 CLI 分别实现三套不同的重试调度器；也不要把任意 Xec 脚本直接当作可安全重放的工作流来解释——它应当是一个带有已声明效应的显式活动。

## 任务、运行、尝试与效应 {#task-run-attempt-and-effect}

**任务（task）** 持有期望结果与验收契约。**运行（run）** 锁定单个执行计划、源码快照、策略与预算。**尝试（attempt）** 表示某个步骤的单次执行。**效应（effect）** 用于在跨重试过程中唯一标识一项预期的外部变更。模型提供商对话挂载于运行之上，但其本身并非权威的运行状态。

在单个事务中完成命令去重、预期修订检查、状态转换以及发件箱（outbox）意图的持久化。工作节点在租约（lease）与隔离代次（fencing generation）的约束下认领发件箱条目。具有相同操作者作用域与载荷摘要的重复命令将返回其原始回执；若 ID 相同但载荷不同，则予以拒绝。切勿在该事务内部执行任何外部 I/O。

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

“已请求取消”并不等同于“已完成取消”。补偿是一项全新的、经过授权的操作，拥有独立的执行结果，不会抹除原始历史记录。恢复源码并不会回滚已发送的邮件、已完成的支付或数据库迁移。恢复流程在重试未确认的效应之前，必须先检查接收方的回执。若缺乏幂等性或对账支持，应暂停并等待决策，切勿承诺精确一次执行。

## 持久化记录与协议边界 {#durable-records}

以下内容为拟议的语义记录，目前尚未作为导出的 SDK 类型提供。运行时模式应统一定义一次，并由此派生出 TypeScript DTO、CLI 表单、Console 表单以及外部协议适配器。

| 记录类型 | 必需的身份标识与绑定信息 |
| --- | --- |
| 任务契约（Task contract） | 任务 ID、责任主体、需求修订版本、验收修订版本、工作区及数据策略 |
| 运行计划（Run plan） | 运行 ID、任务修订版本、源码/制品摘要、类型化步骤、目标、策略修订版本及预算预留 |
| 授权凭证（Grant） | 签发者、主体、受众、父级委托关系、允许的操作/资源、过期时间及吊销代次 |
| 决策记录（Decision） | 计划摘要、操作者、决策结果、过期时间、一次性随机数（nonce）及所需的职责分离要求 |
| 效应意图（Effect intent） | 运行/步骤/尝试 ID、稳定的效应 ID、接收方、输入摘要及重放类别 |
| 回执（Receipt） | 效应 ID、接收方身份、权限代次、观测到的结果及证据引用 |
| 事件（Event） | 流 ID、有序序列号、模式版本、因果/关联 ID 及有界载荷引用 |
| 证据（Evidence） | 准则 ID、校验器身份/版本、制品/环境摘要、结果、完整性及保留的制品引用 |

回执所能证明的范围不能超出其接收方实际观测到的内容。应针对已接收（accepted）、已启动（started）、已成功（succeeded）、已失败（failed）、已取消（cancelled）与未确认（unconfirmed）使用相互独立的结果状态，绝不能将超时或响应丢失笼统归并为“失败且无效应”。序列化整数、时间单位以及缺失/未知字段均须具备显式模式定义。应保留结构化错误与有界诊断信息，同时避免向客户端发送任何密钥或机密信息。

初始协议需包含 inspect、validate、prepare、admit、observe、cancel、reconcile 与 compensate 操作。只读方法不得启动实际工作；prepare 返回确切的效应列表及未满足的前置需求；admit 以原子方式将已评审的摘要与当前相关修订版本进行比对；reconcile 仅查询既有操作，而不会暗中创建另一次运行。

通过现有的数据库抽象层持久化任务/运行状态、决策记录、命令回执与待处理效应。通过资源租约和唯一性约束保护并发准入。避免将大型日志、媒体文件和制品直接存入热状态行中，而应存储附带保留策略与访问元数据的受控引用。预算预留应在整个任务树范围内保持事务性，并在确认完成后予以返还，而不依赖智能体的估算值。同时应为恢复与诊断操作预留容量，防止过载的工作节点阻塞自身的取消流程。

订阅从按流维护的序列号处恢复，并配备有界缓冲区。当历史记录已被压缩时，应返回显式的快照边界；客户端绝不能将不完整的重放数据合并到更新的投影中。数据库备份、恢复以及历史压缩操作必须在其声明的保留期限内完整保留有效授权凭证、未决效应与命令去重记录。

## 可视化程序与源码是同一产物 {#visual-programs-and-source}

对可移植的工作流子集使用单一的、带版本控制且经过 Schema 校验的中间表示（IR）。它包含稳定的节点 ID、带类型的输入/输出端口、依赖边、副作用类别、目标引用、超时、重试与补偿策略、产物版本以及有界资源需求。画布坐标属于展示元数据，而非可执行语义。

由该子集生成的 TypeScript 声明与可视化编辑器必须通过同一中间表示实现无损语义的双向转换。任意 TypeScript 代码将保持为具有显式输入和输出的固定代码活动（pinned code activity），不会被静默反编译为可编辑图。不支持的语法结构会如实标明为不支持，绝不做近似处理。

初始节点包括：输入（input）、类型化转换（typed transform）、分支（branch）、有界并行映射（bounded parallel map）、Xec 任务、Netron 操作、智能体任务（agent task）、验证（verification）、人工决策（human decision）、定时器（timer）和输出（output）。循环必须设置迭代次数或时间预算。汇合（join）语义需区分全部完成、首个成功以及法定人数（quorum）结果。失败与取消边均为显式定义。密钥使用服务端解析的引用，绝不使用画布文本字段。

流程修订版本一经准入即不可变。编辑操作会创建新的修订版本。正在运行的实例保留其绑定的定义。对等待中运行实例的升级或迁移属于需要审核的操作，并须执行状态 Schema 兼容性检查。未来的 cron、Webhook 和事件触发器在发布前，必须具备持久化游标、去重、错失触发策略、时区/夏令时（DST）处理以及过载处理机制。

编辑器提供与画布等效且支持键盘无障碍访问的步骤列表、类型化连接错误提示、撤销/重做、可读差异对比以及逐步骤证据。大图谱按需加载详细信息。移动端初期仅支持查看与控制运行实例，不强求在小屏幕上复现桌面端画布。

[自动化运行时设计](./workflow-runtime.md)规定了该共享表示的数据与控制语义、连接器契约、调度、调试以及对比验收场景。

## 智能体联邦遵循人类授权 {#agent-federation}

每项任务都对应一名负责的人类或经明确管理的服务主体（service principal）。智能体只能在可委托授权范围内创建子任务。子任务继承当前父级权限、项目策略、允许的目标位置、运行作用域、有效期和剩余预算的交集。委托不能提升权限、重置预算或隐藏谱系。

每个信任域自行验证准入。签名消息绑定发送方、接收方、任务/运行 ID、负载摘要、Nonce 和有效期。远程节点的能力通告仅用于描述兼容性，而非访问授权。已注册节点会固定身份并维持重放保护。撤销与网络分区行为均须显式定义：新的变更需要当前有效的授权；已准入的副作用需要有界遏制（bounded containment）。

并发控制按工作区、栈（stack）或其他受影响资源粒度执行。相互独立的项目可并发推进。两个智能体不能同时提升同一项目的冲突修订版本。锁须按一致顺序获取，并在提交时使用比较并交换（compare-and-set）；队列争用必须可见。挂起的项目绝不能持有全局集群范围的发布锁。

MCP 用于暴露工具，[ACP](https://agentclientprotocol.com/get-started/introduction) 用于适配编码智能体，[A2A](https://a2a-protocol.org/latest/specification/) 可提供外部任务互操作能力。它们均终止于策略感知适配器（policy-aware adapter）。内部通信仍使用 Netron。提供商令牌、传输会话和 Omnitron 能力属于不同的凭据；三者均不可透传并互相替代。

## 隐私属于每一条边 {#privacy-on-each-edge}

源码、日志、截图、模型上下文及生成产物均携带所有者、密级分类和允许的目标位置。同一策略适用于模型调用、智能体委托、产物上传、预览以及支持导出。除非经授权的脱敏/降密操作确立了新的允许形式，否则衍生摘要须保留原始限制。

本地模型和私有托管推理是一等目标。云端模型是一种须显式确认的出站选择，会明确展示提供商、端点及内容范围。本地模型失败时，绝不会静默将其任务导出到云端提供商。即使在本地执行推理，模型输出也视为不可信。

智能体工作器（worker）仅获得作用域受限的工作区和代理工具（brokered tools），而非守护进程的 Unix 套接字、Docker 套接字、宿主机主目录或继承的凭据存储。以控制器账户身份开放无限制的 Shell 访问会绕过逻辑项目权限。在实际工作器环境中禁止宿主机挂载与未声明的出站流量；并测试符号链接、子进程及网络逃逸路径。操作系统与容器隔离支持情况必须按平台单独报告。

## Web、桌面端与移动端 {#clients-and-devices}

共享协议 Schema、同步机制、规范化领域状态、命令 ID 与错误语义。为每个环境指定唯一的连接所有者，配备有界重试以及重放/快照恢复机制。客户端分别展示连接健康度与数据新鲜度。切换环境时绝不会静默回退到其他节点。

Web 端与桌面端使用 Prism/MUI。原生移动端渲染器必须共享 Prism 的设计令牌和交互契约，同时使用原生平台控件；MUI 的 DOM 组件并非 React Native 组件。在创建独立渲染器之前应先提取共享行为。应基于实测的启动耗时、内存占用、更新及沙箱需求评估桌面端外壳，而非出于品牌因素进行选型。

服务端运行实例在客户端关闭或休眠后仍可继续运行。离线客户端可以读取带有标记的缓存状态并编辑草稿。破坏性命令不会被静默排队等待后续执行。来自手机端的审批会在服务端重新校验精确的计划摘要、目标修订版本、调用方权限及有效期。

通知中仅包含不透明的事件引用，不包含源码或密钥。通过 APNs/FCM 进行原生推送会引入平台服务及元数据暴露；应将其设为可选项并说明该边界。私有部署可使用前台订阅或显式配置的私有通知路由。

**管理移动设备**与**使用移动端客户端**属于不同概念。设备注册与设备能力清单定义了允许执行的操作。应尊重操作系统权限与用户同意机制；iOS、Android、桌面端及托管设备 API 提供的控制能力并不完全一致。不受支持的设备操作将保持不可用状态。

## 通过复用证据提升速度 {#speed-through-evidence-reuse}

验证证据仅在对应其所测试的精确产物、依赖闭包、验证器版本及相关执行环境时才可复用。将这些标识与结果一同存储，并仅使受影响的依赖子图失效。可变工作树绝不能与已封装产物互换。对当前目标权限、所选发布版本以及不可逆副作用的检查在准入时始终保持实时有效。

单次构建；传输内容寻址产物；复用已验证的已安装依赖闭包；避免重复扫描与依赖复制。根据实际数据变更和所需的恢复点规划备份任务。保留其新鲜度与一致性策略；切勿为满足延迟指标而禁用备份。在发生任何服务中断前先暂存候选版本。

拟议基准测试配置：1 个本地控制器、10 个独立项目、100 个等待中运行实例、10 个活跃工作器、10,000 条保留的操作记录、本地 SSD 以及分别测量的 LAN/WAN 路径。以下为初始目标，而非当前性能承诺：

| 指标 | 验收目标 |
| --- | --- |
| 本地缓存的 `--help` / `--version` | p95 低于 100 ms；不触发控制器或包目录树扫描 |
| 准入一个已准备好的本地操作 | p95 低于 250 ms（不包含显式要求的人工输入耗时） |
| UI 对本地输入的响应 | p95 低于 100 ms；流式处理不得阻塞交互 |
| 在 LAN 上重连并确立数据新鲜度 | p95 低于 2 s 且快照大小有界 |
| 独立项目间干扰 | 阻塞的运行实例不会对无关项目的准入施加全局串行化 |
| 经验证的小型发布，从已安装候选版本到节点验收 | 目标 1–5 分钟，并分别统计备份、传输与重启耗时 |

报告冷启动与热启动测量结果、负载大小、硬件配置、失败情况及超时数据。切勿剔除失败的运行或将前置准备工作移出计时路径以制造虚假的性能提升。

## 故障与兼容性规则 {#failure-and-compatibility}

| 场景 | 要求行为 |
| --- | --- |
| 工作器在认领前消失 | 其他符合条件的工作器可认领未变更的意图 |
| 工作器在派发后消失 | 对其租约执行隔离（fence）；在重新派发前对账稳定副作用 ID |
| 控制器无法提交准入 | 该未提交请求不得启动任何副作用 |
| 任务执行期间数据库不可用 | 不得准入新的变更；保留已观测到的结果用于对账，且不得伪造成功状态 |
| 节点发生网络分区 | 对已准入的工作进行有界限制；在未隔离原接收方的情况下，不得将同一非幂等副作用转移至其他节点 |
| 客户端或模型断开连接 | 由服务端持有的任务及其预算按策略继续运行；传输重连不会创建新任务 |
| 两个修订版本竞争同一工作区 | 对其中一个修订版本执行比较并交换；另一个收到冲突提示及新的审核要求 |
| 运行时或 Schema 发生变更 | 在激活前检查受支持的契约与迁移；保留兼容的恢复产物 |
| 运行期间验证基准（Oracle）发生变更 | 保留已固定的运行标准；新的验收策略需要显式发起新的评估 |
| 回调无法安全恢复 | 将其副作用标记为未确认或已中断，并采用其声明的对账机制；不得重放任意代码 |

故障注入门禁必须覆盖持久化意图、派发、外部副作用与回执提交之间的每一道边界。必须在真实的接收方和工作器上运行测试，包括延迟/乱序响应与重复消息。跨项目隔离、取消、撤销及预算测试也必须在并发条件下运行。仅通过 Mock 测试是不够的。

## 实施顺序与发布门禁 {#implementation-order}

1. **共享操作基础：** 验证 MCP 生命周期与受限身份，集中管理 Schema 与回执，增加持久化副作用对账与作用域调度。故障注入测试必须在开放智能体写权限之前完成。
2. **项目工作室：** 现有项目检查与一个新建项目模板；本地/私有模型适配器；隔离编辑、预览与独立验收。以[验证测试框架](./agent-harness.md)作为执行契约。
3. **可视化自动化：** 通过 Prism 暴露同一可移植的 Xec 图；CLI 与画布生成完全一致的规范修订版本与结果。
4. **联邦：** 在独立的 Omnitron 节点之间增加接收方准入、预算预留、撤销与重连测试。不允许存在无限制的远程智能体。
5. **客户端：** 优先实现共享的 Web/桌面端状态，随后实现原生移动端的查看、决策与通知功能；设备控制按已验证的能力逐步发布。

每个阶段均须交付包含诊断与恢复能力的完整垂直链路。切勿发布未完成的按钮，也不要用纯客户端校验掩盖缺失的服务端契约。在开发这些能力的同时，现有应用运维功能仍保持可用。

## 需要验证的构想，而非用于发布的口号 {#ideas-to-prove}

- **按后果审查：** 在拟议变更实施前，展示受影响的资源、数据去向、停机时间以及不可逆的影响。执行完成后，将该预期模型与实际的操作回执进行比对。
- **选择性重新验证：** 维护从需求到产物与证据的依赖关系图，使发生变化的不变量能够精确地使依赖于它的证明失效。通过刻意遗漏依赖边来测试该失效机制。
- **内容私密的可移植证据：** 其他节点无需获取原始源码或日志，即可验证产物身份与验收溯源信息。对证据主体的访问需单独授权；签名仅能证明来源归属，而不能证明恶意验证者所作声明的真实性。
- **在边界内逐步获取自主权：** 经过多次成功评估后，系统可推荐范围更窄、经过预先批准的执行手册。它绝不会自行授予新权限、更改判定基准或增加预算。

这些均是针对成熟技术提出的组合方案。其价值必须以更简单的实现作为基准来衡量；我们既不假设其具有新颖性，也不假定其具有普遍优越性。
