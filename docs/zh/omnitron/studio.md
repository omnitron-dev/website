---
id: "zh/omnitron/studio"
slug: "/zh/docs/omnitron/studio"
title: "Agent Studio 与自动化"
description: "使用主导模型创建团队、连接本地适配器、共享工作并在流程编辑器中审核实时自动化方案。"
locale: "zh"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio 与自动化 {#agent-studio-and-automation}

:::info{title="可用性"}
Omnitron 0.4.15 包含团队房间、本地订阅连接器、可视化流程编辑器以及可在创建前审核的项目启动模板。跨控制器代理委派、原生移动端客户端和设备操作为设计目标。[发行说明](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` 入口暴露了 `openStudioMcp`，用于提供轮次作用域的本地工具端点。连接器负责提供调用函数和中止信号，房间及其委派的轮次决定哪些请求获得授权。[API 索引](../reference/api-index.mdx)

## 与团队协作 {#team-room}

在项目工作区中打开 **Agent Studio → 新建团队**。为房间命名，选择一位支持房间工具的主导者（lead），并选择允许参与的其他提供商。设置最大成员数、委派次数和成本等级。在发送第一条消息之前，您可以先检查这个空团队。

使用 `omnitron studio connect <project> --account <id> --provider <name>` 连接已安装的适配器。Studio 会显示所选账户和工作区对应的命令。在控制器上运行 `omnitron studio doctor` 可检查它们的可用性。Codex 和受支持的已登录 Claude Code 安装可以主导房间。Antigravity 可通过其严格无头适配器完成指派任务。内置的 Kimi 检查会报告安装是否可用；要在房间中运行 Kimi，需要具备针对该安装认证的连接器。

要连接您自己的推理服务，请在控制器上以其管理员权限运行连接器。该连接器会调用 `OmnitronStudio.connectAdapter`，并以诸如 `example.org/research` 的名称为单个 Console 账户和项目通告其模型。若其提供房间工具，可将其选为主导者；或者在为其分配工作前，于 **团队限制 → 允许的适配器** 下启用它。当新的连接器接入时，现有团队会保留其已批准的提供商。

| 您希望 | 操作位置 | 可验证内容 |
| --- | --- | --- |
| 向单个成员发送问题 | 在 **聊天** 中选择接收方 | 日志会标明发送方、接收方以及提供商结果 |
| 在两个模型之间拆分工作 | 先进入 **成员 → 添加成员**，再进入 **任务**，或请主导者进行委派 | 独立的任务指派、状态及返回结果 |
| 保留已达成一致的约束 | **记忆 → 添加笔记** | 作者和修订版本，包含他人先编辑笔记时的冲突信息 |
| 将建议转化为自动化流程 | **流程 → 在流程编辑器中打开** | 原始工作区、可编辑图、示例事件以及拟议投递项 |

主导者可以查看已连接的模型目录，并请求控制器征召合格的专家模型。模型选择遵循房间的提供商和价格限制。仅凭连接器通告的模型名称无法得知其成本或能力。当受指派的工作模型完成任务后，其结果会提供给主导者，以便在主导者原有的提供商对话中进行综合汇总。

团队成员可以读取显式共享的轮次和笔记。本地订阅、提供商对话及操作员会话则保持私密。若要将方案移交给另一位管理员，可在房间中选择 **提交管理员审核** 并复制审核链接。该链接会在项目工作区中打开共享图，管理员可在激活前检查其参数和示例效果。[构建磁盘空间流程](./flows.md)

### 本地连接器 CLI、模型策略与自定义适配器 {#studio-cli-and-model-policy}

在控制器主机上检查已安装的提供商 CLI 并连接本地订阅适配器：

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **并发与载荷限制：** `--jobs` 接受 `1–8` 个并发轮次（默认 `1` 个活跃轮次、`16` 个排队轮次）。单条消息和附加文本片段的上限为 `32 KiB`。中断的轮次会提供显式控制选项：**停止轮次**、**重试相同请求** 和 **撤回请求**。
- **职责与模型选择策略：** 每次 Studio 指派都会声明一项职责——`analyst`（`general`/`reasoning`）、`engineer`（`code`）、`reviewer`（`reasoning`/`code`）或 `operator`（`general`/`reasoning`）。这些职责决定了预期交付物（`analysis`、`patch`、`review`、`runbook`），并且绝不会替代 Omnitron RBAC。从 `@omnitron-dev/omnitron/dto/services` 导出的浏览器安全共享辅助函数（`assertStudioAssignment`、`selectStudioModel`、`studioRoleRequirements`、`studioCatalogFromListing`、`createStudioProviderInput`、`studioUsageReport`）要求在自动选择时指定显式的 `maxPrice` 或 `maxCostTier` 上限，平局时按模型 ID 的码点顺序决定，缺失的 token 或费用计数器保留为 `null`（绝不为 `0`），并在重试时拒绝静默回退。
- **自定义提供商适配器：** 本地管理员进程通过 `UnixSocketTransport` 连接，在带命名空间的提供商 ID（例如 `example.org/research`）下为每个账户通告最多 `32` 个目录，并在 `OmnitronStudio` 上运行 `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` 循环，同时通过 `openStudioMcp` → `OmnitronStudio.teamTool` 提供轮次作用域的工具。

## 试用 Agent Studio {#try-agent-studio}

1. 以操作员或管理员身份打开 **工作区 → Agent Studio**。选择 Codex 或 Antigravity。在 **连接详情** 下复制连接命令，并以拥有该订阅的操作系统用户身份在守护进程主机上运行该命令。保持该进程持续运行。
2. 在系统工作区中选择 **规划项目**。描述工作内容以及一个可观察的结果。例如：“记录一次本地检查的结果，以便我明天查看。”分析器会询问缺失的细节，例如该检查是按需运行还是需要常驻服务。
3. 推荐方案准备就绪后，打开 **审核项目启动模板**。表单会展示工作区目标路径、精确依赖项、命令、影响和源文件。您可以修改任何选项。计划变更时，服务器会重新生成一份审核内容。
4. 管理员可以选择 **创建项目** 来写入并注册已审核的文件。生成的 README 会提供安装和首次运行命令。同一个表单也可直接在 **项目** 中使用。

对于已注册的现有项目，请选择其工作区并在其中打开对话。连接器会从已安装的提供商 CLI 中发现模型。您可以显式挑选模型，也可以提供合格的策略以按任务和预算自动路由。每个已完成的轮次都会记录提供商报告的 token 数量。一个私有的临时工作目录会将对话与项目文件隔离开来。**附加文本** 可将选定文本添加到可编辑的提示词中，提供商将通过订阅者的账户接收提交的文本。

[选择 Xec、Kysera 与服务](./projects.md#choose-a-project) 详细说明了每个启动模板具体运行的内容。

## 将流程发送至另一个控制器进行审核 {#peer-flow-review}

Omnitron 0.4.15 已包含此工作流。两个控制器都必须托管 **流程**，且发送方控制器必须已注册接收方并批准其 SSH 主机密钥。

该传输接受不超过 64 KiB、且包含 **手动输入** 与 **本地通知** 节点的已保存图。传输会共享流程名称、节点、通知文本和连接关系；Studio 消息、记忆和提供商凭据仍保留在源控制器上。对于私有的 Studio 方案，请先使用 **提交管理员审核**，以便本地管理员打开已保存的修订版本。

1. **发送方管理员。** 在对应项目中打开已保存的流程，选择 **与控制器共享**。选择接收节点，查看图内容，然后选择 **准备公开要约**。通过已建立的渠道将公开要约发送给接收方管理员。
2. **接收方管理员。** 在同名项目中打开 **流程**，如果源端使用了技术栈，则选择相同的技术栈。选择 **接收流程**，粘贴要约，并与发送方核对传输 ID、源注册信息及图摘要。选择 **签发邀请** 并返回公开邀请。该邀请有效期为十分钟，在草稿到达前可通过 **撤销邀请** 撤回。
3. **发送方管理员。** 粘贴邀请，核对接收方注册信息，然后选择 **发送已审核的图**。发送方会在经过身份验证的 Netron 连接上验证签发方的安装实例，然后再发送加密后的图。双方各自检查自身的项目注册信息。
4. **接收方管理员。** 将原始要约与 **检查传入传输** 配合使用，然后点击 **打开已接收草稿**。目标端会一并记录一条未激活的草稿及其回执。预览该图，并在本地会话下单独批准激活。此后，每个控制器都可以独立编辑和运行各自的副本。

如果回复丢失，请重新打开原始已保存的流程，选择相同的节点，粘贴原始邀请，然后选择 **检查回执**。一旦被接受，传输在经历重启、邀请过期和后续编辑后，仍会返回其首个目标草稿 ID 及修订版本。如果投递仍未确认，请保留原始邀请以便下次检查。已撤销或已过期的未使用邀请需要重新生成要约。

## 工作流与当前限制 {#the-everyday-experience}

| 工作流 | 0.4.15 已提供 | 仍需实现的能力 |
| --- | --- | --- |
| 启动项目 | 讨论需求、检查启动模板的文件和依赖项，并在“项目”中批准创建 | 代理在隔离签出目录中进行编辑，并支持独立验收 |
| 修改现有项目 | 打开其 Studio 房间、附加选定文本、指派审阅者并记录结果 | 将代理提议的补丁直接应用到工作树 |
| 自动化运维操作 | 绘制流程图、预览示例、审核修订版本并跟踪投递回执 | 在同一个编辑器中编辑并激活另一个控制器的图 |
| 观测网格 | 选择已注册节点和挂载点、观测可用空间并在重连后检查数据缺口 | 重放监控控制器从未收到的样本 |
| 在手机上工作 | 使用响应式 Console 跟踪任务并审核方案 | 原生移动端客户端和经过授权的设备操作 |

## 基础架构与待完成工作 {#implementation-baseline}

已于 2026 年 11 月 16 日对照 [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
与 [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
完成审阅。下表描述了该历史实现。上方的操作指南则介绍了随后发布的团队协作室（team rooms）、轮次作用域的 MCP（turn-scoped MCP）以及持久化流程收件箱（persistent flow inbox）。

| 现有实现 | 可复用部分 | 本设计交付前仍存在的差距 |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) 与 Xec Pipeline | 图校验、执行、取消、修订版本检查及运行记录 | 仅支持手动触发；重启会将未完成的工作标记为已中断；尚非可持久化的通用工作流引擎 |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | 数据传递、依赖排序与受控的命令作用域 | 任务状态保存在内存中；JavaScript 回调无法自动重放 |
| Omnitron 发布与备份操作 | 作用域划分的计划、制品标识、选定操作日志与状态对账 | 针对任意外部副作用缺乏通用的精确一次（exactly-once）契约 |
| Netron、Titan 与 Access | 通信、生命周期、主体与策略原语 | 在每个工具边界落实运行作用域的代理委派与强制策略执行 |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | 现有的本地操作员工具 | 在作为受限代理中介使用之前，协议生命周期、校验、取消和有界并发均需经过资格验证 |
| Prism 与 Lumen | 共享 UI、交互式文档、本地搜索与静态发布 | 针对更多工作流操作的原生移动端渲染器与可视化编排 |

该修订版本中的 MCP bridge 会通告一个固定的旧版协议与版本号，自行发送初始化通知，并且会忽略取消通知。现有的本地操作员访问权限绝不能被表示为沙箱化的代理身份。[代理安全设计](./agents.md)依然是委派与隔离机制的权威规范；本文档仅补充创建、联邦与工作流语义，不会定义第二套权限系统。

## 协作与自动化参考系统 {#reference-systems}

| 参考对象 | 有益的设计输入 | Omnitron 决策 |
| --- | --- | --- |
| [T3 Code 架构](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | 服务端拥有的工作区、共享客户端状态、事务性意图与副作用处理 | 保留这些边界；使用 Netron/Titan 与现有的操作模型 |
| [T3 连接运行时](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | 每个环境一个连接生命周期；将传输健康度与数据新鲜度分离 | 将共享同步逻辑置于 Netron 客户端层，而非单个视图中 |
| [Impeccable](https://impeccable.style/docs/) | 产品上下文、设计系统上下文、聚焦评审与确定性设计检查 | 内置版本化质量指南及独立检查；主观评审仍保留“判断”标注 |
| [Claude Code 团队](https://code.claude.com/docs/en/agent-teams) | 一名负责人、具名队友、任务列表与定向消息 | 每个协作室成员均可使用不同的本地适配器与提供商会话 |
| [OpenAI 代理编排](https://openai.github.io/openai-agents-python/multi_agent/) | 管理者可在专家代理工作期间保留职责 | 将一个指派组的结果汇总为同一负责人的单次后续跟进 |
| [AutoGen 选择器团队](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) 与 [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | 角色选择与显式终止 | 将参与主体绑定至已验证的目录，并为每次操作员请求限定子工作边界 |
| [Node-RED 概念](https://nodered.org/docs/user-guide/concepts) | 消息驱动的流程、可复用的子流程与易于理解的组合方式 | 类型化端口，以及显式的持久化、背压与副作用策略 |
| [n8n 队列模式](https://docs.n8n.io/hosting/scaling/queue-mode/) | 分离入口、队列工作与工作节点 | 有界项目队列与显式准入；执行仍保留在 Xec 中 |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | 显式代理步骤、流程状态与人工决策 | 代理步骤使用与其他入口点相同的任务契约与校验器 |
| [Temporal 执行模型](https://docs.temporal.io/workflow-execution) 与 [Restate 操作](https://docs.restate.dev/foundations/actions) | 持久化状态转换与已记录的外部结果 | 采用显式持久化语义，而不暗中引入另一套执行服务 |

T3 Code 拥有真实的 [Expo/React Native 移动端客户端](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
与 [Electron 桌面外壳](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)。
其[产品分析](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
与[服务端账户文件系统边界](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
并非本文提案的默认设置。Omnitron 的代理工作区必须与控制器账户及其他项目相隔离。本设计不依赖任何第三方厂商分析服务。

上述系统仅为参考研究对象，而非选定用于直接复制的依赖项。T3 Code 采用[MIT 许可](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE)。
Impeccable 的 [Apache-2.0 许可证](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)及其声明适用于任何复用材料。[n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
与 [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) 的许可边界因组件而异。任何代码复用均须进行逐文件的许可证审查并保留相应声明。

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
| Netron | 类型化传输、已鉴权请求、订阅与背压；外部协议在边缘层进行适配 |
| Titan 与 Access | 服务生命周期、主体传播与共享策略评估 |
| Xec Core/Ops | 执行作用域、取消、目标、图校验与可复用的工作流执行原语 |
| Omnitron | 项目、放置（placement）、任务准入、持久化编排、操作回执与特定领域的状态对账 |
| Prism | 一致的工作台控件、图编辑、评审界面、无障碍支持与共享设计令牌 |
| Lumen | 版本化的人类与代理文档、示例及工程指南 |
| Kysera/Titan Database | 事务性仓储与模式演进；不引入临时性的第二持久化层 |

将确定性的图操作与可移植的任务语义保留在 Xec 中。Omnitron 为该引擎提供持久化、主体与资源适配器。切勿为画布实现一套重试调度器，为代理实现另一套，再为 CLI 实现第三套。也不要将任意 Xec 脚本解释为可安全重放的工作流：它属于带有声明式副作用的显式活动。

## 任务、运行、尝试与副作用 {#task-run-attempt-and-effect}

**任务（task）**拥有预期结果与验收契约。**运行（run）**锁定单一的计划、源码快照、策略与预算。**尝试（attempt）**指某个步骤的一次执行。**副作用（effect）**用于在多次重试之间标识一项预期的外部变更。提供商会话附加于运行之上，其本身并非权威的运行状态。

将命令去重、预期修订版本检查、状态转换与发件箱（outbox）意图持久化在同一事务中。工作节点在租约与防护代次（fencing generation）的约束下认领发件箱条目。具有相同执行者作用域与载荷摘要的重复命令将返回其原始回执；相同 ID 但载荷不同的命令则会被拒绝。切勿在该事务内部执行任何外部 I/O。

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

已请求取消并不等同于已完成取消。补偿是一项带有独立结果的新增授权操作，它不会抹除原始历史记录。恢复源码无法回滚已发送的邮件、支付操作或数据库迁移。恢复流程必须在重试未确认的副作用之前检查接收方的回执。若缺乏幂等性或对账支持，应暂停并等待决策，而非承诺精确一次（exactly-once）执行。

## 持久化记录与协议边界 {#durable-records}

以下为拟议的语义记录，尚非已导出的 SDK 类型。运行时模式（schema）只需定义一次，并由此派生出 TypeScript DTO、CLI 表单、Console 表单以及外部协议适配器。

| 记录 | 必需的身份与绑定关系 |
| --- | --- |
| 任务契约（Task contract） | 任务 ID、责任主体、需求修订版本、验收修订版本、工作区与数据策略 |
| 运行计划（Run plan） | 运行 ID、任务修订版本、源码/制品摘要、类型化步骤、目标、策略修订版本与预算预留 |
| 授权（Grant） | 签发者、主体、受众、父级委派、允许的操作/资源、过期时间与吊销代次 |
| 决策（Decision） | 计划摘要、执行者、决策结论、过期时间、一次性随机数（nonce）与必需的职责分离规则 |
| 副作用意图（Effect intent） | 运行/步骤/尝试 ID、稳定副作用 ID、接收方、输入摘要与重放类别 |
| 回执（Receipt） | 副作用 ID、接收方身份、权威代次、观测结果与证据引用 |
| 事件（Event） | 流 ID、有序序列号、模式版本、因果/关联 ID 与有界载荷引用 |
| 证据（Evidence） | 标准 ID、验证器身份/版本、制品/环境摘要、结果、完整性与保留制品引用 |

回执所能证明的范围不会超过接收方实际观测到的内容。应对已接受（accepted）、已启动（started）、已成功（succeeded）、已失败（failed）、已取消（cancelled）与未确认（unconfirmed）采用明确区分的结果状态。切勿将超时或丢失的响应归并处理为“无副作用失败”。序列化的整数、时间单位以及缺失/未知字段均须具备显式模式。应保留结构化错误与有界诊断信息，同时避免向客户端发送敏感凭据。

初始协议需包含检查（inspect）、校验（validate）、准备（prepare）、准入（admit）、观测（observe）、取消（cancel）、对账（reconcile）与补偿（compensate）操作。只读方法不会启动任何工作。准备操作会返回确切的副作用与尚未解决的前置需求。准入操作会以原子方式将已审核的摘要与当前相关的修订版本进行比对。对账操作仅查询现有操作，不会暗中创建新的运行。

通过现有的数据库抽象层持久化任务/运行状态、决策、命令回执与待处理副作用。资源租约与唯一性约束用于保护并发准入。避免将大型日志、媒体文件与制品存放在热状态行中；应存储带有保留策略与访问元数据的受控引用。预算预留将在整个任务树范围内以事务方式执行，并在确认完成时按实际结算退还，而非依据代理的估算值。应为恢复与诊断流程预留容量，以防过载的工作节点阻塞自身的取消操作。

订阅将从每个流的序列号恢复，并具备有界缓冲区。当历史记录已被压缩时，应返回显式的快照边界；客户端绝不能将不完整的重放合并到更新的投影中。数据库备份、恢复与历史压缩必须在其声明的保留期限内完整保留有效授权、未决副作用以及命令去重记录。

## 可视化程序与源码是同一产物 {#visual-programs-and-source}

对可移植的工作流子集使用单一版本化、经过模式验证的中间表示。它包含稳定的节点 ID、带类型的输入/输出端口、依赖边、副作用类别、目标引用、超时时间、重试与补偿策略、产物版本以及有界资源需求。画布坐标属于展示元数据，而非可执行语义。

该子集生成的 TypeScript 声明与可视化编辑器必须通过同一中间表示进行双向往返转换，且不丢失任何语义。任意 TypeScript 代码仍作为具有显式输入与输出的固定代码活动保留，绝不会静默反编译为可编辑的图。不受支持的构造会按原样明确显示，绝不做近似转换。

初始节点包括：输入、带类型转换、分支、有界并行映射、Xec 任务、Netron 操作、智能体任务、验证、人工决策、定时器和输出。循环必须设置迭代次数或时间预算。汇聚（join）语义明确区分全部完成、首个成功与法定人数结果。失败边和取消边必须显式声明。密钥使用服务端解析的引用，绝不使用画布文本字段。

流程修订版本一旦准入即不可变。编辑操作会创建新的修订版本。处于活跃状态的运行实例保留其所绑定的定义。对等待中的运行实例执行升级或迁移属于需要审查的操作，并带有状态模式兼容性检查。未来的 cron、webhook 和事件触发器在发布前，必须具备持久化游标、去重、错失触发（misfire）策略、时区/夏令时（DST）行为以及过载处理机制。

编辑器提供与画布等效且支持键盘访问的步骤列表、带类型的连接错误提示、撤销/重做、可读的差异对比以及分步骤证据。大型图会按需加载详情。移动端初期仅用于检查和控制运行实例；不会强行在小屏幕上复刻桌面端画布。

[自动化运行时设计](./workflow-runtime.md)详细规定了这一共享表示的数据与控制语义、连接器契约、调度、调试以及对比验收场景。

## 智能体联邦遵循人类授权 {#agent-federation}

每项任务都有一名负责的自然人或经过显式管理的服务主体。智能体只能在可委托的授权范围内创建子任务。子任务获得的是当前父级权限、项目策略、允许的目标位置、运行作用域、有效期和剩余预算的交集。委托绝不能提升权限、重置预算或隐匿谱系。

每个信任域都独立验证自身的准入。签名消息将发送方、接收方、任务/运行 ID、载荷摘要、随机数（nonce）和过期时间绑定在一起。远程节点的能力通告仅用于描述兼容性，并不构成访问授权。已注册节点会固定身份并维护重放保护。撤销与网络分区行为均有明确规定：新的变更请求必须具备当前可接受的授权；已经准入的副作用必须受到有界约束。

并发控制按工作区、堆栈或其他受影响资源划分。相互独立的项目可并发推进。两个智能体不能同时提升（promote）同一项目中存在冲突的修订版本。锁的获取顺序必须保持一致，并在提交时使用比较并交换（compare-and-set）；队列竞争状态必须可见。挂起的项目绝不能持有覆盖整个节点集群的发布锁。

MCP 用于暴露工具，[ACP](https://agentclientprotocol.com/get-started/introduction) 用于适配编程智能体，[A2A](https://a2a-protocol.org/latest/specification/) 可提供外部任务互操作能力。这些协议均终结于具备策略感知能力的适配器处。内部通信仍由 Netron 承担。提供商令牌、传输会话与 Omnitron 能力凭证属于相互独立的凭据；任何一种都不能直接透传并替代另一种。

## 隐私控制落实到每条边 {#privacy-on-each-edge}

源码、日志、屏幕截图、模型上下文及生成的产物均携带所有者、密级分类和允许的目标位置元数据。同样的策略适用于模型调用、智能体委托、产物上传、预览以及支持导出。派生摘要会继承源数据的限制，除非经过授权的脱敏/降密操作确立了新的允许形式。

本地模型与私有托管推理是一等目标。使用云端模型是一种需要明确确认的出站选择，会清晰展示提供商、端点及内容范围。本地模型失败时，绝不会静默将任务导出至云端提供商。即使推理在本地执行，模型输出依然被视为不可信。

智能体工作进程获得的是受作用域限制的工作区和经过代理的工具，而不是守护进程的 Unix 套接字、Docker 套接字、宿主机主目录或继承的凭据存储。以控制器账户身份获得无限制的 shell 访问权限会破坏逻辑上的项目权限隔离。在实际的工作进程环境中禁止宿主机挂载与未声明的出站流量；同时测试符号链接、子进程及网络逃逸路径。操作系统与容器隔离支持情况必须按平台单独报告。

## Web、桌面端与移动端 {#clients-and-devices}

各端共享协议模式、同步机制、规范化的领域状态、命令 ID 和错误语义。为每个环境配备单一的连接所有者，支持有界重试及重放/快照恢复。客户端需分别展示连接健康状态与数据新鲜度。切换环境时绝不会静默回退到另一个节点。

Web 端和桌面端使用 Prism/MUI。原生移动端渲染器必须共享 Prism 的设计令牌与交互契约，同时采用平台原生控件；MUI 的 DOM 组件并非 React Native 组件。在创建独立渲染器之前应先抽离共享行为。评估桌面外壳时应依据实测的启动耗时、内存占用、更新机制及沙箱要求，而不是仅出于品牌考虑而选型。

服务端运行实例在客户端关闭或休眠后仍能继续执行。离线客户端可以读取带有标识的缓存状态并编辑草稿。破坏性命令不会被静默加入队列待后续执行。通过手机端发起的审批操作会在服务端重新校验精确的计划摘要、目标修订版本、调用方权限及有效期。

通知中仅包含不透明的事件引用，不包含源码或密钥。通过 APNs/FCM 进行原生推送会引入平台服务并产生元数据暴露风险；因此应将其设为可选功能并明确说明该边界。私有化部署可以使用前台订阅或显式配置的私有通知路由。

**管理移动设备**与**使用移动客户端**是两个不同的概念。设备注册与设备能力清单共同定义了允许执行的操作。应尊重操作系统权限与用户授权；iOS、Android、桌面端及托管设备 API 所提供的控制能力并不一致。不受支持的设备操作将保持不可用状态。

## 通过复用证据提升速度 {#speed-through-evidence-reuse}

合格验证证据仅对其所测试的精确产物、依赖闭包、验证器版本及相关执行环境可复用。将这些身份标识与结果一同存储，并仅使受影响的依赖子图失效。可变的工作树绝不能与已封存的产物互换。针对当前目标权限、选定发布版本及不可逆副作用的检查必须在准入时保持实时有效。

一次构建；传输内容寻址产物；复用已验证的已安装闭包；避免重复扫描与依赖拷贝。根据实际的数据变更量及所需的恢复点来规划备份工作。保留其新鲜度与一致性策略；切勿为达成延迟目标而禁用备份。在发生任何服务中断之前，先完成候选版本的暂存。

拟议基准测试配置如下：1 个本地控制器、10 个独立项目、100 个等待中的运行实例、10 个活跃工作进程、10,000 条保留的操作记录、本地 SSD，以及分别测量的 LAN/WAN 路径。以下为初始目标，而非当前承诺指标：

| 测量项 | 验收目标 |
| --- | --- |
| 本地缓存的 `--help` / `--version` | p95 低于 100 ms；不扫描控制器或包树 |
| 准入已就绪的本地操作 | p95 低于 250 ms（不包括显式要求的人工输入） |
| UI 对本地输入的响应 | p95 低于 100 ms；流式处理不得阻塞交互 |
| 在 LAN 下重连并建立新鲜度 | p95 低于 2 s，且快照大小有界 |
| 独立项目间的干扰 | 被阻塞的运行实例不会对无关任务的准入施加全局串行化 |
| 合格的小型发布（从已安装候选版本到节点验收） | 目标为 1–5 分钟，并分别统计备份、传输与重启耗时 |

报告时须同时提供冷启动与热启动测量结果、载荷大小、硬件配置、失败情况与超时情况。切勿剔除失败的运行实例，也不要将前置准备工作移出计时路径以人为制造性能提升假象。

## 故障与兼容性规则 {#failure-and-compatibility}

| 场景 | 要求的行为 |
| --- | --- |
| 工作进程在认领前失联 | 另一个符合条件的工作进程可认领未变更的意图 |
| 工作进程在派发后失联 | 隔离（fence）其租约；在重新派发前对稳定的副作用 ID 进行对账 |
| 控制器无法提交准入 | 该未提交请求不得启动任何副作用 |
| 执行期间数据库不可用 | 停止准入新的变更；保留已观测到的结果用于对账，绝不伪造成功状态 |
| 节点发生网络分区 | 约束已准入的工作；在未隔离原接收方的情况下，不得将同一非幂等副作用转移至另一节点 |
| 客户端或模型断开连接 | 由服务端持有的工作及其预算按策略继续执行；传输层重连不会创建新任务 |
| 两个修订版本竞争同一工作区 | 对其中一个修订版本执行比较并交换；另一个则收到冲突提示及重新审查要求 |
| 运行时或模式发生变更 | 激活前检查受支持的契约与迁移；保留兼容的恢复产物 |
| 运行期间验证基准发生变更 | 保留原运行所绑定的评判标准；新的验收策略需要显式发起新的评估 |
| 回调无法安全恢复 | 将其副作用标记为未确认或已中断，并使用其声明的对账流程；绝不重放任意代码 |

故障注入门禁必须覆盖持久化意图、派发、外部副作用与回执提交之间的每一道边界。这些测试必须在真实的接收方与工作进程上运行，包括模拟延迟响应、乱序响应以及重复消息。跨项目隔离、取消、撤销和预算测试也必须在并发条件下运行。仅通过模拟测试是不够的。

## 实施顺序与发布门禁 {#implementation-order}

1. **共享操作基础：** 完成 MCP 生命周期与受限身份的合格验证，集中管理模式与回执，增加持久化副作用对账与作用域调度。故障注入测试必须先于智能体写权限开放。
2. **项目工作台：** 现有项目检查与一个新项目模板；本地/私有模型适配器；隔离编辑、预览与独立验收。以[验证测试框架](./agent-harness.md)作为执行契约。
3. **可视化自动化：** 通过 Prism 暴露同一套可移植的 Xec 图；CLI 与画布生成完全一致的规范修订版本与结果。
4. **联邦：** 在独立的 Omnitron 节点之间增加接收方准入、预算预留、撤销与重连测试。禁止存在无限制的远程智能体。
5. **客户端：** 优先实现 Web 端/桌面端的共享状态，随后支持原生移动端的检查、决策与通知；设备控制能力按已验证的能力逐项发布。

每个阶段都必须交付带有诊断与恢复能力的完整垂直链路。切勿发布未完成的按钮，或用纯客户端校验来掩盖缺失的服务端契约。在开发上述能力期间，现有的应用运维操作仍保持可用。

## 待验证的构想，而非用于交付的口号 {#ideas-to-prove}

- **按后果审查：** 在拟议变更执行前展示受影响的资源、数据去向、停机时间及不可逆影响。执行后，将该模型与实际的操作回执进行对比。
- **选择性重新验证：** 维护从需求到构件及证据的依赖图，使变更的不变量能够精确地使依赖它的证明失效。通过故意遗漏的边来测试失效判定器。
- **内容私密的可移植证据：** 其他节点无需接收原始源码或日志即可验证构件身份与验收来源。对证据正文的访问属于单独的授权；签名证明的是来源，而非恶意验证者声明的真实性。
- **边界内赢得的自主权：** 反复成功的评估可以推荐范围更窄且预先批准的操作预案。它绝不会自行授予新权限、更改判定基准或提高预算。

这些是现有成熟技术的拟议组合。它们的价值必须对照更简单的实现进行衡量；不应假定其具有新颖性或普遍优越性。
