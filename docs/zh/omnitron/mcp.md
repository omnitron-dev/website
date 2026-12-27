---
sidebar_position: 15
id: "zh/omnitron/mcp"
slug: "/zh/docs/omnitron/mcp"
title: "MCP + 知识库"
description: "通过模型上下文协议集成 AI 智能体——知识库与管理工具。"
locale: "zh"
canonicalId: "omnitron/mcp"
canonicalSha256: "9ae9bdbb8291a087"
---

# MCP + 知识库 {#mcp-knowledge-base}

Omnitron 内置了一个模型上下文协议（Model Context Protocol，MCP）服务器，向 AI 智能体（如 Claude、IDE 助手、CI 机器人、代码审查智能体等）暴露**两个操作面**：

1. **知识库（Knowledge base）** — 跨代码库的语义搜索与全文搜索，以及对 API 接口、模块、开发模式和常见陷阱的结构化访问。
2. **管理面（Management plane）** — 通过已实现的 MCP 工具目录管理应用、基础设施、监控、密钥、备份、部署及流水线。仅限 CLI 的操作仍保持仅通过 CLI 执行。

以上内容已对照 `apps/omnitron/src/mcp/` 与 `apps/omnitron/src/commands/kb.ts` 验证。

当前的 stdio 管理服务器通过守护进程所属用户的管理级 Unix 套接字进行连接，仅适用于受信任的本地智能体宿主。在该宿主中过滤可见工具并不等同于服务端委托。在将智能体嵌入多用户 Console 之前，请参阅[智能体与委托操作](./agents.md)。

## 启动服务器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是这么简单。该服务器基于 stdio（MCP 传输格式）运行，并持续保持运行直到客户端关闭流。智能体宿主配置通常会按如下方式接入：

```jsonc
{
  "mcpServers": {
    "omnitron": {
      "command": "omnitron",
      "args":    ["kb", "mcp"]
    }
  }
}
```

具体配置因宿主（Claude Desktop、IDE 插件、自定义智能体等）而异。

## 智能体可见内容 {#what-the-agent-sees}

这两个操作面会根据当前可用状态有条件地注册：

| 工具组 | 依赖条件 | 不可用时的提示 |
| ------ | -------- | -------------- |
| `kb.*` | 已建立知识库索引（`omnitron kb index`） | “请先运行 `omnitron kb index`” |
| `apps.*` | 守护进程正在运行 | “请运行 `omnitron up` 以启动守护进程” |
| `infra.*` | 守护进程正在运行 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 守护进程正在运行 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 守护进程正在运行 | （同上） |

当依赖条件不可用时，对应的工具名称仍会作为 **UNAVAILABLE** 存根保持可见。调用该工具会返回错误，说明如何启动守护进程或为知识库建立索引；缺失的数据不会被伪装成成功的空结果返回。

## 知识库工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ---- |
| `kb.query` | 基于代码知识的语义 + 全文混合搜索，适合开放式问题。 |
| `kb.get_api` | 获取类 / 接口 / 类型的 API 接口信息——签名、装饰器、成员、继承关系 |
| `kb.get_module` | 获取模块信息：概览、规格说明、依赖项、被依赖项、常见陷阱 |
| `kb.repo_map` | 压缩的架构图谱（2–5K token）。**建议由此开始定位全局。** |
| `kb.get_pattern` | 获取带代码示例的指定命名开发模式 |
| `kb.list_patterns` | 列出所有可用的开发模式 |
| `kb.get_gotchas` | 获取已知陷阱与关键警告（修改不熟悉的代码前必看） |
| `kb.search_symbols` | 按名称或种类搜索类 / 接口 / 类型 |
| `kb.dependencies` | 获取模块的依赖关系图——依赖项与被依赖项 |
| `kb.index` | 从智能体触发（增量或全量）重建索引 |
| `kb.status` | 索引健康状态、条目数量及上次索引时间戳 |

智能体在进行修改之前，通常会先调用 `kb.repo_map`（确定方向），再调用 `kb.query`（查找目标），最后调用 `kb.get_api`（核对签名）。

## 管理工具 — 应用 {#management-tools--apps}

