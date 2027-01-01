---
sidebar_position: 3
id: "vi/community/changelog"
slug: "/vi/docs/community/changelog"
title: "Ghi chú phát hành"
description: "Những tính năng đã phát hành trong Omnitron, nơi tìm mã nguồn tương ứng và cách lập kế hoạch nâng cấp."
locale: "vi"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Ghi chú phát hành {#release-notes}

[Chỉ mục API](../reference/api-index.mdx) bao quát 35 gói trong
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45).
Trang này nêu bật những thay đổi ảnh hưởng đến việc thiết lập, mã ứng dụng và vận hành.
Để xem mọi bản phát hành, hãy tham khảo [nhật ký thay đổi đầy đủ](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Những gì đã phát hành trong 0.4.45 {#where-to-find-release-notes}

| Lĩnh vực | Nội dung cần kiểm tra |
| --- | --- |
| Tăng cường kiểm soát cấp phát lưu trữ cục bộ, đầu dò gốc và khôi phục Docker | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) và [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) kiểm soát việc tăng dung lượng đồng thời của đĩa và MinIO bằng các lệnh giữ chỗ lưu trữ bền vững trên controller; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) kiểm tra các volume đã gắn theo yêu cầu; các đầu dò Docker gốc (`probe-unverified`) và **Check space** / **Not ready** trên Console xác minh các kiểm tra tình trạng container mới; cơ chế khôi phục Docker exit-255 cục bộ và [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) khôi phục các gateway checkout. |
| Bổ sung chính sách dung lượng cụm, giữ chỗ điều phối Fleet và nâng cấp quy trình Console | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) và [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) tính toán hạn mức replica và tạm dừng cập nhật cuốn chiếu trước khi vượt quá dung lượng dự phòng. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) quản lý các lệnh giữ chỗ điều phối theo endpoint chính xác (`OmnitronFleet`: 9 phương thức). [Console](../omnitron/console.md) bổ sung nhóm bảng điều khiển **By project** có thể thu gọn, các liên kết `?tab=` có thể đánh dấu trang trong Settings và Backups, trình đọc lịch sử chỉ số dùng chung, **Replica capacity**, **Remove registration**, **Releases → Prune** theo phạm vi kèm digest rà soát, và tách biệt bản nháp Studio theo từng cuộc hội thoại. |
| Hợp nhất triển khai không cần can thiệp, nâng cấp Linux trực tiếp và tái chứng thực SDK | [`xec update deploy`](../community/contributing.md#managed-controller-updates) và `xec update host-auto` điều phối việc thay thế hệ thống Linux A→C trực tiếp từ trạng thái lạnh (bao gồm systemd 249 và khôi phục `observe-prepare`/`observe` thông qua `service system-preview` và `fleet rollout system-preview`). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) và `sdk status --explain` xác nhận các lần khởi chạy bảo toàn và các chỉnh sửa `staticCheckoutFiles` trên biên nhận APFS-UUID. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) xác thực các bản di trú phát hành cục bộ đã chuẩn bị, đồng thời `--add-application` / `--return-expansion` cho phép mở rộng đơn ứng dụng có thể hoàn tác. |
| Siết chặt chuyển đổi dự phòng, thời hạn, luồng, chỉ số, lưu trữ và PM trên Titan | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) hiện chỉ thực hiện một lần thử theo mặc định và yêu cầu `hints.idempotent: true` theo từng lệnh gọi để chuyển đổi dự phòng; bổ sung `setBackendDraining`, `hints.signal` và `getBackendCallFailure`. Các tầng truyền tải HTTP áp dụng thời hạn `min(requestTimeout, hints.timeout)` với `AbortSignal`, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) bổ sung token đọc ES256 giới hạn theo phương thức, [`PreparedWork`](../titan/application/shutdown.md) kiểm soát `activation: 'after-ready'`, và [`checkResponseCompatibility`](../titan/validation/contracts.md) kiểm tra thứ tự triển khai cuốn chiếu. [`titan-metrics`](../titan/modules/metrics.mdx) bổ sung `maxSeries` có giới hạn (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, hạn mức nhãn trước bộ đệm và siết chặt quyền `MetricsRpcService`; [`titan-storage`](../titan/modules/storage.md) sửa lỗi lan truyền lỗi của `S3Adapter.exists()` đồng thời bổ sung `AbortSignal` và `getReadMetrics()`; [`titan-pm`](../titan/modules/pm.mdx) triển khai `heartbeat.maxMissed` và bàn giao tiến trình khởi tạo chưa được xác nhận; [`titan-notifications`](../titan/modules/notifications.mdx) bổ sung `NotificationWorkerService.onDestroy()`; [`titan-discovery`](../titan/modules/discovery.mdx) đóng Redis độc lập do module sở hữu khi hủy. |
| Xác nhận đăng ký Netron, phiên bản đọc và tăng cường độ ổn định Prism/Lumen | [`netron-react`](../frontend/netron/react.md) bổ sung `QueryRead` (`lastReadRevision`, `isReadConfirmed`), các observer `useQuery` bị tắt thụ động không cần `queryFn`, và `useSubscription` WebSocket gốc có xác nhận (`status`, `generation`, `gap`, `onGap`, `backend`). [`netron-browser`](../frontend/netron/transports.md) bổ sung rút tải backend theo tên, `HttpRefusalError`, định khung `WebSocketPeer` theo vị trí và tăng cường cơ chế bầu leader đa tab (bàn giao `pagehide`/`freeze`, heartbeat, `fallback: 'single-tab'`). [`prism`](../frontend/prism/index.md) giới hạn việc thử lại HTTP mặc định cho các phương thức an toàn (`GET`/`HEAD`/`OPTIONS`) và từ chối các phản hồi JSON không thể đọc, xuất lại `EmptyConfig`/`DashboardBlockLabels` từ `/blocks`, bổ sung `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, `Tabs.compactBelow` đáp ứng kích thước màn hình, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` và `SettingsDrawer.labels`. [`lumen-ui`](../lumen/this-site.md) xác thực các neo tìm kiếm và hiển thị thông báo khi thiếu bản dịch chương (`resolveSearchSelection`). |

## Những gì đã phát hành trong 0.4.44 {#release-0-4-44}

- **0.4.44** giới thiệu cơ chế giữ chỗ lưu trữ cục bộ theo lô có giới hạn (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, thử lại HTTP trên Prism chỉ dành cho phương thức an toàn, đăng ký WebSocket gốc có xác nhận và các phiên bản `QueryRead`. **0.4.45** hoàn thiện lộ trình triển khai trực tiếp Linux A→C, các bản di trú phát hành cục bộ đã chuẩn bị (`infra migrate --release --ledger`), biên nhận SDK theo UUID phân vùng APFS trên macOS, phân nhóm **By project** và chẩn đoán **Check space** / **Not ready** trên Console, đồng thời nâng cấp các phiên bản ghim của workspace lên pnpm `12.31.0`, Xec `^0.13.11` và Kysera `0.10.8`.

## Những gì đã phát hành trong 0.4.43 {#release-0-4-43}

| Lĩnh vực | Nội dung cần kiểm tra |
| --- | --- |
| Tăng cường kiểm tra tình trạng Docker JSON-RPC và thông tin xác thực đầu dò | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) bổ sung tùy chọn `boundedProbe`, `requireResult`, `probeNetrcFile` và `probeNetrcAuth` (`'basic' \| 'digest'`), kết hợp với [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest). [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) báo cáo `startedAt` và `healthCheck` (`{ completedAt, exitCode }`) được lọc theo phiên bản container hiện tại. |
| Giới hạn thời gian cổng phát hành, song song hóa lưu giữ SDK và truy vết mốc chuẩn registry | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) thiết lập thời hạn cho từng cổng (`1..1440` phút, mặc định `120` phút) gắn với Git và được kiểm tra lại trước mỗi cổng. Cơ chế lưu giữ SDK sao chép và băm song song với đầu ra tiến trình mỗi 2 giây, [`sdk status --stack`](../omnitron/cli.md#development-sdk) xác minh chuỗi các bản cập nhật `local-sync` đã được chấp nhận (`registrySdk`), và [bàn giao backend](../omnitron/backend-handoff.md#replace-the-backend) xác minh cả artifact ứng viên lẫn artifact hoàn tác cùng các điểm kiểm tra `prepareBinding` của guardian. |
| Tích hợp công cụ MCP của Lumen và hủy bỏ tô sáng/quét đã lỗi thời | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) gắn các công cụ và tài nguyên của Lumen vào một `McpServer` do ứng dụng sở hữu với giới hạn 128 phần tử trên mỗi công cụ và hoàn tác nguyên tử khi có xung đột. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) chấp nhận `{ signal }`, `CodeBlock` hủy bỏ các lượt tô sáng bị thay thế và thu gọn phần đuôi chưa định kiểu, `DocumentCode` làm mới tăng dần, và [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) hủy bỏ các lượt quét SQL đã bị hủy tại ranh giới trang. |
| Siết chặt đảm bảo cho bộ nhớ đệm, kiểm tra tình trạng, cơ sở dữ liệu, bộ lập lịch và sự kiện trên Titan | [`HealthService`](../titan/modules/health.mdx#ttl-caching) hợp nhất các lượt kiểm tra đồng thời đã lưu đệm theo từng thế hệ và cô lập các đầu dò DB/Redis bị bỏ dở. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) rào chắn các giao dịch lồng nhau/ngoại lai và giới hạn việc thử lại hoàn tất PostgreSQL chỉ cho mã lỗi trực tiếp `40001`/`40P01`. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) bổ sung `context.preventRetry()`, `observerTimeout` và `maxPendingObservers`. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) bổ sung `getL2TagStats()`, ghi tràn chỉ vào L1 ở ngưỡng 50.000 cặp thẻ, `IL2CacheAdapter.expiresAt`, ghi ngược tuần tự với thời hạn tuyệt đối và rào chắn decorator. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) chụp nhanh danh sách listener được xác nhận sau các interceptor `before` và xác minh phiên bản `@omnitron-dev/eventemitter` khớp nhau. |
| Cô lập dữ liệu đọc nhạy cảm trên trình duyệt và tăng cường tầng truyền tải Netron | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (và `useNetronSensitiveQuery` trong `@omnitron-dev/prism/netron`) xóa dữ liệu riêng tư đồng bộ khi xảy ra `pagehide`, ẩn tab hoặc tùy chọn mất tiêu điểm cửa sổ và không tham gia khử nước SSR. [`RetryManager`](../frontend/netron/errors.md#retry-classification) mặc định hiện yêu cầu `idempotent: true` cho HTTP `429`, thử lại xác thực HTTP yêu cầu `preRpc401` hoặc `idempotent: true`, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) áp dụng ngưỡng tối thiểu `Retry-After`, và [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) chỉ tải lười tầng truyền tải đã cấu hình. |
| Thu gọn gói định tuyến Prism và cải thiện khả năng tiếp cận | Prism bổ sung chín đường dẫn con chuyên biệt bao gồm [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider) cố định hướng LTR, [`/update-monitor`](../frontend/prism/components.md#update-notices) và [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components) trung lập với máy chủ, [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) và [`/components/emoji`](../frontend/prism/components.md#content); bổ sung [`ComparisonScale`](../frontend/prism/components.md#table) và [`iconFocusRingProps`](../frontend/prism/theme.md#mixins); đồng thời tải lười MapLibre, PMTiles và các trường `DateRangePicker` theo nhu cầu. |

## Những gì đã phát hành trong 0.4.42 {#release-0-4-42}

- Lumen áp dụng các kiểu dáng kết xuất phía máy chủ trước khi các thành phần dùng chung khởi tạo bộ nhớ đệm. Các ví dụ tương tác vẫn được tải theo nhu cầu.
- Netron React và Prism có thể chia sẻ các lượt đọc đồng thời trong một phạm vi truy cập tường minh. Titan báo cáo các bộ đếm tiếp nhận và quan sát các cửa sổ thử lại.
- Quản trị viên có thể đặt lại riêng rẽ các chỉ số và nhật ký vận hành trong CLI hoặc Console. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Xem xét thay đổi gateway cục bộ sau khi khởi động lạnh mà không cần khởi chạy các ứng dụng. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## Những gì đã phát hành trong 0.4.41 {#release-0-4-41}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Diễn tập migration PostgreSQL bổ sung với một chủ sở hữu dữ liệu độc lập | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) và `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`) xác minh các bản phát hành hiện hành, bản ứng viên và bản khôi phục tương thích đối với một chủ sở hữu dữ liệu PostgreSQL chuyên biệt (`OmnitronPreservedDataOwner`) có cơ chế chặn ghi song song (writer fencing), kiểm tra phân vùng theo tháng và biên nhận khôi phục bền vững. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) chuẩn bị bước khôi phục handler cùng phiên bản SDK và `reviewRegistryCliRelease` xác minh các chương trình migration registry trước đó. |
| Chạy tác vụ PostgreSQL trực tuyến giữa các migration đã commit | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) bổ sung các callback `afterMigration` và `afterMigrationPrefix` dùng chung một session advisory lock, `MigrationSqlClient` được mượn, Kysely `db` được mượn và `advisoryLockKey`; `HardenedMigrationRunner.upTo(target)` áp dụng một tiền tố bao gồm cả đích. |
| Cộng tác trên tài liệu trực tiếp và quy trình duyệt có cấu trúc | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) mở rộng `LumenService` lên 38 phương thức RPC qua 14 migration (`lumen_001`–`lumen_014`): chỉnh sửa theo vùng với con trỏ có thể tiếp tục, lịch sử phiên bản và khôi phục, thảo luận gắn neo và đề cập (mentions), đề xuất chỉnh sửa, luồng/giai đoạn duyệt có điều kiện/tỷ lệ đồng thuận/nhắc nhở/leo thang xử lý/cân bằng lại, luồng tổng quan/phân tích đánh giá, biên nhận đã đọc trong hộp thư cá nhân và đồng bộ vùng chọn đa thực thể qua Redis (`createRedisLiveEditBus`). [Không gian làm việc nghiên cứu Prism](../frontend/prism/research.md) bổ sung `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, phương trình/bảng trực quan TipTap và `useKnowledgeNavigation`. |
| Ánh xạ vùng chọn DOM sang mã nguồn Markdown và theo dõi các phương án chứng minh toán học | `@omnitron-dev/lumen-ast` bổ sung `projectTextRange` để ánh xạ chính xác mã nguồn sang văn bản theo UTF-16 ([Biên soạn nội dung](../lumen/authoring.md#programmatic-ast-and-ui)), và `@omnitron-dev/lumen` bổ sung các ấn phẩm toán học `CorpusGraph` cùng tính toán lại hỗ trợ đa chứng minh ([Tổng quan về Lumen](../lumen/overview.md#mathematical-publications)). |
| Xóa cache cũ khi thu hồi quyền truy cập | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) xóa cả các mục truy vấn thông thường lẫn truy vấn vô hạn (infinite query) và `keepPreviousData` khi nhận phản hồi 401/403 cuối cùng, đồng thời hủy các thao tác đọc đang chờ khi gọi `setError`; `@omnitron-dev/netron-browser/middleware` (và `@omnitron-dev/prism/netron`) export `errorStatus` cùng với `isAuthError`. |
| Phân loại cảnh báo, luồng xử lý, container, trace và bảng điều khiển trong [Console](../omnitron/console.md) | Hộp thư thông báo cảnh báo và luồng xử lý hợp nhất (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` và `ReviewDialog`), cơ chế bảo vệ phiên bản lạc quan trên các quy tắc cảnh báo (`expectedRevision`), ràng buộc `expectedContainerId` cho các hành động trên container, điều hướng từ Logs sang Traces, tìm kiếm dự án và pipeline, hết hạn trạng thái sẵn sàng cũ và chỉnh sửa bảng điều khiển bằng bàn phím. |

