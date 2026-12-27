---
sidebar_position: 6
id: "zh/utilities/kb"
slug: "/zh/docs/utilities/kb"
title: "知识库（kb）"
description: "知识库框架——代码智能与语义搜索。"
locale: "zh"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

一个用于从 TypeScript 代码库中提取、索引和查询结构化智能信息的知识库框架。它为 Omnitron 的 MCP 服务器（`omnitron kb mcp`）提供支持，使智能体能够使用与技术栈其余部分相同的原语来推理代码库。

已基于 `packages/kb/src/` 源码验证。

## 核心功能 {#what-it-does}

- **提取**：从 TypeScript 包中提取结构化知识（符号、模块、模式、常见陷阱、文档）。
- **索引**：将提取的内容编入全文检索 + 语义检索的混合存储中。
- **查询**：支持自然语言提问以及精确的符号/模式查找。

端到端体验：从磁盘上的 `.ts` 文件出发，在毫秒级内返回“查找执行 X 操作的标准方式”的答案。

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
| ---- | ---- | ---- |
| **Symbol**（符号） | 类、接口、类型、函数、枚举 | `TitanError`、`IUserService`、`cuid()` |
| **Module**（模块） | 包或功能模块 | `titan-auth`、`omnitron/orchestrator` |
| **Pattern**（模式） | 标准开发实践方案 | "service-rpc-module"、"preset-infrastructure" |
| **Gotcha**（陷阱） | 已知坑点与关键警告 | "不要在 @PostConstruct 中使用 await" |
| **Spec**（规范） | 规范文档 | "支付引擎规范 v0.2" |
| **Doc**（文档） | 长篇 Markdown 文档 | README、CONTRIBUTING、设计文档 |

每个条目包含：id、type、name、summary、body、related（交叉引用）、source-location（文件 + 行号）。

## 按包配置 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

每个包通过 `kb/kb.config.ts` 文件提供自身的提取规则：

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

`defineKnowledge` 会填充合理的默认值（`symbols: true`、一组标准装饰器、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。发现机制会遍历工作区中的每一个 `kb/kb.config.ts`，并由索引器将结果合并到中央存储中。

## 命令行接口（CLI） {#cli}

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

→ 完整的智能体集成说明请参阅 [Omnitron MCP 页面](../omnitron/mcp.md)。

## 编程式 API {#programmatic-api}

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

返回值结构与 MCP 工具响应保持一致——参见 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 存储后端 {#store-backends}

| 后端 | 适用场景 | 备注 |
| ---- | -------- | ---- |
| **SurrealKV**（默认） | 本地单用户 | 基于文件；重启后数据保留 |
| **SurrealDB**（远程） | 团队共享索引 | 需要运行中的 SurrealDB 实例 |
| **In-memory**（内存） | CI / 测试 | 易失性存储 |

存储接口（`IKbStore`）是可插拔的——包含按类型划分的 upsert 方法以及混合 `query` 方法：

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

`SurrealKbStore`（来自 `@omnitron-dev/kb/surreal`）是唯一内置提供的实现；实现 `IKbStore` 即可将 kb 指向你偏好的任意后端存储。当直接初始化或检查 SurrealDB schema 时，`@omnitron-dev/kb/surreal` 还导出了 `KB_SCHEMA` 和 `getVectorIndexSchema(dimensions)`。

## Titan DI 集成与子路径导出 {#titan-di-and-subpaths}

运行在 Titan 上的应用可以通过 `@omnitron-dev/kb/titan` 直接注册知识库：

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import {
  KnowledgeBaseModule,
  KnowledgeBaseService,
  KB_SERVICE,
  KB_STORE,
  KB_CONFIG,
} from '@omnitron-dev/kb/titan';

@Module({
  imports: [
    KnowledgeBaseModule.forRoot({
      dbPath: '~/.omnitron/kb.db',
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` 会将 `KB_CONFIG`、`KB_STORE`（由 `SurrealKbStore` 驱动）和 `KB_SERVICE`（`KnowledgeBaseService`）注册为单例。

更底层的提取和规范工具通过专用的子路径暴露：

| 入口路径 | 核心导出 |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## 混合搜索 {#hybrid-search}

每个条目对应两个索引：

| 索引 | 驱动 | 使用场景 |
| ---- | ---- | -------- |
| **BM25 全文索引** | SurrealKV 原生 | 精确 / 部分名称匹配；关键词查询 |
| **语义嵌入向量** | 可选（取决于配置的模型） | 开放式问题、意译表达查询 |

默认查询会同时运行两者并合并排序。纯关键词查询无需嵌入模型即可工作；具备语义感知的查询则需要接入嵌入模型。

### 嵌入模型配置 {#embedding-model-setup}

`KnowledgeBase` 默认使用 `NullEmbeddingProvider`（不生成语义向量）。要启用语义搜索，请传入一个真实的提供者——嵌入模型提供者位于 `@omnitron-dev/kb/embeddings` 子路径下：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

内置提供的提供者包括：`NullEmbeddingProvider`（默认，同时也从包根路径导出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 和 `VoyageEmbeddingProvider`。在没有真实提供者的情况下，语义搜索为空操作（no-op）——全文检索仍可正常工作。

## 自动发现 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 在执行 `reindex()` 时会在内部运行此过程。构造函数接收内置横切规范的路径；`discover(workspaceRoot)` 方法会自动查找工作区中的每一个 `kb/kb.config.ts`，无需手动列出。

## 何时直接使用此包 {#when-youd-use-this-directly}

- **构建自定义 MCP 服务器**：在标准 kb 知识库之上添加项目专属工具。
- **以编程方式生成文档**：从 KB 条目生成文档。
- **内部搜索 UI**：将 kb 查询接入搜索框。
- **架构报告**：查询“什么依赖了 titan-auth”以生成依赖关系图。

对大多数用户而言，`omnitron kb mcp` CLI 已经足够。

## 性能表现 {#performance}

| 操作 | 耗时 |
| -- | ---- |
| 索引 1,000 个源文件（全量） | ~10–30 秒 |
| 增量重新索引 1 个变更文件 | ~50–200 毫秒 |
| 全文查询 | 10 毫秒以内 |
| 语义查询（含嵌入模型） | 冷启动 ~50–200 毫秒；热启动 50 毫秒以内 |
| MCP 服务器启动（冷启动） | ~1–3 秒 |
| MCP 工具调用（热启动） | ~10–50 毫秒 |

嵌入模型是主要开销来源；其余部分几乎无成本。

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

同一个存储产物同时服务于人类查询和智能体查询——不存在单独的“智能体 API”。

## 参见 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 基于此包构建的智能体集成
- [Omnitron / CLI 知识库](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 命令
- [common](./common.md) — kb 内部使用的工具原语
