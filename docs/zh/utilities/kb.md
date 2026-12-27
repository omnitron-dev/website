---
sidebar_position: 6
id: "zh/utilities/kb"
slug: "/zh/docs/utilities/kb"
title: "kb 知识库"
description: "知识库框架——代码智能与语义搜索。"
locale: "zh"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

这是一个用于从 TypeScript 代码库中提取、索引和查询结构化代码信息的知识库框架。它为 Omnitron 的 MCP 服务器（`omnitron kb mcp`）提供底层支持，使智能体能够使用与技术栈其余部分相同的原语来理解和分析代码库。

本文档内容已对照 `packages/kb/src/` 源码核验。

## 核心功能 {#what-it-does}

- **提取（Extract）**：从 TypeScript 包中提取结构化知识（符号、模块、模式、注意事项、文档）。
- **索引（Index）**：将提取结果写入全文检索与语义向量相结合的混合存储中。
- **查询（Query）**：支持自然语言提问以及精确的符号/模式查找。

端到端能力：从磁盘上的 `.ts` 文件出发，在毫秒级时间内返回“做 X 的规范方式是什么”的答案。

## 架构 {#architecture}

```mermaid
flowchart LR
  TS[TypeScript source files]
  Manifest[kb/kb.config.ts<br/>per-package]
  Extr[Extractors<br/>symbols, specs, gotchas, patterns]
  Embed[Embeddings<br/>optional]
  Store[(SurrealKV store<br/>~/.omnitron/kb.db)]
  Q[Query API]
  CLI[omnitron kb ...]
  MCP[MCP server]

  TS --> Extr
  Manifest --> Extr
  Extr --> Embed
  Extr --> Store
  Embed --> Store
  Store --> Q
  Q --> CLI
  Q --> MCP
```

## 条目类型 {#entry-types}

| 类型 | 说明 | 示例 |
| ---- | ---- | ------- |
| **Symbol（符号）** | 类、接口、类型、函数、枚举 | `TitanError`, `IUserService`, `cuid()` |
| **Module（模块）** | 包或功能模块 | `titan-auth`, `omnitron/orchestrator` |
| **Pattern（模式）** | 规范开发范式 | `"service-rpc-module"`、`"preset-infrastructure"` |
| **Gotcha（注意事项）** | 已知陷阱与关键警告 | “不要在 `@PostConstruct` 中使用 `await`” |
| **Spec（规范）** | 规范文档 | “支付引擎规范 v0.2” |
| **Doc（文档）** | 长篇 Markdown 文档 | README、CONTRIBUTING、设计文档 |

每个条目都包含以下字段：`id`、`type`、`name`、`summary`、`body`、`related`（交叉引用）以及 `source-location`（文件与行号）。

## 单包配置 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

每个包通过 `kb/kb.config.ts` 文件提供各自的提取规则：

```typescript
// packages/titan/kb/kb.config.ts
import { defineKnowledge } from '@omnitron-dev/kb';

export default defineKnowledge({
  module: 'titan',
  name: 'Titan Framework',
  tags: ['di', 'modules', 'lifecycle'],
  extract: {
    symbols: true,                                   // or an array of entry points
    decorators: ['Injectable', 'Module', 'Inject'],
    entryPoints: ['src/index.ts'],
  },
  specs: './specs',
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` 会自动填充合理的默认值（`symbols: true`、一组标准装饰器、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。自动发现机制会遍历工作区中的每一个 `kb/kb.config.ts`，再由索引器将结果合并写入中央存储。

## 命令行工具（CLI） {#cli}

