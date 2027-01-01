---
id: "vi/lumen/authoring"
slug: "/vi/docs/lumen/authoring"
title: "Soạn thảo tài liệu với Lumen"
description: "Viết trang Lumen với liên kết, tab, ví dụ có thể chạy trực tiếp, công thức toán học và sơ đồ."
locale: "vi"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Soạn thảo tài liệu với Lumen {#authoring-with-lumen}

Hãy giữ cho tài liệu vẫn hữu ích dưới dạng HTML tĩnh. Chỉ thêm island ở những nơi tính tương tác giúp người đọc kiểm tra kết quả.

## Route và tiêu đề ổn định {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Dấu gạch chéo ở đầu biến `slug` thành một route tuyệt đối trên trang. Slug tương đối được phân giải dựa trên thư mục chứa tài liệu. Tệp `index.md` sử dụng route của thư mục cha. `id` đặt tên cho tài liệu trong corpus và sidebar; nó tách biệt với route công khai.

Hãy dùng ID tiêu đề tường minh khi các trang khác hoặc người đọc bên ngoài phụ thuộc vào liên kết đó. Các tiêu đề tự động trùng lặp sẽ được gắn hậu tố số duy nhất. Các ID tường minh bị trùng sẽ gây lỗi.

### Schema frontmatter và phép chiếu quyền truy cập {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, với giới hạn cứng
`MAX_DOCUMENT_BYTES` = `10 MiB` và `MAX_FRONTMATTER_BYTES` = `64 KiB`)
kiểm tra tính hợp lệ của `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` và `custom_edit_url` (với `.passthrough()`,
cho phép các khóa bổ sung như `locale` đi qua tới corpus loader).

Phép chiếu quyền truy cập sử dụng `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) và `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), áp dụng cơ chế
fail-closed với lỗi `FRONTMATTER_INVALID_ACCESS` khi gặp giá trị không được nhận diện.
Bạn cũng có thể giới hạn từng tiêu đề hoặc khối nội dung riêng lẻ bằng thuộc tính
`access` / `data-access` — việc giới hạn một tiêu đề sẽ loại bỏ toàn bộ phần đó và
các mục con lồng bên trong trước khi xuất sang HTML, dữ liệu tìm kiếm hoặc Markdown.

## Một nguồn, nhiều đối tượng đọc {#one-source-multiple-readers}

Lumen hỗ trợ sáu loại hộp chú thích tích hợp sẵn (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) bằng cú pháp `:::<kind>{title="..."}`:

:::note{title="Giữ rõ các ràng buộc"}
Nêu rõ quyền sở hữu trạng thái, điều kiện tiên quyết, hành vi khi lỗi và bước dọn dẹp ngay bên cạnh ví dụ. Kết quả tìm kiếm và bản xuất cho agent đều nhìn thấy cùng một cây tài liệu công khai.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Mở **Diagram source** bên dưới hình vẽ để xem mã đầu vào Mermaid. Đây chính là dữ liệu đầu vào mà trình duyệt kết xuất.

Sơ đồ Mermaid sử dụng engine thực tế trên trình duyệt, bao gồm cả các bố cục ELK.
HTML tĩnh vẫn giữ nguyên mã nguồn sơ đồ ở dạng đọc được. Phía client đăng ký
`MermaidDiagram` và tải engine khi island xuất hiện trong vùng nhìn thấy; sơ đồ
không hợp lệ sẽ hiển thị thông báo lỗi và giữ lại mã nguồn. Hàm trợ giúp dùng chung
có sẵn tại `@omnitron-dev/lumen-ast/diagrams`. Nó yêu cầu DOM của trình duyệt để
kết xuất SVG; các bản xuất PDF và Markdown hiện giữ lại mã nguồn sơ đồ. Hãy đặt
nhãn có dấu câu trong dấu ngoặc kép, ví dụ `A["Infrastructure (Docker / bare-metal)"]`.
Mã thoát trong Mermaid dùng `#quot;` hoặc `#40;`, không có tiền tố `&` của HTML.
Trên màn hình hẹp, hãy cuộn ngang sơ đồ hoặc mở rộng phần mã nguồn của nó.

## Cây thư mục {#file-trees}

Sử dụng khối cây thư mục tích hợp sẵn để trình bày cấu trúc thư mục. Đặt tên tệp
trong inline code và mô tả bằng Markdown thông thường. Từ phiên bản Lumen 0.4.8,
các thư mục có mục con sử dụng điều khiển đóng/mở gốc hỗ trợ bàn phím và mặc định ở trạng thái mở rộng.

:::filetree{title="my-service/"}
- `src/` — mã nguồn ứng dụng
  - `main.ts` — điểm khởi chạy
  - `modules/`
    - `users.module.ts` — module tính năng
- `package.json` — các dependency và lệnh
:::

