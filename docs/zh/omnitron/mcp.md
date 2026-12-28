---
sidebar_position: 15
id: "zh/omnitron/mcp"
slug: "/zh/docs/omnitron/mcp"
title: "MCP + 知识库"
description: "通过模型上下文协议（MCP）实现 AI 代理集成 — 知识库与管理工具。"
locale: "zh"
canonicalId: "omnitron/mcp"
canonicalSha256: "b52a8eb557c65cff"
---

# MCP + 知识库 {#mcp-knowledge-base}

Omnitron 内置了一个模型上下文协议（Model Context Protocol，MCP）服务器，向 AI 代理（Claude、IDE 助手、CI 机器人、代码审查代理）暴露**两个操作面**：

1. **知识库** — 跨代码库的语义 + 全文检索，以及对 API 接口、模块、开发模式和常见陷阱的结构化访问。
2. **管理平面** — 通过已实现的 MCP 工具目录管理应用、基础设施、监控、密钥、备份、部署和流水线。仅限 CLI 的操作仍保持为仅限 CLI。

已根据 `apps/omnitron/src/mcp/` 和 `apps/omnitron/src/commands/kb.ts` 验证。

当前的 stdio 管理服务器通过守护进程所有者的管理用 Unix 套接字进行连接，仅适用于受信任的本地代理宿主环境。在该宿主环境中过滤可见工具并不等同于服务端委托。在多用户控制台中嵌入代理之前，请先参阅[代理与委托操作](./agents.md)。

## 启动服务器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是这么简单。该服务器通过 stdio（MCP 传输格式）运行，并持续保持运行直到客户端关闭流。代理宿主配置通常按如下方式接入：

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

具体配置因宿主而异（Claude Desktop、IDE 插件、自定义代理）。

## 代理可见内容 {#what-the-agent-sees}

两个操作面会根据当前可用状态进行条件注册：

