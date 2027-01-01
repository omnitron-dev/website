---
sidebar_position: 15
id: "zh/omnitron/mcp"
slug: "/zh/docs/omnitron/mcp"
title: "MCP + 知识库"
description: "通过模型上下文协议（MCP）实现 AI 智能体集成——知识库与管理工具。"
locale: "zh"
canonicalId: "omnitron/mcp"
canonicalSha256: "7a96ace1f055a34c"
---

# MCP + 知识库 {#mcp-knowledge-base}

Omnitron 内置了一个模型上下文协议（Model Context Protocol，MCP）服务器，向 AI 智能体（如 Claude、IDE 助手、CI 机器人、代码审查智能体）暴露**两个操作面**：

1. **知识库（Knowledge base）** — 跨代码库的语义 + 全文检索，以及对 API 接口、模块、开发模式和常见陷阱的结构化访问。
2. **管理面（Management plane）** — 通过已实现的 MCP 工具目录管理应用、基础设施、监控、密钥、备份、部署和流水线。仅限 CLI 的操作仍保持为仅限 CLI。

已根据 `apps/omnitron/src/mcp/` 和 `apps/omnitron/src/commands/kb.ts` 验证。

当前的 stdio 管理服务器通过守护进程所有者的管理用 Unix 套接字进行连接。它仅适用于受信任的本地智能体宿主。在该宿主中过滤可见工具并不等同于服务端委托。在将智能体嵌入多用户 Console 之前，请参阅[智能体与委托操作](./agents.md)。

## 启动服务器 {#starting-the-server}

```bash
omnitron kb mcp
```

就是这么简单。服务器运行在 stdio（MCP 传输协议格式）上，并持续运行直到客户端关闭数据流。智能体宿主配置通常会按如下方式接入：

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

具体配置因宿主而异（如 Claude Desktop、IDE 插件、自定义智能体）。

## 智能体可见内容 {#what-the-agent-sees}

两个操作面会根据当前可用状态有条件地注册：

| 工具组 | 依赖条件 | 不可用时 |
| ------ | -------- | -------- |
| `kb.*` | 已建立 KB 索引（`omnitron kb index`） | “请先运行 `omnitron kb index`” |
| `apps.*` | 守护进程正在运行 | “运行 `omnitron up` 启动守护进程” |
| `infra.*` | 守护进程正在运行 | （同上） |
| `monitoring.*` / `health.*` / `metrics.*` / `logs.*` / `alerts.*` | 守护进程正在运行 | （同上） |
| `stack.*` / `secret.*` / `backup.*` / `deploy.*` / `fleet.*` / `k8s.*` / `project.*` / `pipeline.*` | 守护进程正在运行 | （同上） |

当某项依赖不可用时，对应的工具名称仍会作为 **UNAVAILABLE** 存根保持可见。调用这类工具会返回一条错误，说明如何启动守护进程或为 KB 建立索引。缺失的数据不会被伪装为成功但为空的结果。

## KB 工具 {#kb-tools}

| 工具 | 用途 |
| ---- | ---- |
| `kb.query` | 针对代码知识的语义 + 全文混合检索，适合开放式问题。 |
| `kb.get_api` | 类 / 接口 / 类型的 API 接口面——包括签名、装饰器、成员和继承关系 |
| `kb.get_module` | 模块信息：概览、规范、依赖项、被依赖项与常见陷阱 |
| `kb.repo_map` | 压缩架构图（2-5K tokens）。**建议从这里开始熟悉全局。** |
| `kb.get_pattern` | 附带代码示例的单个具名开发模式 |
| `kb.list_patterns` | 所有可用开发模式 |
| `kb.get_gotchas` | 已知陷阱与关键警告（修改不熟悉的代码前必看） |
| `kb.search_symbols` | 按名称或类型检索类 / 接口 / 类型 |
| `kb.dependencies` | 模块的依赖关系图——依赖项与被依赖项 |
| `kb.index` | 从智能体触发（增量或全量）重建索引 |
| `kb.status` | 索引健康状态与条目计数 |

智能体通常先调用 `kb.repo_map`（定位全局），再调用 `kb.query`（查找相关内容），然后调用 `kb.get_api`（核对签名），最后再进行修改。

