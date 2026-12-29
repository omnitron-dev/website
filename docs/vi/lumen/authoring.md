---
id: "vi/lumen/authoring"
slug: "/vi/docs/lumen/authoring"
title: "Soạn thảo với Lumen"
description: "Viết trang Lumen với liên kết, tab, ví dụ có thể chạy, công thức toán học và sơ đồ."
locale: "vi"
canonicalId: "lumen/authoring"
canonicalSha256: "29e39ba6d4d8916a"
---

# Soạn thảo với Lumen {#authoring-with-lumen}

Hãy giữ cho tài liệu vẫn hữu ích dưới dạng HTML tĩnh. Chỉ thêm island tại những nơi tính tương tác giúp người đọc kiểm tra kết quả.

## Tuyến đường và tiêu đề ổn định {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Dấu gạch chéo ở đầu biến `slug` thành tuyến đường tuyệt đối của trang web. Một slug tương đối được phân giải từ thư mục chứa tài liệu. Tệp `index.md` sử dụng tuyến đường cha của nó. `id` đặt tên cho tài liệu trong kho dữ liệu (corpus) và thanh bên; nó tách biệt với tuyến đường công khai.

Hãy sử dụng ID tiêu đề tường minh khi các trang khác hoặc độc giả bên ngoài phụ thuộc vào liên kết đó. Các tiêu đề tự động trùng lặp sẽ nhận hậu tố số duy nhất. Các ID tường minh bị trùng lặp sẽ bị coi là lỗi.

### Lược đồ frontmatter và phép chiếu quyền truy cập {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, với giới hạn cứng
`MAX_DOCUMENT_BYTES` = `10 MiB` và `MAX_FRONTMATTER_BYTES` = `64 KiB`)
xác thực `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` và `custom_edit_url` (với `.passthrough()`,
qua đó các khóa bổ sung như `locale` được chuyển tiếp tới trình nạp corpus).

Phép chiếu quyền truy cập sử dụng `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) và `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), thực hiện từ chối an toàn (fail-closed)
với mã lỗi `FRONTMATTER_INVALID_ACCESS` khi gặp giá trị không được nhận dạng. Bạn cũng có thể giới hạn
một tiêu đề hoặc khối riêng lẻ bằng thuộc tính `access` / `data-access` —
việc giới hạn một tiêu đề sẽ loại bỏ toàn bộ phần đó cùng các mục con lồng bên trong trước khi
xuất sang HTML, dữ liệu tìm kiếm hoặc Markdown.

## Một nguồn, nhiều trình đọc {#one-source-multiple-readers}

Lumen hỗ trợ sáu loại hộp chú thích dựng sẵn (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) sử dụng cú pháp `:::<kind>{title="..."}`:

:::note{title="Giữ hợp đồng hiển thị rõ ràng"}
Nêu rõ quyền sở hữu trạng thái, điều kiện tiên quyết, hành vi khi lỗi và quá trình dọn dẹp ngay cạnh ví dụ. Kết quả tìm kiếm và bản xuất cho agent đều nhìn thấy cùng một cây tài liệu công khai.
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

Mở **Diagram source** bên dưới hình vẽ để xem mã nguồn Mermaid đầu vào. Đây chính là dữ liệu đầu vào mà trình duyệt kết xuất.

Các sơ đồ Mermaid sử dụng engine trình duyệt thực tế, bao gồm cả bố cục ELK của nó. HTML
tĩnh vẫn giữ lại mã nguồn sơ đồ có thể đọc được. Phía client đăng ký `MermaidDiagram` và
tải engine khi island hiển thị trong khung nhìn; sơ đồ không hợp lệ sẽ hiển thị thông báo lỗi
và giữ nguyên mã nguồn. Tiện ích dùng chung có sẵn tại
`@omnitron-dev/lumen-ast/diagrams`. Nó yêu cầu DOM của trình duyệt để kết xuất SVG;
bản xuất PDF và Markdown hiện giữ lại mã nguồn sơ đồ. Hãy đặt các nhãn có dấu câu trong dấu ngoặc kép, ví dụ `A["Infrastructure (Docker / bare-metal)"]`. Mã thoát của Mermaid sử dụng `#quot;` hoặc `#40;`, không có tiền tố `&` của HTML. Trên màn hình hẹp, hãy cuộn sơ đồ theo chiều ngang hoặc mở rộng phần mã nguồn của nó.

