---
sidebar_position: 6
id: "zh-tw/utilities/kb"
slug: "/zh-tw/docs/utilities/kb"
title: "知識庫 (kb)"
description: "知識庫框架 — 程式碼智慧分析與語意搜尋。"
locale: "zh-tw"
canonicalId: "utilities/kb"
canonicalSha256: "b2676b9caa170972"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

一套用於從 TypeScript 程式碼庫擷取、建立索引並查詢結構化資訊的知識庫框架。它為 Omnitron 的 MCP 伺服器（`omnitron kb mcp`）提供底層支援，讓代理（Agent）能夠使用與堆疊其餘部分相同的基礎元件來推理程式碼庫。

已依據 `packages/kb/src/` 驗證。

## 功能介紹 {#what-it-does}

- **擷取**：從 TypeScript 套件中擷取結構化知識（符號、模組、設計模式、常見陷阱、文件）。
- **索引**：將擷取結果建立索引至全文檢索與語意混合儲存區。
- **查詢**：支援自然語言提問以及精確的符號或模式查找。

端到端完整流程：從磁碟上的 `.ts` 檔案出發，在數毫秒內回答「找出執行 X 的標準作法」等問題。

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
| ---- | ---- | ---- |
| **Symbol**（符號） | 類別、介面、型別、函式、列舉 | `TitanError`, `IUserService`, `cuid()` |
| **Module**（模組） | 套件或功能模組 | `titan-auth`, `omnitron/orchestrator` |
| **Pattern**（模式） | 標準開發範式 | "service-rpc-module"、"preset-infrastructure" |
| **Gotcha**（陷阱） | 已知問題與關鍵警告 | "Don't await inside @PostConstruct" |
| **Spec**（規格） | 規格文件 | "Payments engine spec v0.2" |
| **Doc**（文件） | 長篇 Markdown 文件 | README、CONTRIBUTING、設計文件 |

每個項目皆包含：id、type、name、summary、body、related（交叉參照）與 source-location（檔案與行號）。

## 單一套件設定 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

每個套件透過 `kb/kb.config.ts` 檔案提供各自的擷取規則：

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

`defineKnowledge` 會填入合理的預設值（`symbols: true`、標準裝飾器集合、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。（`relationships` 雖存在於設定型別中，但在 `v0.4.47` 中不會被探索或索引流程讀取。）探索機制會掃描工作區中的每一個 `kb/kb.config.ts`，並由索引器將結果合併至中央儲存區。

## 命令列介面 (CLI) {#cli}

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

*（注意：CLI 選項解析可接受 `--watch`，且型別上亦存在 `IKbModuleConfig.watchMode`，但在 `v0.4.47` 中尚未實作監看模式 — `omnitron kb index` 會執行單次重新索引後即結束。）*

