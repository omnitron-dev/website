---
sidebar_position: 15
id: "zh/omnitron/mcp"
slug: "/zh/docs/omnitron/mcp"
title: "MCP + 知识库"
description: "通过 Model Context Protocol 实现 AI 智能体集成——知识库与管理工具。"
locale: "zh"
canonicalId: "omnitron/mcp"
canonicalSha256: "e4752ccec6822a5d"
---

# MCP + 知识库 {#mcp-knowledge-base}

Omnitron 内置了一个 Model Context Protocol 服务器，向 AI 智能体（Claude、IDE 助手、CI 机器人、代码审查智能体）开放**两个操作面**：

1. **知识库（Knowledge base）** — 覆盖整个代码库的语义 + 全文搜索，以及对 API 接口面、模块、开发模式和常见陷阱的结构化访问。
2. **管理面（Management plane）** — 通过已实现的 MCP 工具目录管理应用、基础设施、监控、密钥、备份、部署和流水线。仅限 CLI 的操作仍仅通过 CLI 提供。

已根据 `apps/omnitron/src/mcp/` 和 `apps/omnitron/src/commands/kb.ts` 验证。

当前的 stdio 管理服务器通过守护进程所有者的管理级 Unix 套接字进行连接。它仅适用于受信任的本地智能体宿主环境。在该宿主中过滤可见工具并不等同于服务端委派。在将智能体嵌入多用户 Console 之前，请参阅[智能体与委派操作](./agents.md)。

## 启动服务器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是这么简单。该服务器运行在 stdio（MCP 传输协议格式）上，并会持续运行直到客户端关闭流。智能体宿主配置通常按如下方式接入：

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

具体配置因宿主而异（Claude Desktop、IDE 插件、自定义智能体）。

## 智能体可见内容 {#what-the-agent-sees}

两个操作面会根据当前可用条件按需注册：

| 工具组 | 前置条件 | 不可用时 |
| ------ | -------- | -------- |
| `kb.*` | 已建立知识库索引（`omnitron kb index`） | 返回错误 "Run `omnitron kb index` first"（请先运行 `omnitron kb index`） |
| `apps.*` | 守护进程正在运行 | 返回错误 "Run `omnitron up` to start the daemon"（请运行 `omnitron up` 启动守护进程） |
| `infra.*` | 守护进程正在运行 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 守护进程正在运行 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 守护进程正在运行 | （同上） |

当某项依赖不可用时，对应的工具名称仍会作为 **UNAVAILABLE**（不可用）存根保持可见。调用该工具时会返回一条错误消息，说明如何启动守护进程或为知识库建立索引。缺失的数据不会被伪装成成功的空结果。

## 知识库工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ---- |
| `kb.query` | 对代码知识进行语义 + 全文混合检索，适合开放式问题。 |
| `kb.get_api` | 获取类 / 接口 / 类型的 API 接口面——签名、装饰器、成员及继承关系 |
| `kb.get_module` | 获取模块信息：概述、规范、依赖项、被依赖方及常见陷阱 |
| `kb.repo_map` | 精简版架构图谱（2–5K token）。**建议从这里开始熟悉全局。** |
| `kb.get_pattern` | 获取包含代码示例的指定开发模式 |
| `kb.list_patterns` | 列出所有可用的开发模式 |
| `kb.get_gotchas` | 获取已知陷阱与关键警告（修改不熟悉的代码前必看） |
| `kb.search_symbols` | 按名称或类型检索类 / 接口 / 类型 |
| `kb.dependencies` | 获取模块的依赖关系图——上游依赖与下游被依赖方 |
| `kb.index` | 从智能体触发（增量或全量）重新索引 |
| `kb.status` | 查看索引健康状态、条目数量与上次索引时间戳 |

在动手修改代码之前，智能体通常会先调用 `kb.repo_map`（理清全局结构），接着用 `kb.query`（定位目标），最后用 `kb.get_api`（核对签名）。

## 管理工具 —— 应用 {#management-tools--apps}

