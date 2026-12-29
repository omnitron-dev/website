---
id: "vi/lumen/authoring"
slug: "/vi/docs/lumen/authoring"
title: "Soạn thảo tài liệu với Lumen"
description: "Viết trang Lumen với liên kết, tab, ví dụ chạy được, công thức toán học và sơ đồ."
locale: "vi"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Soạn thảo tài liệu với Lumen {#authoring-with-lumen}

Hãy giữ cho tài liệu luôn hữu ích dưới dạng HTML tĩnh. Chỉ thêm island ở những nơi tương tác giúp người đọc kiểm tra kết quả.

## Định tuyến và tiêu đề ổn định {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Dấu gạch chéo ở đầu biến `slug` thành một tuyến trang tuyệt đối trên trang web. Một slug tương đối được phân giải từ thư mục chứa tài liệu. Tệp `index.md` sử dụng tuyến cha của nó. `id` đặt tên cho tài liệu trong tập ngữ liệu và thanh bên; trường này tách biệt với tuyến công khai.

Hãy dùng ID tiêu đề tường minh khi các trang khác hoặc người đọc bên ngoài phụ thuộc vào liên kết đó. Các tiêu đề tự động trùng lặp sẽ nhận hậu tố số duy nhất. Việc trùng lặp ID tường minh được xem là lỗi.

### Lược đồ frontmatter và phép chiếu quyền truy cập {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, với giới hạn cứng
`MAX_DOCUMENT_BYTES` = `10 MiB` và `MAX_FRONTMATTER_BYTES` = `64 KiB`)
xác thực các trường `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url`, và `locale`.

Phép chiếu quyền truy cập sử dụng `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) và `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), đóng lỗi an toàn
với mã `FRONTMATTER_INVALID_ACCESS` khi gặp giá trị không được nhận diện. Bạn cũng có thể giới hạn
từng tiêu đề hoặc khối riêng lẻ bằng thuộc tính `access` / `data-access` —
việc giới hạn một tiêu đề sẽ loại bỏ toàn bộ phần đó cùng các tiểu mục lồng bên trong trước khi
xuất HTML, lập chỉ mục tìm kiếm hoặc xuất Markdown.

## Một nguồn, nhiều đối tượng đọc {#one-source-multiple-readers}

Lumen hỗ trợ sáu loại khối chú thích tích hợp sẵn (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) với cú pháp `:::<kind>{title="..."}`:

:::note{title="Giữ hợp đồng luôn hiển thị rõ"}
Nêu rõ quyền sở hữu trạng thái, điều kiện tiên quyết, hành vi khi lỗi và bước dọn dẹp ngay cạnh ví dụ. Kết quả tìm kiếm và bản xuất cho agent đều nhìn thấy cùng một cây tài liệu công khai.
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

Mở **Diagram source** bên dưới hình vẽ để xem đầu vào Mermaid của nó. Đây chính là đầu vào mà trình duyệt kết xuất.

Các sơ đồ Mermaid sử dụng công cụ trình duyệt thực thụ, bao gồm cả bố cục ELK của nó. HTML tĩnh
vẫn giữ lại mã nguồn sơ đồ có thể đọc được. Phía client đăng ký `MermaidDiagram` và
tải công cụ kết xuất khi island trở nên hiển thị; sơ đồ không hợp lệ sẽ báo lỗi
và giữ lại mã nguồn. Hàm trợ giúp dùng chung được cung cấp từ
`@omnitron-dev/lumen-ast/diagrams`. Nó yêu cầu DOM trình duyệt để kết xuất SVG;
bản xuất PDF và Markdown hiện giữ nguyên mã nguồn sơ đồ. Hãy đặt các nhãn có dấu câu trong dấu ngoặc kép, ví dụ `A["Infrastructure (Docker / bare-metal)"]`. Mã thoát của Mermaid sử dụng `#quot;` hoặc `#40;`, không có tiền tố `&` của HTML. Trên màn hình hẹp, hãy cuộn sơ đồ theo chiều ngang hoặc mở rộng phần mã nguồn.

## Cây thư mục {#file-trees}

Sử dụng khối cây tệp tích hợp sẵn để trình bày bố cục thư mục. Giữ tên tệp trong mã nội dòng
và phần mô tả bằng Markdown thông thường. Từ Lumen 0.4.8, các thư mục có
tệp hoặc thư mục con sử dụng điều khiển đóng/mở gốc hỗ trợ điều hướng bàn phím và mặc định mở sẵn.

:::filetree{title="my-service/"}
- `src/` — mã nguồn ứng dụng
  - `main.ts` — điểm khởi chạy
  - `modules/`
    - `users.module.ts` — mô-đun tính năng
- `package.json` — các phụ thuộc và lệnh chạy
:::