```bash
# Build / rebuild the index:
omnitron kb index --full        # ignore cached manifests; reindex everything
omnitron kb index --watch       # incremental + watch for file changes

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

→ 有关智能体集成的完整说明，请参阅 [Omnitron MCP 页面](../omnitron/mcp.md)。

## 编程 API {#programmatic-api}

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';   // store lives on a subpath

const store = new SurrealKbStore({ url: 'surrealkv://./.omnitron/kb.db' });
const kb    = new KnowledgeBase({ store, root: process.cwd() });
await kb.initialize();

// Build:
await kb.reindex({ full: false });   // { indexed, skipped }

// Query (question is a positional string; options are optional):
const results = await kb.query(
  'how do I make a service stream events to the browser',
  { maxResults: 10, scope: 'titan' },
);

// Direct lookups:
const api        = await kb.getApi('TitanAuthModule');     // ISymbolDoc | null
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

返回数据结构与 MCP 工具响应保持一致——请参阅 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 存储后端 {#store-backends}

| 后端 | 适用场景 | 说明 |
| ------- | ---- | ----- |
| **SurrealKV**（默认） | 本地单用户 | 基于文件存储；重启后数据持久保留 |
| **SurrealDB**（远程） | 团队共享索引 | 需要运行中的 SurrealDB 实例 |
| **内存（In-memory）** | CI / 测试 | 易失性存储 |

存储接口（`IKbStore`）采用可插拔设计——包含按类型划分的 upsert 方法以及混合 `query` 方法：

```typescript
interface IKbStore {
  initialize(): Promise<void>;
  upsertModule(m: IModuleInfo): Promise<void>;
  upsertSymbols(s: ISymbolDoc[]): Promise<void>;
  upsertSpecs(s: ISpecDoc[]): Promise<void>;
  upsertChunks(c: ICodeChunk[]): Promise<void>;
  upsertGotchas(g: IGotchaDoc[]): Promise<void>;
  upsertPatterns(p: IPatternDoc[]): Promise<void>;
  upsertDependencies(d: IDependency[]): Promise<void>;
  query(question: string, embedding: number[] | null, options: IQueryOptions): Promise<IQueryResult>;
  getSymbol(name: string): Promise<ISymbolDoc | null>;
  getModule(path: string): Promise<IModuleInfo | null>;
  getGotchas(modulePath?: string): Promise<IGotchaDoc[]>;
  getPattern(name: string): Promise<IPatternDoc | null>;
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore`（位于 `@omnitron-dev/kb/surreal`）是目前随包提供的唯一实现；你也可以自行实现 `IKbStore`，将知识库对接到任意偏好的存储后端。

## 混合检索 {#hybrid-search}

每个条目对应两类索引：

| 索引 | 驱动 | 使用场景 |
| ----- | ------ | -------- |
| **BM25 全文索引** | SurrealKV 原生 | 精确/部分名称匹配；关键词查询 |
| **语义向量（Semantic embeddings）** | 可选（取决于所配置的模型） | 开放式提问、同义改写查询 |

默认查询会同时运行两类索引并对结果进行综合排序。纯关键词查询无需嵌入模型即可工作；而具备语义理解能力的查询则需要接入嵌入模型。

### 嵌入模型配置 {#embedding-model-setup}

`KnowledgeBase` 默认使用 `NullEmbeddingProvider`（不生成语义向量）。要启用语义检索，请传入一个真实的提供器——所有嵌入模型提供器均位于 `@omnitron-dev/kb/embeddings` 子路径下：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

随包提供的提供器包括：`NullEmbeddingProvider`（默认，同时从包根路径导出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 以及 `VoyageEmbeddingProvider`。在没有真实提供器的情况下，语义检索为空操作（no-op）——全文检索仍可正常工作。

## 自动发现 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 会在执行 `reindex()` 时在内部自动运行此发现逻辑。构造函数接收内置跨领域规范的路径；`discover(workspaceRoot)` 方法会自动查找工作区中的每一个 `kb/kb.config.ts`，无需你手动逐一列出。

## 何时直接使用此包 {#when-youd-use-this-directly}

- **构建自定义 MCP 服务器**：在标准知识库底座之上扩展项目专属工具。
- **以编程方式生成文档**：基于知识库条目自动生成文档。
- **内部搜索界面**：将知识库查询结果接入前端搜索框。
- **架构报告**：通过查询 `"what depends on titan-auth"` 来生成依赖关系图。

对于大多数用户而言，`omnitron kb mcp` CLI 已足够满足需求。

## 性能表现 {#performance}

| 操作 | 耗时 |
| -- | ---- |
| 全量索引 1,000 个源文件 | 约 10–30 秒 |
| 单个变更文件的增量重建索引 | 约 50–200 毫秒 |
| 全文检索 | 低于 10 毫秒 |
| 语义检索（含向量嵌入） | 冷启动约 50–200 毫秒；热状态低于 50 毫秒 |
| MCP 服务器启动（冷启动） | 约 1–3 秒 |
| MCP 工具调用（热状态） | 约 10–50 毫秒 |

嵌入模型的计算是主要耗时所在；其余操作几乎可以忽略不计。

## 在技术栈中的位置 {#where-it-sits-in-the-stack}

```mermaid
flowchart LR
  Source[packages/**/*.ts]
  Source --> Kb[kb framework<br/>extract + index]
  Kb --> Store[(~/.omnitron/kb.db)]
  Store --> Mcp[omnitron kb mcp<br/>MCP server]
  Store --> CLI[omnitron kb query]
  Mcp --> Agents[Claude, IDE assistants, CI agents]
  CLI --> Operator[Operator at the terminal]
```

同一个存储产物同时服务于人类开发者与智能体的查询——不存在单独的“智能体 API”。

## 另请参阅 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 基于此包构建的智能体集成
- [Omnitron / CLI 知识库](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 相关命令
- [common（通用工具）](./common.md) — `kb` 内部使用的基础工具原语
