---
sidebar_position: 6
id: "vi/utilities/kb"
slug: "/vi/docs/utilities/kb"
title: "Cơ sở tri thức (kb)"
description: "Framework cơ sở tri thức — phân tích mã nguồn thông minh và tìm kiếm ngữ nghĩa."
locale: "vi"
canonicalId: "utilities/kb"
canonicalSha256: "2ef79f704acf7e0d"
---

# @omnitron-dev/kb {#omnitron-dev-kb}

```bash
pnpm add @omnitron-dev/kb
```

Một framework cơ sở tri thức dùng để trích xuất, lập chỉ mục và
truy vấn thông tin có cấu trúc từ codebase TypeScript.
Đây là nền tảng vận hành máy chủ MCP của Omnitron (`omnitron kb mcp`), giúp các agent có thể
suy luận về codebase bằng chính những thành phần cơ bản mà phần còn lại
của stack đang sử dụng.

Đã được kiểm chứng dựa trên `packages/kb/src/`.

## Tính năng chính {#what-it-does}

- **Trích xuất** tri thức có cấu trúc (symbol, module, pattern,
  gotcha, tài liệu) từ các package TypeScript.
- **Lập chỉ mục** các dữ liệu đã trích xuất vào kho lưu trữ kết hợp toàn văn và
  ngữ nghĩa.
- **Truy vấn** bằng các câu hỏi ngôn ngữ tự nhiên và tìm kiếm chính xác
  theo symbol hoặc pattern.

Quy trình trọn vẹn: từ các tệp `.ts` trên ổ đĩa đến câu trả lời cho câu hỏi "tìm cách chuẩn
để thực hiện X" chỉ trong vài mili-giây.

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
| ---- | ---- | ------- |
| **Symbol** | Class, interface, type, function, enum | `TitanError`, `IUserService`, `cuid()` |
| **Module** | Package hoặc feature module | `titan-auth`, `omnitron/orchestrator` |
| **Pattern** | Quy chuẩn phát triển chuẩn mực | "service-rpc-module", "preset-infrastructure" |
| **Gotcha** | Cạm bẫy đã biết + cảnh báo quan trọng | "Không await bên trong @PostConstruct" |
| **Spec** | Tài liệu đặc tả | "Đặc tả Payments engine v0.2" |
| **Doc** | Tài liệu markdown dài | README, CONTRIBUTING, tài liệu thiết kế |

Mỗi mục đều có: id, type, name, summary, body, related (tham chiếu
chéo), source-location (tệp + dòng).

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
  relationships: {
    extends: ['titan/nexus'],
    integrates: ['titan/netron'],
  },
});
```

`defineKnowledge` tự động điền các giá trị mặc định hợp lý (`symbols: true`, một
tập decorator tiêu chuẩn, `entryPoints: ['src/index.ts']`,
`specs: './specs'`). Quá trình khám phá sẽ duyệt toàn bộ workspace để tìm mọi tệp
`kb/kb.config.ts` và bộ lập chỉ mục sẽ hợp nhất các kết quả vào
kho lưu trữ trung tâm.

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

→ Trang [Omnitron MCP](../omnitron/mcp.md) trình bày đầy đủ về
tích hợp agent.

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
const moduleInfo = await kb.getModule('packages/titan-auth');
const gotchas    = await kb.getGotchas('titan-events');    // module is a positional arg
const pattern    = await kb.getPattern('service-rpc-module');
const patterns   = await kb.listPatterns();
const repoMap    = await kb.getRepoMap({ scope: 'titan', detail: 'signatures' });
const stats      = await kb.status();
await kb.close();
```

