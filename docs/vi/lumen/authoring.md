---
id: "vi/lumen/authoring"
slug: "/vi/docs/lumen/authoring"
title: "Biên soạn tài liệu với Lumen"
description: "Viết trang Lumen với liên kết, tab, ví dụ chạy trực tiếp, công thức toán học và sơ đồ."
locale: "vi"
canonicalId: "lumen/authoring"
canonicalSha256: "335686912b764c63"
---

# Biên soạn tài liệu với Lumen {#authoring-with-lumen}

Hãy giữ cho tài liệu vẫn hữu ích ở dạng HTML tĩnh. Chỉ thêm island ở những nơi tính tương tác giúp người đọc kiểm tra kết quả.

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

Dấu gạch chéo ở đầu biến `slug` thành route tuyệt đối của trang web. Một slug tương đối được phân giải từ thư mục chứa tài liệu. Tệp `index.md` sử dụng route của thư mục cha. `id` đặt tên cho tài liệu trong kho dữ liệu (corpus) và thanh bên; nó tách biệt với route công khai.

Hãy sử dụng ID tiêu đề tường minh khi các trang khác hoặc người đọc bên ngoài phụ thuộc vào một liên kết. Các tiêu đề tự động lặp lại sẽ nhận hậu tố số duy nhất. Các ID tường minh bị trùng sẽ gây lỗi.

## Một nguồn, nhiều đối tượng đọc {#one-source-multiple-readers}

:::note{title="Giữ rõ ràng phần hợp đồng"}
Trình bày quyền sở hữu trạng thái, điều kiện tiên quyết, hành vi khi thất bại và dọn dẹp ngay cạnh ví dụ. Tính năng tìm kiếm và các bản xuất cho agent đều nhìn thấy cùng một cây tài liệu công khai.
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

Mở **Diagram source** bên dưới hình vẽ để xem đầu vào Mermaid của nó. Đây là cùng một đầu vào mà trình duyệt kết xuất.

Sơ đồ Mermaid sử dụng engine trình duyệt thực tế, bao gồm cả các bố cục ELK của nó. HTML tĩnh giữ lại mã nguồn sơ đồ dễ đọc. Client đăng ký `MermaidDiagram` và tải engine khi island trở nên khả kiến; các sơ đồ không hợp lệ sẽ hiển thị lỗi và giữ lại mã nguồn của chúng. Helper dùng chung có sẵn từ `@omnitron-dev/lumen-ast/diagrams`. Nó yêu cầu DOM của trình duyệt để kết xuất SVG; các bản xuất PDF và Markdown hiện giữ lại mã nguồn sơ đồ. Hãy đặt các nhãn có dấu câu trong dấu ngoặc kép, ví dụ `A["Infrastructure (Docker / bare-metal)"]`. Mã thoát Mermaid sử dụng `#quot;` hoặc `#40;`, không có tiền tố `&` của HTML. Trên màn hình hẹp, hãy cuộn sơ đồ theo chiều ngang hoặc mở rộng mã nguồn của nó.

## Cây thư mục {#file-trees}

Sử dụng khối cây thư mục tích hợp sẵn cho bố cục thư mục. Giữ tên tệp trong mã nội tuyến và phần mô tả bằng Markdown thông thường. Từ Lumen 0.4.8, các thư mục có mục con sử dụng điều khiển đóng/mở gốc hỗ trợ điều hướng bàn phím và mặc định ở trạng thái mở rộng.

:::filetree{title="my-service/"}
- `src/` — mã nguồn ứng dụng
  - `main.ts` — điểm vào (entry point)
  - `modules/`
    - `users.module.ts` — module tính năng
- `package.json` — các dependency và lệnh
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

Khối này được kết xuất dưới dạng HTML tĩnh. Các danh sách lồng nhau, tên tệp và chú thích vẫn có thể đọc được trong tìm kiếm, bản xuất Markdown và PDF; các tệp không phải là liên kết giả. Đây là một directive dựng (build directive) của Lumen. `ResearchEditor` của Prism bảo toàn nó dưới dạng mã nguồn mờ (opaque source); trình đọc `ResearchDocument` độc lập sẽ báo cáo một directive không xác định thay vì kết xuất cây thư mục.

## React island có chọn lọc {#selective-react-islands}

Một widget PDX khai báo các prop dạng literal. Điểm vào client của trang web đăng ký React component của nó với `LumenShell`; runtime portal dùng chung sẽ kích hoạt nó tại trigger đã khai báo.

```jsx
<ApiExplorer hydrate="load" />
```

[Trình khám phá API](../reference/api-index.mdx) của trang web này là một island đang hoạt động được hỗ trợ bởi danh mục export công khai được tạo sẵn. Phần còn lại của tài liệu vẫn được kết xuất trên máy chủ và có thể đọc được mà không cần JavaScript.

