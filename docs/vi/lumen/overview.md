---
id: "vi/lumen/overview"
slug: "/vi/docs/lumen/overview"
title: "Tổng quan về Lumen"
description: "Xây dựng trang tài liệu tĩnh với Lumen và lựa chọn các gói phù hợp cho ấn phẩm của bạn."
locale: "vi"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen là trình biên dịch tài liệu và hệ thống xuất bản của Omnitron. Hệ thống chuyển đổi kho tài liệu Markdown và PDX thành HTML tĩnh, chỉ mục tìm kiếm cục bộ, bản sao Markdown và các bản xuất thân thiện với agent. Cây tài liệu định kiểu (typed document tree) cùng đồ thị kho tài liệu (corpus graph) liên kết các đầu ra này với tuyến đường (route), tiêu đề, tham chiếu và siêu dữ liệu quyền truy cập.

Bạn có thể dùng Lumen cho trang tài liệu sản phẩm, cơ sở tri thức kỹ thuật hoặc ấn phẩm kỹ thuật cần cả trang web dễ đọc lẫn khả năng tái sử dụng có cấu trúc. Các React island bổ sung ví dụ tương tác ở những nơi cần thiết. Trang web này áp dụng hướng đó với các component của Prism; một tài liệu thông thường vẫn đọc được trọn vẹn trước khi các thành phần điều khiển tương tác được tải.

## Bắt đầu từ câu hỏi bạn cần trả lời {#start-with-the-question-you-need-to-answer}

| Câu hỏi | Đọc tiếp |
| --- | --- |
| Điều gì diễn ra giữa tệp nguồn và trình duyệt? | [Kiến trúc](./architecture.md) đi theo luồng phân tích cú pháp, kiểm tra, phép chiếu, kết xuất và kích hoạt |
| Phần nào đã sẵn sàng và phần nào cần lập trình thêm ở tầng ứng dụng? | [Các trường hợp sử dụng](./use-cases.md) tách bạch giữa xuất bản tĩnh và các dịch vụ có xác thực |
| Lumen so với các công cụ tài liệu khác như thế nào? | [So sánh kỹ thuật](./comparison.md) đánh giá về kết xuất, biên soạn, tìm kiếm và chi phí vận hành |
| Tôi có thể tương tác trực tiếp với những gì? | [Trình diễn](./showcase.md) chứa các ví dụ hoạt động thực tế và giải thích ranh giới thực thi của chúng |
| Tôi viết một trang tài liệu như thế nào? | [Hướng dẫn biên soạn](./authoring.md) trình bày về directive, ví dụ định kiểu, công thức toán học và playground |

## Chọn ranh giới phù hợp {#choose-the-boundary}

| Gói | Trách nhiệm |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Phân tích cú pháp Markdown/PDX, các nút định kiểu, chuyển đổi HTML/Markdown/Typst, tô sáng cú pháp, hỗ trợ toán học và sơ đồ |
| `@omnitron-dev/lumen` | Đồ thị kho tài liệu, các cổng kiểm chứng (verification gate), sinh trang tĩnh và CLI |
| `@omnitron-dev/lumen-ui` | Bố cục tài liệu, giao diện tìm kiếm cục bộ và React context dùng chung cho các island được kích hoạt có chọn lọc |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Các dịch vụ tài liệu công bố qua Netron trong ứng dụng Titan, phép chiếu quyền truy cập, chỉnh sửa nhận biết phiên bản (revision-aware) và bộ điều hợp HTTP MCP |
| `@omnitron-dev/lumen-migrate` | Chuyển đổi nội dung từ Docusaurus và đối chiếu route/anchor |

Prism cung cấp hệ thống component React, design token và các thành phần điều khiển cho nghiên cứu/tài liệu; Lumen cung cấp vòng đời tài liệu và xuất bản. Vai trò của hai bên bổ trợ cho nhau.

Một bản build tĩnh không cần máy chủ Titan. Chỉ thêm Titan-Lumen khi ứng dụng cần các dịch vụ tài liệu có xác thực. Một artifact tĩnh công khai có thể được đọc bởi bất kỳ ai nhận được các tệp của nó; các bản build có phân quyền đòi hỏi ranh giới lưu trữ (hosting boundary) tương ứng.

## Xây dựng trang tài liệu {#build-a-document-site}

Bắt đầu với một tài liệu và một tệp cấu hình. Thư mục nguồn sẽ quyết định các tuyến đường (route) của tài liệu. Với quy tắc định tuyến mặc định, `docs/intro.md` sẽ trở thành `/docs/intro`.

:::filetree{title="Sổ tay kỹ thuật"}
- `docs/` — nguồn tài liệu công khai
  - `intro.md` — trang đầu tiên
- `lumen.config.ts` — cấu hình build
:::

Chỉ định tường minh thư mục đầu vào và đầu ra:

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

