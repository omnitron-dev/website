---
id: "vi/lumen/use-cases"
slug: "/vi/docs/lumen/use-cases"
title: "Các trường hợp sử dụng Lumen"
description: "Chọn quy trình xuất bản cho tài liệu hướng dẫn, tài liệu tham khảo tương tác hoặc dịch vụ tài liệu có xác thực."
locale: "vi"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Các trường hợp sử dụng Lumen {#lumen-use-cases}

Chọn Lumen dựa trên vòng đời mà nội dung của bạn cần. Một tài liệu hướng dẫn đã xuất bản, một tài liệu tham khảo component tương tác và một dịch vụ chỉnh sửa có xác thực có chung cấu trúc tài liệu, nhưng đòi hỏi công việc triển khai và xác minh khác nhau.

## Chọn ranh giới hữu ích nhỏ nhất {#choose-the-smallest-useful-boundary}

| Tình huống | Nền tảng sẵn có | Công việc do ứng dụng đảm nhiệm |
| --- | --- | --- |
| Tài liệu sản phẩm hoặc SDK công khai | Trang tĩnh, kiểm tra tập tài liệu, Pagefind, bản sao và dữ liệu xuất cho agent | Điều hướng, ví dụ, xác minh mã nguồn, xuất bản và chuyển hướng |
| Tài liệu tham khảo kỹ thuật nội bộ | Ánh xạ theo đối tượng người xem và các artifact tĩnh độc lập | Xác thực ở ranh giới lưu trữ, chính sách cache và tách biệt artifact |
| Tài liệu component tương tác | React island đã đăng ký, `ComponentExample` của Prism, hiển thị mã nguồn | Ví dụ tương thích SSR, đăng ký phía client, kiểm tra bàn phím và trình duyệt |
| Ấn phẩm toán học hoặc kỹ thuật | KaTeX, đối tượng toán học được đánh số, đồ thị tham chiếu và PDF Typst ngoại tuyến | Biên tập kiểm duyệt, ký hiệu được hỗ trợ, độ phủ phông chữ và kiểm tra bản xuất |
| Tài liệu trực tiếp bên trong ứng dụng Titan | `LumenModule`, `LumenService`, chính sách truy cập, dịch vụ chỉnh sửa trực tiếp và adapter MCP | Tiếp nhận danh tính, lưu trữ, xử lý xung đột phiên bản và triển khai dịch vụ |
| Cổng thông tin sản phẩm đa ngôn ngữ, đa phiên bản | Siêu dữ liệu ngôn ngữ, bằng chứng về bản dịch lỗi thời và bố cục tùy chỉnh | Tuyến đường theo ngôn ngữ, ảnh chụp phiên bản, bộ chọn, giao diện đã dịch và xác thực truy xuất |

Hàng cuối cùng là một dự án tích hợp. Nếu quy trình quản lý ngôn ngữ và phiên bản làm sẵn là yêu cầu chính, hãy so sánh trực tiếp các tính năng đó với [Docusaurus, Starlight, Rspress và các hệ thống khác](./comparison.md#locales-and-versions).

## Xuất bản tài liệu hướng dẫn với các bước kiểm tra lặp lại được {#publish-a-guide-with-repeatable-checks}

Lưu trữ nguồn tài liệu và mã nguồn trang web đáng tin cậy trong hệ thống quản lý phiên bản. Chạy các bước kiểm tra tập tài liệu trước khi tạo một bản xuất bản hoàn chỉnh. Một cấu hình tối thiểu được trình bày trong phần [tổng quan](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Kiểm tra HTML được tạo ra, kết quả tìm kiếm, bản sao Markdown và điểm truy cập cho agent đối với một trang đại diện. Đối với tài liệu hướng dẫn SDK, hãy biên dịch các ví dụ có import theo đúng các phiên bản gói mà người đọc sẽ cài đặt. `codeExamplesGate` không thực hiện việc biên dịch đó thay bạn. Đối với quá trình di chuyển hệ thống, hãy so sánh các tuyến đường và phân mảnh được tạo ra với bản xuất bản trước đó, bao gồm cả các neo được trỏ tới từ bên ngoài trang web.

Kết quả có thể được phục vụ dưới dạng các tệp tĩnh. Hệ thống xuất bản vẫn cần một máy chủ lưu trữ, chứng chỉ, quy tắc cache và phương thức khôi phục phiên bản trước. Việc thay thế đầu ra cục bộ của Lumen không phải là một dịch vụ triển khai.

## Giải thích API bằng một component hoạt động thực tế {#explain-an-api-with-a-working-component}

Đặt ví dụ vào một mô-đun TypeScript React thông thường. Sử dụng các điều khiển và token giao diện của Prism, đăng ký component với Lumen và hiển thị mã nguồn từ chính mô-đun đó. Người đọc có thể kiểm tra chính xác phần triển khai thay vì một bản mô phỏng được bảo trì riêng lẻ.

Quá trình kết xuất ban đầu cần một bản xem trước tĩnh hữu ích. Các điều khiển chỉ nên sử dụng được sau khi các hàm xử lý của chúng đã được gắn kết. Các phần phụ thuộc chỉ chạy trên trình duyệt cần có đường dẫn tải rõ ràng. Trang [bản trình diễn](./showcase.md) minh họa việc điều hướng, chỉnh sửa và thực thi cô lập, đồng thời nêu rõ các hành động nào chỉ ảnh hưởng đến bộ nhớ trình duyệt.

Đối với đoạn mã chỉ minh họa kết quả, hãy dùng khối mã thông thường. Dùng Twoslash khi chú thích kiểu do trình biên dịch tạo ra giúp làm rõ phần giải thích. Dùng playground cô lập cho một phép tính JavaScript nhỏ có thể chỉnh sửa được. Đây là những loại bằng chứng khác nhau; ảnh chụp màn hình, chú thích kiểu và một lần thực thi thành công không thể thay thế cho nhau.

## Xuất bản bài báo nghiên cứu hoặc kỹ thuật {#publish-a-research-or-engineering-paper}

Giữ phần tường thuật, các phương trình và các quan hệ toán học đã khai báo trong cây tài liệu. Một đồ thị có thể phát hiện tham chiếu chưa được phân giải hoặc chu trình phụ thuộc; người phản biện vẫn phải đánh giá lập luận và bằng chứng của nó.

Chọn `pdf.paperSections` và chạy `lumen pdf --outDir papers`. Kiểm tra các trang kết quả, phông chữ, phương trình và phương án dự phòng mã nguồn cho các sơ đồ. Các phép biến đổi HTML và PDF phục vụ những ngữ cảnh đọc khác nhau, do đó sự tương đồng về mặt hiển thị không được mặc định bảo đảm. Xem phần [soạn thảo tài liệu toán học](./authoring.md#mathematical-documents).

Lumen không cung cấp quy trình thực thi Jupyter/Knitr. Đối với nghiên cứu được xây dựng xung quanh các notebook Python/R/Julia, hãy so sánh Quarto hoặc MyST cùng quy trình tái lập kết quả của chúng trước khi quyết định xem việc tích hợp tùy chỉnh có hợp lý hay không.

## Bổ sung dịch vụ có xác thực khi cần {#add-authenticated-services-when-needed}

Titan-Lumen là một tích hợp phía máy chủ tùy chọn. `LumenService` đọc và tìm kiếm các tài liệu được phép, cung cấp các tài liệu có thể chỉnh sửa thông qua các lời gọi đã được tiếp nhận, và hỗ trợ các chỉnh sửa nhận biết phiên bản/mã băm. `LumenMcpAdapter` định tuyến các lượt đọc MCP thông qua trình xử lý Netron hiện có của máy chủ. Máy chủ MCP dòng lệnh cục bộ vẫn là một giao diện tập tài liệu dạng tệp ẩn danh.

Một sản phẩm chỉnh sửa dùng được đòi hỏi một máy chủ có xác thực, cơ chế lưu trữ bền vững đã cấu hình, phân quyền, một trình soạn thảo kết nối với dịch vụ và trải nghiệm xử lý xung đột/thử lại. `ResearchEditor` của Prism cung cấp giao diện chỉnh sửa; nó không đưa ra các quyết định triển khai đó. Một cơ sở tri thức được cấu hình là một đường dẫn tìm kiếm bổ sung, không phải thứ mà quá trình dựng tĩnh tự động khởi chạy.

Xác thực toàn bộ đường dẫn yêu cầu với các vai trò thực tế của bên gọi, bao gồm các lượt đọc bị từ chối, một phiên bản chỉnh sửa lỗi thời và một kết quả tìm kiếm bị hạn chế. Không trình bày một trình soạn thảo trong bộ nhớ trình duyệt như một công cụ cộng tác chỉnh sửa bền vững.

## Những gì cần đo lường trước khi áp dụng {#what-to-measure-before-adopting}

Sử dụng tập tài liệu của chính bạn và những người đọc đại diện. Ghi nhận thời gian xuất bản, kích thước artifact, lượng mã phía client cho mỗi tuyến đường quan trọng, dung lượng truyền tải tìm kiếm và mức độ phù hợp của kết quả, thời gian cho đến khi các điều khiển sử dụng được, hành vi bàn phím và công sức cần thiết để tái tạo bản dựng. Kiểm thử đường dẫn lưu trữ và xuất bản đã chọn với nội dung bị giới hạn quyền truy cập khi có áp dụng.

Các phép đo này là bằng chứng phục vụ quyết định, không phải bảng xếp hạng phổ quát. Một chỉ mục cục bộ đánh đổi sự phụ thuộc vào dịch vụ bên ngoài lấy việc tạo artifact và tải xuống ở phía client. Một island tùy chỉnh mang lại quyền kiểm soát nhưng đồng thời tạo ra mã nguồn cần bảo trì. Một trình biên dịch dùng chung giúp giảm thiểu các phép biến đổi trùng lặp, nhưng mọi định dạng được xuất ra vẫn cần được xác thực.

## Xem thêm {#see-also}

- [Kiến trúc và ranh giới xác minh](./architecture.md)
- [So sánh kỹ thuật](./comparison.md)
- [Bản trình diễn hoạt động](./showcase.md)
- [Soạn thảo](./authoring.md)
- [Framework ứng dụng Titan](../titan/overview.md)
