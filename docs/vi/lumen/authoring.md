---
id: "vi/lumen/authoring"
slug: "/vi/docs/lumen/authoring"
title: "Biên soạn tài liệu với Lumen"
description: "Viết một trang Lumen với liên kết, tab, ví dụ có thể chạy, công thức toán học và sơ đồ."
locale: "vi"
canonicalId: "lumen/authoring"
canonicalSha256: "a65c2904cca05484"
---

# Biên soạn tài liệu với Lumen {#authoring-with-lumen}

Hãy giữ cho tài liệu vẫn hữu ích dưới dạng HTML tĩnh. Chỉ thêm island ở những nơi tính tương tác giúp người đọc kiểm tra kết quả.

## Đường dẫn và tiêu đề ổn định {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Dấu gạch chéo ở đầu biến `slug` thành một đường dẫn tuyệt đối của trang web. Một slug tương đối được phân giải từ thư mục chứa tài liệu. Tệp `index.md` sử dụng đường dẫn cha của nó. `id` đặt tên cho tài liệu trong tập tài liệu và thanh bên; trường này tách biệt với đường dẫn công khai.

Hãy sử dụng ID tiêu đề tường minh khi các trang khác hoặc người đọc bên ngoài phụ thuộc vào một liên kết. Các tiêu đề tự động lặp lại sẽ nhận hậu tố số duy nhất. Các ID tường minh bị trùng lặp sẽ bị coi là lỗi.

### Lược đồ frontmatter và phép chiếu quyền truy cập {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, với giới hạn cứng
`MAX_DOCUMENT_BYTES` = `10 MiB` và `MAX_FRONTMATTER_BYTES` = `64 KiB`)
xác thực `id`, `title`, `titleTemplate` (`false` để loại một trang khỏi
`titleTemplate` của trang web), `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, và `custom_edit_url` (với `.passthrough()`,
giúp các khóa bổ sung như `locale` đi qua được tới trình nạp tập tài liệu).
`toHtmlSsr` và `toHtmlTree` chỉ phát sinh `data-status` / `properties.dataStatus` trên
`<article class="lumen-doc">` **khi** một giá trị `status` không rỗng được khai báo trong
frontmatter (bỏ qua thuộc tính này trong trường hợp ngược lại; hãy khai báo `status: draft` và
nhắm mục tiêu tới `article[data-status="draft"]` để tạo kiểu cho bản nháp). Khi một trang bỏ qua
`title` trong frontmatter, Lumen suy ra tiêu đề công khai của trang từ tiêu đề
**hiển thị** đầu tiên sau phép chiếu quyền truy cập (dự phòng về ID tài liệu để các tiêu đề
bị hạn chế không bao giờ bị rò rỉ).

Phép chiếu quyền truy cập sử dụng `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) và `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), áp dụng cơ chế fail-closed
với lỗi `FRONTMATTER_INVALID_ACCESS` đối với các giá trị không được nhận diện. Bạn cũng có thể
hạn chế từng tiêu đề hoặc khối riêng lẻ bằng thuộc tính `access` / `data-access` —
việc hạn chế một tiêu đề sẽ loại bỏ toàn bộ phần đó cùng các tiểu mục lồng nhau trước khi
xuất HTML, lập chỉ mục tìm kiếm hoặc xuất Markdown.

## Một nguồn, nhiều trình đọc {#one-source-multiple-readers}

Lumen hỗ trợ sáu loại khối chú thích tích hợp sẵn (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) bằng cú pháp `:::<kind>{title="..."}`:

:::note{title="Giữ hợp đồng luôn hiển thị rõ"}
Hãy đặt quyền sở hữu trạng thái, các điều kiện tiên quyết, hành vi khi thất bại và quy trình dọn dẹp ngay cạnh ví dụ. Công cụ tìm kiếm và trình xuất cho tác nhân đều nhìn thấy cùng một cây tài liệu công khai.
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

Mở **Nguồn sơ đồ** bên dưới hình vẽ để xem đầu vào Mermaid của nó. Đây chính là đầu vào mà trình duyệt kết xuất.

Các sơ đồ Mermaid sử dụng công cụ trình duyệt thực thụ, bao gồm cả bố cục ELK của nó. HTML
tĩnh vẫn giữ lại nguồn sơ đồ có thể đọc được. Phía client đăng ký `MermaidDiagram` và
tải công cụ này khi island xuất hiện trong vùng nhìn thấy; các sơ đồ không hợp lệ sẽ hiển thị lỗi
và giữ nguyên mã nguồn của chúng. Trình trợ giúp dùng chung có sẵn từ
`@omnitron-dev/lumen-ast/diagrams`. Nó yêu cầu DOM của trình duyệt để kết xuất SVG;
các bản xuất PDF và Markdown hiện tại vẫn giữ nguyên nguồn sơ đồ. Hãy đặt các nhãn có dấu câu trong dấu ngoặc kép, ví dụ `A["Infrastructure (Docker / bare-metal)"]`. Mã thoát của Mermaid sử dụng `#quot;` hoặc `#40;`, không có tiền tố `&` của HTML. Trên màn hình hẹp, hãy cuộn sơ đồ theo chiều ngang hoặc mở rộng mã nguồn của nó.