## Cây thư mục {#file-trees}

Sử dụng khối cây thư mục dựng sẵn cho bố cục thư mục. Giữ tên tệp trong mã nội tuyến
và phần mô tả bằng Markdown thông thường. Từ Lumen 0.4.8, các thư mục có
mục con sử dụng điều khiển đóng mở (disclosure) gốc có thể truy cập bằng bàn phím và mặc định ở trạng thái mở rộng.

:::filetree{title="my-service/"}
- `src/` — mã nguồn ứng dụng
  - `main.ts` — điểm khởi chạy
  - `modules/`
    - `users.module.ts` — module tính năng
- `package.json` — các gói phụ thuộc và lệnh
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
đọc được trong tìm kiếm, bản xuất Markdown và PDF; các tệp không phải là liên kết giả.
Đây là một directive dựng của Lumen. Prism ResearchEditor giữ nguyên nó dưới dạng mã nguồn
mờ; trình đọc độc lập ResearchDocument sẽ báo cáo directive không xác định
thay vì kết xuất thành cây thư mục.

## React island có chọn lọc {#selective-react-islands}

Một widget PDX khai báo các prop dạng hằng số (literal). Điểm vào phía client của trang web đăng ký React component của nó với `LumenShell`; runtime cổng thông tin dùng chung sẽ kích hoạt nó theo điều kiện kích hoạt đã khai báo.

```jsx
<ApiExplorer hydrate="load" />
```

[Trình khám phá API](../reference/api-index.mdx) của trang này là một island đang hoạt động, được hỗ trợ bởi danh mục export công khai được tạo tự động. Phần còn lại của tài liệu vẫn được kết xuất phía máy chủ và có thể đọc mà không cần JavaScript.

Các điều kiện kích hoạt được hỗ trợ là `load`, `idle`, `visible`, `interaction` và
các trình kích hoạt sự kiện DOM tùy chỉnh (`on<event>`, ví dụ `onopen-inspector`, được hỗ trợ bởi
`setupEventTrigger`).
Các prop đi qua một ranh giới JSON nghiêm ngặt dùng chung giữa SSR và trình duyệt thông qua
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, tối đa
`64` cấp độ lồng nhau). Các giá trị không được hỗ trợ, tham chiếu vòng và prop vượt quá kích thước
sẽ báo lỗi tường minh; chúng không bị chuyển đổi âm thầm sang các giá trị khác. Các biểu thức tùy ý trong tài liệu không phải là mã ứng dụng. Hãy nhập và đăng ký các component ứng dụng trong điểm vào client đáng tin cậy.

## Mã nguồn component {#component-source}

Sử dụng `ComponentExample` từ `@omnitron-dev/lumen-ui/blocks` để đặt bản xem trước React đáng tin cậy ngay cạnh chính module hiện thực nó:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Yêu cầu phiên bản"}
`ComponentExample`, điều khiển đóng mở mã nguồn gốc và nút Reset có sẵn từ Lumen 0.4.8. Tính năng cô lập lỗi xem trước, tô sáng cú pháp tăng dần và điểm vào `@omnitron-dev/lumen-ast/highlight` yêu cầu Lumen 0.4.9 trở lên.
:::