Sao chép đoạn Markdown sau để tái tạo cây thư mục:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Khối này được kết xuất thành HTML tĩnh. Các danh sách lồng nhau, tên tệp và chú thích
vẫn đọc được trong tìm kiếm, bản xuất Markdown và PDF; các tệp không bị giả làm liên kết.
Đây là một directive trong quá trình build của Lumen. Prism ResearchEditor bảo toàn nó
dưới dạng mã nguồn mờ; trình đọc ResearchDocument độc lập sẽ báo là directive không xác định
thay vì kết xuất cây thư mục.

## Các React island chọn lọc {#selective-react-islands}

Một widget PDX khai báo các prop dạng literal. Điểm vào phía client của trang sẽ đăng ký React component tương ứng với `LumenShell`; portal runtime dùng chung sẽ kích hoạt nó tại trigger đã khai báo.

```jsx
<ApiExplorer hydrate="load" />
```

[Trình khám phá API](../reference/api-index.mdx) của trang này là một island đang hoạt động, được hỗ trợ bởi danh mục export công khai được tạo tự động. Phần còn lại của tài liệu vẫn được kết xuất phía máy chủ và có thể đọc bình thường mà không cần JavaScript.

Các trigger kích hoạt được hỗ trợ gồm `load`, `idle`, `visible`, `interaction` và
các trigger sự kiện DOM tùy chỉnh (`on<event>`, ví dụ `onopen-inspector`, được hỗ trợ bởi
`setupEventTrigger`).
Các prop đi qua một ranh giới JSON nghiêm ngặt dùng chung giữa SSR và trình duyệt thông qua
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, tối đa
`64` cấp lồng nhau). Các giá trị không được hỗ trợ, tham chiếu vòng và prop vượt quá kích thước
sẽ báo lỗi tường minh; chúng không bị âm thầm chuyển đổi sang giá trị khác. Các biểu thức tùy ý
trong tài liệu không phải là mã ứng dụng. Hãy import và đăng ký các component ứng dụng trong điểm vào phía client đáng tin cậy.

## Mã nguồn component {#component-source}

Sử dụng `ComponentExample` từ `@omnitron-dev/lumen-ui/blocks` để đặt bản xem trước React đáng tin cậy ngay cạnh chính module hiện thực hóa nó:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Yêu cầu phiên bản"}
`ComponentExample`, khung đóng/mở Source gốc và nút điều khiển Reset có từ Lumen 0.4.8. Tính năng cô lập lỗi xem trước, tô sáng cú pháp tăng tiến và điểm vào `@omnitron-dev/lumen-ast/highlight` yêu cầu Lumen 0.4.9 trở lên.
:::

Source sử dụng phần tử đóng/mở gốc và vẫn đọc được trước khi hydrate. Reset sẽ gắn lại bản xem trước trong khi vẫn giữ phần mã nguồn mở; lỗi kết xuất phía client được giữ bên trong khung xem trước để Source và Reset vẫn khả dụng. Nút sao chép bảo toàn nguyên văn văn bản, chú thích và ký tự xuống dòng. [Danh mục Prism](../frontend/prism/components.md) sử dụng cùng khung này.

`CodeBlock` bổ sung màu cú pháp cho chế độ sáng và tối khi phần mã nguồn xuất hiện trong vùng nhìn thấy. Nó sử dụng điểm vào an toàn cho trình duyệt `@omnitron-dev/lumen-ast/highlight`, nơi export `highlightCode(code, language?, { signal? })` cùng các kiểu token literal và tải ngữ pháp ngôn ngữ được yêu cầu theo nhu cầu. Việc truyền một `AbortSignal` giúp chia sẻ lượt tải ngữ pháp giữa các bên gọi đồng thời bỏ qua bước tách token khi việc điều hướng hoặc thay đổi prop thay thế khối hiện tại (`CodeBlock` tự động truyền một signal theo phạm vi effect). Trình biên dịch TypeScript và Twoslash nằm ngoài bundle phía client. Các ngôn ngữ không xác định được giữ ở dạng văn bản thuần; nếu tải ngữ pháp thất bại, một trạng thái thông báo sẽ hiển thị bên cạnh toàn bộ mã nguồn.

