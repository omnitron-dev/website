---
sidebar_position: 6
id: "zh/utilities/kb"
slug: "/zh/docs/utilities/kb"
title: "知识库（kb）"
description: "知识库框架 — 代码智能 + 语义搜索。"
locale: "zh"
canonicalId: "utilities/kb"
canonicalSha256: "7d5d37fce2df8cbd"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

这是一个用于从 TypeScript 代码库中提取、索引和查询结构化智能信息的知识库框架。它为 Omnitron 的 MCP 服务器（`omnitron kb mcp`）提供底层支持，使智能体能够使用与技术栈其余部分相同的原语来推理和理解代码库。

已基于 `packages/kb/src/` 验证。

## 核心功能 {#what-it-does}

- 从 TypeScript 包中**提取**结构化知识（符号、模块、模式、常见陷阱、文档）。
- 将提取内容**索引**到全文检索与语义混合存储中。
- 支持通过自然语言问题以及精确的符号/模式查找进行**查询**。

端到端能力：从磁盘上的 `.ts` 文件出发，在毫秒级时间内返回“执行 X 的规范方式”等问题的答案。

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
| **Symbol**（符号） | 类、接口、类型、函数、枚举 | `TitanError`、`IUserService`、`cuid()` |
| **Module**（模块） | 包或功能模块 | `titan-auth`、`omnitron/orchestrator` |
| **Pattern**（模式） | 规范的开发实践方案 | "service-rpc-module"、"preset-infrastructure" |
| **Gotcha**（常见陷阱） | 已知问题与关键警告 | "Don't await inside @PostConstruct" |
| **Spec**（规范文档） | 规范说明文档 | "Payments engine spec v0.2" |
| **CodeChunk**（`chunk`） | 用于搜索/嵌入的源代码分块 | 提取的文件/片段代码 |

可查询的 `IKnowledgeEntry` 记录包含以下字段：`id`、`kind`（`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`）、`module`、`title`、`content`、`tags` 和 `tokens`（`filePath` 和 `line` 存储在 `ISymbolDoc` 中）。

## 单包配置 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

每个包通过各自目录下的 `kb/kb.config.ts` 文件提供其提取规则：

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
});
```

`defineKnowledge` 会填充合理的默认值（`symbols: true`、一组标准装饰器、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。（`relationships` 存在于配置类型中，但在 `v0.4.48` 中不会被发现或索引流程读取。）发现器会遍历工作区中的所有 `kb/kb.config.ts`，并由索引器将结果合并到中央存储中。

## 命令行工具（CLI） {#cli}

```bash
# Build / rebuild the index:
omnitron kb index               # incremental reindex
omnitron kb index --full        # ignore cached manifests; reindex everything

# Inspect the index:
omnitron kb status

# Test a query (hybrid full-text + semantic):
omnitron kb query "how do I expose a service over Netron with auth"

# Start the MCP server:
omnitron kb mcp                 # stdio MCP for AI agents
```

*（注意：CLI 选项解析会接受 `--watch`，且类型中也存在 `IKbModuleConfig.watchMode`，但监听模式在 `v0.4.48` 中尚未实现 — `omnitron kb index` 会执行单次重建索引并退出。）*

→ [Omnitron MCP 页面](../omnitron/mcp.md) 详细介绍了智能体集成方式。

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
const matches    = await kb.searchSymbols('Auth', 'class');
const moduleInfo = await kb.getModule('titan-auth');       // config.module from kb/kb.config.ts
const deps       = await kb.getDependencies('titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` 还接受 `builtinSpecs` 和 `usePrebuilt`。请注意，`IQueryOptions.includeScores`、`IQueryResult.scores`、`IKbModuleConfig.watchMode` 和 `IKbModuleConfig.additionalSpecs` 虽已在类型中声明，但在 `v0.4.48` 中标记为 `NOT IMPLEMENTED`。根导出中还包含 `SpecsManager` 和 `SpecsParser`。

返回结构与 MCP 工具响应保持一致 — 请参见 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 存储后端 {#store-backends}

| 后端 | 适用场景 | 备注 |
| ------- | ---- | ----- |
| **SurrealKV**（默认） | 本地单用户 | 基于文件；重启后数据持久化 |
| **SurrealDB**（远程） | 团队共享索引 | 需要运行中的 SurrealDB 实例 |
| **In-memory**（内存） | CI / 测试 | 易失性（非持久化） |

存储接口（`IKbStore`）是可插拔的 — 包含针对不同类型的方法（upsert）以及混合查询方法 `query`：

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
  listPatterns(): Promise<IPatternDoc[]>;
  searchSymbols(query: string, kind?: SymbolKind | SymbolKind[]): Promise<ISymbolDoc[]>;
  getStats(): Promise<IKbStats>;
  close(): Promise<void>;
  // …plus getModuleSpecs / getDependencies / getDependents / manifest helpers
}
```

`SurrealKbStore`（来自 `@omnitron-dev/kb/surreal`）是唯一随包提供的实现（`surrealdb` 是可选的对等依赖 — 使用 `SurrealKbStore` 时请安装它）；你也可以实现 `IKbStore` 以将 kb 指向任何你偏好的存储后端。当需要直接初始化或检查 SurrealDB 模式时，`@omnitron-dev/kb/surreal` 还导出了 `KB_SCHEMA` 和 `getVectorIndexSchema(dimensions)`。

## Titan 依赖注入集成与子路径导出 {#titan-di-and-subpaths}

基于 Titan 运行的应用可以通过 `@omnitron-dev/kb/titan` 令牌（`KB_CONFIG`、`KB_STORE`、`KB_SERVICE`）注册 `KnowledgeBase` 或 `KnowledgeBaseService` 实例：

```typescript
import os from 'node:os';
import path from 'node:path';
import { Module } from '@omnitron-dev/titan/decorators';
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { KB_SERVICE } from '@omnitron-dev/kb/titan';

