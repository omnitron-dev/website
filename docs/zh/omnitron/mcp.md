---
sidebar_position: 15
id: "zh/omnitron/mcp"
slug: "/zh/docs/omnitron/mcp"
title: "MCP + 知识库"
description: "通过 Model Context Protocol 集成 AI 智能体——知识库与管理工具。"
locale: "zh"
canonicalId: "omnitron/mcp"
canonicalSha256: "5171d08a67d3d47d"
---

# MCP + 知识库 {#mcp-knowledge-base}

Omnitron 内置了一个 Model Context Protocol 服务器，向 AI 智能体（Claude、IDE 助手、CI 机器人、代码审查智能体）暴露**两个操作面**：

1. **知识库** — 跨代码库的语义 + 全文搜索，以及对 API 接口面、模块、开发模式和常见陷阱的结构化访问。
2. **管理面** — 通过已实现的 MCP 工具目录管理应用、基础设施、监控、密钥、备份、部署和流水线。仅限 CLI 的操作仍保留为仅限 CLI 使用。

已针对 `apps/omnitron/src/mcp/` 和 `apps/omnitron/src/commands/kb.ts` 完成核验。

当前的 stdio 管理服务器通过守护进程所有者的管理用 Unix 套接字进行连接，仅适用于受信任的本地智能体宿主。在该宿主中过滤可见工具并不等同于服务端委托。在将智能体嵌入多用户 Console 之前，请参阅[智能体与委托操作](./agents.md)。

## 启动服务器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是这么简单。服务器在 stdio（MCP 传输格式）上运行，并持续运行直到客户端关闭流。智能体宿主配置通常按如下方式接入：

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

具体配置因宿主（Claude Desktop、IDE 插件、自定义智能体）而异。

## 智能体可见内容 {#what-the-agent-sees}

两个操作面，根据当前可用组件有条件地注册：

| 工具组 | 前置条件 | 不可用时提示 |
| ---------- | -------- | ---------------- |
| `kb.*` | 已构建知识库索引（`omnitron kb index`） | "请先运行 `omnitron kb index`" |
| `apps.*` | 守护进程正在运行 | "请运行 `omnitron up` 启动守护进程" |
| `infra.*` | 守护进程正在运行 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 守护进程正在运行 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 守护进程正在运行 | （同上） |

当某项依赖不可用时，对应的工具名称仍会作为 **UNAVAILABLE** 存根保持可见。调用该存根会返回错误，说明如何启动守护进程或构建知识库索引。缺失的数据不会被伪装成成功的空结果。

## 知识库工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ------- |
| `kb.query` | 针对代码知识的语义 + 全文混合搜索，适用于开放式问题。 |
| `kb.get_api` | 类 / 接口 / 类型的 API 接口面 — 签名、装饰器、成员、继承关系 |
| `kb.get_module` | 模块信息：概览、规范、依赖项、被依赖方、常见陷阱 |
| `kb.repo_map` | 压缩架构地图（2-5K tokens）。**建议从这里开始熟悉全局。** |
| `kb.get_pattern` | 带代码示例的单个命名开发模式 |
| `kb.list_patterns` | 所有可用的开发模式 |
| `kb.get_gotchas` | 已知陷阱与关键警告（修改不熟悉的代码前必看） |
| `kb.search_symbols` | 按名称或类型（kind）搜索类 / 接口 / 类型 |
| `kb.dependencies` | 模块的依赖图 — 包括所依赖的模块与被依赖的模块 |
| `kb.index` | 从智能体触发（增量或全量）重建索引 |
| `kb.status` | 索引健康状态与条目数量 |

智能体通常先调用 `kb.repo_map`（定位全局），再调用 `kb.query`（查找定位），然后调用 `kb.get_api`（核对签名），最后再进行代码修改。

## 管理工具 — 应用 {#management-tools--apps}