## 管理工具——应用 {#management-tools--apps}

| 工具 | 效果 |
| ---- | ---- |
| `apps.list` | 受管应用清单 |
| `apps.start` | 按名称启动应用 |
| `apps.stop` | 停止应用（优雅停止 + 可选强制停止） |
| `apps.restart` | 停止 + 启动 |
| `apps.status` | 守护进程全局概览 |
| `apps.logs` | 追踪日志（支持行数 + 级别 + 正则过滤） |
| `apps.scale` | 将 `name` 中显式声明的 `process` 进程池调整为 `count` 个实例，直到重启为止 |
| `apps.inspect` | 应用深度诊断 |

`apps.scale` 必须提供全部三个字段：`name`、`process` 以及正整数 `count`。它只会调整已声明的现有进程池；经典应用和单例应用会拒绝该操作。返回的 `ProcessInfoDto.processes` 包含所选进程池的观测规模。配置本身保持不变，重启后会恢复其初始规模，且自动扩缩容随后仍可对其调整。当前所有者必须支持 `processPoolResize@1`；仅更新后端并不会升级该所有者。如果某次 RPC 的结果未知，请在重试前先检查进程状态。

## 管理工具——基础设施 {#management-tools--infra}

| 工具 | 效果 |
| ---- | ---- |
| `infra.status` | 完整基础设施状态：容器、镜像、端口、健康状态 |
| `infra.containers` | 受管容器清单 |
| `infra.connection` | 逻辑服务的解析后主机 / 端口 / 凭据 |
| `infra.start` / `infra.stop` | 启动或停止单个受管容器 |
| `infra.logs` | 追踪单个容器的日志 |
| `infra.log_stats` | 日志采集计数（已存储、已丢弃、已缓冲） |

> 目前不存在 `infra.psql` 或 `infra.redis`。这两者此前曾被列在此处，且调用的都是并不存在的 RPC；系统中并没有执行任意 SQL 语句或 Redis 命令的服务，而且是否新增一个能让智能体所对接方触达的此类服务，应由运维人员决定，而非视为需要填补的功能缺口。请在宿主机上使用 `omnitron infra psql`，此时影响范围仅限于正在输入命令的操作者本人。
>
> 资源编排（`infra.up` / `infra.down`）同样仅限 CLI：它会为整个技术栈启停容器，默认情况下不应交给智能体操作。

## 管理工具——监控 {#management-tools--monitoring}

| 工具 | 效果 |
| ---- | ---- |
| `monitoring.snapshot` | 有界指标、告警摘要与采集丢失证据；部分数据源会明确标出 |
| `metrics.series` | 显式指定应用/指标名称及有界历史时间窗口 |
| `alerts.active` | 读取最多 100 条触发中的告警，但不进行确认 |
| `health.check` | 对单个应用执行主动探针检查；省略 `app` 时检查整个平台 |
| `metrics.get` | 聚合指标快照 |
| `metrics.app` | 单应用指标 |
| `logs.query` | 已存储日志。全文过滤字段为 `search`；通过 `limit` / `offset` 分页 |
| `logs.tail` | 最近的日志条目（按从旧到新排序）——可通过轮询实现准实时查看 |
| `logs.stats` | 精确的已存储记录数；可能会扫描大型归档，因此请避免频繁轮询 |

## 管理工具——控制面 {#management-tools--control-plane}

| 工具 | 效果 |
| ---- | ---- |
| `stack.list` / `stack.status` / `stack.start` / `stack.stop` | Stack 生命周期管理 |
| `project.list` / `project.scan` / `project.apps` | 项目注册表 |
| `secret.list` / `secret.get` / `secret.set` | 密钥管理 |
| `backup.create` / `backup.list` / `backup.restore` / `backup.schedules` | 数据库备份 |
| `deploy.history` | 保留的旧版应用操作记录；请通过带显式 `release` 参数的 `stack.start` 进行部署 |
| `fleet.status` / `fleet.summary` | 集群节点与计数 |
| `k8s.pods` / `k8s.scale` | Kubernetes Pod 与扩缩容 |
| `pipeline.list` / `pipeline.get` / `pipeline.run` / `pipeline.prepare` / `pipeline.start` / `pipeline.resume` / `pipeline.reconcile` / `pipeline.status` | 管理员 Xec 自动化；`pipeline.run` 和 `pipeline.prepare` 需要来自已审核定义的 `expectedRevision` |

