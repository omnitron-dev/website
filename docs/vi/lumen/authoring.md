---
id: "vi/lumen/authoring"
slug: "/vi/docs/lumen/authoring"
title: "Biên soạn tài liệu với Lumen"
description: "Viết trang Lumen với liên kết, tab, ví dụ chạy được, công thức toán học và sơ đồ."
locale: "vi"
canonicalId: "lumen/authoring"
canonicalSha256: "9970072231ae2dae"
---

# Biên soạn tài liệu với Lumen {#authoring-with-lumen}

Hãy giữ cho tài liệu vẫn hữu ích dưới dạng HTML tĩnh. Chỉ thêm island ở những nơi tương tác giúp người đọc kiểm tra kết quả.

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

Dấu gạch chéo ở đầu biến `slug` thành một tuyến đường (route) tuyệt đối của trang web. Một slug tương đối được phân giải từ thư mục chứa tài liệu. Tệp `index.md` sử dụng tuyến đường cha của nó. `id` đặt tên cho tài liệu trong kho dữ liệu (corpus) và thanh bên; trường này tách biệt với tuyến đường công khai.

Sử dụng ID tiêu đề tường minh khi các trang khác hoặc người đọc bên ngoài phụ thuộc vào một liên kết. Các tiêu đề tự động bị lặp lại sẽ nhận hậu tố số duy nhất. Các ID tường minh bị trùng lặp sẽ bị coi là lỗi.

### Lược đồ frontmatter và ánh xạ quyền truy cập {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, với giới hạn cứng
`MAX_DOCUMENT_BYTES` = `10 MiB` và `MAX_FRONTMATTER_BYTES` = `64 KiB`)
xác thực `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url`, và `locale`.

Ánh xạ quyền truy cập sử dụng `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) và `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), tự động từ chối
(fail closed) với lỗi `FRONTMATTER_INVALID_ACCESS` khi gặp giá trị không được nhận diện.
Bạn cũng có thể giới hạn từng tiêu đề hoặc khối riêng lẻ bằng thuộc tính `access` /
`data-access` — việc giới hạn một tiêu đề sẽ loại bỏ toàn bộ phần đó cùng các
phần con lồng bên trong trước khi xuất sang HTML, dữ liệu tìm kiếm hoặc Markdown.

## Một nguồn, nhiều đối tượng đọc {#one-source-multiple-readers}

Lumen hỗ trợ sáu loại khung chú thích tích hợp sẵn (`ADMONITION_KINDS`: `note`, `tip`,
`warning`, `danger`, `info`, `caution`) bằng cú pháp `:::<kind>{title="..."}`:

:::note{title="Giữ hợp đồng luôn hiển thị rõ ràng"}
Nêu rõ quyền sở hữu trạng thái, điều kiện tiên quyết, hành vi khi gặp lỗi và bước dọn dẹp ngay cạnh ví dụ. Công cụ tìm kiếm và bản xuất cho agent đều nhìn thấy cùng một cây tài liệu công khai.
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

Mở mục **Diagram source** bên dưới hình vẽ để xem mã Mermaid đầu vào. Đây chính là mã đầu vào mà trình duyệt kết xuất.

Sơ đồ Mermaid sử dụng engine trình duyệt thực tế, bao gồm cả bố cục ELK của nó.
HTML tĩnh vẫn giữ lại mã nguồn sơ đồ dễ đọc. Phía client đăng ký `MermaidDiagram`
và tải engine khi island xuất hiện trong vùng nhìn thấy; các sơ đồ không hợp lệ
sẽ hiển thị thông báo lỗi và giữ nguyên mã nguồn. Tiện ích dùng chung có sẵn từ
`@omnitron-dev/lumen-ast/diagrams`. Tiện ích này yêu cầu DOM của trình duyệt để
kết xuất SVG; bản xuất PDF và Markdown hiện giữ nguyên mã nguồn sơ đồ. Hãy đặt
các nhãn có dấu câu trong dấu ngoặc kép, ví dụ `A["Infrastructure (Docker / bare-metal)"]`.
Mã thoát trong Mermaid sử dụng `#quot;` hoặc `#40;`, không có tiền tố `&` của HTML.
Trên màn hình hẹp, hãy cuộn ngang sơ đồ hoặc mở rộng phần mã nguồn của nó.

## Cây thư mục {#file-trees}

Sử dụng khối cây thư mục tích hợp sẵn cho bố cục thư mục. Giữ tên tệp trong
inline code và phần mô tả bằng Markdown thông thường. Từ Lumen 0.4.8, các thư mục
có mục con sử dụng điều khiển đóng/mở gốc có thể truy cập bằng bàn phím và mặc
định ở trạng thái mở rộng.

