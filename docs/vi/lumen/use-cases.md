---
id: "vi/lumen/use-cases"
slug: "/vi/docs/lumen/use-cases"
title: "Các trường hợp sử dụng Lumen"
description: "Chọn quy trình xuất bản cho tài liệu hướng dẫn, tài liệu tham khảo tương tác hoặc dịch vụ tài liệu có xác thực."
locale: "vi"
canonicalId: "lumen/use-cases"
canonicalSha256: "c6da58280ee138b5"
---

# Các trường hợp sử dụng Lumen {#lumen-use-cases}

Hãy chọn Lumen dựa trên vòng đời mà nội dung của bạn cần. Một tài liệu hướng dẫn đã xuất bản, một tài liệu tham khảo component tương tác và một dịch vụ chỉnh sửa có xác thực đều chia sẻ chung cấu trúc tài liệu, nhưng đòi hỏi các công việc triển khai và xác minh khác nhau.

## Chọn ranh giới hữu ích nhỏ nhất {#choose-the-smallest-useful-boundary}

| Tình huống | Nền tảng sẵn có | Phần việc do ứng dụng đảm nhiệm |
| --- | --- | --- |
| Tài liệu sản phẩm hoặc SDK công khai | Trang tĩnh, kiểm tra kho tài liệu, Pagefind, bản sao và tệp xuất cho agent | Điều hướng, ví dụ, xác minh mã nguồn, xuất bản và chuyển hướng |
| Tài liệu tham khảo kỹ thuật nội bộ | Phép chiếu đối tượng người đọc và các artifact tĩnh độc lập | Xác thực tại ranh giới lưu trữ, chính sách cache và tách biệt artifact |
| Tài liệu component tương tác | React island đã đăng ký, Lumen UI `ComponentExample` (`@omnitron-dev/lumen-ui/blocks`), hiển thị mã nguồn | Các ví dụ tương thích SSR, đăng ký phía client, kiểm tra bàn phím và trình duyệt |
| Ấn phẩm toán học hoặc kỹ thuật | KaTeX, đối tượng toán học được đánh số, đồ thị tham chiếu và PDF Typst ngoại tuyến | Đánh giá biên tập, ký hiệu được hỗ trợ, độ phủ phông chữ và kiểm tra bản xuất |
| Tài liệu trực tiếp bên trong ứng dụng Titan | `LumenModule`, `LumenService`, chính sách truy cập, dịch vụ chỉnh sửa trực tiếp và MCP adapter | Tiếp nhận danh tính, lưu trữ, xử lý xung đột phiên bản và triển khai dịch vụ |
| Cổng thông tin sản phẩm đa ngôn ngữ, đa phiên bản | Metadata ngôn ngữ, bằng chứng mức độ cũ của bản dịch và bố cục tùy chỉnh | Định tuyến ngôn ngữ, ảnh chụp phiên bản, bộ chọn, giao diện đã dịch và xác thực truy xuất |

