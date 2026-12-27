---
id: "vi/deployment/production-readiness"
slug: "/vi/docs/deployment/production-readiness"
title: "Mức độ sẵn sàng cho production"
description: "Danh sách kiểm tra nghiệm thu thực tế cho triển khai, khả năng quan sát, kiểm soát truy cập và khôi phục."
locale: "vi"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Mức độ sẵn sàng cho production {#production-readiness}

Một tiến trình khởi chạy được mới chỉ là bước kiểm tra đầu tiên. Trước khi tiếp nhận lưu lượng production, hãy xác minh hợp đồng ứng dụng, các thành phần phụ thuộc, tạo phẩm triển khai và quy trình khôi phục.

## Định nghĩa thế nào là sẵn sàng {#define-what-is-ready}

| Cổng kiểm soát | Bằng chứng cần thu thập | Tham chiếu |
| --- | --- | --- |
| Build | Một tạo phẩm có thể tái tạo từ commit và lockfile đã xác định | [Triển khai](./index.md) |
| Cấu hình | Các giá trị bắt buộc đã được xác thực; secret được cung cấp tại thời điểm chạy | [Cấu hình](../omnitron/configuration.md) |
| Dữ liệu | Quá trình migration đã hoàn tất và thông tin xác thực ứng dụng đã được kiểm thử | [Cơ sở dữ liệu](../titan/modules/database.mdx) |
| Ứng dụng | Một lời gọi RPC thực tế thành công với danh tính dự kiến | [Netron](../titan/netron.md) |
| Trạng thái sẵn sàng | Các thành phần phụ thuộc bắt buộc có thể kết nối được; lỗi sẽ loại bỏ trạng thái sẵn sàng | [Kiểm tra sức khỏe](../titan/modules/health.mdx) |
| Khả năng quan sát | Lỗi, mức độ bão hòa tài nguyên và sự cố phụ thuộc đều hiển thị rõ ràng | [Khả năng quan sát](../omnitron/observability.md) |
| Khôi phục | Có sẵn tạo phẩm trước đó và quy trình khôi phục dữ liệu đã được kiểm thử | [Tham chiếu CLI](../omnitron/cli.md) |

Hãy coi đây là các tiêu chí nghiệm thu cho khối lượng công việc của riêng bạn. Chỉ riêng sự hiện diện của module không chứng minh được bất kỳ cổng kiểm soát nào.

## Thiết lập ranh giới truy cập {#set-the-access-boundary}

Gắn kết các endpoint điều khiển cục bộ vào giao diện loopback hoặc một mạng bị hạn chế. Kết thúc TLS tại một proxy đáng tin cậy ở nơi phù hợp. Cấu hình xác thực và phân quyền ở cấp phương thức trước khi công khai các endpoint RPC.

Kiểm thử các thao tác được phép và bị từ chối bằng các danh tính riêng biệt. Kiểm tra để chắc chắn rằng log và thông báo lỗi hiển thị cho client không làm lộ thông tin xác thực hay chi tiết hạ tầng. Tách biệt chính sách nguồn gốc trình duyệt khỏi cơ chế xác thực: CORS kiểm soát hành vi của trình duyệt, không kiểm soát quyền truy cập giữa máy chủ với máy chủ.

Xem [bảo mật module](../titan/modules/security-checklist.mdx) và
[xác thực người vận hành](../omnitron/auth-rbac.md).

## Quan sát đúng các tín hiệu {#observe-the-right-signals}

Theo dõi lỗi yêu cầu, độ trễ, số lần khởi động lại tiến trình, mức độ bão hòa tài nguyên và các thành phần phụ thuộc mà mỗi ứng dụng yêu cầu. Gán cho mỗi cảnh báo một người phụ trách và một hành động cụ thể.

Bộ lắng nghe metric của daemon phục vụ `/metrics` và `/healthz`. Module health của Titan cung cấp thông tin sức khỏe ứng dụng qua RPC; việc import module này không tự động thêm các route kiểm tra sức khỏe HTTP vào ứng dụng của bạn. Hãy cấu hình ingress hoặc đầu dò của nền tảng trỏ tới một endpoint mà bạn thực sự đã triển khai.

Kiểm tra liveness trả lời câu hỏi tiến trình có nên được khởi động lại hay không. Kiểm tra readiness trả lời câu hỏi tiến trình có nên nhận lưu lượng hay không. Sự cố ở một thành phần phụ thuộc không nên tự động tạo ra vòng lặp khởi động lại vô tận.

## Diễn tập một bản phát hành {#rehearse-a-release}

1. Build từ một bản checkout sạch và lưu giữ lại bản sửa đổi mã nguồn cùng tạo phẩm.
2. Chạy migration cơ sở dữ liệu với đúng thông tin xác thực và chính sách khóa dự kiến.
3. Triển khai lên môi trường staging với cấu hình mang tính đại diện.
4. Thực thi một lời gọi RPC đã xác thực và các luồng người dùng cuối quan trọng.
5. Ngắt kết nối một thành phần phụ thuộc và xác nhận cơ chế timeout, cảnh báo và khôi phục.
6. Gửi SIGTERM khi hệ thống đang có tải và xác minh quá trình tắt hoàn tất trong thời gian giới hạn.
7. Khôi phục tạo phẩm trước đó và xác minh tính tương thích của nó với schema.

Khi sử dụng supervisor, hãy tuân theo tài liệu
[bộ điều phối](../omnitron/orchestrator.md) và
[thực hành vận hành](../omnitron/best-practices.md). Khi chạy Titan trực tiếp,
trình quản lý tiến trình của bạn sẽ chịu trách nhiệm về chính sách khởi động lại và triển khai cuốn chiếu.

## Điều phối các tiến trình được giám sát độc lập {#coordinate-independently-supervised-processes}

Ghi nhận riêng biệt các tạo phẩm của backend, guardian và execution-owner, cùng với danh mục ứng dụng, các stack đang bật, trạng thái theo dõi và các định nghĩa dịch vụ gốc. Quá trình chuyển giao bộ điều khiển phải giữ nguyên danh tính chủ sở hữu và các tiến trình ứng dụng; sau đó hãy xác minh việc kết nối lại RPC và khả năng truyền tải bền vững của log/outbox. Việc PID của bộ điều khiển thay đổi là điều bình thường, trong khi việc ứng dụng khởi động lại đòi hỏi phải có lý do giải thích.

Nếu cần thay thế tiến trình chủ sở hữu, hãy chuẩn bị một khung thời gian bảo trì giới hạn và các tạo phẩm trước đó trước khi dừng nó. Yêu cầu biên nhận tắt sạch sẽ của tiến trình chủ sở hữu và xác nhận rằng các tiến trình con của nó đã thoát trước khi khởi chạy bản thay thế. Không xóa checkpoint quyền sở hữu để bỏ qua một lần tắt không chắc chắn. Khôi phục các stack đang bật và trạng thái theo dõi từ ý định đã khai báo, đồng thời kiểm tra mức độ sẵn sàng ở cấp miền cũng như sự hiện diện của tiến trình trước khi chuyển sang máy chủ tiếp theo.

Giữ nội dung sao lưu và cấu hình riêng tư trên máy chủ sở hữu chúng bất cứ khi nào có thể; kế hoạch rà soát có thể chứa đường dẫn, checksum và kết quả xác minh. Xác thực các bản sao lưu SQLite trực tuyến thông qua API sao lưu của SQLite và các bước kiểm tra tính toàn vẹn. Việc đọc thành công một bản dump cơ sở dữ liệu chỉ chứng minh rằng tệp lưu trữ có thể đọc được, chứ không chứng minh việc khôi phục cơ sở dữ liệu thành công; hãy ghi lại bước xác minh nào đã thực sự được chạy.

## Tách biệt rollback mã nguồn và khôi phục dữ liệu {#keep-rollback-and-restore-separate}

Rollback mã nguồn không hoàn tác thay đổi đối với schema hoặc dữ liệu. Hãy ưu tiên các bản migration mang tính bổ sung khi phiên bản cũ và mới phải cùng tồn tại. Thực hiện sao lưu phù hợp với kho dữ liệu của bạn và xác minh quy trình khôi phục trong một môi trường cô lập.

Ghi nhận điểm khôi phục tối đa bạn có thể chấp nhận và thời gian thực tế để hoàn tất một lần khôi phục. Lưu trữ thông tin xác thực sao lưu tách biệt với thông tin xác thực ứng dụng. Tránh tình huống đến khi xảy ra sự cố mới phát hiện bản sao lưu phụ thuộc vào chính máy chủ đang gặp lỗi.

## Chẩn đoán sự cố {#diagnose-a-failure}

| Triệu chứng | Các bước kiểm tra đầu tiên |
| --- | --- |
| Bộ lắng nghe từ chối kết nối | Trạng thái tiến trình, địa chỉ gắn kết, cổng và đích đến của proxy |
| Thiếu dịch vụ RPC | Chính xác service id, đăng ký provider và log công khai dịch vụ |
| Xác thực thành công nhưng lời gọi thất bại | Danh sách vai trò của phương thức, audience của token và danh tính bên gọi |
| Một container đã dừng xuất hiện trở lại | [Đối soát hạ tầng](../omnitron/infrastructure.md); thay đổi ý định đã khai báo thông qua supervisor |
| Bản phát hành khởi chạy nhưng lưu lượng thất bại | Quá trình migration, cấu hình thời điểm chạy, kết nối đến thành phần phụ thuộc và trạng thái sẵn sàng |
| Quá trình tắt vượt quá thời gian cho phép | Các yêu cầu còn tồn đọng, tài nguyên đang mở và thời hạn của lifecycle hook |

Lưu giữ ghi chú sự cố kèm theo bản sửa đổi ứng dụng, các thay đổi cấu hình, dòng thời gian và bằng chứng quan sát được. Tiếp tục tham khảo
[Xử lý sự cố](../troubleshooting.md) để xem các triệu chứng riêng theo từng gói.