Từ phiên bản 0.4.12, màu sắc cú pháp không còn phụ thuộc vào mức tải của máy. Quá trình tách token sử dụng ngân sách đầu vào tất định: tối đa 2.500 dòng (400 dòng đầu tiên đối với các khối lớn hơn), 2.048 ký tự mỗi dòng và tổng cộng 131.072 ký tự. Nó dừng lại trước dòng đầu tiên vượt quá ngân sách và giữ dòng đó cùng toàn bộ mã nguồn phía sau thành một node văn bản thuần duy nhất, bảo toàn chính xác các đơn vị mã UTF-16 và ký tự xuống dòng `\n`/`\r\n`/`\r`. Thao tác sao chép luôn giữ lại đầy đủ mã nguồn gốc và ký tự xuống dòng. Bộ điều khiển nút sao chép của `LumenShell` (`DocumentCode`) theo dõi quyền sở hữu phần tử chứa một cách tăng tiến trong một `WeakMap` (các thao tác xóa DOM không liên quan sẽ không quét lại các khối mã), ẩn nút sao chép bên trong vùng `contenteditable="true"` rồi khôi phục khi chế độ chỉnh sửa kết thúc, và cập nhật mục tiêu sao chép gọn gàng khi một thẻ `<pre>` bị thay thế hoặc di chuyển vào `.lumen-doc`.

Các khối mã cũng hỗ trợ chú thích dòng đặc biệt (`parseCodeDirectives` trong
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (phần thêm trong diff),
`[!code --]` (phần xóa trong diff) và `[!code focus]` trong các chú thích `//`, `#`, hoặc `/* */`.

## Kiểm tra kiểu suy diễn {#inspect-inferred-types}

Một khối mã `typescript twoslash` yêu cầu phân tích từ chính TypeScript language service thực tế. Dấu mũ trỏ tới ký hiệu ở dòng ngay phía trên:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Chú thích phía trên được tạo trong quá trình build trang web này. Đây không phải là nhãn kiểu được viết tay. Quá trình phân tích sử dụng các thư viện chuẩn đóng gói sẵn của trình biên dịch trong một tệp ảo độc lập; nó không thực thi mã hay import các workspace dependency của trang web này.

## Tài liệu toán học {#mathematical-documents}

Toán học nội dòng như $E = mc^2$ và các phương trình hiển thị riêng dòng sử dụng KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Điểm vào phía client của trang này import `@omnitron-dev/prism/components/research/styles.css`, nhờ đó Vite xuất bản stylesheet toán học dùng chung và các phông chữ của nó cùng với các tài nguyên cục bộ khác. Không cần CDN phông chữ.

### Môi trường toán học hình thức và tham chiếu chéo thông minh {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` hỗ trợ mười loại môi trường toán học hình thức
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) với các
thuộc tính `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` và `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` và `QED_SYMBOL` điều khiển việc đánh số tự động và liên kết chứng minh
xuyên suốt các tài liệu.