Hàng cuối cùng là một dự án tích hợp. Nếu các quy trình xử lý ngôn ngữ và phiên bản có sẵn là yêu cầu chính, hãy so sánh trực tiếp các tính năng đó với [Docusaurus, Starlight, Rspress và các hệ thống khác](./comparison.md#locales-and-versions).

## Xuất bản hướng dẫn với các kiểm tra lặp lại được {#publish-a-guide-with-repeatable-checks}

Lưu giữ nguồn tài liệu và mã trang web tin cậy trong hệ thống quản lý phiên bản. Chạy các kiểm tra kho tài liệu trước khi tạo một bản xuất bản hoàn chỉnh. Một cấu hình tối thiểu được trình bày trong phần [tổng quan](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Kiểm tra HTML đầu ra, kết quả tìm kiếm, bản sao Markdown và điểm vào cho agent của một trang đại diện. Đối với hướng dẫn SDK, hãy biên dịch các ví dụ có câu lệnh import dựa trên đúng các phiên bản package mà người đọc sẽ cài đặt. `codeExamplesGate` không thực hiện việc biên dịch đó thay cho bạn. Đối với quá trình di chuyển dữ liệu, hãy so sánh các route và phân đoạn được xuất ra với bản xuất bản trước đó, bao gồm cả các anchor được truy cập từ bên ngoài trang web.

Kết quả có thể được phục vụ dưới dạng các tệp tĩnh. Hệ thống xuất bản vẫn cần một máy chủ lưu trữ, chứng chỉ, quy tắc cache và phương thức khôi phục. Cơ chế thay thế đầu ra cục bộ của Lumen không phải là một dịch vụ triển khai.

## Giải thích API bằng một component hoạt động thực tế {#explain-an-api-with-a-working-component}

Đặt ví dụ trong một module React TypeScript thông thường. Sử dụng các điều khiển và token giao diện của Prism, đăng ký component với Lumen, và hiển thị mã nguồn từ chính module đó. Người đọc có thể kiểm tra trực tiếp phần triển khai chính xác thay vì một bản mô phỏng được bảo trì riêng lẻ.

Quá trình kết xuất ban đầu cần có một bản xem trước tĩnh hữu ích. Các điều khiển chỉ nên chuyển sang trạng thái có thể sử dụng sau khi các trình xử lý sự kiện của chúng đã được gắn kết. Các phụ thuộc chỉ chạy trên trình duyệt cần có một đường dẫn tải rõ ràng. [Trang trình diễn](./showcase.md) minh họa khả năng điều hướng, chỉnh sửa và thực thi cô lập, đồng thời nêu rõ những thao tác nào chỉ ảnh hưởng đến bộ nhớ trình duyệt.

Đối với đoạn mã chỉ nhằm minh họa kết quả, hãy dùng khối mã thông thường. Dùng Twoslash khi chú thích kiểu do trình biên dịch tạo ra giúp ích cho việc giải thích. Dùng playground cô lập cho một phép tính JavaScript nhỏ có thể chỉnh sửa được. Đây là những loại bằng chứng khác nhau; ảnh chụp màn hình, chú thích kiểu và một lần thực thi thành công không thể thay thế cho nhau.

## Xuất bản bài nghiên cứu hoặc tài liệu kỹ thuật {#publish-a-research-or-engineering-paper}

Giữ phần tường thuật, các phương trình và các mối quan hệ toán học đã khai báo trong cây tài liệu. Một đồ thị có thể phát hiện tham chiếu chưa được phân giải hoặc vòng lặp phụ thuộc; người đánh giá vẫn phải tự thẩm định lập luận và bằng chứng của nó.

Chọn `pdf.paperSections` và chạy `lumen pdf --outDir papers`. Kiểm tra các trang kết quả, phông chữ, phương trình và các phương án dự phòng mã nguồn cho biểu đồ. Các phép biến đổi HTML và PDF phục vụ những ngữ cảnh đọc khác nhau, vì vậy sự tương đồng trực quan tuyệt đối không được ngầm định. Xem [soạn thảo toán học](./authoring.md#mathematical-documents).

Lumen không cung cấp pipeline thực thi Jupyter/Knitr. Đối với nghiên cứu xây dựng xoay quanh notebook Python/R/Julia, hãy so sánh Quarto hoặc MyST cùng các quy trình tái lập kết quả của chúng trước khi quyết định liệu việc tích hợp tùy chỉnh có xứng đáng hay không.

## Bổ sung dịch vụ có xác thực khi cần {#add-authenticated-services-when-needed}

Titan-Lumen là một tích hợp phía máy chủ tùy chọn. `LumenService` đọc và tìm kiếm các tài liệu được phép, cung cấp các tài liệu có thể chỉnh sửa thông qua các lời gọi đã được tiếp nhận, và hỗ trợ chỉnh sửa có nhận biết phiên bản/hash. `LumenMcpAdapter` định tuyến các thao tác đọc MCP qua trình xử lý Netron hiện có của máy chủ. Máy chủ MCP CLI cục bộ vẫn là một giao diện kho tệp ẩn danh.

Một sản phẩm chỉnh sửa dùng được cần có máy chủ lưu trữ được xác thực, cơ chế lưu trữ bền vững đã cấu hình, phân quyền, trình chỉnh sửa kết nối với dịch vụ, và trải nghiệm xử lý xung đột/thử lại. `ResearchEditor` của Prism cung cấp giao diện chỉnh sửa; nó không đưa ra các quyết định triển khai đó. Một cơ sở tri thức đã cấu hình là một đường dẫn tìm kiếm bổ sung, không phải thứ mà một bản dựng tĩnh tự động khởi chạy.

Xác thực toàn bộ đường dẫn yêu cầu bằng các vai trò thực tế của bên gọi, bao gồm các lượt đọc bị từ chối, một phiên bản chỉnh sửa đã cũ và kết quả tìm kiếm bị hạn chế. Không trình bày một trình chỉnh sửa trên bộ nhớ trình duyệt như là công cụ chỉnh sửa cộng tác bền vững.

## Cần đo lường gì trước khi áp dụng {#what-to-measure-before-adopting}

Sử dụng chính kho tài liệu của bạn và những người đọc đại diện. Ghi nhận thời gian xuất bản, kích thước artifact, mã client cho từng route quan trọng, dung lượng truyền tải và mức độ liên quan của tìm kiếm, thời gian tới khi các điều khiển sử dụng được, hành vi bàn phím và công sức cần thiết để tái lập bản dựng. Kiểm thử đường dẫn lưu trữ và xuất bản đã chọn với nội dung bị hạn chế truy cập ở những nơi áp dụng.

Các phép đo này là bằng chứng phục vụ quyết định, không phải bảng xếp hạng phổ quát. Một chỉ mục cục bộ đánh đổi việc phụ thuộc dịch vụ bên ngoài lấy việc tạo artifact và tải xuống phía client. Một island tùy chỉnh mang lại quyền kiểm soát đồng thời cũng tạo ra mã cần bảo trì. Một trình biên dịch dùng chung giúp giảm các phép biến đổi trùng lặp, nhưng mọi định dạng được xuất ra vẫn cần được xác thực.

## Xem thêm {#see-also}

- [Kiến trúc và ranh giới xác minh](./architecture.md)
- [So sánh kỹ thuật](./comparison.md)
- [Trang trình diễn thực tế](./showcase.md)
- [Soạn thảo](./authoring.md)
- [Framework ứng dụng Titan](../titan/overview.md)
