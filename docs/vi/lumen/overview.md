---
id: "vi/lumen/overview"
slug: "/vi/docs/lumen/overview"
title: "Tổng quan về Lumen"
description: "Xây dựng trang tài liệu tĩnh với Lumen và lựa chọn các gói phù hợp cho ấn phẩm của bạn."
locale: "vi"
canonicalId: "lumen/overview"
canonicalSha256: "6732b9450f372445"
---

# Lumen {#lumen}

Lumen là trình biên dịch tài liệu và hệ thống xuất bản của Omnitron. Hệ thống này chuyển đổi tập tài liệu Markdown và PDX thành HTML tĩnh, chỉ mục tìm kiếm cục bộ, các bản sao Markdown và bản xuất tương thích cho agent đọc. Cây tài liệu có kiểu dữ liệu chặt chẽ và đồ thị tập tài liệu liên kết các đầu ra đó với route, tiêu đề mục, tham chiếu và siêu dữ liệu phân quyền truy cập.

Hãy sử dụng Lumen cho trang tài liệu sản phẩm, cơ sở tri thức kỹ thuật, hoặc ấn phẩm kỹ thuật cần cả trang đọc trực quan lẫn khả năng tái sử dụng có cấu trúc. Các React island bổ sung những ví dụ tương tác ở nơi cần thiết. Trang web này sử dụng hướng tiếp cận đó với các thành phần Prism; một tài liệu thông thường vẫn đọc được hoàn chỉnh trước khi các điều khiển tương tác được tải.

## Bắt đầu với câu hỏi bạn cần giải đáp {#start-with-the-question-you-need-to-answer}

| Câu hỏi | Đọc tiếp |
| --- | --- |
| Điều gì diễn ra giữa tệp nguồn và trình duyệt? | [Kiến trúc](./architecture.md) trình bày quá trình phân tích cú pháp, kiểm tra, ánh xạ, kết xuất và kích hoạt |
| Phần nào đã sẵn sàng và phần nào cần phát triển thêm ở tầng ứng dụng? | [Các trường hợp sử dụng](./use-cases.md) tách biệt xuất bản tĩnh với các dịch vụ có xác thực |
| Công cụ này so với các công cụ tài liệu khác như thế nào? | [So sánh kỹ thuật](./comparison.md) đánh giá về kết xuất, biên soạn, tìm kiếm và chi phí vận hành |
| Tôi thực sự có thể tương tác với những gì? | [Trưng bày tính năng](./showcase.md) chứa các ví dụ hoạt động thực tế và giải thích ranh giới thực thi của chúng |
| Tôi viết một trang tài liệu như thế nào? | [Biên soạn tài liệu](./authoring.md) trình bày về directive, ví dụ có kiểu dữ liệu, toán học và playground |

## Lựa chọn ranh giới sử dụng {#choose-the-boundary}

| Gói | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Phân tích cú pháp Markdown/PDX, các nút có kiểu dữ liệu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, hỗ trợ toán học và sơ đồ |
| `@omnitron-dev/lumen` | Đồ thị tập tài liệu, các cổng kiểm chứng, tạo trang tĩnh và CLI |
| `@omnitron-dev/lumen-ui` | Bố cục tài liệu, giao diện tìm kiếm cục bộ và React context dùng chung cho các island được kích hoạt có chọn lọc |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Các dịch vụ tài liệu công bố qua Netron trong ứng dụng Titan, ánh xạ quyền truy cập, chỉnh sửa theo phiên bản và bộ điều hợp HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Chuyển đổi nội dung từ Docusaurus và đối chiếu route/anchor |

Prism cung cấp hệ thống thành phần React, design token và các điều khiển phục vụ nghiên cứu/tài liệu; Lumen đảm nhiệm vòng đời của tài liệu và quá trình xuất bản. Vai trò của hai hệ thống này bổ trợ cho nhau.

Bản dựng tĩnh không cần máy chủ Titan. Chỉ thêm Titan-Lumen khi ứng dụng cần các dịch vụ tài liệu có xác thực. Một tạo phẩm tĩnh công khai có thể được đọc bởi bất kỳ ai nhận được các tệp của nó; các bản dựng đặc quyền đòi hỏi ranh giới lưu trữ tương ứng.

## Xây dựng trang tài liệu {#build-a-document-site}

Bắt đầu với một tài liệu và một tệp cấu hình. Thư mục nguồn quyết định các route của tài liệu. Với quy tắc route mặc định, `docs/intro.md` sẽ trở thành `/docs/intro`.

:::filetree{title="Sổ tay kỹ thuật"}
- `docs/` — nguồn tài liệu công khai
  - `intro.md` — trang đầu tiên
- `lumen.config.ts` — cấu hình bản dựng
:::