## Cây thư mục {#file-trees}

Sử dụng khối cây thư mục tích hợp sẵn cho cấu trúc thư mục. Giữ tên tệp trong mã nội dòng
và phần mô tả bằng Markdown thông thường. Từ Lumen 0.4.8, các thư mục có thư mục con hoặc tệp con
sử dụng điều khiển đóng/mở gốc hỗ trợ truy cập bằng bàn phím và mặc định ở trạng thái mở rộng.

:::filetree{title="my-service/"}
- `src/` — mã nguồn ứng dụng
  - `main.ts` — điểm vào
  - `modules/`
    - `users.module.ts` — module tính năng
- `package.json` — các gói phụ thuộc và lệnh
:::

Sao chép đoạn Markdown này để tái tạo cây thư mục:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Khối này kết xuất dưới dạng HTML tĩnh. Các danh sách lồng nhau, tên tệp và chú thích vẫn
đọc được trong kết quả tìm kiếm, bản xuất Markdown và PDF; các tệp không phải là liên kết giả.
Đây là một chỉ thị dựng của Lumen. Prism ResearchEditor bảo toàn nó như mã nguồn
không trong suốt; trình đọc ResearchDocument độc lập sẽ báo là chỉ thị không xác định
thay vì kết xuất cây thư mục.

## Các React island có chọn lọc {#selective-react-islands}

Một widget PDX khai báo các prop dạng literal. Điểm vào phía client của trang web đăng ký thành phần React của nó với `LumenShell`; runtime cổng thông tin dùng chung sẽ kích hoạt nó tại trình kích hoạt đã khai báo.

```jsx
<ApiExplorer hydrate="load" />
```

[Trình khám phá API](../reference/api-index.mdx) của trang web này là một island đang hoạt động được hỗ trợ bởi danh mục xuất công khai được tạo tự động. Phần còn lại của tài liệu vẫn được kết xuất phía máy chủ và có thể đọc được mà không cần JavaScript.

Các trình kích hoạt hỗ trợ kích hoạt gồm `load`, `idle`, `visible`, `interaction`, và
các trình kích hoạt sự kiện DOM tùy chỉnh (`on<event>`, ví dụ `onopen-inspector`, được hỗ trợ bởi
`setupEventTrigger`).
Các prop đi qua một ranh giới JSON nghiêm ngặt được chia sẻ giữa SSR và trình duyệt thông qua
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, tối đa
`64` cấp lồng nhau). Các giá trị không được hỗ trợ, tham chiếu vòng và prop quá kích thước
sẽ báo lỗi tường minh; chúng không bị chuyển đổi âm thầm sang giá trị khác. Các biểu thức tài liệu tùy ý không phải là mã ứng dụng. Hãy nhập và đăng ký các thành phần ứng dụng trong điểm vào client đáng tin cậy.

## Mã nguồn thành phần {#component-source}

