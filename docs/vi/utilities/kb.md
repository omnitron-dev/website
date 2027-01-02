---
sidebar_position: 6
id: "vi/utilities/kb"
slug: "/vi/docs/utilities/kb"
title: "Cơ sở tri thức (kb)"
description: "Framework cơ sở tri thức — phân tích mã nguồn thông minh và tìm kiếm ngữ nghĩa."
locale: "vi"
canonicalId: "utilities/kb"
canonicalSha256: "b2676b9caa170972"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Một framework cơ sở tri thức để trích xuất, lập chỉ mục và
truy vấn thông tin có cấu trúc từ các codebase TypeScript.
Vận hành máy chủ MCP của Omnitron (`omnitron kb mcp`) để các agent có thể
suy luận về codebase bằng chính những thành phần nguyên thủy mà phần còn lại của
stack sử dụng.

Đã được xác minh đối chiếu với `packages/kb/src/`.

## Chức năng chính {#what-it-does}

- **Trích xuất** tri thức có cấu trúc (symbol, module, pattern,
  gotcha, tài liệu) từ các package TypeScript.
- **Lập chỉ mục** các bản trích xuất vào kho lưu trữ kết hợp
  toàn văn + ngữ nghĩa.
- **Truy vấn** bằng các câu hỏi ngôn ngữ tự nhiên và các lượt
  tra cứu symbol/pattern chính xác.

Từ đầu đến cuối: từ các tệp `.ts` trên ổ đĩa đến câu trả lời cho
"tìm cách chuẩn mực để làm X" chỉ trong vài mili-giây.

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

| Loại | Mô tả | Ví dụ |
| ---- | ----- | ----- |
| **Symbol** | Class, interface, type, function, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Package hoặc module tính năng | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Công thức phát triển chuẩn mực | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Cạm bẫy đã biết + cảnh báo quan trọng | "Không dùng await bên trong @PostConstruct" |
| **Spec** | Tài liệu đặc tả | "Đặc tả Payments engine v0.2" |
| **Doc** | Tài liệu markdown dài | README, CONTRIBUTING, tài liệu thiết kế |

Mỗi mục bao gồm: id, type, name, summary, body, related (tham chiếu
chéo), source-location (tệp + số dòng).

## Cấu hình theo từng package — `kb/kb.config.ts` {#per-package-configuration--kbkbconfigts}

Mỗi package đóng góp các quy tắc trích xuất riêng từ một
tệp `kb/kb.config.ts`:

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

`defineKnowledge` điền sẵn các giá trị mặc định hợp lý (`symbols: true`,
tập decorator tiêu chuẩn, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). (`relationships` có mặt trên kiểu cấu hình nhưng chưa được
đọc bởi bước khám phá hoặc lập chỉ mục trong `v0.4.47`.) Bộ khám phá sẽ duyệt
toàn bộ workspace để tìm mọi tệp `kb/kb.config.ts` và bộ lập chỉ mục sẽ hợp nhất
kết quả vào kho lưu trữ trung tâm.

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

*(Lưu ý: `--watch` được chấp nhận bởi bộ phân tích tùy chọn CLI và `IKbModuleConfig.watchMode`
tồn tại trên định nghĩa kiểu, nhưng chế độ theo dõi chưa được triển khai trong `v0.4.47` — `omnitron kb index`
chạy một lần lập chỉ mục lại rồi thoát.)*

→ Trang [Omnitron MCP](../omnitron/mcp.md) trình bày đầy đủ
về phần tích hợp agent.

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
trên các kiểu nhưng được đánh dấu `NOT IMPLEMENTED` trong `v0.4.47`. Các export ở thư mục gốc cũng
bao gồm `SpecsManager` và `SpecsParser`.

Cấu trúc dữ liệu trả về phản ánh tương ứng phản hồi của các công cụ MCP — xem
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Các backend lưu trữ {#store-backends}

| Backend | Khi nào sử dụng | Ghi chú |
| ------- | --------------- | ------- |
| **SurrealKV** (mặc định) | Cục bộ cho một người dùng | Dựa trên tệp; giữ nguyên dữ liệu sau khi khởi động lại |
| **SurrealDB** (từ xa) | Chỉ mục dùng chung cho nhóm | Yêu cầu một phiên bản SurrealDB đang chạy |
| **In-memory** | CI / kiểm thử | Không bền vững |

Giao diện kho lưu trữ (`IKbStore`) có thể thay thế linh hoạt — gồm các
phương thức upsert theo từng loại cộng với một hàm `query` kết hợp:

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
khi sử dụng `SurrealKbStore`); hãy triển khai `IKbStore` để trỏ kb tới bất kỳ
kho lưu trữ nền nào bạn muốn. `@omnitron-dev/kb/surreal` cũng export `KB_SCHEMA`
và `getVectorIndexSchema(dimensions)` khi khởi tạo hoặc kiểm tra trực tiếp
schema của SurrealDB.

## Tích hợp Titan DI và các subpath export {#titan-di-and-subpaths}

Các ứng dụng chạy trên Titan có thể đăng ký một thực thể `KnowledgeBase` hoặc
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