Thiết lập rõ ràng thư mục đầu vào và đầu ra (`defineLumenConfig` đặt giá trị mặc định cho `outDir` là `'dist'`, `url` là `'http://localhost:3000'`, `baseUrl` là `'/'`, `trailingSlash` là `false` và `theme.defaultMode` là `'dark'`):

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

Các tùy chọn chính trong `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `titleTemplate` (định dạng thẻ trình duyệt chứa một `{title}` và tối đa một `{site}`, ví dụ `'{title} · {site}'`, không làm thay đổi `<h1>`, `og:title` hay bản sao Markdown), `tagline`, `url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`, `onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`, `labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` kèm `collapsed`/`href`), `katexMacros`, `locales`, `defaultLocale`, `llmsFull` (mặc định `{ mode: 'single' }`, hoặc `{ mode: 'split', maxBytes }` để xuất ra danh mục `llms-full.txt` theo từng ngôn ngữ với các phần `llms-full/<locale>/NNNN.txt` bị giới hạn kích thước), `theme` (`defaultMode`, `layout`), `gates`, `renderConcurrency`, `externalSsrStyles`, `singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes`, và `pdf: { paperSections }`.

`build` sẽ từ chối các route không hợp lệ và liên kết nội bộ bị hỏng trước khi xuất bản đầu ra. `serve` xem trước bản dựng hiện có; lệnh này không khởi chạy backend hay triển khai trang web. `dev` dựng lại nội dung đang được theo dõi và tải lại bản xem trước cục bộ. Hãy khởi động lại lệnh này sau khi thay đổi cấu hình bản dựng.

## Đọc và tái sử dụng tập tài liệu {#read-and-reuse-the-corpus}

Mỗi tài liệu công khai đều có một bản sao Markdown. [Trang này ở định dạng Markdown](/vi/docs/lumen/overview.md), [chỉ mục cho agent](https://omnitron.dev/llms.txt) và [toàn bộ tập tài liệu công khai](https://omnitron.dev/llms-full.txt) đều được tạo ra từ cùng một phép chiếu công khai như trang web.

Hãy mở bản sao Markdown bên cạnh trang HTML và so sánh các tiêu đề mục. Chỉ mục cho agent liên kết đến từng tài liệu riêng lẻ (và đến danh mục `llms-full.txt` khi bật chế độ chia tách). Theo mặc định, `llms-full.txt` gộp tất cả tài liệu hiển thị vào một tệp duy nhất; với `llmsFull: { mode: 'split', maxBytes }`, `llms-full.txt` trở thành danh mục Markdown theo từng ngôn ngữ liên kết đến các phần `llms-full/<locale>/0001.txt` giới hạn dung lượng mà vẫn giữ nguyên vẹn từng tài liệu.

Đối tượng người dùng tĩnh mặc định là ẩn danh. Các tài liệu và phần nội dung bị hạn chế sẽ được lọc bỏ trước khi tạo HTML, chỉ mục tìm kiếm hoặc bản xuất cho agent. Không đặt thông tin bí mật vào nội dung công khai hoặc prop phía client.

## Truy cập MCP cục bộ {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK chính thức phục vụ các công cụ `search_corpus`, `get_document` và `lumen_inspect_ast`. Đường dẫn tài nguyên được tính tương đối theo tập tài liệu, ví dụ `lumen://corpus/docs/intro.md`. Điểm cuối cục bộ chỉ công bố phép chiếu ẩn danh: các tài liệu và phần nội dung bị hạn chế sẽ vắng mặt khỏi kết quả tìm kiếm, tài nguyên và đầu ra AST. Điểm cuối này cũng từ chối các tập tài liệu bị thiếu hoặc không hợp lệ ngay khi khởi động.