`build` sẽ từ chối các route không hợp lệ và các liên kết nội bộ bị hỏng trước khi xuất bản đầu ra. `serve` dùng để xem trước bản build hiện có; lệnh này không khởi chạy backend hay triển khai trang web. `dev` tự động build lại nội dung đang được theo dõi và tải lại bản xem trước cục bộ. Hãy khởi động lại lệnh này sau khi thay đổi cấu hình build.

## Đọc và tái sử dụng kho tài liệu {#read-and-reuse-the-corpus}

Mỗi tài liệu công khai đều có một bản sao Markdown. [Trang này dưới dạng Markdown](/vi/docs/lumen/overview.md), [chỉ mục cho agent](https://omnitron.dev/llms.txt) và [toàn bộ kho tài liệu công khai](https://omnitron.dev/llms-full.txt) đều được tạo ra từ cùng một phép chiếu công khai với trang web.

Hãy mở bản sao Markdown song song với trang HTML và đối chiếu các tiêu đề. Chỉ mục cho agent liên kết tới từng tài liệu riêng lẻ. Kho tài liệu đầy đủ gộp tất cả lại cho các client cần tải về trong một lần duy nhất.

Đối tượng người xem tĩnh mặc định là ẩn danh. Các tài liệu và phân đoạn bị hạn chế sẽ được chiếu lọc bỏ trước khi tạo HTML, chỉ mục tìm kiếm hoặc bản xuất cho agent. Không đặt thông tin bí mật (secret) vào nội dung công khai hoặc prop phía client.

## Truy cập MCP cục bộ {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

MCP SDK chính thức phục vụ `search_corpus`, `get_document` và `lumen_inspect_ast`. Đường dẫn tài nguyên là tương đối so với kho tài liệu, ví dụ `lumen://corpus/docs/intro.md`. Endpoint cục bộ chỉ công khai phép chiếu ẩn danh: các tài liệu và phân đoạn bị hạn chế đều vắng mặt khỏi kết quả tìm kiếm, tài nguyên và đầu ra AST. Endpoint này từ chối các kho tài liệu bị thiếu hoặc không hợp lệ ngay lúc khởi động.

Tiến trình khởi tạo (spawning process) sở hữu ranh giới tin cậy cục bộ này. Các vai trò do phía gọi truyền vào không có tác dụng cấp quyền truy cập. Hãy sử dụng bộ điều hợp của Titan-Lumen cho các lời gọi trực tiếp có xác thực thông qua Netron. Cả hai bộ điều hợp đều dùng chung hợp đồng `lumen-ast/mcp` chỉ chạy trên Node; điểm vào gốc của AST và điểm vào phía trình duyệt không import server SDK. Thông tin chẩn đoán được ghi ra stderr, và tầng truyền tải sẽ đóng bất kỳ đầu vào nào vượt quá giới hạn bộ đệm 1 MiB ngay cả trước khi nhận được ký tự xuống dòng.

## Các giới hạn hiện tại {#current-boundaries}

CLI đã hỗ trợ đầy đủ việc sinh trang tĩnh, kiểm tra kho tài liệu, xuất bản công khai, MCP cục bộ, xuất PDF và sinh kiểu định danh (identifier type). Các dịch vụ phong phú hơn là những tích hợp tách biệt: Titan-Lumen phải được cấu hình bên trong một ứng dụng, và bản thân một component trình soạn thảo không tự tạo ra dịch vụ lưu trữ bền vững.

Siêu dữ liệu ngôn ngữ (locale), kiểm tra độ lỗi thời của bản dịch và đánh chỉ mục Pagefind theo từng ngôn ngữ đã được tích hợp sẵn (bao gồm chỉ mục tiêu đề theo từng ngôn ngữ và bảng phân tách từ tiếng Nhật đã được kiểm chứng khi có bộ phân tách tiếng Nhật của ICU), trong khi quy trình biên soạn bản dịch, thành phần giao diện chuyển đổi ngôn ngữ và quản lý phiên bản tài liệu vẫn là các tích hợp ở cấp độ trang web. Hãy kiểm chứng tường minh khả năng truy xuất đa ngôn ngữ. Tương tự, một khối mã (code fence) không đồng nghĩa với một chương trình đã được kiểm thử: `codeExamplesGate` chỉ kiểm tra các ví dụ cấp cao nhất bị bỏ trống, còn Twoslash chỉ phân tích những khối mã được đánh dấu tường minh. Xem thêm [giới hạn kiểm chứng](./architecture.md#what-checks-prove).

## Xem thêm {#continue}

- [Kiến trúc và kiểm chứng](./architecture.md)
- [Lựa chọn triển khai và trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trình diễn hoạt động](./showcase.md)
- [Tài liệu tham khảo biên soạn](./authoring.md)
- [Quy trình build của trang này](./this-site.md)
- [Danh mục export công khai chính xác của các gói](../reference/api-index.mdx)