Sao chép đoạn Markdown này để tái tạo lại cây thư mục:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Khối này được kết xuất dưới dạng HTML tĩnh. Các danh sách lồng nhau, tên tệp và chú thích vẫn
đọc được trong kết quả tìm kiếm, bản xuất Markdown và PDF; các tệp không phải là liên kết giả.
Đây là một chỉ thị dựng của Lumen. Prism ResearchEditor giữ nguyên nó dưới dạng mã nguồn
không phân tích; trình đọc ResearchDocument độc lập sẽ báo chỉ thị không xác định
thay vì kết xuất cây thư mục.

## React island có chọn lọc {#selective-react-islands}

Một widget PDX khai báo các prop dạng hằng. Điểm vào phía client của trang web đăng ký thành phần React của nó với `LumenShell`; môi trường thực thi portal dùng chung sẽ kích hoạt nó tại điều kiện kích hoạt đã khai báo.

```jsx
<ApiExplorer hydrate="load" />
```

[Trình khám phá API](../reference/api-index.mdx) của trang này là một island đang hoạt động, được hỗ trợ bởi danh mục xuất công khai được sinh tự động. Phần còn lại của tài liệu vẫn được kết xuất phía máy chủ và có thể đọc được mà không cần JavaScript.

Các điều kiện kích hoạt được hỗ trợ gồm `load`, `idle`, `visible`, `interaction`, và
các sự kiện DOM tùy chỉnh (`on<event>`, ví dụ `onopen-inspector`, được hỗ trợ bởi
`setupEventTrigger`).
Các prop đi qua một ranh giới JSON nghiêm ngặt dùng chung giữa SSR và trình duyệt thông qua
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, tối đa
`64` cấp lồng nhau). Giá trị không được hỗ trợ, tham chiếu vòng và prop vượt quá kích thước
sẽ báo lỗi tường minh; chúng không bị chuyển đổi ngầm sang giá trị khác. Các biểu thức tùy ý trong tài liệu không phải là mã ứng dụng. Hãy nhập và đăng ký các thành phần ứng dụng trong điểm vào phía client đáng tin cậy.

## Mã nguồn thành phần {#component-source}

Sử dụng `ComponentExample` từ `@omnitron-dev/lumen-ui/blocks` để đặt bản xem trước React đáng tin cậy ngay cạnh chính mô-đun cài đặt nó:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Yêu cầu phiên bản"}
`ComponentExample`, nút đóng/mở Source gốc và nút điều khiển Reset có sẵn từ Lumen 0.4.8. Cơ chế cô lập lỗi xem trước, tô sáng cú pháp tăng dần và điểm vào `@omnitron-dev/lumen-ast/highlight` yêu cầu Lumen 0.4.9 trở lên.
:::

Source sử dụng phần tử đóng/mở gốc và vẫn đọc được trước khi hydrate. Reset gắn lại bản xem trước trong khi vẫn giữ phần mã nguồn mở; lỗi kết xuất phía client được giữ gọn trong khung xem trước để Source và Reset vẫn khả dụng. Nút sao chép giữ nguyên văn bản gốc, chú thích và các ký tự xuống dòng. [Danh mục Prism](../frontend/prism/components.md) cũng sử dụng cùng khung này.

`CodeBlock` bổ sung màu cú pháp sáng và tối khi mã nguồn của nó trở nên hiển thị. Nó sử dụng điểm vào an toàn cho trình duyệt `@omnitron-dev/lumen-ast/highlight`, nơi xuất `highlightCode(code, language?, { signal? })` cùng các kiểu token dạng hằng và tải ngữ pháp ngôn ngữ được yêu cầu theo nhu cầu. Việc truyền `AbortSignal` giúp chia sẻ lượt tải ngữ pháp giữa các nơi gọi, đồng thời bỏ qua quá trình tách token khi việc điều hướng hoặc thay đổi prop thay thế khối mã (`CodeBlock` tự động truyền một signal gắn với phạm vi effect). Trình biên dịch TypeScript và Twoslash nằm ngoài gói đóng gói phía client. Các ngôn ngữ không xác định vẫn giữ dạng văn bản thuần; nếu tải ngữ pháp thất bại, trạng thái sẽ hiển thị bên cạnh toàn bộ mã nguồn.

