---
sidebar_position: 6
id: "zh/utilities/kb"
slug: "/zh/docs/utilities/kb"
title: "知识库"
description: "知识库框架 — 代码智能与语义搜索。"
locale: "zh"
canonicalId: "utilities/kb"
canonicalSha256: "0312be93dffa262a"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

一个用于从 TypeScript 代码库中提取、索引和查询结构化知识的知识库框架。
它为 Omnitron 的 MCP 服务器（`omnitron kb mcp`）提供底层支持，使智能体能够使用与技术栈其余部分相同的原语来推理和理解代码库。

已针对 `packages/kb/src/` 验证。

## 核心功能 {#what-it-does}

- **提取**：从 TypeScript 包中提取结构化知识（符号、模块、模式、常见陷阱、文档）。
- **索引**：将提取内容写入全文 + 语义混合存储中。
- **查询**：支持自然语言提问以及精确的符号/模式查找。

端到端能力：从磁盘上的 `.ts` 文件出发，在毫秒级内返回“实现 X 的规范方法”的答案。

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

| 类型 | 含义 | 示例 |
| ---- | ---- | ---- |
| **Symbol** | 类、接口、类型、函数、枚举 | `TitanError`、`IUserService`、`cuid()` |
| **Module** | 包或功能模块 | `titan-auth`、`omnitron/orchestrator` |
| **Pattern** | 规范开发方案 | "service-rpc-module"、"preset-infrastructure" |
| **Gotcha** | 已知陷阱 + 重要警告 | "Don't await inside @PostConstruct" |
| **Spec** | 规范文档 | "Payments engine spec v0.2" |
| **Doc** | 长篇 Markdown 文档 | README、CONTRIBUTING、设计文档 |

每个条目都包含以下字段：id、type、name、summary、body、related（交叉引用）、source-location（文件 + 行号）。

## 分包配置 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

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
});
```

`defineKnowledge` 会填充合理的默认值（`symbols: true`、标准装饰器集合、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。（`relationships` 字段存在于配置类型中，但在 `v0.4.46` 中不会被发现或索引流程读取。）发现机制会遍历工作区中的每一个 `kb/kb.config.ts`，并由索引器将结果合并到中央存储中。

## CLI 工具 {#cli}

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

*（注：CLI 选项解析会接受 `--watch`，类型上也存在 `IKbModuleConfig.watchMode`，但监听模式在 `v0.4.46` 中尚未实现 — `omnitron kb index` 会执行一次重建索引后退出。）*

→ [Omnitron MCP 页面](../omnitron/mcp.md)完整介绍了智能体集成。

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` 还接受 `builtinSpecs` 和 `usePrebuilt`。请注意，`IQueryOptions.includeScores`、`IQueryResult.scores`、`IKbModuleConfig.watchMode` 和 `IKbModuleConfig.additionalSpecs` 均已在类型中声明，但在 `v0.4.46` 中标记为 `NOT IMPLEMENTED`。包根路径还导出了 `SpecsManager` 和 `SpecsParser`。

