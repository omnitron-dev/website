---
id: "vi/lumen/overview"
slug: "/vi/docs/lumen/overview"
title: "Tổng quan về Lumen"
description: "Xây dựng trang tài liệu tĩnh với Lumen và lựa chọn các gói phù hợp cho ấn phẩm của bạn."
locale: "vi"
canonicalId: "lumen/overview"
canonicalSha256: "b495f1ddf145d77c"
---

# Lumen {#lumen}

Lumen là hệ thống biên dịch và xuất bản tài liệu của Omnitron. Hệ thống chuyển đổi một tập tài liệu (corpus) Markdown và PDX thành HTML tĩnh, chỉ mục tìm kiếm cục bộ, các bản sao Markdown và bản xuất dữ liệu cho tác tử (agent) đọc được. Cây tài liệu có định kiểu và đồ thị corpus liên kết các đầu ra đó với route, tiêu đề, tham chiếu và siêu dữ liệu truy cập.

Hãy sử dụng Lumen cho trang tài liệu sản phẩm, cơ sở tri thức kỹ thuật hoặc ấn phẩm kỹ thuật cần cả trang đọc trực quan lẫn khả năng tái sử dụng có cấu trúc. Các React island bổ sung ví dụ tương tác ở những nơi hữu ích. Trang web này áp dụng hướng tiếp cận đó với các thành phần Prism; một tài liệu thông thường vẫn đọc được bình thường trước khi các thành phần điều khiển tương tác được tải xong.

## Bắt đầu từ câu hỏi bạn cần giải đáp {#start-with-the-question-you-need-to-answer}

| Câu hỏi | Đọc tiếp |
| --- | --- |
| Điều gì diễn ra giữa tệp nguồn và trình duyệt? | [Kiến trúc](./architecture.md) trình bày quá trình phân tích cú pháp, kiểm tra, chiếu dữ liệu (projection), kết xuất và kích hoạt |
| Phần nào đã sẵn sàng, phần nào cần phát triển thêm ở tầng ứng dụng? | [Trường hợp sử dụng](./use-cases.md) tách biệt xuất bản tĩnh với các dịch vụ có xác thực |
| Công cụ này so với các công cụ tài liệu khác như thế nào? | [So sánh kỹ thuật](./comparison.md) phân tích việc kết xuất, soạn thảo, tìm kiếm và chi phí vận hành |
| Tôi có thể tương tác thực tế với những gì? | [Trình diễn tính năng](./showcase.md) chứa các ví dụ hoạt động thực tế và giải thích ranh giới thực thi của chúng |
| Làm thế nào để viết một trang? | [Soạn thảo nội dung](./authoring.md) hướng dẫn về chỉ thị (directive), ví dụ có định kiểu, công thức toán học và playground |

## Chọn ranh giới phù hợp {#choose-the-boundary}

| Gói | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Phân tích cú pháp Markdown/PDX, các nút có định kiểu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, hỗ trợ toán học và sơ đồ |
| `@omnitron-dev/lumen` | Đồ thị corpus, cổng xác minh (verification gate), tạo trang tĩnh và CLI |
| `@omnitron-dev/lumen-ui` | Bố cục tài liệu, giao diện tìm kiếm cục bộ và React context dùng chung cho các island được kích hoạt có chọn lọc |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Các dịch vụ tài liệu phơi bày qua Netron trong ứng dụng Titan, chiếu quyền truy cập, chỉnh sửa theo phiên bản và bộ điều hợp HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Chuyển đổi nội dung Docusaurus và đối chiếu route/anchor |

Prism cung cấp hệ thống thành phần React, design token và các điều khiển phục vụ nghiên cứu/tài liệu; Lumen cung cấp vòng đời tài liệu và xuất bản. Vai trò của hai bên bổ trợ cho nhau.

Bản dựng tĩnh không cần máy chủ Titan. Chỉ thêm Titan-Lumen khi ứng dụng cần các dịch vụ tài liệu có xác thực. Bất kỳ ai nhận được tệp của một artifact tĩnh công khai đều có thể đọc được nội dung; các bản dựng có phân quyền đòi hỏi ranh giới lưu trữ (hosting) tương ứng.

## Xây dựng trang tài liệu {#build-a-document-site}

Bắt đầu với một tài liệu và một tệp cấu hình. Thư mục nguồn quyết định các route của tài liệu. Với quy tắc route mặc định, `docs/intro.md` sẽ trở thành `/docs/intro`.

:::filetree{title="Sổ tay kỹ thuật"}
- `docs/` — nguồn tài liệu công khai
  - `intro.md` — trang đầu tiên
- `lumen.config.ts` — cấu hình bản dựng
:::

Chỉ định rõ ràng thư mục đầu vào và đầu ra:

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

`build` sẽ từ chối các route không hợp lệ và các liên kết nội bộ bị hỏng trước khi xuất bản đầu ra. `serve` dùng để xem trước bản dựng hiện có; lệnh này không khởi động backend hay triển khai trang web. `dev` dựng lại nội dung đang theo dõi và tải lại bản xem trước cục bộ. Hãy khởi động lại lệnh này sau khi thay đổi cấu hình bản dựng.