Các trigger kích hoạt được hỗ trợ là `load`, `idle`, `visible` và `interaction`. Các prop đi qua một ranh giới JSON nghiêm ngặt được chia sẻ giữa SSR và trình duyệt thông qua `@omnitron-dev/lumen-ast/islands`. Các giá trị không được hỗ trợ, vòng tham chiếu và prop quá kích thước sẽ thất bại một cách tường minh; chúng không bị chuyển đổi âm thầm sang các giá trị khác. Các biểu thức tài liệu tùy ý không phải là mã ứng dụng. Hãy import và đăng ký các component ứng dụng trong điểm vào client đáng tin cậy.

## Mã nguồn component {#component-source}

Sử dụng `ComponentExample` từ `@omnitron-dev/lumen-ui/blocks` để giữ một bản xem trước React đáng tin cậy ngay cạnh đúng module triển khai nó:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Yêu cầu phiên bản"}
`ComponentExample`, phần đóng/mở Source gốc và điều khiển Reset có sẵn từ Lumen 0.4.8. Cơ chế cô lập lỗi xem trước, tô sáng cú pháp tăng dần và entry `@omnitron-dev/lumen-ast/highlight` yêu cầu Lumen 0.4.9 trở lên.
:::

Source sử dụng phần đóng/mở gốc và vẫn đọc được trước khi hydrate. Reset gắn kết lại (remount) bản xem trước trong khi vẫn giữ Source mở; lỗi kết xuất phía client sẽ nằm gọn trong phần xem trước để Source và Reset vẫn khả dụng. Điều khiển sao chép giữ nguyên văn bản, chú thích và các ký tự xuống dòng gốc. [Danh mục Prism](../frontend/prism/components.md) sử dụng cùng một khung này.

`CodeBlock` thêm màu cú pháp sáng và tối khi mã nguồn của nó trở nên khả kiến. Nó sử dụng entry an toàn cho trình duyệt `@omnitron-dev/lumen-ast/highlight`, nơi xuất `highlightCode` và các kiểu token literal, đồng thời tải ngữ pháp ngôn ngữ được yêu cầu theo nhu cầu. Trình biên dịch TypeScript và Twoslash nằm ngoài bundle phía client. Các ngôn ngữ không xác định vẫn giữ ở dạng văn bản thuần túy; quá trình tải xuống ngữ pháp thất bại sẽ hiển thị trạng thái bên cạnh toàn bộ mã nguồn.

Từ phiên bản 0.4.12, màu cú pháp không phụ thuộc vào tải của máy. Quá trình phân tách token sử dụng ngân sách đầu vào xác định: tối đa 2.500 dòng (400 dòng đầu tiên cho các khối lớn hơn), 2.048 ký tự mỗi dòng và tổng cộng 131.072 ký tự. Nó dừng lại trước dòng đầu tiên vượt quá ngân sách và giữ dòng đó cùng toàn bộ mã nguồn theo sau ở dạng văn bản thuần túy. Việc sao chép luôn giữ lại đầy đủ mã nguồn và ký tự kết thúc dòng gốc.

## Kiểm tra kiểu được suy luận {#inspect-inferred-types}

Một khối mã `typescript twoslash` yêu cầu phân tích từ dịch vụ ngôn ngữ TypeScript thực tế. Dấu mũ (`^`) trỏ đến biểu tượng ở dòng ngay trước đó:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Chú thích ở trên được tạo trong quá trình build trang web này. Đây không phải là nhãn kiểu được viết thủ công. Quá trình phân tích sử dụng các thư viện chuẩn được đóng gói của trình biên dịch trong một tệp ảo độc lập; nó không thực thi mã hoặc import các workspace dependency của trang web này.

## Tài liệu toán học {#mathematical-documents}

Toán học nội tuyến chẳng hạn như $E = mc^2$ và các phương trình hiển thị riêng dòng sử dụng KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Điểm vào client của trang web này import `@omnitron-dev/prism/components/research/styles.css`, vì vậy Vite phát hành stylesheet toán học dùng chung và các phông chữ của nó cùng với các tài nguyên cục bộ khác. Không cần CDN phông chữ.

Đối với một bài báo khoa học, hãy đặt `pdf.paperSections` thành các ID tài liệu hoặc đường dẫn nguồn bạn muốn, sau đó chạy:

```bash
lumen pdf --outDir papers
```

Lệnh này ghi một tệp PDF cho mỗi tài liệu công khai đã chọn bằng trình biên dịch Typst ngoại tuyến. Thư mục đầu ra là bắt buộc; lựa chọn công khai trống hoặc một mục `pdf.paperSections` không xác định sẽ thất bại trước khi biên dịch. Các ID tài liệu quyết định tên tệp PDF trong thư mục đó; đường dẫn tuyệt đối và kỹ thuật traversal bị từ chối. Các lệnh toán học không được hỗ trợ sẽ thất bại tường minh. `katexMacros` của HTML không định nghĩa macro cho PDF; các khối sơ đồ giữ lại mã nguồn của chúng trong đầu ra PDF.

