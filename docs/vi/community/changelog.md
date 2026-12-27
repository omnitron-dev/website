---
sidebar_position: 3
id: "vi/community/changelog"
slug: "/vi/docs/community/changelog"
title: "Ghi chú phát hành"
description: "Những gì đã được phát hành trong Omnitron, nơi tìm mã nguồn tương ứng và cách lập kế hoạch nâng cấp."
locale: "vi"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Ghi chú phát hành {#release-notes}

[Chỉ mục API](../reference/api-index.mdx) bao quát 35 gói trong
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39).
Trang này tổng hợp các thay đổi nổi bật ảnh hưởng đến quá trình thiết lập, mã ứng dụng và vận hành.
Để xem mọi bản phát hành, hãy tham khảo [nhật ký thay đổi đầy đủ](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md).

## Những gì đã phát hành trong 0.4.39 {#where-to-find-release-notes}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Commit một [lô sự kiện Titan](../titan/modules/events.mdx#transactions) | Thao tác commit hiện chờ từng xác nhận (acknowledgement) và dừng lại khi có lỗi. Hãy sử dụng mỗi lô một lần và đối soát lại các tác động trước đó. |
| Giữ nguyên công việc chưa lưu | [Thông báo cập nhật Prism](../frontend/prism/components.md#update-notices) tách biệt bản dựng mới khỏi lỗi tải tài nguyên. [Console](../omnitron/console.md#publishing-console-updates) cung cấp tùy chọn tải lại trang mà vẫn giữ nguyên các trình soạn thảo. |
| Chẩn đoán lần khởi động lại | Sử dụng [thế hệ khởi chạy](../omnitron/console.md#which-launch) khi kiểm tra trạng thái sẵn sàng. Lịch sử log có thể kéo dài qua nhiều lần khởi động lại. Việc từ chối quyền truy cập sẽ xóa các snapshot bị ảnh hưởng. |
| Cải thiện lần hiển thị đầu tiên (first paint) | [Bố cục Lumen](../lumen/this-site.md#client-asset-url) có thể tải trước phông chữ có dấu vân tay (fingerprinted) và dùng chung các URL CSS giống hệt nhau. Prism định vị trang đang hoạt động trong thanh bên trước khi kích hoạt. |
| Xem xét nhánh mới hơn | [Ghim cả hai phiên bản mã nguồn](../omnitron/releases.md#published-source) cho một lần cập nhật duy nhất. Bản checkout đã đăng ký vẫn được giữ nguyên tại chỗ. |
| Xác minh bằng chứng hạ tầng trước đó | [Kiểm tra mount](../omnitron/backend-handoff.md#historical-mounts) có thể xác thực một biên nhận lịch sử đầy đủ bằng cùng quan sát Docker đó. Cơ chế phân phối gốc (native delivery) tính toán hạn mức cho cả việc xác thực lẫn giải nén tệp lưu trữ. |

## Những gì đã phát hành trong 0.4.38 {#release-0-4-38}

| Tác vụ | Thay đổi |
| --- | --- |
| Cài đặt gói | Máy trạm và CI có thể [tải gói mà không cần đăng nhập](../getting-started/package-registry.md). Việc xuất bản vẫn yêu cầu trình xuất bản được quản lý. |
| Xác nhận phân phối sự kiện cục bộ | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) cho phép producer chờ các listener trực tiếp trước khi đánh dấu một mục outbox là đã giao. Consumer vẫn cần xử lý các sự kiện trùng lặp. |
| Cập nhật gateway | Một [thay đổi gateway](../omnitron/releases.md#prepare-gateway) đã được rà soát có thể chuẩn bị sẵn (stage) một mô-đun OpenResty Lua hiện có trên các máy chủ tương thích. Quá trình rà soát bao gồm các worker đang chạy, cả hai cây thư mục và bản phát hành quay lui. |
| Đánh giá lần khởi chạy thất bại | Đường dẫn triển khai được giữ lại sẽ kiểm tra kết quả thăm dò HTTP mới. Việc gặp lại cùng một lỗi được lưu trong bộ nhớ đệm nhiều lần không thể cấp quyền cho thao tác rollback. |
| Khôi phục bản xuất bản | Nếu chỉ thiếu bản phát hành GitHub, hãy [xác minh không gian làm việc phát hành gốc](./contributing.md#browser-approval-for-a-package-batch) trước khi khắc phục. |

## Các thay đổi gần đây theo tác vụ {#recent-changes}

- **0.4.37** đặt việc bảo toàn hạ tầng làm mặc định cho các bản cập nhật
  stack Xec. Các gateway trực tiếp hiện có có thể chuẩn bị sẵn tài nguyên tĩnh mới
  trước khi chuyển đổi. Hãy kiểm tra [quy trình phê duyệt phát hành](../omnitron/releases.md) trước.
- **0.4.35–0.4.36** bổ sung quá trình chuyển đổi registry SDK đã được rà soát và
  chuẩn bị snapshot rollback trong khi các ứng dụng vẫn tiếp tục chạy.
- **0.4.32** bổ sung tính năng sao chép mã nguồn hỗ trợ bàn phím trong Lumen. Netron
  React bổ sung khả năng xóa truy vấn và làm sạch bộ nhớ đệm cho các view đã gắn (mounted).

## Những gì đã phát hành trong 0.4.17 {#release-0-4-17}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Khôi phục quyền truy cập | Chủ sở hữu bản cài đặt có thể đăng ký passkey và lưu giữ mã dùng một lần ngoại tuyến. Một ứng dụng đã ghép nối sau đó có thể thay thế mật khẩu của chủ sở hữu và thu hồi các phiên trước đó. [Khôi phục chủ sở hữu](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Project SDK | Một bản phát hành có thể yêu cầu các tệp lưu trữ SDK được commit cùng với ứng dụng. Sau khi phát triển cục bộ, hãy khôi phục bản phân phối đó bằng `omnitron sdk vendored` và xác minh các tệp đã cài đặt bằng `omnitron sdk status`. [Lựa chọn SDK](../omnitron/releases.md) |
| Lưu trữ đối tượng | Các thao tác sao chép S3 giữ nguyên các khóa chứa ký tự Unicode, khoảng trắng và chuỗi thoát phần trăm nguyên văn. [Thao tác lưu trữ](../titan/modules/storage.md#operations) |

## Những gì đã phát hành trong 0.4.16 {#release-0-4-16}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Triển khai từ xa | Khi kết nối bị gián đoạn, bộ điều khiển có thể sử dụng kết quả khởi động của nút nhận và các tệp đã kiểm tra để thử lại. Một lần khởi động một phần sẽ báo cáo các ứng dụng đã trực tuyến. [Khôi phục triển khai](../omnitron/releases.md) |
| Tài liệu | Lumen giữ nguyên tiêu đề bảng và căn chỉnh cột trên các định dạng HTML, Markdown và PDF. Chú thích trong mã nguồn vẫn dễ đọc ở cả hai giao diện sáng/tối. Đường dẫn điều hướng (breadcrumbs) tuân theo giao diện đang hoạt động ngay từ trang kết xuất đầu tiên. [Lumen](../lumen/architecture.md) |
| Ứng dụng React | Prism giữ nguyên trạng thái thành phần con khi danh sách provider được tạo lại. Netron cô lập các phiên bộ nhớ mặc định theo từng client và tuân thủ bộ nhớ trình duyệt được chỉ định rõ ràng trong React client và provider xác thực của mình. [Netron cho React](../frontend/netron/multi-backend.md) |
| Thông báo | Đóng Rotif trong khi khởi động sẽ giải phóng các publisher đang chờ. Các đăng ký đa tiến trình giữ nguyên đầy đủ các mẫu kênh. [Thông báo Titan](../titan/modules/notifications.mdx) |

## Những gì đã phát hành trong 0.4.15 {#release-0-4-15}

| Nếu bạn muốn… | Bắt đầu tại đây |
| --- | --- |
| Làm việc với nhiều agent trong một dự án | Tạo phòng, chọn trưởng nhóm và kết nối các adapter cục bộ. Các thành viên có thể chia sẻ ghi chú và nhận nhiệm vụ. [Agent Studio](../omnitron/studio.md#team-room) |
| Tự động hóa một thao tác | Vẽ luồng xử lý, xem trước sự kiện mẫu và rà soát phiên bản tiếp theo trước khi kích hoạt. Một bộ điều khiển đã đăng ký khác có thể nhận bản nháp chưa kích hoạt để tự rà soát. [Luồng sự kiện](../omnitron/flows.md) |
| Tìm hiểu lý do một nút phát cảnh báo lưu trữ | Kiểm tra các thông số quan sát RAID và NVMe của nút Linux đã báo cáo trong Console. [Tình trạng lưu trữ máy chủ](../omnitron/diagnostics.md#host-storage-health) |
| Xây dựng trang tài liệu | Lumen nhường luồng giữa các trang trong quá trình kết xuất song song và có thể phục vụ một thế hệ đã xuất bản mà không cần tải trình kết xuất của nó. [Kết xuất tập tài liệu lớn](../lumen/architecture.md#rendering-a-large-corpus) |

Bản phát hành này cũng bao gồm các cập nhật cho bộ điều khiển, cơ chế lưu giữ bản phát hành, Netron React và Prism. Để xem danh sách đầy đủ và các bản phát hành trước đó, hãy đọc [nhật ký thay đổi của kho lưu trữ](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md).

## Đối chiếu bản cài đặt với mã nguồn {#versioning-policy}

1. Kiểm tra gói đã cài đặt bằng `npm ls @omnitron-dev/titan`, hoặc thay thế bằng gói mà ứng dụng của bạn sử dụng.
2. Mở thẻ Git tương ứng. Các tệp manifest trong đó khai báo các runtime được hỗ trợ và phạm vi peer dependency.
3. Đối với các thay đổi được mô tả là **main**, hãy kiểm tra commit được nêu tên trước khi phụ thuộc vào chúng. **Design proposal** xác định một đặc tả kỹ thuật vẫn còn phần việc cần triển khai.

### Cách các phiên bản gói khớp với nhau {#per-package-versioning}

Quy trình phát hành Xec chuyển các ghi chú **Unreleased** đã biên soạn vào phần có gắn số phiên bản khi chuẩn bị một bản phát hành. Kho lưu trữ sử dụng một phiên bản phát hành duy nhất cho toàn bộ tập gói được xuất bản. Các dự án độc lập như Xec và Kysera có lịch sử phát hành riêng. [Quy trình phát hành](./contributing.md#release-process)

### Tính tương thích trước phiên bản 1.0 {#pre-10-exception}

Một bản phát hành phụ (minor) trước 1.0 có thể thay đổi các giao ước công khai (public contracts). Hãy kiểm tra đồng thời cả client và server khi nâng cấp các dịch vụ được triển khai độc lập.

## Lập kế hoạch nâng cấp {#upgrade-guides}

Hãy đọc các mục nhật ký thay đổi ở giữa các phiên bản, ghim đồ thị phụ thuộc của bạn và kiểm thử các luồng mà dự án đang sử dụng. Một bản cập nhật runtime cũng cần một bản dựng ứng dụng tương thích và một đường dẫn khôi phục đã được kiểm thử. [Tính tương thích](../reference/compatibility.md) · [Cập nhật runtime](../omnitron/cli.md#local-runtime-updates)

### Xác định các thay đổi gây gián đoạn {#breaking-change-communication}

So sánh nhật ký thay đổi giữa hai thẻ phiên bản, các khai báo công khai và ghi chú di chuyển (migration notes) cho những luồng mà ứng dụng của bạn sử dụng. [Hướng dẫn di chuyển](../titan/migrations/index.md) mô tả các bước chuyển đổi cụ thể và xác định các thiết kế đang được đề xuất.

### Kiểm tra hỗ trợ {#support-windows}

Để biết các yêu cầu về runtime, hãy tham khảo [Tính tương thích](../reference/compatibility.md). [Chính sách bảo mật](./security.md#supported-versions) xác định các dòng phát hành được hỗ trợ cho báo cáo lỗ hổng bảo mật.

## Theo dõi các bản phát hành {#subscribe-to-releases}

### Ngày xuất bản {#release-cadence}

Sử dụng thẻ Git để xác định ngày của một bản phát hành. [Kho lưu trữ gói](../getting-started/package-registry.md) ghi lại thời điểm nhập (import) đối với các tệp lưu trữ đã di chuyển. Hãy kiểm tra chính xác phiên bản gói và tính toàn vẹn khi so sánh các bản phát hành.

GitHub cung cấp [kho lưu trữ bản phát hành](https://github.com/omnitron-dev/omni/releases) và [nguồn cấp Atom](https://github.com/omnitron-dev/omni/releases.atom). Để kiểm tra một gói một cách độc lập, hãy chạy `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Tài liệu tham khảo liên quan {#see-also}

Tìm một gói theo vai trò của nó trong [chỉ mục gói](../reference/packages.md), hoặc kiểm tra một biểu tượng công khai (public symbol) trong [chỉ mục API](../reference/api-index.mdx).