:::filetree{title="my-service/"}
- `src/` — mã nguồn ứng dụng
  - `main.ts` — điểm khởi chạy
  - `modules/`
    - `users.module.ts` — module tính năng
- `package.json` — các gói phụ thuộc và lệnh
:::

Sao chép đoạn Markdown sau để tạo lại cây thư mục này:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Khối này được kết xuất dưới dạng HTML tĩnh. Danh sách lồng nhau, tên tệp và chú
thích vẫn đọc được trong kết quả tìm kiếm, bản xuất Markdown và PDF; các tệp
không phải là liên kết giả. Đây là một directive ở bước build của Lumen. Prism
ResearchEditor bảo toàn nó dưới dạng mã nguồn mờ (opaque source); trình đọc
ResearchDocument độc lập sẽ báo là directive không xác định thay vì kết xuất
cây thư mục.

## React island có chọn lọc {#selective-react-islands}

Một widget PDX khai báo các prop dạng giá trị cố định (literal). Điểm vào phía client của trang web đăng ký thành phần React của nó với `LumenShell`; portal runtime dùng chung sẽ kích hoạt thành phần đó tại trigger đã khai báo.

```jsx
<ApiExplorer hydrate="load" />
```

Trang [Trình khám phá API](../reference/api-index.mdx) của hệ thống tài liệu này là một island đang hoạt động dựa trên danh mục export công khai được tạo tự động. Phần còn lại của tài liệu vẫn được kết xuất phía máy chủ và có thể đọc được mà không cần JavaScript.

Các trigger kích hoạt được hỗ trợ gồm `load`, `idle`, `visible`, `interaction` và
các trigger sự kiện DOM tùy chỉnh (`on<event>`, ví dụ `onopen-inspector`, được hỗ trợ bởi
`setupEventTrigger`).
Các prop đi qua ranh giới JSON nghiêm ngặt được chia sẻ giữa SSR và trình duyệt thông qua
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, tối đa
`64` cấp lồng nhau). Các giá trị không được hỗ trợ, tham chiếu vòng và prop vượt quá
kích thước sẽ báo lỗi tường minh; chúng không bị âm thầm chuyển đổi sang giá trị khác.
Các biểu thức tùy ý trong tài liệu không phải là mã ứng dụng. Hãy import và đăng ký
các thành phần ứng dụng trong điểm vào client đáng tin cậy.

## Mã nguồn thành phần {#component-source}

Sử dụng `ComponentExample` từ `@omnitron-dev/lumen-ui/blocks` để đặt bản xem trước React đáng tin cậy ngay cạnh chính module cài đặt nó:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Yêu cầu phiên bản"}
`ComponentExample`, phần đóng/mở Source gốc và nút điều khiển Reset có từ Lumen 0.4.8. Cô lập lỗi bản xem trước, tô sáng cú pháp tăng dần và điểm vào `@omnitron-dev/lumen-ast/highlight` yêu cầu Lumen 0.4.9 trở lên.
:::

Phần Source sử dụng thẻ đóng/mở gốc và vẫn đọc được trước khi hydrate. Nút Reset gắn lại (remount) bản xem trước trong khi vẫn giữ phần mã nguồn mở; lỗi kết xuất phía client được giữ gọn trong khung xem trước để Source và Reset vẫn sử dụng được. Nút sao chép bảo toàn nguyên văn nội dung, chú thích và ký tự xuống dòng gốc. [Danh mục Prism](../frontend/prism/components.md) cũng sử dụng cùng khung này.

`CodeBlock` bổ sung màu cú pháp cho giao diện sáng và tối khi mã nguồn xuất hiện trong vùng nhìn thấy. Thành phần này sử dụng điểm vào an toàn cho trình duyệt `@omnitron-dev/lumen-ast/highlight`, nơi export `highlightCode` cùng các kiểu token literal và tải ngữ pháp ngôn ngữ được yêu cầu theo nhu cầu. Trình biên dịch TypeScript và Twoslash nằm ngoài bundle phía client. Các ngôn ngữ không xác định được giữ nguyên dạng văn bản thuần; nếu tải ngữ pháp thất bại, hệ thống sẽ hiển thị trạng thái bên cạnh toàn bộ mã nguồn.

Từ phiên bản 0.4.12, việc tô màu cú pháp không phụ thuộc vào mức tải của máy. Quá trình tách token sử dụng hạn mức đầu vào tất định: tối đa 2.500 dòng (400 dòng đầu đối với các khối lớn hơn), 2.048 ký tự mỗi dòng và tổng cộng 131.072 ký tự. Quá trình dừng lại trước dòng đầu tiên vượt quá hạn mức và giữ dòng đó cùng toàn bộ mã nguồn phía sau ở dạng văn bản thuần. Thao tác sao chép luôn giữ nguyên toàn bộ mã nguồn gốc và các ký tự kết thúc dòng.