Tiến trình khởi chạy nắm giữ ranh giới tin cậy cục bộ này. Các vai trò do phía gọi truyền vào không cấp quyền truy cập. Hãy dùng bộ điều hợp của Titan-Lumen cho các lời gọi trực tiếp có xác thực qua Netron. Cả hai bộ điều hợp đều dùng chung điểm đầu vào chỉ chạy trên Node là `@omnitron-dev/lumen-ast/mcp` (`createLumenMcpServer`, `registerLumenMcp`, `MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); điểm đầu vào gốc của AST và bản dành cho trình duyệt không nhập SDK máy chủ. Thông báo chẩn đoán được ghi ra stderr, và lớp vận chuyển sẽ đóng đầu vào nếu vượt quá giới hạn bộ đệm 1 MiB ngay cả trước khi nhận được ký tự xuống dòng.

`createLumenMcpServer(corpus, identity)` khởi tạo một `McpServer` độc lập với giới hạn toàn máy chủ là `maxToolInputElements: 128`. Khi ứng dụng đã sở hữu sẵn một `McpServer` (với các công cụ, tài nguyên và `maxToolInputElements` riêng của host), hãy gọi `registerLumenMcp(server, corpus)` **trước** `server.connect(transport)` (gọi sau khi kết nối sẽ ném lỗi):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Mỗi công cụ Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) đều áp đặt giới hạn đệ quy 128 phần tử cho tham số đầu vào trước bước xác thực Zod nghiêm ngặt, đồng thời giữ nguyên chính xác JSON Schema của `tools/list` (giới hạn `maxToolInputElements` thấp hơn từ host vẫn được áp dụng trước; giới hạn byte ở lớp vận chuyển được cấu hình riêng). `registerLumenMcp` đăng ký giữ chỗ các tên công cụ `search_corpus`, `get_document` và `lumen_inspect_ast`, mẫu tài nguyên `'corpus'`, và tiền tố URI `lumen://corpus/`. Khi có bất kỳ xung đột tên nào (bao gồm việc đăng ký tập tài liệu thứ hai trên cùng một máy chủ), hàm này sẽ hoàn tác toàn bộ mục đã thêm trong lời gọi đó và giữ nguyên các capability cũng như handler trước đó của máy chủ. Ứng dụng host vẫn chịu trách nhiệm xác thực, thiết lập lớp vận chuyển, tắt tiến trình và cung cấp một phép chiếu tập tài liệu đã được cấp quyền cho mỗi máy chủ.

## API lập trình cho tập tài liệu và bản dựng {#programmatic-corpus-and-build-api}

Các trang web và công cụ nhúng trực tiếp Lumen có thể gọi đồ thị tập tài liệu, các cổng kiểm chứng, trình dựng tĩnh và trình chạy CLI theo chương trình:

| Điểm đầu vào | Các export chính |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenLlmsFullConfigSchema`, `LumenLlmsFullConfig`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateLlmsFullFiles`, `LlmsFullFiles`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

### Ấn phẩm toán học và các phương án chứng minh {#mathematical-publications}

`CorpusGraph` có thể theo dõi các mệnh đề toán học đã xuất bản (`CorpusMathClaim`, `CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`, `CorpusMathSupport`) qua nhiều phiên bản ấn bản và ngôn ngữ, đồng thời tính toán lại độ hỗ trợ mỗi khi tài liệu nguồn bị thay thế hoặc gỡ bỏ:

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

Hãy truy vấn `projectCorpus(graph, { roles })` trước khi kiểm tra `getMathSupport` cho đối tượng người dùng bị hạn chế quyền để các nguồn bị loại trừ không thể cung cấp hỗ trợ chứng minh; dùng `resolveMathRef(anchor, docId)` khi nhiều ấn bản dùng chung một anchor.

## Các ranh giới hiện tại {#current-boundaries}

CLI đã hỗ trợ đầy đủ tạo trang tĩnh, kiểm tra tập tài liệu, xuất bản công khai, MCP cục bộ, xuất PDF và sinh kiểu dữ liệu định danh. Các dịch vụ phong phú hơn là những tích hợp tách biệt: Titan-Lumen phải được cấu hình bên trong ứng dụng, và một thành phần trình soạn thảo tự thân không tạo ra dịch vụ lưu trữ bền vững.

Siêu dữ liệu ngôn ngữ, kiểm tra bản dịch cũ và lập chỉ mục Pagefind theo từng ngôn ngữ đã được tích hợp sẵn (bao gồm chỉ mục tiêu đề theo từng ngôn ngữ và bảng phân đoạn tiếng Nhật đã được kiểm chứng khi có bộ phân đoạn tiếng Nhật của ICU), trong khi quy trình biên soạn bản dịch, giao diện bộ chuyển đổi ngôn ngữ và quản lý phiên bản tài liệu vẫn là các tích hợp ở cấp trang web. Hãy kiểm chứng rõ ràng khả năng truy xuất đa ngôn ngữ. Tương tự, một khối mã không phải là một chương trình đã được kiểm thử: `codeExamplesGate` kiểm tra các ví dụ cấp cao nhất bị rỗng, còn Twoslash chỉ phân tích những khối mã được đánh dấu tường minh. Xem thêm tại [ranh giới kiểm chứng](./architecture.md#what-checks-prove).

## Xem thêm {#continue}

- [Kiến trúc và kiểm chứng](./architecture.md)
- [Lựa chọn triển khai và các trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trưng bày tính năng thực tế](./showcase.md)
- [Tham chiếu biên soạn tài liệu](./authoring.md)
- [Quy trình dựng trang web này](./this-site.md)
- [Danh sách chính xác các export công khai của gói](../reference/api-index.mdx)
