---
id: "vi/lumen/overview"
slug: "/vi/docs/lumen/overview"
title: "Tổng quan về Lumen"
description: "Xây dựng trang tài liệu tĩnh với Lumen và lựa chọn các gói phù hợp cho ấn phẩm của bạn."
locale: "vi"
canonicalId: "lumen/overview"
canonicalSha256: "ce555813282079a8"
---

# Lumen {#lumen}

Lumen là hệ thống biên dịch và xuất bản tài liệu của Omnitron. Hệ thống này chuyển đổi một kho tài liệu Markdown và PDX thành HTML tĩnh, chỉ mục tìm kiếm cục bộ, các bản sao Markdown và dữ liệu xuất dành cho agent. Một cây tài liệu định kiểu cùng đồ thị kho tài liệu kết nối các đầu ra đó với route, tiêu đề, tham chiếu và siêu dữ liệu phân quyền truy cập.

Bạn có thể sử dụng Lumen cho trang tài liệu sản phẩm, cơ sở tri thức kỹ thuật hoặc ấn phẩm chuyên môn cần cả trang đọc trực quan lẫn khả năng tái sử dụng có cấu trúc. Các React island bổ sung ví dụ tương tác ở những nơi cần thiết. Trang web này sử dụng cơ chế đó cùng các component của Prism; một tài liệu thông thường vẫn đọc được trọn vẹn trước khi các thành phần điều khiển tương tác tải xong.

## Bắt đầu từ câu hỏi bạn cần giải đáp {#start-with-the-question-you-need-to-answer}

| Câu hỏi | Đọc tiếp |
| --- | --- |
| Điều gì diễn ra từ tệp nguồn đến trình duyệt? | [Kiến trúc](./architecture.md) trình bày quy trình phân tích cú pháp, kiểm tra, chiếu dữ liệu, kết xuất và kích hoạt |
| Phần nào đã sẵn sàng và phần nào cần xây dựng thêm ở tầng ứng dụng? | [Các trường hợp sử dụng](./use-cases.md) tách biệt việc xuất bản tĩnh khỏi các dịch vụ có xác thực |
| Công cụ này so với các công cụ tài liệu khác như thế nào? | [So sánh kỹ thuật](./comparison.md) phân tích việc kết xuất, biên soạn, tìm kiếm và chi phí vận hành |
| Tôi có thể tương tác thực tế với những gì? | [Trình diễn](./showcase.md) chứa các ví dụ hoạt động thực tế và giải thích ranh giới thực thi của chúng |
| Tôi viết một trang như thế nào? | [Biên soạn nội dung](./authoring.md) hướng dẫn về directive, ví dụ định kiểu, công thức toán học và playground |

## Lựa chọn ranh giới {#choose-the-boundary}

| Gói | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Phân tích cú pháp Markdown/PDX, các nút định kiểu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, hỗ trợ toán học và sơ đồ |
| `@omnitron-dev/lumen` | Đồ thị kho tài liệu, các cổng kiểm chứng, tạo trang tĩnh và CLI |
| `@omnitron-dev/lumen-ui` | Bố cục tài liệu, giao diện tìm kiếm cục bộ và React context dùng chung cho các island được kích hoạt có chọn lọc |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Các dịch vụ tài liệu lộ qua Netron trong ứng dụng Titan, phép chiếu phân quyền truy cập, chỉnh sửa theo phiên bản và bộ điều hợp HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Chuyển đổi nội dung Docusaurus và đối chiếu route/anchor |

Prism cung cấp hệ thống component React, các design token và những thành phần điều khiển cho nghiên cứu/tài liệu; Lumen đảm nhiệm vòng đời của tài liệu và quy trình xuất bản. Vai trò của hai hệ thống này bổ trợ cho nhau.

Bản build tĩnh không cần máy chủ Titan. Chỉ thêm Titan-Lumen khi ứng dụng cần các dịch vụ tài liệu có xác thực. Một tạo phẩm tĩnh công khai có thể được đọc bởi bất kỳ ai nhận được tệp của nó; các bản build giới hạn quyền truy cập đòi hỏi một ranh giới lưu trữ tương ứng.

## Xây dựng trang tài liệu {#build-a-document-site}

