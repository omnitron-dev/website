---
id: "vi/lumen/overview"
slug: "/vi/docs/lumen/overview"
title: "Tổng quan về Lumen"
description: "Xây dựng trang tài liệu tĩnh với Lumen và lựa chọn các gói phù hợp cho ấn phẩm của bạn."
locale: "vi"
canonicalId: "lumen/overview"
canonicalSha256: "ed3d95d6f8827c51"
---

# Lumen {#lumen}

Lumen là hệ thống biên dịch và xuất bản tài liệu của Omnitron. Hệ thống chuyển đổi một kho tài liệu Markdown và PDX thành HTML tĩnh, chỉ mục tìm kiếm cục bộ, các bản sao Markdown và bản xuất cho tác nhân (agent) có thể đọc được. Một cây tài liệu định kiểu chặt và đồ thị kho tài liệu (corpus graph) kết nối các đầu ra đó với đường dẫn (route), tiêu đề mục, tham chiếu và siêu dữ liệu phân quyền truy cập.

Hãy sử dụng Lumen cho trang tài liệu sản phẩm, cơ sở tri thức kỹ thuật hoặc ấn phẩm kỹ thuật cần cả trang đọc trực quan lẫn khả năng tái sử dụng có cấu trúc. Các React island bổ sung ví dụ tương tác ở những nơi hữu ích. Trang web này áp dụng hướng đó cùng các thành phần Prism; một tài liệu thông thường vẫn đọc được trọn vẹn trước khi các điều khiển tương tác tải xong.

## Bắt đầu từ câu hỏi bạn cần giải đáp {#start-with-the-question-you-need-to-answer}

| Câu hỏi | Đọc tiếp |
| --- | --- |
| Điều gì diễn ra giữa tệp nguồn và trình duyệt? | [Kiến trúc](./architecture.md) trình bày quá trình phân tích cú pháp, kiểm tra, phép chiếu, kết xuất và kích hoạt |
| Phần nào đã sẵn sàng và phần nào cần xây dựng thêm ở phía ứng dụng? | [Trường hợp sử dụng](./use-cases.md) tách biệt xuất bản tĩnh khỏi các dịch vụ có xác thực |
| So sánh với các công cụ tài liệu khác như thế nào? | [So sánh kỹ thuật](./comparison.md) phân tích chi phí kết xuất, biên soạn, tìm kiếm và vận hành |
| Tôi có thể tương tác thực tế với những gì? | [Trình diễn tính năng](./showcase.md) cung cấp các ví dụ hoạt động thực tế và giải thích ranh giới thực thi của chúng |
| Làm thế nào để viết một trang tài liệu? | [Biên soạn tài liệu](./authoring.md) hướng dẫn về directive, ví dụ định kiểu, công thức toán học và playground |

## Chọn ranh giới gói {#choose-the-boundary}

| Gói | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Phân tích cú pháp Markdown/PDX, nút định kiểu, chuyển đổi sang HTML/Markdown/Typst, tô sáng cú pháp, hỗ trợ toán học và sơ đồ |
| `@omnitron-dev/lumen` | Đồ thị kho tài liệu, cổng kiểm chứng, tạo trang tĩnh và CLI |
| `@omnitron-dev/lumen-ui` | Bố cục tài liệu, giao diện tìm kiếm cục bộ và React context dùng chung cho các island kích hoạt có chọn lọc |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Các dịch vụ tài liệu phơi bày qua Netron trong ứng dụng Titan, phép chiếu quyền truy cập, chỉnh sửa nhận biết phiên bản và bộ điều hợp HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Chuyển đổi nội dung Docusaurus và đối chiếu route/anchor |

Prism cung cấp hệ thống thành phần React, design token và các điều khiển nghiên cứu/tài liệu; Lumen cung cấp vòng đời tài liệu và xuất bản. Vai trò của hai bên bổ trợ cho nhau.

Bản dựng tĩnh không cần máy chủ Titan. Chỉ thêm Titan-Lumen khi ứng dụng cần các dịch vụ tài liệu có xác thực. Một tạo phẩm tĩnh công khai có thể được đọc bởi bất kỳ ai nhận được tệp của nó; các bản dựng đặc quyền đòi hỏi ranh giới lưu trữ tương ứng.

## Xây dựng trang tài liệu {#build-a-document-site}

Bắt đầu với một tài liệu và một tệp cấu hình. Thư mục nguồn quyết định các đường dẫn của tài liệu. Với quy tắc định tuyến mặc định, `docs/intro.md` trở thành `/docs/intro`.

