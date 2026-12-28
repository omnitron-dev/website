---
sidebar_position: 3
id: "vi/community/changelog"
slug: "/vi/docs/community/changelog"
title: "Ghi chú phát hành"
description: "Những tính năng đã phát hành trong Omnitron, nơi tìm mã nguồn tương ứng và cách lập kế hoạch nâng cấp."
locale: "vi"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Ghi chú phát hành {#release-notes}

[Chỉ mục API](../reference/api-index.mdx) bao quát 35 gói trong
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42).
Trang này nêu bật các thay đổi ảnh hưởng đến việc thiết lập, mã ứng dụng và vận hành.
Để xem mọi bản phát hành, hãy xem [nhật ký thay đổi đầy đủ](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Những gì đã phát hành trong 0.4.42 {#where-to-find-release-notes}

- Lumen áp dụng kiểu hiển thị từ máy chủ trước khi các thành phần dùng chung khởi tạo bộ nhớ đệm. Các ví dụ tương tác vẫn chỉ tải khi cần.
- Netron React và Prism có thể gộp các yêu cầu đọc đồng thời trong phạm vi truy cập được chỉ định rõ. Titan cung cấp bộ đếm tiếp nhận yêu cầu và tuân thủ khoảng chờ trước khi thử lại.
- Quản trị viên có thể xóa riêng số liệu và nhật ký vận hành qua CLI hoặc Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Kiểm tra thay đổi của cổng cục bộ sau khi khởi động nguội mà không chạy ứng dụng. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Những gì đã phát hành trong 0.4.41 {#release-0-4-41}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Diễn tập migration PostgreSQL bổ sung với chủ sở hữu dữ liệu độc lập | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) và `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) xác minh các bản phát hành hiện hành, bản ứng viên và bản quay lui tương thích với một chủ sở hữu dữ liệu PostgreSQL chuyên biệt (`OmnitronPreservedDataOwner`) có cơ chế rào chắn trình ghi (writer fencing), kiểm tra phân vùng hằng tháng và biên nhận khôi phục bền vững. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) chuẩn bị bản quay lui handler cùng SDK và `reviewRegistryCliRelease` xác minh các chương trình migration registry lịch sử. |
| Chạy tác vụ PostgreSQL trực tuyến giữa các migration đã commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) bổ sung các callback `afterMigration` và `afterMigrationPrefix` dùng chung một session advisory lock, `MigrationSqlClient` được mượn, `db` Kysely được mượn và `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` áp dụng tiền tố bao gồm cả đích. |
| Cộng tác trên tài liệu trực tiếp và quy trình duyệt có cấu trúc | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) mở rộng `LumenService` lên 38 phương thức RPC qua 14 migration (`lumen_001`–`lumen_014`): chỉnh sửa vùng với con trỏ có thể tiếp tục, lịch sử phiên bản và khôi phục, thảo luận gắn neo và lượt nhắc, đề xuất, luồng/giai đoạn/túc số/lời nhắc/leo thang/cân bằng lại duyệt có điều kiện, luồng tổng quan/phân tích duyệt, biên nhận đã đọc hộp thư cá nhân và đồng bộ vùng chọn Redis đa thực thể (`createRedisLiveEditBus`). [Không gian làm việc nghiên cứu Prism](../frontend/prism/research.md) bổ sung `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, phương trình/bảng TipTap trực quan và `useKnowledgeNavigation`. |
| Ánh xạ vùng chọn DOM sang mã nguồn Markdown và theo dõi các phương án chứng minh toán học | `@omnitron-dev/lumen-ast` bổ sung `projectTextRange` để chiếu chính xác từ nguồn sang văn bản UTF-16 ([Soạn thảo](../lumen/authoring.md#programmatic-ast-and-ui)), và `@omnitron-dev/lumen` bổ sung ấn phẩm toán học `CorpusGraph` cùng tính toán lại hỗ trợ đa chứng minh ([Tổng quan Lumen](../lumen/overview.md#mathematical-publications)). |
| Xóa bộ nhớ đệm cũ khi thu hồi quyền truy cập | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) xóa cả mục truy vấn thông thường lẫn truy vấn vô hạn và `keepPreviousData` khi nhận phản hồi 401/403 cuối cùng, đồng thời hủy các lượt đọc đang chờ trên `setError`; `@omnitron-dev/netron-browser/middleware` (và `@omnitron-dev/prism/netron`) xuất `errorStatus` cùng với `isAuthError`. |
| Phân loại cảnh báo, luồng, container, trace và bảng điều khiển trong [Console](../omnitron/console.md) | Hộp thư thông báo cảnh báo và luồng hợp nhất (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` và `ReviewDialog`), kiểm tra phiên bản lạc quan trên quy tắc cảnh báo (`expectedRevision`), ràng buộc `expectedContainerId` cho hành động container, điều hướng từ Logs sang Traces, tìm kiếm dự án và pipeline, hết hạn trạng thái sẵn sàng cũ và chỉnh sửa bảng điều khiển bằng bàn phím. |