Sử dụng `ComponentExample` từ `@omnitron-dev/lumen-ui/blocks` để giữ một bản xem trước React đáng tin cậy ngay bên cạnh chính module triển khai nó:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Yêu cầu phiên bản"}
`ComponentExample`, phần đóng/mở Source gốc và nút điều khiển Reset có sẵn từ Lumen 0.4.8. Tính năng cô lập lỗi xem trước, tô sáng cú pháp tăng dần và điểm vào `@omnitron-dev/lumen-ast/highlight` yêu cầu Lumen 0.4.9 trở lên.
:::

Phần Source sử dụng điều khiển đóng/mở gốc và vẫn đọc được trước khi hydrate. Nút Reset gắn lại bản xem trước trong khi vẫn giữ phần mã nguồn mở; lỗi kết xuất phía client nằm gọn trong vùng xem trước để Source và Reset vẫn khả dụng. Nút sao chép bảo toàn nguyên văn văn bản, chú thích và ký tự xuống dòng gốc. [Danh mục Prism](../frontend/prism/components.md) cũng sử dụng cùng khung này.

`CodeBlock` bổ sung màu sắc cú pháp sáng và tối khi mã nguồn của nó xuất hiện trong vùng nhìn thấy. Nó sử dụng điểm vào an toàn cho trình duyệt `@omnitron-dev/lumen-ast/highlight`, nơi xuất `highlightCode(code, language?, { signal? })` cùng các kiểu token literal và tải ngữ pháp ngôn ngữ được yêu cầu theo nhu cầu. Việc truyền `AbortSignal` giúp chia sẻ lượt tải ngữ pháp giữa các bên gọi đồng thời bỏ qua bước tách token khi việc điều hướng hoặc thay đổi prop làm khối mã bị thay thế (`CodeBlock` tự động truyền một signal gắn với phạm vi effect). Trình biên dịch TypeScript và Twoslash nằm ngoài gói bundle phía client. Các ngôn ngữ không xác định vẫn giữ dạng văn bản thuần; nếu tải ngữ pháp thất bại, một trạng thái lỗi sẽ hiển thị bên cạnh toàn bộ mã nguồn.

Từ phiên bản 0.4.12, màu sắc cú pháp không còn phụ thuộc vào tải của máy. Quá trình tách token sử dụng ngân sách đầu vào tất định: tối đa 2.500 dòng (400 dòng đầu tiên đối với các khối lớn hơn), 2.048 ký tự mỗi dòng và tổng cộng 131.072 ký tự. Nó dừng lại trước dòng đầu tiên vượt quá ngân sách và giữ dòng đó cùng toàn bộ mã nguồn phía sau thành một nút văn bản thuần duy nhất, bảo toàn chính xác các đơn vị mã UTF-16 và ký tự kết thúc dòng `\n`/`\r\n`/`\r`. Thao tác sao chép luôn giữ nguyên toàn bộ mã nguồn gốc và ký tự kết thúc dòng. Bộ điều khiển nút sao chép của `LumenShell` (`DocumentCode`) theo dõi quyền sở hữu host một cách gia tăng trong một `WeakMap` (các thao tác xóa DOM không liên quan sẽ không quét lại các khối mã), ẩn các nút sao chép bên trong vùng `contenteditable="true"` và khôi phục chúng khi chế độ chỉnh sửa kết thúc, đồng thời cập nhật mục tiêu sao chép gọn gàng khi một thẻ `<pre>` bị thay thế hoặc di chuyển vào trong `.lumen-doc`.

Các khối mã cũng hỗ trợ các chú thích dòng ma thuật (`parseCodeDirectives` trong
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (diff đã thêm),
`[!code --]` (diff đã xóa), và `[!code focus]` trong các chú thích `//`, `#`, hoặc `/* */`.

## Kiểm tra các kiểu được suy luận {#inspect-inferred-types}

Một khối mã `typescript twoslash` yêu cầu phân tích từ dịch vụ ngôn ngữ TypeScript thực tế. Dấu mũ (`^?`) trỏ tới ký hiệu ở dòng ngay phía trên:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Chú thích phía trên được tạo ra trong quá trình dựng trang web này. Đây không phải là nhãn kiểu được viết tay. Quá trình phân tích sử dụng các thư viện chuẩn đóng gói sẵn của trình biên dịch trong một tệp ảo độc lập; nó không thực thi mã hay nhập các gói phụ thuộc không gian làm việc của trang web này.

## Tài liệu toán học {#mathematical-documents}

Các công thức toán học nội dòng như $E = mc^2$ và các phương trình hiển thị riêng khối sử dụng KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Điểm vào phía client của trang web này nhập `@omnitron-dev/prism/components/research/styles.css`, nhờ đó Vite xuất bản bảng định kiểu toán học dùng chung và phông chữ của nó cùng với các tài nguyên cục bộ khác. Không cần CDN phông chữ.

### Môi trường toán học hình thức và tham chiếu chéo thông minh {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` hỗ trợ mười loại môi trường toán học hình thức
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) với các
thuộc tính `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` và `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` và `QED_SYMBOL` điều phối việc đánh số tự động và liên kết
chứng minh xuyên suốt các tài liệu.