| 工具 | 作用 |
| ---- | ---- |
| `apps.list` | 列出受管应用清单 |
| `apps.start` | 按名称启动应用 |
| `apps.stop` | 停止应用（优雅停止 + 可选强制停止） |
| `apps.restart` | 停止并重新启动 |
| `apps.status` | 查看守护进程全局概览 |
| `apps.logs` | 追踪尾部日志（支持行数、日志级别和正则过滤） |
| `apps.scale` | 将 `name` 中显式声明的 `process` 进程池调整为 `count` 个实例，持续至重启为止 |
| `apps.inspect` | 对应用执行深度诊断 |

`apps.scale` 必须同时提供三个字段：`name`、`process` 以及正整数 `count`。它只会调整已声明的现有进程池；经典应用和单例应用会拒绝此操作。返回的 `ProcessInfoDto.processes` 包含所选进程池的实测规模。配置本身保持不变，重启后会恢复为初始规模，且后续自动扩缩容仍可对其进行调整。当前进程所有者必须支持 `processPoolResize@1`；仅更新后端并不会升级该所有者。如果某个 RPC 调用结果未知，请先检查进程状态再重试。

## 管理工具 —— 基础设施 {#management-tools--infra}

| 工具 | 作用 |
| ---- | ---- |
| `infra.status` | 查看完整基础设施状态：容器、镜像、端口、健康状态 |
| `infra.containers` | 列出受管容器清单 |
| `infra.connection` | 获取逻辑服务解析后的主机 / 端口 / 凭据 |
| `infra.start` / `infra.stop` | 启动或停止单个受管容器 |
| `infra.logs` | 追踪单个容器的尾部日志 |
| `infra.log_stats` | 查看日志采集计数器（已存储、已丢弃、已缓冲） |

> 目前并没有 `infra.psql` 或 `infra.redis`。此前文档中曾列出这两个工具，但它们调用的 RPC 并不存在；目前没有任何服务会执行任意 SQL 语句或 Redis 命令，是否要添加一个可由智能体通信方触达的此类接口属于运维人员的架构决策，而非待填补的功能缺口。请在宿主机上使用 `omnitron infra psql`，这样影响范围仅限于正在输入命令的操作者本人。
>
> 基础设施编排（`infra.up` / `infra.down`）同样仅限 CLI 使用：它会启停整个技术栈的容器，默认不应将其交给智能体执行。

## 管理工具 —— 监控 {#management-tools--monitoring}

| 工具 | 作用 |
| ---- | ---- |
| `monitoring.snapshot` | 有界指标、告警摘要及采集丢数证据；部分数据源状态会显式标出 |
| `metrics.series` | 指定明确的应用/指标名称与有界历史时间窗口 |
| `alerts.active` | 读取最多 100 条正在触发的告警（不执行确认操作） |
| `health.check` | 对单个应用执行主动探测；省略 `app` 时探测整个平台 |
| `metrics.get` | 获取聚合指标快照 |
| `metrics.app` | 获取单个应用的指标 |
| `logs.query` | 查询已存储日志。全文过滤参数为 `search`；使用 `limit` / `offset` 分页 |
| `logs.tail` | 获取最新日志条目（按从旧到新排序）——可通过轮询实现准实时查看 |
| `logs.stats` | 获取已存储记录的精确数量；可能会扫描大型归档，请避免频繁轮询 |

## 管理工具 —— 控制面 {#management-tools--control-plane}

| 工具 | 作用 |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 技术栈生命周期管理 |
| `project.list` / `project.scan` / `project.apps` | 项目注册表 |
| `secret.list` / `secret.get` / `secret.set` | 密钥管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 数据库备份 |
| `deploy.history` | 保留的旧版应用操作记录；部署请通过传入显式 `release` 的 `stack.start` 执行 |
| `fleet.status` / `fleet.summary` | 集群节点状态与数量统计 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod 查询与扩缩容 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理员级 Xec 自动化；`pipeline.run` 和 `pipeline.prepare` 需要传入已审核定义中的 `expectedRevision` |