Các khối mã cũng hỗ trợ chú thích dòng đặc biệt (`parseCodeDirectives` trong
`@omnitron-dev/lumen-ast`): `[!code highlight]`, `[!code ++]` (dòng thêm mới trong diff),
`[!code --]` (dòng bị xóa trong diff), và `[!code focus]` bên trong các chú thích
`//`, `#`, hoặc `/* */`.

## Kiểm tra kiểu được suy luận {#inspect-inferred-types}

Khối mã `typescript twoslash` yêu cầu phân tích trực tiếp từ dịch vụ ngôn ngữ TypeScript thực tế. Dấu mũ trỏ đến ký hiệu ở dòng ngay phía trên:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Chú thích ở trên được tạo ra trong quá trình build trang web này, không phải nhãn kiểu viết tay. Quá trình phân tích sử dụng các thư viện chuẩn được đóng gói cùng trình biên dịch trong một tệp ảo độc lập; nó không thực thi mã hay import các gói phụ thuộc workspace của trang web này.

## Tài liệu toán học {#mathematical-documents}

Công thức toán nội dòng như $E = mc^2$ và các phương trình hiển thị riêng dòng sử dụng KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Điểm vào phía client của trang web này import `@omnitron-dev/prism/components/research/styles.css`, vì vậy Vite sẽ xuất bản stylesheet toán học dùng chung và các phông chữ đi kèm cùng với những tài nguyên cục bộ khác. Không cần dùng CDN phông chữ.