返回结构与 MCP 工具响应保持一致 — 请参阅 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 存储后端 {#store-backends}

| 后端 | 适用场景 | 说明 |
| ---- | -------- | ---- |
| **SurrealKV**（默认） | 本地单用户 | 基于文件；重启后数据持久化保留 |
| **SurrealDB**（远程） | 团队共享索引 | 需要运行中的 SurrealDB 实例 |
| **In-memory** | CI / 测试 | 易失性存储 |

存储接口（`IKbStore`）是可插拔的 — 提供按类型划分的 upsert 方法以及混合 `query`：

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

`SurrealKbStore`（来自 `@omnitron-dev/kb/surreal`）是唯一内置提供的实现（`surrealdb` 是可选的对等依赖 — 使用 `SurrealKbStore` 时需安装该依赖）；你也可以实现 `IKbStore`，将 kb 指向任何偏好的后端存储。在直接初始化或检查 SurrealDB 模式时，`@omnitron-dev/kb/surreal` 还导出了 `KB_SCHEMA` 和 `getVectorIndexSchema(dimensions)`。

## Titan DI 集成与子路径导出 {#titan-di-and-subpaths}

运行在 Titan 上的应用可以通过 `@omnitron-dev/kb/titan` 令牌（`KB_CONFIG`、`KB_STORE`、`KB_SERVICE`）注册 `KnowledgeBase` 或 `KnowledgeBaseService` 实例：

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

:::note{title="`KnowledgeBaseModule.forRoot` 在 `v0.4.46` 中的兼容性"}
`@omnitron-dev/kb/titan` 还导出了 `KnowledgeBaseModule.forRoot(...)`，它返回的是字符串 `module` 名称以及 NestJS 风格的 `{ provide, useValue }` 提供者对象，而不是带有 Nexus 元组提供者的类模块。Titan 的 `ModuleRegistry` 要求传入类构造函数和 Nexus 提供者元组，因此请如上所示直接使用 `[TOKEN, { useValue }]` 注册 `KnowledgeBase` / `SurrealKbStore`。
:::

该包还随附了 `kb-extract` CLI 二进制文件，并在包根路径导出 `Indexer`、`SpecsManager`、`SpecsParser` 以及 `KnowledgeBase`。

更底层的提取和规范工具通过专用子路径暴露：

| 入口点 | 主要导出 |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`、`KnowledgeBaseService`、`KB_CONFIG`、`KB_SERVICE`、`KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`、`SurrealKbStoreConfig`、`KB_SCHEMA`、`getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` 及包清单发现辅助工具 |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`、`SymbolExtractor`、`DecoratorExtractor`、`DependencyExtractor`、`RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`、`SpecsParser`、`ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider`、`VoyageEmbeddingProvider` |

## 混合搜索 {#hybrid-search}

每个条目维护两类索引：

| 索引 | 驱动 | 使用场景 |
| ---- | ---- | -------- |
| **BM25 全文检索** | SurrealKV 原生 | 精确 / 部分名称匹配；关键词查询 |
| **语义嵌入** | 可选（取决于所配置的模型） | 开放式问题、同义改写查询 |

默认查询会同时运行两者并合并排序。纯关键词查询无需嵌入模型即可工作；支持语义理解的查询则需要接入嵌入模型。

### 嵌入模型配置 {#embedding-model-setup}

`KnowledgeBase` 默认使用 `NullEmbeddingProvider`（不生成语义向量）。要启用语义搜索，请传入真实的提供者 — 各嵌入提供者位于 `@omnitron-dev/kb/embeddings` 子路径下：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

内置提供的实现包括：`NullEmbeddingProvider`（默认，同时从包根路径导出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 和 `VoyageEmbeddingProvider`。如果没有提供真实的提供者，语义搜索将为空操作（no-op）— 全文搜索仍可正常使用。

## 发现机制 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 会在 `reindex()` 期间内部执行此过程。构造函数接收内置跨切面规范的路径；`discover(workspaceRoot)` 方法会自动查找工作区中的每一个 `kb/kb.config.ts`，无需手动列出。

## 直接使用场景 {#when-youd-use-this-directly}

- **构建自定义 MCP 服务器**：在标准 kb 知识库之上添加项目专属工具。
- **以编程方式生成文档**：从 KB 条目自动生成文档。
- **内部搜索 UI**：将 kb 查询接入搜索框。
- **架构分析报告**：查询 `"what depends on titan-auth"` 来生成依赖关系图。

对于大多数用户来说，直接使用 `omnitron kb mcp` CLI 就已经足够。

## 性能表现 {#performance}

| 操作 | 耗时 |
| ---- | ---- |
| 索引 1,000 个源文件（全量） | ~10–30 s |
| 增量重建单个变更文件的索引 | ~50–200 ms |
| 全文查询 | 低于 10 ms |
| 语义查询（启用嵌入模型） | 冷启动 ~50–200 ms；预热后低于 50 ms |
| MCP 服务器启动（冷启动） | ~1–3 s |
| MCP 工具调用（预热后） | ~10–50 ms |

嵌入模型是主要耗时来源；其余操作的开销几乎可以忽略。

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

底层存储是同时服务于人类用户和智能体查询的同一份产物 — 无需维护单独的“智能体 API”。

## 另请参阅 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 基于此包构建的智能体集成
- [Omnitron / CLI 知识库](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 命令
- [common](./common.md) — kb 内部使用的通用工具原语
