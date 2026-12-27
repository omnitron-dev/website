---
sidebar_position: 6
id: "zh-tw/utilities/kb"
slug: "/zh-tw/docs/utilities/kb"
title: "知識庫"
description: "知識庫框架 — 程式碼智慧與語意搜尋。"
locale: "zh-tw"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

用於從 TypeScript 程式碼庫中擷取、建立索引及查詢結構化智慧的知識庫框架。支援 Omnitron 的 MCP 伺服器（`omnitron kb mcp`），讓代理程式能使用與系統堆疊其餘部分相同的原語來推論程式碼庫。

已依據 `packages/kb/src/` 驗證。

## 主要功能 {#what-it-does}

- **擷取**：從 TypeScript 套件中擷取結構化知識（符號、模組、模式、常見陷阱、文件）。
- **索引**：將擷取內容建立索引，存入混合式全文檢索與語意儲存庫。
- **查詢**：支援自然語言提問以及精確的符號／模式查找。

端到端整合：從磁碟上的 `.ts` 檔案出發，在數毫秒內回答「執行 X 的標準做法為何」的問題。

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
| **符號（Symbol）** | 類別、介面、型別、函式、列舉 | `TitanError`, `IUserService`, `cuid()` |
| **模組（Module）** | 套件或功能模組 | `titan-auth`, `omnitron/orchestrator` |
| **模式（Pattern）** | 標準開發範本 | 「service-rpc-module」、「preset-infrastructure」 |
| **陷阱（Gotcha）** | 已知陷阱與重要警告 | 「切勿在 @PostConstruct 內部使用 await」 |
| **規格（Spec）** | 規格文件 | 「付款引擎規格 v0.2」 |
| **文件（Doc）** | 長篇 Markdown 文件 | README、CONTRIBUTING、設計文件 |

每個項目皆包含：id、type、name、summary、body、related（交叉參照）、source-location（檔案 + 行號）。

## 個別套件設定 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

每個套件都會透過 `kb/kb.config.ts` 檔案提供自身的擷取規則：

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

`defineKnowledge` 會填入合理的預設值（`symbols: true`、標準裝飾器集合、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。探索程序會遍歷工作區中的每一個 `kb/kb.config.ts`，並由索引器將結果合併至中央儲存庫。

## CLI {#cli}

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

→ [Omnitron MCP 頁面](../omnitron/mcp.md) 完整涵蓋了代理程式整合的說明。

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

回傳結構與 MCP 工具的回應一致 — 請參閱 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 儲存庫後端 {#store-backends}

| 後端 | 適用情境 | 備註 |
| ------- | ---- | ----- |
| **SurrealKV**（預設） | 本機單一使用者 | 檔案式儲存；重啟後資料仍保留 |
| **SurrealDB**（遠端） | 團隊共用索引 | 需要正在執行的 SurrealDB 執行個體 |
| **In-memory（記憶體內）** | CI／測試 | 非持久化（重啟後消失） |

儲存庫介面（`IKbStore`）採用可插拔設計 — 提供各類型專屬的 upsert 方法以及混合式 `query`：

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

`SurrealKbStore`（來自 `@omnitron-dev/kb/surreal`）是目前唯一內建提供的實作；實作 `IKbStore` 即可將 kb 指向任何你偏好的後端儲存庫。直接初始化或檢視 SurrealDB 結構描述時，`@omnitron-dev/kb/surreal` 亦匯出了 `KB_SCHEMA` 與 `getVectorIndexSchema(dimensions)`。

## Titan DI 整合與子路徑匯出 {#titan-di-and-subpaths}

執行於 Titan 上的應用程式可透過 `@omnitron-dev/kb/titan` 直接註冊知識庫：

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

`KnowledgeBaseModule.forRoot` 會將 `KB_CONFIG`、`KB_STORE`（由 `SurrealKbStore` 支援）以及 `KB_SERVICE`（`KnowledgeBaseService`）註冊為單例。

較底層的擷取與規格處理工具則透過專屬子路徑匯出：

| 進入點 | 主要匯出項目 |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## 混合搜尋 {#hybrid-search}

每個項目皆建立兩種索引：

| 索引 | 驅動程式 | 使用情境 |
| ----- | ------ | -------- |
| **BM25 全文檢索** | SurrealKV 原生支援 | 精確／部分名稱比對；關鍵字查詢 |
| **語意嵌入向量** | 選用（視設定的模型而定） | 開放式提問、同義改寫查詢 |

預設查詢會同時執行兩者並合併排序。純關鍵字查詢無須嵌入模型即可運作；支援語意的查詢則需要接上嵌入模型。

### 嵌入模型設定 {#embedding-model-setup}

`KnowledgeBase` 預設使用 `NullEmbeddingProvider`（不產生語意向量）。若要啟用語意搜尋，請傳入真正的提供者 — 嵌入模型提供者位於 `@omnitron-dev/kb/embeddings` 子路徑中：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

內建提供的提供者包含：`NullEmbeddingProvider`（預設值，亦自套件根目錄匯出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 與 `VoyageEmbeddingProvider`。若未設定真正的提供者，語意搜尋將不執行任何動作 — 全文檢索仍可正常運作。

## 自動探索 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 會在執行 `reindex()` 時於內部自動執行此流程。建構函式會接收內建跨切面規格的路徑；`discover(workspaceRoot)` 方法則會自動找出工作區中的所有 `kb/kb.config.ts`，無須手動列舉。

## 何時適合直接使用此套件 {#when-youd-use-this-directly}

- **建置自訂 MCP 伺服器**：在標準 kb 基礎之上擴充專案專屬工具。
- **程式化產生文件**：從 KB 項目自動生成說明文件。
- **內部搜尋介面**：將 kb 查詢串接至搜尋框中。
- **架構分析報告**：查詢「哪些項目相依於 titan-auth」以產生相依關係圖。

對多數使用者而言，`omnitron kb mcp` CLI 已足夠滿足需求。

## 效能表現 {#performance}

| 操作 | 耗時 |
| -- | ---- |
| 索引 1,000 個原始碼檔案（完整索引） | 約 10–30 秒 |
| 單一變更檔案的增量重新索引 | 約 50–200 毫秒 |
| 全文檢索查詢 | 低於 10 毫秒 |
| 語意查詢（含嵌入向量） | 冷啟動約 50–200 毫秒；預熱後低於 50 毫秒 |
| MCP 伺服器啟動（冷啟動） | 約 1–3 秒 |
| MCP 工具呼叫（預熱後） | 約 10–50 毫秒 |

嵌入模型是主要耗時來源，其餘操作幾乎不花時間。

## 在技術堆疊中的定位 {#where-it-sits-in-the-stack}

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

同一份儲存庫產物同時服務人類與代理程式的查詢 — 不存在額外分離的「代理程式專用 API」。

## 延伸閱讀 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 建構於此套件之上的代理程式整合
- [Omnitron / CLI 知識庫](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 指令集
- [common](./common.md) — kb 內部使用的公用程式原語
