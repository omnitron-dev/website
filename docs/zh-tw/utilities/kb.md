---
sidebar_position: 6
id: "zh-tw/utilities/kb"
slug: "/zh-tw/docs/utilities/kb"
title: "知識庫 (kb)"
description: "知識庫框架 — 程式碼智慧分析與語意搜尋。"
locale: "zh-tw"
canonicalId: "utilities/kb"
canonicalSha256: "ce92c5823ed286c1"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

一套用於從 TypeScript 程式碼庫中擷取、建立索引並查詢結構化知識的知識庫框架。為 Omnitron 的 MCP 伺服器（`omnitron kb mcp`）提供支援，讓代理程式能夠使用與其餘技術堆疊相同的基礎原語來推理程式碼庫。

已針對 `packages/kb/src/` 完成驗證。

## 功能特色 {#what-it-does}

- 從 TypeScript 套件中**擷取**結構化知識（符號、模組、模式、注意事項、文件）。
- 將擷取出的內容**建立索引**至混合式全文與語意儲存區。
- 透過自然語言問題以及精確的符號／模式查找進行**查詢**。

端到端流程：從磁碟上的 `.ts` 檔案開始，在數毫秒內即可回答「尋找執行 X 的標準方式」等問題。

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
| **Symbol** | 類別、介面、型別、函式、列舉 | `TitanError`, `IUserService`, `cuid()` |
| **Module** | 套件或功能模組 | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | 標準開發範式 | 「service-rpc-module」、「preset-infrastructure」 |
| **Gotcha** | 已知陷阱與重要警告 | 「不要在 @PostConstruct 內使用 await」 |
| **Spec** | 規格文件 | 「付款引擎規格 v0.2」 |
| **Doc** | 長篇 Markdown 文件 | README、CONTRIBUTING、設計文件 |

每個項目皆包含：id、type、name、summary、body、related（交叉參照）、source-location（檔案 + 行號）。

## 各套件設定 — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` 會填入合理的預設值（`symbols: true`、標準裝飾器集合、`entryPoints: ['src/index.ts']`、`specs: './specs'`）。探索機制會走訪工作區中的每一個 `kb/kb.config.ts`，並由索引器將結果合併至中央儲存區。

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

→ [Omnitron MCP 頁面](../omnitron/mcp.md)完整說明了代理程式整合方式。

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

回傳結構與 MCP 工具回應完全對應——請參閱 [Omnitron MCP](../omnitron/mcp.md#kb-tools)。

## 儲存後端 {#store-backends}

| 後端 | 適用時機 | 備註 |
| ------- | ---- | ----- |
| **SurrealKV**（預設） | 本機單一使用者 | 檔案式儲存；重啟後資料仍保留 |
| **SurrealDB**（遠端） | 團隊共用索引 | 需要正在執行的 SurrealDB 執行個體 |
| **In-memory** | CI / 測試 | 揮發性（記憶體內儲存） |

儲存介面（`IKbStore`）支援可插拔設計——提供依類型區分的 upsert 方法以及混合式 `query`：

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

`SurrealKbStore`（來自 `@omnitron-dev/kb/surreal`）是目前唯一內建的實作；您可以實作 `IKbStore`，將 kb 指向任何偏好的底層儲存空間。

## 混合式搜尋 {#hybrid-search}

每個項目皆會建立兩種索引：

| 索引 | 驅動程式 | 使用情境 |
| ----- | ------ | -------- |
| **BM25 全文檢索** | SurrealKV 原生 | 精確／部分名稱比對；關鍵字查詢 |
| **語意嵌入向量** | 選用（取決於設定的模型） | 開放式問題、換句話說查詢 |

預設查詢會同時執行兩者並進行合併排序。純關鍵字查詢無需嵌入向量即可運作；具備語意理解能力的查詢則需要連結嵌入模型。

### 嵌入模型設定 {#embedding-model-setup}

`KnowledgeBase` 預設使用 `NullEmbeddingProvider`（無語意向量）。若要啟用語意搜尋，請傳入實際的提供者——嵌入模型提供者位於 `@omnitron-dev/kb/embeddings` 子路徑下：

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

內建的提供者包含：`NullEmbeddingProvider`（預設值，亦從套件根目錄匯出）、`OllamaEmbeddingProvider`、`OpenAIEmbeddingProvider` 與 `VoyageEmbeddingProvider`。若未設定實際的提供者，語意搜尋將不執行任何操作——全文檢索仍可正常運作。

## 自動探索 {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` 會在 `reindex()` 期間於內部執行此流程。建構函式會接收內建跨領域規格的路徑；`discover(workspaceRoot)` 方法則會自動尋找工作區中的每一個 `kb/kb.config.ts`，無需手動逐一列出。

## 直接使用此套件的時機 {#when-youd-use-this-directly}

- 在標準 kb 基礎之上，**建置具有專案專屬工具的自訂 MCP 伺服器**。
- 從 KB 項目**以程式化方式產生文件**。
- **內部搜尋介面**——將 kb 查詢直接串接至搜尋框。
- **架構報告**——查詢「what depends on titan-auth（哪些項目相依於 titan-auth）」以產生相依性圖表。

對大多數使用者而言，使用 `omnitron kb mcp` CLI 即已足夠。

## 效能表現 {#performance}

| 操作 | 時間 |
| -- | ---- |
| 索引 1,000 個原始碼檔案（完整） | 約 10–30 秒 |
| 單一變更檔案的增量重建索引 | 約 50–200 毫秒 |
| 全文查詢 | 低於 10 毫秒 |
| 語意查詢（含嵌入向量） | 冷啟動約 50–200 毫秒；暖機後低於 50 毫秒 |
| MCP 伺服器啟動（冷啟動） | 約 1–3 秒 |
| MCP 工具呼叫（暖機後） | 約 10–50 毫秒 |

主要開銷來自嵌入模型；其餘操作的成本幾乎可以忽略。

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

同一個儲存產物即可同時服務人類與代理程式的查詢——無需額外維護獨立的「代理程式 API」。

## 延伸閱讀 {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — 建置於此套件之上的代理程式整合
- [Omnitron / CLI 知識庫](../omnitron/cli.md#knowledge-base-mcp) — `omnitron kb ...` 指令
- [common](./common.md) — kb 內部使用的公用原語
