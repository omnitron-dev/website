---
id: "vi/lumen/showcase"
slug: "/vi/docs/lumen/showcase"
title: "Trình diễn Lumen"
description: "Thử nghiệm các ví dụ Lumen hoạt động thực tế và xem phần nào được kết xuất trong quá trình build hay chạy trên trình duyệt."
locale: "vi"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Trình diễn Lumen {#lumen-showcase}

Các ví dụ này chạy ngay bên trong ấn phẩm Lumen này. Mỗi ví dụ có một ranh giới cụ thể: điều hướng tài liệu, trạng thái trình duyệt hoặc một worker cô lập. Chúng minh họa các thành phần và khả năng tích hợp thay vì điều khiển một thực thể Omnitron đã triển khai.

## Theo dõi quy trình xuất bản {#follow-the-publishing-pipeline}

Mở [hướng dẫn tương tác về kiến trúc](./architecture.md#explore-the-pipeline). Sáu giai đoạn của quy trình này hiển thị kết quả API thực tế đã ghi lại cho hai tài liệu: các nút đã phân tích cú pháp, các neo đã phân giải, các lần chạy cổng kiểm soát thành công và thất bại, phép chiếu ẩn danh và các tạo phẩm xuất bản. Giai đoạn cuối bổ sung một điều khiển React trực tiếp với công tắc chuyển đổi tĩnh/tương tác rõ ràng.

Đây là một mô hình giải thích sử dụng dữ liệu mẫu có thể tái lập, không giả lập việc biên dịch trang web trên trình duyệt. Hãy dùng **Missing target** để kiểm tra chẩn đoán thực tế và so sánh **HTML**, **Markdown**, **Search** và **Agent index** để thấy rõ ranh giới đầu ra.

## Điều hướng một tài liệu nhỏ {#navigate-a-small-document}

Chọn **Prepare** hoặc **Verify**, hoặc dùng nút bấm để chuyển đổi qua lại giữa hai mục. Mục đang chọn là trạng thái React bên trong `DocLayout` và `DocSidebar` của Prism. Đây là bản xem trước thành phần hoạt động thực tế; thao tác này không làm thay đổi route của trang web. Thanh bên xung quanh và các liên kết trang mới là phần điều hướng thực tế của trang web.

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Bảng mã nguồn của ví dụ hiển thị chính mô-đun TSX đang kết xuất bản xem trước. Nút Reset sẽ gắn lại (remount) thành phần. Sự liên kết giữa mã triển khai và mã hiển thị này là một phần trong lớp bọc ví dụ của trang web, sử dụng `ComponentExample` của Lumen UI (`@omnitron-dev/lumen-ui/blocks`).

## Chỉnh sửa tài liệu cục bộ {#edit-a-local-document}

Thay đổi văn bản trong trình soạn thảo và chọn **Save snapshot**. Mở rộng **Saved Markdown** để kiểm tra mã nguồn đã chụp lại. Thao tác này chỉ cập nhật bộ nhớ của trình duyệt: tải lại trang sẽ làm mất các chỉnh sửa và không có dịch vụ tài liệu nào được gọi.

<PrismExample example="research-editor" hydrate="visible" locale="vi" />

Thành phần `ResearchEditor` của Prism phát ra một ảnh chụp nhanh mã nguồn. Một ứng dụng soạn thảo môi trường production có thể kết nối giá trị đó với dịch vụ nhận biết phiên bản của Titan-Lumen, nhưng phải tự cung cấp cơ chế xác thực, lưu trữ và xử lý xung đột. Câu hiển thị thời gian trong bản xem trước chỉ là văn bản mẫu, không phải số liệu đo lường hiệu năng.

## Thực thi một phép tính giới hạn {#execute-a-bounded-computation}

Thay đổi hệ số nhân hoặc mảng, sau đó chạy biểu thức. Kết quả được tạo ra từ một lần thực thi QuickJS mới hoàn toàn trong worker của trình duyệt, không phải đầu ra được ghi sẵn. Ví dụ này không nhận được DOM, mạng, hệ thống tệp hay thông tin xác thực của máy chủ.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Lỗi cú pháp sẽ xuất hiện ngay trong vùng kết quả. Lần chạy tiếp theo sẽ bắt đầu một phiên thực thi mới. Môi trường thử nghiệm này minh họa khả năng tính toán JavaScript; nó không nhập Omnitron SDK hay gọi dịch vụ từ xa.

## Đọc một tài liệu ở nhiều định dạng {#read-one-document-in-several-formats}

Các tab sau đây là directive tài liệu của Lumen. Nội dung của chúng có sẵn trong HTML tĩnh; hành vi trên trình duyệt bổ sung thêm khả năng chọn và điều hướng bằng bàn phím. Dùng các phím mũi tên để chuyển tab, hoặc phím Home và End để đi đến đầu hoặc cuối.

:::tabs{label="Kiểm tra một tài liệu Lumen"}
:::tab{label="HTML" value="html"}
Đọc tài liệu [kiến trúc](./architecture.md) đầy đủ với các tiêu đề, bảng biểu và điều hướng.
:::
:::tab{label="Markdown" value="markdown"}
Mở [bản sao Markdown của kiến trúc](/vi/docs/lumen/architecture.md) và kiểm tra cùng nội dung văn bản công khai đó.
:::
:::tab{label="Chỉ mục agent" value="agents"}
Dùng [chỉ mục agent](https://omnitron.dev/llms.txt) để khám phá tài liệu mà không cần thu thập dữ liệu từ thanh điều hướng.
:::
:::

## Tìm kiếm trong ấn phẩm này {#search-this-publication}

Mở công cụ tìm kiếm ở phần đầu trang và tìm **Lumen architecture**. Nhấp vào một kết quả để đi tới tài liệu thực tế. Trình khách tải tài nguyên Pagefind từ đầu ra đã xuất bản của trang web này; không có dịch vụ tìm kiếm Titan nào tham gia. [Chỉ mục API](../reference/api-index.mdx) là một giao diện tương tác riêng biệt dựa trên danh mục ký hiệu được tạo sẵn, kèm bộ lọc theo gói và đường dẫn import.

Tìm kiếm và lọc giải quyết các câu hỏi khác nhau. Tìm kiếm toàn văn giúp tìm nội dung giải thích; chỉ mục API xác định các thành phần export công khai. Không cơ chế nào trong hai cơ chế này khẳng định rằng một hành vi runtime được mô tả đã được kiểm thử.

## Kiểm tra ranh giới kết xuất {#inspect-rendering-boundaries}

[Hướng dẫn biên soạn](./authoring.md) bao gồm một sơ đồ Mermaid được kết xuất thực sự trên trình duyệt, đầu ra KaTeX tại thời điểm build và một truy vấn kiểu Twoslash. Hãy so sánh HTML ban đầu và trạng thái đã kích hoạt của chúng. Mã nguồn dự phòng của sơ đồ, HTML đã sắp chữ của công thức toán học và chú thích do trình biên dịch tạo ra đều phản ánh một giai đoạn khác nhau trong quy trình.

Để biết chi tiết triển khai, xem [quá trình build trang web này](./this-site.md). Để xem cú pháp được hỗ trợ và cách đăng ký, tham khảo [hướng dẫn biên soạn](./authoring.md). Các ví dụ minh họa này sử dụng giao diện Prism sẵn có của trang và Lumen island runtime; chúng không thêm bất kỳ framework ứng dụng riêng biệt nào.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md)
- [Ví dụ biên soạn](./authoring.md)
- [Trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Triển khai trang web này](./this-site.md)