| 工具组 | 前置条件 | 不可用时 |
| ---------- | -------- | ---------------- |
| `kb.*` | 已建立知识库索引（`omnitron kb index`） | “请先运行 `omnitron kb index`” |
| `apps.*` | 守护进程正在运行 | “请运行 `omnitron up` 启动守护进程” |
| `infra.*` | 守护进程正在运行 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 守护进程正在运行 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `cluster.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 守护进程正在运行 | （同上） |

当某项依赖不可用时，对应的工具名称仍会作为 **UNAVAILABLE** 存根保持可见。调用这些工具会返回一条错误，说明如何启动守护进程或为知识库建立索引；缺失的数据不会被伪装成成功的空结果。

## 知识库工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ------- |
| `kb.query` | 针对代码知识的语义 + 全文混合检索，适合开放式问题。 |
| `kb.get_api` | 获取类 / 接口 / 类型的 API 接口信息 — 签名、装饰器、成员、继承关系 |
| `kb.get_module` | 获取模块信息：概览、规范、依赖项、被依赖项、常见陷阱 |
| `kb.repo_map` | 压缩的架构地图（2-5K tokens）。**建议从这里开始了解整体结构。** |
| `kb.get_pattern` | 获取某个具名开发模式及其代码示例 |
| `kb.list_patterns` | 列出所有可用的开发模式 |
| `kb.get_gotchas` | 获取已知陷阱与关键警告（修改不熟悉的代码前必不可少） |
| `kb.search_symbols` | 按名称或类型搜索类 / 接口 / 类型 |
| `kb.dependencies` | 获取模块的依赖图 — 所依赖的模块 + 依赖它的模块 |
| `kb.index` | 从代理侧触发（增量或全量）重建索引 |
| `kb.status` | 索引健康状态、条目数量、上次索引时间戳 |

在做出修改之前，代理通常先调用 `kb.repo_map`（定位全局），再调用 `kb.query`（查找目标），最后调用 `kb.get_api`（验证签名）。

## 管理工具 — 应用 {#management-tools--apps}

| 工具 | 作用 |
| ---- | ------ |
| `apps.list` | 受管应用清单 |
| `apps.start` | 按名称启动应用 |
| `apps.stop` | 停止应用（优雅停止 + 可选强制停止） |
| `apps.restart` | 停止后重新启动 |
| `apps.status` | 守护进程全局概览 |
| `apps.logs` | 实时查看尾部日志（行数 + 日志级别 + grep 过滤） |
| `apps.scale` | 将 `name` 中显式声明的 `process` 池调整为 `count` 个实例，直到下次重启 |
| `apps.inspect` | 针对单个应用的深度诊断 |

`apps.scale` 要求同时提供三个字段：`name`、`process` 以及正整数 `count`。它仅修改已声明的现有进程池；经典应用和单例应用会拒绝此操作。返回的 `ProcessInfoDto.processes` 包含所选进程池的实测规模。配置本身保持不变，重启后会恢复其初始规模，后续自动扩缩容也可以继续调整该规模。当前执行所有者必须支持 `processPoolResize@1`；仅更新后端并不会升级该执行所有者。如果某次 RPC 的结果未知，请在重试前先检查进程状态。

## 管理工具 — 基础设施 {#management-tools--infra}

| 工具 | 作用 |
| ---- | ------ |
| `infra.status` | 完整的基础设施状态：容器、镜像、端口、健康状况 |
| `infra.containers` | 受管容器清单 |
| `infra.connection` | 解析逻辑服务的主机 / 端口 / 凭据 |
| `infra.start` / `infra.stop` | 启动或停止单个受管容器 |
| `infra.logs` | 查看单个容器的尾部日志 |
| `infra.log_stats` | 日志采集计数器（已存储、已丢弃、已缓冲） |

> 平台并未提供 `infra.psql` 或 `infra.redis`。这两个工具此前曾列在此处，但它们调用的 RPC 并不存在；目前没有任何服务会执行任意 SQL 语句或 Redis 命令，是否添加可供代理对话方访问的此类服务应由运维人员决定，而非当作缺失的功能去补齐。请在宿主机上使用 `omnitron infra psql`，其影响范围仅限于正在输入命令的操作者本人。
>
> 资源编排（`infra.up` / `infra.down`）同样仅限 CLI 使用：它会启停整个技术栈的容器，默认情况下不应交给代理执行。

## 管理工具 — 监控 {#management-tools--monitoring}

| 工具 | 作用 |
| ---- | ------ |
| `monitoring.snapshot` | 有界指标、告警摘要以及采集丢失证据；部分数据源状态会显式标出 |
| `metrics.series` | 指定应用/指标名称与有界历史时间窗口的时间序列 |
| `alerts.active` | 读取最多 100 条触发中的告警，但不进行确认 |
| `health.check` | 对单个应用执行主动探测；省略 `app` 时探测整个平台 |
| `metrics.get` | 聚合指标快照 |
| `metrics.app` | 单应用指标 |
| `logs.query` | 查询已存储日志。全文过滤参数为 `search`；使用 `limit` / `offset` 分页 |
| `logs.tail` | 获取最新日志条目，按从旧到新排序 — 可轮询以实现准实时查看 |
| `logs.stats` | 精确统计已存储记录数；可能会扫描大型归档，请避免频繁轮询 |

## 管理工具 — 控制平面 {#management-tools--control-plane}

| 工具 | 作用 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 技术栈生命周期管理 |
| `project.list` / `project.scan` / `project.apps` | 项目注册表 |
| `secret.list` / `secret.get` / `secret.set` | 密钥管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 数据库备份 |
| `deploy.history` | 保留的旧版应用操作记录；请通过带有显式 `release` 的 `stack.start` 进行部署 |
| `fleet.status` / `fleet.summary` | 集群节点及数量统计 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod 查看与扩缩容 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理员 Xec 自动化；`pipeline.run` 和 `pipeline.prepare` 需要来自已审阅定义的 `expectedRevision` |

平台刻意未提供以下工具：`stack.create`（技术栈创建通过 `omnitron stack create` 完成，一旦出错容易导致基础设施处于孤立状态）、`deploy.build`、`cluster.status`、`fleet.health` 以及两个 `webapp.*` 工具 — 控制台由本地运行 Docker 的 CLI 命令管理，背后并没有对应的服务端接口。

请以已注册的 `tools/list` 响应作为实时工具目录，它会取决于当前进程可用的守护进程与知识库服务。类型化处理程序调用的是现有 RPC 方法，而不是假设每条 CLI 命令都有对应的服务端接口。

有关限制、权限及取消行为，请参阅[有界监控证据](./observability.md#bounded-queries-and-agent-evidence)与[Xec 自动化](./automation.md)。

## 知识库索引生命周期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health, entry counts, last-indexed timestamp
omnitron kb query "<question>" # one-shot query (test the index)
```