Phần Source sử dụng điều khiển đóng mở gốc và vẫn đọc được trước khi hydrate. Nút Reset gắn lại (remount) bản xem trước trong khi vẫn giữ phần mã nguồn mở; lỗi kết xuất phía client sẽ bị giữ lại trong khung xem trước để Source và Reset vẫn khả dụng. Nút sao chép giữ nguyên văn bản gốc, chú thích và ký tự xuống dòng. [Danh mục Prism](../frontend/prism/components.md) sử dụng cùng khung hiển thị này.

`CodeBlock` bổ sung màu sắc cú pháp cho giao diện sáng và tối khi mã nguồn của nó hiển thị. Nó sử dụng điểm vào an toàn cho trình duyệt `@omnitron-dev/lumen-ast/highlight`, nơi xuất `highlightCode(code, language?, { signal? })` cùng các kiểu token dạng hằng số và tải ngữ pháp ngôn ngữ được yêu cầu theo nhu cầu. Việc truyền vào một `AbortSignal` giúp chia sẻ lượt tải ngữ pháp giữa các bên gọi, đồng thời bỏ qua bước tách token khi việc điều hướng hoặc thay đổi prop làm khối mã bị thay thế (`CodeBlock` tự động truyền một signal gắn với phạm vi của effect). Trình biên dịch TypeScript và Twoslash vẫn nằm ngoài gói client. Các ngôn ngữ không xác định được giữ dưới dạng văn bản thuần; nếu tải ngữ pháp thất bại, một trạng thái thông báo sẽ hiển thị bên cạnh mã nguồn đầy đủ.

Từ phiên bản 0.4.12, màu sắc cú pháp không còn phụ thuộc vào mức tải của máy. Quá trình tách token sử dụng hạn mức đầu vào tất định: tối đa 2.500 dòng (400 dòng đầu tiên đối với các khối lớn hơn), 2.048 ký tự mỗi dòng và tổng cộng 131.072 ký tự. Quá trình này dừng lại trước dòng đầu tiên vượt quá hạn mức và giữ dòng đó cùng toàn bộ mã nguồn phía sau thành một nút văn bản thuần duy nhất, bảo toàn chính xác các đơn vị mã UTF-16 và ký tự kết thúc dòng `\n`/`\r\n`/`\r`. Thao tác sao chép luôn giữ lại đầy đủ mã nguồn gốc và ký tự kết thúc dòng. Bộ điều khiển nút sao chép của `LumenShell` (`DocumentCode`) theo dõi quyền sở hữu phần tử chứa theo cách gia tăng trong một `WeakMap` (các lần xóa DOM không liên quan sẽ không quét lại khối mã), ẩn nút sao chép bên trong các vùng `contenteditable="true"` và khôi phục chúng khi chế độ chỉnh sửa kết thúc, đồng thời cập nhật mục tiêu sao chép một cách sạch sẽ khi một thẻ `<pre>` bị thay thế hoặc chuyển vào `.lumen-doc`.

Các khối mã cũng hỗ trợ chú thích dòng đặc biệt (`parseCodeDirectives` trong
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (phần thêm mới trong diff),
`[!code --]` (phần bị xóa trong diff), và `[!code focus]` trong các chú thích `//`, `#` hoặc `/* */`.

## Kiểm tra kiểu dữ liệu được suy luận {#inspect-inferred-types}

Một khối mã `typescript twoslash` yêu cầu phân tích từ dịch vụ ngôn ngữ TypeScript thực tế. Dấu mũ trỏ đến ký hiệu ở dòng ngay phía trên:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Chú thích ở trên được tạo ra trong quá trình dựng trang web này. Nó không phải là nhãn kiểu được viết tay. Quá trình phân tích sử dụng các thư viện chuẩn được đóng gói sẵn của trình biên dịch trong một tệp ảo độc lập; nó không thực thi mã hoặc nhập các gói phụ thuộc trong workspace của trang web này.

## Tài liệu toán học {#mathematical-documents}

Công thức toán học nội tuyến như $E = mc^2$ và các phương trình hiển thị khối sử dụng KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Điểm vào phía client của trang web này nhập `@omnitron-dev/prism/components/research/styles.css`, do đó Vite xuất bản stylesheet toán học dùng chung và các phông chữ của nó cùng với các tài nguyên cục bộ khác. Không cần đến CDN phông chữ.

### Môi trường toán học hình thức và tham chiếu chéo thông minh {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` hỗ trợ mười loại môi trường toán học hình thức
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) với
các thuộc tính `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` và `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` và `QED_SYMBOL` điều khiển việc đánh số tự động và liên kết
chứng minh xuyên suốt các tài liệu.

