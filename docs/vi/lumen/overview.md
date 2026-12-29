---
id: "vi/lumen/overview"
slug: "/vi/docs/lumen/overview"
title: "Tổng quan về Lumen"
description: "Xây dựng trang tài liệu tĩnh với Lumen và lựa chọn các gói phù hợp cho ấn phẩm của bạn."
locale: "vi"
canonicalId: "lumen/overview"
canonicalSha256: "7ab9cb53ee60c56d"
---

# Lumen {#lumen}

Lumen là trình biên dịch và hệ thống xuất bản tài liệu của Omnitron. Công cụ này chuyển đổi kho tài liệu Markdown và PDX thành HTML tĩnh, chỉ mục tìm kiếm cục bộ, bản sao Markdown và các bản xuất thân thiện với tác nhân (agent). Một cây tài liệu định kiểu chặt chẽ cùng đồ thị kho tài liệu (corpus graph) liên kết các đầu ra đó với tuyến đường (route), tiêu đề, tham chiếu và siêu dữ liệu phân quyền truy cập.

Hãy sử dụng Lumen cho trang tài liệu sản phẩm, cơ sở tri thức kỹ thuật hoặc ấn phẩm kỹ thuật cần cả trang web dễ đọc lẫn khả năng tái sử dụng có cấu trúc. Các React island bổ sung ví dụ tương tác ở những nơi cần thiết. Trang web này áp dụng hướng tiếp cận đó với các thành phần của Prism; một tài liệu thông thường vẫn hiển thị và đọc được trước khi các phần điều khiển tương tác tải xong.

## Bắt đầu từ câu hỏi bạn cần giải đáp {#start-with-the-question-you-need-to-answer}

| Câu hỏi | Đọc tiếp |
| --- | --- |
| Điều gì diễn ra giữa tệp nguồn và trình duyệt? | [Kiến trúc](./architecture.md) mô tả quá trình phân tích cú pháp, kiểm tra, phép chiếu, kết xuất và kích hoạt |
| Phần nào đã sẵn sàng và phần nào cần tích hợp vào ứng dụng? | [Trường hợp sử dụng](./use-cases.md) tách biệt xuất bản tĩnh với các dịch vụ có xác thực |
| Công cụ này so với các công cụ tài liệu khác như thế nào? | [So sánh kỹ thuật](./comparison.md) phân tích quá trình kết xuất, biên soạn, tìm kiếm và chi phí vận hành |
| Tôi có thể tương tác thực tế với những gì? | [Trưng bày](./showcase.md) chứa các ví dụ hoạt động trực tiếp và giải thích ranh giới thực thi của chúng |
| Làm thế nào để viết một trang tài liệu? | [Biên soạn nội dung](./authoring.md) trình bày chỉ thị (directive), ví dụ định kiểu, công thức toán học và playground |

## Lựa chọn ranh giới phù hợp {#choose-the-boundary}

| Gói | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Phân tích cú pháp Markdown/PDX, nút định kiểu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, hỗ trợ toán học và sơ đồ |
| `@omnitron-dev/lumen` | Đồ thị kho tài liệu, các cổng kiểm tra (verification gate), tạo trang tĩnh và CLI |
| `@omnitron-dev/lumen-ui` | Bố cục tài liệu, giao diện tìm kiếm cục bộ và React context dùng chung cho các island được kích hoạt có chọn lọc |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Các dịch vụ tài liệu phơi bày qua Netron trong ứng dụng Titan, phép chiếu phân quyền truy cập, chỉnh sửa nhận biết phiên bản và bộ chuyển đổi HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Chuyển đổi nội dung từ Docusaurus và đối chiếu route/anchor |

Prism cung cấp hệ thống thành phần React, design token và các điều khiển nghiên cứu/tài liệu; còn Lumen đảm nhận vòng đời của tài liệu và việc xuất bản. Vai trò của hai bên bổ trợ cho nhau.