Từ phiên bản 0.4.12, màu sắc cú pháp không phụ thuộc vào mức tải của máy. Quá trình tách token sử dụng ngân sách đầu vào xác định: tối đa 2.500 dòng (400 dòng đầu tiên đối với các khối lớn hơn), 2.048 ký tự mỗi dòng và tổng cộng 131.072 ký tự. Nó dừng lại trước dòng đầu tiên vượt quá ngân sách và giữ dòng đó cùng toàn bộ phần mã nguồn phía sau thành một nút văn bản thuần duy nhất, bảo toàn chính xác các đơn vị mã UTF-16 và ký tự kết thúc dòng `\n`/`\r\n`/`\r`. Thao tác sao chép luôn giữ nguyên toàn bộ mã nguồn gốc và các ký tự kết thúc dòng. Bộ điều khiển nút sao chép của `LumenShell` (`DocumentCode`) theo dõi quyền sở hữu phần tử chứa một cách tăng dần trong `WeakMap` (các thao tác xóa DOM không liên quan sẽ không quét lại các khối mã), ẩn nút sao chép bên trong các vùng `contenteditable="true"` rồi khôi phục khi chế độ chỉnh sửa kết thúc, và cập nhật mục tiêu sao chép gọn gàng khi một thẻ `<pre>` bị thay thế hoặc di chuyển vào `.lumen-doc`.

Các khối mã cũng hỗ trợ chú thích dòng đặc biệt (`parseCodeDirectives` trong
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (dòng thêm trong diff),
`[!code --]` (dòng xóa trong diff), và `[!code focus]` trong các chú thích `//`, `#`, hoặc `/* */`.

## Kiểm tra kiểu suy luận {#inspect-inferred-types}

Một khối mã `typescript twoslash` yêu cầu phân tích từ dịch vụ ngôn ngữ TypeScript thực thụ. Dấu mũ trỏ tới ký hiệu ở dòng ngay phía trước:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Chú thích ở trên được sinh ra trong quá trình dựng trang web này. Đây không phải là nhãn kiểu được viết tay. Quá trình phân tích sử dụng các thư viện chuẩn đi kèm trình biên dịch trong một tệp ảo độc lập; nó không thực thi mã hay nhập các phụ thuộc workspace của trang web này.

## Tài liệu toán học {#mathematical-documents}

Công thức toán nội dòng như $E = mc^2$ và các phương trình hiển thị dạng khối sử dụng KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Điểm vào phía client của trang web này nhập `@omnitron-dev/prism/components/research/styles.css`, do đó Vite xuất bản bảng kiểu toán học dùng chung và các phông chữ của nó cùng với các tài nguyên cục bộ khác. Không cần đến CDN phông chữ.

### Môi trường toán học hình thức và tham chiếu chéo thông minh {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` hỗ trợ mười loại môi trường toán học hình thức
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) với
các thuộc tính `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` và `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` và `QED_SYMBOL` điều khiển việc đánh số tự động và liên kết chứng minh
giữa các tài liệu.

