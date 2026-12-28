---
id: "vi/lumen/overview"
slug: "/vi/docs/lumen/overview"
title: "Tổng quan về Lumen"
description: "Xây dựng trang tài liệu tĩnh với Lumen và lựa chọn các gói phù hợp cho ấn phẩm của bạn."
locale: "vi"
canonicalId: "lumen/overview"
canonicalSha256: "d65402ba680f1221"
---

# Lumen {#lumen}

Lumen là hệ thống biên dịch và xuất bản tài liệu của Omnitron. Hệ thống này chuyển đổi một kho tài liệu Markdown và PDX thành HTML tĩnh, chỉ mục tìm kiếm cục bộ, các bản sao Markdown và các bản xuất mà agent có thể đọc được. Một cây tài liệu định kiểu (typed document tree) và đồ thị kho tài liệu (corpus graph) kết nối các đầu ra đó với tuyến đường (route), tiêu đề, tham chiếu và siêu dữ liệu truy cập.

Hãy sử dụng Lumen cho trang tài liệu sản phẩm, cơ sở tri thức kỹ thuật, hoặc một ấn phẩm kỹ thuật vừa cần trang đọc trực quan vừa cần khả năng tái sử dụng có cấu trúc. Các React island bổ sung những ví dụ tương tác tại những nơi hữu ích. Trang web này áp dụng hướng tiếp cận đó với các thành phần Prism; một tài liệu thông thường vẫn đọc được bình thường trước khi các điều khiển tương tác được tải.

## Bắt đầu từ câu hỏi bạn cần giải đáp {#start-with-the-question-you-need-to-answer}

| Câu hỏi | Đọc tiếp |
| --- | --- |
| Điều gì diễn ra giữa tệp nguồn và trình duyệt? | [Kiến trúc](./architecture.md) đi qua các bước phân tích cú pháp, kiểm tra, phép chiếu (projection), kết xuất và kích hoạt |
| Phần nào đã sẵn sàng và phần nào cần phát triển thêm ở tầng ứng dụng? | [Các trường hợp sử dụng](./use-cases.md) tách biệt xuất bản tĩnh khỏi các dịch vụ có xác thực |
| Hệ thống này so với các công cụ tài liệu khác như thế nào? | [So sánh kỹ thuật](./comparison.md) đánh giá về kết xuất, biên soạn, tìm kiếm và chi phí vận hành |
| Tôi có thể tương tác thực tế với những gì? | [Trưng bày tính năng](./showcase.md) chứa các ví dụ hoạt động thực tế và giải thích ranh giới thực thi của chúng |
| Tôi viết một trang tài liệu như thế nào? | [Biên soạn tài liệu](./authoring.md) trình bày về các chỉ thị (directive), ví dụ định kiểu, công thức toán học và playground |

## Lựa chọn ranh giới phù hợp {#choose-the-boundary}

| Gói | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Phân tích cú pháp Markdown/PDX, các nút định kiểu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, hỗ trợ toán học và biểu đồ |
| `@omnitron-dev/lumen` | Đồ thị kho tài liệu, các cổng xác minh (verification gate), tạo trang tĩnh và CLI |
| `@omnitron-dev/lumen-ui` | Bố cục tài liệu, giao diện tìm kiếm cục bộ và React context dùng chung cho các island được kích hoạt có chọn lọc |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Các dịch vụ tài liệu được phơi bày qua Netron trong một ứng dụng Titan, phép chiếu quyền truy cập, chỉnh sửa nhận biết phiên bản và một bộ điều hợp HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Chuyển đổi nội dung Docusaurus và đối chiếu tuyến đường/neo (route/anchor) |

Prism cung cấp hệ thống thành phần React, các design token và các điều khiển nghiên cứu/tài liệu; Lumen đảm nhiệm vòng đời tài liệu và xuất bản. Vai trò của hai hệ thống này bổ trợ cho nhau.

Một bản dựng tĩnh không cần máy chủ Titan. Chỉ thêm Titan-Lumen khi ứng dụng cần các dịch vụ tài liệu có xác thực. Một tạo tác tĩnh công khai có thể được đọc bởi bất kỳ ai nhận được các tệp của nó; các bản dựng có phân quyền đòi hỏi một ranh giới lưu trữ (hosting boundary) tương ứng.

## Xây dựng trang tài liệu {#build-a-document-site}

Bắt đầu với một tài liệu và một tệp cấu hình. Thư mục nguồn sẽ quyết định các tuyến đường tài liệu. Với các quy tắc tuyến đường mặc định, `docs/intro.md` sẽ trở thành `/docs/intro`.

:::filetree{title="Sổ tay kỹ thuật"}
- `docs/` — nguồn tài liệu công khai
  - `intro.md` — trang đầu tiên
- `lumen.config.ts` — cấu hình bản dựng
:::

Thiết lập rõ ràng các thư mục đầu vào và đầu ra (`defineLumenConfig` đặt mặc định `outDir` là `'dist'`, `url` là `'http://localhost:3000'`, `baseUrl` là `'/'`, `trailingSlash` là `false`, và `theme.defaultMode` là `'dark'`):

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

Các tùy chọn chính trong `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` với `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes` và `pdf: { paperSections }`.

`build` sẽ từ chối các tuyến đường không hợp lệ và các liên kết nội bộ bị hỏng trước khi xuất bản đầu ra. `serve` xem trước bản dựng hiện có; lệnh này không khởi chạy backend hay triển khai trang web. `dev` tự động dựng lại nội dung được theo dõi và tải lại bản xem trước cục bộ. Hãy khởi động lại lệnh này sau khi thay đổi cấu hình bản dựng.