| 工具 | 效果 |
| ---- | ------ |
| `apps.list` | 托管应用清单 |
| `apps.start` | 按名称启动应用 |
| `apps.stop` | 停止应用（优雅停止 + 可选强制停止） |
| `apps.restart` | 停止后重新启动 |
| `apps.status` | 守护进程全局状态概览 |
| `apps.logs` | 实时跟踪日志（支持行数 + 日志级别 + grep 过滤） |
| `apps.scale` | 将 `name` 中显式声明的 `process` 进程池调整为 `count` 个实例，直到下次重启 |
| `apps.inspect` | 针对单个应用的深度诊断信息 |

`apps.scale` 必须同时提供全部三个字段：`name`、`process` 以及正整数 `count`。它仅修改已声明的现有进程池；经典应用和单例应用会拒绝此操作。返回的 `ProcessInfoDto.processes` 包含所选进程池的观测实例数。配置本身保持不变，重启后会恢复其初始大小，且自动扩缩容随后仍可对其进行调整。当前执行所有者必须支持 `processPoolResize@1`；仅更新后端并不会升级该所有者。如果 RPC 结果未知，请在重试前先检查进程状态。

## 管理工具 — 基础设施 {#management-tools--infra}

| 工具 | 效果 |
| ---- | ------ |
| `infra.status` | 完整基础设施状态：容器、镜像、端口、健康状况 |
| `infra.containers` | 托管容器清单 |
| `infra.connection` | 逻辑服务的解析后主机 / 端口 / 凭据 |
| `infra.start` / `infra.stop` | 启动或停止单个托管容器 |
| `infra.logs` | 查看单个容器的尾部日志 |
| `infra.log_stats` | 日志采集计数（已存储、已丢弃、已缓冲） |

> 平台并未提供 `infra.psql` 或 `infra.redis`。这两个工具曾被列在此处，但它们调用的 RPC 并不存在；目前没有服务会执行任意 SQL 语句或 Redis 命令，是否要向智能体交互方开放此类能力应由运维人员决策，而不是作为一个待填补的功能缺口。请在宿主机上使用 `omnitron infra psql`，其影响范围仅限于正在输入命令的操作者本人。
>
> 资源编排（`infra.up` / `infra.down`）同样仅限 CLI 使用：它会启停整个栈的全部容器，默认情况下不应直接交由智能体控制。

## 管理工具 — 监控 {#management-tools--monitoring}

| 工具 | 效果 |
| ---- | ------ |
| `monitoring.snapshot` | 有界指标、告警摘要以及采集丢数证据；部分缺失的数据源会显式标明 |
| `metrics.series` | 指定明确的应用/指标名称与有界历史时间窗口 |
| `alerts.active` | 读取最多 100 条触发中的告警，且不执行确认（acknowledge）操作 |
| `health.check` | 对单个应用执行主动健康探测；省略 `app` 时探测整个平台 |
| `metrics.get` | 聚合指标快照 |
| `metrics.app` | 单应用指标 |
| `logs.query` | 已存储日志。全文过滤参数为 `search`；通过 `limit` / `offset` 分页 |
| `logs.tail` | 最近的日志条目，按从旧到新排序 — 可通过轮询实现准实时查看 |
| `logs.stats` | 精确的已存储记录数；可能会扫描大型归档，请避免频繁轮询 |

## 管理工具 — 控制面 {#management-tools--control-plane}

| 工具 | 效果 |
| ---- | ------ |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | 栈生命周期管理 |
| `project.list` / `project.scan` / `project.apps` | 项目注册表 |
| `secret.list` / `secret.get` / `secret.set` | 密钥管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 数据库备份 |
| `deploy.history` | 保留的旧版应用操作记录；请使用 `stack.start` 并传入显式 `release` 进行部署 |
| `fleet.status` / `fleet.summary` | 集群节点与数量统计 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod 管理与扩缩容 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理员 Xec 自动化；`pipeline.run` 和 `pipeline.prepare` 需要提供来自已审阅定义的 `expectedRevision` |

以下工具被刻意排除，不予提供：`stack.create`（创建栈应使用 `omnitron stack create`，一旦出错会导致基础设施处于孤立悬挂状态）、`deploy.build`、`cluster.status`、`fleet.health` 以及两个 `webapp.*` 工具——Console 由本地运行 Docker 的 CLI 命令管理，背后并没有对应服务端。