Bắt đầu với một tài liệu và một tệp cấu hình. Thư mục nguồn sẽ quyết định các route của tài liệu. Với các quy tắc route mặc định, `docs/intro.md` sẽ trở thành `/docs/intro`.

:::filetree{title="Sổ tay kỹ thuật"}
- `docs/` — nguồn tài liệu công khai
  - `intro.md` — trang đầu tiên
- `lumen.config.ts` — cấu hình build
:::

Thiết lập tường minh thư mục đầu vào và đầu ra:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` sẽ từ chối các route không hợp lệ và các liên kết nội bộ bị hỏng trước khi xuất bản đầu ra. `serve` xem trước bản build hiện có; lệnh này không khởi chạy backend hay triển khai trang web. `dev` biên dịch lại nội dung đang theo dõi và tải lại bản xem trước cục bộ. Hãy khởi động lại lệnh này sau khi thay đổi cấu hình build.

## Đọc và tái sử dụng kho tài liệu {#read-and-reuse-the-corpus}

Mỗi tài liệu công khai đều có một bản sao Markdown. [Trang này ở dạng Markdown](/vi/docs/lumen/overview.md), [chỉ mục dành cho agent](https://omnitron.dev/llms.txt) và [toàn bộ kho tài liệu công khai](https://omnitron.dev/llms-full.txt) đều được tạo ra từ cùng một phép chiếu công khai với trang web.

Hãy mở bản sao Markdown bên cạnh trang HTML và đối chiếu các tiêu đề. Chỉ mục dành cho agent liên kết tới từng tài liệu riêng lẻ. Toàn bộ kho tài liệu kết hợp chúng lại cho các client chỉ cần tải xuống một tệp duy nhất.

Đối tượng mặc định của bản tĩnh là người dùng ẩn danh. Các tài liệu và phần nội dung bị hạn chế sẽ được lọc bỏ qua phép chiếu trước khi HTML, dữ liệu tìm kiếm hoặc tệp xuất cho agent được tạo ra. Không đưa thông tin bí mật vào nội dung công khai hoặc prop phía client.

## Truy cập MCP cục bộ {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK chính thức phục vụ `search_corpus`, `get_document` và `lumen_inspect_ast`. Đường dẫn tài nguyên được tính tương đối theo kho tài liệu, ví dụ `lumen://corpus/docs/intro.md`. Endpoint cục bộ chỉ mở phép chiếu ẩn danh: các tài liệu và phần nội dung bị hạn chế sẽ không xuất hiện trong kết quả tìm kiếm, tài nguyên và đầu ra AST. Endpoint này sẽ từ chối các kho tài liệu bị thiếu hoặc không hợp lệ ngay khi khởi động.

Tiến trình khởi chạy nắm giữ ranh giới tin cậy cục bộ này. Các vai trò do bên gọi truyền vào không cấp thêm quyền truy cập. Hãy sử dụng bộ điều hợp của Titan-Lumen cho các lời gọi trực tiếp có xác thực qua Netron. Cả hai bộ điều hợp đều dùng chung điểm vào tách biệt chỉ dành cho Node là `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); điểm vào gốc của AST và điểm vào cho trình duyệt không import server SDK. Thông tin chẩn đoán được ghi ra stderr, và lớp truyền tải sẽ đóng đầu vào vượt quá giới hạn bộ đệm 1 MiB ngay cả trước khi ký tự xuống dòng xuất hiện.

## API lập trình cho kho tài liệu và quy trình build {#programmatic-corpus-and-build-api}

Các trang web và công cụ nhúng trực tiếp Lumen có thể gọi đồ thị kho tài liệu, các cổng kiểm chứng, trình dựng trang tĩnh và trình chạy CLI theo cách lập trình:

| Điểm vào | Thành phần xuất chính |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

```typescript
import {
  CorpusGraph,
  defineCorpusGate,
  runCorpusGates,
  linksGate,
  anchorsGate,
  projectCorpus,
  type LumenConfig,
} from '@omnitron-dev/lumen';

const customGate = defineCorpusGate({
  name: 'require-description',
  run: (ctx) => ({
    name: 'require-description',
    passed: true,
    diagnostics: ctx.documents
      .filter((doc) => !doc.frontmatter?.['description'])
      .map((doc) => ({
        code: 'MISSING_DESCRIPTION',
        severity: 'warning' as const,
        message: 'Add a frontmatter description',
        file: doc.path,
      })),
  }),
});