Sử dụng `lumen types --outDir generated` để xuất các TypeScript union gồm ID tài liệu công khai, route và ID đối tượng toán học. Một kho dữ liệu cố tình để trống sẽ tạo ra các union `never`. Cả hai lệnh xuất đều từ chối lỗi phân tích cú pháp và thay thế toàn bộ bản tạo trước đó thông qua trình phát hành đã xác minh của Lumen. Quá trình biên dịch thất bại sẽ giữ nguyên đầu ra trước đó. Hãy sử dụng một thư mục chuyên dụng cho mỗi lần xuất, tách biệt với đầu ra của trang tĩnh và các thư mục cha hoặc con của nó.

Thư mục nguồn đã cấu hình (mặc định là `docs`) phải tồn tại. Nó có thể trống, bao gồm cả trang web chỉ có nội dung trong `pagesDir`; thư mục trang được cấu hình tường minh cũng phải tồn tại. Một thư mục bị thiếu là một lỗi, không phải một kho dữ liệu trống.

## Chạy ví dụ cô lập {#run-an-isolated-example}

Đoạn mã JavaScript này chạy bên trong một worker trình duyệt chuyên dụng với runtime QuickJS không cấp quyền (capability-free). Nó không có mạng, DOM, hệ thống tệp hay thông tin xác thực của máy chủ. Việc chỉnh sửa đoạn mã chỉ thay đổi ví dụ cục bộ này; nó không gọi bất kỳ dịch vụ Omnitron nào.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Trình soạn thảo ở trên bắt đầu với giá trị `code` dạng literal từ widget PDX này:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Chạy biểu thức ban đầu để tạo ra `[2, 4, 6]`. Thay đổi hệ số nhân và chạy lại. Đặt lại biểu thức bằng cách tải lại trang. Lỗi quá thời gian hoặc biểu thức không hợp lệ sẽ xuất hiện trong vùng kết quả; lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới.

## Đọc nội dung có chiều rộng lớn {#reading-wide-content}

Mã nguồn, bảng, sơ đồ và danh sách biểu tượng API giữ nguyên thanh cuộn gốc riêng của chúng. Các thanh cuộn bên trong vẫn mỏng và chỉ hiển thị khi di chuột hoặc lấy tiêu điểm bàn phím mà không làm thay đổi bố cục. Chế độ cảm ứng và độ tương phản cao giữ nguyên khả năng hiển thị gốc. Sử dụng phím Tab để đi tới khối mã, bảng hoặc sơ đồ, sau đó dùng các phím mũi tên để cuộn; cây thư mục sử dụng các điều khiển đóng/mở hiện có của chúng. HTML tĩnh vẫn có thể sử dụng được mà không cần JavaScript phía client.

Trong bảng Markdown, dòng gạch ngang đánh dấu các tiêu đề cột. Thêm dấu hai chấm ở cuối để căn phải một cột số, hoặc dấu hai chấm ở cả hai đầu để căn giữa. Tài liệu hướng dẫn này mang bản sửa lỗi trình kết xuất của Lumen giúp bảo toàn các lựa chọn căn lề đó trong HTML và PDF. Bản sao Markdown của nó vẫn giữ nguyên căn lề gốc. Bạn có thể kiểm tra bảng trong [danh sách gói](../reference/packages.md).

## Xác minh kết quả {#verify-the-result}

Chạy `lumen check` trong khi biên soạn, sau đó build và kiểm tra đầu ra thực tế. Việc trình phân tích cú pháp chấp nhận một widget không phải là bằng chứng cho thấy component đã đăng ký của nó đã được tải; hãy kiểm thử nó trong bản xem trước production. Kiểm tra tiêu điểm bàn phím, khung nhìn hẹp và cả hai giao diện màu.

## Entry point AST và UI lập trình {#programmatic-ast-and-ui}

Các công cụ build tùy chỉnh, trình soạn thảo và island tương tác có thể sử dụng trực tiếp trình biên dịch AST và các thành phần gốc UI bên dưới mà không cần gọi CLI qua shell:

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

`projectTextRange(input, leaf, rendered, space, range)` ánh xạ các phạm vi UTF-16 nửa mở bắt đầu từ 0 (`LumenTextRange`) theo cả hai chiều (`'text'` → `'source'` hoặc `'source'` → `'text'`), chỉ chấp nhận chuẩn hóa kết thúc dòng CRLF/CR → LF và trả về `{ kind: 'unavailable', reason }` bất cứ khi nào thiếu vị trí, văn bản đã bị biến đổi, giới hạn không hợp lệ hoặc một ranh giới chia cắt cặp CRLF/surrogate.

| Entry point | Các export chính |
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

- [Kiến trúc và ranh giới xác minh](./architecture.md)
- [Bản trình diễn hoạt động](./showcase.md)
- [Các trường hợp sử dụng](./use-cases.md)
- [Quá trình build của trang web này](./this-site.md)