| 工具 | 作用 |
| ---- | ---- |
| `apps.list` | 列出受管应用清单 |
| `apps.start` | 按名称启动应用 |
| `apps.stop` | 停止应用（优雅停止，可选强制停止） |
| `apps.restart` | 先停止再启动 |
| `apps.status` | 守护进程全局状态概览 |
| `apps.logs` | 追踪日志（支持行数 + 日志级别 + 关键字过滤） |
| `apps.scale` | 将 `name` 中显式声明的 `process` 进程池调整为 `count` 个实例，直至下次重启 |
| `apps.inspect` | 对应用执行深度诊断 |

`apps.scale` 必须提供全部三个字段：`name`、`process` 以及正整数 `count`。它仅会修改已存在且显式声明的进程池；经典应用和单例进程将拒绝该操作。返回的 `ProcessInfoDto.processes` 包含所选进程池的实际观测实例数。配置本身保持不变，重启后会恢复初始规模，后续自动扩缩容也可再次调整该规模。当前属主必须支持 `processPoolResize@1`；仅更新后端并不会升级该属主。如果某个 RPC 调用结果未知，请先检查进程状态再决定是否重试。

## 管理工具 — 基础设施 {#management-tools--infra}

| 工具 | 作用 |
| ---- | ---- |
| `infra.status` | 完整的基础设施状态：容器、镜像、端口、健康状况 |
| `infra.containers` | 受管容器清单 |
| `infra.connection` | 解析逻辑服务的主机 / 端口 / 凭据 |
| `infra.start` / `infra.stop` | 启动或停止单个受管容器 |
| `infra.logs` | 追踪单个容器的日志 |
| `infra.log_stats` | 日志采集计数器（已存储、已丢弃、已缓冲） |

> 这里并没有 `infra.psql` 或 `infra.redis`。两者此前曾被列在此处，且调用的 RPC 实际上并不存在；目前没有任何服务允许执行任意 SQL 语句或 Redis 命令，是否向智能体所对接的主体开放此类能力，应由运维人员主动决策，而不是将其视为需要补齐的功能缺口。如需使用，请在宿主机上直接运行 `omnitron infra psql`，由实际输入命令的人员承担影响范围。
>
> 基础设施编排（`infra.up` / `infra.down`）同样仅限 CLI 使用：它会启停整个技术栈的容器，默认不应直接交由智能体执行。

## 管理工具 — 监控 {#management-tools--monitoring}

| 工具 | 作用 |
| ---- | ---- |
| `monitoring.snapshot` | 有界指标、告警摘要及采集丢失证据；部分数据源状态会显式标出 |
| `metrics.series` | 指定应用/指标名称及有界历史时间窗口的时序数据 |
| `alerts.active` | 读取最多 100 条触发中的告警，且不会将其确认 |
| `health.check` | 对单个应用执行主动探针检查；省略 `app` 时检查整个平台 |
| `metrics.get` | 聚合指标快照 |
| `metrics.app` | 单应用指标 |
| `logs.query` | 查询已存储日志。全文过滤参数为 `search`；支持 `limit` / `offset` 分页 |
| `logs.tail` | 获取最新日志条目，按由旧到新排序——可通过轮询实现准实时查看 |
| `logs.stats` | 获取精确的已存储记录计数；可能会扫描大型归档，请避免频繁轮询 |

## 管理工具 — 控制面 {#management-tools--control-plane}

| 工具 | 作用 |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 技术栈生命周期管理 |
| `project.list` / `project.scan` / `project.apps` | 项目注册表 |
| `secret.list` / `secret.get` / `secret.set` | 密钥管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 数据库备份 |
| `deploy.history` | 保留的历史应用操作记录；部署请通过带显式 `release` 参数的 `stack.start` 执行 |
| `fleet.status` / `fleet.summary` | 集群节点与计数统计 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod 查看与扩缩容 |
| `pipeline.list` / `pipeline.run` / `pipeline.status` | 管理员级 Xec 自动化；执行 run 需传入已审阅定义中的 `expectedRevision` |