以下工具是刻意未提供的：`stack.create`（创建 stack 应使用 `omnitron stack create`，出错会导致基础设施处于孤立残缺状态）、`deploy.build`、`cluster.status`、`fleet.health`，以及两个 `webapp.*` 工具——Console 由一个在本地运行 Docker 的 CLI 命令管理，背后并没有常驻服务。

请以已注册的 `tools/list` 响应作为实时工具目录。它取决于当前进程可用的守护进程和 KB 服务。带类型的处理程序会调用现有的 RPC 方法，而不会假定每个 CLI 命令都对应一个服务端点。

有关限制、权限和取消行为，请参阅[有界监控证据](./observability.md#bounded-queries-and-agent-evidence)和[Xec 自动化](./automation.md)。

## KB 索引生命周期 {#kb-index-lifecycle}

```bash
omnitron kb index              # incremental reindex (default)
omnitron kb index --full       # full reindex (ignore manifest cache)
omnitron kb status             # index health and entry counts
omnitron kb query "<question>" # one-shot query (test the index)
```

索引存储在 `~/.omnitron/kb.db`（SurrealKV）。模式（Schema）包括：

- **Symbols（符号）** — 类、接口、类型、函数、枚举
- **Modules（模块）** — 包含概览、依赖项与常见陷阱的包
- **Patterns（模式）** — 规范的开发实践方案
- **Gotchas（陷阱）** — 按模块整理的已知易错点
- **Docs（文档）** — 与符号一同建立索引的长篇 Markdown 文档

混合检索结合了：
- 基于名称和文档的全文 BM25 检索
- 语义向量嵌入（可用时），用于应对“开放式问题”类的查询

两种索引都会在执行 `omnitron kb index` 期间同步更新。

## Monorepo 的索引策略 {#indexing-strategy-for-a-monorepo}

重建索引默认为增量模式（基于清单缓存），因此在批量编辑后直接运行 `omnitron kb index` 开销很小——可以将其接入 pre-commit 钩子，或在修改公共接口后手动运行。对于 CI 或生产环境读取：

```bash
omnitron kb index --full       # fresh, in case manifests drifted
omnitron kb status             # verify entry counts look right
```

全量重建索引具有幂等性且耗时可控——即使在大型代码库上通常也只需几分钟。

环境变量 `OMNITRON_ROOT` 用于指定索引根目录（默认为 `cwd`）。当从项目目录外部运行 MCP 服务器时非常有用。

## 编写工具（扩展 MCP） {#tool-authoring-extend-mcp}

工具位于 `apps/omnitron/src/mcp/tool-groups/` 目录下。每个工具组都会导出一个工厂函数：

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

工具定义接口为 `IMcpToolDef`（位于 `apps/omnitron/src/mcp/types.ts`）；现有的工具组工厂（`createKbTools`、`createAppsTools` 等）均以宽松类型的 `any` 接收相应的客户端或服务。处理函数返回原始对象或字符串——`McpBridge` 会对其进行 `JSON.stringify` 并包装在 `{ content: [...] }` 信封中；请勿自行构造该信封，否则会导致双重编码。

`description` 字段是**智能体用来决定是否调用该工具的依据**。请务必将其描述得具体明确。

## 可供智能体调用的工具最佳实践 {#best-practices-for-agent-callable-tools}

- **原子化操作。** 一个工具对应一个明确结果——不要把“部署 + 扩缩容 + 重启”打包进同一个工具。
- **尽可能保持幂等。** 智能体在遇到瞬时故障时会重试；非幂等工具会导致重复执行的缺陷。
- **严格的输入模式（Schema）。** 为 JSON Schema 添加 `required` 和 `enum` 约束——缩小智能体的出错空间。
- **描述性的错误信息。** 当工具执行失败时，返回清晰的信息以便智能体恢复（例如：“App not found. Available: api, worker, scheduler.”）。
- **先读后写模式。** 为每个 `do` 操作配套提供 `list` / `status`——让智能体在采取行动前先进行检查。
- **限制危险副作用。** 会修改或覆盖持久化数据的工具（如 `backup.restore`、`stack.stop`）应要求显式的确认标志或经过审核的摘要（digest）。

## 鉴权模型 {#auth-model}

MCP 服务器**继承本地 Unix 套接字的信任模型**。`kb mcp` 命令不接受任何连接标志——它始终会构建一个本地守护进程客户端（`createDaemonClient()`），与 `~/.omnitron/daemon.sock` 通信。如果智能体进程能够访问该套接字，它就会以管理员身份运行（与 CLI 模型相同）。以不同操作系统用户身份运行的不同进程 → 对应不同的守护进程 → 拥有不同的权限范围。

> **目前尚不支持远程/TCP MCP 传输。** `kb mcp` 没有 `--daemon-url` 或 `--token` 选项；服务器无法指向远程守护进程。若要操控远程主机，请在**该主机上**运行 MCP 服务器（通过 SSH 会话或在其容器内部），使其访问当地的本地套接字，并相应限制智能体的操作系统级访问权限。

请使智能体的权限与其预期作用域相匹配。由于本地套接字访问实际上等同于管理员权限，最有效的控制手段是限定在*何处*运行 MCP 服务器以及它能触达*哪台*主机的守护进程。

## 常见智能体工作流 {#common-agent-workflows}

### “X 的作用是什么？” {#what-does-x-do}

1. `kb.repo_map` → 定位项目结构
2. `kb.query "X"` → 查找相关条目
3. `kb.get_api "X"` 或 `kb.get_module "X"` → 获取详细信息
4. 智能体根据结果作答

### “平台健康状况如何？” {#is-the-platform-healthy}

1. `apps.status` → 守护进程概览
2. `health.check` → 综合健康状态
3. `metrics.get` → CPU/内存聚合指标
4. `apps.logs` → 过滤近期错误日志
5. 智能体总结结果

### “修复此失败的部署” {#fix-this-failing-deploy}

1. `pipeline.status <runId>`（以及用于查看实时栈状态的 `stack.status`）→ 确定失败环节
2. `apps.logs <appName> --level error --grep deploy` → 查看上下文日志
3. `kb.get_gotchas <appName>` → 排查已知问题与注意事项
4. `apps.inspect <appName>` → 检查实时状态
5. 智能体提出修复方案；运维人员确认

### “搭建新应用脚手架” {#scaffold-a-new-app}

1. `kb.get_pattern "new-app-bootstrap"` → 获取标准脚手架模式
2. `kb.get_module "<related-app>"` → 参考类似示例
3. 智能体生成文件；运维人员审查

## 成本与延迟 {#cost-and-latency}

- **对守护进程的工具调用**几乎零成本（基于 Unix 套接字 RPC）。
- **使用语义搜索的知识库查询**需要加载嵌入模型——冷启动会增加 1-2 秒延迟；后续查询均为亚秒级。
- **MCP 服务器本身**非常轻量（常驻内存约 50-100 MB）。

建议将其作为长驻伴随进程配合智能体会话运行；每次提示都重启进程会引入明显延迟。

## 反模式 {#anti-patterns}

- **未经考量便在生产守护进程套接字旁运行 MCP 服务器**。本地套接字访问即拥有管理员权限——由于目前 MCP 接口尚无基于令牌的角色权限划分，请将该服务器保留在开发或预发布主机上，或者对破坏性工具设置运维人员确认关卡。
- **在 CI 中跳过 `kb index` 便直接运行基于 MCP 的代码审查**。过时的知识库会让智能体满怀信心地给出错误结论。
- **以原子方式执行多项操作的工具**。智能体无法针对部分成功进行重试，最终会导致守护进程处于部分生效状态。
- **在未先列出状态的情况下直接执行变更的工具**。当智能体在操作前能看到当前状态时，其表现会更好。
- **通用的“执行 SQL”/“运行命令”工具**。影响范围过广、难以审计，且智能体也难以正确使用。细粒度的领域专用工具才是更优选择。

## 另请参阅 {#see-also}

- [CLI / 知识库](./cli.md#knowledge-base-mcp)
- [配置](./configuration.md) — 守护进程配置
- [守护进程 / 认证流程](./daemon.md#auth-flow) — 本地 Unix 套接字信任模型
- [最佳实践](./best-practices.md)