Các **tham chiếu chéo thông minh** nội dòng (`@<domain>:<target>`, chẳng hạn như
`@thm:spectral-decomp` hoặc `@api:CorpusGraph#resolveAnchor`) được phân tích cú pháp bởi
`parseSmartRef` và `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) rồi phân giải
dựa trên đồ thị ngữ liệu.

Đối với một bài báo khoa học, hãy đặt `pdf.paperSections` thành các ID tài liệu hoặc đường dẫn nguồn bạn muốn, sau đó chạy:

```bash
lumen pdf --outDir papers
```

Lệnh này xuất ra một tệp PDF cho mỗi tài liệu công khai được chọn bằng trình biên dịch Typst ngoại tuyến (`compileTypst(ast, options)` từ `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` cấu hình `paperSize` (mặc định `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` tùy chỉnh (tối đa `16` tệp / `32 MiB`), `timeoutMs` (mặc định `30_000`, tối đa `120_000`) và `signal`. Các phông chữ ngoại tuyến đi kèm gồm `NewCM10-*`, `NewCMMath-Regular.otf` và `DejaVuSansMono.ttf`; giới hạn cứng chặn mã nguồn Typst ở mức `2 MiB`, tệp PDF xuất ra ở mức `64 MiB`, từng phương trình riêng lẻ ở mức `32 KiB` và mức độ đồng thời ở `4` worker. Thư mục đầu ra là bắt buộc; danh sách tài liệu công khai rỗng hoặc mục `pdf.paperSections` không xác định sẽ báo lỗi trước khi biên dịch. ID tài liệu quyết định tên tệp PDF trong thư mục đó; đường dẫn tuyệt đối và truy xuất vượt thư mục bị từ chối. Các lệnh toán học không được hỗ trợ sẽ báo lỗi tường minh. `katexMacros` của HTML không định nghĩa macro cho PDF; các khối sơ đồ giữ nguyên mã nguồn trong bản xuất PDF.

Sử dụng `lumen types --outDir generated` để xuất các kiểu union TypeScript gồm ID tài liệu công khai, các tuyến và ID đối tượng toán học. Một tập ngữ liệu cố ý để trống sẽ tạo ra các union `never`. Cả hai lệnh xuất đều từ chối các lỗi phân tích cú pháp và thay thế hoàn toàn bản sinh trước đó thông qua trình xuất bản đã xác minh của Lumen. Nếu biên dịch thất bại, kết quả đầu ra trước đó được giữ nguyên. Hãy dùng một thư mục riêng biệt cho mỗi lần xuất, tách rời khỏi đầu ra của trang tĩnh cũng như các thư mục cha hoặc thư mục con của nó.

Thư mục nguồn được cấu hình (mặc định là `docs`) phải tồn tại. Thư mục này có thể trống, bao gồm cả trang web chỉ có nội dung trong `pagesDir`; thư mục trang được cấu hình tường minh cũng phải tồn tại. Thiếu thư mục là một lỗi, không phải một tập ngữ liệu trống.

## Chạy một ví dụ cô lập {#run-an-isolated-example}

Đoạn mã JavaScript này chạy bên trong một worker trình duyệt chuyên biệt với môi trường thực thi
QuickJS không cấp quyền năng. Nó không có quyền truy cập mạng, DOM, hệ thống tệp hay thông tin xác thực máy chủ. Việc chỉnh sửa đoạn mã
chỉ thay đổi ví dụ cục bộ này; nó không gọi bất kỳ dịch vụ Omnitron nào.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Trình soạn thảo ở trên bắt đầu với giá trị `code` dạng hằng từ widget PDX này:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Chạy biểu thức ban đầu để tạo ra `[2, 4, 6]`. Thay đổi hệ số nhân và chạy lại. Đặt lại biểu thức bằng cách tải lại trang. Lỗi quá thời gian hoặc biểu thức không hợp lệ sẽ hiển thị trong vùng kết quả; lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới.

Các ứng dụng nhúng sân chơi tương tác riêng có thể sử dụng `NetronPlayground`
và `executeSandboxedCode` từ `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Đọc nội dung có chiều rộng lớn {#reading-wide-content}

Mã nguồn, bảng, sơ đồ và danh sách ký hiệu API giữ nguyên cơ chế cuộn gốc của trình duyệt.
Thanh cuộn bên trong giữ kích thước mảnh và chỉ hiển thị khi di chuột hoặc focus bằng bàn phím mà không
làm thay đổi bố cục. Chế độ cảm ứng và tương phản cao vẫn giữ nguyên khả năng hiển thị gốc.
Dùng phím Tab để di chuyển tới khối mã nguồn, bảng hoặc sơ đồ, sau đó dùng các phím mũi tên để cuộn; cây
thư mục sử dụng các nút đóng/mở sẵn có. Trang HTML tĩnh vẫn sử dụng được mà không cần JavaScript phía client.

Trong bảng Markdown, dòng gạch ngang dùng để đánh dấu tiêu đề cột. Thêm dấu hai chấm ở cuối để căn phải một cột số, hoặc thêm dấu hai chấm ở cả hai đầu để căn giữa cột đó. Tài liệu hướng dẫn này có bản sửa lỗi bộ kết xuất Lumen giúp bảo toàn các tùy chọn căn lề đó trong HTML và PDF. Bản phản chiếu Markdown của tài liệu giữ nguyên căn lề gốc. Bạn có thể kiểm tra bảng trong [danh sách gói](../reference/packages.md).

## Kiểm tra kết quả {#verify-the-result}

Chạy `lumen check` trong lúc soạn thảo, sau đó build và kiểm tra kết quả đầu ra thực tế. Việc bộ phân tích cú pháp chấp nhận một widget không chứng minh được rằng thành phần đã đăng ký của nó đã được tải; hãy thử tương tác trực tiếp trong bản xem trước production. Kiểm tra khả năng focus bằng bàn phím, khung nhìn hẹp và cả hai giao diện màu.

## Điểm truy cập AST và UI theo chương trình {#programmatic-ast-and-ui}

Các công cụ build tùy chỉnh, trình soạn thảo và interactive island có thể sử dụng trực tiếp trình
biên dịch AST và các thành phần UI cơ bản bên dưới mà không cần gọi CLI qua shell:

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
và trả về `{ kind: 'unavailable', reason }` bất cứ khi nào thiếu thông tin
vị trí, văn bản đã bị biến đổi, giới hạn không hợp lệ hoặc một ranh giới cắt ngang cặp
CRLF/surrogate.

| Điểm truy cập | Các thành phần xuất chính |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Xem thêm {#see-also}

- [Kiến trúc và ranh giới kiểm chứng](./architecture.md)
- [Bản trình diễn hoạt động thực tế](./showcase.md)
- [Các trường hợp sử dụng](./use-cases.md)
- [Quy trình build của trang này](./this-site.md)
