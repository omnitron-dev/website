---
sidebar_position: 6
id: "zh-tw/utilities/kb"
slug: "/zh-tw/docs/utilities/kb"
title: "知識庫 (kb)"
description: "知識庫框架 — 程式碼智慧分析與語意搜尋。"
locale: "zh-tw"
canonicalId: "utilities/kb"
canonicalSha256: "f2baf841bf6a5927"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

一套用於從 TypeScript 程式碼庫中擷取、建立索引並查詢結構化知識的知識庫框架。
支援 Omnitron 的 MCP 伺服器（`omnitron kb mcp`），讓代理程式能使用與技術堆疊其他部分相同的基礎原語來推論程式碼庫。

已針對 `packages/kb/src/` 進行驗證。

## 功能介紹 {#what-it-does}

- 從 TypeScript 套件中**擷取**結構化知識（符號、模組、模式、常見陷阱、文件）。
- 將擷取內容**建立索引**至全文檢索與語意搜尋的混合儲存區。
- 透過自然語言問題與精確的符號/模式查找進行**查詢**。

端對端流程：從磁碟上的 `.ts` 檔案出發，在數毫秒內回答「找出執行 X 的標準做法」。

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
| **Symbol** | 類別、介面、型別、函式、列舉 | `TitanError`、`IUserService`、`cuid()` |
| **Module** | 套件或功能模組 | `titan-auth`、`omnitron/orchestrator` |
| **Pattern** | 標準開發範式 | 「service-rpc-module」、「preset-infrastructure」 |
| **Gotcha** | 已知陷阱與重要警告 | 「切勿在 @PostConstruct 內部使用 await」 |
| **Spec** | 規格文件 | 「Payments engine spec v0.2」 |
| **Doc** | 長篇 Markdown 文件 | README、CONTRIBUTING、設計文件 |

每個項目皆包含：id、type、name、summary、body、related（交叉參照）與 source-location（檔案與行號）。

## 套件專屬設定 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

每個套件都透過 `kb/kb.config.ts` 檔案提供自身的擷取規則：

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

`defineKnowledge` 會填入合理的預設值（`symbols: true`、一組標準裝飾器、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。探索機制會遍歷工作區尋找每個 `kb/kb.config.ts`，並由索引器將結果合併至中央儲存區。

## 命令列介面 (CLI) {#cli}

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

→ [Omnitron MCP 頁面](../omnitron/mcp.md)完整涵蓋了代理程式整合的說明。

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

回傳結構與 MCP 工具回應相對應 — 請參閱 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 儲存後端 {#store-backends}

| 後端 | 適用情境 | 備註 |
| ------- | ---- | ----- |
| **SurrealKV**（預設） | 本機單一使用者 | 檔案式儲存；重啟後資料仍保留 |
| **SurrealDB**（遠端） | 團隊共用索引 | 需要運行中的 SurrealDB 執行個體 |
| **In-memory** | CI / 測試 | 非持久化（揮發性） |

儲存介面（`IKbStore`）採用可插拔設計 — 提供依類型區分的 upsert 方法以及混合式 `query`：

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

`SurrealKbStore`（來自 `@omnitron-dev/kb/surreal`）是目前內建提供的唯一實作（`surrealdb` 為選用的對等相依套件 — 使用 `SurrealKbStore` 時請安裝它）；您也可實作 `IKbStore`，將 kb 指向任何偏好的後端儲存區。當需要直接初始化或檢視 SurrealDB 結構描述時，`@omnitron-dev/kb/surreal` 亦匯出了 `KB_SCHEMA` 與 `getVectorIndexSchema(dimensions)`。

## Titan DI 整合與子路徑匯出 {#titan-di-and-subpaths}

在 Titan 上執行的應用程式可直接透過 `@omnitron-dev/kb/titan` 註冊知識庫：

```typescript
import os from 'node:os';
import path from 'node:path';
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
      // Resolve home paths explicitly — `forRoot` passes `surrealkv://${dbPath}`
      // verbatim without expanding `~`.
      dbPath: path.join(os.homedir(), '.omnitron', 'kb.db'),
      root: process.cwd(),
      autoIndex: true,
    }),
  ],
})
export class KbAppModule {}
```

`KnowledgeBaseModule.forRoot` 會將 `KB_CONFIG`、`KB_STORE`（由 `SurrealKbStore` 支援）與 `KB_SERVICE`（`KnowledgeBaseService`）註冊為單例（singleton）。此套件同時提供 `kb-extract` CLI 執行檔，並從套件根路徑匯出 `Indexer` 與 `KnowledgeBase`。

較底層的擷取與規格工具則透過專屬子路徑提供：

| 進入點 | 主要匯出項目 |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` 與套件資訊清單探索輔助函式 |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## 混合搜尋 {#hybrid-search}

每個項目皆建立兩種索引：

| 索引 | 驅動程式 | 使用情境 |
| ----- | ------ | -------- |
| **BM25 全文檢索** | SurrealKV 原生 | 精確/部分名稱比對；關鍵字查詢 |
| **語意嵌入向量** | 選用（取決於設定的模型） | 開放式問題、換句話說的查詢 |

預設查詢會同時執行兩者並合併排序。純關鍵字查詢無需嵌入向量即可運作；具備語意理解的查詢則需要接上嵌入模型。

### 嵌入模型設定 {#embedding-model-setup}

`KnowledgeBase` 預設使用 `NullEmbeddingProvider`（不產生語意向量）。若要啟用語意搜尋，請傳入真實的提供者 — 嵌入提供者位於 `@omnitron-dev/kb/embeddings` 子路徑：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

內建提供者包含：`NullEmbeddingProvider`（預設值，亦從套件根路徑匯出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 與 `VoyageEmbeddingProvider`。若未提供真實的提供者，語意搜尋將不執行任何動作 — 但全文檢索仍可正常運作。

## 探索機制 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 會在執行 `reindex()` 時於內部呼叫此機制。建構函式接收內建跨切面規格（cross-cutting specs）的路徑；`discover(workspaceRoot)` 方法則會找出工作區內的每一個 `kb/kb.config.ts`，無需手動逐一列出。

## 何時直接使用此套件 {#when-youd-use-this-directly}

- 在標準 kb 基礎之上**建構自訂 MCP 伺服器**，搭配專案專屬工具。
- 從知識庫項目以程式化方式**產生文件**。
- **內部搜尋介面** — 將 kb 查詢串接至搜尋框。
- **架構報告** — 查詢「what depends on titan-auth」以產生相依性圖表。

對大多數使用者而言，`omnitron kb mcp` CLI 已足夠滿足需求。

## 效能表現 {#performance}

| 操作 | 時間 |
| -- | ---- |
| 完整索引 1,000 個原始碼檔案 | 約 10–30 秒 |
| 單一變更檔案的增量重新索引 | 約 50–200 毫秒 |
| 全文查詢 | 低於 10 毫秒 |
| 語意查詢（含嵌入向量） | 冷啟動約 50–200 毫秒；暖啟動低於 50 毫秒 |
| MCP 伺服器啟動（冷啟動） | 約 1–3 秒 |
| MCP 工具呼叫（暖啟動） | 約 10–50 毫秒 |

嵌入模型是主要耗時來源；其餘操作幾乎不耗費時間。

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

同一份儲存區產物同時服務人類與代理程式的查詢 — 沒有獨立的「代理程式 API」。

## 延伸閱讀 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 建構於此套件之上的代理程式整合
- [Omnitron / CLI 知識庫](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 指令
- [common](./common.md) — kb 內部使用的公用原語