以下工具刻意未予提供：`stack.create`（创建技术栈应使用 `omnitron stack create`，一旦出错会使基础设施处于孤立无主状态）、`deploy.build`、`cluster.status`、`fleet.health` 以及两个 `webapp.*` 工具——Console 由在本地运行 Docker 的 CLI 命令管理，背后并没有独立服务。

请以已注册的 `tools/list` 响应作为实时工具目录，它会取决于当前进程可用的守护进程和知识库服务。强类型处理程序直接调用现有的 RPC 方法，而不会假定每个 CLI 命令都对应一个服务端点。

有关查询上限、权限范围与取消行为的说明，请参阅[有界监控证据](./observability.md#bounded-queries-and-agent-evidence)与 [Xec 自动化](./automation.md)。

## 知识库索引生命周期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

索引存储在 `~/.omnitron/kb.db`（SurrealKV）。数据结构包含：

- **Symbols（符号）** — 类、接口、类型、函数、枚举
- **Modules（模块）** — 包含概述、依赖关系和常见陷阱的包
- **Patterns（模式）** — 规范的开发实践范式
- **Gotchas（陷阱）** — 每个模块的已知问题与注意事项
- **Docs（文档）** — 与符号一同建立索引的长篇 Markdown 文档

混合检索结合了：
- 针对名称和文档的全文 BM25 检索
- 语义向量嵌入（若可用），用于应对"开放式问题"类查询

两种索引均会在执行 `omnitron kb index` 时同步更新。

## Monorepo 索引策略 {#indexing-strategy-for-a-monorepo}

默认情况下，重建索引是增量的（基于清单缓存），因此在一批修改后直接运行 `omnitron kb index` 开销极低——你可以将其接入 pre-commit 钩子，或在修改公共接口面后手动运行。对于 CI / 生产环境读取：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

全量重建索引是幂等且耗时有界的——即使在大型代码库上通常也只需几分钟。

`OMNITRON_ROOT` 环境变量用于指定被索引的根目录（默认为 `cwd`）。当从项目目录外部运行 MCP 服务器时，这非常有用。

## 编写工具（扩展 MCP） {#tool-authoring-extend-mcp}

工具定义位于 `apps/omnitron/src/mcp/tool-groups/` 目录下。每个工具组导出一个工厂函数：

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

在 `kb mcp` 命令（`apps/omnitron/src/commands/kb.ts`）中注册：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

工具定义接口为 `IMcpToolDef`（位于 `apps/omnitron/src/mcp/types.ts`）；现有的工具组工厂函数（`createKbTools`、`createAppsTools` 等）均接收以宽松类型 `any` 标注的相关客户端或服务。处理函数直接返回原始对象或字符串即可——`McpBridge` 会对其执行 `JSON.stringify` 并包装进 `{ content: [...] }` 信封结构中；请勿自行构造该信封，否则会导致双重编码。

`description` 字段是**智能体用来判断是否调用该工具的依据**，请务必写得具体明确。

## 智能体可调用工具的最佳实践 {#best-practices-for-agent-callable-tools}

- **原子化操作。** 一个工具只做一件事——不要把"部署 + 扩缩容 + 重启"打包进同一个工具。
- **尽可能保持幂等。** 智能体在遇到瞬态故障时会重试；非幂等工具会导致重复执行问题。
- **严格的输入模式（Schema）。** 使用带有 `required` 和 `enum` 约束的 JSON Schema，缩小智能体出错的范围。
- **具有描述性的错误信息。** 工具失败时返回清晰的提示，以便智能体自行恢复（例如："App not found. Available: api, worker, scheduler."）。
- **先读后写模式。** 为每个执行类操作提供对应的 `list` / `status` 工具——让智能体在行动前先检查状态。
- **限制危险副作用。** 会变更或覆盖持久化数据的工具（如 `backup.restore`、`stack.stop`）应要求显式确认标志或经过审核的摘要（digest）。

## 鉴权模型 {#auth-model}

MCP 服务器**继承本地 Unix 套接字的信任边界**。`kb mcp` 命令不接受任何连接参数——它始终构造一个本地守护进程客户端（`createDaemonClient()`）与 `~/.omnitron/daemon.sock` 通信。只要智能体进程能够访问该套接字，它就拥有管理员权限（与 CLI 模型一致）。以不同操作系统用户身份运行的进程会对应不同的守护进程和不同的权限作用域。

> **目前不支持远程/TCP MCP 传输。** `kb mcp` 没有 `--daemon-url` 或 `--token` 选项，服务器无法指向远程守护进程。如需驱动远程主机，请在**该远程主机上**运行 MCP 服务器（通过 SSH 会话或在其容器内部），使其访问当地的本地套接字，并相应限制智能体的操作系统级访问权限。

请让智能体的能力与其预期职责范围相匹配。由于访问本地套接字实质上等同于拥有管理员权限，最有效的控制手段在于控制**在何处**运行 MCP 服务器，以及它能访问**哪台主机**的守护进程。

## 常见智能体工作流 {#common-agent-workflows}

### “X 是做什么的？” {#what-does-x-do}

1. `kb.repo_map` → 定位全局
2. `kb.query "X"` → 查找相关条目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 获取详细信息
4. 智能体根据结果作答

### “平台是否健康？” {#is-the-platform-healthy}

1. `apps.status` → 查看守护进程概览
2. `health.check` → 查看综合健康状态
3. `metrics.get` → 获取 CPU/内存聚合指标
4. `apps.logs` → 筛选近期错误日志
5. 智能体进行汇总

### “修复此次失败的部署” {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（配合 `stack.status` 查看实时栈状态）→ 确定失败环节
2. `apps.logs <appName> --level error --grep deploy` → 获取上下文日志
3. `kb.get_gotchas <appName>` → 查看已知问题
4. `apps.inspect <appName>` → 检查实时状态
5. 智能体提出修复方案；操作员确认

### “创建新应用脚手架” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 获取标准脚手架模板
2. `kb.get_module "<related-app>"` → 参考相似示例
3. 智能体生成文件；操作员审核

## 开销与延迟 {#cost-and-latency}

- 面向守护进程的**工具调用**几乎没有额外开销（基于 Unix 套接字 RPC）。
- 启用语义搜索的**知识库查询**需要加载嵌入模型——冷启动会增加 1–2 秒延迟，后续查询均在亚秒级完成。
- **MCP 服务器本身**非常轻量（常驻内存约 50–100 MB）。

建议将其作为智能体会话的常驻伴随进程运行；每次提示词请求都重启该进程会带来明显的延迟。

## 反模式 {#anti-patterns}

- **未加考量便将 MCP 服务器运行在生产环境的守护进程套接字旁。**本地套接字访问具备管理员权限——请将服务器保留在开发或预发布主机上，或者对破坏性工具设置操作员确认门槛，因为当前 MCP 接口尚未支持按令牌划分角色权限。
- **在基于 MCP 的代码审查前，于 CI 中跳过 `kb index`。**陈旧的知识库会让智能体言之凿凿地给出错误结论。
- **以原子方式一次执行多项操作的工具。**智能体无法对部分成功的操作进行重试，最终会导致守护进程处于半生效状态。
- **未经列出直接执行变更的工具。**智能体在执行操作前若能先查看当前状态，表现会更加可靠。
- **泛化的“执行 SQL”/“运行命令”工具。**影响范围过大、难以审计，且智能体很难正确使用。粒度精细的特定领域工具才是更优选择。

## 另请参阅 {#see-also}

- [CLI / 知识库](./cli.md#knowledge-base-mcp)
- [配置](./configuration.md) — 守护进程配置
- [守护进程 / 认证流程](./daemon.md#auth-flow) — 本地 Unix 套接字信任模型
- [最佳实践](./best-practices.md)
