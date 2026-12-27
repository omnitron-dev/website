---
id: "vi/lumen/authoring"
slug: "/vi/docs/lumen/authoring"
title: "Soạn thảo tài liệu với Lumen"
description: "Viết trang Lumen với liên kết, tab, ví dụ chạy được, công thức toán học và biểu đồ."
locale: "vi"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Soạn thảo tài liệu với Lumen {#authoring-with-lumen}

Hãy giữ tài liệu hữu ích dưới dạng HTML tĩnh. Chỉ thêm island ở những nơi tương tác giúp người đọc kiểm tra kết quả.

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

Dấu gạch chéo ở đầu biến `slug` thành một route tuyệt đối trên trang web. Slug tương đối được phân giải dựa trên thư mục chứa tài liệu. Tệp `index.md` sử dụng route của thư mục cha. `id` đặt tên cho tài liệu trong kho dữ liệu (corpus) và thanh bên (sidebar); nó tách biệt với route công khai.

Hãy sử dụng ID tiêu đề tường minh khi các trang khác hoặc người đọc bên ngoài phụ thuộc vào liên kết đó. Các tiêu đề tự động bị trùng lặp sẽ nhận hậu tố số duy nhất. Việc trùng lặp ID tường minh sẽ bị coi là lỗi.

## Một nguồn, nhiều đối tượng đọc {#one-source-multiple-readers}

:::note{title="Hiển thị rõ ràng các cam kết"}
Nêu rõ quyền sở hữu, điều kiện tiên quyết, hành vi khi gặp lỗi và cách dọn dẹp ngay bên cạnh ví dụ. Công cụ tìm kiếm và bản xuất cho agent đều đọc cùng một cây tài liệu công khai.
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

Mở **Diagram source** bên dưới hình vẽ để xem mã nguồn Mermaid đầu vào. Đây chính là đầu vào mà trình duyệt dùng để kết xuất.

Biểu đồ Mermaid sử dụng công cụ kết xuất thực trên trình duyệt, bao gồm cả bố cục ELK của nó. HTML tĩnh vẫn giữ lại mã nguồn biểu đồ ở dạng đọc được. Phía client đăng ký `MermaidDiagram` và tải công cụ này khi island xuất hiện trong vùng nhìn thấy; biểu đồ không hợp lệ sẽ hiển thị lỗi và giữ nguyên mã nguồn. Tiện ích dùng chung có sẵn tại `@omnitron-dev/lumen-ast/diagrams`. Nó yêu cầu DOM của trình duyệt để kết xuất SVG; các bản xuất PDF và Markdown hiện tại giữ nguyên mã nguồn biểu đồ. Hãy đặt các nhãn có dấu câu trong dấu ngoặc kép, ví dụ `A["Infrastructure (Docker / bare-metal)"]`. Mã thoát (escape code) trong Mermaid sử dụng `#quot;` hoặc `#40;`, không có tiền tố `&` của HTML. Trên màn hình hẹp, hãy cuộn ngang biểu đồ hoặc mở rộng mã nguồn của nó.

## Cây thư mục {#file-trees}

Sử dụng khối cây thư mục tích hợp sẵn cho bố cục thư mục. Giữ tên tệp dưới dạng mã nội tuyến (inline code) và phần mô tả bằng Markdown thông thường. Từ Lumen 0.4.8, các thư mục có mục con sử dụng điều khiển đóng/mở gốc hỗ trợ điều hướng bằng bàn phím và mặc định ở trạng thái mở rộng.

:::filetree{title="my-service/"}
- `src/` — mã nguồn ứng dụng
  - `main.ts` — điểm khởi chạy
  - `modules/`
    - `users.module.ts` — mô-đun tính năng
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

Khối này kết xuất thành HTML tĩnh. Các danh sách lồng nhau, tên tệp và chú thích vẫn đọc được trong tìm kiếm, bản xuất Markdown và PDF; các tệp không phải là liên kết giả. Đây là một directive ở bước build của Lumen. Prism ResearchEditor giữ nguyên nó dưới dạng mã nguồn mờ (opaque source); trình đọc ResearchDocument độc lập sẽ báo là directive không xác định thay vì kết xuất cây thư mục.

## React island có chọn lọc {#selective-react-islands}

Một widget PDX khai báo các prop dạng literal. Tệp khởi chạy phía client của trang web đăng ký component React của nó với `LumenShell`; runtime portal dùng chung sẽ kích hoạt component đó theo trigger đã khai báo.

```jsx
<ApiExplorer hydrate="load" />
```

Trang [trình khám phá API](../reference/api-index.mdx) của trang web này là một island đang hoạt động, được hỗ trợ bởi danh mục các thành phần export công khai được tạo tự động. Phần còn lại của tài liệu vẫn được kết xuất trên server và đọc được mà không cần JavaScript.

Các trigger kích hoạt được hỗ trợ là `load`, `idle`, `visible` và `interaction`.
Các prop đi qua ranh giới JSON nghiêm ngặt được chia sẻ giữa SSR và trình duyệt thông qua
`@omnitron-dev/lumen-ast/islands`. Các giá trị không được hỗ trợ, tham chiếu vòng (cycle) và prop quá kích thước sẽ báo lỗi tường minh; chúng không bị âm thầm chuyển đổi sang giá trị khác. Các biểu thức tùy ý trong tài liệu không phải là mã ứng dụng. Hãy import và đăng ký các component của ứng dụng trong tệp khởi chạy phía client đáng tin cậy.

## Mã nguồn component {#component-source}

Sử dụng `ComponentExample` từ `@omnitron-dev/lumen-ui/blocks` để đặt bản xem trước React đáng tin cậy ngay bên cạnh chính xác mô-đun cài đặt nó:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Yêu cầu phiên bản"}
`ComponentExample`, phần đóng/mở Source gốc và nút điều khiển Reset có sẵn từ Lumen 0.4.8. Tính năng cô lập lỗi bản xem trước, tô sáng cú pháp tăng dần (progressive syntax highlighting) và entry point `@omnitron-dev/lumen-ast/highlight` yêu cầu Lumen 0.4.9 trở lên.
:::

Source sử dụng phần tử đóng/mở gốc và vẫn đọc được trước khi hydrate. Reset gắn lại (remount) bản xem trước trong khi vẫn giữ phần mã nguồn mở; lỗi kết xuất phía client được giữ lại trong khung xem trước để Source và Reset vẫn khả dụng. Nút sao chép giữ nguyên văn bản gốc, chú thích và ký tự xuống dòng. [Danh mục Prism](../frontend/prism/components.md) cũng sử dụng chính khung này.

`CodeBlock` bổ sung màu sắc cú pháp cho chế độ sáng và tối khi mã nguồn của nó xuất hiện trong vùng nhìn thấy. Nó sử dụng entry point an toàn cho trình duyệt `@omnitron-dev/lumen-ast/highlight`, nơi export `highlightCode` cùng các kiểu token literal và tải ngữ pháp ngôn ngữ được yêu cầu theo nhu cầu. Trình biên dịch TypeScript và Twoslash không nằm trong bundle phía client. Các ngôn ngữ không xác định được giữ nguyên là văn bản thuần túy; việc tải ngữ pháp thất bại sẽ hiển thị trạng thái bên cạnh toàn bộ mã nguồn.

Từ phiên bản 0.4.12, màu sắc cú pháp không phụ thuộc vào mức tải của máy. Quá trình phân tách token sử dụng hạn mức đầu vào xác định (deterministic): tối đa 2.500 dòng (400 dòng đầu tiên đối với các khối lớn hơn), 2.048 ký tự mỗi dòng và tổng cộng 131.072 ký tự. Nó dừng lại trước dòng đầu tiên vượt quá hạn mức và giữ dòng đó cùng toàn bộ mã nguồn theo sau dưới dạng văn bản thuần túy. Việc sao chép luôn giữ lại đầy đủ mã nguồn gốc và các ký tự kết thúc dòng.

## Kiểm tra kiểu dữ liệu suy luận {#inspect-inferred-types}

Một khối mã `typescript twoslash` yêu cầu phân tích từ dịch vụ ngôn ngữ TypeScript thực tế. Dấu mũ (`^`) trỏ đến biểu tượng (symbol) ở dòng ngay phía trên:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Chú thích ở trên được tạo trong quá trình build trang web này. Nó không phải là nhãn kiểu dữ liệu viết tay. Quá trình phân tích sử dụng các thư viện chuẩn đi kèm của trình biên dịch trong một tệp ảo độc lập; nó không thực thi mã hay import các gói phụ thuộc workspace của trang web này.

## Tài liệu toán học {#mathematical-documents}

Công thức toán học nội tuyến chẳng hạn như $E = mc^2$ và các phương trình hiển thị riêng dòng sử dụng KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Tệp khởi chạy phía client của trang web này import `@omnitron-dev/prism/components/research/styles.css`, do đó Vite xuất bản stylesheet toán học dùng chung và các phông chữ của nó cùng với các tài nguyên cục bộ khác. Không cần CDN phông chữ.

Đối với một bài báo khoa học, hãy đặt `pdf.paperSections` thành các ID tài liệu hoặc đường dẫn nguồn bạn muốn, sau đó chạy:

```bash
lumen pdf --outDir papers
```

Lệnh này ghi một tệp PDF cho mỗi tài liệu công khai được chọn bằng trình biên dịch Typst ngoại tuyến. Thư mục đầu ra là bắt buộc; lựa chọn công khai rỗng hoặc mục `pdf.paperSections` không xác định sẽ báo lỗi trước khi biên dịch. ID tài liệu quyết định tên tệp PDF trong thư mục đó; đường dẫn tuyệt đối và truy cập vượt cấp thư mục (traversal) sẽ bị từ chối. Các lệnh toán học không được hỗ trợ sẽ báo lỗi tường minh. `katexMacros` của HTML không định nghĩa macro cho PDF; các khối biểu đồ giữ nguyên mã nguồn trong đầu ra PDF.

Sử dụng `lumen types --outDir generated` để xuất các kiểu union TypeScript gồm ID tài liệu công khai, route và ID đối tượng toán học. Một kho dữ liệu cố ý để trống sẽ tạo ra các union `never`. Cả hai lệnh xuất đều từ chối lỗi phân tích cú pháp và thay thế toàn bộ kết quả tạo trước đó thông qua trình xuất bản đã xác minh của Lumen. Quá trình biên dịch thất bại sẽ giữ nguyên đầu ra trước đó. Hãy sử dụng một thư mục riêng cho mỗi lần xuất, tách biệt với đầu ra của trang web tĩnh cũng như các thư mục cha hoặc thư mục con của nó.

Thư mục nguồn được cấu hình (mặc định là `docs`) bắt buộc phải tồn tại. Nó có thể trống, bao gồm cả trường hợp trang web chỉ có nội dung trong `pagesDir`; một thư mục trang được cấu hình tường minh cũng phải tồn tại. Thư mục bị thiếu là một lỗi, không phải một kho dữ liệu trống.

## Chạy một ví dụ cô lập {#run-an-isolated-example}

Đoạn mã JavaScript này chạy bên trong một worker chuyên biệt của trình duyệt với runtime QuickJS không có quyền truy cập tài nguyên (capability-free). Nó không có mạng, DOM, hệ thống tệp hay thông tin xác thực của máy chủ. Việc chỉnh sửa đoạn mã chỉ thay đổi ví dụ cục bộ này; nó không gọi đến bất kỳ dịch vụ Omnitron nào.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Trình soạn thảo phía trên bắt đầu với giá trị `code` literal từ widget PDX này:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Chạy biểu thức ban đầu để tạo ra `[2, 4, 6]`. Thay đổi hệ số nhân và chạy lại. Đặt lại biểu thức bằng cách tải lại trang. Lỗi hết thời gian chờ (timeout) hoặc biểu thức không hợp lệ sẽ xuất hiện trong vùng kết quả; lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới.

## Đọc nội dung có chiều rộng lớn {#reading-wide-content}

Mã nguồn, bảng biểu, biểu đồ và danh sách ký hiệu API giữ nguyên cơ chế cuộn gốc của riêng chúng. Thanh cuộn bên trong luôn mảnh và chỉ hiện ra khi di chuột qua hoặc focus bằng bàn phím mà không làm thay đổi bố cục. Chế độ cảm ứng và độ tương phản cao vẫn giữ nguyên hiển thị gốc. Sử dụng phím Tab để đi đến khối mã, bảng hoặc biểu đồ, sau đó dùng các phím mũi tên để cuộn; cây thư mục sử dụng các điều khiển đóng/mở hiện có của chúng. HTML tĩnh vẫn sử dụng được mà không cần JavaScript phía client.

Trong bảng Markdown, dòng dấu gạch ngang đánh dấu các tiêu đề cột. Thêm dấu hai chấm ở cuối để căn phải một cột số, hoặc dấu hai chấm ở cả hai đầu để căn giữa. Tài liệu hướng dẫn này áp dụng bản sửa lỗi trình kết xuất Lumen giúp bảo toàn các lựa chọn căn lề đó trong HTML và PDF. Bản phản chiếu Markdown của nó giữ nguyên căn lề gốc. Bạn có thể kiểm tra bảng trong [danh sách gói](../reference/packages.md).

## Xác minh kết quả {#verify-the-result}

Chạy `lumen check` trong khi soạn thảo, sau đó build và kiểm tra đầu ra thực tế. Việc trình phân tích cú pháp chấp nhận một widget không phải là bằng chứng cho thấy component đã đăng ký của nó đã được tải; hãy thử nghiệm trực tiếp nó trong bản xem trước production. Kiểm tra khả năng điều hướng focus bằng bàn phím, khung nhìn hẹp và cả hai giao diện màu.

## Các entry point AST và UI dùng trong lập trình {#programmatic-ast-and-ui}

Các công cụ build tùy chỉnh, trình soạn thảo và interactive island có thể sử dụng trực tiếp trình biên dịch AST bên dưới cùng các thành phần UI cơ bản mà không cần gọi CLI qua shell:

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Entry point | Các thành phần export chính |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Xem thêm {#see-also}

- [Kiến trúc và ranh giới xác minh](./architecture.md)
- [Trình diễn tính năng hoạt động](./showcase.md)
- [Các trường hợp sử dụng](./use-cases.md)
- [Quá trình build trang web này](./this-site.md)
