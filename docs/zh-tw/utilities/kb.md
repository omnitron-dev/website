---
sidebar_position: 6
id: "zh-tw/utilities/kb"
slug: "/zh-tw/docs/utilities/kb"
title: "知識庫"
description: "知識庫框架 — 程式碼智慧分析與語意搜尋。"
locale: "zh-tw"
canonicalId: "utilities/kb"
canonicalSha256: "7d5d37fce2df8cbd"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

一個用於從 TypeScript 程式碼庫擷取、建立索引並查詢結構化智慧資訊的知識庫框架。它驅動 Omnitron 的 MCP 伺服器（`omnitron kb mcp`），讓代理能夠使用與技術堆疊其餘部分相同的原語來推理程式碼庫。

已針對 `packages/kb/src/` 進行驗證。

## 核心功能 {#what-it-does}

- **擷取**來自 TypeScript 套件的結構化知識（符號、模組、模式、陷阱、文件）。
- **建立索引**，將擷取內容寫入混合式全文與語意儲存區。
- **查詢**，支援自然語言問題與精確的符號／模式查找。

端對端流程：從磁碟上的 `.ts` 檔案，到在毫秒內回答「如何以標準方式執行 X」。

## 架構 {#architecture}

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

## 項目類型 {#entry-types}

| 類型 | 說明 | 範例 |
| ---- | ---- | ------- |
| **Symbol**（符號） | 類別、介面、型別、函式、列舉 | `TitanError`, `IUserService`, `cuid()` |
| **Module**（模組） | 套件或功能模組 | `titan-auth`, `omnitron/orchestrator` |
| **Pattern**（模式） | 標準開發實作方案 | 「service-rpc-module」、「preset-infrastructure」 |
| **Gotcha**（陷阱） | 已知問題與重要警告 | 「不要在 @PostConstruct 內使用 await」 |
| **Spec**（規格） | 規格文件 | 「Payments engine spec v0.2」 |
| **CodeChunk** (`chunk`) | 用於搜尋／嵌入的程式碼片段 | 擷取的檔案／區段程式碼片段 |

可查詢的 `IKnowledgeEntry` 記錄包含：`id`、`kind`（`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`）、`module`、`title`、`content`、`tags` 與 `tokens`（`filePath` 與 `line` 則儲存在 `ISymbolDoc` 上）。

## 個別套件設定 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

每個套件都會透過 `kb/kb.config.ts` 檔案提供各自的擷取規則：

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

`defineKnowledge` 會填入合理的預設值（`symbols: true`、標準裝飾器集合、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。（`relationships` 存在於設定型別上，但在 `v0.4.48` 中探索與索引器尚未讀取該欄位。）探索流程會遍歷工作區中的所有 `kb/kb.config.ts`，並由索引器將結果合併至中央儲存區。

## CLI {#cli}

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

*(註：CLI 選項解析支援 `--watch` 且型別上也定義了 `IKbModuleConfig.watchMode`，但監看模式在 `v0.4.48` 中尚未實作 — `omnitron kb index` 只會執行單次重建索引後結束。)*

→ [Omnitron MCP 頁面](../omnitron/mcp.md) 完整涵蓋代理整合的詳細說明。

## 程式化 API {#programmatic-api}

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

`KnowledgeBaseConfig` 亦接受 `builtinSpecs` 與 `usePrebuilt`。請注意，`IQueryOptions.includeScores`、`IQueryResult.scores`、`IKbModuleConfig.watchMode` 與 `IKbModuleConfig.additionalSpecs` 雖已宣告於型別上，但在 `v0.4.48` 中標記為 `NOT IMPLEMENTED`。套件根目錄匯出也包含 `SpecsManager` 與 `SpecsParser`。