Quá trình build tĩnh không cần máy chủ Titan. Chỉ thêm Titan-Lumen khi ứng dụng cần các dịch vụ tài liệu có xác thực. Một tạo phẩm tĩnh công khai có thể được đọc bởi bất kỳ ai nhận được tệp của nó; các bản build đặc quyền đòi hỏi ranh giới lưu trữ (hosting boundary) tương ứng.

## Xây dựng trang tài liệu {#build-a-document-site}

Bắt đầu với một tài liệu và một tệp cấu hình. Thư mục nguồn sẽ quyết định các tuyến đường của tài liệu. Với quy tắc định tuyến mặc định, `docs/intro.md` sẽ trở thành `/docs/intro`.

:::filetree{title="Sổ tay kỹ thuật"}
- `docs/` — nguồn tài liệu công khai
  - `intro.md` — trang đầu tiên
- `lumen.config.ts` — cấu hình build
:::

Hãy thiết lập rõ ràng thư mục đầu vào và đầu ra (`defineLumenConfig` mặc định đặt `outDir` là `'dist'`, `url` là `'http://localhost:3000'`, `baseUrl` là `'/'`, `trailingSlash` là `false`, và `theme.defaultMode` là `'dark'`):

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

Các tùy chọn chính của `lumen.config.ts` (`LumenUserConfigSchema`): `title`, `tagline`,
`url`, `baseUrl`, `trailingSlash`, `srcDir`, `outDir`, `pagesDir`, `publicDir`,
`onBrokenLinks`, `onBrokenAnchors`, `clientEntry`, `documentIndex`, `islands`, `examples` (`sources`, `language`,
`labels`), `stylesheets`, `sidebars` (`doc`/`link`/`category` with `collapsed`/
`href`), `katexMacros`, `locales`, `defaultLocale`, `theme` (`defaultMode`,
`layout`), `gates`, `renderConcurrency`, `externalSsrStyles`,
`singleClientStylesheet`, `compactCodeLines`, `cacheSsrThemes`, và
`pdf: { paperSections }`.

`build` từ chối các route không hợp lệ và liên kết nội bộ bị hỏng trước khi xuất bản kết quả đầu ra. `serve` xem trước bản build hiện có; lệnh này không khởi chạy backend hay triển khai trang web. `dev` build lại nội dung đang được theo dõi và tải lại bản xem trước cục bộ. Hãy khởi động lại lệnh này sau khi thay đổi cấu hình build.

## Đọc và tái sử dụng kho tài liệu {#read-and-reuse-the-corpus}