索引存储在 `~/.omnitron/kb.db`（SurrealKV）中。数据结构包含：

- **符号** — 类、接口、类型、函数、枚举
- **模块** — 包含概览、依赖项和常见陷阱的包信息
- **模式** — 标准的开发实践方案
- **常见陷阱** — 每个模块的已知问题与注意事项
- **文档** — 与符号一同建立索引的长篇 Markdown 文档

混合检索结合了以下两种方式：
- 基于名称与文档的全文 BM25 检索
- 面向“开放式问题”场景的语义向量检索（当可用时）

两个索引都会在执行 `omnitron kb index` 时一并更新。

## Monorepo 索引策略 {#indexing-strategy-for-a-monorepo}

索引重建默认采用增量方式（基于清单缓存），因此在一批代码修改后直接运行 `omnitron kb index` 的开销很低 — 可以将其接入 pre-commit 钩子，或在更改公共接口后手动运行。对于 CI 或生产环境只读场景：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

全量重建索引具有幂等性且耗时有界 — 即使在大型代码库上通常也只需数分钟。

`OMNITRON_ROOT` 环境变量用于指定被索引的根目录（默认为 `cwd`），在项目目录之外运行 MCP 服务器时非常有用。

## 工具编写（扩展 MCP） {#tool-authoring-extend-mcp}

工具位于 `apps/omnitron/src/mcp/tool-groups/` 目录下，每个工具组导出一个工厂函数：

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

在 `kb mcp` 命令中注册该工具组（`apps/omnitron/src/commands/kb.ts`）：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

工具定义接口为 `IMcpToolDef`（位于 `apps/omnitron/src/mcp/types.ts`）；现有的工具组工厂函数（`createKbTools`、`createAppsTools` 等）均将相关的客户端或服务作为宽松类型的 `any` 接收。处理函数返回原始对象或字符串 — `McpBridge` 会对其进行 `JSON.stringify` 并包装到 `{ content: [...] }` 信封结构中；请勿自行构造该信封结构，否则会导致双重编码。

`description` 字段是**代理用来判断是否调用该工具的依据**，请务必编写得具体明确。

## 代理可调用工具的最佳实践 {#best-practices-for-agent-callable-tools}

- **原子操作。** 一个工具只对应一个明确结果 — 不要将“部署 + 扩缩容 + 重启”捆绑到同一个工具中。
- **尽可能保持幂等。** 代理在遇到瞬时失败时会重试；非幂等工具容易引发重复执行类问题。
- **严格的输入模式。** 使用带有 `required` 和 `enum` 约束的 JSON Schema，缩小代理出错的可能范围。
- **清晰的错误描述。** 工具失败时返回明确的提示信息，以便代理自行恢复（例如：“App not found. Available: api, worker, scheduler.”）。
- **先读后写模式。** 为每个执行类操作提供对应的 `list` / `status` 工具 — 代理会在行动前先进行检查。
- **限制高危副作用。** 会变更或覆盖持久化数据的工具（`backup.restore`、`stack.stop`）应要求提供显式的确认标志或经过审阅的摘要。