回傳結構與 MCP 工具回應一致 — 請參閱 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 儲存區後端 {#store-backends}

| 後端 | 適用時機 | 備註 |
| ------- | ---- | ----- |
| **SurrealKV**（預設） | 本機單一使用者 | 檔案式儲存；重新啟動後仍會保留 |
| **SurrealDB**（遠端） | 團隊共用索引 | 需要運行中的 SurrealDB 執行個體 |
| **In-memory**（記憶體內） | CI／測試 | 非持久化 |

儲存區介面（`IKbStore`）採用可插拔設計 — 提供依類型區分的 upsert 方法以及混合式 `query`：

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

`SurrealKbStore`（來自 `@omnitron-dev/kb/surreal`）是目前唯一內建的實作（`surrealdb` 為選用的 peer dependency — 使用 `SurrealKbStore` 時請安裝它）；您也可以實作 `IKbStore`，將 kb 指向任何偏好的後端儲存區。當需要直接初始化或檢查 SurrealDB 結構描述時，`@omnitron-dev/kb/surreal` 亦匯出 `KB_SCHEMA` 與 `getVectorIndexSchema(dimensions)`。

## Titan DI 整合與子路徑匯出 {#titan-di-and-subpaths}

在 Titan 上執行的應用程式可透過 `@omnitron-dev/kb/titan` 權杖（`KB_CONFIG`、`KB_STORE`、`KB_SERVICE`）註冊 `KnowledgeBase` 或 `KnowledgeBaseService` 執行個體：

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

:::note{title="`v0.4.48` 中的 `KnowledgeBaseModule.forRoot` 相容性"}
`@omnitron-dev/kb/titan` 亦匯出 `KnowledgeBaseModule.forRoot(...)`，該方法會將 `module` 設為 `'KnowledgeBaseModule'`（字串）而非類別建構子。由於 Titan 的 `ModuleRegistry` 要求 `DynamicModule.module` 必須為類別建構子（不過 Nexus 支援 `{ provide, useValue }` 提供者物件），因此請如上方所示，直接使用 `[TOKEN, { useValue }]` 註冊 `KnowledgeBase` / `SurrealKbStore`。
:::

此套件亦隨附 `kb-extract` CLI 執行檔，並在套件根目錄中與 `KnowledgeBase` 一同匯出 `Indexer`、`SpecsManager` 與 `SpecsParser`。

較底層的擷取與規格工具則透過專屬子路徑匯出：

| 進入點 | 主要匯出 |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` 與套件資訊清單探索輔助函式 |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## 混合式搜尋 {#hybrid-search}

`SurrealKbStore.query()` 中的兩條搜尋路徑：

| 搜尋路徑 | 驅動方式 | 使用情境 |
| ----------- | ------ | -------- |
| **子字串篩選** | 對 `spec`、`symbol`、`gotcha`、`pattern` 執行 `string::contains` | 不區分大小寫的關鍵字與精確／部分符號比對 |
| **語意嵌入** | 對 `spec` 執行選用的 HNSW 餘弦 KNN（需在 `SurrealKbStore` 上設定 `embeddingDimension`） | 開放式問題、同義改寫查詢 |

預設情況下，`query()` 會跨 `spec`、`symbol`、`gotcha` 與 `pattern`（不含 `chunk`）執行不區分大小寫的子字串比對，然後視需要附加來自 `spec` 且經去重的 HNSW 餘弦相似度比對結果，而不進行合併分數重新排序（`v0.4.48` 中尚無 BM25 全文索引）。純關鍵字查詢無須嵌入即可運作；語意比對則需同時提供嵌入提供者並在 `SurrealKbStore` 上設定相符的 `embeddingDimension`。

### 嵌入模型設定 {#embedding-model-setup}

`KnowledgeBase` 預設使用 `NullEmbeddingProvider`（不產生語意向量）。若要啟用語意搜尋，請從 `@omnitron-dev/kb/embeddings` 傳入真實的提供者**並**在 `SurrealKbStore` 上設定 `embeddingDimension`，讓 `store.initialize()` 建立 HNSW 向量索引：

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

內建提供者包含：`NullEmbeddingProvider`（預設值，亦從套件根目錄匯出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 與 `VoyageEmbeddingProvider`。若沒有真實的提供者，語意搜尋將不執行任何動作 — 全文搜尋仍可正常運作。

## 探索機制 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 會在 `reindex()` 期間於內部執行此流程。建構子接收內建跨領域規格的路徑；`discover(workspaceRoot)` 方法則會自動找出工作區中的每一個 `kb/kb.config.ts`，無須手動列舉。

## 直接使用的適用情境 {#when-youd-use-this-directly}

- **建立自訂 MCP 伺服器**：在標準 kb 基礎上加入專案專屬工具。
- **以程式化方式產生文件**：從 KB 項目自動生成文件。
- **內部搜尋介面**：將 kb 查詢串接至搜尋框。
- **架構報告**：查詢「what depends on titan-auth」以產生相依性圖表。

對多數使用者而言，`omnitron kb mcp` CLI 已足夠應付需求。

## 效能表現 {#performance}

| 操作 | 時間 |
| -- | ---- |
| 為 1,000 個原始碼檔案建立完整索引 | 約 10–30 秒 |
| 對 1 個變更檔案執行增量重建索引 | 約 50–200 毫秒 |
| 全文查詢 | 低於 10 毫秒 |
| 語意查詢（含嵌入） | 冷啟動約 50–200 毫秒；暖啟動低於 50 毫秒 |
| MCP 伺服器啟動（冷啟動） | 約 1–3 秒 |
| MCP 工具呼叫（暖啟動） | 約 10–50 毫秒 |

嵌入模型佔據主要成本；其餘操作的開銷幾乎可忽略不計。

## 在技術堆疊中的位置 {#where-it-sits-in-the-stack}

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

此儲存區是同時服務人類與代理查詢的同一個產物 — 沒有額外的「代理專用 API」。

## 延伸閱讀 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 建立於此套件之上的代理整合
- [Omnitron / CLI 知識庫](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 指令
- [common](./common.md) — kb 內部使用的公用程式原語