Mỗi tài liệu công khai đều có một bản sao Markdown. [Trang này ở định dạng Markdown](/vi/docs/lumen/overview.md), [chỉ mục dành cho tác nhân](https://omnitron.dev/llms.txt) và [toàn bộ kho tài liệu công khai](https://omnitron.dev/llms-full.txt) đều được tạo từ cùng một phép chiếu công khai như trang web.

Hãy mở bản sao Markdown song song với trang HTML và so sánh các tiêu đề. Chỉ mục dành cho tác nhân liên kết tới từng tài liệu riêng lẻ. Toàn bộ kho tài liệu gộp chung chúng lại cho các client cần tải xuống trong một lần.

Đối tượng người dùng mặc định của trang tĩnh là ẩn danh. Các tài liệu và phần nội dung bị hạn chế sẽ bị loại bỏ qua phép chiếu trước khi HTML, dữ liệu tìm kiếm hoặc bản xuất cho tác nhân được tạo ra. Không đưa bí mật (secret) vào nội dung công khai hoặc prop phía client.

## Truy cập MCP cục bộ {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK chính thức phục vụ `search_corpus`, `get_document` và
`lumen_inspect_ast`. Đường dẫn tài nguyên là tương đối theo kho tài liệu, ví dụ
`lumen://corpus/docs/intro.md`. Endpoint cục bộ chỉ phơi bày phép chiếu ẩn danh:
các tài liệu và phần nội dung bị hạn chế đều vắng mặt trong kết quả tìm kiếm,
tài nguyên và đầu ra AST. Nó sẽ từ chối các kho tài liệu bị thiếu hoặc không hợp lệ ngay khi khởi động.

Tiến trình khởi tạo sở hữu ranh giới tin cậy cục bộ này. Các vai trò (role) do bên gọi
cung cấp không cấp quyền truy cập. Hãy sử dụng bộ chuyển đổi của Titan-Lumen cho các lời gọi trực tiếp có xác thực thông qua
Netron. Cả hai bộ chuyển đổi đều dùng chung điểm vào cô lập chỉ dành cho Node là `@omnitron-dev/lumen-ast/mcp`
(`createLumenMcpServer`, `registerLumenMcp`,
`MCP_RESOURCE_URI_PREFIX`, `LumenMcpCorpus`, `LumenMcpSearchResult`); điểm vào
gốc của AST và điểm vào trình duyệt không import SDK máy chủ. Thông báo chẩn đoán được ghi ra stderr, và lớp truyền tải sẽ đóng đầu vào vượt quá giới hạn bộ đệm 1 MiB ngay cả trước khi ký tự xuống dòng xuất hiện.

`createLumenMcpServer(corpus, identity)` khởi tạo một `McpServer` độc lập
với giới hạn toàn máy chủ `maxToolInputElements: 128`. Khi một ứng dụng
đã sở hữu sẵn một `McpServer` (với các công cụ, tài nguyên riêng và
`maxToolInputElements` của host), hãy gọi `registerLumenMcp(server, corpus)` **trước**
`server.connect(transport)` (gọi sau khi kết nối sẽ ném ra ngoại lệ):

```typescript
import { registerLumenMcp, type LumenMcpCorpus } from '@omnitron-dev/lumen-ast/mcp';

export function attachCorpusTools(
  server: Parameters<typeof registerLumenMcp>[0],
  corpus: LumenMcpCorpus,
) {
  return registerLumenMcp(server, corpus);
}
```

Mỗi công cụ Lumen (`search_corpus`, `get_document`, `lumen_inspect_ast`) đều áp đặt
giới hạn đệ quy 128 phần tử đối số của riêng nó trước bước xác thực Zod nghiêm ngặt, trong khi vẫn
giữ nguyên JSON Schema của `tools/list` (giá trị
`maxToolInputElements` thấp hơn từ host vẫn được áp dụng trước; giới hạn byte truyền tải được cấu hình riêng). `registerLumenMcp` giữ chỗ các tên công cụ `search_corpus`,
`get_document` và `lumen_inspect_ast`, mẫu tài nguyên `'corpus'`, và tiền tố URI
`lumen://corpus/`. Khi có bất kỳ xung đột tên nào (bao gồm cả việc đăng ký
kho tài liệu thứ hai trên cùng một máy chủ), hàm sẽ hoàn tác mọi mục đã thêm trong lời gọi đó
và giữ nguyên vẹn các năng lực cũng như trình xử lý trước đó của máy chủ. Ứng dụng host
vẫn chịu trách nhiệm xác thực, thiết lập truyền tải, tắt máy chủ
và cung cấp một phép chiếu kho tài liệu đã được cấp quyền cho mỗi máy chủ.

## API lập trình cho kho tài liệu và quá trình build {#programmatic-corpus-and-build-api}

Các trang web và công cụ nhúng trực tiếp Lumen có thể gọi đồ thị kho tài liệu,
các cổng kiểm tra, trình build tĩnh và trình chạy CLI theo phương thức lập trình:

| Điểm vào | Các export chính |
| --- | --- |
| `@omnitron-dev/lumen` | `defineLumenConfig`, `withLumenProject`, `resolveConfigFile`, `expandEnvVariables`, `buildStaticSite`, `buildHtmlPage`, `renderDocumentHtml`, `extractCriticalEmotionCss`, `carryPreviousBuildForward`, `computeContentHash`, `computeSriHash`, `escapeHtml`, `extractAstPlainText`, `extractFirstParagraphSummary`, `isAccessAllowedForRoles`, `isDocumentAllowed`, `AssetManifestSchema`, `AssetManifestEntrySchema`, `LumenThemeConfigSchema`, `LumenPdfConfigSchema`, `LumenLocalesConfigSchema`, `LumenSidebarItemSchema`, `BASE_LUMEN_THEME_CSS`, `CorpusGraph`, `projectCorpus`, `projectCorpusDocument`, `defineCorpusGate`, `runCorpusGates`, `linksGate`, `anchorsGate`, `codeExamplesGate`, `codeDefaultsGate`, `mathKernelGate`, `undocumentedExportsGate`, `generateLlmsTxt`, `generateLlmsFullTxt`, `generateRouteMirrors`, `buildSearchIndex`, `generateSearchIndex`, `tokenizeMultilingual`, `generateAssetManifest`, `runLumenMcpServer` |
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

### Ấn phẩm toán học và các phương án chứng minh thay thế {#mathematical-publications}

`CorpusGraph` có thể theo dõi các mệnh đề toán học đã xuất bản (`CorpusMathClaim`,
`CorpusMathProof`, `CorpusMathPublication`, `CorpusMathOccurrence`,
`CorpusMathSupport`) xuyên suốt các ấn bản và ngôn ngữ, đồng thời tính toán lại phần chứng minh hỗ trợ bất cứ khi nào
một tài liệu nguồn bị thay thế hoặc gỡ bỏ:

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

Hãy truy vấn `projectCorpus(graph, { roles })` trước khi kiểm tra `getMathSupport` đối với
nhóm đối tượng bị hạn chế để các nguồn bị loại trừ không thể cung cấp chứng minh hỗ trợ; sử dụng
`resolveMathRef(anchor, docId)` khi nhiều ấn bản dùng chung cùng một anchor.

## Các giới hạn hiện tại {#current-boundaries}

CLI hiện đã hỗ trợ tạo trang tĩnh, kiểm tra kho tài liệu, xuất bản công khai, MCP cục bộ, xuất PDF và các kiểu định danh được sinh tự động. Các dịch vụ phong phú hơn là những phần tích hợp riêng biệt: Titan-Lumen phải được cấu hình bên trong ứng dụng, và một thành phần trình soạn thảo tự nó không tạo ra dịch vụ lưu trữ bền vững.

Siêu dữ liệu ngôn ngữ, kiểm tra độ lỗi thời của bản dịch và lập chỉ mục Pagefind theo từng ngôn ngữ được tích hợp sẵn (bao gồm chỉ mục tiêu đề theo từng ngôn ngữ và bảng phân đoạn tiếng Nhật đã xác minh khi có bộ phân đoạn tiếng Nhật ICU), trong khi quy trình biên soạn bản dịch, giao diện bộ chuyển đổi ngôn ngữ và quản lý phiên bản tài liệu vẫn là phần tích hợp ở cấp trang web. Hãy xác thực việc truy xuất đa ngôn ngữ một cách tường minh. Tương tự, một khối mã (code fence) không phải là một chương trình đã được kiểm thử: `codeExamplesGate` kiểm tra các ví dụ cấp cao nhất bị rỗng, trong khi Twoslash chỉ phân tích các khối mã được đánh dấu rõ ràng. Xem [ranh giới kiểm chứng](./architecture.md#what-checks-prove).

## Xem thêm {#continue}

- [Kiến trúc và kiểm chứng](./architecture.md)
- [Lựa chọn triển khai và trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trưng bày hoạt động thực tế](./showcase.md)
- [Tài liệu tham khảo biên soạn](./authoring.md)
- [Quy trình build của trang này](./this-site.md)
- [Danh sách export công khai chính xác của gói](../reference/api-index.mdx)