### Môi trường toán học hình thức và tham chiếu chéo thông minh {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` hỗ trợ mười loại môi trường toán học hình thức
(`FORMAL_MATH_ENV_TYPES`: `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) với các
thuộc tính `id`, `title`, `status` (`MATH_STATUS_VALUES`: `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` và `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` và `QED_SYMBOL` điều khiển việc đánh số tự động và liên kết
chứng minh xuyên suốt các tài liệu.

Các **tham chiếu chéo thông minh** nội dòng (`@<domain>:<target>`, chẳng hạn
`@thm:spectral-decomp` hoặc `@api:CorpusGraph#resolveAnchor`) được phân tích cú pháp
bởi `parseSmartRef` và `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) rồi phân giải
trên đồ thị kho tài liệu.

Đối với bài báo khoa học, hãy đặt `pdf.paperSections` thành các ID tài liệu hoặc đường dẫn nguồn bạn muốn, sau đó chạy:

```bash
lumen pdf --outDir papers
```

Lệnh này xuất ra một tệp PDF cho mỗi tài liệu công khai được chọn bằng trình biên dịch Typst ngoại tuyến (`compileTypst(ast, options)` từ `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` cấu hình `paperSize` (mặc định `'a4'`), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` tùy chỉnh (tối đa `16` tệp / `32 MiB`), `timeoutMs` (mặc định `30_000`, tối đa `120_000`) và `signal`. Các phông chữ ngoại tuyến đi kèm gồm `NewCM10-*`, `NewCMMath-Regular.otf` và `DejaVuSansMono.ttf`; giới hạn cứng chặn mã nguồn Typst ở mức `2 MiB`, PDF xuất ra ở `64 MiB`, từng phương trình riêng lẻ ở `32 KiB` và mức độ đồng thời ở `4` worker. Thư mục đầu ra là bắt buộc; lựa chọn tài liệu công khai trống hoặc một mục `pdf.paperSections` không xác định sẽ thất bại trước khi biên dịch. ID tài liệu quyết định tên tệp PDF trong thư mục đó; đường dẫn tuyệt đối và kỹ thuật duyệt thư mục bị từ chối. Các lệnh toán học không được hỗ trợ sẽ báo lỗi tường minh. `katexMacros` của HTML không định nghĩa macro cho PDF; các khối sơ đồ giữ nguyên mã nguồn trong bản xuất PDF.

Sử dụng `lumen types --outDir generated` để xuất các TypeScript union gồm ID tài liệu công khai, tuyến đường và ID đối tượng toán học. Một kho tài liệu chủ đích để trống sẽ tạo ra các union `never`. Cả hai lệnh xuất đều từ chối khi có lỗi phân tích cú pháp và thay thế toàn bộ phiên bản tạo trước đó thông qua bộ xuất bản đã xác minh của Lumen. Nếu biên dịch thất bại, đầu ra trước đó vẫn được giữ nguyên. Hãy dùng một thư mục riêng cho mỗi lần xuất, tách biệt với đầu ra của trang tĩnh cũng như các thư mục cha hoặc con của nó.

Thư mục nguồn đã cấu hình (mặc định là `docs`) bắt buộc phải tồn tại. Thư mục này có thể trống, kể cả đối với trang web chỉ có nội dung trong `pagesDir`; thư mục trang được cấu hình tường minh cũng phải tồn tại. Thiếu thư mục là một lỗi, không phải một kho tài liệu trống.

## Chạy ví dụ cô lập {#run-an-isolated-example}

Đoạn mã JavaScript này chạy bên trong một worker trình duyệt chuyên biệt với runtime
QuickJS không cấp quyền (capability-free). Nó không có quyền truy cập mạng, DOM, hệ thống tệp
hay thông tin xác thực của máy chủ. Việc chỉnh sửa đoạn mã chỉ thay đổi ví dụ cục bộ này;
nó không gọi đến bất kỳ dịch vụ nào của Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Trình soạn thảo phía trên khởi đầu với giá trị `code` dạng literal từ widget PDX này:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Chạy biểu thức ban đầu để nhận kết quả `[2, 4, 6]`. Thay đổi hệ số nhân và chạy lại. Đặt lại biểu thức bằng cách tải lại trang. Lỗi quá thời gian hoặc biểu thức không hợp lệ sẽ hiển thị ở vùng kết quả; lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới.

Các ứng dụng muốn nhúng playground tương tác riêng có thể sử dụng `NetronPlayground`
và `executeSandboxedCode` từ `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Đọc nội dung có chiều ngang lớn {#reading-wide-content}

Khối mã, bảng, sơ đồ và danh sách ký hiệu API vẫn giữ cơ chế cuộn gốc riêng của chúng.
Thanh cuộn bên trong luôn mảnh và chỉ hiện ra khi di chuột hoặc focus bằng bàn phím
mà không làm thay đổi bố cục. Chế độ cảm ứng và tương phản cao vẫn giữ nguyên khả năng
hiển thị gốc. Dùng phím Tab để di chuyển đến khối mã, bảng hoặc sơ đồ, sau đó dùng các
phím mũi tên để cuộn; cây thư mục sử dụng các điều khiển đóng/mở sẵn có của chúng. Bản
HTML tĩnh vẫn sử dụng được bình thường mà không cần JavaScript phía client.

Trong bảng Markdown, dòng dấu gạch ngang đánh dấu các tiêu đề cột. Thêm dấu hai chấm ở cuối để căn phải cho cột số, hoặc đặt dấu hai chấm ở cả hai đầu để căn giữa. Tài liệu hướng dẫn này bao gồm bản sửa lỗi trình kết xuất Lumen giúp bảo toàn các lựa chọn căn lề đó trong HTML và PDF. Bản sao Markdown của nó giữ nguyên căn lề gốc. Bạn có thể kiểm tra bảng mẫu trong [danh sách gói](../reference/packages.md).

## Kiểm chứng kết quả {#verify-the-result}

Hãy chạy `lumen check` trong lúc biên soạn, sau đó build và kiểm tra đầu ra thực tế. Việc trình phân tích cú pháp chấp nhận một widget không chứng minh được thành phần đã đăng ký của nó đã tải thành công; hãy kiểm thử trực tiếp trong bản xem trước production. Kiểm tra khả năng điều hướng focus bằng bàn phím, màn hình hẹp và cả hai giao diện màu sáng/tối.

## Các điểm vào lập trình cho AST và UI {#programmatic-ast-and-ui}

Các công cụ build tùy chỉnh, trình soạn thảo và các island tương tác có thể sử dụng trực tiếp
trình biên dịch AST và các thành phần UI cơ bản bên dưới mà không cần gọi ra CLI:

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
nửa mở bắt đầu từ 0 (`LumenTextRange`) theo cả hai chiều (`'text'` →
`'source'` hoặc `'source'` → `'text'`), chỉ chấp nhận chuẩn hóa ký tự xuống dòng CRLF/CR → LF
và trả về `{ kind: 'unavailable', reason }` bất cứ khi nào thiếu vị trí,
văn bản đã bị biến đổi, giới hạn không hợp lệ hoặc một ranh giới tách rời một
cặp CRLF/surrogate.

| Điểm vào | Các export chính |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Xem thêm {#see-also}

- [Kiến trúc và ranh giới kiểm chứng](./architecture.md)
- [Bản trình diễn hoạt động](./showcase.md)
- [Các trường hợp sử dụng](./use-cases.md)
- [Bản build của trang này](./this-site.md)