:::filetree{title="Sổ tay kỹ thuật"}
- `docs/` — nguồn tài liệu công khai
  - `intro.md` — trang đầu tiên
- `lumen.config.ts` — cấu hình dựng trang
:::

Thiết lập rõ ràng thư mục đầu vào và đầu ra (`defineLumenConfig` mặc định `outDir` là `'dist'`, `url` là `'http://localhost:3000'`, `baseUrl` là `'/'`, `trailingSlash` là `false` và `theme.defaultMode` là `'dark'`):

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'dist',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check [--root <dir>] [--json | --format json] [--strict] [--gates <names>]
lumen build [--root <dir>] [--outDir <dir>]
lumen dev   [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen serve [--root <dir>] [--outDir <dir>] [--host 127.0.0.1] [--port 4173]
lumen pdf   --outDir <dir> [--root <dir>]
lumen types --outDir <dir> [--root <dir>]   # emits lumen-corpus.d.ts (LumenDocumentId, LumenRoutePath, LumenMathObjectId)
lumen mcp   --stdio [--root <dir>]
```

Các tùy chọn chính trong `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` cùng `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` và `pdf: { paperSections }`.

`build` từ chối các đường dẫn không hợp lệ và liên kết nội bộ bị gãy trước khi xuất bản đầu ra. `serve` xem trước bản dựng hiện có; lệnh này không khởi chạy backend hay triển khai trang web. `dev` dựng lại nội dung đang theo dõi và tải lại bản xem trước cục bộ. Hãy khởi động lại lệnh này sau khi thay đổi cấu hình dựng.

## Đọc và tái sử dụng kho tài liệu {#read-and-reuse-the-corpus}

Mọi tài liệu công khai đều có một bản sao Markdown. [Trang này ở định dạng Markdown](/vi/docs/lumen/overview.md), [chỉ mục cho tác nhân](https://omnitron.dev/llms.txt) và [toàn bộ kho tài liệu công khai](https://omnitron.dev/llms-full.txt) đều được tạo ra từ cùng phép chiếu công khai như trang web.

Hãy mở bản sao Markdown bên cạnh trang HTML và đối chiếu các tiêu đề mục. Chỉ mục cho tác nhân liên kết tới từng tài liệu riêng lẻ. Toàn bộ kho tài liệu kết hợp chúng lại cho các client cần tải xuống một tệp duy nhất.

Đối tượng truy cập tĩnh mặc định là ẩn danh. Các tài liệu và phân đoạn bị giới hạn quyền sẽ được lọc bỏ qua phép chiếu trước khi tạo HTML, chỉ mục tìm kiếm hoặc bản xuất cho tác nhân. Không đưa bí mật vào nội dung công khai hoặc client prop.

## Truy cập MCP cục bộ {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK chính thức phục vụ `search_corpus`, `get_document` và `lumen_inspect_ast`. Đường dẫn tài nguyên được tính tương đối theo kho tài liệu, ví dụ `lumen://corpus/docs/intro.md`. Điểm cuối cục bộ chỉ phơi bày phép chiếu ẩn danh: các tài liệu và phân đoạn bị giới hạn quyền sẽ vắng mặt trong kết quả tìm kiếm, tài nguyên và đầu ra AST. Điểm cuối này từ chối các kho tài liệu bị thiếu hoặc không hợp lệ ngay khi khởi động.

Tiến trình khởi chạy sở hữu ranh giới tin cậy cục bộ này. Các vai trò do bên gọi cung cấp không cấp quyền truy cập. Hãy sử dụng bộ điều hợp của Titan-Lumen cho các lời gọi trực tiếp có xác thực thông qua Netron. Cả hai bộ điều hợp đều dùng chung điểm vào cô lập chỉ dành cho Node là `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); điểm vào gốc của AST và điểm vào trình duyệt không nhập (import) server SDK. Thông tin chẩn đoán được ghi ra stderr, và lớp truyền tải (transport) sẽ đóng đầu vào vượt quá giới hạn bộ đệm 1 MiB ngay cả trước khi ký tự xuống dòng xuất hiện.

`createLumenMcpServer(corpus, identity)` khởi tạo một `McpServer` độc lập với giới hạn toàn máy chủ là `maxToolInputElements: 128`. Khi ứng dụng đã sở hữu sẵn một `McpServer` (với các công cụ, tài nguyên và `maxToolInputElements` riêng của máy chủ lưu trữ), hãy gọi `registerLumenMcp(server, corpus)` **trước** `server.connect(transport)` (gọi sau khi kết nối sẽ ném lỗi):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Mỗi công cụ Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) áp đặt giới hạn đệ quy 128 phần tử cho tham số đầu vào trước bước xác thực Zod nghiêm ngặt, đồng thời giữ nguyên chính xác JSON Schema của `tools/list` (giá trị `maxToolInputElements` thấp hơn ở máy chủ lưu trữ vẫn được áp dụng trước; giới hạn byte của lớp truyền tải được cấu hình riêng). `registerLumenMcp` giữ chỗ cho các tên công cụ `search_corpus`, `get_document` và `lumen_inspect_ast`, mẫu tài nguyên `'corpus'`, và tiền tố URI `lumen://corpus/`. Khi xảy ra bất kỳ xung đột tên nào (bao gồm cả việc đăng ký kho tài liệu thứ hai trên cùng một máy chủ), hàm sẽ hoàn tác mọi mục đã thêm trong lời gọi đó và giữ nguyên các năng lực (capability) cùng trình xử lý trước đó của máy chủ. Ứng dụng lưu trữ vẫn chịu trách nhiệm xác thực, thiết lập truyền tải, tắt máy chủ và cung cấp một phép chiếu kho tài liệu đã được ủy quyền cho mỗi máy chủ.

## API kho tài liệu và dựng trang theo chương trình {#programmatic-corpus-and-build-api}

Các trang web và công cụ nhúng trực tiếp Lumen có thể gọi đồ thị kho tài liệu, các cổng kiểm chứng, trình dựng tĩnh và trình chạy CLI của Lumen theo chương trình:

| Điểm vào | Các thành phần xuất chính |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
| `@omnitron-dev/lumen/cli` | `runLumenCli`, `loadCorpusFromDirectory` |
| `@omnitron-dev/lumen-ast/mcp` | `createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult` |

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

### Ấn phẩm toán học và các chứng minh thay thế {#mathematical-publications}

`CorpusGraph` có thể theo dõi các mệnh đề toán học đã xuất bản (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) qua nhiều ấn bản và ngôn ngữ, đồng thời tính toán lại sự hỗ trợ chứng minh bất cứ khi nào một tài liệu nguồn được thay thế hoặc xóa bỏ:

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

Hãy truy vấn `projectCorpus(graph, { roles })` trước khi kiểm tra `getMathSupport` cho đối tượng người dùng bị giới hạn quyền để các nguồn đã bị loại trừ không thể cung cấp hỗ trợ chứng minh; sử dụng `resolveMathRef(anchor, docId)` khi nhiều ấn bản dùng chung một anchor.

## Ranh giới hiện tại {#current-boundaries}

CLI đã hỗ trợ đầy đủ tạo trang tĩnh, kiểm tra kho tài liệu, xuất bản công khai, MCP cục bộ, xuất PDF và sinh kiểu định danh. Các dịch vụ phong phú hơn là các tích hợp riêng biệt: Titan-Lumen phải được cấu hình bên trong một ứng dụng, và bản thân một thành phần trình soạn thảo không tự tạo ra dịch vụ lưu trữ bền vững.

Siêu dữ liệu ngôn ngữ (locale), kiểm tra bản dịch lỗi thời và lập chỉ mục Pagefind theo từng ngôn ngữ đã được tích hợp sẵn (bao gồm chỉ mục tiêu đề theo từng ngôn ngữ và bảng phân tách từ tiếng Nhật đã được kiểm chứng khi có bộ phân tách tiếng Nhật của ICU), trong khi quy trình biên soạn bản dịch, giao diện chuyển đổi ngôn ngữ và quản lý phiên bản tài liệu vẫn là các tích hợp ở cấp trang web. Hãy xác thực việc truy xuất đa ngôn ngữ một cách tường minh. Tương tự, một khối mã (code fence) không phải là một chương trình đã được kiểm thử: `codeExamplesGate` kiểm tra các ví dụ cấp cao nhất bị rỗng, còn Twoslash chỉ phân tích các khối mã được đánh dấu tường minh. Xem thêm [ranh giới kiểm chứng](./architecture.md#what-checks-prove).

## Xem thêm {#continue}

- [Kiến trúc và kiểm chứng](./architecture.md)
- [Lựa chọn triển khai và trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trình diễn hoạt động thực tế](./showcase.md)
- [Tài liệu tham khảo biên soạn](./authoring.md)
- [Quy trình dựng trang web này](./this-site.md)
- [Danh mục thành phần xuất công khai chính xác](../reference/api-index.mdx)
