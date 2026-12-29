---
sidebar_position: 6
id: "vi/utilities/kb"
slug: "/vi/docs/utilities/kb"
title: "Cơ sở tri thức (KB)"
description: "Framework cơ sở tri thức — phân tích mã nguồn và tìm kiếm ngữ nghĩa."
locale: "vi"
canonicalId: "utilities/kb"
canonicalSha256: "7f1bce059f813b8c"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Một framework cơ sở tri thức dùng để trích xuất, lập chỉ mục và
truy vấn thông tin có cấu trúc từ các codebase TypeScript.
Cung cấp nền tảng cho máy chủ MCP của Omnitron (`omnitron kb mcp`), giúp các agent có thể
suy luận về codebase bằng chính những thành phần cơ bản (primitive) mà phần còn lại của
stack đang sử dụng.

Đã được kiểm chứng trên `packages/kb/src/`.

## Chức năng chính {#what-it-does}

- **Trích xuất** tri thức có cấu trúc (symbol, module, pattern,
  gotcha, tài liệu) từ các package TypeScript.
- **Lập chỉ mục** các dữ liệu đã trích xuất vào một kho lưu trữ kết hợp
  giữa tìm kiếm toàn văn (full-text) và ngữ nghĩa (semantic).
- **Truy vấn** bằng các câu hỏi ngôn ngữ tự nhiên cũng như tra cứu
  chính xác theo symbol hoặc pattern.

Xuyên suốt từ đầu đến cuối: từ các tệp `.ts` trên đĩa đến câu trả lời cho "cách chuẩn
để thực hiện X là gì" chỉ trong vài mili-giây.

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

## Các loại mục dữ liệu {#entry-types}

| Loại | Nội dung | Ví dụ |
| ---- | -------- | ----- |
| **Symbol** | Class, interface, type, function, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Package hoặc feature module | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Mẫu thiết kế/phát triển chuẩn | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Cạm bẫy đã biết + cảnh báo quan trọng | "Don't await inside @PostConstruct" |
| **Spec** | Tài liệu đặc tả | "Payments engine spec v0.2" |
| **Doc** | Tài liệu markdown dài | README, CONTRIBUTING, tài liệu thiết kế |

Mỗi mục đều có: id, type, name, summary, body, related (tham chiếu
chéo), source-location (tệp + dòng).

## Cấu hình theo từng package — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Mỗi package đóng góp các quy tắc trích xuất riêng thông qua một tệp
`kb/kb.config.ts`:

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