以下工具被刻意不予提供：`stack.create`（创建技术栈应通过 `omnitron stack create` 执行，配置失误会导致基础设施处于孤立悬挂状态）、`deploy.build`、`cluster.status`、`fleet.health` 以及两个 `webapp.*` 工具——控制台由本地运行 Docker 的 CLI 命令管理，背后并无常驻服务端点。

请以已注册的 `tools/list` 响应作为实时工具目录，其内容取决于当前进程可用的守护进程与知识库服务。强类型处理程序会调用现有的 RPC 方法，而不会假定每条 CLI 命令都对应一个服务端点。

有关查询上限、权限边界及取消行为的说明，请参阅[有界监控证据](./observability.md#bounded-queries-and-agent-evidence)与 [Xec 自动化](./automation.md)。

## 知识库索引生命周期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

索引存储在 `~/.omnitron/kb.db`（SurrealKV）中，数据模型包含：

- **符号（Symbols）** — 类、接口、类型、函数、枚举
- **模块（Modules）** — 包含概览、依赖项和常见陷阱的包信息
- **模式（Patterns）** — 规范的开发模式方案
- **陷阱（Gotchas）** — 每个模块的已知陷阱
- **文档（Docs）** — 与符号一同建立索引的长篇 Markdown 文档

混合搜索结合了以下两种能力：
- 针对名称与文档的全文 BM25 检索
- 面向“开放式问题”场景的语义向量检索（可用时启用）

执行 `omnitron kb index` 时会同步更新这两类索引。

## Monorepo 索引策略 {#indexing-strategy-for-a-monorepo}

重建索引默认采用增量模式（基于清单缓存），因此在完成一批编辑后直接执行 `omnitron kb index` 开销极低——你可以将其接入 pre-commit 钩子，或在修改公共接口后手动运行。对于 CI 或生产环境读取场景：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

全量重建索引是幂等且有界的——即便在大型代码库中通常也只需几分钟。

环境变量 `OMNITRON_ROOT` 用于指定索引根目录（默认为 `cwd`）。当从项目目录外部运行 MCP 服务器时，该变量非常有用。

## 编写工具（扩展 MCP） {#tool-authoring-extend-mcp}

工具定义位于 `apps/omnitron/src/mcp/tool-groups/` 目录下。每个工具组都会导出一个工厂函数：

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { IMcpToolDef } from '../types.js';

export function createMyTools(daemonClient: any): IMcpToolDef[] {
  return [{
    name: 'mything.do',
    description: 'Do the thing. Use when X.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'What to target' },
      },
      required: ['target'],
    },
    // Return a raw value — the bridge wraps it into the
    // MCP { content: [{ type: 'text', text }] } envelope for you.
    handler: async ({ target }) => {
      return daemonClient.someService.someMethod({ target });
    },
  }];
}
```

在 `kb mcp` 命令（`apps/omnitron/src/commands/kb.ts`）中进行注册：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

工具定义接口为 `IMcpToolDef`（位于 `apps/omnitron/src/mcp/types.ts`）；现有的工具组工厂函数（`createKbTools`、`createAppsTools` 等）均接收以宽松类型 `any` 传入的相关客户端或服务。处理函数直接返回原始对象或字符串即可——`McpBridge` 会将其 `JSON.stringify` 并包装进 `{ content: [...] }` 信封中；请勿自行构造该信封，否则会导致双重编码。

`description` 字段是**智能体用来决定是否调用该工具的依据**，请务必编写得具体明确。

## 供智能体调用的工具最佳实践 {#best-practices-for-agent-callable-tools}

- **原子操作。** 一个工具只做一件事、产生一个确定结果——不要把“deploy + scale + restart”捆绑进同一个工具。
- **尽量保证幂等。** 智能体在遇到瞬时失败时会自动重试；非幂等工具容易引发重复执行导致的异常。
- **严格定义输入模式。** 使用带有 `required` 和 `enum` 约束的 JSON Schema，从而收窄智能体的出错范围。
- **返回描述性错误信息。** 当工具调用失败时，返回清晰明确的提示以便智能体自行恢复（例如：“App not found. Available: api, worker, scheduler.”）。
- **采用先读后写模式。** 为每个 `do` 类操作配套提供 `list` / `status` 查询工具——智能体会在执行前先检查状态。
- **限制危险副作用。** 会销毁数据的工具（如 `infra.down --volumes`、`backup.restore`）应当要求显式传入确认标志。

## 鉴权模型 {#auth-model}

MCP 服务器**继承本地 Unix 套接字的信任边界**。`kb mcp` 命令不接受任何连接参数——它始终构造一个与 `~/.omnitron/daemon.sock` 通信的本地守护进程客户端（`createDaemonClient()`）。只要智能体进程能够访问该套接字，就会以管理员身份运行（与 CLI 模型一致）。以不同操作系统用户身份运行的不同进程，会连接到不同的守护进程，从而拥有不同的权限范围。

> **目前不支持远程 / TCP MCP 传输。** `kb mcp` 没有 `--daemon-url` 或 `--token` 选项，服务器无法指向远程守护进程。如需控制远程主机，请（通过 SSH 会话或在容器内部）**直接在该主机上**运行 MCP 服务器以访问其本地套接字，并据此约束智能体的操作系统级访问权限。

请使智能体的权限与其预期职责范围相匹配。由于本地套接字访问实际上等同于管理员权限，最有效的控制手段就是限定 MCP 服务器运行的*位置*以及它所能触达的*主机*守护进程。

## 常见智能体工作流 {#common-agent-workflows}

### “X 是做什么的？” {#what-does-x-do}

1. `kb.repo_map` → 确定方向
2. `kb.query "X"` → 查找相关条目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 查看详情
4. 智能体根据结果作答

### “平台当前健康吗？” {#is-the-platform-healthy}

1. `apps.status` → 守护进程概览
2. `health.check` → 综合健康检查
3. `metrics.get` → CPU/内存聚合指标
4. `apps.logs` → 过滤近期错误日志
5. 智能体进行汇总

### “修复这次失败的部署” {#fix-this-failing-deploy}

1. `deploy.status <runId>` → 定位失败原因
2. `apps.logs <appName> --level error --grep deploy` → 获取上下文日志
3. `kb.get_gotchas <appName>` → 查询已知问题
4. `apps.inspect <appName>` → 检查实时状态
5. 智能体提出修复方案；由操作人员确认

### “搭建一个新应用脚手架” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 获取规范脚手架模式
2. `kb.get_module "<related-app>"` → 参考相似示例
3. 智能体生成文件；由操作人员审阅

## 成本与延迟 {#cost-and-latency}

- 向守护进程发起的**工具调用**几乎没有额外开销（Unix 套接字 RPC）。
- 启用语义搜索的**知识库查询**会加载嵌入模型——冷启动会增加 1-2 秒耗时；后续查询均为亚秒级。
- **MCP 服务器本身**非常轻量（常驻内存约 50-100 MB）。

请将其作为智能体会话的常驻伴随进程运行；每次提示词都重启会带来明显的延迟。

## 反模式 {#anti-patterns}

- 不加思考地**在生产环境守护进程套接字旁运行 MCP 服务器**。本地套接字访问具有管理员权限——请将服务器部署在开发/预发布主机上，或为破坏性工具设置操作员确认门槛，因为当前 MCP 接口尚不支持按令牌划分角色作用域。
- 在基于 MCP 进行代码审查前，在 CI 中**跳过 `kb index`**。过时的知识库会让智能体自信地给出错误结论。
- **以原子方式执行多项操作的工具。** 智能体无法对部分成功的操作进行重试；守护进程最终会处于半应用状态。
- **不先查询列表就直接执行变更的工具。** 当智能体在操作前能看到当前状态时，其表现会更好。
- **通用的“执行 SQL”/“运行命令”工具。** 影响范围广、难以审计，且智能体难以正确使用。粒度聚焦、面向特定领域的工具才是更好的选择。

## 另请参阅 {#see-also}

- [CLI / 知识库](./cli.md#knowledge-base-mcp)
- [配置](./configuration.md) — 守护进程配置
- [守护进程 / 鉴权流程](./daemon.md#auth-flow) — 本地 Unix 套接字信任模型
- [最佳实践](./best-practices.md)
