---
sidebar_position: 6
id: "zh-tw/utilities/kb"
slug: "/zh-tw/docs/utilities/kb"
title: "知識庫（kb）"
description: "知識庫架構 — 程式碼智慧分析與語意搜尋。"
locale: "zh-tw"
canonicalId: "utilities/kb"
canonicalSha256: "7f1bce059f813b8c"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

一套用於從 TypeScript 程式碼庫擷取、索引並查詢結構化智慧資訊的知識庫架構。它為 Omnitron 的 MCP 伺服器（`omnitron kb mcp`）提供底層支援，讓代理程式能夠使用與技術堆疊其餘部分相同的基礎原語來推理整個程式碼庫。

已針對 `packages/kb/src/` 驗證。

## 功能介紹 {#what-it-does}

- **擷取**來自 TypeScript 套件的結構化知識（符號、模組、模式、注意事項、文件）。
- 將擷取的內容**索引**至結合全文檢索與語意搜尋的混合式儲存庫。
- 透過自然語言提問與精確的符號/模式查詢來進行**檢索**。

端到端流程：從磁碟上的 `.ts` 檔案出發，在數毫秒內即可回答「執行 X 的標準做法是什麼」等問題。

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
| **Symbol** | 類別、介面、型別、函式、列舉 | `TitanError`, `IUserService`, `cuid()` |
| **Module** | 套件或功能模組 | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | 標準開發範式 | 「service-rpc-module」、「preset-infrastructure」 |
| **Gotcha** | 已知陷阱與重要警告 | 「請勿在 @PostConstruct 中使用 await」 |
| **Spec** | 規格文件 | 「付款引擎規格 v0.2」 |
| **Doc** | 長篇 Markdown 文件 | README、CONTRIBUTING、設計文件 |

每個項目皆包含：id、type、name、summary、body、related（交叉參照）與 source-location（檔案路徑 + 行號）。

## 各套件組態 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

每個套件皆可透過 `kb/kb.config.ts` 檔案提供各自的擷取規則：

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

`defineKnowledge` 會自動填入合理的預設值（`symbols: true`、一組標準裝飾器集合、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。（`relationships` 雖然存在於組態型別中，但在 `v0.4.43` 版本中探索與索引階段並不會讀取該欄位。）探索機制會掃描整個工作區中的所有 `kb/kb.config.ts` 檔案，並由索引器將結果合併至中央儲存庫。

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

*(注意：CLI 選項解析器可接受 `--watch`，且型別上亦定義了 `IKbModuleConfig.watchMode`，但監看模式在 `v0.4.43` 中尚未實作 — `omnitron kb index` 只會執行單次重新索引後即結束。)*

→ [Omnitron MCP 頁面](../omnitron/mcp.md) 完整說明了代理程式整合方式。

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

`KnowledgeBaseConfig` 亦支援傳入 `builtinSpecs` 與 `usePrebuilt`。請注意，`IQueryOptions.includeScores`、`IQueryResult.scores`、`IKbModuleConfig.watchMode` 與 `IKbModuleConfig.additionalSpecs` 雖已宣告於型別上，但在 `v0.4.43` 中皆標記為 `NOT IMPLEMENTED`。套件根匯出亦包含 `SpecsManager` 與 `SpecsParser`。