## Đọc và tái sử dụng corpus {#read-and-reuse-the-corpus}

Mỗi tài liệu công khai đều có một bản sao Markdown. [Trang này dưới dạng Markdown](/vi/docs/lumen/overview.md), [chỉ mục cho agent](https://omnitron.dev/llms.txt) và [toàn bộ corpus công khai](https://omnitron.dev/llms-full.txt) được tạo ra từ cùng một phép chiếu công khai (public projection) với trang web.

Hãy mở bản sao Markdown bên cạnh trang HTML và đối chiếu các tiêu đề. Chỉ mục cho agent liên kết đến từng tài liệu riêng lẻ. Toàn bộ corpus gộp chung chúng lại cho các client chỉ cần tải về một lần.

Đối tượng người dùng tĩnh mặc định là ẩn danh. Các tài liệu và phần nội dung bị hạn chế truy cập sẽ bị loại bỏ qua bước chiếu dữ liệu trước khi HTML, chỉ mục tìm kiếm hoặc các bản xuất cho agent được tạo ra. Không đưa thông tin bí mật vào nội dung công khai hoặc client props.

## Truy cập MCP cục bộ {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK chính thức cung cấp `search_corpus`, `get_document` và `lumen_inspect_ast`. Đường dẫn tài nguyên là tương đối theo corpus, ví dụ `lumen://corpus/docs/intro.md`. Điểm cuối cục bộ chỉ phơi bày phần chiếu ẩn danh: các tài liệu và phần nội dung bị hạn chế sẽ không có mặt trong kết quả tìm kiếm, tài nguyên và đầu ra AST. Nó sẽ từ chối các corpus bị thiếu hoặc không hợp lệ ngay khi khởi động.

Tiến trình khởi chạy (spawning process) nắm giữ ranh giới tin cậy cục bộ này. Các vai trò do phía gọi truyền vào không cấp quyền truy cập. Hãy dùng bộ điều hợp của Titan-Lumen cho các lời gọi trực tiếp có xác thực thông qua Netron. Cả hai bộ điều hợp đều dùng chung điểm vào tách biệt chỉ dành cho Node là `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); điểm vào gốc của AST và điểm vào trình duyệt không nhập (import) server SDK. Thông tin chẩn đoán được ghi ra stderr, và lớp truyền tải (transport) sẽ đóng một luồng đầu vào nếu nó vượt quá giới hạn bộ đệm 1 MiB ngay cả trước khi nhận được ký tự xuống dòng.

## API lập trình cho corpus và bản dựng {#programmatic-corpus-and-build-api}

Các trang web và công cụ nhúng trực tiếp Lumen có thể gọi đồ thị corpus, các cổng xác minh, trình dựng tĩnh và trình chạy CLI thông qua lập trình:

| Điểm vào | Các export chính |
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

## Các giới hạn hiện tại {#current-boundaries}

CLI hiện đã hỗ trợ đầy đủ việc tạo trang tĩnh, kiểm tra corpus, xuất bản công khai, MCP cục bộ, xuất PDF và sinh kiểu định danh. Các dịch vụ phong phú hơn là những tích hợp riêng biệt: Titan-Lumen phải được cấu hình bên trong một ứng dụng, và một thành phần trình soạn thảo tự nó không tạo ra dịch vụ lưu trữ bền vững.

Siêu dữ liệu ngôn ngữ (locale), kiểm tra độ cũ của bản dịch và lập chỉ mục Pagefind theo từng ngôn ngữ đã được tích hợp sẵn (bao gồm chỉ mục tiêu đề theo từng ngôn ngữ và bảng phân đoạn tiếng Nhật đã xác minh khi có bộ phân đoạn tiếng Nhật của ICU), trong khi quy trình soạn thảo bản dịch, giao diện chuyển đổi ngôn ngữ và quản lý phiên bản tài liệu vẫn là các tích hợp ở cấp độ trang web. Hãy kiểm thử rõ ràng khả năng truy xuất đa ngôn ngữ. Tương tự, một khối mã (code fence) không phải là một chương trình đã được kiểm thử: `codeExamplesGate` chỉ kiểm tra các ví dụ cấp cao nhất bị rỗng, còn Twoslash chỉ phân tích các khối mã được đánh dấu tường minh. Xem thêm tại [ranh giới xác minh](./architecture.md#what-checks-prove).

## Xem thêm {#continue}

- [Kiến trúc và xác minh](./architecture.md)
- [Lựa chọn triển khai và trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trình diễn tính năng hoạt động thực tế](./showcase.md)
- [Tài liệu tham khảo về soạn thảo](./authoring.md)
- [Quy trình dựng của trang web này](./this-site.md)
- [Danh sách chính xác các export công khai của gói](../reference/api-index.mdx)