## Những gì đã phát hành trong 0.4.40 {#release-0-4-40}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Xem lại bản sao lưu và phạm vi không gian làm việc trong [Console](../omnitron/console.md#backups) | Thanh bên và bảng lệnh nhóm các tác vụ của controller và dự án thành năm phần. Trang **Bản sao lưu (Backups)** mới (`/backups`) hiển thị mức độ bao phủ, bản ghi lưu trữ có thể tìm kiếm và biên nhận thao tác. Việc chỉnh sửa đích SSH của một node sẽ xóa thông tin xác thực trước đó và yêu cầu chọn lại một cách tường minh. |
| Tải lại một module Lua của gateway cục bộ | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) kiểm tra một thay đổi `lua/*.lua` giữa hai commit Git đối chiếu với các tệp đang được mount trực tiếp và xác minh các worker OpenResty thay thế trong khi vẫn giữ nguyên container. |
| Khôi phục một lần tải lên gateway trực tiếp bị từ chối | Bên nhận ghi các tệp lưu trữ gửi đến dưới quyền tài khoản dịch vụ đã đăng ký (`0600`) và xác thực danh tính tệp trước khi công bố. [Chuẩn bị gateway](../omnitron/releases.md#prepare-gateway) hỗ trợ thử lại một lần chỉ dành cho nội dung tĩnh đã được kiểm duyệt sau khi bị từ chối. |
| Tiếp tục quá trình chuyển giao backend bị gián đoạn | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kiểm tra ở chế độ chỉ đọc một lần kích hoạt bị gián đoạn. Các bản cài đặt người dùng được quản lý trên macOS xác minh trạng thái giám sát đã được dỡ tải và hỗ trợ [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) sau khi nguồn đã khôi phục kết thúc. |
| Giới hạn thời gian tắt máy an toàn trong [Titan](../titan/application/shutdown.md#appstop-options) | Lệnh gọi trực tiếp `app.stop({ timeout })` chia sẻ một mốc thời gian đơn điệu duy nhất xuyên suốt quá trình rút tải (drain), hook, tác vụ tắt máy, giải phóng tài nguyên, dừng Netron và các handler dọn dẹp. |
| Giữ cho tiêu điểm và thao tác cuộn nhất quán trên UI | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) đóng ngăn kéo và giải phóng khóa tiêu điểm (focus trap) cũng như khóa cuộn khi giao diện desktop tiếp quản. [Đồ thị tri thức](../frontend/prism/components.md#knowledgegraph) gắn nhãn cho hộp thoại mở rộng theo tiêu đề của nó và trả tiêu điểm về nút Mở rộng (Expand). [Tab trong Lumen](../lumen/architecture.md#static-html-and-selective-react-activation) giữ cho các bảng đang có tiêu điểm luôn hoạt động trong quá trình hydration và hoãn thu gọn bảng khi đang nhấn con trỏ. |

## Những gì đã phát hành trong 0.4.39 {#release-0-4-39}

| Tác vụ | Nội dung cần kiểm tra |
| --- | --- |
| Commit một [lô sự kiện Titan](../titan/modules/events.mdx#transactions) | Thao tác commit hiện chờ từng xác nhận và dừng lại khi có lỗi. Chỉ sử dụng mỗi lô một lần và đối soát các tác động trước đó. |
| Giữ nguyên các nội dung đang làm việc chưa lưu | [Thông báo cập nhật Prism](../frontend/prism/components.md#update-notices) tách biệt bản dựng mới khỏi lỗi tải tài nguyên. [Console](../omnitron/console.md#publishing-console-updates) cung cấp tùy chọn tải lại trong khi vẫn giữ nguyên các trình soạn thảo. |
| Chẩn đoán lần khởi động lại | Sử dụng [thế hệ khởi chạy (launch generation)](../omnitron/console.md#which-launch) khi đọc trạng thái sẵn sàng. Lịch sử log có thể kéo dài qua nhiều lần khởi động lại. Việc từ chối truy cập sẽ xóa các snapshot bị ảnh hưởng. |
| Cải thiện lần vẽ đầu tiên (first paint) | [Bố cục Lumen](../lumen/this-site.md#client-asset-url) có thể tải trước một phông chữ có dấu vân tay (fingerprinted font) và dùng chung các URL CSS giống hệt nhau. Prism định vị trang đang hoạt động trong thanh bên trước khi kích hoạt. |
| Xem xét một nhánh mới hơn | [Ghim cả hai bản sửa đổi mã nguồn](../omnitron/releases.md#published-source) cho một lần cập nhật duy nhất. Bản checkout đã đăng ký vẫn giữ nguyên tại chỗ. |
| Xác minh bằng chứng hạ tầng trước đó | [Kiểm tra mount](../omnitron/backend-handoff.md#historical-mounts) có thể xác thực một biên nhận lịch sử đầy đủ bằng cùng phép quan sát Docker. Quá trình phân phối native tính toán ngân sách cho cả việc xác thực và giải nén tệp lưu trữ. |

## Những gì đã phát hành trong 0.4.38 {#release-0-4-38}

| Tác vụ | Thay đổi |
| --- | --- |
| Cài đặt các gói | Máy trạm và CI có thể [tải xuống các gói mà không cần đăng nhập](../getting-started/package-registry.md). Việc xuất bản vẫn yêu cầu trình xuất bản được quản lý. |
| Xác nhận phân phối sự kiện cục bộ | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) cho phép producer chờ các listener trực tiếp trước khi đánh dấu một mục outbox là đã phân phối. Consumer vẫn cần xử lý các bản sao trùng lặp. |
| Cập nhật gateway | Một [thay đổi gateway](../omnitron/releases.md#prepare-gateway) đã được kiểm duyệt có thể chuẩn bị một module Lua OpenResty hiện có trên các máy chủ tương thích. Quá trình kiểm duyệt bao gồm các worker đang chạy, cả hai cây tệp và bản phát hành khôi phục. |
| Đánh giá một lần khởi chạy thất bại | Đường dẫn triển khai được giữ lại sẽ kiểm tra kết quả HTTP probe mới. Việc thấy cùng một lỗi đã cache nhiều lần không thể cấp quyền rollback. |
| Khôi phục quá trình xuất bản | Nếu chỉ thiếu bản phát hành GitHub, hãy [xác minh không gian làm việc phát hành gốc](./contributing.md#browser-approval-for-a-package-batch) trước khi sửa chữa. |

## Các thay đổi gần đây theo tác vụ {#recent-changes}

- **0.4.37** đặt việc bảo toàn hạ tầng làm mặc định cho các bản cập nhật Xec
  stack. Các gateway trực tiếp hiện có thể chuẩn bị sẵn các tài nguyên tĩnh mới
  trước khi chuyển đổi. Hãy kiểm tra [quy trình tiếp nhận phát hành](../omnitron/releases.md) trước.
- **0.4.35–0.4.36** bổ sung quy trình chuyển đổi SDK registry có kiểm duyệt và chuẩn bị
  snapshot rollback trong khi các ứng dụng vẫn tiếp tục chạy.
- **0.4.32** bổ sung tính năng sao chép mã nguồn có thể truy cập bằng bàn phím trong Lumen. Netron
  React bổ sung thao tác gỡ bỏ truy vấn và xóa cache cho các view đang mount.

## Những gì đã phát hành trong 0.4.17 {#release-0-4-17}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Khôi phục quyền truy cập | Chủ sở hữu bản cài đặt có thể đăng ký passkey và giữ các mã dùng một lần ngoại tuyến. Một ứng dụng đã ghép nối sau đó có thể thay thế mật khẩu của chủ sở hữu và thu hồi các phiên trước đó. [Khôi phục quyền chủ sở hữu](../omnitron/auth-rbac.md#installation-owner-recovery) |
| SDK của dự án | Một bản phát hành có thể yêu cầu các tệp lưu trữ SDK được commit cùng với ứng dụng. Sau quá trình phát triển cục bộ, hãy khôi phục bản phân phối đó bằng `omnitron sdk vendored` và xác minh các tệp đã cài đặt bằng `omnitron sdk status`. [Lựa chọn SDK](../omnitron/releases.md) |
| Lưu trữ đối tượng | Thao tác sao chép S3 bảo toàn các khóa chứa ký tự Unicode, khoảng trắng và chuỗi thoát phần trăm nguyên văn. [Thao tác lưu trữ](../titan/modules/storage.md#operations) |

## Những gì đã phát hành trong 0.4.16 {#release-0-4-16}

| Lĩnh vực | Thay đổi dành cho bạn |
| --- | --- |
| Triển khai từ xa | Khi kết nối bị ngắt, controller có thể sử dụng kết quả khởi động của node tiếp nhận và các tệp đã kiểm tra để thử lại. Trường hợp khởi động một phần sẽ báo cáo các ứng dụng đã trực tuyến. [Khôi phục triển khai](../omnitron/releases.md) |
| Tài liệu | Lumen bảo toàn tiêu đề bảng và căn lề cột trên cả HTML, Markdown và PDF. Chú thích trong mã nguồn vẫn dễ đọc ở cả hai giao diện sáng/tối. Breadcrumb tuân theo giao diện đang hoạt động ngay từ trang được render đầu tiên. [Lumen](../lumen/architecture.md) |
| Ứng dụng React | Prism giữ lại trạng thái của component con khi danh sách provider được dựng lại. Netron cô lập các phiên bộ nhớ mặc định theo từng client và tuân thủ bộ nhớ trình duyệt được chỉ định tường minh trong React client và authentication provider của mình. [Netron cho React](../frontend/netron/multi-backend.md) |
| Thông báo | Đóng Rotif trong khi khởi động sẽ giải phóng các publisher đang chờ. Các subscription đa tiến trình bảo toàn đầy đủ các mẫu kênh. [Thông báo Titan](../titan/modules/notifications.mdx) |

## Những gì đã phát hành trong 0.4.15 {#release-0-4-15}

| Nếu bạn muốn… | Bắt đầu tại đây |
| --- | --- |
| Làm việc với nhiều agent trong một dự án | Tạo một phòng làm việc, chọn người điều phối (lead) và kết nối các adapter cục bộ. Các thành viên có thể chia sẻ ghi chú và nhận nhiệm vụ. [Agent Studio](../omnitron/studio.md#team-room) |
| Tự động hóa một tác vụ vận hành | Vẽ một luồng xử lý, xem trước sự kiện mẫu và rà soát phiên bản kế tiếp trước khi kích hoạt. Một controller đã đăng ký khác có thể nhận bản nháp chưa kích hoạt để tự rà soát. [Luồng sự kiện](../omnitron/flows.md) |
| Tìm hiểu nguyên nhân một node phát sinh cảnh báo lưu trữ | Kiểm tra các quan sát RAID và NVMe của node Linux đang báo cáo trong Console. [Tình trạng lưu trữ máy chủ](../omnitron/diagnostics.md#host-storage-health) |
| Xây dựng một trang tài liệu | Lumen nhường lượt xử lý (yield) giữa các trang trong quá trình render song song và có thể phục vụ một thế hệ đã xuất bản mà không cần tải trình render của nó. [Render một kho tài liệu lớn](../lumen/architecture.md#rendering-a-large-corpus) |

Bản phát hành này cũng bao gồm các cập nhật về controller, chính sách lưu giữ bản phát hành, Netron React và Prism. Để xem danh sách đầy đủ và các bản phát hành trước đó, hãy đọc [changelog của kho mã nguồn](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md).

## Đối chiếu bản cài đặt với mã nguồn {#versioning-policy}

1. Kiểm tra gói đã cài đặt bằng `npm ls @omnitron-dev/titan`, hoặc thay bằng gói mà ứng dụng của bạn sử dụng.
2. Mở thẻ (tag) Git tương ứng. Các tệp manifest của nó khai báo các runtime được hỗ trợ và dải phiên bản peer dependency.
3. Đối với các thay đổi được mô tả là **main**, hãy kiểm tra commit được nêu tên trước khi phụ thuộc vào chúng. **Đề xuất thiết kế** xác định một đặc tả với các hạng mục công việc vẫn cần được triển khai.

### Cách các phiên bản gói khớp với nhau {#per-package-versioning}

Quy trình phát hành Xec đưa các ghi chú **Unreleased** đã soạn vào phần có đánh số phiên bản khi chuẩn bị một bản phát hành. Kho mã nguồn sử dụng một phiên bản phát hành thống nhất cho toàn bộ tập gói được xuất bản. Các dự án độc lập như Xec và Kysera có lịch sử phát hành riêng. [Quy trình phát hành](./contributing.md#release-process)

### Tính tương thích trước bản 1.0 {#pre-10-exception}

Một bản phát hành phụ (minor) trước phiên bản 1.0 có thể thay đổi các giao ước (contract) công khai. Hãy kiểm tra đồng thời cả client và server khi nâng cấp các dịch vụ được triển khai độc lập.

## Lập kế hoạch nâng cấp {#upgrade-guides}

Đọc các mục nhật ký thay đổi ở giữa các phiên bản, ghim cố định đồ thị phụ thuộc và kiểm thử các luồng thực thi mà dự án của bạn sử dụng. Việc cập nhật runtime cũng cần một bản dựng ứng dụng tương thích và một phương án khôi phục đã được kiểm chứng. [Tính tương thích](../reference/compatibility.md) · [Cập nhật runtime](../omnitron/cli.md#local-runtime-updates)

### Xác định các thay đổi phá vỡ tương thích {#breaking-change-communication}

So sánh nhật ký thay đổi của hai thẻ phiên bản, các khai báo công khai và ghi chú di trú cho những luồng mà ứng dụng của bạn sử dụng. Các [hướng dẫn di trú](../titan/migrations/index.md) mô tả những bước chuyển đổi cụ thể và chỉ rõ các thiết kế đang được đề xuất.

### Kiểm tra phạm vi hỗ trợ {#support-windows}

Đối với các yêu cầu về runtime, hãy tham khảo [Tính tương thích](../reference/compatibility.md). [Chính sách bảo mật](./security.md#supported-versions) xác định các nhánh phát hành được hỗ trợ cho việc báo cáo lỗ hổng.

## Theo dõi các bản phát hành {#subscribe-to-releases}

### Ngày phát hành {#release-cadence}

Sử dụng thẻ Git để xác định ngày của một bản phát hành. [Kho lưu trữ gói](../getting-started/package-registry.md) ghi lại thời điểm nhập cho các gói lưu trữ đã di trú. Hãy kiểm tra chính xác phiên bản gói và tính toàn vẹn khi so sánh các bản phát hành.

GitHub cung cấp [kho lưu trữ bản phát hành](https://github.com/omnitron-dev/omni/releases) và [nguồn cấp Atom](https://github.com/omnitron-dev/omni/releases.atom). Để kiểm tra một gói một cách độc lập, hãy chạy `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`.

### Tài liệu tham khảo liên quan {#see-also}

Tìm gói theo vai trò của nó trong [chỉ mục gói](../reference/packages.md), hoặc kiểm tra một ký hiệu (symbol) công khai trong [chỉ mục API](../reference/api-index.mdx).