请以注册返回的 `tools/list` 响应作为实时工具目录。它取决于当前进程可用的守护进程和知识库服务。类型化处理函数调用的是现有 RPC 方法，而不是假定每个 CLI 命令都有对应的服务端点。

关于查询限制、权限与取消行为，请参阅[有界监控证据](./observability.md#bounded-queries-and-agent-evidence)和[Xec 自动化](./automation.md)。

## 知识库索引生命周期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

索引存储在 `~/.omnitron/kb.db`（SurrealKV）。数据结构（Schema）：

- **Symbols** — 类、接口、类型、函数、枚举
- **Modules** — 包含概览、依赖关系、常见陷阱的包信息
- **Patterns** — 标准开发范式与示例
- **Gotchas** — 每个模块的已知陷阱
- **Docs** — 与符号一同建立索引的长篇 Markdown 文档

混合搜索结合了以下两类检索能力：
- 基于名称与文档的全文 BM25 检索
- 语义向量嵌入（可用时），用于处理“开放式问题”类的检索需求

这两类索引均会在执行 `omnitron kb index` 时更新。

## Monorepo 索引策略 {#indexing-strategy-for-a-monorepo}

默认情况下重建索引是增量的（基于清单缓存），因此在完成一批编辑后直接运行 `omnitron kb index` 开销极低——你可以将其接入 pre-commit 钩子，或在修改公共接口面后手动执行。对于 CI 或生产只读场景：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

全量重建索引是幂等且有界的——即使在大型代码库上，通常也只需几分钟。

`OMNITRON_ROOT` 环境变量用于指定被索引的根目录（默认为 `cwd`）。在项目目录之外启动 MCP 服务器时非常有用。

## 编写工具（扩展 MCP） {#tool-authoring-extend-mcp}

工具代码位于 `apps/omnitron/src/mcp/tool-groups/` 下。每个工具组导出一个工厂函数：

```typescript
// apps/omnitron/src/mcp/tool-groups/my-tools.ts
import type { DaemonClient } from '../../daemon/daemon-client.js';
import type { IMcpToolDef } from '../types.js';

interface IMyService {
  someMethod(input: { target: string }): Promise<unknown>;
}

export function createMyTools(client: DaemonClient): IMcpToolDef[] {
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
      const svc = await client.service<IMyService>('OmnitronMyService');
      return svc.someMethod({ target: String(target) });
    },
  }];
}
```

在 `kb mcp` 命令中注册（`apps/omnitron/src/commands/kb.ts`）：

```typescript
bridge.registerTools(createMyTools(daemonClient));
```

工具定义接口为 `IMcpToolDef`（位于 `apps/omnitron/src/mcp/types.ts`）。守护进程工具组工厂函数（`createAppsTools`、`createInfraTools`、`createMonitoringTools`、`createManagementTools`）接收类型化的 `DaemonClient`，并通过 `await client.service<T>(serviceName)` 解析目标 RPC 服务（只有 `createKbTools` 接收松散类型的 `kbService: any`）。处理函数直接返回原始对象或字符串——`McpBridge` 会对其进行 `JSON.stringify` 并包装在 `{ content: [...] }` 信封中；请勿自行构造该信封，否则会导致双重编码。

`description` 字段是**智能体用来决定是否调用该工具的依据**。请务必写得具体明确。

## 面向智能体可调用工具的最佳实践 {#best-practices-for-agent-callable-tools}

- **原子化操作。** 一个工具对应一个明确结果——不要把“部署 + 扩缩容 + 重启”打包进同一个工具。
- **尽可能保持幂等。** 智能体在遇到瞬态故障时会自动重试；非幂等工具会导致重复执行类缺陷。
- **严格的输入 Schema。** 在 JSON schema 中使用 `required` 和 `enum` 约束——缩小智能体可能出错的范围。
- **描述性错误信息。** 工具失败时返回清晰的提示信息，便于智能体自行恢复（例如 `"App not found. Available: api, worker, scheduler."`）。
- **先读后写模式。** 为每个执行类操作提供对应的 `list` / `status` 查询工具——智能体在行动前会先检查状态。
- **限制高危副作用。** 会变更或覆盖持久化数据的工具（`backup.restore`、`stack.stop`）应要求显式确认标志或已审阅的摘要值。

## 认证模型 {#auth-model}

MCP 服务器**继承本地 Unix 套接字的信任边界**。`kb mcp` 命令不接受任何连接标志——它始终构造一个与 `~/.omnitron/daemon.sock` 通信的本地守护进程客户端（`createDaemonClient()`）。只要智能体进程能够访问该套接字，它就会以管理员身份运行（与 CLI 模型相同）。以不同操作系统用户身份运行的其他进程 → 对应不同的守护进程 → 对应不同的权限作用域。

> **目前不支持远程/TCP MCP 传输。** `kb mcp` 没有 `--daemon-url` 或 `--token` 选项；服务器无法指向远程守护进程。若需控制远程主机，请在**该主机上**（通过 SSH 会话或在其容器内部）运行 MCP 服务器，使其能够访问当地的本地套接字，并相应地限制该智能体的操作系统级访问权限。

请将智能体的权限与其预期作用域相匹配。由于本地套接字访问权限实际上等同于管理员权限，最有效的控制手段在于控制你**在何处**运行 MCP 服务器，以及它能够连接到**哪台主机**的守护进程。

## 常见智能体工作流 {#common-agent-workflows}

### “X 的作用是什么？” {#what-does-x-do}

1. `kb.repo_map` → 定位全局结构
2. `kb.query "X"` → 查找相关条目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 获取详细信息
4. 智能体根据结果作答

### “平台运行是否健康？” {#is-the-platform-healthy}

1. `apps.status` → 守护进程概览
2. `health.check` → 综合健康状况
3. `metrics.get` → CPU/内存汇总指标
4. `apps.logs` → 筛选近期错误日志
5. 智能体汇总分析

### “修复此次失败的部署” {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（以及用于查看实时栈状态的 `stack.status`）→ 定位失败原因
2. `apps.logs <appName> --level error --grep deploy` → 查看上下文日志
3. `kb.get_gotchas <appName>` → 查询已知注意事项与问题
4. `apps.inspect <appName>` → 检查实时状态
5. 智能体提出修复方案；运维人员确认

### “搭建新应用脚手架” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 获取标准脚手架模式
2. `kb.get_module "<related-app>"` → 参考类似示例
3. 智能体生成文件；运维人员审核

## 开销与延迟 {#cost-and-latency}

- 对守护进程的**工具调用**几乎没有额外开销（基于 Unix 套接字 RPC）。
- 启用语义搜索的 **KB 查询**会加载嵌入模型——冷启动会增加 1–2 秒延迟；后续查询均为亚秒级响应。
- **MCP 服务器本身**非常轻量（常驻内存约 50–100 MB）。

请将其作为智能体会话的常驻伴随进程运行；每次提示词交互都重启服务器会带来明显的延迟。

## 反模式 {#anti-patterns}

- **未经审慎评估就在生产环境守护进程套接字旁运行 MCP 服务器**。本地套接字访问具有管理员权限——由于目前 MCP 接口尚未支持按令牌划分角色权限范围，请将服务器部署在开发或预发布主机上，或者对破坏性工具增加运维人员确认门控。
- 在基于 MCP 的代码审查之前，**在 CI 中跳过 `kb index`**。过时的知识库会让智能体自信地给出错误结论。
- **在单个工具中原子性地执行多项操作。** 一旦部分成功，智能体无法针对失败部分进行重试，守护进程最终会处于半应用状态。
- **未先查询列表就直接执行变更的工具。** 智能体在操作前先看到当前状态时，表现会更可靠。
- **通用的“执行 SQL”/“运行命令”工具。** 这类工具的影响范围过广，难以审计，智能体也很难正确使用。粒度更细的领域专用工具才是更优解。

## 另请参阅 {#see-also}

- [CLI / 知识库](./cli.md#knowledge-base-mcp)
- [配置](./configuration.md) — 守护进程配置
- [守护进程 / 鉴权流程](./daemon.md#auth-flow) — 本地 Unix 套接字信任模型
- [最佳实践](./best-practices.md)
