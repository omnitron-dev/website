---
id: "vi/lumen/showcase"
slug: "/vi/docs/lumen/showcase"
title: "Trình diễn Lumen"
description: "Thử nghiệm các ví dụ Lumen hoạt động thực tế và xem phần nào được kết xuất trong quá trình build hoặc chạy trên trình duyệt."
locale: "vi"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Trình diễn Lumen {#lumen-showcase}

Các ví dụ này chạy ngay bên trong ấn phẩm Lumen này. Mỗi ví dụ có một ranh giới cụ thể: điều hướng tài liệu, trạng thái trình duyệt, hoặc một worker cô lập. Chúng minh họa các thành phần và khả năng tích hợp thay vì điều khiển một thực thể Omnitron đã triển khai.

## Theo dõi quy trình xuất bản {#follow-the-publishing-pipeline}

Mở [hướng dẫn tương tác về kiến trúc](./architecture.md#explore-the-pipeline). Sáu giai đoạn của hướng dẫn hiển thị kết quả API thực tế đã được ghi lại cho hai tài liệu: các nút đã phân tích cú pháp, các neo đã phân giải, các lần chạy cổng kiểm tra (gate) thành công và thất bại, phép chiếu ẩn danh, và các tạo phẩm (artifact) xuất bản. Giai đoạn cuối cùng bổ sung một thành phần điều khiển React trực tiếp với công tắc chuyển đổi tường minh giữa chế độ tĩnh và tương tác.

Đây là một mô hình giải thích sử dụng dữ liệu mẫu có thể tái lập, không giả lập việc biên dịch toàn bộ trang web trong trình duyệt. Sử dụng **Missing target** để kiểm tra thông báo chẩn đoán thực tế và đối chiếu **HTML**, **Markdown**, **Search** cùng **Agent index** để thấy rõ ranh giới đầu ra.

## Điều hướng một tài liệu nhỏ {#navigate-a-small-document}

Chọn **Prepare** hoặc **Verify**, hoặc dùng nút bấm để di chuyển qua lại giữa hai mục. Mục đang được chọn là trạng thái React bên trong `DocLayout` và `DocSidebar` của Prism. Đây là bản xem trước thành phần hoạt động thực tế; thao tác này không làm thay đổi đường dẫn (route) của trang web. Thanh bên xung quanh và các liên kết trang là hệ thống điều hướng thực tế của trang web.

<PrismExample example="doc-layout" hydrate="visible" locale="vi" />

Bảng mã nguồn của ví dụ hiển thị chính module TSX kết xuất bản xem trước này. Nút đặt lại (Reset) sẽ gắn lại (remount) thành phần. Mối liên kết giữa phần triển khai và mã được hiển thị là một phần của lớp bao ví dụ trên trang web, sử dụng `ComponentExample` của Prism.

## Chỉnh sửa tài liệu cục bộ {#edit-a-local-document}

Thay đổi văn bản trong trình soạn thảo và chọn **Save snapshot**. Mở rộng mục **Saved Markdown** để kiểm tra mã nguồn đã được ghi lại. Thao tác này chỉ cập nhật bộ nhớ của trình duyệt: tải lại trang sẽ làm mất nội dung chỉnh sửa và không có dịch vụ tài liệu nào được gọi.

<PrismExample example="research-editor" hydrate="visible" locale="vi" />

`ResearchEditor` của Prism phát ra một bản chụp nhanh (snapshot) mã nguồn. Một ứng dụng biên soạn ở môi trường production có thể kết nối giá trị đó với dịch vụ hỗ trợ phiên bản của Titan-Lumen, nhưng cần tự cung cấp cơ chế xác thực, lưu trữ và xử lý xung đột. Câu thông báo thời gian trong bản xem trước chỉ là văn bản mẫu, không phải số đo hiệu năng.

## Thực thi một phép tính giới hạn {#execute-a-bounded-computation}

Thay đổi hệ số nhân hoặc mảng, sau đó chạy biểu thức. Kết quả được tạo ra bởi một lượt thực thi QuickJS mới trong worker của trình duyệt, không phải đầu ra được ghi sẵn. Ví dụ này không được cấp quyền truy cập DOM, mạng, hệ thống tệp hoặc thông tin xác thực của máy chủ.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Lỗi cú pháp sẽ hiển thị trong vùng kết quả. Lần chạy tiếp theo sẽ khởi tạo một lượt thực thi mới. Khu thử nghiệm (playground) này minh họa việc tính toán bằng JavaScript; nó không nhập Omnitron SDK hay gọi dịch vụ từ xa.

## Đọc một tài liệu ở nhiều định dạng {#read-one-document-in-several-formats}

Các thẻ tab dưới đây là các chỉ thị (directive) tài liệu của Lumen. Nội dung của chúng có sẵn trong HTML tĩnh; hành vi trên trình duyệt bổ sung khả năng chọn tab và điều hướng bằng bàn phím. Sử dụng các phím mũi tên để chuyển tab, hoặc phím Home và End để đi đến đầu hoặc cuối danh sách.

:::tabs{label="Kiểm tra một tài liệu Lumen"}
:::tab{label="HTML" value="html"}
Đọc tài liệu [kiến trúc](./architecture.md) với đầy đủ tiêu đề, bảng biểu và điều hướng.
:::
:::tab{label="Markdown" value="markdown"}
Mở [bản sao Markdown của tài liệu kiến trúc](/vi/docs/lumen/architecture.md) và kiểm tra cùng nội dung văn bản công khai đó.
:::
:::tab{label="Chỉ mục agent" value="agents"}
Sử dụng [chỉ mục agent](https://omnitron.dev/llms.txt) để khám phá tài liệu mà không cần thu thập dữ liệu từ cây điều hướng.
:::
:::

## Tìm kiếm trong ấn phẩm này {#search-this-publication}

Mở ô tìm kiếm trên thanh tiêu đề và tìm từ khóa **Lumen architecture**. Nhấp vào một kết quả để đi tới tài liệu thực tế. Trình khách (client) tải các tài nguyên Pagefind từ đầu ra đã xuất bản của trang web này; không có dịch vụ tìm kiếm Titan nào tham gia. [Chỉ mục API](../reference/api-index.mdx) là một giao diện tương tác riêng biệt trên danh mục ký hiệu (symbol) được sinh tự động, đi kèm bộ lọc theo gói (package) và đường dẫn nhập (import-path).

Tìm kiếm toàn văn và lọc chỉ mục trả lời những câu hỏi khác nhau. Tìm kiếm toàn văn giúp tìm lời giải thích; chỉ mục API xác định một thành phần được export công khai. Không công cụ nào khẳng định rằng một hành vi runtime được mô tả đã được kiểm thử.

## Kiểm tra các ranh giới kết xuất {#inspect-rendering-boundaries}

[Hướng dẫn biên soạn](./authoring.md) bao gồm một sơ đồ Mermaid thực tế được kết xuất trên trình duyệt, đầu ra KaTeX tạo lúc build và một truy vấn kiểu Twoslash. Hãy so sánh HTML ban đầu và trạng thái đã kích hoạt của chúng. Phần mã nguồn dự phòng của sơ đồ, HTML đã sắp chữ của phương trình và chú thích do trình biên dịch tạo ra đều phản ánh một giai đoạn khác nhau trong quy trình.

Để biết chi tiết triển khai, hãy xem [quá trình build của trang này](./this-site.md). Để xem cú pháp được hỗ trợ và cách đăng ký, hãy dùng tài liệu [biên soạn](./authoring.md). Các bản minh họa này sử dụng giao diện Prism và runtime island có sẵn của trang web; chúng không bổ sung một framework ứng dụng riêng biệt nào.

## Xem thêm {#see-also}

- [Kiến trúc](./architecture.md)
- [Ví dụ biên soạn](./authoring.md)
- [Trường hợp sử dụng](./use-cases.md)
- [So sánh kỹ thuật](./comparison.md)
- [Triển khai của trang này](./this-site.md)