:::note{title="Khả năng tương thích của `KnowledgeBaseModule.forRoot` trong `v0.4.47`"}
`@omnitron-dev/kb/titan` cũng export `KnowledgeBaseModule.forRoot(...)`, phương thức này
gán `module: 'KnowledgeBaseModule'` (một chuỗi) thay vì một hàm khởi tạo class.
`ModuleRegistry` của Titan yêu cầu một hàm khởi tạo class trên `DynamicModule.module`
(mặc dù Nexus hỗ trợ các đối tượng provider `{ provide, useValue }`), vì vậy hãy đăng ký
trực tiếp `KnowledgeBase` / `SurrealKbStore` bằng `[TOKEN, { useValue }]` như
minh họa ở trên.
:::

Package này cũng cung cấp file thực thi CLI `kb-extract` và export `Indexer`,
`SpecsManager` và `SpecsParser` từ thư mục gốc của package cùng với
`KnowledgeBase`.

Các công cụ trích xuất và đặc tả ở tầng thấp hơn được cung cấp qua các
subpath riêng biệt:

| Điểm truy cập | Các export chính |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/discovery` | `KnowledgeDiscovery` và các hàm trợ giúp khám phá package-manifest |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `Chunker`, `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Tìm kiếm kết hợp {#hybrid-search}

Hai chỉ mục cho mỗi mục tri thức:

| Chỉ mục | Trình điều khiển | Trường hợp sử dụng |
| ------- | ---------------- | ------------------ |
| **BM25 toàn văn** | SurrealKV tích hợp sẵn | Khớp tên chính xác / một phần; truy vấn theo từ khóa |
| **Vector nhúng ngữ nghĩa** | Tùy chọn (phụ thuộc vào mô hình được cấu hình) | Câu hỏi mở, câu diễn đạt tương đương |

Truy vấn mặc định chạy cả hai và xếp hạng kết hợp. Các truy vấn thuần từ khóa
hoạt động mà không cần embedding; các truy vấn nhận biết ngữ nghĩa cần kết nối
một mô hình embedding.

### Thiết lập mô hình embedding {#embedding-model-setup}

`KnowledgeBase` mặc định sử dụng `NullEmbeddingProvider` (không có vector
ngữ nghĩa). Để bật tìm kiếm ngữ nghĩa, hãy truyền vào một provider thực sự — các
embedding provider nằm ở subpath `@omnitron-dev/kb/embeddings`:

```typescript
import { KnowledgeBase } from '@omnitron-dev/kb';
import { OllamaEmbeddingProvider } from '@omnitron-dev/kb/embeddings';

const embeddings = new OllamaEmbeddingProvider({
  model: 'nomic-embed-text',          // local, free; 768-dim by default
  url:   'http://localhost:11434',
});

const kb = new KnowledgeBase({ store, root, embeddings });
```

Các provider đi kèm: `NullEmbeddingProvider` (mặc định, cũng được export
từ thư mục gốc của package), `OllamaEmbeddingProvider`,
`OpenAIEmbeddingProvider` và `VoyageEmbeddingProvider`. Nếu không có
provider thực sự, tìm kiếm ngữ nghĩa sẽ không làm gì — tìm kiếm toàn văn vẫn hoạt động.

## Khám phá tự động {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` chạy quy trình này ở bên trong khi gọi `reindex()`. Hàm
khởi tạo nhận đường dẫn tới các đặc tả xuyên suốt tích hợp sẵn; phương thức
`discover(workspaceRoot)` tìm mọi tệp `kb/kb.config.ts` trong
workspace mà bạn không cần liệt kê thủ công.

## Khi nào nên sử dụng trực tiếp {#when-youd-use-this-directly}

- **Xây dựng máy chủ MCP tùy chỉnh** với các công cụ đặc thù của dự án
  dựa trên nền tảng kb tiêu chuẩn.
- **Tạo tài liệu** tự động bằng mã nguồn từ các mục trong KB.
- **Giao diện tìm kiếm nội bộ** — đưa các truy vấn kb vào ô tìm kiếm.
- **Báo cáo kiến trúc** — truy vấn "what depends on titan-auth"
  để tạo đồ thị phụ thuộc.

Đối với hầu hết người dùng, CLI `omnitron kb mcp` là đã đủ.

## Hiệu năng {#performance}

| Tác vụ | Thời gian |
| ------ | --------- |
| Lập chỉ mục 1 000 tệp mã nguồn (đầy đủ) | ~10–30 giây |
| Lập chỉ mục tăng dần 1 tệp đã thay đổi | ~50–200 ms |
| Truy vấn toàn văn | dưới 10 ms |
| Truy vấn ngữ nghĩa (có embedding) | ~50–200 ms khi khởi động nguội; dưới 50 ms khi ấm |
| Khởi động máy chủ MCP (nguội) | ~1–3 giây |
| Gọi công cụ MCP (ấm) | ~10–50 ms |

Mô hình embedding chiếm phần chi phí lớn nhất; phần còn lại gần như tức thời.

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

Kho lưu trữ này là cùng một thành phần phục vụ cả truy vấn của con người lẫn
agent — không có "agent API" tách biệt.

## Xem thêm {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — phần tích hợp agent
  được xây dựng trên package này
- [Omnitron / CLI knowledge base](../omnitron/cli.md#knowledge-base-mcp) —
  các lệnh `omnitron kb ...`
- [common](./common.md) — các thành phần tiện ích cơ bản mà kb sử dụng bên trong
