---
sidebar_position: 6
id: "vi/utilities/kb"
slug: "/vi/docs/utilities/kb"
title: "Cơ sở tri thức (kb)"
description: "Framework cơ sở tri thức — phân tích mã nguồn thông minh và tìm kiếm ngữ nghĩa."
locale: "vi"
canonicalId: "utilities/kb"
canonicalSha256: "8d7d19d59cb7d934"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Một framework cơ sở tri thức dùng để trích xuất, lập chỉ mục và truy vấn thông tin có cấu trúc từ các codebase TypeScript. Cung cấp nền tảng cho MCP server của Omnitron (`omnitron kb mcp`) để các agent có thể suy luận về codebase bằng chính những thành phần nguyên thủy mà phần còn lại của stack đang sử dụng.

Đã được kiểm chứng đối chiếu với `packages/kb/src/`.

## Chức năng chính {#what-it-does}

- **Trích xuất** tri thức có cấu trúc (symbol, module, pattern, gotcha, tài liệu) từ các package TypeScript.
- **Lập chỉ mục** dữ liệu đã trích xuất vào kho lưu trữ kết hợp tìm kiếm toàn văn và tìm kiếm ngữ nghĩa.
- **Truy vấn** bằng các câu hỏi ngôn ngữ tự nhiên cũng như tra cứu chính xác theo symbol/pattern.

Quy trình khép kín: từ các tệp `.ts` trên ổ đĩa đến câu trả lời "tìm cách chuẩn để thực hiện X" chỉ trong vài mili-giây.

## Kiến trúc {#architecture}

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

## Các loại mục tri thức {#entry-types}

| Loại | Ý nghĩa | Ví dụ |
| ---- | ------- | ----- |
| **Symbol** | Class, interface, type, function, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Package hoặc feature module | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Công thức phát triển chuẩn mực | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Cạm bẫy đã biết + cảnh báo quan trọng | "Don't await inside @PostConstruct" |
| **Spec** | Tài liệu đặc tả | "Payments engine spec v0.2" |
| **CodeChunk** (`chunk`) | Đoạn mã nguồn phục vụ tìm kiếm/tạo embedding | Đoạn trích tệp/phần mã đã được trích xuất |

Các bản ghi `IKnowledgeEntry` có thể truy vấn chứa các trường: `id`, `kind` (`'api' | 'spec' | 'chunk' | 'gotcha' | 'pattern'`), `module`, `title`, `content`, `tags` và `tokens` (`filePath` và `line` được lưu trên `ISymbolDoc`).

## Cấu hình theo từng package — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Mỗi package đóng góp các quy tắc trích xuất riêng từ tệp `kb/kb.config.ts`:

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

`defineKnowledge` điền sẵn các giá trị mặc định hợp lý (`symbols: true`, một tập decorator chuẩn, `entryPoints: ['src/index.ts']`, `specs: './specs'`). (`relationships` có mặt trong kiểu cấu hình nhưng chưa được đọc bởi quá trình khám phá hoặc lập chỉ mục trong `v0.4.51`.) Bộ khám phá sẽ duyệt toàn bộ workspace để tìm mọi tệp `kb/kb.config.ts` và bộ lập chỉ mục sẽ hợp nhất kết quả vào kho lưu trữ trung tâm.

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

*(Lưu ý: `--watch` được trình phân tích tùy chọn CLI chấp nhận và `IKbModuleConfig.watchMode` có tồn tại trên kiểu dữ liệu, nhưng chế độ watch chưa được triển khai trong `v0.4.51` — `omnitron kb index` chạy lập chỉ mục lại một lần rồi thoát.)*

→ [Trang Omnitron MCP](../omnitron/mcp.md) trình bày đầy đủ về phần tích hợp agent.

## API lập trình {#programmatic-api}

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