Các **tham chiếu chéo thông minh** nội dòng (`@<domain>:<target>`, chẳng hạn như
`@thm:spectral-decomp` hoặc `@api:CorpusGraph#resolveAnchor`) được phân tích cú pháp bởi
`parseSmartRef` và `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) rồi được phân giải
dựa trên đồ thị corpus.

Đối với một bài báo, hãy đặt `pdf.paperSections` thành các ID tài liệu hoặc đường dẫn nguồn bạn muốn, sau đó chạy:

```bash
lumen pdf --outDir papers
```

Lệnh này ghi ra một tệp PDF cho mỗi tài liệu công khai được chọn bằng trình biên dịch Typst ngoại tuyến (`compileTypst(ast, options)` từ `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` cấu hình `paperSize` (mặc định `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` tùy chỉnh (tối đa `16` tệp / `32 MiB`), `timeoutMs` (mặc định `30_000`, tối đa `120_000`) và `signal`. Các phông chữ ngoại tuyến đi kèm gồm `NewCM10-*`, `NewCMMath-Regular.otf` và `DejaVuSansMono.ttf`; các giới hạn cứng đặt mức trần cho mã nguồn Typst ở `2 MiB`, tệp PDF xuất ra ở `64 MiB`, từng phương trình riêng lẻ ở `32 KiB` và mức độ đồng thời ở `4` worker. Thư mục đầu ra là bắt buộc; tập chọn công khai rỗng hoặc một mục `pdf.paperSections` không xác định sẽ báo lỗi trước khi biên dịch. ID tài liệu quyết định tên tệp PDF bên trong thư mục đó; đường dẫn tuyệt đối và traversal đường dẫn bị từ chối. Các lệnh toán học không được hỗ trợ sẽ báo lỗi tường minh. `katexMacros` của HTML không định nghĩa macro cho PDF; các khối sơ đồ giữ lại mã nguồn của chúng trong đầu ra PDF.

Sử dụng `lumen types --outDir generated` để xuất các TypeScript union gồm ID tài liệu công khai, route và ID đối tượng toán học. Một corpus chủ đích để trống sẽ tạo ra các union `never`. Cả hai lệnh xuất đều từ chối lỗi phân tích cú pháp và thay thế toàn bộ kết quả tạo trước đó thông qua trình xuất bản đã xác minh của Lumen. Nếu biên dịch thất bại, đầu ra trước đó được giữ nguyên. Hãy dùng một thư mục riêng biệt cho mỗi lần xuất, tách biệt với đầu ra của trang tĩnh cũng như các thư mục cha hoặc thư mục con của nó.

Thư mục nguồn đã cấu hình (mặc định là `docs`) phải tồn tại. Thư mục này có thể rỗng, kể cả với trang chỉ có nội dung trong `pagesDir`; một thư mục pages được cấu hình tường minh cũng phải tồn tại. Việc thiếu thư mục sẽ bị coi là lỗi, không phải là một corpus rỗng.

## Chạy một ví dụ cô lập {#run-an-isolated-example}

Đoạn mã JavaScript này chạy bên trong một browser worker chuyên biệt với runtime
QuickJS không cấp quyền năng. Nó không có quyền truy cập mạng, DOM, hệ thống tệp
hay thông tin xác thực của máy chủ. Việc chỉnh sửa đoạn mã chỉ thay đổi ví dụ cục bộ
này; nó không gọi bất kỳ dịch vụ Omnitron nào.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Trình chỉnh sửa phía trên bắt đầu với giá trị `code` dạng literal từ widget PDX này:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Chạy biểu thức ban đầu để tạo ra `[2, 4, 6]`. Thay đổi hệ số nhân rồi chạy lại. Đặt lại biểu thức bằng cách tải lại trang. Lỗi quá thời gian hoặc biểu thức không hợp lệ sẽ hiển thị trong vùng kết quả; lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới.

Các ứng dụng nhúng playground tương tác riêng có thể sử dụng `NetronPlayground`
và `executeSandboxedCode` từ `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Đọc nội dung có chiều rộng lớn {#reading-wide-content}

Mã nguồn, bảng biểu, sơ đồ và danh sách ký hiệu API đều giữ cơ chế cuộn gốc riêng của chúng.
Thanh cuộn bên trong luôn mảnh và chỉ hiện ra khi di chuột hoặc khi nhận tiêu điểm bàn phím mà không
làm thay đổi bố cục. Chế độ cảm ứng và tương phản cao vẫn giữ nguyên khả năng hiển thị mặc định của hệ thống.
Dùng phím Tab để di chuyển tới khối mã, bảng hoặc sơ đồ, sau đó dùng các phím mũi tên để cuộn; cây
thư mục sử dụng các nút đóng/mở sẵn có. HTML tĩnh vẫn hoạt động bình thường
ngay cả khi không có JavaScript phía client.

Trong bảng Markdown, dòng dấu gạch ngang đánh dấu các tiêu đề cột. Thêm dấu hai chấm ở cuối để căn phải cho cột số, hoặc ở cả hai đầu để căn giữa. Tài liệu hướng dẫn này áp dụng bản sửa lỗi trình kết xuất của Lumen giúp bảo toàn các tùy chọn căn lề đó trong HTML và PDF. Bản sao Markdown của nó cũng giữ nguyên cách căn lề gốc. Bạn có thể kiểm tra bảng này trong [danh sách gói](../reference/packages.md).

## Kiểm tra kết quả {#verify-the-result}

Chạy `lumen check` trong khi soạn thảo, sau đó biên dịch và kiểm tra kết quả thực tế. Việc trình phân tích cú pháp chấp nhận một widget không chứng minh được rằng thành phần đã đăng ký của nó đã được nạp; hãy kiểm thử trực tiếp trong bản xem trước môi trường production. Kiểm tra tiêu điểm bàn phím, các khung nhìn hẹp và cả hai giao diện màu.

## Các điểm đầu vào lập trình cho AST và UI {#programmatic-ast-and-ui}

Các công cụ build tùy chỉnh, trình soạn thảo và các island tương tác có thể sử dụng trực tiếp
trình biên dịch AST và các thành phần UI nền tảng bên dưới mà không cần gọi CLI thông qua shell:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` ánh xạ các khoảng UTF-16 nửa mở
bắt đầu từ 0 (`LumenTextRange`) theo cả hai chiều (`'text'` →
`'source'` hoặc `'source'` → `'text'`), chỉ cho phép chuẩn hóa ký tự xuống dòng CRLF/CR → LF
và trả về `{ kind: 'unavailable', reason }` bất cứ khi nào thiếu vị trí,
văn bản đã bị biến đổi, giới hạn không hợp lệ hoặc một ranh giới tách đôi
cặp CRLF/surrogate.

| Điểm đầu vào | Thành phần export chính |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, và các hàm kiểm tra kiểu AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (giữ vùng chọn bằng bàn phím và `aria-activedescendant` nằm gọn trong các hàng hiển thị khi cuộn), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Xem thêm {#see-also}

- [Kiến trúc và ranh giới kiểm chứng](./architecture.md)
- [Bản trình diễn hoạt động](./showcase.md)
- [Các trường hợp sử dụng](./use-cases.md)
- [Quy trình build trang này](./this-site.md)