export async function verifyPublicCorpus(graph: CorpusGraph, config: LumenConfig) {
  const publicGraph = projectCorpus(graph, { roles: ['anonymous'] });
  return runCorpusGates(
    {
      documents: publicGraph.getAllDocuments(),
      graph: publicGraph,
      config,
      reportDiagnostic: () => {},
    },
    [linksGate, anchorsGate, customGate],
  );
}
```

### Ấn phẩm toán học và các phương án chứng minh {#mathematical-publications}

`CorpusGraph` có thể theo dõi các mệnh đề toán học đã xuất bản (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) trên nhiều ấn bản và ngôn ngữ khác nhau, đồng thời tính toán lại cơ sở chứng minh bất cứ khi nào một tài liệu nguồn bị thay thế hoặc gỡ bỏ:

```typescript
import { CorpusGraph, type CorpusMathClaim, type CorpusDocument } from '@omnitron-dev/lumen';

const graph = new CorpusGraph();
const bounded: CorpusMathClaim = { objectId: 'bounded', scope: 'real', fingerprint: 'closed-interval-v1' };
const continuous: CorpusMathClaim = { objectId: 'continuous', scope: 'real', fingerprint: 'on-interval-v1' };
const estimate: CorpusMathClaim = { objectId: 'estimate', scope: 'real', fingerprint: 'uniform-v1' };

export function indexChapter(source: CorpusDocument) {
  graph.addDocument({
    ...source,
    mathObjects: [{
      id: 'bound',
      type: 'theorem',
      number: '1',
      publication: {
        claim: bounded,
        edition: '2026',
        span: { from: 120, to: 260 },
        proofs: [
          { id: 'compactness', premises: [continuous] },
          { id: 'direct', premises: [estimate] },
        ],
      },
    }],
  });
  return {
    occurrences: graph.getMathOccurrences(bounded),
    dependents: graph.getMathDependents(continuous),
    support: graph.getMathSupport(bounded),
  };
}
```

Hãy truy vấn `projectCorpus(graph, { roles })` trước khi kiểm tra `getMathSupport` cho nhóm người dùng bị hạn chế quyền để các nguồn đã loại trừ không thể cung cấp cơ sở chứng minh; sử dụng `resolveMathRef(anchor, docId)` khi nhiều ấn bản dùng chung một anchor.

## Các giới hạn hiện tại {#current-boundaries}

CLI hiện đã hỗ trợ đầy đủ việc tạo trang tĩnh, kiểm tra kho tài liệu, xuất dữ liệu công khai, MCP cục bộ, xuất PDF và tạo kiểu định danh tự động. Các dịch vụ phong phú hơn là những tích hợp tách biệt: Titan-Lumen phải được cấu hình bên trong một ứng dụng, và bản thân một component trình soạn thảo không tự tạo ra dịch vụ lưu trữ bền vững.

Siêu dữ liệu ngôn ngữ, kiểm tra độ lỗi thời của bản dịch và lập chỉ mục Pagefind theo từng ngôn ngữ đã được tích hợp sẵn (bao gồm chỉ mục tiêu đề theo ngôn ngữ và bảng tách từ tiếng Nhật đã kiểm chứng khi có bộ tách từ tiếng Nhật của ICU), trong khi quy trình biên soạn bản dịch, giao diện chuyển đổi ngôn ngữ và quản lý phiên bản tài liệu vẫn là các tích hợp ở cấp độ trang web. Hãy kiểm chứng khả năng truy xuất đa ngôn ngữ một cách tường minh. Tương tự, một khối mã không phải là một chương trình đã được kiểm thử: `codeExamplesGate` kiểm tra các ví dụ cấp cao nhất bị rỗng, còn Twoslash chỉ phân tích các khối mã được đánh dấu tường minh. Xem thêm tại [ranh giới kiểm chứng](./architecture.md#what-checks-prove).

## Xem thêm {#continue}

- [Kiến trúc và kiểm chứng](./architecture.md)
- [Lựa chọn triển khai và các trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trình diễn thực tế](./showcase.md)
- [Tài liệu tham khảo biên soạn nội dung](./authoring.md)
- [Cách dựng trang web này](./this-site.md)
- [Danh mục xuất công khai chính xác của các gói](../reference/api-index.mdx)
