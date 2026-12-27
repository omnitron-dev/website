---
id: "vi/lumen/overview"
slug: "/vi/docs/lumen/overview"
title: "Tổng quan về Lumen"
description: "Xây dựng trang tài liệu tĩnh với Lumen và chọn các gói phù hợp cho ấn phẩm của bạn."
locale: "vi"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen là trình biên dịch và hệ thống xuất bản tài liệu của Omnitron. Hệ thống chuyển đổi một kho tài liệu Markdown và PDX thành HTML tĩnh, chỉ mục tìm kiếm cục bộ, bản sao chiếu Markdown và các tệp xuất để agent có thể đọc. Cây tài liệu có kiểu và đồ thị kho tài liệu liên kết các đầu ra đó với các route, tiêu đề, tham chiếu và siêu dữ liệu quyền truy cập.

Bạn có thể sử dụng Lumen cho trang tài liệu sản phẩm, cơ sở tri thức kỹ thuật, hoặc một ấn phẩm kỹ thuật cần cả trang đọc trực quan lẫn khả năng tái sử dụng có cấu trúc. Các React island bổ sung ví dụ tương tác ở những nơi hữu ích. Trang web này áp dụng hướng tiếp cận đó với các thành phần Prism; một tài liệu thông thường vẫn đọc được trước khi các thành phần điều khiển tương tác tải xong.

## Bắt đầu từ câu hỏi bạn cần giải đáp {#start-with-the-question-you-need-to-answer}

| Câu hỏi | Đọc tiếp |
| --- | --- |
| Điều gì diễn ra giữa tệp nguồn và trình duyệt? | [Kiến trúc](./architecture.md) trình bày quá trình phân tích cú pháp, kiểm tra, chiếu dữ liệu, kết xuất và kích hoạt |
| Phần nào đã sẵn sàng và phần nào cần phát triển thêm ở tầng ứng dụng? | [Trường hợp sử dụng](./use-cases.md) tách biệt việc xuất bản tĩnh với các dịch vụ có xác thực |
| Hệ thống này so với các công cụ tài liệu khác như thế nào? | [So sánh kỹ thuật](./comparison.md) phân tích quá trình kết xuất, biên soạn, tìm kiếm và chi phí vận hành |
| Tôi có thể tương tác thực tế với những gì? | [Trưng bày tính năng](./showcase.md) chứa các ví dụ hoạt động và giải thích ranh giới thực thi của chúng |
| Làm thế nào để viết một trang? | [Biên soạn nội dung](./authoring.md) hướng dẫn về chỉ thị, ví dụ có kiểu, công thức toán học và playground |

## Chọn ranh giới phù hợp {#choose-the-boundary}

| Gói | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Phân tích cú pháp Markdown/PDX, các nút có kiểu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, hỗ trợ công thức toán và sơ đồ |
| `@omnitron-dev/lumen` | Đồ thị kho tài liệu, các cổng kiểm chứng, tạo trang tĩnh và CLI |
| `@omnitron-dev/lumen-ui` | Bố cục tài liệu, giao diện tìm kiếm cục bộ và React context dùng chung cho các island được kích hoạt có chọn lọc |
| `@omnitron-dev/titan-lumen` | Dịch vụ tài liệu cung cấp qua Netron trong ứng dụng Titan, chiếu quyền truy cập, chỉnh sửa nhận biết phiên bản và bộ điều hợp HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Chuyển đổi nội dung Docusaurus và đối chiếu route/anchor |

Prism cung cấp hệ thống thành phần React, design token và các điều khiển nghiên cứu/tài liệu; Lumen cung cấp vòng đời tài liệu và xuất bản. Vai trò của hai bên bổ trợ cho nhau.

Bản dựng tĩnh không cần máy chủ Titan. Chỉ thêm Titan-Lumen khi ứng dụng cần các dịch vụ tài liệu có xác thực. Bất kỳ ai nhận được tệp của một sản phẩm dựng tĩnh công khai đều có thể đọc nó; các bản dựng có phân quyền đòi hỏi ranh giới lưu trữ tương ứng.

## Xây dựng trang tài liệu {#build-a-document-site}

Bắt đầu với một tài liệu và một tệp cấu hình. Thư mục nguồn xác định các route tài liệu. Với quy tắc định tuyến mặc định, `docs/intro.md` trở thành `/docs/intro`.

:::filetree{title="Sổ tay kỹ thuật"}
- `docs/` — nguồn tài liệu công khai
  - `intro.md` — trang đầu tiên
- `lumen.config.ts` — cấu hình bản dựng
:::