→ [Omnitron MCP 頁面](../omnitron/mcp.md) 完整涵蓋代理整合的相關說明。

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` 亦接受 `builtinSpecs` 與 `usePrebuilt`。請注意，`IQueryOptions.includeScores`、`IQueryResult.scores`、`IKbModuleConfig.watchMode` 與 `IKbModuleConfig.additionalSpecs` 雖已宣告於型別上，但在 `v0.4.47` 中標記為 `NOT IMPLEMENTED`（尚未實作）。套件根目錄匯出亦包含 `SpecsManager` 與 `SpecsParser`。

回傳格式與 MCP 工具的回應結構相對應 — 請參閱 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 儲存後端 {#store-backends}

| 後端 | 適用情境 | 備註 |
| ---- | ---- | ---- |
| **SurrealKV**（預設） | 本機單一使用者 | 檔案式儲存；重啟後資料仍保留 |
| **SurrealDB**（遠端） | 團隊共用索引 | 需要正在執行的 SurrealDB 執行個體 |
| **In-memory**（記憶體內） | CI / 測試 | 暫時性（非持久） |

儲存介面（`IKbStore`）支援可抽換實作 — 包含依類型區分的 upsert 方法以及混合式 `query`：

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

`SurrealKbStore`（來自 `@omnitron-dev/kb/surreal`）是目前唯一隨附的實作（`surrealdb` 為選用的 peer dependency — 使用 `SurrealKbStore` 時請安裝它）；您也可以實作 `IKbStore`，將 kb 指向任何偏好的儲存後端。當需要直接初始化或檢查 SurrealDB 結構描述（Schema）時，`@omnitron-dev/kb/surreal` 亦匯出 `KB_SCHEMA` 與 `getVectorIndexSchema(dimensions)`。

## Titan DI 整合與子路徑匯出 {#titan-di-and-subpaths}

執行於 Titan 上的應用程式可透過 `@omnitron-dev/kb/titan` 的 Token（`KB_CONFIG`、`KB_STORE`、`KB_SERVICE`）註冊 `KnowledgeBase` 或 `KnowledgeBaseService` 執行個體：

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

:::note{title="`v0.4.47` 中 `KnowledgeBaseModule.forRoot` 的相容性"}
`@omnitron-dev/kb/titan` 亦匯出 `KnowledgeBaseModule.forRoot(...)`，但其將 `module` 設定為 `'KnowledgeBaseModule'`（字串）而非類別建構函式。Titan 的 `ModuleRegistry` 要求 `DynamicModule.module` 必須為類別建構函式（不過 Nexus 支援 `{ provide, useValue }` 提供者物件），因此請如上方所示直接使用 `[TOKEN, { useValue }]` 註冊 `KnowledgeBase` / `SurrealKbStore`。
:::

此套件亦隨附 `kb-extract` CLI 執行檔，並從套件根目錄與 `KnowledgeBase` 一同匯出 `Indexer`、`SpecsManager` 及 `SpecsParser`。

較底層的擷取與規格工具則透過專屬子路徑提供：

| 進入點 | 主要匯出 |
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
| ---- | -------- | -------- |
| **BM25 全文檢索** | SurrealKV 原生 | 精確／部分名稱比對；關鍵字查詢 |
| **語意嵌入向量** | 選用（取決於設定的模型） | 開放式提問、換句話說的查詢 |

預設查詢會同時執行兩者並進行綜合排序。純關鍵字查詢不需嵌入向量即可運作；具備語意理解的查詢則需接上嵌入模型。

### 嵌入模型設定 {#embedding-model-setup}

`KnowledgeBase` 預設使用 `NullEmbeddingProvider`（不產生語意向量）。若要啟用語意搜尋，請傳入真實的提供者 — 嵌入模型提供者位於 `@omnitron-dev/kb/embeddings` 子路徑：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

隨附的提供者包含：`NullEmbeddingProvider`（預設值，亦從套件根目錄匯出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 與 `VoyageEmbeddingProvider`。若未設定真實的提供者，語意搜尋將不執行任何動作，但全文檢索仍可正常運作。

## 探索機制 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 會在執行 `reindex()` 時於內部執行此流程。建構函式接收內建跨切面（cross-cutting）規格的路徑；`discover(workspaceRoot)` 方法則會自動找出工作區中的每一個 `kb/kb.config.ts`，無須手動列舉。

## 直接使用的時機 {#when-youd-use-this-directly}

- **建置自訂 MCP 伺服器**：在標準 kb 基礎上加入專案專屬工具。
- **以程式化方式產生文件**：從 KB 項目自動產出文件。
- **內部搜尋介面**：將 kb 查詢串接至搜尋框中。
- **架構分析報告**：查詢「what depends on titan-auth」以產生相依性圖表。

對大多數使用者而言，`omnitron kb mcp` CLI 已足夠應付需求。

## 效能表現 {#performance}

| 操作 | 耗時 |
| ---- | ---- |
| 索引 1,000 個原始碼檔案（完整） | 約 10–30 秒 |
| 1 個變更檔案的增量重新索引 | 約 50–200 毫秒 |
| 全文查詢 | 低於 10 毫秒 |
| 語意查詢（含嵌入向量） | 冷啟動約 50–200 毫秒；暖快取低於 50 毫秒 |
| MCP 伺服器啟動（冷啟動） | 約 1–3 秒 |
| MCP 工具呼叫（暖狀態） | 約 10–50 毫秒 |

嵌入模型是主要耗時來源；其餘操作幾乎不耗費成本。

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

此儲存區是同時服務人類查詢與代理查詢的同一份產物 — 不存在額外分離的「代理 API」。

## 延伸閱讀 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 建構於此套件之上的代理整合
- [Omnitron / CLI 知識庫](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 命令說明
- [common](./common.md) — kb 內部使用的公用基礎元件