## 鉴权模型 {#auth-model}

MCP 服务器**继承本地 Unix 套接字的信任关系**。`kb mcp` 命令不接受任何连接参数 — 它始终构建一个连接到 `~/.omnitron/daemon.sock` 的本地守护进程客户端（`createDaemonClient()`）。只要代理进程能够访问该套接字，它就会以管理员身份运行（与 CLI 模型相同）。以不同操作系统用户身份运行的不同进程会访问不同的守护进程，从而拥有不同的作用域。

> **目前暂不支持远程/TCP MCP 传输。** `kb mcp` 没有 `--daemon-url` 或 `--token` 选项，服务器无法指向远程守护进程。若要控制远程主机，请**在该主机上**（通过 SSH 会话或在其容器内部）运行 MCP 服务器，使其访问当地的本地套接字，并据此限制代理在操作系统层面的访问权限。

请使代理的权限与其预期作用域相匹配。由于本地套接字访问实际上等同于管理员权限，最有效的控制手段在于限制在**何处**运行 MCP 服务器以及它能够访问**哪台主机**的守护进程。

## 常见智能体工作流 {#common-agent-workflows}

### “X 的作用是什么？” {#what-does-x-do}

1. `kb.repo_map` → 了解项目结构
2. `kb.query "X"` → 查找相关条目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 获取详细信息
4. 智能体根据结果作答

### “平台运行是否健康？” {#is-the-platform-healthy}

1. `apps.status` → 守护进程概览
2. `health.check` → 综合健康检查
3. `metrics.get` → CPU/内存汇总指标
4. `apps.logs` → 过滤近期错误日志
5. 智能体进行汇总

### “修复这次失败的部署” {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（以及用于查看实时技术栈状态的 `stack.status`）→ 确定失败环节
2. `apps.logs <appName> --level error --grep deploy` → 获取上下文
3. `kb.get_gotchas <appName>` → 查看已知问题
4. `apps.inspect <appName>` → 查看实时状态
5. 智能体提出修复方案；操作员确认

### “生成新应用脚手架” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 标准脚手架
2. `kb.get_module "<related-app>"` → 相似示例
3. 智能体生成文件；操作员审核

## 成本与延迟 {#cost-and-latency}

- 针对守护进程的**工具调用**几乎无开销（Unix socket
  RPC）。
- 启用语义搜索的 **KB 查询**会加载嵌入模型——冷启动会增加
  1-2 秒延迟；后续查询可在亚秒级完成。
- **MCP 服务器本身**非常轻量（常驻内存约 50-100 MB）。

请将其作为智能体会话的常驻伴随进程运行；每次提示词请求都重启该服务会带来明显的延迟。

## 反模式 {#anti-patterns}

- 不加思索地**将 MCP 服务器运行在生产环境守护进程 socket 旁**。
  本地 socket 访问具备管理员权限——请将服务器保留在开发/预发布主机上，
  或者对破坏性工具设置操作员确认门槛，因为目前 MCP 接口尚不支持按令牌划分角色权限范围。
- 在基于 MCP 进行代码审查前的 CI 流程中**跳过 `kb index`**。
  过时的知识库会让智能体满怀自信地给出错误结论。
- **以原子方式执行多项操作的工具。**智能体无法对部分成功的操作进行重试，
  最终导致守护进程处于半生效状态。
- **不先列出状态就直接执行变更的工具。**智能体在行动前若能先查看当前状态，
  表现会更好。
- **通用的“执行 SQL”/“运行命令”工具。**影响范围过广、难以审计，
  且智能体难以正确使用。职责单一的领域专用工具才是更好的选择。

## 另请参阅 {#see-also}

- [CLI / 知识库](./cli.md#knowledge-base-mcp)
- [配置](./configuration.md) — 守护进程配置
- [守护进程 / 鉴权流程](./daemon.md#auth-flow) — 本地 Unix-socket 信任模型
- [最佳实践](./best-practices.md)