Chỉ định rõ thư mục đầu vào và đầu ra:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build` từ chối các route không hợp lệ và liên kết nội bộ bị hỏng trước khi xuất bản đầu ra. `serve` xem trước bản dựng hiện có; lệnh này không khởi chạy backend hay triển khai trang web. `dev` dựng lại nội dung đang theo dõi và tải lại bản xem trước cục bộ. Hãy khởi động lại lệnh này sau khi thay đổi cấu hình bản dựng.

## Đọc và tái sử dụng kho tài liệu {#read-and-reuse-the-corpus}

Mỗi tài liệu công khai đều có một bản sao chiếu Markdown. [Trang này ở dạng Markdown](/vi/docs/lumen/overview.md), [chỉ mục cho agent](https://omnitron.dev/llms.txt) và [toàn bộ kho tài liệu công khai](https://omnitron.dev/llms-full.txt) được tạo ra từ cùng một hình chiếu công khai như trang web.

Hãy mở bản sao chiếu Markdown bên cạnh trang HTML và đối chiếu các tiêu đề. Chỉ mục cho agent liên kết đến từng tài liệu riêng lẻ. Toàn bộ kho tài liệu gộp chúng lại cho các client chỉ cần tải xuống một lần.

Đối tượng mặc định của trang tĩnh là người dùng ẩn danh. Các tài liệu và phần nội dung bị hạn chế được lọc bỏ trong bước chiếu trước khi tạo HTML, chỉ mục tìm kiếm hoặc tệp xuất cho agent. Không đặt thông tin bí mật trong nội dung công khai hoặc prop phía client.

## Truy cập MCP cục bộ {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK chính thức phục vụ `search_corpus`, `get_document` và `lumen_inspect_ast`. Đường dẫn tài nguyên tính tương đối theo kho tài liệu, ví dụ `lumen://corpus/docs/intro.md`. Điểm cuối cục bộ chỉ hiển thị hình chiếu ẩn danh: các tài liệu và phần nội dung bị hạn chế sẽ vắng mặt trong kết quả tìm kiếm, tài nguyên và đầu ra AST. Nó từ chối các kho tài liệu bị thiếu hoặc không hợp lệ ngay khi khởi động.

Tiến trình khởi chạy sở hữu ranh giới tin cậy cục bộ này. Các vai trò do bên gọi cung cấp không cấp quyền truy cập. Hãy sử dụng bộ điều hợp của Titan-Lumen cho các lời gọi trực tiếp có xác thực thông qua Netron. Cả hai bộ điều hợp đều dùng chung hợp đồng `lumen-ast/mcp` tách biệt chỉ chạy trên Node; điểm đầu vào gốc của AST và bản cho trình duyệt không import SDK máy chủ. Thông tin chẩn đoán được ghi ra stderr, và lớp truyền tải sẽ đóng luồng đầu vào vượt quá giới hạn bộ đệm 1 MiB ngay cả trước khi ký tự xuống dòng xuất hiện.

## Các giới hạn hiện tại {#current-boundaries}

CLI đã hỗ trợ sẵn việc tạo trang tĩnh, kiểm tra kho tài liệu, xuất tệp công khai, MCP cục bộ, xuất PDF và sinh kiểu định danh. Các dịch vụ phong phú hơn là những tích hợp tách biệt: Titan-Lumen phải được cấu hình bên trong một ứng dụng, và một thành phần trình soạn thảo tự nó không tạo ra dịch vụ lưu trữ bền vững.

Siêu dữ liệu ngôn ngữ và kiểm tra độ cũ bản dịch đã có sẵn, nhưng Lumen không cung cấp quy trình hoàn chỉnh cho định tuyến đa ngôn ngữ, quản lý bản dịch hoặc quản lý phiên bản tài liệu. Trình dựng Pagefind hiện tại gắn nhãn đầu vào lập chỉ mục bằng locale mặc định đã cấu hình. Hãy kiểm chứng việc truy xuất đa ngôn ngữ một cách tường minh. Tương tự, một khối mã không phải là chương trình đã được kiểm thử: `codeExamplesGate` kiểm tra các ví dụ cấp cao nhất bị trống, trong khi Twoslash chỉ phân tích những khối mã được đánh dấu tường minh. Xem thêm tại [các ranh giới kiểm chứng](./architecture.md#what-checks-prove).

## Xem thêm {#continue}

- [Kiến trúc và kiểm chứng](./architecture.md)
- [Lựa chọn triển khai và trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trưng bày tính năng hoạt động](./showcase.md)
- [Tài liệu tham khảo biên soạn](./authoring.md)
- [Quy trình dựng trang web này](./this-site.md)
- [Danh mục export công khai chính xác của các gói](../reference/api-index.mdx)