Các **tham chiếu chéo thông minh** nội dòng (`@<domain>:<target>`, chẳng hạn như
`@thm:spectral-decomp` hoặc `@api:CorpusGraph#resolveAnchor`) được phân tích cú pháp bởi
`parseSmartRef` và `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) và được phân giải
dựa trên đồ thị tập tài liệu.

Đối với bài báo khoa học, hãy đặt `pdf.paperSections` thành các ID tài liệu hoặc đường dẫn nguồn mà bạn muốn, sau đó chạy:

```bash
lumen pdf --outDir papers
```

Lệnh này ghi một tệp PDF cho mỗi tài liệu công khai được chọn bằng trình biên dịch Typst ngoại tuyến (`compileTypst(ast, options)` từ `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` cấu hình `paperSize` (mặc định `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` tùy chỉnh (tối đa `16` tệp / `32 MiB`), `timeoutMs` (mặc định `30_000`, tối đa `120_000`) và `signal`. Các phông chữ ngoại tuyến đi kèm là `NewCM10-*`, `NewCMMath-Regular.otf` và `DejaVuSansMono.ttf`; giới hạn cứng quy định mã nguồn Typst tối đa `2 MiB`, tệp PDF xuất ra tối đa `64 MiB`, từng phương trình riêng lẻ tối đa `32 KiB` và mức độ đồng thời tối đa `4` worker. Thư mục đầu ra là bắt buộc; danh sách chọn công khai rỗng hoặc một mục `pdf.paperSections` không xác định sẽ gây lỗi trước khi biên dịch. ID tài liệu quyết định tên tệp PDF trong thư mục đó; đường dẫn tuyệt đối và kỹ thuật duyệt thư mục (traversal) bị từ chối. Các lệnh toán học không được hỗ trợ sẽ báo lỗi tường minh. `katexMacros` của HTML không định nghĩa macro cho PDF; các khối sơ đồ vẫn giữ nguyên mã nguồn trong đầu ra PDF.

Sử dụng `lumen types --outDir generated` để xuất các kiểu union TypeScript gồm các ID tài liệu công khai, đường dẫn và ID đối tượng toán học. Một tập tài liệu cố ý để trống sẽ tạo ra các kiểu union `never`. Cả hai lệnh xuất đều từ chối lỗi phân tích cú pháp và thay thế toàn bộ thế hệ trước đó thông qua trình xuất bản đã xác minh của Lumen. Quá trình biên dịch thất bại sẽ giữ nguyên đầu ra trước đó. Hãy sử dụng một thư mục riêng cho mỗi lần xuất, tách biệt với đầu ra của trang web tĩnh cũng như các thư mục cha hoặc thư mục con của nó.

Thư mục nguồn được cấu hình (mặc định là `docs`) bắt buộc phải tồn tại. Thư mục này có thể trống, bao gồm cả trường hợp trang web chỉ có nội dung trong `pagesDir`; thư mục trang được cấu hình tường minh cũng phải tồn tại. Thư mục bị thiếu là một lỗi, không phải là một tập tài liệu trống.

## Chạy một ví dụ cô lập {#run-an-isolated-example}

Đoạn mã JavaScript này chạy bên trong một browser worker chuyên biệt với runtime QuickJS không cấp quyền (capability-free). Nó không có quyền truy cập mạng, DOM, hệ thống tệp hoặc thông tin xác thực của máy chủ. Việc chỉnh sửa đoạn mã chỉ thay đổi ví dụ cục bộ này; nó không gọi đến bất kỳ dịch vụ Omnitron nào.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Trình soạn thảo phía trên khởi tạo với giá trị `code` nguyên bản từ widget PDX này:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Chạy biểu thức ban đầu để tạo ra `[2, 4, 6]`. Thay đổi hệ số nhân và chạy lại. Đặt lại biểu thức bằng cách tải lại trang. Lỗi hết thời gian chờ (timeout) hoặc biểu thức không hợp lệ sẽ hiển thị trong vùng kết quả; lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới.

Các ứng dụng nhúng playground tương tác riêng có thể sử dụng `NetronPlayground`
và `executeSandboxedCode` từ `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Đọc nội dung có chiều rộng lớn {#reading-wide-content}

Mã nguồn, bảng, sơ đồ và danh sách ký hiệu API giữ nguyên cơ chế cuộn gốc của riêng chúng.
Thanh cuộn bên trong luôn mảnh và chỉ hiển thị khi di chuột qua hoặc khi có tiêu điểm bàn phím
mà không làm thay đổi bố cục. Chế độ cảm ứng và tương phản cao vẫn giữ nguyên hiển thị gốc.
Dùng phím Tab để di chuyển đến khối mã, bảng hoặc sơ đồ, sau đó dùng các phím mũi tên để cuộn;
cây thư mục sử dụng các nút đóng/mở có sẵn. HTML tĩnh vẫn sử dụng được bình thường
mà không cần JavaScript phía client.

Trong bảng Markdown, dòng dấu gạch ngang đánh dấu tiêu đề cột. Thêm dấu hai chấm ở cuối để căn phải cho cột số, hoặc đặt dấu hai chấm ở cả hai đầu để căn giữa. Tài liệu hướng dẫn này bao gồm bản sửa lỗi cho trình kết xuất Lumen nhằm bảo toàn các tùy chọn căn lề đó trong HTML và PDF. Bản sao Markdown của nó giữ nguyên căn lề gốc. Bạn có thể kiểm tra bảng trong [danh sách gói](../reference/packages.md).

## Kiểm tra kết quả {#verify-the-result}

Chạy `lumen check` trong khi soạn thảo, sau đó build và kiểm tra kết quả đầu ra thực tế. Việc trình phân tích cú pháp chấp nhận một widget không chứng minh được rằng thành phần đã đăng ký của nó đã được tải; hãy kiểm thử trực tiếp trong bản xem trước production. Kiểm tra tiêu điểm bàn phím, khung nhìn hẹp và cả hai giao diện màu.

## Các điểm đầu vào AST và UI theo lập trình {#programmatic-ast-and-ui}

Các công cụ build tùy chỉnh, trình soạn thảo và các island tương tác có thể sử dụng trực tiếp
trình biên dịch AST và các thành phần UI cơ bản bên dưới mà không cần gọi CLI qua shell:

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

`projectTextRange(input, leaf, rendered, space, range)` ánh xạ các khoảng UTF-16
nửa mở đánh chỉ số từ 0 (`LumenTextRange`) theo cả hai chiều (`'text'` →
`'source'` hoặc `'source'` → `'text'`), chỉ chấp nhận chuẩn hóa ký tự xuống dòng
CRLF/CR → LF và trả về `{ kind: 'unavailable', reason }` bất cứ khi nào
thiếu vị trí, văn bản đã bị biến đổi, giới hạn không hợp lệ hoặc một ranh giới tách đôi
cặp CRLF/surrogate.

| Điểm đầu vào | Thành phần xuất chính |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `htmlHeadTitles`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, và các type guard của AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (giữ lựa chọn bàn phím và `aria-activedescendant` giới hạn trong các hàng đang hiển thị khi cuộn), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Xem thêm {#see-also}

- [Kiến trúc và ranh giới kiểm chứng](./architecture.md)
- [Ví dụ minh họa thực tế](./showcase.md)
- [Các trường hợp sử dụng](./use-cases.md)
- [Quá trình build trang web này](./this-site.md)
