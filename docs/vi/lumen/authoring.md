---
id: "vi/lumen/authoring"
slug: "/vi/docs/lumen/authoring"
title: "Soạn thảo tài liệu với Lumen"
description: "Viết trang Lumen với liên kết, thẻ tab, ví dụ có thể chạy trực tiếp, công thức toán học và sơ đồ."
locale: "vi"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Soạn thảo tài liệu với Lumen {#authoring-with-lumen}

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

Dấu gạch chéo ở đầu biến `slug` thành một route tuyệt đối trên trang. Một slug tương đối sẽ được phân giải từ thư mục chứa tài liệu. Tệp `index.md` sử dụng route cha của nó. `id` đặt tên cho tài liệu trong kho dữ liệu và thanh bên; nó tách biệt với route công khai.

Hãy sử dụng ID tiêu đề tường minh khi các trang khác hoặc người đọc bên ngoài phụ thuộc vào liên kết đó. Các tiêu đề tự động bị lặp sẽ nhận hậu tố số duy nhất. Các ID tường minh bị trùng sẽ gây lỗi.

## Một nguồn, nhiều trình đọc {#one-source-multiple-readers}

:::note{title="Giữ hợp đồng hiển thị rõ ràng"}
Hãy nêu rõ quyền sở hữu trạng thái, điều kiện tiên quyết, hành vi khi lỗi và bước dọn dẹp ngay bên cạnh ví dụ. Kết quả tìm kiếm và bản xuất cho agent đều nhìn thấy cùng một cây tài liệu công khai.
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

Mở mục **Diagram source** bên dưới hình vẽ để xem mã nguồn Mermaid đầu vào. Đây chính là đầu vào mà trình duyệt dùng để kết xuất.

Các sơ đồ Mermaid sử dụng engine trình duyệt thực thụ, bao gồm cả bố cục ELK. HTML tĩnh giữ lại mã nguồn sơ đồ ở dạng đọc được. Phía client đăng ký `MermaidDiagram` và tải engine khi island hiển thị trong khung nhìn; sơ đồ không hợp lệ sẽ báo lỗi và giữ nguyên mã nguồn. Hàm trợ giúp dùng chung được cung cấp từ `@omnitron-dev/lumen-ast/diagrams`. Hàm này yêu cầu DOM của trình duyệt để kết xuất SVG; các bản xuất PDF và Markdown hiện giữ lại mã nguồn sơ đồ. Hãy đặt các nhãn có dấu câu trong dấu ngoặc kép, ví dụ `A["Infrastructure (Docker / bare-metal)"]`. Mã thoát của Mermaid dùng `#quot;` hoặc `#40;`, không có tiền tố `&` của HTML. Trên màn hình hẹp, hãy cuộn ngang sơ đồ hoặc mở rộng phần mã nguồn của nó.

## Cây thư mục {#file-trees}

Sử dụng khối cây thư mục tích hợp sẵn để trình bày bố cục thư mục. Giữ tên tệp trong mã nội tuyến và phần mô tả bằng Markdown thông thường. Từ phiên bản Lumen 0.4.8, các thư mục có mục con sử dụng điều khiển đóng/mở gốc có thể truy cập bằng bàn phím và mặc định ở trạng thái mở.

:::filetree{title="my-service/"}
- `src/` — mã nguồn ứng dụng
  - `main.ts` — điểm khởi chạy
  - `modules/`
    - `users.module.ts` — module tính năng
- `package.json` — các gói phụ thuộc và lệnh
:::

Sao chép đoạn Markdown sau để tái tạo cây thư mục này:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Khối này được kết xuất thành HTML tĩnh. Các danh sách lồng nhau, tên tệp và chú thích vẫn đọc được trong tìm kiếm, bản xuất Markdown và PDF; các tệp không phải là liên kết giả. Đây là một directive biên dịch của Lumen. Prism ResearchEditor giữ nguyên nó dưới dạng mã nguồn mờ; trình đọc ResearchDocument độc lập sẽ báo directive không xác định thay vì kết xuất thành cây thư mục.

## React island có chọn lọc {#selective-react-islands}

Một widget PDX khai báo các prop dạng hằng. Điểm vào client của trang đăng ký component React tương ứng với `LumenShell`; runtime portal dùng chung sẽ kích hoạt nó tại điều kiện kích hoạt đã khai báo.

```jsx
<ApiExplorer hydrate="load" />
```

Trang [Trình khám phá API](../reference/api-index.mdx) của trang web này là một island đang hoạt động, được hỗ trợ bởi danh mục export công khai được tạo tự động. Phần còn lại của tài liệu vẫn được kết xuất phía máy chủ và có thể đọc được mà không cần JavaScript.

Các điều kiện kích hoạt được hỗ trợ gồm `load`, `idle`, `visible` và `interaction`.
Các prop đi qua ranh giới JSON nghiêm ngặt được dùng chung giữa SSR và trình duyệt thông qua
`@omnitron-dev/lumen-ast/islands`. Những giá trị không được hỗ trợ, tham chiếu vòng và prop quá kích thước sẽ báo lỗi tường minh; chúng không bị âm thầm chuyển đổi sang giá trị khác. Các biểu thức tùy ý trong tài liệu không phải là mã ứng dụng. Hãy import và đăng ký các component ứng dụng trong điểm vào client đáng tin cậy.

## Mã nguồn component {#component-source}

Sử dụng `ComponentExample` từ `@omnitron-dev/lumen-ui/blocks` để đặt bản xem trước React đáng tin cậy bên cạnh chính module cài đặt nó:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Yêu cầu phiên bản"}
`ComponentExample`, phần đóng/mở Source gốc và điều khiển Reset có sẵn từ Lumen 0.4.8. Tính năng cô lập lỗi bản xem trước, tô sáng cú pháp tăng dần và điểm vào `@omnitron-dev/lumen-ast/highlight` yêu cầu Lumen 0.4.9 trở lên.
:::

Mục Source sử dụng phần tử đóng/mở gốc và vẫn đọc được trước khi hydrate. Nút Reset gắn lại bản xem trước trong khi vẫn giữ phần mã nguồn mở; lỗi kết xuất phía client bị giữ lại trong khung xem trước để Source và Reset vẫn khả dụng. Nút sao chép giữ nguyên văn bản gốc, chú thích và các ký tự xuống dòng. [Danh mục Prism](../frontend/prism/components.md) cũng sử dụng khung này.

`CodeBlock` bổ sung màu cú pháp sáng và tối khi phần mã nguồn xuất hiện trong khung nhìn. Nó sử dụng điểm vào an toàn cho trình duyệt `@omnitron-dev/lumen-ast/highlight`, nơi export `highlightCode` cùng các kiểu token dạng hằng và tải ngữ pháp ngôn ngữ theo yêu cầu. Trình biên dịch TypeScript và Twoslash vẫn nằm ngoài bundle phía client. Ngôn ngữ không xác định được giữ nguyên dạng văn bản thuần; nếu tải ngữ pháp thất bại, một trạng thái sẽ hiển thị bên cạnh toàn bộ mã nguồn.

Từ phiên bản 0.4.12, màu cú pháp không còn phụ thuộc vào mức tải của máy. Quá trình tách token sử dụng hạn mức đầu vào xác định: tối đa 2.500 dòng (400 dòng đầu đối với các khối lớn hơn), 2.048 ký tự mỗi dòng và tổng cộng 131.072 ký tự. Nó dừng lại trước dòng đầu tiên vượt quá hạn mức và giữ dòng đó cùng toàn bộ phần mã nguồn tiếp theo dưới dạng văn bản thuần. Thao tác sao chép luôn giữ nguyên toàn bộ mã nguồn gốc và ký tự kết thúc dòng.

## Kiểm tra kiểu được suy luận {#inspect-inferred-types}

Khối mã `typescript twoslash` yêu cầu phân tích từ dịch vụ ngôn ngữ TypeScript thực tế. Dấu mũ trỏ vào ký hiệu ở dòng liền trước:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Chú thích ở trên được tạo trong quá trình build trang web này. Đây không phải nhãn kiểu viết tay. Quá trình phân tích sử dụng các thư viện chuẩn đi kèm của trình biên dịch trong một tệp ảo độc lập; nó không thực thi mã cũng không import các gói phụ thuộc workspace của trang web này.

## Tài liệu toán học {#mathematical-documents}

Biểu thức toán học nội tuyến như $E = mc^2$ và các phương trình hiển thị khối sử dụng KaTeX:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Điểm vào client của trang này import `@omnitron-dev/prism/components/research/styles.css`, do đó Vite xuất bản stylesheet toán học dùng chung và các phông chữ của nó cùng với các tài nguyên cục bộ khác. Không cần CDN phông chữ.

Đối với một bài báo khoa học, hãy đặt `pdf.paperSections` thành các ID tài liệu hoặc đường dẫn nguồn bạn muốn, sau đó chạy:

```bash
lumen pdf --outDir papers
```

Lệnh này ghi một tệp PDF cho mỗi tài liệu công khai được chọn bằng trình biên dịch Typst ngoại tuyến. Tham số thư mục đầu ra là bắt buộc; danh sách chọn công khai rỗng hoặc mục `pdf.paperSections` không xác định sẽ báo lỗi trước khi biên dịch. ID tài liệu quyết định tên tệp PDF bên trong thư mục đó; đường dẫn tuyệt đối và truy cập vượt cấp thư mục đều bị từ chối. Các lệnh toán học không được hỗ trợ sẽ báo lỗi tường minh. `katexMacros` của HTML không định nghĩa macro cho PDF; các khối sơ đồ giữ lại mã nguồn của chúng trong đầu ra PDF.

Sử dụng `lumen types --outDir generated` để xuất các kiểu union TypeScript gồm ID tài liệu công khai, route và ID đối tượng toán học. Một kho tài liệu cố ý để trống sẽ tạo ra các union `never`. Cả hai lệnh xuất đều từ chối lỗi phân tích cú pháp và thay thế toàn bộ bản sinh trước đó thông qua trình xuất bản đã xác minh của Lumen. Nếu biên dịch thất bại, kết quả đầu ra trước đó sẽ được giữ nguyên. Hãy dùng một thư mục riêng cho mỗi lần xuất, tách biệt với thư mục đầu ra của trang tĩnh cũng như các thư mục cha hoặc con của nó.

Thư mục nguồn đã cấu hình (mặc định là `docs`) bắt buộc phải tồn tại. Thư mục này có thể trống, kể cả với một trang chỉ có nội dung trong `pagesDir`; một thư mục pages được cấu hình tường minh cũng phải tồn tại. Thiếu thư mục là một lỗi, không phải một kho tài liệu rỗng.

## Chạy ví dụ cô lập {#run-an-isolated-example}

Đoạn mã JavaScript này chạy bên trong một worker riêng biệt của trình duyệt với runtime QuickJS không có quyền truy cập tài nguyên. Nó không có mạng, DOM, hệ thống tệp hay thông tin xác thực của máy chủ. Việc chỉnh sửa đoạn mã chỉ thay đổi ví dụ cục bộ này; nó không gọi bất kỳ dịch vụ Omnitron nào.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Trình soạn thảo ở trên khởi đầu với giá trị hằng `code` từ widget PDX này:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Chạy biểu thức ban đầu để tạo ra `[2, 4, 6]`. Thay đổi hệ số nhân rồi chạy lại. Đặt lại biểu thức bằng cách tải lại trang. Lỗi quá thời gian hoặc biểu thức không hợp lệ sẽ hiển thị trong vùng kết quả; lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới hoàn toàn.

## Đọc nội dung có chiều rộng lớn {#reading-wide-content}

Mã nguồn, bảng biểu, sơ đồ và danh sách ký hiệu API đều giữ cơ chế cuộn gốc riêng.
Thanh cuộn bên trong giữ kích thước mảnh và chỉ hiện ra khi di chuột hoặc focus bằng bàn phím mà không làm xô lệch bố cục. Chế độ cảm ứng và độ tương phản cao giữ nguyên hiển thị gốc. Dùng phím Tab để di chuyển tới khối mã, bảng hoặc sơ đồ, sau đó dùng các phím mũi tên để cuộn; cây thư mục sử dụng các điều khiển đóng/mở sẵn có. HTML tĩnh vẫn sử dụng được mà không cần JavaScript phía client.

Trong bảng Markdown, dòng gạch ngang đánh dấu các tiêu đề cột. Thêm dấu hai chấm ở cuối để căn phải một cột số, hoặc thêm dấu hai chấm ở cả hai đầu để căn giữa. Tài liệu hướng dẫn này bao gồm bản sửa lỗi trình kết xuất Lumen giúp bảo toàn các tùy chọn căn lề đó trong HTML và PDF. Bản sao Markdown của nó cũng giữ nguyên cách căn lề gốc. Bạn có thể kiểm tra bảng này trong [danh sách gói](../reference/packages.md).

## Kiểm chứng kết quả {#verify-the-result}

Chạy `lumen check` trong quá trình soạn thảo, sau đó build và kiểm tra đầu ra thực tế. Việc trình phân tích cú pháp chấp nhận một widget không phải là bằng chứng cho thấy component đã đăng ký của nó đã được tải; hãy kiểm thử trực tiếp trong bản xem trước production. Kiểm tra điều hướng focus bằng bàn phím, khung nhìn hẹp và cả hai giao diện màu.


## Xem thêm {#see-also}

- [Kiến trúc và ranh giới kiểm chứng](./architecture.md)
- [Trang trình diễn tính năng](./showcase.md)
- [Các trường hợp sử dụng](./use-cases.md)
- [Quy trình build của trang này](./this-site.md)