`KnowledgeBaseConfig` cũng chấp nhận `builtinSpecs` và `usePrebuilt`. Lưu ý rằng `IQueryOptions.includeScores`, `IQueryResult.scores`, `IKbModuleConfig.watchMode` và `IKbModuleConfig.additionalSpecs` đã được khai báo trên các kiểu dữ liệu nhưng được đánh dấu là `NOT IMPLEMENTED` trong `v0.4.51`. Các export ở root cũng bao gồm `SpecsManager` và `SpecsParser`.

Cấu trúc dữ liệu trả về tương ứng với các phản hồi của công cụ MCP — xem [Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Các backend lưu trữ {#store-backends}

| Backend | Khi nào dùng | Ghi chú |
| ------- | ------------ | ------- |
| **SurrealKV** (mặc định) | Cục bộ cho một người dùng | Dựa trên tệp; giữ nguyên dữ liệu sau khi khởi động lại |
| **SurrealDB** (từ xa) | Chỉ mục dùng chung cho cả nhóm | Yêu cầu một instance SurrealDB đang chạy |
| **In-memory** | CI / kiểm thử | Lưu tạm trong bộ nhớ |

Giao diện lưu trữ (`IKbStore`) có thể thay thế linh hoạt — gồm các phương thức upsert theo từng loại cùng với phương thức `query` kết hợp:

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

`SurrealKbStore` (từ `@omnitron-dev/kb/surreal`) là bản triển khai duy nhất được đóng gói sẵn (`surrealdb` là một peer dependency tùy chọn — hãy cài đặt nó khi sử dụng `SurrealKbStore`); bạn có thể triển khai `IKbStore` để trỏ kb tới bất kỳ backend lưu trữ nào bạn muốn. `@omnitron-dev/kb/surreal` cũng export `KB_SCHEMA` và `getVectorIndexSchema(dimensions)` khi khởi tạo hoặc kiểm tra trực tiếp schema của SurrealDB.

## Tích hợp Titan DI và các subpath export {#titan-di-and-subpaths}

Các ứng dụng chạy trên Titan có thể đăng ký một instance `KnowledgeBase` hoặc `KnowledgeBaseService` thông qua các token của `@omnitron-dev/kb/titan` (`KB_CONFIG`, `KB_STORE`, `KB_SERVICE`):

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

:::note{title="Khả năng tương thích của `KnowledgeBaseModule.forRoot` trong `v0.4.51`"}
`@omnitron-dev/kb/titan` cũng export `KnowledgeBaseModule.forRoot(...)`, phương thức này đặt `module: 'KnowledgeBaseModule'` (một chuỗi) thay vì một class constructor. `ModuleRegistry` của Titan yêu cầu một class constructor cho `DynamicModule.module` (mặc dù Nexus hỗ trợ các đối tượng provider `{ provide, useValue }`), vì vậy hãy đăng ký trực tiếp `KnowledgeBase` / `SurrealKbStore` bằng `[TOKEN, { useValue }]` như minh họa ở trên.
:::

Package này cũng đi kèm tệp nhị phân CLI `kb-extract` và export `Indexer`, `SpecsManager`, và `SpecsParser` từ root của package cùng với `KnowledgeBase`.

Các công cụ trích xuất và đặc tả cấp thấp hơn được cung cấp qua các subpath riêng biệt:

| Entry point | Các export chính |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` và các hàm hỗ trợ khám phá package-manifest |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Tìm kiếm kết hợp {#hybrid-search}

Hai luồng tìm kiếm trong `SurrealKbStore.query()`:

| Luồng tìm kiếm | Cơ chế | Trường hợp sử dụng |
| -------------- | ------ | ----------------- |
| **Lọc chuỗi con** | `string::contains` trên `spec`, `symbol`, `gotcha`, `pattern` | Từ khóa không phân biệt hoa thường và khớp symbol chính xác/một phần |
| **Embedding ngữ nghĩa** | HNSW cosine KNN tùy chọn trên `spec` (yêu cầu `embeddingDimension` trên `SurrealKbStore`) | Câu hỏi mở, diễn đạt tương đồng |

Mặc định, `query()` thực hiện so khớp chuỗi con không phân biệt hoa thường trên `spec`, `symbol`, `gotcha` và `pattern` (không gồm `chunk`), sau đó có thể nối thêm các kết quả tương đồng cosine HNSW đã loại bỏ trùng lặp từ `spec` mà không xếp hạng lại theo điểm tổng hợp (chưa có chỉ mục toàn văn BM25 trong `v0.4.51`). Các truy vấn thuần từ khóa hoạt động mà không cần embedding; kết quả ngữ nghĩa cần cả embedding provider và giá trị `embeddingDimension` khớp nhau trên `SurrealKbStore`.

### Thiết lập mô hình embedding {#embedding-model-setup}

`KnowledgeBase` mặc định sử dụng `NullEmbeddingProvider` (không tạo vector ngữ nghĩa). Để bật tìm kiếm ngữ nghĩa, hãy truyền vào một provider thực tế từ `@omnitron-dev/kb/embeddings` **và** đặt `embeddingDimension` trên `SurrealKbStore` để `store.initialize()` tạo chỉ mục vector HNSW:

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

Các provider được cung cấp sẵn: `NullEmbeddingProvider` (mặc định, cũng được export từ root của package), `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider` và `VoyageEmbeddingProvider`. Nếu không có provider thực tế, tìm kiếm ngữ nghĩa sẽ không thực hiện gì — tìm kiếm toàn văn vẫn hoạt động bình thường.

## Khám phá {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` tự động chạy bước này bên trong `reindex()`. Constructor nhận đường dẫn tới các bản đặc tả liên miền tích hợp sẵn; phương thức `discover(workspaceRoot)` sẽ tìm mọi tệp `kb/kb.config.ts` trong workspace mà bạn không cần liệt kê thủ công.

## Khi nào nên dùng trực tiếp {#when-youd-use-this-directly}

- **Xây dựng một MCP server tùy chỉnh** với các công cụ đặc thù theo dự án dựa trên nền tảng kb tiêu chuẩn.
- **Tạo tài liệu** theo chương trình từ các mục tri thức trong KB.
- **Giao diện tìm kiếm nội bộ** — đưa các truy vấn kb vào ô tìm kiếm.
- **Báo cáo kiến trúc** — truy vấn "những gì phụ thuộc vào titan-auth" để tạo đồ thị phụ thuộc.

Với đa số người dùng, CLI `omnitron kb mcp` là đã đủ.

## Hiệu năng {#performance}

| Tác vụ | Thời gian |
| ------ | --------- |
| Lập chỉ mục 1 000 tệp mã nguồn (toàn bộ) | ~10–30 giây |
| Lập chỉ mục lại tăng dần cho 1 tệp thay đổi | ~50–200 ms |
| Truy vấn toàn văn | dưới 10 ms |
| Truy vấn ngữ nghĩa (có embedding) | ~50–200 ms khi nguội; dưới 50 ms khi ấm |
| Khởi động MCP server (nguội) | ~1–3 giây |
| Gọi công cụ MCP (ấm) | ~10–50 ms |

Mô hình embedding là chi phí lớn nhất; các phần còn lại gần như tức thì.

## Vị trí trong stack {#where-it-sits-in-the-stack}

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

Kho lưu trữ này là cùng một thành phần phục vụ cả truy vấn của con người lẫn agent — không có "agent API" tách biệt.

## Xem thêm {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — phần tích hợp agent được xây dựng trên package này
- [Omnitron / Cơ sở tri thức CLI](../omnitron/cli.md#knowledge-base-mcp) — các lệnh `omnitron kb ...`
- [common](./common.md) — các thành phần tiện ích nguyên thủy mà kb sử dụng bên trong