回傳資料結構與 MCP 工具的回應格式一致 — 請參閱 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 儲存庫後端 {#store-backends}

| 後端 | 適用情境 | 備註 |
| ---- | -------- | ---- |
| **SurrealKV**（預設） | 本機單人使用 | 以檔案為基礎；重啟後資料仍會保留 |
| **SurrealDB**（遠端） | 團隊共用索引 | 需要有運作中的 SurrealDB 執行個體 |
| **In-memory** | CI / 測試 | 非永久性（揮發性）儲存 |

儲存庫介面（`IKbStore`）採用可插拔設計 — 提供依類型區分的 upsert 方法以及混合式 `query` 方法：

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

`SurrealKbStore`（來自 `@omnitron-dev/kb/surreal`）是目前唯一隨附的實作（`surrealdb` 為選用的同級相依套件 — 使用 `SurrealKbStore` 時請自行安裝）；您亦可實作 `IKbStore`，將 kb 指向任何偏好的底層儲存庫。此外，當需要直接初始化或檢查 SurrealDB 結構描述時，`@omnitron-dev/kb/surreal` 亦匯出了 `KB_SCHEMA` 與 `getVectorIndexSchema(dimensions)`。

## Titan DI 整合與子路徑匯出 {#titan-di-and-subpaths}

執行於 Titan 上的應用程式可透過 `@omnitron-dev/kb/titan` 權杖（`KB_CONFIG`、`KB_STORE`、`KB_SERVICE`）註冊 `KnowledgeBase` 或 `KnowledgeBaseService` 執行個體：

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

:::note{title="`KnowledgeBaseModule.forRoot` 在 `v0.4.43` 中的相容性"}
`@omnitron-dev/kb/titan` 亦匯出了 `KnowledgeBaseModule.forRoot(...)`，該方法會回傳字串形式的 `module` 名稱與 NestJS 風格的 `{ provide, useValue }` 提供者物件，而非具備 Nexus tuple 提供者的類別模組。由於 Titan 的 `ModuleRegistry` 需要類別建構函式與 Nexus 提供者 tuple，因此請如上方範例所示，直接使用 `[TOKEN, { useValue }]` 註冊 `KnowledgeBase` / `SurrealKbStore`。
:::

本套件同時隨附 `kb-extract` CLI 執行檔，並在套件根目錄中與 `KnowledgeBase` 一併匯出 `Indexer`、`SpecsManager` 與 `SpecsParser`。

較底層的擷取與規格處理工具則透過專屬子路徑匯出：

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
| ---- | -------- | -------- |
| **BM25 全文檢索** | SurrealKV 原生 | 精確 / 部分名稱比對；關鍵字查詢 |
| **語意嵌入向量** | 選用（取決於組態的模型） | 開放式提問、同義改寫查詢 |

預設查詢會同時執行兩者並進行綜合排序。純關鍵字查詢無須嵌入向量即可運作；具備語意理解能力的查詢則須接上嵌入模型。

### 嵌入模型設定 {#embedding-model-setup}

`KnowledgeBase` 預設使用 `NullEmbeddingProvider`（不產生語意向量）。若要啟用語意搜尋，請傳入實際的提供者 — 各項嵌入提供者位於 `@omnitron-dev/kb/embeddings` 子路徑下：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

隨附的提供者包含：`NullEmbeddingProvider`（預設值，亦自套件根目錄匯出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 與 `VoyageEmbeddingProvider`。若未設定實際的提供者，語意搜尋將不執行任何動作 — 但全文檢索仍可正常運作。

## 自動探索 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 會在執行 `reindex()` 時於內部執行此流程。建構函式接收內建跨切面規格的路徑；`discover(workspaceRoot)` 方法則會自動找出工作區內所有的 `kb/kb.config.ts`，無須手動逐一列出。

## 何時需要直接使用此套件 {#when-youd-use-this-directly}

- **建置自訂 MCP 伺服器**：在標準 kb 基礎上擴充專案專屬工具。
- **以程式化方式產生文件**：直接從知識庫項目產生技術文件。
- **內部搜尋介面**：將 kb 查詢串接至搜尋框中。
- **架構分析報告**：查詢「有哪些模組相依於 titan-auth」以產生相依性圖表。

對大多數使用者而言，使用 `omnitron kb mcp` CLI 已相當足夠。

## 效能表現 {#performance}

| 操作 | 耗時 |
| ---- | ---- |
| 索引 1,000 個原始碼檔案（完整索引） | 約 10–30 秒 |
| 單一異動檔案的增量重新索引 | 約 50–200 毫秒 |
| 全文檢索查詢 | 低於 10 毫秒 |
| 語意查詢（含嵌入向量） | 冷啟動約 50–200 毫秒；暖快取低於 50 毫秒 |
| MCP 伺服器啟動（冷啟動） | 約 1–3 秒 |
| MCP 工具呼叫（暖快取） | 約 10–50 毫秒 |

主要耗時來自嵌入模型；其餘操作的成本幾乎可以忽略。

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

此儲存庫是同時服務人類與代理程式查詢的同一份產物 — 不需要另外建置獨立的「代理程式專用 API」。

## 延伸閱讀 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 建構於本套件之上的代理程式整合機制
- [Omnitron / CLI 知識庫](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 指令集
- [common](./common.md) — kb 內部使用的公用原語