Cấu trúc dữ liệu trả về phản ánh đúng phản hồi của các công cụ MCP — xem
[Omnitron MCP](../omnitron/mcp.md#kb-tools).

## Các backend lưu trữ {#store-backends}

| Backend | Khi nào sử dụng | Ghi chú |
| ------- | ---- | ----- |
| **SurrealKV** (mặc định) | Cục bộ cho một người dùng | Dựa trên tệp; giữ nguyên dữ liệu sau khi khởi động lại |
| **SurrealDB** (từ xa) | Chỉ mục dùng chung cho nhóm | Yêu cầu một instance SurrealDB đang chạy |
| **In-memory** | CI / kiểm thử | Tạm thời (volatile) |

Giao diện lưu trữ (`IKbStore`) có thể thay thế linh hoạt — cung cấp các phương thức upsert
theo từng loại cùng với hàm `query` kết hợp:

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

`SurrealKbStore` (từ `@omnitron-dev/kb/surreal`) là bản cài đặt duy nhất
được cung cấp sẵn; bạn có thể triển khai `IKbStore` để kết nối kb với bất kỳ
kho lưu trữ nền nào bạn muốn. `@omnitron-dev/kb/surreal` cũng export `KB_SCHEMA`
và `getVectorIndexSchema(dimensions)` khi cần khởi tạo hoặc kiểm tra
trực tiếp schema của SurrealDB.

## Tích hợp Titan DI và các subpath export {#titan-di-and-subpaths}

Các ứng dụng chạy trên Titan có thể đăng ký cơ sở tri thức trực tiếp thông qua
`@omnitron-dev/kb/titan`:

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

`KnowledgeBaseModule.forRoot` đăng ký `KB_CONFIG`, `KB_STORE` (sử dụng
`SurrealKbStore`) và `KB_SERVICE` (`KnowledgeBaseService`) dưới dạng các singleton.

Các công cụ trích xuất và xử lý đặc tả ở tầng thấp hơn được cung cấp qua các
subpath chuyên biệt:

| Entry point | Các export chính |
| --- | --- |
| `@omnitron-dev/kb/titan` | `KnowledgeBaseModule`, `KnowledgeBaseService`, `KB_CONFIG`, `KB_SERVICE`, `KB_STORE` |
| `@omnitron-dev/kb/surreal` | `SurrealKbStore`, `SurrealKbStoreConfig`, `KB_SCHEMA`, `getVectorIndexSchema` |
| `@omnitron-dev/kb/extractors` | `TsMorphExtractor`, `SymbolExtractor`, `DecoratorExtractor`, `DependencyExtractor`, `RepoMapGenerator` |
| `@omnitron-dev/kb/specs` | `SpecsManager`, `SpecsParser`, `ISpecsCollection` |
| `@omnitron-dev/kb/embeddings` | `OllamaEmbeddingProvider`, `OpenAIEmbeddingProvider`, `VoyageEmbeddingProvider` |

## Tìm kiếm kết hợp {#hybrid-search}

Hai chỉ mục cho mỗi mục tri thức:

| Chỉ mục | Trình điều khiển | Trường hợp sử dụng |
| ----- | ------ | -------- |
| **Toàn văn BM25** | SurrealKV tích hợp sẵn | Khớp tên chính xác / một phần; truy vấn theo từ khóa |
| **Vector ngữ nghĩa** | Tùy chọn (phụ thuộc vào mô hình được cấu hình) | Câu hỏi mở, diễn đạt tương đương |

Truy vấn mặc định chạy cả hai chỉ mục và kết hợp xếp hạng kết quả. Các truy vấn
thuần từ khóa hoạt động mà không cần embedding; các truy vấn có nhận thức ngữ nghĩa cần
được kết nối với một mô hình embedding.

### Thiết lập mô hình embedding {#embedding-model-setup}

`KnowledgeBase` mặc định sử dụng `NullEmbeddingProvider` (không tạo vector
ngữ nghĩa). Để bật tìm kiếm ngữ nghĩa, hãy truyền vào một provider thực tế — các
embedding provider nằm trên subpath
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
`OpenAIEmbeddingProvider`, và `VoyageEmbeddingProvider`. Nếu không có
provider thực tế, tìm kiếm ngữ nghĩa sẽ không làm gì (no-op) — tìm kiếm toàn văn vẫn hoạt động.

## Khám phá tự động {#discovery}

```typescript
import { KnowledgeDiscovery } from '@omnitron-dev/kb';

const discovery = new KnowledgeDiscovery('/path/to/builtin/specs');
const sources   = await discovery.discover(process.cwd());
// → IKbSource[] — every package with a kb/kb.config.ts, plus built-in specs
```

`KnowledgeBase` chạy bước này ở bên trong khi gọi `reindex()`. Hàm
khởi tạo nhận đường dẫn đến các đặc tả xuyên suốt tích hợp sẵn; phương thức
`discover(workspaceRoot)` tìm mọi tệp `kb/kb.config.ts` trong
workspace mà bạn không cần phải liệt kê thủ công.

## Khi nào nên sử dụng trực tiếp {#when-youd-use-this-directly}

- **Xây dựng máy chủ MCP tùy chỉnh** với các công cụ đặc thù của dự án
  dựa trên nền tảng kb tiêu chuẩn.
- **Tạo tài liệu** theo cách lập trình từ các mục trong KB.
- **Giao diện tìm kiếm nội bộ** — đưa các truy vấn kb vào ô tìm kiếm.
- **Báo cáo kiến trúc** — truy vấn "what depends on titan-auth"
  để tạo đồ thị phụ thuộc.

Với hầu hết người dùng, CLI `omnitron kb mcp` là đã đủ.

## Hiệu năng {#performance}

| Thao tác | Thời gian |
| -- | ---- |
| Lập chỉ mục 1 000 tệp mã nguồn (đầy đủ) | ~10–30 giây |
| Lập chỉ mục tăng dần 1 tệp đã thay đổi | ~50–200 ms |
| Truy vấn toàn văn | dưới 10 ms |
| Truy vấn ngữ nghĩa (có embedding) | ~50–200 ms khi nguội (cold); dưới 50 ms khi ấm (warm) |
| Khởi động máy chủ MCP (cold) | ~1–3 giây |
| Gọi công cụ MCP (warm) | ~10–50 ms |

Mô hình embedding là yếu tố tốn chi phí nhất; các phần còn lại gần như không đáng kể.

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

Kho lưu trữ là cùng một thành phần phục vụ cả truy vấn của con người lẫn
agent — không có "agent API" tách biệt.

## Xem thêm {#see-also}

- [Omnitron / MCP](../omnitron/mcp.md) — tích hợp agent
  được xây dựng trên package này
- [Omnitron / CLI cơ sở tri thức](../omnitron/cli.md#knowledge-base-mcp) —
  các lệnh `omnitron kb ...`
- [common](./common.md) — các tiện ích cơ bản mà kb sử dụng ở bên trong