`defineKnowledge` tự động điền các giá trị mặc định hợp lý (`symbols: true`, một
tập hợp decorator tiêu chuẩn, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` có mặt trên kiểu cấu hình nhưng không được
cơ chế phát hiện hay lập chỉ mục đọc trong `v0.4.43`.) Quá trình phát hiện (discovery) sẽ duyệt toàn bộ workspace để tìm
mọi tệp `kb/kb.config.ts` và trình lập chỉ mục (indexer) sẽ hợp nhất kết quả vào kho lưu trữ
trung tâm.

## Giao diện dòng lệnh (CLI) {#cli}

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

*(Lưu ý: `--watch` được trình phân tích tùy chọn CLI chấp nhận và `IKbModuleConfig.watchMode`
tồn tại trong định nghĩa kiểu, nhưng chế độ watch chưa được triển khai trong `v0.4.43` — `omnitron kb index`
chỉ chạy lập chỉ mục lại một lần rồi thoát.)*

→ [Trang Omnitron MCP](../omnitron/mcp.md) trình bày đầy đủ về phần tích hợp
agent.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const deps       = await kb.getDependencies('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap();                  // stored 'repo-map' pattern (scope/detail options are currently ignored)
const stats      = await kb.status();
await kb.close();
```

`KnowledgeBaseConfig` cũng chấp nhận `builtinSpecs` và `usePrebuilt`. Lưu ý rằng
`IQueryOptions.includeScores`, `IQueryResult.scores`,
`IKbModuleConfig.watchMode` và `IKbModuleConfig.additionalSpecs` được khai báo
trên các kiểu nhưng được đánh dấu là `NOT IMPLEMENTED` trong `v0.4.43`. Các export ở root cũng
bao gồm `SpecsManager` và `SpecsParser`.

Cấu trúc dữ liệu trả về phản ánh tương tự phản hồi của các công cụ MCP — xem
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Các backend lưu trữ {#store-backends}

| Backend | Khi nào dùng | Ghi chú |
| ------- | ------------ | ------- |
| **SurrealKV** (mặc định) | Cục bộ một người dùng | Lưu trên tệp; giữ nguyên dữ liệu sau khi khởi động lại |
| **SurrealDB** (từ xa) | Chỉ mục dùng chung cho nhóm | Yêu cầu một instance SurrealDB đang chạy |
| **In-memory** | CI / kiểm thử | Dữ liệu tạm thời, mất khi thoát |

Interface kho lưu trữ (`IKbStore`) có thể thay thế linh hoạt — gồm các phương thức
upsert theo từng loại cùng một hàm `query` kết hợp:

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

`SurrealKbStore` (từ `@omnitron-dev/kb/surreal`) là bản triển khai duy nhất
được đóng gói sẵn (`surrealdb` là một peer dependency tùy chọn — hãy cài đặt nó
khi sử dụng `SurrealKbStore`); bạn có thể triển khai `IKbStore` để trỏ kb tới bất kỳ
kho lưu trữ nền nào bạn muốn. `@omnitron-dev/kb/surreal` cũng export `KB_SCHEMA`
và `getVectorIndexSchema(dimensions)` khi cần khởi tạo hoặc kiểm tra trực tiếp schema
SurrealDB.

## Tích hợp Titan DI và các subpath export {#titan-di-and-subpaths}

Các ứng dụng chạy trên Titan có thể đăng ký một instance `KnowledgeBase` hoặc
`KnowledgeBaseService` thông qua các token của `@omnitron-dev/kb/titan` (`KB_CONFIG`,
`KB_STORE`, `KB_SERVICE`):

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

:::note{title="Khả năng tương thích của `KnowledgeBaseModule.forRoot` trong `v0.4.43`"}
`@omnitron-dev/kb/titan` cũng export `KnowledgeBaseModule.forRoot(...)`, hàm này
trả về tên `module` dạng chuỗi và các đối tượng provider kiểu NestJS `{ provide, useValue }`
thay vì một class module với các provider dạng tuple của Nexus. `ModuleRegistry` của Titan
yêu cầu một class constructor và các provider tuple của Nexus, vì vậy hãy đăng ký
trực tiếp `KnowledgeBase` / `SurrealKbStore` bằng `[TOKEN, { useValue }]`
như minh họa ở trên.
:::

Package này cũng đi kèm tệp nhị phân CLI `kb-extract` và export `Indexer`,
`SpecsManager` cùng `SpecsParser` từ root của package bên cạnh
`KnowledgeBase`.

Các công cụ trích xuất và xử lý đặc tả ở tầng thấp hơn được cung cấp qua các
subpath chuyên biệt:

| Điểm truy cập | Các export chính |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` và các helper phát hiện package-manifest |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Tìm kiếm kết hợp (Hybrid search) {#hybrid-search}

Hai chỉ mục cho mỗi mục dữ liệu:

| Chỉ mục | Trình điều khiển | Trường hợp sử dụng |
| ------- | ---------------- | ------------------ |
| **BM25 full-text** | SurrealKV gốc | Khớp tên chính xác / một phần; truy vấn theo từ khóa |
| **Semantic embeddings** | Tùy chọn (phụ thuộc vào mô hình được cấu hình) | Câu hỏi mở, diễn đạt lại theo cách khác |

Truy vấn mặc định chạy cả hai và xếp hạng kết hợp. Các truy vấn thuần từ khóa
hoạt động mà không cần embedding; các truy vấn hiểu ngữ nghĩa cần gắn thêm một
mô hình embedding.

### Thiết lập mô hình embedding {#embedding-model-setup}

`KnowledgeBase` mặc định sử dụng `NullEmbeddingProvider` (không tạo vector
ngữ nghĩa). Để bật tìm kiếm ngữ nghĩa, hãy truyền một provider thực sự — các
embedding provider nằm trong subpath
`@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Các provider được cung cấp sẵn: `NullEmbeddingProvider` (mặc định, cũng được export
từ root của package), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` và `VoyageEmbeddingProvider`. Nếu không có
provider thực sự, tìm kiếm ngữ nghĩa sẽ không làm gì (no-op) — tìm kiếm toàn văn vẫn hoạt động bình thường.

## Cơ chế phát hiện (Discovery) {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` chạy bước này ở bên trong khi gọi `reindex()`. Hàm khởi tạo
nhận đường dẫn tới các đặc tả dùng chung tích hợp sẵn; phương thức
`discover(workspaceRoot)` tự động tìm mọi tệp `kb/kb.config.ts` trong
workspace mà không cần bạn liệt kê thủ công.

## Khi nào nên dùng trực tiếp {#when-youd-use-this-directly}

- **Xây dựng máy chủ MCP tùy chỉnh** với các công cụ đặc thù cho dự án
  dựa trên nền tảng kb tiêu chuẩn.
- **Tạo tài liệu** tự động bằng code từ các mục trong KB.
- **Giao diện tìm kiếm nội bộ** — đưa các truy vấn kb vào ô tìm kiếm.
- **Báo cáo kiến trúc** — truy vấn "những gì phụ thuộc vào titan-auth"
  để tạo đồ thị phụ thuộc.

Với đa số người dùng, lệnh CLI `omnitron kb mcp` là đã đủ.

## Hiệu năng {#performance}

| Thao tác | Thời gian |
| -------- | --------- |
| Lập chỉ mục 1.000 tệp mã nguồn (toàn bộ) | ~10–30 giây |
| Lập chỉ mục lại tăng dần cho 1 tệp thay đổi | ~50–200 ms |
| Truy vấn toàn văn (full-text) | dưới 10 ms |
| Truy vấn ngữ nghĩa (có embedding) | ~50–200 ms khi lạnh (cold); dưới 50 ms khi ấm (warm) |
| Khởi động máy chủ MCP (cold) | ~1–3 giây |
| Gọi công cụ MCP (warm) | ~10–50 ms |

Mô hình embedding là phần tốn chi phí nhất; các phần còn lại gần như tức thời.

## Vị trí trong kiến trúc stack {#where-it-sits-in-the-stack}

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

Kho lưu trữ là cùng một thành phần phục vụ cho cả truy vấn của con người và agent
— không có "agent API" tách biệt.

## Xem thêm {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — phần tích hợp agent
  được xây dựng trên package này
- [Omnitron / CLI cơ sở tri thức](../omnitron/cli.md#knowledge-base-mcp) —
  các lệnh `omnitron kb ...`
- [common](./common.md) — các thành phần tiện ích cơ bản mà kb sử dụng bên trong