const store = new SurrealKbStore({
  // Resolve home paths explicitly — `~` is not expanded automatically.
  url: `surrealkv://${path.join(os.homedir(), '.omnitron', 'kb.db')}`,
});
const kb = new KnowledgeBase({ store, root: process.cwd() });

@Module({
  providers: [[KB_SERVICE, { useValue: kb }]],
  exports: [KB_SERVICE],
})
export class KbAppModule {}
```

:::note{title="`v0.4.48` 中 `KnowledgeBaseModule.forRoot` 的兼容性"}
`@omnitron-dev/kb/titan` 也导出了 `KnowledgeBaseModule.forRoot(...)`，但它在内部将 `module` 设置为 `'KnowledgeBaseModule'`（字符串）而非类构造函数。Titan 的 `ModuleRegistry` 要求 `DynamicModule.module` 必须是一个类构造函数（尽管 Nexus 支持 `{ provide, useValue }` 提供者对象），因此请如上所示直接使用 `[TOKEN, { useValue }]` 注册 `KnowledgeBase` / `SurrealKbStore`。
:::

该包还随附了 `kb-extract` CLI 可执行文件，并在包根目录与 `KnowledgeBase` 一并导出了 `Indexer`、`SpecsManager` 和 `SpecsParser`。

底层的提取和规范工具通过专用子路径暴露：

| 入口点 | 主要导出 |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` 以及包清单发现辅助工具 |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## 混合搜索 {#hybrid-search}

`SurrealKbStore.query()` 中包含两条搜索路径：

| 搜索路径 | 驱动机制 | 适用场景 |
| ----------- | ------ | -------- |
| **子串过滤** | 在 `spec`、`symbol`、`gotcha`、`pattern` 上执行 `string::contains` | 不区分大小写的关键字匹配与精确/部分符号匹配 |
| **语义嵌入** | 基于 `spec` 的可选 HNSW 余弦 KNN（需要在 `SurrealKbStore` 上设置 `embeddingDimension`） | 开放式问题、同义改写查询 |

默认情况下，`query()` 会在 `spec`、`symbol`、`gotcha` 和 `pattern`（不包括 `chunk`）上执行不区分大小写的子串匹配，然后可选地追加来自 `spec` 的去重 HNSW 余弦相似度匹配结果，且不进行综合得分重排（`v0.4.48` 中尚无 BM25 全文索引）。纯关键字查询无需嵌入模型即可工作；而语义匹配则同时需要嵌入提供者和 `SurrealKbStore` 上匹配的 `embeddingDimension`。

### 嵌入模型配置 {#embedding-model-setup}

`KnowledgeBase` 默认使用 `NullEmbeddingProvider`（不生成语义向量）。要启用语义搜索，请从 `@omnitron-dev/kb/embeddings` 传入一个实际的提供者，**并**在 `SurrealKbStore` 上设置 `embeddingDimension`，以便 `store.initialize()` 创建 HNSW 向量索引：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { SurrealKbStore } from '@omnitron-dev/kb/surreal';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const store = new SurrealKbStore({
  url:                'surrealkv://./.omnitron/kb.db',
  embeddingDimension: embeddings.dimension,
});

const kb = new KnowledgeBase({ store, root: process.cwd(), embeddings });
```

随包提供的提供者包括：`NullEmbeddingProvider`（默认，同时从包根目录导出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 和 `VoyageEmbeddingProvider`。未配置实际提供者时，语义搜索为空操作 — 全文搜索仍可正常使用。

## 自动发现 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 会在 `reindex()` 期间在内部运行此流程。构造函数接收内置跨领域规范的路径；`discover(workspaceRoot)` 方法会自动查找工作区中的每一个 `kb/kb.config.ts`，无需手动列出。

## 直接使用的适用场景 {#when-youd-use-this-directly}

- 在标准 kb 知识库之上**构建自定义 MCP 服务器**与项目专属工具。
- 从 KB 条目以编程方式**生成文档**。
- **内部搜索界面** — 将 kb 查询接入搜索框。
- **架构报告** — 查询“哪些模块依赖于 titan-auth”以生成依赖关系图。

对于大多数用户而言，`omnitron kb mcp` CLI 已足够满足需求。

## 性能 {#performance}

| 操作 | 耗时 |
| -- | ---- |
| 索引 1,000 个源文件（全量） | 约 10–30 s |
| 增量重建 1 个变更文件的索引 | 约 50–200 ms |
| 全文查询 | 低于 10 ms |
| 语义查询（启用嵌入） | 冷启动约 50–200 ms；预热后低于 50 ms |
| MCP 服务器启动（冷启动） | 约 1–3 s |
| MCP 工具调用（预热后） | 约 10–50 ms |

嵌入模型是主要的性能开销所在；其余部分几乎零开销。

## 在技术栈中的定位 {#where-it-sits-in-the-stack}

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

该存储同时服务于人类与智能体查询，是同一份产物 — 无需单独的“智能体 API”。

## 另请参阅 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 基于此包构建的智能体集成
- [Omnitron / CLI 知识库](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 命令
- [common](./common.md) — kb 内部使用的实用原语
