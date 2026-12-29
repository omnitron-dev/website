---
sidebar_position: 3
id: "vi/community/changelog"
slug: "/vi/docs/community/changelog"
title: "Ghi chú phát hành"
description: "Những thay đổi đã phát hành trong Omnitron, nơi tìm mã nguồn tương ứng và cách lập kế hoạch nâng cấp."
locale: "vi"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Ghi chú phát hành {#release-notes}

[Chỉ mục API](../reference/api-index.mdx) bao quát 35 gói trong
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43).
Trang này nêu bật các thay đổi ảnh hưởng đến việc thiết lập, mã ứng dụng và vận hành.
Để xem mọi bản phát hành, hãy xem [nhật ký thay đổi đầy đủ](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Những gì đã phát hành trong 0.4.43 {#where-to-find-release-notes}

| Khu vực | Nội dung cần kiểm tra |
| --- | --- |
| Tăng cường kiểm tra trạng thái Docker JSON-RPC và thông tin xác thực probe | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) bổ sung các tùy chọn tham gia `boundedProbe`, `requireResult`, `probeNetrcFile` và `probeNetrcAuth` (`'basic' \| 'digest'`), kết hợp với [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) báo cáo `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) được lọc theo phiên bản container hiện tại. |
| Giới hạn thời gian các cổng phát hành, song song hóa lưu giữ SDK và truy vết đường cơ sở registry | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) thiết lập thời hạn cho từng cổng (`1..1440` phút, mặc định `120` phút) được ghim vào Git và kiểm tra lại trước mỗi cổng. Cơ chế lưu giữ SDK sao chép và băm song song với đầu ra tiến trình mỗi 2 giây, [`sdk status --stack`](../omnitron/cli.md#development-sdk) xác minh chuỗi các bản cập nhật `local-sync` đã chấp nhận (`registrySdk`), và [bàn giao backend](../omnitron/backend-handoff.md#replace-the-backend) xác minh cả tạo tác ứng viên lẫn tạo tác khôi phục cùng các điểm kiểm tra `prepareBinding` của guardian. |
| Kết hợp các công cụ Lumen MCP và hủy tác vụ tô sáng/quét đã cũ | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) gắn các công cụ và tài nguyên của Lumen vào một `McpServer` thuộc sở hữu ứng dụng với giới hạn 128 phần tử cho mỗi công cụ và khôi phục xung đột nguyên tử. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) chấp nhận `{ signal }`, `CodeBlock` hủy bỏ các lượt tô sáng đã bị thay thế và thu gọn phần đuôi chưa định kiểu, `DocumentCode` làm mới tăng dần, và [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) hủy bỏ các lượt quét SQL đã hủy tại ranh giới trang. |
| Siết chặt các bảo đảm cho bộ nhớ đệm, trạng thái sức khỏe, cơ sở dữ liệu, bộ lập lịch và sự kiện trong Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) hợp nhất các lượt kiểm tra được lưu đệm đồng thời theo từng thế hệ và cô lập các probe trình điều khiển DB/Redis bị bỏ dở. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) rào chắn các giao dịch lồng nhau/bên ngoài và giới hạn việc thử lại hoàn tất giao dịch PostgreSQL chỉ cho các lỗi trực tiếp `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) bổ sung `context.preventRetry()`, `observerTimeout` và `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) bổ sung `getL2TagStats()`, ghi tràn chỉ vào L1 ở ngưỡng 50.000 cặp thẻ, `IL2CacheAdapter.expiresAt`, ghi ngược tuần tự hóa với thời hạn tuyệt đối và rào chắn decorator. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) chụp nhanh các listener đã xác nhận sau các interceptor `before` và xác minh phiên bản `@omnitron-dev/eventemitter` khớp nhau. |
| Cô lập các lượt đọc nhạy cảm trên trình duyệt và tăng cường giao vận Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (và `useNetronSensitiveQuery` trong `@omnitron-dev/prism/netron`) xóa dữ liệu riêng tư một cách đồng bộ khi xảy ra `pagehide`, ẩn tab hoặc làm mờ cửa sổ tùy chọn và không tham gia quá trình khử hydrate SSR. [`RetryManager`](../frontend/netron/errors.md#retry-classification) mặc định hiện yêu cầu `idempotent: true` cho HTTP `429`, việc thử lại xác thực HTTP yêu cầu `preRpc401` hoặc `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) thực thi ngưỡng tối thiểu `Retry-After`, và [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) chỉ tải lười lớp giao vận đã cấu hình. |
| Thu gọn gói route của Prism và cải thiện khả năng tiếp cận | Prism bổ sung chín đường dẫn con chuyên biệt bao gồm [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) cố định hướng LTR, [`/update-monitor`](../frontend/prism/components.md#update-notices) và [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) trung lập với máy chủ, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) và [`/components/emoji`](../frontend/prism/components.md#content); bổ sung [`ComparisonScale`](../frontend/prism/components.md#table) và [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); đồng thời tải lười MapLibre, PMTiles và các trường `DateRangePicker` theo yêu cầu. |

## Những gì đã phát hành trong 0.4.42 {#release-0-4-42}

- Lumen áp dụng các kiểu được kết xuất từ máy chủ trước khi các thành phần dùng chung khởi tạo bộ nhớ đệm của chúng. Các ví dụ tương tác vẫn được tải theo yêu cầu.
- Netron React và Prism có thể chia sẻ các lượt đọc đồng thời trong một phạm vi truy cập tường minh. Titan báo cáo các bộ đếm tiếp nhận và quan sát các cửa sổ thử lại.
- Quản trị viên có thể đặt lại riêng biệt các chỉ số đo lường và nhật ký vận hành trong CLI hoặc Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Xem xét một thay đổi gateway cục bộ sau khi khởi động nguội mà không cần khởi chạy các ứng dụng. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Những gì đã phát hành trong 0.4.41 {#release-0-4-41}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Diễn tập di trú PostgreSQL bổ sung với chủ sở hữu dữ liệu độc lập | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) và `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) xác minh bản phát hành hiện hành, bản ứng viên và bản hoàn trả tương thích dựa trên một chủ sở hữu dữ liệu PostgreSQL chuyên biệt (`OmnitronPreservedDataOwner`) với cơ chế rào chắn trình ghi, kiểm tra phân vùng hằng tháng và biên nhận khôi phục bền vững. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) chuẩn bị quy trình hoàn trả trình xử lý cùng SDK và `reviewRegistryCliRelease` xác minh các chương trình di trú lịch sử trong registry. |
| Chạy tác vụ PostgreSQL trực tuyến giữa các lượt di trú đã commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) bổ sung các callback `afterMigration` và `afterMigrationPrefix` dùng chung một khóa tư vấn phiên, `MigrationSqlClient` được mượn, `db` Kysely được mượn và `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` áp dụng tiền tố bao gồm cả mục tiêu. |
| Cộng tác trên tài liệu trực tiếp và quy trình xét duyệt có cấu trúc | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) mở rộng `LumenService` lên 38 phương thức RPC qua 14 lượt di trú (`lumen_001`–`lumen_014`): chỉnh sửa theo vùng với con trỏ có thể tiếp tục, lịch sử phiên bản và khôi phục, thảo luận neo vị trí và lượt nhắc tên, đề xuất chỉnh sửa, tuyến/giai đoạn/túc số/lời nhắc/leo thang/tái cân bằng xét duyệt có điều kiện, luồng tổng quan/phân tích xét duyệt, biên nhận đã đọc cho hộp thư cá nhân và đồng bộ vùng chọn đa thực thể qua Redis (`createRedisLiveEditBus`). [Không gian làm việc nghiên cứu của Prism](../frontend/prism/research.md) bổ sung `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, phương trình/bảng TipTap trực quan và `useKnowledgeNavigation`. |
| Ánh xạ vùng chọn DOM sang mã nguồn Markdown và theo dõi các phương án chứng minh toán học | `@omnitron-dev/lumen-ast` bổ sung `projectTextRange` để chiếu chính xác mã nguồn sang văn bản UTF-16 ([Biên soạn tài liệu](../lumen/authoring.md#programmatic-ast-and-ui)), và `@omnitron-dev/lumen` bổ sung các ấn phẩm toán học `CorpusGraph` cùng tính toán lại hỗ trợ đa chứng minh ([Tổng quan Lumen](../lumen/overview.md#mathematical-publications)). |
| Xóa bộ nhớ đệm cũ khi thu hồi quyền truy cập | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) xóa cả các mục truy vấn thông thường lẫn truy vấn vô hạn và `keepPreviousData` khi nhận phản hồi 401/403 cuối cùng, đồng thời hủy các lượt đọc đang chờ khi gọi `setError`; `@omnitron-dev/netron-browser/middleware` (và `@omnitron-dev/prism/netron`) xuất `errorStatus` cùng với `isAuthError`. |
| Phân loại cảnh báo, luồng, container, dấu vết và bảng điều khiển trong [Console](../omnitron/console.md) | Hộp thư thông báo cảnh báo và luồng hợp nhất (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, `NotificationCenter` và `ReviewDialog` của Prism), bộ bảo vệ phiên bản lạc quan trên các quy tắc cảnh báo (`expectedRevision`), ràng buộc `expectedContainerId` cho các hành động trên container, điều hướng từ Nhật ký sang Dấu vết, tìm kiếm dự án và pipeline, hết hạn trạng thái sẵn sàng cũ và chỉnh sửa bảng điều khiển bằng bàn phím. |

## Những gì đã phát hành trong 0.4.40 {#release-0-4-40}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Xem xét bản sao lưu và phạm vi không gian làm việc trong [Console](../omnitron/console.md#backups) | Thanh bên và bảng lệnh nhóm các tác vụ bộ điều khiển và dự án thành năm phần. Trang **Backups** mới (`/backups`) hiển thị mức độ bao phủ, các bản ghi lưu trữ có thể tìm kiếm và biên nhận thao tác. Việc chỉnh sửa đích SSH của một nút sẽ xóa thông tin xác thực trước đó và yêu cầu chọn lại một cách tường minh. |
| Tải lại mô-đun Lua của gateway cục bộ | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) kiểm tra một thay đổi `lua/*.lua` giữa hai commit Git đối chiếu với các tệp đang được gắn trực tiếp và xác minh các worker OpenResty thay thế trong khi vẫn giữ nguyên container. |
| Khôi phục lượt tải lên gateway trực tiếp bị từ chối | Bên nhận ghi các tệp lưu trữ đến dưới quyền tài khoản dịch vụ đã đăng ký (`0600`) và xác thực danh tính tệp trước khi công bố. [Chuẩn bị gateway](../omnitron/releases.md#prepare-gateway) hỗ trợ một lượt thử lại duy nhất chỉ dành cho tệp tĩnh đã được xét duyệt sau khi bị từ chối. |
| Tiếp tục quá trình bàn giao backend bị gián đoạn | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kiểm tra ở chế độ chỉ đọc đối với một lượt kích hoạt bị gián đoạn. Các bản cài đặt người dùng macOS được quản lý sẽ xác minh trạng thái giám sát đã gỡ tải và hỗ trợ [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) sau khi nguồn được khôi phục thoát ra. |
| Giới hạn thời gian tắt máy nhẹ nhàng trong [Titan](../titan/application/shutdown.md#appstop-options) | Lệnh gọi trực tiếp `app.stop({ timeout })` dùng chung một thời hạn đơn điệu xuyên suốt các giai đoạn rút tải, hook, tác vụ tắt máy, giải phóng tài nguyên, dừng Netron và các trình xử lý dọn dẹp. |
| Giữ tiêu điểm và thao tác cuộn nhất quán trong giao diện người dùng | [`MobileSidenav` của Prism](../frontend/prism/layouts.md#behaviour) đóng ngăn kéo và giải phóng bẫy tiêu điểm cùng khóa cuộn khi giao diện máy tính để bàn tiếp quản. [Đồ thị tri thức](../frontend/prism/components.md#knowledgegraph) gắn nhãn hộp thoại mở rộng theo tiêu đề của nó và trả lại tiêu điểm về nút Expand. [Các tab Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) giữ các bảng đang được chọn tiêu điểm ở trạng thái hoạt động trong suốt quá trình hydrate và trì hoãn việc thu gọn bảng trong khi con trỏ đang nhấn. |

## Những thay đổi trong 0.4.39 {#release-0-4-39}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Commit một [batch sự kiện Titan](../titan/modules/events.mdx#transactions) | Lệnh commit giờ đây chờ từng xác nhận (acknowledgement) và dừng lại khi gặp lỗi. Chỉ sử dụng mỗi batch một lần và đối soát các tác động trước đó. |
| Giữ nguyên công việc chưa lưu đang mở | [Thông báo cập nhật Prism](../frontend/prism/components.md#update-notices) tách biệt bản dựng mới khỏi lỗi tải tài nguyên. [Console](../omnitron/console.md#publishing-console-updates) cung cấp tùy chọn tải lại trang trong khi vẫn giữ các trình soạn thảo. |
| Chẩn đoán một lần khởi động lại | Sử dụng [thế hệ khởi chạy (launch generation)](../omnitron/console.md#which-launch) khi đọc trạng thái sẵn sàng. Lịch sử log có thể kéo dài qua các lần khởi động lại. Việc từ chối truy cập sẽ xóa các snapshot bị ảnh hưởng. |
| Cải thiện first paint | [Bố cục Lumen](../lumen/this-site.md#client-asset-url) có thể preload phông chữ gắn mã định danh (fingerprinted) và dùng chung các URL CSS giống hệt nhau. Prism định vị trang đang hoạt động trên thanh bên trước khi kích hoạt. |
| Xem xét một nhánh mới hơn | [Ghim cả hai phiên bản mã nguồn](../omnitron/releases.md#published-source) cho một bản cập nhật duy nhất. Bản checkout đã đăng ký vẫn được giữ nguyên tại chỗ. |
| Xác minh bằng chứng hạ tầng trước đó | [Kiểm tra mount](../omnitron/backend-handoff.md#historical-mounts) có thể xác thực toàn bộ biên nhận lịch sử bằng cùng một quan sát Docker. Cơ chế phân phối gốc (native delivery) tính toán ngân sách cho cả việc xác thực và giải nén kho lưu trữ. |

## Những thay đổi trong 0.4.38 {#release-0-4-38}

| Tác vụ | Thay đổi |
| --- | --- |
| Cài đặt gói | Máy trạm và CI có thể [tải xuống gói mà không cần đăng nhập](../getting-started/package-registry.md). Việc xuất bản vẫn yêu cầu publisher được quản lý. |
| Xác nhận phân phối sự kiện cục bộ | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) cho phép producer chờ các listener trực tiếp trước khi đánh dấu một mục outbox là đã phân phối. Consumer vẫn cần xử lý các sự kiện trùng lặp. |
| Cập nhật gateway | Một [thay đổi gateway đã được rà soát](../omnitron/releases.md#prepare-gateway) có thể chuẩn bị sẵn (stage) một mô-đun OpenResty Lua hiện có trên các máy chủ tương thích. Quá trình rà soát bao gồm các worker đang chạy, cả hai cây thư mục và bản phát hành hoàn nguyên. |
| Đánh giá một lần khởi chạy thất bại | Đường dẫn triển khai được giữ lại sẽ kiểm tra các kết quả thăm dò HTTP mới nhất. Việc thấy cùng một lỗi đã lưu đệm nhiều lần không thể cấp quyền thực hiện rollback. |
| Khôi phục bản xuất bản | Nếu chỉ thiếu bản phát hành GitHub, hãy [xác minh không gian làm việc phát hành gốc](./contributing.md#browser-approval-for-a-package-batch) trước khi sửa chữa. |

## Các thay đổi gần đây theo tác vụ {#recent-changes}

- **0.4.37** đặt việc bảo toàn hạ tầng làm mặc định cho các bản cập nhật stack Xec.
  Các gateway trực tiếp hiện có có thể chuẩn bị sẵn (stage) tài sản tĩnh mới trước
  khi chuyển đổi. Hãy kiểm tra [điều kiện tiếp nhận bản phát hành](../omnitron/releases.md) trước tiên.
- **0.4.35–0.4.36** bổ sung cơ chế chuyển đổi registry SDK có rà soát và chuẩn bị
  snapshot rollback trong khi ứng dụng vẫn tiếp tục chạy.
- **0.4.32** bổ sung tính năng sao chép mã nguồn bằng bàn phím trong Lumen. Netron
  React bổ sung thao tác xóa truy vấn và xóa bộ nhớ đệm cho các view đã gắn (mounted views).

## Những thay đổi trong 0.4.17 {#release-0-4-17}

| Lĩnh vực | Những gì thay đổi đối với bạn |
| --- | --- |
| Khôi phục quyền truy cập | Chủ sở hữu bản cài đặt có thể đăng ký passkey và lưu giữ các mã dùng một lần ngoại tuyến. Một ứng dụng đã ghép nối sau đó có thể thay thế mật khẩu của chủ sở hữu và thu hồi các phiên trước đó. [Khôi phục chủ sở hữu](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK dự án | Một bản phát hành có thể yêu cầu các gói lưu trữ SDK được commit cùng ứng dụng. Sau quá trình phát triển cục bộ, hãy khôi phục bản phân phối đó bằng `omnitron sdk vendored` và xác minh các tệp đã cài đặt bằng `omnitron sdk status`. [Lựa chọn SDK](../omnitron/releases.md) |
| Lưu trữ đối tượng | Các thao tác sao chép S3 bảo toàn nguyên vẹn các khóa chứa ký tự Unicode, khoảng trắng và chuỗi thoát phần trăm theo nghĩa đen. [Thao tác lưu trữ](../titan/modules/storage.md#operations) |

## Những thay đổi trong 0.4.16 {#release-0-4-16}

| Lĩnh vực | Những gì thay đổi đối với bạn |
| --- | --- |
| Triển khai từ xa | Khi kết nối bị ngắt, controller có thể sử dụng kết quả khởi động của node nhận và các tệp đã kiểm tra để thử lại. Trạng thái khởi động một phần sẽ báo cáo các ứng dụng đã trực tuyến. [Khôi phục triển khai](../omnitron/releases.md) |
| Tài liệu | Lumen bảo toàn tiêu đề bảng và căn chỉnh cột xuyên suốt HTML, Markdown và PDF. Các chú thích mã nguồn vẫn dễ đọc ở cả hai giao diện sáng/tối. Breadcrumb tuân theo giao diện đang hoạt động ngay từ trang được kết xuất đầu tiên. [Lumen](../lumen/architecture.md) |
| Ứng dụng React | Prism giữ nguyên trạng thái con (child state) khi danh sách provider được dựng lại. Netron cô lập các phiên bộ nhớ mặc định theo từng client và tuân thủ bộ nhớ trình duyệt được chỉ định tường minh trong React client và authentication provider của mình. [Netron cho React](../frontend/netron/multi-backend.md) |
| Thông báo | Đóng Rotif trong khi khởi động sẽ giải phóng các publisher đang chờ. Các đăng ký đa tiến trình bảo toàn đầy đủ mẫu kênh (channel patterns). [Thông báo Titan](../titan/modules/notifications.mdx) |

## Những thay đổi trong 0.4.15 {#release-0-4-15}

| Nếu bạn muốn… | Bắt đầu tại đây |
| --- | --- |
| Làm việc với nhiều agent trong một dự án | Tạo một phòng, chọn trưởng nhóm và kết nối các adapter cục bộ. Thành viên có thể chia sẻ ghi chú và nhận nhiệm vụ. [Agent Studio](../omnitron/studio.md#team-room) |
| Tự động hóa một quy trình vận hành | Vẽ luồng, xem trước sự kiện mẫu và rà soát phiên bản tiếp theo trước khi kích hoạt. Một controller khác đã đăng ký có thể nhận bản nháp chưa kích hoạt để tự rà soát. [Luồng sự kiện](../omnitron/flows.md) |
| Tìm hiểu lý do một node phát cảnh báo lưu trữ | Kiểm tra các quan sát RAID và NVMe của node Linux báo cáo lỗi trong Console. [Tình trạng lưu trữ máy chủ](../omnitron/diagnostics.md#host-storage-health) |
| Xây dựng trang tài liệu | Lumen nhường luồng xử lý giữa các trang trong quá trình kết xuất song song và có thể phục vụ một thế hệ đã xuất bản mà không cần nạp trình kết xuất. [Kết xuất kho tài liệu lớn](../lumen/architecture.md#rendering-a-large-corpus) |

Bản phát hành này cũng bao gồm các cập nhật cho controller, lưu giữ bản phát hành, Netron React và Prism. Để xem danh sách đầy đủ và các bản phát hành trước đó, hãy đọc [nhật ký thay đổi của kho lưu trữ](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md).

## Đối chiếu bản cài đặt với mã nguồn {#versioning-policy}

1. Kiểm tra gói đã cài đặt bằng `npm ls @omnitron-dev/titan`, hoặc thay thế bằng gói mà ứng dụng của bạn sử dụng.
2. Mở Git tag tương ứng. Các tệp manifest của tag đó khai báo các runtime được hỗ trợ và dải phiên bản peer dependency.
3. Đối với các thay đổi được mô tả là **main**, hãy kiểm tra commit được nêu tên trước khi phụ thuộc vào chúng. **Design proposal** xác định một đặc tả kỹ thuật vẫn còn hạng mục cần triển khai.

### Cách các phiên bản gói đồng bộ với nhau {#per-package-versioning}

Quy trình phát hành Xec sẽ chuyển các ghi chú trong mục **Unreleased** đã soạn thảo vào phần có đánh số phiên bản khi chuẩn bị phát hành. Kho lưu trữ sử dụng một phiên bản phát hành duy nhất cho toàn bộ tập gói được xuất bản. Các dự án độc lập như Xec và Kysera có lịch sử phát hành riêng. [Quy trình phát hành](./contributing.md#release-process)

### Khả năng tương thích trước phiên bản 1.0 {#pre-10-exception}

Một bản phát hành minor trước phiên bản 1.0 có thể thay đổi các giao diện công khai (public contracts). Hãy kiểm tra đồng thời cả client và server khi nâng cấp các dịch vụ được triển khai độc lập.

## Lập kế hoạch nâng cấp {#upgrade-guides}

Hãy đọc các mục nhật ký thay đổi ở giữa các phiên bản, ghim đồ thị phụ thuộc và kiểm thử các luồng mà dự án của bạn sử dụng. Việc cập nhật runtime cũng đòi hỏi một bản dựng ứng dụng tương thích và phương án khôi phục đã được kiểm chứng. [Khả năng tương thích](../reference/compatibility.md) · [Cập nhật runtime](../omnitron/cli.md#local-runtime-updates)

### Xác định các thay đổi phá vỡ tương thích {#breaking-change-communication}

So sánh nhật ký thay đổi của hai tag, các khai báo công khai và ghi chú di chuyển (migration notes) cho những đường dẫn mà ứng dụng của bạn sử dụng. Tài liệu [hướng dẫn di chuyển](../titan/migrations/index.md) mô tả các bước chuyển đổi cụ thể và chỉ rõ các thiết kế đang được đề xuất.

### Kiểm tra phạm vi hỗ trợ {#support-windows}

Về yêu cầu runtime, hãy tham khảo [Khả năng tương thích](../reference/compatibility.md). [Chính sách bảo mật](./security.md#supported-versions) xác định các nhánh phát hành được hỗ trợ cho việc báo cáo lỗ hổng.

## Theo dõi các bản phát hành {#subscribe-to-releases}

### Ngày xuất bản {#release-cadence}

Sử dụng Git tag để xác định ngày của một bản phát hành. [Registry gói](../getting-started/package-registry.md) ghi nhận thời điểm nhập (import time) đối với các gói lưu trữ đã được di chuyển. Hãy kiểm tra chính xác phiên bản gói và tính toàn vẹn khi so sánh giữa các bản phát hành.

GitHub cung cấp [kho lưu trữ bản phát hành](https://github.com/omnitron-dev/omni/releases) và [nguồn cấp Atom](https://github.com/omnitron-dev/omni/releases.atom). Để kiểm tra một gói độc lập, hãy chạy `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Tài liệu tham khảo liên quan {#see-also}

Tìm gói theo vai trò của nó trong [danh mục gói](../reference/packages.md), hoặc kiểm tra một symbol công khai trong [danh mục API](../reference/api-index.mdx).