Các **tham chiếu chéo thông minh** nội tuyến (`@<domain>:<target>`, chẳng hạn như
`@thm:spectral-decomp` hoặc `@api:CorpusGraph#resolveAnchor`) được phân tích cú pháp bởi
`parseSmartRef` và `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) và được phân giải
đối chiếu với đồ thị corpus.

Đối với một bài báo khoa học, hãy đặt `pdf.paperSections` thành các ID tài liệu hoặc đường dẫn nguồn bạn muốn, sau đó chạy:

```bash
lumen pdf --outDir papers
```

Lệnh này ghi ra một tệp PDF cho mỗi tài liệu công khai được chọn bằng trình biên dịch Typst ngoại tuyến (`compileTypst(ast, options)` từ `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` cấu hình `paperSize` (mặc định `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` tùy chỉnh (tối đa `16` tệp / `32 MiB`), `timeoutMs` (mặc định `30_000`, tối đa `120_000`) và `signal`. Các phông chữ ngoại tuyến đi kèm gồm `NewCM10-*`, `NewCMMath-Regular.otf` và `DejaVuSansMono.ttf`; các giới hạn cứng áp đặt mức trần mã nguồn Typst ở `2 MiB`, tệp PDF xuất ra ở `64 MiB`, từng phương trình riêng lẻ ở `32 KiB` và mức đồng thời ở `4` worker. Thư mục đầu ra là bắt buộc; danh sách chọn công khai rỗng hoặc mục `pdf.paperSections` không xác định sẽ gây lỗi trước khi biên dịch. ID tài liệu quyết định tên tệp PDF bên trong thư mục đó; đường dẫn tuyệt đối và kỹ thuật duyệt ngược thư mục (traversal) đều bị từ chối. Các lệnh toán học không được hỗ trợ sẽ báo lỗi tường minh. `katexMacros` của HTML không định nghĩa macro cho PDF; các khối sơ đồ giữ nguyên mã nguồn của chúng trong đầu ra PDF.

Sử dụng `lumen types --outDir generated` để xuất các kiểu union TypeScript gồm ID tài liệu công khai, tuyến đường và ID đối tượng toán học. Một corpus cố ý để trống sẽ tạo ra các union `never`. Cả hai lệnh xuất đều từ chối lỗi phân tích cú pháp và thay thế toàn bộ kết quả tạo trước đó thông qua trình xuất bản đã xác minh của Lumen. Nếu biên dịch thất bại, đầu ra trước đó sẽ được giữ nguyên. Hãy sử dụng một thư mục riêng biệt cho mỗi lần xuất, tách khỏi thư mục đầu ra của trang tĩnh cũng như các thư mục cha hoặc thư mục con của nó.

Thư mục nguồn đã cấu hình (mặc định là `docs`) phải tồn tại. Nó có thể trống, bao gồm cả trường hợp trang web chỉ có nội dung trong `pagesDir`; một thư mục trang được cấu hình tường minh cũng phải tồn tại. Thư mục bị thiếu sẽ bị coi là lỗi, không phải là một corpus trống.

## Chạy ví dụ cô lập {#run-an-isolated-example}

Đoạn mã JavaScript này chạy bên trong một worker trình duyệt chuyên dụng với runtime QuickJS
không có quyền truy cập tài nguyên (capability-free). Nó không có quyền truy cập mạng, DOM, hệ thống tệp hay thông tin xác thực của máy chủ. Việc chỉnh sửa
đoạn mã chỉ thay đổi ví dụ cục bộ này; nó không gọi đến bất kỳ dịch vụ Omnitron nào.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Trình chỉnh sửa phía trên bắt đầu với giá trị `code` dạng hằng số từ widget PDX này:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Chạy biểu thức ban đầu để tạo ra `[2, 4, 6]`. Thay đổi hệ số nhân và chạy lại. Đặt lại biểu thức bằng cách tải lại trang. Lỗi quá thời gian hoặc biểu thức không hợp lệ sẽ hiển thị trong vùng kết quả; lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới hoàn toàn.

Các ứng dụng nhúng playground tương tác của riêng mình có thể sử dụng `NetronPlayground`
và `executeSandboxedCode` từ `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Đọc nội dung khổ rộng {#reading-wide-content}

Mã nguồn, bảng, sơ đồ và danh sách ký hiệu API vẫn giữ cơ chế cuộn gốc của riêng chúng. Thanh cuộn bên trong luôn mảnh và chỉ hiển thị khi di chuột qua hoặc khi được focus bằng bàn phím mà không làm thay đổi bố cục. Chế độ cảm ứng và tương phản cao vẫn giữ nguyên hiển thị mặc định của hệ thống. Dùng phím Tab để di chuyển đến khối mã, bảng hoặc sơ đồ, sau đó dùng các phím mũi tên để cuộn; cây thư mục sử dụng các nút đóng/mở sẵn có. HTML tĩnh vẫn hoạt động bình thường ngay cả khi không có JavaScript phía client.

Trong bảng Markdown, dòng gạch ngang đánh dấu các tiêu đề cột. Thêm dấu hai chấm ở cuối để căn phải cột số, hoặc ở cả hai đầu để căn giữa. Tài liệu hướng dẫn này bao gồm bản sửa lỗi trình kết xuất Lumen giúp bảo toàn các lựa chọn căn lề đó trong HTML và PDF. Bản sao Markdown tương ứng vẫn giữ nguyên căn lề gốc. Bạn có thể kiểm tra bảng này trong [danh sách gói](../reference/packages.md).

## Kiểm chứng kết quả {#verify-the-result}

Chạy `lumen check` trong lúc biên soạn, sau đó build và kiểm tra kết quả đầu ra thực tế. Việc trình phân tích cú pháp chấp nhận một widget không chứng minh được thành phần đã đăng ký của nó đã tải thành công; hãy kiểm thử trực tiếp trong bản xem trước production. Kiểm tra điều hướng focus bằng bàn phím, các khung nhìn hẹp và cả hai giao diện sáng/tối.

## Điểm đầu vào lập trình cho AST và UI {#programmatic-ast-and-ui}

Các công cụ build tùy chỉnh, trình soạn thảo và các island tương tác có thể sử dụng trực tiếp trình biên dịch AST và các thành phần UI nền tảng mà không cần gọi CLI qua shell:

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

`projectTextRange(input, leaf, rendered, space, range)` ánh xạ các khoảng UTF-16 nửa mở bắt đầu từ 0 (`LumenTextRange`) theo cả hai chiều (`'text'` → `'source'` hoặc `'source'` → `'text'`), chỉ chấp nhận chuẩn hóa ký tự xuống dòng CRLF/CR → LF và trả về `{ kind: 'unavailable', reason }` bất cứ khi nào thiếu thông tin vị trí, văn bản đã bị biến đổi, giới hạn không hợp lệ hoặc ranh giới cắt ngang cặp CRLF/surrogate.

| Điểm đầu vào | Các export chính |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, và các type guard của AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer`, `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Xem thêm {#see-also}

- [Kiến trúc và ranh giới kiểm chứng](./architecture.md)
- [Ví dụ minh họa hoạt động](./showcase.md)
- [Các trường hợp sử dụng](./use-cases.md)
- [Quy trình build của trang này](./this-site.md)
