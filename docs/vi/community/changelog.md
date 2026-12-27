---
sidebar_position: 3
id: "vi/community/changelog"
slug: "/vi/docs/community/changelog"
title: "Ghi chú phát hành"
description: "Những thay đổi đã phát hành trong Omnitron, nơi tìm mã nguồn tương ứng và cách lập kế hoạch nâng cấp."
locale: "vi"
canonicalId: "community/changelog"
canonicalSha256: "8b146a36bbecab0d"
---

# Ghi chú phát hành {#release-notes}

[Mục lục API](../reference/api-index.mdx) bao gồm 35 gói trong
[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40).
Trang này nêu bật các thay đổi ảnh hưởng đến việc thiết lập, mã ứng dụng và vận hành.
Để xem mọi bản phát hành, hãy tham khảo [nhật ký thay đổi đầy đủ](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Những thay đổi trong phiên bản 0.4.40 {#where-to-find-release-notes}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Xem lại bản sao lưu và phạm vi workspace trong [Console](../omnitron/console.md#backups) | Thanh bên và bảng lệnh nhóm các tác vụ của controller và dự án thành năm phần. Trang **Backups** mới (`/backups`) hiển thị mức độ bao phủ, các bản ghi lưu trữ có thể tìm kiếm và biên nhận thao tác. Việc chỉnh sửa đích SSH của một node sẽ xóa thông tin xác thực trước đó và yêu cầu chọn lại một cách tường minh. |
| Tải lại một module Lua của gateway cục bộ | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) đối chiếu một thay đổi `lua/*.lua` giữa hai Git commit với các tệp đang được gắn trực tiếp và xác minh các worker OpenResty thay thế trong khi vẫn giữ nguyên container. |
| Khôi phục lượt tải lên gateway trực tiếp bị từ chối | Bên nhận ghi các tệp lưu trữ gửi đến dưới danh nghĩa tài khoản dịch vụ đã đăng ký (`0600`) và xác thực danh tính tệp trước khi phát hành. [Staging gateway](../omnitron/releases.md#prepare-gateway) hỗ trợ một lần thử lại chỉ dành cho tệp tĩnh đã được duyệt sau khi bị từ chối. |
| Tiếp tục quá trình bàn giao backend bị gián đoạn | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kiểm tra ở chế độ chỉ đọc một quá trình kích hoạt bị gián đoạn. Các bản cài đặt người dùng macOS được quản lý sẽ xác minh trạng thái giám sát đã gỡ tải và hỗ trợ [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) sau khi nguồn được khôi phục thoát. |
| Giới hạn thời gian tắt máy nhẹ nhàng trong [Titan](../titan/application/shutdown.md#appstop-options) | Lời gọi trực tiếp `app.stop({ timeout })` dùng chung một mốc thời hạn đơn điệu xuyên suốt các giai đoạn rút kết nối, hook, tác vụ tắt máy, giải phóng tài nguyên, dừng Netron và các trình xử lý dọn dẹp. |
| Giữ tiêu điểm và thao tác cuộn nhất quán trên giao diện | [`MobileSidenav` của Prism](../frontend/prism/layouts.md#behaviour) đóng ngăn kéo, đồng thời giải phóng bẫy tiêu điểm và khóa cuộn khi giao diện desktop tiếp quản. [Đồ thị tri thức](../frontend/prism/components.md#knowledgegraph) gắn nhãn hộp thoại mở rộng theo tiêu đề của nó và trả tiêu điểm về nút Expand. [Các tab của Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) giữ các bảng đang có tiêu điểm ở trạng thái hoạt động trong quá trình hydrate và trì hoãn việc thu gọn bảng khi đang nhấn con trỏ. |

## Những thay đổi trong phiên bản 0.4.39 {#release-0-4-39}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Commit một [lô sự kiện Titan](../titan/modules/events.mdx#transactions) | Thao tác commit hiện chờ từng xác nhận và dừng lại khi có lỗi. Chỉ sử dụng mỗi lô một lần và đối soát các tác động trước đó. |
| Giữ nguyên công việc chưa lưu | [Thông báo cập nhật của Prism](../frontend/prism/components.md#update-notices) tách biệt bản dựng mới khỏi lỗi tải tài nguyên. [Console](../omnitron/console.md#publishing-console-updates) cung cấp tùy chọn tải lại trang mà vẫn giữ nguyên các trình soạn thảo. |
| Chẩn đoán lần khởi động lại | Sử dụng [thế hệ khởi chạy](../omnitron/console.md#which-launch) khi kiểm tra trạng thái sẵn sàng. Lịch sử log có thể kéo dài qua nhiều lần khởi động lại. Việc từ chối truy cập sẽ xóa các snapshot bị ảnh hưởng. |
| Cải thiện lần vẽ đầu tiên | [Bố cục Lumen](../lumen/this-site.md#client-asset-url) có thể tải trước phông chữ có dấu vân tay và dùng chung các URL CSS giống nhau. Prism định vị trang đang hoạt động trong thanh bên trước khi kích hoạt. |
| Xem xét một nhánh mới hơn | [Ghim cả hai bản sửa đổi nguồn](../omnitron/releases.md#published-source) cho một lần cập nhật duy nhất. Bản checkout đã đăng ký vẫn được giữ nguyên tại chỗ. |
| Xác minh bằng chứng hạ tầng trước đó | [Kiểm tra điểm gắn kết](../omnitron/backend-handoff.md#historical-mounts) có thể xác thực một biên nhận lịch sử đầy đủ bằng cùng một quan sát Docker. Phân phối gốc phân bổ ngân sách thời gian cho cả việc xác thực và giải nén tệp lưu trữ. |

## Những thay đổi trong phiên bản 0.4.38 {#release-0-4-38}

| Tác vụ | Thay đổi |
| --- | --- |
| Cài đặt gói | Máy trạm và CI có thể [tải gói mà không cần đăng nhập](../getting-started/package-registry.md). Việc xuất bản vẫn yêu cầu trình xuất bản được quản lý. |
| Xác nhận gửi sự kiện cục bộ | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) cho phép bên gửi chờ các listener trực tiếp xử lý trước khi đánh dấu một mục outbox là đã gửi. Bên nhận vẫn cần xử lý các sự kiện trùng lặp. |
| Cập nhật gateway | Một [thay đổi gateway](../omnitron/releases.md#prepare-gateway) đã được duyệt có thể stage một module Lua OpenResty hiện có trên các máy chủ tương thích. Quá trình duyệt bao gồm các worker đang chạy, cả hai cây tệp và bản phát hành hoàn trả. |
| Đánh giá lần khởi chạy thất bại | Đường dẫn triển khai được giữ lại kiểm tra các kết quả thăm dò HTTP mới nhất. Việc thấy cùng một lỗi đã lưu trong cache nhiều lần không thể cấp phép thực hiện rollback. |
| Khôi phục quá trình xuất bản | Nếu chỉ thiếu bản phát hành GitHub, hãy [xác minh workspace phát hành gốc](./contributing.md#browser-approval-for-a-package-batch) trước khi sửa chữa. |

## Các thay đổi gần đây theo tác vụ {#recent-changes}

- **0.4.37** đặt việc bảo toàn hạ tầng làm mặc định cho các bản cập nhật stack
  Xec. Các gateway trực tiếp hiện có thể stage các tài nguyên tĩnh mới trước khi
  chuyển đổi. Hãy kiểm tra [điều kiện tiếp nhận phát hành](../omnitron/releases.md) trước.
- **0.4.35–0.4.36** bổ sung bước chuyển đổi SDK registry có kiểm duyệt và chuẩn bị
  snapshot rollback trong khi các ứng dụng vẫn tiếp tục chạy.
- **0.4.32** bổ sung tính năng sao chép mã nguồn hỗ trợ bàn phím trong Lumen. Netron
  React bổ sung khả năng xóa truy vấn và dọn cache cho các view đang được gắn.

## Những thay đổi trong phiên bản 0.4.17 {#release-0-4-17}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Khôi phục quyền truy cập | Chủ sở hữu bản cài đặt có thể đăng ký passkey và lưu giữ các mã dùng một lần ngoại tuyến. Một ứng dụng đã ghép nối sau đó có thể thay thế mật khẩu của chủ sở hữu và thu hồi các phiên trước đó. [Khôi phục chủ sở hữu](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK của dự án | Một bản phát hành có thể yêu cầu các tệp lưu trữ SDK được commit cùng với ứng dụng. Sau khi phát triển cục bộ, hãy khôi phục bản phân phối đó bằng `omnitron sdk vendored` và xác minh các tệp đã cài đặt bằng `omnitron sdk status`. [Lựa chọn SDK](../omnitron/releases.md) |
| Lưu trữ đối tượng | Các bản sao S3 giữ nguyên các khóa chứa Unicode, dấu cách và chuỗi thoát phần trăm nguyên văn. [Thao tác lưu trữ](../titan/modules/storage.md#operations) |

## Những thay đổi trong phiên bản 0.4.16 {#release-0-4-16}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Triển khai từ xa | Khi kết nối bị ngắt, controller có thể sử dụng kết quả khởi động và các tệp đã kiểm tra của node nhận để thử lại. Quá trình khởi động một phần sẽ báo cáo các ứng dụng đã trực tuyến. [Khôi phục triển khai](../omnitron/releases.md) |
| Tài liệu | Lumen giữ nguyên tiêu đề bảng và căn chỉnh cột trên HTML, Markdown và PDF. Chú thích trong mã nguồn vẫn dễ đọc ở cả hai giao diện sáng và tối. Breadcrumb tuân theo giao diện đang hoạt động ngay từ trang được kết xuất đầu tiên. [Lumen](../lumen/architecture.md) |
| Ứng dụng React | Prism giữ nguyên trạng thái thành phần con khi danh sách provider được dựng lại. Netron cô lập các phiên bộ nhớ mặc định cho từng client và tôn trọng bộ nhớ trình duyệt được chỉ định tường minh trong React client và authentication provider của mình. [Netron cho React](../frontend/netron/multi-backend.md) |
| Thông báo | Việc đóng Rotif trong quá trình khởi động sẽ giải phóng các publisher đang chờ. Các đăng ký đa tiến trình giữ nguyên đầy đủ các mẫu kênh. [Thông báo Titan](../titan/modules/notifications.mdx) |

## Những thay đổi trong phiên bản 0.4.15 {#release-0-4-15}

| Nếu bạn muốn… | Bắt đầu tại đây |
| --- | --- |
| Làm việc với nhiều agent trong một dự án | Tạo một phòng, chọn trưởng nhóm và kết nối các adapter cục bộ. Các thành viên có thể chia sẻ ghi chú và nhận nhiệm vụ. [Agent Studio](../omnitron/studio.md#team-room) |
| Tự động hóa một thao tác | Vẽ một luồng, xem trước sự kiện mẫu và duyệt bản sửa đổi tiếp theo trước khi kích hoạt. Một controller đã đăng ký khác có thể nhận bản nháp chưa kích hoạt để tự xem xét. [Luồng sự kiện](../omnitron/flows.md) |
| Tìm hiểu lý do một node phát cảnh báo lưu trữ | Kiểm tra các quan sát RAID và NVMe của node Linux báo cáo lỗi trong Console. [Tình trạng lưu trữ máy chủ](../omnitron/diagnostics.md#host-storage-health) |
| Xây dựng trang tài liệu | Lumen nhường quyền thực thi giữa các trang trong quá trình kết xuất song song và có thể phục vụ một thế hệ đã xuất bản mà không cần tải trình kết xuất của nó. [Kết xuất tập tài liệu lớn](../lumen/architecture.md#rendering-a-large-corpus) |

Bản phát hành này cũng bao gồm các cập nhật về controller, lưu giữ bản phát hành, Netron React và Prism. Để xem danh sách đầy đủ và các bản phát hành trước đó, hãy đọc [nhật ký thay đổi của kho lưu trữ](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md).

## Đối chiếu bản cài đặt với mã nguồn {#versioning-policy}

1. Kiểm tra gói đã cài đặt bằng `npm ls @omnitron-dev/titan`, hoặc thay bằng gói mà ứng dụng của bạn sử dụng.
2. Mở Git tag tương ứng. Các tệp manifest của tag đó khai báo các runtime được hỗ trợ và phạm vi peer dependency.
3. Đối với các thay đổi được mô tả là **main**, hãy kiểm tra commit được nêu tên trước khi phụ thuộc vào chúng. **Design proposal** xác định một đặc tả có phần công việc vẫn chưa được triển khai.

### Cách các phiên bản gói tương ứng với nhau {#per-package-versioning}

Quy trình phát hành Xec chuyển các ghi chú **Unreleased** đã soạn thảo vào phần có số phiên bản khi chuẩn bị một bản phát hành. Kho lưu trữ sử dụng một phiên bản phát hành duy nhất cho toàn bộ tập gói được xuất bản. Các dự án độc lập như Xec và Kysera có lịch sử phát hành riêng. [Quy trình phát hành](./contributing.md#release-process)

### Khả năng tương thích trước bản 1.0 {#pre-10-exception}

Một bản phát hành phụ (minor) trước phiên bản 1.0 có thể thay đổi các giao ước công khai. Hãy kiểm tra đồng thời cả client và server khi nâng cấp các dịch vụ được triển khai độc lập.

## Lập kế hoạch nâng cấp {#upgrade-guides}

Đọc các mục nhật ký thay đổi ở giữa, ghim đồ thị phụ thuộc và kiểm thử các luồng mà dự án của bạn sử dụng. Bản cập nhật runtime cũng cần một bản dựng ứng dụng tương thích và lộ trình khôi phục đã được kiểm chứng. [Khả năng tương thích](../reference/compatibility.md) · [Cập nhật runtime](../omnitron/cli.md#local-runtime-updates)

### Xác định các thay đổi gây gián đoạn tương thích {#breaking-change-communication}

So sánh nhật ký thay đổi của hai tag, các khai báo công khai và ghi chú di chuyển cho các luồng mà ứng dụng của bạn sử dụng. [Hướng dẫn di chuyển](../titan/migrations/index.md) mô tả các bước chuyển đổi cụ thể và chỉ rõ các thiết kế đang được đề xuất.

### Kiểm tra phạm vi hỗ trợ {#support-windows}

Để biết các yêu cầu về runtime, hãy tham khảo [Khả năng tương thích](../reference/compatibility.md). [Chính sách bảo mật](./security.md#supported-versions) xác định các dòng phát hành được hỗ trợ tiếp nhận báo cáo lỗ hổng.

## Theo dõi các bản phát hành {#subscribe-to-releases}

### Ngày xuất bản {#release-cadence}

Sử dụng Git tag để xác định ngày phát hành của một phiên bản. [Kho lưu trữ gói](../getting-started/package-registry.md) ghi lại thời điểm nhập đối với các tệp lưu trữ đã di chuyển. Hãy kiểm tra chính xác phiên bản gói và tính toàn vẹn khi so sánh các bản phát hành.

GitHub cung cấp [kho lưu trữ bản phát hành](https://github.com/omnitron-dev/omni/releases) và [nguồn cấp Atom](https://github.com/omnitron-dev/omni/releases.atom). Để kiểm tra một gói độc lập, hãy chạy `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Tài liệu tham khảo liên quan {#see-also}

Tìm gói theo vai trò trong [mục lục gói](../reference/packages.md), hoặc kiểm tra một ký hiệu công khai trong [mục lục API](../reference/api-index.mdx).
