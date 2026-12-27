---
sidebar_position: 1
id: "vi/foundations/principles"
slug: "/vi/docs/foundations/principles"
title: "Các nguyên tắc"
description: "Quyền riêng tư, quyền sở hữu, giao ước dùng chung và vận hành có trách nhiệm trên toàn bộ hệ thống."
locale: "vi"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# Các nguyên tắc {#principles}

Omnitron đưa mã ứng dụng và vận hành vào một hệ thống duy nhất mà bạn có thể
tự lưu trữ và kiểm tra. Quyền riêng tư, bảo mật và vận hành tin cậy định hình nên các ranh giới của nó.

## Giữ quyền sở hữu rõ ràng {#keep-ownership-explicit}

Người vận hành chọn nơi hệ thống chạy, nơi lưu trữ dữ liệu và ai
có thể kiểm soát nó. Không có control plane bắt buộc nào từ nhà cung cấp. Telemetry vận hành
phục vụ người vận hành thông qua bộ lưu trữ được cấu hình và các kết nối fleet.

Hãy ghi chép tài liệu về các kết nối bên ngoài, phân biệt thẩm quyền ứng dụng với thẩm quyền
người vận hành, đồng thời giữ cho kết quả phát hành và khôi phục luôn minh bạch. Đây là những giao ước
kỹ thuật, chứ không phải lời hứa rằng chỉ riêng việc tự lưu trữ sẽ bảo vệ an toàn cho hệ thống. Tài liệu
[hướng dẫn quyền riêng tư và quyền sở hữu](./privacy.md) mô tả chi tiết các ranh giới này.

## Chia sẻ giao ước {#share-contracts}

Các trình khách Netron có thể biên dịch đối chiếu với giao diện dịch vụ mà không cần tạo
client SDK. Hãy đặt các kiểu dữ liệu đó trong một gói dùng chung hoặc dùng type-only import.
Đánh phiên bản cho giao ước khi các bên gọi được triển khai độc lập cần hành vi khác nhau.

Chữ ký TypeScript là một ràng buộc tại thời điểm biên dịch. Tại runtime, hãy xác thực
đầu vào, xác thực danh tính bên gọi và phân quyền cho từng thao tác được bảo vệ.
Quá trình tuần tự hóa không thay thế cho các bước kiểm tra đó.

## Kết hợp tường minh {#compose-explicitly}

Khai báo các provider, import và export trong các mô-đun. Sử dụng injection token
ở những nơi có các cách triển khai khác nhau. Cấu hình và ghi nhật ký được đăng ký mặc định dưới dạng
các mô-đun lõi; các năng lực bổ sung được kích hoạt theo tùy chọn.

Các phần phụ thuộc giữa các mô-đun vẫn rất quan trọng. Khóa phân tán cần Redis; một
mô-đun cơ sở dữ liệu cần driver và một kết nối đang hoạt động. Hãy đọc
[bản đồ mô-đun](../titan/modules/module-map.mdx) trước khi kết hợp một hệ thống.

Titan hỗ trợ cơ chế tự động khám phá hệ thống tệp tùy chọn, nhưng việc đăng ký mô-đun
tường minh giúp việc rà soát các phần phụ thuộc khi khởi động trở nên dễ dàng hơn.

## Làm cho vòng đời có thể quan sát được {#make-lifecycle-observable}

Các dịch vụ thu nhận tài nguyên trong quá trình khởi tạo và khởi động, sau đó giải phóng
chúng khi tắt. Hãy đặt thời gian chờ và đảm bảo việc tắt diễn ra an toàn đối với các tác vụ
đang xử lý. Hãy kiểm thử cả trường hợp khởi động thất bại và tắt bị gián đoạn bên cạnh luồng hoạt động bình thường.

[Tài liệu tham khảo vòng đời](../titan/application/lifecycle.md) mô tả
thứ tự thực hiện. Tránh dựa vào thứ tự xen kẽ chính xác của các provider không liên quan.

## Tách biệt runtime khỏi giám sát {#separate-runtime-from-supervision}

Một ứng dụng Titan là một tiến trình thông thường. Hãy sử dụng trình giám sát tiến trình phù hợp
với môi trường triển khai của bạn. Chỉ thêm Omnitron khi bạn cần mô hình dự án,
quản lý hạ tầng, quy trình phát hành hoặc các thao tác từ xa của nó.

CLI và web console sử dụng các dịch vụ RPC của daemon. Quyền truy cập vận hành
có danh tính và quyền hạn riêng; việc dùng chung một lớp truyền tải không cấp
cùng một thẩm quyền cho mọi bên gọi.

## Báo cáo những gì đã xảy ra {#report-what-happened}

Trả về các lỗi có định kiểu, ghi nhật ký đủ ngữ cảnh để chẩn đoán sự cố và giữ
các thông tin nhạy cảm ngoài phản hồi công khai. Trạng thái sẵn sàng, khởi động tiến trình
thành công và triển khai thành công là những khẳng định khác nhau. Hãy xác minh từng yếu tố tại
tầng sở hữu nó.

Để tìm hiểu thực hành triển khai, hãy tiếp tục với
[Sẵn sàng cho production](../deployment/production-readiness.md).