## Đọc và tái sử dụng kho tài liệu {#read-and-reuse-the-corpus}

Mỗi tài liệu công khai đều có một bản sao Markdown. [Trang này dưới dạng Markdown](/vi/docs/lumen/overview.md), [chỉ mục dành cho agent](https://omnitron.dev/llms.txt) và [toàn bộ kho tài liệu công khai](https://omnitron.dev/llms-full.txt) đều được tạo ra từ cùng một phép chiếu công khai như trang web.

Hãy mở bản sao Markdown bên cạnh trang HTML và đối chiếu các tiêu đề. Chỉ mục dành cho agent liên kết tới từng tài liệu riêng lẻ. Toàn bộ kho tài liệu gộp chúng lại cho các client cần tải xuống một tệp duy nhất.

Đối tượng người dùng tĩnh mặc định là ẩn danh. Các tài liệu và mục bị hạn chế sẽ được lọc bỏ qua phép chiếu trước khi HTML, chỉ mục tìm kiếm hoặc bản xuất cho agent được tạo ra. Không đưa bí mật vào nội dung công khai hoặc các prop phía client.

## Truy cập MCP cục bộ {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK chính thức phục vụ các công cụ `search_corpus`, `get_document` và `lumen_inspect_ast`. Đường dẫn tài nguyên tính theo kho tài liệu, ví dụ `lumen://corpus/docs/intro.md`. Điểm cuối cục bộ chỉ phơi bày phép chiếu ẩn danh: các tài liệu và mục bị hạn chế sẽ vắng mặt khỏi kết quả tìm kiếm, tài nguyên và đầu ra AST. Điểm cuối này sẽ từ chối các kho tài liệu bị thiếu hoặc không hợp lệ ngay khi khởi động.

Tiến trình khởi tạo (spawning process) nắm giữ ranh giới tin cậy cục bộ này. Các vai trò do bên gọi cung cấp không cấp quyền truy cập. Hãy dùng bộ điều hợp của Titan-Lumen cho các lời gọi trực tiếp có xác thực thông qua Netron. Cả hai bộ điều hợp đều dùng chung điểm vào tách biệt chỉ chạy trên Node là `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); điểm vào gốc của AST và điểm vào trình duyệt không nhập server SDK. Thông tin chẩn đoán được ghi ra stderr, và lớp truyền tải (transport) sẽ đóng đầu vào nếu vượt quá giới hạn bộ đệm 1 MiB ngay cả trước khi nhận được ký tự xuống dòng.

## API kho tài liệu và dựng trang theo lập trình {#programmatic-corpus-and-build-api}

Các trang web và công cụ nhúng trực tiếp Lumen có thể gọi đồ thị kho tài liệu, các cổng xác minh, trình dựng tĩnh và trình chạy CLI theo lập trình:

| Điểm vào | Thành phần xuất chính |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `AssetManifestSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateAssetManifest`, `runLumenMcpServer` |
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

`CorpusGraph` có thể theo dõi các mệnh đề toán học đã xuất bản (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) qua các ấn bản và bản địa hóa, đồng thời tính toán lại phần hỗ trợ bất cứ khi nào một tài liệu nguồn bị thay thế hoặc gỡ bỏ:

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

Hãy truy vấn `projectCorpus(graph, { roles })` trước khi kiểm tra `getMathSupport` cho đối tượng người dùng bị hạn chế để các nguồn bị loại trừ không thể cung cấp hỗ trợ chứng minh; hãy sử dụng `resolveMathRef(anchor, docId)` khi nhiều ấn bản dùng chung cùng một neo (anchor).

## Các giới hạn hiện tại {#current-boundaries}

CLI đã hỗ trợ đầy đủ việc tạo trang tĩnh, kiểm tra kho tài liệu, xuất bản công khai, MCP cục bộ, xuất PDF và sinh kiểu định danh. Các dịch vụ phong phú hơn là những tích hợp riêng biệt: Titan-Lumen phải được cấu hình bên trong một ứng dụng, và một thành phần trình soạn thảo tự nó không tạo ra dịch vụ lưu trữ bền vững.

Siêu dữ liệu bản địa hóa, kiểm tra độ lỗi thời của bản dịch và lập chỉ mục Pagefind theo từng ngôn ngữ được tích hợp sẵn (bao gồm chỉ mục tiêu đề theo ngôn ngữ và bảng phân tách từ tiếng Nhật đã được xác minh khi có bộ phân tách tiếng Nhật ICU), trong khi quy trình biên soạn bản dịch, giao diện chuyển đổi ngôn ngữ và quản lý phiên bản tài liệu vẫn là các tích hợp ở cấp trang web. Hãy xác thực việc truy xuất đa ngôn ngữ một cách tường minh. Tương tự, một khối mã (code fence) không phải là một chương trình đã được kiểm thử: `codeExamplesGate` chỉ kiểm tra các ví dụ cấp cao nhất bị rỗng, trong khi Twoslash chỉ phân tích các khối mã được đánh dấu tường minh. Xem [ranh giới xác minh](./architecture.md#what-checks-prove).

## Xem thêm {#continue}

- [Kiến trúc và xác minh](./architecture.md)
- [Lựa chọn triển khai và trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trưng bày tính năng hoạt động](./showcase.md)
- [Tài liệu tham khảo biên soạn](./authoring.md)
- [Cách dựng trang web này](./this-site.md)
- [Danh sách xuất gói công khai chính xác](../reference/api-index.mdx)