## Những gì đã phát hành trong 0.4.40 {#release-0-4-40}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Xem lại bản sao lưu và phạm vi không gian làm việc trong [Console](../omnitron/console.md#backups) | Thanh bên và bảng lệnh nhóm các tác vụ bộ điều khiển và dự án thành năm phần. Trang **Backups** mới (`/backups`) hiển thị mức độ bao phủ, bản ghi lưu trữ có thể tìm kiếm và biên nhận thao tác. Việc chỉnh sửa đích SSH của một node sẽ xóa thông tin xác thực trước đó và yêu cầu chọn lại tường minh. |
| Tải lại một mô-đun Lua gateway cục bộ | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) xem xét một thay đổi `lua/*.lua` giữa hai commit Git đối chiếu với các tệp đang mount trực tiếp và xác minh các worker OpenResty thay thế trong khi vẫn giữ nguyên container. |
| Khôi phục lượt tải lên gateway trực tiếp bị từ chối | Bên nhận ghi các tệp lưu trữ đến dưới tài khoản dịch vụ đã đăng ký (`0600`) và xác thực danh tính tệp trước khi công bố. [Chuẩn bị gateway](../omnitron/releases.md#prepare-gateway) hỗ trợ một lần thử lại chỉ dành cho tệp tĩnh đã được xem xét sau khi bị từ chối. |
| Tiếp tục quá trình chuyển giao backend bị gián đoạn | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kiểm tra ở chế độ chỉ đọc một lần kích hoạt bị gián đoạn. Các bản cài đặt người dùng macOS được quản lý xác minh việc giám sát đã dỡ bỏ và hỗ trợ [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) sau khi nguồn được khôi phục thoát. |
| Giới hạn thời gian tắt máy nhẹ nhàng trong [Titan](../titan/application/shutdown.md#appstop-options) | Lệnh gọi trực tiếp `app.stop({ timeout })` dùng chung một hạn chót đơn điệu xuyên suốt quá trình rút kết nối, các hook, tác vụ tắt máy, giải phóng tài nguyên, dừng Netron và các trình xử lý dọn dẹp. |
| Giữ tiêu điểm và cuộn trang ổn định trong giao diện | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) đóng ngăn kéo và giải phóng bẫy tiêu điểm cũng như khóa cuộn khi giao diện desktop tiếp quản. [Đồ thị tri thức](../frontend/prism/components.md#knowledgegraph) gắn nhãn hộp thoại mở rộng theo tiêu đề của nó và trả tiêu điểm về nút Mở rộng. [Các tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) giữ các bảng đang có tiêu điểm hoạt động trong quá trình hydrate và hoãn thu gọn bảng khi đang nhấn con trỏ. |

## Những gì đã phát hành trong 0.4.39 {#release-0-4-39}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Commit một [lô sự kiện Titan](../titan/modules/events.mdx#transactions) | Lệnh commit giờ đây chờ từng xác nhận và dừng lại khi gặp lỗi. Chỉ sử dụng mỗi lô một lần và đối soát các tác động trước đó. |
| Giữ nguyên công việc chưa lưu | [Thông báo cập nhật Prism](../frontend/prism/components.md#update-notices) tách biệt bản dựng mới khỏi lỗi tải tài nguyên. [Console](../omnitron/console.md#publishing-console-updates) cung cấp tùy chọn tải lại mà vẫn giữ các trình soạn thảo. |
| Chẩn đoán một lần khởi động lại | Sử dụng [thế hệ khởi chạy](../omnitron/console.md#which-launch) khi đọc trạng thái sẵn sàng. Lịch sử log có thể kéo dài qua các lần khởi động lại. Từ chối truy cập sẽ xóa các ảnh chụp nhanh bị ảnh hưởng. |
| Cải thiện lần vẽ đầu tiên | [Bố cục Lumen](../lumen/this-site.md#client-asset-url) có thể tải trước phông chữ có dấu vân tay và dùng chung các URL CSS giống hệt nhau. Prism định vị trang đang hoạt động trong thanh bên trước khi kích hoạt. |
| Xem xét một nhánh mới hơn | [Ghim cả hai bản sửa đổi nguồn](../omnitron/releases.md#published-source) cho một lần cập nhật duy nhất. Bản checkout đã đăng ký vẫn giữ nguyên tại chỗ. |
| Xác minh bằng chứng hạ tầng trước đó | [Kiểm tra mount](../omnitron/backend-handoff.md#historical-mounts) có thể xác thực toàn bộ biên nhận lịch sử bằng cùng một quan sát Docker. Phân phối gốc dự toán cả việc xác thực và giải nén tệp lưu trữ. |

## Những gì đã phát hành trong 0.4.38 {#release-0-4-38}

| Tác vụ | Thay đổi |
| --- | --- |
| Cài đặt gói | Máy trạm và CI có thể [tải gói mà không cần đăng nhập](../getting-started/package-registry.md). Việc xuất bản vẫn yêu cầu trình xuất bản được quản lý. |
| Xác nhận phân phối sự kiện cục bộ | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) cho phép bên phát chờ các listener tức thời trước khi đánh dấu một mục outbox là đã phân phối. Bên tiêu thụ vẫn cần xử lý các bản trùng lặp. |
| Cập nhật gateway | Một [thay đổi gateway](../omnitron/releases.md#prepare-gateway) đã được xem xét có thể chuẩn bị một mô-đun Lua OpenResty hiện có trên các máy chủ tương thích. Quá trình xem xét bao gồm các worker đang chạy, cả hai cây thư mục và bản phát hành quay lui. |
| Đánh giá một lần khởi chạy thất bại | Đường dẫn triển khai được giữ lại sẽ kiểm tra kết quả thăm dò HTTP mới. Việc thấy cùng một lỗi đã lưu đệm nhiều lần không thể cấp quyền quay lui. |
| Khôi phục việc xuất bản | Nếu chỉ thiếu bản phát hành GitHub, hãy [xác minh không gian làm việc phát hành ban đầu](./contributing.md#browser-approval-for-a-package-batch) trước khi sửa chữa. |

## Thay đổi gần đây theo tác vụ {#recent-changes}

- **0.4.37** đặt việc bảo toàn hạ tầng làm mặc định cho các bản cập nhật stack
  Xec. Các gateway trực tiếp hiện có có thể chuẩn bị các tài nguyên tĩnh mới
  trước khi chuyển đổi. Hãy kiểm tra [chấp nhận phát hành](../omnitron/releases.md) trước.
- **0.4.35–0.4.36** bổ sung quá trình chuyển đổi registry SDK đã được xem xét và
  chuẩn bị ảnh chụp nhanh quay lui trong khi các ứng dụng vẫn tiếp tục chạy.
- **0.4.32** bổ sung khả năng sao chép mã nguồn hỗ trợ bàn phím trong Lumen.
  Netron React bổ sung tính năng xóa truy vấn và dọn bộ nhớ đệm cho các khung nhìn đã gắn.

## Những gì đã phát hành trong 0.4.17 {#release-0-4-17}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Khôi phục quyền truy cập | Chủ sở hữu cài đặt có thể đăng ký passkey và lưu giữ các mã dùng một lần ngoại tuyến. Một ứng dụng đã ghép nối sau đó có thể thay thế mật khẩu của chủ sở hữu và thu hồi các phiên trước đó. [Khôi phục chủ sở hữu](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK dự án | Một bản phát hành có thể yêu cầu các tệp lưu trữ SDK được commit cùng ứng dụng. Sau khi phát triển cục bộ, hãy khôi phục bản phân phối đó bằng `omnitron sdk vendored` và xác minh các tệp đã cài đặt bằng `omnitron sdk status`. [Lựa chọn SDK](../omnitron/releases.md) |
| Lưu trữ đối tượng | Các thao tác sao chép S3 bảo toàn các khóa chứa Unicode, khoảng trắng và chuỗi thoát phần trăm nguyên văn. [Thao tác lưu trữ](../titan/modules/storage.md#operations) |

## Những gì đã phát hành trong 0.4.16 {#release-0-4-16}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Triển khai từ xa | Khi kết nối bị ngắt, bộ điều khiển có thể sử dụng kết quả khởi động và các tệp đã kiểm tra của node tiếp nhận để thử lại. Một lần khởi động một phần sẽ báo cáo các ứng dụng đã trực tuyến. [Khôi phục triển khai](../omnitron/releases.md) |
| Tài liệu | Lumen bảo toàn tiêu đề bảng và căn chỉnh cột xuyên suốt HTML, Markdown và PDF. Chú thích mã nguồn vẫn dễ đọc ở cả hai giao diện sáng/tối. Đường dẫn điều hướng (breadcrumb) tuân theo giao diện đang hoạt động ngay từ trang được kết xuất đầu tiên. [Lumen](../lumen/architecture.md) |
| Ứng dụng React | Prism giữ lại trạng thái con khi danh sách provider được dựng lại. Netron cô lập các phiên bộ nhớ mặc định theo từng client và tuân thủ bộ nhớ trình duyệt tường minh trong client React và provider xác thực của mình. [Netron dành cho React](../frontend/netron/multi-backend.md) |
| Thông báo | Đóng Rotif trong khi khởi động sẽ giải phóng các publisher đang chờ. Các đăng ký đa tiến trình bảo toàn đầy đủ các mẫu kênh. [Thông báo Titan](../titan/modules/notifications.mdx) |

## Những gì đã phát hành trong 0.4.15 {#release-0-4-15}

| Nếu bạn muốn… | Bắt đầu tại đây |
| --- | --- |
| Làm việc với nhiều agent trong một dự án | Tạo một phòng, chọn người dẫn dắt và kết nối các adapter cục bộ. Các thành viên có thể chia sẻ ghi chú và nhận nhiệm vụ. [Agent Studio](../omnitron/studio.md#team-room) |
| Tự động hóa một thao tác | Vẽ một luồng, xem trước một sự kiện mẫu và xem xét phiên bản tiếp theo trước khi kích hoạt. Một bộ điều khiển đã đăng ký khác có thể nhận bản nháp chưa kích hoạt để tự xem xét. [Luồng sự kiện](../omnitron/flows.md) |
| Tìm hiểu lý do một node phát sinh cảnh báo lưu trữ | Kiểm tra các quan sát RAID và NVMe của node Linux báo cáo lỗi trong Console. [Tình trạng lưu trữ máy chủ](../omnitron/diagnostics.md#host-storage-health) |
| Xây dựng trang tài liệu | Lumen nhường luồng giữa các trang trong quá trình kết xuất song song và có thể phục vụ một thế hệ đã xuất bản mà không cần nạp trình kết xuất của nó. [Kết xuất kho ngữ liệu lớn](../lumen/architecture.md#rendering-a-large-corpus) |

Bản phát hành cũng bao gồm các bản cập nhật bộ điều khiển, lưu giữ bản phát hành, Netron React và Prism. Để xem danh sách đầy đủ và các bản phát hành trước đó, hãy đọc [nhật ký thay đổi kho lưu trữ](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md).

## Đối chiếu bản cài đặt với mã nguồn {#versioning-policy}

1. Kiểm tra gói đã cài đặt bằng `npm ls @omnitron-dev/titan`, hoặc thay bằng gói mà ứng dụng của bạn đang sử dụng.
2. Mở Git tag tương ứng. Các manifest của tag đó khai báo những runtime được hỗ trợ và dải peer dependency.
3. Đối với các thay đổi được mô tả là **main**, hãy kiểm tra commit được nêu tên trước khi phụ thuộc vào chúng. **Đề xuất thiết kế** xác định một đặc tả với phần công việc vẫn cần triển khai.

### Cách các phiên bản gói khớp với nhau {#per-package-versioning}

Quy trình phát hành của Xec sẽ đưa các ghi chú **Unreleased** đã soạn vào phần gắn phiên bản khi chuẩn bị phát hành. Kho lưu trữ sử dụng một phiên bản phát hành chung cho toàn bộ tập gói được xuất bản. Các dự án độc lập như Xec và Kysera có lịch sử phát hành riêng. [Quy trình phát hành](./contributing.md#release-process)

### Khả năng tương thích trước 1.0 {#pre-10-exception}

Một bản phát hành minor trước 1.0 có thể thay đổi các contract công khai. Hãy kiểm tra đồng thời cả client và server khi nâng cấp các dịch vụ được triển khai độc lập.

## Lập kế hoạch nâng cấp {#upgrade-guides}

Hãy đọc các mục changelog nằm giữa hai phiên bản, ghim đồ thị dependency của bạn và kiểm thử các luồng mà dự án đang sử dụng. Việc cập nhật runtime cũng đòi hỏi một bản build ứng dụng tương thích và một quy trình khôi phục đã được kiểm chứng. [Khả năng tương thích](../reference/compatibility.md) · [Cập nhật runtime](../omnitron/cli.md#local-runtime-updates)

### Xác định các thay đổi phá vỡ tương thích {#breaking-change-communication}

So sánh changelog của hai tag, các khai báo công khai và ghi chú di chuyển (migration notes) cho những luồng mà ứng dụng của bạn sử dụng. Tài liệu [hướng dẫn di chuyển](../titan/migrations/index.md) mô tả các bước chuyển đổi cụ thể và chỉ ra những thiết kế đang được đề xuất.

### Kiểm tra phạm vi hỗ trợ {#support-windows}

Để biết các yêu cầu về runtime, hãy tham khảo [Khả năng tương thích](../reference/compatibility.md). [Chính sách bảo mật](./security.md#supported-versions) xác định các nhánh phát hành được hỗ trợ để tiếp nhận báo cáo lỗ hổng.

## Theo dõi các bản phát hành {#subscribe-to-releases}

### Ngày phát hành {#release-cadence}

Sử dụng Git tag để xác định ngày của một bản phát hành. [Package registry](../getting-started/package-registry.md) ghi lại thời điểm import đối với các bản lưu trữ đã được di chuyển. Hãy kiểm tra chính xác phiên bản gói và tính toàn vẹn khi so sánh các bản phát hành.

GitHub cung cấp [kho lưu trữ bản phát hành](https://github.com/omnitron-dev/omni/releases) và [Atom feed](https://github.com/omnitron-dev/omni/releases.atom). Để kiểm tra một gói một cách độc lập, hãy chạy `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Tài liệu tham khảo liên quan {#see-also}

Tìm kiếm gói theo vai trò của nó trong [danh mục gói](../reference/packages.md), hoặc kiểm tra một symbol công khai trong [chỉ mục API](../reference/api-index.mdx).
